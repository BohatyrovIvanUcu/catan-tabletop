import React, { useEffect, useState } from 'react';
import { Dices, Play } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine.ts';
import { getTurnOrder, isPairedTurnMode } from '../engine/rules.ts';
import type { TurnOrderRoll } from '../engine/types.ts';
import { translate, type I18nKey } from '../i18n/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import {
  ArtisanDie,
  ArtisanPanel,
  GoldDivider,
  HeraldicShield,
  PairedMarkerBadge,
} from './ArtisanPrimitives.tsx';
import { getPlayerDisplayName } from './MainMenu.tsx';
import { useViewportProfile } from './useMobileLandscape.ts';

const REVEAL_INTERVAL_MS = 750;

export function TurnOrderIntro(): React.JSX.Element | null {
  const open = useGameStore((s) => s.turnOrderIntroOpen);
  const gameState = useGameStore((s) => s.gameState);
  const gameMode = useGameStore((s) => s.gameMode);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const locale = useGameStore((s) => s.locale);
  const dismiss = useGameStore((s) => s.dismissTurnOrderIntro);

  const rolls: TurnOrderRoll[] = gameState?.turnOrderRolls ?? [];
  const [revealed, setRevealed] = useState(0);
  const { isPhoneLandscape } = useViewportProfile();

  useEffect(() => {
    if (!open) {
      setRevealed(0);
      return;
    }
    if (revealed >= rolls.length) return;
    const id = setTimeout(() => {
      soundEngine.play('diceRoll');
      setRevealed((r) => r + 1);
    }, revealed === 0 ? 450 : REVEAL_INTERVAL_MS);
    return () => clearTimeout(id);
  }, [open, revealed, rolls.length]);

  if (!open || !gameState || rolls.length === 0) return null;

  const t = (key: I18nKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);
  const done = revealed >= rolls.length;
  const order = getTurnOrder(gameState);
  const rounds = Array.from(new Set(rolls.map((r) => r.round))).sort((a, b) => a - b);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-walnut/65 p-4 backdrop-blur-[2px]">
      <ArtisanPanel
        as="section"
        aria-label={t('turnOrder.title')}
        outerClassName="animate-soft-in w-full max-w-[33rem]"
        innerClassName="flex max-h-[92vh] flex-col p-4 sm:p-5"
      >
        <div className="flex shrink-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border-2 border-gold-bright bg-crimson text-vellum shadow-xs">
            <Dices className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-headline text-headline-lg font-bold leading-tight text-ink">
              {t('turnOrder.title')}
            </h2>
            <p className="mt-0.5 font-body text-body-md leading-snug text-ink-soft">
              {t('turnOrder.subtitle')}
            </p>
          </div>
        </div>

        <GoldDivider className="my-3 shrink-0" />

        <div className="artisan-scroll min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-0.5">
          {rounds.map((round) => {
            const roundRolls = rolls
              .map((r, idx) => ({ ...r, idx }))
              .filter((r) => r.round === round);
            if (roundRolls[0].idx >= revealed + 1 && round > 0) return null;
            return (
              <div key={round}>
                {round > 0 && (
                  <div className="mb-1.5 font-headline text-label-sm font-bold tracking-wider text-crimson uppercase">
                    {t('turnOrder.tieBreak')}
                  </div>
                )}
                <ul className="space-y-1.5">
                  {roundRolls.map((r) => {
                    const player = gameState.players[r.playerId];
                    const shown = r.idx < revealed;
                    const isLatest = r.idx === revealed - 1;
                    return (
                      <li
                        key={`${round}-${r.playerId}`}
                        className={`flex items-center justify-between gap-3 rounded-sm border px-3 transition-colors ${
                          isPhoneLandscape ? 'py-1' : 'py-1.5'
                        } ${
                          isLatest
                            ? 'bevel-vellum border-gold bg-vellum ring-1 ring-gold/60'
                            : 'border-gold/50 bg-vellum-deep/75'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <HeraldicShield color={player.color} className="h-5.5 w-4.5" />
                          <span className="truncate font-headline text-headline-md font-bold text-ink">
                            {getPlayerDisplayName(player, locale, localPlayerId, gameMode)}
                          </span>
                        </span>
                        <span className="flex items-center gap-2">
                          <ArtisanDie
                            value={shown ? r.d1 : null}
                            variant="crimson"
                            className={`${isPhoneLandscape ? 'h-6 w-6' : 'h-7.5 w-7.5'} ${
                              shown ? 'animate-soft-in' : ''
                            }`}
                          />
                          <ArtisanDie
                            value={shown ? r.d2 : null}
                            variant="cream"
                            className={`${isPhoneLandscape ? 'h-6 w-6' : 'h-7.5 w-7.5'} ${
                              shown ? 'animate-soft-in' : ''
                            }`}
                          />
                          <span className="w-8 text-right font-mono text-headline-md font-bold text-ink tabular-nums">
                            {shown ? r.d1 + r.d2 : '–'}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>

        {done && (
          <div className="animate-soft-in mt-3 shrink-0 border-t border-gold/45 pt-2.5">
            <div className="mb-1.5 font-headline text-[0.82rem] font-bold tracking-wider text-crimson uppercase">
              {t('turnOrder.resultTitle')}
            </div>
            <ol className="flex flex-wrap gap-1.5">
              {order.map((pid, i) => {
                const player = gameState.players[pid];
                const paired = isPairedTurnMode(gameState);
                const marker: 1 | 2 | null = !paired
                  ? null
                  : i === 0
                    ? 1
                    : i === 3 % order.length
                      ? 2
                      : null;
                return (
                  <li
                    key={pid}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-gold/65 bg-vellum px-2 py-1 font-headline text-[0.92rem] font-bold text-ink"
                  >
                    <span className="flex h-[1.3rem] w-[1.3rem] items-center justify-center rounded-[2px] border border-gold/60 bg-forest font-mono text-label-sm font-bold text-gold-bright tabular-nums">
                      {i + 1}
                    </span>
                    <HeraldicShield color={player.color} className="h-4.5 w-4" />
                    {marker !== null && (
                      <PairedMarkerBadge
                        marker={marker}
                        active={marker === 1}
                        title={t(marker === 1 ? 'paired.marker1' : 'paired.marker2')}
                      />
                    )}
                    <span>{getPlayerDisplayName(player, locale, localPlayerId, gameMode)}</span>
                  </li>
                );
              })}
            </ol>
            {isPairedTurnMode(gameState) && (
              <p className="mt-2 font-body text-label-sm text-ink-soft">
                {t('paired.turnOrderNote')}
              </p>
            )}
          </div>
        )}

        <div className="mt-4 flex shrink-0 items-center justify-end gap-2.5">
          {!done && (
            <button
              type="button"
              onClick={() => setRevealed(rolls.length)}
              className="artisan-btn-vellum cursor-pointer rounded-sm px-4 py-2 font-headline text-[0.98rem] font-bold"
            >
              {t('turnOrder.skip')}
            </button>
          )}
          <button
            type="button"
            disabled={!done}
            onClick={dismiss}
            className="artisan-btn-crimson inline-flex cursor-pointer items-center gap-2 rounded-sm px-5 py-2 font-headline text-[0.98rem] font-bold disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Play className="h-4 w-4 fill-current" />
            {t('turnOrder.start')}
          </button>
        </div>
      </ArtisanPanel>
    </div>
  );
}
