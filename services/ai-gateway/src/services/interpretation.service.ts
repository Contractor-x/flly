import { z } from 'zod';
import {
  AI_CONTRACT_VERSION,
  AI_DISCLAIMER,
  AI_MODEL_VERSION,
  type AiCapability,
  type AiMeta,
  type AiMode,
  type AiWarning,
  type ConceptMappingResult,
  type DiagnosticExplanation,
  type ExplainDiagnosticsResult,
  type RankInvestigationsResult,
  type RankedInvestigation,
  type StructuredComparisonResult
} from '../domain/contracts.js';
import type {
  DecisionAnswer,
  DecisionModel,
  DecisionModelInfo,
  DecisionRequest,
  DecisionResponse
} from '../domain/decision-model.js';
import {
  CONFIDENCE_THRESHOLD,
  EVIDENCE_LIMITS,
  RELEVANCE_THRESHOLD,
  allowlistsOf,
  buildEvidenceState,
  conceptsById,
  diagnosticEvidence,
  explainDiagnosticsRequestSchema,
  mapConceptRequestSchema,
  parseRequest,
  rankInvestigationsRequestSchema,
  structureComparisonRequestSchema
} from '../domain/evidence.js';
import { AiGatewayError, type Result, ok } from '../domain/errors.js';

/**
 * Evidence-grounded interpretation.
 *
 * The model answers typed questions; this service decides what those answers
 * are allowed to mean. Three rules are enforced here rather than requested in
 * a prompt:
 *
 * - The model may only name identifiers from the request allowlist.
 * - Every answer carries a confidence that is checked against a review
 *   threshold, and a low-confidence answer is marked for review instead of
 *   being acted on.
 * - Prose shown to a user is composed by code from counts and labels. Jev does
 *   not generate strings, so the gateway never pretends that it did.
 */

const choiceAnswerSchema = z.object({
  type: z.literal('choice'),
  choice: z.string().min(1).max(200),
  confidence: z.number().finite().min(0).max(1),
  probabilities: z.record(z.string(), z.number().finite().min(0).max(1))
});

const scoreAnswerSchema = z.object({
  type: z.literal('score'),
  score: z.number().finite(),
  confidence: z.number().finite().min(0).max(1),
  legend: z.record(z.string(), z.string()),
  probabilities: z.record(z.string(), z.number().finite().min(0).max(1))
});

const noulAnswerSchema = z.object({
  type: z.literal('noul'),
  noul: z.number().finite().min(0).max(1)
});

const answerSchema = z.discriminatedUnion('type', [
  choiceAnswerSchema,
  scoreAnswerSchema,
  noulAnswerSchema
]);

export const decisionResponseSchema = z.object({
  model: z.string().min(1).max(120),
  answers: z.record(z.string(), answerSchema)
});

export interface InterpretationServiceOptions {
  mode: AiMode;
  live?: DecisionModel<DecisionRequest, DecisionResponse>;
  liveInfo?: () => DecisionModelInfo;
  mock: DecisionModel<DecisionRequest, DecisionResponse>;
  clock?: () => Date;
  confidenceThreshold?: number;
  timeoutMs?: number;
}

interface ResolvedRun {
  model: DecisionModel<DecisionRequest, DecisionResponse>;
  provider: AiMeta['provider'];
  runMode: AiMeta['mode'];
  warnings: AiWarning[];
}

interface CallOutcome {
  response: DecisionResponse;
  provider: AiMeta['provider'];
  runMode: AiMeta['mode'];
  warnings: AiWarning[];
  latencyMs: number;
}

const MOCK_WARNING: AiWarning = {
  code: 'MOCK_ADAPTER',
  message:
    'Answers come from the labelled mock adapter. They are not live Jev output and must not be presented as such.'
};

function warn(code: AiWarning['code'], message: string): AiWarning {
  return { code, message };
}

/** Remove duplicate warning codes while keeping the first message. */
function dedupeWarnings(warnings: readonly AiWarning[]): AiWarning[] {
  const seen = new Set<string>();
  return warnings.filter((warning) => {
    if (seen.has(warning.code)) {
      return false;
    }
    seen.add(warning.code);
    return true;
  });
}

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
}

