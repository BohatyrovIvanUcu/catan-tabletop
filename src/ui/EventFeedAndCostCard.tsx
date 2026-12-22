import React, { useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, ScrollText } from 'lucide-react';
import {
  RESOURCE_TYPES,
  type GameEvent,
  type GameState,
  type ResourceBundle,
} from '../engine/types.ts';
import { translate, type I18nKey, type Locale } from '../i18n/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { getPlayerDisplayName } from './MainMenu.tsx';

function formatBundleInline(bundle: ResourceBundle, locale: Locale): string {
  const parts: string[] = [];
  for (const r of RESOURCE_TYPES) {
    if (bundle[r] > 0) {
      parts.push(`${bundle[r]} ${translate(locale, `resource.${r}`)}`);
    }
  }
  return parts.join(', ');
}

function getActorName(gameState: GameState, playerId: number, locale: Locale): string {
  const player = gameState.players[playerId];
  if (!player) {
    return translate(locale, 'hud.botName', { index: playerId });
  }
  return getPlayerDisplayName(player, locale);
}

function formatEventLines(
  ev: GameEvent,
  gameState: GameState,
  locale: Locale,
): string[] {
  const t = (key: I18nKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);

  switch (ev.type) {
    case 'GAME_STARTED':
      return [t('log.gameStarted')];
    case 'DICE_ROLLED':
      return [
        t('log.rolledDice', {
          player: getActorName(gameState, ev.playerId, locale),
          d1: ev.d1,
          d2: ev.d2,
          total: ev.sum,
        }),
      ];
    case 'RESOURCES_DISTRIBUTED': {
      const grouped = new Map<string, { playerId: number; resource: (typeof RESOURCE_TYPES)[number]; count: number }>();
      for (const d of ev.distributions) {
        const key = `${d.playerId}:${d.resource}`;
        const prev = grouped.get(key);
        if (prev) {
          prev.count += d.amount;
        } else {
          grouped.set(key, { playerId: d.playerId, resource: d.resource, count: d.amount });
        }
      }
      return Array.from(grouped.values()).map((entry) =>
        t('log.gainedResource', {
          player: getActorName(gameState, entry.playerId, locale),
          count: entry.count,
          resource: t(`resource.${entry.resource}`),
        }),
      );
    }
    case 'BUILDING_PLACED': {
      const player = getActorName(gameState, ev.playerId, locale);
      if (ev.kind === 'settlement') return [t('log.builtSettlement', { player })];
      if (ev.kind === 'city') return [t('log.builtCity', { player })];
      return [t('log.builtRoad', { player })];
    }
    case 'DEV_CARD_BOUGHT':
      return [t('log.boughtDevCard', { player: getActorName(gameState, ev.playerId, locale) })];
    case 'DEV_CARD_PLAYED': {
      const player = getActorName(gameState, ev.playerId, locale);
      if (ev.card === 'knight') return [t('log.playedKnight', { player })];
      if (ev.card === 'road_building') return [t('log.playedRoadBuilding', { player })];
      if (ev.card === 'year_of_plenty') return [t('log.playedYearOfPlenty', { player })];
      return [
        t('log.playedMonopoly', {
          player,
          resource: ev.resource ? t(`resource.${ev.resource}`) : '',
          count: ev.stolenFromTotal ?? 0,
        }),
      ];
    }
    case 'ROBBER_MOVED':
      return [t('log.movedRobber', { player: getActorName(gameState, ev.playerId, locale) })];
    case 'CARD_STOLEN':
      return [
        t('log.stoleResource', {
          player: getActorName(gameState, ev.thiefId, locale),
          target: getActorName(gameState, ev.victimId, locale),
        }),
      ];
    case 'CARDS_DISCARDED':
      return [
        t('log.discardedCards', {
          player: getActorName(gameState, ev.playerId, locale),
          count: ev.count,
        }),
      ];
    case 'MARITIME_TRADE_EXECUTED':
      return [
        t('log.tradedBank', {
          player: getActorName(gameState, ev.playerId, locale),
          give: `${ev.giveCount} ${t(`resource.${ev.give}`)}`,
          want: `1 ${t(`resource.${ev.receive}`)}`,
        }),
      ];
    case 'TRADE_EXECUTED':
      return [
        t('log.tradedPlayers', {
          player: getActorName(gameState, ev.proposerId, locale),
          target: getActorName(gameState, ev.partnerId, locale),
          give: formatBundleInline(ev.give, locale),
          want: formatBundleInline(ev.want, locale),
        }),
      ];
    case 'AWARD_CHANGED': {
      const award = t(
        ev.award === 'longest_road' ? 'award.longestRoad.name' : 'award.largestArmy.name',
      );
      if (ev.newHolder !== null) {
        return [
          t('log.claimedAward', {
            player: getActorName(gameState, ev.newHolder, locale),
            award,
          }),
        ];
      }
      if (ev.previousHolder !== null) {
        return [
          t('log.lostAward', {
            player: getActorName(gameState, ev.previousHolder, locale),
            award,
          }),
        ];
      }
      return [];
    }
    case 'TURN_ENDED':
      return [t('log.turnEnded', { player: getActorName(gameState, ev.playerId, locale) })];
    case 'GAME_WON':
      return [
        t('log.playerWon', {
          player: getActorName(gameState, ev.winnerId, locale),
          count: ev.totalVP,
        }),
      ];
  }
}

