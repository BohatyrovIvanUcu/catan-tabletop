import { buildCueWavBuffer } from './wavSynth.ts';

export type SoundId =
  | 'diceRoll'
  | 'placeSettlement'
  | 'placeCity'
  | 'placeRoad'
  | 'placeShip'
  | 'moveShip'
  | 'pirateMove'
  | 'fogReveal'
  | 'goldClink'
  | 'cannonRaid'
  | 'wonderClaim'
  | 'wonderStage'
  | 'cardRustle'
  | 'cardSteal'
  | 'tradeChime'
  | 'robberMove'
  | 'awardGain'
  | 'victoryFanfare'
  | 'uiClick';

export interface SoundEngine {
  play(id: SoundId): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  setSfxVolume(volume: number): void;
  getSfxVolume(): number;
  setMusicVolume(volume: number): void;
  getMusicVolume(): number;
  startMusic(): void;
  stopMusic(): void;
}

export interface SoundEngineStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface SoundEngineOptions {
  storage?: SoundEngineStorage | null;
  tracks?: readonly string[];
}

export const DEFAULT_SFX_VOLUME = 0.8;
export const DEFAULT_MUSIC_VOLUME = 0.35;

export const MUSIC_TRACKS = [
  '/audio/chill_lofi.mp3',
  '/audio/a_cup_of_tea.mp3',
  '/audio/bartender.mp3',
] as const;

const MUTE_STORAGE_KEY = 'catan.audio.muted';
const SFX_VOLUME_STORAGE_KEY = 'catan.audio.sfxVolume';
const MUSIC_VOLUME_STORAGE_KEY = 'catan.audio.musicVolume';
const MUSIC_MAX_GAIN = 0.75;

function clampVolume(value: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.min(1, Math.max(0, Math.round(value * 100) / 100));
}

function computeMusicElementVolume(volume: number): number {
  const clamped = clampVolume(volume, 0);
  if (clamped <= 0) {
    return 0;
  }
  return Math.min(1, Math.pow(clamped, 1.4) * MUSIC_MAX_GAIN);
}

function getDefaultStorage(): SoundEngineStorage | null {
  try {
    if (
      typeof globalThis !== 'undefined' &&
      'localStorage' in globalThis &&
      globalThis.localStorage
    ) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore restricted storage access
  }
  return null;
}

type AudioContextConstructor = new () => AudioContext;
type HtmlAudioConstructor = new (src?: string) => HTMLAudioElement;

function resolveAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const win = window as unknown as {
    AudioContext?: AudioContextConstructor;
    webkitAudioContext?: AudioContextConstructor;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function resolveHtmlAudioConstructor(): HtmlAudioConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const win = window as unknown as {
    Audio?: HtmlAudioConstructor;
  };
  return typeof win.Audio === 'function' ? win.Audio : null;
}

function isLinuxWebKitGtk(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.userAgent !== 'string') {
    return false;
  }
  const ua = navigator.userAgent;
  return /Linux/i.test(ua) && /AppleWebKit/i.test(ua) && !/Chrome|Chromium|Edg/i.test(ua);
}

function canCreateObjectUrl(): boolean {
  return (
    typeof Blob === 'function' &&
    typeof URL !== 'undefined' &&
    typeof URL.createObjectURL === 'function'
  );
}

function playTone(
  ctx: AudioContext,
  destination: AudioNode,
  startTime: number,
  duration: number,
  startFreq: number,
  endFreq: number,
  gainPeak: number,
  type: OscillatorType = 'triangle',
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(startFreq, startTime);
  if (endFreq !== startFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
  }

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.012, duration * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.01);
}

