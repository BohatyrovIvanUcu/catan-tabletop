import React, { useId } from 'react';
import { Music, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine.ts';
import { translate, type I18nKey } from '../i18n/index.ts';
import { useGameStore } from '../store/gameStore.ts';

export function AudioSettingsPanel(): React.JSX.Element {
  const locale = useGameStore((s) => s.locale);
  const muted = useGameStore((s) => s.muted);
  const musicVolume = useGameStore((s) => s.musicVolume);
  const sfxVolume = useGameStore((s) => s.sfxVolume);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const setMusicVolume = useGameStore((s) => s.setMusicVolume);
  const setSfxVolume = useGameStore((s) => s.setSfxVolume);

  const musicSliderId = useId();
  const sfxSliderId = useId();

  const t = (key: I18nKey) => translate(locale, key);

  const musicPct = Math.round(musicVolume * 100);
  const sfxPct = Math.round(sfxVolume * 100);

  const handleMusicChange = (rawPct: number) => {
    const next = rawPct / 100;
    if (muted && next > 0) {
      toggleMute();
    }
    setMusicVolume(next);
  };

  const handleSfxChange = (rawPct: number) => {
    const next = rawPct / 100;
    if (muted && next > 0) {
      toggleMute();
    }
    setSfxVolume(next);
  };

  const playSfxPreview = () => {
    if (!muted && sfxVolume > 0) {
      soundEngine.play('uiClick');
    }
  };

  return (
    <div className="space-y-2 rounded-sm border border-gold/60 bg-vellum-deep/75 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-headline text-title-md font-bold text-ink">
          {muted ? (
            <VolumeX className="h-3.5 w-3.5 text-crimson" />
          ) : (
            <Volume2 className="h-3.5 w-3.5 text-forest" />
          )}
          <span>{t('controls.audioTitle')}</span>
        </span>

        <button
          type="button"
          onClick={toggleMute}
          aria-pressed={muted}
          className={`inline-flex cursor-pointer items-center gap-1 rounded-sm border px-2 py-1 font-body text-[0.611rem] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-crimson ${
            muted
              ? 'border-crimson bg-crimson/15 text-crimson hover:bg-crimson/22'
              : 'border-gold/70 bg-vellum text-ink hover:bg-vellum-deep'
          }`}
        >
          {muted ? (
            <VolumeX className="h-3 w-3" />
          ) : (
            <Volume2 className="h-3 w-3" />
          )}
          <span>
            {muted ? t('controls.unmuteTooltip') : t('controls.muteTooltip')}
          </span>
        </button>
      </div>

      {/* Music Volume */}
      <div
        className={`grid grid-cols-[5.25rem_1fr_2.5rem] items-center gap-2 transition-opacity ${
          muted ? 'opacity-55' : ''
        }`}
      >
        <label
          htmlFor={musicSliderId}
          className="inline-flex items-center gap-1.5 truncate font-body text-label-sm font-bold text-ink-soft"
        >
          <Music className="h-3.5 w-3.5 shrink-0 text-gold" />
          <span className="truncate">{t('controls.musicVolume')}</span>
        </label>
        <input
          id={musicSliderId}
          type="range"
          min={0}
          max={100}
          step={1}
          value={musicPct}
          aria-valuetext={`${musicPct}%`}
          onChange={(e) => handleMusicChange(Number(e.target.value))}
          style={{ '--slider-progress': `${musicPct}%` } as React.CSSProperties}
          className="artisan-range w-full cursor-pointer"
        />
        <span className="text-right font-mono text-[0.667rem] font-bold text-ink tabular-nums">
          {musicPct}%
        </span>
      </div>

      {/* SFX Volume */}
      <div
        className={`grid grid-cols-[5.25rem_1fr_2.5rem] items-center gap-2 transition-opacity ${
          muted ? 'opacity-55' : ''
        }`}
      >
        <label
          htmlFor={sfxSliderId}
          className="inline-flex items-center gap-1.5 truncate font-body text-label-sm font-bold text-ink-soft"
        >
          <Volume2 className="h-3.5 w-3.5 shrink-0 text-ink-soft" />
          <span className="truncate">{t('controls.sfxVolume')}</span>
        </label>
        <input
          id={sfxSliderId}
          type="range"
          min={0}
          max={100}
          step={1}
          value={sfxPct}
          aria-valuetext={`${sfxPct}%`}
          onChange={(e) => handleSfxChange(Number(e.target.value))}
          onPointerUp={playSfxPreview}
          onKeyUp={playSfxPreview}
          style={{ '--slider-progress': `${sfxPct}%` } as React.CSSProperties}
          className="artisan-range w-full cursor-pointer"
        />
        <span className="text-right font-mono text-[0.667rem] font-bold text-ink tabular-nums">
          {sfxPct}%
        </span>
      </div>
    </div>
  );
}
