import {
  HEX_RADIUS,
  buildSeafarersGeometry,
  computeEdgeKind,
  createHarborOnLandEdge,
  getEdgeOfHexDir,
  getHexIndexByRowCol,
  getVertexOfHexCorner,
} from './geometry.ts';
import { createRng, type SeededRng } from './rng.ts';
import type {
  BoardMode,
  BoardState,
  BoardTopology,
  DevCardType,
  EdgeNode,
  HarborSpec,
  HarborType,
  HexTile,
  LandTerrainType,
  SeafarersConfig,
  SeafarersFrameSize,
  SeafarersScenarioId,
  TerrainType,
  VertexNode,
  WonderState,
} from './types.ts';

export type HexSpec = readonly [TerrainType, number | null, boolean?];
// [terrain, number, isForeignZone?]

export interface HarborCoordSpec {
  row: number;
  col: number;
  dir: 0 | 1 | 2 | 3 | 4 | 5;
  type: HarborType;
}

export interface SeafarersScenarioMeta {
  id: SeafarersScenarioId;
  order: number;
  frameSize3p: SeafarersFrameSize;
  frameSize4p: SeafarersFrameSize;
  frameSize56: SeafarersFrameSize;
  vpToWin: number;
  hasRandomVariant: boolean;
  hasRobber: boolean;
  hasPirate: boolean;
  longestRoadEnabled: boolean;
  largestArmyEnabled: boolean;
  foreignIslandBonusVp: number;
  mandatoryCoastalSetupShips: boolean;
  setupRounds: 2 | 3;
  features: ReadonlyArray<
    'gold' | 'fog' | 'foreign_vp' | 'tribe_gifts' | 'cloth' | 'pirate_fleet' | 'wonders' | 'freeplay'
  >;
}

const HARBOR_TYPES_56_11: readonly HarborType[] = [
  'generic', 'generic', 'generic', 'generic', 'generic',
  'wool', 'wool', 'lumber', 'brick', 'grain', 'ore',
];

const HARBOR_TYPES_56_9: readonly HarborType[] = [
  'generic', 'generic', 'generic', 'generic',
  'lumber', 'brick', 'wool', 'grain', 'ore',
];

const HARBOR_TYPES_56_8: readonly HarborType[] = [
  'generic', 'generic', 'generic',
  'lumber', 'brick', 'wool', 'grain', 'ore',
];

export const SEAFARERS_SCENARIO_ORDER: readonly SeafarersScenarioId[] = [
  'heading_for_new_shores',
  'four_islands',
  'fog_islands',
  'through_the_desert',
  'forgotten_tribe',
  'cloth_for_catan',
  'pirate_islands',
  'wonders_of_catan',
  'new_world',
] as const;

export const SEAFARERS_SCENARIO_META: Record<SeafarersScenarioId, SeafarersScenarioMeta> = {
  heading_for_new_shores: {
    id: 'heading_for_new_shores',
    order: 1,
    frameSize3p: 35,
    frameSize4p: 42,
    frameSize56: 56,
    vpToWin: 14,
    hasRandomVariant: true,
    hasRobber: true,
    hasPirate: true,
    longestRoadEnabled: true,
    largestArmyEnabled: true,
    foreignIslandBonusVp: 2,
    mandatoryCoastalSetupShips: false,
    setupRounds: 2,
    features: ['gold', 'foreign_vp'],
  },
  four_islands: {
    id: 'four_islands',
    order: 2,
    frameSize3p: 35,
    frameSize4p: 35,
    frameSize56: 56,
    vpToWin: 13,
    hasRandomVariant: true,
    hasRobber: true,
    hasPirate: true,
    longestRoadEnabled: true,
    largestArmyEnabled: true,
    foreignIslandBonusVp: 2,
    mandatoryCoastalSetupShips: true,
    setupRounds: 2,
    features: ['foreign_vp'],
  },
  fog_islands: {
    id: 'fog_islands',
    order: 3,
    frameSize3p: 42,
    frameSize4p: 42,
    frameSize56: 56,
    vpToWin: 12,
    hasRandomVariant: true,
    hasRobber: true,
    hasPirate: true,
    longestRoadEnabled: true,
    largestArmyEnabled: true,
    foreignIslandBonusVp: 0,
    mandatoryCoastalSetupShips: true,
    setupRounds: 2,
    features: ['fog', 'gold'],
  },
  through_the_desert: {
    id: 'through_the_desert',
    order: 4,
    frameSize3p: 35,
    frameSize4p: 42,
    frameSize56: 63,
    vpToWin: 14,
    hasRandomVariant: true,
    hasRobber: true,
    hasPirate: true,
    longestRoadEnabled: true,
    largestArmyEnabled: true,
    foreignIslandBonusVp: 2,
    mandatoryCoastalSetupShips: false,
    setupRounds: 2,
    features: ['gold', 'foreign_vp'],
  },
  forgotten_tribe: {
    id: 'forgotten_tribe',
    order: 5,
    frameSize3p: 49,
    frameSize4p: 49,
    frameSize56: 63,
    vpToWin: 13,
    hasRandomVariant: true,
    hasRobber: true,
    hasPirate: true,
    longestRoadEnabled: true,
    largestArmyEnabled: true,
    foreignIslandBonusVp: 0,
    mandatoryCoastalSetupShips: false,
    setupRounds: 2,
    features: ['gold', 'tribe_gifts'],
  },
  cloth_for_catan: {
    id: 'cloth_for_catan',
    order: 6,
    frameSize3p: 42,
    frameSize4p: 42,
    frameSize56: 56,
    vpToWin: 14,
    hasRandomVariant: true,
    hasRobber: true,
    hasPirate: true,
    longestRoadEnabled: false,
    largestArmyEnabled: true,
    foreignIslandBonusVp: 0,
    mandatoryCoastalSetupShips: false,
    setupRounds: 3,
    features: ['gold', 'cloth'],
  },
  pirate_islands: {
    id: 'pirate_islands',
    order: 7,
    frameSize3p: 49,
    frameSize4p: 49,
    frameSize56: 63,
    vpToWin: 10,
    hasRandomVariant: false,
    hasRobber: false,
    hasPirate: true,
    longestRoadEnabled: false,
    largestArmyEnabled: false,
    foreignIslandBonusVp: 0,
    mandatoryCoastalSetupShips: false,
    setupRounds: 2,
    features: ['gold', 'pirate_fleet'],
  },
  wonders_of_catan: {
    id: 'wonders_of_catan',
    order: 8,
    frameSize3p: 49,
    frameSize4p: 49,
    frameSize56: 63,
    vpToWin: 10,
    hasRandomVariant: true,
    hasRobber: true,
    hasPirate: false,
    longestRoadEnabled: true,
    largestArmyEnabled: true,
    foreignIslandBonusVp: 1,
    mandatoryCoastalSetupShips: false,
    setupRounds: 2,
    features: ['gold', 'wonders', 'foreign_vp'],
  },
  new_world: {
    id: 'new_world',
    order: 9,
    frameSize3p: 42,
    frameSize4p: 42,
    frameSize56: 63,
    vpToWin: 12,
    hasRandomVariant: true,
    hasRobber: true,
    hasPirate: true,
    longestRoadEnabled: true,
    largestArmyEnabled: true,
    foreignIslandBonusVp: 1,
    mandatoryCoastalSetupShips: false,
    setupRounds: 2,
    features: ['freeplay', 'foreign_vp'],
  },
};

export function getSeafarersFrameSize(
  scenarioId: SeafarersScenarioId,
  playerCount: number,
): SeafarersFrameSize {
  const meta = SEAFARERS_SCENARIO_META[scenarioId];
  if (playerCount >= 5) return meta.frameSize56;
  return playerCount <= 3 ? meta.frameSize3p : meta.frameSize4p;
}

function getPips(num: number | null): number {
  if (num === null) return 0;
  return 6 - Math.abs(7 - num);
}

// ---------- Helpers for balanced number assignment ----------

function assignNumbersWithConstraints(
  hexIds: number[],
  tokens: number[],
  neighborsByHex: number[][],
  rng: SeededRng,
  options: {
    allowAdjacentRed?: boolean;
    noRedOnHexIds?: Set<number>;
    noNumbersAbove5HexIds?: Set<number>;
    preferLumberWool?: ReadonlyArray<TerrainType>;
  } = {},
): Map<number, number> {
  const allowAdjacentRed = options.allowAdjacentRed ?? false;
  const noRed = options.noRedOnHexIds ?? new Set<number>();
  const lowOnly = options.noNumbersAbove5HexIds ?? new Set<number>();

  const reds = rng.shuffle(tokens.filter((t) => t === 6 || t === 8));
  const nonReds = rng.shuffle(tokens.filter((t) => t !== 6 && t !== 8));

  const assigned = new Map<number, number>();
  const usedRed = new Set<number>();
  const shuffledIds = rng.shuffle(hexIds);

  function canPlaceRed(hid: number): boolean {
    if (noRed.has(hid) || lowOnly.has(hid)) return false;
    if (allowAdjacentRed) return true;
    for (const n of neighborsByHex[hid]) {
      if (usedRed.has(n)) return false;
    }
    return true;
  }

  function backtrackRed(idx: number): boolean {
    if (idx === reds.length) return true;
    for (const hid of shuffledIds) {
      if (assigned.has(hid) || !canPlaceRed(hid)) continue;
      usedRed.add(hid);
      assigned.set(hid, reds[idx]);
      if (backtrackRed(idx + 1)) return true;
      usedRed.delete(hid);
      assigned.delete(hid);
    }
    return false;
  }

  if (reds.length > 0 && !backtrackRed(0)) {
    // Fallback: relax adjacency constraint if geometry is very tight
    for (let i = 0; i < reds.length; i++) {
      const candidate =
        shuffledIds.find((h) => !assigned.has(h) && !noRed.has(h) && !lowOnly.has(h)) ??
        shuffledIds.find((h) => !assigned.has(h))!;
      assigned.set(candidate, reds[i]);
    }
  }

  const remainingHexes = shuffledIds.filter((h) => !assigned.has(h));
  const remainingTokens = [...nonReds];

  // Handle lowOnly constraint (e.g. S5 rightmost tiles must not get 5,6,8,9)
  if (lowOnly.size > 0) {
    const lowHexes = remainingHexes.filter((h) => lowOnly.has(h));
    for (const lh of lowHexes) {
      const tidx = remainingTokens.findIndex((t) => t <= 4 || t >= 10);
      if (tidx >= 0) {
        assigned.set(lh, remainingTokens.splice(tidx, 1)[0]);
      }
    }
  }

  const stillOpen = remainingHexes.filter((h) => !assigned.has(h));
  for (let i = 0; i < stillOpen.length; i++) {
    assigned.set(stillOpen[i], remainingTokens[i] ?? 2);
  }

  return assigned;
}

function computeConnectedIslands(hexes: HexTile[]): void {
  let nextIslandId = 1;
  const visited = new Set<number>();

  for (const h of hexes) {
    if (h.terrain === 'sea' || h.terrain === 'fog' || visited.has(h.id)) {
      if (h.terrain === 'sea' || h.terrain === 'fog') h.islandId = null;
      continue;
    }
    // Preserve pre-assigned distinct islandId split (used in S4 NW coast behind desert)
    if (h.islandId !== undefined && h.islandId !== null && h.islandId < 0) {
      continue;
    }
    const islandId = nextIslandId++;
    const queue = [h.id];
    visited.add(h.id);
    while (queue.length > 0) {
      const cur = queue.shift()!;
      hexes[cur].islandId = islandId;
      for (const nid of hexes[cur].neighborHexIds) {
        const nh = hexes[nid];
        if (
          visited.has(nid) ||
          nh.terrain === 'sea' ||
          nh.terrain === 'fog' ||
          (nh.islandId !== undefined && nh.islandId !== null && nh.islandId < 0)
        ) {
          continue;
        }
        visited.add(nid);
        queue.push(nid);
      }
    }
  }

  // Remap any negative islandId tags (special split zones) to positive IDs
  const negMap = new Map<number, number>();
  for (const h of hexes) {
    if (h.islandId !== undefined && h.islandId !== null && h.islandId < 0) {
      let mapped = negMap.get(h.islandId);
      if (mapped === undefined) {
        mapped = nextIslandId++;
        negMap.set(h.islandId, mapped);
      }
      h.islandId = mapped;
    }
  }
}

