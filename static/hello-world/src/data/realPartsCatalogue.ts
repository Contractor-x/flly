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

/* ---------------------------------------------------------------------- */
/* Per-type part specialisation                                            */
/* ---------------------------------------------------------------------- */

/**
 * What makes each source type's parts *its* parts, instead of one generic
 * template scaled by span/length. Two tiers, both honest about provenance:
 *
 * - Curated sets below name features that define specific well-known types
 *   (Spitfire elliptical wing, Concorde ogée delta, F-14 variable sweep,
 *   Tu-95 contra-rotating propellers…). These are established public facts
 *   about those aircraft.
 * - Everything else is derived from the registry's role/era/dimensions
 *   (e.g. a post-war jet fighter gets side intakes and twin fins), and the
 *   part descriptions say "inferred from role and era" for those traits.
 */

const ELLIPTICAL_WING_TYPES = new Set(['spitfire', 'hurricane']);
const OGEE_DELTA_TYPES = new Set(['concorde']);
const DELTA_TAILLESS_TYPES = new Set(['b2', 'vulcan']);
const VARIABLE_SWEEP_TYPES = new Set([
  'f14', 'f111', 'tornado', 'mig23', 'mig27', 'su17', 'su24', 'tu160', 'tu22m', 'b1'
]);
const FLYING_WING_TYPES = new Set(['b2']);
const NOSE_INTAKE_TYPES = new Set([
  'mig15', 'mig17', 'mig21', 'f86', 'f104', 'f80', 'f84', 'hunter', 'gnat', 'vampire', 'lightning', 'su7', 'su9'
]);
const CHIN_INTAKE_TYPES = new Set(['f16', 'f35', 'f35b', 'p51', 'f8']);
const CANARD_TYPES = new Set([
  'rafale', 'typhoon', 'gripen', 'tejas', 'j10', 'kf21', 'viggen', 'lavi', 'su33'
]);
const TWIN_FIN_TYPES = new Set([
  'f14', 'f15', 'f15e', 'f22', 'f35', 'f35b', 'fa18', 'fa18ef', 'mig29', 'mig29k',
  'mig31', 'mig35', 'mig25', 'su27', 'su30', 'su33', 'su34', 'su35', 'su57',
  'a10', 'f117', 'b1', 'kf21', 'j20'
]);
const TAIL_T_TYPES = new Set([
  'f104', 'b727', 'dc9', 'trident', 'oneeleven', 'vc10', 'il62', 'tu134', 'tu154',
  'caravelle', 'crj200', 'crj900', 'e170', 'e175', 'e190', 'e195', 'f50', 'atr42', 'atr72'
]);
const TAILDRAGGER_TYPES = new Set([
  'spitfire', 'hurricane', 'p51', 'p47', 'p40', 'bf109', 'fw190', 'yak9', 'la5',
  'la7', 'a6m', 'ki84', 'ki61', 'mosquito', 'tempest', 'b17', 'b24', 'b25', 'b26',
  'lancaster', 'halifax', 'stirling', 'he111', 'ju88', 'ju87', 'g4m', 'ki48',
  'c47', 'dc3', 'an2', 'j3', 'pa18', 't6', 't28', 'yak52', 'a1', 'swordfish'
]);
const TAIL_MOUNTED_TYPES = new Set([
  'b727', 'dc9', 'trident', 'oneeleven', 'caravelle', 'il62', 'tu134', 'tu154'
]);
const HIGH_WING_TYPES = new Set([
  'c172', 'c182', 'c206', 'c208', 'c150', 'c152', 'c207', 'an2', 'pc6', 'twinotter',
  'c295', 'c212', 'an26', 'an32', 'atr42', 'atr72', 'q100', 'q400', 'dash8'
]);
const LOW_WING_TYPES = new Set([
  'pa28', 'pa31', 'pa32', 'pa44', 'sr20', 'sr22', 'da20', 'da40', 'da42', 'bonanza', 'mooney', 'aa5', 'rv8'
]);
const SIX_WHEEL_BOGIE_TYPES = new Set(['b777', 'b777300']);
const STEALTH_AVIONICS_TYPES = new Set(['f22', 'f35', 'f35b', 'b2', 'su57', 'f117', 'j20']);
const SLATTED_WW2_TYPES = new Set(['spitfire', 'fw190', 'hurricane']);

