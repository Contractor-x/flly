import { ConfigError, isLoopbackHost, loadConfig, type GatewayConfig } from './config.js';
import { JevDecisionModel } from './adapters/jev.adapter.js';
import { JevStationDecisionModel } from './adapters/jevstation.adapter.js';
import { MockDecisionModel } from './adapters/mock.adapter.js';
import { AI_CONTRACT_VERSION, AI_GATEWAY_NAME, AI_GATEWAY_VERSION } from './domain/contracts.js';
import { InterpretationService } from './services/interpretation.service.js';
import { createGatewayServer } from './server/http.js';

/**
 * FLLY AI gateway entry point.
 *
 * The vendor key never leaves this process. The only things printed are the
 * bind address, the configured mode, and whether a live provider is ready —
 * never the key, a header, or an evidence body.
 */

export interface ComposedGateway {
  service: InterpretationService;
  config: GatewayConfig;
  summary: {
    name: string;
    version: string;
    contractVersion: number;
    host: string;
    port: number;
    mode: string;
    liveReady: boolean;
    liveDetail: string;
    auth: 'bearer' | 'loopback-development';
  };
}

export function composeGateway(config: GatewayConfig): ComposedGateway {
  const mock = new MockDecisionModel();

  const live =
    config.mode === 'mock'
      ? undefined
      : config.live.stationKey
        ? new JevStationDecisionModel({
            apiKey: config.live.stationKey,
            baseURL: config.live.stationURL,
            model: config.live.stationModel,
            timeoutMs: config.timeoutMs
          })
        : new JevDecisionModel({
            apiKey: config.live.apiKey,
            baseURL: config.live.baseURL,
            model: config.live.model,
            timeoutMs: config.timeoutMs
          });

  const service = new InterpretationService({
    mode: config.mode,
    ...(live ? { live, liveInfo: () => live.info() } : {}),
    mock,
    timeoutMs: config.timeoutMs
  });

  const readiness = service.status();

  return {
    service,
    config,
    summary: {
      name: AI_GATEWAY_NAME,
      version: AI_GATEWAY_VERSION,
      contractVersion: AI_CONTRACT_VERSION,
      host: config.host,
      port: config.port,
      mode: config.mode,
      liveReady: readiness.live.available,
      liveDetail: readiness.live.detail,
      auth: config.token ? 'bearer' : 'loopback-development'
    }
  };
}

export function startGateway(config: GatewayConfig): {
  gateway: ComposedGateway;
  close: () => Promise<void>;
} {
  const gateway = composeGateway(config);
  const server = createGatewayServer({
    service: gateway.service,
    token: config.token,
    allowedOrigin: config.allowedOrigin,
    maxBodyBytes: config.maxBodyBytes
  });

  if (!isLoopbackHost(config.host) && !config.token) {
    // loadConfig already enforces this; keep the guard next to the bind.
    throw new ConfigError(
      'Refusing to bind a non-loopback host without FLLY_AI_GATEWAY_TOKEN.'
    );
  }

  server.listen(config.port, config.host);

  const close = async (): Promise<void> => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });
  };

  return { gateway, close };
}

function main(): void {
  let config: GatewayConfig;
  try {
    config = loadConfig(process.env);
  } catch (error) {
    if (error instanceof ConfigError) {
      process.stderr.write(`FLLY AI gateway configuration error: ${error.message}\n`);
      process.exitCode = 1;
      return;
    }
    throw error;
  }

  const { gateway } = startGateway(config);
  const { summary } = gateway;

  process.stdout.write(
    [
      `${summary.name} ${summary.version} (contract v${summary.contractVersion})`,
      `listening on http://${summary.host}:${summary.port}`,
      `mode: ${summary.mode}`,
      `live provider: ${summary.liveReady ? 'ready' : 'not ready — ' + summary.liveDetail}`,
      `auth: ${summary.auth}`,
      summary.mode === 'mock'
        ? 'Answers are labelled mock output. No vendor call will be made.'
        : ''
    ]
      .filter((line) => line.length > 0)
      .join('\n') + '\n'
  );

  const shutdown = (): void => {
    process.stdout.write('Shutting down FLLY AI gateway.\n');
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

const isEntryPoint =
  process.argv[1] !== undefined && import.meta.url === `file://${process.argv[1]}`;

if (isEntryPoint) {
  main();
}
