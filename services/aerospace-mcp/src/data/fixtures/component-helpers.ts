import type {
  ComponentRecord,
  Correction,
  DataProvenance,
  Specification
} from '../../domain/types.js';
import { KNOWLEDGE_SCHEMA_VERSION } from '../../domain/types.js';
import { fllyEstimate } from './provenance.js';

/** Shared construction helpers for the expanded component catalogue. */

export interface ComponentInput
  extends Omit<
    ComponentRecord,
    | 'schemaVersion'
    | 'recordType'
    | 'manufacturer'
    | 'provenance'
    | 'verificationStatus'
    | 'sourceReferences'
    | 'corrections'
  > {
  manufacturer?: string;
  provenance?: DataProvenance[];
  sourceReferences?: string[];
  corrections?: Correction[];
}

export function component(input: ComponentInput): ComponentRecord {
  return {
    schemaVersion: KNOWLEDGE_SCHEMA_VERSION,
    recordType: 'component',
    manufacturer: 'Illustrative dataset',
    provenance: [fllyEstimate()],
    verificationStatus: 'estimated',
    sourceReferences: [],
    corrections: [],
    ...input
  };
}

export function spec(
  key: string,
  label: string,
  kind: Specification['kind'],
  value: number,
  unit: string
): Specification {
  return { key, label, kind, value, unit };
}
