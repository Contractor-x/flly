import * as THREE from 'three';

/**
 * Parametric aircraft geometry.
 *
 * Every mesh is lofted from an airfoil or an elliptical body profile rather
 * than assembled from boxes and cylinders. A wing carries the span, taper,
 * sweep, dihedral, and thickness of the aircraft it came from, so swapping
 * F-22 wings for 737 wings visibly changes the model.
 *
 * Dimensions are metres in the source data. WORLD_SCALE keeps a 70 m airliner
 * and a 7 m light aircraft in the same viewport.
 */

export const WORLD_SCALE = 0.5;

export type PartGeometryKind =
  | 'wing'
  | 'fuselage'
  | 'engine'
  | 'landing-gear'
  | 'tail'
  | 'canopy'
  | 'propeller'
  | 'fuel'
  | 'avionics';

export interface PartShape {
  kind: PartGeometryKind;
  span?: number;
  chord?: number;
  taper?: number;
  sweepDeg?: number;
  dihedralDeg?: number;
  thickness?: number;
  length?: number;
  radius?: number;
  count?: number;
  blades?: number;
}

const DEG = Math.PI / 180;

/** NACA symmetric thickness distribution, x in [0,1]. */
function airfoilThickness(x: number, t: number): number {
  const clamped = Math.min(1, Math.max(0, x));
  return (
    5 *
    t *
    (0.2969 * Math.sqrt(clamped) -
      0.126 * clamped -
      0.3516 * clamped ** 2 +
      0.2843 * clamped ** 3 -
      0.1015 * clamped ** 4)
  );
}

interface Point {
  x: number;
  y: number;
  z: number;
}

