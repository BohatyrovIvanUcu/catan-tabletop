import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as THREE from 'three';
import type { HarborType, PlayerColor, ResourceType, WonderId } from '../engine/types.ts';
import {
  DevCardStackFace,
  RESOURCE_VISUAL_THEMES,
  ResourceCardFace,
  WonderCardFace,
} from '../ui/ResourceCardArt.tsx';

const numberTokenCache = new Map<string, THREE.CanvasTexture>();
const harborSignCache = new Map<HarborType, THREE.CanvasTexture>();
const harborBannerCache = new Map<HarborType, THREE.CanvasTexture>();
const bankCardFaceCache = new Map<ResourceType | 'dev_card', THREE.CanvasTexture>();
const wonderCardCache = new Map<WonderId, THREE.CanvasTexture>();
const seafarersChitCache = new Map<string, THREE.CanvasTexture>();
let cardDeckSideCache: THREE.CanvasTexture | null = null;

const HARBOR_BADGE_COLORS: Record<
  HarborType,
  { ring: string; squareBg: string; squareDark: string; accent: string }
> = {
  generic: {
    ring: '#235B91',
    squareBg: '#235B91',
    squareDark: '#173E66',
    accent: '#FAF1DE',
  },
  lumber: {
    ring: '#263F32',
    squareBg: '#263F32',
    squareDark: '#182A21',
    accent: '#FAF1DE',
  },
  brick: {
    ring: '#8C231D',
    squareBg: '#8C231D',
    squareDark: '#5E1510',
    accent: '#FAF1DE',
  },
  wool: {
    ring: '#587D44',
    squareBg: '#587D44',
    squareDark: '#3B562C',
    accent: '#FAF1DE',
  },
  grain: {
    ring: '#9C7222',
    squareBg: '#9C7222',
    squareDark: '#6E4E14',
    accent: '#FAF1DE',
  },
  ore: {
    ring: '#4A525C',
    squareBg: '#4A525C',
    squareDark: '#2F353D',
    accent: '#FAF1DE',
  },
};

function createCanvas(width = 512, height = width): HTMLCanvasElement | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  // Keep the pixels in system memory: tablet GPU drivers can drop GPU-backed
  // canvases, which turns number tokens and harbor signs into black discs.
  // The first getContext call fixes this for every later one.
  canvas.getContext('2d', { willReadFrequently: true });
  return canvas;
}

function finalizeTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates and caches a crisp 512x512 CanvasTexture for a Catan number token (2..12).
 * 6 and 8 are rendered in crimson (#B92B27); all other numbers in warm espresso (#2C221A).
 */
export function getNumberTokenTexture(value: number, isBlocked = false): THREE.CanvasTexture {
  const key = `${value}:${isBlocked ? 'blocked' : 'open'}`;
  const cached = numberTokenCache.get(key);
  if (cached) {
    return cached;
  }

  const size = 512;
  const canvas = createCanvas(size);
  if (!canvas) {
    return new THREE.CanvasTexture(new Uint8Array([244, 235, 218, 255]) as unknown as HTMLCanvasElement);
  }

  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.48;

  // Parchment ivory face with soft warm edge shading
  const grad = ctx.createRadialGradient(cx, cy - size * 0.06, size * 0.08, cx, cy, r);
  grad.addColorStop(0, '#FBF5E9');
  grad.addColorStop(0.78, '#F1E5CE');
  grad.addColorStop(1, '#DFCEAE');

  ctx.clearRect(0, 0, size, size);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Inner decorative ring (turns crimson when blocked by robber)
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.43, 0, Math.PI * 2);
  ctx.lineWidth = isBlocked ? 14 : 6;
  ctx.strokeStyle = isBlocked ? 'rgba(185, 43, 39, 0.85)' : 'rgba(148, 118, 80, 0.45)';
  ctx.stroke();

  const isRed = value === 6 || value === 8;
  const ink = isRed ? '#C02D27' : '#261E18';

  // Large centered numeral without probability dots for effortless readability
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = value >= 10 ? 256 : 292;
  ctx.font = `900 ${fontSize}px "Georgia", "Times New Roman", serif`;
  ctx.fillText(String(value), cx, cy + 10);

  const tex = finalizeTexture(canvas);
  numberTokenCache.set(key, tex);
  return tex;
}

