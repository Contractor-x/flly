import type { ComponentRecord } from '../../domain/types.js';
import { component, spec } from './component-helpers.js';
import { NACA_824, fllyEstimate } from './provenance.js';

/**
 * Airframe components: wings, fuselages, empennages, landing gear, control
 * surfaces, and primary structure.
 *
 * Values are FLLY illustrative estimates. Public-domain airfoil geometry does
 * not make the attached masses, coefficients, or loads source data.
 */

const wingInterface = (id = 'wing-root'): ComponentRecord['interfaces'] => [
  { id, label: 'Wing root', kind: 'wing-root', accepts: ['wing-root'] }
];

const fuselageInterfaces = (): ComponentRecord['interfaces'] => [
  { id: 'fuse-wing-carrythrough', label: 'Wing carry-through', kind: 'wing-root', accepts: ['wing-root'] },
  { id: 'fuse-tail-cone', label: 'Tail cone', kind: 'tail-mount', accepts: ['tail-mount'] },
  { id: 'fuse-avionics-bay', label: 'Avionics bay', kind: 'avionics-bay', accepts: ['avionics-bay'] }
];

const tailInterface = (): ComponentRecord['interfaces'] => [
  { id: 'tail-mount', label: 'Tail mount', kind: 'tail-mount', accepts: ['tail-mount'] }
];

const gearInterface = (): ComponentRecord['interfaces'] => [
  { id: 'gear-mount', label: 'Airframe mount', kind: 'landing-gear-mount', accepts: ['landing-gear-mount'] }
];

