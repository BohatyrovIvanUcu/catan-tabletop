import { describe, expect, it } from 'vitest';
import { chooseBotAction, createBotTurnTradeContext, proposeBotTrade } from '../ai.ts';
import { buildPublicView } from '../publicView.ts';
import { createRng } from '../rng.ts';
import { applyAction, createInitialState } from '../rules.ts';
import { sanitizeGameStateForViewer } from '../sanitize.ts';
import {
  EXPANSION_PLAYER_COLORS,
  RESOURCE_TYPES,
  type DevCardType,
  type GameConfig,
  type GameState,
  type MapPreset,
} from '../types.ts';

function makeExpansionConfig(
  playerCount: 5 | 6,
  seed: number,
  mapPreset: MapPreset = 'classic',
  rollForTurnOrder = false,
): GameConfig {
  return {
    boardMode: 'expansion_5_6',
    mapPreset,
    seed,
    rollForTurnOrder,
    players: Array.from({ length: playerCount }, (_, idx) => ({
      name: `P${idx + 1}`,
      color: EXPANSION_PLAYER_COLORS[idx],
      isHuman: false,
      difficulty: idx % 2 === 0 ? 'hard' : 'medium',
    })),
  };
}

function finishSetup(state: GameState): GameState {
  let cur = state;
  const rng = createRng(999);
  while (cur.phase === 'SETUP_SETTLEMENT' || cur.phase === 'SETUP_ROAD') {
    const view = buildPublicView(cur, cur.currentPlayerIndex);
    const action = chooseBotAction(view, 'medium', rng);
    cur = applyAction(cur, action).state;
  }
  return cur;
}

