import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Bot,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Eye,
  Home,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Settings,
  Shield,
  Swords,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  getLegalActions,
  getPlayerResourceCount,
  getTotalResourceCount,
  getTotalVP,
} from '../engine/rules.ts';
import {
  BUILDING_COSTS,
  RESOURCE_TYPES,
  isSeafarersBoardMode,
  type ResourceBundle,
  type ResourceType,
} from '../engine/types.ts';
import { translate, type I18nKey } from '../i18n/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import {
  ArtisanPanel,
  GoldDivider,
  HeraldicShield,
  PLAYER_COLOR_STYLES,
  RESOURCE_SQUARE_COLORS,
} from './ArtisanPrimitives.tsx';
import { RESOURCE_CARD_META, ResourceBundlePills } from './HandAndActions.tsx';
import { DevCardFace, ResourceBadgeIcon, ResourceCardFace } from './ResourceCardArt.tsx';
import {
  createMatchSeed,
  getPlayerDisplayName,
} from './MainMenu.tsx';
import { SettingsPanel } from './SettingsPanel.tsx';
import { VictoryStatsPanel } from './VictoryStatsPanel.tsx';
import { useViewportProfile } from './useMobileLandscape.ts';

export const VICTORY_REVEAL_DELAY_MS = 3000;

interface GameOverlaysProps {
  activeDevModal: 'year_of_plenty' | 'monopoly' | null;
  onCloseDevModal: () => void;
  pauseMenuOpen: boolean;
  onClosePauseMenu: () => void;
  discardCollapsed: boolean;
  onSetDiscardCollapsed: (collapsed: boolean) => void;
  goldPickCollapsed: boolean;
  onSetGoldPickCollapsed: (collapsed: boolean) => void;
  victoryCollapsed: boolean;
  onSetVictoryCollapsed: (collapsed: boolean) => void;
  victoryRevealPending?: boolean;
  onRevealVictoryNow?: () => void;
  onOpenRules: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

function createZeroBundle(): ResourceBundle {
  return { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
}

export function GameOverlays({
  activeDevModal,
  onCloseDevModal,
  pauseMenuOpen,
  onClosePauseMenu,
  discardCollapsed,
  onSetDiscardCollapsed,
  goldPickCollapsed,
  onSetGoldPickCollapsed,
  victoryCollapsed,
  onSetVictoryCollapsed,
  victoryRevealPending = false,
  onRevealVictoryNow,
  onOpenRules,
  isFullscreen,
  onToggleFullscreen,
}: GameOverlaysProps): React.JSX.Element | null {
  const gameState = useGameStore((s) => s.gameState);
  const gameMode = useGameStore((s) => s.gameMode);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const mpRoom = useGameStore((s) => s.mpRoom);
  const locale = useGameStore((s) => s.locale);
  const stealNotice = useGameStore((s) => s.stealNotice);
  const monopolyNotice = useGameStore((s) => s.monopolyNotice);
  const pirateRaidNotice = useGameStore((s) => s.pirateRaidNotice);
  const goldPickModalDelayed = useGameStore((s) => s.goldPickModalDelayed);
  const dispatchHumanAction = useGameStore((s) => s.dispatchHumanAction);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const returnToMenu = useGameStore((s) => s.returnToMenu);
  const setSeatBotTakeover = useGameStore((s) => s.setSeatBotTakeover);
  const returnOnlineToLobby = useGameStore((s) => s.returnOnlineToLobby);
  const leaveOnlineRoom = useGameStore((s) => s.leaveOnlineRoom);

  const [discardBundle, setDiscardBundle] = useState<ResourceBundle>(createZeroBundle);
  const [goldBundle, setGoldBundle] = useState<ResourceBundle>(createZeroBundle);
  const [yopSelected, setYopSelected] = useState<ResourceType[]>([]);
  const [monopolyResource, setMonopolyResource] = useState<ResourceType>('lumber');
  const [pauseCostsOpen, setPauseCostsOpen] = useState(false);
  const [pauseView, setPauseView] = useState<'main' | 'settings'>('main');
  const { isPhoneLandscape } = useViewportProfile();

  const human = gameState?.players[localPlayerId] ?? null;
  const isOnlineHost =
    gameMode === 'online' && mpRoom !== null && mpRoom.hostSeatIndex === localPlayerId;

  useEffect(() => {
    setDiscardBundle(createZeroBundle());
    setGoldBundle(createZeroBundle());
  }, [gameState?.phase, gameState?.turnNumber]);

  useEffect(() => {
    if (!pauseMenuOpen) {
      setPauseCostsOpen(false);
      setPauseView('main');
    }
  }, [pauseMenuOpen]);

  useEffect(() => {
    if (activeDevModal === 'year_of_plenty') {
      setYopSelected([]);
    } else if (activeDevModal === 'monopoly') {
      setMonopolyResource('lumber');
    }
  }, [activeDevModal]);

  const humanPendingDiscard = Boolean(
    gameState &&
      human &&
      gameState.phase === 'DISCARD' &&
      gameState.pendingDiscardPlayerIds.includes(human.id),
  );

  const humanStealActive = Boolean(
    gameState &&
      human &&
      gameState.phase === 'STEAL' &&
      gameState.players[gameState.currentPlayerIndex]?.id === human.id,
  );

  const humanGoldPickNeeded =
    gameState && human && gameState.phase === 'GOLD_PICK'
      ? (gameState.pendingGoldPicks?.[human.id] ?? 0)
      : 0;
  const waitingForGoldPick =
    Boolean(gameState && gameState.phase === 'GOLD_PICK' && humanGoldPickNeeded <= 0);

  const stealActionsByVictim = useMemo(() => {
    const map = new Map<number, Array<'resource' | 'cloth'>>();
    if (!gameState || !human || !humanStealActive) return map;
    const actions = getLegalActions(gameState);
    for (const a of actions) {
      if (a.type === 'STEAL_CARD') {
        const list = map.get(a.victimId) ?? [];
        const kind = a.stealKind ?? 'resource';
        if (!list.includes(kind)) list.push(kind);
        map.set(a.victimId, list);
      }
    }
    return map;
  }, [gameState, human, humanStealActive]);

  const stealVictims = useMemo(
    () => Array.from(stealActionsByVictim.keys()),
    [stealActionsByVictim],
  );

  if (!gameState || !human) return null;

  const t = (key: I18nKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);

  const handleRestartSameConfig = () => {
    onClosePauseMenu();
    startNewGame({
      ...gameState.config,
      players: gameState.config.players.map((p) => ({ ...p })),
      seed: createMatchSeed(),
      rollForTurnOrder: true,
    });
  };

  // 1. Victory Summary data (GAME_OVER)
  const isGameOver = gameState.phase === 'GAME_OVER';
  const victoryData = isGameOver
    ? (() => {
        const winnerId = gameState.winnerId ?? gameState.currentPlayerIndex;
        const winner = gameState.players[winnerId];
        const winnerStyle = PLAYER_COLOR_STYLES[winner.color];
        const winnerTotalVp = getTotalVP(gameState, winner.id);
        const playerStats = gameState.players.map((p) => {
          let settlements = 0;
          let cities = 0;
          for (const v of gameState.board.vertices) {
            if (v.building?.playerId === p.id) {
              if (v.building.kind === 'city') cities += 1;
              else settlements += 1;
            }
          }
          const vpCards = p.devCards.filter((c) => c.type === 'victory_point').length;
          return {
            player: p,
            settlements,
            cities,
            roadLength: gameState.longestRoadLengths[p.id] ?? 0,
            knights: p.playedKnights,
            vpCards,
            hasLongestRoad: gameState.longestRoadHolder === p.id,
            hasLargestArmy: gameState.largestArmyHolder === p.id,
            totalVp: getTotalVP(gameState, p.id),
          };
        });
        return { winner, winnerStyle, winnerTotalVp, playerStats };
      })()
    : null;

  // 2. Discard-on-7 Modal
  const requiredDiscard = Math.floor(getTotalResourceCount(human.resources) / 2);
  const selectedDiscard = getTotalResourceCount(discardBundle);

  // 3. Year of Plenty stock calculations
  const totalBank = getTotalResourceCount(gameState.bank);
  const yopTargetCount = Math.min(2, totalBank);
  const yopPickedCountFor = (res: ResourceType) =>
    yopSelected.filter((r) => r === res).length;

  return (
    <>
      {/* 1. Victory Summary (GAME_OVER) */}
      {victoryData &&
        (victoryRevealPending ? (
          <div className="pointer-events-none fixed left-1/2 top-[5.4rem] z-30 flex -translate-x-1/2 justify-center px-3 sm:top-[5.75rem]">
            <ArtisanPanel
              as="aside"
              activeRing
              aria-label={t('victory.title')}
              onClick={onRevealVictoryNow}
              outerClassName="animate-soft-in pointer-events-auto max-w-[calc(100vw-2rem)] cursor-pointer"
              innerClassName="relative overflow-hidden px-4 py-2.5"
            >
              <div className="flex items-center gap-2.5">
                <Trophy className="h-4.5 w-4.5 shrink-0 text-gold" aria-hidden="true" />
                <HeraldicShield color={victoryData.winner.color} className="h-4.5 w-4" />
                <span className="font-headline text-title-md font-bold text-ink">
                  {t('victory.winnerBanner', {
                    player: getPlayerDisplayName(
                      victoryData.winner,
                      locale,
                      localPlayerId,
                      gameMode,
                    ),
                    count: victoryData.winnerTotalVp,
                  })}
                </span>
              </div>
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[3px] bg-ink/15"
              >
                <div className="animate-victory-reveal-bar h-full w-full bg-gold" />
              </div>
            </ArtisanPanel>
          </div>
        ) : victoryCollapsed ? (
          <div className="pointer-events-none fixed left-1/2 top-[5.4rem] z-30 flex -translate-x-1/2 justify-center px-3 sm:top-[5.75rem]">
            <ArtisanPanel
              as="aside"
              aria-label={t('victory.title')}
              outerClassName="animate-soft-in pointer-events-auto max-w-[calc(100vw-2rem)]"
              innerClassName="flex flex-wrap items-center justify-center gap-2.5 px-3.5 py-2"
            >
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                <HeraldicShield color={victoryData.winner.color} className="h-4 w-3.5" />
                <span className="font-headline text-title-md font-bold text-ink">
                  {getPlayerDisplayName(
                    victoryData.winner,
                    locale,
                    localPlayerId,
                    gameMode,
                  )}
                </span>
                <span className="rounded-sm border border-gold/60 bg-forest px-1.5 py-0.5 font-mono text-label-sm font-bold text-gold-bright tabular-nums">
                  {t('hud.vpShort', { count: victoryData.winnerTotalVp })}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSetVictoryCollapsed(false)}
                className="artisan-btn-crimson inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-3 py-1 font-headline text-title-md font-bold"
              >
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('victory.showSummary')}</span>
              </button>
            </ArtisanPanel>
          </div>
        ) : (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-walnut/65 p-4 backdrop-blur-[2px]"
            onClick={() => onSetVictoryCollapsed(true)}
          >
            <ArtisanPanel
              as="section"
              aria-label={t('victory.title')}
              onClick={(e) => e.stopPropagation()}
              outerClassName="animate-soft-in w-full max-w-3xl"
              innerClassName="artisan-scroll max-h-[90vh] overflow-y-auto p-6 sm:p-7"
            >
              <div className="flex flex-col items-center text-center">
                <div
                  className="flex h-14 w-14 items-center justify-center rounded-sm border-2 border-gold bg-forest shadow-md"
                  style={{
                    boxShadow: `inset 0 0 0 2px ${victoryData.winnerStyle.softBg}, 0 6px 14px rgba(18,12,8,0.34)`,
                  }}
                >
                  <Trophy className="h-7 w-7 text-gold-bright" />
                </div>
                <h2 className="mt-3 font-headline text-headline-lg font-bold text-ink">
                  {t('victory.title')}
                </h2>
                <p className="mt-1 font-body text-body-md font-bold text-ink-soft">
                  {t('victory.winnerBanner', {
                    player: getPlayerDisplayName(
                      victoryData.winner,
                      locale,
                      localPlayerId,
                      gameMode,
                    ),
                    count: victoryData.winnerTotalVp,
                  })}
                </p>
                <div className="mt-2 rounded-sm border border-gold/60 bg-forest px-3 py-1 font-mono text-label-sm font-bold text-gold-bright tabular-nums">
                  {t('victory.statTurns')}: {gameState.turnNumber}
                </div>
              </div>

              <GoldDivider className="my-4" />

              <VictoryStatsPanel
                key={`${gameState.turnNumber}-${victoryData.winner.id}`}
                gameState={gameState}
                winnerId={victoryData.winner.id}
                playerSummaryRows={victoryData.playerStats}
                locale={locale}
                localPlayerId={localPlayerId}
                gameMode={gameMode}
              />

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onSetVictoryCollapsed(true)}
                  className="artisan-btn-vellum inline-flex cursor-pointer items-center gap-2 rounded-sm px-4 py-2 font-headline text-title-md font-bold"
                >
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  <span>{t('victory.viewBoard')}</span>
                </button>
                <div className="flex flex-wrap justify-end gap-3">
                  <button
                    type="button"
                    onClick={gameMode === 'online' ? leaveOnlineRoom : returnToMenu}
                    className="artisan-btn-vellum inline-flex cursor-pointer items-center gap-2 rounded-sm px-4 py-2 font-headline text-title-md font-bold"
                  >
                    <Home className="h-4 w-4" />
                    <span>{t('victory.mainMenu')}</span>
                  </button>
                  {gameMode === 'online' ? (
                    isOnlineHost ? (
                      <button
                        type="button"
                        onClick={returnOnlineToLobby}
                        className="artisan-btn-crimson inline-flex cursor-pointer items-center gap-2 rounded-sm px-5 py-2 font-headline text-title-md font-bold"
                      >
                        <RotateCcw className="h-4 w-4" />
                        <span>{t('mp.returnToLobby')}</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center rounded-sm border border-gold/55 bg-vellum-deep/80 px-3 py-2 font-body text-label-sm font-bold text-ink-soft">
                        {t('mp.waitingHostRematch')}
                      </span>
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={handleRestartSameConfig}
                      className="artisan-btn-crimson inline-flex cursor-pointer items-center gap-2 rounded-sm px-5 py-2 font-headline text-title-md font-bold"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>{t('victory.playAgain')}</span>
                    </button>
                  )}
                </div>
              </div>
            </ArtisanPanel>
          </div>
        ))}

      {/* Animated Toast Banners (Steal, Monopoly & Pirate Fleet Raid) */}
      {!isGameOver &&
        (stealNotice !== null || monopolyNotice !== null || pirateRaidNotice !== null) && (
        <div
          className={`pointer-events-none fixed left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-2 ${
            isPhoneLandscape ? 'top-[3.5rem]' : 'top-24'
          }`}
        >
          {stealNotice !== null && (() => {
            const otherPlayerId = stealNotice.isHumanThief
              ? stealNotice.victimId
              : stealNotice.thiefId;
            const otherPlayer = gameState.players[otherPlayerId];
            const otherName = otherPlayer
              ? getPlayerDisplayName(otherPlayer, locale, localPlayerId, gameMode)
              : '';
            const resLabel = t(`resource.${stealNotice.resource}`);

            return (
              <div
                key={`steal-${stealNotice.id}`}
                role="status"
                aria-live="polite"
              >
                <ArtisanPanel
                  activeRing={stealNotice.isHumanThief}
                  outerClassName="animate-steal-ping"
                  innerClassName="flex items-center gap-3 px-3.5 py-2.5"
                >
                  <div className="relative h-14 w-11 shrink-0 overflow-hidden rounded-sm border-2 border-gold shadow-md">
                    <ResourceCardFace resource={stealNotice.resource} className="h-full w-full" />
                  </div>
                  <div className="min-w-0 pr-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-sm border px-1.5 py-0.5 font-mono text-label-sm font-bold tabular-nums ${
                          stealNotice.isHumanThief
                            ? 'border-gold/60 bg-forest text-gold-bright'
                            : 'border-gold-bright/70 bg-crimson text-vellum'
                        }`}
                      >
                        {stealNotice.isHumanThief ? '+1' : '−1'}
                      </span>
                      <span className="font-headline text-title-md font-bold text-ink">
                        {resLabel}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 font-body text-[0.611rem] font-bold text-ink-soft">
                      {otherPlayer && (
                        <HeraldicShield color={otherPlayer.color} className="h-3.5 w-3" />
                      )}
                      <span>
                        {stealNotice.isHumanThief
                          ? t('steal.gainedBanner', { player: otherName })
                          : t('steal.lostBanner', { player: otherName })}
                      </span>
                    </div>
                  </div>
                </ArtisanPanel>
              </div>
            );
          })()}

          {monopolyNotice !== null && (() => {
            const caster = gameState.players[monopolyNotice.playerId];
            const casterName = caster
              ? getPlayerDisplayName(caster, locale, localPlayerId, gameMode)
              : '';
            const resLabel = t(`resource.${monopolyNotice.resource}`);
            const isLocal = monopolyNotice.isLocalPlayer;
            const lost = monopolyNotice.localLostCount;
            const total = monopolyNotice.totalStolen;

            const deltaText = isLocal
              ? `+${total}`
              : lost > 0
                ? `−${lost}`
                : `${total}`;
            const deltaClass = isLocal
              ? 'border-gold/60 bg-forest text-gold-bright'
              : lost > 0
                ? 'border-gold-bright/70 bg-crimson text-vellum'
                : 'border-gold/55 bg-vellum-deep text-ink';

            const subText = isLocal
              ? total > 0
                ? t('monopoly.gainedTotal', { count: total })
                : t('monopoly.noneAvailable')
              : lost > 0
                ? t('monopoly.youLost', { count: lost, total })
                : t('monopoly.youSafe', { total });

            return (
              <div
                key={`monopoly-${monopolyNotice.id}`}
                role="status"
                aria-live="polite"
              >
                <ArtisanPanel
                  activeRing={isLocal && total > 0}
                  outerClassName="animate-steal-ping"
                  innerClassName="flex items-center gap-3.5 px-3.5 py-2.5"
                >
                  <div className="relative flex h-14 w-[4.4rem] shrink-0 items-center">
                    <div className="h-14 w-11 -rotate-6 overflow-hidden rounded-sm border-2 border-gold/85 shadow-md">
                      <DevCardFace type="monopoly" className="h-full w-full" />
                    </div>
                    <div className="-ml-4 h-14 w-11 rotate-3 overflow-hidden rounded-sm border-2 border-gold shadow-lg">
                      <ResourceCardFace
                        resource={monopolyNotice.resource}
                        className="h-full w-full"
                      />
                    </div>
                  </div>
                  <div className="min-w-0 pr-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-sm border px-1.5 py-0.5 font-mono text-label-sm font-bold tabular-nums ${deltaClass}`}
                      >
                        {deltaText}
                      </span>
                      <span className="font-headline text-title-md font-bold text-ink">
                        {resLabel}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 font-body text-[0.611rem] font-bold text-ink-soft">
                      {caster && (
                        <HeraldicShield color={caster.color} className="h-3.5 w-3" />
                      )}
                      <span>
                        {isLocal
                          ? t('monopoly.playedByYou')
                          : t('monopoly.playedByOther', { player: casterName })}
                      </span>
                    </div>
                    <div className="mt-0.5 font-body text-[0.583rem] font-semibold text-ink-soft/90">
                      {subText}
                    </div>
                  </div>
                </ArtisanPanel>
              </div>
            );
          })()}

          {pirateRaidNotice !== null && (() => {
            const isLoss = pirateRaidNotice.outcome === 'loss';
            const isWin = pirateRaidNotice.outcome === 'win';
            const lostEntries = RESOURCE_TYPES.flatMap((res) => {
              const count = pirateRaidNotice.lostResources?.[res] ?? 0;
              return count > 0 ? [{ res, count }] : [];
            });
            const lostSummary = lostEntries
              .map(({ res, count }) => `${count} ${t(`resource.${res}`)}`)
              .join(', ');
            const previewRes = lostEntries[0]?.res ?? null;

            const titleText = isLoss
              ? t('pirateRaid.lossTitle')
              : isWin
                ? t('pirateRaid.winTitle')
                : t('pirateRaid.tieTitle');
            const detailText = isLoss
              ? lostSummary
                ? t('pirateRaid.lostCards', { resources: lostSummary })
                : pirateRaidNotice.lostCount > 0
                  ? `−${pirateRaidNotice.lostCount}`
                  : t('pirateRaid.lostNone')
              : isWin
                ? t('pirateRaid.winReward')
                : t('pirateRaid.tieSafe');
            const strengthText = t('pirateRaid.strengthCompare', {
              player: pirateRaidNotice.playerStrength,
              pirate: pirateRaidNotice.pirateStrength,
            });

            return (
              <div
                key={`pirate-raid-${pirateRaidNotice.id}`}
                role="status"
                aria-live="polite"
              >
                <ArtisanPanel
                  activeRing={isWin}
                  outerClassName="animate-steal-ping"
                  innerClassName="flex items-center gap-3.5 px-3.5 py-2.5"
                >
                  {isLoss && previewRes ? (
                    <div className="relative flex h-14 w-12 shrink-0 items-center">
                      <div className="h-14 w-11 -rotate-3 overflow-hidden rounded-sm border-2 border-gold shadow-lg">
                        <ResourceCardFace resource={previewRes} className="h-full w-full" />
                      </div>
                      {lostEntries.length > 1 && (
                        <span className="absolute -bottom-1 -right-1 rounded-sm border border-gold-bright/70 bg-forest px-1 py-[1px] font-mono text-[0.528rem] font-bold text-gold-bright tabular-nums">
                          +{lostEntries.length - 1}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-sm border-2 ${
                        isLoss
                          ? 'border-gold-bright/70 bg-crimson text-vellum'
                          : isWin
                            ? 'border-gold-bright bg-forest text-gold-bright'
                            : 'border-gold/60 bg-vellum-deep text-ink'
                      }`}
                    >
                      {isWin ? (
                        <Shield className="h-6 w-6" />
                      ) : (
                        <Swords className="h-6 w-6" />
                      )}
                    </div>
                  )}

                  <div className="min-w-0 pr-1">
                    <div className="flex items-center gap-1.5">
                      {isLoss && pirateRaidNotice.lostCount > 0 && (
                        <span className="rounded-sm border border-gold-bright/70 bg-crimson px-1.5 py-0.5 font-mono text-label-sm font-bold text-vellum tabular-nums">
                          −{pirateRaidNotice.lostCount}
                        </span>
                      )}
                      {isWin && (
                        <span className="rounded-sm border border-gold/60 bg-forest px-1.5 py-0.5 font-mono text-label-sm font-bold text-gold-bright tabular-nums">
                          +1
                        </span>
                      )}
                      <span className="font-headline text-title-md font-bold text-ink">
                        {titleText}
                      </span>
                    </div>
                    <div className="mt-0.5 font-body text-[0.611rem] font-bold text-ink-soft">
                      {detailText}
                    </div>
                    <div className="mt-0.5 font-mono text-[0.556rem] font-semibold text-ink-soft/85 tabular-nums">
                      {strengthText}
                    </div>
                  </div>
                </ArtisanPanel>
              </div>
            );
          })()}
        </div>
      )}

      {/* GOLD_PICK Modal (Seafarers parallel resource picker) */}
      {humanGoldPickNeeded > 0 && !goldPickModalDelayed && (() => {
        const requiredPick = Math.min(humanGoldPickNeeded, totalBank);
        const picked = getTotalResourceCount(goldBundle);
        const remaining = requiredPick - picked;
        const canConfirm = picked === requiredPick;
        const isSinglePick = requiredPick === 1;
        if (goldPickCollapsed) {
          return (
            <div
              className={`pointer-events-none fixed left-1/2 z-30 flex -translate-x-1/2 justify-center px-3 ${
                isPhoneLandscape ? 'top-[3.5rem]' : 'top-[5.4rem] sm:top-[5.75rem]'
              }`}
            >
              <ArtisanPanel
                as="aside"
                activeRing
                aria-label={t('goldPick.title')}
                outerClassName="animate-soft-in pointer-events-auto max-w-[calc(100vw-2rem)]"
                innerClassName="flex flex-wrap items-center justify-center gap-2.5 px-3.5 py-2"
              >
                <span className="font-headline text-title-md font-bold text-ink">
                  {t('goldPick.title')}
                </span>
                <span className="rounded-sm border border-gold/60 bg-forest px-2 py-0.5 font-mono text-label-sm font-bold text-gold-bright tabular-nums">
                  {picked} / {requiredPick}
                </span>
                <button
                  type="button"
                  onClick={() => onSetGoldPickCollapsed(false)}
                  className="artisan-btn-forest inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-3 py-1 font-headline text-title-md font-bold"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('goldPick.expand')}</span>
                </button>
              </ArtisanPanel>
            </div>
          );
        }
        return (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-walnut/65 p-4 backdrop-blur-[2px]"
            onClick={() => onSetGoldPickCollapsed(true)}
          >
            <ArtisanPanel
              as="section"
              aria-label={t('goldPick.title')}
              onClick={(e) => e.stopPropagation()}
              outerClassName="animate-soft-in w-full max-w-xl"
              innerClassName="artisan-scroll max-h-[88vh] overflow-y-auto p-5 sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-headline text-headline-md font-bold text-ink">
                    {t('goldPick.title')}
                  </h2>
                  <p className="mt-1 font-body text-label-sm text-ink-soft">
                    {t('goldPick.prompt', { count: requiredPick })}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="rounded-sm border border-gold/60 bg-forest px-2.5 py-1 font-mono text-label-sm font-bold text-gold-bright tabular-nums">
                    {picked}/{requiredPick}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSetGoldPickCollapsed(true)}
                    title={t('goldPick.collapseTooltip')}
                    className="artisan-btn-vellum inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-sm px-2.5 py-1.5 font-body text-label-sm font-bold text-ink"
                  >
                    <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('goldPick.collapse')}</span>
                  </button>
                </div>
              </div>
              <GoldDivider className="my-3.5" />
              <div className="grid grid-cols-5 gap-2.5">
                {RESOURCE_TYPES.map((r) => {
                  const meta = RESOURCE_CARD_META[r];
                  const bankLeft = gameState.bank[r] ?? 0;
                  const count = goldBundle[r];
                  const selected = count > 0;
                  const canAdd = remaining > 0 && count < bankLeft;
                  const outOfStock = bankLeft <= 0;

                  if (isSinglePick) {
                    return (
                      <button
                        key={r}
                        type="button"
                        disabled={outOfStock}
                        aria-pressed={selected}
                        onClick={() =>
                          setGoldBundle({ ...createZeroBundle(), [r]: 1 })
                        }
                        className={`relative flex flex-col items-center rounded-sm border-2 p-2.5 transition-all focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-crimson ${
                          outOfStock
                            ? 'cursor-not-allowed border-gold/30 bg-vellum-deep/45 opacity-45'
                            : selected
                              ? 'bevel-vellum cursor-pointer border-forest bg-vellum ring-1 ring-forest/45'
                              : 'cursor-pointer border-gold/55 bg-vellum-deep/75 hover:border-gold hover:bg-vellum'
                        }`}
                      >
                        <div
                          className={`overflow-hidden rounded-sm border border-ink/50 shadow-xs ${
                            isPhoneLandscape ? 'h-12 w-9' : 'h-20 w-14 sm:h-24 sm:w-16'
                          }`}
                        >
                          <ResourceCardFace resource={r} className="h-full w-full" />
                        </div>
                        <span className="mt-2 truncate font-headline text-[0.76rem] font-bold text-ink">
                          {t(meta.labelKey)}
                        </span>
                        <span className="font-mono text-[0.556rem] font-bold text-ink-soft tabular-nums">
                          {t('hud.bank')}: {bankLeft}
                        </span>
                      </button>
                    );
                  }

                  return (
                    <div
                      key={r}
                      className={`relative flex flex-col items-center rounded-sm border-2 p-2.5 transition-all ${
                        outOfStock
                          ? 'border-gold/30 bg-vellum-deep/45 opacity-45'
                          : selected
                            ? 'bevel-vellum border-forest bg-vellum ring-1 ring-forest/45'
                            : 'border-gold/55 bg-vellum-deep/75 hover:border-gold hover:bg-vellum'
                      }`}
                    >
                      {count > 0 && (
                        <span className="absolute right-1.5 top-1.5 rounded-sm border border-gold/60 bg-forest px-1.5 py-0.5 font-mono text-[0.556rem] font-bold leading-none text-gold-bright tabular-nums shadow-xs">
                          ×{count}
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={!canAdd}
                        onClick={() =>
                          setGoldBundle((b) => ({ ...b, [r]: b[r] + 1 }))
                        }
                        className="flex w-full cursor-pointer flex-col items-center focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-crimson disabled:cursor-not-allowed"
                      >
                        <div
                          className={`overflow-hidden rounded-sm border border-ink/50 shadow-xs ${
                            isPhoneLandscape ? 'h-12 w-9' : 'h-20 w-14 sm:h-24 sm:w-16'
                          }`}
                        >
                          <ResourceCardFace resource={r} className="h-full w-full" />
                        </div>
                        <span className="mt-2 truncate font-headline text-[0.76rem] font-bold text-ink">
                          {t(meta.labelKey)}
                        </span>
                        <span className="font-mono text-[0.556rem] font-bold text-ink-soft tabular-nums">
                          {t('hud.bank')}: {bankLeft}
                        </span>
                      </button>
                      <div className="mt-2 flex items-center gap-1">
                        <button
                          type="button"
                          disabled={count <= 0}
                          onClick={() =>
                            setGoldBundle((b) => ({ ...b, [r]: Math.max(0, b[r] - 1) }))
                          }
                          aria-label={`- ${t(meta.labelKey)}`}
                          className={`artisan-btn-vellum flex cursor-pointer items-center justify-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-crimson disabled:cursor-not-allowed disabled:opacity-35 ${
                            isPhoneLandscape ? 'h-8 w-8' : 'h-6 w-6'
                          }`}
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-5 text-center font-mono text-label-sm font-bold text-ink tabular-nums">
                          {count}
                        </span>
                        <button
                          type="button"
                          disabled={!canAdd}
                          onClick={() =>
                            setGoldBundle((b) => ({ ...b, [r]: b[r] + 1 }))
                          }
                          aria-label={`+ ${t(meta.labelKey)}`}
                          className={`artisan-btn-vellum flex cursor-pointer items-center justify-center rounded-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-crimson disabled:cursor-not-allowed disabled:opacity-35 ${
                            isPhoneLandscape ? 'h-8 w-8' : 'h-6 w-6'
                          }`}
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={!canConfirm}
                onClick={() => {
                  dispatchHumanAction({
                    type: 'PICK_GOLD_RESOURCES',
                    playerId: human.id,
                    resources: { ...goldBundle },
                  });
                  setGoldBundle(createZeroBundle());
                  onSetGoldPickCollapsed(false);
                }}
                className="artisan-btn-forest mt-4 w-full cursor-pointer rounded-sm py-2.5 font-headline text-title-md font-bold focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-crimson disabled:cursor-not-allowed disabled:opacity-45"
              >
                {t('goldPick.confirm')} ({picked}/{requiredPick})
              </button>
            </ArtisanPanel>
          </div>
        );
      })()}

      {waitingForGoldPick && (
        <div
          className={`pointer-events-none fixed left-1/2 z-30 -translate-x-1/2 px-3 ${
            isPhoneLandscape ? 'top-[3.5rem]' : 'top-[5.4rem]'
          }`}
        >
          <ArtisanPanel innerClassName="px-3.5 py-2 font-body text-label-sm font-bold text-ink">
            {t('goldPick.waiting')}
          </ArtisanPanel>
        </div>
      )}

      {/* DISCARD Modal */}
      {humanPendingDiscard &&
        (discardCollapsed ? (
          <div className="pointer-events-none fixed left-1/2 top-[5.4rem] z-30 flex -translate-x-1/2 justify-center px-3 sm:top-[5.75rem]">
            <ArtisanPanel
              as="aside"
              activeRing
              aria-label={t('discard.title')}
              outerClassName="animate-soft-in pointer-events-auto max-w-[calc(100vw-2rem)]"
              innerClassName="flex flex-wrap items-center justify-center gap-2.5 px-3.5 py-2"
            >
              <span className="font-headline text-title-md font-bold text-ink">
                {t('discard.title')}
              </span>
              <span className="rounded-sm border border-gold/60 bg-forest px-2 py-0.5 font-mono text-label-sm font-bold text-gold-bright tabular-nums">
                {selectedDiscard} / {requiredDiscard}
              </span>
              <button
                type="button"
                onClick={() => onSetDiscardCollapsed(false)}
                className="artisan-btn-crimson inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-3 py-1 font-headline text-title-md font-bold"
              >
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('discard.expand')}</span>
              </button>
            </ArtisanPanel>
          </div>
        ) : (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-walnut/65 p-4 backdrop-blur-[2px]"
            onClick={() => onSetDiscardCollapsed(true)}
          >
            <ArtisanPanel
              as="section"
              aria-label={t('discard.title')}
              onClick={(e) => e.stopPropagation()}
              outerClassName="animate-soft-in w-full max-w-md"
              innerClassName="artisan-scroll max-h-[88vh] overflow-y-auto p-5 sm:p-6"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-headline text-headline-md font-bold text-ink">
                    {t('discard.title')}
                  </h2>
                  <p className="mt-1 font-body text-label-sm text-ink-soft">
                    {t('discard.prompt', { count: requiredDiscard })}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSetDiscardCollapsed(true)}
                  title={t('discard.collapseTooltip')}
                  className="artisan-btn-vellum inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-sm px-2.5 py-1.5 font-body text-label-sm font-bold text-ink"
                >
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('discard.collapse')}</span>
                </button>
              </div>

              <GoldDivider className="my-3.5" />

              <div className="space-y-2">
                {RESOURCE_TYPES.filter((res) => human.resources[res] > 0).map((res) => {
                  const meta = RESOURCE_CARD_META[res];
                  const sq = RESOURCE_SQUARE_COLORS[res];
                  const maxOwned = human.resources[res];
                  const current = discardBundle[res];
                  return (
                    <div
                      key={res}
                      className="flex items-center justify-between rounded-sm border border-gold/55 bg-vellum-deep/75 px-3 py-2"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-ink/75 p-0.5"
                          style={{ backgroundColor: sq.bg }}
                        >
                          <ResourceBadgeIcon resource={res} className="h-7 w-7 rounded-[2px]" />
                        </span>
                        <div>
                          <div className="font-headline text-title-md font-bold text-ink">
                            {t(meta.labelKey)}
                          </div>
                          <div className="font-mono text-[0.611rem] font-bold text-ink-soft tabular-nums">
                            {maxOwned}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={current <= 0}
                          onClick={() =>
                            setDiscardBundle((prev) => ({
                              ...prev,
                              [res]: Math.max(0, prev[res] - 1),
                            }))
                          }
                          className={`artisan-btn-vellum flex cursor-pointer items-center justify-center rounded-sm disabled:cursor-not-allowed disabled:opacity-40 ${
                            isPhoneLandscape ? 'h-8 w-8' : 'h-7 w-7'
                          }`}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center font-mono text-mono-num font-bold tabular-nums">
                          {current}
                        </span>
                        <button
                          type="button"
                          disabled={
                            current >= maxOwned || selectedDiscard >= requiredDiscard
                          }
                          onClick={() =>
                            setDiscardBundle((prev) => ({
                              ...prev,
                              [res]: Math.min(maxOwned, prev[res] + 1),
                            }))
                          }
                          className={`artisan-btn-vellum flex cursor-pointer items-center justify-center rounded-sm disabled:cursor-not-allowed disabled:opacity-40 ${
                            isPhoneLandscape ? 'h-8 w-8' : 'h-7 w-7'
                          }`}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2">
                <span className="font-mono text-label-sm font-bold text-ink-soft tabular-nums">
                  {t('discard.progress', {
                    selected: selectedDiscard,
                    required: requiredDiscard,
                  })}
                </span>
                <button
                  type="button"
                  disabled={selectedDiscard !== requiredDiscard}
                  onClick={() =>
                    dispatchHumanAction({
                      type: 'DISCARD_RESOURCES',
                      playerId: human.id,
                      resources: discardBundle,
                    })
                  }
                  className="artisan-btn-crimson cursor-pointer rounded-sm px-4 py-2 font-headline text-title-md font-bold disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {t('discard.confirm')}
                </button>
              </div>
            </ArtisanPanel>
          </div>
        ))}

      {/* STEAL Victim Modal */}
      {humanStealActive && stealVictims.length > 0 && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-walnut/65 p-4 backdrop-blur-[2px]">
          <ArtisanPanel
            as="section"
            aria-label={t('steal.title')}
            outerClassName="animate-soft-in w-full max-w-sm"
            innerClassName="artisan-scroll max-h-[88vh] overflow-y-auto p-5 sm:p-6"
          >
            <h2 className="font-headline text-headline-md font-bold text-ink">
              {t('steal.title')}
            </h2>
            <p className="mt-1 font-body text-label-sm text-ink-soft">
              {t('steal.prompt')}
            </p>

            <GoldDivider className="my-3.5" />

            <div className="space-y-2">
              {stealVictims.map((vid) => {
                const victim = gameState.players[vid];
                const cardsCount = getPlayerResourceCount(victim);
                const kinds = stealActionsByVictim.get(vid) ?? ['resource'];
                const hasClothChoice = kinds.includes('cloth') && kinds.includes('resource');
                if (hasClothChoice) {
                  return (
                    <div
                      key={vid}
                      className="rounded-sm border border-gold/60 bg-vellum-deep/75 p-2.5"
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <HeraldicShield color={victim.color} className="h-5 w-4.5" />
                          <span className="font-headline text-title-md font-bold text-ink">
                            {getPlayerDisplayName(victim, locale, localPlayerId, gameMode)}
                          </span>
                        </div>
                        <span className="font-mono text-label-sm font-bold text-ink-soft tabular-nums">
                          {t('steal.cardsInHand', { count: cardsCount })}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            dispatchHumanAction({
                              type: 'STEAL_CARD',
                              victimId: vid,
                              stealKind: 'resource',
                            })
                          }
                          className="artisan-btn-vellum cursor-pointer rounded-sm px-2 py-1.5 font-headline text-[0.72rem] font-bold"
                        >
                          {t('steal.resourceLabel')}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            dispatchHumanAction({
                              type: 'STEAL_CARD',
                              victimId: vid,
                              stealKind: 'cloth',
                            })
                          }
                          className="artisan-btn-forest cursor-pointer rounded-sm px-2 py-1.5 font-headline text-[0.72rem] font-bold"
                        >
                          {t('steal.clothLabel')}
                        </button>
                      </div>
                    </div>
                  );
                }
                const onlyKind = kinds[0] ?? 'resource';
                return (
                  <button
                    key={vid}
                    type="button"
                    onClick={() =>
                      dispatchHumanAction({
                        type: 'STEAL_CARD',
                        victimId: vid,
                        ...(onlyKind === 'cloth' ? { stealKind: 'cloth' as const } : {}),
                      })
                    }
                    className="artisan-btn-vellum flex w-full cursor-pointer items-center justify-between rounded-sm px-3.5 py-2.5 text-left"
                  >
                    <div className="flex items-center gap-2.5">
                      <HeraldicShield color={victim.color} className="h-5 w-4.5" />
                      <span className="font-headline text-title-md font-bold text-ink">
                        {getPlayerDisplayName(victim, locale, localPlayerId, gameMode)}
                      </span>
                    </div>
                    <span className="font-mono text-label-sm font-bold text-ink-soft tabular-nums">
                      {onlyKind === 'cloth'
                        ? t('steal.clothLabel')
                        : t('steal.cardsInHand', { count: cardsCount })}
                    </span>
                  </button>
                );
              })}
            </div>
          </ArtisanPanel>
        </div>
      )}

      {/* Year of Plenty Modal */}
      {activeDevModal === 'year_of_plenty' && gameState.phase === 'MAIN' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-walnut/65 p-4 backdrop-blur-[2px]"
          onClick={onCloseDevModal}
        >
          <ArtisanPanel
            as="section"
            aria-label={t('yearOfPlenty.title')}
            onClick={(e) => e.stopPropagation()}
            outerClassName="animate-soft-in w-full max-w-md"
            innerClassName="artisan-scroll max-h-[88vh] overflow-y-auto p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-headline-md font-bold text-ink">
                {t('yearOfPlenty.title')}
              </h2>
              <button
                type="button"
                onClick={onCloseDevModal}
                aria-label={t('action.close')}
                className="artisan-btn-vellum cursor-pointer rounded-sm p-1.5 text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 font-body text-label-sm text-ink-soft">
              {t('yearOfPlenty.prompt')}
            </p>

            <GoldDivider className="my-3.5" />

            <div className="grid grid-cols-5 gap-2">
              {RESOURCE_TYPES.map((res) => {
                const meta = RESOURCE_CARD_META[res];
                const picked = yopPickedCountFor(res);
                const stockLeft = gameState.bank[res] - picked;
                const canAdd =
                  yopSelected.length < yopTargetCount && stockLeft >= 1;

                return (
                  <div
                    key={res}
                    className={`flex flex-col items-center rounded-sm border-2 p-2 ${
                      picked > 0
                        ? 'bevel-vellum border-forest bg-vellum'
                        : 'border-gold/55 bg-vellum-deep/75'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={!canAdd}
                      onClick={() => setYopSelected((prev) => [...prev, res])}
                      className="flex w-full cursor-pointer flex-col items-center disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <div className="h-12 w-10 overflow-hidden rounded-sm border border-ink/50 shadow-xs">
                        <ResourceCardFace resource={res} className="h-full w-full" />
                      </div>
                      <span className="mt-1 truncate font-headline text-[0.722rem] font-bold text-ink">
                        {t(meta.labelKey)}
                      </span>
                    </button>
                    <span className="font-mono text-[0.556rem] font-bold text-ink-soft tabular-nums">
                      {gameState.bank[res]}
                    </span>
                    {picked > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const idx = yopSelected.lastIndexOf(res);
                          if (idx >= 0) {
                            setYopSelected((prev) => prev.filter((_, i) => i !== idx));
                          }
                        }}
                        className="mt-1 cursor-pointer rounded-sm border border-gold/60 bg-forest px-2 py-0.5 font-mono text-[0.556rem] font-bold text-gold-bright tabular-nums"
                      >
                        ×{picked}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex items-center justify-between gap-2">
              <span className="font-mono text-label-sm font-bold text-ink-soft tabular-nums">
                {t('yearOfPlenty.selected', { selected: yopSelected.length })}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onCloseDevModal}
                  className="artisan-btn-vellum cursor-pointer rounded-sm px-3.5 py-2 font-headline text-title-md font-bold"
                >
                  {t('action.cancel')}
                </button>
                <button
                  type="button"
                  disabled={yopSelected.length !== yopTargetCount}
                  onClick={() => {
                    const r1 = yopSelected[0] ?? 'lumber';
                    const r2 = yopSelected[1] ?? null;
                    dispatchHumanAction({
                      type: 'PLAY_DEV_CARD',
                      card: 'year_of_plenty',
                      resource1: r1,
                      resource2: r2,
                    });
                    onCloseDevModal();
                  }}
                  className="artisan-btn-forest cursor-pointer rounded-sm px-4 py-2 font-headline text-title-md font-bold disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {t('action.confirm')}
                </button>
              </div>
            </div>
          </ArtisanPanel>
        </div>
      )}

      {/* Monopoly Modal */}
      {activeDevModal === 'monopoly' && gameState.phase === 'MAIN' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-walnut/65 p-4 backdrop-blur-[2px]"
          onClick={onCloseDevModal}
        >
          <ArtisanPanel
            as="section"
            aria-label={t('monopoly.title')}
            onClick={(e) => e.stopPropagation()}
            outerClassName="animate-soft-in w-full max-w-md"
            innerClassName="artisan-scroll max-h-[88vh] overflow-y-auto p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-headline-md font-bold text-ink">
                {t('monopoly.title')}
              </h2>
              <button
                type="button"
                onClick={onCloseDevModal}
                aria-label={t('action.close')}
                className="artisan-btn-vellum cursor-pointer rounded-sm p-1.5 text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 font-body text-label-sm text-ink-soft">
              {t('monopoly.prompt')}
            </p>

            <GoldDivider className="my-3.5" />

            <div className="grid grid-cols-5 gap-2">
              {RESOURCE_TYPES.map((res) => {
                const meta = RESOURCE_CARD_META[res];
                const selected = monopolyResource === res;
                return (
                  <button
                    key={res}
                    type="button"
                    onClick={() => setMonopolyResource(res)}
                    className={`relative flex cursor-pointer flex-col items-center rounded-sm border-2 p-2 transition-all focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-crimson ${
                      selected
                        ? 'bevel-vellum border-crimson bg-vellum ring-1 ring-crimson/35'
                        : 'border-gold/55 bg-vellum-deep/75 hover:border-gold hover:bg-vellum'
                    }`}
                  >
                    {selected && (
                      <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-[2px] border border-gold-bright bg-crimson text-vellum">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    )}
                    <div className="h-12 w-10 overflow-hidden rounded-sm border border-ink/50 shadow-xs">
                      <ResourceCardFace resource={res} className="h-full w-full" />
                    </div>
                    <span className="mt-1.5 truncate font-headline text-[0.722rem] font-bold text-ink">
                      {t(meta.labelKey)}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={onCloseDevModal}
                className="artisan-btn-vellum cursor-pointer rounded-sm px-3.5 py-2 font-headline text-title-md font-bold"
              >
                {t('action.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  dispatchHumanAction({
                    type: 'PLAY_DEV_CARD',
                    card: 'monopoly',
                    resource: monopolyResource,
                  });
                  onCloseDevModal();
                }}
                className="artisan-btn-crimson cursor-pointer rounded-sm px-4 py-2 font-headline text-title-md font-bold"
              >
                {t('action.confirm')}
              </button>
            </div>
          </ArtisanPanel>
        </div>
      )}

      {/* Pause / In-Game Menu Modal */}
      {pauseMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-walnut/65 p-4 backdrop-blur-[2px]"
          onClick={onClosePauseMenu}
        >
          <ArtisanPanel
            as="section"
            aria-label={
              pauseView === 'settings' ? t('controls.settings') : t('menu.pauseTitle')
            }
            onClick={(e) => e.stopPropagation()}
            outerClassName="animate-soft-in w-full max-w-[22.5rem]"
            innerClassName="artisan-scroll max-h-[88vh] overflow-y-auto p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              {pauseView === 'settings' ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPauseView('main')}
                    aria-label={t('controls.back')}
                    className="artisan-btn-vellum cursor-pointer rounded-sm p-1.5 text-ink"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <h2 className="font-headline text-headline-md font-bold text-ink">
                    {t('controls.settings')}
                  </h2>
                </div>
              ) : (
                <h2 className="font-headline text-headline-md font-bold tracking-[0.04em] text-crimson uppercase">
                  {t('menu.pauseTitle')}
                </h2>
              )}
              <button
                type="button"
                onClick={onClosePauseMenu}
                aria-label={t('action.close')}
                className="artisan-btn-vellum cursor-pointer rounded-sm p-1.5 text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <GoldDivider className="my-3.5" />

            {pauseView === 'settings' ? (
              <div className="animate-soft-in">
                <SettingsPanel
                  isFullscreen={isFullscreen}
                  onToggleFullscreen={onToggleFullscreen}
                />
              </div>
            ) : (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={onClosePauseMenu}
                  className="artisan-btn-crimson w-full cursor-pointer rounded-sm px-4 py-2.5 font-headline text-title-md font-bold"
                >
                  {t('menu.resumeGame')}
                </button>

                <button
                  type="button"
                  onClick={onOpenRules}
                  className="artisan-btn-vellum flex w-full cursor-pointer items-center justify-between rounded-sm px-4 py-2.5 font-headline text-title-md font-bold"
                >
                  <span className="inline-flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-crimson" />
                    <span>{t('menu.rules')}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-ink-soft" />
                </button>

                {/* Building Costs expandable section inside menu */}
                <div>
                  <button
                    type="button"
                    onClick={() => setPauseCostsOpen((v) => !v)}
                    aria-expanded={pauseCostsOpen}
                    className="artisan-btn-vellum flex w-full cursor-pointer items-center justify-between rounded-sm px-4 py-2.5 font-headline text-title-md font-bold"
                  >
                    <span className="inline-flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-gold" />
                      <span>{t('costs.title')}</span>
                    </span>
                    {pauseCostsOpen ? (
                      <ChevronUp className="h-4 w-4 text-ink-soft" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-ink-soft" />
                    )}
                  </button>

                  {pauseCostsOpen && (
                    <div className="animate-soft-in mt-2 rounded-sm border border-gold/60 bg-vellum-deep/80 p-3">
                      <ul className="space-y-2.5">
                        {(
                          [
                            { id: 'road', titleKey: 'piece.road', costKey: 'costs.road' },
                            ...(isSeafarersBoardMode(gameState.board.boardMode)
                              ? ([
                                  { id: 'ship', titleKey: 'piece.ship', costKey: 'costs.ship' },
                                ] as const)
                              : ([] as const)),
                            {
                              id: 'settlement',
                              titleKey: 'piece.settlement',
                              costKey: 'costs.settlement',
                              vpCount: 1,
                            },
                            {
                              id: 'city',
                              titleKey: 'piece.city',
                              costKey: 'costs.city',
                              vpCount: 2,
                            },
                            {
                              id: 'dev_card',
                              titleKey: 'piece.devCard',
                              costKey: 'costs.devCard',
                            },
                          ] as const
                        ).map((item) => (
                          <li
                            key={item.id}
                            className="border-b border-gold/35 pb-2 last:border-b-0 last:pb-0"
                          >
                            <div className="flex items-center justify-between font-headline text-title-md font-bold text-ink">
                              <span>{t(item.titleKey)}</span>
                              {'vpCount' in item && item.vpCount && (
                                <span className="rounded-sm border border-gold/60 bg-forest px-1.5 py-0.5 font-mono text-[0.556rem] font-bold text-gold-bright tabular-nums">
                                  +{t('hud.vpShort', { count: item.vpCount })}
                                </span>
                              )}
                            </div>
                            <div className="mt-1.5">
                              <ResourceBundlePills
                                bundle={BUILDING_COSTS[item.id]}
                                locale={locale}
                              />
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setPauseView('settings')}
                  className="artisan-btn-vellum flex w-full cursor-pointer items-center justify-between rounded-sm px-4 py-2.5 font-headline text-title-md font-bold"
                >
                  <span className="inline-flex items-center gap-2">
                    <Settings className="h-4 w-4 text-ink-soft" />
                    <span>{t('controls.settings')}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-ink-soft" />
                </button>

                {/* Host Online Room Players & Bot Takeover Controls */}
                {gameMode === 'online' && mpRoom && isOnlineHost && (
                  <div className="rounded-sm border border-gold/60 bg-vellum-deep/75 p-3">
                    <div className="mb-2 flex items-center gap-1.5 font-headline text-label-sm font-bold tracking-wider text-crimson uppercase">
                      <Users className="h-3.5 w-3.5" />
                      <span>{t('mp.roomPlayersTitle')}</span>
                    </div>
                    <div className="space-y-1.5">
                      {mpRoom.seats
                        .filter((s) => s.kind === 'human')
                        .map((seat) => (
                          <div
                            key={seat.seatIndex}
                            className="flex items-center justify-between gap-2 rounded-sm border border-gold/45 bg-vellum px-2.5 py-1.5"
                          >
                            <div className="flex min-w-0 items-center gap-1.5">
                              <HeraldicShield color={seat.color} className="h-4 w-3.5" />
                              <span className="truncate font-headline text-label-sm font-bold text-ink">
                                {seat.nickname}
                              </span>
                              <span
                                className={`inline-block h-2 w-2 shrink-0 rounded-[2px] border border-ink/40 ${
                                  seat.connected ? 'bg-res-sheep' : 'bg-gold'
                                }`}
                              />
                            </div>
                            {!seat.connected && seat.seatIndex !== localPlayerId && (
                              <button
                                type="button"
                                onClick={() =>
                                  setSeatBotTakeover(seat.seatIndex, !seat.botTakeover)
                                }
                                className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-sm px-2 py-1 font-body text-[0.611rem] font-bold ${
                                  seat.botTakeover
                                    ? 'artisan-btn-vellum text-ink'
                                    : 'artisan-btn-forest'
                                }`}
                              >
                                <Bot className="h-3 w-3" />
                                <span>
                                  {seat.botTakeover
                                    ? t('mp.disableBotTakeover')
                                    : t('mp.enableBotTakeover')}
                                </span>
                              </button>
                            )}
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {gameMode === 'offline' && (
                  <button
                    type="button"
                    onClick={handleRestartSameConfig}
                    className="artisan-btn-vellum flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm px-4 py-2.5 font-headline text-title-md font-bold"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>{t('menu.restartGame')}</span>
                  </button>
                )}

                <div>
                  <button
                    type="button"
                    onClick={() => {
                      onClosePauseMenu();
                      if (gameMode === 'online') {
                        leaveOnlineRoom();
                      } else {
                        returnToMenu();
                      }
                    }}
                    className="artisan-btn-vellum flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm px-4 py-2.5 font-headline text-title-md font-bold"
                  >
                    <Home className="h-4 w-4" />
                    <span>
                      {gameMode === 'online' ? t('lobby.leaveRoom') : t('menu.backToMenu')}
                    </span>
                  </button>
                  {gameMode === 'online' && (
                    <p className="mt-1.5 text-center font-body text-[0.611rem] text-ink-soft">
                      {t('mp.leaveMatchNote')}
                    </p>
                  )}
                </div>
              </div>
            )}
          </ArtisanPanel>
        </div>
      )}
    </>
  );
}
