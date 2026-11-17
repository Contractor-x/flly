import * as THREE from 'three';
import { addPart, loft, seam, tint, type PartBuildContext, type PartShape } from './shared.ts';

/**
 * Detailed aircraft cockpit / canopy assembly, centred on the origin with the
 * aircraft nose toward +X and the canopy on top (+Y).
 *
 * Geometry is informed by real fighter cockpits: a vacuum-formed polycarbonate
 * bubble canopy (Spitfire / F-16 / F-22 style) with visible frame bows and a
 * separate raked windshield panel, an ACES II / Martin-Baker style ejection
 * seat on guide rails, a HUD (projector + angled combiner), a glass instrument
 * panel with MFDs, a HOTAS side-stick, throttles and rudder pedals.
 *
 * Exterior skin (canopy glass, bows, windshield frame, spine) is tagged
 * `outer: true` so it fades in cutaway; everything inside the cockpit tub is
 * tagged `outer: false` and stays solid.
 */
export function buildCockpit(shape: PartShape, ctx: PartBuildContext): THREE.Group {
  const group = new THREE.Group();

  // Real dimensions are metres; scale them into world units (WORLD_SCALE).
  const L = Math.max(0.4, (shape.length ?? 2.6) * ctx.scale);
  const R = Math.max(0.2, (shape.radius ?? 0.72) * ctx.scale);

  // Sink the sill low into the fuselage so the glazing grows out of the body
  // instead of sitting on it like a box.
  const sillY = R * 0.06; // canopy sill / cockpit rim height
  const floorY = sillY - R * 1.05; // cockpit tub floor

  // A slightly lighter glazing lets the curved bubble silhouette read clearly.
  const canopyGlass = ctx.glass.clone();
  canopyGlass.color = new THREE.Color(0x2b6584);
  canopyGlass.opacity = 0.58;
  canopyGlass.userData.outer = true;

  // Small dedicated interior materials so components read distinctly.
  const harnessMat = tint(0xc08a3e, false, 0.1); // tan restraint webbing
  const screenMat = tint(0x2bb4d6, false, 0.25); // lit LCD / MFD glow
  const cushionMat = tint(0x262a30, false, 0.08); // seat cushion / backrest

  /* ------------------------------------------------------------------ */
  /* local helpers                                                        */
  /* ------------------------------------------------------------------ */

  interface Station { x: number; w: number; h: number }

  /** Open-topped elliptical arch surface lofted through canopy stations. */
  function canopySurface(stations: Station[], arcSteps = 14): THREE.BufferGeometry {
    const positions: number[] = [];
    const indices: number[] = [];
    for (const st of stations) {
      for (let i = 0; i <= arcSteps; i += 1) {
        const a = (i / arcSteps) * Math.PI; // +Z side -> over the top -> -Z side
        positions.push(st.x, sillY + st.h * Math.sin(a), st.w * Math.cos(a));
      }
    }
    const ring = arcSteps + 1;
    for (let s = 0; s < stations.length - 1; s += 1) {
      for (let i = 0; i < arcSteps; i += 1) {
        const a = s * ring + i;
        const b = s * ring + i + 1;
        const c = (s + 1) * ring + i + 1;
        const d = (s + 1) * ring + i;
        indices.push(a, b, c, a, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  /** A four-corner glass panel (used for the raked windshield). */
  function panel(
    bl: THREE.Vector3,
    br: THREE.Vector3,
    tr: THREE.Vector3,
    tl: THREE.Vector3
  ): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([
      bl.x, bl.y, bl.z, br.x, br.y, br.z, tr.x, tr.y, tr.z, tl.x, tl.y, tl.z
    ], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.computeVertexNormals();
    return geo;
  }

  /** An elliptical arch rib that hugs the bubble at a given station. */
  function archRib(st: Station, tube: number): THREE.BufferGeometry {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i += 1) {
      const a = (i / 16) * Math.PI;
      pts.push(new THREE.Vector3(st.x, sillY + st.h * Math.sin(a), st.w * Math.cos(a)));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, tube, 6, false);
  }

  /** A cylindrical strut between two points (frame or harness member). */
  function strut(
    from: THREE.Vector3,
    to: THREE.Vector3,
    radius: number,
    material: THREE.Material,
    outer: boolean,
    name: string
  ): void {
    const dir = new THREE.Vector3().subVectors(to, from);
    const geo = new THREE.CylinderGeometry(radius, radius, dir.length(), 8);
    const mesh = addPart(group, geo, material, ctx, outer, {
      x: (from.x + to.x) / 2,
      y: (from.y + to.y) / 2,
      z: (from.z + to.z) / 2
    }, undefined, name);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  }

  /* ------------------------------------------------------------------ */
  /* EXTERIOR: bubble canopy, frame bows, windshield                      */
  /* ------------------------------------------------------------------ */

  // Teardrop bubble: pinched to a point at the rear, swelling to a smooth dome
  // over the seat, then tapering to meet the windshield at the front. A spline
  // through the key stations removes the flat, box-like facets between bows.
  const keyStations: Station[] = [
    { x: -0.60 * L, w: 0.05 * R, h: 0.08 * R },
    { x: -0.48 * L, w: 0.44 * R, h: 0.52 * R },
    { x: -0.34 * L, w: 0.78 * R, h: 0.86 * R },
    { x: -0.16 * L, w: 0.96 * R, h: 1.02 * R },
    { x: 0.04 * L, w: 1.00 * R, h: 1.05 * R },
    { x: 0.18 * L, w: 0.90 * R, h: 0.95 * R },
    { x: 0.30 * L, w: 0.76 * R, h: 0.80 * R }
  ];
  const bubbleCurve = new THREE.CatmullRomCurve3(
    keyStations.map((st) => new THREE.Vector3(st.x, st.w, st.h)),
    false,
    'centripetal'
  );
  const bubble: Station[] = [];
  const bubbleSteps = 24;
  for (let i = 0; i <= bubbleSteps; i += 1) {
    const p = bubbleCurve.getPoint(i / bubbleSteps);
    bubble.push({ x: p.x, w: Math.max(p.y, 0.02 * R), h: Math.max(p.z, 0.02 * R) });
  }

  // Smooth fairing under the glazing: the bubble grows out of this blended
  // hump, which ties the sill into the fuselage skin on both sides.
  const fairRings: THREE.Vector3[][] = bubble.map((st) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 18; i += 1) {
      const a = (i / 18) * Math.PI * 2;
      pts.push(new THREE.Vector3(
        st.x,
        sillY - R * 0.11 + R * 0.11 * Math.sin(a),
        st.w * 1.06 * Math.cos(a)
      ));
    }
    return pts;
  });
  addPart(group, loft(fairRings, false), ctx.outer, ctx, true, undefined, undefined, 'Canopy sill fairing');

  // Transparent canopy glazing (the shell fades away in cutaway).
  addPart(group, canopySurface(bubble, 18), canopyGlass, ctx, true, undefined, undefined, 'Bubble canopy glass');

  // Slim frame bows following the smooth dome — details, not a box cage.
  for (const idx of [5, 10, 15, 20, 24]) {
    const st = bubble[idx]!;
    addPart(
      group,
      archRib(st, R * 0.028),
      ctx.trim,
      ctx,
      true,
      undefined,
      undefined,
      `Canopy bow ${idx}`
    );
  }

  // Distinct forward windshield panel, raked back toward the bubble.
  const wsBotX = 0.52 * L;
  const wsTopX = 0.30 * L;
  const wsBotW = 0.74 * R;
  const wsTopW = 0.74 * R;
  const wsTopH = 0.80 * R;
  addPart(group, panel(
    new THREE.Vector3(wsBotX, sillY, -wsBotW),
    new THREE.Vector3(wsBotX, sillY, wsBotW),
    new THREE.Vector3(wsTopX, sillY + wsTopH, wsTopW),
    new THREE.Vector3(wsTopX, sillY + wsTopH, -wsTopW)
  ), canopyGlass, ctx, true, undefined, undefined, 'Windshield panel');

  // Windshield frame: lower bow, two side posts and a centre muntin.
  const wsBase = new THREE.CylinderGeometry(R * 0.05, R * 0.05, 2 * wsBotW, 8);
  addPart(group, wsBase, ctx.trim, ctx, true, { x: wsBotX, y: sillY, z: 0 }, { x: Math.PI / 2 }, 'Windshield base bow');
  for (const side of [-1, 1] as const) {
    strut(
      new THREE.Vector3(wsBotX, sillY, side * wsBotW),
      new THREE.Vector3(wsTopX, sillY + wsTopH, side * wsTopW),
      R * 0.04,
      ctx.trim,
      true,
      'Windshield side frame'
    );
  }
  strut(
    new THREE.Vector3(wsBotX, sillY, 0),
    new THREE.Vector3(wsTopX, sillY + wsTopH, 0),
    R * 0.025,
    ctx.inner,
    true,
    'Windshield centre muntin'
  );

  // Canopy sill rails and a short dorsal spine behind the bubble.
  for (const side of [-1, 1] as const) {
    addPart(group, new THREE.BoxGeometry(L * 1.02, R * 0.09, R * 0.1), ctx.trim, ctx, true,
      { x: 0, y: sillY, z: side * R * 0.86 }, undefined, 'Canopy sill rail');
  }
  // Tapered teardrop spine continues the bubble aft into the fuselage rather
  // than ending in a blunt block.
  addPart(group, new THREE.ConeGeometry(0.52 * R, 0.42 * L, 20), ctx.outer, ctx, true,
    { x: -0.66 * L, y: sillY + R * 0.16, z: 0 }, { z: Math.PI / 2 }, 'Canopy dorsal spine');

  /* ------------------------------------------------------------------ */
  /* INTERIOR: cockpit tub                                                */
  /* ------------------------------------------------------------------ */

  addPart(group, new THREE.BoxGeometry(L, R * 0.09, R * 1.75), ctx.inner, ctx, false,
    { x: 0, y: floorY, z: 0 }, undefined, 'Cockpit floor');
  for (const side of [-1, 1] as const) {
    addPart(group, new THREE.BoxGeometry(L, R, R * 0.07), ctx.inner, ctx, false,
      { x: 0, y: sillY - R * 0.52, z: side * R * 0.87 }, undefined, 'Cockpit side wall');
  }
  addPart(group, new THREE.BoxGeometry(R * 0.08, R, R * 1.75), ctx.inner, ctx, false,
    { x: 0.5 * L, y: sillY - R * 0.52, z: 0 }, undefined, 'Instrument bulkhead');
  addPart(group, new THREE.BoxGeometry(R * 0.08, R * 0.7, R * 1.5), ctx.inner, ctx, false,
    { x: -0.5 * L, y: sillY - R * 0.65, z: 0 }, undefined, 'Aft bulkhead');

  /* ------------------------------------------------------------------ */
  /* INTERIOR: ACES II style ejection seat                               */
  /* ------------------------------------------------------------------ */

  const seatX = -0.10 * L;
  const panY = floorY + R * 0.5;
  const recline = 0.30; // ~17 degrees, typical of Western ejection seats
  const sin = Math.sin(recline);
  const cos = Math.cos(recline);

  // Twin ejection guide rails running up the back of the cockpit.
  for (const side of [-1, 1] as const) {
    addPart(group, new THREE.BoxGeometry(R * 0.09, R * 1.9, R * 0.06), ctx.trim, ctx, false,
      { x: seatX - 0.30 * R, y: floorY + R * 0.95, z: side * 0.2 * R },
      { z: recline * 0.5 }, 'Ejection guide rail');
  }

  // Seat pan, under-seat rocket pack, backrest, headrest and side panels.
  addPart(group, new THREE.BoxGeometry(R * 0.55, R * 0.14, R * 0.55), cushionMat, ctx, false,
    { x: seatX, y: panY, z: 0 }, undefined, 'Seat pan');
  addPart(group, new THREE.BoxGeometry(R * 0.5, R * 0.3, R * 0.42), ctx.inner, ctx, false,
    { x: seatX + 0.02 * R, y: panY - 0.22 * R, z: 0 }, undefined, 'Seat rocket pack');
  addPart(group, new THREE.BoxGeometry(R * 0.16, R * 0.95, R * 0.55), cushionMat, ctx, false,
    { x: seatX - 0.47 * R * sin, y: panY + 0.475 * R * cos, z: 0 },
    { z: recline }, 'Seat backrest');
  addPart(group, new THREE.BoxGeometry(R * 0.2, R * 0.32, R * 0.34), cushionMat, ctx, false,
    { x: seatX - 1.05 * R * sin, y: panY + 1.11 * R * cos, z: 0 },
    { z: recline }, 'Seat headrest');
  for (const side of [-1, 1] as const) {
    addPart(group, new THREE.BoxGeometry(R * 0.7, R * 0.5, R * 0.05), ctx.inner, ctx, false,
      { x: seatX - 0.05 * R, y: panY + 0.25 * R, z: side * 0.3 * R }, undefined, 'Seat side panel');
  }

  // Five-point style harness: two shoulder straps, lap belt and crotch strap.
  for (const side of [-1, 1] as const) {
    strut(
      new THREE.Vector3(seatX - 0.86 * R * sin, panY + 0.86 * R * cos, side * 0.15 * R),
      new THREE.Vector3(seatX + 0.06 * R, panY + 0.08 * R, side * 0.14 * R),
      R * 0.03, harnessMat, false, 'Shoulder harness strap'
    );
  }
  strut(
    new THREE.Vector3(seatX + 0.06 * R, panY + 0.12 * R, -0.22 * R),
    new THREE.Vector3(seatX + 0.06 * R, panY + 0.12 * R, 0.22 * R),
    R * 0.03, harnessMat, false, 'Lap belt'
  );
  strut(
    new THREE.Vector3(seatX + 0.06 * R, panY + 0.1 * R, 0),
    new THREE.Vector3(seatX + 0.2 * R, panY - 0.06 * R, 0),
    R * 0.025, harnessMat, false, 'Crotch strap'
  );

  // Ejection handle between the pilot's knees (ACES II / F-16 arrangement).
  addPart(group, new THREE.BoxGeometry(R * 0.18, R * 0.06, R * 0.22), ctx.accent, ctx, false,
    { x: seatX + 0.4 * R, y: panY + 0.02 * R, z: 0 }, undefined, 'Ejection handle');

  /* ------------------------------------------------------------------ */
  /* INTERIOR: HOTAS controls, pedals and side consoles                   */
  /* ------------------------------------------------------------------ */

  // Armrest-mounted side-stick (F-16 / F-22 style) on the right.
  strut(
    new THREE.Vector3(seatX + 0.12 * R, panY + 0.12 * R, 0.34 * R),
    new THREE.Vector3(seatX + 0.12 * R, panY + 0.46 * R, 0.34 * R),
    R * 0.035, ctx.inner, false, 'Side-stick shaft'
  );
  addPart(group, new THREE.BoxGeometry(R * 0.13, R * 0.17, R * 0.11), ctx.inner, ctx, false,
    { x: seatX + 0.12 * R, y: panY + 0.5 * R, z: 0.34 * R }, { z: -0.18 }, 'Side-stick grip');
  addPart(group, new THREE.BoxGeometry(R * 0.05, R * 0.03, R * 0.05), ctx.accent, ctx, false,
    { x: seatX + 0.1 * R, y: panY + 0.58 * R, z: 0.34 * R }, undefined, 'Side-stick trigger');

  // Throttle lever on the left console.
  addPart(group, new THREE.BoxGeometry(R * 0.3, R * 0.06, R * 0.16), ctx.inner, ctx, false,
    { x: seatX + 0.18 * R, y: panY + 0.12 * R, z: -0.34 * R }, undefined, 'Throttle quadrant');
  strut(
    new THREE.Vector3(seatX + 0.1 * R, panY + 0.16 * R, -0.34 * R),
    new THREE.Vector3(seatX + 0.2 * R, panY + 0.42 * R, -0.34 * R),
    R * 0.03, ctx.inner, false, 'Throttle lever'
  );

  // Twin rudder pedals with actuating stems.
  for (const side of [-1, 1] as const) {
    addPart(group, new THREE.BoxGeometry(R * 0.22, R * 0.16, R * 0.12), ctx.inner, ctx, false,
      { x: seatX + 0.52 * R, y: floorY + R * 0.3, z: side * 0.17 * R }, { z: -0.25 }, 'Rudder pedal');
    strut(
      new THREE.Vector3(seatX + 0.52 * R, floorY + R * 0.36, side * 0.17 * R),
      new THREE.Vector3(seatX + 0.62 * R, sillY - R * 0.2, side * 0.17 * R),
      R * 0.02, ctx.trim, false, 'Rudder pedal stem'
    );
  }

  // Side consoles carrying switch / button detail.
  for (const side of [-1, 1] as const) {
    addPart(group, new THREE.BoxGeometry(L * 0.6, R * 0.16, R * 0.2), ctx.inner, ctx, false,
      { x: -0.02 * L, y: sillY - R * 0.35, z: side * 0.72 * R }, undefined, 'Side console');
    for (let i = 0; i < 4; i += 1) {
      addPart(group, new THREE.BoxGeometry(R * 0.04, R * 0.03, R * 0.06), ctx.accent, ctx, false,
        { x: -0.24 * L + i * 0.13 * L, y: sillY - R * 0.24, z: side * 0.72 * R },
        undefined, 'Console switch');
    }
  }

  /* ------------------------------------------------------------------ */
  /* INTERIOR: glass instrument panel with MFDs                          */
  /* ------------------------------------------------------------------ */

  const panelX = 0.32 * L;
  addPart(group, new THREE.BoxGeometry(R * 0.18, R * 0.72, R * 1.5), ctx.inner, ctx, false,
    { x: panelX, y: sillY + R * 0.12, z: 0 }, { z: -0.2 }, 'Instrument panel');
  addPart(group, new THREE.BoxGeometry(R * 0.3, R * 0.06, R * 1.5), ctx.inner, ctx, false,
    { x: panelX - 0.12 * R, y: sillY + R * 0.5, z: 0 }, undefined, 'Instrument coaming');

  // Four multi-function displays (PFD, SD and two MFDs) on the panel face.
  const displayZs = [-0.5, -0.18, 0.18, 0.5];
  displayZs.forEach((z, i) => {
    const h = i === 1 || i === 2 ? R * 0.36 : R * 0.3;
    addPart(group, new THREE.BoxGeometry(R * 0.03, h, R * 0.3), screenMat, ctx, false,
      { x: panelX - 0.11 * R, y: sillY + R * 0.18, z: z * R }, undefined, `MFD display ${i + 1}`);
  });
  // Integrated control panel (ICP) keypad with a grid of tiny buttons.
  addPart(group, new THREE.BoxGeometry(R * 0.04, R * 0.16, R * 0.34), ctx.inner, ctx, false,
    { x: panelX - 0.12 * R, y: sillY - R * 0.16, z: 0 }, undefined, 'ICP keypad');
  for (let r = 0; r < 2; r += 1) {
    for (let c = 0; c < 5; c += 1) {
      addPart(group, new THREE.BoxGeometry(R * 0.015, R * 0.02, R * 0.03), ctx.accent, ctx, false,
        { x: panelX - 0.145 * R, y: sillY - R * 0.1 - r * R * 0.06, z: (c - 2) * R * 0.06 },
        undefined, 'ICP button');
    }
  }

  /* ------------------------------------------------------------------ */
  /* INTERIOR: head-up display (projector + combiner)                     */
  /* ------------------------------------------------------------------ */

  addPart(group, new THREE.BoxGeometry(R * 0.3, R * 0.18, R * 0.34), ctx.inner, ctx, false,
    { x: 0.36 * L, y: sillY + R * 0.86, z: 0 }, undefined, 'HUD projector unit');
  const hudLens = new THREE.CylinderGeometry(R * 0.07, R * 0.07, R * 0.03, 12);
  addPart(group, hudLens, screenMat, ctx, false,
    { x: 0.36 * L - R * 0.16, y: sillY + R * 0.86, z: 0 }, { z: Math.PI / 2 }, 'HUD projector lens');

  // Angled flat combiner between the projector and the pilot's eye line.
  addPart(group, new THREE.BoxGeometry(R * 0.02, R * 0.4, R * 0.44), ctx.glass, ctx, false,
    { x: 0.2 * L, y: sillY + R * 0.66, z: 0 }, { z: -0.4 }, 'HUD combiner glass');

  /* ------------------------------------------------------------------ */
  /* INTERIOR: seam panel lines and structural ribs                      */
  /* ------------------------------------------------------------------ */

  for (const z of [-0.5, 0, 0.5]) {
    seam(group, ctx,
      new THREE.Vector3(-0.45 * L, floorY + R * 0.055, z * R),
      new THREE.Vector3(0.45 * L, floorY + R * 0.055, z * R),
      R * 0.012, ctx.trim, 'Floor panel seam');
  }
  for (const x of [-0.2 * L, 0.2 * L]) {
    seam(group, ctx,
      new THREE.Vector3(x, floorY + R * 0.055, -0.8 * R),
      new THREE.Vector3(x, floorY + R * 0.055, 0.8 * R),
      R * 0.012, ctx.trim, 'Floor cross rib');
    for (const side of [-1, 1] as const) {
      seam(group, ctx,
        new THREE.Vector3(x, floorY + R * 0.06, side * 0.875 * R),
        new THREE.Vector3(x, sillY - R * 0.05, side * 0.875 * R),
        R * 0.012, ctx.trim, 'Bulkhead frame rib');
    }
  }

  return group;
}
