import type {
  AircraftConfiguration,
  CatalogueRecord,
  ComponentInstance,
  Quantity
} from '../types/aerospace.ts';
import { findPlacement } from './attachments.ts';
import { cloneQuantity } from './units.ts';

export const CONFIG_SCHEMA_VERSION = 1;

export interface MassProperties {
  totalMass: Quantity;
  centreOfGravity: {
    x: Quantity;
    y: Quantity;
    z: Quantity;
  };
}

export function computeMassProperties(
  components: readonly ComponentInstance[]
): MassProperties {
  const totalMass = components.reduce((sum, component) => sum + component.mass.value, 0);
  const moment = components.reduce(
    (sum, component) => ({
      x: sum.x + component.mass.value * component.position.x,
      y: sum.y + component.mass.value * component.position.y,
      z: sum.z + component.mass.value * component.position.z
    }),
    { x: 0, y: 0, z: 0 }
  );

  const axis = (value: number): Quantity => ({
    value: totalMass > 0 ? Math.round((value / totalMass) * 100) / 100 : 0,
    unit: 'm'
  });

  return {
    totalMass: {
      value: Math.round(totalMass * 10) / 10,
      unit: 'kg'
    },
    centreOfGravity: {
      x: axis(moment.x),
      y: axis(moment.y),
      z: axis(moment.z)
    }
  };
}

/**
 * Returns a new configuration with recomputed totals, an incremented version,
 * and a fresh update timestamp. The input configuration is not mutated.
 */
export function withComponents(
  configuration: AircraftConfiguration,
  components: ComponentInstance[],
  now: string = new Date().toISOString()
): AircraftConfiguration {
  return {
    ...configuration,
    components,
    ...computeMassProperties(components),
    version: configuration.version + 1,
    updatedAt: now
  };
}

export interface AddComponentInput {
  configuration: AircraftConfiguration;
  record: CatalogueRecord;
  catalogue: readonly CatalogueRecord[];
  instanceId: string;
  now?: string;
  preferredParentInstanceId?: string;
}

export interface AddComponentResult {
  configuration: AircraftConfiguration;
  instance: ComponentInstance;
  warning?: string;
}

export function addComponent({
  configuration,
  record,
  catalogue,
  instanceId,
  now,
  preferredParentInstanceId
}: AddComponentInput): AddComponentResult {
  const placement = findPlacement({
    record,
    configuration,
    catalogue,
    preferredParentInstanceId
  });

  const instance: ComponentInstance = {
    instanceId,
    componentId: record.id,
    catalogueVersion: record.recordVersion,
    name: record.name,
    category: record.category,
    mass: cloneQuantity(record.mass),
    position: placement.position,
    ...(placement.attachment ? { attachment: placement.attachment } : {}),
    overrides: []
  };

  return {
    configuration: withComponents(
      configuration,
      [...configuration.components, instance],
      now
    ),
    instance,
    warning: placement.warning
  };
}

/**
 * Removes an instance and every instance attached beneath it. Detached
 * children are removed with it so no orphan attachment records survive.
 */
export function removeComponent(
  configuration: AircraftConfiguration,
  instanceId: string,
  now: string = new Date().toISOString()
): AircraftConfiguration {
  return removeComponentWithReport(configuration, instanceId, now).configuration;
}

export interface RemoveComponentResult {
  configuration: AircraftConfiguration;
  removed: ComponentInstance[];
}

/**
 * Cascade-aware removal that reports which instances were removed, so the UI
 * can explain that a parent took its children with it.
 */
export function removeComponentWithReport(
  configuration: AircraftConfiguration,
  instanceId: string,
  now: string = new Date().toISOString()
): RemoveComponentResult {
  const doomed = new Set<string>([instanceId]);
  let changed = true;

  while (changed) {
    changed = false;
    configuration.components.forEach((component) => {
      if (
        component.attachment &&
        doomed.has(component.attachment.parentInstanceId) &&
        !doomed.has(component.instanceId)
      ) {
        doomed.add(component.instanceId);
        changed = true;
      }
    });
  }

  const removed = configuration.components.filter((component) =>
    doomed.has(component.instanceId)
  );

  return {
    configuration: withComponents(
      configuration,
      configuration.components.filter((component) => !doomed.has(component.instanceId)),
      now
    ),
    removed
  };
}

/** Replaces one instance and recomputes the configuration totals. */
export function replaceInstance(
  configuration: AircraftConfiguration,
  instance: ComponentInstance,
  now: string = new Date().toISOString()
): AircraftConfiguration {
  return withComponents(
    configuration,
    configuration.components.map((component) =>
      component.instanceId === instance.instanceId ? instance : component
    ),
    now
  );
}

export function cloneConfiguration(
  configuration: AircraftConfiguration
): AircraftConfiguration {
  return {
    ...configuration,
    totalMass: cloneQuantity(configuration.totalMass),
    centreOfGravity: {
      x: cloneQuantity(configuration.centreOfGravity.x),
      y: cloneQuantity(configuration.centreOfGravity.y),
      z: cloneQuantity(configuration.centreOfGravity.z)
    },
    components: configuration.components.map((component) => ({
      ...component,
      mass: cloneQuantity(component.mass),
      position: { ...component.position },
      rotation: component.rotation ? { ...component.rotation } : undefined,
      scale: component.scale ? { ...component.scale } : undefined,
      attachment: component.attachment ? { ...component.attachment } : undefined,
      overrides: (component.overrides ?? []).map((override) => ({
        ...override,
        originalValue:
          typeof override.originalValue === 'object' && override.originalValue !== null
            ? { ...override.originalValue }
            : override.originalValue,
        overrideValue:
          typeof override.overrideValue === 'object' && override.overrideValue !== null
            ? { ...override.overrideValue }
            : override.overrideValue
      }))
    }))
  };
}

export function findCatalogueRecord(
  catalogue: readonly CatalogueRecord[],
  componentId: string
): CatalogueRecord | undefined {
  return catalogue.find((record) => record.id === componentId);
}

export function findInstance(
  configuration: AircraftConfiguration,
  instanceId: string
): ComponentInstance | undefined {
  return configuration.components.find((component) => component.instanceId === instanceId);
}
