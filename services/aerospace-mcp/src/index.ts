#!/usr/bin/env node
import { fileURLToPath } from 'node:url';
import { realpathSync } from 'node:fs';
import { DATASET_VERSION, SERVER_NAME, SERVER_VERSION } from './domain/types.js';
import { startHttpServer, startStdioServer } from './transport/configure-transport.js';

/**
 * FLLY Aerospace MCP entry point.
 *
 *   flly-aerospace-mcp                       # stdio (default)
 *   flly-aerospace-mcp --transport http       # Streamable HTTP
 *   flly-aerospace-mcp --transport http --port 8787 --host 127.0.0.1
 *
 * HTTP mode requires FLLY_MCP_AUTH_TOKEN (at least 16 characters) and fails
 * closed when it is missing. Nothing is served unauthenticated except /healthz.
 */

type TransportKind = 'stdio' | 'http';

interface CliOptions {
  transport: TransportKind;
  host: string;
  port: number;
  token: string | undefined;
  allowedOrigin?: string;
}

const DEFAULT_PORT = 8787;
const MIN_TOKEN_LENGTH = 16;

function usage(): string {
  return [
    `${SERVER_NAME} ${SERVER_VERSION} (dataset ${DATASET_VERSION})`,
    '',
    'Usage: flly-aerospace-mcp [options]',
    '',
    'Options:',
    '  --transport stdio|http   Transport to serve (default: stdio)',
    '  --host <address>         HTTP bind address (default: 127.0.0.1)',
    '  --port <number>          HTTP port (default: 8787)',
    '  --allowed-origin <url>   Optional browser origin for CORS',
    '  --help                   Show this help',
    '',
    'Environment:',
    '  FLLY_MCP_AUTH_TOKEN      Required bearer token for HTTP mode',
    '  FLLY_MCP_HOST            Default HTTP host',
    '  FLLY_MCP_PORT            Default HTTP port',
    '  FLLY_MCP_ALLOWED_ORIGIN  Optional browser origin for CORS'
  ].join('\n');
}

function parseArgs(argv: readonly string[]): CliOptions {
  let transport: TransportKind = 'stdio';
  let host = process.env.FLLY_MCP_HOST ?? '127.0.0.1';
  let port = Number(process.env.FLLY_MCP_PORT ?? DEFAULT_PORT);
  let allowedOrigin = process.env.FLLY_MCP_ALLOWED_ORIGIN;
  const token = process.env.FLLY_MCP_AUTH_TOKEN;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    const next = () => {
      const value = argv[index + 1];
      if (!value) {
        throw new Error(`Missing value for ${arg}.`);
      }
      index += 1;
      return value;
    };

    switch (arg) {
      case '--transport': {
        const value = next();
        if (value !== 'stdio' && value !== 'http') {
          throw new Error(`Unknown transport "${value}". Use stdio or http.`);
        }
        transport = value;
        break;
      }
      case '--host':
        host = next();
        break;
      case '--port':
        port = Number(next());
        break;
      case '--allowed-origin':
        allowedOrigin = next();
        break;
      case '--help':
      case '-h':
        console.log(usage());
        process.exit(0);
        break;
      default:
        throw new Error(`Unknown option "${arg}".`);
    }
  }

  if (!Number.isInteger(port) || port < 0 || port > 65_535) {
    throw new Error(`Invalid port "${port}".`);
  }

  return {
    transport,
    host,
    port,
    token,
    ...(allowedOrigin ? { allowedOrigin } : {})
  };
}

async function main(): Promise<void> {
  let options: CliOptions;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error(usage());
    process.exitCode = 2;
    return;
  }

  if (options.transport === 'stdio') {
    const running = await startStdioServer();
    const shutdown = async (signal: string) => {
      console.error(`${SERVER_NAME} received ${signal}; closing stdio transport.`);
      await running.close().catch(() => undefined);
      process.exit(0);
    };
    process.once('SIGINT', () => void shutdown('SIGINT'));
    process.once('SIGTERM', () => void shutdown('SIGTERM'));
    return;
  }

  if (!options.token || options.token.length < MIN_TOKEN_LENGTH) {
    console.error(
      `HTTP mode requires FLLY_MCP_AUTH_TOKEN with at least ${MIN_TOKEN_LENGTH} characters. Refusing to start without authentication.`
    );
    process.exitCode = 2;
    return;
  }

  const running = await startHttpServer({
    host: options.host,
    port: options.port,
    token: options.token,
    ...(options.allowedOrigin ? { allowedOrigin: options.allowedOrigin } : {})
  });

  const shutdown = async (signal: string) => {
    console.error(`${SERVER_NAME} received ${signal}; draining HTTP connections.`);
    await running.close().catch(() => undefined);
    process.exit(0);
  };
  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));
}

function isMainModule(): boolean {
  const entry = process.argv[1];
  if (!entry) {
    return false;
  }
  try {
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMainModule()) {
  main().catch((error: unknown) => {
    console.error(
      `${SERVER_NAME} failed to start: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
    process.exitCode = 1;
  });
}

export { parseArgs, usage };
