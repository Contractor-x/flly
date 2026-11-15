import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluatePropulsion,
  type EngineInput
} from '../src/engine/engineering/propulsion.ts';

function close(actual: number, expected: number, tolerance = 1e-12): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected ${actual} to be within ${tolerance} of ${expected}`
  );
}

const TURBOFAN: EngineInput = {
  id: 'engine-1',
  maxThrustN: 45000,
  specificFuelConsumptionKgPerNs: 6.1e-5
};

test('thrust scales linearly with throttle', () => {
  const result = evaluatePropulsion([TURBOFAN], 0.6);

  assert.equal(result.thrustN.status, 'available');
  if (result.thrustN.status === 'available') {
    close(result.thrustN.value, 27000, 1e-9);
    assert.equal(result.thrustN.unit, 'N');
  }
  assert.deepEqual(result.issues, []);
});

test('full throttle returns the rated thrust unchanged', () => {
  const result = evaluatePropulsion([TURBOFAN], 1);

  if (result.thrustN.status === 'available') {
    assert.equal(result.thrustN.value, 45000);
  } else {
    assert.fail('thrust should be available at full throttle');
  }
});

test('two engines sum their rated thrust', () => {
  const second: EngineInput = {
    id: 'engine-2',
    maxThrustN: 45000,
    specificFuelConsumptionKgPerNs: 6.1e-5
  };

  const result = evaluatePropulsion([TURBOFAN, second], 0.6);

  if (result.thrustN.status === 'available') {
    close(result.thrustN.value, 54000, 1e-9);
  } else {
    assert.fail('thrust should be available for two engines');
  }
});

test('fuel flow follows ṁ = throttle · SFC · T_max', () => {
  const result = evaluatePropulsion([TURBOFAN], 0.6);

  assert.equal(result.fuelFlowKgS.status, 'available');
  if (result.fuelFlowKgS.status === 'available') {
    close(result.fuelFlowKgS.value, 0.6 * 6.1e-5 * 45000, 1e-15);
    assert.equal(result.fuelFlowKgS.unit, 'kg/s');
  }
});

test('zero throttle is a real zero, not an unavailable value', () => {
  const result = evaluatePropulsion([TURBOFAN], 0);

  assert.equal(result.thrustN.status, 'available');
  if (result.thrustN.status === 'available') {
    assert.equal(result.thrustN.value, 0);
  }
  assert.equal(result.fuelFlowKgS.status, 'available');
  if (result.fuelFlowKgS.status === 'available') {
    assert.equal(result.fuelFlowKgS.value, 0);
  }
  assert.deepEqual(result.issues, []);
});

test('throttle outside 0 to 1 is rejected', () => {
  [1.2, -0.1, Number.NaN, Number.POSITIVE_INFINITY].forEach((throttle) => {
    const result = evaluatePropulsion([TURBOFAN], throttle);
    assert.equal(result.thrustN.status, 'unavailable', `throttle ${throttle}`);
    assert.equal(result.fuelFlowKgS.status, 'unavailable');
    assert.ok(
      result.issues.some((entry) => entry.code === 'invalid-throttle'),
      `throttle ${throttle} should report invalid-throttle`
    );
  });
});

test('no installed engine makes thrust unavailable without inventing zero', () => {
  const result = evaluatePropulsion([], 0.6);

  assert.equal(result.thrustN.status, 'unavailable');
  if (result.thrustN.status === 'unavailable') {
    assert.match(result.thrustN.reason, /No engine/);
  }
  assert.equal(result.fuelFlowKgS.status, 'unavailable');
  assert.deepEqual(result.issues, []);
});

test('an engine without a thrust rating blocks thrust', () => {
  const result = evaluatePropulsion(
    [{ id: 'engine-unknown', specificFuelConsumptionKgPerNs: 6.1e-5 }],
    0.6
  );

  assert.equal(result.thrustN.status, 'unavailable');
  assert.equal(result.fuelFlowKgS.status, 'unavailable');

  const error = result.issues.find((entry) => entry.code === 'missing-thrust-rating');
  assert.ok(error);
  assert.equal(error?.severity, 'error');
  assert.equal(error?.field, 'engine-unknown');
});

test('one unusable engine blocks the whole thrust sum', () => {
  const result = evaluatePropulsion(
    [TURBOFAN, { id: 'engine-unknown', specificFuelConsumptionKgPerNs: 6.1e-5 }],
    0.6
  );

  assert.equal(result.thrustN.status, 'unavailable');
  assert.ok(result.issues.some((entry) => entry.code === 'missing-thrust-rating'));
});

test('missing specific fuel consumption keeps thrust but loses fuel flow', () => {
  const result = evaluatePropulsion([{ id: 'engine-1', maxThrustN: 45000 }], 0.6);

  assert.equal(result.thrustN.status, 'available');
  if (result.thrustN.status === 'available') {
    close(result.thrustN.value, 27000, 1e-9);
  }

  assert.equal(result.fuelFlowKgS.status, 'unavailable');
  const warning = result.issues.find(
    (entry) => entry.code === 'missing-specific-fuel-consumption'
  );
  assert.ok(warning);
  assert.equal(warning?.severity, 'warning');
});

test('a negative thrust rating is rejected as invalid', () => {
  const result = evaluatePropulsion(
    [{ id: 'engine-1', maxThrustN: -100, specificFuelConsumptionKgPerNs: 6.1e-5 }],
    0.6
  );

  assert.equal(result.thrustN.status, 'unavailable');
  assert.ok(result.issues.some((entry) => entry.code === 'missing-thrust-rating'));
});

test('identical propulsion inputs produce identical outputs', () => {
  const engines = [TURBOFAN];
  assert.deepEqual(evaluatePropulsion(engines, 0.6), evaluatePropulsion(engines, 0.6));
});

test('the engine list is not mutated', () => {
  const engines = [TURBOFAN];
  const snapshot = JSON.parse(JSON.stringify(engines));
  evaluatePropulsion(engines, 0.75);
  assert.deepEqual(engines, snapshot);
});
