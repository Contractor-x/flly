import type { ZodIssue } from 'zod';
import { componentRecordSchema, type ComponentRecordInput } from './schemas.js';
import type { ComponentRecord } from '../domain/types.js';
import { convertTo } from '../domain/units.js';
import {
  VERIFICATION_RANK,
  VERIFICATION_DISCLAIMER,
  isVerifiedStatus,
  strongestVerification
} from '../domain/provenance.js';

export interface ValidationIssue {
  severity: 'error' | 'warning';
  code: string;
  path: string;
  message: string;
}

export interface ValidationCheck {
  id: 'schema' | 'units' | 'domains' | 'provenance' | 'verification';
  status: 'pass' | 'warning' | 'fail';
  message: string;
}

export interface ComponentValidationResult {
  schemaVersion: number;
  valid: boolean;
  schemaValid: boolean;
  recordId: string;
  checks: ValidationCheck[];
  issues: ValidationIssue[];
  disclaimer: string;
}

function zodPath(issue: ZodIssue): string {
  return issue.path.length > 0 ? issue.path.join('.') : '(root)';
}

function checkDomains(component: ComponentRecordInput): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  const mass = convertTo(component.mass.value, component.mass.unit, 'mass');
  if (!mass.ok) {
    issues.push({
      severity: 'error',
      code: 'DOMAIN_MASS',
      path: 'mass',
      message: mass.message
    });
  } else if (mass.value <= 0 || mass.value > 1_000_000) {
    issues.push({
      severity: 'error',
      code: 'DOMAIN_MASS',
      path: 'mass',
      message: 'Mass must be greater than zero and no more than 1,000,000 kg.'
    });
  }

  for (const [key, measurement] of Object.entries(component.dimensions)) {
    const converted = convertTo(measurement.value, measurement.unit, 'length');
    if (!converted.ok) {
      issues.push({
        severity: 'error',
        code: 'DOMAIN_DIMENSION',
        path: `dimensions.${key}`,
        message: converted.message
      });
    } else if (converted.value <= 0 || converted.value > 1000) {
      issues.push({
        severity: 'error',
        code: 'DOMAIN_DIMENSION',
        path: `dimensions.${key}`,
        message: 'A dimension must be greater than zero and no more than 1,000 m.'
      });
    }
  }

  for (const specification of component.specifications) {
    const converted = convertTo(
      specification.value,
      specification.unit,
      specification.kind
    );
    if (!converted.ok) {
      issues.push({
        severity: 'error',
        code: 'DOMAIN_SPECIFICATION',
        path: `specifications.${specification.key}`,
        message: converted.message
      });
      continue;
    }

    const value = converted.value;
    const key = specification.key.toLowerCase();

    if (specification.kind === 'count') {
      if (!Number.isInteger(value) || value < 0 || value > 100_000) {
        issues.push({
          severity: 'error',
          code: 'DOMAIN_COUNT',
          path: `specifications.${specification.key}`,
          message: 'Count values must be non-negative integers.'
        });
      }
      continue;
    }

    if (specification.kind === 'ratio') {
      if (key.includes('aspectratio')) {
        if (value <= 0 || value > 50) {
          issues.push({
            severity: 'error',
            code: 'DOMAIN_ASPECT_RATIO',
            path: `specifications.${specification.key}`,
            message: 'Aspect ratio must be greater than zero and no more than 50.'
          });
        }
      } else if (key.includes('bypassratio')) {
        if (value < 0 || value > 20) {
          issues.push({
            severity: 'error',
            code: 'DOMAIN_BYPASS_RATIO',
            path: `specifications.${specification.key}`,
            message: 'Bypass ratio must be between 0 and 20.'
          });
        }
      } else if (key.includes('pressureratio')) {
        if (value <= 0 || value > 80) {
          issues.push({
            severity: 'error',
            code: 'DOMAIN_PRESSURE_RATIO',
            path: `specifications.${specification.key}`,
            message: 'Pressure ratio must be greater than zero and no more than 80.'
          });
        }
      } else if (
        key.includes('efficiency') ||
        key.includes('fraction') ||
        key.includes('authority')
      ) {
        if (value < 0 || value > 1) {
          issues.push({
            severity: 'error',
            code: 'DOMAIN_RATIO',
            path: `specifications.${specification.key}`,
            message: 'Efficiencies, fractions, and authority values must be between 0 and 1.'
          });
        }
      } else if (key.includes('coefficient')) {
        // Aerodynamic coefficients are not probabilities: a lift coefficient
        // above 1 is normal. The bound is a domain sanity check, not a model.
        if (value < 0 || value > 20) {
          issues.push({
            severity: 'error',
            code: 'DOMAIN_COEFFICIENT',
            path: `specifications.${specification.key}`,
            message: 'Aerodynamic coefficients must be between 0 and 20.'
          });
        }
      } else if (value < 0 || value > 100) {
        issues.push({
          severity: 'error',
          code: 'DOMAIN_RATIO',
          path: `specifications.${specification.key}`,
          message: 'Ratio must be between 0 and 100.'
        });
      }
      continue;
    }

    if (value < 0) {
      issues.push({
        severity: 'error',
        code: 'DOMAIN_NEGATIVE',
        path: `specifications.${specification.key}`,
        message: `${specification.label} cannot be negative.`
      });
    }

    if (specification.kind === 'specific-fuel-consumption' && value <= 0) {
      issues.push({
        severity: 'error',
        code: 'DOMAIN_SFC',
        path: `specifications.${specification.key}`,
        message: 'Specific fuel consumption must be greater than zero.'
      });
    }
  }

  return issues;
}

