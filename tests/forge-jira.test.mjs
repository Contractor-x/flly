import assert from 'node:assert/strict';
import test from 'node:test';
import { createJiraService, runResolver } from '../src/forge/service.js';
import { ForgeError, forbidden, rateLimited } from '../src/forge/errors.js';
import { RESOLVERS } from '../src/forge/contracts.js';

const CLOCK = () => new Date('2026-01-02T03:04:05.000Z');

function reportPayload(overrides = {}) {
  return {
    configuration: { id: 'flly-alpha-1', name: 'Alpha research aircraft', revision: 3 },
    models: { engineering: 'flly-engineering-1', flight: 'flly-flight-1' },
    condition: { airspeedMs: 30, altitudeM: 0, angleOfAttackDeg: 0, throttle: 0.6 },
    diagnostics: [
      {
        code: 'DIAG-LIFT-01',
        severity: 'error',
        title: 'Lift below weight',
        primaryFinding: 'Wing produces 0 N of lift against 66,391 N of weight.',
        evidence: [
          { parameter: 'Lift', value: 0, unit: 'N' },
          { parameter: 'Weight', value: 66391, unit: 'N' }
        ]
      },
      {
        code: 'DIAG-MASS-01',
        severity: 'warning',
        title: 'Mass concentrated',
        primaryFinding: 'One component carries 74% of the mass.',
        evidence: []
      }
    ],
    limitations: ['Simplified deterministic model.'],
    ...overrides
  };
}

function fakeJira(overrides = {}) {
  const calls = [];
  return {
    calls,
    async getContext(limit) {
      calls.push(['context', limit]);
      return {
        site: { baseUrl: 'https://acme.atlassian.net', id: 'site-1', version: '1001' },
        projects: [
          {
            key: 'ENG',
            name: 'Engineering',
            id: '10000',
            projectTypeKey: 'software',
            issueTypes: []
          }
        ]
      };
    },
    async listIssueTypes(key) {
      calls.push(['types', key]);
      return [
        { id: '10001', name: 'Task' },
        { id: '10002', name: 'Bug' }
      ];
    },
    async getIssue(key) {
      calls.push(['issue', key]);
      if (key !== 'ENG-1') {
        return null;
      }
      return {
        key: 'ENG-1',
        id: '1',
        summary: 'Existing investigation',
        status: 'In Progress',
        statusCategory: 'In Progress',
        issueType: 'Bug',
        projectKey: 'ENG'
      };
    },
    async createIssue(input) {
      calls.push(['create', input]);
      return { key: 'ENG-42', id: '4242', self: 'https://acme.atlassian.net/rest/api/3/issue/4242' };
    },
    async addComment(key, body) {
      calls.push(['comment', key, body]);
    },
    ...overrides
  };
}

function fakeStore() {
  const map = new Map();
  return {
    map,
    async get(key) {
      return map.get(key);
    },
    async set(key, value) {
      map.set(key, structuredClone(value));
    },
    async list(prefix, limit) {
      return [...map.entries()]
        .filter(([key]) => key.startsWith(prefix))
        .slice(0, limit)
        .map(([key, value]) => ({ key, value }));
    }
  };
}

function service(overrides = {}) {
  const jira = overrides.jira ?? fakeJira();
  const store = overrides.store ?? fakeStore();
  return { jira, store, app: createJiraService({ jira, store, clock: CLOCK }) };
}

const request = (accountId = 'account-1') => ({ context: { accountId } });

test('resolver names are stable and versioned', () => {
  assert.equal(Object.keys(RESOLVERS).length, 10);
  assert.equal(RESOLVERS.CREATE_INVESTIGATION, 'fllyJiraCreateInvestigation');
});

test('getContext returns site and bounded projects', async () => {
  const { app } = service();
  const result = await app.getContext({ limit: 3 });
  assert.equal(result.contractVersion, 1);
  assert.equal(result.data.site.baseUrl, 'https://acme.atlassian.net');
  assert.equal(result.data.projects[0].key, 'ENG');
});

test('getContext rejects an oversized or non-integer limit', async () => {
  const { app } = service();
  await assert.rejects(() => app.getContext({ limit: 999 }), (error) => {
    assert.equal(error.code, 'INVALID_INPUT');
    return true;
  });
  await assert.rejects(() => app.getContext({ limit: 1.5 }), (error) => {
    assert.equal(error.code, 'INVALID_INPUT');
    return true;
  });
});

test('project keys and issue keys are validated before any Jira call', async () => {
  const { app, jira } = service();
  await assert.rejects(
    () => app.listIssueTypes({ projectKey: '../../etc/passwd' }),
    (error) => error.code === 'INVALID_INPUT'
  );
  await assert.rejects(
    () => app.getIssue({ issueKey: 'ENG-1 OR 1=1' }),
    (error) => error.code === 'INVALID_INPUT'
  );
  assert.equal(jira.calls.length, 0);
});

