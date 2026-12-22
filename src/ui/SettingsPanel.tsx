import React from 'react';
import {
  Camera,
  Gauge,
  Maximize2,
  Minimize2,
  Scaling,
} from 'lucide-react';
import { translate, type I18nKey } from '../i18n/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { AudioSettingsPanel } from './AudioSettingsPanel.tsx';

interface SettingsPanelProps {
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

export function SettingsPanel({
  isFullscreen = false,
  onToggleFullscreen,
}: SettingsPanelProps): React.JSX.Element {
  const locale = useGameStore((s) => s.locale);
  const cameraPreset = useGameStore((s) => s.cameraPreset);
  const botSpeed = useGameStore((s) => s.botSpeed);
  const uiScale = useGameStore((s) => s.uiScale);
  const setCameraPreset = useGameStore((s) => s.setCameraPreset);
  const setBotSpeed = useGameStore((s) => s.setBotSpeed);
  const setUiScale = useGameStore((s) => s.setUiScale);
  const setLocale = useGameStore((s) => s.setLocale);

  const t = (key: I18nKey) => translate(locale, key);

  return (
    <div className="space-y-3">
      {/* Interface Scale */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#5A4E44]">
          <Scaling className="h-3.5 w-3.5 shrink-0 text-[#6E6155]" />
          <span>{t('controls.uiScale')}</span>
        </span>
        <div className="inline-flex shrink-0 rounded-xl border border-[#D8CBB8] bg-[#F2E9D8] p-0.5 text-xs font-bold">
          <button
            type="button"
            onClick={() => setUiScale('standard')}
            className={`cursor-pointer rounded-lg px-2 py-1 transition-colors ${
              uiScale === 'standard'
                ? 'bg-[#2C241E] text-[#FCF8F0]'
                : 'text-[#6E6155] hover:text-[#2C241E]'
            }`}
          >
            {t('controls.uiScaleStandard')}
          </button>
          <button
            type="button"
            onClick={() => setUiScale('large')}
            className={`cursor-pointer rounded-lg px-2 py-1 transition-colors ${
              uiScale === 'large'
                ? 'bg-[#2C241E] text-[#FCF8F0]'
                : 'text-[#6E6155] hover:text-[#2C241E]'
            }`}
          >
            {t('controls.uiScaleLarge')}
          </button>
        </div>
      </div>

      {/* Camera Preset */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#5A4E44]">
          <Camera className="h-3.5 w-3.5 shrink-0 text-[#6E6155]" />
          <span>{t('controls.cameraTooltip')}</span>
        </span>
        <div className="inline-flex shrink-0 rounded-xl border border-[#D8CBB8] bg-[#F2E9D8] p-0.5 text-xs font-bold">
          <button
            type="button"
            onClick={() => setCameraPreset('table45')}
            className={`cursor-pointer rounded-lg px-2.5 py-1 transition-colors ${
              cameraPreset === 'table45'
                ? 'bg-[#2C241E] text-[#FCF8F0]'
                : 'text-[#6E6155] hover:text-[#2C241E]'
            }`}
          >
            {t('controls.cameraTable')}
          </button>
          <button
            type="button"
            onClick={() => setCameraPreset('top')}
            className={`cursor-pointer rounded-lg px-2.5 py-1 transition-colors ${
              cameraPreset === 'top'
                ? 'bg-[#2C241E] text-[#FCF8F0]'
                : 'text-[#6E6155] hover:text-[#2C241E]'
            }`}
          >
            {t('controls.cameraTop')}
          </button>
        </div>
      </div>

      {/* Bot Turn Speed */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#5A4E44]">
          <Gauge className="h-3.5 w-3.5 shrink-0 text-[#6E6155]" />
          <span>{t('controls.speedTooltip')}</span>
        </span>
        <div className="inline-flex shrink-0 rounded-xl border border-[#D8CBB8] bg-[#F2E9D8] p-0.5 text-xs font-bold tabular-nums">
          {([1, 2] as const).map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => setBotSpeed(spd)}
              className={`cursor-pointer rounded-lg px-3 py-1 transition-colors ${
                botSpeed === spd
                  ? 'bg-[#2C241E] text-[#FCF8F0]'
                  : 'text-[#6E6155] hover:text-[#2C241E]'
              }`}
            >
              {spd === 1 ? t('controls.speed1x') : t('controls.speed2x')}
            </button>
          ))}
        </div>
      </div>

      {/* Fullscreen Toggle */}
      {onToggleFullscreen && (
        <button
          type="button"
          onClick={onToggleFullscreen}
          className="paper-btn-secondary flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold"
        >
          {isFullscreen ? (
            <Minimize2 className="h-3.5 w-3.5" />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" />
          )}
          <span>
            {isFullscreen
              ? t('controls.fullscreenExit')
              : t('controls.fullscreenEnter')}
          </span>
        </button>
      )}

      {/* Audio Volume & Mute */}
      <AudioSettingsPanel />

      {/* Language */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <span className="text-xs font-semibold text-[#5A4E44]">
          {t('menu.language')}
        </span>
        <div
          title={t('controls.languageTooltip')}
          className="inline-flex rounded-xl border border-[#D8CBB8] bg-[#F2E9D8] p-0.5 text-xs font-bold"
        >
          {(['ua', 'en'] as const).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setLocale(lang)}
              className={`cursor-pointer rounded-lg px-2.5 py-1 uppercase transition-colors ${
                locale === lang
                  ? 'bg-[#2C241E] text-[#FCF8F0]'
                  : 'text-[#6E6155] hover:text-[#2C241E]'
              }`}
            >
              {lang}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
