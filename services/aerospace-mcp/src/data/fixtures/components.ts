import type { ComponentRecord } from '../../domain/types.js';
import { FLLY_DATASET, NACA_824, fllyEstimate } from './provenance.js';

/**
 * Illustrative component fixtures derived from the FLLY seed catalogue.
 *
 * Every mass, dimension, and coefficient is an FLLY estimate. The NACA 0012
 * airfoil definition is public domain; the coefficients on the record are not
 * extracted from NACA Report 824.
 */

const V = 1 as const;

export const COMPONENT_FIXTURES: ComponentRecord[] = [
  {
    schemaVersion: V,
    recordVersion: '1.1.0',
    id: 'wing-naca-0012',
    recordType: 'component',
    title: 'NACA 0012 reference wing',
    summary:
      'Rectangular reference wing using the public-domain NACA 0012 section. Geometry and aerodynamic coefficients are educational estimates.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-WING-01',
    category: 'wings',
    mass: { value: 350, unit: 'kg' },
    dimensions: {
      length: { value: 2.1, unit: 'm' },
      wingspan: { value: 11.5, unit: 'm' }
    },
    specifications: [
      { key: 'aspectRatio', label: 'Aspect ratio', kind: 'ratio', value: 7.2, unit: '1' },
      { key: 'surfaceArea', label: 'Reference area', kind: 'area', value: 24.1, unit: 'm2' },
      { key: 'maxLiftCoefficient', label: 'Maximum lift coefficient', kind: 'ratio', value: 1.6, unit: '1' },
      { key: 'zeroLiftDragCoefficient', label: 'Zero-lift drag coefficient', kind: 'ratio', value: 0.021, unit: '1' }
    ],
    interfaces: [
      { id: 'wing-root', label: 'Wing root', kind: 'wing-root', accepts: ['wing-root'] }
    ],
    provenance: [NACA_824, fllyEstimate('Mass and aerodynamic coefficients are placeholders.')],
    verificationStatus: 'estimated',
    sourceReferences: ['ref-nasa-glenn-bga', 'ref-naca-824'],
    tags: ['naca', 'reference', 'rectangular', 'educational', 'lift', 'aerodynamics'],
    corrections: [
      {
        date: '2026-10-14',
        summary:
          'Clarified that aerodynamic coefficients are illustrative estimates rather than values extracted from NACA Report 824.',
        previousValue: 'Labelled as reference data',
        newValue: 'Labelled as estimated'
      }
    ]
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'wing-laminar-lr02',
    recordType: 'component',
    title: 'Laminar-flow research wing',
    summary:
      'Higher-aspect-ratio research wing intended to show how a second wing record differs in mass, area, and coefficients. All values are estimates.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-WING-02',
    category: 'wings',
    mass: { value: 410, unit: 'kg' },
    dimensions: {
      length: { value: 1.9, unit: 'm' },
      wingspan: { value: 15.2, unit: 'm' }
    },
    specifications: [
      { key: 'aspectRatio', label: 'Aspect ratio', kind: 'ratio', value: 10.4, unit: '1' },
      { key: 'surfaceArea', label: 'Reference area', kind: 'area', value: 28.4, unit: 'm2' },
      { key: 'maxLiftCoefficient', label: 'Maximum lift coefficient', kind: 'ratio', value: 1.45, unit: '1' },
      { key: 'zeroLiftDragCoefficient', label: 'Zero-lift drag coefficient', kind: 'ratio', value: 0.017, unit: '1' }
    ],
    interfaces: [
      { id: 'wing-root', label: 'Wing root', kind: 'wing-root', accepts: ['wing-root'] }
    ],
    provenance: [fllyEstimate()],
    verificationStatus: 'estimated',
    sourceReferences: ['ref-nasa-glenn-bga'],
    tags: ['laminar', 'research', 'high-aspect-ratio', 'lift', 'aerodynamics'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.2.0',
    id: 'fuselage-standard-tub',
    recordType: 'component',
    title: 'Composite fuselage tube',
    summary:
      'Single-aisle composite fuselage concept with an integrated cockpit and cabin volume. It is the structural root for attached parts.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-FUSE-01',
    category: 'fuselage',
    mass: { value: 1200, unit: 'kg' },
    dimensions: {
      length: { value: 14.5, unit: 'm' },
      diameter: { value: 1.8, unit: 'm' }
    },
    specifications: [
      { key: 'maxPayload', label: 'Maximum payload', kind: 'mass', value: 2500, unit: 'kg' },
      { key: 'dragCoefficientBody', label: 'Body drag coefficient', kind: 'ratio', value: 0.04, unit: '1' }
    ],
    interfaces: [
      { id: 'fuse-wing-carrythrough', label: 'Wing carry-through', kind: 'wing-root', accepts: ['wing-root'] },
      { id: 'fuse-engine-port', label: 'Port engine mount', kind: 'engine-mount', accepts: ['engine-mount'] },
      { id: 'fuse-engine-starboard', label: 'Starboard engine mount', kind: 'engine-mount', accepts: ['engine-mount'] },
      { id: 'fuse-nose-gear', label: 'Nose gear bay', kind: 'landing-gear-mount', accepts: ['landing-gear-mount'] },
      { id: 'fuse-main-gear-port', label: 'Port main gear bay', kind: 'landing-gear-mount', accepts: ['landing-gear-mount'] },
      { id: 'fuse-tail-cone', label: 'Tail cone', kind: 'tail-mount', accepts: ['tail-mount'] },
      { id: 'fuse-avionics-bay', label: 'Avionics bay', kind: 'avionics-bay', accepts: ['avionics-bay'] }
    ],
    provenance: [fllyEstimate()],
    verificationStatus: 'estimated',
    sourceReferences: ['ref-mit-ocw-16-001'],
    tags: ['narrowbody', 'composite', 'root', 'structure', 'mass-properties'],
    corrections: [
      {
        date: '2026-09-30',
        summary: 'Corrected the transcribed cabin diameter in the illustrative record.',
        previousValue: '1.9 m',
        newValue: '1.8 m'
      }
    ]
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'fuselage-widebody-wb01',
    recordType: 'component',
    title: 'Widebody fuselage concept',
    summary:
      'Twin-aisle fuselage concept with a larger payload and longer tail arm. Values are estimates and are not tied to any real airframe.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-FUSE-02',
    category: 'fuselage',
    mass: { value: 1650, unit: 'kg' },
    dimensions: {
      length: { value: 19.4, unit: 'm' },
      diameter: { value: 3.2, unit: 'm' }
    },
    specifications: [
      { key: 'maxPayload', label: 'Maximum payload', kind: 'mass', value: 5200, unit: 'kg' },
      { key: 'dragCoefficientBody', label: 'Body drag coefficient', kind: 'ratio', value: 0.042, unit: '1' }
    ],
    interfaces: [
      { id: 'wb-wing-carrythrough', label: 'Wing carry-through', kind: 'wing-root', accepts: ['wing-root'] },
      { id: 'wb-engine-port', label: 'Port engine pylon', kind: 'engine-mount', accepts: ['engine-mount'] },
      { id: 'wb-engine-starboard', label: 'Starboard engine pylon', kind: 'engine-mount', accepts: ['engine-mount'] },
      { id: 'wb-nose-gear', label: 'Nose gear bay', kind: 'landing-gear-mount', accepts: ['landing-gear-mount'] },
      { id: 'wb-tail-cone', label: 'Tail cone', kind: 'tail-mount', accepts: ['tail-mount'] },
      { id: 'wb-avionics-bay', label: 'Forward avionics bay', kind: 'avionics-bay', accepts: ['avionics-bay'] }
    ],
    provenance: [fllyEstimate()],
    verificationStatus: 'estimated',
    sourceReferences: [],
    tags: ['widebody', 'twin-aisle', 'root', 'structure'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.1',
    id: 'engine-turbofan-tf50',
    recordType: 'component',
    title: 'High-bypass turbofan concept',
    summary:
      'Twin-spool high-bypass turbofan concept for medium-range studies. Thrust, mass, and fuel flow are educational estimates.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-ENG-01',
    category: 'engines',
    mass: { value: 850, unit: 'kg' },
    dimensions: {
      diameter: { value: 1.4, unit: 'm' },
      length: { value: 2.8, unit: 'm' }
    },
    specifications: [
      { key: 'maxThrust', label: 'Maximum thrust', kind: 'force', value: 45000, unit: 'N' },
      { key: 'bypassRatio', label: 'Bypass ratio', kind: 'ratio', value: 5.1, unit: '1' },
      {
        key: 'specificFuelConsumption',
        label: 'Specific fuel consumption',
        kind: 'specific-fuel-consumption',
        value: 0.061,
        unit: 'kg/(kN*s)'
      }
    ],
    interfaces: [
      { id: 'engine-mount', label: 'Engine mount', kind: 'engine-mount', accepts: ['engine-mount'] }
    ],
    provenance: [fllyEstimate()],
    verificationStatus: 'estimated',
    sourceReferences: ['ref-nasa-glenn-bga'],
    tags: ['turbofan', 'high-bypass', 'propulsion', 'thrust'],
    corrections: [
      {
        date: '2026-10-02',
        summary:
          'Corrected an arithmetic transcription error in the illustrative fuel-flow estimate.',
        previousValue: '0.62 kg/(kN*s)',
        newValue: '0.061 kg/(kN*s)'
      }
    ]
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'engine-turboprop-tp12',
    recordType: 'component',
    title: 'Turboprop concept',
    summary:
      'Free-turbine turboprop concept for regional studies. Shaft power and mass are educational estimates; no manufacturer data is implied.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-ENG-02',
    category: 'engines',
    mass: { value: 520, unit: 'kg' },
    dimensions: {
      diameter: { value: 0.8, unit: 'm' },
      length: { value: 2.4, unit: 'm' }
    },
    specifications: [
      { key: 'shaftPower', label: 'Shaft power', kind: 'power', value: 1800, unit: 'kW' },
      { key: 'pressureRatio', label: 'Overall pressure ratio', kind: 'ratio', value: 14.5, unit: '1' },
      {
        key: 'specificFuelConsumption',
        label: 'Specific fuel consumption',
        kind: 'specific-fuel-consumption',
        value: 0.083,
        unit: 'kg/(kN*s)'
      }
    ],
    interfaces: [
      { id: 'engine-mount', label: 'Engine mount', kind: 'engine-mount', accepts: ['engine-mount'] }
    ],
    provenance: [fllyEstimate()],
    verificationStatus: 'estimated',
    sourceReferences: ['ref-nasa-glenn-bga'],
    tags: ['turboprop', 'regional', 'propulsion', 'shaft-power'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'landing-gear-tricycle',
    recordType: 'component',
    title: 'Retractable tricycle gear',
    summary:
      'Hydraulically actuated retractable tricycle gear concept with shock absorbers. Loads and mass are educational estimates.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-GEAR-01',
    category: 'landing-gear',
    mass: { value: 220, unit: 'kg' },
    dimensions: {},
    specifications: [
      { key: 'maxLoadCapacity', label: 'Maximum load capacity', kind: 'mass', value: 6000, unit: 'kg' },
      { key: 'dragIncrement', label: 'Drag increment', kind: 'ratio', value: 0.015, unit: '1' }
    ],
    interfaces: [
      { id: 'gear-mount', label: 'Airframe mount', kind: 'landing-gear-mount', accepts: ['landing-gear-mount'] }
    ],
    provenance: [fllyEstimate()],
    verificationStatus: 'estimated',
    sourceReferences: [],
    tags: ['tricycle', 'retractable', 'undercarriage', 'systems'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'control-surface-tail',
    recordType: 'component',
    title: 'T-tail empennage concept',
    summary:
      'Pitch and yaw control surfaces in a T-tail arrangement. Control authority values are educational estimates.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-TAIL-01',
    category: 'control-surfaces',
    mass: { value: 180, unit: 'kg' },
    dimensions: {
      width: { value: 4.2, unit: 'm' }
    },
    specifications: [
      { key: 'pitchAuthority', label: 'Pitch authority', kind: 'ratio', value: 0.85, unit: '1' },
      { key: 'yawAuthority', label: 'Yaw authority', kind: 'ratio', value: 0.75, unit: '1' }
    ],
    interfaces: [
      { id: 'tail-mount', label: 'Tail mount', kind: 'tail-mount', accepts: ['tail-mount'] }
    ],
    provenance: [fllyEstimate()],
    verificationStatus: 'estimated',
    sourceReferences: [],
    tags: ['t-tail', 'empennage', 'stability', 'control'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'propeller-three-blade',
    recordType: 'component',
    title: 'Three-blade propeller concept',
    summary:
      'Constant-speed three-blade propeller concept. Diameter and thrust coefficient are educational estimates.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-PROP-01',
    category: 'propellers',
    mass: { value: 42, unit: 'kg' },
    dimensions: {
      diameter: { value: 2.4, unit: 'm' }
    },
    specifications: [
      { key: 'thrustCoefficient', label: 'Thrust coefficient', kind: 'ratio', value: 0.11, unit: '1' },
      { key: 'bladeCount', label: 'Blade count', kind: 'count', value: 3, unit: 'count' }
    ],
    interfaces: [
      { id: 'propeller-mount', label: 'Propeller shaft', kind: 'propeller-mount', accepts: ['propeller-mount'] }
    ],
    provenance: [fllyEstimate()],
    verificationStatus: 'estimated',
    sourceReferences: ['ref-nasa-glenn-bga'],
    tags: ['propeller', 'constant-speed', 'propulsion'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'fuel-system-bladder',
    recordType: 'component',
    title: 'Bladder fuel system',
    summary:
      'Flexible bladder fuel system. The recorded mass is dry hardware only and excludes fuel; capacity is an educational estimate.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-FUEL-01',
    category: 'fuel-systems',
    mass: { value: 96, unit: 'kg' },
    dimensions: {},
    specifications: [
      { key: 'fuelCapacity', label: 'Fuel capacity', kind: 'volume', value: 620, unit: 'L' },
      { key: 'usableFraction', label: 'Usable fuel fraction', kind: 'ratio', value: 0.96, unit: '1' }
    ],
    interfaces: [
      { id: 'fuel-bay', label: 'Fuel bay', kind: 'fuel-bay', accepts: ['fuel-bay'] }
    ],
    provenance: [fllyEstimate()],
    verificationStatus: 'estimated',
    sourceReferences: [],
    tags: ['fuel', 'bladder', 'dry-mass', 'systems'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'avionics-flight-deck',
    recordType: 'component',
    title: 'Integrated flight deck',
    summary:
      'Integrated flight deck and sensor suite concept. Power draw and mass are educational estimates.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-AVI-01',
    category: 'avionics',
    mass: { value: 74, unit: 'kg' },
    dimensions: {},
    specifications: [
      { key: 'powerDraw', label: 'Power draw', kind: 'power', value: 950, unit: 'W' },
      { key: 'displayCount', label: 'Display count', kind: 'count', value: 4, unit: 'count' }
    ],
    interfaces: [
      { id: 'avionics-bay', label: 'Avionics bay', kind: 'avionics-bay', accepts: ['avionics-bay'] }
    ],
    provenance: [FLLY_DATASET],
    verificationStatus: 'estimated',
    sourceReferences: [],
    tags: ['avionics', 'flight-deck', 'sensors', 'systems'],
    corrections: []
  }
];
