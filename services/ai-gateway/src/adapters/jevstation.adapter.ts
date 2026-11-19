import type {
  DecisionAnswer,
  DecisionModel,
  DecisionModelInfo,
  DecisionRequest,
  DecisionResponse
} from '../domain/decision-model.js';
import { AiGatewayError } from '../domain/errors.js';

/**
 * JevStation adapter.
 *
 * JevStation is an independent workspace that meters Jev and compatible
 * decision models through `POST /api/v1/systemone`. The official TypeSafe SDK
 * targets `/v1/systemone` on api.typesafe.ai, so a direct, explicitly-typed
 * transport is used here instead. The vendor-neutral DecisionModel boundary is
 * unchanged.
 *
 * The key never appears in an error message, response, or log line.
 */

export interface JevStationOptions {
  apiKey?: string | undefined;
  baseURL?: string | undefined;
  model?: string | undefined;
  timeoutMs?: number;
  fetch?: typeof fetch;
}

const DEFAULT_URL = 'https://jevstation.com/api/v1/systemone';
const DEFAULT_MODEL = 'jev';
const DEFAULT_TIMEOUT_MS = 8000;

function toDecisionAnswer(value: unknown, expected: DecisionRequest['questions'][string]): DecisionAnswer | undefined {
  if (typeof value !== 'object' || value === null || !('type' in value)) {
    return undefined;
  }
  const answer = value as Record<string, unknown>;
  if (answer.type !== expected.type) {
    return undefined;
  }

  if (answer.type === 'choice') {
    if (
      typeof answer.choice !== 'string' ||
      typeof answer.confidence !== 'number' ||
      typeof answer.probabilities !== 'object' ||
      answer.probabilities === null
    ) {
      return undefined;
    }
    const probabilities: Record<string, number> = {};
    for (const [label, probability] of Object.entries(answer.probabilities as Record<string, unknown>)) {
      if (typeof probability === 'number') {
        probabilities[label] = probability;
      }
    }
    return {
      type: 'choice',
      choice: answer.choice,
      confidence: answer.confidence,
      probabilities
    };
  }

  if (answer.type === 'score') {
    if (
      typeof answer.score !== 'number' ||
      typeof answer.confidence !== 'number' ||
      typeof answer.legend !== 'object' ||
      answer.legend === null
    ) {
      return undefined;
    }
    const legend: Record<string, string> = {};
    for (const [level, description] of Object.entries(answer.legend as Record<string, unknown>)) {
      if (typeof description === 'string') {
        legend[level] = description;
      }
    }
    const probabilities: Record<string, number> = {};
    const rawProbabilities = (answer.probabilities ?? {}) as Record<string, unknown>;
    for (const [level, probability] of Object.entries(rawProbabilities)) {
      if (typeof probability === 'number') {
        probabilities[level] = probability;
      }
    }
    return {
      type: 'score',
      score: answer.score,
      confidence: answer.confidence,
      legend,
      probabilities
    };
  }

  if (answer.type === 'noul' && typeof answer.noul === 'number') {
    return { type: 'noul', noul: answer.noul };
  }

  return undefined;
}

function providerFailure(status: number): AiGatewayError {
  if (status === 401 || status === 403) {
    return new AiGatewayError(
      'AI_UNAVAILABLE',
      'The decision provider rejected the configured API key.'
    );
  }
  if (status === 429 || status === 529) {
    return new AiGatewayError(
      'AI_UNAVAILABLE',
      'The decision provider rate limit was reached. Retry after a short delay.'
    );
  }
  if (status >= 500) {
    return new AiGatewayError('AI_UNAVAILABLE', 'The decision provider is temporarily unavailable.');
  }
  return new AiGatewayError('AI_UNAVAILABLE', `The decision provider returned HTTP ${status}.`);
}

export class JevStationDecisionModel implements DecisionModel<DecisionRequest, DecisionResponse> {
  readonly #apiKey: string | undefined;
  readonly #url: string;
  readonly #model: string;
  readonly #timeoutMs: number;
  readonly #fetch: typeof fetch;

  constructor(options: JevStationOptions = {}) {
    this.#apiKey = options.apiKey;
    this.#url = options.baseURL ?? DEFAULT_URL;
    this.#model = options.model && options.model.trim().length > 0 ? options.model : DEFAULT_MODEL;
    this.#timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.#fetch = options.fetch ?? globalThis.fetch.bind(globalThis);
  }

  info(): DecisionModelInfo {
    if (!this.#apiKey || this.#apiKey.trim().length === 0) {
      return {
        provider: 'typesafe-jev',
        model: this.#model,
        live: false,
        available: false,
        detail: 'JEVSTATION_API_KEY is not set, so live decisions are disabled.'
      };
    }
    return {
      provider: 'typesafe-jev',
      model: this.#model,
      live: true,
      available: true,
      detail: `Live JevStation model ${this.#model} is configured.`
    };
  }

  async evaluate(input: DecisionRequest): Promise<DecisionResponse> {
    if (!this.#apiKey) {
      throw new AiGatewayError(
        'AI_UNAVAILABLE',
        'JEVSTATION_API_KEY is not set, so live decisions are disabled.'
      );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.#timeoutMs);
    let response: globalThis.Response;
    try {
      response = await this.#fetch(this.#url, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${this.#apiKey}`,
          'content-type': 'application/json',
          accept: 'application/json'
        },
        body: JSON.stringify({
          state: input.state,
          questions: input.questions,
          model: this.#model
        }),
        signal: controller.signal
      });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new AiGatewayError('AI_TIMEOUT', `The decision provider did not answer within ${this.#timeoutMs} ms.`);
      }
      throw new AiGatewayError('AI_UNAVAILABLE', 'The decision provider could not be reached.');
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      throw providerFailure(response.status);
    }

    let envelope: unknown;
    try {
      envelope = await response.json();
    } catch {
      throw new AiGatewayError('AI_MALFORMED_OUTPUT', 'The decision provider returned a non-JSON response.');
    }

    if (typeof envelope !== 'object' || envelope === null || !('data' in envelope)) {
      throw new AiGatewayError('AI_MALFORMED_OUTPUT', 'The decision provider returned an unexpected envelope.');
    }
    const data = (envelope as { data: unknown }).data;
    if (typeof data !== 'object' || data === null || !('answers' in data)) {
      throw new AiGatewayError('AI_MALFORMED_OUTPUT', 'The decision provider returned no answers.');
    }
    const answers = (data as { answers: unknown }).answers;
    if (typeof answers !== 'object' || answers === null) {
      throw new AiGatewayError('AI_MALFORMED_OUTPUT', 'The decision provider returned no answers.');
    }

    const mapped: Record<string, DecisionAnswer> = {};
    for (const [name, question] of Object.entries(input.questions)) {
      const answer = toDecisionAnswer((answers as Record<string, unknown>)[name], question);
      if (answer) {
        mapped[name] = answer;
      }
    }

    const modelName = 'model' in data && typeof data.model === 'string' ? data.model : this.#model;
    return { model: modelName, answers: mapped };
  }
}
