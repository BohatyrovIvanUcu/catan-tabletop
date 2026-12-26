export type ResourceType = 'lumber' | 'brick' | 'wool' | 'grain' | 'ore';
export type TerrainType = ResourceType | 'desert' | 'gold' | 'sea' | 'fog';
export type LandTerrainType = ResourceType | 'desert' | 'gold';
export type DevCardType = 'knight' | 'victory_point' | 'road_building' | 'year_of_plenty' | 'monopoly';
export type HarborType = 'generic' | ResourceType;
export type PlayerColor = 'red' | 'blue' | 'orange' | 'white' | 'green' | 'purple';
export type BoardMode = 'base' | 'expansion_5_6' | 'seafarers' | 'seafarers_5_6';
export type PairedTurnStage = 'FIRST' | 'SECOND';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type MapPreset = 'classic' | 'random_balanced';

export type SeafarersScenarioId =
  | 'heading_for_new_shores'
  | 'four_islands'
  | 'fog_islands'
  | 'through_the_desert'
  | 'forgotten_tribe'
  | 'cloth_for_catan'
  | 'pirate_islands'
  | 'wonders_of_catan'
  | 'new_world';

export type SeafarersFrameSize = 35 | 42 | 49 | 56 | 63;
export type SeafarersMapVariant = 'official' | 'random';

export interface SeafarersConfig {
  scenarioId: SeafarersScenarioId;
  mapVariant: SeafarersMapVariant;
  /** Optional Gold Rivers toggle in New World freeplay. */
  newWorldGoldRivers?: boolean;
}

export type WonderId =
  | 'castle'
  | 'great_theater'
  | 'great_library'
  | 'monument'
  | 'great_wall'
  | 'great_bridge'
  | 'lighthouse';

export interface WonderState {
  id: WonderId;
  claimedBy: number | null;
  stage: number; // 0..4
}

export type EdgeKind = 'land' | 'coast' | 'sea';

export interface TribeGift {
  kind: 'vp' | 'dev_card' | 'harbor';
  harborType?: HarborType;
  devCardType?: DevCardType;
  claimedBy: number | null;
}

export interface NativeVillage {
  number: number;
  clothRemaining: number;
  connectedPlayerIds: number[];
}

export interface PirateFortress {
  ownerPlayerId: number;
  strengthRemaining: number; // 3 -> 0
}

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
  | 'GOLD_PICK'
  | 'MOVE_ROBBER'
  | 'STEAL'
  | 'MAIN'
  | 'ROAD_BUILDING'
  | 'PLACE_HARBOR'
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

export function isSeafarersBoardMode(boardMode?: BoardMode): boolean {
  return boardMode === 'seafarers' || boardMode === 'seafarers_5_6';
}

export function isExpansion56BoardMode(boardMode?: BoardMode): boolean {
  return boardMode === 'expansion_5_6' || boardMode === 'seafarers_5_6';
}

export function resolveBoardMode(edition: 'base' | 'seafarers', playerCount: number): BoardMode {
  return edition === 'seafarers'
    ? playerCount >= 5
      ? 'seafarers_5_6'
      : 'seafarers'
    : playerCount >= 5
      ? 'expansion_5_6'
      : 'base';
}

export function getBoardModeForPlayerCount(playerCount: number): BoardMode {
  return playerCount >= 5 ? 'expansion_5_6' : 'base';
}

export function getAllowedColorsForBoardMode(boardMode: BoardMode): readonly PlayerColor[] {
  return isExpansion56BoardMode(boardMode) ? EXPANSION_PLAYER_COLORS : BASE_PLAYER_COLORS;
}

export function getBankInitialCount(boardMode: BoardMode): number {
  return isExpansion56BoardMode(boardMode) ? BANK_INITIAL_COUNT_5_6 : BANK_INITIAL_COUNT;
}

export function getDevDeckInitialSize(boardMode: BoardMode): number {
  return isExpansion56BoardMode(boardMode) ? DEV_DECK_INITIAL_SIZE_5_6 : DEV_DECK_INITIAL_SIZE;
}

export const PIECE_LIMITS = {
  settlement: 5,
  city: 4,
  road: 15,
} as const;

export const SEAFARERS_PIECE_LIMITS = {
  settlement: 5,
  city: 4,
  road: 15,
  ship: 15,
} as const;

export const VP_TO_WIN = 10;

export const BUILDING_COSTS: {
  road: ResourceBundle;
  ship: ResourceBundle;
  settlement: ResourceBundle;
  city: ResourceBundle;
  dev_card: ResourceBundle;
} = {
  road: { lumber: 1, brick: 1, wool: 0, grain: 0, ore: 0 },
  ship: { lumber: 1, brick: 0, wool: 1, grain: 0, ore: 0 },
  settlement: { lumber: 1, brick: 1, wool: 1, grain: 1, ore: 0 },
  city: { lumber: 0, brick: 0, wool: 0, grain: 2, ore: 3 },
  dev_card: { lumber: 0, brick: 0, wool: 1, grain: 1, ore: 1 },
};

