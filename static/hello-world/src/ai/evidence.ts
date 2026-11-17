import type { AnalysisReport } from '../engine/diagnosticsEngine.ts';
import type {
  AllowedConcept,
  EvidenceItem,
  EvidenceSubject,
  ExplainDiagnosticsRequest
} from './contracts.ts';

/**
 * Build the gateway request from a deterministic report.
 *
 * The report is read, never written. Evidence is a projection of fields that
 * already exist in the report; nothing is inferred, recalculated, or invented.
 * Sending a finding to an AI service cannot change the finding in the report,
 * and the returned explanations are rendered beside it, not merged into it.
 */

/**
 * The concept allowlist offered to the decision model.
 *
 * These are FLLY's own engineering categories. The model may only choose one of
 * them; it cannot introduce a concept that is not listed here.
 */
export const FLLY_CONCEPTS: AllowedConcept[] = [
  {
    id: 'wing-loading',
    label: 'Wing loading',
    description: 'Mass carried per unit of reference wing area.'
  },
  {
    id: 'thrust-margin',
    label: 'Thrust margin',
    description: 'Available thrust relative to the thrust required in the condition.'
  },
  {
    id: 'lift-margin',
    label: 'Lift margin',
    description: 'Generated lift relative to weight at the analysed condition.'
  },
  {
    id: 'drag-build-up',
    label: 'Drag build-up',
    description: 'Parasite and induced drag terms relative to the expected total.'
  },
  {
    id: 'cg-envelope',
    label: 'Centre-of-gravity envelope',
    description: 'Longitudinal balance relative to the permitted range.'
  },
  {
    id: 'mass-budget',
    label: 'Mass budget',
    description: 'Component mass total relative to the design target.'
  },
  {
    id: 'stability-margin',
    label: 'Static stability margin',
    description: 'Pitch stability relative to the neutral point.'
  },
  {
    id: 'control-authority',
    label: 'Control authority',
    description: 'Available control moment relative to the disturbance.'
  },
  {
    id: 'configuration-completeness',
    label: 'Configuration completeness',
    description: 'Missing or incompatible parts in the assembled airframe.'
  },
  {
    id: 'simulation-condition',
    label: 'Simulation condition',
    description: 'The supplied flight condition relative to the model envelope.'
  }
];

const MAX_DIAGNOSTIC_ITEMS = 12;
const MAX_EVIDENCE_TEXT = 1200;
const MAX_LABEL = 160;

function clip(value: string, limit: number): string {
  if (value.length <= limit) {
    return value;
  }
  return `${value.slice(0, limit - 1)}\u2026`;
}

function evidenceText(report: AnalysisReport, index: number): string {
  const diagnostic = report.diagnostics[index];
  if (!diagnostic) {
    return '';
  }
  const lines = [
    `Severity: ${diagnostic.severity}. Category: ${diagnostic.category}. Source: ${diagnostic.source}.`,
    `Finding: ${diagnostic.primaryFinding}`
  ];
  if (diagnostic.rootCause) {
    lines.push(`Stated root cause: ${diagnostic.rootCause}`);
  }
  if (diagnostic.evidence.length > 0) {
    lines.push(
      `Measured evidence: ${diagnostic.evidence
        .map((item) => `${item.parameter} = ${item.value} ${item.unit}`)
        .join('; ')}`
    );
  }
  return clip(lines.join(' '), MAX_EVIDENCE_TEXT);
}

function subjectOf(report: AnalysisReport): EvidenceSubject {
  const condition = report.condition;
  return {
    configurationId: report.configuration.id,
    configurationName: clip(report.configuration.name, MAX_LABEL),
    engineeringModel: report.models.engineering,
    ...(report.models.flight ? { flightModel: report.models.flight } : {}),
    condition:
      `airspeed ${condition.airspeedMs} m/s, ` +
      `angle of attack ${condition.angleOfAttackDeg} deg, ` +
      `throttle ${Math.round(condition.throttle * 100)}%`
  };
}

/**
 * Project report diagnostics into gateway evidence.
 *
 * Ids are stable within a report (`code#index`) so an explanation can be
 * matched back to the finding it describes. Only the first 12 findings are
 * sent, to keep a request bounded and reviewable.
 */
export function buildExplainRequest(
  report: AnalysisReport,
  concepts: AllowedConcept[] = FLLY_CONCEPTS
): ExplainDiagnosticsRequest {
  const evidence: EvidenceItem[] = report.diagnostics
    .slice(0, MAX_DIAGNOSTIC_ITEMS)
    .map((diagnostic, index) => ({
      id: `${diagnostic.code}#${index + 1}`,
      kind: 'diagnostic',
      label: clip(diagnostic.title, MAX_LABEL),
      text: evidenceText(report, index)
    }));

  return {
    subject: subjectOf(report),
    evidence,
    concepts,
    maxFindings: evidence.length
  };
}

/** True when an explanation id can be matched back to a report finding. */
export function explanationMatchesReport(
  report: AnalysisReport,
  diagnosticId: string
): boolean {
  const [code, index] = diagnosticId.split('#');
  if (!code || !index) {
    return false;
  }
  const position = Number(index) - 1;
  return report.diagnostics.slice(0, MAX_DIAGNOSTIC_ITEMS)[position]?.code === code;
}
