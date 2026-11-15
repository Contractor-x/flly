import {
  available,
  issue,
  unavailable,
  type EngineeringIssue,
  type ScalarResult
} from './result.ts';

/**
 * Force balance.
 *
 * Net longitudinal force = T − D
 * Net vertical force     = L − W
 * Specific excess power  = (T − D) · V / W
 *
 * Any unavailable input makes the dependent result unavailable. The reason is
 * carried through so the UI can name the missing quantity.
 */

export interface ForceBalanceInput {
  liftN: ScalarResult;
  dragN: ScalarResult;
  weightN: ScalarResult;
  thrustN: ScalarResult;
  airspeedMs: number;
}

export interface ForceBalanceEvaluation {
  netLongitudinalForceN: ScalarResult;
  netVerticalForceN: ScalarResult;
  liftToWeight: ScalarResult;
  thrustToWeight: ScalarResult;
  liftToDrag: ScalarResult;
  specificExcessPowerWkg: ScalarResult;
  issues: EngineeringIssue[];
}

function unavailableDependency(
  unit: string,
  label: string,
  input: Extract<ScalarResult, { status: 'unavailable' }>
): ScalarResult {
  return unavailable(unit, `${label} requires ${input.reason}`);
}

function difference(
  minuend: ScalarResult,
  subtrahend: ScalarResult,
  unit: string,
  label: string
): ScalarResult {
  if (minuend.status === 'unavailable') {
    return unavailableDependency(unit, label, minuend);
  }

  if (subtrahend.status === 'unavailable') {
    return unavailableDependency(unit, label, subtrahend);
  }

  return available(minuend.value - subtrahend.value, unit);
}

function ratio(
  numerator: ScalarResult,
  denominator: ScalarResult,
  label: string,
  zeroReason: string
): ScalarResult {
  if (numerator.status === 'unavailable') {
    return unavailableDependency('1', label, numerator);
  }

  if (denominator.status === 'unavailable') {
    return unavailableDependency('1', label, denominator);
  }

  if (denominator.value === 0) {
    return unavailable('1', zeroReason);
  }

  return available(numerator.value / denominator.value, '1');
}

export function evaluateForceBalance(input: ForceBalanceInput): ForceBalanceEvaluation {
  const issues: EngineeringIssue[] = [];
  const { liftN, dragN, weightN, thrustN, airspeedMs } = input;

  const netLongitudinalForceN = difference(thrustN, dragN, 'N', 'Net longitudinal force');
  const netVerticalForceN = difference(liftN, weightN, 'N', 'Net vertical force');

  const liftToWeight = ratio(
    liftN,
    weightN,
    'Lift-to-weight ratio',
    'Total weight is zero, so lift-to-weight is undefined.'
  );

  const thrustToWeight = ratio(
    thrustN,
    weightN,
    'Thrust-to-weight ratio',
    'Total weight is zero, so thrust-to-weight is undefined.'
  );

  const liftToDrag = ratio(
    liftN,
    dragN,
    'Lift-to-drag ratio',
    'Drag is zero, so lift-to-drag is undefined.'
  );

  let specificExcessPowerWkg: ScalarResult;

  if (typeof airspeedMs !== 'number' || !Number.isFinite(airspeedMs) || airspeedMs < 0) {
    issues.push(
      issue(
        'invalid-airspeed',
        'error',
        'Airspeed must be a finite, non-negative value for specific excess power.'
      )
    );
    specificExcessPowerWkg = unavailable(
      'W/kg',
      'Specific excess power requires a valid airspeed.'
    );
  } else if (netLongitudinalForceN.status === 'unavailable') {
    specificExcessPowerWkg = unavailableDependency(
      'W/kg',
      'Specific excess power',
      netLongitudinalForceN
    );
  } else if (weightN.status === 'unavailable') {
    specificExcessPowerWkg = unavailableDependency(
      'W/kg',
      'Specific excess power',
      weightN
    );
  } else if (weightN.value === 0) {
    specificExcessPowerWkg = unavailable(
      'W/kg',
      'Total weight is zero, so specific excess power is undefined.'
    );
  } else {
    specificExcessPowerWkg = available(
      (netLongitudinalForceN.value * airspeedMs) / weightN.value,
      'W/kg'
    );
  }

  return {
    netLongitudinalForceN,
    netVerticalForceN,
    liftToWeight,
    thrustToWeight,
    liftToDrag,
    specificExcessPowerWkg,
    issues
  };
}
