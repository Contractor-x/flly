import type { AircraftRecord, Measurement } from '../../domain/types.js';
import { KNOWLEDGE_SCHEMA_VERSION } from '../../domain/types.js';
import { fllyEstimate } from './provenance.js';

/**
 * Illustrative aircraft studies.
 *
 * All aircraft are fictional. The mass breakdown is explicit so that a reader
 * can check empty mass + payload + fuel against the maximum take-off mass.
 * Electric aircraft carry their battery in empty mass and report zero fuel.
 */

const V = KNOWLEDGE_SCHEMA_VERSION;

function kg(value: number): Measurement {
  return { value, unit: 'kg' };
}

export const AIRCRAFT_FIXTURES: AircraftRecord[] = [
  {
    schemaVersion: V,
    recordVersion: '2.0.0',
    id: 'flly-alpha-1',
    recordType: 'aircraft',
    title: 'FLLY Alpha light twin',
    summary:
      'Twin-piston light utility aircraft built from the trainer wing, conventional tail, and P160 engines. Fictional; intended for comparison, not as a real airframe.',
    manufacturer: 'FLLY',
    model: 'Alpha',
    fictional: true,
    status: 'design-study',
    verificationStatus: 'estimated',
    massBreakdown: {
      emptyMass: kg(1600),
      payload: kg(470),
      fuel: kg(130),
      maxTakeoffMass: kg(2200)
    },
    engineCount: 2,
    specifications: [
      { key: 'wingArea', label: 'Wing reference area', kind: 'area', value: 18.0, unit: 'm2' },
      { key: 'wingspan', label: 'Wingspan', kind: 'length', value: 11.0, unit: 'm' },
      { key: 'length', label: 'Overall length', kind: 'length', value: 8.2, unit: 'm' },
      { key: 'installedPower', label: 'Installed shaft power', kind: 'power', value: 320, unit: 'kW' },
      { key: 'cruiseSpeed', label: 'Cruise speed', kind: 'speed', value: 76, unit: 'm/s' },
      { key: 'serviceCeiling', label: 'Service ceiling', kind: 'length', value: 5500, unit: 'm' }
    ],
    componentIds: [
      'wing-naca-23012-utility',
      'fuselage-light-trainer',
      'empennage-conventional',
      'landing-gear-light-fixed',
      'control-surface-aileron',
      'control-surface-flap',
      'control-surface-elevator',
      'control-surface-rudder',
      'engine-piston-p160',
      'propeller-four-blade-cs',
      'avionics-business-suite',
      'fuel-system-wet-wing',
      'ice-protection-pneumatic-boot',
      'cabin-seats-4',
      'electrical-dc-bus-28v'
    ],
    engineIds: ['p160-piston'],
    provenance: [fllyEstimate('Fictional light-twin study; masses chosen to balance the breakdown.')],
    sourceReferences: ['ref-flly-dataset', 'ref-raymer-aircraft-design', 'ref-ecfr-part-23'],
    tags: ['light twin', 'piston', 'utility', 'fictional', 'alpha'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '2.0.0',
    id: 'flly-beta-2',
    recordType: 'aircraft',
    title: 'FLLY Beta cargo demonstrator',
    summary:
      'Twin-turboprop cargo study assembled from the widebody fuselage and regional wing. Fictional; the mass breakdown replaces an earlier record whose empty mass was confused with maximum take-off mass.',
    manufacturer: 'FLLY',
    model: 'Beta',
    fictional: true,
    status: 'design-study',
    verificationStatus: 'estimated',
    massBreakdown: {
      emptyMass: kg(6800),
      payload: kg(5200),
      fuel: kg(3600),
      maxTakeoffMass: kg(15600)
    },
    engineCount: 2,
    specifications: [
      { key: 'wingArea', label: 'Wing reference area', kind: 'area', value: 50.4, unit: 'm2' },
      { key: 'wingspan', label: 'Wingspan', kind: 'length', value: 22.0, unit: 'm' },
      { key: 'length', label: 'Overall length', kind: 'length', value: 20.5, unit: 'm' },
      { key: 'installedPower', label: 'Installed shaft power', kind: 'power', value: 3600, unit: 'kW' },
      { key: 'cruiseSpeed', label: 'Cruise speed', kind: 'speed', value: 125, unit: 'm/s' }
    ],
    componentIds: [
      'fuselage-widebody-wb01',
      'wing-regional-r22',
      'empennage-transport',
      'landing-gear-heavy-bogie',
      'engine-turboprop-tp12',
      'propeller-four-blade-cs',
      'avionics-flight-deck',
      'fuel-system-cargo',
      'cabin-cargo-handling',
      'ice-protection-propeller',
      'generator-150kva'
    ],
    engineIds: ['tp12-turboprop'],
    provenance: [fllyEstimate('Fictional cargo study; masses chosen to balance the breakdown.')],
    sourceReferences: ['ref-flly-dataset', 'ref-raymer-aircraft-design'],
    tags: ['cargo', 'turboprop', 'fictional', 'beta'],
    corrections: [
      {
        date: '2026-11-16',
        summary:
          'Replaced the single gross-mass figure with an empty/payload/fuel breakdown. The old 4330 kg gross mass was below the sum of the attached component masses.',
        previousValue: '4330 kg gross mass',
        newValue: '6800 kg empty + 5200 kg payload + 3600 kg fuel = 15600 kg MTOW'
      }
    ]
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'flly-gamma-3',
    recordType: 'aircraft',
    title: 'FLLY Gamma regional turboprop',
    summary:
      '19-seat regional turboprop study. The wing, fuselage, and systems are sized together; the aircraft is fictional and does not represent a certificated type.',
    manufacturer: 'FLLY',
    model: 'Gamma',
    fictional: true,
    status: 'design-study',
    verificationStatus: 'estimated',
    massBreakdown: {
      emptyMass: kg(7800),
      payload: kg(1900),
      fuel: kg(2400),
      maxTakeoffMass: kg(12100)
    },
    engineCount: 2,
    specifications: [
      { key: 'wingArea', label: 'Wing reference area', kind: 'area', value: 50.4, unit: 'm2' },
      { key: 'wingspan', label: 'Wingspan', kind: 'length', value: 22.0, unit: 'm' },
      { key: 'length', label: 'Overall length', kind: 'length', value: 18.0, unit: 'm' },
      { key: 'seatCount', label: 'Seat count', kind: 'count', value: 19, unit: 'count' },
      { key: 'installedPower', label: 'Installed shaft power', kind: 'power', value: 3600, unit: 'kW' },
      { key: 'cruiseSpeed', label: 'Cruise speed', kind: 'speed', value: 140, unit: 'm/s' }
    ],
    componentIds: [
      'fuselage-regional-r19',
      'wing-regional-r22',
      'empennage-transport',
      'landing-gear-business',
      'engine-turboprop-tp12',
      'propeller-four-blade-cs',
      'avionics-transport-suite',
      'fuel-system-cargo',
      'cabin-seats-19',
      'ice-protection-electrothermal-wing',
      'generator-150kva',
      'thermal-ecs-transport'
    ],
    engineIds: ['tp12-turboprop'],
    provenance: [fllyEstimate('Fictional regional study; masses chosen to balance the breakdown.')],
    sourceReferences: ['ref-flly-dataset', 'ref-raymer-aircraft-design', 'ref-ecfr-part-23'],
    tags: ['regional', 'turboprop', '19 seat', 'fictional', 'gamma'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'flly-delta-4',
    recordType: 'aircraft',
    title: 'FLLY Delta electric UAV',
    summary:
      'Small electric UAV for sensor-carrying missions. The battery is part of empty mass and fuel is zero; the aircraft is fictional.',
    manufacturer: 'FLLY',
    model: 'Delta',
    fictional: true,
    status: 'design-study',
    verificationStatus: 'estimated',
    massBreakdown: {
      emptyMass: kg(160),
      payload: kg(25),
      fuel: kg(0),
      maxTakeoffMass: kg(185)
    },
    engineCount: 1,
    specifications: [
      { key: 'wingArea', label: 'Wing reference area', kind: 'area', value: 1.4, unit: 'm2' },
      { key: 'wingspan', label: 'Wingspan', kind: 'length', value: 4.2, unit: 'm' },
      { key: 'length', label: 'Overall length', kind: 'length', value: 2.4, unit: 'm' },
      { key: 'installedPower', label: 'Installed electrical power', kind: 'power', value: 60000, unit: 'W' },
      { key: 'batteryEnergy', label: 'Battery energy', kind: 'energy', value: 5, unit: 'kWh' },
      { key: 'endurance', label: 'Design endurance', kind: 'time', value: 2.5, unit: 'h' }
    ],
    componentIds: [
      'fuselage-uav-d24',
      'wing-uav-d42',
      'empennage-v-tail-uav',
      'landing-gear-uav-skid',
      'engine-electric-e60',
      'propeller-two-blade-fixed',
      'avionics-uav-autopilot',
      'battery-5kwh'
    ],
    engineIds: ['e60-electric'],
    provenance: [fllyEstimate('Fictional UAV study; battery is treated as empty-mass equipment.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['uav', 'electric', 'fictional', 'delta'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'flly-epsilon-5',
    recordType: 'aircraft',
    title: 'FLLY Epsilon electric commuter',
    summary:
      'Four-seat electric commuter study. The 18 kWh battery is counted in empty mass; fuel is zero. Range is short and not a substitute for a certified design.',
    manufacturer: 'FLLY',
    model: 'Epsilon',
    fictional: true,
    status: 'design-study',
    verificationStatus: 'estimated',
    massBreakdown: {
      emptyMass: kg(1700),
      payload: kg(420),
      fuel: kg(0),
      maxTakeoffMass: kg(2120)
    },
    engineCount: 1,
    specifications: [
      { key: 'wingArea', label: 'Wing reference area', kind: 'area', value: 16.2, unit: 'm2' },
      { key: 'wingspan', label: 'Wingspan', kind: 'length', value: 10.0, unit: 'm' },
      { key: 'length', label: 'Overall length', kind: 'length', value: 8.4, unit: 'm' },
      { key: 'seatCount', label: 'Seat count', kind: 'count', value: 4, unit: 'count' },
      { key: 'installedPower', label: 'Installed electrical power', kind: 'power', value: 60000, unit: 'W' },
      { key: 'batteryEnergy', label: 'Battery energy', kind: 'energy', value: 18, unit: 'kWh' }
    ],
    componentIds: [
      'fuselage-commuter-e4',
      'wing-naca-2412-trainer',
      'empennage-conventional',
      'landing-gear-light-fixed',
      'engine-electric-e60',
      'propeller-two-blade-fixed',
      'avionics-business-suite',
      'battery-18kwh',
      'electrical-dc-bus-270v',
      'thermal-motor-cooling',
      'thermal-ecs-light',
      'cabin-seats-4',
      'control-surface-aileron',
      'control-surface-flap',
      'control-surface-elevator',
      'control-surface-rudder'
    ],
    engineIds: ['e60-electric'],
    provenance: [fllyEstimate('Fictional electric commuter; battery is empty-mass equipment.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['electric', 'commuter', 'four seat', 'fictional', 'epsilon'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'flly-zeta-6',
    recordType: 'aircraft',
    title: 'FLLY Zeta narrowbody',
    summary:
      '120-seat narrowbody transport study with two TF120 turbofans. The mass breakdown and gear rating are consistent with the attached components.',
    manufacturer: 'FLLY',
    model: 'Zeta',
    fictional: true,
    status: 'design-study',
    verificationStatus: 'estimated',
    massBreakdown: {
      emptyMass: kg(40000),
      payload: kg(13000),
      fuel: kg(16000),
      maxTakeoffMass: kg(69000)
    },
    engineCount: 2,
    specifications: [
      { key: 'wingArea', label: 'Wing reference area', kind: 'area', value: 110.0, unit: 'm2' },
      { key: 'wingspan', label: 'Wingspan', kind: 'length', value: 34.0, unit: 'm' },
      { key: 'length', label: 'Overall length', kind: 'length', value: 35.0, unit: 'm' },
      { key: 'seatCount', label: 'Seat count', kind: 'count', value: 120, unit: 'count' },
      { key: 'installedThrust', label: 'Installed thrust', kind: 'force', value: 240000, unit: 'N' },
      { key: 'cruiseSpeed', label: 'Cruise speed', kind: 'speed', value: 230, unit: 'm/s' }
    ],
    componentIds: [
      'fuselage-narrowbody-n120',
      'wing-transonic-t34',
      'empennage-transport',
      'landing-gear-transport',
      'engine-turbofan-tf120',
      'avionics-transport-suite',
      'fuel-system-transport-integral',
      'cabin-seats-120',
      'cabin-oxygen-transport',
      'thermal-ecs-transport',
      'generator-150kva',
      'ice-protection-electrothermal-wing'
    ],
    engineIds: ['tf120-turbofan'],
    provenance: [fllyEstimate('Fictional narrowbody study; masses chosen to balance the breakdown.')],
    sourceReferences: ['ref-flly-dataset', 'ref-raymer-aircraft-design', 'ref-ecfr-part-25'],
    tags: ['narrowbody', 'transport', 'turbofan', 'fictional', 'zeta'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'flly-eta-7',
    recordType: 'aircraft',
    title: 'FLLY Eta business jet',
    summary:
      'Light business jet study with two TF8 turbofans. The fuel system capacity exceeds the mission fuel, and the gear rating exceeds maximum take-off mass.',
    manufacturer: 'FLLY',
    model: 'Eta',
    fictional: true,
    status: 'design-study',
    verificationStatus: 'estimated',
    massBreakdown: {
      emptyMass: kg(3600),
      payload: kg(900),
      fuel: kg(1600),
      maxTakeoffMass: kg(6100)
    },
    engineCount: 2,
    specifications: [
      { key: 'wingArea', label: 'Wing reference area', kind: 'area', value: 28.4, unit: 'm2' },
      { key: 'wingspan', label: 'Wingspan', kind: 'length', value: 15.2, unit: 'm' },
      { key: 'length', label: 'Overall length', kind: 'length', value: 14.5, unit: 'm' },
      { key: 'installedThrust', label: 'Installed thrust', kind: 'force', value: 16000, unit: 'N' },
      { key: 'cruiseSpeed', label: 'Cruise speed', kind: 'speed', value: 220, unit: 'm/s' }
    ],
    componentIds: [
      'fuselage-standard-tub',
      'wing-laminar-lr02',
      'empennage-conventional',
      'landing-gear-business',
      'engine-turbofan-tf8',
      'avionics-business-suite',
      'fuel-system-business',
      'cabin-seats-4',
      'ice-protection-pneumatic-boot',
      'electrical-dc-bus-28v',
      'thermal-ecs-light'
    ],
    engineIds: ['tf8-turbofan'],
    provenance: [fllyEstimate('Fictional business-jet study; masses chosen to balance the breakdown.')],
    sourceReferences: ['ref-flly-dataset', 'ref-ecfr-part-23'],
    tags: ['business jet', 'turbofan', 'fictional', 'eta'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'flly-theta-8',
    recordType: 'aircraft',
    title: 'FLLY Theta sailplane',
    summary:
      '18 m sailplane study with no engine and no consumable fuel. Water ballast, if carried, is operational ballast and is not represented as fuel.',
    manufacturer: 'FLLY',
    model: 'Theta',
    fictional: true,
    status: 'design-study',
    verificationStatus: 'estimated',
    massBreakdown: {
      emptyMass: kg(260),
      payload: kg(110),
      fuel: kg(0),
      maxTakeoffMass: kg(370)
    },
    engineCount: 0,
    specifications: [
      { key: 'wingArea', label: 'Wing reference area', kind: 'area', value: 10.0, unit: 'm2' },
      { key: 'wingspan', label: 'Wingspan', kind: 'length', value: 18.0, unit: 'm' },
      { key: 'length', label: 'Overall length', kind: 'length', value: 6.8, unit: 'm' },
      { key: 'aspectRatio', label: 'Aspect ratio', kind: 'ratio', value: 32.4, unit: '1' },
      { key: 'maxLiftToDrag', label: 'Design lift-to-drag ratio', kind: 'ratio', value: 42, unit: '1' }
    ],
    componentIds: [
      'wing-high-aspect-sailplane',
      'fuselage-sailplane-18m',
      'empennage-sailplane',
      'landing-gear-uav-skid',
      'avionics-uav-autopilot'
    ],
    engineIds: [],
    provenance: [fllyEstimate('Fictional sailplane study; no engine or consumable fuel.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['sailplane', 'glider', 'unpowered', 'fictional', 'theta'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'flly-iota-9',
    recordType: 'aircraft',
    title: 'FLLY Iota cargo turboprop',
    summary:
      'Short-field cargo turboprop study with a rear-ramp fuselage and two TP12 engines. Payload and fuel are separate from empty mass.',
    manufacturer: 'FLLY',
    model: 'Iota',
    fictional: true,
    status: 'design-study',
    verificationStatus: 'estimated',
    massBreakdown: {
      emptyMass: kg(8200),
      payload: kg(3800),
      fuel: kg(2500),
      maxTakeoffMass: kg(14500)
    },
    engineCount: 2,
    specifications: [
      { key: 'wingArea', label: 'Wing reference area', kind: 'area', value: 50.4, unit: 'm2' },
      { key: 'wingspan', label: 'Wingspan', kind: 'length', value: 22.0, unit: 'm' },
      { key: 'length', label: 'Overall length', kind: 'length', value: 21.0, unit: 'm' },
      { key: 'installedPower', label: 'Installed shaft power', kind: 'power', value: 3600, unit: 'kW' },
      { key: 'cargoVolume', label: 'Cargo volume', kind: 'volume', value: 65, unit: 'm3' }
    ],
    componentIds: [
      'fuselage-cargo-c21',
      'wing-regional-r22',
      'empennage-transport',
      'landing-gear-heavy-bogie',
      'engine-turboprop-tp12',
      'propeller-four-blade-cs',
      'avionics-transport-suite',
      'fuel-system-cargo',
      'cabin-cargo-handling',
      'ice-protection-propeller',
      'generator-150kva'
    ],
    engineIds: ['tp12-turboprop'],
    provenance: [fllyEstimate('Fictional cargo study; masses chosen to balance the breakdown.')],
    sourceReferences: ['ref-flly-dataset', 'ref-raymer-aircraft-design'],
    tags: ['cargo', 'turboprop', 'short field', 'fictional', 'iota'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'flly-kappa-10',
    recordType: 'aircraft',
    title: 'FLLY Kappa blended-wing-body',
    summary:
      'Blended-wing-body transport study with four TF120 turbofans. The centrebody carries payload and fuel; the outer wing is a separate component.',
    manufacturer: 'FLLY',
    model: 'Kappa',
    fictional: true,
    status: 'concept',
    verificationStatus: 'estimated',
    massBreakdown: {
      emptyMass: kg(48000),
      payload: kg(20000),
      fuel: kg(26000),
      maxTakeoffMass: kg(94000)
    },
    engineCount: 4,
    specifications: [
      { key: 'wingArea', label: 'Reference area', kind: 'area', value: 180.0, unit: 'm2' },
      { key: 'wingspan', label: 'Wingspan', kind: 'length', value: 40.0, unit: 'm' },
      { key: 'length', label: 'Overall length', kind: 'length', value: 24.0, unit: 'm' },
      { key: 'installedThrust', label: 'Installed thrust', kind: 'force', value: 480000, unit: 'N' },
      { key: 'cabinVolume', label: 'Cabin volume', kind: 'volume', value: 180, unit: 'm3' }
    ],
    componentIds: [
      'fuselage-bwb-centerbody',
      'wing-bwb-outer',
      'empennage-bwb-stabilizer',
      'landing-gear-bwb',
      'engine-turbofan-tf120',
      'avionics-transport-suite',
      'fuel-system-bwb',
      'cabin-seats-120',
      'cabin-oxygen-transport',
      'thermal-ecs-transport',
      'generator-150kva'
    ],
    engineIds: ['tf120-turbofan'],
    provenance: [fllyEstimate('Fictional BWB concept; the reference-area convention is project-specific.')],
    sourceReferences: ['ref-flly-dataset', 'ref-raymer-aircraft-design'],
    tags: ['blended wing body', 'bwb', 'transport', 'fictional', 'kappa'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'flly-mu-11',
    recordType: 'aircraft',
    title: 'FLLY Mu light twin',
    summary:
      'Four-seat light twin with two P160 engines. It shares the trainer wing and conventional tail but has a higher empty mass and a retractable gear.',
    manufacturer: 'FLLY',
    model: 'Mu',
    fictional: true,
    status: 'design-study',
    verificationStatus: 'estimated',
    massBreakdown: {
      emptyMass: kg(1850),
      payload: kg(500),
      fuel: kg(130),
      maxTakeoffMass: kg(2480)
    },
    engineCount: 2,
    specifications: [
      { key: 'wingArea', label: 'Wing reference area', kind: 'area', value: 18.0, unit: 'm2' },
      { key: 'wingspan', label: 'Wingspan', kind: 'length', value: 11.0, unit: 'm' },
      { key: 'length', label: 'Overall length', kind: 'length', value: 8.8, unit: 'm' },
      { key: 'installedPower', label: 'Installed shaft power', kind: 'power', value: 320, unit: 'kW' },
      { key: 'seatCount', label: 'Seat count', kind: 'count', value: 4, unit: 'count' }
    ],
    componentIds: [
      'fuselage-light-trainer',
      'wing-naca-23012-utility',
      'empennage-conventional',
      'landing-gear-tricycle',
      'engine-piston-p160',
      'propeller-four-blade-cs',
      'avionics-business-suite',
      'fuel-system-wet-wing',
      'cabin-seats-4',
      'ice-protection-pneumatic-boot',
      'electrical-dc-bus-28v',
      'thermal-ecs-light',
      'control-surface-aileron',
      'control-surface-flap',
      'control-surface-elevator',
      'control-surface-rudder'
    ],
    engineIds: ['p160-piston'],
    provenance: [fllyEstimate('Fictional light-twin study; masses chosen to balance the breakdown.')],
    sourceReferences: ['ref-flly-dataset', 'ref-ecfr-part-23'],
    tags: ['light twin', 'piston', 'four seat', 'fictional', 'mu'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'flly-nu-12',
    recordType: 'aircraft',
    title: 'FLLY Nu piston trainer',
    summary:
      'Two-seat piston trainer with a fixed-pitch propeller. The simple fixed gear and 75 kW engine keep empty mass low; it is a fictional study.',
    manufacturer: 'FLLY',
    model: 'Nu',
    fictional: true,
    status: 'design-study',
    verificationStatus: 'estimated',
    massBreakdown: {
      emptyMass: kg(1350),
      payload: kg(250),
      fuel: kg(120),
      maxTakeoffMass: kg(1720)
    },
    engineCount: 1,
    specifications: [
      { key: 'wingArea', label: 'Wing reference area', kind: 'area', value: 16.2, unit: 'm2' },
      { key: 'wingspan', label: 'Wingspan', kind: 'length', value: 10.0, unit: 'm' },
      { key: 'length', label: 'Overall length', kind: 'length', value: 7.2, unit: 'm' },
      { key: 'installedPower', label: 'Installed shaft power', kind: 'power', value: 75, unit: 'kW' },
      { key: 'seatCount', label: 'Seat count', kind: 'count', value: 2, unit: 'count' }
    ],
    componentIds: [
      'fuselage-light-trainer',
      'wing-naca-2412-trainer',
      'empennage-conventional',
      'landing-gear-light-fixed',
      'engine-piston-p75',
      'propeller-two-blade-fixed',
      'avionics-flight-deck',
      'fuel-system-wet-wing',
      'cabin-seats-4',
      'electrical-dc-bus-28v',
      'control-surface-aileron',
      'control-surface-flap',
      'control-surface-elevator',
      'control-surface-rudder'
    ],
    engineIds: ['p75-piston'],
    provenance: [fllyEstimate('Fictional trainer study; masses chosen to balance the breakdown.')],
    sourceReferences: ['ref-flly-dataset', 'ref-ecfr-part-23'],
    tags: ['trainer', 'piston', 'two seat', 'fictional', 'nu'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'flly-omicron-13',
    recordType: 'aircraft',
    title: 'FLLY Omicron electric commuter',
    summary:
      '19-seat electric commuter study with four E250 motors and a 120 kWh battery. The battery is in empty mass and fuel is zero.',
    manufacturer: 'FLLY',
    model: 'Omicron',
    fictional: true,
    status: 'concept',
    verificationStatus: 'estimated',
    massBreakdown: {
      emptyMass: kg(7000),
      payload: kg(1500),
      fuel: kg(0),
      maxTakeoffMass: kg(8500)
    },
    engineCount: 4,
    specifications: [
      { key: 'wingArea', label: 'Wing reference area', kind: 'area', value: 50.4, unit: 'm2' },
      { key: 'wingspan', label: 'Wingspan', kind: 'length', value: 22.0, unit: 'm' },
      { key: 'length', label: 'Overall length', kind: 'length', value: 18.0, unit: 'm' },
      { key: 'seatCount', label: 'Seat count', kind: 'count', value: 19, unit: 'count' },
      { key: 'installedPower', label: 'Installed electrical power', kind: 'power', value: 1000000, unit: 'W' },
      { key: 'batteryEnergy', label: 'Battery energy', kind: 'energy', value: 120, unit: 'kWh' }
    ],
    componentIds: [
      'fuselage-regional-r19',
      'wing-regional-r22',
      'empennage-transport',
      'landing-gear-business',
      'engine-electric-e250',
      'propeller-four-blade-cs',
      'avionics-transport-suite',
      'battery-120kwh',
      'electrical-dc-bus-270v',
      'thermal-motor-cooling',
      'thermal-ecs-transport',
      'cabin-seats-19',
      'ice-protection-electrothermal-wing'
    ],
    engineIds: ['e250-electric'],
    provenance: [fllyEstimate('Fictional electric regional concept; battery is empty-mass equipment.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['electric', 'commuter', 'regional', 'fictional', 'omicron'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'flly-xi-14',
    recordType: 'aircraft',
    title: 'FLLY Xi supersonic research aircraft',
    summary:
      'Supersonic research study with two TJ60 turbojets. The estimate does not model thermal soak, sonic boom, or supersonic wave drag.',
    manufacturer: 'FLLY',
    model: 'Xi',
    fictional: true,
    status: 'concept',
    verificationStatus: 'estimated',
    massBreakdown: {
      emptyMass: kg(8000),
      payload: kg(1000),
      fuel: kg(7000),
      maxTakeoffMass: kg(16000)
    },
    engineCount: 2,
    specifications: [
      { key: 'wingArea', label: 'Wing reference area', kind: 'area', value: 40.0, unit: 'm2' },
      { key: 'wingspan', label: 'Wingspan', kind: 'length', value: 9.0, unit: 'm' },
      { key: 'length', label: 'Overall length', kind: 'length', value: 21.0, unit: 'm' },
      { key: 'installedThrust', label: 'Installed dry thrust', kind: 'force', value: 120000, unit: 'N' },
      { key: 'designMach', label: 'Design Mach number', kind: 'ratio', value: 1.6, unit: '1' }
    ],
    componentIds: [
      'fuselage-supersonic-x12',
      'wing-delta-supersonic',
      'empennage-supersonic',
      'landing-gear-transport',
      'engine-turbojet-tj60',
      'avionics-flight-deck',
      'fuel-system-supersonic',
      'cabin-seats-4',
      'cabin-oxygen-transport',
      'thermal-ecs-light',
      'electrical-dc-bus-28v'
    ],
    engineIds: ['tj60-turbojet'],
    provenance: [fllyEstimate('Fictional supersonic study; not a thermal, aeroelastic, or boom analysis.')],
    sourceReferences: ['ref-flly-dataset', 'ref-nasa-sp-367'],
    tags: ['supersonic', 'research', 'turbojet', 'fictional', 'xi'],
    corrections: []
  }
];
