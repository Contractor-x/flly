import * as THREE from 'three';
import {
  addPart,
  bogieAxleOffsets,
  seam,
  tint,
  type PartBuildContext,
  type PartShape
} from './shared.ts';

/**
 * Landing gear subsystem — a complete, retractable tricycle undercarriage.
 *
 * Geometry is informed by real airliner practice (Wikipedia: Landing_gear,
 * Oleo_strut, Tricycle_landing_gear, Bogie, Boeing_747#Design):
 *  - Tricycle layout: a steerable nose gear under the cockpit (+X) and main
 *    gears aft of the centre of gravity (-X), one per side of the fuselage.
 *  - Oleo-pneumatic shock strut: a chromed inner piston (carrying the axle)
 *    telescopes into an outer cylinder bolted to the airframe, with a gland /
 *    scraper collar at the sliding joint. Nitrogen is the spring, oil the damper.
 *  - Two hinged torque links ("scissors") stop the piston rotating while it
 *    strokes; a two-piece, over-centre drag brace takes fore/aft loads and
 *    folds to allow retraction.
 *  - Heavy aircraft use bogies: wheelsets carried in a frame on a pivot with a
 *    rocking beam so leading/trailing wheels share uneven runway loads. The
 *    Boeing 747 has four main legs, each a four-wheel bogie (2 axles x 2 tyres)
 *    plus a two-wheel nose gear; the A380 mixes four-wheel wing bogies with
 *    six-wheel fuselage bogies. `shape.bogie` selects the truck + rocking beam.
 *  - Retractable gear stows in a wheel well behind flush doors, so the well
 *    outline and swung-open doors are modelled as thin outer panels to make
 *    the retracted state legible in the cutaway view.
 *
 * Structural members are boxes / differing-radius collars with pin joints,
 * never plain cylinders standing in for struts. All meshes are created through
 * addPart (hydraulic lines use `seam`, which itself uses addPart).
 */

const UP = new THREE.Vector3(0, 1, 0);

interface GearMaterials {
  steel: THREE.Material;
  darkSteel: THREE.Material;
  chrome: THREE.Material;
  hydraulic: THREE.Material;
  accent: THREE.Material;
}

interface Leg {
  x: number;
  z: number;
  isNose: boolean;
  /** Taildragger layout: small aft tailwheel leg instead of a nose leg. */
  isTail?: boolean;
  bogie: boolean;
  bogieAxles?: number;
  s: number;
  /** Overall strut length (already scaled). */
  L: number;
  wheelRadius: number;
  wheelWidth: number;
}

function v(x: number, y: number, z: number): THREE.Vector3 {
  return new THREE.Vector3(x, y, z);
}

/** A rectangular (not round) structural member spanning two points. */
function member(
  group: THREE.Group,
  ctx: PartBuildContext,
  from: THREE.Vector3,
  to: THREE.Vector3,
  width: number,
  depth: number,
  material: THREE.Material,
  name: string
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = dir.length();
  const geometry = new THREE.BoxGeometry(width, Math.max(len, 1e-3), depth);
  const mesh = addPart(
    group,
    geometry,
    material,
    ctx,
    false,
    { x: (from.x + to.x) * 0.5, y: (from.y + to.y) * 0.5, z: (from.z + to.z) * 0.5 },
    undefined,
    name
  );
  if (len > 1e-4) mesh.quaternion.setFromUnitVectors(UP, dir.divideScalar(len));
  return mesh;
}

/** A round rod / actuator spanning two points (used only for actuators, not struts). */
function rod(
  group: THREE.Group,
  ctx: PartBuildContext,
  from: THREE.Vector3,
  to: THREE.Vector3,
  radius: number,
  material: THREE.Material,
  name: string
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = dir.length();
  const geometry = new THREE.CylinderGeometry(radius, radius, Math.max(len, 1e-3), 10);
  const mesh = addPart(
    group,
    geometry,
    material,
    ctx,
    false,
    { x: (from.x + to.x) * 0.5, y: (from.y + to.y) * 0.5, z: (from.z + to.z) * 0.5 },
    undefined,
    name
  );
  if (len > 1e-4) mesh.quaternion.setFromUnitVectors(UP, dir.divideScalar(len));
  return mesh;
}

