import type {
  BoardTopology,
  EdgeGeometry,
  HarborSlot,
  HexGeometry,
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
const HARBOR_PERIMETER_INDICES = [0, 3, 7, 10, 13, 16, 20, 23, 27] as const;

let cachedTopology: BoardTopology | null = null;

function quantKey(x: number, z: number): string {
  return `${Math.round(x * 1e5)}:${Math.round(z * 1e5)}`;
}

/**
 * Builds the canonical 19-hex pointy-top Catan board topology:
 * 19 hexes, 54 unique vertices, 72 unique edges, and 9 fixed coastal harbor slots.
 */
export function buildBoardGeometry(): BoardTopology {
  if (cachedTopology) {
    return cachedTopology;
  }

  const axialCoords: Array<{ q: number; r: number }> = [];
  for (let r = -2; r <= 2; r++) {
    for (let q = -2; q <= 2; q++) {
      if (Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) <= 2) {
        axialCoords.push({ q, r });
      }
    }
  }

  const hexCenters = axialCoords.map(({ q, r }, id) => ({
    id,
    q,
    r,
    x: HEX_RADIUS * SQRT3 * (q + r / 2),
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

  // Walk the 30-edge coastal perimeter clockwise starting from top-left edge (k=3->4) of hex (0, -2)
  const topLeftHexId = coordToHexId.get('0,-2')!;
  const startVertex = hexes[topLeftHexId].vertexIds[3];
  const perimeterEdgeIds: number[] = [];
  let cursorVertex = startVertex;
  for (let i = 0; i < 30; i++) {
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

  const harborSlots: HarborSlot[] = HARBOR_PERIMETER_INDICES.map((perimIdx, id) => {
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

  cachedTopology = { hexes, vertices, edges, harborSlots };
  return cachedTopology;
}
