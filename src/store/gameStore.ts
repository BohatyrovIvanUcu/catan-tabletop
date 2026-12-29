import { create } from 'zustand';
import { soundEngine, type SoundEngine } from '../audio/soundEngine.ts';
import {
  chooseBotAction,
  createBotTurnTradeContext,
  evaluateTradeOffer,
  proposeBotTrade,
  type BotTurnTradeContext,
} from '../engine/ai.ts';
import { generateBoard } from '../engine/boardGen.ts';
import { buildPublicView } from '../engine/publicView.ts';
import { createRng, type SeededRng } from '../engine/rng.ts';
import { applyAction, canAfford, createInitialState } from '../engine/rules.ts';
import { generateSeafarersBoard } from '../engine/seafarersScenarios.ts';
import {
  RESOURCE_TYPES,
  isExpansion56BoardMode,
  isSeafarersBoardMode,
  resolveBoardMode,
  type BoardMode,
  type BoardState,
  type GameAction,
  type GameConfig,
  type GameEvent,
  type GameState,
  type PlayerColor,
  type PlayerState,
  type ResourceBundle,
  type ResourceType,
  type SeafarersConfig,
  type TerrainType,
  type TradeResponse,
  type WonderId,
} from '../engine/types.ts';
import {
  FOG_GOLD_MODAL_DELAY_MS,
  FOG_REVEAL_DURATION_MS,
  FOG_REVEAL_TTL_MS,
  WONDER_BUILD_TTL_MS,
  WONDER_CLAIM_DURATION_MS,
  WONDER_STAGE_DURATION_MS,
} from '../scene/boardAnimationMath.ts';
import { DEFAULT_LOCALE, type Locale } from '../i18n/index.ts';
import {
  MultiplayerClient,
  clearMpSession,
  loadMpSession,
  loadSavedNickname,
  saveMpSession,
  saveNickname,
  type MpConnectionStatus,
  type StoredMpSession,
} from '../multiplayer/client.ts';
import {
  isValidRoomCode,
  normalizeRoomCode,
  sanitizeNickname,
  type ActiveOnlineTrade,
  type LobbySettings,
  type PublicRoomSnapshot,
  type ServerMessage,
} from '../multiplayer/protocol.ts';
import { saveStore, type SaveStore } from '../persistence/saveStore.ts';
import { isPhoneViewport } from '../ui/useMobileLandscape.ts';

export type ScreenMode = 'menu' | 'lobby' | 'playing';
export type GameMode = 'offline' | 'online';
export type CameraPreset = 'table45' | 'top';
export type BotSpeed = 1 | 2;
export type UiScale = 'standard' | 'large';
export type ActionButtonLabels = 'text' | 'icons';
export type InteractionMode =
  | 'idle'
  | 'build_road'
  | 'build_ship'
  | 'move_ship_select'
  | 'move_ship_target'
  | 'place_tribe_harbor'
  | 'build_settlement'
  | 'build_city'
  | 'move_robber'
  | 'road_building';

export interface DiceAnimationState {
  d1: number;
  d2: number;
  rollId: number;
  rolling: boolean;
}

export interface FloatingGain {
  id: number;
  hexId: number;
  playerId: number;
  resource: ResourceType;
  amount: number;
}

export interface IncomingBotTrade {
  botId: number;
  give: ResourceBundle;
  want: ResourceBundle;
}

export interface PendingHumanOffer {
  give: ResourceBundle;
  want: ResourceBundle;
}

export interface LastPlacedEntity {
  kind: 'settlement' | 'city' | 'road' | 'ship';
  id: number;
  key: number;
}

export interface StealNotice {
  id: number;
  thiefId: number;
  victimId: number;
  resource: ResourceType;
  isHumanThief: boolean;
}

export interface MonopolyNotice {
  id: number;
  playerId: number;
  resource: ResourceType;
  totalStolen: number;
  localLostCount: number;
  isLocalPlayer: boolean;
}

export interface PirateRaidNotice {
  id: number;
  playerId: number;
  pirateStrength: number;
  playerStrength: number;
  outcome: 'win' | 'loss' | 'tie';
  lostCount: number;
  lostResources?: Partial<Record<ResourceType, number>>;
}

export interface FogRevealAnimation {
  id: number;
  hexId: number;
  terrain: TerrainType;
  number: number | null;
  playerId: number;
  durationMs: number;
}

export interface WonderBuildAnimation {
  id: number;
  wonderId: WonderId;
  stage: number;
  playerId: number;
  durationMs: number;
}

export interface GameStoreState {
  screen: ScreenMode;
  gameMode: GameMode;
  localPlayerId: number;
  locale: Locale;
  cameraPreset: CameraPreset;
  cameraResetTick: number;
  botSpeed: BotSpeed;
  uiScale: UiScale;
  boardAnimations: boolean;
  actionButtonLabels: ActionButtonLabels;
  muted: boolean;
  sfxVolume: number;
  musicVolume: number;
  hasSavedMatch: boolean;
  gameState: GameState | null;
  menuPreviewMode: BoardMode;
  menuPreviewPlayerCount: 3 | 4 | 5 | 6;
  menuPreviewSeafarers: SeafarersConfig;
  menuPreviewSeed: number;
  menuPreviewBoard: BoardState;
  interactionMode: InteractionMode;
  selectedMoveShipEdgeId: number | null;
  setupEdgeChoice: 'road' | 'ship';
  diceAnimation: DiceAnimationState | null;
  endTurnCooldown: boolean;
  floatingGains: FloatingGain[];
  fogReveals: FogRevealAnimation[];
  wonderBuildAnimations: WonderBuildAnimation[];
  goldPickModalDelayed: boolean;
  eventFeed: GameEvent[];
  tradeModalOpen: boolean;
  wondersDrawerOpen: boolean;
  chronicleDrawerOpen: boolean;
  pendingHumanOffer: PendingHumanOffer | null;
  botResponses: Record<number, TradeResponse>;
  incomingBotTrade: IncomingBotTrade | null;
  lastPlacedEntity: LastPlacedEntity | null;
  stealNotice: StealNotice | null;
  monopolyNotice: MonopolyNotice | null;
  pirateRaidNotice: PirateRaidNotice | null;
  turnOrderIntroOpen: boolean;
  nickname: string;
  mpStatus: MpConnectionStatus;
  mpError: string | null;
  mpRoom: PublicRoomSnapshot | null;
  activeOnlineTrade: ActiveOnlineTrade | null;
  savedMpSession: StoredMpSession | null;
}

export interface GameStoreActions {
  initApp: () => Promise<void>;
  startNewGame: (config: GameConfig) => void;
  continueSavedGame: () => Promise<void>;
  clearSavedGame: () => Promise<void>;
  returnToMenu: () => void;
  dispatchHumanAction: (action: GameAction) => void;
  setInteractionMode: (mode: InteractionMode) => void;
  setTradeModalOpen: (open: boolean) => void;
  setWondersDrawerOpen: (open: boolean) => void;
  setChronicleDrawerOpen: (open: boolean) => void;
  proposeHumanTrade: (give: ResourceBundle, want: ResourceBundle) => void;
  acceptBotResponse: (botId: number) => void;
  respondToIncomingTrade: (accept: boolean) => void;
  respondToIncomingBotTrade: (accept: boolean) => void;
  setLocale: (locale: Locale) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setBotSpeed: (speed: BotSpeed) => void;
  setUiScale: (scale: UiScale) => void;
  setBoardAnimations: (enabled: boolean) => void;
  setActionButtonLabels: (mode: ActionButtonLabels) => void;
  setMenuPreviewMode: (mode: BoardMode) => void;
  setMenuPreviewPlayerCount: (count: 3 | 4 | 5 | 6) => void;
  setMenuPreviewSeafarers: (patch: Partial<SeafarersConfig>) => void;
  rerollMenuPreviewSeed: () => void;
  selectMoveShipSource: (edgeId: number | null) => void;
  setSetupEdgeChoice: (choice: 'road' | 'ship') => void;
  toggleMute: () => void;
  setSfxVolume: (volume: number) => void;
  setMusicVolume: (volume: number) => void;
  stepBotOnce: () => void;
  dismissTurnOrderIntro: () => void;
  setNickname: (name: string) => void;
  clearMpError: () => void;
  createOnlineRoom: (nickname?: string) => Promise<void>;
  joinOnlineRoom: (roomCode: string, nickname?: string) => void;
  rejoinSavedOnlineRoom: () => void;
  clearSavedOnlineSession: () => void;
  updateLobbySettings: (patch: Partial<LobbySettings>) => void;
  selectLobbyColor: (color: PlayerColor) => void;
  toggleLobbySeatBot: (seatIndex: number, mode: 'bot' | 'empty') => void;
  kickLobbyPlayer: (seatIndex: number) => void;
  startOnlineMatch: () => void;
  executeOnlineTradeOffer: (partnerId: number) => void;
  cancelOnlineTrade: () => void;
  setSeatBotTakeover: (seatIndex: number, enabled: boolean) => void;
  returnOnlineToLobby: () => void;
  leaveOnlineRoom: () => void;
  applyServerMessage: (msg: ServerMessage) => void;
}

