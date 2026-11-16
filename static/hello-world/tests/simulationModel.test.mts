import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import type { AircraftConfiguration, TelemetrySample } from '../src/types/aerospace.ts';
import { SEED_CATALOGUE, createInitialAircraft } from '../src/data/seedCatalogue.ts';
import {
  DEFAULT_SIMULATION_OPTIONS,
  FLIGHT_MODEL_VERSION,
  resolveSimulationOptions,
  runDeterministicSimulation
} from '../src/engine/simulationEngine.ts';

function baseline(): AircraftConfiguration {
  return structuredClone(createInitialAircraft('2026-01-01T00:00:00.000Z'));
}

const TELEMETRY_UNITS: Record<keyof Omit<TelemetrySample, 'state'>, string> = {
  time: 's',
  airspeed: 'm/s',
  altitude: 'm',
  verticalVelocity: 'm/s',
  angleOfAttack: '°',
  pitchAttitude: '°',
  lift: 'N',
  drag: 'N',
  thrust: 'N',
  weight: 'N'
};

test('identical inputs produce identical results', () => {
  const first = runDeterministicSimulation(baseline(), SEED_CATALOGUE);
  const second = runDeterministicSimulation(baseline(), SEED_CATALOGUE);

  assert.deepEqual(first, second);
  assert.equal(first.runId, second.runId);
  assert.match(first.runId, /^sim:.+:r\d+:dt100$/);
});

test('the nominal run follows the documented state order', () => {
  const result = runDeterministicSimulation(baseline(), SEED_CATALOGUE);

  assert.equal(result.status, 'completed');

  const transitions = result.events
    .filter((event) => event.kind === 'state-change' && event.to !== undefined)
    .map((event) => event.to);

  assert.deepEqual(transitions, [
    'preflight',
    'accelerating',
    'takeoff',
    'climbing',
    'cruising',
    'descending',
    'completed'
  ]);
});

test('telemetry carries units, the model version, and fixed-step times', () => {
  const result = runDeterministicSimulation(baseline(), SEED_CATALOGUE);

  assert.equal(result.modelVersion, FLIGHT_MODEL_VERSION);
  assert.equal(result.timestepSeconds, DEFAULT_SIMULATION_OPTIONS.timestepSeconds);
  assert.equal(
    result.sampleIntervalSeconds,
    DEFAULT_SIMULATION_OPTIONS.sampleIntervalSeconds
  );
  assert.ok(result.telemetry.length > 0);

  assert.equal(result.telemetry[0].time.value, 0);
  assert.equal(result.telemetry[0].state, 'preflight');

  result.telemetry.forEach((sample) => {
    (Object.keys(TELEMETRY_UNITS) as Array<keyof typeof TELEMETRY_UNITS>).forEach((field) => {
      const quantity = sample[field];
      assert.equal(quantity.unit, TELEMETRY_UNITS[field], `${field} unit`);
      assert.ok(Number.isFinite(quantity.value), `${field} value`);
    });

    assert.ok(sample.state.length > 0);

    const steps = sample.time.value / result.timestepSeconds;
    assert.ok(
      Math.abs(steps - Math.round(steps)) < 1e-6,
      `sample time ${sample.time.value} is not a multiple of the timestep`
    );
  });
});

test('execution and memory stay inside the documented bounds', () => {
  const result = runDeterministicSimulation(baseline(), SEED_CATALOGUE);

  assert.ok(
    result.durationSeconds <= DEFAULT_SIMULATION_OPTIONS.maxDurationSeconds + 0.1 + 1e-9
  );
  assert.ok(result.telemetry.length <= DEFAULT_SIMULATION_OPTIONS.maxTelemetrySamples);
  assert.ok(result.events.length <= DEFAULT_SIMULATION_OPTIONS.maxEvents);

  const capped = runDeterministicSimulation(baseline(), SEED_CATALOGUE, {
    maxTelemetrySamples: 5,
    maxEvents: 3
  });

  assert.equal(capped.telemetry.length, 5);
  assert.equal(capped.events.length, 3);
});

test('lift alone is not sufficient for takeoff without climb capability', () => {
  const result = runDeterministicSimulation(baseline(), SEED_CATALOGUE, {
    minClimbRateMs: 100
  });

  assert.equal(result.status, 'failed');
  assert.equal(result.finalState, 'failed');
  assert.equal(result.summary.maxAltitudeM, 0, 'the aircraft must not leave the ground');

  const diagnostic = result.diagnostics.find((entry) => entry.code === 'DIAG-TAKEOFF-02');
  assert.ok(diagnostic, 'expected DIAG-TAKEOFF-02');

  const lift = diagnostic.evidence.find((entry) => entry.parameter === 'Lift');
  const weight = diagnostic.evidence.find((entry) => entry.parameter === 'Weight');
  assert.ok(lift && weight, 'expected lift and weight evidence');
  assert.ok(lift.value >= weight.value, 'lift did exceed weight, yet takeoff was rejected');
});

