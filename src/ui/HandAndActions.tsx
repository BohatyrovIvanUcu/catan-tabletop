import React, { useEffect, useMemo, useState } from 'react';
import {
  Anchor,
  ArrowLeftRight,
  Castle,
  CheckCircle2,
  Dices,
  Hammer,
  Home,
  Route,
  Shield,
  Swords,
  X,
} from 'lucide-react';
import {
  getLegalActions,
  getTotalVP,
  getVisibleVP,
} from '../engine/rules.ts';
import type {
  DevCardType,
  ResourceType,
} from '../engine/types.ts';
import { RESOURCE_TYPES } from '../engine/types.ts';
import { translate, type I18nKey, type Locale } from '../i18n/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { BuildRadialMenu } from './BuildRadialMenu.tsx';
import { getPlayerDisplayName, PLAYER_COLOR_STYLES } from './MainMenu.tsx';
import {
  DevCardStackFace,
  ResourceBadgeIcon,
  ResourceCardFace,
} from './ResourceCardArt.tsx';
import type { ResourceBundle } from '../engine/types.ts';

export interface ResourceCardMeta {
  image: string;
  labelKey: I18nKey;
  accentHex: string;
  pillBg: string;
}

export const RESOURCE_CARD_META: Record<ResourceType, ResourceCardMeta> = {
  lumber: {
    image: '/cards/res_lumber.png',
    labelKey: 'resource.lumber',
    accentHex: '#2F6343',
    pillBg: 'rgba(47, 99, 67, 0.14)',
  },
  brick: {
    image: '/cards/res_brick.png',
    labelKey: 'resource.brick',
    accentHex: '#B95F3C',
    pillBg: 'rgba(185, 95, 60, 0.14)',
  },
  wool: {
    image: '/cards/res_wool.png',
    labelKey: 'resource.wool',
    accentHex: '#6F9F3E',
    pillBg: 'rgba(135, 185, 86, 0.18)',
  },
  grain: {
    image: '/cards/res_grain.png',
    labelKey: 'resource.grain',
    accentHex: '#C8922E',
    pillBg: 'rgba(223, 180, 72, 0.2)',
  },
  ore: {
    image: '/cards/res_ore.png',
    labelKey: 'resource.ore',
    accentHex: '#5A6573',
    pillBg: 'rgba(108, 118, 130, 0.16)',
  },
};

export interface DevCardMeta {
  image: string;
  nameKey: I18nKey;
  descKey: I18nKey;
}

export const DEV_CARD_META: Record<DevCardType, DevCardMeta> = {
  knight: {
    image: '/cards/dev_knight.png',
    nameKey: 'devCard.knight.name',
    descKey: 'devCard.knight.desc',
  },
  victory_point: {
    image: '/cards/dev_victory_point.png',
    nameKey: 'devCard.victoryPoint.name',
    descKey: 'devCard.victoryPoint.desc',
  },
  road_building: {
    image: '/cards/dev_road_building.png',
    nameKey: 'devCard.roadBuilding.name',
    descKey: 'devCard.roadBuilding.desc',
  },
  year_of_plenty: {
    image: '/cards/dev_year_of_plenty.png',
    nameKey: 'devCard.yearOfPlenty.name',
    descKey: 'devCard.yearOfPlenty.desc',
  },
  monopoly: {
    image: '/cards/dev_monopoly.png',
    nameKey: 'devCard.monopoly.name',
    descKey: 'devCard.monopoly.desc',
  },
};

export function ResourceBundlePills({
  bundle,
  locale,
}: {
  bundle: ResourceBundle;
  locale: Locale;
}): React.JSX.Element {
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {RESOURCE_TYPES.filter((r) => bundle[r] > 0).map((r) => {
        const meta = RESOURCE_CARD_META[r];
        return (
          <span
            key={r}
            className="inline-flex items-center gap-1 rounded-md border border-[#D8CBB8]/70 px-1.5 py-0.5 text-[11px] font-bold text-[#2C241E]"
            style={{ backgroundColor: meta.pillBg }}
          >
            <ResourceBadgeIcon resource={r} className="h-4 w-4 rounded-xs" />
            <span className="tabular-nums">
              {bundle[r]} {translate(locale, meta.labelKey)}
            </span>
          </span>
        );
      })}
    </span>
  );
}

