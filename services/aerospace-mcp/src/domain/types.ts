/**
 * FLLY Aerospace MCP domain contract.
 *
 * Every record is versioned, carries provenance, and is explicit about whether
 * it is manufacturer data, a secondary source, or an FLLY illustrative
 * estimate. The MCP layer never upgrades a record's verification status.
 *
 * Schema 2 adds a wider quantity vocabulary, more component and engine
 * categories, aircraft mass breakdowns, and provenance confidence. It is
 * additive for clients that tolerate unknown fields, but the version is bumped
 * because the record contract changed.
 */

export const KNOWLEDGE_SCHEMA_VERSION = 2 as const;
export const DATASET_VERSION = 'flly-aerospace-fixtures-2' as const;
export const SERVER_NAME = 'flly-aerospace-mcp' as const;
export const SERVER_VERSION = '0.8.0' as const;

export const VERIFICATION_STATUSES = [
  'manufacturer-published',
  'independently-verified',
  'secondary-source',
  'estimated',
  'experimental',
  'unverified'
] as const;

export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const EXTRACTION_METHODS = [
  'manual',
  'structured-import',
  'machine-extracted'
] as const;

export type ExtractionMethod = (typeof EXTRACTION_METHODS)[number];

export const CONFIDENCE_LEVELS = ['high', 'medium', 'low'] as const;

export type ConfidenceLevel = (typeof CONFIDENCE_LEVELS)[number];

export interface DataProvenance {
  sourceId: string;
  sourceTitle: string;
  organization?: string;
  url?: string;
  publicationDate?: string;
  retrievedAt?: string;
  licence?: string;
  extractionMethod?: ExtractionMethod;
  verificationStatus: VerificationStatus;
  /**
   * Confidence in the extraction or estimate. This is separate from
   * verification: a secondary source can be confidently transcribed while
   * still not being manufacturer data.
   */
  confidence: ConfidenceLevel;
  notes?: string;
}

export const RECORD_TYPES = [
  'aircraft',
  'component',
  'engine',
  'equation',
  'reference'
] as const;

export type RecordType = (typeof RECORD_TYPES)[number];

export const TOPICS = [
  'aerodynamics',
  'flight-mechanics',
  'propulsion',
  'atmosphere',
  'mass-properties',
  'structures',
  'systems',
  'units'
] as const;

export type Topic = (typeof TOPICS)[number];

/**
 * Quantity kinds are the unit-checking vocabulary. A value is only comparable
 * when both sides normalise to the same kind. New kinds are additive.
 */
export const QUANTITY_KINDS = [
  'mass',
  'length',
  'area',
  'volume',
  'force',
  'power',
  'speed',
  'acceleration',
  'ratio',
  'count',
  'pressure',
  'temperature',
  'temperature-gradient',
  'density',
  'specific-fuel-consumption',
  'brake-specific-fuel-consumption',
  'specific-energy',
  'specific-heat',
  'pressure-gradient',
  'mass-flow',
  'moment',
  'stress',
  'angle',
  'angular-velocity',
  'voltage',
  'energy',
  'inverse-length',
  'area-moment-of-inertia',
  'dynamic-viscosity',
  'time'
] as const;

export type QuantityKind = (typeof QUANTITY_KINDS)[number];

export interface Measurement {
  value: number;
  unit: string;
}

export interface Specification extends Measurement {
  key: string;
  label: string;
  kind: QuantityKind;
}

export interface ComponentInterface {
  id: string;
  label: string;
  kind: string;
  accepts: string[];
}

export interface Correction {
  date: string;
  summary: string;
  previousValue?: string;
  newValue?: string;
}

export interface RecordBase {
  schemaVersion: typeof KNOWLEDGE_SCHEMA_VERSION;
  recordVersion: string;
  id: string;
  recordType: RecordType;
  title: string;
  summary: string;
  verificationStatus: VerificationStatus;
  provenance: DataProvenance[];
  sourceReferences: string[];
  tags: string[];
  /** Corrections are optional on record types that do not revise values. */
  corrections?: Correction[];
}

/**
 * Aircraft mass breakdown. `fuel` is consumable fuel mass. For electric
 * aircraft the battery is part of `emptyMass` and `fuel` is zero; this avoids
 * counting installed energy storage as both structure and payload.
 */
