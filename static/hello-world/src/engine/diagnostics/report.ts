import type {
  AircraftConfiguration,
  CatalogueRecord,
  Diagnostic,
  TelemetrySample
} from '../../types/aerospace.ts';
import type { CompatibilityReport } from '../../domain/compatibility.ts';
import type { EngineeringAnalysis, FlightCondition } from '../engineering/analysis.ts';
import { ENGINEERING_MODEL_VERSION } from '../engineering/constants.ts';
import { scalarValue } from '../engineering/result.ts';
import type {
  FlightSimulationResult,
  SimulationControls,
  SimulationEvent,
  SimulationSummary
} from '../simulation/types.ts';
import { buildConfigurationDiagnostics } from './configuration.ts';
import { buildEngineeringDiagnostics } from './engineering.ts';
import {
  buildPerformanceAnalysis,
  buildPerformanceDiagnostics,
  type PerformanceMetric
} from './performance.ts';
import { sortDiagnostics } from './severity.ts';

/**
 * Versioned analysis report.
 *
 * The report is a deterministic document: no clock is read unless the caller
 * supplies `generatedAt`. Identical configuration, engineering, and simulation
 * inputs therefore build byte-identical JSON.
 */

export const ANALYSIS_REPORT_SCHEMA_VERSION = 1;
export const ANALYSIS_MODEL_VERSION = 'flly-analysis-1';
export const ANALYSIS_APPLICATION = {
  name: 'FLLY Aerospace Platform',
  version: 1
} as const;

export interface ReportMetric {
  parameter: string;
  value: number;
  unit: string;
}

export interface ReportSimulation {
  runId: string;
  status: FlightSimulationResult['status'];
  finalState: FlightSimulationResult['finalState'];
  durationSeconds: number;
  timestepSeconds: number;
  sampleIntervalSeconds: number;
  controls: SimulationControls;
  summary: SimulationSummary;
  telemetrySampleCount: number;
  telemetry: TelemetrySample[];
  events: SimulationEvent[];
}

export interface AnalysisReport {
  schemaVersion: number;
  application: { name: string; version: number };
  kind: 'analysis-report';
  modelVersion: string;
  generatedAt?: string;
  configuration: {
    id: string;
    name: string;
    revision: number;
    componentCount: number;
  };
  condition: FlightCondition;
  models: { engineering: string; flight?: string };
  engineering: {
    status: EngineeringAnalysis['status'];
    metrics: ReportMetric[];
    issueCount: number;
    assumptions: string[];
  };
  simulation?: ReportSimulation;
  performance?: {
    metrics: PerformanceMetric[];
    observations: string[];
    limitations: string[];
  };
  diagnostics: Diagnostic[];
  limitations: string[];
}

export interface BuildAnalysisReportInput {
  configuration: AircraftConfiguration;
  catalogue: readonly CatalogueRecord[];
  performance: EngineeringAnalysis;
  compatibility?: CompatibilityReport;
  simulation?: FlightSimulationResult;
  /** Optional. Omit for a deterministic report with no timestamp. */
  generatedAt?: string;
}

function engineeringMetrics(analysis: EngineeringAnalysis): ReportMetric[] {
  const pairs: Array<[string, number | undefined, string]> = [
    ['Total mass', scalarValue(analysis.mass.totalMassKg), 'kg'],
    ['Weight', scalarValue(analysis.mass.weightN), 'N'],
    ['Lift', scalarValue(analysis.aerodynamics.liftN), 'N'],
    ['Drag', scalarValue(analysis.aerodynamics.dragN), 'N'],
    ['Thrust', scalarValue(analysis.propulsion.thrustN), 'N'],
    ['Net longitudinal force', scalarValue(analysis.forceBalance.netLongitudinalForceN), 'N'],
    ['Lift-to-weight ratio', scalarValue(analysis.forceBalance.liftToWeight), '1'],
    ['Thrust-to-weight ratio', scalarValue(analysis.forceBalance.thrustToWeight), '1'],
    ['Lift-to-drag ratio', scalarValue(analysis.forceBalance.liftToDrag), '1'],
    ['Centre of gravity x', scalarValue(analysis.mass.centreOfGravityM.x), 'm'],
    ['Centre of gravity y', scalarValue(analysis.mass.centreOfGravityM.y), 'm'],
    ['Centre of gravity z', scalarValue(analysis.mass.centreOfGravityM.z), 'm']
  ];

  return pairs
    .filter((entry): entry is [string, number, string] => entry[1] !== undefined)
    .map(([parameter, value, unit]) => ({ parameter, value, unit }));
}

function deduplicateDiagnostics(diagnostics: readonly Diagnostic[]): Diagnostic[] {
  const seen = new Set<string>();
  return diagnostics.filter((diagnostic) => {
    const key = `${diagnostic.code}|${diagnostic.title}|${diagnostic.primaryFinding}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function reportSimulation(result: FlightSimulationResult): ReportSimulation {
  return {
    runId: result.runId,
    status: result.status,
    finalState: result.finalState,
    durationSeconds: result.durationSeconds,
    timestepSeconds: result.timestepSeconds,
    sampleIntervalSeconds: result.sampleIntervalSeconds,
    controls: { ...result.controls },
    summary: { ...result.summary },
    telemetrySampleCount: result.telemetry.length,
    telemetry: result.telemetry.map((sample) => ({ ...sample })),
    events: result.events.map((event) => ({ ...event }))
  };
}

export function buildAnalysisReport(input: BuildAnalysisReportInput): AnalysisReport {
  const { configuration, catalogue, performance, compatibility, simulation } = input;

  const engineeringDiagnostics = buildEngineeringDiagnostics(
    configuration,
    catalogue,
    performance
  );
  const configurationDiagnostics = buildConfigurationDiagnostics(
    configuration,
    compatibility
  );
  const simulationDiagnostics = simulation ? simulation.diagnostics : [];
  const performanceDiagnostics = simulation
    ? buildPerformanceDiagnostics(simulation)
    : [];

  const diagnostics = sortDiagnostics(
    deduplicateDiagnostics([
      ...engineeringDiagnostics,
      ...configurationDiagnostics,
      ...simulationDiagnostics,
      ...performanceDiagnostics
    ])
  );

  const limitations = [
    'Engineering values are educational estimates from the Phase 04 model, not manufacturer data.'
  ];
  if (simulation) {
    limitations.push(...buildPerformanceAnalysis(simulation).limitations);
  }

  const report: AnalysisReport = {
    schemaVersion: ANALYSIS_REPORT_SCHEMA_VERSION,
    application: { ...ANALYSIS_APPLICATION },
    kind: 'analysis-report',
    modelVersion: ANALYSIS_MODEL_VERSION,
    ...(input.generatedAt ? { generatedAt: input.generatedAt } : {}),
    configuration: {
      id: configuration.id,
      name: configuration.name,
      revision: configuration.version,
      componentCount: configuration.components.length
    },
    condition: { ...performance.condition },
    models: {
      engineering: ENGINEERING_MODEL_VERSION,
      ...(simulation ? { flight: simulation.modelVersion } : {})
    },
    engineering: {
      status: performance.status,
      metrics: engineeringMetrics(performance),
      issueCount: performance.issues.length,
      assumptions: performance.assumptions.map(
        (entry) => `${entry.statement} ${entry.basis}`
      )
    },
    ...(simulation ? { simulation: reportSimulation(simulation) } : {}),
    ...(simulation
      ? { performance: buildPerformanceAnalysis(simulation) }
      : {}),
    diagnostics,
    limitations
  };

  return report;
}