/** A pin joint crossing a link: axis 'x' or 'z'. */
function pin(
  group: THREE.Group,
  ctx: PartBuildContext,
  at: THREE.Vector3,
  axis: 'x' | 'z',
  radius: number,
  length: number,
  material: THREE.Material,
  name: string
): THREE.Mesh {
  return addPart(
    group,
    new THREE.CylinderGeometry(radius, radius, length, 10),
    material,
    ctx,
    false,
    { x: at.x, y: at.y, z: at.z },
    axis === 'x' ? { z: Math.PI / 2 } : { x: Math.PI / 2 },
    name
  );
}

/** A collar / bushing whose axis is vertical (Y). */
function collar(
  group: THREE.Group,
  ctx: PartBuildContext,
  x: number,
  y: number,
  z: number,
  radius: number,
  height: number,
  material: THREE.Material,
  name: string
): THREE.Mesh {
  return addPart(
    group,
    new THREE.CylinderGeometry(radius, radius, height, 12),
    material,
    ctx,
    false,
    { x, y, z },
    undefined,
    name
  );
}

/** Thin outer panels describing the wheel well and its swung-open doors. */
function buildWell(group: THREE.Group, ctx: PartBuildContext, leg: Leg): void {
  const s = leg.s;
  const heavy = leg.bogie && !leg.isNose;
  const len = (heavy ? 2.7 : 1.75) * s;
  const wid = (heavy ? 2.0 : 1.45) * s;
  const y = 0.06 * leg.L;
  const t = 0.028 * s;
  const { x, z } = leg;

  // Wheel-well recess floor (a thin exterior panel so it fades in cutaway).
  addPart(
    group,
    new THREE.BoxGeometry(len, 0.012 * s, wid),
    ctx.trim,
    ctx,
    true,
    { x, y: y - 0.012 * s, z },
    undefined,
    'Wheel well recess'
  );
  // Door/well outline: four thin bars tracing the opening.
  for (const side of [-1, 1] as const) {
    addPart(
      group,
      new THREE.BoxGeometry(len, 0.022 * s, t),
      ctx.trim,
      ctx,
      true,
      { x, y, z: z + side * wid * 0.5 },
      undefined,
      'Wheel well outline'
    );
    addPart(
      group,
      new THREE.BoxGeometry(t, 0.022 * s, wid),
      ctx.trim,
      ctx,
      true,
      { x: x + side * len * 0.5, y, z },
      undefined,
      'Wheel well outline'
    );
  }
  // Two gear doors, hinged along the long edges and swung open (gear down).
  for (const side of [-1, 1] as const) {
    addPart(
      group,
      new THREE.BoxGeometry(len * 0.92, 0.02 * s, wid * 0.5),
      ctx.outer,
      ctx,
      true,
      {
        x,
        y: y - wid * 0.16,
        z: z + side * (wid * 0.52 + wid * 0.2)
      },
      { x: side * 0.95 },
      'Gear door (open)'
    );
  }
}

