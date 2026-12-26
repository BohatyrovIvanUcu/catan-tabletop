import {
  RESOURCE_TYPES,
  type BoardMode,
  type Difficulty,
  type GameAction,
  type GameEvent,
  type GameState,
  type HarborType,
  type MapPreset,
  type PlayerColor,
  type ResourceBundle,
  type ResourceType,
  type SeafarersConfig,
  type SeafarersMapVariant,
  type SeafarersScenarioId,
  type WonderId,
} from '../engine/types.ts';

export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;
const ROOM_CODE_REGEX = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;

const VALID_COLORS = new Set<string>(['red', 'blue', 'orange', 'white', 'green', 'purple']);
const VALID_BOARD_MODES = new Set<string>(['base', 'expansion_5_6', 'seafarers', 'seafarers_5_6']);
const VALID_DIFFICULTIES = new Set<string>(['easy', 'medium', 'hard']);
const VALID_MAP_PRESETS = new Set<string>(['classic', 'random_balanced']);
const VALID_RESOURCES = new Set<string>(RESOURCE_TYPES);
const VALID_HARBOR_TYPES = new Set<string>(['generic', ...RESOURCE_TYPES]);
const VALID_SEAFARERS_SCENARIOS = new Set<string>([
  'heading_for_new_shores',
  'four_islands',
  'fog_islands',
  'through_the_desert',
  'forgotten_tribe',
  'cloth_for_catan',
  'pirate_islands',
  'wonders_of_catan',
  'new_world',
]);
const VALID_SEAFARERS_VARIANTS = new Set<string>(['official', 'random']);
const VALID_WONDER_IDS = new Set<string>([
  'castle',
  'great_theater',
  'monument',
  'great_wall',
  'great_bridge',
  'great_library',
  'lighthouse',
]);
const VALID_SERVER_TYPES = new Set<string>([
  'WELCOME',
  'ROOM_STATE',
  'ACTION_REJECTED',
  'ERROR',
  'PONG',
]);

export type RoomStatus = 'lobby' | 'playing' | 'finished';

export interface LobbySettings {
  boardMode?: BoardMode;
  seafarers?: SeafarersConfig;
  playerCount: 3 | 4 | 5 | 6;
  mapPreset: MapPreset;
  botDifficulty: Difficulty;
  botSpeed: 1 | 2;
}

export interface PublicRoomSeat {
  seatIndex: number;
  kind: 'human' | 'bot' | 'empty';
  nickname: string;
  color: PlayerColor;
  connected: boolean;
  botTakeover: boolean;
}

export interface PublicRoomSnapshot {
  roomCode: string;
  status: RoomStatus;
  hostSeatIndex: number;
  settings: LobbySettings;
  seats: PublicRoomSeat[];
}

export type TradeSeatResponse =
  | { kind: 'PENDING' }
  | { kind: 'ACCEPT' }
  | { kind: 'REJECT' }
  | { kind: 'COUNTER'; give: ResourceBundle; want: ResourceBundle };

export interface ActiveOnlineTrade {
  offerId: string;
  proposerId: number;
  give: ResourceBundle;
  want: ResourceBundle;
  responses: Record<number, TradeSeatResponse>;
  expiresAt: number | null;
}

export type MpErrorCode =
  | 'ROOM_NOT_FOUND'
  | 'ROOM_FULL'
  | 'MATCH_ALREADY_STARTED'
  | 'KICKED'
  | 'BAD_MESSAGE'
  | 'UNAUTHORIZED'
  | 'RATE_LIMITED'
  | 'SERVER_ERROR';

export type ClientMessage =
  | { type: 'HELLO'; nickname: string; playerToken?: string }
  | {
      type: 'UPDATE_LOBBY';
      boardMode?: BoardMode;
      seafarers?: SeafarersConfig;
      playerCount?: 3 | 4 | 5 | 6;
      mapPreset?: MapPreset;
      botDifficulty?: Difficulty;
      botSpeed?: 1 | 2;
    }
  | { type: 'SELECT_COLOR'; color: PlayerColor }
  | { type: 'TOGGLE_SEAT_BOT'; seatIndex: number; mode: 'bot' | 'empty' }
  | { type: 'KICK_PLAYER'; seatIndex: number }
  | { type: 'START_GAME' }
  | { type: 'GAME_ACTION'; action: GameAction; clientSeq?: number }
  | { type: 'PROPOSE_TRADE'; give: ResourceBundle; want: ResourceBundle }
  | { type: 'RESPOND_TRADE'; offerId: string; accept: boolean }
  | { type: 'EXECUTE_TRADE_OFFER'; offerId: string; partnerId: number }
  | { type: 'CANCEL_TRADE'; offerId: string }
  | { type: 'SET_BOT_TAKEOVER'; seatIndex: number; enabled: boolean }
  | { type: 'RETURN_TO_LOBBY' }
  | { type: 'LEAVE_ROOM' }
  | { type: 'PING'; ts: number };

