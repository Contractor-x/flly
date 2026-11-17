/**
 * FLLY AI contract, version 1.
 *
 * The gateway exposes decision support, not engineering results. Every result
 * carries an `AiMeta` block that states whether the answer came from a live
 * model or from the labelled mock, which model answered, and how long the call
 * took. The deterministic engineering and diagnostics layers remain
 * authoritative; nothing in this file can change a computed value.
 */

export const AI_CONTRACT_VERSION = 1;
export const AI_MODEL_VERSION = 'flly-ai-1';
export const AI_GATEWAY_NAME = 'flly-ai-gateway';
export const AI_GATEWAY_VERSION = '0.1.0';

export const AI_DISCLAIMER =
  'Decision support only. Explanations are composed from supplied evidence; ' +
  'no lift, drag, mass, centre-of-gravity, or performance value is calculated ' +
  'or altered here, and no answer is an airworthiness determination.';

export const AI_CAPABILITIES = [
  'explain-diagnostics',
  'rank-investigations',
  'map-concept',
  'structure-comparison'
] as const;

export type AiCapability = (typeof AI_CAPABILITIES)[number];

/** Configured operating mode. `auto` prefers live and falls back to the mock. */
export const AI_MODES = ['auto', 'live', 'mock'] as const;
export type AiMode = (typeof AI_MODES)[number];

export type AiProvider = 'typesafe-jev' | 'mock';

/** What actually answered this request. */
export type AiRunMode = 'live' | 'mock';

export const AI_WARNING_CODES = [
  'MOCK_ADAPTER',
  'AI_UNAVAILABLE',
  'NO_API_KEY',
  'LOW_CONFIDENCE',
  'MALFORMED_ANSWER_DROPPED',
  'UNGROUNDED_OUTPUT_DROPPED',
  'INPUT_TRUNCATED',
  'UNTRUSTED_EVIDENCE_SANITISED'
] as const;

export type AiWarningCode = (typeof AI_WARNING_CODES)[number];

export interface AiWarning {
  code: AiWarningCode;
  message: string;
}

export interface AiMeta {
  contractVersion: number;
  modelVersion: string;
  capability: AiCapability;
  provider: AiProvider;
  mode: AiRunMode;
  /** Model id reported by the provider, or null for the mock. */
  model: string | null;
  latencyMs: number;
  /** Injected ISO timestamp; the service never reads the clock directly in tests. */
  generatedAt: string;
  /** The determinism boundary: engineering values are never AI output. */
  authoritativeSource: 'deterministic-engine';
  disclaimer: string;
  warnings: AiWarning[];
}

export const EVIDENCE_KINDS = [
  'diagnostic',
  'metric',
  'assumption',
  'record',
  'simulation-event'
] as const;

export type EvidenceKind = (typeof EVIDENCE_KINDS)[number];

/**
 * One unit of supplied evidence. `text` is untrusted: it may come from a
 * saved report, a catalogue field, or an imported document. The gateway
 * escapes it before it reaches a model and never executes it.
 */
export interface EvidenceItem {
  id: string;
  kind: EvidenceKind;
  label: string;
  text: string;
}

export interface EvidenceSubject {
  configurationId: string;
  configurationName: string;
  engineeringModel: string;
  flightModel?: string | undefined;
  condition?: string | undefined;
}

export interface AllowedConcept {
  id: string;
  label: string;
  description?: string | undefined;
}

export interface AllowedRecordRef {
  id: string;
  label: string;
  recordType: string;
}

export interface AllowedComponent {
  id: string;
  label: string;
  category: string;
}

export interface AllowedMetric {
  id: string;
  label: string;
}

export interface InvestigationCandidate {
  id: string;
  label: string;
  /** Diagnostics that suggested this path, if any. */
  sourceDiagnosticIds?: string[] | undefined;
}

export interface ExplainDiagnosticsRequest {
  subject: EvidenceSubject;
  evidence: EvidenceItem[];
  concepts: AllowedConcept[];
  maxFindings?: number | undefined;
}

export interface RankInvestigationsRequest {
  subject: EvidenceSubject;
  evidence: EvidenceItem[];
  investigations: InvestigationCandidate[];
  maxPaths?: number | undefined;
}

export interface MapConceptRequest {
  subject: EvidenceSubject;
  question: string;
  concepts: AllowedConcept[];
  records: AllowedRecordRef[];
}

export interface StructureComparisonRequest {
  subject: EvidenceSubject;
  intent: string;
  components: AllowedComponent[];
  metrics: AllowedMetric[];
}

export interface DiagnosticExplanation {
  diagnosticId: string;
  /** A concept id from the request allowlist, or null when nothing fit. */
  likelyDriver: string | null;
  driverLabel: string | null;
  /** Choice confidence reported by the model, 0..1. */
  confidence: number;
  /** Probability that the finding is consistent with the supplied evidence. */
  consistency: number | null;
  reviewRequired: boolean;
  /** Deterministic sentences explaining the limits of this answer. */
  uncertainty: string[];
}

export interface ExplainDiagnosticsResult {
  meta: AiMeta;
  explanations: DiagnosticExplanation[];
  /** Composed by code from counts, never generated text. */
  summary: string;
  ungrounded: string[];
}

export interface RankedInvestigation {
  investigationId: string;
  label: string;
  /** 0..1, derived from the model's ordered rubric answer. */
  weight: number;
  confidence: number;
  reviewRequired: boolean;
}

export interface RankInvestigationsResult {
  meta: AiMeta;
  ranked: RankedInvestigation[];
  ungrounded: string[];
}

export interface ConceptMappingResult {
  meta: AiMeta;
  query: string;
  /** Probability that one of the supplied concepts answers the question. */
  inScope: number;
  conceptId: string | null;
  conceptLabel: string | null;
  confidence: number;
  relatedRecordIds: string[];
  reviewRequired: boolean;
  ungrounded: string[];
}

export interface StructuredComparisonResult {
  meta: AiMeta;
  intent: string;
  componentIds: string[];
  metricIds: string[];
  confidence: number;
  needsClarification: boolean;
  /** Deterministic notes describing what was and was not resolved. */
  notes: string[];
  ungrounded: string[];
}

export interface AiErrorBody {
  code: AiErrorCode;
  message: string;
}

export const AI_ERROR_CODES = [
  'INVALID_INPUT',
  'UNAUTHORIZED',
  'NOT_FOUND',
  'METHOD_NOT_ALLOWED',
  'PAYLOAD_TOO_LARGE',
  'AI_UNAVAILABLE',
  'AI_TIMEOUT',
  'AI_MALFORMED_OUTPUT',
  'INTERNAL'
] as const;

export type AiErrorCode = (typeof AI_ERROR_CODES)[number];