export const WONDER_STAGE_COSTS: Record<WonderId, ResourceBundle> = {
  castle: { lumber: 0, brick: 1, wool: 0, grain: 1, ore: 3 },
  great_theater: { lumber: 1, brick: 1, wool: 3, grain: 0, ore: 0 },
  great_library: { lumber: 1, brick: 1, wool: 3, grain: 0, ore: 0 },
  monument: { lumber: 0, brick: 0, wool: 0, grain: 3, ore: 2 },
  great_wall: { lumber: 2, brick: 2, wool: 0, grain: 1, ore: 0 },
  great_bridge: { lumber: 3, brick: 0, wool: 1, grain: 1, ore: 0 },
  lighthouse: { lumber: 3, brick: 0, wool: 1, grain: 1, ore: 0 },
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
  /** Board edition ('base' for 3-4 players, 'expansion_5_6' for 5-6 players, 'seafarers' for 3-4 players). */
  boardMode?: BoardMode;
  /** Seafarers scenario configuration when `boardMode === 'seafarers'`. */
  seafarers?: SeafarersConfig;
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
  /** Connected land-mass ID in Seafarers (distinct NW coast in S4 gets its own islandId). */
  islandId?: number | null;
  /** True for tiles inside a red-bordered foreign island zone (S1/S4). */
  isForeignZone?: boolean;
  /** Hidden terrain under a fog tile (S3); redacted by `sanitize.ts` while `terrain === 'fog'`. */
  hiddenTerrain?: TerrainType;
  /** True for tiles that never produce resources (S5 islets, S6 center islets, S7 unnumbered). */
  noProduction?: boolean;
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
  bonusVpTokens?: number;
  tribeGift?: TribeGift | null;
  nativeVillage?: NativeVillage | null;
  pirateFortress?: PirateFortress | null;
  colorClaimPlayerId?: number | null;
  wonderSite?: 'great_wall' | 'great_bridge' | 'lighthouse' | null;
  forbiddenSetup?: boolean;
  setupAllowed?: boolean;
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
  shipPlayerId?: number | null;
  shipBuiltTurn?: number | null;
  isWarship?: boolean;
  edgeKind?: EdgeKind;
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
  frameSize?: SeafarersFrameSize;
  scenarioId?: SeafarersScenarioId;
  pirateStartHexId?: number | null;
  pirateFrameAnchor?: [number, number];
  piratePatrolHexIds?: number[];
  pirateSafeHexIds?: number[];
  fogNumberDeck?: number[];
  fogNumberDeckCount?: number;
  clothReserve?: number;
  wonders?: WonderState[];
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
    ship?: number;
  };
  ownedHarbors: HarborType[];
  bonusVp?: number;
  clothCount?: number;
  homeIslandIds?: number[];
  claimedForeignIslandIds?: number[];
  pendingHarbors?: HarborType[];
  fortressCaptured?: boolean;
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
  | { type: 'PLACE_SETUP_SHIP'; edgeId: number }
  | { type: 'ROLL_DICE' }
  | { type: 'DISCARD_RESOURCES'; playerId: number; resources: ResourceBundle }
  | { type: 'PICK_GOLD_RESOURCES'; playerId: number; resources: ResourceBundle }
  | { type: 'MOVE_ROBBER'; hexId: number }
  | { type: 'MOVE_PIRATE'; hexId: number | null }
  | { type: 'STEAL_CARD'; victimId: number; stealKind?: 'resource' | 'cloth' }
  | { type: 'BUILD_ROAD'; edgeId: number }
  | { type: 'BUILD_SHIP'; edgeId: number }
  | { type: 'MOVE_SHIP'; fromEdgeId: number; toEdgeId: number }
  | { type: 'BUILD_SETTLEMENT'; vertexId: number }
  | { type: 'BUILD_CITY'; vertexId: number }
  | { type: 'BUY_DEV_CARD' }
  | { type: 'PLAY_DEV_CARD'; card: 'knight' }
  | { type: 'PLAY_DEV_CARD'; card: 'victory_point' }
  | { type: 'PLAY_DEV_CARD'; card: 'road_building' }
  | { type: 'PLAY_DEV_CARD'; card: 'year_of_plenty'; resource1: ResourceType; resource2: ResourceType | null }
  | { type: 'PLAY_DEV_CARD'; card: 'monopoly'; resource: ResourceType }
  | { type: 'MARITIME_TRADE'; give: ResourceType; giveCount: 2 | 3 | 4; receive: ResourceType }
  | { type: 'EXECUTE_TRADE'; partnerId: number; give: ResourceBundle; want: ResourceBundle }
  | { type: 'PLACE_TRIBE_HARBOR'; vertexId: number; harborType: HarborType }
  | { type: 'ATTACK_PIRATE_FORTRESS' }
  | { type: 'CLAIM_WONDER'; wonderId: WonderId }
  | { type: 'BUILD_WONDER_STAGE'; wonderId: WonderId }
  | { type: 'END_TURN' };

