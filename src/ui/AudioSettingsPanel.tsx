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
    <div className="space-y-2.5 rounded-2xl border border-[#D8CBB8]/75 bg-[#FAF4E8]/85 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2C241E]">
          {muted ? (
            <VolumeX className="h-3.5 w-3.5 text-[#C8433A]" />
          ) : (
            <Volume2 className="h-3.5 w-3.5 text-[#6E6155]" />
          )}
          <span>{t('controls.audioTitle')}</span>
        </span>

        <button
          type="button"
          onClick={toggleMute}
          aria-pressed={muted}
          className={`inline-flex cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1 text-[0.611rem] font-bold transition-colors ${
            muted
              ? 'border-[#C8433A]/50 bg-[#C8433A]/12 text-[#9A2F27] hover:bg-[#C8433A]/20'
              : 'border-[#D8CBB8] bg-[#F2E9D8] text-[#5A4E44] hover:text-[#2C241E]'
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
        className={`grid grid-cols-[5.25rem_1fr_2.4rem] items-center gap-2 transition-opacity ${
          muted ? 'opacity-55' : ''
        }`}
      >
        <label
          htmlFor={musicSliderId}
          className="inline-flex items-center gap-1.5 truncate text-xs font-semibold text-[#5A4E44]"
        >
          <Music className="h-3.5 w-3.5 shrink-0 text-[#C8922E]" />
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
          className="paper-range w-full cursor-pointer"
        />
        <span className="tabular-nums text-right text-[0.611rem] font-bold text-[#5A4E44]">
          {musicPct}%
        </span>
      </div>

      {/* SFX Volume */}
      <div
        className={`grid grid-cols-[5.25rem_1fr_2.4rem] items-center gap-2 transition-opacity ${
          muted ? 'opacity-55' : ''
        }`}
      >
        <label
          htmlFor={sfxSliderId}
          className="inline-flex items-center gap-1.5 truncate text-xs font-semibold text-[#5A4E44]"
        >
          <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#6E6155]" />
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
          className="paper-range w-full cursor-pointer"
        />
        <span className="tabular-nums text-right text-[0.611rem] font-bold text-[#5A4E44]">
          {sfxPct}%
        </span>
      </div>
    </div>
  );
}
