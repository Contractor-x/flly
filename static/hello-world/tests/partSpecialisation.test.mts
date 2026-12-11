import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { AIRCRAFT_REGISTRY } from '../src/data/aircraftRegistry.ts';
import {
  PARTS_CATALOGUE,
  createInitialAircraft,
  findPart
} from '../src/data/realPartsCatalogue.ts';
import { partShapeFromRecord } from '../src/engine/scene/partShape.ts';
import { buildDetailedPart } from '../src/engine/scene/parts/index.ts';
import { buildIntegratedAirframe } from '../src/engine/scene/integratedAircraft.ts';
import { chordAtFraction } from '../src/engine/scene/parametricGeometry.ts';
import { createViewportComponent } from '../src/engine/scene/viewportContract.ts';

const props = (id: string) => findPart(id)?.engineeringProperties ?? {};

function meshNames(group: THREE.Group): string[] {
  const names: string[] = [];
  group.traverse((object) => {
    if (object instanceof THREE.Mesh) names.push(object.name ?? '');
  });
  return names;
}

function detailedPart(id: string): THREE.Group {
  const record = findPart(id);
  assert.ok(record, id);
  const shape = partShapeFromRecord(record);
  assert.ok(shape, id);
  const group = buildDetailedPart(
    createViewportComponent({
      instanceId: `inst-${id}`,
      displayName: record.name,
      category: record.category,
      position: { x: 0, y: 0, z: 0 },
      shape
    })
  );
  assert.ok(group, id);
  return group;
}

function integratedFromIds(ids: string[]) {
  return buildIntegratedAirframe(
    ids.flatMap((id, index) => {
      const record = findPart(id);
      const shape = record ? partShapeFromRecord(record) : undefined;
      return shape
        ? [
            createViewportComponent({
              instanceId: `inst-${index}-${id}`,
              displayName: record!.name,
              category: record!.category,
              position: { x: 0, y: 0, z: 0 },
              shape
            })
          ]
        : [];
    })
  );
}

test('signature types carry their defining traits, not a generic template', () => {
  assert.equal(props('spitfire-wing').planform, 'elliptical');
  assert.match(findPart('spitfire-wing')!.name, /elliptical wing/);
  assert.equal(props('concorde-wing').planform, 'ogee');
  assert.equal(props('concorde-tail').tailLayout, 'none');
  assert.equal(props('f14-wing').variableSweep, true);
  assert.match(findPart('f14-wing')!.name, /variable-sweep/);
  assert.equal(props('b2-wing').planform, 'delta');
  assert.equal(props('b2-tail').tailLayout, 'none');
  assert.match(findPart('b2-tail')!.name, /tailless/);
  assert.equal(props('f22-tail').tailLayout, 'twin-fin');
  assert.equal(props('rafale-wing').canards, true);
  assert.equal(props('tu95-prop').blades, 8);
  assert.equal(props('tu95-prop').contraRotating, true);
});

test('intake, gear and mount arrangements follow the source type', () => {
  assert.equal(props('mig21-fuselage').intake, 'nose');
  assert.equal(props('f16-fuselage').intake, 'chin');
  assert.equal(props('f15-fuselage').intake, 'side');
  assert.equal(props('b737-fuselage').intake, 'none');
  assert.equal(props('spitfire-gear').gearLayout, 'taildragger');
  assert.equal(props('c172-gear').gearLayout, 'tricycle');
  assert.equal(props('c172-wing').wingPosition, 'high');
  assert.equal(props('pa28-wing').wingPosition, 'low');
  assert.equal(props('b777-gear').bogieAxles, 3);
  assert.equal(props('b727-engine').engineMount, 'tail-mounted');
  assert.equal(props('f15-engine').engineMount, 'fuselage-side');
});

test('no jet is sold a propeller (Tumansky/Allison false positives stay fixed)', () => {
  const propOwners = new Set(
    PARTS_CATALOGUE.filter((part) => part.category === 'propellers').map((part) =>
      part.id.replace(/-prop$/, '')
    )
  );
  for (const aircraft of AIRCRAFT_REGISTRY) {
    if (aircraft.thrustKN > 0) {
      assert.equal(propOwners.has(aircraft.id), false, aircraft.id);
    }
  }
  assert.equal(findPart('spitfire-prop') !== undefined, true);
  assert.equal(findPart('mig21-prop'), undefined);
});

