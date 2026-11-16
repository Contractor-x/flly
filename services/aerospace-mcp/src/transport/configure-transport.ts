import { createHash, timingSafeEqual } from 'node:crypto';
import {
  createServer as createHttpServer,
  type IncomingMessage,
  type Server as NodeHttpServer,
  type ServerResponse
} from 'node:http';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { DATASET_VERSION, SERVER_NAME, SERVER_VERSION } from '../domain/types.js';
import type { AerospaceServices } from '../services/index.js';
import { createAerospaceServer } from '../server/create-server.js';

/**
 * Transport configuration.
 *
 * Two transports share one server assembly:
 * - stdio for local clients and editor integrations;
 * - stateless Streamable HTTP for remote clients, protected by a bearer token
 *   compared in constant time.
 *
 * Logging goes to stderr on stdio because stdout is the protocol channel.
 */

export const MAX_BODY_BYTES = 1_048_576; // 1 MiB

const MAX_BODY_MESSAGE =
  'Request body exceeds the 1 MiB limit for this MCP endpoint.';

export interface HttpServerOptions {
  host: string;
  port: number;
  token: string;
  services?: AerospaceServices;
  /** Optional browser origin allowed by CORS. Omit to send no CORS headers. */
  allowedOrigin?: string;
  /** Optional logger for lifecycle messages. */
  logger?: (message: string) => void;
}

export interface RunningHttpServer {
  server: NodeHttpServer;
  host: string;
  port: number;
  url: string;
  close: () => Promise<void>;
}

function digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

/** Constant-time token comparison that does not leak length through timing. */
export function tokenMatches(expected: string, provided: string | undefined): boolean {
  if (!expected || !provided) {
    return false;
  }
  return timingSafeEqual(digest(expected), digest(provided));
}

function bearerToken(req: IncomingMessage): string | undefined {
  const header = req.headers.authorization;
  if (!header) {
    return undefined;
  }
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match?.[1]?.trim();
}

function sendJson(
  res: ServerResponse,
  status: number,
  payload: unknown,
  headers: Record<string, string> = {}
): void {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
    ...headers
  });
  res.end(body);
}

function sendJsonRpcError(
  res: ServerResponse,
  status: number,
  code: number,
  message: string,
  headers: Record<string, string> = {}
): void {
  sendJson(
    res,
    status,
    { jsonrpc: '2.0', error: { code, message }, id: null },
    headers
  );
}

async function readBody(
  req: IncomingMessage
): Promise<{ ok: true; value: unknown } | { ok: false; status: number; message: string }> {
  const declared = Number(req.headers['content-length'] ?? '0');
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    req.resume();
    return { ok: false, status: 413, message: MAX_BODY_MESSAGE };
  }

  const chunks: Buffer[] = [];
  let size = 0;

  try {
    for await (const chunk of req) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string);
      size += buffer.length;
      if (size > MAX_BODY_BYTES) {
        req.destroy();
        return { ok: false, status: 413, message: MAX_BODY_MESSAGE };
      }
      chunks.push(buffer);
    }
  } catch {
    return { ok: false, status: 400, message: 'The request body could not be read.' };
  }

  if (size === 0) {
    return { ok: false, status: 400, message: 'A JSON-RPC body is required.' };
  }

  try {
    return { ok: true, value: JSON.parse(Buffer.concat(chunks).toString('utf8')) };
  } catch {
    return { ok: false, status: 400, message: 'The request body is not valid JSON.' };
  }
}

export interface StartStdioOptions {
  services?: AerospaceServices;
  logger?: (message: string) => void;
}

export async function startStdioServer(
  options: StartStdioOptions = {}
): Promise<{ server: McpServer; close: () => Promise<void> }> {
  const logger = options.logger ?? ((message: string) => console.error(message));
  const server = createAerospaceServer(
    options.services ? { services: options.services } : {}
  );
  const transport = new StdioServerTransport();
  await server.connect(transport);
  logger(
    `${SERVER_NAME} ${SERVER_VERSION} ready on stdio (dataset ${DATASET_VERSION}).`
  );

  return {
    server,
    close: async () => {
      await server.close();
    }
  };
}

