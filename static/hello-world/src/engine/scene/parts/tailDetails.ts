import * as THREE from 'three';
import { addPart, airfoilThickness, seam, tint, type PartBuildContext, type PartShape } from './shared.ts';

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
 * Every detail is positioned from the SAME loft the skin is built from
 * (airfoilThickness + local tapered chord + centre-line sweep/dihedral), so
 * antennas, tabs, hinges and panel lines sit on the surface instead of at a
 * constant offset in front of or above it. Exterior hardware is tagged
 * outer: true; mechanical hardware is outer: false, named "Internal ...", and
 * is picked up by the cutaway filter in parts/index.ts.
 */

const DEG = Math.PI / 180;
/** Fin loft thickness hard-coded in tailSurfaces.ts; kept in sync so details seat. */
const FIN_THICKNESS = 0.085;
/** Rudder occupies the aft 30% of the fin in tailSurfaces.ts. */
const RUDDER_FRACTION = 0.3;

const clamp = (value: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, value));

function xyz(v: THREE.Vector3): { x: number; y: number; z: number } {
  return { x: v.x, y: v.y, z: v.z };
}

/**
 * Thin exterior seam drawn with the outer paint so a panel outline stays with
 * the skin (and fades with it in cutaway). Unlike shared.seam this is outer:
 * true; mechanical lines still use seam() and stay solid.
 */
function skinLine(
  group: THREE.Group,
  ctx: PartBuildContext,
  from: THREE.Vector3,
  to: THREE.Vector3,
  radius: number,
  name: string
): void {
  const direction = new THREE.Vector3().subVectors(to, from);
  const geometry = new THREE.CylinderGeometry(radius, radius, direction.length(), 6);
  const mesh = addPart(
    group,
    geometry,
    ctx.trim,
    ctx,
    true,
    { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, z: (from.z + to.z) / 2 },
    undefined,
    name
  );
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
}

/** Closed perimeter of a planar polygon drawn with thin exterior skin lines. */
function outline(
  group: THREE.Group,
  ctx: PartBuildContext,
  corners: THREE.Vector3[],
  radius: number,
  name: string
): void {
  for (let i = 0; i < corners.length; i += 1) {
    skinLine(group, ctx, corners[i]!, corners[(i + 1) % corners.length]!, radius, name);
  }
}

/**
 * A hinged trim tab: thin panel plus a raised perimeter seam, parented to a
 * pivot group so the tab can be deflected a few degrees like a real servo tab.
 * `centre` is already seated on the skin by the caller.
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
    ctx.trim,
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

/**
 * A control-surface hinge: a half-buried fairing plus an internal pin and a
 * forward mass-balance horn. `at` is the hinge point already on the skin;
 * `surfaceAtX` returns the skin height at any chordwise x on the same station,
 * so the horn follows the airfoil instead of running off at constant height.
 */
