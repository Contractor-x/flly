import * as THREE from 'three';
import {
  WORLD_SCALE,
  body,
  buildParametricPart,
  type PartShape
} from '../parametricGeometry.ts';
import type { ViewportComponent } from '../viewportContract.ts';
import { type PartBuildContext } from './shared.ts';
import { buildNozzle } from './nozzle.ts';
import { buildCockpit } from './cockpit.ts';
import { buildWing } from './wing.ts';
import { buildLandingGear } from './landingGear.ts';
import { buildWheels } from './wheels.ts';
import { buildFuselageShell } from './fuselageShell.ts';
import { buildFuselageDetails } from './fuselageDetails.ts';
import { buildFuselageStructure } from './fuselageStructure.ts';
import { buildTailSurfaces } from './tailSurfaces.ts';
import { buildTailDetails } from './tailDetails.ts';
import { buildInternals } from './internals.ts';

/**
 * Composition root for the specialised part modules.
 *
 * Each subsystem is owned by one module. This file only supplies the shared
 * palette, merges the module outputs into one tagged group per part, and owns
 * the visibility policy:
 *
 *   - exterior skins, control surfaces, panel/seam lines, gear struts/wheels,
 *     canopy glass/frame and nozzle petals are visible in BOTH modes;
 *   - everything that only belongs to a maintenance cutaway (frames, stringers,
 *     spars, cockpit tub, avionics, fuel plumbing, compressor, nozzle duct,
 *     hinge pins, hydraulic lines) is tagged `userData.internalOnly = true`
 *     and starts hidden. `Viewport3D` flips those flags when cutaway is on.
 */

function palette(instanceId: string): PartBuildContext {
  const outer = new THREE.MeshStandardMaterial({
    color: 0xdfe8ee,
    roughness: 0.46,
    metalness: 0.38,
    side: THREE.DoubleSide
  });
  outer.userData.outer = true;

  const trim = new THREE.MeshStandardMaterial({
    color: 0xb9c9d4,
    roughness: 0.5,
    metalness: 0.34,
    side: THREE.DoubleSide
  });
  trim.userData.outer = true;

  const inner = new THREE.MeshStandardMaterial({
    color: 0x2c343b,
    roughness: 0.5,
    metalness: 0.6,
    side: THREE.DoubleSide
  });
  inner.userData.outer = false;

  const accent = new THREE.MeshStandardMaterial({
    color: 0xf5a524,
    roughness: 0.55,
    metalness: 0.2,
    side: THREE.DoubleSide
  });
  accent.userData.outer = true;

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x123c52,
    metalness: 0.12,
    roughness: 0.09,
    transmission: 0.62,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide
  });
  glass.userData.outer = true;

  return { scale: WORLD_SCALE, outer, trim, inner, accent, glass, instanceId };
}

function merge(...groups: THREE.Group[]): THREE.Group {
  const result = new THREE.Group();
  for (const source of groups) {
    while (source.children.length > 0) {
      result.add(source.children[0]!);
    }
  }
  return result;
}

/** Tag every mesh in a group as cutaway-only and hide it in the normal view. */
function internalOnly(group: THREE.Group): THREE.Group {
  group.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.userData.internalOnly = true;
      object.visible = false;
    }
  });
  return group;
}

/** Tag only the meshes that match a predicate; leave the rest as exterior. */
function internalWhere(
  group: THREE.Group,
  predicate: (mesh: THREE.Mesh) => boolean
): THREE.Group {
  group.traverse((object) => {
    if (object instanceof THREE.Mesh && predicate(object)) {
      object.userData.internalOnly = true;
      object.visible = false;
    }
  });
  return group;
}

/** Exterior surface markings that must stay legible with the skin in place. */
const SURFACE_MARKING = /seam|line|hinge|slat|gap|panel|outline|break|stripe|gap|indent|hatch|walkway|pinstripe|junction|trim tab/i;

/** Mechanical parts that live inside a fairing and only matter in cutaway. */
const HIDDEN_HARDWARE = /pin$|horn$|balance weight|tailhook|jackscrew|actuator housing|damper link|knuckle|stowage clip|hydraulic line|retract line|internal brake|brake caliper|brake vent|compressor|pivot housing|pivot pin/i;

