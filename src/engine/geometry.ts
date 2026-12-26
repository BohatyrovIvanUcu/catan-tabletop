import type {
  BoardMode,
  BoardTopology,
  EdgeGeometry,
  EdgeKind,
  HarborSlot,
  HarborSpec,
  HarborType,
  HexGeometry,
  HexTile,
  SeafarersFrameSize,
  VertexGeometry,
} from './types.ts';

export const HEX_RADIUS = 1.0;
export const TILE_HEIGHT = 0.16;

const SQRT3 = Math.sqrt(3);
const AXIAL_DIRECTIONS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [1, -1],
  [0, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
];

// 9 fixed coastal harbor positions along the 30-edge clockwise perimeter cycle
// starting from the top-left edge (k=3 -> k=4) of hex (q=0, r=-2).
// Gaps between indices are 3,4,3,3,3,4,3,4,3 (no shared vertices).
const HARBOR_PERIMETER_INDICES_BASE = [0, 3, 7, 10, 13, 16, 20, 23, 27] as const;

// 11 fixed coastal harbor positions along the 38-edge clockwise perimeter cycle
// of the 30-hex (3-4-5-6-5-4-3) 5-6 player board, starting from the top-left
// edge (k=3 -> k=4) of hex (q=1, r=-3).
// Gaps between indices are 3,4,5,4,2,3,3,3,3,3,5 (no shared vertices).
const HARBOR_PERIMETER_INDICES_5_6 = [0, 3, 7, 12, 16, 18, 21, 24, 27, 30, 33] as const;

// 30-hex axial rows (3-4-5-6-5-4-3) matching the official 5-6 player board
const EXPANSION_ROW_Q_RANGES: ReadonlyArray<readonly [number, number, number]> = [
  [-3, 1, 3],
  [-2, 0, 3],
  [-1, -1, 3],
  [0, -2, 3],
  [1, -2, 2],
  [2, -2, 1],
  [3, -2, 0],
];

// Seafarers 7-row axial topologies matching the official 6th-edition KOSMOS/ROZUM frames:
// - 35 hexes: 4-5-6-5-6-5-4 (qCenterOffset = 0)
// - 42 hexes: 5-6-7-6-7-6-5 (qCenterOffset = -0.5)
// - 49 hexes: 6-7-8-7-8-7-6 (qCenterOffset = 0)
// - 56 hexes: 7-8-9-8-9-8-7 (qCenterOffset = -0.5)
// - 63 hexes: 8-9-10-9-10-9-8 (qCenterOffset = 0)
export const SEAFARERS_ROW_Q_RANGES: Record<
  SeafarersFrameSize,
  ReadonlyArray<readonly [number, number, number]>
> = {
  35: [
    [-3, 0, 3],
    [-2, -1, 3],
    [-1, -2, 3],
    [0, -2, 2],
    [1, -3, 2],
    [2, -3, 1],
    [3, -3, 0],
  ],
  42: [
    [-3, 0, 4],
    [-2, -1, 4],
    [-1, -2, 4],
    [0, -2, 3],
    [1, -3, 3],
    [2, -3, 2],
    [3, -3, 1],
  ],
  49: [
    [-3, -1, 4],
    [-2, -2, 4],
    [-1, -3, 4],
    [0, -3, 3],
    [1, -4, 3],
    [2, -4, 2],
    [3, -4, 1],
  ],
  56: [
    [-3, -1, 5],
    [-2, -2, 5],
    [-1, -3, 5],
    [0, -3, 4],
    [1, -4, 4],
    [2, -4, 3],
    [3, -4, 2],
  ],
  63: [
    [-3, -2, 5],
    [-2, -3, 5],
    [-1, -4, 5],
    [0, -4, 4],
    [1, -5, 4],
    [2, -5, 3],
    [3, -5, 2],
  ],
};

export const SEAFARERS_Q_CENTER_OFFSET: Record<SeafarersFrameSize, number> = {
  35: 0,
  42: -0.5,
  49: 0,
  56: -0.5,
  63: 0,
};

