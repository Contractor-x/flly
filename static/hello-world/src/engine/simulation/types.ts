import type { Diagnostic, FlightState, TelemetrySample } from '../../types/aerospace.ts';

/**
 * Phase 05 flight model identity and public result types.
 *
 * The simulator is a bounded, deterministic point-mass model. It is not a
 * six-degree-of-freedom flight simulator, and the model version travels with
 * every result so saved telemetry can be interpreted against the rules that
 * produced it.
 */

export const FLIGHT_MODEL_VERSION = 'flly-flight-model-1';

/**
 * A deterministic scenario input for failure testing. The nominal run has no
 * perturbation. A loss is applied once, at `atSeconds`, to the true airspeed.
 */
export interface AirspeedPerturbation {
  atSeconds: number;
  lossMs: number;
}

export interface SimulationOptions {
  timestepSeconds: number;
  sampleIntervalSeconds: number;
  maxDurationSeconds: number;
  preflightSeconds: number;
  runwayLengthM: number;
  rotationSpeedFactor: number;
  rotationAngleOfAttackDeg: number;
  climbAngleOfAttackDeg: number;
  cruiseAltitudeM: number;
  cruiseDurationSeconds: number;
  targetClimbRateMs: number;
  minClimbRateMs: number;
  targetDescentRateMs: number;
  maxTouchdownSinkRateMs: number;
  maxTelemetrySamples: number;
  maxEvents: number;
  airspeedPerturbation?: AirspeedPerturbation;
}

export type SimulationEventKind = 'state-change' | 'milestone' | 'warning' | 'failure';

export interface SimulationEvent {
  atSeconds: number;
  kind: SimulationEventKind;
  from?: FlightState;
  to?: FlightState;
  code: string;
  message: string;
}

export type SimulationStatus = 'completed' | 'failed' | 'aborted';

export interface SimulationSummary {
  takeoffDistanceM?: number;
  groundRollSeconds?: number;
  maxAltitudeM: number;
  maxAirspeedMs: number;
  touchdownSinkRateMs?: number;
  cruiseSeconds: number;
  stallEvents: number;
  totalDistanceM: number;
}

export interface SimulationControls {
  runwayLengthM: number;
  rotationSpeedFactor: number;
  cruiseAltitudeM: number;
  cruiseDurationSeconds: number;
  targetClimbRateMs: number;
  minClimbRateMs: number;
  targetDescentRateMs: number;
  maxTouchdownSinkRateMs: number;
}

export interface FlightSimulationResult {
  runId: string;
  modelVersion: string;
  status: SimulationStatus;
  configurationId: string;
  configurationRevision: number;
  timestepSeconds: number;
  sampleIntervalSeconds: number;
  controls: SimulationControls;
  durationSeconds: number;
  finalState: FlightState;
  telemetry: TelemetrySample[];
  events: SimulationEvent[];
  summary: SimulationSummary;
  diagnostics: Diagnostic[];
  assumptions: string[];
}
