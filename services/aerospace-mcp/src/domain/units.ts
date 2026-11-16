import type { QuantityKind } from './types.js';

/**
 * Unit handling for the knowledge service.
 *
 * Comparison and validation always normalise to one canonical unit per
 * quantity. Unknown units and dimension mismatches are errors, not guesses.
 */

export type UnitErrorCode =
  | 'invalid-value'
  | 'unknown-unit'
  | 'dimension-mismatch';

export interface UnitError {
  ok: false;
  code: UnitErrorCode;
  message: string;
}

export interface UnitSuccess {
  ok: true;
  value: number;
  unit: string;
  kind: QuantityKind;
}

export type UnitResult = UnitSuccess | UnitError;

interface UnitDefinition {
  kind: QuantityKind;
  factor: number;
}

const UNITS: Record<string, UnitDefinition> = {
  kg: { kind: 'mass', factor: 1 },
  g: { kind: 'mass', factor: 0.001 },
  t: { kind: 'mass', factor: 1000 },
  lb: { kind: 'mass', factor: 0.45359237 },
  m: { kind: 'length', factor: 1 },
  cm: { kind: 'length', factor: 0.01 },
  mm: { kind: 'length', factor: 0.001 },
  km: { kind: 'length', factor: 1000 },
  ft: { kind: 'length', factor: 0.3048 },
  in: { kind: 'length', factor: 0.0254 },
  'm2': { kind: 'area', factor: 1 },
  'm²': { kind: 'area', factor: 1 },
  'ft2': { kind: 'area', factor: 0.09290304 },
  'ft²': { kind: 'area', factor: 0.09290304 },
  L: { kind: 'volume', factor: 1 },
  l: { kind: 'volume', factor: 1 },
  'm3': { kind: 'volume', factor: 1000 },
  'm³': { kind: 'volume', factor: 1000 },
  gal: { kind: 'volume', factor: 3.785411784 },
  N: { kind: 'force', factor: 1 },
  kN: { kind: 'force', factor: 1000 },
  lbf: { kind: 'force', factor: 4.4482216152605 },
  W: { kind: 'power', factor: 1 },
  kW: { kind: 'power', factor: 1000 },
  MW: { kind: 'power', factor: 1_000_000 },
  hp: { kind: 'power', factor: 745.6998715822702 },
  'm/s': { kind: 'speed', factor: 1 },
  'km/h': { kind: 'speed', factor: 1 / 3.6 },
  kt: { kind: 'speed', factor: 0.5144444444444445 },
  '1': { kind: 'ratio', factor: 1 },
  '%': { kind: 'ratio', factor: 0.01 },
  count: { kind: 'count', factor: 1 },
  '1/s': { kind: 'ratio', factor: 1 },
  Pa: { kind: 'pressure', factor: 1 },
  kPa: { kind: 'pressure', factor: 1000 },
  K: { kind: 'temperature', factor: 1 },
  'kg/m3': { kind: 'density', factor: 1 },
  'kg/m³': { kind: 'density', factor: 1 },
  'kg/(kN*s)': { kind: 'specific-fuel-consumption', factor: 1 },
  'kg/(kN·s)': { kind: 'specific-fuel-consumption', factor: 1 },
  s: { kind: 'time', factor: 1 },
  min: { kind: 'time', factor: 60 },
  h: { kind: 'time', factor: 3600 }
};

export const CANONICAL_UNITS: Record<QuantityKind, string> = {
  mass: 'kg',
  length: 'm',
  area: 'm2',
  volume: 'L',
  force: 'N',
  power: 'W',
  speed: 'm/s',
  ratio: '1',
  count: '1',
  pressure: 'Pa',
  temperature: 'K',
  density: 'kg/m3',
  'specific-fuel-consumption': 'kg/(kN*s)',
  time: 's'
};

export function unitDefinition(unit: string): UnitDefinition | undefined {
  return UNITS[unit.trim()];
}

export function isKnownUnit(unit: string): boolean {
  return unitDefinition(unit) !== undefined;
}

export function convertTo(
  value: number,
  fromUnit: string,
  toKind: QuantityKind
): UnitResult {
  if (!Number.isFinite(value)) {
    return {
      ok: false,
      code: 'invalid-value',
      message: 'Value must be a finite number.'
    };
  }

  const definition = unitDefinition(fromUnit);
  if (!definition) {
    return {
      ok: false,
      code: 'unknown-unit',
      message: `Unknown unit "${fromUnit}".`
    };
  }
  if (definition.kind !== toKind) {
    return {
      ok: false,
      code: 'dimension-mismatch',
      message: `Unit "${fromUnit}" measures ${definition.kind}, not ${toKind}.`
    };
  }

  const canonical = CANONICAL_UNITS[toKind];
  const canonicalDefinition = unitDefinition(canonical);
  if (!canonicalDefinition) {
    return {
      ok: false,
      code: 'unknown-unit',
      message: `Canonical unit "${canonical}" is not configured.`
    };
  }

  return {
    ok: true,
    value: (value * definition.factor) / canonicalDefinition.factor,
    unit: canonical,
    kind: toKind
  };
}

export function compareMeasurements(
  left: { value: number; unit: string; kind: QuantityKind },
  right: { value: number; unit: string; kind: QuantityKind }
):
  | { ok: true; left: number; right: number; unit: string; delta: number }
  | UnitError {
  const leftValue = convertTo(left.value, left.unit, left.kind);
  if (!leftValue.ok) {
    return leftValue;
  }
  const rightValue = convertTo(right.value, right.unit, right.kind);
  if (!rightValue.ok) {
    return rightValue;
  }
  return {
    ok: true,
    left: leftValue.value,
    right: rightValue.value,
    unit: leftValue.unit,
    delta: leftValue.value - rightValue.value
  };
}

export function round(value: number, digits = 6): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
