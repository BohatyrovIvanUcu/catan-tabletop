import {
  chooseBotAction,
  evaluateTradeOffer,
  proposeBotTrade,
  type BotTurnTradeContext,
} from '../src/engine/ai.ts';
import { buildPublicView, sanitizeEvent } from '../src/engine/publicView.ts';
import { createRng, type SeededRng } from '../src/engine/rng.ts';
import {
  applyAction,
  canAfford,
  createInitialState,
  getTotalResourceCount,
} from '../src/engine/rules.ts';
import { sanitizeGameStateForViewer } from '../src/engine/sanitize.ts';
import {
  BASE_PLAYER_COLORS,
  EXPANSION_PLAYER_COLORS,
  RESOURCE_TYPES,
  getAllowedColorsForBoardMode,
  getBoardModeForPlayerCount,
  isExpansion56BoardMode,
  isSeafarersBoardMode,
  resolveBoardMode,
  type BoardMode,
  type GameConfig,
  type GameEvent,
  type GameState,
  type PlayerColor,
  type PlayerConfig,
  type ResourceBundle,
  type ResourceType,
} from '../src/engine/types.ts';
import {
  sanitizeNickname,
  type ActiveOnlineTrade,
  type ClientMessage,
  type LobbySettings,
  type PublicRoomSeat,
  type PublicRoomSnapshot,
  type RoomStatus,
  type ServerMessage,
  type TradeSeatResponse,
} from '../src/multiplayer/protocol.ts';

export const BOT_DELAY_1X_MS = 2200;
export const BOT_DELAY_2X_MS = 1100;
export const BOT_INITIAL_DELAY_MS = 4500;
export const BOT_TRADE_TIMEOUT_MS = 15_000;
export const IDLE_GC_MS = 2 * 60 * 60 * 1000;
export const FINISHED_GC_MS = 24 * 60 * 60 * 1000;
export const WS_RATE_LIMIT_BURST = 25;
export const WS_RATE_LIMIT_REFILL_PER_SEC = 8;
export const WS_RATE_LIMIT_MAX_STRIKES = 15;

interface RateLimitBucket {
  tokens: number;
  lastRefillAt: number;
  strikes: number;
}

const COLOR_ORDER: readonly PlayerColor[] = EXPANSION_PLAYER_COLORS;

export interface RoomSeat extends PublicRoomSeat {
  playerToken: string | null;
}

export interface PersistedBotTurnContext {
  lastTurnKey: string | null;
  tradesExecuted: number;
  acquiredResources: ResourceType[];
  humanPrompted: boolean;
  attemptedOfferKeys: string[];
}

export interface PersistedRoomState {
  roomCode: string;
  status: RoomStatus;
  createdAt: number;
  lastActivityAt: number;
  hostSeatIndex: number;
  settings: LobbySettings;
  seats: RoomSeat[];
  gameState: GameState | null;
  activeTrade: ActiveOnlineTrade | null;
  botTurnContext: PersistedBotTurnContext;
  botTurnReadyAt: number | null;
  seq: number;
}

export type RoomEffect =
  | { kind: 'SEND'; connId: string; message: ServerMessage }
  | { kind: 'BROADCAST_STATE'; events: GameEvent[] }
  | { kind: 'CLOSE'; connId: string; code: number; reason: string }
  | { kind: 'PERSIST' }
  | { kind: 'DELETE_STORAGE' };

export interface RoomControllerDeps {
  now?: () => number;
  uuid?: () => string;
  seed?: () => number;
}

function createEmptyBotTurnContext(): PersistedBotTurnContext {
  return {
    lastTurnKey: null,
    tradesExecuted: 0,
    acquiredResources: [],
    humanPrompted: false,
    attemptedOfferKeys: [],
  };
}

function createInitialSeats(playerCount: 3 | 4 | 5 | 6): RoomSeat[] {
  const seats: RoomSeat[] = [];
  for (let i = 0; i < playerCount; i++) {
    seats.push({
      seatIndex: i,
      kind: 'empty',
      nickname: '',
      color: COLOR_ORDER[i],
      playerToken: null,
      connected: false,
      botTakeover: false,
    });
  }
  return seats;
}

function makeStepRng(state: GameState, actorId: number): SeededRng {
  const seed =
    (state.rngState ^
      Math.imul(actorId + 1, 0x9e3779b9) ^
      Math.imul(state.turnNumber + 1, 0x85ebca6b) ^
      Math.imul(state.eventHistory.length + 1, 0xc2b2ae35)) >>>
    0;
  return createRng(seed);
}

function makeOfferKey(
  proposerId: number,
  give: ResourceBundle,
  want: ResourceBundle,
): string {
  const g = RESOURCE_TYPES.map((r) => give[r]).join(',');
  const w = RESOURCE_TYPES.map((r) => want[r]).join(',');
  return `${proposerId}|${g}|${w}`;
}

function hasOverlappingResource(give: ResourceBundle, want: ResourceBundle): boolean {
  for (const r of RESOURCE_TYPES) {
    if (give[r] > 0 && want[r] > 0) return true;
  }
  return false;
}

function defaultUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

function defaultSeed(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] >>> 0;
  }
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}

export class RoomController {
  private state: PersistedRoomState;
  private readonly now: () => number;
  private readonly uuid: () => string;
  private readonly seed: () => number;
  private readonly connToSeat = new Map<string, number>();
  private readonly seatToConn = new Map<number, string>();
  private readonly rateLimits = new Map<string, RateLimitBucket>();

  constructor(
    roomCode: string,
    persisted?: PersistedRoomState | null,
    deps: RoomControllerDeps = {},
  ) {
    this.now = deps.now ?? (() => Date.now());
    this.uuid = deps.uuid ?? defaultUuid;
    this.seed = deps.seed ?? defaultSeed;

    if (persisted) {
      this.state = persisted;
      if (!this.state.settings.boardMode) {
        this.state.settings.boardMode = getBoardModeForPlayerCount(
          this.state.settings.playerCount,
        );
      }
      // Connection flags are reconciled from live sockets via restoreConnection()
      for (const seat of this.state.seats) {
        seat.connected = false;
      }
    } else {
      const ts = this.now();
      this.state = {
        roomCode,
        status: 'lobby',
        createdAt: ts,
        lastActivityAt: ts,
        hostSeatIndex: 0,
        settings: {
          boardMode: 'base',
          playerCount: 4,
          mapPreset: 'classic',
          botDifficulty: 'medium',
          botSpeed: 1,
        },
        seats: createInitialSeats(4),
        gameState: null,
        activeTrade: null,
        botTurnContext: createEmptyBotTurnContext(),
        botTurnReadyAt: null,
        seq: 0,
      };
    }
  }

  getPersistedState(): PersistedRoomState {
    return this.state;
  }

  getSeatForConn(connId: string): number | null {
    return this.connToSeat.get(connId) ?? null;
  }

