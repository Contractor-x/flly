import type { Quantity } from '../../types/aerospace.ts';

/**
 * Unit conversion for the engineering core.
 *
 * Every input is converted to one canonical SI unit per dimension before a
 * calculation runs. There are no implicit unit assumptions: an unknown or
 * dimensionally wrong unit is a structured error, not a silent guess.
 */

export type Dimension =
  | 'length'
  | 'mass'
  | 'time'
  | 'force'
  | 'area'
  | 'speed'
  | 'density'
  | 'power'
  | 'pressure'
  | 'temperature'
  | 'angle'
  | 'specific-fuel-consumption';

export interface UnitDefinition {
  canonical: string;
  dimension: Dimension;
  /** canonical = value * factor + offset */
  factor: number;
  offset?: number;
}

const CANONICAL_UNITS: Record<Dimension, string> = {
  length: 'm',
  mass: 'kg',
  time: 's',
  force: 'N',
  area: 'm²',
  speed: 'm/s',
  density: 'kg/m³',
  power: 'W',
  pressure: 'Pa',
  temperature: 'K',
  angle: 'rad',
  'specific-fuel-consumption': 'kg/(N·s)'
};

/** Normalises spelling, case, superscripts, and separator characters. */
export function normalizeUnit(unit: string): string {
  return unit
    .trim()
    .toLowerCase()
    .replace(/²/g, '2')
    .replace(/³/g, '3')
    .replace(/[·*⋅^]/g, '')
    .replace(/\s+/g, '');
}

function define(
  dimension: Dimension,
  symbols: readonly string[],
  factor = 1,
  offset = 0
): Record<string, UnitDefinition> {
  return Object.fromEntries(
    symbols.map((symbol) => [
      normalizeUnit(symbol),
      { canonical: CANONICAL_UNITS[dimension], dimension, factor, offset }
    ])
  );
}

const UNITS: Record<string, UnitDefinition> = {
  ...define('length', [
    'm',
    'meter',
    'meters',
    'metre',
    'metres',
    'cm',
    'centimeter',
    'centimeters',
    'centimetre',
    'centimetres'
  ]),
  ...define('length', ['mm', 'millimeter', 'millimeters', 'millimetre', 'millimetres'], 1e-3),
  ...define('length', ['km', 'kilometer', 'kilometers', 'kilometre', 'kilometres'], 1000),
  ...define('length', ['in', 'inch', 'inches'], 0.0254),
  ...define('length', ['ft', 'foot', 'feet'], 0.3048),
  ...define('length', ['yd', 'yard', 'yards'], 0.9144),
  ...define('length', ['mi', 'mile', 'miles'], 1609.344),
  ...define('length', ['nmi', 'nauticalmile', 'nauticalmiles'], 1852),

  ...define('mass', ['kg', 'kilogram', 'kilograms']),
  ...define('mass', ['g', 'gram', 'grams'], 1e-3),
  ...define('mass', ['mg', 'milligram', 'milligrams'], 1e-6),
  ...define('mass', ['t', 'tonne', 'tonnes', 'ton', 'tons'], 1000),
  ...define('mass', ['lb', 'lbs', 'pound', 'pounds'], 0.45359237),
  ...define('mass', ['slug', 'slugs'], 14.59390294),

  ...define('time', ['s', 'sec', 'second', 'seconds']),
  ...define('time', ['ms', 'millisecond', 'milliseconds'], 1e-3),
  ...define('time', ['min', 'minute', 'minutes'], 60),
  ...define('time', ['h', 'hr', 'hour', 'hours'], 3600),

  ...define('force', ['N', 'newton', 'newtons']),
  ...define('force', ['kN', 'kilonewton', 'kilonewtons'], 1000),
  ...define('force', ['MN', 'meganewton', 'meganewtons'], 1e6),
  ...define('force', ['lbf', 'pound-force', 'pounds-force'], 4.4482216152605),
  ...define('force', ['kgf', 'kilogram-force'], 9.80665),

  ...define('area', ['m2', 'sqm', 'squaremeter', 'squaremeters', 'squaremetre', 'squaremetres']),
  ...define('area', ['cm2', 'sqcm'], 1e-4),
  ...define('area', ['mm2', 'sqmm'], 1e-6),
  ...define('area', ['ft2', 'sqft', 'squarefoot', 'squarefeet'], 0.09290304),
  ...define('area', ['in2', 'sqin', 'squareinch', 'squareinches'], 0.00064516),

  ...define('speed', ['m/s', 'mps', 'meterspersecond', 'metrespersecond']),
  ...define('speed', ['km/h', 'kph', 'kilometersperhour', 'kilometresperhour'], 1 / 3.6),
  ...define('speed', ['kt', 'kts', 'knot', 'knots'], 0.5144444444444445),
  ...define('speed', ['mph', 'milesperhour'], 0.44704),
  ...define('speed', ['ft/s', 'fps', 'feetpersecond'], 0.3048),

  ...define('density', ['kg/m3', 'kgm3']),
  ...define('density', ['g/cm3', 'gcm3'], 1000),
  ...define('density', ['lb/ft3', 'lbft3'], 16.01846337396014),

  ...define('power', ['W', 'watt', 'watts']),
  ...define('power', ['kW', 'kilowatt', 'kilowatts'], 1000),
  ...define('power', ['MW', 'megawatt', 'megawatts'], 1e6),
  ...define('power', ['hp', 'horsepower'], 745.6998715822702),

  ...define('pressure', ['Pa', 'pascal', 'pascals']),
  ...define('pressure', ['kPa', 'kilopascal', 'kilopascals'], 1000),
  ...define('pressure', ['MPa', 'megapascal', 'megapascals'], 1e6),
  ...define('pressure', ['bar'], 1e5),
  ...define('pressure', ['psi'], 6894.757293168361),

  ...define('temperature', ['K', 'kelvin']),
  ...define('temperature', ['°C', 'C', 'degC', 'celsius'], 1, 273.15),
  ...define('temperature', ['°F', 'F', 'degF', 'fahrenheit'], 5 / 9, 255.3722222222222),
  ...define('temperature', ['°R', 'R', 'rankine'], 5 / 9),

  ...define('angle', ['rad', 'radian', 'radians']),
  ...define('angle', ['deg', 'degree', 'degrees', '°'], Math.PI / 180),

  ...define('specific-fuel-consumption', ['kg/(kN·s)', 'kg/(kNs)'], 1e-3),
  ...define('specific-fuel-consumption', ['kg/(N·s)', 'kg/(Ns)']),
  ...define('specific-fuel-consumption', ['g/(kN·s)', 'g/(kNs)'], 1e-6),
  ...define('specific-fuel-consumption', ['1/m'], 1),
  ...define(
    'specific-fuel-consumption',
    ['lb/(lbf·h)', 'lb/(lbfh)'],
    0.45359237 / (4.4482216152605 * 3600)
  )
};