export type ServerMessage =
  | { type: 'WELCOME'; roomCode: string; seatIndex: number; playerToken: string }
  | {
      type: 'ROOM_STATE';
      room: PublicRoomSnapshot;
      gameState: GameState | null;
      activeTrade: ActiveOnlineTrade | null;
      events: GameEvent[];
      seq: number;
    }
  | { type: 'ACTION_REJECTED'; reason: string; clientSeq?: number }
  | { type: 'ERROR'; code: MpErrorCode; message: string }
  | { type: 'PONG'; ts: number };

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidRoomCode(code: string): boolean {
  return ROOM_CODE_REGEX.test(code);
}

export function sanitizeNickname(raw: string, fallback: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (cleaned.length === 0) {
    return fallback.slice(0, 20);
  }
  return cleaned.slice(0, 20);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegativeInt(value: unknown, max = 999): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= max
  );
}

function isResourceType(value: unknown): value is ResourceType {
  return typeof value === 'string' && VALID_RESOURCES.has(value);
}

export function isValidResourceBundle(value: unknown): value is ResourceBundle {
  if (!isPlainRecord(value)) return false;
  const keys = Object.keys(value);
  if (keys.length !== RESOURCE_TYPES.length) return false;
  for (const r of RESOURCE_TYPES) {
    if (!isNonNegativeInt(value[r], 99)) {
      return false;
    }
  }
  return true;
}

function parseGameAction(value: unknown): GameAction | null {
  if (!isPlainRecord(value) || typeof value.type !== 'string') {
    return null;
  }

  switch (value.type) {
    case 'PLACE_SETUP_SETTLEMENT':
    case 'BUILD_SETTLEMENT':
    case 'BUILD_CITY':
      return isNonNegativeInt(value.vertexId, 250)
        ? { type: value.type, vertexId: value.vertexId }
        : null;
    case 'PLACE_SETUP_ROAD':
    case 'PLACE_SETUP_SHIP':
    case 'BUILD_ROAD':
    case 'BUILD_SHIP':
      return isNonNegativeInt(value.edgeId, 350)
        ? { type: value.type, edgeId: value.edgeId }
        : null;
    case 'MOVE_SHIP':
      return isNonNegativeInt(value.fromEdgeId, 350) && isNonNegativeInt(value.toEdgeId, 350)
        ? { type: 'MOVE_SHIP', fromEdgeId: value.fromEdgeId, toEdgeId: value.toEdgeId }
        : null;
    case 'ROLL_DICE':
    case 'BUY_DEV_CARD':
    case 'ATTACK_PIRATE_FORTRESS':
    case 'END_TURN':
      return { type: value.type };
    case 'DISCARD_RESOURCES':
    case 'PICK_GOLD_RESOURCES':
      return isNonNegativeInt(value.playerId, 5) && isValidResourceBundle(value.resources)
        ? {
            type: value.type,
            playerId: value.playerId,
            resources: { ...value.resources },
          }
        : null;
    case 'MOVE_ROBBER':
      return isNonNegativeInt(value.hexId, 50)
        ? { type: 'MOVE_ROBBER', hexId: value.hexId }
        : null;
    case 'MOVE_PIRATE':
      return value.hexId === null || isNonNegativeInt(value.hexId, 50)
        ? { type: 'MOVE_PIRATE', hexId: value.hexId }
        : null;
    case 'STEAL_CARD':
      if (!isNonNegativeInt(value.victimId, 5)) return null;
      if (value.stealKind !== undefined && value.stealKind !== 'resource' && value.stealKind !== 'cloth') {
        return null;
      }
      return value.stealKind !== undefined
        ? { type: 'STEAL_CARD', victimId: value.victimId, stealKind: value.stealKind }
        : { type: 'STEAL_CARD', victimId: value.victimId };
    case 'PLACE_TRIBE_HARBOR':
      return isNonNegativeInt(value.vertexId, 250) &&
        typeof value.harborType === 'string' &&
        VALID_HARBOR_TYPES.has(value.harborType)
        ? {
            type: 'PLACE_TRIBE_HARBOR',
            vertexId: value.vertexId,
            harborType: value.harborType as HarborType,
          }
        : null;
    case 'CLAIM_WONDER':
    case 'BUILD_WONDER_STAGE':
      return typeof value.wonderId === 'string' && VALID_WONDER_IDS.has(value.wonderId)
        ? { type: value.type, wonderId: value.wonderId as WonderId }
        : null;
    case 'PLAY_DEV_CARD': {
      if (
        value.card === 'knight' ||
        value.card === 'victory_point' ||
        value.card === 'road_building'
      ) {
        return { type: 'PLAY_DEV_CARD', card: value.card };
      }
      if (value.card === 'year_of_plenty') {
        if (
          isResourceType(value.resource1) &&
          (value.resource2 === null || isResourceType(value.resource2))
        ) {
          return {
            type: 'PLAY_DEV_CARD',
            card: 'year_of_plenty',
            resource1: value.resource1,
            resource2: value.resource2,
          };
        }
        return null;
      }
      if (value.card === 'monopoly' && isResourceType(value.resource)) {
        return { type: 'PLAY_DEV_CARD', card: 'monopoly', resource: value.resource };
      }
      return null;
    }
    case 'MARITIME_TRADE':
      return isResourceType(value.give) &&
        isResourceType(value.receive) &&
        (value.giveCount === 2 || value.giveCount === 3 || value.giveCount === 4)
        ? {
            type: 'MARITIME_TRADE',
            give: value.give,
            giveCount: value.giveCount,
            receive: value.receive,
          }
        : null;
    case 'EXECUTE_TRADE':
      return isNonNegativeInt(value.partnerId, 5) &&
        isValidResourceBundle(value.give) &&
        isValidResourceBundle(value.want)
        ? {
            type: 'EXECUTE_TRADE',
            partnerId: value.partnerId,
            give: { ...value.give },
            want: { ...value.want },
          }
        : null;
    default:
      return null;
  }
}

