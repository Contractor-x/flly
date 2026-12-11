import * as THREE from 'three';
import { addPart, seam, tint, wingHalf, type PartBuildContext, type PartShape } from './shared.ts';

/**
 * Empennage geometry — real aircraft tail surfaces, built from the same airfoil
 * loft as the main wings so the whole aircraft reads as one designed object.
 *
 * Research basis (Wikipedia, "Empennage", "Tailplane", "Vertical stabilizer",
 * "Rudder", "Stabilator", "T-tail", "V-tail", "Cruciform tail", "Twin tail",
 * "Multinational Fighter Production Group F-16"):
 *
 *  - The horizontal tail (tailplane) has a FIXED forward stabiliser and a
 *    hinged aft ELEVATOR. Supersonic types use an all-moving stabilator
 *    (F-16 / F-111 "slab tail"), so high-sweep shapes get a larger elevator.
 *  - The vertical tail has a FIXED vertical stabiliser (fin) and a hinged aft
 *    RUDDER used for yaw / adverse-yaw compensation.
 *  - Conventional: stabs low on the fuselage. Cruciform: stabs mid-fin
 *    (MiG-15, B-1). T-tail: stabs atop the fin (DC-9, 727). V-tail: two canted
 *    surfaces with RUDDERVATORS (Bonanza, Global Hawk, F-117). Twin tails:
 *    two canted fins outboard on the stab (F-15 / F-18 / F-22 H-tail).
 *  - A dorsal fin fillet fairs the fin into the fuselage spine; a ventral fin
 *    under the tail cone adds yaw stability (X-15, Do 335).
 *
 * Local frame inherited from parametricGeometry.ts: nose is +X, tail is -X,
 * span runs along +/-Z and +Y is up. Each builder works about the local origin
 * and leaves world placement to the caller.
 */

const DEG = Math.PI / 180;

/** Aft fraction of a surface given over to its hinged control panel. */
const CONTROL_FRACTION = 0.3;
/** Larger "all-flying" panel for high-speed (stabilator-style) tails. */
const STABILATOR_FRACTION = 0.42;
/**
 * A control panel occupying the aft `f` fraction of a parent chord runs from
 * x = (-0.25 + f) * C (its hinge) to x = -0.25 * C (the parent trailing edge),
 * because wingHalf puts the leading edge at +0.75*C and the trailing edge at
 * -0.25*C. These two helpers keep the hinge AND the trailing edge aligned for
 * every panel size — a fixed 0.30-chord offset left stabilator panels hanging
 * behind the shell.
 */
const hingeOffset = (f: number): number => f - 0.25;
const panelShift = (f: number): number => 0.25 * (f - 1);
/** V-tail dihedral: surfaces canted ~42 degrees up from horizontal. */
const V_TAIL_CANT = 42;
/** Outward cant of fighter twin fins. */
const TWIN_FIN_CANT = 18;

const clamp = (value: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, value));

/**
 * Analytic hinge line of a wingHalf panel: a straight run from near the root
 * to near the tip at a fixed chord offset. The returned points are in the
 * surface's own (unrotated) frame; callers rotate/translate as needed.
 */
function hingeLine(
  span: number,
  chord: number,
  taper: number,
  sweepDeg: number,
  dihedralDeg: number,
  side: 1 | -1,
  chordOffset: number
): [THREE.Vector3, THREE.Vector3] {
  const halfSpan = Math.max(0.4, span) / 2;
  const point = (f: number): THREE.Vector3 => {
    const local = chord * (1 - (1 - taper) * f);
    const centreX = -Math.tan(sweepDeg * DEG) * f * halfSpan;
    const lift = Math.tan(dihedralDeg * DEG) * f * halfSpan;
    return new THREE.Vector3(centreX + chordOffset * local, lift, side * f * halfSpan);
  };
  return [point(0.06), point(0.97)];
}

/**
 * One horizontal tailplane half: a fixed stabiliser shell, a clearly separate
 * elevator panel, and the hinge seam that divides them.
 */
function addHorizontalHalf(
  group: THREE.Group,
  ctx: PartBuildContext,
  span: number,
  chord: number,
  taper: number,
  sweepDeg: number,
  dihedralDeg: number,
  thickness: number,
  controlFraction: number,
  side: 1 | -1,
  y: number,
  label: string
): void {
  const opts = { span, chord, taper, sweepDeg, dihedralDeg, thickness, side };
  addPart(group, wingHalf(opts), ctx.outer, ctx, true, { y }, undefined, `${label} horizontal stabiliser`);

  // Elevator / all-moving panel: its own tapered airfoil, seated aft of the hinge.
  const panelChord = chord * controlFraction;
  addPart(
    group,
    wingHalf({ ...opts, chord: panelChord, thickness: thickness * 0.85 }),
    ctx.trim,
    ctx,
    true,
    { x: panelShift(controlFraction) * chord, y },
    undefined,
    `${label} elevator`
  );

  const [a, b] = hingeLine(span, chord, taper, sweepDeg, dihedralDeg, side, hingeOffset(controlFraction));
  a.y += y;
  b.y += y;
  seam(group, ctx, a, b, Math.max(0.012, chord * 0.014), ctx.inner, `${label} elevator hinge`);
}