const cachedTopologies = new Map<string, BoardTopology>();

function quantKey(x: number, z: number): string {
  return `${Math.round(x * 1e5)}:${Math.round(z * 1e5)}`;
}

/**
 * Builds the canonical pointy-top Catan board topology:
 * - `'base'`: 19 hexes, 54 unique vertices, 72 unique edges, 9 fixed coastal harbor slots.
 * - `'expansion_5_6'`: 30 hexes, 80 unique vertices, 109 unique edges, 11 fixed coastal harbor slots.
 */
export function buildBoardGeometry(boardMode: BoardMode = 'base'): BoardTopology {
  const cached = cachedTopologies.get(boardMode);
  if (cached) {
    return cached;
  }

  const isExpansion = boardMode === 'expansion_5_6';
  const axialCoords: Array<{ q: number; r: number }> = [];
  if (isExpansion) {
    for (const [r, qMin, qMax] of EXPANSION_ROW_Q_RANGES) {
      for (let q = qMin; q <= qMax; q++) {
        axialCoords.push({ q, r });
      }
    }
  } else {
    for (let r = -2; r <= 2; r++) {
      for (let q = -2; q <= 2; q++) {
        if (Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) <= 2) {
          axialCoords.push({ q, r });
        }
      }
    }
  }

  const qCenterOffset = isExpansion ? -0.5 : 0;
  const hexCenters = axialCoords.map(({ q, r }, id) => ({
    id,
    q,
    r,
    x: HEX_RADIUS * SQRT3 * (q + r / 2 + qCenterOffset),
    z: HEX_RADIUS * 1.5 * r,
  }));

  const coordToHexId = new Map<string, number>();
  for (const h of hexCenters) {
    coordToHexId.set(`${h.q},${h.r}`, h.id);
  }

  // Collect and deduplicate 54 vertices
  const vertexByKey = new Map<string, { x: number; z: number }>();
  const rawHexVertices: number[][] = [];
  const rawVertexList: Array<{ key: string; x: number; z: number }> = [];

  for (const h of hexCenters) {
    for (let k = 0; k < 6; k++) {
      const theta = Math.PI / 6 + (k * Math.PI) / 3;
      const vx = h.x + HEX_RADIUS * Math.cos(theta);
      const vz = h.z + HEX_RADIUS * Math.sin(theta);
      const key = quantKey(vx, vz);
      if (!vertexByKey.has(key)) {
        vertexByKey.set(key, { x: vx, z: vz });
        rawVertexList.push({ key, x: vx, z: vz });
      }
    }
  }

  // Sort vertices deterministically by z then x for stable IDs 0..53
  rawVertexList.sort((a, b) => {
    const dz = Math.round((a.z - b.z) * 1e4);
    if (dz !== 0) return dz;
    return Math.round((a.x - b.x) * 1e4);
  });

  const keyToVertexId = new Map<string, number>();
  const vertices: VertexGeometry[] = rawVertexList.map((v, id) => {
    keyToVertexId.set(v.key, id);
    return {
      id,
      x: v.x,
      z: v.z,
      hexIds: [],
      edgeIds: [],
      adjacentVertexIds: [],
    };
  });

  // Map each hex's 6 corners to vertex IDs
  for (const h of hexCenters) {
    const vids: number[] = [];
    for (let k = 0; k < 6; k++) {
      const theta = Math.PI / 6 + (k * Math.PI) / 3;
      const vx = h.x + HEX_RADIUS * Math.cos(theta);
      const vz = h.z + HEX_RADIUS * Math.sin(theta);
      const vid = keyToVertexId.get(quantKey(vx, vz))!;
      vids.push(vid);
      if (!vertices[vid].hexIds.includes(h.id)) {
        vertices[vid].hexIds.push(h.id);
      }
    }
    rawHexVertices.push(vids);
  }

  // Collect and deduplicate 72 edges
  interface RawEdge {
    vA: number;
    vB: number;
    hexIds: number[];
    // Directed clockwise perimeter edges (when coastal)
    directedStart: number;
    directedEnd: number;
  }

  const edgeKeyToRaw = new Map<string, RawEdge>();
  for (let hexId = 0; hexId < hexCenters.length; hexId++) {
    const vids = rawHexVertices[hexId];
    for (let k = 0; k < 6; k++) {
      const u = vids[k];
      const v = vids[(k + 1) % 6];
      const lo = Math.min(u, v);
      const hi = Math.max(u, v);
      const key = `${lo}:${hi}`;
      const existing = edgeKeyToRaw.get(key);
      if (existing) {
        existing.hexIds.push(hexId);
      } else {
        edgeKeyToRaw.set(key, {
          vA: lo,
          vB: hi,
          hexIds: [hexId],
          directedStart: u,
          directedEnd: v,
        });
      }
    }
  }

  const rawEdges = Array.from(edgeKeyToRaw.values()).sort((a, b) => {
    if (a.vA !== b.vA) return a.vA - b.vA;
    return a.vB - b.vB;
  });

  const pairToEdgeId = new Map<string, number>();
  const coastalNextEdge = new Map<number, { edgeId: number; endVertex: number; hexId: number }>();

  const edges: EdgeGeometry[] = rawEdges.map((re, id) => {
    pairToEdgeId.set(`${re.vA}:${re.vB}`, id);
    const v1 = vertices[re.vA];
    const v2 = vertices[re.vB];
    const mx = (v1.x + v2.x) / 2;
    const mz = (v1.z + v2.z) / 2;
    const isCoastal = re.hexIds.length === 1;

    vertices[re.vA].edgeIds.push(id);
    vertices[re.vB].edgeIds.push(id);
    vertices[re.vA].adjacentVertexIds.push(re.vB);
    vertices[re.vB].adjacentVertexIds.push(re.vA);

    if (isCoastal) {
      coastalNextEdge.set(re.directedStart, {
        edgeId: id,
        endVertex: re.directedEnd,
        hexId: re.hexIds[0],
      });
    }

    return {
      id,
      vertexIds: [re.vA, re.vB],
      hexIds: re.hexIds,
      isCoastal,
      x: mx,
      z: mz,
      angleRad: Math.atan2(v2.z - v1.z, v2.x - v1.x),
    };
  });

  // Build final hexes with vertexIds, edgeIds, and neighborHexIds
  const hexes: HexGeometry[] = hexCenters.map((h) => {
    const vids = rawHexVertices[h.id];
    const eids: number[] = [];
    for (let k = 0; k < 6; k++) {
      const u = vids[k];
      const v = vids[(k + 1) % 6];
      const eid = pairToEdgeId.get(`${Math.min(u, v)}:${Math.max(u, v)}`)!;
      eids.push(eid);
    }
    const neighborHexIds: number[] = [];
    for (const [dq, dr] of AXIAL_DIRECTIONS) {
      const nid = coordToHexId.get(`${h.q + dq},${h.r + dr}`);
      if (nid !== undefined) {
        neighborHexIds.push(nid);
      }
    }
    return {
      id: h.id,
      q: h.q,
      r: h.r,
      x: h.x,
      z: h.z,
      vertexIds: vids as [number, number, number, number, number, number],
      edgeIds: eids as [number, number, number, number, number, number],
      neighborHexIds,
    };
  });

  // Walk the coastal perimeter clockwise starting from top-left edge (k=3->4) of the top-left hex
  const expectedCoastalCount = isExpansion ? 38 : 30;
  const topLeftHexId = coordToHexId.get(isExpansion ? '1,-3' : '0,-2')!;
  const startVertex = hexes[topLeftHexId].vertexIds[3];
  const perimeterEdgeIds: number[] = [];
  let cursorVertex = startVertex;
  for (let i = 0; i < expectedCoastalCount; i++) {
    const step = coastalNextEdge.get(cursorVertex);
    if (!step) {
      throw new Error(`Broken coastal perimeter cycle at vertex ${cursorVertex}`);
    }
    perimeterEdgeIds.push(step.edgeId);
    cursorVertex = step.endVertex;
  }
  if (cursorVertex !== startVertex) {
    throw new Error('Coastal perimeter walk did not close back to start vertex');
  }

  const harborIndices = isExpansion ? HARBOR_PERIMETER_INDICES_5_6 : HARBOR_PERIMETER_INDICES_BASE;
  const harborSlots: HarborSlot[] = harborIndices.map((perimIdx, id) => {
    const edgeId = perimeterEdgeIds[perimIdx];
    const edge = edges[edgeId];
    const hexId = edge.hexIds[0];
    const hex = hexes[hexId];
    const angleRad = Math.atan2(edge.z - hex.z, edge.x - hex.x);
    return {
      id,
      edgeId,
      vertexIds: edge.vertexIds,
      hexId,
      x: edge.x,
      z: edge.z,
      angleRad,
    };
  });

  const topology: BoardTopology = { hexes, vertices, edges, harborSlots };
  cachedTopologies.set(boardMode, topology);
  return topology;
}

