import {
  available,
  issue,
  unavailable,
  type EngineeringIssue,
  type ScalarResult
} from './result.ts';

/**
 * Propulsion.
 *
 * T = throttle · Σ T_max,i
 * ṁ = throttle · Σ SFC_i · T_max,i
 *
 * Thrust is treated as static rated thrust, independent of speed and altitude.
 * That is an explicit Phase 04 assumption, not a validated engine deck.
 */

export interface EngineInput {
  id: string;
  /** Rated maximum thrust in newtons. Undefined when the record has none. */
  maxThrustN?: number;
  /** Thrust-specific fuel consumption in kg/(N·s). Undefined when unrecorded. */
  specificFuelConsumptionKgPerNs?: number;
}

export interface PropulsionEvaluation {
  thrustN: ScalarResult;
  fuelFlowKgS: ScalarResult;
  issues: EngineeringIssue[];
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function evaluatePropulsion(
  engines: readonly EngineInput[],
  throttle: number
): PropulsionEvaluation {
  const issues: EngineeringIssue[] = [];

  if (!isFiniteNumber(throttle) || throttle < 0 || throttle > 1) {
    issues.push(
      issue(
        'invalid-throttle',
        'error',
        'Throttle must be a finite fraction between 0 and 1.'
      )
    );

    return {
      thrustN: unavailable('N', 'Throttle is invalid.'),
      fuelFlowKgS: unavailable('kg/s', 'Throttle is invalid.'),
      issues
    };
  }

  if (engines.length === 0) {
    return {
      thrustN: unavailable('N', 'No engine is installed.'),
      fuelFlowKgS: unavailable('kg/s', 'No engine is installed.'),
      issues
    };
  }

  let thrustValid = true;
  let ratedThrustN = 0;

  engines.forEach((engine) => {
    if (!isFiniteNumber(engine.maxThrustN) || engine.maxThrustN < 0) {
      thrustValid = false;
      issues.push(
        issue(
          'missing-thrust-rating',
          'error',
          `Engine "${engine.id}" has no usable maximum thrust rating. Thrust cannot be calculated for this configuration.`,
          engine.id
        )
      );
      return;
    }

    ratedThrustN += engine.maxThrustN;
  });

  let fuelValid = true;
  let fuelFlowKgS = 0;

  engines.forEach((engine) => {
    if (!isFiniteNumber(engine.specificFuelConsumptionKgPerNs)) {
      fuelValid = false;
      issues.push(
        issue(
          'missing-specific-fuel-consumption',
          'warning',
          `Engine "${engine.id}" has no usable specific fuel consumption, so fuel flow is unavailable.`,
          engine.id
        )
      );
      return;
    }

    if (!isFiniteNumber(engine.maxThrustN) || engine.maxThrustN < 0) {
      return;
    }

    fuelFlowKgS +=
      throttle *
      engine.specificFuelConsumptionKgPerNs *
      engine.maxThrustN;
  });

  const thrustN = thrustValid
    ? available(throttle * ratedThrustN, 'N')
    : unavailable('N', 'At least one engine has no usable thrust rating.');

  const fuelFlow = fuelValid && thrustValid
    ? available(fuelFlowKgS, 'kg/s')
    : unavailable(
        'kg/s',
        thrustValid
          ? 'At least one engine has no usable specific fuel consumption.'
          : 'Thrust is unavailable.'
      );

  return { thrustN, fuelFlowKgS: fuelFlow, issues };
}