function finalizeBoardFromSpecs(
  topo: BoardTopology,
  frameSize: SeafarersFrameSize,
  scenarioId: SeafarersScenarioId,
  specs: HexSpec[],
  harbors: HarborSpec[],
  options: {
    boardMode?: BoardMode;
    robberHexId?: number;
    pirateStartHexId?: number | null;
    pirateFrameAnchor?: [number, number];
    piratePatrolHexIds?: number[];
    pirateSafeHexIds?: number[];
    fogHiddenTerrains?: Map<number, TerrainType>;
    fogNumberDeck?: number[];
    clothReserve?: number;
    wonders?: WonderState[];
    noProductionHexIds?: Set<number>;
    customIslandTags?: Map<number, number>; // negative values prevent merging across desert
  } = {},
): BoardState {
  const desertHexIds: number[] = [];
  const hexes: HexTile[] = topo.hexes.map((h) => {
    const [terrain, num, isForeignZone] = specs[h.id];
    if (terrain === 'desert') {
      desertHexIds.push(h.id);
    }
    const hiddenTerrain = options.fogHiddenTerrains?.get(h.id);
    const customIsland = options.customIslandTags?.get(h.id);
    return {
      ...h,
      vertexIds: [...h.vertexIds] as [number, number, number, number, number, number],
      edgeIds: [...h.edgeIds] as [number, number, number, number, number, number],
      neighborHexIds: [...h.neighborHexIds],
      terrain,
      number: num,
      pips: getPips(num),
      isForeignZone: isForeignZone ?? false,
      ...(hiddenTerrain !== undefined ? { hiddenTerrain } : {}),
      ...(options.noProductionHexIds?.has(h.id) ? { noProduction: true } : {}),
      ...(customIsland !== undefined ? { islandId: customIsland } : {}),
    };
  });

  computeConnectedIslands(hexes);

  const desertHexId =
    options.robberHexId !== undefined
      ? options.robberHexId
      : desertHexIds[0] ?? hexes.find((h) => h.number === 12)?.id ?? 0;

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
    shipPlayerId: null,
    shipBuiltTurn: null,
    isWarship: false,
    edgeKind: computeEdgeKind(e, hexes),
  }));

  return {
    hexes,
    vertices,
    edges,
    harbors,
    desertHexId,
    desertHexIds: desertHexIds.length > 0 ? desertHexIds : [desertHexId],
    boardMode: options.boardMode ?? (frameSize >= 56 ? 'seafarers_5_6' : 'seafarers'),
    frameSize,
    scenarioId,
    pirateStartHexId: options.pirateStartHexId ?? null,
    pirateFrameAnchor: options.pirateFrameAnchor,
    ...(options.piratePatrolHexIds ? { piratePatrolHexIds: options.piratePatrolHexIds } : {}),
    ...(options.pirateSafeHexIds ? { pirateSafeHexIds: options.pirateSafeHexIds } : {}),
    ...(options.fogNumberDeck
      ? {
          fogNumberDeck: options.fogNumberDeck,
          fogNumberDeckCount: options.fogNumberDeck.length,
        }
      : {}),
    ...(options.clothReserve !== undefined ? { clothReserve: options.clothReserve } : {}),
    ...(options.wonders ? { wonders: options.wonders } : {}),
  };
}

function buildHarborsFromCoords(
  topo: BoardTopology,
  frameSize: SeafarersFrameSize,
  coords: readonly HarborCoordSpec[],
  shuffleTypes: boolean,
  rng: SeededRng,
): HarborSpec[] {
  const types = shuffleTypes
    ? rng.shuffle(coords.map((c) => c.type))
    : coords.map((c) => c.type);
  return coords.map((c, id) => {
    const landHexId = getHexIndexByRowCol(frameSize, c.row, c.col);
    return createHarborOnLandEdge(topo, landHexId, c.dir, id, types[id]);
  });
}

function findHexIdByNumber(specs: HexSpec[], target: number): number {
  const idx = specs.findIndex((s) => s[1] === target);
  return idx >= 0 ? idx : 0;
}

function markSetupOnlyOnIslands(vertices: VertexNode[], hexes: HexTile[], allowedIslandIds: Set<number>): void {
  for (const v of vertices) {
    const touchesAllowed = v.hexIds.some((hid) => {
      const h = hexes[hid];
      return h.islandId !== null && h.islandId !== undefined && allowedIslandIds.has(h.islandId);
    });
    v.setupAllowed = touchesAllowed;
  }
}

function getFrameAnchorRight(frameSize: SeafarersFrameSize): [number, number] {
  const xBase =
    frameSize === 35
      ? 6.25
      : frameSize === 42
        ? 7.12
        : frameSize === 49
          ? 7.98
          : frameSize === 56
            ? 8.85
            : 9.72;
  return [xBase, 0];
}

// =========================================================================
// SCENARIO 1: Heading for New Shores (Незвідані береги)
// =========================================================================

const S1_3P_SPECS: HexSpec[] = [
  // Row 0 (4)
  ['brick', 12, true], ['gold', 5, true], ['sea', null, true], ['sea', null, true],
  // Row 1 (5)
  ['sea', null], ['sea', null], ['sea', null], ['wool', 4, true], ['ore', 9, true],
  // Row 2 (6)
  ['sea', null], ['grain', 4], ['wool', 6], ['sea', null], ['grain', 3, true], ['sea', null, true],
  // Row 3 (5)
  ['wool', 2], ['ore', 5], ['lumber', 10], ['sea', null], ['gold', 4, true],
  // Row 4 (6)
  ['brick', 8], ['wool', 10], ['wool', 9], ['lumber', 8], ['sea', null], ['sea', null, true],
  // Row 5 (5)
  ['grain', 11], ['ore', 3], ['brick', 11], ['sea', null], ['ore', 8, true],
  // Row 6 (4)
  ['grain', 6], ['lumber', 5], ['sea', null], ['brick', 10, true],
];

const S1_3P_HARBORS: HarborCoordSpec[] = [
  { row: 2, col: 1, dir: 2, type: 'brick' },
  { row: 2, col: 2, dir: 5, type: 'generic' },
  { row: 4, col: 0, dir: 3, type: 'generic' },
  { row: 4, col: 3, dir: 4, type: 'wool' },
  { row: 5, col: 0, dir: 2, type: 'grain' },
  { row: 6, col: 0, dir: 1, type: 'ore' },
  { row: 6, col: 1, dir: 0, type: 'lumber' },
  { row: 5, col: 2, dir: 5, type: 'generic' },
];

const S1_4P_SPECS: HexSpec[] = [
  // Row 0 (5)
  ['ore', 8, true], ['wool', 11, true], ['sea', null, true], ['gold', 4, true], ['sea', null, true],
  // Row 1 (6)
  ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['brick', 5, true], ['ore', 2, true],
  // Row 2 (7)
  ['sea', null], ['wool', 5], ['lumber', 6], ['ore', 4], ['sea', null], ['lumber', 9, true], ['sea', null, true],
  // Row 3 (6)
  ['grain', 12], ['brick', 11], ['grain', 3], ['wool', 9], ['sea', null], ['gold', 10, true],
  // Row 4 (7)
  ['brick', 6], ['lumber', 10], ['desert', null], ['grain', 11], ['lumber', 5], ['sea', null], ['sea', null, true],
  // Row 5 (6)
  ['ore', 3], ['wool', 4], ['brick', 9], ['wool', 8], ['sea', null], ['brick', 3, true],
  // Row 6 (5)
  ['grain', 8], ['lumber', 2], ['ore', 10], ['sea', null], ['grain', 6, true],
];

const S1_4P_HARBORS: HarborCoordSpec[] = [
  { row: 2, col: 1, dir: 2, type: 'generic' },
  { row: 2, col: 3, dir: 3, type: 'lumber' },
  { row: 3, col: 3, dir: 4, type: 'generic' },
  { row: 4, col: 0, dir: 3, type: 'grain' },
  { row: 4, col: 4, dir: 5, type: 'wool' },
  { row: 5, col: 0, dir: 2, type: 'generic' },
  { row: 5, col: 3, dir: 0, type: 'brick' },
  { row: 6, col: 0, dir: 1, type: 'ore' },
  { row: 6, col: 1, dir: 1, type: 'generic' },
];

const S1_56_SPECS: HexSpec[] = [
  // Row 0 (7)
  ['gold', 9, true], ['sea', null], ['brick', 10], ['wool', 6], ['desert', null], ['sea', null], ['ore', 6, true],
  // Row 1 (8)
  ['ore', 11, true], ['sea', null], ['brick', 6], ['grain', 2], ['ore', 9], ['brick', 11], ['sea', null], ['sea', null, true],
  // Row 2 (9)
  ['wool', 8, true], ['sea', null], ['lumber', 3], ['ore', 11], ['lumber', 5], ['grain', 10], ['wool', 4], ['sea', null], ['brick', 12, true],
  // Row 3 (8)
  ['sea', null], ['desert', null], ['wool', 5], ['grain', 4], ['ore', 6], ['wool', 3], ['grain', 8], ['sea', null],
  // Row 4 (9)
  ['brick', 4, true], ['sea', null], ['lumber', 12], ['ore', 10], ['wool', 2], ['brick', 4], ['lumber', 11], ['sea', null], ['grain', 3, true],
  // Row 5 (8)
  ['lumber', 2, true], ['sea', null], ['lumber', 8], ['grain', 3], ['lumber', 9], ['grain', 5], ['sea', null], ['sea', null, true],
  // Row 6 (7)
  ['gold', 5, true], ['sea', null], ['brick', 9], ['wool', 12], ['ore', 8], ['sea', null], ['gold', 10, true],
];

const S1_56_HARBORS: HarborCoordSpec[] = [
  { row: 0, col: 3, dir: 4, type: HARBOR_TYPES_56_11[0] },
  { row: 1, col: 5, dir: 4, type: HARBOR_TYPES_56_11[1] },
  { row: 2, col: 6, dir: 5, type: HARBOR_TYPES_56_11[2] },
  { row: 3, col: 6, dir: 0, type: HARBOR_TYPES_56_11[3] },
  { row: 5, col: 5, dir: 5, type: HARBOR_TYPES_56_11[4] },
  { row: 6, col: 4, dir: 0, type: HARBOR_TYPES_56_11[5] },
  { row: 6, col: 3, dir: 1, type: HARBOR_TYPES_56_11[6] },
  { row: 5, col: 2, dir: 1, type: HARBOR_TYPES_56_11[7] },
  { row: 3, col: 1, dir: 1, type: HARBOR_TYPES_56_11[8] },
  { row: 2, col: 2, dir: 2, type: HARBOR_TYPES_56_11[9] },
  { row: 1, col: 2, dir: 3, type: HARBOR_TYPES_56_11[10] },
];

function generateS1(config: SeafarersConfig, playerCount: number, rng: SeededRng): BoardState {
  const is56 = playerCount >= 5;
  const is3p = playerCount <= 3;
  const frameSize: SeafarersFrameSize = is56 ? 56 : is3p ? 35 : 42;
  const topo = buildSeafarersGeometry(frameSize);
  const baseSpecs = (is56 ? S1_56_SPECS : is3p ? S1_3P_SPECS : S1_4P_SPECS).map(
    (s) => [...s] as [TerrainType, number | null, boolean?],
  );
  const baseHarbors = is56 ? S1_56_HARBORS : is3p ? S1_3P_HARBORS : S1_4P_HARBORS;

  if (config.mapVariant === 'random') {
    const mainIds: number[] = [];
    const foreignIds: number[] = [];
    for (let i = 0; i < baseSpecs.length; i++) {
      if (baseSpecs[i][2]) {
        foreignIds.push(i);
      } else if (baseSpecs[i][0] !== 'sea') {
        mainIds.push(i);
      }
    }
    const mainTerrains = rng.shuffle(mainIds.map((i) => baseSpecs[i][0]));
    const mainNumbers = mainIds.map((i) => baseSpecs[i][1]).filter((n): n is number => n !== null);
    for (let i = 0; i < mainIds.length; i++) {
      baseSpecs[mainIds[i]][0] = mainTerrains[i];
      baseSpecs[mainIds[i]][1] = null;
    }
    const mainProdIds = mainIds.filter((i) => baseSpecs[i][0] !== 'desert');
    const numMap = assignNumbersWithConstraints(
      mainProdIds,
      mainNumbers,
      topo.hexes.map((h) => h.neighborHexIds),
      rng,
    );
    for (const [hid, num] of numMap.entries()) {
      baseSpecs[hid][1] = num;
    }

    const foreignTerrains = rng.shuffle(foreignIds.map((i) => baseSpecs[i][0]));
    const foreignNumbers = foreignIds.map((i) => baseSpecs[i][1]).filter((n): n is number => n !== null);
    for (let i = 0; i < foreignIds.length; i++) {
      baseSpecs[foreignIds[i]][0] = foreignTerrains[i];
      baseSpecs[foreignIds[i]][1] = null;
    }
    const foreignProdIds = foreignIds.filter((i) => baseSpecs[i][0] !== 'sea' && baseSpecs[i][0] !== 'desert');
    const fNumMap = assignNumbersWithConstraints(
      foreignProdIds,
      foreignNumbers,
      topo.hexes.map((h) => h.neighborHexIds),
      rng,
      { allowAdjacentRed: is3p },
    );
    for (const [hid, num] of fNumMap.entries()) {
      baseSpecs[hid][1] = num;
    }
  }

  const harbors = buildHarborsFromCoords(
    topo,
    frameSize,
    baseHarbors,
    is56 || config.mapVariant === 'random',
    rng,
  );
  const robberHexId = is3p
    ? findHexIdByNumber(baseSpecs, 12)
    : Math.max(0, baseSpecs.findIndex((s) => s[0] === 'desert'));

  const pirateStartHexId = is56 ? getHexIndexByRowCol(56, 3, 7) : null;
  const board = finalizeBoardFromSpecs(topo, frameSize, 'heading_for_new_shores', baseSpecs, harbors, {
    robberHexId,
    pirateStartHexId,
    pirateFrameAnchor: getFrameAnchorRight(frameSize),
  });

  // Main island is the largest connected non-foreign land mass
  const mainLandHex = board.hexes.find((h) => h.terrain !== 'sea' && !h.isForeignZone)!;
  markSetupOnlyOnIslands(board.vertices, board.hexes, new Set([mainLandHex.islandId!]));
  return board;
}

