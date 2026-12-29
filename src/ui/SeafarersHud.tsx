import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  ChevronDown,
  ChevronUp,
  Crown,
  Landmark,
  Shield,
  Sparkles,
  Swords,
} from 'lucide-react';
import { getLegalActions } from '../engine/rules.ts';
import {
  RESOURCE_TYPES,
  WONDER_STAGE_COSTS,
  isSeafarersBoardMode,
} from '../engine/types.ts';
import { translate, type I18nKey } from '../i18n/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { ArtisanPanel, GoldDivider, RESOURCE_SQUARE_COLORS } from './ArtisanPrimitives.tsx';
import { getPlayerDisplayName } from './MainMenu.tsx';
import { ResourceBadgeIcon, WonderCardFace } from './ResourceCardArt.tsx';
import { useViewportProfile } from './useMobileLandscape.ts';

export function SeafarersHud(): React.JSX.Element | null {
  const gameState = useGameStore((s) => s.gameState);
  const gameMode = useGameStore((s) => s.gameMode);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const locale = useGameStore((s) => s.locale);
  const dispatchHumanAction = useGameStore((s) => s.dispatchHumanAction);
  const wondersOpen = useGameStore((s) => s.wondersDrawerOpen);
  const setWondersOpen = useGameStore((s) => s.setWondersDrawerOpen);
  const { isPhoneLandscape } = useViewportProfile();
  const [statusPopoverOpen, setStatusPopoverOpen] = useState(false);
  const containerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isPhoneLandscape || (!wondersOpen && !statusPopoverOpen)) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (target?.closest?.('[data-hud-drawer]')) return;
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setWondersOpen(false);
        setStatusPopoverOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isPhoneLandscape, wondersOpen, statusPopoverOpen, setWondersOpen]);

  const isSeafarers = isSeafarersBoardMode(gameState?.board.boardMode);
  const scenarioId = gameState?.board.scenarioId ?? null;
  const isMyTurn = Boolean(
    gameState &&
      gameState.phase !== 'GAME_OVER' &&
      gameState.currentPlayerIndex === localPlayerId,
  );

  const legalActions = useMemo(() => {
    if (!gameState || !isMyTurn) return [];
    return getLegalActions(gameState);
  }, [gameState, isMyTurn]);

  if (!gameState || !isSeafarers || !scenarioId) return null;

  const t = (key: I18nKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);

  const localPlayer = gameState.players[localPlayerId];
  const pendingHarbors = localPlayer?.pendingHarbors ?? [];
  const pendingHarborCount = pendingHarbors.length;
  const clothCount = localPlayer?.clothCount ?? 0;
  const clothVp = Math.floor(clothCount / 2);

  const remainingVillages =
    scenarioId === 'cloth_for_catan'
      ? gameState.board.vertices.filter(
          (v) => v.nativeVillage && v.nativeVillage.clothRemaining > 0,
        ).length
      : 0;

  const myFortress =
    scenarioId === 'pirate_islands'
      ? gameState.board.vertices.find(
          (v) => v.pirateFortress && v.pirateFortress.ownerPlayerId === localPlayerId,
        )?.pirateFortress ?? null
      : null;

  const myWarships =
    scenarioId === 'pirate_islands'
      ? gameState.board.edges.filter(
          (e) => e.shipPlayerId === localPlayerId && e.isWarship,
        ).length
      : 0;

  const canAttackFortress = legalActions.some((a) => a.type === 'ATTACK_PIRATE_FORTRESS');
  const wonderActionCount = legalActions.filter(
    (a) => a.type === 'CLAIM_WONDER' || a.type === 'BUILD_WONDER_STAGE',
  ).length;
  const wonders = gameState.board.wonders ?? [];

  const showCompactStatus =
    (scenarioId === 'forgotten_tribe' && pendingHarborCount > 0) ||
    scenarioId === 'cloth_for_catan' ||
    scenarioId === 'pirate_islands';

  if (!showCompactStatus && wonders.length === 0) return null;

  return (
    <aside
      ref={containerRef}
      data-hud-drawer="seafarers"
      className="pointer-events-none flex flex-col items-end gap-2"
    >
      {showCompactStatus &&
        (isPhoneLandscape && !statusPopoverOpen ? (
          <div className="pointer-events-auto flex flex-col items-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                setWondersOpen(false);
                setStatusPopoverOpen(true);
              }}
              aria-expanded={false}
              aria-label={t('hud.seafarersStatus')}
              title={t('hud.seafarersStatus')}
              className="bg-forest-tapestry bevel-gold relative flex h-[2.5rem] w-[2.5rem] cursor-pointer items-center justify-center rounded-md border-2 border-gold text-gold-bright transition-colors hover:border-gold-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright"
            >
              {scenarioId === 'pirate_islands' ? (
                <Shield className="h-4.5 w-4.5 text-crimson" />
              ) : scenarioId === 'cloth_for_catan' ? (
                <Sparkles className="h-4.5 w-4.5 text-gold-bright" />
              ) : (
                <Anchor className="h-4.5 w-4.5 text-gold-bright" />
              )}
              <span className="absolute -left-1.5 -top-1.5 inline-flex h-[1.1rem] min-w-[1.1rem] items-center justify-center rounded-sm border border-gold bg-vellum px-0.5 font-mono text-[0.55rem] font-bold leading-none text-ink tabular-nums shadow-xs">
                {scenarioId === 'pirate_islands'
                  ? myFortress?.strengthRemaining ?? 0
                  : scenarioId === 'cloth_for_catan'
                    ? clothCount
                    : pendingHarborCount}
              </span>
            </button>
            {canAttackFortress && (
              <button
                type="button"
                onClick={() => dispatchHumanAction({ type: 'ATTACK_PIRATE_FORTRESS' })}
                aria-label={t('action.attackFortress')}
                title={t('action.attackFortress')}
                className="artisan-btn-crimson flex h-[2.5rem] w-[2.5rem] cursor-pointer items-center justify-center rounded-md"
              >
                <Swords className="h-4.5 w-4.5" />
              </button>
            )}
          </div>
        ) : (
        <ArtisanPanel
          outerClassName="pointer-events-auto max-w-[16rem]"
          innerClassName="space-y-1.5 px-3 py-2 font-body text-[0.667rem] text-ink"
        >
          {scenarioId === 'forgotten_tribe' && pendingHarborCount > 0 && (
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1.5 font-bold text-player-blue">
                <Anchor className="h-3.5 w-3.5 shrink-0" />
                <span>{t('hud.pendingHarbors', { count: pendingHarborCount })}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {pendingHarbors.map((h, idx) => (
                  <span
                    key={`hud-ph-${h}-${idx}`}
                    className="inline-flex items-center gap-0.5 rounded-sm border border-dashed border-player-blue bg-player-blue/15 px-1.5 py-0.5 font-mono text-[0.583rem] font-bold text-player-blue tabular-nums"
                  >
                    {h === 'generic' ? (
                      <>
                        <Anchor className="h-3 w-3 shrink-0" />
                        <span>3:1</span>
                      </>
                    ) : (
                      <>
                        <ResourceBadgeIcon resource={h} className="h-3.5 w-3.5 rounded-[2px]" />
                        <span>2:1</span>
                      </>
                    )}
                  </span>
                ))}
              </div>
              {gameState.phase !== 'PLACE_HARBOR' && (
                <div className="font-body text-[0.583rem] leading-snug text-ink-soft">
                  {t('hud.pendingHarborHeld')}
                </div>
              )}
            </div>
          )}

          {scenarioId === 'cloth_for_catan' && (
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2 font-bold">
                <span className="inline-flex items-center gap-1 text-ink-soft">
                  <Sparkles className="h-3.5 w-3.5 text-gold" />
                  <span>{t('hud.clothCount', { count: clothCount })}</span>
                </span>
                <span className="shrink-0 rounded-sm border border-gold/60 bg-forest px-1.5 py-0.5 font-mono text-[0.583rem] font-bold text-gold-bright tabular-nums">
                  +{clothVp} {locale === 'ua' ? 'ПО' : 'VP'}
                </span>
              </div>
              <div className="font-mono text-[0.611rem] font-bold text-ink-soft tabular-nums">
                {t('hud.villagesLeft', { count: remainingVillages })}
              </div>
            </div>
          )}

          {scenarioId === 'pirate_islands' && (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3 font-bold">
                <span className="inline-flex items-center gap-1">
                  <Shield className="h-3.5 w-3.5 text-crimson" />
                  <span>
                    {t('hud.pirateFortress', {
                      strength: myFortress?.strengthRemaining ?? 0,
                    })}
                  </span>
                </span>
                <span className="font-mono text-[0.611rem] text-ink-soft tabular-nums">
                  {t('hud.warships', { count: myWarships })}
                </span>
              </div>
              {canAttackFortress && (
                <button
                  type="button"
                  onClick={() => dispatchHumanAction({ type: 'ATTACK_PIRATE_FORTRESS' })}
                  className="artisan-btn-crimson flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-sm px-2.5 py-1 font-headline text-[0.72rem] font-bold"
                >
                  <Swords className="h-3.5 w-3.5" />
                  <span>{t('action.attackFortress')}</span>
                </button>
              )}
            </div>
          )}
        </ArtisanPanel>
      ))}

      {wonders.length > 0 &&
        (!wondersOpen ? (
          <button
            type="button"
            onClick={() => {
              setStatusPopoverOpen(false);
              setWondersOpen(true);
            }}
            aria-expanded={false}
            aria-label={t('wonder.drawerTitle')}
            title={t('wonder.drawerTitle')}
            className="bg-forest-tapestry bevel-gold pointer-events-auto relative flex h-[2.35rem] w-[2.35rem] cursor-pointer items-center justify-center rounded-md border-2 border-gold text-gold-bright transition-colors hover:border-gold-bright focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-bright"
          >
            <Landmark className="h-4.5 w-4.5" />
            {wonderActionCount > 0 && (
              <span className="absolute -left-1.5 -top-1.5 inline-flex h-[1.1rem] min-w-[1.1rem] items-center justify-center rounded-sm border border-gold-bright bg-crimson px-0.5 font-mono text-[0.55rem] font-bold leading-none text-vellum tabular-nums shadow-xs">
                {wonderActionCount}
              </span>
            )}
          </button>
        ) : (
        <ArtisanPanel
          outerClassName={`pointer-events-auto transition-all ${
            wondersOpen
              ? isPhoneLandscape
                ? 'w-[min(18.5rem,calc(100vw-4rem))]'
                : 'w-[15.25rem] max-w-[calc(100vw-1.5rem)] sm:w-[16.25rem]'
              : 'w-[14.5rem]'
          }`}
          innerClassName={
            wondersOpen ? 'overflow-hidden' : 'overflow-hidden px-[0.75rem] py-[0.38rem]'
          }
        >
          <button
            type="button"
            onClick={() => setWondersOpen(!wondersOpen)}
            aria-expanded={wondersOpen}
            className={`flex w-full cursor-pointer items-center justify-between text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson ${
              wondersOpen
                ? 'gap-2 px-3 py-2 hover:bg-vellum-deep/60'
                : 'gap-2.5'
            }`}
          >
            <span className="inline-flex min-w-0 items-center gap-1.5 font-headline text-[0.75rem] font-bold tracking-[0.04em] text-crimson uppercase whitespace-nowrap">
              <Landmark className="h-3.5 w-3.5 shrink-0 text-gold" />
              <span className="truncate">{t('wonder.drawerTitle')}</span>
              {wonderActionCount > 0 && (
                <span className="rounded-sm border border-gold bg-crimson px-1 py-[1px] font-mono text-[0.556rem] font-bold leading-none text-vellum tabular-nums">
                  {wonderActionCount}
                </span>
              )}
            </span>
            {wondersOpen ? (
              <ChevronUp className="h-3.5 w-3.5 shrink-0 text-ink-soft" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-soft" />
            )}
          </button>

          {wondersOpen && (
            <div
              className={`artisan-scroll overflow-y-auto px-2.5 pb-2.5 ${
                isPhoneLandscape ? 'max-h-[calc(100dvh-14.2rem)]' : 'max-h-[56vh]'
              }`}
            >
              <GoldDivider className="mb-2" />
              <div className="space-y-2">
                {wonders.map((w) => {
                  const owner =
                    w.claimedBy !== null ? gameState.players[w.claimedBy] ?? null : null;
                  const canClaim = legalActions.some(
                    (a) => a.type === 'CLAIM_WONDER' && a.wonderId === w.id,
                  );
                  const canBuild = legalActions.some(
                    (a) => a.type === 'BUILD_WONDER_STAGE' && a.wonderId === w.id,
                  );
                  const cost = WONDER_STAGE_COSTS[w.id];
                  const nameKey = `wonder.${w.id}.name` as I18nKey;

                  return (
                    <div
                      key={w.id}
                      className={`rounded-sm border p-2 ${
                        owner?.id === localPlayerId
                          ? 'border-gold bg-vellum'
                          : 'border-gold/45 bg-vellum-deep/65'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md border border-gold shadow-xs">
                          <WonderCardFace id={w.id} className="h-full w-full" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-headline text-[0.78rem] font-bold text-ink">
                              {t(nameKey)}
                            </span>
                            {w.stage >= 4 && (
                              <Crown className="h-3.5 w-3.5 shrink-0 text-gold" />
                            )}
                          </div>
                          <div className="mt-0.5 font-body text-[0.583rem] text-ink-soft">
                            {owner
                              ? t('wonder.claimedBy', {
                                  name: getPlayerDisplayName(
                                    owner,
                                    locale,
                                    localPlayerId,
                                    gameMode,
                                  ),
                                })
                              : t(`wonder.${w.id}.req` as I18nKey)}
                          </div>
                          <div className="mt-1 flex items-center gap-1">
                            {[0, 1, 2, 3].map((pip) => (
                              <span
                                key={pip}
                                className={`h-1.5 flex-1 rounded-xs border border-ink/25 ${
                                  pip < w.stage ? 'bg-gold' : 'bg-ink/10'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-0.5">
                          {RESOURCE_TYPES.map((r) => {
                            const need = cost[r];
                            if (!need) return null;
                            const sq = RESOURCE_SQUARE_COLORS[r];
                            return (
                              <span
                                key={r}
                                className="inline-flex items-center gap-0.5 rounded-[2px] border border-ink/40 px-1 py-0.5 font-mono text-[0.556rem] font-bold text-ink tabular-nums"
                                style={{ backgroundColor: `${sq.bg}22` }}
                              >
                                <ResourceBadgeIcon resource={r} className="h-3 w-3 rounded-[1px]" />
                                {need}
                              </span>
                            );
                          })}
                        </div>

                        {w.stage >= 4 ? (
                          <span className="font-mono text-[0.583rem] font-bold text-forest">
                            {t('wonder.completed')}
                          </span>
                        ) : canBuild ? (
                          <button
                            type="button"
                            onClick={() =>
                              dispatchHumanAction({
                                type: 'BUILD_WONDER_STAGE',
                                wonderId: w.id,
                              })
                            }
                            className="artisan-btn-forest cursor-pointer rounded-sm px-2 py-0.5 font-headline text-[0.667rem] font-bold"
                          >
                            {t('wonder.buildStage')}
                          </button>
                        ) : canClaim ? (
                          <button
                            type="button"
                            onClick={() =>
                              dispatchHumanAction({
                                type: 'CLAIM_WONDER',
                                wonderId: w.id,
                              })
                            }
                            className="artisan-btn-crimson cursor-pointer rounded-sm px-2 py-0.5 font-headline text-[0.667rem] font-bold"
                          >
                            {t('wonder.claim')}
                          </button>
                        ) : (
                          <span className="font-mono text-[0.556rem] font-bold text-ink-soft tabular-nums">
                            {t('wonder.stageProgress', { stage: w.stage })}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </ArtisanPanel>
      ))}
    </aside>
  );
}
