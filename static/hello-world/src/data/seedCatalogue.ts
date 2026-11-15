import type {
  AircraftConfiguration,
  CatalogueRecord,
  ComponentCategory,
  DataProvenance
} from '../types/aerospace.ts';
import { CONFIG_SCHEMA_VERSION, addComponent } from '../domain/configuration.ts';

/**
 * Illustrative seed catalogue.
 *
 * Every record here is an educational placeholder, not a manufacturer
 * specification. The only external reference is the NACA 0012 airfoil
 * definition, which is public domain and definitional; every mass, area, and
 * coefficient attached to it is still a FLLY estimate.
 *
 * Records are deliberately small in number. Phase 03 demonstrates structure:
 * provenance, record versioning, licensing, correction history, attachment
 * interfaces, and editable parameters.
 */

const ILLUSTRATIVE: DataProvenance = {
  sourceId: 'flly-illustrative-2026',
  sourceTitle: 'FLLY illustrative engineering dataset',
  organization: 'FLLY',
  verificationStatus: 'estimated',
  notes: 'Educational placeholder values, not manufacturer data.'
};

function illustrative(notes?: string): DataProvenance {
  return { ...ILLUSTRATIVE, notes: notes ?? ILLUSTRATIVE.notes };
}

const NACA_AIRFOIL: DataProvenance = {
  sourceId: 'naca-report-824',
  sourceTitle: 'Summary of Airfoil Data, NACA Report 824',
  organization: 'National Advisory Committee for Aeronautics',
  verificationStatus: 'secondary-source',
  notes:
    'Public-domain airfoil definition. The 12% thickness is definitional; performance coefficients in this record are FLLY estimates, not values extracted from the report.'
};

const FLLY_LICENSE = {
  license: 'CC0-1.0',
  attribution: 'FLLY illustrative dataset',
  redistribution: 'allowed' as const
};

const FUSELAGE_ATTACHMENTS = [
  {
    id: 'fuse-wing-carrythrough',
    label: 'Wing carry-through',
    kind: 'wing-root' as const,
    accepts: ['wing-root' as const],
    position: { x: 0.5, y: -0.2, z: 0 }
  },
  {
    id: 'fuse-engine-port',
    label: 'Port engine mount',
    kind: 'engine-mount' as const,
    accepts: ['engine-mount' as const],
    position: { x: 0, y: -0.9, z: 3.0 }
  },
  {
    id: 'fuse-engine-starboard',
    label: 'Starboard engine mount',
    kind: 'engine-mount' as const,
    accepts: ['engine-mount' as const],
    position: { x: 0, y: -0.9, z: -3.0 }
  },
  {
    id: 'fuse-nose-gear',
    label: 'Nose gear bay',
    kind: 'landing-gear-mount' as const,
    accepts: ['landing-gear-mount' as const],
    position: { x: 4.6, y: -1.2, z: 0 }
  },
  {
    id: 'fuse-main-gear-port',
    label: 'Port main gear bay',
    kind: 'landing-gear-mount' as const,
    accepts: ['landing-gear-mount' as const],
    position: { x: -0.5, y: -1.3, z: 1.4 }
  },
  {
    id: 'fuse-main-gear-starboard',
    label: 'Starboard main gear bay',
    kind: 'landing-gear-mount' as const,
    accepts: ['landing-gear-mount' as const],
    position: { x: -0.5, y: -1.3, z: -1.4 }
  },
  {
    id: 'fuse-tail-cone',
    label: 'Tail cone',
    kind: 'tail-mount' as const,
    accepts: ['tail-mount' as const],
    position: { x: -6.5, y: 1.0, z: 0 }
  },
  {
    id: 'fuse-fuel-bay',
    label: 'Fuel bay',
    kind: 'fuel-bay' as const,
    accepts: ['fuel-bay' as const],
    position: { x: -1.0, y: -0.4, z: 0 }
  },
  {
    id: 'fuse-avionics-bay',
    label: 'Avionics bay',
    kind: 'avionics-bay' as const,
    accepts: ['avionics-bay' as const],
    position: { x: 5.6, y: 0.2, z: 0 }
  },
  {
    id: 'fuse-prop-shaft',
    label: 'Propeller shaft',
    kind: 'propeller-mount' as const,
    accepts: ['propeller-mount' as const],
    position: { x: 7.6, y: 0, z: 0 }
  }
];

