import React, { useState } from 'react';
import { Check, Play, Sparkles, Users, Map as MapIcon, Gauge } from 'lucide-react';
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
    hex: '#C8433A',
    border: '#9A2F27',
    softBg: 'rgba(200, 67, 58, 0.13)',
    labelKey: 'color.red',
  },
  blue: {
    hex: '#2E6DA8',
    border: '#1F5180',
    softBg: 'rgba(46, 109, 168, 0.13)',
    labelKey: 'color.blue',
  },
  orange: {
    hex: '#E0862B',
    border: '#B26318',
    softBg: 'rgba(224, 134, 43, 0.15)',
    labelKey: 'color.orange',
  },
  white: {
    hex: '#EAE2D3',
    border: '#9D8F7B',
    softBg: 'rgba(234, 226, 211, 0.45)',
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
  };
}

export function MainMenu(): React.JSX.Element {
  const locale = useGameStore((s) => s.locale);
  const hasSavedMatch = useGameStore((s) => s.hasSavedMatch);
  const setLocale = useGameStore((s) => s.setLocale);
  const startNewGame = useGameStore((s) => s.startNewGame);
  const continueSavedGame = useGameStore((s) => s.continueSavedGame);

  const [playerCount, setPlayerCount] = useState<3 | 4>(4);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [mapPreset, setMapPreset] = useState<MapPreset>('classic');
  const [playerColor, setPlayerColor] = useState<PlayerColor>('red');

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
        aria-label={t('app.title')}
        className="paper-modal pointer-events-auto animate-soft-in w-full max-w-[410px] rounded-3xl p-6 sm:p-7"
      >
        {/* Header + Language switcher */}
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="sr-only">{t('app.title')}</h1>
            <svg
              viewBox="0 0 210 56"
              className="h-11 w-auto select-none sm:h-12"
              role="img"
              aria-label="CATAN"
            >
              <defs>
                <linearGradient id="catan-logo-gold" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F8DC78" />
                  <stop offset="48%" stopColor="#E1A32F" />
                  <stop offset="100%" stopColor="#B86B14" />
                </linearGradient>
                <linearGradient id="catan-logo-crimson" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#C8433A" />
                  <stop offset="100%" stopColor="#8E241D" />
                </linearGradient>
                <filter id="catan-logo-shadow" x="-8%" y="-10%" width="116%" height="130%">
                  <feDropShadow dx="0" dy="1.8" stdDeviation="1.1" floodColor="#3A1D14" floodOpacity="0.26" />
                </filter>
              </defs>
              {/* Warm sunlit crest banner behind lettering */}
              <rect
                x="2"
                y="4"
                width="206"
                height="44"
                rx="11"
                fill="url(#catan-logo-crimson)"
                stroke="#D4962A"
                strokeWidth="2"
              />
              <rect
                x="6"
                y="8"
                width="198"
                height="36"
                rx="7.5"
                fill="none"
                stroke="#F7D977"
                strokeOpacity="0.48"
                strokeWidth="1"
              />
              {/* Subtle sunburst arc glow behind center */}
              <path
                d="M 54 43 A 54 28 0 0 1 156 43 Z"
                fill="#F7D874"
                fillOpacity="0.16"
              />
              {/* Classic engraved CATAN serif wordmark */}
              <text
                x="105"
                y="36"
                textAnchor="middle"
                fill="url(#catan-logo-gold)"
                stroke="#5A1811"
                strokeWidth="1.2"
                paintOrder="stroke fill"
                filter="url(#catan-logo-shadow)"
                style={{
                  fontFamily:
                    '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, "Times New Roman", serif',
                  fontSize: '31px',
                  fontWeight: 900,
                  letterSpacing: '0.16em',
                }}
              >
                CATAN
              </text>
              {/* Small gold compass diamond underneath */}
              <polygon points="105,46 110,50 105,54 100,50" fill="#D4962A" stroke="#7A241C" strokeWidth="1" />
            </svg>
          </div>

          <div
            role="group"
            aria-label={t('menu.language')}
            className="inline-flex shrink-0 rounded-full border border-[#D8CBB8] bg-[#F3EAD8]/90 p-0.5 text-xs font-semibold"
          >
            {(['ua', 'en'] as const).map((lang) => {
              const active = locale === lang;
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLocale(lang)}
                  className={`cursor-pointer rounded-full px-2.5 py-1 uppercase transition-colors ${
                    active
                      ? 'bg-[#2C241E] text-[#FCF8F0] shadow-xs'
                      : 'text-[#6E6155] hover:text-[#2C241E]'
                  }`}
                >
                  {lang}
                </button>
              );
            })}
          </div>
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
        </div>
      </section>
    </div>
  );
}
