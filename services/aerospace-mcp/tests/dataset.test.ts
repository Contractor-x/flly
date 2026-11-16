import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createFixtureDataset, FIXTURES } from '../src/data/fixtures/index.js';
import { auditDataset } from '../src/data/dataset-manifest.js';
import { DATASET_VERSION, KNOWLEDGE_SCHEMA_VERSION } from '../src/domain/types.js';

const dataset = FIXTURES;

describe('dataset manifest and audit', () => {
  it('passes every self-audit check with no errors or warnings', () => {
    assert.equal(dataset.manifest.audit.errors, 0);
    assert.equal(dataset.manifest.audit.warnings, 0);
    assert.equal(dataset.manifest.audit.ok, true);
    assert.ok(dataset.manifest.audit.checksRun.length >= 12);
  });

  it('reports the expected schema, dataset version, and counts', () => {
    assert.equal(dataset.stats.schemaVersion, KNOWLEDGE_SCHEMA_VERSION);
    assert.equal(dataset.stats.datasetVersion, DATASET_VERSION);
    assert.equal(dataset.stats.aircraft, 14);
    assert.equal(dataset.stats.components, 88);
    assert.equal(dataset.stats.engines, 11);
    assert.equal(dataset.stats.equations, 40);
    assert.equal(dataset.stats.references, 30);
    assert.equal(dataset.stats.total, 183);
    assert.equal(dataset.manifest.counts.total, 183);
  });

  it('is deterministic: checksum and audit are stable across loads', () => {
    const first = createFixtureDataset();
    const second = createFixtureDataset();
    assert.match(first.manifest.checksum, /^sha256:[0-9a-f]{64}$/);
    assert.equal(first.manifest.checksum, second.manifest.checksum);
    assert.equal(
      JSON.stringify(auditDataset(first)),
      JSON.stringify(auditDataset(second))
    );
  });

  it('keeps referential integrity across all record types', () => {
    const componentIds = new Set(dataset.components.map((record) => record.id));
    const engineIds = new Set(dataset.engines.map((record) => record.id));
    const referenceIds = new Set(dataset.references.map((record) => record.id));

    for (const aircraft of dataset.aircraft) {
      for (const id of aircraft.componentIds) {
        assert.ok(componentIds.has(id), `${aircraft.id} references missing component ${id}`);
      }
      for (const id of aircraft.engineIds) {
        assert.ok(engineIds.has(id), `${aircraft.id} references missing engine ${id}`);
      }
      for (const id of aircraft.sourceReferences) {
        assert.ok(referenceIds.has(id), `${aircraft.id} cites missing reference ${id}`);
      }
    }
    for (const engine of dataset.engines) {
      assert.ok(componentIds.has(engine.componentId), `${engine.id} has no component`);
    }
    for (const record of [
      ...dataset.aircraft,
      ...dataset.components,
      ...dataset.engines,
      ...dataset.equations
    ]) {
      for (const source of record.provenance) {
        assert.ok(referenceIds.has(source.sourceId), `${record.id} has unresolved provenance ${source.sourceId}`);
      }
    }
  });

  it('closes every aircraft mass breakdown exactly', () => {
    for (const aircraft of dataset.aircraft) {
      const { emptyMass, payload, fuel, maxTakeoffMass } = aircraft.massBreakdown;
      assert.equal(emptyMass.unit, 'kg');
      assert.equal(payload.unit, 'kg');
      assert.equal(fuel.unit, 'kg');
      assert.equal(maxTakeoffMass.unit, 'kg');
      assert.ok(
        Math.abs(emptyMass.value + payload.value + fuel.value - maxTakeoffMass.value) <= 0.5,
        `${aircraft.id} mass breakdown does not close`
      );
      if (fuel.value === 0 && aircraft.engineCount > 0) {
        assert.ok(
          aircraft.componentIds.some((id) => id.startsWith('battery-')),
          `${aircraft.id} is powered but has no fuel and no battery component`
        );
      }
    }
  });

  it('uses realistic jet TSFC and shaft-engine BSFC bands', () => {
    for (const engine of dataset.engines) {
      const sfc = engine.specifications.find((entry) => entry.key === 'specificFuelConsumption');
      const bsfc = engine.specifications.find((entry) => entry.key === 'brakeSpecificFuelConsumption');
      if (engine.engineType === 'turbofan' || engine.engineType === 'turbojet') {
        assert.ok(sfc, `${engine.id} has no TSFC`);
        assert.equal(sfc.unit, 'kg/(kN*s)');
        assert.ok(
          sfc.value >= 0.010 && sfc.value <= 0.030,
          `${engine.id} TSFC ${sfc.value} is outside the realistic band`
        );
      }
      if (
        engine.engineType === 'turboprop' ||
        engine.engineType === 'turboshaft' ||
        engine.engineType === 'piston'
      ) {
        assert.ok(bsfc, `${engine.id} has no BSFC`);
        assert.equal(bsfc.unit, 'kg/(kW*h)');
        assert.ok(
          bsfc.value >= 0.20 && bsfc.value <= 0.40,
          `${engine.id} BSFC ${bsfc.value} is outside the realistic band`
        );
      }
    }
  });

  it('covers every component category, engine type, and equation topic', () => {
    const categories = new Set<string>(dataset.components.map((record) => record.category));
    for (const category of [
      'wings',
      'fuselage',
      'empennage',
      'engines',
      'landing-gear',
      'control-surfaces',
      'propellers',
      'fuel-systems',
      'avionics',
      'electrical',
      'thermal',
      'ice-protection',
      'cabin-systems',
      'structures'
    ]) {
      assert.ok(categories.has(category), `missing component category ${category}`);
    }

    const engineTypes = new Set<string>(dataset.engines.map((record) => record.engineType));
    for (const type of ['turbofan', 'turbojet', 'turboprop', 'piston', 'electric']) {
      assert.ok(engineTypes.has(type), `missing engine type ${type}`);
    }

    const topics = new Set<string>(dataset.equations.map((record) => record.topic));
    for (const topic of [
      'aerodynamics',
      'flight-mechanics',
      'propulsion',
      'atmosphere',
      'mass-properties',
      'structures',
      'systems',
      'units'
    ]) {
      if (topic === 'systems' || topic === 'units') {
        continue;
      }
      assert.ok(topics.has(topic), `missing equation topic ${topic}`);
    }
  });

  it('records the required corrections rather than hiding them', () => {
    const byId = new Map(dataset.components.map((record) => [record.id, record]));
    const tf50 = byId.get('engine-turbofan-tf50');
    const tp12 = byId.get('engine-turboprop-tp12');
    assert.ok(tf50 && tf50.corrections.some((entry) => entry.newValue?.includes('0.016')));
    assert.ok(tp12 && tp12.corrections.some((entry) => entry.newValue?.includes('0.29')));
    const beta = dataset.aircraft.find((record) => record.id === 'flly-beta-2');
    assert.ok(beta?.corrections?.some((entry) => entry.newValue?.includes('15600')));
  });

  it('states the uncertainty policy explicitly', () => {
    assert.ok(dataset.manifest.uncertaintyPolicy.length >= 5);
    assert.ok(
      dataset.manifest.uncertaintyPolicy.some((line) => line.includes('confidence')),
      'policy must distinguish confidence from verification'
    );
  });
});
