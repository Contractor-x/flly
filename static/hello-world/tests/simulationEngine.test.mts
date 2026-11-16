import assert from 'node:assert/strict';
import test from 'node:test';
import type { AircraftConfiguration } from '../src/types/aerospace.ts';
import { SEED_CATALOGUE, createInitialAircraft } from '../src/data/seedCatalogue.ts';
import { runDeterministicSimulation } from '../src/engine/simulationEngine.ts';

function baseline(): AircraftConfiguration {
  return structuredClone(createInitialAircraft('2026-01-01T00:00:00.000Z'));
}

test('the baseline configuration completes a deterministic run', () => {
  const result = runDeterministicSimulation(baseline(), SEED_CATALOGUE);

  assert.equal(result.status, 'completed');
  assert.notEqual(result.finalState, 'failed');
  assert.match(result.runId, /^sim:/);
  assert.equal(result.modelVersion, 'flly-flight-model-1');
  assert.ok(result.telemetry.length > 0);
  assert.ok(result.durationSeconds > 0);

  result.telemetry.forEach((sample) => {
    assert.equal(sample.lift.unit, 'N');
    assert.ok(Number.isFinite(sample.lift.value));
    assert.ok(Number.isFinite(sample.airspeed.value));
  });
});

test('the baseline run reports the model assumptions it used', () => {
  const result = runDeterministicSimulation(baseline(), SEED_CATALOGUE);

  assert.ok(result.assumptions.length >= 5);
  assert.ok(
    result.assumptions.some((entry) => /Oswald|lift-curve|thrust/i.test(entry)),
    'expected the model assumptions to be carried into the run'
  );
});

test('a configuration the engine cannot evaluate aborts instead of inventing forces', () => {
  const empty: AircraftConfiguration = {
    ...baseline(),
    components: []
  };

  const result = runDeterministicSimulation(empty, SEED_CATALOGUE);

  assert.equal(result.status, 'aborted');
  assert.equal(result.finalState, 'idle');
  assert.equal(result.durationSeconds, 0);
  assert.deepEqual(result.telemetry, []);

  const diagnostic = result.diagnostics.find((entry) => entry.code === 'DIAG-INPUT-01');
  assert.ok(diagnostic, 'expected DIAG-INPUT-01 for unavailable engineering inputs');
  assert.equal(diagnostic?.severity, 'error');
  assert.ok((diagnostic?.contributingFactors.length ?? 0) > 0);
});

test('the baseline run produces a diagnostics finding tied to its evidence', () => {
  const result = runDeterministicSimulation(baseline(), SEED_CATALOGUE);

  assert.ok(result.diagnostics.length > 0);
  const finding = result.diagnostics[0];
  assert.ok(finding.code.length > 0);
  assert.ok(finding.title.length > 0);
  assert.ok(finding.primaryFinding.length > 0);
  assert.ok(finding.evidence.length > 0);
  finding.evidence.forEach((entry) => {
    assert.ok(Number.isFinite(entry.value));
    assert.ok(entry.unit.length > 0);
  });
});

test('the simulation does not mutate its inputs', () => {
  const configuration = baseline();
  const catalogue = structuredClone(SEED_CATALOGUE);
  const configSnapshot = JSON.parse(JSON.stringify(configuration));
  const catalogueSnapshot = JSON.parse(JSON.stringify(catalogue));

  runDeterministicSimulation(configuration, catalogue);

  assert.deepEqual(configuration, configSnapshot);
  assert.deepEqual(catalogue, catalogueSnapshot);
});
