export type SoundId =
  | 'diceRoll'
  | 'placeSettlement'
  | 'placeCity'
  | 'placeRoad'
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
}

export interface SoundEngineStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface SoundEngineOptions {
  storage?: SoundEngineStorage | null;
}

const MUTE_STORAGE_KEY = 'catan.audio.muted';

function getDefaultStorage(): SoundEngineStorage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore restricted storage access
  }
  return null;
}

type AudioContextConstructor = new () => AudioContext;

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

function playTone(
  ctx: AudioContext,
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
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.01);
}

function playNoiseBurst(
  ctx: AudioContext,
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
  gain.connect(ctx.destination);

  source.start(startTime);
  source.stop(startTime + duration + 0.01);
}

function synthesizeSound(ctx: AudioContext, id: SoundId): void {
  const now = ctx.currentTime;

  switch (id) {
    case 'diceRoll': {
      const offsets = [0, 0.055, 0.115, 0.185, 0.265];
      offsets.forEach((offset, idx) => {
        const t = now + offset;
        const decay = 1 - idx * 0.14;
        playNoiseBurst(ctx, t, 0.035, 'bandpass', 1100 + idx * 160, 2.2, 0.18 * decay);
        playTone(ctx, t, 0.04, 240 - idx * 18, 95, 0.16 * decay, 'triangle');
      });
      break;
    }
    case 'placeSettlement': {
      playTone(ctx, now, 0.11, 175, 72, 0.28, 'triangle');
      playNoiseBurst(ctx, now, 0.03, 'lowpass', 700, 1.0, 0.12);
      break;
    }
    case 'placeCity': {
      playTone(ctx, now, 0.14, 145, 58, 0.3, 'triangle');
      playTone(ctx, now + 0.035, 0.14, 290, 140, 0.16, 'sine');
      playNoiseBurst(ctx, now, 0.04, 'lowpass', 650, 1.0, 0.14);
      break;
    }
    case 'placeRoad': {
      playTone(ctx, now, 0.075, 250, 115, 0.2, 'triangle');
      playNoiseBurst(ctx, now, 0.022, 'bandpass', 950, 1.4, 0.09);
      break;
    }
    case 'cardRustle': {
      playNoiseBurst(ctx, now, 0.095, 'bandpass', 2400, 1.8, 0.14);
      playNoiseBurst(ctx, now + 0.03, 0.07, 'highpass', 3200, 0.9, 0.07);
      break;
    }
    case 'cardSteal': {
      // Crisp card flick + playful ascending double-ping ("pilin-pilin")
      playNoiseBurst(ctx, now, 0.06, 'bandpass', 2600, 1.8, 0.11);
      playTone(ctx, now + 0.02, 0.14, 659.25, 783.99, 0.16, 'triangle');
      playTone(ctx, now + 0.11, 0.24, 987.77, 1046.5, 0.17, 'sine');
      break;
    }
    case 'tradeChime': {
      playTone(ctx, now, 0.26, 523.25, 523.25, 0.16, 'sine');
      playTone(ctx, now + 0.07, 0.32, 659.25, 659.25, 0.16, 'sine');
      break;
    }
    case 'robberMove': {
      playTone(ctx, now, 0.22, 115, 48, 0.28, 'sine');
      playNoiseBurst(ctx, now, 0.08, 'lowpass', 340, 1.2, 0.14);
      break;
    }
    case 'awardGain': {
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        playTone(ctx, now + idx * 0.075, 0.28, freq, freq, 0.15, 'triangle');
      });
      break;
    }
    case 'victoryFanfare': {
      const chord = [523.25, 659.25, 783.99, 1046.5];
      chord.forEach((freq, idx) => {
        playTone(ctx, now + idx * 0.09, 0.55, freq, freq, 0.16, 'triangle');
      });
      break;
    }
    case 'uiClick': {
      playTone(ctx, now, 0.028, 620, 310, 0.09, 'sine');
      break;
    }
  }
}

export function createSoundEngine(options: SoundEngineOptions = {}): SoundEngine {
  const storage = options.storage !== undefined ? options.storage : getDefaultStorage();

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

  let muted = readPersistedMute();
  let ctx: AudioContext | null = null;

  const ensureContext = (): AudioContext | null => {
    if (ctx) {
      return ctx;
    }
    const Ctor = resolveAudioContextConstructor();
    if (!Ctor) {
      return null;
    }
    try {
      ctx = new Ctor();
      return ctx;
    } catch {
      return null;
    }
  };

  return {
    play(id: SoundId): void {
      if (muted) {
        return;
      }
      const audioCtx = ensureContext();
      if (!audioCtx) {
        return;
      }
      try {
        if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
          void audioCtx.resume().catch(() => {});
        }
        synthesizeSound(audioCtx, id);
      } catch {
        // Keep audio playback strictly non-fatal
      }
    },

    setMuted(nextMuted: boolean): void {
      muted = Boolean(nextMuted);
      if (!storage) {
        return;
      }
      try {
        storage.setItem(MUTE_STORAGE_KEY, muted ? 'true' : 'false');
      } catch {
        // Ignore storage write errors
      }
    },

    isMuted(): boolean {
      if (storage) {
        muted = readPersistedMute();
      }
      return muted;
    },
  };
}

export const soundEngine: SoundEngine = createSoundEngine();
