import {
  AI_CONTRACT_VERSION,
  type AiErrorBody,
  type AiErrorEnvelope,
  type AiGatewayStatus,
  type AiResult,
  type ExplainDiagnosticsRequest,
  type ExplainDiagnosticsResult
} from './contracts.ts';

/**
 * Transport boundary for the AI gateway.
 *
 * The UI depends on this interface, not on `fetch` and not on a vendor. A build
 * without a gateway configured gets `OfflineAiTransport`, which fails with a
 * controlled message instead of fabricating an answer. Tests inject a scripted
 * transport. The TypeSafe vendor key never appears here: only an optional
 * gateway token, which must be supplied by the host at runtime.
 */

export interface AiTransport {
  readonly kind: 'http' | 'offline' | 'forge';
  /** Shown in the panel. Never claims live output unless it is live. */
  readonly label: string;
  explainDiagnostics(
    request: ExplainDiagnosticsRequest
  ): Promise<AiResult<ExplainDiagnosticsResult>>;
  status(): Promise<AiResult<AiGatewayStatus>>;
}

export interface HttpAiTransportOptions {
  baseUrl: string;
  /** Gateway bearer token, if the deployment requires one. Not a vendor key. */
  token?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

const DEFAULT_TIMEOUT_MS = 12_000;

function failure(code: string, message: string): { ok: false; error: AiErrorBody } {
  return { ok: false, error: { code, message } };
}

function trimBaseUrl(value: string): string {
  return value.replace(/\/+$/, '');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isExplainResult(value: unknown): value is ExplainDiagnosticsResult {
  if (!isRecord(value)) {
    return false;
  }
  const meta = value.meta;
  return (
    isRecord(meta) &&
    (meta.mode === 'live' || meta.mode === 'mock') &&
    Array.isArray(value.explanations) &&
    typeof value.summary === 'string' &&
    Array.isArray(value.ungrounded)
  );
}

export class HttpAiTransport implements AiTransport {
  readonly kind = 'http' as const;
  readonly label: string;
  readonly #baseUrl: string;
  readonly #token: string | undefined;
  readonly #timeoutMs: number;
  readonly #fetch: typeof fetch;

  constructor(options: HttpAiTransportOptions) {
    this.#baseUrl = trimBaseUrl(options.baseUrl);
    this.#token = options.token;
    this.#timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.#fetch = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
    this.label = 'FLLY AI gateway';
  }

  async #request(path: string, init: RequestInit = {}): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.#timeoutMs);
    try {
      const headers = new Headers(init.headers);
      headers.set('accept', 'application/json');
      if (init.body !== undefined) {
        headers.set('content-type', 'application/json');
      }
      if (this.#token) {
        headers.set('authorization', `Bearer ${this.#token}`);
      }
      const response = await this.#fetch(`${this.#baseUrl}${path}`, {
        ...init,
        headers,
        signal: controller.signal
      });
      const text = await response.text();
      let parsed: unknown;
      try {
        parsed = text.length > 0 ? JSON.parse(text) : undefined;
      } catch {
        throw new Error('The gateway returned a response that is not JSON.');
      }
      return { status: response.status, ok: response.ok, body: parsed };
    } finally {
      clearTimeout(timer);
    }
  }

  async explainDiagnostics(
    request: ExplainDiagnosticsRequest
  ): Promise<AiResult<ExplainDiagnosticsResult>> {
    let response: unknown;
    try {
      response = await this.#request('/v1/ai/explain-diagnostics', {
        method: 'POST',
        body: JSON.stringify(request)
      });
    } catch (error) {
      return controllerFailure(error);
    }

    const envelope = response as { status: number; ok: boolean; body: unknown };
    if (!envelope.ok) {
      const body = envelope.body;
      if (isRecord(body) && isRecord(body.error)) {
        const code = typeof body.error.code === 'string' ? body.error.code : 'AI_UNAVAILABLE';
        const message =
          typeof body.error.message === 'string'
            ? body.error.message
            : 'The AI gateway rejected the request.';
        return failure(code, message);
      }
      return failure('AI_UNAVAILABLE', `The AI gateway returned HTTP ${envelope.status}.`);
    }

    const body = envelope.body;
    if (!isRecord(body) || !isRecord(body.data)) {
      return failure('AI_MALFORMED_OUTPUT', 'The AI gateway returned an unexpected envelope.');
    }
    if (body.contractVersion !== AI_CONTRACT_VERSION) {
      return failure(
        'AI_CONTRACT_MISMATCH',
        `The AI gateway speaks contract v${String(body.contractVersion)}; this client expects v${AI_CONTRACT_VERSION}.`
      );
    }
    if (!isExplainResult(body.data)) {
      return failure('AI_MALFORMED_OUTPUT', 'The AI gateway returned an unexpected result.');
    }
    return { ok: true, value: body.data };
  }

  async status(): Promise<AiResult<AiGatewayStatus>> {
    let response: unknown;
    try {
      response = await this.#request('/health');
    } catch (error) {
      return controllerFailure(error);
    }
    const envelope = response as { status: number; ok: boolean; body: unknown };
    if (!envelope.ok) {
      return failure('AI_UNAVAILABLE', `The AI gateway returned HTTP ${envelope.status}.`);
    }
    const body = envelope.body;
    if (
      !isRecord(body) ||
      body.status !== 'ok' ||
      !Array.isArray(body.capabilities) ||
      !isRecord(body.readiness)
    ) {
      return failure('AI_MALFORMED_OUTPUT', 'The AI gateway returned an unexpected health payload.');
    }
    return { ok: true, value: body as unknown as AiGatewayStatus };
  }
}

