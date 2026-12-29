import React, { useCallback, useEffect, useState } from 'react';
import { soundEngine } from './audio/soundEngine.ts';
import { translate } from './i18n/index.ts';
import {
  clearRoomCodeFromSearch,
  readRoomCodeFromSearch,
} from './multiplayer/config.ts';
import { TabletopCanvas } from './scene/TabletopCanvas';
import { useGameStore } from './store/gameStore.ts';
import { EventFeedAndCostCard } from './ui/EventFeedAndCostCard.tsx';
import { getFullscreenState, toggleFullscreen } from './ui/fullscreen.ts';
import { GameOverlays, VICTORY_REVEAL_DELAY_MS } from './ui/GameOverlays.tsx';
import { HandAndActions } from './ui/HandAndActions.tsx';
import { IncomingTradeBar } from './ui/IncomingTradeBar.tsx';
import { MainMenu } from './ui/MainMenu.tsx';
import { OnlineLobby } from './ui/OnlineLobby.tsx';
import { OrientationGuard } from './ui/OrientationGuard.tsx';
import { RulesModal } from './ui/rules/RulesModal.tsx';
import { SeafarersHud } from './ui/SeafarersHud.tsx';
import { TopBar } from './ui/TopBar.tsx';
import { TradeModal } from './ui/TradeModal.tsx';
import { TurnOrderIntro } from './ui/TurnOrderIntro.tsx';
import { useViewportProfile } from './ui/useMobileLandscape.ts';

