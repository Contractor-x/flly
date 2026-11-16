import type { AircraftRecord } from '../../domain/types.js';
import { fllyEstimate } from './provenance.js';

/**
 * Fictional FLLY design studies.
 *
 * These are not real aircraft and are not tied to any manufacturer. The
 * `fictional: true` flag and the estimated provenance are deliberately part of
 * the API response so no client can mistake them for catalogue data.
 */

const V = 1 as const;

export const AIRCRAFT_FIXTURES: AircraftRecord[] = [
  {
    schemaVersion: V,
    recordVersion: '1.2.0',
    id: 'flly-alpha-1',
    recordType: 'aircraft',
    title: 'FLLY Alpha Research Aircraft',
    summary:
      'Single-engine research aircraft study assembled from the FLLY illustrative component catalogue. Fictional; all values are estimates.',
    manufacturer: 'FLLY',
    model: 'Alpha',
    fictional: true,
    status: 'design-study',
    specifications: [
      { key: 'grossMass', label: 'Gross mass', kind: 'mass', value: 2970, unit: 'kg' },
      { key: 'wingArea', label: 'Wing reference area', kind: 'area', value: 24.1, unit: 'm2' },
      { key: 'wingspan', label: 'Wingspan', kind: 'length', value: 11.5, unit: 'm' },
      { key: 'length', label: 'Overall length', kind: 'length', value: 14.5, unit: 'm' },
      { key: 'installedThrust', label: 'Installed thrust', kind: 'force', value: 45000, unit: 'N' },
      { key: 'engineCount', label: 'Engine count', kind: 'count', value: 1, unit: 'count' }
    ],
    componentIds: [
      'fuselage-standard-tub',
      'wing-naca-0012',
      'engine-turbofan-tf50',
      'landing-gear-tricycle',
      'control-surface-tail',
      'avionics-flight-deck',
      'fuel-system-bladder'
    ],
    engineIds: ['tf50-turbofan'],
    provenance: [fllyEstimate('Fictional design study, not a real aircraft.')],
    verificationStatus: 'estimated',
    sourceReferences: ['ref-flly-dataset'],
    tags: ['research', 'single-engine', 'baseline', 'educational', 'fictional'],
    corrections: []
  },
  {
    schemaVersion: V,
    recordVersion: '1.0.0',
    id: 'flly-beta-2',
    recordType: 'aircraft',
    title: 'FLLY Beta Cargo Demonstrator',
    summary:
      'Twin-engine widebody cargo study assembled from existing illustrative components. Fictional; intended for comparison, not as a real airframe.',
    manufacturer: 'FLLY',
    model: 'Beta',
    fictional: true,
    status: 'design-study',
    specifications: [
      { key: 'grossMass', label: 'Gross mass', kind: 'mass', value: 4330, unit: 'kg' },
      { key: 'wingArea', label: 'Wing reference area', kind: 'area', value: 28.4, unit: 'm2' },
      { key: 'wingspan', label: 'Wingspan', kind: 'length', value: 15.2, unit: 'm' },
      { key: 'length', label: 'Overall length', kind: 'length', value: 19.4, unit: 'm' },
      { key: 'installedThrust', label: 'Installed thrust', kind: 'force', value: 90000, unit: 'N' },
      { key: 'engineCount', label: 'Engine count', kind: 'count', value: 2, unit: 'count' }
    ],
    componentIds: [
      'fuselage-widebody-wb01',
      'wing-laminar-lr02',
      'engine-turbofan-tf50',
      'landing-gear-tricycle',
      'control-surface-tail',
      'avionics-flight-deck',
      'fuel-system-bladder'
    ],
    engineIds: ['tf50-turbofan'],
    provenance: [fllyEstimate('Fictional design study, not a real aircraft.')],
    verificationStatus: 'estimated',
    sourceReferences: ['ref-flly-dataset'],
    tags: ['cargo', 'widebody', 'twin-engine', 'comparison', 'fictional'],
    corrections: []
  }
];
