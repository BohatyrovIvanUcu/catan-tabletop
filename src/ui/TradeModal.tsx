import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Minus, Plus, Store, Users, X } from 'lucide-react';
import {
  canAfford,
  getPlayerHarborRate,
  getTotalResourceCount,
} from '../engine/rules.ts';
import {
  RESOURCE_TYPES,
  type ResourceBundle,
  type ResourceType,
} from '../engine/types.ts';
import { translate, type I18nKey } from '../i18n/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { RESOURCE_CARD_META, ResourceBundlePills } from './HandAndActions.tsx';
import { ResourceCardFace } from './ResourceCardArt.tsx';
import { getPlayerDisplayName, PLAYER_COLOR_STYLES } from './MainMenu.tsx';

function createZeroBundle(): ResourceBundle {
  return { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
}

export function TradeModal(): React.JSX.Element | null {
  const gameState = useGameStore((s) => s.gameState);
  const locale = useGameStore((s) => s.locale);
  const tradeModalOpen = useGameStore((s) => s.tradeModalOpen);
  const pendingHumanOffer = useGameStore((s) => s.pendingHumanOffer);
  const botResponses = useGameStore((s) => s.botResponses);
  const setTradeModalOpen = useGameStore((s) => s.setTradeModalOpen);
  const dispatchHumanAction = useGameStore((s) => s.dispatchHumanAction);
  const proposeHumanTrade = useGameStore((s) => s.proposeHumanTrade);
  const acceptBotResponse = useGameStore((s) => s.acceptBotResponse);

  const [activeTab, setActiveTab] = useState<'bank' | 'bots'>('bank');
  const [bankGive, setBankGive] = useState<ResourceType>('lumber');
  const [bankWant, setBankWant] = useState<ResourceType>('brick');

  const [giveBundle, setGiveBundle] = useState<ResourceBundle>(createZeroBundle);
  const [wantBundle, setWantBundle] = useState<ResourceBundle>(createZeroBundle);

  useEffect(() => {
    if (tradeModalOpen) {
      setGiveBundle(createZeroBundle());
      setWantBundle(createZeroBundle());
    }
  }, [tradeModalOpen, gameState?.turnNumber]);

  const human = gameState?.players.find((p) => p.isHuman) ?? null;
  const isHumanMain = Boolean(
    gameState &&
      human &&
      gameState.phase === 'MAIN' &&
      gameState.players[gameState.currentPlayerIndex]?.id === human.id,
  );

  const bots = useMemo(
    () => (gameState ? gameState.players.filter((p) => !p.isHuman) : []),
    [gameState],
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
  const canProposeBots =
    giveTotal > 0 && wantTotal > 0 && canAfford(human.resources, giveBundle);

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
    setWantBundle((prev) => {
      const nextVal = Math.max(0, Math.min(19, prev[res] + delta));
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
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#2C241E]/25 p-4 backdrop-blur-[2px]"
      onClick={() => setTradeModalOpen(false)}
    >
      <section
        aria-label={t('trade.title')}
        onClick={(e) => e.stopPropagation()}
        className="paper-modal paper-scroll animate-soft-in max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl p-5 sm:p-6"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#D8CBB8]/65 pb-3.5">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="h-5 w-5 text-[#C8433A]" />
            <h2 className="text-lg font-bold text-[#2C241E]">{t('trade.title')}</h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-[#D8CBB8] bg-[#F2E9D8] p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab('bank')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors ${
                  activeTab === 'bank'
                    ? 'bg-[#2C241E] text-[#FCF8F0]'
                    : 'text-[#6E6155] hover:text-[#2C241E]'
                }`}
              >
                <Store className="h-3.5 w-3.5" />
                <span>{t('trade.tabBank')}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('bots')}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors ${
                  activeTab === 'bots'
                    ? 'bg-[#2C241E] text-[#FCF8F0]'
                    : 'text-[#6E6155] hover:text-[#2C241E]'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>{t('trade.tabBots')}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setTradeModalOpen(false)}
              aria-label={t('action.close')}
              className="cursor-pointer rounded-xl p-1.5 text-[#6E6155] hover:bg-[#EFE5D2] hover:text-[#2C241E]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tab 1: Bank & Harbors */}
        {activeTab === 'bank' ? (
          <div className="mt-4 space-y-4">
            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-bold text-[#5A4E44]">
                <span>{t('trade.youGive')}</span>
                <span className="rounded-md bg-[#2F6343]/12 px-2 py-0.5 text-[#2F6343]">
                  {t('trade.bestRate', { rate: bankRate })}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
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
                      className={`flex cursor-pointer flex-col items-center rounded-2xl border p-2 transition-all ${
                        selected
                          ? 'border-[#C8433A] bg-[#FCF4EC] ring-2 ring-[#C8433A]/35'
                          : 'border-[#D8CBB8] bg-[#F8F2E6]/80 hover:bg-[#F2E9D6]'
                      } ${!affordable ? 'opacity-60' : ''}`}
                    >
                      <div className="h-12 w-10 overflow-hidden rounded-lg border border-[#D8CBB8]/80 shadow-xs">
                        <ResourceCardFace resource={res} className="h-full w-full" />
                      </div>
                      <span className="mt-1.5 truncate text-[0.611rem] font-bold text-[#2C241E]">
                        {t(meta.labelKey)}
                      </span>
                      <span className="tabular-nums text-[0.556rem] font-semibold text-[#6E6155]">
                        {owned} ({rate}:1)
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs font-bold text-[#5A4E44]">
                {t('trade.youWant')}
              </div>
              <div className="grid grid-cols-5 gap-2">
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
                      className={`flex flex-col items-center rounded-2xl border p-2 transition-all ${
                        disabled
                          ? 'cursor-not-allowed border-[#D8CBB8]/50 bg-[#EFE6D4]/50 opacity-45'
                          : selected
                            ? 'cursor-pointer border-[#2F6343] bg-[#F2F8F4] ring-2 ring-[#2F6343]/35'
                            : 'cursor-pointer border-[#D8CBB8] bg-[#F8F2E6]/80 hover:bg-[#F2E9D6]'
                      }`}
                    >
                      <div className="h-12 w-10 overflow-hidden rounded-lg border border-[#D8CBB8]/80 shadow-xs">
                        <ResourceCardFace resource={res} className="h-full w-full" />
                      </div>
                      <span className="mt-1.5 truncate text-[0.611rem] font-bold text-[#2C241E]">
                        {t(meta.labelKey)}
                      </span>
                      <span className="tabular-nums text-[0.556rem] font-semibold text-[#6E6155]">
                        {t('hud.bank')}: {stock}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#D8CBB8]/70 bg-[#F4ECDC]/80 px-4 py-3">
              <div className="text-xs font-bold text-[#2C241E] tabular-nums">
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
                className="paper-btn-forest cursor-pointer rounded-xl px-4 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-45"
              >
                {t('trade.executeBank')}
              </button>
            </div>
          </div>
        ) : (
          /* Tab 2: Bots (matching 5-card visual layout from Bank tab with steppers below) */
          <div className="mt-4 space-y-4">
            {/* You Give — 5 illustrated cards + steppers */}
            <div>
              <div className="mb-2 text-xs font-bold text-[#5A4E44]">
                {t('trade.youGive')}
              </div>
              <div className="grid grid-cols-5 gap-2">
                {RESOURCE_TYPES.map((res) => {
                  const meta = RESOURCE_CARD_META[res];
                  const owned = human.resources[res];
                  const val = giveBundle[res];
                  const selected = val > 0;
                  const canInc = val < owned;

                  return (
                    <div
                      key={res}
                      className={`flex flex-col items-center rounded-2xl border p-2 transition-all ${
                        selected
                          ? 'border-[#C8433A] bg-[#FCF4EC] ring-2 ring-[#C8433A]/35'
                          : 'border-[#D8CBB8] bg-[#F8F2E6]/80'
                      } ${owned === 0 ? 'opacity-55' : ''}`}
                    >
                      <button
                        type="button"
                        disabled={!canInc}
                        onClick={() => updateGive(res, 1)}
                        className="flex w-full cursor-pointer flex-col items-center disabled:cursor-not-allowed"
                      >
                        <div className="h-12 w-10 overflow-hidden rounded-lg border border-[#D8CBB8]/80 shadow-xs">
                          <ResourceCardFace resource={res} className="h-full w-full" />
                        </div>
                        <span className="mt-1.5 truncate text-[0.611rem] font-bold text-[#2C241E]">
                          {t(meta.labelKey)}
                        </span>
                        <span className="tabular-nums text-[0.556rem] font-semibold text-[#6E6155]">
                          ({owned})
                        </span>
                      </button>

                      <div className="mt-1.5 flex items-center gap-1">
                        <button
                          type="button"
                          disabled={val <= 0}
                          onClick={() => updateGive(res, -1)}
                          aria-label={`- ${t(meta.labelKey)}`}
                          className="paper-btn-secondary flex h-5 w-5 cursor-pointer items-center justify-center rounded-md disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="tabular-nums w-4 text-center text-xs font-extrabold text-[#2C241E]">
                          {val}
                        </span>
                        <button
                          type="button"
                          disabled={!canInc}
                          onClick={() => updateGive(res, 1)}
                          aria-label={`+ ${t(meta.labelKey)}`}
                          className="paper-btn-secondary flex h-5 w-5 cursor-pointer items-center justify-center rounded-md disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* You Want — 5 illustrated cards + steppers */}
            <div>
              <div className="mb-2 text-xs font-bold text-[#5A4E44]">
                {t('trade.youWant')}
              </div>
              <div className="grid grid-cols-5 gap-2">
                {RESOURCE_TYPES.map((res) => {
                  const meta = RESOURCE_CARD_META[res];
                  const val = wantBundle[res];
                  const selected = val > 0;
                  const canInc = val < 19;

                  return (
                    <div
                      key={res}
                      className={`flex flex-col items-center rounded-2xl border p-2 transition-all ${
                        selected
                          ? 'border-[#2F6343] bg-[#F2F8F4] ring-2 ring-[#2F6343]/35'
                          : 'border-[#D8CBB8] bg-[#F8F2E6]/80'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={!canInc}
                        onClick={() => updateWant(res, 1)}
                        className="flex w-full cursor-pointer flex-col items-center disabled:cursor-not-allowed"
                      >
                        <div className="h-12 w-10 overflow-hidden rounded-lg border border-[#D8CBB8]/80 shadow-xs">
                          <ResourceCardFace resource={res} className="h-full w-full" />
                        </div>
                        <span className="mt-1.5 truncate text-[0.611rem] font-bold text-[#2C241E]">
                          {t(meta.labelKey)}
                        </span>
                      </button>

                      <div className="mt-1.5 flex items-center gap-1">
                        <button
                          type="button"
                          disabled={val <= 0}
                          onClick={() => updateWant(res, -1)}
                          aria-label={`- ${t(meta.labelKey)}`}
                          className="paper-btn-secondary flex h-5 w-5 cursor-pointer items-center justify-center rounded-md disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="tabular-nums w-4 text-center text-xs font-extrabold text-[#2C241E]">
                          {val}
                        </span>
                        <button
                          type="button"
                          disabled={!canInc}
                          onClick={() => updateWant(res, 1)}
                          aria-label={`+ ${t(meta.labelKey)}`}
                          className="paper-btn-secondary flex h-5 w-5 cursor-pointer items-center justify-center rounded-md disabled:cursor-not-allowed disabled:opacity-35"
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
              <span className="text-xs text-[#6E6155]">
                {!canProposeBots ? t('trade.noValidOffer') : ''}
              </span>
              <button
                type="button"
                disabled={!canProposeBots}
                onClick={() => proposeHumanTrade(giveBundle, wantBundle)}
                className="paper-btn-primary cursor-pointer rounded-xl px-4 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-45"
              >
                {t('trade.proposeBots')}
              </button>
            </div>

            {/* Bot Responses */}
            {pendingHumanOffer && (
              <div className="space-y-2 border-t border-[#D8CBB8]/65 pt-3">
                {bots.map((bot) => {
                  const response = botResponses[bot.id];
                  if (!response) return null;
                  const style = PLAYER_COLOR_STYLES[bot.color];

                  const canAcceptDirect =
                    response.kind === 'ACCEPT' &&
                    canAfford(human.resources, pendingHumanOffer.give) &&
                    canAfford(bot.resources, pendingHumanOffer.want);

                  const canAcceptCounter =
                    response.kind === 'COUNTER' &&
                    canAfford(human.resources, response.give) &&
                    canAfford(bot.resources, response.want);

                  return (
                    <div
                      key={bot.id}
                      className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 transition-colors ${
                        response.kind === 'REJECT'
                          ? 'border-[#D8CBB8]/55 bg-[#F4ECDC]/65 opacity-75'
                          : response.kind === 'ACCEPT'
                            ? 'border-[#2F6343]/35 bg-[#F3F9F5]/95'
                            : 'border-[#E0862B]/40 bg-[#FDF7EC]/95'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3 w-3 shrink-0 rounded-full border"
                          style={{
                            backgroundColor: style.hex,
                            borderColor: style.border,
                          }}
                        />
                        <span className="text-xs font-bold text-[#2C241E]">
                          {getPlayerDisplayName(bot, locale)}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[0.611rem] font-bold ${
                            response.kind === 'ACCEPT'
                              ? 'bg-[#2F6343]/15 text-[#2F6343]'
                              : response.kind === 'COUNTER'
                                ? 'bg-[#E0862B]/20 text-[#9B550E]'
                                : 'bg-[#6E6155]/14 text-[#6E6155]'
                          }`}
                        >
                          {response.kind === 'ACCEPT' && <Check className="h-3 w-3 stroke-[3]" />}
                          {response.kind === 'COUNTER' && <ArrowLeftRight className="h-3 w-3" />}
                          {response.kind === 'REJECT' && <X className="h-3 w-3 stroke-[2.5]" />}
                          {t(`trade.status.${response.kind}`)}
                        </span>
                      </div>

                      {response.kind === 'ACCEPT' && (
                        <button
                          type="button"
                          disabled={!canAcceptDirect}
                          onClick={() => acceptBotResponse(bot.id)}
                          className="paper-btn-forest cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {t('trade.acceptOffer')}
                        </button>
                      )}

                      {response.kind === 'COUNTER' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 text-[0.611rem] text-[#5A4E44]">
                            <span className="font-semibold">{t('trade.youGive')}:</span>
                            <ResourceBundlePills bundle={response.give} locale={locale} />
                            <span className="font-semibold">{t('trade.youWant')}:</span>
                            <ResourceBundlePills bundle={response.want} locale={locale} />
                          </div>
                          <button
                            type="button"
                            disabled={!canAcceptCounter}
                            title={
                              !canAcceptCounter ? t('trade.noValidOffer') : undefined
                            }
                            onClick={() => acceptBotResponse(bot.id)}
                            className="paper-btn-forest cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            {t('trade.acceptCounter')}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
