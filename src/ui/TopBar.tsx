import React from 'react';
import {
  Camera,
  Crown,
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
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 p-3 sm:gap-3 sm:p-4">
      {/* Top-Left: Unified Opponents Scoreboard Panel */}
      <div className="paper-glass pointer-events-auto inline-flex items-stretch divide-x divide-[#D8CBB8]/70 overflow-hidden rounded-2xl">
        {opponents.map((bot, botIdx) => {
          const colorStyle = PLAYER_COLOR_STYLES[bot.color];
          const isActive =
            gameState.phase !== 'GAME_OVER' && gameState.currentPlayerIndex === bot.id;
          const visibleVp = getVisibleVP(gameState, bot.id);
          const vpPercent = Math.min(100, (visibleVp / 10) * 100);
          const handCount = getTotalResourceCount(bot.resources);
          const isDiscardRisk = handCount > 7;
          const roadLen = gameState.longestRoadLengths[bot.id] ?? 0;
          const hasLongestRoad = gameState.longestRoadHolder === bot.id;
          const hasLargestArmy = gameState.largestArmyHolder === bot.id;

          return (
            <div
              key={bot.id}
              className={`relative flex flex-col justify-between gap-1.5 px-2.5 py-2 transition-colors ${
                isActive ? 'bg-[#F4E6C9]/90' : 'bg-transparent'
              }`}
            >
              {isActive && (
                <span
                  className="absolute inset-x-0 top-0 h-[3.5px]"
                  style={{ backgroundColor: colorStyle.hex }}
                />
              )}

              {/* Row 1: Color Crest + Name + Hero VP */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border text-[11px] font-black shadow-xs ${
                      bot.color === 'white' ? 'text-[#2C241E]' : 'text-[#FFFDF9]'
                    }`}
                    style={{
                      backgroundColor: colorStyle.hex,
                      borderColor: colorStyle.border,
                    }}
                  >
                    {botIdx + 1}
                  </span>
                  <span className="truncate text-xs font-extrabold text-[#2C241E]">
                    {getPlayerDisplayName(bot, locale)}
                  </span>
                </div>

                <div
                  className="tabular-nums inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#2C241E] px-1.5 py-0.5 text-xs font-extrabold text-[#FCF8F0] shadow-xs"
                  title={t('hud.vpShort', { count: visibleVp })}
                >
                  <Crown className="h-3 w-3 text-[#F2C95D]" />
                  <span>{visibleVp}</span>
                  <span className="text-[10px] font-semibold text-[#D8CBB8]/80">/10</span>
                </div>
              </div>

              {/* Row 2: High-Contrast Tactical Chips (Hand / Knights / Road) */}
              <div className="flex items-center gap-1 text-[11px] font-bold">
                <span
                  className={`tabular-nums inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 ${
                    isDiscardRisk
                      ? 'border-[#C8433A]/45 bg-[#C8433A]/15 text-[#9A2F27]'
                      : 'border-[#D8CBB8]/75 bg-[#F4ECDC]/85 text-[#4A3F36]'
                  }`}
                  title={t('hud.cardsCount', { count: handCount })}
                >
                  <Layers className="h-3 w-3 shrink-0" />
                  {handCount}
                </span>

                <span
                  className={`tabular-nums inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 ${
                    hasLargestArmy
                      ? 'border-[#C8922E]/70 bg-[#DFB448]/28 text-[#7C520C]'
                      : 'border-[#D8CBB8]/60 bg-[#F7F1E4]/70 text-[#6E6155]'
                  }`}
                  title={
                    hasLargestArmy
                      ? `${t('award.largestArmy.name')} (+2)`
                      : t('hud.knightsCount', { count: bot.playedKnights })
                  }
                >
                  <Shield className="h-3 w-3 shrink-0" />
                  {bot.playedKnights}
                  {hasLargestArmy && <span className="text-[9px] font-black">+2</span>}
                </span>

                <span
                  className={`tabular-nums inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 ${
                    hasLongestRoad
                      ? 'border-[#C8922E]/70 bg-[#DFB448]/28 text-[#7C520C]'
                      : 'border-[#D8CBB8]/60 bg-[#F7F1E4]/70 text-[#6E6155]'
                  }`}
                  title={
                    hasLongestRoad
                      ? `${t('award.longestRoad.name')} (+2)`
                      : t('hud.roadLength', { count: roadLen })
                  }
                >
                  <Route className="h-3 w-3 shrink-0" />
                  {roadLen}
                  {hasLongestRoad && <span className="text-[9px] font-black">+2</span>}
                </span>
              </div>

              {/* VP Progress Strip */}
              <div className="h-1 w-full overflow-hidden rounded-full bg-[#2C241E]/10">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${vpPercent}%`,
                    backgroundColor:
                      bot.color === 'white' ? '#8C7D6B' : colorStyle.hex,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Top-Center: Phase Prompt Banner */}
      <div className="pointer-events-auto flex min-w-0 justify-center">
        <div className="paper-pill flex max-w-full items-center gap-2.5 rounded-2xl px-3.5 py-2">
          {activePlayer && (
            <span
              className="h-3 w-3 shrink-0 rounded-full border shadow-xs"
              style={{
                backgroundColor: PLAYER_COLOR_STYLES[activePlayer.color].hex,
                borderColor: PLAYER_COLOR_STYLES[activePlayer.color].border,
              }}
            />
          )}
          <div className="min-w-0">
            <div className="truncate text-xs font-extrabold text-[#2C241E]">
              {phaseTitle}
            </div>
            <div className="line-clamp-2 text-[11px] leading-snug text-[#5A4E44]">
              {phaseHint}
            </div>
          </div>

          {showDicePill && gameState.diceRoll && (
            <div className="ml-0.5 flex shrink-0 items-center gap-1 rounded-xl border border-[#D8CBB8] bg-[#F7EFE0]/95 px-2 py-1 text-xs font-extrabold tabular-nums shadow-xs">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#C8433A] text-[11px] font-black text-white shadow-xs">
                {gameState.diceRoll[0]}
              </span>
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#E5B83B] text-[11px] font-black text-[#2C241E] shadow-xs">
                {gameState.diceRoll[1]}
              </span>
              <span className="pl-0.5 text-xs font-black text-[#2C241E]">
                = {gameState.diceRoll[0] + gameState.diceRoll[1]}
              </span>
            </div>
          )}

          {isManualBuildMode && (
            <button
              type="button"
              onClick={() => setInteractionMode('idle')}
              className="paper-btn-secondary ml-0.5 inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-2 py-1 text-xs font-semibold"
            >
              <X className="h-3.5 w-3.5" />
              <span>{t('action.cancel')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Top-Right: Unified Quick Controls Panel */}
      <div className="paper-glass pointer-events-auto inline-flex shrink-0 items-center gap-0.5 justify-self-end rounded-2xl p-1 text-xs font-semibold">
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
