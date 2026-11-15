import {
  available,
  issue,
  unavailable,
  type EngineeringIssue,
  type ScalarResult
} from './result.ts';

/**
 * Wing aerodynamics.
 *
 * L = ½ ρ V² S C_L
 * D = ½ ρ V² S (C_D0 + C_L² / (π A e))
 *
 * The lift curve is linear up to the record's maximum lift coefficient. Beyond
 * that the coefficient is clamped and a warning is reported: the model does not
 * simulate post-stall behaviour.
 */

export interface WingGeometry {
  referenceAreaM2: number;
  maxLiftCoefficient: number;
  zeroLiftDragCoefficient: number;
  aspectRatio: number;
  oswaldEfficiency: number;
  liftCurveSlopePerRad: number;
  zeroLiftAngleDeg: number;
}

export interface AerodynamicInput {
  wing: WingGeometry;
  densityKgM3: number;
  airspeedMs: number;
  angleOfAttackDeg: number;
}

export interface AerodynamicEvaluation {
  dynamicPressurePa: ScalarResult;
  liftCoefficient: ScalarResult;
  liftN: ScalarResult;
  dragCoefficient: ScalarResult;
  dragN: ScalarResult;
  issues: EngineeringIssue[];
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export interface LiftCurvePoint {
  coefficient: number;
  clamped: boolean;
}

/** Linear lift curve, clamped at the record's maximum lift coefficient. */
export function liftCoefficientAt(wing: WingGeometry, angleOfAttackDeg: number): LiftCurvePoint {
  const angleRad = ((angleOfAttackDeg - wing.zeroLiftAngleDeg) * Math.PI) / 180;
  const raw = wing.liftCurveSlopePerRad * angleRad;
  const limit = wing.maxLiftCoefficient;
  const coefficient = Math.min(limit, Math.max(-limit, raw));
  return { coefficient, clamped: Math.abs(raw) > limit };
}

/** Induced-drag factor k in C_D = C_D0 + k C_L². */
export function inducedDragFactor(wing: WingGeometry): number {
  return 1 / (Math.PI * wing.aspectRatio * wing.oswaldEfficiency);
}

export function liftForceN(
  densityKgM3: number,
  airspeedMs: number,
  referenceAreaM2: number,
  liftCoefficient: number
): number {
  return 0.5 * densityKgM3 * airspeedMs * airspeedMs * referenceAreaM2 * liftCoefficient;
}

export function evaluateAerodynamics(input: AerodynamicInput): AerodynamicEvaluation {
  const issues: EngineeringIssue[] = [];
  const { wing, densityKgM3, airspeedMs, angleOfAttackDeg } = input;

  const geometryValid =
    isFiniteNumber(wing.referenceAreaM2) &&
    wing.referenceAreaM2 > 0 &&
    isFiniteNumber(wing.maxLiftCoefficient) &&
    wing.maxLiftCoefficient > 0 &&
    isFiniteNumber(wing.zeroLiftDragCoefficient) &&
    wing.zeroLiftDragCoefficient >= 0 &&
    isFiniteNumber(wing.aspectRatio) &&
    wing.aspectRatio > 0 &&
    isFiniteNumber(wing.oswaldEfficiency) &&
    wing.oswaldEfficiency > 0 &&
    wing.oswaldEfficiency <= 1 &&
    isFiniteNumber(wing.liftCurveSlopePerRad) &&
    wing.liftCurveSlopePerRad > 0 &&
    isFiniteNumber(wing.zeroLiftAngleDeg);

  if (!geometryValid) {
    issues.push(
      issue(
        'invalid-wing-geometry',
        'error',
        'Wing geometry and coefficients must be finite, with positive area, aspect ratio, lift slope, and maximum lift coefficient, and an Oswald efficiency between 0 and 1.'
      )
    );
  }

  if (!isFiniteNumber(angleOfAttackDeg)) {
    issues.push(
      issue('invalid-angle-of-attack', 'error', 'Angle of attack must be a finite number of degrees.')
    );
  }

  const densityValid = isFiniteNumber(densityKgM3) && densityKgM3 > 0;
  if (!densityValid) {
    issues.push(
      issue('invalid-air-density', 'error', 'Air density must be a finite, positive value in kg/m³.')
    );
  }

  const airspeedValid = isFiniteNumber(airspeedMs) && airspeedMs >= 0;
  if (!airspeedValid) {
    issues.push(
      issue('invalid-airspeed', 'error', 'Airspeed must be a finite, non-negative value in m/s.')
    );
  }

  if (!geometryValid || !isFiniteNumber(angleOfAttackDeg)) {
    return {
      dynamicPressurePa: densityValid && airspeedValid
        ? available(0.5 * densityKgM3 * airspeedMs * airspeedMs, 'Pa')
        : unavailable(
            'Pa',
            densityValid
              ? 'Airspeed is unavailable or invalid.'
              : 'Air density is unavailable or invalid.'
          ),
      liftCoefficient: unavailable('1', 'Wing geometry or angle of attack is invalid.'),
      liftN: unavailable('N', 'Lift coefficient is unavailable.'),
      dragCoefficient: unavailable('1', 'Lift coefficient is unavailable.'),
      dragN: unavailable('N', 'Drag coefficient is unavailable.'),
      issues
    };
  }

  const curve = liftCoefficientAt(wing, angleOfAttackDeg);
  if (curve.clamped) {
    issues.push(
      issue(
        'lift-coefficient-clamped',
        'warning',
        `Lift coefficient was clamped to ±${wing.maxLiftCoefficient}. The model does not represent post-stall behaviour, so this result is outside the calibrated range.`
      )
    );
  }

  const induced = inducedDragFactor(wing);
  const dragCoefficient =
    wing.zeroLiftDragCoefficient + induced * curve.coefficient * curve.coefficient;

  const dynamicPressurePa = densityValid && airspeedValid
    ? available(0.5 * densityKgM3 * airspeedMs * airspeedMs, 'Pa')
    : unavailable(
        'Pa',
        densityValid
          ? 'Airspeed is unavailable or invalid.'
          : 'Air density is unavailable or invalid.'
      );

  const liftN =
    dynamicPressurePa.status === 'available'
      ? available(
          dynamicPressurePa.value * wing.referenceAreaM2 * curve.coefficient,
          'N'
        )
      : unavailable('N', 'Dynamic pressure is unavailable.');

  const dragN =
    dynamicPressurePa.status === 'available'
      ? available(dynamicPressurePa.value * wing.referenceAreaM2 * dragCoefficient, 'N')
      : unavailable('N', 'Dynamic pressure is unavailable.');

  return {
    dynamicPressurePa,
    liftCoefficient: available(curve.coefficient, '1'),
    liftN,
    dragCoefficient: available(dragCoefficient, '1'),
    dragN,
    issues
  };
}
