import type {
  CatalogueRecord,
  ComponentInstance,
  ParameterOverride,
  Quantity
} from '../types/aerospace.ts';
import { cloneQuantity, isFiniteNumber, isQuantity, unitsMatch } from './units.ts';

/**
 * Experimental overrides.
 *
 * An override is a separate record that points at a catalogue parameter. It
 * never edits the catalogue record itself: the original value stays available
 * for comparison and can be restored exactly.
 */

export const MASS_PARAMETER = 'mass';
export const MIN_REASON_LENGTH = 3;

export type OverrideValueKind = 'quantity' | 'number' | 'text' | 'boolean';

export type OverrideValue = Quantity | number | string | boolean;

export interface OverrideParameterSpec {
  key: string;
  label: string;
  kind: OverrideValueKind;
  unit?: string;
}

export interface OverrideValidation {
  ok: boolean;
  error?: string;
}

export type OverrideCreationResult =
  | { ok: true; override: ParameterOverride }
  | { ok: false; error: string };

export interface CreateOverrideInput {
  record: CatalogueRecord;
  parameter: string;
  value: OverrideValue;
  reason: string;
  now?: string;
  author?: string;
}

export interface ApplyOverrideInput {
  instance: ComponentInstance;
  record: CatalogueRecord;
  parameter: string;
  value: OverrideValue;
  reason: string;
  now?: string;
  author?: string;
}

function humanise(key: string): string {
  const spaced = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase();

  return spaced.length > 0 ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : key;
}

function specForValue(key: string, value: unknown): OverrideParameterSpec | undefined {
  if (isQuantity(value)) {
    return { key, label: humanise(key), kind: 'quantity', unit: value.unit };
  }

  if (isFiniteNumber(value)) {
    return { key, label: humanise(key), kind: 'number' };
  }

  if (typeof value === 'boolean') {
    return { key, label: humanise(key), kind: 'boolean' };
  }

  if (typeof value === 'string') {
    return { key, label: humanise(key), kind: 'text' };
  }

  return undefined;
}

/**
 * Supported override parameters: mass plus every engineering property the
 * catalogue record explicitly marks as editable.
 */
export function overrideSpecs(record: CatalogueRecord): OverrideParameterSpec[] {
  const specs: OverrideParameterSpec[] = [
    { key: MASS_PARAMETER, label: 'Mass', kind: 'quantity', unit: record.mass.unit }
  ];

  (record.editableParameters ?? []).forEach((key) => {
    if (key === MASS_PARAMETER) {
      return;
    }

    const spec = specForValue(key, record.engineeringProperties[key]);
    if (spec) {
      specs.push(spec);
    }
  });

  return specs;
}

export function findOverrideSpec(
  record: CatalogueRecord,
  parameter: string
): OverrideParameterSpec | undefined {
  return overrideSpecs(record).find((spec) => spec.key === parameter);
}

/** The catalogue value a parameter currently holds. */
export function originalValue(
  record: CatalogueRecord,
  parameter: string
): OverrideValue | undefined {
  if (parameter === MASS_PARAMETER) {
    return cloneQuantity(record.mass);
  }

  const value = record.engineeringProperties[parameter];
  if (isQuantity(value)) {
    return cloneQuantity(value);
  }

  if (isFiniteNumber(value) || typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }

  return undefined;
}

export function overrideValueEquals(a: OverrideValue, b: OverrideValue): boolean {
  if (isQuantity(a) && isQuantity(b)) {
    return a.value === b.value && unitsMatch(a.unit, b.unit);
  }

  return a === b;
}

export function formatOverrideValue(value: OverrideValue): string {
  if (isQuantity(value)) {
    return `${value.value.toLocaleString(undefined, { maximumFractionDigits: 4 })} ${value.unit}`;
  }

  return String(value);
}