/** Build one complete leg: strut, scissors, drag brace, axle/wheels, lines, door. */
function buildLeg(group: THREE.Group, ctx: PartBuildContext, leg: Leg, m: GearMaterials): void {
  const { x, z, s, L, isNose } = leg;
  const axleY = -1.05 * L;
  const dz = z - 0.08 * s; // drag-brace plane, just aft of the strut
  const tz = z + 0.15 * s; // torque-link plane, outboard of the strut

  // --- Trunnion / airframe attach with a through-pin -----------------------
  collar(group, ctx, x, 0.02 * L, z, 0.13 * s, 0.20 * s, m.darkSteel, 'Trunnion housing');
  pin(group, ctx, v(x, 0.02 * L, z), 'z', 0.05 * s, 0.48 * s, m.chrome, 'Trunnion pin');
  for (const side of [-1, 1] as const) {
    collar(group, ctx, x, 0.02 * L, z + side * 0.24 * s, 0.07 * s, 0.035 * s, m.steel, 'Trunnion pin head');
  }

  // --- Oleo cylinder (outer, attached to airframe) -------------------------
  addPart(
    group,
    new THREE.CylinderGeometry(0.082 * s, 0.095 * s, 0.60 * L, 12),
    m.steel,
    ctx,
    false,
    { x, y: -0.30 * L, z },
    undefined,
    'Oleo cylinder'
  );
  collar(group, ctx, x, -0.60 * L, z, 0.108 * s, 0.11 * s, m.darkSteel, 'Gland / scraper collar');
  collar(group, ctx, x, -0.18 * L, z, 0.1 * s, 0.035 * s, m.accent, 'Cylinder band');

  // --- Chromed sliding piston (inner, carries the axle) --------------------
  addPart(
    group,
    new THREE.CylinderGeometry(0.056 * s, 0.056 * s, 0.52 * L, 12),
    m.chrome,
    ctx,
    false,
    { x, y: -0.78 * L, z },
    undefined,
    'Polished sliding piston'
  );
  collar(group, ctx, x, -1.0 * L, z, 0.087 * s, 0.15 * s, m.darkSteel, 'Axle housing');

  // --- Torque links: two hinged bars (scissors) on the outboard side -------
  const tqTop = v(x + 0.1 * s, -0.40 * L, tz);
  const tqKnee = v(x + 0.32 * s, -0.67 * L, tz);
  const tqBottom = v(x + 0.1 * s, -0.90 * L, tz);
  member(group, ctx, v(x, -0.40 * L, z + 0.09 * s), tqTop, 0.06 * s, 0.06 * s, m.darkSteel, 'Torque link lug');
  member(group, ctx, tqTop, tqKnee, 0.05 * s, 0.035 * s, m.steel, 'Upper torque link');
  member(group, ctx, tqKnee, tqBottom, 0.05 * s, 0.035 * s, m.steel, 'Lower torque link');
  pin(group, ctx, tqTop, 'z', 0.033 * s, 0.1 * s, m.chrome, 'Torque link upper pin');
  pin(group, ctx, tqKnee, 'z', 0.04 * s, 0.12 * s, m.chrome, 'Torque link knee pin');
  pin(group, ctx, tqBottom, 'z', 0.033 * s, 0.1 * s, m.chrome, 'Torque link lower pin');

  // --- Drag brace: two-piece over-centre brace, aft of the strut -----------
  const dgTop = v(x - 0.16 * s, -0.06 * L, dz);
  const dgKnee = v(x - 0.68 * s, -0.50 * L, dz);
  const dgBottom = v(x - 0.12 * s, -0.93 * L, dz);
  member(group, ctx, dgTop, dgKnee, 0.075 * s, 0.06 * s, m.steel, 'Upper drag brace');
  member(group, ctx, dgKnee, dgBottom, 0.075 * s, 0.06 * s, m.steel, 'Lower drag brace');
  pin(group, ctx, dgTop, 'z', 0.045 * s, 0.14 * s, m.chrome, 'Drag brace upper pin');
  pin(group, ctx, dgKnee, 'z', 0.05 * s, 0.16 * s, m.chrome, 'Drag brace knee pin');
  pin(group, ctx, dgBottom, 'z', 0.045 * s, 0.14 * s, m.chrome, 'Drag brace lower pin');
  // Over-centre lock link + retract actuator riding the brace.
  const lockEnd = v(x - 0.34 * s, -0.28 * L, dz);
  member(group, ctx, dgKnee, lockEnd, 0.035 * s, 0.04 * s, m.darkSteel, 'Drag brace downlock link');
  pin(group, ctx, lockEnd, 'z', 0.03 * s, 0.12 * s, m.chrome, 'Downlock pin');
  rod(
    group,
    ctx,
    v(x - 0.22 * s, -0.14 * L, dz),
    v(x - 0.52 * s, -0.38 * L, dz),
    0.035 * s,
    m.chrome,
    'Retract actuator piston'
  );

  // --- Axle(s) and wheels --------------------------------------------------
  const track = leg.wheelRadius * 1.05; // half track for twin wheels
  if (leg.bogie && !isNose) {
    // Heavy main gear: bogie truck (2 axles = 4 tyres, 3 = 6 tyres on the
    // 777 class) on a rocking beam. Offsets come from bogieAxleOffsets(),
    // shared with wheels.ts so tyres sit on these axles.
    const pivotY = axleY + 0.18 * s;
    const axleOffsets = bogieAxleOffsets(leg.bogieAxles, s);
    const frontX = x + axleOffsets[0]!;
    const rearX = x + axleOffsets[axleOffsets.length - 1]!;
    const truckY = axleY + 0.04 * s;

    collar(group, ctx, x, pivotY, z, 0.1 * s, 0.18 * s, m.darkSteel, 'Bogie pivot housing');
    pin(group, ctx, v(x, pivotY, z), 'z', 0.055 * s, 0.62 * s, m.chrome, 'Bogie pivot pin');
    rod(group, ctx, v(x, -1.0 * L, z), v(x, truckY + 0.05 * s, z), 0.035 * s, m.chrome, 'Bogie damper');

    // Rocking beam: pivots at the truck centre so leading/trailing wheels share load.
    member(
      group,
      ctx,
      v(frontX, truckY + 0.07 * s, z),
      v(rearX, truckY + 0.07 * s, z),
      0.11 * s,
      0.16 * s,
      m.steel,
      'Bogie rocking beam'
    );
    for (const side of [-1, 1] as const) {
      const fz = z + side * track;
      member(
        group,
        ctx,
        v(frontX, truckY, fz),
        v(rearX, truckY, fz),
        0.06 * s,
        0.06 * s,
        m.darkSteel,
        'Bogie side frame'
      );
    }
    for (const offset of axleOffsets) {
      addPart(
        group,
        new THREE.CylinderGeometry(0.05 * s, 0.05 * s, 2 * track + leg.wheelWidth, 10),
        m.darkSteel,
        ctx,
        false,
        { x: x + offset, y: truckY, z },
        { x: Math.PI / 2 },
        'Bogie axle'
      );
      // Wheels are built by buildWheels() using these same axle centres, so
      // each axle carries exactly one set of tyres (no duplicate wheel sets).
    }
  } else {
    // Simple gear: one axle. Nose = single/twin wheels, main = twin wheels.
    const wheelZs = leg.isTail
      ? [z]
      : isNose
        ? (leg.bogie ? [z - track * 0.62, z + track * 0.62] : [z])
        : [z - track, z + track];
    const span = (wheelZs[wheelZs.length - 1]! - wheelZs[0]!) + leg.wheelWidth * 1.5;
    addPart(
      group,
      new THREE.CylinderGeometry(0.05 * s, 0.05 * s, Math.max(span, leg.wheelWidth), 10),
      m.darkSteel,
      ctx,
      false,
      { x, y: axleY, z },
      { x: Math.PI / 2 },
      leg.isTail ? 'Tailwheel axle' : isNose ? 'Nose axle' : 'Main axle'
    );
    // Wheels are built by buildWheels() at these same axle centres; keeping
    // the axle here ensures the strut and the tyres line up as one assembly.
  }

  // --- Nose-gear steering: collar, bearing, tie rods and actuator ----------
  if (isNose) {
    collar(group, ctx, x, -0.1 * L, z, 0.145 * s, 0.16 * s, m.accent, 'Steering collar');
    collar(group, ctx, x, -0.2 * L, z, 0.12 * s, 0.05 * s, m.darkSteel, 'Steering bearing');
    for (const side of [-1, 1] as const) {
      const sy = z + side * 0.2 * s;
      rod(group, ctx, v(x, -0.14 * L, sy), v(x, -0.84 * L, sy), 0.022 * s, m.chrome, 'Steering tie rod');
      pin(group, ctx, v(x, -0.14 * L, sy), 'x', 0.028 * s, 0.1 * s, m.steel, 'Steering rod upper pin');
      pin(group, ctx, v(x, -0.84 * L, sy), 'x', 0.028 * s, 0.1 * s, m.steel, 'Steering rod lower pin');
    }
    addPart(
      group,
      new THREE.CylinderGeometry(0.045 * s, 0.045 * s, 0.5 * s, 10),
      m.darkSteel,
      ctx,
      false,
      { x: x - 0.24 * s, y: -0.14 * L, z },
      { z: Math.PI / 2 },
      'Nose steering actuator'
    );
  }

  // --- Hydraulic lines (thin raised seams using `seam`) --------------------
  seam(group, ctx, v(x + 0.07 * s, -0.06 * L, z + 0.1 * s), v(x + 0.07 * s, -0.56 * L, z + 0.1 * s), 0.013 * s, m.hydraulic, 'Oleo hydraulic line');
  seam(group, ctx, v(x + 0.07 * s, -0.56 * L, z + 0.1 * s), v(x + 0.13 * s, -0.9 * L, z + 0.1 * s), 0.013 * s, m.hydraulic, 'Brake hydraulic line');
  seam(group, ctx, v(x - 0.14 * s, -0.12 * L, dz - 0.04 * s), v(x - 0.5 * s, -0.4 * L, dz - 0.04 * s), 0.011 * s, m.hydraulic, 'Retract line');

  // --- Gear door panel on the strut + wheel well / door outline ------------
  addPart(
    group,
    new THREE.BoxGeometry(0.035 * s, 0.55 * L, 0.52 * s),
    ctx.outer,
    ctx,
    true,
    { x: x - 0.16 * s, y: -0.5 * L, z },
    { z: -0.12 },
    'Strut gear door'
  );
  buildWell(group, ctx, leg);
}

