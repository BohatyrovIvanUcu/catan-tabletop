import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { inspectGlb, parseGlbBuffer } from './glbInspector';

function buildMinimalGlb(options: {
  positions: number[];
  translation?: [number, number, number];
  scale?: [number, number, number];
  materials?: Array<{ name: string }>;
}): Buffer {
  const binRaw = Buffer.alloc(options.positions.length * 4);
  for (let i = 0; i < options.positions.length; i++) {
    binRaw.writeFloatLE(options.positions[i], i * 4);
  }
  const binPad = (4 - (binRaw.byteLength % 4)) % 4;
  const binChunk = Buffer.concat([binRaw, Buffer.alloc(binPad)]);

  const gltf = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [
      {
        mesh: 0,
        ...(options.translation ? { translation: options.translation } : {}),
        ...(options.scale ? { scale: options.scale } : {}),
      },
    ],
    meshes: [
      {
        primitives: [{ attributes: { POSITION: 0 }, material: 0 }],
      },
    ],
    materials: options.materials ?? [{ name: 'test_mat' }],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: options.positions.length / 3,
        type: 'VEC3',
      },
    ],
    bufferViews: [
      {
        buffer: 0,
        byteOffset: 0,
        byteLength: binRaw.byteLength,
      },
    ],
    buffers: [{ byteLength: binChunk.byteLength }],
  };

  const jsonRaw = Buffer.from(JSON.stringify(gltf), 'utf8');
  const jsonPad = (4 - (jsonRaw.byteLength % 4)) % 4;
  const jsonChunk = Buffer.concat([jsonRaw, Buffer.alloc(jsonPad, 0x20)]);

  const totalLength = 12 + 8 + jsonChunk.byteLength + 8 + binChunk.byteLength;
  const out = Buffer.alloc(totalLength);

  out.writeUInt32LE(0x46546c67, 0);
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(totalLength, 8);

  let offset = 12;
  out.writeUInt32LE(jsonChunk.byteLength, offset);
  out.writeUInt32LE(0x4e4f534a, offset + 4);
  jsonChunk.copy(out, offset + 8);
  offset += 8 + jsonChunk.byteLength;

  out.writeUInt32LE(binChunk.byteLength, offset);
  out.writeUInt32LE(0x004e4942, offset + 4);
  binChunk.copy(out, offset + 8);

  return out;
}

describe('glbInspector', () => {
  it('parses binary GLB, applies node transforms, and extracts materials', () => {
    const glb = buildMinimalGlb({
      positions: [
        -1, 0, -1,
        1, 0, -1,
        0, 2, 1,
      ],
      translation: [10, 1, -2],
      scale: [2, 0.5, 2],
      materials: [{ name: 'warm_oak' }, { name: 'terracotta' }],
    });

    const parsed = parseGlbBuffer(glb);
    expect(parsed.materialNames).toEqual(['warm_oak', 'terracotta']);
    expect(parsed.vertices).toEqual([
      [8, 1, -4],
      [12, 1, -4],
      [10, 2, 0],
    ]);
    expect(parsed.min).toEqual([8, 1, -4]);
    expect(parsed.max).toEqual([12, 2, 0]);
  });

  it('reads GLB files from disk via inspectGlb', () => {
    const glb = buildMinimalGlb({
      positions: [0, 0, 0, 1, 2, 3],
      materials: [{ name: 'calibration_clay' }],
    });
    const tmpFile = path.join(os.tmpdir(), `glb-inspector-test-${Date.now()}.glb`);
    fs.writeFileSync(tmpFile, glb);
    try {
      const result = inspectGlb(tmpFile);
      expect(result.min).toEqual([0, 0, 0]);
      expect(result.max).toEqual([1, 2, 3]);
      expect(result.materialNames).toEqual(['calibration_clay']);
    } finally {
      fs.unlinkSync(tmpFile);
    }
  });
});
