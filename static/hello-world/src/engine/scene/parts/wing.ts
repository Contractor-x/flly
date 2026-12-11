import * as THREE from 'three';
import {
  addPart,
  seam,
  tint,
  wingHalf,
  airfoilThickness,
  chordAtFraction,
  loft,
  type PartBuildContext,
  type PartShape
} from './shared.ts';

const DEG = Math.PI / 180;

/**
 * Parametric dimensions of one wing, already in scene units (metres * scale).
 * `halfSpan` mirrors wingHalf()'s `Math.max(0.4, span) / 2` guard so every
 * control surface and seam lands exactly on the generated skin.
 */
interface WingDims {
  span: number;
  halfSpan: number;
  chord: number;
  taper: number;
  sweepDeg: number;
  dihedralDeg: number;
  thickness: number;
}

interface SurfaceSegment {
  f0: number;
  f1: number;
  hinge: number;
  te: number;
}

/**
 * Build a detailed wing: a tapered/swept/dihedral airfoil skin, embedded root
 * fairing, hinged trailing-edge flaps and ailerons, leading-edge slats, upper
 * spoilers, winglets, underwing pylons and visible panel/hinge lines.
 *
 * Coordinate frame (identical to parametricGeometry.wingHalf):
 *   X = chordwise (leading edge at u=0, trailing edge at u=1)
 *   Y = up (dihedral + airfoil thickness)
 *   Z = spanwise, root at 0 and tip at side * halfSpan
 */
