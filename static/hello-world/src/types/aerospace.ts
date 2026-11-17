export const VERIFICATION_STATUSES = [
  'verified',
  'manufacturer-published',
  'secondary-source',
  'estimated',
  'experimental',
  'unverified'
] as const;

export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const COMPONENT_CATEGORIES = [
  'wings',
  'fuselage',
  'engines',
  'landing-gear',
  'propellers',
  'control-surfaces',
  'cockpit',
  'fuel-systems',
  'avionics'
] as const;

export type ComponentCategory = (typeof COMPONENT_CATEGORIES)[number];

export const ATTACHMENT_KINDS = [
  'fuselage-frame',
  'wing-root',
  'engine-mount',
  'landing-gear-mount',
  'tail-mount',
  'propeller-mount',
  'fuel-bay',
  'avionics-bay',
  'cockpit-mount'
] as const;

export type AttachmentKind = (typeof ATTACHMENT_KINDS)[number];

export interface Quantity {
  value: number;
  unit: string;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface DataProvenance {
  sourceId: string;
  sourceTitle: string;
  organization?: string;
  url?: string;
  publicationDate?: string;
  retrievedAt?: string;
  verificationStatus: VerificationStatus;
  notes?: string;
}

export interface CorrectionRecord {
  date: string;
  summary: string;
  previousValue?: string;
  newValue?: string;
}

export interface LicensingMetadata {
  license: string;
  attribution?: string;
  redistribution: 'allowed' | 'restricted' | 'unknown';
}

/**
 * A connection point exposed by a catalogue record. IDs are stable within the
 * record so instances can reference them across saves.
 */
export interface AttachmentInterface {
  id: string;
  label: string;
  kind: AttachmentKind;
  accepts: AttachmentKind[];
  position: Vec3;
  rotation?: Vec3;
  notes?: string;
}

export interface CatalogueRecord {
  id: string;
  category: ComponentCategory;
  name: string;
  manufacturer?: string;
  model?: string;
  description?: string;
  mass: Quantity;
  dimensions?: {
    length?: Quantity;
    width?: Quantity;
    height?: Quantity;
    diameter?: Quantity;
  };
  engineeringProperties: Record<string, Quantity | string | number | boolean>;
  /** Names of engineering properties that may be overridden experimentally. */
  editableParameters?: string[];
  attachments?: AttachmentInterface[];
  provenance?: DataProvenance[];
  verificationStatus: VerificationStatus;
  recordVersion: string;
  licensing?: LicensingMetadata;
  corrections?: CorrectionRecord[];
  tags?: string[];
}

/** Backwards-compatible name used by the workspace UI. */
export type ComponentRecord = CatalogueRecord;

export interface ComponentAttachment {
  parentInstanceId: string;
  interfaceId: string;
  kind: AttachmentKind;
}

export interface ParameterOverride {
  parameter: string;
  originalValue: Quantity | number | string | boolean;
  overrideValue: Quantity | number | string | boolean;
  unit?: string;
  reason: string;
  createdAt: string;
  author?: string;
}

export interface ComponentInstance {
  instanceId: string;
  componentId: string;
  /** Catalogue record version this instance was created from. */
  catalogueVersion: string;
  name: string;
  category: ComponentCategory;
  mass: Quantity;
  position: Vec3;
  rotation?: Vec3;
  scale?: Vec3;
  attachment?: ComponentAttachment;
  overrides?: ParameterOverride[];
}

export interface AircraftConfiguration {
  schemaVersion: number;
  id: string;
  name: string;
  description: string;
  components: ComponentInstance[];
  totalMass: Quantity;
  centreOfGravity: { x: Quantity; y: Quantity; z: Quantity };
  version: number;
  createdAt: string;
  updatedAt: string;
  notes?: string;
}

export type FlightState =
  | 'idle'
  | 'preflight'
  | 'accelerating'
  | 'takeoff'
  | 'climbing'
  | 'cruising'
  | 'descending'
  | 'stalled'
  | 'failed'
  | 'completed';

export interface TelemetrySample {
  time: Quantity;
  airspeed: Quantity;
  altitude: Quantity;
  verticalVelocity: Quantity;
  angleOfAttack: Quantity;
  pitchAttitude: Quantity;
  lift: Quantity;
  drag: Quantity;
  thrust: Quantity;
  weight: Quantity;
  state: FlightState;
}

export const DIAGNOSTIC_SEVERITIES = ['info', 'warning', 'error', 'critical'] as const;

export type DiagnosticSeverity = (typeof DIAGNOSTIC_SEVERITIES)[number];

export const DIAGNOSTIC_CATEGORIES = [
  'input',
  'configuration',
  'performance',
  'simulation'
] as const;

export type DiagnosticCategory = (typeof DIAGNOSTIC_CATEGORIES)[number];

export const DIAGNOSTIC_SOURCES = [
  'engineering',
  'configuration',
  'simulation',
  'analysis'
] as const;

export type DiagnosticSource = (typeof DIAGNOSTIC_SOURCES)[number];

export interface DiagnosticEvidence {
  parameter: string;
  value: number;
  unit: string;
}

export interface Diagnostic {
  code: string;
  severity: DiagnosticSeverity;
  category: DiagnosticCategory;
  source: DiagnosticSource;
  title: string;
  primaryFinding: string;
  rootCause?: string;
  contributingFactors: string[];
  evidence: DiagnosticEvidence[];
  explanation: string;
  assumptions: string[];
  investigationSuggestions: string[];
}
