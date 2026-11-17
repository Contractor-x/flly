import * as THREE from 'three';
import { addPart, loft, seam, tint, type PartBuildContext, type PartShape } from './shared.ts';
import type { CockpitEra, CockpitStyle } from '../parametricGeometry.ts';

/**
 * Era- and role-specific aircraft cockpit / canopy assembly, centred on the
 * origin with the aircraft nose toward +X and the canopy on top (+Y).
 *
 * Five canopy styles are derived from the source aircraft spec and carried on
 * the part's engineering properties:
 *   - `framed` / WW2: angular greenhouse, rectangular panes and muntins, round
 *     analogue instruments, plain seat, no HUD;
 *   - `framed` / early jet: tighter canopy, basic HUD, two MFDs and analogue
 *     backup dials, simple ejection seat;
 *   - `bubble` / modern fighter: one-piece tinted dome, wide HUD combiner,
 *     four-plus colour MFDs and an ACES II style ejection seat;
 *   - `side-by-side`: wider two-place canopy, yokes for both pilots, twin
 *     instrument clusters;
 *   - `tandem`: long bubble with a mid bow, two seats in line, dual controls;
 *   - `flat-windscreen`: airliner / transport / bomber flight-deck greenhouse.
 *
 * Exterior skin (canopy glass, bows, windshield frame, spine) is tagged
 * `outer: true`; everything inside the tub is `outer: false`, named `internal…`
 * and stays solid in the cutaway view.
 */
