import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createSoundEngine,
  DEFAULT_MUSIC_VOLUME,
  DEFAULT_SFX_VOLUME,
  soundEngine,
} from '../soundEngine';
import type { SoundId } from '../soundEngine';

const ALL_SOUNDS: SoundId[] = [
  'diceRoll',
  'placeSettlement',
  'placeCity',
  'placeRoad',
  'cardRustle',
  'tradeChime',
  'robberMove',
  'awardGain',
  'wonderClaim',
  'wonderStage',
  'victoryFanfare',
  'uiClick',
];

function createMockAudioContext() {
  const createParam = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
  });

  const oscCount = { count: 0 };
  const ctx = {
    state: 'running' as AudioContextState,
    sampleRate: 44100,
    currentTime: 0,
    destination: {},
    resume: vi.fn().mockResolvedValue(undefined),
    createOscillator: vi.fn(() => {
      oscCount.count += 1;
      return {
        type: 'sine',
        frequency: createParam(),
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
    }),
    createGain: vi.fn(() => ({
      gain: createParam(),
      connect: vi.fn(),
    })),
    createBiquadFilter: vi.fn(() => ({
      type: 'bandpass',
      frequency: createParam(),
      Q: createParam(),
      connect: vi.fn(),
    })),
    createBuffer: vi.fn((_channels: number, length: number) => ({
      getChannelData: vi.fn(() => new Float32Array(length)),
    })),
    createBufferSource: vi.fn(() => ({
      buffer: null,
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
    })),
  };

  return { ctx, oscCount };
}

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe('soundEngine', () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('never throws in Node when window and AudioContext are absent', () => {
    expect(() => {
      for (const id of ALL_SOUNDS) {
        soundEngine.play(id);
      }
    }).not.toThrow();
  });

  it('suppresses playback when muted and plays all sounds when unmuted', () => {
    const { ctx } = createMockAudioContext();
    const AudioContextMock = vi.fn(function () {
      return ctx;
    });
    vi.stubGlobal('window', { AudioContext: AudioContextMock });

    const storage = createMemoryStorage();
    const engine = createSoundEngine({ storage });

    engine.setMuted(true);
    expect(engine.isMuted()).toBe(true);
    for (const id of ALL_SOUNDS) {
      engine.play(id);
    }
    expect(AudioContextMock).not.toHaveBeenCalled();

    engine.setMuted(false);
    expect(engine.isMuted()).toBe(false);
    for (const id of ALL_SOUNDS) {
      engine.play(id);
    }
    expect(AudioContextMock).toHaveBeenCalledTimes(1);
    expect(ctx.createGain).toHaveBeenCalled();
  });

  it('persists mute state across reads and new engine instances', () => {
    const storage = createMemoryStorage();
    const first = createSoundEngine({ storage });
    expect(first.isMuted()).toBe(false);

    first.setMuted(true);
    expect(first.isMuted()).toBe(true);

    const second = createSoundEngine({ storage });
    expect(second.isMuted()).toBe(true);

    second.setMuted(false);
    const third = createSoundEngine({ storage });
    expect(third.isMuted()).toBe(false);
  });

  it('persists and clamps SFX and music volumes and routes SFX through a master gain', () => {
    const { ctx } = createMockAudioContext();
    const AudioContextMock = vi.fn(function () {
      return ctx;
    });
    vi.stubGlobal('window', { AudioContext: AudioContextMock });

    const storage = createMemoryStorage();
    const engine = createSoundEngine({ storage });
    expect(engine.getSfxVolume()).toBe(DEFAULT_SFX_VOLUME);
    expect(engine.getMusicVolume()).toBe(DEFAULT_MUSIC_VOLUME);

    engine.setSfxVolume(1.5);
    expect(engine.getSfxVolume()).toBe(1);

    engine.setSfxVolume(-0.2);
    expect(engine.getSfxVolume()).toBe(0);
    engine.play('uiClick');
    expect(AudioContextMock).not.toHaveBeenCalled();

    engine.setSfxVolume(0.45);
    engine.play('uiClick');
    expect(AudioContextMock).toHaveBeenCalledTimes(1);
    const masterGainNode = ctx.createGain.mock.results[0].value;
    expect(masterGainNode.gain.value).toBe(0.45);

    engine.setMusicVolume(0.6);
    expect(engine.getMusicVolume()).toBe(0.6);

    const reloaded = createSoundEngine({ storage });
    expect(reloaded.getSfxVolume()).toBe(0.45);
    expect(reloaded.getMusicVolume()).toBe(0.6);
  });

  it('cycles background music playlist, pauses on mute or zero volume, and unlocks after autoplay rejection', async () => {
    const listeners = new Map<string, Array<() => void>>();
    const windowListeners = new Map<string, Array<() => void>>();
    let rejectNextPlay = true;

    const mockAudio = {
      src: '',
      preload: '',
      loop: false,
      volume: 1,
      play: vi.fn(() => {
        if (rejectNextPlay) {
          rejectNextPlay = false;
          return Promise.reject(new Error('NotAllowedError'));
        }
        return Promise.resolve();
      }),
      pause: vi.fn(),
      addEventListener: vi.fn((event: string, cb: () => void) => {
        const list = listeners.get(event) ?? [];
        list.push(cb);
        listeners.set(event, list);
      }),
    };

    const AudioMock = vi.fn(function (src?: string) {
      mockAudio.src = src ?? '';
      return mockAudio;
    });

    vi.stubGlobal('window', {
      Audio: AudioMock,
      addEventListener: vi.fn((event: string, cb: () => void) => {
        const list = windowListeners.get(event) ?? [];
        list.push(cb);
        windowListeners.set(event, list);
      }),
      removeEventListener: vi.fn((event: string, cb: () => void) => {
        const list = windowListeners.get(event) ?? [];
        windowListeners.set(
          event,
          list.filter((fn) => fn !== cb),
        );
      }),
    });

    const storage = createMemoryStorage();
    const engine = createSoundEngine({
      storage,
      tracks: ['/audio/track1.mp3', '/audio/track2.mp3'],
    });

    engine.startMusic();
    expect(AudioMock).toHaveBeenCalledWith('/audio/track1.mp3');
    expect(mockAudio.play).toHaveBeenCalledTimes(1);

    // Let rejected autoplay promise attach user-gesture unlock listener
    await Promise.resolve();
    await Promise.resolve();
    expect(windowListeners.get('pointerdown')?.length).toBe(1);

    // First user click unlocks music
    windowListeners.get('pointerdown')?.[0]();
    expect(mockAudio.play).toHaveBeenCalledTimes(2);
    expect(mockAudio.volume).toBeGreaterThan(0);

    // Track end cycles to track 2
    listeners.get('ended')?.[0]();
    expect(mockAudio.src).toBe('/audio/track2.mp3');
    expect(mockAudio.play).toHaveBeenCalledTimes(3);

    // Mute pauses music; unmute resumes
    engine.setMuted(true);
    expect(mockAudio.pause).toHaveBeenCalledTimes(1);
    engine.setMuted(false);
    expect(mockAudio.play).toHaveBeenCalledTimes(4);

    // Zero music volume pauses; raising resumes
    engine.setMusicVolume(0);
    expect(mockAudio.pause).toHaveBeenCalledTimes(2);
    engine.setMusicVolume(0.5);
    expect(mockAudio.play).toHaveBeenCalledTimes(5);
    expect(mockAudio.volume).toBeGreaterThan(0);

    engine.stopMusic();
    expect(mockAudio.pause).toHaveBeenCalledTimes(3);
  });

  it('resumes suspended AudioContext and unlocks on pointerdown before synthesizing SFX', async () => {
    const windowListeners = new Map<string, Array<() => void>>();
    const { ctx } = createMockAudioContext();
    ctx.state = 'suspended';
    ctx.resume = vi.fn(async () => {
      ctx.state = 'running';
    });

    const AudioContextMock = vi.fn(function () {
      return ctx;
    });

    vi.stubGlobal('window', {
      AudioContext: AudioContextMock,
      addEventListener: vi.fn((event: string, cb: () => void) => {
        const list = windowListeners.get(event) ?? [];
        list.push(cb);
        windowListeners.set(event, list);
      }),
      removeEventListener: vi.fn((event: string, cb: () => void) => {
        const list = windowListeners.get(event) ?? [];
        windowListeners.set(
          event,
          list.filter((fn) => fn !== cb),
        );
      }),
    });

    const storage = createMemoryStorage();
    const engine = createSoundEngine({ storage });
    engine.play('diceRoll');

    expect(ctx.resume).toHaveBeenCalledTimes(1);
    expect(windowListeners.get('pointerdown')?.length).toBe(1);

    await Promise.resolve();
    await Promise.resolve();
    expect(ctx.createOscillator).toHaveBeenCalled();
  });

  it('falls back to PCM WAV HTMLAudioElement playback when AudioContext is absent or on Linux WebKitGTK', () => {
    const playedUrls: string[] = [];
    const mockAudio = {
      volume: 1,
      play: vi.fn(() => Promise.resolve()),
    };
    const AudioMock = vi.fn(function (src?: string) {
      if (src) playedUrls.push(src);
      return mockAudio;
    });

    vi.stubGlobal('window', { Audio: AudioMock });
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
    });
    const createObjectURL = vi.fn(() => 'blob:mock-wav-url');
    vi.stubGlobal('URL', { createObjectURL });

    const storage = createMemoryStorage();
    const engine = createSoundEngine({ storage });
    engine.play('uiClick');

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(AudioMock).toHaveBeenCalledWith('blob:mock-wav-url');
    expect(mockAudio.play).toHaveBeenCalledTimes(1);
    expect(playedUrls).toEqual(['blob:mock-wav-url']);
  });
});
