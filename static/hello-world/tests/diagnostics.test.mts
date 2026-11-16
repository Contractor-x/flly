import assert from 'node:assert/strict';
import test from 'node:test';
import type {
  AircraftConfiguration,
  CatalogueRecord,
  Diagnostic
} from '../src/types/aerospace.ts';
import { SEED_CATALOGUE, createInitialAircraft } from '../src/data/seedCatalogue.ts';
import { calculateAircraftPerformance } from '../src/engine/engineeringEngine.ts';
import { checkCompatibility } from '../src/domain/compatibility.ts';
import { runDeterministicSimulation } from '../src/engine/simulationEngine.ts';
import {
  ANALYSIS_REPORT_SCHEMA_VERSION,
  DIAGNOSTIC_REGISTRY,
  buildAnalysisReport,
  buildConfigurationDiagnostics,
  buildEngineeringDiagnostics,
  buildPerformanceDiagnostics,
  compareDiagnostics,
  isRegisteredDiagnosticCode,
  parseAnalysisReport,
  serializeAnalysisReport,
  sortDiagnostics,
  type AnalysisReport
} from '../src/engine/diagnosticsEngine.ts';

const NOW = '2026-01-01T00:00:00.000Z';

function baseline(): AircraftConfiguration {
  return structuredClone(createInitialAircraft(NOW));
}

function reportFor(
  configuration: AircraftConfiguration = baseline(),
  catalogue: readonly CatalogueRecord[] = SEED_CATALOGUE,
  condition?: Parameters<typeof calculateAircraftPerformance>[2],
  simulationOptions?: Parameters<typeof runDeterministicSimulation>[2]
): AnalysisReport {
  const performance = calculateAircraftPerformance(configuration, catalogue, condition);
  const compatibility = checkCompatibility(configuration, catalogue);
  const simulation =
    simulationOptions === undefined
      ? undefined
      : runDeterministicSimulation(configuration, catalogue, simulationOptions);

  return buildAnalysisReport({
    configuration,
    catalogue,
    performance,
    compatibility,
    simulation
  });
}

function codes(diagnostics: readonly Diagnostic[]): string[] {
  return diagnostics.map((diagnostic) => diagnostic.code);
}

test('the diagnostic registry is unique and every code is stable', () => {
  const seen = new Set<string>();

  DIAGNOSTIC_REGISTRY.forEach((definition) => {
    assert.match(definition.code, /^DIAG-[A-Z]+-\d{2}$/);
    assert.ok(!seen.has(definition.code), `duplicate code ${definition.code}`);
    seen.add(definition.code);
    assert.ok(definition.title.length > 0);
    assert.ok(definition.summary.length > 0);
  });

  assert.ok(isRegisteredDiagnosticCode('DIAG-LIFT-01'));
  assert.ok(!isRegisteredDiagnosticCode('DIAG-NOT-REAL'));
});

test('every diagnostic carries the full evidence contract', () => {
  const reports = [
    reportFor(),
    reportFor(baseline(), SEED_CATALOGUE, {
      airspeedMs: 30,
      altitudeM: 0,
      angleOfAttackDeg: 0,
      throttle: 0.6
    }),
    reportFor(baseline(), SEED_CATALOGUE, undefined, {
      maxTouchdownSinkRateMs: 3.6,
      runwayLengthM: 100
    })
  ];

  const diagnostics = reports.flatMap((report) => report.diagnostics);
  assert.ok(diagnostics.length > 0, 'expected the sample set to produce diagnostics');

  diagnostics.forEach((diagnostic) => {
    assert.ok(isRegisteredDiagnosticCode(diagnostic.code), `unregistered ${diagnostic.code}`);
    assert.ok(diagnostic.title.trim().length > 0);
    assert.ok(diagnostic.primaryFinding.trim().length > 0);
    assert.ok(diagnostic.explanation.trim().length > 0);
    assert.ok(diagnostic.evidence.length > 0, `${diagnostic.code} has no evidence`);
    assert.ok(diagnostic.assumptions.length > 0, `${diagnostic.code} has no assumptions`);
    assert.ok(
      diagnostic.investigationSuggestions.length > 0,
      `${diagnostic.code} has no suggestions`
    );

    diagnostic.evidence.forEach((entry) => {
      assert.ok(entry.parameter.length > 0);
      assert.ok(Number.isFinite(entry.value));
      assert.ok(entry.unit.length > 0);
    });
  });
});

test('identical analysis inputs produce identical diagnostics and reports', () => {
  const first = reportFor();
  const second = reportFor();

  assert.deepEqual(first.diagnostics, second.diagnostics);
  assert.equal(serializeAnalysisReport(first), serializeAnalysisReport(second));
});

