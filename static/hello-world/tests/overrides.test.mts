import assert from 'node:assert/strict';
import test from 'node:test';
import { SEED_CATALOGUE, createInitialAircraft } from '../src/data/seedCatalogue.ts';
import {
  MASS_PARAMETER,
  applyOverride,
  createOverride,
  effectiveRecord,
  findOverride,
  findOverrideSpec,
  formatOverrideValue,
  originalValue,
  overrideSpecs,
  removeOverride,
  validateOverrideInput
} from '../src/domain/overrides.ts';

const NOW = '2026-01-01T00:00:00.000Z';

function record(id: string) {
  const found = SEED_CATALOGUE.find((entry) => entry.id === id);
  assert.ok(found, `seed record ${id} exists`);
  return found;
}

function baseline() {
  return createInitialAircraft(NOW);
}

function instance(instanceId: string) {
  const found = baseline().components.find((entry) => entry.instanceId === instanceId);
  assert.ok(found, `baseline instance ${instanceId} exists`);
  return found;
}

test('supported override parameters are mass plus explicit editable properties', () => {
  const wing = record('wing-naca-0012');
  const specs = overrideSpecs(wing);

  assert.deepEqual(
    specs.map((spec) => spec.key),
    [MASS_PARAMETER, 'surfaceArea', 'maxLiftCoefficient', 'zeroLiftDragCoefficient', 'aspectRatio']
  );
  assert.equal(findOverrideSpec(wing, 'surfaceArea')?.unit, 'm²');
  assert.equal(findOverrideSpec(wing, 'aspectRatio')?.kind, 'number');
  assert.equal(findOverrideSpec(wing, 'notEditable'), undefined);
});

test('original values are read without mutating the catalogue record', () => {
  const wing = record('wing-naca-0012');
  const before = JSON.stringify(wing);

  const mass = originalValue(wing, MASS_PARAMETER);
  const area = originalValue(wing, 'surfaceArea');
  assert.deepEqual(mass, { value: 350, unit: 'kg' });
  assert.deepEqual(area, { value: 24.1, unit: 'm²' });
  assert.equal(JSON.stringify(wing), before);
});

test('overrides must target editable parameters and carry a reason', () => {
  const wing = record('wing-naca-0012');

  const unsupported = createOverride({
    record: wing,
    parameter: 'wingspan',
    value: 12,
    reason: 'Curiosity',
    now: NOW
  });
  assert.equal(unsupported.ok, false);

  const noReason = createOverride({
    record: wing,
    parameter: 'aspectRatio',
    value: 8,
    reason: '',
    now: NOW
  });
  assert.equal(noReason.ok, false);

  const unchanged = createOverride({
    record: wing,
    parameter: 'aspectRatio',
    value: 7.2,
    reason: 'Rounding check',
    now: NOW
  });
  assert.equal(unchanged.ok, false);
  assert.match(unchanged.ok ? '' : unchanged.error, /matches the catalogue value/);
});

test('quantity overrides reject unit mismatches and non-finite values', () => {
  const wing = record('wing-naca-0012');

  const mismatch = validateOverrideInput(
    wing,
    'surfaceArea',
    { value: 25, unit: 'ft²' },
    'Imperial experiment'
  );
  assert.equal(mismatch.ok, false);
  assert.match(mismatch.error ?? '', /Unit mismatch/);

  const notANumber = validateOverrideInput(
    wing,
    'surfaceArea',
    { value: Number.NaN, unit: 'm²' },
    'Bad input'
  );
  assert.equal(notANumber.ok, false);
});

test('creating an override keeps the catalogue value as the original', () => {
  const wing = record('wing-naca-0012');
  const result = createOverride({
    record: wing,
    parameter: 'surfaceArea',
    value: { value: 26.5, unit: 'm²' },
    reason: 'Trade study for a larger wing',
    now: NOW,
    author: 'Test engineer'
  });

  assert.equal(result.ok, true);
  if (!result.ok) {
    return;
  }

  assert.deepEqual(result.override.originalValue, { value: 24.1, unit: 'm²' });
  assert.deepEqual(result.override.overrideValue, { value: 26.5, unit: 'm²' });
  assert.equal(result.override.unit, 'm²');
  assert.equal(result.override.reason, 'Trade study for a larger wing');
  assert.equal(result.override.createdAt, NOW);
  assert.deepEqual(wing.engineeringProperties.surfaceArea, { value: 24.1, unit: 'm²' });
});