// =========================================================================
// SCENARIO 2: The Four Islands (Чотири острови)
// =========================================================================

const S2_3P_SPECS: HexSpec[] = [
  // Row 0 (4)
  ['sea', null], ['sea', null], ['grain', 4], ['wool', 3],
  // Row 1 (5)
  ['ore', 4], ['lumber', 9], ['sea', null], ['grain', 9], ['brick', 5],
  // Row 2 (6)
  ['wool', 6], ['ore', 10], ['sea', null], ['lumber', 8], ['brick', 11], ['sea', null],
  // Row 3 (5)
  ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null],
  // Row 4 (6)
  ['grain', 11], ['ore', 8], ['lumber', 3], ['sea', null], ['brick', 10], ['brick', 6],
  // Row 5 (5)
  ['lumber', 5], ['wool', 9], ['sea', null], ['ore', 2], ['grain', 5],
  // Row 6 (4)
  ['wool', 12], ['sea', null], ['sea', null], ['sea', null],
];

const S2_3P_HARBORS: HarborCoordSpec[] = [
  { row: 0, col: 3, dir: 5, type: 'generic' },
  { row: 2, col: 0, dir: 3, type: 'generic' },
  { row: 2, col: 1, dir: 5, type: 'wool' },
  { row: 2, col: 4, dir: 0, type: 'brick' },
  { row: 4, col: 0, dir: 3, type: 'ore' },
  { row: 4, col: 4, dir: 2, type: 'generic' },
  { row: 5, col: 0, dir: 2, type: 'generic' },
  { row: 5, col: 4, dir: 5, type: 'lumber' },
  { row: 6, col: 0, dir: 0, type: 'grain' },
];

const S2_4P_SPECS: HexSpec[] = [
  // Row 0 (4)
  ['wool', 8], ['sea', null], ['lumber', 9], ['lumber', 11],
  // Row 1 (5)
  ['brick', 10], ['sea', null], ['ore', 3], ['grain', 12], ['wool', 5],
  // Row 2 (6)
  ['grain', 5], ['lumber', 3], ['sea', null], ['brick', 5], ['ore', 10], ['sea', null],
  // Row 3 (5)
  ['sea', null], ['sea', null], ['lumber', 6], ['sea', null], ['sea', null],
  // Row 4 (6)
  ['brick', 4], ['wool', 9], ['sea', null], ['sea', null], ['lumber', 9], ['wool', 11],
  // Row 5 (5)
  ['grain', 6], ['ore', 4], ['brick', 2], ['sea', null], ['ore', 8],
  // Row 6 (4)
  ['wool', 10], ['grain', 11], ['sea', null], ['grain', 4],
];

const S2_4P_HARBORS: HarborCoordSpec[] = [
  { row: 1, col: 0, dir: 2, type: 'lumber' },
  { row: 1, col: 4, dir: 0, type: 'ore' },
  { row: 2, col: 0, dir: 0, type: 'generic' },
  { row: 3, col: 2, dir: 2, type: 'generic' },
  { row: 4, col: 1, dir: 4, type: 'generic' },
  { row: 4, col: 4, dir: 3, type: 'wool' },
  { row: 5, col: 0, dir: 2, type: 'brick' },
  { row: 5, col: 4, dir: 0, type: 'generic' },
  { row: 6, col: 0, dir: 2, type: 'grain' },
];

// Six Islands (5–6 player official variant of Four Islands)
const S2_56_SPECS: HexSpec[] = [
  // Row 0 (7)
  ['wool', 12], ['ore', 4], ['sea', null], ['lumber', 6], ['sea', null], ['ore', 9], ['wool', 6],
  // Row 1 (8)
  ['lumber', 8], ['ore', 10], ['sea', null], ['ore', 11], ['brick', 10], ['sea', null], ['grain', 3], ['brick', 10],
  // Row 2 (9)
  ['brick', 11], ['grain', 9], ['sea', null], ['wool', 3], ['lumber', 4], ['sea', null], ['sea', null], ['lumber', 4], ['sea', null],
  // Row 3 (8)
  ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null],
  // Row 4 (9)
  ['sea', null], ['brick', 4], ['sea', null], ['sea', null], ['wool', 8], ['lumber', 10], ['sea', null], ['lumber', 5], ['grain', 6],
  // Row 5 (8)
  ['lumber', 9], ['grain', 12], ['sea', null], ['grain', 5], ['ore', 3], ['sea', null], ['brick', 8], ['wool', 9],
  // Row 6 (7)
  ['wool', 5], ['ore', 6], ['sea', null], ['wool', 2], ['sea', null], ['brick', 5], ['grain', 2],
];

const S2_56_HARBORS: HarborCoordSpec[] = [
  { row: 0, col: 1, dir: 3, type: HARBOR_TYPES_56_11[0] },
  { row: 1, col: 1, dir: 0, type: HARBOR_TYPES_56_11[1] },
  { row: 2, col: 1, dir: 1, type: HARBOR_TYPES_56_11[2] },
  { row: 0, col: 3, dir: 4, type: HARBOR_TYPES_56_11[3] },
  { row: 0, col: 6, dir: 4, type: HARBOR_TYPES_56_11[4] },
  { row: 1, col: 6, dir: 1, type: HARBOR_TYPES_56_11[5] },
  { row: 5, col: 0, dir: 2, type: HARBOR_TYPES_56_11[6] },
  { row: 6, col: 1, dir: 4, type: HARBOR_TYPES_56_11[7] },
  { row: 5, col: 3, dir: 1, type: HARBOR_TYPES_56_11[8] },
  { row: 6, col: 5, dir: 1, type: HARBOR_TYPES_56_11[9] },
  { row: 5, col: 7, dir: 5, type: HARBOR_TYPES_56_11[10] },
];

function generateS2(config: SeafarersConfig, playerCount: number, rng: SeededRng): BoardState {
  const is56 = playerCount >= 5;
  const is3p = playerCount <= 3;
  const frameSize: SeafarersFrameSize = is56 ? 56 : 35;
  const topo = buildSeafarersGeometry(frameSize);
  const baseSpecs = (is56 ? S2_56_SPECS : is3p ? S2_3P_SPECS : S2_4P_SPECS).map(
    (s) => [...s] as [TerrainType, number | null, boolean?],
  );
  const baseHarbors = is56 ? S2_56_HARBORS : is3p ? S2_3P_HARBORS : S2_4P_HARBORS;

  if (config.mapVariant === 'random') {
    const landIds = baseSpecs.map((s, i) => (s[0] !== 'sea' ? i : -1)).filter((i) => i >= 0);
    const terrains = rng.shuffle(landIds.map((i) => baseSpecs[i][0]));
    const numbers = landIds.map((i) => baseSpecs[i][1]).filter((n): n is number => n !== null);
    for (let i = 0; i < landIds.length; i++) {
      baseSpecs[landIds[i]][0] = terrains[i];
    }
    const numMap = assignNumbersWithConstraints(
      landIds,
      numbers,
      topo.hexes.map((h) => h.neighborHexIds),
      rng,
    );
    for (const [hid, num] of numMap.entries()) {
      baseSpecs[hid][1] = num;
    }
  }

  const harbors = buildHarborsFromCoords(
    topo,
    frameSize,
    baseHarbors,
    is56 || config.mapVariant === 'random',
    rng,
  );
  const robberHexId = findHexIdByNumber(baseSpecs, 12);
  const pirateStartHexId = is56 ? getHexIndexByRowCol(56, 3, 0) : null;

  return finalizeBoardFromSpecs(topo, frameSize, 'four_islands', baseSpecs, harbors, {
    robberHexId,
    pirateStartHexId,
    pirateFrameAnchor: getFrameAnchorRight(frameSize),
  });
}

// =========================================================================
// SCENARIO 3: The Fog Islands / Oceania (Океанія)
// =========================================================================

const S3_3P_SPECS: HexSpec[] = [
  // Row 0 (5)
  ['fog', null], ['fog', null], ['sea', null], ['brick', 6], ['lumber', 11],
  // Row 1 (6)
  ['fog', null], ['fog', null], ['fog', null], ['sea', null], ['lumber', 5], ['grain', 3],
  // Row 2 (7)
  ['sea', null], ['sea', null], ['sea', null], ['fog', null], ['sea', null], ['wool', 8], ['wool', 9],
  // Row 3 (6)
  ['lumber', 6], ['wool', 5], ['sea', null], ['fog', null], ['sea', null], ['ore', 4],
  // Row 4 (7)
  ['sea', null], ['brick', 11], ['lumber', 9], ['sea', null], ['fog', null], ['sea', null], ['sea', null],
  // Row 5 (6)
  ['sea', null], ['ore', 8], ['grain', 10], ['sea', null], ['fog', null], ['fog', null],
  // Row 6 (5)
  ['sea', null], ['wool', 12], ['sea', null], ['fog', null], ['fog', null],
];

const S3_3P_HARBORS: HarborCoordSpec[] = [
  { row: 0, col: 3, dir: 3, type: 'generic' },
  { row: 0, col: 4, dir: 5, type: 'wool' },
  { row: 2, col: 6, dir: 5, type: 'lumber' },
  { row: 3, col: 5, dir: 0, type: 'generic' },
  { row: 3, col: 0, dir: 2, type: 'grain' },
  { row: 4, col: 1, dir: 2, type: 'ore' },
  { row: 5, col: 2, dir: 0, type: 'brick' },
  { row: 6, col: 1, dir: 2, type: 'generic' },
];

const S3_4P_SPECS: HexSpec[] = [
  // Row 0 (5)
  ['fog', null], ['sea', null], ['brick', 4], ['grain', 10], ['ore', 3],
  // Row 1 (6)
  ['fog', null], ['fog', null], ['sea', null], ['wool', 9], ['lumber', 6], ['brick', 12],
  // Row 2 (7)
  ['sea', null], ['sea', null], ['fog', null], ['sea', null], ['sea', null], ['wool', 10], ['ore', 8],
  // Row 3 (6)
  ['ore', 3], ['sea', null], ['fog', null], ['fog', null], ['sea', null], ['grain', 11],
  // Row 4 (7)
  ['grain', 6], ['lumber', 4], ['sea', null], ['fog', null], ['fog', null], ['sea', null], ['lumber', 5],
  // Row 5 (6)
  ['brick', 9], ['wool', 8], ['sea', null], ['fog', null], ['fog', null], ['sea', null],
  // Row 6 (5)
  ['wool', 2], ['lumber', 5], ['sea', null], ['fog', null], ['fog', null],
];

const S3_4P_HARBORS: HarborCoordSpec[] = [
  { row: 0, col: 2, dir: 3, type: 'wool' },
  { row: 0, col: 4, dir: 4, type: 'lumber' },
  { row: 1, col: 5, dir: 5, type: 'brick' },
  { row: 2, col: 6, dir: 0, type: 'generic' },
  { row: 4, col: 6, dir: 0, type: 'generic' },
  { row: 3, col: 0, dir: 2, type: 'ore' },
  { row: 4, col: 0, dir: 2, type: 'generic' },
  { row: 5, col: 0, dir: 1, type: 'grain' },
  { row: 6, col: 0, dir: 1, type: 'generic' },
];

const S3_56_SPECS: HexSpec[] = [
  // Row 0 (7)
  ['lumber', 10], ['sea', null], ['fog', null], ['fog', null], ['sea', null], ['lumber', 9], ['grain', 2],
  // Row 1 (8)
  ['wool', 6], ['sea', null], ['fog', null], ['fog', null], ['fog', null], ['sea', null], ['grain', 5], ['ore', 12],
  // Row 2 (9)
  ['grain', 12], ['brick', 4], ['sea', null], ['fog', null], ['fog', null], ['fog', null], ['sea', null], ['wool', 4], ['brick', 8],
  // Row 3 (8)
  ['ore', 11], ['wool', 5], ['sea', null], ['fog', null], ['fog', null], ['sea', null], ['lumber', 6], ['wool', 3],
  // Row 4 (9)
  ['grain', 6], ['lumber', 3], ['sea', null], ['fog', null], ['fog', null], ['fog', null], ['sea', null], ['ore', 9], ['grain', 4],
  // Row 5 (8)
  ['brick', 9], ['wool', 8], ['sea', null], ['fog', null], ['fog', null], ['fog', null], ['sea', null], ['brick', 10],
  // Row 6 (7)
  ['brick', 11], ['ore', 10], ['sea', null], ['fog', null], ['fog', null], ['sea', null], ['lumber', 8],
];