test('an aircraft that cannot use the runway fails the takeoff roll', () => {
  const result = runDeterministicSimulation(baseline(), SEED_CATALOGUE, {
    runwayLengthM: 10
  });

  assert.equal(result.status, 'failed');
  assert.ok(result.diagnostics.some((entry) => entry.code === 'DIAG-TAKEOFF-01'));
  assert.ok(result.summary.totalDistanceM > 10);
});

test('the run fails when the time limit is reached before a terminal state', () => {
  const result = runDeterministicSimulation(baseline(), SEED_CATALOGUE, {
    maxDurationSeconds: 10
  });

  assert.equal(result.status, 'failed');
  assert.ok(result.durationSeconds <= 10.1 + 1e-9);
  assert.ok(result.diagnostics.some((entry) => entry.code === 'DIAG-TIME-01'));
  assert.equal(result.events.at(-1)?.code, 'DIAG-TIME-01');
});

test('a scenario airspeed loss enters and recovers from a stall', () => {
  const result = runDeterministicSimulation(baseline(), SEED_CATALOGUE, {
    airspeedPerturbation: { atSeconds: 60, lossMs: 25 }
  });

  assert.ok(result.summary.stallEvents >= 1);
  assert.ok(result.telemetry.some((sample) => sample.state === 'stalled'));
  assert.ok(
    result.events.some((event) => event.kind === 'warning' && event.code === 'FS-STALL')
  );
  assert.ok(result.events.some((event) => event.code === 'FS-STALL-RECOVERED'));

  const diagnostic = result.diagnostics.find((entry) => entry.code === 'DIAG-STALL-01');
  assert.ok(diagnostic);
  assert.equal(diagnostic.severity, 'warning');
  assert.ok(diagnostic.evidence.some((entry) => entry.parameter === 'Stall speed'));
});

test('a touchdown above the sink-rate limit fails the landing', () => {
  const result = runDeterministicSimulation(baseline(), SEED_CATALOGUE, {
    maxTouchdownSinkRateMs: 2
  });

  assert.equal(result.status, 'failed');
  assert.ok(result.diagnostics.some((entry) => entry.code === 'DIAG-LANDING-01'));
  assert.ok((result.summary.touchdownSinkRateMs ?? 0) > 2);
  assert.equal(result.telemetry.at(-1)?.state, 'failed');
});

test('an invalid configuration aborts before integration', () => {
  const result = runDeterministicSimulation(
    { ...baseline(), components: [] },
    SEED_CATALOGUE
  );

  assert.equal(result.status, 'aborted');
  assert.equal(result.finalState, 'idle');
  assert.equal(result.durationSeconds, 0);
  assert.deepEqual(result.telemetry, []);
  assert.equal(result.summary.maxAltitudeM, 0);
  assert.ok(result.diagnostics.some((entry) => entry.code === 'DIAG-INPUT-01'));
  assert.equal(result.events.at(-1)?.kind, 'failure');
});

test('simulation options are validated rather than silently accepted', () => {
  assert.throws(() => resolveSimulationOptions({ timestepSeconds: 0 }), RangeError);
  assert.throws(() => resolveSimulationOptions({ sampleIntervalSeconds: 0.05 }), RangeError);
  assert.throws(() => resolveSimulationOptions({ runwayLengthM: -1 }), RangeError);
  assert.throws(() => resolveSimulationOptions({ maxEvents: 0 }), RangeError);
  assert.throws(
    () =>
      resolveSimulationOptions({
        airspeedPerturbation: { atSeconds: -1, lossMs: 1 }
      }),
    RangeError
  );

  const merged = resolveSimulationOptions({ timestepSeconds: 0.2, maxEvents: 10 });
  assert.equal(merged.timestepSeconds, 0.2);
  assert.equal(merged.maxEvents, 10);
  assert.equal(merged.runwayLengthM, DEFAULT_SIMULATION_OPTIONS.runwayLengthM);
});

test('the result carries the configuration identity and model revision', () => {
  const configuration = baseline();
  const result = runDeterministicSimulation(configuration, SEED_CATALOGUE);

  assert.equal(result.configurationId, configuration.id);
  assert.equal(result.configurationRevision, configuration.version);
  assert.ok(result.runId.includes(`:r${configuration.version}:`));
  assert.ok(result.events.every((event) => event.code.length > 0 && event.message.length > 0));
});

test('the flight model imports no UI, clock, frame, or random source', () => {
  const directory = fileURLToPath(new URL('../src/engine/simulation/', import.meta.url));
  const facade = fileURLToPath(
    new URL('../src/engine/simulationEngine.ts', import.meta.url)
  );

  const sources = [
    ...readdirSync(directory)
      .filter((file) => file.endsWith('.ts'))
      .map((file) => readFileSync(join(directory, file), 'utf8')),
    readFileSync(facade, 'utf8')
  ];

  sources.forEach((source) => {
    assert.doesNotMatch(source, /from\s+['"]react['"]/);
    assert.doesNotMatch(source, /from\s+['"]three/);
    assert.doesNotMatch(source, /requestAnimationFrame/);
    assert.doesNotMatch(source, /\bDate\.now\b/);
    assert.doesNotMatch(source, /\bperformance\.now\b/);
    assert.doesNotMatch(source, /Math\.random/);
  });
});
