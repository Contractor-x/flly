import * as THREE from 'three';
import {
  WORLD_SCALE,
  body,
  loft,
  wingHalf,
  type PartShape,
  type Point
} from './parametricGeometry.ts';
import type { ViewportComponent } from './viewportContract.ts';

/**
 * Integrated airframe synthesis.
 *
 * Independent part meshes read like separate objects bolted together. This
 * module fuses the selected sections into one aircraft: the wing roots are
 * embedded in a shaped fuselage, root fairings blend the join, the canopy grows
 * out of the dorsal line, the tail emerges from the tail cone, and engines are
 * either buried in the aft body or hung on short pylons. External surfaces
 * share one livery so the result reads as a plane, not a toothpick with
 * additions.
 *
 * Selection and cutaway still work: every mesh carries the instance id of the
 * part it came from and an `outer` flag.
 */

const DEG = Math.PI / 180;

const PAINT = {
  body: 0xdfe8ee,
  wing: 0xc4d2dc,
  tail: 0x9fb4c1,
  engine: 0x9aa8b2,
  dark: 0x2c343b,
  canopy: 0x123c52,
  accent: 0xf5a524
};

function material(colour: number, outer: boolean, metalness = 0.38): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color: colour,
    roughness: 0.46,
    metalness,
    side: THREE.DoubleSide
  });
  m.userData.outer = outer;
  return m;
}

function tag(mesh: THREE.Mesh, instanceId: string, outer: boolean): THREE.Mesh {
  mesh.userData.instanceId = instanceId;
  mesh.userData.outer = outer;
  return mesh;
}

function addMesh(
  group: THREE.Group,
  geometry: THREE.BufferGeometry,
  mat: THREE.Material,
  instanceId: string,
  outer: boolean,
  position?: Partial<Point>,
  rotation?: Partial<Point>
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(position?.x ?? 0, position?.y ?? 0, position?.z ?? 0);
  mesh.rotation.set(rotation?.x ?? 0, rotation?.y ?? 0, rotation?.z ?? 0);
  group.add(tag(mesh, instanceId, outer));
  return mesh;
}

interface Selected {
  shape: PartShape;
  instanceId: string;
}

function select(components: readonly ViewportComponent[], kind: PartShape['kind']): Selected | undefined {
  const found = components.find((component) => component.shape?.kind === kind);
  return found?.shape ? { shape: found.shape, instanceId: found.instanceId } : undefined;
}

/** A blended wing-root fairing lofted from the body into the wing. */
function rootFairing(span: number, chord: number, radius: number, side: 1 | -1): THREE.BufferGeometry {
  const rings: Point[][] = [];
  const stations = 8;
  for (let i = 0; i <= stations; i += 1) {
    const f = i / stations;
    const z = side * (radius * 0.2 + f * radius * 1.5);
    const halfChord = chord * (0.62 - f * 0.28);
    const halfThick = radius * (0.5 - f * 0.28);
    const sweep = Math.tan(22 * DEG) * f * radius * 1.5;
    rings.push([
      { x: -sweep + halfChord, y: halfThick, z },
      { x: -sweep - halfChord, y: halfThick * 0.8, z },
      { x: -sweep - halfChord, y: -halfThick * 0.8, z },
      { x: -sweep + halfChord, y: -halfThick, z }
    ]);
  }
  return loft(rings);
}

/** A horizontal stabiliser fuselage fairing. */
function tailFairing(chord: number, radius: number, side: 1 | -1): THREE.BufferGeometry {
  return rootFairing(radius * 2.6, chord * 0.9, radius * 0.55, side);
}

export interface IntegratedAirframe {
  group: THREE.Group;
  instanceIds: string[];
}

/**
 * Build one airframe from the assembled sections.
 * Returns null when no fuselage is installed, so the caller can fall back to
 * rendering the parts individually.
 */