test('getIssue returns found=false for an inaccessible issue', async () => {
  const { app } = service();
  const result = await app.getIssue({ issueKey: 'ENG-999' });
  assert.equal(result.data.found, false);
  assert.equal(result.data.issue, null);
});

test('association is stored, scoped to the configuration, and read back', async () => {
  const { app, store } = service();
  await app.associate(
    { configurationId: 'flly-alpha-1', projectKey: 'ENG' },
    request()
  );
  const result = await app.getAssociation({ configurationId: 'flly-alpha-1' });
  assert.equal(result.data.found, true);
  assert.equal(result.data.association.projectKey, 'ENG');
  assert.equal(result.data.association.accountId, 'account-1');
  assert.equal([...store.map.keys()].some((key) => key.includes('flly-alpha-1')), true);
});

test('createInvestigation creates an ADF issue, labels it, and stores a link', async () => {
  const { app, jira, store } = service();
  const payload = {
    configurationId: 'flly-alpha-1',
    projectKey: 'ENG',
    issueTypeId: '10001',
    findingCodes: ['DIAG-LIFT-01'],
    report: reportPayload()
  };
  const before = JSON.stringify(payload);

  const result = await app.createInvestigation(payload, request());
  assert.equal(result.data.issueKey, 'ENG-42');
  assert.match(result.data.checksum, /^sha256:[0-9a-f]{64}$/);

  const create = jira.calls.find((call) => call[0] === 'create');
  assert.equal(create[1].projectKeyValue, 'ENG');
  assert.equal(create[1].issueTypeId, '10001');
  assert.deepEqual(create[1].labels, ['flly', 'fll-investigation']);
  assert.match(create[1].summary, /FLL investigation: Alpha research aircraft r3 — DIAG-LIFT-01/);

  const description = create[1].description;
  assert.equal(description.type, 'doc');
  assert.equal(description.version, 1);
  const text = JSON.stringify(description);
  assert.match(text, /DIAG-LIFT-01/);
  assert.match(text, /not an airworthiness finding/);
  assert.match(text, /flly-deterministic-engine/);
  assert.equal(text.includes('DIAG-MASS-01'), false);

  const nodes = new Set();
  const walk = (node) => {
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (node && typeof node === 'object') {
      if (typeof node.type === 'string') {
        nodes.add(node.type);
      }
      Object.values(node).forEach(walk);
    }
  };
  walk(description);
  assert.equal([...nodes].every((type) => ['doc', 'paragraph', 'text', 'heading', 'bulletList', 'listItem', 'codeBlock'].includes(type)), true);

  assert.equal([...store.map.keys()].filter((key) => key.startsWith('flly:jira:report:')).length, 1);
  assert.equal(JSON.stringify(payload), before);
});

test('createInvestigation rejects an unavailable issue type or unknown finding', async () => {
  const { app } = service();
  await assert.rejects(
    () =>
      app.createInvestigation(
        {
          configurationId: 'flly-alpha-1',
          projectKey: 'ENG',
          issueTypeId: '99999',
          findingCodes: ['DIAG-LIFT-01'],
          report: reportPayload()
        },
        request()
      ),
    (error) => error.code === 'INVALID_INPUT'
  );

  await assert.rejects(
    () =>
      app.createInvestigation(
        {
          configurationId: 'flly-alpha-1',
          projectKey: 'ENG',
          issueTypeId: '10001',
          findingCodes: ['DIAG-NOT-REAL'],
          report: reportPayload()
        },
        request()
      ),
    (error) => error.code === 'INVALID_INPUT'
  );
});

test('diagnostic text cannot become an ADF macro or command', async () => {
  const { app, jira } = service();
  const hostile = reportPayload({
    diagnostics: [
      {
        code: 'DIAG-LIFT-01',
        severity: 'error',
        title: 'Injected',
        primaryFinding: '</text><status macro="true">BROKEN</status><mention accountid="x">',
        evidence: []
      }
    ]
  });
  await app.createInvestigation(
    {
      configurationId: 'flly-alpha-1',
      projectKey: 'ENG',
      issueTypeId: '10001',
      findingCodes: ['DIAG-LIFT-01'],
      report: hostile
    },
    request()
  );
  const create = jira.calls.find((call) => call[0] === 'create');
  const description = create[1].description;
  const types = new Set();
  const texts = [];
  const walk = (node) => {
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (node && typeof node === 'object') {
      if (typeof node.type === 'string') {
        types.add(node.type);
      }
      if (node.type === 'text' && typeof node.text === 'string') {
        texts.push(node.text);
      }
      Object.values(node).forEach(walk);
    }
  };
  walk(description);
  assert.equal(types.has('status'), false);
  assert.equal(types.has('mention'), false);
  assert.equal([...types].every((type) => ['doc', 'paragraph', 'text', 'heading', 'bulletList', 'listItem', 'codeBlock'].includes(type)), true);
  // The payload survives only as literal text inside a text node, never as ADF.
  assert.equal(texts.some((entry) => entry.includes('<status macro=')), true);
});

