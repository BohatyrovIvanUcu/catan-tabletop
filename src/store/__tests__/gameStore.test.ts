import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SoundEngine, SoundId } from '../../audio/soundEngine.ts';
import {
  applyAction,
  createInitialState,
  getLegalActions,
} from '../../engine/rules.ts';
import type { GameConfig, GameState, ResourceBundle } from '../../engine/types.ts';
import { sanitizeGameStateForViewer } from '../../engine/sanitize.ts';
import type { ClientMessage, PublicRoomSnapshot } from '../../multiplayer/protocol.ts';
import type { MultiplayerClient } from '../../multiplayer/client.ts';
import { createSaveStore, type StorageAdapter } from '../../persistence/saveStore.ts';
import {
  resetGameStore,
  selectLocalPlayer,
  useGameStore,
} from '../gameStore.ts';

function createMemoryStorageAdapter(): StorageAdapter {
  let stored: string | null = null;
  return {
    async readText() {
      return stored;
    },
    async writeText(data: string) {
      stored = data;
    },
    async remove() {
      stored = null;
    },
  };
}

function createSpySoundEngine(initialMuted = false): SoundEngine & { played: SoundId[] } {
  let muted = initialMuted;
  let sfxVolume = 0.8;
  let musicVolume = 0.35;
  const played: SoundId[] = [];
  return {
    played,
    play(id: SoundId) {
      if (!muted && sfxVolume > 0) {
        played.push(id);
      }
    },
    setMuted(nextMuted: boolean) {
      muted = Boolean(nextMuted);
    },
    isMuted() {
      return muted;
    },
    setSfxVolume(volume: number) {
      sfxVolume = Math.min(1, Math.max(0, volume));
    },
    getSfxVolume() {
      return sfxVolume;
    },
    setMusicVolume(volume: number) {
      musicVolume = Math.min(1, Math.max(0, volume));
    },
    getMusicVolume() {
      return musicVolume;
    },
    startMusic() {},
    stopMusic() {},
  };
}

function makeConfig(overrides: Partial<GameConfig> = {}): GameConfig {
  return {
    mapPreset: 'classic',
    seed: 101,
    players: [
      { name: 'Human', color: 'red', isHuman: true, difficulty: 'medium' },
      { name: 'Bot 1', color: 'blue', isHuman: false, difficulty: 'medium' },
      { name: 'Bot 2', color: 'orange', isHuman: false, difficulty: 'medium' },
      { name: 'Bot 3', color: 'white', isHuman: false, difficulty: 'medium' },
    ],
    ...overrides,
  };
}

