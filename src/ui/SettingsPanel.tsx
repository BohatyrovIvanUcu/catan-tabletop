import React from 'react';
import {
  Camera,
  Gauge,
  Globe,
  Maximize2,
  Minimize2,
  Scaling,
  Type,
  Waves,
} from 'lucide-react';
import { translate, type I18nKey } from '../i18n/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import { BrassSegmentedControl } from './ArtisanPrimitives.tsx';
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
  const boardAnimations = useGameStore((s) => s.boardAnimations);
  const actionButtonLabels = useGameStore((s) => s.actionButtonLabels);
  const setCameraPreset = useGameStore((s) => s.setCameraPreset);
  const setBotSpeed = useGameStore((s) => s.setBotSpeed);
  const setUiScale = useGameStore((s) => s.setUiScale);
  const setBoardAnimations = useGameStore((s) => s.setBoardAnimations);
  const setActionButtonLabels = useGameStore((s) => s.setActionButtonLabels);
  const setLocale = useGameStore((s) => s.setLocale);

  const t = (key: I18nKey) => translate(locale, key);

  return (
    <div className="space-y-3">
      {/* Interface Scale */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 font-body text-label-sm font-bold text-ink">
          <Scaling className="h-3.5 w-3.5 shrink-0 text-ink-soft" />
          <span>{t('controls.uiScale')}</span>
        </span>
        <BrassSegmentedControl
          ariaLabel={t('controls.uiScale')}
          value={uiScale}
          onChange={setUiScale}
          options={[
            { value: 'standard', label: t('controls.uiScaleStandard') },
            { value: 'large', label: t('controls.uiScaleLarge') },
          ]}
        />
      </div>

      {/* Camera Preset */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 font-body text-label-sm font-bold text-ink">
          <Camera className="h-3.5 w-3.5 shrink-0 text-ink-soft" />
          <span>{t('controls.cameraTooltip')}</span>
        </span>
        <BrassSegmentedControl
          ariaLabel={t('controls.cameraTooltip')}
          value={cameraPreset}
          onChange={setCameraPreset}
          options={[
            { value: 'table45', label: t('controls.cameraTable') },
            { value: 'top', label: t('controls.cameraTop') },
          ]}
        />
      </div>

      {/* Bot Turn Speed */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 font-body text-label-sm font-bold text-ink">
          <Gauge className="h-3.5 w-3.5 shrink-0 text-ink-soft" />
          <span>{t('controls.speedTooltip')}</span>
        </span>
        <BrassSegmentedControl
          ariaLabel={t('controls.speedTooltip')}
          value={botSpeed}
          onChange={setBotSpeed}
          buttonClassName="px-3 font-mono tabular-nums"
          options={[
            { value: 1 as const, label: t('controls.speed1x') },
            { value: 2 as const, label: t('controls.speed2x') },
          ]}
        />
      </div>

      {/* Living board 3D animations */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 font-body text-label-sm font-bold text-ink">
          <Waves className="h-3.5 w-3.5 shrink-0 text-ink-soft" />
          <span>{t('controls.boardAnimations')}</span>
        </span>
        <BrassSegmentedControl
          ariaLabel={t('controls.boardAnimations')}
          value={boardAnimations ? 'on' : 'off'}
          onChange={(v) => setBoardAnimations(v === 'on')}
          options={[
            { value: 'on', label: t('controls.on') },
            { value: 'off', label: t('controls.off') },
          ]}
        />
      </div>

      {/* Action Button Labels (Text vs Icons) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 font-body text-label-sm font-bold text-ink">
          <Type className="h-3.5 w-3.5 shrink-0 text-ink-soft" />
          <span>{t('controls.actionButtonLabels')}</span>
        </span>
        <BrassSegmentedControl
          ariaLabel={t('controls.actionButtonLabels')}
          value={actionButtonLabels}
          onChange={setActionButtonLabels}
          options={[
            { value: 'text', label: t('controls.labelsText') },
            { value: 'icons', label: t('controls.labelsIcons') },
          ]}
        />
      </div>

      {/* Fullscreen Toggle */}
      {onToggleFullscreen && (
        <button
          type="button"
          onClick={onToggleFullscreen}
          className="artisan-btn-vellum flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm px-3 py-2 font-headline text-title-md font-bold"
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
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <span className="inline-flex items-center gap-2 font-body text-label-sm font-bold text-ink">
          <Globe className="h-3.5 w-3.5 shrink-0 text-ink-soft" />
          <span>{t('menu.language')}</span>
        </span>
        <BrassSegmentedControl
          ariaLabel={t('controls.languageTooltip')}
          value={locale}
          onChange={setLocale}
          buttonClassName="px-2.5 uppercase"
          options={[
            { value: 'ua', label: 'UA' },
            { value: 'en', label: 'EN' },
          ]}
        />
      </div>
    </div>
  );
}
