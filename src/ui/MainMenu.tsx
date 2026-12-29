import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Gauge,
  Globe,
  KeyRound,
  LogOut,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Play,
  Plus,
  Settings,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  SEAFARERS_SCENARIO_META,
  SEAFARERS_SCENARIO_ORDER,
} from '../engine/seafarersScenarios.ts';
import {
  BASE_PLAYER_COLORS,
  EXPANSION_PLAYER_COLORS,
  getAllowedColorsForBoardMode,
  isExpansion56BoardMode,
  isSeafarersBoardMode,
  resolveBoardMode,
  type BoardMode,
  type Difficulty,
  type GameConfig,
  type MapPreset,
  type PlayerColor,
  type PlayerConfig,
  type PlayerState,
  type SeafarersConfig,
  type SeafarersScenarioId,
} from '../engine/types.ts';
import { translate, type I18nKey, type Locale } from '../i18n/index.ts';
import { isValidRoomCode, normalizeRoomCode } from '../multiplayer/protocol.ts';
import { useGameStore, type GameMode } from '../store/gameStore.ts';
import { exitApp, isFullscreenSupported, isTauriRuntime } from './fullscreen.ts';
import {
  ArtisanPanel,
  ArtisanSelect,
  BrassSegmentedControl,
  GoldDivider,
  ArtisanCheckbox,
  HeraldicShield,
  PLAYER_COLOR_STYLES,
  type PlayerColorStyle,
} from './ArtisanPrimitives.tsx';
import { SettingsPanel } from './SettingsPanel.tsx';
import { useViewportProfile } from './useMobileLandscape.ts';

export { PLAYER_COLOR_STYLES, type PlayerColorStyle };

export const BASE_PLAYER_COLOR_ORDER: readonly PlayerColor[] = BASE_PLAYER_COLORS;
export const EXPANSION_PLAYER_COLOR_ORDER: readonly PlayerColor[] = EXPANSION_PLAYER_COLORS;
export const PLAYER_COLOR_ORDER: readonly PlayerColor[] = BASE_PLAYER_COLORS;

export function getPlayerDisplayName(
  player: Pick<PlayerState, 'id' | 'name' | 'isHuman'>,
  locale: Locale,
  localPlayerId?: number,
  gameMode: GameMode = 'offline',
): string {
  if (gameMode === 'online') {
    if (!player.isHuman && /^(Bot|Бот)\s+\d+$/i.test(player.name)) {
      const match = player.name.match(/\d+/);
      const index = match ? Number(match[0]) : player.id + 1;
      return translate(locale, 'hud.botName', { index });
    }
    if (localPlayerId !== undefined && player.id === localPlayerId) {
      return player.name || translate(locale, 'hud.you');
    }
    return player.name;
  }

  if (player.isHuman) {
    return translate(locale, 'hud.you');
  }
  if (/^(Bot|Бот)\s+\d+$/i.test(player.name)) {
    return translate(locale, 'hud.botName', { index: player.id });
  }
  return player.name;
}

export function createMatchSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}

export function buildGameConfig(options: {
  playerCount: 3 | 4 | 5 | 6;
  boardMode?: BoardMode;
  seafarers?: SeafarersConfig;
  difficulty: Difficulty;
  mapPreset: MapPreset;
  playerColor: PlayerColor;
  locale: Locale;
}): GameConfig {
  const { playerCount, difficulty, mapPreset, playerColor, locale } = options;
  const boardMode: BoardMode =
    options.boardMode ?? (playerCount >= 5 ? 'expansion_5_6' : 'base');
  const allowedColors = getAllowedColorsForBoardMode(boardMode);
  const safeHumanColor = allowedColors.includes(playerColor) ? playerColor : allowedColors[0];
  const botColors = allowedColors.filter((c) => c !== safeHumanColor);

  const players: PlayerConfig[] = [
    {
      name: translate(locale, 'hud.you'),
      color: safeHumanColor,
      isHuman: true,
      difficulty,
    },
  ];

  for (let i = 0; i < playerCount - 1; i++) {
    players.push({
      name: translate(locale, 'hud.botName', { index: i + 1 }),
      color: botColors[i],
      isHuman: false,
      difficulty,
    });
  }

  return {
    players,
    mapPreset,
    boardMode,
    ...(isSeafarersBoardMode(boardMode) && options.seafarers
      ? {
          seafarers:
            options.seafarers.scenarioId === 'pirate_islands'
              ? { ...options.seafarers, mapVariant: 'official' }
              : { ...options.seafarers },
        }
      : {}),
    seed: createMatchSeed(),
    rollForTurnOrder: true,
  };
}

