import React, { useEffect, useMemo, useState } from 'react';
import {
  Anchor,
  ArrowLeftRight,
  Castle,
  CheckCircle2,
  Hammer,
  Home,
  Layers,
  Route,
  Sailboat,
  Shield,
  Swords,
  X,
} from 'lucide-react';
import {
  getLegalActions,
  getPlayerResourceCount,
  getTotalVP,
  getVisibleVP,
  isPairedTurnMode,
} from '../engine/rules.ts';
import type {
  DevCardType,
  ResourceType,
} from '../engine/types.ts';
import {
  BUILDING_COSTS,
  PIECE_LIMITS,
  RESOURCE_TYPES,
  SEAFARERS_PIECE_LIMITS,
  WONDER_STAGE_COSTS,
  isSeafarersBoardMode,
} from '../engine/types.ts';
import { translate, type I18nKey, type Locale } from '../i18n/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import {
  ArtisanPanel,
  HeraldicShield,
  PLAYER_COLOR_STYLES,
  PairedMarkerBadge,
  RESOURCE_SQUARE_COLORS,
  VpBadge,
} from './ArtisanPrimitives.tsx';
import { BuildRadialMenu } from './BuildRadialMenu.tsx';
import { getPlayerDisplayName } from './MainMenu.tsx';
import {
  DevCardFace,
  ResourceBadgeIcon,
  ResourceCardFace,
} from './ResourceCardArt.tsx';
import { useViewportProfile } from './useMobileLandscape.ts';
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
        const sq = RESOURCE_SQUARE_COLORS[r];
        return (
          <span
            key={r}
            className="inline-flex items-center gap-1 rounded-sm border border-gold/60 bg-vellum-deep/85 px-1.5 py-0.5 font-body text-[0.611rem] font-bold text-ink"
          >
            <span
              className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[2px] border border-ink/75 p-[1px]"
              style={{ backgroundColor: sq.bg }}
            >
              <ResourceBadgeIcon resource={r} className="h-3.5 w-3.5 rounded-[1px]" />
            </span>
            <span className="font-mono tabular-nums">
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

const DEV_CARD_ORDER: readonly DevCardType[] = [
  'knight',
  'road_building',
  'year_of_plenty',
  'monopoly',
  'victory_point',
];

function getFanTransform(index: number, total: number): string {
  const layout = FAN_LAYOUTS[total] ?? FAN_LAYOUTS[5];
  return layout[index] ?? 'rotate-0 translate-y-0';
}

export function HandAndActions({
  onOpenYearOfPlenty,
  onOpenMonopoly,
}: HandAndActionsProps): React.JSX.Element | null {
  const gameState = useGameStore((s) => s.gameState);
  const gameMode = useGameStore((s) => s.gameMode);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const locale = useGameStore((s) => s.locale);
  const iconOnlyActions = useGameStore((s) => s.actionButtonLabels) === 'icons';
  const interactionMode = useGameStore((s) => s.interactionMode);
  const endTurnCooldown = useGameStore((s) => s.endTurnCooldown);
  const tradeModalOpen = useGameStore((s) => s.tradeModalOpen);
  const stealNotice = useGameStore((s) => s.stealNotice);
  const monopolyNotice = useGameStore((s) => s.monopolyNotice);
  const dispatchHumanAction = useGameStore((s) => s.dispatchHumanAction);
  const setInteractionMode = useGameStore((s) => s.setInteractionMode);
  const selectMoveShipSource = useGameStore((s) => s.selectMoveShipSource);
  const setTradeModalOpen = useGameStore((s) => s.setTradeModalOpen);
  const setWondersDrawerOpen = useGameStore((s) => s.setWondersDrawerOpen);

  const [selectedDevCard, setSelectedDevCard] = useState<DevCardType | null>(null);
  const [buildMenuOpen, setBuildMenuOpen] = useState(false);
  const { isPhoneLandscape } = useViewportProfile();

  const human = gameState?.players[localPlayerId] ?? null;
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

  const selectedDevCardStillOwned = Boolean(
    selectedDevCard && human?.devCards.some((c) => c.type === selectedDevCard),
  );
  useEffect(() => {
    if (selectedDevCard && !selectedDevCardStillOwned) {
      setSelectedDevCard(null);
    }
  }, [selectedDevCard, selectedDevCardStillOwned]);

  useEffect(() => {
    if (gameState?.phase === 'MOVE_ROBBER' || gameState?.phase === 'ROAD_BUILDING') {
      setSelectedDevCard(null);
    }
  }, [gameState?.phase]);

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

  const isSeafarers = isSeafarersBoardMode(gameState.board.boardMode);
  const hasWonders =
    gameState.board.scenarioId === 'wonders_of_catan' &&
    (gameState.board.wonders?.length ?? 0) > 0;
  const myWonder = hasWonders
    ? gameState.board.wonders!.find((w) => w.claimedBy === human.id) ?? null
    : null;
  const canClaimAnyWonder = hasWonders && legalActions.some((a) => a.type === 'CLAIM_WONDER');
  const canBuildMyWonder = Boolean(
    myWonder &&
      legalActions.some(
        (a) => a.type === 'BUILD_WONDER_STAGE' && a.wonderId === myWonder.id,
      ),
  );
  const myWonderCostDots = useMemo(() => {
    if (!myWonder) return [] as ResourceType[];
    const cost = WONDER_STAGE_COSTS[myWonder.id];
    const dots: ResourceType[] = [];
    for (const res of RESOURCE_TYPES) {
      for (let i = 0; i < cost[res]; i++) dots.push(res);
    }
    return dots;
  }, [myWonder]);
  const handCount = getPlayerResourceCount(human);
  const canBuildRoad = legalActions.some((a) => a.type === 'BUILD_ROAD');
  const canBuildShip = isSeafarers && legalActions.some((a) => a.type === 'BUILD_SHIP');
  const canMoveShip = isSeafarers && legalActions.some((a) => a.type === 'MOVE_SHIP');
  const canBuildSettlement = legalActions.some((a) => a.type === 'BUILD_SETTLEMENT');
  const canBuildCity = legalActions.some((a) => a.type === 'BUILD_CITY');
  const canBuyDevCard = legalActions.some((a) => a.type === 'BUY_DEV_CARD');
  const canRollDice = legalActions.some((a) => a.type === 'ROLL_DICE');
  const canEndTurn = legalActions.some((a) => a.type === 'END_TURN');
  const canClickEndTurn = canEndTurn && !endTurnCooldown;
  const canTrade = isHumanTurn && gameState.phase === 'MAIN';
  const isAdaptedTurn =
    isPairedTurnMode(gameState) && gameState.pairedTurnStage === 'SECOND';
  const localPairedMarker: 1 | 2 | null = !isPairedTurnMode(gameState)
    ? null
    : gameState.primaryPlayerIndex === human.id
      ? 1
      : gameState.secondaryPlayerIndex === human.id
        ? 2
        : null;
  const roadLimitReached = human.remainingPieces.road <= 0;
  const shipRemaining = human.remainingPieces.ship ?? SEAFARERS_PIECE_LIMITS.ship;
  const shipsPlaced = Math.max(0, SEAFARERS_PIECE_LIMITS.ship - shipRemaining);
  const shipLimitReached = isSeafarers && shipRemaining <= 0;
  const settlementLimitReached = human.remainingPieces.settlement <= 0;
  const cityLimitReached = human.remainingPieces.city <= 0;
  const devDeckEmpty = (gameState.devDeckCount ?? gameState.devDeck.length) <= 0;
  const vpGoal = gameState.vpToWin ?? 10;
  const isMovingShip =
    interactionMode === 'move_ship_select' || interactionMode === 'move_ship_target';

  const canPlayCardType = (cardType: DevCardType): boolean => {
    if (cardType === 'victory_point') {
      return legalActions.some(
        (a) => a.type === 'PLAY_DEV_CARD' && a.card === 'victory_point',
      );
    }
    return legalActions.some(
      (a) => a.type === 'PLAY_DEV_CARD' && a.card === cardType,
    );
  };

  const handlePlayDevCard = (cardType: DevCardType) => {
    setSelectedDevCard(null);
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
    targetMode: 'build_road' | 'build_ship' | 'build_settlement' | 'build_city',
  ) => {
    if (gameState.phase !== 'MAIN') return;
    setInteractionMode(interactionMode === targetMode ? 'idle' : targetMode);
  };

  const availableBuildCount =
    Number(canBuildRoad) +
    Number(canBuildShip) +
    Number(canBuildSettlement) +
    Number(canBuildCity) +
    Number(canBuyDevCard) +
    Number(canBuildMyWonder || canClaimAnyWonder);
  const isManualBuildActive =
    gameState.phase === 'MAIN' &&
    (interactionMode === 'build_road' ||
      interactionMode === 'build_ship' ||
      interactionMode === 'build_settlement' ||
      interactionMode === 'build_city');
  const buildButtonLabel =
    isManualBuildActive && interactionMode === 'build_road'
      ? t('action.buildRoad')
      : isManualBuildActive && interactionMode === 'build_ship'
        ? t('action.buildShip')
        : isManualBuildActive && interactionMode === 'build_settlement'
          ? t('action.buildSettlement')
          : isManualBuildActive && interactionMode === 'build_city'
            ? t('action.buildCity')
            : t('action.buildMenu');

  return (
    <footer
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-20 grid grid-cols-[auto_minmax(0,1fr)_auto] items-end ${
        isPhoneLandscape ? 'gap-1.5' : 'gap-2 p-3 sm:gap-3 sm:p-4'
      }`}
      style={
        isPhoneLandscape
          ? {
              paddingBottom: 'max(0.35rem, var(--safe-bottom))',
              paddingLeft: 'max(0.5rem, var(--safe-left))',
              paddingRight: 'max(0.5rem, var(--safe-right))',
            }
          : undefined
      }
    >
      {/* Bottom-Left: Human Profile (Compact Cozy Artisan Double-Framed Card) */}
      <ArtisanPanel
        activeRing={isHumanTurn}
        outerClassName={`hud-layer pointer-events-auto justify-self-start w-fit ${
          isPhoneLandscape
            ? 'min-w-[10.5rem] max-w-[16.5rem]'
            : 'min-w-[12.2rem] max-w-[17.5rem]'
        }`}
        innerClassName={`relative flex flex-col overflow-hidden ${
          isPhoneLandscape ? 'gap-0.5 py-1 pl-2 pr-1.5' : 'gap-1.5 py-2 pl-3 pr-2.5'
        }`}
      >
        {/* Crisp left player house color accent bar */}
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-1.5"
          style={{
            backgroundColor: colorStyle.accentBar,
          }}
        />

        {/* Row 1: Heraldic Shield + Name + Forest/Gold VP Badge */}
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <HeraldicShield
              color={human.color}
              className={isPhoneLandscape ? 'h-[1.1rem] w-[0.95rem]' : 'h-[1.35rem] w-[1.15rem]'}
            />
            {localPairedMarker !== null && (
              <PairedMarkerBadge
                marker={localPairedMarker}
                active={isHumanTurn}
                size={isPhoneLandscape ? 'sm' : 'md'}
                title={t(localPairedMarker === 1 ? 'paired.marker1' : 'paired.marker2')}
              />
            )}
            <span
              className={`truncate font-headline font-bold leading-tight text-ink ${
                isPhoneLandscape ? 'text-[0.82rem]' : 'text-[0.944rem]'
              }`}
            >
              {getPlayerDisplayName(human, locale, localPlayerId, gameMode)}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <VpBadge
              value={totalVp}
              max={vpGoal}
              title={
                hiddenVp > 0
                  ? t('hud.vpWithHidden', { visible: visibleVp, hidden: hiddenVp })
                  : t('hud.vpShort', { count: visibleVp })
              }
              className="px-2 py-0.5 text-mono-num"
            />
            {hiddenVp > 0 && (
              <span
                className="rounded-sm border border-gold bg-gold/25 px-1.5 py-0.5 font-mono text-[0.556rem] font-bold text-gold-ink tabular-nums"
                title={t('hud.vpWithHidden', { visible: visibleVp, hidden: hiddenVp })}
              >
                +{hiddenVp}
              </span>
            )}
          </div>
        </div>

        {/* VP Progress Bar */}
        <div className="h-[4px] w-full overflow-hidden rounded-xs bg-ink/12">
          <div
            className="h-full transition-all duration-300"
            style={{
              width: `${Math.min(100, (totalVp / vpGoal) * 100)}%`,
              backgroundColor: colorStyle.accentBar,
            }}
          />
        </div>

        {/* Row 2: 2-Column Compact Body (Left: Knights/Road + Harbors, Right: 2x2 Piece Stock) */}
        <div
          className={`flex items-stretch justify-between font-mono text-[0.611rem] font-bold tabular-nums ${
            isPhoneLandscape ? 'gap-1.5' : 'gap-2'
          }`}
        >
          <div className="flex min-w-0 shrink-0 flex-col justify-between gap-1">
            <div className="flex items-center gap-1">
              <span
                className={`inline-flex items-center gap-1 rounded-sm border py-0.5 ${
                  isPhoneLandscape ? 'px-1' : 'px-1.5'
                } ${
                  handCount > 7
                    ? 'border-crimson/65 bg-crimson/15 text-crimson'
                    : 'border-gold/50 bg-vellum-deep/80 text-ink'
                }`}
                title={t('hud.cardsCount', { count: handCount })}
              >
                <Layers className="h-3 w-3 shrink-0" />
                {handCount}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-sm border py-0.5 ${
                  isPhoneLandscape ? 'px-1' : 'px-1.5'
                } ${
                  hasLargestArmy
                    ? 'border-gold bg-gold/30 text-gold-ink'
                    : 'border-gold/50 bg-vellum-deep/80 text-ink'
                }`}
                title={
                  hasLargestArmy
                    ? `${t('award.largestArmy.name')} (+2)`
                    : t('hud.knightsCount', { count: human.playedKnights })
                }
              >
                <Shield className="h-3 w-3 shrink-0 text-crimson" />
                {human.playedKnights}
                {hasLargestArmy && <span className="text-[0.5rem] font-extrabold">+2</span>}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-sm border py-0.5 ${
                  isPhoneLandscape ? 'px-1' : 'px-1.5'
                } ${
                  hasLongestRoad
                    ? 'border-gold bg-gold/30 text-gold-ink'
                    : 'border-gold/50 bg-vellum-deep/80 text-ink'
                }`}
                title={
                  hasLongestRoad
                    ? `${t('award.longestRoad.name')} (+2)`
                    : t('hud.roadLength', { count: roadLen })
                }
              >
                <Route className="h-3 w-3 shrink-0 text-gold" />
                {roadLen}
                {hasLongestRoad && <span className="text-[0.5rem] font-extrabold">+2</span>}
              </span>
            </div>

            {(human.ownedHarbors.length > 0 || (human.pendingHarbors?.length ?? 0) > 0) && (
              <div className="flex flex-wrap items-center gap-1">
                {human.ownedHarbors.map((h) => (
                  <span
                    key={h}
                    className="inline-flex items-center gap-0.5 rounded-sm border border-gold/55 bg-vellum-deep/85 px-1.5 py-0.5 font-mono text-[0.556rem] font-bold text-ink tabular-nums"
                  >
                    {h === 'generic' ? (
                      <>
                        <Anchor className="h-3 w-3 text-player-blue" />
                        <span>3:1</span>
                      </>
                    ) : (
                      <>
                        <ResourceBadgeIcon resource={h} className="h-3.5 w-3.5 rounded-[2px]" />
                        <span>2:1</span>
                      </>
                    )}
                  </span>
                ))}
                {(human.pendingHarbors ?? []).map((h, idx) => (
                  <span
                    key={`pending-${h}-${idx}`}
                    title={t('hud.pendingHarborHeld')}
                    className="inline-flex items-center gap-0.5 rounded-sm border border-dashed border-player-blue bg-player-blue/15 px-1.5 py-0.5 font-mono text-[0.556rem] font-bold text-player-blue tabular-nums"
                  >
                    {h === 'generic' ? (
                      <>
                        <Anchor className="h-3 w-3 text-player-blue" />
                        <span>3:1</span>
                      </>
                    ) : (
                      <>
                        <ResourceBadgeIcon resource={h} className="h-3.5 w-3.5 rounded-[2px]" />
                        <span>2:1</span>
                      </>
                    )}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div
            className={`grid shrink-0 grid-cols-2 items-center gap-y-0.5 rounded-sm border border-gold/45 bg-vellum-deep/70 font-semibold text-ink-soft ${
              isPhoneLandscape ? 'gap-x-1.5 px-1.5 py-0.5' : 'gap-x-2 px-2 py-1'
            }`}
          >
            <span
              className="inline-flex items-center gap-0.5"
              title={t('stock.settlementsLeft', {
                count: 5 - human.remainingPieces.settlement,
              })}
            >
              <Home className="h-3 w-3 text-ink-soft" />
              {5 - human.remainingPieces.settlement}
            </span>
            <span
              className="inline-flex items-center gap-0.5"
              title={t('stock.citiesLeft', { count: 4 - human.remainingPieces.city })}
            >
              <Castle className="h-3 w-3 text-ink-soft" />
              {4 - human.remainingPieces.city}
            </span>
            <span
              className="inline-flex items-center gap-0.5"
              title={t('stock.roadsLeft', { count: 15 - human.remainingPieces.road })}
            >
              <Route className="h-3 w-3 text-ink-soft" />
              {15 - human.remainingPieces.road}
            </span>
            {isSeafarers && (
              <span
                className="inline-flex items-center gap-0.5"
                title={t('stock.shipsLeft', { count: shipsPlaced })}
              >
                <Sailboat className="h-3 w-3 text-player-blue" />
                {shipsPlaced}
              </span>
            )}
          </div>
        </div>
      </ArtisanPanel>

      {/* Bottom-Center: Fanned Illustrated Resource Cards + Dev Cards Fan (owned only) */}
      {(() => {
        const ownedResources = RESOURCE_TYPES.filter((res) => human.resources[res] > 0);
        const ownedDevGroups = DEV_CARD_ORDER.map((type) => {
          const cards = human.devCards.filter((c) => c.type === type);
          const hasMature = cards.some((c) => c.boughtTurn < gameState.turnNumber);
          const isVp = type === 'victory_point';
          const canPlayVpAsWarship = isVp && canPlayCardType('victory_point');
          const legal = canPlayVpAsWarship || (!isVp && hasMature && canPlayCardType(type));
          return { type, count: cards.length, hasMature, isVp, legal };
        }).filter((g) => g.count > 0);

        if (ownedResources.length === 0 && ownedDevGroups.length === 0) {
          return <div />;
        }

        const totalCardsShown = ownedResources.length + ownedDevGroups.length;
        const fanOverlapClass = isPhoneLandscape
          ? totalCardsShown >= 7
            ? '-space-x-2.5'
            : '-space-x-1.5'
          : totalCardsShown >= 7
            ? '-space-x-3 sm:-space-x-2'
            : '-space-x-2 sm:-space-x-1';
        const cardSizeClass = isPhoneLandscape
          ? totalCardsShown >= 7
            ? 'h-[4.55rem] w-[3.3rem]'
            : 'h-[5.1rem] w-[3.7rem]'
          : 'h-20 w-14 sm:h-24 sm:w-18';
        const activeDevGroup =
          selectedDevCard !== null
            ? ownedDevGroups.find((g) => g.type === selectedDevCard) ?? null
            : null;

        let activeDevHint: string | null = null;
        if (activeDevGroup && !activeDevGroup.isVp && !activeDevGroup.legal) {
          if (!activeDevGroup.hasMature) {
            activeDevHint = t('hud.devCardBoughtThisTurn');
          } else if (!isHumanTurn) {
            activeDevHint = t('hud.devCardOnlyYourTurn');
          } else if (gameState.devCardPlayedThisTurn) {
            activeDevHint = t('hud.devCardAlreadyPlayed');
          } else if (activeDevGroup.type !== 'knight' && gameState.phase === 'PRE_ROLL') {
            activeDevHint = t('hud.devCardOnlyAfterRoll');
          }
        }

        return (
          <div
            className={`hud-layer pointer-events-auto relative mx-auto flex items-end justify-self-center ${
              isPhoneLandscape ? 'gap-1.5' : 'gap-2.5 sm:gap-3.5'
            }`}
          >
            {/* Main Resource Cards Fan */}
            {ownedResources.length > 0 && (
              <div className={`flex items-end ${fanOverlapClass}`}>
                {ownedResources.map((res, index) => {
                  const count = human.resources[res];
                  const meta = RESOURCE_CARD_META[res];
                  const isStealHighlighted = Boolean(
                    (stealNotice?.isHumanThief && stealNotice.resource === res) ||
                      (monopolyNotice?.isLocalPlayer &&
                        monopolyNotice.totalStolen > 0 &&
                        monopolyNotice.resource === res),
                  );
                  return (
                    <div
                      key={res}
                      className={`group relative shrink-0 hover:z-20 ${cardSizeClass} ${
                        isStealHighlighted ? 'z-10' : ''
                      }`}
                    >
                      <div
                        className={`pointer-events-none relative h-full w-full origin-bottom overflow-hidden border-2 shadow-md transition-[transform,box-shadow,border-color] duration-150 ease-out group-hover:-translate-y-3 group-hover:scale-105 group-hover:rotate-0 ${
                          isPhoneLandscape ? 'rounded-lg' : 'rounded-xl'
                        } ${getFanTransform(
                          index,
                          ownedResources.length,
                        )} ${
                          isStealHighlighted
                            ? '-translate-y-2.5 border-[#F4C74E] ring-3 ring-[#F4C74E]/65'
                            : 'border-[#FFF9EE]'
                        }`}
                        style={{
                          boxShadow: isStealHighlighted
                            ? '0 14px 26px -4px rgba(200, 146, 46, 0.52)'
                            : '0 10px 20px -6px rgba(44, 36, 30, 0.36)',
                        }}
                      >
                        <ResourceCardFace resource={res} className="h-full w-full" />

                        {/* Top-right quantity badge */}
                        <span
                          className={`tabular-nums absolute flex items-center justify-center rounded-full bg-[#2C241E] font-extrabold text-[#FCF8F0] shadow-xs ${
                            isPhoneLandscape
                              ? 'right-1 top-1 h-[1.15rem] min-w-[1.15rem] px-1 text-[0.58rem]'
                              : 'right-1 top-1 h-5 min-w-5 px-1 text-[0.611rem]'
                          }`}
                        >
                          {count}
                        </span>

                        {/* Bottom localized label strip */}
                        <div
                          className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1E1712]/88 via-[#1E1712]/65 to-transparent text-center ${
                            isPhoneLandscape ? 'px-0.5 pb-0.5 pt-2' : 'px-1 pb-1 pt-2.5'
                          }`}
                        >
                          <span
                            className={`block truncate font-bold tracking-tight text-[#FFFBF4] ${
                              isPhoneLandscape ? 'text-[0.54rem]' : 'text-[0.556rem] sm:text-[0.611rem]'
                            }`}
                          >
                            {t(meta.labelKey)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Subtle visual separator between resources and development cards */}
            {ownedResources.length > 0 && ownedDevGroups.length > 0 && (
              <div
                aria-hidden="true"
                className={`w-px shrink-0 rounded-full bg-[#FFF9EE]/45 shadow-xs ${
                  isPhoneLandscape ? 'mb-2.5 h-12' : 'mb-3 h-14'
                }`}
              />
            )}

            {/* Development Cards Fan (matching deck right beside resources) */}
            {ownedDevGroups.length > 0 && (
              <div className="relative flex items-end">
                {/* Compact single-card inspector / play popover above dev fan */}
                {activeDevGroup && (
                  <ArtisanPanel
                    outerClassName={`animate-soft-in absolute bottom-full left-1/2 z-30 mb-3 -translate-x-1/2 ${
                      isPhoneLandscape ? 'w-[min(16rem,calc(100vw-2rem))]' : 'w-64'
                    }`}
                    innerClassName={isPhoneLandscape ? 'p-2.5' : 'p-3'}
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="h-14 w-11 shrink-0 overflow-hidden rounded-sm border border-gold/75 shadow-xs">
                        <DevCardFace type={activeDevGroup.type} className="h-full w-full" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-1.5">
                          <h3 className="font-headline text-title-md font-bold leading-tight text-ink">
                            {t(DEV_CARD_META[activeDevGroup.type].nameKey)}
                            {activeDevGroup.count > 1 && (
                              <span className="ml-1 font-mono text-[0.667rem] font-bold text-ink-soft">
                                ×{activeDevGroup.count}
                              </span>
                            )}
                          </h3>
                          <button
                            type="button"
                            onClick={() => setSelectedDevCard(null)}
                            aria-label={t('action.close')}
                            className="-mr-1 -mt-1 cursor-pointer rounded-sm p-1 text-ink-soft hover:bg-vellum-deep hover:text-ink"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="mt-1 font-body text-[0.611rem] leading-snug text-ink-soft">
                          {t(DEV_CARD_META[activeDevGroup.type].descKey)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-end gap-2">
                      {activeDevGroup.isVp && !activeDevGroup.legal ? (
                        <span className="rounded-sm border border-gold bg-gold/25 px-2 py-1 font-mono text-[0.611rem] font-bold text-gold-ink tabular-nums">
                          +{t('hud.vpShort', { count: activeDevGroup.count })}
                        </span>
                      ) : activeDevGroup.legal ? (
                        <button
                          type="button"
                          onClick={() => handlePlayDevCard(activeDevGroup.type)}
                          className="artisan-btn-forest w-full cursor-pointer rounded-sm py-1.5 font-headline text-title-md font-bold"
                        >
                          {t('action.play')}
                        </button>
                      ) : (
                        activeDevHint && (
                          <p className="w-full rounded-sm border border-crimson/35 bg-crimson/10 px-2 py-1 text-center font-body text-[0.583rem] font-bold text-crimson">
                            {activeDevHint}
                          </p>
                        )
                      )}
                    </div>
                  </ArtisanPanel>
                )}

                <div className={`flex items-end ${fanOverlapClass}`}>
                  {ownedDevGroups.map((group, index) => {
                    const meta = DEV_CARD_META[group.type];
                    const isSelected = selectedDevCard === group.type;
                    return (
                      <button
                        key={group.type}
                        type="button"
                        onClick={() => {
                          setBuildMenuOpen(false);
                          setSelectedDevCard((curr) =>
                            curr === group.type ? null : group.type,
                          );
                        }}
                        aria-expanded={isSelected}
                        title={t(meta.nameKey)}
                        className={`group relative shrink-0 cursor-pointer text-left hover:z-20 focus-visible:z-20 ${cardSizeClass} ${
                          isPhoneLandscape ? 'rounded-lg' : 'rounded-xl'
                        } ${isSelected ? 'z-20' : ''}`}
                      >
                        <div
                          className={`pointer-events-none relative h-full w-full origin-bottom overflow-hidden border-2 shadow-md transition-[transform,box-shadow,border-color] duration-150 ease-out group-hover:-translate-y-3 group-hover:scale-105 group-hover:rotate-0 ${
                            isPhoneLandscape ? 'rounded-lg' : 'rounded-xl'
                          } ${getFanTransform(
                            index,
                            ownedDevGroups.length,
                          )} ${
                            isSelected
                              ? '-translate-y-2.5 rotate-0 border-[#F4C74E] ring-3 ring-[#F4C74E]/65'
                              : group.legal
                                ? 'border-[#F4C74E] ring-2 ring-[#F4C74E]/55'
                                : 'border-[#FFF9EE]/90'
                          }`}
                          style={{
                            boxShadow:
                              group.legal || isSelected
                                ? '0 12px 24px -5px rgba(200, 146, 46, 0.50)'
                                : '0 10px 20px -6px rgba(44, 36, 30, 0.36)',
                          }}
                        >
                          <DevCardFace type={group.type} className="h-full w-full" />

                          {/* Top-right golden quantity badge */}
                          <span
                            className={`tabular-nums absolute flex items-center justify-center rounded-full bg-[#E5B749] font-extrabold text-[#2C241E] shadow-xs ${
                              isPhoneLandscape
                                ? 'right-1 top-1 h-[1.15rem] min-w-[1.15rem] px-1 text-[0.58rem]'
                                : 'right-1 top-1 h-5 min-w-5 px-1 text-[0.611rem]'
                            }`}
                          >
                            {group.count}
                          </span>

                          {/* Bottom localized label strip */}
                          <div
                            className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1A1412]/92 via-[#1A1412]/70 to-transparent text-center ${
                              isPhoneLandscape ? 'px-0.5 pb-0.5 pt-2' : 'px-1 pb-1 pt-2.5'
                            }`}
                          >
                            <span
                              className={`block truncate font-bold tracking-tight text-[#FFFBF4] ${
                                isPhoneLandscape ? 'text-[0.51rem]' : 'text-[0.528rem] sm:text-[0.583rem]'
                              }`}
                            >
                              {t(meta.nameKey)}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Bottom-Right: Contextual Turn Actions (Cozy Artisan Forest Dock) */}
      <div className="hud-layer pointer-events-auto flex flex-col items-end gap-2 justify-self-end">
        {isHumanTurn && gameState.phase === 'PRE_ROLL' ? (
          <div className="bg-forest-tapestry bevel-gold rounded-md border-2 border-gold p-gutter-xs">
            <button
              type="button"
              disabled={!canRollDice}
              onClick={() => dispatchHumanAction({ type: 'ROLL_DICE' })}
              aria-label={t('action.rollDice')}
              title={t('action.rollDice')}
              className={`artisan-btn-crimson group flex cursor-pointer items-center justify-center rounded-sm transition-transform hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 ${
                isPhoneLandscape ? 'h-13 w-13' : 'h-16 w-16'
              }`}
            >
              <svg
                viewBox="0 0 56 56"
                className={`drop-shadow-sm transition-transform duration-200 group-hover:rotate-6 ${
                  isPhoneLandscape ? 'h-9 w-9' : 'h-11 w-11'
                }`}
                aria-hidden="true"
              >
                {/* Back Warm Gold-Cream Die */}
                <g transform="translate(27 7) rotate(14)">
                  <rect
                    x="0"
                    y="0"
                    width="22"
                    height="22"
                    rx="3.5"
                    fill="#EED59F"
                    stroke="#241912"
                    strokeWidth="1.9"
                  />
                  <circle cx="6.2" cy="6.2" r="2.0" fill="#241912" />
                  <circle cx="15.8" cy="6.2" r="2.0" fill="#241912" />
                  <circle cx="11" cy="11" r="2.0" fill="#241912" />
                  <circle cx="6.2" cy="15.8" r="2.0" fill="#241912" />
                  <circle cx="15.8" cy="15.8" r="2.0" fill="#241912" />
                </g>
                {/* Front Parchment Die */}
                <g transform="translate(6 22) rotate(-10)">
                  <rect
                    x="0"
                    y="0"
                    width="26"
                    height="26"
                    rx="4"
                    fill="#FAF1DE"
                    stroke="#241912"
                    strokeWidth="2.0"
                  />
                  <circle cx="7.5" cy="7.5" r="2.4" fill="#8C231D" />
                  <circle cx="18.5" cy="7.5" r="2.4" fill="#8C231D" />
                  <circle cx="7.5" cy="18.5" r="2.4" fill="#8C231D" />
                  <circle cx="18.5" cy="18.5" r="2.4" fill="#8C231D" />
                </g>
              </svg>
            </button>
          </div>
        ) : (
          <div className="bg-forest-tapestry bevel-gold relative flex items-center gap-1.5 rounded-md border-2 border-gold p-gutter-xs">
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
                  costNode: (
                    <ResourceBundlePills bundle={BUILDING_COSTS.road} locale={locale} />
                  ),
                  limitBadge: roadLimitReached ? t('build.limitBadge') : undefined,
                  limitHint: roadLimitReached
                    ? t('build.limitReachedHint', {
                        built: PIECE_LIMITS.road,
                        max: PIECE_LIMITS.road,
                      })
                    : undefined,
                  available: canBuildRoad,
                  active: isManualBuildActive && interactionMode === 'build_road',
                  onSelect: () => toggleBuildMode('build_road'),
                },
                ...(isSeafarers
                  ? {
                      ship: {
                        id: 'ship' as const,
                        label: t('action.buildShip'),
                        costText: t('costs.ship'),
                        costNode: (
                          <ResourceBundlePills bundle={BUILDING_COSTS.ship} locale={locale} />
                        ),
                        limitBadge: shipLimitReached ? t('build.limitBadge') : undefined,
                        limitHint: shipLimitReached
                          ? t('build.limitReachedHint', {
                              built: SEAFARERS_PIECE_LIMITS.ship,
                              max: SEAFARERS_PIECE_LIMITS.ship,
                            })
                          : undefined,
                        available: canBuildShip,
                        active: isManualBuildActive && interactionMode === 'build_ship',
                        onSelect: () => toggleBuildMode('build_ship'),
                      },
                    }
                  : {}),
                ...(hasWonders
                  ? {
                      wonder: myWonder
                        ? {
                            id: 'wonder' as const,
                            label: t(`wonder.${myWonder.id}.name` as I18nKey),
                            costText: '',
                            costDots: myWonderCostDots,
                            costNode: (
                              <ResourceBundlePills
                                bundle={WONDER_STAGE_COSTS[myWonder.id]}
                                locale={locale}
                              />
                            ),
                            limitBadge: myWonder.stage >= 4 ? '4/4' : undefined,
                            limitHint:
                              myWonder.stage >= 4 ? t('wonder.completed') : undefined,
                            available: canBuildMyWonder,
                            active: false,
                            onSelect: () =>
                              dispatchHumanAction({
                                type: 'BUILD_WONDER_STAGE',
                                wonderId: myWonder.id,
                              }),
                          }
                        : {
                            id: 'wonder' as const,
                            label: t('action.buildWonder'),
                            costText: t('wonder.chooseHint'),
                            costDots: [],
                            actionBadge: t('wonder.chooseBadge'),
                            available: isHumanTurn && gameState.phase === 'MAIN',
                            active: false,
                            onSelect: () => setWondersDrawerOpen(true),
                          },
                    }
                  : {}),
                settlement: {
                  id: 'settlement',
                  label: t('action.buildSettlement'),
                  costText: t('costs.settlement'),
                  costNode: (
                    <ResourceBundlePills
                      bundle={BUILDING_COSTS.settlement}
                      locale={locale}
                    />
                  ),
                  limitBadge: settlementLimitReached ? t('build.limitBadge') : undefined,
                  limitHint: settlementLimitReached
                    ? t('build.limitReachedHint', {
                        built: PIECE_LIMITS.settlement,
                        max: PIECE_LIMITS.settlement,
                      })
                    : undefined,
                  available: canBuildSettlement,
                  active: isManualBuildActive && interactionMode === 'build_settlement',
                  onSelect: () => toggleBuildMode('build_settlement'),
                },
                city: {
                  id: 'city',
                  label: t('action.buildCity'),
                  costText: t('costs.city'),
                  costNode: (
                    <ResourceBundlePills bundle={BUILDING_COSTS.city} locale={locale} />
                  ),
                  limitBadge: cityLimitReached ? t('build.limitBadge') : undefined,
                  limitHint: cityLimitReached
                    ? t('build.limitReachedHint', {
                        built: PIECE_LIMITS.city,
                        max: PIECE_LIMITS.city,
                      })
                    : undefined,
                  available: canBuildCity,
                  active: isManualBuildActive && interactionMode === 'build_city',
                  onSelect: () => toggleBuildMode('build_city'),
                },
                dev_card: {
                  id: 'dev_card',
                  label: t('hud.devCardsShort'),
                  costText: t('costs.devCard'),
                  costNode: (
                    <ResourceBundlePills
                      bundle={BUILDING_COSTS.dev_card}
                      locale={locale}
                    />
                  ),
                  limitBadge: devDeckEmpty ? t('build.deckEmptyBadge') : undefined,
                  limitHint: devDeckEmpty ? t('build.deckEmptyHint') : undefined,
                  available: canBuyDevCard,
                  active: false,
                  onSelect: () => {
                    dispatchHumanAction({ type: 'BUY_DEV_CARD' });
                    if (gameMode === 'offline') {
                      const curr = useGameStore.getState();
                      const updatedHuman = curr.gameState?.players[curr.localPlayerId];
                      const lastDrawn = updatedHuman?.devCards[updatedHuman.devCards.length - 1];
                      if (lastDrawn) {
                        setSelectedDevCard(lastDrawn.type);
                      }
                    }
                  },
                },
              }}
            />

            {/* Compact Build trigger */}
            <button
              type="button"
              onClick={() => {
                setSelectedDevCard(null);
                setBuildMenuOpen((v) => !v);
              }}
              aria-expanded={buildMenuOpen}
              aria-haspopup="menu"
              aria-label={buildButtonLabel}
              title={buildButtonLabel}
              className={`relative inline-flex cursor-pointer items-center justify-center rounded-sm font-headline text-title-md font-bold transition-all ${
                iconOnlyActions
                  ? isPhoneLandscape
                    ? 'h-[2.65rem] w-[2.65rem] p-0'
                    : 'h-10 w-10 p-0'
                  : 'gap-1.5 px-3 py-2'
              } ${
                isManualBuildActive || buildMenuOpen
                  ? 'artisan-btn-forest ring-1 ring-gold-bright/70'
                  : availableBuildCount > 0
                    ? 'artisan-btn-vellum text-ink'
                    : 'artisan-btn-vellum text-ink-soft'
              }`}
            >
              <Hammer className={iconOnlyActions ? 'h-4.5 w-4.5' : 'h-3.5 w-3.5'} />
              {!iconOnlyActions && <span className="whitespace-nowrap">{buildButtonLabel}</span>}
              {availableBuildCount > 0 && !isManualBuildActive && (
                <span
                  className={`inline-flex items-center justify-center rounded-sm border font-mono text-[0.556rem] font-bold leading-none tabular-nums ${
                    iconOnlyActions
                      ? 'absolute -right-1 -top-1 h-4 min-w-4 px-0.5 shadow-xs'
                      : 'ml-0.5 h-[1.1rem] min-w-[1.1rem] px-1'
                  } ${
                    buildMenuOpen
                      ? 'border-gold-bright/70 bg-gold text-gold-ink'
                      : 'border-gold/70 bg-forest text-gold-bright'
                  }`}
                >
                  {availableBuildCount}
                </span>
              )}
            </button>

            {/* Seafarers: Move Ship action */}
            {isSeafarers && (canMoveShip || isMovingShip) && (
              <button
                type="button"
                onClick={() => {
                  setBuildMenuOpen(false);
                  if (isMovingShip) {
                    selectMoveShipSource(null);
                  } else {
                    setInteractionMode('move_ship_select');
                  }
                }}
                aria-label={t(
                  isMovingShip ? 'action.cancelMoveShipTooltip' : 'action.moveShipTooltip',
                )}
                title={t(
                  isMovingShip ? 'action.cancelMoveShipTooltip' : 'action.moveShipTooltip',
                )}
                className={`inline-flex cursor-pointer items-center justify-center rounded-sm font-headline text-title-md font-bold transition-all ${
                  iconOnlyActions
                    ? isPhoneLandscape
                      ? 'h-[2.65rem] w-[2.65rem] p-0'
                      : 'h-10 w-10 p-0'
                    : 'gap-1.5 px-2.5 py-2'
                } ${
                  isMovingShip
                    ? 'artisan-btn-forest ring-1 ring-gold-bright/70'
                    : 'artisan-btn-vellum text-ink'
                }`}
              >
                <Sailboat className={iconOnlyActions ? 'h-4.5 w-4.5' : 'h-3.5 w-3.5'} />
                {!iconOnlyActions && (
                  <span className="whitespace-nowrap">
                    {t(isMovingShip ? 'action.cancelMoveShip' : 'action.moveShip')}
                  </span>
                )}
              </button>
            )}

            {/* Trade */}
            <button
              type="button"
              disabled={!canTrade}
              onClick={() => {
                setBuildMenuOpen(false);
                setTradeModalOpen(!tradeModalOpen);
              }}
              aria-label={t(isAdaptedTurn ? 'action.tradeBankOnly' : 'action.trade')}
              title={t(isAdaptedTurn ? 'action.tradeBankOnly' : 'action.trade')}
              className={`inline-flex items-center justify-center rounded-sm font-headline text-title-md font-bold transition-all ${
                iconOnlyActions
                  ? isPhoneLandscape
                    ? 'h-[2.65rem] w-[2.65rem] p-0'
                    : 'h-10 w-10 p-0'
                  : 'gap-1.5 px-3 py-2'
              } ${
                tradeModalOpen
                  ? 'artisan-btn-forest ring-1 ring-gold-bright/70'
                  : canTrade
                    ? 'artisan-btn-vellum cursor-pointer'
                    : 'cursor-not-allowed border border-gold/40 bg-vellum-deep/60 text-ink-soft/75'
              }`}
            >
              <ArrowLeftRight className={iconOnlyActions ? 'h-4.5 w-4.5' : 'h-3.5 w-3.5'} />
              {!iconOnlyActions && (
                <span className="whitespace-nowrap">
                  {t(isAdaptedTurn ? 'action.tradeBankOnly' : 'action.trade')}
                </span>
              )}
            </button>

            {/* End Turn */}
            <button
              type="button"
              disabled={!canClickEndTurn}
              onClick={() => {
                setBuildMenuOpen(false);
                dispatchHumanAction({ type: 'END_TURN' });
              }}
              aria-label={t('action.endTurn')}
              title={
                endTurnCooldown && canEndTurn
                  ? t('action.endTurnWait')
                  : t('action.endTurn')
              }
              className={`inline-flex items-center justify-center rounded-sm font-headline text-title-md font-bold transition-all ${
                iconOnlyActions
                  ? isPhoneLandscape
                    ? 'h-[2.65rem] w-[2.65rem] p-0'
                    : 'h-10 w-10 p-0'
                  : 'gap-1.5 px-3.5 py-2'
              } ${
                canClickEndTurn
                  ? 'artisan-btn-crimson cursor-pointer'
                  : 'cursor-not-allowed border border-gold/40 bg-vellum-deep/60 text-ink-soft/75'
              }`}
            >
              <CheckCircle2 className={iconOnlyActions ? 'h-4.5 w-4.5' : 'h-3.5 w-3.5'} />
              {!iconOnlyActions && (
                <span className="whitespace-nowrap">{t('action.endTurn')}</span>
              )}
            </button>

            {/* Quick hint badge for road_building */}
            {gameState.phase === 'ROAD_BUILDING' && isHumanTurn && (
              <span className="inline-flex items-center gap-1 rounded-sm border border-gold bg-gold/25 px-2 py-1.5 font-mono text-label-sm font-bold text-gold-bright tabular-nums">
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
