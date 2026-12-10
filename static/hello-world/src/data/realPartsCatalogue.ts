import type {
  AttachmentInterface,
  CatalogueRecord,
  ComponentCategory,
  DataProvenance,
  Quantity
} from '../types/aerospace.ts';
import { AIRCRAFT_REGISTRY, type AircraftSpec, findAircraft } from './aircraftRegistry.ts';
import { CONFIG_SCHEMA_VERSION, addComponent } from '../domain/configuration.ts';
import type { AircraftConfiguration } from '../types/aerospace.ts';
import type {
  CockpitEra,
  CockpitStyle,
  EngineMount,
  GearLayout,
  IntakeStyle,
  TailLayout,
  WingPlanform,
  WingPosition
} from '../engine/scene/parametricGeometry.ts';

/**
 * Real-aircraft parts catalogue.
 *
 * Every registry aircraft contributes one part per structural section: wings,
 * fuselage, engines, landing gear, tail, cockpit, propeller (where applicable),
 * fuel, and avionics. Parts are mix-and-match: F-22 wings can be fitted to a
 * Kfir fuselage with an F119 engine and 737 landing gear.
 *
 * Physical dimensions come from the public reference figures in the aircraft
 * registry. Derived quantities (mean chord, body radius, part masses) are
 * explicitly labelled estimates. Nothing here is a manufacturer specification
 * or an engineering authority.
 */

const REVISION = '1.0';

const LICENSE = {
  license: 'CC-BY-SA-4.0',
  attribution: 'Wikipedia contributors, public reference figures',
  redistribution: 'allowed' as const
};

function provenance(spec: AircraftSpec): DataProvenance[] {
  return [
    {
      sourceId: `wikipedia-${spec.wiki}`,
      sourceTitle: `Wikipedia article: ${spec.short}`,
      organization: 'Wikipedia contributors',
      url: `https://en.wikipedia.org/wiki/${spec.wiki}`,
      verificationStatus: 'secondary-source',
      notes:
        'Approximate public reference figures. Verify against the cited article and the type certificate before any engineering use.'
    },
    {
      sourceId: 'flly-derived-geometry',
      sourceTitle: 'FLLY derived part geometry and mass split',
      organization: 'FLLY',
      verificationStatus: 'estimated',
      notes:
        'Chord, radius, and per-part mass are derived from registry figures with documented ratios. Not measured part data.'
    }
  ];
}

function quantity(value: number, unit: string): Quantity {
  return { value: Math.round(value * 100) / 100, unit };
}

function round(value: number, places = 2): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

const meanChord = (spec: AircraftSpec): number =>
  spec.span > 0 && spec.wingArea > 0 ? spec.wingArea / spec.span : 1.8;

/**
 * Piston/turboprop detection from the engine name. The naive version of this
 * regex misread Soviet jet engines (Tumansky R-11/R-195, Khatchaturov R-35)
 * and Allison *jets* (J33/J35/J71) as piston radials, giving 13 jets
 * propellers — radial designations are R-<3–4 digits> and are never preceded
 * by those makers' names; Allison piston/turboprop engines are V-1710/T56.
 * Flat piston engines carry O-/IO-<digits> designations.
 */
const JET_THRUST_UNSTATED = new Set(['tu104', 't37', 'l29', 'mb326', 'jetprovost', 'd21']);

const isPropeller = (spec: AircraftSpec): boolean => {
  const engine = spec.engine;
  if (
    /PT6|TPE|AE 2100|TP400|NK-12|Dart|Tyne|Gemini|Allison T56|Merlin|Griffon|Packard V-1650|Allison V-1710/i.test(
      engine
    )
  ) {
    return true;
  }
  if (/(?<!Tumansky )(?<!Khatchaturov )(?<!Soyuz )\bR-\d{3,4}\b/.test(engine)) {
    return true;
  }
  if (/\b(?:TO|IO|O)-\d{3}\b|Rotax|Jabiru|Franklin|Jacobs|Warner|V-12\b/i.test(engine)) {
    return true;
  }
  if (spec.role === 'vtol') {
    return spec.id === 'v22'; // tilt-rotor turboprop; the rest are jets
  }
  if (JET_THRUST_UNSTATED.has(spec.id)) {
    return false;
  }
  return spec.thrustKN === 0;
};

