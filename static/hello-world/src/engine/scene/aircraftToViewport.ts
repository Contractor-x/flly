import type { AircraftConfiguration } from '../../types/aerospace';
import { geometryUrlForComponent } from './assetRegistry';
import { createViewportComponent, type ViewportComponent } from './viewportContract';

/**
 * Adapts the authoritative aircraft configuration to render descriptors.
 *
 * This is the only place aircraft instances are translated for the viewport.
 * Engineering values are deliberately not copied into Three.js objects.
 */
export function toViewportComponents(aircraft: AircraftConfiguration): ViewportComponent[] {
  return aircraft.components.map((component) =>
    createViewportComponent({
      instanceId: component.instanceId,
      displayName: component.name,
      category: component.category,
      geometryUrl: geometryUrlForComponent(component.componentId),
      position: component.position
    })
  );
}