export function EventFeedAndCostCard(): React.JSX.Element | null {
  const gameState = useGameStore((s) => s.gameState);
  const eventFeed = useGameStore((s) => s.eventFeed);
  const locale = useGameStore((s) => s.locale);
  const [costsOpen, setCostsOpen] = useState(false);

  const t = (key: I18nKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);

  const recentLines = useMemo(() => {
    if (!gameState) return [];
    const lines: string[] = [];
    for (const ev of eventFeed) {
      lines.push(...formatEventLines(ev, gameState, locale));
    }
    return lines.slice(-4).reverse();
  }, [eventFeed, gameState, locale]);

  if (!gameState) return null;

  const costItems: Array<{ titleKey: I18nKey; costKey: I18nKey; vpNote?: string }> = [
    { titleKey: 'piece.road', costKey: 'costs.road' },
    { titleKey: 'piece.settlement', costKey: 'costs.settlement', vpNote: '+1' },
    { titleKey: 'piece.city', costKey: 'costs.city', vpNote: '+2' },
    { titleKey: 'piece.devCard', costKey: 'costs.devCard' },
  ];

  return (
    <aside className="pointer-events-none fixed right-3 top-24 z-10 flex w-60 flex-col items-end gap-2 sm:right-4 sm:w-64">
      {/* Collapsible Build Cost Card */}
      <div className="pointer-events-auto flex flex-col items-end">
        <button
          type="button"
          onClick={() => setCostsOpen((v) => !v)}
          aria-expanded={costsOpen}
          className="paper-pill inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#2C241E] transition-colors hover:bg-[#FCF8F0]"
        >
          <BookOpen className="h-3.5 w-3.5 text-[#C8922E]" />
          <span>{t('costs.title')}</span>
          {costsOpen ? (
            <ChevronUp className="h-3.5 w-3.5 text-[#6E6155]" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-[#6E6155]" />
          )}
        </button>

        {costsOpen && (
          <div className="paper-glass animate-soft-in mt-1.5 w-60 rounded-2xl p-3 sm:w-64">
            <ul className="space-y-2">
              {costItems.map((item) => (
                <li
                  key={item.titleKey}
                  className="border-b border-[#D8CBB8]/45 pb-1.5 last:border-b-0 last:pb-0"
                >
                  <div className="flex items-center justify-between text-xs font-bold text-[#2C241E]">
                    <span>{t(item.titleKey)}</span>
                    {item.vpNote && (
                      <span className="rounded-md bg-[#2F6343]/12 px-1.5 py-0.5 text-[10px] font-bold text-[#2F6343]">
                        {item.vpNote}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#6E6155]">
                    {t(item.costKey)}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Subtle 4-line Event Feed */}
      <div className="paper-glass pointer-events-auto w-full rounded-2xl px-3 py-2.5">
        <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-[#6E6155] uppercase">
          <ScrollText className="h-3 w-3" />
          <span>{t('log.title')}</span>
        </div>
        {recentLines.length === 0 ? (
          <p className="text-[11px] leading-snug text-[#6E6155]">{t('log.empty')}</p>
        ) : (
          <ul className="space-y-1">
            {recentLines.map((line, idx) => (
              <li
                key={`${idx}-${line}`}
                className={`text-[11px] leading-snug ${
                  idx === 0 ? 'font-semibold text-[#2C241E]' : 'text-[#5A4E44]'
                }`}
              >
                {line}
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