/* ---------------------------------------------------------------------- */
/* Cockpit variant derivation                                              */
/* ---------------------------------------------------------------------- */

/** Roles whose flight deck is a wide, flat "office" rather than a fighter canopy. */
const FLIGHT_DECK_ROLES: ReadonlySet<AircraftSpec['role']> = new Set([
  'airliner',
  'transport',
  'bomber'
]);

/** Types with two seats in line (combat conversion or tandem trainer). */
const TANDEM_TYPES =
  /F-14|Tomcat|F-15E|Su-30|Su-33|Su-34|Su-24|MiG-31|F-111|F-4 Phantom|RF-4|Tornado|Jaguar|Alpha Jet|A-6 Intruder|Super Hornet|PC-9|Super Tucano|Yak-152|L-159|CT-4|RV-8|T-42/i;

const cockpitEraFor = (spec: AircraftSpec): CockpitEra =>
  spec.year < 1946 ? 'ww2' : spec.year < 1970 ? 'jet' : 'modern';

function cockpitStyleFor(spec: AircraftSpec, era: CockpitEra): CockpitStyle {
  if (FLIGHT_DECK_ROLES.has(spec.role) || spec.span >= 25) return 'flat-windscreen';
  if (spec.role === 'trainer' || spec.role === 'ga') {
    if (TANDEM_TYPES.test(spec.short)) return 'tandem';
    return era === 'ww2' ? 'framed' : 'side-by-side';
  }
  if (TANDEM_TYPES.test(spec.short)) return 'tandem';
  return era === 'modern' ? 'bubble' : 'framed';
}

function cockpitSeatsFor(style: CockpitStyle): 1 | 2 {
  return style === 'bubble' || style === 'framed' ? 1 : 2;
}

function cockpitTintFor(spec: AircraftSpec, style: CockpitStyle, era: CockpitEra): number {
  if (/F-35|Lightning II/i.test(spec.short)) return 0.42; // distinctive gold-tinted bubble
  if (style === 'flat-windscreen') return 0.3;
  if (style === 'side-by-side' || style === 'tandem') {
    return spec.role === 'trainer' || spec.role === 'ga' ? 0.1 : 0.24;
  }
  if (era === 'ww2') return 0.06;
  if (era === 'jet') return 0.2;
  return 0.38;
}

function cockpitHudFor(spec: AircraftSpec, era: CockpitEra): boolean {
  if (era === 'ww2' || spec.year < 1960) return false;
  if (FLIGHT_DECK_ROLES.has(spec.role) || spec.span >= 25) return false;
  return spec.role !== 'ga' && spec.role !== 'trainer';
}

