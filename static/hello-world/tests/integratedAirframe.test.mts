import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { buildIntegratedAirframe } from '../src/engine/scene/integratedAircraft.ts';
import { partShapeFromRecord } from '../src/engine/scene/partShape.ts';
import { createViewportComponent } from '../src/engine/scene/viewportContract.ts';
import { findPart } from '../src/data/realPartsCatalogue.ts';

const PART_IDS = [
  'f16-fuselage',
  'f16-wing',
  'f16-engine',
  'f16-gear',
  'f16-tail',
  'f16-cockpit',
  'f16-fuel',
  'f16-avionics'
];

function components(ids: string[]) {
  return ids.flatMap((id, index) => {
    const record = findPart(id);
    const shape = record ? partShapeFromRecord(record) : undefined;
    if (!shape) return [];
    return [
      createViewportComponent({
        instanceId: `inst-${index}`,
        displayName: record!.name,
        category: record!.category,
        position: { x: 0, y: 0, z: 0 },
        shape
      })
    ];
  });
}

test('integrated synthesis fuses a complete aircraft into one tagged group', () => {
  const built = buildIntegratedAirframe(components(PART_IDS));
  assert.ok(built);
  assert.ok(built.instanceIds.length >= 8);

  let meshes = 0;
  let outer = 0;
  let inner = 0;
  built.group.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    meshes += 1;
    assert.equal(typeof object.userData.instanceId, 'string');
    if (object.userData.outer) outer += 1;
    else inner += 1;
  });
  assert.ok(meshes > 20, `expected a detailed airframe, got ${meshes} meshes`);
  assert.ok(outer > 5, 'expected an exterior skin');
  assert.ok(inner > 2, 'expected internal systems');

  const box = new THREE.Box3().setFromObject(built.group);
  const size = box.getSize(new THREE.Vector3());
  assert.ok(size.x > 4 && size.z > 3, `unexpected airframe size ${size.toArray()}`);
});

test('integrated synthesis needs a fuselage to build a plane', () => {
  assert.equal(buildIntegratedAirframe(components(['f16-wing', 'f16-engine'])), null);
  assert.equal(buildIntegratedAirframe([]), null);
});

test('changing a section changes the synthesised airframe', () => {
  const baseline = buildIntegratedAirframe(components(PART_IDS))!;
  const swapped = buildIntegratedAirframe(
    components([
      'f16-fuselage',
      'f22-wing',
      'f16-engine',
      'f16-gear',
      'f16-tail',
      'f16-cockpit',
      'f16-fuel',
      'f16-avionics'
    ])
  )!;

  const spanOf = (group: THREE.Group) => {
    const box = new THREE.Box3().setFromObject(group);
    return box.getSize(new THREE.Vector3()).z;
  };
  assert.ok(spanOf(swapped.group) > spanOf(baseline.group) * 1.4);
});
