import type { Vec3 } from '../../types/aerospace.ts';
import { STANDARD_GRAVITY } from './constants.ts';
import {
  available,
  issue,
  unavailable,
  type EngineeringIssue,
  type ScalarResult
} from './result.ts';

/**
 * Mass, weight, and three-dimensional centre of gravity.
 *
 * W = m g
 * x_cg = Σ m_i x_i / Σ m_i   (and likewise for y and z)
 *
 * Zero total mass is a valid count but an undefined centre of gravity: the
 * result is reported as unavailable, never as a zero coordinate.
 */

export interface MassBody {
  id: string;
  massKg: number;
  positionM: Vec3;
}

export interface MassPropertiesEvaluation {
  totalMassKg: ScalarResult;
  weightN: ScalarResult;
  centreOfGravityM: {
    x: ScalarResult;
    y: ScalarResult;
    z: ScalarResult;
  };
  issues: EngineeringIssue[];
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isFiniteVec3(value: Vec3): boolean {
  return (
    isFiniteNumber(value?.x) && isFiniteNumber(value?.y) && isFiniteNumber(value?.z)
  );
}

export function evaluateMassProperties(
  bodies: readonly MassBody[]
): MassPropertiesEvaluation {
  const issues: EngineeringIssue[] = [];

  let massValid = true;
  let positionValid = true;
  let totalMassKg = 0;
  let momentX = 0;
  let momentY = 0;
  let momentZ = 0;

  bodies.forEach((body) => {
    if (!isFiniteNumber(body.massKg) || body.massKg < 0) {
      massValid = false;
      issues.push(
        issue(
          'invalid-component-mass',
          'error',
          `Component "${body.id}" has an invalid mass. Mass must be a finite, non-negative number of kilograms.`,
          body.id
        )
      );
      return;
    }

    if (body.massKg === 0) {
      issues.push(
        issue(
          'zero-mass-component',
          'warning',
          `Component "${body.id}" has zero mass. It contributes geometry but no weight.`,
          body.id
        )
      );
    }

    // Mass is counted even when a position is unusable: the missing geometry
    // blocks the centre of gravity, not the total mass.
    totalMassKg += body.massKg;

    if (!isFiniteVec3(body.positionM)) {
      positionValid = false;
      issues.push(
        issue(
          'invalid-component-position',
          'error',
          `Component "${body.id}" has a non-finite position. Centre of gravity cannot be calculated.`,
          body.id
        )
      );
      return;
    }

    momentX += body.massKg * body.positionM.x;
    momentY += body.massKg * body.positionM.y;
    momentZ += body.massKg * body.positionM.z;  });

  const totalMass = massValid
    ? available(totalMassKg, 'kg')
    : unavailable('kg', 'At least one component mass is invalid.');

  const weight = massValid
    ? available(totalMassKg * STANDARD_GRAVITY, 'N')
    : unavailable('N', 'Total mass is unavailable.');

  if (!massValid || !positionValid) {
    const reason = !massValid
      ? 'Component masses are invalid.'
      : 'At least one component position is invalid.';
    return {
      totalMassKg: totalMass,
      weightN: weight,
      centreOfGravityM: {
        x: unavailable('m', reason),
        y: unavailable('m', reason),
        z: unavailable('m', reason)
      },
      issues
    };
  }

  if (bodies.length === 0) {
    return {
      totalMassKg: available(0, 'kg'),
      weightN: available(0, 'N'),
      centreOfGravityM: {
        x: unavailable('m', 'No components are installed.'),
        y: unavailable('m', 'No components are installed.'),
        z: unavailable('m', 'No components are installed.')
      },
      issues
    };
  }

  if (totalMassKg === 0) {
    const reason = 'Total mass is zero, so the centre of gravity is undefined.';
    return {
      totalMassKg: available(0, 'kg'),
      weightN: available(0, 'N'),
      centreOfGravityM: {
        x: unavailable('m', reason),
        y: unavailable('m', reason),
        z: unavailable('m', reason)
      },
      issues
    };
  }

  return {
    totalMassKg: available(totalMassKg, 'kg'),
    weightN: available(totalMassKg * STANDARD_GRAVITY, 'N'),
    centreOfGravityM: {
      x: available(momentX / totalMassKg, 'm'),
      y: available(momentY / totalMassKg, 'm'),
      z: available(momentZ / totalMassKg, 'm')
    },
    issues
  };
}