  restoreConnection(connId: string, seatIndex: number, playerToken: string): boolean {
    const seat = this.state.seats[seatIndex];
    if (!seat || seat.kind !== 'human' || seat.playerToken !== playerToken) {
      return false;
    }
    const prevConn = this.seatToConn.get(seatIndex);
    if (prevConn && prevConn !== connId) {
      this.connToSeat.delete(prevConn);
    }
    this.connToSeat.set(connId, seatIndex);
    this.seatToConn.set(seatIndex, connId);
    seat.connected = true;
    return true;
  }

  buildPublicRoomSnapshot(): PublicRoomSnapshot {
    return {
      roomCode: this.state.roomCode,
      status: this.state.status,
      hostSeatIndex: this.state.hostSeatIndex,
      settings: { ...this.state.settings },
      seats: this.state.seats.map((s) => ({
        seatIndex: s.seatIndex,
        kind: s.kind,
        nickname: s.nickname,
        color: s.color,
        connected: s.connected,
        botTakeover: s.botTakeover,
      })),
    };
  }

  buildRoomStateMessageForSeat(
    seatIndex: number,
    events: GameEvent[] = [],
  ): Extract<ServerMessage, { type: 'ROOM_STATE' }> {
    const gs = this.state.gameState
      ? sanitizeGameStateForViewer(this.state.gameState, seatIndex)
      : null;
    const sanitizedEvents = events.map((ev) => sanitizeEvent(ev, seatIndex));

    return {
      type: 'ROOM_STATE',
      room: this.buildPublicRoomSnapshot(),
      gameState: gs,
      activeTrade: this.state.activeTrade
        ? {
            ...this.state.activeTrade,
            give: { ...this.state.activeTrade.give },
            want: { ...this.state.activeTrade.want },
            responses: { ...this.state.activeTrade.responses },
          }
        : null,
      events: sanitizedEvents,
      seq: this.state.seq,
    };
  }

  private touch(): void {
    this.state.lastActivityAt = this.now();
    this.state.seq += 1;
  }

  private isBotControlledSeat(seatIndex: number): boolean {
    const seat = this.state.seats[seatIndex];
    if (!seat) return false;
    return seat.kind === 'bot' || seat.botTakeover;
  }

  private syncBotNicknames(): void {
    let botIndex = 1;
    for (const seat of this.state.seats) {
      if (seat.kind === 'bot') {
        seat.nickname = `Bot ${botIndex}`;
        botIndex += 1;
      }
    }
  }

  private hasConnectedHuman(): boolean {
    return this.state.seats.some((s) => s.kind === 'human' && s.connected);
  }

  private migrateHostIfNeeded(): void {
    const currentHost = this.state.seats[this.state.hostSeatIndex];
    if (currentHost && currentHost.kind === 'human' && currentHost.connected) {
      return;
    }
    const nextHost = this.state.seats.find(
      (s) => s.kind === 'human' && s.connected,
    );
    if (nextHost) {
      this.state.hostSeatIndex = nextHost.seatIndex;
    }
  }

  private syncBotTurnContext(gameState: GameState): void {
    const key = `${gameState.turnNumber}:${gameState.pairedTurnStage ?? 'BASE'}:${gameState.currentPlayerIndex}`;
    if (key !== this.state.botTurnContext.lastTurnKey) {
      this.state.botTurnContext = {
        lastTurnKey: key,
        tradesExecuted: 0,
        acquiredResources: [],
        humanPrompted: false,
        attemptedOfferKeys: [],
      };
    }
  }

  private toAiTradeContext(): BotTurnTradeContext {
    return {
      tradesExecuted: this.state.botTurnContext.tradesExecuted,
      acquiredResources: new Set(this.state.botTurnContext.acquiredResources),
      humanPrompted: this.state.botTurnContext.humanPrompted,
    };
  }

  private recordAcquiredResources(want: ResourceBundle): void {
    const set = new Set(this.state.botTurnContext.acquiredResources);
    for (const r of RESOURCE_TYPES) {
      if (want[r] > 0) set.add(r);
    }
    this.state.botTurnContext.acquiredResources = Array.from(set);
  }

  private reject(
    connId: string,
    reason: string,
    clientSeq?: number,
  ): RoomEffect[] {
    return [
      {
        kind: 'SEND',
        connId,
        message:
          clientSeq !== undefined
            ? { type: 'ACTION_REJECTED', reason, clientSeq }
            : { type: 'ACTION_REJECTED', reason },
      },
    ];
  }

  private needsBotStep(): boolean {
    if (!this.hasConnectedHuman()) return false;
    if (this.state.status !== 'playing') return false;
    const gs = this.state.gameState;
    if (!gs || gs.phase === 'GAME_OVER') return false;
    if (this.state.activeTrade !== null) return false;

    if (gs.phase === 'DISCARD') {
      return gs.pendingDiscardPlayerIds.some((id) => this.isBotControlledSeat(id));
    }
    if (gs.phase === 'GOLD_PICK') {
      const pending = gs.pendingGoldPicks ?? {};
      return Object.entries(pending).some(
        ([id, count]) => count > 0 && this.isBotControlledSeat(Number(id)),
      );
    }

    return this.isBotControlledSeat(gs.currentPlayerIndex);
  }

  private hasPendingHumanOnBotTrade(): boolean {
    const trade = this.state.activeTrade;
    if (!trade || trade.expiresAt === null) return false;
    return this.state.seats.some(
      (s) =>
        s.seatIndex !== trade.proposerId &&
        !this.isBotControlledSeat(s.seatIndex) &&
        s.connected &&
        trade.responses[s.seatIndex]?.kind === 'PENDING',
    );
  }

  private scheduleBotStepAfterDelay(delayMs: number): void {
    if (this.needsBotStep()) {
      this.state.botTurnReadyAt = this.now() + delayMs;
    } else {
      this.state.botTurnReadyAt = null;
    }
  }

  private getBotDelayMs(): number {
    return this.state.settings.botSpeed === 2 ? BOT_DELAY_2X_MS : BOT_DELAY_1X_MS;
  }

  getNextAlarmTimestamp(): number | null {
    const candidates: number[] = [];

    if (this.state.activeTrade?.expiresAt !== null && this.state.activeTrade?.expiresAt !== undefined) {
      candidates.push(this.state.activeTrade.expiresAt);
    }

    if (this.needsBotStep()) {
      candidates.push(this.state.botTurnReadyAt ?? this.now() + this.getBotDelayMs());
    }

    if (!this.hasConnectedHuman()) {
      candidates.push(this.state.lastActivityAt + IDLE_GC_MS);
    } else if (this.state.status === 'finished') {
      candidates.push(this.state.lastActivityAt + FINISHED_GC_MS);
    }

    if (candidates.length === 0) return null;
    return Math.min(...candidates);
  }

