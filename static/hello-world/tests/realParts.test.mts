import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AIRCRAFT_REGISTRY,
  AIRCRAFT_BY_ROLE,
  findAircraft,
  searchAircraft
} from '../src/data/aircraftRegistry.ts';
import {
  PARTS_CATALOGUE,
  CATALOGUE_AIRCRAFT_COUNT,
  createInitialAircraft,
  findPart,
  partsByCategory
} from '../src/data/realPartsCatalogue.ts';
import { COMPONENT_CATEGORIES } from '../src/types/aerospace.ts';

test('the registry is a large, broad real-aircraft dataset', () => {
  assert.ok(AIRCRAFT_REGISTRY.length >= 300, `expected 300+ aircraft, got ${AIRCRAFT_REGISTRY.length}`);
  assert.equal(CATALOGUE_AIRCRAFT_COUNT, AIRCRAFT_REGISTRY.length);
  assert.equal(new Set(AIRCRAFT_REGISTRY.map((aircraft) => aircraft.id)).size, AIRCRAFT_REGISTRY.length);
  assert.equal(Object.keys(AIRCRAFT_BY_ROLE).length, 9);
  assert.equal(
    Object.values(AIRCRAFT_BY_ROLE).every((list) => list.length > 0),
    true
  );
});

test('every registry row is well formed and cites a source', () => {
  for (const aircraft of AIRCRAFT_REGISTRY) {
    assert.match(aircraft.id, /^[a-z0-9-]+$/);
    assert.ok(aircraft.short.length > 1);
    assert.ok(aircraft.year > 1900 && aircraft.year < 2030);
    assert.ok(aircraft.span > 0 && aircraft.length > 0 && aircraft.wingArea > 0);
    assert.ok(aircraft.emptyMass > 0 && aircraft.mtow >= aircraft.emptyMass);
    assert.ok(aircraft.engines >= 1);
    assert.ok(aircraft.wiki.length > 3);
  }
});

test('lookup and search work by name, maker and engine', () => {
  assert.equal(findAircraft('f22')?.short, 'F-22 Raptor');
  assert.equal(findAircraft('kfir')?.short.includes('Kfir'), true);
  assert.ok(searchAircraft('raptor').length >= 1);
  assert.ok(searchAircraft('F-22').length >= 1);
  assert.deepEqual(searchAircraft(''), []);
});

test('the parts catalogue covers every structural section across all aircraft', () => {
  assert.ok(PARTS_CATALOGUE.length > 2500, `expected 2500+ parts, got ${PARTS_CATALOGUE.length}`);
  for (const category of COMPONENT_CATEGORIES) {
    const parts = partsByCategory(category);
    assert.ok(parts.length > 0, `${category} has no parts`);
    const minimum = category === 'propellers' ? 20 : 100;
    assert.ok(parts.length >= minimum, `${category} has only ${parts.length} parts`);
  }
  assert.equal(new Set(PARTS_CATALOGUE.map((part) => part.id)).size, PARTS_CATALOGUE.length);
});

test('parts carry real-aircraft geometry and honest provenance', () => {
  const wing = findPart('f22-wing');
  assert.ok(wing);
  assert.equal(wing.engineeringProperties.geometryKind, 'wing');
  assert.equal(wing.engineeringProperties.spanM, 18.9);
  assert.equal(wing.engineeringProperties.sweepDeg, 42);
  assert.equal(wing.verificationStatus, 'secondary-source');
  assert.match(wing.provenance?.[0]?.url ?? '', /en\.wikipedia\.org/);
  assert.equal(wing.provenance?.[1]?.verificationStatus, 'estimated');

  const fuselage = findPart('f16-fuselage');
  assert.ok(fuselage?.attachments && fuselage.attachments.length >= 8);
  const kinds = new Set(fuselage.attachments.map((entry) => entry.kind));
  assert.equal(kinds.has('wing-root'), true);
  assert.equal(kinds.has('engine-mount'), true);
  assert.equal(kinds.has('landing-gear-mount'), true);
  assert.equal(kinds.has('tail-mount'), true);
});

test('parts can be mixed across manufacturers and eras', () => {
  const parts = [
    findPart('f22-wing'),
    findPart('kfir-fuselage'),
    findPart('f22-engine'),
    findPart('b737-gear'),
    findPart('su57-tail'),
    findPart('f35-cockpit')
  ];
  assert.equal(parts.every((part) => part !== undefined), true);
  assert.equal(new Set(parts.map((part) => part!.manufacturer)).size >= 4, true);
  assert.equal(parts[0]!.engineeringProperties.spanM, 18.9);
  assert.equal(parts[1]!.engineeringProperties.lengthM, 15.65);
});

test('every part has finite geometry or mass values', () => {
  for (const part of PARTS_CATALOGUE) {
    assert.ok(Number.isFinite(part.mass.value) && part.mass.value > 0, part.id);
    for (const [key, value] of Object.entries(part.engineeringProperties)) {
      if (typeof value === 'number') {
        assert.ok(Number.isFinite(value), `${part.id}.${key}`);
      }
    }
  }
});

test('the baseline aircraft is assembled from real parts with valid attachments', () => {
  const configuration = createInitialAircraft('2026-01-01T00:00:00.000Z');
  assert.equal(configuration.components.length, 8);
  assert.equal(
    configuration.components.every((component) => findPart(component.componentId) !== undefined),
    true
  );
  const attached = configuration.components.filter((component) => component.attachment);
  assert.ok(attached.length >= 6);
});

import { buildAircraftModel } from '../src/engine/engineering/aircraftModel.ts';
import { buildAircraftPreset, PRESET_IDS } from '../src/data/aircraftPresets.ts';

test('every reference aircraft can be analysed and flown without engineering errors', () => {
  for (const id of PRESET_IDS) {
    const configuration = buildAircraftPreset(id, '2026-01-01T00:00:00.000Z');
    assert.ok(configuration, `missing preset ${id}`);
    const model = buildAircraftModel(configuration, PARTS_CATALOGUE);
    const errors = model.issues.filter((issue) => issue.severity === 'error');
    assert.deepEqual(
      errors.map((issue) => issue.message),
      [],
      `${id} has engineering errors`
    );
  }
});

import { runDeterministicSimulation } from '../src/engine/simulationEngine.ts';

test('every reference aircraft simulation starts (no aborted input failures)', () => {
  for (const id of PRESET_IDS) {
    const configuration = buildAircraftPreset(id, '2026-01-01T00:00:00.000Z')!;
    const result = runDeterministicSimulation(configuration, PARTS_CATALOGUE);
    assert.notEqual(result.status, 'aborted', `${id} simulation was aborted`);
  }
});