/**
 * Builds a canonical pointy-top Seafarers 7-row hex grid topology:
 * - `35`: 4-5-6-5-6-5-4 (S1 3p, S2 3-4p, S4 3p)
 * - `42`: 5-6-7-6-7-6-5 (S1 4p, S3 3-4p, S4 4p, S6 3-4p, New World)
 * - `49`: 6-7-8-7-8-7-6 (S5 3-4p, S7 3-4p, S8 3-4p)
 */
export function buildSeafarersGeometry(frameSize: SeafarersFrameSize): BoardTopology {
  const key = `seafarers_${frameSize}`;
  const cached = cachedTopologies.get(key);
  if (cached) {
    return cached;
  }

  const rowRanges = SEAFARERS_ROW_Q_RANGES[frameSize];
  const qCenterOffset = SEAFARERS_Q_CENTER_OFFSET[frameSize];
  const axialCoords: Array<{ q: number; r: number }> = [];
  for (const [r, qMin, qMax] of rowRanges) {
    for (let q = qMin; q <= qMax; q++) {
      axialCoords.push({ q, r });
    }
  }

  const hexCenters = axialCoords.map(({ q, r }, id) => ({
    id,
    q,
    r,
    x: HEX_RADIUS * SQRT3 * (q + r / 2 + qCenterOffset),
    z: HEX_RADIUS * 1.5 * r,
  }));

  const coordToHexId = new Map<string, number>();
  for (const h of hexCenters) {
    coordToHexId.set(`${h.q},${h.r}`, h.id);
  }

  const vertexByKey = new Map<string, { x: number; z: number }>();
  const rawHexVertices: number[][] = [];
  const rawVertexList: Array<{ key: string; x: number; z: number }> = [];

  for (const h of hexCenters) {
    for (let k = 0; k < 6; k++) {
      const theta = Math.PI / 6 + (k * Math.PI) / 3;
      const vx = h.x + HEX_RADIUS * Math.cos(theta);
      const vz = h.z + HEX_RADIUS * Math.sin(theta);
      const vk = quantKey(vx, vz);
      if (!vertexByKey.has(vk)) {
        vertexByKey.set(vk, { x: vx, z: vz });
        rawVertexList.push({ key: vk, x: vx, z: vz });
      }
    }
  }

  rawVertexList.sort((a, b) => {
    const dz = Math.round((a.z - b.z) * 1e4);
    if (dz !== 0) return dz;
    return Math.round((a.x - b.x) * 1e4);
  });

  const keyToVertexId = new Map<string, number>();
  const vertices: VertexGeometry[] = rawVertexList.map((v, id) => {
    keyToVertexId.set(v.key, id);
    return {
      id,
      x: v.x,
      z: v.z,
      hexIds: [],
      edgeIds: [],
      adjacentVertexIds: [],
    };
  });

  for (const h of hexCenters) {
    const vids: number[] = [];
    for (let k = 0; k < 6; k++) {
      const theta = Math.PI / 6 + (k * Math.PI) / 3;
      const vx = h.x + HEX_RADIUS * Math.cos(theta);
      const vz = h.z + HEX_RADIUS * Math.sin(theta);
      const vid = keyToVertexId.get(quantKey(vx, vz))!;
      vids.push(vid);
      if (!vertices[vid].hexIds.includes(h.id)) {
        vertices[vid].hexIds.push(h.id);
      }
    }
    rawHexVertices.push(vids);
  }

  const edgeKeyToRaw = new Map<string, { vA: number; vB: number; hexIds: number[] }>();
  for (let hexId = 0; hexId < hexCenters.length; hexId++) {
    const vids = rawHexVertices[hexId];
    for (let k = 0; k < 6; k++) {
      const u = vids[k];
      const v = vids[(k + 1) % 6];
      const lo = Math.min(u, v);
      const hi = Math.max(u, v);
      const ek = `${lo}:${hi}`;
      const existing = edgeKeyToRaw.get(ek);
      if (existing) {
        existing.hexIds.push(hexId);
      } else {
        edgeKeyToRaw.set(ek, { vA: lo, vB: hi, hexIds: [hexId] });
      }
    }
  }

  const rawEdges = Array.from(edgeKeyToRaw.values()).sort((a, b) => {
    if (a.vA !== b.vA) return a.vA - b.vA;
    return a.vB - b.vB;
  });

  const pairToEdgeId = new Map<string, number>();
  const edges: EdgeGeometry[] = rawEdges.map((re, id) => {
    pairToEdgeId.set(`${re.vA}:${re.vB}`, id);
    const v1 = vertices[re.vA];
    const v2 = vertices[re.vB];
    const mx = (v1.x + v2.x) / 2;
    const mz = (v1.z + v2.z) / 2;
    const isCoastal = re.hexIds.length === 1;

    vertices[re.vA].edgeIds.push(id);
    vertices[re.vB].edgeIds.push(id);
    vertices[re.vA].adjacentVertexIds.push(re.vB);
    vertices[re.vB].adjacentVertexIds.push(re.vA);

    return {
      id,
      vertexIds: [re.vA, re.vB],
      hexIds: re.hexIds,
      isCoastal,
      x: mx,
      z: mz,
      angleRad: Math.atan2(v2.z - v1.z, v2.x - v1.x),
    };
  });

  const hexes: HexGeometry[] = hexCenters.map((h) => {
    const vids = rawHexVertices[h.id];
    const eids: number[] = [];
    for (let k = 0; k < 6; k++) {
      const u = vids[k];
      const v = vids[(k + 1) % 6];
      const eid = pairToEdgeId.get(`${Math.min(u, v)}:${Math.max(u, v)}`)!;
      eids.push(eid);
    }
    const neighborHexIds: number[] = [];
    for (const [dq, dr] of AXIAL_DIRECTIONS) {
      const nid = coordToHexId.get(`${h.q + dq},${h.r + dr}`);
      if (nid !== undefined) {
        neighborHexIds.push(nid);
      }
    }
    return {
      id: h.id,
      q: h.q,
      r: h.r,
      x: h.x,
      z: h.z,
      vertexIds: vids as [number, number, number, number, number, number],
      edgeIds: eids as [number, number, number, number, number, number],
      neighborHexIds,
    };
  });

  const topology: BoardTopology = { hexes, vertices, edges, harborSlots: [] };
  cachedTopologies.set(key, topology);
  return topology;
}