function controllerFailure(error: unknown): { ok: false; error: AiErrorBody } {
  if (error instanceof Error && error.name === 'AbortError') {
    return failure('AI_TIMEOUT', 'The AI gateway did not answer before the client timeout.');
  }
  return failure(
    'AI_UNAVAILABLE',
    'The AI gateway could not be reached. Engineering results are unaffected.'
  );
}

/**
 * Forge resolver transport. Used when FLL runs inside Jira: the API key stays
 * in a Forge environment variable and the browser only calls a resolver.
 */
export class ForgeBridgeAiTransport implements AiTransport {
  readonly kind = 'forge' as const;
  readonly label = 'Jev (live via Forge)';

  async #invoke<T>(name: string, payload: Record<string, unknown>): Promise<AiResult<T>> {
    try {
      const bridge = await import('@forge/bridge');
      const raw = await bridge.invoke(name, payload);
      const wrapper = raw as unknown as { body?: unknown };
      const envelope = (wrapper && typeof wrapper === 'object' && 'body' in wrapper
        ? wrapper.body
        : raw) as { contractVersion?: number; data?: T; error?: { code?: string; message?: string } } | undefined;
      if (!envelope || typeof envelope !== 'object') {
        return failure('AI_MALFORMED_OUTPUT', 'The Forge resolver returned an empty response.');
      }
      if (envelope.error) {
        return failure(
          envelope.error.code ?? 'AI_UNAVAILABLE',
          envelope.error.message ?? 'The AI resolver rejected the request.'
        );
      }
      if (envelope.data === undefined) {
        return failure('AI_MALFORMED_OUTPUT', 'The Forge resolver returned no data.');
      }
      return { ok: true, value: envelope.data as T };
    } catch {
      return failure('AI_UNAVAILABLE', 'The Forge AI resolver could not be reached.');
    }
  }

  explainDiagnostics(request: ExplainDiagnosticsRequest): Promise<AiResult<ExplainDiagnosticsResult>> {
    return this.#invoke<ExplainDiagnosticsResult>('fllyJevExplain', request as unknown as Record<string, unknown>);
  }

  status(): Promise<AiResult<AiGatewayStatus>> {
    return this.#invoke<AiGatewayStatus>('fllyJevStatus', {});
  }
}

/**
 * Explicitly disconnected transport.
 *
 * It exists so that a standalone build shows an honest "not connected" state
 * rather than a fabricated explanation. Every answer is an error, never a
 * pretend live result.
 */
export class OfflineAiTransport implements AiTransport {
  readonly kind = 'offline' as const;
  readonly label = 'AI gateway not connected';

  async explainDiagnostics(): Promise<AiResult<ExplainDiagnosticsResult>> {
    return failure(
      'AI_UNAVAILABLE',
      'No AI gateway is configured for this build. Engineering results are unaffected.'
    );
  }

  async status(): Promise<AiResult<AiGatewayStatus>> {
    return failure(
      'AI_UNAVAILABLE',
      'No AI gateway is configured for this build.'
    );
  }
}

/** Build the transport from the build-time environment, falling back to offline. */
export function createDefaultTransport(): AiTransport {
  const url = import.meta.env.VITE_FLLY_AI_GATEWAY_URL;
  if (typeof url !== 'string' || url.trim().length === 0) {
    return new OfflineAiTransport();
  }
  const token = import.meta.env.VITE_FLLY_AI_GATEWAY_TOKEN;
  return new HttpAiTransport({
    baseUrl: url.trim(),
    ...(typeof token === 'string' && token.trim().length > 0 ? { token: token.trim() } : {})
  });
}

export type { AiErrorEnvelope };
