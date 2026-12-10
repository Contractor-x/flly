import * as THREE from 'three';

/**
 * Parametric aircraft geometry.
 *
 * Every part is lofted from an airfoil or an elliptical body profile. The
 * renderer does not use boxes-as-wings or cylinders-as-fuselages: wings carry
 * span, taper, sweep, dihedral and thickness; tails carry their layout; landing
 * gear carries tricycle/bogie detail; engines carry an inlet, fan and nozzle.
 *
 * Outer parts (fuselage, wings, tail, canopy) can be made transparent by the
 * cutaway view so internal fuel, avionics and propulsion are visible.
 *
 * Dimensions are metres. WORLD_SCALE keeps a light plane and a 70 m airliner in
 * the same viewport; the camera auto-fits the assembled bounding box.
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

export type TailLayout =
  | 'conventional'
  | 't-tail'
  | 'v-tail'
  | 'cruciform'
  | 'twin-fin'
  | 'none';

/**
 * Wing planform family. `linear` is the classic straight-taper planform;
 * `elliptical` (Spitfire) keeps chord outboard then rounds the tip off;
 * `delta` runs the chord almost to a tip point; `ogee` (Concorde) drops
 * chord slowly inboard and fast near the tip.
 */
export type WingPlanform = 'linear' | 'elliptical' | 'delta' | 'ogee';

/** Fuselage intake arrangement: chin scoop, nose intake, paired side intakes, or none. */
export type IntakeStyle = 'chin' | 'nose' | 'side' | 'none';

/** Landing-gear layout: nose-wheel tricycle or classic taildragger. */
export type GearLayout = 'tricycle' | 'taildragger';

/** Where the wing sits on the fuselage. */
export type WingPosition = 'low' | 'mid' | 'high';

/** How engines are mounted on the assembled airframe. */
export type EngineMount = 'buried' | 'wing-pylon' | 'tail-mounted' | 'fuselage-side' | 'nose';

/** Canopy / cockpit enclosure style, derived from an aircraft's era and role. */
export type CockpitStyle = 'bubble' | 'framed' | 'side-by-side' | 'tandem' | 'flat-windscreen';

/** Instrument era of the cockpit: WWII/early, first-generation jet, or modern glass. */
export type CockpitEra = 'ww2' | 'jet' | 'modern';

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
  layout?: TailLayout;
  bogie?: boolean;
  /** Axles per bogie truck (2 = four-wheel bogie, 3 = six-wheel, e.g. 777). */
  bogieAxles?: number;
  winglets?: boolean;
  /** Per-aircraft specialisation, derived in the catalogue from the source type. */
  planform?: WingPlanform;
  intake?: IntakeStyle;
  gearLayout?: GearLayout;
  wingPosition?: WingPosition;
  engineMount?: EngineMount;
  /** Leading-edge slats fitted (modern jets/airliners; absent on many early types). */
  slats?: boolean;
  /** Upper-surface spoilers fitted (mainly airliners/transports). */
  spoilers?: boolean;
  /** Underwing hardpoint pylons drawn (military types). */
  hardpoints?: boolean;
  /** Close-coupled foreplanes ahead of the wing (Rafale, Typhoon, J-10…). */
  canards?: boolean;
  /** Contra-rotating propeller (Tu-95): a second, offset blade set. */
  contraRotating?: boolean;
  /** Canted ventral fins under the tail (modern fighters, F-16 style). */
  ventralFins?: boolean;
  /** Cockpit-only styling: canopy shape, seat count, instruments and glazing. */
  canopyStyle?: CockpitStyle;
  seatCount?: number;
  era?: CockpitEra;
  glassTint?: number;
  hud?: boolean;
}

const DEG = Math.PI / 180;

/** NACA symmetric thickness distribution, x in [0,1]. */
export function airfoilThickness(x: number, t: number): number {
  const c = Math.min(1, Math.max(0, x));
  return 5 * t * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c ** 2 + 0.2843 * c ** 3 - 0.1015 * c ** 4);
}

export interface Point { x: number; y: number; z: number }

