import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import {
  DATASET_VERSION,
  KNOWLEDGE_SCHEMA_VERSION,
  SERVER_NAME,
  SERVER_VERSION
} from '../domain/types.js';
import { VERIFICATION_DISCLAIMER } from '../domain/provenance.js';
import { ServiceError } from '../services/errors.js';

/**
 * Uniform MCP tool envelopes.
 *
 * Every success is versioned, every failure is structured, and no stack trace
 * or internal path crosses the protocol boundary.
 */

const MAX_TEXT_LENGTH = 64_000;

function envelope(data: Record<string, unknown>) {
  return {
    ok: true,
    schemaVersion: KNOWLEDGE_SCHEMA_VERSION,
    datasetVersion: DATASET_VERSION,
    server: { name: SERVER_NAME, version: SERVER_VERSION },
    disclaimer: VERIFICATION_DISCLAIMER,
    data
  };
}

function boundedText(payload: unknown): string {
  const text = JSON.stringify(payload, null, 2);
  if (text.length <= MAX_TEXT_LENGTH) {
    return text;
  }
  return `${text.slice(0, MAX_TEXT_LENGTH)}\n… response text truncated; structuredContent retains the bounded data.`;
}

export function success(data: Record<string, unknown>): CallToolResult {
  const payload = envelope(data);
  return {
    content: [{ type: 'text', text: boundedText(payload) }],
    structuredContent: payload as Record<string, unknown>
  };
}

export function failure(error: unknown): CallToolResult {
  const serviceError =
    error instanceof ServiceError
      ? error
      : new ServiceError(
          'INTERNAL_ERROR',
          'The aerospace knowledge service could not complete the request.'
        );

  const payload = {
    ok: false,
    schemaVersion: KNOWLEDGE_SCHEMA_VERSION,
    datasetVersion: DATASET_VERSION,
    server: { name: SERVER_NAME, version: SERVER_VERSION },
    error: {
      code: serviceError.code,
      message: serviceError.message,
      ...(serviceError.details ? { details: serviceError.details } : {})
    }
  };

  return {
    isError: true,
    content: [{ type: 'text', text: boundedText(payload) }],
    structuredContent: payload as Record<string, unknown>
  };
}

export async function runTool<T extends Record<string, unknown>>(
  operation: () => T | Promise<T>
): Promise<CallToolResult> {
  try {
    return success(await operation());
  } catch (error) {
    return failure(error);
  }
}

export const READ_ONLY_ANNOTATIONS = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false
} as const;