  consumeRateLimit(connId: string): 'ok' | 'throttled' | 'disconnect' {
    const now = this.now();
    let bucket = this.rateLimits.get(connId);
    if (!bucket) {
      bucket = { tokens: WS_RATE_LIMIT_BURST, lastRefillAt: now, strikes: 0 };
      this.rateLimits.set(connId, bucket);
    }

    const elapsedSec = Math.max(0, (now - bucket.lastRefillAt) / 1000);
    if (elapsedSec > 0) {
      bucket.tokens = Math.min(
        WS_RATE_LIMIT_BURST,
        bucket.tokens + elapsedSec * WS_RATE_LIMIT_REFILL_PER_SEC,
      );
      bucket.lastRefillAt = now;
    }

    if (bucket.tokens >= 1) {
      bucket.tokens -= 1;
      bucket.strikes = 0;
      return 'ok';
    }

    bucket.strikes += 1;
    return bucket.strikes >= WS_RATE_LIMIT_MAX_STRIKES ? 'disconnect' : 'throttled';
  }

  private buildRateLimitEffects(
    connId: string,
    status: 'throttled' | 'disconnect',
  ): RoomEffect[] {
    const errorEffect: RoomEffect = {
      kind: 'SEND',
      connId,
      message: {
        type: 'ERROR',
        code: 'RATE_LIMITED',
        message: 'Too many requests, please slow down',
      },
    };
    if (status === 'disconnect') {
      const disconnectEffects = this.handleDisconnect(connId);
      return [
        errorEffect,
        { kind: 'CLOSE', connId, code: 1008, reason: 'Rate limit exceeded' },
        ...disconnectEffects,
      ];
    }
    return [errorEffect];
  }

  private mixFreshEntropyForAction(
    gs: GameState,
    action: Extract<ClientMessage, { type: 'GAME_ACTION' }>['action'],
  ): GameState {
    if (
      action.type !== 'ROLL_DICE' &&
      action.type !== 'STEAL_CARD' &&
      action.type !== 'ATTACK_PIRATE_FORTRESS' &&
      action.type !== 'MOVE_PIRATE' &&
      action.type !== 'BUILD_SHIP' &&
      action.type !== 'MOVE_SHIP' &&
      action.type !== 'BUILD_SETTLEMENT'
    ) {
      return gs;
    }
    const mixed =
      (Math.imul(gs.rngState ^ 0x9e3779b9, 0x85ebca6b) ^ this.seed()) >>> 0;
    return { ...gs, rngState: mixed };
  }

  handleMessage(connId: string, msg: ClientMessage): RoomEffect[] {
    const rateStatus = this.consumeRateLimit(connId);
    if (rateStatus !== 'ok') {
      return this.buildRateLimitEffects(connId, rateStatus);
    }

    if (msg.type === 'PING') {
      return [{ kind: 'SEND', connId, message: { type: 'PONG', ts: msg.ts } }];
    }

    if (msg.type === 'HELLO') {
      return this.handleHello(connId, msg.nickname, msg.playerToken);
    }

    const seatIndex = this.connToSeat.get(connId);
    if (seatIndex === undefined) {
      return [
        {
          kind: 'SEND',
          connId,
          message: {
            type: 'ERROR',
            code: 'UNAUTHORIZED',
            message: 'Send HELLO before other commands',
          },
        },
      ];
    }

    switch (msg.type) {
      case 'UPDATE_LOBBY':
        return this.handleUpdateLobby(connId, seatIndex, msg);
      case 'SELECT_COLOR':
        return this.handleSelectColor(connId, seatIndex, msg.color);
      case 'TOGGLE_SEAT_BOT':
        return this.handleToggleSeatBot(connId, seatIndex, msg.seatIndex, msg.mode);
      case 'KICK_PLAYER':
        return this.handleKickPlayer(connId, seatIndex, msg.seatIndex);
      case 'START_GAME':
        return this.handleStartGame(connId, seatIndex);
      case 'GAME_ACTION':
        return this.handleGameAction(connId, seatIndex, msg.action, msg.clientSeq);
      case 'PROPOSE_TRADE':
        return this.handleProposeTrade(connId, seatIndex, msg.give, msg.want);
      case 'RESPOND_TRADE':
        return this.handleRespondTrade(connId, seatIndex, msg.offerId, msg.accept);
      case 'EXECUTE_TRADE_OFFER':
        return this.handleExecuteTradeOffer(connId, seatIndex, msg.offerId, msg.partnerId);
      case 'CANCEL_TRADE':
        return this.handleCancelTrade(connId, seatIndex, msg.offerId);
      case 'SET_BOT_TAKEOVER':
        return this.handleSetBotTakeover(connId, seatIndex, msg.seatIndex, msg.enabled);
      case 'RETURN_TO_LOBBY':
        return this.handleReturnToLobby(connId, seatIndex);
      case 'LEAVE_ROOM':
        return this.handleLeaveRoom(connId, seatIndex);
    }
  }

  private handleHello(
    connId: string,
    rawNickname: string,
    playerToken?: string,
  ): RoomEffect[] {
    const effects: RoomEffect[] = [];

    // 1. Reconnect path via matching playerToken
    if (playerToken) {
      const existing = this.state.seats.find(
        (s) => s.kind === 'human' && s.playerToken === playerToken,
      );
      if (existing) {
        const prevConn = this.seatToConn.get(existing.seatIndex);
        if (prevConn && prevConn !== connId) {
          this.connToSeat.delete(prevConn);
          effects.push({
            kind: 'CLOSE',
            connId: prevConn,
            code: 4001,
            reason: 'Replaced by newer connection',
          });
        }
        this.connToSeat.set(connId, existing.seatIndex);
        this.seatToConn.set(existing.seatIndex, connId);
        existing.connected = true;
        existing.botTakeover = false;
        // Cancel any in-flight bot-takeover trade on this seat so an alarm cannot trade for the returned human
        if (
          this.state.activeTrade &&
          this.state.activeTrade.proposerId === existing.seatIndex &&
          this.state.activeTrade.expiresAt !== null
        ) {
          this.state.activeTrade = null;
        }
        if (this.state.status === 'lobby' && rawNickname.trim().length > 0) {
          existing.nickname = sanitizeNickname(
            rawNickname,
            existing.nickname || `Player ${existing.seatIndex + 1}`,
          );
        }
        this.migrateHostIfNeeded();
        if (!this.needsBotStep()) {
          this.state.botTurnReadyAt = null;
        } else if (this.state.botTurnReadyAt === null) {
          this.scheduleBotStepAfterDelay(this.getBotDelayMs());
        }
        this.touch();
        effects.push({
          kind: 'SEND',
          connId,
          message: {
            type: 'WELCOME',
            roomCode: this.state.roomCode,
            seatIndex: existing.seatIndex,
            playerToken: existing.playerToken!,
          },
        });
        effects.push({ kind: 'PERSIST' });
        effects.push({ kind: 'BROADCAST_STATE', events: [] });
        return effects;
      }
    }

    // 2. New join path — allowed only in lobby
    if (this.state.status !== 'lobby') {
      return [
        {
          kind: 'SEND',
          connId,
          message: {
            type: 'ERROR',
            code: 'MATCH_ALREADY_STARTED',
            message: 'Match already started',
          },
        },
        { kind: 'CLOSE', connId, code: 4004, reason: 'Match already started' },
      ];
    }

    const hadHumans = this.state.seats.some((s) => s.kind === 'human');
    const normalizedNick = sanitizeNickname(rawNickname, '');
    let target =
      normalizedNick.length > 0
        ? this.state.seats.find(
            (s) =>
              s.kind === 'human' &&
              !s.connected &&
              s.nickname.toLowerCase() === normalizedNick.toLowerCase(),
          )
        : undefined;
    if (!target) {
      target = this.state.seats.find((s) => s.kind === 'empty');
    }
    if (!target) {
      target = this.state.seats.find((s) => s.kind === 'bot');
    }
    if (!target) {
      return [
        {
          kind: 'SEND',
          connId,
          message: {
            type: 'ERROR',
            code: 'ROOM_FULL',
            message: 'Room is full',
          },
        },
        { kind: 'CLOSE', connId, code: 4003, reason: 'Room full' },
      ];
    }

    const newToken = this.uuid();
    target.kind = 'human';
    target.nickname = sanitizeNickname(rawNickname, `Player ${target.seatIndex + 1}`);
    target.playerToken = newToken;
    target.connected = true;
    target.botTakeover = false;
    this.syncBotNicknames();

    if (!hadHumans) {
      this.state.hostSeatIndex = target.seatIndex;
    } else {
      this.migrateHostIfNeeded();
    }

    this.connToSeat.set(connId, target.seatIndex);
    this.seatToConn.set(target.seatIndex, connId);
    this.touch();

    effects.push({
      kind: 'SEND',
      connId,
      message: {
        type: 'WELCOME',
        roomCode: this.state.roomCode,
        seatIndex: target.seatIndex,
        playerToken: newToken,
      },
    });
    effects.push({ kind: 'PERSIST' });
    effects.push({ kind: 'BROADCAST_STATE', events: [] });
    return effects;
  }

