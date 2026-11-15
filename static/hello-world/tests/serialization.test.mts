import assert from 'node:assert/strict';
import test from 'node:test';
import { SEED_CATALOGUE, createInitialAircraft } from '../src/data/seedCatalogue.ts';
import { applyOverride } from '../src/domain/overrides.ts';
import { replaceInstance } from '../src/domain/configuration.ts';
import {
  CONFIG_INDEX_KEY,
  deleteConfiguration,
  listSavedConfigurations,
  loadConfiguration,
  parseConfiguration,
  saveConfiguration,
  serializeConfiguration,
  validateConfiguration,
  type StorageLike
} from '../src/domain/serialization.ts';

const NOW = '2026-01-01T00:00:00.000Z';

function baseline() {
  return createInitialAircraft(NOW);
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

function memoryStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    }
  };
}

test('a baseline configuration validates', () => {
  assert.deepEqual(validateConfiguration(baseline()), []);
});

test('serialization round-trips a configuration without loss', () => {
  const configuration = baseline();
  const raw = serializeConfiguration(configuration, NOW);
  const parsed = parseConfiguration(raw);

  assert.equal(parsed.ok, true);
  if (!parsed.ok) {
    return;
  }

  assert.deepEqual(parsed.warnings, []);
  assert.deepEqual(parsed.configuration, configuration);
  assert.equal(parsed.configuration.schemaVersion, 1);
  assert.equal(parsed.configuration.components.length, configuration.components.length);
});

test('overrides survive a save and reload with original values intact', () => {
  const configuration = baseline();
  const wing = configuration.components.find((entry) => entry.instanceId === 'inst-wing');
  const wingRecord = SEED_CATALOGUE.find((entry) => entry.id === 'wing-naca-0012');
  assert.ok(wing);
  assert.ok(wingRecord);

  const applied = applyOverride({
    instance: wing,
    record: wingRecord,
    parameter: 'mass',
    value: { value: 380, unit: 'kg' },
    reason: 'Ballast experiment',
    now: NOW
  });
  assert.equal(applied.ok, true);
  if (!applied.ok) {
    return;
  }

  const updated = replaceInstance(configuration, applied.instance, NOW);
  const parsed = parseConfiguration(serializeConfiguration(updated, NOW));

  assert.equal(parsed.ok, true);
  if (!parsed.ok) {
    return;
  }

  const reloadedWing = parsed.configuration.components.find(
    (entry) => entry.instanceId === 'inst-wing'
  );
  assert.ok(reloadedWing);
  assert.equal(reloadedWing.mass.value, 380);
  assert.equal(reloadedWing.overrides?.length, 1);
  assert.deepEqual(reloadedWing.overrides?.[0].originalValue, { value: 350, unit: 'kg' });
  assert.equal(reloadedWing.overrides?.[0].reason, 'Ballast experiment');
});

test('malformed input is rejected with a readable error', () => {
  const notJson = parseConfiguration('{ this is not json');
  assert.equal(notJson.ok, false);
  if (!notJson.ok) {
    assert.match(notJson.errors[0], /not valid JSON/);
  }

  const notAnObject = parseConfiguration('42');
  assert.equal(notAnObject.ok, false);
});

test('unsupported schema versions are rejected', () => {
  const configuration = clone(baseline());
  configuration.schemaVersion = 2;

  const errors = validateConfiguration(configuration);
  assert.ok(errors.some((error) => error.includes('schemaVersion')));

  const parsed = parseConfiguration(JSON.stringify(configuration));
  assert.equal(parsed.ok, false);
});

test('duplicate instance IDs are rejected', () => {
  const configuration = clone(baseline());
  configuration.components.push(clone(configuration.components[1]));

  const errors = validateConfiguration(configuration);
  assert.ok(errors.some((error) => error.includes('duplicate instance ID')));
});

test('a quantity without a unit is rejected', () => {
  const configuration = clone(baseline());
  configuration.components[0].mass.unit = '';

  const errors = validateConfiguration(configuration);
  assert.ok(errors.some((error) => error.includes('mass')));
});