/**
 * A single vertical fin: fixed stabiliser, separate rudder, visible hinge line.
 * Built in the fin's own frame (span along +Z) and then stood upright / canted
 * by the caller through the returned group's rotation.
 */
function addFinAssembly(
  group: THREE.Group,
  ctx: PartBuildContext,
  finHeight: number,
  finChord: number,
  finTaper: number,
  finSweep: number,
  side: 1 | -1,
  cantDeg: number
): THREE.Group {
  const fin = new THREE.Group();
  const spanFull = finHeight * 2; // wingHalf takes a full span; halfSpan = finHeight
  const opts = { span: spanFull, chord: finChord, taper: finTaper, sweepDeg: finSweep, dihedralDeg: 0 };

  addPart(
    fin,
    wingHalf({ ...opts, thickness: 0.085, side: 1 }),
    ctx.outer,
    ctx,
    true,
    undefined,
    undefined,
    'Vertical stabiliser (fin)'
  );

  const rudderChord = finChord * CONTROL_FRACTION;
  addPart(
    fin,
    wingHalf({ ...opts, chord: rudderChord, thickness: 0.07, side: 1 }),
    ctx.trim,
    ctx,
    true,
    { x: panelShift(CONTROL_FRACTION) * finChord },
    undefined,
    'Rudder'
  );

  const [a, b] = hingeLine(spanFull, finChord, finTaper, finSweep, 0, 1, hingeOffset(CONTROL_FRACTION));
  seam(fin, ctx, a, b, Math.max(0.012, finChord * 0.014), ctx.inner, 'Rudder hinge');

  // -90 deg stands the +Z span upright; the signed cant tilts the tip outboard.
  fin.rotation.x = -Math.PI / 2 + side * cantDeg * DEG;
  group.add(fin);
  return fin;
}

/** Triangular fairing blending the fin root into the fuselage dorsal spine. */
function addDorsalFillet(group: THREE.Group, ctx: PartBuildContext, x: number, y: number, chord: number): void {
  const profile = new THREE.Shape();
  profile.moveTo(0, 0);
  profile.lineTo(chord * 1.55, 0);
  profile.lineTo(chord * 0.12, chord * 0.5);
  profile.closePath();
  const geometry = new THREE.ExtrudeGeometry(profile, { depth: chord * 0.09, bevelEnabled: false });
  geometry.translate(0, 0, -chord * 0.045);
  addPart(group, geometry, ctx.trim, ctx, true, { x, y }, undefined, 'Dorsal fin fillet');
}

/** Small fin below the tail cone (directional stability at high AoA / spins). */
function addVentralFin(
  group: THREE.Group,
  ctx: PartBuildContext,
  finHeight: number,
  chord: number,
  sweepDeg: number,
  x: number
): void {
  const ventSpan = finHeight * 0.5;
  const geometry = wingHalf({
    span: ventSpan * 2,
    chord: chord * 0.8,
    taper: 0.5,
    sweepDeg: sweepDeg + 12,
    dihedralDeg: 0,
    thickness: 0.08,
    side: 1
  });
  // +90 deg rotates the +Z span downward, under the tail cone.
  addPart(group, geometry, ctx.trim, ctx, true, { x, y: -chord * 0.16 }, { x: Math.PI / 2 }, 'Ventral fin');
}

/** Red / green wingtip-style navigation lights on the horizontal stabiliser tips. */
function addNavLights(
  group: THREE.Group,
  ctx: PartBuildContext,
  span: number,
  chord: number,
  sweepDeg: number,
  dihedralDeg: number,
  y: number
): void {
  const halfSpan = span / 2;
  const tipSweep = Math.tan(sweepDeg * DEG) * halfSpan;
  const tipLift = Math.tan(dihedralDeg * DEG) * halfSpan;
  const radius = Math.max(0.02, chord * 0.04);
  for (const side of [1, -1] as const) {
    const colour = side === 1 ? 0x35c46a : 0xe5484d; // starboard green, port red
    const material = tint(colour, true, 0.1);
    addPart(
      group,
      new THREE.SphereGeometry(radius, 8, 6),
      material,
      ctx,
      true,
      { x: -tipSweep, y: y + tipLift, z: side * halfSpan },
      undefined,
      side === 1 ? 'Starboard tail light' : 'Port tail light'
    );
  }
}

