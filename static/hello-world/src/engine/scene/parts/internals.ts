import * as THREE from 'three';
import { addPart, seam, tint, body, loft, type PartBuildContext, type PartShape } from './shared.ts';

/**
 * Internal systems cutaway: fuel, avionics, hydraulics, engine core and
 * actuators, arranged around the origin with the aircraft nose toward +X.
 *
 * The geometry mirrors real aircraft practice gathered from cutaway diagrams:
 *  - a centre (fuselage/wing-box) tank feeding two wing tanks through bent
 *    cross-feed / transfer pipes, with riveted seam bands on each tank shell
 *    (integral "wet wing" and rigid removable tank construction);
 *  - a rack of stacked, ARINC-style line-replaceable units (LRUs) with front
 *    connectors and cooling grilles, seated in an avionics bay under the flightdeck;
 *  - colour-coded hydraulic lines (green / yellow / blue, as on modern airliners)
 *    threaded through the bay with several routed bends;
 *  - an axial compressor: a central shaft carrying staged rotor discs of
 *    decreasing radius, capped by a fan face with a nose-bullet spinner;
 *  - hydraulic actuator cylinders with extending rods and clevis eyes that
 *    would drive flight-control surfaces (aileron / elevator / rudder).
 *
 * Every mesh is added with `outer: false` so it stays solid when the exterior
 * skin is faded by the cutaway view.
 */

interface Palette {
  tank: THREE.MeshStandardMaterial;
  band: THREE.MeshStandardMaterial;
  pipe: THREE.MeshStandardMaterial;
  frame: THREE.MeshStandardMaterial;
  lru: THREE.MeshStandardMaterial;
  panel: THREE.MeshStandardMaterial;
  grille: THREE.MeshStandardMaterial;
  led: THREE.MeshStandardMaterial;
  line: THREE.MeshStandardMaterial[];
  barrel: THREE.MeshStandardMaterial;
  rod: THREE.MeshStandardMaterial;
  disc: THREE.MeshStandardMaterial;
  blade: THREE.MeshStandardMaterial;
  spinner: THREE.MeshStandardMaterial;
}

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

const vec = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** Ogive nose bullet / fan spinner lofted along +X, reused via `addPart`. */
function spinnerGeometry(radius: number, length: number): THREE.BufferGeometry {
  const rings: { x: number; y: number; z: number }[][] = [];
  const sides = 12;
  const steps = 4;
  for (let i = 0; i <= steps; i += 1) {
    const f = i / steps;
    const x = f * length;
    const r = radius * Math.sqrt(Math.max(0, 1 - f)) + 0.001;
    const ring: { x: number; y: number; z: number }[] = [];
    for (let j = 0; j < sides; j += 1) {
      const a = (j / sides) * Math.PI * 2;
      ring.push({ x, y: Math.cos(a) * r, z: Math.sin(a) * r });
    }
    rings.push(ring);
  }
  return loft(rings);
}

/** Centre fuselage tank plus two rounded wing tanks joined by bent transfer pipes. */
function buildFuel(
  group: THREE.Group,
  ctx: PartBuildContext,
  L: number,
  R: number,
  p: Palette
): void {
  const xC = -L * 0.06;
  const yC = -R * 1.9;
  const centreR = R * 0.86;
  const centreLen = L * 0.42;

  addPart(
    group,
    body(centreR, centreLen, 14, 16),
    p.tank,
    ctx,
    false,
    { x: xC, y: yC, z: 0 },
    undefined,
    'Centre fuselage fuel tank'
  );

  // Riveted seam bands around the rounded shell.
  for (const f of [-0.18, 0, 0.18]) {
    addPart(
      group,
      new THREE.TorusGeometry(centreR * 0.97, R * 0.035, 6, 18),
      p.band,
      ctx,
      false,
      { x: xC + f * centreLen, y: yC, z: 0 },
      { y: Math.PI / 2 },
      'Fuel tank seam band'
    );
  }

  const wingZ = L * 0.33;
  const pipeR = Math.max(0.012, R * 0.045);
  for (const side of [1, -1] as const) {
    const wr = R * 0.6;
    const wl = L * 0.36;
    const wz = side * wingZ;
    const wy = yC + R * 0.5;
    const wx = xC - L * 0.02;

    addPart(
      group,
      body(wr, wl, 12, 14),
      p.tank,
      ctx,
      false,
      { x: wx, y: wy, z: wz },
      undefined,
      side === 1 ? 'Right wing fuel tank' : 'Left wing fuel tank'
    );

    for (const f of [-0.16, 0.16]) {
      addPart(
        group,
        new THREE.TorusGeometry(wr * 0.97, R * 0.028, 6, 16),
        p.band,
        ctx,
        false,
        { x: wx + f * wl, y: wy, z: wz },
        { y: Math.PI / 2 },
        'Wing tank seam band'
      );
    }

    // Cross-feed / transfer line: two seam segments make a visible bend outboard.
    const start = vec(xC, yC, side * centreR * 0.7);
    const bend = vec(wx, yC + R * 0.25, side * wingZ * 0.45);
    const end = vec(wx, wy, side * (wingZ - wr * 0.4));
    seam(group, ctx, start, bend, pipeR, p.pipe, 'Fuel transfer pipe');
    seam(group, ctx, bend, end, pipeR, p.pipe, 'Fuel transfer pipe');
  }
}

