import * as THREE from 'three';
import { getNumberPips } from '../engine/boardGen.ts';
import type { HarborType, ResourceType } from '../engine/types.ts';

const numberTokenCache = new Map<string, THREE.CanvasTexture>();
const harborSignCache = new Map<HarborType, THREE.CanvasTexture>();
const harborBannerCache = new Map<HarborType, THREE.CanvasTexture>();

const HARBOR_BADGE_COLORS: Record<
  HarborType,
  { bg: string; ring: string; accent: string; pillFrom: string; pillTo: string }
> = {
  generic: {
    bg: '#FFFBF2',
    ring: '#24476B',
    accent: '#1D3A57',
    pillFrom: '#2F5B88',
    pillTo: '#1E3C5C',
  },
  lumber: {
    bg: '#F4FAF5',
    ring: '#2A6341',
    accent: '#1E4C31',
    pillFrom: '#2F6F49',
    pillTo: '#1E4C31',
  },
  brick: {
    bg: '#FFF4EE',
    ring: '#B85230',
    accent: '#8E3A1E',
    pillFrom: '#C95E38',
    pillTo: '#973E20',
  },
  wool: {
    bg: '#F5FBEE',
    ring: '#629834',
    accent: '#426B1F',
    pillFrom: '#76B242',
    pillTo: '#4F8226',
  },
  grain: {
    bg: '#FFF9E8',
    ring: '#C9901A',
    accent: '#91630A',
    pillFrom: '#E3AE2F',
    pillTo: '#B87F14',
  },
  ore: {
    bg: '#F3F6FA',
    ring: '#525E6E',
    accent: '#363F4B',
    pillFrom: '#677485',
    pillTo: '#444F5E',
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
  const ink = isRed ? '#B92B27' : '#2C221A';

  // Crisp numeral
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = value >= 10 ? 196 : 216;
  ctx.font = `800 ${fontSize}px "Georgia", "Times New Roman", serif`;
  ctx.fillText(String(value), cx, cy - 26);

  // Probability pips below the number
  const pips = getNumberPips(value);
  const pipRadius = 11.5;
  const pipSpacing = 33;
  const startX = cx - ((pips - 1) * pipSpacing) / 2;
  const pipY = cy + 114;

  for (let i = 0; i < pips; i++) {
    ctx.beginPath();
    ctx.arc(startX + i * pipSpacing, pipY, pipRadius, 0, Math.PI * 2);
    ctx.fillStyle = ink;
    ctx.fill();
  }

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

  switch (harborType) {
    case 'generic': {
      // Unmistakable classic Catan '?' emblem inside subtle compass ring
      ctx.strokeStyle = 'rgba(36, 71, 107, 0.25)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = accent;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 104px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.fillText('?', 0, 6);
      break;
    }

    case 'lumber': {
      // Layered pine tree
      ctx.fillStyle = '#2F6343';
      const layers = [
        { y: -56, w: 34, h: 42 },
        { y: -32, w: 48, h: 44 },
        { y: -6, w: 60, h: 46 },
      ];
      for (const l of layers) {
        ctx.beginPath();
        ctx.moveTo(0, l.y);
        ctx.lineTo(l.w, l.y + l.h);
        ctx.lineTo(-l.w, l.y + l.h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#6E4728';
      ctx.fillRect(-10, 38, 20, 26);
      break;
    }

    case 'brick': {
      // Running-bond brick stack
      ctx.fillStyle = '#B95F3C';
      const bw = 44;
      const bh = 22;
      const rows = [
        [-47, -34, 44],
        [3, -34, 44],
        [-22, -6, 44],
        [-47, 22, 44],
        [3, 22, 44],
      ] as const;
      for (const [x, y, w] of rows) {
        ctx.beginPath();
        ctx.roundRect(x, y, w || bw, bh, 4);
        ctx.fill();
      }
      break;
    }

    case 'wool': {
      // Cozy fluffy sheep silhouette
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#537D2A';
      ctx.lineWidth = 6;
      const puffs: Array<[number, number, number]> = [
        [-26, -6, 24],
        [0, -18, 28],
        [26, -4, 24],
        [-14, 14, 24],
        [16, 14, 24],
      ];
      for (const [px, py, pr] of puffs) {
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Face & legs
      ctx.fillStyle = '#2C221A';
      ctx.beginPath();
      ctx.ellipse(-38, 4, 16, 13, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-20, 32, 9, 20);
      ctx.fillRect(14, 32, 9, 20);
      break;
    }

    case 'grain': {
      // Golden wheat stalk
      ctx.strokeStyle = '#B8821B';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(0, 56);
      ctx.lineTo(0, -44);
      ctx.stroke();

      ctx.fillStyle = '#DFB448';
      ctx.strokeStyle = '#A87414';
      ctx.lineWidth = 4;
      for (let i = 0; i < 4; i++) {
        const y = 20 - i * 20;
        for (const side of [-1, 1]) {
          ctx.save();
          ctx.translate(side * 16, y);
          ctx.rotate(side * 0.45);
          ctx.beginPath();
          ctx.ellipse(0, 0, 10, 18, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
      break;
    }

    case 'ore': {
      // Faceted mountain / ore crystals
      ctx.fillStyle = '#6C7682';
      ctx.strokeStyle = '#3D4652';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-54, 42);
      ctx.lineTo(-14, -36);
      ctx.lineTo(14, 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#8994A1';
      ctx.beginPath();
      ctx.moveTo(-8, 42);
      ctx.lineTo(24, -48);
      ctx.lineTo(56, 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Snow/mineral facet highlight
      ctx.fillStyle = '#EBF0F5';
      ctx.beginPath();
      ctx.moveTo(24, -48);
      ctx.lineTo(11, -12);
      ctx.lineTo(25, -4);
      ctx.lineTo(37, -14);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

/**
 * Generates and caches a crisp 512x512 CanvasTexture for harbor_pier.glb's circular sign disc.
 */
export function getHarborSignTexture(harborType: HarborType): THREE.CanvasTexture {
  const cached = harborSignCache.get(harborType);
  if (cached) {
    return cached;
  }

  const size = 512;
  const canvas = createCanvas(size);
  if (!canvas) {
    return new THREE.CanvasTexture(new Uint8Array([247, 238, 219, 255]) as unknown as HTMLCanvasElement);
  }

  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const palette = HARBOR_BADGE_COLORS[harborType];

  ctx.clearRect(0, 0, size, size);

  // Outer medallion fill
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fillStyle = palette.bg;
  ctx.fill();

  // Crisp colored border ring
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.44, 0, Math.PI * 2);
  ctx.lineWidth = 22;
  ctx.strokeStyle = palette.ring;
  ctx.stroke();

  // Top icon
  drawHarborIcon(ctx, harborType, cx, cy - 68, palette.accent);

  // Rate pill / label at bottom
  const rateText = harborType === 'generic' ? '3:1' : '2:1';
  ctx.fillStyle = palette.ring;
  ctx.beginPath();
  ctx.roundRect(cx - 116, cy + 48, 232, 114, 57);
  ctx.fill();

  ctx.fillStyle = '#FFF9EE';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 84px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(rateText, cx, cy + 108);

  const tex = finalizeTexture(canvas);
  harborSignCache.set(harborType, tex);
  return tex;
}

/**
 * High-contrast 512x256 billboarded harbor sign banner (bold resource icon + large 2:1 / 3:1 rate)
 * so every port trade is readable at a single glance from both 45° and Top-Down cameras.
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
    return new THREE.CanvasTexture(new Uint8Array([247, 238, 219, 255]) as unknown as HTMLCanvasElement);
  }

  const ctx = canvas.getContext('2d')!;
  const palette = HARBOR_BADGE_COLORS[harborType];

  ctx.clearRect(0, 0, width, height);

  // Drop shadow under rounded pill
  ctx.save();
  ctx.shadowColor = 'rgba(20, 16, 12, 0.42)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 8;

  // Saturated resource-colored pill body
  const grad = ctx.createLinearGradient(20, 20, width - 20, height - 20);
  grad.addColorStop(0, palette.pillFrom);
  grad.addColorStop(1, palette.pillTo);

  ctx.beginPath();
  ctx.roundRect(18, 20, width - 36, height - 44, 106);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();

  // Crisp warm cream outer border
  ctx.beginPath();
  ctx.roundRect(18, 20, width - 36, height - 44, 106);
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#FFF9EE';
  ctx.stroke();

  // Left cream circular icon medallion
  const iconCx = 132;
  const iconCy = 126;
  ctx.beginPath();
  ctx.arc(iconCx, iconCy, 82, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFBF2';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(44, 36, 30, 0.16)';
  ctx.stroke();

  // Draw bold centered harbor emblem inside left medallion
  ctx.save();
  ctx.translate(iconCx, iconCy);
  ctx.scale(1.06, 1.06);
  drawHarborIcon(ctx, harborType, 0, 0, palette.accent);
  ctx.restore();

  // Right bold trade ratio text (2:1 or 3:1)
  const rateText = harborType === 'generic' ? '3:1' : '2:1';
  ctx.save();
  ctx.shadowColor = 'rgba(20, 14, 10, 0.45)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#FFFBF2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 124px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(rateText, 344, 131);
  ctx.restore();

  const tex = finalizeTexture(canvas);
  harborBannerCache.set(harborType, tex);
  return tex;
}

export function getResourceBadgeColor(resource: ResourceType): string {
  return HARBOR_BADGE_COLORS[resource].ring;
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
}
