import * as THREE from 'three';
import {
  addPart,
  seam,
  tint,
  loft,
  wingHalf,
  type Point,
  type PartBuildContext,
  type PartShape
} from './shared.ts';

/**
 * Exterior add-on detail for a fuselage centred on the origin with its nose
 * pointing along +X. Axes follow the aircraft convention used by the rest of
 * the scene: +Y is up and +Z is starboard (right), so port/left is -Z.
 *
 * Geometry is informed by real aircraft practice:
 *  - a chin/ventral intake with a centre inlet cone (F-16 chin inlet, MiG-21 /
 *    F-104 style inlet spike) formed as a lofted, open-mouthed duct;
 *  - a forward-facing pitot tube sensing ram pressure, plus flush pitot-static
 *    side probes sampling undisturbed flow (Wikipedia: Pitot_static_system);
 *  - VHF/UHF blade antennas mounted on the spine and belly (Wikipedia:
 *    Antenna_(radio) - a resonant monopole/blade);
 *  - navigation lights: red port, green starboard, white aft, plus red beacon
 *    and white stroke (Wikipedia: Navigation_light / Aircraft_lighting);
 *  - riveted access panels outlined with seam lines and a spine walkway;
 *  - rear chaff/flare dispenser blocks;
 *  - downward-canted ventral fins under the tail of fighters (F-16 design).
 *
 * All geometry is built through `addPart` so every detail is a distinct,
 * tagged mesh. Exterior skins are flagged `outer: true`; small mechanical
 * instruments (probes, sensor cells, panel gaps) are `outer: false`.
 */