export function loft(stations: Point[][], cap = true): THREE.BufferGeometry {
  const ringSize = stations[0]?.length ?? 0;
  if (ringSize < 3 || stations.length < 2) {
    return new THREE.BufferGeometry();
  }
  const positions: number[] = [];
  const indices: number[] = [];
  for (const station of stations) {
    for (const p of station) positions.push(p.x, p.y, p.z);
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
    const first = stations[0]!;
    const last = stations[stations.length - 1]!;
    const centre = (points: Point[]): Point => {
      const sum = points.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y, z: acc.z + p.z }), { x: 0, y: 0, z: 0 });
      return { x: sum.x / points.length, y: sum.y / points.length, z: sum.z / points.length };
    };
    const c0 = centre(first);
    const c1 = centre(last);
    const i0 = positions.length / 3;
    positions.push(c0.x, c0.y, c0.z);
    const i1 = positions.length / 3;
    positions.push(c1.x, c1.y, c1.z);
    for (let i = 0; i < ringSize; i += 1) {
      const next = (i + 1) % ringSize;
      indices.push(i0, next, i);
      const base = (stations.length - 1) * ringSize;
      indices.push(i1, base + i, base + next);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export interface WingOptions {
  span: number;
  chord: number;
  taper: number;
  sweepDeg: number;
  dihedralDeg: number;
  thickness: number;
  side: 1 | -1;
  planform?: WingPlanform;
}

/**
 * Local chord at span fraction `f`, following the planform family. All
 * renderers (skin, seams, control surfaces) must use this one function so
 * panels stay glued to the skin for every planform.
 */
export function chordAtFraction(
  f: number,
  chord: number,
  taper: number,
  planform: WingPlanform = 'linear'
): number {
  const t = Math.min(1, Math.max(0.02, taper));
  switch (planform) {
    case 'elliptical':
      return chord * Math.sqrt(Math.max(0.001, 1 - (1 - t * t) * f * f));
    case 'ogee':
      return chord * (1 - (1 - t) * f ** 1.5);
    case 'delta':
      return chord * (1 - (1 - t) * f);
    default:
      return chord * (1 - (1 - t) * f);
  }
}

/** A tapered, swept, dihedral airfoil wing half with separate trailing surfaces. */
export function wingHalf(options: WingOptions): THREE.BufferGeometry {
  const { span, chord, taper, sweepDeg, dihedralDeg, thickness, side, planform } = options;
  const halfSpan = Math.max(0.4, span) / 2;
  const stations = 16;
  const steps = 12;
  const rings: Point[][] = [];
  for (let s = 0; s <= stations; s += 1) {
    const f = s / stations;
    const z = side * f * halfSpan;
    const local = chordAtFraction(f, chord, taper, planform);
    const sweep = Math.tan(sweepDeg * DEG) * f * halfSpan;
    const dihedral = Math.tan(dihedralDeg * DEG) * f * halfSpan;
    const centreX = -sweep;
    const ring: Point[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const x = i / steps;
      const yt = airfoilThickness(x, thickness) * local;
      ring.push({ x: centreX + (x - 0.25) * local, y: dihedral + yt, z });
    }
    for (let i = steps - 1; i >= 1; i -= 1) {
      const x = i / steps;
      const yt = airfoilThickness(x, thickness) * local;
      ring.push({ x: centreX + (x - 0.25) * local, y: dihedral - yt, z });
    }
    rings.push(ring);
  }
  return loft(rings);
}

/** Trailing-edge flap/aileron panels for a wing half. */
function controlSurfaces(options: WingOptions): THREE.BufferGeometry {
  const { span, chord, taper, sweepDeg, dihedralDeg, side, planform } = options;
  const halfSpan = Math.max(0.4, span) / 2;
  const rings: Point[][] = [];
  for (let s = 0; s <= 6; s += 1) {
    const f = 0.32 + (s / 6) * 0.66;
    const z = side * f * halfSpan;
    const local = chordAtFraction(f, chord, taper, planform);
    const sweep = Math.tan(sweepDeg * DEG) * f * halfSpan;
    const dihedral = Math.tan(dihedralDeg * DEG) * f * halfSpan;
    const ring: Point[] = [
      { x: -sweep + local * 0.28, y: dihedral + 0.012, z },
      { x: -sweep + local * 0.47, y: dihedral + 0.012, z },
      { x: -sweep + local * 0.47, y: dihedral - 0.012, z },
      { x: -sweep + local * 0.28, y: dihedral - 0.012, z }
    ];
    rings.push(ring);
  }
  return loft(rings);
}

/** Elliptical body lofted along X with a nose and tail profile. */
export function body(radius: number, length: number, stations = 24, sides = 18, nose = 0.16, tail = 0.24): THREE.BufferGeometry {
  const rings: Point[][] = [];
  for (let s = 0; s <= stations; s += 1) {
    const f = s / stations;
    const x = (0.5 - f) * length;
    let scale = 1;
    if (f < nose) {
      scale = 0.04 + 0.96 * Math.sin((f / nose) * Math.PI * 0.5) ** 1.7;
    } else if (f > 1 - tail) {
      scale = 0.03 + 0.97 * Math.sin(((1 - f) / tail) * Math.PI * 0.5) ** 1.5;
    }
    const ring: Point[] = [];
    for (let i = 0; i < sides; i += 1) {
      const a = (i / sides) * Math.PI * 2;
      ring.push({ x, y: Math.cos(a) * radius * scale, z: Math.sin(a) * radius * scale * 0.94 });
    }
    rings.push(ring);
  }
  return loft(rings);
}

function add(
  group: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position?: Partial<Point>,
  rotation?: Partial<Point>
): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(position?.x ?? 0, position?.y ?? 0, position?.z ?? 0);
  m.rotation.set(rotation?.x ?? 0, rotation?.y ?? 0, rotation?.z ?? 0);
  group.add(m);
  return m;
}

