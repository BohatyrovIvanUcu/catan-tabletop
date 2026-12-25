import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as THREE from 'three';
import type { HarborType, ResourceType } from '../engine/types.ts';
import {
  DevCardStackFace,
  RESOURCE_VISUAL_THEMES,
  ResourceCardFace,
} from '../ui/ResourceCardArt.tsx';

const numberTokenCache = new Map<string, THREE.CanvasTexture>();
const harborSignCache = new Map<HarborType, THREE.CanvasTexture>();
const harborBannerCache = new Map<HarborType, THREE.CanvasTexture>();
const bankCardFaceCache = new Map<ResourceType | 'dev_card', THREE.CanvasTexture>();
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
  if (cardDeckSideCache) {
    cardDeckSideCache.dispose();
    cardDeckSideCache = null;
  }
}
