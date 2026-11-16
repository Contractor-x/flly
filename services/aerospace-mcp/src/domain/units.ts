import type { QuantityKind } from './types.js';

/**
 * Unit handling for the knowledge service.
 *
 * Comparison and validation always normalise to one canonical unit per
 * quantity. Unknown units and dimension mismatches are errors, not guesses.
 * Temperature conversion here is absolute-temperature scaling only; the service
 * does not silently convert Celsius to kelvin because that requires an offset.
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
  nmi: { kind: 'length', factor: 1852 },

  'm2': { kind: 'area', factor: 1 },
  'm²': { kind: 'area', factor: 1 },
  'cm2': { kind: 'area', factor: 0.0001 },
  'cm²': { kind: 'area', factor: 0.0001 },
  'ft2': { kind: 'area', factor: 0.09290304 },
  'ft²': { kind: 'area', factor: 0.09290304 },
  'in2': { kind: 'area', factor: 0.00064516 },
  'in²': { kind: 'area', factor: 0.00064516 },

  L: { kind: 'volume', factor: 1 },
  l: { kind: 'volume', factor: 1 },
  'm3': { kind: 'volume', factor: 1000 },
  'm³': { kind: 'volume', factor: 1000 },
  'ft3': { kind: 'volume', factor: 28.316846592 },
  'ft³': { kind: 'volume', factor: 28.316846592 },
  gal: { kind: 'volume', factor: 3.785411784 },

  N: { kind: 'force', factor: 1 },
  kN: { kind: 'force', factor: 1000 },
  MN: { kind: 'force', factor: 1_000_000 },
  lbf: { kind: 'force', factor: 4.4482216152605 },

  W: { kind: 'power', factor: 1 },
  kW: { kind: 'power', factor: 1000 },
  MW: { kind: 'power', factor: 1_000_000 },
  hp: { kind: 'power', factor: 745.6998715822702 },

  'm/s': { kind: 'speed', factor: 1 },
  'km/h': { kind: 'speed', factor: 1 / 3.6 },
  mph: { kind: 'speed', factor: 0.44704 },
  'ft/s': { kind: 'speed', factor: 0.3048 },
  kt: { kind: 'speed', factor: 0.5144444444444445 },

  'm/s2': { kind: 'acceleration', factor: 1 },
  'm/s²': { kind: 'acceleration', factor: 1 },
  'ft/s2': { kind: 'acceleration', factor: 0.3048 },
  'ft/s²': { kind: 'acceleration', factor: 0.3048 },

  '1': { kind: 'ratio', factor: 1 },
  '%': { kind: 'ratio', factor: 0.01 },
  '1/s': { kind: 'ratio', factor: 1 },
  count: { kind: 'count', factor: 1 },

  Pa: { kind: 'pressure', factor: 1 },
  kPa: { kind: 'pressure', factor: 1000 },
  MPa: { kind: 'pressure', factor: 1_000_000 },
  bar: { kind: 'pressure', factor: 100_000 },
  atm: { kind: 'pressure', factor: 101_325 },
  psi: { kind: 'pressure', factor: 6894.757293168 },

  K: { kind: 'temperature', factor: 1 },

  'K/m': { kind: 'temperature-gradient', factor: 1 },
  'K/km': { kind: 'temperature-gradient', factor: 0.001 },

  'kg/m3': { kind: 'density', factor: 1 },
  'kg/m³': { kind: 'density', factor: 1 },
  'lb/ft3': { kind: 'density', factor: 16.0184633739601 },
  'lb/ft³': { kind: 'density', factor: 16.0184633739601 },

  'kg/(kN*s)': { kind: 'specific-fuel-consumption', factor: 1 },
  'kg/(kN·s)': { kind: 'specific-fuel-consumption', factor: 1 },
  'kg/(N*s)': { kind: 'specific-fuel-consumption', factor: 1000 },
  's/m': { kind: 'specific-fuel-consumption', factor: 1000 },
  'lb/(lbf*h)': { kind: 'specific-fuel-consumption', factor: 0.028326 },
  'lb/(lbf·h)': { kind: 'specific-fuel-consumption', factor: 0.028326 },

  'kg/(kW*h)': { kind: 'brake-specific-fuel-consumption', factor: 1 },
  'kg/(kW·h)': { kind: 'brake-specific-fuel-consumption', factor: 1 },
  'g/(kW*h)': { kind: 'brake-specific-fuel-consumption', factor: 0.001 },
  'g/(kW·h)': { kind: 'brake-specific-fuel-consumption', factor: 0.001 },
  'lb/(hp*h)': { kind: 'brake-specific-fuel-consumption', factor: 0.6082774 },
  'lb/(hp·h)': { kind: 'brake-specific-fuel-consumption', factor: 0.6082774 },

  'J/(kg*K)': { kind: 'specific-heat', factor: 1 },
  'J/(kg·K)': { kind: 'specific-heat', factor: 1 },

  'Pa/m': { kind: 'pressure-gradient', factor: 1 },

  'J/kg': { kind: 'specific-energy', factor: 1 },
  'kJ/kg': { kind: 'specific-energy', factor: 1000 },
  'MJ/kg': { kind: 'specific-energy', factor: 1_000_000 },
  'Wh/kg': { kind: 'specific-energy', factor: 3600 },
  'kWh/kg': { kind: 'specific-energy', factor: 3_600_000 },

  'kg/s': { kind: 'mass-flow', factor: 1 },
  'g/s': { kind: 'mass-flow', factor: 0.001 },
  'kg/h': { kind: 'mass-flow', factor: 1 / 3600 },
  'lb/s': { kind: 'mass-flow', factor: 0.45359237 },

  'N*m': { kind: 'moment', factor: 1 },
  'N·m': { kind: 'moment', factor: 1 },
  'kN*m': { kind: 'moment', factor: 1000 },
  'kN·m': { kind: 'moment', factor: 1000 },
  'lbf*ft': { kind: 'moment', factor: 1.3558179483314 },
  'lbf·ft': { kind: 'moment', factor: 1.3558179483314 },

  'Pa*s': { kind: 'dynamic-viscosity', factor: 1 },
  'Pa·s': { kind: 'dynamic-viscosity', factor: 1 },
  cP: { kind: 'dynamic-viscosity', factor: 0.001 },

  rad: { kind: 'angle', factor: 1 },
  deg: { kind: 'angle', factor: Math.PI / 180 },

  'rad/s': { kind: 'angular-velocity', factor: 1 },
  'deg/s': { kind: 'angular-velocity', factor: Math.PI / 180 },
  rpm: { kind: 'angular-velocity', factor: (2 * Math.PI) / 60 },

  V: { kind: 'voltage', factor: 1 },
  kV: { kind: 'voltage', factor: 1000 },
  mV: { kind: 'voltage', factor: 0.001 },

  J: { kind: 'energy', factor: 1 },
  kJ: { kind: 'energy', factor: 1000 },
  MJ: { kind: 'energy', factor: 1_000_000 },
  Wh: { kind: 'energy', factor: 3600 },
  kWh: { kind: 'energy', factor: 3_600_000 },

  '1/m': { kind: 'inverse-length', factor: 1 },
  '1/ft': { kind: 'inverse-length', factor: 3.28083989501312 },

  'm4': { kind: 'area-moment-of-inertia', factor: 1 },
  'm⁴': { kind: 'area-moment-of-inertia', factor: 1 },
  'cm4': { kind: 'area-moment-of-inertia', factor: 1e-8 },
  'cm⁴': { kind: 'area-moment-of-inertia', factor: 1e-8 },
  'in4': { kind: 'area-moment-of-inertia', factor: 4.162314256e-7 },
  'in⁴': { kind: 'area-moment-of-inertia', factor: 4.162314256e-7 },

  s: { kind: 'time', factor: 1 },
  ms: { kind: 'time', factor: 0.001 },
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
  acceleration: 'm/s2',
  ratio: '1',
  count: '1',
  pressure: 'Pa',
  temperature: 'K',
  'temperature-gradient': 'K/m',
  density: 'kg/m3',
  'specific-fuel-consumption': 'kg/(kN*s)',
  'brake-specific-fuel-consumption': 'kg/(kW*h)',
  'specific-energy': 'J/kg',
  'specific-heat': 'J/(kg*K)',
  'pressure-gradient': 'Pa/m',
  'mass-flow': 'kg/s',
  moment: 'N*m',
  stress: 'Pa',
  angle: 'rad',
  'angular-velocity': 'rad/s',
  voltage: 'V',
  energy: 'J',
  'inverse-length': '1/m',
  'area-moment-of-inertia': 'm4',
  'dynamic-viscosity': 'Pa*s',
  time: 's'
};

export function unitDefinition(unit: string): UnitDefinition | undefined {
  return UNITS[unit.trim()];
}

export function isKnownUnit(unit: string): boolean {
  return unitDefinition(unit) !== undefined;
}

export function unitKind(unit: string): QuantityKind | undefined {
  return unitDefinition(unit)?.kind;
}

/**
 * Pressure and stress share a dimension but are different engineering kinds.
 * A stress value in MPa is still a valid stress unit even though the shared
 * unit table classifies MPa as pressure.
 */
export function kindsCompatible(
  declared: QuantityKind,
  measured: QuantityKind | undefined
): boolean {
  if (!measured) {
    return false;
  }
  if (declared === measured) {
    return true;
  }
  return (
    (declared === 'stress' && measured === 'pressure') ||
    (declared === 'pressure' && measured === 'stress')
  );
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
  if (!kindsCompatible(toKind, definition.kind)) {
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