export function buildFuselageDetails(shape: PartShape, ctx: PartBuildContext): THREE.Group {
  const group = new THREE.Group();

  // Catalogue dimensions are metres; WORLD_SCALE is folded in through ctx.scale.
  const L = Math.max(3, (shape.length ?? 15) * ctx.scale);
  const R = Math.max(0.25, (shape.radius ?? 0.8) * ctx.scale);
  const fighter = (shape.length ?? 15) < 20;
  // Intake arrangement comes from the source type (catalogue trait). Legacy
  // shapes without it keep the old heuristic: short airframes get a chin
  // intake, everything else now gets none instead of a borrowed F-16 scoop.
  const intake = shape.intake ?? (fighter ? 'chin' : 'none');

  /** Reproduce the fuselage shell taper so add-ons sit on the skin. */
  const bodyScale = (x: number): number => {
    const f = 0.5 - x / L; // 0 at the nose, 1 at the tail (matches body()).
    if (f <= 0) return 0.04;
    if (f >= 1) return 0.03;
    if (f < 0.18) return 0.04 + 0.96 * Math.sin((f / 0.18) * Math.PI * 0.5) ** 1.7;
    if (f > 0.76) return 0.03 + 0.97 * Math.sin(((1 - f) / 0.24) * Math.PI * 0.5) ** 1.5;
    return 1;
  };

  const skinMetal = tint(0x8e9aa6, true, 0.55);
  const panelLine = tint(0x58636d, false, 0.25);

  /** Mark a mesh as purely internal: solid in cutaway, hidden in normal view. */
  const markInternal = (mesh: THREE.Mesh): THREE.Mesh => {
    mesh.userData.outer = false;
    mesh.userData.internalOnly = true;
    mesh.visible = false;
    if (!/internal/i.test(mesh.name)) mesh.name = `internal ${mesh.name}`;
    return mesh;
  };

  // ---------------------------------------------------------------------
  // 1. Intake, arranged the way the source type arranges it: chin scoop
  //    (F-16/F-35), nose intake (MiG-15/21, F-86, F-104), paired side
  //    intakes (F-15/F-22/Su-27), or none (podded engines, propellers).
  // ---------------------------------------------------------------------
  if (intake === 'chin') {
  const mouthX = L * 0.3;
  const rearX = L * 0.08;
  const mouthY = -R * 0.72;
  const mouthW = R * (fighter ? 0.66 : 0.54); // half-width across Z
  const mouthH = R * (fighter ? 0.36 : 0.29); // half-height along Y

  /** Rounded-rectangle cross-section for an open, lofted intake duct. */
  const ductRing = (x: number, cy: number, w: number, h: number): Point[] => {
    const pts: Point[] = [];
    const sides = 12;
    const exponent = 3.2;
    for (let i = 0; i < sides; i += 1) {
      const a = (i / sides) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      pts.push({
        x,
        y: cy + h * Math.sign(s) * Math.abs(s) ** (2 / exponent),
        z: w * Math.sign(c) * Math.abs(c) ** (2 / exponent)
      });
    }
    return pts;
  };

  const cowl = loft(
    [
      ductRing(mouthX, mouthY, mouthW * 1.14, mouthH * 1.2),
      ductRing((mouthX + rearX) * 0.5, mouthY - R * 0.02, mouthW * 1.04, mouthH * 1.06),
      ductRing(rearX, -R * 0.5, mouthW * 0.82, mouthH * 0.72)
    ],
    false // open ends: the mouth is a separate dark surface
  );
  addPart(group, cowl, ctx.outer, ctx, true, undefined, undefined, 'Chin intake cowl');

  // Recessed, dark compressor-facing mouth, just inside the lip. It is an
  // exterior-visible surface (you look straight into it), so it stays shown.
  const mouth = addPart(
    group,
    new THREE.CircleGeometry(1, 24),
    tint(0x171e25, true, 0.2),
    ctx,
    true,
    { x: mouthX - R * 0.01, y: mouthY, z: 0 },
    { y: Math.PI / 2 },
    'Intake mouth'
  );
  mouth.scale.set(mouthW, mouthH, 1);

  // Rounded intake lip, elliptical to match the duct.
  const lip = addPart(
    group,
    new THREE.TorusGeometry(mouthW, R * 0.05, 6, 20),
    skinMetal,
    ctx,
    true,
    { x: mouthX, y: mouthY, z: 0 },
    { y: Math.PI / 2 },
    'Intake lip'
  );
  lip.scale.set(1, mouthH / mouthW, 1);

  // Supersonic-style centre inlet cone / spike, pointing into the relative wind.
  addPart(
    group,
    new THREE.ConeGeometry(mouthW * 0.34, mouthH * 1.8, 12),
    skinMetal,
    ctx,
    true,
    { x: mouthX + mouthH * 0.45, y: mouthY, z: 0 },
    { z: -Math.PI / 2 },
    'Inlet cone'
  );

  // Internal splitter / ramp along the floor of the duct.
  markInternal(
    addPart(
      group,
      new THREE.BoxGeometry(mouthX - rearX, R * 0.035, mouthW * 1.25),
      ctx.trim,
      ctx,
      false,
      { x: (mouthX + rearX) * 0.5, y: mouthY - mouthH * 0.72, z: 0 },
      undefined,
      'Intake splitter ramp'
    )
  );
  } else if (intake === 'nose') {
    // Circular intake in the nose itself, with a centre cone/spike feeding
    // the compressor face behind it (MiG-15/21, F-86 Sabre, F-104).
    const noseMouthX = L * 0.47;
    const noseR = R * 0.6;
    const noseMouth = addPart(
      group,
      new THREE.CircleGeometry(noseR, 24),
      tint(0x171e25, true, 0.2),
      ctx,
      true,
      { x: noseMouthX - R * 0.06, y: 0, z: 0 },
      { y: Math.PI / 2 },
      'Nose intake mouth'
    );
    noseMouth.scale.set(1, 1, 1);
    addPart(
      group,
      new THREE.TorusGeometry(noseR, R * 0.07, 8, 24),
      skinMetal,
      ctx,
      true,
      { x: noseMouthX, y: 0, z: 0 },
      { y: Math.PI / 2 },
      'Nose intake lip'
    );
    addPart(
      group,
      new THREE.ConeGeometry(noseR * 0.36, R * 1.1, 12),
      skinMetal,
      ctx,
      true,
      { x: noseMouthX + R * 0.3, y: 0, z: 0 },
      { z: -Math.PI / 2 },
      'Nose intake cone'
    );
  } else if (intake === 'side') {
    // Paired lateral intakes flanking the fuselage (twin-engine fighters,
    // Harrier): short ducts whose mouths face forward at ±Z.
    for (const side of [1, -1] as const) {
      const tag = side > 0 ? 'Starboard' : 'Port';
      const sideMouthX = L * 0.3;
      const sideRearX = L * 0.1;
      const sideY = -R * 0.08;
      const sideZ = side * R * 0.88;
      addPart(
        group,
        new THREE.CylinderGeometry(R * 0.52, R * 0.44, sideMouthX - sideRearX, 14, 1, true),
        ctx.outer,
        ctx,
        true,
        { x: (sideMouthX + sideRearX) * 0.5, y: sideY, z: sideZ },
        { z: Math.PI / 2 },
        `${tag} side intake cowl`
      );
      addPart(
        group,
        new THREE.CircleGeometry(R * 0.5, 20),
        tint(0x171e25, true, 0.2),
        ctx,
        true,
        { x: sideMouthX, y: sideY, z: sideZ },
        { y: Math.PI / 2 },
        `${tag} side intake mouth`
      );
      addPart(
        group,
        new THREE.TorusGeometry(R * 0.52, R * 0.055, 6, 20),
        skinMetal,
        ctx,
        true,
        { x: sideMouthX, y: sideY, z: sideZ },
        { y: Math.PI / 2 },
        `${tag} side intake lip`
      );
    }
  }

  // ---------------------------------------------------------------------
  // 2. Pitot probe and pitot-static side probes
  // ---------------------------------------------------------------------
  const noseX = L * 0.5;
  const probeLen = R * (fighter ? 1.55 : 1.15);

  // External air-data hardware sits proud of the radome, so it is exterior.
  addPart(
    group,
    new THREE.CylinderGeometry(R * 0.11, R * 0.14, R * 0.22, 10),
    skinMetal,
    ctx,
    true,
    { x: noseX - R * 0.04 },
    { z: Math.PI / 2 },
    'Pitot collar'
  );
  addPart(
    group,
    new THREE.CylinderGeometry(R * 0.032, R * 0.045, probeLen, 10),
    skinMetal,
    ctx,
    true,
    { x: noseX + probeLen * 0.5 },
    { z: Math.PI / 2 },
    'Pitot tube'
  );
  addPart(
    group,
    new THREE.ConeGeometry(R * 0.045, R * 0.18, 10),
    skinMetal,
    ctx,
    true,
    { x: noseX + probeLen + R * 0.09 },
    { z: -Math.PI / 2 },
    'Pitot tip'
  );

  // Flush pitot-static probes on each side sample undisturbed flow; a boolean
  // average of the two cancels sideslip position error.
  for (const side of [-1, 1] as const) {
    const px = L * 0.34;
    addPart(
      group,
      new THREE.CylinderGeometry(R * 0.025, R * 0.035, R * 0.5, 8),
      ctx.inner,
      ctx,
      false,
      { x: px, y: -R * 0.08, z: side * R * 0.94 * bodyScale(px) },
      { z: Math.PI / 2 },
      side < 0 ? 'Port pitot-static probe' : 'Starboard pitot-static probe'
    );
  }

  // ---------------------------------------------------------------------
  // 3. Blade antennas (two dorsal, two ventral)
  // ---------------------------------------------------------------------
  const bladeGeometry = (chord: number, height: number, thickness: number): THREE.BufferGeometry => {
    const profile = new THREE.Shape();
    profile.moveTo(0, 0);
    profile.lineTo(chord, 0);
    profile.lineTo(chord * 0.4, height);
    profile.lineTo(chord * 0.16, height);
    profile.closePath();
    const geo = new THREE.ExtrudeGeometry(profile, {
      depth: thickness,
      bevelEnabled: false,
      curveSegments: 2
    });
    geo.translate(0, 0, -thickness * 0.5);
    return geo;
  };

  const antennaChord = L * 0.05;
  const antennaHeight = R * 0.55;
  const antennaThickness = R * 0.06;
  const antennaStations: Array<{ x: number; down: boolean; name: string }> = [
    { x: L * 0.2, down: false, name: 'Forward dorsal blade antenna' },
    { x: -L * 0.16, down: false, name: 'Aft dorsal blade antenna' },
    { x: L * 0.1, down: true, name: 'Forward ventral blade antenna' },
    { x: -L * 0.24, down: true, name: 'Aft ventral blade antenna' }
  ];
  for (const station of antennaStations) {
    const surfaceY = R * bodyScale(station.x);
    markInternal(
      addPart(
        group,
        new THREE.BoxGeometry(antennaChord * 1.15, R * 0.07, antennaThickness * 3),
        ctx.inner,
        ctx,
        false,
        { x: station.x, y: station.down ? -surfaceY : surfaceY, z: 0 },
        undefined,
        `${station.name} base`
      )
    );
    addPart(
      group,
      bladeGeometry(antennaChord, antennaHeight, antennaThickness),
      ctx.outer,
      ctx,
      true,
      { x: station.x - antennaChord * 0.5, y: station.down ? -surfaceY : surfaceY, z: 0 },
      station.down ? { x: Math.PI } : undefined,
      station.name
    );
  }

  // ---------------------------------------------------------------------
  // 4. Navigation / anti-collision lights
  // ---------------------------------------------------------------------
  const lightMaterial = (colour: number, glow: number): THREE.MeshStandardMaterial => {
    const m = tint(colour, true, 0.05);
    m.emissive = new THREE.Color(glow);
    m.emissiveIntensity = 0.95;
    return m;
  };
  const redLens = lightMaterial(0xe0242b, 0x8b1014);
  const greenLens = lightMaterial(0x36d66a, 0x0c7a37);
  const whiteLens = lightMaterial(0xf4f8ff, 0x9fb4c8);

  const lensSize = Math.max(0.012, R * 0.09);
  const addLight = (
    colour: THREE.Material,
    x: number,
    y: number,
    z: number,
    name: string
  ): void => {
    markInternal(
      addPart(
        group,
        new THREE.BoxGeometry(lensSize * 2.4, lensSize * 1.5, lensSize * 0.9),
        ctx.inner,
        ctx,
        false,
        { x, y, z },
        undefined,
        `${name} housing`
      )
    );
    const lens = addPart(
      group,
      new THREE.SphereGeometry(lensSize, 10, 8),
      colour,
      ctx,
      true,
      { x, y, z: z + Math.sign(z) * lensSize * 0.5 },
      undefined,
      `${name} lens`
    );
    lens.scale.set(1.35, 0.85, 0.7);
  };

  // Port (left, -Z) is red; starboard (right, +Z) is green; the aft-facing
  // tail light is white, as far aft as practical.
  const navX = L * 0.14;
  addLight(redLens, navX, R * 0.05, -R * 0.95, 'Port navigation light');
  addLight(greenLens, navX, R * 0.05, R * 0.95, 'Starboard navigation light');
  // Sit the tail light on the tapered skin instead of burying it inside.
  const tailX = -L * 0.46;
  addLight(whiteLens, tailX, R * bodyScale(tailX) + lensSize, 0, 'Tail navigation light');

  // Beacon on the spine and a strobe under the belly (anti-collision system).
  addLight(redLens, -L * 0.05, R * bodyScale(-L * 0.05) + lensSize, 0, 'Upper red beacon');
  addLight(whiteLens, -L * 0.2, -R * bodyScale(-L * 0.2) - lensSize, 0, 'Lower white strobe');

  // ---------------------------------------------------------------------
  // 5. Access hatches - conformal skin patches
  // ---------------------------------------------------------------------
  // Flat boxes placed at a constant Z floated off the curved skin at their
  // top/bottom edges and read as bolted-on truss members. Instead, each hatch
  // is a thin lofted patch that follows the elliptical skin, with a restrained
  // scribed outline. Few, flush hatches keep the fuselage reading as smooth
  // continuous metal.
  const skinPoint = (x: number, angle: number, lift: number): THREE.Vector3 => {
    const sc = bodyScale(x);
    return new THREE.Vector3(
      x,
      Math.cos(angle) * (R * sc + lift),
      Math.sin(angle) * (R * sc * 0.94 + lift)
    );
  };

  const addHatch = (
    x0: number,
    x1: number,
    a0: number,
    a1: number,
    name: string
  ): void => {
    const lift = R * 0.006;
    const ring = (x: number): Point[] => {
      const pts: Point[] = [];
      const steps = 6;
      for (let i = 0; i <= steps; i += 1) {
        const a = a0 + ((a1 - a0) * i) / steps;
        const v = skinPoint(x, a, lift);
        pts.push({ x: v.x, y: v.y, z: v.z });
      }
      return pts;
    };
    addPart(
      group,
      loft([ring(x0), ring(x1)], false),
      ctx.trim,
      ctx,
      true,
      undefined,
      undefined,
      name
    );
    const p = (x: number, a: number): THREE.Vector3 => skinPoint(x, a, lift + R * 0.004);
    seam(group, ctx, p(x0, a0), p(x1, a0), R * 0.007, panelLine, `${name} edge`);
    seam(group, ctx, p(x0, a1), p(x1, a1), R * 0.007, panelLine, `${name} edge`);
    seam(group, ctx, p(x0, a0), p(x0, a1), R * 0.007, panelLine, `${name} edge`);
    seam(group, ctx, p(x1, a0), p(x1, a1), R * 0.007, panelLine, `${name} edge`);
  };

  for (const side of [-1, 1] as const) {
    const centre = side * Math.PI * 0.5;
    for (const [i, fx] of [0.28, 0.08, -0.13].entries()) {
      const x = L * fx;
      const halfLen = L * 0.04;
      addHatch(
        x - halfLen,
        x + halfLen,
        centre - 0.15,
        centre + 0.15,
        `Access hatch ${side}:${i}`
      );
    }
  }

  // ---------------------------------------------------------------------
  // 6. Spine walkway stripe, following the fuselage crown
  // ---------------------------------------------------------------------
  const walkwayStations: Point[][] = [];
  const walkwaySegments = 10;
  for (let i = 0; i <= walkwaySegments; i += 1) {
    const x = L * (0.34 - (0.68 * i) / walkwaySegments);
    const sc = bodyScale(x);
    const top = R * sc + R * 0.012;
    const halfWidth = R * 0.16 * sc;
    walkwayStations.push([
      { x, y: top - R * 0.006, z: -halfWidth },
      { x, y: top, z: 0 },
      { x, y: top - R * 0.006, z: halfWidth }
    ]);
  }
  addPart(
    group,
    loft(walkwayStations, false),
    ctx.trim,
    ctx,
    true,
    undefined,
    undefined,
    'Spine walkway'
  );
  for (let i = 0; i < walkwaySegments; i += 1) {
    const xa = L * (0.34 - (0.68 * i) / walkwaySegments);
    const xb = L * (0.34 - (0.68 * (i + 1)) / walkwaySegments);
    seam(
      group,
      ctx,
      new THREE.Vector3(xa, R * bodyScale(xa) + R * 0.018, 0),
      new THREE.Vector3(xb, R * bodyScale(xb) + R * 0.018, 0),
      R * 0.008,
      ctx.inner,
      'Walkway centreline'
    );
  }

  // ---------------------------------------------------------------------
  // 7. Chaff / flare dispenser blocks near the rear
  // ---------------------------------------------------------------------
  const dispenserX = -L * 0.3;
  const dispenserY = -R * 0.18;
  for (const side of [-1, 1] as const) {
    const sc = bodyScale(dispenserX);
    const dz = side * R * 0.9 * sc;
    addPart(
      group,
      new THREE.BoxGeometry(L * 0.1, R * 0.38, R * 0.12),
      ctx.trim,
      ctx,
      true,
      { x: dispenserX, y: dispenserY, z: dz },
      undefined,
      `${side < 0 ? 'Port' : 'Starboard'} dispenser block`
    );
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        markInternal(
          addPart(
            group,
            new THREE.CylinderGeometry(R * 0.05, R * 0.05, R * 0.03, 8),
            ctx.inner,
            ctx,
            false,
            {
              x: dispenserX + (col - 1) * L * 0.028,
              y: dispenserY + (row - 0.5) * R * 0.13,
              z: dz + side * R * 0.075
            },
            { x: side * Math.PI / 2 },
            'Flare cell'
          )
        );
      }
    }
  }

  // ---------------------------------------------------------------------
  // 8. Fighter-only ventral fins (F-16 style, canted outward under the tail)
  // ---------------------------------------------------------------------
  if (shape.ventralFins ?? fighter) {
    for (const side of [1, -1] as const) {
      const fin = wingHalf({
        span: R * 1.9,
        chord: L * 0.11,
        taper: 0.42,
        sweepDeg: 42,
        dihedralDeg: 0,
        thickness: 0.075,
        side
      });
      fin.rotateX(side === 1 ? Math.PI / 2 - 0.32 : -Math.PI / 2 + 0.32);
      addPart(
        group,
        fin,
        ctx.outer,
        ctx,
        true,
        { x: -L * 0.3, y: -R * 0.72, z: side * R * 0.38 },
        undefined,
        side > 0 ? 'Starboard ventral fin' : 'Port ventral fin'
      );
    }
  }

  return group;
}