test('the catalogue as a whole is genuinely diverse per section', () => {
  const distinct = (category: string, key: string) =>
    new Set(
      PARTS_CATALOGUE.filter((part) => part.category === category).map(
        (part) => String(part.engineeringProperties[key])
      )
    );
  assert.ok(distinct('wings', 'planform').size >= 4);
  assert.ok(distinct('fuselage', 'intake').size >= 4);
  assert.ok(distinct('control-surfaces', 'tailLayout').size >= 6);
  assert.equal(distinct('landing-gear', 'gearLayout').size, 2);
  assert.equal(
    new Set(PARTS_CATALOGUE.map((part) => part.name)).size,
    PARTS_CATALOGUE.length
  );
});

test('the default build is a mixed sampler, not one aircraft wearing every label', () => {
  const configuration = createInitialAircraft('2026-01-01T00:00:00.000Z');
  assert.doesNotMatch(configuration.name, /F-16|Falcon/);
  const sources = new Set(
    configuration.components.map((component) => component.componentId.split('-')[0])
  );
  assert.ok(sources.size >= 5, `expected 5+ source types, got ${[...sources]}`);
  assert.equal(configuration.components.length, 8);
});

test('planform chord distributions differ where the types differ', () => {
  const linear = chordAtFraction(0.5, 2, 0.4, 'linear');
  assert.ok(chordAtFraction(0.5, 2, 0.4, 'elliptical') > linear);
  assert.ok(chordAtFraction(0.5, 2, 0.4, 'ogee') > linear);
  assert.ok(chordAtFraction(0.95, 2, 0.4, 'elliptical') < linear);
  assert.equal(chordAtFraction(0.5, 2, 0.4), linear);
});

test('rendered parts obey their type traits', () => {
  // Tailless types render no tail surfaces at all.
  assert.equal(meshNames(detailedPart('b2-tail')).length, 0);
  assert.ok(meshNames(detailedPart('f22-tail')).length > 0);
  // Intakes: nose type gets a nose intake, podded-engine type gets none
  // (previously every fuselage grew an F-16 chin scoop).
  assert.ok(meshNames(detailedPart('mig21-fuselage')).some((n) => /Nose intake/.test(n)));
  assert.ok(
    meshNames(detailedPart('b737-fuselage')).every((n) => !/intake/i.test(n))
  );
  // Taildragger gets a tailwheel axle; tricycle gets a nose axle instead.
  assert.ok(meshNames(detailedPart('spitfire-gear')).some((n) => n === 'Tailwheel axle'));
  assert.ok(meshNames(detailedPart('c172-gear')).some((n) => n === 'Nose axle'));
  // Airliner wing has slats and spoilers; a P-51 wing has neither (the
  // Spitfire, unusually for its era, did have automatic slats but no spoilers).
  const p51Wing = meshNames(detailedPart('p51-wing'));
  assert.ok(p51Wing.every((n) => !/Slat|Spoiler/.test(n)));
  const spitfireWing = meshNames(detailedPart('spitfire-wing'));
  assert.ok(spitfireWing.some((n) => /Slat/.test(n)));
  assert.ok(spitfireWing.every((n) => !/Spoiler/.test(n)));
  const airlinerWing = meshNames(detailedPart('b737-wing'));
  assert.ok(airlinerWing.some((n) => /Slat/.test(n)));
  assert.ok(airlinerWing.some((n) => /Spoiler/.test(n)));
});

test('fused presets show their special parts (tailwheel, canards, propeller)', () => {
  const spitfire = integratedFromIds([
    'spitfire-fuselage', 'spitfire-wing', 'spitfire-engine', 'spitfire-gear',
    'spitfire-tail', 'spitfire-cockpit', 'spitfire-fuel', 'spitfire-avionics',
    'spitfire-prop'
  ]);
  assert.ok(spitfire);
  assert.ok(meshNames(spitfire.group).some((n) => n === 'Tailwheel axle'));

  const rafale = integratedFromIds([
    'rafale-fuselage', 'rafale-wing', 'rafale-engine', 'rafale-gear',
    'rafale-tail', 'rafale-cockpit', 'rafale-fuel', 'rafale-avionics'
  ]);
  assert.ok(rafale);
  const wingSkins = meshNames(rafale.group).filter((n) => /Wing skin/.test(n)).length;
  assert.ok(wingSkins >= 4, `expected foreplanes plus wing skins, got ${wingSkins}`);
});
