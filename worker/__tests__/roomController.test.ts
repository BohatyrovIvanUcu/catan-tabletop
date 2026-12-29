import { describe, expect, it } from 'vitest';
import { getLegalActions, getTotalResourceCount } from '../../src/engine/rules.ts';
import type { ResourceBundle } from '../../src/engine/types.ts';
import type { ServerMessage } from '../../src/multiplayer/protocol.ts';
import {
  BOT_INITIAL_DELAY_MS,
  BOT_TRADE_TIMEOUT_MS,
  IDLE_GC_MS,
  RoomController,
  WS_RATE_LIMIT_BURST,
  WS_RATE_LIMIT_MAX_STRIKES,
  type RoomEffect,
} from '../roomController.ts';

function zeroBundle(): ResourceBundle {
  return { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
}

function findWelcome(effects: RoomEffect[], connId: string) {
  const found = effects.find(
    (e): e is Extract<RoomEffect, { kind: 'SEND' }> =>
      e.kind === 'SEND' && e.connId === connId && e.message.type === 'WELCOME',
  );
  if (!found || found.message.type !== 'WELCOME') {
    throw new Error(`Expected WELCOME for ${connId}`);
  }
  return found.message;
}

function findMessage<T extends ServerMessage['type']>(
  effects: RoomEffect[],
  connId: string,
  type: T,
): Extract<ServerMessage, { type: T }> | undefined {
  const found = effects.find(
    (e): e is Extract<RoomEffect, { kind: 'SEND' }> =>
      e.kind === 'SEND' && e.connId === connId && e.message.type === type,
  );
  return found?.message as Extract<ServerMessage, { type: T }> | undefined;
}

function makeClock(start = 1_700_000_000_000) {
  let now = start;
  let seq = 1;
  return {
    now: () => now,
    advance: (ms: number) => {
      now += ms;
    },
    uuid: () => `uuid-${seq++}`,
    seed: () => 42,
  };
}

describe('RoomController', () => {
  it('manages lobby joins, unique colors, host authority, and START_GAME auto-fill bots', () => {
    const clock = makeClock();
    const ctrl = new RoomController('K7M4XP', null, clock);

    const e1 = ctrl.handleMessage('c1', { type: 'HELLO', nickname: 'Іван' });
    const w1 = findWelcome(e1, 'c1');
    expect(w1.seatIndex).toBe(0);
    expect(ctrl.buildPublicRoomSnapshot().hostSeatIndex).toBe(0);

    const e2 = ctrl.handleMessage('c2', { type: 'HELLO', nickname: 'Саша' });
    const w2 = findWelcome(e2, 'c2');
    expect(w2.seatIndex).toBe(1);
    expect(ctrl.buildPublicRoomSnapshot().seats[0].color).not.toBe(
      ctrl.buildPublicRoomSnapshot().seats[1].color,
    );

    // Non-host UPDATE_LOBBY rejected
    const nonHostUpdate = ctrl.handleMessage('c2', {
      type: 'UPDATE_LOBBY',
      playerCount: 3,
    });
    expect(findMessage(nonHostUpdate, 'c2', 'ACTION_REJECTED')).toBeDefined();

    // Color conflict with another human rejected; swap with empty/bot seat succeeds
    const hostColor = ctrl.buildPublicRoomSnapshot().seats[0].color;
    const conflict = ctrl.handleMessage('c2', { type: 'SELECT_COLOR', color: hostColor });
    expect(findMessage(conflict, 'c2', 'ACTION_REJECTED')).toBeDefined();

    ctrl.handleMessage('c2', { type: 'SELECT_COLOR', color: 'orange' });
    expect(ctrl.buildPublicRoomSnapshot().seats[1].color).toBe('orange');

    // Host configures 3 players and starts match (seat 2 auto-fills as bot)
    ctrl.handleMessage('c1', { type: 'UPDATE_LOBBY', playerCount: 3, botSpeed: 2 });
    const started = ctrl.handleMessage('c1', { type: 'START_GAME' });
    expect(started.some((e) => e.kind === 'BROADCAST_STATE')).toBe(true);

    const snap = ctrl.buildPublicRoomSnapshot();
    expect(snap.status).toBe('playing');
    expect(snap.seats).toHaveLength(3);
    expect(snap.seats[2].kind).toBe('bot');

    const gs = ctrl.getPersistedState().gameState!;
    expect(gs.players).toHaveLength(3);
    expect(gs.players[0].name).toBe('Іван');
    expect(gs.players[1].name).toBe('Саша');

    // If first player in turn order is the bot, alarm uses initial 4500ms intro delay
    if (gs.currentPlayerIndex === 2) {
      expect(ctrl.getNextAlarmTimestamp()).toBe(clock.now() + BOT_INITIAL_DELAY_MS);
    }
  });

  it('ignores stale socket disconnect after rapid reconnect with same playerToken (Review Focus #1)', () => {
    const clock = makeClock();
    const ctrl = new RoomController('K7M4XP', null, clock);

    const w1 = findWelcome(ctrl.handleMessage('connA', { type: 'HELLO', nickname: 'Іван' }), 'connA');
    ctrl.handleMessage('connOther', { type: 'HELLO', nickname: 'Саша' });

    const rejoinEffects = ctrl.handleMessage('connB', {
      type: 'HELLO',
      nickname: 'Іван',
      playerToken: w1.playerToken,
    });
    expect(
      rejoinEffects.some(
        (e) => e.kind === 'CLOSE' && e.connId === 'connA' && e.code === 4001,
      ),
    ).toBe(true);

    // Delayed close of connA must NOT mark seat 0 offline or transfer host
    const staleClose = ctrl.handleDisconnect('connA');
    expect(staleClose).toEqual([]);
    expect(ctrl.buildPublicRoomSnapshot().seats[0].connected).toBe(true);
    expect(ctrl.buildPublicRoomSnapshot().hostSeatIndex).toBe(0);
    expect(ctrl.getSeatForConn('connB')).toBe(0);
  });

  it('enforces turn authorization, blocks spoofed DISCARD_RESOURCES, and rejects raw EXECUTE_TRADE', () => {
    const clock = makeClock();
    const ctrl = new RoomController('K7M4XP', null, clock);
    ctrl.handleMessage('c1', { type: 'HELLO', nickname: 'Іван' });
    ctrl.handleMessage('c2', { type: 'HELLO', nickname: 'Саша' });
    ctrl.handleMessage('c1', { type: 'UPDATE_LOBBY', playerCount: 3 });
    ctrl.handleMessage('c1', { type: 'START_GAME' });

    const persisted = ctrl.getPersistedState();
    const gs = persisted.gameState!;
    gs.phase = 'MAIN';
    gs.currentPlayerIndex = 0;
    gs.players[0].resources = { lumber: 2, brick: 2, wool: 0, grain: 0, ore: 0 };
    gs.players[1].resources = { lumber: 0, brick: 0, wool: 2, grain: 2, ore: 0 };

    // Out-of-turn action by seat 1 rejected
    const outOfTurn = ctrl.handleMessage('c2', {
      type: 'GAME_ACTION',
      action: { type: 'END_TURN' },
      clientSeq: 7,
    });
    expect(findMessage(outOfTurn, 'c2', 'ACTION_REJECTED')?.clientSeq).toBe(7);

    // Raw EXECUTE_TRADE rejected even on active player's turn
    const rawTrade = ctrl.handleMessage('c1', {
      type: 'GAME_ACTION',
      action: {
        type: 'EXECUTE_TRADE',
        partnerId: 1,
        give: { ...zeroBundle(), lumber: 1 },
        want: { ...zeroBundle(), wool: 1 },
      },
    });
    expect(findMessage(rawTrade, 'c1', 'ACTION_REJECTED')).toBeDefined();

    // Spoofed DISCARD_RESOURCES targeting another seat rejected
    gs.phase = 'DISCARD';
    gs.pendingDiscardPlayerIds = [0, 1];
    gs.players[0].resources = { lumber: 4, brick: 4, wool: 0, grain: 0, ore: 0 };
    gs.players[1].resources = { lumber: 0, brick: 0, wool: 4, grain: 4, ore: 0 };

    const spoofDiscard = ctrl.handleMessage('c2', {
      type: 'GAME_ACTION',
      action: {
        type: 'DISCARD_RESOURCES',
        playerId: 0,
        resources: { ...zeroBundle(), lumber: 4 },
      },
    });
    expect(findMessage(spoofDiscard, 'c2', 'ACTION_REJECTED')).toBeDefined();
  });

  it('handles open-table human trade, rejects unaffordable accepts & stale offerIds, and auto-cancels on action (Review Focus #2)', () => {
    const clock = makeClock();
    const ctrl = new RoomController('K7M4XP', null, clock);
    ctrl.handleMessage('c1', { type: 'HELLO', nickname: 'Іван' });
    ctrl.handleMessage('c2', { type: 'HELLO', nickname: 'Саша' });
    ctrl.handleMessage('c1', { type: 'UPDATE_LOBBY', playerCount: 3 });
    ctrl.handleMessage('c1', { type: 'START_GAME' });

    const gs = ctrl.getPersistedState().gameState!;
    gs.phase = 'MAIN';
    gs.currentPlayerIndex = 0;
    gs.players[0].resources = { lumber: 2, brick: 0, wool: 0, grain: 0, ore: 0 };
    gs.players[1].resources = { lumber: 0, brick: 0, wool: 1, grain: 0, ore: 0 };

    // Propose lumber -> ore (seat 1 cannot afford ore, yet status stays PENDING — zero hand leak!)
    ctrl.handleMessage('c1', {
      type: 'PROPOSE_TRADE',
      give: { ...zeroBundle(), lumber: 1 },
      want: { ...zeroBundle(), ore: 1 },
    });
    const offer1 = ctrl.getPersistedState().activeTrade!;
    expect(offer1.responses[1]).toEqual({ kind: 'PENDING' });

    // Seat 1 crafted accept without ore is rejected
    const badAccept = ctrl.handleMessage('c2', {
      type: 'RESPOND_TRADE',
      offerId: offer1.offerId,
      accept: true,
    });
    expect(findMessage(badAccept, 'c2', 'ACTION_REJECTED')).toBeDefined();
    expect(ctrl.getPersistedState().activeTrade!.responses[1]).toEqual({ kind: 'PENDING' });

    // Propose lumber -> wool (seat 1 has wool)
    ctrl.handleMessage('c1', {
      type: 'PROPOSE_TRADE',
      give: { ...zeroBundle(), lumber: 1 },
      want: { ...zeroBundle(), wool: 1 },
    });
    const offer2 = ctrl.getPersistedState().activeTrade!;
    expect(offer2.offerId).not.toBe(offer1.offerId);

    // Stale offerId rejected
    const staleResp = ctrl.handleMessage('c2', {
      type: 'RESPOND_TRADE',
      offerId: offer1.offerId,
      accept: true,
    });
    expect(findMessage(staleResp, 'c2', 'ACTION_REJECTED')).toBeDefined();

    // Valid accept + execute transfers resources
    ctrl.handleMessage('c2', { type: 'RESPOND_TRADE', offerId: offer2.offerId, accept: true });
    expect(ctrl.getPersistedState().activeTrade!.responses[1]).toEqual({ kind: 'ACCEPT' });

    ctrl.handleMessage('c1', {
      type: 'EXECUTE_TRADE_OFFER',
      offerId: offer2.offerId,
      partnerId: 1,
    });
    expect(ctrl.getPersistedState().activeTrade).toBeNull();
    expect(ctrl.getPersistedState().gameState!.players[0].resources.wool).toBe(1);
    expect(ctrl.getPersistedState().gameState!.players[1].resources.lumber).toBe(1);

    // Non-trade action auto-cancels active trade
    ctrl.handleMessage('c1', {
      type: 'PROPOSE_TRADE',
      give: { ...zeroBundle(), wool: 1 },
      want: { ...zeroBundle(), brick: 1 },
    });
    expect(ctrl.getPersistedState().activeTrade).not.toBeNull();
    ctrl.handleMessage('c1', { type: 'GAME_ACTION', action: { type: 'END_TURN' } });
    expect(ctrl.getPersistedState().activeTrade).toBeNull();
  });

  it('supports one-sided human-to-human transfers (gifts / credit requests) while bots reject them', () => {
    const clock = makeClock();
    const ctrl = new RoomController('K7M4XP', null, clock);
    ctrl.handleMessage('c1', { type: 'HELLO', nickname: 'Іван' });
    ctrl.handleMessage('c2', { type: 'HELLO', nickname: 'Саша' });
    ctrl.handleMessage('c1', { type: 'UPDATE_LOBBY', playerCount: 3 });
    ctrl.handleMessage('c1', { type: 'START_GAME' });

    const gs = ctrl.getPersistedState().gameState!;
    gs.phase = 'MAIN';
    gs.currentPlayerIndex = 0;
    gs.players[0].resources = { lumber: 0, brick: 0, wool: 2, grain: 0, ore: 0 };
    gs.players[1].resources = { lumber: 1, brick: 0, wool: 0, grain: 0, ore: 0 };
    gs.players[2].resources = { lumber: 2, brick: 2, wool: 2, grain: 2, ore: 2 };

    // 1) Seat 0 sends 2 wool for nothing (e.g. dodging 7); bot seat 2 rejects, human seat 1 is PENDING
    ctrl.handleMessage('c1', {
      type: 'PROPOSE_TRADE',
      give: { ...zeroBundle(), wool: 2 },
      want: zeroBundle(),
    });
    const giftOffer = ctrl.getPersistedState().activeTrade!;
    expect(giftOffer.responses[1]).toEqual({ kind: 'PENDING' });
    expect(giftOffer.responses[2]).toEqual({ kind: 'REJECT' });

    // Seat 1 accepts and seat 0 executes
    ctrl.handleMessage('c2', { type: 'RESPOND_TRADE', offerId: giftOffer.offerId, accept: true });
    ctrl.handleMessage('c1', {
      type: 'EXECUTE_TRADE_OFFER',
      offerId: giftOffer.offerId,
      partnerId: 1,
    });
    expect(ctrl.getPersistedState().gameState!.players[0].resources.wool).toBe(0);
    expect(ctrl.getPersistedState().gameState!.players[1].resources.wool).toBe(2);

    // 2) Seat 0 requests 1 lumber for nothing (on credit); bot seat 2 rejects, human seat 1 accepts
    ctrl.handleMessage('c1', {
      type: 'PROPOSE_TRADE',
      give: zeroBundle(),
      want: { ...zeroBundle(), lumber: 1 },
    });
    const creditOffer = ctrl.getPersistedState().activeTrade!;
    expect(creditOffer.responses[1]).toEqual({ kind: 'PENDING' });
    expect(creditOffer.responses[2]).toEqual({ kind: 'REJECT' });

    ctrl.handleMessage('c2', { type: 'RESPOND_TRADE', offerId: creditOffer.offerId, accept: true });
    ctrl.handleMessage('c1', {
      type: 'EXECUTE_TRADE_OFFER',
      offerId: creditOffer.offerId,
      partnerId: 1,
    });
    expect(ctrl.getPersistedState().gameState!.players[0].resources.lumber).toBe(1);
    expect(ctrl.getPersistedState().gameState!.players[1].resources.lumber).toBe(0);

    // 3) Empty-on-both-sides still rejected
    const emptyRes = ctrl.handleMessage('c1', {
      type: 'PROPOSE_TRADE',
      give: zeroBundle(),
      want: zeroBundle(),
    });
    expect(findMessage(emptyRes, 'c1', 'ACTION_REJECTED')).toBeDefined();
  });

  it('publishes bot trade strictly by public card count (zero leak), executes first-to-accept, and expires at 15s (Review Focus #4)', () => {
    const clock = makeClock();
    const ctrl = new RoomController('K7M4XP', null, clock);
    ctrl.handleMessage('c1', { type: 'HELLO', nickname: 'Іван' });
    ctrl.handleMessage('c2', { type: 'HELLO', nickname: 'Саша' });
    ctrl.handleMessage('c1', { type: 'UPDATE_LOBBY', playerCount: 3 });
    ctrl.handleMessage('c1', { type: 'START_GAME' });

    const persisted = ctrl.getPersistedState();
    const gs = persisted.gameState!;
    // Give bot (seat 2) a settlement + road on the board so it wants brick/lumber with surplus wool
    gs.phase = 'MAIN';
    gs.currentPlayerIndex = 2;
    gs.turnNumber = 3;
    const v0 = gs.board.vertices[0];
    v0.building = { playerId: 2, kind: 'settlement' };
    gs.players[2].remainingPieces.settlement = 4;
    gs.board.edges[v0.edgeIds[0]].roadPlayerId = 2;
    gs.players[2].remainingPieces.road = 14;
    gs.players[2].resources = { lumber: 1, brick: 0, wool: 3, grain: 1, ore: 0 };
    // Human 0 has 2 ore (cannot fulfill brick), Human 1 has 2 grain (cannot fulfill brick) — neither has brick!
    gs.players[0].resources = { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 2 };
    gs.players[1].resources = { lumber: 0, brick: 0, wool: 0, grain: 2, ore: 0 };
    persisted.botTurnReadyAt = null;

    clock.advance(5000);
    ctrl.handleAlarm();

    const active = ctrl.getPersistedState().activeTrade;
    expect(active).not.toBeNull();
    expect(active!.proposerId).toBe(2);
    expect(active!.expiresAt).toBe(clock.now() + BOT_TRADE_TIMEOUT_MS);
    expect(ctrl.getNextAlarmTimestamp()).toBe(active!.expiresAt);

    // Human 0 crafted accept when lacking want is rejected
    const badRes = ctrl.handleMessage('c1', {
      type: 'RESPOND_TRADE',
      offerId: active!.offerId,
      accept: true,
    });
    expect(findMessage(badRes, 'c1', 'ACTION_REJECTED')).toBeDefined();

    // Give seat 1 the wanted cards and verify First-to-Accept executes immediately
    for (const [k, v] of Object.entries(active!.want)) {
      gs.players[1].resources[k as keyof ResourceBundle] += v;
    }
    const beforeTrades = ctrl.getPersistedState().botTurnContext.tradesExecuted;
    const acceptEffects = ctrl.handleMessage('c2', {
      type: 'RESPOND_TRADE',
      offerId: active!.offerId,
      accept: true,
    });
    expect(acceptEffects.some((e) => e.kind === 'BROADCAST_STATE')).toBe(true);
    expect(ctrl.getPersistedState().activeTrade).toBeNull();
    expect(ctrl.getPersistedState().botTurnContext.tradesExecuted).toBe(beforeTrades + 1);

    // Also test explicit bot-trade timeout expiry at 15s when humans don't respond
    ctrl.getPersistedState().activeTrade = {
      offerId: 'bot-offer-timeout',
      proposerId: 2,
      give: { ...zeroBundle(), wool: 1 },
      want: { ...zeroBundle(), brick: 1 },
      responses: { 0: { kind: 'PENDING' }, 1: { kind: 'PENDING' } },
      expiresAt: clock.now() + BOT_TRADE_TIMEOUT_MS,
    };
    clock.advance(BOT_TRADE_TIMEOUT_MS);
    ctrl.handleAlarm();
    expect(ctrl.getPersistedState().activeTrade).toBeNull();
  });

  it('migrates host immediately on mid-match disconnect, allows bot takeover, and reclaims seat on reconnect (Review Focus #3 & #5)', () => {
    const clock = makeClock();
    const ctrl = new RoomController('K7M4XP', null, clock);
    const w1 = findWelcome(ctrl.handleMessage('c1', { type: 'HELLO', nickname: 'Іван' }), 'c1');
    ctrl.handleMessage('c2', { type: 'HELLO', nickname: 'Саша' });
    ctrl.handleMessage('c1', { type: 'UPDATE_LOBBY', playerCount: 3 });
    ctrl.handleMessage('c1', { type: 'START_GAME' });

    const gs = ctrl.getPersistedState().gameState!;
    gs.phase = 'MAIN';
    gs.currentPlayerIndex = 0;
    gs.players[0].resources = { lumber: 2, brick: 1, wool: 1, grain: 1, ore: 0 };

    // Host (seat 0) disconnects on their own turn -> seat 1 immediately becomes host
    ctrl.handleDisconnect('c1');
    expect(ctrl.buildPublicRoomSnapshot().hostSeatIndex).toBe(1);
    expect(ctrl.buildPublicRoomSnapshot().seats[0].connected).toBe(false);

    // New host toggles bot takeover on disconnected seat 0
    ctrl.handleMessage('c2', { type: 'SET_BOT_TAKEOVER', seatIndex: 0, enabled: true });
    expect(ctrl.buildPublicRoomSnapshot().seats[0].botTakeover).toBe(true);
    expect(ctrl.getNextAlarmTimestamp()).not.toBeNull();

    // Seat 0 reconnects during DISCARD with valid token -> immediately clears botTakeover and exposes real hand
    gs.phase = 'DISCARD';
    gs.pendingDiscardPlayerIds = [0];
    gs.players[0].resources = { lumber: 4, brick: 4, wool: 0, grain: 0, ore: 0 };
    const rejoin = ctrl.handleMessage('c1-new', {
      type: 'HELLO',
      nickname: 'Іван',
      playerToken: w1.playerToken,
    });
    expect(ctrl.buildPublicRoomSnapshot().seats[0].botTakeover).toBe(false);
    expect(ctrl.buildPublicRoomSnapshot().seats[0].connected).toBe(true);
    // No bot alarm should run for seat 0 anymore
    expect(ctrl.getNextAlarmTimestamp()).toBeNull();

    const msgForSeat0 = ctrl.buildRoomStateMessageForSeat(0);
    expect(getTotalResourceCount(msgForSeat0.gameState!.players[0].resources)).toBe(8);
    expect(msgForSeat0.gameState!.players[1].resources).toEqual(zeroBundle());
    expect(rejoin.some((e) => e.kind === 'SEND' && e.connId === 'c1-new')).toBe(true);
  });

  it('supports simultaneous multi-human DISCARD, RETURN_TO_LOBBY rematch, and 2h idle GC', () => {
    const clock = makeClock();
    const ctrl = new RoomController('K7M4XP', null, clock);
    ctrl.handleMessage('c1', { type: 'HELLO', nickname: 'Іван' });
    ctrl.handleMessage('c2', { type: 'HELLO', nickname: 'Саша' });
    ctrl.handleMessage('c1', { type: 'UPDATE_LOBBY', playerCount: 3 });
    ctrl.handleMessage('c1', { type: 'START_GAME' });

    const gs = ctrl.getPersistedState().gameState!;
    gs.phase = 'DISCARD';
    gs.currentPlayerIndex = 0;
    gs.pendingDiscardPlayerIds = [0, 1];
    gs.players[0].resources = { lumber: 4, brick: 4, wool: 0, grain: 0, ore: 0 };
    gs.players[1].resources = { lumber: 0, brick: 0, wool: 4, grain: 4, ore: 0 };

    // Seat 1 discards first, then seat 0 discards -> transitions to MOVE_ROBBER
    ctrl.handleMessage('c2', {
      type: 'GAME_ACTION',
      action: {
        type: 'DISCARD_RESOURCES',
        playerId: 1,
        resources: { ...zeroBundle(), wool: 4 },
      },
    });
    expect(ctrl.getPersistedState().gameState!.phase).toBe('DISCARD');
    expect(ctrl.getPersistedState().gameState!.pendingDiscardPlayerIds).toEqual([0]);

    ctrl.handleMessage('c1', {
      type: 'GAME_ACTION',
      action: {
        type: 'DISCARD_RESOURCES',
        playerId: 0,
        resources: { ...zeroBundle(), lumber: 4 },
      },
    });
    expect(ctrl.getPersistedState().gameState!.phase).toBe('MOVE_ROBBER');
    expect(getLegalActions(ctrl.getPersistedState().gameState!).length).toBeGreaterThan(0);

    // Finish match and return to lobby
    ctrl.getPersistedState().gameState!.phase = 'GAME_OVER';
    ctrl.getPersistedState().gameState!.winnerId = 0;
    ctrl.getPersistedState().status = 'finished';

    ctrl.handleMessage('c1', { type: 'RETURN_TO_LOBBY' });
    expect(ctrl.buildPublicRoomSnapshot().status).toBe('lobby');
    expect(ctrl.getPersistedState().gameState).toBeNull();
    expect(ctrl.buildPublicRoomSnapshot().seats[0].nickname).toBe('Іван');
    expect(ctrl.buildPublicRoomSnapshot().seats[1].nickname).toBe('Саша');

    // All humans disconnect -> 2h GC deletes storage
    ctrl.handleDisconnect('c1');
    ctrl.handleDisconnect('c2');
    const gcTime = ctrl.getNextAlarmTimestamp();
    expect(gcTime).toBe(clock.now() + IDLE_GC_MS);
    clock.advance(IDLE_GC_MS);
    const gcEffects = ctrl.handleAlarm();
    expect(gcEffects).toContainEqual({ kind: 'DELETE_STORAGE' });
  });

  it('clears activeTrade when host enables SET_BOT_TAKEOVER on disconnected trade proposer (Review Critical #1)', () => {
    const clock = makeClock();
    const ctrl = new RoomController('K7M4XP', null, clock);
    ctrl.handleMessage('c1', { type: 'HELLO', nickname: 'Іван' });
    ctrl.handleMessage('c2', { type: 'HELLO', nickname: 'Саша' });
    ctrl.handleMessage('c1', { type: 'UPDATE_LOBBY', playerCount: 3 });
    ctrl.handleMessage('c1', { type: 'START_GAME' });

    const gs = ctrl.getPersistedState().gameState!;
    gs.phase = 'MAIN';
    gs.currentPlayerIndex = 0;
    gs.players[0].resources = { lumber: 2, brick: 0, wool: 0, grain: 0, ore: 0 };

    ctrl.handleMessage('c1', {
      type: 'PROPOSE_TRADE',
      give: { ...zeroBundle(), lumber: 1 },
      want: { ...zeroBundle(), brick: 1 },
    });
    expect(ctrl.getPersistedState().activeTrade).not.toBeNull();

    // Seat 0 disconnects -> seat 1 becomes host and enables bot takeover
    ctrl.handleDisconnect('c1');
    ctrl.handleMessage('c2', { type: 'SET_BOT_TAKEOVER', seatIndex: 0, enabled: true });

    expect(ctrl.getPersistedState().activeTrade).toBeNull();
    expect(ctrl.getNextAlarmTimestamp()).not.toBeNull();
  });

  it('clears bot-proposed trade when human reclaims botTakeover seat and guards finishRejectedBotTrade (Review Critical #2)', () => {
    const clock = makeClock();
    const ctrl = new RoomController('K7M4XP', null, clock);
    const w1 = findWelcome(ctrl.handleMessage('c1', { type: 'HELLO', nickname: 'Іван' }), 'c1');
    ctrl.handleMessage('c2', { type: 'HELLO', nickname: 'Саша' });
    ctrl.handleMessage('c1', { type: 'UPDATE_LOBBY', playerCount: 3 });
    ctrl.handleMessage('c1', { type: 'START_GAME' });

    const gs = ctrl.getPersistedState().gameState!;
    gs.phase = 'MAIN';
    gs.currentPlayerIndex = 0;
    gs.players[0].resources = { lumber: 2, brick: 0, wool: 0, grain: 0, ore: 0 };
    gs.players[2].resources = { lumber: 0, brick: 2, wool: 0, grain: 0, ore: 0 };

    ctrl.handleDisconnect('c1');
    ctrl.handleMessage('c2', { type: 'SET_BOT_TAKEOVER', seatIndex: 0, enabled: true });

    // Bot takeover opened an expiring bot trade on seat 0
    ctrl.getPersistedState().activeTrade = {
      offerId: 'takeover-bot-offer',
      proposerId: 0,
      give: { ...zeroBundle(), lumber: 1 },
      want: { ...zeroBundle(), brick: 1 },
      responses: { 1: { kind: 'PENDING' } },
      expiresAt: clock.now() + BOT_TRADE_TIMEOUT_MS,
    };

    // Original human reconnects -> clears botTakeover AND clears bot-proposed activeTrade
    ctrl.handleMessage('c1-back', {
      type: 'HELLO',
      nickname: 'Іван',
      playerToken: w1.playerToken,
    });
    expect(ctrl.buildPublicRoomSnapshot().seats[0].botTakeover).toBe(false);
    expect(ctrl.getPersistedState().activeTrade).toBeNull();
  });

  it('pauses bot alarms when zero humans are connected and resumes when a human reconnects (Review Important #4)', () => {
    const clock = makeClock();
    const ctrl = new RoomController('K7M4XP', null, clock);
    const w1 = findWelcome(ctrl.handleMessage('c1', { type: 'HELLO', nickname: 'Іван' }), 'c1');
    ctrl.handleMessage('c1', { type: 'UPDATE_LOBBY', playerCount: 3 });
    ctrl.handleMessage('c1', { type: 'START_GAME' });

    const gs = ctrl.getPersistedState().gameState!;
    gs.phase = 'MAIN';
    gs.currentPlayerIndex = 1; // Bot's turn

    // Only human disconnects -> next alarm must be IDLE_GC_MS, NOT a 2.2s bot step!
    ctrl.handleDisconnect('c1');
    expect(ctrl.getNextAlarmTimestamp()).toBe(clock.now() + IDLE_GC_MS);

    // Human reconnects -> bot alarm resumes promptly
    ctrl.handleMessage('c1-back', {
      type: 'HELLO',
      nickname: 'Іван',
      playerToken: w1.playerToken,
    });
    const next = ctrl.getNextAlarmTimestamp();
    expect(next).not.toBeNull();
    expect(next!).toBeLessThan(clock.now() + 10_000);
  });

  it('resolves bot trade early when the last pending human disconnects (Review Important #7)', () => {
    const clock = makeClock();
    const ctrl = new RoomController('K7M4XP', null, clock);
    ctrl.handleMessage('c1', { type: 'HELLO', nickname: 'Іван' });
    ctrl.handleMessage('c2', { type: 'HELLO', nickname: 'Саша' });
    ctrl.handleMessage('c1', { type: 'UPDATE_LOBBY', playerCount: 3 });
    ctrl.handleMessage('c1', { type: 'START_GAME' });

    const gs = ctrl.getPersistedState().gameState!;
    gs.phase = 'MAIN';
    gs.currentPlayerIndex = 2; // Bot seat
    ctrl.getPersistedState().activeTrade = {
      offerId: 'bot-offer-early',
      proposerId: 2,
      give: { ...zeroBundle(), wool: 1 },
      want: { ...zeroBundle(), brick: 1 },
      responses: { 0: { kind: 'REJECT' }, 1: { kind: 'PENDING' } },
      expiresAt: clock.now() + BOT_TRADE_TIMEOUT_MS,
    };

    // Seat 1 (last pending human) disconnects -> bot trade immediately clears instead of stalling 15s
    ctrl.handleDisconnect('c2');
    expect(ctrl.getPersistedState().activeTrade).toBeNull();
  });

  it('replaces prior conn mapping cleanly inside restoreConnection (Review Important #3)', () => {
    const clock = makeClock();
    const ctrl = new RoomController('K7M4XP', null, clock);
    const w1 = findWelcome(ctrl.handleMessage('c1', { type: 'HELLO', nickname: 'Іван' }), 'c1');

    const restored = new RoomController('K7M4XP', ctrl.getPersistedState(), clock);
    expect(restored.restoreConnection('old-conn', 0, w1.playerToken)).toBe(true);
    expect(restored.restoreConnection('new-conn', 0, w1.playerToken)).toBe(true);
    expect(restored.getSeatForConn('old-conn')).toBeNull();
    expect(restored.getSeatForConn('new-conn')).toBe(0);
  });

  it('strips config.seed / rngSeed / GAME_STARTED.seed from client state and decouples rngSeed from board seed', () => {
    const clock = makeClock();
    let seq = 1000;
    const ctrl = new RoomController('K7M4XP', null, {
      ...clock,
      seed: () => ++seq,
    });
    ctrl.handleMessage('c1', { type: 'HELLO', nickname: 'Іван' });
    ctrl.handleMessage('c1', { type: 'START_GAME' });

    const persisted = ctrl.getPersistedState().gameState!;
    expect(persisted.config.seed).toBe(1001);
    expect(persisted.config.rngSeed).toBe(1002);

    const msg = ctrl.buildRoomStateMessageForSeat(0, persisted.eventHistory);
    expect(msg.type).toBe('ROOM_STATE');
    if (msg.type === 'ROOM_STATE') {
      expect(msg.gameState?.config.seed).toBe(0);
      expect(msg.gameState?.config.rngSeed).toBeUndefined();
      expect(msg.gameState?.rngState).toBe(0);
      expect(msg.gameState?.devDeck).toEqual([]);
      const started = msg.events.find((e) => e.type === 'GAME_STARTED');
      expect(started && started.type === 'GAME_STARTED' ? started.seed : -1).toBe(0);
    }
  });

  it('allows normal rapid bursts and refills over time, while throttling and disconnecting sustained WebSocket floods', () => {
    const clock = makeClock();
    const ctrl = new RoomController('K7M4XP', null, clock);

    // First message is HELLO (1 token)
    const helloEffects = ctrl.handleMessage('c1', { type: 'HELLO', nickname: 'Іван' });
    expect(findWelcome(helloEffects, 'c1').seatIndex).toBe(0);

    // Burst up to remaining capacity succeeds with zero throttling
    for (let i = 1; i < WS_RATE_LIMIT_BURST; i++) {
      const fx = ctrl.handleMessage('c1', { type: 'PING', ts: i });
      expect(findMessage(fx, 'c1', 'PONG')).toBeDefined();
    }

    // Immediate next message is softly throttled (RATE_LIMITED, no PERSIST/BROADCAST/CLOSE)
    const throttled = ctrl.handleMessage('c1', { type: 'PING', ts: 999 });
    const err = findMessage(throttled, 'c1', 'ERROR');
    expect(err && err.type === 'ERROR' ? err.code : null).toBe('RATE_LIMITED');
    expect(throttled.some((e) => e.kind === 'PERSIST' || e.kind === 'CLOSE')).toBe(false);

    // Waiting 500ms refills 4 tokens -> normal play immediately resumes and resets strikes
    clock.advance(500);
    const resumed = ctrl.handleMessage('c1', { type: 'PING', ts: 1000 });
    expect(findMessage(resumed, 'c1', 'PONG')).toBeDefined();

    // Exhaust remaining tokens, then flood WS_RATE_LIMIT_MAX_STRIKES times -> disconnects with 1008
    for (let i = 0; i < 3; i++) {
      ctrl.handleMessage('c1', { type: 'PING', ts: 1001 + i });
    }
    let lastEffects: RoomEffect[] = [];
    for (let i = 0; i < WS_RATE_LIMIT_MAX_STRIKES; i++) {
      lastEffects = ctrl.handleMessage('c1', { type: 'PING', ts: 2000 + i });
    }
    const closeEffect = lastEffects.find((e) => e.kind === 'CLOSE');
    expect(closeEffect).toEqual({
      kind: 'CLOSE',
      connId: 'c1',
      code: 1008,
      reason: 'Rate limit exceeded',
    });
    expect(ctrl.getSeatForConn('c1')).toBeNull();
  });

  it('numbers bot seats sequentially across TOGGLE_SEAT_BOT, START_GAME, and RETURN_TO_LOBBY', () => {
    const clock = makeClock();
    const ctrl = new RoomController('K7M4XP', null, clock);
    ctrl.handleMessage('c1', { type: 'HELLO', nickname: 'John' });
    ctrl.handleMessage('c2', { type: 'HELLO', nickname: 'Іван' });

    // Toggle seats 2 and 3 to bots -> should be "Bot 1" and "Bot 2", NOT "Bot 2"/"Bot 3" or "Bot 3"/"Bot 4"
    ctrl.handleMessage('c1', { type: 'TOGGLE_SEAT_BOT', seatIndex: 2, mode: 'bot' });
    ctrl.handleMessage('c1', { type: 'TOGGLE_SEAT_BOT', seatIndex: 3, mode: 'bot' });
    let snap = ctrl.buildPublicRoomSnapshot();
    expect(snap.seats[2].nickname).toBe('Bot 1');
    expect(snap.seats[3].nickname).toBe('Bot 2');

    // Clear seat 2 -> remaining bot in seat 3 renumbers to "Bot 1"
    ctrl.handleMessage('c1', { type: 'TOGGLE_SEAT_BOT', seatIndex: 2, mode: 'empty' });
    snap = ctrl.buildPublicRoomSnapshot();
    expect(snap.seats[2].kind).toBe('empty');
    expect(snap.seats[3].nickname).toBe('Bot 1');

    // Re-add seat 2 as bot and start game -> matches lobby numbering
    ctrl.handleMessage('c1', { type: 'TOGGLE_SEAT_BOT', seatIndex: 2, mode: 'bot' });
    ctrl.handleMessage('c1', { type: 'START_GAME' });
    const gs = ctrl.getPersistedState().gameState!;
    expect(gs.players[2].name).toBe('Bot 1');
    expect(gs.players[3].name).toBe('Bot 2');

    // Finish and return to lobby -> bot names remain sequential
    gs.phase = 'GAME_OVER';
    gs.winnerId = 0;
    ctrl.getPersistedState().status = 'finished';
    ctrl.handleMessage('c1', { type: 'RETURN_TO_LOBBY' });
    snap = ctrl.buildPublicRoomSnapshot();
    expect(snap.seats[2].nickname).toBe('Bot 1');
    expect(snap.seats[3].nickname).toBe('Bot 2');
  });

  it('vacates disconnected human seats on RETURN_TO_LOBBY and prevents duplicate lobby seats without token', () => {
    const clock = makeClock();
    const ctrl = new RoomController('K7M4XP', null, clock);
    ctrl.handleMessage('c1', { type: 'HELLO', nickname: 'John' });
    ctrl.handleMessage('c2', { type: 'HELLO', nickname: 'Іван' });
    ctrl.handleMessage('c1', { type: 'START_GAME' });

    const gs = ctrl.getPersistedState().gameState!;
    gs.phase = 'GAME_OVER';
    gs.winnerId = 0;
    ctrl.getPersistedState().status = 'finished';

    // Guest leaves after match finished; host returns room to lobby
    ctrl.handleMessage('c2', { type: 'LEAVE_ROOM' });
    ctrl.handleMessage('c1', { type: 'RETURN_TO_LOBBY' });

    let snap = ctrl.buildPublicRoomSnapshot();
    expect(snap.seats[0].kind).toBe('human');
    expect(snap.seats[1].kind).toBe('empty');
    expect(ctrl.getPersistedState().seats[1].playerToken).toBeNull();

    // Guest rejoins lobby without a token -> occupies only 1 human seat
    ctrl.handleMessage('c2-rejoin', { type: 'HELLO', nickname: 'Іван' });
    snap = ctrl.buildPublicRoomSnapshot();
    const ivanSeats = snap.seats.filter((s) => s.kind === 'human' && s.nickname === 'Іван');
    expect(ivanSeats).toHaveLength(1);
    expect(ivanSeats[0].seatIndex).toBe(1);
    expect(ivanSeats[0].connected).toBe(true);
    expect(snap.seats[2].nickname).toBe('Bot 1');
    expect(snap.seats[3].nickname).toBe('Bot 2');
  });

  it('reclaims disconnected human seat by matching nickname (case-insensitive) in lobby without token', () => {
    const clock = makeClock();
    const ctrl = new RoomController('K7M4XP', null, clock);
    ctrl.handleMessage('c1', { type: 'HELLO', nickname: 'John' });
    ctrl.handleMessage('c2', { type: 'HELLO', nickname: 'Іван' });

    // Guest disconnects in lobby (no LEAVE_ROOM)
    ctrl.handleDisconnect('c2');
    expect(ctrl.buildPublicRoomSnapshot().seats[1].connected).toBe(false);

    // Guest rejoins without token and different casing -> reclaims seat 1 instead of duplicating
    const rejoinEffects = ctrl.handleMessage('c2-new', { type: 'HELLO', nickname: 'іван' });
    const w = findWelcome(rejoinEffects, 'c2-new');
    expect(w.seatIndex).toBe(1);

    const snap = ctrl.buildPublicRoomSnapshot();
    const humanSeats = snap.seats.filter((s) => s.kind === 'human');
    expect(humanSeats).toHaveLength(2);
    expect(snap.seats[1].connected).toBe(true);
    expect(snap.seats[2].kind).toBe('empty');
  });

  it('supports 5–6 extension lobby resizing, color restrictions, and adapted-turn trade rejection', () => {
    const clock = makeClock();
    const ctrl = new RoomController('EXP56A', null, clock);
    ctrl.handleMessage('c1', { type: 'HELLO', nickname: 'Host' });
    ctrl.handleMessage('c2', { type: 'HELLO', nickname: 'Guest2' });

    // Base mode rejects expansion colors (green/purple)
    const badColor = ctrl.handleMessage('c1', { type: 'SELECT_COLOR', color: 'green' });
    expect(findMessage(badColor, 'c1', 'ACTION_REJECTED')).toBeDefined();

    // Switch to expansion_5_6 -> expands seats to 6 and unlocks green/purple
    ctrl.handleMessage('c1', { type: 'UPDATE_LOBBY', boardMode: 'expansion_5_6' });
    let snap = ctrl.buildPublicRoomSnapshot();
    expect(snap.settings.boardMode).toBe('expansion_5_6');
    expect(snap.settings.playerCount).toBe(6);
    expect(snap.seats).toHaveLength(6);

    ctrl.handleMessage('c1', { type: 'SELECT_COLOR', color: 'green' });
    ctrl.handleMessage('c2', { type: 'SELECT_COLOR', color: 'purple' });
    snap = ctrl.buildPublicRoomSnapshot();
    expect(snap.seats[0].color).toBe('green');
    expect(snap.seats[1].color).toBe('purple');

    // Join a 5th human in seat 4 (fill seats 2 & 3 as humans)
    ctrl.handleMessage('c3', { type: 'HELLO', nickname: 'Guest3' });
    ctrl.handleMessage('c4', { type: 'HELLO', nickname: 'Guest4' });
    ctrl.handleMessage('c5', { type: 'HELLO', nickname: 'Guest5' });

    // Cannot shrink to 4 while seat 4 is occupied by a human
    const badShrink = ctrl.handleMessage('c1', { type: 'UPDATE_LOBBY', boardMode: 'base' });
    expect(findMessage(badShrink, 'c1', 'ACTION_REJECTED')).toBeDefined();

    // Kick seat 4, then shrinking back to base reassigns green/purple to base colors
    ctrl.handleMessage('c1', { type: 'KICK_PLAYER', seatIndex: 4 });
    ctrl.handleMessage('c1', { type: 'UPDATE_LOBBY', boardMode: 'base' });
    snap = ctrl.buildPublicRoomSnapshot();
    expect(snap.settings.boardMode).toBe('base');
    expect(snap.settings.playerCount).toBe(4);
    expect(['red', 'blue', 'orange', 'white']).toContain(snap.seats[0].color);
    expect(['red', 'blue', 'orange', 'white']).toContain(snap.seats[1].color);

    // Start a 5–6 match and verify PROPOSE_TRADE is rejected on adapted SECOND turn
    ctrl.handleMessage('c1', { type: 'UPDATE_LOBBY', boardMode: 'expansion_5_6', playerCount: 5 });
    ctrl.handleMessage('c1', { type: 'START_GAME' });
    const gs = ctrl.getPersistedState().gameState!;
    expect(gs.board.hexes).toHaveLength(30);
    expect(gs.bank.lumber).toBe(24);
    expect(gs.devDeck).toHaveLength(34);

    gs.phase = 'MAIN';
    gs.pairedTurnStage = 'SECOND';
    gs.currentPlayerIndex = 0;
    gs.players[0].resources.lumber = 2;
    const tradeRes = ctrl.handleMessage('c1', {
      type: 'PROPOSE_TRADE',
      give: { lumber: 1, brick: 0, wool: 0, grain: 0, ore: 0 },
      want: { lumber: 0, brick: 1, wool: 0, grain: 0, ore: 0 },
    });
    expect(findMessage(tradeRes, 'c1', 'ACTION_REJECTED')).toBeDefined();
    // Also verify switching straight from seafarers (4p) -> 6p preserves Seafarers edition (seafarers_5_6)
    const sfCtrl = new RoomController('SF56AB', null, clock);
    sfCtrl.handleMessage('c1', { type: 'HELLO', nickname: 'Admiral' });
    sfCtrl.handleMessage('c1', {
      type: 'UPDATE_LOBBY',
      boardMode: 'seafarers',
      seafarers: { scenarioId: 'forgotten_tribe', mapVariant: 'official' },
    });
    sfCtrl.handleMessage('c1', { type: 'UPDATE_LOBBY', playerCount: 6 });
    let sfSnap = sfCtrl.buildPublicRoomSnapshot();
    expect(sfSnap.settings.boardMode).toBe('seafarers_5_6');
    expect(sfSnap.settings.playerCount).toBe(6);
    expect(sfSnap.seats).toHaveLength(6);

    sfCtrl.handleMessage('c1', { type: 'SELECT_COLOR', color: 'purple' });
    sfSnap = sfCtrl.buildPublicRoomSnapshot();
    expect(sfSnap.seats[0].color).toBe('purple');

    sfCtrl.handleMessage('c1', { type: 'START_GAME' });
    const sfGs = sfCtrl.getPersistedState().gameState!;
    expect(sfGs.board.boardMode).toBe('seafarers_5_6');
    expect(sfGs.board.hexes).toHaveLength(63);
    expect(sfGs.bank.lumber).toBe(24);
    // S5 5–6 deals 6 cards from the 34-card dev deck onto tribe gift vertices, leaving 28 in the deck
    const devGiftCount = sfGs.board.vertices.filter((v) => v.tribeGift?.kind === 'dev_card').length;
    expect(devGiftCount).toBe(6);
    expect(sfGs.devDeck).toHaveLength(28);
    expect(sfGs.devDeck.length + devGiftCount).toBe(34);

    // Adapted SECOND turn in seafarers_5_6 still rejects domestic trade
    sfGs.phase = 'MAIN';
    sfGs.pairedTurnStage = 'SECOND';
    sfGs.currentPlayerIndex = 0;
    sfGs.players[0].resources.lumber = 2;
    const sfTradeRes = sfCtrl.handleMessage('c1', {
      type: 'PROPOSE_TRADE',
      give: { lumber: 1, brick: 0, wool: 0, grain: 0, ore: 0 },
      want: { lumber: 0, brick: 1, wool: 0, grain: 0, ore: 0 },
    });
    expect(findMessage(sfTradeRes, 'c1', 'ACTION_REJECTED')).toBeDefined();

    // Verify switching back to 4p preserves Seafarers edition and remaps purple -> base color
    const sfDownCtrl = new RoomController('SF56DN', null, clock);
    sfDownCtrl.handleMessage('c1', { type: 'HELLO', nickname: 'Captain' });
    sfDownCtrl.handleMessage('c1', { type: 'UPDATE_LOBBY', boardMode: 'seafarers_5_6', playerCount: 5 });
    sfDownCtrl.handleMessage('c1', { type: 'SELECT_COLOR', color: 'green' });
    sfDownCtrl.handleMessage('c1', { type: 'UPDATE_LOBBY', playerCount: 4 });
    const downSnap = sfDownCtrl.buildPublicRoomSnapshot();
    expect(downSnap.settings.boardMode).toBe('seafarers');
    expect(['red', 'blue', 'orange', 'white']).toContain(downSnap.seats[0].color);
  });

  it('supports Seafarers lobby mode, color remap, parallel GOLD_PICK, and fog/S5 secrecy per viewer', () => {
    const clock = makeClock();
    const ctrl = new RoomController('SEA123', null, clock);

    ctrl.handleMessage('c1', { type: 'HELLO', nickname: 'Captain' });
    ctrl.handleMessage('c2', { type: 'HELLO', nickname: 'Mate' });

    // Switch to 5-6 first so player gets green/purple, then switch to Seafarers
    ctrl.handleMessage('c1', { type: 'UPDATE_LOBBY', boardMode: 'expansion_5_6' });
    ctrl.handleMessage('c1', { type: 'SELECT_COLOR', color: 'green' });
    ctrl.handleMessage('c1', {
      type: 'UPDATE_LOBBY',
      boardMode: 'seafarers',
      seafarers: { scenarioId: 'fog_islands', mapVariant: 'official' },
    });

    const snap = ctrl.buildPublicRoomSnapshot();
    expect(snap.settings.boardMode).toBe('seafarers');
    expect(snap.settings.playerCount).toBe(4);
    expect(snap.settings.seafarers?.scenarioId).toBe('fog_islands');
    expect(['red', 'blue', 'orange', 'white']).toContain(snap.seats[0].color);

    // Start match and verify fog secrecy per viewer
    ctrl.handleMessage('c1', { type: 'START_GAME' });
    const msg0 = ctrl.buildRoomStateMessageForSeat(0, []);
    const gs0 = msg0.gameState!;
    expect(gs0.board.boardMode).toBe('seafarers');
    expect(gs0.board.fogNumberDeck ?? []).toHaveLength(0);
    const fogHex = gs0.board.hexes.find((h) => h.terrain === 'fog');
    expect(fogHex?.hiddenTerrain).toBeUndefined();

    // Test parallel GOLD_PICK (human seat 0 + bot seat 2)
    const serverState = ctrl.getPersistedState().gameState!;
    serverState.phase = 'GOLD_PICK';
    serverState.goldReturnPhase = 'MAIN';
    serverState.pendingGoldPicks = { 0: 1, 2: 1 };

    // Out-of-turn / unauthorized action rejected during GOLD_PICK
    const wrongPlayer = ctrl.handleMessage('c2', {
      type: 'GAME_ACTION',
      action: {
        type: 'PICK_GOLD_RESOURCES',
        playerId: 1,
        resources: { lumber: 1, brick: 0, wool: 0, grain: 0, ore: 0 },
      },
    });
    expect(findMessage(wrongPlayer, 'c2', 'ACTION_REJECTED')).toBeDefined();

    // Authorized human pick succeeds while waiting for bot
    const goodPick = ctrl.handleMessage('c1', {
      type: 'GAME_ACTION',
      action: {
        type: 'PICK_GOLD_RESOURCES',
        playerId: 0,
        resources: { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 1 },
      },
    });
    expect(goodPick.some((e) => e.kind === 'BROADCAST_STATE')).toBe(true);
    expect(ctrl.getPersistedState().gameState!.phase).toBe('GOLD_PICK');

    // Alarm steps bot seat 2 to finish GOLD_PICK
    clock.advance(5000);
    const botPick = ctrl.handleAlarm();
    expect(botPick.some((e) => e.kind === 'BROADCAST_STATE')).toBe(true);
    expect(ctrl.getPersistedState().gameState!.phase).toBe('MAIN');
  });

  it('auto-rejects human trades when public card count cannot cover want, while allowing gifts and preserving card-type secrecy', () => {
    const clock = makeClock();
    const ctrl = new RoomController('TRD001', null, clock);
    ctrl.handleMessage('c1', { type: 'HELLO', nickname: 'Іван' });
    ctrl.handleMessage('c2', { type: 'HELLO', nickname: 'Саша' });
    ctrl.handleMessage('c3', { type: 'HELLO', nickname: 'Оля' });
    ctrl.handleMessage('c1', { type: 'UPDATE_LOBBY', playerCount: 4 });
    ctrl.handleMessage('c1', { type: 'START_GAME' });

    const gs = ctrl.getPersistedState().gameState!;
    gs.phase = 'MAIN';
    gs.currentPlayerIndex = 0;
    gs.players[0].resources = { lumber: 2, brick: 0, wool: 0, grain: 0, ore: 0 };
    // Seat 1 has 0 resources (cannot cover any want > 0)
    gs.players[1].resources = zeroBundle();
    // Seat 2 has 1 wool (wrong type for ore, but public card count 1 >= wantTotal 1 -> stays PENDING)
    gs.players[2].resources = { lumber: 0, brick: 0, wool: 1, grain: 0, ore: 0 };
    gs.players[3].resources = zeroBundle();

    // 1) Human trade wanting 1 ore: seat 1 (0 cards) -> REJECT, seat 2 (1 wool) -> PENDING
    ctrl.handleMessage('c1', {
      type: 'PROPOSE_TRADE',
      give: { ...zeroBundle(), lumber: 1 },
      want: { ...zeroBundle(), ore: 1 },
    });
    const offer1 = ctrl.getPersistedState().activeTrade!;
    expect(offer1.responses[1]).toEqual({ kind: 'REJECT' });
    expect(offer1.responses[2]).toEqual({ kind: 'PENDING' });

    // 2) One-sided gift (give: 1 lumber, want: 0): seat 1 (0 cards) -> PENDING and can accept + execute
    ctrl.handleMessage('c1', {
      type: 'PROPOSE_TRADE',
      give: { ...zeroBundle(), lumber: 1 },
      want: zeroBundle(),
    });
    const giftOffer = ctrl.getPersistedState().activeTrade!;
    expect(giftOffer.responses[1]).toEqual({ kind: 'PENDING' });
    expect(giftOffer.responses[2]).toEqual({ kind: 'PENDING' });

    ctrl.handleMessage('c2', { type: 'RESPOND_TRADE', offerId: giftOffer.offerId, accept: true });
    expect(ctrl.getPersistedState().activeTrade!.responses[1]).toEqual({ kind: 'ACCEPT' });
    ctrl.handleMessage('c1', {
      type: 'EXECUTE_TRADE_OFFER',
      offerId: giftOffer.offerId,
      partnerId: 1,
    });
    expect(ctrl.getPersistedState().gameState!.players[1].resources.lumber).toBe(1);

    // 3) One-sided credit request (give: 0, want: 1 lumber): reset seat 1 to 0 -> immediately REJECT
    let curGs = ctrl.getPersistedState().gameState!;
    curGs.players[1].resources = zeroBundle();
    ctrl.handleMessage('c1', {
      type: 'PROPOSE_TRADE',
      give: zeroBundle(),
      want: { ...zeroBundle(), lumber: 1 },
    });
    const creditOffer = ctrl.getPersistedState().activeTrade!;
    expect(creditOffer.responses[1]).toEqual({ kind: 'REJECT' });
    expect(creditOffer.responses[2]).toEqual({ kind: 'PENDING' });

    // 4) Bot proposes a trade wanting 1 resource: human 0 (2 cards) -> PENDING, human 1 (0 cards) -> REJECT;
    // when human 0 rejects, activeTrade clears immediately without waiting for human 1 or 15s timer
    ctrl.getPersistedState().activeTrade = null;
    curGs = ctrl.getPersistedState().gameState!;
    curGs.currentPlayerIndex = 3;
    curGs.turnNumber = 3;
    const v0 = curGs.board.vertices[0];
    v0.building = { playerId: 3, kind: 'settlement' };
    curGs.players[3].remainingPieces.settlement = 4;
    curGs.board.edges[v0.edgeIds[0]].roadPlayerId = 3;
    curGs.players[3].remainingPieces.road = 14;
    curGs.players[3].resources = { lumber: 1, brick: 0, wool: 3, grain: 1, ore: 0 };
    curGs.players[0].resources = { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 2 };
    curGs.players[1].resources = zeroBundle();
    curGs.players[2].resources = zeroBundle();
    ctrl.getPersistedState().botTurnReadyAt = null;
    ctrl.getPersistedState().botTurnContext.humanPrompted = false;
    ctrl.getPersistedState().botTurnContext.attemptedOfferKeys = [];

    clock.advance(5000);
    ctrl.handleAlarm();

    const botOffer = ctrl.getPersistedState().activeTrade;
    expect(botOffer).not.toBeNull();
    expect(botOffer!.proposerId).toBe(3);
    expect(botOffer!.responses[0]).toEqual({ kind: 'PENDING' });
    expect(botOffer!.responses[1]).toEqual({ kind: 'REJECT' });
    expect(botOffer!.responses[2]).toEqual({ kind: 'REJECT' });

    ctrl.handleMessage('c1', {
      type: 'RESPOND_TRADE',
      offerId: botOffer!.offerId,
      accept: false,
    });
    expect(ctrl.getPersistedState().activeTrade).toBeNull();
  });
});
