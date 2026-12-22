import React from 'react';
import {
  Camera,
  Gauge,
  Layers,
  Maximize2,
  Menu,
  Minimize2,
  Route,
  Shield,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getTotalResourceCount, getVisibleVP } from '../engine/rules.ts';
import type { GameState } from '../engine/types.ts';
import { translate, type I18nKey, type Locale } from '../i18n/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { getPlayerDisplayName, PLAYER_COLOR_STYLES } from './MainMenu.tsx';

interface TopBarProps {
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onOpenPauseMenu: () => void;
}

function getPhaseText(
  gameState: GameState,
  locale: Locale,
): { title: string; hint: string } {
  const isRoundTwo = gameState.setupStepIndex >= gameState.players.length;
  const activePlayer = gameState.players[gameState.currentPlayerIndex];
  const humanPendingDiscard = gameState.pendingDiscardPlayerIds.some(
    (id) => gameState.players[id]?.isHuman,
  );

  if (gameState.phase === 'DISCARD' && humanPendingDiscard) {
    return {
      title: translate(locale, 'phase.DISCARD.title'),
      hint: translate(locale, 'phase.DISCARD.hint'),
    };
  }

  if (activePlayer && !activePlayer.isHuman && gameState.phase !== 'GAME_OVER') {
    return {
      title: translate(locale, 'phase.botThinking', {
        player: getPlayerDisplayName(activePlayer, locale),
      }),
      hint:
        gameState.phase === 'SETUP_SETTLEMENT'
          ? translate(
              locale,
              isRoundTwo ? 'phase.SETUP_SETTLEMENT_2.title' : 'phase.SETUP_SETTLEMENT_1.title',
            )
          : gameState.phase === 'SETUP_ROAD'
            ? translate(
                locale,
                isRoundTwo ? 'phase.SETUP_ROAD_2.title' : 'phase.SETUP_ROAD_1.title',
              )
            : translate(locale, `phase.${gameState.phase}.title` as I18nKey),
    };
  }

  switch (gameState.phase) {
    case 'SETUP_SETTLEMENT':
      return {
        title: translate(
          locale,
          isRoundTwo ? 'phase.SETUP_SETTLEMENT_2.title' : 'phase.SETUP_SETTLEMENT_1.title',
        ),
        hint: translate(
          locale,
          isRoundTwo ? 'phase.SETUP_SETTLEMENT_2.hint' : 'phase.SETUP_SETTLEMENT_1.hint',
        ),
      };
    case 'SETUP_ROAD':
      return {
        title: translate(
          locale,
          isRoundTwo ? 'phase.SETUP_ROAD_2.title' : 'phase.SETUP_ROAD_1.title',
        ),
        hint: translate(
          locale,
          isRoundTwo ? 'phase.SETUP_ROAD_2.hint' : 'phase.SETUP_ROAD_1.hint',
        ),
      };
    default:
      return {
        title: translate(locale, `phase.${gameState.phase}.title` as I18nKey),
        hint: translate(locale, `phase.${gameState.phase}.hint` as I18nKey),
      };
  }
}