test('diagnostics sort by severity, then code, deterministically', () => {
  const report = reportFor(baseline(), SEED_CATALOGUE, undefined, {
    maxTouchdownSinkRateMs: 3.6,
    runwayLengthM: 100
  });
  const sorted = sortDiagnostics(report.diagnostics);

  assert.deepEqual(report.diagnostics, sorted);
  assert.deepEqual([...report.diagnostics].sort(compareDiagnostics), report.diagnostics);
});

test('low thrust produces a thrust-below-drag error with evidence', () => {
  const configuration = baseline();
  const performance = calculateAircraftPerformance(configuration, SEED_CATALOGUE, {
    airspeedMs: 75,
    altitudeM: 0,
    angleOfAttackDeg: 4,
    throttle: 0.02
  });
  const diagnostics = buildEngineeringDiagnostics(
    configuration,
    SEED_CATALOGUE,
    performance
  );
  const thrust = diagnostics.find((entry) => entry.code === 'DIAG-THRUST-01');

  assert.ok(thrust);
  assert.equal(thrust.severity, 'error');
  assert.equal(thrust.category, 'performance');
  assert.equal(thrust.source, 'engineering');
  assert.ok(thrust.evidence.some((entry) => entry.parameter === 'Thrust'));
  assert.ok(codes(diagnostics).includes('DIAG-THRUST-02'));
});

test('insufficient lift produces a lift-below-weight error', () => {
  const configuration = baseline();
  const performance = calculateAircraftPerformance(configuration, SEED_CATALOGUE, {
    airspeedMs: 30,
    altitudeM: 0,
    angleOfAttackDeg: 0,
    throttle: 0.6
  });
  const diagnostics = buildEngineeringDiagnostics(
    configuration,
    SEED_CATALOGUE,
    performance
  );
  const lift = diagnostics.find((entry) => entry.code === 'DIAG-LIFT-01');

  assert.ok(lift);
  assert.equal(lift.severity, 'error');
  assert.ok(lift.rootCause);
  assert.ok(lift.evidence.some((entry) => entry.parameter === 'Lift'));
  assert.ok(lift.evidence.some((entry) => entry.parameter === 'Weight'));
  assert.ok(!codes(diagnostics).includes('DIAG-LIFT-02'), 'LIFT-02 must not duplicate LIFT-01');
});

test('a narrow lift margin produces a warning rather than an error', () => {
  const configuration = baseline();
  const performance = calculateAircraftPerformance(configuration, SEED_CATALOGUE, {
    airspeedMs: 35.5,
    altitudeM: 0,
    angleOfAttackDeg: 15,
    throttle: 0.6
  });
  const diagnostics = buildEngineeringDiagnostics(
    configuration,
    SEED_CATALOGUE,
    performance
  );
  const margin = diagnostics.find((entry) => entry.code === 'DIAG-LIFT-02');

  assert.ok(margin);
  assert.equal(margin.severity, 'warning');
  assert.ok(margin.evidence.some((entry) => entry.parameter === 'Required lift coefficient'));
  assert.ok(margin.evidence.some((entry) => entry.parameter === 'Maximum lift coefficient'));
});

test('a high zero-lift drag wing produces a lift-to-drag warning', () => {
  const catalogue = SEED_CATALOGUE.map((record) =>
    record.category === 'wings'
      ? {
          ...record,
          engineeringProperties: {
            ...record.engineeringProperties,
            zeroLiftDragCoefficient: 0.5
          }
        }
      : record
  );
  const configuration = baseline();
  const performance = calculateAircraftPerformance(configuration, catalogue);
  const diagnostics = buildEngineeringDiagnostics(configuration, catalogue, performance);
  const drag = diagnostics.find((entry) => entry.code === 'DIAG-DRAG-01');

  assert.ok(drag);
  assert.equal(drag.severity, 'warning');
  assert.ok(drag.evidence.some((entry) => entry.parameter === 'Lift-to-drag ratio'));
});

test('a concentration of mass produces a configuration warning', () => {
  const configuration = baseline();
  configuration.components[0].mass = { value: 5000, unit: 'kg' };
  const performance = calculateAircraftPerformance(configuration, SEED_CATALOGUE);
  const diagnostics = buildEngineeringDiagnostics(
    configuration,
    SEED_CATALOGUE,
    performance
  );
  const mass = diagnostics.find((entry) => entry.code === 'DIAG-MASS-01');

  assert.ok(mass);
  assert.equal(mass.severity, 'warning');
  assert.equal(mass.category, 'configuration');
  assert.ok(mass.evidence.some((entry) => entry.parameter === 'Mass fraction'));
});

test('compatibility errors and warnings become configuration diagnostics', () => {
  const configuration = baseline();
  const attached = configuration.components.find((component) => component.attachment);
  assert.ok(attached);

  if (attached.attachment) {
    attached.attachment.parentInstanceId = 'missing-parent';
  }

  const report = checkCompatibility(configuration, SEED_CATALOGUE);
  assert.ok(report.errors > 0, 'expected the orphan attachment to be an error');

  const diagnostics = buildConfigurationDiagnostics(configuration, report);
  assert.ok(diagnostics.length > 0);
  diagnostics.forEach((diagnostic) => {
    assert.equal(diagnostic.code, 'DIAG-CONFIG-01');
    assert.equal(diagnostic.severity, 'error');
    assert.equal(diagnostic.category, 'configuration');
    assert.equal(diagnostic.source, 'configuration');
  });
});

