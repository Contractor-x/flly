import * as THREE from 'three';
import { addPart, seam, tint, loft, type PartBuildContext, type PartShape } from './shared.ts';

/**
 * Internal fuselage structure — the semi-monocoque "skeleton" that a cutaway
 * exposes once the outer skin fades to transparent.
 *
 * Research basis (Wikipedia: Airframe, Fuselage, Monocoque, Former, Longeron,
 * Wingbox, Rear pressure bulkhead / Bulkhead):
 *
 *  - Modern metal aircraft use semi-monocoque construction: a thin stressed
 *    skin is stiffened by transverse *formers / frames* (bulkheads) and by
 *    longitudinal *stringers / longerons*. The skin carries shear and the
 *    hoop/longitudinal tension of pressurisation; stringers carry most of the
 *    bending moment as axial load; frames hold the cross-section shape and
 *    distribute concentrated loads.
 *  - A typical fuselage has a series of frames from nose cone to empennage,
 *    perpendicular to the longitudinal axis. Their job is to establish shape
 *    and reduce the unsupported column length of the stringers (buckling).
 *  - Stringers run longitudinally, attached to the formers. Longerons are the
 *    few large members; stringers are the numerous small ones, both following
 *    the fuselage contour.
 *  - The wingbox is the primary load-carrying wing structure: forward and aft
 *    spars plus upper/lower skins form a box that continues through the
 *    fuselage as the *centre wingbox* — the structural core of the aircraft.
 *  - The pressurised cabin is closed at each end by a pressure bulkhead; the
 *    aft one is a robust ring/web near the tail cone.
 *
 * Coordinate convention (matches parametricGeometry.body): nose +X, tail -X,
 * Y up, Z lateral. Cross-section is an ellipse: y = r, z = 0.94 * r.
 * Every mesh is tagged outer:false so it survives the cutaway as solid metal.
 */

const NOSE_FRACTION = 0.16;
const TAIL_FRACTION = 0.24;
const Z_SQUASH = 0.94;

type Pt = { x: number; y: number; z: number };

/** Radial profile of the outer skin, as a fraction of `radius` (see body()). */
function contour(f: number): number {
  const q = Math.min(1, Math.max(0, f));
  if (q < NOSE_FRACTION) {
    return 0.04 + 0.96 * Math.sin((q / NOSE_FRACTION) * Math.PI * 0.5) ** 1.7;
  }
  if (q > 1 - TAIL_FRACTION) {
    return 0.03 + 0.97 * Math.sin(((1 - q) / TAIL_FRACTION) * Math.PI * 0.5) ** 1.5;
  }
  return 1;
}

/** A point on the (inset) fuselage ellipse at longitudinal station f. */
function ellipsePoint(f: number, radius: number, angle: number, inset: number, x: number): THREE.Vector3 {
  const r = radius * contour(f) * inset;
  return new THREE.Vector3(x, Math.cos(angle) * r, Math.sin(angle) * r * Z_SQUASH);
}

/**
 * A TorusGeometry rotated into the YZ plane (its axis is the fuselage X axis)
 * and squashed in Z into the same ellipse as the skin. The torus is hollow, so
 * the cutaway viewer can see straight down the fuselage through every frame.
 */
function frameGeometry(major: number, tube: number): THREE.BufferGeometry {
  const geometry = new THREE.TorusGeometry(major, tube, 6, 28);
  geometry.rotateY(Math.PI / 2);
  geometry.scale(1, 1, Z_SQUASH);
  return geometry;
}

/**
 * A thin rectangular bar lofted along X at a fixed circumferential angle.
 * Its section stays aligned with the ellipse's radial/tangential directions,
 * so the stringer hugs the tapering fuselage contour like a real longeron.
 */
function stringerGeometry(
  radius: number,
  angle: number,
  fromF: number,
  toF: number,
  length: number,
  inset: number
): THREE.BufferGeometry {
  const steps = 16;
  const ny = Math.cos(angle);
  const nz = Math.sin(angle) / Z_SQUASH;
  const nLen = Math.hypot(ny, nz);
  const uy = ny / nLen;
  const uz = nz / nLen;
  const ty = -Math.sin(angle);
  const tz = Z_SQUASH * Math.cos(angle);
  const tLen = Math.hypot(ty, tz);
  const vy = ty / tLen;
  const vz = tz / tLen;
  const halfRadial = Math.max(0.006, radius * 0.02);
  const halfTangent = Math.max(0.008, radius * 0.028);

  const rings: Pt[][] = [];
  for (let s = 0; s <= steps; s += 1) {
    const f = fromF + (toF - fromF) * (s / steps);
    const x = (0.5 - f) * length;
    const c = ellipsePoint(f, radius, angle, inset, x);
    rings.push([
      { x, y: c.y + halfRadial * uy + halfTangent * vy, z: c.z + halfRadial * uz + halfTangent * vz },
      { x, y: c.y + halfRadial * uy - halfTangent * vy, z: c.z + halfRadial * uz - halfTangent * vz },
      { x, y: c.y - halfRadial * uy - halfTangent * vy, z: c.z - halfRadial * uz - halfTangent * vz },
      { x, y: c.y - halfRadial * uy + halfTangent * vy, z: c.z - halfRadial * uz + halfTangent * vz }
    ]);
  }
  return loft(rings, true);
}

