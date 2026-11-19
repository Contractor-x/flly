import assert from 'node:assert/strict';
import test from 'node:test';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { MockDecisionModel } from '../src/adapters/mock.adapter.js';
import { InterpretationService } from '../src/services/interpretation.service.js';
import { createGatewayServer } from '../src/server/http.js';
import { composeGateway } from '../src/index.js';
import type { GatewayConfig } from '../src/config.js';
import { explainRequest } from './fixtures.js';

const TOKEN = 'gateway-test-token';

function buildService(mode: 'mock' | 'auto' = 'mock'): InterpretationService {
  return new InterpretationService({
    mode,
    mock: new MockDecisionModel(),
    clock: () => new Date('2026-01-02T03:04:05.000Z')
  });
}

async function start(
  options: {
    token?: string | undefined;
    allowedOrigin?: string | undefined;
    maxBodyBytes?: number;
    mode?: 'mock' | 'auto';
  } = {}
): Promise<{ server: Server; base: string }> {
  const server = createGatewayServer({
    service: buildService(options.mode ?? 'mock'),
    token: 'token' in options ? options.token : TOKEN,
    allowedOrigin: options.allowedOrigin,
    maxBodyBytes: options.maxBodyBytes ?? 262_144
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address() as AddressInfo;
  return { server, base: `http://127.0.0.1:${address.port}` };
}

async function close(server: Server): Promise<void> {
  await new Promise<void>((resolve) => server.close(() => resolve()));
}

test('GET /health reports readiness without a token', async () => {
  const { server, base } = await start();
  try {
    const response = await fetch(`${base}/health`);
    assert.equal(response.status, 200);
    const body = (await response.json()) as {
      status: string;
      mode: string;
      capabilities: string[];
      readiness: { live: { available: boolean } };
    };
    assert.equal(body.status, 'ok');
    assert.equal(body.mode, 'mock');
    assert.equal(body.capabilities.length, 4);
    assert.equal(body.readiness.live.available, false);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  } finally {
    await close(server);
  }
});

test('an API route requires a bearer token when one is configured', async () => {
  const { server, base } = await start();
  try {
    const unauthorised = await fetch(`${base}/v1/ai/capabilities`);
    assert.equal(unauthorised.status, 401);
    const body = (await unauthorised.json()) as { error: { code: string } };
    assert.equal(body.error.code, 'UNAUTHORIZED');

    const wrong = await fetch(`${base}/v1/ai/capabilities`, {
      headers: { authorization: 'Bearer nope' }
    });
    assert.equal(wrong.status, 401);

    const allowed = await fetch(`${base}/v1/ai/capabilities`, {
      headers: { authorization: `Bearer ${TOKEN}` }
    });
    assert.equal(allowed.status, 200);
  } finally {
    await close(server);
  }
});

test('a missing token leaves the gateway in loopback development mode', async () => {
  const { server, base } = await start({ token: undefined });
  try {
    const response = await fetch(`${base}/v1/ai/capabilities`);
    assert.equal(response.status, 200);
  } finally {
    await close(server);
  }
});

test('POST explain-diagnostics returns a versioned envelope with labelled mock meta', async () => {
  const { server, base } = await start();
  try {
    const response = await fetch(`${base}/v1/ai/explain-diagnostics`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${TOKEN}`,
        'content-type': 'application/json'
      },
      body: JSON.stringify(explainRequest())
    });
    assert.equal(response.status, 200);

    const body = (await response.json()) as {
      contractVersion: number;
      gateway: { name: string; version: string };
      data: {
        meta: { provider: string; mode: string; warnings: Array<{ code: string }> };
        explanations: Array<{ diagnosticId: string }>;
        summary: string;
      };
    };
    assert.equal(body.contractVersion, 1);
    assert.equal(body.gateway.name, 'flly-ai-gateway');
    assert.equal(body.data.meta.provider, 'mock');
    assert.equal(body.data.meta.mode, 'mock');
    assert.equal(
      body.data.meta.warnings.some((warning) => warning.code === 'MOCK_ADAPTER'),
      true
    );
    assert.equal(body.data.explanations.length, 3);
  } finally {
    await close(server);
  }
});

test('invalid JSON and invalid contract input both return 400 INVALID_INPUT', async () => {
  const { server, base } = await start();
  try {
    const badJson = await fetch(`${base}/v1/ai/explain-diagnostics`, {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' },
      body: '{not json'
    });
    assert.equal(badJson.status, 400);
    const badJsonBody = (await badJson.json()) as { error: { code: string } };
    assert.equal(badJsonBody.error.code, 'INVALID_INPUT');

    const badContract = await fetch(`${base}/v1/ai/map-concept`, {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify({ nope: true })
    });
    assert.equal(badContract.status, 400);
    const badContractBody = (await badContract.json()) as { error: { code: string } };
    assert.equal(badContractBody.error.code, 'INVALID_INPUT');
  } finally {
    await close(server);
  }
});

test('a body over the configured limit returns 413', async () => {
  const { server, base } = await start({ maxBodyBytes: 1024 });
  try {
    const response = await fetch(`${base}/v1/ai/explain-diagnostics`, {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify({ padding: 'x'.repeat(4096) })
    });
    assert.equal(response.status, 413);
    const body = (await response.json()) as { error: { code: string } };
    assert.equal(body.error.code, 'PAYLOAD_TOO_LARGE');
  } finally {
    await close(server);
  }
});

test('wrong methods and unknown routes return controlled errors', async () => {
  const { server, base } = await start();
  try {
    const wrongMethod = await fetch(`${base}/v1/ai/explain-diagnostics`, {
      headers: { authorization: `Bearer ${TOKEN}` }
    });
    assert.equal(wrongMethod.status, 405);

    const unknown = await fetch(`${base}/v1/ai/not-a-capability`, {
      headers: { authorization: `Bearer ${TOKEN}` }
    });
    assert.equal(unknown.status, 404);

    const missing = await fetch(`${base}/nope`);
    assert.equal(missing.status, 404);
  } finally {
    await close(server);
  }
});

test('OPTIONS advertises only the configured origin and allowed headers', async () => {
  const { server, base } = await start({ allowedOrigin: 'https://example.atlassian.net' });
  try {
    const response = await fetch(`${base}/v1/ai/explain-diagnostics`, {
      method: 'OPTIONS',
      headers: { origin: 'https://evil.example' }
    });
    assert.equal(response.status, 204);
    assert.equal(
      response.headers.get('access-control-allow-origin'),
      'https://example.atlassian.net'
    );
    assert.match(
      response.headers.get('access-control-allow-headers') ?? '',
      /authorization/
    );
  } finally {
    await close(server);
  }
});

test('a provider failure in live mode maps to 503 with no provider detail', async () => {
  const service = new InterpretationService({
    mode: 'live',
    mock: new MockDecisionModel()
  });
  const server = createGatewayServer({ service, token: TOKEN });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  try {
    const response = await fetch(`http://127.0.0.1:${port}/v1/ai/explain-diagnostics`, {
      method: 'POST',
      headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify(explainRequest())
    });
    assert.equal(response.status, 503);
    const text = await response.text();
    assert.equal(text.includes('TYPESAFE_API_KEY'), false);
    const body = JSON.parse(text) as { error: { code: string } };
    assert.equal(body.error.code, 'AI_UNAVAILABLE');
  } finally {
    await close(server);
  }
});

test('composeGateway never prints or returns the vendor key', () => {
  const config: GatewayConfig = {
    host: '127.0.0.1',
    port: 8791,
    mode: 'auto',
    token: TOKEN,
    allowedOrigin: undefined,
    timeoutMs: 9000,
    maxBodyBytes: 262_144,
    live: {
      apiKey: 'sk-live-super-secret',
      baseURL: undefined,
      model: undefined,
      stationKey: undefined,
      stationURL: undefined,
      stationModel: undefined
    }
  };

  const gateway = composeGateway(config);
  const serialised = JSON.stringify(gateway.summary);
  assert.equal(serialised.includes('sk-live-super-secret'), false);
  assert.equal(gateway.summary.auth, 'bearer');
  assert.equal(gateway.summary.liveReady, true);
});
