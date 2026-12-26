import * as fs from 'node:fs';

export interface GlbInspection {
  min: [number, number, number];
  max: [number, number, number];
  materialNames: string[];
  nodeNames: string[];
  vertices: Array<[number, number, number]>;
}

type Mat4 = [
  number, number, number, number,
  number, number, number, number,
  number, number, number, number,
  number, number, number, number,
];

interface GltfNode {
  name?: string;
  children?: number[];
  mesh?: number;
  matrix?: number[];
  translation?: [number, number, number];
  rotation?: [number, number, number, number];
  scale?: [number, number, number];
}

interface GltfPrimitive {
  attributes?: Record<string, number>;
  material?: number;
}

interface GltfMesh {
  primitives: GltfPrimitive[];
}

interface GltfAccessor {
  bufferView?: number;
  byteOffset?: number;
  componentType: number;
  count: number;
  type: string;
}

interface GltfBufferView {
  buffer: number;
  byteOffset?: number;
  byteLength: number;
  byteStride?: number;
}

interface GltfMaterial {
  name?: string;
}

interface GltfDocument {
  scene?: number;
  scenes?: Array<{ nodes?: number[] }>;
  nodes?: GltfNode[];
  meshes?: GltfMesh[];
  accessors?: GltfAccessor[];
  bufferViews?: GltfBufferView[];
  materials?: GltfMaterial[];
}

const GLB_MAGIC = 0x46546c67; // 'glTF'
const CHUNK_JSON = 0x4e4f534a; // 'JSON'
const CHUNK_BIN = 0x004e4942; // 'BIN\0'
const COMPONENT_FLOAT = 5126;

function identityMat4(): Mat4 {
  return [
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    0, 0, 0, 1,
  ];
}

function multiplyMat4(a: Mat4, b: Mat4): Mat4 {
  const out = new Array<number>(16).fill(0);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      out[col * 4 + row] =
        a[0 * 4 + row] * b[col * 4 + 0] +
        a[1 * 4 + row] * b[col * 4 + 1] +
        a[2 * 4 + row] * b[col * 4 + 2] +
        a[3 * 4 + row] * b[col * 4 + 3];
    }
  }
  return out as Mat4;
}