function checkProvenance(component: ComponentRecordInput): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (component.provenance.length === 0) {
    issues.push({
      severity: 'error',
      code: 'PROVENANCE_MISSING',
      path: 'provenance',
      message: 'At least one provenance entry is required.'
    });
    return issues;
  }

  const strongest = strongestVerification(
    component.provenance.map((entry) => entry.verificationStatus)
  );

  if (
    VERIFICATION_RANK[component.verificationStatus] <
    VERIFICATION_RANK[strongest]
  ) {
    issues.push({
      severity: 'error',
      code: 'VERIFICATION_MISMATCH',
      path: 'verificationStatus',
      message: `Record claims "${component.verificationStatus}" but its provenance only supports "${strongest}". A record cannot be stronger than its sources.`
    });
  }

  if (isVerifiedStatus(component.verificationStatus)) {
    const supported = component.provenance.some(
      (entry) => Boolean(entry.url) && Boolean(entry.organization)
    );
    if (!supported) {
      issues.push({
        severity: 'error',
        code: 'PROVENANCE_VERIFICATION_UNSUPPORTED',
        path: 'provenance',
        message:
          'Manufacturer-published or independently-verified status requires a provenance entry with an organization and URL.'
      });
    }
  }

  if (
    component.provenance.some(
      (entry) => entry.extractionMethod === 'machine-extracted'
    ) &&
    isVerifiedStatus(component.verificationStatus)
  ) {
    issues.push({
      severity: 'warning',
      code: 'MACHINE_EXTRACTION_NOT_VERIFICATION',
      path: 'provenance',
      message:
        'Machine extraction does not make a record verified. Confirm a human review before relying on the verification status.'
    });
  }

  for (const correction of component.corrections) {
    if (
      correction.previousValue === undefined &&
      correction.newValue === undefined
    ) {
      issues.push({
        severity: 'warning',
        code: 'CORRECTION_INCOMPLETE',
        path: 'corrections',
        message: 'Correction entries should record the previous and new values.'
      });
    }
  }

  return issues;
}

function groupCheck(
  id: ValidationCheck['id'],
  codes: readonly string[],
  issues: ValidationIssue[],
  passMessage: string
): ValidationCheck {
  const entries = issues.filter((issue) => codes.includes(issue.code));
  if (entries.some((entry) => entry.severity === 'error')) {
    return {
      id,
      status: 'fail',
      message: entries.find((entry) => entry.severity === 'error')?.message ?? 'Failed.'
    };
  }
  if (entries.length > 0) {
    return {
      id,
      status: 'warning',
      message: entries[0]?.message ?? 'Warning.'
    };
  }
  return { id, status: 'pass', message: passMessage };
}

