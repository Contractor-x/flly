import * as THREE from 'three';
import {
  addPart,
  bogieAxleOffsets,
  tint,
  type PartBuildContext,
  type PartShape
} from './shared.ts';

/**
 * Realistic aircraft wheel assemblies.
 *
 * Geometry follows real aircraft-tire practice (Wikipedia: Aircraft tire,
 * Landing gear#Tires and wheels, Tire#Aircraft, Wheel):
 *   - Tires are pneumatic radial-ply casings with a bulged sidewall, a flat
 *     ground-contact patch, and CIRCUMFERENTIAL rib grooves only -- real
 *     aircraft tires have no lateral grooves or sipes; the grooves shed water
 *     and resist hydroplaning / crosswind drift.
 *   - Nose tires carry a CHINE: a raised circumferential shoulder rib that
 *     throws water aside on wet runways. Nose wheels are smaller because they
 *     are sized for max-effort braking load rather than the static main load.
 *   - Main gear legs carry TWIN wheels; a bogie flag builds a multi-axle truck
 *     (the three-axle layout used on 777/A350 class aircraft).
 *   - Each wheel has a dished rim, an 8-bolt circle, a hub cap and a brake
 *     disc/caliper tucked inside the rim (high tire pressures keep the wheel
 *     small, so brakes must be internal).
 *
 * Aircraft nose points +X, span is ±Z, up is +Y. Every mesh is added through
 * `addPart`; tires/hubs are mechanical (outer:false), gear-door fairings are
 * exterior skin (outer:true).
 */

interface WheelMaterials {
  rubber: THREE.MeshStandardMaterial;
  groove: THREE.MeshStandardMaterial;
  chine: THREE.MeshStandardMaterial;
  marking: THREE.MeshStandardMaterial;
  rim: THREE.MeshStandardMaterial;
  rimFace: THREE.MeshStandardMaterial;
  hub: THREE.MeshStandardMaterial;
  bolt: THREE.MeshStandardMaterial;
  brake: THREE.MeshStandardMaterial;
}

function wheelMaterials(ctx: PartBuildContext): WheelMaterials {
  return {
    rubber: tint(0x17191b, false, 0.05),
    groove: tint(0x060708, false, 0.0),
    chine: tint(0x202325, false, 0.06),
    // Derive hub/marking hues from the livery palette but keep them mechanical:
    // ctx.trim/accent are flagged outer:true, which would fade in cutaway view.
    marking: tint(ctx.accent.color.getHex(), false, 0.2),
    rim: tint(0x707c85, false, 0.72),
    rimFace: tint(0x9aa6ae, false, 0.66),
    hub: tint(ctx.trim.color.getHex(), false, 0.5),
    bolt: tint(0x3a4045, false, 0.85),
    brake: tint(0x5c4636, false, 0.55)
  };
}

/** The tread crown reaches 1.01 x the nominal radius before it is flattened. */
const TREAD_RATIO = 1.01;
const CONTACT_FLATTEN = 0.945;

/** Press the bottom of a circular part flat so the tire has a ground patch. */
function flattenContact(geo: THREE.BufferGeometry, maxRadius: number): THREE.BufferGeometry {
  const flatY = -maxRadius * CONTACT_FLATTEN;
  const position = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i += 1) {
    const y = position.getY(i);
    if (y < flatY) position.setY(i, flatY + (y - flatY) * 0.06);
  }
  position.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Tire carcass revolved from a closed cross-section: bead foot, bulged
 * sidewall, rounded shoulder and a broad, nearly flat tread crown, with an
 * inner cavity surface so it reads as a pneumatic casing rather than a torus.
 */
function tireGeometry(radius: number, halfWidth: number): THREE.BufferGeometry {
  const bead = radius * 0.46;
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(bead, -halfWidth * 0.80),
    new THREE.Vector2(bead + radius * 0.05, -halfWidth * 0.98),
    new THREE.Vector2(radius * 0.72, -halfWidth * 1.00),
    new THREE.Vector2(radius * 0.91, -halfWidth * 0.90),
    new THREE.Vector2(radius * 1.00, -halfWidth * 0.66),
    new THREE.Vector2(radius * 1.01, -halfWidth * 0.32),
    new THREE.Vector2(radius * 1.01, halfWidth * 0.32),
    new THREE.Vector2(radius * 1.00, halfWidth * 0.66),
    new THREE.Vector2(radius * 0.91, halfWidth * 0.90),
    new THREE.Vector2(radius * 0.72, halfWidth * 1.00),
    new THREE.Vector2(bead + radius * 0.05, halfWidth * 0.98),
    new THREE.Vector2(bead, halfWidth * 0.80),
    new THREE.Vector2(bead * 0.90, halfWidth * 0.55),
    new THREE.Vector2(bead * 0.88, 0),
    new THREE.Vector2(bead * 0.90, -halfWidth * 0.55),
    new THREE.Vector2(bead, -halfWidth * 0.80)
  ];
  const geo = new THREE.LatheGeometry(profile, 40);
  geo.rotateX(Math.PI / 2); // spin axis Y -> Z (wheel rolls along X)
  return flattenContact(geo, radius * TREAD_RATIO);
}

