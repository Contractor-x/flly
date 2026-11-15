import assert from 'node:assert/strict';
import test from 'node:test';
import { available, unavailable } from '../src/engine/engineering/result.ts';
import { evaluateForceBalance } from '../src/engine/engineering/forceBalance.ts';

function close(actual: number, expected: number, tolerance = 1e-12): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected ${actual} to be within ${tolerance} of ${expected}`
  );
}

function forces() {
  return {
    liftN: available(30000, 'N'),
    dragN: available(5000, 'N'),
    weightN: available(25000, 'N'),
    thrustN: available(8000, 'N'),
    airspeedMs: 75
  };
}

test('net forces are the differences of their components', () => {
  const result = evaluateForceBalance(forces());

  assert.equal(result.netLongitudinalForceN.status, 'available');
  assert.equal(result.netVerticalForceN.status, 'available');
  if (
    result.netLongitudinalForceN.status === 'available' &&
    result.netVerticalForceN.status === 'available'
  ) {
    assert.equal(result.netLongitudinalForceN.value, 3000);
    assert.equal(result.netVerticalForceN.value, 5000);
  }
  assert.deepEqual(result.issues, []);
});

test('ratios are dimensionless and match their definitions', () => {
  const result = evaluateForceBalance(forces());

  if (
    result.liftToWeight.status === 'available' &&
    result.thrustToWeight.status === 'available' &&
    result.liftToDrag.status === 'available'
  ) {
    close(result.liftToWeight.value, 30000 / 25000, 1e-12);
    close(result.thrustToWeight.value, 8000 / 25000, 1e-12);
    close(result.liftToDrag.value, 6, 1e-12);
    assert.equal(result.liftToWeight.unit, '1');
  } else {
    assert.fail('all ratios should be available');
  }
});

test('specific excess power is (T − D)·V/W', () => {
  const result = evaluateForceBalance(forces());

  assert.equal(result.specificExcessPowerWkg.status, 'available');
  if (result.specificExcessPowerWkg.status === 'available') {
    close(result.specificExcessPowerWkg.value, (3000 * 75) / 25000, 1e-12);
    assert.equal(result.specificExcessPowerWkg.unit, 'W/kg');
  }
});

test('zero weight makes weight ratios and specific excess power undefined', () => {
  const input = { ...forces(), weightN: available(0, 'N') };
  const result = evaluateForceBalance(input);

  assert.equal(result.liftToWeight.status, 'unavailable');
  assert.equal(result.thrustToWeight.status, 'unavailable');
  assert.equal(result.specificExcessPowerWkg.status, 'unavailable');

  if (result.liftToWeight.status === 'unavailable') {
    assert.match(result.liftToWeight.reason, /weight is zero/i);
  }

  // Lift and drag themselves are still meaningful.
  assert.equal(result.liftToDrag.status, 'available');
  assert.equal(result.netVerticalForceN.status, 'available');
  if (result.netVerticalForceN.status === 'available') {
    assert.equal(result.netVerticalForceN.value, 30000);
  }
});

test('zero drag makes lift-to-drag undefined without affecting other ratios', () => {
  const input = { ...forces(), dragN: available(0, 'N') };
  const result = evaluateForceBalance(input);

  assert.equal(result.liftToDrag.status, 'unavailable');
  if (result.liftToDrag.status === 'unavailable') {
    assert.match(result.liftToDrag.reason, /Drag is zero/);
  }
  assert.equal(result.liftToWeight.status, 'available');
  assert.equal(result.thrustToWeight.status, 'available');
  assert.equal(result.specificExcessPowerWkg.status, 'available');
});

test('an unavailable input propagates its reason to dependent results', () => {
  const input = { ...forces(), thrustN: unavailable('N', 'No engine is installed.') };
  const result = evaluateForceBalance(input);

  assert.equal(result.netLongitudinalForceN.status, 'unavailable');
  assert.equal(result.thrustToWeight.status, 'unavailable');
  assert.equal(result.specificExcessPowerWkg.status, 'unavailable');

  if (result.netLongitudinalForceN.status === 'unavailable') {
    assert.match(result.netLongitudinalForceN.reason, /No engine/);
  }
  if (result.specificExcessPowerWkg.status === 'unavailable') {
    assert.match(result.specificExcessPowerWkg.reason, /No engine/);
  }

  assert.equal(result.liftToWeight.status, 'available');
  assert.equal(result.liftToDrag.status, 'available');
});

test('an unavailable weight leaves vertical force and ratios unavailable', () => {
  const input = { ...forces(), weightN: unavailable('N', 'Component masses are invalid.') };
  const result = evaluateForceBalance(input);

  assert.equal(result.netVerticalForceN.status, 'unavailable');
  assert.equal(result.liftToWeight.status, 'unavailable');
  assert.equal(result.thrustToWeight.status, 'unavailable');
  assert.equal(result.specificExcessPowerWkg.status, 'unavailable');
  assert.equal(result.liftToDrag.status, 'available');
});

test('invalid airspeed only affects specific excess power', () => {
  const input = { ...forces(), airspeedMs: -1 };
  const result = evaluateForceBalance(input);

  assert.equal(result.specificExcessPowerWkg.status, 'unavailable');
  assert.ok(result.issues.some((entry) => entry.code === 'invalid-airspeed'));
  assert.equal(result.netLongitudinalForceN.status, 'available');
  assert.equal(result.netVerticalForceN.status, 'available');
});

test('identical inputs produce identical outputs', () => {
  const input = forces();
  assert.deepEqual(evaluateForceBalance(input), evaluateForceBalance(input));
});