interface MainMenuProps {
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  initialRoomCode?: string | null;
  onConsumeInitialRoomCode?: () => void;
  onOpenRules?: () => void;
}

export function MainMenu({
  isFullscreen = false,
  onToggleFullscreen,
  initialRoomCode = null,
  onConsumeInitialRoomCode,
  onOpenRules,
}: MainMenuProps = {}): React.JSX.Element {
  const locale = useGameStore((s) => s.locale);
  const hasSavedMatch = useGameStore((s) => s.hasSavedMatch);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const continueSavedGame = useGameStore((s) => s.continueSavedGame);
  const clearSavedGame = useGameStore((s) => s.clearSavedGame);
  const menuPreviewMode = useGameStore((s) => s.menuPreviewMode);
  const menuPreviewPlayerCount = useGameStore((s) => s.menuPreviewPlayerCount);
  const setMenuPreviewMode = useGameStore((s) => s.setMenuPreviewMode);
  const setMenuPreviewPlayerCount = useGameStore((s) => s.setMenuPreviewPlayerCount);
  const menuPreviewSeafarers = useGameStore((s) => s.menuPreviewSeafarers);
  const setMenuPreviewSeafarers = useGameStore((s) => s.setMenuPreviewSeafarers);
  const nickname = useGameStore((s) => s.nickname);
  const setNickname = useGameStore((s) => s.setNickname);
  const mpStatus = useGameStore((s) => s.mpStatus);
  const mpError = useGameStore((s) => s.mpError);
  const clearMpError = useGameStore((s) => s.clearMpError);
  const savedMpSession = useGameStore((s) => s.savedMpSession);
  const createOnlineRoom = useGameStore((s) => s.createOnlineRoom);
  const joinOnlineRoom = useGameStore((s) => s.joinOnlineRoom);
  const rejoinSavedOnlineRoom = useGameStore((s) => s.rejoinSavedOnlineRoom);
  const clearSavedOnlineSession = useGameStore((s) => s.clearSavedOnlineSession);

  const [menuTab, setMenuTab] = useState<'offline' | 'online'>(
    initialRoomCode ? 'online' : 'offline',
  );
  const [joinCode, setJoinCode] = useState<string>(initialRoomCode ?? '');
  const [boardMode, setBoardMode] = useState<BoardMode>(menuPreviewMode);
  const [playerCount, setPlayerCount] = useState<3 | 4 | 5 | 6>(menuPreviewPlayerCount);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [mapPreset, setMapPreset] = useState<MapPreset>(
    isSeafarersBoardMode(menuPreviewMode) && menuPreviewSeafarers.mapVariant === 'random'
      ? 'random_balanced'
      : 'classic',
  );
  const [playerColor, setPlayerColor] = useState<PlayerColor>('red');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { isPhone, isPhoneLandscape } = useViewportProfile();

  const edition: 'base' | 'seafarers' = isSeafarersBoardMode(boardMode) ? 'seafarers' : 'base';
  const isExpanded56 = isExpansion56BoardMode(boardMode);
  const availableColors = getAllowedColorsForBoardMode(boardMode);
  const playerCountOptions: readonly (3 | 4 | 5 | 6)[] = [3, 4, 5, 6] as const;

  const applyModeSelection = (nextEdition: 'base' | 'seafarers', nextCount: 3 | 4 | 5 | 6) => {
    const nextMode = resolveBoardMode(nextEdition, nextCount);
    setBoardMode(nextMode);
    setPlayerCount(nextCount);
    setMenuPreviewPlayerCount(nextCount);
    setMenuPreviewMode(nextMode);
    if (isSeafarersBoardMode(nextMode)) {
      setMenuPreviewSeafarers({
        mapVariant: mapPreset === 'random_balanced' ? 'random' : 'official',
      });
    }
    if (!isExpansion56BoardMode(nextMode) && (playerColor === 'green' || playerColor === 'purple')) {
      setPlayerColor('red');
    }
  };

  const handleEditionChange = (nextEdition: 'base' | 'seafarers') => {
    applyModeSelection(nextEdition, playerCount);
  };

  const handlePlayerCountChange = (nextCount: 3 | 4 | 5 | 6) => {
    applyModeSelection(edition, nextCount);
  };

  const handleMapPresetChange = (nextPreset: MapPreset) => {
    setMapPreset(nextPreset);
    if (isSeafarersBoardMode(boardMode)) {
      setMenuPreviewSeafarers({
        mapVariant: nextPreset === 'random_balanced' ? 'random' : 'official',
      });
    }
  };

  useEffect(() => {
    if (initialRoomCode) {
      setMenuTab('online');
      setJoinCode(initialRoomCode);
      onConsumeInitialRoomCode?.();
    }
  }, [initialRoomCode, onConsumeInitialRoomCode]);

  const t = (key: I18nKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);

  const isTauri = isTauriRuntime();
  const isConnecting = mpStatus === 'connecting' || mpStatus === 'reconnecting';
  const normalizedJoin = normalizeRoomCode(joinCode);
  const canJoinCode = isValidRoomCode(normalizedJoin) && !isConnecting;

  const translatedMpError = mpError
    ? mpError.startsWith('mp.err.')
      ? t(mpError as I18nKey)
      : mpError
    : null;

  const handleStart = () => {
    startNewGame(
      buildGameConfig({
        playerCount,
        boardMode,
        seafarers:
          isSeafarersBoardMode(boardMode)
            ? {
                ...menuPreviewSeafarers,
                mapVariant: mapPreset === 'random_balanced' ? 'random' : 'official',
              }
            : undefined,
        difficulty,
        mapPreset,
        playerColor,
        locale,
      }),
    );
  };

  const showMobileFullscreenBtn =
    (isPhone || isPhoneLandscape) &&
    Boolean(onToggleFullscreen) &&
    isFullscreenSupported() &&
    !settingsOpen;

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-20 flex items-center justify-center ${
        isPhoneLandscape ? 'gap-2.5 p-2' : 'p-3 md:justify-start md:pl-12 lg:pl-16'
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
        aria-label={settingsOpen ? t('controls.settings') : t('app.title')}
        outerClassName={`pointer-events-auto animate-soft-in ${
          isPhoneLandscape
            ? 'min-w-0 flex-1 max-w-[34rem]'
            : 'w-full max-w-[23.5rem]'
        }`}
        innerClassName={`artisan-scroll overflow-y-auto px-5 py-3.5 ${
          isPhoneLandscape ? 'max-h-[calc(100dvh-1rem)]' : 'max-h-[calc(100dvh-1.6rem)]'
        }`}
      >
        {settingsOpen ? (
          <div className="animate-soft-in">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label={t('controls.back')}
                className="artisan-btn-vellum cursor-pointer rounded-sm p-1.5 text-ink"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <h2 className="font-headline text-headline-md font-bold text-ink">
                {t('controls.settings')}
              </h2>
            </div>

            <GoldDivider className="my-3.5" />

            <SettingsPanel
              isFullscreen={isFullscreen}
              onToggleFullscreen={onToggleFullscreen}
            />
          </div>
        ) : (
          <>
            {/* Editorial Cozy Artisan Book Header */}
            <div className="text-center">
              <h1 className="font-headline text-[1.85rem] font-bold leading-none tracking-[0.12em] text-ink uppercase">
                {t('app.title')}
              </h1>
              <GoldDivider className="mt-2" />
            </div>

            {/* Offline / Online Mode Switcher */}
            <div className="mt-2.5">
              <BrassSegmentedControl
                fullWidth
                ariaLabel={t('app.title')}
                value={menuTab}
                onChange={(next) => {
                  clearMpError();
                  setMenuTab(next);
                }}
                options={[
                  { value: 'offline' as const, label: t('menu.modeOffline') },
                  {
                    value: 'online' as const,
                    label: (
                      <span className="inline-flex items-center justify-center gap-1.5">
                        <Globe className="h-3.5 w-3.5" />
                        <span>{t('menu.modeOnline')}</span>
                      </span>
                    ),
                  },
                ]}
                buttonClassName="py-1"
              />
            </div>

            {menuTab === 'offline' ? (
              <>
                {/* Continue Saved Match */}
                {hasSavedMatch && (
                  <div className="mt-2.5 flex items-stretch gap-1.5">
                    <button
                      type="button"
                      onClick={() => void continueSavedGame()}
                      className="artisan-btn-vellum flex flex-1 cursor-pointer items-center justify-between gap-3 rounded-sm border-2 border-gold px-3 py-1.5 text-left"
                    >
                      <div className="min-w-0">
                        <div className="font-headline text-title-md font-bold text-ink">
                          {t('menu.continueGame')}
                        </div>
                        <div className="font-body text-[0.667rem] text-ink-soft">
                          {t('menu.savedGameFound')}
                        </div>
                      </div>
                      <span className="flex h-7.5 w-7.5 shrink-0 items-center justify-center rounded-sm border border-gold bg-forest text-gold-bright">
                        <Play className="h-3.5 w-3.5 fill-current" />
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={t('menu.deleteSavedGame')}
                      title={t('menu.deleteSavedGame')}
                      onClick={() => void clearSavedGame()}
                      className="artisan-btn-vellum cursor-pointer rounded-sm px-2.5 text-ink-soft hover:border-crimson/70 hover:text-crimson"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}

                {/* New Game Settings */}
                <div className="mt-2.5 space-y-2">
                  <div className="flex items-center gap-1.5 font-headline text-[0.75rem] font-bold tracking-[0.08em] text-crimson uppercase">
                    <Sparkles className="h-3.5 w-3.5 text-gold" />
                    <span>{t('menu.newGame')}</span>
                  </div>

                  <div className={isPhoneLandscape ? 'grid grid-cols-2 gap-x-3 gap-y-2' : 'space-y-2'}>
                  {/* Edition: Base Game vs Seafarers (5–6 activates automatically from player count) */}
                  <div className={isPhoneLandscape && edition === 'seafarers' ? 'order-1' : ''}>
                    <div className="mb-1 flex items-center gap-1.5 font-body text-label-sm font-bold text-ink-soft">
                      <Sparkles className="h-3.5 w-3.5 text-ink-soft" />
                      <span>{t('menu.gameMode')}</span>
                    </div>
                    <BrassSegmentedControl
                      fullWidth
                      ariaLabel={t('menu.gameMode')}
                      value={edition}
                      onChange={handleEditionChange}
                      options={[
                        { value: 'base' as const, label: t('menu.editionBase') },
                        { value: 'seafarers' as const, label: t('menu.editionSeafarers') },
                      ]}
                      buttonClassName="py-1 text-[0.667rem]"
                    />
                  </div>

                  {/* Seafarers Scenario Picker */}
                  {edition === 'seafarers' && (() => {
                    const scenarioId = menuPreviewSeafarers.scenarioId;
                    const meta = SEAFARERS_SCENARIO_META[scenarioId];
                    const scenarioNameKey = (
                      scenarioId === 'four_islands' && playerCount >= 5
                        ? 'seafarers.scenario.six_islands.name'
                        : `seafarers.scenario.${scenarioId}.name`
                    ) as I18nKey;
                    const scenarioDescKey = (
                      scenarioId === 'four_islands' && playerCount >= 5
                        ? 'seafarers.scenario.six_islands.desc'
                        : `seafarers.scenario.${scenarioId}.desc`
                    ) as I18nKey;
                    return (
                      <div
                        className={`space-y-1.5 rounded-sm border border-gold/60 bg-vellum-deep/70 p-2 ${
                          isPhoneLandscape ? 'order-3 col-span-2' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="sf-scenario-select"
                            className="font-body text-label-sm font-bold text-ink-soft"
                          >
                            {t('seafarers.scenarioLabel')}
                          </label>
                          <span className="rounded-sm border border-gold bg-forest px-1.5 py-0.5 font-mono text-[0.556rem] font-bold text-gold-bright tabular-nums">
                            {t('seafarers.vpGoal', { vp: meta.vpToWin })}
                          </span>
                        </div>
                        <ArtisanSelect<SeafarersScenarioId>
                          id="sf-scenario-select"
                          ariaLabel={t('seafarers.scenarioLabel')}
                          value={scenarioId}
                          onChange={(nextId) =>
                            setMenuPreviewSeafarers({ scenarioId: nextId })
                          }
                          options={SEAFARERS_SCENARIO_ORDER.map((id) => ({
                            value: id,
                            label: t(
                              (id === 'four_islands' && playerCount >= 5
                                ? 'seafarers.scenario.six_islands.name'
                                : `seafarers.scenario.${id}.name`) as I18nKey,
                            ),
                            badge: `${SEAFARERS_SCENARIO_META[id].vpToWin} ${locale === 'ua' ? 'ПО' : 'VP'}`,
                          }))}
                        />
                        <p className="font-body text-[0.611rem] leading-snug text-ink-soft">
                          {t(scenarioDescKey)}
                        </p>
                        <span className="sr-only">{t(scenarioNameKey)}</span>

                        {scenarioId === 'new_world' && (
                          <ArtisanCheckbox
                            checked={menuPreviewSeafarers.newWorldGoldRivers ?? true}
                            onChange={(checked) =>
                              setMenuPreviewSeafarers({ newWorldGoldRivers: checked })
                            }
                            label={t('seafarers.goldRiversToggle')}
                          />
                        )}
                      </div>
                    );
                  })()}

                  {/* Player Count (3–4 standard / 5–6 auto-activates extension) */}
                  <div className={isPhoneLandscape && edition === 'seafarers' ? 'order-4' : ''}>
                    <div className="mb-1 flex items-center justify-between gap-2 font-body text-label-sm font-bold text-ink-soft">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-ink-soft" />
                        <span>{t('menu.playerCount')}</span>
                      </span>
                      {isExpanded56 && (
                        <span className="rounded-sm border border-gold bg-forest px-1.5 py-0.5 font-mono text-[0.556rem] font-bold text-gold-bright">
                          {t(edition === 'seafarers' ? 'menu.seafarers56Active' : 'menu.extension56Active')}
                        </span>
                      )}
                    </div>
                    <BrassSegmentedControl
                      fullWidth
                      ariaLabel={t('menu.playerCount')}
                      value={playerCount}
                      onChange={handlePlayerCountChange}
                      options={playerCountOptions.map((count) => ({
                        value: count,
                        label: t('menu.playerCountOption', { count }),
                      }))}
                      buttonClassName="py-1"
                    />
                  </div>

                  {/* Bot Difficulty */}
                  <div className={isPhoneLandscape && edition === 'seafarers' ? 'order-5' : ''}>
                    <div className="mb-1 flex items-center gap-1.5 font-body text-label-sm font-bold text-ink-soft">
                      <Gauge className="h-3.5 w-3.5 text-ink-soft" />
                      <span>{t('menu.botDifficulty')}</span>
                    </div>
                    <BrassSegmentedControl
                      fullWidth
                      ariaLabel={t('menu.botDifficulty')}
                      value={difficulty}
                      onChange={setDifficulty}
                      options={(['easy', 'medium', 'hard'] as const).map((lvl) => ({
                        value: lvl,
                        label: t(`difficulty.${lvl}`),
                      }))}
                      buttonClassName="py-1"
                    />
                  </div>

                  {/* Map Preset */}
                  <div className={isPhoneLandscape && edition === 'seafarers' ? 'order-2' : ''}>
                    <div className="mb-1 flex items-center gap-1.5 font-body text-label-sm font-bold text-ink-soft">
                      <MapIcon className="h-3.5 w-3.5 text-ink-soft" />
                      <span>{t('menu.mapPreset')}</span>
                    </div>
                    <BrassSegmentedControl
                      fullWidth
                      ariaLabel={t('menu.mapPreset')}
                      value={mapPreset}
                      onChange={handleMapPresetChange}
                      options={(['classic', 'random_balanced'] as const).map((preset) => ({
                        value: preset,
                        label: t(preset === 'classic' ? 'map.classic' : 'map.randomBalanced'),
                      }))}
                      buttonClassName={
                        isPhoneLandscape
                          ? 'py-1 px-1 text-[0.61rem] whitespace-nowrap'
                          : 'py-1'
                      }
                    />
                  </div>

                  {/* Player House Color — 4 Shields (Base) or 6 Shields (5–6 Extension) */}
                  <div className={isPhoneLandscape ? 'order-6 col-span-2' : ''}>
                    <div className="mb-1 font-body text-label-sm font-bold text-ink-soft">
                      {t('menu.playerColor')}
                    </div>
                    <div className={`grid gap-1.5 ${isExpanded56 ? 'grid-cols-6' : 'grid-cols-4'}`}>
                      {availableColors.map((c) => {
                        const style = PLAYER_COLOR_STYLES[c];
                        const selected = playerColor === c;
                        const label = t(style.labelKey);
                        return (
                          <button
                            key={c}
                            type="button"
                            aria-label={label}
                            aria-pressed={selected}
                            title={label}
                            onClick={() => setPlayerColor(c)}
                        className={`relative flex cursor-pointer flex-col items-center justify-center rounded-sm border-2 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson ${
                          isPhoneLandscape ? 'py-2' : 'py-1.5'
                        } ${
                              selected
                                ? 'bg-forest-tapestry bevel-gold border-gold-bright'
                                : 'border-gold/50 bg-vellum-deep/75 hover:border-gold hover:bg-vellum'
                            }`}
                          >
                            <HeraldicShield color={c} className="h-6 w-5" />
                            {selected && (
                              <span className="absolute right-1 top-1 flex h-3.5 w-3.5 items-center justify-center rounded-[2px] bg-gold text-gold-ink">
                                <Check className="h-2.5 w-2.5 stroke-[3]" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  </div>

                  {/* Start Match Primary Crimson CTA */}
                  <button
                    type="button"
                    onClick={handleStart}
                    className="artisan-btn-crimson mt-1 flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm px-5 py-2.5 font-headline text-[1.05rem] font-bold tracking-wide"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>{t('menu.startGame')}</span>
                  </button>
                </div>
              </>
            ) : (
              /* Online Multiplayer Tab */
              <div className="mt-3 space-y-3">
                {savedMpSession && (
                  <div className="flex items-stretch gap-1.5">
                    <button
                      type="button"
                      disabled={isConnecting}
                      onClick={() => rejoinSavedOnlineRoom()}
                      className="artisan-btn-vellum flex flex-1 cursor-pointer items-center justify-between gap-2 rounded-sm border-2 border-gold px-3 py-2 text-left disabled:opacity-50"
                    >
                      <div className="min-w-0">
                        <div className="font-headline text-title-md font-bold text-ink">
                          {t('menu.rejoinRoom', { code: savedMpSession.roomCode })}
                        </div>
                        <div className="font-body text-[0.667rem] text-ink-soft">
                          {t('menu.rejoinHint')}
                        </div>
                      </div>
                      <span className="flex h-7.5 w-7.5 shrink-0 items-center justify-center rounded-sm border border-gold bg-forest text-gold-bright">
                        <Play className="h-3.5 w-3.5 fill-current" />
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={t('action.close')}
                      onClick={() => clearSavedOnlineSession()}
                      className="artisan-btn-vellum cursor-pointer rounded-sm px-2 text-ink-soft hover:text-crimson"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}

                {/* Nickname */}
                <div>
                  <label
                    htmlFor="mp-nickname-input"
                    className="mb-1 flex items-center gap-1.5 font-body text-label-sm font-bold text-ink-soft"
                  >
                    <User className="h-3.5 w-3.5" />
                    <span>{t('menu.nickname')}</span>
                  </label>
                  <input
                    id="mp-nickname-input"
                    type="text"
                    maxLength={20}
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder={t('menu.nicknamePlaceholder')}
                    className="w-full rounded-sm border-2 border-gold/70 bg-vellum px-3 py-2 font-body text-body-md font-bold text-ink placeholder:font-normal placeholder:text-ink-soft/60 focus:border-crimson focus:outline-none"
                  />
                </div>

                {/* Create Room Primary CTA */}
                <button
                  type="button"
                  disabled={isConnecting}
                  onClick={() => void createOnlineRoom(nickname)}
                  className="artisan-btn-crimson flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm px-5 py-2.5 font-headline text-[1.05rem] font-bold tracking-wide disabled:cursor-not-allowed disabled:opacity-55"
                >
                  <Plus className="h-4 w-4 stroke-[2.5]" />
                  <span>{isConnecting ? t('mp.connecting') : t('menu.createRoom')}</span>
                </button>

                <GoldDivider />

                {/* Join Room by 6-char Code */}
                <div>
                  <label
                    htmlFor="mp-room-code-input"
                    className="mb-1 flex items-center gap-1.5 font-body text-label-sm font-bold text-ink-soft"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>{t('lobby.roomCode')}</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="mp-room-code-input"
                      type="text"
                      maxLength={6}
                      value={joinCode}
                      onChange={(e) => {
                        clearMpError();
                        setJoinCode(e.target.value.toUpperCase());
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && canJoinCode) {
                          joinOnlineRoom(normalizedJoin, nickname);
                        }
                      }}
                      placeholder={t('menu.roomCodePlaceholder')}
                      className="min-w-0 flex-1 rounded-sm border-2 border-gold/70 bg-vellum px-3 py-2 font-mono text-title-md font-bold tracking-[0.16em] text-ink uppercase placeholder:font-body placeholder:text-label-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-ink-soft/60 focus:border-forest focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!canJoinCode}
                      onClick={() => joinOnlineRoom(normalizedJoin, nickname)}
                      className="artisan-btn-forest shrink-0 cursor-pointer rounded-sm px-3.5 py-2 font-headline text-title-md font-bold disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {t('menu.joinRoom')}
                    </button>
                  </div>
                </div>

                {mpStatus === 'reconnecting' && (
                  <div
                    role="status"
                    className="flex items-center justify-between gap-2 rounded-sm border border-gold bg-gold/20 px-3 py-1.5 font-body text-label-sm font-bold text-ink"
                  >
                    <span>{t('mp.reconnecting')}</span>
                    <button
                      type="button"
                      onClick={() => useGameStore.getState().leaveOnlineRoom()}
                      className="artisan-btn-vellum cursor-pointer rounded-sm px-2 py-0.5 font-body text-[0.611rem] font-bold text-crimson"
                    >
                      {t('action.cancel')}
                    </button>
                  </div>
                )}

                {translatedMpError && (
                  <div
                    role="alert"
                    className="rounded-sm border border-crimson/70 bg-crimson/12 px-3 py-2 font-body text-label-sm font-bold text-crimson"
                  >
                    {translatedMpError}
                  </div>
                )}
              </div>
            )}

            {/* Footer Controls: Settings + Rules + (Tauri-only) Exit Game */}
            <div className="mt-3 flex flex-nowrap items-center gap-1.5 border-t border-gold/40 pt-2.5">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="artisan-btn-vellum inline-flex min-w-0 flex-auto cursor-pointer items-center justify-center gap-1 rounded-sm px-2 py-1.5 font-headline text-[0.76rem] font-bold whitespace-nowrap text-ink"
              >
                <Settings className="h-3.5 w-3.5 shrink-0 text-ink-soft" />
                <span>{t('controls.settings')}</span>
              </button>

              {onOpenRules && (
                <button
                  type="button"
                  onClick={onOpenRules}
                  className="artisan-btn-vellum inline-flex min-w-0 flex-auto cursor-pointer items-center justify-center gap-1 rounded-sm px-2 py-1.5 font-headline text-[0.76rem] font-bold whitespace-nowrap text-ink"
                >
                  <BookOpen className="h-3.5 w-3.5 shrink-0 text-crimson" />
                  <span>{t('menu.rulesShort')}</span>
                </button>
              )}

              {isTauri && (
                <button
                  type="button"
                  onClick={() => void exitApp()}
                  className="artisan-btn-vellum inline-flex min-w-0 flex-auto cursor-pointer items-center justify-center gap-1 rounded-sm px-2 py-1.5 font-headline text-[0.76rem] font-bold whitespace-nowrap text-crimson hover:border-crimson/70"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" />
                  <span>{t('menu.exitGame')}</span>
                </button>
              )}
            </div>
          </>
        )}
      </ArtisanPanel>

      {showMobileFullscreenBtn && onToggleFullscreen && (
        isFullscreen ? (
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={t('controls.fullscreenMobileExit')}
            title={t('controls.fullscreenMobileExit')}
            className="artisan-btn-forest pointer-events-auto flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-md border-2 border-gold shadow-lg"
          >
            <Minimize2 className="h-5 w-5" />
          </button>
        ) : (
          <div className="bg-forest-tapestry bevel-gold active-turn-ring pointer-events-auto shrink-0 rounded-md border-2 border-gold p-gutter-xs">
            <button
              type="button"
              onClick={onToggleFullscreen}
              className="artisan-btn-crimson flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-sm px-3 py-3 text-center"
            >
              <Maximize2 className="h-6 w-6 shrink-0" />
              <span className="max-w-[5.2rem] font-headline text-[0.78rem] font-bold leading-tight">
                {t('controls.fullscreenMobileEnter')}
              </span>
            </button>
          </div>
        )
      )}
    </div>
  );
}