export type UnitErrorCode = 'invalid-value' | 'unknown-unit' | 'dimension-mismatch';

export interface UnitError {
  ok: false;
  code: UnitErrorCode;
  message: string;
}

export interface UnitSuccess {
  ok: true;
  value: number;
  unit: string;
  dimension: Dimension;
  originalUnit: string;
}

export type UnitResult = UnitSuccess | UnitError;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function findUnit(unit: string): UnitDefinition | undefined {
  return UNITS[normalizeUnit(unit)];
}

export function canonicalUnit(dimension: Dimension): string {
  return CANONICAL_UNITS[dimension];
}

/**
 * Converts a numeric value between units of the same dimension. Unit spelling
 * is normalised, but the dimensions must match exactly.
 */
export function convertValue(value: number, fromUnit: string, toUnit: string): UnitResult {
  if (!isFiniteNumber(value)) {
    return {
      ok: false,
      code: 'invalid-value',
      message: `Expected a finite number, received ${String(value)}.`
    };
  }

  const from = findUnit(fromUnit);
  if (!from) {
    return {
      ok: false,
      code: 'unknown-unit',
      message: `Unknown unit "${fromUnit}".`
    };
  }

  const to = findUnit(toUnit);
  if (!to) {
    return {
      ok: false,
      code: 'unknown-unit',
      message: `Unknown unit "${toUnit}".`
    };
  }

  if (from.dimension !== to.dimension) {
    return {
      ok: false,
      code: 'dimension-mismatch',
      message: `Cannot convert ${from.dimension} (${fromUnit}) to ${to.dimension} (${toUnit}).`
    };
  }

  if (from.dimension === 'temperature') {
    const kelvin = value * from.factor + (from.offset ?? 0);
    return {
      ok: true,
      value: (kelvin - (to.offset ?? 0)) / to.factor,
      unit: toUnit,
      dimension: to.dimension,
      originalUnit: fromUnit
    };
  }

  return {
    ok: true,
    value: (value * from.factor) / to.factor,
    unit: toUnit,
    dimension: to.dimension,
    originalUnit: fromUnit
  };
}

/** Converts a quantity to the canonical unit for its dimension. */
export function toCanonical(
  quantity: Quantity,
  expectedDimension?: Dimension
): UnitResult {
  if (!isFiniteNumber(quantity?.value)) {
    return {
      ok: false,
      code: 'invalid-value',
      message: 'The quantity value must be a finite number.'
    };
  }

  const unit = findUnit(quantity.unit);
  if (!unit) {
    return {
      ok: false,
      code: 'unknown-unit',
      message: `Unknown unit "${quantity.unit}".`
    };
  }

  if (expectedDimension && unit.dimension !== expectedDimension) {
    return {
      ok: false,
      code: 'dimension-mismatch',
      message: `Expected ${expectedDimension}, received ${unit.dimension} (${quantity.unit}).`
    };
  }

  if (unit.dimension === 'temperature') {
    return {
      ok: true,
      value: quantity.value * unit.factor + (unit.offset ?? 0),
      unit: unit.canonical,
      dimension: unit.dimension,
      originalUnit: quantity.unit
    };
  }

  return {
    ok: true,
    value: quantity.value * unit.factor,
    unit: unit.canonical,
    dimension: unit.dimension,
    originalUnit: quantity.unit
  };
}

/** True when the unit string names a unit of the expected dimension. */
export function hasDimension(unit: string, dimension: Dimension): boolean {
  return findUnit(unit)?.dimension === dimension;
}

export function isDimension(value: unknown, dimension: Dimension): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    'unit' in value &&
    typeof (value as Quantity).unit === 'string' &&
    hasDimension((value as Quantity).unit, dimension)
  );
}
