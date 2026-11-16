import type { AircraftConfiguration, CatalogueRecord } from '../types/aerospace.ts';
import {
  simulateFlight,
  type FlightSimulationResult,
  type SimulationOptions
} from './simulation/index.ts';

/**
 * Public entry point for the Phase 05 flight simulation.
 *
 * The legacy name `SimulationRunResult` is retained so the workspace keeps one
 * import, but it now carries typed telemetry, events, a summary, and the model
 * version alongside the diagnostics.
 */

export * from './simulation/index.ts';

export type SimulationRunResult = FlightSimulationResult;

export function runDeterministicSimulation(
  configuration: AircraftConfiguration,
  catalogue: readonly CatalogueRecord[],
  options: Partial<SimulationOptions> = {}
): FlightSimulationResult {
  return simulateFlight(configuration, catalogue, options);
}
