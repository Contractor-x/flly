import type { WingGeometry } from '../engineering/aerodynamics.ts';

/**
 * Control and force helpers for the flight model.
 *
 * These functions are pure. They define the autothrottle, trim, and stall-speed
 * relationships documented in the Phase 05 model specification.
 */

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Specific excess power, P_s = (T − D)V/W, in m/s. */
export function specificExcessPowerMs(
  thrustN: number,
  dragN: number,
  weightN: number,
  airspeedMs: number
): number | undefined {
  if (!Number.isFinite(thrustN) || !Number.isFinite(dragN)) {
    return undefined;
  }
  if (!Number.isFinite(weightN) || weightN <= 0) {
    return undefined;
  }
  if (!Number.isFinite(airspeedMs) || airspeedMs < 0) {
    return undefined;
  }
  return ((thrustN - dragN) * airspeedMs) / weightN;
}

/** Stall speed from the wing loading and maximum lift coefficient. */
export function stallSpeedMs(
  weightN: number,
  densityKgM3: number,
  referenceAreaM2: number,
  maxLiftCoefficient: number
): number | undefined {
  const denominator = 0.5 * densityKgM3 * referenceAreaM2 * maxLiftCoefficient;
  if (
    !Number.isFinite(weightN) ||
    !Number.isFinite(densityKgM3) ||
    !Number.isFinite(referenceAreaM2) ||
    !Number.isFinite(maxLiftCoefficient) ||
    weightN <= 0 ||
    densityKgM3 <= 0 ||
    referenceAreaM2 <= 0 ||
    maxLiftCoefficient <= 0 ||
    denominator <= 0
  ) {
    return undefined;
  }
  return Math.sqrt(weightN / denominator);
}

/**
 * Lift coefficient required for level flight. Returns infinity when dynamic
 * pressure or wing area is zero, which lets the caller treat the condition as
 * an immediate stall rather than dividing by zero.
 */
export function requiredLiftCoefficient(
  weightN: number,
  densityKgM3: number,
  airspeedMs: number,
  referenceAreaM2: number
): number {
  const dynamicPressure = 0.5 * densityKgM3 * airspeedMs * airspeedMs;
  const denominator = dynamicPressure * referenceAreaM2;
  if (!Number.isFinite(denominator) || denominator <= 0 || !Number.isFinite(weightN)) {
    return Number.POSITIVE_INFINITY;
  }
  return weightN / denominator;
}

/** Inverts the linear lift curve to find the angle of attack for a lift coefficient. */
export function trimmedAngleOfAttackDeg(
  wing: WingGeometry,
  weightN: number,
  densityKgM3: number,
  airspeedMs: number
): number | undefined {
  if (
    !Number.isFinite(wing.liftCurveSlopePerRad) ||
    wing.liftCurveSlopePerRad <= 0 ||
    !Number.isFinite(wing.zeroLiftAngleDeg)
  ) {
    return undefined;
  }

  const coefficient = requiredLiftCoefficient(
    weightN,
    densityKgM3,
    airspeedMs,
    wing.referenceAreaM2
  );
  if (!Number.isFinite(coefficient)) {
    return undefined;
  }

  const angleRad = coefficient / wing.liftCurveSlopePerRad;
  return wing.zeroLiftAngleDeg + (angleRad * 180) / Math.PI;
}

export interface ThrottleSolution {
  /** Throttle clamped to [0, 1]. */
  throttle: number;
  /** Thrust the balance requires before clamping. */
  requiredThrustN: number;
  /** True when the required thrust is above the installed maximum. */
  aboveMaximum: boolean;
  /** True when the balance requires less than idle thrust. */
  belowMinimum: boolean;
}

/**
 * Solves T = D + W·v_z/V for the throttle, then clamps it. The sign of v_z
 * selects climb (positive) or descent (negative).
 */
export function throttleForVerticalSpeed(
  maxThrustN: number,
  dragN: number,
  weightN: number,
  airspeedMs: number,
  targetVerticalSpeedMs: number
): ThrottleSolution | undefined {
  if (
    !Number.isFinite(maxThrustN) ||
    maxThrustN <= 0 ||
    !Number.isFinite(dragN) ||
    !Number.isFinite(weightN) ||
    weightN < 0 ||
    !Number.isFinite(airspeedMs) ||
    airspeedMs <= 0 ||
    !Number.isFinite(targetVerticalSpeedMs)
  ) {
    return undefined;
  }

  const requiredThrustN = dragN + (weightN * targetVerticalSpeedMs) / airspeedMs;
  const rawThrottle = requiredThrustN / maxThrustN;

  return {
    throttle: clamp(rawThrottle, 0, 1),
    requiredThrustN,
    aboveMaximum: rawThrottle > 1,
    belowMinimum: rawThrottle < 0
  };
}

/** Flight-path angle from vertical speed, limited to ±30°. */
export function flightPathAngleRad(
  verticalSpeedMs: number,
  airspeedMs: number
): number {
  if (!Number.isFinite(airspeedMs) || airspeedMs <= 0) {
    return 0;
  }
  return Math.asin(clamp(verticalSpeedMs / airspeedMs, -0.5, 0.5));
}

/** Telemetry pitch attitude: flight-path angle plus angle of attack. */
export function pitchAttitudeDeg(
  flightPathAngle: number,
  angleOfAttackDeg: number
): number {
  return (flightPathAngle * 180) / Math.PI + angleOfAttackDeg;
}
