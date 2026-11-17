import {
  APIError,
  APITimeoutError,
  AuthenticationError,
  RateLimitError,
  TypeSafeClient,
  TypeSafeError
} from '@typesafe-ai/sdk';
import type { Questions } from '@typesafe-ai/sdk';
import type {
  DecisionAnswer,
  DecisionModel,
  DecisionModelInfo,
  DecisionQuestion,
  DecisionRequest,
  DecisionResponse
} from '../domain/decision-model.js';
import { AiGatewayError } from '../domain/errors.js';

/**
 * TypeSafe Jev adapter.
 *
 * This is the only file in the gateway that imports the vendor SDK. It maps the
 * vendor-neutral DecisionRequest to `client.systemOne` and maps the typed
 * answers back. Everything else — evidence, grounding, composition, HTTP — is
 * vendor-independent.
 *
 * Verified against `@typesafe-ai/sdk@0.7.0` (documented v0.7.0) and the
 * published docs for `POST /v1/systemone`, model aliases (`jev-latest`), the
 * request body rules, and the documented error statuses. No endpoint is
 * invented here.
 */

export interface JevAdapterOptions {
  apiKey?: string | undefined;
  baseURL?: string | undefined;
  model?: string | undefined;
  timeoutMs?: number;
  /**
   * SDK retries after the first attempt. The gateway owns the fallback policy,
   * so the default is 0: one attempt, one timeout, one clear failure.
   */
  maxRetries?: number;
  fetch?: typeof fetch;
}

const DEFAULT_MODEL = 'jev-latest';
const DEFAULT_TIMEOUT_MS = 8000;

function toVendorQuestion(question: DecisionQuestion): Questions[string] {
  switch (question.type) {
    case 'choice':
      return {
        type: 'choice',
        instructions: question.instructions,
        criteria: question.criteria
      };
    case 'score': {
      const [first = '', second = '', ...rest] = question.criteria;
      return {
        type: 'score',
        instructions: question.instructions,
        criteria: [first, second, ...rest]
      };
    }
    case 'noul':
      return { type: 'noul', instructions: question.instructions };
  }
}

function toVendorQuestions(
  questions: DecisionRequest['questions']
): Questions {
  const mapped: Questions = {};
  for (const [name, question] of Object.entries(questions)) {
    mapped[name] = toVendorQuestion(question);
  }
  return mapped;
}

function toDecisionAnswer(answer: unknown): DecisionAnswer | undefined {
  if (typeof answer !== 'object' || answer === null || !('type' in answer)) {
    return undefined;
  }
  const typed = answer as { type: unknown };
  if (typed.type === 'choice') {
    const value = answer as unknown as {
      choice: unknown;
      confidence: unknown;
      probabilities: unknown;
    };
    if (
      typeof value.choice !== 'string' ||
      typeof value.confidence !== 'number' ||
      typeof value.probabilities !== 'object' ||
      value.probabilities === null
    ) {
      return undefined;
    }
    const probabilities: Record<string, number> = {};
    for (const [label, probability] of Object.entries(
      value.probabilities as Record<string, unknown>
    )) {
      if (typeof probability === 'number') {
        probabilities[label] = probability;
      }
    }
    return {
      type: 'choice',
      choice: value.choice,
      confidence: value.confidence,
      probabilities
    };
  }
  if (typed.type === 'score') {
    const value = answer as unknown as {
      score: unknown;
      confidence: unknown;
      legend: unknown;
      probabilities: unknown;
    };
    if (
      typeof value.score !== 'number' ||
      typeof value.confidence !== 'number' ||
      typeof value.legend !== 'object' ||
      value.legend === null
    ) {
      return undefined;
    }
    const legend: Record<string, string> = {};
    for (const [level, description] of Object.entries(
      value.legend as Record<string, unknown>
    )) {
      if (typeof description === 'string') {
        legend[level] = description;
      }
    }
    const probabilities: Record<string, number> = {};
    for (const [level, probability] of Object.entries(
      (value.probabilities ?? {}) as Record<string, unknown>
    )) {
      if (typeof probability === 'number') {
        probabilities[level] = probability;
      }
    }
    return {
      type: 'score',
      score: value.score,
      confidence: value.confidence,
      legend,
      probabilities
    };
  }
  if (typed.type === 'noul') {
    const value = answer as unknown as { noul: unknown };
    if (typeof value.noul !== 'number') {
      return undefined;
    }
    return { type: 'noul', noul: value.noul };
  }
  return undefined;
}

