import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  Copy,
  Crown,
  Gauge,
  Link2,
  LogOut,
  Map as MapIcon,
  Play,
  Users,
  UserX,
  WifiOff,
} from 'lucide-react';
import {
  SEAFARERS_SCENARIO_META,
  SEAFARERS_SCENARIO_ORDER,
} from '../engine/seafarersScenarios.ts';
import {
  getAllowedColorsForBoardMode,
  getBoardModeForPlayerCount,
  isExpansion56BoardMode,
  isSeafarersBoardMode,
  resolveBoardMode,
  type BoardMode,
  type Difficulty,
  type MapPreset,
  type SeafarersConfig,
  type SeafarersScenarioId,
} from '../engine/types.ts';
import { translate, type I18nKey } from '../i18n/index.ts';
import { buildInviteUrl } from '../multiplayer/config.ts';
import { useGameStore } from '../store/gameStore.ts';
import {
  ArtisanPanel,
  ArtisanSelect,
  BrassSegmentedControl,
  ArtisanCheckbox,
  GoldDivider,
  HeraldicShield,
  PLAYER_COLOR_STYLES,
} from './ArtisanPrimitives.tsx';
import { useViewportProfile } from './useMobileLandscape.ts';

interface OnlineLobbyProps {
  onOpenRules?: () => void;
}

