import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Home,
  Minus,
  Plus,
  RotateCcw,
  Settings,
  Trophy,
  X,
} from 'lucide-react';
import {
  canAfford,
  getRobberStealVictims,
  getTotalResourceCount,
  getTotalVP,
} from '../engine/rules.ts';
import {
  BUILDING_COSTS,
  RESOURCE_TYPES,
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
import { ResourceBadgeIcon, ResourceCardFace } from './ResourceCardArt.tsx';
import {
  createMatchSeed,
  getPlayerDisplayName,
} from './MainMenu.tsx';
import { SettingsPanel } from './SettingsPanel.tsx';

interface GameOverlaysProps {
  activeDevModal: 'year_of_plenty' | 'monopoly' | null;
  onCloseDevModal: () => void;
  pauseMenuOpen: boolean;
  onClosePauseMenu: () => void;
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
  isFullscreen,
  onToggleFullscreen,
}: GameOverlaysProps): React.JSX.Element | null {
  const gameState = useGameStore((s) => s.gameState);
  const locale = useGameStore((s) => s.locale);
  const incomingBotTrade = useGameStore((s) => s.incomingBotTrade);
  const stealNotice = useGameStore((s) => s.stealNotice);
  const dispatchHumanAction = useGameStore((s) => s.dispatchHumanAction);
  const respondToIncomingBotTrade = useGameStore((s) => s.respondToIncomingBotTrade);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const returnToMenu = useGameStore((s) => s.returnToMenu);

  const [discardBundle, setDiscardBundle] = useState<ResourceBundle>(createZeroBundle);
  const [yopSelected, setYopSelected] = useState<ResourceType[]>([]);
  const [monopolyResource, setMonopolyResource] = useState<ResourceType>('lumber');
  const [pauseCostsOpen, setPauseCostsOpen] = useState(false);
  const [pauseView, setPauseView] = useState<'main' | 'settings'>('main');

  const human = gameState?.players.find((p) => p.isHuman) ?? null;

  useEffect(() => {
    setDiscardBundle(createZeroBundle());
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

  const stealVictims = useMemo(() => {
    if (!gameState || !human || !humanStealActive) return [];
    return getRobberStealVictims(gameState, human.id, gameState.robberHexId);
  }, [gameState, human, humanStealActive]);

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

  // 1. Victory Summary (GAME_OVER)
  if (gameState.phase === 'GAME_OVER') {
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

    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-walnut/65 p-4 backdrop-blur-[2px]">
        <ArtisanPanel
          as="section"
          aria-label={t('victory.title')}
          outerClassName="animate-soft-in w-full max-w-2xl"
          innerClassName="artisan-scroll max-h-[90vh] overflow-y-auto p-6 sm:p-7"
        >
          <div className="flex flex-col items-center text-center">
            <div
              className="flex h-14 w-14 items-center justify-center rounded-sm border-2 border-gold bg-forest shadow-md"
              style={{
                boxShadow: `inset 0 0 0 2px ${winnerStyle.softBg}, 0 6px 14px rgba(18,12,8,0.34)`,
              }}
            >
              <Trophy className="h-7 w-7 text-gold-bright" />
            </div>
            <h2 className="mt-3 font-headline text-headline-lg font-bold text-ink">
              {t('victory.title')}
            </h2>
            <p className="mt-1 font-body text-body-md font-bold text-ink-soft">
              {t('victory.winnerBanner', {
                player: getPlayerDisplayName(winner, locale),
                count: winnerTotalVp,
              })}
            </p>
            <div className="mt-2 rounded-sm border border-gold/60 bg-forest px-3 py-1 font-mono text-label-sm font-bold text-gold-bright tabular-nums">
              {t('victory.statTurns')}: {gameState.turnNumber}
            </div>
          </div>

          <GoldDivider className="my-4" />

          <div>
            <h3 className="mb-2 font-headline text-[0.75rem] font-bold tracking-[0.06em] text-crimson uppercase">
              {t('victory.statsTitle')}
            </h3>
            <div className="artisan-scroll overflow-x-auto rounded-sm border border-gold/60 bg-vellum-deep/65">
              <table className="w-full text-left font-body text-label-sm">
                <thead>
                  <tr className="border-b border-gold/50 bg-forest text-vellum">
                    <th className="px-3 py-2 font-headline font-bold" />
                    <th className="px-2 py-2 text-center font-bold">
                      {t('victory.statSettlements')}
                    </th>
                    <th className="px-2 py-2 text-center font-bold">
                      {t('victory.statCities')}
                    </th>
                    <th className="px-2 py-2 text-center font-bold">
                      {t('victory.statRoads')}
                    </th>
                    <th className="px-2 py-2 text-center font-bold">
                      {t('victory.statKnights')}
                    </th>
                    <th className="px-2 py-2 text-center font-bold">
                      {t('victory.statVpCards')}
                    </th>
                    <th className="px-2 py-2 text-center font-bold">
                      {t('victory.statLongestRoad')}
                    </th>
                    <th className="px-2 py-2 text-center font-bold">
                      {t('victory.statLargestArmy')}
                    </th>
                    <th className="px-3 py-2 text-right font-bold text-gold-bright">
                      {t('victory.statTotalVp')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gold/35">
                  {playerStats.map((row) => {
                    const isWinner = row.player.id === winner.id;
                    return (
                      <tr
                        key={row.player.id}
                        className={isWinner ? 'bg-gold/20 font-bold' : ''}
                      >
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <HeraldicShield color={row.player.color} className="h-4.5 w-4" />
                            <span className="font-headline text-title-md font-bold text-ink">
                              {getPlayerDisplayName(row.player, locale)}
                            </span>
                          </div>
                        </td>
                        <td className="px-2 py-2.5 text-center font-mono tabular-nums">
                          {row.settlements}
                        </td>
                        <td className="px-2 py-2.5 text-center font-mono tabular-nums">
                          {row.cities}
                        </td>
                        <td className="px-2 py-2.5 text-center font-mono tabular-nums">
                          {row.roadLength}
                        </td>
                        <td className="px-2 py-2.5 text-center font-mono tabular-nums">
                          {row.knights}
                        </td>
                        <td className="px-2 py-2.5 text-center font-mono tabular-nums">
                          {row.vpCards}
                        </td>
                        <td className="px-2 py-2.5 text-center font-mono tabular-nums">
                          {row.hasLongestRoad ? '+2' : '—'}
                        </td>
                        <td className="px-2 py-2.5 text-center font-mono tabular-nums">
                          {row.hasLargestArmy ? '+2' : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-mono-num font-bold text-ink tabular-nums">
                          {row.totalVp}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={returnToMenu}
              className="artisan-btn-vellum inline-flex cursor-pointer items-center gap-2 rounded-sm px-4 py-2 font-headline text-title-md font-bold"
            >
              <Home className="h-4 w-4" />
              <span>{t('victory.mainMenu')}</span>
            </button>
            <button
              type="button"
              onClick={handleRestartSameConfig}
              className="artisan-btn-crimson inline-flex cursor-pointer items-center gap-2 rounded-sm px-5 py-2 font-headline text-title-md font-bold"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{t('victory.playAgain')}</span>
            </button>
          </div>
        </ArtisanPanel>
      </div>
    );
  }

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
      {/* Animated Steal Card Toast Banner */}
      {stealNotice !== null && (() => {
        const otherPlayerId = stealNotice.isHumanThief
          ? stealNotice.victimId
          : stealNotice.thiefId;
        const otherPlayer = gameState.players[otherPlayerId];
        const otherName = otherPlayer ? getPlayerDisplayName(otherPlayer, locale) : '';
        const resLabel = t(`resource.${stealNotice.resource}`);

        return (
          <div
            key={stealNotice.id}
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed left-1/2 top-24 z-30 -translate-x-1/2"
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

      {/* Compact Incoming Bot Trade Card (bottom-right above actions) */}
      {incomingBotTrade !== null && !pauseMenuOpen && (
        <ArtisanPanel
          as="aside"
          aria-label={t('trade.incomingTitle')}
          outerClassName="animate-soft-in pointer-events-auto fixed bottom-22 right-3 z-30 w-68 sm:bottom-24 sm:right-4"
          innerClassName="p-3"
        >
          {(() => {
            const bot = gameState.players[incomingBotTrade.botId];
            if (!bot) return null;
            const humanCanAccept = canAfford(human.resources, incomingBotTrade.want);
            return (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <ArrowLeftRight className="h-3.5 w-3.5 text-crimson" />
                    <span className="font-headline text-title-md font-bold text-ink">
                      {t('trade.incomingTitle')}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-sm border border-gold/55 bg-vellum-deep/85 px-2 py-0.5 font-headline text-[0.722rem] font-bold text-ink">
                    <HeraldicShield color={bot.color} className="h-3.5 w-3" />
                    {getPlayerDisplayName(bot, locale)}
                  </span>
                </div>

                <div className="space-y-1.5 rounded-sm border border-gold/55 bg-vellum-deep/75 p-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-body text-[0.611rem] font-bold text-crimson">
                      {t('trade.youGive')}:
                    </span>
                    <ResourceBundlePills bundle={incomingBotTrade.want} locale={locale} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-body text-[0.611rem] font-bold text-forest">
                      {t('trade.youWant')}:
                    </span>
                    <ResourceBundlePills bundle={incomingBotTrade.give} locale={locale} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => respondToIncomingBotTrade(false)}
                    className="artisan-btn-vellum cursor-pointer rounded-sm px-2.5 py-1.5 font-headline text-title-md font-bold"
                  >
                    {t('trade.rejectOffer')}
                  </button>
                  <button
                    type="button"
                    disabled={!humanCanAccept}
                    onClick={() => respondToIncomingBotTrade(true)}
                    className="artisan-btn-forest cursor-pointer rounded-sm px-2.5 py-1.5 font-headline text-title-md font-bold disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {t('trade.acceptOffer')}
                  </button>
                </div>
              </div>
            );
          })()}
        </ArtisanPanel>
      )}

      {/* DISCARD Modal */}
      {humanPendingDiscard && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-walnut/65 p-4 backdrop-blur-[2px]">
          <ArtisanPanel
            as="section"
            aria-label={t('discard.title')}
            outerClassName="animate-soft-in w-full max-w-md"
            innerClassName="artisan-scroll max-h-[88vh] overflow-y-auto p-5 sm:p-6"
          >
            <h2 className="font-headline text-headline-md font-bold text-ink">
              {t('discard.title')}
            </h2>
            <p className="mt-1 font-body text-label-sm text-ink-soft">
              {t('discard.prompt', { count: requiredDiscard })}
            </p>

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
                        className="artisan-btn-vellum flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm disabled:cursor-not-allowed disabled:opacity-40"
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
                        className="artisan-btn-vellum flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm disabled:cursor-not-allowed disabled:opacity-40"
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
      )}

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
                const cardsCount = getTotalResourceCount(victim.resources);
                return (
                  <button
                    key={vid}
                    type="button"
                    onClick={() =>
                      dispatchHumanAction({ type: 'STEAL_CARD', victimId: vid })
                    }
                    className="artisan-btn-vellum flex w-full cursor-pointer items-center justify-between rounded-sm px-3.5 py-2.5 text-left"
                  >
                    <div className="flex items-center gap-2.5">
                      <HeraldicShield color={victim.color} className="h-5 w-4.5" />
                      <span className="font-headline text-title-md font-bold text-ink">
                        {getPlayerDisplayName(victim, locale)}
                      </span>
                    </div>
                    <span className="font-mono text-label-sm font-bold text-ink-soft tabular-nums">
                      {t('steal.cardsInHand', { count: cardsCount })}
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

                <button
                  type="button"
                  onClick={handleRestartSameConfig}
                  className="artisan-btn-vellum flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm px-4 py-2.5 font-headline text-title-md font-bold"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>{t('menu.restartGame')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClosePauseMenu();
                    returnToMenu();
                  }}
                  className="artisan-btn-vellum flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm px-4 py-2.5 font-headline text-title-md font-bold"
                >
                  <Home className="h-4 w-4" />
                  <span>{t('menu.backToMenu')}</span>
                </button>
              </div>
            )}
          </ArtisanPanel>
        </div>
      )}
    </>
  );
}