const S3_56_HARBORS: HarborCoordSpec[] = [
  { row: 1, col: 0, dir: 3, type: 'generic' },
  { row: 2, col: 1, dir: 5, type: 'wool' },
  { row: 3, col: 0, dir: 2, type: 'ore' },
  { row: 5, col: 0, dir: 2, type: 'generic' },
  { row: 6, col: 1, dir: 4, type: 'generic' },
  { row: 0, col: 5, dir: 3, type: 'lumber' },
  { row: 1, col: 6, dir: 1, type: 'wool' },
  { row: 2, col: 8, dir: 4, type: 'generic' },
  { row: 4, col: 8, dir: 4, type: 'brick' },
  { row: 4, col: 8, dir: 0, type: 'grain' },
  { row: 5, col: 7, dir: 2, type: 'generic' },
];

function generateS3(config: SeafarersConfig, playerCount: number, rng: SeededRng): BoardState {
  const is56 = playerCount >= 5;
  const is3p = playerCount <= 3;
  const frameSize: SeafarersFrameSize = is56 ? 56 : 42;
  const topo = buildSeafarersGeometry(frameSize);
  const baseSpecs = (is56 ? S3_56_SPECS : is3p ? S3_3P_SPECS : S3_4P_SPECS).map(
    (s) => [...s] as [TerrainType, number | null, boolean?],
  );
  const baseHarbors = is56 ? S3_56_HARBORS : is3p ? S3_3P_HARBORS : S3_4P_HARBORS;

  const fogPool: TerrainType[] = is56
    ? [
        'sea', 'sea', 'sea',
        'desert',
        'gold', 'gold', 'gold',
        'brick', 'brick',
        'lumber', 'lumber',
        'wool', 'wool',
        'grain', 'grain',
        'ore', 'ore', 'ore',
      ]
    : ['sea', 'sea', 'gold', 'gold', 'brick', 'brick', 'lumber', 'wool', 'grain', 'grain', 'ore', 'ore'];
  const fogNumbers: number[] = is56
    ? [2, 2, 3, 3, 4, 5, 5, 6, 8, 9, 10, 11, 11, 12]
    : is3p
      ? [3, 3, 4, 5, 6, 8, 9, 10, 11, 12]
      : [3, 4, 5, 6, 8, 9, 10, 11, 11, 12];

  // Ensure fog count matches pool (trim or pad with sea if needed)
  const fogIds = baseSpecs.map((s, i) => (s[0] === 'fog' ? i : -1)).filter((i) => i >= 0);
  const shuffledFogPool = rng.shuffle(fogPool);
  const fogHiddenTerrains = new Map<number, TerrainType>();
  for (let i = 0; i < fogIds.length; i++) {
    fogHiddenTerrains.set(fogIds[i], shuffledFogPool[i] ?? 'sea');
  }
  const fogNumberDeck = rng.shuffle(fogNumbers);

  if (config.mapVariant === 'random') {
    const landIds = baseSpecs
      .map((s, i) => (s[0] !== 'sea' && s[0] !== 'fog' ? i : -1))
      .filter((i) => i >= 0);
    const terrains = rng.shuffle(landIds.map((i) => baseSpecs[i][0]));
    const numbers = landIds.map((i) => baseSpecs[i][1]).filter((n): n is number => n !== null);
    for (let i = 0; i < landIds.length; i++) {
      baseSpecs[landIds[i]][0] = terrains[i];
    }
    // Official S3 random rule: adjacent red tokens are allowed as an exception
    const numMap = assignNumbersWithConstraints(
      landIds,
      numbers,
      topo.hexes.map((h) => h.neighborHexIds),
      rng,
      { allowAdjacentRed: true },
    );
    for (const [hid, num] of numMap.entries()) {
      baseSpecs[hid][1] = num;
    }
  }

  const harbors = buildHarborsFromCoords(topo, frameSize, baseHarbors, config.mapVariant === 'random', rng);
  const robberHexId =
    is56 && config.mapVariant !== 'random'
      ? getHexIndexByRowCol(56, 2, 0)
      : findHexIdByNumber(baseSpecs, 12);

  return finalizeBoardFromSpecs(topo, frameSize, 'fog_islands', baseSpecs, harbors, {
    robberHexId,
    pirateStartHexId: null,
    pirateFrameAnchor: is56 ? [0, 6.2] : getFrameAnchorRight(frameSize),
    fogHiddenTerrains,
    fogNumberDeck,
  });
}

// =========================================================================
// SCENARIO 4: Through the Desert (Крізь пустелю)
// =========================================================================

const S4_3P_SPECS: HexSpec[] = [
  // Row 0 (4)
  ['gold', 4, true], ['desert', null], ['sea', null], ['ore', 8, true],
  // Row 1 (5)
  ['lumber', 3, true], ['desert', null], ['lumber', 4], ['sea', null], ['wool', 12, true],
  // Row 2 (6)
  ['grain', 6, true], ['desert', null], ['brick', 5], ['wool', 6], ['sea', null], ['sea', null, true],
  // Row 3 (5)
  ['sea', null], ['ore', 3], ['lumber', 10], ['sea', null], ['gold', 5, true],
  // Row 4 (6)
  ['lumber', 11], ['brick', 6], ['grain', 2], ['brick', 9], ['sea', null], ['sea', null, true],
  // Row 5 (5)
  ['ore', 10], ['grain', 9], ['lumber', 8], ['sea', null], ['grain', 9, true],
  // Row 6 (4)
  ['wool', 8], ['wool', 4], ['sea', null], ['ore', 5, true],
];

const S4_3P_HARBORS: HarborCoordSpec[] = [
  { row: 0, col: 1, dir: 5, type: 'ore' },
  { row: 3, col: 1, dir: 2, type: 'brick' },
  { row: 3, col: 2, dir: 5, type: 'generic' },
  { row: 4, col: 0, dir: 3, type: 'generic' },
  { row: 4, col: 3, dir: 5, type: 'wool' },
  { row: 5, col: 0, dir: 2, type: 'lumber' },
  { row: 6, col: 0, dir: 1, type: 'generic' },
  { row: 6, col: 1, dir: 0, type: 'grain' },
];

const S4_4P_SPECS: HexSpec[] = [
  // Row 0 (5)
  ['gold', 10, true], ['desert', null], ['lumber', 5], ['sea', null], ['ore', 9, true],
  // Row 1 (6)
  ['ore', 11, true], ['desert', null], ['brick', 3], ['wool', 6], ['sea', null], ['grain', 4, true],
  // Row 2 (7)
  ['grain', 8, true], ['desert', null], ['ore', 8], ['grain', 10], ['lumber', 4], ['sea', null], ['brick', 2, true],
  // Row 3 (6)
  ['sea', null], ['lumber', 10], ['brick', 11], ['wool', 9], ['sea', null], ['sea', null, true],
  // Row 4 (7)
  ['brick', 12], ['brick', 6], ['grain', 5], ['lumber', 8], ['sea', null], ['gold', 5, true], ['wool', 8, true],
  // Row 5 (6)
  ['wool', 3], ['wool', 11], ['ore', 4], ['sea', null], ['sea', null, true], ['sea', null, true],
  // Row 6 (5)
  ['sea', null], ['lumber', 9], ['sea', null], ['ore', 6, true], ['grain', 12, true],
];

const S4_4P_HARBORS: HarborCoordSpec[] = [
  { row: 0, col: 2, dir: 5, type: 'generic' },
  { row: 2, col: 4, dir: 5, type: 'brick' },
  { row: 3, col: 1, dir: 2, type: 'generic' },
  { row: 3, col: 3, dir: 5, type: 'wool' },
  { row: 4, col: 0, dir: 2, type: 'generic' },
  { row: 4, col: 3, dir: 0, type: 'ore' },
  { row: 5, col: 0, dir: 2, type: 'lumber' },
  { row: 5, col: 1, dir: 1, type: 'grain' },
  { row: 6, col: 1, dir: 0, type: 'generic' },
];

const S4_56_SPECS: HexSpec[] = [
  // Row 0 (8)
  ['gold', 4, true], ['ore', 6, true], ['brick', 11, true], ['sea', null, true], ['lumber', 12, true], ['grain', 5, true], ['ore', 3, true], ['brick', 6, true],
  // Row 1 (9)
  ['lumber', 5, true], ['wool', 2, true], ['desert', null], ['desert', null], ['desert', null], ['desert', null], ['desert', null], ['sea', null], ['sea', null, true],
  // Row 2 (10)
  ['sea', null], ['sea', null], ['sea', null], ['grain', 2], ['lumber', 8], ['wool', 9], ['lumber', 10], ['sea', null], ['sea', null], ['gold', 10, true],
  // Row 3 (9)
  ['ore', 4], ['lumber', 5], ['grain', 10], ['brick', 5], ['wool', 10], ['lumber', 4], ['brick', 8], ['sea', null], ['sea', null],
  // Row 4 (10)
  ['wool', 12], ['grain', 3], ['brick', 12], ['ore', 6], ['brick', 11], ['ore', 3], ['grain', 9], ['sea', null], ['sea', null], ['ore', 8, true],
  // Row 5 (9)
  ['brick', 9], ['ore', 11], ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['wool', 11, true], ['lumber', 3, true],
  // Row 6 (8)
  ['wool', 6], ['sea', null], ['wool', 8, true], ['grain', 2, true], ['sea', null, true], ['gold', 4, true], ['sea', null, true], ['grain', 9, true],
];

const S4_56_HARBORS: HarborCoordSpec[] = [
  { row: 3, col: 0, dir: 3, type: HARBOR_TYPES_56_11[0] },
  { row: 3, col: 2, dir: 3, type: HARBOR_TYPES_56_11[1] },
  { row: 2, col: 6, dir: 5, type: HARBOR_TYPES_56_11[2] },
  { row: 3, col: 6, dir: 0, type: HARBOR_TYPES_56_11[3] },
  { row: 4, col: 6, dir: 1, type: HARBOR_TYPES_56_11[4] },
  { row: 4, col: 4, dir: 1, type: HARBOR_TYPES_56_11[5] },
  { row: 4, col: 3, dir: 1, type: HARBOR_TYPES_56_11[6] },
  { row: 4, col: 2, dir: 0, type: HARBOR_TYPES_56_11[7] },
  { row: 5, col: 1, dir: 0, type: HARBOR_TYPES_56_11[8] },
  { row: 6, col: 0, dir: 1, type: HARBOR_TYPES_56_11[9] },
  { row: 4, col: 0, dir: 3, type: HARBOR_TYPES_56_11[10] },
];

