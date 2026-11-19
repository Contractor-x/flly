import { AI_MODES, type AiMode } from './domain/contracts.js';

/**
 * Gateway configuration.
 *
 * The TypeSafe key is read from the environment and never written to a
 * response, a log line, or the frontend bundle. `TYPESAFE_*` names match the
 * vendor SDK's documented environment variables.
 */

export interface GatewayConfig {
  host: string;
  port: number;
  mode: AiMode;
  token: string | undefined;
  allowedOrigin: string | undefined;
  timeoutMs: number;
  maxBodyBytes: number;
  live: {
    apiKey: string | undefined;
    baseURL: string | undefined;
    model: string | undefined;
    stationKey: string | undefined;
    stationURL: string | undefined;
    stationModel: string | undefined;
  };
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

const LOOPBACK_HOSTS = new Set(['127.0.0.1', '::1', 'localhost']);

export function isLoopbackHost(host: string): boolean {
  return LOOPBACK_HOSTS.has(host);
}

function readMode(value: string | undefined): AiMode {
  if (value === undefined || value.trim().length === 0) {
    return 'auto';
  }
  const normalised = value.trim().toLowerCase();
  if ((AI_MODES as readonly string[]).includes(normalised)) {
    return normalised as AiMode;
  }
  throw new ConfigError(
    `FLLY_AI_MODE must be one of ${AI_MODES.join(', ')}; received "${value}".`
  );
}

function readNumber(
  value: string | undefined,
  fallback: number,
  name: string,
  minimum: number,
  maximum: number
): number {
  if (value === undefined || value.trim().length === 0) {
    return fallback;
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new ConfigError(
      `${name} must be an integer between ${minimum} and ${maximum}; received "${value}".`
    );
  }
  return parsed;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): GatewayConfig {
  const host = env.FLLY_AI_HOST?.trim() || '127.0.0.1';
  const mode = readMode(env.FLLY_AI_MODE);
  const token = env.FLLY_AI_GATEWAY_TOKEN?.trim() || undefined;
  const allowedOrigin = env.FLLY_AI_ALLOWED_ORIGIN?.trim() || undefined;

  if (!isLoopbackHost(host) && !token) {
    throw new ConfigError(
      'FLLY_AI_GATEWAY_TOKEN is required when the gateway binds to a non-loopback host.'
    );
  }

  if (allowedOrigin && !/^https?:\/\/[A-Za-z0-9.-]+(?::\d+)?$/.test(allowedOrigin)) {
    throw new ConfigError(
      'FLLY_AI_ALLOWED_ORIGIN must be a single http(s) origin without a path.'
    );
  }

  return {
    host,
    port: readNumber(env.FLLY_AI_PORT, 8791, 'FLLY_AI_PORT', 1, 65535),
    mode,
    token,
    allowedOrigin,
    timeoutMs: readNumber(env.FLLY_AI_TIMEOUT_MS, 9000, 'FLLY_AI_TIMEOUT_MS', 250, 60000),
    maxBodyBytes: readNumber(env.FLLY_AI_MAX_BODY_BYTES, 262144, 'FLLY_AI_MAX_BODY_BYTES', 4096, 4_194_304),
    live: {
      apiKey: env.TYPESAFE_API_KEY?.trim() || undefined,
      baseURL: env.TYPESAFE_BASE_URL?.trim() || undefined,
      model: env.TYPESAFE_MODEL?.trim() || undefined,
      stationKey: env.JEVSTATION_API_KEY?.trim() || undefined,
      stationURL: env.JEVSTATION_BASE_URL?.trim() || undefined,
      stationModel: env.JEVSTATION_MODEL?.trim() || undefined
    }
  };
}
