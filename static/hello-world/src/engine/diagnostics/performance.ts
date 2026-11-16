import type { Diagnostic } from '../../types/aerospace.ts';
import type { FlightSimulationResult } from '../simulation/types.ts';
import { createDiagnostic } from './create.ts';

/**
 * Post-run performance analysis.
 *
 * These rules read the recorded telemetry and the controls that produced it.
 * They never re-simulate and never change the run: they explain the margin the
 * run actually achieved.
 */

export interface PerformanceMetric {
  parameter: string;
  value: number;
  unit: string;
}

export const SIMULATION_LIMITATIONS: readonly string[] = [
  'Airborne airspeed is held constant; thrust and drag do not accelerate the aircraft in climb, cruise, or descent.',
  'Thrust is static and does not lapse with speed or altitude.',
  'No flare is modelled, so touchdown sink equals the steady descent rate.',
  'No wind, gusts, ground effect, rolling resistance, or fuel burn are modelled.',
  'This is an educational point-in-time model, not a six-degree-of-freedom simulator or an airworthiness tool.'
];

const CLIMB_TOLERANCE_MS = 0.5;

function maxVerticalSpeed(result: FlightSimulationResult): number | undefined {
  if (result.telemetry.length === 0) {
    return undefined;
  }
  return result.telemetry.reduce(
    (highest, sample) => Math.max(highest, sample.verticalVelocity.value),
    Number.NEGATIVE_INFINITY
  );
}

function minVerticalSpeed(result: FlightSimulationResult): number | undefined {
  if (result.telemetry.length === 0) {
    return undefined;
  }
  return result.telemetry.reduce(
    (lowest, sample) => Math.min(lowest, sample.verticalVelocity.value),
    Number.POSITIVE_INFINITY
  );
}

export function buildPerformanceMetrics(
  result: FlightSimulationResult
): PerformanceMetric[] {
  const metrics: PerformanceMetric[] = [
    { parameter: 'Duration', value: result.durationSeconds, unit: 's' },
    { parameter: 'Maximum altitude', value: result.summary.maxAltitudeM, unit: 'm' },
    { parameter: 'Maximum airspeed', value: result.summary.maxAirspeedMs, unit: 'm/s' },
    { parameter: 'Cruise time', value: result.summary.cruiseSeconds, unit: 's' },
    { parameter: 'Distance flown', value: result.summary.totalDistanceM, unit: 'm' },
    {
      parameter: 'Telemetry samples',
      value: result.telemetry.length,
      unit: '1'
    }
  ];

  const climbRate = maxVerticalSpeed(result);
  if (climbRate !== undefined && Number.isFinite(climbRate)) {
    metrics.push({ parameter: 'Maximum climb rate', value: climbRate, unit: 'm/s' });
  }

  const sinkRate = minVerticalSpeed(result);
  if (sinkRate !== undefined && Number.isFinite(sinkRate)) {
    metrics.push({ parameter: 'Maximum sink rate', value: Math.abs(sinkRate), unit: 'm/s' });
  }

  if (result.summary.takeoffDistanceM !== undefined) {
    metrics.push({
      parameter: 'Takeoff distance',
      value: result.summary.takeoffDistanceM,
      unit: 'm'
    });
    metrics.push({
      parameter: 'Runway used',
      value: result.summary.takeoffDistanceM / result.controls.runwayLengthM,
      unit: '1'
    });
  }

  if (result.summary.touchdownSinkRateMs !== undefined) {
    metrics.push({
      parameter: 'Touchdown sink',
      value: result.summary.touchdownSinkRateMs,
      unit: 'm/s'
    });
    metrics.push({
      parameter: 'Touchdown limit used',
      value: result.summary.touchdownSinkRateMs / result.controls.maxTouchdownSinkRateMs,
      unit: '1'
    });
  }

  return metrics;
}

export function buildPerformanceObservations(result: FlightSimulationResult): string[] {
  const observations: string[] = [
    `The run ended in the ${result.finalState} state after ${result.durationSeconds.toFixed(1)} s.`
  ];

  if (result.summary.takeoffDistanceM !== undefined) {
    const fraction = result.summary.takeoffDistanceM / result.controls.runwayLengthM;
    observations.push(
      `Takeoff used ${result.summary.takeoffDistanceM.toFixed(0)} m of the ${result.controls.runwayLengthM.toFixed(0)} m runway (${(fraction * 100).toFixed(0)}%).`
    );
  }

  const climbRate = maxVerticalSpeed(result);
  if (climbRate !== undefined && climbRate > 0) {
    observations.push(
      `Maximum climb rate was ${climbRate.toFixed(1)} m/s against a ${result.controls.targetClimbRateMs.toFixed(1)} m/s target.`
    );
  }

  if (result.summary.maxAltitudeM > 0) {
    observations.push(
      `The aircraft reached ${result.summary.maxAltitudeM.toFixed(0)} m and spent ${result.summary.cruiseSeconds.toFixed(1)} s in cruise.`
    );
  }

  if (result.summary.touchdownSinkRateMs !== undefined) {
    const fraction =
      result.summary.touchdownSinkRateMs / result.controls.maxTouchdownSinkRateMs;
    observations.push(
      `Touchdown sink was ${result.summary.touchdownSinkRateMs.toFixed(2)} m/s, ${(fraction * 100).toFixed(0)}% of the ${result.controls.maxTouchdownSinkRateMs.toFixed(1)} m/s limit.`
    );
  }

  return observations;
}

