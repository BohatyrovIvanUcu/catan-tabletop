import React from 'react';
import {
  Layers,
  Menu,
  Route,
  Shield,
  Sparkles,
  X,
} from 'lucide-react';
import { getTotalResourceCount, getVisibleVP } from '../engine/rules.ts';
import type { GameState } from '../engine/types.ts';
import { translate, type I18nKey, type Locale } from '../i18n/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import {
  ArtisanDie,
  ArtisanPanel,
  HeraldicShield,
  PLAYER_COLOR_STYLES,
  VpBadge,
} from './ArtisanPrimitives.tsx';
import { getPlayerDisplayName } from './MainMenu.tsx';

interface TopBarProps {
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
  onOpenPauseMenu,
}: TopBarProps): React.JSX.Element | null {
  const gameState = useGameStore((s) => s.gameState);
  const locale = useGameStore((s) => s.locale);
  const interactionMode = useGameStore((s) => s.interactionMode);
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
    <header className="pointer-events-none fixed inset-x-0 top-0 z-20 grid grid-cols-[minmax(0,1fr)_minmax(0,auto)_minmax(0,1fr)] items-start gap-2 p-3 sm:gap-3 sm:p-4">
      {/* Top-Left: Separate Double-Framed Opponent Cards (always 2-column corner cluster) */}
      <div className="pointer-events-auto grid w-max grid-cols-2 items-start gap-1.5 justify-self-start">
        {opponents.map((bot) => {
          const colorStyle = PLAYER_COLOR_STYLES[bot.color];
          const isActive =
            gameState.phase !== 'GAME_OVER' && gameState.currentPlayerIndex === bot.id;
          const visibleVp = getVisibleVP(gameState, bot.id);
          const vpPercent = Math.min(100, (visibleVp / 10) * 100);
          const handCount = getTotalResourceCount(bot.resources);
          const devCardCount = bot.devCards.length;
          const isDiscardRisk = handCount > 7;
          const roadLen = gameState.longestRoadLengths[bot.id] ?? 0;
          const hasLongestRoad = gameState.longestRoadHolder === bot.id;
          const hasLargestArmy = gameState.largestArmyHolder === bot.id;

          return (
            <ArtisanPanel
              key={bot.id}
              activeRing={isActive}
              outerClassName="shrink-0"
              innerClassName={`relative flex flex-col gap-1 px-[0.42rem] py-[0.34rem] transition-colors ${
                isActive ? 'ring-1 ring-gold-bright/70' : ''
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-[3px]"
                  style={{ backgroundColor: colorStyle.accentBar }}
                />
              )}

              {/* Row 1: Heraldic Shield + Name + Forest/Gold VP Badge */}
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex min-w-0 items-center gap-1">
                  <HeraldicShield
                    color={bot.color}
                    className="h-[1rem] w-[0.85rem]"
                  />
                  <span className="truncate font-headline text-[0.8rem] font-bold leading-tight text-ink">
                    {getPlayerDisplayName(bot, locale)}
                  </span>
                </div>

                <VpBadge
                  value={visibleVp}
                  title={t('hud.vpShort', { count: visibleVp })}
                  className="px-1.25 py-[0.15rem] text-[0.611rem]"
                />
              </div>

              <div className="h-px w-full bg-gold/35" aria-hidden="true" />

              {/* Row 2: 4 Tactical Counters (Hand / Unrevealed Dev Cards / Knights / Road) */}
              <div className="flex items-center gap-[0.2rem] font-mono text-[0.583rem] font-bold tabular-nums">
                <span
                  className={`inline-flex items-center gap-[0.15rem] rounded-sm border px-[0.22rem] py-[0.1rem] ${
                    isDiscardRisk
                      ? 'border-crimson/65 bg-crimson/15 text-crimson'
                      : 'border-gold/45 bg-vellum-deep/70 text-ink'
                  }`}
                  title={t('hud.cardsCount', { count: handCount })}
                >
                  <Layers className="h-2.5 w-2.5 shrink-0" />
                  {handCount}
                </span>

                <span
                  className={`inline-flex items-center gap-[0.15rem] rounded-sm border px-[0.22rem] py-[0.1rem] ${
                    devCardCount > 0
                      ? 'border-forest-mid/55 bg-forest-mid/12 text-forest'
                      : 'border-gold/35 bg-vellum-deep/50 text-ink-soft'
                  }`}
                  title={t('hud.unrevealedDevCards', { count: devCardCount })}
                >
                  <Sparkles className="h-2.5 w-2.5 shrink-0" />
                  {devCardCount}
                </span>

                <span
                  className={`inline-flex items-center gap-[0.15rem] rounded-sm border px-[0.22rem] py-[0.1rem] ${
                    hasLargestArmy
                      ? 'border-gold bg-gold/30 text-gold-ink'
                      : 'border-gold/35 bg-vellum-deep/50 text-ink-soft'
                  }`}
                  title={
                    hasLargestArmy
                      ? `${t('award.largestArmy.name')} (+2)`
                      : t('hud.knightsCount', { count: bot.playedKnights })
                  }
                >
                  <Shield className="h-2.5 w-2.5 shrink-0" />
                  {bot.playedKnights}
                  {hasLargestArmy && <span className="text-[0.5rem] font-extrabold">+2</span>}
                </span>

                <span
                  className={`inline-flex items-center gap-[0.15rem] rounded-sm border px-[0.22rem] py-[0.1rem] ${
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
                  <Route className="h-2.5 w-2.5 shrink-0" />
                  {roadLen}
                  {hasLongestRoad && <span className="text-[0.5rem] font-extrabold">+2</span>}
                </span>
              </div>

              {/* Subtle VP Progress Strip */}
              <div className="h-[3px] w-full overflow-hidden rounded-xs bg-ink/12">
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

      {/* Top-Center: Dark Forest Tapestry Phase Banner */}
      <div className="pointer-events-auto flex min-w-0 justify-center">
        <div className="bg-forest-tapestry bevel-gold flex max-w-[18rem] items-center gap-2 rounded-md border-2 border-gold px-2.5 py-1.5 text-vellum 2xl:max-w-[24rem]">
          {showDicePill && gameState.diceRoll ? (
            <div className="flex shrink-0 items-center gap-1.5">
              <ArtisanDie
                value={gameState.diceRoll[0]}
                variant="crimson"
                className="h-[1.65rem] w-[1.65rem]"
              />
              <ArtisanDie
                value={gameState.diceRoll[1]}
                variant="cream"
                className="h-[1.65rem] w-[1.65rem]"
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
            <div className="truncate font-headline text-title-md font-bold leading-tight text-vellum">
              {phaseTitle}
            </div>
            <div className="line-clamp-2 font-body text-[0.611rem] leading-snug text-vellum-deep/85">
              {phaseHint}
            </div>
          </div>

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

      {/* Top-Right: Clean Single Menu & Settings Trigger */}
      <button
        type="button"
        onClick={onOpenPauseMenu}
        aria-label={t('controls.menuTooltip')}
        title={t('controls.menuTooltip')}
        className="bg-forest-tapestry bevel-gold pointer-events-auto flex h-[2.35rem] w-[2.35rem] shrink-0 cursor-pointer items-center justify-center justify-self-end rounded-md border-2 border-gold text-vellum transition-colors hover:border-gold-bright hover:text-gold-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright"
      >
        <Menu className="h-5 w-5" />
      </button>
    </header>
  );
}