export function buildFuselageStructure(shape: PartShape, ctx: PartBuildContext): THREE.Group {
  const group = new THREE.Group();
  const s = ctx.scale;
  const length = (shape.length ?? 15) * s;
  const radius = (shape.radius ?? 0.8) * s;

  // Structural aluminium shades, tagged internal so the cutaway keeps them solid.
  const frameMat = tint(0x8899a6, false, 0.62);
  const bulkheadMat = tint(0x647683, false, 0.7);
  const braceRadius = Math.max(0.005, radius * 0.012);

  // ---- 1. Transverse frames / formers (bulkhead rings) ----------------------
  // Ten elliptical rings spaced from the nose cone to the tail cone. They are
  // inset slightly from the skin and follow its tapering contour.
  const frameCount = 10;
  const frameTube = Math.max(0.008, radius * 0.022);
  const frames: { x: number; f: number; r: number }[] = [];
  for (let i = 0; i < frameCount; i += 1) {
    const f = 0.1 + (0.8 * i) / (frameCount - 1);
    const x = (0.5 - f) * length;
    const r = radius * contour(f) * 0.9;
    frames.push({ x, f, r });
    addPart(group, frameGeometry(r, frameTube), frameMat, ctx, false, { x }, undefined, `Frame ${i + 1}`);
  }

  // A few frames carry radial web spokes — full bulkheads rather than simple
  // formers (like the exposed frames of an F-16 with its engine removed).
  for (const index of [2, 5, 8]) {
    const frame = frames[index]!;
    for (let k = 0; k < 6; k += 1) {
      const angle = (k / 6) * Math.PI * 2;
      const rim = ellipsePoint(frame.f, radius, angle, 0.88, frame.x);
      seam(group, ctx, new THREE.Vector3(frame.x, 0, 0), rim, braceRadius, ctx.inner, 'Bulkhead web spoke');
    }
  }

  // ---- 2. Longitudinal stringers ------------------------------------------
  // Twelve thin bars at even circumferential angles, running nose-to-tail.
  const stringerCount = 12;
  for (let i = 0; i < stringerCount; i += 1) {
    const angle = (i / stringerCount) * Math.PI * 2;
    addPart(
      group,
      stringerGeometry(radius, angle, 0.08, 0.93, length, 0.86),
      ctx.inner,
      ctx,
      false,
      undefined,
      undefined,
      `Stringer ${i + 1}`
    );
  }

  // ---- 3. Wing carry-through (centre wing) box ----------------------------
  // Front/aft spar caps and upper/lower chords form a rectangular box that
  // spans Z through the fuselage centre section, with rib frames and X-braces.
  const boxHalfZ = radius * 1.1;
  const boxHalfX = radius * 1.05;
  const boxHalfY = radius * 0.42;
  const rail = Math.max(0.012, radius * 0.055);
  const boxStations = [-boxHalfZ, -boxHalfZ * 0.5, 0, boxHalfZ * 0.5, boxHalfZ];

  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      addPart(
        group,
        new THREE.BoxGeometry(rail, rail, 2 * boxHalfZ),
        ctx.inner,
        ctx,
        false,
        { x: sx * boxHalfX, y: sy * boxHalfY },
        undefined,
        'Wing box spar cap'
      );
    }
  }

  for (const z of boxStations) {
    addPart(
      group,
      new THREE.BoxGeometry(2 * boxHalfX, rail * 1.2, rail * 1.2),
      frameMat,
      ctx,
      false,
      { y: boxHalfY, z },
      undefined,
      'Wing box upper chord'
    );
    addPart(
      group,
      new THREE.BoxGeometry(2 * boxHalfX, rail * 1.2, rail * 1.2),
      frameMat,
      ctx,
      false,
      { y: -boxHalfY, z },
      undefined,
      'Wing box lower chord'
    );
    for (const sx of [-1, 1]) {
      addPart(
        group,
        new THREE.BoxGeometry(rail * 1.2, 2 * boxHalfY, rail * 1.2),
        frameMat,
        ctx,
        false,
        { x: sx * boxHalfX, z },
        undefined,
        'Wing box spar web'
      );
    }
  }

  for (let i = 0; i < boxStations.length - 1; i += 1) {
    const z0 = boxStations[i]!;
    const z1 = boxStations[i + 1]!;
    for (const sx of [-1, 1]) {
      seam(group, ctx, new THREE.Vector3(sx * boxHalfX, boxHalfY, z0), new THREE.Vector3(sx * boxHalfX, -boxHalfY, z1), rail * 0.5, ctx.inner, 'Wing box brace');
      seam(group, ctx, new THREE.Vector3(sx * boxHalfX, -boxHalfY, z0), new THREE.Vector3(sx * boxHalfX, boxHalfY, z1), rail * 0.5, ctx.inner, 'Wing box brace');
    }
    for (const sy of [-1, 1]) {
      seam(group, ctx, new THREE.Vector3(-boxHalfX, sy * boxHalfY, z0), new THREE.Vector3(boxHalfX, sy * boxHalfY, z1), rail * 0.5, ctx.inner, 'Wing box brace');
      seam(group, ctx, new THREE.Vector3(boxHalfX, sy * boxHalfY, z0), new THREE.Vector3(-boxHalfX, sy * boxHalfY, z1), rail * 0.5, ctx.inner, 'Wing box brace');
    }
  }

  // ---- 4. Cockpit floor beam ----------------------------------------------
  // A framed deck in the forward fuselage with two longerons, crossbeams and
  // under-floor diagonal bracing.
  const floorX = length * 0.3;
  const floorY = -radius * 0.38;
  const floorLen = length * 0.16;
  const floorHalfZ = radius * 0.72;
  addPart(
    group,
    new THREE.BoxGeometry(floorLen, Math.max(0.006, radius * 0.03), 2 * floorHalfZ),
    frameMat,
    ctx,
    false,
    { x: floorX, y: floorY },
    undefined,
    'Cockpit floor deck'
  );
  for (const sz of [-1, 1]) {
    addPart(
      group,
      new THREE.BoxGeometry(floorLen * 1.05, radius * 0.06, radius * 0.06),
      ctx.inner,
      ctx,
      false,
      { x: floorX, y: floorY - radius * 0.04, z: sz * floorHalfZ * 0.9 },
      undefined,
      'Cockpit floor beam'
    );
    seam(
      group,
      ctx,
      new THREE.Vector3(floorX - floorLen * 0.5, floorY, sz * floorHalfZ * 0.85),
      new THREE.Vector3(floorX + floorLen * 0.5, floorY - radius * 0.32, sz * floorHalfZ * 0.5),
      braceRadius,
      ctx.inner,
      'Cockpit floor brace'
    );
  }
  for (const dx of [-floorLen * 0.5, floorLen * 0.5]) {
    addPart(
      group,
      new THREE.BoxGeometry(radius * 0.06, radius * 0.06, 2 * floorHalfZ),
      ctx.inner,
      ctx,
      false,
      { x: floorX + dx, y: floorY - radius * 0.04 },
      undefined,
      'Cockpit floor crossbeam'
    );
  }

  // ---- 5. Rear pressure bulkhead ------------------------------------------
  // A thick ring with a thin sealed web and radial stiffeners near the tail —
  // the airtight wall that closes the pressurised cabin.
  const bulkheadF = 0.84;
  const bulkheadX = (0.5 - bulkheadF) * length;
  const bulkheadR = radius * contour(bulkheadF) * 0.9;
  addPart(
    group,
    frameGeometry(bulkheadR, Math.max(0.018, radius * 0.07)),
    bulkheadMat,
    ctx,
    false,
    { x: bulkheadX },
    undefined,
    'Rear pressure bulkhead'
  );
  addPart(
    group,
    new THREE.CylinderGeometry(bulkheadR * 0.93, bulkheadR * 0.93, Math.max(0.008, radius * 0.018), 20),
    ctx.inner,
    ctx,
    false,
    { x: bulkheadX },
    { z: Math.PI / 2 },
    'Pressure bulkhead web'
  );
  for (let k = 0; k < 8; k += 1) {
    const angle = (k / 8) * Math.PI * 2;
    const rim = ellipsePoint(bulkheadF, radius, angle, 0.83, bulkheadX);
    seam(group, ctx, new THREE.Vector3(bulkheadX, 0, 0), rim, braceRadius, frameMat, 'Bulkhead stiffener');
  }

  // ---- 6. Diagonal fuselage truss braces -----------------------------------
  // Sparse helical diagonals between selected frames triangulate the skeleton
  // against racking loads while leaving the interior open to view.
  for (const index of [1, 4, 7]) {
    const first = frames[index]!;
    const second = frames[index + 1]!;
    for (let k = 0; k < 4; k += 1) {
      const angle = (k / 4) * Math.PI * 2 + Math.PI / 8;
      const from = ellipsePoint(first.f, radius, angle, 0.87, first.x);
      const to = ellipsePoint(second.f, radius, angle + Math.PI / 6, 0.87, second.x);
      seam(group, ctx, from, to, braceRadius, ctx.inner, 'Fuselage diagonal brace');
    }
  }

  return group;
}
