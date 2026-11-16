import type { EquationRecord } from '../../domain/types.js';
import { ANDERSON_FLIGHT, NASA_GLENN } from './provenance.js';

/**
 * Standard engineering equations used by the FLLY model.
 *
 * These are definitional relationships rather than copied prose. Each record
 * states its assumptions, applicability, and limits so a client cannot present
 * a formula as a complete engineering method.
 */

const V = 1 as const;

function equation(
  record: Omit<EquationRecord, 'schemaVersion' | 'recordType' | 'provenance' | 'verificationStatus'>
): EquationRecord {
  return {
    ...record,
    schemaVersion: V,
    recordType: 'equation',
    provenance: [NASA_GLENN, ANDERSON_FLIGHT],
    verificationStatus: 'secondary-source'
  };
}

export const EQUATION_FIXTURES: EquationRecord[] = [
  equation({
    recordVersion: '1.0.0',
    id: 'eq-dynamic-pressure',
    title: 'Dynamic pressure',
    summary: 'Dynamic pressure from air density and true airspeed.',
    topic: 'aerodynamics',
    discipline: 'Aerodynamics',
    equation: 'q = 0.5 * rho * V^2',
    variables: [
      { symbol: 'q', name: 'Dynamic pressure', unit: 'Pa', description: 'Free-stream dynamic pressure.' },
      { symbol: 'rho', name: 'Air density', unit: 'kg/m3', description: 'Local atmospheric density.' },
      { symbol: 'V', name: 'True airspeed', unit: 'm/s', description: 'Speed relative to the air mass.' }
    ],
    assumptions: [
      'Incompressible flow for the purpose of this definition.',
      'Air density is constant across the reference area at one instant.'
    ],
    applicability: 'Lift, drag, and pressure-based force estimates in subsonic flight.',
    limitations: [
      'Does not model compressibility effects at high Mach number.',
      'Does not include wind or gust velocity.'
    ],
    sourceReferences: ['ref-nasa-glenn-bga', 'ref-anderson-introduction-to-flight'],
    tags: ['dynamic pressure', 'aerodynamics', 'q', 'airspeed']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-lift',
    title: 'Lift equation',
    summary: 'Lift from dynamic pressure, reference area, and lift coefficient.',
    topic: 'aerodynamics',
    discipline: 'Aerodynamics',
    equation: 'L = q * S * C_L',
    variables: [
      { symbol: 'L', name: 'Lift', unit: 'N', description: 'Aerodynamic lift force.' },
      { symbol: 'q', name: 'Dynamic pressure', unit: 'Pa', description: '0.5 * rho * V^2.' },
      { symbol: 'S', name: 'Reference area', unit: 'm2', description: 'Wing planform reference area.' },
      { symbol: 'C_L', name: 'Lift coefficient', unit: '1', description: 'Dimensionless lift coefficient.' }
    ],
    assumptions: [
      'The lift coefficient is known or supplied by a model.',
      'The reference area is defined consistently with the coefficient.'
    ],
    applicability: 'Subsonic attached-flow lift estimates and force balance.',
    limitations: [
      'Does not predict C_L; that requires a lift curve or experimental data.',
      'Does not model post-stall behaviour.'
    ],
    sourceReferences: ['ref-nasa-glenn-bga', 'ref-anderson-introduction-to-flight'],
    tags: ['lift', 'force', 'aerodynamics', 'cl']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-drag',
    title: 'Drag equation',
    summary: 'Drag from dynamic pressure, reference area, and drag coefficient.',
    topic: 'aerodynamics',
    discipline: 'Aerodynamics',
    equation: 'D = q * S * C_D',
    variables: [
      { symbol: 'D', name: 'Drag', unit: 'N', description: 'Aerodynamic drag force.' },
      { symbol: 'q', name: 'Dynamic pressure', unit: 'Pa', description: '0.5 * rho * V^2.' },
      { symbol: 'S', name: 'Reference area', unit: 'm2', description: 'Wing planform reference area.' },
      { symbol: 'C_D', name: 'Drag coefficient', unit: '1', description: 'Dimensionless drag coefficient.' }
    ],
    assumptions: [
      'The drag coefficient is known or supplied by a model.',
      'Parasite and induced drag are combined into one coefficient.'
    ],
    applicability: 'Subsonic drag estimates and thrust requirements.',
    limitations: [
      'Does not separate pressure and skin-friction contributions.',
      'Does not model transonic drag rise or compressibility drag.'
    ],
    sourceReferences: ['ref-nasa-glenn-bga', 'ref-anderson-introduction-to-flight'],
    tags: ['drag', 'force', 'aerodynamics', 'cd']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-drag-polar',
    title: 'Parabolic drag polar',
    summary: 'Drag coefficient as zero-lift drag plus induced drag.',
    topic: 'aerodynamics',
    discipline: 'Aerodynamics',
    equation: 'C_D = C_D0 + C_L^2 / (pi * A * e)',
    variables: [
      { symbol: 'C_D0', name: 'Zero-lift drag coefficient', unit: '1', description: 'Parasite drag at zero lift.' },
      { symbol: 'C_L', name: 'Lift coefficient', unit: '1', description: 'Dimensionless lift coefficient.' },
      { symbol: 'A', name: 'Aspect ratio', unit: '1', description: 'Wingspan squared divided by reference area.' },
      { symbol: 'e', name: 'Oswald efficiency', unit: '1', description: 'Span efficiency factor.' }
    ],
    assumptions: [
      'Attached flow with a parabolic drag polar.',
      'A single Oswald efficiency represents the whole wing.'
    ],
    applicability: 'Preliminary lift-to-drag and excess-power estimates.',
    limitations: [
      'Not valid near or beyond stall.',
      'Does not capture wave drag, trim drag, or compressibility.'
    ],
    sourceReferences: ['ref-nasa-glenn-bga', 'ref-anderson-introduction-to-flight'],
    tags: ['drag polar', 'induced drag', 'aerodynamics', 'efficiency']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-aspect-ratio',
    title: 'Wing aspect ratio',
    summary: 'Aspect ratio from wingspan and reference area.',
    topic: 'aerodynamics',
    discipline: 'Aerodynamics',
    equation: 'A = b^2 / S',
    variables: [
      { symbol: 'A', name: 'Aspect ratio', unit: '1', description: 'Wing slenderness measure.' },
      { symbol: 'b', name: 'Wingspan', unit: 'm', description: 'Tip-to-tip span.' },
      { symbol: 'S', name: 'Reference area', unit: 'm2', description: 'Wing planform reference area.' }
    ],
    assumptions: ['A single trapezoidal reference planform is used.'],
    applicability: 'Induced-drag and efficiency comparisons.',
    limitations: ['Does not describe planform shape, sweep, or taper by itself.'],
    sourceReferences: ['ref-nasa-glenn-bga'],
    tags: ['aspect ratio', 'geometry', 'wing', 'aerodynamics']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-stall-speed',
    title: 'Level-flight stall speed',
    summary: 'Speed at which the wing reaches its maximum lift coefficient in level flight.',
    topic: 'flight-mechanics',
    discipline: 'Flight Mechanics',
    equation: 'V_stall = sqrt(2 * W / (rho * S * C_Lmax))',
    variables: [
      { symbol: 'V_stall', name: 'Stall speed', unit: 'm/s', description: 'Minimum steady level-flight speed at C_Lmax.' },
      { symbol: 'W', name: 'Weight', unit: 'N', description: 'Aircraft weight.' },
      { symbol: 'rho', name: 'Air density', unit: 'kg/m3', description: 'Local atmospheric density.' },
      { symbol: 'S', name: 'Reference area', unit: 'm2', description: 'Wing reference area.' },
      { symbol: 'C_Lmax', name: 'Maximum lift coefficient', unit: '1', description: 'Wing maximum lift coefficient.' }
    ],
    assumptions: [
      'Level flight with lift equal to weight.',
      'C_Lmax is available and valid for the configuration.',
      'No thrust component along the lift axis.'
    ],
    applicability: 'Initial takeoff and landing speed screening.',
    limitations: [
      'Ignores load factor, flap configuration, and dynamic stall.',
      'A higher load factor raises the stall speed by sqrt(n).'
    ],
    sourceReferences: ['ref-faa-phak', 'ref-anderson-introduction-to-flight'],
    tags: ['stall', 'speed', 'flight mechanics', 'clmax']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-thrust-to-weight',
    title: 'Thrust-to-weight ratio',
    summary: 'Installed thrust divided by aircraft weight.',
    topic: 'flight-mechanics',
    discipline: 'Flight Mechanics',
    equation: 'T/W = T / (m * g)',
    variables: [
      { symbol: 'T', name: 'Installed thrust', unit: 'N', description: 'Total available thrust.' },
      { symbol: 'W', name: 'Weight', unit: 'N', description: 'm * g.' },
      { symbol: 'm', name: 'Mass', unit: 'kg', description: 'Aircraft mass.' },
      { symbol: 'g', name: 'Standard gravity', unit: 'm/s2', description: '9.80665 m/s2.' }
    ],
    assumptions: ['Static or stated thrust is used.', 'Thrust is compared at one flight condition.'],
    applicability: 'Takeoff, climb, and acceleration screening.',
    limitations: [
      'Ignores thrust lapse with speed and altitude.',
      'Does not include propeller efficiency or installation losses unless supplied.'
    ],
    sourceReferences: ['ref-nasa-glenn-bga', 'ref-faa-phak'],
    tags: ['thrust', 'weight', 'performance', 'takeoff']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-lift-to-drag',
    title: 'Lift-to-drag ratio',
    summary: 'Lift divided by drag at one condition.',
    topic: 'aerodynamics',
    discipline: 'Aerodynamics',
    equation: 'L/D = C_L / C_D',
    variables: [
      { symbol: 'L/D', name: 'Lift-to-drag ratio', unit: '1', description: 'Aerodynamic efficiency.' },
      { symbol: 'C_L', name: 'Lift coefficient', unit: '1', description: 'Dimensionless lift coefficient.' },
      { symbol: 'C_D', name: 'Drag coefficient', unit: '1', description: 'Dimensionless drag coefficient.' }
    ],
    assumptions: ['Lift and drag are evaluated at the same speed and density.'],
    applicability: 'Glide, range, and efficiency comparisons.',
    limitations: ['A single-point ratio does not describe the whole flight envelope.'],
    sourceReferences: ['ref-nasa-glenn-bga', 'ref-anderson-introduction-to-flight'],
    tags: ['lift to drag', 'efficiency', 'range', 'glide']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-climb-excess-power',
    title: 'Climb rate from excess power',
    summary: 'Rate of climb from excess thrust, speed, and weight for a small flight-path angle.',
    topic: 'flight-mechanics',
    discipline: 'Flight Mechanics',
    equation: 'ROC = (T - D) * V / W',
    variables: [
      { symbol: 'ROC', name: 'Rate of climb', unit: 'm/s', description: 'Vertical speed.' },
      { symbol: 'T', name: 'Thrust', unit: 'N', description: 'Available thrust.' },
      { symbol: 'D', name: 'Drag', unit: 'N', description: 'Aerodynamic drag.' },
      { symbol: 'V', name: 'True airspeed', unit: 'm/s', description: 'Speed along the flight path.' },
      { symbol: 'W', name: 'Weight', unit: 'N', description: 'Aircraft weight.' }
    ],
    assumptions: [
      'Small flight-path angle so cos(gamma) is approximately 1.',
      'Thrust acts along the flight path.',
      'Steady flight with no acceleration.'
    ],
    applicability: 'Preliminary climb-performance screening.',
    limitations: [
      'Ignores acceleration, wind, and thrust lapse.',
      'Does not model energy height or transition manoeuvres.'
    ],
    sourceReferences: ['ref-anderson-introduction-to-flight', 'ref-faa-phak'],
    tags: ['climb', 'excess power', 'performance', 'rate of climb']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-standard-atmosphere',
    title: 'ISA troposphere temperature and pressure',
    summary: 'International Standard Atmosphere temperature lapse and pressure ratio in the troposphere.',
    topic: 'atmosphere',
    discipline: 'Atmosphere',
    equation: 'T = T0 - L*h; p = p0 * (1 - L*h/T0)^(g/(R*L))',
    variables: [
      { symbol: 'T', name: 'Temperature', unit: 'K', description: 'Static temperature at altitude h.' },
      { symbol: 'p', name: 'Pressure', unit: 'Pa', description: 'Static pressure at altitude h.' },
      { symbol: 'h', name: 'Altitude', unit: 'm', description: 'Geopotential altitude.' },
      { symbol: 'T0', name: 'Sea-level temperature', unit: 'K', description: '288.15 K.' },
      { symbol: 'p0', name: 'Sea-level pressure', unit: 'Pa', description: '101325 Pa.' },
      { symbol: 'L', name: 'Lapse rate', unit: 'K/m', description: '0.0065 K/m.' }
    ],
    assumptions: [
      'Standard atmosphere, not measured weather.',
      'Troposphere only (below 11 km).',
      'Dry air with a constant gas constant.'
    ],
    applicability: 'Density and pressure estimates for engineering screening.',
    limitations: [
      'Not a weather model.',
      'Does not represent non-standard temperature or humidity.'
    ],
    sourceReferences: ['ref-nasa-atmosphere', 'ref-anderson-introduction-to-flight'],
    tags: ['atmosphere', 'isa', 'density', 'pressure', 'temperature']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-breguet-range',
    title: 'Breguet jet range',
    summary: 'Ideal cruise range from speed, fuel flow, aerodynamic efficiency, and mass ratio.',
    topic: 'flight-mechanics',
    discipline: 'Flight Mechanics',
    equation: 'R = (V / SFC) * (L/D) * ln(W0 / W1)',
    variables: [
      { symbol: 'R', name: 'Range', unit: 'm', description: 'Still-air range.' },
      { symbol: 'V', name: 'Cruise speed', unit: 'm/s', description: 'True airspeed.' },
      { symbol: 'SFC', name: 'Specific fuel consumption', unit: '1/m', description: 'Fuel mass flow per unit thrust, expressed consistently.' },
      { symbol: 'L/D', name: 'Lift-to-drag ratio', unit: '1', description: 'Cruise efficiency.' },
      { symbol: 'W0', name: 'Initial weight', unit: 'N', description: 'Weight at start of cruise.' },
      { symbol: 'W1', name: 'Final weight', unit: 'N', description: 'Weight at end of cruise.' }
    ],
    assumptions: [
      'Constant speed and lift-to-drag ratio.',
      'Fuel burn changes weight only.',
      'No wind, reserves, or climb/descent segments.'
    ],
    applicability: 'Order-of-magnitude range comparison, not mission planning.',
    limitations: [
      'Sensitive to units of specific fuel consumption.',
      'Ignores real engine deck, reserves, and wind.'
    ],
    sourceReferences: ['ref-anderson-introduction-to-flight', 'ref-faa-phak'],
    tags: ['range', 'breguet', 'cruise', 'performance', 'fuel']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-takeoff-ground-roll',
    title: 'Takeoff ground roll estimate',
    summary: 'Ground roll from liftoff speed and average net acceleration.',
    topic: 'flight-mechanics',
    discipline: 'Flight Mechanics',
    equation: 's = V_LO^2 / (2 * a_avg); a_avg = (T - D - mu * (W - L)) / m',
    variables: [
      { symbol: 's', name: 'Ground roll', unit: 'm', description: 'Distance from brake release to liftoff.' },
      { symbol: 'V_LO', name: 'Liftoff speed', unit: 'm/s', description: 'Speed at rotation/liftoff.' },
      { symbol: 'a_avg', name: 'Average acceleration', unit: 'm/s2', description: 'Mean net longitudinal acceleration.' },
      { symbol: 'T', name: 'Thrust', unit: 'N', description: 'Available thrust.' },
      { symbol: 'D', name: 'Drag', unit: 'N', description: 'Aerodynamic drag.' },
      { symbol: 'mu', name: 'Rolling friction coefficient', unit: '1', description: 'Effective wheel friction.' },
      { symbol: 'W', name: 'Weight', unit: 'N', description: 'Aircraft weight.' },
      { symbol: 'L', name: 'Lift', unit: 'N', description: 'Wing lift during the roll.' },
      { symbol: 'm', name: 'Mass', unit: 'kg', description: 'Aircraft mass.' }
    ],
    assumptions: [
      'Average acceleration represents the whole roll.',
      'Thrust and drag are constant or averaged.',
      'No wind or runway slope.'
    ],
    applicability: 'Preliminary runway-length screening.',
    limitations: [
      'Not a certification takeoff-distance method.',
      'Ignores rotation transition, braking, and rejected takeoff.'
    ],
    sourceReferences: ['ref-faa-phak', 'ref-anderson-introduction-to-flight'],
    tags: ['takeoff', 'ground roll', 'runway', 'performance']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-centre-of-gravity',
    title: 'Centre of gravity',
    summary: 'Mass-weighted mean position of all components.',
    topic: 'mass-properties',
    discipline: 'Mass Properties',
    equation: 'x_cg = sum(m_i * x_i) / sum(m_i)',
    variables: [
      { symbol: 'x_cg', name: 'Centre of gravity', unit: 'm', description: 'Mass-weighted position along x.' },
      { symbol: 'm_i', name: 'Component mass', unit: 'kg', description: 'Mass of component i.' },
      { symbol: 'x_i', name: 'Component position', unit: 'm', description: 'Position of component i along x.' }
    ],
    assumptions: [
      'Components are point masses at their recorded positions.',
      'The mass list is complete and current.'
    ],
    applicability: 'Balance and layout screening.',
    limitations: [
      'Does not compute moments of inertia.',
      'Does not model fuel movement or structural flexibility.'
    ],
    sourceReferences: ['ref-mit-ocw-16-001', 'ref-faa-phak'],
    tags: ['centre of gravity', 'cg', 'mass properties', 'balance']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-load-factor',
    title: 'Load factor',
    summary: 'Lift divided by weight.',
    topic: 'flight-mechanics',
    discipline: 'Flight Mechanics',
    equation: 'n = L / W',
    variables: [
      { symbol: 'n', name: 'Load factor', unit: '1', description: 'Dimensionless lift-to-weight ratio.' },
      { symbol: 'L', name: 'Lift', unit: 'N', description: 'Aerodynamic lift.' },
      { symbol: 'W', name: 'Weight', unit: 'N', description: 'Aircraft weight.' }
    ],
    assumptions: ['Lift and weight are evaluated at the same instant.'],
    applicability: 'Turn, pull-up, and structural screening.',
    limitations: ['Does not establish a structural limit or safety factor.'],
    sourceReferences: ['ref-faa-phak', 'ref-anderson-introduction-to-flight'],
    tags: ['load factor', 'turns', 'structures', 'lift']
  })
];
