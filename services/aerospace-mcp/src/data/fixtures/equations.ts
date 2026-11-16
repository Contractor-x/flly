import type { EquationRecord } from '../../domain/types.js';
import { KNOWLEDGE_SCHEMA_VERSION } from '../../domain/types.js';
import { ANDERSON_FLIGHT, NASA_GLENN } from './provenance.js';

/**
 * Standard engineering equations used by the FLLY model.
 *
 * These are definitional relationships rather than copied prose. Each record
 * states its assumptions, applicability, and limits so a client cannot present
 * a formula as a complete engineering method. Unit conventions are explicit:
 * the Breguet jet form uses SFC in s/m (equivalently kg/(N*s)), and the
 * propeller form converts BSFC from kg/(kW*h) with the stated factor.
 */

const V = KNOWLEDGE_SCHEMA_VERSION;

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
    recordVersion: '2.0.0',
    id: 'eq-breguet-range',
    title: 'Breguet jet range',
    summary:
      'Ideal cruise range for a jet from speed, thrust specific fuel consumption, aerodynamic efficiency, and mass ratio.',
    topic: 'flight-mechanics',
    discipline: 'Flight Mechanics',
    equation: 'R = (V / (g * SFC)) * (L/D) * ln(W0 / W1)',
    variables: [
      { symbol: 'R', name: 'Range', unit: 'm', description: 'Still-air range.' },
      { symbol: 'V', name: 'Cruise speed', unit: 'm/s', description: 'True airspeed.' },
      { symbol: 'SFC', name: 'Thrust specific fuel consumption', unit: 's/m', description: 'Fuel mass flow per unit thrust; s/m is identical to kg/(N*s).' },
      { symbol: 'g', name: 'Standard gravity', unit: 'm/s2', description: '9.80665 m/s2.' },
      { symbol: 'L/D', name: 'Lift-to-drag ratio', unit: '1', description: 'Cruise efficiency.' },
      { symbol: 'W0', name: 'Initial weight', unit: 'N', description: 'Weight at start of cruise.' },
      { symbol: 'W1', name: 'Final weight', unit: 'N', description: 'Weight at end of cruise.' }
    ],
    assumptions: [
      'Constant speed and lift-to-drag ratio.',
      'Fuel burn changes weight only.',
      'No wind, reserves, or climb/descent segments.',
      'SFC is expressed in s/m, so a value in kg/(kN*s) must be divided by 1000 before use.'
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
    id: 'eq-breguet-propeller-range',
    title: 'Breguet propeller range',
    summary:
      'Ideal cruise range for a propeller aircraft from propeller efficiency, brake specific fuel consumption, and mass ratio.',
    topic: 'flight-mechanics',
    discipline: 'Flight Mechanics',
    equation: 'R = (3.6e6 * eta_p / (g * BSFC)) * (L/D) * ln(W0 / W1)',
    variables: [
      { symbol: 'R', name: 'Range', unit: 'm', description: 'Still-air range.' },
      { symbol: 'eta_p', name: 'Propeller efficiency', unit: '1', description: 'Propulsive efficiency of the propeller.' },
      { symbol: 'BSFC', name: 'Brake specific fuel consumption', unit: 'kg/(kW*h)', description: 'Fuel mass per shaft energy; the 3.6e6 factor converts kW*h to J.' },
      { symbol: 'g', name: 'Standard gravity', unit: 'm/s2', description: '9.80665 m/s2.' },
      { symbol: 'L/D', name: 'Lift-to-drag ratio', unit: '1', description: 'Cruise efficiency.' },
      { symbol: 'W0', name: 'Initial weight', unit: 'N', description: 'Weight at start of cruise.' },
      { symbol: 'W1', name: 'Final weight', unit: 'N', description: 'Weight at end of cruise.' }
    ],
    assumptions: [
      'Constant speed, propeller efficiency, and lift-to-drag ratio.',
      'BSFC is in kg/(kW*h) and the 3.6e6 factor converts it to kg/J.',
      'No wind, reserves, or climb/descent segments.'
    ],
    applicability: 'Order-of-magnitude range comparison for piston and turboprop aircraft.',
    limitations: [
      'Propeller efficiency varies with advance ratio and power.',
      'Does not model engine lapse with altitude.'
    ],
    sourceReferences: ['ref-anderson-introduction-to-flight', 'ref-nasa-propulsion'],
    tags: ['range', 'breguet', 'propeller', 'bsfc', 'performance']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-jet-endurance',
    title: 'Jet endurance',
    summary: 'Ideal cruise endurance for a jet from specific fuel consumption and mass ratio.',
    topic: 'flight-mechanics',
    discipline: 'Flight Mechanics',
    equation: 'E = (1 / (g * SFC)) * (L/D) * ln(W0 / W1)',
    variables: [
      { symbol: 'E', name: 'Endurance', unit: 's', description: 'Still-air time aloft.' },
      { symbol: 'SFC', name: 'Thrust specific fuel consumption', unit: 's/m', description: 'Fuel mass flow per unit thrust.' },
      { symbol: 'g', name: 'Standard gravity', unit: 'm/s2', description: '9.80665 m/s2.' },
      { symbol: 'L/D', name: 'Lift-to-drag ratio', unit: '1', description: 'Cruise efficiency.' },
      { symbol: 'W0', name: 'Initial weight', unit: 'N', description: 'Weight at start of cruise.' },
      { symbol: 'W1', name: 'Final weight', unit: 'N', description: 'Weight at end of cruise.' }
    ],
    assumptions: ['Constant lift-to-drag ratio and specific fuel consumption.'],
    applicability: 'Screening endurance comparisons.',
    limitations: ['Ignores reserves, wind, and engine lapse.'],
    sourceReferences: ['ref-anderson-introduction-to-flight'],
    tags: ['endurance', 'jet', 'breguet', 'performance']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-propeller-endurance',
    title: 'Propeller endurance',
    summary: 'Ideal cruise endurance for a propeller aircraft from BSFC and mass ratio.',
    topic: 'flight-mechanics',
    discipline: 'Flight Mechanics',
    equation: 'E = (3.6e6 * eta_p / (g * BSFC)) * (L/D) * ln(W0 / W1) / V',
    variables: [
      { symbol: 'E', name: 'Endurance', unit: 's', description: 'Still-air time aloft.' },
      { symbol: 'eta_p', name: 'Propeller efficiency', unit: '1', description: 'Propulsive efficiency.' },
      { symbol: 'BSFC', name: 'Brake specific fuel consumption', unit: 'kg/(kW*h)', description: 'Fuel mass per shaft energy.' },
      { symbol: 'g', name: 'Standard gravity', unit: 'm/s2', description: '9.80665 m/s2.' },
      { symbol: 'L/D', name: 'Lift-to-drag ratio', unit: '1', description: 'Cruise efficiency.' },
      { symbol: 'W0', name: 'Initial weight', unit: 'N', description: 'Weight at start of cruise.' },
      { symbol: 'W1', name: 'Final weight', unit: 'N', description: 'Weight at end of cruise.' },
      { symbol: 'V', name: 'Cruise speed', unit: 'm/s', description: 'True airspeed.' }
    ],
    assumptions: ['Constant speed, propeller efficiency, and lift-to-drag ratio.'],
    applicability: 'Screening endurance comparisons for propeller aircraft.',
    limitations: ['Ignores reserves, wind, and engine lapse.'],
    sourceReferences: ['ref-anderson-introduction-to-flight', 'ref-nasa-propulsion'],
    tags: ['endurance', 'propeller', 'breguet', 'performance']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-induced-drag',
    title: 'Induced drag coefficient',
    summary: 'Induced drag coefficient from lift coefficient, aspect ratio, and span efficiency.',
    topic: 'aerodynamics',
    discipline: 'Aerodynamics',
    equation: 'C_Di = C_L^2 / (pi * A * e)',
    variables: [
      { symbol: 'C_Di', name: 'Induced drag coefficient', unit: '1', description: 'Drag due to lift.' },
      { symbol: 'C_L', name: 'Lift coefficient', unit: '1', description: 'Dimensionless lift coefficient.' },
      { symbol: 'A', name: 'Aspect ratio', unit: '1', description: 'Wingspan squared divided by reference area.' },
      { symbol: 'e', name: 'Oswald efficiency', unit: '1', description: 'Span efficiency factor.' }
    ],
    assumptions: ['Elliptical or near-elliptical loading approximated by one efficiency factor.'],
    applicability: 'Induced-drag estimates below stall.',
    limitations: ['Not valid for separated flow or strong ground effect.'],
    sourceReferences: ['ref-nasa-glenn-bga', 'ref-anderson-fundamentals-aerodynamics'],
    tags: ['induced drag', 'drag', 'aspect ratio', 'aerodynamics']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-reynolds-number',
    title: 'Reynolds number',
    summary: 'Ratio of inertial to viscous forces for a characteristic length.',
    topic: 'aerodynamics',
    discipline: 'Aerodynamics',
    equation: 'Re = rho * V * c / mu',
    variables: [
      { symbol: 'Re', name: 'Reynolds number', unit: '1', description: 'Dimensionless similarity parameter.' },
      { symbol: 'rho', name: 'Air density', unit: 'kg/m3', description: 'Local density.' },
      { symbol: 'V', name: 'True airspeed', unit: 'm/s', description: 'Free-stream speed.' },
      { symbol: 'c', name: 'Chord length', unit: 'm', description: 'Characteristic length.' },
      { symbol: 'mu', name: 'Dynamic viscosity', unit: 'Pa*s', description: 'Local dynamic viscosity.' }
    ],
    assumptions: ['Constant fluid properties over the characteristic length.'],
    applicability: 'Boundary-layer and airfoil-data scaling.',
    limitations: ['Does not capture compressibility or surface roughness by itself.'],
    sourceReferences: ['ref-anderson-fundamentals-aerodynamics', 'ref-abbott-von-doenhoff'],
    tags: ['reynolds number', 'viscosity', 'similarity', 'aerodynamics']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-mach-number',
    title: 'Mach number',
    summary: 'True airspeed divided by the local speed of sound.',
    topic: 'aerodynamics',
    discipline: 'Aerodynamics',
    equation: 'M = V / a',
    variables: [
      { symbol: 'M', name: 'Mach number', unit: '1', description: 'Dimensionless speed ratio.' },
      { symbol: 'V', name: 'True airspeed', unit: 'm/s', description: 'Free-stream speed.' },
      { symbol: 'a', name: 'Speed of sound', unit: 'm/s', description: 'Local speed of sound.' }
    ],
    assumptions: ['Local speed of sound is evaluated at the same atmospheric state.'],
    applicability: 'Compressibility screening and shock-free range checks.',
    limitations: ['Mach number alone does not describe Reynolds or angle-of-attack effects.'],
    sourceReferences: ['ref-nasa-glenn-bga', 'ref-anderson-fundamentals-aerodynamics'],
    tags: ['mach', 'compressibility', 'speed of sound', 'aerodynamics']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-speed-of-sound',
    title: 'Speed of sound in an ideal gas',
    summary: 'Speed of sound from ratio of specific heats, gas constant, and temperature.',
    topic: 'atmosphere',
    discipline: 'Atmosphere',
    equation: 'a = sqrt(gamma * R * T)',
    variables: [
      { symbol: 'a', name: 'Speed of sound', unit: 'm/s', description: 'Local speed of sound.' },
      { symbol: 'gamma', name: 'Ratio of specific heats', unit: '1', description: '1.4 for air at standard conditions.' },
      { symbol: 'R', name: 'Specific gas constant', unit: 'J/(kg*K)', description: '287.05 J/(kg*K) for dry air.' },
      { symbol: 'T', name: 'Temperature', unit: 'K', description: 'Static temperature.' }
    ],
    assumptions: ['Calorically perfect ideal gas.'],
    applicability: 'Atmospheric and compressibility screening.',
    limitations: ['Real-gas and humidity effects are ignored.'],
    sourceReferences: ['ref-nasa-atmosphere', 'ref-anderson-fundamentals-aerodynamics'],
    tags: ['speed of sound', 'atmosphere', 'compressibility']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-isentropic-pressure',
    title: 'Isentropic pressure ratio',
    summary: 'Pressure ratio behind an isentropic compression or expansion.',
    topic: 'aerodynamics',
    discipline: 'Aerodynamics',
    equation: 'p / p0 = (1 + ((gamma - 1) / 2) * M^2)^(-gamma / (gamma - 1))',
    variables: [
      { symbol: 'p', name: 'Static pressure', unit: 'Pa', description: 'Local static pressure.' },
      { symbol: 'p0', name: 'Total pressure', unit: 'Pa', description: 'Stagnation pressure.' },
      { symbol: 'gamma', name: 'Ratio of specific heats', unit: '1', description: '1.4 for air.' },
      { symbol: 'M', name: 'Mach number', unit: '1', description: 'Free-stream Mach number.' }
    ],
    assumptions: ['Isentropic, calorically perfect gas.', 'No shock losses.'],
    applicability: 'Pitot-static and nozzle screening.',
    limitations: ['Not valid across a shock.', 'Ignores real-gas and viscous losses.'],
    sourceReferences: ['ref-naca-1135', 'ref-anderson-fundamentals-aerodynamics'],
    tags: ['isentropic', 'pressure ratio', 'compressible flow', 'mach']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-air-density',
    title: 'Air density from ideal gas',
    summary: 'Density from static pressure and temperature.',
    topic: 'atmosphere',
    discipline: 'Atmosphere',
    equation: 'rho = p / (R * T)',
    variables: [
      { symbol: 'rho', name: 'Air density', unit: 'kg/m3', description: 'Local density.' },
      { symbol: 'p', name: 'Static pressure', unit: 'Pa', description: 'Local static pressure.' },
      { symbol: 'R', name: 'Specific gas constant', unit: 'J/(kg*K)', description: '287.05 J/(kg*K) for dry air.' },
      { symbol: 'T', name: 'Temperature', unit: 'K', description: 'Static temperature.' }
    ],
    assumptions: ['Dry air treated as an ideal gas.'],
    applicability: 'Atmosphere and performance calculations.',
    limitations: ['Humidity and real-gas effects are ignored.'],
    sourceReferences: ['ref-nasa-atmosphere', 'ref-anderson-introduction-to-flight'],
    tags: ['density', 'ideal gas', 'atmosphere']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-hydrostatic',
    title: 'Hydrostatic equation',
    summary: 'Pressure change with altitude in a stationary atmosphere.',
    topic: 'atmosphere',
    discipline: 'Atmosphere',
    equation: 'dp/dh = -rho * g',
    variables: [
      { symbol: 'dp/dh', name: 'Pressure gradient', unit: 'Pa/m', description: 'Rate of pressure change with altitude.' },
      { symbol: 'rho', name: 'Air density', unit: 'kg/m3', description: 'Local density.' },
      { symbol: 'g', name: 'Standard gravity', unit: 'm/s2', description: '9.80665 m/s2.' }
    ],
    assumptions: ['Stationary atmosphere with no vertical acceleration.'],
    applicability: 'Deriving standard-atmosphere pressure profiles.',
    limitations: ['Does not model weather or vertical motion.'],
    sourceReferences: ['ref-nasa-atmosphere', 'ref-iso-2533'],
    tags: ['hydrostatic', 'atmosphere', 'pressure', 'altitude']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-wing-loading',
    title: 'Wing loading',
    summary: 'Weight divided by wing reference area.',
    topic: 'flight-mechanics',
    discipline: 'Flight Mechanics',
    equation: 'W/S = m * g / S',
    variables: [
      { symbol: 'W/S', name: 'Wing loading', unit: 'Pa', description: 'Weight per unit wing area; Pa equals N/m2.' },
      { symbol: 'm', name: 'Mass', unit: 'kg', description: 'Aircraft mass.' },
      { symbol: 'g', name: 'Standard gravity', unit: 'm/s2', description: '9.80665 m/s2.' },
      { symbol: 'S', name: 'Reference area', unit: 'm2', description: 'Wing reference area.' }
    ],
    assumptions: ['Reference area is defined consistently with the aircraft data.'],
    applicability: 'Stall-speed, ride-quality, and sizing comparisons.',
    limitations: ['A single value does not describe span loading or local loading.'],
    sourceReferences: ['ref-raymer-aircraft-design', 'ref-faa-phak'],
    tags: ['wing loading', 'mass', 'area', 'performance']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-power-to-weight',
    title: 'Power-to-weight ratio',
    summary: 'Installed power divided by aircraft weight.',
    topic: 'flight-mechanics',
    discipline: 'Flight Mechanics',
    equation: 'P/W = P / (m * g)',
    variables: [
      { symbol: 'P/W', name: 'Power-to-weight ratio', unit: 'm/s', description: 'Installed power per unit weight; W/N equals m/s.' },
      { symbol: 'm', name: 'Mass', unit: 'kg', description: 'Aircraft mass.' },
      { symbol: 'g', name: 'Standard gravity', unit: 'm/s2', description: '9.80665 m/s2.' },
      { symbol: 'P', name: 'Installed power', unit: 'W', description: 'Shaft or electrical power.' }
    ],
    assumptions: ['Installed power is quoted at a defined condition.'],
    applicability: 'Climb and field-performance screening.',
    limitations: ['Does not include propeller efficiency or thrust lapse.'],
    sourceReferences: ['ref-raymer-aircraft-design', 'ref-nasa-propulsion'],
    tags: ['power loading', 'performance', 'climb']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-turn-rate',
    title: 'Steady turn rate',
    summary: 'Turn rate for a level coordinated turn at load factor n.',
    topic: 'flight-mechanics',
    discipline: 'Flight Mechanics',
    equation: 'omega = g * sqrt(n^2 - 1) / V',
    variables: [
      { symbol: 'omega', name: 'Turn rate', unit: 'rad/s', description: 'Angular velocity about the vertical axis.' },
      { symbol: 'g', name: 'Standard gravity', unit: 'm/s2', description: '9.80665 m/s2.' },
      { symbol: 'n', name: 'Load factor', unit: '1', description: 'Lift divided by weight.' },
      { symbol: 'V', name: 'True airspeed', unit: 'm/s', description: 'True airspeed.' }
    ],
    assumptions: ['Level coordinated turn', 'Constant speed and load factor'],
    applicability: 'Turn-performance screening.',
    limitations: ['Ignores thrust, drag, and structural limits.'],
    sourceReferences: ['ref-anderson-introduction-to-flight', 'ref-naval-aviators-aerodynamics'],
    tags: ['turn rate', 'load factor', 'manoeuvre', 'performance']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-turn-radius',
    title: 'Steady turn radius',
    summary: 'Turn radius for a level coordinated turn at load factor n.',
    topic: 'flight-mechanics',
    discipline: 'Flight Mechanics',
    equation: 'r = V^2 / (g * sqrt(n^2 - 1))',
    variables: [
      { symbol: 'r', name: 'Turn radius', unit: 'm', description: 'Horizontal turn radius.' },
      { symbol: 'V', name: 'True airspeed', unit: 'm/s', description: 'True airspeed.' },
      { symbol: 'g', name: 'Standard gravity', unit: 'm/s2', description: '9.80665 m/s2.' },
      { symbol: 'n', name: 'Load factor', unit: '1', description: 'Lift divided by weight.' }
    ],
    assumptions: ['Level coordinated turn', 'Constant speed and load factor'],
    applicability: 'Manoeuvring and airspace screening.',
    limitations: ['Ignores thrust, drag, and structural limits.'],
    sourceReferences: ['ref-anderson-introduction-to-flight', 'ref-naval-aviators-aerodynamics'],
    tags: ['turn radius', 'load factor', 'manoeuvre', 'performance']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-landing-ground-roll',
    title: 'Landing ground roll estimate',
    summary: 'Ground roll from touchdown speed and average braking deceleration.',
    topic: 'flight-mechanics',
    discipline: 'Flight Mechanics',
    equation: 's = V_TD^2 / (2 * a_brake); a_brake = (D + mu * (W - L)) / m',
    variables: [
      { symbol: 's', name: 'Ground roll', unit: 'm', description: 'Distance from touchdown to stop.' },
      { symbol: 'V_TD', name: 'Touchdown speed', unit: 'm/s', description: 'Speed at touchdown.' },
      { symbol: 'a_brake', name: 'Average deceleration', unit: 'm/s2', description: 'Mean deceleration during the roll.' },
      { symbol: 'D', name: 'Drag', unit: 'N', description: 'Aerodynamic drag.' },
      { symbol: 'mu', name: 'Braking friction coefficient', unit: '1', description: 'Effective wheel-brake friction.' },
      { symbol: 'W', name: 'Weight', unit: 'N', description: 'Aircraft weight.' },
      { symbol: 'L', name: 'Lift', unit: 'N', description: 'Wing lift during the roll.' },
      { symbol: 'm', name: 'Mass', unit: 'kg', description: 'Aircraft mass.' }
    ],
    assumptions: ['Average deceleration represents the whole roll.', 'No wind or runway slope.'],
    applicability: 'Preliminary landing-distance screening.',
    limitations: ['Not a certification landing-distance method.', 'Ignores brake fade and reverse thrust.'],
    sourceReferences: ['ref-faa-phak', 'ref-anderson-introduction-to-flight'],
    tags: ['landing', 'ground roll', 'runway', 'performance']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-propeller-advance-ratio',
    title: 'Propeller advance ratio',
    summary: 'Forward speed per propeller revolution.',
    topic: 'propulsion',
    discipline: 'Propulsion',
    equation: 'J = V / (n * D)',
    variables: [
      { symbol: 'J', name: 'Advance ratio', unit: '1', description: 'Dimensionless advance ratio.' },
      { symbol: 'V', name: 'True airspeed', unit: 'm/s', description: 'Free-stream speed.' },
      { symbol: 'n', name: 'Rotational speed', unit: '1/s', description: 'Revolutions per second.' },
      { symbol: 'D', name: 'Propeller diameter', unit: 'm', description: 'Propeller diameter.' }
    ],
    assumptions: ['Propeller operates as a single disc.'],
    applicability: 'Propeller-map and efficiency screening.',
    limitations: ['Does not describe blade twist, compressibility, or Reynolds effects.'],
    sourceReferences: ['ref-nasa-propulsion', 'ref-anderson-introduction-to-flight'],
    tags: ['propeller', 'advance ratio', 'propulsion']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-propeller-thrust',
    title: 'Propeller thrust coefficient',
    summary: 'Thrust from thrust coefficient, density, rotational speed, and diameter.',
    topic: 'propulsion',
    discipline: 'Propulsion',
    equation: 'T = C_T * rho * n^2 * D^4',
    variables: [
      { symbol: 'T', name: 'Thrust', unit: 'N', description: 'Propeller thrust.' },
      { symbol: 'C_T', name: 'Thrust coefficient', unit: '1', description: 'Propeller thrust coefficient.' },
      { symbol: 'rho', name: 'Air density', unit: 'kg/m3', description: 'Local density.' },
      { symbol: 'n', name: 'Rotational speed', unit: '1/s', description: 'Revolutions per second.' },
      { symbol: 'D', name: 'Propeller diameter', unit: 'm', description: 'Propeller diameter.' }
    ],
    assumptions: ['C_T is known for the operating advance ratio.'],
    applicability: 'Propeller thrust screening.',
    limitations: ['C_T varies with advance ratio and Mach number.'],
    sourceReferences: ['ref-nasa-propulsion'],
    tags: ['propeller', 'thrust', 'propulsion']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-propeller-efficiency',
    title: 'Propeller efficiency',
    summary: 'Propeller efficiency from advance ratio, thrust coefficient, and power coefficient.',
    topic: 'propulsion',
    discipline: 'Propulsion',
    equation: 'eta_p = J * C_T / C_P',
    variables: [
      { symbol: 'eta_p', name: 'Propeller efficiency', unit: '1', description: 'Useful power divided by shaft power.' },
      { symbol: 'J', name: 'Advance ratio', unit: '1', description: 'V / (n*D).' },
      { symbol: 'C_T', name: 'Thrust coefficient', unit: '1', description: 'Propeller thrust coefficient.' },
      { symbol: 'C_P', name: 'Power coefficient', unit: '1', description: 'Propeller power coefficient.' }
    ],
    assumptions: ['C_T and C_P are evaluated at the same advance ratio.'],
    applicability: 'Propeller-performance screening.',
    limitations: ['Coefficients must come from a valid propeller map.'],
    sourceReferences: ['ref-nasa-propulsion'],
    tags: ['propeller', 'efficiency', 'propulsion']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-jet-thrust',
    title: 'Jet thrust',
    summary: 'Thrust from mass flow and momentum plus pressure-area terms.',
    topic: 'propulsion',
    discipline: 'Propulsion',
    equation: 'F = mdot * (V_e - V_0) + (p_e - p_0) * A_e',
    variables: [
      { symbol: 'F', name: 'Thrust', unit: 'N', description: 'Net engine thrust.' },
      { symbol: 'mdot', name: 'Mass flow', unit: 'kg/s', description: 'Exhaust mass flow.' },
      { symbol: 'V_e', name: 'Exhaust velocity', unit: 'm/s', description: 'Exhaust velocity.' },
      { symbol: 'V_0', name: 'Free-stream velocity', unit: 'm/s', description: 'Flight speed.' },
      { symbol: 'p_e', name: 'Exhaust pressure', unit: 'Pa', description: 'Nozzle-exit static pressure.' },
      { symbol: 'p_0', name: 'Ambient pressure', unit: 'Pa', description: 'Free-stream static pressure.' },
      { symbol: 'A_e', name: 'Exit area', unit: 'm2', description: 'Nozzle-exit area.' }
    ],
    assumptions: ['Steady one-dimensional flow', 'Uniform exit conditions'],
    applicability: 'Jet-engine thrust screening.',
    limitations: ['Does not model installation losses or flow non-uniformity.'],
    sourceReferences: ['ref-nasa-propulsion', 'ref-naca-1135'],
    tags: ['jet', 'thrust', 'momentum', 'propulsion']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-propulsive-efficiency',
    title: 'Propulsive efficiency',
    summary: 'Ideal propulsive efficiency for a simple jet.',
    topic: 'propulsion',
    discipline: 'Propulsion',
    equation: 'eta_p = 2 * V_0 / (V_0 + V_e)',
    variables: [
      { symbol: 'eta_p', name: 'Propulsive efficiency', unit: '1', description: 'Useful thrust power divided by jet power.' },
      { symbol: 'V_0', name: 'Free-stream velocity', unit: 'm/s', description: 'Flight speed.' },
      { symbol: 'V_e', name: 'Exhaust velocity', unit: 'm/s', description: 'Exhaust velocity.' }
    ],
    assumptions: ['Single ideal jet with equal mass flow in and out.', 'No pressure thrust.'],
    applicability: 'Comparing high-bypass and low-bypass concepts.',
    limitations: ['A real engine includes fan, core, and installation losses.'],
    sourceReferences: ['ref-nasa-propulsion'],
    tags: ['propulsive efficiency', 'jet', 'propulsion']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-thermal-efficiency',
    title: 'Ideal Brayton thermal efficiency',
    summary: 'Ideal cycle thermal efficiency from overall pressure ratio.',
    topic: 'propulsion',
    discipline: 'Propulsion',
    equation: 'eta_th = 1 - 1 / OPR^((gamma - 1) / gamma)',
    variables: [
      { symbol: 'eta_th', name: 'Thermal efficiency', unit: '1', description: 'Ideal Brayton efficiency.' },
      { symbol: 'OPR', name: 'Overall pressure ratio', unit: '1', description: 'Compressor pressure ratio.' },
      { symbol: 'gamma', name: 'Ratio of specific heats', unit: '1', description: '1.4 for air.' }
    ],
    assumptions: ['Ideal cold-air-standard Brayton cycle', 'No component losses'],
    applicability: 'Cycle-efficiency screening.',
    limitations: ['Real engines have compressor, turbine, and combustor losses.'],
    sourceReferences: ['ref-nasa-propulsion', 'ref-naca-1135'],
    tags: ['thermal efficiency', 'brayton', 'cycle', 'propulsion']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-beam-bending-stress',
    title: 'Beam bending stress',
    summary: 'Bending stress from moment, distance to the neutral axis, and second moment of area.',
    topic: 'structures',
    discipline: 'Structures',
    equation: 'sigma = M * c / I',
    variables: [
      { symbol: 'sigma', name: 'Bending stress', unit: 'Pa', description: 'Normal stress at distance c.' },
      { symbol: 'M', name: 'Bending moment', unit: 'N*m', description: 'Applied bending moment.' },
      { symbol: 'c', name: 'Distance from neutral axis', unit: 'm', description: 'Distance to the extreme fibre.' },
      { symbol: 'I', name: 'Second moment of area', unit: 'm4', description: 'Section second moment of area.' }
    ],
    assumptions: ['Linear-elastic, small-deflection Euler-Bernoulli beam.'],
    applicability: 'Preliminary spar and beam sizing.',
    limitations: ['Not valid for buckling, plasticity, or composite failure.'],
    sourceReferences: ['ref-mit-ocw-16-001', 'ref-shevell-fundamentals-flight'],
    tags: ['bending', 'stress', 'beam', 'structures']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-rectangle-second-moment',
    title: 'Rectangular second moment of area',
    summary: 'Second moment of area for a solid rectangle about its centroidal axis.',
    topic: 'structures',
    discipline: 'Structures',
    equation: 'I = b * h^3 / 12',
    variables: [
      { symbol: 'I', name: 'Second moment of area', unit: 'm4', description: 'Centroidal second moment of area.' },
      { symbol: 'b', name: 'Width', unit: 'm', description: 'Rectangle width.' },
      { symbol: 'h', name: 'Height', unit: 'm', description: 'Rectangle height.' }
    ],
    assumptions: ['Solid rectangular section', 'Bending about the centroidal axis parallel to b'],
    applicability: 'Simple section-property estimates.',
    limitations: ['Not valid for thin-walled, composite, or tapered sections without correction.'],
    sourceReferences: ['ref-mit-ocw-16-001'],
    tags: ['second moment of area', 'rectangle', 'section properties', 'structures']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-euler-buckling',
    title: 'Euler column buckling load',
    summary: 'Critical buckling load for a slender pinned-ended column.',
    topic: 'structures',
    discipline: 'Structures',
    equation: 'P_cr = pi^2 * E * I / L^2',
    variables: [
      { symbol: 'P_cr', name: 'Critical buckling load', unit: 'N', description: 'Elastic buckling load.' },
      { symbol: 'E', name: 'Young\u2019s modulus', unit: 'Pa', description: 'Material elastic modulus.' },
      { symbol: 'I', name: 'Second moment of area', unit: 'm4', description: 'Minimum section second moment of area.' },
      { symbol: 'L', name: 'Effective length', unit: 'm', description: 'Column effective length.' }
    ],
    assumptions: ['Pinned-ended column', 'Linear-elastic material', 'No initial imperfection'],
    applicability: 'Slender-strut screening.',
    limitations: ['Not valid for stocky columns or inelastic buckling.'],
    sourceReferences: ['ref-mit-ocw-16-001'],
    tags: ['buckling', 'column', 'structures', 'stability']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-fuel-mass-fraction',
    title: 'Breguet fuel mass fraction',
    summary: 'Fuel mass fraction implied by a desired jet cruise range.',
    topic: 'flight-mechanics',
    discipline: 'Flight Mechanics',
    equation: 'm_fuel / m_0 = 1 - exp(-R * g * SFC / (V * (L/D)))',
    variables: [
      { symbol: 'm_fuel', name: 'Fuel mass', unit: 'kg', description: 'Consumable fuel mass.' },
      { symbol: 'm_0', name: 'Initial mass', unit: 'kg', description: 'Mass at start of cruise.' },
      { symbol: 'R', name: 'Range', unit: 'm', description: 'Still-air range.' },
      { symbol: 'g', name: 'Standard gravity', unit: 'm/s2', description: '9.80665 m/s2.' },
      { symbol: 'SFC', name: 'Thrust specific fuel consumption', unit: 's/m', description: 'Fuel mass flow per unit thrust.' },
      { symbol: 'V', name: 'Cruise speed', unit: 'm/s', description: 'True airspeed.' },
      { symbol: 'L/D', name: 'Lift-to-drag ratio', unit: '1', description: 'Cruise efficiency.' }
    ],
    assumptions: ['Constant speed, SFC, and lift-to-drag ratio.'],
    applicability: 'Initial fuel-fraction and range-trade screening.',
    limitations: ['Ignores reserves, climb, descent, and wind.'],
    sourceReferences: ['ref-anderson-introduction-to-flight', 'ref-raymer-aircraft-design'],
    tags: ['fuel fraction', 'range', 'breguet', 'mass properties']
  }),
  equation({
    recordVersion: '1.0.0',
    id: 'eq-specific-energy-height',
    title: 'Specific energy height',
    summary: 'Energy height from altitude and speed.',
    topic: 'flight-mechanics',
    discipline: 'Flight Mechanics',
    equation: 'E_s = h + V^2 / (2 * g)',
    variables: [
      { symbol: 'E_s', name: 'Specific energy height', unit: 'm', description: 'Energy per unit weight.' },
      { symbol: 'h', name: 'Altitude', unit: 'm', description: 'Geometric altitude.' },
      { symbol: 'V', name: 'True airspeed', unit: 'm/s', description: 'True airspeed.' },
      { symbol: 'g', name: 'Standard gravity', unit: 'm/s2', description: '9.80665 m/s2.' }
    ],
    assumptions: ['Total energy per unit weight', 'No thrust or drag work in the definition'],
    applicability: 'Energy-manoeuvre and climb scheduling.',
    limitations: ['Does not include stored fuel or system energy.'],
    sourceReferences: ['ref-anderson-introduction-to-flight', 'ref-naval-aviators-aerodynamics'],
    tags: ['energy height', 'specific energy', 'performance', 'climb']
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
