import type { SimulationOptions } from './types.ts';

/**
 * Default simulation controls.
 *
 * Every value is explicit so a result can be reproduced from the configuration,
 * the catalogue, and these options. The defaults are chosen for the illustrative
 * baseline aircraft, not for a real type.
 */
export const DEFAULT_SIMULATION_OPTIONS: Readonly<SimulationOptions> = {
  timestepSeconds: 0.1,
  sampleIntervalSeconds: 0.5,
  maxDurationSeconds: 300,
  preflightSeconds: 2,
  runwayLengthM: 2500,
  rotationSpeedFactor: 1.15,
  rotationAngleOfAttackDeg: 10,
  climbAngleOfAttackDeg: 6,
  cruiseAltitudeM: 500,
  cruiseDurationSeconds: 30,
  targetClimbRateMs: 12,
  minClimbRateMs: 1,
  targetDescentRateMs: 4,
  maxTouchdownSinkRateMs: 5,
  maxTelemetrySamples: 1200,
  maxEvents: 200
};

function requireFinite(name: string, value: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new RangeError(`Simulation option "${name}" must be a finite number.`);
  }
  return value;
}

function requirePositive(name: string, value: number): number {
  requireFinite(name, value);
  if (value <= 0) {
    throw new RangeError(`Simulation option "${name}" must be greater than zero.`);
  }
  return value;
}

function requireNonNegative(name: string, value: number): number {
  requireFinite(name, value);
  if (value < 0) {
    throw new RangeError(`Simulation option "${name}" must not be negative.`);
  }
  return value;
}

/**
 * Merges overrides with the defaults and rejects impossible controls. Options
 * are developer input, not saved aircraft data, so an invalid option throws
 * instead of producing a run that cannot be interpreted.
 */
export function resolveSimulationOptions(
  overrides: Partial<SimulationOptions> = {}
): SimulationOptions {
  const options: SimulationOptions = {
    ...DEFAULT_SIMULATION_OPTIONS,
    ...overrides,
    airspeedPerturbation: overrides.airspeedPerturbation
  };

  requirePositive('timestepSeconds', options.timestepSeconds);
  requirePositive('sampleIntervalSeconds', options.sampleIntervalSeconds);
  requirePositive('maxDurationSeconds', options.maxDurationSeconds);
  requireNonNegative('preflightSeconds', options.preflightSeconds);
  requirePositive('runwayLengthM', options.runwayLengthM);
  requirePositive('rotationSpeedFactor', options.rotationSpeedFactor);
  requireFinite(
    'rotationAngleOfAttackDeg',
    options.rotationAngleOfAttackDeg
  );
  requireFinite('climbAngleOfAttackDeg', options.climbAngleOfAttackDeg);
  requireNonNegative('cruiseAltitudeM', options.cruiseAltitudeM);
  requireNonNegative('cruiseDurationSeconds', options.cruiseDurationSeconds);
  requirePositive('targetClimbRateMs', options.targetClimbRateMs);
  requirePositive('minClimbRateMs', options.minClimbRateMs);
  requirePositive('targetDescentRateMs', options.targetDescentRateMs);
  requirePositive(
    'maxTouchdownSinkRateMs',
    options.maxTouchdownSinkRateMs
  );
  requirePositive('maxTelemetrySamples', options.maxTelemetrySamples);
  requirePositive('maxEvents', options.maxEvents);

  if (options.sampleIntervalSeconds < options.timestepSeconds) {
    throw new RangeError(
      'Simulation option "sampleIntervalSeconds" must not be shorter than the timestep.'
    );
  }

  if (options.maxTelemetrySamples < 1 || options.maxEvents < 1) {
    throw new RangeError('Simulation telemetry and event caps must be at least one.');
  }

  if (options.airspeedPerturbation) {
    requireNonNegative(
      'airspeedPerturbation.atSeconds',
      options.airspeedPerturbation.atSeconds
    );
    requireNonNegative(
      'airspeedPerturbation.lossMs',
      options.airspeedPerturbation.lossMs
    );
  }

  return options;
}
