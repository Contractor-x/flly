import * as THREE from 'three';
import { addPart, seam, tint, type PartBuildContext, type PartShape } from './shared.ts';

/**
 * Fine empennage detail layered on the aerodynamic shell from tailSurfaces.ts.
 *
 * Frame (inherited from parametricGeometry.ts): +X nose, -X tail, +Y up and
 * +/-Z span. A wingHalf surface's leading edge therefore sits at +0.75*chord,
 * its trailing edge at -0.25*chord and its hinge at +0.05*chord (u = 0.30).
 * The fin is built in its own frame (span along +Z) then stood upright by the
 * same rotation tailSurfaces uses, so fin details are built in that local
 * frame and parented to an identically transformed group.
 *
 * Real-world features represented (Wikipedia: Trim tab, Elevator, Rudder,
 * Tailhook, F-22 Raptor #Design, F/A-18 Hornet #Design):
 *  - separate elevator and rudder trim/servo tabs with seam outlines,
 *  - faired hinges, hinge pins and forward mass-balance horns at 5 stations,
 *  - fin blade antennas, a white tail navigation light and fin/stab access
 *    covers with panel seam lines,
 *  - a stowed naval arresting hook (pivot, damper, shank and hook claw),
 *  - tailplane incidence jackscrews at each stabilizer root.
 *
 * Exterior panels/fairings are tagged outer: true; mechanical hardware is
 * outer: false so it survives the cutaway view.
 */

const DEG = Math.PI / 180;

const clamp = (value: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, value));

function xyz(v: THREE.Vector3): { x: number; y: number; z: number } {
  return { x: v.x, y: v.y, z: v.z };
}

/** Closed perimeter of a planar polygon drawn with thin seam lines. */
function outline(
  group: THREE.Group,
  ctx: PartBuildContext,
  corners: THREE.Vector3[],
  radius: number,
  name: string
): void {
  for (let i = 0; i < corners.length; i += 1) {
    seam(group, ctx, corners[i]!, corners[(i + 1) % corners.length]!, radius, ctx.inner, name);
  }
}

/**
 * A hinged trim tab: thin panel plus a raised perimeter seam, parented to a
 * pivot group so the tab can be deflected a few degrees like a real servo tab.
 */
function trimTab(
  group: THREE.Group,
  ctx: PartBuildContext,
  centre: THREE.Vector3,
  chordLen: number,
  spanLen: number,
  thickness: number,
  deflection: number,
  lineR: number,
  name: string
): void {
  const pivot = new THREE.Group();
  pivot.position.copy(centre);
  pivot.rotation.z = deflection;
  pivot.name = name + ' pivot';
  group.add(pivot);

  addPart(
    pivot,
    new THREE.BoxGeometry(chordLen, thickness, spanLen),
    ctx.outer,
    ctx,
    true,
    undefined,
    undefined,
    name
  );

  const y = thickness * 0.5 + lineR;
  const hx = chordLen * 0.5;
  const hz = spanLen * 0.5;
  outline(
    pivot,
    ctx,
    [
      new THREE.Vector3(-hx, y, -hz),
      new THREE.Vector3(hx, y, -hz),
      new THREE.Vector3(hx, y, hz),
      new THREE.Vector3(-hx, y, hz)
    ],
    lineR,
    name + ' outline'
  );
}

/** A control-surface hinge: faired bump, hinge pin and mass-balance horn. */
function hingePoint(
  group: THREE.Group,
  ctx: PartBuildContext,
  at: THREE.Vector3,
  axis: 'y' | 'z',
  size: number,
  lineR: number,
  name: string
): void {
  const fairing = addPart(
    group,
    new THREE.SphereGeometry(size, 10, 8),
    ctx.trim,
    ctx,
    true,
    xyz(at),
    undefined,
    name + ' fairing'
  );
  fairing.scale.set(1.7, 0.55, 1.35);

  const pinGeo = new THREE.CylinderGeometry(size * 0.3, size * 0.3, size * 2.6, 8);
  addPart(
    group,
    pinGeo,
    ctx.inner,
    ctx,
    false,
    xyz(at),
    axis === 'z' ? { x: Math.PI / 2 } : undefined,
    name + ' pin'
  );

  const tip = at.clone().add(new THREE.Vector3(size * 1.2, 0, 0));
  seam(group, ctx, at, tip, Math.max(lineR, size * 0.1), ctx.inner, name + ' horn');
  addPart(
    group,
    new THREE.SphereGeometry(size * 0.34, 8, 6),
    ctx.inner,
    ctx,
    false,
    xyz(tip),
    undefined,
    name + ' balance weight'
  );
}

