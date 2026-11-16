import type {
  AircraftConfiguration,
  CatalogueRecord,
  Diagnostic,
  FlightState
} from '../../types/aerospace.ts';
import { analyseAircraft } from '../engineering/analysis.ts';
import { standardAtmosphere } from '../engineering/atmosphere.ts';
import { buildAircraftModel } from '../engineering/aircraftModel.ts';
import { evaluatePropulsion } from '../engineering/propulsion.ts';
import { scalarValue } from '../engineering/result.ts';
import { STANDARD_GRAVITY } from '../engineering/constants.ts';
import { resolveSimulationOptions } from './config.ts';
import {
  flightPathAngleRad,
  pitchAttitudeDeg,
  specificExcessPowerMs,
  stallSpeedMs,
  throttleForVerticalSpeed,
  trimmedAngleOfAttackDeg
} from './controls.ts';
import {
  evaluateStall,
  hasRecoveredFromStall,
  isHardLanding,
  liftoffAssessment
} from './transitions.ts';
import { createTelemetrySample, type TelemetryValues } from './telemetry.ts';
import {
  FLIGHT_MODEL_VERSION,
  type FlightSimulationResult,
  type SimulationEvent,
  type SimulationEventKind,
  type SimulationOptions,
  type SimulationSummary
} from './types.ts';

/**
 * Deterministic fixed-step point-mass flight simulation.
 *
 * The implementation follows docs/phases/PHASE_05_FLIGHT_SIMULATION.md. It uses
 * the Phase 04 engineering model for every force and never reads wall-clock
 * time, animation frames, React, or Three.js.
 */

/** Post-stall angle of attack: above the linear range, so the engine clamps at C_L,max. */
const STALL_ANGLE_OF_ATTACK_DEG = 18;

const FLIGHT_MODEL_ASSUMPTIONS = [
  'Point-mass longitudinal model with a quasi-steady airborne flight path.',
  'Airborne airspeed is held constant; only stall recovery and explicit scenario perturbations change it.',
  'Rated thrust is static and independent of speed and altitude.',
  'ISA atmosphere with no wind, no fuel burn, and constant mass.',
  'Dry, level runway with no rolling resistance or braking.',
  'Autothrottle and trim laws are control definitions, not validated aircraft systems.',
  'Fixed 0.1 s timestep with semi-implicit Euler integration.',
  'This is not a six-degree-of-freedom simulator and is not suitable for airworthiness or operational use.'
];

function uniqueStrings(values: readonly string[]): string[] {
  return [...new Set(values)];
}

const DIAGNOSTIC_ASSUMPTIONS = [
  'This finding is produced by flly-flight-model-1, a simplified point-mass model with a fixed 0.1 s timestep.',
  'It is not an airworthiness, certification, or operational determination.'
];

function makeDiagnostic(
  code: string,
  severity: Diagnostic['severity'],
  title: string,
  primaryFinding: string,
  contributingFactors: string[],
  evidence: Diagnostic['evidence'],
  explanation: string,
  investigationSuggestions: string[]
): Diagnostic {
  return {
    code,
    severity,
    category: 'simulation',
    source: 'simulation',
    title,
    primaryFinding,
    contributingFactors,
    evidence,
    explanation,
    assumptions: [...DIAGNOSTIC_ASSUMPTIONS],
    investigationSuggestions
  };
}

function initialFlightState(): FlightState {
  return 'idle';
}

function emptySummary(): SimulationSummary {
  return {
    maxAltitudeM: 0,
    maxAirspeedMs: 0,
    cruiseSeconds: 0,
    stallEvents: 0,
    totalDistanceM: 0
  };
}

function baseResult(
  configuration: AircraftConfiguration,
  options: SimulationOptions,
  assumptions: string[]
) {
  return {
    runId: `sim:${configuration.id}:r${configuration.version}:dt${Math.round(
      options.timestepSeconds * 1000
    )}`,
    modelVersion: FLIGHT_MODEL_VERSION,
    configurationId: configuration.id,
    configurationRevision: configuration.version,
    timestepSeconds: options.timestepSeconds,
    sampleIntervalSeconds: options.sampleIntervalSeconds,
    controls: {
      runwayLengthM: options.runwayLengthM,
      rotationSpeedFactor: options.rotationSpeedFactor,
      cruiseAltitudeM: options.cruiseAltitudeM,
      cruiseDurationSeconds: options.cruiseDurationSeconds,
      targetClimbRateMs: options.targetClimbRateMs,
      minClimbRateMs: options.minClimbRateMs,
      targetDescentRateMs: options.targetDescentRateMs,
      maxTouchdownSinkRateMs: options.maxTouchdownSinkRateMs
    },
    assumptions
  };
}