function fuselageAttachments(spec: AircraftSpec): AttachmentInterface[] {
  const engineX =
    spec.role === 'airliner' || spec.role === 'transport'
      ? spec.length * 0.02
      : spec.role === 'ga'
        ? spec.length * 0.28
        : -spec.length * 0.3;
  const engineMounts = Array.from({ length: Math.min(4, spec.engines) }, (_, index) => ({
    id: `engine-mount-${index + 1}`,
    label: `Engine mount ${index + 1}`,
    kind: 'engine-mount' as const,
    accepts: ['engine-mount' as const],
    position: {
      x: round(engineX),
      y: round(-spec.length * 0.045),
      z: round((index - (spec.engines - 1) / 2) * spec.span * 0.09)
    }
  }));

  return [
    {
      id: 'wing-carrythrough',
      label: 'Wing carry-through',
      kind: 'wing-root',
      accepts: ['wing-root'],
      position: { x: round(spec.length * 0.04), y: round(-spec.length * 0.02), z: 0 }
    },
    ...engineMounts,
    {
      id: 'nose-gear-bay',
      label: 'Nose gear bay',
      kind: 'landing-gear-mount',
      accepts: ['landing-gear-mount'],
      position: { x: round(spec.length * 0.36), y: round(-spec.length * 0.06), z: 0 }
    },
    {
      id: 'main-gear-port',
      label: 'Port main gear',
      kind: 'landing-gear-mount',
      accepts: ['landing-gear-mount'],
      position: { x: round(-spec.length * 0.04), y: round(-spec.length * 0.07), z: round(spec.span * 0.07) }
    },
    {
      id: 'main-gear-starboard',
      label: 'Starboard main gear',
      kind: 'landing-gear-mount',
      accepts: ['landing-gear-mount'],
      position: { x: round(-spec.length * 0.04), y: round(-spec.length * 0.07), z: round(-spec.span * 0.07) }
    },
    {
      id: 'tail-mount',
      label: 'Tailplane mount',
      kind: 'tail-mount',
      accepts: ['tail-mount'],
      position: { x: round(-spec.length * 0.42), y: round(spec.length * 0.04), z: 0 }
    },
    {
      id: 'cockpit-bay',
      label: 'Cockpit bay',
      kind: 'cockpit-mount',
      accepts: ['cockpit-mount'],
      position: { x: round(spec.length * 0.3), y: round(spec.length * 0.04), z: 0 }
    },
    {
      id: 'avionics-bay',
      label: 'Avionics bay',
      kind: 'avionics-bay',
      accepts: ['avionics-bay'],
      position: { x: round(spec.length * 0.2), y: round(spec.length * 0.01), z: 0 }
    },
    {
      id: 'fuel-bay',
      label: 'Fuel bay',
      kind: 'fuel-bay',
      accepts: ['fuel-bay'],
      position: { x: round(-spec.length * 0.06), y: round(-spec.length * 0.02), z: 0 }
    }
  ];
}

interface PartSpec {
  suffix: string;
  category: ComponentCategory;
  label: string;
  massKg: number;
  properties: Record<string, number | string | boolean | Quantity>;
  description: string;
}