/** Stack of rack-mounted LRUs with front panels, connectors and cooling grilles. */
function buildAvionics(
  group: THREE.Group,
  ctx: PartBuildContext,
  L: number,
  R: number,
  p: Palette
): void {
  const bx = L * 0.3;
  const by = R * 2.55;
  const bw = L * 0.13;
  const bd = R * 1.7;
  const bh = R * 0.52;
  const gap = R * 0.16;
  const count = 4;
  const totalH = count * bh + (count - 1) * gap;
  const bottom = by - totalH / 2;

  // Open rack: two side posts and top / bottom cross members.
  for (const side of [1, -1] as const) {
    addPart(
      group,
      new THREE.BoxGeometry(bw * 1.15, totalH + R * 0.3, R * 0.09),
      p.frame,
      ctx,
      false,
      { x: bx, y: by, z: side * (bd / 2 + R * 0.12) },
      undefined,
      'Avionics rack rail'
    );
  }
  for (const sign of [1, -1] as const) {
    addPart(
      group,
      new THREE.BoxGeometry(bw * 1.15, R * 0.08, bd + R * 0.3),
      p.frame,
      ctx,
      false,
      { x: bx, y: by + sign * (totalH / 2 + R * 0.12), z: 0 },
      undefined,
      'Avionics rack cross member'
    );
  }

  const frontX = bx + bw / 2 + R * 0.012;
  for (let i = 0; i < count; i += 1) {
    const y = bottom + bh / 2 + i * (bh + gap);

    addPart(
      group,
      new THREE.BoxGeometry(bw, bh, bd),
      p.lru,
      ctx,
      false,
      { x: bx, y, z: 0 },
      undefined,
      `Avionics LRU ${i + 1}`
    );

    // Front-panel faceplate (faces +X, the nose).
    addPart(
      group,
      new THREE.BoxGeometry(R * 0.03, bh * 0.86, bd * 0.92),
      p.panel,
      ctx,
      false,
      { x: frontX, y, z: 0 },
      undefined,
      'LRU front panel'
    );

    // Cooling grille: a bank of vertical slats across the panel.
    const slats = 5;
    for (let k = 0; k < slats; k += 1) {
      const gz = -bd * 0.34 + (k / (slats - 1)) * bd * 0.68;
      addPart(
        group,
        new THREE.BoxGeometry(R * 0.045, bh * 0.5, R * 0.03),
        p.grille,
        ctx,
        false,
        { x: frontX + R * 0.025, y, z: gz },
        undefined,
        'LRU cooling grille'
      );
    }

    // Front-panel detail: two connectors and a status LED.
    for (const dz of [-bd * 0.39, bd * 0.39]) {
      addPart(
        group,
        new THREE.BoxGeometry(R * 0.06, R * 0.08, R * 0.07),
        p.band,
        ctx,
        false,
        { x: frontX + R * 0.03, y, z: dz },
        undefined,
        'LRU connector'
      );
    }
    addPart(
      group,
      new THREE.BoxGeometry(R * 0.035, R * 0.035, R * 0.035),
      p.led,
      ctx,
      false,
      { x: frontX + R * 0.04, y: y + bh * 0.3, z: 0 },
      undefined,
      'LRU status lamp'
    );
  }
}

