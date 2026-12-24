import { describe, expect, it } from 'vitest';
import { createRng } from '../rng.ts';
import {
  applyAction,
  createInitialState,
  getLegalActions,
  getPlayerHarborRate,
  getTotalVP,
  getVisibleVP,
} from '../rules.ts';
import {
  BANK_INITIAL_COUNT,
  PIECE_LIMITS,
  RESOURCE_TYPES,
  type GameConfig,
  type GameState,
  type PlayerColor,
  type ResourceBundle,
} from '../types.ts';

function makeConfig(playerCount: 3 | 4 = 3, seed = 42): GameConfig {
  const colors: PlayerColor[] = ['red', 'blue', 'orange', 'white'];
  return {
    mapPreset: 'classic',
    seed,
    players: Array.from({ length: playerCount }, (_, i) => ({
      name: `Player ${i}`,
      color: colors[i],
      isHuman: i === 0,
      difficulty: 'medium',
    })),
  };
}

function completeSnakeSetup(initial: GameState): GameState {
  let state = initial;
  while (state.phase === 'SETUP_SETTLEMENT' || state.phase === 'SETUP_ROAD') {
    const actions = getLegalActions(state);
    expect(actions.length).toBeGreaterThan(0);
    state = applyAction(state, actions[0]).state;
  }
  return state;
}

function findSeedForRoll(predicate: (d1: number, d2: number) => boolean): number {
  for (let seed = 1; seed < 10000; seed++) {
    const rng = createRng(seed);
    const d1 = rng.nextInt(6) + 1;
    const d2 = rng.nextInt(6) + 1;
    if (predicate(d1, d2)) return seed;
  }
  throw new Error('Could not find seed for desired dice roll');
}

function totalCards(b: ResourceBundle): number {
  return RESOURCE_TYPES.reduce((sum, r) => sum + b[r], 0);
}

function emptyBundle(overrides: Partial<ResourceBundle> = {}): ResourceBundle {
  return {
    lumber: 0,
    brick: 0,
    wool: 0,
    grain: 0,
    ore: 0,
    ...overrides,
  };
}