export async function startHttpServer(
  options: HttpServerOptions
): Promise<RunningHttpServer> {
  const logger = options.logger ?? ((message: string) => console.error(message));
  const startedAt = Date.now();
  const services = options.services;

  const server = createHttpServer((req, res) => {
    void handleHttpRequest(req, res).catch((error: unknown) => {
      logger(
        `Unhandled HTTP error: ${error instanceof Error ? error.message : String(error)}`
      );
      if (!res.headersSent) {
        sendJsonRpcError(res, 500, -32603, 'Internal server error.');
      } else {
        res.destroy();
      }
    });
  });

  async function handleHttpRequest(
    req: IncomingMessage,
    res: ServerResponse
  ): Promise<void> {
    const origin = options.allowedOrigin;
    if (origin) {
      res.setHeader('access-control-allow-origin', origin);
      res.setHeader('vary', 'origin');
      res.setHeader('access-control-allow-headers', 'authorization, content-type, mcp-protocol-version, mcp-session-id');
      res.setHeader('access-control-allow-methods', 'POST, GET, OPTIONS');
      res.setHeader('access-control-expose-headers', 'mcp-session-id');
    }

    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);

    if (url.pathname === '/healthz') {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        sendJson(res, 405, { error: 'Method not allowed.' }, { allow: 'GET, HEAD' });
        return;
      }
      sendJson(res, 200, {
        status: 'ok',
        server: SERVER_NAME,
        version: SERVER_VERSION,
        datasetVersion: DATASET_VERSION,
        transport: 'streamable-http',
        authRequired: true,
        uptimeSeconds: Math.round((Date.now() - startedAt) / 1000)
      });
      return;
    }

    if (url.pathname !== '/mcp') {
      sendJson(res, 404, { error: 'Not found.' });
      return;
    }

    if (req.method === 'OPTIONS') {
      res.writeHead(204, { 'content-length': '0' });
      res.end();
      return;
    }

    if (!tokenMatches(options.token, bearerToken(req))) {
      sendJsonRpcError(
        res,
        401,
        -32001,
        'A valid bearer token is required.',
        { 'www-authenticate': 'Bearer realm="flly-aerospace-mcp"' }
      );
      return;
    }

    if (req.method !== 'POST') {
      sendJsonRpcError(
        res,
        405,
        -32000,
        'This stateless endpoint accepts POST requests only.',
        { allow: 'POST, OPTIONS' }
      );
      return;
    }

    const contentType = req.headers['content-type'] ?? '';
    if (!contentType.toLowerCase().includes('application/json')) {
      sendJsonRpcError(
        res,
        415,
        -32600,
        'Content-Type must be application/json.'
      );
      return;
    }

    const body = await readBody(req);
    if (!body.ok) {
      sendJsonRpcError(res, body.status, -32600, body.message);
      return;
    }

    const mcpServer = createAerospaceServer(services ? { services } : {});
    // Omitting sessionIdGenerator selects stateless mode. A fresh server and
    // transport per request prevents state from leaking between callers.
    const transport = new StreamableHTTPServerTransport({
      enableJsonResponse: true
    });

    try {
      // The SDK's Transport type uses non-optional callbacks, while the
      // Streamable transport exposes optional ones. The cast crosses that
      // declaration mismatch without changing runtime behaviour.
      await mcpServer.connect(
        transport as unknown as Parameters<McpServer['connect']>[0]
      );
      await transport.handleRequest(req, res, body.value);
    } finally {
      if (res.writableEnded) {
        await transport.close().catch(() => undefined);
        await mcpServer.close().catch(() => undefined);
      } else {
        res.once('close', () => {
          void transport.close().catch(() => undefined);
          void mcpServer.close().catch(() => undefined);
        });
      }
    }
  }

  await new Promise<void>((resolve, reject) => {
    const onError = (error: Error) => {
      server.off('listening', onListening);
      reject(error);
    };
    const onListening = () => {
      server.off('error', onError);
      resolve();
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(options.port, options.host);
  });

  const address = server.address();
  if (!address || typeof address === 'string') {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    throw new Error('HTTP server did not bind to a TCP port.');
  }

  const host = options.host === '0.0.0.0' || options.host === '::'
    ? '127.0.0.1'
    : options.host;
  const url = `http://${host}:${address.port}`;
  logger(
    `${SERVER_NAME} ${SERVER_VERSION} ready on ${url}/mcp (dataset ${DATASET_VERSION}).`
  );

  return {
    server,
    host,
    port: address.port,
    url,
    close: async () => {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
          } else {
            resolve();
          }
        });
        server.closeAllConnections();
      });
    }
  };
}