/** Axial compressor: shaft, staged discs of decreasing radius, fan face and spinner. */
function buildEngine(
  group: THREE.Group,
  ctx: PartBuildContext,
  L: number,
  R: number,
  p: Palette
): void {
  const ex = -L * 0.02;
  const ey = R * 0.25;
  const ez = 0;
  const shaftLen = L * 0.5;

  // Central shaft, aligned with +X.
  addPart(
    group,
    new THREE.CylinderGeometry(R * 0.1, R * 0.1, shaftLen, 12),
    p.disc,
    ctx,
    false,
    { x: ex - L * 0.03, y: ey, z: ez },
    { z: Math.PI / 2 },
    'Compressor shaft'
  );

  const stages = 6;
  const fanR = R * 1.05;
  for (let i = 0; i < stages; i += 1) {
    const f = i / (stages - 1);
    const sx = ex + L * 0.13 - f * (L * 0.34);
    const sr = fanR * (1 - 0.5 * f); // radius tapers toward the aft (HP) stages
    const hub = sr * 0.34;

    addPart(
      group,
      new THREE.CylinderGeometry(hub, hub, R * 0.1, 16),
      p.disc,
      ctx,
      false,
      { x: sx, y: ey, z: ez },
      { z: Math.PI / 2 },
      `Compressor stage ${i + 1} disc`
    );

    const blades = 12;
    for (let b = 0; b < blades; b += 1) {
      const a = (b / blades) * Math.PI * 2 + f * 0.25;
      const len = sr - hub;
      const blade = new THREE.BoxGeometry(R * 0.09, len, R * 0.035);
      blade.translate(0, hub + len / 2, 0);
      addPart(
        group,
        blade,
        p.blade,
        ctx,
        false,
        { x: sx, y: ey, z: ez },
        { x: a },
        `Stage ${i + 1} rotor blade`
      );
    }
  }

  // Fan face at the front (+X end) with a large-bladed fan and nose bullet.
  const fanX = ex + L * 0.2;
  const hubR = R * 0.34;
  addPart(
    group,
    new THREE.CylinderGeometry(hubR, hubR, R * 0.16, 18),
    p.disc,
    ctx,
    false,
    { x: fanX, y: ey, z: ez },
    { z: Math.PI / 2 },
    'Fan hub'
  );

  const fanBlades = 16;
  for (let b = 0; b < fanBlades; b += 1) {
    const a = (b / fanBlades) * Math.PI * 2;
    const len = R * 0.72;
    const blade = new THREE.BoxGeometry(L * 0.022, len, R * 0.05);
    blade.translate(0, hubR + len / 2, 0);
    addPart(
      group,
      blade,
      p.blade,
      ctx,
      false,
      { x: fanX, y: ey, z: ez },
      { x: a },
      'Fan blade'
    );
  }

  addPart(
    group,
    spinnerGeometry(R * 0.34, R * 1.0),
    p.spinner,
    ctx,
    false,
    { x: fanX + R * 0.08, y: ey, z: ez },
    undefined,
    'Fan nose-bullet spinner'
  );
}

/** Eight colour-coded hydraulic lines routed out of the bay with three bends each. */
function buildLines(
  group: THREE.Group,
  ctx: PartBuildContext,
  L: number,
  R: number,
  p: Palette
): void {
  const lineR = Math.max(0.01, R * 0.022);
  const startX = L * 0.36;
  const startY = R * 2.6;
  const count = 8;

  for (let i = 0; i < count; i += 1) {
    const mat = p.line[i % p.line.length]!;
    const side = i % 2 === 0 ? 1 : -1;
    const yOff = (i - (count - 1) / 2) * R * 0.16;
    const z0 = side * R * (0.3 + (i % 3) * 0.25);

    const a = vec(startX, startY + yOff, z0);
    const b = vec(L * 0.1, startY + yOff - R * 0.35, z0 + side * R * 0.25);
    const c = vec(-L * 0.12, R * (0.4 + (i % 4) * 0.2), z0 * 0.5);
    const d = vec(-L * 0.3 - (i % 3) * L * 0.03, -R * (0.4 + (i % 3) * 0.3), z0 * 0.5);

    seam(group, ctx, a, b, lineR, mat, 'Hydraulic line');
    seam(group, ctx, b, c, lineR, mat, 'Hydraulic line');
    seam(group, ctx, c, d, lineR, mat, 'Hydraulic line');
  }
}

