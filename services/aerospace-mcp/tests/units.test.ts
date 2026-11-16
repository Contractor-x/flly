import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CANONICAL_UNITS,
  compareMeasurements,
  convertTo,
  isKnownUnit,
  round
} from '../src/domain/units.js';

describe('unit conversion', () => {
  it('converts imperial mass to kilograms', () => {
    const result = convertTo(1000, 'lb', 'mass');
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.unit, 'kg');
      assert.ok(Math.abs(result.value - 453.59237) < 1e-9);
    }
  });

  it('converts feet to metres and knots to metres per second', () => {
    const feet = convertTo(35_000, 'ft', 'length');
    assert.equal(feet.ok, true);
    if (feet.ok) {
      assert.ok(Math.abs(feet.value - 10_668) < 1e-6);
    }

    const knots = convertTo(250, 'kt', 'speed');
    assert.equal(knots.ok, true);
    if (knots.ok) {
      assert.ok(Math.abs(knots.value - 128.61111111111111) < 1e-9);
    }
  });

  it('converts shaft power to watts', () => {
    const result = convertTo(1, 'hp', 'power');
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.ok(Math.abs(result.value - 745.6998715822702) < 1e-9);
    }
  });

  it('rejects unknown units with a controlled error', () => {
    const result = convertTo(1, 'furlong', 'length');
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.code, 'unknown-unit');
      assert.match(result.message, /furlong/);
    }
  });

  it('rejects dimension mismatches instead of guessing', () => {
    const result = convertTo(12, 'kg', 'length');
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.code, 'dimension-mismatch');
      assert.match(result.message, /mass, not length/);
    }
  });

  it('rejects non-finite values', () => {
    for (const value of [Number.NaN, Number.POSITIVE_INFINITY]) {
      const result = convertTo(value, 'kg', 'mass');
      assert.equal(result.ok, false);
      if (!result.ok) {
        assert.equal(result.code, 'invalid-value');
      }
    }
  });

  it('keeps canonical units resolvable', () => {
    for (const unit of Object.values(CANONICAL_UNITS)) {
      assert.equal(isKnownUnit(unit), true, `${unit} should be known`);
    }
  });

  it('compares measurements after normalisation', () => {
    const result = compareMeasurements(
      { value: 1, unit: 'm', kind: 'length' },
      { value: 100, unit: 'cm', kind: 'length' }
    );
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.delta, 0);
      assert.equal(result.unit, 'm');
    }
  });

  it('rounds deterministically without float tails', () => {
    assert.equal(round(1.23456789, 3), 1.235);
    assert.equal(round(0.1 + 0.2, 6), 0.3);
  });
});
