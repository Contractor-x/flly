/** Controlled service errors that become structured MCP tool errors. */
export type ServiceErrorCode =
  | 'INVALID_INPUT'
  | 'NOT_FOUND'
  | 'AMBIGUOUS_QUERY'
  | 'DATA_SOURCE_UNAVAILABLE'
  | 'INTERNAL_ERROR';

export class ServiceError extends Error {
  readonly code: ServiceErrorCode;
  readonly details: Record<string, unknown> | undefined;

  constructor(
    code: ServiceErrorCode,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'ServiceError';
    this.code = code;
    this.details = details;
  }
}

/**
 * Raised by a repository when the backing store cannot answer.
 *
 * Tools surface this as DATA_SOURCE_UNAVAILABLE, so a client can distinguish a
 * transient data problem from invalid input or a missing record.
 */
export class DataSourceUnavailableError extends ServiceError {
  constructor(
    message = 'The aerospace knowledge data source is unavailable.',
    details?: Record<string, unknown>
  ) {
    super('DATA_SOURCE_UNAVAILABLE', message, details);
    this.name = 'DataSourceUnavailableError';
  }
}
