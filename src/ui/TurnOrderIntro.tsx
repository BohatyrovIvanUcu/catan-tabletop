import React, { useEffect, useState } from 'react';
import { Dices, Play } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine.ts';
import { getTurnOrder } from '../engine/rules.ts';
import type { TurnOrderRoll } from '../engine/types.ts';
import { translate, type I18nKey } from '../i18n/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { getPlayerDisplayName, PLAYER_COLOR_STYLES } from './MainMenu.tsx';

const REVEAL_INTERVAL_MS = 750;

const PIP_LAYOUT: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 25], [72, 25], [28, 50], [72, 50], [28, 75], [72, 75]],
};

function DieFace({
  value,
  variant,
}: {
  value: number | null;
  variant: 'red' | 'yellow';
}): React.JSX.Element {
  const body = variant === 'red' ? '#C81E1E' : '#F5CF1B';
  const pip = variant === 'red' ? '#F5D01A' : '#C81E1E';
  return (
    <svg
      viewBox="0 0 100 100"
      className={`h-8 w-8 drop-shadow-sm ${value === null ? 'animate-pulse opacity-40' : 'animate-soft-in'}`}
      aria-hidden="true"
    >
      <rect x="6" y="6" width="88" height="88" rx="24" fill={body} stroke="#3A2A1E" strokeWidth="5" />
      {value !== null &&
        PIP_LAYOUT[value].map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r="10.5" fill={pip} />)}
    </svg>
  );
}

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
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#1A120C]/45 p-4 backdrop-blur-[2px]">
      <section
        aria-label={t('turnOrder.title')}
        className="paper-modal animate-soft-in w-full max-w-md rounded-3xl p-6"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#C8433A] text-[#FFF8EC] shadow-xs">
            <Dices className="h-5 w-5" />
          </span>
          <h2 className="text-lg font-extrabold text-[#2C241E]">{t('turnOrder.title')}</h2>
        </div>
        <p className="mt-1.5 text-xs leading-snug text-[#6E6155]">{t('turnOrder.subtitle')}</p>

        <div className="mt-4 space-y-3">
          {rounds.map((round) => {
            const roundRolls = rolls
              .map((r, idx) => ({ ...r, idx }))
              .filter((r) => r.round === round);
            if (roundRolls[0].idx >= revealed + 1 && round > 0) return null;
            return (
              <div key={round}>
                {round > 0 && (
                  <div className="mb-1.5 text-[0.611rem] font-bold uppercase tracking-wider text-[#B95F3C]">
                    {t('turnOrder.tieBreak')}
                  </div>
                )}
                <ul className="space-y-1.5">
                  {roundRolls.map((r) => {
                    const player = gameState.players[r.playerId];
                    const style = PLAYER_COLOR_STYLES[player.color];
                    const shown = r.idx < revealed;
                    return (
                      <li
                        key={`${round}-${r.playerId}`}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-1.5 transition-colors ${
                          r.idx === revealed - 1
                            ? 'border-[#E5B749] bg-[#FBEFD0]'
                            : 'border-[#D8CBB8]/70 bg-[#F8F1E4]/85'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-full border-2"
                            style={{ backgroundColor: style.hex, borderColor: style.border }}
                          />
                          <span className="truncate text-sm font-bold text-[#2C241E]">
                            {getPlayerDisplayName(player, locale)}
                          </span>
                        </span>
                        <span className="flex items-center gap-1.5">
                          <DieFace value={shown ? r.d1 : null} variant="red" />
                          <DieFace value={shown ? r.d2 : null} variant="yellow" />
                          <span className="tabular-nums w-7 text-right text-base font-extrabold text-[#2C241E]">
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
          <div className="animate-soft-in mt-4 border-t border-[#D8CBB8]/65 pt-3">
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-[#6E6155]">
              {t('turnOrder.resultTitle')}
            </div>
            <ol className="flex flex-wrap gap-1.5">
              {order.map((pid, i) => {
                const player = gameState.players[pid];
                const style = PLAYER_COLOR_STYLES[player.color];
                return (
                  <li
                    key={pid}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8CBB8] bg-[#FFFBF3] px-2 py-1 text-xs font-bold text-[#2C241E]"
                  >
                    <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#2C241E] text-[0.556rem] text-[#FCF8F0]">
                      {i + 1}
                    </span>
                    <span
                      className="h-2.5 w-2.5 rounded-full border"
                      style={{ backgroundColor: style.hex, borderColor: style.border }}
                    />
                    {getPlayerDisplayName(player, locale)}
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
              className="paper-btn-secondary cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold"
            >
              {t('turnOrder.skip')}
            </button>
          )}
          <button
            type="button"
            disabled={!done}
            onClick={dismiss}
            className="paper-btn-primary inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            {t('turnOrder.start')}
          </button>
        </div>
      </section>
    </div>
  );
}