export function parseClientMessage(raw: string): ClientMessage | null {
  if (raw.length > 32_768) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isPlainRecord(parsed) || typeof parsed.type !== 'string') {
    return null;
  }

  switch (parsed.type) {
    case 'HELLO': {
      if (typeof parsed.nickname !== 'string') return null;
      if (parsed.playerToken !== undefined && typeof parsed.playerToken !== 'string') {
        return null;
      }
      return parsed.playerToken !== undefined
        ? { type: 'HELLO', nickname: parsed.nickname, playerToken: parsed.playerToken }
        : { type: 'HELLO', nickname: parsed.nickname };
    }
    case 'UPDATE_LOBBY': {
      const msg: Extract<ClientMessage, { type: 'UPDATE_LOBBY' }> = {
        type: 'UPDATE_LOBBY',
      };
      if (parsed.boardMode !== undefined) {
        if (typeof parsed.boardMode !== 'string' || !VALID_BOARD_MODES.has(parsed.boardMode)) {
          return null;
        }
        msg.boardMode = parsed.boardMode as BoardMode;
      }
      if (parsed.seafarers !== undefined) {
        if (!isPlainRecord(parsed.seafarers)) return null;
        const { scenarioId, mapVariant, newWorldGoldRivers } = parsed.seafarers;
        if (typeof scenarioId !== 'string' || !VALID_SEAFARERS_SCENARIOS.has(scenarioId)) {
          return null;
        }
        if (typeof mapVariant !== 'string' || !VALID_SEAFARERS_VARIANTS.has(mapVariant)) {
          return null;
        }
        if (newWorldGoldRivers !== undefined && typeof newWorldGoldRivers !== 'boolean') {
          return null;
        }
        msg.seafarers = {
          scenarioId: scenarioId as SeafarersScenarioId,
          mapVariant: mapVariant as SeafarersMapVariant,
          ...(newWorldGoldRivers !== undefined ? { newWorldGoldRivers } : {}),
        };
      }
      if (parsed.playerCount !== undefined) {
        if (
          parsed.playerCount !== 3 &&
          parsed.playerCount !== 4 &&
          parsed.playerCount !== 5 &&
          parsed.playerCount !== 6
        ) {
          return null;
        }
        msg.playerCount = parsed.playerCount;
      }
      if (parsed.mapPreset !== undefined) {
        if (typeof parsed.mapPreset !== 'string' || !VALID_MAP_PRESETS.has(parsed.mapPreset)) {
          return null;
        }
        msg.mapPreset = parsed.mapPreset as MapPreset;
      }
      if (parsed.botDifficulty !== undefined) {
        if (
          typeof parsed.botDifficulty !== 'string' ||
          !VALID_DIFFICULTIES.has(parsed.botDifficulty)
        ) {
          return null;
        }
        msg.botDifficulty = parsed.botDifficulty as Difficulty;
      }
      if (parsed.botSpeed !== undefined) {
        if (parsed.botSpeed !== 1 && parsed.botSpeed !== 2) return null;
        msg.botSpeed = parsed.botSpeed;
      }
      return msg;
    }
    case 'SELECT_COLOR':
      if (typeof parsed.color !== 'string' || !VALID_COLORS.has(parsed.color)) return null;
      return { type: 'SELECT_COLOR', color: parsed.color as PlayerColor };
    case 'TOGGLE_SEAT_BOT':
      if (!isNonNegativeInt(parsed.seatIndex, 5)) return null;
      if (parsed.mode !== 'bot' && parsed.mode !== 'empty') return null;
      return { type: 'TOGGLE_SEAT_BOT', seatIndex: parsed.seatIndex, mode: parsed.mode };
    case 'KICK_PLAYER':
      if (!isNonNegativeInt(parsed.seatIndex, 5)) return null;
      return { type: 'KICK_PLAYER', seatIndex: parsed.seatIndex };
    case 'START_GAME':
      return { type: 'START_GAME' };
    case 'GAME_ACTION': {
      const action = parseGameAction(parsed.action);
      if (!action) return null;
      if (parsed.clientSeq !== undefined && !isNonNegativeInt(parsed.clientSeq, 1_000_000)) {
        return null;
      }
      return parsed.clientSeq !== undefined
        ? { type: 'GAME_ACTION', action, clientSeq: parsed.clientSeq }
        : { type: 'GAME_ACTION', action };
    }
    case 'PROPOSE_TRADE':
      if (!isValidResourceBundle(parsed.give) || !isValidResourceBundle(parsed.want)) {
        return null;
      }
      return {
        type: 'PROPOSE_TRADE',
        give: { ...parsed.give },
        want: { ...parsed.want },
      };
    case 'RESPOND_TRADE':
      if (
        typeof parsed.offerId !== 'string' ||
        parsed.offerId.length === 0 ||
        typeof parsed.accept !== 'boolean'
      ) {
        return null;
      }
      return { type: 'RESPOND_TRADE', offerId: parsed.offerId, accept: parsed.accept };
    case 'EXECUTE_TRADE_OFFER':
      if (
        typeof parsed.offerId !== 'string' ||
        parsed.offerId.length === 0 ||
        !isNonNegativeInt(parsed.partnerId, 5)
      ) {
        return null;
      }
      return {
        type: 'EXECUTE_TRADE_OFFER',
        offerId: parsed.offerId,
        partnerId: parsed.partnerId,
      };
    case 'CANCEL_TRADE':
      if (typeof parsed.offerId !== 'string' || parsed.offerId.length === 0) return null;
      return { type: 'CANCEL_TRADE', offerId: parsed.offerId };
    case 'SET_BOT_TAKEOVER':
      if (!isNonNegativeInt(parsed.seatIndex, 5) || typeof parsed.enabled !== 'boolean') {
        return null;
      }
      return {
        type: 'SET_BOT_TAKEOVER',
        seatIndex: parsed.seatIndex,
        enabled: parsed.enabled,
      };
    case 'RETURN_TO_LOBBY':
      return { type: 'RETURN_TO_LOBBY' };
    case 'LEAVE_ROOM':
      return { type: 'LEAVE_ROOM' };
    case 'PING':
      if (typeof parsed.ts !== 'number' || !Number.isFinite(parsed.ts)) return null;
      return { type: 'PING', ts: parsed.ts };
    default:
      return null;
  }
}

