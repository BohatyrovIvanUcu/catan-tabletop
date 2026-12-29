import { describe, expect, it } from 'vitest';
import { classifyViewport } from '../useMobileLandscape.ts';

describe('classifyViewport', () => {
  it('flags coarse-pointer phones in portrait orientation', () => {
    expect(classifyViewport(390, 844, true)).toEqual({
      isCoarsePointer: true,
      isPhone: true,
      isPhonePortrait: true,
      isPhoneLandscape: false,
    });
  });

  it('flags coarse-pointer phones in landscape orientation', () => {
    for (const [w, h] of [
      [667, 375],
      [844, 390],
      [915, 412],
    ]) {
      expect(classifyViewport(w, h, true)).toEqual({
        isCoarsePointer: true,
        isPhone: true,
        isPhonePortrait: false,
        isPhoneLandscape: true,
      });
    }
  });

  it('allows compact landscape DevTools emulation without coarse pointer', () => {
    expect(classifyViewport(844, 390, false)).toEqual({
      isCoarsePointer: false,
      isPhone: false,
      isPhonePortrait: false,
      isPhoneLandscape: true,
    });
  });

  it('flags high-DPI 21:9 Android phones as phone mode', () => {
    expect(classifyViewport(1150, 535, true)).toEqual({
      isCoarsePointer: true,
      isPhone: true,
      isPhonePortrait: false,
      isPhoneLandscape: true,
    });
    expect(classifyViewport(535, 1150, true)).toEqual({
      isCoarsePointer: true,
      isPhone: true,
      isPhonePortrait: true,
      isPhoneLandscape: false,
    });
  });

  it('does NOT flag tablets or desktops as phones', () => {
    expect(classifyViewport(744, 1133, true)).toEqual({
      isCoarsePointer: true,
      isPhone: false,
      isPhonePortrait: false,
      isPhoneLandscape: false,
    });
    expect(classifyViewport(768, 1024, true)).toEqual({
      isCoarsePointer: true,
      isPhone: false,
      isPhonePortrait: false,
      isPhoneLandscape: false,
    });
    expect(classifyViewport(1180, 820, true)).toEqual({
      isCoarsePointer: true,
      isPhone: false,
      isPhonePortrait: false,
      isPhoneLandscape: false,
    });
    expect(classifyViewport(1440, 900, false)).toEqual({
      isCoarsePointer: false,
      isPhone: false,
      isPhonePortrait: false,
      isPhoneLandscape: false,
    });
  });
});
