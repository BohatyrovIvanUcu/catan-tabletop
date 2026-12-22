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
import { RESOURCE_CARD_META, ResourceBundlePills } from './HandAndActions.tsx';
import { ResourceBadgeIcon, ResourceCardFace } from './ResourceCardArt.tsx';
import {
  createMatchSeed,
  getPlayerDisplayName,
  PLAYER_COLOR_STYLES,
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
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#2C241E]/35 p-4 backdrop-blur-[3px]">
        <section
          aria-label={t('victory.title')}
          className="paper-modal animate-soft-in w-full max-w-2xl rounded-3xl p-6 sm:p-7"
        >
          <div className="flex flex-col items-center text-center">
            <div
              className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 shadow-md"
              style={{
                backgroundColor: winnerStyle.softBg,
                borderColor: winnerStyle.border,
              }}
            >
              <Trophy className="h-7 w-7 text-[#C8922E]" />
            </div>
            <h2 className="mt-3 text-2xl font-extrabold text-[#2C241E]">
              {t('victory.title')}
            </h2>
            <p className="mt-1 text-sm font-semibold text-[#5A4E44]">
              {t('victory.winnerBanner', {
                player: getPlayerDisplayName(winner, locale),
                count: winnerTotalVp,
              })}
            </p>
            <div className="mt-2 rounded-full bg-[#EFE5D2] px-3 py-1 text-xs font-semibold text-[#6E6155] tabular-nums">
              {t('victory.statTurns')}: {gameState.turnNumber}
            </div>
          </div>

          <div className="mt-5">
            <h3 className="mb-2 text-xs font-bold tracking-wider text-[#6E6155] uppercase">
              {t('victory.statsTitle')}
            </h3>
            <div className="paper-scroll overflow-x-auto rounded-2xl border border-[#D8CBB8]/75 bg-[#FAF4E8]/85">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#D8CBB8]/70 text-[#6E6155]">
                    <th className="px-3 py-2.5 font-bold" />
                    <th className="px-2 py-2.5 text-center font-bold">
                      {t('victory.statSettlements')}
                    </th>
                    <th className="px-2 py-2.5 text-center font-bold">
                      {t('victory.statCities')}
                    </th>
                    <th className="px-2 py-2.5 text-center font-bold">
                      {t('victory.statRoads')}
                    </th>
                    <th className="px-2 py-2.5 text-center font-bold">
                      {t('victory.statKnights')}
                    </th>
                    <th className="px-2 py-2.5 text-center font-bold">
                      {t('victory.statVpCards')}
                    </th>
                    <th className="px-2 py-2.5 text-center font-bold">
                      {t('victory.statLongestRoad')}
                    </th>
                    <th className="px-2 py-2.5 text-center font-bold">
                      {t('victory.statLargestArmy')}
                    </th>
                    <th className="px-3 py-2.5 text-right font-bold">
                      {t('victory.statTotalVp')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D8CBB8]/50">
                  {playerStats.map((row) => {
                    const st = PLAYER_COLOR_STYLES[row.player.color];
                    const isWinner = row.player.id === winner.id;
                    return (
                      <tr
                        key={row.player.id}
                        className={isWinner ? 'bg-[#DFB448]/15 font-semibold' : ''}
                      >
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-3 w-3 shrink-0 rounded-full border"
                              style={{
                                backgroundColor: st.hex,
                                borderColor: st.border,
                              }}
                            />
                            <span className="font-bold text-[#2C241E]">
                              {getPlayerDisplayName(row.player, locale)}
                            </span>
                          </div>
                        </td>
                        <td className="px-2 py-2.5 text-center tabular-nums">
                          {row.settlements}
                        </td>
                        <td className="px-2 py-2.5 text-center tabular-nums">
                          {row.cities}
                        </td>
                        <td className="px-2 py-2.5 text-center tabular-nums">
                          {row.roadLength}
                        </td>
                        <td className="px-2 py-2.5 text-center tabular-nums">
                          {row.knights}
                        </td>
                        <td className="px-2 py-2.5 text-center tabular-nums">
                          {row.vpCards}
                        </td>
                        <td className="px-2 py-2.5 text-center tabular-nums">
                          {row.hasLongestRoad ? '+2' : '—'}
                        </td>
                        <td className="px-2 py-2.5 text-center tabular-nums">
                          {row.hasLargestArmy ? '+2' : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-extrabold text-[#2C241E] tabular-nums">
                          {row.totalVp}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={returnToMenu}
              className="paper-btn-secondary inline-flex cursor-pointer items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold"
            >
              <Home className="h-4 w-4" />
              <span>{t('victory.mainMenu')}</span>
            </button>
            <button
              type="button"
              onClick={handleRestartSameConfig}
              className="paper-btn-primary inline-flex cursor-pointer items-center gap-2 rounded-2xl px-5 py-2.5 text-xs font-bold"
            >
              <RotateCcw className="h-4 w-4" />
              <span>{t('victory.playAgain')}</span>
            </button>
          </div>
        </section>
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
        const otherStyle = otherPlayer ? PLAYER_COLOR_STYLES[otherPlayer.color] : null;
        const otherName = otherPlayer ? getPlayerDisplayName(otherPlayer, locale) : '';
        const resLabel = t(`resource.${stealNotice.resource}`);

        return (
          <div
            key={stealNotice.id}
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed left-1/2 top-24 z-30 -translate-x-1/2"
          >
            <div
              className={`paper-modal animate-steal-ping flex items-center gap-3 rounded-2xl border-2 px-3.5 py-2.5 ${
                stealNotice.isHumanThief
                  ? 'border-[#C8922E]/85'
                  : 'border-[#C8433A]/75'
              }`}
            >
              <div className="relative h-14 w-11 shrink-0 overflow-hidden rounded-xl border-2 border-[#FFF9EE] shadow-md">
                <ResourceCardFace resource={stealNotice.resource} className="h-full w-full" />
              </div>
              <div className="min-w-0 pr-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-xs font-black tabular-nums ${
                      stealNotice.isHumanThief
                        ? 'bg-[#2F6343] text-[#FCF8F0]'
                        : 'bg-[#C8433A] text-[#FCF8F0]'
                    }`}
                  >
                    {stealNotice.isHumanThief ? '+1' : '−1'}
                  </span>
                  <span className="text-sm font-extrabold text-[#2C241E]">
                    {resLabel}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-[0.611rem] font-semibold text-[#5A4E44]">
                  {otherStyle && (
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border"
                      style={{
                        backgroundColor: otherStyle.hex,
                        borderColor: otherStyle.border,
                      }}
                    />
                  )}
                  <span>
                    {stealNotice.isHumanThief
                      ? t('steal.gainedBanner', { player: otherName })
                      : t('steal.lostBanner', { player: otherName })}
                  </span>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Compact Incoming Bot Trade Card (bottom-right above actions) */}
      {incomingBotTrade !== null && !pauseMenuOpen && (
        <aside
          aria-label={t('trade.incomingTitle')}
          className="paper-modal animate-soft-in pointer-events-auto fixed bottom-22 right-3 z-30 w-64 rounded-2xl p-3 sm:bottom-24 sm:right-4"
        >
          {(() => {
            const bot = gameState.players[incomingBotTrade.botId];
            if (!bot) return null;
            const style = PLAYER_COLOR_STYLES[bot.color];
            const humanCanAccept = canAfford(human.resources, incomingBotTrade.want);
            return (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <ArrowLeftRight className="h-3.5 w-3.5 text-[#C8922E]" />
                    <span className="text-xs font-extrabold text-[#2C241E]">
                      {t('trade.incomingTitle')}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8CBB8]/70 bg-[#F4ECDC]/85 px-2 py-0.5 text-[0.611rem] font-bold text-[#2C241E]">
                    <span
                      className="h-2.5 w-2.5 rounded-full border"
                      style={{
                        backgroundColor: style.hex,
                        borderColor: style.border,
                      }}
                    />
                    {getPlayerDisplayName(bot, locale)}
                  </span>
                </div>

                <div className="space-y-1.5 rounded-xl border border-[#D8CBB8]/65 bg-[#F8F1E4]/85 p-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[0.611rem] font-bold text-[#C8433A]">
                      {t('trade.youGive')}:
                    </span>
                    <ResourceBundlePills bundle={incomingBotTrade.want} locale={locale} />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[0.611rem] font-bold text-[#2F6343]">
                      {t('trade.youWant')}:
                    </span>
                    <ResourceBundlePills bundle={incomingBotTrade.give} locale={locale} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => respondToIncomingBotTrade(false)}
                    className="paper-btn-secondary cursor-pointer rounded-xl px-2.5 py-1.5 text-xs font-bold"
                  >
                    {t('trade.rejectOffer')}
                  </button>
                  <button
                    type="button"
                    disabled={!humanCanAccept}
                    onClick={() => respondToIncomingBotTrade(true)}
                    className="paper-btn-forest cursor-pointer rounded-xl px-2.5 py-1.5 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {t('trade.acceptOffer')}
                  </button>
                </div>
              </div>
            );
          })()}
        </aside>
      )}

      {/* DISCARD Modal */}
      {humanPendingDiscard && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#2C241E]/30 p-4 backdrop-blur-[2px]">
          <section
            aria-label={t('discard.title')}
            className="paper-modal animate-soft-in w-full max-w-md rounded-3xl p-5 sm:p-6"
          >
            <h2 className="text-lg font-bold text-[#2C241E]">{t('discard.title')}</h2>
            <p className="mt-1 text-xs text-[#6E6155]">
              {t('discard.prompt', { count: requiredDiscard })}
            </p>

            <div className="mt-4 space-y-2.5">
              {RESOURCE_TYPES.filter((res) => human.resources[res] > 0).map((res) => {
                const meta = RESOURCE_CARD_META[res];
                const maxOwned = human.resources[res];
                const current = discardBundle[res];
                return (
                  <div
                    key={res}
                    className="flex items-center justify-between rounded-2xl border border-[#D8CBB8]/70 bg-[#F8F1E4]/80 px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <ResourceBadgeIcon resource={res} className="h-8 w-8 rounded-lg" />
                      <div>
                        <div className="text-xs font-bold text-[#2C241E]">
                          {t(meta.labelKey)}
                        </div>
                        <div className="tabular-nums text-[0.611rem] text-[#6E6155]">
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
                        className="paper-btn-secondary flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="tabular-nums w-6 text-center text-sm font-bold">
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
                        className="paper-btn-secondary flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex items-center justify-between">
              <span className="tabular-nums text-xs font-bold text-[#5A4E44]">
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
                className="paper-btn-primary cursor-pointer rounded-xl px-4 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-45"
              >
                {t('discard.confirm')}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* STEAL Victim Modal */}
      {humanStealActive && stealVictims.length > 0 && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#2C241E]/30 p-4 backdrop-blur-[2px]">
          <section
            aria-label={t('steal.title')}
            className="paper-modal animate-soft-in w-full max-w-sm rounded-3xl p-5 sm:p-6"
          >
            <h2 className="text-lg font-bold text-[#2C241E]">{t('steal.title')}</h2>
            <p className="mt-1 text-xs text-[#6E6155]">{t('steal.prompt')}</p>

            <div className="mt-4 space-y-2">
              {stealVictims.map((vid) => {
                const victim = gameState.players[vid];
                const style = PLAYER_COLOR_STYLES[victim.color];
                const cardsCount = getTotalResourceCount(victim.resources);
                return (
                  <button
                    key={vid}
                    type="button"
                    onClick={() =>
                      dispatchHumanAction({ type: 'STEAL_CARD', victimId: vid })
                    }
                    className="paper-btn-secondary flex w-full cursor-pointer items-center justify-between rounded-2xl px-4 py-3 text-left"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3.5 w-3.5 rounded-full border"
                        style={{
                          backgroundColor: style.hex,
                          borderColor: style.border,
                        }}
                      />
                      <span className="text-sm font-bold text-[#2C241E]">
                        {getPlayerDisplayName(victim, locale)}
                      </span>
                    </div>
                    <span className="tabular-nums text-xs font-semibold text-[#6E6155]">
                      {t('steal.cardsInHand', { count: cardsCount })}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* Year of Plenty Modal */}
      {activeDevModal === 'year_of_plenty' && gameState.phase === 'MAIN' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#2C241E]/30 p-4 backdrop-blur-[2px]"
          onClick={onCloseDevModal}
        >
          <section
            aria-label={t('yearOfPlenty.title')}
            onClick={(e) => e.stopPropagation()}
            className="paper-modal animate-soft-in w-full max-w-md rounded-3xl p-5 sm:p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#2C241E]">
                {t('yearOfPlenty.title')}
              </h2>
              <button
                type="button"
                onClick={onCloseDevModal}
                aria-label={t('action.close')}
                className="cursor-pointer rounded-xl p-1.5 text-[#6E6155] hover:bg-[#EFE5D2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-[#6E6155]">{t('yearOfPlenty.prompt')}</p>

            <div className="mt-4 grid grid-cols-5 gap-2">
              {RESOURCE_TYPES.map((res) => {
                const meta = RESOURCE_CARD_META[res];
                const picked = yopPickedCountFor(res);
                const stockLeft = gameState.bank[res] - picked;
                const canAdd =
                  yopSelected.length < yopTargetCount && stockLeft >= 1;

                return (
                  <div
                    key={res}
                    className={`flex flex-col items-center rounded-2xl border p-2 ${
                      picked > 0
                        ? 'border-[#2F6343] bg-[#F1F8F3]'
                        : 'border-[#D8CBB8] bg-[#F8F1E4]/80'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={!canAdd}
                      onClick={() => setYopSelected((prev) => [...prev, res])}
                      className="flex w-full cursor-pointer flex-col items-center disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <div className="h-12 w-10 overflow-hidden rounded-lg border border-[#D8CBB8]/80 shadow-xs">
                        <ResourceCardFace resource={res} className="h-full w-full" />
                      </div>
                      <span className="mt-1 truncate text-[0.611rem] font-bold text-[#2C241E]">
                        {t(meta.labelKey)}
                      </span>
                    </button>
                    <span className="tabular-nums text-[0.556rem] text-[#6E6155]">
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
                        className="mt-1 cursor-pointer rounded-md bg-[#2F6343] px-2 py-0.5 text-[0.556rem] font-bold text-white"
                      >
                        ×{picked}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex items-center justify-between">
              <span className="tabular-nums text-xs font-bold text-[#5A4E44]">
                {t('yearOfPlenty.selected', { selected: yopSelected.length })}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onCloseDevModal}
                  className="paper-btn-secondary cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold"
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
                  className="paper-btn-forest cursor-pointer rounded-xl px-4 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {t('action.confirm')}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Monopoly Modal */}
      {activeDevModal === 'monopoly' && gameState.phase === 'MAIN' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#2C241E]/30 p-4 backdrop-blur-[2px]"
          onClick={onCloseDevModal}
        >
          <section
            aria-label={t('monopoly.title')}
            onClick={(e) => e.stopPropagation()}
            className="paper-modal animate-soft-in w-full max-w-md rounded-3xl p-5 sm:p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#2C241E]">{t('monopoly.title')}</h2>
              <button
                type="button"
                onClick={onCloseDevModal}
                aria-label={t('action.close')}
                className="cursor-pointer rounded-xl p-1.5 text-[#6E6155] hover:bg-[#EFE5D2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-[#6E6155]">{t('monopoly.prompt')}</p>

            <div className="mt-4 grid grid-cols-5 gap-2">
              {RESOURCE_TYPES.map((res) => {
                const meta = RESOURCE_CARD_META[res];
                const selected = monopolyResource === res;
                return (
                  <button
                    key={res}
                    type="button"
                    onClick={() => setMonopolyResource(res)}
                    className={`relative flex cursor-pointer flex-col items-center rounded-2xl border p-2 transition-all ${
                      selected
                        ? 'border-[#C8433A] bg-[#FCF4EC] ring-2 ring-[#C8433A]/35'
                        : 'border-[#D8CBB8] bg-[#F8F1E4]/80 hover:bg-[#F2E9D6]'
                    }`}
                  >
                    {selected && (
                      <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#C8433A] text-white">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    )}
                    <div className="h-12 w-10 overflow-hidden rounded-lg border border-[#D8CBB8]/80 shadow-xs">
                      <ResourceCardFace resource={res} className="h-full w-full" />
                    </div>
                    <span className="mt-1.5 truncate text-[0.611rem] font-bold text-[#2C241E]">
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
                className="paper-btn-secondary cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold"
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
                className="paper-btn-primary cursor-pointer rounded-xl px-4 py-2 text-xs font-bold"
              >
                {t('action.confirm')}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Pause / In-Game Menu Modal */}
      {pauseMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#2C241E]/35 p-4 backdrop-blur-[2px]"
          onClick={onClosePauseMenu}
        >
          <section
            aria-label={
              pauseView === 'settings' ? t('controls.settings') : t('menu.pauseTitle')
            }
            onClick={(e) => e.stopPropagation()}
            className="paper-modal paper-scroll animate-soft-in max-h-[90vh] w-full max-w-sm overflow-y-auto rounded-3xl p-6"
          >
            <div className="flex items-center justify-between gap-2">
              {pauseView === 'settings' ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPauseView('main')}
                    aria-label={t('controls.back')}
                    className="cursor-pointer rounded-xl p-1.5 text-[#6E6155] transition-colors hover:bg-[#EFE5D2] hover:text-[#2C241E]"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <h2 className="text-lg font-bold text-[#2C241E]">
                    {t('controls.settings')}
                  </h2>
                </div>
              ) : (
                <h2 className="text-lg font-bold text-[#2C241E]">
                  {t('menu.pauseTitle')}
                </h2>
              )}
              <button
                type="button"
                onClick={onClosePauseMenu}
                aria-label={t('action.close')}
                className="cursor-pointer rounded-xl p-1.5 text-[#6E6155] hover:bg-[#EFE5D2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {pauseView === 'settings' ? (
              <div className="animate-soft-in mt-4">
                <SettingsPanel
                  isFullscreen={isFullscreen}
                  onToggleFullscreen={onToggleFullscreen}
                />
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={onClosePauseMenu}
                  className="paper-btn-forest w-full cursor-pointer rounded-2xl px-4 py-2.5 text-sm font-bold"
                >
                  {t('menu.resumeGame')}
                </button>

                {/* Building Costs expandable section inside menu */}
                <div>
                  <button
                    type="button"
                    onClick={() => setPauseCostsOpen((v) => !v)}
                    aria-expanded={pauseCostsOpen}
                    className="paper-btn-secondary flex w-full cursor-pointer items-center justify-between rounded-2xl px-4 py-2.5 text-sm font-bold"
                  >
                    <span className="inline-flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-[#C8922E]" />
                      <span>{t('costs.title')}</span>
                    </span>
                    {pauseCostsOpen ? (
                      <ChevronUp className="h-4 w-4 text-[#6E6155]" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[#6E6155]" />
                    )}
                  </button>

                  {pauseCostsOpen && (
                    <div className="animate-soft-in mt-2 rounded-2xl border border-[#D8CBB8]/75 bg-[#FAF4E8]/90 p-3">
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
                            className="border-b border-[#D8CBB8]/45 pb-2 last:border-b-0 last:pb-0"
                          >
                            <div className="flex items-center justify-between text-xs font-bold text-[#2C241E]">
                              <span>{t(item.titleKey)}</span>
                              {'vpCount' in item && item.vpCount && (
                                <span className="rounded-md bg-[#2F6343]/12 px-1.5 py-0.5 text-[0.556rem] font-bold text-[#2F6343]">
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
                  className="paper-btn-secondary flex w-full cursor-pointer items-center justify-between rounded-2xl px-4 py-2.5 text-sm font-bold"
                >
                  <span className="inline-flex items-center gap-2">
                    <Settings className="h-4 w-4 text-[#6E6155]" />
                    <span>{t('controls.settings')}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-[#6E6155]" />
                </button>

                <button
                  type="button"
                  onClick={handleRestartSameConfig}
                  className="paper-btn-secondary flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold"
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
                  className="paper-btn-secondary flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold"
                >
                  <Home className="h-4 w-4" />
                  <span>{t('menu.backToMenu')}</span>
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
