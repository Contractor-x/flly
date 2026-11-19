import type {
  AllowedConcept,
  EvidenceItem,
  EvidenceSubject,
  ExplainDiagnosticsRequest,
  MapConceptRequest,
  RankInvestigationsRequest,
  StructureComparisonRequest
} from '../src/domain/contracts.js';

export const SUBJECT: EvidenceSubject = {
  configurationId: 'cfg-1',
  configurationName: 'Baseline trainer',
  engineeringModel: 'flly-engineering-1'
};

export const CONCEPTS: AllowedConcept[] = [
  {
    id: 'concept-wing-loading',
    label: 'Wing loading',
    description: 'Mass carried per unit wing area.'
  },
  {
    id: 'concept-thrust-margin',
    label: 'Thrust margin',
    description: 'Available thrust relative to required thrust.'
  },
  {
    id: 'concept-cg-envelope',
    label: 'Centre-of-gravity envelope',
    description: 'Longitudinal balance relative to the permitted range.'
  }
];

export const DIAGNOSTIC_EVIDENCE: EvidenceItem[] = [
  {
    id: 'diag-stall-margin',
    kind: 'diagnostic',
    label: 'Low stall margin',
    text: 'Wing loading is high relative to the reference and the stall margin is thin.'
  },
  {
    id: 'diag-climb-rate',
    kind: 'diagnostic',
    label: 'Climb rate shortfall',
    text: 'Climb rate is below the target at the supplied condition.'
  },
  {
    id: 'diag-balance',
    kind: 'diagnostic',
    label: 'Balance near aft limit',
    text: 'Centre of gravity sits close to the aft limit.'
  }
];

export function explainRequest(
  overrides: Partial<ExplainDiagnosticsRequest> = {}
): ExplainDiagnosticsRequest {
  return {
    subject: SUBJECT,
    evidence: DIAGNOSTIC_EVIDENCE,
    concepts: CONCEPTS,
    ...overrides
  };
}

export function rankRequest(
  overrides: Partial<RankInvestigationsRequest> = {}
): RankInvestigationsRequest {
  return {
    subject: SUBJECT,
    evidence: DIAGNOSTIC_EVIDENCE,
    investigations: [
      { id: 'inv-wing-area', label: 'Re-check wing area and loading' },
      { id: 'inv-thrust', label: 'Re-check installed thrust' },
      { id: 'inv-cg', label: 'Re-check mass distribution' }
    ],
    ...overrides
  };
}

export function mapRequest(
  overrides: Partial<MapConceptRequest> = {}
): MapConceptRequest {
  return {
    subject: SUBJECT,
    question: 'Why does the aircraft need a longer runway at high altitude?',
    concepts: CONCEPTS,
    records: [
      { id: 'rec-wings', label: 'Wing planform', recordType: 'component' },
      { id: 'rec-engine', label: 'Engine', recordType: 'component' }
    ],
    ...overrides
  };
}

export function comparisonRequest(
  overrides: Partial<StructureComparisonRequest> = {}
): StructureComparisonRequest {
  return {
    subject: SUBJECT,
    intent: 'Compare the wing and tail areas against the reference aircraft',
    components: [
      { id: 'comp-wing', label: 'Wing', category: 'lifting-surface' },
      { id: 'comp-tail', label: 'Tail', category: 'lifting-surface' }
    ],
    metrics: [
      { id: 'metric-area', label: 'Reference area' },
      { id: 'metric-loading', label: 'Wing loading' }
    ],
    ...overrides
  };
}
