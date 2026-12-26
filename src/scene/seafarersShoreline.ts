import type { BoardGraph, HexTile } from '../engine/types.ts';

export type CoastalKitKind =
  | 'coast_edge_a'
  | 'coast_edge_b'
  | 'coast_edge_rocky'
  | 'coast_edge_harbor'
  | 'coast_cape'
  | 'coast_bay'
  | 'coast_bay_rocky';

export interface CoastalKitPlacement {
  key: string;
  kind: CoastalKitKind;
  x: number;
  z: number;
  rotationY: number;
  hexIds: readonly number[];
}

export const COASTAL_KIT_MODEL_PATHS: Record<CoastalKitKind, string> = {
  coast_edge_a: '/models/coast_edge_a.glb',
  coast_edge_b: '/models/coast_edge_b.glb',
  coast_edge_rocky: '/models/coast_edge_rocky.glb',
  coast_edge_harbor: '/models/coast_edge_harbor.glb',
  coast_cape: '/models/coast_cape.glb',
  coast_bay: '/models/coast_bay.glb',
  coast_bay_rocky: '/models/coast_bay_rocky.glb',
};

function isLandHex(hex: Pick<HexTile, 'terrain'>): boolean {
  return hex.terrain !== 'sea' && hex.terrain !== 'fog';
}

function stableHash(id: number, salt: number): number {
  let h = (id * 374761393 + salt * 668265263) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return (h ^ (h >>> 16)) >>> 0;
}

function rotationForOutwardDir(dx: number, dz: number): number {
  // Align model local +Z axis along outward normal (dx, dz) — matches harbor_pier.glb
  return Math.PI / 2 - Math.atan2(dz, dx);
}

/**
 * Computes modular organic coastal shoreline placements for Seafarers boards:
 * - Edges with 1 land hex get sculpted beach strips (harbor / rocky / A / B).
 * - Convex vertices with 1 land hex get cape corners wrapping the hex tip.
 * - Concave vertices with 2 land hexes get sweeping bays (rocky when harbor-free).
 */
export function computeSeafarersShorelinePieces(board: BoardGraph): CoastalKitPlacement[] {
  const pieces: CoastalKitPlacement[] = [];

  for (const edge of board.edges) {
    const landHexes = edge.hexIds
      .map((hid) => board.hexes[hid])
      .filter((h): h is HexTile => Boolean(h && isLandHex(h)));
    if (landHexes.length !== 1) continue;

    const landHex = landHexes[0];
    const rotationY = rotationForOutwardDir(edge.x - landHex.x, edge.z - landHex.z);

    let kind: CoastalKitKind;
    if (edge.harborId !== null) {
      kind = 'coast_edge_harbor';
    } else {
      const roll = stableHash(edge.id, 17) % 100;
      if (roll < 22) {
        kind = 'coast_edge_rocky';
      } else if (roll % 2 === 0) {
        kind = 'coast_edge_a';
      } else {
        kind = 'coast_edge_b';
      }
    }

    pieces.push({
      key: `ce-${edge.id}`,
      kind,
      x: edge.x,
      z: edge.z,
      rotationY,
      hexIds: [landHex.id],
    });
  }

  for (const vertex of board.vertices) {
    const landHexes = vertex.hexIds
      .map((hid) => board.hexes[hid])
      .filter((h): h is HexTile => Boolean(h && isLandHex(h)));

    if (landHexes.length === 1) {
      const h = landHexes[0];
      pieces.push({
        key: `cc-${vertex.id}`,
        kind: 'coast_cape',
        x: vertex.x,
        z: vertex.z,
        rotationY: rotationForOutwardDir(vertex.x - h.x, vertex.z - h.z),
        hexIds: [h.id],
      });
    } else if (landHexes.length === 2) {
      const [h1, h2] = landHexes;
      const mx = (h1.x + h2.x) / 2;
      const mz = (h1.z + h2.z) / 2;
      const hasIncidentHarbor = vertex.edgeIds.some(
        (eid) => board.edges[eid]?.harborId !== null,
      );
      const isRocky = !hasIncidentHarbor && stableHash(vertex.id, 31) % 100 < 40;
      pieces.push({
        key: `cb-${vertex.id}`,
        kind: isRocky ? 'coast_bay_rocky' : 'coast_bay',
        x: vertex.x,
        z: vertex.z,
        rotationY: rotationForOutwardDir(vertex.x - mx, vertex.z - mz),
        hexIds: [h1.id, h2.id],
      });
    }
  }

  return pieces;
}

/**
 * Computes a slight seaward offset for coastal ships so hulls float cleanly in the surf
 * beside the organic sandy beach instead of clipping into dry sand.
 */
export function getCoastalShipRenderOffset(
  board: BoardGraph,
  edge: BoardGraph['edges'][number],
): { dx: number; dz: number; y: number } {
  if (edge.edgeKind !== 'coast') {
    return { dx: 0, dz: 0, y: 0.086 };
  }
  const landHex = edge.hexIds
    .map((hid) => board.hexes[hid])
    .find((h): h is HexTile => Boolean(h && isLandHex(h)));
  if (!landHex) {
    return { dx: 0, dz: 0, y: 0.086 };
  }
  const vx = edge.x - landHex.x;
  const vz = edge.z - landHex.z;
  const len = Math.hypot(vx, vz) || 1;
  return {
    dx: (vx / len) * 0.065,
    dz: (vz / len) * 0.065,
    y: 0.104,
  };
}