async function raceTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number
): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(
        new AiGatewayError(
          'AI_TIMEOUT',
          `The decision model did not answer within ${timeoutMs} ms.`
        )
      );
    }, timeoutMs);
    timer.unref?.();
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

export class InterpretationService {
  readonly #mode: AiMode;
  readonly #live: DecisionModel<DecisionRequest, DecisionResponse> | undefined;
  readonly #liveInfo: (() => DecisionModelInfo) | undefined;
  readonly #mock: DecisionModel<DecisionRequest, DecisionResponse>;
  readonly #clock: () => Date;
  readonly #threshold: number;
  readonly #timeoutMs: number;

  constructor(options: InterpretationServiceOptions) {
    this.#mode = options.mode;
    this.#live = options.live;
    this.#liveInfo = options.liveInfo;
    this.#mock = options.mock;
    this.#clock = options.clock ?? (() => new Date());
    this.#threshold = options.confidenceThreshold ?? CONFIDENCE_THRESHOLD;
    this.#timeoutMs = options.timeoutMs ?? 9000;
  }

  get mode(): AiMode {
    return this.#mode;
  }

  /** Provider readiness. Safe to expose: it never includes key material. */
  status(): {
    mode: AiMode;
    live: DecisionModelInfo;
    mock: DecisionModelInfo;
    contractVersion: number;
    modelVersion: string;
    confidenceThreshold: number;
  } {
    const mockInfo: DecisionModelInfo = {
      provider: 'mock',
      model: 'mock-jev-1',
      live: false,
      available: true,
      detail: 'Deterministic labelled mock. Not a trained model and not live provider output.'
    };
    return {
      mode: this.#mode,
      live: this.#liveInfo?.() ?? {
        provider: 'typesafe-jev',
        model: null,
        live: false,
        available: false,
        detail: 'No live decision model is configured.'
      },
      mock: mockInfo,
      contractVersion: AI_CONTRACT_VERSION,
      modelVersion: AI_MODEL_VERSION,
      confidenceThreshold: this.#threshold
    };
  }

  #resolveRun(): Result<ResolvedRun> {
    if (this.#mode === 'mock') {
      return ok({
        model: this.#mock,
        provider: 'mock',
        runMode: 'mock',
        warnings: [MOCK_WARNING]
      });
    }

    const info = this.#liveInfo?.();
    const available = this.#live !== undefined && info?.available === true;

    if (available) {
      return ok({
        model: this.#live as DecisionModel<DecisionRequest, DecisionResponse>,
        provider: 'typesafe-jev',
        runMode: 'live',
        warnings: []
      });
    }

    if (this.#mode === 'live') {
      return {
        ok: false,
        error: new AiGatewayError(
          'AI_UNAVAILABLE',
          info?.detail ?? 'Live mode is configured but no live decision model is available.'
        )
      };
    }

    return ok({
      model: this.#mock,
      provider: 'mock',
      runMode: 'mock',
      warnings: [
        info?.detail?.includes('TYPESAFE_API_KEY')
          ? warn('NO_API_KEY', info.detail)
          : warn(
              'AI_UNAVAILABLE',
              info?.detail ?? 'Live decision model unavailable.'
            ),
        MOCK_WARNING
      ]
    });
  }

  async #call(input: DecisionRequest): Promise<Result<CallOutcome>> {
    const resolved = this.#resolveRun();
    if (!resolved.ok) {
      return resolved;
    }
    const { model, provider, runMode, warnings } = resolved.value;
    const started = performance.now();
    try {
      const response = await raceTimeout(
        model.evaluate(input),
        this.#timeoutMs
      );
      const latencyMs = Math.round(performance.now() - started);
      const parsed = decisionResponseSchema.safeParse(response);
      if (!parsed.success) {
        return {
          ok: false,
          error: new AiGatewayError(
            'AI_MALFORMED_OUTPUT',
            'The decision model returned a response that does not match the answer contract.'
          )
        };
      }
      return ok({
        response: parsed.data,
        provider,
        runMode,
        warnings,
        latencyMs
      });
    } catch (error) {
      if (runMode === 'live' && this.#mode === 'live') {
        return {
          ok: false,
          error:
            error instanceof AiGatewayError
              ? error
              : new AiGatewayError('AI_UNAVAILABLE', 'The decision model call failed.')
        };
      }
      // `auto`: fall back to the labelled mock, and say so.
      const reason =
        error instanceof AiGatewayError
          ? error.message
          : 'The live decision model call failed.';
      try {
        const startedFallback = performance.now();
        const response = await raceTimeout(this.#mock.evaluate(input), this.#timeoutMs);
        const parsed = decisionResponseSchema.safeParse(response);
        if (!parsed.success) {
          return {
            ok: false,
            error: new AiGatewayError(
              'AI_MALFORMED_OUTPUT',
              'The mock decision model returned a response that does not match the answer contract.'
            )
          };
        }
        return ok({
          response: parsed.data,
          provider: 'mock',
          runMode: 'mock',
          warnings: [warn('AI_UNAVAILABLE', reason), MOCK_WARNING],
          latencyMs: Math.round(performance.now() - startedFallback)
        });
      } catch {
        return {
          ok: false,
          error: new AiGatewayError(
            'AI_UNAVAILABLE',
            'Neither the live decision model nor the mock fallback could answer.'
          )
        };
      }
    }
  }

  #meta(
    capability: AiCapability,
    outcome: CallOutcome,
    extraWarnings: readonly AiWarning[]
  ): AiMeta {
    return {
      contractVersion: AI_CONTRACT_VERSION,
      modelVersion: AI_MODEL_VERSION,
      capability,
      provider: outcome.provider,
      mode: outcome.runMode,
      model: outcome.runMode === 'live' ? outcome.response.model : null,
      latencyMs: outcome.latencyMs,
      generatedAt: this.#clock().toISOString(),
      authoritativeSource: 'deterministic-engine',
      disclaimer: AI_DISCLAIMER,
      warnings: dedupeWarnings([...outcome.warnings, ...extraWarnings])
    };
  }

  #answerOf<T extends DecisionAnswer['type']>(
    outcome: CallOutcome,
    name: string,
    type: T
  ): Extract<DecisionAnswer, { type: T }> | undefined {
    const answer = outcome.response.answers[name];
    if (!answer || answer.type !== type) {
      return undefined;
    }
    return answer as Extract<DecisionAnswer, { type: T }>;
  }

  async explainDiagnostics(input: unknown): Promise<Result<ExplainDiagnosticsResult>> {
    const parsed = parseRequest(explainDiagnosticsRequestSchema, input);
    if (!parsed.ok) {
      return {
        ok: false,
        error: new AiGatewayError('INVALID_INPUT', parsed.message)
      };
    }
    const request = parsed.value;
    const findings = diagnosticEvidence(
      request,
      request.maxFindings ?? EVIDENCE_LIMITS.maxFindings
    );
    if (findings.length === 0) {
      return {
        ok: false,
        error: new AiGatewayError(
          'INVALID_INPUT',
          'At least one diagnostic evidence item is required.'
        )
      };
    }

    const allowed = allowlistsOf(request);
    const concepts = conceptsById(request.concepts);
    const sentinel = uniqueSentinel(
      'no-supplied-concept-fits',
      new Set(request.concepts.map((concept) => concept.id))
    );

    const criteria: Record<string, string | null> = {};
    for (const concept of request.concepts) {
      criteria[concept.id] = concept.description ?? concept.label;
    }
    criteria[sentinel] = 'No supplied concept plausibly explains this finding.';

    const questions: DecisionRequest['questions'] = {};
    findings.forEach((finding, index) => {
      questions[`driver_${index}`] = {
        type: 'choice',
        instructions: `Which supplied concept most plausibly drives the quoted finding "${finding.label}"?`,
        criteria
      };
      questions[`consistency_${index}`] = {
        type: 'noul',
        instructions: `Is the quoted finding "${finding.label}" consistent with the other supplied evidence?`
      };
    });

    const state = buildEvidenceState(request.subject, request.evidence);
    const outcome = await this.#call({ state: state.state, questions });
    if (!outcome.ok) {
      return outcome;
    }
    const run = outcome.value;

    const warnings: AiWarning[] = [];
    if (state.truncated) {
      warnings.push(
        warn('INPUT_TRUNCATED', 'Evidence was truncated to the request size limit.')
      );
    }
    if (state.sanitised) {
      warnings.push(
        warn(
          'UNTRUSTED_EVIDENCE_SANITISED',
          'Evidence text was escaped before it was sent to the model; markup in the supplied text is treated as data.'
        )
      );
    }

    const explanations: DiagnosticExplanation[] = [];
    const ungrounded: string[] = [];
    let dropped = 0;

    findings.forEach((finding, index) => {
      const driver = this.#answerOf(run, `driver_${index}`, 'choice');
      const consistency = this.#answerOf(run, `consistency_${index}`, 'noul');

      if (!driver) {
        dropped += 1;
        explanations.push({
          diagnosticId: finding.id,
          likelyDriver: null,
          driverLabel: null,
          confidence: 0,
          consistency: consistency ? clamp01(consistency.noul) : null,
          reviewRequired: true,
          uncertainty: [
            'The model did not return a usable driver for this finding, so no explanation is offered.'
          ]
        });
        return;
      }

      let likelyDriver: string | null = null;
      let driverLabel: string | null = null;
      if (driver.choice !== sentinel) {
        const concept = concepts.get(driver.choice);
        if (!concept || !allowed.concepts.has(driver.choice)) {
          ungrounded.push(driver.choice);
        } else {
          likelyDriver = concept.id;
          driverLabel = concept.label;
        }
      }

      const confidence = clamp01(driver.confidence);
      const consistencyValue = consistency ? clamp01(consistency.noul) : null;
      const uncertainty: string[] = [];

      if (likelyDriver === null) {
        uncertainty.push(
          'No supplied concept was selected as a plausible driver; the finding needs a human diagnosis.'
        );
      }
      if (confidence < this.#threshold) {
        uncertainty.push(
          `Model confidence ${percent(confidence)} is below the ${percent(this.#threshold)} review threshold.`
        );
      }
      if (consistencyValue !== null && consistencyValue < this.#threshold) {
        uncertainty.push(
          `The quoted finding is only ${percent(consistencyValue)} consistent with the other supplied evidence; the report may be incomplete or internally contradictory.`
        );
      }
      if (consistencyValue === null) {
        uncertainty.push(
          'No consistency answer was returned, so the finding was not checked against the rest of the evidence.'
        );
      }
      if (ungrounded.includes(driver.choice)) {
        uncertainty.push(
          'The model named an identifier that was not supplied, so it was discarded.'
        );
      }
      uncertainty.push(
        'Only the supplied evidence was considered. No flight-test data, maintenance record, or manufacturer document was consulted.'
      );

      const reviewRequired =
        likelyDriver === null ||
        confidence < this.#threshold ||
        (consistencyValue !== null && consistencyValue < this.#threshold) ||
        ungrounded.includes(driver.choice);

      explanations.push({
        diagnosticId: finding.id,
        likelyDriver,
        driverLabel,
        confidence,
        consistency: consistencyValue,
        reviewRequired,
        uncertainty
      });
    });

    if (dropped > 0) {
      warnings.push(
        warn(
          'MALFORMED_ANSWER_DROPPED',
          `${dropped} finding(s) received no usable answer and were marked for review.`
        )
      );
    }
    const ungroundedUnique = [...new Set(ungrounded)];
    if (ungroundedUnique.length > 0) {
      warnings.push(
        warn(
          'UNGROUNDED_OUTPUT_DROPPED',
          `Discarded ${ungroundedUnique.length} identifier(s) that were not in the supplied allowlist.`
        )
      );
    }
    const reviewCount = explanations.filter((entry) => entry.reviewRequired).length;
    if (reviewCount > 0) {
      warnings.push(
        warn(
          'LOW_CONFIDENCE',
          `${reviewCount} of ${explanations.length} finding(s) require human review.`
        )
      );
    }

    const summary = [
      `Reviewed ${explanations.length} of ${findings.length} supplied diagnostic finding(s).`,
      `${explanations.length - reviewCount} met the ${percent(this.#threshold)} confidence threshold.`,
      `${reviewCount} require human review.`,
      'Drivers are selected from the supplied concept list; no engineering value was calculated.'
    ].join(' ');

    return ok({
      meta: this.#meta('explain-diagnostics', run, warnings),
      explanations,
      summary,
      ungrounded: ungroundedUnique
    });
  }

  async rankInvestigations(
    input: unknown
  ): Promise<Result<RankInvestigationsResult>> {
    const parsed = parseRequest(rankInvestigationsRequestSchema, input);
    if (!parsed.ok) {
      return {
        ok: false,
        error: new AiGatewayError('INVALID_INPUT', parsed.message)
      };
    }
    const request = parsed.value;
    const allowed = allowlistsOf(request);
    const limit = request.maxPaths ?? request.investigations.length;

    const rubric = [
      'Unlikely to explain the supplied findings',
      'Plausible contributor that deserves a check',
      'Strong candidate to explain the supplied findings'
    ];

    const questions: DecisionRequest['questions'] = {};
    request.investigations.forEach((candidate, index) => {
      questions[`path_${index}`] = {
        type: 'score',
        instructions: `How strongly does the supplied evidence support investigating "${candidate.label}"?`,
        criteria: rubric
      };
    });

    const state = buildEvidenceState(request.subject, request.evidence);
    const outcome = await this.#call({ state: state.state, questions });
    if (!outcome.ok) {
      return outcome;
    }
    const run = outcome.value;

    const warnings: AiWarning[] = [];
    if (state.truncated) {
      warnings.push(warn('INPUT_TRUNCATED', 'Evidence was truncated to the request size limit.'));
    }
    if (state.sanitised) {
      warnings.push(
        warn(
          'UNTRUSTED_EVIDENCE_SANITISED',
          'Evidence text was escaped before it was sent to the model.'
        )
      );
    }

    const ungrounded: string[] = [];
    const ranked: RankedInvestigation[] = [];
    let dropped = 0;

    request.investigations.forEach((candidate, index) => {
      const answer = this.#answerOf(run, `path_${index}`, 'score');
      if (!answer) {
        dropped += 1;
        return;
      }
      if (!allowed.investigations.has(candidate.id)) {
        ungrounded.push(candidate.id);
        return;
      }
      const levels = rubric.length - 1;
      const weight = clamp01(answer.score / levels);
      const confidence = clamp01(answer.confidence);
      ranked.push({
        investigationId: candidate.id,
        label: candidate.label,
        weight,
        confidence,
        reviewRequired: confidence < this.#threshold
      });
    });

    ranked.sort((left, right) => {
      if (right.weight !== left.weight) {
        return right.weight - left.weight;
      }
      if (right.confidence !== left.confidence) {
        return right.confidence - left.confidence;
      }
      return left.investigationId < right.investigationId ? -1 : 1;
    });

    const limited = ranked.slice(0, limit);
    if (dropped > 0) {
      warnings.push(
        warn(
          'MALFORMED_ANSWER_DROPPED',
          `${dropped} investigation path(s) received no usable answer.`
        )
      );
    }
    if (ungrounded.length > 0) {
      warnings.push(
        warn(
          'UNGROUNDED_OUTPUT_DROPPED',
          `Discarded ${ungrounded.length} investigation identifier(s) outside the allowlist.`
        )
      );
    }
    const reviewCount = limited.filter((entry) => entry.reviewRequired).length;
    if (reviewCount > 0) {
      warnings.push(
        warn('LOW_CONFIDENCE', `${reviewCount} ranked path(s) require human review.`)
      );
    }

    return ok({
      meta: this.#meta('rank-investigations', run, warnings),
      ranked: limited,
      ungrounded: [...new Set(ungrounded)]
    });
  }

  async mapConcept(input: unknown): Promise<Result<ConceptMappingResult>> {
    const parsed = parseRequest(mapConceptRequestSchema, input);
    if (!parsed.ok) {
      return {
        ok: false,
        error: new AiGatewayError('INVALID_INPUT', parsed.message)
      };
    }
    const request = parsed.value;
    const allowed = allowlistsOf(request);
    const concepts = conceptsById(request.concepts);
    const sentinel = uniqueSentinel(
      'none-of-the-supplied-concepts',
      new Set(request.concepts.map((concept) => concept.id))
    );

    const criteria: Record<string, string | null> = {};
    for (const concept of request.concepts) {
      criteria[concept.id] = concept.description ?? concept.label;
    }
    criteria[sentinel] = 'None of the supplied concepts addresses this question.';

    const questions: DecisionRequest['questions'] = {
      concept: {
        type: 'choice',
        instructions: 'Which supplied concept answers the learner question?',
        criteria
      },
      in_scope: {
        type: 'noul',
        instructions:
          'Does one of the supplied concepts answer the learner question without guessing?'
      }
    };

    request.records.forEach((record, index) => {
      questions[`record_${index}`] = {
        type: 'noul',
        instructions: `Is the supplied record "${record.label}" relevant to the learner question?`
      };
    });

    const subjectState = buildEvidenceState(request.subject, [
      {
        id: 'learner-question',
        kind: 'record',
        label: 'Learner question',
        text: request.question
      }
    ]);
    const outcome = await this.#call({
      state: subjectState.state,
      questions
    });
    if (!outcome.ok) {
      return outcome;
    }
    const run = outcome.value;

    const warnings: AiWarning[] = [];
    if (subjectState.sanitised) {
      warnings.push(
        warn(
          'UNTRUSTED_EVIDENCE_SANITISED',
          'The learner question was escaped before it was sent to the model.'
        )
      );
    }

    const conceptAnswer = this.#answerOf(run, 'concept', 'choice');
    const inScopeAnswer = this.#answerOf(run, 'in_scope', 'noul');
    const inScope = inScopeAnswer ? clamp01(inScopeAnswer.noul) : 0;

    const ungrounded: string[] = [];
    let conceptId: string | null = null;
    let conceptLabel: string | null = null;
    let confidence = 0;

    if (!conceptAnswer) {
      warnings.push(
        warn(
          'MALFORMED_ANSWER_DROPPED',
          'The concept answer was missing, so no concept is proposed.'
        )
      );
    } else {
      confidence = clamp01(conceptAnswer.confidence);
      if (conceptAnswer.choice !== sentinel) {
        const concept = concepts.get(conceptAnswer.choice);
        if (!concept || !allowed.concepts.has(conceptAnswer.choice)) {
          ungrounded.push(conceptAnswer.choice);
        } else {
          conceptId = concept.id;
          conceptLabel = concept.label;
        }
      }
    }

    const related: Array<{ id: string; relevance: number }> = [];
    request.records.forEach((record, index) => {
      const answer = this.#answerOf(run, `record_${index}`, 'noul');
      if (!answer) {
        return;
      }
      if (!allowed.records.has(record.id)) {
        return;
      }
      const relevance = clamp01(answer.noul);
      if (relevance >= RELEVANCE_THRESHOLD) {
        related.push({ id: record.id, relevance });
      }
    });
    related.sort((left, right) => {
      if (right.relevance !== left.relevance) {
        return right.relevance - left.relevance;
      }
      return left.id < right.id ? -1 : 1;
    });

    if (ungrounded.length > 0) {
      warnings.push(
        warn(
          'UNGROUNDED_OUTPUT_DROPPED',
          'Discarded a concept identifier that was not in the supplied allowlist.'
        )
      );
    }

    const reviewRequired =
      conceptId === null || confidence < this.#threshold || inScope < this.#threshold;
    if (reviewRequired) {
      warnings.push(
        warn(
          'LOW_CONFIDENCE',
          'The concept mapping did not clear the review threshold.'
        )
      );
    }

    return ok({
      meta: this.#meta('map-concept', run, warnings),
      query: request.question,
      inScope,
      conceptId,
      conceptLabel,
      confidence,
      relatedRecordIds: related.map((entry) => entry.id),
      reviewRequired,
      ungrounded: [...new Set(ungrounded)]
    });
  }

  async structureComparison(
    input: unknown
  ): Promise<Result<StructuredComparisonResult>> {
    const parsed = parseRequest(structureComparisonRequestSchema, input);
    if (!parsed.ok) {
      return {
        ok: false,
        error: new AiGatewayError('INVALID_INPUT', parsed.message)
      };
    }
    const request = parsed.value;
    const allowed = allowlistsOf(request);

    const questions: DecisionRequest['questions'] = {
      specific: {
        type: 'noul',
        instructions:
          'Does the comparison intent specify enough to build the comparison without guessing?'
      },
      clarity: {
        type: 'score',
        instructions: 'How unambiguous is the comparison intent?',
        criteria: ['Ambiguous', 'Partly specified', 'Unambiguous']
      }
    };

    request.components.forEach((component, index) => {
      questions[`component_${index}`] = {
        type: 'noul',
        instructions: `Does the intent ask to compare the supplied component "${component.label}"?`
      };
    });
    request.metrics.forEach((metric, index) => {
      questions[`metric_${index}`] = {
        type: 'noul',
        instructions: `Does the intent ask for the supplied metric "${metric.label}"?`
      };
    });

    const subjectState = buildEvidenceState(request.subject, [
      {
        id: 'comparison-intent',
        kind: 'record',
        label: 'Comparison intent',
        text: request.intent
      }
    ]);
    const outcome = await this.#call({
      state: subjectState.state,
      questions
    });
    if (!outcome.ok) {
      return outcome;
    }
    const run = outcome.value;

    const warnings: AiWarning[] = [];
    if (subjectState.sanitised) {
      warnings.push(
        warn(
          'UNTRUSTED_EVIDENCE_SANITISED',
          'The comparison intent was escaped before it was sent to the model.'
        )
      );
    }

    const specific = this.#answerOf(run, 'specific', 'noul');
    const clarity = this.#answerOf(run, 'clarity', 'score');

    const componentIds: string[] = [];
    request.components.forEach((component, index) => {
      const answer = this.#answerOf(run, `component_${index}`, 'noul');
      if (answer && clamp01(answer.noul) >= RELEVANCE_THRESHOLD && allowed.components.has(component.id)) {
        componentIds.push(component.id);
      }
    });

    const metricIds: string[] = [];
    request.metrics.forEach((metric, index) => {
      const answer = this.#answerOf(run, `metric_${index}`, 'noul');
      if (answer && clamp01(answer.noul) >= RELEVANCE_THRESHOLD && allowed.metrics.has(metric.id)) {
        metricIds.push(metric.id);
      }
    });

    const confidence = clarity ? clamp01(clarity.confidence) : 0;
    const needsClarification =
      !specific ||
      clamp01(specific.noul) < this.#threshold ||
      componentIds.length < 2 ||
      metricIds.length < 1;

    if (needsClarification) {
      warnings.push(
        warn(
          'LOW_CONFIDENCE',
          'The comparison intent is not specific enough to resolve without a follow-up question.'
        )
      );
    }

    const notes = [
      `Resolved ${componentIds.length} of ${request.components.length} supplied component(s).`,
      `Resolved ${metricIds.length} of ${request.metrics.length} supplied metric(s).`,
      specific
        ? `Specificity probability ${percent(clamp01(specific.noul))}.`
        : 'No specificity answer was returned.',
      needsClarification
        ? 'Ask the learner to name the components and metrics before running a comparison.'
        : 'The resolved request can be passed to the deterministic comparison service.'
    ];

    return ok({
      meta: this.#meta('structure-comparison', run, warnings),
      intent: request.intent,
      componentIds,
      metricIds,
      confidence,
      needsClarification,
      notes,
      ungrounded: []
    });
  }
}

function uniqueSentinel(base: string, used: ReadonlySet<string>): string {
  let candidate = base;
  let index = 1;
  while (used.has(candidate)) {
    candidate = `${base}-${index}`;
    index += 1;
  }
  return candidate;
}
