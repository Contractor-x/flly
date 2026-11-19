import type { AircraftConfiguration } from '../types/aerospace.ts';
import { CONFIG_SCHEMA_VERSION, addComponent } from '../domain/configuration.ts';
import { AIRCRAFT_REGISTRY, findAircraft } from '../data/aircraftRegistry.ts';
import { PARTS_CATALOGUE, findPart } from '../data/realPartsCatalogue.ts';

/**
 * Complete-aircraft presets.
 *
 * Loading a preset replaces every section with parts from one real aircraft,
 * which makes the difference between an F-22, a 737 and a Spitfire immediately
 * visible. Individual sections can then be mixed from the parts library.
 */

const SUFFIXES = [
  'fuselage',
  'wing',
  'engine',
  'gear',
  'tail',
  'cockpit',
  'fuel',
  'avionics',
  'prop'
];

/** A curated set covering each role and several eras. */
export const PRESET_IDS = [
  'f22',
  'f16',
  'f35',
  'kfir',
  'spitfire',
  'p51',
  'mig21',
  'su27',
  'b737',
  'b747',
  'a320',
  'c172',
  'c130',
  'pc21',
  'b2'
] as const;

export const AIRCRAFT_PRESETS = PRESET_IDS.flatMap((id) => {
  const aircraft = findAircraft(id);
  return aircraft ? [{ id, label: aircraft.short, role: aircraft.role }] : [];
});

export function buildAircraftPreset(
  id: string,
  now: string = new Date().toISOString()
): AircraftConfiguration | undefined {
  const aircraft = findAircraft(id);
  if (!aircraft) {
    return undefined;
  }

  let configuration: AircraftConfiguration = {
    schemaVersion: CONFIG_SCHEMA_VERSION,
    id: `flly-${id}-1`,
    name: `${aircraft.short} — reference build`,
    description: `Complete airframe assembled from ${aircraft.short} reference parts. Mix any section from the parts library.`,
    components: [],
    totalMass: { value: 0, unit: 'kg' },
    centreOfGravity: { x: { value: 0, unit: 'm' }, y: { value: 0, unit: 'm' }, z: { value: 0, unit: 'm' } },
    version: 1,
    createdAt: now,
    updatedAt: now
  };

  for (const suffix of SUFFIXES) {
    const record = findPart(`${id}-${suffix}`);
    if (!record) {
      continue;
    }
    configuration = addComponent({
      configuration,
      record,
      catalogue: PARTS_CATALOGUE,
      instanceId: `preset-${id}-${suffix}`,
      now
    }).configuration;
  }

  return { ...configuration, version: 1, updatedAt: now };
}

export const REGISTRY_SIZE = AIRCRAFT_REGISTRY.length;
