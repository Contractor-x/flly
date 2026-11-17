import type { AiErrorCode } from './contracts.js';

/**
 * A controlled gateway failure.
 *
 * `message` is safe to return to a client: it never contains a provider
 * response body, a header, or key material. Provider detail is reduced to a
 * status code or an error class before it reaches this object.
 */
export class AiGatewayError extends Error {
  readonly code: AiErrorCode;

  constructor(code: AiErrorCode, message: string) {
    super(message);
    this.name = 'AiGatewayError';
    this.code = code;
  }
}

export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: AiGatewayError };

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function err<T>(code: AiErrorCode, message: string): Result<T> {
  return { ok: false, error: new AiGatewayError(code, message) };
}

export function isAbort(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    (error as { name?: unknown }).name === 'AbortError'
  );
}