/**
 * Returns the row-major hex index for a given `(row, col)` in a Seafarers 7-row grid.
 * `row` is 0..6 (top to bottom); `col` is 0..rowLength-1 (left to right).
 */
export function getHexIndexByRowCol(
  frameSize: SeafarersFrameSize,
  row: number,
  col: number,
): number {
  const ranges = SEAFARERS_ROW_Q_RANGES[frameSize];
  if (row < 0 || row >= ranges.length) {
    throw new Error(`Invalid row ${row} for frame ${frameSize}`);
  }
  let offset = 0;
  for (let i = 0; i < row; i++) {
    const [, qMin, qMax] = ranges[i];
    offset += qMax - qMin + 1;
  }
  const [, qMin, qMax] = ranges[row];
  const width = qMax - qMin + 1;
  if (col < 0 || col >= width) {
    throw new Error(`Invalid col ${col} in row ${row} (width ${width}) for frame ${frameSize}`);
  }
  return offset + col;
}

/**
 * Returns the vertex index of corner `cornerIdx` (0=SE, 1=S, 2=SW, 3=NW, 4=N, 5=NE)
 * on the given hex ID.
 */
export function getVertexOfHexCorner(
  topo: BoardTopology,
  hexId: number,
  cornerIdx: 0 | 1 | 2 | 3 | 4 | 5,
): number {
  return topo.hexes[hexId].vertexIds[cornerIdx];
}