/** Small, swept blade antenna standing just off a skin face (local +Y). */
function bladeAntenna(
  group: THREE.Group,
  ctx: PartBuildContext,
  root: THREE.Vector3,
  height: number,
  name: string
): void {
  const geo = new THREE.BoxGeometry(height * 0.22, height, height * 0.05);
  geo.translate(0, height * 0.5, 0);
  // Exterior fairing: keep it with the skin so it reads as fitted hardware,
  // not a detached dark tab floating beside the fin.
  addPart(group, geo, ctx.trim, ctx, true, xyz(root), undefined, name).rotation.z = -12 * DEG;
}

interface FinParams {
  height: number;
  chord: number;
  taper: number;
  sweep: number;
  lineR: number;
  skin: number;
  navMat: THREE.MeshStandardMaterial;
}

/**
 * Fin hardware in the fin's LOCAL frame: span along +Z (0..height), chord along
 * X with its leading edge at +0.75*chord, and thickness along Y. The caller
 * mounts this group with the same rotation/position as the fin in
 * tailSurfaces.ts, so the details land exactly on the rendered fin/rudder.
 */
function buildFinDetails(group: THREE.Group, ctx: PartBuildContext, p: FinParams): void {
  const localChord = (z: number): number => p.chord * (1 - (1 - p.taper) * (z / p.height));
  const centreX = (z: number): number => -p.sweep * z;
  const le = (z: number): number => centreX(z) + 0.75 * localChord(z);
  const te = (z: number): number => centreX(z) - 0.25 * localChord(z);
  const hinge = (z: number): number => centreX(z) + 0.05 * localChord(z);

  // Rudder trim tab low on the trailing edge, deflected for yaw trim.
  const tabZ = p.height * 0.24;
  trimTab(
    group,
    ctx,
    new THREE.Vector3(te(tabZ) + p.chord * 0.06, p.skin + p.lineR, tabZ),
    p.chord * 0.14,
    p.height * 0.16,
    p.chord * 0.02,
    -6 * DEG,
    p.lineR,
    'Rudder trim tab'
  );

  // Rudder hinge fairings, pins and mass balances (two stations).
  for (const frac of [0.35, 0.7]) {
    const z = p.height * frac;
    hingePoint(
      group,
      ctx,
      new THREE.Vector3(hinge(z), p.skin, z),
      'z',
      p.chord * 0.07,
      p.lineR,
      `Rudder hinge ${frac}`
    );
  }

  // Two small blade antennas near the leading edge, seated on the skin.
  for (const [i, frac] of [0.45, 0.68].entries()) {
    const z = p.height * frac;
    bladeAntenna(
      group,
      ctx,
      new THREE.Vector3(le(z) + p.chord * 0.06, p.skin, z),
      p.chord * (0.16 - i * 0.03),
      `Fin blade antenna ${i + 1}`
    );
  }

  // White tail navigation light at the fin tip.
  addPart(
    group,
    new THREE.SphereGeometry(p.chord * 0.035, 10, 8),
    p.navMat,
    ctx,
    true,
    { x: le(p.height) + p.chord * 0.08, y: 0, z: p.height },
    undefined,
    'Tail navigation light'
  );

  // Two small inspection covers on the fin side face. Keep them compact and
  // non-overlapping so they do not read as a loose wireframe on the fin.
  for (const [i, f0] of [0.2, 0.52].entries()) {
    const z0 = p.height * f0;
    const z1 = p.height * (f0 + 0.1);
    const x0 = le(z0) - p.chord * 0.14;
    const x1 = le(z0) - p.chord * (0.14 + 0.16 - i * 0.03);
    const x0t = le(z1) - p.chord * 0.14;
    const x1t = le(z1) - p.chord * (0.14 + 0.16 - i * 0.03);
    outline(
      group,
      ctx,
      [
        new THREE.Vector3(x0, p.skin, z0),
        new THREE.Vector3(x1, p.skin, z0),
        new THREE.Vector3(x1t, p.skin, z1),
        new THREE.Vector3(x0t, p.skin, z1)
      ],
      p.lineR,
      `Fin access panel ${i + 1}`
    );
  }
}

