import { describe, expect, it } from 'vitest';
import { FULL_GRAPHICS, LITE_GRAPHICS, selectGraphicsProfile } from '../graphicsProfile.ts';

describe('selectGraphicsProfile', () => {
  it('keeps full quality for mouse-driven devices', () => {
    expect(selectGraphicsProfile('', false)).toBe(FULL_GRAPHICS);
  });

  it('uses the lite profile on touch devices', () => {
    expect(selectGraphicsProfile('?room=ABCD', true)).toBe(LITE_GRAPHICS);
  });

  it('lets the gfx URL parameter override detection', () => {
    expect(selectGraphicsProfile('?gfx=full', true)).toBe(FULL_GRAPHICS);
    expect(selectGraphicsProfile('?gfx=lite', false)).toBe(LITE_GRAPHICS);
  });
});
