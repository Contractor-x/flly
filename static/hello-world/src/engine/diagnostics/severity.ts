import type { Diagnostic, DiagnosticSeverity } from '../../types/aerospace.ts';

/** Deterministic severity ordering: most severe first. */
export const SEVERITY_RANK: Record<DiagnosticSeverity, number> = {
  critical: 0,
  error: 1,
  warning: 2,
  info: 3
};

function compareText(left: string, right: string): number {
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}

export function compareDiagnostics(left: Diagnostic, right: Diagnostic): number {
  const severity = SEVERITY_RANK[left.severity] - SEVERITY_RANK[right.severity];
  if (severity !== 0) {
    return severity;
  }
  const code = compareText(left.code, right.code);
  if (code !== 0) {
    return code;
  }
  return compareText(left.title, right.title);
}

export function sortDiagnostics(diagnostics: readonly Diagnostic[]): Diagnostic[] {
  return [...diagnostics].sort(compareDiagnostics);
}

export interface SeverityCounts {
  critical: number;
  error: number;
  warning: number;
  info: number;
}

export function countBySeverity(diagnostics: readonly Diagnostic[]): SeverityCounts {
  const counts: SeverityCounts = { critical: 0, error: 0, warning: 0, info: 0 };
  diagnostics.forEach((diagnostic) => {
    counts[diagnostic.severity] += 1;
  });
  return counts;
}
