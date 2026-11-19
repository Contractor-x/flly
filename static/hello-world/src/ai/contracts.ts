/**
 * Wire contract for the FLLY AI gateway, version 1.
 *
 * These types mirror `services/ai-gateway/src/domain/contracts.ts` on purpose:
 * the browser bundle must not import server code, and the gateway is a
 * separately deployed process. Keep the two in step when the contract changes;
 * the version constant is the compatibility check.
 *
 * Nothing here can alter an engineering value. An AI result is decision
 * support attached to a deterministic report, never a replacement for it.
 */

export const AI_CONTRACT_VERSION = 1;
export const AI_MODEL_VERSION = 'flly-ai-1';

export const AI_CAPABILITIES = [
  'explain-diagnostics',
  'rank-investigations',
  'map-concept',
  'structure-comparison'
] as const;

export type AiCapability = (typeof AI_CAPABILITIES)[number];

/** What actually answered a request. */
export type AiRunMode = 'live' | 'mock';

export type AiProvider = 'typesafe-jev' | 'mock';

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
  model: string | null;
  latencyMs: number;
  generatedAt: string;
  authoritativeSource: 'deterministic-engine';
  disclaimer: string;
  warnings: AiWarning[];
}

export interface DiagnosticExplanation {
  diagnosticId: string;
  likelyDriver: string | null;
  driverLabel: string | null;
  confidence: number;
  consistency: number | null;
  reviewRequired: boolean;
  uncertainty: string[];
}

export interface ExplainDiagnosticsResult {
  meta: AiMeta;
  explanations: DiagnosticExplanation[];
  summary: string;
  ungrounded: string[];
}

export interface AllowedConcept {
  id: string;
  label: string;
  description?: string;
}

export interface EvidenceItem {
  id: string;
  kind: 'diagnostic' | 'metric' | 'assumption' | 'record' | 'simulation-event';
  label: string;
  text: string;
}

export interface EvidenceSubject {
  configurationId: string;
  configurationName: string;
  engineeringModel: string;
  flightModel?: string;
  condition?: string;
}

export interface ExplainDiagnosticsRequest {
  subject: EvidenceSubject;
  evidence: EvidenceItem[];
  concepts: AllowedConcept[];
  maxFindings?: number;
}

export interface AiGatewayReadiness {
  mode: 'auto' | 'live' | 'mock';
  live: {
    provider: AiProvider;
    model: string | null;
    live: boolean;
    available: boolean;
    detail: string;
  };
  mock: {
    provider: AiProvider;
    model: string | null;
    live: boolean;
    available: boolean;
    detail: string;
  };
  contractVersion: number;
  modelVersion: string;
  confidenceThreshold: number;
}

export interface AiGatewayStatus {
  status: 'ok';
  mode: 'auto' | 'live' | 'mock';
  capabilities: AiCapability[];
  readiness: AiGatewayReadiness;
}

export interface AiErrorBody {
  code: string;
  message: string;
}

export interface AiEnvelope<T> {
  contractVersion: number;
  gateway: { name: string; version: string };
  data: T;
}

export interface AiErrorEnvelope {
  contractVersion: number;
  gateway: { name: string; version: string };
  error: AiErrorBody;
}

export type AiResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: AiErrorBody };
