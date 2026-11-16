import type {
  Diagnostic,
  DiagnosticCategory,
  DiagnosticEvidence,
  DiagnosticSeverity,
  DiagnosticSource
} from '../../types/aerospace.ts';
import { diagnosticDefinition } from './registry.ts';

/**
 * Diagnostic construction with contract enforcement.
 *
 * A diagnostic cannot be created without a registered code, at least one
 * numeric evidence value, a finding, and an assumption. This keeps prose-only
 * findings out of the product.
 */

export interface DiagnosticInput {
  code: string;
  severity: DiagnosticSeverity;
  title?: string;
  primaryFinding: string;
  rootCause?: string;
  contributingFactors?: string[];
  evidence: DiagnosticEvidence[];
  explanation: string;
  assumptions?: string[];
  investigationSuggestions: string[];
  category?: DiagnosticCategory;
  source?: DiagnosticSource;
}

const DEFAULT_ASSUMPTION =
  'This finding is produced by the FLLY educational model. It is not an airworthiness determination.';

export function createDiagnostic(input: DiagnosticInput): Diagnostic {
  const definition = diagnosticDefinition(input.code);

  if (!definition) {
    throw new Error(`Unregistered diagnostic code: ${input.code}`);
  }
  if (input.evidence.length === 0) {
    throw new Error(`Diagnostic ${input.code} requires at least one evidence value.`);
  }
  if (input.primaryFinding.trim().length === 0) {
    throw new Error(`Diagnostic ${input.code} requires a primary finding.`);
  }

  const assumptions =
    input.assumptions && input.assumptions.length > 0
      ? [...input.assumptions]
      : [DEFAULT_ASSUMPTION];

  return {
    code: input.code,
    severity: input.severity,
    category: input.category ?? definition.category,
    source: input.source ?? definition.source,
    title: input.title ?? definition.title,
    primaryFinding: input.primaryFinding.trim(),
    ...(input.rootCause ? { rootCause: input.rootCause } : {}),
    contributingFactors: [...(input.contributingFactors ?? [])],
    evidence: input.evidence,
    explanation: input.explanation,
    assumptions,
    investigationSuggestions: [...input.investigationSuggestions]
  };
}
