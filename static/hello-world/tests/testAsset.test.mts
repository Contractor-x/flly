import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const GLB_MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;
const BIN_CHUNK = 0x004e4942;

interface GltfAccessor {
  componentType: number;
  count: number;
  type: string;
  min?: number[];
  max?: number[];
}

interface GltfDocument {
  asset: { version: string };
  meshes: Array<{ primitives: Array<{ mode: number; attributes: Record<string, number>; indices: number }> }>;
  accessors: GltfAccessor[];
  buffers: Array<{ byteLength: number }>;
}

const assetPath = fileURLToPath(new URL('../src/assets/models/test-wing.glb', import.meta.url));
const bytes = readFileSync(assetPath);

test('test GLB has a valid version 2 container', () => {
  assert.equal(bytes.readUInt32LE(0), GLB_MAGIC);
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);

  const jsonLength = bytes.readUInt32LE(12);
  assert.equal(bytes.readUInt32LE(16), JSON_CHUNK);
  assert.ok(jsonLength > 0);

  const binaryHeader = 20 + jsonLength;
  assert.equal(bytes.readUInt32LE(binaryHeader + 4), BIN_CHUNK);
  assert.ok(bytes.readUInt32LE(binaryHeader) > 0);
});

test('test GLB describes one indexed triangle mesh with positions and normals', () => {
  const jsonLength = bytes.readUInt32LE(12);
  const document = JSON.parse(
    bytes.subarray(20, 20 + jsonLength).toString('utf8').trim()
  ) as GltfDocument;

  assert.equal(document.asset.version, '2.0');
  assert.equal(document.meshes.length, 1);

  const primitive = document.meshes[0].primitives[0];
  assert.equal(primitive.mode, 4);
  assert.equal(typeof primitive.attributes.POSITION, 'number');
  assert.equal(typeof primitive.attributes.NORMAL, 'number');
  assert.equal(typeof primitive.indices, 'number');

  const positions = document.accessors[primitive.attributes.POSITION];
  const indices = document.accessors[primitive.indices];
  assert.equal(positions.count, 36);
  assert.equal(indices.count, 36);
  assert.equal(positions.type, 'VEC3');
  assert.equal(indices.type, 'SCALAR');
});

test('test GLB geometry stays inside the documented wing bounds', () => {
  const jsonLength = bytes.readUInt32LE(12);
  const document = JSON.parse(
    bytes.subarray(20, 20 + jsonLength).toString('utf8').trim()
  ) as GltfDocument;
  const positions = document.accessors[document.meshes[0].primitives[0].attributes.POSITION];

  assert.ok(positions.min);
  assert.ok(positions.max);
  assert.ok(positions.min[0] >= -1.21 && positions.max[0] <= 1.21, 'chord stays within 2.4 m');
  assert.ok(positions.min[1] >= -0.09 && positions.max[1] <= 0.09, 'thickness stays within 0.16 m');
  assert.ok(positions.min[2] >= -5.01 && positions.max[2] <= 5.01, 'span stays within 10 m');
  assert.ok((document.buffers[0].byteLength ?? 0) > 0);
});