/** Reduce a provider failure to a safe, non-leaking message. */
export function describeProviderFailure(error: unknown): {
  code: 'AI_TIMEOUT' | 'AI_UNAVAILABLE';
  message: string;
} {
  if (error instanceof APITimeoutError) {
    return {
      code: 'AI_TIMEOUT',
      message: `The provider did not answer within ${error.timeoutMs} ms.`
    };
  }
  if (error instanceof AuthenticationError) {
    return {
      code: 'AI_UNAVAILABLE',
      message: 'The provider rejected the configured API key.'
    };
  }
  if (error instanceof RateLimitError) {
    return {
      code: 'AI_UNAVAILABLE',
      message: 'The provider rate limit was reached. Retry after a short delay.'
    };
  }
  if (error instanceof APIError) {
    return {
      code: 'AI_UNAVAILABLE',
      message: `The provider returned HTTP ${error.status}.`
    };
  }
  if (error instanceof TypeSafeError) {
    return {
      code: 'AI_UNAVAILABLE',
      message: 'The provider call failed before a response was returned.'
    };
  }
  if (error instanceof Error && error.name === 'AbortError') {
    return { code: 'AI_TIMEOUT', message: 'The provider call was aborted.' };
  }
  return { code: 'AI_UNAVAILABLE', message: 'The provider call failed.' };
}

export class JevDecisionModel
  implements DecisionModel<DecisionRequest, DecisionResponse>
{
  readonly #apiKey: string | undefined;
  readonly #baseURL: string | undefined;
  readonly #model: string;
  readonly #timeoutMs: number;
  readonly #maxRetries: number;
  readonly #fetch: typeof fetch | undefined;
  #client: TypeSafeClient | undefined;

  constructor(options: JevAdapterOptions = {}) {
    this.#apiKey = options.apiKey;
    this.#baseURL = options.baseURL;
    this.#model = options.model && options.model.trim().length > 0
      ? options.model
      : DEFAULT_MODEL;
    this.#timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.#maxRetries = Math.max(0, Math.trunc(options.maxRetries ?? 0));
    this.#fetch = options.fetch;
  }

  info(): DecisionModelInfo {
    if (!this.#apiKey || this.#apiKey.trim().length === 0) {
      return {
        provider: 'typesafe-jev',
        model: this.#model,
        live: false,
        available: false,
        detail: 'TYPESAFE_API_KEY is not set, so live Jev calls are disabled.'
      };
    }
    return {
      provider: 'typesafe-jev',
      model: this.#model,
      live: true,
      available: true,
      detail: `Live Jev adapter configured for model ${this.#model}.`
    };
  }

  #getClient(): TypeSafeClient {
    if (this.#client) {
      return this.#client;
    }
    if (!this.#apiKey) {
      throw new AiGatewayError(
        'AI_UNAVAILABLE',
        'TYPESAFE_API_KEY is not set, so live Jev calls are disabled.'
      );
    }
    this.#client = new TypeSafeClient({
      apiKey: this.#apiKey,
      ...(this.#baseURL ? { baseURL: this.#baseURL } : {}),
      defaultModel: this.#model,
      timeout: this.#timeoutMs,
      retry: { maxRetries: this.#maxRetries },
      logLevel: 'off',
      ...(this.#fetch ? { fetch: this.#fetch } : {})
    });
    return this.#client;
  }

  async evaluate(input: DecisionRequest): Promise<DecisionResponse> {
    const client = this.#getClient();
    const questions = toVendorQuestions(input.questions);

    let result: Awaited<ReturnType<TypeSafeClient['systemOne']>>;
    try {
      result = await client.systemOne({
        state: input.state,
        questions,
        model: this.#model
      });
    } catch (error) {
      const failure = describeProviderFailure(error);
      throw new AiGatewayError(failure.code, failure.message);
    }

    const answers: Record<string, DecisionAnswer> = {};
    for (const [name, question] of Object.entries(input.questions)) {
      const mapped = toDecisionAnswer(result.answers[name]);
      // A well-behaved provider answers the question that was asked. Anything
      // else is dropped here, and the service reports a malformed answer.
      if (mapped && mapped.type === question.type) {
        answers[name] = mapped;
      }
    }

    return { model: result.model, answers };
  }
}