function wingPlanformFor(spec: AircraftSpec): WingPlanform {
  if (OGEE_DELTA_TYPES.has(spec.id)) return 'ogee';
  if (ELLIPTICAL_WING_TYPES.has(spec.id)) return 'elliptical';
  if (FLYING_WING_TYPES.has(spec.id) || DELTA_TAILLESS_TYPES.has(spec.id)) return 'delta';
  if (spec.sweep >= 55) return 'delta';
  return 'linear';
}

/** Sweep to render when the registry's 0 means "variable geometry" or is unknown. */
function renderSweepFor(spec: AircraftSpec): number {
  if (spec.sweep > 0) return spec.sweep;
  if (FLYING_WING_TYPES.has(spec.id)) return 33; // B-2 leading edge, approx.
  if (VARIABLE_SWEEP_TYPES.has(spec.id)) return 40; // mid-sweep setting
  if (wingPlanformFor(spec) === 'delta') return 55;
  return 0;
}

function wingPositionFor(spec: AircraftSpec): WingPosition {
  if (HIGH_WING_TYPES.has(spec.id)) return 'high';
  if (LOW_WING_TYPES.has(spec.id)) return 'low';
  if (spec.role === 'transport') return 'high';
  if (spec.role === 'ga' && !spec.thrustKN) return 'high';
  if (spec.role === 'fighter' || spec.role === 'attack') return 'low';
  if (spec.role === 'airliner' || spec.role === 'bomber') return 'low';
  return 'mid';
}

function intakeFor(spec: AircraftSpec, prop: boolean): IntakeStyle {
  if (prop || FLYING_WING_TYPES.has(spec.id)) return 'none';
  if (spec.role === 'vtol') return 'side';
  if (NOSE_INTAKE_TYPES.has(spec.id)) return 'nose';
  if (CHIN_INTAKE_TYPES.has(spec.id)) return 'chin';
  if (spec.role === 'fighter' || spec.role === 'attack') {
    return spec.engines >= 2 ? 'side' : 'chin';
  }
  return 'none';
}

function engineMountFor(spec: AircraftSpec, prop: boolean): EngineMount {
  if (TAIL_MOUNTED_TYPES.has(spec.id)) return 'tail-mounted';
  if (spec.role === 'vtol' || spec.id === 'a10') return 'fuselage-side';
  if (prop) {
    return spec.engines >= 2 && spec.role !== 'ga' && spec.role !== 'trainer'
      ? 'wing-pylon'
      : 'nose';
  }
  if (spec.role === 'fighter' || spec.role === 'attack' || spec.role === 'recon') {
    return spec.engines >= 2 ? 'fuselage-side' : 'buried';
  }
  if (spec.role === 'ga') return 'tail-mounted';
  return 'wing-pylon';
}

function gearLayoutFor(spec: AircraftSpec, prop: boolean): GearLayout {
  if (TAILDRAGGER_TYPES.has(spec.id)) return 'taildragger';
  if (prop && spec.year < 1946 && spec.role !== 'ga') return 'taildragger';
  return 'tricycle';
}

function tailLayoutFor(spec: AircraftSpec): TailLayout {
  if (DELTA_TAILLESS_TYPES.has(spec.id) || OGEE_DELTA_TYPES.has(spec.id)) return 'none';
  if (TWIN_FIN_TYPES.has(spec.id)) return 'twin-fin';
  if (TAIL_T_TYPES.has(spec.id)) return 't-tail';
  if (/727|Trident|VC-?10|Il-62|Tu-134|Tu-154|DC-9|Boeing 717|Vanguard|One-Eleven/i.test(spec.short)) {
    return 't-tail';
  }
  if (/Bonanza|V-tail|Viking/i.test(spec.short)) return 'v-tail';
  if (/Tornado|Jaguar|Alpha Jet/i.test(spec.short)) return 'cruciform';
  if (spec.role === 'ga' && spec.thrustKN > 0) return 't-tail'; // business jets
  return 'conventional';
}

function tankLayoutFor(spec: AircraftSpec): string {
  if (spec.role === 'airliner' || spec.role === 'bomber') return 'centreline + wing tanks';
  if (spec.role === 'ga') return 'wing tanks';
  return 'fuselage tanks';
}

function avionicsSuiteFor(spec: AircraftSpec): string {
  if (STEALTH_AVIONICS_TYPES.has(spec.id)) return 'integrated low-observable';
  if (spec.role === 'recon') return 'reconnaissance';
  if (spec.year < 1946) return 'basic analog';
  if (spec.year < 1970) return 'analog';
  if (spec.year < 1995) return 'digital';
  return 'glass-cockpit';
}

