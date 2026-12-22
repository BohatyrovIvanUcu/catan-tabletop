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
import {
  RESOURCE_TYPES,
  type BoardState,
  type GameAction,
  type GameConfig,
  type GameEvent,
  type GameState,
  type ResourceBundle,
  type ResourceType,
  type TradeResponse,
} from '../engine/types.ts';
import { DEFAULT_LOCALE, type Locale } from '../i18n/index.ts';
import { saveStore, type SaveStore } from '../persistence/saveStore.ts';

export type ScreenMode = 'menu' | 'playing';
export type CameraPreset = 'table45' | 'top';
export type BotSpeed = 1 | 2;
export type UiScale = 'standard' | 'large';
export type InteractionMode =
  | 'idle'
  | 'build_road'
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
  kind: 'settlement' | 'city' | 'road';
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

export interface GameStoreState {
  screen: ScreenMode;
  locale: Locale;
  cameraPreset: CameraPreset;
  botSpeed: BotSpeed;
  uiScale: UiScale;
  muted: boolean;
  sfxVolume: number;
  musicVolume: number;
  hasSavedMatch: boolean;
  gameState: GameState | null;
  menuPreviewBoard: BoardState;
  interactionMode: InteractionMode;
  diceAnimation: DiceAnimationState | null;
  floatingGains: FloatingGain[];
  eventFeed: GameEvent[];
  tradeModalOpen: boolean;
  pendingHumanOffer: PendingHumanOffer | null;
  botResponses: Record<number, TradeResponse>;
  incomingBotTrade: IncomingBotTrade | null;
  lastPlacedEntity: LastPlacedEntity | null;
  stealNotice: StealNotice | null;
  turnOrderIntroOpen: boolean;
}

export interface GameStoreActions {
  initApp: () => Promise<void>;
  startNewGame: (config: GameConfig) => void;
  continueSavedGame: () => Promise<void>;
  returnToMenu: () => void;
  dispatchHumanAction: (action: GameAction) => void;
  setInteractionMode: (mode: InteractionMode) => void;
  setTradeModalOpen: (open: boolean) => void;
  proposeHumanTrade: (give: ResourceBundle, want: ResourceBundle) => void;
  acceptBotResponse: (botId: number) => void;
  respondToIncomingBotTrade: (accept: boolean) => void;
  setLocale: (locale: Locale) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setBotSpeed: (speed: BotSpeed) => void;
  setUiScale: (scale: UiScale) => void;
  toggleMute: () => void;
  setSfxVolume: (volume: number) => void;
  setMusicVolume: (volume: number) => void;
  stepBotOnce: () => void;
  dismissTurnOrderIntro: () => void;
}

export type GameStore = GameStoreState & GameStoreActions;

export interface GameStoreDeps {
  saveStore?: SaveStore;
  soundEngine?: SoundEngine;
}

const LOCALE_STORAGE_KEY = 'catan.locale.v1';
const UI_SCALE_STORAGE_KEY = 'catan.uiScale.v1';
const EVENT_FEED_LIMIT = 30;
const BOT_DELAY_1X_MS = 2600;
const BOT_DELAY_2X_MS = 1300;
const DICE_SETTLE_1X_MS = 540;
const DICE_SETTLE_2X_MS = 300;
const FLOATING_GAIN_TTL_MS = 1600;
const STEAL_NOTICE_TTL_MS = 3000;

let activeSaveStore: SaveStore = saveStore;
let activeSoundEngine: SoundEngine = soundEngine;

let botTimerId: ReturnType<typeof setTimeout> | null = null;
let diceTimerId: ReturnType<typeof setTimeout> | null = null;
let stealNoticeTimerId: ReturnType<typeof setTimeout> | null = null;
const floatingGainTimers = new Map<number, ReturnType<typeof setTimeout>>();

let rollCounter = 0;
let gainCounter = 0;
let placedEntityCounter = 0;
let stealNoticeCounter = 0;

