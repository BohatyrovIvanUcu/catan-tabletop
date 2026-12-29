import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Clock, Minus, Plus, Store, Users, X } from 'lucide-react';
import {
  canAfford,
  getBoardMode,
  getPlayerHarborRate,
  getTotalResourceCount,
} from '../engine/rules.ts';
import {
  RESOURCE_TYPES,
  getBankInitialCount,
  type ResourceBundle,
  type ResourceType,
} from '../engine/types.ts';
import { translate, type I18nKey } from '../i18n/index.ts';
import type { TradeSeatResponse } from '../multiplayer/protocol.ts';
import { useGameStore } from '../store/gameStore.ts';
import {
  ArtisanPanel,
  BrassSegmentedControl,
  GoldDivider,
  HeraldicShield,
} from './ArtisanPrimitives.tsx';
import { RESOURCE_CARD_META, ResourceBundlePills } from './HandAndActions.tsx';
import { ResourceCardFace } from './ResourceCardArt.tsx';
import { getPlayerDisplayName } from './MainMenu.tsx';
import { useViewportProfile } from './useMobileLandscape.ts';

function createZeroBundle(): ResourceBundle {
  return { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
}

export function TradeModal(): React.JSX.Element | null {
  const gameState = useGameStore((s) => s.gameState);
  const gameMode = useGameStore((s) => s.gameMode);
  const mpRoom = useGameStore((s) => s.mpRoom);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const locale = useGameStore((s) => s.locale);
  const tradeModalOpen = useGameStore((s) => s.tradeModalOpen);
  const pendingHumanOffer = useGameStore((s) => s.pendingHumanOffer);
  const botResponses = useGameStore((s) => s.botResponses);
  const activeOnlineTrade = useGameStore((s) => s.activeOnlineTrade);
  const setTradeModalOpen = useGameStore((s) => s.setTradeModalOpen);
  const dispatchHumanAction = useGameStore((s) => s.dispatchHumanAction);
  const proposeHumanTrade = useGameStore((s) => s.proposeHumanTrade);
  const acceptBotResponse = useGameStore((s) => s.acceptBotResponse);
  const cancelOnlineTrade = useGameStore((s) => s.cancelOnlineTrade);

  const [activeTab, setActiveTab] = useState<'bank' | 'bots'>('bank');
  const [bankGive, setBankGive] = useState<ResourceType>('lumber');
  const [bankWant, setBankWant] = useState<ResourceType>('brick');

  const [giveBundle, setGiveBundle] = useState<ResourceBundle>(createZeroBundle);
  const [wantBundle, setWantBundle] = useState<ResourceBundle>(createZeroBundle);
  const { isPhoneLandscape } = useViewportProfile();

  const isAdaptedTurn = gameState?.pairedTurnStage === 'SECOND';
  useEffect(() => {
    if (tradeModalOpen) {
      setGiveBundle(createZeroBundle());
      setWantBundle(createZeroBundle());
      if (isAdaptedTurn) {
        setActiveTab('bank');
      }
    }
  }, [tradeModalOpen, gameState?.turnNumber, isAdaptedTurn]);

  const human = gameState?.players[localPlayerId] ?? null;
  const isHumanMain = Boolean(
    gameState &&
      human &&
      gameState.phase === 'MAIN' &&
      gameState.players[gameState.currentPlayerIndex]?.id === human.id,
  );

  const partners = useMemo(
    () => (gameState ? gameState.players.filter((p) => p.id !== localPlayerId) : []),
    [gameState, localPlayerId],
  );

  if (!tradeModalOpen || !gameState || !human || !isHumanMain) {
    return null;
  }

  const t = (key: I18nKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);

  const bankRate = getPlayerHarborRate(gameState, human.id, bankGive);
  const canExecuteBank =
    bankGive !== bankWant &&
    human.resources[bankGive] >= bankRate &&
    gameState.bank[bankWant] >= 1;

  const giveTotal = getTotalResourceCount(giveBundle);
  const wantTotal = getTotalResourceCount(wantBundle);
  const allowOneSided =
    gameMode === 'online' &&
    (mpRoom
      ? mpRoom.seats.some(
          (s) => s.seatIndex !== localPlayerId && s.kind === 'human' && !s.botTakeover,
        )
      : true);
  const isOneSidedGive = allowOneSided && giveTotal > 0 && wantTotal === 0;
  const isOneSidedWant = allowOneSided && giveTotal === 0 && wantTotal > 0;
  const canProposeBots =
    (allowOneSided ? giveTotal + wantTotal > 0 : giveTotal > 0 && wantTotal > 0) &&
    canAfford(human.resources, giveBundle);

  const updateGive = (res: ResourceType, delta: number) => {
    setGiveBundle((prev) => {
      const nextVal = Math.max(0, Math.min(human.resources[res], prev[res] + delta));
      return { ...prev, [res]: nextVal };
    });
    if (delta > 0) {
      setWantBundle((prev) => (prev[res] > 0 ? { ...prev, [res]: 0 } : prev));
    }
  };

  const updateWant = (res: ResourceType, delta: number) => {
    const bankCap = getBankInitialCount(getBoardMode(gameState));
    setWantBundle((prev) => {
      const nextVal = Math.max(0, Math.min(bankCap, prev[res] + delta));
      return { ...prev, [res]: nextVal };
    });
    if (delta > 0) {
      setGiveBundle((prev) => (prev[res] > 0 ? { ...prev, [res]: 0 } : prev));
    }
  };

  const handleSelectBankGive = (res: ResourceType) => {
    setBankGive(res);
    if (res === bankWant) {
      const fallback = RESOURCE_TYPES.find((r) => r !== res);
      if (fallback) setBankWant(fallback);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-30 flex items-center justify-center bg-walnut/65 backdrop-blur-[2px] ${
        isPhoneLandscape ? 'p-2' : 'p-4'
      }`}
      onClick={() => setTradeModalOpen(false)}
    >
      <ArtisanPanel
        as="section"
        aria-label={t('trade.title')}
        onClick={(e) => e.stopPropagation()}
        outerClassName={`animate-soft-in w-full ${
          isPhoneLandscape ? 'max-w-2xl' : 'max-w-xl'
        }`}
        innerClassName={`artisan-scroll overflow-y-auto ${
          isPhoneLandscape ? 'max-h-[94dvh] p-2.5' : 'max-h-[88vh] p-5 sm:p-6'
        }`}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="h-5 w-5 text-crimson" />
            <h2 className="font-headline text-headline-md font-bold text-ink">
              {t('trade.title')}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {!isAdaptedTurn && (
              <BrassSegmentedControl
                ariaLabel={t('trade.title')}
                value={activeTab}
                onChange={setActiveTab}
                options={[
                  {
                    value: 'bank' as const,
                    label: (
                      <span className="inline-flex items-center gap-1.5">
                        <Store className="h-3.5 w-3.5" />
                        <span>{t('trade.tabBank')}</span>
                      </span>
                    ),
                  },
                  {
                    value: 'bots' as const,
                    label: (
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5" />
                        <span>
                          {gameMode === 'online' ? t('trade.tabPlayers') : t('trade.tabBots')}
                        </span>
                      </span>
                    ),
                  },
                ]}
              />
            )}

            <button
              type="button"
              onClick={() => setTradeModalOpen(false)}
              aria-label={t('action.close')}
              className="artisan-btn-vellum cursor-pointer rounded-sm p-1.5 text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <GoldDivider className={isPhoneLandscape ? 'my-1.5' : 'my-3.5'} />

        {isAdaptedTurn && (
          <div className="mb-3 rounded-sm border border-gold/70 bg-vellum-deep/85 px-3 py-2 font-body text-label-sm font-bold text-ink">
            {t('paired.adaptedTradeOnly')}
          </div>
        )}

        {/* Tab 1: Bank & Harbors */}
        {activeTab === 'bank' || isAdaptedTurn ? (
          <div className={isPhoneLandscape ? 'space-y-2' : 'space-y-4'}>
            <div>
              <div
                className={`flex items-center justify-between font-body text-label-sm font-bold text-ink-soft ${
                  isPhoneLandscape ? 'mb-1' : 'mb-2'
                }`}
              >
                <span>{t('trade.youGive')}</span>
                <span className="rounded-sm border border-gold/60 bg-forest px-2 py-0.5 font-mono text-[0.611rem] font-bold text-gold-bright tabular-nums">
                  {t('trade.bestRate', { rate: bankRate })}
                </span>
              </div>
              <div className={`grid grid-cols-5 ${isPhoneLandscape ? 'gap-1.5' : 'gap-2'}`}>
                {RESOURCE_TYPES.map((res) => {
                  const meta = RESOURCE_CARD_META[res];
                  const rate = getPlayerHarborRate(gameState, human.id, res);
                  const owned = human.resources[res];
                  const affordable = owned >= rate;
                  const selected = bankGive === res;

                  return (
                    <button
                      key={res}
                      type="button"
                      onClick={() => handleSelectBankGive(res)}
                      className={`flex cursor-pointer items-center justify-center rounded-sm border-2 transition-all focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-crimson ${
                        isPhoneLandscape ? 'flex-row gap-1.5 p-1.5' : 'flex-col p-2'
                      } ${
                        selected
                          ? 'bevel-vellum border-crimson bg-vellum ring-1 ring-crimson/40'
                          : 'border-gold/55 bg-vellum-deep/75 hover:border-gold hover:bg-vellum'
                      } ${!affordable ? 'opacity-60' : ''}`}
                    >
                      <div
                        className={`shrink-0 overflow-hidden rounded-sm border border-ink/50 shadow-xs ${
                          isPhoneLandscape ? 'h-8 w-6' : 'h-12 w-10'
                        }`}
                      >
                        <ResourceCardFace resource={res} className="h-full w-full" />
                      </div>
                      <div
                        className={`flex min-w-0 flex-col ${
                          isPhoneLandscape ? 'items-start leading-tight' : 'items-center'
                        }`}
                      >
                        <span
                          className={`truncate font-headline font-bold text-ink ${
                            isPhoneLandscape ? 'text-[0.68rem]' : 'mt-1.5 text-[0.722rem]'
                          }`}
                        >
                          {t(meta.labelKey)}
                        </span>
                        <span className="font-mono text-[0.556rem] font-bold text-ink-soft tabular-nums">
                          {owned} ({rate}:1)
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div
                className={`font-body text-label-sm font-bold text-ink-soft ${
                  isPhoneLandscape ? 'mb-1' : 'mb-2'
                }`}
              >
                {t('trade.youWant')}
              </div>
              <div className={`grid grid-cols-5 ${isPhoneLandscape ? 'gap-1.5' : 'gap-2'}`}>
                {RESOURCE_TYPES.map((res) => {
                  const meta = RESOURCE_CARD_META[res];
                  const stock = gameState.bank[res];
                  const disabled = res === bankGive || stock < 1;
                  const selected = bankWant === res;

                  return (
                    <button
                      key={res}
                      type="button"
                      disabled={disabled}
                      onClick={() => setBankWant(res)}
                      className={`flex items-center justify-center rounded-sm border-2 transition-all focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-crimson ${
                        isPhoneLandscape ? 'flex-row gap-1.5 p-1.5' : 'flex-col p-2'
                      } ${
                        disabled
                          ? 'cursor-not-allowed border-gold/30 bg-vellum-deep/45 opacity-45'
                          : selected
                            ? 'bevel-vellum cursor-pointer border-forest bg-vellum ring-1 ring-forest/45'
                            : 'cursor-pointer border-gold/55 bg-vellum-deep/75 hover:border-gold hover:bg-vellum'
                      }`}
                    >
                      <div
                        className={`shrink-0 overflow-hidden rounded-sm border border-ink/50 shadow-xs ${
                          isPhoneLandscape ? 'h-8 w-6' : 'h-12 w-10'
                        }`}
                      >
                        <ResourceCardFace resource={res} className="h-full w-full" />
                      </div>
                      <div
                        className={`flex min-w-0 flex-col ${
                          isPhoneLandscape ? 'items-start leading-tight' : 'items-center'
                        }`}
                      >
                        <span
                          className={`truncate font-headline font-bold text-ink ${
                            isPhoneLandscape ? 'text-[0.68rem]' : 'mt-1.5 text-[0.722rem]'
                          }`}
                        >
                          {t(meta.labelKey)}
                        </span>
                        <span className="font-mono text-[0.556rem] font-bold text-ink-soft tabular-nums">
                          {t('hud.bank')}: {stock}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-sm border border-gold/65 bg-vellum-deep/80 ${
                isPhoneLandscape ? 'px-3 py-1.5' : 'px-4 py-3'
              }`}
            >
              <div className="font-mono text-label-sm font-bold text-ink tabular-nums">
                {bankRate} × {t(RESOURCE_CARD_META[bankGive].labelKey)} → 1 ×{' '}
                {t(RESOURCE_CARD_META[bankWant].labelKey)}
              </div>
              <button
                type="button"
                disabled={!canExecuteBank}
                onClick={() =>
                  dispatchHumanAction({
                    type: 'MARITIME_TRADE',
                    give: bankGive,
                    giveCount: bankRate,
                    receive: bankWant,
                  })
                }
                className="artisan-btn-forest cursor-pointer rounded-sm px-4 py-2 font-headline text-title-md font-bold disabled:cursor-not-allowed disabled:opacity-45"
              >
                {t('trade.executeBank')}
              </button>
            </div>
          </div>
        ) : (
          /* Tab 2: Bots (matching 5-card layout with square steppers) */
          <div className={isPhoneLandscape ? 'space-y-2' : 'space-y-4'}>
            {/* You Give */}
            <div>
              <div
                className={`font-body text-label-sm font-bold text-ink-soft ${
                  isPhoneLandscape ? 'mb-1' : 'mb-2'
                }`}
              >
                {t('trade.youGive')}
              </div>
              <div className={`grid grid-cols-5 ${isPhoneLandscape ? 'gap-1.5' : 'gap-2'}`}>
                {RESOURCE_TYPES.map((res) => {
                  const meta = RESOURCE_CARD_META[res];
                  const owned = human.resources[res];
                  const val = giveBundle[res];
                  const selected = val > 0;
                  const canInc = val < owned;

                  return (
                    <div
                      key={res}
                      className={`flex flex-col items-center rounded-sm border-2 transition-all ${
                        isPhoneLandscape ? 'p-1' : 'p-2'
                      } ${
                        selected
                          ? 'bevel-vellum border-crimson bg-vellum'
                          : 'border-gold/55 bg-vellum-deep/75'
                      } ${owned === 0 ? 'opacity-55' : ''}`}
                    >
                      <button
                        type="button"
                        disabled={!canInc}
                        onClick={() => updateGive(res, 1)}
                        className={`flex w-full cursor-pointer items-center justify-center disabled:cursor-not-allowed ${
                          isPhoneLandscape ? 'flex-row gap-1' : 'flex-col'
                        }`}
                      >
                        <div
                          className={`shrink-0 overflow-hidden rounded-sm border border-ink/50 shadow-xs ${
                            isPhoneLandscape ? 'h-7 w-5.5' : 'h-12 w-10'
                          }`}
                        >
                          <ResourceCardFace resource={res} className="h-full w-full" />
                        </div>
                        <div
                          className={`flex min-w-0 flex-col ${
                            isPhoneLandscape ? 'items-start leading-tight' : 'items-center'
                          }`}
                        >
                          <span
                            className={`truncate font-headline font-bold text-ink ${
                              isPhoneLandscape ? 'text-[0.68rem]' : 'mt-1.5 text-[0.722rem]'
                            }`}
                          >
                            {t(meta.labelKey)}
                          </span>
                          <span className="font-mono text-[0.556rem] font-bold text-ink-soft tabular-nums">
                            ({owned})
                          </span>
                        </div>
                      </button>

                      <div
                        className={`flex items-center gap-1 ${
                          isPhoneLandscape ? 'mt-1' : 'mt-1.5'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={val <= 0}
                          onClick={() => updateGive(res, -1)}
                          aria-label={`- ${t(meta.labelKey)}`}
                          className={`artisan-btn-vellum flex cursor-pointer items-center justify-center rounded-sm disabled:cursor-not-allowed disabled:opacity-35 ${
                            isPhoneLandscape ? 'h-7 w-7' : 'h-5 w-5'
                          }`}
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-4 text-center font-mono text-label-sm font-bold text-ink tabular-nums">
                          {val}
                        </span>
                        <button
                          type="button"
                          disabled={!canInc}
                          onClick={() => updateGive(res, 1)}
                          aria-label={`+ ${t(meta.labelKey)}`}
                          className={`artisan-btn-vellum flex cursor-pointer items-center justify-center rounded-sm disabled:cursor-not-allowed disabled:opacity-35 ${
                            isPhoneLandscape ? 'h-7 w-7' : 'h-5 w-5'
                          }`}
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* You Want */}
            <div>
              <div
                className={`font-body text-label-sm font-bold text-ink-soft ${
                  isPhoneLandscape ? 'mb-1' : 'mb-2'
                }`}
              >
                {t('trade.youWant')}
              </div>
              <div className={`grid grid-cols-5 ${isPhoneLandscape ? 'gap-1.5' : 'gap-2'}`}>
                {RESOURCE_TYPES.map((res) => {
                  const meta = RESOURCE_CARD_META[res];
                  const val = wantBundle[res];
                  const selected = val > 0;
                  const canInc = val < 19;

                  return (
                    <div
                      key={res}
                      className={`flex flex-col items-center rounded-sm border-2 transition-all ${
                        isPhoneLandscape ? 'p-1' : 'p-2'
                      } ${
                        selected
                          ? 'bevel-vellum border-forest bg-vellum'
                          : 'border-gold/55 bg-vellum-deep/75'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={!canInc}
                        onClick={() => updateWant(res, 1)}
                        className={`flex w-full cursor-pointer items-center justify-center disabled:cursor-not-allowed ${
                          isPhoneLandscape ? 'flex-row gap-1' : 'flex-col'
                        }`}
                      >
                        <div
                          className={`shrink-0 overflow-hidden rounded-sm border border-ink/50 shadow-xs ${
                            isPhoneLandscape ? 'h-7 w-5.5' : 'h-12 w-10'
                          }`}
                        >
                          <ResourceCardFace resource={res} className="h-full w-full" />
                        </div>
                        <span
                          className={`truncate font-headline font-bold text-ink ${
                            isPhoneLandscape ? 'text-[0.68rem]' : 'mt-1.5 text-[0.722rem]'
                          }`}
                        >
                          {t(meta.labelKey)}
                        </span>
                      </button>

                      <div
                        className={`flex items-center gap-1 ${
                          isPhoneLandscape ? 'mt-1' : 'mt-1.5'
                        }`}
                      >
                        <button
                          type="button"
                          disabled={val <= 0}
                          onClick={() => updateWant(res, -1)}
                          aria-label={`- ${t(meta.labelKey)}`}
                          className={`artisan-btn-vellum flex cursor-pointer items-center justify-center rounded-sm disabled:cursor-not-allowed disabled:opacity-35 ${
                            isPhoneLandscape ? 'h-7 w-7' : 'h-5 w-5'
                          }`}
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-4 text-center font-mono text-label-sm font-bold text-ink tabular-nums">
                          {val}
                        </span>
                        <button
                          type="button"
                          disabled={!canInc}
                          onClick={() => updateWant(res, 1)}
                          aria-label={`+ ${t(meta.labelKey)}`}
                          className={`artisan-btn-vellum flex cursor-pointer items-center justify-center rounded-sm disabled:cursor-not-allowed disabled:opacity-35 ${
                            isPhoneLandscape ? 'h-7 w-7' : 'h-5 w-5'
                          }`}
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="font-body text-label-sm text-ink-soft">
                {!canProposeBots
                  ? allowOneSided
                    ? t('trade.noValidOfferOnline')
                    : t('trade.noValidOffer')
                  : isOneSidedGive
                    ? t('trade.oneSidedGiveHint')
                    : isOneSidedWant
                      ? t('trade.oneSidedWantHint')
                      : ''}
              </span>
              <div className="flex items-center gap-2">
                {gameMode === 'online' &&
                  activeOnlineTrade &&
                  activeOnlineTrade.proposerId === localPlayerId && (
                    <button
                      type="button"
                      onClick={() => cancelOnlineTrade()}
                      className="artisan-btn-vellum cursor-pointer rounded-sm px-3 py-2 font-headline text-title-md font-bold"
                    >
                      {t('trade.cancelOffer')}
                    </button>
                  )}
                <button
                  type="button"
                  disabled={!canProposeBots}
                  onClick={() => proposeHumanTrade(giveBundle, wantBundle)}
                  className="artisan-btn-crimson cursor-pointer rounded-sm px-4 py-2 font-headline text-title-md font-bold disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {isOneSidedGive
                    ? t('trade.proposeTransfer')
                    : isOneSidedWant
                      ? t('trade.proposeRequest')
                      : gameMode === 'online'
                        ? t('trade.proposeTable')
                        : t('trade.proposeBots')}
                </button>
              </div>
            </div>

            {/* Partner Responses (Offline bots or Online live humans + bots) */}
            {(() => {
              const onlineOffer =
                gameMode === 'online' && activeOnlineTrade?.proposerId === localPlayerId
                  ? activeOnlineTrade
                  : null;
              const activeOffer = onlineOffer ?? pendingHumanOffer;
              if (!activeOffer) return null;

              return (
                <div className="space-y-2 border-t border-gold/45 pt-3">
                  {partners.map((partner) => {
                    const response: TradeSeatResponse | undefined = onlineOffer
                      ? onlineOffer.responses[partner.id]
                      : botResponses[partner.id];
                    if (!response) return null;

                    const canAcceptDirect =
                      response.kind === 'ACCEPT' &&
                      canAfford(human.resources, activeOffer.give) &&
                      (gameMode === 'online' ||
                        canAfford(partner.resources, activeOffer.want));

                    const canAcceptCounter =
                      response.kind === 'COUNTER' &&
                      canAfford(human.resources, response.give) &&
                      (gameMode === 'online' ||
                        canAfford(partner.resources, response.want));

                    return (
                      <div
                        key={partner.id}
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-sm border px-3 py-2.5 transition-colors ${
                          response.kind === 'REJECT'
                            ? 'border-gold/40 bg-vellum-deep/65 opacity-75'
                            : response.kind === 'ACCEPT'
                              ? 'border-forest bg-vellum'
                              : response.kind === 'PENDING'
                                ? 'border-gold/60 bg-vellum/85'
                                : 'border-gold bg-vellum'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <HeraldicShield color={partner.color} className="h-4.5 w-4" />
                          <span className="font-headline text-title-md font-bold text-ink">
                            {getPlayerDisplayName(partner, locale, localPlayerId, gameMode)}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 font-body text-[0.611rem] font-bold ${
                              response.kind === 'ACCEPT'
                                ? 'border-forest/50 bg-forest/15 text-forest'
                                : response.kind === 'COUNTER'
                                  ? 'border-gold bg-gold/25 text-gold-ink'
                                  : response.kind === 'PENDING'
                                    ? 'border-gold/55 bg-gold/12 text-ink-soft'
                                    : 'border-gold/40 bg-vellum-deep text-ink-soft'
                            }`}
                          >
                            {response.kind === 'ACCEPT' && <Check className="h-3 w-3 stroke-[3]" />}
                            {response.kind === 'COUNTER' && <ArrowLeftRight className="h-3 w-3" />}
                            {response.kind === 'PENDING' && <Clock className="h-3 w-3" />}
                            {response.kind === 'REJECT' && <X className="h-3 w-3 stroke-[2.5]" />}
                            {t(`trade.status.${response.kind}`)}
                          </span>
                        </div>

                        {response.kind === 'ACCEPT' && (
                          <button
                            type="button"
                            disabled={!canAcceptDirect}
                            onClick={() => acceptBotResponse(partner.id)}
                            className="artisan-btn-forest cursor-pointer rounded-sm px-3 py-1.5 font-headline text-title-md font-bold disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            {t('trade.acceptOffer')}
                          </button>
                        )}

                        {response.kind === 'COUNTER' && (
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 font-body text-[0.611rem] text-ink-soft">
                              <span className="font-bold">{t('trade.youGive')}:</span>
                              <ResourceBundlePills bundle={response.give} locale={locale} />
                              <span className="font-bold">{t('trade.youWant')}:</span>
                              <ResourceBundlePills bundle={response.want} locale={locale} />
                            </div>
                            <button
                              type="button"
                              disabled={!canAcceptCounter}
                              title={
                                !canAcceptCounter ? t('trade.noValidOffer') : undefined
                              }
                              onClick={() => acceptBotResponse(partner.id)}
                              className="artisan-btn-forest cursor-pointer rounded-sm px-3 py-1.5 font-headline text-title-md font-bold disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              {t('trade.acceptCounter')}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        )}
      </ArtisanPanel>
    </div>
  );
}
