import { useEffect, useState } from 'react';

export interface ViewportProfile {
  isCoarsePointer: boolean;
  isPhone: boolean;
  isPhonePortrait: boolean;
  isPhoneLandscape: boolean;
}

export function classifyViewport(
  width: number,
  height: number,
  isCoarsePointer: boolean,
): ViewportProfile {
  const minDim = Math.min(width, height);
  const isPhone = isCoarsePointer && minDim <= 600;
  const isCompactLandscape = width > height && height <= 560 && width <= 1300;
  const isPhonePortrait = isPhone && height >= width;
  const isPhoneLandscape = (isPhone && width > height) || isCompactLandscape;

  return {
    isCoarsePointer,
    isPhone,
    isPhonePortrait,
    isPhoneLandscape,
  };
}

function readViewportProfile(): ViewportProfile {
  if (typeof window === 'undefined') {
    return {
      isCoarsePointer: false,
      isPhone: false,
      isPhonePortrait: false,
      isPhoneLandscape: false,
    };
  }
  const isCoarsePointer =
    (typeof window.matchMedia === 'function' &&
      (window.matchMedia('(pointer: coarse)').matches ||
        window.matchMedia('(any-pointer: coarse)').matches)) ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
  return classifyViewport(window.innerWidth, window.innerHeight, isCoarsePointer);
}

export function isPhoneViewport(): boolean {
  const profile = readViewportProfile();
  return profile.isPhone || profile.isPhoneLandscape;
}

export function useViewportProfile(): ViewportProfile {
  const [profile, setProfile] = useState<ViewportProfile>(readViewportProfile);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const update = () => {
      const next = readViewportProfile();
      setProfile((prev) =>
        prev.isCoarsePointer === next.isCoarsePointer &&
        prev.isPhone === next.isPhone &&
        prev.isPhonePortrait === next.isPhonePortrait &&
        prev.isPhoneLandscape === next.isPhoneLandscape
          ? prev
          : next,
      );
    };

    const mql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;

    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    mql?.addEventListener?.('change', update);
    update();

    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      mql?.removeEventListener?.('change', update);
    };
  }, []);

  return profile;
}
