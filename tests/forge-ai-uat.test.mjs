import assert from 'node:assert/strict';
import test from 'node:test';
import { explain, status } from '../src/forge/jev-service.js';
import { issueContext } from '../src/forge/teamwork-context.js';

const originalFetch = globalThis.fetch;
const originalKey = process.env.JEVSTATION_API_KEY;

function restore() {
  globalThis.fetch = originalFetch;
  if (originalKey === undefined) delete process.env.JEVSTATION_API_KEY;
  else process.env.JEVSTATION_API_KEY = originalKey;
}

function payload(overrides = {}) {
  return {
    subject: { configurationId: 'cfg-1', configurationName: 'Alpha' },
    evidence: [{ id: 'DIAG-LIFT-01#1', kind: 'diagnostic', label: 'Lift', text: '0 N vs 66,391 N' }],
    concepts: [
      { id: 'wing-loading', label: 'Wing loading' },
      { id: 'thrust-margin', label: 'Thrust margin' }
    ],
    ...overrides
  };
}

function stationResponse(choice = 'wing-loading', confidence = 0.77) {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      code: 0,
      message: 'ok',
      data: {
        model: 'jev-1.14.0',
        answers: { driver_0: { type: 'choice', choice, confidence, probabilities: {} } }
      }
    })
  };
}

test('Jev resolver status reports key configuration without exposing the key', () => {
  process.env.JEVSTATION_API_KEY = 'sk-uat-secret-key';
  const result = status();
  assert.equal(result.contractVersion, 1);
  assert.equal(result.data.available, true);
  assert.equal(JSON.stringify(result).includes('sk-uat-secret-key'), false);
  restore();
});

test('Jev resolver returns a grounded live explanation with no key leakage', async () => {
  process.env.JEVSTATION_API_KEY = 'sk-uat-secret-key';
  let capturedAuth;
  globalThis.fetch = async (url, options) => {
    capturedAuth = options.headers.authorization;
    return stationResponse();
  };
  const result = await explain(payload());
  assert.equal(result.contractVersion, 1);
  assert.equal(result.data.meta.mode, 'live');
  assert.equal(result.data.meta.model, 'jev-1.14.0');
  assert.equal(result.data.explanations[0].likelyDriver, 'wing-loading');
  assert.equal(result.data.explanations[0].reviewRequired, false);
  assert.deepEqual(result.data.ungrounded, []);
  assert.equal(JSON.stringify(result).includes('sk-uat-secret-key'), false);
  assert.equal(capturedAuth, 'Bearer sk-uat-secret-key');
  restore();
});

test('Jev resolver drops ungrounded identifiers and flags review', async () => {
  process.env.JEVSTATION_API_KEY = 'sk-uat-secret-key';
  globalThis.fetch = async () => stationResponse('invented-concept', 0.9);
  const result = await explain(payload());
  assert.equal(result.data.explanations[0].likelyDriver, null);
  assert.equal(result.data.explanations[0].reviewRequired, true);
  assert.deepEqual(result.data.ungrounded, ['invented-concept']);
  assert.equal(
    result.data.meta.warnings.some((w) => w.code === 'UNGROUNDED_OUTPUT_DROPPED'),
    true
  );
  restore();
});

test('Jev resolver maps provider auth failure to a safe error', async () => {
  process.env.JEVSTATION_API_KEY = 'sk-uat-secret-key';
  globalThis.fetch = async () => ({
    ok: false,
    status: 401,
    json: async () => ({ detail: { message: 'rejected sk-uat-secret-key' } })
  });
  const result = await explain(payload());
  assert.equal(result.error.code, 'AI_UNAVAILABLE');
  assert.equal(JSON.stringify(result).includes('sk-uat-secret-key'), false);
  restore();
});

test('Jev resolver validates input before calling the provider', async () => {
  process.env.JEVSTATION_API_KEY = 'sk-uat-secret-key';
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    return stationResponse();
  };
  const result = await explain({ subject: {}, evidence: [], concepts: [] });
  assert.equal(result.error.code, 'INVALID_INPUT');
  assert.equal(called, false);
  restore();
});

function fakeApi(graphData = {}, options = {}) {
  return {
    asUser: () => ({
      requestJira: async () => ({
        ok: options.jiraOk ?? true,
        status: options.jiraStatus ?? 200,
        json: async () => ({ id: '10001' })
      }),
      requestTeamworkGraph: async () => ({
        ok: true,
        json: async () => ({ data: graphData })
      })
    })
  };
}

test('Teamwork resolver returns Who, Decided and Next from curated graph data', async () => {
  const result = await issueContext(
    { cloudId: 'cloud-1', issueId: '10001' },
    fakeApi({
      jiraWorkItem: { key: 'ENG-1', summary: 'Investigate lift', status: { name: 'In Progress' }, assignee: { name: 'Alice' } },
      jiraWorkItemComments: { edges: [{ node: { id: 'c1', content: 'Decision: approved the wing swap', createdAt: '2026-01-01', author: { name: 'Bob' } } }] },
      jiraWorkItemLinkedExternalBuilds: { edges: [{ node: { id: 'b1', displayName: 'build-7', state: 'FAILED', createdBy: { name: 'Carol' } } }] },
      jiraWorkItemGoals: { edges: [] }
    })
  );
  assert.equal(result.available, true);
  assert.equal(result.who.assignee, 'Alice');
  assert.deepEqual(result.who.buildAuthors, ['Carol']);
  assert.equal(result.decided.comments.length, 1);
  assert.equal(result.next.some((item) => item.includes('Failed build')), true);
});

test('Teamwork resolver reports graph errors instead of inventing context', async () => {
  const api = {
    asUser: () => ({
      requestTeamworkGraph: async () => ({
        ok: true,
        json: async () => ({ errors: [{ message: 'Permission denied on issue nodes' }] })
      })
    })
  };
  const result = await issueContext({ cloudId: 'cloud-1', issueId: '10001' }, api);
  assert.equal(result.available, false);
  assert.match(result.reason, /Permission denied/);
});

test('Teamwork resolver rejects a missing issue context', async () => {
  const result = await issueContext({}, fakeApi({}));
  assert.equal(result.available, false);
  assert.match(result.reason, /No Jira issue context/);
});