export function buildTailSurfaces(shape: PartShape, ctx: PartBuildContext): THREE.Group {
  const group = new THREE.Group();
  const scale = ctx.scale;

  const span = Math.max(0.8, (shape.span ?? 5) * scale);
  const chord = Math.max(0.3, (shape.chord ?? 1.2) * scale);
  const taper = clamp(shape.taper ?? 0.5, 0.15, 0.95);
  const sweepDeg = shape.sweepDeg ?? 25;
  const dihedralDeg = shape.dihedralDeg ?? 5;
  const thickness = shape.thickness ?? 0.1;
  const layout = shape.layout ?? 'conventional';

  if (layout === 'none') {
    // Tailless types (B-2, Concorde, Vulcan): pitch/roll control lives on
    // the wing elevons, so this part deliberately renders no surfaces.
    return group;
  }

  const finHeight = span * 0.62;
  const finChord = chord * 1.15;
  const finTaper = 0.55;
  const finSweep = sweepDeg + 12;
  // The tail cone tapers almost to a spike by the attachment station, so the
  // roots must sit low and slightly forward to bury themselves in the shell.
  // Keeping the old 0.4*chord base left the fin floating above the spine.
  const finBaseY = chord * 0.03;
  const finX = -chord * 0.12;

  // Swept, low-taper tails with a large span read as high-performance fighters
  // (F-15 / F-18 / F-22): give them twin canted fins and all-moving stabilators.
  const twinTail =
    layout === 'twin-fin' ||
    (layout !== 'v-tail' && sweepDeg >= 30 && (taper <= 0.45 || (shape.span ?? 0) * scale >= 5.2));
  const controlFraction = twinTail || sweepDeg >= 35 ? STABILATOR_FRACTION : CONTROL_FRACTION;

  let stabY: number;
  switch (layout) {
    case 't-tail':
      stabY = finBaseY + finHeight * 0.92;
      break;
    case 'cruciform':
      stabY = finBaseY + finHeight * 0.5;
      break;
    default:
      stabY = chord * 0.06;
  }

  if (layout === 'v-tail') {
    // Two canted surfaces replace the fin and tailplane; each aft panel is a
    // ruddervator doing the jobs of both elevator and rudder.
    const vSpan = span * 0.92;
    const vChord = chord * 1.05;
    for (const side of [1, -1] as const) {
      const surface = new THREE.Group();
      const opts = { span: vSpan, chord: vChord, taper, sweepDeg, dihedralDeg: 0, side };
      addPart(surface, wingHalf({ ...opts, thickness }), ctx.outer, ctx, true, undefined, undefined, 'V-tail surface');
      addPart(
        surface,
        wingHalf({ ...opts, chord: vChord * CONTROL_FRACTION, thickness: thickness * 0.85 }),
        ctx.trim,
        ctx,
        true,
        { x: panelShift(CONTROL_FRACTION) * vChord },
        undefined,
        'Ruddervator'
      );
      const [a, b] = hingeLine(vSpan, vChord, taper, sweepDeg, 0, side, hingeOffset(CONTROL_FRACTION));
      seam(surface, ctx, a, b, Math.max(0.012, vChord * 0.014), ctx.inner, 'Ruddervator hinge');
      surface.rotation.x = -side * V_TAIL_CANT * DEG;
      surface.position.set(finX * 0.5, finBaseY, 0);
      group.add(surface);
    }
    return group;
  }

  // Fixed horizontal stabilisers + separate elevator panels on both sides.
  for (const side of [1, -1] as const) {
    addHorizontalHalf(
      group,
      ctx,
      span,
      chord,
      taper,
      sweepDeg,
      dihedralDeg,
      thickness,
      controlFraction,
      side,
      stabY,
      side === 1 ? 'Starboard' : 'Port'
    );
  }
  addNavLights(group, ctx, span, chord, sweepDeg, dihedralDeg, stabY);

  if (twinTail) {
    // H-tail: two outboard fins, each with its own rudder and hinge line.
    for (const side of [1, -1] as const) {
      const fin = addFinAssembly(group, ctx, finHeight, finChord, finTaper, finSweep, side, TWIN_FIN_CANT);
      fin.position.set(finX, finBaseY, side * span * 0.33);
    }
  } else {
    const fin = addFinAssembly(group, ctx, finHeight, finChord, finTaper, finSweep, 1, 0);
    fin.position.set(finX, finBaseY, 0);
    addDorsalFillet(group, ctx, finX, finBaseY, finChord);
    addVentralFin(group, ctx, finHeight, chord, sweepDeg, finX);
  }

  return group;
}