export function buildLandingGear(shape: PartShape, ctx: PartBuildContext): THREE.Group {
  const group = new THREE.Group();
  const s = ctx.scale;
  const count = Math.max(1, shape.count ?? 3);
  const bogie = shape.bogie === true;
  const heavy = bogie; // heavy-aircraft proportions for bogie-equipped gear

  const m: GearMaterials = {
    steel: tint(0x7d8794, false, 0.78),
    darkSteel: tint(0x404751, false, 0.68),
    chrome: tint(0xd7dde3, false, 0.96),
    hydraulic: tint(0x6d7f8d, false, 0.6),
    accent: tint(0x3a7ca5, false, 0.6)
  };

  const L = (heavy ? 1.9 : 1.5) * s;
  const wheelRadius = (heavy ? 0.32 : 0.26) * s;
  const wheelWidth = (heavy ? 0.24 : 0.19) * s;
  const noseX = (heavy ? 4.0 : 3.3) * s;
  const mainX = (heavy ? -0.9 : -0.6) * s;
  const spacing = (heavy ? 2.9 : 2.4) * s;

  if (shape.gearLayout === 'taildragger') {
    // Classic layout: mains ahead of the centre of gravity (they take the
    // landing load and pitch the aircraft nose-up) plus a small tailwheel.
    // Legs mirror buildWheels() exactly: mains use the standard L/axleY,
    // the tail leg uses a shorter strut (L*0.55) and a smaller wheel.
    for (const side of [1, -1] as const) {
      buildLeg(
        group,
        ctx,
        {
          x: 1.3 * s,
          z: side * spacing * 0.52,
          isNose: false,
          bogie: false,
          s,
          L,
          wheelRadius,
          wheelWidth
        },
        m
      );
    }
    buildLeg(
      group,
      ctx,
      {
        x: -3.3 * s,
        z: 0,
        isNose: false,
        isTail: true,
        bogie: false,
        s,
        L: L * 0.55,
        wheelRadius: wheelRadius * 0.55,
        wheelWidth: wheelWidth * 0.7
      },
      m
    );
    return group;
  }

  const mains = count - 1;
  for (let i = 0; i < count; i += 1) {
    // With 2+ legs the first is the steerable nose gear; the rest are mains.
    const isNose = count >= 2 && i === 0;
    const x = isNose ? noseX : mainX;
    let z: number;
    if (count === 1) {
      z = 0;
    } else if (isNose) {
      z = 0;
    } else {
      const mainIndex = i - 1;
      z = (mainIndex - (mains - 1) / 2) * spacing;
    }
    buildLeg(
      group,
      ctx,
      { x, z, isNose, bogie, bogieAxles: shape.bogieAxles, s, L, wheelRadius, wheelWidth },
      m
    );
  }

  return group;
}
