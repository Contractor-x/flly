import type { ComponentRecord } from '../../domain/types.js';
import { component, spec } from './component-helpers.js';
import { FLLY_DATASET, NACA_824, fllyEstimate } from './provenance.js';
import { AIRFRAME_COMPONENTS } from './components-airframes.js';
import { PROPULSION_COMPONENTS } from './components-propulsion.js';
import { SYSTEM_COMPONENTS } from './components-systems.js';

/**
 * Core component fixtures derived from the original FLLY seed catalogue, plus
 * the expanded airframe, propulsion, and systems catalogues.
 *
 * Every mass, dimension, and coefficient is an FLLY estimate unless the
 * provenance says otherwise. The NACA 0012 airfoil definition is public
 * domain; the coefficients on the record are not extracted from NACA 824.
 */

const core = (input: Parameters<typeof component>[0]): ComponentRecord => component(input);

export const CORE_COMPONENTS: ComponentRecord[] = [
  core({
    recordVersion: '1.2.0',
    id: 'wing-naca-0012',
    title: 'NACA 0012 reference wing',
    summary:
      'Rectangular reference wing using the public-domain NACA 0012 section. Geometry and aerodynamic coefficients are educational estimates.',
    model: 'EDU-WING-01',
    category: 'wings',
    mass: { value: 350, unit: 'kg' },
    dimensions: { length: { value: 2.1, unit: 'm' }, wingspan: { value: 11.5, unit: 'm' } },
    specifications: [
      spec('aspectRatio', 'Aspect ratio', 'ratio', 7.2, '1'),
      spec('surfaceArea', 'Reference area', 'area', 24.1, 'm2'),
      spec('maxLiftCoefficient', 'Maximum lift coefficient', 'ratio', 1.6, '1'),
      spec('zeroLiftDragCoefficient', 'Zero-lift drag coefficient', 'ratio', 0.021, '1')
    ],
    interfaces: [{ id: 'wing-root', label: 'Wing root', kind: 'wing-root', accepts: ['wing-root'] }],
    provenance: [NACA_824, fllyEstimate('Mass and aerodynamic coefficients are placeholders.')],
    sourceReferences: ['ref-nasa-glenn-bga', 'ref-naca-824'],
    tags: ['naca', 'reference', 'rectangular', 'educational', 'lift', 'aerodynamics'],
    corrections: [
      {
        date: '2026-11-16',
        summary:
          'Reconfirmed that aerodynamic coefficients are illustrative estimates rather than values extracted from NACA Report 824. Record version bumped with the schema-2 migration.',
        previousValue: 'Schema 1 record',
        newValue: 'Schema 2 record, identical estimates'
      }
    ]
  }),
  core({
    recordVersion: '1.1.0',
    id: 'wing-laminar-lr02',
    title: 'Laminar-flow research wing',
    summary:
      'Higher-aspect-ratio research wing intended to show how a second wing record differs in mass, area, and coefficients. All values are estimates.',
    model: 'EDU-WING-02',
    category: 'wings',
    mass: { value: 410, unit: 'kg' },
    dimensions: { length: { value: 1.9, unit: 'm' }, wingspan: { value: 15.2, unit: 'm' } },
    specifications: [
      spec('aspectRatio', 'Aspect ratio', 'ratio', 10.4, '1'),
      spec('surfaceArea', 'Reference area', 'area', 28.4, 'm2'),
      spec('maxLiftCoefficient', 'Maximum lift coefficient', 'ratio', 1.45, '1'),
      spec('zeroLiftDragCoefficient', 'Zero-lift drag coefficient', 'ratio', 0.017, '1')
    ],
    interfaces: [{ id: 'wing-root', label: 'Wing root', kind: 'wing-root', accepts: ['wing-root'] }],
    provenance: [fllyEstimate()],
    sourceReferences: ['ref-nasa-glenn-bga'],
    tags: ['laminar', 'research', 'high-aspect-ratio', 'lift', 'aerodynamics']
  }),
  core({
    recordVersion: '1.3.0',
    id: 'fuselage-standard-tub',
    title: 'Composite fuselage tube',
    summary:
      'Single-aisle composite fuselage concept with an integrated cockpit and cabin volume. It is the structural root for attached parts.',
    model: 'EDU-FUSE-01',
    category: 'fuselage',
    mass: { value: 1200, unit: 'kg' },
    dimensions: { length: { value: 14.5, unit: 'm' }, diameter: { value: 1.8, unit: 'm' } },
    specifications: [
      spec('maxPayload', 'Maximum payload', 'mass', 2500, 'kg'),
      spec('dragCoefficientBody', 'Body drag coefficient', 'ratio', 0.04, '1')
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
  }),
  core({
    recordVersion: '1.1.0',
    id: 'fuselage-widebody-wb01',
    title: 'Widebody fuselage concept',
    summary:
      'Twin-aisle fuselage concept with a larger payload and longer tail arm. Values are estimates and are not tied to any real airframe.',
    model: 'EDU-FUSE-02',
    category: 'fuselage',
    mass: { value: 1650, unit: 'kg' },
    dimensions: { length: { value: 19.4, unit: 'm' }, diameter: { value: 3.2, unit: 'm' } },
    specifications: [
      spec('maxPayload', 'Maximum payload', 'mass', 5200, 'kg'),
      spec('dragCoefficientBody', 'Body drag coefficient', 'ratio', 0.042, '1')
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
    sourceReferences: ['ref-flly-dataset'],
    tags: ['widebody', 'twin-aisle', 'root', 'structure']
  }),
  core({
    recordVersion: '1.1.0',
    id: 'engine-turbofan-tf50',
    title: 'TF50 high-bypass turbofan',
    summary:
      'Twin-spool high-bypass turbofan for medium-range studies. Thrust, mass, and fuel flow are educational estimates. The cruise TSFC is now quoted in the realistic 0.015–0.020 kg/(kN·s) band.',
    model: 'EDU-ENG-01',
    category: 'engines',
    mass: { value: 850, unit: 'kg' },
    dimensions: { diameter: { value: 1.4, unit: 'm' }, length: { value: 2.8, unit: 'm' } },
    specifications: [
      spec('maxThrust', 'Maximum thrust', 'force', 45000, 'N'),
      spec('bypassRatio', 'Bypass ratio', 'ratio', 5.1, '1'),
      spec('specificFuelConsumption', 'Cruise TSFC', 'specific-fuel-consumption', 0.016, 'kg/(kN*s)')
    ],
    interfaces: [{ id: 'engine-mount', label: 'Engine mount', kind: 'engine-mount', accepts: ['engine-mount'] }],
    provenance: [fllyEstimate('Screening turbofan estimate; no manufacturer data.')],
    sourceReferences: ['ref-nasa-glenn-bga', 'ref-nasa-propulsion'],
    tags: ['turbofan', 'high-bypass', 'propulsion', 'thrust'],
    corrections: [
      {
        date: '2026-10-02',
        summary: 'Corrected a transcription error in the illustrative fuel-flow estimate.',
        previousValue: '0.62 kg/(kN*s)',
        newValue: '0.061 kg/(kN*s)'
      },
      {
        date: '2026-11-16',
        summary:
          'Replaced the non-physical 0.061 kg/(kN*s) TSFC with a realistic 0.016 kg/(kN*s). 0.061 equals roughly 2.15 lb/(lbf*h), about three times a modern high-bypass turbofan.',
        previousValue: '0.061 kg/(kN*s)',
        newValue: '0.016 kg/(kN*s)'
      }
    ]
  }),
  core({
    recordVersion: '1.1.0',
    id: 'engine-turboprop-tp12',
    title: 'TP12 turboprop',
    summary:
      'Free-turbine turboprop for regional studies. Shaft power and mass are educational estimates. Fuel consumption is a brake specific fuel consumption because thrust is not the engine output.',
    model: 'EDU-ENG-02',
    category: 'engines',
    mass: { value: 520, unit: 'kg' },
    dimensions: { diameter: { value: 0.8, unit: 'm' }, length: { value: 2.4, unit: 'm' } },
    specifications: [
      spec('shaftPower', 'Rated shaft power', 'power', 1800, 'kW'),
      spec('pressureRatio', 'Overall pressure ratio', 'ratio', 14.5, '1'),
      spec('brakeSpecificFuelConsumption', 'Brake specific fuel consumption', 'brake-specific-fuel-consumption', 0.29, 'kg/(kW*h)')
    ],
    interfaces: [{ id: 'engine-mount', label: 'Engine mount', kind: 'engine-mount', accepts: ['engine-mount'] }],
    provenance: [fllyEstimate('Screening turboprop estimate; no manufacturer data.')],
    sourceReferences: ['ref-nasa-glenn-bga', 'ref-nasa-propulsion'],
    tags: ['turboprop', 'regional', 'propulsion', 'shaft-power'],
    corrections: [
      {
        date: '2026-11-16',
        summary:
          'Replaced the thrust-based SFC (0.083 kg/(kN*s)) with a brake specific fuel consumption in kg/(kW*h). A turboprop output is shaft power, so a thrust-based SFC is dimensionally inappropriate.',
        previousValue: '0.083 kg/(kN*s)',
        newValue: '0.29 kg/(kW*h)'
      }
    ]
  }),
  core({
    recordVersion: '1.1.0',
    id: 'landing-gear-tricycle',
    title: 'Retractable tricycle gear',
    summary:
      'Hydraulically actuated retractable tricycle gear concept with shock absorbers. Loads and mass are educational estimates.',
    model: 'EDU-GEAR-01',
    category: 'landing-gear',
    mass: { value: 220, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('maxLoadCapacity', 'Maximum load capacity', 'mass', 6000, 'kg'),
      spec('dragIncrement', 'Drag increment', 'ratio', 0.015, '1')
    ],
    interfaces: [{ id: 'gear-mount', label: 'Airframe mount', kind: 'landing-gear-mount', accepts: ['landing-gear-mount'] }],
    provenance: [fllyEstimate()],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['tricycle', 'retractable', 'undercarriage', 'systems']
  }),
  core({
    recordVersion: '1.1.0',
    id: 'control-surface-tail',
    title: 'T-tail empennage concept',
    summary:
      'Pitch and yaw control surfaces in a T-tail arrangement. Control authority values are educational estimates.',
    model: 'EDU-TAIL-01',
    category: 'control-surfaces',
    mass: { value: 180, unit: 'kg' },
    dimensions: { width: { value: 4.2, unit: 'm' } },
    specifications: [
      spec('pitchAuthority', 'Pitch authority', 'ratio', 0.85, '1'),
      spec('yawAuthority', 'Yaw authority', 'ratio', 0.75, '1')
    ],
    interfaces: [{ id: 'tail-mount', label: 'Tail mount', kind: 'tail-mount', accepts: ['tail-mount'] }],
    provenance: [fllyEstimate()],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['t-tail', 'empennage', 'stability', 'control']
  }),
  core({
    recordVersion: '1.1.0',
    id: 'propeller-three-blade',
    title: 'Three-blade propeller concept',
    summary:
      'Constant-speed three-blade propeller concept. Diameter and thrust coefficient are educational estimates.',
    model: 'EDU-PROP-01',
    category: 'propellers',
    mass: { value: 42, unit: 'kg' },
    dimensions: { diameter: { value: 2.4, unit: 'm' } },
    specifications: [
      spec('thrustCoefficient', 'Thrust coefficient', 'ratio', 0.11, '1'),
      spec('bladeCount', 'Blade count', 'count', 3, 'count')
    ],
    interfaces: [{ id: 'propeller-mount', label: 'Propeller shaft', kind: 'propeller-mount', accepts: ['propeller-mount'] }],
    provenance: [fllyEstimate()],
    sourceReferences: ['ref-nasa-glenn-bga'],
    tags: ['propeller', 'constant-speed', 'propulsion']
  }),
  core({
    recordVersion: '1.1.0',
    id: 'fuel-system-bladder',
    title: 'Bladder fuel system',
    summary:
      'Flexible bladder fuel system. The recorded mass is dry hardware only and excludes fuel; capacity is an educational estimate.',
    model: 'EDU-FUEL-01',
    category: 'fuel-systems',
    mass: { value: 96, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('fuelCapacity', 'Fuel capacity', 'volume', 620, 'L'),
      spec('usableFraction', 'Usable fuel fraction', 'ratio', 0.96, '1')
    ],
    interfaces: [{ id: 'fuel-bay', label: 'Fuel bay', kind: 'fuel-bay', accepts: ['fuel-bay'] }],
    provenance: [fllyEstimate()],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['fuel', 'bladder', 'dry-mass', 'systems']
  }),
  core({
    recordVersion: '1.1.0',
    id: 'avionics-flight-deck',
    title: 'Integrated flight deck',
    summary:
      'Integrated flight deck and sensor suite concept. Power draw and mass are educational estimates.',
    model: 'EDU-AVI-01',
    category: 'avionics',
    mass: { value: 74, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('powerDraw', 'Power draw', 'power', 950, 'W'),
      spec('displayCount', 'Display count', 'count', 4, 'count')
    ],
    interfaces: [{ id: 'avionics-bay', label: 'Avionics bay', kind: 'avionics-bay', accepts: ['avionics-bay'] }],
    provenance: [FLLY_DATASET],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['avionics', 'flight-deck', 'sensors', 'systems']
  })
];

export const COMPONENT_FIXTURES: ComponentRecord[] = [
  ...CORE_COMPONENTS,
  ...AIRFRAME_COMPONENTS,
  ...PROPULSION_COMPONENTS,
  ...SYSTEM_COMPONENTS
];