test('an override without a reason is rejected', () => {
  const configuration = clone(baseline());
  configuration.components[1].overrides = [
    {
      parameter: 'mass',
      originalValue: { value: 350, unit: 'kg' },
      overrideValue: { value: 360, unit: 'kg' },
      reason: '',
      createdAt: NOW
    }
  ];

  const errors = validateConfiguration(configuration);
  assert.ok(errors.some((error) => error.includes('reason')));
});

test('stored totals that disagree with components are corrected with a warning', () => {
  const envelope = JSON.parse(serializeConfiguration(baseline(), NOW));
  envelope.configuration.totalMass = { value: 1, unit: 'kg' };

  const parsed = parseConfiguration(JSON.stringify(envelope));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) {
    return;
  }

  assert.equal(parsed.warnings.length, 1);
  assert.match(parsed.warnings[0], /recomputed/);
  assert.ok(parsed.configuration.totalMass.value > 1000);
});

test('a bare configuration is accepted with a warning about the missing envelope', () => {
  const parsed = parseConfiguration(JSON.stringify(baseline()));

  assert.equal(parsed.ok, true);
  if (!parsed.ok) {
    return;
  }

  assert.match(parsed.warnings[0], /no envelope/);
});

test('an envelope written by a different schema warns but still loads', () => {
  const envelope = JSON.parse(serializeConfiguration(baseline(), NOW));
  envelope.schemaVersion = 9;

  const parsed = parseConfiguration(JSON.stringify(envelope));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) {
    return;
  }

  assert.match(parsed.warnings[0], /schema version 9/);
});

test('configurations save, list, reload, and delete', () => {
  const storage = memoryStorage();
  const configuration = baseline();

  const saved = saveConfiguration(storage, configuration, NOW);
  assert.equal(saved.ok, true);
  if (!saved.ok) {
    return;
  }

  assert.equal(saved.summary.id, 'flly-alpha-1');
  assert.equal(saved.summary.version, 1);
  assert.equal(saved.summary.componentCount, configuration.components.length);

  const listed = listSavedConfigurations(storage);
  assert.equal(listed.length, 1);
  assert.equal(listed[0].savedAt, NOW);

  const loaded = loadConfiguration(storage, configuration.id);
  assert.equal(loaded.ok, true);
  if (loaded.ok) {
    assert.deepEqual(loaded.configuration, configuration);
  }

  assert.equal(deleteConfiguration(storage, configuration.id), true);
  assert.deepEqual(listSavedConfigurations(storage), []);
  assert.equal(loadConfiguration(storage, configuration.id).ok, false);
});

test('saving the same configuration twice keeps one index entry', () => {
  const storage = memoryStorage();
  const configuration = baseline();

  saveConfiguration(storage, configuration, NOW);
  const bumped = { ...clone(configuration), version: 2 };
  saveConfiguration(storage, bumped, '2026-01-02T00:00:00.000Z');

  const listed = listSavedConfigurations(storage);
  assert.equal(listed.length, 1);
  assert.equal(listed[0].version, 2);
});

test('invalid configurations are not written to storage', () => {
  const storage = memoryStorage();
  const configuration = clone(baseline());
  configuration.name = '';

  const result = saveConfiguration(storage, configuration, NOW);
  assert.equal(result.ok, false);
  assert.equal(storage.map.size, 0);
});

test('a corrupt index is ignored and rebuilt on the next save', () => {
  const storage = memoryStorage();
  storage.setItem(CONFIG_INDEX_KEY, 'not json');

  assert.deepEqual(listSavedConfigurations(storage), []);

  const result = saveConfiguration(storage, baseline(), NOW);
  assert.equal(result.ok, true);
  assert.equal(listSavedConfigurations(storage).length, 1);
});

test('loading an unknown save reports a helpful error', () => {
  const storage = memoryStorage();
  const result = loadConfiguration(storage, 'missing-config');

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.match(result.errors[0], /No saved configuration/);
  }
});
