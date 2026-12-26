import { buildBoardGeometry } from './geometry.ts';
import { createRng, type SeededRng } from './rng.ts';
import { generateSeafarersBoard } from './seafarersScenarios.ts';
import {
  isSeafarersBoardMode,
  type BoardMode,
  type BoardState,
  type DevCardType,
  type EdgeNode,
  type HarborSpec,
  type HarborType,
  type HexTile,
  type MapPreset,
  type SeafarersConfig,
  type TerrainType,
  type VertexNode,
} from './types.ts';

const TERRAIN_POOL: readonly TerrainType[] = [
  'lumber', 'lumber', 'lumber', 'lumber',
  'wool', 'wool', 'wool', 'wool',
  'grain', 'grain', 'grain', 'grain',
  'brick', 'brick', 'brick',
  'ore', 'ore', 'ore',
  'desert',
];

const RED_NUMBERS: readonly number[] = [6, 6, 8, 8];
const NON_RED_NUMBERS: readonly number[] = [2, 3, 3, 4, 4, 5, 5, 9, 9, 10, 10, 11, 11, 12];

const HARBOR_TYPES_CLASSIC: readonly HarborType[] = [
  'generic',
  'grain',
  'ore',
  'generic',
  'wool',
  'generic',
  'generic',
  'brick',
  'lumber',
];

// 5-6 player extension pools (30 hexes, 28 number tokens, 11 harbors)
const TERRAIN_POOL_5_6: readonly TerrainType[] = [
  'lumber', 'lumber', 'lumber', 'lumber', 'lumber', 'lumber',
  'wool', 'wool', 'wool', 'wool', 'wool', 'wool',
  'grain', 'grain', 'grain', 'grain', 'grain', 'grain',
  'brick', 'brick', 'brick', 'brick', 'brick',
  'ore', 'ore', 'ore', 'ore', 'ore',
  'desert', 'desert',
];

const RED_NUMBERS_5_6: readonly number[] = [6, 6, 6, 8, 8, 8];
const NON_RED_NUMBERS_5_6: readonly number[] = [
  2, 2,
  3, 3, 3,
  4, 4, 4,
  5, 5, 5,
  9, 9, 9,
  10, 10, 10,
  11, 11, 11,
  12, 12,
];

// Clockwise from top-left perimeter edge [0, 3, 7, 12, 16, 18, 21, 24, 27, 30, 33]
const HARBOR_TYPES_CLASSIC_5_6: readonly HarborType[] = [
  'generic',
  'wool',
  'generic',
  'generic',
  'brick',
  'wool',
  'lumber',
  'generic',
  'grain',
  'generic',
  'ore',
];

// Canonical Kosmos beginner board in row-major axial order (r=-2..2, q ascending):
// Row -2: (0,-2),(1,-2),(2,-2)
// Row -1: (-1,-1),(0,-1),(1,-1),(2,-1)
// Row  0: (-2,0),(-1,0),(0,0),(1,0),(2,0)
// Row  1: (-2,1),(-1,1),(0,1),(1,1)
// Row  2: (-2,2),(-1,2),(0,2)
const CLASSIC_TERRAINS: readonly TerrainType[] = [
  'ore', 'wool', 'lumber',
  'grain', 'brick', 'wool', 'brick',
  'grain', 'lumber', 'desert', 'lumber', 'ore',
  'lumber', 'ore', 'grain', 'wool',
  'brick', 'grain', 'wool',
];

const CLASSIC_NUMBERS: ReadonlyArray<number | null> = [
  10, 2, 9,
  12, 6, 4, 10,
  9, 11, null, 3, 8,
  8, 3, 4, 5,
  5, 6, 11,
];

