import type { AircraftConfiguration, CatalogueRecord } from '../types/aerospace.ts';
import {
  analyseConfiguration,
  NOMINAL_CONDITION,
  type EngineeringAnalysis,
  type FlightCondition
} from './engineering/index.ts';

/**
 * Public entry point for the Phase 04 engineering core.
 *
 * The legacy name `CalculationResult` is retained so the workspace keeps a
 * single import, but it now carries availability states, issues, provenance,
 * and the flight condition alongside the numbers.
 */

export * from './engineering/index.ts';

export type CalculationResult = EngineeringAnalysis;

export function calculateAircraftPerformance(
  configuration: AircraftConfiguration,
  catalogue: readonly CatalogueRecord[],
  condition: FlightCondition = NOMINAL_CONDITION
): EngineeringAnalysis {
  return analyseConfiguration(configuration, catalogue, condition);
}
