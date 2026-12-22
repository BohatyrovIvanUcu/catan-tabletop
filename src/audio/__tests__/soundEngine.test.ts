import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSoundEngine, soundEngine } from '../soundEngine';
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
});
