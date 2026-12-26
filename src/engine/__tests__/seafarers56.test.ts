import { describe, expect, it } from 'vitest';
import { chooseBotAction } from '../ai.ts';
import { buildSeafarersGeometry, SEAFARERS_ROW_Q_RANGES } from '../geometry.ts';
import { buildPublicView } from '../publicView.ts';
import { createRng } from '../rng.ts';
import { applyAction, createInitialState, getLegalActions } from '../rules.ts';
import { executePirateFleetMoveAndRaids } from '../seafarersRules.ts';
import {
  generateSeafarersBoard,
  getSeafarersFrameSize,
  SEAFARERS_SCENARIO_ORDER,
} from '../seafarersScenarios.ts';
import {
  BASE_PLAYER_COLORS,
  EXPANSION_PLAYER_COLORS,
  getAllowedColorsForBoardMode,
  getBankInitialCount,
  getDevDeckInitialSize,
  isExpansion56BoardMode,
  isSeafarersBoardMode,
  resolveBoardMode,
  type GameEvent,
  type PlayerConfig,
  type SeafarersScenarioId,
} from '../types.ts';

function makePlayers(count: 5 | 6): PlayerConfig[] {
  return Array.from({ length: count }, (_, i) => ({
    name: `Bot ${i + 1}`,
    color: EXPANSION_PLAYER_COLORS[i],
    isHuman: false,
    difficulty: 'medium',
  }));
}