function generateS4(config: SeafarersConfig, playerCount: number, rng: SeededRng): BoardState {
  const is56 = playerCount >= 5;
  const is3p = playerCount <= 3;
  const frameSize: SeafarersFrameSize = is56 ? 63 : is3p ? 35 : 42;
  const topo = buildSeafarersGeometry(frameSize);
  const baseSpecs = (is56 ? S4_56_SPECS : is3p ? S4_3P_SPECS : S4_4P_SPECS).map(
    (s) => [...s] as [TerrainType, number | null, boolean?],
  );
  const baseHarbors = is56 ? S4_56_HARBORS : is3p ? S4_3P_HARBORS : S4_4P_HARBORS;

  const customIslandTags = new Map<number, number>();

  if (is56) {
    const northWestIds = [
      getHexIndexByRowCol(63, 0, 0),
      getHexIndexByRowCol(63, 0, 1),
      getHexIndexByRowCol(63, 0, 2),
      getHexIndexByRowCol(63, 1, 0),
      getHexIndexByRowCol(63, 1, 1),
    ];
    const northEastIds = [
      getHexIndexByRowCol(63, 0, 4),
      getHexIndexByRowCol(63, 0, 5),
      getHexIndexByRowCol(63, 0, 6),
      getHexIndexByRowCol(63, 0, 7),
    ];
    const northAllIds = [...northWestIds, getHexIndexByRowCol(63, 0, 3), ...northEastIds];

    if (config.mapVariant === 'random') {
      const mainIds: number[] = [];
      const foreignIds: number[] = [];
      for (let i = 0; i < baseSpecs.length; i++) {
        if (baseSpecs[i][0] === 'desert') continue;
        if (baseSpecs[i][2]) {
          foreignIds.push(i);
        } else if (baseSpecs[i][0] !== 'sea') {
          mainIds.push(i);
        }
      }
      const mainTerrains = rng.shuffle(mainIds.map((i) => baseSpecs[i][0]));
      const mainNumbers = mainIds.map((i) => baseSpecs[i][1]).filter((n): n is number => n !== null);
      for (let i = 0; i < mainIds.length; i++) {
        baseSpecs[mainIds[i]][0] = mainTerrains[i];
        baseSpecs[mainIds[i]][1] = null;
      }

      // PDF p. 13: shuffle all red-bordered islet tiles including the 4 seas
      const foreignTerrains = rng.shuffle(foreignIds.map((i) => baseSpecs[i][0]));
      const foreignNumbers = foreignIds.map((i) => baseSpecs[i][1]).filter((n): n is number => n !== null);
      for (let i = 0; i < foreignIds.length; i++) {
        baseSpecs[foreignIds[i]][0] = foreignTerrains[i];
        baseSpecs[foreignIds[i]][1] = null;
      }

      const mainNumMap = assignNumbersWithConstraints(
        mainIds,
        mainNumbers,
        topo.hexes.map((h) => h.neighborHexIds),
        rng,
      );
      for (const [hid, num] of mainNumMap.entries()) {
        baseSpecs[hid][1] = num;
      }

      const foreignProdIds = foreignIds.filter(
        (id) => baseSpecs[id][0] !== 'sea' && baseSpecs[id][0] !== 'desert',
      );
      const noRed = new Set(foreignProdIds.filter((id) => baseSpecs[id][0] === 'gold'));
      const fNumMap = assignNumbersWithConstraints(
        foreignProdIds,
        foreignNumbers,
        topo.hexes.map((h) => h.neighborHexIds),
        rng,
        { noRedOnHexIds: noRed },
      );
      for (const [hid, num] of fNumMap.entries()) {
        baseSpecs[hid][1] = num;
      }
    }

    // Tag connected non-sea foreign hexes behind the 5-desert barrier with negative island IDs
    const northSet = new Set(northAllIds.filter((id) => baseSpecs[id][0] !== 'sea'));
    const seen = new Set<number>();
    let nextTag = -1;
    for (const startId of northSet) {
      if (seen.has(startId)) continue;
      const tag = nextTag--;
      const q = [startId];
      seen.add(startId);
      while (q.length > 0) {
        const cur = q.shift()!;
        customIslandTags.set(cur, tag);
        for (const nid of topo.hexes[cur].neighborHexIds) {
          if (northSet.has(nid) && !seen.has(nid)) {
            seen.add(nid);
            q.push(nid);
          }
        }
      }
    }
  } else {
    // Tag the 3 NW tiles behind the desert strip as their own negative islandId (-1)
    const nwForeignIds = new Set([
      getHexIndexByRowCol(frameSize, 0, 0),
      getHexIndexByRowCol(frameSize, 1, 0),
      getHexIndexByRowCol(frameSize, 2, 0),
    ]);
    for (const id of nwForeignIds) {
      customIslandTags.set(id, -1);
    }

    if (config.mapVariant === 'random') {
      const mainIds: number[] = [];
      const foreignIds: number[] = [];
      for (let i = 0; i < baseSpecs.length; i++) {
        if (baseSpecs[i][0] === 'desert' || baseSpecs[i][0] === 'sea') continue;
        if (baseSpecs[i][2]) {
          foreignIds.push(i);
        } else {
          mainIds.push(i);
        }
      }
      // Keep the 3 NW foreign tiles left of the desert intact as per p.15
      const mainTerrains = rng.shuffle(mainIds.map((i) => baseSpecs[i][0]));
      const mainNumbers = mainIds.map((i) => baseSpecs[i][1]).filter((n): n is number => n !== null);
      for (let i = 0; i < mainIds.length; i++) {
        baseSpecs[mainIds[i]][0] = mainTerrains[i];
        baseSpecs[mainIds[i]][1] = null;
      }

      const movableForeignIds = foreignIds.filter((id) => !nwForeignIds.has(id));
      const ft = rng.shuffle(movableForeignIds.map((i) => baseSpecs[i][0]));
      const fn = foreignIds.map((i) => baseSpecs[i][1]).filter((n): n is number => n !== null);
      for (let i = 0; i < movableForeignIds.length; i++) {
        baseSpecs[movableForeignIds[i]][0] = ft[i];
      }
      for (const id of foreignIds) baseSpecs[id][1] = null;

      const allProd = [...mainIds, ...foreignIds];
      const allNums = [...mainNumbers, ...fn];
      const noRed = new Set(allProd.filter((id) => baseSpecs[id][0] === 'gold'));
      const numMap = assignNumbersWithConstraints(
        allProd,
        allNums,
        topo.hexes.map((h) => h.neighborHexIds),
        rng,
        { noRedOnHexIds: noRed },
      );
      for (const [hid, num] of numMap.entries()) {
        baseSpecs[hid][1] = num;
      }
    }
  }

  const harbors = buildHarborsFromCoords(
    topo,
    frameSize,
    baseHarbors,
    is56 || config.mapVariant === 'random',
    rng,
  );
  const desertIdx = Math.max(0, baseSpecs.findIndex((s) => s[0] === 'desert'));
  const pirateStartHexId = is56 ? getHexIndexByRowCol(63, 6, 6) : null;

  const board = finalizeBoardFromSpecs(topo, frameSize, 'through_the_desert', baseSpecs, harbors, {
    robberHexId: desertIdx,
    pirateStartHexId,
    pirateFrameAnchor: getFrameAnchorRight(frameSize),
    customIslandTags,
  });

  // Setup allowed ONLY on non-desert main island vertices (never on desert-only rim or NW foreign zone)
  const mainLandHex = board.hexes.find((h) => h.terrain !== 'sea' && h.terrain !== 'desert' && !h.isForeignZone)!;
  const mainIslandId = mainLandHex.islandId!;
  for (const v of board.vertices) {
    v.setupAllowed = v.hexIds.some((hid) => {
      const h = board.hexes[hid];
      return h.islandId === mainIslandId && h.terrain !== 'desert' && !h.isForeignZone;
    });
  }
  return board;
}

// =========================================================================
// SCENARIO 5: The Forgotten Tribe (Забуте плем'я)
// =========================================================================

const S5_SPECS: HexSpec[] = [
  // Row 0 (6) — top islets + sea
  ['gold', null, true], ['ore', null, true], ['sea', null], ['desert', null, true], ['ore', null, true], ['grain', null, true],
  // Row 1 (7) — open channel
  ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null],
  // Row 2 (8) — main island row 1 + right islet
  ['grain', 6], ['lumber', 9], ['ore', 11], ['brick', 5], ['lumber', 6], ['ore', 4], ['sea', null], ['wool', null, true],
  // Row 3 (7) — main island row 2
  ['wool', 10], ['brick', 8], ['wool', 4], ['grain', 9], ['lumber', 5], ['wool', 2], ['sea', null],
  // Row 4 (8) — main island row 3 + right islet
  ['lumber', 11], ['grain', 2], ['ore', 3], ['wool', 8], ['brick', 10], ['grain', 3], ['sea', null], ['lumber', null, true],
  // Row 5 (7) — open channel
  ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null],
  // Row 6 (6) — bottom islets + sea
  ['desert', null, true], ['brick', null, true], ['sea', null], ['brick', null, true], ['desert', null, true], ['gold', null, true],
];

const S5_56_SPECS: HexSpec[] = [
  // Row 0 (8) — top 3 outer 2-hex islets + sea
  ['desert', null, true], ['desert', null, true], ['sea', null], ['gold', null, true], ['gold', null, true], ['sea', null], ['wool', null, true], ['wool', null, true],
  // Row 1 (9) — open channel
  ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null],
  // Row 2 (10) — main island row 1
  ['grain', 3], ['brick', 5], ['ore', 11], ['wool', 8], ['brick', 4], ['lumber', 10], ['grain', 4], ['brick', 3], ['lumber', 8], ['ore', 5],
  // Row 3 (9) — main island row 2
  ['lumber', 11], ['wool', 12], ['lumber', 5], ['grain', 10], ['wool', 5], ['brick', 9], ['grain', 2], ['wool', 9], ['brick', 10],
  // Row 4 (10) — main island row 3
  ['lumber', 6], ['ore', 4], ['grain', 9], ['brick', 8], ['lumber', 11], ['ore', 3], ['wool', 4], ['grain', 6], ['lumber', 3], ['ore', 6],
  // Row 5 (9) — open channel
  ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['sea', null],
  // Row 6 (8) — bottom 3 outer 2-hex islets + sea
  ['desert', null, true], ['desert', null, true], ['sea', null], ['ore', null, true], ['brick', null, true], ['sea', null], ['grain', null, true], ['gold', null, true],
];

function generateS5(
  config: SeafarersConfig,
  playerCount: number,
  rng: SeededRng,
  drawnDevCards: DevCardType[],
): BoardState {
  const is56 = playerCount >= 5;
  const frameSize: SeafarersFrameSize = is56 ? 63 : 49;
  const topo = buildSeafarersGeometry(frameSize);
  const baseSpecs = (is56 ? S5_56_SPECS : S5_SPECS).map(
    (s) => [...s] as [TerrainType, number | null, boolean?],
  );

  const mainIds: number[] = [];
  const noProductionHexIds = new Set<number>();
  for (let i = 0; i < baseSpecs.length; i++) {
    if (baseSpecs[i][2]) {
      noProductionHexIds.add(i);
    } else if (baseSpecs[i][0] !== 'sea') {
      mainIds.push(i);
    }
  }

  if (config.mapVariant === 'random') {
    const terrains = rng.shuffle(mainIds.map((i) => baseSpecs[i][0]));
    const numbers = mainIds.map((i) => baseSpecs[i][1]).filter((n): n is number => n !== null);
    for (let i = 0; i < mainIds.length; i++) {
      baseSpecs[mainIds[i]][0] = terrains[i];
    }
    const rightThree = new Set(
      is56
        ? [
            getHexIndexByRowCol(63, 2, 9),
            getHexIndexByRowCol(63, 3, 8),
            getHexIndexByRowCol(63, 4, 9),
          ]
        : [
            getHexIndexByRowCol(49, 2, 5),
            getHexIndexByRowCol(49, 3, 5),
            getHexIndexByRowCol(49, 4, 5),
          ],
    );
    const numMap = assignNumbersWithConstraints(
      mainIds,
      numbers,
      topo.hexes.map((h) => h.neighborHexIds),
      rng,
      { noNumbersAbove5HexIds: rightThree },
    );
    for (const [hid, num] of numMap.entries()) {
      baseSpecs[hid][1] = num;
    }
  }

  const pirateStartHexId = is56
    ? getHexIndexByRowCol(63, 6, 2)
    : getHexIndexByRowCol(49, 0, 2);
  const robberHexId = is56
    ? getHexIndexByRowCol(63, 0, 0)
    : getHexIndexByRowCol(49, 0, 3);

  const board = finalizeBoardFromSpecs(topo, frameSize, 'forgotten_tribe', baseSpecs, [], {
    robberHexId,
    pirateStartHexId,
    noProductionHexIds,
  });

  // Main island setup only
  const mainLandHex = board.hexes[getHexIndexByRowCol(frameSize, 3, is56 ? 4 : 2)];
  markSetupOnlyOnIslands(board.vertices, board.hexes, new Set([mainLandHex.islandId!]));

  const vpSpots: Array<[number, number, 0 | 1 | 2 | 3 | 4 | 5]> = is56
    ? [
        [0, 0, 3], [0, 1, 3], [0, 3, 5], [0, 4, 4], [0, 6, 3],
        [6, 0, 0], [6, 3, 0], [6, 4, 1], [6, 6, 0], [6, 7, 0],
      ]
    : [
        [0, 0, 5], [0, 3, 5], [0, 5, 5], [2, 7, 5],
        [4, 7, 5], [6, 0, 0], [6, 3, 2], [6, 5, 0],
      ];
  for (const [row, col, corner] of vpSpots) {
    const vid = getVertexOfHexCorner(topo, getHexIndexByRowCol(frameSize, row, col), corner);
    board.vertices[vid].tribeGift = { kind: 'vp', claimedBy: null };
  }

  const devSpots: Array<[number, number, 0 | 1 | 2 | 3 | 4 | 5]> = is56
    ? [
        [0, 0, 2], [0, 4, 5], [0, 7, 0],
        [6, 0, 3], [6, 3, 2], [6, 7, 5],
      ]
    : [
        [0, 0, 2], [0, 5, 0], [6, 0, 3], [6, 5, 5],
      ];
  devSpots.forEach(([row, col, corner], idx) => {
    const vid = getVertexOfHexCorner(topo, getHexIndexByRowCol(frameSize, row, col), corner);
    board.vertices[vid].tribeGift = {
      kind: 'dev_card',
      devCardType: drawnDevCards[idx] ?? 'knight',
      claimedBy: null,
    };
  });

  const harborPool: HarborType[] = rng.shuffle(
    is56
      ? [...HARBOR_TYPES_56_8]
      : ['generic', 'lumber', 'brick', 'wool', 'grain', 'ore'],
  );
  const harborGiftSpots: Array<[number, number, 0 | 1 | 2 | 3 | 4 | 5]> = is56
    ? [
        [0, 1, 5], [0, 3, 3], [0, 6, 4], [0, 7, 4],
        [6, 0, 2], [6, 1, 0], [6, 4, 0], [6, 6, 2],
      ]
    : [
        [0, 0, 3], [0, 3, 3], [2, 7, 4], [4, 7, 0], [6, 0, 2], [6, 3, 1],
      ];
  harborGiftSpots.forEach(([row, col, corner], idx) => {
    const vid = getVertexOfHexCorner(topo, getHexIndexByRowCol(frameSize, row, col), corner);
    board.vertices[vid].tribeGift = {
      kind: 'harbor',
      harborType: harborPool[idx],
      claimedBy: null,
    };
  });

  return board;
}

