import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildParametricPart,
  WORLD_SCALE,
  type PartShape
} from '../src/engine/scene/parametricGeometry.ts';
import { partShapeFromRecord } from '../src/engine/scene/partShape.ts';
import { findPart } from '../src/data/realPartsCatalogue.ts';
import {
  createSceneStatus,
  createViewportComponent,
  resolveGeometrySource
} from '../src/engine/scene/viewportContract.ts';

const KINDS: PartShape['kind'][] = [
  'wing',
  'fuselage',
  'engine',
  'landing-gear',
  'tail',
  'canopy',
  'propeller',
  'fuel',
  'avionics'
];

test('every part kind builds real mesh geometry', async () => {
  const THREE = await import('three');
  const mat = new THREE.MeshStandardMaterial();
  const dark = new THREE.MeshStandardMaterial();

  for (const kind of KINDS) {
    const group = buildParametricPart({ kind }, mat, dark);
    let vertices = 0;
    group.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        vertices += object.geometry.getAttribute('position')?.count ?? 0;
      }
    });
    assert.ok(vertices > 0, `${kind} produced no geometry`);
  }
});

test('wing geometry uses the source span, sweep and thickness', async () => {
  const THREE = await import('three');
  const mat = new THREE.MeshStandardMaterial();
  const dark = new THREE.MeshStandardMaterial();

  const small = buildParametricPart(
    { kind: 'wing', span: 8, chord: 1.4, taper: 0.6, sweepDeg: 0, thickness: 0.12 },
    mat,
    dark
  );
  const large = buildParametricPart(
    { kind: 'wing', span: 40, chord: 5, taper: 0.4, sweepDeg: 35, thickness: 0.12 },
    mat,
    dark
  );

  const spanOf = (group: THREE.Group): number => {
    const box = new THREE.Box3().setFromObject(group);
    return box.max.z - box.min.z;
  };
  const smallSpan = spanOf(small);
  const largeSpan = spanOf(large);
  assert.ok(largeSpan > smallSpan * 3, `${largeSpan} not greater than ${smallSpan}`);
  assert.ok(Math.abs(smallSpan - 8 * WORLD_SCALE) < 0.5);
});

test('catalogue records produce geometry descriptors, not boxes', () => {
  const wing = findPart('f22-wing');
  const shape = wing ? partShapeFromRecord(wing) : undefined;
  assert.equal(shape?.kind, 'wing');
  assert.equal(shape?.span, 18.9);
  assert.equal(shape?.sweepDeg, 42);

  const component = createViewportComponent({
    instanceId: 'w1',
    displayName: 'F-22 wing',
    category: 'wings',
    position: { x: 0, y: 0, z: 0 },
    shape
  });
  assert.equal(resolveGeometrySource(component).kind, 'parametric');

  const status = createSceneStatus({ total: 1, withAsset: 1, settled: 1, failed: 0 });
  assert.equal(status.phase, 'ready');
});
