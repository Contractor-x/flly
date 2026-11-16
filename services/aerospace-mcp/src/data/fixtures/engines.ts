import type { EngineRecord } from '../../domain/types.js';
import { fllyEstimate } from './provenance.js';

/** Engine fixtures. Every rating is an FLLY illustrative estimate. */

const V = 1 as const;

export const ENGINE_FIXTURES: EngineRecord[] = [
  {
    schemaVersion: V,
    recordVersion: '1.0.1',
    id: 'tf50-turbofan',
    recordType: 'engine',
    title: 'FLLY TF50 high-bypass turbofan concept',
    summary:
      'Twin-spool high-bypass turbofan concept used by the Alpha research aircraft. Ratings are educational estimates.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-ENG-01',
    componentId: 'engine-turbofan-tf50',
    engineType: 'turbofan',
    mass: { value: 850, unit: 'kg' },
    dimensions: {
      diameter: { value: 1.4, unit: 'm' },
      length: { value: 2.8, unit: 'm' }
    },
    specifications: [
      { key: 'ratedThrust', label: 'Rated thrust', kind: 'force', value: 45000, unit: 'N' },
      { key: 'bypassRatio', label: 'Bypass ratio', kind: 'ratio', value: 5.1, unit: '1' },
      {
        key: 'specificFuelConsumption',
        label: 'Specific fuel consumption',
        kind: 'specific-fuel-consumption',
        value: 0.061,
        unit: 'kg/(kN*s)'
      }
    ],
    provenance: [fllyEstimate()],
    verificationStatus: 'estimated',
    sourceReferences: ['ref-nasa-glenn-bga'],
    tags: ['turbofan', 'high-bypass', 'propulsion', 'alpha'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'tp12-turboprop',
    recordType: 'engine',
    title: 'FLLY TP12 turboprop concept',
    summary:
      'Free-turbine turboprop concept for regional studies. Shaft power and mass are educational estimates.',
    manufacturer: 'Illustrative dataset',
    model: 'EDU-ENG-02',
    componentId: 'engine-turboprop-tp12',
    engineType: 'turboprop',
    mass: { value: 520, unit: 'kg' },
    dimensions: {
      diameter: { value: 0.8, unit: 'm' },
      length: { value: 2.4, unit: 'm' }
    },
    specifications: [
      { key: 'ratedShaftPower', label: 'Rated shaft power', kind: 'power', value: 1800, unit: 'kW' },
      { key: 'pressureRatio', label: 'Overall pressure ratio', kind: 'ratio', value: 14.5, unit: '1' },
      {
        key: 'specificFuelConsumption',
        label: 'Specific fuel consumption',
        kind: 'specific-fuel-consumption',
        value: 0.083,
        unit: 'kg/(kN*s)'
      }
    ],
    provenance: [fllyEstimate()],
    verificationStatus: 'estimated',
    sourceReferences: ['ref-nasa-glenn-bga'],
    tags: ['turboprop', 'regional', 'propulsion', 'shaft-power'],
    corrections: []
  }
];