function composeTrs(
  translation: [number, number, number] = [0, 0, 0],
  rotation: [number, number, number, number] = [0, 0, 0, 1],
  scale: [number, number, number] = [1, 1, 1],
): Mat4 {
  const [x, y, z, w] = rotation;
  const x2 = x + x;
  const y2 = y + y;
  const z2 = z + z;
  const xx = x * x2;
  const xy = x * y2;
  const xz = x * z2;
  const yy = y * y2;
  const yz = y * z2;
  const zz = z * z2;
  const wx = w * x2;
  const wy = w * y2;
  const wz = w * z2;

  const [sx, sy, sz] = scale;
  const [tx, ty, tz] = translation;

  return [
    (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
    (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
    (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
    tx, ty, tz, 1,
  ];
}

function getNodeLocalMatrix(node: GltfNode): Mat4 {
  if (node.matrix && node.matrix.length === 16) {
    return node.matrix as Mat4;
  }
  return composeTrs(node.translation, node.rotation, node.scale);
}

function transformPoint(m: Mat4, x: number, y: number, z: number): [number, number, number] {
  return [
    m[0] * x + m[4] * y + m[8] * z + m[12],
    m[1] * x + m[5] * y + m[9] * z + m[13],
    m[2] * x + m[6] * y + m[10] * z + m[14],
  ];
}

export function parseGlbBuffer(buffer: Buffer): GlbInspection {
  if (buffer.byteLength < 12) {
    throw new Error(`Invalid GLB: file too short (${buffer.byteLength} bytes)`);
  }
  const magic = buffer.readUInt32LE(0);
  if (magic !== GLB_MAGIC) {
    throw new Error(`Invalid GLB magic: 0x${magic.toString(16)}`);
  }
  const version = buffer.readUInt32LE(4);
  if (version !== 2) {
    throw new Error(`Unsupported glTF version: ${version}`);
  }
  const totalLength = buffer.readUInt32LE(8);
  if (totalLength > buffer.byteLength) {
    throw new Error(`Truncated GLB: header declares ${totalLength} bytes, got ${buffer.byteLength}`);
  }

  let offset = 12;
  let gltf: GltfDocument | null = null;
  let binChunk: Buffer | null = null;

  while (offset + 8 <= totalLength) {
    const chunkLength = buffer.readUInt32LE(offset);
    const chunkType = buffer.readUInt32LE(offset + 4);
    const chunkStart = offset + 8;
    const chunkEnd = chunkStart + chunkLength;
    if (chunkEnd > totalLength) {
      throw new Error(`GLB chunk extends past EOF (${chunkEnd} > ${totalLength})`);
    }
    if (chunkType === CHUNK_JSON && gltf === null) {
      const jsonText = buffer.subarray(chunkStart, chunkEnd).toString('utf8');
      gltf = JSON.parse(jsonText) as GltfDocument;
    } else if (chunkType === CHUNK_BIN && binChunk === null) {
      binChunk = buffer.subarray(chunkStart, chunkEnd);
    }
    offset = chunkEnd;
  }

  if (!gltf) {
    throw new Error('Invalid GLB: missing JSON chunk');
  }

  const materialNames = (gltf.materials ?? []).map((mat) => mat.name ?? '');
  const nodeNames = (gltf.nodes ?? [])
    .map((node) => node.name ?? '')
    .filter((name) => name.length > 0);
  const vertices: Array<[number, number, number]> = [];
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];

  const nodes = gltf.nodes ?? [];
  const meshes = gltf.meshes ?? [];
  const accessors = gltf.accessors ?? [];
  const bufferViews = gltf.bufferViews ?? [];

  const appendPrimitiveVertices = (primitive: GltfPrimitive, worldMatrix: Mat4): void => {
    const posAccessorIndex = primitive.attributes?.POSITION;
    if (posAccessorIndex === undefined) {
      return;
    }
    const accessor = accessors[posAccessorIndex];
    if (!accessor || accessor.bufferView === undefined) {
      return;
    }
    if (accessor.type !== 'VEC3' || accessor.componentType !== COMPONENT_FLOAT) {
      throw new Error(
        `Unsupported POSITION accessor format: type=${accessor.type}, componentType=${accessor.componentType}`,
      );
    }
    const view = bufferViews[accessor.bufferView];
    if (!view || !binChunk) {
      throw new Error(`Missing bufferView ${accessor.bufferView} or BIN chunk`);
    }
    const stride = view.byteStride ?? 12;
    const baseOffset = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);

    for (let i = 0; i < accessor.count; i++) {
      const vertOffset = baseOffset + i * stride;
      const lx = binChunk.readFloatLE(vertOffset);
      const ly = binChunk.readFloatLE(vertOffset + 4);
      const lz = binChunk.readFloatLE(vertOffset + 8);
      const [wx, wy, wz] = transformPoint(worldMatrix, lx, ly, lz);
      vertices.push([wx, wy, wz]);
      if (wx < min[0]) min[0] = wx;
      if (wy < min[1]) min[1] = wy;
      if (wz < min[2]) min[2] = wz;
      if (wx > max[0]) max[0] = wx;
      if (wy > max[1]) max[1] = wy;
      if (wz > max[2]) max[2] = wz;
    }
  };

  const visitNode = (nodeIndex: number, parentMatrix: Mat4): void => {
    const node = nodes[nodeIndex];
    if (!node) return;
    const worldMatrix = multiplyMat4(parentMatrix, getNodeLocalMatrix(node));
    if (node.mesh !== undefined) {
      const mesh = meshes[node.mesh];
      if (mesh) {
        for (const primitive of mesh.primitives) {
          appendPrimitiveVertices(primitive, worldMatrix);
        }
      }
    }
    for (const childIndex of node.children ?? []) {
      visitNode(childIndex, worldMatrix);
    }
  };

  const scenes = gltf.scenes ?? [];
  const activeScene = scenes[gltf.scene ?? 0];
  if (activeScene?.nodes && activeScene.nodes.length > 0) {
    for (const rootIndex of activeScene.nodes) {
      visitNode(rootIndex, identityMat4());
    }
  } else if (nodes.length > 0) {
    const childSet = new Set<number>();
    for (const node of nodes) {
      for (const child of node.children ?? []) {
        childSet.add(child);
      }
    }
    for (let i = 0; i < nodes.length; i++) {
      if (!childSet.has(i)) {
        visitNode(i, identityMat4());
      }
    }
  } else {
    for (const mesh of meshes) {
      for (const primitive of mesh.primitives) {
        appendPrimitiveVertices(primitive, identityMat4());
      }
    }
  }

  if (vertices.length === 0) {
    return {
      min: [0, 0, 0],
      max: [0, 0, 0],
      materialNames,
      nodeNames,
      vertices,
    };
  }

  return { min, max, materialNames, nodeNames, vertices };
}

export function inspectGlb(filePath: string): GlbInspection {
  const buffer = fs.readFileSync(filePath);
  return parseGlbBuffer(buffer);
}