export interface AircraftMassBreakdown {
  emptyMass: Measurement;
  payload: Measurement;
  fuel: Measurement;
  maxTakeoffMass: Measurement;
}

export interface AircraftRecord extends RecordBase {
  recordType: 'aircraft';
  manufacturer: string;
  model: string;
  fictional: boolean;
  status: 'design-study' | 'concept' | 'in-service' | 'retired';
  massBreakdown: AircraftMassBreakdown;
  engineCount: number;
  specifications: Specification[];
  componentIds: string[];
  engineIds: string[];
}

export interface ComponentRecord extends RecordBase {
  recordType: 'component';
  manufacturer: string;
  model: string;
  category:
    | 'wings'
    | 'fuselage'
    | 'empennage'
    | 'engines'
    | 'landing-gear'
    | 'control-surfaces'
    | 'propellers'
    | 'fuel-systems'
    | 'avionics'
    | 'electrical'
    | 'thermal'
    | 'ice-protection'
    | 'cabin-systems'
    | 'structures';
  mass: Measurement;
  dimensions: Record<string, Measurement>;
  specifications: Specification[];
  interfaces: ComponentInterface[];
  corrections: Correction[];
}

export interface EngineRecord extends RecordBase {
  recordType: 'engine';
  manufacturer: string;
  model: string;
  componentId: string;
  engineType:
    | 'turbofan'
    | 'turbojet'
    | 'turboprop'
    | 'turboshaft'
    | 'piston'
    | 'electric';
  mass: Measurement;
  dimensions: Record<string, Measurement>;
  specifications: Specification[];
}

export interface EquationVariable {
  symbol: string;
  name: string;
  unit: string;
  description: string;
}

export interface EquationRecord extends RecordBase {
  recordType: 'equation';
  topic: Topic;
  discipline: string;
  equation: string;
  variables: EquationVariable[];
  assumptions: string[];
  applicability: string;
  limitations: string[];
}

export interface ReferenceRecord extends RecordBase {
  recordType: 'reference';
  organization: string;
  url?: string;
  publicationDate?: string;
  licence?: string;
  permittedUse: string;
}

export type AnyRecord =
  | AircraftRecord
  | ComponentRecord
  | EngineRecord
  | EquationRecord
  | ReferenceRecord;

export interface KnowledgeRecordSummary {
  recordId: string;
  title: string;
  summary: string;
  recordType: RecordType;
  topic: Topic;
  verificationStatus: VerificationStatus;
  confidence: ConfidenceLevel;
  sources: Array<{
    sourceId: string;
    sourceTitle: string;
    organization?: string;
    url?: string;
  }>;
  tags: string[];
}

export interface SearchHit extends KnowledgeRecordSummary {
  score: number;
  matchedTerms: string[];
}

export interface SearchResult {
  schemaVersion: typeof KNOWLEDGE_SCHEMA_VERSION;
  query: string;
  topic?: Topic;
  category?: RecordType;
  count: number;
  totalMatches: number;
  limit: number;
  results: SearchHit[];
}

export interface DatasetStats {
  datasetVersion: string;
  schemaVersion: number;
  aircraft: number;
  components: number;
  engines: number;
  equations: number;
  references: number;
  total: number;
}

export type DatasetAuditSeverity = 'error' | 'warning';

export interface DatasetAuditIssue {
  severity: DatasetAuditSeverity;
  code: string;
  message: string;
  recordId?: string;
}

export interface DatasetAudit {
  ok: boolean;
  errors: number;
  warnings: number;
  checksRun: string[];
  issues: DatasetAuditIssue[];
}

export interface DatasetCoverage {
  componentsByCategory: Record<string, number>;
  enginesByType: Record<string, number>;
  equationsByTopic: Record<string, number>;
  aircraftByStatus: Record<string, number>;
}

export interface DatasetManifest {
  datasetVersion: string;
  schemaVersion: number;
  serverVersion: string;
  revision: string;
  checksum: string;
  counts: DatasetStats;
  coverage: DatasetCoverage;
  audit: DatasetAudit;
  uncertaintyPolicy: string[];
  corrections: Array<{
    recordId: string;
    date: string;
    summary: string;
  }>;
  revisionHistory: Array<{
    revision: string;
    date: string;
    summary: string;
  }>;
}