function checkChecks(
  schemaValid: boolean,
  issues: ValidationIssue[]
): ValidationCheck[] {
  return [
    {
      id: 'schema',
      status: schemaValid ? 'pass' : 'fail',
      message: schemaValid
        ? 'Schema structure is valid.'
        : 'Schema structure is invalid.'
    },
    groupCheck(
      'units',
      ['UNIT_INVALID'],
      issues,
      'All units are known and dimensionally consistent.'
    ),
    groupCheck(
      'domains',
      [
        'DOMAIN_MASS',
        'DOMAIN_DIMENSION',
        'DOMAIN_SPECIFICATION',
        'DOMAIN_COUNT',
        'DOMAIN_ASPECT_RATIO',
        'DOMAIN_BYPASS_RATIO',
        'DOMAIN_PRESSURE_RATIO',
        'DOMAIN_RATIO',
        'DOMAIN_COEFFICIENT',
        'DOMAIN_NEGATIVE',
        'DOMAIN_SFC'
      ],
      issues,
      'Physical values are inside the documented domains.'
    ),
    groupCheck(
      'provenance',
      [
        'PROVENANCE_MISSING',
        'PROVENANCE_VERIFICATION_UNSUPPORTED',
        'CORRECTION_INCOMPLETE'
      ],
      issues,
      'Provenance is present and corrections are recorded.'
    ),
    groupCheck(
      'verification',
      ['VERIFICATION_MISMATCH', 'MACHINE_EXTRACTION_NOT_VERIFICATION'],
      issues,
      'Verification status is consistent with its sources.'
    )
  ];
}

export function validateComponentRecord(input: unknown): ComponentValidationResult {
  const parsed = componentRecordSchema.safeParse(input);

  if (!parsed.success) {
    const issues: ValidationIssue[] = parsed.error.issues.map((issue) => ({
      severity: 'error',
      code: 'SCHEMA_INVALID',
      path: zodPath(issue),
      message: issue.message
    }));

    return {
      schemaVersion: 1,
      valid: false,
      schemaValid: false,
      recordId:
        typeof input === 'object' &&
        input !== null &&
        'id' in input &&
        typeof (input as { id?: unknown }).id === 'string'
          ? (input as { id: string }).id
          : 'unknown',
      checks: checkChecks(false, issues),
      issues,
      disclaimer: VERIFICATION_DISCLAIMER
    };
  }

  const component = parsed.data;
  const unitIssues: ValidationIssue[] = [];

  const checkUnit = (
    path: string,
    measurement: { value: number; unit: string },
    kind: Parameters<typeof convertTo>[2]
  ) => {
    const converted = convertTo(measurement.value, measurement.unit, kind);
    if (!converted.ok) {
      unitIssues.push({
        severity: 'error',
        code: 'UNIT_INVALID',
        path,
        message: converted.message
      });
    }
  };

  checkUnit('mass', component.mass, 'mass');
  for (const [key, measurement] of Object.entries(component.dimensions)) {
    checkUnit(`dimensions.${key}`, measurement, 'length');
  }
  for (const specification of component.specifications) {
    checkUnit(
      `specifications.${specification.key}`,
      specification,
      specification.kind
    );
  }

  const semanticIssues = [
    ...unitIssues,
    ...checkDomains(component),
    ...checkProvenance(component)
  ];

  const hasError = semanticIssues.some((issue) => issue.severity === 'error');

  return {
    schemaVersion: 1,
    valid: !hasError,
    schemaValid: true,
    recordId: component.id,
    checks: checkChecks(true, semanticIssues),
    issues: semanticIssues,
    disclaimer: VERIFICATION_DISCLAIMER
  };
}

export function validateStoredComponent(
  component: ComponentRecord
): ComponentValidationResult {
  return validateComponentRecord(component);
}