export type GameStore = GameStoreState & GameStoreActions;

export interface GameStoreDeps {
  saveStore?: SaveStore;
  soundEngine?: SoundEngine;
  mpClient?: MultiplayerClient;
}

export function selectLocalPlayer(state: GameStoreState): PlayerState | null {
  if (!state.gameState) return null;
  return state.gameState.players[state.localPlayerId] ?? null;
}

export function selectIsLocalTurn(state: GameStoreState): boolean {
  const gs = state.gameState;
  if (!gs || gs.phase === 'GAME_OVER') return false;
  return gs.currentPlayerIndex === state.localPlayerId;
}

const LOCALE_STORAGE_KEY = 'catan.locale.v1';
const UI_SCALE_STORAGE_KEY = 'catan.uiScale.v2';
const BOARD_ANIMATIONS_STORAGE_KEY = 'catan.boardAnimations.v1';
const ACTION_BUTTON_LABELS_STORAGE_KEY = 'catan.actionButtonLabels.v1';
const EVENT_FEED_LIMIT = 30;
const BOT_DELAY_1X_MS = 2600;
const BOT_DELAY_2X_MS = 1300;
const DICE_SETTLE_1X_MS = 540;
const DICE_SETTLE_2X_MS = 300;
const END_TURN_ROLL_COOLDOWN_MS = 2000;
const FLOATING_GAIN_TTL_MS = 1600;
const STEAL_NOTICE_TTL_MS = 3000;
const MONOPOLY_NOTICE_TTL_MS = 3600;
const PIRATE_RAID_NOTICE_TTL_MS = 4200;

let activeSaveStore: SaveStore = saveStore;
let activeSoundEngine: SoundEngine = soundEngine;
let activeMpClient: MultiplayerClient | null = null;
let clientActionSeq = 0;

function getOrCreateMpClient(): MultiplayerClient {
  if (!activeMpClient) {
    activeMpClient = new MultiplayerClient({
      onStatus: (status) => {
        useGameStore.setState({ mpStatus: status });
      },
      onMessage: (msg) => {
        useGameStore.getState().applyServerMessage(msg);
      },
      onFatalError: (code) => {
        useGameStore.setState({ mpError: `mp.err.${code}` });
      },
    });
  }
  return activeMpClient;
}

let botTimerId: ReturnType<typeof setTimeout> | null = null;
let diceTimerId: ReturnType<typeof setTimeout> | null = null;
let stealNoticeTimerId: ReturnType<typeof setTimeout> | null = null;
let monopolyNoticeTimerId: ReturnType<typeof setTimeout> | null = null;
let pirateRaidNoticeTimerId: ReturnType<typeof setTimeout> | null = null;
let goldPickDelayTimerId: ReturnType<typeof setTimeout> | null = null;
let endTurnCooldownTimerId: ReturnType<typeof setTimeout> | null = null;
const floatingGainTimers = new Map<number, ReturnType<typeof setTimeout>>();
const fogRevealTimers = new Map<number, ReturnType<typeof setTimeout>>();
const wonderBuildTimers = new Map<number, ReturnType<typeof setTimeout>>();

let rollCounter = 0;
let gainCounter = 0;
let fogRevealCounter = 0;
let wonderBuildCounter = 0;
let placedEntityCounter = 0;
let stealNoticeCounter = 0;
let monopolyNoticeCounter = 0;
let pirateRaidNoticeCounter = 0;

let turnTradeContext: BotTurnTradeContext = createBotTurnTradeContext();
let lastTurnKey: string | null = null;
const attemptedOfferKeys = new Set<string>();

const DEFAULT_SEAFARERS_CONFIG: SeafarersConfig = {
  scenarioId: 'heading_for_new_shores',
  mapVariant: 'official',
  newWorldGoldRivers: true,
};

const MENU_PREVIEW_BOARDS: Record<BoardMode, BoardState> = {
  base: generateBoard('classic', 42, 'base'),
  expansion_5_6: generateBoard('classic', 42, 'expansion_5_6'),
  seafarers: generateSeafarersBoard(DEFAULT_SEAFARERS_CONFIG, 4, 42),
  seafarers_5_6: generateSeafarersBoard(DEFAULT_SEAFARERS_CONFIG, 6, 42),
};

function getSeafarersPreviewPlayerCount(count: 3 | 4 | 5 | 6): 3 | 4 | 5 | 6 {
  return count;
}

function readPersistedLocale(): Locale {
  try {
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      const saved = globalThis.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (saved === 'ua' || saved === 'en') {
        return saved;
      }
    }
  } catch {
    // Ignore restricted localStorage access
  }
  return DEFAULT_LOCALE;
}

function persistLocale(locale: Locale): void {
  try {
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      globalThis.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    }
  } catch {
    // Ignore restricted localStorage access
  }
}

function readPersistedUiScale(): UiScale {
  try {
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      const saved = globalThis.localStorage.getItem(UI_SCALE_STORAGE_KEY);
      if (saved === 'standard' || saved === 'large') {
        return saved;
      }
    }
  } catch {
    // Ignore restricted localStorage access
  }
  return 'large';
}

function persistUiScale(scale: UiScale): void {
  try {
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      globalThis.localStorage.setItem(UI_SCALE_STORAGE_KEY, scale);
    }
  } catch {
    // Ignore restricted localStorage access
  }
}

function readPersistedBoardAnimations(): boolean {
  try {
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      const saved = globalThis.localStorage.getItem(BOARD_ANIMATIONS_STORAGE_KEY);
      if (saved === 'true') return true;
      if (saved === 'false') return false;
    }
  } catch {
    // Ignore restricted localStorage access
  }
  return true;
}

function persistBoardAnimations(enabled: boolean): void {
  try {
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      globalThis.localStorage.setItem(BOARD_ANIMATIONS_STORAGE_KEY, enabled ? 'true' : 'false');
    }
  } catch {
    // Ignore restricted localStorage access
  }
}

function readPersistedActionButtonLabels(): ActionButtonLabels {
  try {
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      const saved = globalThis.localStorage.getItem(ACTION_BUTTON_LABELS_STORAGE_KEY);
      if (saved === 'text' || saved === 'icons') {
        return saved;
      }
    }
  } catch {
    // Ignore restricted localStorage access
  }
  return isPhoneViewport() ? 'icons' : 'text';
}

function persistActionButtonLabels(mode: ActionButtonLabels): void {
  try {
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      globalThis.localStorage.setItem(ACTION_BUTTON_LABELS_STORAGE_KEY, mode);
    }
  } catch {
    // Ignore restricted localStorage access
  }
}

function clearBotTimer(): void {
  if (botTimerId !== null) {
    clearTimeout(botTimerId);
    botTimerId = null;
  }
}

function clearTransientTimers(): void {
  clearBotTimer();
  if (diceTimerId !== null) {
    clearTimeout(diceTimerId);
    diceTimerId = null;
  }
  if (stealNoticeTimerId !== null) {
    clearTimeout(stealNoticeTimerId);
    stealNoticeTimerId = null;
  }
  if (monopolyNoticeTimerId !== null) {
    clearTimeout(monopolyNoticeTimerId);
    monopolyNoticeTimerId = null;
  }
  if (pirateRaidNoticeTimerId !== null) {
    clearTimeout(pirateRaidNoticeTimerId);
    pirateRaidNoticeTimerId = null;
  }
  if (goldPickDelayTimerId !== null) {
    clearTimeout(goldPickDelayTimerId);
    goldPickDelayTimerId = null;
  }
  if (endTurnCooldownTimerId !== null) {
    clearTimeout(endTurnCooldownTimerId);
    endTurnCooldownTimerId = null;
  }
  for (const timer of floatingGainTimers.values()) {
    clearTimeout(timer);
  }
  floatingGainTimers.clear();
  for (const timer of fogRevealTimers.values()) {
    clearTimeout(timer);
  }
  fogRevealTimers.clear();
  for (const timer of wonderBuildTimers.values()) {
    clearTimeout(timer);
  }
  wonderBuildTimers.clear();
}

function resetTurnContext(): void {
  turnTradeContext = createBotTurnTradeContext();
  lastTurnKey = null;
  attemptedOfferKeys.clear();
}

function syncTurnContext(state: GameState): void {
  const key = `${state.turnNumber}:${state.pairedTurnStage ?? 'BASE'}:${state.currentPlayerIndex}`;
  if (key !== lastTurnKey) {
    turnTradeContext = createBotTurnTradeContext();
    attemptedOfferKeys.clear();
    lastTurnKey = key;
  }
}

