import assert from 'node:assert/strict';
import test from 'node:test';
import { STANDARD_GRAVITY } from '../src/engine/engineering/constants.ts';
import {
  evaluateMassProperties,
  type MassBody
} from '../src/engine/engineering/massProperties.ts';

function close(actual: number, expected: number, tolerance = 1e-9): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected ${actual} to be within ${tolerance} of ${expected}`
  );
}

const WING: MassBody = {
  id: 'wing',
  massKg: 1200,
  positionM: { x: 0.4, y: 0, z: 0.1 }
};

const FUSELAGE: MassBody = {
  id: 'fuselage',
  massKg: 1000,
  positionM: { x: 12, y: 0, z: 0 }
};

const ENGINE: MassBody = {
  id: 'engine',
  massKg: 500,
  positionM: { x: 8, y: -3.2, z: -0.4 }
};

test('total mass is the sum of component masses', () => {
  const result = evaluateMassProperties([WING, FUSELAGE, ENGINE]);

  assert.equal(result.totalMassKg.status, 'available');
  if (result.totalMassKg.status === 'available') {
    assert.equal(result.totalMassKg.value, 2700);
    assert.equal(result.totalMassKg.unit, 'kg');
  }
  assert.deepEqual(result.issues, []);
});

test('weight uses W = m g with standard gravity', () => {
  const result = evaluateMassProperties([WING, FUSELAGE, ENGINE]);

  assert.equal(result.weightN.status, 'available');
  if (result.weightN.status === 'available') {
    close(result.weightN.value, 2700 * STANDARD_GRAVITY, 1e-9);
    assert.equal(result.weightN.unit, 'N');
  }
});

test('three-dimensional centre of gravity matches hand calculation', () => {
  const bodies = [WING, FUSELAGE, ENGINE];
  const total = 1200 + 1000 + 500;
  const expectedX = (1200 * 0.4 + 1000 * 12 + 500 * 8) / total;
  const expectedY = (1200 * 0 + 1000 * 0 + 500 * -3.2) / total;
  const expectedZ = (1200 * 0.1 + 1000 * 0 + 500 * -0.4) / total;

  const result = evaluateMassProperties(bodies);

  assert.equal(result.centreOfGravityM.x.status, 'available');
  if (
    result.centreOfGravityM.x.status === 'available' &&
    result.centreOfGravityM.y.status === 'available' &&
    result.centreOfGravityM.z.status === 'available'
  ) {
    close(result.centreOfGravityM.x.value, expectedX, 1e-12);
    close(result.centreOfGravityM.y.value, expectedY, 1e-12);
    close(result.centreOfGravityM.z.value, expectedZ, 1e-12);
    assert.equal(result.centreOfGravityM.x.unit, 'm');
    assert.equal(result.centreOfGravityM.y.unit, 'm');
    assert.equal(result.centreOfGravityM.z.unit, 'm');
  }
});

test('a single component places the centre of gravity at its own position', () => {
  const result = evaluateMassProperties([FUSELAGE]);

  if (
    result.centreOfGravityM.x.status === 'available' &&
    result.centreOfGravityM.y.status === 'available' &&
    result.centreOfGravityM.z.status === 'available'
  ) {
    close(result.centreOfGravityM.x.value, 12, 1e-12);
    close(result.centreOfGravityM.y.value, 0, 1e-12);
    close(result.centreOfGravityM.z.value, 0, 1e-12);
  } else {
    assert.fail('centre of gravity should be available for a single body');
  }
});

test('an empty configuration reports a real zero mass and no centre of gravity', () => {
  const result = evaluateMassProperties([]);

  assert.equal(result.totalMassKg.status, 'available');
  if (result.totalMassKg.status === 'available') {
    assert.equal(result.totalMassKg.value, 0);
  }
  assert.equal(result.weightN.status, 'available');
  if (result.weightN.status === 'available') {
    assert.equal(result.weightN.value, 0);
  }

  assert.equal(result.centreOfGravityM.x.status, 'unavailable');
  if (result.centreOfGravityM.x.status === 'unavailable') {
    assert.match(result.centreOfGravityM.x.reason, /No components/);
  }
});

test('zero total mass leaves the centre of gravity undefined rather than zero', () => {
  const result = evaluateMassProperties([
    { id: 'placeholder-a', massKg: 0, positionM: { x: 1, y: 2, z: 3 } },
    { id: 'placeholder-b', massKg: 0, positionM: { x: 4, y: 5, z: 6 } }
  ]);

  assert.equal(result.totalMassKg.status, 'available');
  if (result.totalMassKg.status === 'available') {
    assert.equal(result.totalMassKg.value, 0);
  }
  assert.equal(result.weightN.status, 'available');
  if (result.weightN.status === 'available') {
    assert.equal(result.weightN.value, 0);
  }

  assert.equal(result.centreOfGravityM.x.status, 'unavailable');
  if (result.centreOfGravityM.x.status === 'unavailable') {
    assert.match(result.centreOfGravityM.x.reason, /zero/);
  }
  assert.equal(result.centreOfGravityM.y.status, 'unavailable');
  assert.equal(result.centreOfGravityM.z.status, 'unavailable');

  assert.ok(result.issues.some((entry) => entry.code === 'zero-mass-component'));
  assert.ok(
    result.issues
      .filter((entry) => entry.code === 'zero-mass-component')
      .every((entry) => entry.severity === 'warning')
  );
});

test('zero-mass components do not shift the centre of gravity', () => {
  const result = evaluateMassProperties([
    WING,
    { id: 'ballast-placeholder', massKg: 0, positionM: { x: -500, y: 0, z: 0 } }
  ]);

  if (
    result.centreOfGravityM.x.status === 'available' &&
    result.centreOfGravityM.y.status === 'available' &&
    result.centreOfGravityM.z.status === 'available'
  ) {
    close(result.centreOfGravityM.x.value, 0.4, 1e-12);
    close(result.centreOfGravityM.y.value, 0, 1e-12);
    close(result.centreOfGravityM.z.value, 0.1, 1e-12);
  } else {
    assert.fail('centre of gravity should remain available');
  }
});

test('negative mass is rejected as a structured error', () => {
  const result = evaluateMassProperties([
    WING,
    { id: 'bad-ballast', massKg: -50, positionM: { x: 0, y: 0, z: 0 } }
  ]);

  assert.equal(result.totalMassKg.status, 'unavailable');
  if (result.totalMassKg.status === 'unavailable') {
    assert.equal(result.totalMassKg.unit, 'kg');
  }
  assert.equal(result.weightN.status, 'unavailable');
  assert.equal(result.centreOfGravityM.x.status, 'unavailable');

  const error = result.issues.find((entry) => entry.code === 'invalid-component-mass');
  assert.ok(error);
  assert.equal(error?.severity, 'error');
  assert.equal(error?.field, 'bad-ballast');
});

test('non-finite mass is rejected instead of silently skipped', () => {
  const result = evaluateMassProperties([
    FUSELAGE,
    { id: 'unrecorded', massKg: Number.NaN, positionM: { x: 0, y: 0, z: 0 } }
  ]);

  assert.equal(result.totalMassKg.status, 'unavailable');
  assert.ok(result.issues.some((entry) => entry.code === 'invalid-component-mass'));
});

test('non-finite position blocks the centre of gravity but keeps mass valid', () => {
  const result = evaluateMassProperties([
    FUSELAGE,
    { id: 'broken-mount', massKg: 25, positionM: { x: Number.NaN, y: 0, z: 0 } }
  ]);

  assert.equal(result.totalMassKg.status, 'available');
  if (result.totalMassKg.status === 'available') {
    assert.equal(result.totalMassKg.value, 1025);
  }
  assert.equal(result.centreOfGravityM.x.status, 'unavailable');
  if (result.centreOfGravityM.x.status === 'unavailable') {
    assert.match(result.centreOfGravityM.x.reason, /position/);
  }
  assert.ok(result.issues.some((entry) => entry.code === 'invalid-component-position'));
});

test('the same bodies always produce the same mass properties', () => {
  const bodies = [WING, FUSELAGE, ENGINE];
  assert.deepEqual(evaluateMassProperties(bodies), evaluateMassProperties(bodies));
});

test('the input array is not mutated', () => {
  const bodies = [WING, FUSELAGE];
  const snapshot = JSON.parse(JSON.stringify(bodies));
  evaluateMassProperties(bodies);
  assert.deepEqual(bodies, snapshot);
});
