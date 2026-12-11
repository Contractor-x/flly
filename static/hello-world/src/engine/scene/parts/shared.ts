import * as THREE from 'three';

/**
 * Shared contract for the specialised aircraft-part geometry modules.
 *
 * Each subsystem (wing, cockpit, nozzle, gear, body, tail, internals) is built
 * in its own module. A builder receives the part's dimensions and a shared
 * material palette, and returns a group whose meshes are tagged with the source
 * part instance id and an `outer` flag. The `outer` flag drives the cutaway view:
 * exterior skin fades, internal systems stay solid.
 */

export interface PartBuildContext {
  /** WORLD_SCALE from parametricGeometry.ts. */
  scale: number;
  /** Exterior aircraft paint. */
  outer: THREE.MeshStandardMaterial;
  /** Slightly darker exterior trim / panel material. */
  trim: THREE.MeshStandardMaterial;
  /** Dark metal for mechanical and internal detail. */
  inner: THREE.MeshStandardMaterial;
  /** Accent / marking colour. */
  accent: THREE.MeshStandardMaterial;
  /** Transparent canopy glass. */
  glass: THREE.MeshPhysicalMaterial;
  /** Instance id of the source catalogue part; tag every mesh with it. */
  instanceId: string;
}

export function tagMesh(
  mesh: THREE.Mesh,
  instanceId: string,
  outer: boolean,
  name?: string
): THREE.Mesh {
  mesh.userData.instanceId = instanceId;
  mesh.userData.outer = outer;
  if (name) mesh.name = name;
  return mesh;
}

export function addPart(
  group: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  ctx: PartBuildContext,
  outer: boolean,
  position?: Partial<{ x: number; y: number; z: number }>,
  rotation?: Partial<{ x: number; y: number; z: number }>,
  name?: string
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(position?.x ?? 0, position?.y ?? 0, position?.z ?? 0);
  mesh.rotation.set(rotation?.x ?? 0, rotation?.y ?? 0, rotation?.z ?? 0);
  group.add(tagMesh(mesh, ctx.instanceId, outer, name));
  return mesh;
}

export function tint(colour: number, outer: boolean, metalness = 0.4): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color: colour,
    roughness: 0.45,
    metalness,
    side: THREE.DoubleSide
  });
  m.userData.outer = outer;
  return m;
}

/** Thin raised or inset lines: panel gaps, control-surface hinges, flap seams. */
export function seam(
  group: THREE.Group,
  ctx: PartBuildContext,
  from: THREE.Vector3,
  to: THREE.Vector3,
  radius: number,
  colour: THREE.Material = ctx.inner,
  name = 'Panel line'
): THREE.Mesh {
  const direction = new THREE.Vector3().subVectors(to, from);
  const geometry = new THREE.CylinderGeometry(radius, radius, direction.length(), 6);
  const mesh = addPart(group, geometry, colour, ctx, false, {
    x: (from.x + to.x) / 2,
    y: (from.y + to.y) / 2,
    z: (from.z + to.z) / 2
  }, undefined, name);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

export {
  WORLD_SCALE,
  airfoilThickness,
  body,
  chordAtFraction,
  loft,
  wingHalf,
  type PartShape,
  type Point,
  type WingOptions
} from '../parametricGeometry.ts';

/**
 * Axle-centre offsets (relative to the bogie truck centre) shared by
 * landingGear.ts (truck frame) and wheels.ts (tyres), so both always agree:
 * 2 axles = four-wheel bogie, 3 axles = six-wheel bogie (777 class).
 */
export function bogieAxleOffsets(axles: number | undefined, s: number): number[] {
  const count = Math.min(3, Math.max(2, Math.round(axles ?? 2)));
  if (count === 3) return [0.62 * s, 0, -0.62 * s];
  return [0.46 * s, -0.46 * s];
}