export function buildPerformanceDiagnostics(
  result: FlightSimulationResult
): Diagnostic[] {
  if (result.telemetry.length === 0 || result.status === 'aborted') {
    return [];
  }

  const diagnostics: Diagnostic[] = [];

  if (result.summary.takeoffDistanceM !== undefined) {
    const fraction = result.summary.takeoffDistanceM / result.controls.runwayLengthM;
    if (fraction > 0.7) {
      diagnostics.push(
        createDiagnostic({
          code: 'DIAG-PERF-01',
          severity: 'warning',
          primaryFinding: `Takeoff used ${result.summary.takeoffDistanceM.toFixed(0)} m of the ${result.controls.runwayLengthM.toFixed(0)} m runway (${(fraction * 100).toFixed(0)}%).`,
          rootCause: 'The takeoff roll is close to the available runway length.',
          contributingFactors: [
            `Rotation is scheduled at ${result.controls.rotationSpeedFactor.toFixed(2)} times the sea-level stall speed.`,
            'The ground roll has no rolling resistance or braking in this model.',
            'Mass and thrust are constant for the whole roll.'
          ],
          evidence: [
            {
              parameter: 'Takeoff distance',
              value: result.summary.takeoffDistanceM,
              unit: 'm'
            },
            {
              parameter: 'Runway length',
              value: result.controls.runwayLengthM,
              unit: 'm'
            },
            { parameter: 'Runway used', value: fraction, unit: '1' }
          ],
          explanation:
            'A takeoff that uses most of the runway leaves little margin for a slower acceleration, a heavier build, or a longer rotation delay. The 70% screen is illustrative, not a certification rule.',
          assumptions: result.assumptions,
          investigationSuggestions: [
            'Increase installed thrust or reduce mass',
            'Reduce the rotation speed factor within the model limits',
            'Use a longer runway for the comparison'
          ]
        })
      );
    }
  }

  if (result.summary.touchdownSinkRateMs !== undefined) {
    const fraction =
      result.summary.touchdownSinkRateMs / result.controls.maxTouchdownSinkRateMs;
    if (fraction > 0.8) {
      diagnostics.push(
        createDiagnostic({
          code: 'DIAG-PERF-02',
          severity: 'warning',
          primaryFinding: `Touchdown sink was ${result.summary.touchdownSinkRateMs.toFixed(2)} m/s, ${(fraction * 100).toFixed(0)}% of the ${result.controls.maxTouchdownSinkRateMs.toFixed(1)} m/s limit.`,
          rootCause: 'The descent profile leaves little sink-rate margin at touchdown.',
          contributingFactors: [
            `The target descent rate is ${result.controls.targetDescentRateMs.toFixed(1)} m/s.`,
            'There is no flare in this model.',
            'Touchdown sink is the steady descent rate when altitude reaches zero.'
          ],
          evidence: [
            {
              parameter: 'Touchdown sink',
              value: result.summary.touchdownSinkRateMs,
              unit: 'm/s'
            },
            {
              parameter: 'Sink-rate limit',
              value: result.controls.maxTouchdownSinkRateMs,
              unit: 'm/s'
            },
            { parameter: 'Limit used', value: fraction, unit: '1' }
          ],
          explanation:
            'Because the model has no flare, the sink-rate margin is set entirely by the descent controller. Adding a flare would change this result.',
          assumptions: result.assumptions,
          investigationSuggestions: [
            'Reduce the target descent rate',
            'Model a flare before touchdown',
            'Increase approach thrust within the model limits'
          ]
        })
      );
    }
  }

  const climbRate = maxVerticalSpeed(result);
  if (
    climbRate !== undefined &&
    climbRate > 0 &&
    climbRate < result.controls.targetClimbRateMs - CLIMB_TOLERANCE_MS
  ) {
    diagnostics.push(
      createDiagnostic({
        code: 'DIAG-PERF-03',
        severity: 'warning',
        primaryFinding: `Maximum climb rate was ${climbRate.toFixed(1)} m/s against a ${result.controls.targetClimbRateMs.toFixed(1)} m/s target.`,
        rootCause: 'Available excess power produced less climb than the target requested.',
        contributingFactors: [
          'The autothrottle clamps at the installed maximum thrust.',
          `The minimum climb rate is ${result.controls.minClimbRateMs.toFixed(1)} m/s.`,
          'Thrust is modelled without altitude or speed lapse.'
        ],
        evidence: [
          { parameter: 'Maximum climb rate', value: climbRate, unit: 'm/s' },
          {
            parameter: 'Target climb rate',
            value: result.controls.targetClimbRateMs,
            unit: 'm/s'
          },
          {
            parameter: 'Climb shortfall',
            value: result.controls.targetClimbRateMs - climbRate,
            unit: 'm/s'
          }
        ],
        explanation:
          'A climb shortfall is a performance observation, not a control failure. The comparison allows a short sampling tolerance for the fixed-step telemetry.',
        assumptions: result.assumptions,
        investigationSuggestions: [
          'Increase installed thrust or reduce drag',
          'Reduce mass',
          'Lower the target climb rate if the mission permits'
        ]
      })
    );
  }

  return diagnostics;
}

export function buildPerformanceAnalysis(result: FlightSimulationResult): {
  metrics: PerformanceMetric[];
  observations: string[];
  limitations: string[];
} {
  return {
    metrics: buildPerformanceMetrics(result),
    observations: buildPerformanceObservations(result),
    limitations: [...SIMULATION_LIMITATIONS]
  };
}
