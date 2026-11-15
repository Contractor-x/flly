import type {
  AircraftConfiguration,
  AttachmentKind,
  CatalogueRecord,
  ComponentInstance
} from '../types/aerospace.ts';
import { interfaceKey } from './attachments.ts';
import { findOverrideSpec, overrideValueEquals } from './overrides.ts';
import { isQuantity, unitsMatch } from './units.ts';

/**
 * Compatibility checks.
 *
 * Every issue carries a human explanation rather than only an error code, so
 * the workspace can tell an engineer what is wrong and why it matters. Checks
 * are pure: they read a configuration and a catalogue and return a report.
 */

export type CompatibilitySeverity = 'info' | 'warning' | 'error';

export interface CompatibilityIssue {
  id: string;
  code: string;
  severity: CompatibilitySeverity;
  title: string;
  detail: string;
  instanceId?: string;
  componentId?: string;
}

export interface CompatibilityReport {
  issues: CompatibilityIssue[];
  errors: number;
  warnings: number;
  infos: number;
  isCompatible: boolean;
  forInstance: (instanceId: string) => CompatibilityIssue[];
}

function push(
  issues: CompatibilityIssue[],
  issue: Omit<CompatibilityIssue, 'id'> & { id?: string }
): void {
  issues.push({
    ...issue,
    id: issue.id ?? `${issue.code}:${issue.instanceId ?? 'configuration'}`
  });
}

function interfaceFor(record: CatalogueRecord | undefined, interfaceId: string) {
  return record?.attachments?.find((entry) => entry.id === interfaceId);
}

function canAccept(kind: AttachmentKind, accepted: readonly AttachmentKind[]): boolean {
  return accepted.includes(kind);
}