/** Angular shoulder rib of a chined nose tire (water-deflecting chine). */
function chineGeometry(radius: number, halfWidth: number): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(radius * 0.86, halfWidth * 0.70),
    new THREE.Vector2(radius * 1.00, halfWidth * 0.84),
    new THREE.Vector2(radius * 0.88, halfWidth * 1.02),
    new THREE.Vector2(radius * 0.86, halfWidth * 0.70)
  ];
  const geo = new THREE.LatheGeometry(profile, 40);
  geo.rotateX(Math.PI / 2);
  return flattenContact(geo, radius * TREAD_RATIO);
}

/** Concave (dished) outboard face of an aircraft wheel rim. */
function dishGeometry(rimRadius: number, halfWidth: number, outboard: number): THREE.BufferGeometry {
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(rimRadius * 0.06, outboard * halfWidth * 0.18),
    new THREE.Vector2(rimRadius * 0.34, outboard * halfWidth * 0.22),
    new THREE.Vector2(rimRadius * 0.66, outboard * halfWidth * 0.48),
    new THREE.Vector2(rimRadius * 0.90, outboard * halfWidth * 0.80),
    new THREE.Vector2(rimRadius, outboard * halfWidth * 0.88)
  ];
  const geo = new THREE.LatheGeometry(profile, 28);
  geo.rotateX(Math.PI / 2);
  return geo;
}

interface Centre { x: number; y: number; z: number }

/** Build one complete wheel (tire + tread + hub + brake) at an axle centre. */
function addWheel(
  group: THREE.Group,
  ctx: PartBuildContext,
  mats: WheelMaterials,
  centre: Centre,
  radius: number,
  isNose: boolean,
  outboard: 1 | -1
): void {
  const halfWidth = radius * 0.30;
  const rimRadius = radius * 0.46;
  const position: Partial<Centre> = { x: centre.x, y: centre.y, z: centre.z };

  // --- Tire casing, tread grooves, chine and sidewall markings. ------------
  addPart(group, tireGeometry(radius, halfWidth), mats.rubber, ctx, false, position, undefined, 'Pneumatic tire');

  const grooveCount = isNose ? 3 : 4;
  for (let g = 0; g < grooveCount; g += 1) {
    const frac = (g / (grooveCount - 1)) * 2 - 1;
    const groove = flattenContact(
      new THREE.TorusGeometry(radius * 1.004, radius * 0.014, 6, 44),
      radius * TREAD_RATIO
    );
    addPart(group, groove, mats.groove, ctx, false,
      { x: centre.x, y: centre.y, z: centre.z + frac * halfWidth * 0.52 },
      undefined, 'Circumferential tread groove');
  }

  if (isNose) {
    addPart(group, chineGeometry(radius, halfWidth), mats.chine, ctx, false, position, undefined, 'Nose tire chine');
  }

  for (const side of [1, -1] as const) {
    const marking = flattenContact(
      new THREE.TorusGeometry(radius * 0.76, radius * 0.010, 5, 44),
      radius * TREAD_RATIO
    );
    addPart(group, marking, mats.marking, ctx, false,
      { x: centre.x, y: centre.y, z: centre.z + side * halfWidth * 0.96 },
      undefined, 'Sidewall marking ring');
  }

  // --- Rim, dished face, bolt circle, hub cap and internal brake. -----------
  const barrel = new THREE.CylinderGeometry(rimRadius, rimRadius, halfWidth * 1.55, 24, 1, true);
  barrel.rotateX(Math.PI / 2);
  addPart(group, barrel, mats.rim, ctx, false, position, undefined, 'Wheel rim barrel');

  addPart(group, dishGeometry(rimRadius, halfWidth, outboard), mats.rimFace, ctx, false,
    position, undefined, 'Dished wheel face');

  const boltGeometry = new THREE.CylinderGeometry(rimRadius * 0.045, rimRadius * 0.045, rimRadius * 0.06, 8);
  boltGeometry.rotateX(Math.PI / 2);
  const boltRadius = rimRadius * 0.60;
  const bolts = isNose ? 6 : 8;
  for (let b = 0; b < bolts; b += 1) {
    const angle = (b / bolts) * Math.PI * 2;
    addPart(group, boltGeometry, mats.bolt, ctx, false, {
      x: centre.x + Math.cos(angle) * boltRadius,
      y: centre.y + Math.sin(angle) * boltRadius,
      z: centre.z + outboard * halfWidth * 0.92
    }, undefined, 'Wheel bolt');
  }

  const cap = new THREE.CylinderGeometry(rimRadius * 0.20, rimRadius * 0.24, halfWidth * 0.22, 16);
  cap.rotateX(Math.PI / 2);
  addPart(group, cap, mats.hub, ctx, false,
    { x: centre.x, y: centre.y, z: centre.z + outboard * halfWidth * 1.04 },
    undefined, 'Hub cap');

  const disc = new THREE.CylinderGeometry(rimRadius * 0.64, rimRadius * 0.64, rimRadius * 0.055, 22);
  disc.rotateX(Math.PI / 2);
  const brakeZ = centre.z - outboard * halfWidth * 0.18;
  addPart(group, disc, mats.brake, ctx, false,
    { x: centre.x, y: centre.y, z: brakeZ }, undefined, 'Internal brake disc');

  // A caliper straddling the rotor edge, plus a few vent slots on the disc.
  addPart(group, new THREE.BoxGeometry(rimRadius * 0.30, rimRadius * 0.22, rimRadius * 0.16),
    mats.bolt, ctx, false,
    { x: centre.x + rimRadius * 0.60, y: centre.y + rimRadius * 0.20, z: brakeZ },
    undefined, 'Brake caliper');
  for (let v = 0; v < 6; v += 1) {
    const angle = (v / 6) * Math.PI * 2;
    addPart(group, new THREE.BoxGeometry(rimRadius * 0.16, rimRadius * 0.035, rimRadius * 0.07),
      mats.bolt, ctx, false, {
        x: centre.x + Math.cos(angle) * rimRadius * 0.44,
        y: centre.y + Math.sin(angle) * rimRadius * 0.44,
        z: brakeZ
      }, { z: angle }, 'Brake vent slot');
  }
}

