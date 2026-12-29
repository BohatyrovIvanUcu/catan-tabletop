import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { useViewportProfile } from './useMobileLandscape.ts';

function formatPartialBundleInline(
  bundle: Partial<Record<keyof ResourceBundle, number>>,
  locale: Locale,
): string {
  const parts: string[] = [];
  for (const r of RESOURCE_TYPES) {
    const count = bundle[r] ?? 0;
    if (count > 0) {
      parts.push(`${count} ${translate(locale, `resource.${r}`)}`);
    }
  }
  return parts.join(', ');
}

function formatBundleInline(bundle: ResourceBundle, locale: Locale): string {
  return formatPartialBundleInline(bundle, locale);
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

export function formatCompactAction(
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
      if (ev.kind === 'ship') return t('log.action.builtShip');
      return t('log.action.builtRoad');
    case 'SHIP_MOVED':
      return t('log.action.movedShip');
    case 'PIRATE_MOVED':
      return t('log.action.movedPirate');
    case 'GOLD_PICKED':
      return t('log.action.goldPicked', { count: ev.count });
    case 'FOG_REVEALED':
      return t('log.action.fogRevealed', {
        terrain:
          ev.terrain === 'gold'
            ? t('biome.gold')
            : ev.terrain === 'sea'
              ? t('biome.sea')
              : ev.terrain === 'desert'
                ? t('biome.desert')
                : ev.terrain === 'fog'
                  ? t('biome.fog')
                  : t(`resource.${ev.terrain}`),
      });
    case 'FOREIGN_ISLAND_BONUS':
      return t('log.action.foreignIslandBonus', { vp: ev.vp });
    case 'TRIBE_GIFT_CLAIMED':
      return t('log.action.tribeGiftClaimed', {
        kind: t(`log.tribeGift.${ev.kind}` as I18nKey),
      });
    case 'HARBOR_PLACED':
      return t('log.action.harborPlaced', {
        harbor: ev.harborType === 'generic' ? '3:1' : t(`resource.${ev.harborType}`),
      });
    case 'CLOTH_GAINED':
      return t('log.action.clothGained', { amount: ev.amount });
    case 'WARSHIP_CONVERTED':
      return t('log.action.warshipConverted');
    case 'PIRATE_FLEET_MOVED':
      return t('log.action.pirateFleetMoved');
    case 'PIRATE_RAID': {
      const targetName = actor(ev.playerId);
      if (ev.outcome === 'win') {
        return t('log.action.pirateRaidWin', {
          player: targetName,
          playerStr: ev.playerStrength,
          pirateStr: ev.pirateStrength,
        });
      }
      if (ev.outcome === 'tie') {
        return t('log.action.pirateRaidTie', {
          player: targetName,
          playerStr: ev.playerStrength,
          pirateStr: ev.pirateStrength,
        });
      }
      const lostText = ev.lostResources ? formatPartialBundleInline(ev.lostResources, locale) : '';
      if (lostText) {
        return t('log.action.pirateRaidLossExact', {
          player: targetName,
          playerStr: ev.playerStrength,
          pirateStr: ev.pirateStrength,
          resources: lostText,
        });
      }
      if ((ev.lostCount ?? 0) > 0) {
        return t('log.action.pirateRaidLossCount', {
          player: targetName,
          playerStr: ev.playerStrength,
          pirateStr: ev.pirateStrength,
          count: ev.lostCount ?? 0,
        });
      }
      return t('log.action.pirateRaidLossEmpty', {
        player: targetName,
        playerStr: ev.playerStrength,
        pirateStr: ev.pirateStrength,
      });
    }
    case 'FORTRESS_ATTACKED':
      return t('log.action.fortressAttacked', {
        outcome: t(`log.outcome.${ev.outcome}` as I18nKey),
      });
    case 'WONDER_CLAIMED':
      return t('log.action.wonderClaimed', { wonder: t(`wonder.${ev.wonderId}.name` as I18nKey) });
    case 'WONDER_STAGE_BUILT':
      return t('log.action.wonderStageBuilt', {
        stage: ev.stage,
        wonder: t(`wonder.${ev.wonderId}.name` as I18nKey),
      });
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
      if (ev.stealKind === 'cloth') {
        return t('log.action.stoleCloth', {
          target: actor(ev.victimId),
        });
      }
      if (ev.resource) {
        return t('log.action.stoleResourceExact', {
          resource: t(`resource.${ev.resource}`),
          target: actor(ev.victimId),
        });
      }
      return t('log.action.stoleResource', {
        target: actor(ev.victimId),
      });
    case 'CARDS_DISCARDED': {
      const discardedText = formatBundleInline(ev.resources, locale);
      if (discardedText) {
        return t('log.action.discardedCardsExact', {
          player: actor(ev.playerId),
          resources: discardedText,
        });
      }
      return t('log.action.discardedCards', {
        player: actor(ev.playerId),
        count: ev.count,
      });
    }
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
  const chronicleDrawerOpen = useGameStore((s) => s.chronicleDrawerOpen);
  const setChronicleDrawerOpen = useGameStore((s) => s.setChronicleDrawerOpen);
  const collapsed = !chronicleDrawerOpen;
  const [isScrolledDown, setIsScrolledDown] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLElement | null>(null);
  const { isPhoneLandscape } = useViewportProfile();

  useEffect(() => {
    if (!isPhoneLandscape || collapsed) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (target?.closest?.('[data-hud-drawer]')) return;
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setChronicleDrawerOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isPhoneLandscape, collapsed, setChronicleDrawerOpen]);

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
    <aside
      ref={containerRef}
      data-hud-drawer="chronicle"
      className={`pointer-events-none flex flex-col items-end gap-2 ${
        isPhoneLandscape ? 'w-auto' : 'w-[15.25rem] sm:w-[16.25rem]'
      }`}
    >
      {collapsed ? (
        <button
          type="button"
          onClick={() => setChronicleDrawerOpen(true)}
          aria-expanded={false}
          aria-label={t('log.title')}
          title={t('log.title')}
          className="bg-forest-tapestry bevel-gold pointer-events-auto relative flex h-[2.35rem] w-[2.35rem] cursor-pointer items-center justify-center rounded-md border-2 border-gold text-vellum transition-colors hover:border-gold-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright"
        >
          <CrimsonBookmarkIcon className="h-[1.15rem] w-[0.95rem]" />
          {turnCount > 0 && (
            <span className="absolute -left-1.5 -top-1.5 inline-flex h-[1.1rem] min-w-[1.1rem] items-center justify-center rounded-sm border border-gold bg-vellum px-0.5 font-mono text-[0.55rem] font-bold leading-none text-ink tabular-nums shadow-xs">
              {turnCount}
            </span>
          )}
        </button>
      ) : (
      <ArtisanPanel
        outerClassName={`pointer-events-auto transition-all ${
          isPhoneLandscape
            ? 'w-[min(16.5rem,calc(100vw-4rem))]'
            : collapsed
              ? 'w-[14.5rem]'
              : 'w-full'
        }`}
        innerClassName={
          collapsed ? 'px-[0.75rem] py-[0.38rem]' : 'px-[0.65rem] py-[0.55rem]'
        }
      >
        <button
          type="button"
          onClick={() => setChronicleDrawerOpen(collapsed)}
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
                className={`artisan-scroll space-y-1.5 overflow-y-auto overscroll-contain pr-1 ${
                  isPhoneLandscape ? 'max-h-[calc(100dvh-9.5rem)]' : 'max-h-[40vh]'
                }`}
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
      )}
    </aside>
  );
}