const WIDEBODY_ATTACHMENTS = [
  {
    id: 'wb-wing-carrythrough',
    label: 'Wing carry-through',
    kind: 'wing-root' as const,
    accepts: ['wing-root' as const],
    position: { x: 1.0, y: -0.3, z: 0 }
  },
  {
    id: 'wb-engine-port',
    label: 'Port engine pylon',
    kind: 'engine-mount' as const,
    accepts: ['engine-mount' as const],
    position: { x: 0.4, y: -1.3, z: 4.6 }
  },
  {
    id: 'wb-engine-starboard',
    label: 'Starboard engine pylon',
    kind: 'engine-mount' as const,
    accepts: ['engine-mount' as const],
    position: { x: 0.4, y: -1.3, z: -4.6 }
  },
  {
    id: 'wb-tail-cone',
    label: 'Tail cone',
    kind: 'tail-mount' as const,
    accepts: ['tail-mount' as const],
    position: { x: -8.6, y: 1.4, z: 0 }
  },
  {
    id: 'wb-nose-gear',
    label: 'Nose gear bay',
    kind: 'landing-gear-mount' as const,
    accepts: ['landing-gear-mount' as const],
    position: { x: 6.0, y: -1.7, z: 0 }
  },
  {
    id: 'wb-main-gear-port',
    label: 'Port main gear bay',
    kind: 'landing-gear-mount' as const,
    accepts: ['landing-gear-mount' as const],
    position: { x: 0, y: -1.8, z: 2.0 }
  },
  {
    id: 'wb-fuel-bay',
    label: 'Centre fuel bay',
    kind: 'fuel-bay' as const,
    accepts: ['fuel-bay' as const],
    position: { x: -2.0, y: -0.7, z: 0 }
  },
  {
    id: 'wb-avionics-bay',
    label: 'Forward avionics bay',
    kind: 'avionics-bay' as const,
    accepts: ['avionics-bay' as const],
    position: { x: 7.4, y: 0.3, z: 0 }
  }
];