export function buildIntegratedAirframe(
  components: readonly ViewportComponent[]
): IntegratedAirframe | null {
  const fuselage = select(components, 'fuselage');
  if (!fuselage) {
    return null;
  }

  const wing = select(components, 'wing');
  const tail = select(components, 'tail');
  const engine = select(components, 'engine');
  const canopy = select(components, 'canopy');
  const gear = select(components, 'landing-gear');
  const fuel = select(components, 'fuel');
  const avionics = select(components, 'avionics');

  const group = new THREE.Group();
  group.name = 'Integrated airframe';
  const instanceIds: string[] = [];

  const s = WORLD_SCALE;
  const L = (fuselage.shape.length ?? 15) * s;
  const R = (fuselage.shape.radius ?? 0.85) * s * 1.32;
  const fid = fuselage.instanceId;
  instanceIds.push(fid);

  const paint = material(PAINT.body, true);
  const wingPaint = material(PAINT.wing, true, 0.3);
  const tailPaint = material(PAINT.tail, true);
  const enginePaint = material(PAINT.engine, true, 0.62);
  const dark = material(PAINT.dark, false, 0.55);
  const accent = material(PAINT.accent, true, 0.2);
  const glass = new THREE.MeshPhysicalMaterial({
    color: PAINT.canopy,
    metalness: 0.12,
    roughness: 0.09,
    transmission: 0.62,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide
  });
  glass.userData.outer = true;

  // --- Fused fuselage: ogive nose, full cabin, tapered tail cone. -----------
  const bodyMesh = addMesh(group, body(R, L, 32, 24, 0.22, 0.26), paint, fid, true);
  bodyMesh.name = 'Fused fuselage';

  const noseGeo = new THREE.ConeGeometry(R * 0.66, L * 0.16, 20);
  const nose = addMesh(group, noseGeo, paint, fid, true, { x: L * 0.52 }, { z: -Math.PI / 2 });
  nose.name = 'Radome';
  const coneGeo = new THREE.ConeGeometry(R * 0.5, L * 0.18, 20);
  const cone = addMesh(group, coneGeo, paint, fid, true, { x: -L * 0.54 }, { z: Math.PI / 2 });
  cone.name = 'Tail cone';

  // Dorsal spine blends the canopy into the fuselage.
  addMesh(group, body(R * 0.3, L * 0.42, 12, 14), paint, fid, true, { x: -L * 0.06, y: R * 0.78 });
  addMesh(group, body(R * 0.26, L * 0.28, 10, 12), tailPaint, fid, true, { x: -L * 0.24, y: -R * 0.82 });

  // --- Wings embedded in the body, with blended roots. ---------------------
  if (wing) {
    const span = (wing.shape.span ?? 10) * s;
    const chord = (wing.shape.chord ?? 2) * s;
    const options = {
      span,
      chord,
      taper: wing.shape.taper ?? 0.45,
      sweepDeg: wing.shape.sweepDeg ?? 0,
      dihedralDeg: wing.shape.dihedralDeg ?? 3,
      thickness: wing.shape.thickness ?? 0.12
    };
    const wingX = L * 0.04;
    for (const side of [1, -1] as const) {
      const half = addMesh(
        group,
        wingHalf({ ...options, side }),
        wingPaint,
        wing.instanceId,
        true,
        { x: wingX, y: -R * 0.12 }
      );
      half.name = side > 0 ? 'Starboard wing' : 'Port wing';
      addMesh(
        group,
        rootFairing(span, chord, R, side),
        paint,
        wing.instanceId,
        true,
        { x: wingX, y: -R * 0.08 }
      );
      if (wing.shape.winglets) {
        addMesh(
          group,
          wingHalf({
            span: span * 0.13,
            chord: chord * 0.42,
            taper: 0.55,
            sweepDeg: options.sweepDeg + 28,
            dihedralDeg: 68,
            thickness: 0.08,
            side
          }),
          wingPaint,
          wing.instanceId,
          true,
          { x: wingX - chord * 0.28, y: Math.tan(options.dihedralDeg * DEG) * span * 0.5, z: side * span * 0.5 }
        );
      }
    }
    instanceIds.push(wing.instanceId);
  }

  // --- Tail emerging from the tail cone. -----------------------------------
  if (tail) {
    const span = (tail.shape.span ?? 5) * s;
    const chord = (tail.shape.chord ?? 1.2) * s;
    const layout = tail.shape.layout ?? 'conventional';
    const sweep = tail.shape.sweepDeg ?? 25;
    const tailX = -L * 0.4;
    const tailY = R * 0.18;

    if (layout === 'v-tail') {
      for (const side of [1, -1] as const) {
        const v = wingHalf({
          span: span * 0.95,
          chord,
          taper: 0.5,
          sweepDeg: sweep,
          dihedralDeg: 0,
          thickness: 0.1,
          side
        });
        v.rotateX(side * 40 * DEG);
        addMesh(group, v, tailPaint, tail.instanceId, true, { x: tailX, y: tailY });
      }
    } else {
      for (const side of [1, -1] as const) {
        addMesh(
          group,
          wingHalf({
            span,
            chord,
            taper: 0.5,
            sweepDeg: sweep,
            dihedralDeg: 5,
            thickness: 0.1,
            side
          }),
          tailPaint,
          tail.instanceId,
          true,
          { x: tailX, y: tailY }
        );
        addMesh(group, tailFairing(chord, R, side), paint, tail.instanceId, true, { x: tailX, y: tailY });
      }
      const finHeight = span * 0.68;
      const fin = wingHalf({
        span: finHeight * 2,
        chord: chord * 1.2,
        taper: 0.55,
        sweepDeg: sweep + 14,
        dihedralDeg: 0,
        thickness: 0.09,
        side: 1
      });
      fin.rotateX(Math.PI / 2);
      const finY = layout === 't-tail' ? R * 0.18 + finHeight * 0.62 : tailY + chord * 0.3;
      addMesh(group, fin, tailPaint, tail.instanceId, true, { x: tailX - chord * 0.28, y: finY });
      if (layout === 't-tail') {
        for (const side of [1, -1] as const) {
          addMesh(
            group,
            wingHalf({
              span: span * 0.72,
              chord: chord * 0.8,
              taper: 0.55,
              sweepDeg: sweep,
              dihedralDeg: 0,
              thickness: 0.09,
              side
            }),
            tailPaint,
            tail.instanceId,
            true,
            { x: tailX, y: finY + finHeight * 0.52 }
          );
        }
      }
    }
    instanceIds.push(tail.instanceId);
  }

  // --- Propulsion: buried for single engines, pylon-mounted for multiples. -
  if (engine) {
    const eLen = (engine.shape.length ?? 3) * s;
    const eRad = (engine.shape.radius ?? 0.6) * s;
    const count = engine.shape.count ?? 1;
    const eid = engine.instanceId;

    if (count <= 1) {
      addMesh(group, body(eRad * 1.1, eLen * 1.15, 18, 20, 0.1, 0.22), enginePaint, eid, true, {
        x: -L * 0.18,
        y: -R * 0.4
      });
      addMesh(group, new THREE.CylinderGeometry(eRad * 0.6, eRad * 0.85, eLen * 0.28, 20), dark, eid, false, {
        x: -L * 0.18 - eLen * 0.6,
        y: -R * 0.4
      }, { z: Math.PI / 2 });
      addMesh(group, new THREE.TorusGeometry(eRad * 0.92, eRad * 0.08, 8, 22), dark, eid, false, {
        x: -L * 0.18 + eLen * 0.5,
        y: -R * 0.4
      }, { y: Math.PI / 2 });
    } else {
      for (let i = 0; i < count; i += 1) {
        const z = (i - (count - 1) / 2) * (wing ? (wing.shape.span ?? 10) * s * 0.22 : eRad * 4);
        addMesh(group, body(eRad, eLen, 18, 20, 0.1, 0.25), enginePaint, eid, true, {
          x: L * 0.02,
          y: -R * 0.78,
          z
        });
        addMesh(group, new THREE.BoxGeometry(eLen * 0.42, R * 0.85, eRad * 0.22), paint, eid, true, {
          x: L * 0.02,
          y: -R * 0.42,
          z
        });
        addMesh(group, new THREE.TorusGeometry(eRad * 0.94, eRad * 0.08, 8, 22), dark, eid, false, {
          x: L * 0.02 + eLen * 0.5,
          y: -R * 0.78,
          z
        }, { y: Math.PI / 2 });
      }
    }
    instanceIds.push(eid);
  }

  // --- Canopy grown from the dorsal line. ----------------------------------
  if (canopy) {
    const cLen = (canopy.shape.length ?? 2.4) * s * 1.15;
    const cRad = (canopy.shape.radius ?? 0.7) * s * 0.9;
    addMesh(group, body(cRad, cLen, 16, 18, 0.28, 0.38), glass, canopy.instanceId, true, {
      x: L * 0.26,
      y: R * 0.62
    });
    addMesh(group, new THREE.BoxGeometry(cRad * 0.5, cRad * 0.9, cRad * 0.3), dark, canopy.instanceId, false, {
      x: L * 0.22,
      y: R * 0.5
    });
    instanceIds.push(canopy.instanceId);
  } else {
    // A plain aircraft still gets a cockpit blister.
    addMesh(group, body(R * 0.42, L * 0.16, 12, 16, 0.3, 0.4), glass, fid, true, {
      x: L * 0.26,
      y: R * 0.7
    });
  }

  // --- Landing gear with blended doors. ------------------------------------
  if (gear) {
    const count = gear.shape.count ?? 3;
    const bogie = gear.shape.bogie === true;
    const wr = 0.24 * s * (bogie ? 1.3 : 1);
    const tyre = new THREE.TorusGeometry(wr, wr * 0.36, 8, 16);
    const hub = new THREE.CylinderGeometry(wr * 0.44, wr * 0.44, wr * 0.3, 12);
    for (let i = 0; i < count; i += 1) {
      const nose = count === 3 && i === 0;
      const z = count === 1 ? 0 : (i - (count - 1) / 2) * 2.3 * s;
      const x = nose ? L * 0.32 : -L * 0.02;
      const leg = (bogie ? 1.7 : 1.45) * s;
      addMesh(group, new THREE.CylinderGeometry(0.07 * s, 0.07 * s, leg * 0.62, 10), dark, gear.instanceId, false, {
        x, y: -R - leg * 0.28, z
      });
      addMesh(group, new THREE.CylinderGeometry(0.045 * s, 0.045 * s, leg * 0.55, 10), enginePaint, gear.instanceId, false, {
        x, y: -R - leg * 0.76, z
      });
      addMesh(group, new THREE.BoxGeometry(0.12 * s, leg * 0.6, 0.8 * s), paint, gear.instanceId, true, {
        x: x - 0.14 * s, y: -R - leg * 0.3, z
      });
      const wheels = nose ? 1 : 2;
      for (let w = 0; w < wheels; w += 1) {
        const wz = z + (w - (wheels - 1) / 2) * wr * 1.6;
        const wheel = tag(new THREE.Mesh(tyre, dark), gear.instanceId, false);
        wheel.rotation.y = Math.PI / 2;
        wheel.position.set(x, -R - leg * 1.06, wz);
        group.add(wheel);
        const h = tag(new THREE.Mesh(hub, enginePaint), gear.instanceId, false);
        h.rotation.z = Math.PI / 2;
        h.position.copy(wheel.position);
        group.add(h);
      }
    }
    instanceIds.push(gear.instanceId);
  }

  // --- Internal systems, visible in cutaway. --------------------------------
  if (fuel) {
    const fLen = (fuel.shape.length ?? 2.5) * s;
    const fRad = (fuel.shape.radius ?? 0.45) * s;
    addMesh(group, body(fRad, fLen, 12, 14), dark, fuel.instanceId, false, { x: -L * 0.08 });
    for (const side of [1, -1] as const) {
      addMesh(group, body(fRad * 0.68, fLen * 1.2, 10, 12), dark, fuel.instanceId, false, {
        x: -L * 0.06,
        z: side * R * 1.5
      });
    }
    instanceIds.push(fuel.instanceId);
  }

  if (avionics) {
    const aLen = (avionics.shape.length ?? 0.9) * s;
    for (let i = 0; i < 3; i += 1) {
      addMesh(group, new THREE.BoxGeometry(aLen, aLen * 0.34, aLen * 0.55), dark, avionics.instanceId, false, {
        x: L * (0.14 - i * 0.04),
        y: -i * aLen * 0.38
      });
    }
    instanceIds.push(avionics.instanceId);
  }

  // Navigation lights: small, unmistakably aircraft details.
  if (wing) {
    const tipZ = (wing.shape.span ?? 10) * s * 0.5;
    addMesh(group, new THREE.SphereGeometry(0.045 * s, 8, 6), material(0x35c46a, true, 0.1), wing.instanceId ?? fid, true, {
      x: L * 0.02,
      z: tipZ
    });
    addMesh(group, new THREE.SphereGeometry(0.045 * s, 8, 6), material(0xe5484d, true, 0.1), wing.instanceId ?? fid, true, {
      x: L * 0.02,
      z: -tipZ
    });
  }

  return { group, instanceIds };
}