export function validateOverrideInput(
  record: CatalogueRecord,
  parameter: string,
  value: OverrideValue,
  reason: string
): OverrideValidation {
  const spec = findOverrideSpec(record, parameter);
  if (!spec) {
    return {
      ok: false,
      error:
        'This parameter is not marked as editable on the catalogue record, so it cannot be overridden.'
    };
  }

  if (reason.trim().length < MIN_REASON_LENGTH) {
    return {
      ok: false,
      error: 'Record a short reason so the modification stays explainable.'
    };
  }

  if (spec.kind === 'quantity') {
    if (!isQuantity(value)) {
      return { ok: false, error: `Enter a numeric value with the unit ${spec.unit ?? ''}.` };
    }

    if (!unitsMatch(value.unit, spec.unit ?? '')) {
      return {
        ok: false,
        error: `Unit mismatch: the catalogue records ${spec.unit} but the override uses ${value.unit}.`
      };
    }
  }

  if (spec.kind === 'number') {
    if (!isFiniteNumber(value)) {
      return { ok: false, error: 'Enter a finite numeric value.' };
    }
  }

  if (spec.kind === 'text' && (typeof value !== 'string' || value.trim().length === 0)) {
    return { ok: false, error: 'Enter a text value.' };
  }

  if (spec.kind === 'boolean' && typeof value !== 'boolean') {
    return { ok: false, error: 'Choose true or false.' };
  }

  const original = originalValue(record, parameter);
  if (original !== undefined && overrideValueEquals(original, value)) {
    return {
      ok: false,
      error: 'The override matches the catalogue value, so nothing would change.'
    };
  }

  return { ok: true };
}

export function createOverride({
  record,
  parameter,
  value,
  reason,
  now = new Date().toISOString(),
  author
}: CreateOverrideInput): OverrideCreationResult {
  const validation = validateOverrideInput(record, parameter, value, reason);
  if (!validation.ok) {
    return { ok: false, error: validation.error ?? 'The override could not be created.' };
  }

  const spec = findOverrideSpec(record, parameter);
  const original = originalValue(record, parameter);
  if (!spec || original === undefined) {
    return { ok: false, error: 'The catalogue value for this parameter could not be read.' };
  }

  return {
    ok: true,
    override: {
      parameter,
      originalValue: original,
      overrideValue: isQuantity(value) ? cloneQuantity(value) : value,
      unit: spec.unit,
      reason: reason.trim(),
      createdAt: now,
      author
    }
  };
}

/**
 * Returns a new instance carrying the override. Applying a mass override also
 * updates the instance mass used by mass and centre-of-gravity calculations.
 * The catalogue record is not touched.
 */
export function applyOverride({
  instance,
  record,
  parameter,
  value,
  reason,
  now,
  author
}: ApplyOverrideInput): { ok: true; instance: ComponentInstance } | { ok: false; error: string } {
  const created = createOverride({ record, parameter, value, reason, now, author });
  if (!created.ok) {
    return created;
  }

  const overrides = [
    ...(instance.overrides ?? []).filter((entry) => entry.parameter !== parameter),
    created.override
  ];

  const nextMass =
    parameter === MASS_PARAMETER && isQuantity(created.override.overrideValue)
      ? cloneQuantity(created.override.overrideValue)
      : cloneQuantity(instance.mass);

  return {
    ok: true,
    instance: {
      ...instance,
      mass: nextMass,
      overrides
    }
  };
}

export function findOverride(
  instance: ComponentInstance,
  parameter: string
): ParameterOverride | undefined {
  return (instance.overrides ?? []).find((entry) => entry.parameter === parameter);
}

/**
 * Removes an override and restores the catalogue value. A mass override is
 * restored from the supplied catalogue record; without one the instance keeps
 * its current mass and the caller should re-sync from the catalogue.
 */
export function removeOverride(
  instance: ComponentInstance,
  parameter: string,
  record?: CatalogueRecord
): ComponentInstance {
  const overrides = (instance.overrides ?? []).filter((entry) => entry.parameter !== parameter);

  if (parameter === MASS_PARAMETER && record) {
    return { ...instance, overrides, mass: cloneQuantity(record.mass) };
  }

  return { ...instance, overrides };
}

/**
 * Returns a copy of the catalogue record with the instance overrides applied.
 * Used for display and tests; callers must not write the result back into the
 * catalogue.
 */
export function effectiveRecord(
  record: CatalogueRecord,
  overrides: readonly ParameterOverride[] = []
): CatalogueRecord {
  const engineeringProperties = { ...record.engineeringProperties };
  let mass = cloneQuantity(record.mass);

  overrides.forEach((override) => {
    const spec = findOverrideSpec(record, override.parameter);
    if (!spec) {
      return;
    }

    const value = isQuantity(override.overrideValue)
      ? cloneQuantity(override.overrideValue)
      : override.overrideValue;

    if (override.parameter === MASS_PARAMETER && isQuantity(value)) {
      mass = value;
      return;
    }

    engineeringProperties[override.parameter] = value;
  });

  return { ...record, mass, engineeringProperties };
}