/**
 * Wheels only. The struts, axles, torque links and gear doors are owned by
 * buildLandingGear(); index.ts merges both builders into one gear part, so this
 * module must add tyres at the *same* axle centres and nothing else. Adding a
 * second set of struts/axles here is what produced duplicated, floating gear.
 *
 * All wheel centres below are derived from the exact same constants used in
 * landingGear.ts (L, axleY, noseX, mainX, spacing, truckY) so every tyre sits
 * flush on its axle and all tyres share one ground plane.
 */
export function buildWheels(shape: PartShape, ctx: PartBuildContext): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Aircraft wheels';
  const s = ctx.scale;
  const mats = wheelMaterials(ctx);

  const count = Math.max(1, Math.floor(shape.count ?? 3));
  const bogie = shape.bogie === true;
  const heavy = bogie;

  // Same axle geometry as buildLandingGear(). One tyre radius for every wheel
  // keeps all contact patches on a single level (no floating nose wheel).
  const L = (heavy ? 1.9 : 1.5) * s;
  const axleY = -1.05 * L;
  const radius = (heavy ? 0.32 : 0.26) * s;
  const track = radius * 1.05;
  const noseX = (heavy ? 4.0 : 3.3) * s;
  const mainX = (heavy ? -0.9 : -0.6) * s;
  const spacing = (heavy ? 2.9 : 2.4) * s;

  if (shape.gearLayout === 'taildragger') {
    // Mirror of buildLandingGear()'s taildragger branch: twin wheels on
    // each forward main (standard L/axleY) and one small tailwheel on the
    // short aft leg (L*0.55, radius*0.55) — same axle centres, no extras.
    for (const side of [1, -1] as const) {
      const z = side * spacing * 0.52;
      for (const wz of [z - track, z + track]) {
        addWheel(group, ctx, mats, { x: 1.3 * s, y: axleY, z: wz }, radius, false, side);
      }
    }
    addWheel(
      group,
      ctx,
      mats,
      { x: -3.3 * s, y: -1.05 * L * 0.55, z: 0 },
      radius * 0.55,
      false,
      1
    );
    return group;
  }

  const noseLegs = count >= 2 ? 1 : 0;
  const mainLegs = count - noseLegs;

  // --- Nose gear: chined tyre(s) on the nose strut axle. --------------------
  if (noseLegs > 0) {
    const noseZs = bogie ? [-track * 0.62, track * 0.62] : [0];
    noseZs.forEach((z, i) => {
      addWheel(group, ctx, mats, { x: noseX, y: axleY, z }, radius, true, i === 0 ? -1 : 1);
    });
  }

  // --- Main gear: one set of tyres per axle (twin or four-wheel bogie). -----
  for (let j = 0; j < mainLegs; j += 1) {
    const z = mainLegs === 1 ? 0 : (j - (mainLegs - 1) / 2) * spacing;

    if (bogie) {
      const truckY = axleY + 0.04 * s;
      for (const offset of bogieAxleOffsets(shape.bogieAxles, s)) {
        for (const side of [-1, 1] as const) {
          addWheel(group, ctx, mats, { x: mainX + offset, y: truckY, z: z + side * track }, radius, false, side);
        }
      }
    } else {
      for (const side of [-1, 1] as const) {
        addWheel(group, ctx, mats, { x: mainX, y: axleY, z: z + side * track }, radius, false, side);
      }
    }
  }

  return group;
}
