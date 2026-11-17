import type {
  AircraftConfiguration,
  AttachmentInterface,
  AttachmentKind,
  CatalogueRecord,
  ComponentAttachment,
  ComponentCategory,
  ComponentInstance,
  Vec3
} from '../types/aerospace.ts';

export const ATTACHMENT_KIND_BY_CATEGORY: Record<ComponentCategory, AttachmentKind> = {
  wings: 'wing-root',
  fuselage: 'fuselage-frame',
  engines: 'engine-mount',
  'landing-gear': 'landing-gear-mount',
  propellers: 'propeller-mount',
  'control-surfaces': 'tail-mount',
  cockpit: 'cockpit-mount',
  'fuel-systems': 'fuel-bay',
  avionics: 'avionics-bay'
};

const DEFAULT_POSITIONS: Record<ComponentCategory, Vec3> = {
  wings: { x: 0.5, y: 0.2, z: 0 },
  fuselage: { x: 0, y: 0, z: 0 },
  engines: { x: -3, y: -0.1, z: 0 },
  'landing-gear': { x: 0, y: -1.2, z: 0 },
  propellers: { x: 6.9, y: 0, z: 0 },
  'control-surfaces': { x: -6.5, y: 1, z: 0 },
  cockpit: { x: 5.2, y: 0.4, z: 0 },
  'fuel-systems': { x: -1, y: 0, z: 0 },
  avionics: { x: 4, y: 0.2, z: 0 }
};

export function attachmentKindForCategory(category: ComponentCategory): AttachmentKind {
  return ATTACHMENT_KIND_BY_CATEGORY[category];
}

export function interfaceKey(parentInstanceId: string, interfaceId: string): string {
  return `${parentInstanceId}::${interfaceId}`;
}

export function findAttachmentInterfaces(
  record: CatalogueRecord | undefined,
  kind: AttachmentKind
): AttachmentInterface[] {
  return (record?.attachments ?? []).filter(
    (attachment) => attachment.kind === kind || attachment.accepts.includes(kind)
  );
}

export function usedAttachmentKeys(
  components: readonly ComponentInstance[]
): Map<string, string> {
  const used = new Map<string, string>();

  components.forEach((component) => {
    if (component.attachment) {
      used.set(
        interfaceKey(component.attachment.parentInstanceId, component.attachment.interfaceId),
        component.instanceId
      );
    }
  });

  return used;
}

export interface PlacementResult {
  position: Vec3;
  attachment?: ComponentAttachment;
  warning?: string;
}

export interface PlacementInput {
  record: CatalogueRecord;
  configuration: AircraftConfiguration;
  catalogue: readonly CatalogueRecord[];
  preferredParentInstanceId?: string;
}

/**
 * Deterministic placement. A component attaches to a compatible free interface
 * on its parent when one exists; otherwise it is placed at a documented default
 * position and a warning explains why.
 */
export function findPlacement({
  record,
  configuration,
  catalogue,
  preferredParentInstanceId
}: PlacementInput): PlacementResult {
  const kind = attachmentKindForCategory(record.category);

  if (record.category === 'fuselage') {
    return {
      position: { ...DEFAULT_POSITIONS.fuselage },
      warning:
        configuration.components.some((component) => component.category === 'fuselage')
          ? 'This configuration already has a fuselage. Multiple fuselages may produce compatibility warnings.'
          : undefined
    };
  }

  const parent =
    configuration.components.find(
      (component) =>
        component.instanceId === preferredParentInstanceId &&
        component.category === 'fuselage'
    ) ??
    configuration.components.find((component) => component.category === 'fuselage');

  if (!parent) {
    return {
      position: { ...DEFAULT_POSITIONS[record.category] },
      warning: 'No fuselage parent is installed, so this part is placed without an attachment.'
    };
  }

  const parentRecord = catalogue.find((entry) => entry.id === parent.componentId);
  const interfaces = findAttachmentInterfaces(parentRecord, kind);

  if (interfaces.length === 0) {
    return {
      position: {
        x: parent.position.x + DEFAULT_POSITIONS[record.category].x,
        y: parent.position.y + DEFAULT_POSITIONS[record.category].y,
        z: parent.position.z + DEFAULT_POSITIONS[record.category].z
      },
      warning: `The parent fuselage does not expose a ${kind.replace(/-/g, ' ')} interface. The part is placed at a default offset.`
    };
  }

  const used = usedAttachmentKeys(configuration.components);
  const free = interfaces.find(
    (attachment) => !used.has(interfaceKey(parent.instanceId, attachment.id))
  );
  const attachment = free ?? interfaces[0];
  const backoff = free ? 0 : 1.6;

  return {
    position: {
      x: parent.position.x + attachment.position.x,
      y: parent.position.y + attachment.position.y,
      z: parent.position.z + attachment.position.z + backoff
    },
    attachment: {
      parentInstanceId: parent.instanceId,
      interfaceId: attachment.id,
      kind
    },
    warning: free
      ? undefined
      : `The ${attachment.label} interface is already in use. The part was placed with a visual offset so both remain selectable.`
  };
}
