export interface SeededRng {
  /** Returns a float in [0, 1). */
  next(): number;
  /** Returns an integer in [0, max). */
  nextInt(max: number): number;
  /** Returns a new shuffled copy of arr (Fisher-Yates). */
  shuffle<T>(arr: readonly T[]): T[];
  /** Returns the current internal 32-bit unsigned PRNG state. */
  getState(): number;
}

/**
 * Creates a deterministic Mulberry32 PRNG from an integer seed.
 */
export function createRng(seed: number): SeededRng {
  let state = seed >>> 0;

  function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function nextInt(max: number): number {
    if (max <= 0) {
      throw new Error(`nextInt(max) requires max > 0, got ${max}`);
    }
    return Math.floor(next() * max);
  }

  function shuffle<T>(arr: readonly T[]): T[] {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = nextInt(i + 1);
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function getState(): number {
    return state >>> 0;
  }

  return { next, nextInt, shuffle, getState };
}
