import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createSceneStatus,
  createViewportComponent,
  normalizeGeometryUrl,
  resolveGeometrySource,
  type ViewportComponent
} from '../src/engine/scene/viewportContract.ts';

const base: ViewportComponent = {
  instanceId: 'inst-1',
  displayName: 'Test wing',
  category: 'wings',
  transform: {
    position: { x: 1, y: 2, z: 3 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 }
  }
};

test('normalizes asset URLs and rejects unsafe or empty values', () => {
  assert.equal(normalizeGeometryUrl('  /models/wing.glb  '), '/models/wing.glb');
  assert.equal(normalizeGeometryUrl('   '), undefined);
  assert.equal(normalizeGeometryUrl(''), undefined);
  assert.equal(normalizeGeometryUrl('javascript:alert(1)'), undefined);
  assert.equal(normalizeGeometryUrl(undefined), undefined);
});

test('resolves an asset source when a URL is present', () => {
  assert.deepEqual(resolveGeometrySource({ ...base, geometryUrl: '/models/wing.glb' }), {
    kind: 'asset',
    url: '/models/wing.glb'
  });
});

test('falls back when no asset is registered', () => {
  assert.deepEqual(resolveGeometrySource(base), {
    kind: 'fallback',
    reason: 'no-asset'
  });
});

test('reports an invalid URL distinctly from a missing asset', () => {
  assert.deepEqual(resolveGeometrySource({ ...base, geometryUrl: 'javascript:alert(1)' }), {
    kind: 'fallback',
    reason: 'invalid-url'
  });
});

test('creates independent transformed descriptors and keeps stable instance IDs', () => {
  const position = { x: 4, y: 1, z: -2 };
  const descriptor = createViewportComponent({
    instanceId: 'inst-42',
    displayName: 'Fuselage',
    category: 'fuselage',
    position
  });

  assert.equal(descriptor.instanceId, 'inst-42');
  assert.equal(descriptor.displayName, 'Fuselage');
  assert.equal(descriptor.category, 'fuselage');
  assert.deepEqual(descriptor.transform.position, position);
  assert.notEqual(descriptor.transform.position, position);
  assert.deepEqual(descriptor.transform.rotation, { x: 0, y: 0, z: 0 });
  assert.deepEqual(descriptor.transform.scale, { x: 1, y: 1, z: 1 });
  assert.equal(descriptor.geometryUrl, undefined);
});

test('scene status moves through empty, loading, ready, and partial states', () => {
  assert.equal(
    createSceneStatus({ total: 0, withAsset: 0, settled: 0, failed: 0 }).phase,
    'empty'
  );

  assert.equal(
    createSceneStatus({ total: 5, withAsset: 2, settled: 0, failed: 0 }).phase,
    'loading'
  );

  assert.equal(
    createSceneStatus({ total: 5, withAsset: 2, settled: 1, failed: 0 }).phase,
    'loading'
  );

  assert.equal(
    createSceneStatus({ total: 5, withAsset: 2, settled: 2, failed: 0 }).phase,
    'ready'
  );

  assert.equal(
    createSceneStatus({ total: 5, withAsset: 2, settled: 2, failed: 1 }).phase,
    'partial'
  );

  assert.deepEqual(
    createSceneStatus({ total: 3, withAsset: 0, settled: 0, failed: 0 }),
    { phase: 'ready', total: 3, withAsset: 0, settled: 0, failed: 0 }
  );
});
