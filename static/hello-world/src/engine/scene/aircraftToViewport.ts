import type { AircraftConfiguration } from '../../types/aerospace.ts';
import { findPart } from '../../data/realPartsCatalogue.ts';
import { geometryUrlForComponent } from './assetRegistry.ts';
import { partShapeFromRecord } from './partShape.ts';
import { WORLD_SCALE } from './parametricGeometry.ts';
import { createViewportComponent, type ViewportComponent } from './viewportContract.ts';

/**
 * Adapts the authoritative aircraft configuration to render descriptors.
 *
 * Each instance is matched to its real-aircraft part record so the viewport
 * receives the exact span, sweep, taper, and body dimensions of that part.
 * Engineering values are deliberately not copied into Three.js objects.
 */
export function toViewportComponents(aircraft: AircraftConfiguration): ViewportComponent[] {
  return aircraft.components.map((component) => {
    const record = findPart(component.componentId);
    const shape = record ? partShapeFromRecord(record) : undefined;
    return createViewportComponent({
      instanceId: component.instanceId,
      displayName: component.name,
      category: component.category,
      geometryUrl: geometryUrlForComponent(component.componentId),
      position: {
        x: component.position.x * WORLD_SCALE,
        y: component.position.y * WORLD_SCALE,
        z: component.position.z * WORLD_SCALE
      },
      ...(shape ? { shape } : {})
    });
  });
}