function mark(material: THREE.Material, outer: boolean): THREE.Material {
  material.userData.outer = outer;
  return material;
}

/** Build a complete part group from a descriptor. */
export function buildParametricPart(
  shape: PartShape,
  material: THREE.MeshStandardMaterial,
  dark: THREE.MeshStandardMaterial
): THREE.Group {
  const group = new THREE.Group();
  const s = WORLD_SCALE;

  material.side = THREE.DoubleSide;
  dark.side = THREE.DoubleSide;
  const shell = mark(material, true);
  const trim = material.clone();
  trim.color.offsetHSL(0, 0, -0.08);
  const inner = dark.clone();

  switch (shape.kind) {
    case 'wing': {
      const span = (shape.span ?? 10) * s;
      const chord = (shape.chord ?? 1.8) * s;
      const opts = {
        span,
        chord,
        taper: shape.taper ?? 0.45,
        sweepDeg: shape.sweepDeg ?? 0,
        dihedralDeg: shape.dihedralDeg ?? 3,
        thickness: shape.thickness ?? 0.12,
        planform: shape.planform
      };
      for (const side of [1, -1] as const) {
        add(group, wingHalf({ ...opts, side }), shell);
        add(group, controlSurfaces({ ...opts, side }), trim);
        if (shape.winglets) {
          const tip = wingHalf({
            span: span * 0.14,
            chord: chord * 0.45,
            taper: 0.6,
            sweepDeg: opts.sweepDeg + 25,
            dihedralDeg: 70,
            thickness: 0.08,
            side
          });
          add(group, tip, shell, { z: side * span * 0.5 }, { y: side > 0 ? -0.1 : 0.1 });
        }
      }
      add(group, body(chord * 0.2, chord * 1.6, 8, 12), shell);
      break;
    }

    case 'fuselage': {
      const length = (shape.length ?? 15) * s;
      const radius = (shape.radius ?? 0.8) * s;
      add(group, body(radius, length), shell);
      // Radome and tail cone give a pointed, recognisable profile.
      add(group, body(radius * 0.62, length * 0.12, 8, 14, 0.5, 0.5), trim, { x: length * 0.52 });
      add(group, body(radius * 0.5, length * 0.13, 8, 14, 0.4, 0.6), trim, { x: -length * 0.53 });
      add(group, body(radius * 0.26, length * 0.48, 10, 12), shell, { x: -length * 0.05, y: radius * 0.84 });
      add(group, body(radius * 0.3, length * 0.3, 10, 12), trim, { x: -length * 0.2, y: -radius * 0.8 });
      break;
    }

    case 'engine': {
      const length = (shape.length ?? 3) * s;
      const radius = (shape.radius ?? 0.6) * s;
      add(group, body(radius, length, 18, 20, 0.08, 0.22), shell);

      const lip = new THREE.TorusGeometry(radius * 0.97, radius * 0.09, 8, 24);
      add(group, lip, inner, { x: length * 0.5 }, { y: Math.PI / 2 });
      add(group, new THREE.CircleGeometry(radius * 0.82, 24), inner, { x: length * 0.49 }, { y: Math.PI / 2 });

      const blades = 14;
      for (let i = 0; i < blades; i += 1) {
        const blade = new THREE.BoxGeometry(radius * 0.62, radius * 0.06, radius * 0.14);
        blade.translate(radius * 0.42, 0, 0);
        add(group, blade, inner, { x: length * 0.485 }, { x: (i / blades) * Math.PI * 2 });
      }

      const nozzle = new THREE.CylinderGeometry(radius * 0.58, radius * 0.84, length * 0.2, 20);
      add(group, nozzle, inner, { x: -length * 0.53 }, { z: Math.PI / 2 });
      for (let i = 0; i < 8; i += 1) {
        const petal = new THREE.BoxGeometry(length * 0.18, radius * 0.1, radius * 0.16);
        petal.translate(0, radius * 0.64, 0);
        add(group, petal, trim, { x: -length * 0.5 }, { x: (i / 8) * Math.PI * 2 });
      }
      // Pylon for underwing engines.
      if ((shape.count ?? 1) > 1) {
        add(group, new THREE.BoxGeometry(length * 0.5, radius * 1.5, radius * 0.18), shell, { y: radius * 1.1 });
      }
      break;
    }

    case 'tail': {
      const span = (shape.span ?? 5) * s;
      const chord = (shape.chord ?? 1.2) * s;
      const layout = shape.layout ?? 'conventional';
      const sweep = shape.sweepDeg ?? 25;
      const opts = {
        span,
        chord,
        taper: shape.taper ?? 0.5,
        sweepDeg: sweep,
        dihedralDeg: shape.dihedralDeg ?? 5,
        thickness: 0.1
      };
      const finHeight = span * 0.62;

      if (layout === 'none') {
        // Tailless types (B-2 flying wing, Concorde, Vulcan): no tail surfaces.
        break;
      }

      if (layout === 'v-tail') {
        for (const side of [1, -1] as const) {
          const v = wingHalf({ ...opts, span: span * 0.9, side });
          v.rotateX(side * 42 * DEG);
          add(group, v, shell);
        }
      } else {
        for (const side of [1, -1] as const) {
          add(group, wingHalf({ ...opts, side }), shell);
          add(group, controlSurfaces({ ...opts, side }), trim);
        }

        const fin = wingHalf({
          span: finHeight * 2,
          chord: chord * 1.15,
          taper: 0.55,
          sweepDeg: sweep + 12,
          dihedralDeg: 0,
          thickness: 0.09,
          side: 1
        });
        fin.rotateX(Math.PI / 2);
        const yOffset = layout === 't-tail' ? span * 0.42 : layout === 'cruciform' ? span * 0.2 : chord * 0.5;
        if (layout === 'twin-fin') {
          for (const side of [1, -1] as const) {
            const twin = fin.clone();
            twin.rotateX(side * 0.28);
            add(group, twin, shell, { x: -chord * 0.35, y: yOffset * 0.55, z: side * span * 0.33 });
          }
        } else {
          add(group, fin, shell, { x: -chord * 0.35, y: yOffset });
        }
        if (layout === 't-tail') {
          add(group, wingHalf({ ...opts, span: span * 0.7, side: 1 }), shell, { y: span * 0.8 });
          add(group, wingHalf({ ...opts, span: span * 0.7, side: -1 }), shell, { y: span * 0.8 });
        }
      }
      break;
    }

    case 'landing-gear': {
      const count = Math.max(1, shape.count ?? 3);
      const bogie = shape.bogie === true;
      const wheelRadius = 0.24 * s * (bogie ? 1.25 : 1);
      const tyre = new THREE.TorusGeometry(wheelRadius, wheelRadius * 0.36, 8, 16);
      const hub = new THREE.CylinderGeometry(wheelRadius * 0.45, wheelRadius * 0.45, wheelRadius * 0.32, 12);
      const strutLength = (bogie ? 1.7 : 1.4) * s;

      for (let i = 0; i < count; i += 1) {
        const isNose = count === 3 && i === 0;
        const z = count === 1 ? 0 : (i - (count - 1) / 2) * 2.4 * s;
        const x = isNose ? 3.4 * s : -0.4 * s;

        // Oleo strut: an upper cylinder, a sliding lower piston and a torque link.
        add(group, new THREE.CylinderGeometry(0.07 * s, 0.07 * s, strutLength * 0.6, 10), dark, { x, y: -strutLength * 0.3, z });
        add(group, new THREE.CylinderGeometry(0.045 * s, 0.045 * s, strutLength * 0.55, 10), trim, { x, y: -strutLength * 0.78, z });
        add(group, new THREE.BoxGeometry(0.03 * s, strutLength * 0.34, 0.03 * s), inner, { x: x + 0.09 * s, y: -strutLength * 0.62, z });

        const axleY = -strutLength * 1.06;
        const wheels = isNose ? 1 : bogie ? 2 : 2;
        for (let w = 0; w < wheels; w += 1) {
          const wz = z + (w - (wheels - 1) / 2) * wheelRadius * 1.5;
          const wheel = new THREE.Mesh(tyre, inner);
          wheel.rotation.y = Math.PI / 2;
          wheel.position.set(x, axleY, wz);
          group.add(wheel);
          const h = new THREE.Mesh(hub, trim);
          h.rotation.z = Math.PI / 2;
          h.position.copy(wheel.position);
          group.add(h);
        }
        // Gear door, visible in cutaway as a separate panel.
        add(group, new THREE.BoxGeometry(0.12 * s, strutLength * 0.5, 0.7 * s), shell, { x: x - 0.12 * s, y: -strutLength * 0.3, z });
      }
      break;
    }

    case 'canopy': {
      const length = (shape.length ?? 2.4) * s;
      const radius = (shape.radius ?? 0.7) * s;
      const glass = new THREE.MeshPhysicalMaterial({
        color: 0x1b4a63,
        metalness: 0.05,
        roughness: 0.1,
        transmission: 0.6,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide
      });
      glass.userData.outer = true;
      add(group, body(radius, length, 14, 16, 0.25, 0.35), glass, { x: length * 0.2, y: radius * 0.8 });
      for (const x of [-length * 0.22, length * 0.12, length * 0.42]) {
        add(group, new THREE.TorusGeometry(radius * 0.92, radius * 0.045, 6, 16), inner, { x, y: radius * 0.8 }, { y: Math.PI / 2 });
      }
      // Ejection seat and instrument panel are visible when the shell goes transparent.
      add(group, new THREE.BoxGeometry(radius * 0.5, radius * 1.1, radius * 0.35), inner, { x: -length * 0.08, y: radius * 0.55 });
      add(group, new THREE.BoxGeometry(radius * 0.25, radius * 0.35, radius * 0.9), trim, { x: length * 0.36, y: radius * 0.45 });
      break;
    }

    case 'propeller': {
      const blades = Math.max(2, shape.blades ?? 3);
      const radius = (shape.radius ?? 1.4) * s;
      for (let i = 0; i < blades; i += 1) {
        const angle = (i / blades) * Math.PI * 2;
        const blade = new THREE.BoxGeometry(radius * 1.7, radius * 0.06, radius * 0.2);
        blade.translate(radius * 0.5, 0, 0);
        const mesh = add(group, blade, inner, undefined, { x: angle, z: 0.22 });
        mesh.rotation.x = angle;
      }
      if (shape.contraRotating) {
        // Second blade set on its own shaft, offset half a pitch (Tu-95).
        for (let i = 0; i < blades; i += 1) {
          const angle = ((i + 0.5) / blades) * Math.PI * 2;
          const blade = new THREE.BoxGeometry(radius * 1.55, radius * 0.06, radius * 0.2);
          blade.translate(radius * 0.45, 0, 0);
          const mesh = add(group, blade, inner, { x: -radius * 0.45 }, { x: angle, z: 0.22 });
          mesh.rotation.x = angle;
        }
      }
      add(group, new THREE.SphereGeometry(radius * 0.18, 12, 8), trim);
      add(group, body(radius * 0.32, radius * 0.6, 8, 12), shell, { x: -radius * 0.25 });
      break;
    }

    case 'fuel': {
      const length = (shape.length ?? 2.5) * s;
      const radius = (shape.radius ?? 0.45) * s;
      add(group, body(radius, length, 12, 14), inner, { x: -length * 0.1 });
      for (const side of [1, -1] as const) {
        add(group, body(radius * 0.7, length * 1.3, 10, 12), inner, { x: -length * 0.2, z: side * radius * 4 });
        add(group, new THREE.CylinderGeometry(0.02 * s, 0.02 * s, radius * 3.4, 6), trim, {
          x: -length * 0.2,
          y: -radius * 0.4,
          z: side * radius * 2
        }, { z: Math.PI / 2 });
      }
      break;
    }

    case 'avionics': {
      const length = (shape.length ?? 0.9) * s;
      for (let i = 0; i < 3; i += 1) {
        add(group, new THREE.BoxGeometry(length, length * 0.35, length * 0.6), inner, {
          x: i * length * 0.1,
          y: -i * length * 0.4,
          z: (i - 1) * length * 0.2
        });
      }
      add(group, new THREE.CylinderGeometry(0.015 * s, 0.015 * s, length * 2.4, 6), trim, { x: length * 0.2, y: length * 1.1 });
      break;
    }
  }

  return group;
}