export function TopBar({
  isFullscreen,
  onToggleFullscreen,
  onOpenPauseMenu,
}: TopBarProps): React.JSX.Element | null {
  const gameState = useGameStore((s) => s.gameState);
  const locale = useGameStore((s) => s.locale);
  const cameraPreset = useGameStore((s) => s.cameraPreset);
  const botSpeed = useGameStore((s) => s.botSpeed);
  const muted = useGameStore((s) => s.muted);
  const interactionMode = useGameStore((s) => s.interactionMode);
  const setCameraPreset = useGameStore((s) => s.setCameraPreset);
  const setBotSpeed = useGameStore((s) => s.setBotSpeed);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const setLocale = useGameStore((s) => s.setLocale);
  const setInteractionMode = useGameStore((s) => s.setInteractionMode);

  if (!gameState) return null;

  const t = (key: I18nKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);

  const opponents = gameState.players.filter((p) => !p.isHuman);
  const activePlayer = gameState.players[gameState.currentPlayerIndex];
  const { title: phaseTitle, hint: phaseHint } = getPhaseText(gameState, locale);

  const isManualBuildMode =
    gameState.phase === 'MAIN' &&
    activePlayer?.isHuman &&
    (interactionMode === 'build_road' ||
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
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-2 p-3 sm:p-4">
      {/* Top-Left: Unified Opponents Scoreboard Panel */}
      <div className="paper-glass pointer-events-auto inline-flex items-stretch divide-x divide-[#D8CBB8]/65 overflow-hidden rounded-2xl">
        {opponents.map((bot) => {
          const colorStyle = PLAYER_COLOR_STYLES[bot.color];
          const isActive =
            gameState.phase !== 'GAME_OVER' && gameState.currentPlayerIndex === bot.id;
          const visibleVp = getVisibleVP(gameState, bot.id);
          const handCount = getTotalResourceCount(bot.resources);
          const roadLen = gameState.longestRoadLengths[bot.id] ?? 0;
          const hasLongestRoad = gameState.longestRoadHolder === bot.id;
          const hasLargestArmy = gameState.largestArmyHolder === bot.id;

          return (
            <div
              key={bot.id}
              className={`relative flex items-center gap-2 px-3 py-2 transition-colors ${
                isActive ? 'bg-[#EFE3CA]/80' : 'bg-transparent'
              }`}
            >
              {isActive && (
                <span
                  className="absolute inset-x-0 top-0 h-[3px]"
                  style={{ backgroundColor: colorStyle.hex }}
                />
              )}
              <span
                className="h-3 w-3 shrink-0 rounded-full border"
                style={{
                  backgroundColor: colorStyle.hex,
                  borderColor: colorStyle.border,
                }}
              />

              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-bold text-[#2C241E]">
                    {getPlayerDisplayName(bot, locale)}
                  </span>
                  <span className="tabular-nums rounded-md bg-[#2C241E]/10 px-1.5 py-0.5 text-[11px] font-bold text-[#2C241E]">
                    {t('hud.vpShort', { count: visibleVp })}
                  </span>
                </div>

                <div className="mt-0.5 flex items-center gap-2 text-[11px] font-medium text-[#6E6155]">
                  <span
                    className="inline-flex items-center gap-0.5 tabular-nums"
                    title={t('hud.cardsCount', { count: handCount })}
                  >
                    <Layers className="h-3 w-3" />
                    {handCount}
                  </span>
                  <span
                    className="inline-flex items-center gap-0.5 tabular-nums"
                    title={t('hud.knightsCount', { count: bot.playedKnights })}
                  >
                    <Shield className="h-3 w-3" />
                    {bot.playedKnights}
                  </span>
                  <span
                    className="inline-flex items-center gap-0.5 tabular-nums"
                    title={t('hud.roadLength', { count: roadLen })}
                  >
                    <Route className="h-3 w-3" />
                    {roadLen}
                  </span>
                </div>
              </div>

              {(hasLongestRoad || hasLargestArmy) && (
                <div className="flex items-center gap-1 pl-0.5">
                  {hasLongestRoad && (
                    <img
                      src="/cards/award_longest_road.png"
                      alt={t('award.longestRoad.name')}
                      title={t('award.longestRoad.name')}
                      className="h-6 w-6 rounded-md border border-[#C8922E]/60 object-cover shadow-xs"
                    />
                  )}
                  {hasLargestArmy && (
                    <img
                      src="/cards/award_largest_army.png"
                      alt={t('award.largestArmy.name')}
                      title={t('award.largestArmy.name')}
                      className="h-6 w-6 rounded-md border border-[#C8922E]/60 object-cover shadow-xs"
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Top-Center: Phase Prompt Banner */}
      <div className="pointer-events-auto order-3 mx-auto flex max-w-md items-center gap-2.5 lg:order-2">
        <div className="paper-pill flex items-center gap-2.5 rounded-2xl px-3.5 py-2">
          {activePlayer && (
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full border"
              style={{
                backgroundColor: PLAYER_COLOR_STYLES[activePlayer.color].hex,
                borderColor: PLAYER_COLOR_STYLES[activePlayer.color].border,
              }}
            />
          )}
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-[#2C241E]">
              {phaseTitle}
            </div>
            <div className="truncate text-[11px] text-[#6E6155]">{phaseHint}</div>
          </div>

          {showDicePill && gameState.diceRoll && (
            <div className="ml-1 flex shrink-0 items-center gap-1 rounded-xl border border-[#D8CBB8] bg-[#F7EFE0]/90 px-2 py-1 text-xs font-bold tabular-nums">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#C8433A] text-[11px] text-white">
                {gameState.diceRoll[0]}
              </span>
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#E0A938] text-[11px] text-[#2C241E]">
                {gameState.diceRoll[1]}
              </span>
              <span className="pl-0.5 text-[#2C241E]">
                = {gameState.diceRoll[0] + gameState.diceRoll[1]}
              </span>
            </div>
          )}

          {isManualBuildMode && (
            <button
              type="button"
              onClick={() => setInteractionMode('idle')}
              className="paper-btn-secondary ml-1 inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-semibold"
            >
              <X className="h-3.5 w-3.5" />
              <span>{t('action.cancel')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Top-Right: Unified Quick Controls Panel */}
      <div className="paper-glass pointer-events-auto order-2 inline-flex items-center gap-1 rounded-2xl p-1 text-xs font-semibold lg:order-3">
        {/* Camera Preset */}
        <div
          title={t('controls.cameraTooltip')}
          className="inline-flex items-center gap-0.5"
        >
          <Camera className="mx-1.5 h-3.5 w-3.5 text-[#6E6155]" />
          <button
            type="button"
            onClick={() => setCameraPreset('table45')}
            className={`cursor-pointer rounded-xl px-2 py-1.5 transition-colors ${
              cameraPreset === 'table45'
                ? 'bg-[#2C241E] text-[#FCF8F0]'
                : 'text-[#6E6155] hover:bg-[#EFE5D2]/80 hover:text-[#2C241E]'
            }`}
          >
            {t('controls.cameraTable')}
          </button>
          <button
            type="button"
            onClick={() => setCameraPreset('top')}
            className={`cursor-pointer rounded-xl px-2 py-1.5 transition-colors ${
              cameraPreset === 'top'
                ? 'bg-[#2C241E] text-[#FCF8F0]'
                : 'text-[#6E6155] hover:bg-[#EFE5D2]/80 hover:text-[#2C241E]'
            }`}
          >
            {t('controls.cameraTop')}
          </button>
        </div>

        <span className="h-5 w-px bg-[#D8CBB8]/75" aria-hidden="true" />

        {/* Bot Speed */}
        <div
          title={t('controls.speedTooltip')}
          className="inline-flex items-center gap-0.5 tabular-nums"
        >
          <Gauge className="mx-1 h-3.5 w-3.5 text-[#6E6155]" />
          {([1, 2] as const).map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => setBotSpeed(spd)}
              className={`cursor-pointer rounded-xl px-2 py-1.5 transition-colors ${
                botSpeed === spd
                  ? 'bg-[#2C241E] text-[#FCF8F0]'
                  : 'text-[#6E6155] hover:bg-[#EFE5D2]/80 hover:text-[#2C241E]'
              }`}
            >
              {spd === 1 ? t('controls.speed1x') : t('controls.speed2x')}
            </button>
          ))}
        </div>

        <span className="h-5 w-px bg-[#D8CBB8]/75" aria-hidden="true" />

        {/* Mute */}
        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? t('controls.unmuteTooltip') : t('controls.muteTooltip')}
          title={muted ? t('controls.unmuteTooltip') : t('controls.muteTooltip')}
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-xl text-[#2C241E] transition-colors hover:bg-[#EFE5D2]/80"
        >
          {muted ? <VolumeX className="h-4 w-4 text-[#C8433A]" /> : <Volume2 className="h-4 w-4" />}
        </button>

        {/* Language */}
        <button
          type="button"
          onClick={() => setLocale(locale === 'ua' ? 'en' : 'ua')}
          title={t('controls.languageTooltip')}
          className="h-7 cursor-pointer rounded-xl px-2 text-xs font-bold uppercase text-[#2C241E] transition-colors hover:bg-[#EFE5D2]/80"
        >
          {locale}
        </button>

        {/* Fullscreen */}
        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={
            isFullscreen ? t('controls.fullscreenExit') : t('controls.fullscreenEnter')
          }
          title={
            isFullscreen ? t('controls.fullscreenExit') : t('controls.fullscreenEnter')
          }
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-xl text-[#2C241E] transition-colors hover:bg-[#EFE5D2]/80"
        >
          {isFullscreen ? (
            <Minimize2 className="h-3.5 w-3.5" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" />
          )}
        </button>

        {/* Pause / Menu */}
        <button
          type="button"
          onClick={onOpenPauseMenu}
          aria-label={t('controls.menuTooltip')}
          title={t('controls.menuTooltip')}
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-xl text-[#2C241E] transition-colors hover:bg-[#EFE5D2]/80"
        >
          <Menu className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
}
