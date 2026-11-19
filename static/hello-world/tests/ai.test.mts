import assert from 'node:assert/strict';
import test from 'node:test';
import type { AnalysisReport } from '../src/engine/diagnosticsEngine.ts';
import { buildAnalysisReport } from '../src/engine/diagnosticsEngine.ts';
import { SEED_CATALOGUE, createInitialAircraft } from '../src/data/seedCatalogue.ts';
import { calculateAircraftPerformance } from '../src/engine/engineeringEngine.ts';
import { checkCompatibility } from '../src/domain/compatibility.ts';
import { buildExplainRequest, explanationMatchesReport } from '../src/ai/evidence.ts';
import { AiClient } from '../src/ai/client.ts';
import { HttpAiTransport, OfflineAiTransport, type AiTransport } from '../src/ai/transport.ts';
import {
  AI_CONTRACT_VERSION,
  AI_MODEL_VERSION,
  type AiGatewayStatus,
  type AiResult,
  type ExplainDiagnosticsRequest,
  type ExplainDiagnosticsResult
} from '../src/ai/contracts.ts';

const NOW = '2026-01-01T00:00:00.000Z';

function report(): AnalysisReport {
  const configuration = structuredClone(createInitialAircraft(NOW));
  return buildAnalysisReport({
    configuration,
    catalogue: SEED_CATALOGUE,
    performance: calculateAircraftPerformance(configuration, SEED_CATALOGUE, {
      airspeedMs: 30,
      altitudeM: 0,
      angleOfAttackDeg: 0,
      throttle: 0.6
    }),
    compatibility: checkCompatibility(configuration, SEED_CATALOGUE)
  });
}

function explainResult(): ExplainDiagnosticsResult {
  return {
    meta: {
      contractVersion: AI_CONTRACT_VERSION,
      modelVersion: AI_MODEL_VERSION,
      capability: 'explain-diagnostics',
      provider: 'mock',
      mode: 'mock',
      model: null,
      latencyMs: 3,
      generatedAt: NOW,
      authoritativeSource: 'deterministic-engine',
      disclaimer: 'Decision support only.',
      warnings: [{ code: 'MOCK_ADAPTER', message: 'Mock output.' }]
    },
    explanations: [
      {
        diagnosticId: 'DIAG-TEST-01#1',
        likelyDriver: 'wing-loading',
        driverLabel: 'Wing loading',
        confidence: 0.82,
        consistency: 0.9,
        reviewRequired: false,
        uncertainty: ['Only supplied evidence was considered.']
      }
    ],
    summary: 'Reviewed one finding.',
    ungrounded: []
  };
}

function gatewayStatus(): AiGatewayStatus {
  return {
    status: 'ok',
    mode: 'auto',
    capabilities: [
      'explain-diagnostics',
      'rank-investigations',
      'map-concept',
      'structure-comparison'
    ],
    readiness: {
      mode: 'auto',
      live: {
        provider: 'typesafe-jev',
        model: null,
        live: false,
        available: false,
        detail: 'No key.'
      },
      mock: {
        provider: 'mock',
        model: 'mock-jev-1',
        live: false,
        available: true,
        detail: 'Mock.'
      },
      contractVersion: AI_CONTRACT_VERSION,
      modelVersion: AI_MODEL_VERSION,
      confidenceThreshold: 0.6
    }
  };
}

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' }
  });
}

test('buildExplainRequest projects evidence without modifying the report', () => {
  const original = report();
  const before = JSON.stringify(original);
  const request = buildExplainRequest(original);
  assert.equal(JSON.stringify(original), before);

  assert.equal(request.subject.configurationId, original.configuration.id);
  assert.equal(request.evidence.length, Math.min(12, original.diagnostics.length));
  assert.equal(request.concepts.length >= 2, true);
  assert.equal(new Set(request.evidence.map((item) => item.id)).size, request.evidence.length);
  assert.equal(
    request.evidence.every((item) => item.kind === 'diagnostic' && item.text.length > 0),
    true
  );
});

test('buildExplainRequest derives evidence text from the finding fields', () => {
  const original = report();
  const diagnostic = original.diagnostics[0];
  if (!diagnostic) {
    assert.fail('expected at least one diagnostic');
  }
  const request = buildExplainRequest(original);
  assert.equal(request.evidence[0]?.label, diagnostic.title);
  assert.equal(
    (request.evidence[0]?.text ?? '').includes(diagnostic.primaryFinding.slice(0, 16)),
    true
  );
  assert.match(request.evidence[0]?.text ?? '', /Severity: /);
});

