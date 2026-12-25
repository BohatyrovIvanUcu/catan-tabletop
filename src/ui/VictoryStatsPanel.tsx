import React, { useMemo, useState } from 'react';
import { Coins, Dices, Swords, Trophy } from 'lucide-react';
import { computeMatchStats, DICE_SUMS } from '../engine/matchStats.ts';
import { RESOURCE_TYPES, type GameState, type PlayerState } from '../engine/types.ts';
import { translate, type I18nKey, type Locale } from '../i18n/index.ts';
import type { GameMode } from '../store/gameStore.ts';
import { BrassSegmentedControl, HeraldicShield } from './ArtisanPrimitives.tsx';
import { getPlayerDisplayName } from './MainMenu.tsx';

export interface PlayerSummaryRow {
  player: PlayerState;
  settlements: number;
  cities: number;
  roadLength: number;
  knights: number;
  vpCards: number;
  hasLongestRoad: boolean;
  hasLargestArmy: boolean;
  totalVp: number;
}

interface VictoryStatsPanelProps {
  gameState: GameState;
  winnerId: number;
  playerSummaryRows: PlayerSummaryRow[];
  locale: Locale;
  localPlayerId: number;
  gameMode: GameMode;
}

type VictoryTab = 'summary' | 'dice' | 'steals' | 'economy';

function formatDiceSumList(sums: readonly number[]): string {
  return sums.length > 0 ? sums.join(', ') : '—';
}

