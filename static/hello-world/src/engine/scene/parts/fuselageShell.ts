import * as THREE from 'three';
import { addPart, seam, tint, body, loft, type PartBuildContext, type PartShape } from './shared.ts';

/**
 * Exterior fuselage shell.
 *
 * Design notes, drawn from real aircraft practice:
 *  - Semi-monocoque elliptical barrel: a thin skin stiffened by circumferential
 *    frames and longitudinal stringers (Wikipedia: Fuselage).
 *  - Smooth area distribution from nose to tail, with a waisted barrel, a
 *    dorsal spine behind the flight deck and rear-fuselage thinning to reduce
 *    transonic wave drag (Wikipedia: Area rule - Whitcomb's "Coke bottle").
 *  - The forward cone doubles as a radar radome; the aft cone removes base
 *    drag (Wikipedia: Radome; Aircraft fairing - tail cones).
 *  - Ventral keel and a wing-root belly fairing smooth the wing/body junction
 *    (Wikipedia: Aircraft fairing - belly fairing, fillets, wing root).
 *  - Engraved skin panel lines, frame splices, an access hatch and a painted
 *    cheat line make the airframe read as a riveted metal structure.
 */
export function buildFuselageShell(shape: PartShape, ctx: PartBuildContext): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Fuselage shell';

  const s = ctx.scale;
  const length = Math.max(1, (shape.length ?? 15) * s);
  const radius = Math.max(0.1, (shape.radius ?? 0.8) * s);
  const half = length * 0.5;

  const noseFrac = 0.18;
  const tailFrac = 0.24;

  // --- surface-detail sizing ---------------------------------------------
  // Panel lines are engraved/scribed into the skin, not black truss members:
  // keep them fine and a restrained grey so the airframe reads as continuous
  // metal with subtle seams rather than a lattice of dark rods.
  const lineRadius = Math.max(0.004 * s, radius * 0.007);
  const lineLift = radius * 0.01;
  const panelLine = tint(0x58636d, false, 0.25);

  // --- small geometry helpers ---------------------------------------------

  /** A point on the constant-radius barrel, lifted slightly off the skin. */
  const surf = (x: number, angle: number, lift = 0): THREE.Vector3 =>
    new THREE.Vector3(
      x,
      Math.cos(angle) * (radius + lift),
      Math.sin(angle) * (radius * 0.94 + lift)
    );

  /** A closed elliptical ring in the Y/Z plane at station x. */
  const ellipse = (
    x: number,
    cy: number,
    cz: number,
    ry: number,
    rz: number,
    sides = 18
  ): THREE.Vector3[] => {
    const ring: THREE.Vector3[] = [];
    for (let i = 0; i < sides; i += 1) {
      const a = (i / sides) * Math.PI * 2;
      ring.push(new THREE.Vector3(x, cy + Math.cos(a) * ry, cz + Math.sin(a) * rz));
    }
    return ring;
  };

  /** A short arc of panel-line seams at a fixed station. */
  const arcSeam = (
    x: number,
    a0: number,
    a1: number,
    segments: number,
    material: THREE.Material,
    lift: number,
    name: string
  ): void => {
    for (let i = 0; i < segments; i += 1) {
      const aa = a0 + ((a1 - a0) * i) / segments;
      const ab = a0 + ((a1 - a0) * (i + 1)) / segments;
      seam(group, ctx, surf(x, aa, lift), surf(x, ab, lift), lineRadius * 0.8, material, name);
    }
  };

  /** A thin painted band wrapped around the skin - an exterior surface. */
  const surfaceBand = (
    x: number,
    halfWidth: number,
    lift: number,
    material: THREE.Material,
    name: string
  ): void => {
    addPart(
      group,
      loft([
        ellipse(x - halfWidth, 0, 0, radius + lift, radius * 0.94 + lift, 28),
        ellipse(x + halfWidth, 0, 0, radius + lift, radius * 0.94 + lift, 28)
      ], false),
      material,
      ctx,
      true,
      undefined,
      undefined,
      name
    );
  };

  // 1. Primary semi-monocoque shell ----------------------------------------
  addPart(
    group,
    body(radius, length, 36, 24, noseFrac, tailFrac),
    ctx.outer,
    ctx,
    true,
    undefined,
    undefined,
    'Fuselage skin'
  );

  // 2. Pointed nose radome and aft tail cone -------------------------------
  // The cone bases are seated at the station where the barrel has the same
  // radius, so they blend into the skin instead of forming a detached flange.
  const radomeH = length * 0.15;
  addPart(
    group,
    new THREE.ConeGeometry(radius * 0.58, radomeH, 24),
    ctx.trim,
    ctx,
    true,
    { x: half - radomeH * 0.1 },
    { z: -Math.PI / 2 },
    'Nose radome'
  );

  const coneH = length * 0.17;
  addPart(
    group,
    new THREE.ConeGeometry(radius * 0.5, coneH, 24),
    ctx.trim,
    ctx,
    true,
    { x: -half + coneH * 0.1 },
    { z: Math.PI / 2 },
    'Tail cone'
  );

  // 3. Area-rule and fairing volumes ---------------------------------------
  // Dorsal spine blends the canopy into the tail (area-rule upper bulge).
  addPart(
    group,
    body(radius * 0.3, length * 0.44, 14, 14, 0.34, 0.42),
    ctx.outer,
    ctx,
    true,
    { x: -length * 0.07, y: radius * 0.78 },
    undefined,
    'Dorsal spine'
  );

  // Cockpit fairing blister on the forward upper shell.
  addPart(
    group,
    body(radius * 0.34, length * 0.16, 10, 14, 0.32, 0.4),
    ctx.trim,
    ctx,
    true,
    { x: length * 0.27, y: radius * 0.7 },
    undefined,
    'Cockpit fairing'
  );

  // Ventral keel / lower area-rule fin under the aft barrel.
  const keel = loft([
    ellipse(-length * 0.02, -radius * 0.9, 0, radius * 0.16, radius * 0.09, 12),
    ellipse(-length * 0.12, -radius * 1.0, 0, radius * 0.24, radius * 0.08, 12),
    ellipse(-length * 0.24, -radius * 0.98, 0, radius * 0.16, radius * 0.06, 12),
    ellipse(-length * 0.32, -radius * 0.86, 0, radius * 0.04, radius * 0.03, 12)
  ]);
  addPart(group, keel, ctx.trim, ctx, true, undefined, undefined, 'Ventral keel');

  // Wing-root belly fairing faired into the underside between the wings.
  const belly = loft([
    ellipse(length * 0.16, -radius * 0.72, 0, radius * 0.05, radius * 0.25, 16),
    ellipse(length * 0.1, -radius * 0.74, 0, radius * 0.28, radius * 0.95, 16),
    ellipse(0, -radius * 0.78, 0, radius * 0.42, radius * 1.35, 16),
    ellipse(-length * 0.1, -radius * 0.74, 0, radius * 0.28, radius * 0.95, 16),
    ellipse(-length * 0.16, -radius * 0.72, 0, radius * 0.05, radius * 0.25, 16)
  ]);
  addPart(group, belly, ctx.outer, ctx, true, undefined, undefined, 'Wing-root belly fairing');

  // 4. Visible surface detail ---------------------------------------------
  const xFwd = (0.5 - noseFrac) * length - length * 0.03;
  const xAft = -(0.5 - tailFrac) * length + length * 0.03;

  // 4a. Longitudinal stringer / panel seams at several circumferential angles.
  const seamAngles = [
    0,
    Math.PI / 4,
    Math.PI / 2,
    (3 * Math.PI) / 4,
    Math.PI,
    (5 * Math.PI) / 4,
    (3 * Math.PI) / 2,
    (7 * Math.PI) / 4
  ];
  for (const angle of seamAngles) {
    seam(
      group,
      ctx,
      surf(xAft, angle, lineLift),
      surf(xFwd, angle, lineLift),
      lineRadius,
      panelLine,
      'Longitudinal panel seam'
    );
  }

  // 4b. Circumferential frame / splice lines. Spaced out and scribed fine so
  // they read as skin joints, not the rings of an exposed internal truss.
  const frameStep = 2.4 * s;
  const framePositions: number[] = [];
  for (let x = xAft; x < xFwd - frameStep * 0.5; x += frameStep) framePositions.push(x);
  framePositions.push(xFwd);
  for (const x of framePositions) {
    arcSeam(x, 0, Math.PI * 2, 16, panelLine, lineLift, 'Circumferential frame line');
  }

  // 4c. Access hatch outline on the starboard (+Z) side.
  const hatchA0 = Math.PI / 2 - 0.22;
  const hatchA1 = Math.PI / 2 + 0.22;
  const hatchX0 = length * 0.02;
  const hatchX1 = length * 0.16;
  const hatchLift = lineLift * 1.15;
  seam(group, ctx, surf(hatchX0, hatchA0, hatchLift), surf(hatchX1, hatchA0, hatchLift), lineRadius, panelLine, 'Access hatch edge');
  seam(group, ctx, surf(hatchX0, hatchA1, hatchLift), surf(hatchX1, hatchA1, hatchLift), lineRadius, panelLine, 'Access hatch edge');
  arcSeam(hatchX0, hatchA0, hatchA1, 5, panelLine, hatchLift, 'Access hatch edge');
  arcSeam(hatchX1, hatchA0, hatchA1, 5, panelLine, hatchLift, 'Access hatch edge');
  // Hatch latch detail.
  seam(
    group,
    ctx,
    surf((hatchX0 + hatchX1) * 0.5, hatchA1, hatchLift),
    surf((hatchX0 + hatchX1) * 0.5, hatchA1 + 0.09, hatchLift),
    lineRadius * 1.2,
    panelLine,
    'Hatch latch'
  );

  // 4d. Painted accent stripe (cheat line) - an exterior surface, outer:true.
  const stripeX0 = length * 0.2;
  const stripeX1 = length * 0.245;
  const stripeLift = radius * 0.024;
  addPart(
    group,
    loft(
      [
        ellipse(stripeX0, 0, 0, radius + stripeLift, radius * 0.94 + stripeLift, 28),
        ellipse(stripeX1, 0, 0, radius + stripeLift, radius * 0.94 + stripeLift, 28)
      ],
      false
    ),
    ctx.accent,
    ctx,
    true,
    undefined,
    undefined,
    'Painted accent stripe'
  );
  // Crisp painted pinstripes along the stripe edges. These are exterior paint
  // surfaces (outer:true), not seam cylinders - a seam would be tagged inner.
  const pinLift = stripeLift + lineLift * 0.2;
  surfaceBand(stripeX0, Math.max(lineRadius, radius * 0.002), pinLift, ctx.accent, 'Accent pinstripe');
  surfaceBand(stripeX1, Math.max(lineRadius, radius * 0.002), pinLift, ctx.accent, 'Accent pinstripe');

  // Blade antennas are owned by fuselageDetails (four properly seated units).
  // Duplicating a dorsal/ventral pair here produced overlapping floating fins.

  return group;
}