export const AIRFRAME_COMPONENTS: ComponentRecord[] = [
  // ---------------------------------------------------------------------------
  // Wings
  // ---------------------------------------------------------------------------
  component({
    recordVersion: '1.0.0',
    id: 'wing-naca-2412-trainer',
    title: 'NACA 2412 trainer wing',
    summary:
      'Low-speed trainer wing using the public-domain NACA 2412 section. Geometry is a conventional rectangular planform; masses and coefficients are FLLY estimates.',
    model: 'EDU-WING-03',
    category: 'wings',
    mass: { value: 280, unit: 'kg' },
    dimensions: { length: { value: 1.6, unit: 'm' }, wingspan: { value: 10.0, unit: 'm' } },
    specifications: [
      spec('aspectRatio', 'Aspect ratio', 'ratio', 6.17, '1'),
      spec('surfaceArea', 'Reference area', 'area', 16.2, 'm2'),
      spec('maxLiftCoefficient', 'Maximum lift coefficient', 'ratio', 1.50, '1'),
      spec('zeroLiftDragCoefficient', 'Zero-lift drag coefficient', 'ratio', 0.023, '1'),
      spec('thicknessRatio', 'Thickness-to-chord ratio', 'ratio', 0.12, '1')
    ],
    interfaces: wingInterface(),
    provenance: [NACA_824, fllyEstimate('Mass and coefficients are illustrative; the section geometry is public domain.')],
    sourceReferences: ['ref-naca-824'],
    tags: ['naca 2412', 'trainer', 'wing', 'low speed', 'aerodynamics']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'wing-naca-23012-utility',
    title: 'NACA 23012 utility wing',
    summary:
      'Utility-category wing using the public-domain NACA 23012 section. The higher lift slope and camber are represented by estimates, not by digitised report data.',
    model: 'EDU-WING-04',
    category: 'wings',
    mass: { value: 330, unit: 'kg' },
    dimensions: { length: { value: 1.7, unit: 'm' }, wingspan: { value: 11.0, unit: 'm' } },
    specifications: [
      spec('aspectRatio', 'Aspect ratio', 'ratio', 6.72, '1'),
      spec('surfaceArea', 'Reference area', 'area', 18.0, 'm2'),
      spec('maxLiftCoefficient', 'Maximum lift coefficient', 'ratio', 1.55, '1'),
      spec('zeroLiftDragCoefficient', 'Zero-lift drag coefficient', 'ratio', 0.020, '1'),
      spec('thicknessRatio', 'Thickness-to-chord ratio', 'ratio', 0.12, '1')
    ],
    interfaces: wingInterface(),
    provenance: [NACA_824, fllyEstimate('Mass and coefficients are illustrative; the section geometry is public domain.')],
    sourceReferences: ['ref-naca-824'],
    tags: ['naca 23012', 'utility', 'wing', 'aerodynamics']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'wing-high-aspect-sailplane',
    title: 'High-aspect-ratio sailplane wing',
    summary:
      'Slender sailplane wing intended for low induced drag. The estimate uses a parabolic polar and does not represent laminar separation or flutter.',
    model: 'EDU-WING-05',
    category: 'wings',
    mass: { value: 95, unit: 'kg' },
    dimensions: { length: { value: 1.1, unit: 'm' }, wingspan: { value: 18.0, unit: 'm' } },
    specifications: [
      spec('aspectRatio', 'Aspect ratio', 'ratio', 32.4, '1'),
      spec('surfaceArea', 'Reference area', 'area', 10.0, 'm2'),
      spec('maxLiftCoefficient', 'Maximum lift coefficient', 'ratio', 1.35, '1'),
      spec('zeroLiftDragCoefficient', 'Zero-lift drag coefficient', 'ratio', 0.012, '1')
    ],
    interfaces: wingInterface(),
    provenance: [fllyEstimate('Conceptual sailplane geometry and mass; no flight-test data.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['sailplane', 'high aspect ratio', 'glider', 'wing', 'aerodynamics']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'wing-regional-r22',
    title: 'Regional turboprop wing R22',
    summary:
      'Unswept wing sized for a 19-seat regional turboprop. The record is a conceptual estimate and does not include flap track fairings or de-icing hardware.',
    model: 'EDU-WING-06',
    category: 'wings',
    mass: { value: 650, unit: 'kg' },
    dimensions: { length: { value: 2.4, unit: 'm' }, wingspan: { value: 22.0, unit: 'm' } },
    specifications: [
      spec('aspectRatio', 'Aspect ratio', 'ratio', 9.60, '1'),
      spec('surfaceArea', 'Reference area', 'area', 50.4, 'm2'),
      spec('maxLiftCoefficient', 'Maximum lift coefficient', 'ratio', 1.55, '1'),
      spec('zeroLiftDragCoefficient', 'Zero-lift drag coefficient', 'ratio', 0.019, '1')
    ],
    interfaces: wingInterface(),
    provenance: [fllyEstimate('Conceptual regional-wing mass and coefficients.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['regional', 'turboprop', 'wing', 'high wing']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'wing-transonic-t34',
    title: 'Transonic transport wing T34',
    summary:
      'Swept transonic wing concept for a narrowbody transport. Drag-rise and buffet margins are not modelled; the coefficients are screening estimates only.',
    model: 'EDU-WING-07',
    category: 'wings',
    mass: { value: 6500, unit: 'kg' },
    dimensions: { length: { value: 5.0, unit: 'm' }, wingspan: { value: 34.0, unit: 'm' } },
    specifications: [
      spec('aspectRatio', 'Aspect ratio', 'ratio', 10.51, '1'),
      spec('surfaceArea', 'Reference area', 'area', 110.0, 'm2'),
      spec('maxLiftCoefficient', 'Maximum lift coefficient', 'ratio', 1.25, '1'),
      spec('zeroLiftDragCoefficient', 'Zero-lift drag coefficient', 'ratio', 0.018, '1'),
      spec('sweepAngle', 'Quarter-chord sweep', 'angle', 25, 'deg')
    ],
    interfaces: wingInterface(),
    provenance: [fllyEstimate('Conceptual transport-wing mass and coefficients.')],
    sourceReferences: ['ref-flly-dataset', 'ref-raymer-aircraft-design'],
    tags: ['transonic', 'swept', 'transport', 'wing', 'narrowbody']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'wing-uav-d42',
    title: 'Reconnaissance UAV wing D42',
    summary:
      'Lightweight UAV wing with a high aspect ratio for endurance. The mass excludes payload, batteries, and launch hardware.',
    model: 'EDU-WING-08',
    category: 'wings',
    mass: { value: 18, unit: 'kg' },
    dimensions: { length: { value: 0.35, unit: 'm' }, wingspan: { value: 4.2, unit: 'm' } },
    specifications: [
      spec('aspectRatio', 'Aspect ratio', 'ratio', 12.6, '1'),
      spec('surfaceArea', 'Reference area', 'area', 1.4, 'm2'),
      spec('maxLiftCoefficient', 'Maximum lift coefficient', 'ratio', 1.30, '1'),
      spec('zeroLiftDragCoefficient', 'Zero-lift drag coefficient', 'ratio', 0.022, '1')
    ],
    interfaces: wingInterface(),
    provenance: [fllyEstimate('Conceptual UAV wing; no wind-tunnel data.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['uav', 'endurance', 'wing', 'composite']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'wing-delta-supersonic',
    title: 'Supersonic delta wing',
    summary:
      'Slender delta wing for a supersonic research study. Subsonic coefficients are not valid at supersonic Mach numbers; wave drag is not represented here.',
    model: 'EDU-WING-09',
    category: 'wings',
    mass: { value: 1200, unit: 'kg' },
    dimensions: { length: { value: 3.5, unit: 'm' }, wingspan: { value: 9.0, unit: 'm' } },
    specifications: [
      spec('aspectRatio', 'Aspect ratio', 'ratio', 2.03, '1'),
      spec('surfaceArea', 'Reference area', 'area', 40.0, 'm2'),
      spec('maxLiftCoefficient', 'Maximum lift coefficient', 'ratio', 1.10, '1'),
      spec('zeroLiftDragCoefficient', 'Zero-lift drag coefficient', 'ratio', 0.025, '1'),
      spec('sweepAngle', 'Leading-edge sweep', 'angle', 55, 'deg')
    ],
    interfaces: wingInterface(),
    provenance: [fllyEstimate('Conceptual delta-wing geometry; not a validated supersonic aerodynamic model.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['delta', 'supersonic', 'wing', 'research']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'wing-bwb-outer',
    title: 'Blended-wing-body outer wing',
    summary:
      'Outer lifting surface for a blended-wing-body concept. The reference area convention is a project choice, so comparisons with conventional wings are indicative only.',
    model: 'EDU-WING-10',
    category: 'wings',
    mass: { value: 12000, unit: 'kg' },
    dimensions: { length: { value: 6.0, unit: 'm' }, wingspan: { value: 40.0, unit: 'm' } },
    specifications: [
      spec('aspectRatio', 'Aspect ratio', 'ratio', 8.89, '1'),
      spec('surfaceArea', 'Reference area', 'area', 180.0, 'm2'),
      spec('maxLiftCoefficient', 'Maximum lift coefficient', 'ratio', 1.30, '1'),
      spec('zeroLiftDragCoefficient', 'Zero-lift drag coefficient', 'ratio', 0.016, '1')
    ],
    interfaces: [
      { id: 'bwb-wing-root', label: 'Centerbody junction', kind: 'wing-root', accepts: ['wing-root'] }
    ],
    provenance: [fllyEstimate('Conceptual BWB outer wing; reference-area convention is explicit.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['blended wing body', 'bwb', 'wing', 'concept']
  }),

  // ---------------------------------------------------------------------------
  // Fuselages
  // ---------------------------------------------------------------------------
  component({
    recordVersion: '1.0.0',
    id: 'fuselage-regional-r19',
    title: 'Regional fuselage R19',
    summary:
      'Pressurised 19-seat regional fuselage concept. The mass is structure and systems only; seats, passengers, baggage, and fuel are not included.',
    model: 'EDU-FUSE-02',
    category: 'fuselage',
    mass: { value: 1900, unit: 'kg' },
    dimensions: { length: { value: 18.0, unit: 'm' }, diameter: { value: 2.2, unit: 'm' } },
    specifications: [
      spec('seatCount', 'Seat count', 'count', 19, 'count'),
      spec('cabinVolume', 'Cabin volume', 'volume', 35, 'm3'),
      spec('maxPayload', 'Maximum payload', 'mass', 1900, 'kg'),
      spec('dragCoefficientBody', 'Body drag coefficient', 'ratio', 0.06, '1')
    ],
    interfaces: fuselageInterfaces(),
    provenance: [fllyEstimate('Conceptual regional fuselage mass and cabin volume.')],
    sourceReferences: ['ref-flly-dataset', 'ref-raymer-aircraft-design'],
    tags: ['regional', 'pressurised', 'fuselage', '19 seat']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'fuselage-light-trainer',
    title: 'Light trainer fuselage',
    summary:
      'Two-seat trainer fuselage concept. The estimate excludes avionics, interior trim, and paint; those are recorded as separate components.',
    model: 'EDU-FUSE-03',
    category: 'fuselage',
    mass: { value: 420, unit: 'kg' },
    dimensions: { length: { value: 7.2, unit: 'm' }, diameter: { value: 1.2, unit: 'm' } },
    specifications: [
      spec('seatCount', 'Seat count', 'count', 2, 'count'),
      spec('cabinVolume', 'Cabin volume', 'volume', 3.2, 'm3'),
      spec('maxPayload', 'Maximum payload', 'mass', 450, 'kg'),
      spec('dragCoefficientBody', 'Body drag coefficient', 'ratio', 0.05, '1')
    ],
    interfaces: fuselageInterfaces(),
    provenance: [fllyEstimate('Conceptual trainer fuselage mass.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['trainer', 'two seat', 'fuselage', 'light aircraft']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'fuselage-uav-d24',
    title: 'UAV fuselage D24',
    summary:
      'Small composite UAV fuselage sized for a piston engine and a modular sensor bay. The mass excludes the sensor payload.',
    model: 'EDU-FUSE-04',
    category: 'fuselage',
    mass: { value: 22, unit: 'kg' },
    dimensions: { length: { value: 2.4, unit: 'm' }, diameter: { value: 0.24, unit: 'm' } },
    specifications: [
      spec('maxPayload', 'Maximum payload', 'mass', 12, 'kg'),
      spec('sensorBayVolume', 'Sensor bay volume', 'volume', 18, 'L'),
      spec('dragCoefficientBody', 'Body drag coefficient', 'ratio', 0.04, '1')
    ],
    interfaces: fuselageInterfaces(),
    provenance: [fllyEstimate('Conceptual UAV fuselage mass and bay volume.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['uav', 'composite', 'fuselage', 'sensor bay']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'fuselage-narrowbody-n120',
    title: 'Narrowbody fuselage N120',
    summary:
      '120-seat narrowbody fuselage concept with a circular pressure section. Mass excludes seats, galleys, cargo handling, and systems recorded separately.',
    model: 'EDU-FUSE-05',
    category: 'fuselage',
    mass: { value: 12000, unit: 'kg' },
    dimensions: { length: { value: 35.0, unit: 'm' }, diameter: { value: 3.8, unit: 'm' } },
    specifications: [
      spec('seatCount', 'Seat count', 'count', 120, 'count'),
      spec('cabinVolume', 'Cabin volume', 'volume', 210, 'm3'),
      spec('maxPayload', 'Maximum payload', 'mass', 19000, 'kg'),
      spec('dragCoefficientBody', 'Body drag coefficient', 'ratio', 0.07, '1')
    ],
    interfaces: fuselageInterfaces(),
    provenance: [fllyEstimate('Conceptual narrowbody fuselage mass and cabin volume.')],
    sourceReferences: ['ref-flly-dataset', 'ref-raymer-aircraft-design'],
    tags: ['narrowbody', 'transport', 'pressurised', 'fuselage']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'fuselage-cargo-c21',
    title: 'Cargo fuselage C21',
    summary:
      'Rear-ramp cargo fuselage concept for a 21-tonne turboprop transport. The mass excludes cargo handling and removable interior.',
    model: 'EDU-FUSE-06',
    category: 'fuselage',
    mass: { value: 3500, unit: 'kg' },
    dimensions: { length: { value: 21.0, unit: 'm' }, diameter: { value: 2.6, unit: 'm' } },
    specifications: [
      spec('maxPayload', 'Maximum payload', 'mass', 7000, 'kg'),
      spec('cargoVolume', 'Cargo volume', 'volume', 65, 'm3'),
      spec('dragCoefficientBody', 'Body drag coefficient', 'ratio', 0.08, '1')
    ],
    interfaces: fuselageInterfaces(),
    provenance: [fllyEstimate('Conceptual cargo-fuselage mass and volume.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['cargo', 'transport', 'fuselage', 'rear ramp']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'fuselage-bwb-centerbody',
    title: 'BWB centerbody',
    summary:
      'Blended-wing-body centre section that carries payload and connects the outer wings. The reference area and volume conventions are project-specific.',
    model: 'EDU-FUSE-07',
    category: 'fuselage',
    mass: { value: 18000, unit: 'kg' },
    dimensions: { length: { value: 24.0, unit: 'm' }, width: { value: 32.0, unit: 'm' } },
    specifications: [
      spec('maxPayload', 'Maximum payload', 'mass', 24000, 'kg'),
      spec('cabinVolume', 'Cabin volume', 'volume', 180, 'm3'),
      spec('dragCoefficientBody', 'Body drag coefficient', 'ratio', 0.055, '1')
    ],
    interfaces: [
      { id: 'bwb-outer-port', label: 'Port outer-wing junction', kind: 'wing-root', accepts: ['wing-root'] },
      { id: 'bwb-outer-starboard', label: 'Starboard outer-wing junction', kind: 'wing-root', accepts: ['wing-root'] }
    ],
    provenance: [fllyEstimate('Conceptual BWB centerbody; not a validated pressure-vessel design.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['blended wing body', 'bwb', 'centerbody', 'concept']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'fuselage-supersonic-x12',
    title: 'Supersonic research fuselage X12',
    summary:
      'Slender supersonic research fuselage concept. Thermal soak, sonic boom, and fatigue life are outside this record.',
    model: 'EDU-FUSE-08',
    category: 'fuselage',
    mass: { value: 2400, unit: 'kg' },
    dimensions: { length: { value: 21.0, unit: 'm' }, diameter: { value: 1.6, unit: 'm' } },
    specifications: [
      spec('seatCount', 'Seat count', 'count', 2, 'count'),
      spec('maxPayload', 'Maximum payload', 'mass', 1000, 'kg'),
      spec('dragCoefficientBody', 'Body drag coefficient', 'ratio', 0.09, '1')
    ],
    interfaces: fuselageInterfaces(),
    provenance: [fllyEstimate('Conceptual supersonic fuselage; not a thermal or structural design.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['supersonic', 'research', 'fuselage', 'slender']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'fuselage-commuter-e4',
    title: 'Electric commuter fuselage E4',
    summary:
      'Four-seat electric commuter fuselage concept. The battery is a separate component and is counted in the aircraft empty mass, not in fuel.',
    model: 'EDU-FUSE-09',
    category: 'fuselage',
    mass: { value: 600, unit: 'kg' },
    dimensions: { length: { value: 8.4, unit: 'm' }, diameter: { value: 1.4, unit: 'm' } },
    specifications: [
      spec('seatCount', 'Seat count', 'count', 4, 'count'),
      spec('cabinVolume', 'Cabin volume', 'volume', 5.0, 'm3'),
      spec('maxPayload', 'Maximum payload', 'mass', 700, 'kg'),
      spec('dragCoefficientBody', 'Body drag coefficient', 'ratio', 0.05, '1')
    ],
    interfaces: fuselageInterfaces(),
    provenance: [fllyEstimate('Conceptual electric commuter fuselage.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['electric', 'commuter', 'fuselage', 'four seat']
  }),

  component({
    recordVersion: '1.0.0',
    id: 'fuselage-sailplane-18m',
    title: 'Sailplane fuselage 18 m',
    summary:
      'Slender composite sailplane fuselage for an 18 m wingspan. The mass excludes the wing, tail, cockpit equipment, and water ballast.',
    model: 'EDU-FUSE-10',
    category: 'fuselage',
    mass: { value: 65, unit: 'kg' },
    dimensions: { length: { value: 6.8, unit: 'm' }, diameter: { value: 0.62, unit: 'm' } },
    specifications: [
      spec('seatCount', 'Seat count', 'count', 1, 'count'),
      spec('cabinVolume', 'Cabin volume', 'volume', 0.8, 'm3'),
      spec('dragCoefficientBody', 'Body drag coefficient', 'ratio', 0.03, '1')
    ],
    interfaces: fuselageInterfaces(),
    provenance: [fllyEstimate('Conceptual sailplane fuselage; values are estimates.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['sailplane', 'glider', 'fuselage', 'composite']
  }),

  // ---------------------------------------------------------------------------
  // Empennage
  // ---------------------------------------------------------------------------
  component({
    recordVersion: '1.0.0',
    id: 'empennage-conventional',
    title: 'Conventional tail empennage',
    summary:
      'Conventional horizontal and vertical tail concept. Tail volume and authority values are screening estimates, not stability derivatives.',
    model: 'EDU-TAIL-02',
    category: 'empennage',
    mass: { value: 85, unit: 'kg' },
    dimensions: { width: { value: 4.2, unit: 'm' }, height: { value: 1.5, unit: 'm' } },
    specifications: [
      spec('horizontalArea', 'Horizontal tail area', 'area', 3.8, 'm2'),
      spec('verticalArea', 'Vertical tail area', 'area', 2.1, 'm2'),
      spec('tailVolume', 'Tail volume coefficient', 'ratio', 0.65, '1'),
      spec('pitchAuthority', 'Pitch authority index', 'ratio', 0.80, '1'),
      spec('yawAuthority', 'Yaw authority index', 'ratio', 0.70, '1')
    ],
    interfaces: tailInterface(),
    provenance: [fllyEstimate('Conceptual tail mass and volume coefficients.')],
    sourceReferences: ['ref-flly-dataset', 'ref-roskam-airplane-design'],
    tags: ['empennage', 'conventional tail', 'stability', 'control']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'empennage-v-tail-uav',
    title: 'UAV V-tail empennage',
    summary:
      'Lightweight V-tail for a small UAV. The V-tail mixes pitch and yaw, so the authority indices are not directly comparable to a conventional tail.',
    model: 'EDU-TAIL-03',
    category: 'empennage',
    mass: { value: 8, unit: 'kg' },
    dimensions: { width: { value: 1.2, unit: 'm' }, height: { value: 0.55, unit: 'm' } },
    specifications: [
      spec('surfaceArea', 'Total surface area', 'area', 0.35, 'm2'),
      spec('tailVolume', 'Tail volume coefficient', 'ratio', 0.55, '1'),
      spec('pitchAuthority', 'Pitch authority index', 'ratio', 0.60, '1'),
      spec('yawAuthority', 'Yaw authority index', 'ratio', 0.55, '1')
    ],
    interfaces: tailInterface(),
    provenance: [fllyEstimate('Conceptual UAV V-tail; no stability-derivative data.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['uav', 'v-tail', 'empennage', 'control']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'empennage-sailplane',
    title: 'Sailplane empennage',
    summary:
      'Lightweight T-tail for an 18 m sailplane. The surfaces are sized for low-speed control; flutter margins are not analysed.',
    model: 'EDU-TAIL-08',
    category: 'empennage',
    mass: { value: 18, unit: 'kg' },
    dimensions: { width: { value: 1.6, unit: 'm' }, height: { value: 1.1, unit: 'm' } },
    specifications: [
      spec('horizontalArea', 'Horizontal tail area', 'area', 1.0, 'm2'),
      spec('verticalArea', 'Vertical tail area', 'area', 0.8, 'm2'),
      spec('tailVolume', 'Tail volume coefficient', 'ratio', 0.55, '1'),
      spec('pitchAuthority', 'Pitch authority index', 'ratio', 0.60, '1')
    ],
    interfaces: tailInterface(),
    provenance: [fllyEstimate('Conceptual sailplane tail; no flutter analysis.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['sailplane', 'empennage', 't-tail', 'glider']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'empennage-canard',
    title: 'Canard foreplane',
    summary:
      'Canard foreplane concept used to illustrate a different trim architecture. Canard wake and deep-stall behaviour are not modelled.',
    model: 'EDU-TAIL-04',
    category: 'empennage',
    mass: { value: 55, unit: 'kg' },
    dimensions: { width: { value: 2.4, unit: 'm' } },
    specifications: [
      spec('surfaceArea', 'Foreplane area', 'area', 1.6, 'm2'),
      spec('tailVolume', 'Foreplane volume coefficient', 'ratio', 0.25, '1'),
      spec('pitchAuthority', 'Pitch authority index', 'ratio', 0.55, '1')
    ],
    interfaces: tailInterface(),
    provenance: [fllyEstimate('Conceptual canard geometry; not a trim solution.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['canard', 'foreplane', 'empennage', 'trim']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'empennage-supersonic',
    title: 'Supersonic research empennage',
    summary:
      'All-moving tail concept for a supersonic study. Actuator stiffness, flutter, and thermal effects are not represented.',
    model: 'EDU-TAIL-05',
    category: 'empennage',
    mass: { value: 250, unit: 'kg' },
    dimensions: { width: { value: 5.0, unit: 'm' }, height: { value: 2.2, unit: 'm' } },
    specifications: [
      spec('horizontalArea', 'Horizontal tail area', 'area', 5.5, 'm2'),
      spec('verticalArea', 'Vertical tail area', 'area', 3.0, 'm2'),
      spec('tailVolume', 'Tail volume coefficient', 'ratio', 0.45, '1'),
      spec('pitchAuthority', 'Pitch authority index', 'ratio', 0.90, '1')
    ],
    interfaces: tailInterface(),
    provenance: [fllyEstimate('Conceptual supersonic tail; not a flutter or thermal design.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['supersonic', 'all-moving tail', 'empennage', 'research']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'empennage-transport',
    title: 'Transport empennage',
    summary:
      'Horizontal and vertical tail concept for a narrowbody transport. Sizing is a volume-coefficient estimate, not a stability analysis.',
    model: 'EDU-TAIL-06',
    category: 'empennage',
    mass: { value: 1200, unit: 'kg' },
    dimensions: { width: { value: 12.0, unit: 'm' }, height: { value: 6.0, unit: 'm' } },
    specifications: [
      spec('horizontalArea', 'Horizontal tail area', 'area', 28.0, 'm2'),
      spec('verticalArea', 'Vertical tail area', 'area', 21.0, 'm2'),
      spec('tailVolume', 'Tail volume coefficient', 'ratio', 0.85, '1'),
      spec('pitchAuthority', 'Pitch authority index', 'ratio', 0.82, '1'),
      spec('yawAuthority', 'Yaw authority index', 'ratio', 0.78, '1')
    ],
    interfaces: tailInterface(),
    provenance: [fllyEstimate('Conceptual transport tail mass and volume coefficients.')],
    sourceReferences: ['ref-flly-dataset', 'ref-raymer-aircraft-design'],
    tags: ['transport', 'empennage', 'tail', 'stability']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'empennage-bwb-stabilizer',
    title: 'BWB stabilizer',
    summary:
      'Small stabilising surface for a blended-wing-body concept. The BWB relies on the centrebody for pitch control, so this record is not a conventional tail.',
    model: 'EDU-TAIL-07',
    category: 'empennage',
    mass: { value: 600, unit: 'kg' },
    dimensions: { width: { value: 8.0, unit: 'm' } },
    specifications: [
      spec('surfaceArea', 'Stabilizer area', 'area', 12.0, 'm2'),
      spec('tailVolume', 'Stabilizer volume coefficient', 'ratio', 0.30, '1'),
      spec('pitchAuthority', 'Pitch authority index', 'ratio', 0.45, '1')
    ],
    interfaces: tailInterface(),
    provenance: [fllyEstimate('Conceptual BWB stabiliser; not a flight-dynamics model.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['bwb', 'stabilizer', 'empennage', 'concept']
  }),

  // ---------------------------------------------------------------------------
  // Landing gear
  // ---------------------------------------------------------------------------
  component({
    recordVersion: '1.0.0',
    id: 'landing-gear-light-fixed',
    title: 'Light fixed landing gear',
    summary:
      'Fixed tricycle gear for a light trainer or utility aircraft. The mass excludes wheels, brakes, and fairings if those are procured separately.',
    model: 'EDU-GEAR-02',
    category: 'landing-gear',
    mass: { value: 55, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('maxLoadCapacity', 'Maximum static load', 'mass', 3000, 'kg'),
      spec('dragIncrement', 'Drag-area increment', 'ratio', 0.025, '1')
    ],
    interfaces: gearInterface(),
    provenance: [fllyEstimate('Conceptual fixed-gear mass and drag increment.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['fixed gear', 'light aircraft', 'landing gear']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'landing-gear-business',
    title: 'Business-jet landing gear',
    summary:
      'Retractable tricycle gear concept for an 11-tonne business jet. Brake energy and runway performance are not modelled.',
    model: 'EDU-GEAR-03',
    category: 'landing-gear',
    mass: { value: 450, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('maxLoadCapacity', 'Maximum static load', 'mass', 14000, 'kg'),
      spec('dragIncrement', 'Drag-area increment', 'ratio', 0.014, '1')
    ],
    interfaces: gearInterface(),
    provenance: [fllyEstimate('Conceptual business-jet gear mass.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['business jet', 'retractable', 'landing gear']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'landing-gear-heavy-bogie',
    title: 'Heavy cargo bogie gear',
    summary:
      'Multi-wheel bogie gear concept for a cargo turboprop. Pavement loading and brake energy are outside the record.',
    model: 'EDU-GEAR-04',
    category: 'landing-gear',
    mass: { value: 650, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('maxLoadCapacity', 'Maximum static load', 'mass', 22000, 'kg'),
      spec('dragIncrement', 'Drag-area increment', 'ratio', 0.018, '1'),
      spec('wheelCount', 'Wheel count', 'count', 8, 'count')
    ],
    interfaces: gearInterface(),
    provenance: [fllyEstimate('Conceptual bogie-gear mass; not a pavement-loading analysis.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['cargo', 'bogie', 'landing gear', 'multi-wheel']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'landing-gear-transport',
    title: 'Narrowbody transport landing gear',
    summary:
      'Retractable narrowbody gear concept. The record is a mass and drag estimate, not a brake-energy or fatigue substantiation.',
    model: 'EDU-GEAR-05',
    category: 'landing-gear',
    mass: { value: 1800, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('maxLoadCapacity', 'Maximum static load', 'mass', 70000, 'kg'),
      spec('dragIncrement', 'Drag-area increment', 'ratio', 0.013, '1'),
      spec('wheelCount', 'Wheel count', 'count', 6, 'count')
    ],
    interfaces: gearInterface(),
    provenance: [fllyEstimate('Conceptual transport gear mass.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['transport', 'retractable', 'landing gear', 'narrowbody']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'landing-gear-bwb',
    title: 'BWB landing gear',
    summary:
      'Wide-track gear concept for a blended-wing-body study. The high empty mass drives the estimate; no structural layout is implied.',
    model: 'EDU-GEAR-06',
    category: 'landing-gear',
    mass: { value: 3500, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('maxLoadCapacity', 'Maximum static load', 'mass', 95000, 'kg'),
      spec('dragIncrement', 'Drag-area increment', 'ratio', 0.012, '1'),
      spec('wheelCount', 'Wheel count', 'count', 12, 'count')
    ],
    interfaces: gearInterface(),
    provenance: [fllyEstimate('Conceptual BWB gear mass; not a pavement or brake design.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['bwb', 'landing gear', 'wide track', 'concept']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'landing-gear-uav-skid',
    title: 'UAV skid gear',
    summary:
      'Simple skid or fixed-leg gear for a small UAV. It is not suitable for paved-runway operations at high sink rate.',
    model: 'EDU-GEAR-07',
    category: 'landing-gear',
    mass: { value: 6, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('maxLoadCapacity', 'Maximum static load', 'mass', 500, 'kg'),
      spec('dragIncrement', 'Drag-area increment', 'ratio', 0.010, '1')
    ],
    interfaces: gearInterface(),
    provenance: [fllyEstimate('Conceptual UAV skid mass.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['uav', 'skid', 'landing gear']
  }),

  // ---------------------------------------------------------------------------
  // Control surfaces
  // ---------------------------------------------------------------------------
  component({
    recordVersion: '1.0.0',
    id: 'control-surface-aileron',
    title: 'Aileron pair',
    summary:
      'Roll-control surfaces sized for a light aircraft. The authority index is not a roll-rate prediction and ignores aeroelastic effects.',
    model: 'EDU-CTRL-02',
    category: 'control-surfaces',
    mass: { value: 22, unit: 'kg' },
    dimensions: { length: { value: 1.2, unit: 'm' } },
    specifications: [
      spec('surfaceArea', 'Total aileron area', 'area', 1.2, 'm2'),
      spec('maxDeflection', 'Maximum deflection', 'angle', 25, 'deg'),
      spec('rollAuthority', 'Roll authority index', 'ratio', 0.75, '1')
    ],
    interfaces: [
      { id: 'aileron-hinge', label: 'Wing hinge', kind: 'control-hinge', accepts: ['control-hinge'] }
    ],
    provenance: [fllyEstimate('Conceptual aileron mass and authority.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['aileron', 'roll control', 'control surface']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'control-surface-flap',
    title: 'Flap pair',
    summary:
      'Single-slotted flap concept. The lift increment is a screening estimate and does not include track drag, rigging, or asymmetric-failure cases.',
    model: 'EDU-CTRL-03',
    category: 'control-surfaces',
    mass: { value: 45, unit: 'kg' },
    dimensions: { length: { value: 1.8, unit: 'm' } },
    specifications: [
      spec('surfaceArea', 'Total flap area', 'area', 3.0, 'm2'),
      spec('maxDeflection', 'Maximum deflection', 'angle', 40, 'deg'),
      spec('maxLiftIncrement', 'Maximum lift increment', 'ratio', 0.60, '1')
    ],
    interfaces: [
      { id: 'flap-hinge', label: 'Wing hinge', kind: 'control-hinge', accepts: ['control-hinge'] }
    ],
    provenance: [fllyEstimate('Conceptual flap mass and lift increment.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['flap', 'high lift', 'control surface']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'control-surface-elevator',
    title: 'Elevator',
    summary:
      'Pitch-control surface for a conventional tail. The authority index is separate from the tail volume coefficient.',
    model: 'EDU-CTRL-04',
    category: 'control-surfaces',
    mass: { value: 18, unit: 'kg' },
    dimensions: { width: { value: 2.0, unit: 'm' } },
    specifications: [
      spec('surfaceArea', 'Elevator area', 'area', 1.4, 'm2'),
      spec('maxDeflection', 'Maximum deflection', 'angle', 30, 'deg'),
      spec('pitchAuthority', 'Pitch authority index', 'ratio', 0.70, '1')
    ],
    interfaces: [
      { id: 'elevator-hinge', label: 'Tail hinge', kind: 'control-hinge', accepts: ['control-hinge'] }
    ],
    provenance: [fllyEstimate('Conceptual elevator mass and authority.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['elevator', 'pitch control', 'control surface']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'control-surface-rudder',
    title: 'Rudder',
    summary:
      'Yaw-control surface for a conventional tail. Crosswind landing and engine-out control are not evaluated.',
    model: 'EDU-CTRL-05',
    category: 'control-surfaces',
    mass: { value: 16, unit: 'kg' },
    dimensions: { height: { value: 1.4, unit: 'm' } },
    specifications: [
      spec('surfaceArea', 'Rudder area', 'area', 1.1, 'm2'),
      spec('maxDeflection', 'Maximum deflection', 'angle', 25, 'deg'),
      spec('yawAuthority', 'Yaw authority index', 'ratio', 0.65, '1')
    ],
    interfaces: [
      { id: 'rudder-hinge', label: 'Fin hinge', kind: 'control-hinge', accepts: ['control-hinge'] }
    ],
    provenance: [fllyEstimate('Conceptual rudder mass and authority.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['rudder', 'yaw control', 'control surface']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'control-surface-uav-elevon',
    title: 'UAV elevon pair',
    summary:
      'Mixed pitch and roll surfaces for a small UAV. Mixing gains and failure modes are not included.',
    model: 'EDU-CTRL-06',
    category: 'control-surfaces',
    mass: { value: 3, unit: 'kg' },
    dimensions: { length: { value: 0.6, unit: 'm' } },
    specifications: [
      spec('surfaceArea', 'Total elevon area', 'area', 0.22, 'm2'),
      spec('maxDeflection', 'Maximum deflection', 'angle', 25, 'deg'),
      spec('rollAuthority', 'Roll authority index', 'ratio', 0.55, '1'),
      spec('pitchAuthority', 'Pitch authority index', 'ratio', 0.55, '1')
    ],
    interfaces: [
      { id: 'elevon-hinge', label: 'Wing hinge', kind: 'control-hinge', accepts: ['control-hinge'] }
    ],
    provenance: [fllyEstimate('Conceptual UAV elevon mass and authority.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['uav', 'elevon', 'control surface', 'mixed control']
  }),

  // ---------------------------------------------------------------------------
  // Primary structure
  // ---------------------------------------------------------------------------
  component({
    recordVersion: '1.0.0',
    id: 'structure-wing-spar',
    title: 'Wing spar segment',
    summary:
      'Conceptual wing-spar segment used for bending-stress examples. The section properties and allowable stress are illustrative, not a structural substantiation.',
    model: 'EDU-STRUCT-01',
    category: 'structures',
    mass: { value: 180, unit: 'kg' },
    dimensions: { length: { value: 11.5, unit: 'm' } },
    specifications: [
      spec('maxBendingMoment', 'Design bending moment', 'moment', 120, 'kN*m'),
      spec('areaMomentOfInertia', 'Second moment of area', 'area-moment-of-inertia', 0.0012, 'm4'),
      spec('allowableStress', 'Allowable stress', 'stress', 250, 'MPa')
    ],
    interfaces: [
      { id: 'spar-wing-root', label: 'Wing root fitting', kind: 'wing-root', accepts: ['wing-root'] }
    ],
    provenance: [fllyEstimate('Illustrative spar section properties; not a certified allowables dataset.')],
    sourceReferences: ['ref-flly-dataset', 'ref-mit-ocw-16-001'],
    tags: ['spar', 'structures', 'bending', 'stress']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'structure-landing-hardpoint',
    title: 'Landing-gear hardpoint',
    summary:
      'Conceptual landing-gear attachment hardpoint. The allowable stress is illustrative and does not represent a material specification or fatigue allowables.',
    model: 'EDU-STRUCT-02',
    category: 'structures',
    mass: { value: 35, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('maxLoadCapacity', 'Design load', 'mass', 6000, 'kg'),
      spec('allowableStress', 'Allowable stress', 'stress', 300, 'MPa')
    ],
    interfaces: gearInterface(),
    provenance: [fllyEstimate('Illustrative hardpoint loads; not a fatigue or fail-safe analysis.')],
    sourceReferences: ['ref-flly-dataset', 'ref-mit-ocw-16-001'],
    tags: ['hardpoint', 'structures', 'landing gear', 'stress']
  })
];
