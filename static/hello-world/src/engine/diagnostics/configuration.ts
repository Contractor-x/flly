import type { AircraftConfiguration, Diagnostic } from '../../types/aerospace.ts';
import type {
  CompatibilityIssue,
  CompatibilityReport
} from '../../domain/compatibility.ts';
import { createDiagnostic } from './create.ts';

/**
 * Assembly diagnostics.
 *
 * Compatibility checks already know what is wrong with an attachment or a
 * catalogue reference. This adapter turns the error and warning findings into
 * the same evidence-bearing diagnostic contract used by engineering and
 * simulation, without re-implementing the validation rules.
 */

const SUGGESTIONS: Record<string, string> = {
  'missing-catalogue-record': 'Restore the missing catalogue record or remove the part.',
  'catalogue-version-drift': 'Re-check the component values against the current record.',
  'unsupported-override': 'Remove the override or publish it as editable on the record.',
  'override-unit-mismatch': 'Convert the override value to the catalogue unit.',
  'ineffective-override': 'Remove the override that matches the catalogue value.',
  'fuselage-attached': 'Detach the fuselage or choose a different structural root.',
  'unattached-component': 'Attach the part to a parent interface.',
  'orphan-attachment': 'Reattach the part or remove it from the configuration.',
  'missing-attachment-interface': 'Re-import the parent record or choose another interface.',
  'attachment-kind-mismatch': 'Choose an attachment interface that accepts this part.',
  'shared-attachment': 'Detach one of the parts sharing the interface.',
  'multiple-fuselages': 'Remove the extra fuselage.',
  'no-fuselage': 'Install a fuselage as the structural root.',
  'missing-lifting-surface': 'Install a wing before running flight calculations.'
};

function suggestionFor(issue: CompatibilityIssue): string {
  return SUGGESTIONS[issue.code] ?? 'Review the affected part and its attachment interfaces.';
}

function toDiagnostic(
  issue: CompatibilityIssue,
  configuration: AircraftConfiguration,
  report: CompatibilityReport
): Diagnostic {
  return createDiagnostic({
    code: 'DIAG-CONFIG-01',
    severity: issue.severity === 'error' ? 'error' : 'warning',
    title: issue.title,
    primaryFinding: issue.detail,
    rootCause: `${issue.title}: ${issue.detail}`,
    contributingFactors: [
      `Compatibility rule: ${issue.code}.`,
      issue.instanceId
        ? `Affected instance: ${issue.instanceId}.`
        : 'The finding applies to the configuration as a whole.',
      `Configuration has ${configuration.components.length} components.`
    ],
    evidence: [
      {
        parameter: 'Affected instances',
        value: issue.instanceId ? 1 : 0,
        unit: '1'
      },
      {
        parameter: 'Configuration components',
        value: configuration.components.length,
        unit: '1'
      },
      { parameter: 'Configuration errors', value: report.errors, unit: '1' },
      { parameter: 'Configuration warnings', value: report.warnings, unit: '1' }
    ],
    explanation:
      'This is a deterministic assembly validation finding. It describes attachment structure or catalogue consistency and does not by itself change a force calculation.',
    assumptions: [
      'Compatibility rules inspect attachment interfaces, catalogue versions, and override units.',
      'The check does not evaluate structural strength, aeroelasticity, or airworthiness.'
    ],
    investigationSuggestions: [suggestionFor(issue)]
  });
}

export function buildConfigurationDiagnostics(
  configuration: AircraftConfiguration,
  report: CompatibilityReport | undefined
): Diagnostic[] {
  if (!report) {
    return [];
  }

  return report.issues
    .filter((issue) => issue.severity === 'error' || issue.severity === 'warning')
    .map((issue) => toDiagnostic(issue, configuration, report));
}