function partsFor(spec: AircraftSpec): PartSpec[] {
  const empty = Math.max(spec.emptyMass, 400);
  const chord = meanChord(spec);
  const prop = isPropeller(spec);
  const bodyRadius = round(Math.min(2.4, Math.max(0.45, 0.2 + Math.cbrt(Math.max(spec.emptyMass, 400)) * 0.032)), 2);
  const cockpitEra = cockpitEraFor(spec);
  const cockpitStyle = cockpitStyleFor(spec, cockpitEra);
  const cockpitSeats = cockpitSeatsFor(cockpitStyle);
  const cockpitTint = cockpitTintFor(spec, cockpitStyle, cockpitEra);
  const cockpitHud = cockpitHudFor(spec, cockpitEra);

  const parts: PartSpec[] = [
    {
      suffix: 'wing',
      category: 'wings',
      label: 'wing',
      massKg: empty * 0.12,
      properties: {
        geometryKind: 'wing',
        spanM: spec.span,
        rootChordM: round(chord * 1.25),
        taperRatio: spec.sweep > 25 ? 0.38 : 0.62,
        sweepDeg: spec.sweep,
        dihedralDeg: spec.role === 'airliner' ? 6 : spec.role === 'bomber' ? 3 : 4,
        thicknessRatio: spec.role === 'fighter' ? 0.1 : 0.14,
        sourceWingAreaM2: spec.wingArea,
        surfaceArea: { value: spec.wingArea, unit: 'm²' },
        maxLiftCoefficient: spec.role === 'fighter' ? 1.8 : spec.role === 'ga' ? 1.6 : 1.5,
        zeroLiftDragCoefficient:
          spec.role === 'fighter' ? 0.024 : spec.role === 'airliner' ? 0.028 : 0.035,
        aspectRatio: round((spec.span * spec.span) / Math.max(spec.wingArea, 1), 2),
        winglets: spec.role === 'airliner' && spec.year >= 1995
      },
      description: `${spec.short} wing: ${spec.span} m span, ${spec.wingArea} m² area, ${spec.sweep || 0}° sweep (approx).`
    },
    {
      suffix: 'fuselage',
      category: 'fuselage',
      label: 'fuselage',
      massKg: empty * 0.3,
      properties: {
        geometryKind: 'fuselage',
        lengthM: spec.length,
        radiusM: bodyRadius
      },
      description: `${spec.short} fuselage: ${spec.length} m length. Provides all attachment interfaces.`
    },
    {
      suffix: 'engine',
      category: 'engines',
      label: `×${spec.engines} ${spec.engine}`,
      massKg: empty * 0.14 * Math.max(1, spec.engines),
      properties: {
        geometryKind: 'engine',
        lengthM: round(2 + spec.thrustKN * 0.018),
        radiusM: round(0.35 + Math.sqrt(Math.max(spec.thrustKN, 20)) * 0.045),
        count: spec.engines,
        thrustKNPerEngine: spec.thrustKN,
        maxThrust: {
          value:
            spec.thrustKN > 0
              ? spec.thrustKN * 1000
              : Math.round(spec.mtow * 4),
          unit: 'N'
        },
        specificFuelConsumption: {
          value: spec.thrustKN > 0 ? 0.07 : 0.09,
          unit: 'kg/(kN·s)'
        }
      },
      description: `${spec.engines} × ${spec.engine}, about ${spec.thrustKN || 'n/a'} kN each (approx).`
    },
    {
      suffix: 'gear',
      category: 'landing-gear',
      label: 'landing gear',
      massKg: empty * 0.06,
      properties: {
        geometryKind: 'landing-gear',
        count: 3,
        bogie: spec.mtow > 90000
      },
      description: `${spec.short} tricycle landing gear (layout inferred from role).`
    },
    {
      suffix: 'tail',
      category: 'control-surfaces',
      label: 'tailplane and fin',
      massKg: empty * 0.05,
      properties: {
        geometryKind: 'tail',
        spanM: round(spec.span * 0.34),
        rootChordM: round(chord * 0.85),
        taperRatio: 0.5,
        sweepDeg: spec.sweep ? Math.min(55, spec.sweep + 12) : 18,
        dihedralDeg: 6,
        thicknessRatio: 0.1,
        tailLayout: /727|Trident|VC-?10|Il-62|Tu-134|Tu-154|DC-9|Boeing 717|Vanguard|One-Eleven/i.test(spec.short)
          ? 't-tail'
          : /Bonanza|F-117|V-tail|Viking/i.test(spec.short)
            ? 'v-tail'
            : /Tornado|Jaguar|Alpha Jet/i.test(spec.short)
              ? 'cruciform'
              : 'conventional'
      },
      description: `${spec.short} tail surfaces, scaled from the reference wing.`
    },
    {
      suffix: 'cockpit',
      category: 'cockpit',
      label: 'cockpit and canopy',
      massKg: empty * 0.015,
      properties: {
        geometryKind: 'canopy',
        lengthM: round(Math.min(3.2, spec.length * 0.18)),
        radiusM: round(Math.min(0.85, bodyRadius * 0.75)),
        canopyStyle: cockpitStyle,
        seatCount: cockpitSeats,
        era: cockpitEra,
        glassTint: cockpitTint,
        hud: cockpitHud
      },
      description: `${spec.short} ${cockpitStyle.replace('-', ' ')} cockpit: ${cockpitSeats} seat, ${cockpitEra} instruments (shape inferred from era and role).`
    },
    {
      suffix: 'fuel',
      category: 'fuel-systems',
      label: 'fuel system',
      massKg: empty * 0.09,
      properties: {
        geometryKind: 'fuel',
        lengthM: round(spec.length * 0.16),
        radiusM: round(bodyRadius * 0.55)
      },
      description: `${spec.short} internal fuel capacity, represented as a bounded tank volume.`
    },
    {
      suffix: 'avionics',
      category: 'avionics',
      label: 'avionics bay',
      massKg: empty * 0.025,
      properties: {
        geometryKind: 'avionics',
        lengthM: round(Math.min(1.2, spec.length * 0.07))
      },
      description: `${spec.short} avionics bay (generic, not a representation of a specific system).`
    }
  ];

  if (prop) {
    parts.push({
      suffix: 'prop',
      category: 'propellers',
      label: `propeller (${spec.engine})`,
      massKg: empty * 0.025,
      properties: {
        geometryKind: 'propeller',
        blades: spec.role === 'ga' ? 2 : 4,
        radiusM: round(Math.min(2.6, spec.span * 0.18))
      },
      description: `Propeller matched to ${spec.engine}; blade count inferred from class.`
    });
  }

  return parts;
}

