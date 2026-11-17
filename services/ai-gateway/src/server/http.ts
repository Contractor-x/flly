import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import {
  AI_CAPABILITIES,
  AI_CONTRACT_VERSION,
  AI_GATEWAY_NAME,
  AI_GATEWAY_VERSION,
  type AiCapability,
  type AiErrorCode
} from '../domain/contracts.js';
import { AiGatewayError } from '../domain/errors.js';
import type { InterpretationService } from '../services/interpretation.service.js';

/**
 * HTTP surface of the FLLY AI gateway.
 *
 * The transport is deliberately thin: it authenticates, bounds the body, maps
 * an error code to a status, and wraps the service result in a versioned
 * envelope. No engineering, grounding, or composition logic lives here, so the
 * same service can be driven from a test without opening a socket.
 */

export interface GatewayHttpOptions {
  service: InterpretationService;
  /** Bearer token. When absent, the gateway is loopback-only development mode. */
  token?: string | undefined;
  /** Optional single allowed CORS origin, e.g. the Forge app origin. */
  allowedOrigin?: string | undefined;
  maxBodyBytes?: number;
}

export interface GatewayErrorBody {
  code: AiErrorCode;
  message: string;
}

const STATUS_BY_CODE: Record<AiErrorCode, number> = {
  INVALID_INPUT: 400,
  UNAUTHORIZED: 401,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  PAYLOAD_TOO_LARGE: 413,
  AI_UNAVAILABLE: 503,
  AI_TIMEOUT: 504,
  AI_MALFORMED_OUTPUT: 502,
  INTERNAL: 500
};

const DEFAULT_MAX_BODY_BYTES = 262_144;

const CAPABILITY_BY_PATH: Record<string, AiCapability> = {
  '/v1/ai/explain-diagnostics': 'explain-diagnostics',
  '/v1/ai/rank-investigations': 'rank-investigations',
  '/v1/ai/map-concept': 'map-concept',
  '/v1/ai/structure-comparison': 'structure-comparison'
};

function envelope(data: unknown): unknown {
  return {
    contractVersion: AI_CONTRACT_VERSION,
    gateway: { name: AI_GATEWAY_NAME, version: AI_GATEWAY_VERSION },
    data
  };
}

function errorEnvelope(error: GatewayErrorBody): unknown {
  return {
    contractVersion: AI_CONTRACT_VERSION,
    gateway: { name: AI_GATEWAY_NAME, version: AI_GATEWAY_VERSION },
    error
  };
}

function applyCommonHeaders(response: ServerResponse, options: GatewayHttpOptions): void {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  if (options.allowedOrigin) {
    response.setHeader('Access-Control-Allow-Origin', options.allowedOrigin);
    response.setHeader('Vary', 'Origin');
  }
}

function sendJson(
  response: ServerResponse,
  status: number,
  body: unknown,
  options: GatewayHttpOptions
): void {
  const payload = JSON.stringify(body);
  applyCommonHeaders(response, options);
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Content-Length', Buffer.byteLength(payload).toString());
  response.statusCode = status;
  response.end(payload);
}

function sendError(
  response: ServerResponse,
  error: GatewayErrorBody,
  options: GatewayHttpOptions
): void {
  sendJson(response, STATUS_BY_CODE[error.code] ?? 500, errorEnvelope(error), options);
}

function authorised(request: IncomingMessage, token: string | undefined): boolean {
  if (!token) {
    // Loopback development mode: no token configured, so nothing to compare.
    return true;
  }
  const header = request.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) {
    return false;
  }
  const supplied = header.slice('Bearer '.length).trim();
  if (supplied.length !== token.length) {
    return false;
  }
  // Constant-time-ish comparison without importing node:crypto into the hot path.
  let difference = 0;
  for (let index = 0; index < token.length; index += 1) {
    difference |= supplied.charCodeAt(index) ^ token.charCodeAt(index);
  }
  return difference === 0;
}

