import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, Check, Clock } from 'lucide-react';
import { canAfford, getTotalResourceCount } from '../engine/rules.ts';
import type { ResourceBundle } from '../engine/types.ts';
import { translate, type I18nKey } from '../i18n/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { ArtisanPanel, HeraldicShield } from './ArtisanPrimitives.tsx';
import { ResourceBundlePills } from './HandAndActions.tsx';
import { getPlayerDisplayName } from './MainMenu.tsx';
import { useViewportProfile } from './useMobileLandscape.ts';

interface IncomingTradeBarProps {
  hidden?: boolean;
}

export function IncomingTradeBar({
  hidden = false,
}: IncomingTradeBarProps): React.JSX.Element | null {
  const gameState = useGameStore((s) => s.gameState);
  const gameMode = useGameStore((s) => s.gameMode);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const locale = useGameStore((s) => s.locale);
  const incomingBotTrade = useGameStore((s) => s.incomingBotTrade);
  const activeOnlineTrade = useGameStore((s) => s.activeOnlineTrade);
  const respondToIncomingTrade = useGameStore((s) => s.respondToIncomingTrade);

  const expiresAt =
    gameMode === 'online' ? activeOnlineTrade?.expiresAt ?? null : null;
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const { isPhoneLandscape } = useViewportProfile();

  useEffect(() => {
    if (expiresAt === null) {
      setSecondsLeft(null);
      return;
    }
    const update = () => {
      const diff = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    update();
    const id = setInterval(update, 500);
    return () => clearInterval(id);
  }, [expiresAt]);

  if (hidden || !gameState) return null;

  const localPlayer = gameState.players[localPlayerId];
  if (!localPlayer) return null;

  let proposerId: number;
  let proposerGives: ResourceBundle;
  let proposerWants: ResourceBundle;
  let myResponseKind: 'PENDING' | 'ACCEPT' | 'REJECT' = 'PENDING';

  if (gameMode === 'online') {
    if (!activeOnlineTrade || activeOnlineTrade.proposerId === localPlayerId) {
      return null;
    }
    const resp = activeOnlineTrade.responses[localPlayerId];
    if (!resp || resp.kind === 'REJECT') {
      return null;
    }
    proposerId = activeOnlineTrade.proposerId;
    proposerGives = activeOnlineTrade.give;
    proposerWants = activeOnlineTrade.want;
    myResponseKind = resp.kind === 'ACCEPT' ? 'ACCEPT' : 'PENDING';
  } else {
    if (!incomingBotTrade) return null;
    proposerId = incomingBotTrade.botId;
    proposerGives = incomingBotTrade.give;
    proposerWants = incomingBotTrade.want;
  }

  const proposer = gameState.players[proposerId];
  if (!proposer) return null;

  const t = (key: I18nKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);

  const localCanAfford = canAfford(localPlayer.resources, proposerWants);
  const responderGivesTotal = getTotalResourceCount(proposerWants);
  const responderGetsTotal = getTotalResourceCount(proposerGives);
  const localTotalResources = getTotalResourceCount(localPlayer.resources);

  if (responderGivesTotal > 0 && localTotalResources < responderGivesTotal) {
    return null;
  }

  return (
    <ArtisanPanel
      as="aside"
      aria-label={t('trade.incomingTitle')}
      outerClassName={`animate-soft-in pointer-events-auto fixed z-30 ${
        isPhoneLandscape
          ? 'bottom-[4.3rem] right-[max(0.5rem,var(--safe-right))] w-[min(16.5rem,calc(100vw-2rem))]'
          : 'bottom-22 right-3 w-72 sm:bottom-24 sm:right-4'
      }`}
      innerClassName={isPhoneLandscape ? 'p-2.5' : 'p-3'}
    >
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <ArrowLeftRight className="h-3.5 w-3.5 text-crimson" />
            <span className="font-headline text-title-md font-bold text-ink">
              {t('trade.incomingTitle')}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {secondsLeft !== null && (
              <span className="inline-flex items-center gap-0.5 rounded-sm border border-gold/60 bg-forest px-1.5 py-0.5 font-mono text-[0.583rem] font-bold text-gold-bright tabular-nums">
                <Clock className="h-2.5 w-2.5" />
                {secondsLeft}s
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-gold/55 bg-vellum-deep/85 px-2 py-0.5 font-headline text-[0.722rem] font-bold text-ink">
              <HeraldicShield color={proposer.color} className="h-3.5 w-3" />
              {getPlayerDisplayName(proposer, locale, localPlayerId, gameMode)}
            </span>
          </div>
        </div>

        <div className="space-y-1.5 rounded-sm border border-gold/55 bg-vellum-deep/75 p-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="font-body text-[0.611rem] font-bold text-crimson">
              {t('trade.youGive')}:
            </span>
            {responderGivesTotal > 0 ? (
              <ResourceBundlePills bundle={proposerWants} locale={locale} />
            ) : (
              <span className="font-body text-[0.611rem] italic text-ink-soft">
                {t('trade.nothing')}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="font-body text-[0.611rem] font-bold text-forest">
              {t('trade.youWant')}:
            </span>
            {responderGetsTotal > 0 ? (
              <ResourceBundlePills bundle={proposerGives} locale={locale} />
            ) : (
              <span className="font-body text-[0.611rem] italic text-ink-soft">
                {t('trade.nothing')}
              </span>
            )}
          </div>
        </div>

        {myResponseKind === 'ACCEPT' ? (
          <div className="flex items-center justify-center gap-1.5 rounded-sm border border-forest/55 bg-forest/12 px-2.5 py-1.5 font-body text-label-sm font-bold text-forest">
            <Check className="h-3.5 w-3.5 shrink-0 stroke-[3]" />
            <span>{t('trade.waitingConfirmation')}</span>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => respondToIncomingTrade(false)}
              className={`artisan-btn-vellum cursor-pointer rounded-sm px-2.5 py-1.5 font-headline text-title-md font-bold ${
                isPhoneLandscape ? 'min-h-[2.4rem]' : ''
              }`}
            >
              {t('trade.rejectOffer')}
            </button>
            <button
              type="button"
              disabled={!localCanAfford}
              title={!localCanAfford ? t('trade.cannotAfford') : undefined}
              onClick={() => respondToIncomingTrade(true)}
              className={`artisan-btn-forest cursor-pointer rounded-sm px-2.5 py-1.5 font-headline text-title-md font-bold disabled:cursor-not-allowed disabled:opacity-45 ${
                isPhoneLandscape ? 'min-h-[2.4rem]' : ''
              }`}
            >
              {t('trade.acceptOffer')}
            </button>
          </div>
        )}
      </div>
    </ArtisanPanel>
  );
}