function buildRecord(spec: AircraftSpec, part: PartSpec): CatalogueRecord {
  return {
    id: `${spec.id}-${part.suffix}`,
    category: part.category,
    name: `${part.label} — ${spec.short}`,
    manufacturer: spec.maker,
    model: spec.short,
    description: part.description,
    mass: quantity(part.massKg, 'kg'),
    dimensions: {},
    engineeringProperties: part.properties,
    editableParameters: ['spanM', 'sweepDeg', 'rootChordM', 'radiusM', 'lengthM'],
    ...(part.category === 'fuselage' ? { attachments: fuselageAttachments(spec) } : {}),
    provenance: provenance(spec),
    verificationStatus: 'secondary-source',
    recordVersion: REVISION,
    licensing: LICENSE,
    tags: [spec.role, spec.country, String(spec.year), spec.short, spec.id]
  };
}

/** All generated parts, ordered by aircraft registry order. */
export const PARTS_CATALOGUE: CatalogueRecord[] = AIRCRAFT_REGISTRY.flatMap((spec) =>
  partsFor(spec).map((part) => buildRecord(spec, part))
);

const PART_INDEX = new Map(PARTS_CATALOGUE.map((part) => [part.id, part]));

export function findPart(id: string): CatalogueRecord | undefined {
  return PART_INDEX.get(id);
}

/** Parts of one structural section across all real aircraft. */
export function partsByCategory(category: ComponentCategory): CatalogueRecord[] {
  return PARTS_CATALOGUE.filter((part) => part.category === category);
}

/** Source aircraft ids represented in the catalogue. */
export const CATALOGUE_AIRCRAFT_COUNT = AIRCRAFT_REGISTRY.length;
export { findAircraft };

/**
 * Baseline airframe: an F-16 assembled from its own real reference parts.
 * Built through the same placement code the UI uses, so attachments are valid.
 */
export function createInitialAircraft(
  now: string = new Date().toISOString()
): AircraftConfiguration {
  let configuration: AircraftConfiguration = {
    schemaVersion: CONFIG_SCHEMA_VERSION,
    id: 'flly-real-1',
    name: 'F-16 Fighting Falcon — reference build',
    description:
      'Baseline assembled from public reference dimensions for the F-16. Swap any section with another aircraft’s part.',
    components: [],
    totalMass: { value: 0, unit: 'kg' },
    centreOfGravity: {
      x: { value: 0, unit: 'm' },
      y: { value: 0, unit: 'm' },
      z: { value: 0, unit: 'm' }
    },
    version: 1,
    createdAt: now,
    updatedAt: now
  };

  const plan: Array<[string, string]> = [
    ['real-fuse', 'f16-fuselage'],
    ['real-wing', 'f16-wing'],
    ['real-engine', 'f16-engine'],
    ['real-gear', 'f16-gear'],
    ['real-tail', 'f16-tail'],
    ['real-cockpit', 'f16-cockpit'],
    ['real-fuel', 'f16-fuel'],
    ['real-avionics', 'f16-avionics']
  ];

  for (const [instanceId, partId] of plan) {
    const record = findPart(partId);
    if (!record) {
      continue;
    }
    configuration = addComponent({
      configuration,
      record,
      catalogue: PARTS_CATALOGUE,
      instanceId,
      now
    }).configuration;
  }

  return { ...configuration, version: 1, updatedAt: now };
}
