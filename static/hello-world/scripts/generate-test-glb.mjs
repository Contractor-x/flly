#!/usr/bin/env node
/**
 * Generates the small test GLB used by the Phase 02 viewport.
 *
 * The asset is a low-poly tapered wing with flat per-face normals. It exists
 * only to exercise GLTFLoader, selection, and disposal; it is not a
 * manufacturable part. Run from static/hello-world:
 *
 *   node scripts/generate-test-glb.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const output = resolve(here, '../src/assets/models/test-wing.glb');

// Eight corners: root leading/trailing, tip leading/trailing, top/bottom.
const top = 0.08;
const bottom = -0.08;
const corners = [
  [1.2, top, -5],
  [-1.2, top, -5],
  [0.6, top, 5],
  [-0.6, top, 5],
  [1.2, bottom, -5],
  [-1.2, bottom, -5],
  [0.6, bottom, 5],
  [-0.6, bottom, 5]
];

const faces = [
  [0, 2, 1],
  [1, 2, 3],
  [4, 5, 6],
  [5, 7, 6],
  [0, 4, 2],
  [2, 4, 6],
  [1, 3, 5],
  [3, 7, 5],
  [0, 1, 4],
  [1, 5, 4],
  [2, 6, 3],
  [3, 6, 7]
];

const positions = [];
const normals = [];
const indices = [];

for (const [a, b, c] of faces) {
  const p0 = corners[a];
  const p1 = corners[b];
  const p2 = corners[c];
  const u = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const v = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
  const n = [
    u[1] * v[2] - u[2] * v[1],
    u[2] * v[0] - u[0] * v[2],
    u[0] * v[1] - u[1] * v[0]
  ];
  const length = Math.hypot(...n) || 1;
  const normal = n.map((component) => component / length);

  for (const point of [p0, p1, p2]) {
    indices.push(positions.length / 3);
    positions.push(...point);
    normals.push(...normal);
  }
}

const positionBuffer = Buffer.from(new Float32Array(positions).buffer);
const normalBuffer = Buffer.from(new Float32Array(normals).buffer);
const indexBuffer = Buffer.from(new Uint16Array(indices).buffer);
const pad4 = (buffer) => {
  const remainder = buffer.length % 4;
  return remainder === 0 ? buffer : Buffer.concat([buffer, Buffer.alloc(4 - remainder)]);
};

const binary = Buffer.concat([positionBuffer, normalBuffer, indexBuffer]);
const alignedBinary = pad4(binary);
const indexByteOffset = positionBuffer.length + normalBuffer.length;

const json = {
  asset: { version: '2.0', generator: 'FLLY Phase 02 test asset generator' },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ mesh: 0, name: 'TestWing' }],
  meshes: [
    {
      name: 'TestWing',
      primitives: [
        {
          attributes: { POSITION: 0, NORMAL: 1 },
          indices: 2,
          material: 0,
          mode: 4
        }
      ]
    }
  ],
  materials: [
    {
      name: 'WingAsset',
      pbrMetallicRoughness: {
        baseColorFactor: [0.12, 0.44, 0.85, 1],
        metallicFactor: 0.25,
        roughnessFactor: 0.45
      },
      doubleSided: true
    }
  ],
  buffers: [{ byteLength: alignedBinary.length }],
  bufferViews: [
    { buffer: 0, byteOffset: 0, byteLength: positionBuffer.length, target: 34962 },
    {
      buffer: 0,
      byteOffset: positionBuffer.length,
      byteLength: normalBuffer.length,
      target: 34962
    },
    { buffer: 0, byteOffset: indexByteOffset, byteLength: indexBuffer.length, target: 34963 }
  ],
  accessors: [
    {
      bufferView: 0,
      componentType: 5126,
      count: positions.length / 3,
      type: 'VEC3',
      min: [
        Math.min(...positions.filter((_, index) => index % 3 === 0)),
        Math.min(...positions.filter((_, index) => index % 3 === 1)),
        Math.min(...positions.filter((_, index) => index % 3 === 2))
      ],
      max: [
        Math.max(...positions.filter((_, index) => index % 3 === 0)),
        Math.max(...positions.filter((_, index) => index % 3 === 1)),
        Math.max(...positions.filter((_, index) => index % 3 === 2))
      ]
    },
    {
      bufferView: 1,
      componentType: 5126,
      count: normals.length / 3,
      type: 'VEC3'
    },
    {
      bufferView: 2,
      componentType: 5123,
      count: indices.length,
      type: 'SCALAR'
    }
  ]
};

const jsonBuffer = Buffer.from(JSON.stringify(json), 'utf8');
const alignedJson = pad4(jsonBuffer);
alignedJson.fill(0x20, jsonBuffer.length);

const totalLength = 12 + 8 + alignedJson.length + 8 + alignedBinary.length;
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(totalLength, 8);

const jsonHeader = Buffer.alloc(8);
jsonHeader.writeUInt32LE(alignedJson.length, 0);
jsonHeader.writeUInt32LE(0x4e4f534a, 4);

const binHeader = Buffer.alloc(8);
binHeader.writeUInt32LE(alignedBinary.length, 0);
binHeader.writeUInt32LE(0x004e4942, 4);

mkdirSync(dirname(output), { recursive: true });
writeFileSync(
  output,
  Buffer.concat([header, jsonHeader, alignedJson, binHeader, alignedBinary])
);
console.log(`Wrote ${output} (${totalLength} bytes)`);