// Official 2025 KOSMOS/ROZUM 5-6 player board in row-major order (r=-3..3):
// Row -3 (3): (1,-3),(2,-3),(3,-3)
// Row -2 (4): (0,-2),(1,-2),(2,-2),(3,-2)
// Row -1 (5): (-1,-1),(0,-1),(1,-1),(2,-1),(3,-1)
// Row  0 (6): (-2,0),(-1,0),(0,0),(1,0),(2,0),(3,0)
// Row +1 (5): (-2,1),(-1,1),(0,1),(1,1),(2,1)
// Row +2 (4): (-2,2),(-1,2),(0,2),(1,2)
// Row +3 (3): (-2,3),(-1,3),(0,3)
const CLASSIC_TERRAINS_5_6: readonly TerrainType[] = [
  'brick', 'wool', 'desert',
  'brick', 'grain', 'ore', 'brick',
  'lumber', 'ore', 'lumber', 'grain', 'wool',
  'desert', 'wool', 'grain', 'ore', 'wool', 'grain',
  'lumber', 'ore', 'wool', 'brick', 'lumber',
  'lumber', 'grain', 'lumber', 'grain',
  'brick', 'wool', 'ore',
];

const CLASSIC_NUMBERS_5_6: ReadonlyArray<number | null> = [
  10, 6, null,
  6, 2, 9, 11,
  3, 11, 5, 10, 4,
  null, 5, 4, 6, 3, 8,
  12, 10, 2, 4, 11,
  8, 3, 9, 5,
  9, 12, 8,
];

export function getNumberPips(num: number | null): number {
  if (num === null) return 0;
  return 6 - Math.abs(7 - num);
}

/**
 * Deterministically assigns the red numbers (6/8) onto an independent set
 * of productive hexes using backtracking so no two red tokens are ever adjacent.
 */
function assignBalancedNumbers(
  productiveHexIds: number[],
  neighborsByHex: number[][],
  rng: SeededRng,
  redNumberPool: readonly number[],
  nonRedNumberPool: readonly number[],
): Map<number, number> {
  const candidates = rng.shuffle(productiveHexIds);
  const redTokens = rng.shuffle(redNumberPool);
  const assigned = new Map<number, number>();
  const usedRedHexes = new Set<number>();

  function hasAdjacentRed(hexId: number): boolean {
    for (const nId of neighborsByHex[hexId]) {
      if (usedRedHexes.has(nId)) return true;
    }
    return false;
  }

  function backtrack(tokenIdx: number, startCandidateIdx: number): boolean {
    if (tokenIdx === redTokens.length) {
      return true;
    }
    for (let i = startCandidateIdx; i < candidates.length; i++) {
      const hexId = candidates[i];
      if (usedRedHexes.has(hexId) || hasAdjacentRed(hexId)) continue;
      usedRedHexes.add(hexId);
      assigned.set(hexId, redTokens[tokenIdx]);
      if (backtrack(tokenIdx + 1, 0)) {
        return true;
      }
      usedRedHexes.delete(hexId);
      assigned.delete(hexId);
    }
    return false;
  }

  if (!backtrack(0, 0)) {
    throw new Error('Failed to find non-adjacent placement for 6/8 tokens');
  }

  const remainingHexes = candidates.filter((id) => !assigned.has(id));
  const nonRedTokens = rng.shuffle(nonRedNumberPool);
  for (let i = 0; i < remainingHexes.length; i++) {
    assigned.set(remainingHexes[i], nonRedTokens[i]);
  }

  return assigned;
}

/**
 * Generates a fresh Catan board from the given preset, seed, and board mode.
 */