function drawHarborIcon(
  ctx: CanvasRenderingContext2D,
  harborType: HarborType,
  cx: number,
  cy: number,
  accent: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (harborType) {
    case 'generic': {
      // Cozy Artisan gilded compass ring + crisp parchment '?' emblem
      ctx.strokeStyle = 'rgba(232, 190, 107, 0.55)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.strokeStyle = '#241912';
      ctx.lineWidth = 6;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 88px "Cormorant Garamond", "Georgia", serif';
      ctx.strokeText('?', 0, 5);
      ctx.fillText('?', 0, 5);
      break;
    }

    case 'lumber': {
      // Layered pine tree with dark ink contour
      ctx.fillStyle = '#8C5830';
      ctx.strokeStyle = '#241912';
      ctx.lineWidth = 5;
      ctx.fillRect(-10, 26, 20, 24);
      ctx.strokeRect(-10, 26, 20, 24);

      ctx.fillStyle = '#4F8B5D';
      const layers = [
        { y: -50, w: 28, h: 36 },
        { y: -28, w: 40, h: 38 },
        { y: -4, w: 50, h: 38 },
      ];
      for (const l of layers) {
        ctx.beginPath();
        ctx.moveTo(0, l.y);
        ctx.lineTo(l.w, l.y + l.h);
        ctx.lineTo(-l.w, l.y + l.h);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'brick': {
      // Running-bond terracotta clay bricks with dark ink contour
      ctx.fillStyle = '#D9724C';
      ctx.strokeStyle = '#241912';
      ctx.lineWidth = 5;
      const bh = 21;
      const rows = [
        [-44, -33, 40],
        [4, -33, 40],
        [-21, -8, 42],
        [-44, 17, 40],
        [4, 17, 40],
      ] as const;
      for (const [x, y, w] of rows) {
        ctx.beginPath();
        ctx.roundRect(x, y, w, bh, 3);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'wool': {
      // Warm cream fleece silhouette with dark ink outline
      ctx.fillStyle = '#FAF1DE';
      ctx.strokeStyle = '#241912';
      ctx.lineWidth = 5;
      // Legs behind fleece
      ctx.fillStyle = '#241912';
      ctx.fillRect(-20, 24, 9, 20);
      ctx.fillRect(12, 24, 9, 20);

      ctx.fillStyle = '#FAF1DE';
      const puffs: Array<[number, number, number]> = [
        [-22, -4, 20],
        [0, -14, 23],
        [22, -2, 20],
        [-12, 12, 19],
        [14, 12, 19],
      ];
      for (const [px, py, pr] of puffs) {
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Face
      ctx.fillStyle = '#241912';
      ctx.beginPath();
      ctx.ellipse(-34, 4, 14, 11, -0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'grain': {
      // Golden wheat sheaf with dark ink contour
      ctx.strokeStyle = '#241912';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(0, 48);
      ctx.lineTo(0, -38);
      ctx.stroke();

      ctx.strokeStyle = '#E8BE6B';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 48);
      ctx.lineTo(0, -38);
      ctx.stroke();

      ctx.fillStyle = '#E8BE6B';
      ctx.strokeStyle = '#241912';
      ctx.lineWidth = 4.5;
      for (let i = 0; i < 4; i++) {
        const y = 18 - i * 17;
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(side * 15, y);
          ctx.rotate(side * 0.45);
          ctx.beginPath();
          ctx.ellipse(0, 0, 9, 15, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
      break;
    }

    case 'ore': {
      // Faceted alpine ore peaks with dark ink contour
      ctx.fillStyle = '#8B97A4';
      ctx.strokeStyle = '#241912';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-48, 38);
      ctx.lineTo(-12, -32);
      ctx.lineTo(14, 38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#B5C0CC';
      ctx.beginPath();
      ctx.moveTo(-8, 38);
      ctx.lineTo(22, -44);
      ctx.lineTo(50, 38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Parchment mineral glint
      ctx.fillStyle = '#FAF1DE';
      ctx.beginPath();
      ctx.moveTo(22, -44);
      ctx.lineTo(11, -12);
      ctx.lineTo(23, -5);
      ctx.lineTo(34, -14);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

/**
 * Generates and caches a crisp 512x512 Cozy Artisan CanvasTexture for harbor_pier.glb's circular quay medallion.
 */
export function getHarborSignTexture(harborType: HarborType): THREE.CanvasTexture {
  const cached = harborSignCache.get(harborType);
  if (cached) {
    return cached;
  }

  const size = 512;
  const canvas = createCanvas(size);
  if (!canvas) {
    return new THREE.CanvasTexture(new Uint8Array([250, 241, 222, 255]) as unknown as HTMLCanvasElement);
  }

  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const palette = HARBOR_BADGE_COLORS[harborType];

  ctx.clearRect(0, 0, size, size);

  // Outer dark forest rim
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fillStyle = '#1B2E24';
  ctx.fill();

  // Antique gold outer stroke
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.46, 0, Math.PI * 2);
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#C8963E';
  ctx.stroke();

  // Warm parchment interior disc
  const parchGrad = ctx.createRadialGradient(cx, cy - 30, 30, cx, cy, size * 0.41);
  parchGrad.addColorStop(0, '#FAF1DE');
  parchGrad.addColorStop(1, '#EFE0C4');
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.41, 0, Math.PI * 2);
  ctx.fillStyle = parchGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.41, 0, Math.PI * 2);
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(200, 150, 62, 0.78)';
  ctx.stroke();

  // Centered colored resource square at top half
  const sqSize = 152;
  const sqX = cx - sqSize / 2;
  const sqY = cy - 146;
  const sqGrad = ctx.createLinearGradient(sqX, sqY, sqX, sqY + sqSize);
  sqGrad.addColorStop(0, palette.squareBg);
  sqGrad.addColorStop(1, palette.squareDark);

  ctx.beginPath();
  ctx.roundRect(sqX, sqY, sqSize, sqSize, 12);
  ctx.fillStyle = sqGrad;
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#241912';
  ctx.stroke();

  ctx.save();
  ctx.translate(cx, sqY + sqSize / 2);
  ctx.scale(1.06, 1.06);
  drawHarborIcon(ctx, harborType, 0, 0, palette.accent);
  ctx.restore();

  // Rectangular Cozy Artisan forest + gold rate plaque at bottom
  const rateText = harborType === 'generic' ? '3:1' : '2:1';
  ctx.fillStyle = '#1B2E24';
  ctx.beginPath();
  ctx.roundRect(cx - 110, cy + 44, 220, 102, 10);
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#C8963E';
  ctx.stroke();

  ctx.fillStyle = '#E8BE6B';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 80px "Source Code Pro", "Georgia", monospace';
  ctx.fillText(rateText, cx, cy + 98);

  const tex = finalizeTexture(canvas);
  harborSignCache.set(harborType, tex);
  return tex;
}

/**
 * High-contrast 512x256 Cozy Artisan double-framed billboard plaque:
 * dark forest tapestry outer frame + antique gold border + warm parchment card +
 * ink-outlined resource square + crisp 2:1 / 3:1 trade rate.
 */
export function getHarborBannerTexture(harborType: HarborType): THREE.CanvasTexture {
  const cached = harborBannerCache.get(harborType);
  if (cached) {
    return cached;
  }

  const width = 512;
  const height = 256;
  const canvas = createCanvas(width, height);
  if (!canvas) {
    return new THREE.CanvasTexture(new Uint8Array([250, 241, 222, 255]) as unknown as HTMLCanvasElement);
  }

  const ctx = canvas.getContext('2d')!;
  const palette = HARBOR_BADGE_COLORS[harborType];

  ctx.clearRect(0, 0, width, height);

  // Outer Forest Tapestry Frame with warm tabletop drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(18, 12, 8, 0.48)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 8;

  const forestGrad = ctx.createLinearGradient(0, 18, 0, height - 22);
  forestGrad.addColorStop(0, '#1B2E24');
  forestGrad.addColorStop(1, '#14231B');

  ctx.beginPath();
  ctx.roundRect(14, 18, width - 28, height - 42, 18);
  ctx.fillStyle = forestGrad;
  ctx.fill();
  ctx.restore();

  // Antique gold outer frame border
  ctx.beginPath();
  ctx.roundRect(14, 18, width - 28, height - 42, 18);
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#C8963E';
  ctx.stroke();

  // Subtle top bevel highlight inside gold frame
  ctx.beginPath();
  ctx.moveTo(32, 24);
  ctx.lineTo(width - 32, 24);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(232, 190, 107, 0.55)';
  ctx.stroke();

  // Inner Warm Parchment Plaque
  const parchGrad = ctx.createLinearGradient(0, 38, 0, height - 42);
  parchGrad.addColorStop(0, '#FAF1DE');
  parchGrad.addColorStop(1, '#EFE0C4');

  ctx.beginPath();
  ctx.roundRect(34, 38, width - 68, height - 82, 10);
  ctx.fillStyle = parchGrad;
  ctx.fill();

  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(200, 150, 62, 0.85)';
  ctx.stroke();

  // Left Colored Resource Square (Cozy Artisan ink-outlined icon tile)
  const sqX = 56;
  const sqY = 58;
  const sqSize = 132;
  const sqGrad = ctx.createLinearGradient(sqX, sqY, sqX, sqY + sqSize);
  sqGrad.addColorStop(0, palette.squareBg);
  sqGrad.addColorStop(1, palette.squareDark);

  ctx.beginPath();
  ctx.roundRect(sqX, sqY, sqSize, sqSize, 8);
  ctx.fillStyle = sqGrad;
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = '#241912';
  ctx.stroke();

  // Subtle brass corner inset inside resource square
  ctx.beginPath();
  ctx.roundRect(sqX + 6, sqY + 6, sqSize - 12, sqSize - 12, 4);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(232, 190, 107, 0.35)';
  ctx.stroke();

  // Draw centered harbor icon inside square
  ctx.save();
  ctx.translate(sqX + sqSize / 2, sqY + sqSize / 2);
  ctx.scale(0.96, 0.96);
  drawHarborIcon(ctx, harborType, 0, 0, palette.accent);
  ctx.restore();

  // Vertical antique gold hairline separator
  ctx.beginPath();
  ctx.moveTo(212, 62);
  ctx.lineTo(212, 186);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(200, 150, 62, 0.55)';
  ctx.stroke();

  // Right Crisp Ink Rate Numerals (2:1 or 3:1)
  const rateText = harborType === 'generic' ? '3:1' : '2:1';
  ctx.save();
  ctx.fillStyle = '#241912';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 116px "Source Code Pro", "Georgia", monospace';
  ctx.fillText(rateText, 342, 128);
  ctx.restore();

  const tex = finalizeTexture(canvas);
  harborBannerCache.set(harborType, tex);
  return tex;
}

export function getResourceBadgeColor(resource: ResourceType): string {
  return HARBOR_BADGE_COLORS[resource].ring;
}

function renderCardFaceSvg(
  kind: ResourceType | 'dev_card',
  width: number,
  height: number,
): string {
  const raw = renderToStaticMarkup(
    kind === 'dev_card'
      ? React.createElement(DevCardStackFace, {})
      : React.createElement(ResourceCardFace, { resource: kind }),
  );
  // React 19 useId() can emit ':' or '«»' characters; sanitize consistently so
  // gradient references work reliably when loaded via SVG data URLs.
  const idMap = new Map<string, string>();
  const sanitizeId = (orig: string): string => {
    const existing = idMap.get(orig);
    if (existing) return existing;
    const clean = `bank-${kind}-${idMap.size}-${orig.replace(/[^A-Za-z0-9_-]/g, '')}`;
    idMap.set(orig, clean);
    return clean;
  };
  const withSafeIds = raw
    .replace(/id="([^"]+)"/g, (_, orig: string) => `id="${sanitizeId(orig)}"`)
    .replace(/url\(#([^)]+)\)/g, (_, orig: string) => `url(#${sanitizeId(orig)})`);
  return withSafeIds.replace(
    '<svg ',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" `,
  );
}

export function getBankCardFaceTexture(kind: ResourceType | 'dev_card'): THREE.CanvasTexture {
  const cached = bankCardFaceCache.get(kind);
  if (cached) {
    return cached;
  }

  const w = 512;
  const h = 656;
  const canvas = createCanvas(w, h);
  if (!canvas) {
    return new THREE.CanvasTexture(
      new Uint8Array([250, 241, 222, 255]) as unknown as HTMLCanvasElement,
    );
  }

  const ctx = canvas.getContext('2d')!;
  const pad = 24;
  const innerW = w - pad * 2;
  const innerH = h - pad * 2;

  // Ivory cardstock outer body
  ctx.fillStyle = '#FAF1DE';
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, 36);
  ctx.fill();

  // Outer subtle dark ink edge
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(36, 25, 18, 0.34)';
  ctx.beginPath();
  ctx.roundRect(3, 3, w - 6, h - 6, 33);
  ctx.stroke();

  // Immediate fallback fill while the SVG rasterizes asynchronously
  const fallbackFill =
    kind === 'dev_card' ? '#2E4263' : RESOURCE_VISUAL_THEMES[kind].bgMid;
  ctx.fillStyle = fallbackFill;
  ctx.beginPath();
  ctx.roundRect(pad, pad, innerW, innerH, 22);
  ctx.fill();

  const tex = finalizeTexture(canvas);
  bankCardFaceCache.set(kind, tex);

  if (typeof Image !== 'undefined') {
    const svg = renderCardFaceSvg(kind, innerW, innerH);
    const img = new Image();
    img.onload = () => {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(pad, pad, innerW, innerH, 22);
      ctx.clip();
      ctx.drawImage(img, pad, pad, innerW, innerH);
      ctx.restore();

      // Subtle inner ink contour separating art face from ivory cardstock border
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(36, 25, 18, 0.28)';
      ctx.beginPath();
      ctx.roundRect(pad, pad, innerW, innerH, 22);
      ctx.stroke();

      tex.needsUpdate = true;
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  return tex;
}

export function getCardDeckSideTexture(): THREE.CanvasTexture {
  if (cardDeckSideCache) {
    return cardDeckSideCache;
  }

  const w = 64;
  const h = 128;
  const canvas = createCanvas(w, h);
  if (!canvas) {
    return new THREE.CanvasTexture(
      new Uint8Array([238, 226, 202, 255]) as unknown as HTMLCanvasElement,
    );
  }

  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#F4E8D1';
  ctx.fillRect(0, 0, w, h);

  // Stacked cardstock horizontal edge lines
  for (let y = 0; y < h; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? '#E3D3B3' : '#EFE1C6';
    ctx.fillRect(0, y, w, 2);
    ctx.fillStyle = 'rgba(92, 73, 58, 0.22)';
    ctx.fillRect(0, y + 2, w, 1);
  }

  const tex = finalizeTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  cardDeckSideCache = tex;
  return tex;
}

export type SeafarersChitKind =
  | 'vp'
  | 'cloth'
  | 'dev_card'
  | 'harbor'
  | 'great_wall'
  | 'great_bridge'
  | 'lighthouse'
  | 'forbidden';

const PLAYER_CLAIM_HEX: Record<PlayerColor, string> = {
  red: '#B82E26',
  blue: '#235B91',
  orange: '#C96A1B',
  white: '#EDE5D5',
  green: '#2A6B4A',
  purple: '#6F3C8A',
};

/**
 * Generates and caches a crisp Cozy Artisan medallion texture for Seafarers tabletop chits.
 */
export function getSeafarersChitTexture(
  kind: SeafarersChitKind,
  playerColor?: PlayerColor,
): THREE.CanvasTexture {
  const key = playerColor ? `${kind}:${playerColor}` : kind;
  const cached = seafarersChitCache.get(key);
  if (cached) return cached;

  const size = 512;
  const canvas = createCanvas(size);
  if (!canvas) {
    return new THREE.CanvasTexture(new Uint8Array([250, 241, 222, 255]) as unknown as HTMLCanvasElement);
  }

  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fillStyle = kind === 'forbidden' ? '#8C231D' : '#1B2E24';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.44, 0, Math.PI * 2);
  ctx.fillStyle = playerColor
    ? PLAYER_CLAIM_HEX[playerColor]
    : kind === 'cloth'
      ? '#6E3B7E'
      : kind === 'dev_card'
        ? '#8C231D'
        : kind === 'harbor'
          ? '#235B91'
          : kind === 'great_wall' || kind === 'great_bridge'
            ? '#263F32'
            : kind === 'lighthouse'
              ? '#16314A'
              : kind === 'forbidden'
                ? '#8C231D'
                : '#FAF1DE';
  ctx.fill();

  ctx.lineWidth = 14;
  ctx.strokeStyle = '#C8963E';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (kind === 'vp') {
    ctx.fillStyle = '#1B2E24';
    ctx.font = '900 264px "PT Sans", "Source Code Pro", sans-serif';
    ctx.fillText('+1', cx - 6, cy + 12);
  } else {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(2, 2);
    ctx.translate(-128, -128);
    const sCx = 128;
    const sCy = 128;
    switch (kind) {
      case 'cloth': {
        // Rich deep plum backdrop gradient for high contrast
        const bgGrad = ctx.createRadialGradient(sCx - 12, sCy - 18, 12, sCx, sCy, 96);
        bgGrad.addColorStop(0, '#7F4494');
        bgGrad.addColorStop(1, '#49215A');
        ctx.fillStyle = bgGrad;
        ctx.beginPath();
        ctx.arc(sCx, sCy, 92, 0, Math.PI * 2);
        ctx.fill();

        // Stylized rolled bolt of woven silk/cloth with draped tail & golden fringe
        ctx.save();
        ctx.translate(sCx, sCy - 2);
        ctx.rotate(-0.28);

        // Draped ribbon tail unfurling downward in an S-wave
        const tailGrad = ctx.createLinearGradient(-44, 0, 26, 62);
        tailGrad.addColorStop(0, '#E8D2A6');
        tailGrad.addColorStop(0.55, '#FAF1DE');
        tailGrad.addColorStop(1, '#DFC48F');
        ctx.fillStyle = tailGrad;
        ctx.beginPath();
        ctx.moveTo(-40, 2);
        ctx.quadraticCurveTo(-50, 28, -32, 48);
        ctx.quadraticCurveTo(-4, 58, 22, 42);
        ctx.quadraticCurveTo(32, 26, 20, 4);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#241912';
        ctx.lineWidth = 4;
        ctx.stroke();

        // Crimson & gold woven stripe along draped tail
        ctx.strokeStyle = '#9E2A22';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(-36, 26);
        ctx.quadraticCurveTo(-10, 36, 22, 22);
        ctx.stroke();
        ctx.strokeStyle = '#D6A03E';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-34, 34);
        ctx.quadraticCurveTo(-8, 44, 21, 30);
        ctx.stroke();

        // 5 short golden fringe tassels along bottom hem
        ctx.strokeStyle = '#E8BE6B';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        for (let i = -2; i <= 2; i++) {
          const fx = -5 + i * 10;
          const fy = 47 + Math.abs(i) * -1.8;
          ctx.beginPath();
          ctx.moveTo(fx, fy);
          ctx.lineTo(fx + 1, fy + 10);
          ctx.stroke();
        }

        // Cylindrical cloth roll body
        const rollGrad = ctx.createLinearGradient(0, -34, 0, 12);
        rollGrad.addColorStop(0, '#FAF1DE');
        rollGrad.addColorStop(0.65, '#F0DFBA');
        rollGrad.addColorStop(1, '#CFAF78');
        ctx.fillStyle = rollGrad;
        ctx.beginPath();
        ctx.moveTo(-50, -32);
        ctx.lineTo(34, -32);
        ctx.lineTo(34, 12);
        ctx.lineTo(-50, 12);
        ctx.ellipse(-50, -10, 13, 22, 0, Math.PI / 2, (3 * Math.PI) / 2);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#241912';
        ctx.lineWidth = 4;
        ctx.stroke();

        // Two rich decorative woven bands around the roll
        ctx.fillStyle = '#9E2A22';
        ctx.fillRect(-30, -31, 10, 42);
        ctx.fillRect(0, -31, 8, 42);
        ctx.fillStyle = '#D6A03E';
        ctx.fillRect(-20, -31, 4, 42);
        ctx.fillRect(8, -31, 4, 42);

        // Spiral rolled end face on the right
        ctx.fillStyle = '#EBD7B0';
        ctx.beginPath();
        ctx.ellipse(34, -10, 14, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#241912';
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.strokeStyle = '#7A4C2A';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 4.4; a += 0.25) {
          const r = 1.6 + a * 0.85;
          const sx = 34 + Math.cos(a) * r * 0.65;
          const sy = -10 + Math.sin(a) * r * 1.05;
          if (a === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();

        ctx.restore();
        break;
      }
      case 'dev_card':
        ctx.fillStyle = '#E8BE6B';
        ctx.font = '900 116px "Cormorant Garamond", "Georgia", serif';
        ctx.fillText('?', sCx, sCy + 6);
        break;
      case 'harbor':
        ctx.strokeStyle = '#FAF1DE';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(sCx, sCy - 36, 16, 0, Math.PI * 2);
        ctx.moveTo(sCx, sCy - 20);
        ctx.lineTo(sCx, sCy + 44);
        ctx.moveTo(sCx - 28, sCy + 4);
        ctx.lineTo(sCx + 28, sCy + 4);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sCx, sCy + 10, 42, 0.2 * Math.PI, 0.8 * Math.PI);
        ctx.stroke();
        break;
      case 'great_wall':
        ctx.fillStyle = '#E8BE6B';
        ctx.fillRect(sCx - 52, sCy - 4, 104, 48);
        ctx.fillRect(sCx - 52, sCy - 26, 24, 24);
        ctx.fillRect(sCx - 12, sCy - 26, 24, 24);
        ctx.fillRect(sCx + 28, sCy - 26, 24, 24);
        break;
      case 'great_bridge':
        ctx.strokeStyle = '#E8BE6B';
        ctx.lineWidth = 12;
        ctx.beginPath();
        ctx.moveTo(sCx - 58, sCy + 28);
        ctx.quadraticCurveTo(sCx, sCy - 52, sCx + 58, sCy + 28);
        ctx.moveTo(sCx - 58, sCy - 2);
        ctx.lineTo(sCx + 58, sCy - 2);
        ctx.stroke();
        break;
      case 'lighthouse': {
        // Golden light beams sweeping left & right
        ctx.fillStyle = 'rgba(255, 224, 128, 0.34)';
        ctx.beginPath();
        ctx.moveTo(sCx, sCy - 24);
        ctx.lineTo(sCx - 76, sCy - 52);
        ctx.lineTo(sCx - 76, sCy - 2);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(sCx, sCy - 24);
        ctx.lineTo(sCx + 76, sCy - 52);
        ctx.lineTo(sCx + 76, sCy - 2);
        ctx.closePath();
        ctx.fill();
        // Tapered stone tower
        ctx.fillStyle = '#FAF1DE';
        ctx.beginPath();
        ctx.moveTo(sCx - 24, sCy + 48);
        ctx.lineTo(sCx - 14, sCy - 18);
        ctx.lineTo(sCx + 14, sCy - 18);
        ctx.lineTo(sCx + 24, sCy + 48);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#B82E26';
        ctx.fillRect(sCx - 19, sCy + 4, 38, 18);
        // Lantern room glow & dome cap
        ctx.fillStyle = '#FFE28A';
        ctx.fillRect(sCx - 12, sCy - 36, 24, 18);
        ctx.fillStyle = '#E8BE6B';
        ctx.beginPath();
        ctx.moveTo(sCx - 18, sCy - 36);
        ctx.lineTo(sCx, sCy - 58);
        ctx.lineTo(sCx + 18, sCy - 36);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'forbidden':
        ctx.fillStyle = '#FAF1DE';
        ctx.font = '900 132px "Cormorant Garamond", "Georgia", serif';
        ctx.fillText('!', sCx, sCy + 8);
        break;
    }
    ctx.restore();
  }

  const tex = finalizeTexture(canvas);
  seafarersChitCache.set(key, tex);
  return tex;
}

const WONDER_FALLBACK_COLORS: Record<WonderId, string> = {
  castle: '#5E1D1E',
  great_theater: '#472259',
  great_library: '#5E3818',
  monument: '#1C3459',
  great_wall: '#874818',
  great_bridge: '#184C54',
  lighthouse: '#16314A',
};

function renderWonderCardFaceSvg(id: WonderId, size: number): string {
  const raw = renderToStaticMarkup(React.createElement(WonderCardFace, { id }));
  const idMap = new Map<string, string>();
  const sanitizeId = (orig: string): string => {
    const existing = idMap.get(orig);
    if (existing) return existing;
    const clean = `wonder-${id}-${idMap.size}-${orig.replace(/[^A-Za-z0-9_-]/g, '')}`;
    idMap.set(orig, clean);
    return clean;
  };
  const withSafeIds = raw
    .replace(/id="([^"]+)"/g, (_, orig: string) => `id="${sanitizeId(orig)}"`)
    .replace(/url\(#([^)]+)\)/g, (_, orig: string) => `url(#${sanitizeId(orig)})`);
  return withSafeIds.replace(
    '<svg ',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" `,
  );
}

/**
 * Generates a crisp 512×640 portrait (4:5) tabletop card texture for a Wonder of Catan
 * combining the uncropped Cozy Artisan `WonderCardFace` art with a recessed 4-stage track
 * and an upper-right claim medallion matching the 3D token anchors.
 */
export function getWonderTabletopCardTexture(id: WonderId): THREE.CanvasTexture {
  const cached = wonderCardCache.get(id);
  if (cached) {
    return cached;
  }

  const w = 512;
  const h = 640;
  const canvas = createCanvas(w, h);
  if (!canvas) {
    return new THREE.CanvasTexture(
      new Uint8Array([250, 241, 222, 255]) as unknown as HTMLCanvasElement,
    );
  }

  const ctx = canvas.getContext('2d')!;

  const drawOverlayAndFrame = () => {
    // Bottom recessed 4-stage progress track aligned with 3D token positions:
    // local x = -0.457 + i * 0.304, local z = +0.717 on a 1.62×2.025 world card
    const trackY = 502;
    const trackH = 98;
    ctx.fillStyle = '#1B2E24';
    ctx.beginPath();
    ctx.roundRect(44, trackY, w - 88, trackH, 16);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#C8963E';
    ctx.stroke();

    const cellCentersX = [109, 207, 305, 403];
    const cellCy = 550;
    const cellSize = 78;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 34px "Source Code Pro", "Georgia", monospace';

    cellCentersX.forEach((cx, idx) => {
      const half = cellSize / 2;
      ctx.fillStyle = '#EFE0C4';
      ctx.beginPath();
      ctx.roundRect(cx - half, cellCy - half, cellSize, cellSize, 12);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#C8963E';
      ctx.stroke();

      ctx.fillStyle = '#5C493A';
      ctx.fillText(String(idx + 1), cx, cellCy + 2);
    });

    // Upper-right ornate claim medallion aligned with stage-0 token anchor (local +0.49, -0.655)
    const medX = 414;
    const medY = 110;
    ctx.save();
    ctx.fillStyle = 'rgba(27, 46, 36, 0.84)';
    ctx.beginPath();
    ctx.arc(medX, medY, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#E8BE6B';
    ctx.stroke();
    ctx.setLineDash([7, 6]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(232, 190, 107, 0.72)';
    ctx.beginPath();
    ctx.arc(medX, medY, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Outer double antique-gold bezel & corner pearl rivets
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#C8963E';
    ctx.beginPath();
    ctx.roundRect(14, 14, w - 28, h - 28, 28);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(232, 190, 107, 0.55)';
    ctx.beginPath();
    ctx.roundRect(26, 26, w - 52, h - 52, 20);
    ctx.stroke();

    for (const [rx, ry] of [
      [38, 38],
      [w - 38, 38],
      [38, h - 38],
      [w - 38, h - 38],
    ]) {
      ctx.fillStyle = '#E8BE6B';
      ctx.beginPath();
      ctx.arc(rx, ry, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  // Warm parchment cardstock base
  ctx.fillStyle = '#FAF1DE';
  ctx.beginPath();
  ctx.roundRect(0, 0, w, h, 32);
  ctx.fill();

  // Jewel-toned fallback fill while SVG rasterizes
  ctx.fillStyle = WONDER_FALLBACK_COLORS[id];
  ctx.beginPath();
  ctx.roundRect(22, 22, w - 44, 468, 20);
  ctx.fill();
  drawOverlayAndFrame();

  const tex = finalizeTexture(canvas);
  wonderCardCache.set(id, tex);

  if (typeof Image !== 'undefined') {
    const svg = renderWonderCardFaceSvg(id, 468);
    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = '#FAF1DE';
      ctx.beginPath();
      ctx.roundRect(0, 0, w, h, 32);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(22, 22, w - 44, 468, 20);
      ctx.clip();
      // Draw the full square Wonder illustration uncropped across the upper showcase window
      ctx.drawImage(img, 22, 22, 468, 468);
      ctx.restore();

      // Subtle gilded bottom divider under art window
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#C8963E';
      ctx.beginPath();
      ctx.roundRect(22, 22, w - 44, 468, 20);
      ctx.stroke();

      drawOverlayAndFrame();
      tex.needsUpdate = true;
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  return tex;
}

export function disposeSceneTextures(): void {
  for (const tex of numberTokenCache.values()) {
    tex.dispose();
  }
  numberTokenCache.clear();
  for (const tex of harborSignCache.values()) {
    tex.dispose();
  }
  harborSignCache.clear();
  for (const tex of harborBannerCache.values()) {
    tex.dispose();
  }
  harborBannerCache.clear();
  for (const tex of bankCardFaceCache.values()) {
    tex.dispose();
  }
  bankCardFaceCache.clear();
  for (const tex of wonderCardCache.values()) {
    tex.dispose();
  }
  wonderCardCache.clear();
  for (const tex of seafarersChitCache.values()) {
    tex.dispose();
  }
  seafarersChitCache.clear();
  if (cardDeckSideCache) {
    cardDeckSideCache.dispose();
    cardDeckSideCache = null;
  }
}