function playNoiseBurst(
  ctx: AudioContext,
  destination: AudioNode,
  startTime: number,
  duration: number,
  filterType: BiquadFilterType,
  filterFreq: number,
  q: number,
  gainPeak: number,
): void {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(filterFreq, startTime);
  filter.Q.setValueAtTime(q, startTime);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(gainPeak, startTime + Math.min(0.01, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(destination);

  source.start(startTime);
  source.stop(startTime + duration + 0.01);
}

function synthesizeSound(ctx: AudioContext, destination: AudioNode, id: SoundId): void {
  const now = ctx.currentTime + 0.006;

  switch (id) {
    case 'diceRoll': {
      const offsets = [0, 0.055, 0.115, 0.185, 0.265];
      offsets.forEach((offset, idx) => {
        const t = now + offset;
        const decay = 1 - idx * 0.14;
        playNoiseBurst(
          ctx,
          destination,
          t,
          0.035,
          'bandpass',
          1100 + idx * 160,
          2.2,
          0.18 * decay,
        );
        playTone(ctx, destination, t, 0.04, 240 - idx * 18, 95, 0.16 * decay, 'triangle');
      });
      break;
    }
    case 'placeSettlement': {
      playTone(ctx, destination, now, 0.11, 175, 72, 0.28, 'triangle');
      playNoiseBurst(ctx, destination, now, 0.03, 'lowpass', 700, 1.0, 0.12);
      break;
    }
    case 'placeCity': {
      playTone(ctx, destination, now, 0.14, 145, 58, 0.3, 'triangle');
      playTone(ctx, destination, now + 0.035, 0.14, 290, 140, 0.16, 'sine');
      playNoiseBurst(ctx, destination, now, 0.04, 'lowpass', 650, 1.0, 0.14);
      break;
    }
    case 'placeRoad': {
      playTone(ctx, destination, now, 0.075, 250, 115, 0.2, 'triangle');
      playNoiseBurst(ctx, destination, now, 0.022, 'bandpass', 950, 1.4, 0.09);
      break;
    }
    case 'placeShip': {
      playTone(ctx, destination, now, 0.11, 210, 120, 0.2, 'triangle');
      playNoiseBurst(ctx, destination, now + 0.02, 0.14, 'bandpass', 720, 0.9, 0.11);
      break;
    }
    case 'moveShip': {
      playNoiseBurst(ctx, destination, now, 0.16, 'bandpass', 620, 1.1, 0.12);
      playTone(ctx, destination, now + 0.04, 0.12, 260, 195, 0.1, 'sine');
      break;
    }
    case 'pirateMove': {
      playTone(ctx, destination, now, 0.24, 98, 52, 0.24, 'sawtooth');
      playNoiseBurst(ctx, destination, now, 0.12, 'lowpass', 380, 1.4, 0.14);
      break;
    }
    case 'fogReveal': {
      playNoiseBurst(ctx, destination, now, 0.18, 'highpass', 1800, 0.7, 0.08);
      playTone(ctx, destination, now + 0.03, 0.24, 392, 587.33, 0.14, 'sine');
      playTone(ctx, destination, now + 0.12, 0.3, 587.33, 783.99, 0.13, 'triangle');
      break;
    }
    case 'goldClink': {
      playTone(ctx, destination, now, 0.18, 1318.5, 1318.5, 0.11, 'sine');
      playTone(ctx, destination, now + 0.055, 0.22, 1760, 1760, 0.1, 'triangle');
      break;
    }
    case 'cannonRaid': {
      playNoiseBurst(ctx, destination, now, 0.22, 'lowpass', 280, 0.8, 0.26);
      playTone(ctx, destination, now, 0.28, 110, 34, 0.3, 'sine');
      break;
    }
    case 'wonderClaim': {
      playTone(ctx, destination, now, 0.34, 293.66, 293.66, 0.16, 'triangle');
      playTone(ctx, destination, now + 0.09, 0.44, 440, 440, 0.15, 'triangle');
      playTone(ctx, destination, now + 0.18, 0.48, 587.33, 587.33, 0.11, 'sine');
      break;
    }
    case 'wonderStage': {
      playNoiseBurst(ctx, destination, now, 0.08, 'lowpass', 360, 0.9, 0.14);
      const notes = [392, 493.88, 587.33, 783.99];
      notes.forEach((freq, idx) => {
        playTone(ctx, destination, now + idx * 0.08, 0.36, freq, freq, 0.14, 'triangle');
      });
      break;
    }
    case 'cardRustle': {
      playNoiseBurst(ctx, destination, now, 0.095, 'bandpass', 2400, 1.8, 0.14);
      playNoiseBurst(ctx, destination, now + 0.03, 0.07, 'highpass', 3200, 0.9, 0.07);
      break;
    }
    case 'cardSteal': {
      // Crisp card flick + playful ascending double-ping ("pilin-pilin")
      playNoiseBurst(ctx, destination, now, 0.06, 'bandpass', 2600, 1.8, 0.11);
      playTone(ctx, destination, now + 0.02, 0.14, 659.25, 783.99, 0.16, 'triangle');
      playTone(ctx, destination, now + 0.11, 0.24, 987.77, 1046.5, 0.17, 'sine');
      break;
    }
    case 'tradeChime': {
      playTone(ctx, destination, now, 0.26, 523.25, 523.25, 0.16, 'sine');
      playTone(ctx, destination, now + 0.07, 0.32, 659.25, 659.25, 0.16, 'sine');
      break;
    }
    case 'robberMove': {
      playTone(ctx, destination, now, 0.22, 115, 48, 0.28, 'sine');
      playNoiseBurst(ctx, destination, now, 0.08, 'lowpass', 340, 1.2, 0.14);
      break;
    }
    case 'awardGain': {
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        playTone(ctx, destination, now + idx * 0.075, 0.28, freq, freq, 0.15, 'triangle');
      });
      break;
    }
    case 'victoryFanfare': {
      const chord = [523.25, 659.25, 783.99, 1046.5];
      chord.forEach((freq, idx) => {
        playTone(ctx, destination, now + idx * 0.09, 0.55, freq, freq, 0.16, 'triangle');
      });
      break;
    }
    case 'uiClick': {
      playTone(ctx, destination, now, 0.028, 620, 310, 0.09, 'sine');
      break;
    }
  }
}

