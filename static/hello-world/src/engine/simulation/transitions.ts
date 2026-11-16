import {
  requiredLiftCoefficient,
  stallSpeedMs
} from './controls.ts';

/**
 * Pure transition predicates.
 *
 * The simulator uses these functions so the documented rules and the tested
 * rules are the same code. None of them mutate state or read a clock.
 */

export interface StallCheckInput {
  airspeedMs: number;
  weightN: number;
  densityKgM3: number;
  referenceAreaM2: number;
  maxLiftCoefficient: number;
}

export interface StallCheck {
  stalled: boolean;
  stallSpeedMs?: number;
  requiredLiftCoefficient: number;
  reason?: 'low-speed' | 'lift-limit' | 'unknown';
}

/** Stall entry: below 1.02 V_stall or above 98% of the wing's maximum lift. */
export function evaluateStall(input: StallCheckInput): StallCheck {
  const margin = stallSpeedMs(
    input.weightN,
    input.densityKgM3,
    input.referenceAreaM2,
    input.maxLiftCoefficient
  );
  const coefficient = requiredLiftCoefficient(
    input.weightN,
    input.densityKgM3,
    input.airspeedMs,
    input.referenceAreaM2
  );

  if (margin === undefined) {
    return {
      stalled: true,
      requiredLiftCoefficient: coefficient,
      reason: 'unknown'
    };
  }

  if (input.airspeedMs < margin * 1.02) {
    return {
      stalled: true,
      stallSpeedMs: margin,
      requiredLiftCoefficient: coefficient,
      reason: 'low-speed'
    };
  }

  if (coefficient > input.maxLiftCoefficient * 0.98) {
    return {
      stalled: true,
      stallSpeedMs: margin,
      requiredLiftCoefficient: coefficient,
      reason: 'lift-limit'
    };
  }

  return {
    stalled: false,
    stallSpeedMs: margin,
    requiredLiftCoefficient: coefficient
  };
}

export type LiftoffBlocker = 'speed' | 'lift' | 'climb' | 'runway' | 'ready';

export interface LiftoffInput {
  airspeedMs: number;
  rotationSpeedMs: number;
  liftN: number;
  weightN: number;
  specificExcessPowerMs: number;
  minClimbRateMs: number;
  groundDistanceM: number;
  runwayLengthM: number;
}

/**
 * Liftoff requires speed, lift, and climb capability. Lift crossing weight is
 * never sufficient on its own.
 */
export function liftoffAssessment(input: LiftoffInput): LiftoffBlocker {
  if (input.groundDistanceM > input.runwayLengthM) {
    return 'runway';
  }
  if (input.airspeedMs < input.rotationSpeedMs) {
    return 'speed';
  }
  if (input.liftN < input.weightN) {
    return 'lift';
  }
  if (input.specificExcessPowerMs < input.minClimbRateMs) {
    return 'climb';
  }
  return 'ready';
}

export function isHardLanding(
  sinkRateMs: number,
  maxSinkRateMs: number
): boolean {
  return Math.abs(sinkRateMs) > maxSinkRateMs;
}

/** Stall recovery requires 1.1 V_stall while still airborne. */
export function hasRecoveredFromStall(
  airspeedMs: number,
  stallSpeedMsValue: number | undefined,
  altitudeM: number
): boolean {
  if (stallSpeedMsValue === undefined) {
    return false;
  }
  return altitudeM > 0 && airspeedMs >= stallSpeedMsValue * 1.1;
}
