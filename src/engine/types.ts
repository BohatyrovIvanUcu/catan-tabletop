export type ResourceType = 'lumber' | 'brick' | 'wool' | 'grain' | 'ore';
export type TerrainType = ResourceType | 'desert';
export type DevCardType = 'knight' | 'victory_point' | 'road_building' | 'year_of_plenty' | 'monopoly';
export type HarborType = 'generic' | ResourceType;
export type PlayerColor = 'red' | 'blue' | 'orange' | 'white' | 'green' | 'purple';
export type BoardMode = 'base' | 'expansion_5_6';
export type PairedTurnStage = 'FIRST' | 'SECOND';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type MapPreset = 'classic' | 'random_balanced';

export const BASE_PLAYER_COLORS: readonly PlayerColor[] = [
  'red',
  'blue',
  'orange',
  'white',
] as const;

export const EXPANSION_PLAYER_COLORS: readonly PlayerColor[] = [
  'red',
  'blue',
  'orange',
  'white',
  'green',
  'purple',
] as const;

export type TurnPhase =
  | 'SETUP_SETTLEMENT'
  | 'SETUP_ROAD'
  | 'PRE_ROLL'
  | 'DISCARD'
  | 'MOVE_ROBBER'
  | 'STEAL'
  | 'MAIN'
  | 'ROAD_BUILDING'
  | 'GAME_OVER';

export type ResourceBundle = Record<ResourceType, number>;

export const RESOURCE_TYPES: readonly ResourceType[] = [
  'lumber',
  'brick',
  'wool',
  'grain',
  'ore',
] as const;

export const BANK_INITIAL_COUNT = 19;
export const BANK_INITIAL_COUNT_5_6 = 24;
export const DEV_DECK_INITIAL_SIZE = 25;
export const DEV_DECK_INITIAL_SIZE_5_6 = 34;

export function getBoardModeForPlayerCount(playerCount: number): BoardMode {
  return playerCount >= 5 ? 'expansion_5_6' : 'base';
}

export function getAllowedColorsForBoardMode(boardMode: BoardMode): readonly PlayerColor[] {
  return boardMode === 'expansion_5_6' ? EXPANSION_PLAYER_COLORS : BASE_PLAYER_COLORS;
}

export function getBankInitialCount(boardMode: BoardMode): number {
  return boardMode === 'expansion_5_6' ? BANK_INITIAL_COUNT_5_6 : BANK_INITIAL_COUNT;
}

export function getDevDeckInitialSize(boardMode: BoardMode): number {
  return boardMode === 'expansion_5_6' ? DEV_DECK_INITIAL_SIZE_5_6 : DEV_DECK_INITIAL_SIZE;
}

export const PIECE_LIMITS = {
  settlement: 5,
  city: 4,
  road: 15,
} as const;

export const VP_TO_WIN = 10;

export const BUILDING_COSTS: {
  road: ResourceBundle;
  settlement: ResourceBundle;
  city: ResourceBundle;
  dev_card: ResourceBundle;
} = {
  road: { lumber: 1, brick: 1, wool: 0, grain: 0, ore: 0 },
  settlement: { lumber: 1, brick: 1, wool: 1, grain: 1, ore: 0 },
  city: { lumber: 0, brick: 0, wool: 0, grain: 2, ore: 3 },
  dev_card: { lumber: 0, brick: 0, wool: 1, grain: 1, ore: 1 },
};

export interface PlayerConfig {
  name: string;
  color: PlayerColor;
  isHuman: boolean;
  difficulty: Difficulty;
}

export interface GameConfig {
  players: PlayerConfig[];
  mapPreset: MapPreset;
  seed: number;
  /** Optional board edition ('base' for 3-4 players, 'expansion_5_6' for 5-6 players). */
  boardMode?: BoardMode;
  /** Optional independent seed for hidden dev deck & RNG (defaults to `seed` for deterministic offline/tests). */
  rngSeed?: number;
  /** When true, players roll dice for seat order (highest first, ties re-roll). Defaults to seat order 0..n-1. */
  rollForTurnOrder?: boolean;
}

export interface TurnOrderRoll {
  playerId: number;
  d1: number;
  d2: number;
  /** 0 = opening roll; 1+ = tie-break re-rolls */
  round: number;
}

export interface Building {
  playerId: number;
  kind: 'settlement' | 'city';
}

export interface HexGeometry {
  id: number;
  q: number;
  r: number;
  x: number;
  z: number;
  vertexIds: [number, number, number, number, number, number];
  edgeIds: [number, number, number, number, number, number];
  neighborHexIds: number[];
}