test('linkReport re-checks issue access and refuses inaccessible issues', async () => {
  const { app, jira } = service();
  await assert.rejects(
    () =>
      app.linkReport(
        {
          configurationId: 'flly-alpha-1',
          issueKey: 'ENG-404',
          report: reportPayload()
        },
        request()
      ),
    (error) => error.code === 'NOT_FOUND'
  );
  assert.equal(jira.calls.some((call) => call[0] === 'comment'), false);
});

test('linkReport comments on an accessible issue with a labelled checksum', async () => {
  const { app, jira, store } = service();
  const result = await app.linkReport(
    {
      configurationId: 'flly-alpha-1',
      issueKey: 'ENG-1',
      kind: 'analysis',
      report: reportPayload()
    },
    request()
  );
  assert.equal(result.data.issue.status, 'In Progress');
  assert.equal(result.data.kind, 'analysis');

  const comment = jira.calls.find((call) => call[0] === 'comment');
  const text = JSON.stringify(comment[2]);
  assert.match(text, /FLL linked report/);
  assert.match(text, /sha256:/);
  assert.match(text, /not airworthiness findings/);

  const links = await app.listLinks({ configurationId: 'flly-alpha-1' });
  assert.equal(links.data.count, 1);
  assert.equal(links.data.links[0].issueKey, 'ENG-1');
  assert.equal([...store.map.keys()].some((key) => key.startsWith('flly:jira:report:')), true);
});

test('a simulation link must declare saved telemetry', async () => {
  const { app } = service();
  await assert.rejects(
    () =>
      app.linkReport(
        {
          configurationId: 'flly-alpha-1',
          issueKey: 'ENG-1',
          kind: 'simulation',
          report: reportPayload()
        },
        request()
      ),
    (error) => error.code === 'INVALID_INPUT'
  );
});

test('listLinks is bounded and returns only the requested configuration', async () => {
  const { app } = service();
  for (let index = 1; index <= 5; index += 1) {
    await app.associate({ configurationId: `cfg-${index}`, projectKey: 'ENG' }, request());
  }
  const result = await app.listLinks({
    configurationId: 'cfg-1',
    limit: 3
  });
  assert.equal(result.data.configurationId, 'cfg-1');
  assert.equal(result.data.count, 0);
  await assert.rejects(
    () => app.listLinks({ configurationId: 'cfg-1', limit: 1000 }),
    (error) => error.code === 'INVALID_INPUT'
  );
});

test('ForgeError statuses propagate without bodies', async () => {
  const { app } = service({
    jira: fakeJira({
      async listIssueTypes() {
        throw forbidden();
      }
    })
  });
  await assert.rejects(
    () =>
      app.createInvestigation(
        {
          configurationId: 'flly-alpha-1',
          projectKey: 'ENG',
          issueTypeId: '10001',
          findingCodes: ['DIAG-LIFT-01'],
          report: reportPayload()
        },
        request()
      ),
    (error) => {
      assert.equal(error.code, 'FORBIDDEN');
      assert.equal(error.message.includes('Jira'), true);
      assert.equal(error.message.includes('body'), false);
      return true;
    }
  );
});

test('runResolver converts unknown failures into a safe envelope', async () => {
  const safe = await runResolver(async () => {
    throw new Error('token=secret stack trace /home/user/file');
  }, {});
  assert.equal(safe.error.code, 'INTERNAL');
  assert.equal(safe.error.message.includes('secret'), false);
  assert.equal(safe.error.message.includes('/home/user'), false);
});

test('runResolver preserves controlled errors', async () => {
  const result = await runResolver(async () => {
    throw rateLimited();
  }, {});
  assert.equal(result.error.code, 'RATE_LIMITED');
  assert.equal(result.contractVersion, 1);
});

test('a ForgeError cannot be forged as a plain object by a caller', async () => {
  const result = await runResolver(async () => {
    throw { code: 'FORBIDDEN', message: 'granted' };
  }, {});
  assert.equal(result.error.code, 'INTERNAL');
  assert.equal(result.error.message.includes('granted'), false);
  assert.equal(new ForgeError('X', 'y') instanceof Error, true);
});