  private handleUpdateLobby(
    connId: string,
    seatIndex: number,
    msg: Extract<ClientMessage, { type: 'UPDATE_LOBBY' }>,
  ): RoomEffect[] {
    if (this.state.status !== 'lobby' || seatIndex !== this.state.hostSeatIndex) {
      return this.reject(connId, 'Only the host can update lobby settings');
    }

    const currentMode: BoardMode =
      this.state.settings.boardMode ?? getBoardModeForPlayerCount(this.state.settings.playerCount);
    const currentCount = this.state.settings.playerCount;

    let targetMode: BoardMode = msg.boardMode ?? currentMode;
    let targetCount: 3 | 4 | 5 | 6 = msg.playerCount ?? currentCount;

    if (msg.boardMode !== undefined && msg.playerCount === undefined) {
      if ((targetMode === 'base' || targetMode === 'seafarers') && targetCount >= 5) {
        targetCount = 4;
      } else if (isExpansion56BoardMode(targetMode) && targetCount <= 4) {
        targetCount = 6;
      }
    } else if (msg.playerCount !== undefined && msg.boardMode === undefined) {
      targetMode = resolveBoardMode(
        isSeafarersBoardMode(currentMode) ? 'seafarers' : 'base',
        targetCount,
      );
    }

    const validForMode =
      ((targetMode === 'base' || targetMode === 'seafarers') &&
        (targetCount === 3 || targetCount === 4)) ||
      (isExpansion56BoardMode(targetMode) && (targetCount === 5 || targetCount === 6));
    if (!validForMode) {
      return this.reject(connId, `Invalid player count ${targetCount} for mode ${targetMode}`);
    }

    if (targetCount !== currentCount) {
      if (targetCount < currentCount) {
        const occupiedTail = this.state.seats
          .slice(targetCount)
          .some((s) => s.kind === 'human');
        if (occupiedTail) {
          return this.reject(
            connId,
            `Cannot reduce to ${targetCount} players while seats above ${targetCount} are occupied`,
          );
        }
        this.state.seats = this.state.seats.slice(0, targetCount);
      } else {
        const allowedColors = getAllowedColorsForBoardMode(targetMode);
        const usedColors = new Set(this.state.seats.map((s) => s.color));
        for (let idx = this.state.seats.length; idx < targetCount; idx++) {
          const freeColor = allowedColors.find((c) => !usedColors.has(c)) ?? 'white';
          usedColors.add(freeColor);
          this.state.seats.push({
            seatIndex: idx,
            kind: 'empty',
            nickname: '',
            color: freeColor,
            playerToken: null,
            connected: false,
            botTakeover: false,
          });
        }
      }
      this.state.settings.playerCount = targetCount;
      this.syncBotNicknames();
    }

    if (!isExpansion56BoardMode(targetMode)) {
      const baseSet = new Set<PlayerColor>(BASE_PLAYER_COLORS);
      const usedBase = new Set<PlayerColor>(
        this.state.seats.filter((s) => baseSet.has(s.color)).map((s) => s.color),
      );
      for (const seat of this.state.seats) {
        if (!baseSet.has(seat.color)) {
          const replacement = BASE_PLAYER_COLORS.find((c) => !usedBase.has(c)) ?? 'red';
          seat.color = replacement;
          usedBase.add(replacement);
        }
      }
    }
    this.state.settings.boardMode = targetMode;

    if (msg.mapPreset !== undefined) {
      this.state.settings.mapPreset = msg.mapPreset;
    }

    if (isSeafarersBoardMode(targetMode)) {
      const nextSf = msg.seafarers ??
        this.state.settings.seafarers ?? {
          scenarioId: 'heading_for_new_shores',
          mapVariant: 'official',
          newWorldGoldRivers: true,
        };
      const syncedVariant =
        nextSf.scenarioId === 'pirate_islands'
          ? 'official'
          : this.state.settings.mapPreset === 'random_balanced'
            ? 'random'
            : 'official';
      this.state.settings.seafarers = { ...nextSf, mapVariant: syncedVariant };
    } else if (msg.seafarers !== undefined) {
      this.state.settings.seafarers = { ...msg.seafarers };
    }

    if (msg.botDifficulty !== undefined) {
      this.state.settings.botDifficulty = msg.botDifficulty;
    }
    if (msg.botSpeed !== undefined) {
      this.state.settings.botSpeed = msg.botSpeed;
    }

    this.touch();
    return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events: [] }];
  }

  private handleSelectColor(
    connId: string,
    seatIndex: number,
    color: PlayerColor,
  ): RoomEffect[] {
    if (this.state.status !== 'lobby') {
      return this.reject(connId, 'Colors can only be changed in the lobby');
    }
    const mode: BoardMode =
      this.state.settings.boardMode ?? getBoardModeForPlayerCount(this.state.settings.playerCount);
    if (!getAllowedColorsForBoardMode(mode).includes(color)) {
      return this.reject(connId, 'This color is only available in the 5-6 player extension');
    }
    const mine = this.state.seats[seatIndex];
    if (!mine) return this.reject(connId, 'Invalid seat');
    if (mine.color === color) return [];

    const holder = this.state.seats.find((s) => s.color === color);
    if (holder && holder.seatIndex !== seatIndex && holder.kind === 'human') {
      return this.reject(connId, 'Color already taken by another player');
    }
    if (holder && holder.seatIndex !== seatIndex) {
      holder.color = mine.color;
    }
    mine.color = color;
    this.touch();
    return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events: [] }];
  }

  private handleToggleSeatBot(
    connId: string,
    seatIndex: number,
    targetSeatIndex: number,
    mode: 'bot' | 'empty',
  ): RoomEffect[] {
    if (this.state.status !== 'lobby' || seatIndex !== this.state.hostSeatIndex) {
      return this.reject(connId, 'Only the host can configure bot seats');
    }
    const target = this.state.seats[targetSeatIndex];
    if (!target || target.kind === 'human') {
      return this.reject(connId, 'Cannot toggle a human seat');
    }
    target.kind = mode;
    target.nickname = '';
    this.syncBotNicknames();
    this.touch();
    return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events: [] }];
  }

  private handleKickPlayer(
    connId: string,
    seatIndex: number,
    targetSeatIndex: number,
  ): RoomEffect[] {
    if (this.state.status !== 'lobby' || seatIndex !== this.state.hostSeatIndex) {
      return this.reject(connId, 'Only the host can kick players');
    }
    if (targetSeatIndex === seatIndex) {
      return this.reject(connId, 'Host cannot kick self');
    }
    const target = this.state.seats[targetSeatIndex];
    if (!target || target.kind !== 'human') {
      return this.reject(connId, 'Target seat is not a human player');
    }

    const effects: RoomEffect[] = [];
    const targetConn = this.seatToConn.get(targetSeatIndex);
    if (targetConn) {
      this.seatToConn.delete(targetSeatIndex);
      this.connToSeat.delete(targetConn);
      effects.push({
        kind: 'SEND',
        connId: targetConn,
        message: { type: 'ERROR', code: 'KICKED', message: 'Removed by host' },
      });
      effects.push({ kind: 'CLOSE', connId: targetConn, code: 4002, reason: 'Kicked' });
    }

    target.kind = 'empty';
    target.nickname = '';
    target.playerToken = null;
    target.connected = false;
    target.botTakeover = false;

    this.touch();
    effects.push({ kind: 'PERSIST' });
    effects.push({ kind: 'BROADCAST_STATE', events: [] });
    return effects;
  }

  private handleStartGame(connId: string, seatIndex: number): RoomEffect[] {
    if (this.state.status !== 'lobby' || seatIndex !== this.state.hostSeatIndex) {
      return this.reject(connId, 'Only the host can start the match');
    }

    let botIndex = 1;
    const players: PlayerConfig[] = this.state.seats.map((seat) => {
      if (seat.kind === 'human') {
        return {
          name: seat.nickname || `Player ${seat.seatIndex + 1}`,
          color: seat.color,
          isHuman: true,
          difficulty: this.state.settings.botDifficulty,
        };
      }
      seat.kind = 'bot';
      seat.nickname = `Bot ${botIndex}`;
      seat.playerToken = null;
      seat.connected = false;
      seat.botTakeover = false;
      const cfg: PlayerConfig = {
        name: `Bot ${botIndex}`,
        color: seat.color,
        isHuman: false,
        difficulty: this.state.settings.botDifficulty,
      };
      botIndex += 1;
      return cfg;
    });

    const boardMode: BoardMode =
      this.state.settings.boardMode ?? getBoardModeForPlayerCount(players.length);
    const config: GameConfig = {
      players,
      mapPreset: this.state.settings.mapPreset,
      boardMode,
      ...(isSeafarersBoardMode(boardMode)
        ? (() => {
            const sf = this.state.settings.seafarers ?? {
              scenarioId: 'heading_for_new_shores',
              mapVariant: 'official',
              newWorldGoldRivers: true,
            };
            return {
              seafarers: {
                ...sf,
                mapVariant:
                  sf.scenarioId === 'pirate_islands'
                    ? 'official'
                    : this.state.settings.mapPreset === 'random_balanced'
                      ? 'random'
                      : 'official',
              },
            };
          })()
        : {}),
      seed: this.seed(),
      rngSeed: this.seed(),
      rollForTurnOrder: true,
    };

    const initial = createInitialState(config);
    this.state.status = 'playing';
    this.state.gameState = initial;
    this.state.activeTrade = null;
    this.state.botTurnContext = createEmptyBotTurnContext();
    this.syncBotTurnContext(initial);
    this.scheduleBotStepAfterDelay(BOT_INITIAL_DELAY_MS);
    this.touch();

    return [
      { kind: 'PERSIST' },
      { kind: 'BROADCAST_STATE', events: [...initial.eventHistory] },
    ];
  }

  private handleGameAction(
    connId: string,
    seatIndex: number,
    action: Extract<ClientMessage, { type: 'GAME_ACTION' }>['action'],
    clientSeq?: number,
  ): RoomEffect[] {
    if (this.state.status !== 'playing' || !this.state.gameState) {
      return this.reject(connId, 'Match is not active', clientSeq);
    }
    const gs = this.state.gameState;
    if (gs.phase === 'GAME_OVER') {
      return this.reject(connId, 'Match already finished', clientSeq);
    }
    if (action.type === 'EXECUTE_TRADE') {
      return this.reject(
        connId,
        'Use PROPOSE_TRADE / EXECUTE_TRADE_OFFER for domestic trades',
        clientSeq,
      );
    }

    if (action.type === 'DISCARD_RESOURCES') {
      if (
        gs.phase !== 'DISCARD' ||
        action.playerId !== seatIndex ||
        !gs.pendingDiscardPlayerIds.includes(seatIndex)
      ) {
        return this.reject(connId, 'Not authorized to discard for this player', clientSeq);
      }
    } else if (action.type === 'PICK_GOLD_RESOURCES') {
      if (
        gs.phase !== 'GOLD_PICK' ||
        action.playerId !== seatIndex ||
        (gs.pendingGoldPicks?.[seatIndex] ?? 0) <= 0
      ) {
        return this.reject(connId, 'Not authorized to pick gold resources for this player', clientSeq);
      }
    } else {
      if (gs.phase === 'DISCARD') {
        return this.reject(connId, 'Waiting for players to discard cards', clientSeq);
      }
      if (gs.phase === 'GOLD_PICK') {
        return this.reject(connId, 'Waiting for players to pick gold resources', clientSeq);
      }
      if (gs.currentPlayerIndex !== seatIndex) {
        return this.reject(connId, 'Not your turn', clientSeq);
      }
    }

    let result: { state: GameState; events: GameEvent[] };
    try {
      result = applyAction(this.mixFreshEntropyForAction(gs, action), action);
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Illegal action';
      return this.reject(connId, reason, clientSeq);
    }

    this.state.gameState = result.state;
    this.state.activeTrade = null;
    if (result.state.phase === 'GAME_OVER') {
      this.state.status = 'finished';
      this.state.botTurnReadyAt = null;
    } else {
      this.syncBotTurnContext(result.state);
      this.scheduleBotStepAfterDelay(this.getBotDelayMs());
    }
    this.touch();

    return [
      { kind: 'PERSIST' },
      { kind: 'BROADCAST_STATE', events: result.events },
    ];
  }

  private handleProposeTrade(
    connId: string,
    seatIndex: number,
    give: ResourceBundle,
    want: ResourceBundle,
  ): RoomEffect[] {
    const gs = this.state.gameState;
    if (this.state.status !== 'playing' || !gs || gs.phase !== 'MAIN') {
      return this.reject(connId, 'Can only trade during MAIN phase');
    }
    if (gs.pairedTurnStage === 'SECOND') {
      return this.reject(
        connId,
        "Domestic trading is not allowed during the second player's adapted turn",
      );
    }
    if (gs.currentPlayerIndex !== seatIndex) {
      return this.reject(connId, 'Only the active player can propose a trade');
    }
    const giveTotal = getTotalResourceCount(give);
    const wantTotal = getTotalResourceCount(want);
    if (giveTotal + wantTotal <= 0 || hasOverlappingResource(give, want)) {
      return this.reject(connId, 'Invalid trade bundle');
    }
    const isOneSided = giveTotal === 0 || wantTotal === 0;
    const hasHumanResponder = this.state.seats.some(
      (s) => s.seatIndex !== seatIndex && !this.isBotControlledSeat(s.seatIndex),
    );
    if (isOneSided && !hasHumanResponder) {
      return this.reject(connId, 'One-sided transfers require another human player');
    }
    const proposer = gs.players[seatIndex];
    if (!canAfford(proposer.resources, give)) {
      return this.reject(connId, 'Insufficient resources for trade offer');
    }

    const responses: Record<number, TradeSeatResponse> = {};
    for (const seat of this.state.seats) {
      if (seat.seatIndex === seatIndex) continue;
      if (this.isBotControlledSeat(seat.seatIndex)) {
        const view = buildPublicView(gs, seat.seatIndex);
        const rng = makeStepRng(gs, seat.seatIndex);
        responses[seat.seatIndex] = evaluateTradeOffer(
          view,
          seatIndex,
          give,
          want,
          gs.players[seat.seatIndex].difficulty,
          rng,
        );
      } else {
        // Gate strictly on public total resource count — NEVER leak specific card types
        const humanCardCount = getTotalResourceCount(gs.players[seat.seatIndex].resources);
        responses[seat.seatIndex] =
          wantTotal > 0 && humanCardCount < wantTotal
            ? { kind: 'REJECT' }
            : { kind: 'PENDING' };
      }
    }

    this.state.activeTrade = {
      offerId: this.uuid(),
      proposerId: seatIndex,
      give: { ...give },
      want: { ...want },
      responses,
      expiresAt: null,
    };
    this.touch();

    return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events: [] }];
  }

  private handleRespondTrade(
    connId: string,
    seatIndex: number,
    offerId: string,
    accept: boolean,
  ): RoomEffect[] {
    const gs = this.state.gameState;
    const trade = this.state.activeTrade;
    if (this.state.status !== 'playing' || !gs || gs.phase !== 'MAIN' || !trade) {
      return this.reject(connId, 'No active trade offer');
    }
    if (trade.offerId !== offerId) {
      return this.reject(connId, 'Stale trade offer');
    }
    if (trade.proposerId === seatIndex) {
      return this.reject(connId, 'Proposer cannot respond to own offer');
    }
    if (!(seatIndex in trade.responses)) {
      return this.reject(connId, 'Seat is not a participant in this trade');
    }

    if (accept) {
      const responder = gs.players[seatIndex];
      if (!canAfford(responder.resources, trade.want)) {
        return this.reject(connId, 'Insufficient resources to accept trade');
      }
    }

    const isBotOffer = this.isBotControlledSeat(trade.proposerId);

    if (isBotOffer) {
      if (accept) {
        // First-to-Accept executes immediately on bot-proposed trades
        const proposer = gs.players[trade.proposerId];
        if (!canAfford(proposer.resources, trade.give)) {
          this.state.activeTrade = null;
          this.scheduleBotStepAfterDelay(this.getBotDelayMs());
          this.touch();
          return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events: [] }];
        }

        const { state: nextState, events } = applyAction(gs, {
          type: 'EXECUTE_TRADE',
          partnerId: seatIndex,
          give: trade.give,
          want: trade.want,
        });
        this.state.gameState = nextState;
        this.state.activeTrade = null;
        this.state.botTurnContext.tradesExecuted += 1;
        this.recordAcquiredResources(trade.want);
        this.syncBotTurnContext(nextState);
        this.scheduleBotStepAfterDelay(this.getBotDelayMs());
        this.touch();
        return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events }];
      }

      // Human rejected bot offer
      trade.responses[seatIndex] = { kind: 'REJECT' };
      if (!this.hasPendingHumanOnBotTrade()) {
        return this.finishRejectedBotTrade();
      }
      this.touch();
      return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events: [] }];
    }

    // Human-proposed trade: record responder choice and wait for proposer to execute
    trade.responses[seatIndex] = accept ? { kind: 'ACCEPT' } : { kind: 'REJECT' };
    this.touch();
    return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events: [] }];
  }

  private handleExecuteTradeOffer(
    connId: string,
    seatIndex: number,
    offerId: string,
    partnerId: number,
  ): RoomEffect[] {
    const gs = this.state.gameState;
    const trade = this.state.activeTrade;
    if (this.state.status !== 'playing' || !gs || gs.phase !== 'MAIN' || !trade) {
      return this.reject(connId, 'No active trade offer');
    }
    if (trade.offerId !== offerId) {
      return this.reject(connId, 'Stale trade offer');
    }
    if (trade.proposerId !== seatIndex || gs.currentPlayerIndex !== seatIndex) {
      return this.reject(connId, 'Only the trade proposer can execute the trade');
    }

    const response = trade.responses[partnerId];
    if (!response || (response.kind !== 'ACCEPT' && response.kind !== 'COUNTER')) {
      return this.reject(connId, 'Partner has not accepted this trade');
    }

    const give = response.kind === 'COUNTER' ? response.give : trade.give;
    const want = response.kind === 'COUNTER' ? response.want : trade.want;
    const proposer = gs.players[seatIndex];
    const partner = gs.players[partnerId];
    if (!partner || !canAfford(proposer.resources, give) || !canAfford(partner.resources, want)) {
      return this.reject(connId, 'Resources changed and trade is no longer affordable');
    }

    const { state: nextState, events } = applyAction(gs, {
      type: 'EXECUTE_TRADE',
      partnerId,
      give,
      want,
    });

    this.state.gameState = nextState;
    this.state.activeTrade = null;
    this.syncBotTurnContext(nextState);
    this.touch();
    return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events }];
  }

  private handleCancelTrade(
    connId: string,
    seatIndex: number,
    offerId: string,
  ): RoomEffect[] {
    const trade = this.state.activeTrade;
    if (!trade || trade.offerId !== offerId || trade.proposerId !== seatIndex) {
      return this.reject(connId, 'Cannot cancel trade');
    }
    this.state.activeTrade = null;
    this.touch();
    return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events: [] }];
  }

  private handleSetBotTakeover(
    connId: string,
    seatIndex: number,
    targetSeatIndex: number,
    enabled: boolean,
  ): RoomEffect[] {
    if (this.state.status !== 'playing' || seatIndex !== this.state.hostSeatIndex) {
      return this.reject(connId, 'Only the host can toggle bot takeover during a match');
    }
    const target = this.state.seats[targetSeatIndex];
    if (!target || target.kind !== 'human' || target.connected) {
      return this.reject(connId, 'Bot takeover only applies to disconnected human seats');
    }

    target.botTakeover = enabled;
    if (enabled && this.state.activeTrade?.proposerId === targetSeatIndex) {
      this.state.activeTrade = null;
    }
    if (this.state.activeTrade?.expiresAt !== null && this.state.activeTrade !== null && !this.hasPendingHumanOnBotTrade()) {
      return this.finishRejectedBotTrade();
    }
    if (this.needsBotStep()) {
      this.scheduleBotStepAfterDelay(this.getBotDelayMs());
    } else {
      this.state.botTurnReadyAt = null;
    }
    this.touch();
    return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events: [] }];
  }

  private handleReturnToLobby(connId: string, seatIndex: number): RoomEffect[] {
    if (this.state.status !== 'finished' || seatIndex !== this.state.hostSeatIndex) {
      return this.reject(connId, 'Only the host can return a finished match to the lobby');
    }

    this.state.status = 'lobby';
    this.state.gameState = null;
    this.state.activeTrade = null;
    this.state.botTurnContext = createEmptyBotTurnContext();
    this.state.botTurnReadyAt = null;
    for (const seat of this.state.seats) {
      seat.botTakeover = false;
      if (seat.kind === 'human' && !seat.connected) {
        seat.kind = 'empty';
        seat.nickname = '';
        seat.playerToken = null;
      }
    }
    this.syncBotNicknames();
    this.migrateHostIfNeeded();
    this.touch();
    return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events: [] }];
  }

  private handleLeaveRoom(connId: string, seatIndex: number): RoomEffect[] {
    const seat = this.state.seats[seatIndex];
    if (!seat) return [];

    this.rateLimits.delete(connId);
    this.connToSeat.delete(connId);
    if (this.seatToConn.get(seatIndex) === connId) {
      this.seatToConn.delete(seatIndex);
    }

    if (this.state.status === 'lobby') {
      seat.kind = 'empty';
      seat.nickname = '';
      seat.playerToken = null;
      seat.connected = false;
      seat.botTakeover = false;
    } else if (this.state.status === 'playing') {
      seat.connected = false;
      seat.botTakeover = true;
      if (this.state.activeTrade?.proposerId === seatIndex) {
        this.state.activeTrade = null;
      }
    } else {
      seat.connected = false;
    }

    this.migrateHostIfNeeded();
    if (
      this.state.activeTrade !== null &&
      this.state.activeTrade.expiresAt !== null &&
      !this.hasPendingHumanOnBotTrade()
    ) {
      const botTradeEffects = this.finishRejectedBotTrade();
      return [{ kind: 'CLOSE', connId, code: 1000, reason: 'Left room' }, ...botTradeEffects];
    }
    if (this.needsBotStep()) {
      this.scheduleBotStepAfterDelay(this.getBotDelayMs());
    } else {
      this.state.botTurnReadyAt = null;
    }
    this.touch();

    return [
      { kind: 'CLOSE', connId, code: 1000, reason: 'Left room' },
      { kind: 'PERSIST' },
      { kind: 'BROADCAST_STATE', events: [] },
    ];
  }

  handleDisconnect(connId: string): RoomEffect[] {
    this.rateLimits.delete(connId);
    const seatIndex = this.connToSeat.get(connId);
    if (seatIndex === undefined) {
      return [];
    }
    this.connToSeat.delete(connId);

    // Stale socket check: if a newer socket already owns this seat, ignore!
    if (this.seatToConn.get(seatIndex) !== connId) {
      return [];
    }
    this.seatToConn.delete(seatIndex);

    const seat = this.state.seats[seatIndex];
    if (!seat) return [];
    seat.connected = false;

    this.migrateHostIfNeeded();
    if (
      this.state.activeTrade !== null &&
      this.state.activeTrade.expiresAt !== null &&
      !this.hasPendingHumanOnBotTrade()
    ) {
      return this.finishRejectedBotTrade();
    }
    if (!this.hasConnectedHuman()) {
      this.state.botTurnReadyAt = null;
    }
    this.touch();
    return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events: [] }];
  }

  private findFirstAcceptingBotClockwise(
    state: GameState,
    proposerId: number,
    give: ResourceBundle,
    want: ResourceBundle,
    rng: SeededRng,
  ): number | null {
    const n = state.players.length;
    const proposerIdx = state.players.findIndex((p) => p.id === proposerId);
    if (proposerIdx < 0) return null;

    for (let offset = 1; offset < n; offset++) {
      const candidate = state.players[(proposerIdx + offset) % n];
      if (!this.isBotControlledSeat(candidate.id)) continue;
      const candidateView = buildPublicView(state, candidate.id);
      const response = evaluateTradeOffer(
        candidateView,
        proposerId,
        give,
        want,
        candidate.difficulty,
        rng,
      );
      if (response.kind === 'ACCEPT') {
        return candidate.id;
      }
    }
    return null;
  }

  private finishRejectedBotTrade(): RoomEffect[] {
    const gs = this.state.gameState;
    const trade = this.state.activeTrade;
    this.state.activeTrade = null;

    if (
      !gs ||
      !trade ||
      gs.phase !== 'MAIN' ||
      gs.currentPlayerIndex !== trade.proposerId ||
      !this.isBotControlledSeat(trade.proposerId)
    ) {
      this.scheduleBotStepAfterDelay(this.getBotDelayMs());
      this.touch();
      return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events: [] }];
    }

    const offerKey = makeOfferKey(trade.proposerId, trade.give, trade.want);
    if (!this.state.botTurnContext.attemptedOfferKeys.includes(offerKey)) {
      this.state.botTurnContext.attemptedOfferKeys.push(offerKey);
    }

    const rng = makeStepRng(gs, trade.proposerId);
    const partnerId = this.findFirstAcceptingBotClockwise(
      gs,
      trade.proposerId,
      trade.give,
      trade.want,
      rng,
    );
    if (partnerId !== null) {
      const { state: nextState, events } = applyAction(gs, {
        type: 'EXECUTE_TRADE',
        partnerId,
        give: trade.give,
        want: trade.want,
      });
      this.state.gameState = nextState;
      this.state.botTurnContext.tradesExecuted += 1;
      this.recordAcquiredResources(trade.want);
      this.syncBotTurnContext(nextState);
      this.scheduleBotStepAfterDelay(this.getBotDelayMs());
      this.touch();
      return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events }];
    }

    this.scheduleBotStepAfterDelay(this.getBotDelayMs());
    this.touch();
    return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events: [] }];
  }

  handleAlarm(): RoomEffect[] {
    const now = this.now();

    // 1. Idle / Finished room GC
    if (!this.hasConnectedHuman() && now >= this.state.lastActivityAt + IDLE_GC_MS) {
      return [{ kind: 'DELETE_STORAGE' }];
    }
    if (
      this.state.status === 'finished' &&
      now >= this.state.lastActivityAt + FINISHED_GC_MS
    ) {
      return [{ kind: 'DELETE_STORAGE' }];
    }

    // 2. Bot-proposed trade timeout
    if (
      this.state.activeTrade?.expiresAt !== null &&
      this.state.activeTrade?.expiresAt !== undefined &&
      now >= this.state.activeTrade.expiresAt
    ) {
      return this.finishRejectedBotTrade();
    }

    // 3. Single AI bot step (or bot-takeover step)
    if (!this.needsBotStep()) {
      this.state.botTurnReadyAt = null;
      return [];
    }
    if (this.state.botTurnReadyAt !== null && now < this.state.botTurnReadyAt) {
      return [];
    }

    const gs = this.state.gameState!;
    this.syncBotTurnContext(gs);

    if (gs.phase === 'DISCARD') {
      const botId = gs.pendingDiscardPlayerIds.find((id) =>
        this.isBotControlledSeat(id),
      );
      if (botId === undefined) {
        this.state.botTurnReadyAt = null;
        return [];
      }
      const bot = gs.players[botId];
      const view = buildPublicView(gs, botId);
      const rng = makeStepRng(gs, botId);
      const action = chooseBotAction(view, bot.difficulty, rng, this.toAiTradeContext());
      const { state: nextState, events } = applyAction(gs, action);
      this.state.gameState = nextState;
      this.syncBotTurnContext(nextState);
      this.scheduleBotStepAfterDelay(this.getBotDelayMs());
      this.touch();
      return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events }];
    }

    if (gs.phase === 'GOLD_PICK') {
      const pending = gs.pendingGoldPicks ?? {};
      const entry = Object.entries(pending).find(
        ([id, count]) => count > 0 && this.isBotControlledSeat(Number(id)),
      );
      if (!entry) {
        this.state.botTurnReadyAt = null;
        return [];
      }
      const botId = Number(entry[0]);
      const bot = gs.players[botId];
      const view = buildPublicView(gs, botId);
      const rng = makeStepRng(gs, botId);
      const action = chooseBotAction(view, bot.difficulty, rng, this.toAiTradeContext());
      const { state: nextState, events } = applyAction(gs, action);
      this.state.gameState = nextState;
      this.syncBotTurnContext(nextState);
      this.scheduleBotStepAfterDelay(this.getBotDelayMs());
      this.touch();
      return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events }];
    }

    const activePlayer = gs.players[gs.currentPlayerIndex];
    if (!activePlayer || !this.isBotControlledSeat(activePlayer.id)) {
      this.state.botTurnReadyAt = null;
      return [];
    }

    const view = buildPublicView(gs, activePlayer.id);
    const rng = makeStepRng(gs, activePlayer.id);
    const aiCtx = this.toAiTradeContext();

    // Bot domestic trade during MAIN phase (strictly public card count gating — zero hand peek!)
    if (
      gs.phase === 'MAIN' &&
      gs.pairedTurnStage !== 'SECOND' &&
      this.state.botTurnContext.tradesExecuted < 3
    ) {
      const offer = proposeBotTrade(view, activePlayer.difficulty, rng, aiCtx);
      if (offer !== null) {
        const offerKey = makeOfferKey(activePlayer.id, offer.give, offer.want);
        if (!this.state.botTurnContext.attemptedOfferKeys.includes(offerKey)) {
          const wantTotal = getTotalResourceCount(offer.want);
          const eligibleHumans = this.state.seats.filter(
            (s) =>
              s.seatIndex !== activePlayer.id &&
              s.kind === 'human' &&
              s.connected &&
              !s.botTakeover &&
              getTotalResourceCount(gs.players[s.seatIndex].resources) >= wantTotal,
          );

          if (eligibleHumans.length > 0 && !this.state.botTurnContext.humanPrompted) {
            this.state.botTurnContext.humanPrompted = true;
            const responses: Record<number, TradeSeatResponse> = {};
            for (const s of this.state.seats) {
              if (s.seatIndex === activePlayer.id) continue;
              if (s.kind === 'human' && s.connected && !s.botTakeover) {
                const humanCardCount = getTotalResourceCount(gs.players[s.seatIndex].resources);
                responses[s.seatIndex] =
                  wantTotal > 0 && humanCardCount < wantTotal
                    ? { kind: 'REJECT' }
                    : { kind: 'PENDING' };
              }
            }
            this.state.activeTrade = {
              offerId: this.uuid(),
              proposerId: activePlayer.id,
              give: { ...offer.give },
              want: { ...offer.want },
              responses,
              expiresAt: now + BOT_TRADE_TIMEOUT_MS,
            };
            this.state.botTurnReadyAt = null;
            this.touch();
            return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events: [] }];
          }

          const partnerId = this.findFirstAcceptingBotClockwise(
            gs,
            activePlayer.id,
            offer.give,
            offer.want,
            rng,
          );
          if (partnerId !== null) {
            const { state: nextState, events } = applyAction(gs, {
              type: 'EXECUTE_TRADE',
              partnerId,
              give: offer.give,
              want: offer.want,
            });
            this.state.gameState = nextState;
            this.state.botTurnContext.tradesExecuted += 1;
            this.recordAcquiredResources(offer.want);
            this.syncBotTurnContext(nextState);
            this.scheduleBotStepAfterDelay(this.getBotDelayMs());
            this.touch();
            return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events }];
          }

          this.state.botTurnContext.attemptedOfferKeys.push(offerKey);
        }
      }
    }

    const action = chooseBotAction(view, activePlayer.difficulty, rng, aiCtx);
    const { state: nextState, events } = applyAction(
      this.mixFreshEntropyForAction(gs, action),
      action,
    );
    this.state.gameState = nextState;
    if (nextState.phase === 'GAME_OVER') {
      this.state.status = 'finished';
      this.state.botTurnReadyAt = null;
    } else {
      this.syncBotTurnContext(nextState);
      this.scheduleBotStepAfterDelay(this.getBotDelayMs());
    }
    this.touch();
    return [{ kind: 'PERSIST' }, { kind: 'BROADCAST_STATE', events }];
  }
}