test('explanationMatchesReport accepts ids produced from the report and rejects foreign ids', () => {
  const original = report();
  const request = buildExplainRequest(original);
  const first = request.evidence[0];
  if (!first) {
    assert.fail('expected evidence');
  }
  assert.equal(explanationMatchesReport(original, first.id), true);
  assert.equal(explanationMatchesReport(original, 'made-up#1'), false);
  assert.equal(explanationMatchesReport(original, first.id.replace(/#\d+$/, '#99')), false);
});

test('HttpAiTransport parses a successful envelope and keeps the mock badge', async () => {
  const transport = new HttpAiTransport({
    baseUrl: 'http://gateway.local/',
    fetchImpl: async (url) => {
      assert.equal(String(url), 'http://gateway.local/v1/ai/explain-diagnostics');
      return response({
        contractVersion: AI_CONTRACT_VERSION,
        gateway: { name: 'flly-ai-gateway', version: '0.1.0' },
        data: explainResult()
      });
    }
  });

  const result = await transport.explainDiagnostics(buildExplainRequest(report()));
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.value.meta.mode, 'mock');
  assert.equal(result.value.meta.provider, 'mock');
  assert.equal(result.value.explanations.length, 1);
});

test('HttpAiTransport returns a controlled error for an error envelope', async () => {
  const transport = new HttpAiTransport({
    baseUrl: 'http://gateway.local',
    fetchImpl: async () =>
      response(
        {
          contractVersion: AI_CONTRACT_VERSION,
          gateway: { name: 'flly-ai-gateway', version: '0.1.0' },
          error: { code: 'AI_UNAVAILABLE', message: 'Provider unavailable.' }
        },
        503
      )
  });

  const result = await transport.explainDiagnostics(buildExplainRequest(report()));
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.error.code, 'AI_UNAVAILABLE');
  assert.equal(result.error.message, 'Provider unavailable.');
});

test('HttpAiTransport rejects a malformed or wrong-version envelope', async () => {
  const malformed = new HttpAiTransport({
    baseUrl: 'http://gateway.local',
    fetchImpl: async () => response({ contractVersion: 1, gateway: {}, data: { nope: true } })
  });
  const malformedResult = await malformed.explainDiagnostics(buildExplainRequest(report()));
  assert.equal(malformedResult.ok, false);
  if (!malformedResult.ok) {
    assert.equal(malformedResult.error.code, 'AI_MALFORMED_OUTPUT');
  }

  const wrongVersion = new HttpAiTransport({
    baseUrl: 'http://gateway.local',
    fetchImpl: async () =>
      response({ contractVersion: 99, gateway: {}, data: explainResult() })
  });
  const versionResult = await wrongVersion.explainDiagnostics(buildExplainRequest(report()));
  assert.equal(versionResult.ok, false);
  if (!versionResult.ok) {
    assert.equal(versionResult.error.code, 'AI_CONTRACT_MISMATCH');
  }
});

test('HttpAiTransport maps a timeout to AI_TIMEOUT without losing the report', async () => {
  const original = report();
  const before = JSON.stringify(original);
  const transport = new HttpAiTransport({
    baseUrl: 'http://gateway.local',
    timeoutMs: 25,
    fetchImpl: (_url, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const error = new Error('aborted');
          error.name = 'AbortError';
          reject(error);
        });
      })
  });

  const result = await transport.explainDiagnostics(buildExplainRequest(original));
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.error.code, 'AI_TIMEOUT');
  }
  assert.equal(JSON.stringify(original), before);
});

test('HttpAiTransport reads health and keeps the readiness payload', async () => {
  const transport = new HttpAiTransport({
    baseUrl: 'http://gateway.local',
    fetchImpl: async (url) => {
      assert.equal(String(url), 'http://gateway.local/health');
      return response(gatewayStatus());
    }
  });
  const result = await transport.status();
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.value.readiness.mock.available, true);
    assert.equal(result.value.mode, 'auto');
  }
});

test('OfflineAiTransport never fabricates an answer', async () => {
  const transport = new OfflineAiTransport();
  assert.equal(transport.kind, 'offline');
  const result = await transport.explainDiagnostics(buildExplainRequest(report()));
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.error.code, 'AI_UNAVAILABLE');
  }
});

test('AiClient refuses an empty report before contacting the transport', async () => {
  let calls = 0;
  const transport: AiTransport = {
    kind: 'http',
    label: 'test',
    explainDiagnostics: async () => {
      calls += 1;
      return { ok: true, value: explainResult() };
    },
    status: async () => ({ ok: false, error: { code: 'X', message: 'x' } })
  };
  const client = new AiClient(transport);
  const empty = structuredClone(report());
  empty.diagnostics = [];

  const result: AiResult<ExplainDiagnosticsResult> =
    await client.explainDiagnostics(empty);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.error.code, 'NO_FINDINGS');
  }
  assert.equal(calls, 0);
});

test('AiClient can use an injected scripted transport and never mutates the report', async () => {
  const original = report();
  const before = JSON.stringify(original);
  let seen: ExplainDiagnosticsRequest | undefined;
  const transport: AiTransport = {
    kind: 'http',
    label: 'scripted live',
    explainDiagnostics: async (request) => {
      seen = request;
      return { ok: true, value: explainResult() };
    },
    status: async () => ({ ok: true, value: gatewayStatus() })
  };

  const result = await new AiClient(transport).explainDiagnostics(original);
  assert.equal(result.ok, true);
  assert.equal(seen?.subject.configurationId, original.configuration.id);
  assert.equal(JSON.stringify(original), before);
});