/** Hydraulic actuator barrels with extending rods and clevis eyes. */
function buildActuators(
  group: THREE.Group,
  ctx: PartBuildContext,
  L: number,
  R: number,
  p: Palette
): void {
  const units: { x: number; y: number; z: number; axis: 'x' | 'z'; len: number; rad: number }[] = [
    { x: -L * 0.02, y: -R * 0.7, z: L * 0.19, axis: 'z', len: L * 0.16, rad: R * 0.22 },
    { x: -L * 0.02, y: -R * 0.7, z: -L * 0.19, axis: 'z', len: L * 0.16, rad: R * 0.22 },
    { x: -L * 0.34, y: R * 0.55, z: 0, axis: 'x', len: L * 0.16, rad: R * 0.2 }
  ];

  for (const u of units) {
    const rot = u.axis === 'x' ? { z: Math.PI / 2 } : { x: Math.PI / 2 };
    const dir = u.axis === 'x' ? { x: 1, y: 0, z: 0 } : { x: 0, y: 0, z: 1 };

    addPart(
      group,
      new THREE.CylinderGeometry(u.rad, u.rad, u.len, 12),
      p.barrel,
      ctx,
      false,
      { x: u.x, y: u.y, z: u.z },
      rot,
      'Actuator barrel'
    );

    const rodLen = u.len * 0.9;
    const rodRad = u.rad * 0.42;
    const rp = {
      x: u.x + dir.x * (u.len / 2 + rodLen / 2),
      y: u.y + dir.y * (u.len / 2 + rodLen / 2),
      z: u.z + dir.z * (u.len / 2 + rodLen / 2)
    };
    addPart(
      group,
      new THREE.CylinderGeometry(rodRad, rodRad, rodLen, 10),
      p.rod,
      ctx,
      false,
      rp,
      rot,
      'Actuator rod'
    );

    const eyeGeo = new THREE.TorusGeometry(u.rad * 0.45, u.rad * 0.14, 6, 12);
    const eyeRot = u.axis === 'x' ? { y: Math.PI / 2 } : { x: Math.PI / 2 };
    addPart(
      group,
      eyeGeo,
      p.barrel,
      ctx,
      false,
      {
        x: u.x - dir.x * u.len * 0.55,
        y: u.y - dir.y * u.len * 0.55,
        z: u.z - dir.z * u.len * 0.55
      },
      eyeRot,
      'Actuator clevis eye'
    );
    addPart(
      group,
      eyeGeo,
      p.barrel,
      ctx,
      false,
      {
        x: rp.x + dir.x * rodLen / 2,
        y: rp.y + dir.y * rodLen / 2,
        z: rp.z + dir.z * rodLen / 2
      },
      eyeRot,
      'Actuator clevis eye'
    );
  }
}

/** Build the complete internal-systems cutaway group. */
export function buildInternals(shape: PartShape, ctx: PartBuildContext): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Internals';

  // Derive a compact set of dimensions from the shared scale and supplied shape.
  const s = ctx.scale;
  const L = clamp((shape.length ?? 12) * s, 3, 8);
  const R = clamp((shape.radius ?? 0.9) * s, 0.25, 0.9);

  const palette: Palette = {
    tank: tint(0x8a9aa8, false, 0.65),
    band: tint(0x44535f, false, 0.85),
    pipe: tint(0xb87333, false, 0.8),
    frame: ctx.inner,
    lru: tint(0x39434b, false, 0.5),
    panel: tint(0x2f6f6a, false, 0.5),
    grille: tint(0x12191d, false, 0.8),
    led: tint(0xe0533c, false, 0.3),
    line: [tint(0x2e9e5b, false, 0.55), tint(0xd8b423, false, 0.55), tint(0x2f7fd1, false, 0.55)],
    barrel: ctx.trim,
    rod: tint(0xd6dde3, false, 0.9),
    disc: ctx.inner,
    blade: ctx.trim,
    spinner: ctx.accent
  };

  buildFuel(group, ctx, L, R, palette);
  buildAvionics(group, ctx, L, R, palette);
  buildEngine(group, ctx, L, R, palette);
  buildLines(group, ctx, L, R, palette);
  buildActuators(group, ctx, L, R, palette);

  return group;
}
