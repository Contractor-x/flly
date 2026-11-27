import * as THREE from 'three';

/**
 * Analysis overlays inspired by CAD review tools.
 *
 * Pure Three.js helpers that add clip planes, a bounding-box wireframe, a
 * centre-of-gravity marker and a vertex measurement to a rendered airframe.
 * These are view-only: the engineering model is never changed.
 */

export type ClipAxis = 'off' | 'x' | 'y' | 'z';

export interface ViewControls {
  clipAxis: ClipAxis;
  clipOffset: number;
  wireframe: boolean;
  showBounds: boolean;
  showCog: boolean;
}

export const DEFAULT_VIEW_CONTROLS: ViewControls = {
  clipAxis: 'off',
  clipOffset: 0,
  wireframe: false,
  showBounds: false,
  showCog: false
};

export function applyViewControls(
  root: THREE.Object3D,
  controls: ViewControls,
  cog?: THREE.Vector3
): void {
  const planes =
    controls.clipAxis === 'off'
      ? []
      : [
          new THREE.Plane(
            new THREE.Vector3(
              controls.clipAxis === 'x' ? -1 : 0,
              controls.clipAxis === 'y' ? -1 : 0,
              controls.clipAxis === 'z' ? -1 : 0
            ),
            controls.clipOffset
          )
        ];

  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      material.clippingPlanes = planes;
      if ('wireframe' in material) {
        (material as THREE.MeshStandardMaterial).wireframe = controls.wireframe;
      }
      material.needsUpdate = true;
    }
  });
}

export function boundsOverlay(root: THREE.Object3D): THREE.Group {
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  const group = new THREE.Group();
  const geometry = new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x, size.y, size.z));
  const lines = new THREE.LineSegments(
    geometry,
    new THREE.LineBasicMaterial({ color: 0xf5a524, transparent: true, opacity: 0.8 })
  );
  lines.position.copy(centre);
  lines.name = 'Bounding box overlay';
  group.add(lines);
  return group;
}

export function cogOverlay(cog: THREE.Vector3, scale = 1): THREE.Group {
  const group = new THREE.Group();
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.09 * scale, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xe5484d })
  );
  sphere.position.copy(cog);
  sphere.name = 'Centre of gravity marker';
  group.add(sphere);
  return group;
}

/** Distance between two picked points, in render units. */
export function measure(a: THREE.Vector3, b: THREE.Vector3): number {
  return a.distanceTo(b);
}