export function checkCompatibility(
  configuration: AircraftConfiguration,
  catalogue: readonly CatalogueRecord[]
): CompatibilityReport {
  const issues: CompatibilityIssue[] = [];
  const records = new Map(catalogue.map((record) => [record.id, record]));
  const instances = configuration.components;
  const byId = new Map(instances.map((instance) => [instance.instanceId, instance]));

  // Attachment occupancy: one interface may only carry one child.
  const occupancy = new Map<string, ComponentInstance[]>();
  instances.forEach((instance) => {
    if (instance.attachment) {
      const key = interfaceKey(instance.attachment.parentInstanceId, instance.attachment.interfaceId);
      occupancy.set(key, [...(occupancy.get(key) ?? []), instance]);
    }
  });

  instances.forEach((instance) => {
    const record = records.get(instance.componentId);

    if (!record) {
      push(issues, {
        code: 'missing-catalogue-record',
        severity: 'error',
        title: 'Catalogue record missing',
        detail: `${instance.name} references catalogue record "${instance.componentId}", which is not in the loaded catalogue. The configuration cannot be validated until the record is restored.`,
        instanceId: instance.instanceId,
        componentId: instance.componentId
      });
    } else {
      if (instance.catalogueVersion !== record.recordVersion) {
        push(issues, {
          code: 'catalogue-version-drift',
          severity: 'warning',
          title: 'Catalogue record has moved on',
          detail: `${instance.name} was installed from record version ${instance.catalogueVersion}, but the catalogue now publishes ${record.recordVersion}. Re-check the values before running engineering calculations.`,
          instanceId: instance.instanceId,
          componentId: instance.componentId
        });
      }

      (instance.overrides ?? []).forEach((override) => {
        const spec = findOverrideSpec(record, override.parameter);
        if (!spec) {
          push(issues, {
            code: 'unsupported-override',
            severity: 'error',
            title: 'Unsupported experimental override',
            detail: `${instance.name} overrides "${override.parameter}", which the catalogue record does not mark as editable. Remove the override or update the record.`,
            instanceId: instance.instanceId,
            componentId: instance.componentId
          });
          return;
        }

        if (isQuantity(override.overrideValue) && spec.unit) {
          if (!unitsMatch(override.overrideValue.unit, spec.unit)) {
            push(issues, {
              code: 'override-unit-mismatch',
              severity: 'error',
              title: 'Override unit does not match',
              detail: `${instance.name} overrides "${override.parameter}" in ${override.overrideValue.unit}, but the catalogue records ${spec.unit}. Convert the value before applying it.`,
              instanceId: instance.instanceId,
              componentId: instance.componentId
            });
          }
        }

        if (overrideValueEquals(override.originalValue, override.overrideValue)) {
          push(issues, {
            code: 'ineffective-override',
            severity: 'info',
            title: 'Override matches the catalogue value',
            detail: `${instance.name} carries an override for "${override.parameter}" that is identical to the catalogue value, so it has no effect.`,
            instanceId: instance.instanceId,
            componentId: instance.componentId
          });
        }
      });
    }

    if (instance.category === 'fuselage') {
      if (instance.attachment) {
        push(issues, {
          code: 'fuselage-attached',
          severity: 'warning',
          title: 'Fuselage carries an attachment',
          detail: `${instance.name} is a fuselage but records an attachment to ${instance.attachment.parentInstanceId}. Fuselages are normally the root of an assembly.`,
          instanceId: instance.instanceId,
          componentId: instance.componentId
        });
      }
      return;
    }

    if (!instance.attachment) {
      push(issues, {
        code: 'unattached-component',
        severity: 'info',
        title: 'Part is not attached',
        detail: `${instance.name} has no attachment interface, so it sits at a default position. Its location will not follow a parent part.`,
        instanceId: instance.instanceId,
        componentId: instance.componentId
      });
      return;
    }

    const parent =
      byId.get(instance.attachment.parentInstanceId) ??
      instances.find((entry) => entry.instanceId === instance.attachment?.parentInstanceId);

    if (!parent) {
      push(issues, {
        code: 'orphan-attachment',
        severity: 'error',
        title: 'Attachment parent is missing',
        detail: `${instance.name} is attached to ${instance.attachment.parentInstanceId}, which is not part of this configuration. Reattach the part or remove it.`,
        instanceId: instance.instanceId,
        componentId: instance.componentId
      });
      return;
    }

    const parentRecord = records.get(parent.componentId);
    if (!parentRecord) {
      return;
    }

    const attachment = interfaceFor(parentRecord, instance.attachment.interfaceId);
    if (!attachment) {
      push(issues, {
        code: 'missing-attachment-interface',
        severity: 'error',
        title: 'Attachment interface not found',
        detail: `${parentRecord.name} does not expose interface "${instance.attachment.interfaceId}", which ${instance.name} depends on. The catalogue record may have changed.`,
        instanceId: instance.instanceId,
        componentId: instance.componentId
      });
      return;
    }

    if (attachment.kind !== instance.attachment.kind && !canAccept(instance.attachment.kind, attachment.accepts)) {
      push(issues, {
        code: 'attachment-kind-mismatch',
        severity: 'warning',
        title: 'Attachment types do not match',
        detail: `${instance.name} expects a ${instance.attachment.kind.replace(/-/g, ' ')} attachment, but ${parentRecord.name} exposes "${attachment.label}" as ${attachment.kind.replace(/-/g, ' ')}.`,
        instanceId: instance.instanceId,
        componentId: instance.componentId
      });
    }

    const key = interfaceKey(instance.attachment.parentInstanceId, instance.attachment.interfaceId);
    const sharers = occupancy.get(key) ?? [];
    if (sharers.length > 1) {
      push(issues, {
        code: 'shared-attachment',
        severity: 'warning',
        title: 'Attachment interface is shared',
        detail: `${attachment.label} on ${parentRecord.name} carries ${sharers.length} parts (${sharers
          .map((entry) => entry.name)
          .join(', ')}). One interface should carry one part.`,
        instanceId: instance.instanceId,
        componentId: instance.componentId
      });
    }
  });

  const fuselages = instances.filter((instance) => instance.category === 'fuselage');
  if (fuselages.length > 1) {
    push(issues, {
      code: 'multiple-fuselages',
      severity: 'warning',
      title: 'More than one fuselage',
      detail: `This configuration contains ${fuselages.length} fuselages. A conventional aircraft has one primary fuselage; extra fuselages will skew mass and centre-of-gravity estimates.`
    });
  }

  if (instances.length > 0 && fuselages.length === 0) {
    push(issues, {
      code: 'no-fuselage',
      severity: 'info',
      title: 'No fuselage installed',
      detail:
        'No fuselage is installed, so parts cannot attach to a structural parent and are placed at default offsets.'
    });
  }

  if (instances.length > 0 && !instances.some((instance) => instance.category === 'wings')) {
    push(issues, {
      code: 'missing-lifting-surface',
      severity: 'warning',
      title: 'No wing installed',
      detail:
        'No wing is installed. Flight calculations use a fixed reference wing area, so results will not describe this configuration.'
    });
  }

  const errors = issues.filter((issue) => issue.severity === 'error').length;
  const warnings = issues.filter((issue) => issue.severity === 'warning').length;
  const infos = issues.filter((issue) => issue.severity === 'info').length;

  return {
    issues,
    errors,
    warnings,
    infos,
    isCompatible: errors === 0,
    forInstance: (instanceId: string) =>
      issues.filter((issue) => issue.instanceId === instanceId)
  };
}