export function simulateFlight(
  configuration: AircraftConfiguration,
  catalogue: readonly CatalogueRecord[],
  overrides: Partial<SimulationOptions> = {}
): FlightSimulationResult {
  const options = resolveSimulationOptions(overrides);
  const model = buildAircraftModel(configuration, catalogue);
  const assumptions = uniqueStrings([
    ...model.assumptions.map((entry) => `${entry.statement} ${entry.basis}`),
    ...FLIGHT_MODEL_ASSUMPTIONS
  ]);
  const resultBase = baseResult(configuration, options, assumptions);

  const initialAnalysis = analyseAircraft(model, {
    airspeedMs: 0,
    altitudeM: 0,
    angleOfAttackDeg: 0,
    throttle: 0
  });
  const mass = scalarValue(initialAnalysis.mass.totalMassKg);
  const weight = scalarValue(initialAnalysis.mass.weightN);
  const initialLift = scalarValue(initialAnalysis.aerodynamics.liftN);
  const initialDrag = scalarValue(initialAnalysis.aerodynamics.dragN);
  const fullThrust = scalarValue(evaluatePropulsion(model.engines, 1).thrustN);
  const wing = model.wing;
  const seaLevel = standardAtmosphere(0);
  const stallAtSeaLevel =
    wing && weight !== undefined && seaLevel.ok
      ? stallSpeedMs(
          weight,
          seaLevel.state.densityKgM3,
          wing.referenceAreaM2,
          wing.maxLiftCoefficient
        )
      : undefined;

  const invalidReasons = uniqueStrings(
    initialAnalysis.issues
      .filter((entry) => entry.severity === 'error')
      .map((entry) => entry.message)
  );

  if (!wing) {
    invalidReasons.push(
      'No wing is installed, so lift and drag cannot be evaluated for a flight run.'
    );
  }
  if (mass === undefined || mass <= 0) {
    invalidReasons.push('Total mass is unavailable or zero, so no point-mass run can start.');
  }
  if (weight === undefined || weight <= 0) {
    invalidReasons.push('Weight is unavailable or zero, so no force balance can be evaluated.');
  }
  if (fullThrust === undefined || fullThrust <= 0) {
    invalidReasons.push(
      'Installed thrust is unavailable or zero, so the aircraft cannot accelerate or climb.'
    );
  }
  if (initialLift === undefined || initialDrag === undefined) {
    invalidReasons.push('Lift and drag are unavailable at the initial condition.');
  }
  if (stallAtSeaLevel === undefined) {
    invalidReasons.push(
      'A sea-level stall speed could not be derived from the wing and total mass.'
    );
  }

  if (
    invalidReasons.length > 0 ||
    !wing ||
    mass === undefined ||
    weight === undefined ||
    fullThrust === undefined ||
    stallAtSeaLevel === undefined
  ) {
    const reasons = uniqueStrings(invalidReasons);
    const failureEvent: SimulationEvent = {
      atSeconds: 0,
      kind: 'failure',
      code: 'DIAG-INPUT-01',
      message: 'The simulation was aborted before the first step.'
    };

    return {
      ...resultBase,
      status: 'aborted',
      durationSeconds: 0,
      finalState: 'idle',
      telemetry: [],
      events: [failureEvent],
      summary: emptySummary(),
      diagnostics: [
        makeDiagnostic(
          'DIAG-INPUT-01',
          'error',
          'Simulation input unavailable',
          'The run was not started because the engineering model cannot supply every force the flight model needs.',
          reasons,
          [],
          'Invalid configurations are rejected before integration. Missing values are never treated as zero.',
          [
            'Install a wing with a reference area and aerodynamic coefficients',
            'Install an engine with a published thrust rating',
            'Check that every component mass has an explicit mass unit'
          ]
        )
      ],
      assumptions
    };
  }

  const dt = options.timestepSeconds;
  const rotationSpeedMps = options.rotationSpeedFactor * stallAtSeaLevel;
  const maxSteps = Math.ceil(options.maxDurationSeconds / dt) + 1;
  const telemetry: FlightSimulationResult['telemetry'] = [];
  const events: SimulationEvent[] = [];
  const diagnostics: Diagnostic[] = [];
  const diagnosticCodes = new Set<string>();

  let time = 0;
  let airspeed = 0;
  let altitude = 0;
  let state: FlightState = initialFlightState();
  let groundDistance = 0;
  let totalDistance = 0;
  let cruiseElapsed = 0;
  let maxAltitude = 0;
  let maxAirspeed = 0;
  let takeoffDistance: number | undefined;
  let groundRollSeconds: number | undefined;
  let touchdownSinkRate: number | undefined;
  let stallEvents = 0;
  let perturbationApplied = false;
  let nextSampleTime = 0;
  let firstSample = true;

  let values: TelemetryValues = {
    timeSeconds: 0,
    airspeedMs: 0,
    altitudeM: 0,
    verticalSpeedMs: 0,
    angleOfAttackDeg: 0,
    pitchAttitudeDeg: 0,
    liftN: 0,
    dragN: 0,
    thrustN: 0,
    weightN: weight
  };

  const addDiagnostic = (diagnostic: Diagnostic): void => {
    if (diagnosticCodes.has(diagnostic.code)) {
      return;
    }
    diagnosticCodes.add(diagnostic.code);
    diagnostics.push(diagnostic);
  };

  const recordEvent = (
    kind: SimulationEventKind,
    code: string,
    message: string,
    from?: FlightState,
    to?: FlightState
  ): void => {
    if (events.length >= options.maxEvents) {
      return;
    }
    const event: SimulationEvent = { atSeconds: time, kind, code, message };
    if (from) {
      event.from = from;
    }
    if (to) {
      event.to = to;
    }
    events.push(event);
  };

  const setState = (to: FlightState, code: string, message: string): void => {
    const from = state;
    state = to;
    recordEvent('state-change', code, message, from, to);
  };

  const fail = (code: string, message: string, diagnostic: Diagnostic): void => {
    if (state === 'failed' || state === 'completed') {
      return;
    }
    setState('failed', code, message);
    addDiagnostic(diagnostic);
  };

  const analysisAt = (
    airspeedMs: number,
    altitudeM: number,
    angleOfAttackDeg: number,
    throttle: number
  ) =>
    analyseAircraft(model, {
      airspeedMs,
      altitudeM,
      angleOfAttackDeg,
      throttle
    });

  const forcesAt = (angleOfAttackDeg: number) => {
    const analysis = analysisAt(airspeed, altitude, angleOfAttackDeg, 0);
    return {
      liftN: scalarValue(analysis.aerodynamics.liftN),
      dragN: scalarValue(analysis.aerodynamics.dragN)
    };
  };

  // idle is the record's initial state; the first legal transition happens
  // before the first integration step.
  setState('preflight', 'FS-PREFLIGHT', 'Preflight checks complete; run accepted.');

  for (let step = 0; step < maxSteps; step += 1) {
    const stateBefore: FlightState = state;

    if (time > options.maxDurationSeconds + 1e-9) {
      fail(
        'DIAG-TIME-01',
        'The run reached the maximum simulated time.',
        makeDiagnostic(
          'DIAG-TIME-01',
          'error',
          'Time limit reached',
          'The simulation did not reach a terminal flight state within the bounded run time.',
          ['Maximum simulated time', 'Current flight state', 'Vertical speed'],
          [
            { parameter: 'Simulated time', value: time, unit: 's' },
            { parameter: 'Airspeed', value: airspeed, unit: 'm/s' },
            { parameter: 'Altitude', value: altitude, unit: 'm' }
          ],
          'The model is bounded so a run cannot continue indefinitely. Investigate climb or descent performance before extending the limit.',
          ['Check installed thrust and climb rate', 'Inspect the event log for a stalled or descending state']
        )
      );
    }

    const atmosphere = standardAtmosphere(altitude);
    if (!atmosphere.ok) {
      fail(
        'DIAG-ENV-01',
        atmosphere.issue.message,
        makeDiagnostic(
          'DIAG-ENV-01',
          'error',
          'Atmosphere unavailable',
          'The aircraft left the supported ISA range, so no further forces can be evaluated.',
          [atmosphere.issue.message],
          [{ parameter: 'Altitude', value: altitude, unit: 'm' }],
          'The Phase 04 atmosphere model covers the troposphere only. The run stops instead of extrapolating.',
          ['Reduce the cruise altitude', 'Extend the atmosphere model before flying higher']
        )
      );
      values = { ...values, timeSeconds: time, altitudeM: altitude, airspeedMs: airspeed };
      break;
    }

    const density = atmosphere.state.densityKgM3;

    if (
      !perturbationApplied &&
      options.airspeedPerturbation &&
      time >= options.airspeedPerturbation.atSeconds
    ) {
      perturbationApplied = true;
      const loss = options.airspeedPerturbation.lossMs;
      airspeed = Math.max(0, airspeed - loss);
      recordEvent(
        'warning',
        'FS-PERTURBATION',
        `Scenario airspeed loss of ${loss} m/s applied. This is a test input, not weather.`
      );
    }

    // Stall entry is checked before any airborne phase control is applied.
    if (state === 'climbing' || state === 'cruising' || state === 'descending') {
      const stall = evaluateStall({
        airspeedMs: airspeed,
        weightN: weight,
        densityKgM3: density,
        referenceAreaM2: wing.referenceAreaM2,
        maxLiftCoefficient: wing.maxLiftCoefficient
      });

      if (stall.stalled) {
        stallEvents += 1;
        setState(
          'stalled',
          'DIAG-STALL-01',
          `Stall entered (${stall.reason ?? 'unknown'}): airspeed ${airspeed.toFixed(
            1
          )} m/s, stall speed ${stall.stallSpeedMs?.toFixed(1) ?? 'unavailable'} m/s.`
        );
        recordEvent(
          'warning',
          'FS-STALL',
          'Lift margin exhausted; the model enters a stalled state with idle thrust.'
        );
        addDiagnostic(
          makeDiagnostic(
            'DIAG-STALL-01',
            'warning',
            'Stall entered',
            'The aircraft no longer has enough lift margin at the current airspeed and altitude.',
            ['Airspeed', 'Stall speed', 'Required lift coefficient', 'Maximum lift coefficient'],
            [
              { parameter: 'Airspeed', value: airspeed, unit: 'm/s' },
              {
                parameter: 'Stall speed',
                value: stall.stallSpeedMs ?? 0,
                unit: 'm/s'
              },
              {
                parameter: 'Required lift coefficient',
                value: Number.isFinite(stall.requiredLiftCoefficient)
                  ? stall.requiredLiftCoefficient
                  : 0,
                unit: '1'
              },
              {
                parameter: 'Maximum lift coefficient',
                value: wing.maxLiftCoefficient,
                unit: '1'
              }
            ],
            'Stall is a lift-limit state in this model, not a post-stall aerodynamic simulation. Recovery trades altitude for airspeed.',
            ['Increase airspeed', 'Reduce angle of attack', 'Increase wing area or maximum lift coefficient']
          )
        );
      }
    }

    if (state === 'idle') {
      setState('preflight', 'FS-PREFLIGHT', 'Preflight checks complete; run accepted.');
    }

    if (state === 'preflight') {
      const analysis = analysisAt(0, 0, 0, 0);
      const lift = scalarValue(analysis.aerodynamics.liftN);
      const drag = scalarValue(analysis.aerodynamics.dragN);
      const thrust = scalarValue(analysis.propulsion.thrustN);

      if (lift === undefined || drag === undefined || thrust === undefined) {
        fail(
          'DIAG-INPUT-01',
          'Preflight forces are unavailable.',
          makeDiagnostic(
            'DIAG-INPUT-01',
            'error',
            'Simulation input unavailable',
            'Preflight could not evaluate the forces at the initial condition.',
            analysis.issues.map((entry) => entry.message),
            [],
            'The run stops rather than substituting zero for a missing force.',
            ['Check the wing and engine records', 'Check component mass units']
          )
        );
      } else {
        values = {
          timeSeconds: time,
          airspeedMs: 0,
          altitudeM: 0,
          verticalSpeedMs: 0,
          angleOfAttackDeg: 0,
          pitchAttitudeDeg: 0,
          liftN: lift,
          dragN: drag,
          thrustN: thrust,
          weightN: weight
        };

        if (time >= options.preflightSeconds) {
          setState('accelerating', 'FS-ACCELERATE', 'Takeoff roll started at full throttle.');
        }
      }
    } else if (state === 'accelerating' || state === 'takeoff') {
      const rotationAngle =
        state === 'takeoff' ? options.rotationAngleOfAttackDeg : 0;
      const analysis = analysisAt(airspeed, 0, rotationAngle, 1);
      const lift = scalarValue(analysis.aerodynamics.liftN);
      const drag = scalarValue(analysis.aerodynamics.dragN);
      const thrust = scalarValue(analysis.propulsion.thrustN);

      if (lift === undefined || drag === undefined || thrust === undefined) {
        fail(
          'DIAG-INPUT-01',
          'Ground-roll forces are unavailable.',
          makeDiagnostic(
            'DIAG-INPUT-01',
            'error',
            'Simulation input unavailable',
            'The ground roll could not evaluate thrust, drag, or lift.',
            analysis.issues.map((entry) => entry.message),
            [],
            'The run stops rather than substituting zero for a missing force.',
            ['Check the wing and engine records', 'Check component mass units']
          )
        );
      } else {
        const acceleration = (thrust - drag) / mass;
        airspeed = Math.max(0, airspeed + acceleration * dt);
        groundDistance += airspeed * dt;
        totalDistance += airspeed * dt;

        values = {
          timeSeconds: time,
          airspeedMs: airspeed,
          altitudeM: 0,
          verticalSpeedMs: 0,
          angleOfAttackDeg: rotationAngle,
          pitchAttitudeDeg: 0,
          liftN: lift,
          dragN: drag,
          thrustN: thrust,
          weightN: weight
        };

        if (groundDistance > options.runwayLengthM) {
          fail(
            'DIAG-TAKEOFF-01',
            'The aircraft ran off the end of the runway.',
            makeDiagnostic(
              'DIAG-TAKEOFF-01',
              'error',
              'Runway length exceeded',
              'The aircraft did not reach a valid liftoff condition before the available runway was used.',
              ['Ground roll distance', 'Rotation speed', 'Thrust-to-weight ratio', 'Runway length'],
              [
                { parameter: 'Ground roll', value: groundDistance, unit: 'm' },
                { parameter: 'Runway length', value: options.runwayLengthM, unit: 'm' },
                { parameter: 'Airspeed', value: airspeed, unit: 'm/s' }
              ],
              'The takeoff roll is integrated from thrust minus drag with no rolling resistance. A longer runway or more thrust would be required.',
              ['Increase installed thrust', 'Reduce mass', 'Increase runway length', 'Reduce rotation speed']
            )
          );
        } else if (state === 'accelerating' && airspeed >= rotationSpeedMps) {
          setState(
            'takeoff',
            'FS-ROTATE',
            `Rotation speed reached at ${airspeed.toFixed(1)} m/s.`
          );
        } else if (state === 'takeoff' && airspeed >= rotationSpeedMps) {
          const check = analysisAt(airspeed, 0, rotationAngle, 1);
          const checkLift = scalarValue(check.aerodynamics.liftN);
          const checkDrag = scalarValue(check.aerodynamics.dragN);
          const checkThrust = scalarValue(check.propulsion.thrustN);

          if (
            checkLift === undefined ||
            checkDrag === undefined ||
            checkThrust === undefined
          ) {
            fail(
              'DIAG-INPUT-01',
              'Liftoff forces are unavailable.',
              makeDiagnostic(
                'DIAG-INPUT-01',
                'error',
                'Simulation input unavailable',
                'Liftoff could not evaluate the forces at rotation speed.',
                check.issues.map((entry) => entry.message),
                [],
                'The run stops rather than substituting zero for a missing force.',
                ['Check the wing and engine records', 'Check component mass units']
              )
            );
          } else {
            const excessPower =
              specificExcessPowerMs(checkThrust, checkDrag, weight, airspeed) ?? -1;
            const assessment = liftoffAssessment({
              airspeedMs: airspeed,
              rotationSpeedMs: rotationSpeedMps,
              liftN: checkLift,
              weightN: weight,
              specificExcessPowerMs: excessPower,
              minClimbRateMs: options.minClimbRateMs,
              groundDistanceM: groundDistance,
              runwayLengthM: options.runwayLengthM
            });

            if (assessment === 'climb') {
              fail(
                'DIAG-TAKEOFF-02',
                'Lift is available but climb capability is below the minimum.',
                makeDiagnostic(
                  'DIAG-TAKEOFF-02',
                  'error',
                  'Insufficient climb capability',
                  'The aircraft can generate lift at rotation speed but cannot sustain the minimum climb rate at full throttle.',
                  ['Lift', 'Weight', 'Specific excess power', 'Minimum climb rate'],
                  [
                    { parameter: 'Lift', value: checkLift, unit: 'N' },
                    { parameter: 'Weight', value: weight, unit: 'N' },
                    { parameter: 'Specific excess power', value: excessPower, unit: 'm/s' },
                    { parameter: 'Minimum climb rate', value: options.minClimbRateMs, unit: 'm/s' }
                  ],
                  'Lift crossing weight is not sufficient for takeoff. The model also requires positive climb capability.',
                  ['Increase thrust', 'Reduce drag', 'Reduce mass', 'Increase wing area']
                )
              );
            } else if (assessment === 'ready') {
              takeoffDistance = groundDistance;
              groundRollSeconds = time;
              values = {
                timeSeconds: time,
                airspeedMs: airspeed,
                altitudeM: 0,
                verticalSpeedMs: 0,
                angleOfAttackDeg: rotationAngle,
                pitchAttitudeDeg: 0,
                liftN: checkLift,
                dragN: checkDrag,
                thrustN: checkThrust,
                weightN: weight
              };
              setState(
                'climbing',
                'FS-LIFTOFF',
                `Liftoff at ${airspeed.toFixed(1)} m/s after ${groundDistance.toFixed(
                  0
                )} m of ground roll.`
              );
              recordEvent(
                'milestone',
                'FS-LIFTOFF',
                `Liftoff at ${airspeed.toFixed(1)} m/s.`
              );
            }
          }
        }
      }
    } else if (state === 'climbing') {
      const angleOfAttack = options.climbAngleOfAttackDeg;
      const forces = forcesAt(angleOfAttack);

      if (forces.liftN === undefined || forces.dragN === undefined) {
        fail(
          'DIAG-INPUT-01',
          'Climb forces are unavailable.',
          makeDiagnostic(
            'DIAG-INPUT-01',
            'error',
            'Simulation input unavailable',
            'The climb could not evaluate lift and drag.',
            [],
            [],
            'The run stops rather than substituting zero for a missing force.',
            ['Check the wing record']
          )
        );
      } else {
        const solution = throttleForVerticalSpeed(
          fullThrust,
          forces.dragN,
          weight,
          airspeed,
          options.targetClimbRateMs
        );

        if (!solution) {
          fail(
            'DIAG-INPUT-01',
            'Climb throttle could not be solved.',
            makeDiagnostic(
              'DIAG-INPUT-01',
              'error',
              'Simulation input unavailable',
              'The autothrottle could not solve a climb thrust requirement.',
              [],
              [],
              'The run stops rather than guessing a throttle setting.',
              ['Check the engine thrust rating']
            )
          );
        } else {
          const thrust = solution.throttle * fullThrust;
          const excessPower =
            specificExcessPowerMs(thrust, forces.dragN, weight, airspeed) ?? -1;
          const verticalSpeed = Math.min(options.targetClimbRateMs, excessPower);

          if (verticalSpeed < options.minClimbRateMs) {
            fail(
              'DIAG-CLIMB-01',
              'The aircraft cannot sustain the minimum climb rate.',
              makeDiagnostic(
                'DIAG-CLIMB-01',
                'error',
                'Climb cannot be sustained',
                'The specific excess power at full available throttle is below the minimum climb rate.',
                ['Specific excess power', 'Minimum climb rate', 'Drag', 'Weight'],
                [
                  { parameter: 'Specific excess power', value: excessPower, unit: 'm/s' },
                  { parameter: 'Minimum climb rate', value: options.minClimbRateMs, unit: 'm/s' },
                  { parameter: 'Throttle', value: solution.throttle, unit: '1' }
                ],
                'The model does not force a climb. If excess power is insufficient, the run fails instead of inventing altitude.',
                ['Increase thrust', 'Reduce drag', 'Reduce mass']
              )
            );
          } else {
            const flightPathAngle = flightPathAngleRad(verticalSpeed, airspeed);
            const actualVerticalSpeed = airspeed * Math.sin(flightPathAngle);

            altitude += actualVerticalSpeed * dt;
            totalDistance += airspeed * Math.cos(flightPathAngle) * dt;

            values = {
              timeSeconds: time,
              airspeedMs: airspeed,
              altitudeM: altitude,
              verticalSpeedMs: actualVerticalSpeed,
              angleOfAttackDeg: angleOfAttack,
              pitchAttitudeDeg: pitchAttitudeDeg(flightPathAngle, angleOfAttack),
              liftN: forces.liftN,
              dragN: forces.dragN,
              thrustN: thrust,
              weightN: weight
            };

            if (altitude >= options.cruiseAltitudeM) {
              altitude = options.cruiseAltitudeM;
              cruiseElapsed = 0;
              values = {
                ...values,
                altitudeM: altitude,
                verticalSpeedMs: 0,
                pitchAttitudeDeg: pitchAttitudeDeg(0, angleOfAttack)
              };
              setState('cruising', 'FS-CRUISE', 'Cruise altitude reached.');
              recordEvent('milestone', 'FS-CRUISE', 'Cruise altitude reached.');
            }
          }
        }
      }
    } else if (state === 'stalled') {
      const forces = forcesAt(STALL_ANGLE_OF_ATTACK_DEG);
      const stallSpeed = stallSpeedMs(
        weight,
        density,
        wing.referenceAreaM2,
        wing.maxLiftCoefficient
      );

      if (forces.liftN === undefined || forces.dragN === undefined) {
        fail(
          'DIAG-INPUT-01',
          'Stall forces are unavailable.',
          makeDiagnostic(
            'DIAG-INPUT-01',
            'error',
            'Simulation input unavailable',
            'The stalled state could not evaluate lift and drag.',
            [],
            [],
            'The run stops rather than substituting zero for a missing force.',
            ['Check the wing record']
          )
        );
      } else {
        const thrust = 0;
        const excessPower =
          specificExcessPowerMs(thrust, forces.dragN, weight, airspeed) ?? -airspeed;
        const flightPathAngle = flightPathAngleRad(excessPower, airspeed);
        const verticalSpeed = airspeed * Math.sin(flightPathAngle);

        altitude = Math.max(0, altitude + verticalSpeed * dt);
        totalDistance += airspeed * Math.cos(flightPathAngle) * dt;
        airspeed = Math.max(
          0.1,
          airspeed + -STANDARD_GRAVITY * Math.sin(flightPathAngle) * dt
        );

        values = {
          timeSeconds: time,
          airspeedMs: airspeed,
          altitudeM: altitude,
          verticalSpeedMs: verticalSpeed,
          angleOfAttackDeg: STALL_ANGLE_OF_ATTACK_DEG,
          pitchAttitudeDeg: pitchAttitudeDeg(flightPathAngle, STALL_ANGLE_OF_ATTACK_DEG),
          liftN: forces.liftN,
          dragN: forces.dragN,
          thrustN: thrust,
          weightN: weight
        };

        if (altitude <= 0) {
          fail(
            'DIAG-STALL-02',
            'The aircraft reached the ground while stalled.',
            makeDiagnostic(
              'DIAG-STALL-02',
              'error',
              'Unrecovered stall',
              'The aircraft lost altitude while stalled and reached the ground before recovering.',
              ['Airspeed', 'Stall speed', 'Altitude', 'Vertical speed'],
              [
                { parameter: 'Airspeed', value: airspeed, unit: 'm/s' },
                { parameter: 'Stall speed', value: stallSpeed ?? 0, unit: 'm/s' },
                { parameter: 'Vertical speed', value: verticalSpeed, unit: 'm/s' }
              ],
              'The Phase 05 stall recovery model trades altitude for airspeed. There was not enough altitude left to recover.',
              ['Increase altitude before a stall scenario', 'Reduce the airspeed perturbation', 'Improve the wing lift margin']
            )
          );
        } else if (hasRecoveredFromStall(airspeed, stallSpeed, altitude)) {
          setState(
            'descending',
            'FS-STALL-RECOVERED',
            `Stall recovered at ${airspeed.toFixed(1)} m/s.`
          );
          recordEvent('milestone', 'FS-STALL-RECOVERED', 'Airspeed recovered above 1.1 V_stall.');
        }
      }
    } else if (state === 'descending' || state === 'cruising') {
      if (state === 'cruising' && cruiseElapsed >= options.cruiseDurationSeconds) {
        setState('descending', 'FS-DESCENT', 'Cruise complete; descent started.');
        recordEvent('milestone', 'FS-DESCENT', 'Descent started from cruise altitude.');
      }

      if (state === 'cruising') {
        const angleOfAttack = trimmedAngleOfAttackDeg(wing, weight, density, airspeed);
        if (angleOfAttack === undefined) {
          fail(
            'DIAG-INPUT-01',
            'Cruise trim is unavailable.',
            makeDiagnostic(
              'DIAG-INPUT-01',
              'error',
              'Simulation input unavailable',
              'The model could not solve a level-flight angle of attack.',
              ['Wing lift-curve slope', 'Air density', 'Airspeed'],
              [],
              'The run stops rather than guessing a trim angle.',
              ['Check the wing aerodynamic coefficients']
            )
          );
        } else {
          const forces = forcesAt(angleOfAttack);
          if (forces.liftN === undefined || forces.dragN === undefined) {
            fail(
              'DIAG-INPUT-01',
              'Cruise forces are unavailable.',
              makeDiagnostic(
                'DIAG-INPUT-01',
                'error',
                'Simulation input unavailable',
                'Cruise could not evaluate lift and drag.',
                [],
                [],
                'The run stops rather than substituting zero for a missing force.',
                ['Check the wing record']
              )
            );
          } else {
            const solution = throttleForVerticalSpeed(
              fullThrust,
              forces.dragN,
              weight,
              airspeed,
              0
            );

            if (!solution) {
              fail(
                'DIAG-INPUT-01',
                'Cruise throttle could not be solved.',
                makeDiagnostic(
                  'DIAG-INPUT-01',
                  'error',
                  'Simulation input unavailable',
                  'The autothrottle could not solve a level-flight thrust requirement.',
                  [],
                  [],
                  'The run stops rather than guessing a throttle setting.',
                  ['Check the engine thrust rating']
                )
              );
            } else if (solution.aboveMaximum) {
              addDiagnostic(
                makeDiagnostic(
                  'DIAG-CRUISE-01',
                  'warning',
                  'Cruise altitude cannot be held',
                  'Level flight requires more thrust than the installed engines can produce; the model starts a descent.',
                  ['Drag', 'Installed thrust', 'Altitude', 'Airspeed'],
                  [
                    { parameter: 'Required thrust', value: solution.requiredThrustN, unit: 'N' },
                    { parameter: 'Installed thrust', value: fullThrust, unit: 'N' }
                  ],
                  'The autothrottle is clamped at full thrust and the aircraft descends instead of holding altitude.',
                  ['Increase installed thrust', 'Reduce drag', 'Reduce cruise altitude']
                )
              );
              recordEvent(
                'warning',
                'FS-CRUISE-UNSAT',
                'Cruise altitude cannot be held at full thrust; descending.'
              );
              setState('descending', 'FS-CRUISE-UNSAT', 'Cruise altitude is not sustainable.');
            } else {
              const thrust = solution.throttle * fullThrust;
              const verticalSpeed = 0;

              values = {
                timeSeconds: time,
                airspeedMs: airspeed,
                altitudeM: altitude,
                verticalSpeedMs: verticalSpeed,
                angleOfAttackDeg: angleOfAttack,
                pitchAttitudeDeg: pitchAttitudeDeg(0, angleOfAttack),
                liftN: forces.liftN,
                dragN: forces.dragN,
                thrustN: thrust,
                weightN: weight
              };

              cruiseElapsed += dt;
              maxAltitude = Math.max(maxAltitude, altitude);
              maxAirspeed = Math.max(maxAirspeed, airspeed);
            }
          }
        }
      }

      if (state === 'descending') {
        const angleOfAttack = trimmedAngleOfAttackDeg(wing, weight, density, airspeed);
        const forces =
          angleOfAttack === undefined ? undefined : forcesAt(angleOfAttack);

        if (angleOfAttack === undefined || forces === undefined) {
          fail(
            'DIAG-INPUT-01',
            'Descent trim is unavailable.',
            makeDiagnostic(
              'DIAG-INPUT-01',
              'error',
              'Simulation input unavailable',
              'The model could not solve a descent angle of attack.',
              ['Wing lift-curve slope', 'Air density', 'Airspeed'],
              [],
              'The run stops rather than guessing a trim angle.',
              ['Check the wing aerodynamic coefficients']
            )
          );
        } else if (forces.liftN === undefined || forces.dragN === undefined) {
          fail(
            'DIAG-INPUT-01',
            'Descent forces are unavailable.',
            makeDiagnostic(
              'DIAG-INPUT-01',
              'error',
              'Simulation input unavailable',
              'Descent could not evaluate lift and drag.',
              [],
              [],
              'The run stops rather than substituting zero for a missing force.',
              ['Check the wing record']
            )
          );
        } else {
          const solution = throttleForVerticalSpeed(
            fullThrust,
            forces.dragN,
            weight,
            airspeed,
            -options.targetDescentRateMs
          );

          if (!solution) {
            fail(
              'DIAG-INPUT-01',
              'Descent throttle could not be solved.',
              makeDiagnostic(
                'DIAG-INPUT-01',
                'error',
                'Simulation input unavailable',
                'The autothrottle could not solve a descent thrust requirement.',
                [],
                [],
                'The run stops rather than guessing a throttle setting.',
                ['Check the engine thrust rating']
              )
            );
          } else {
            const throttle = solution.throttle;
            const excessPower =
              specificExcessPowerMs(throttle * fullThrust, forces.dragN, weight, airspeed) ?? -1;
            const verticalSpeed =
              solution.belowMinimum || solution.aboveMaximum
                ? excessPower
                : -options.targetDescentRateMs;
            const flightPathAngle = flightPathAngleRad(verticalSpeed, airspeed);
            const actualVerticalSpeed = airspeed * Math.sin(flightPathAngle);

            altitude = Math.max(0, altitude + actualVerticalSpeed * dt);
            totalDistance += airspeed * Math.cos(flightPathAngle) * dt;

            values = {
              timeSeconds: time,
              airspeedMs: airspeed,
              altitudeM: altitude,
              verticalSpeedMs: actualVerticalSpeed,
              angleOfAttackDeg: angleOfAttack,
              pitchAttitudeDeg: pitchAttitudeDeg(flightPathAngle, angleOfAttack),
              liftN: forces.liftN,
              dragN: forces.dragN,
              thrustN: throttle * fullThrust,
              weightN: weight
            };

            if (altitude <= 0) {
              const sinkRate = Math.abs(actualVerticalSpeed);
              touchdownSinkRate = sinkRate;

              if (isHardLanding(sinkRate, options.maxTouchdownSinkRateMs)) {
                fail(
                  'DIAG-LANDING-01',
                  'Touchdown sink rate exceeded the limit.',
                  makeDiagnostic(
                    'DIAG-LANDING-01',
                    'error',
                    'Hard landing',
                    'The aircraft reached the ground with a sink rate above the model limit.',
                    ['Touchdown sink rate', 'Maximum allowed sink rate', 'Descent profile'],
                    [
                      { parameter: 'Touchdown sink', value: sinkRate, unit: 'm/s' },
                      {
                        parameter: 'Maximum sink',
                        value: options.maxTouchdownSinkRateMs,
                        unit: 'm/s'
                      }
                    ],
                    'The model has no flare. Touchdown sink is the steady descent rate at the moment altitude reaches zero.',
                    ['Reduce the target descent rate', 'Increase approach thrust', 'Model a flare before touchdown']
                  )
                );
              } else {
                setState(
                  'completed',
                  'FS-TOUCHDOWN',
                  `Touchdown at ${sinkRate.toFixed(2)} m/s sink.`
                );
                recordEvent(
                  'milestone',
                  'FS-TOUCHDOWN',
                  `Touchdown at ${sinkRate.toFixed(2)} m/s sink.`
                );
                addDiagnostic(
                  makeDiagnostic(
                    'DIAG-FLIGHT-00',
                    'info',
                    'Nominal flight completed',
                    'The aircraft completed the preflight, takeoff, climb, cruise, descent, and touchdown profile inside the model limits.',
                    ['Takeoff distance', 'Climb rate', 'Cruise duration', 'Touchdown sink rate'],
                    [
                      { parameter: 'Duration', value: time, unit: 's' },
                      {
                        parameter: 'Takeoff distance',
                        value: takeoffDistance ?? groundDistance,
                        unit: 'm'
                      },
                      { parameter: 'Maximum altitude', value: maxAltitude, unit: 'm' },
                      { parameter: 'Touchdown sink', value: sinkRate, unit: 'm/s' }
                    ],
                    'This is a simplified deterministic point-mass run, not a validated flight simulator.',
                    ['Compare takeoff and climb values with a higher-fidelity model before operational use']
                  )
                );
              }
            }
          }
        }
      }
    }

    if (time >= nextSampleTime - 1e-9 || firstSample || state !== stateBefore) {
      if (telemetry.length < options.maxTelemetrySamples) {
        telemetry.push(createTelemetrySample({ ...values, timeSeconds: time }, state));
        firstSample = false;
      }
      while (time >= nextSampleTime - 1e-9) {
        nextSampleTime += options.sampleIntervalSeconds;
      }
    }

    maxAltitude = Math.max(maxAltitude, altitude);
    maxAirspeed = Math.max(maxAirspeed, airspeed);

    if (state === 'completed' || state === 'failed') {
      break;
    }

    time += dt;
  }

  if (state !== 'completed' && state !== 'failed') {
    fail(
      'DIAG-TIME-01',
      'The simulation step limit was reached.',
      makeDiagnostic(
        'DIAG-TIME-01',
        'error',
        'Step limit reached',
        'The simulation reached its bounded step count before a terminal state.',
        ['Maximum steps', 'Current state'],
        [
          { parameter: 'Steps', value: maxSteps, unit: '1' },
          { parameter: 'Simulated time', value: time, unit: 's' }
        ],
        'Execution and memory are bounded by the step limit. The run stops rather than continuing indefinitely.',
        ['Inspect the event log', 'Check climb and descent rates']
      )
    );
  }

  const status = state === 'completed' ? 'completed' : 'failed';

  const summary: SimulationSummary = {
    maxAltitudeM: maxAltitude,
    maxAirspeedMs: maxAirspeed,
    cruiseSeconds: cruiseElapsed,
    stallEvents,
    totalDistanceM: totalDistance
  };
  if (takeoffDistance !== undefined) {
    summary.takeoffDistanceM = takeoffDistance;
  }
  if (groundRollSeconds !== undefined) {
    summary.groundRollSeconds = groundRollSeconds;
  }
  if (touchdownSinkRate !== undefined) {
    summary.touchdownSinkRateMs = touchdownSinkRate;
  }

  return {
    ...resultBase,
    status,
    durationSeconds: time,
    finalState: state,
    telemetry,
    events,
    summary,
    diagnostics,
    assumptions
  };
}