export function generateBoard(
  preset: MapPreset,
  seed: number,
  boardMode: BoardMode = 'base',
  options?: {
    seafarers?: SeafarersConfig;
    playerCount?: number;
    drawnDevCardsForS5?: DevCardType[];
  },
): BoardState {
  if (isSeafarersBoardMode(boardMode)) {
    const defaultVariant = preset === 'random_balanced' ? 'random' : 'official';
    return generateSeafarersBoard(
      options?.seafarers ?? { scenarioId: 'heading_for_new_shores', mapVariant: defaultVariant },
      options?.playerCount ?? (boardMode === 'seafarers_5_6' ? 6 : 4),
      seed,
      options?.drawnDevCardsForS5 ?? [],
    );
  }

  const isExpansion = boardMode === 'expansion_5_6';
  const topo = buildBoardGeometry(boardMode);
  const rng = createRng(seed);

  let terrains: TerrainType[];
  let numbersByHex: Array<number | null>;
  let harborTypes: HarborType[];

  if (preset === 'classic') {
    terrains = (isExpansion ? CLASSIC_TERRAINS_5_6 : CLASSIC_TERRAINS).slice();
    numbersByHex = (isExpansion ? CLASSIC_NUMBERS_5_6 : CLASSIC_NUMBERS).slice();
    harborTypes = (isExpansion ? HARBOR_TYPES_CLASSIC_5_6 : HARBOR_TYPES_CLASSIC).slice();
  } else {
    terrains = rng.shuffle(isExpansion ? TERRAIN_POOL_5_6 : TERRAIN_POOL);
    harborTypes = rng.shuffle(isExpansion ? HARBOR_TYPES_CLASSIC_5_6 : HARBOR_TYPES_CLASSIC);

    const productiveHexIds: number[] = [];
    for (let i = 0; i < terrains.length; i++) {
      if (terrains[i] !== 'desert') {
        productiveHexIds.push(i);
      }
    }

    const neighborsByHex = topo.hexes.map((h) => h.neighborHexIds);
    const numMap = assignBalancedNumbers(
      productiveHexIds,
      neighborsByHex,
      rng,
      isExpansion ? RED_NUMBERS_5_6 : RED_NUMBERS,
      isExpansion ? NON_RED_NUMBERS_5_6 : NON_RED_NUMBERS,
    );
    numbersByHex = topo.hexes.map((h) => (terrains[h.id] === 'desert' ? null : (numMap.get(h.id) ?? null)));
  }

  const desertHexIds: number[] = [];
  const hexes: HexTile[] = topo.hexes.map((h) => {
    const terrain = terrains[h.id];
    const num = numbersByHex[h.id];
    if (terrain === 'desert') {
      desertHexIds.push(h.id);
    }
    return {
      ...h,
      vertexIds: [...h.vertexIds] as [number, number, number, number, number, number],
      edgeIds: [...h.edgeIds] as [number, number, number, number, number, number],
      neighborHexIds: [...h.neighborHexIds],
      terrain,
      number: num,
      pips: getNumberPips(num),
    };
  });

  if (desertHexIds.length === 0) {
    throw new Error('Generated board is missing a desert hex');
  }
  const desertHexId = desertHexIds[0];

  const harbors: HarborSpec[] = topo.harborSlots.map((slot, idx) => ({
    ...slot,
    vertexIds: [...slot.vertexIds] as [number, number],
    type: harborTypes[idx],
  }));

  const vertexHarborMap = new Map<number, HarborType>();
  const edgeHarborIdMap = new Map<number, number>();
  for (const harbor of harbors) {
    edgeHarborIdMap.set(harbor.edgeId, harbor.id);
    vertexHarborMap.set(harbor.vertexIds[0], harbor.type);
    vertexHarborMap.set(harbor.vertexIds[1], harbor.type);
  }

  const vertices: VertexNode[] = topo.vertices.map((v) => ({
    ...v,
    hexIds: [...v.hexIds],
    edgeIds: [...v.edgeIds],
    adjacentVertexIds: [...v.adjacentVertexIds],
    harbor: vertexHarborMap.get(v.id) ?? null,
    building: null,
  }));

  const edges: EdgeNode[] = topo.edges.map((e) => ({
    ...e,
    vertexIds: [...e.vertexIds] as [number, number],
    hexIds: [...e.hexIds],
    harborId: edgeHarborIdMap.get(e.id) ?? null,
    roadPlayerId: null,
  }));

  return {
    hexes,
    vertices,
    edges,
    harbors,
    desertHexId,
    desertHexIds,
    boardMode,
  };
}