/**
 * Returns the edge index `edgeDir` (0=SE, 1=SW, 2=W, 3=NW, 4=NE, 5=E) on the given hex ID.
 */
export function getEdgeOfHexDir(
  topo: BoardTopology,
  hexId: number,
  edgeDir: 0 | 1 | 2 | 3 | 4 | 5,
): number {
  return topo.hexes[hexId].edgeIds[edgeDir];
}

/**
 * Builds a HarborSpec attached to a land hex's coastal edge, with `angleRad` pointing
 * outward from the land hex center into the adjacent sea hex or ocean frame.
 */
export function createHarborOnLandEdge(
  topo: BoardTopology,
  landHexId: number,
  edgeDir: 0 | 1 | 2 | 3 | 4 | 5,
  id: number,
  type: HarborType,
): HarborSpec {
  const landHex = topo.hexes[landHexId];
  const edgeId = landHex.edgeIds[edgeDir];
  const edge = topo.edges[edgeId];
  const angleRad = Math.atan2(edge.z - landHex.z, edge.x - landHex.x);
  return {
    id,
    edgeId,
    vertexIds: [...edge.vertexIds] as [number, number],
    hexId: landHexId,
    x: edge.x,
    z: edge.z,
    angleRad,
    type,
  };
}

/**
 * Classifies an edge relative to adjacent hex terrains:
 * - `'land'`: both sides are non-sea (or land+fog treated as coast until revealed).
 * - `'coast'`: one side is land, the other side is sea/frame (or fog).
 * - `'sea'`: both sides are sea/frame (or sea+fog).
 */
export function computeEdgeKind(
  edge: Pick<EdgeGeometry, 'hexIds'>,
  hexes: ReadonlyArray<Pick<HexTile, 'terrain'>>,
): EdgeKind {
  const isWater = (t: HexTile['terrain']) => t === 'sea';
  if (edge.hexIds.length === 1) {
    const t = hexes[edge.hexIds[0]].terrain;
    return isWater(t) ? 'sea' : 'coast';
  }
  const t0 = hexes[edge.hexIds[0]].terrain;
  const t1 = hexes[edge.hexIds[1]].terrain;
  const w0 = isWater(t0);
  const w1 = isWater(t1);
  if (w0 && w1) return 'sea';
  if (w0 || w1) return 'coast';
  // Fog tiles border land like coast (ships & roads can reach fog!)
  if (t0 === 'fog' || t1 === 'fog') {
    if (t0 === 'fog' && t1 === 'fog') return 'sea';
    return 'coast';
  }
  return 'land';
}

export function isWaterTerrain(t: HexTile['terrain']): boolean {
  return t === 'sea';
}
