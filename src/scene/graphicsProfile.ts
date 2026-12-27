/**
 * WebGL quality profile. Tablets and phones get a lighter one: mobile GPU drivers
 * (and in-app browsers such as Telegram's) can corrupt the frame into horizontal
 * stripes under the memory load of a high-DPR multisampled canvas.
 *
 * `?gfx=lite` or `?gfx=full` in the URL overrides detection for troubleshooting.
 */
export interface GraphicsProfile {
  dpr: [number, number];
  antialias: boolean;
  shadows: boolean;
  shadowMapSize: number;
}

export const FULL_GRAPHICS: GraphicsProfile = {
  dpr: [1, 2],
  antialias: true,
  shadows: true,
  shadowMapSize: 2048,
};

export const LITE_GRAPHICS: GraphicsProfile = {
  dpr: [1, 1],
  antialias: false,
  shadows: false,
  shadowMapSize: 1024,
};

export function selectGraphicsProfile(
  search: string,
  coarsePointer: boolean,
): GraphicsProfile {
  const override = new URLSearchParams(search).get('gfx');
  if (override === 'lite') return LITE_GRAPHICS;
  if (override === 'full') return FULL_GRAPHICS;
  return coarsePointer ? LITE_GRAPHICS : FULL_GRAPHICS;
}

export function detectGraphicsProfile(): GraphicsProfile {
  if (typeof window === 'undefined') return FULL_GRAPHICS;
  return selectGraphicsProfile(
    window.location.search,
    window.matchMedia?.('(pointer: coarse)').matches ?? false,
  );
}