interface HandAndActionsProps {
  onOpenYearOfPlenty: () => void;
  onOpenMonopoly: () => void;
}

const FAN_LAYOUTS: Record<number, readonly string[]> = {
  1: ['rotate-0 translate-y-0'],
  2: ['-rotate-3 translate-y-0.5', 'rotate-3 translate-y-0.5'],
  3: ['-rotate-4 translate-y-1', 'rotate-0 translate-y-0', 'rotate-4 translate-y-1'],
  4: [
    '-rotate-5 translate-y-1.5',
    '-rotate-2 translate-y-0.5',
    'rotate-2 translate-y-0.5',
    'rotate-5 translate-y-1.5',
  ],
  5: [
    '-rotate-6 translate-y-2',
    '-rotate-3 translate-y-0.5',
    'rotate-0 translate-y-0',
    'rotate-3 translate-y-0.5',
    'rotate-6 translate-y-2',
  ],
};

function getFanTransform(index: number, total: number): string {
  const layout = FAN_LAYOUTS[total] ?? FAN_LAYOUTS[5];
  return layout[index] ?? 'rotate-0 translate-y-0';
}

export function HandAndActions({
  onOpenYearOfPlenty,
  onOpenMonopoly,
}: HandAndActionsProps): React.JSX.Element | null {
  const gameState = useGameStore((s) => s.gameState);
  const locale = useGameStore((s) => s.locale);
  const interactionMode = useGameStore((s) => s.interactionMode);
  const tradeModalOpen = useGameStore((s) => s.tradeModalOpen);
  const dispatchHumanAction = useGameStore((s) => s.dispatchHumanAction);
  const setInteractionMode = useGameStore((s) => s.setInteractionMode);
  const setTradeModalOpen = useGameStore((s) => s.setTradeModalOpen);

  const [devPopoverOpen, setDevPopoverOpen] = useState(false);
  const [buildMenuOpen, setBuildMenuOpen] = useState(false);

  const human = gameState?.players.find((p) => p.isHuman) ?? null;
  const activePlayer = gameState
    ? gameState.players[gameState.currentPlayerIndex]
    : null;
  const isHumanTurn = Boolean(
    gameState &&
      human &&
      gameState.phase !== 'GAME_OVER' &&
      activePlayer?.id === human.id,
  );

  const legalActions = useMemo(() => {
    if (!gameState || !isHumanTurn) return [];
    return getLegalActions(gameState);
  }, [gameState, isHumanTurn]);

  const humanDevCardCount = human?.devCards.length ?? 0;
  useEffect(() => {
    if (humanDevCardCount === 0) {
      setDevPopoverOpen(false);
    }
  }, [humanDevCardCount]);

  if (!gameState || !human) return null;

  const t = (key: I18nKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);

  const visibleVp = getVisibleVP(gameState, human.id);
  const totalVp = getTotalVP(gameState, human.id);
  const hiddenVp = totalVp - visibleVp;
  const roadLen = gameState.longestRoadLengths[human.id] ?? 0;
  const hasLongestRoad = gameState.longestRoadHolder === human.id;
  const hasLargestArmy = gameState.largestArmyHolder === human.id;
  const colorStyle = PLAYER_COLOR_STYLES[human.color];

  const canBuildRoad = legalActions.some((a) => a.type === 'BUILD_ROAD');
  const canBuildSettlement = legalActions.some((a) => a.type === 'BUILD_SETTLEMENT');
  const canBuildCity = legalActions.some((a) => a.type === 'BUILD_CITY');
  const canBuyDevCard = legalActions.some((a) => a.type === 'BUY_DEV_CARD');
  const canRollDice = legalActions.some((a) => a.type === 'ROLL_DICE');
  const canEndTurn = legalActions.some((a) => a.type === 'END_TURN');
  const canTrade = isHumanTurn && gameState.phase === 'MAIN';

  const canPlayCardType = (cardType: DevCardType): boolean => {
    if (cardType === 'victory_point') return false;
    return legalActions.some(
      (a) => a.type === 'PLAY_DEV_CARD' && a.card === cardType,
    );
  };

  const handlePlayDevCard = (cardType: Exclude<DevCardType, 'victory_point'>) => {
    setDevPopoverOpen(false);
    if (cardType === 'year_of_plenty') {
      onOpenYearOfPlenty();
      return;
    }
    if (cardType === 'monopoly') {
      onOpenMonopoly();
      return;
    }
    dispatchHumanAction({ type: 'PLAY_DEV_CARD', card: cardType });
  };

  const toggleBuildMode = (
    targetMode: 'build_road' | 'build_settlement' | 'build_city',
  ) => {
    if (gameState.phase !== 'MAIN') return;
    setInteractionMode(interactionMode === targetMode ? 'idle' : targetMode);
  };

  const availableBuildCount =
    Number(canBuildRoad) +
    Number(canBuildSettlement) +
    Number(canBuildCity) +
    Number(canBuyDevCard);
  const isManualBuildActive =
    gameState.phase === 'MAIN' &&
    (interactionMode === 'build_road' ||
      interactionMode === 'build_settlement' ||
      interactionMode === 'build_city');
  const buildButtonLabel =
    isManualBuildActive && interactionMode === 'build_road'
      ? t('action.buildRoad')
      : isManualBuildActive && interactionMode === 'build_settlement'
        ? t('action.buildSettlement')
        : isManualBuildActive && interactionMode === 'build_city'
          ? t('action.buildCity')
          : t('action.buildMenu');

  return (
    <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-wrap items-end justify-between gap-3 p-3 sm:p-4">
      {/* Bottom-Left: Human Profile */}
      <div
        className={`paper-glass pointer-events-auto flex max-w-xs items-center gap-3 rounded-2xl px-3.5 py-2.5 transition-all ${
          isHumanTurn ? 'active-turn-ring' : ''
        }`}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="h-3.5 w-3.5 shrink-0 rounded-full border"
              style={{
                backgroundColor: colorStyle.hex,
                borderColor: colorStyle.border,
              }}
            />
            <span className="text-sm font-bold text-[#2C241E]">
              {getPlayerDisplayName(human, locale)}
            </span>
            <span className="tabular-nums rounded-lg bg-[#2C241E] px-2 py-0.5 text-xs font-bold text-[#FCF8F0]">
              {hiddenVp > 0
                ? t('hud.vpWithHidden', { visible: visibleVp, hidden: hiddenVp })
                : t('hud.vpShort', { count: visibleVp })}
            </span>
          </div>

          {/* Piece Supply & Combat/Road Stats */}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-[#5A4E44]">
            <span
              className="inline-flex items-center gap-1 tabular-nums"
              title={t('stock.settlementsLeft', {
                count: human.remainingPieces.settlement,
              })}
            >
              <Home className="h-3 w-3 text-[#6E6155]" />
              {human.remainingPieces.settlement}
            </span>
            <span
              className="inline-flex items-center gap-1 tabular-nums"
              title={t('stock.citiesLeft', { count: human.remainingPieces.city })}
            >
              <Castle className="h-3 w-3 text-[#6E6155]" />
              {human.remainingPieces.city}
            </span>
            <span
              className="inline-flex items-center gap-1 tabular-nums"
              title={t('stock.roadsLeft', { count: human.remainingPieces.road })}
            >
              <Route className="h-3 w-3 text-[#6E6155]" />
              {human.remainingPieces.road}
            </span>
            <span className="text-[#D8CBB8]">|</span>
            <span
              className="inline-flex items-center gap-1 tabular-nums"
              title={t('hud.knightsCount', { count: human.playedKnights })}
            >
              <Shield className="h-3 w-3 text-[#C8433A]" />
              {human.playedKnights}
            </span>
            <span
              className="inline-flex items-center gap-1 tabular-nums"
              title={t('hud.roadLength', { count: roadLen })}
            >
              <Route className="h-3 w-3 text-[#C8922E]" />
              {roadLen}
            </span>
          </div>

          {/* Owned Harbors */}
          {human.ownedHarbors.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {human.ownedHarbors.map((h) => (
                <span
                  key={h}
                  className="inline-flex items-center gap-1 rounded-md border border-[#D8CBB8]/70 bg-[#EFE6D4]/80 px-1.5 py-0.5 text-[10px] font-semibold text-[#5A4E44]"
                >
                  <Anchor className="h-2.5 w-2.5 text-[#2E6DA8]" />
                  {h === 'generic'
                    ? t('hud.harborGeneric')
                    : t('hud.harborResource', { resource: t(`resource.${h}`) })}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Owned Award Medallions */}
        {(hasLongestRoad || hasLargestArmy) && (
          <div className="flex shrink-0 flex-col gap-1">
            {hasLongestRoad && (
              <img
                src="/cards/award_longest_road.png"
                alt={t('award.longestRoad.name')}
                title={t('award.longestRoad.name')}
                className="h-8 w-8 rounded-lg border border-[#C8922E]/70 object-cover shadow-xs"
              />
            )}
            {hasLargestArmy && (
              <img
                src="/cards/award_largest_army.png"
                alt={t('award.largestArmy.name')}
                title={t('award.largestArmy.name')}
                className="h-8 w-8 rounded-lg border border-[#C8922E]/70 object-cover shadow-xs"
              />
            )}
          </div>
        )}
      </div>

      {/* Bottom-Center: Fanned Illustrated Resource Cards + Dev Card Stack (owned only) */}
      {(() => {
        const ownedResources = RESOURCE_TYPES.filter((res) => human.resources[res] > 0);
        const hasDevCards = human.devCards.length > 0;
        if (ownedResources.length === 0 && !hasDevCards) {
          return null;
        }
        return (
          <div className="pointer-events-auto relative mx-auto flex items-end gap-3 sm:gap-4">
            {/* Resource Fan */}
            {ownedResources.length > 0 && (
              <div className="flex items-end -space-x-2 sm:-space-x-1">
                {ownedResources.map((res, index) => {
                  const count = human.resources[res];
                  const meta = RESOURCE_CARD_META[res];
                  return (
                    <div
                      key={res}
                      className={`group relative h-20 w-14 origin-bottom overflow-hidden rounded-xl border-2 border-[#FFF9EE] shadow-md transition-all duration-200 hover:z-20 hover:-translate-y-3 hover:scale-105 hover:rotate-0 sm:h-24 sm:w-18 ${getFanTransform(
                        index,
                        ownedResources.length,
                      )}`}
                      style={{
                        boxShadow: '0 10px 20px -6px rgba(44, 36, 30, 0.36)',
                      }}
                    >
                      <ResourceCardFace resource={res} className="h-full w-full" />

                      {/* Top-right quantity badge */}
                      <span className="tabular-nums absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#2C241E] px-1 text-[11px] font-extrabold text-[#FCF8F0] shadow-xs">
                        {count}
                      </span>

                      {/* Bottom localized label strip */}
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1E1712]/88 via-[#1E1712]/65 to-transparent px-1 pb-1 pt-2.5 text-center">
                        <span className="block truncate text-[10px] font-bold tracking-tight text-[#FFFBF4] sm:text-[11px]">
                          {t(meta.labelKey)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Development Card Stack + Popover */}
            {hasDevCards && (
              <div className="relative">
                {devPopoverOpen && (
                  <div className="paper-modal animate-soft-in absolute bottom-full right-0 z-30 mb-3 w-72 rounded-2xl p-3.5 sm:w-80">
                    <div className="mb-2.5 flex items-center justify-between border-b border-[#D8CBB8]/60 pb-2">
                      <div>
                        <h3 className="text-xs font-bold text-[#2C241E]">
                          {t('hud.devCardsTitle')}
                        </h3>
                        <p className="text-[11px] text-[#6E6155]">
                          {t('hud.devDeckCount', { count: gameState.devDeck.length })}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDevPopoverOpen(false)}
                        aria-label={t('action.close')}
                        className="cursor-pointer rounded-lg p-1 text-[#6E6155] hover:bg-[#EDE2CF] hover:text-[#2C241E]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <ul className="paper-scroll max-h-64 space-y-2 overflow-y-auto pr-1">
                      {human.devCards.map((card, idx) => {
                        const meta = DEV_CARD_META[card.type];
                        const isVp = card.type === 'victory_point';
                        const boughtThisTurn = card.boughtTurn >= gameState.turnNumber;
                        const legal =
                          !isVp && !boughtThisTurn && canPlayCardType(card.type);

                        let hintText: string | null = null;
                        if (!isVp) {
                          if (boughtThisTurn) {
                            hintText = t('hud.devCardBoughtThisTurn');
                          } else if (gameState.devCardPlayedThisTurn && isHumanTurn) {
                            hintText = t('hud.devCardAlreadyPlayed');
                          }
                        }

                        return (
                          <li
                            key={`${card.type}-${card.boughtTurn}-${idx}`}
                            className="flex items-start gap-2.5 rounded-xl border border-[#D8CBB8]/65 bg-[#F8F1E4]/85 p-2"
                          >
                            <img
                              src={meta.image}
                              alt={t(meta.nameKey)}
                              className="h-14 w-11 shrink-0 rounded-lg border border-[#D8CBB8] object-cover"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate text-xs font-bold text-[#2C241E]">
                                  {t(meta.nameKey)}
                                </span>
                                {isVp ? (
                                  <span className="shrink-0 rounded-md bg-[#C8922E]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#8A5D10]">
                                    +{t('hud.vpShort', { count: 1 })}
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={!legal}
                                    onClick={() =>
                                      handlePlayDevCard(
                                        card.type as Exclude<DevCardType, 'victory_point'>,
                                      )
                                    }
                                    className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all ${
                                      legal
                                        ? 'paper-btn-forest cursor-pointer'
                                        : 'cursor-not-allowed border border-[#D8CBB8] bg-[#ECE3D3] text-[#8E8173]'
                                    }`}
                                  >
                                    {t('action.play')}
                                  </button>
                                )}
                              </div>
                              <p className="mt-0.5 text-[10px] leading-snug text-[#6E6155]">
                                {t(meta.descKey)}
                              </p>
                              {hintText && (
                                <p className="mt-1 text-[10px] font-semibold text-[#B95F3C]">
                                  {hintText}
                                </p>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setDevPopoverOpen((v) => !v)}
                  aria-expanded={devPopoverOpen}
                  title={t('hud.devCardsTitle')}
                  className={`group relative h-20 w-14 cursor-pointer overflow-hidden rounded-xl border-2 transition-all duration-200 hover:-translate-y-1.5 sm:h-24 sm:w-18 ${
                    devPopoverOpen
                      ? 'border-[#E5B749] ring-2 ring-[#E5B749]/50'
                      : 'border-[#FFF9EE]'
                  }`}
                  style={{
                    boxShadow: '0 10px 20px -6px rgba(44, 36, 30, 0.34)',
                  }}
                >
                  <DevCardStackFace className="h-full w-full" />
                  <span className="tabular-nums absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#E5B749] px-1 text-[11px] font-extrabold text-[#2C241E] shadow-xs">
                    {human.devCards.length}
                  </span>
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#161F30]/92 via-[#161F30]/72 to-transparent px-1 pb-1 pt-2.5 text-center">
                    <span className="block truncate text-[10px] font-bold text-[#FFFBF4] sm:text-[11px]">
                      {t('hud.devCardsShort')}
                    </span>
                  </div>
                </button>
              </div>
            )}
          </div>
        );
      })()}

      {/* Bottom-Right: Contextual Turn Actions */}
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        {isHumanTurn && gameState.phase === 'PRE_ROLL' ? (
          <div className="paper-glass flex items-center gap-2 rounded-2xl p-2">
            <button
              type="button"
              disabled={!canRollDice}
              onClick={() => dispatchHumanAction({ type: 'ROLL_DICE' })}
              className="paper-btn-primary inline-flex cursor-pointer items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold tracking-wide disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Dices className="h-4 w-4" />
              <span>{t('action.rollDice')}</span>
            </button>
          </div>
        ) : (
          <div className="paper-glass relative flex items-center gap-1.5 rounded-2xl p-1.5">
            {/* Circular radial wheel right-aligned to the action dock */}
            <BuildRadialMenu
              open={buildMenuOpen}
              closeLabel={t('action.close')}
              onClose={() => setBuildMenuOpen(false)}
              items={{
                road: {
                  id: 'road',
                  label: t('action.buildRoad'),
                  costText: t('costs.road'),
                  available: canBuildRoad,
                  active: isManualBuildActive && interactionMode === 'build_road',
                  onSelect: () => toggleBuildMode('build_road'),
                },
                settlement: {
                  id: 'settlement',
                  label: t('action.buildSettlement'),
                  costText: t('costs.settlement'),
                  available: canBuildSettlement,
                  active: isManualBuildActive && interactionMode === 'build_settlement',
                  onSelect: () => toggleBuildMode('build_settlement'),
                },
                city: {
                  id: 'city',
                  label: t('action.buildCity'),
                  costText: t('costs.city'),
                  available: canBuildCity,
                  active: isManualBuildActive && interactionMode === 'build_city',
                  onSelect: () => toggleBuildMode('build_city'),
                },
                dev_card: {
                  id: 'dev_card',
                  label: t('hud.devCardsShort'),
                  costText: t('costs.devCard'),
                  available: canBuyDevCard,
                  active: false,
                  onSelect: () => dispatchHumanAction({ type: 'BUY_DEV_CARD' }),
                },
              }}
            />

            {/* Compact Build trigger */}
            <button
              type="button"
              onClick={() => {
                setDevPopoverOpen(false);
                setBuildMenuOpen((v) => !v);
              }}
              aria-expanded={buildMenuOpen}
              aria-haspopup="menu"
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                isManualBuildActive || buildMenuOpen
                  ? 'paper-btn-forest ring-2 ring-[#2F6343]/35'
                  : availableBuildCount > 0
                    ? 'paper-btn-secondary border-[#2F6343]/45 text-[#2C241E]'
                    : 'paper-btn-secondary text-[#6E6155]'
              }`}
            >
              <Hammer className="h-3.5 w-3.5" />
              <span>{buildButtonLabel}</span>
              {availableBuildCount > 0 && !isManualBuildActive && (
                <span
                  className={`tabular-nums ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-extrabold ${
                    buildMenuOpen
                      ? 'bg-[#FCF8F0]/25 text-[#FCF8F0]'
                      : 'bg-[#2F6343] text-[#FCF8F0]'
                  }`}
                >
                  {availableBuildCount}
                </span>
              )}
            </button>

            {/* Trade */}
            <button
              type="button"
              disabled={!canTrade}
              onClick={() => {
                setBuildMenuOpen(false);
                setTradeModalOpen(!tradeModalOpen);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all ${
                tradeModalOpen
                  ? 'bg-[#2C241E] text-[#FCF8F0]'
                  : canTrade
                    ? 'paper-btn-secondary cursor-pointer'
                    : 'cursor-not-allowed border border-[#D8CBB8]/60 bg-[#EFE6D4]/55 text-[#9C8E7F]'
              }`}
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>{t('action.trade')}</span>
            </button>

            {/* End Turn */}
            <button
              type="button"
              disabled={!canEndTurn}
              onClick={() => {
                setBuildMenuOpen(false);
                dispatchHumanAction({ type: 'END_TURN' });
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                canEndTurn
                  ? 'paper-btn-primary cursor-pointer'
                  : 'cursor-not-allowed border border-[#D8CBB8]/60 bg-[#EFE6D4]/55 text-[#9C8E7F]'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{t('action.endTurn')}</span>
            </button>

            {/* Quick hint badge for road_building */}
            {gameState.phase === 'ROAD_BUILDING' && isHumanTurn && (
              <span className="inline-flex items-center gap-1 rounded-xl bg-[#C8922E]/20 px-2.5 py-1.5 text-xs font-bold text-[#7C520C]">
                <Swords className="h-3.5 w-3.5" />
                {gameState.roadBuildingRemaining}
              </span>
            )}
          </div>
        )}
      </div>
    </footer>
  );
}