export function OnlineLobby({ onOpenRules }: OnlineLobbyProps = {}): React.JSX.Element | null {
  const mpRoom = useGameStore((s) => s.mpRoom);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const mpStatus = useGameStore((s) => s.mpStatus);
  const mpError = useGameStore((s) => s.mpError);
  const locale = useGameStore((s) => s.locale);
  const updateLobbySettings = useGameStore((s) => s.updateLobbySettings);
  const selectLobbyColor = useGameStore((s) => s.selectLobbyColor);
  const toggleLobbySeatBot = useGameStore((s) => s.toggleLobbySeatBot);
  const kickLobbyPlayer = useGameStore((s) => s.kickLobbyPlayer);
  const startOnlineMatch = useGameStore((s) => s.startOnlineMatch);
  const leaveOnlineRoom = useGameStore((s) => s.leaveOnlineRoom);

  const [copiedTarget, setCopiedTarget] = useState<'code' | 'link' | null>(null);
  const { isPhoneLandscape } = useViewportProfile();

  useEffect(() => {
    if (!copiedTarget) return;
    const id = setTimeout(() => setCopiedTarget(null), 1500);
    return () => clearTimeout(id);
  }, [copiedTarget]);

  const t = (key: I18nKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);

  const translatedError = mpError
    ? mpError.startsWith('mp.err.')
      ? t(mpError as I18nKey)
      : mpError
    : null;

  if (!mpRoom) {
    return (
      <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center p-3 md:justify-start md:pl-12 lg:pl-16">
        <ArtisanPanel
          as="section"
          aria-label={t('lobby.title')}
          outerClassName="pointer-events-auto animate-soft-in w-full max-w-[26rem]"
          innerClassName="p-5 text-center"
        >
          <p className="font-headline text-headline-md font-bold text-ink">
            {mpStatus === 'reconnecting' ? t('mp.reconnecting') : t('mp.connecting')}
          </p>
          {translatedError && (
            <div
              role="alert"
              className="mt-3 rounded-sm border border-crimson/70 bg-crimson/12 px-3 py-1.5 font-body text-label-sm font-bold text-crimson"
            >
              {translatedError}
            </div>
          )}
          <button
            type="button"
            onClick={leaveOnlineRoom}
            className="artisan-btn-vellum mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-3.5 py-1.5 font-headline text-title-md font-bold text-crimson"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{t('lobby.leaveRoom')}</span>
          </button>
        </ArtisanPanel>
      </div>
    );
  }

  const isHost = mpRoom.hostSeatIndex === localPlayerId;
  const boardMode: BoardMode =
    mpRoom.settings.boardMode ?? getBoardModeForPlayerCount(mpRoom.settings.playerCount);
  const edition: 'base' | 'seafarers' = isSeafarersBoardMode(boardMode) ? 'seafarers' : 'base';
  const isExpanded56 = isExpansion56BoardMode(boardMode);
  const allowedColors = getAllowedColorsForBoardMode(boardMode);
  const playerCountOptions: readonly (3 | 4 | 5 | 6)[] = [3, 4, 5, 6] as const;
  const visibleSeats = mpRoom.seats.slice(0, mpRoom.settings.playerCount);
  const botNumbers = new Map<number, number>();
  let botCounter = 0;
  for (const s of visibleSeats) {
    if (s.kind === 'bot') {
      botCounter += 1;
      botNumbers.set(s.seatIndex, botCounter);
    }
  }
  const hasEmptySeats = visibleSeats.some((s) => s.kind === 'empty');
  const humanColorsTakenByOthers = new Set(
    visibleSeats
      .filter((s) => s.kind === 'human' && s.seatIndex !== localPlayerId)
      .map((s) => s.color),
  );

  const copyText = (text: string, target: 'code' | 'link') => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).then(() => setCopiedTarget(target));
    }
  };

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-20 flex items-center justify-center ${
        isPhoneLandscape ? 'p-2' : 'p-3 md:justify-start md:pl-10 lg:pl-14'
      }`}
      style={
        isPhoneLandscape
          ? {
              paddingTop: 'max(0.45rem, var(--safe-top))',
              paddingRight: 'max(0.5rem, var(--safe-right))',
              paddingBottom: 'max(0.45rem, var(--safe-bottom))',
              paddingLeft: 'max(0.5rem, var(--safe-left))',
            }
          : undefined
      }
    >
      <ArtisanPanel
        as="section"
        aria-label={t('lobby.title')}
        outerClassName={`pointer-events-auto animate-soft-in w-full ${
          isPhoneLandscape ? 'max-w-[40rem]' : 'max-w-[30.5rem]'
        }`}
        innerClassName={`artisan-scroll overflow-y-auto px-4 py-3 ${
          isPhoneLandscape ? 'max-h-[calc(100dvh-1rem)]' : 'max-h-[calc(100dvh-1.6rem)]'
        }`}
      >
        {/* Header & Shareable Room Code (single compact row) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h1 className="font-headline text-headline-md font-bold leading-tight text-ink">
              {t('lobby.title')}
            </h1>
            <span className="rounded-sm border-2 border-gold bg-forest px-2 py-0.5 font-mono text-title-md font-bold tracking-[0.16em] text-gold-bright tabular-nums">
              {mpRoom.roomCode}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => copyText(mpRoom.roomCode, 'code')}
              title={t('lobby.copyCode')}
              className="artisan-btn-vellum inline-flex cursor-pointer items-center gap-1 rounded-sm px-2 py-1 font-body text-label-sm font-bold text-ink"
            >
              {copiedTarget === 'code' ? (
                <Check className="h-3.5 w-3.5 text-forest" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedTarget === 'code' ? t('lobby.copied') : t('lobby.copyCode')}</span>
            </button>
            <button
              type="button"
              onClick={() => copyText(buildInviteUrl(mpRoom.roomCode), 'link')}
              title={t('lobby.copyLink')}
              className="artisan-btn-forest inline-flex cursor-pointer items-center gap-1 rounded-sm px-2 py-1 font-body text-label-sm font-bold"
            >
              {copiedTarget === 'link' ? (
                <Check className="h-3.5 w-3.5 text-gold-bright" />
              ) : (
                <Link2 className="h-3.5 w-3.5" />
              )}
              <span>{copiedTarget === 'link' ? t('lobby.copied') : t('lobby.copyLink')}</span>
            </button>
          </div>
        </div>

        {mpStatus === 'reconnecting' && (
          <div
            role="status"
            className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-sm border border-gold-bright bg-crimson px-3 py-1 font-body text-label-sm font-bold text-vellum"
          >
            <WifiOff className="h-3.5 w-3.5 animate-pulse" />
            <span>{t('mp.reconnecting')}</span>
          </div>
        )}

        <GoldDivider className="my-2" />

        {/* Seated Players */}
        <div>
          <div className="mb-1 flex items-center gap-1.5 font-headline text-[0.72rem] font-bold tracking-[0.08em] text-crimson uppercase">
            <Users className="h-3.5 w-3.5 text-gold" />
            <span>{t('lobby.seatsTitle')}</span>
          </div>

          <div className="flex flex-col gap-1">
            {visibleSeats.map((seat) => {
              const isSelf = seat.seatIndex === localPlayerId;
              const isSeatHost = seat.seatIndex === mpRoom.hostSeatIndex;

              return (
                <div
                  key={seat.seatIndex}
                  className={`flex flex-wrap items-center justify-between gap-1.5 rounded-sm border px-2 py-1 ${
                    isSelf
                      ? 'bevel-vellum border-2 border-gold bg-vellum'
                      : 'border-gold/55 bg-vellum-deep/75'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <HeraldicShield color={seat.color} className="h-4 w-3.5" />
                    <span className="truncate font-headline text-[0.82rem] font-bold leading-tight text-ink">
                      {seat.kind === 'human'
                        ? seat.nickname
                        : seat.kind === 'bot'
                          ? t('hud.botName', {
                              index: botNumbers.get(seat.seatIndex) ?? seat.seatIndex + 1,
                            })
                          : t('lobby.emptySeat')}
                    </span>
                    {isSelf && (
                      <span className="rounded-sm border border-gold/60 bg-forest px-1 py-[1px] font-body text-[0.528rem] font-bold text-gold-bright">
                        {t('lobby.youSuffix')}
                      </span>
                    )}
                    {isSeatHost && seat.kind === 'human' && (
                      <span className="inline-flex items-center gap-0.5 rounded-sm border border-gold bg-gold/25 px-1 py-[1px] font-body text-[0.528rem] font-bold text-gold-ink">
                        <Crown className="h-2.5 w-2.5" />
                        {t('lobby.hostBadge')}
                      </span>
                    )}
                    {seat.kind === 'bot' && (
                      <span className="inline-flex items-center gap-0.5 rounded-sm border border-gold/50 bg-vellum px-1 py-[1px] font-body text-[0.528rem] font-bold text-ink-soft">
                        <Bot className="h-2.5 w-2.5" />
                        {t('lobby.botBadge')}
                      </span>
                    )}
                    {seat.kind === 'human' && (
                      <span
                        title={seat.connected ? undefined : t('mp.disconnected')}
                        className={`inline-block h-2 w-2 shrink-0 rounded-[2px] border border-ink/40 ${
                          seat.connected ? 'bg-res-sheep' : 'bg-gold'
                        }`}
                      />
                    )}
                  </div>

                  {/* Right-Side Controls: Own Inline Color Picker OR Host Seat Controls */}
                  {isSelf ? (
                    <div className="flex flex-wrap items-center gap-0.5">
                      {allowedColors.map((c) => {
                        const selected = seat.color === c;
                        const disabled = humanColorsTakenByOthers.has(c);
                        const label = t(PLAYER_COLOR_STYLES[c].labelKey);
                        return (
                          <button
                            key={c}
                            type="button"
                            disabled={disabled}
                            aria-label={label}
                            aria-pressed={selected}
                            title={label}
                            onClick={() => selectLobbyColor(c)}
                            className={`flex cursor-pointer items-center justify-center rounded-sm border transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-crimson disabled:cursor-not-allowed disabled:opacity-35 ${
                              isPhoneLandscape ? 'h-7 w-7.5' : 'h-5.5 w-6'
                            } ${
                              selected
                                ? 'bg-forest-tapestry border-gold-bright'
                                : 'border-gold/50 bg-vellum-deep/75 hover:border-gold hover:bg-vellum'
                            }`}
                          >
                            <HeraldicShield color={c} className="h-3.5 w-3" />
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex items-center gap-1">
                      {isHost && seat.kind === 'human' && (
                        <button
                          type="button"
                          onClick={() => kickLobbyPlayer(seat.seatIndex)}
                          title={t('lobby.kick')}
                          className="artisan-btn-vellum inline-flex cursor-pointer items-center gap-1 rounded-sm px-1.5 py-[2px] font-body text-[0.583rem] font-bold text-crimson"
                        >
                          <UserX className="h-3 w-3" />
                          <span>{t('lobby.kick')}</span>
                        </button>
                      )}
                      {isHost && seat.kind !== 'human' && (
                        <button
                          type="button"
                          onClick={() =>
                            toggleLobbySeatBot(
                              seat.seatIndex,
                              seat.kind === 'bot' ? 'empty' : 'bot',
                            )
                          }
                          className="artisan-btn-vellum inline-flex cursor-pointer items-center gap-1 rounded-sm px-1.5 py-[2px] font-body text-[0.583rem] font-bold text-ink"
                        >
                          <Bot className="h-3 w-3" />
                          <span>
                            {seat.kind === 'bot' ? t('lobby.clearSeat') : t('lobby.addBot')}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <GoldDivider className="my-2" />

        {/* Match Settings (Host Editable / Guest Read-Only) */}
        <div className="space-y-1.5">
          <div className="font-headline text-[0.72rem] font-bold tracking-[0.08em] text-crimson uppercase">
            {t('lobby.settingsTitle')}
          </div>

          {isHost ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-body text-label-sm font-bold text-ink-soft">
                  <MapIcon className="h-3.5 w-3.5" />
                  <span>{t('menu.gameMode')}</span>
                </span>
                <BrassSegmentedControl
                  ariaLabel={t('menu.gameMode')}
                  value={edition}
                  onChange={(nextEdition: 'base' | 'seafarers') =>
                    updateLobbySettings({
                      boardMode: resolveBoardMode(nextEdition, mpRoom.settings.playerCount),
                      playerCount: mpRoom.settings.playerCount,
                    })
                  }
                  options={[
                    { value: 'base' as const, label: t('menu.editionBase') },
                    { value: 'seafarers' as const, label: t('menu.editionSeafarers') },
                  ]}
                  buttonClassName="text-[0.667rem]"
                />
              </div>

              {edition === 'seafarers' && (() => {
                const sf: SeafarersConfig = mpRoom.settings.seafarers ?? {
                  scenarioId: 'heading_for_new_shores',
                  mapVariant: 'official',
                  newWorldGoldRivers: true,
                };
                const meta = SEAFARERS_SCENARIO_META[sf.scenarioId];
                return (
                  <div className="space-y-1.5 rounded-sm border border-gold/60 bg-vellum-deep/70 p-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-body text-label-sm font-bold text-ink-soft">
                        {t('seafarers.scenarioLabel')}
                      </span>
                      <span className="rounded-sm border border-gold bg-forest px-1.5 py-0.5 font-mono text-[0.556rem] font-bold text-gold-bright tabular-nums">
                        {t('seafarers.vpGoal', { vp: meta.vpToWin })}
                      </span>
                    </div>
                    <ArtisanSelect<SeafarersScenarioId>
                      ariaLabel={t('seafarers.scenarioLabel')}
                      value={sf.scenarioId}
                      onChange={(nextId) =>
                        updateLobbySettings({
                          seafarers: {
                            ...sf,
                            scenarioId: nextId,
                            mapVariant:
                              nextId === 'pirate_islands'
                                ? 'official'
                                : mpRoom.settings.mapPreset === 'random_balanced'
                                  ? 'random'
                                  : 'official',
                          },
                        })
                      }
                      options={SEAFARERS_SCENARIO_ORDER.map((id) => ({
                        value: id,
                        label: t(
                          (id === 'four_islands' && mpRoom.settings.playerCount >= 5
                            ? 'seafarers.scenario.six_islands.name'
                            : `seafarers.scenario.${id}.name`) as I18nKey,
                        ),
                        badge: `${SEAFARERS_SCENARIO_META[id].vpToWin} ${locale === 'ua' ? 'ПО' : 'VP'}`,
                      }))}
                    />
                    {sf.scenarioId === 'new_world' && (
                      <ArtisanCheckbox
                        checked={sf.newWorldGoldRivers ?? true}
                        onChange={(checked) =>
                          updateLobbySettings({
                            seafarers: { ...sf, newWorldGoldRivers: checked },
                          })
                        }
                        label={t('seafarers.goldRiversToggle')}
                      />
                    )}
                  </div>
                );
              })()}

              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-body text-label-sm font-bold text-ink-soft">
                    <Users className="h-3.5 w-3.5" />
                    <span>{t('menu.playerCount')}</span>
                  </span>
                  <BrassSegmentedControl
                    ariaLabel={t('menu.playerCount')}
                    value={mpRoom.settings.playerCount}
                    onChange={(playerCount: 3 | 4 | 5 | 6) =>
                      updateLobbySettings({
                        boardMode: resolveBoardMode(edition, playerCount),
                        playerCount,
                      })
                    }
                    options={playerCountOptions.map((count) => ({
                      value: count,
                      label: t('menu.playerCountOption', { count }),
                    }))}
                  />
                </div>
                {isExpanded56 && (
                  <div className="flex justify-end">
                    <span className="rounded-sm border border-gold bg-forest px-1.5 py-0.5 font-mono text-[0.556rem] font-bold text-gold-bright">
                      {t(edition === 'seafarers' ? 'menu.seafarers56Active' : 'menu.extension56Active')}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-body text-label-sm font-bold text-ink-soft">
                  <MapIcon className="h-3.5 w-3.5" />
                  <span>{t('menu.mapPreset')}</span>
                </span>
                <BrassSegmentedControl
                  ariaLabel={t('menu.mapPreset')}
                  value={mpRoom.settings.mapPreset}
                  onChange={(mapPreset: MapPreset) => updateLobbySettings({ mapPreset })}
                  options={(['classic', 'random_balanced'] as const).map((preset) => ({
                    value: preset,
                    label: t(preset === 'classic' ? 'map.classic' : 'map.randomBalanced'),
                  }))}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-body text-label-sm font-bold text-ink-soft">
                  <Gauge className="h-3.5 w-3.5" />
                  <span>{t('menu.botDifficulty')}</span>
                </span>
                <BrassSegmentedControl
                  ariaLabel={t('menu.botDifficulty')}
                  value={mpRoom.settings.botDifficulty}
                  onChange={(botDifficulty: Difficulty) =>
                    updateLobbySettings({ botDifficulty })
                  }
                  options={(['easy', 'medium', 'hard'] as const).map((lvl) => ({
                    value: lvl,
                    label: t(`difficulty.${lvl}`),
                  }))}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-body text-label-sm font-bold text-ink-soft">
                  <Gauge className="h-3.5 w-3.5" />
                  <span>{t('controls.speedTooltip')}</span>
                </span>
                <BrassSegmentedControl
                  ariaLabel={t('controls.speedTooltip')}
                  value={mpRoom.settings.botSpeed}
                  onChange={(botSpeed: 1 | 2) => updateLobbySettings({ botSpeed })}
                  buttonClassName="px-3 font-mono tabular-nums"
                  options={[
                    { value: 1 as const, label: t('controls.speed1x') },
                    { value: 2 as const, label: t('controls.speed2x') },
                  ]}
                />
              </div>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-1.5 font-body text-label-sm">
              <div className="col-span-2 rounded-sm border border-gold/50 bg-vellum-deep/75 px-2.5 py-1.5">
                <span className="text-ink-soft">{t('menu.gameMode')}: </span>
                <span className="font-bold text-ink">
                  {t(edition === 'seafarers' ? 'menu.editionSeafarers' : 'menu.editionBase')}
                </span>
                {isExpanded56 && (
                  <span className="ml-1.5 rounded-sm border border-gold bg-forest px-1.5 py-0.5 font-mono text-[0.556rem] font-bold text-gold-bright">
                    {t(edition === 'seafarers' ? 'menu.seafarers56Active' : 'menu.extension56Active')}
                  </span>
                )}
                {edition === 'seafarers' && mpRoom.settings.seafarers && (
                  <div className="mt-0.5 font-body text-[0.611rem] text-ink-soft">
                    {t(
                      (mpRoom.settings.seafarers.scenarioId === 'four_islands' &&
                      mpRoom.settings.playerCount >= 5
                        ? 'seafarers.scenario.six_islands.name'
                        : `seafarers.scenario.${mpRoom.settings.seafarers.scenarioId}.name`) as I18nKey,
                    )}
                  </div>
                )}
              </div>
              <div className="rounded-sm border border-gold/50 bg-vellum-deep/75 px-2.5 py-1.5">
                <span className="text-ink-soft">{t('menu.playerCount')}: </span>
                <span className="font-bold text-ink">
                  {t('menu.playerCountOption', { count: mpRoom.settings.playerCount })}
                </span>
              </div>
              <div className="rounded-sm border border-gold/50 bg-vellum-deep/75 px-2.5 py-1.5">
                <span className="text-ink-soft">{t('menu.mapPreset')}: </span>
                <span className="font-bold text-ink">
                  {t(
                    mpRoom.settings.mapPreset === 'classic'
                      ? 'map.classic'
                      : 'map.randomBalanced',
                  )}
                </span>
              </div>
              <div className="rounded-sm border border-gold/50 bg-vellum-deep/75 px-2.5 py-1.5">
                <span className="text-ink-soft">{t('menu.botDifficulty')}: </span>
                <span className="font-bold text-ink">
                  {t(`difficulty.${mpRoom.settings.botDifficulty}`)}
                </span>
              </div>
              <div className="rounded-sm border border-gold/50 bg-vellum-deep/75 px-2.5 py-1.5">
                <span className="text-ink-soft">{t('controls.speedTooltip')}: </span>
                <span className="font-mono font-bold text-ink tabular-nums">
                  {mpRoom.settings.botSpeed}x
                </span>
              </div>
            </div>
          )}
        </div>

        {translatedError && (
          <div
            role="alert"
            className="mt-2 rounded-sm border border-crimson/70 bg-crimson/12 px-3 py-1.5 font-body text-label-sm font-bold text-crimson"
          >
            {translatedError}
          </div>
        )}

        {/* Footer Actions (single row so Start Match & Leave never clip below the fold) */}
        <div className="mt-2.5 space-y-1.5 border-t border-gold/40 pt-2.5">
          {isHost && hasEmptySeats && (
            <p className="text-center font-body text-[0.611rem] text-ink-soft">
              {t('lobby.autoFillBotsHint')}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={leaveOnlineRoom}
              className="artisan-btn-vellum inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-sm px-3 py-2 font-headline text-title-md font-bold text-crimson hover:border-crimson/70"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t('lobby.leaveRoom')}</span>
            </button>

            {onOpenRules && (
              <button
                type="button"
                onClick={onOpenRules}
                aria-label={t('controls.rulesTooltip')}
                title={t('controls.rulesTooltip')}
                className="artisan-btn-vellum inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-sm px-3 py-2 font-headline text-title-md font-bold text-ink"
              >
                <BookOpen className="h-3.5 w-3.5 text-crimson" />
                <span>{t('menu.rulesShort')}</span>
              </button>
            )}

            {isHost ? (
              <button
                type="button"
                onClick={startOnlineMatch}
                className="artisan-btn-crimson flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-sm px-4 py-2 font-headline text-[1rem] font-bold tracking-wide"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>{t('menu.startGame')}</span>
              </button>
            ) : (
              <div className="flex-1 rounded-sm border border-gold/60 bg-vellum-deep/85 px-3 py-2 text-center font-headline text-label-sm font-bold text-ink-soft">
                {t('lobby.waitingForHost')}
              </div>
            )}
          </div>
        </div>
      </ArtisanPanel>
    </div>
  );
}