// =========================================================================
// SCENARIO 6: Cloth for Catan (Тканини для Катану)
// =========================================================================

const S6_SPECS: HexSpec[] = [
  // Row 0 (5) — north main island
  ['lumber', 4], ['wool', 6], ['brick', 5], ['wool', 11], ['grain', 8],
  // Row 1 (6)
  ['grain', 3], ['lumber', 12], ['sea', null], ['sea', null], ['lumber', 3], ['ore', 9],
  // Row 2 (7)
  ['grain', 12], ['sea', null], ['sea', null], ['gold', null, true], ['sea', null], ['sea', null], ['sea', null],
  // Row 3 (6)
  ['sea', null], ['sea', null], ['desert', null, true], ['sea', null], ['desert', null, true], ['sea', null],
  // Row 4 (7)
  ['sea', null], ['sea', null], ['sea', null], ['gold', null, true], ['sea', null], ['sea', null], ['ore', 2],
  // Row 5 (6)
  ['brick', 9], ['grain', 2], ['sea', null], ['sea', null], ['wool', 11], ['ore', 4],
  // Row 6 (5) — south main island
  ['wool', 10], ['lumber', 6], ['ore', 5], ['grain', 10], ['brick', 8],
];

const S6_HARBORS: HarborCoordSpec[] = [
  { row: 0, col: 0, dir: 3, type: 'generic' },
  { row: 0, col: 3, dir: 4, type: 'generic' },
  { row: 1, col: 0, dir: 2, type: 'lumber' },
  { row: 1, col: 5, dir: 5, type: 'wool' },
  { row: 4, col: 6, dir: 5, type: 'ore' },
  { row: 5, col: 0, dir: 2, type: 'generic' },
  { row: 6, col: 1, dir: 1, type: 'brick' },
  { row: 6, col: 3, dir: 0, type: 'grain' },
  { row: 6, col: 4, dir: 0, type: 'generic' },
];

const S6_56_SPECS: HexSpec[] = [
  // Row 0 (7) — north main arc
  ['lumber', 4], ['wool', 6], ['brick', 5], ['grain', 12], ['brick', 3], ['wool', 11], ['grain', 8],
  // Row 1 (8)
  ['grain', 3], ['lumber', 12], ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['lumber', 3], ['ore', 9],
  // Row 2 (9)
  ['grain', 11], ['sea', null], ['sea', null], ['desert', null, true], ['sea', null], ['desert', null, true], ['sea', null], ['sea', null], ['wool', 3],
  // Row 3 (8)
  ['sea', null], ['sea', null], ['gold', null, true], ['sea', null], ['sea', null], ['sea', null], ['gold', null, true], ['sea', null],
  // Row 4 (9)
  ['ore', 8], ['sea', null], ['sea', null], ['desert', null, true], ['sea', null], ['desert', null, true], ['sea', null], ['sea', null], ['ore', 2],
  // Row 5 (8)
  ['brick', 9], ['grain', 2], ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['wool', 11], ['ore', 4],
  // Row 6 (7) — south main arc
  ['wool', 10], ['lumber', 6], ['ore', 5], ['lumber', 11], ['lumber', 8], ['grain', 10], ['brick', 6],
];

const S6_56_HARBORS: HarborCoordSpec[] = [
  { row: 0, col: 0, dir: 3, type: HARBOR_TYPES_56_11[0] },
  { row: 0, col: 3, dir: 3, type: HARBOR_TYPES_56_11[1] },
  { row: 0, col: 5, dir: 3, type: HARBOR_TYPES_56_11[2] },
  { row: 1, col: 0, dir: 2, type: HARBOR_TYPES_56_11[3] },
  { row: 1, col: 7, dir: 5, type: HARBOR_TYPES_56_11[4] },
  { row: 4, col: 8, dir: 5, type: HARBOR_TYPES_56_11[5] },
  { row: 5, col: 0, dir: 2, type: HARBOR_TYPES_56_11[6] },
  { row: 5, col: 7, dir: 0, type: HARBOR_TYPES_56_11[7] },
  { row: 6, col: 1, dir: 1, type: HARBOR_TYPES_56_11[8] },
  { row: 6, col: 3, dir: 0, type: HARBOR_TYPES_56_11[9] },
  { row: 6, col: 5, dir: 0, type: HARBOR_TYPES_56_11[10] },
];

function generateS6(config: SeafarersConfig, playerCount: number, rng: SeededRng): BoardState {
  const is56 = playerCount >= 5;
  const frameSize: SeafarersFrameSize = is56 ? 56 : 42;
  const topo = buildSeafarersGeometry(frameSize);
  const baseSpecs = (is56 ? S6_56_SPECS : S6_SPECS).map(
    (s) => [...s] as [TerrainType, number | null, boolean?],
  );

  const mainIds: number[] = [];
  const noProductionHexIds = new Set<number>();
  for (let i = 0; i < baseSpecs.length; i++) {
    if (baseSpecs[i][2]) {
      noProductionHexIds.add(i);
    } else if (baseSpecs[i][0] !== 'sea') {
      mainIds.push(i);
    }
  }

  if (config.mapVariant === 'random') {
    const terrains = rng.shuffle(mainIds.map((i) => baseSpecs[i][0]));
    const numbers = mainIds.map((i) => baseSpecs[i][1]).filter((n): n is number => n !== null);
    for (let i = 0; i < mainIds.length; i++) {
      baseSpecs[mainIds[i]][0] = terrains[i];
    }
    const numMap = assignNumbersWithConstraints(
      mainIds,
      numbers,
      topo.hexes.map((h) => h.neighborHexIds),
      rng,
    );
    for (const [hid, num] of numMap.entries()) {
      baseSpecs[hid][1] = num;
    }
  }

  const harbors = buildHarborsFromCoords(topo, frameSize, is56 ? S6_56_HARBORS : S6_HARBORS, true, rng);
  const robberHexId = is56
    ? config.mapVariant === 'random'
      ? findHexIdByNumber(baseSpecs, 11)
      : getHexIndexByRowCol(56, 2, 0)
    : findHexIdByNumber(baseSpecs, 12);
  const pirateStartHexId = is56 ? getHexIndexByRowCol(56, 3, 7) : null;

  const board = finalizeBoardFromSpecs(topo, frameSize, 'cloth_for_catan', baseSpecs, harbors, {
    robberHexId,
    pirateStartHexId,
    pirateFrameAnchor: getFrameAnchorRight(frameSize),
    clothReserve: 10,
    noProductionHexIds,
  });

  // Setup allowed ONLY on the two main islands (non-foreign)
  const mainIslands = new Set<number>();
  for (const h of board.hexes) {
    if (h.terrain !== 'sea' && !h.isForeignZone && h.islandId != null) {
      mainIslands.add(h.islandId);
    }
  }
  markSetupOnlyOnIslands(board.vertices, board.hexes, mainIslands);

  const villages: Array<[number, number, 0 | 1 | 2 | 3 | 4 | 5, number]> = is56
    ? [
        [3, 2, 4, 4], [3, 2, 1, 9],
        [2, 3, 4, 2], [2, 3, 1, 5],
        [4, 3, 4, 6], [4, 3, 1, 12],
        [2, 5, 4, 10], [2, 5, 1, 8],
        [4, 5, 4, 9], [4, 5, 1, 10],
        [3, 6, 4, 4], [3, 6, 1, 5],
      ]
    : [
        [2, 3, 4, 11], [2, 3, 1, 8],
        [3, 2, 4, 10], [3, 2, 1, 9],
        [3, 4, 4, 4], [3, 4, 1, 5],
        [4, 3, 4, 6], [4, 3, 1, 3],
      ];
  for (const [row, col, corner, num] of villages) {
    const vid = getVertexOfHexCorner(topo, getHexIndexByRowCol(frameSize, row, col), corner);
    board.vertices[vid].nativeVillage = {
      number: num,
      clothRemaining: 5,
      connectedPlayerIds: [],
    };
  }

  return board;
}

// =========================================================================
// SCENARIO 7: The Pirate Islands (Піратські острови) — FIXED MAP ONLY
// =========================================================================

const S7_SPECS: HexSpec[] = [
  // Row 0 (6)
  ['gold', 11, true], ['ore', 6, true], ['sea', null], ['sea', null], ['grain', 4], ['brick', 5],
  // Row 1 (7)
  ['brick', null, true], ['sea', null], ['sea', null], ['desert', null], ['sea', null], ['ore', 9], ['lumber', 10],
  // Row 2 (8)
  ['grain', 4, true], ['sea', null], ['sea', null], ['desert', null], ['sea', null], ['lumber', 3], ['wool', 8], ['lumber', 5],
  // Row 3 (7)
  ['sea', null], ['ore', 8, true], ['sea', null], ['sea', null], ['grain', 6], ['brick', 9], ['wool', 12],
  // Row 4 (8)
  ['grain', 10, true], ['sea', null], ['sea', null], ['desert', null], ['sea', null], ['wool', 11], ['lumber', 8], ['wool', 9],
  // Row 5 (7)
  ['brick', null, true], ['sea', null], ['sea', null], ['wool', null], ['sea', null], ['ore', 5], ['lumber', 2],
  // Row 6 (6)
  ['gold', 3, true], ['ore', 6, true], ['sea', null], ['sea', null], ['grain', 10], ['brick', 4],
];

const S7_HARBORS: HarborCoordSpec[] = [
  { row: 0, col: 4, dir: 3, type: 'generic' },
  { row: 0, col: 5, dir: 4, type: 'wool' },
  { row: 1, col: 6, dir: 5, type: 'ore' },
  { row: 2, col: 7, dir: 5, type: 'generic' },
  { row: 3, col: 6, dir: 5, type: 'grain' },
  { row: 4, col: 7, dir: 0, type: 'lumber' },
  { row: 6, col: 4, dir: 1, type: 'brick' },
  { row: 6, col: 5, dir: 0, type: 'generic' },
];

// Exact 14-hex clockwise sea patrol loop around the central desert spine (map-20.png)
const S7_PATROL_LOOP_ROW_COLS: ReadonlyArray<readonly [number, number]> = [
  [6, 3], // X start
  [6, 2],
  [5, 2],
  [4, 2],
  [3, 2],
  [2, 2],
  [1, 2],
  [0, 2],
  [0, 3],
  [1, 4],
  [2, 4],
  [3, 3],
  [4, 4],
  [5, 4],
];

function buildS7PatrolLoop(_topo: BoardTopology): number[] {
  return S7_PATROL_LOOP_ROW_COLS.map(([r, c]) => getHexIndexByRowCol(49, r, c));
}

export interface S7PlayerStartSpec {
  eastSettlement: [number, number, 0 | 1 | 2 | 3 | 4 | 5];
  eastShip: [number, number, 0 | 1 | 2 | 3 | 4 | 5];
  westColorClaim: [number, number, 0 | 1 | 2 | 3 | 4 | 5];
  fortress: [number, number, 0 | 1 | 2 | 3 | 4 | 5];
}

// 4 players starting positions matching official PDF page 20 (red=0, white=1, blue=2, orange=3 mapped by seat index)
const S7_PLAYER_STARTS: readonly S7PlayerStartSpec[] = [
  {
    // Slot 0 (North lane - red on PDF p.20)
    eastSettlement: [0, 4, 1],
    eastShip: [0, 4, 1],
    westColorClaim: [0, 1, 5],
    fortress: [0, 0, 4],
  },
  {
    // Slot 1 (Mid-North lane - white on PDF p.20)
    eastSettlement: [3, 4, 4],
    eastShip: [3, 4, 3],
    westColorClaim: [3, 1, 4],
    fortress: [2, 0, 5],
  },
  {
    // Slot 2 (Mid-South lane - blue on PDF p.20)
    eastSettlement: [3, 4, 1],
    eastShip: [3, 4, 1],
    westColorClaim: [3, 1, 1],
    fortress: [4, 0, 0],
  },
  {
    // Slot 3 (South lane - orange on PDF p.20)
    eastSettlement: [6, 4, 4],
    eastShip: [6, 4, 3],
    westColorClaim: [6, 1, 0],
    fortress: [6, 0, 1],
  },
];

const S7_56_SPECS: HexSpec[] = [
  // Row 0 (8)
  ['gold', 3, true], ['sea', null], ['ore', 6, true], ['sea', null], ['sea', null], ['wool', 5], ['grain', 4], ['brick', 9],
  // Row 1 (9)
  ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['desert', null], ['sea', null], ['ore', 3], ['brick', 10], ['lumber', 11],
  // Row 2 (10)
  ['gold', 11, true], ['desert', null, true], ['ore', 8, true], ['sea', null], ['sea', null], ['sea', null], ['lumber', 12], ['lumber', 6], ['wool', 4], ['lumber', 10],
  // Row 3 (9)
  ['sea', null], ['sea', null], ['sea', null], ['desert', null], ['sea', null], ['grain', 6], ['grain', 4], ['ore', 5], ['wool', 8],
  // Row 4 (10)
  ['gold', 11, true], ['desert', null, true], ['ore', 6, true], ['sea', null], ['sea', null], ['sea', null], ['wool', 2], ['wool', 10], ['brick', 3], ['wool', 5],
  // Row 5 (9)
  ['sea', null], ['sea', null], ['sea', null], ['sea', null], ['desert', null], ['sea', null], ['grain', 11], ['ore', 9], ['brick', 8],
  // Row 6 (8)
  ['gold', 3, true], ['sea', null], ['ore', 8, true], ['sea', null], ['sea', null], ['lumber', 9], ['grain', 5], ['lumber', 4],
];

