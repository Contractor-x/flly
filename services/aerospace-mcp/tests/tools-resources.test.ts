import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import type {
  AircraftRecord,
  ComponentRecord,
  DatasetStats,
  EngineRecord,
  EquationRecord,
  ReferenceRecord
} from '../src/domain/types.js';
import { FixtureRepository } from '../src/repositories/fixture.repository.js';
import type { KnowledgeRepository } from '../src/repositories/knowledge.repository.js';
import { DataSourceUnavailableError } from '../src/services/errors.js';
import { createServices } from '../src/services/index.js';
import { createAerospaceServer } from '../src/server/create-server.js';

function structured(result: Awaited<ReturnType<Client['callTool']>>): Record<string, unknown> {
  assert.ok(result.structuredContent, 'expected structuredContent');
  return result.structuredContent as Record<string, unknown>;
}

describe('MCP tools, resources, and prompts', () => {
  let client: Client;
  let server: ReturnType<typeof createAerospaceServer>;

  before(async () => {
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    server = createAerospaceServer();
    client = new Client({ name: 'flly-test-client', version: '1.0.0' });
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
  });

  after(async () => {
    await client.close();
    await server.close();
  });

  it('advertises all ten tools', async () => {
    const { tools } = await client.listTools();
    const names = tools.map((tool) => tool.name);
    for (const expected of [
      'search_aerospace_knowledge',
      'get_engineering_equation',
      'search_engineering_equations',
      'lookup_aircraft',
      'lookup_aircraft_component',
      'lookup_engine',
      'get_technical_reference',
      'compare_aircraft_components',
      'validate_component_data',
      'get_dataset_manifest'
    ]) {
      assert.ok(names.includes(expected), `missing tool ${expected}`);
    }
    assert.ok(
      tools.every((tool) => tool.annotations?.readOnlyHint === true),
      'all tools must be annotated read-only'
    );
  });

  it('returns a dataset manifest with a passing audit', async () => {
    const result = await client.callTool({
      name: 'get_dataset_manifest',
      arguments: {}
    });
    const payload = structured(result);
    assert.equal(result.isError, undefined);
    const data = payload.data as {
      manifest: {
        checksum: string;
        audit: { ok: boolean; errors: number; warnings: number };
        counts: { total: number };
      };
    };
    assert.match(data.manifest.checksum, /^sha256:[0-9a-f]{64}$/);
    assert.equal(data.manifest.audit.ok, true);
    assert.equal(data.manifest.audit.errors, 0);
    assert.equal(data.manifest.counts.total, 183);
  });

  it('returns a versioned envelope for a search', async () => {
    const result = await client.callTool({
      name: 'search_aerospace_knowledge',
      arguments: { query: 'dynamic pressure', limit: 3 }
    });
    const payload = structured(result);

    assert.equal(result.isError, undefined);
    assert.equal(payload.ok, true);
    assert.equal(payload.schemaVersion, 2);
    assert.equal(payload.datasetVersion, 'flly-aerospace-fixtures-2');
    assert.match(String(payload.disclaimer), /airworthy/);
    const data = payload.data as { result: { results: Array<{ recordId: string }> } };
    assert.ok(data.result.results.length > 0);
    assert.ok(data.result.results.length <= 3);
    assert.equal(data.result.results[0]?.recordId, 'eq-dynamic-pressure');
  });

  it('retrieves an equation with units and limitations', async () => {
    const result = await client.callTool({
      name: 'get_engineering_equation',
      arguments: { equationId: 'eq-lift' }
    });
    const data = structured(result).data as {
      equation: EquationRecord;
    };

    assert.equal(data.equation.id, 'eq-lift');
    assert.ok(data.equation.variables.length > 0);
    assert.ok(data.equation.variables.every((variable) => variable.unit.length > 0));
    assert.ok(data.equation.limitations.length > 0);
    assert.ok(data.equation.provenance.length > 0);
  });

  it('returns a controlled error for a missing record', async () => {
    const result = await client.callTool({
      name: 'lookup_aircraft_component',
      arguments: { componentId: 'missing-component' }
    });
    const payload = structured(result);

    assert.equal(result.isError, true);
    assert.equal(payload.ok, false);
    const error = payload.error as { code: string; message: string };
    assert.equal(error.code, 'NOT_FOUND');
    assert.match(error.message, /missing-component/);
    assert.ok(!JSON.stringify(payload).includes('at '), 'no stack trace expected');
  });

  it('lets the SDK reject invalid tool arguments before the service runs', async () => {
    const result = await client.callTool({
      name: 'search_aerospace_knowledge',
      arguments: { query: 'x' }
    });

    assert.equal(result.isError, true);
    const content = (result as { content: Array<{ type: string; text?: string }> })
      .content;
    const text = content
      .filter((entry) => entry.type === 'text')
      .map((entry) => entry.text ?? '')
      .join(' ');
    assert.match(text, /query|Input validation/i);
  });

  it('compares components without inventing missing values', async () => {
    const result = await client.callTool({
      name: 'compare_aircraft_components',
      arguments: {
        componentIds: ['wing-naca-0012', 'wing-laminar-lr02'],
        metrics: ['mass']
      }
    });
    const data = structured(result).data as {
      comparison: {
        metrics: Array<{ key: string; unit: string }>;
        missing: unknown[];
        notes: string[];
      };
    };

    assert.equal(data.comparison.metrics.length, 1);
    assert.equal(data.comparison.metrics[0]?.key, 'mass');
    assert.equal(data.comparison.metrics[0]?.unit, 'kg');
    assert.ok(data.comparison.notes.some((note) => note.includes('Metric filter')));
  });

  it('validates an ad-hoc record and reports the failing check', async () => {
    const component = structuredClone(createServices().components.get('wing-naca-0012'));
    component.mass = { value: 350, unit: 'stone' };

    const result = await client.callTool({
      name: 'validate_component_data',
      arguments: { component }
    });
    const data = structured(result).data as {
      source: string;
      validation: { valid: boolean; checks: Array<{ id: string; status: string }> };
    };

    assert.equal(data.source, 'provided');
    assert.equal(data.validation.valid, false);
    assert.equal(
      data.validation.checks.find((check) => check.id === 'units')?.status,
      'fail'
    );
  });

  it('rejects a validation call with no target', async () => {
    const result = await client.callTool({
      name: 'validate_component_data',
      arguments: {}
    });
    const payload = structured(result);
    assert.equal((payload.error as { code: string }).code, 'INVALID_INPUT');
  });

  it('lists bounded resources and reads a record', async () => {
    const { resources } = await client.listResources();
    const uris = resources.map((resource) => resource.uri);
    assert.ok(uris.includes('aerospace://knowledge'));
    assert.ok(uris.includes('aerospace://aircraft'));
    assert.ok(uris.includes('aerospace://components'));
    assert.ok(uris.includes('aerospace://manifest'));

    const index = await client.readResource({ uri: 'aerospace://components' });
    const first = index.contents[0];
    assert.ok(first && 'text' in first);
    const payload = JSON.parse(first.text) as {
      datasetVersion: string;
      count: number;
      total: number;
      bounded: boolean;
    };
    assert.equal(payload.datasetVersion, 'flly-aerospace-fixtures-2');
    assert.ok(payload.count <= 25);
    assert.ok(payload.total >= payload.count);
    assert.equal(payload.bounded, payload.total > payload.count);
  });

  it('reads the dataset manifest resource', async () => {
    const result = await client.readResource({ uri: 'aerospace://manifest' });
    const first = result.contents[0];
    assert.ok(first && 'text' in first);
    const payload = JSON.parse(first.text) as {
      datasetVersion: string;
      audit: { ok: boolean; errors: number };
      counts: { total: number };
      uncertaintyPolicy: string[];
    };
    assert.equal(payload.datasetVersion, 'flly-aerospace-fixtures-2');
    assert.equal(payload.audit.ok, true);
    assert.equal(payload.audit.errors, 0);
    assert.equal(payload.counts.total, 183);
    assert.ok(payload.uncertaintyPolicy.length >= 5);
  });

  it('lists resource templates', async () => {
    const { resourceTemplates } = await client.listResourceTemplates();
    const templates = resourceTemplates.map((template) => template.uriTemplate);
    assert.ok(templates.includes('aerospace://aircraft/{aircraftId}'));
    assert.ok(templates.includes('aerospace://components/{componentId}'));
    assert.ok(templates.includes('aerospace://equations/{topic}'));
  });

  it('reads an aircraft record by template', async () => {
    const result = await client.readResource({ uri: 'aerospace://aircraft/flly-alpha-1' });
    const first = result.contents[0];
    assert.ok(first && 'text' in first);
    const payload = JSON.parse(first.text) as {
      record: { id: string; fictional: boolean; provenance: unknown[] };
    };
    assert.equal(payload.record.id, 'flly-alpha-1');
    assert.equal(payload.record.fictional, true);
    assert.ok(payload.record.provenance.length > 0);
  });

  it('returns a protocol error for an unknown resource record', async () => {
    await assert.rejects(
      () => client.readResource({ uri: 'aerospace://aircraft/no-such-aircraft' }),
      /No resource record matches/
    );
  });

  it('lists all five prompts and renders one', async () => {
    const { prompts } = await client.listPrompts();
    const names = prompts.map((prompt) => prompt.name);
    for (const expected of [
      'explain_aerodynamic_equation',
      'analyze_aircraft_configuration',
      'explain_component_function',
      'investigate_flight_failure',
      'compare_propulsion_systems'
    ]) {
      assert.ok(names.includes(expected), `missing prompt ${expected}`);
    }

    const prompt = await client.getPrompt({
      name: 'compare_propulsion_systems',
      arguments: { engineIds: 'tf50-turbofan,tp12-turboprop' }
    });
    const text = prompt.messages
      .flatMap((message) =>
        message.content.type === 'text' ? [message.content.text] : []
      )
      .join('\n');
    assert.match(text, /normalise units|Normalise units/i);
    assert.match(text, /tf50-turbofan/);
    assert.match(text, /airworthiness/);
  });
});

