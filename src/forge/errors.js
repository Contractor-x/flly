/**
 * Controlled errors for the FLL Jira resolvers.
 *
 * A ForgeError is safe to return to a Custom UI: its message never contains a
 * Jira response body, a header, a stack trace, or a credential. Provider
 * failures are reduced to a stable code and a short, fixed sentence here.
 */

export const FORGE_ERROR_CODES = [
  'INVALID_INPUT',
  'UNAUTHORIZED',
  'FORBIDDEN',
  'NOT_FOUND',
  'RATE_LIMITED',
  'UPSTREAM_ERROR',
  'STORAGE_ERROR',
  'INTERNAL'
];

export class ForgeError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'ForgeError';
    this.code = code;
  }
}

export function invalidInput(message) {
  return new ForgeError('INVALID_INPUT', message);
}

export function forbidden(message = 'You do not have permission to perform this Jira action.') {
  return new ForgeError('FORBIDDEN', message);
}

export function notFound(message = 'The requested Jira resource was not found.') {
  return new ForgeError('NOT_FOUND', message);
}

export function rateLimited() {
  return new ForgeError(
    'RATE_LIMITED',
    'Jira is rate limiting requests. Wait a moment and try again.'
  );
}

export function upstreamError() {
  return new ForgeError(
    'UPSTREAM_ERROR',
    'Jira could not complete the request. No data was changed.'
  );
}

export function storageError() {
  return new ForgeError(
    'STORAGE_ERROR',
    'The app could not read or write its stored FLL links.'
  );
}

/**
 * Map a Jira REST response status to a controlled error.
 * Returns null for 2xx so callers can proceed to parse the body.
 */
export function statusError(status) {
  if (status >= 200 && status < 300) {
    return null;
  }
  if (status === 401) {
    return new ForgeError(
      'UNAUTHORIZED',
      'Jira needs permission to act for this user. Grant access and retry.'
    );
  }
  if (status === 403) {
    return forbidden();
  }
  if (status === 404) {
    return notFound();
  }
  if (status === 429) {
    return rateLimited();
  }
  if (status >= 500) {
    return upstreamError();
  }
  return invalidInput(`Jira rejected the request with HTTP ${status}.`);
}