let turnTradeContext: BotTurnTradeContext = createBotTurnTradeContext();
let lastTurnKey: string | null = null;
const attemptedOfferKeys = new Set<string>();

const MENU_PREVIEW_BOARD: BoardState = generateBoard('classic', 42);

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
  return 'standard';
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
  for (const timer of floatingGainTimers.values()) {
    clearTimeout(timer);
  }
  floatingGainTimers.clear();
}

function resetTurnContext(): void {
  turnTradeContext = createBotTurnTradeContext();
  lastTurnKey = null;
  attemptedOfferKeys.clear();
}

function syncTurnContext(state: GameState): void {
  const key = `${state.turnNumber}:${state.currentPlayerIndex}`;
  if (key !== lastTurnKey) {
    turnTradeContext = createBotTurnTradeContext();
    attemptedOfferKeys.clear();
    lastTurnKey = key;
  }
}

function computeInteractionMode(state: GameState | null): InteractionMode {
  if (!state || state.phase === 'GAME_OVER') {
    return 'idle';
  }
  const activePlayer = state.players[state.currentPlayerIndex];
  if (!activePlayer || !activePlayer.isHuman) {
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
    default:
      return 'idle';
  }
}

function getViewerId(state: GameState): number {
  const human = state.players.find((p) => p.isHuman);
  return human ? human.id : 0;
}

function computeEventFeed(state: GameState): GameEvent[] {
  const viewerId = getViewerId(state);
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
        } else {
          activeSoundEngine.play('placeRoad');
        }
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

