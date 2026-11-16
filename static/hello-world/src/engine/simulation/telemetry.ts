import type { FlightState, TelemetrySample } from '../../types/aerospace.ts';

/**
 * Telemetry construction. Every numeric field becomes a quantity with an
 * explicit unit, so a sample cannot be interpreted without its unit.
 */

export interface TelemetryValues {
  timeSeconds: number;
  airspeedMs: number;
  altitudeM: number;
  verticalSpeedMs: number;
  angleOfAttackDeg: number;
  pitchAttitudeDeg: number;
  liftN: number;
  dragN: number;
  thrustN: number;
  weightN: number;
}

export function createTelemetrySample(
  values: TelemetryValues,
  state: FlightState
): TelemetrySample {
  return {
    time: { value: values.timeSeconds, unit: 's' },
    airspeed: { value: values.airspeedMs, unit: 'm/s' },
    altitude: { value: values.altitudeM, unit: 'm' },
    verticalVelocity: { value: values.verticalSpeedMs, unit: 'm/s' },
    angleOfAttack: { value: values.angleOfAttackDeg, unit: '°' },
    pitchAttitude: { value: values.pitchAttitudeDeg, unit: '°' },
    lift: { value: values.liftN, unit: 'N' },
    drag: { value: values.dragN, unit: 'N' },
    thrust: { value: values.thrustN, unit: 'N' },
    weight: { value: values.weightN, unit: 'N' },
    state
  };
}