describe('CATAN 5–6 Player Extension (2025 Paired Players Edition)', () => {
  it('initializes bank (24/resource), dev deck (34 with exact counts), and 1 robber on first desert', () => {
    const state = createInitialState(makeExpansionConfig(6, 12345));

    for (const r of RESOURCE_TYPES) {
      expect(state.bank[r]).toBe(24);
    }

    expect(state.devDeck).toHaveLength(34);
    const counts: Record<DevCardType, number> = {
      knight: 0,
      victory_point: 0,
      road_building: 0,
      year_of_plenty: 0,
      monopoly: 0,
    };
    for (const card of state.devDeck) {
      counts[card] += 1;
    }
    expect(counts).toEqual({
      knight: 20,
      victory_point: 5,
      road_building: 3,
      year_of_plenty: 3,
      monopoly: 3,
    });

    expect(state.board.hexes).toHaveLength(30);
    expect(state.board.desertHexIds).toHaveLength(2);
    expect(state.robberHexId).toBe(state.board.desertHexId);
    expect(state.pairedTurnStage).toBe('FIRST');
    expect(state.primaryPlayerIndex).toBe(0);
    expect(state.secondaryPlayerIndex).toBe(3);

    // Rejects mismatched player counts for board modes
    expect(() =>
      createInitialState({
        ...makeExpansionConfig(6, 1),
        players: makeExpansionConfig(6, 1).players.slice(0, 4),
      }),
    ).toThrow(/5 or 6/);
    expect(() =>
      createInitialState({
        ...makeExpansionConfig(6, 1),
        boardMode: 'base',
      }),
    ).toThrow(/3 or 4/);
  });

  it('assigns Marker 1 and Marker 2 (3rd seat left) and rotates both clockwise for 5 and 6 players', () => {
    for (const count of [5, 6] as const) {
      let state = finishSetup(createInitialState(makeExpansionConfig(count, 42 + count)));
      expect(state.phase).toBe('PRE_ROLL');
      expect(state.turnNumber).toBe(1);
      expect(state.pairedTurnStage).toBe('FIRST');
      expect(state.primaryPlayerIndex).toBe(0);
      expect(state.secondaryPlayerIndex).toBe(3 % count);
      expect(state.currentPlayerIndex).toBe(0);

      for (let round = 0; round < count + 1; round++) {
        const expectedPrimary = round % count;
        const expectedSecondary = (round + 3) % count;

        expect(state.primaryPlayerIndex).toBe(expectedPrimary);
        expect(state.secondaryPlayerIndex).toBe(expectedSecondary);
        expect(state.currentPlayerIndex).toBe(expectedPrimary);
        expect(state.pairedTurnStage).toBe('FIRST');

        // Player 1 rolls & ends turn -> hands off to Marker 2 directly in MAIN
        state = applyAction(state, { type: 'ROLL_DICE' }).state;
        while (state.phase === 'DISCARD' || state.phase === 'MOVE_ROBBER' || state.phase === 'STEAL') {
          const actor =
            state.phase === 'DISCARD' ? state.pendingDiscardPlayerIds[0] : state.currentPlayerIndex;
          const view = buildPublicView(state, actor);
          state = applyAction(state, chooseBotAction(view, 'medium', createRng(round + actor))).state;
        }
        const turnBefore = state.turnNumber;
        const firstEnd = applyAction(state, { type: 'END_TURN' });
        state = firstEnd.state;
        expect(state.pairedTurnStage).toBe('SECOND');
        expect(state.currentPlayerIndex).toBe(expectedSecondary);
        expect(state.phase).toBe('MAIN');
        expect(state.turnNumber).toBe(turnBefore);
        expect(firstEnd.events.some((e) => e.type === 'TURN_ENDED' && e.nextStage === 'SECOND')).toBe(true);

        // Player 2 ends adapted turn -> both markers shift +1 seat left and turnNumber increments
        const secondEnd = applyAction(state, { type: 'END_TURN' });
        state = secondEnd.state;
        expect(state.pairedTurnStage).toBe('FIRST');
        expect(state.phase).toBe('PRE_ROLL');
        expect(state.turnNumber).toBe(turnBefore + 1);
        expect(secondEnd.events.some((e) => e.type === 'TURN_ENDED' && e.nextStage === 'FIRST')).toBe(true);
      }
    }
  });

  it('enforces bank-only trade and allows dev cards bought earlier (not same sub-turn) on adapted turn', () => {
    let state = finishSetup(createInitialState(makeExpansionConfig(6, 77)));
    state = applyAction(state, { type: 'ROLL_DICE' }).state;
    while (state.phase === 'DISCARD' || state.phase === 'MOVE_ROBBER' || state.phase === 'STEAL') {
      const actor =
        state.phase === 'DISCARD' ? state.pendingDiscardPlayerIds[0] : state.currentPlayerIndex;
      state = applyAction(state, chooseBotAction(buildPublicView(state, actor), 'medium', createRng(17))).state;
    }
    state = applyAction(state, { type: 'END_TURN' }).state;
    expect(state.pairedTurnStage).toBe('SECOND');

    const p2 = state.players[state.currentPlayerIndex];
    p2.resources = { lumber: 4, brick: 0, wool: 1, grain: 1, ore: 1 };
    p2.devCards = [{ type: 'knight', boughtTurn: 0 }];
    const partner = state.players[(p2.id + 1) % 6];
    partner.resources.brick = 2;

    // Domestic player-to-player trade must throw during adapted turn
    expect(() =>
      applyAction(state, {
        type: 'EXECUTE_TRADE',
        partnerId: partner.id,
        give: { lumber: 1, brick: 0, wool: 0, grain: 0, ore: 0 },
        want: { lumber: 0, brick: 1, wool: 0, grain: 0, ore: 0 },
      }),
    ).toThrow(/adapted turn/i);

    // Bot AI never proposes domestic trades during adapted turn
    const p2View = buildPublicView(state, p2.id);
    expect(p2View.pairedTurnStage).toBe('SECOND');
    expect(
      proposeBotTrade(p2View, 'hard', createRng(5), createBotTurnTradeContext()),
    ).toBeNull();

    // Maritime trade with bank works
    state = applyAction(state, {
      type: 'MARITIME_TRADE',
      give: 'lumber',
      giveCount: 4,
      receive: 'brick',
    }).state;
    expect(state.players[p2.id].resources.brick).toBe(1);

    // Buying a dev card on turn 1 cannot be played immediately on the same turn
    state.devDeck.push('monopoly');
    state = applyAction(state, { type: 'BUY_DEV_CARD' }).state;
    expect(() =>
      applyAction(state, { type: 'PLAY_DEV_CARD', card: 'monopoly', resource: 'brick' }),
    ).toThrow();

    // Previously bought Knight CAN be played during adapted turn
    const knightRes = applyAction(state, { type: 'PLAY_DEV_CARD', card: 'knight' });
    state = knightRes.state;
    expect(state.phase).toBe('MOVE_ROBBER');
    const sanitized = sanitizeGameStateForViewer(state, partner.id);
    expect(sanitized.pairedTurnStage).toBe('SECOND');
    expect(sanitized.primaryPlayerIndex).toBe(state.primaryPlayerIndex);
    expect(sanitized.secondaryPlayerIndex).toBe(state.secondaryPlayerIndex);
    expect(sanitized.devDeck).toEqual([]);
    expect(sanitized.devDeckCount).toBe(state.devDeck.length);
  });

  it('awards immediate win to Marker 1 on simultaneous 10 VP tiebreak before Marker 2 acts', () => {
    let state = finishSetup(createInitialState(makeExpansionConfig(6, 101)));
    state = applyAction(state, { type: 'ROLL_DICE' }).state;
    while (state.phase === 'DISCARD' || state.phase === 'MOVE_ROBBER' || state.phase === 'STEAL') {
      const actor =
        state.phase === 'DISCARD' ? state.pendingDiscardPlayerIds[0] : state.currentPlayerIndex;
      state = applyAction(state, chooseBotAction(buildPublicView(state, actor), 'medium', createRng(21))).state;
    }

    const p1 = state.players[state.primaryPlayerIndex!];
    const p2 = state.players[state.secondaryPlayerIndex!];
    // Give both enough hidden VP cards to reach >= 10 VP
    p1.devCards.push(
      ...Array.from({ length: 7 }, () => ({ type: 'victory_point' as const, boughtTurn: 0 })),
    );
    p2.devCards.push(
      ...Array.from({ length: 8 }, () => ({ type: 'victory_point' as const, boughtTurn: 0 })),
    );
    p1.resources = { lumber: 0, brick: 0, wool: 1, grain: 1, ore: 1 };

    // P1 buys a card triggering checkActivePlayerVictory -> P1 wins immediately, P2 never acts
    const res = applyAction(state, { type: 'BUY_DEV_CARD' });
    expect(res.state.phase).toBe('GAME_OVER');
    expect(res.state.winnerId).toBe(p1.id);
    expect(res.events.some((e) => e.type === 'GAME_WON' && e.winnerId === p1.id)).toBe(true);
  });

  it('allows Marker 2 to win at the start or during their adapted turn', () => {
    let state = finishSetup(createInitialState(makeExpansionConfig(5, 202)));
    state = applyAction(state, { type: 'ROLL_DICE' }).state;
    while (state.phase === 'DISCARD' || state.phase === 'MOVE_ROBBER' || state.phase === 'STEAL') {
      const actor =
        state.phase === 'DISCARD' ? state.pendingDiscardPlayerIds[0] : state.currentPlayerIndex;
      state = applyAction(state, chooseBotAction(buildPublicView(state, actor), 'medium', createRng(33))).state;
    }
    const p2 = state.players[state.secondaryPlayerIndex!];
    p2.devCards.push(
      ...Array.from({ length: 8 }, () => ({ type: 'victory_point' as const, boughtTurn: 0 })),
    );
    const res = applyAction(state, { type: 'END_TURN' });
    expect(res.state.phase).toBe('GAME_OVER');
    expect(res.state.winnerId).toBe(p2.id);
  });

  it('completes full automated bot matches for 5 and 6 players on classic and random_balanced maps', () => {
    const scenarios: ReadonlyArray<[5 | 6, MapPreset, number]> = [
      [5, 'classic', 11],
      [5, 'random_balanced', 22],
      [6, 'classic', 33],
      [6, 'random_balanced', 44],
    ];

    for (const [count, preset, seed] of scenarios) {
      let state = createInitialState(makeExpansionConfig(count, seed, preset, true));
      let steps = 0;
      while (state.phase !== 'GAME_OVER' && steps < 2500) {
        const actor =
          state.phase === 'DISCARD' ? state.pendingDiscardPlayerIds[0] : state.currentPlayerIndex;
        const view = buildPublicView(state, actor);
        const rng = createRng((state.rngState ^ Math.imul(steps + 1, 0x9e3779b9)) >>> 0);
        const action = chooseBotAction(view, state.players[actor].difficulty, rng);
        state = applyAction(state, action).state;
        steps += 1;
      }
      expect(state.phase, `match ${count}p ${preset} seed=${seed}`).toBe('GAME_OVER');
      expect(state.winnerId).not.toBeNull();
    }
  });
});