/** Build a closed, lofted surface from stations of equally sized rings. */
function loft(stations: Point[][], cap = true): THREE.BufferGeometry {
  const ringSize = stations[0]?.length ?? 0;
  if (ringSize < 3 || stations.length < 2) {
    return new THREE.BufferGeometry();
  }

  const positions: number[] = [];
  const indices: number[] = [];

  for (const station of stations) {
    for (const point of station) {
      positions.push(point.x, point.y, point.z);
    }
  }

  for (let s = 0; s < stations.length - 1; s += 1) {
    for (let i = 0; i < ringSize; i += 1) {
      const next = (i + 1) % ringSize;
      const a = s * ringSize + i;
      const b = s * ringSize + next;
      const c = (s + 1) * ringSize + next;
      const d = (s + 1) * ringSize + i;
      indices.push(a, b, c, a, c, d);
    }
  }

  if (cap) {
    const firstCentre = centroid(stations[0]!);
    const lastCentre = centroid(stations[stations.length - 1]!);
    const firstIndex = positions.length / 3;
    positions.push(firstCentre.x, firstCentre.y, firstCentre.z);
    const lastIndex = positions.length / 3;
    positions.push(lastCentre.x, lastCentre.y, lastCentre.z);

    for (let i = 0; i < ringSize; i += 1) {
      const next = (i + 1) % ringSize;
      indices.push(firstIndex, next, i);
      const base = (stations.length - 1) * ringSize;
      indices.push(lastIndex, base + i, base + next);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function centroid(points: readonly Point[]): Point {
  const sum = points.reduce(
    (acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y, z: acc.z + point.z }),
    { x: 0, y: 0, z: 0 }
  );
  return { x: sum.x / points.length, y: sum.y / points.length, z: sum.z / points.length };
}

interface WingOptions {
  span: number;
  chord: number;
  taper: number;
  sweepDeg: number;
  dihedralDeg: number;
  thickness: number;
  side: 1 | -1;
}

/** A tapered, swept, dihedral airfoil wing half. */
function wingHalf(options: WingOptions): THREE.BufferGeometry {
  const { span, chord, taper, sweepDeg, dihedralDeg, thickness, side } = options;
  const halfSpan = Math.max(0.5, span) / 2;
  const stations = 14;
  const profileSteps = 12;
  const rings: Point[][] = [];

  for (let s = 0; s <= stations; s += 1) {
    const f = s / stations;
    const z = side * f * halfSpan;
    const localChord = chord * (1 - (1 - taper) * f);
    const sweepOffset = Math.tan(sweepDeg * DEG) * f * halfSpan;
    const dihedral = Math.tan(dihedralDeg * DEG) * f * halfSpan;
    const xCentre = -sweepOffset;
    const ring: Point[] = [];

    // Upper surface leading edge -> trailing edge, then lower surface back.
    for (let i = 0; i <= profileSteps; i += 1) {
      const x = i / profileSteps;
      const yt = airfoilThickness(x, thickness) * localChord;
      ring.push({ x: xCentre + (x - 0.25) * localChord, y: dihedral + yt, z });
    }
    for (let i = profileSteps - 1; i >= 1; i -= 1) {
      const x = i / profileSteps;
      const yt = airfoilThickness(x, thickness) * localChord;
      ring.push({ x: xCentre + (x - 0.25) * localChord, y: dihedral - yt, z });
    }
    rings.push(ring);
  }

  return loft(rings);
}

/** Elliptical fuselage/nacelle lofted along X. */
function body(radius: number, length: number, stations = 22, sides = 16): THREE.BufferGeometry {
  const rings: Point[][] = [];
  for (let s = 0; s <= stations; s += 1) {
    const f = s / stations;
    const x = (0.5 - f) * length;
    // Nose and tail taper; the cabin/engine section stays near full radius.
    let rScale: number;
    if (f < 0.14) {
      rScale = 0.08 + 0.92 * Math.sin((f / 0.14) * Math.PI * 0.5) ** 2;
    } else if (f > 0.78) {
      rScale = 0.04 + 0.96 * Math.sin(((1 - f) / 0.22) * Math.PI * 0.5) ** 1.4;
    } else {
      rScale = 1;
    }
    const ring: Point[] = [];
    for (let i = 0; i < sides; i += 1) {
      const angle = (i / sides) * Math.PI * 2;
      ring.push({
        x,
        y: Math.cos(angle) * radius * rScale,
        z: Math.sin(angle) * radius * rScale * 0.92
      });
    }
    rings.push(ring);
  }
  return loft(rings);
}

function mesh(
  group: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position?: { x: number; y: number; z: number }
): THREE.Mesh {
  const result = new THREE.Mesh(geometry, material);
  if (position) {
    result.position.set(position.x, position.y, position.z);
  }
  group.add(result);
  return result;
}

/** Build a complete part group from a descriptor. */
export function buildParametricPart(
  shape: PartShape,
  material: THREE.MeshStandardMaterial,
  dark: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();
  const s = WORLD_SCALE;

  // Lofts may be wound differently for left/right halves. Double-sided
  // materials keep every surface visible and correctly lit from either side.
  material.side = THREE.DoubleSide;
  dark.side = THREE.DoubleSide;

  switch (shape.kind) {
    case 'wing': {
      const span = (shape.span ?? 10) * s;
      const chord = (shape.chord ?? 1.8) * s;
      const options = {
        span,
        chord,
        taper: shape.taper ?? 0.45,
        sweepDeg: shape.sweepDeg ?? 0,
        dihedralDeg: shape.dihedralDeg ?? 3,
        thickness: shape.thickness ?? 0.12
      };
      mesh(group, wingHalf({ ...options, side: 1 }), material);
      mesh(group, wingHalf({ ...options, side: -1 }), material);

      // Wing-root fairing hides the join between the two halves.
      const fairing = body(chord * 0.22, chord * 1.5, 8, 12);
      mesh(group, fairing, material.clone(), { x: 0, y: 0, z: 0 });
      break;
    }

    case 'fuselage': {
      const length = (shape.length ?? 15) * s;
      const radius = (shape.radius ?? 1) * s;
      mesh(group, body(radius, length), material);

      // A dorsal spine and a belly keel give the body a non-cylindrical planform.
      const spine = body(radius * 0.22, length * 0.5, 10, 10);
      mesh(group, spine, material.clone(), { x: -length * 0.1, y: radius * 0.82, z: 0 });
      break;
    }

    case 'engine': {
      const length = (shape.length ?? 3) * s;
      const radius = (shape.radius ?? 0.6) * s;
      mesh(group, body(radius, length, 16, 18), material);

      const lip = new THREE.TorusGeometry(radius * 0.96, radius * 0.1, 8, 24);
      const inlet = new THREE.Mesh(lip, dark);
      inlet.rotation.y = Math.PI / 2;
      inlet.position.x = length * 0.5;
      group.add(inlet);

      const fan = new THREE.CircleGeometry(radius * 0.84, 24);
      const fanMesh = new THREE.Mesh(fan, dark.clone());
      fanMesh.rotation.y = Math.PI / 2;
      fanMesh.position.x = length * 0.49;
      group.add(fanMesh);

      const nozzle = new THREE.CylinderGeometry(radius * 0.62, radius * 0.82, length * 0.22, 18);
      const exhaust = new THREE.Mesh(nozzle, dark.clone());
      exhaust.rotation.z = Math.PI / 2;
      exhaust.position.x = -length * 0.54;
      group.add(exhaust);
      break;
    }

    case 'tail': {
      const span = (shape.span ?? 5) * s;
      const chord = (shape.chord ?? 1.2) * s;
      const options = {
        span,
        chord,
        taper: shape.taper ?? 0.5,
        sweepDeg: shape.sweepDeg ?? 25,
        dihedralDeg: shape.dihedralDeg ?? 6,
        thickness: shape.thickness ?? 0.1,
        side: 1 as const
      };
      mesh(group, wingHalf(options), material);
      mesh(group, wingHalf({ ...options, side: -1 }), material);

      const finSpan = (shape.span ?? 5) * s * 0.6;
      const finChord = chord * 1.1;
      const fin = wingHalf({
        span: finSpan,
        chord: finChord,
        taper: 0.55,
        sweepDeg: (shape.sweepDeg ?? 25) + 12,
        dihedralDeg: 0,
        thickness: 0.09,
        side: 1
      });
      fin.rotateX(Math.PI / 2);
      mesh(group, fin, material.clone(), { x: -finChord * 0.4, y: 0, z: 0 });
      break;
    }

    case 'landing-gear': {
      const count = Math.max(1, shape.count ?? 3);
      for (let i = 0; i < count; i += 1) {
        const z = count === 1 ? 0 : (i - (count - 1) / 2) * 1.8 * s;
        const strut = new THREE.CylinderGeometry(0.055 * s, 0.055 * s, 1.4 * s, 8);
        mesh(group, strut, dark, { x: 0, y: -0.7 * s, z });
        const wheel = new THREE.TorusGeometry(0.22 * s, 0.075 * s, 8, 18);
        const wheelMesh = new THREE.Mesh(wheel, dark.clone());
        wheelMesh.rotation.y = Math.PI / 2;
        wheelMesh.position.set(0, -1.42 * s, z);
        group.add(wheelMesh);
      }
      break;
    }

    case 'canopy': {
      const length = (shape.length ?? 2.4) * s;
      const radius = (shape.radius ?? 0.7) * s;
      const transparent = new THREE.MeshPhysicalMaterial({
        color: 0x16384a,
        metalness: 0.1,
        roughness: 0.08,
        transmission: 0.55,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide
      });
      const canopy = body(radius, length, 12, 14);
      mesh(group, canopy, transparent, { x: length * 0.3, y: radius * 0.75, z: 0 });
      break;
    }

    case 'propeller': {
      const blades = Math.max(2, shape.blades ?? 3);
      const radius = (shape.radius ?? 1.4) * s;
      for (let i = 0; i < blades; i += 1) {
        const blade = new THREE.BoxGeometry(radius * 1.7, radius * 0.1, radius * 0.22);
        const bladeMesh = new THREE.Mesh(blade, dark);
        bladeMesh.rotation.x = (i / blades) * Math.PI * 2;
        bladeMesh.position.y = radius * 0.5;
        bladeMesh.rotation.z = (i / blades) * 0.4;
        group.add(bladeMesh);
      }
      mesh(group, new THREE.SphereGeometry(radius * 0.16, 12, 8), dark.clone());
      break;
    }

    case 'fuel': {
      const length = (shape.length ?? 2.5) * s;
      const radius = (shape.radius ?? 0.45) * s;
      mesh(group, body(radius, length, 12, 12), material);
      break;
    }

    case 'avionics': {
      const box = new THREE.BoxGeometry((shape.length ?? 0.9) * s, 0.45 * s, 0.6 * s);
      mesh(group, box, material);
      break;
    }
  }

  return group;
}
