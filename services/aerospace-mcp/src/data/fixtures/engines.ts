import type { EngineRecord } from '../../domain/types.js';
import { KNOWLEDGE_SCHEMA_VERSION } from '../../domain/types.js';
import { fllyEstimate, NASA_PROPULSION } from './provenance.js';

/**
 * Illustrative engine catalogue.
 *
 * Engines are separated from their installation components so that a client
 * can compare a bare engine with the installed propulsion system. Values are
 * FLLY estimates, not manufacturer data. Jet engines use TSFC in
 * kg/(kN*s); shaft engines use BSFC in kg/(kW*h); electric motors use
 * efficiency instead of a fuel flow.
 */

const V = KNOWLEDGE_SCHEMA_VERSION;

function engine(
  record: Omit<EngineRecord, 'schemaVersion' | 'recordType' | 'provenance' | 'verificationStatus' | 'sourceReferences' | 'corrections'>
): EngineRecord {
  return {
    ...record,
    schemaVersion: V,
    recordType: 'engine',
    provenance: [fllyEstimate('Illustrative engine estimate; not manufacturer data.')],
    verificationStatus: 'estimated',
    sourceReferences: ['ref-flly-dataset', 'ref-nasa-propulsion'],
    corrections: []
  };
}

export const ENGINE_FIXTURES: EngineRecord[] = [
  engine({
    recordVersion: '1.0.0',
    id: 'tf8-turbofan',
    title: 'FLLY TF8 turbofan',
    summary:
      'Small high-bypass turbofan for a business-jet or UAV study. Thrust and fuel flow are screening estimates.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-ENG-03',
    componentId: 'engine-turbofan-tf8',
    engineType: 'turbofan',
    mass: { value: 180, unit: 'kg' },
    dimensions: { diameter: { value: 0.55, unit: 'm' }, length: { value: 1.4, unit: 'm' } },
    specifications: [
      { key: 'maxThrust', label: 'Maximum sea-level thrust', kind: 'force', value: 8000, unit: 'N' },
      { key: 'bypassRatio', label: 'Bypass ratio', kind: 'ratio', value: 4.0, unit: '1' },
      { key: 'pressureRatio', label: 'Overall pressure ratio', kind: 'ratio', value: 20, unit: '1' },
      { key: 'specificFuelConsumption', label: 'Cruise TSFC', kind: 'specific-fuel-consumption', value: 0.017, unit: 'kg/(kN*s)' }
    ],
    tags: ['turbofan', 'small', 'business jet', 'uav', 'propulsion']
  }),
  engine({
    recordVersion: '1.0.0',
    id: 'tf18-turbofan',
    title: 'FLLY TF18 turbofan',
    summary:
      'Medium-bypass turbofan for a regional jet study. The TSFC is a cruise value and is not valid at take-off power.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-ENG-04',
    componentId: 'engine-turbofan-tf18',
    engineType: 'turbofan',
    mass: { value: 320, unit: 'kg' },
    dimensions: { diameter: { value: 0.75, unit: 'm' }, length: { value: 1.9, unit: 'm' } },
    specifications: [
      { key: 'maxThrust', label: 'Maximum sea-level thrust', kind: 'force', value: 18000, unit: 'N' },
      { key: 'bypassRatio', label: 'Bypass ratio', kind: 'ratio', value: 5.0, unit: '1' },
      { key: 'pressureRatio', label: 'Overall pressure ratio', kind: 'ratio', value: 24, unit: '1' },
      { key: 'specificFuelConsumption', label: 'Cruise TSFC', kind: 'specific-fuel-consumption', value: 0.016, unit: 'kg/(kN*s)' }
    ],
    tags: ['turbofan', 'regional', 'propulsion']
  }),
  engine({
    recordVersion: '1.0.0',
    id: 'tf50-turbofan',
    title: 'FLLY TF50 turbofan',
    summary:
      'High-bypass turbofan for a medium-range transport study. The installed component is engine-turbofan-tf50.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-ENG-01',
    componentId: 'engine-turbofan-tf50',
    engineType: 'turbofan',
    mass: { value: 850, unit: 'kg' },
    dimensions: { diameter: { value: 1.4, unit: 'm' }, length: { value: 2.8, unit: 'm' } },
    specifications: [
      { key: 'maxThrust', label: 'Maximum sea-level thrust', kind: 'force', value: 45000, unit: 'N' },
      { key: 'bypassRatio', label: 'Bypass ratio', kind: 'ratio', value: 5.1, unit: '1' },
      { key: 'specificFuelConsumption', label: 'Cruise TSFC', kind: 'specific-fuel-consumption', value: 0.016, unit: 'kg/(kN*s)' }
    ],
    tags: ['turbofan', 'high-bypass', 'propulsion', 'regional']
  }),
  engine({
    recordVersion: '1.0.0',
    id: 'tf120-turbofan',
    title: 'FLLY TF120 turbofan',
    summary:
      'High-bypass turbofan for a 120-seat narrowbody study. The estimate is consistent with the transport wing and landing-gear records.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-ENG-05',
    componentId: 'engine-turbofan-tf120',
    engineType: 'turbofan',
    mass: { value: 2400, unit: 'kg' },
    dimensions: { diameter: { value: 1.9, unit: 'm' }, length: { value: 4.2, unit: 'm' } },
    specifications: [
      { key: 'maxThrust', label: 'Maximum sea-level thrust', kind: 'force', value: 120000, unit: 'N' },
      { key: 'bypassRatio', label: 'Bypass ratio', kind: 'ratio', value: 9.5, unit: '1' },
      { key: 'pressureRatio', label: 'Overall pressure ratio', kind: 'ratio', value: 38, unit: '1' },
      { key: 'specificFuelConsumption', label: 'Cruise TSFC', kind: 'specific-fuel-consumption', value: 0.015, unit: 'kg/(kN*s)' }
    ],
    tags: ['turbofan', 'high bypass', 'transport', 'narrowbody', 'propulsion']
  }),
  engine({
    recordVersion: '1.0.0',
    id: 'tp8-turboprop',
    title: 'FLLY TP8 turboprop',
    summary:
      'Free-turbine turboprop for a utility aircraft. Shaft power is quoted at the propeller shaft; fuel consumption is a BSFC.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-ENG-06',
    componentId: 'engine-turboprop-tp8',
    engineType: 'turboprop',
    mass: { value: 180, unit: 'kg' },
    dimensions: { diameter: { value: 0.6, unit: 'm' }, length: { value: 1.6, unit: 'm' } },
    specifications: [
      { key: 'shaftPower', label: 'Rated shaft power', kind: 'power', value: 800, unit: 'kW' },
      { key: 'pressureRatio', label: 'Overall pressure ratio', kind: 'ratio', value: 12, unit: '1' },
      { key: 'brakeSpecificFuelConsumption', label: 'Brake specific fuel consumption', kind: 'brake-specific-fuel-consumption', value: 0.32, unit: 'kg/(kW*h)' }
    ],
    tags: ['turboprop', 'utility', 'commuter', 'shaft power', 'propulsion']
  }),
  engine({
    recordVersion: '1.0.0',
    id: 'tp12-turboprop',
    title: 'FLLY TP12 turboprop',
    summary:
      'Free-turbine turboprop for a 19-seat regional study. The earlier thrust-based SFC was replaced with a BSFC because the engine output is shaft power.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-ENG-02',
    componentId: 'engine-turboprop-tp12',
    engineType: 'turboprop',
    mass: { value: 520, unit: 'kg' },
    dimensions: { diameter: { value: 0.8, unit: 'm' }, length: { value: 2.4, unit: 'm' } },
    specifications: [
      { key: 'shaftPower', label: 'Rated shaft power', kind: 'power', value: 1800, unit: 'kW' },
      { key: 'pressureRatio', label: 'Overall pressure ratio', kind: 'ratio', value: 14.5, unit: '1' },
      { key: 'brakeSpecificFuelConsumption', label: 'Brake specific fuel consumption', kind: 'brake-specific-fuel-consumption', value: 0.29, unit: 'kg/(kW*h)' }
    ],
    tags: ['turboprop', 'regional', 'propulsion', 'shaft-power']
  }),
  engine({
    recordVersion: '1.0.0',
    id: 'p75-piston',
    title: 'FLLY P75 piston engine',
    summary:
      'Four-cylinder opposed piston engine for a two-seat trainer. Power is at sea level and the BSFC assumes lean-of-peak cruise.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-ENG-08',
    componentId: 'engine-piston-p75',
    engineType: 'piston',
    mass: { value: 75, unit: 'kg' },
    dimensions: { width: { value: 0.7, unit: 'm' }, length: { value: 0.9, unit: 'm' } },
    specifications: [
      { key: 'ratedPower', label: 'Rated power', kind: 'power', value: 75, unit: 'kW' },
      { key: 'displacement', label: 'Displacement', kind: 'volume', value: 3.6, unit: 'L' },
      { key: 'brakeSpecificFuelConsumption', label: 'Brake specific fuel consumption', kind: 'brake-specific-fuel-consumption', value: 0.30, unit: 'kg/(kW*h)' }
    ],
    tags: ['piston', 'light aircraft', 'trainer', 'propulsion']
  }),
  engine({
    recordVersion: '1.0.0',
    id: 'p160-piston',
    title: 'FLLY P160 piston engine',
    summary:
      'Six-cylinder piston engine for a light twin. The BSFC estimate includes a realistic rich-of-peak allowance.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-ENG-09',
    componentId: 'engine-piston-p160',
    engineType: 'piston',
    mass: { value: 130, unit: 'kg' },
    dimensions: { width: { value: 0.85, unit: 'm' }, length: { value: 1.1, unit: 'm' } },
    specifications: [
      { key: 'ratedPower', label: 'Rated power', kind: 'power', value: 160, unit: 'kW' },
      { key: 'displacement', label: 'Displacement', kind: 'volume', value: 5.2, unit: 'L' },
      { key: 'brakeSpecificFuelConsumption', label: 'Brake specific fuel consumption', kind: 'brake-specific-fuel-consumption', value: 0.27, unit: 'kg/(kW*h)' }
    ],
    tags: ['piston', 'light twin', 'utility', 'propulsion']
  }),
  engine({
    recordVersion: '1.0.0',
    id: 'e60-electric',
    title: 'FLLY E60 electric motor',
    summary:
      '60 kW brushless motor for a four-seat electric commuter. Efficiency is at the motor shaft and excludes the inverter and propeller.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-ENG-10',
    componentId: 'engine-electric-e60',
    engineType: 'electric',
    mass: { value: 22, unit: 'kg' },
    dimensions: { diameter: { value: 0.28, unit: 'm' }, length: { value: 0.22, unit: 'm' } },
    specifications: [
      { key: 'ratedPower', label: 'Continuous rated power', kind: 'power', value: 60000, unit: 'W' },
      { key: 'peakPower', label: 'Peak power', kind: 'power', value: 80000, unit: 'W' },
      { key: 'motorEfficiency', label: 'Motor efficiency', kind: 'ratio', value: 0.94, unit: '1' },
      { key: 'ratedVoltage', label: 'Rated voltage', kind: 'voltage', value: 400, unit: 'V' }
    ],
    tags: ['electric', 'motor', 'commuter', 'propulsion']
  }),
  engine({
    recordVersion: '1.0.0',
    id: 'e250-electric',
    title: 'FLLY E250 electric motor',
    summary:
      '250 kW liquid-cooled motor for a regional electric commuter. The mass excludes the inverter and cooling unit.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-ENG-11',
    componentId: 'engine-electric-e250',
    engineType: 'electric',
    mass: { value: 55, unit: 'kg' },
    dimensions: { diameter: { value: 0.42, unit: 'm' }, length: { value: 0.35, unit: 'm' } },
    specifications: [
      { key: 'ratedPower', label: 'Continuous rated power', kind: 'power', value: 250000, unit: 'W' },
      { key: 'peakPower', label: 'Peak power', kind: 'power', value: 320000, unit: 'W' },
      { key: 'motorEfficiency', label: 'Motor efficiency', kind: 'ratio', value: 0.95, unit: '1' },
      { key: 'ratedVoltage', label: 'Rated voltage', kind: 'voltage', value: 800, unit: 'V' }
    ],
    tags: ['electric', 'motor', 'regional', 'commuter', 'propulsion']
  }),
  engine({
    recordVersion: '1.0.0',
    id: 'tj60-turbojet',
    title: 'FLLY TJ60 turbojet',
    summary:
      'Simple dry turbojet for a supersonic research study. It trades cruise efficiency for exhaust velocity and does not model afterburning.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-ENG-07',
    componentId: 'engine-turbojet-tj60',
    engineType: 'turbojet',
    mass: { value: 1200, unit: 'kg' },
    dimensions: { diameter: { value: 0.9, unit: 'm' }, length: { value: 3.2, unit: 'm' } },
    specifications: [
      { key: 'maxThrust', label: 'Maximum dry thrust', kind: 'force', value: 60000, unit: 'N' },
      { key: 'pressureRatio', label: 'Overall pressure ratio', kind: 'ratio', value: 20, unit: '1' },
      { key: 'specificFuelConsumption', label: 'Cruise TSFC', kind: 'specific-fuel-consumption', value: 0.025, unit: 'kg/(kN*s)' },
      { key: 'exhaustVelocity', label: 'Nominal exhaust velocity', kind: 'speed', value: 900, unit: 'm/s' }
    ],
    tags: ['turbojet', 'supersonic', 'research', 'propulsion']
  })
];