test('applying a mass override updates the instance but not the catalogue', () => {
  const wingRecord = record('wing-naca-0012');
  const wing = instance('inst-wing');
  const catalogueBefore = JSON.stringify(wingRecord);

  const result = applyOverride({
    instance: wing,
    record: wingRecord,
    parameter: MASS_PARAMETER,
    value: { value: 380, unit: 'kg' },
    reason: 'Ballast study',
    now: NOW
  });

  assert.equal(result.ok, true);
  if (!result.ok) {
    return;
  }

  assert.equal(result.instance.mass.value, 380);
  assert.equal(result.instance.mass.unit, 'kg');
  assert.deepEqual(findOverride(result.instance, MASS_PARAMETER)?.originalValue, {
    value: 350,
    unit: 'kg'
  });
  assert.equal(JSON.stringify(wingRecord), catalogueBefore);
  assert.equal(wing.mass.value, 350, 'the input instance is not mutated');
});

test('applying the same parameter twice replaces the previous override', () => {
  const wingRecord = record('wing-naca-0012');
  const first = applyOverride({
    instance: instance('inst-wing'),
    record: wingRecord,
    parameter: 'zeroLiftDragCoefficient',
    value: 0.019,
    reason: 'First estimate',
    now: NOW
  });
  assert.equal(first.ok, true);
  if (!first.ok) {
    return;
  }

  const second = applyOverride({
    instance: first.instance,
    record: wingRecord,
    parameter: 'zeroLiftDragCoefficient',
    value: 0.018,
    reason: 'Second estimate',
    now: NOW
  });
  assert.equal(second.ok, true);
  if (!second.ok) {
    return;
  }

  const matches = (second.instance.overrides ?? []).filter(
    (entry) => entry.parameter === 'zeroLiftDragCoefficient'
  );
  assert.equal(matches.length, 1);
  assert.equal(matches[0].overrideValue, 0.018);
  assert.equal(matches[0].reason, 'Second estimate');
});

test('effective record shows modified values while the source record is untouched', () => {
  const wingRecord = record('wing-naca-0012');
  const applied = applyOverride({
    instance: instance('inst-wing'),
    record: wingRecord,
    parameter: 'surfaceArea',
    value: { value: 27, unit: 'm²' },
    reason: 'Sensitivity study',
    now: NOW
  });
  assert.equal(applied.ok, true);
  if (!applied.ok) {
    return;
  }

  const effective = effectiveRecord(wingRecord, applied.instance.overrides);
  assert.deepEqual(effective.engineeringProperties.surfaceArea, { value: 27, unit: 'm²' });
  assert.deepEqual(wingRecord.engineeringProperties.surfaceArea, { value: 24.1, unit: 'm²' });
  assert.notEqual(effective, wingRecord);
});

test('removing a mass override restores the catalogue mass', () => {
  const wingRecord = record('wing-naca-0012');
  const applied = applyOverride({
    instance: instance('inst-wing'),
    record: wingRecord,
    parameter: MASS_PARAMETER,
    value: { value: 400, unit: 'kg' },
    reason: 'Ballast study',
    now: NOW
  });
  assert.equal(applied.ok, true);
  if (!applied.ok) {
    return;
  }

  const reverted = removeOverride(applied.instance, MASS_PARAMETER, wingRecord);
  assert.equal(reverted.mass.value, 350);
  assert.equal(findOverride(reverted, MASS_PARAMETER), undefined);
});

test('override values format with units and without', () => {
  assert.equal(formatOverrideValue({ value: 24.1, unit: 'm²' }), '24.1 m²');
  assert.equal(formatOverrideValue(7.2), '7.2');
  assert.equal(formatOverrideValue(true), 'true');
});