const S7_56_HARBORS: HarborCoordSpec[] = [
  { row: 0, col: 6, dir: 3, type: HARBOR_TYPES_56_9[0] },
  { row: 0, col: 7, dir: 3, type: HARBOR_TYPES_56_9[1] },
  { row: 0, col: 7, dir: 5, type: HARBOR_TYPES_56_9[2] },
  { row: 1, col: 8, dir: 5, type: HARBOR_TYPES_56_9[3] },
  { row: 3, col: 8, dir: 5, type: HARBOR_TYPES_56_9[4] },
  { row: 5, col: 8, dir: 5, type: HARBOR_TYPES_56_9[5] },
  { row: 6, col: 7, dir: 5, type: HARBOR_TYPES_56_9[6] },
  { row: 6, col: 7, dir: 1, type: HARBOR_TYPES_56_9[7] },
  { row: 6, col: 6, dir: 1, type: HARBOR_TYPES_56_9[8] },
];

const S7_56_PATROL_LOOP_ROW_COLS: ReadonlyArray<readonly [number, number]> = [
  [6, 4], // X start
  [6, 3],
  [5, 3],
  [4, 3],
  [3, 2], // '!' safe sea hex (no raids when fleet stops here)
  [2, 3],
  [1, 3],
  [0, 3],
  [0, 4],
  [1, 5],
  [2, 5],
  [3, 4],
  [4, 5],
  [5, 5],
];

const S7_56_PLAYER_STARTS: readonly S7PlayerStartSpec[] = [
  { eastSettlement: [0, 5, 3], eastShip: [0, 4, 4], westColorClaim: [0, 2, 5], fortress: [0, 0, 3] }, // 0: red
  { eastSettlement: [0, 5, 2], eastShip: [0, 4, 0], westColorClaim: [0, 2, 0], fortress: [0, 0, 1] }, // 1: white
  { eastSettlement: [3, 5, 3], eastShip: [3, 4, 4], westColorClaim: [2, 2, 0], fortress: [2, 0, 0] }, // 2: blue
  { eastSettlement: [3, 5, 2], eastShip: [3, 4, 0], westColorClaim: [4, 2, 5], fortress: [4, 0, 5] }, // 3: orange
  { eastSettlement: [6, 5, 3], eastShip: [6, 4, 4], westColorClaim: [6, 2, 5], fortress: [6, 0, 4] }, // 4: green
  { eastSettlement: [6, 5, 2], eastShip: [6, 4, 0], westColorClaim: [6, 2, 0], fortress: [6, 0, 2] }, // 5: purple
];

function generateS7(_config: SeafarersConfig, playerCount: number, rng: SeededRng): BoardState {
  const is56 = playerCount >= 5;
  const frameSize: SeafarersFrameSize = is56 ? 63 : 49;
  const topo = buildSeafarersGeometry(frameSize);
  const baseSpecs = (is56 ? S7_56_SPECS : S7_SPECS).map(
    (s) => [...s] as [TerrainType, number | null, boolean?],
  );

  // No-production tiles: unnumbered non-sea, non-desert tiles
  const noProductionHexIds = new Set<number>();
  for (let i = 0; i < baseSpecs.length; i++) {
    if (baseSpecs[i][0] !== 'sea' && baseSpecs[i][0] !== 'desert' && baseSpecs[i][1] === null) {
      noProductionHexIds.add(i);
    }
  }

  const harbors = buildHarborsFromCoords(
    topo,
    frameSize,
    is56 ? S7_56_HARBORS : S7_HARBORS,
    true,
    rng,
  );
  const patrolLoop = is56
    ? S7_56_PATROL_LOOP_ROW_COLS.map(([r, c]) => getHexIndexByRowCol(63, r, c))
    : buildS7PatrolLoop(topo);
  const pirateStartHexId = patrolLoop[0] ?? getHexIndexByRowCol(frameSize, 6, is56 ? 4 : 3);
  const pirateSafeHexIds = is56 ? [getHexIndexByRowCol(63, 3, 2)] : undefined;

  const board = finalizeBoardFromSpecs(topo, frameSize, 'pirate_islands', baseSpecs, harbors, {
    robberHexId: -1,
    pirateStartHexId,
    piratePatrolHexIds: patrolLoop,
    ...(pirateSafeHexIds ? { pirateSafeHexIds } : {}),
    noProductionHexIds,
  });

  // Normal setup ONLY on East island
  const eastHex = board.hexes[getHexIndexByRowCol(frameSize, 3, is56 ? 6 : 5)];
  markSetupOnlyOnIslands(board.vertices, board.hexes, new Set([eastHex.islandId!]));

  // Pre-place East coastal settlement + ship, West color claim token, and Pirate Fortress (strength 3)
  const starts = is56 ? S7_56_PLAYER_STARTS : S7_PLAYER_STARTS;
  const activeCount = Math.min(playerCount, starts.length);
  for (let pid = 0; pid < activeCount; pid++) {
    const start = starts[pid];
    const settVid = getVertexOfHexCorner(
      topo,
      getHexIndexByRowCol(frameSize, start.eastSettlement[0], start.eastSettlement[1]),
      start.eastSettlement[2],
    );
    board.vertices[settVid].building = { playerId: pid, kind: 'settlement' };

    const shipEid = getEdgeOfHexDir(
      topo,
      getHexIndexByRowCol(frameSize, start.eastShip[0], start.eastShip[1]),
      start.eastShip[2],
    );
    board.edges[shipEid].shipPlayerId = pid;
    board.edges[shipEid].shipBuiltTurn = 0;

    const claimVid = getVertexOfHexCorner(
      topo,
      getHexIndexByRowCol(frameSize, start.westColorClaim[0], start.westColorClaim[1]),
      start.westColorClaim[2],
    );
    board.vertices[claimVid].colorClaimPlayerId = pid;

    const fortVid = getVertexOfHexCorner(
      topo,
      getHexIndexByRowCol(frameSize, start.fortress[0], start.fortress[1]),
      start.fortress[2],
    );
    board.vertices[fortVid].pirateFortress = {
      ownerPlayerId: pid,
      strengthRemaining: 3,
    };
  }

  return board;
}

// =========================================================================
// SCENARIO 8: Wonders of Catan (Чудеса Катану)
// =========================================================================

const S8_SPECS: HexSpec[] = [
  // Row 0 (6)
  ['gold', 8, true], ['brick', 2, true], ['sea', null], ['ore', 10], ['sea', null], ['sea', null],
  // Row 1 (7)
  ['sea', null], ['sea', null], ['sea', null], ['lumber', 11], ['sea', null], ['desert', null], ['sea', null],
  // Row 2 (8)
  ['ore', 12], ['grain', 6], ['brick', 11], ['grain', 10], ['wool', 3], ['lumber', 9], ['desert', null], ['sea', null],
  // Row 3 (7)
  ['ore', 3], ['grain', 4], ['ore', 6], ['wool', 5], ['brick', 4], ['desert', null], ['sea', null],
  // Row 4 (8)
  ['brick', 8], ['wool', 9], ['sea', null], ['sea', null], ['brick', 10], ['sea', null], ['sea', null], ['gold', 6, true],
  // Row 5 (7)
  ['sea', null], ['lumber', 3], ['sea', null], ['lumber', 8], ['grain', 9], ['sea', null], ['lumber', 4, true],
  // Row 6 (6)
  ['ore', 5], ['sea', null], ['wool', 11], ['wool', 2], ['sea', null], ['grain', 5, true],
];

const S8_HARBORS: HarborCoordSpec[] = [
  { row: 2, col: 1, dir: 3, type: 'wool' },
  { row: 2, col: 3, dir: 3, type: 'generic' },
  { row: 2, col: 4, dir: 4, type: 'brick' },
  { row: 5, col: 4, dir: 4, type: 'grain' },
  { row: 5, col: 4, dir: 0, type: 'generic' },
  { row: 6, col: 2, dir: 0, type: 'generic' },
  { row: 5, col: 1, dir: 2, type: 'lumber' },
  { row: 3, col: 1, dir: 0, type: 'generic' },
  { row: 3, col: 0, dir: 2, type: 'ore' },
];

const S8_56_SPECS: HexSpec[] = [
  // Row 0 (8)
  ['gold', 8, true], ['sea', null], ['wool', 10], ['sea', null], ['grain', 12], ['sea', null], ['sea', null], ['sea', null],
  // Row 1 (9)
  ['sea', null], ['sea', null], ['brick', 11], ['sea', null], ['lumber', 11], ['sea', null], ['sea', null], ['desert', null], ['desert', null],
  // Row 2 (10)
  ['sea', null], ['brick', 2], ['wool', 5], ['grain', 6], ['brick', 5], ['grain', 3], ['wool', 8], ['lumber', 11], ['desert', null], ['sea', null],
  // Row 3 (9)
  ['sea', null], ['grain', 9], ['ore', 3], ['lumber', 4], ['ore', 6], ['grain', 10], ['wool', 9], ['brick', 10], ['desert', null],
  // Row 4 (10)
  ['sea', null], ['sea', null], ['brick', 8], ['wool', 5], ['sea', null], ['brick', 4], ['lumber', 8], ['ore', 12], ['sea', null], ['sea', null],
  // Row 5 (9)
  ['gold', 6, true], ['sea', null], ['lumber', 10], ['ore', 3], ['sea', null], ['ore', 9], ['grain', 4], ['sea', null], ['lumber', 4, true],
  // Row 6 (8)
  ['sea', null], ['ore', 5], ['lumber', 9], ['sea', null], ['wool', 2], ['wool', 11], ['sea', null], ['gold', 6, true],
];

const S8_56_HARBORS: HarborCoordSpec[] = [
  { row: 2, col: 1, dir: 2, type: HARBOR_TYPES_56_11[0] },
  { row: 2, col: 2, dir: 3, type: HARBOR_TYPES_56_11[1] },
  { row: 2, col: 3, dir: 4, type: HARBOR_TYPES_56_11[2] },
  { row: 2, col: 5, dir: 4, type: HARBOR_TYPES_56_11[3] },
  { row: 4, col: 2, dir: 2, type: HARBOR_TYPES_56_11[4] },
  { row: 3, col: 3, dir: 0, type: HARBOR_TYPES_56_11[5] },
  { row: 4, col: 7, dir: 0, type: HARBOR_TYPES_56_11[6] },
  { row: 5, col: 2, dir: 2, type: HARBOR_TYPES_56_11[7] },
  { row: 5, col: 6, dir: 0, type: HARBOR_TYPES_56_11[8] },
  { row: 6, col: 1, dir: 0, type: HARBOR_TYPES_56_11[9] },
  { row: 6, col: 4, dir: 0, type: HARBOR_TYPES_56_11[10] },
];