describe('data-source failure handling', () => {
  it('surfaces a controlled DATA_SOURCE_UNAVAILABLE error', async () => {
    const repository = new FixtureRepository();
    const failing: KnowledgeRepository = {
      listAircraft: () => repository.listAircraft(),
      listComponents: () => repository.listComponents(),
      listEngines: () => repository.listEngines(),
      listEquations(): readonly EquationRecord[] {
        throw new DataSourceUnavailableError('The equation store did not respond.');
      },
      listReferences: () => repository.listReferences(),
      getAircraft: (id: string): AircraftRecord | undefined => repository.getAircraft(id),
      getComponent: (id: string): ComponentRecord | undefined =>
        repository.getComponent(id),
      getEngine: (id: string): EngineRecord | undefined => repository.getEngine(id),
      getEquation: (id: string): EquationRecord | undefined => repository.getEquation(id),
      getReference: (id: string): ReferenceRecord | undefined =>
        repository.getReference(id),
      stats(): DatasetStats {
        return repository.stats();
      },
      manifest: () => repository.manifest()
    };

    const services = createServices(failing);
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    const server = createAerospaceServer({ services });
    const client = new Client({ name: 'failure-client', version: '1.0.0' });
    await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);

    try {
      const result = await client.callTool({
        name: 'search_aerospace_knowledge',
        arguments: { query: 'lift' }
      });
      assert.equal(result.isError, true);
      const payload = result.structuredContent as {
        error: { code: string; message: string };
      };
      assert.equal(payload.error.code, 'DATA_SOURCE_UNAVAILABLE');
      assert.match(payload.error.message, /equation store/);
      assert.ok(!JSON.stringify(payload).includes('/home/'), 'no internal paths');
    } finally {
      await client.close();
      await server.close();
    }
  });
});
