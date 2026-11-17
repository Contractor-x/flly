import * as THREE from 'three';
import { addPart, loft, tint, type PartBuildContext, type PartShape } from './shared.ts';

/**
 * Detailed afterburning convergent-divergent (C-D) exhaust nozzle.
 *
 * Geometry is modelled on variable-area iris / louver nozzles such as the
 * F100/F110/F119/F135 family: a wide inlet, a narrow (sonic) throat, and a
 * flared divergent exit built from overlapping petals with beaded seal lines,
 * actuating ring bands, a centrebody plug and a glowing afterburner core.
 *
 * The duct is deliberately ONE single continuous shell from inlet to flared
 * exit. There is no separate "primary" and "secondary" petal set and no
 * staggered/stepped petal rings: the petal divisions are only *surface lines*
 * drawn along the outside of the one lofted duct. That keeps the silhouette
 * unbroken from inlet to exit.
 *
 * Axis is X: the inlet faces +X, exhaust discharges toward -X. The group is
 * centred on the origin. All dimensions are metres, converted with ctx.scale.
 */
export function buildNozzle(shape: PartShape, ctx: PartBuildContext): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Exhaust nozzle';

  const scale = ctx.scale;
  const length = (shape.length ?? 3) * scale;
  const radius = (shape.radius ?? 0.6) * scale;

  // Normalised C-D profile from inlet (+X) to flared exit (-X).
  // x is a fraction of nozzle length, r a fraction of inlet radius.
  const profile: { x: number; r: number }[] = [
    { x: 0.5, r: 1.0 },    // inlet flange (wide)
    { x: 0.4, r: 0.98 },   // inlet shoulder
    { x: 0.18, r: 0.7 },   // convergent run
    { x: 0.02, r: 0.52 },  // throat (narrowest)
    { x: -0.14, r: 0.6 },  // start of divergence
    { x: -0.34, r: 0.78 }, // divergent run
    { x: -0.5, r: 0.88 }   // flared exit
  ];

  // Smooth the profile with a gentle centripetal spline so the convergent and
  // divergent runs flow into one another as a single continuous duct. Sampling
  // the curve (rather than using the seven raw corners) removes any faceting
  // or visible join at the throat.
  const curve = new THREE.CatmullRomCurve3(
    profile.map((p) => new THREE.Vector3(p.x * length, p.r * radius, 0)),
    false,
    'centripetal'
  );
  const stationCount = 28;
  const stations: { x: number; r: number }[] = [];
  for (let i = 0; i < stationCount; i += 1) {
    const p = curve.getPoint(i / (stationCount - 1));
    stations.push({ x: p.x, r: Math.max(p.y, radius * 0.4) });
  }

  const throat = stations.reduce((min, s) => (s.r < min.r ? s : min), stations[0]!);

  const wall = 0.06 * radius;        // structural wall thickness of the duct
  const sides = 40;                  // circumferential resolution
  const seamRadius = 0.008 * radius; // hairline petal division on the surface
  const petalCount = 14;

  /** One full circumferential ring of points at an axial station. */
  const ring = (x: number, r: number): { x: number; y: number; z: number }[] => {
    const pts: { x: number; y: number; z: number }[] = [];
    for (let i = 0; i < sides; i += 1) {
      const a = (i / sides) * Math.PI * 2;
      pts.push({ x, y: Math.cos(a) * r, z: Math.sin(a) * r });
    }
    return pts;
  };

  /** Add a slim tube following a path of 3-D points (surface line / seam). */
  const addLine = (
    points: THREE.Vector3[],
    material: THREE.Material,
    outer: boolean,
    name: string
  ): void => {
    const path = new THREE.CatmullRomCurve3(points);
    addPart(group, new THREE.TubeGeometry(path, 24, seamRadius, 5, false),
      material, ctx, outer, undefined, undefined, name);
  };

  // --- ONE continuous convergent-divergent shell ---------------------------
  // Exterior skin: a single loft running inlet -> throat -> flared exit.
  addPart(
    group,
    loft(stations.map((s) => ring(s.x, s.r)), false),
    ctx.outer,
    ctx,
    true,
    undefined,
    undefined,
    'Nozzle duct (single continuous C-D shell)'
  );

  // Interior lining of that same duct, visible in cutaway (the flowpath wall).
  addPart(
    group,
    loft(stations.map((s) => ring(s.x, s.r - wall)), false),
    ctx.inner,
    ctx,
    false,
    undefined,
    undefined,
    'Nozzle duct inner lining'
  );

  // Close the two open ends so the duct reads as one solid, unbroken piece:
  // annular rims join the exterior skin to the interior lining at each end.
  for (const [index, label] of [[0, 'inlet'], [stations.length - 1, 'exit']] as const) {
    const st = stations[index]!;
    addPart(
      group,
      loft([ring(st.x, st.r), ring(st.x, st.r - wall)], false),
      ctx.trim,
      ctx,
      true,
      undefined,
      undefined,
      `Nozzle ${label} rim`
    );
  }

  // --- Centrebody / plug: tapered cone pointing out through the exhaust -----
  addPart(
    group,
    new THREE.ConeGeometry(radius * 0.4, length * 0.7, 20),
    ctx.inner,
    ctx,
    false,
    { x: -0.18 * length },
    { z: Math.PI / 2 },
    'centrebody-plug'
  );
  addPart(
    group,
    new THREE.SphereGeometry(radius * 0.06, 10, 8),
    ctx.inner,
    ctx,
    false,
    { x: -0.53 * length },
    undefined,
    'centrebody-tip'
  );

  // --- Hot core + optional afterburner glow rings ---------------------------
  const hot = tint(0xff6a2a, false, 0.15);
  hot.emissive = new THREE.Color(0xff3a00);
  hot.emissiveIntensity = 1.8;
  addPart(
    group,
    new THREE.TorusGeometry(throat.r * 0.92, radius * 0.035, 8, 32),
    hot,
    ctx,
    false,
    { x: throat.x },
    { y: Math.PI / 2 },
    'hot-core-throat-ring'
  );

  // thrustKN is optional on PartShape; when absent we always include the glow.
  const thrustKN = (shape as PartShape & { thrustKN?: number }).thrustKN;
  const afterburner = thrustKN === undefined || thrustKN > 0;
  if (afterburner) {
    const glow = tint(0xff8a3a, false, 0.1);
    glow.emissive = new THREE.Color(0xff5a10);
    glow.emissiveIntensity = 0.9;
    addPart(
      group,
      new THREE.TorusGeometry(radius * 0.62, radius * 0.05, 8, 32),
      glow,
      ctx,
      false,
      { x: -0.22 * length },
      { y: Math.PI / 2 },
      'afterburner-glow-ring'
    );
  }

  // --- Petal divisions: SURFACE LINES on the single duct --------------------
  // These are shallow scribed lines riding just above the skin, not separate
  // physical petals. No X stagger, no split sets, no gap: the shell stays whole.
  for (let i = 0; i < petalCount; i += 1) {
    const a = (i / petalCount) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const points = stations.map((s) => {
      const r = s.r + seamRadius * 0.4;
      return new THREE.Vector3(s.x, ca * r, sa * r);
    });
    addLine(points, ctx.trim, true, `Petal seam ${i + 1}`);
  }

  // --- Circumferential seal rings / actuating ring bands --------------------
  const bands: { x: number; r: number; tube: number; mat: THREE.MeshStandardMaterial; name: string }[] = [
    { x: 0.4 * length, r: 0.98 * radius, tube: 0.03 * radius, mat: ctx.trim, name: 'inlet-clamp-band' },
    { x: throat.x, r: throat.r + seamRadius, tube: 0.025 * radius, mat: ctx.trim, name: 'throat-actuator-band' },
    { x: -0.34 * length, r: 0.78 * radius, tube: 0.03 * radius, mat: ctx.outer, name: 'exit-actuator-band' }
  ];
  for (const b of bands) {
    addPart(
      group,
      new THREE.TorusGeometry(b.r, b.tube, 8, 32),
      b.mat,
      ctx,
      true,
      { x: b.x },
      { y: Math.PI / 2 },
      b.name
    );
  }

  return group;
}