function commitGameTransition(
  nextState: GameState,
  events: GameEvent[],
  extra: Partial<GameStoreState> = {},
): void {
  const prevStore = useGameStore.getState();
  playEventSounds(events);

  let nextDiceAnimation = prevStore.diceAnimation;
  let nextFloatingGains = prevStore.floatingGains;
  let nextLastPlaced = prevStore.lastPlacedEntity;
  let nextStealNotice = prevStore.stealNotice;

  const addedGainIds: number[] = [];
  const viewerId = getViewerId(nextState);

  for (const ev of events) {
    if (ev.type === 'DICE_ROLLED') {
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
      const id = ev.kind === 'road' ? ev.edgeId! : ev.vertexId!;
      nextLastPlaced = {
        kind: ev.kind,
        id,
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

  const isGameOver = nextState.phase === 'GAME_OVER';
  if (isGameOver) {
    void activeSaveStore.clearSave().catch(() => {});
  } else {
    void activeSaveStore.saveGame(nextState).catch(() => {});
  }

  useGameStore.setState({
    gameState: nextState,
    interactionMode: computeInteractionMode(nextState),
    diceAnimation: nextDiceAnimation,
    floatingGains: nextFloatingGains,
    eventFeed: computeEventFeed(nextState),
    lastPlacedEntity: nextLastPlaced,
    stealNotice: nextStealNotice,
    hasSavedMatch: !isGameOver,
    ...extra,
  });

  syncTurnContext(nextState);
  syncBotTimer();
}

function createInitialStoreState(): GameStoreState {
  return {
    screen: 'menu',
    locale: readPersistedLocale(),
    cameraPreset: 'table45',
    botSpeed: 1,
    uiScale: readPersistedUiScale(),
    muted: activeSoundEngine.isMuted(),
    sfxVolume: activeSoundEngine.getSfxVolume(),
    musicVolume: activeSoundEngine.getMusicVolume(),
    hasSavedMatch: false,
    gameState: null,
    menuPreviewBoard: MENU_PREVIEW_BOARD,
    interactionMode: 'idle',
    diceAnimation: null,
    floatingGains: [],
    eventFeed: [],
    tradeModalOpen: false,
    pendingHumanOffer: null,
    botResponses: {},
    incomingBotTrade: null,
    lastPlacedEntity: null,
    stealNotice: null,
    turnOrderIntroOpen: false,
  };
}

export const useGameStore = create<GameStore>((set, get) => ({
  ...createInitialStoreState(),

  async initApp(): Promise<void> {
    const locale = readPersistedLocale();
    const uiScale = readPersistedUiScale();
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
      muted,
      sfxVolume,
      musicVolume,
      hasSavedMatch: hasSave,
    });
  },

  startNewGame(config: GameConfig): void {
    clearTransientTimers();
    resetTurnContext();

    const initialState = createInitialState(config);
    syncTurnContext(initialState);

    void activeSaveStore.saveGame(initialState).catch(() => {});

    set({
      screen: 'playing',
      gameState: initialState,
      interactionMode: computeInteractionMode(initialState),
      diceAnimation: null,
      floatingGains: [],
      eventFeed: computeEventFeed(initialState),
      tradeModalOpen: false,
      pendingHumanOffer: null,
      botResponses: {},
      incomingBotTrade: null,
      lastPlacedEntity: null,
      stealNotice: null,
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
    syncTurnContext(loaded);

    set({
      screen: 'playing',
      gameState: loaded,
      interactionMode: computeInteractionMode(loaded),
      diceAnimation: null,
      floatingGains: [],
      eventFeed: computeEventFeed(loaded),
      tradeModalOpen: false,
      pendingHumanOffer: null,
      botResponses: {},
      incomingBotTrade: null,
      lastPlacedEntity: null,
      stealNotice: null,
      hasSavedMatch: true,
      turnOrderIntroOpen: false,
    });

    syncBotTimer();
  },

  returnToMenu(): void {
    clearTransientTimers();
    resetTurnContext();
    set({
      screen: 'menu',
      gameState: null,
      interactionMode: 'idle',
      diceAnimation: null,
      floatingGains: [],
      tradeModalOpen: false,
      pendingHumanOffer: null,
      botResponses: {},
      incomingBotTrade: null,
      stealNotice: null,
      turnOrderIntroOpen: false,
    });
  },

  dispatchHumanAction(action: GameAction): void {
    const { gameState } = get();
    if (!gameState || gameState.phase === 'GAME_OVER') {
      return;
    }

    if (action.type === 'DISCARD_RESOURCES') {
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
      set({
        tradeModalOpen: false,
        pendingHumanOffer: null,
        botResponses: {},
      });
    } else {
      set({ tradeModalOpen: true });
    }
  },

  proposeHumanTrade(give: ResourceBundle, want: ResourceBundle): void {
    const { gameState } = get();
    if (!gameState || gameState.phase !== 'MAIN') return;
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
    const { gameState, pendingHumanOffer, botResponses } = get();
    if (!gameState || gameState.phase !== 'MAIN') return;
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

  respondToIncomingBotTrade(accept: boolean): void {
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

  setLocale(locale: Locale): void {
    persistLocale(locale);
    set({ locale });
  },

  setCameraPreset(preset: CameraPreset): void {
    set({ cameraPreset: preset });
  },

  setBotSpeed(speed: BotSpeed): void {
    set({ botSpeed: speed });
    syncBotTimer();
  },

  setUiScale(scale: UiScale): void {
    persistUiScale(scale);
    set({ uiScale: scale });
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

    const activePlayer = gameState.players[gameState.currentPlayerIndex];
    if (!activePlayer || activePlayer.isHuman) {
      return;
    }

    const view = buildPublicView(gameState, activePlayer.id);
    const rng = makeStepRng(gameState, activePlayer.id);

    // Bot domestic trade orchestration during MAIN phase
    if (gameState.phase === 'MAIN' && turnTradeContext.tradesExecuted < 3) {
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
}));

export function resetGameStore(deps: GameStoreDeps = {}): void {
  clearTransientTimers();
  resetTurnContext();
  rollCounter = 0;
  gainCounter = 0;
  placedEntityCounter = 0;
  stealNoticeCounter = 0;

  activeSaveStore = deps.saveStore ?? saveStore;
  activeSoundEngine = deps.soundEngine ?? soundEngine;

  useGameStore.setState(createInitialStoreState());
}