export type GameEvent =
  | {
      type: 'GAME_STARTED';
      mapPreset: MapPreset;
      seed: number;
      playerCount: number;
      boardMode?: BoardMode;
      seafarers?: SeafarersConfig;
    }
  | { type: 'DICE_ROLLED'; playerId: number; d1: number; d2: number; sum: number; turnNumber: number }
  | {
      type: 'RESOURCES_DISTRIBUTED';
      distributions: Array<{ playerId: number; hexId: number; resource: ResourceType; amount: number }>;
    }
  | {
      type: 'BUILDING_PLACED';
      playerId: number;
      kind: 'settlement' | 'city' | 'road' | 'ship';
      vertexId?: number;
      edgeId?: number;
      isSetup: boolean;
    }
  | { type: 'SHIP_MOVED'; playerId: number; fromEdgeId: number; toEdgeId: number }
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
  | { type: 'PIRATE_MOVED'; playerId: number; fromHexId: number | null; toHexId: number | null }
  | {
      type: 'CARD_STOLEN';
      thiefId: number;
      victimId: number;
      resource?: ResourceType;
      stealKind?: 'resource' | 'cloth';
    }
  | { type: 'CARDS_DISCARDED'; playerId: number; resources: ResourceBundle; count: number }
  | { type: 'GOLD_PICKED'; playerId: number; resources: ResourceBundle; count: number }
  | {
      type: 'FOG_REVEALED';
      playerId: number;
      hexId: number;
      terrain: TerrainType;
      number: number | null;
    }
  | { type: 'FOREIGN_ISLAND_BONUS'; playerId: number; vertexId: number; islandId: number; vp: number }
  | {
      type: 'TRIBE_GIFT_CLAIMED';
      playerId: number;
      vertexId: number;
      kind: 'vp' | 'dev_card' | 'harbor';
      harborType?: HarborType;
      devCardType?: DevCardType;
    }
  | { type: 'HARBOR_PLACED'; playerId: number; vertexId: number; harborType: HarborType }
  | { type: 'CLOTH_GAINED'; playerId: number; vertexId: number; amount: number; reason: 'connect' | 'roll' }
  | { type: 'WARSHIP_CONVERTED'; playerId: number; edgeId: number; usedCard: 'knight' | 'victory_point' }
  | { type: 'PIRATE_FLEET_MOVED'; fromHexId: number | null; toHexId: number; steps: number }
  | {
      type: 'PIRATE_RAID';
      playerId: number;
      pirateStrength: number;
      playerStrength: number;
      outcome: 'win' | 'loss' | 'tie';
      lostCount?: number;
      lostResources?: Partial<Record<ResourceType, number>>;
    }
  | {
      type: 'FORTRESS_ATTACKED';
      playerId: number;
      vertexId: number;
      pirateStrength: number;
      playerStrength: number;
      outcome: 'win' | 'loss' | 'tie';
      remainingStrength: number;
      captured: boolean;
      lostShips: number;
    }
  | { type: 'WONDER_CLAIMED'; playerId: number; wonderId: WonderId }
  | { type: 'WONDER_STAGE_BUILT'; playerId: number; wonderId: WonderId; stage: number }
  | { type: 'DEV_CARD_BOUGHT'; playerId: number; cardType?: DevCardType }
  | {
      type: 'DEV_CARD_PLAYED';
      playerId: number;
      card: DevCardType;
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
  /** Seafarers expansion state */
  vpToWin?: number;
  pirateHexId?: number | null;
  hasRobber?: boolean;
  hasPirate?: boolean;
  longestRoadEnabled?: boolean;
  largestArmyEnabled?: boolean;
  shipMovedThisTurn?: boolean;
  pendingGoldPicks?: Record<number, number>;
  goldReturnPhase?: 'MAIN' | 'ROAD_BUILDING' | 'PRE_ROLL' | 'DISCARD' | 'MOVE_ROBBER' | 'STEAL';
  activeStealTarget?: 'robber' | 'pirate' | 'seven_any';
  fortressAttackedThisTurn?: boolean;
  pirateFleetDestroyed?: boolean;
  pendingHarborReturnPhase?: 'MAIN' | 'ROAD_BUILDING';
  pendingHarborPlayerId?: number | null;
  robberLeftDesert?: boolean;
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
    ship?: number;
  };
  ownedHarbors: HarborType[];
  bonusVp?: number;
  clothCount?: number;
  warshipCount?: number;
  wonderId?: WonderId | null;
  wonderStage?: number;
  fortressStrengthRemaining?: number;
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
  seafarers?: SeafarersConfig;
  vpToWin?: number;
  pirateHexId?: number | null;
  hasRobber?: boolean;
  hasPirate?: boolean;
  longestRoadEnabled?: boolean;
  largestArmyEnabled?: boolean;
  shipMovedThisTurn?: boolean;
  pendingGoldPicks?: Record<number, number>;
  activeStealTarget?: 'robber' | 'pirate' | 'seven_any';
  fortressAttackedThisTurn?: boolean;
  pirateFleetDestroyed?: boolean;
  robberLeftDesert?: boolean;
  pairedTurnStage?: PairedTurnStage;
  primaryPlayerIndex?: number;
  secondaryPlayerIndex?: number;
}