export function VictoryStatsPanel({
  gameState,
  winnerId,
  playerSummaryRows,
  locale,
  localPlayerId,
  gameMode,
}: VictoryStatsPanelProps): React.JSX.Element {
  const [activeTab, setActiveTab] = useState<VictoryTab>('summary');
  const stats = useMemo(() => computeMatchStats(gameState), [gameState]);

  const t = (key: I18nKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);

  const playerName = (player: PlayerState) =>
    getPlayerDisplayName(player, locale, localPlayerId, gameMode);

  // SVG chart metrics for dice distribution (2..12)
  const chartWidth = 528;
  const chartHeight = 166;
  const padLeft = 22;
  const padRight = 14;
  const padTop = 24;
  const padBottom = 30;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;
  const colW = plotW / DICE_SUMS.length;
  const barW = colW * 0.62;
  const maxVal = stats.dice.maxBarValue;

  const expectedPoints = DICE_SUMS.map((sum, i) => {
    const x = padLeft + i * colW + colW / 2;
    const y = padTop + plotH - (stats.dice.expected[sum] / maxVal) * plotH;
    return { sum, x, y, val: stats.dice.expected[sum] };
  });
  const expectedPolyline = expectedPoints
    .map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(' ');

  return (
    <div className="space-y-3.5">
      <BrassSegmentedControl<VictoryTab>
        fullWidth
        ariaLabel={t('victory.statsTitle')}
        value={activeTab}
        onChange={setActiveTab}
        options={[
          {
            value: 'summary',
            label: (
              <span className="inline-flex items-center justify-center gap-1.5">
                <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('victory.tabSummary')}</span>
              </span>
            ),
          },
          {
            value: 'dice',
            label: (
              <span className="inline-flex items-center justify-center gap-1.5">
                <Dices className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('victory.tabDice')}</span>
              </span>
            ),
          },
          {
            value: 'steals',
            label: (
              <span className="inline-flex items-center justify-center gap-1.5">
                <Swords className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('victory.tabSteals')}</span>
              </span>
            ),
          },
          {
            value: 'economy',
            label: (
              <span className="inline-flex items-center justify-center gap-1.5">
                <Coins className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('victory.tabEconomy')}</span>
              </span>
            ),
          },
        ]}
      />

      {activeTab === 'summary' && (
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
                {playerSummaryRows.map((row) => {
                  const isWinner = row.player.id === winnerId;
                  return (
                    <tr
                      key={row.player.id}
                      className={isWinner ? 'bg-gold/20 font-bold' : ''}
                    >
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <HeraldicShield color={row.player.color} className="h-4.5 w-4" />
                          <span className="font-headline text-title-md font-bold text-ink">
                            {playerName(row.player)}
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
      )}

      {activeTab === 'dice' && (
        <div className="space-y-3">
          <h3 className="font-headline text-[0.75rem] font-bold tracking-[0.06em] text-crimson uppercase">
            {t('victory.diceTitle')}
          </h3>

          {stats.dice.totalRolls === 0 ? (
            <div className="rounded-sm border border-gold/55 bg-vellum-deep/65 px-4 py-6 text-center font-body text-body-md text-ink-soft">
              {t('victory.diceEmpty')}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-sm border border-gold/55 bg-vellum-deep/70 px-2.5 py-2 text-center">
                  <div className="font-body text-[0.611rem] font-bold text-ink-soft">
                    {t('victory.diceTotalRolls')}
                  </div>
                  <div className="mt-0.5 font-mono text-title-md font-bold text-ink tabular-nums">
                    {stats.dice.totalRolls}
                  </div>
                </div>
                <div className="rounded-sm border border-gold/65 bg-gold/18 px-2.5 py-2 text-center">
                  <div className="font-body text-[0.611rem] font-bold text-ink-soft">
                    {t('victory.diceSevens')}
                  </div>
                  <div className="mt-0.5 font-mono text-title-md font-bold text-gold-ink tabular-nums">
                    {stats.dice.sevensCount}
                  </div>
                </div>
                <div className="rounded-sm border border-crimson/45 bg-crimson/10 px-2.5 py-2 text-center">
                  <div className="font-body text-[0.611rem] font-bold text-ink-soft">
                    {t('victory.diceMostRolled')}
                  </div>
                  <div className="mt-0.5 font-mono text-title-md font-bold text-crimson tabular-nums">
                    {formatDiceSumList(stats.dice.mostRolledSums)} ({stats.dice.mostRolledCount})
                  </div>
                </div>
                <div className="rounded-sm border border-gold/55 bg-vellum-deep/70 px-2.5 py-2 text-center">
                  <div className="font-body text-[0.611rem] font-bold text-ink-soft">
                    {t('victory.diceLeastRolled')}
                  </div>
                  <div className="mt-0.5 font-mono text-title-md font-bold text-ink tabular-nums">
                    {formatDiceSumList(stats.dice.leastRolledSums)} ({stats.dice.leastRolledCount})
                  </div>
                </div>
              </div>

              <div className="rounded-sm border border-gold/60 bg-vellum-deep/65 p-3">
                <svg
                  viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                  className="h-auto w-full select-none"
                  role="img"
                  aria-label={t('victory.diceTitle')}
                >
                  {/* Baseline & subtle mid-gridlines */}
                  {[0.5, 1].map((frac) => {
                    const y = padTop + plotH - frac * plotH;
                    return (
                      <line
                        key={frac}
                        x1={padLeft}
                        y1={y}
                        x2={chartWidth - padRight}
                        y2={y}
                        stroke="#C8963E"
                        strokeOpacity="0.28"
                        strokeDasharray="3 4"
                      />
                    );
                  })}
                  <line
                    x1={padLeft}
                    y1={padTop + plotH}
                    x2={chartWidth - padRight}
                    y2={padTop + plotH}
                    stroke="#5C493A"
                    strokeOpacity="0.55"
                    strokeWidth="1.2"
                  />

                  {/* Bars */}
                  {DICE_SUMS.map((sum, i) => {
                    const count = stats.dice.counts[sum];
                    const h = (count / maxVal) * plotH;
                    const cx = padLeft + i * colW + colW / 2;
                    const x = cx - barW / 2;
                    const y = padTop + plotH - h;
                    const fill =
                      sum === 6 || sum === 8
                        ? '#8C231D'
                        : sum === 7
                          ? '#C8963E'
                          : '#263F32';

                    return (
                      <g key={sum}>
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={Math.max(0, h)}
                          rx="2"
                          fill={fill}
                          fillOpacity={count > 0 ? 0.92 : 0.25}
                        >
                          <title>
                            {`${sum}: ${count} (${stats.dice.expected[sum].toFixed(1)})`}
                          </title>
                        </rect>
                        <text
                          x={cx}
                          y={Math.max(12, y - 5)}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="700"
                          fill="#241912"
                          fontFamily="Source Code Pro, monospace"
                        >
                          {count}
                        </text>
                        <text
                          x={cx}
                          y={padTop + plotH + 18}
                          textAnchor="middle"
                          fontSize="12"
                          fontWeight="700"
                          fill={sum === 6 || sum === 8 ? '#8C231D' : '#241912'}
                          fontFamily="Source Code Pro, monospace"
                        >
                          {sum}
                        </text>
                      </g>
                    );
                  })}

                  {/* Expected 2d6 distribution curve */}
                  <polyline
                    points={expectedPolyline}
                    fill="none"
                    stroke="#241912"
                    strokeOpacity="0.65"
                    strokeWidth="1.6"
                    strokeDasharray="4 3"
                  />
                  {expectedPoints.map((pt) => (
                    <circle
                      key={`exp-${pt.sum}`}
                      cx={pt.x}
                      cy={pt.y}
                      r="2.6"
                      fill="#FAF1DE"
                      stroke="#241912"
                      strokeWidth="1.4"
                    >
                      <title>{`${t('victory.diceExpected')}: ${pt.val.toFixed(1)}`}</title>
                    </circle>
                  ))}
                </svg>

                <div className="mt-1.5 flex flex-wrap items-center justify-center gap-4 font-body text-[0.611rem] font-bold text-ink-soft">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-3 rounded-[2px] bg-forest-mid" aria-hidden="true" />
                    <span>{t('victory.diceActual')}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-3 rounded-[2px] bg-crimson" aria-hidden="true" />
                    <span>6 / 8</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-3 rounded-[2px] bg-gold" aria-hidden="true" />
                    <span>7</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="inline-block w-4 border-t-2 border-dashed border-ink/70"
                      aria-hidden="true"
                    />
                    <span>{t('victory.diceExpected')}</span>
                  </span>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'steals' && (
        <div className="space-y-3">
          <div>
            <h3 className="mb-2 font-headline text-[0.75rem] font-bold tracking-[0.06em] text-crimson uppercase">
              {t('victory.stealsTitle')}
            </h3>
            <div className="artisan-scroll overflow-x-auto rounded-sm border border-gold/60 bg-vellum-deep/65">
              <table className="w-full text-left font-body text-label-sm">
                <thead>
                  <tr className="border-b border-gold/50 bg-forest text-vellum">
                    <th className="px-3 py-2 font-headline font-bold" />
                    <th className="px-2.5 py-2 text-center font-bold">
                      {t('victory.stealsStolen')}
                    </th>
                    <th className="px-2.5 py-2 text-center font-bold">
                      {t('victory.stealsLost')}
                    </th>
                    <th className="px-2.5 py-2 text-center font-bold text-gold-bright">
                      {t('victory.stealsNet')}
                    </th>
                    <th className="px-3 py-2 text-center font-bold">
                      {t('victory.stealsRobberMoves')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gold/35">
                  {gameState.players.map((p) => {
                    const stolen = stats.steals.stolenByPlayer[p.id] ?? 0;
                    const lost = stats.steals.lostByPlayer[p.id] ?? 0;
                    const net = stats.steals.netByPlayer[p.id] ?? 0;
                    const moves = stats.steals.robberMovesByPlayer[p.id] ?? 0;
                    return (
                      <tr key={p.id}>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2">
                            <HeraldicShield color={p.color} className="h-4.5 w-4" />
                            <span className="font-headline text-title-md font-bold text-ink">
                              {playerName(p)}
                            </span>
                          </div>
                        </td>
                        <td className="px-2.5 py-2 text-center font-mono font-bold text-forest tabular-nums">
                          {stolen}
                        </td>
                        <td className="px-2.5 py-2 text-center font-mono font-bold text-crimson tabular-nums">
                          {lost}
                        </td>
                        <td
                          className={`px-2.5 py-2 text-center font-mono font-bold tabular-nums ${
                            net > 0
                              ? 'text-forest'
                              : net < 0
                                ? 'text-crimson'
                                : 'text-ink-soft'
                          }`}
                        >
                          {net > 0 ? `+${net}` : net}
                        </td>
                        <td className="px-3 py-2 text-center font-mono text-ink tabular-nums">
                          {moves}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="font-headline text-[0.75rem] font-bold tracking-[0.06em] text-crimson uppercase">
                {t('victory.stealsMatrixTitle')}
              </h3>
              <span className="font-body text-[0.611rem] text-ink-soft">
                {t('victory.stealsMatrixHint')}
              </span>
            </div>

            {stats.steals.totalSteals === 0 ? (
              <div className="rounded-sm border border-gold/55 bg-vellum-deep/65 px-4 py-4 text-center font-body text-label-sm text-ink-soft">
                {t('victory.stealsEmpty')}
              </div>
            ) : (
              <div className="artisan-scroll overflow-x-auto rounded-sm border border-gold/60 bg-vellum-deep/65">
                <table className="w-full text-left font-body text-label-sm">
                  <thead>
                    <tr className="border-b border-gold/50 bg-forest text-vellum">
                      <th className="px-3 py-2 font-body text-[0.611rem] font-bold text-gold-bright">
                        {t('victory.stealsThiefHeader')}
                      </th>
                      {gameState.players.map((victim) => (
                        <th key={victim.id} className="px-2 py-2 text-center">
                          <div className="inline-flex max-w-[5.8rem] items-center justify-center gap-1">
                            <HeraldicShield color={victim.color} className="h-3.5 w-3" />
                            <span className="truncate font-headline text-[0.722rem] font-bold">
                              {playerName(victim)}
                            </span>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gold/35">
                    {gameState.players.map((thief) => (
                      <tr key={thief.id}>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2">
                            <HeraldicShield color={thief.color} className="h-4 w-3.5" />
                            <span className="font-headline text-title-md font-bold text-ink">
                              {playerName(thief)}
                            </span>
                          </div>
                        </td>
                        {gameState.players.map((victim) => {
                          if (thief.id === victim.id) {
                            return (
                              <td
                                key={victim.id}
                                className="px-2 py-2 text-center font-mono text-ink-soft/60"
                              >
                                —
                              </td>
                            );
                          }
                          const count = stats.steals.matrix[thief.id]?.[victim.id] ?? 0;
                          return (
                            <td
                              key={victim.id}
                              className={`px-2 py-2 text-center font-mono tabular-nums ${
                                count > 0
                                  ? 'bg-crimson/15 font-bold text-crimson'
                                  : 'text-ink-soft/70'
                              }`}
                            >
                              {count}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'economy' && (
        <div>
          <h3 className="mb-2 font-headline text-[0.75rem] font-bold tracking-[0.06em] text-crimson uppercase">
            {t('victory.economyTitle')}
          </h3>
          <div className="artisan-scroll overflow-x-auto rounded-sm border border-gold/60 bg-vellum-deep/65">
            <table className="w-full text-left font-body text-label-sm">
              <thead>
                <tr className="border-b border-gold/50 bg-forest text-vellum">
                  <th className="px-3 py-2 font-headline font-bold" />
                  <th className="px-2 py-2 text-center font-bold">
                    {t('victory.economyProduced')}
                  </th>
                  <th className="px-2 py-2 text-center font-bold">
                    {t('victory.economyDiscarded')}
                  </th>
                  <th className="px-2 py-2 text-center font-bold">
                    {t('victory.economyPlayerTrades')}
                  </th>
                  <th className="px-2 py-2 text-center font-bold">
                    {t('victory.economyBankTrades')}
                  </th>
                  <th className="px-2 py-2 text-center font-bold">
                    {t('victory.economyDevBought')}
                  </th>
                  <th className="px-3 py-2 text-center font-bold text-gold-bright">
                    {t('victory.economyMonopoly')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gold/35">
                {gameState.players.map((p) => {
                  const row = stats.economy[p.id];
                  const breakdown = RESOURCE_TYPES.map(
                    (res) => `${t(`resource.${res}`)}: ${row.resourcesByType[res]}`,
                  ).join(' • ');
                  return (
                    <tr key={p.id}>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <HeraldicShield color={p.color} className="h-4.5 w-4" />
                          <span className="font-headline text-title-md font-bold text-ink">
                            {playerName(p)}
                          </span>
                        </div>
                      </td>
                      <td
                        className="px-2 py-2.5 text-center font-mono font-bold text-forest tabular-nums"
                        title={breakdown}
                      >
                        {row.resourcesFromDice}
                      </td>
                      <td className="px-2 py-2.5 text-center font-mono text-crimson tabular-nums">
                        {row.cardsDiscardedOnSeven}
                      </td>
                      <td className="px-2 py-2.5 text-center font-mono tabular-nums">
                        {row.domesticTrades}
                      </td>
                      <td className="px-2 py-2.5 text-center font-mono tabular-nums">
                        {row.bankTrades}
                      </td>
                      <td className="px-2 py-2.5 text-center font-mono tabular-nums">
                        {row.devCardsBought}
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono font-bold text-ink tabular-nums">
                        {row.monopolyCardsStolen}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
