import assert from 'node:assert/strict';
import test from 'node:test';
import type { AnalysisReport } from '../src/engine/diagnosticsEngine.ts';
import { buildAnalysisReport } from '../src/engine/diagnosticsEngine.ts';
import { SEED_CATALOGUE, createInitialAircraft } from '../src/data/seedCatalogue.ts';
import { calculateAircraftPerformance } from '../src/engine/engineeringEngine.ts';
import { checkCompatibility } from '../src/domain/compatibility.ts';
import { JiraClient, reportPayload } from '../src/jira/client.ts';
import {
  ForgeBridgeTransport,
  StandaloneJiraTransport,
  createJiraTransport
} from '../src/jira/transport.ts';
import { FORGE_CONTRACT_VERSION, RESOLVERS } from '../src/jira/contracts.ts';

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

test('reportPayload is a read-only projection of the deterministic report', () => {
  const original = report();
  const before = JSON.stringify(original);
  const payload = reportPayload(original);

  assert.equal(JSON.stringify(original), before);
  assert.equal(payload.configuration.id, original.configuration.id);
  assert.equal(payload.configuration.revision, original.configuration.revision);
  assert.equal(payload.diagnostics.length, original.diagnostics.length);
  assert.deepEqual(payload.limitations, original.limitations);
  assert.equal(payload.diagnostics[0]?.code, original.diagnostics[0]?.code);
  assert.deepEqual(
    payload.diagnostics[0]?.evidence,
    original.diagnostics[0]?.evidence
  );

  payload.limitations.push('mutated');
  payload.diagnostics[0]?.evidence.push({ parameter: 'x', value: 1, unit: 'y' });
  assert.equal(JSON.stringify(original), before);
});

test('JiraClient routes each operation to its resolver with a typed payload', async () => {
  const calls: Array<{ name: string; payload: Record<string, unknown> }> = [];
  const transport = {
    kind: 'forge' as const,
    label: 'test',
    invoke: async <T>(name: string, payload: Record<string, unknown>) => {
      calls.push({ name, payload });
      return { ok: true as const, value: { marker: name } as T };
    }
  };
  const client = new JiraClient(transport);
  const original = report();

  await client.getContext();
  await client.getIssue('ENG-1');
  await client.listIssueTypes('ENG');
  await client.associate(original.configuration.id, 'ENG');
  await client.getAssociation(original.configuration.id);
  await client.createInvestigation({
    configurationId: original.configuration.id,
    projectKey: 'ENG',
    issueTypeId: '10001',
    findingCodes: ['DIAG-LIFT-01'],
    report: original
  });
  await client.linkReport({
    configurationId: original.configuration.id,
    issueKey: 'ENG-1',
    kind: 'analysis',
    report: original
  });
  await client.listLinks(original.configuration.id);

  assert.deepEqual(
    calls.map((call) => call.name),
    [
      RESOLVERS.GET_CONTEXT,
      RESOLVERS.GET_ISSUE,
      RESOLVERS.LIST_ISSUE_TYPES,
      RESOLVERS.ASSOCIATE,
      RESOLVERS.GET_ASSOCIATION,
      RESOLVERS.CREATE_INVESTIGATION,
      RESOLVERS.LINK_REPORT,
      RESOLVERS.LIST_LINKS
    ]
  );
  assert.equal(calls[1]?.payload.issueKey, 'ENG-1');
  assert.equal(
    (calls[5]?.payload.report as { configuration: { id: string } }).configuration.id,
    original.configuration.id
  );
  assert.equal(JSON.stringify(original), JSON.stringify(report()));
});

test('ForgeBridgeTransport unwraps a body-with-metadata response', async () => {
  const transport = new ForgeBridgeTransport({
    bridgeLoader: async () => ({
      invoke: async () => ({
        body: {
          contractVersion: FORGE_CONTRACT_VERSION,
          data: { site: { baseUrl: 'https://acme.atlassian.net' }, projects: [] }
        },
        metadata: { rateLimitProperties: { response: { rateLimitRemaining: 9 } } }
      })
    })
  });

  const result = await transport.invoke(RESOLVERS.GET_CONTEXT, { limit: 3 });
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(
      (result.value as { site: { baseUrl: string } }).site.baseUrl,
      'https://acme.atlassian.net'
    );
  }
});

test('ForgeBridgeTransport accepts an unwrapped envelope and returns errors safely', async () => {
  const okTransport = new ForgeBridgeTransport({
    bridgeLoader: async () => ({
      invoke: async () => ({ contractVersion: 1, data: { value: 42 } })
    })
  });
  const okResult = await okTransport.invoke<{ value: number }>('fllyTest', {});
  assert.equal(okResult.ok && okResult.value.value, 42);

  const errorTransport = new ForgeBridgeTransport({
    bridgeLoader: async () => ({
      invoke: async () => ({
        contractVersion: 1,
        error: { code: 'FORBIDDEN', message: 'You do not have permission to perform this Jira action.' }
      })
    })
  });
  const errorResult = await errorTransport.invoke('fllyTest', {});
  assert.equal(errorResult.ok, false);
  if (!errorResult.ok) {
    assert.equal(errorResult.error.code, 'FORBIDDEN');
  }
});

test('ForgeBridgeTransport rejects a contract mismatch and an invoke failure', async () => {
  const mismatch = new ForgeBridgeTransport({
    bridgeLoader: async () => ({
      invoke: async () => ({ contractVersion: 99, data: {} })
    })
  });
  const mismatchResult = await mismatch.invoke('fllyTest', {});
  assert.equal(mismatchResult.ok, false);
  if (!mismatchResult.ok) {
    assert.equal(mismatchResult.error.code, 'INTERNAL');
    assert.match(mismatchResult.error.message, /v99/);
  }

  const broken = new ForgeBridgeTransport({
    bridgeLoader: async () => {
      throw new Error('bridge failed token=secret');
    }
  });
  const brokenResult = await broken.invoke('fllyTest', {});
  assert.equal(brokenResult.ok, false);
  if (!brokenResult.ok) {
    assert.equal(brokenResult.error.code, 'UNAVAILABLE');
    assert.equal(brokenResult.error.message.includes('secret'), false);
  }
});

test('StandaloneJiraTransport never invents projects, issues, or statuses', async () => {
  const transport = new StandaloneJiraTransport();
  assert.equal(transport.kind, 'standalone');
  const result = await transport.invoke('fllyJiraGetContext', { limit: 5 });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.error.code, 'UNAVAILABLE');
    assert.match(result.error.message, /inside an Atlassian site/);
  }
});

test('createJiraTransport selects by connection state', () => {
  assert.equal(createJiraTransport(false).kind, 'standalone');
  assert.equal(createJiraTransport(true).kind, 'forge');
});
