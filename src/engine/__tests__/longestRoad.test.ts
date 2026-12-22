import { describe, expect, it } from 'vitest';
import { generateBoard } from '../boardGen.ts';
import {
  computeLongestRoadLength,
  recomputeLongestRoadAward,
} from '../longestRoad.ts';
import {
  BANK_INITIAL_COUNT,
  PIECE_LIMITS,
  type GameConfig,
  type GameState,
  type PlayerColor,
  type ResourceBundle,
} from '../types.ts';

function emptyBundle(): ResourceBundle {
  return { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
}

function makeTestState(playerCount: 3 | 4 = 3): GameState {
  const colors: PlayerColor[] = ['red', 'blue', 'orange', 'white'];
  const config: GameConfig = {
    mapPreset: 'classic',
    seed: 1,
    players: Array.from({ length: playerCount }, (_, i) => ({
      name: `P${i}`,
      color: colors[i],
      isHuman: i === 0,
      difficulty: 'medium',
    })),
  };
  const board = generateBoard('classic', 1);
  return {
    config,
    board,
    players: config.players.map((p, id) => ({
      id,
      name: p.name,
      color: p.color,
      isHuman: p.isHuman,
      difficulty: p.difficulty,
      resources: emptyBundle(),
      devCards: [],
      playedKnights: 0,
      remainingPieces: { ...PIECE_LIMITS },
      ownedHarbors: [],
    })),
    phase: 'MAIN',
    currentPlayerIndex: 0,
    turnNumber: 1,
    setupStepIndex: playerCount * 2,
    lastSetupSettlementVertexId: null,
    robberReturnPhase: 'MAIN',
    diceRoll: [3, 4],
    robberHexId: board.desertHexId,
    devDeck: [],
    bank: {
      lumber: BANK_INITIAL_COUNT,
      brick: BANK_INITIAL_COUNT,
      wool: BANK_INITIAL_COUNT,
      grain: BANK_INITIAL_COUNT,
      ore: BANK_INITIAL_COUNT,
    },
    longestRoadHolder: null,
    longestRoadLength: 0,
    longestRoadLengths: Array(playerCount).fill(0),
    largestArmyHolder: null,
    largestArmySize: 0,
    winnerId: null,
    pendingDiscardPlayerIds: [],
    roadBuildingRemaining: 0,
    devCardPlayedThisTurn: false,
    rngState: 1,
    eventHistory: [],
  };
}

function findEdgeBetween(state: GameState, vA: number, vB: number): number {
  const edge = state.board.edges.find(
    (e) =>
      (e.vertexIds[0] === vA && e.vertexIds[1] === vB) ||
      (e.vertexIds[0] === vB && e.vertexIds[1] === vA),
  );
  if (!edge) {
    throw new Error(`No edge between vertices ${vA} and ${vB}`);
  }
  return edge.id;
}

function placeRoadChain(state: GameState, vertexPath: number[], playerId: number): void {
  for (let i = 0; i < vertexPath.length - 1; i++) {
    const eid = findEdgeBetween(state, vertexPath[i], vertexPath[i + 1]);
    state.board.edges[eid].roadPlayerId = playerId;
  }
}

/**
 * Finds a simple vertex path of `edgeCount + 1` vertices avoiding `excludedVertices`.
 */
function findVertexPath(
  state: GameState,
  edgeCount: number,
  excludedVertices: Set<number> = new Set(),
): number[] {
  const path: number[] = [];
  const usedEdges = new Set<number>();

  function dfs(v: number): boolean {
    if (path.length === edgeCount + 1) return true;
    for (const eid of state.board.vertices[v].edgeIds) {
      if (usedEdges.has(eid)) continue;
      const edge = state.board.edges[eid];
      const next = edge.vertexIds[0] === v ? edge.vertexIds[1] : edge.vertexIds[0];
      if (excludedVertices.has(next)) continue;
      if (path.includes(next)) continue;
      usedEdges.add(eid);
      path.push(next);
      if (dfs(next)) return true;
      path.pop();
      usedEdges.delete(eid);
    }
    return false;
  }

  for (const v of state.board.vertices) {
    if (excludedVertices.has(v.id)) continue;
    path.push(v.id);
    if (dfs(v.id)) return path;
    path.pop();
  }
  throw new Error(`Could not find vertex path of length ${edgeCount}`);
}

describe('longest road calculation & award', () => {
  it('grants Longest Road at length 5 and not at length 4', () => {
    const state = makeTestState(3);
    const chain4 = findVertexPath(state, 4);
    placeRoadChain(state, chain4, 0);

    expect(computeLongestRoadLength(state, 0)).toBe(4);
    expect(recomputeLongestRoadAward(state)).toEqual({ holder: null, length: 0 });

    // Extend to 5
    const lastV = chain4[chain4.length - 1];
    const nextV = state.board.vertices[lastV].adjacentVertexIds.find((vid) => !chain4.includes(vid))!;
    placeRoadChain(state, [lastV, nextV], 0);

    expect(computeLongestRoadLength(state, 0)).toBe(5);
    expect(recomputeLongestRoadAward(state)).toEqual({ holder: 0, length: 5 });
  });

  it('computes exact longest simple edge path for branching networks and closed 6-hex loops', () => {
    const state = makeTestState(3);
    const centerHex = state.board.hexes[state.board.desertHexId];
    // Place all 6 edges around the center hex (a closed loop of 6)
    for (const eid of centerHex.edgeIds) {
      state.board.edges[eid].roadPlayerId = 0;
    }
    expect(computeLongestRoadLength(state, 0)).toBe(6);

    // Add a stem of 2 roads off one vertex of the loop (lollipop of length 6 + 2 = 8?
    // Wait: stem of 2 from vertex v0 can traverse stem (2) + entire 6-hex loop (6) = 8!)
    const v0 = centerHex.vertexIds[0];
    const outerEdge1 = state.board.vertices[v0].edgeIds.find(
      (eid) => !centerHex.edgeIds.includes(eid),
    )!;
    state.board.edges[outerEdge1].roadPlayerId = 0;
    const vOuter =
      state.board.edges[outerEdge1].vertexIds[0] === v0
        ? state.board.edges[outerEdge1].vertexIds[1]
        : state.board.edges[outerEdge1].vertexIds[0];
    const outerEdge2 = state.board.vertices[vOuter].edgeIds.find((eid) => eid !== outerEdge1)!;
    state.board.edges[outerEdge2].roadPlayerId = 0;

    expect(computeLongestRoadLength(state, 0)).toBe(8);

    // Test Y-fork on player 1: branches of length 2, 3, and 4 meeting at one vertex -> longest path is 3 + 4 = 7
    const excluded = new Set<number>([...centerHex.vertexIds, vOuter]);
    const forkBase = state.board.vertices.find(
      (v) => !excluded.has(v.id) && v.edgeIds.length === 3 && v.edgeIds.every((e) => state.board.edges[e].roadPlayerId === null),
    )!;
    // Grow 3 disjoint branches from forkBase of lengths 2, 3, 4
    const usedVerts = new Set<number>([forkBase.id, ...excluded]);
    const targetLengths = [2, 3, 4];
    for (let b = 0; b < 3; b++) {
      let curr = forkBase.id;
      for (let step = 0; step < targetLengths[b]; step++) {
        const nextEdgeId = state.board.vertices[curr].edgeIds.find((eid) => {
          const e = state.board.edges[eid];
          if (e.roadPlayerId !== null) return false;
          const nv = e.vertexIds[0] === curr ? e.vertexIds[1] : e.vertexIds[0];
          return !usedVerts.has(nv);
        })!;
        const e = state.board.edges[nextEdgeId];
        e.roadPlayerId = 1;
        curr = e.vertexIds[0] === curr ? e.vertexIds[1] : e.vertexIds[0];
        usedVerts.add(curr);
      }
    }
    expect(computeLongestRoadLength(state, 1)).toBe(7);
  });

  it('test_longest_road_split_ties_and_win_only_on_own_turn', () => {
    // Player 0 has a 7-road chain (vertices 0..7)
    const baseState = makeTestState(3);
    const chain7 = findVertexPath(baseState, 7);
    placeRoadChain(baseState, chain7, 0);
    baseState.longestRoadHolder = 0;
    baseState.longestRoadLength = 7;
    expect(computeLongestRoadLength(baseState, 0)).toBe(7);

    // Opponent (Player 1) builds a settlement at interior vertex chain7[3], splitting 7 into 3 + 4
    const splitVertex = chain7[3];
    const chainSet = new Set(chain7);

    // Case A: nobody else has >= 5 -> holder becomes null
    {
      const s = structuredClone(baseState);
      s.board.vertices[splitVertex].building = { playerId: 1, kind: 'settlement' };
      expect(computeLongestRoadLength(s, 0)).toBe(4);
      expect(recomputeLongestRoadAward(s)).toEqual({ holder: null, length: 0 });
    }

    // Case B: Player 1 has 5, Player 2 has 5 (tie without former holder 0) -> holder becomes null
    {
      const s = structuredClone(baseState);
      s.board.vertices[splitVertex].building = { playerId: 1, kind: 'settlement' };
      const pathB = findVertexPath(s, 5, chainSet);
      placeRoadChain(s, pathB, 1);
      const excludeAB = new Set([...chainSet, ...pathB]);
      const pathC = findVertexPath(s, 5, excludeAB);
      placeRoadChain(s, pathC, 2);

      expect(computeLongestRoadLength(s, 0)).toBe(4);
      expect(computeLongestRoadLength(s, 1)).toBe(5);
      expect(computeLongestRoadLength(s, 2)).toBe(5);
      expect(recomputeLongestRoadAward(s)).toEqual({ holder: null, length: 0 });
    }

    // Case C: Former holder's split leaves 5 on one side (extend chain to 8 so 3 + 5) and Player 1 has 5 -> former holder keeps award
    {
      const s = makeTestState(3);
      const chain8 = findVertexPath(s, 8);
      placeRoadChain(s, chain8, 0);
      s.longestRoadHolder = 0;
      s.longestRoadLength = 8;

      const pathB = findVertexPath(s, 5, new Set(chain8));
      placeRoadChain(s, pathB, 1);

      // Split at chain8[3] -> left = 3, right = 5
      s.board.vertices[chain8[3]].building = { playerId: 1, kind: 'settlement' };
      expect(computeLongestRoadLength(s, 0)).toBe(5);
      expect(computeLongestRoadLength(s, 1)).toBe(5);
      expect(recomputeLongestRoadAward(s)).toEqual({ holder: 0, length: 5 });
    }

    // Case D: Player 1 is sole leader with 6 -> award transfers to Player 1
    {
      const s = structuredClone(baseState);
      s.board.vertices[splitVertex].building = { playerId: 1, kind: 'settlement' };
      const pathB = findVertexPath(s, 6, chainSet);
      placeRoadChain(s, pathB, 1);

      expect(computeLongestRoadLength(s, 0)).toBe(4);
      expect(computeLongestRoadLength(s, 1)).toBe(6);
      expect(recomputeLongestRoadAward(s)).toEqual({ holder: 1, length: 6 });
    }
  });
});
