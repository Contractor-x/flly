import type {
  AircraftConfiguration,
  CatalogueRecord,
  Diagnostic,
  FlightState,
  TelemetrySample
} from '../types/aerospace.ts';
import { buildAircraftModel } from './engineering/aircraftModel.ts';
import { analyseAircraft } from './engineering/analysis.ts';
import { scalarValue } from './engineering/result.ts';

export interface SimulationRunResult {
  runId: string;
  status: 'completed' | 'failed' | 'aborted';
  durationSeconds: number;
  finalState: FlightState;
  telemetry: TelemetrySample[];
  diagnostics: Diagnostic[];
  assumptions: string[];
}

const THROTTLE = 0.6;

/**
 * Simplified deterministic point-mass run.
 *
 * Phase 04 supplies the engineering inputs; Phase 05 replaces this state
 * machine with a validated flight simulation. If the engineering layer cannot
 * produce a required force, the run stops and reports why rather than
 * substituting a zero.
 */
export function runDeterministicSimulation(
  configuration: AircraftConfiguration,
  catalogue: readonly CatalogueRecord[]
): SimulationRunResult {
  const runId = `sim-${Date.now()}`;
  const model = buildAircraftModel(configuration, catalogue);
  const dt = 0.5;
  const maxSteps = 120;

  let time = 0;
  let airspeed = 0;
  let altitude = 0;
  let state: FlightState = 'preflight';
  let failed = false;
  const telemetry: TelemetrySample[] = [];

  for (let step = 0; step < maxSteps; step += 1) {
    const angleOfAttackDeg = state === 'takeoff' || state === 'climbing' ? 6.0 : 3.0;
    const analysis = analyseAircraft(model, {
      airspeedMs: airspeed,
      altitudeM: altitude,
      angleOfAttackDeg,
      throttle: THROTTLE
    });

    const lift = scalarValue(analysis.aerodynamics.liftN);
    const drag = scalarValue(analysis.aerodynamics.dragN);
    const thrust = scalarValue(analysis.propulsion.thrustN);
    const weight = scalarValue(analysis.mass.weightN);
    const mass = scalarValue(analysis.mass.totalMassKg);
    const netForce = scalarValue(analysis.forceBalance.netLongitudinalForceN);

    if (
      lift === undefined ||
      drag === undefined ||
      thrust === undefined ||
      weight === undefined ||
      mass === undefined ||
      netForce === undefined ||
      mass <= 0
    ) {
      failed = true;
      state = 'failed';
      break;
    }

    if (state === 'preflight') {
      if (airspeed < 10) {
        state = 'accelerating';
      }
    } else if (state === 'accelerating') {
      airspeed += (netForce / mass) * dt;
      if (airspeed >= 45) {
        state = 'takeoff';
      }
    } else if (state === 'takeoff') {
      airspeed += (netForce / mass) * dt;
      if (lift > weight * 0.95 && airspeed > 55) {
        state = 'climbing';
      }
    } else if (state === 'climbing') {
      airspeed += 0.2 * dt;
      altitude += 3.5 * dt;
      if (altitude >= 500) {
        state = 'cruising';
      }
    } else if (state === 'cruising') {
      altitude = 500;
      airspeed = 85;
      if (time >= 40) {
        state = 'completed';
      }
    }

    telemetry.push({
      time: { value: time, unit: 's' },
      airspeed: { value: airspeed, unit: 'm/s' },
      altitude: { value: altitude, unit: 'm' },
      lift: { value: lift, unit: 'N' },
      drag: { value: drag, unit: 'N' },
      thrust: { value: thrust, unit: 'N' },
      weight: { value: weight, unit: 'N' },
      state
    });

    time += dt;

    if (state === 'completed') {
      break;
    }
  }

  const finalAnalysis = analyseAircraft(model, {
    airspeedMs: 75,
    altitudeM: 0,
    angleOfAttackDeg: 4,
    throttle: THROTTLE
  });

  const diagnostics: Diagnostic[] = [];
  const finalLift = scalarValue(finalAnalysis.aerodynamics.liftN);
  const finalWeight = scalarValue(finalAnalysis.mass.weightN);

  if (finalLift === undefined || finalWeight === undefined) {
    diagnostics.push({
      code: 'DIAG-INPUT-01',
      severity: 'error',
      title: 'Engineering inputs unavailable',
      primaryFinding:
        'The run could not evaluate lift or weight, so no force-based finding can be made.',
      contributingFactors: finalAnalysis.issues.map((entry) => entry.message),
      evidence: [],
      explanation:
        'Fix the reported configuration issues before interpreting this run. Missing values are not treated as zero.',
      investigationSuggestions: [
        'Install a wing with a reference area and aerodynamic coefficients',
        'Check that component masses have explicit units'
      ]
    });
  } else if (finalLift < finalWeight) {
    diagnostics.push({
      code: 'DIAG-LIFT-01',
      severity: 'warning',
      title: 'Marginal Lift-to-Weight Ratio',
      primaryFinding:
        'Aircraft generated lift is close to or below total aircraft weight at the nominal analysis condition.',
      contributingFactors: ['Wing surface area', 'Airfoil lift coefficient', 'Mass distribution'],
      evidence: [
        { parameter: 'Lift', value: finalLift, unit: 'N' },
        { parameter: 'Weight', value: finalWeight, unit: 'N' }
      ],
      explanation:
        'Ensure wing area and thrust are sufficient for the total aircraft mass at the stated condition.',
      investigationSuggestions: ['Increase wing span or chord', 'Select a higher thrust engine option']
    });
  } else {
    diagnostics.push({
      code: 'DIAG-PERF-00',
      severity: 'info',
      title: 'Nominal Aerodynamic Performance',
      primaryFinding:
        'The configuration produced positive lift margin at the nominal analysis condition.',
      contributingFactors: ['Balanced mass distribution', 'Adequate installed thrust'],
      evidence: [
        {
          parameter: 'Lift-to-Weight',
          value: finalLift / finalWeight,
          unit: 'ratio'
        }
      ],
      explanation: 'Flight mechanics parameters are within the simplified model thresholds.',
      investigationSuggestions: ['Proceed to a validated simulation in Phase 05']
    });
  }

  const assumptions = [
    ...model.assumptions.map((entry) => `${entry.statement} ${entry.basis}`),
    'Fixed-step point-mass integration with a simplified state machine'
  ];

  return {
    runId,
    status: failed ? 'failed' : 'completed',
    durationSeconds: time,
    finalState: state,
    telemetry,
    diagnostics,
    assumptions
  };
}
