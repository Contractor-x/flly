import type { AircraftConfiguration, Quantity, Vec3 } from '../types/aerospace.ts';
import { ATTACHMENT_KINDS, COMPONENT_CATEGORIES } from '../types/aerospace.ts';
import { computeMassProperties } from './configuration.ts';
import { isFiniteNumber, isQuantity } from './units.ts';

/**
 * Configuration serialisation.
 *
 * Saves are plain JSON with an explicit schema version. Reading a save always
 * validates structure and recomputes mass properties, so a hand-edited or
 * partially corrupted file cannot quietly produce wrong totals.
 */

export const CONFIG_SCHEMA_VERSION = 1;
export const CONFIG_APPLICATION = 'FLLY Aerospace Platform';
export const CONFIG_STORAGE_PREFIX = 'flly.configuration.v1';
export const CONFIG_INDEX_KEY = 'flly.configurations.index.v1';

export interface ConfigurationEnvelope {
  schemaVersion: number;
  exportedAt: string;
  application: { name: string; version: number };
  configuration: AircraftConfiguration;
}

export type ParseResult =
  | { ok: true; configuration: AircraftConfiguration; warnings: string[] }
  | { ok: false; errors: string[] };

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SavedConfigurationSummary {
  id: string;
  name: string;
  version: number;
  savedAt: string;
  componentCount: number;
}