export const SEED_CATALOGUE: CatalogueRecord[] = [
  {
    id: 'wing-naca-0012',
    category: 'wings',
    name: 'NACA 0012 reference wing',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-WING-01',
    description:
      'Rectangular reference wing using the public-domain NACA 0012 section. Geometry and aerodynamic coefficients are educational estimates, not a manufacturer specification.',
    mass: { value: 350, unit: 'kg' },
    dimensions: {
      length: { value: 2.1, unit: 'm' },
      width: { value: 11.5, unit: 'm' }
    },
    engineeringProperties: {
      aspectRatio: 7.2,
      surfaceArea: { value: 24.1, unit: 'm²' },
      maxLiftCoefficient: 1.6,
      zeroLiftDragCoefficient: 0.021
    },
    editableParameters: [
      'surfaceArea',
      'maxLiftCoefficient',
      'zeroLiftDragCoefficient',
      'aspectRatio'
    ],
    provenance: [NACA_AIRFOIL, illustrative('Mass and aerodynamic coefficients are placeholders.')],
    verificationStatus: 'estimated',
    recordVersion: '1.1.0',
    licensing: {
      license: 'Public domain airfoil definition / CC0-1.0 record values',
      attribution: 'NACA Report 824 for the airfoil definition; FLLY for estimated values',
      redistribution: 'allowed'
    },
    corrections: [
      {
        date: '2026-10-14',
        summary:
          'Clarified that aerodynamic coefficients are illustrative estimates rather than values extracted from the NACA report.',
        previousValue: 'Labelled as reference data',
        newValue: 'Labelled as estimated'
      }
    ],
    tags: ['naca', 'reference', 'rectangular', 'educational']
  },
  {
    id: 'wing-laminar-lr02',
    category: 'wings',
    name: 'Laminar-flow research wing',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-WING-02',
    description:
      'Higher-aspect-ratio research wing intended to show how a second wing record differs in mass, area, and coefficients. All values are educational estimates.',
    mass: { value: 410, unit: 'kg' },
    dimensions: {
      length: { value: 1.9, unit: 'm' },
      width: { value: 15.2, unit: 'm' }
    },
    engineeringProperties: {
      aspectRatio: 10.4,
      surfaceArea: { value: 28.4, unit: 'm²' },
      maxLiftCoefficient: 1.45,
      zeroLiftDragCoefficient: 0.017
    },
    editableParameters: ['surfaceArea', 'maxLiftCoefficient', 'zeroLiftDragCoefficient'],
    provenance: [illustrative()],
    verificationStatus: 'estimated',
    recordVersion: '1.0.0',
    licensing: FLLY_LICENSE,
    tags: ['laminar', 'research', 'high-aspect-ratio']
  },
  {
    id: 'fuselage-standard-tub',
    category: 'fuselage',
    name: 'Composite fuselage tube',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-FUSE-01',
    description:
      'Single-aisle composite fuselage concept with an integrated cockpit and cabin volume. It is the structural root for attached parts. Values are educational estimates.',
    mass: { value: 1200, unit: 'kg' },
    dimensions: {
      length: { value: 14.5, unit: 'm' },
      diameter: { value: 1.8, unit: 'm' }
    },
    engineeringProperties: {
      maxPayload: { value: 2500, unit: 'kg' },
      dragCoefficientBody: 0.04
    },
    editableParameters: ['maxPayload', 'dragCoefficientBody'],
    attachments: FUSELAGE_ATTACHMENTS,
    provenance: [illustrative()],
    verificationStatus: 'estimated',
    recordVersion: '1.2.0',
    licensing: FLLY_LICENSE,
    corrections: [
      {
        date: '2026-09-30',
        summary: 'Corrected the transcribed cabin diameter in the illustrative record.',
        previousValue: '1.9 m',
        newValue: '1.8 m'
      }
    ],
    tags: ['narrowbody', 'composite', 'root']
  },
  {
    id: 'fuselage-widebody-wb01',
    category: 'fuselage',
    name: 'Widebody fuselage concept',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-FUSE-02',
    description:
      'Twin-aisle fuselage concept with a larger payload and longer tail arm. Values are educational estimates and are not tied to any real airframe.',
    mass: { value: 1650, unit: 'kg' },
    dimensions: {
      length: { value: 19.4, unit: 'm' },
      diameter: { value: 3.2, unit: 'm' }
    },
    engineeringProperties: {
      maxPayload: { value: 5200, unit: 'kg' },
      dragCoefficientBody: 0.042
    },
    editableParameters: ['maxPayload', 'dragCoefficientBody'],
    attachments: WIDEBODY_ATTACHMENTS,
    provenance: [illustrative()],
    verificationStatus: 'estimated',
    recordVersion: '1.0.0',
    licensing: FLLY_LICENSE,
    tags: ['widebody', 'twin-aisle', 'root']
  },
  {
    id: 'engine-turbofan-tf50',
    category: 'engines',
    name: 'High-bypass turbofan concept',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-ENG-01',
    description:
      'Twin-spool high-bypass turbofan concept for medium-range studies. Thrust, mass, and fuel flow are educational estimates and deliberately simplified.',
    mass: { value: 850, unit: 'kg' },
    dimensions: {
      diameter: { value: 1.4, unit: 'm' },
      length: { value: 2.8, unit: 'm' }
    },
    engineeringProperties: {
      maxThrust: { value: 45000, unit: 'N' },
      bypassRatio: 5.1,
      specificFuelConsumption: { value: 0.061, unit: 'kg/(kN·s)' }
    },
    editableParameters: ['maxThrust', 'bypassRatio', 'specificFuelConsumption'],
    provenance: [illustrative()],
    verificationStatus: 'estimated',
    recordVersion: '1.0.1',
    licensing: FLLY_LICENSE,
    corrections: [
      {
        date: '2026-10-02',
        summary: 'Corrected an arithmetic transcription error in the illustrative fuel-flow estimate.',
        previousValue: '0.62 kg/(kN·s)',
        newValue: '0.061 kg/(kN·s)'
      }
    ],
    tags: ['turbofan', 'high-bypass', 'propulsion']
  },
  {
    id: 'engine-turboprop-tp12',
    category: 'engines',
    name: 'Turboprop concept',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-ENG-02',
    description:
      'Free-turbine turboprop concept for regional studies. Shaft power and mass are educational estimates; no manufacturer data is implied.',
    mass: { value: 520, unit: 'kg' },
    dimensions: {
      diameter: { value: 0.8, unit: 'm' },
      length: { value: 2.4, unit: 'm' }
    },
    engineeringProperties: {
      shaftPower: { value: 1800, unit: 'kW' },
      pressureRatio: 14.5,
      specificFuelConsumption: { value: 0.083, unit: 'kg/(kN·s)' }
    },
    editableParameters: ['shaftPower', 'pressureRatio', 'specificFuelConsumption'],
    provenance: [illustrative()],
    verificationStatus: 'estimated',
    recordVersion: '1.0.0',
    licensing: FLLY_LICENSE,
    tags: ['turboprop', 'regional', 'propulsion']
  },
  {
    id: 'landing-gear-tricycle',
    category: 'landing-gear',
    name: 'Retractable tricycle gear',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-GEAR-01',
    description:
      'Hydraulically actuated retractable tricycle gear concept with shock absorbers. Loads and mass are educational estimates.',
    mass: { value: 220, unit: 'kg' },
    engineeringProperties: {
      maxLoadCapacity: { value: 6000, unit: 'kg' },
      dragIncrement: 0.015
    },
    editableParameters: ['maxLoadCapacity', 'dragIncrement'],
    provenance: [illustrative()],
    verificationStatus: 'estimated',
    recordVersion: '1.0.0',
    licensing: FLLY_LICENSE,
    tags: ['tricycle', 'retractable', 'undercarriage']
  },
  {
    id: 'control-surface-tail',
    category: 'control-surfaces',
    name: 'T-tail empennage concept',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-TAIL-01',
    description:
      'Pitch and yaw control surfaces in a T-tail arrangement. Control authority values are educational estimates.',
    mass: { value: 180, unit: 'kg' },
    dimensions: { width: { value: 4.2, unit: 'm' } },
    engineeringProperties: {
      pitchAuthority: 0.85,
      yawAuthority: 0.75
    },
    editableParameters: ['pitchAuthority', 'yawAuthority'],
    provenance: [illustrative()],
    verificationStatus: 'estimated',
    recordVersion: '1.0.0',
    licensing: FLLY_LICENSE,
    tags: ['t-tail', 'empennage', 'stability']
  },
  {
    id: 'propeller-three-blade',
    category: 'propellers',
    name: 'Three-blade propeller concept',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-PROP-01',
    description:
      'Constant-speed three-blade propeller concept. Diameter and thrust coefficient are educational estimates.',
    mass: { value: 42, unit: 'kg' },
    dimensions: { diameter: { value: 2.4, unit: 'm' } },
    engineeringProperties: {
      thrustCoefficient: 0.11,
      bladeCount: 3
    },
    editableParameters: ['thrustCoefficient', 'bladeCount'],
    provenance: [illustrative()],
    verificationStatus: 'estimated',
    recordVersion: '1.0.0',
    licensing: FLLY_LICENSE,
    tags: ['propeller', 'constant-speed']
  },
  {
    id: 'fuel-system-bladder',
    category: 'fuel-systems',
    name: 'Bladder fuel system',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-FUEL-01',
    description:
      'Flexible bladder fuel system. The recorded mass is dry hardware only and excludes fuel; capacity is an educational estimate.',
    mass: { value: 96, unit: 'kg' },
    engineeringProperties: {
      fuelCapacity: { value: 620, unit: 'L' },
      usableFraction: 0.96
    },
    editableParameters: ['fuelCapacity', 'usableFraction'],
    provenance: [illustrative()],
    verificationStatus: 'estimated',
    recordVersion: '1.0.0',
    licensing: FLLY_LICENSE,
    tags: ['fuel', 'bladder', 'dry-mass']
  },
  {
    id: 'avionics-flight-deck',
    category: 'avionics',
    name: 'Integrated flight deck',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-AVI-01',
    description:
      'Integrated flight deck and sensor suite concept. Power draw and mass are educational estimates.',
    mass: { value: 74, unit: 'kg' },
    engineeringProperties: {
      powerDraw: { value: 950, unit: 'W' },
      displayCount: 4
    },
    editableParameters: ['powerDraw', 'displayCount'],
    provenance: [illustrative()],
    verificationStatus: 'estimated',
    recordVersion: '1.0.0',
    licensing: FLLY_LICENSE,
    tags: ['avionics', 'flight-deck', 'sensors']
  }
];

