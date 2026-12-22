import React, { useEffect, useState } from 'react';
import { Dices, Play } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine.ts';
import { getTurnOrder } from '../engine/rules.ts';
import type { TurnOrderRoll } from '../engine/types.ts';
import { translate, type I18nKey } from '../i18n/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import {
  ArtisanDie,
  ArtisanPanel,
  GoldDivider,
  HeraldicShield,
} from './ArtisanPrimitives.tsx';
import { getPlayerDisplayName } from './MainMenu.tsx';

const REVEAL_INTERVAL_MS = 750;

export function TurnOrderIntro(): React.JSX.Element | null {
  const open = useGameStore((s) => s.turnOrderIntroOpen);
  const gameState = useGameStore((s) => s.gameState);
  const locale = useGameStore((s) => s.locale);
  const dismiss = useGameStore((s) => s.dismissTurnOrderIntro);

  const rolls: TurnOrderRoll[] = gameState?.turnOrderRolls ?? [];
  const [revealed, setRevealed] = useState(0);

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
        outerClassName="animate-soft-in w-full max-w-md"
        innerClassName="artisan-scroll max-h-[88vh] overflow-y-auto p-5 sm:p-6"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border-2 border-gold-bright bg-crimson text-vellum shadow-xs">
            <Dices className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-headline text-headline-md font-bold leading-tight text-ink">
              {t('turnOrder.title')}
            </h2>
            <p className="mt-0.5 font-body text-[0.667rem] leading-snug text-ink-soft">
              {t('turnOrder.subtitle')}
            </p>
          </div>
        </div>

        <GoldDivider className="my-3.5" />

        <div className="space-y-3">
          {rounds.map((round) => {
            const roundRolls = rolls
              .map((r, idx) => ({ ...r, idx }))
              .filter((r) => r.round === round);
            if (roundRolls[0].idx >= revealed + 1 && round > 0) return null;
            return (
              <div key={round}>
                {round > 0 && (
                  <div className="mb-1.5 font-headline text-[0.667rem] font-bold tracking-wider text-crimson uppercase">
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
                        className={`flex items-center justify-between gap-3 rounded-sm border px-3 py-1.5 transition-colors ${
                          isLatest
                            ? 'bevel-vellum border-gold bg-vellum ring-1 ring-gold/60'
                            : 'border-gold/50 bg-vellum-deep/75'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <HeraldicShield color={player.color} className="h-5 w-4.5" />
                          <span className="truncate font-headline text-title-md font-bold text-ink">
                            {getPlayerDisplayName(player, locale)}
                          </span>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <ArtisanDie
                            value={shown ? r.d1 : null}
                            variant="crimson"
                            className={`h-7 w-7 ${shown ? 'animate-soft-in' : ''}`}
                          />
                          <ArtisanDie
                            value={shown ? r.d2 : null}
                            variant="cream"
                            className={`h-7 w-7 ${shown ? 'animate-soft-in' : ''}`}
                          />
                          <span className="w-7 text-right font-mono text-mono-num font-bold text-ink tabular-nums">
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
          <div className="animate-soft-in mt-4 border-t border-gold/45 pt-3">
            <div className="mb-2 font-headline text-[0.722rem] font-bold tracking-wider text-crimson uppercase">
              {t('turnOrder.resultTitle')}
            </div>
            <ol className="flex flex-wrap gap-1.5">
              {order.map((pid, i) => {
                const player = gameState.players[pid];
                return (
                  <li
                    key={pid}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-gold/65 bg-vellum px-2 py-1 font-headline text-title-md font-bold text-ink"
                  >
                    <span className="flex h-[1.15rem] w-[1.15rem] items-center justify-center rounded-[2px] border border-gold/60 bg-forest font-mono text-[0.583rem] font-bold text-gold-bright tabular-nums">
                      {i + 1}
                    </span>
                    <HeraldicShield color={player.color} className="h-4 w-3.5" />
                    <span>{getPlayerDisplayName(player, locale)}</span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          {!done && (
            <button
              type="button"
              onClick={() => setRevealed(rolls.length)}
              className="artisan-btn-vellum cursor-pointer rounded-sm px-3.5 py-2 font-headline text-title-md font-bold"
            >
              {t('turnOrder.skip')}
            </button>
          )}
          <button
            type="button"
            disabled={!done}
            onClick={dismiss}
            className="artisan-btn-crimson inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-4 py-2 font-headline text-title-md font-bold disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            {t('turnOrder.start')}
          </button>
        </div>
      </ArtisanPanel>
    </div>
  );
}
