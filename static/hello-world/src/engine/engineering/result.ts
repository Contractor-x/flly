import type { Quantity } from '../../types/aerospace.ts';

/**
 * Structured calculation results.
 *
 * An unavailable value is never represented as zero or NaN: it carries a
 * reason so the workspace can explain what is missing. A real zero is a
 * successful result with `value: 0`.
 */

export type IssueSeverity = 'warning' | 'error';

export interface EngineeringIssue {
  code: string;
  severity: IssueSeverity;
  /** The field or instance the issue belongs to, when there is one. */
  field?: string;
  message: string;
}

export type ScalarResult =
  | {
      status: 'available';
      value: number;
      unit: string;
      provenanceId?: string;
    }
  | {
      status: 'unavailable';
      unit: string;
      reason: string;
      provenanceId?: string;
    };

export type AnalysisStatus = 'ok' | 'partial' | 'invalid';

export function available(value: number, unit: string, provenanceId?: string): ScalarResult {
  return { status: 'available', value, unit, provenanceId };
}

export function unavailable(unit: string, reason: string, provenanceId?: string): ScalarResult {
  return { status: 'unavailable', unit, reason, provenanceId };
}

export function isAvailable(
  result: ScalarResult
): result is Extract<ScalarResult, { status: 'available' }> {
  return result.status === 'available';
}

/** Returns the number, or `undefined` when the value is unavailable. Zero is preserved. */
export function scalarValue(result: ScalarResult): number | undefined {
  return result.status === 'available' ? result.value : undefined;
}

/** Converts an available scalar into a display quantity without rounding. */
export function toQuantity(result: ScalarResult): Quantity | undefined {
  return result.status === 'available'
    ? { value: result.value, unit: result.unit }
    : undefined;
}

export function withProvenance(result: ScalarResult, provenanceId: string): ScalarResult {
  return { ...result, provenanceId };
}

export function analysisStatus(issues: readonly EngineeringIssue[]): AnalysisStatus {
  if (issues.some((issue) => issue.severity === 'error')) {
    return 'invalid';
  }

  if (issues.length > 0) {
    return 'partial';
  }

  return 'ok';
}

export function issue(
  code: string,
  severity: IssueSeverity,
  message: string,
  field?: string
): EngineeringIssue {
  return field ? { code, severity, message, field } : { code, severity, message };
}