export interface HexTile extends HexGeometry {
  terrain: TerrainType;
  number: number | null;
  pips: number;
}

export interface VertexGeometry {
  id: number;
  x: number;
  z: number;
  hexIds: number[];
  edgeIds: number[];
  adjacentVertexIds: number[];
}

export interface VertexNode extends VertexGeometry {
  harbor: HarborType | null;
  building: Building | null;
}

export interface EdgeGeometry {
  id: number;
  vertexIds: [number, number];
  hexIds: number[];
  isCoastal: boolean;
  x: number;
  z: number;
  angleRad: number;
}

export interface EdgeNode extends EdgeGeometry {
  harborId: number | null;
  roadPlayerId: number | null;
}

export interface HarborSlot {
  id: number;
  edgeId: number;
  vertexIds: [number, number];
  hexId: number;
  x: number;
  z: number;
  /** Outward normal angle in XZ plane (Math.atan2(dz, dx)) pointing from hex center into the sea. */
  angleRad: number;
}

export interface HarborSpec extends HarborSlot {
  type: HarborType;
}

export interface BoardTopology {
  hexes: HexGeometry[];
  vertices: VertexGeometry[];
  edges: EdgeGeometry[];
  harborSlots: HarborSlot[];
}

export interface BoardGraph {
  hexes: HexTile[];
  vertices: VertexNode[];
  edges: EdgeNode[];
  harbors: HarborSpec[];
  desertHexId: number;
  desertHexIds?: number[];
  boardMode?: BoardMode;
}

export type BoardState = BoardGraph;

export interface DevCardInstance {
  type: DevCardType;
  boughtTurn: number;
}

export interface PlayerState {
  id: number;
  name: string;
  color: PlayerColor;
  isHuman: boolean;
  difficulty: Difficulty;
  resources: ResourceBundle;
  devCards: DevCardInstance[];
  playedKnights: number;
  remainingPieces: {
    settlement: number;
    city: number;
    road: number;
  };
  ownedHarbors: HarborType[];
  /** Explicit public hand count when opponent `resources` are redacted over the network. */
  publicResourceCount?: number;
  /** Explicit public dev card count when opponent `devCards` are redacted over the network. */
  publicDevCardCount?: number;
}

export type TradeOffer = {
  proposerId: number;
  give: ResourceBundle;
  want: ResourceBundle;
};

export type TradeResponse =
  | { kind: 'ACCEPT' }
  | { kind: 'COUNTER'; give: ResourceBundle; want: ResourceBundle }
  | { kind: 'REJECT' };

export type GameAction =
  | { type: 'PLACE_SETUP_SETTLEMENT'; vertexId: number }
  | { type: 'PLACE_SETUP_ROAD'; edgeId: number }
  | { type: 'ROLL_DICE' }
  | { type: 'DISCARD_RESOURCES'; playerId: number; resources: ResourceBundle }
  | { type: 'MOVE_ROBBER'; hexId: number }
  | { type: 'STEAL_CARD'; victimId: number }
  | { type: 'BUILD_ROAD'; edgeId: number }
  | { type: 'BUILD_SETTLEMENT'; vertexId: number }
  | { type: 'BUILD_CITY'; vertexId: number }
  | { type: 'BUY_DEV_CARD' }
  | { type: 'PLAY_DEV_CARD'; card: 'knight' }
  | { type: 'PLAY_DEV_CARD'; card: 'road_building' }
  | { type: 'PLAY_DEV_CARD'; card: 'year_of_plenty'; resource1: ResourceType; resource2: ResourceType | null }
  | { type: 'PLAY_DEV_CARD'; card: 'monopoly'; resource: ResourceType }
  | { type: 'MARITIME_TRADE'; give: ResourceType; giveCount: 2 | 3 | 4; receive: ResourceType }
  | { type: 'EXECUTE_TRADE'; partnerId: number; give: ResourceBundle; want: ResourceBundle }
  | { type: 'END_TURN' };

