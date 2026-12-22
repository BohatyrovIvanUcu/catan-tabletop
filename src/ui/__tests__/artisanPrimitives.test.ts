import { describe, expect, it } from 'vitest';
import { RESOURCE_TYPES } from '../../engine/types.ts';
import {
  DIE_PIP_COORDS,
  PLAYER_COLOR_STYLES,
  RESOURCE_SQUARE_COLORS,
} from '../ArtisanPrimitives.tsx';

describe('Cozy Artisan primitives data & contrast contracts', () => {
  it('maps player house colors to exact Cozy Artisan Design Book hex tokens', () => {
    expect(PLAYER_COLOR_STYLES.red.hex).toBe('#B82E26');
    expect(PLAYER_COLOR_STYLES.blue.hex).toBe('#235B91');
    expect(PLAYER_COLOR_STYLES.orange.hex).toBe('#C96A1B');
    expect(PLAYER_COLOR_STYLES.white.hex).toBe('#EDE5D5');
  });

  it('gives the White house a dark ink border for crisp contrast on warm parchment', () => {
    expect(PLAYER_COLOR_STYLES.white.border).toBe('#241912');
    expect(PLAYER_COLOR_STYLES.white.accentBar).not.toBe('#EDE5D5');
  });

  it('defines Design Book square resource colors for all five resources', () => {
    for (const res of RESOURCE_TYPES) {
      expect(RESOURCE_SQUARE_COLORS[res]).toBeDefined();
      expect(RESOURCE_SQUARE_COLORS[res].bg).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
    expect(RESOURCE_SQUARE_COLORS.lumber.bg).toBe('#263F32');
    expect(RESOURCE_SQUARE_COLORS.brick.bg).toBe('#8C231D');
    expect(RESOURCE_SQUARE_COLORS.wool.bg).toBe('#587D44');
    expect(RESOURCE_SQUARE_COLORS.grain.bg).toBe('#9C7222');
    expect(RESOURCE_SQUARE_COLORS.ore.bg).toBe('#4A525C');
  });

  it('provides valid pip layouts for all six die faces inside the safe interior bounds', () => {
    for (let face = 1; face <= 6; face++) {
      const pips = DIE_PIP_COORDS[face];
      expect(pips).toHaveLength(face);
      for (const [cx, cy] of pips) {
        expect(cx).toBeGreaterThanOrEqual(20);
        expect(cx).toBeLessThanOrEqual(80);
        expect(cy).toBeGreaterThanOrEqual(20);
        expect(cy).toBeLessThanOrEqual(80);
      }
    }
  });
});