export function buildTailDetails(shape: PartShape, ctx: PartBuildContext): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Tail details';

  const s = ctx.scale;
  const chord = Math.max(0.3, (shape.chord ?? 1.2) * s);
  const span = Math.max(0.8, (shape.span ?? 5) * s);
  const halfSpan = span * 0.5;
  const taper = clamp(shape.taper ?? 0.5, 0.15, 0.95);
  const sweepDeg = shape.sweepDeg ?? 25;
  const dihedralDeg = shape.dihedralDeg ?? 5;
  const layout = shape.layout ?? 'conventional';

  const sweep = Math.tan(sweepDeg * DEG);
  const dihedral = Math.tan(dihedralDeg * DEG);
  const finHeight = span * 0.62;
  const finChord = chord * 1.15;
  const finSweep = Math.tan((sweepDeg + 12) * DEG);
  // Mirrored from tailSurfaces.ts: low roots bury into the tail cone.
  const finBaseY = chord * 0.03;
  const finX = -chord * 0.12;

  const lineR = Math.max(0.0025 * s, chord * 0.006);
  const skinY = chord * 0.055;
  const skinZ = finChord * 0.05;

  const twinTail =
    layout !== 'v-tail' && sweepDeg >= 30 && (taper <= 0.45 || (shape.span ?? 0) * s >= 5.2);
  // High-sweep tails use the larger all-moving panel; its hinge is further
  // forward than the 0.30-chord convention.
  const controlFraction = twinTail || sweepDeg >= 35 ? 0.42 : 0.3;
  const stabHingeOffset = controlFraction - 0.25;

  // Mirror tailSurfaces.ts layout to keep the details on the right tailplane.
  const stabBaseY =
    layout === 't-tail'
      ? finBaseY + finHeight * 0.92
      : layout === 'cruciform'
        ? finBaseY + finHeight * 0.5
        : chord * 0.06;

  // wingHalf chordwise stations, measured from the surface centre line.
  const stabLE = (z: number): number => chord * 0.75 - sweep * Math.abs(z);
  const stabTE = (z: number): number => -chord * 0.25 - sweep * Math.abs(z);
  const stabHinge = (z: number): number => chord * stabHingeOffset - sweep * Math.abs(z);
  const stabY = (z: number): number => stabBaseY + dihedral * Math.abs(z) + skinY;

  const navMat = tint(0xf4f8ff, true, 0.05);
  navMat.emissive = new THREE.Color(0xcfe2ff);
  navMat.emissiveIntensity = 1.6;
  const steel = tint(0x596269, false, 0.72);

  // --- Elevator trim tabs (one per outboard trailing edge) -----------------
  for (const side of [1, -1] as const) {
    const zA = side * halfSpan * 0.68;
    const zB = side * halfSpan * 0.9;
    const zc = (zA + zB) * 0.5;
    trimTab(
      group,
      ctx,
      new THREE.Vector3(stabTE(zc) + chord * 0.06, stabY(zc), zc),
      chord * 0.12,
      Math.abs(zB - zA),
      chord * 0.022,
      side * 7 * DEG,
      lineR,
      side > 0 ? 'Starboard elevator trim tab' : 'Port elevator trim tab'
    );
  }

  // --- Elevator hinge fairings, pins and mass balances (two per side) ------
  for (const side of [1, -1] as const) {
    for (const frac of [0.42, 0.8]) {
      const z = side * halfSpan * frac;
      hingePoint(
        group,
        ctx,
        new THREE.Vector3(stabHinge(z), stabY(z), z),
        'z',
        chord * 0.07,
        lineR,
        `${side > 0 ? 'Starboard' : 'Port'} elevator hinge ${frac}`
      );
    }
  }

  // --- Fin hardware in the fin's local frame -------------------------------
  const finParams: FinParams = {
    height: finHeight,
    chord: finChord,
    taper: 0.55,
    sweep: finSweep,
    lineR,
    skin: skinZ,
    navMat
  };
  if (twinTail) {
    for (const side of [1, -1] as const) {
      const finGroup = new THREE.Group();
      finGroup.rotation.x = -Math.PI / 2 + side * 18 * DEG;
      finGroup.position.set(finX, finBaseY, side * span * 0.33);
      buildFinDetails(finGroup, ctx, finParams);
      group.add(finGroup);
    }
  } else {
    const finGroup = new THREE.Group();
    finGroup.rotation.x = -Math.PI / 2;
    finGroup.position.set(finX, finBaseY, 0);
    buildFinDetails(finGroup, ctx, finParams);
    group.add(finGroup);
  }

  // --- Naval-style arresting hook (stowed, just off the keel) --------------
  const pivot = new THREE.Vector3(-chord * 0.5, -chord * 0.12, 0);
  const tip = new THREE.Vector3(-chord * 1.55, -chord * 0.5, 0);

  addPart(
    group,
    new THREE.BoxGeometry(chord * 0.24, chord * 0.14, chord * 0.2),
    ctx.inner,
    ctx,
    false,
    xyz(pivot),
    undefined,
    'Tailhook pivot housing'
  );
  addPart(
    group,
    new THREE.CylinderGeometry(chord * 0.035, chord * 0.035, chord * 0.26, 10),
    ctx.inner,
    ctx,
    false,
    xyz(pivot),
    { x: Math.PI / 2 },
    'Tailhook pivot pin'
  );
  seam(group, ctx, pivot, tip, chord * 0.038, steel, 'Tailhook shank');

  const damperTop = new THREE.Vector3(-chord * 0.28, -chord * 0.02, 0);
  seam(group, ctx, damperTop, pivot.clone().lerp(tip, 0.45), chord * 0.02, steel, 'Tailhook damper link');
  addPart(
    group,
    new THREE.SphereGeometry(chord * 0.06, 8, 6),
    steel,
    ctx,
    false,
    xyz(tip),
    undefined,
    'Tailhook knuckle'
  );
  addPart(
    group,
    new THREE.TorusGeometry(chord * 0.075, chord * 0.024, 6, 12, Math.PI * 1.25),
    steel,
    ctx,
    false,
    { x: tip.x - chord * 0.045, y: tip.y - chord * 0.03, z: 0 },
    { z: -20 * DEG },
    'Tailhook claw'
  );
  addPart(
    group,
    new THREE.BoxGeometry(chord * 0.3, chord * 0.05, chord * 0.1),
    ctx.inner,
    ctx,
    false,
    { x: -chord * 1.05, y: -chord * 0.06, z: 0 },
    undefined,
    'Tailhook stowage clip'
  );

  // --- Small access-panel outlines on the upper stabilizer surfaces --------
  for (const side of [1, -1] as const) {
    for (const [i, frac] of [0.46, 0.72].entries()) {
      const z0 = side * halfSpan * frac;
      const z1 = side * halfSpan * (frac + 0.1);
      const x0 = stabLE(z0) - chord * 0.12;
      const x1 = x0 - chord * (0.16 - i * 0.03);
      const x0t = stabLE(z1) - chord * 0.12;
      const x1t = x0t - chord * (0.16 - i * 0.03);
      outline(
        group,
        ctx,
        [
          new THREE.Vector3(x0, stabY(z0), z0),
          new THREE.Vector3(x1, stabY(z0), z0),
          new THREE.Vector3(x1t, stabY(z1), z1),
          new THREE.Vector3(x0t, stabY(z1), z1)
        ],
        lineR,
        `${side > 0 ? 'Starboard' : 'Port'} stabilizer access panel ${i + 1}`
      );
    }
  }

  // --- Tailplane incidence jackscrews (mechanical, each stabilizer root) ---
  for (const side of [1, -1] as const) {
    const rootZ = side * chord * 0.22;
    const base = new THREE.Vector3(chord * 0.18, stabBaseY - chord * 0.2, rootZ);
    const top = new THREE.Vector3(stabHinge(rootZ), stabBaseY + chord * 0.02, rootZ);
    seam(group, ctx, base, top, chord * 0.022, steel, `${side > 0 ? 'Starboard' : 'Port'} incidence jackscrew`);
    addPart(
      group,
      new THREE.CylinderGeometry(chord * 0.035, chord * 0.035, chord * 0.1, 10),
      ctx.inner,
      ctx,
      false,
      xyz(base),
      undefined,
      `${side > 0 ? 'Starboard' : 'Port'} incidence actuator housing`
    );
  }

  return group;
}