function propellerBladesFor(spec: AircraftSpec): { blades: number; contraRotating: boolean } {
  if (spec.id === 'tu95') return { blades: 8, contraRotating: true };
  if (spec.id === 'a400m') return { blades: 8, contraRotating: false };
  if (spec.role === 'ga') return { blades: spec.mtow > 4000 ? 3 : 2, contraRotating: false };
  if (spec.role === 'fighter' || spec.role === 'attack') {
    return { blades: spec.year >= 1943 ? 4 : 3, contraRotating: false };
  }
  if (spec.mtow > 60000) return { blades: 4, contraRotating: false };
  return { blades: spec.engines >= 2 && spec.mtow < 45000 ? 3 : 4, contraRotating: false };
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

  const planform = wingPlanformFor(spec);
  const sweepDeg = renderSweepFor(spec);
  const variableSweep = VARIABLE_SWEEP_TYPES.has(spec.id);
  const flyingWing = FLYING_WING_TYPES.has(spec.id);
  const wingPosition = wingPositionFor(spec);
  const intake = intakeFor(spec, prop);
  const engineMount = engineMountFor(spec, prop);
  const gearLayout = gearLayoutFor(spec, prop);
  const tailLayout = tailLayoutFor(spec);
  const tankLayout = tankLayoutFor(spec);
  const avionicsSuite = avionicsSuiteFor(spec);
  const taperRatio =
    planform === 'ogee'
      ? 0.32
      : planform === 'delta'
        ? flyingWing
          ? 0.22
          : 0.3
        : planform === 'elliptical'
          ? 0.38
          : variableSweep
            ? 0.32
            : spec.sweep >= 25
              ? 0.4
              : spec.sweep > 0
                ? 0.52
                : 0.66;
  const wingLabel = flyingWing
    ? 'flying wing'
    : planform === 'ogee'
      ? 'ogée delta wing'
      : planform === 'delta'
        ? 'delta wing'
        : planform === 'elliptical'
          ? 'elliptical wing'
          : variableSweep
            ? 'variable-sweep wing'
            : spec.sweep >= 25
              ? 'swept wing'
              : 'straight wing';
  const wingTrait = flyingWing
    ? 'Tailless flying-wing planform: lift, pitch and roll all come from this one surface.'
    : planform === 'ogee'
      ? 'Ogée (drooped-snoot) delta planform, shaped to delay drag rise at supersonic speed.'
      : planform === 'elliptical'
        ? 'Elliptical planform: chord follows an ellipse so lift is near-optimally distributed along the span.'
        : planform === 'delta'
          ? 'Delta planform: a triangular wing with high sweep, built for supersonic dash.'
          : variableSweep
            ? 'Variable-geometry wing, shown at a mid-sweep setting; the real mechanism sweeps it for speed and spreads it for landing.'
            : spec.sweep === 0 && !prop
              ? 'Planform inferred from role and era (registry sweep is unstated).'
              : 'Planform inferred from role and era.';

  const parts: PartSpec[] = [
    {
      suffix: 'wing',
      category: 'wings',
      label: wingLabel,
      massKg: empty * 0.12,
      properties: {
        geometryKind: 'wing',
        spanM: spec.span,
        rootChordM: round(chord * 1.25),
        taperRatio,
        sweepDeg,
        dihedralDeg:
          planform === 'delta' || planform === 'ogee' || flyingWing
            ? 2
            : wingPosition === 'high'
              ? 2
              : spec.role === 'airliner'
                ? 6
                : spec.role === 'bomber'
                  ? 3
                  : 4,
        thicknessRatio:
          planform === 'delta' || planform === 'ogee'
            ? 0.09
            : spec.role === 'fighter' && sweepDeg >= 40
              ? 0.085
              : spec.role === 'fighter'
                ? 0.1
                : prop && spec.year < 1946
                  ? 0.13
                  : 0.12,
        sourceWingAreaM2: spec.wingArea,
        surfaceArea: { value: spec.wingArea, unit: 'm²' },
        maxLiftCoefficient: spec.role === 'fighter' ? 1.8 : spec.role === 'ga' ? 1.6 : 1.5,
        zeroLiftDragCoefficient:
          spec.role === 'fighter' ? 0.024 : spec.role === 'airliner' ? 0.028 : 0.035,
        aspectRatio: round((spec.span * spec.span) / Math.max(spec.wingArea, 1), 2),
        winglets: spec.role === 'airliner' && spec.year >= 1995,
        planform,
        variableSweep,
        wingPosition,
        canards: CANARD_TYPES.has(spec.id),
        slats:
          spec.role === 'airliner' ||
          spec.role === 'transport' ||
          ((spec.role === 'fighter' || spec.role === 'attack') && !prop) ||
          SLATTED_WW2_TYPES.has(spec.id),
        spoilers: spec.role === 'airliner' || spec.role === 'transport',
        hardpoints: spec.role === 'fighter' || spec.role === 'attack' || spec.role === 'recon'
      },
      description: `${spec.short} ${wingLabel}: ${spec.span} m span, ${spec.wingArea} m² area, ${sweepDeg}° sweep (approx). ${wingTrait}`
    },
    {
      suffix: 'fuselage',
      category: 'fuselage',
      label:
        intake === 'nose'
          ? 'nose-intake fuselage'
          : intake === 'chin'
            ? 'chin-intake fuselage'
            : intake === 'side'
              ? 'side-intake fuselage'
              : flyingWing
                ? 'blended flying-wing body'
                : spec.role === 'ga'
                  ? 'cabin fuselage'
                  : 'fuselage',
      massKg: empty * 0.3,
      properties: {
        geometryKind: 'fuselage',
        lengthM: spec.length,
        radiusM: bodyRadius,
        intake,
        bodyStyle: flyingWing
          ? 'blended'
          : spec.role === 'fighter' || spec.role === 'attack'
            ? 'slender'
            : spec.role === 'ga'
              ? 'cabin'
              : prop && spec.year < 1946
                ? 'legacy'
                : 'tube',
        ventralFins: spec.role === 'fighter' && spec.year >= 1974
      },
      description: `${spec.short} fuselage: ${spec.length} m length. ${
        intake === 'nose'
          ? 'Air enters through the nose intake ahead of the compressor.'
          : intake === 'chin'
            ? 'Air enters through the ventral chin intake below the nose.'
            : intake === 'side'
              ? 'Air enters through paired intakes on the fuselage sides.'
            : flyingWing
              ? 'A blended lifting body — there is no separate fuselage tube.'
              : 'Engines are podded or buried elsewhere; the fuselage carries no intake.'
      } Provides all attachment interfaces. Intake arrangement inferred from type and era.`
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
        },
        engineMount,
        nozzleKind:
          spec.role === 'vtol'
            ? 'vectored-thrust'
            : prop
              ? 'piston/turboprop shaft'
              : spec.role === 'fighter' && spec.year >= 1955
                ? 'afterburning turbojet/fan'
                : 'turbofan'
      },
      description: `${spec.engines} × ${spec.engine}, about ${spec.thrustKN || 'n/a'} kN each (approx). Mounted ${engineMount.replace('-', ' ')} on the airframe.`
    },
    {
      suffix: 'gear',
      category: 'landing-gear',
      label:
        gearLayout === 'taildragger'
          ? 'taildragger landing gear'
          : spec.mtow > 90000
            ? 'bogie landing gear'
            : 'tricycle landing gear',
      massKg: empty * 0.06,
      properties: {
        geometryKind: 'landing-gear',
        count: 3,
        bogie: spec.mtow > 90000,
        bogieAxles: SIX_WHEEL_BOGIE_TYPES.has(spec.id) ? 3 : 2,
        gearLayout
      },
      description:
        gearLayout === 'taildragger'
          ? `${spec.short} taildragger gear: two main wheels ahead of the centre of gravity and a small tailwheel aft — it sits nose-up on the ground.`
          : spec.mtow > 90000
            ? `${spec.short} heavy tricycle gear with ${SIX_WHEEL_BOGIE_TYPES.has(spec.id) ? 'six-wheel' : 'four-wheel'} bogie trucks on the mains.`
            : `${spec.short} tricycle landing gear: steerable nose wheel plus two mains. Layout inferred from role and era.`
    },
    {
      suffix: 'tail',
      category: 'control-surfaces',
      label:
        tailLayout === 'none'
          ? 'tailless airframe (no tail)'
          : tailLayout === 'twin-fin'
            ? 'twin-fin tailplane and fins'
            : tailLayout === 't-tail'
              ? 'T-tail empennage'
              : tailLayout === 'v-tail'
                ? 'V-tail empennage'
                : tailLayout === 'cruciform'
                  ? 'cruciform tail'
                  : 'tailplane and fin',
      massKg: empty * 0.05,
      properties: {
        geometryKind: 'tail',
        spanM: round(spec.span * 0.34),
        rootChordM: round(chord * 0.85),
        taperRatio: tailLayout === 'twin-fin' ? 0.45 : 0.5,
        sweepDeg: spec.sweep ? Math.min(55, spec.sweep + 12) : 18,
        dihedralDeg: 6,
        thicknessRatio: 0.1,
        tailLayout
      },
      description:
        tailLayout === 'none'
          ? `${spec.short} is tailless: pitch control comes from elevons on the wing itself, so there are no separate tail surfaces to fit.`
          : tailLayout === 'twin-fin'
            ? `${spec.short} twin-fin tail: two canted fins keep the rudders in clean airflow at high angle of attack.`
            : `${spec.short} ${tailLayout} tail surfaces, scaled from the reference wing.`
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
        radiusM: round(bodyRadius * 0.55),
        tankLayout
      },
      description: `${spec.short} fuel system (${tankLayout}): ${tankLayout === 'wing tanks' ? 'fuel is carried mainly in the wings, close to the centre of gravity.' : tankLayout === 'centreline + wing tanks' ? 'fuel is shared between the centre section and the wings.' : 'fuel is carried in fuselage tanks around the centre of gravity.'} Represented as a bounded tank volume.`
    },
    {
      suffix: 'avionics',
      category: 'avionics',
      label: `${avionicsSuite} avionics bay`,
      massKg: empty * 0.025,
      properties: {
        geometryKind: 'avionics',
        lengthM: round(Math.min(1.2, spec.length * 0.07)),
        suite: avionicsSuite,
        bayCount:
          spec.role === 'recon' || spec.role === 'bomber' ? 3 : spec.role === 'ga' ? 1 : 2
      },
      description: `${spec.short} avionics bay (${avionicsSuite} suite, inferred from era and role; not a representation of a specific system).`
    }
  ];

  if (prop) {
    const { blades, contraRotating } = propellerBladesFor(spec);
    parts.push({
      suffix: 'prop',
      category: 'propellers',
      label: contraRotating
        ? `contra-rotating propellers (${spec.engine})`
        : `propeller (${spec.engine})`,
      massKg: empty * 0.025,
      properties: {
        geometryKind: 'propeller',
        blades,
        contraRotating,
        radiusM: round(Math.min(2.6, spec.span * 0.18))
      },
      description: contraRotating
        ? `Twin contra-rotating ${blades}-blade propellers matched to the ${spec.engine} — two shafts turning opposite ways on one nacelle.`
        : `Propeller matched to ${spec.engine}; ${blades}-blade count inferred from class.`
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
    tags: [
      spec.role,
      spec.country,
      String(spec.year),
      spec.short,
      spec.id,
      part.suffix,
      ...Object.values(part.properties).filter(
        (value): value is string =>
          typeof value === 'string' && value !== spec.engine && value !== spec.short
      )
    ]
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
 * Baseline airframe: a mixed-section demonstrator. No single aircraft owns
 * this build — each section comes from a type whose part is distinctive
 * (Spitfire elliptical wing and framed cockpit, Cessna cabin and tricycle
 * gear, 737 tail, F-16 engine, A320 fuel system, F-35 avionics), so the
 * first thing a user sees is that every component has its own source.
 * Coherent single-type builds are available as presets. Built through the
 * same placement code the UI uses, so attachments are valid.
 */
export function createInitialAircraft(
  now: string = new Date().toISOString()
): AircraftConfiguration {
  let configuration: AircraftConfiguration = {
    schemaVersion: CONFIG_SCHEMA_VERSION,
    id: 'flly-real-1',
    name: 'Mixed-section demonstrator',
    description:
      'Each section comes from a different real aircraft — Spitfire wing and cockpit, Cessna fuselage, tail and gear, F-16 engine. Swap any section, or load a coherent preset aircraft.',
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
    ['real-fuse', 'c172-fuselage'],
    ['real-wing', 'spitfire-wing'],
    ['real-engine', 'f16-engine'],
    ['real-gear', 'c172-gear'],
    ['real-tail', 'c172-tail'],
    ['real-cockpit', 'spitfire-cockpit'],
    ['real-fuel', 'a320-fuel'],
    ['real-avionics', 'f35-avionics']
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
