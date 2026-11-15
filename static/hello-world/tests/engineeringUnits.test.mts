import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canonicalUnit,
  convertValue,
  findUnit,
  hasDimension,
  normalizeUnit,
  toCanonical
} from '../src/engine/engineering/units.ts';

function close(actual: number, expected: number, tolerance = 1e-9): void {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected ${actual} to be within ${tolerance} of ${expected}`
  );
}

function expectError(result: ReturnType<typeof convertValue>, code: string): void {
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.code, code);
  }
}

test('unit spelling is normalised without changing meaning', () => {
  assert.equal(normalizeUnit(' m² '), 'm2');
  assert.equal(normalizeUnit('m^2'), 'm2');
  assert.equal(normalizeUnit('KG'), 'kg');
  assert.equal(normalizeUnit('kN·s'), 'kns');
});

test('length conversions use exact definitions', () => {
  const foot = convertValue(1, 'ft', 'm');
  assert.equal(foot.ok, true);
  if (foot.ok) {
    close(foot.value, 0.3048, 1e-12);
  }

  const inch = convertValue(12, 'in', 'm');
  assert.equal(inch.ok, true);
  if (inch.ok) {
    close(inch.value, 0.3048, 1e-12);
  }

  const nauticalMile = convertValue(1, 'nmi', 'm');
  assert.equal(nauticalMile.ok, true);
  if (nauticalMile.ok) {
    assert.equal(nauticalMile.value, 1852);
  }
});

test('mass conversions use exact definitions', () => {
  const pound = convertValue(1, 'lb', 'kg');
  assert.equal(pound.ok, true);
  if (pound.ok) {
    close(pound.value, 0.45359237, 1e-12);
  }

  const tonne = convertValue(2.5, 't', 'kg');
  assert.equal(tonne.ok, true);
  if (tonne.ok) {
    assert.equal(tonne.value, 2500);
  }

  const gram = convertValue(500, 'g', 'kg');
  assert.equal(gram.ok, true);
  if (gram.ok) {
    close(gram.value, 0.5, 1e-12);
  }
});

test('force, area, speed, and power conversions are dimensionally correct', () => {
  const poundForce = convertValue(1, 'lbf', 'N');
  assert.equal(poundForce.ok, true);
  if (poundForce.ok) {
    close(poundForce.value, 4.4482216152605, 1e-12);
  }

  const squareFoot = convertValue(1, 'ft²', 'm²');
  assert.equal(squareFoot.ok, true);
  if (squareFoot.ok) {
    close(squareFoot.value, 0.09290304, 1e-12);
  }

  const knot = convertValue(1, 'kt', 'm/s');
  assert.equal(knot.ok, true);
  if (knot.ok) {
    close(knot.value, 0.5144444444444445, 1e-12);
  }

  const horsepower = convertValue(1, 'hp', 'W');
  assert.equal(horsepower.ok, true);
  if (horsepower.ok) {
    close(horsepower.value, 745.6998715822702, 1e-9);
  }
});

test('temperature conversions honour offsets', () => {
  const celsius = convertValue(0, '°C', 'K');
  assert.equal(celsius.ok, true);
  if (celsius.ok) {
    close(celsius.value, 273.15, 1e-9);
  }

  const fahrenheit = convertValue(32, '°F', 'K');
  assert.equal(fahrenheit.ok, true);
  if (fahrenheit.ok) {
    close(fahrenheit.value, 273.15, 1e-9);
  }

  const backToFahrenheit = convertValue(273.15, 'K', '°F');
  assert.equal(backToFahrenheit.ok, true);
  if (backToFahrenheit.ok) {
    close(backToFahrenheit.value, 32, 1e-9);
  }
});

test('angle conversions use radians as the canonical unit', () => {
  const degrees = convertValue(180, 'deg', 'rad');
  assert.equal(degrees.ok, true);
  if (degrees.ok) {
    close(degrees.value, Math.PI, 1e-12);
  }

  const radians = convertValue(Math.PI / 2, 'rad', 'deg');
  assert.equal(radians.ok, true);
  if (radians.ok) {
    close(radians.value, 90, 1e-12);
  }
});

test('thrust-specific fuel consumption converts to kg/(N·s)', () => {
  const perKilonewton = convertValue(0.061, 'kg/(kN·s)', 'kg/(N·s)');
  assert.equal(perKilonewton.ok, true);
  if (perKilonewton.ok) {
    close(perKilonewton.value, 6.1e-5, 1e-15);
  }

  const perMetre = convertValue(1, '1/m', 'kg/(N·s)');
  assert.equal(perMetre.ok, true);
  if (perMetre.ok) {
    assert.equal(perMetre.value, 1);
  }
});

test('an unknown unit is a structured error', () => {
  expectError(convertValue(1, 'furlong', 'm'), 'unknown-unit');
  expectError(convertValue(1, 'm', 'parsec'), 'unknown-unit');
});

test('mixing dimensions is rejected instead of guessed', () => {
  expectError(convertValue(1, 'kg', 'm'), 'dimension-mismatch');
  expectError(convertValue(1, 'N', 'kg'), 'dimension-mismatch');
});

test('non-finite values are rejected with a readable error', () => {
  expectError(convertValue(Number.NaN, 'm', 'm'), 'invalid-value');
  expectError(convertValue(Number.POSITIVE_INFINITY, 'm', 'm'), 'invalid-value');
});

test('toCanonical validates the expected dimension', () => {
  const area = toCanonical({ value: 24.1, unit: 'm²' }, 'area');
  assert.equal(area.ok, true);
  if (area.ok) {
    assert.equal(area.value, 24.1);
    assert.equal(area.unit, 'm²');
    assert.equal(area.dimension, 'area');
  }

  const wrongDimension = toCanonical({ value: 24.1, unit: 'm²' }, 'mass');
  assert.equal(wrongDimension.ok, false);
  if (!wrongDimension.ok) {
    assert.equal(wrongDimension.code, 'dimension-mismatch');
  }

  const unknown = toCanonical({ value: 3, unit: 'blob' }, 'mass');
  assert.equal(unknown.ok, false);
  if (!unknown.ok) {
    assert.equal(unknown.code, 'unknown-unit');
  }

  const notFinite = toCanonical({ value: Number.NaN, unit: 'kg' }, 'mass');
  assert.equal(notFinite.ok, false);
  if (!notFinite.ok) {
    assert.equal(notFinite.code, 'invalid-value');
  }
});

test('canonical units and dimension checks are exposed', () => {
  assert.equal(canonicalUnit('mass'), 'kg');
  assert.equal(canonicalUnit('area'), 'm²');
  assert.equal(canonicalUnit('force'), 'N');
  assert.equal(canonicalUnit('specific-fuel-consumption'), 'kg/(N·s)');

  assert.equal(hasDimension('m²', 'area'), true);
  assert.equal(hasDimension('m²', 'mass'), false);
  assert.equal(findUnit('kg')?.dimension, 'mass');
  assert.equal(findUnit('unknown'), undefined);
});
