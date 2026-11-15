import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateAerodynamics,
  inducedDragFactor,
  liftCoefficientAt,
  liftForceN,
  type WingGeometry
} from '../src/engine/engineering/aerodynamics.ts';
import { standardAtmosphere } from '../src/engine/engineering/atmosphere.ts';

function close(actual: number, expected: number, tolerance = 1e-6): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected ${actual} to be within ${tolerance} of ${expected}`
  );
}

const WING: WingGeometry = {
  referenceAreaM2: 24.1,
  maxLiftCoefficient: 1.6,
  zeroLiftDragCoefficient: 0.021,
  aspectRatio: 7.2,
  oswaldEfficiency: 0.85,
  liftCurveSlopePerRad: 2 * Math.PI,
  zeroLiftAngleDeg: 0
};

test('ISA sea-level values match the standard atmosphere', () => {
  const result = standardAtmosphere(0);
  assert.equal(result.ok, true);
  if (!result.ok) {
    return;
  }

  close(result.state.temperatureK, 288.15, 1e-9);
  close(result.state.pressurePa, 101325, 1e-6);
  close(result.state.densityKgM3, 1.225, 1e-5);
  close(result.state.speedOfSoundMs, 340.294, 0.01);
});

test('ISA values at the tropopause match published values', () => {
  const result = standardAtmosphere(11000);
  assert.equal(result.ok, true);
  if (!result.ok) {
    return;
  }

  close(result.state.temperatureK, 216.65, 1e-9);
  close(result.state.pressurePa, 22632.06, 0.5);
  close(result.state.densityKgM3, 0.363918, 1e-4);
});

test('altitudes outside the troposphere are rejected, not extrapolated', () => {
  const below = standardAtmosphere(-1);
  assert.equal(below.ok, false);
  if (!below.ok) {
    assert.equal(below.issue.code, 'altitude-below-sea-level');
    assert.equal(below.issue.severity, 'error');
  }

  const above = standardAtmosphere(12000);
  assert.equal(above.ok, false);
  if (!above.ok) {
    assert.equal(above.issue.code, 'altitude-above-troposphere');
  }

  const notANumber = standardAtmosphere(Number.NaN);
  assert.equal(notANumber.ok, false);
  if (!notANumber.ok) {
    assert.equal(notANumber.issue.code, 'invalid-altitude');
  }
});

test('lift follows L = ½ρV²SC_L with a known fixture', () => {
  // 0.5 × 1.225 × 75² × 24.1 × 1.6
  const expected = 0.5 * 1.225 * 75 * 75 * 24.1 * 1.6;
  close(expected, 132851.25, 1e-6);
  close(liftForceN(1.225, 75, 24.1, 1.6), expected, 1e-9);
});

test('the lift curve is linear until it clamps at maximum lift', () => {
  const fourDegrees = liftCoefficientAt(WING, 4);
  close(fourDegrees.coefficient, (2 * Math.PI * 4 * Math.PI) / 180, 1e-12);
  assert.equal(fourDegrees.clamped, false);

  const stalling = liftCoefficientAt(WING, 30);
  assert.equal(stalling.coefficient, 1.6);
  assert.equal(stalling.clamped, true);

  const negative = liftCoefficientAt(WING, -30);
  assert.equal(negative.coefficient, -1.6);
  assert.equal(negative.clamped, true);
});

test('induced drag factor uses aspect ratio and Oswald efficiency', () => {
  close(inducedDragFactor(WING), 1 / (Math.PI * 7.2 * 0.85), 1e-12);
});

test('lift and drag at a known condition match hand calculations', () => {
  const result = evaluateAerodynamics({
    wing: WING,
    densityKgM3: 1.225,
    airspeedMs: 75,
    angleOfAttackDeg: 4
  });

  const dynamicPressure = 0.5 * 1.225 * 75 * 75;
  const liftCoefficient = (2 * Math.PI * 4 * Math.PI) / 180;
  const dragCoefficient =
    0.021 + (liftCoefficient * liftCoefficient) / (Math.PI * 7.2 * 0.85);

  assert.equal(result.dynamicPressurePa.status, 'available');
  assert.equal(result.liftCoefficient.status, 'available');
  assert.equal(result.liftN.status, 'available');
  assert.equal(result.dragN.status, 'available');

  if (
    result.dynamicPressurePa.status === 'available' &&
    result.liftCoefficient.status === 'available' &&
    result.liftN.status === 'available' &&
    result.dragCoefficient.status === 'available' &&
    result.dragN.status === 'available'
  ) {
    close(result.dynamicPressurePa.value, dynamicPressure, 1e-9);
    close(result.liftCoefficient.value, liftCoefficient, 1e-12);
    close(result.dragCoefficient.value, dragCoefficient, 1e-12);
    close(result.liftN.value, dynamicPressure * 24.1 * liftCoefficient, 1e-6);
    close(result.dragN.value, dynamicPressure * 24.1 * dragCoefficient, 1e-6);
  }

  assert.deepEqual(result.issues, []);
});

test('zero airspeed produces an available zero lift, not a missing value', () => {
  const result = evaluateAerodynamics({
    wing: WING,
    densityKgM3: 1.225,
    airspeedMs: 0,
    angleOfAttackDeg: 4
  });

  assert.equal(result.liftN.status, 'available');
  if (result.liftN.status === 'available') {
    assert.equal(result.liftN.value, 0);
  }
  assert.equal(result.dragN.status, 'available');
  if (result.dragN.status === 'available') {
    assert.equal(result.dragN.value, 0);
  }
});

test('invalid density or airspeed leaves forces unavailable with reasons', () => {
  const negativeDensity = evaluateAerodynamics({
    wing: WING,
    densityKgM3: -1,
    airspeedMs: 75,
    angleOfAttackDeg: 4
  });
  assert.equal(negativeDensity.liftN.status, 'unavailable');
  assert.ok(negativeDensity.issues.some((entry) => entry.code === 'invalid-air-density'));
  if (negativeDensity.liftN.status === 'unavailable') {
    assert.match(negativeDensity.liftN.reason, /Dynamic pressure/);
  }

  const negativeSpeed = evaluateAerodynamics({
    wing: WING,
    densityKgM3: 1.225,
    airspeedMs: -5,
    angleOfAttackDeg: 4
  });
  assert.equal(negativeSpeed.liftN.status, 'unavailable');
  assert.ok(negativeSpeed.issues.some((entry) => entry.code === 'invalid-airspeed'));
});

test('invalid wing geometry blocks lift and drag', () => {
  const result = evaluateAerodynamics({
    wing: { ...WING, referenceAreaM2: 0 },
    densityKgM3: 1.225,
    airspeedMs: 75,
    angleOfAttackDeg: 4
  });

  assert.equal(result.liftN.status, 'unavailable');
  assert.equal(result.dragN.status, 'unavailable');
  assert.ok(result.issues.some((entry) => entry.code === 'invalid-wing-geometry'));
});

test('post-stall clamping is reported as a warning', () => {
  const result = evaluateAerodynamics({
    wing: WING,
    densityKgM3: 1.225,
    airspeedMs: 75,
    angleOfAttackDeg: 30
  });

  assert.ok(result.issues.some((entry) => entry.code === 'lift-coefficient-clamped'));
  if (result.liftCoefficient.status === 'available') {
    assert.equal(result.liftCoefficient.value, 1.6);
  }
});

test('identical aerodynamic inputs produce identical outputs', () => {
  const input = {
    wing: WING,
    densityKgM3: 1.225,
    airspeedMs: 75,
    angleOfAttackDeg: 4
  };

  assert.deepEqual(evaluateAerodynamics(input), evaluateAerodynamics(input));
});
