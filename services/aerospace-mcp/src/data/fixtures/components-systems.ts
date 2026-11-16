import type { ComponentRecord } from '../../domain/types.js';
import { component, spec } from './component-helpers.js';
import { fllyEstimate } from './provenance.js';

/**
 * Systems components: avionics, electrical, thermal, ice protection, and cabin
 * systems.
 *
 * Masses are dry hardware estimates. Electrical energy is reported as energy,
 * not as fuel, and battery mass belongs to empty mass in the aircraft records.
 */

const avionicsInterface = (): ComponentRecord['interfaces'] => [
  { id: 'avionics-bay', label: 'Avionics bay', kind: 'avionics-bay', accepts: ['avionics-bay'] }
];

const electricalInterface = (): ComponentRecord['interfaces'] => [
  { id: 'electrical-bus', label: 'Electrical bus', kind: 'electrical-bus', accepts: ['electrical-bus'] }
];

const systemInterface = (id: string, label: string, kind: string): ComponentRecord['interfaces'] => [
  { id, label, kind, accepts: [kind] }
];

export const SYSTEM_COMPONENTS: ComponentRecord[] = [
  // ---------------------------------------------------------------------------
  // Avionics
  // ---------------------------------------------------------------------------
  component({
    recordVersion: '1.0.0',
    id: 'avionics-uav-autopilot',
    title: 'UAV autopilot',
    summary:
      'Small autopilot with redundant inertial and satellite navigation. Power draw and mass are estimates; redundancy does not imply certification.',
    model: 'EDU-AVI-02',
    category: 'avionics',
    mass: { value: 1.8, unit: 'kg' },
    dimensions: { length: { value: 0.12, unit: 'm' }, width: { value: 0.09, unit: 'm' } },
    specifications: [
      spec('powerDraw', 'Power draw', 'power', 18, 'W'),
      spec('redundancyLevel', 'Redundant channels', 'count', 2, 'count'),
      spec('mtbf', 'Estimated MTBF', 'time', 6000, 'h')
    ],
    interfaces: avionicsInterface(),
    provenance: [fllyEstimate('Conceptual UAV autopilot; not a certified unit.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['avionics', 'uav', 'autopilot', 'navigation', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'avionics-transport-suite',
    title: 'Transport avionics suite',
    summary:
      'Integrated transport avionics suite covering flight management, communication, surveillance, and display. The mass excludes wiring harnesses.',
    model: 'EDU-AVI-03',
    category: 'avionics',
    mass: { value: 320, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('powerDraw', 'Power draw', 'power', 4200, 'W'),
      spec('displayCount', 'Display count', 'count', 6, 'count'),
      spec('mtbf', 'Estimated MTBF', 'time', 12000, 'h')
    ],
    interfaces: avionicsInterface(),
    provenance: [fllyEstimate('Conceptual transport avionics suite; no vendor data.')],
    sourceReferences: ['ref-flly-dataset', 'ref-ecfr-part-25'],
    tags: ['avionics', 'transport', 'flight management', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'avionics-business-suite',
    title: 'Business-jet avionics suite',
    summary:
      'Integrated business-jet flight deck with synthetic vision and coupled autopilot. Values are estimates and do not represent a specific installation.',
    model: 'EDU-AVI-04',
    category: 'avionics',
    mass: { value: 150, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('powerDraw', 'Power draw', 'power', 1800, 'W'),
      spec('displayCount', 'Display count', 'count', 4, 'count')
    ],
    interfaces: avionicsInterface(),
    provenance: [fllyEstimate('Conceptual business-jet avionics; no vendor data.')],
    sourceReferences: ['ref-flly-dataset', 'ref-ecfr-part-23'],
    tags: ['avionics', 'business jet', 'flight deck', 'systems']
  }),

  // ---------------------------------------------------------------------------
  // Electrical
  // ---------------------------------------------------------------------------
  component({
    recordVersion: '1.0.0',
    id: 'electrical-dc-bus-28v',
    title: '28 V DC electrical bus',
    summary:
      'Primary DC distribution bus for a light aircraft. The mass covers bus bars, contactors, and feeder cable but not the battery.',
    model: 'EDU-ELEC-01',
    category: 'electrical',
    mass: { value: 12, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('busVoltage', 'Bus voltage', 'voltage', 28, 'V'),
      spec('continuousPower', 'Continuous rating', 'power', 3000, 'W'),
      spec('busCount', 'Bus count', 'count', 2, 'count')
    ],
    interfaces: electricalInterface(),
    provenance: [fllyEstimate('Conceptual 28 V DC distribution; not a wiring diagram.')],
    sourceReferences: ['ref-flly-dataset', 'ref-faa-ac-43-13-1b'],
    tags: ['electrical', 'dc bus', '28 v', 'light aircraft', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'electrical-dc-bus-270v',
    title: '270 V DC high-voltage bus',
    summary:
      'High-voltage DC bus for an electric commuter. The estimate covers contactors, protection, and distribution but not the battery or motors.',
    model: 'EDU-ELEC-02',
    category: 'electrical',
    mass: { value: 28, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('busVoltage', 'Bus voltage', 'voltage', 270, 'V'),
      spec('continuousPower', 'Continuous rating', 'power', 300000, 'W'),
      spec('busCount', 'Bus count', 'count', 2, 'count')
    ],
    interfaces: electricalInterface(),
    provenance: [fllyEstimate('Conceptual high-voltage DC distribution; not a wiring diagram.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['electrical', 'dc bus', '270 v', 'electric', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'battery-5kwh',
    title: '5 kWh UAV battery',
    summary:
      'Pack-level battery for a small electric UAV. The mass includes the enclosure and a simple air-cooling path.',
    model: 'EDU-ELEC-06',
    category: 'electrical',
    mass: { value: 35, unit: 'kg' },
    dimensions: { length: { value: 0.6, unit: 'm' }, width: { value: 0.4, unit: 'm' }, height: { value: 0.2, unit: 'm' } },
    specifications: [
      spec('energyCapacity', 'Usable energy', 'energy', 5, 'kWh'),
      spec('packVoltage', 'Nominal pack voltage', 'voltage', 300, 'V'),
      spec('specificEnergy', 'Pack specific energy', 'specific-energy', 143, 'Wh/kg')
    ],
    interfaces: electricalInterface(),
    provenance: [fllyEstimate('Conceptual pack-level UAV battery estimate.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['battery', 'uav', 'electric', 'energy storage', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'battery-18kwh',
    title: '18 kWh traction battery',
    summary:
      'Lithium-ion traction battery for a four-seat electric commuter. The mass is pack-level and includes the enclosure and thermal hardware.',
    model: 'EDU-ELEC-03',
    category: 'electrical',
    mass: { value: 120, unit: 'kg' },
    dimensions: { length: { value: 1.1, unit: 'm' }, width: { value: 0.7, unit: 'm' }, height: { value: 0.3, unit: 'm' } },
    specifications: [
      spec('energyCapacity', 'Usable energy', 'energy', 18, 'kWh'),
      spec('packVoltage', 'Nominal pack voltage', 'voltage', 350, 'V'),
      spec('specificEnergy', 'Pack specific energy', 'specific-energy', 150, 'Wh/kg'),
      spec('cycleLife', 'Rated cycle life', 'count', 1500, 'count')
    ],
    interfaces: electricalInterface(),
    provenance: [fllyEstimate('Conceptual pack-level battery estimate; not a cell datasheet.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['battery', 'electric', 'energy storage', 'commuter', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'battery-120kwh',
    title: '120 kWh traction battery',
    summary:
      'Pack-level battery for a regional electric commuter. The specific-energy estimate is deliberately lower than a cell-level figure to account for enclosure and thermal hardware.',
    model: 'EDU-ELEC-04',
    category: 'electrical',
    mass: { value: 720, unit: 'kg' },
    dimensions: { length: { value: 2.2, unit: 'm' }, width: { value: 1.3, unit: 'm' }, height: { value: 0.4, unit: 'm' } },
    specifications: [
      spec('energyCapacity', 'Usable energy', 'energy', 120, 'kWh'),
      spec('packVoltage', 'Nominal pack voltage', 'voltage', 700, 'V'),
      spec('specificEnergy', 'Pack specific energy', 'specific-energy', 167, 'Wh/kg'),
      spec('cycleLife', 'Rated cycle life', 'count', 2000, 'count')
    ],
    interfaces: electricalInterface(),
    provenance: [fllyEstimate('Conceptual pack-level battery estimate; not a cell datasheet.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['battery', 'electric', 'energy storage', 'regional', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'generator-150kva',
    title: '150 kVA generator',
    summary:
      'Engine-driven AC generator for a narrowbody transport. The mass includes the generator and cooling hardware but not the engine gearbox.',
    model: 'EDU-ELEC-05',
    category: 'electrical',
    mass: { value: 95, unit: 'kg' },
    dimensions: { diameter: { value: 0.4, unit: 'm' }, length: { value: 0.6, unit: 'm' } },
    specifications: [
      spec('ratedPower', 'Rated apparent power', 'power', 150000, 'W'),
      spec('outputVoltage', 'Output voltage', 'voltage', 115, 'V'),
      spec('generatorEfficiency', 'Generator efficiency', 'ratio', 0.92, '1')
    ],
    interfaces: electricalInterface(),
    provenance: [fllyEstimate('Conceptual generator estimate; no vendor data.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['generator', 'electrical', 'transport', 'systems']
  }),

  // ---------------------------------------------------------------------------
  // Thermal
  // ---------------------------------------------------------------------------
  component({
    recordVersion: '1.0.0',
    id: 'thermal-ecs-light',
    title: 'Light-aircraft environmental control',
    summary:
      'Vapour-cycle environmental control for a light aircraft. The estimate covers the compressor, evaporator, and distribution but not engine bleed.',
    model: 'EDU-THERM-01',
    category: 'thermal',
    mass: { value: 32, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('coolingCapacity', 'Cooling capacity', 'power', 4500, 'W'),
      spec('heatingCapacity', 'Heating capacity', 'power', 3500, 'W'),
      spec('powerDraw', 'Electrical power draw', 'power', 900, 'W')
    ],
    interfaces: systemInterface('thermal-bay', 'Thermal bay', 'thermal-bay'),
    provenance: [fllyEstimate('Conceptual light-aircraft ECS; not a validated thermal model.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['thermal', 'ecs', 'environmental control', 'light aircraft', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'thermal-ecs-transport',
    title: 'Transport environmental control system',
    summary:
      'Air-cycle environmental control for a narrowbody transport. The mass excludes engine bleed ducting and cabin distribution.',
    model: 'EDU-THERM-02',
    category: 'thermal',
    mass: { value: 420, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('coolingCapacity', 'Cooling capacity', 'power', 60000, 'W'),
      spec('heatingCapacity', 'Heating capacity', 'power', 45000, 'W'),
      spec('bleedMassFlow', 'Design bleed mass flow', 'mass-flow', 0.45, 'kg/s')
    ],
    interfaces: systemInterface('thermal-bay', 'Thermal bay', 'thermal-bay'),
    provenance: [fllyEstimate('Conceptual transport ECS; not a validated thermal model.')],
    sourceReferences: ['ref-flly-dataset', 'ref-ecfr-part-25'],
    tags: ['thermal', 'ecs', 'transport', 'air cycle', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'thermal-motor-cooling',
    title: 'Electric motor cooling unit',
    summary:
      'Liquid-cooling unit for a 250 kW electric motor and inverter. The estimate covers the pump, radiator, and coolant but not the motor housing.',
    model: 'EDU-THERM-03',
    category: 'thermal',
    mass: { value: 18, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('heatRejection', 'Heat rejection', 'power', 15000, 'W'),
      spec('coolantFlow', 'Coolant mass flow', 'mass-flow', 0.35, 'kg/s'),
      spec('powerDraw', 'Pump power draw', 'power', 250, 'W')
    ],
    interfaces: systemInterface('thermal-bay', 'Thermal bay', 'thermal-bay'),
    provenance: [fllyEstimate('Conceptual motor cooling; not a validated thermal model.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['thermal', 'cooling', 'electric', 'motor', 'systems']
  }),

  // ---------------------------------------------------------------------------
  // Ice protection
  // ---------------------------------------------------------------------------
  component({
    recordVersion: '1.0.0',
    id: 'ice-protection-pneumatic-boot',
    title: 'Pneumatic de-ice boot',
    summary:
      'Inflatable leading-edge boot system for a light twin. It removes ice after accretion rather than preventing it, and does not protect the whole airframe.',
    model: 'EDU-ICE-01',
    category: 'ice-protection',
    mass: { value: 14, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('protectedSpan', 'Protected span', 'length', 6.5, 'm'),
      spec('airDemand', 'Vacuum air demand', 'mass-flow', 0.02, 'kg/s'),
      spec('powerDraw', 'Electrical power draw', 'power', 120, 'W')
    ],
    interfaces: systemInterface('ice-protection-bay', 'Ice-protection bay', 'ice-protection-bay'),
    provenance: [fllyEstimate('Conceptual pneumatic boot system; no icing-tunnel data.')],
    sourceReferences: ['ref-flly-dataset', 'ref-ecfr-part-23'],
    tags: ['ice protection', 'de-ice', 'pneumatic', 'light twin', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'ice-protection-electrothermal-wing',
    title: 'Electrothermal wing ice protection',
    summary:
      'Electrothermal leading-edge protection for a regional aircraft. Electrical demand is significant and must be included in generator sizing.',
    model: 'EDU-ICE-02',
    category: 'ice-protection',
    mass: { value: 85, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('protectedSpan', 'Protected span', 'length', 18.0, 'm'),
      spec('installedPower', 'Installed heating power', 'power', 24000, 'W'),
      spec('cycleDuty', 'Design duty cycle', 'ratio', 0.45, '1')
    ],
    interfaces: systemInterface('ice-protection-bay', 'Ice-protection bay', 'ice-protection-bay'),
    provenance: [fllyEstimate('Conceptual electrothermal system; no icing-tunnel data.')],
    sourceReferences: ['ref-flly-dataset', 'ref-ecfr-part-25'],
    tags: ['ice protection', 'electrothermal', 'regional', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'ice-protection-propeller',
    title: 'Propeller de-ice system',
    summary:
      'Electrothermal propeller de-ice system for a turboprop. The estimate covers slip rings, heating elements, and the controller.',
    model: 'EDU-ICE-03',
    category: 'ice-protection',
    mass: { value: 9, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('installedPower', 'Installed heating power', 'power', 1200, 'W'),
      spec('protectedBlades', 'Protected blades', 'count', 4, 'count')
    ],
    interfaces: systemInterface('ice-protection-bay', 'Ice-protection bay', 'ice-protection-bay'),
    provenance: [fllyEstimate('Conceptual propeller de-ice system; no icing-tunnel data.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['ice protection', 'propeller', 'turboprop', 'systems']
  }),

  // ---------------------------------------------------------------------------
  // Cabin systems
  // ---------------------------------------------------------------------------
  component({
    recordVersion: '1.0.0',
    id: 'cabin-seats-4',
    title: 'Four-seat cabin interior',
    summary:
      'Four seats, trim, and basic cabin fittings for a light aircraft. The mass is empty-mass equipment, not payload.',
    model: 'EDU-CABIN-01',
    category: 'cabin-systems',
    mass: { value: 45, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('seatCount', 'Seat count', 'count', 4, 'count'),
      spec('cabinVolume', 'Cabin volume', 'volume', 3.5, 'm3')
    ],
    interfaces: systemInterface('cabin-bay', 'Cabin bay', 'cabin-bay'),
    provenance: [fllyEstimate('Conceptual cabin interior; not a flammability substantiation.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['cabin', 'interior', 'seats', 'light aircraft', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'cabin-seats-19',
    title: '19-seat cabin interior',
    summary:
      'Seats, overhead bins, and basic cabin fittings for a 19-seat regional turboprop. The mass is empty-mass equipment, not passenger payload.',
    model: 'EDU-CABIN-05',
    category: 'cabin-systems',
    mass: { value: 700, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('seatCount', 'Seat count', 'count', 19, 'count'),
      spec('cabinVolume', 'Cabin volume', 'volume', 35, 'm3')
    ],
    interfaces: systemInterface('cabin-bay', 'Cabin bay', 'cabin-bay'),
    provenance: [fllyEstimate('Conceptual regional cabin interior; not a flammability substantiation.')],
    sourceReferences: ['ref-flly-dataset', 'ref-ecfr-part-23'],
    tags: ['cabin', 'interior', 'seats', 'regional', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'cabin-seats-120',
    title: '120-seat cabin interior',
    summary:
      'Seats, galleys, lavatories, and overhead bins for a narrowbody transport. The mass is empty-mass equipment, not passenger payload.',
    model: 'EDU-CABIN-02',
    category: 'cabin-systems',
    mass: { value: 4200, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('seatCount', 'Seat count', 'count', 120, 'count'),
      spec('cabinVolume', 'Cabin volume', 'volume', 210, 'm3'),
      spec('binVolume', 'Overhead bin volume', 'volume', 18, 'm3')
    ],
    interfaces: systemInterface('cabin-bay', 'Cabin bay', 'cabin-bay'),
    provenance: [fllyEstimate('Conceptual transport cabin interior; not a flammability substantiation.')],
    sourceReferences: ['ref-flly-dataset', 'ref-ecfr-part-25'],
    tags: ['cabin', 'interior', 'seats', 'transport', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'cabin-oxygen-transport',
    title: 'Transport oxygen system',
    summary:
      'Gaseous oxygen system for a narrowbody transport. The mass includes bottles, regulators, and masks but not the oxygen itself.',
    model: 'EDU-CABIN-03',
    category: 'cabin-systems',
    mass: { value: 110, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('crewOutlets', 'Crew outlets', 'count', 4, 'count'),
      spec('passengerOutlets', 'Passenger outlets', 'count', 120, 'count'),
      spec('oxygenCapacity', 'Oxygen capacity', 'mass', 22, 'kg')
    ],
    interfaces: systemInterface('cabin-bay', 'Cabin bay', 'cabin-bay'),
    provenance: [fllyEstimate('Conceptual oxygen system; not a oxygen-system safety analysis.')],
    sourceReferences: ['ref-flly-dataset', 'ref-ecfr-part-25'],
    tags: ['cabin', 'oxygen', 'transport', 'systems']
  }),
  component({
    recordVersion: '1.0.0',
    id: 'cabin-cargo-handling',
    title: 'Cargo handling system',
    summary:
      'Powered roller floor, winches, and tiedown hardware for a cargo turboprop. The mass excludes containers and cargo.',
    model: 'EDU-CABIN-04',
    category: 'cabin-systems',
    mass: { value: 380, unit: 'kg' },
    dimensions: {},
    specifications: [
      spec('maxPayload', 'Design cargo payload', 'mass', 7000, 'kg'),
      spec('cargoVolume', 'Cargo volume', 'volume', 65, 'm3'),
      spec('powerDraw', 'Power draw', 'power', 2500, 'W')
    ],
    interfaces: systemInterface('cabin-bay', 'Cabin bay', 'cabin-bay'),
    provenance: [fllyEstimate('Conceptual cargo handling; not a load or restraint substantiation.')],
    sourceReferences: ['ref-flly-dataset'],
    tags: ['cabin', 'cargo', 'handling', 'transport', 'systems']
  })
];