export function buildWing(shape: PartShape, ctx: PartBuildContext): THREE.Group {
  const group = new THREE.Group();
  const s = ctx.scale;

  const span = (shape.span ?? 10) * s;
  const chord = (shape.chord ?? 1.8) * s;
  const dims: WingDims = {
    span,
    halfSpan: Math.max(0.4, span) / 2,
    chord,
    taper: shape.taper ?? 0.45,
    sweepDeg: shape.sweepDeg ?? 0,
    dihedralDeg: shape.dihedralDeg ?? 3,
    thickness: shape.thickness ?? 0.12
  };

  // Control-surface paints derived from the aircraft's own colour so the
  // movable panels read as separate pieces without clashing with the scheme.
  const baseColour = ctx.outer.color.getHex();
  const flapMat = tint(new THREE.Color(baseColour).offsetHSL(0, 0, -0.13).getHex(), true, 0.5);
  const slatMat = tint(new THREE.Color(baseColour).offsetHSL(0, 0, -0.07).getHex(), true, 0.45);
  const spoilerMat = tint(new THREE.Color(baseColour).offsetHSL(0, 0, -0.18).getHex(), true, 0.45);

  const lw = Math.max(0.006 * s, chord * 0.006); // seam radius
  const skinLift = lw * 1.3; // seams sitting on the bare skin
  const panelLift = lw * 2.4; // control-surface slabs sit slightly proud

  // Per-type fit: catalogue traits gate the generic airliner arrangement so
  // a Spitfire wing does not grow spoilers and an F-16 wing does not grow
  // airliner slats. Undefined traits (seed/legacy shapes) keep old behaviour.
  const hasSlats = shape.slats ?? true;
  const hasSpoilers = shape.spoilers ?? true;
  const hasHardpoints = shape.hardpoints ?? true;

  /** Point on (or just off) the wing surface: u = chord fraction, f = span fraction. */
  const surf = (side: number, f: number, u: number, face: 1 | -1 | 0, lift = 0): THREE.Vector3 => {
    const local = chordAtFraction(f, chord, dims.taper, shape.planform);
    const sweep = Math.tan(dims.sweepDeg * DEG) * f * dims.halfSpan;
    const dihedral = Math.tan(dims.dihedralDeg * DEG) * f * dims.halfSpan;
    const x = -sweep + (u - 0.25) * local;
    const yt = airfoilThickness(u, dims.thickness) * local;
    const y = dihedral + face * yt + lift;
    return new THREE.Vector3(x, y, side * f * dims.halfSpan);
  };

  const polyline = (pts: THREE.Vector3[], radius: number, mat: THREE.Material, name: string): void => {
    for (let i = 0; i < pts.length - 1; i += 1) {
      seam(group, ctx, pts[i]!, pts[i + 1]!, radius, mat, name);
    }
  };

  /** A spanwise seam at constant chord fraction u. Few segments keep the
   *  exterior lines crisp instead of turning the skin into a wireframe. */
  const spanLine = (
    side: number, u: number, f0: number, f1: number,
    radius: number, mat: THREE.Material, name: string, face: 1 | -1 = 1,
    lift?: number, segments = 7
  ): void => {
    const pts: THREE.Vector3[] = [];
    const n = segments;
    for (let i = 0; i <= n; i += 1) {
      pts.push(surf(side, f0 + (f1 - f0) * (i / n), u, face, lift ?? face * skinLift));
    }
    polyline(pts, radius, mat, name);
  };

  /** A chordwise seam at constant span fraction f (a rib / panel break). */
  const chordLine = (
    side: number, f: number, u0: number, u1: number,
    radius: number, mat: THREE.Material, name: string, face: 1 | -1 = 1,
    lift?: number, segments = 5
  ): void => {
    const pts: THREE.Vector3[] = [];
    const n = segments;
    for (let i = 0; i <= n; i += 1) {
      pts.push(surf(side, f, u0 + (u1 - u0) * (i / n), face, lift ?? face * skinLift));
    }
    polyline(pts, radius, mat, name);
  };

  /**
   * A thin, closed airfoil-section slab between two chord fractions. Used for
   * flaps, ailerons, slats and spoilers; lifted proud of the skin so it is a
   * clearly visible separate mesh rather than a decal.
   */
  const surfaceSlab = (
    side: number, f0: number, f1: number, uA: number, uB: number, lift: number
  ): THREE.BufferGeometry => {
    const rings: THREE.Vector3[][] = [];
    const n = 6;
    for (let i = 0; i <= n; i += 1) {
      const f = f0 + (f1 - f0) * (i / n);
      rings.push([
        surf(side, f, uA, 1, lift),
        surf(side, f, uB, 1, lift),
        surf(side, f, uB, -1, lift),
        surf(side, f, uA, -1, lift)
      ]);
    }
    return loft(rings);
  };

  // ---- Wing root fairing: a smooth airfoil-shaped blister spanning both
  // halves, burying the sharp root edges so the wing blends into the fuselage.
  const rootFairing = ((): THREE.BufferGeometry => {
    const zHalf = chord * 0.45;
    const rings: THREE.Vector3[][] = [];
    const stations = 6;
    const steps = 8;
    for (let i = 0; i <= stations; i += 1) {
      const z = -zHalf + (2 * zHalf) * (i / stations);
      const bulge = 1 - Math.abs(z) / zHalf;
      const localChord = chord * (1 + 0.05 * bulge);
      const t = dims.thickness * (1 + 0.55 * bulge);
      const ring: THREE.Vector3[] = [];
      for (let j = 0; j <= steps; j += 1) {
        const u = j / steps;
        ring.push(new THREE.Vector3((u - 0.25) * localChord, airfoilThickness(u, t) * localChord, z));
      }
      for (let j = steps - 1; j >= 1; j -= 1) {
        const u = j / steps;
        ring.push(new THREE.Vector3((u - 0.25) * localChord, -airfoilThickness(u, t) * localChord, z));
      }
      rings.push(ring);
    }
    return loft(rings);
  })();
  addPart(group, rootFairing, ctx.trim, ctx, true, undefined, undefined, 'Wing root fairing');

  // Partial-span flaps (inboard + outboard) and the outboard aileron: the
  // standard airliner/fighter trailing-edge arrangement.
  const trailing: SurfaceSegment[] = [
    { f0: 0.16, f1: 0.40, hinge: 0.62, te: 0.93 }, // inboard slotted / Fowler flap
    { f0: 0.40, f1: 0.60, hinge: 0.62, te: 0.92 }, // outboard flap
    { f0: 0.60, f1: 0.94, hinge: 0.66, te: 0.95 }  // outboard aileron
  ];
  const slatSpans: Array<[number, number]> = [[0.52, 0.68], [0.68, 0.83], [0.83, 0.98]];
  const spoilerSpans: Array<[number, number]> = [[0.26, 0.38], [0.41, 0.53], [0.56, 0.66]];

  for (const side of [1, -1] as const) {
    const tag = side === 1 ? 'R' : 'L';

    // ---- Primary skin (wingHalf embeds the root at z = 0).
    addPart(
      group,
      wingHalf({
        span, chord, taper: dims.taper, sweepDeg: dims.sweepDeg,
        dihedralDeg: dims.dihedralDeg, thickness: dims.thickness, side,
        planform: shape.planform
      }),
      ctx.outer, ctx, true, undefined, undefined, `Wing skin ${tag}`
    );

    // ---- Wing box structure. These are INTERNAL ribs/spars: outer:false and
    // names without any exterior keyword, so the integration layer hides them
    // in the normal view and only reveals them in the cutaway. The exterior
    // keeps its solid skin with just the control-surface seams below.
    spanLine(side, 0.20, 0.04, 0.96, lw * 0.5, ctx.inner, `Internal front spar ${tag}`);
    spanLine(side, 0.34, 0.04, 0.96, lw * 0.5, ctx.inner, `Internal rear spar ${tag}`);
    spanLine(side, 0.50, 0.04, 0.60, lw * 0.45, ctx.inner, `Internal mid span rib ${tag}`);
    for (const f of [0.12, 0.30, 0.50, 0.72, 0.90]) {
      chordLine(side, f, 0.05, 0.60, lw * 0.45, ctx.inner, `Internal chordwise rib ${tag}`);
    }

    // ---- Trailing-edge control surfaces with hinge gaps and end breaks.
    for (let i = 0; i < trailing.length; i += 1) {
      const seg = trailing[i]!;
      const label = i === 2 ? `Aileron ${tag}` : `Flap ${i + 1} ${tag}`;
      const slabStart = seg.hinge + 0.02; // small fixed-skin band = visible gap

      addPart(
        group,
        surfaceSlab(side, seg.f0, seg.f1, slabStart, seg.te, panelLift),
        flapMat, ctx, true, undefined, undefined, label
      );

      // Hinge line + the forward edge of the movable panel = a dark gap band.
      spanLine(side, seg.hinge, seg.f0, seg.f1, lw * 1.1, ctx.inner, `Hinge line ${label}`);
      spanLine(side, slabStart, seg.f0, seg.f1, lw * 0.7, ctx.inner, `Gap line ${label}`);
      // Panel ends: short chordwise seams separate adjacent flaps/aileron.
      chordLine(side, seg.f0, seg.hinge - 0.01, seg.te, lw * 0.8, ctx.inner, `Panel break ${label}`);
      chordLine(side, seg.f1, seg.hinge - 0.01, seg.te, lw * 0.8, ctx.inner, `Panel break ${label}`);
    }

    // ---- Leading-edge slats over the outer span: separate segments with a
    // slat line on the upper skin and chordwise breaks between segments.
    // Only fitted types get them (most WWII and light types have none).
    const slatStart = 0.02;
    const slatEnd = 0.14;
    for (let i = 0; hasSlats && i < slatSpans.length; i += 1) {
      const [f0, f1] = slatSpans[i]!;
      addPart(
        group,
        surfaceSlab(side, f0, f1, slatStart, slatEnd, panelLift * 0.8),
        slatMat, ctx, true, undefined, undefined, `Slat ${i + 1} ${tag}`
      );
      chordLine(side, f0, 0.01, slatEnd + 0.01, lw, ctx.inner, `Slat break ${tag}`);
    }
    if (hasSlats) {
      spanLine(side, slatEnd, 0.50, 0.99, lw * 0.9, ctx.inner, `Slat line ${tag}`);
      chordLine(side, slatSpans[slatSpans.length - 1]![1], 0.01, slatEnd + 0.01, lw, ctx.inner, `Slat break ${tag}`);
    }

    // ---- Upper-surface spoilers: 3 raised panels, each with a seam outline.
    // Airliner/transport fit only — fighters and light aircraft have none.
    const spU0 = 0.42;
    const spU1 = 0.58;
    const spLift = panelLift * 1.3 + lw;
    for (let i = 0; hasSpoilers && i < spoilerSpans.length; i += 1) {
      const [f0, f1] = spoilerSpans[i]!;
      addPart(
        group,
        surfaceSlab(side, f0, f1, spU0, spU1, panelLift * 1.3),
        spoilerMat, ctx, true, undefined, undefined, `Spoiler ${i + 1} ${tag}`
      );
      // Only the hinge edge and the two ends are outlined: the raised slab
      // itself reads as the panel, so a full box of lines is unnecessary.
      spanLine(side, spU0, f0, f1, lw * 0.7, ctx.inner, `Spoiler hinge ${tag}`, 1, spLift, 5);
      chordLine(side, f0, spU0, spU1, lw * 0.7, ctx.inner, `Spoiler outline ${tag}`, 1, spLift, 3);
      chordLine(side, f1, spU0, spU1, lw * 0.7, ctx.inner, `Spoiler outline ${tag}`, 1, spLift, 3);
    }

    // ---- Winglet: a steeply canted, swept airfoil rising from the tip.
    if (shape.winglets === true) {
      const tipX = -Math.tan(dims.sweepDeg * DEG) * dims.halfSpan;
      const tipY = Math.tan(dims.dihedralDeg * DEG) * dims.halfSpan;
      addPart(
        group,
        wingHalf({
          span: span * 0.16,
          chord: chord * 0.5,
          taper: 0.6,
          sweepDeg: dims.sweepDeg + 25,
          dihedralDeg: 70,
          thickness: 0.08,
          side
        }),
        ctx.outer, ctx, true,
        { x: tipX, y: tipY, z: side * dims.halfSpan },
        undefined, `Winglet ${tag}`
      );
      seam(
        group, ctx,
        surf(side, 0.985, 0.05, 1, skinLift),
        surf(side, 0.985, 0.9, 1, skinLift),
        lw * 1.3, ctx.inner, `Winglet junction ${tag}`
      );
    }

    // ---- Two underwing pylon / hardpoint stubs with visible attach seams.
    // Military fit only; airliners and light aircraft carry none.
    for (const f of hasHardpoints ? [0.30, 0.58] : []) {
      const u = 0.34;
      const mount = surf(side, f, u, -1, 0);
      const height = chord * 0.12;
      const pylonChord = chord * 0.22;
      const pylonThick = chord * 0.04;

      // Streamlined outer fairing (opaque skin in the cutaway view).
      addPart(
        group,
        new THREE.BoxGeometry(pylonChord, height, pylonThick),
        ctx.trim, ctx, true,
        { x: mount.x, y: mount.y - height * 0.5, z: mount.z },
        undefined, `Pylon ${tag} f=${f}`
      );
      // Internal spigot / hardpoint rib stays solid in cutaway.
      addPart(
        group,
        new THREE.BoxGeometry(pylonChord * 0.5, height * 0.7, pylonThick * 1.5),
        ctx.inner, ctx, false,
        { x: mount.x, y: mount.y - height * 0.35, z: mount.z },
        undefined, `Hardpoint rib ${tag} f=${f}`
      );
      // Outline of the hardpoint footprint on the lower skin.
      chordLine(side, f, u - 0.06, u + 0.08, lw, ctx.inner, `Pylon attach ${tag}`, -1);
    }
  }

  return group;
}