function computeInteractionMode(
  state: GameState | null,
  localPlayerId: number,
): InteractionMode {
  if (!state || state.phase === 'GAME_OVER') {
    return 'idle';
  }
  if (state.currentPlayerIndex !== localPlayerId) {
    return 'idle';
  }
  switch (state.phase) {
    case 'SETUP_SETTLEMENT':
      return 'build_settlement';
    case 'SETUP_ROAD':
      return 'build_road';
    case 'ROAD_BUILDING':
      return 'road_building';
    case 'MOVE_ROBBER':
      return 'move_robber';
    case 'PLACE_HARBOR':
      return 'place_tribe_harbor';
    default:
      return 'idle';
  }
}

function getOfflineHumanId(state: GameState): number {
  const human = state.players.find((p) => p.isHuman);
  return human ? human.id : 0;
}

function computeEventFeed(state: GameState, viewerId: number): GameEvent[] {
  return buildPublicView(state, viewerId).recentPublicEvents.slice(-EVENT_FEED_LIMIT);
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

function recordAcquiredResources(want: ResourceBundle): void {
  for (const r of RESOURCE_TYPES) {
    if (want[r] > 0) {
      turnTradeContext.acquiredResources.add(r);
    }
  }
}

function playEventSounds(events: GameEvent[]): void {
  for (const ev of events) {
    switch (ev.type) {
      case 'DICE_ROLLED':
        activeSoundEngine.play('diceRoll');
        break;
      case 'BUILDING_PLACED':
        if (ev.kind === 'settlement') {
          activeSoundEngine.play('placeSettlement');
        } else if (ev.kind === 'city') {
          activeSoundEngine.play('placeCity');
        } else if (ev.kind === 'ship') {
          activeSoundEngine.play('placeShip');
        } else {
          activeSoundEngine.play('placeRoad');
        }
        break;
      case 'SHIP_MOVED':
        activeSoundEngine.play('moveShip');
        break;
      case 'PIRATE_MOVED':
      case 'PIRATE_FLEET_MOVED':
        activeSoundEngine.play('pirateMove');
        break;
      case 'FOG_REVEALED':
        activeSoundEngine.play('fogReveal');
        break;
      case 'GOLD_PICKED':
      case 'FOREIGN_ISLAND_BONUS':
      case 'CLOTH_GAINED':
        activeSoundEngine.play('goldClink');
        break;
      case 'PIRATE_RAID':
      case 'FORTRESS_ATTACKED':
        activeSoundEngine.play('cannonRaid');
        break;
      case 'WONDER_CLAIMED':
        activeSoundEngine.play('wonderClaim');
        break;
      case 'WONDER_STAGE_BUILT':
        activeSoundEngine.play('wonderStage');
        break;
      case 'TRIBE_GIFT_CLAIMED':
      case 'HARBOR_PLACED':
      case 'WARSHIP_CONVERTED':
        activeSoundEngine.play('awardGain');
        break;
      case 'RESOURCES_DISTRIBUTED':
      case 'DEV_CARD_BOUGHT':
        activeSoundEngine.play('cardRustle');
        break;
      case 'TRADE_EXECUTED':
      case 'MARITIME_TRADE_EXECUTED':
        activeSoundEngine.play('tradeChime');
        break;
      case 'ROBBER_MOVED':
        activeSoundEngine.play('robberMove');
        break;
      case 'CARD_STOLEN':
        activeSoundEngine.play('cardSteal');
        break;
      case 'DEV_CARD_PLAYED':
        if (ev.card === 'monopoly') {
          activeSoundEngine.play((ev.stolenFromTotal ?? 0) > 0 ? 'cardSteal' : 'cardRustle');
        }
        break;
      case 'AWARD_CHANGED':
        activeSoundEngine.play('awardGain');
        break;
      case 'GAME_WON':
        activeSoundEngine.play('victoryFanfare');
        break;
      default:
        break;
    }
  }
}

function shouldScheduleBotTimer(store: GameStoreState): boolean {
  if (store.gameMode !== 'offline') return false;
  if (store.screen !== 'playing') return false;
  const gs = store.gameState;
  if (!gs || gs.phase === 'GAME_OVER') return false;
  if (store.incomingBotTrade !== null) return false;
  if (store.turnOrderIntroOpen) return false;

  if (gs.phase === 'DISCARD') {
    const humanPending = gs.pendingDiscardPlayerIds.some((id) => gs.players[id]?.isHuman);
    const botPending = gs.pendingDiscardPlayerIds.some((id) => !gs.players[id]?.isHuman);
    return !humanPending && botPending;
  }
  if (gs.phase === 'GOLD_PICK') {
    const pending = gs.pendingGoldPicks ?? {};
    const entries = Object.entries(pending).filter(([, c]) => c > 0);
    const humanPending = entries.some(([id]) => gs.players[Number(id)]?.isHuman);
    const botPending = entries.some(([id]) => !gs.players[Number(id)]?.isHuman);
    return !humanPending && botPending;
  }

  const activePlayer = gs.players[gs.currentPlayerIndex];
  return Boolean(activePlayer && !activePlayer.isHuman);
}

function syncBotTimer(): void {
  clearBotTimer();
  const state = useGameStore.getState();
  if (!shouldScheduleBotTimer(state)) {
    return;
  }
  const delay = state.botSpeed === 2 ? BOT_DELAY_2X_MS : BOT_DELAY_1X_MS;
  botTimerId = setTimeout(() => {
    botTimerId = null;
    useGameStore.getState().stepBotOnce();
  }, delay);
}

function findFirstAcceptingBotClockwise(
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
    if (candidate.isHuman) continue;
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

function applyTransitionEffects(
  prevStore: GameStoreState,
  nextState: GameState,
  events: GameEvent[],
  viewerId: number,
): Pick<
  GameStoreState,
  | 'interactionMode'
  | 'diceAnimation'
  | 'endTurnCooldown'
  | 'floatingGains'
  | 'fogReveals'
  | 'wonderBuildAnimations'
  | 'goldPickModalDelayed'
  | 'eventFeed'
  | 'lastPlacedEntity'
  | 'stealNotice'
  | 'monopolyNotice'
  | 'pirateRaidNotice'
> {
  playEventSounds(events);

  let nextDiceAnimation = prevStore.diceAnimation;
  let nextEndTurnCooldown = prevStore.endTurnCooldown;
  let nextFloatingGains = prevStore.floatingGains;
  let nextFogReveals = prevStore.fogReveals;
  let nextWonderBuildAnimations = prevStore.wonderBuildAnimations;
  let nextGoldPickModalDelayed = prevStore.goldPickModalDelayed;
  let nextLastPlaced = prevStore.lastPlacedEntity;
  let nextStealNotice = prevStore.stealNotice;
  let nextMonopolyNotice = prevStore.monopolyNotice;
  let nextPirateRaidNotice = prevStore.pirateRaidNotice;

  const addedGainIds: number[] = [];
  const addedFogRevealIds: number[] = [];
  const addedWonderBuildIds: number[] = [];
  let hasFogReveal = false;
  let localRolledDice = false;

  for (const ev of events) {
    if (ev.type === 'DICE_ROLLED') {
      if (ev.playerId === viewerId) {
        localRolledDice = true;
      }
      const rollId = ++rollCounter;
      nextDiceAnimation = {
        d1: ev.d1,
        d2: ev.d2,
        rollId,
        rolling: true,
      };
      if (diceTimerId !== null) {
        clearTimeout(diceTimerId);
      }
      const settleMs = prevStore.botSpeed === 2 ? DICE_SETTLE_2X_MS : DICE_SETTLE_1X_MS;
      diceTimerId = setTimeout(() => {
        diceTimerId = null;
        useGameStore.setState((curr) =>
          curr.diceAnimation && curr.diceAnimation.rollId === rollId
            ? { diceAnimation: { ...curr.diceAnimation, rolling: false } }
            : curr,
        );
      }, settleMs);
      } else if (ev.type === 'WONDER_CLAIMED') {
      if (prevStore.boardAnimations) {
        const animId = ++wonderBuildCounter;
        addedWonderBuildIds.push(animId);
        nextWonderBuildAnimations = [
          ...nextWonderBuildAnimations.filter((w) => w.wonderId !== ev.wonderId),
          {
            id: animId,
            wonderId: ev.wonderId,
            stage: 0,
            playerId: ev.playerId,
            durationMs: WONDER_CLAIM_DURATION_MS,
          },
        ];
      }
    } else if (ev.type === 'WONDER_STAGE_BUILT') {
      if (prevStore.boardAnimations) {
        const animId = ++wonderBuildCounter;
        addedWonderBuildIds.push(animId);
        nextWonderBuildAnimations = [
          ...nextWonderBuildAnimations.filter((w) => w.wonderId !== ev.wonderId),
          {
            id: animId,
            wonderId: ev.wonderId,
            stage: ev.stage,
            playerId: ev.playerId,
            durationMs: WONDER_STAGE_DURATION_MS,
          },
        ];
      }
    } else if (ev.type === 'FOG_REVEALED') {
      hasFogReveal = true;
      if (prevStore.boardAnimations) {
        const revealId = ++fogRevealCounter;
        addedFogRevealIds.push(revealId);
        nextFogReveals = [
          ...nextFogReveals,
          {
            id: revealId,
            hexId: ev.hexId,
            terrain: ev.terrain,
            number: ev.number,
            playerId: ev.playerId,
            durationMs: FOG_REVEAL_DURATION_MS,
          },
        ];
      }
    } else if (ev.type === 'RESOURCES_DISTRIBUTED') {
      const created: FloatingGain[] = ev.distributions.map((d) => {
        const id = ++gainCounter;
        addedGainIds.push(id);
        return {
          id,
          hexId: d.hexId,
          playerId: d.playerId,
          resource: d.resource,
          amount: d.amount,
        };
      });
      nextFloatingGains = [...nextFloatingGains, ...created];
    } else if (ev.type === 'BUILDING_PLACED') {
      const id = ev.kind === 'road' || ev.kind === 'ship' ? ev.edgeId! : ev.vertexId!;
      nextLastPlaced = {
        kind: ev.kind,
        id,
        key: ++placedEntityCounter,
      };
    } else if (ev.type === 'SHIP_MOVED') {
      nextLastPlaced = {
        kind: 'ship',
        id: ev.toEdgeId,
        key: ++placedEntityCounter,
      };
    } else if (
      ev.type === 'CARD_STOLEN' &&
      ev.resource &&
      (ev.thiefId === viewerId || ev.victimId === viewerId)
    ) {
      const noticeId = ++stealNoticeCounter;
      nextStealNotice = {
        id: noticeId,
        thiefId: ev.thiefId,
        victimId: ev.victimId,
        resource: ev.resource,
        isHumanThief: ev.thiefId === viewerId,
      };
      if (stealNoticeTimerId !== null) {
        clearTimeout(stealNoticeTimerId);
      }
      stealNoticeTimerId = setTimeout(() => {
        stealNoticeTimerId = null;
        useGameStore.setState((curr) =>
          curr.stealNotice && curr.stealNotice.id === noticeId
            ? { stealNotice: null }
            : curr,
        );
      }, STEAL_NOTICE_TTL_MS);
    } else if (ev.type === 'DEV_CARD_PLAYED' && ev.card === 'monopoly' && ev.resource) {
      const noticeId = ++monopolyNoticeCounter;
      const isLocalPlayer = ev.playerId === viewerId;
      const prevOwned = prevStore.gameState?.players[viewerId]?.resources[ev.resource] ?? 0;
      const nextOwned = nextState.players[viewerId]?.resources[ev.resource] ?? 0;
      const localLostCount = isLocalPlayer ? 0 : Math.max(0, prevOwned - nextOwned);
      nextMonopolyNotice = {
        id: noticeId,
        playerId: ev.playerId,
        resource: ev.resource,
        totalStolen: ev.stolenFromTotal ?? 0,
        localLostCount,
        isLocalPlayer,
      };
      if (monopolyNoticeTimerId !== null) {
        clearTimeout(monopolyNoticeTimerId);
      }
      monopolyNoticeTimerId = setTimeout(() => {
        monopolyNoticeTimerId = null;
        useGameStore.setState((curr) =>
          curr.monopolyNotice && curr.monopolyNotice.id === noticeId
            ? { monopolyNotice: null }
            : curr,
        );
      }, MONOPOLY_NOTICE_TTL_MS);
    } else if (ev.type === 'PIRATE_RAID' && ev.playerId === viewerId) {
      const noticeId = ++pirateRaidNoticeCounter;
      nextPirateRaidNotice = {
        id: noticeId,
        playerId: ev.playerId,
        pirateStrength: ev.pirateStrength,
        playerStrength: ev.playerStrength,
        outcome: ev.outcome,
        lostCount: ev.lostCount ?? 0,
        ...(ev.lostResources ? { lostResources: { ...ev.lostResources } } : {}),
      };
      if (ev.outcome === 'loss' && (ev.lostCount ?? 0) > 0) {
        activeSoundEngine.play('cardSteal');
      }
      if (pirateRaidNoticeTimerId !== null) {
        clearTimeout(pirateRaidNoticeTimerId);
      }
      pirateRaidNoticeTimerId = setTimeout(() => {
        pirateRaidNoticeTimerId = null;
        useGameStore.setState((curr) =>
          curr.pirateRaidNotice && curr.pirateRaidNotice.id === noticeId
            ? { pirateRaidNotice: null }
            : curr,
        );
      }, PIRATE_RAID_NOTICE_TTL_MS);
    }
  }

  for (const gainId of addedGainIds) {
    const tId = setTimeout(() => {
      floatingGainTimers.delete(gainId);
      useGameStore.setState((curr) => ({
        floatingGains: curr.floatingGains.filter((g) => g.id !== gainId),
      }));
    }, FLOATING_GAIN_TTL_MS);
    floatingGainTimers.set(gainId, tId);
  }

  for (const revealId of addedFogRevealIds) {
    const tId = setTimeout(() => {
      fogRevealTimers.delete(revealId);
      useGameStore.setState((curr) => ({
        fogReveals: curr.fogReveals.filter((r) => r.id !== revealId),
      }));
    }, FOG_REVEAL_TTL_MS);
    fogRevealTimers.set(revealId, tId);
  }

  for (const animId of addedWonderBuildIds) {
    const tId = setTimeout(() => {
      wonderBuildTimers.delete(animId);
      useGameStore.setState((curr) => ({
        wonderBuildAnimations: curr.wonderBuildAnimations.filter((w) => w.id !== animId),
      }));
    }, WONDER_BUILD_TTL_MS);
    wonderBuildTimers.set(animId, tId);
  }

  const localNeedsGoldPick =
    nextState.phase === 'GOLD_PICK' && (nextState.pendingGoldPicks?.[viewerId] ?? 0) > 0;

  if (!localNeedsGoldPick) {
    if (goldPickDelayTimerId !== null) {
      clearTimeout(goldPickDelayTimerId);
      goldPickDelayTimerId = null;
    }
    nextGoldPickModalDelayed = false;
  } else if (hasFogReveal && prevStore.boardAnimations) {
    if (goldPickDelayTimerId !== null) {
      clearTimeout(goldPickDelayTimerId);
    }
    nextGoldPickModalDelayed = true;
    goldPickDelayTimerId = setTimeout(() => {
      goldPickDelayTimerId = null;
      const curr = useGameStore.getState();
      if (curr.goldPickModalDelayed) {
        useGameStore.setState({ goldPickModalDelayed: false });
        if (curr.gameState?.phase === 'GOLD_PICK') {
          activeSoundEngine.play('goldClink');
        }
      }
    }, FOG_GOLD_MODAL_DELAY_MS);
  } else if (!prevStore.boardAnimations) {
    if (goldPickDelayTimerId !== null) {
      clearTimeout(goldPickDelayTimerId);
      goldPickDelayTimerId = null;
    }
    nextGoldPickModalDelayed = false;
  } else if (!hasFogReveal && !prevStore.goldPickModalDelayed) {
    nextGoldPickModalDelayed = false;
  }

  if (
    localRolledDice &&
    nextState.currentPlayerIndex === viewerId &&
    nextState.phase !== 'GAME_OVER'
  ) {
    if (endTurnCooldownTimerId !== null) {
      clearTimeout(endTurnCooldownTimerId);
    }
    nextEndTurnCooldown = true;
    endTurnCooldownTimerId = setTimeout(() => {
      endTurnCooldownTimerId = null;
      useGameStore.setState({ endTurnCooldown: false });
    }, END_TURN_ROLL_COOLDOWN_MS);
  } else if (
    nextState.currentPlayerIndex !== viewerId ||
    nextState.phase === 'PRE_ROLL' ||
    nextState.phase === 'GAME_OVER'
  ) {
    if (endTurnCooldownTimerId !== null) {
      clearTimeout(endTurnCooldownTimerId);
      endTurnCooldownTimerId = null;
    }
    nextEndTurnCooldown = false;
  }

  return {
    interactionMode: computeInteractionMode(nextState, viewerId),
    diceAnimation: nextDiceAnimation,
    endTurnCooldown: nextEndTurnCooldown,
    floatingGains: nextFloatingGains,
    fogReveals: nextFogReveals,
    wonderBuildAnimations: nextWonderBuildAnimations,
    goldPickModalDelayed: nextGoldPickModalDelayed,
    eventFeed: computeEventFeed(nextState, viewerId),
    lastPlacedEntity: nextLastPlaced,
    stealNotice: nextStealNotice,
    monopolyNotice: nextMonopolyNotice,
    pirateRaidNotice: nextPirateRaidNotice,
  };
}

function commitGameTransition(
  nextState: GameState,
  events: GameEvent[],
  extra: Partial<GameStoreState> = {},
): void {
  const prevStore = useGameStore.getState();
  const viewerId = getOfflineHumanId(nextState);
  const effects = applyTransitionEffects(prevStore, nextState, events, viewerId);

  const isGameOver = nextState.phase === 'GAME_OVER';
  if (isGameOver) {
    void activeSaveStore.clearSave().catch(() => {});
  } else {
    void activeSaveStore.saveGame(nextState).catch(() => {});
  }

  useGameStore.setState({
    gameState: nextState,
    localPlayerId: viewerId,
    ...effects,
    hasSavedMatch: !isGameOver,
    ...extra,
  });

  syncTurnContext(nextState);
  syncBotTimer();
}

function createInitialStoreState(): GameStoreState {
  return {
    screen: 'menu',
    gameMode: 'offline',
    localPlayerId: 0,
    locale: readPersistedLocale(),
    cameraPreset: 'table45',
    cameraResetTick: 0,
    botSpeed: 1,
    uiScale: readPersistedUiScale(),
    boardAnimations: readPersistedBoardAnimations(),
    actionButtonLabels: readPersistedActionButtonLabels(),
    muted: activeSoundEngine.isMuted(),
    sfxVolume: activeSoundEngine.getSfxVolume(),
    musicVolume: activeSoundEngine.getMusicVolume(),
    hasSavedMatch: false,
    gameState: null,
    menuPreviewMode: 'base',
    menuPreviewPlayerCount: 4,
    menuPreviewSeafarers: DEFAULT_SEAFARERS_CONFIG,
    menuPreviewSeed: 42,
    menuPreviewBoard: MENU_PREVIEW_BOARDS.base,
    interactionMode: 'idle',
    selectedMoveShipEdgeId: null,
    setupEdgeChoice: 'road',
    diceAnimation: null,
    endTurnCooldown: false,
    floatingGains: [],
    fogReveals: [],
    wonderBuildAnimations: [],
    goldPickModalDelayed: false,
    eventFeed: [],
    tradeModalOpen: false,
    wondersDrawerOpen: false,
    chronicleDrawerOpen: true,
    pendingHumanOffer: null,
    botResponses: {},
    incomingBotTrade: null,
    lastPlacedEntity: null,
    stealNotice: null,
    monopolyNotice: null,
    pirateRaidNotice: null,
    turnOrderIntroOpen: false,
    nickname: loadSavedNickname(),
    mpStatus: 'disconnected',
    mpError: null,
    mpRoom: null,
    activeOnlineTrade: null,
    savedMpSession: loadMpSession(),
  };
}

export const useGameStore = create<GameStore>((set, get) => ({
  ...createInitialStoreState(),

  async initApp(): Promise<void> {
    const locale = readPersistedLocale();
    const uiScale = readPersistedUiScale();
    const boardAnimations = readPersistedBoardAnimations();
    const actionButtonLabels = readPersistedActionButtonLabels();
    const muted = activeSoundEngine.isMuted();
    const sfxVolume = activeSoundEngine.getSfxVolume();
    const musicVolume = activeSoundEngine.getMusicVolume();
    let hasSave = false;
    try {
      hasSave = await activeSaveStore.hasSave();
    } catch {
      hasSave = false;
    }
    set({
      locale,
      uiScale,
      boardAnimations,
      actionButtonLabels,
      muted,
      sfxVolume,
      musicVolume,
      hasSavedMatch: hasSave,
      nickname: loadSavedNickname(),
      savedMpSession: loadMpSession(),
    });
  },

  startNewGame(config: GameConfig): void {
    clearTransientTimers();
    resetTurnContext();
    activeMpClient?.disconnect(false);

    const initialState = createInitialState(config);
    const humanId = getOfflineHumanId(initialState);
    syncTurnContext(initialState);

    void activeSaveStore.saveGame(initialState).catch(() => {});

    set({
      screen: 'playing',
      gameMode: 'offline',
      localPlayerId: humanId,
      mpRoom: null,
      activeOnlineTrade: null,
      mpError: null,
      gameState: initialState,
      interactionMode: computeInteractionMode(initialState, humanId),
      diceAnimation: null,
      endTurnCooldown: false,
      floatingGains: [],
      fogReveals: [],
      wonderBuildAnimations: [],
      goldPickModalDelayed: false,
      eventFeed: computeEventFeed(initialState, humanId),
      tradeModalOpen: false,
      wondersDrawerOpen: false,
      chronicleDrawerOpen: true,
      pendingHumanOffer: null,
      botResponses: {},
      incomingBotTrade: null,
      lastPlacedEntity: null,
      stealNotice: null,
      monopolyNotice: null,
      pirateRaidNotice: null,
      hasSavedMatch: true,
      turnOrderIntroOpen: (initialState.turnOrderRolls?.length ?? 0) > 0,
    });

    syncBotTimer();
  },

  dismissTurnOrderIntro(): void {
    if (!get().turnOrderIntroOpen) return;
    set({ turnOrderIntroOpen: false });
    syncBotTimer();
  },

  async continueSavedGame(): Promise<void> {
    let loaded: GameState | null = null;
    try {
      loaded = await activeSaveStore.loadGame<GameState>();
    } catch {
      loaded = null;
    }

    if (!loaded || loaded.phase === 'GAME_OVER') {
      set({ hasSavedMatch: false });
      return;
    }

    clearTransientTimers();
    resetTurnContext();
    activeMpClient?.disconnect(false);
    const humanId = getOfflineHumanId(loaded);
    syncTurnContext(loaded);

    set({
      screen: 'playing',
      gameMode: 'offline',
      localPlayerId: humanId,
      mpRoom: null,
      activeOnlineTrade: null,
      mpError: null,
      gameState: loaded,
      interactionMode: computeInteractionMode(loaded, humanId),
      diceAnimation: null,
      endTurnCooldown: false,
      floatingGains: [],
      fogReveals: [],
      wonderBuildAnimations: [],
      goldPickModalDelayed: false,
      eventFeed: computeEventFeed(loaded, humanId),
      tradeModalOpen: false,
      wondersDrawerOpen: false,
      chronicleDrawerOpen: true,
      pendingHumanOffer: null,
      botResponses: {},
      incomingBotTrade: null,
      lastPlacedEntity: null,
      stealNotice: null,
      monopolyNotice: null,
      pirateRaidNotice: null,
      hasSavedMatch: true,
      turnOrderIntroOpen: false,
    });

    syncBotTimer();
  },

  async clearSavedGame(): Promise<void> {
    try {
      await activeSaveStore.clearSave();
    } catch {
      // Ignore storage errors
    }
    set({ hasSavedMatch: false });
  },

  returnToMenu(): void {
    if (get().gameMode === 'online') {
      get().leaveOnlineRoom();
      return;
    }
    clearTransientTimers();
    resetTurnContext();
    set({
      screen: 'menu',
      gameMode: 'offline',
      localPlayerId: 0,
      gameState: null,
      interactionMode: 'idle',
      diceAnimation: null,
      endTurnCooldown: false,
      floatingGains: [],
      fogReveals: [],
      wonderBuildAnimations: [],
      goldPickModalDelayed: false,
      tradeModalOpen: false,
      wondersDrawerOpen: false,
      chronicleDrawerOpen: true,
      pendingHumanOffer: null,
      botResponses: {},
      incomingBotTrade: null,
      stealNotice: null,
      monopolyNotice: null,
      pirateRaidNotice: null,
      turnOrderIntroOpen: false,
    });
  },

  dispatchHumanAction(action: GameAction): void {
    const { gameState, gameMode, localPlayerId } = get();
    if (!gameState || gameState.phase === 'GAME_OVER') {
      return;
    }

    if (gameMode === 'online') {
      if (action.type === 'DISCARD_RESOURCES') {
        if (
          action.playerId !== localPlayerId ||
          !gameState.pendingDiscardPlayerIds.includes(localPlayerId)
        ) {
          return;
        }
      } else if (action.type === 'PICK_GOLD_RESOURCES') {
        if (
          action.playerId !== localPlayerId ||
          (gameState.pendingGoldPicks?.[localPlayerId] ?? 0) <= 0
        ) {
          return;
        }
      } else if (gameState.currentPlayerIndex !== localPlayerId) {
        return;
      }

      const seq = ++clientActionSeq;
      getOrCreateMpClient().send({
        type: 'GAME_ACTION',
        action,
        clientSeq: seq,
      });
      if (action.type === 'END_TURN') {
        set({ tradeModalOpen: false, interactionMode: 'idle', selectedMoveShipEdgeId: null });
      } else {
        set({ interactionMode: 'idle', selectedMoveShipEdgeId: null });
      }
      return;
    }

    if (action.type === 'DISCARD_RESOURCES' || action.type === 'PICK_GOLD_RESOURCES') {
      const targetPlayer = gameState.players[action.playerId];
      if (!targetPlayer || !targetPlayer.isHuman) {
        return;
      }
    } else {
      const activePlayer = gameState.players[gameState.currentPlayerIndex];
      if (!activePlayer || !activePlayer.isHuman) {
        return;
      }
    }

    syncTurnContext(gameState);
    const { state: nextState, events } = applyAction(gameState, action);

    const extra: Partial<GameStoreState> = {
      pendingHumanOffer: null,
      botResponses: {},
      selectedMoveShipEdgeId: null,
    };
    if (action.type === 'END_TURN' || action.type === 'EXECUTE_TRADE') {
      extra.tradeModalOpen = false;
    }

    commitGameTransition(nextState, events, extra);
  },

  setInteractionMode(mode: InteractionMode): void {
    set({ interactionMode: mode });
  },

  setTradeModalOpen(open: boolean): void {
    if (!open) {
      const { gameMode, activeOnlineTrade, localPlayerId } = get();
      if (
        gameMode === 'online' &&
        activeOnlineTrade &&
        activeOnlineTrade.proposerId === localPlayerId
      ) {
        getOrCreateMpClient().send({
          type: 'CANCEL_TRADE',
          offerId: activeOnlineTrade.offerId,
        });
      }
      set({
        tradeModalOpen: false,
        pendingHumanOffer: null,
        botResponses: {},
      });
    } else {
      set({ tradeModalOpen: true });
    }
  },

  setWondersDrawerOpen(open: boolean): void {
    set((state) => ({
      wondersDrawerOpen: open,
      chronicleDrawerOpen: open ? false : state.chronicleDrawerOpen,
    }));
  },

  setChronicleDrawerOpen(open: boolean): void {
    set((state) => ({
      chronicleDrawerOpen: open,
      wondersDrawerOpen: open ? false : state.wondersDrawerOpen,
    }));
  },

  proposeHumanTrade(give: ResourceBundle, want: ResourceBundle): void {
    const { gameState, gameMode, localPlayerId } = get();
    if (!gameState || gameState.phase !== 'MAIN' || gameState.pairedTurnStage === 'SECOND') return;

    if (gameMode === 'online') {
      if (gameState.currentPlayerIndex !== localPlayerId) return;
      getOrCreateMpClient().send({
        type: 'PROPOSE_TRADE',
        give: { ...give },
        want: { ...want },
      });
      return;
    }

    const activePlayer = gameState.players[gameState.currentPlayerIndex];
    if (!activePlayer || !activePlayer.isHuman) return;

    const responses: Record<number, TradeResponse> = {};
    const humanAffordable = canAfford(activePlayer.resources, give);

    for (const p of gameState.players) {
      if (p.isHuman) continue;
      if (!humanAffordable) {
        responses[p.id] = { kind: 'REJECT' };
        continue;
      }
      const view = buildPublicView(gameState, p.id);
      const rng = makeStepRng(gameState, p.id);
      responses[p.id] = evaluateTradeOffer(
        view,
        activePlayer.id,
        give,
        want,
        p.difficulty,
        rng,
      );
    }

    set({
      pendingHumanOffer: {
        give: { ...give },
        want: { ...want },
      },
      botResponses: responses,
    });
  },

  acceptBotResponse(botId: number): void {
    if (get().gameMode === 'online') {
      get().executeOnlineTradeOffer(botId);
      return;
    }
    const { gameState, pendingHumanOffer, botResponses } = get();
    if (!gameState || gameState.phase !== 'MAIN' || gameState.pairedTurnStage === 'SECOND') return;
    const activePlayer = gameState.players[gameState.currentPlayerIndex];
    if (!activePlayer || !activePlayer.isHuman) return;

    const response = botResponses[botId];
    if (!response || response.kind === 'REJECT') return;

    let give: ResourceBundle;
    let want: ResourceBundle;
    if (response.kind === 'ACCEPT') {
      if (!pendingHumanOffer) return;
      give = pendingHumanOffer.give;
      want = pendingHumanOffer.want;
    } else {
      give = response.give;
      want = response.want;
    }

    const { state: nextState, events } = applyAction(gameState, {
      type: 'EXECUTE_TRADE',
      partnerId: botId,
      give,
      want,
    });

    commitGameTransition(nextState, events, {
      tradeModalOpen: false,
      pendingHumanOffer: null,
      botResponses: {},
    });
  },

  respondToIncomingTrade(accept: boolean): void {
    const { gameMode, activeOnlineTrade, localPlayerId } = get();
    if (gameMode === 'online') {
      if (!activeOnlineTrade || activeOnlineTrade.proposerId === localPlayerId) {
        return;
      }
      getOrCreateMpClient().send({
        type: 'RESPOND_TRADE',
        offerId: activeOnlineTrade.offerId,
        accept,
      });
      return;
    }

    const { gameState, incomingBotTrade } = get();
    if (!incomingBotTrade) return;

    const { botId, give, want } = incomingBotTrade;
    set({ incomingBotTrade: null });

    if (
      !gameState ||
      gameState.phase !== 'MAIN' ||
      gameState.players[gameState.currentPlayerIndex]?.id !== botId
    ) {
      syncBotTimer();
      return;
    }

    syncTurnContext(gameState);

    if (accept) {
      const human = gameState.players.find((p) => p.isHuman);
      if (human && canAfford(human.resources, want)) {
        const { state: nextState, events } = applyAction(gameState, {
          type: 'EXECUTE_TRADE',
          partnerId: human.id,
          give,
          want,
        });
        turnTradeContext.tradesExecuted += 1;
        recordAcquiredResources(want);
        commitGameTransition(nextState, events);
        return;
      }
    }

    const offerKey = makeOfferKey(botId, give, want);
    attemptedOfferKeys.add(offerKey);

    const rng = makeStepRng(gameState, botId);
    const partnerId = findFirstAcceptingBotClockwise(gameState, botId, give, want, rng);
    if (partnerId !== null) {
      const { state: nextState, events } = applyAction(gameState, {
        type: 'EXECUTE_TRADE',
        partnerId,
        give,
        want,
      });
      turnTradeContext.tradesExecuted += 1;
      recordAcquiredResources(want);
      commitGameTransition(nextState, events);
      return;
    }

    syncBotTimer();
  },

  respondToIncomingBotTrade(accept: boolean): void {
    get().respondToIncomingTrade(accept);
  },

  setLocale(locale: Locale): void {
    persistLocale(locale);
    set({ locale });
  },

  setCameraPreset(preset: CameraPreset): void {
    set((state) => ({
      cameraPreset: preset,
      cameraResetTick: state.cameraResetTick + 1,
    }));
  },

  setBotSpeed(speed: BotSpeed): void {
    set({ botSpeed: speed });
    syncBotTimer();
  },

  setUiScale(scale: UiScale): void {
    persistUiScale(scale);
    set({ uiScale: scale });
  },

  setBoardAnimations(enabled: boolean): void {
    persistBoardAnimations(enabled);
    set({ boardAnimations: enabled });
  },

  setActionButtonLabels(mode: ActionButtonLabels): void {
    persistActionButtonLabels(mode);
    set({ actionButtonLabels: mode });
  },

  setMenuPreviewMode(mode: BoardMode): void {
    const { menuPreviewSeafarers, menuPreviewSeed, menuPreviewPlayerCount } = get();
    const isExp = isExpansion56BoardMode(mode);
    const nextCount: 3 | 4 | 5 | 6 = isExp
      ? menuPreviewPlayerCount <= 4
        ? 6
        : menuPreviewPlayerCount
      : menuPreviewPlayerCount >= 5
        ? 4
        : menuPreviewPlayerCount;
    set({
      menuPreviewMode: mode,
      menuPreviewPlayerCount: nextCount,
      menuPreviewBoard: isSeafarersBoardMode(mode)
        ? generateSeafarersBoard(
            menuPreviewSeafarers,
            getSeafarersPreviewPlayerCount(nextCount),
            menuPreviewSeed,
          )
        : MENU_PREVIEW_BOARDS[mode],
    });
  },

  setMenuPreviewPlayerCount(count: 3 | 4 | 5 | 6): void {
    const { menuPreviewMode, menuPreviewSeafarers, menuPreviewSeed } = get();
    const edition: 'base' | 'seafarers' = isSeafarersBoardMode(menuPreviewMode)
      ? 'seafarers'
      : 'base';
    const nextMode = resolveBoardMode(edition, count);
    set({
      menuPreviewMode: nextMode,
      menuPreviewPlayerCount: count,
      menuPreviewBoard: isSeafarersBoardMode(nextMode)
        ? generateSeafarersBoard(
            menuPreviewSeafarers,
            getSeafarersPreviewPlayerCount(count),
            menuPreviewSeed,
          )
        : MENU_PREVIEW_BOARDS[nextMode],
    });
  },

  setMenuPreviewSeafarers(patch: Partial<SeafarersConfig>): void {
    const { menuPreviewSeafarers: prev, menuPreviewPlayerCount, menuPreviewSeed: seed } = get();
    const merged: SeafarersConfig = { ...prev, ...patch };
    const nextConfig: SeafarersConfig =
      merged.scenarioId === 'pirate_islands'
        ? { ...merged, mapVariant: 'official' }
        : merged;
    const nextMode = resolveBoardMode('seafarers', menuPreviewPlayerCount);
    set({
      menuPreviewMode: nextMode,
      menuPreviewPlayerCount,
      menuPreviewSeafarers: nextConfig,
      menuPreviewBoard: generateSeafarersBoard(
        nextConfig,
        getSeafarersPreviewPlayerCount(menuPreviewPlayerCount),
        seed,
      ),
    });
  },

  rerollMenuPreviewSeed(): void {
    const nextSeed = (get().menuPreviewSeed * 1664525 + 1013904223) >>> 0;
    const { menuPreviewMode, menuPreviewPlayerCount, menuPreviewSeafarers } = get();
    set({
      menuPreviewSeed: nextSeed,
      menuPreviewBoard: isSeafarersBoardMode(menuPreviewMode)
        ? generateSeafarersBoard(
            menuPreviewSeafarers,
            getSeafarersPreviewPlayerCount(menuPreviewPlayerCount),
            nextSeed,
          )
        : get().menuPreviewBoard,
    });
  },

  selectMoveShipSource(edgeId: number | null): void {
    if (edgeId === null) {
      set({ selectedMoveShipEdgeId: null, interactionMode: 'idle' });
      return;
    }
    set({ selectedMoveShipEdgeId: edgeId, interactionMode: 'move_ship_target' });
  },

  setSetupEdgeChoice(choice: 'road' | 'ship'): void {
    set({ setupEdgeChoice: choice });
  },

  toggleMute(): void {
    const nextMuted = !activeSoundEngine.isMuted();
    activeSoundEngine.setMuted(nextMuted);
    set({ muted: activeSoundEngine.isMuted() });
  },

  setSfxVolume(volume: number): void {
    activeSoundEngine.setSfxVolume(volume);
    set({ sfxVolume: activeSoundEngine.getSfxVolume() });
  },

  setMusicVolume(volume: number): void {
    activeSoundEngine.setMusicVolume(volume);
    set({ musicVolume: activeSoundEngine.getMusicVolume() });
  },

  stepBotOnce(): void {
    const { gameState, incomingBotTrade } = get();
    if (!gameState || gameState.phase === 'GAME_OVER' || incomingBotTrade !== null) {
      return;
    }

    syncTurnContext(gameState);

    // Handle bot DISCARD steps (any bot currently pending discard)
    if (gameState.phase === 'DISCARD') {
      const botId = gameState.pendingDiscardPlayerIds.find(
        (id) => !gameState.players[id]?.isHuman,
      );
      if (botId === undefined) {
        return;
      }
      const bot = gameState.players[botId];
      const view = buildPublicView(gameState, botId);
      const rng = makeStepRng(gameState, botId);
      const action = chooseBotAction(view, bot.difficulty, rng, turnTradeContext);
      const { state: nextState, events } = applyAction(gameState, action);
      commitGameTransition(nextState, events);
      return;
    }

    // Handle bot GOLD_PICK steps (any bot currently pending gold river choices)
    if (gameState.phase === 'GOLD_PICK') {
      const pending = gameState.pendingGoldPicks ?? {};
      const entry = Object.entries(pending).find(
        ([id, count]) => count > 0 && !gameState.players[Number(id)]?.isHuman,
      );
      if (!entry) {
        return;
      }
      const botId = Number(entry[0]);
      const bot = gameState.players[botId];
      const view = buildPublicView(gameState, botId);
      const rng = makeStepRng(gameState, botId);
      const action = chooseBotAction(view, bot.difficulty, rng, turnTradeContext);
      const { state: nextState, events } = applyAction(gameState, action);
      commitGameTransition(nextState, events);
      return;
    }

    const activePlayer = gameState.players[gameState.currentPlayerIndex];
    if (!activePlayer || activePlayer.isHuman) {
      return;
    }

    const view = buildPublicView(gameState, activePlayer.id);
    const rng = makeStepRng(gameState, activePlayer.id);

    // Bot domestic trade orchestration during MAIN phase (not allowed on adapted second turn)
    if (
      gameState.phase === 'MAIN' &&
      gameState.pairedTurnStage !== 'SECOND' &&
      turnTradeContext.tradesExecuted < 3
    ) {
      const offer = proposeBotTrade(
        view,
        activePlayer.difficulty,
        rng,
        turnTradeContext,
      );
      if (offer !== null) {
        const offerKey = makeOfferKey(activePlayer.id, offer.give, offer.want);
        if (!attemptedOfferKeys.has(offerKey)) {
          const human = gameState.players.find((p) => p.isHuman);
          const humanCanFulfill =
            human !== undefined && canAfford(human.resources, offer.want);

          if (humanCanFulfill && !turnTradeContext.humanPrompted) {
            turnTradeContext.humanPrompted = true;
            clearBotTimer();
            set({
              incomingBotTrade: {
                botId: activePlayer.id,
                give: { ...offer.give },
                want: { ...offer.want },
              },
            });
            return;
          }

          const partnerId = findFirstAcceptingBotClockwise(
            gameState,
            activePlayer.id,
            offer.give,
            offer.want,
            rng,
          );
          if (partnerId !== null) {
            const { state: nextState, events } = applyAction(gameState, {
              type: 'EXECUTE_TRADE',
              partnerId,
              give: offer.give,
              want: offer.want,
            });
            turnTradeContext.tradesExecuted += 1;
            recordAcquiredResources(offer.want);
            commitGameTransition(nextState, events);
            return;
          }

          attemptedOfferKeys.add(offerKey);
        }
      }
    }

    // Standard bot action
    const action = chooseBotAction(view, activePlayer.difficulty, rng, turnTradeContext);
    const { state: nextState, events } = applyAction(gameState, action);
    commitGameTransition(nextState, events);
  },

  setNickname(name: string): void {
    const clamped = name.slice(0, 20);
    saveNickname(clamped);
    set({ nickname: clamped });
  },

  clearMpError(): void {
    set({ mpError: null });
  },

  async createOnlineRoom(nicknameOverride?: string): Promise<void> {
    const nick = sanitizeNickname(
      nicknameOverride ?? get().nickname,
      get().locale === 'ua' ? 'Гравець' : 'Player',
    );
    saveNickname(nick);
    clearTransientTimers();
    resetTurnContext();
    set({ nickname: nick, mpError: null, mpStatus: 'connecting' });

    const client = getOrCreateMpClient();
    try {
      const roomCode = await client.createRoom();
      set({ gameMode: 'online' });
      client.connect({ roomCode, nickname: nick });
    } catch {
      set({
        mpStatus: 'disconnected',
        mpError: 'mp.err.CONNECTION_FAILED',
      });
    }
  },

  joinOnlineRoom(roomCodeRaw: string, nicknameOverride?: string): void {
    const code = normalizeRoomCode(roomCodeRaw);
    if (!isValidRoomCode(code)) {
      set({ mpError: 'mp.err.ROOM_NOT_FOUND' });
      return;
    }
    const nick = sanitizeNickname(
      nicknameOverride ?? get().nickname,
      get().locale === 'ua' ? 'Гравець' : 'Player',
    );
    saveNickname(nick);
    clearTransientTimers();
    resetTurnContext();

    const saved = get().savedMpSession ?? loadMpSession();
    const token = saved && saved.roomCode === code ? saved.playerToken : undefined;
    set({ nickname: nick, mpError: null, gameMode: 'online', mpStatus: 'connecting' });
    getOrCreateMpClient().connect({ roomCode: code, nickname: nick, playerToken: token });
  },

  rejoinSavedOnlineRoom(): void {
    const saved = get().savedMpSession ?? loadMpSession();
    if (!saved) return;
    clearTransientTimers();
    resetTurnContext();
    set({
      nickname: saved.nickname,
      mpError: null,
      gameMode: 'online',
      mpStatus: 'connecting',
    });
    getOrCreateMpClient().connect({
      roomCode: saved.roomCode,
      nickname: saved.nickname,
      playerToken: saved.playerToken,
    });
  },

  clearSavedOnlineSession(): void {
    clearMpSession();
    set({ savedMpSession: null });
  },

  updateLobbySettings(patch: Partial<LobbySettings>): void {
    getOrCreateMpClient().send({ type: 'UPDATE_LOBBY', ...patch });
  },

  selectLobbyColor(color: PlayerColor): void {
    getOrCreateMpClient().send({ type: 'SELECT_COLOR', color });
  },

  toggleLobbySeatBot(seatIndex: number, mode: 'bot' | 'empty'): void {
    getOrCreateMpClient().send({ type: 'TOGGLE_SEAT_BOT', seatIndex, mode });
  },

  kickLobbyPlayer(seatIndex: number): void {
    getOrCreateMpClient().send({ type: 'KICK_PLAYER', seatIndex });
  },

  startOnlineMatch(): void {
    getOrCreateMpClient().send({ type: 'START_GAME' });
  },

  executeOnlineTradeOffer(partnerId: number): void {
    const trade = get().activeOnlineTrade;
    if (!trade) return;
    getOrCreateMpClient().send({
      type: 'EXECUTE_TRADE_OFFER',
      offerId: trade.offerId,
      partnerId,
    });
  },

  cancelOnlineTrade(): void {
    const trade = get().activeOnlineTrade;
    if (!trade) return;
    getOrCreateMpClient().send({
      type: 'CANCEL_TRADE',
      offerId: trade.offerId,
    });
  },

  setSeatBotTakeover(seatIndex: number, enabled: boolean): void {
    getOrCreateMpClient().send({
      type: 'SET_BOT_TAKEOVER',
      seatIndex,
      enabled,
    });
  },

  returnOnlineToLobby(): void {
    getOrCreateMpClient().send({ type: 'RETURN_TO_LOBBY' });
  },

  leaveOnlineRoom(): void {
    const roomStatus = get().mpRoom?.status;
    const keepSessionForRejoin =
      roomStatus === 'playing' || roomStatus === 'finished';
    const retainedSession = keepSessionForRejoin
      ? (get().savedMpSession ?? loadMpSession())
      : null;
    clearTransientTimers();
    resetTurnContext();
    activeMpClient?.disconnect(true);
    if (!keepSessionForRejoin) {
      clearMpSession();
    }
    set({
      screen: 'menu',
      gameMode: 'offline',
      localPlayerId: 0,
      mpRoom: null,
      mpStatus: 'disconnected',
      mpError: null,
      activeOnlineTrade: null,
      savedMpSession: retainedSession,
      gameState: null,
      interactionMode: 'idle',
      diceAnimation: null,
      endTurnCooldown: false,
      floatingGains: [],
      fogReveals: [],
      wonderBuildAnimations: [],
      goldPickModalDelayed: false,
      eventFeed: [],
      tradeModalOpen: false,
      wondersDrawerOpen: false,
      chronicleDrawerOpen: true,
      pendingHumanOffer: null,
      botResponses: {},
      incomingBotTrade: null,
      lastPlacedEntity: null,
      stealNotice: null,
      monopolyNotice: null,
      pirateRaidNotice: null,
      turnOrderIntroOpen: false,
    });
  },

  applyServerMessage(msg: ServerMessage): void {
    switch (msg.type) {
      case 'WELCOME': {
        const nick =
          get().nickname ||
          (get().locale === 'ua' ? `Гравець ${msg.seatIndex + 1}` : `Player ${msg.seatIndex + 1}`);
        const session: StoredMpSession = {
          roomCode: msg.roomCode,
          playerToken: msg.playerToken,
          seatIndex: msg.seatIndex,
          nickname: nick,
          savedAt: Date.now(),
        };
        saveMpSession(session);
        set((prev) => ({
          gameMode: 'online',
          localPlayerId: msg.seatIndex,
          screen: prev.screen === 'playing' ? 'playing' : 'lobby',
          mpError: null,
          savedMpSession: session,
        }));
        break;
      }

      case 'ROOM_STATE': {
        const prev = get();
        const viewerId = prev.localPlayerId;
        const nextScreen: ScreenMode =
          msg.room.status === 'lobby' ? 'lobby' : 'playing';

        if (!msg.gameState) {
          clearTransientTimers();
          const lobbyMode = msg.room.settings.boardMode ?? 'base';
          const baseLobbySf = msg.room.settings.seafarers ?? DEFAULT_SEAFARERS_CONFIG;
          const lobbySf: SeafarersConfig =
            baseLobbySf.scenarioId === 'pirate_islands'
              ? { ...baseLobbySf, mapVariant: 'official' }
              : {
                  ...baseLobbySf,
                  mapVariant:
                    msg.room.settings.mapPreset === 'random_balanced' ? 'random' : 'official',
                };
          const lobbyPlayerCount = msg.room.settings.playerCount;
          const previewBoard = isSeafarersBoardMode(lobbyMode)
            ? generateSeafarersBoard(
                lobbySf,
                getSeafarersPreviewPlayerCount(lobbyPlayerCount),
                prev.menuPreviewSeed,
              )
            : MENU_PREVIEW_BOARDS[lobbyMode];
          set({
            gameMode: 'online',
            screen: nextScreen,
            mpRoom: msg.room,
            mpError: null,
            botSpeed: msg.room.settings.botSpeed,
            menuPreviewMode: lobbyMode,
            menuPreviewPlayerCount: lobbyPlayerCount,
            menuPreviewSeafarers: lobbySf,
            menuPreviewBoard: previewBoard,
            gameState: null,
            activeOnlineTrade: null,
            interactionMode: 'idle',
            selectedMoveShipEdgeId: null,
            diceAnimation: null,
            endTurnCooldown: false,
            floatingGains: [],
            fogReveals: [],
            wonderBuildAnimations: [],
            goldPickModalDelayed: false,
            eventFeed: [],
            tradeModalOpen: false,
            wondersDrawerOpen: false,
            chronicleDrawerOpen: true,
            stealNotice: null,
            monopolyNotice: null,
            pirateRaidNotice: null,
            turnOrderIntroOpen: false,
          });
          break;
        }

        const effects = applyTransitionEffects(prev, msg.gameState, msg.events, viewerId);
        const enteringPlaying = prev.screen !== 'playing' && nextScreen === 'playing';
        const showIntro =
          enteringPlaying &&
          (msg.gameState.turnOrderRolls?.length ?? 0) > 0 &&
          msg.gameState.phase === 'SETUP_SETTLEMENT' &&
          msg.gameState.setupStepIndex === 0;

        const tradeExecuted = msg.events.some((ev) => ev.type === 'TRADE_EXECUTED');
        const closeTradeModal =
          tradeExecuted ||
          msg.gameState.phase !== 'MAIN' ||
          msg.gameState.currentPlayerIndex !== viewerId;

        set({
          gameMode: 'online',
          screen: nextScreen,
          mpRoom: msg.room,
          mpError: null,
          botSpeed: msg.room.settings.botSpeed,
          gameState: msg.gameState,
          activeOnlineTrade: msg.activeTrade,
          ...effects,
          tradeModalOpen: closeTradeModal ? false : prev.tradeModalOpen,
          turnOrderIntroOpen: showIntro ? true : prev.turnOrderIntroOpen,
        });
        break;
      }

      case 'ACTION_REJECTED': {
        set({ mpError: msg.reason });
        break;
      }

      case 'ERROR': {
        const key = `mp.err.${msg.code}`;
        const fatalReset =
          msg.code === 'ROOM_NOT_FOUND' ||
          msg.code === 'ROOM_FULL' ||
          msg.code === 'MATCH_ALREADY_STARTED' ||
          msg.code === 'KICKED';
        if (fatalReset) {
          clearTransientTimers();
          clearMpSession();
          set({
            screen: 'menu',
            gameMode: 'offline',
            localPlayerId: 0,
            mpRoom: null,
            mpStatus: 'disconnected',
            activeOnlineTrade: null,
            savedMpSession: null,
            gameState: null,
            wonderBuildAnimations: [],
            mpError: key,
            monopolyNotice: null,
            pirateRaidNotice: null,
            tradeModalOpen: false,
            wondersDrawerOpen: false,
            chronicleDrawerOpen: true,
            turnOrderIntroOpen: false,
          });
        } else {
          set({
            mpError: msg.code === 'RATE_LIMITED' ? key : msg.message,
          });
        }
        break;
      }

      case 'PONG':
        break;
    }
  },
}));

export function resetGameStore(deps: GameStoreDeps = {}): void {
  clearTransientTimers();
  resetTurnContext();
  activeMpClient?.disconnect(false);
  activeMpClient = deps.mpClient ?? null;
  clientActionSeq = 0;
  rollCounter = 0;
  gainCounter = 0;
  fogRevealCounter = 0;
  wonderBuildCounter = 0;
  placedEntityCounter = 0;
  stealNoticeCounter = 0;
  monopolyNoticeCounter = 0;
  pirateRaidNoticeCounter = 0;

  activeSaveStore = deps.saveStore ?? saveStore;
  activeSoundEngine = deps.soundEngine ?? soundEngine;

  useGameStore.setState(createInitialStoreState());
}
