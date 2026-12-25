import React, { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Crown } from 'lucide-react';
import { sanitizeEvent } from '../engine/publicView.ts';
import {
  RESOURCE_TYPES,
  type GameEvent,
  type GameState,
  type ResourceBundle,
} from '../engine/types.ts';
import { translate, type I18nKey, type Locale } from '../i18n/index.ts';
import { useGameStore, type GameMode } from '../store/gameStore.ts';
import {
  ArtisanPanel,
  HeraldicShield,
  PLAYER_COLOR_STYLES,
  PairedMarkerBadge,
} from './ArtisanPrimitives.tsx';
import {
  groupChronicleEvents,
  type ChronicleTurnItem,
} from './chronicleGrouping.ts';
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

function getActorName(
  gameState: GameState,
  playerId: number,
  locale: Locale,
  localPlayerId: number,
  gameMode: GameMode,
): string {
  const player = gameState.players[playerId];
  if (!player) {
    return translate(locale, 'hud.botName', { index: playerId });
  }
  return getPlayerDisplayName(player, locale, localPlayerId, gameMode);
}

function formatCompactAction(
  ev: GameEvent,
  gameState: GameState,
  locale: Locale,
  localPlayerId: number,
  gameMode: GameMode,
): string | null {
  const t = (key: I18nKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);
  const actor = (pid: number) =>
    getActorName(gameState, pid, locale, localPlayerId, gameMode);

  switch (ev.type) {
    case 'BUILDING_PLACED':
      if (ev.kind === 'settlement') return t('log.action.builtSettlement');
      if (ev.kind === 'city') return t('log.action.builtCity');
      return t('log.action.builtRoad');
    case 'DEV_CARD_BOUGHT':
      return t('log.action.boughtDevCard');
    case 'DEV_CARD_PLAYED':
      if (ev.card === 'knight') return t('log.action.playedKnight');
      if (ev.card === 'road_building') return t('log.action.playedRoadBuilding');
      if (ev.card === 'year_of_plenty') return t('log.action.playedYearOfPlenty');
      return t('log.action.playedMonopoly', {
        resource: ev.resource ? t(`resource.${ev.resource}`) : '',
        count: ev.stolenFromTotal ?? 0,
      });
    case 'ROBBER_MOVED':
      return t('log.action.movedRobber');
    case 'CARD_STOLEN':
      if (ev.resource) {
        return t('log.action.stoleResourceExact', {
          resource: t(`resource.${ev.resource}`),
          target: actor(ev.victimId),
        });
      }
      return t('log.action.stoleResource', {
        target: actor(ev.victimId),
      });
    case 'CARDS_DISCARDED':
      return t('log.action.discardedCards', {
        player: actor(ev.playerId),
        count: ev.count,
      });
    case 'MARITIME_TRADE_EXECUTED':
      return t('log.action.tradedBank', {
        give: `${ev.giveCount} ${t(`resource.${ev.give}`)}`,
        want: `1 ${t(`resource.${ev.receive}`)}`,
      });
    case 'TRADE_EXECUTED': {
      const giveText = formatBundleInline(ev.give, locale);
      const wantText = formatBundleInline(ev.want, locale);
      if (!giveText) {
        return t('log.action.transferredIn', {
          target: actor(ev.partnerId),
          resources: wantText,
        });
      }
      if (!wantText) {
        return t('log.action.transferredOut', {
          target: actor(ev.partnerId),
          resources: giveText,
        });
      }
      return t('log.action.tradedPlayers', {
        target: actor(ev.partnerId),
        give: giveText,
        want: wantText,
      });
    }
    case 'AWARD_CHANGED': {
      const award = t(
        ev.award === 'longest_road' ? 'award.longestRoad.name' : 'award.largestArmy.name',
      );
      if (ev.newHolder !== null) {
        return t('log.action.claimedAward', {
          player: actor(ev.newHolder),
          award,
        });
      }
      if (ev.previousHolder !== null) {
        return t('log.action.lostAward', {
          player: actor(ev.previousHolder),
          award,
        });
      }
      return null;
    }
    default:
      return null;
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

function ResourceGainRow({
  item,
  gameState,
  locale,
  localPlayerId,
  gameMode,
}: {
  item: Extract<ChronicleTurnItem, { kind: 'resources' }>;
  gameState: GameState;
  locale: Locale;
  localPlayerId: number;
  gameMode: GameMode;
}): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-sm bg-vellum/65 px-1.5 py-0.5 text-[0.62rem] leading-tight text-ink-soft">
      {item.gains.map((gain) => {
        const player = gameState.players[gain.playerId];
        const colorStyle = player
          ? PLAYER_COLOR_STYLES[player.color]
          : PLAYER_COLOR_STYLES.white;
        const name = getActorName(gameState, gain.playerId, locale, localPlayerId, gameMode);
        const resourcesText = gain.items
          .map((it) => `+${it.count} ${translate(locale, `resource.${it.resource}`)}`)
          .join(', ');
        return (
          <span key={gain.playerId} className="inline-flex items-baseline gap-1">
            <span
              className="inline-block h-1.5 w-1.5 shrink-0 translate-y-[-0.5px] rounded-[1px] border border-ink/60"
              style={{ backgroundColor: colorStyle.hex }}
              aria-hidden="true"
            />
            <span className="font-bold text-ink">{name}</span>
            <span>{resourcesText}</span>
          </span>
        );
      })}
    </div>
  );
}