export function createSoundEngine(options: SoundEngineOptions = {}): SoundEngine {
  const storage = options.storage !== undefined ? options.storage : getDefaultStorage();
  const tracks = options.tracks ?? MUSIC_TRACKS;

  const readPersistedMute = (): boolean => {
    if (!storage) {
      return false;
    }
    try {
      return storage.getItem(MUTE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  };

  const readPersistedVolume = (key: string, fallback: number): number => {
    if (!storage) {
      return fallback;
    }
    try {
      const raw = storage.getItem(key);
      if (raw === null) {
        return fallback;
      }
      return clampVolume(Number(raw), fallback);
    } catch {
      return fallback;
    }
  };

  const persistValue = (key: string, value: string): void => {
    if (!storage) {
      return;
    }
    try {
      storage.setItem(key, value);
    } catch {
      // Ignore storage write errors
    }
  };

  let muted = readPersistedMute();
  let sfxVolume = readPersistedVolume(SFX_VOLUME_STORAGE_KEY, DEFAULT_SFX_VOLUME);
  let musicVolume = readPersistedVolume(MUSIC_VOLUME_STORAGE_KEY, DEFAULT_MUSIC_VOLUME);

  let ctx: AudioContext | null = null;
  let sfxGain: GainNode | null = null;
  let webAudioDead = false;
  let webAudioClockChecked = false;
  const wavUrlCache = new Map<SoundId, string>();

  let musicAudio: HTMLAudioElement | null = null;
  let musicWanted = false;
  let musicNeedsUnlock = false;
  let currentTrackIndex = 0;
  let consecutiveTrackErrors = 0;
  let unlockListenersAttached = false;

  const getWavCueUrl = (id: SoundId): string | null => {
    const cached = wavUrlCache.get(id);
    if (cached) return cached;
    if (!canCreateObjectUrl()) return null;
    try {
      const wav = buildCueWavBuffer(id);
      const url = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
      wavUrlCache.set(id, url);
      return url;
    } catch {
      return null;
    }
  };

  const playWavCue = (id: SoundId): boolean => {
    const AudioCtor = resolveHtmlAudioConstructor();
    if (!AudioCtor) return false;
    const url = getWavCueUrl(id);
    if (!url) return false;
    try {
      const audio = new AudioCtor(url);
      audio.volume = clampVolume(sfxVolume, DEFAULT_SFX_VOLUME);
      const res = audio.play();
      if (res && typeof res.catch === 'function') {
        void res.catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  };

  const syncSfxGain = (): void => {
    if (sfxGain) {
      sfxGain.gain.value = muted ? 0 : sfxVolume;
    }
  };

  const ensureContext = (): { audioCtx: AudioContext; masterGain: GainNode } | null => {
    if (ctx && sfxGain) {
      return { audioCtx: ctx, masterGain: sfxGain };
    }
    const Ctor = resolveAudioContextConstructor();
    if (!Ctor) {
      return null;
    }
    try {
      ctx = new Ctor();
      sfxGain = ctx.createGain();
      syncSfxGain();
      sfxGain.connect(ctx.destination);
      return { audioCtx: ctx, masterGain: sfxGain };
    } catch {
      ctx = null;
      sfxGain = null;
      return null;
    }
  };

  const maybeDetachUnlockListeners = (): void => {
    const ctxNeedsUnlock = Boolean(ctx && ctx.state === 'suspended');
    if (!musicNeedsUnlock && !ctxNeedsUnlock) {
      removeUnlockListeners();
    }
  };

  const handleUserGestureUnlock = (): void => {
    if (ctx && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      void ctx
        .resume()
        .then(() => maybeDetachUnlockListeners())
        .catch(() => {});
    }
    if (musicNeedsUnlock) {
      musicNeedsUnlock = false;
      syncMusicPlayback();
    }
    maybeDetachUnlockListeners();
  };

  const attachUnlockListeners = (): void => {
    if (
      unlockListenersAttached ||
      typeof window === 'undefined' ||
      typeof window.addEventListener !== 'function'
    ) {
      return;
    }
    unlockListenersAttached = true;
    window.addEventListener('pointerdown', handleUserGestureUnlock, { passive: true });
    window.addEventListener('keydown', handleUserGestureUnlock, { passive: true });
  };

  const removeUnlockListeners = (): void => {
    if (
      !unlockListenersAttached ||
      typeof window === 'undefined' ||
      typeof window.removeEventListener !== 'function'
    ) {
      return;
    }
    unlockListenersAttached = false;
    window.removeEventListener('pointerdown', handleUserGestureUnlock);
    window.removeEventListener('keydown', handleUserGestureUnlock);
  };

  const advanceTrack = (): void => {
    if (!musicAudio || tracks.length === 0) {
      return;
    }
    currentTrackIndex = (currentTrackIndex + 1) % tracks.length;
    musicAudio.src = tracks[currentTrackIndex];
    syncMusicPlayback(true);
  };

  const ensureMusicAudio = (): HTMLAudioElement | null => {
    if (musicAudio) {
      return musicAudio;
    }
    if (tracks.length === 0) {
      return null;
    }
    const AudioCtor = resolveHtmlAudioConstructor();
    if (!AudioCtor) {
      return null;
    }
    try {
      const audio = new AudioCtor(tracks[currentTrackIndex]);
      audio.preload = 'auto';
      audio.loop = tracks.length === 1;
      audio.volume = computeMusicElementVolume(musicVolume);

      if (typeof audio.addEventListener === 'function') {
        audio.addEventListener('ended', () => {
          consecutiveTrackErrors = 0;
          advanceTrack();
        });
        audio.addEventListener('playing', () => {
          consecutiveTrackErrors = 0;
          musicNeedsUnlock = false;
          maybeDetachUnlockListeners();
        });
        audio.addEventListener('error', () => {
          consecutiveTrackErrors += 1;
          if (consecutiveTrackErrors < tracks.length && musicWanted && !muted && musicVolume > 0) {
            advanceTrack();
          }
        });
      }

      musicAudio = audio;
      return audio;
    } catch {
      return null;
    }
  };

  const syncMusicPlayback = (forcePlay = false): void => {
    const shouldPlay = musicWanted && !muted && musicVolume > 0 && tracks.length > 0;
    if (!shouldPlay) {
      musicNeedsUnlock = false;
      maybeDetachUnlockListeners();
      if (musicAudio) {
        try {
          musicAudio.volume = 0;
          musicAudio.pause();
        } catch {
          // Keep audio pause strictly non-fatal
        }
      }
      return;
    }

    const audio = ensureMusicAudio();
    if (!audio) {
      return;
    }

    try {
      audio.volume = computeMusicElementVolume(musicVolume);
      if (!forcePlay && audio.paused === false) {
        return;
      }
      const playResult = audio.play();
      if (playResult && typeof playResult.then === 'function') {
        void playResult
          .then(() => {
            musicNeedsUnlock = false;
            maybeDetachUnlockListeners();
          })
          .catch(() => {
            if (musicWanted && !muted && musicVolume > 0) {
              musicNeedsUnlock = true;
              attachUnlockListeners();
            }
          });
      }
    } catch {
      if (musicWanted && !muted && musicVolume > 0) {
        musicNeedsUnlock = true;
        attachUnlockListeners();
      }
    }
  };

  return {
    play(id: SoundId): void {
      if (muted || sfxVolume <= 0) {
        return;
      }
      if (isLinuxWebKitGtk() || webAudioDead) {
        if (playWavCue(id)) {
          return;
        }
      }
      const ensured = ensureContext();
      if (!ensured) {
        playWavCue(id);
        return;
      }
      try {
        const { audioCtx, masterGain } = ensured;
        syncSfxGain();
        if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
          attachUnlockListeners();
          void audioCtx
            .resume()
            .then(() => {
              if (audioCtx.state === 'running') {
                maybeDetachUnlockListeners();
                synthesizeSound(audioCtx, masterGain, id);
              } else {
                playWavCue(id);
              }
            })
            .catch(() => {
              playWavCue(id);
            });
          return;
        }
        synthesizeSound(audioCtx, masterGain, id);
        if (
          !webAudioClockChecked &&
          typeof setTimeout === 'function' &&
          resolveHtmlAudioConstructor() &&
          canCreateObjectUrl()
        ) {
          webAudioClockChecked = true;
          const t0 = audioCtx.currentTime;
          setTimeout(() => {
            if (audioCtx.state === 'running' && audioCtx.currentTime === t0) {
              webAudioDead = true;
            }
          }, 250);
        }
      } catch {
        playWavCue(id);
      }
    },

    setMuted(nextMuted: boolean): void {
      muted = Boolean(nextMuted);
      persistValue(MUTE_STORAGE_KEY, muted ? 'true' : 'false');
      syncSfxGain();
      syncMusicPlayback();
    },

    isMuted(): boolean {
      if (storage) {
        muted = readPersistedMute();
      }
      return muted;
    },

    setSfxVolume(volume: number): void {
      sfxVolume = clampVolume(volume, DEFAULT_SFX_VOLUME);
      persistValue(SFX_VOLUME_STORAGE_KEY, String(sfxVolume));
      syncSfxGain();
    },

    getSfxVolume(): number {
      if (storage) {
        sfxVolume = readPersistedVolume(SFX_VOLUME_STORAGE_KEY, DEFAULT_SFX_VOLUME);
      }
      return sfxVolume;
    },

    setMusicVolume(volume: number): void {
      musicVolume = clampVolume(volume, DEFAULT_MUSIC_VOLUME);
      persistValue(MUSIC_VOLUME_STORAGE_KEY, String(musicVolume));
      syncMusicPlayback();
    },

    getMusicVolume(): number {
      if (storage) {
        musicVolume = readPersistedVolume(MUSIC_VOLUME_STORAGE_KEY, DEFAULT_MUSIC_VOLUME);
      }
      return musicVolume;
    },

    startMusic(): void {
      musicWanted = true;
      consecutiveTrackErrors = 0;
      syncMusicPlayback();
    },

    stopMusic(): void {
      musicWanted = false;
      syncMusicPlayback();
    },
  };
}

export const soundEngine: SoundEngine = createSoundEngine();
