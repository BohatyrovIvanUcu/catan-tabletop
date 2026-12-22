import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  RESOURCE_TYPES,
  type GameEvent,
  type GameState,
  type ResourceBundle,
} from '../engine/types.ts';
import { translate, type I18nKey, type Locale } from '../i18n/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { ArtisanPanel } from './ArtisanPrimitives.tsx';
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
      if (ev.resource) {
        return [
          t('log.stoleResourceExact', {
            player: getActorName(gameState, ev.thiefId, locale),
            resource: t(`resource.${ev.resource}`),
            target: getActorName(gameState, ev.victimId, locale),
          }),
        ];
      }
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

function CrimsonBookmarkIcon({ className }: { className?: string }): React.JSX.Element {
  return (
    <svg
      viewBox="0 0 16 20"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M2.5 1.5 H13.5 V18.5 L8 14.3 L2.5 18.5 Z"
        fill="#8C231D"
        stroke="#241912"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <line
        x1="4.5"
        y1="4"
        x2="11.5"
        y2="4"
        stroke="#E8BE6B"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function EventFeedAndCostCard(): React.JSX.Element | null {
  const gameState = useGameStore((s) => s.gameState);
  const eventFeed = useGameStore((s) => s.eventFeed);
  const locale = useGameStore((s) => s.locale);
  const [collapsed, setCollapsed] = useState(false);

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

  return (
    <aside className="pointer-events-none fixed right-3 top-[5.2rem] z-10 flex w-[16.5rem] flex-col items-end gap-2 sm:right-4 sm:top-[5.5rem] sm:w-[17.6rem]">
      {/* Collapsible 4-line Island Chronicle */}
      <ArtisanPanel
        outerClassName={`pointer-events-auto transition-all ${
          collapsed ? 'w-auto' : 'w-full'
        }`}
        innerClassName={
          collapsed ? 'px-[0.75rem] py-[0.38rem]' : 'px-[0.8rem] py-[0.65rem]'
        }
      >
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
          className={`flex w-full cursor-pointer items-center justify-between gap-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson ${
            collapsed ? '' : 'mb-2 border-b border-gold/40 pb-1.5'
          }`}
        >
          <span className="font-headline text-[0.75rem] font-bold tracking-[0.06em] text-crimson uppercase">
            {t('log.title')}
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 text-ink-soft">
            <CrimsonBookmarkIcon className="h-[0.95rem] w-[0.78rem]" />
            {collapsed ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5" />
            )}
          </span>
        </button>

        {!collapsed &&
          (recentLines.length === 0 ? (
            <p className="font-body text-[0.667rem] leading-snug text-ink-soft">
              {t('log.empty')}
            </p>
          ) : (
            <ul className="space-y-1">
              {recentLines.map((line, idx) => (
                <li
                  key={`${idx}-${line}`}
                  className={`font-body leading-snug ${
                    idx === 0
                      ? 'text-[0.69rem] font-bold text-ink'
                      : 'text-[0.667rem] text-ink-soft'
                  }`}
                >
                  {line}
                </li>
              ))}
            </ul>
          ))}
      </ArtisanPanel>
    </aside>
  );
}