export function EventFeedAndCostCard(): React.JSX.Element | null {
  const gameState = useGameStore((s) => s.gameState);
  const gameMode = useGameStore((s) => s.gameMode);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const locale = useGameStore((s) => s.locale);
  const [collapsed, setCollapsed] = useState(false);
  const [isScrolledDown, setIsScrolledDown] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);

  const t = (key: I18nKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);

  const blocks = useMemo(() => {
    if (!gameState) return [];
    const sanitized = gameState.eventHistory.map((ev) =>
      sanitizeEvent(ev, localPlayerId),
    );
    return groupChronicleEvents(sanitized).reverse();
  }, [gameState?.eventHistory, localPlayerId]);

  const turnCount = useMemo(
    () => blocks.filter((b) => b.kind === 'turn').length,
    [blocks],
  );

  if (!gameState) return null;

  const handleScroll = () => {
    const el = listRef.current;
    if (!el) return;
    setIsScrolledDown(el.scrollTop > 24);
  };

  const scrollToTop = () => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <aside className="pointer-events-none fixed right-3 top-[5.2rem] z-10 flex w-[17.5rem] flex-col items-end gap-2 sm:right-4 sm:top-[5.5rem] sm:w-[19rem]">
      <ArtisanPanel
        outerClassName={`pointer-events-auto transition-all ${
          collapsed ? 'w-auto' : 'w-full'
        }`}
        innerClassName={
          collapsed ? 'px-[0.75rem] py-[0.38rem]' : 'px-[0.65rem] py-[0.55rem]'
        }
      >
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
          className={`flex w-full cursor-pointer items-center justify-between gap-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson ${
            collapsed ? '' : 'mb-1.5 border-b border-gold/40 pb-1.5'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 font-headline text-[0.75rem] font-bold tracking-[0.06em] text-crimson uppercase">
            <span>{t('log.title')}</span>
            {turnCount > 0 && (
              <span className="rounded-sm border border-gold/55 bg-vellum-deep px-1 py-[1px] font-mono text-[0.58rem] font-bold leading-none text-ink-soft tabular-nums">
                {turnCount}
              </span>
            )}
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
          (blocks.length === 0 ? (
            <p className="px-1 font-body text-[0.667rem] leading-snug text-ink-soft">
              {t('log.empty')}
            </p>
          ) : (
            <div className="relative">
              <div
                ref={listRef}
                onScroll={handleScroll}
                onWheel={(e) => e.stopPropagation()}
                className="artisan-scroll max-h-[40vh] space-y-1.5 overflow-y-auto overscroll-contain pr-1"
              >
                {blocks.map((block, idx) => {
                  if (block.kind === 'system') {
                    return (
                      <div
                        key={block.id}
                        className="rounded-sm border border-gold/35 bg-vellum-deep/45 px-2 py-1 text-center font-body text-[0.61rem] italic text-ink-soft"
                      >
                        {t('log.gameStarted')}
                      </div>
                    );
                  }

                  const player = gameState.players[block.playerId];
                  const colorStyle = player
                    ? PLAYER_COLOR_STYLES[player.color]
                    : PLAYER_COLOR_STYLES.white;
                  const playerName = getActorName(
                    gameState,
                    block.playerId,
                    locale,
                    localPlayerId,
                    gameMode,
                  );
                  const isLive =
                    idx === 0 && !block.closed && gameState.phase !== 'GAME_OVER';
                  const stageLabel = block.isSetup
                    ? t('log.setupRound', { round: block.setupRound ?? 1 })
                    : block.turnNumber !== undefined
                      ? t('log.turnLabel', { turn: block.turnNumber })
                      : null;

                  return (
                    <section
                      key={block.id}
                      style={{ borderLeftColor: colorStyle.accentBar }}
                      className={`rounded-sm border border-l-[3px] px-2 py-1.5 ${
                        isLive
                          ? 'border-gold bg-vellum/85 shadow-[0_1px_4px_rgba(200,150,62,0.18)]'
                          : 'border-gold/45 bg-vellum-deep/55'
                      }`}
                    >
                      {/* Turn Card Header */}
                      <div className="mb-1 flex items-center justify-between gap-1.5">
                        <div className="flex min-w-0 items-center gap-1">
                          <HeraldicShield
                            color={player?.color ?? 'white'}
                            className="h-3.5 w-3"
                          />
                          {block.isSecondaryTurn && (
                            <PairedMarkerBadge
                              marker={2}
                              active={isLive}
                              title={t('paired.marker2')}
                            />
                          )}
                          <span className="truncate font-body text-[0.68rem] font-bold text-ink">
                            {playerName}
                          </span>
                          {stageLabel && (
                            <span className="shrink-0 font-mono text-[0.58rem] font-semibold text-ink-soft tabular-nums">
                              {stageLabel}
                            </span>
                          )}
                          {isLive && (
                            <span className="shrink-0 rounded-sm bg-crimson/15 px-1 py-[1px] font-body text-[0.55rem] font-bold leading-none text-crimson uppercase">
                              {t('log.activeBadge')}
                            </span>
                          )}
                        </div>

                        {block.dice && (
                          <span
                            className={`shrink-0 rounded-sm border px-1 py-[1px] font-mono text-[0.58rem] font-bold leading-tight tabular-nums ${
                              block.dice.sum === 7
                                ? 'border-crimson/60 bg-crimson text-vellum'
                                : 'border-gold/65 bg-forest text-gold-bright'
                            }`}
                          >
                            {t('log.diceBadge', {
                              d1: block.dice.d1,
                              d2: block.dice.d2,
                              total: block.dice.sum,
                            })}
                          </span>
                        )}
                      </div>

                      {/* Turn Actions & Grouped Resource Gains */}
                      {(block.entries.length > 0 || block.wonTotalVP !== undefined) && (
                        <ul className="space-y-0.5 font-body text-[0.65rem] leading-snug text-ink-soft">
                          {block.entries.map((entry, entryIdx) => {
                            if (entry.kind === 'resources') {
                              return (
                                <li key={`res-${entryIdx}`}>
                                  <ResourceGainRow
                                    item={entry}
                                    gameState={gameState}
                                    locale={locale}
                                    localPlayerId={localPlayerId}
                                    gameMode={gameMode}
                                  />
                                </li>
                              );
                            }

                            const text = formatCompactAction(
                              entry.event,
                              gameState,
                              locale,
                              localPlayerId,
                              gameMode,
                            );
                            if (!text) return null;

                            return (
                              <li
                                key={`ev-${entryIdx}`}
                                className="flex items-start gap-1.5"
                              >
                                <span
                                  className="mt-[0.34rem] h-1 w-1 shrink-0 rotate-45 bg-gold"
                                  aria-hidden="true"
                                />
                                <span>{text}</span>
                              </li>
                            );
                          })}

                          {block.wonTotalVP !== undefined && (
                            <li className="mt-1 flex items-center gap-1 rounded-sm border border-gold bg-crimson/12 px-1.5 py-0.5 text-[0.66rem] font-bold text-crimson">
                              <Crown className="h-3 w-3 shrink-0" />
                              <span>
                                {t('log.action.playerWon', { count: block.wonTotalVP })}
                              </span>
                            </li>
                          )}
                        </ul>
                      )}
                    </section>
                  );
                })}
              </div>

              {isScrolledDown && (
                <button
                  type="button"
                  onClick={scrollToTop}
                  className="artisan-btn-forest mt-1.5 flex w-full cursor-pointer items-center justify-center gap-1 rounded-sm px-2 py-1 font-body text-[0.62rem] font-bold"
                >
                  <ChevronUp className="h-3 w-3" />
                  <span>{t('log.scrollTop')}</span>
                </button>
              )}
            </div>
          ))}
      </ArtisanPanel>
    </aside>
  );
}
