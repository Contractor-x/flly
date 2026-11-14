import { ComponentRecord, AircraftConfiguration } from '../types/aerospace';

/**
 * Illustrative seed catalogue.
 *
 * These records exist to exercise the workspace and domain model. They are not
 * manufacturer specifications. Masses, coefficients, and performance values are
 * educational estimates until Phase 03 introduces provenance-verified records.
 */
export const SEED_COMPONENTS: ComponentRecord[] = [
  {
    id: 'wing-naca-0012',
    category: 'wings',
    name: 'NACA 0012 reference wing',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-WING-01',
    description:
      'Rectangular reference wing using a NACA 0012 section. Geometry and aerodynamic coefficients are educational estimates, not a manufacturer specification.',
    mass: { value: 350, unit: 'kg' },
    dimensions: { length: { value: 2.1, unit: 'm' }, width: { value: 11.5, unit: 'm' } },
    engineeringProperties: {
      aspectRatio: 7.2,
      surfaceArea: 24.1,
      maxLiftCoefficient: 1.6,
      zeroLiftDragCoefficient: 0.021
    },
    provenance: [
      {
        sourceId: 'seed-flly-wing-001',
        sourceTitle: 'FLLY illustrative seed dataset',
        organization: 'FLLY',
        verificationStatus: 'estimated'
      }
    ],
    verificationStatus: 'estimated'
  },
  {
    id: 'fuselage-standard-tub',
    category: 'fuselage',
    name: 'Composite fuselage tube',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-FUSE-01',
    description:
      'Single-aisle composite fuselage concept with an integrated cockpit and cabin volume. Values are educational estimates.',
    mass: { value: 1200, unit: 'kg' },
    dimensions: { length: { value: 14.5, unit: 'm' }, diameter: { value: 1.8, unit: 'm' } },
    engineeringProperties: {
      maxPayload: 2500,
      dragCoefficientBody: 0.04
    },
    provenance: [
      {
        sourceId: 'seed-flly-fuselage-001',
        sourceTitle: 'FLLY illustrative seed dataset',
        organization: 'FLLY',
        verificationStatus: 'estimated'
      }
    ],
    verificationStatus: 'estimated'
  },
  {
    id: 'engine-turbofan-tf50',
    category: 'engines',
    name: 'High-bypass turbofan concept',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-ENG-01',
    description:
      'Twin-spool high-bypass turbofan concept for medium-range aircraft studies. Thrust and mass are educational estimates.',
    mass: { value: 850, unit: 'kg' },
    dimensions: { diameter: { value: 1.4, unit: 'm' }, length: { value: 2.8, unit: 'm' } },
    engineeringProperties: {
      maxThrust: 45000,
      bypassRatio: 5.1,
      specificFuelConsumption: 0.62
    },
    provenance: [
      {
        sourceId: 'seed-flly-engine-001',
        sourceTitle: 'FLLY illustrative seed dataset',
        organization: 'FLLY',
        verificationStatus: 'estimated'
      }
    ],
    verificationStatus: 'estimated'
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
      maxLoadCapacity: 6000,
      dragIncrement: 0.015
    },
    provenance: [
      {
        sourceId: 'seed-flly-gear-001',
        sourceTitle: 'FLLY illustrative seed dataset',
        organization: 'FLLY',
        verificationStatus: 'estimated'
      }
    ],
    verificationStatus: 'estimated'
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
    provenance: [
      {
        sourceId: 'seed-flly-tail-001',
        sourceTitle: 'FLLY illustrative seed dataset',
        organization: 'FLLY',
        verificationStatus: 'estimated'
      }
    ],
    verificationStatus: 'estimated'
  }
];

export const INITIAL_AIRCRAFT: AircraftConfiguration = {
  id: 'flly-alpha-1',
  name: 'FLLY Alpha Research Aircraft',
  description:
    'Illustrative baseline configuration for educational flight mechanics and simulation.',
  components: [
    {
      instanceId: 'inst-1',
      componentId: 'fuselage-standard-tub',
      name: 'Composite fuselage tube',
      category: 'fuselage',
      mass: { value: 1200, unit: 'kg' },
      position: { x: 0, y: 0, z: 0 },
      overrides: []
    },
    {
      instanceId: 'inst-2',
      componentId: 'wing-naca-0012',
      name: 'NACA 0012 reference wing',
      category: 'wings',
      mass: { value: 350, unit: 'kg' },
      position: { x: 0.5, y: 0.2, z: 0 },
      overrides: []
    },
    {
      instanceId: 'inst-3',
      componentId: 'engine-turbofan-tf50',
      name: 'High-bypass turbofan concept',
      category: 'engines',
      mass: { value: 850, unit: 'kg' },
      position: { x: -3.0, y: -0.1, z: 0 },
      overrides: []
    },
    {
      instanceId: 'inst-4',
      componentId: 'landing-gear-tricycle',
      name: 'Retractable tricycle gear',
      category: 'landing-gear',
      mass: { value: 220, unit: 'kg' },
      position: { x: 0, y: -1.2, z: 0 },
      overrides: []
    },
    {
      instanceId: 'inst-5',
      componentId: 'control-surface-tail',
      name: 'T-tail empennage concept',
      category: 'control-surfaces',
      mass: { value: 180, unit: 'kg' },
      position: { x: -6.5, y: 1.0, z: 0 },
      overrides: []
    }
  ],
  totalMass: { value: 2800, unit: 'kg' },
  centreOfGravity: {
    x: { value: -0.42, unit: 'm' },
    y: { value: 0.05, unit: 'm' },
    z: { value: 0.0, unit: 'm' }
  },
  version: 1,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};