/**
 * Surface markings are drawn with dark mechanical materials by the part modules.
 * On a real airframe they are fine engraved lines, not black bars; recolour them
 * to a light alloy grey so the skin still reads as one solid painted surface.
 */
function softenMarkings(group: THREE.Group): THREE.Group {
  let marking: THREE.MeshStandardMaterial | undefined;
  group.traverse((object) => {
    if (object instanceof THREE.Mesh && object.userData.outer !== true && SURFACE_MARKING.test(object.name ?? '')) {
      if (!marking) marking = markingMaterial();
      object.material = marking;
    }
  });
  return group;
}

function markingMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    color: 0x8d99a4,
    roughness: 0.68,
    metalness: 0.25,
    side: THREE.DoubleSide
  });
  material.userData.outer = false;
  return material;
}

/** Build the detailed geometry for one catalogue part. */
export function buildDetailedPart(component: ViewportComponent): THREE.Group | undefined {
  const shape: PartShape | undefined = component.shape;
  if (!shape) {
    return undefined;
  }
  const ctx = palette(component.instanceId);

  switch (shape.kind) {
    case 'wing': {
      const built = buildWing(shape, ctx);
      // Wing ribs and spars are cutaway-only. Keep named surface lines so flap
      // and panel seams remain visible on the exterior.
      return softenMarkings(internalWhere(built, (mesh) => {
        if (mesh.userData.outer === true) return false;
        const name = mesh.name ?? '';
        return !SURFACE_MARKING.test(name);
      }));
    }

    case 'canopy': {
      // Glass, bows, windshield frame and sill rails are `outer: true` and stay.
      // The ejection seat, tub, instruments and harnesses are `outer: false`.
      return softenMarkings(internalWhere(buildCockpit(shape, ctx), (mesh) => mesh.userData.outer !== true));
    }

    case 'engine': {
      const bodyGroup = new THREE.Group();
      const length = (shape.length ?? 3) * ctx.scale;
      const radius = (shape.radius ?? 0.6) * ctx.scale;
      const nacelle = new THREE.Mesh(body(radius, length, 18, 20, 0.12, 0.3), ctx.outer);
      nacelle.userData.instanceId = ctx.instanceId;
      nacelle.userData.outer = true;
      nacelle.name = 'Engine nacelle';
      bodyGroup.add(nacelle);
      const nozzle = buildNozzle(shape, ctx);
      // Petals, bands and seals that form the visible exhaust are `outer: true`;
      // the inner duct, centrebody and glow ring belong to the cutaway.
      internalWhere(nozzle, (mesh) => mesh.userData.outer !== true);
      nozzle.position.x = -length * 0.55;
      return softenMarkings(merge(bodyGroup, nozzle));
    }

    case 'landing-gear': {
      // Struts, axles, torque links, doors and wheels stay on the exterior.
      // Hydraulic plumbing and internal brake stacks are cutaway-only.
      const hidden = (mesh: THREE.Mesh) => HIDDEN_HARDWARE.test(mesh.name ?? '');
      return softenMarkings(merge(
        internalWhere(buildLandingGear(shape, ctx), hidden),
        internalWhere(buildWheels(shape, ctx), hidden)
      ));
    }

    case 'fuselage':
      return softenMarkings(merge(
        buildFuselageShell(shape, ctx),
        buildFuselageDetails(shape, ctx),
        internalOnly(buildFuselageStructure(shape, ctx))
      ));

    case 'tail':
      return softenMarkings(internalWhere(
        merge(buildTailSurfaces(shape, ctx), buildTailDetails(shape, ctx)),
        (mesh) => mesh.userData.outer !== true && HIDDEN_HARDWARE.test(mesh.name ?? '')
      ));

    case 'fuel':
    case 'avionics':
      return internalOnly(buildInternals(shape, ctx));

    case 'propeller': {
      // No dedicated detailed module yet: reuse the parametric propeller
      // (which honours blade count and contra-rotation) instead of dropping
      // it — fused prop aircraft previously rendered with no propeller.
      const group = buildParametricPart(shape, ctx.outer, ctx.inner);
      group.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.userData.instanceId = ctx.instanceId;
          if (object.userData.outer === undefined) object.userData.outer = true;
        }
      });
      return group;
    }

    default:
      return undefined;
  }
}
