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
import { SettingsPanel } from './SettingsPanel.tsx';

export interface PlayerColorStyle {
  hex: string;
  border: string;
  softBg: string;
  labelKey: I18nKey;
}

export const PLAYER_COLOR_ORDER: readonly PlayerColor[] = [
  'red',
  'blue',
  'orange',
  'white',
] as const;

export const PLAYER_COLOR_STYLES: Record<PlayerColor, PlayerColorStyle> = {
  red: {
    hex: '#DF262B',
    border: '#9E181C',
    softBg: 'rgba(223, 38, 43, 0.14)',
    labelKey: 'color.red',
  },
  blue: {
    hex: '#1668EB',
    border: '#0E48A8',
    softBg: 'rgba(22, 104, 235, 0.14)',
    labelKey: 'color.blue',
  },
  orange: {
    hex: '#F57A08',
    border: '#B85400',
    softBg: 'rgba(245, 122, 8, 0.16)',
    labelKey: 'color.orange',
  },
  white: {
    hex: '#F7F4EE',
    border: '#7A6E61',
    softBg: 'rgba(247, 244, 238, 0.52)',
    labelKey: 'color.white',
  },
};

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
      <section
        aria-label={settingsOpen ? t('controls.settings') : t('app.title')}
        className="paper-modal paper-scroll pointer-events-auto animate-soft-in max-h-[calc(100vh-2rem)] w-full max-w-[22.75rem] overflow-y-auto rounded-3xl p-6 sm:p-7"
      >
        {settingsOpen ? (
          <div className="animate-soft-in">
            <div className="flex items-center gap-2 border-b border-[#D8CBB8]/65 pb-3.5">
              <button
                type="button"
                onClick={() => setSettingsOpen(false)}
                aria-label={t('controls.back')}
                className="cursor-pointer rounded-xl p-1.5 text-[#6E6155] transition-colors hover:bg-[#EFE5D2] hover:text-[#2C241E]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <h2 className="text-lg font-bold text-[#2C241E]">
                {t('controls.settings')}
              </h2>
            </div>

            <div className="mt-4">
              <SettingsPanel
                isFullscreen={isFullscreen}
                onToggleFullscreen={onToggleFullscreen}
              />
            </div>
          </div>
        ) : (
          <>
        {/* Hero CATAN Crest Plaque */}
        <div className="flex justify-center">
          <h1 className="sr-only">{t('app.title')}</h1>
          <svg
            viewBox="0 0 280 76"
            className="h-16 w-full max-w-[17.75rem] select-none sm:h-[4.22rem]"
            role="img"
            aria-label="CATAN"
          >
            <defs>
              <linearGradient id="catan-logo-gold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FCE48A" />
                <stop offset="48%" stopColor="#E6A932" />
                <stop offset="100%" stopColor="#B86B14" />
              </linearGradient>
              <linearGradient id="catan-logo-crimson" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#CF4137" />
                <stop offset="55%" stopColor="#A92C23" />
                <stop offset="100%" stopColor="#7E1E17" />
              </linearGradient>
              <filter id="catan-logo-shadow" x="-8%" y="-10%" width="116%" height="130%">
                <feDropShadow dx="0" dy="2.2" stdDeviation="1.3" floodColor="#3A1D14" floodOpacity="0.32" />
              </filter>
            </defs>
            {/* Warm sunlit crest banner behind lettering */}
            <rect
              x="3"
              y="4"
              width="274"
              height="60"
              rx="14"
              fill="url(#catan-logo-crimson)"
              stroke="#D89A2C"
              strokeWidth="2.6"
            />
            <rect
              x="9"
              y="10"
              width="262"
              height="48"
              rx="9.5"
              fill="none"
              stroke="#F9DE82"
              strokeOpacity="0.52"
              strokeWidth="1.2"
            />
            {/* Corner gold rivets */}
            <circle cx="17" cy="18" r="2.2" fill="#F2C95D" opacity="0.72" />
            <circle cx="263" cy="18" r="2.2" fill="#F2C95D" opacity="0.72" />
            <circle cx="17" cy="50" r="2.2" fill="#F2C95D" opacity="0.72" />
            <circle cx="263" cy="50" r="2.2" fill="#F2C95D" opacity="0.72" />
            {/* Subtle sunburst arc glow behind center */}
            <path
              d="M 68 58 A 72 38 0 0 1 212 58 Z"
              fill="#F8DC7A"
              fillOpacity="0.18"
            />
            {/* Classic engraved CATAN serif wordmark */}
            <text
              x="140"
              y="47.5"
              textAnchor="middle"
              fill="url(#catan-logo-gold)"
              stroke="#5A1811"
              strokeWidth="1.6"
              paintOrder="stroke fill"
              filter="url(#catan-logo-shadow)"
              style={{
                fontFamily:
                  '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, "Times New Roman", serif',
                fontSize: '42px',
                fontWeight: 900,
                letterSpacing: '0.17em',
              }}
            >
              CATAN
            </text>
            {/* Small gold compass diamond underneath */}
            <polygon points="140,61 147,67 140,73 133,67" fill="#E0A12E" stroke="#6E1F18" strokeWidth="1.2" />
          </svg>
        </div>

        {/* Continue Saved Match */}
        {hasSavedMatch && (
          <div className="mt-5">
            <button
              type="button"
              onClick={() => void continueSavedGame()}
              className="paper-btn-forest flex w-full cursor-pointer items-center justify-between rounded-2xl px-4 py-3 text-left"
            >
              <div>
                <div className="text-sm font-semibold">{t('menu.continueGame')}</div>
                <div className="text-xs text-[#EAF5EE]/85">{t('menu.savedGameFound')}</div>
              </div>
              <Play className="h-5 w-5 shrink-0 fill-current" />
            </button>
          </div>
        )}

        {/* New Game Settings */}
        <div className="mt-5 space-y-4 border-t border-[#D8CBB8]/65 pt-5">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#6E6155] uppercase">
            <Sparkles className="h-3.5 w-3.5 text-[#C8922E]" />
            <span>{t('menu.newGame')}</span>
          </div>

          {/* Player Count */}
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#5A4E44]">
              <Users className="h-3.5 w-3.5 text-[#6E6155]" />
              <span>{t('menu.playerCount')}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {([3, 4] as const).map((count) => {
                const selected = playerCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    onClick={() => setPlayerCount(count)}
                    className={`cursor-pointer rounded-xl border px-3 py-2 text-sm font-semibold transition-all ${
                      selected
                        ? 'border-[#2C241E] bg-[#2C241E] text-[#FCF8F0] shadow-sm'
                        : 'border-[#D8CBB8] bg-[#F7F0E3]/80 text-[#2C241E] hover:bg-[#EFE5D2]'
                    }`}
                  >
                    {t('menu.playerCountOption', { count })}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bot Difficulty */}
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#5A4E44]">
              <Gauge className="h-3.5 w-3.5 text-[#6E6155]" />
              <span>{t('menu.botDifficulty')}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['easy', 'medium', 'hard'] as const).map((lvl) => {
                const selected = difficulty === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDifficulty(lvl)}
                    className={`cursor-pointer rounded-xl border px-2.5 py-2 text-xs font-semibold transition-all ${
                      selected
                        ? 'border-[#2C241E] bg-[#2C241E] text-[#FCF8F0] shadow-sm'
                        : 'border-[#D8CBB8] bg-[#F7F0E3]/80 text-[#2C241E] hover:bg-[#EFE5D2]'
                    }`}
                  >
                    {t(`difficulty.${lvl}`)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Map Preset */}
          <div>
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#5A4E44]">
              <MapIcon className="h-3.5 w-3.5 text-[#6E6155]" />
              <span>{t('menu.mapPreset')}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['classic', 'random_balanced'] as const).map((preset) => {
                const selected = mapPreset === preset;
                const key = preset === 'classic' ? 'map.classic' : 'map.randomBalanced';
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setMapPreset(preset)}
                    className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                      selected
                        ? 'border-[#2C241E] bg-[#2C241E] text-[#FCF8F0] shadow-sm'
                        : 'border-[#D8CBB8] bg-[#F7F0E3]/80 text-[#2C241E] hover:bg-[#EFE5D2]'
                    }`}
                  >
                    {t(key)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Player Color */}
          <div>
            <div className="mb-2 text-xs font-semibold text-[#5A4E44]">
              {t('menu.playerColor')}
            </div>
            <div className="flex items-center gap-3">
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
                    style={{
                      backgroundColor: style.hex,
                      borderColor: style.border,
                    }}
                    className={`relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-2 transition-transform ${
                      selected
                        ? 'scale-110 ring-2 ring-[#2C241E] ring-offset-2 ring-offset-[#FCF8F0]'
                        : 'hover:scale-105'
                    }`}
                  >
                    {selected && (
                      <Check
                        className={`h-4 w-4 stroke-[3] ${
                          c === 'white' ? 'text-[#2C241E]' : 'text-white'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Start Match */}
          <button
            type="button"
            onClick={handleStart}
            className="paper-btn-primary mt-2 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-bold tracking-wide"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>{t('menu.startGame')}</span>
          </button>

          {/* Footer Controls: Settings + Exit Game */}
          <div className="flex items-center justify-between gap-2 border-t border-[#D8CBB8]/65 pt-3.5">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="paper-btn-secondary inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-[#2C241E]"
            >
              <Settings className="h-3.5 w-3.5 text-[#6E6155]" />
              <span>{t('controls.settings')}</span>
            </button>

            <button
              type="button"
              onClick={() => void exitApp()}
              className="paper-btn-secondary inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-[#6E4738] hover:border-[#C8433A]/50 hover:text-[#B92B27]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t('menu.exitGame')}</span>
            </button>
          </div>
        </div>
          </>
        )}
      </section>
    </div>
  );
}