export function App(): React.JSX.Element {
  const screen = useGameStore((s) => s.screen);
  const locale = useGameStore((s) => s.locale);
  const uiScale = useGameStore((s) => s.uiScale);
  const gameState = useGameStore((s) => s.gameState);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const interactionMode = useGameStore((s) => s.interactionMode);
  const tradeModalOpen = useGameStore((s) => s.tradeModalOpen);
  const goldPickModalDelayed = useGameStore((s) => s.goldPickModalDelayed);
  const initApp = useGameStore((s) => s.initApp);
  const setInteractionMode = useGameStore((s) => s.setInteractionMode);
  const setTradeModalOpen = useGameStore((s) => s.setTradeModalOpen);
  const { isPhone, isPhoneLandscape, isPhonePortrait } = useViewportProfile();

  useEffect(() => {
    document.documentElement.dataset.viewport = isPhonePortrait
      ? 'phone-portrait'
      : isPhoneLandscape
        ? 'phone-landscape'
        : 'desktop';
  }, [isPhoneLandscape, isPhonePortrait]);

  const [activeDevModal, setActiveDevModal] = useState<
    'year_of_plenty' | 'monopoly' | null
  >(null);
  const [pauseMenuOpen, setPauseMenuOpen] = useState(false);
  const [discardCollapsed, setDiscardCollapsed] = useState(false);
  const [goldPickCollapsed, setGoldPickCollapsed] = useState(false);
  const [victoryCollapsed, setVictoryCollapsed] = useState(false);
  const [victoryRevealPending, setVictoryRevealPending] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [initialRoomCode, setInitialRoomCode] = useState<string | null>(() =>
    typeof window !== 'undefined' ? readRoomCodeFromSearch(window.location.search) : null,
  );

  const humanPendingDiscard = Boolean(
    gameState &&
      gameState.phase === 'DISCARD' &&
      gameState.pendingDiscardPlayerIds.includes(localPlayerId),
  );
  const humanPendingGoldPick = Boolean(
    gameState &&
      gameState.phase === 'GOLD_PICK' &&
      (gameState.pendingGoldPicks?.[localPlayerId] ?? 0) > 0,
  );
  const isGameOver = gameState?.phase === 'GAME_OVER';

  const handleConsumeInitialRoomCode = useCallback(() => {
    setInitialRoomCode(null);
    clearRoomCodeFromSearch();
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    void toggleFullscreen(
      isPhone || isPhoneLandscape ? { lockLandscape: true } : undefined,
    ).then(setIsFullscreen);
  }, [isPhone, isPhoneLandscape]);

  useEffect(() => {
    void initApp();
  }, [initApp]);

  useEffect(() => {
    soundEngine.startMusic();
    return () => {
      soundEngine.stopMusic();
    };
  }, []);

  useEffect(() => {
    let active = true;
    void getFullscreenState().then((fs) => {
      if (active) setIsFullscreen(fs);
    });
    const onFullscreenChange = () => {
      void getFullscreenState().then((fs) => {
        if (active) setIsFullscreen(fs);
      });
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    return () => {
      active = false;
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale === 'ua' ? 'uk' : 'en';
    document.title = translate(locale, 'app.title');
  }, [locale]);

  useEffect(() => {
    document.documentElement.dataset.uiScale = uiScale;
  }, [uiScale]);

  useEffect(() => {
    if (screen !== 'playing') {
      setActiveDevModal(null);
      setPauseMenuOpen(false);
      setDiscardCollapsed(false);
      setGoldPickCollapsed(false);
      setVictoryCollapsed(false);
      setVictoryRevealPending(false);
    }
  }, [screen]);

  useEffect(() => {
    if (!humanPendingDiscard) {
      setDiscardCollapsed(false);
    }
  }, [humanPendingDiscard]);

  useEffect(() => {
    if (!humanPendingGoldPick) {
      setGoldPickCollapsed(false);
    }
  }, [humanPendingGoldPick]);

  useEffect(() => {
    if (screen === 'playing' && isGameOver) {
      setActiveDevModal(null);
      setPauseMenuOpen(false);
      setTradeModalOpen(false);
      setDiscardCollapsed(false);
      setGoldPickCollapsed(false);
      setVictoryCollapsed(false);
      setVictoryRevealPending(true);
      const timer = window.setTimeout(() => {
        setVictoryRevealPending(false);
      }, VICTORY_REVEAL_DELAY_MS);
      return () => window.clearTimeout(timer);
    }
    setVictoryRevealPending(false);
    setVictoryCollapsed(false);
  }, [screen, isGameOver, setTradeModalOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'F11') {
        event.preventDefault();
        handleToggleFullscreen();
        return;
      }

      if (event.key !== 'Escape') return;

      if (rulesOpen) return;

      if (pauseMenuOpen) {
        setPauseMenuOpen(false);
        return;
      }

      if (activeDevModal !== null) {
        setActiveDevModal(null);
        return;
      }

      if (tradeModalOpen) {
        setTradeModalOpen(false);
        return;
      }

      if (humanPendingGoldPick && !goldPickModalDelayed && !goldPickCollapsed) {
        setGoldPickCollapsed(true);
        return;
      }

      if (humanPendingDiscard && !discardCollapsed) {
        setDiscardCollapsed(true);
        return;
      }

      if (isGameOver && !victoryRevealPending && !victoryCollapsed) {
        setVictoryCollapsed(true);
        return;
      }

      if (
        gameState?.phase === 'MAIN' &&
        (interactionMode === 'build_road' ||
          interactionMode === 'build_ship' ||
          interactionMode === 'move_ship_select' ||
          interactionMode === 'move_ship_target' ||
          interactionMode === 'build_settlement' ||
          interactionMode === 'build_city')
      ) {
        setInteractionMode('idle');
        return;
      }

      if (screen === 'playing' && gameState && gameState.phase !== 'GAME_OVER') {
        setPauseMenuOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    rulesOpen,
    activeDevModal,
    tradeModalOpen,
    humanPendingGoldPick,
    goldPickModalDelayed,
    goldPickCollapsed,
    humanPendingDiscard,
    discardCollapsed,
    isGameOver,
    victoryRevealPending,
    victoryCollapsed,
    gameState,
    interactionMode,
    pauseMenuOpen,
    screen,
    setInteractionMode,
    setTradeModalOpen,
    handleToggleFullscreen,
  ]);

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-walnut font-body text-ink">
      <h1 className="sr-only">{translate(locale, 'app.title')}</h1>

      {/* Permanent 3D Tabletop Canvas underneath menu and HUD */}
      <TabletopCanvas />

      {/* Cozy Artisan Walnut Tabletop Frame Vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[5] border-4 border-walnut/80 shadow-[inset_0_0_80px_rgba(20,12,6,0.35)]"
      />

      {screen === 'menu' ? (
        <MainMenu
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          initialRoomCode={initialRoomCode}
          onConsumeInitialRoomCode={handleConsumeInitialRoomCode}
          onOpenRules={() => setRulesOpen(true)}
        />
      ) : screen === 'lobby' ? (
        <OnlineLobby onOpenRules={() => setRulesOpen(true)} />
      ) : (
        <>
          <TopBar
            onOpenPauseMenu={() => setPauseMenuOpen(true)}
            onOpenRules={() => setRulesOpen(true)}
          />
          <div
            className="pointer-events-none fixed right-3 top-[5.2rem] z-20 flex flex-col items-end gap-2 sm:right-4 sm:top-[5.5rem]"
            style={
              isPhoneLandscape
                ? {
                    top: 'calc(max(0.35rem, var(--safe-top)) + 2.95rem)',
                    right: 'max(0.5rem, var(--safe-right))',
                  }
                : undefined
            }
          >
            <SeafarersHud />
            <EventFeedAndCostCard />
          </div>
          <HandAndActions
            onOpenYearOfPlenty={() => setActiveDevModal('year_of_plenty')}
            onOpenMonopoly={() => setActiveDevModal('monopoly')}
          />
          <IncomingTradeBar hidden={pauseMenuOpen} />
          <TradeModal />
          <GameOverlays
            activeDevModal={activeDevModal}
            onCloseDevModal={() => setActiveDevModal(null)}
            pauseMenuOpen={pauseMenuOpen}
            onClosePauseMenu={() => setPauseMenuOpen(false)}
            discardCollapsed={discardCollapsed}
            onSetDiscardCollapsed={setDiscardCollapsed}
            goldPickCollapsed={goldPickCollapsed}
            onSetGoldPickCollapsed={setGoldPickCollapsed}
            victoryCollapsed={victoryCollapsed}
            onSetVictoryCollapsed={setVictoryCollapsed}
            victoryRevealPending={victoryRevealPending}
            onRevealVictoryNow={() => setVictoryRevealPending(false)}
            onOpenRules={() => {
              setPauseMenuOpen(false);
              setRulesOpen(true);
            }}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
          />
          <TurnOrderIntro />
        </>
      )}
      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <OrientationGuard
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
      />
    </main>
  );
}

export default App;
