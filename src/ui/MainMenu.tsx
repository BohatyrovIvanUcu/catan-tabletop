import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Gauge,
  LogOut,
  Map as MapIcon,
  Play,
  Settings,
  Sparkles,
  Users,
} from 'lucide-react';
import type {
  Difficulty,
  GameConfig,
  MapPreset,
  PlayerColor,
  PlayerConfig,
  PlayerState,
} from '../engine/types.ts';
import { translate, type I18nKey, type Locale } from '../i18n/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { exitApp } from './fullscreen.ts';
import {
  ArtisanPanel,
  BrassSegmentedControl,
  GoldDivider,
  HeraldicShield,
  PLAYER_COLOR_STYLES,
  type PlayerColorStyle,
} from './ArtisanPrimitives.tsx';
import { SettingsPanel } from './SettingsPanel.tsx';

export { PLAYER_COLOR_STYLES, type PlayerColorStyle };

export const PLAYER_COLOR_ORDER: readonly PlayerColor[] = [
  'red',
  'blue',
  'orange',
  'white',
] as const;

export function getPlayerDisplayName(
  player: Pick<PlayerState, 'id' | 'name' | 'isHuman'>,
  locale: Locale,
): string {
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
  playerCount: 3 | 4;
  difficulty: Difficulty;
  mapPreset: MapPreset;
  playerColor: PlayerColor;
  locale: Locale;
}): GameConfig {
  const { playerCount, difficulty, mapPreset, playerColor, locale } = options;
  const botColors = PLAYER_COLOR_ORDER.filter((c) => c !== playerColor);

  const players: PlayerConfig[] = [
    {
      name: translate(locale, 'hud.you'),
      color: playerColor,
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
    seed: createMatchSeed(),
    rollForTurnOrder: true,
  };
}

interface MainMenuProps {
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

export function MainMenu({
  isFullscreen = false,
  onToggleFullscreen,
}: MainMenuProps = {}): React.JSX.Element {
  const locale = useGameStore((s) => s.locale);
  const hasSavedMatch = useGameStore((s) => s.hasSavedMatch);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const continueSavedGame = useGameStore((s) => s.continueSavedGame);

  const [playerCount, setPlayerCount] = useState<3 | 4>(4);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [mapPreset, setMapPreset] = useState<MapPreset>('classic');
  const [playerColor, setPlayerColor] = useState<PlayerColor>('red');
  const [settingsOpen, setSettingsOpen] = useState(false);

  const t = (key: I18nKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);

  const handleStart = () => {
    startNewGame(
      buildGameConfig({
        playerCount,
        difficulty,
        mapPreset,
        playerColor,
        locale,
      }),
    );
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center p-4 md:justify-start md:pl-12 lg:pl-16">
      <ArtisanPanel
        as="section"
        aria-label={settingsOpen ? t('controls.settings') : t('app.title')}
        outerClassName="pointer-events-auto animate-soft-in w-full max-w-[23.5rem]"
        innerClassName="artisan-scroll max-h-[calc(100vh-2.6rem)] overflow-y-auto p-5 sm:p-6"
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
              <h1 className="font-headline text-[2.15rem] font-bold leading-none tracking-[0.12em] text-ink uppercase">
                {t('app.title')}
              </h1>
              <p className="mt-1 font-headline text-[0.833rem] font-semibold italic text-ink-soft">
                {t('app.subtitle')}
              </p>
              <GoldDivider className="mt-3" />
            </div>

            {/* Continue Saved Match */}
            {hasSavedMatch && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => void continueSavedGame()}
                  className="artisan-btn-vellum flex w-full cursor-pointer items-center justify-between gap-3 rounded-sm border-2 border-gold px-3.5 py-2.5 text-left"
                >
                  <div className="min-w-0">
                    <div className="font-headline text-title-md font-bold text-ink">
                      {t('menu.continueGame')}
                    </div>
                    <div className="font-body text-[0.667rem] text-ink-soft">
                      {t('menu.savedGameFound')}
                    </div>
                  </div>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border border-gold bg-forest text-gold-bright">
                    <Play className="h-4 w-4 fill-current" />
                  </span>
                </button>
              </div>
            )}

            {/* New Game Settings */}
            <div className="mt-4 space-y-3.5">
              <div className="flex items-center gap-1.5 font-headline text-[0.75rem] font-bold tracking-[0.08em] text-crimson uppercase">
                <Sparkles className="h-3.5 w-3.5 text-gold" />
                <span>{t('menu.newGame')}</span>
              </div>

              {/* Player Count */}
              <div>
                <div className="mb-1.5 flex items-center gap-1.5 font-body text-label-sm font-bold text-ink-soft">
                  <Users className="h-3.5 w-3.5 text-ink-soft" />
                  <span>{t('menu.playerCount')}</span>
                </div>
                <BrassSegmentedControl
                  fullWidth
                  ariaLabel={t('menu.playerCount')}
                  value={playerCount}
                  onChange={setPlayerCount}
                  options={([3, 4] as const).map((count) => ({
                    value: count,
                    label: t('menu.playerCountOption', { count }),
                  }))}
                  buttonClassName="py-1.5"
                />
              </div>

              {/* Bot Difficulty */}
              <div>
                <div className="mb-1.5 flex items-center gap-1.5 font-body text-label-sm font-bold text-ink-soft">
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
                  buttonClassName="py-1.5"
                />
              </div>

              {/* Map Preset */}
              <div>
                <div className="mb-1.5 flex items-center gap-1.5 font-body text-label-sm font-bold text-ink-soft">
                  <MapIcon className="h-3.5 w-3.5 text-ink-soft" />
                  <span>{t('menu.mapPreset')}</span>
                </div>
                <BrassSegmentedControl
                  fullWidth
                  ariaLabel={t('menu.mapPreset')}
                  value={mapPreset}
                  onChange={setMapPreset}
                  options={(['classic', 'random_balanced'] as const).map((preset) => ({
                    value: preset,
                    label: t(preset === 'classic' ? 'map.classic' : 'map.randomBalanced'),
                  }))}
                  buttonClassName="py-1.5"
                />
              </div>

              {/* Player House Color — 4 Heraldic Shields */}
              <div>
                <div className="mb-1.5 font-body text-label-sm font-bold text-ink-soft">
                  {t('menu.playerColor')}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {PLAYER_COLOR_ORDER.map((c) => {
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
                        className={`relative flex cursor-pointer flex-col items-center justify-center rounded-sm border-2 py-2 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-crimson ${
                          selected
                            ? 'bg-forest-tapestry bevel-gold border-gold-bright'
                            : 'border-gold/50 bg-vellum-deep/75 hover:border-gold hover:bg-vellum'
                        }`}
                      >
                        <HeraldicShield color={c} className="h-7 w-6" />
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

              {/* Start Match Primary Crimson CTA */}
              <button
                type="button"
                onClick={handleStart}
                className="artisan-btn-crimson mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm px-5 py-3 font-headline text-[1.05rem] font-bold tracking-wide"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>{t('menu.startGame')}</span>
              </button>

              {/* Footer Controls: Settings + Exit Game */}
              <div className="flex items-center justify-between gap-2 border-t border-gold/40 pt-3">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="artisan-btn-vellum inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-3 py-1.5 font-headline text-title-md font-bold text-ink"
                >
                  <Settings className="h-3.5 w-3.5 text-ink-soft" />
                  <span>{t('controls.settings')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void exitApp()}
                  className="artisan-btn-vellum inline-flex cursor-pointer items-center gap-1.5 rounded-sm px-3 py-1.5 font-headline text-title-md font-bold text-crimson hover:border-crimson/70"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{t('menu.exitGame')}</span>
                </button>
              </div>
            </div>
          </>
        )}
      </ArtisanPanel>
    </div>
  );
}