function generateS8(config: SeafarersConfig, playerCount: number, rng: SeededRng): BoardState {
  const is56 = playerCount >= 5;
  const frameSize: SeafarersFrameSize = is56 ? 63 : 49;
  const topo = buildSeafarersGeometry(frameSize);
  const baseSpecs = (is56 ? S8_56_SPECS : S8_SPECS).map(
    (s) => [...s] as [TerrainType, number | null, boolean?],
  );

  if (config.mapVariant === 'random') {
    const mainIds = baseSpecs
      .map((s, i) => (!s[2] && s[0] !== 'sea' && s[0] !== 'desert' ? i : -1))
      .filter((i) => i >= 0);
    const terrains = rng.shuffle(mainIds.map((i) => baseSpecs[i][0]));
    const numbers = mainIds.map((i) => baseSpecs[i][1]).filter((n): n is number => n !== null);
    for (let i = 0; i < mainIds.length; i++) {
      baseSpecs[mainIds[i]][0] = terrains[i];
    }
    const desertSet = new Set(baseSpecs.map((s, i) => (s[0] === 'desert' ? i : -1)).filter((i) => i >= 0));
    const adjacentToDesert = new Set<number>();
    for (const d of desertSet) {
      for (const n of topo.hexes[d].neighborHexIds) {
        adjacentToDesert.add(n);
      }
    }
    const numMap = assignNumbersWithConstraints(
      mainIds,
      numbers,
      topo.hexes.map((h) => h.neighborHexIds),
      rng,
      { noRedOnHexIds: adjacentToDesert },
    );
    for (const [hid, num] of numMap.entries()) {
      baseSpecs[hid][1] = num;
    }
  }

  const harbors = buildHarborsFromCoords(
    topo,
    frameSize,
    is56 ? S8_56_HARBORS : S8_HARBORS,
    true,
    rng,
  );
  const desertIdx = Math.max(0, baseSpecs.findIndex((s) => s[0] === 'desert'));

  const wonders: WonderState[] = is56
    ? [
        { id: 'great_wall', claimedBy: null, stage: 0 },
        { id: 'great_bridge', claimedBy: null, stage: 0 },
        { id: 'lighthouse', claimedBy: null, stage: 0 },
        { id: 'monument', claimedBy: null, stage: 0 },
        { id: 'great_theater', claimedBy: null, stage: 0 },
        { id: 'great_library', claimedBy: null, stage: 0 },
        { id: 'castle', claimedBy: null, stage: 0 },
      ]
    : [
        { id: 'great_wall', claimedBy: null, stage: 0 },
        { id: 'great_bridge', claimedBy: null, stage: 0 },
        { id: 'monument', claimedBy: null, stage: 0 },
        { id: 'great_theater', claimedBy: null, stage: 0 },
        { id: 'castle', claimedBy: null, stage: 0 },
      ];

  const board = finalizeBoardFromSpecs(topo, frameSize, 'wonders_of_catan', baseSpecs, harbors, {
    robberHexId: desertIdx,
    pirateStartHexId: null,
    pirateFrameAnchor: getFrameAnchorRight(frameSize),
    wonders,
  });

  // Main island only for setup
  const mainLandHex = board.hexes[getHexIndexByRowCol(frameSize, 2, is56 ? 4 : 2)];
  markSetupOnlyOnIslands(board.vertices, board.hexes, new Set([mainLandHex.islandId!]));

  const wallVerts: Array<[number, number, 0 | 1 | 2 | 3 | 4 | 5]> = is56
    ? [
        [2, 7, 4], [2, 7, 5], [2, 7, 0], [3, 7, 5], [3, 7, 0],
      ]
    : [
        [2, 5, 4], [2, 5, 5], [2, 5, 0], [3, 4, 5], [3, 4, 0],
      ];
  for (const [r, c, k] of wallVerts) {
    const vid = getVertexOfHexCorner(topo, getHexIndexByRowCol(frameSize, r, c), k);
    board.vertices[vid].wonderSite = 'great_wall';
    board.vertices[vid].forbiddenSetup = true;
    board.vertices[vid].setupAllowed = false;
  }

  const bridgeVerts: Array<[number, number, 0 | 1 | 2 | 3 | 4 | 5]> = is56
    ? [
        [5, 3, 0], [6, 4, 3],
      ]
    : [
        [5, 1, 0], [6, 2, 3],
      ];
  for (const [r, c, k] of bridgeVerts) {
    const vid = getVertexOfHexCorner(topo, getHexIndexByRowCol(frameSize, r, c), k);
    board.vertices[vid].wonderSite = 'great_bridge';
    board.vertices[vid].forbiddenSetup = true;
    board.vertices[vid].setupAllowed = false;
  }

  if (is56) {
    const lighthouseVerts: Array<[number, number, 0 | 1 | 2 | 3 | 4 | 5]> = [
      [0, 2, 0],
      [1, 4, 3],
    ];
    for (const [r, c, k] of lighthouseVerts) {
      const vid = getVertexOfHexCorner(topo, getHexIndexByRowCol(63, r, c), k);
      board.vertices[vid].wonderSite = 'lighthouse';
      board.vertices[vid].forbiddenSetup = true;
      board.vertices[vid].setupAllowed = false;
    }
  }

  const exclVerts: Array<[number, number, 0 | 1 | 2 | 3 | 4 | 5]> = is56
    ? [
        // 4 neighbors of the northern Lighthouse strait
        [0, 2, 5], [1, 2, 5], [1, 4, 4], [1, 4, 2],
        // 4 neighbors of the southern Great Bridge strait
        [5, 3, 5], [6, 2, 5], [6, 4, 4], [6, 4, 2],
      ]
    : [
        [5, 1, 5], [6, 0, 5], [6, 2, 4], [6, 2, 2],
      ];
  for (const [r, c, k] of exclVerts) {
    const vid = getVertexOfHexCorner(topo, getHexIndexByRowCol(frameSize, r, c), k);
    board.vertices[vid].forbiddenSetup = true;
    board.vertices[vid].setupAllowed = false;
  }

  return board;
}

// =========================================================================
// SCENARIO 9: New World (Новий світ — Freeplay Procedural Archipelago)
// =========================================================================

function generateNewWorld(
  config: SeafarersConfig,
  playerCount: number,
  rng: SeededRng,
): BoardState {
  const is56 = playerCount >= 5;
  const frameSize: SeafarersFrameSize = is56 ? 63 : 42;
  const topo = buildSeafarersGeometry(frameSize);
  const useGold = Boolean(config.newWorldGoldRivers);

  const landTerrains: LandTerrainType[] = is56
    ? useGold
      ? [
          'desert', 'desert', 'desert',
          'gold', 'gold', 'gold', 'gold',
          'brick', 'brick', 'brick', 'brick', 'brick', 'brick', 'brick',
          'lumber', 'lumber', 'lumber', 'lumber', 'lumber', 'lumber', 'lumber',
          'wool', 'wool', 'wool', 'wool', 'wool', 'wool', 'wool',
          'grain', 'grain', 'grain', 'grain', 'grain', 'grain', 'grain',
          'ore', 'ore', 'ore', 'ore', 'ore', 'ore', 'ore',
        ]
      : [
          'desert', 'desert', 'desert',
          'brick', 'brick', 'brick', 'brick', 'brick', 'brick', 'brick', 'brick',
          'lumber', 'lumber', 'lumber', 'lumber', 'lumber', 'lumber', 'lumber', 'lumber',
          'wool', 'wool', 'wool', 'wool', 'wool', 'wool', 'wool', 'wool',
          'grain', 'grain', 'grain', 'grain', 'grain', 'grain', 'grain', 'grain',
          'ore', 'ore', 'ore', 'ore', 'ore', 'ore', 'ore',
        ]
    : useGold
      ? [
          'gold', 'gold',
          'brick', 'brick', 'brick', 'brick',
          'lumber', 'lumber', 'lumber', 'lumber', 'lumber',
          'wool', 'wool', 'wool', 'wool',
          'grain', 'grain', 'grain', 'grain',
          'ore', 'ore', 'ore', 'ore',
        ]
      : [
          'brick', 'brick', 'brick', 'brick',
          'lumber', 'lumber', 'lumber', 'lumber', 'lumber',
          'wool', 'wool', 'wool', 'wool', 'wool',
          'grain', 'grain', 'grain', 'grain', 'grain',
          'ore', 'ore', 'ore', 'ore',
        ];
  const numberPool = is56
    ? [
        2, 2,
        3, 3, 3,
        4, 4, 4, 4,
        5, 5, 5, 5, 5,
        6, 6, 6, 6, 6,
        8, 8, 8, 8, 8,
        9, 9, 9, 9, 9,
        10, 10, 10, 10,
        11, 11, 11, 11,
        12, 12,
      ]
    : [2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 12];

  const seedCount = is56 ? 6 : 4;
  const minIslands = is56 ? 5 : 3;
  const maxIslands = is56 ? 8 : 6;

  // Try several archipelago layouts until we get distinct islands with good coastal play
  let chosenLandSet = new Set<number>();
  for (let attempt = 0; attempt < 25; attempt++) {
    const candidate = new Set<number>();
    const targetLandCount = landTerrains.length;
    const seeds = rng.shuffle(topo.hexes.map((h) => h.id)).slice(0, seedCount);
    for (const s of seeds) candidate.add(s);

    // Grow clustered islands with sea gaps
    let safety = 0;
    while (candidate.size < targetLandCount && safety < 240) {
      safety++;
      const current = Array.from(candidate);
      const pick = current[rng.nextInt(current.length)];
      const neighbors = rng.shuffle(topo.hexes[pick].neighborHexIds);
      let added = false;
      for (const n of neighbors) {
        if (!candidate.has(n)) {
          // Mild bias to keep a few islands separate
          const touchCount = topo.hexes[n].neighborHexIds.filter((x) => candidate.has(x)).length;
          if (touchCount <= 2 || safety > 80) {
            candidate.add(n);
            added = true;
            break;
          }
        }
      }
      if (!added && candidate.size < targetLandCount) {
        const free = topo.hexes.filter((h) => !candidate.has(h.id));
        if (free.length > 0) candidate.add(free[rng.nextInt(free.length)].id);
      }
    }

    // Count connected components
    const tempHexes: HexTile[] = topo.hexes.map((h) => ({
      ...h,
      terrain: (candidate.has(h.id) ? 'lumber' : 'sea') as TerrainType,
      number: null,
      pips: 0,
    }));
    computeConnectedIslands(tempHexes);
    const islands = new Set(tempHexes.map((h) => h.islandId).filter((x): x is number => x != null));
    chosenLandSet = candidate;
    if (islands.size >= minIslands && islands.size <= maxIslands) break;
  }

  const shuffledLand = rng.shuffle(landTerrains);
  const specs: Array<[TerrainType, number | null, boolean?]> = topo.hexes.map((h) => {
    if (!chosenLandSet.has(h.id)) return ['sea', null];
    return [shuffledLand.pop()!, null];
  });

  const landIds = Array.from(chosenLandSet).filter((id) => specs[id][0] !== 'desert');
  const noRed = new Set(landIds.filter((id) => specs[id][0] === 'gold'));
  const numMap = assignNumbersWithConstraints(
    landIds,
    numberPool,
    topo.hexes.map((h) => h.neighborHexIds),
    rng,
    { noRedOnHexIds: noRed },
  );
  for (const [hid, num] of numMap.entries()) {
    specs[hid][1] = num;
  }

  const harborTypes: HarborType[] = rng.shuffle(
    is56
      ? [...HARBOR_TYPES_56_11]
      : [
          'generic', 'generic', 'generic', 'generic', 'generic',
          'lumber', 'brick', 'wool', 'grain', 'ore',
        ],
  );
  const coastalCandidates: Array<{ landHexId: number; dir: 0 | 1 | 2 | 3 | 4 | 5; edgeId: number; vIds: [number, number] }> = [];
  for (const h of topo.hexes) {
    if (specs[h.id][0] === 'sea') continue;
    for (let dir = 0; dir < 6; dir++) {
      const eid = h.edgeIds[dir];
      const edge = topo.edges[eid];
      const isSeaSide = edge.hexIds.length === 1 || edge.hexIds.some((oh) => oh !== h.id && specs[oh][0] === 'sea');
      if (isSeaSide) {
        coastalCandidates.push({
          landHexId: h.id,
          dir: dir as 0 | 1 | 2 | 3 | 4 | 5,
          edgeId: eid,
          vIds: edge.vertexIds,
        });
      }
    }
  }
  const usedVertices = new Set<number>();
  const harbors: HarborSpec[] = [];
  for (const c of rng.shuffle(coastalCandidates)) {
    if (harbors.length >= harborTypes.length) break;
    if (usedVertices.has(c.vIds[0]) || usedVertices.has(c.vIds[1])) continue;
    usedVertices.add(c.vIds[0]);
    usedVertices.add(c.vIds[1]);
    harbors.push(createHarborOnLandEdge(topo, c.landHexId, c.dir, harbors.length, harborTypes[harbors.length]));
  }

  const desertIdx = specs.findIndex((s) => s[0] === 'desert');
  const robberHexId = desertIdx >= 0 ? desertIdx : findHexIdByNumber(specs, 12);
  return finalizeBoardFromSpecs(topo, frameSize, 'new_world', specs, harbors, {
    robberHexId,
    pirateStartHexId: null,
    pirateFrameAnchor: getFrameAnchorRight(frameSize),
  });
}

// =========================================================================
// Public Entry Point
// =========================================================================

export function generateSeafarersBoard(
  config: SeafarersConfig,
  playerCount: number,
  seed: number,
  drawnDevCardsForS5: DevCardType[] = [],
): BoardState {
  const rng = createRng(seed);
  switch (config.scenarioId) {
    case 'heading_for_new_shores':
      return generateS1(config, playerCount, rng);
    case 'four_islands':
      return generateS2(config, playerCount, rng);
    case 'fog_islands':
      return generateS3(config, playerCount, rng);
    case 'through_the_desert':
      return generateS4(config, playerCount, rng);
    case 'forgotten_tribe':
      return generateS5(config, playerCount, rng, drawnDevCardsForS5);
    case 'cloth_for_catan':
      return generateS6(config, playerCount, rng);
    case 'pirate_islands':
      return generateS7(config, playerCount, rng);
    case 'wonders_of_catan':
      return generateS8(config, playerCount, rng);
    case 'new_world':
      return generateNewWorld(config, playerCount, rng);
  }
}

/**
 * Helper to compute the distance of any hex from the outer edge for debug/preview framing.
 */
export function getBoardBoundingRadius(board: BoardState): number {
  let maxR = 0;
  for (const h of board.hexes) {
    const r = Math.hypot(h.x, h.z) + HEX_RADIUS;
    if (r > maxR) maxR = r;
  }
  return maxR;
}
