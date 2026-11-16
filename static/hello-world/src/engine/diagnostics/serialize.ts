import {
  DIAGNOSTIC_CATEGORIES,
  DIAGNOSTIC_SEVERITIES,
  DIAGNOSTIC_SOURCES
} from '../../types/aerospace.ts';
import { ANALYSIS_REPORT_SCHEMA_VERSION, type AnalysisReport } from './report.ts';

/**
 * Report serialisation.
 *
 * Reports are versioned JSON. Reading validates the schema version and the
 * diagnostic contract before returning a typed report, so a truncated or
 * hand-edited file cannot silently become evidence.
 */

export type ParseReportResult =
  | { ok: true; report: AnalysisReport }
  | { ok: false; errors: string[] };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

function isOneOf(value: unknown, allowed: readonly string[]): boolean {
  return typeof value === 'string' && allowed.includes(value);
}

function validateDiagnostic(value: unknown, index: number, errors: string[]): void {
  const prefix = `diagnostics[${index}]`;

  if (!isRecord(value)) {
    errors.push(`${prefix} must be an object.`);
    return;
  }
  if (!isNonEmptyString(value.code)) {
    errors.push(`${prefix}.code must be a non-empty string.`);
  }
  if (!isOneOf(value.severity, DIAGNOSTIC_SEVERITIES)) {
    errors.push(`${prefix}.severity is not a recognised severity.`);
  }
  if (!isOneOf(value.category, DIAGNOSTIC_CATEGORIES)) {
    errors.push(`${prefix}.category is not a recognised category.`);
  }
  if (!isOneOf(value.source, DIAGNOSTIC_SOURCES)) {
    errors.push(`${prefix}.source is not a recognised source.`);
  }
  if (!isNonEmptyString(value.title)) {
    errors.push(`${prefix}.title must be a non-empty string.`);
  }
  if (!isNonEmptyString(value.primaryFinding)) {
    errors.push(`${prefix}.primaryFinding must be a non-empty string.`);
  }
  if (!isNonEmptyString(value.explanation)) {
    errors.push(`${prefix}.explanation must be a non-empty string.`);
  }
  if (!isStringArray(value.assumptions) || value.assumptions.length === 0) {
    errors.push(`${prefix}.assumptions must be a non-empty string array.`);
  }
  if (
    !isStringArray(value.investigationSuggestions) ||
    value.investigationSuggestions.length === 0
  ) {
    errors.push(`${prefix}.investigationSuggestions must be a non-empty string array.`);
  }

  if (!Array.isArray(value.evidence) || value.evidence.length === 0) {
    errors.push(`${prefix}.evidence must contain at least one value.`);
  } else {
    value.evidence.forEach((entry, evidenceIndex) => {
      const evidencePrefix = `${prefix}.evidence[${evidenceIndex}]`;
      if (!isRecord(entry)) {
        errors.push(`${evidencePrefix} must be an object.`);
        return;
      }
      if (!isNonEmptyString(entry.parameter)) {
        errors.push(`${evidencePrefix}.parameter must be a non-empty string.`);
      }
      if (!isFiniteNumber(entry.value)) {
        errors.push(`${evidencePrefix}.value must be a finite number.`);
      }
      if (!isNonEmptyString(entry.unit)) {
        errors.push(`${evidencePrefix}.unit must be a non-empty string.`);
      }
    });
  }
}

export function serializeAnalysisReport(report: AnalysisReport): string {
  return JSON.stringify(report, null, 2);
}

export function parseAnalysisReport(text: string): ParseReportResult {
  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['Report is not valid JSON.'] };
  }

  if (!isRecord(parsed)) {
    return { ok: false, errors: ['Report root must be an object.'] };
  }

  const errors: string[] = [];

  if (parsed.schemaVersion !== ANALYSIS_REPORT_SCHEMA_VERSION) {
    errors.push(
      `Unsupported report schema version: expected ${ANALYSIS_REPORT_SCHEMA_VERSION}, received ${String(
        parsed.schemaVersion
      )}.`
    );
  }
  if (parsed.kind !== 'analysis-report') {
    errors.push('Report kind must be "analysis-report".');
  }
  if (!isNonEmptyString(parsed.modelVersion)) {
    errors.push('Report modelVersion must be a non-empty string.');
  }

  if (!isRecord(parsed.configuration)) {
    errors.push('Report configuration must be an object.');
  } else {
    if (!isNonEmptyString(parsed.configuration.id)) {
      errors.push('Report configuration.id must be a non-empty string.');
    }
    if (!isNonEmptyString(parsed.configuration.name)) {
      errors.push('Report configuration.name must be a non-empty string.');
    }
    if (!isFiniteNumber(parsed.configuration.revision)) {
      errors.push('Report configuration.revision must be a finite number.');
    }
  }

  if (!isRecord(parsed.models)) {
    errors.push('Report models must be an object.');
  } else if (!isNonEmptyString(parsed.models.engineering)) {
    errors.push('Report models.engineering must be a non-empty string.');
  }

  if (!isRecord(parsed.condition)) {
    errors.push('Report condition must be an object.');
  } else {
    (
      [
        ['airspeedMs', parsed.condition.airspeedMs],
        ['altitudeM', parsed.condition.altitudeM],
        ['angleOfAttackDeg', parsed.condition.angleOfAttackDeg],
        ['throttle', parsed.condition.throttle]
      ] as const
    ).forEach(([field, value]) => {
      if (!isFiniteNumber(value)) {
        errors.push(`Report condition.${field} must be a finite number.`);
      }
    });
  }

  if (!Array.isArray(parsed.diagnostics)) {
    errors.push('Report diagnostics must be an array.');
  } else {
    parsed.diagnostics.forEach((diagnostic, index) =>
      validateDiagnostic(diagnostic, index, errors)
    );
  }

  if (!isStringArray(parsed.limitations) || parsed.limitations.length === 0) {
    errors.push('Report limitations must be a non-empty string array.');
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, report: parsed as unknown as AnalysisReport };
}