export type GameEvent =
  | { type: 'GAME_STARTED'; mapPreset: MapPreset; seed: number; playerCount: number; boardMode?: BoardMode }
  | { type: 'DICE_ROLLED'; playerId: number; d1: number; d2: number; sum: number; turnNumber: number }
  | {
      type: 'RESOURCES_DISTRIBUTED';
      distributions: Array<{ playerId: number; hexId: number; resource: ResourceType; amount: number }>;
    }
  | {
      type: 'BUILDING_PLACED';
      playerId: number;
      kind: 'settlement' | 'city' | 'road';
      vertexId?: number;
      edgeId?: number;
      isSetup: boolean;
    }
  | {
      type: 'MARITIME_TRADE_EXECUTED';
      playerId: number;
      give: ResourceType;
      giveCount: 2 | 3 | 4;
      receive: ResourceType;
    }
  | {
      type: 'TRADE_EXECUTED';
      proposerId: number;
      partnerId: number;
      give: ResourceBundle;
      want: ResourceBundle;
    }
  | { type: 'ROBBER_MOVED'; playerId: number; fromHexId: number; toHexId: number }
  | { type: 'CARD_STOLEN'; thiefId: number; victimId: number; resource?: ResourceType }
  | { type: 'CARDS_DISCARDED'; playerId: number; resources: ResourceBundle; count: number }
  | { type: 'DEV_CARD_BOUGHT'; playerId: number; cardType?: DevCardType }
  | {
      type: 'DEV_CARD_PLAYED';
      playerId: number;
      card: Exclude<DevCardType, 'victory_point'>;
      resource?: ResourceType;
      resources?: [ResourceType, ResourceType | null];
      stolenFromTotal?: number;
    }
  | {
      type: 'AWARD_CHANGED';
      award: 'longest_road' | 'largest_army';
      previousHolder: number | null;
      newHolder: number | null;
      value: number;
    }
  | {
      type: 'TURN_ENDED';
      playerId: number;
      nextPlayerId: number;
      turnNumber: number;
      endedStage?: PairedTurnStage;
      nextStage?: PairedTurnStage;
      primaryPlayerId?: number;
      secondaryPlayerId?: number;
    }
  | { type: 'GAME_WON'; winnerId: number; totalVP: number; turnNumber: number };

export interface GameState {
  config: GameConfig;
  board: BoardState;
  players: PlayerState[];
  phase: TurnPhase;
  currentPlayerIndex: number;
  turnNumber: number;
  setupStepIndex: number;
  lastSetupSettlementVertexId: number | null;
  robberReturnPhase: 'PRE_ROLL' | 'MAIN';
  diceRoll: [number, number] | null;
  robberHexId: number;
  devDeck: DevCardType[];
  /** Explicit remaining dev deck count when `devDeck` is redacted over the network. */
  devDeckCount?: number;
  bank: ResourceBundle;
  longestRoadHolder: number | null;
  longestRoadLength: number;
  longestRoadLengths: number[];
  largestArmyHolder: number | null;
  largestArmySize: number;
  winnerId: number | null;
  pendingDiscardPlayerIds: number[];
  roadBuildingRemaining: number;
  devCardPlayedThisTurn: boolean;
  rngState: number;
  eventHistory: GameEvent[];
  /** Player ids in turn order (optional for backward-compatible saves; defaults to 0..n-1). */
  turnOrder?: number[];
  /** Opening dice rolls that determined `turnOrder` (empty/undefined when not rolled). */
  turnOrderRolls?: TurnOrderRoll[];
  /** Paired-turn state for 5–6 player extension (2025 KOSMOS/ROZUM rules). */
  pairedTurnStage?: PairedTurnStage;
  primaryPlayerIndex?: number;
  secondaryPlayerIndex?: number;
}

export interface PublicOpponentView {
  id: number;
  name: string;
  color: PlayerColor;
  isHuman: boolean;
  difficulty: Difficulty;
  cardCount: number;
  devCardCount: number;
  playedKnights: number;
  visibleVP: number;
  longestRoadLength: number;
  remainingPieces: {
    settlement: number;
    city: number;
    road: number;
  };
  ownedHarbors: HarborType[];
}

export interface PublicGameView {
  viewerId: number;
  self: PlayerState;
  opponents: PublicOpponentView[];
  board: BoardState;
  phase: TurnPhase;
  currentPlayerIndex: number;
  turnNumber: number;
  diceRoll: [number, number] | null;
  robberHexId: number;
  devDeckCount: number;
  bank: ResourceBundle;
  longestRoadHolder: number | null;
  longestRoadLength: number;
  largestArmyHolder: number | null;
  largestArmySize: number;
  winnerId: number | null;
  pendingDiscardPlayerIds: number[];
  roadBuildingRemaining: number;
  devCardPlayedThisTurn: boolean;
  recentPublicEvents: GameEvent[];
  boardMode?: BoardMode;
  pairedTurnStage?: PairedTurnStage;
  primaryPlayerIndex?: number;
  secondaryPlayerIndex?: number;
}