function emptyBundle(): ResourceBundle {
  return { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
}

function advanceThroughSetup(config: GameConfig): GameState {
  let state = createInitialState(config);
  while (state.phase === 'SETUP_SETTLEMENT' || state.phase === 'SETUP_ROAD') {
    const legal = getLegalActions(state);
    const chosen = legal[0];
    state = applyAction(state, chosen).state;
  }
  return state;
}

describe('useGameStore', () => {
  let memorySave = createSaveStore(createMemoryStorageAdapter());
  let spySound = createSpySoundEngine();

  beforeEach(() => {
    vi.useFakeTimers();
    memorySave = createSaveStore(createMemoryStorageAdapter());
    spySound = createSpySoundEngine();
    resetGameStore({ saveStore: memorySave, soundEngine: spySound });
  });

  afterEach(() => {
    resetGameStore();
    vi.useRealTimers();
  });

  it('initializes with a classic seed-42 menuPreviewBoard and default settings', () => {
    const state = useGameStore.getState();
    expect(state.screen).toBe('menu');
    expect(state.locale).toBe('ua');
    expect(state.cameraPreset).toBe('table45');
    expect(state.botSpeed).toBe(1);
    expect(state.uiScale).toBe('large');
    expect(state.gameState).toBeNull();
    expect(state.interactionMode).toBe('idle');
    expect(state.menuPreviewBoard.hexes).toHaveLength(19);
    expect(state.menuPreviewBoard.vertices).toHaveLength(54);
    expect(state.menuPreviewBoard.edges).toHaveLength(72);
  });

  it('auto-saves on startNewGame, detects save in initApp, restores via continueSavedGame, and clears on GAME_OVER', async () => {
    const config = makeConfig();
    useGameStore.getState().startNewGame(config);

    // Let fire-and-forget save resolve
    await Promise.resolve();
    await Promise.resolve();

    const started = useGameStore.getState();
    expect(started.screen).toBe('playing');
    expect(started.hasSavedMatch).toBe(true);
    expect(started.interactionMode).toBe('build_settlement');
    expect(started.eventFeed).toHaveLength(1);
    expect(started.eventFeed[0].type).toBe('GAME_STARTED');
    expect(await memorySave.hasSave()).toBe(true);

    const savedSnapshot = started.gameState!;

    // Simulate fresh app boot sharing the same saveStore
    resetGameStore({ saveStore: memorySave, soundEngine: spySound });
    expect(useGameStore.getState().hasSavedMatch).toBe(false);

    await useGameStore.getState().initApp();
    expect(useGameStore.getState().hasSavedMatch).toBe(true);

    await useGameStore.getState().continueSavedGame();
    const restored = useGameStore.getState();
    expect(restored.screen).toBe('playing');
    expect(restored.gameState).toEqual(savedSnapshot);
    expect(restored.interactionMode).toBe('build_settlement');

    // Prepare a state 1 VP away from victory via settlement build for human
    const base = advanceThroughSetup(config);
    // Give human 9 VP (2 setup settlements + 3 cities + 1 settlement = 2 + 6 + 1 = 9)
    // Wait: let's simply grant 7 victory_point dev cards + 2 setup settlements = 9 VP, and build 1 city!
    const nearWin: GameState = {
      ...base,
      phase: 'MAIN',
      currentPlayerIndex: 0,
      turnNumber: 5,
      players: base.players.map((p, idx) =>
        idx === 0
          ? {
              ...p,
              resources: { lumber: 0, brick: 0, wool: 0, grain: 2, ore: 3 },
              devCards: Array.from({ length: 7 }, () => ({
                type: 'victory_point' as const,
                boughtTurn: 1,
              })),
            }
          : p,
      ),
    };

    const humanSettlementVertex = nearWin.board.vertices.find(
      (v) => v.building?.playerId === 0 && v.building.kind === 'settlement',
    )!;

    useGameStore.setState({
      screen: 'playing',
      gameState: nearWin,
      hasSavedMatch: true,
    });

    useGameStore.getState().dispatchHumanAction({
      type: 'BUILD_CITY',
      vertexId: humanSettlementVertex.id,
    });

    await Promise.resolve();
    await Promise.resolve();

    const afterWin = useGameStore.getState();
    expect(afterWin.gameState?.phase).toBe('GAME_OVER');
    expect(afterWin.gameState?.winnerId).toBe(0);
    expect(afterWin.hasSavedMatch).toBe(false);
    expect(await memorySave.hasSave()).toBe(false);
    expect(spySound.played).toContain('placeCity');
    expect(spySound.played).toContain('victoryFanfare');
  });

  it('applies UX trade courtesy filter: prompts human once when human can afford, otherwise resolves directly with other bots', () => {
    const base = advanceThroughSetup(makeConfig({ seed: 202 }));
    // Put Bot 1 in MAIN phase wanting 1 ore (for city) and offering 1 brick (surplus).
    // Give Bot 1 a settlement on a vertex and 2 grain + 2 ore so +1 ore completes a city (+14.5 score!).
    // Give Bot 2 plenty of ore and 0 grain/brick so Bot 2 likes receiving brick/lumber or finds offer attractive.
    // Let's craft a clean scenario:
    // Bot 1 has: 2 grain, 2 ore, 3 brick (wants 1 ore to afford city!).
    // Give Bot 2: 2 ore, 1 lumber, 0 brick, and enough resources/harbor or road/settlement synergy so Bot 2 accepts brick for ore!
    // Give Bot 2 a settlement? Bot 2 already has 2 setup settlements. If Bot 2 has 1 lumber, 1 wool, 1 grain, 2 ore (missing brick for settlement!), then receiving 1 brick completes a settlement (+13.5 score) while giving 1 ore still leaves 1 ore -> huge positive delta!
    const customState: GameState = {
      ...base,
      phase: 'MAIN',
      currentPlayerIndex: 1,
      turnNumber: 4,
      players: base.players.map((p) => {
        if (p.id === 0) {
          // Human HAS 1 ore (and >=2 total cards so bot believes supply is plausible)
          return {
            ...p,
            resources: { lumber: 0, brick: 0, wool: 1, grain: 0, ore: 1 },
          };
        }
        if (p.id === 1) {
          return {
            ...p,
            resources: { lumber: 0, brick: 3, wool: 0, grain: 2, ore: 2 },
          };
        }
        if (p.id === 2) {
          // Surplus ore, needs brick for road/settlement -> huge positive delta on brick-for-ore
          return {
            ...p,
            resources: { lumber: 1, brick: 0, wool: 1, grain: 1, ore: 4 },
          };
        }
        return {
          ...p,
          resources: emptyBundle(),
        };
      }),
    };

    // Case 1: Human has 1 ore -> incomingBotTrade MUST be set and timer paused
    useGameStore.setState({ screen: 'playing', gameState: customState });
    useGameStore.getState().stepBotOnce();

    const afterPrompt = useGameStore.getState();
    expect(afterPrompt.incomingBotTrade).not.toBeNull();
    expect(afterPrompt.incomingBotTrade?.botId).toBe(1);
    expect(afterPrompt.incomingBotTrade?.want.ore).toBe(1);
    expect(afterPrompt.gameState?.players[1].resources.ore).toBe(2); // trade NOT yet executed

    // Case 2: If human could NOT afford `want` (0 ore), incomingBotTrade stays null & Bot 2 accepts immediately
    const noOreHumanState: GameState = {
      ...customState,
      turnNumber: 5, // new turn resets tradeContext
      players: customState.players.map((p) =>
        p.id === 0 ? { ...p, resources: { ...emptyBundle(), lumber: 2 } } : p,
      ),
    };

    useGameStore.setState({
      screen: 'playing',
      gameState: noOreHumanState,
      incomingBotTrade: null,
    });
    useGameStore.getState().stepBotOnce();

    const afterAutoBotTrade = useGameStore.getState();
    expect(afterAutoBotTrade.incomingBotTrade).toBeNull();
    const tradeEv = afterAutoBotTrade.eventFeed.find((e) => e.type === 'TRADE_EXECUTED');
    expect(tradeEv).toBeDefined();
    if (tradeEv?.type === 'TRADE_EXECUTED') {
      expect(tradeEv.proposerId).toBe(1);
      expect(tradeEv.partnerId).toBe(2);
      expect(tradeEv.want.ore).toBe(1);
    }
    expect(spySound.played).toContain('tradeChime');
  });

  it('does not prompt human a second time in the same bot turn once already prompted', () => {
    const base = advanceThroughSetup(makeConfig({ seed: 203 }));
    const state: GameState = {
      ...base,
      phase: 'MAIN',
      currentPlayerIndex: 1,
      turnNumber: 6,
      players: base.players.map((p) => {
        if (p.id === 0) {
          // Human has ore AND wool
          return {
            ...p,
            resources: { lumber: 0, brick: 0, wool: 1, grain: 0, ore: 1 },
          };
        }
        if (p.id === 1) {
          return {
            ...p,
            resources: { lumber: 0, brick: 3, wool: 0, grain: 2, ore: 2 },
          };
        }
        if (p.id === 2) {
          return {
            ...p,
            resources: { lumber: 1, brick: 0, wool: 1, grain: 1, ore: 2 },
          };
        }
        return { ...p, resources: emptyBundle() };
      }),
    };

    useGameStore.setState({ screen: 'playing', gameState: state });
    // First offer prompts human
    useGameStore.getState().stepBotOnce();
    expect(useGameStore.getState().incomingBotTrade).not.toBeNull();

    // Human accepts first trade -> Bot 1 gets 1 ore (now has 2 grain, 3 ore, 2 brick) and builds city or trades again
    useGameStore.getState().respondToIncomingBotTrade(true);
    expect(useGameStore.getState().incomingBotTrade).toBeNull();
    expect(useGameStore.getState().gameState?.players[1].resources.ore).toBe(3);

    // Even if we manually give Bot 1 another tradeable surplus on the SAME turn (turnNumber: 6, player 1),
    // humanPrompted is true so a second stepBotOnce MUST NOT reopen incomingBotTrade!
    const sameTurnAfterFirstTrade = useGameStore.getState().gameState!;
    const secondTradeSetup: GameState = {
      ...sameTurnAfterFirstTrade,
      players: sameTurnAfterFirstTrade.players.map((p) =>
        p.id === 1
          ? { ...p, resources: { lumber: 3, brick: 0, wool: 0, grain: 1, ore: 0 } }
          : p.id === 2
            ? { ...p, resources: { lumber: 0, brick: 1, wool: 1, grain: 1, ore: 1 } }
            : p,
      ),
    };
    useGameStore.setState({ gameState: secondTradeSetup });
    useGameStore.getState().stepBotOnce();
    expect(useGameStore.getState().incomingBotTrade).toBeNull();
  });

  it('when human declines incomingBotTrade, immediately checks remaining bots clockwise and executes first ACCEPT', () => {
    const base = advanceThroughSetup(makeConfig({ seed: 204 }));
    const customState: GameState = {
      ...base,
      phase: 'MAIN',
      currentPlayerIndex: 1,
      turnNumber: 7,
      players: base.players.map((p) => {
        if (p.id === 0) {
          return {
            ...p,
            resources: { lumber: 0, brick: 0, wool: 1, grain: 0, ore: 1 },
          };
        }
        if (p.id === 1) {
          return {
            ...p,
            resources: { lumber: 0, brick: 3, wool: 0, grain: 2, ore: 2 },
          };
        }
        if (p.id === 2) {
          // Bot 2 (next clockwise after 1) accepts brick for ore!
          return {
            ...p,
            resources: { lumber: 1, brick: 0, wool: 1, grain: 1, ore: 4 },
          };
        }
        return { ...p, resources: emptyBundle() };
      }),
    };

    useGameStore.setState({ screen: 'playing', gameState: customState });
    useGameStore.getState().stepBotOnce();
    expect(useGameStore.getState().incomingBotTrade?.botId).toBe(1);

    // Human declines
    useGameStore.getState().respondToIncomingBotTrade(false);

    const afterDecline = useGameStore.getState();
    expect(afterDecline.incomingBotTrade).toBeNull();
    const tradeEv = afterDecline.eventFeed.find((e) => e.type === 'TRADE_EXECUTED');
    expect(tradeEv).toBeDefined();
    if (tradeEv?.type === 'TRADE_EXECUTED') {
      expect(tradeEv.proposerId).toBe(1);
      expect(tradeEv.partnerId).toBe(2);
    }
    expect(spySound.played).toContain('tradeChime');
  });

  it('does not stall or re-propose when both human and all bots decline a trade', () => {
    const base = advanceThroughSetup(makeConfig({ seed: 205 }));
    const customState: GameState = {
      ...base,
      phase: 'MAIN',
      currentPlayerIndex: 1,
      turnNumber: 8,
      players: base.players.map((p) => {
        if (p.id === 0) {
          return {
            ...p,
            resources: { lumber: 0, brick: 0, wool: 1, grain: 0, ore: 1 },
          };
        }
        if (p.id === 1) {
          return {
            ...p,
            resources: { lumber: 0, brick: 3, wool: 0, grain: 2, ore: 2 },
          };
        }
        // Bots 2 and 3 have 0 ore -> cannot accept!
        return { ...p, resources: emptyBundle() };
      }),
    };

    useGameStore.setState({ screen: 'playing', gameState: customState });
    useGameStore.getState().stepBotOnce();
    expect(useGameStore.getState().incomingBotTrade).not.toBeNull();

    // Human declines, and Bots 2 & 3 cannot accept
    useGameStore.getState().respondToIncomingBotTrade(false);
    expect(useGameStore.getState().incomingBotTrade).toBeNull();
    expect(useGameStore.getState().eventFeed.some((e) => e.type === 'TRADE_EXECUTED')).toBe(false);

    // Next stepBotOnce MUST NOT re-prompt or stall; it must progress the bot turn
    let guard = 0;
    while (
      useGameStore.getState().gameState?.currentPlayerIndex === 1 &&
      guard < 15
    ) {
      useGameStore.getState().stepBotOnce();
      expect(useGameStore.getState().incomingBotTrade).toBeNull();
      guard++;
    }
    expect(useGameStore.getState().gameState?.currentPlayerIndex).not.toBe(1);
  });

  it('advances through bot setup and full turns cleanly without stalling via stepBotOnce()', () => {
    // 4-bot game to exercise full setup + 40+ bot steps deterministically
    const botOnlyConfig = makeConfig({
      seed: 303,
      players: [
        { name: 'Bot 0', color: 'red', isHuman: false, difficulty: 'easy' },
        { name: 'Bot 1', color: 'blue', isHuman: false, difficulty: 'medium' },
        { name: 'Bot 2', color: 'orange', isHuman: false, difficulty: 'hard' },
        { name: 'Bot 3', color: 'white', isHuman: false, difficulty: 'medium' },
      ],
    });

    useGameStore.getState().startNewGame(botOnlyConfig);
    expect(useGameStore.getState().gameState?.phase).toBe('SETUP_SETTLEMENT');

    // 4 players * 2 rounds * 2 placements = 16 setup steps
    for (let i = 0; i < 16; i++) {
      useGameStore.getState().stepBotOnce();
    }

    const afterSetup = useGameStore.getState().gameState!;
    expect(afterSetup.turnNumber).toBe(1);
    expect(afterSetup.phase).toBe('PRE_ROLL');

    // Advance 60 more steps and ensure turnNumber progresses cleanly without stalling
    for (let i = 0; i < 60; i++) {
      if (useGameStore.getState().gameState?.phase === 'GAME_OVER') break;
      useGameStore.getState().stepBotOnce();
    }

    const later = useGameStore.getState().gameState!;
    expect(later.turnNumber).toBeGreaterThan(2);
  });

  it('handles bot DISCARD steps via stepBotOnce and timer at 2600ms (1x) / 1300ms (2x)', () => {
    const base = advanceThroughSetup(makeConfig({ seed: 404 }));
    const discardState: GameState = {
      ...base,
      phase: 'DISCARD',
      currentPlayerIndex: 0,
      turnNumber: 3,
      pendingDiscardPlayerIds: [1, 2],
      players: base.players.map((p) =>
        p.id === 1 || p.id === 2
          ? { ...p, resources: { lumber: 2, brick: 2, wool: 2, grain: 2, ore: 2 } }
          : p,
      ),
    };

    useGameStore.setState({ screen: 'playing', gameState: discardState, botSpeed: 2 });
    // Trigger timer sync by toggling speed or setting speed
    useGameStore.getState().setBotSpeed(2);

    // At 2x (1300ms), advancing 1300ms runs Bot 1's discard
    vi.advanceTimersByTime(1300);
    expect(useGameStore.getState().gameState?.pendingDiscardPlayerIds).toEqual([2]);

    // Advancing another 1300ms runs Bot 2's discard and moves to MOVE_ROBBER
    vi.advanceTimersByTime(1300);
    expect(useGameStore.getState().gameState?.pendingDiscardPlayerIds).toEqual([]);
    expect(useGameStore.getState().gameState?.phase).toBe('MOVE_ROBBER');
    expect(useGameStore.getState().interactionMode).toBe('move_robber');
  });

  it('supports human trade proposals (proposeHumanTrade & acceptBotResponse) and settings toggles', () => {
    const base = advanceThroughSetup(makeConfig({ seed: 505 }));
    const state: GameState = {
      ...base,
      phase: 'MAIN',
      currentPlayerIndex: 0,
      turnNumber: 4,
      players: base.players.map((p) => {
        if (p.id === 0) {
          return { ...p, resources: { lumber: 2, brick: 0, wool: 0, grain: 0, ore: 0 } };
        }
        if (p.id === 1) {
          // Surplus brick, needs lumber for road -> accepts 1:1 lumber for brick
          return { ...p, resources: { lumber: 0, brick: 3, wool: 0, grain: 0, ore: 0 } };
        }
        return { ...p, resources: emptyBundle() };
      }),
    };

    useGameStore.setState({ screen: 'playing', gameState: state, tradeModalOpen: true });
    useGameStore.getState().proposeHumanTrade(
      { lumber: 1, brick: 0, wool: 0, grain: 0, ore: 0 },
      { lumber: 0, brick: 1, wool: 0, grain: 0, ore: 0 },
    );

    const responses = useGameStore.getState().botResponses;
    expect(responses[1]).toEqual({ kind: 'ACCEPT' });
    expect(responses[2]).toEqual({ kind: 'REJECT' });

    useGameStore.getState().acceptBotResponse(1);
    const afterAccept = useGameStore.getState();
    expect(afterAccept.tradeModalOpen).toBe(false);
    expect(afterAccept.pendingHumanOffer).toBeNull();
    expect(afterAccept.gameState?.players[0].resources.brick).toBe(1);
    expect(afterAccept.gameState?.players[1].resources.lumber).toBe(1);
    expect(spySound.played).toContain('tradeChime');

    // Also test COUNTER acceptance
    const counterState: GameState = {
      ...afterAccept.gameState!,
      players: afterAccept.gameState!.players.map((p) =>
        p.id === 0
          ? { ...p, resources: { lumber: 2, brick: 0, wool: 0, grain: 0, ore: 0 } }
          : p.id === 1
            ? { ...p, resources: { lumber: 0, brick: 1, wool: 1, grain: 1, ore: 0 } }
            : p,
      ),
    };
    useGameStore.setState({ gameState: counterState, tradeModalOpen: true });
    useGameStore.getState().proposeHumanTrade(
      { lumber: 1, brick: 0, wool: 0, grain: 0, ore: 0 },
      { lumber: 0, brick: 1, wool: 0, grain: 0, ore: 0 },
    );
    expect(useGameStore.getState().botResponses[1].kind).toBe('COUNTER');
    useGameStore.getState().acceptBotResponse(1);
    expect(useGameStore.getState().gameState?.players[0].resources.brick).toBe(1);
    expect(useGameStore.getState().gameState?.players[1].resources.lumber).toBe(2);

    // Settings controls
    useGameStore.getState().setLocale('en');
    expect(useGameStore.getState().locale).toBe('en');

    useGameStore.getState().setCameraPreset('top');
    expect(useGameStore.getState().cameraPreset).toBe('top');

    useGameStore.getState().setUiScale('standard');
    expect(useGameStore.getState().uiScale).toBe('standard');
    useGameStore.getState().setUiScale('large');
    expect(useGameStore.getState().uiScale).toBe('large');

    useGameStore.getState().toggleMute();
    expect(useGameStore.getState().muted).toBe(true);
    expect(spySound.isMuted()).toBe(true);

    useGameStore.getState().setMusicVolume(0.5);
    expect(useGameStore.getState().musicVolume).toBe(0.5);
    expect(spySound.getMusicVolume()).toBe(0.5);

    useGameStore.getState().setSfxVolume(0.65);
    expect(useGameStore.getState().sfxVolume).toBe(0.65);
    expect(spySound.getSfxVolume()).toBe(0.65);

    useGameStore.getState().returnToMenu();
    expect(useGameStore.getState().screen).toBe('menu');
  });

  it('tracks diceAnimation, floatingGains, lastPlacedEntity, and human interactionMode transitions', () => {
    const base = advanceThroughSetup(makeConfig({ seed: 606 }));
    // Put human in PRE_ROLL with a playable road_building card and enough resources for road
    const preRollState: GameState = {
      ...base,
      phase: 'PRE_ROLL',
      currentPlayerIndex: 0,
      turnNumber: 4,
      players: base.players.map((p) =>
        p.id === 0
          ? {
              ...p,
              resources: { lumber: 1, brick: 1, wool: 0, grain: 0, ore: 0 },
              devCards: [{ type: 'road_building', boughtTurn: 1 }],
            }
          : p,
      ),
    };

    useGameStore.setState({ screen: 'playing', gameState: preRollState });
    useGameStore.getState().dispatchHumanAction({ type: 'ROLL_DICE' });

    const afterRoll = useGameStore.getState();
    expect(afterRoll.diceAnimation).not.toBeNull();
    expect(afterRoll.diceAnimation?.rolling).toBe(true);
    expect(spySound.played).toContain('diceRoll');

    // Dice settles after timeout
    vi.advanceTimersByTime(600);
    expect(useGameStore.getState().diceAnimation?.rolling).toBe(false);

    // If dice was 7, move robber first so we reach MAIN
    if (useGameStore.getState().gameState?.phase === 'DISCARD') {
      const p0 = useGameStore.getState().gameState!.players[0];
      const total = Object.values(p0.resources).reduce((a, b) => a + b, 0);
      if (total > 7) {
        const legalDiscard = getLegalActions(useGameStore.getState().gameState!).find(
          (a) => a.type === 'DISCARD_RESOURCES' && a.playerId === 0,
        );
        if (legalDiscard) {
          useGameStore.getState().dispatchHumanAction(legalDiscard);
        }
      }
    }
    if (useGameStore.getState().gameState?.phase === 'MOVE_ROBBER') {
      expect(useGameStore.getState().interactionMode).toBe('move_robber');
      const otherHex = useGameStore.getState().gameState!.board.hexes.find(
        (h) => h.id !== useGameStore.getState().gameState!.robberHexId,
      )!;
      useGameStore.getState().dispatchHumanAction({ type: 'MOVE_ROBBER', hexId: otherHex.id });
      expect(spySound.played).toContain('robberMove');
    }
    if (useGameStore.getState().gameState?.phase === 'STEAL') {
      const stealAct = getLegalActions(useGameStore.getState().gameState!)[0];
      useGameStore.getState().dispatchHumanAction(stealAct);
    }

    // Now in MAIN -> build a road and verify interactionMode resets to idle & lastPlacedEntity updates
    expect(useGameStore.getState().gameState?.phase).toBe('MAIN');
    useGameStore.getState().setInteractionMode('build_road');
    expect(useGameStore.getState().interactionMode).toBe('build_road');

    const roadAction = getLegalActions(useGameStore.getState().gameState!).find(
      (a) => a.type === 'BUILD_ROAD',
    );
    expect(roadAction).toBeDefined();
    if (roadAction && roadAction.type === 'BUILD_ROAD') {
      useGameStore.getState().dispatchHumanAction(roadAction);
      expect(useGameStore.getState().interactionMode).toBe('idle');
      expect(useGameStore.getState().lastPlacedEntity).toMatchObject({
        kind: 'road',
        id: roadAction.edgeId,
      });
      expect(spySound.played).toContain('placeRoad');
    }

    // Play road_building dev card -> interactionMode auto-syncs to 'road_building'
    useGameStore.getState().dispatchHumanAction({ type: 'PLAY_DEV_CARD', card: 'road_building' });
    expect(useGameStore.getState().gameState?.phase).toBe('ROAD_BUILDING');
    expect(useGameStore.getState().interactionMode).toBe('road_building');
  });

  it('populates floatingGains on RESOURCES_DISTRIBUTED (and clears after TTL) and schedules 1x bot timer at 2600ms', () => {
    const config = makeConfig({ seed: 707 });
    useGameStore.getState().startNewGame(config);

    // Play through round 1 (players 0..3) and round 2 up to player 0's second settlement
    // Player 0 places settlement 1 + road 1
    let legal = getLegalActions(useGameStore.getState().gameState!);
    useGameStore.getState().dispatchHumanAction(legal[0]);
    legal = getLegalActions(useGameStore.getState().gameState!);
    useGameStore.getState().dispatchHumanAction(legal[0]);

    // At 1x speed (2600ms), bot 1 should NOT act at 2550ms, and SHOULD act at 2600ms
    expect(useGameStore.getState().gameState?.currentPlayerIndex).toBe(1);
    vi.advanceTimersByTime(2550);
    expect(useGameStore.getState().gameState?.currentPlayerIndex).toBe(1);
    expect(useGameStore.getState().gameState?.phase).toBe('SETUP_SETTLEMENT');

    vi.advanceTimersByTime(50);
    expect(useGameStore.getState().gameState?.phase).toBe('SETUP_ROAD');

    // Finish setup steps for bots until player 0's second settlement (setupStepIndex === 7)
    while (useGameStore.getState().gameState!.setupStepIndex < 7) {
      useGameStore.getState().stepBotOnce();
    }

    // Place player 0's second settlement on a vertex touching productive hexes
    const stateBeforeSecond = useGameStore.getState().gameState!;
    const productiveAction = getLegalActions(stateBeforeSecond).find((a) => {
      if (a.type !== 'PLACE_SETUP_SETTLEMENT') return false;
      const v = stateBeforeSecond.board.vertices[a.vertexId];
      return v.hexIds.some((hid) => stateBeforeSecond.board.hexes[hid].terrain !== 'desert');
    })!;

    useGameStore.getState().dispatchHumanAction(productiveAction);
    expect(useGameStore.getState().floatingGains.length).toBeGreaterThan(0);
    expect(spySound.played).toContain('cardRustle');

    // Floating gains auto-clear after TTL (1600ms)
    vi.advanceTimersByTime(1600);
    expect(useGameStore.getState().floatingGains).toHaveLength(0);
  });

  it('reveals stolen resource via stealNotice (with cardSteal sound) and auto-clears after 3000ms', () => {
    const base = advanceThroughSetup(makeConfig({ seed: 808 }));
    const bot1Vertex = base.board.vertices.find((v) => v.building?.playerId === 1)!;
    const targetHexId = bot1Vertex.hexIds[0];

    const stealState: GameState = {
      ...base,
      phase: 'STEAL',
      currentPlayerIndex: 0,
      robberHexId: targetHexId,
      players: base.players.map((p) =>
        p.id === 1
          ? { ...p, resources: { lumber: 0, brick: 0, wool: 0, grain: 2, ore: 0 } }
          : p,
      ),
    };

    useGameStore.setState({ screen: 'playing', gameState: stealState });
    useGameStore.getState().dispatchHumanAction({ type: 'STEAL_CARD', victimId: 1 });

    const afterSteal = useGameStore.getState();
    expect(afterSteal.stealNotice).toMatchObject({
      thiefId: 0,
      victimId: 1,
      resource: 'grain',
      isHumanThief: true,
    });
    expect(spySound.played).toContain('cardSteal');

    vi.advanceTimersByTime(3000);
    expect(useGameStore.getState().stealNotice).toBeNull();
  });

  it('shows monopolyNotice for local and opponent Monopoly plays and auto-clears after 3600ms', () => {
    const base = advanceThroughSetup(makeConfig({ seed: 809 }));
    const localMonoState: GameState = {
      ...base,
      phase: 'MAIN',
      currentPlayerIndex: 0,
      turnNumber: 3,
      devCardPlayedThisTurn: false,
      players: base.players.map((p) => {
        if (p.id === 0) {
          return {
            ...p,
            resources: { lumber: 1, brick: 0, wool: 0, grain: 0, ore: 0 },
            devCards: [{ type: 'monopoly', boughtTurn: 1 }],
          };
        }
        if (p.id === 1) {
          return { ...p, resources: { lumber: 2, brick: 0, wool: 0, grain: 0, ore: 0 } };
        }
        if (p.id === 2) {
          return { ...p, resources: { lumber: 1, brick: 0, wool: 0, grain: 0, ore: 0 } };
        }
        return { ...p, resources: { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 } };
      }),
    };

    useGameStore.setState({ screen: 'playing', gameState: localMonoState, localPlayerId: 0 });
    useGameStore.getState().dispatchHumanAction({
      type: 'PLAY_DEV_CARD',
      card: 'monopoly',
      resource: 'lumber',
    });

    expect(useGameStore.getState().monopolyNotice).toMatchObject({
      playerId: 0,
      resource: 'lumber',
      totalStolen: 3,
      localLostCount: 0,
      isLocalPlayer: true,
    });
    expect(spySound.played).toContain('cardSteal');

    vi.advanceTimersByTime(3600);
    expect(useGameStore.getState().monopolyNotice).toBeNull();

    // Opponent caster case via ROOM_STATE event delivery
    const afterOpponentMono: GameState = {
      ...localMonoState,
      currentPlayerIndex: 1,
      players: localMonoState.players.map((p) => {
        if (p.id === 0) {
          return { ...p, resources: { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 } };
        }
        if (p.id === 1) {
          return { ...p, resources: { lumber: 3, brick: 0, wool: 0, grain: 0, ore: 0 } };
        }
        return p;
      }),
    };
    useGameStore.setState({ screen: 'playing', gameState: localMonoState, localPlayerId: 0 });
    useGameStore.getState().applyServerMessage({
      type: 'ROOM_STATE',
      room: {
        roomCode: 'ABCDEF',
        status: 'playing',
        hostSeatIndex: 0,
        settings: {
          playerCount: 4,
          mapPreset: 'classic',
          botDifficulty: 'medium',
          botSpeed: 1,
        },
        seats: [],
      },
      gameState: afterOpponentMono,
      events: [
        {
          type: 'DEV_CARD_PLAYED',
          playerId: 1,
          card: 'monopoly',
          resource: 'lumber',
          stolenFromTotal: 2,
        },
      ],
      activeTrade: null,
      seq: 1,
    });

    expect(useGameStore.getState().monopolyNotice).toMatchObject({
      playerId: 1,
      resource: 'lumber',
      totalStolen: 2,
      localLostCount: 1,
      isLocalPlayer: false,
    });

    vi.advanceTimersByTime(3600);
    expect(useGameStore.getState().monopolyNotice).toBeNull();
  });

  it('pauses bot timers while turnOrderIntroOpen is true and resumes once dismissed', () => {
    // Pick a seed where a bot (not human 0) wins the opening turn-order roll
    let botFirstSeed = 1;
    for (let s = 1; s < 50; s++) {
      const probe = createInitialState(makeConfig({ seed: s, rollForTurnOrder: true }));
      if (probe.currentPlayerIndex !== 0) {
        botFirstSeed = s;
        break;
      }
    }

    useGameStore.getState().startNewGame(
      makeConfig({ seed: botFirstSeed, rollForTurnOrder: true }),
    );
    const opened = useGameStore.getState();
    expect(opened.turnOrderIntroOpen).toBe(true);
    expect(opened.gameState?.currentPlayerIndex).not.toBe(0);
    const firstBotId = opened.gameState!.currentPlayerIndex;

    // Bots must NOT act while the opening dice-roll modal is visible
    vi.advanceTimersByTime(10000);
    expect(useGameStore.getState().gameState?.phase).toBe('SETUP_SETTLEMENT');
    expect(useGameStore.getState().gameState?.currentPlayerIndex).toBe(firstBotId);

    // Dismissing the intro immediately schedules the first bot's turn (2600ms at 1x)
    useGameStore.getState().dismissTurnOrderIntro();
    expect(useGameStore.getState().turnOrderIntroOpen).toBe(false);
    vi.advanceTimersByTime(2600);
    expect(useGameStore.getState().gameState?.phase).toBe('SETUP_ROAD');
  });
});

describe('online multiplayer store mode', () => {
  let spySound: ReturnType<typeof createSpySoundEngine>;
  let sentMessages: ClientMessage[];
  let saveWriteCount: number;

  function makeMockMpClient(): MultiplayerClient {
    return {
      getServerHttpUrl: () => 'https://catan.test',
      createRoom: async () => 'K7M4XP',
      connect: () => {},
      send: (msg: ClientMessage) => {
        sentMessages.push(msg);
        return true;
      },
      disconnect: () => {},
    } as unknown as MultiplayerClient;
  }

  function makeRoomSnapshot(status: PublicRoomSnapshot['status']): PublicRoomSnapshot {
    return {
      roomCode: 'K7M4XP',
      status,
      hostSeatIndex: 0,
      settings: {
        playerCount: 3,
        mapPreset: 'classic',
        botDifficulty: 'medium',
        botSpeed: 1,
      },
      seats: [
        { seatIndex: 0, kind: 'human', nickname: 'Іван', color: 'red', connected: true, botTakeover: false },
        { seatIndex: 1, kind: 'human', nickname: 'Саша', color: 'blue', connected: true, botTakeover: false },
        { seatIndex: 2, kind: 'bot', nickname: 'Bot 1', color: 'orange', connected: false, botTakeover: false },
      ],
    };
  }

  beforeEach(() => {
    vi.useFakeTimers();
    spySound = createSpySoundEngine();
    sentMessages = [];
    saveWriteCount = 0;
    const baseAdapter = createMemoryStorageAdapter();
    const saveStore = createSaveStore({
      readText: () => baseAdapter.readText(),
      writeText: async (d) => {
        saveWriteCount += 1;
        await baseAdapter.writeText(d);
      },
      remove: () => baseAdapter.remove(),
    });
    resetGameStore({
      saveStore,
      soundEngine: spySound,
      mpClient: makeMockMpClient(),
    });
  });

  afterEach(() => {
    resetGameStore();
    vi.useRealTimers();
  });

  it('handles WELCOME, lobby->playing transition without touching offline autosave, and plays event effects for localPlayerId=1', () => {
    useGameStore.getState().applyServerMessage({
      type: 'WELCOME',
      roomCode: 'K7M4XP',
      seatIndex: 1,
      playerToken: 'tok-seat-1',
    });

    expect(useGameStore.getState().gameMode).toBe('online');
    expect(useGameStore.getState().localPlayerId).toBe(1);
    expect(useGameStore.getState().screen).toBe('lobby');

    const authoritative = createInitialState({
      mapPreset: 'classic',
      seed: 99,
      rollForTurnOrder: true,
      players: [
        { name: 'Іван', color: 'red', isHuman: true, difficulty: 'medium' },
        { name: 'Саша', color: 'blue', isHuman: true, difficulty: 'medium' },
        { name: 'Bot 1', color: 'orange', isHuman: false, difficulty: 'medium' },
      ],
    });
    const sanitizedForSeat1 = sanitizeGameStateForViewer(authoritative, 1);

    useGameStore.getState().applyServerMessage({
      type: 'ROOM_STATE',
      room: makeRoomSnapshot('playing'),
      gameState: sanitizedForSeat1,
      activeTrade: null,
      events: sanitizedForSeat1.eventHistory,
      seq: 2,
    });

    expect(useGameStore.getState().screen).toBe('playing');
    expect(useGameStore.getState().turnOrderIntroOpen).toBe(true);
    expect(saveWriteCount).toBe(0);

    // Incremental dice + steal event targeting localPlayerId = 1
    useGameStore.getState().applyServerMessage({
      type: 'ROOM_STATE',
      room: makeRoomSnapshot('playing'),
      gameState: sanitizedForSeat1,
      activeTrade: null,
      events: [
        { type: 'DICE_ROLLED', playerId: 0, d1: 3, d2: 4, sum: 7, turnNumber: 2 },
        { type: 'CARD_STOLEN', thiefId: 0, victimId: 1, resource: 'brick' },
      ],
      seq: 3,
    });

    expect(useGameStore.getState().diceAnimation).toMatchObject({ d1: 3, d2: 4, rolling: true });
    expect(useGameStore.getState().stealNotice).toMatchObject({
      thiefId: 0,
      victimId: 1,
      resource: 'brick',
      isHumanThief: false,
    });
    expect(spySound.played).toContain('diceRoll');
    expect(spySound.played).toContain('cardSteal');
  });

  it('forwards actions and trade responses over MultiplayerClient and preserves real hand on DISCARD rejoin', () => {
    useGameStore.getState().applyServerMessage({
      type: 'WELCOME',
      roomCode: 'K7M4XP',
      seatIndex: 1,
      playerToken: 'tok-seat-1',
    });

    const authoritative = createInitialState({
      mapPreset: 'classic',
      seed: 101,
      players: [
        { name: 'Іван', color: 'red', isHuman: true, difficulty: 'medium' },
        { name: 'Саша', color: 'blue', isHuman: true, difficulty: 'medium' },
        { name: 'Bot 1', color: 'orange', isHuman: false, difficulty: 'medium' },
      ],
    });
    authoritative.phase = 'MAIN';
    authoritative.currentPlayerIndex = 1;
    authoritative.players[1].resources = { lumber: 3, brick: 2, wool: 2, grain: 2, ore: 0 };

    useGameStore.getState().applyServerMessage({
      type: 'ROOM_STATE',
      room: makeRoomSnapshot('playing'),
      gameState: sanitizeGameStateForViewer(authoritative, 1),
      activeTrade: null,
      events: [],
      seq: 2,
    });

    // dispatchHumanAction sends GAME_ACTION without mutating local gameState
    useGameStore.getState().dispatchHumanAction({ type: 'END_TURN' });
    expect(sentMessages.at(-1)).toMatchObject({
      type: 'GAME_ACTION',
      action: { type: 'END_TURN' },
    });
    expect(useGameStore.getState().gameState?.currentPlayerIndex).toBe(1);

    // proposeHumanTrade sends PROPOSE_TRADE
    useGameStore.getState().proposeHumanTrade(
      { lumber: 1, brick: 0, wool: 0, grain: 0, ore: 0 },
      { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 1 },
    );
    expect(sentMessages.at(-1)).toMatchObject({
      type: 'PROPOSE_TRADE',
      give: { lumber: 1, brick: 0, wool: 0, grain: 0, ore: 0 },
    });

    // Incoming online trade from seat 0 -> respondToIncomingTrade sends RESPOND_TRADE
    useGameStore.getState().applyServerMessage({
      type: 'ROOM_STATE',
      room: makeRoomSnapshot('playing'),
      gameState: sanitizeGameStateForViewer(authoritative, 1),
      activeTrade: {
        offerId: 'offer-55',
        proposerId: 0,
        give: { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 1 },
        want: { lumber: 1, brick: 0, wool: 0, grain: 0, ore: 0 },
        responses: { 1: { kind: 'PENDING' }, 2: { kind: 'REJECT' } },
        expiresAt: null,
      },
      events: [],
      seq: 3,
    });
    useGameStore.getState().respondToIncomingBotTrade(true);
    expect(sentMessages.at(-1)).toEqual({
      type: 'RESPOND_TRADE',
      offerId: 'offer-55',
      accept: true,
    });

    // Rejoining mid-DISCARD exposes real hand for seat 1 via selectLocalPlayer
    authoritative.phase = 'DISCARD';
    authoritative.pendingDiscardPlayerIds = [1];
    useGameStore.getState().applyServerMessage({
      type: 'ROOM_STATE',
      room: makeRoomSnapshot('playing'),
      gameState: sanitizeGameStateForViewer(authoritative, 1),
      activeTrade: null,
      events: [],
      seq: 4,
    });
    const localPlayer = selectLocalPlayer(useGameStore.getState());
    expect(localPlayer?.id).toBe(1);
    expect(localPlayer?.resources.lumber).toBe(3);
  });

  it('preserves savedMpSession when leaving an active playing match (Review Important #5) and clears mpError on ROOM_STATE (Review Important #6)', () => {
    useGameStore.getState().applyServerMessage({
      type: 'WELCOME',
      roomCode: 'K7M4XP',
      seatIndex: 1,
      playerToken: 'tok-rejoin-1',
    });

    const authoritative = createInitialState({
      mapPreset: 'classic',
      seed: 105,
      players: [
        { name: 'Іван', color: 'red', isHuman: true, difficulty: 'medium' },
        { name: 'Саша', color: 'blue', isHuman: true, difficulty: 'medium' },
        { name: 'Bot 1', color: 'orange', isHuman: false, difficulty: 'medium' },
      ],
    });

    // ACTION_REJECTED sets mpError, then subsequent ROOM_STATE clears stale mpError
    useGameStore.getState().applyServerMessage({
      type: 'ACTION_REJECTED',
      reason: 'Color already taken',
    });
    expect(useGameStore.getState().mpError).toBe('Color already taken');

    useGameStore.getState().applyServerMessage({
      type: 'ROOM_STATE',
      room: makeRoomSnapshot('playing'),
      gameState: sanitizeGameStateForViewer(authoritative, 1),
      activeTrade: null,
      events: [],
      seq: 2,
    });
    expect(useGameStore.getState().mpError).toBeNull();

    // Leaving during active 'playing' match keeps savedMpSession so Rejoin Room works!
    useGameStore.getState().leaveOnlineRoom();
    expect(useGameStore.getState().screen).toBe('menu');
    expect(useGameStore.getState().savedMpSession).toMatchObject({
      roomCode: 'K7M4XP',
      playerToken: 'tok-rejoin-1',
      seatIndex: 1,
    });
  });

  it('keeps savedMpSession when leaving a finished online match and clears it when leaving lobby', () => {
    useGameStore.getState().applyServerMessage({
      type: 'WELCOME',
      roomCode: 'K7M4XP',
      seatIndex: 1,
      playerToken: 'tok-finished-1',
    });

    const authoritative = createInitialState({
      mapPreset: 'classic',
      seed: 109,
      players: [
        { name: 'Іван', color: 'red', isHuman: true, difficulty: 'medium' },
        { name: 'Саша', color: 'blue', isHuman: true, difficulty: 'medium' },
        { name: 'Bot 1', color: 'orange', isHuman: false, difficulty: 'medium' },
      ],
    });
    authoritative.phase = 'GAME_OVER';
    authoritative.winnerId = 0;

    useGameStore.getState().applyServerMessage({
      type: 'ROOM_STATE',
      room: makeRoomSnapshot('finished'),
      gameState: sanitizeGameStateForViewer(authoritative, 1),
      activeTrade: null,
      events: [],
      seq: 2,
    });

    useGameStore.getState().leaveOnlineRoom();
    expect(useGameStore.getState().screen).toBe('menu');
    expect(useGameStore.getState().savedMpSession).toMatchObject({
      roomCode: 'K7M4XP',
      playerToken: 'tok-finished-1',
      seatIndex: 1,
    });

    // Leaving from lobby clears savedMpSession
    useGameStore.getState().applyServerMessage({
      type: 'WELCOME',
      roomCode: 'K7M4XP',
      seatIndex: 1,
      playerToken: 'tok-lobby-1',
    });
    useGameStore.getState().applyServerMessage({
      type: 'ROOM_STATE',
      room: makeRoomSnapshot('lobby'),
      gameState: null,
      activeTrade: null,
      events: [],
      seq: 3,
    });

    useGameStore.getState().leaveOnlineRoom();
    expect(useGameStore.getState().screen).toBe('menu');
    expect(useGameStore.getState().savedMpSession).toBeNull();
  });

  it('updates menuPreviewBoard across 3p and 4p Seafarers scenarios and lobby ROOM_STATE', () => {
    const store = useGameStore.getState();

    // 1. S1 Heading for New Shores: 3p (35 hexes) vs 4p (42 hexes)
    store.setMenuPreviewSeafarers({ scenarioId: 'heading_for_new_shores', mapVariant: 'official' });
    expect(useGameStore.getState().menuPreviewPlayerCount).toBe(4);
    expect(useGameStore.getState().menuPreviewBoard.hexes).toHaveLength(42);

    store.setMenuPreviewPlayerCount(3);
    expect(useGameStore.getState().menuPreviewPlayerCount).toBe(3);
    expect(useGameStore.getState().menuPreviewBoard.hexes).toHaveLength(35);

    store.setMenuPreviewPlayerCount(4);
    expect(useGameStore.getState().menuPreviewBoard.hexes).toHaveLength(42);

    // 2. S2 Four Islands: layout differs between 3p and 4p
    store.setMenuPreviewPlayerCount(3);
    store.setMenuPreviewSeafarers({ scenarioId: 'four_islands', mapVariant: 'official' });
    const s2Layout3 = useGameStore
      .getState()
      .menuPreviewBoard.hexes.map((h) => `${h.terrain}:${h.number ?? ''}`)
      .join(',');
    store.setMenuPreviewPlayerCount(4);
    const s2Layout4 = useGameStore
      .getState()
      .menuPreviewBoard.hexes.map((h) => `${h.terrain}:${h.number ?? ''}`)
      .join(',');
    expect(s2Layout3).not.toBe(s2Layout4);

    // 3. S3 Fog Islands: layout differs between 3p and 4p
    store.setMenuPreviewPlayerCount(3);
    store.setMenuPreviewSeafarers({ scenarioId: 'fog_islands', mapVariant: 'official' });
    const s3Layout3 = useGameStore
      .getState()
      .menuPreviewBoard.hexes.map((h) => `${h.terrain}:${h.number ?? ''}`)
      .join(',');
    store.setMenuPreviewPlayerCount(4);
    const s3Layout4 = useGameStore
      .getState()
      .menuPreviewBoard.hexes.map((h) => `${h.terrain}:${h.number ?? ''}`)
      .join(',');
    expect(s3Layout3).not.toBe(s3Layout4);

    // 4. S4 Through the Desert: preserves 3p when switching scenario (35 vs 42 hexes)
    store.setMenuPreviewPlayerCount(3);
    store.setMenuPreviewSeafarers({ scenarioId: 'through_the_desert', mapVariant: 'official' });
    expect(useGameStore.getState().menuPreviewPlayerCount).toBe(3);
    expect(useGameStore.getState().menuPreviewBoard.hexes).toHaveLength(35);
    store.setMenuPreviewPlayerCount(4);
    expect(useGameStore.getState().menuPreviewBoard.hexes).toHaveLength(42);

    // 5. S7 Pirate Islands: 3 vs 4 fortresses/starting settlements
    store.setMenuPreviewPlayerCount(3);
    store.setMenuPreviewSeafarers({ scenarioId: 'pirate_islands' });
    const s7Board3 = useGameStore.getState().menuPreviewBoard;
    expect(s7Board3.vertices.filter((v) => v.pirateFortress)).toHaveLength(3);
    expect(s7Board3.vertices.filter((v) => v.building?.kind === 'settlement')).toHaveLength(3);
    store.setMenuPreviewPlayerCount(4);
    const s7Board4 = useGameStore.getState().menuPreviewBoard;
    expect(s7Board4.vertices.filter((v) => v.pirateFortress)).toHaveLength(4);
    expect(s7Board4.vertices.filter((v) => v.building?.kind === 'settlement')).toHaveLength(4);

    // 6. Lobby ROOM_STATE with Seafarers + 3 players updates menuPreviewPlayerCount & 35-hex board
    const baseRoom = makeRoomSnapshot('lobby');
    useGameStore.getState().applyServerMessage({
      type: 'ROOM_STATE',
      room: {
        ...baseRoom,
        settings: {
          ...baseRoom.settings,
          boardMode: 'seafarers',
          playerCount: 3,
          mapPreset: 'classic',
          seafarers: {
            scenarioId: 'heading_for_new_shores',
            mapVariant: 'official',
            newWorldGoldRivers: true,
          },
        },
      },
      gameState: null,
      activeTrade: null,
      events: [],
      seq: 1,
    });
    expect(useGameStore.getState().menuPreviewMode).toBe('seafarers');
    expect(useGameStore.getState().menuPreviewPlayerCount).toBe(3);
    expect(useGameStore.getState().menuPreviewBoard.hexes).toHaveLength(35);
  });

  it('queues fogReveals and delays GOLD_PICK modal on gold fog reveal when animations are enabled', () => {
    vi.useFakeTimers();
    useGameStore.getState().setBoardAnimations(true);

    useGameStore.getState().applyServerMessage({
      type: 'WELCOME',
      roomCode: 'K7M4XP',
      seatIndex: 0,
      playerToken: 'tok-fog-0',
    });

    const authoritative = createInitialState({
      mapPreset: 'classic',
      boardMode: 'seafarers',
      seafarers: {
        scenarioId: 'fog_islands',
        mapVariant: 'official',
      },
      seed: 202,
      players: [
        { name: 'Іван', color: 'red', isHuman: true, difficulty: 'medium' },
        { name: 'Саша', color: 'blue', isHuman: true, difficulty: 'medium' },
        { name: 'Bot 1', color: 'orange', isHuman: false, difficulty: 'medium' },
      ],
    });
    authoritative.phase = 'GOLD_PICK';
    authoritative.goldReturnPhase = 'MAIN';
    authoritative.pendingGoldPicks = { 0: 1 };

    // 1. Gold fog reveal with boardAnimations = true delays modal until 1450ms and clears reveal at 1500ms
    spySound.played.length = 0;
    useGameStore.getState().applyServerMessage({
      type: 'ROOM_STATE',
      room: makeRoomSnapshot('playing'),
      gameState: sanitizeGameStateForViewer(authoritative, 0),
      activeTrade: null,
      events: [{ type: 'FOG_REVEALED', playerId: 0, hexId: 0, terrain: 'gold', number: 6 }],
      seq: 1,
    });

    expect(useGameStore.getState().fogReveals).toHaveLength(1);
    expect(useGameStore.getState().fogReveals[0]).toMatchObject({
      hexId: 0,
      terrain: 'gold',
      number: 6,
      playerId: 0,
    });
    expect(useGameStore.getState().goldPickModalDelayed).toBe(true);
    expect(spySound.played).toContain('fogReveal');
    expect(spySound.played).not.toContain('goldClink');

    vi.advanceTimersByTime(1400);
    expect(useGameStore.getState().goldPickModalDelayed).toBe(true);
    expect(useGameStore.getState().fogReveals).toHaveLength(1);

    vi.advanceTimersByTime(50);
    expect(useGameStore.getState().goldPickModalDelayed).toBe(false);
    expect(spySound.played).toContain('goldClink');
    expect(useGameStore.getState().fogReveals).toHaveLength(1);

    vi.advanceTimersByTime(50);
    expect(useGameStore.getState().fogReveals).toHaveLength(0);

    // 2. With boardAnimations = false, no reveal animation or modal delay
    useGameStore.getState().setBoardAnimations(false);
    spySound.played.length = 0;
    useGameStore.getState().applyServerMessage({
      type: 'ROOM_STATE',
      room: makeRoomSnapshot('playing'),
      gameState: sanitizeGameStateForViewer(authoritative, 0),
      activeTrade: null,
      events: [{ type: 'FOG_REVEALED', playerId: 0, hexId: 1, terrain: 'gold', number: 8 }],
      seq: 2,
    });
    expect(useGameStore.getState().fogReveals).toHaveLength(0);
    expect(useGameStore.getState().goldPickModalDelayed).toBe(false);

    // 3. Normal GOLD_PICK without FOG_REVEALED opens immediately even when animations are enabled
    useGameStore.getState().setBoardAnimations(true);
    useGameStore.getState().applyServerMessage({
      type: 'ROOM_STATE',
      room: makeRoomSnapshot('playing'),
      gameState: sanitizeGameStateForViewer(authoritative, 0),
      activeTrade: null,
      events: [],
      seq: 3,
    });
    expect(useGameStore.getState().goldPickModalDelayed).toBe(false);
  });

  it('applies a 2-second End Turn cooldown after the local player rolls dice and clears saved matches', async () => {
    vi.useFakeTimers();
    const localAdapter = createMemoryStorageAdapter();
    const localSave = createSaveStore(localAdapter);
    resetGameStore({ saveStore: localSave, soundEngine: spySound, mpClient: makeMockMpClient() });
    useGameStore.getState().startNewGame(makeConfig());
    await Promise.resolve();
    await Promise.resolve();

    const gs = useGameStore.getState().gameState!;
    const afterRoll = structuredClone(gs);
    afterRoll.phase = 'MAIN';
    afterRoll.currentPlayerIndex = 0;
    afterRoll.diceRoll = [3, 4];

    useGameStore.getState().applyServerMessage({
      type: 'WELCOME',
      roomCode: 'K7M4XP',
      seatIndex: 0,
      playerToken: 'tok-cd-0',
    });
    useGameStore.getState().applyServerMessage({
      type: 'ROOM_STATE',
      room: makeRoomSnapshot('playing'),
      gameState: sanitizeGameStateForViewer(afterRoll, 0),
      activeTrade: null,
      events: [{ type: 'DICE_ROLLED', playerId: 0, d1: 3, d2: 4, sum: 7, turnNumber: afterRoll.turnNumber }],
      seq: 1,
    });

    expect(useGameStore.getState().endTurnCooldown).toBe(true);
    vi.advanceTimersByTime(1900);
    expect(useGameStore.getState().endTurnCooldown).toBe(true);
    vi.advanceTimersByTime(100);
    expect(useGameStore.getState().endTurnCooldown).toBe(false);

    // clearSavedGame removes persisted save and sets hasSavedMatch false
    await useGameStore.getState().clearSavedGame();
    expect(useGameStore.getState().hasSavedMatch).toBe(false);
    expect(await localSave.hasSave()).toBe(false);
  });

  it('mutually auto-collapses wonders and chronicle drawers and resets them on startNewGame', () => {
    expect(useGameStore.getState().wondersDrawerOpen).toBe(false);
    expect(useGameStore.getState().chronicleDrawerOpen).toBe(true);

    useGameStore.getState().setWondersDrawerOpen(true);
    expect(useGameStore.getState().wondersDrawerOpen).toBe(true);
    expect(useGameStore.getState().chronicleDrawerOpen).toBe(false);

    useGameStore.getState().setChronicleDrawerOpen(true);
    expect(useGameStore.getState().chronicleDrawerOpen).toBe(true);
    expect(useGameStore.getState().wondersDrawerOpen).toBe(false);

    useGameStore.getState().setChronicleDrawerOpen(false);
    expect(useGameStore.getState().chronicleDrawerOpen).toBe(false);
    expect(useGameStore.getState().wondersDrawerOpen).toBe(false);

    useGameStore.getState().setWondersDrawerOpen(true);
    useGameStore.getState().startNewGame(makeConfig());
    expect(useGameStore.getState().wondersDrawerOpen).toBe(false);
    expect(useGameStore.getState().chronicleDrawerOpen).toBe(true);
  });

  it('queues wonderBuildAnimations on WONDER_CLAIMED/WONDER_STAGE_BUILT, plays distinct SFX, and clears after TTL', () => {
    vi.useFakeTimers();
    const authoritative = createInitialState(makeConfig());
    useGameStore.setState({ screen: 'playing', gameState: authoritative, boardAnimations: true });

    spySound.played.length = 0;
    useGameStore.getState().applyServerMessage({
      type: 'ROOM_STATE',
      room: makeRoomSnapshot('playing'),
      gameState: sanitizeGameStateForViewer(authoritative, 0),
      activeTrade: null,
      events: [{ type: 'WONDER_CLAIMED', playerId: 0, wonderId: 'castle' }],
      seq: 1,
    });
    expect(spySound.played).toContain('wonderClaim');
    expect(useGameStore.getState().wonderBuildAnimations).toHaveLength(1);
    expect(useGameStore.getState().wonderBuildAnimations[0]).toMatchObject({
      wonderId: 'castle',
      stage: 0,
      playerId: 0,
    });

    spySound.played.length = 0;
    useGameStore.getState().applyServerMessage({
      type: 'ROOM_STATE',
      room: makeRoomSnapshot('playing'),
      gameState: sanitizeGameStateForViewer(authoritative, 0),
      activeTrade: null,
      events: [{ type: 'WONDER_STAGE_BUILT', playerId: 0, wonderId: 'castle', stage: 2 }],
      seq: 2,
    });
    expect(spySound.played).toContain('wonderStage');
    expect(useGameStore.getState().wonderBuildAnimations).toHaveLength(1);
    expect(useGameStore.getState().wonderBuildAnimations[0]).toMatchObject({
      wonderId: 'castle',
      stage: 2,
    });

    vi.advanceTimersByTime(1500);
    expect(useGameStore.getState().wonderBuildAnimations).toHaveLength(0);

    // Respects boardAnimations = false
    useGameStore.getState().setBoardAnimations(false);
    useGameStore.getState().applyServerMessage({
      type: 'ROOM_STATE',
      room: makeRoomSnapshot('playing'),
      gameState: sanitizeGameStateForViewer(authoritative, 0),
      activeTrade: null,
      events: [{ type: 'WONDER_STAGE_BUILT', playerId: 0, wonderId: 'castle', stage: 3 }],
      seq: 3,
    });
    expect(useGameStore.getState().wonderBuildAnimations).toHaveLength(0);
  });
});