export function configurationStorageKey(id: string): string {
  return `${CONFIG_STORAGE_PREFIX}.${id}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isVec3(value: unknown): value is Vec3 {
  return (
    isRecord(value) &&
    isFiniteNumber(value.x) &&
    isFiniteNumber(value.y) &&
    isFiniteNumber(value.z)
  );
}

function isOverrideValue(value: unknown): boolean {
  return (
    isQuantity(value) ||
    isFiniteNumber(value) ||
    typeof value === 'string' ||
    typeof value === 'boolean'
  );
}

function validateInstance(value: unknown, index: number, errors: string[]): void {
  const path = `components[${index}]`;

  if (!isRecord(value)) {
    errors.push(`${path}: expected an object.`);
    return;
  }

  if (!isNonEmptyString(value.instanceId)) {
    errors.push(`${path}.instanceId: expected a non-empty string.`);
  }

  if (!isNonEmptyString(value.componentId)) {
    errors.push(`${path}.componentId: expected a non-empty string.`);
  }

  if (!isNonEmptyString(value.catalogueVersion)) {
    errors.push(`${path}.catalogueVersion: expected the catalogue record version.`);
  }

  if (!isNonEmptyString(value.name)) {
    errors.push(`${path}.name: expected a non-empty string.`);
  }

  if (
    typeof value.category !== 'string' ||
    !(COMPONENT_CATEGORIES as readonly string[]).includes(value.category)
  ) {
    errors.push(`${path}.category: unknown component category.`);
  }

  if (!isQuantity(value.mass)) {
    errors.push(`${path}.mass: expected a quantity with a numeric value and a unit.`);
  }

  if (!isVec3(value.position)) {
    errors.push(`${path}.position: expected finite x, y, and z metres.`);
  }

  if (value.rotation !== undefined && !isVec3(value.rotation)) {
    errors.push(`${path}.rotation: expected finite x, y, and z radians.`);
  }

  if (value.scale !== undefined && !isVec3(value.scale)) {
    errors.push(`${path}.scale: expected finite x, y, and z factors.`);
  }

  if (value.attachment !== undefined) {
    const attachment = value.attachment;
    if (!isRecord(attachment)) {
      errors.push(`${path}.attachment: expected an attachment object.`);
    } else {
      if (!isNonEmptyString(attachment.parentInstanceId)) {
        errors.push(`${path}.attachment.parentInstanceId: expected a non-empty string.`);
      }
      if (!isNonEmptyString(attachment.interfaceId)) {
        errors.push(`${path}.attachment.interfaceId: expected a non-empty string.`);
      }
      if (
        typeof attachment.kind !== 'string' ||
        !(ATTACHMENT_KINDS as readonly string[]).includes(attachment.kind)
      ) {
        errors.push(`${path}.attachment.kind: unknown attachment kind.`);
      }
    }
  }

  if (value.overrides !== undefined) {
    if (!Array.isArray(value.overrides)) {
      errors.push(`${path}.overrides: expected an array.`);
      return;
    }

    const seen = new Set<string>();
    value.overrides.forEach((override, overrideIndex) => {
      const overridePath = `${path}.overrides[${overrideIndex}]`;
      if (!isRecord(override)) {
        errors.push(`${overridePath}: expected an object.`);
        return;
      }

      if (!isNonEmptyString(override.parameter)) {
        errors.push(`${overridePath}.parameter: expected a non-empty string.`);
      } else if (seen.has(override.parameter)) {
        errors.push(`${overridePath}.parameter: duplicate override for "${override.parameter}".`);
      } else {
        seen.add(override.parameter);
      }

      if (!isOverrideValue(override.originalValue)) {
        errors.push(`${overridePath}.originalValue: expected a quantity, number, string, or boolean.`);
      }

      if (!isOverrideValue(override.overrideValue)) {
        errors.push(`${overridePath}.overrideValue: expected a quantity, number, string, or boolean.`);
      }

      if (!isNonEmptyString(override.reason)) {
        errors.push(`${overridePath}.reason: an experimental override must explain itself.`);
      }

      if (!isNonEmptyString(override.createdAt)) {
        errors.push(`${overridePath}.createdAt: expected an ISO timestamp.`);
      }
    });
  }
}

export function validateConfiguration(value: unknown): string[] {
  const errors: string[] = [];

  if (!isRecord(value)) {
    return ['The configuration must be a JSON object.'];
  }

  if (value.schemaVersion !== CONFIG_SCHEMA_VERSION) {
    errors.push(
      `schemaVersion: expected ${CONFIG_SCHEMA_VERSION}, received ${String(value.schemaVersion)}.`
    );
  }

  if (!isNonEmptyString(value.id)) {
    errors.push('id: expected a non-empty string.');
  }

  if (!isNonEmptyString(value.name)) {
    errors.push('name: expected a non-empty string.');
  }

  if (typeof value.description !== 'string') {
    errors.push('description: expected a string.');
  }

  if (!isFiniteNumber(value.version) || value.version < 1) {
    errors.push('version: expected a positive number.');
  }

  if (!isNonEmptyString(value.createdAt)) {
    errors.push('createdAt: expected an ISO timestamp.');
  }

  if (!isNonEmptyString(value.updatedAt)) {
    errors.push('updatedAt: expected an ISO timestamp.');
  }

  if (!isQuantity(value.totalMass)) {
    errors.push('totalMass: expected a quantity with a numeric value and a unit.');
  }

  if (isRecord(value.centreOfGravity)) {
    const centreOfGravity = value.centreOfGravity;
    (['x', 'y', 'z'] as const).forEach((axis) => {
      if (!isQuantity(centreOfGravity[axis])) {
        errors.push(`centreOfGravity.${axis}: expected a quantity in metres.`);
      }
    });
  } else {
    errors.push('centreOfGravity: expected x, y, and z quantities.');
  }

  if (!Array.isArray(value.components)) {
    errors.push('components: expected an array.');
    return errors;
  }

  const instanceIds = new Set<string>();
  value.components.forEach((component, index) => {
    validateInstance(component, index, errors);

    if (isRecord(component) && isNonEmptyString(component.instanceId)) {
      if (instanceIds.has(component.instanceId)) {
        errors.push(`components[${index}].instanceId: duplicate instance ID "${component.instanceId}".`);
      } else {
        instanceIds.add(component.instanceId);
      }
    }
  });

  return errors;
}

export function serializeConfiguration(
  configuration: AircraftConfiguration,
  now: string = new Date().toISOString()
): string {
  const envelope: ConfigurationEnvelope = {
    schemaVersion: CONFIG_SCHEMA_VERSION,
    exportedAt: now,
    application: { name: CONFIG_APPLICATION, version: CONFIG_SCHEMA_VERSION },
    configuration
  };

  return JSON.stringify(envelope, null, 2);
}

function sameQuantity(a: Quantity, b: Quantity, tolerance: number): boolean {
  return a.unit === b.unit && Math.abs(a.value - b.value) <= tolerance;
}

export function parseConfiguration(raw: string): ParseResult {
  let value: unknown;

  try {
    value = JSON.parse(raw);
  } catch {
    return { ok: false, errors: ['The file is not valid JSON.'] };
  }

  const warnings: string[] = [];
  let candidate = value;

  if (isRecord(value) && 'configuration' in value) {
    const envelopeSchema = value.schemaVersion;
    if (envelopeSchema !== CONFIG_SCHEMA_VERSION) {
      warnings.push(
        `The save was written with schema version ${String(envelopeSchema)}; this build reads version ${CONFIG_SCHEMA_VERSION}.`
      );
    }
    candidate = value.configuration;
  } else {
    warnings.push('The file has no envelope, so it was read as a bare configuration.');
  }

  const errors = validateConfiguration(candidate);
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const parsed = candidate as AircraftConfiguration;
  const massProperties = computeMassProperties(parsed.components);

  if (
    !sameQuantity(parsed.totalMass, massProperties.totalMass, 0.1) ||
    !sameQuantity(parsed.centreOfGravity.x, massProperties.centreOfGravity.x, 0.01) ||
    !sameQuantity(parsed.centreOfGravity.y, massProperties.centreOfGravity.y, 0.01) ||
    !sameQuantity(parsed.centreOfGravity.z, massProperties.centreOfGravity.z, 0.01)
  ) {
    warnings.push(
      'Stored total mass or centre of gravity differed from the component values and was recomputed.'
    );
  }

  return {
    ok: true,
    warnings,
    configuration: {
      ...parsed,
      ...massProperties
    }
  };
}

export type SaveResult =
  | { ok: true; summary: SavedConfigurationSummary }
  | { ok: false; error: string };

function readIndex(storage: StorageLike): SavedConfigurationSummary[] {
  const raw = storage.getItem(CONFIG_INDEX_KEY);
  if (!raw) {
    return [];
  }

  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) {
      return [];
    }

    return value.filter(
      (entry): entry is SavedConfigurationSummary =>
        isRecord(entry) &&
        isNonEmptyString(entry.id) &&
        isNonEmptyString(entry.name) &&
        isFiniteNumber(entry.version) &&
        isNonEmptyString(entry.savedAt) &&
        isFiniteNumber(entry.componentCount)
    );
  } catch {
    return [];
  }
}

function writeIndex(storage: StorageLike, entries: SavedConfigurationSummary[]): void {
  storage.setItem(CONFIG_INDEX_KEY, JSON.stringify(entries));
}

export function saveConfiguration(
  storage: StorageLike,
  configuration: AircraftConfiguration,
  now: string = new Date().toISOString()
): SaveResult {
  const errors = validateConfiguration(configuration);
  if (errors.length > 0) {
    return { ok: false, error: errors[0] };
  }

  const summary: SavedConfigurationSummary = {
    id: configuration.id,
    name: configuration.name,
    version: configuration.version,
    savedAt: now,
    componentCount: configuration.components.length
  };

  try {
    storage.setItem(configurationStorageKey(configuration.id), serializeConfiguration(configuration, now));
    const entries = readIndex(storage).filter((entry) => entry.id !== configuration.id);
    writeIndex(storage, [summary, ...entries]);
  } catch {
    return {
      ok: false,
      error: 'Browser storage refused the save. It may be full or unavailable in this context.'
    };
  }

  return { ok: true, summary };
}

export function loadConfiguration(storage: StorageLike, id: string): ParseResult {
  const raw = storage.getItem(configurationStorageKey(id));
  if (!raw) {
    return { ok: false, errors: [`No saved configuration named "${id}" was found.`] };
  }

  return parseConfiguration(raw);
}

export function listSavedConfigurations(storage: StorageLike): SavedConfigurationSummary[] {
  return readIndex(storage).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

export function deleteConfiguration(storage: StorageLike, id: string): boolean {
  try {
    storage.removeItem(configurationStorageKey(id));
    writeIndex(
      storage,
      readIndex(storage).filter((entry) => entry.id !== id)
    );
    return true;
  } catch {
    return false;
  }
}