export function buildCockpit(shape: PartShape, ctx: PartBuildContext): THREE.Group {
  const group = new THREE.Group();

  // Real dimensions are metres; scale them into world units (WORLD_SCALE).
  const L = Math.max(0.4, (shape.length ?? 2.6) * ctx.scale);
  const R = Math.max(0.2, (shape.radius ?? 0.72) * ctx.scale);

  // Cockpit variants travel with the part, never with the host airframe.
  const style: CockpitStyle = shape.canopyStyle ?? 'bubble';
  const era: CockpitEra = shape.era ?? 'modern';
  const seats = Math.max(1, Math.min(2, Math.round(shape.seatCount ?? 1)));
  const tintLevel = THREE.MathUtils.clamp(shape.glassTint ?? 0.22, 0, 0.5);
  const hasHud = shape.hud ?? era !== 'ww2';

  const wide = style === 'side-by-side' || style === 'flat-windscreen';
  const tandem = style === 'tandem';
  const framed = style === 'framed' || style === 'flat-windscreen';
  const flat = style === 'flat-windscreen';
  const modern = era === 'modern';
  const ww2 = era === 'ww2';

  const canopyL = L * (tandem ? 1.32 : wide ? 0.94 : 1);
  const canopyR = R * (wide ? 1.32 : tandem ? 0.96 : 1);
  const sillY = R * 0.06;
  const floorY = sillY - R * 1.05;
  const panY = floorY + R * 0.5;

  /* ------------------------------------------------------------------ */
  /* materials                                                           */
  /* ------------------------------------------------------------------ */

  // Clear pale blue for early GA / WW2 glazing; dark blue-grey for modern
  // fighters, with a gold cast for the very darkest (F-35 style) tints.
  const tintMix = THREE.MathUtils.clamp((tintLevel - 0.05) / 0.37, 0, 1);
  const goldMix = THREE.MathUtils.clamp((tintLevel - 0.32) / 0.13, 0, 1);
  const canopyGlass = ctx.glass.clone();
  canopyGlass.color = new THREE.Color(0xa9d7e8)
    .lerp(new THREE.Color(0x35454c), tintMix)
    .lerp(new THREE.Color(0xa07c2c), goldMix * 0.72);
  canopyGlass.opacity = 0.4 + tintMix * 0.3;
  canopyGlass.transmission = 0.74 - tintMix * 0.3;
  canopyGlass.userData.outer = true;

  const hudGlass = canopyGlass.clone();
  hudGlass.userData.outer = false;
  hudGlass.opacity = 0.52;

  const seatMat = tint(0x262a30, false, 0.08);
  const harnessMat = tint(ww2 ? 0x8c7350 : 0xc08a3e, false, 0.1);
  const screenMat = tint(modern ? 0x2bb4d6 : 0x3fd08a, false, 0.25);
  const dialMat = tint(ww2 ? 0xe6d8b2 : 0x1b2731, false, 0.12);
  const needleMat = tint(ww2 ? 0xb1342c : 0x6fe0a0, false, 0.1);

  /* ------------------------------------------------------------------ */
  /* local helpers                                                        */
  /* ------------------------------------------------------------------ */

  interface Station { x: number; w: number; h: number }
  type SeatKind = 'aces' | 'ejection' | 'simple';

  interface SeatSlot {
    x: number;
    z: number;
    label: string;
  }

  /** Open-topped elliptical arch surface lofted through canopy stations. */
  function canopySurface(stations: Station[], arcSteps = 14, flatTop = false): THREE.BufferGeometry {
    const positions: number[] = [];
    const indices: number[] = [];
    for (const st of stations) {
      for (let i = 0; i <= arcSteps; i += 1) {
        const a = (i / arcSteps) * Math.PI; // +Z side -> over the top -> -Z side
        const lift = flatTop ? Math.sin(a) ** 0.62 : Math.sin(a);
        positions.push(st.x, sillY + st.h * lift, st.w * Math.cos(a));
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

  /** A four-corner glass panel (windscreen, side window, roof or rear pane). */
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

  /** Interpolate key canopy stations: smoothed for bubbles, angular for framed. */
  function makeStations(keys: Station[], steps: number, smooth: boolean): Station[] {
    if (smooth) {
      const curve = new THREE.CatmullRomCurve3(
        keys.map((st) => new THREE.Vector3(st.x, st.w, st.h)),
        false,
        'centripetal'
      );
      return Array.from({ length: steps + 1 }, (_, i) => {
        const p = curve.getPoint(i / steps);
        return { x: p.x, w: Math.max(p.y, 0.02 * R), h: Math.max(p.z, 0.02 * R) };
      });
    }
    const result: Station[] = [];
    for (let i = 0; i <= steps; i += 1) {
      const t = (i / steps) * (keys.length - 1);
      const seg = Math.min(keys.length - 2, Math.floor(t));
      const f = t - seg;
      const a = keys[seg]!;
      const b = keys[seg + 1]!;
      result.push({
        x: a.x + (b.x - a.x) * f,
        w: a.w + (b.w - a.w) * f,
        h: a.h + (b.h - a.h) * f
      });
    }
    return result;
  }

  /** An elliptical arch rib that hugs the canopy at a given station. */
  function archRib(st: Station, tube: number, flatTop = false): THREE.BufferGeometry {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i += 1) {
      const a = (i / 16) * Math.PI;
      const lift = flatTop ? Math.sin(a) ** 0.62 : Math.sin(a);
      pts.push(new THREE.Vector3(st.x, sillY + st.h * lift, st.w * Math.cos(a)));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, tube, 6, false);
  }

  /** A cylindrical strut between two points (frame, stick or harness member). */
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

  /** A round analogue instrument: bezel, face and needle facing the pilot. */
  function gauge(x: number, y: number, z: number, radius: number, label: string): void {
    addPart(group, new THREE.TorusGeometry(radius, radius * 0.14, 6, 12), ctx.trim, ctx, false,
      { x, y, z }, { y: Math.PI / 2 }, `internal ${label} bezel`);
    addPart(group, new THREE.CircleGeometry(radius * 0.82, 12), dialMat, ctx, false,
      { x: x - R * 0.012, y, z }, { y: -Math.PI / 2 }, `internal ${label} face`);
    strut(
      new THREE.Vector3(x - R * 0.024, y, z),
      new THREE.Vector3(x - R * 0.024, y + radius * 0.58, z + radius * 0.24),
      R * 0.012, needleMat, false, `internal ${label} needle`
    );
  }

  /** A small rectangular multi-function display on the instrument board. */
  function mfd(x: number, y: number, z: number, width: number, height: number, label: string): void {
    addPart(group, new THREE.BoxGeometry(R * 0.03, height, width), screenMat, ctx, false,
      { x, y, z }, undefined, `internal ${label}`);
    addPart(group, new THREE.BoxGeometry(R * 0.045, height * 1.12, R * 0.03), ctx.inner, ctx, false,
      { x: x + R * 0.015, y, z: z - width * 0.53 }, undefined, `internal ${label} bezel`);
  }

  /* ------------------------------------------------------------------ */
  /* seat slots and seat construction                                     */
  /* ------------------------------------------------------------------ */

  const seatSlots: SeatSlot[] = [];
  if (tandem || (seats === 2 && !wide)) {
    seatSlots.push({ x: -0.32 * canopyL, z: 0, label: 'Rear' });
    seatSlots.push({ x: 0.14 * canopyL, z: 0, label: 'Front' });
  } else if (wide && seats === 2) {
    seatSlots.push({ x: -0.1 * canopyL, z: -0.3 * canopyR, label: 'Port' });
    seatSlots.push({ x: -0.1 * canopyL, z: 0.3 * canopyR, label: 'Starboard' });
  } else {
    seatSlots.push({ x: -0.1 * canopyL, z: wide ? -0.28 * canopyR : 0, label: 'Pilot' });
  }

  // Tandem trainers (no HUD) keep plain seats; tandem fighters get ejection
  // seats just like single-seat jets of the same era.
  const seatKind: SeatKind =
    modern && (style === 'bubble' || (style === 'tandem' && hasHud)) ? 'aces'
      : era === 'jet' && (style === 'bubble' || style === 'framed' || style === 'tandem') ? 'ejection'
        : 'simple';

  function buildSeat(slot: SeatSlot, kind: SeatKind): void {
    const sx = slot.x;
    const sz = slot.z;
    const name = (part: string): string => `internal ${slot.label} ${part}`;
    const recline = kind === 'simple' ? 0.14 : 0.3;
    const sin = Math.sin(recline);
    const cos = Math.cos(recline);

    if (kind !== 'simple') {
      for (const side of [-1, 1] as const) {
        addPart(group, new THREE.BoxGeometry(R * 0.09, R * 1.9, R * 0.06), ctx.trim, ctx, false,
          { x: sx - 0.3 * R, y: floorY + R * 0.95, z: sz + side * 0.2 * R },
          { z: recline * 0.5 }, name('ejection guide rail'));
      }
    }

    addPart(group, new THREE.BoxGeometry(R * 0.55, R * 0.14, R * 0.55), seatMat, ctx, false,
      { x: sx, y: panY, z: sz }, undefined, name('seat cushion'));
    if (kind === 'aces') {
      addPart(group, new THREE.BoxGeometry(R * 0.5, R * 0.3, R * 0.42), ctx.inner, ctx, false,
        { x: sx + 0.02 * R, y: panY - 0.22 * R, z: sz }, undefined, name('seat rocket pack'));
    }
    addPart(group, new THREE.BoxGeometry(R * 0.16, R * 0.95, R * 0.55), seatMat, ctx, false,
      { x: sx - 0.47 * R * sin, y: panY + 0.475 * R * cos, z: sz },
      { z: recline }, name('seat backrest'));
    addPart(group, new THREE.BoxGeometry(R * 0.2, R * (kind === 'simple' ? 0.22 : 0.32), R * 0.34),
      seatMat, ctx, false,
      { x: sx - 1.05 * R * sin, y: panY + (kind === 'simple' ? 0.96 : 1.11) * R * cos, z: sz },
      { z: recline }, name('seat headrest'));
    if (kind === 'aces') {
      for (const side of [-1, 1] as const) {
        addPart(group, new THREE.BoxGeometry(R * 0.7, R * 0.5, R * 0.05), ctx.inner, ctx, false,
          { x: sx - 0.05 * R, y: panY + 0.25 * R, z: sz + side * 0.3 * R },
          undefined, name('seat side panel'));
      }
    }

    // WW2 / GA seats get a lap belt only; ejection seats get the full harness.
    if (kind !== 'simple') {
      for (const side of [-1, 1] as const) {
        strut(
          new THREE.Vector3(sx - 0.86 * R * sin, panY + 0.86 * R * cos, sz + side * 0.15 * R),
          new THREE.Vector3(sx + 0.06 * R, panY + 0.08 * R, sz + side * 0.14 * R),
          R * 0.03, harnessMat, false, name('shoulder harness strap')
        );
      }
    }
    strut(
      new THREE.Vector3(sx + 0.06 * R, panY + 0.12 * R, sz - 0.22 * R),
      new THREE.Vector3(sx + 0.06 * R, panY + 0.12 * R, sz + 0.22 * R),
      R * 0.03, harnessMat, false, name('lap belt')
    );
    if (kind === 'aces') {
      strut(
        new THREE.Vector3(sx + 0.06 * R, panY + 0.1 * R, sz),
        new THREE.Vector3(sx + 0.2 * R, panY - 0.06 * R, sz),
        R * 0.025, harnessMat, false, name('crotch strap')
      );
      addPart(group, new THREE.BoxGeometry(R * 0.18, R * 0.06, R * 0.22), ctx.accent, ctx, false,
        { x: sx + 0.4 * R, y: panY + 0.02 * R, z: sz }, undefined, name('ejection handle'));
    }
  }

  /* ------------------------------------------------------------------ */
  /* EXTERIOR: canopy shell, bows and windscreen                          */
  /* ------------------------------------------------------------------ */

  if (flat) {
    // Airliner / transport / bomber flight deck: flat panes, square corners
    // and vertical mullions instead of a curved bubble.
    const rearX = -0.62 * canopyL;
    const frontBottomX = 0.62 * canopyL;
    const frontTopX = 0.4 * canopyL;
    const topY = sillY + 1.02 * R;
    const halfW = 0.82 * canopyR;
    const midX = -0.12 * canopyL;

    addPart(group, new THREE.BoxGeometry(canopyL * 1.28, R * 0.1, halfW * 2), ctx.outer, ctx, true,
      { x: -0.02 * canopyL, y: sillY - R * 0.04, z: 0 }, undefined, 'Flat windshield sill fairing');

    addPart(group, panel(
      new THREE.Vector3(rearX, topY, -halfW),
      new THREE.Vector3(rearX, topY, halfW),
      new THREE.Vector3(frontTopX, topY, halfW),
      new THREE.Vector3(frontTopX, topY, -halfW)
    ), canopyGlass, ctx, true, undefined, undefined, 'Flight deck roof glass');

    for (const side of [-1, 1] as const) {
      addPart(group, panel(
        new THREE.Vector3(frontBottomX, sillY, 0),
        new THREE.Vector3(frontBottomX, sillY, side * halfW),
        new THREE.Vector3(frontTopX, topY, side * halfW),
        new THREE.Vector3(frontTopX, topY, 0)
      ), canopyGlass, ctx, true, undefined, undefined, 'Flight deck windshield pane');

      const sideStations = [rearX, midX, frontTopX];
      for (let i = 0; i < sideStations.length - 1; i += 1) {
        addPart(group, panel(
          new THREE.Vector3(sideStations[i]!, sillY, side * halfW),
          new THREE.Vector3(sideStations[i + 1]!, sillY, side * halfW),
          new THREE.Vector3(sideStations[i + 1]!, topY, side * halfW),
          new THREE.Vector3(sideStations[i]!, topY, side * halfW)
        ), canopyGlass, ctx, true, undefined, undefined, 'Flight deck side window');
      }
    }

    addPart(group, panel(
      new THREE.Vector3(rearX, sillY, -halfW),
      new THREE.Vector3(rearX, sillY, halfW),
      new THREE.Vector3(rearX, topY, halfW),
      new THREE.Vector3(rearX, topY, -halfW)
    ), canopyGlass, ctx, true, undefined, undefined, 'Flight deck rear pane');

    // Framing: roof rails, base rails, front posts, centre muntin and mullions.
    for (const side of [-1, 1] as const) {
      strut(new THREE.Vector3(rearX, topY, side * halfW),
        new THREE.Vector3(frontTopX, topY, side * halfW), R * 0.035, ctx.trim, true, 'Roof rail');
      strut(new THREE.Vector3(rearX, sillY, side * halfW),
        new THREE.Vector3(frontBottomX, sillY, side * halfW), R * 0.045, ctx.trim, true, 'Windshield base rail');
      strut(new THREE.Vector3(frontBottomX, sillY, side * halfW),
        new THREE.Vector3(frontTopX, topY, side * halfW), R * 0.04, ctx.trim, true, 'Windshield side post');
      strut(new THREE.Vector3(midX, sillY, side * halfW),
        new THREE.Vector3(midX, topY, side * halfW), R * 0.035, ctx.trim, true, 'Side window mullion');
      strut(new THREE.Vector3(rearX, sillY, side * halfW),
        new THREE.Vector3(rearX, topY, side * halfW), R * 0.04, ctx.trim, true, 'Rear window post');
    }
    strut(new THREE.Vector3(frontBottomX, sillY, 0),
      new THREE.Vector3(frontTopX, topY, 0), R * 0.03, ctx.trim, true, 'Windshield centre muntin');
    strut(new THREE.Vector3(frontBottomX - R * 0.08, sillY + R * 0.52, -halfW * 0.98),
      new THREE.Vector3(frontBottomX - R * 0.08, sillY + R * 0.52, halfW * 0.98),
      R * 0.025, ctx.trim, true, 'Windshield crossbar');
  } else {
    // Curved canopies: teardrop bubble for fighters, flatter angular sections
    // for framed WW2 / early-jet enclosures and the two-place styles.
    const keys: Station[] = framed ? [
      { x: -0.62 * canopyL, w: 0.08 * canopyR, h: 0.1 * canopyR },
      { x: -0.46 * canopyL, w: 0.6 * canopyR, h: 0.58 * canopyR },
      { x: -0.22 * canopyL, w: 0.86 * canopyR, h: 0.82 * canopyR },
      { x: 0.08 * canopyL, w: 0.88 * canopyR, h: 0.84 * canopyR },
      { x: 0.3 * canopyL, w: 0.68 * canopyR, h: 0.68 * canopyR }
    ] : [
      { x: -0.6 * canopyL, w: 0.05 * canopyR, h: 0.08 * canopyR },
      { x: -0.48 * canopyL, w: 0.44 * canopyR, h: 0.52 * canopyR },
      { x: -0.34 * canopyL, w: 0.78 * canopyR, h: 0.86 * canopyR },
      { x: -0.16 * canopyL, w: 0.96 * canopyR, h: 1.02 * canopyR },
      { x: 0.04 * canopyL, w: 1.0 * canopyR, h: 1.05 * canopyR },
      { x: 0.18 * canopyL, w: 0.9 * canopyR, h: 0.95 * canopyR },
      { x: 0.3 * canopyL, w: 0.76 * canopyR, h: 0.8 * canopyR }
    ];
    const bubble = makeStations(keys, 24, !framed);

    // Smooth fairing under the glazing ties the sill into the fuselage skin.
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

    addPart(group, canopySurface(bubble, 18, framed), canopyGlass, ctx, true,
      undefined, undefined, framed ? 'Framed canopy glass' : 'Bubble canopy glass');

    // Bow count is a strong silhouette cue: three for a modern one-piece
    // dome, five for a tandem trainer, six for a WW2 framed greenhouse.
    const bowFractions: number[] = tandem
      ? [0.08, 0.28, 0.5, 0.72, 0.92]
      : style === 'bubble'
        ? modern ? [0.18, 0.5, 0.82] : [0.15, 0.38, 0.62, 0.85]
        : style === 'side-by-side'
          ? [0.14, 0.5, 0.86]
          : ww2
            ? [0.08, 0.24, 0.4, 0.56, 0.72, 0.9]
            : [0.12, 0.38, 0.64, 0.9];
    bowFractions.forEach((fraction, index) => {
      const st = bubble[Math.round(fraction * 24)]!;
      addPart(group, archRib(st, framed ? R * 0.038 : R * 0.026, framed), ctx.trim, ctx, true,
        undefined, undefined, `Canopy bow ${index + 1}`);
    });

    // Forward windshield: wide and divided on framed / side-by-side styles,
    // narrow and single-piece on fighters.
    const wsBotX = (framed ? 0.56 : 0.52) * canopyL;
    const wsTopX = (framed ? 0.32 : 0.3) * canopyL;
    const wsBotW = (framed ? 0.7 : tandem ? 0.6 : wide ? 0.82 : 0.74) * canopyR;
    const wsTopW = wsBotW;
    const wsTopH = (framed ? 0.7 : 0.8) * R;
    // WW2/GA glass is divided into rectangular panes; early jets use a single
    // narrow wraparound windshield even when the rear canopy is still framed.
    const divided = (framed && ww2) || style === 'side-by-side';

    if (divided) {
      for (const side of [-1, 1] as const) {
        addPart(group, panel(
          new THREE.Vector3(wsBotX, sillY, 0),
          new THREE.Vector3(wsBotX, sillY, side * wsBotW),
          new THREE.Vector3(wsTopX, sillY + wsTopH, side * wsTopW),
          new THREE.Vector3(wsTopX, sillY + wsTopH, 0)
        ), canopyGlass, ctx, true, undefined, undefined, 'Rectangular windshield pane');
      }
    } else {
      addPart(group, panel(
        new THREE.Vector3(wsBotX, sillY, -wsBotW),
        new THREE.Vector3(wsBotX, sillY, wsBotW),
        new THREE.Vector3(wsTopX, sillY + wsTopH, wsTopW),
        new THREE.Vector3(wsTopX, sillY + wsTopH, -wsTopW)
      ), canopyGlass, ctx, true, undefined, undefined, 'Windshield panel');
    }

    const baseBow = new THREE.CylinderGeometry(R * 0.05, R * 0.05, 2 * wsBotW, 8);
    addPart(group, baseBow, ctx.trim, ctx, true,
      { x: wsBotX, y: sillY, z: 0 }, { x: Math.PI / 2 }, 'Windshield base bow');
    for (const side of [-1, 1] as const) {
      strut(new THREE.Vector3(wsBotX, sillY, side * wsBotW),
        new THREE.Vector3(wsTopX, sillY + wsTopH, side * wsTopW),
        R * 0.04, ctx.trim, true, 'Windshield side frame');
    }
    if (divided) {
      strut(new THREE.Vector3(wsBotX, sillY, 0),
        new THREE.Vector3(wsTopX, sillY + wsTopH, 0),
        R * 0.028, ctx.trim, true, 'Windshield centre muntin');
      strut(new THREE.Vector3(wsBotX - R * 0.08, sillY + wsTopH * 0.52, -wsBotW * 0.98),
        new THREE.Vector3(wsBotX - R * 0.08, sillY + wsTopH * 0.52, wsBotW * 0.98),
        R * 0.024, ctx.trim, true, 'Windshield crossbar');
    }
  }

  // Sill rails and a tapered dorsal spine continue the canopy into the fuselage.
  for (const side of [-1, 1] as const) {
    addPart(group, new THREE.BoxGeometry(canopyL * 1.02, R * 0.09, R * 0.1), ctx.trim, ctx, true,
      { x: 0, y: sillY, z: side * canopyR * 0.86 }, undefined, 'Canopy sill rail');
  }
  addPart(group, new THREE.ConeGeometry(0.52 * canopyR, 0.42 * canopyL, 20), ctx.outer, ctx, true,
    { x: -0.66 * canopyL, y: sillY + R * 0.16, z: 0 }, { z: Math.PI / 2 }, 'Canopy dorsal spine');

  /* ------------------------------------------------------------------ */
  /* INTERIOR: cockpit tub                                                */
  /* ------------------------------------------------------------------ */

  addPart(group, new THREE.BoxGeometry(canopyL, R * 0.09, canopyR * 1.75), ctx.inner, ctx, false,
    { x: 0, y: floorY, z: 0 }, undefined, 'internal Cockpit floor');
  for (const side of [-1, 1] as const) {
    addPart(group, new THREE.BoxGeometry(canopyL, R, R * 0.07), ctx.inner, ctx, false,
      { x: 0, y: sillY - R * 0.52, z: side * canopyR * 0.87 }, undefined, 'internal Cockpit side wall');
  }
  addPart(group, new THREE.BoxGeometry(R * 0.08, R, canopyR * 1.75), ctx.inner, ctx, false,
    { x: 0.5 * canopyL, y: sillY - R * 0.52, z: 0 }, undefined, 'internal Front bulkhead');
  addPart(group, new THREE.BoxGeometry(R * 0.08, R * 0.7, canopyR * 1.5), ctx.inner, ctx, false,
    { x: -0.5 * canopyL, y: sillY - R * 0.65, z: 0 }, undefined, 'internal Aft bulkhead');

  for (const slot of seatSlots) buildSeat(slot, seatKind);

  /* ------------------------------------------------------------------ */
  /* INTERIOR: flight controls (hotas, yokes or centre sticks)            */
  /* ------------------------------------------------------------------ */

  const primary = seatSlots[seatSlots.length - 1]!;

  if (wide) {
    // Side-by-side trainers / GA aircraft: a yoke and pedal set for each seat.
    for (const slot of seatSlots) {
      strut(new THREE.Vector3(slot.x + 0.44 * R, panY - 0.02 * R, slot.z),
        new THREE.Vector3(slot.x + 0.46 * R, panY + 0.36 * R, slot.z),
        R * 0.03, ctx.inner, false, `internal ${slot.label} control column`);
      addPart(group, new THREE.BoxGeometry(R * 0.05, R * 0.13, R * 0.42), ctx.inner, ctx, false,
        { x: slot.x + 0.46 * R, y: panY + 0.38 * R, z: slot.z }, undefined,
        `internal ${slot.label} yoke`);
      for (const side of [-1, 1] as const) {
        addPart(group, new THREE.BoxGeometry(R * 0.2, R * 0.14, R * 0.12), ctx.inner, ctx, false,
          { x: slot.x + 0.5 * R, y: floorY + R * 0.3, z: slot.z + side * 0.17 * R },
          { z: -0.25 }, `internal ${slot.label} rudder pedal`);
      }
    }
    addPart(group, new THREE.BoxGeometry(R * 0.3, R * 0.06, R * 0.16), ctx.inner, ctx, false,
      { x: primary.x + 0.2 * R, y: panY + 0.1 * R, z: 0 }, undefined, 'internal Throttle quadrant');
  } else {
    // Fighter / attack cockpit: side-stick for modern jets, centre stick for
    // earlier types. Tandem aircraft carry a stick for each crew station.
    for (const slot of seatSlots) {
      if (seatKind === 'aces' && slot.label === 'Front' && !tandem) {
        strut(new THREE.Vector3(slot.x + 0.12 * R, panY + 0.12 * R, 0.34 * R),
          new THREE.Vector3(slot.x + 0.12 * R, panY + 0.46 * R, 0.34 * R),
          R * 0.035, ctx.inner, false, 'internal Side-stick shaft');
        addPart(group, new THREE.BoxGeometry(R * 0.13, R * 0.17, R * 0.11), ctx.inner, ctx, false,
          { x: slot.x + 0.12 * R, y: panY + 0.5 * R, z: 0.34 * R },
          { z: -0.18 }, 'internal Side-stick grip');
        addPart(group, new THREE.BoxGeometry(R * 0.05, R * 0.03, R * 0.05), ctx.accent, ctx, false,
          { x: slot.x + 0.1 * R, y: panY + 0.58 * R, z: 0.34 * R },
          undefined, 'internal Side-stick trigger');
      } else {
        strut(new THREE.Vector3(slot.x + 0.3 * R, panY + 0.02 * R, slot.z),
          new THREE.Vector3(slot.x + 0.36 * R, panY + 0.4 * R, slot.z),
          R * 0.035, ctx.inner, false, `internal ${slot.label} control stick`);
        addPart(group, new THREE.BoxGeometry(R * 0.1, R * 0.16, R * 0.1), ctx.inner, ctx, false,
          { x: slot.x + 0.36 * R, y: panY + 0.44 * R, z: slot.z },
          { z: -0.16 }, `internal ${slot.label} stick grip`);
      }
      for (const side of [-1, 1] as const) {
        addPart(group, new THREE.BoxGeometry(R * 0.22, R * 0.16, R * 0.12), ctx.inner, ctx, false,
          { x: slot.x + 0.52 * R, y: floorY + R * 0.3, z: slot.z + side * 0.17 * R },
          { z: -0.25 }, `internal ${slot.label} rudder pedal`);
        strut(new THREE.Vector3(slot.x + 0.52 * R, floorY + R * 0.36, slot.z + side * 0.17 * R),
          new THREE.Vector3(slot.x + 0.62 * R, sillY - R * 0.2, slot.z + side * 0.17 * R),
          R * 0.02, ctx.trim, false, `internal ${slot.label} pedal stem`);
      }
    }
    addPart(group, new THREE.BoxGeometry(R * 0.3, R * 0.06, R * 0.16), ctx.inner, ctx, false,
      { x: primary.x + 0.18 * R, y: panY + 0.12 * R, z: -0.34 * R },
      undefined, 'internal Throttle quadrant');
    strut(new THREE.Vector3(primary.x + 0.1 * R, panY + 0.16 * R, -0.34 * R),
      new THREE.Vector3(primary.x + 0.2 * R, panY + 0.42 * R, -0.34 * R),
      R * 0.03, ctx.inner, false, 'internal Throttle lever');
  }

  // Side consoles with switch rows.
  for (const side of [-1, 1] as const) {
    addPart(group, new THREE.BoxGeometry(canopyL * 0.6, R * 0.16, R * 0.2), ctx.inner, ctx, false,
      { x: -0.02 * canopyL, y: sillY - R * 0.35, z: side * canopyR * 0.72 },
      undefined, 'internal Side console');
    for (let i = 0; i < 4; i += 1) {
      addPart(group, new THREE.BoxGeometry(R * 0.04, R * 0.03, R * 0.06), ctx.accent, ctx, false,
        { x: -0.24 * canopyL + i * 0.13 * canopyL, y: sillY - R * 0.24, z: side * canopyR * 0.72 },
        undefined, 'internal Console switch');
    }
  }

  /* ------------------------------------------------------------------ */
  /* INTERIOR: instruments — analogue, glass, or twin-gauge clusters      */
  /* ------------------------------------------------------------------ */

  const boardX = 0.32 * canopyL;
  addPart(group, new THREE.BoxGeometry(R * 0.18, R * 0.72, canopyR * 1.5), ctx.inner, ctx, false,
    { x: boardX, y: sillY + R * 0.12, z: 0 }, { z: -0.2 }, 'internal Instrument board');
  addPart(group, new THREE.BoxGeometry(R * 0.3, R * 0.06, canopyR * 1.5), ctx.inner, ctx, false,
    { x: boardX - 0.12 * R, y: sillY + R * 0.5, z: 0 }, undefined, 'internal Instrument coaming');

  if (ww2) {
    // Six round analogue gauges: airspeed, attitude, altimeter, RPM, fuel, oil.
    const dials = [
      { z: -0.42, y: 0.28, r: 0.14 }, { z: -0.14, y: 0.34, r: 0.18 },
      { z: 0.14, y: 0.34, r: 0.18 }, { z: 0.42, y: 0.28, r: 0.14 },
      { z: -0.28, y: 0.0, r: 0.12 }, { z: 0.28, y: 0.0, r: 0.12 }
    ];
    dials.forEach((dial, index) => gauge(boardX - 0.12 * R, sillY + R * dial.y, dial.z * canopyR,
      R * dial.r, `internal Analogue gauge ${index + 1}`));
  } else if (style === 'side-by-side' || (flat && !modern)) {
    // One instrument cluster per pilot: round gauges flanking a radio stack.
    for (const slot of seatSlots) {
      for (const dz of [-0.22, 0.22]) {
        for (const dy of [0.06, 0.32]) {
          gauge(boardX - 0.13 * R, sillY + R * dy, slot.z + dz * canopyR,
            R * 0.12, `internal ${slot.label} analogue gauge`);
        }
      }
    }
    addPart(group, new THREE.BoxGeometry(R * 0.05, R * 0.2, R * 0.28), ctx.inner, ctx, false,
      { x: boardX - 0.14 * R, y: sillY + R * 0.18, z: 0 }, undefined, 'internal Radio stack');
  } else if (era === 'jet' && !flat) {
    // Early glass cockpit: two MFDs with analogue standby instruments.
    mfd(boardX - 0.12 * R, sillY + R * 0.3, -0.24 * canopyR, R * 0.4, R * 0.36, 'internal Navigation display');
    mfd(boardX - 0.12 * R, sillY + R * 0.3, 0.24 * canopyR, R * 0.4, R * 0.36, 'internal Multi-function display');
    for (const dz of [-0.52, -0.5, 0.5, 0.52]) {
      gauge(boardX - 0.12 * R, sillY + R * 0.02, dz * canopyR,
        R * 0.1, `internal Standby gauge ${Math.round(dz * 100)}`);
    }
  } else {
    // Modern glass cockpit: four colour MFDs plus an integrated keypad.
    const displays = tandem
      ? [-0.58, -0.2, 0.2, 0.58, -0.42, 0.42]
      : flat ? [-0.5, -0.18, 0.18, 0.5] : [-0.5, -0.18, 0.18, 0.5];
    displays.forEach((z, index) => {
      const h = index === 1 || index === 2 ? R * 0.36 : R * 0.3;
      mfd(boardX - 0.12 * R, sillY + R * 0.2, z * canopyR, R * 0.3, h,
        `internal Colour MFD ${index + 1}`);
    });
    addPart(group, new THREE.BoxGeometry(R * 0.04, R * 0.16, R * 0.34), ctx.inner, ctx, false,
      { x: boardX - 0.13 * R, y: sillY - R * 0.16, z: 0 }, undefined, 'internal ICP keypad');
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        addPart(group, new THREE.BoxGeometry(R * 0.015, R * 0.02, R * 0.03), ctx.accent, ctx, false,
          { x: boardX - 0.16 * R, y: sillY - R * 0.1 - row * R * 0.06, z: (col - 2) * R * 0.06 },
          undefined, 'internal ICP button');
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* INTERIOR: head-up display — wide on modern jets, compact on elders   */
  /* ------------------------------------------------------------------ */

  if (hasHud) {
    const hudX = 0.36 * canopyL;
    addPart(group, new THREE.BoxGeometry(R * 0.3, R * 0.18, R * 0.34), ctx.inner, ctx, false,
      { x: hudX, y: sillY + R * 0.86, z: 0 }, undefined, 'internal HUD projector unit');
    addPart(group, new THREE.CylinderGeometry(R * 0.07, R * 0.07, R * 0.03, 12), screenMat, ctx, false,
      { x: hudX - R * 0.16, y: sillY + R * 0.86, z: 0 },
      { z: Math.PI / 2 }, 'internal HUD projector lens');
    const combinerHeight = modern ? R * 0.44 : R * 0.3;
    const combinerWidth = modern ? R * 0.62 : R * 0.38;
    addPart(group, new THREE.BoxGeometry(R * 0.02, combinerHeight, combinerWidth), hudGlass, ctx, false,
      { x: 0.2 * canopyL, y: sillY + R * 0.66, z: 0 },
      { z: -0.4 }, 'internal HUD combiner glass');
  }

  /* ------------------------------------------------------------------ */
  /* INTERIOR: floor seams and structural ribs                           */
  /* ------------------------------------------------------------------ */

  for (const z of [-0.5, 0, 0.5]) {
    seam(group, ctx,
      new THREE.Vector3(-0.45 * canopyL, floorY + R * 0.055, z * canopyR),
      new THREE.Vector3(0.45 * canopyL, floorY + R * 0.055, z * canopyR),
      R * 0.012, ctx.trim, 'internal Floor seam');
  }
  for (const x of [-0.2 * canopyL, 0.2 * canopyL]) {
    seam(group, ctx,
      new THREE.Vector3(x, floorY + R * 0.055, -0.8 * canopyR),
      new THREE.Vector3(x, floorY + R * 0.055, 0.8 * canopyR),
      R * 0.012, ctx.trim, 'internal Floor cross rib');
    for (const side of [-1, 1] as const) {
      seam(group, ctx,
        new THREE.Vector3(x, floorY + R * 0.06, side * 0.875 * canopyR),
        new THREE.Vector3(x, sillY - R * 0.05, side * 0.875 * canopyR),
        R * 0.012, ctx.trim, 'internal Bulkhead frame rib');
    }
  }

  return group;
}