describe('Seafarers 5–6 Player Extension', () => {
  it('resolves board modes, colors, bank size, and dev deck size cleanly', () => {
    expect(resolveBoardMode('base', 4)).toBe('base');
    expect(resolveBoardMode('base', 5)).toBe('expansion_5_6');
    expect(resolveBoardMode('seafarers', 4)).toBe('seafarers');
    expect(resolveBoardMode('seafarers', 5)).toBe('seafarers_5_6');
    expect(resolveBoardMode('seafarers', 6)).toBe('seafarers_5_6');

    expect(isSeafarersBoardMode('seafarers')).toBe(true);
    expect(isSeafarersBoardMode('seafarers_5_6')).toBe(true);
    expect(isSeafarersBoardMode('expansion_5_6')).toBe(false);

    expect(isExpansion56BoardMode('expansion_5_6')).toBe(true);
    expect(isExpansion56BoardMode('seafarers_5_6')).toBe(true);
    expect(isExpansion56BoardMode('seafarers')).toBe(false);

    expect(getAllowedColorsForBoardMode('seafarers')).toEqual(BASE_PLAYER_COLORS);
    expect(getAllowedColorsForBoardMode('seafarers_5_6')).toEqual(EXPANSION_PLAYER_COLORS);
    expect(getBankInitialCount('seafarers_5_6')).toBe(24);
    expect(getDevDeckInitialSize('seafarers_5_6')).toBe(34);
  });

  it('defines valid 56- and 63-hex row geometries', () => {
    const r56 = SEAFARERS_ROW_Q_RANGES[56];
    expect(r56.map(([, qMin, qMax]) => qMax - qMin + 1)).toEqual([7, 8, 9, 8, 9, 8, 7]);
    expect(r56.reduce((s, [, qMin, qMax]) => s + (qMax - qMin + 1), 0)).toBe(56);
    expect(buildSeafarersGeometry(56).hexes).toHaveLength(56);

    const r63 = SEAFARERS_ROW_Q_RANGES[63];
    expect(r63.map(([, qMin, qMax]) => qMax - qMin + 1)).toEqual([8, 9, 10, 9, 10, 9, 8]);
    expect(r63.reduce((s, [, qMin, qMax]) => s + (qMax - qMin + 1), 0)).toBe(63);
    expect(buildSeafarersGeometry(63).hexes).toHaveLength(63);
  });

  it('generates all 9 official 5–6 scenario boards with verified PDF counts', () => {
    const expectedFrames: Record<SeafarersScenarioId, 56 | 63> = {
      heading_for_new_shores: 56,
      four_islands: 56,
      fog_islands: 56,
      through_the_desert: 63,
      forgotten_tribe: 63,
      cloth_for_catan: 56,
      pirate_islands: 63,
      wonders_of_catan: 63,
      new_world: 63,
    };

    for (const scenarioId of SEAFARERS_SCENARIO_ORDER) {
      expect(getSeafarersFrameSize(scenarioId, 6)).toBe(expectedFrames[scenarioId]);
      const board = generateSeafarersBoard(
        { scenarioId, mapVariant: 'official', newWorldGoldRivers: true },
        6,
        12345,
      );
      expect(board.boardMode).toBe('seafarers_5_6');
      expect(board.hexes).toHaveLength(expectedFrames[scenarioId]);
      if (scenarioId !== 'forgotten_tribe') {
        expect(board.harbors.length).toBeGreaterThanOrEqual(8);
      }

      if (scenarioId === 'heading_for_new_shores') {
        expect(board.harbors).toHaveLength(11);
      }
      if (scenarioId === 'four_islands') {
        // Six Islands: 32 land, 24 sea, no desert/gold, 11 harbors
        expect(board.harbors).toHaveLength(11);
        expect(board.hexes.filter((h) => h.terrain === 'sea')).toHaveLength(24);
        expect(board.hexes.filter((h) => h.terrain === 'desert')).toHaveLength(0);
        expect(board.hexes.filter((h) => h.terrain === 'gold')).toHaveLength(0);
      }
      if (scenarioId === 'fog_islands') {
        expect(board.harbors).toHaveLength(11);
        expect(board.hexes.filter((h) => h.terrain === 'fog')).toHaveLength(18);
        expect(board.fogNumberDeck).toHaveLength(14);
      }
      if (scenarioId === 'through_the_desert') {
        expect(board.harbors).toHaveLength(11);
        expect(board.hexes.filter((h) => h.terrain === 'desert')).toHaveLength(5);
      }
      if (scenarioId === 'forgotten_tribe') {
        // All 8 harbors in S5 5–6 start as tribe gifts on outer islets
        expect(board.harbors).toHaveLength(0);
        expect(board.vertices.filter((v) => v.tribeGift?.kind === 'harbor')).toHaveLength(8);
        expect(board.vertices.filter((v) => v.tribeGift?.kind === 'vp')).toHaveLength(10);
        expect(board.vertices.filter((v) => v.tribeGift?.kind === 'dev_card')).toHaveLength(6);
      }
      if (scenarioId === 'cloth_for_catan') {
        expect(board.harbors).toHaveLength(11);
        const villages = board.vertices.filter((v) => v.nativeVillage);
        expect(villages).toHaveLength(12);
        const totalVillageCloth = villages.reduce(
          (sum, v) => sum + (v.nativeVillage?.clothRemaining ?? 0),
          0,
        );
        expect(totalVillageCloth).toBe(60);
        expect(board.clothReserve).toBe(10);
      }
      if (scenarioId === 'pirate_islands') {
        expect(board.harbors).toHaveLength(9);
        expect(board.piratePatrolHexIds).toHaveLength(14);
        expect(board.pirateSafeHexIds?.length).toBe(1);
        expect(board.vertices.filter((v) => v.pirateFortress)).toHaveLength(6);

        // 5-player variant only activates 5 fortresses
        const b5 = generateSeafarersBoard(
          { scenarioId, mapVariant: 'official' },
          5,
          12345,
        );
        expect(b5.vertices.filter((v) => v.pirateFortress)).toHaveLength(5);
      }
      if (scenarioId === 'wonders_of_catan') {
        expect(board.harbors).toHaveLength(11);
        expect(board.wonders?.map((w) => w.id)).toEqual([
          'great_wall',
          'great_bridge',
          'lighthouse',
          'monument',
          'great_theater',
          'great_library',
          'castle',
        ]);
        expect(board.vertices.filter((v) => v.wonderSite === 'great_wall')).toHaveLength(5);
        expect(board.vertices.filter((v) => v.wonderSite === 'great_bridge')).toHaveLength(2);
        expect(board.vertices.filter((v) => v.wonderSite === 'lighthouse')).toHaveLength(2);
        expect(board.vertices.filter((v) => v.forbiddenSetup && !v.wonderSite)).toHaveLength(8);
      }
      if (scenarioId === 'new_world') {
        expect(board.harbors).toHaveLength(11);
        expect(board.hexes.filter((h) => h.terrain === 'sea')).toHaveLength(21);
        expect(board.hexes.filter((h) => h.terrain === 'desert')).toHaveLength(3);
      }
    }
  });

  it('generates valid random variants for all scenarios except fixed S7', () => {
    for (const scenarioId of SEAFARERS_SCENARIO_ORDER) {
      if (scenarioId === 'pirate_islands') continue;
      const board = generateSeafarersBoard(
        { scenarioId, mapVariant: 'random', newWorldGoldRivers: true },
        5,
        98765,
      );
      expect(board.boardMode).toBe('seafarers_5_6');
      expect(board.hexes).toHaveLength(getSeafarersFrameSize(scenarioId, 5));
    }
  });

  it('runs paired turns, bank 24, dev deck 34, and resets shipMovedThisTurn between FIRST and SECOND', () => {
    const state = createInitialState({
      players: makePlayers(6),
      mapPreset: 'classic',
      boardMode: 'seafarers_5_6',
      seafarers: { scenarioId: 'heading_for_new_shores', mapVariant: 'official' },
      seed: 4242,
      rollForTurnOrder: false,
    });
    expect(state.bank.lumber).toBe(24);
    expect(state.devDeck).toHaveLength(34);
    expect(state.primaryPlayerIndex).toBe(0);
    expect(state.secondaryPlayerIndex).toBe(3);

    // Move directly to MAIN FIRST turn to test turn transition & domestic trade gate
    state.phase = 'MAIN';
    state.pairedTurnStage = 'FIRST';
    state.currentPlayerIndex = state.primaryPlayerIndex!;
    state.shipMovedThisTurn = true;
    state.fortressAttackedThisTurn = true;

    const secondRes = applyAction(state, { type: 'END_TURN' });
    expect(secondRes.state.pairedTurnStage).toBe('SECOND');
    expect(secondRes.state.currentPlayerIndex).toBe(3);
    expect(secondRes.state.shipMovedThisTurn).toBe(false);
    expect(secondRes.state.fortressAttackedThisTurn).toBe(false);

    // SECOND player cannot execute domestic trade
    secondRes.state.players[3].resources.lumber = 4;
    secondRes.state.players[0].resources.brick = 2;
    expect(() =>
      applyAction(secondRes.state, {
        type: 'EXECUTE_TRADE',
        partnerId: 0,
        give: { lumber: 1, brick: 0, wool: 0, grain: 0, ore: 0 },
        want: { lumber: 0, brick: 1, wool: 0, grain: 0, ore: 0 },
      }),
    ).toThrow();

    // SECOND player CAN trade with bank
    const bankTrade = applyAction(secondRes.state, {
      type: 'MARITIME_TRADE',
      give: 'lumber',
      giveCount: 4,
      receive: 'brick',
    });
    expect(bankTrade.state.players[3].resources.brick).toBeGreaterThanOrEqual(1);

    // Ending SECOND advances to next pair (1 and 4)
    const nextPair = applyAction(bankTrade.state, { type: 'END_TURN' });
    expect(nextPair.state.pairedTurnStage).toBe('FIRST');
    expect(nextPair.state.primaryPlayerIndex).toBe(1);
    expect(nextPair.state.secondaryPlayerIndex).toBe(4);
    expect(nextPair.state.phase).toBe('PRE_ROLL');
  });

  it('supports claiming Lighthouse and Great Library Wonders in S8 5–6', () => {
    const state = createInitialState({
      players: makePlayers(6),
      mapPreset: 'classic',
      boardMode: 'seafarers_5_6',
      seafarers: { scenarioId: 'wonders_of_catan', mapVariant: 'official' },
      seed: 777,
      rollForTurnOrder: false,
    });
    state.phase = 'MAIN';
    state.pairedTurnStage = 'SECOND';
    state.currentPlayerIndex = 0;

    // Put 2 cities on player 0 -> eligible for great_library even on SECOND adapted turn
    const landVerts = state.board.vertices.filter((v) => !v.wonderSite && !v.forbiddenSetup);
    landVerts[0].building = { playerId: 0, kind: 'city' };
    landVerts[1].building = { playerId: 0, kind: 'city' };
    const claimLib = applyAction(state, { type: 'CLAIM_WONDER', wonderId: 'great_library' });
    expect(
      claimLib.state.board.wonders?.find((w) => w.id === 'great_library')?.claimedBy,
    ).toBe(0);

    // Put settlement on lighthouse strait site for player 1 -> eligible for lighthouse
    const lhVert = claimLib.state.board.vertices.find((v) => v.wonderSite === 'lighthouse')!;
    lhVert.building = { playerId: 1, kind: 'settlement' };
    claimLib.state.currentPlayerIndex = 1;
    const claimLh = applyAction(claimLib.state, { type: 'CLAIM_WONDER', wonderId: 'lighthouse' });
    expect(
      claimLh.state.board.wonders?.find((w) => w.id === 'lighthouse')?.claimedBy,
    ).toBe(1);
  });

  it('advances turn properly when attacking pirate fortress on SECOND adapted turn and skips raids on safe hex', () => {
    const state = createInitialState({
      players: makePlayers(6),
      mapPreset: 'classic',
      boardMode: 'seafarers_5_6',
      seafarers: { scenarioId: 'pirate_islands', mapVariant: 'official' },
      seed: 555,
      rollForTurnOrder: false,
    });
    expect(state.board.pirateSafeHexIds?.length).toBe(1);
    const safeHexId = state.board.pirateSafeHexIds![0];
    const loop = state.board.piratePatrolHexIds!;
    const safeIdx = loop.indexOf(safeHexId);
    expect(safeIdx).toBeGreaterThanOrEqual(0);

    // Place a player settlement adjacent to the safe hex, position fleet 1 step before it, roll lower die = 1
    const safeHex = state.board.hexes[safeHexId];
    const safeVert = state.board.vertices[safeHex.vertexIds[0]];
    safeVert.building = { playerId: 0, kind: 'settlement' };
    state.players[0].resources.lumber = 2;
    state.pirateHexId = loop[(safeIdx - 1 + loop.length) % loop.length];

    const raidEvents: GameEvent[] = [];
    executePirateFleetMoveAndRaids(state, 1, 4, raidEvents);
    expect(state.pirateHexId).toBe(safeHexId);
    expect(raidEvents.filter((e) => e.type === 'PIRATE_RAID')).toHaveLength(0);

    // Now test fortress attack on SECOND adapted turn advancing to next pair
    const fortressVert = state.board.vertices.find((v) => v.pirateFortress?.ownerPlayerId === 3)!;
    const adjEdge = state.board.edges.find((e) => e.id === fortressVert.edgeIds[0])!;
    adjEdge.shipPlayerId = 3;
    adjEdge.isWarship = true;
    const otherVid = adjEdge.vertexIds[0] === fortressVert.id ? adjEdge.vertexIds[1] : adjEdge.vertexIds[0];
    state.board.vertices[otherVid].building = { playerId: 3, kind: 'settlement' };

    state.phase = 'MAIN';
    state.pairedTurnStage = 'SECOND';
    state.primaryPlayerIndex = 0;
    state.secondaryPlayerIndex = 3;
    state.currentPlayerIndex = 3;
    state.fortressAttackedThisTurn = false;

    const legal = getLegalActions(state);
    const attackAction = legal.find((a) => a.type === 'ATTACK_PIRATE_FORTRESS');
    expect(attackAction).toBeDefined();

    const afterAttack = applyAction(state, attackAction!);
    expect(afterAttack.state.pairedTurnStage).toBe('FIRST');
    expect(afterAttack.state.primaryPlayerIndex).toBe(1);
    expect(afterAttack.state.secondaryPlayerIndex).toBe(4);
    expect(afterAttack.state.phase).toBe('PRE_ROLL');
  });

  it('runs bot simulations cleanly across representative 5–6 Seafarers scenarios', () => {
    const scenarios: SeafarersScenarioId[] = [
      'heading_for_new_shores',
      'four_islands',
      'fog_islands',
      'forgotten_tribe',
      'pirate_islands',
      'wonders_of_catan',
    ];
    for (const scenarioId of scenarios) {
      const rng = createRng(4096 + scenarioId.length);
      let state = createInitialState({
        players: makePlayers(6),
        mapPreset: 'classic',
        boardMode: 'seafarers_5_6',
        seafarers: { scenarioId, mapVariant: 'official' },
        seed: 2026 + scenarioId.length,
        rollForTurnOrder: false,
      });

      for (let step = 0; step < 120; step++) {
        if (state.phase === 'GAME_OVER') break;
        const actingPlayerId =
          state.phase === 'GOLD_PICK'
            ? Number(Object.keys(state.pendingGoldPicks ?? {})[0] ?? state.currentPlayerIndex)
            : state.phase === 'DISCARD'
              ? state.pendingDiscardPlayerIds[0] ?? state.currentPlayerIndex
              : state.currentPlayerIndex;
        const view = buildPublicView(state, actingPlayerId);
        const action = chooseBotAction(view, 'medium', rng);
        state = applyAction(state, action).state;
      }
      expect(state.board.boardMode).toBe('seafarers_5_6');
    }
  });
});