describe('Catan rules engine', () => {
  it('runs snake setup draft for 3 and 4 players, enforces distance rule, and grants 2nd settlement resources', () => {
    for (const playerCount of [3, 4] as const) {
      let state = createInitialState(makeConfig(playerCount, 7));
      const expectedOrder = [
        ...Array.from({ length: playerCount }, (_, i) => i),
        ...Array.from({ length: playerCount }, (_, i) => playerCount - 1 - i),
      ];

      const actualOrder: number[] = [];
      for (let step = 0; step < expectedOrder.length; step++) {
        expect(state.phase).toBe('SETUP_SETTLEMENT');
        actualOrder.push(state.currentPlayerIndex);

        const settlementActions = getLegalActions(state);
        const chosen = settlementActions[0];
        if (chosen.type !== 'PLACE_SETUP_SETTLEMENT') throw new Error('Expected setup settlement');

        // Verify distance rule: no adjacent vertex is already occupied
        const chosenV = state.board.vertices[chosen.vertexId];
        for (const adjId of chosenV.adjacentVertexIds) {
          expect(state.board.vertices[adjId].building).toBeNull();
        }

        // Verify occupied or adjacent vertices are rejected
        if (step > 0) {
          const occupiedVertex = state.board.vertices.find((v) => v.building !== null)!;
          expect(() =>
            applyAction(state, { type: 'PLACE_SETUP_SETTLEMENT', vertexId: occupiedVertex.id }),
          ).toThrow();
          const adjBlocked = state.board.vertices[occupiedVertex.adjacentVertexIds[0]];
          expect(() =>
            applyAction(state, { type: 'PLACE_SETUP_SETTLEMENT', vertexId: adjBlocked.id }),
          ).toThrow();
        }

        const prevResCount = totalCards(state.players[state.currentPlayerIndex].resources);
        state = applyAction(state, chosen).state;
        const newResCount = totalCards(state.players[state.currentPlayerIndex].resources);

        // Round 2 grants 1 resource per adjacent non-desert hex
        const expectedGranted =
          step >= playerCount
            ? chosenV.hexIds.filter((hid) => state.board.hexes[hid].terrain !== 'desert').length
            : 0;
        expect(newResCount - prevResCount).toBe(expectedGranted);

        expect(state.phase).toBe('SETUP_ROAD');
        const roadActions = getLegalActions(state);
        expect(roadActions.length).toBeGreaterThanOrEqual(2);
        // Must be adjacent to just-placed settlement
        for (const ra of roadActions) {
          if (ra.type !== 'PLACE_SETUP_ROAD') throw new Error('Expected setup road');
          expect(chosenV.edgeIds).toContain(ra.edgeId);
        }
        state = applyAction(state, roadActions[0]).state;
      }

      expect(actualOrder).toEqual(expectedOrder);
      expect(state.phase).toBe('PRE_ROLL');
      expect(state.currentPlayerIndex).toBe(0);
      expect(state.turnNumber).toBe(1);
    }
  });

  it('allows Knight in PRE_ROLL, enforces 1 non-VP dev card per turn and no same-turn play, and counts VP immediately', () => {
    let state = completeSnakeSetup(createInitialState(makeConfig(3, 10)));
    // Give Player 0 a knight bought on turn 0 (before turn 1), plus resources to buy a dev card
    state.players[0].devCards.push({ type: 'knight', boughtTurn: 0 });
    state.players[0].devCards.push({ type: 'year_of_plenty', boughtTurn: 0 });
    state.players[0].resources = emptyBundle({ wool: 1, grain: 1, ore: 1 });
    // Put a victory_point card at top of devDeck
    state.devDeck = ['knight', 'victory_point'];

    // Play Knight in PRE_ROLL before rolling dice
    expect(state.phase).toBe('PRE_ROLL');
    const legalPreRoll = getLegalActions(state);
    expect(legalPreRoll.some((a) => a.type === 'ROLL_DICE')).toBe(true);
    expect(legalPreRoll.some((a) => a.type === 'PLAY_DEV_CARD' && a.card === 'knight')).toBe(true);

    state = applyAction(state, { type: 'PLAY_DEV_CARD', card: 'knight' }).state;
    expect(state.players[0].playedKnights).toBe(1);
    expect(state.devCardPlayedThisTurn).toBe(true);
    expect(state.phase).toBe('MOVE_ROBBER');

    // Move robber to a different hex with no opponents -> returns to PRE_ROLL
    const emptyHex = state.board.hexes.find(
      (h) =>
        h.id !== state.robberHexId &&
        h.vertexIds.every((vid) => state.board.vertices[vid].building === null),
    )!;
    state = applyAction(state, { type: 'MOVE_ROBBER', hexId: emptyHex.id }).state;
    expect(state.phase).toBe('PRE_ROLL');

    // Roll dice to enter MAIN
    state.rngState = findSeedForRoll((d1, d2) => d1 + d2 !== 7);
    state = applyAction(state, { type: 'ROLL_DICE' }).state;
    expect(state.phase).toBe('MAIN');

    // Cannot play Year of Plenty because Knight was already played this turn!
    expect(() =>
      applyAction(state, {
        type: 'PLAY_DEV_CARD',
        card: 'year_of_plenty',
        resource1: 'ore',
        resource2: 'ore',
      }),
    ).toThrow();

    // Buy a dev card (gets 'victory_point' from top of deck)
    const beforeVisible = getVisibleVP(state, 0);
    const beforeTotal = getTotalVP(state, 0);
    state = applyAction(state, { type: 'BUY_DEV_CARD' }).state;
    expect(getVisibleVP(state, 0)).toBe(beforeVisible);
    expect(getTotalVP(state, 0)).toBe(beforeTotal + 1);

    // End turn -> Player 1's turn, buy the 'knight' and verify cannot play on same turn
    state = applyAction(state, { type: 'END_TURN' }).state;
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.turnNumber).toBe(2);
    state.rngState = findSeedForRoll((d1, d2) => d1 + d2 !== 7);
    state = applyAction(state, { type: 'ROLL_DICE' }).state;
    state.players[1].resources = emptyBundle({ wool: 1, grain: 1, ore: 1 });
    state = applyAction(state, { type: 'BUY_DEV_CARD' }).state; // draws 'knight' with boughtTurn = 2
    expect(() => applyAction(state, { type: 'PLAY_DEV_CARD', card: 'knight' })).toThrow();
  });

  it('wins immediately on own turn only, never on opponent turn when gaining Longest Road', () => {
    let state = createInitialState(makeConfig(3, 5));
    // Build a clean custom board state in MAIN on Player 1's turn
    state.phase = 'MAIN';
    state.currentPlayerIndex = 1;
    state.turnNumber = 10;

    // Player 0 has a 6-road chain and holds Longest Road (length 6)
    // Find a 6-edge chain where vertex at index 3 has degree 3 (so Player 1 can connect a road to it)
    const path0: number[] = [];
    const used = new Set<number>();
    function dfs6(v: number): boolean {
      if (path0.length === 7) {
        return state.board.vertices[path0[3]].edgeIds.length === 3;
      }
      for (const eid of state.board.vertices[v].edgeIds) {
        if (used.has(eid)) continue;
        const e = state.board.edges[eid];
        const nv = e.vertexIds[0] === v ? e.vertexIds[1] : e.vertexIds[0];
        if (path0.includes(nv)) continue;
        used.add(eid);
        path0.push(nv);
        if (dfs6(nv)) return true;
        path0.pop();
        used.delete(eid);
      }
      return false;
    }
    for (const v of state.board.vertices) {
      path0.push(v.id);
      if (dfs6(v.id)) break;
      path0.pop();
    }
    for (let i = 0; i < 6; i++) {
      const e = state.board.edges.find(
        (ed) =>
          (ed.vertexIds[0] === path0[i] && ed.vertexIds[1] === path0[i + 1]) ||
          (ed.vertexIds[0] === path0[i + 1] && ed.vertexIds[1] === path0[i]),
      )!;
      e.roadPlayerId = 0;
    }
    state.longestRoadHolder = 0;
    state.longestRoadLength = 6;
    state.longestRoadLengths = [6, 0, 5];

    // Player 2 has 5 roads (away from path0) and 8 visible VP (4 cities = 8 VP)
    const excluded = new Set(path0);
    const path2: number[] = [];
    function dfs5(v: number): boolean {
      if (path2.length === 6) return true;
      for (const eid of state.board.vertices[v].edgeIds) {
        const e = state.board.edges[eid];
        const nv = e.vertexIds[0] === v ? e.vertexIds[1] : e.vertexIds[0];
        if (excluded.has(nv) || path2.includes(nv)) continue;
        path2.push(nv);
        if (dfs5(nv)) return true;
        path2.pop();
      }
      return false;
    }
    for (const v of state.board.vertices) {
      if (excluded.has(v.id)) continue;
      path2.push(v.id);
      if (dfs5(v.id)) break;
      path2.pop();
    }
    for (let i = 0; i < 5; i++) {
      const e = state.board.edges.find(
        (ed) =>
          (ed.vertexIds[0] === path2[i] && ed.vertexIds[1] === path2[i + 1]) ||
          (ed.vertexIds[0] === path2[i + 1] && ed.vertexIds[1] === path2[i]),
      )!;
      e.roadPlayerId = 2;
    }
    // Give Player 2 four cities (spacing >= 2)
    let citiesPlaced = 0;
    for (const v of state.board.vertices) {
      if (citiesPlaced === 4) break;
      if (v.id === path0[3]) continue;
      if (v.adjacentVertexIds.some((av) => state.board.vertices[av].building !== null || av === path0[3])) {
        continue;
      }
      v.building = { playerId: 2, kind: 'city' };
      state.players[2].remainingPieces.city -= 1;
      citiesPlaced += 1;
    }
    expect(getTotalVP(state, 2)).toBe(8);

    // Player 1 has a road leading to path0[3] and resources to settle at path0[3]
    const splitV = path0[3];
    const thirdEdgeId = state.board.vertices[splitV].edgeIds.find(
      (eid) => state.board.edges[eid].roadPlayerId === null,
    )!;
    state.board.edges[thirdEdgeId].roadPlayerId = 1;
    state.players[1].resources = emptyBundle({ lumber: 1, brick: 1, wool: 1, grain: 1 });

    // Player 1 builds settlement at path0[3], cutting Player 0's road (3+3) -> Player 2 becomes sole Longest Road holder (10 VP)!
    state = applyAction(state, { type: 'BUILD_SETTLEMENT', vertexId: splitV }).state;
    expect(state.longestRoadHolder).toBe(2);
    expect(getTotalVP(state, 2)).toBe(10);
    // Still Player 1's turn -> Player 2 MUST NOT win on Player 1's turn!
    expect(state.winnerId).toBeNull();
    expect(state.phase).toBe('MAIN');

    // Player 1 ends turn -> now it's Player 2's turn -> Player 2 wins immediately!
    state = applyAction(state, { type: 'END_TURN' }).state;
    expect(state.phase).toBe('GAME_OVER');
    expect(state.winnerId).toBe(2);
  });

  it('test_bank_scarcity_single_vs_multiple_recipients', () => {
    const base = createInitialState(makeConfig(3, 1));
    // Find an ore hex with a rolled number (not 7)
    const oreHex = base.board.hexes.find((h) => h.terrain === 'ore' && h.number !== null)!;
    const targetNum = oreHex.number!;
    const vA = oreHex.vertexIds[0];
    const vB = oreHex.vertexIds[2]; // non-adjacent on same hex!

    // Case 1: Bank has 1 ore left; 2 players each have a settlement (owed 1 ore each) -> neither gets ore
    {
      const s = structuredClone(base);
      s.phase = 'PRE_ROLL';
      s.currentPlayerIndex = 0;
      s.turnNumber = 1;
      s.bank.ore = 1;
      s.board.vertices[vA].building = { playerId: 0, kind: 'settlement' };
      s.board.vertices[vB].building = { playerId: 1, kind: 'settlement' };
      s.rngState = findSeedForRoll((d1, d2) => d1 + d2 === targetNum);

      const next = applyAction(s, { type: 'ROLL_DICE' }).state;
      expect(next.players[0].resources.ore).toBe(0);
      expect(next.players[1].resources.ore).toBe(0);
      expect(next.bank.ore).toBe(1);
    }

    // Case 2: Bank has 1 ore left; 1 player has a city (owed 2 ore) -> receives the 1 remaining ore
    {
      const s = structuredClone(base);
      s.phase = 'PRE_ROLL';
      s.currentPlayerIndex = 0;
      s.turnNumber = 1;
      s.bank.ore = 1;
      s.board.vertices[vA].building = { playerId: 0, kind: 'city' };
      s.rngState = findSeedForRoll((d1, d2) => d1 + d2 === targetNum);

      const next = applyAction(s, { type: 'ROLL_DICE' }).state;
      expect(next.players[0].resources.ore).toBe(1);
      expect(next.bank.ore).toBe(0);
    }
  });

  it('test_road_building_with_one_or_zero_remaining_roads', () => {
    const base = completeSnakeSetup(createInitialState(makeConfig(3, 12)));

    // Case 1: 1 road remaining in pool
    {
      let s = structuredClone(base);
      s.phase = 'MAIN';
      s.turnNumber = 2;
      s.players[0].devCards.push({ type: 'road_building', boughtTurn: 1 });
      s.players[0].remainingPieces.road = 1;

      s = applyAction(s, { type: 'PLAY_DEV_CARD', card: 'road_building' }).state;
      expect(s.phase).toBe('ROAD_BUILDING');
      expect(s.roadBuildingRemaining).toBe(1);

      const legalRoads = getLegalActions(s);
      expect(legalRoads.length).toBeGreaterThan(0);
      expect(legalRoads.every((a) => a.type === 'BUILD_ROAD')).toBe(true);

      s = applyAction(s, legalRoads[0]).state;
      expect(s.players[0].remainingPieces.road).toBe(0);
      expect(s.roadBuildingRemaining).toBe(0);
      expect(s.phase).toBe('MAIN');
    }

    // Case 2: 0 roads remaining in pool -> transitions straight back to MAIN
    {
      let s = structuredClone(base);
      s.phase = 'MAIN';
      s.turnNumber = 2;
      s.players[0].devCards.push({ type: 'road_building', boughtTurn: 1 });
      s.players[0].remainingPieces.road = 0;

      s = applyAction(s, { type: 'PLAY_DEV_CARD', card: 'road_building' }).state;
      expect(s.phase).toBe('MAIN');
      expect(s.roadBuildingRemaining).toBe(0);
      expect(s.devCardPlayedThisTurn).toBe(true);
    }

    // Case 3: 0 legal road edges left (blocked by opponent settlements) -> stays/returns straight to MAIN
    {
      let s = createInitialState(makeConfig(3, 12));
      s.phase = 'MAIN';
      s.turnNumber = 2;
      s.players[0].devCards.push({ type: 'road_building', boughtTurn: 1 });
      s.players[0].remainingPieces.road = 2;
      // Place 1 settlement for player 0 at vertex 0, and block all its adjacent vertices with opponent settlements
      // Wait: if opponent is on adjacent vertex, distance rule wouldn't normally happen, OR all incident edges are already occupied by opponent roads!
      const v0 = s.board.vertices[0];
      v0.building = { playerId: 0, kind: 'settlement' };
      for (const eid of v0.edgeIds) {
        s.board.edges[eid].roadPlayerId = 1;
      }

      s = applyAction(s, { type: 'PLAY_DEV_CARD', card: 'road_building' }).state;
      expect(s.phase).toBe('MAIN');
      expect(s.roadBuildingRemaining).toBe(0);
    }
  });

  it('handles roll 7: >7 discard floor(total/2), robber must move to different hex, steals from adjacent opponent or skips STEAL', () => {
    let state = createInitialState(makeConfig(3, 3));
    state.phase = 'PRE_ROLL';
    state.currentPlayerIndex = 0;
    state.turnNumber = 1;

    // Player 0 has 9 cards (must discard 4), Player 1 has 7 cards (no discard), Player 2 has 8 cards (must discard 4)
    state.players[0].resources = emptyBundle({ lumber: 5, brick: 4 });
    state.players[1].resources = emptyBundle({ wool: 7 });
    state.players[2].resources = emptyBundle({ grain: 4, ore: 4 });

    // Place Player 1 settlement on hex 0 and Player 2 settlement on hex 0 (both have >=1 card -> 2 victims -> STEAL)
    const hex0 = state.board.hexes.find((h) => h.id !== state.robberHexId)!;
    state.board.vertices[hex0.vertexIds[0]].building = { playerId: 1, kind: 'settlement' };
    state.board.vertices[hex0.vertexIds[2]].building = { playerId: 2, kind: 'settlement' };

    state.rngState = findSeedForRoll((d1, d2) => d1 + d2 === 7);
    state = applyAction(state, { type: 'ROLL_DICE' }).state;

    expect(state.phase).toBe('DISCARD');
    expect(state.pendingDiscardPlayerIds).toEqual([0, 2]);

    // Wrong discard count rejected
    expect(() =>
      applyAction(state, {
        type: 'DISCARD_RESOURCES',
        playerId: 0,
        resources: emptyBundle({ lumber: 3 }),
      }),
    ).toThrow();

    // Valid discards return cards to bank
    state = applyAction(state, {
      type: 'DISCARD_RESOURCES',
      playerId: 0,
      resources: emptyBundle({ lumber: 2, brick: 2 }),
    }).state;
    expect(state.phase).toBe('DISCARD');
    expect(state.pendingDiscardPlayerIds).toEqual([2]);

    state = applyAction(state, {
      type: 'DISCARD_RESOURCES',
      playerId: 2,
      resources: emptyBundle({ grain: 2, ore: 2 }),
    }).state;
    expect(state.phase).toBe('MOVE_ROBBER');

    // Cannot keep robber on same hex
    expect(() => applyAction(state, { type: 'MOVE_ROBBER', hexId: state.robberHexId })).toThrow();

    // Move robber to hex0 (2 eligible victims -> enters STEAL)
    state = applyAction(state, { type: 'MOVE_ROBBER', hexId: hex0.id }).state;
    expect(state.phase).toBe('STEAL');
    expect(state.robberHexId).toBe(hex0.id);

    const p0Before = totalCards(state.players[0].resources);
    const p2Before = totalCards(state.players[2].resources);
    state = applyAction(state, { type: 'STEAL_CARD', victimId: 2 }).state;
    expect(totalCards(state.players[0].resources)).toBe(p0Before + 1);
    expect(totalCards(state.players[2].resources)).toBe(p2Before - 1);
    expect(state.phase).toBe('MAIN');

    // Verify Knight CAN be played in MAIN and returns to MAIN after moving robber
    state.players[0].devCards.push({ type: 'knight', boughtTurn: 0 });
    state.players[0].devCards.push({ type: 'year_of_plenty', boughtTurn: 0 });
    expect(
      getLegalActions(state).some((a) => a.type === 'PLAY_DEV_CARD' && a.card === 'knight'),
    ).toBe(true);

    const emptyHex = state.board.hexes.find(
      (h) => h.id !== state.robberHexId && h.vertexIds.every((vid) => state.board.vertices[vid].building === null),
    )!;
    state = applyAction(state, { type: 'PLAY_DEV_CARD', card: 'knight' }).state;
    expect(state.phase).toBe('MOVE_ROBBER');
    expect(state.devCardPlayedThisTurn).toBe(true);
    state = applyAction(state, { type: 'MOVE_ROBBER', hexId: emptyHex.id }).state;
    expect(state.phase).toBe('MAIN');

    // Cannot play a second dev card on the same turn after playing Knight in MAIN
    expect(() =>
      applyAction(state, {
        type: 'PLAY_DEV_CARD',
        card: 'year_of_plenty',
        resource1: 'ore',
        resource2: 'ore',
      }),
    ).toThrow();

    // Still cannot play a Knight bought on the same turn
    state.devCardPlayedThisTurn = false;
    state.players[0].devCards.push({ type: 'knight', boughtTurn: state.turnNumber });
    expect(() => applyAction(state, { type: 'PLAY_DEV_CARD', card: 'knight' })).toThrow();

    // Also test Knight played in PRE_ROLL returns to PRE_ROLL
    const anotherEmptyHex = state.board.hexes.find(
      (h) =>
        h.id !== state.robberHexId &&
        h.id !== emptyHex.id &&
        h.vertexIds.every((vid) => state.board.vertices[vid].building === null),
    )!;
    state.phase = 'PRE_ROLL';
    state.players[0].devCards.push({ type: 'knight', boughtTurn: 0 });
    state = applyAction(state, { type: 'PLAY_DEV_CARD', card: 'knight' }).state;
    expect(state.phase).toBe('MOVE_ROBBER');
    state = applyAction(state, { type: 'MOVE_ROBBER', hexId: anotherEmptyHex.id }).state;
    expect(state.phase).toBe('PRE_ROLL');
  });

  it('supports maritime trades (4:1, 3:1, 2:1) and validates domestic EXECUTE_TRADE', () => {
    let state = createInitialState(makeConfig(3, 9));
    state.phase = 'MAIN';
    state.turnNumber = 1;
    state.currentPlayerIndex = 0;

    // Default 4:1 rate
    expect(getPlayerHarborRate(state, 0, 'lumber')).toBe(4);
    state.players[0].resources = emptyBundle({ lumber: 4 });
    state = applyAction(state, {
      type: 'MARITIME_TRADE',
      give: 'lumber',
      giveCount: 4,
      receive: 'ore',
    }).state;
    expect(state.players[0].resources).toEqual(emptyBundle({ ore: 1 }));
    expect(state.bank.lumber).toBe(BANK_INITIAL_COUNT + 4);
    expect(state.bank.ore).toBe(BANK_INITIAL_COUNT - 1);

    // 3:1 generic harbor
    const genericHarbor = state.board.harbors.find((h) => h.type === 'generic')!;
    state.board.vertices[genericHarbor.vertexIds[0]].building = { playerId: 0, kind: 'settlement' };
    expect(getPlayerHarborRate(state, 0, 'brick')).toBe(3);
    state.players[0].resources = emptyBundle({ brick: 3 });
    state = applyAction(state, {
      type: 'MARITIME_TRADE',
      give: 'brick',
      giveCount: 3,
      receive: 'grain',
    }).state;
    expect(state.players[0].resources).toEqual(emptyBundle({ grain: 1 }));

    // 2:1 specific harbor
    const woolHarbor = state.board.harbors.find((h) => h.type === 'wool')!;
    state.board.vertices[woolHarbor.vertexIds[0]].building = { playerId: 0, kind: 'settlement' };
    expect(getPlayerHarborRate(state, 0, 'wool')).toBe(2);
    expect(getPlayerHarborRate(state, 0, 'ore')).toBe(3);
    state.players[0].resources = emptyBundle({ wool: 2 });
    state = applyAction(state, {
      type: 'MARITIME_TRADE',
      give: 'wool',
      giveCount: 2,
      receive: 'lumber',
    }).state;
    expect(state.players[0].resources).toEqual(emptyBundle({ lumber: 1 }));

    // Domestic EXECUTE_TRADE validation
    state.players[0].resources = emptyBundle({ lumber: 2, brick: 1 });
    state.players[1].resources = emptyBundle({ ore: 2, lumber: 1 });

    // Duplicate resource on both sides rejected
    expect(() =>
      applyAction(state, {
        type: 'EXECUTE_TRADE',
        partnerId: 1,
        give: emptyBundle({ lumber: 1 }),
        want: emptyBundle({ lumber: 1 }),
      }),
    ).toThrow();

    // Insufficient funds rejected
    expect(() =>
      applyAction(state, {
        type: 'EXECUTE_TRADE',
        partnerId: 1,
        give: emptyBundle({ brick: 2 }),
        want: emptyBundle({ ore: 1 }),
      }),
    ).toThrow();

    // Valid domestic trade executes
    state = applyAction(state, {
      type: 'EXECUTE_TRADE',
      partnerId: 1,
      give: emptyBundle({ lumber: 2 }),
      want: emptyBundle({ ore: 1 }),
    }).state;
    expect(state.players[0].resources).toEqual(emptyBundle({ brick: 1, ore: 1 }));
    expect(state.players[1].resources).toEqual(emptyBundle({ lumber: 3, ore: 1 }));

    // Both sides empty still rejected
    expect(() =>
      applyAction(state, {
        type: 'EXECUTE_TRADE',
        partnerId: 1,
        give: emptyBundle(),
        want: emptyBundle(),
      }),
    ).toThrow();

    // One-sided transfers (give-only and want-only) execute cleanly
    state = applyAction(state, {
      type: 'EXECUTE_TRADE',
      partnerId: 1,
      give: emptyBundle({ brick: 1 }),
      want: emptyBundle(),
    }).state;
    expect(state.players[0].resources).toEqual(emptyBundle({ ore: 1 }));
    expect(state.players[1].resources).toEqual(emptyBundle({ lumber: 3, brick: 1, ore: 1 }));

    state = applyAction(state, {
      type: 'EXECUTE_TRADE',
      partnerId: 1,
      give: emptyBundle(),
      want: emptyBundle({ lumber: 1 }),
    }).state;
    expect(state.players[0].resources).toEqual(emptyBundle({ lumber: 1, ore: 1 }));
    expect(state.players[1].resources).toEqual(emptyBundle({ lumber: 2, brick: 1, ore: 1 }));
  });

  it('executes Year of Plenty, Monopoly, City upgrade piece return, and Largest Army takeover', () => {
    let state = createInitialState(makeConfig(3, 15));
    state.phase = 'MAIN';
    state.turnNumber = 3;
    state.currentPlayerIndex = 0;

    // Year of Plenty respecting bank balance
    state.players[0].devCards.push({ type: 'year_of_plenty', boughtTurn: 1 });
    state.bank.ore = 1;
    // Requesting 2 ore when bank only has 1 ore should fail
    expect(() =>
      applyAction(state, {
        type: 'PLAY_DEV_CARD',
        card: 'year_of_plenty',
        resource1: 'ore',
        resource2: 'ore',
      }),
    ).toThrow();

    state = applyAction(state, {
      type: 'PLAY_DEV_CARD',
      card: 'year_of_plenty',
      resource1: 'ore',
      resource2: 'grain',
    }).state;
    expect(state.players[0].resources.ore).toBe(1);
    expect(state.players[0].resources.grain).toBe(1);
    expect(state.bank.ore).toBe(0);

    // Next turn: Monopoly transfers all matching opponent cards
    state = applyAction(state, { type: 'END_TURN' }).state; // turn 4, player 1
    state.rngState = findSeedForRoll((d1, d2) => d1 + d2 !== 7);
    state = applyAction(state, { type: 'ROLL_DICE' }).state;
    state.players[0].resources = emptyBundle({ wool: 3 });
    state.players[2].resources = emptyBundle({ wool: 2, brick: 1 });
    state.players[1].devCards.push({ type: 'monopoly', boughtTurn: 1 });

    state = applyAction(state, {
      type: 'PLAY_DEV_CARD',
      card: 'monopoly',
      resource: 'wool',
    }).state;
    expect(state.players[1].resources.wool).toBe(5);
    expect(state.players[0].resources.wool).toBe(0);
    expect(state.players[2].resources.wool).toBe(0);
    expect(state.players[2].resources.brick).toBe(1);

    // City upgrade returns settlement piece to remainingPieces.settlement
    state.board.vertices[0].building = { playerId: 1, kind: 'settlement' };
    state.players[1].remainingPieces.settlement = 4;
    state.players[1].resources = emptyBundle({ grain: 2, ore: 3 });
    state = applyAction(state, { type: 'BUILD_CITY', vertexId: 0 }).state;
    expect(state.board.vertices[0].building).toEqual({ playerId: 1, kind: 'city' });
    expect(state.players[1].remainingPieces.settlement).toBe(5);
    expect(state.players[1].remainingPieces.city).toBe(PIECE_LIMITS.city - 1);

    // Largest Army: >=3 knights, strictly greater takeover
    state.players[0].playedKnights = 2;
    state.players[0].devCards.push({ type: 'knight', boughtTurn: 1 });
    state.players[1].playedKnights = 3;
    state.players[1].devCards.push({ type: 'knight', boughtTurn: 1 });

    // Player 0 plays 3rd knight on turn 5 -> takes Largest Army
    state = applyAction(state, { type: 'END_TURN' }).state; // player 2
    state.rngState = findSeedForRoll((d1, d2) => d1 + d2 !== 7);
    state = applyAction(state, { type: 'ROLL_DICE' }).state;
    state = applyAction(state, { type: 'END_TURN' }).state; // player 0
    state = applyAction(state, { type: 'PLAY_DEV_CARD', card: 'knight' }).state;
    expect(state.largestArmyHolder).toBe(0);
    expect(state.largestArmySize).toBe(3);

    // Move robber, roll, end turn -> Player 1 plays 4th knight (3 -> 4) -> takes Largest Army!
    const safeHex = state.board.hexes.find(
      (h) => h.id !== state.robberHexId && h.vertexIds.every((vid) => state.board.vertices[vid].building === null),
    )!;
    state = applyAction(state, { type: 'MOVE_ROBBER', hexId: safeHex.id }).state;
    state.rngState = findSeedForRoll((d1, d2) => d1 + d2 !== 7);
    state = applyAction(state, { type: 'ROLL_DICE' }).state;
    state = applyAction(state, { type: 'END_TURN' }).state; // player 1
    state = applyAction(state, { type: 'PLAY_DEV_CARD', card: 'knight' }).state;
    expect(state.players[1].playedKnights).toBe(4);
    expect(state.largestArmyHolder).toBe(1);
    expect(state.largestArmySize).toBe(4);
  });

  it('blocks road extension past opponent settlement, auto-steals when 1 victim, and preserves immutability', () => {
    const state = createInitialState(makeConfig(3, 21));
    state.phase = 'MAIN';
    state.turnNumber = 2;
    state.currentPlayerIndex = 0;

    // Pick a vertex vMid with 2+ edges; place opponent settlement at vMid and player 0 road on edge 0
    const vMid = state.board.vertices.find((v) => v.edgeIds.length === 3)!;
    vMid.building = { playerId: 1, kind: 'settlement' };
    const roadEdge0 = vMid.edgeIds[0];
    const blockedEdge1 = vMid.edgeIds[1];
    state.board.edges[roadEdge0].roadPlayerId = 0;
    state.players[0].resources = emptyBundle({ lumber: 1, brick: 1 });

    // Player 0 cannot build on blockedEdge1 because opponent settlement sits at vMid
    expect(() => applyAction(state, { type: 'BUILD_ROAD', edgeId: blockedEdge1 })).toThrow();
    const legalRoads = getLegalActions(state).filter((a) => a.type === 'BUILD_ROAD');
    expect(legalRoads.some((a) => a.type === 'BUILD_ROAD' && a.edgeId === blockedEdge1)).toBe(false);

    // Test auto-steal when 1 opponent with cards is on target robber hex + immutability (Knight in PRE_ROLL)
    const targetHex = state.board.hexes.find(
      (h) => h.id !== state.robberHexId && h.vertexIds.includes(vMid.id),
    )!;
    state.phase = 'PRE_ROLL';
    state.players[1].resources = emptyBundle({ ore: 2 });
    state.players[0].devCards.push({ type: 'knight', boughtTurn: 1 });

    const snapshot = JSON.stringify(state);
    const afterKnight = applyAction(state, { type: 'PLAY_DEV_CARD', card: 'knight' }).state;
    expect(JSON.stringify(state)).toBe(snapshot); // input state untouched

    const afterMove = applyAction(afterKnight, { type: 'MOVE_ROBBER', hexId: targetHex.id });
    expect(afterMove.state.phase).toBe('PRE_ROLL');
    expect(afterMove.state.players[1].resources.ore).toBe(1);
    expect(afterMove.state.players[0].resources.ore).toBe(1);
    expect(afterMove.events.some((e) => e.type === 'CARD_STOLEN')).toBe(true);
  });

  it('rolls dice for turn order: highest first, ties re-roll, snake setup and turns follow that order', () => {
    const orders = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const config = { ...makeConfig(4, seed), rollForTurnOrder: true };
      const initial = createInitialState(config);
      const order = initial.turnOrder!;
      const rolls = initial.turnOrderRolls!;
      orders.add(order.join(','));

      expect([...order].sort()).toEqual([0, 1, 2, 3]);
      expect(initial.currentPlayerIndex).toBe(order[0]);

      // Opening round: every player rolls exactly once, and order respects opening sums
      const opening = rolls.filter((r) => r.round === 0);
      expect(opening.map((r) => r.playerId).sort()).toEqual([0, 1, 2, 3]);
      const openingSum = new Map(opening.map((r) => [r.playerId, r.d1 + r.d2]));
      for (let i = 0; i + 1 < order.length; i++) {
        expect(openingSum.get(order[i])!).toBeGreaterThanOrEqual(openingSum.get(order[i + 1])!);
      }

      // Snake setup follows rolled order, then first turn goes to order[0]
      let state = initial;
      const seen: number[] = [];
      while (state.phase === 'SETUP_SETTLEMENT' || state.phase === 'SETUP_ROAD') {
        if (state.phase === 'SETUP_SETTLEMENT') seen.push(state.currentPlayerIndex);
        state = applyAction(state, getLegalActions(state)[0]).state;
      }
      expect(seen).toEqual([...order, ...[...order].reverse()]);
      expect(state.currentPlayerIndex).toBe(order[0]);

      state.rngState = findSeedForRoll((d1, d2) => d1 + d2 !== 7);
      state = applyAction(state, { type: 'ROLL_DICE' }).state;
      state = applyAction(state, { type: 'END_TURN' }).state;
      expect(state.currentPlayerIndex).toBe(order[1]);
    }
    // Order genuinely varies between matches
    expect(orders.size).toBeGreaterThan(5);
  });
});
