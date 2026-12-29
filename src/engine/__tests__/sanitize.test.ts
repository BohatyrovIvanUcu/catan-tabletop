import { describe, expect, it } from 'vitest';
import {
  createInitialState,
  getLegalActions,
  getPlayerDevCardCount,
  getPlayerResourceCount,
  getRobberStealVictims,
} from '../rules.ts';
import { sanitizeGameStateForViewer } from '../sanitize.ts';
import type { GameConfig, GameState } from '../types.ts';

function makeTestState(): GameState {
  const config: GameConfig = {
    mapPreset: 'classic',
    seed: 101,
    rngSeed: 987654321,
    players: [
      { name: 'Ivan', color: 'red', isHuman: true, difficulty: 'medium' },
      { name: 'Sasha', color: 'blue', isHuman: true, difficulty: 'medium' },
      { name: 'Bot 2', color: 'orange', isHuman: false, difficulty: 'medium' },
    ],
  };
  const state = createInitialState(config);
  state.phase = 'MAIN';
  state.currentPlayerIndex = 0;
  state.players[0].resources = { lumber: 1, brick: 1, wool: 1, grain: 1, ore: 1 };
  state.players[1].resources = { lumber: 2, brick: 0, wool: 1, grain: 0, ore: 1 };
  state.players[1].devCards = [
    { type: 'victory_point', boughtTurn: 1 },
    { type: 'knight', boughtTurn: 2 },
  ];
  state.eventHistory.push(
    { type: 'CARD_STOLEN', thiefId: 1, victimId: 2, resource: 'ore' },
    { type: 'CARD_STOLEN', thiefId: 0, victimId: 1, resource: 'lumber' },
    { type: 'DEV_CARD_BOUGHT', playerId: 1, cardType: 'victory_point' },
    { type: 'DEV_CARD_BOUGHT', playerId: 0, cardType: 'knight' },
    {
      type: 'CARDS_DISCARDED',
      playerId: 1,
      resources: { lumber: 1, brick: 2, wool: 0, grain: 0, ore: 1 },
      count: 4,
    },
  );
  return state;
}

describe('sanitizeGameStateForViewer', () => {
  it('strips opponent hands, devCards, devDeck order, rngState, and unauthorized private events', () => {
    const state = makeTestState();
    const view = sanitizeGameStateForViewer(state, 0);

    expect(view.rngState).toBe(0);
    expect(view.config.seed).toBe(0);
    expect(view.config.rngSeed).toBeUndefined();
    const startedEvent = view.eventHistory.find((e) => e.type === 'GAME_STARTED');
    expect(startedEvent && startedEvent.type === 'GAME_STARTED' ? startedEvent.seed : -1).toBe(0);
    expect(view.devDeck).toEqual([]);
    expect(view.devDeckCount).toBe(state.devDeck.length);

    // Rebuilding from the client-visible config cannot recover the real devDeck or rngState
    const rebuilt = createInitialState({ ...view.config });
    expect(rebuilt.devDeck).not.toEqual(state.devDeck);
    expect(rebuilt.rngState).not.toBe(state.rngState);

    expect(view.players[0].resources).toEqual(state.players[0].resources);
    expect(view.players[1].resources).toEqual({
      lumber: 0,
      brick: 0,
      wool: 0,
      grain: 0,
      ore: 0,
    });
    expect(getPlayerResourceCount(view.players[1])).toBe(4);
    expect(view.players[1].devCards).toEqual([]);
    expect(getPlayerDevCardCount(view.players[1])).toBe(2);

    const stolenOther = view.eventHistory.find(
      (e) => e.type === 'CARD_STOLEN' && e.thiefId === 1 && e.victimId === 2,
    );
    const stolenSelf = view.eventHistory.find(
      (e) => e.type === 'CARD_STOLEN' && e.thiefId === 0 && e.victimId === 1,
    );
    const boughtOther = view.eventHistory.find(
      (e) => e.type === 'DEV_CARD_BOUGHT' && e.playerId === 1,
    );
    const boughtSelf = view.eventHistory.find(
      (e) => e.type === 'DEV_CARD_BOUGHT' && e.playerId === 0,
    );
    const discardedOther = view.eventHistory.find(
      (e) => e.type === 'CARDS_DISCARDED' && e.playerId === 1,
    );
    expect(
      stolenOther && 'resource' in stolenOther ? stolenOther.resource : undefined,
    ).toBeUndefined();
    expect(
      stolenSelf && 'resource' in stolenSelf ? stolenSelf.resource : undefined,
    ).toBe('lumber');
    expect(
      boughtOther && 'cardType' in boughtOther ? boughtOther.cardType : undefined,
    ).toBeUndefined();
    expect(
      boughtSelf && 'cardType' in boughtSelf ? boughtSelf.cardType : undefined,
    ).toBe('knight');
    expect(
      discardedOther && discardedOther.type === 'CARDS_DISCARDED'
        ? discardedOther.resources
        : undefined,
    ).toEqual({ lumber: 1, brick: 2, wool: 0, grain: 0, ore: 1 });
  });

  it('preserves BUY_DEV_CARD legality and robber steal victims on sanitized state', () => {
    const state = makeTestState();
    const targetHex = state.board.hexes.find((h) => h.id !== state.robberHexId)!;
    state.board.vertices[targetHex.vertexIds[0]].building = {
      playerId: 1,
      kind: 'settlement',
    };
    state.board.vertices[targetHex.vertexIds[2]].building = {
      playerId: 2,
      kind: 'settlement',
    };
    const view = sanitizeGameStateForViewer(state, 0);

    expect(getLegalActions(view).some((a) => a.type === 'BUY_DEV_CARD')).toBe(true);
    expect(getRobberStealVictims(view, 0, targetHex.id)).toEqual([1]);
  });

  it('reveals all players devCards and resources when phase is GAME_OVER', () => {
    const state = makeTestState();
    state.phase = 'GAME_OVER';
    state.winnerId = 1;
    const view = sanitizeGameStateForViewer(state, 0);

    expect(view.players[1].devCards).toEqual(state.players[1].devCards);
    expect(view.players[1].resources).toEqual(state.players[1].resources);
    expect(view.rngState).toBe(0);
    expect(view.devDeck).toEqual([]);
  });
});
