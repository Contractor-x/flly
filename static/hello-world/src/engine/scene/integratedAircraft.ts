import * as THREE from 'three';
import type { PartShape } from './parametricGeometry.ts';
import type { ViewportComponent } from './viewportContract.ts';
import { buildDetailedPart } from './parts/index.ts';

/**
 * Integrated airframe synthesis.
 *
 * The detailed geometry for each section lives in `parts/*`, one module per
 * subsystem. This file composes those modules into a single aircraft and places
 * each section where it belongs relative to the fuselage. Every module tags its
 * meshes with the source part's instance id and an `outer` flag, so selection
 * and the cutaway view keep working on the fused exterior.
 */

interface Selected {
  shape: PartShape;
  instanceId: string;
  component: ViewportComponent;
}

function select(components: readonly ViewportComponent[], kind: PartShape['kind']): Selected | undefined {
  const found = components.find((component) => component.shape?.kind === kind);
  return found?.shape ? { shape: found.shape, instanceId: found.instanceId, component: found } : undefined;
}

export interface IntegratedAirframe {
  group: THREE.Group;
  instanceIds: string[];
}

function position(group: THREE.Group, x: number, y: number, z = 0): THREE.Group {
  const wrapper = new THREE.Group();
  wrapper.position.set(x, y, z);
  wrapper.add(group);
  return wrapper;
}

/** Build one airframe from the assembled sections, or null with no fuselage. */
export function buildIntegratedAirframe(
  components: readonly ViewportComponent[]
): IntegratedAirframe | null {
  const fuselage = select(components, 'fuselage');
  if (!fuselage) {
    return null;
  }

  const wing = select(components, 'wing');
  const tail = select(components, 'tail');
  const engine = select(components, 'engine');
  const canopy = select(components, 'canopy');
  const gear = select(components, 'landing-gear');
  const internals = select(components, 'fuel') ?? select(components, 'avionics');

  const group = new THREE.Group();
  group.name = 'Integrated airframe';
  const instanceIds: string[] = [];

  const scale = 0.5;
  const L = (fuselage.shape.length ?? 15) * scale;
  const R = (fuselage.shape.radius ?? 0.85) * scale * 1.32;

  const attach = (
    selected: Selected | undefined,
    x: number,
    y: number,
    z = 0
  ): void => {
    if (!selected) return;
    const built = buildDetailedPart(selected.component);
    if (!built) return;
    group.add(position(built, x, y, z));
    if (!instanceIds.includes(selected.instanceId)) {
      instanceIds.push(selected.instanceId);
    }
  };

  // Fuselage shell + external details + internal frames are merged inside the
  // fuselage module, so it is the backbone of the fused aircraft.
  attach(fuselage, 0, 0);

  // Wings are built with their roots at z=0, so they emerge from the body.
  // Height follows the source type: Cessna-style high wing sits on the
  // cabin roof, airliners/fighter low wings hang below the centreline.
  const wingX = L * 0.04;
  const wingY =
    wing?.shape.wingPosition === 'high'
      ? R * 0.62
      : wing?.shape.wingPosition === 'mid'
        ? R * 0.1
        : -R * 0.12;
  attach(wing, wingX, wingY);

  // Close-coupled foreplanes ahead of the wing (Rafale, Typhoon, J-10…):
  // a scaled, more-swept copy of the wing planform at the nose sides.
  if (wing?.shape.canards) {
    const canardShape: PartShape = {
      kind: 'wing',
      span: (wing.shape.span ?? 10) * 0.34,
      chord: (wing.shape.chord ?? 2) * 0.5,
      taper: 0.55,
      sweepDeg: (wing.shape.sweepDeg ?? 0) + 12,
      dihedralDeg: -4,
      thickness: wing.shape.thickness ?? 0.09
    };
    const canardGroup = buildDetailedPart({
      instanceId: wing.instanceId,
      displayName: 'Canard foreplanes',
      transform: {
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 }
      },
      shape: canardShape
    });
    if (canardGroup) {
      group.add(position(canardGroup, L * 0.36, R * 0.12));
      if (!instanceIds.includes(wing.instanceId)) instanceIds.push(wing.instanceId);
    }
  }

  // Tail emerges from the tail cone.
  attach(tail, -L * 0.4, R * 0.18);

  // Cockpit sits on the dorsal spine. The cockpit module also builds the seat
  // and HUD, which stay solid in cutaway.
  attach(canopy, L * 0.26, R * 0.62);

  // Propulsion, placed the way the source type mounts its engines:
  // buried single, close-coupled fuselage pair, underwing pylons,
  // tail-mounted cluster, or a nose tractor for propellers.
  const propeller = select(components, 'propeller');
  if (engine) {
    const count = engine.shape.count ?? 1;
    const mount = engine.shape.engineMount;
    const engineLen = (engine.shape.length ?? 3) * scale;
    if (mount === 'nose' || (propeller && count <= 1 && !mount)) {
      attach(engine, L * 0.34, 0);
      if (propeller) attach(propeller, L * 0.5 + engineLen * 0.3, 0);
    } else if (mount === 'tail-mounted') {
      const spread = R * 1.5;
      for (let i = 0; i < count; i += 1) {
        attach(engine, -L * 0.38, R * 0.22, (i - (count - 1) / 2) * spread);
      }
    } else if (mount === 'fuselage-side') {
      for (let i = 0; i < count; i += 1) {
        attach(engine, -L * 0.08, -R * 0.25, (i - (count - 1) / 2) * R * 2.1);
      }
    } else if (count <= 1) {
      attach(engine, -L * 0.18, -R * 0.4);
    } else {
      const spread = wing ? (wing.shape.span ?? 10) * scale * 0.22 : R * 4;
      for (let i = 0; i < count; i += 1) {
        const z = (i - (count - 1) / 2) * spread;
        attach(engine, L * 0.02, -R * 0.78, z);
        // Wing-mounted tractor propellers sit ahead of their nacelles.
        if (propeller) attach(propeller, L * 0.02 + engineLen * 0.62, -R * 0.78, z);
      }
    }
  } else if (propeller) {
    attach(propeller, L * 0.52, 0);
  }

  // Landing gear, fuel plumbing, avionics and the compressor are separate
  // interiors; they remain visible when the outer skin fades.
  attach(gear, 0, -R * 0.2);
  attach(internals, 0, 0);

  // The interior module already draws fuel plumbing, avionics racks and the
  // compressor together. Keep the other part selectable without duplicating
  // its geometry.
  const fuel = select(components, 'fuel');
  const avionics = select(components, 'avionics');
  for (const extra of [fuel, avionics]) {
    if (extra && !instanceIds.includes(extra.instanceId)) {
      instanceIds.push(extra.instanceId);
    }
  }

  // Navigation lights on the wingtips.
  if (wing) {
    const tip = (wing.shape.span ?? 10) * scale * 0.5;
    for (const [z, colour] of [[tip, 0x35c46a], [-tip, 0xe5484d]] as const) {
      const light = new THREE.Mesh(
        new THREE.SphereGeometry(0.045 * scale, 8, 6),
        new THREE.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: 0.6 })
      );
      light.position.set(wingX, 0, z);
      light.userData.instanceId = wing.instanceId;
      light.userData.outer = true;
      group.add(light);
    }
  }

  return { group, instanceIds };
}