test('post-run performance warnings trace to telemetry and controls', () => {
  const configuration = baseline();
  const result = runDeterministicSimulation(configuration, SEED_CATALOGUE, {
    runwayLengthM: 80,
    maxTouchdownSinkRateMs: 3.6
  });
  const diagnostics = buildPerformanceDiagnostics(result);
  const codesFound = codes(diagnostics);

  assert.ok(codesFound.includes('DIAG-PERF-01'), 'expected a takeoff-distance warning');
  assert.ok(codesFound.includes('DIAG-PERF-02'), 'expected a touchdown-sink warning');

  const takeoff = diagnostics.find((entry) => entry.code === 'DIAG-PERF-01');
  assert.ok(takeoff);
  assert.equal(takeoff.source, 'analysis');
  assert.ok(takeoff.evidence.some((entry) => entry.parameter === 'Runway used'));

  const touchdown = diagnostics.find((entry) => entry.code === 'DIAG-PERF-02');
  assert.ok(touchdown);
  assert.ok(touchdown.evidence.some((entry) => entry.parameter === 'Sink-rate limit'));
});

test('the simulation result records the controls the analysis used', () => {
  const result = runDeterministicSimulation(baseline(), SEED_CATALOGUE);

  assert.ok(result.controls.runwayLengthM > 0);
  assert.ok(result.controls.targetClimbRateMs > 0);
  assert.ok(result.controls.maxTouchdownSinkRateMs > 0);
});

test('the report identifies the configuration and both model versions', () => {
  const report = reportFor(baseline(), SEED_CATALOGUE, undefined, {});

  assert.equal(report.schemaVersion, ANALYSIS_REPORT_SCHEMA_VERSION);
  assert.equal(report.application.name, 'FLLY Aerospace Platform');
  assert.equal(report.kind, 'analysis-report');
  assert.equal(report.modelVersion, 'flly-analysis-1');
  assert.equal(report.models.engineering, 'flly-engineering-1');
  assert.equal(report.models.flight, 'flly-flight-model-1');
  assert.ok(report.configuration.id.length > 0);
  assert.ok(report.configuration.componentCount > 0);
  assert.ok(report.condition.airspeedMs > 0);
  assert.equal(report.generatedAt, undefined);
});

test('a completed run also explains its performance and limitations', () => {
  const report = reportFor(baseline(), SEED_CATALOGUE, undefined, {});

  assert.ok(report.simulation);
  assert.ok(report.performance);
  assert.ok(report.performance.metrics.length > 0);
  assert.ok(report.performance.observations.length > 0);
  assert.ok(report.performance.limitations.length > 0);
  assert.ok(report.limitations.length > 0);
  assert.ok(
    report.diagnostics.every(
      (diagnostic) =>
        !/airworthiness (is )?(guaranteed|confirmed)/i.test(diagnostic.explanation)
    )
  );
});

test('report serialisation round-trips and rejects malformed reports', () => {
  const report = reportFor(baseline(), SEED_CATALOGUE, undefined, {});
  const text = serializeAnalysisReport(report);
  const parsed = parseAnalysisReport(text);

  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.deepEqual(parsed.report, report);
  }

  const wrongVersion = JSON.parse(text) as Record<string, unknown>;
  wrongVersion.schemaVersion = 2;
  const versionResult = parseAnalysisReport(JSON.stringify(wrongVersion));
  assert.equal(versionResult.ok, false);
  if (!versionResult.ok) {
    assert.ok(versionResult.errors.some((entry) => /schema version/i.test(entry)));
  }

  const emptyEvidence = JSON.parse(text) as {
    diagnostics: Array<Record<string, unknown>>;
  };
  if (emptyEvidence.diagnostics.length === 0) {
    emptyEvidence.diagnostics.push({
      code: 'DIAG-LIFT-01',
      severity: 'error',
      category: 'performance',
      source: 'engineering',
      title: 'Synthetic',
      primaryFinding: 'Synthetic finding',
      explanation: 'Synthetic explanation',
      contributingFactors: [],
      evidence: [],
      assumptions: ['Synthetic assumption'],
      investigationSuggestions: ['Synthetic suggestion']
    });
  } else {
    emptyEvidence.diagnostics[0] = {
      ...emptyEvidence.diagnostics[0],
      evidence: []
    };
  }
  const evidenceResult = parseAnalysisReport(JSON.stringify(emptyEvidence));
  assert.equal(evidenceResult.ok, false);

  const notJson = parseAnalysisReport('{');
  assert.equal(notJson.ok, false);
});
