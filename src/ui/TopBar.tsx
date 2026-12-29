import React from 'react';
import {
  BookOpen,
  Bot,
  Layers,
  LocateFixed,
  Menu,
  Route,
  Shield,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import {
  getLegalActions,
  getPlayerDevCardCount,
  getPlayerResourceCount,
  getVisibleVP,
  isPairedTurnMode,
} from '../engine/rules.ts';
import { getScenarioMeta } from '../engine/seafarersRules.ts';
import { isSeafarersBoardMode, type GameState } from '../engine/types.ts';
import { translate, type I18nKey, type Locale } from '../i18n/index.ts';
import { useGameStore, type GameMode } from '../store/gameStore.ts';
import {
  ArtisanDie,
  ArtisanPanel,
  HeraldicShield,
  PLAYER_COLOR_STYLES,
  PairedMarkerBadge,
  VpBadge,
} from './ArtisanPrimitives.tsx';
import { getPlayerDisplayName } from './MainMenu.tsx';
import { useViewportProfile } from './useMobileLandscape.ts';

interface TopBarProps {
  onOpenPauseMenu: () => void;
  onOpenRules: () => void;
}

function getPhaseText(
  gameState: GameState,
  locale: Locale,
  localPlayerId: number,
  gameMode: GameMode,
): { title: string; hint: string } {
  const playerCount = Math.max(1, gameState.players.length);
  const totalSetupRounds = getScenarioMeta(gameState)?.setupRounds ?? 2;
  const setupRound = Math.min(
    totalSetupRounds,
    Math.floor(gameState.setupStepIndex / playerCount) + 1,
  );
  const isRoundTwo = setupRound >= 2;
  const isFinalSetupRound = setupRound === totalSetupRounds;
  const activePlayer = gameState.players[gameState.currentPlayerIndex];
  const localPendingDiscard = gameState.pendingDiscardPlayerIds.includes(localPlayerId);

  const setupSettlementTitle = () =>
    totalSetupRounds > 2
      ? translate(locale, 'phase.SETUP_SETTLEMENT_ROUND.title', {
          round: setupRound,
          total: totalSetupRounds,
        })
      : translate(
          locale,
          isRoundTwo ? 'phase.SETUP_SETTLEMENT_2.title' : 'phase.SETUP_SETTLEMENT_1.title',
        );

  const setupRoadTitle = () =>
    totalSetupRounds > 2
      ? translate(locale, 'phase.SETUP_ROAD_ROUND.title', {
          round: setupRound,
          total: totalSetupRounds,
        })
      : translate(
          locale,
          isRoundTwo ? 'phase.SETUP_ROAD_2.title' : 'phase.SETUP_ROAD_1.title',
        );

  if (gameState.phase === 'DISCARD') {
    if (localPendingDiscard) {
      return {
        title: translate(locale, 'phase.DISCARD.title'),
        hint: translate(locale, 'phase.DISCARD.hint'),
      };
    }
    const pendingNames = gameState.pendingDiscardPlayerIds
      .map((id) => gameState.players[id])
      .filter(Boolean)
      .map((p) => getPlayerDisplayName(p, locale, localPlayerId, gameMode))
      .join(', ');
    return {
      title: translate(locale, 'phase.DISCARD.title'),
      hint: translate(locale, 'phase.waitingDiscard', { players: pendingNames }),
    };
  }

  const isAdaptedTurn =
    isPairedTurnMode(gameState) &&
    gameState.phase === 'MAIN' &&
    gameState.pairedTurnStage === 'SECOND';

  if (activePlayer && activePlayer.id !== localPlayerId && gameState.phase !== 'GAME_OVER') {
    if (isAdaptedTurn) {
      return {
        title: translate(locale, 'phase.botAdaptedThinking', {
          player: getPlayerDisplayName(activePlayer, locale, localPlayerId, gameMode),
        }),
        hint: translate(
          locale,
          isSeafarersBoardMode(gameState.board.boardMode)
            ? 'paired.seafarersSecondHint'
            : 'phase.MAIN_SECOND.hint',
        ),
      };
    }
    return {
      title: translate(locale, 'phase.botThinking', {
        player: getPlayerDisplayName(activePlayer, locale, localPlayerId, gameMode),
      }),
      hint:
        gameState.phase === 'SETUP_SETTLEMENT'
          ? setupSettlementTitle()
          : gameState.phase === 'SETUP_ROAD'
            ? setupRoadTitle()
            : translate(locale, `phase.${gameState.phase}.title` as I18nKey),
    };
  }

  if (isAdaptedTurn) {
    return {
      title: translate(locale, 'phase.MAIN_SECOND.title'),
      hint: translate(
        locale,
        isSeafarersBoardMode(gameState.board.boardMode)
          ? 'paired.seafarersSecondHint'
          : 'phase.MAIN_SECOND.hint',
      ),
    };
  }

  switch (gameState.phase) {
    case 'SETUP_SETTLEMENT':
      return {
        title: setupSettlementTitle(),
        hint:
          totalSetupRounds > 2
            ? translate(
                locale,
                isFinalSetupRound
                  ? 'phase.SETUP_SETTLEMENT_FINAL.hint'
                  : 'phase.SETUP_SETTLEMENT_ROUND.hint',
                { round: setupRound },
              )
            : translate(
                locale,
                isRoundTwo ? 'phase.SETUP_SETTLEMENT_2.hint' : 'phase.SETUP_SETTLEMENT_1.hint',
              ),
      };
    case 'SETUP_ROAD':
      return {
        title: setupRoadTitle(),
        hint:
          totalSetupRounds > 2
            ? translate(locale, 'phase.SETUP_ROAD_ROUND.hint', { round: setupRound })
            : translate(
                locale,
                isRoundTwo ? 'phase.SETUP_ROAD_2.hint' : 'phase.SETUP_ROAD_1.hint',
              ),
      };
    case 'PLACE_HARBOR': {
      const pendingHarbor = activePlayer?.pendingHarbors?.[0];
      const harborLabel = pendingHarbor
        ? pendingHarbor === 'generic'
          ? '3:1'
          : `${translate(locale, `resource.${pendingHarbor}` as I18nKey)} 2:1`
        : null;
      return {
        title: translate(locale, 'phase.PLACE_HARBOR.title'),
        hint: harborLabel
          ? translate(locale, 'phase.PLACE_HARBOR.hintWithType', { harbor: harborLabel })
          : translate(locale, 'phase.PLACE_HARBOR.hint'),
      };
    }
    default:
      return {
        title: translate(locale, `phase.${gameState.phase}.title` as I18nKey),
        hint: translate(locale, `phase.${gameState.phase}.hint` as I18nKey),
      };
  }
}

export function TopBar({
  onOpenPauseMenu,
  onOpenRules,
}: TopBarProps): React.JSX.Element | null {
  const gameState = useGameStore((s) => s.gameState);
  const gameMode = useGameStore((s) => s.gameMode);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const mpStatus = useGameStore((s) => s.mpStatus);
  const mpError = useGameStore((s) => s.mpError);
  const clearMpError = useGameStore((s) => s.clearMpError);
  const mpRoom = useGameStore((s) => s.mpRoom);
  const locale = useGameStore((s) => s.locale);
  const interactionMode = useGameStore((s) => s.interactionMode);
  const setInteractionMode = useGameStore((s) => s.setInteractionMode);
  const setupEdgeChoice = useGameStore((s) => s.setupEdgeChoice);
  const setSetupEdgeChoice = useGameStore((s) => s.setSetupEdgeChoice);
  const cameraPreset = useGameStore((s) => s.cameraPreset);
  const setCameraPreset = useGameStore((s) => s.setCameraPreset);
  const { isPhoneLandscape } = useViewportProfile();

  if (!gameState) return null;

  const t = (key: I18nKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);

  const opponents = gameState.players.filter((p) => p.id !== localPlayerId);
  const pairedMode = isPairedTurnMode(gameState);
  const activePlayer = gameState.players[gameState.currentPlayerIndex];
  const { title: phaseTitle, hint: phaseHint } = getPhaseText(
    gameState,
    locale,
    localPlayerId,
    gameMode,
  );

  const showRoadShipToggle = (() => {
    if (
      !isSeafarersBoardMode(gameState.board.boardMode) ||
      activePlayer?.id !== localPlayerId ||
      (gameState.phase !== 'SETUP_ROAD' && gameState.phase !== 'ROAD_BUILDING')
    ) {
      return false;
    }
    const actions = getLegalActions(gameState);
    const hasRoad = actions.some((a) => a.type === 'PLACE_SETUP_ROAD' || a.type === 'BUILD_ROAD');
    const hasShip = actions.some((a) => a.type === 'PLACE_SETUP_SHIP' || a.type === 'BUILD_SHIP');
    return hasRoad && hasShip;
  })();

  const isManualBuildMode =
    gameState.phase === 'MAIN' &&
    activePlayer?.id === localPlayerId &&
    (interactionMode === 'build_road' ||
      interactionMode === 'build_ship' ||
      interactionMode === 'build_settlement' ||
      interactionMode === 'build_city');

  const showDicePill =
    gameState.diceRoll !== null &&
    (gameState.phase === 'MAIN' ||
      gameState.phase === 'MOVE_ROBBER' ||
      gameState.phase === 'STEAL' ||
      gameState.phase === 'DISCARD' ||
      gameState.phase === 'ROAD_BUILDING');

  return (
    <header
      className={`pointer-events-none fixed inset-x-0 top-0 z-20 grid grid-cols-[minmax(0,1fr)_minmax(0,auto)_minmax(0,1fr)] items-start ${
        isPhoneLandscape ? 'gap-1.5' : 'gap-2 p-3 sm:gap-3 sm:p-4'
      }`}
      style={
        isPhoneLandscape
          ? {
              paddingTop: 'max(0.35rem, var(--safe-top))',
              paddingLeft: 'max(0.5rem, var(--safe-left))',
              paddingRight: 'max(0.5rem, var(--safe-right))',
            }
          : undefined
      }
    >
      {/* Top-Left: Compact Single-Column Opponent Cards (all modes) */}
      <div
        className={`flex w-max min-w-[8.1rem] max-w-[9.35rem] flex-col items-stretch gap-1 justify-self-start pointer-events-auto ${
          isPhoneLandscape ? 'artisan-scroll max-h-[calc(100dvh-9.6rem)] overflow-y-auto pr-0.5' : ''
        }`}
      >
        {opponents.map((opp) => {
          const colorStyle = PLAYER_COLOR_STYLES[opp.color];
          const isActive =
            gameState.phase !== 'GAME_OVER' && gameState.currentPlayerIndex === opp.id;
          const marker: 1 | 2 | null = !pairedMode
            ? null
            : gameState.primaryPlayerIndex === opp.id
              ? 1
              : gameState.secondaryPlayerIndex === opp.id
                ? 2
                : null;
          const visibleVp = getVisibleVP(gameState, opp.id);
          const vpPercent = Math.min(100, (visibleVp / (gameState.vpToWin ?? 10)) * 100);
          const handCount = getPlayerResourceCount(opp);
          const devCardCount = getPlayerDevCardCount(opp);
          const isDiscardRisk = handCount > 7;
          const roadLen = gameState.longestRoadLengths[opp.id] ?? 0;
          const hasLongestRoad = gameState.longestRoadHolder === opp.id;
          const hasLargestArmy = gameState.largestArmyHolder === opp.id;
          const roomSeat = gameMode === 'online' ? mpRoom?.seats[opp.id] : undefined;

          return (
            <ArtisanPanel
              key={opp.id}
              activeRing={isActive}
              outerClassName="shrink-0 p-[3px]!"
              innerClassName={`relative flex flex-col gap-[0.2rem] px-[0.36rem] py-[0.22rem] transition-colors ${
                isActive ? 'ring-1 ring-gold-bright/70' : ''
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-[2px]"
                  style={{ backgroundColor: colorStyle.accentBar }}
                />
              )}

              {/* Row 1: Heraldic Shield + Name + Forest/Gold VP Badge */}
              <div className="flex items-center justify-between gap-1">
                <div className="flex min-w-0 items-center gap-1">
                  <HeraldicShield
                    color={opp.color}
                    className="h-[0.85rem] w-[0.72rem]"
                  />
                  {marker !== null && (
                    <PairedMarkerBadge
                      marker={marker}
                      active={isActive}
                      title={t(marker === 1 ? 'paired.marker1' : 'paired.marker2')}
                    />
                  )}
                  <span className="truncate font-headline text-[0.72rem] font-bold leading-none text-ink">
                    {getPlayerDisplayName(opp, locale, localPlayerId, gameMode)}
                  </span>
                  {roomSeat && roomSeat.kind === 'human' && (
                    roomSeat.botTakeover ? (
                      <span
                        title={t('mp.botTakeoverBadge')}
                        className="inline-flex shrink-0 text-crimson"
                      >
                        <Bot className="h-2.5 w-2.5" />
                      </span>
                    ) : (
                      <span
                        title={roomSeat.connected ? undefined : t('mp.disconnected')}
                        className={`inline-block h-1.5 w-1.5 shrink-0 rounded-[2px] border border-ink/50 ${
                          roomSeat.connected ? 'bg-res-sheep' : 'bg-gold'
                        }`}
                      />
                    )
                  )}
                </div>

                <VpBadge
                  value={visibleVp}
                  max={gameState.vpToWin ?? 10}
                  title={t('hud.vpShort', { count: visibleVp })}
                  className="px-1 py-[0.08rem] text-[0.556rem]"
                />
              </div>

              {/* Row 2: 4 Tactical Counters (Hand / Unrevealed Dev Cards / Knights / Road) */}
              <div className="flex flex-nowrap items-center gap-[0.15rem] font-mono text-[0.54rem] font-bold tabular-nums">
                <span
                  className={`inline-flex items-center gap-[0.12rem] rounded-sm border px-[0.18rem] py-[0.05rem] ${
                    isDiscardRisk
                      ? 'border-crimson/65 bg-crimson/15 text-crimson'
                      : 'border-gold/45 bg-vellum-deep/70 text-ink'
                  }`}
                  title={t('hud.cardsCount', { count: handCount })}
                >
                  <Layers className="h-[0.58rem] w-[0.58rem] shrink-0" />
                  {handCount}
                </span>

                <span
                  className={`inline-flex items-center gap-[0.12rem] rounded-sm border px-[0.18rem] py-[0.05rem] ${
                    devCardCount > 0
                      ? 'border-forest-mid/55 bg-forest-mid/12 text-forest'
                      : 'border-gold/35 bg-vellum-deep/50 text-ink-soft'
                  }`}
                  title={t('hud.unrevealedDevCards', { count: devCardCount })}
                >
                  <Sparkles className="h-[0.58rem] w-[0.58rem] shrink-0" />
                  {devCardCount}
                </span>

                <span
                  className={`inline-flex items-center gap-[0.12rem] rounded-sm border px-[0.18rem] py-[0.05rem] ${
                    hasLargestArmy
                      ? 'border-gold bg-gold/30 text-gold-ink'
                      : 'border-gold/35 bg-vellum-deep/50 text-ink-soft'
                  }`}
                  title={
                    hasLargestArmy
                      ? `${t('award.largestArmy.name')} (+2)`
                      : t('hud.knightsCount', { count: opp.playedKnights })
                  }
                >
                  <Shield className="h-[0.58rem] w-[0.58rem] shrink-0" />
                  {opp.playedKnights}
                  {hasLargestArmy && <span className="text-[0.46rem] font-extrabold">+2</span>}
                </span>

                <span
                  className={`inline-flex items-center gap-[0.12rem] rounded-sm border px-[0.18rem] py-[0.05rem] ${
                    hasLongestRoad
                      ? 'border-gold bg-gold/30 text-gold-ink'
                      : 'border-gold/35 bg-vellum-deep/50 text-ink-soft'
                  }`}
                  title={
                    hasLongestRoad
                      ? `${t('award.longestRoad.name')} (+2)`
                      : t('hud.roadLength', { count: roadLen })
                  }
                >
                  <Route className="h-[0.58rem] w-[0.58rem] shrink-0" />
                  {roadLen}
                  {hasLongestRoad && <span className="text-[0.46rem] font-extrabold">+2</span>}
                </span>
              </div>

              {/* Subtle VP Progress Strip */}
              <div className="h-[2px] w-full overflow-hidden rounded-xs bg-ink/12">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${vpPercent}%`,
                    backgroundColor: colorStyle.accentBar,
                  }}
                />
              </div>
            </ArtisanPanel>
          );
        })}
      </div>

      {/* Top-Center: Dark Forest Tapestry Phase Banner + Reconnecting Status */}
      <div className="pointer-events-auto flex min-w-0 flex-col items-center gap-1.5">
        {gameMode === 'online' && mpStatus === 'reconnecting' && (
          <div
            role="status"
            className="inline-flex items-center gap-1.5 rounded-sm border border-gold-bright bg-crimson px-2.5 py-1 font-body text-label-sm font-bold text-vellum shadow-md"
          >
            <WifiOff className="h-3.5 w-3.5 animate-pulse" />
            <span>{t('mp.reconnecting')}</span>
          </div>
        )}
        {gameMode === 'online' && mpError && (
          <div
            role="alert"
            className="inline-flex max-w-[20rem] items-center gap-2 rounded-sm border border-gold-bright bg-crimson px-2.5 py-1 font-body text-label-sm font-bold text-vellum shadow-md"
          >
            <span className="truncate">
              {mpError.startsWith('mp.err.') ? t(mpError as I18nKey) : mpError}
            </span>
            <button
              type="button"
              onClick={clearMpError}
              aria-label={t('action.close')}
              className="shrink-0 cursor-pointer rounded-sm p-0.5 text-vellum/90 hover:text-gold-bright"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        <div
          className={`bg-forest-tapestry bevel-gold flex items-center rounded-md border-2 border-gold text-vellum ${
            isPhoneLandscape
              ? 'max-w-[16.5rem] gap-1.5 px-2 py-0.5'
              : 'max-w-[18rem] gap-2 px-2.5 py-1.5 2xl:max-w-[24rem]'
          }`}
        >
          {showDicePill && gameState.diceRoll ? (
            <div className={`flex shrink-0 items-center ${isPhoneLandscape ? 'gap-1' : 'gap-1.5'}`}>
              <ArtisanDie
                value={gameState.diceRoll[0]}
                variant="crimson"
                className={isPhoneLandscape ? 'h-[1.2rem] w-[1.2rem]' : 'h-[1.65rem] w-[1.65rem]'}
              />
              <ArtisanDie
                value={gameState.diceRoll[1]}
                variant="cream"
                className={isPhoneLandscape ? 'h-[1.2rem] w-[1.2rem]' : 'h-[1.65rem] w-[1.65rem]'}
              />
              <span className="rounded-sm border border-gold/50 bg-forest px-1.5 py-0.5 font-mono text-label-sm font-bold text-gold-bright tabular-nums">
                ={gameState.diceRoll[0] + gameState.diceRoll[1]}
              </span>
            </div>
          ) : (
            activePlayer && (
              <div className="flex shrink-0 items-center justify-center rounded-sm border border-gold/50 bg-forest/90 p-1">
                <HeraldicShield
                  color={activePlayer.color}
                  className="h-[1.2rem] w-[1rem]"
                />
              </div>
            )
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              {pairedMode &&
                gameState.phase !== 'SETUP_SETTLEMENT' &&
                gameState.phase !== 'SETUP_ROAD' &&
                gameState.phase !== 'GAME_OVER' && (
                  <PairedMarkerBadge
                    marker={gameState.pairedTurnStage === 'SECOND' ? 2 : 1}
                    active
                    title={t(
                      gameState.pairedTurnStage === 'SECOND'
                        ? 'paired.marker2'
                        : 'paired.marker1',
                    )}
                  />
                )}
              <span
                className={`truncate font-headline font-bold leading-tight text-vellum ${
                  isPhoneLandscape ? 'text-[0.76rem]' : 'text-title-md'
                }`}
              >
                {phaseTitle}
              </span>
            </div>
            <div
              className={`font-body leading-snug text-vellum-deep/85 ${
                isPhoneLandscape ? 'line-clamp-1 text-[0.56rem]' : 'line-clamp-2 text-[0.611rem]'
              }`}
            >
              {phaseHint}
            </div>
          </div>

          {showRoadShipToggle && (
          <div className="flex items-center gap-1 rounded-sm border border-gold bg-forest-tapestry p-1 shadow-md">
            <button
              type="button"
              onClick={() => setSetupEdgeChoice('road')}
              className={`cursor-pointer rounded-sm px-2.5 py-0.5 font-headline text-[0.72rem] font-bold transition-colors ${
                setupEdgeChoice === 'road'
                  ? 'bg-gold text-gold-ink'
                  : 'text-vellum hover:text-gold-bright'
              }`}
            >
              {t('action.placeRoad')}
            </button>
            <button
              type="button"
              onClick={() => setSetupEdgeChoice('ship')}
              className={`cursor-pointer rounded-sm px-2.5 py-0.5 font-headline text-[0.72rem] font-bold transition-colors ${
                setupEdgeChoice === 'ship'
                  ? 'bg-gold text-gold-ink'
                  : 'text-vellum hover:text-gold-bright'
              }`}
            >
              {t('action.placeShip')}
            </button>
          </div>
        )}
        {isManualBuildMode && (
            <button
              type="button"
              onClick={() => setInteractionMode('idle')}
              className="artisan-btn-vellum ml-1 inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-sm px-2 py-1 font-body text-label-sm font-bold"
            >
              <X className="h-3.5 w-3.5" />
              <span>{t('action.cancel')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Top-Right: Reset Camera + Rules Guide + Menu & Settings Trigger */}
      <div className="pointer-events-auto flex items-center gap-1.5 justify-self-end">
        <button
          type="button"
          onClick={() => setCameraPreset(cameraPreset)}
          aria-label={t('controls.resetCameraTooltip')}
          title={t('controls.resetCameraTooltip')}
          className="bg-forest-tapestry bevel-gold flex h-[2.35rem] w-[2.35rem] shrink-0 cursor-pointer items-center justify-center rounded-md border-2 border-gold text-vellum transition-colors hover:border-gold-bright hover:text-gold-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright"
        >
          <LocateFixed className="h-4.5 w-4.5" />
        </button>
        <button
          type="button"
          onClick={onOpenRules}
          aria-label={t('controls.rulesTooltip')}
          title={t('controls.rulesTooltip')}
          className="bg-forest-tapestry bevel-gold flex h-[2.35rem] w-[2.35rem] shrink-0 cursor-pointer items-center justify-center rounded-md border-2 border-gold text-vellum transition-colors hover:border-gold-bright hover:text-gold-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright"
        >
          <BookOpen className="h-4.5 w-4.5" />
        </button>
        <button
          type="button"
          onClick={onOpenPauseMenu}
          aria-label={t('controls.menuTooltip')}
          title={t('controls.menuTooltip')}
          className="bg-forest-tapestry bevel-gold flex h-[2.35rem] w-[2.35rem] shrink-0 cursor-pointer items-center justify-center rounded-md border-2 border-gold text-vellum transition-colors hover:border-gold-bright hover:text-gold-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
}