export function parseServerMessage(raw: string): ServerMessage | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isPlainRecord(parsed) || typeof parsed.type !== 'string') {
    return null;
  }
  if (!VALID_SERVER_TYPES.has(parsed.type)) {
    return null;
  }

  switch (parsed.type) {
    case 'WELCOME':
      if (
        typeof parsed.roomCode !== 'string' ||
        !isNonNegativeInt(parsed.seatIndex, 5) ||
        typeof parsed.playerToken !== 'string'
      ) {
        return null;
      }
      return {
        type: 'WELCOME',
        roomCode: parsed.roomCode,
        seatIndex: parsed.seatIndex,
        playerToken: parsed.playerToken,
      };
    case 'ROOM_STATE':
      if (
        !isPlainRecord(parsed.room) ||
        !Array.isArray(parsed.events) ||
        typeof parsed.seq !== 'number'
      ) {
        return null;
      }
      return parsed as unknown as Extract<ServerMessage, { type: 'ROOM_STATE' }>;
    case 'ACTION_REJECTED':
      if (typeof parsed.reason !== 'string') return null;
      return parsed as unknown as Extract<ServerMessage, { type: 'ACTION_REJECTED' }>;
    case 'ERROR':
      if (typeof parsed.code !== 'string' || typeof parsed.message !== 'string') {
        return null;
      }
      return parsed as unknown as Extract<ServerMessage, { type: 'ERROR' }>;
    case 'PONG':
      if (typeof parsed.ts !== 'number') return null;
      return { type: 'PONG', ts: parsed.ts };
    default:
      return null;
  }
}
