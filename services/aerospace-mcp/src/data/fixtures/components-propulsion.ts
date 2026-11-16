import type { ComponentRecord } from '../../domain/types.js';
import { component, spec } from './component-helpers.js';
import { fllyEstimate, NASA_PROPULSION } from './provenance.js';

/**
 * Propulsion components: engine installations, propellers, and fuel systems.
 *
 * Every numeric value is an FLLY estimate unless a provenance entry says
 * otherwise. The records are sized so that a reader can check mass, thrust or
 * power, and fuel consumption against the aircraft studies that reference them.
 */

const engineInterface = (): ComponentRecord['interfaces'] => [
  { id: 'engine-mount', label: 'Engine mount', kind: 'engine-mount', accepts: ['engine-mount'] }
];

const propInterface = (): ComponentRecord['interfaces'] => [
  { id: 'propeller-mount', label: 'Propeller shaft', kind: 'propeller-mount', accepts: ['propeller-mount'] }
];

const fuelInterface = (): ComponentRecord['interfaces'] => [
  { id: 'fuel-bay', label: 'Fuel bay', kind: 'fuel-bay', accepts: ['fuel-bay'] }
];

export const PROPULSION_COMPONENTS: ComponentRecord[] = [
  // ---------------------------------------------------------------------------
  // Turbofans
  // ---------------------------------------------------------------------------
  component({
    recordVersion: '1.0.0',
    id: 'engine-turbofan-tf8',
    title: 'TF8 small turbofan',
    summary:
      'Small high-bypass turbofan for a business-jet or UAV study. Thrust and mass are order-of-magnitude estimates, not a cycle deck.',
    model: 'EDU-ENG-03',
    category: 'engines',
    mass: { value: 180, unit: 'kg' },
    dimensions: { diameter: { value: 0.55, unit: 'm' }, length: { value: 1.4, unit: 'm' } },
    specifications: [
      spec('maxThrust', 'Maximum sea-level thrust', 'force', 8000, 'N'),
      spec('bypassRatio', 'Bypass ratio', 'ratio', 4.0, '1'),
      spec('pressureRatio', 'Overall pressure ratio', 'ratio', 20, '1'),
      spec('specificFuelConsumption', 'Cruise TSFC', 'specific-fuel-consumption', 0.017, 'kg/(kN*s)')
    ],
    interfaces: engineInterface(),
    provenance: [fllyEstimate('Screening estimate for a small turbofan; no manufacturer data.')],
    sourceReferences: ['ref-flly-dataset', 'ref-nasa-propulsion'],
    tags: ['turbofan', 'small', 'business jet', 'uav', 'propulsion']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'engine-turbofan-tf18',
    title: 'TF18 regional turbofan',
    summary:
      'Medium-bypass turbofan sized for a regional jet. The specific fuel consumption is a cruise estimate; take-off and climb values differ.',
    model: 'EDU-ENG-04',
    category: 'engines',
    mass: { value: 320, unit: 'kg' },
    dimensions: { diameter: { value: 0.75, unit: 'm' }, length: { value: 1.9, unit: 'm' } },
    specifications: [
      spec('maxThrust', 'Maximum sea-level thrust', 'force', 18000, 'N'),
      spec('bypassRatio', 'Bypass ratio', 'ratio', 5.0, '1'),
      spec('pressureRatio', 'Overall pressure ratio', 'ratio', 24, '1'),
      spec('specificFuelConsumption', 'Cruise TSFC', 'specific-fuel-consumption', 0.016, 'kg/(kN*s)')
    ],
    interfaces: engineInterface(),
    provenance: [fllyEstimate('Screening estimate for a regional turbofan; no manufacturer data.')],
    sourceReferences: ['ref-flly-dataset', 'ref-nasa-propulsion'],
    tags: ['turbofan', 'regional', 'propulsion']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'engine-turbofan-tf120',
    title: 'TF120 transport turbofan',
    summary:
      'High-bypass turbofan for a 120-seat narrowbody study. The fan diameter and mass are consistent with the wing and gear records but are not a real engine.',
    model: 'EDU-ENG-05',
    category: 'engines',
    mass: { value: 2400, unit: 'kg' },
    dimensions: { diameter: { value: 1.9, unit: 'm' }, length: { value: 4.2, unit: 'm' } },
    specifications: [
      spec('maxThrust', 'Maximum sea-level thrust', 'force', 120000, 'N'),
      spec('bypassRatio', 'Bypass ratio', 'ratio', 9.5, '1'),
      spec('pressureRatio', 'Overall pressure ratio', 'ratio', 38, '1'),
      spec('specificFuelConsumption', 'Cruise TSFC', 'specific-fuel-consumption', 0.015, 'kg/(kN*s)')
    ],
    interfaces: engineInterface(),
    provenance: [fllyEstimate('Screening estimate for a transport turbofan; no manufacturer data.')],
    sourceReferences: ['ref-flly-dataset', 'ref-nasa-propulsion'],
    tags: ['turbofan', 'high bypass', 'transport', 'narrowbody', 'propulsion']
  }),

  // ---------------------------------------------------------------------------
  // Turboprops and turbojet
  // ---------------------------------------------------------------------------
  component({
    recordVersion: '1.0.0',
    id: 'engine-turboprop-tp8',
    title: 'TP8 turboprop',
    summary:
      'Free-turbine turboprop for a utility or commuter aircraft. Shaft power is quoted at the propeller shaft, not as equivalent thrust.',
    model: 'EDU-ENG-06',
    category: 'engines',
    mass: { value: 180, unit: 'kg' },
    dimensions: { diameter: { value: 0.6, unit: 'm' }, length: { value: 1.6, unit: 'm' } },
    specifications: [
      spec('shaftPower', 'Rated shaft power', 'power', 800, 'kW'),
      spec('pressureRatio', 'Overall pressure ratio', 'ratio', 12, '1'),
      spec('brakeSpecificFuelConsumption', 'Brake specific fuel consumption', 'brake-specific-fuel-consumption', 0.32, 'kg/(kW*h)')
    ],
    interfaces: engineInterface(),
    provenance: [fllyEstimate('Screening estimate for a small turboprop; not manufacturer data.')],
    sourceReferences: ['ref-flly-dataset', 'ref-nasa-propulsion'],
    tags: ['turboprop', 'utility', 'commuter', 'shaft power', 'propulsion']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'engine-turbojet-tj60',
    title: 'TJ60 research turbojet',
    summary:
      'Simple turbojet for a supersonic research study. It is deliberately less efficient than a turbofan; the high exhaust velocity suits high Mach numbers but burns more fuel.',
    model: 'EDU-ENG-07',
    category: 'engines',
    mass: { value: 1200, unit: 'kg' },
    dimensions: { diameter: { value: 0.9, unit: 'm' }, length: { value: 3.2, unit: 'm' } },
    specifications: [
      spec('maxThrust', 'Maximum dry thrust', 'force', 60000, 'N'),
      spec('pressureRatio', 'Overall pressure ratio', 'ratio', 20, '1'),
      spec('specificFuelConsumption', 'Cruise TSFC', 'specific-fuel-consumption', 0.025, 'kg/(kN*s)'),
      spec('exhaustVelocity', 'Nominal exhaust velocity', 'speed', 900, 'm/s')
    ],
    interfaces: engineInterface(),
    provenance: [fllyEstimate('Screening estimate for a turbojet; no afterburner is modelled.')],
    sourceReferences: ['ref-flly-dataset', 'ref-nasa-propulsion'],
    tags: ['turbojet', 'supersonic', 'research', 'propulsion']
  }),

  // ---------------------------------------------------------------------------
  // Piston engines
  // ---------------------------------------------------------------------------
  component({
    recordVersion: '1.0.0',
    id: 'engine-piston-p75',
    title: 'P75 piston engine',
    summary:
      'Four-cylinder horizontally opposed piston engine for a light trainer. Power is at sea level; altitude lapse is not part of the record.',
    model: 'EDU-ENG-08',
    category: 'engines',
    mass: { value: 75, unit: 'kg' },
    dimensions: { width: { value: 0.7, unit: 'm' }, length: { value: 0.9, unit: 'm' } },
    specifications: [
      spec('ratedPower', 'Rated power', 'power', 75, 'kW'),
      spec('displacement', 'Displacement', 'volume', 3.6, 'L'),
      spec('brakeSpecificFuelConsumption', 'Brake specific fuel consumption', 'brake-specific-fuel-consumption', 0.30, 'kg/(kW*h)')
    ],
    interfaces: engineInterface(),
    provenance: [fllyEstimate('Screening estimate for a light-aircraft piston engine.')],
    sourceReferences: ['ref-flly-dataset', 'ref-faa-phak'],
    tags: ['piston', 'light aircraft', 'trainer', 'propulsion']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'engine-piston-p160',
    title: 'P160 piston engine',
    summary:
      'Six-cylinder piston engine for a light twin or utility aircraft. The BSFC estimate includes a realistic rich-of-peak cruise allowance.',
    model: 'EDU-ENG-09',
    category: 'engines',
    mass: { value: 130, unit: 'kg' },
    dimensions: { width: { value: 0.85, unit: 'm' }, length: { value: 1.1, unit: 'm' } },
    specifications: [
      spec('ratedPower', 'Rated power', 'power', 160, 'kW'),
      spec('displacement', 'Displacement', 'volume', 5.2, 'L'),
      spec('brakeSpecificFuelConsumption', 'Brake specific fuel consumption', 'brake-specific-fuel-consumption', 0.27, 'kg/(kW*h)')
    ],
    interfaces: engineInterface(),
    provenance: [fllyEstimate('Screening estimate for a utility piston engine.')],
    sourceReferences: ['ref-flly-dataset', 'ref-faa-phak'],
    tags: ['piston', 'light twin', 'utility', 'propulsion']
  }),

  // ---------------------------------------------------------------------------
  // Electric motors
  // ---------------------------------------------------------------------------
  component({
    recordVersion: '1.0.0',
    id: 'engine-electric-e60',
    title: 'E60 electric motor',
    summary:
      '60 kW brushless motor for a four-seat electric commuter. Efficiency is at the motor shaft and excludes the inverter and propeller.',
    model: 'EDU-ENG-10',
    category: 'engines',
    mass: { value: 22, unit: 'kg' },
    dimensions: { diameter: { value: 0.28, unit: 'm' }, length: { value: 0.22, unit: 'm' } },
    specifications: [
      spec('ratedPower', 'Continuous rated power', 'power', 60000, 'W'),
      spec('peakPower', 'Peak power', 'power', 80000, 'W'),
      spec('motorEfficiency', 'Motor efficiency', 'ratio', 0.94, '1'),
      spec('ratedVoltage', 'Rated voltage', 'voltage', 400, 'V')
    ],
    interfaces: engineInterface(),
    provenance: [fllyEstimate('Screening estimate for an aerospace electric motor.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['electric', 'motor', 'commuter', 'propulsion']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'engine-electric-e250',
    title: 'E250 electric motor',
    summary:
      '250 kW motor for a regional electric commuter study. The estimate assumes a liquid-cooled machine and a separate inverter.',
    model: 'EDU-ENG-11',
    category: 'engines',
    mass: { value: 55, unit: 'kg' },
    dimensions: { diameter: { value: 0.42, unit: 'm' }, length: { value: 0.35, unit: 'm' } },
    specifications: [
      spec('ratedPower', 'Continuous rated power', 'power', 250000, 'W'),
      spec('peakPower', 'Peak power', 'power', 320000, 'W'),
      spec('motorEfficiency', 'Motor efficiency', 'ratio', 0.95, '1'),
      spec('ratedVoltage', 'Rated voltage', 'voltage', 800, 'V')
    ],
    interfaces: engineInterface(),
    provenance: [fllyEstimate('Screening estimate for a high-power aerospace motor.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['electric', 'motor', 'regional', 'commuter', 'propulsion']
  }),

  // ---------------------------------------------------------------------------
  // Propellers and fans
  // ---------------------------------------------------------------------------
  component({
    recordVersion: '1.0.0',
    id: 'propeller-two-blade-fixed',
    title: 'Two-blade fixed-pitch propeller',
    summary:
      'Fixed-pitch two-blade propeller for a light trainer. Fixed pitch is efficient at one design condition only; the thrust coefficient is a screening value.',
    model: 'EDU-PROP-02',
    category: 'propellers',
    mass: { value: 18, unit: 'kg' },
    dimensions: { diameter: { value: 1.9, unit: 'm' } },
    specifications: [
      spec('thrustCoefficient', 'Thrust coefficient', 'ratio', 0.10, '1'),
      spec('bladeCount', 'Blade count', 'count', 2, 'count'),
      spec('maxEfficiency', 'Maximum propulsive efficiency', 'ratio', 0.82, '1')
    ],
    interfaces: propInterface(),
    provenance: [fllyEstimate('Screening propeller estimate; no wind-tunnel data.')],
    sourceReferences: ['ref-flly-dataset', 'ref-nasa-propulsion'],
    tags: ['propeller', 'fixed pitch', 'two blade', 'light aircraft']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'propeller-four-blade-cs',
    title: 'Four-blade constant-speed propeller',
    summary:
      'Constant-speed four-blade propeller for a utility or regional aircraft. The larger blade count reduces diameter and noise at some efficiency cost.',
    model: 'EDU-PROP-03',
    category: 'propellers',
    mass: { value: 65, unit: 'kg' },
    dimensions: { diameter: { value: 2.7, unit: 'm' } },
    specifications: [
      spec('thrustCoefficient', 'Thrust coefficient', 'ratio', 0.12, '1'),
      spec('bladeCount', 'Blade count', 'count', 4, 'count'),
      spec('maxEfficiency', 'Maximum propulsive efficiency', 'ratio', 0.85, '1')
    ],
    interfaces: propInterface(),
    provenance: [fllyEstimate('Screening propeller estimate; no wind-tunnel data.')],
    sourceReferences: ['ref-flly-dataset', 'ref-nasa-propulsion'],
    tags: ['propeller', 'constant speed', 'four blade', 'utility']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'fan-ducted-600',
    title: '600 mm ducted fan',
    summary:
      'Ducted fan unit for an electric commuter study. The duct adds static thrust at low speed but increases drag and mass in cruise.',
    model: 'EDU-PROP-04',
    category: 'propellers',
    mass: { value: 28, unit: 'kg' },
    dimensions: { diameter: { value: 0.6, unit: 'm' } },
    specifications: [
      spec('thrustCoefficient', 'Thrust coefficient', 'ratio', 0.14, '1'),
      spec('bladeCount', 'Blade count', 'count', 5, 'count'),
      spec('maxEfficiency', 'Maximum propulsive efficiency', 'ratio', 0.80, '1')
    ],
    interfaces: propInterface(),
    provenance: [fllyEstimate('Screening ducted-fan estimate; not a validated fan map.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['fan', 'ducted', 'electric', 'commuter']
  }),

  // ---------------------------------------------------------------------------
  // Fuel systems
  // ---------------------------------------------------------------------------
  component({
    recordVersion: '1.0.0',
    id: 'fuel-system-wet-wing',
    title: 'Wet-wing fuel system',
    summary:
      'Integral wet-wing fuel system for a light aircraft. Capacity is usable volume; the mass is dry hardware and excludes fuel.',
    model: 'EDU-FUEL-02',
    category: 'fuel-systems',
    mass: { value: 24, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('fuelCapacity', 'Usable fuel volume', 'volume', 180, 'L'),
      spec('usableFraction', 'Usable fuel fraction', 'ratio', 0.98, '1'),
      spec('fuelMassCapacity', 'Usable fuel mass at 0.72 kg/L', 'mass', 130, 'kg')
    ],
    interfaces: fuelInterface(),
    provenance: [fllyEstimate('Conceptual wet-wing fuel system; mass excludes fuel.')],
    sourceReferences: ['ref-flly-dataset', 'ref-faa-phak'],
    tags: ['fuel', 'wet wing', 'light aircraft', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'fuel-system-long-range',
    title: 'Long-range fuel system',
    summary:
      'Long-range fuel system with auxiliary tanks for a business jet. Capacity and dry mass are estimates; fuel is not included in the mass.',
    model: 'EDU-FUEL-03',
    category: 'fuel-systems',
    mass: { value: 180, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('fuelCapacity', 'Usable fuel volume', 'volume', 3200, 'L'),
      spec('usableFraction', 'Usable fuel fraction', 'ratio', 0.97, '1'),
      spec('fuelMassCapacity', 'Usable fuel mass at 0.80 kg/L', 'mass', 2560, 'kg')
    ],
    interfaces: fuelInterface(),
    provenance: [fllyEstimate('Conceptual long-range fuel system; dry mass only.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['fuel', 'long range', 'business jet', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'fuel-system-transport-integral',
    title: 'Transport integral fuel system',
    summary:
      'Integral wing and centre-tank fuel system for a narrowbody transport. The mass is hardware only; fuel mass at 0.80 kg/L is reported separately.',
    model: 'EDU-FUEL-04',
    category: 'fuel-systems',
    mass: { value: 950, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('fuelCapacity', 'Usable fuel volume', 'volume', 21000, 'L'),
      spec('usableFraction', 'Usable fuel fraction', 'ratio', 0.98, '1'),
      spec('fuelMassCapacity', 'Usable fuel mass at 0.80 kg/L', 'mass', 16800, 'kg')
    ],
    interfaces: fuelInterface(),
    provenance: [fllyEstimate('Conceptual transport fuel system; dry mass only.')],
    sourceReferences: ['ref-flly-dataset', 'ref-raymer-aircraft-design'],
    tags: ['fuel', 'integral tank', 'transport', 'narrowbody', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'fuel-system-uav-20l',
    title: 'UAV 20 L fuel system',
    summary:
      'Small fuel system for a piston UAV. The dry mass includes the tank, plumbing, and a simple fuel pump.',
    model: 'EDU-FUEL-05',
    category: 'fuel-systems',
    mass: { value: 3.5, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('fuelCapacity', 'Usable fuel volume', 'volume', 20, 'L'),
      spec('usableFraction', 'Usable fuel fraction', 'ratio', 0.95, '1'),
      spec('fuelMassCapacity', 'Usable fuel mass at 0.72 kg/L', 'mass', 14.4, 'kg')
    ],
    interfaces: fuelInterface(),
    provenance: [fllyEstimate('Conceptual UAV fuel system; dry mass only.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['fuel', 'uav', 'small', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'fuel-system-business',
    title: 'Business-jet fuel system',
    summary:
      'Fuel system for an 11-tonne business jet. The estimate covers tanks, pumps, valves, and refuelling hardware but not fuel.',
    model: 'EDU-FUEL-06',
    category: 'fuel-systems',
    mass: { value: 140, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('fuelCapacity', 'Usable fuel volume', 'volume', 2600, 'L'),
      spec('usableFraction', 'Usable fuel fraction', 'ratio', 0.97, '1'),
      spec('fuelMassCapacity', 'Usable fuel mass at 0.80 kg/L', 'mass', 2080, 'kg')
    ],
    interfaces: fuelInterface(),
    provenance: [fllyEstimate('Conceptual business-jet fuel system; dry mass only.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['fuel', 'business jet', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'fuel-system-cargo',
    title: 'Cargo aircraft fuel system',
    summary:
      'Fuel system for a 21-tonne cargo turboprop. Capacity is sized for a four-hour sector with reserves; the dry mass excludes fuel.',
    model: 'EDU-FUEL-07',
    category: 'fuel-systems',
    mass: { value: 520, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('fuelCapacity', 'Usable fuel volume', 'volume', 6200, 'L'),
      spec('usableFraction', 'Usable fuel fraction', 'ratio', 0.98, '1'),
      spec('fuelMassCapacity', 'Usable fuel mass at 0.80 kg/L', 'mass', 4960, 'kg')
    ],
    interfaces: fuelInterface(),
    provenance: [fllyEstimate('Conceptual cargo fuel system; dry mass only.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['fuel', 'cargo', 'transport', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'fuel-system-bwb',
    title: 'BWB fuel system',
    summary:
      'Distributed fuel system for a blended-wing-body concept. The wide centrebody allows tank volume that a conventional fuselage cannot provide.',
    model: 'EDU-FUEL-08',
    category: 'fuel-systems',
    mass: { value: 1800, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('fuelCapacity', 'Usable fuel volume', 'volume', 34000, 'L'),
      spec('usableFraction', 'Usable fuel fraction', 'ratio', 0.98, '1'),
      spec('fuelMassCapacity', 'Usable fuel mass at 0.80 kg/L', 'mass', 27200, 'kg')
    ],
    interfaces: fuelInterface(),
    provenance: [fllyEstimate('Conceptual BWB fuel system; dry mass only.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['fuel', 'bwb', 'distributed', 'concept', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'fuel-system-supersonic',
    title: 'Supersonic research fuel system',
    summary:
      'Fuel system for a supersonic research aircraft. Fuel is used as a heat sink in the concept, so the dry mass includes heat-exchanger hardware.',
    model: 'EDU-FUEL-09',
    category: 'fuel-systems',
    mass: { value: 480, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('fuelCapacity', 'Usable fuel volume', 'volume', 9000, 'L'),
      spec('usableFraction', 'Usable fuel fraction', 'ratio', 0.97, '1'),
      spec('fuelMassCapacity', 'Usable fuel mass at 0.80 kg/L', 'mass', 7200, 'kg')
    ],
    interfaces: fuelInterface(),
    provenance: [fllyEstimate('Conceptual supersonic fuel system; dry mass only.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['fuel', 'supersonic', 'research', 'heat sink', 'systems']
  })
];