function readBody(
  request: IncomingMessage,
  maxBodyBytes: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let rejected = false;

    request.on('data', (chunk: Buffer) => {
      if (rejected) {
        return;
      }
      size += chunk.length;
      if (size > maxBodyBytes) {
        rejected = true;
        chunks.length = 0;
        reject(
          new AiGatewayError(
            'PAYLOAD_TOO_LARGE',
            `Request body exceeds the ${maxBodyBytes} byte limit.`
          )
        );
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
      if (rejected) {
        return;
      }
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    request.on('error', (error: Error) => {
      reject(
        new AiGatewayError('INVALID_INPUT', `The request body could not be read: ${error.message}`)
      );
    });
  });
}

function parseJsonBody(text: string): unknown {
  if (text.trim().length === 0) {
    throw new AiGatewayError('INVALID_INPUT', 'A JSON request body is required.');
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new AiGatewayError('INVALID_INPUT', 'The request body is not valid JSON.');
  }
}

function statusPayload(service: InterpretationService): unknown {
  return {
    status: 'ok',
    mode: service.mode,
    capabilities: AI_CAPABILITIES,
    readiness: service.status()
  };
}

/**
 * Build a Node request handler.
 *
 * Routes:
 *   GET  /health
 *   GET  /v1/ai/capabilities
 *   POST /v1/ai/explain-diagnostics
 *   POST /v1/ai/rank-investigations
 *   POST /v1/ai/map-concept
 *   POST /v1/ai/structure-comparison
 *
 * Errors always come back as `{ ..., error: { code, message } }` with a status
 * chosen from the code. Provider detail never crosses this boundary.
 */
export function createGatewayHandler(
  options: GatewayHttpOptions
): (request: IncomingMessage, response: ServerResponse) => Promise<void> {
  const maxBodyBytes = options.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES;

  return async (request, response) => {
    const method = request.method ?? 'GET';
    const url = new URL(request.url ?? '/', 'http://gateway.local');
    const path = url.pathname;

    try {
      if (method === 'OPTIONS') {
        applyCommonHeaders(response, options);
        response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        response.setHeader('Access-Control-Allow-Headers', 'authorization, content-type');
        response.setHeader('Access-Control-Max-Age', '600');
        response.statusCode = 204;
        response.end();
        return;
      }

      if (path === '/health') {
        if (method !== 'GET') {
          sendError(
            response,
            { code: 'METHOD_NOT_ALLOWED', message: 'Use GET for /health.' },
            options
          );
          return;
        }
        sendJson(response, 200, statusPayload(options.service), options);
        return;
      }

      const isApiPath = path.startsWith('/v1/ai/');
      if (!isApiPath) {
        sendError(
          response,
          { code: 'NOT_FOUND', message: `No route for ${method} ${path}.` },
          options
        );
        return;
      }

      if (!authorised(request, options.token)) {
        sendError(
          response,
          { code: 'UNAUTHORIZED', message: 'A valid bearer token is required.' },
          options
        );
        return;
      }

      if (path === '/v1/ai/capabilities') {
        if (method !== 'GET') {
          sendError(
            response,
            { code: 'METHOD_NOT_ALLOWED', message: 'Use GET for /v1/ai/capabilities.' },
            options
          );
          return;
        }
        sendJson(response, 200, envelope(statusPayload(options.service)), options);
        return;
      }

      const capability = CAPABILITY_BY_PATH[path];
      if (!capability) {
        sendError(
          response,
          { code: 'NOT_FOUND', message: `No route for ${method} ${path}.` },
          options
        );
        return;
      }

      if (method !== 'POST') {
        sendError(
          response,
          {
            code: 'METHOD_NOT_ALLOWED',
            message: `Use POST for ${path}.`
          },
          options
        );
        return;
      }

      const text = await readBody(request, maxBodyBytes);
      const body = parseJsonBody(text);

      const result = await interpret(options.service, capability, body);
      if (!result.ok) {
        sendError(
          response,
          { code: result.error.code, message: result.error.message },
          options
        );
        return;
      }
      sendJson(response, 200, envelope(result.value), options);
    } catch (error) {
      if (error instanceof AiGatewayError) {
        sendError(response, { code: error.code, message: error.message }, options);
        return;
      }
      sendError(
        response,
        {
          code: 'INTERNAL',
          message: 'The gateway failed to handle the request.'
        },
        options
      );
    }
  };
}

function interpret(
  service: InterpretationService,
  capability: AiCapability,
  body: unknown
) {
  switch (capability) {
    case 'explain-diagnostics':
      return service.explainDiagnostics(body);
    case 'rank-investigations':
      return service.rankInvestigations(body);
    case 'map-concept':
      return service.mapConcept(body);
    case 'structure-comparison':
      return service.structureComparison(body);
  }
}

/** Compose the handler into a plain Node HTTP server. */
export function createGatewayServer(options: GatewayHttpOptions): Server {
  return createServer(createGatewayHandler(options));
}