/** Backwards-compatible alias used by the workspace components. */
export const SEED_COMPONENTS = SEED_CATALOGUE;

const BASELINE_PLAN: Array<[instanceId: string, componentId: string]> = [
  ['inst-fuselage', 'fuselage-standard-tub'],
  ['inst-wing', 'wing-naca-0012'],
  ['inst-engine-port', 'engine-turbofan-tf50'],
  ['inst-gear-nose', 'landing-gear-tricycle'],
  ['inst-tail', 'control-surface-tail'],
  ['inst-avionics', 'avionics-flight-deck'],
  ['inst-fuel', 'fuel-system-bladder']
];

/**
 * Builds the baseline configuration through the same placement code the UI
 * uses, so a fresh baseline always has valid attachment references.
 */
export function createInitialAircraft(
  now: string = new Date().toISOString()
): AircraftConfiguration {
  let configuration: AircraftConfiguration = {
    schemaVersion: CONFIG_SCHEMA_VERSION,
    id: 'flly-alpha-1',
    name: 'FLLY Alpha Research Aircraft',
    description:
      'Illustrative baseline configuration for educational flight mechanics and simulation. Values are estimates, not manufacturer data.',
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

  BASELINE_PLAN.forEach(([instanceId, componentId]) => {
    const record = SEED_CATALOGUE.find((entry) => entry.id === componentId);
    if (!record) {
      return;
    }

    configuration = addComponent({
      configuration,
      record,
      catalogue: SEED_CATALOGUE,
      instanceId,
      now
    }).configuration;
  });

  return {
    ...configuration,
    // The assembled baseline is revision 1 of this configuration, not the
    // number of placement steps used to build it.
    version: 1,
    updatedAt: now
  };
}

export const INITIAL_AIRCRAFT: AircraftConfiguration = createInitialAircraft();

export function categoryLabel(category: ComponentCategory): string {
  return category.charAt(0).toUpperCase() + category.slice(1).replace(/-/g, ' ');
}