function hingePoint(
  group: THREE.Group,
  ctx: PartBuildContext,
  at: THREE.Vector3,
  size: number,
  lineR: number,
  name: string,
  surfaceAtX: (x: number) => number
): void {
  // Half of the fairing is buried in the skin, so it reads as a faired bump.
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
  fairing.scale.set(1.6, 0.5, 1.25);

  addPart(
    group,
    new THREE.CylinderGeometry(size * 0.28, size * 0.28, size * 2.4, 8),
    ctx.inner,
    ctx,
    false,
    xyz(at),
    { x: Math.PI / 2 },
    `Internal ${name} hinge pin`
  );

  const tipX = at.x + size * 1.15;
  const tip = new THREE.Vector3(tipX, surfaceAtX(tipX), at.z);
  seam(group, ctx, at, tip, Math.max(lineR, size * 0.09), ctx.inner, `Internal ${name} mass-balance horn`);
  addPart(
    group,
    new THREE.SphereGeometry(size * 0.3, 8, 6),
    ctx.inner,
    ctx,
    false,
    xyz(tip),
    undefined,
    `Internal ${name} balance weight`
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
  const geo = new THREE.BoxGeometry(height * 0.2, height, height * 0.05);
  geo.translate(0, height * 0.5, 0); // base sits at the root, on the skin
  addPart(group, geo, ctx.trim, ctx, true, xyz(root), undefined, name).rotation.z = -12 * DEG;
}

interface FinParams {
  height: number;
  chord: number;
  taper: number;
  sweep: number;
  lineR: number;
  navMat: THREE.MeshStandardMaterial;
}

/**
 * Fin hardware in the fin's LOCAL frame: span along +Z (0..height), chord along
 * X with its leading edge at +0.75*chord, and thickness along Y. The caller
 * mounts this group with the same rotation/position as the fin in
 * tailSurfaces.ts, so the details land exactly on the rendered fin/rudder.
 *
 * `atFrac`/`surfaceY` mirror wingHalf(): the local chord tapers with span, the
 * centre line sweeps with -tan(sweep)*z, and the skin height is the NACA
 * thickness at that chord fraction times the local chord.
 */
function buildFinDetails(group: THREE.Group, ctx: PartBuildContext, p: FinParams): void {
  const localChord = (z: number): number => p.chord * (1 - (1 - p.taper) * (z / p.height));
  const centreX = (z: number): number => -p.sweep * z;
  const atFrac = (z: number, f: number): number => centreX(z) + (f - 0.25) * localChord(z);
  const surfaceY = (z: number, f: number): number => airfoilThickness(f, FIN_THICKNESS) * localChord(z);
  const surfaceAtX = (z: number, x: number): number =>
    surfaceY(z, clamp((x - centreX(z)) / localChord(z) + 0.25, 0, 1));

  // Rudder trim tab low on the trailing edge, just forward of the tapered TE.
  const tabZ = p.height * 0.24;
  const tabF = 0.07;
  const tabThickness = p.chord * 0.016;
  trimTab(
    group,
    ctx,
    new THREE.Vector3(atFrac(tabZ, tabF), surfaceY(tabZ, tabF) + tabThickness * 0.5 + p.lineR, tabZ),
    p.chord * 0.09,
    p.height * 0.14,
    tabThickness,
    -6 * DEG,
    p.lineR,
    'Rudder trim tab'
  );

  // Rudder hinge fairings, pins and mass balances (two stations).
  for (const frac of [0.35, 0.7]) {
    const z = p.height * frac;
    const x = atFrac(z, RUDDER_FRACTION);
    hingePoint(
      group,
      ctx,
      new THREE.Vector3(x, surfaceY(z, RUDDER_FRACTION), z),
      p.chord * 0.06,
      p.lineR,
      `Rudder hinge ${frac}`,
      (atX) => surfaceAtX(z, atX)
    );
  }

  // Two small blade antennas just behind the tapered leading edge, on the skin.
  for (const [i, frac] of [0.45, 0.68].entries()) {
    const z = p.height * frac;
    const f = 0.9;
    bladeAntenna(
      group,
      ctx,
      new THREE.Vector3(atFrac(z, f), surfaceY(z, f), z),
      p.chord * (0.12 - i * 0.02),
      `Fin blade antenna ${i + 1}`
    );
  }

  // White tail navigation light seated just inside the fin tip near the LE.
  const zTip = p.height - p.chord * 0.015;
  const fTip = 0.9;
  addPart(
    group,
    new THREE.SphereGeometry(p.chord * 0.03, 10, 8),
    p.navMat,
    ctx,
    true,
    { x: atFrac(zTip, fTip), y: surfaceY(zTip, fTip) + p.chord * 0.012, z: zTip },
    undefined,
    'Tail navigation light'
  );

  // Two small inspection covers on the fin side face. Both chordwise edges are
  // placed by chord fraction and both spanwise edges follow the taper, so the
  // outline lies on the skin instead of floating at a constant Y.
  for (const [i, f0] of [0.2, 0.52].entries()) {
    const z0 = p.height * f0;
    const z1 = p.height * (f0 + 0.09);
    const fNear = 0.68 - i * 0.06;
    const fAft = fNear - 0.18;
    outline(
      group,
      ctx,
      [
        new THREE.Vector3(atFrac(z0, fNear), surfaceY(z0, fNear) + p.lineR, z0),
        new THREE.Vector3(atFrac(z0, fAft), surfaceY(z0, fAft) + p.lineR, z0),
        new THREE.Vector3(atFrac(z1, fAft), surfaceY(z1, fAft) + p.lineR, z1),
        new THREE.Vector3(atFrac(z1, fNear), surfaceY(z1, fNear) + p.lineR, z1)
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
  const thickness = shape.thickness ?? 0.1;
  const layout = shape.layout ?? 'conventional';

  if (layout === 'none') {
    // Tailless types have no empennage for detail to sit on.
    return group;
  }

  const sweep = Math.tan(sweepDeg * DEG);
  const dihedral = Math.tan(dihedralDeg * DEG);
  const finHeight = span * 0.62;
  const finChord = chord * 1.15;
  const finSweep = Math.tan((sweepDeg + 12) * DEG);
  // Mirrored from tailSurfaces.ts: low roots bury into the tail cone.
  const finBaseY = chord * 0.03;
  const finX = -chord * 0.12;

  const lineR = Math.max(0.0025 * s, chord * 0.006);

  const twinTail =
    layout !== 'v-tail' && sweepDeg >= 30 && (taper <= 0.45 || (shape.span ?? 0) * s >= 5.2);
  // High-sweep tails use the larger all-moving panel; its hinge is further
  // forward than the 0.30-chord convention.
  const controlFraction = twinTail || sweepDeg >= 35 ? 0.42 : 0.3;

  // Mirror tailSurfaces.ts layout to keep the details on the right tailplane.
  const stabBaseY =
    layout === 't-tail'
      ? finBaseY + finHeight * 0.92
      : layout === 'cruciform'
        ? finBaseY + finHeight * 0.5
        : chord * 0.06;

  // Parametric stations of a wingHalf: f = |z|/halfSpan, local chord tapers,
  // centre line sweeps and dihedral lifts the surface. The skin height at a
  // chord fraction is the NACA thickness times the local chord.
  const chordAt = (z: number): number => chord * (1 - (1 - taper) * (Math.abs(z) / halfSpan));
  const centreX = (z: number): number => -sweep * Math.abs(z);
  const atFrac = (z: number, f: number): number => centreX(z) + (f - 0.25) * chordAt(z);
  const surfaceY = (z: number, f: number): number =>
    stabBaseY + dihedral * Math.abs(z) + airfoilThickness(f, thickness) * chordAt(z);
  const surfaceAtX = (z: number, x: number): number =>
    surfaceY(z, clamp((x - centreX(z)) / chordAt(z) + 0.25, 0, 1));

  const navMat = tint(0xf4f8ff, true, 0.05);
  navMat.emissive = new THREE.Color(0xcfe2ff);
  navMat.emissiveIntensity = 1.6;
  const steel = tint(0x596269, false, 0.72);

  // --- Elevator trim tabs (one per outboard trailing edge) -----------------
  for (const side of [1, -1] as const) {
    const zA = side * halfSpan * 0.68;
    const zB = side * halfSpan * 0.9;
    const zc = (zA + zB) * 0.5;
    const tabF = 0.07;
    const tabThickness = chord * 0.018;
    trimTab(
      group,
      ctx,
      new THREE.Vector3(atFrac(zc, tabF), surfaceY(zc, tabF) + tabThickness * 0.5 + lineR, zc),
      chord * 0.09,
      Math.abs(zB - zA) * 0.85,
      tabThickness,
      side * 7 * DEG,
      lineR,
      side > 0 ? 'Starboard elevator trim tab' : 'Port elevator trim tab'
    );
  }

  // --- Elevator hinge fairings, pins and mass balances (two per side) ------
  for (const side of [1, -1] as const) {
    for (const frac of [0.42, 0.8]) {
      const z = side * halfSpan * frac;
      const x = atFrac(z, controlFraction);
      hingePoint(
        group,
        ctx,
        new THREE.Vector3(x, surfaceY(z, controlFraction), z),
        chord * 0.06,
        lineR,
        `${side > 0 ? 'Starboard' : 'Port'} elevator hinge ${frac}`,
        (atX) => surfaceAtX(z, atX)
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

  // --- Naval-style arresting hook (stowed under the tail cone) -------------
  // Internal hardware: tightened to hug the keel so it does not dangle free.
  const pivot = new THREE.Vector3(-chord * 0.45, -chord * 0.1, 0);
  const tip = new THREE.Vector3(-chord * 1.15, -chord * 0.34, 0);

  addPart(
    group,
    new THREE.BoxGeometry(chord * 0.2, chord * 0.12, chord * 0.18),
    ctx.inner,
    ctx,
    false,
    xyz(pivot),
    undefined,
    'Internal tailhook pivot housing'
  );
  addPart(
    group,
    new THREE.CylinderGeometry(chord * 0.03, chord * 0.03, chord * 0.22, 10),
    ctx.inner,
    ctx,
    false,
    xyz(pivot),
    { x: Math.PI / 2 },
    'Internal tailhook pivot pin'
  );
  seam(group, ctx, pivot, tip, chord * 0.032, steel, 'Internal tailhook shank');

  const damperTop = new THREE.Vector3(-chord * 0.28, -chord * 0.02, 0);
  seam(group, ctx, damperTop, pivot.clone().lerp(tip, 0.45), chord * 0.018, steel, 'Internal tailhook damper link');
  addPart(
    group,
    new THREE.SphereGeometry(chord * 0.05, 8, 6),
    steel,
    ctx,
    false,
    xyz(tip),
    undefined,
    'Internal tailhook knuckle'
  );
  addPart(
    group,
    new THREE.TorusGeometry(chord * 0.065, chord * 0.02, 6, 12, Math.PI * 1.25),
    steel,
    ctx,
    false,
    { x: tip.x - chord * 0.04, y: tip.y - chord * 0.025, z: 0 },
    { z: -20 * DEG },
    'Internal tailhook claw'
  );
  addPart(
    group,
    new THREE.BoxGeometry(chord * 0.26, chord * 0.05, chord * 0.1),
    ctx.inner,
    ctx,
    false,
    { x: -chord * 0.95, y: -chord * 0.06, z: 0 },
    undefined,
    'Internal tailhook stowage clip'
  );

  // --- Small access-panel outlines on the upper stabilizer surfaces --------
  // Corners follow both the taper (via atFrac) and the camber (via surfaceY).
  for (const side of [1, -1] as const) {
    for (const [i, frac] of [0.46, 0.72].entries()) {
      const z0 = side * halfSpan * frac;
      const z1 = side * halfSpan * (frac + 0.09);
      const fNear = 0.7 - i * 0.05;
      const fAft = fNear - 0.15;
      outline(
        group,
        ctx,
        [
          new THREE.Vector3(atFrac(z0, fNear), surfaceY(z0, fNear) + lineR, z0),
          new THREE.Vector3(atFrac(z0, fAft), surfaceY(z0, fAft) + lineR, z0),
          new THREE.Vector3(atFrac(z1, fAft), surfaceY(z1, fAft) + lineR, z1),
          new THREE.Vector3(atFrac(z1, fNear), surfaceY(z1, fNear) + lineR, z1)
        ],
        lineR,
        `${side > 0 ? 'Starboard' : 'Port'} stabilizer access panel ${i + 1}`
      );
    }
  }

  // --- Tailplane incidence jackscrews (mechanical, each stabilizer root) ---
  for (const side of [1, -1] as const) {
    const rootZ = side * chord * 0.1;
    const base = new THREE.Vector3(chord * 0.18, stabBaseY - chord * 0.18, rootZ);
    const topX = atFrac(rootZ, controlFraction);
    const top = new THREE.Vector3(topX, surfaceY(rootZ, controlFraction) - chord * 0.01, rootZ);
    seam(group, ctx, base, top, chord * 0.02, steel, 'Internal incidence jackscrew');
    addPart(
      group,
      new THREE.CylinderGeometry(chord * 0.03, chord * 0.03, chord * 0.1, 10),
      ctx.inner,
      ctx,
      false,
      xyz(base),
      undefined,
      `Internal ${side > 0 ? 'starboard' : 'port'} incidence actuator housing`
    );
  }

  return group;
}
