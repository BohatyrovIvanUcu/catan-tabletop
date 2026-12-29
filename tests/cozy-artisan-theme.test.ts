import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

describe('Cozy Artisan offline typography & CSS design tokens', () => {
  it('does not load external Google Fonts in index.html', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    expect(html).not.toContain('fonts.googleapis.com');
    expect(html).not.toContain('fonts.gstatic.com');
  });

  it('imports bundled offline @fontsource fonts in src/main.tsx', () => {
    const mainTsx = fs.readFileSync(path.join(ROOT, 'src/main.tsx'), 'utf8');
    expect(mainTsx).toContain('@fontsource/cormorant-garamond');
    expect(mainTsx).toContain('@fontsource/pt-sans');
    expect(mainTsx).toContain('@fontsource/source-code-pro');
  });

  it('defines all Cozy Artisan color, font, spacing, tapestry, bevel, scrollbar, and slider tokens in src/index.css', () => {
    const css = fs.readFileSync(path.join(ROOT, 'src/index.css'), 'utf8');

    const requiredTokens = [
      '--color-vellum: #FAF1DE',
      '--color-vellum-deep: #EFE0C4',
      '--color-forest: #1B2E24',
      '--color-forest-mid: #263F32',
      '--color-walnut: #2E1F16',
      '--color-ink: #241912',
      '--color-ink-soft: #5C493A',
      '--color-gold: #C8963E',
      '--color-gold-bright: #E8BE6B',
      '--color-gold-ink: #241704',
      '--color-crimson: #8C231D',
      '--color-crimson-bright: #A8322B',
      '--color-player-red: #B82E26',
      '--color-player-blue: #235B91',
      '--color-player-orange: #C96A1B',
      '--color-player-white: #EDE5D5',
      '--color-res-sheep: #587D44',
      '--color-res-wheat: #9C7222',
      '--color-res-ore: #4A525C',
      '--font-headline:',
      '--font-body:',
      '--font-mono:',
      ":root[data-ui-scale='large']",
      '.bg-parchment-tapestry',
      '/patterns/cozy_parchment_pattern.webp',
      '.bg-forest-tapestry',
      '/patterns/cozy_forest_pattern.webp',
      '.bevel-gold',
      '.bevel-vellum',
      '.artisan-btn-crimson',
      '.artisan-btn-vellum',
      '.artisan-btn-forest',
      '.artisan-scroll',
      'scrollbar-color:',
      '@supports not (scrollbar-color: auto)',
      '.artisan-range',
      '::-webkit-slider-thumb',
      '::-moz-range-thumb',
    ];

    for (const token of requiredTokens) {
      expect(css, `src/index.css missing ${token}`).toContain(token);
    }
  });

  it('removes all legacy .paper-* styles and avoids white #FFFFFF backgrounds across redesigned UI files', () => {
    const css = fs.readFileSync(path.join(ROOT, 'src/index.css'), 'utf8');
    const legacyTokens = [
      'paper-glass',
      'paper-modal',
      'paper-pill',
      'paper-btn-',
      'paper-scroll',
      'paper-range',
    ];
    for (const token of legacyTokens) {
      expect(css, `src/index.css still defines legacy ${token}`).not.toContain(token);
    }

    const uiDir = path.join(ROOT, 'src/ui');
    const uiFiles = fs
      .readdirSync(uiDir)
      .filter((f) => f.endsWith('.tsx') && f !== 'ResourceCardArt.tsx');

    for (const file of uiFiles) {
      const content = fs.readFileSync(path.join(uiDir, file), 'utf8');
      for (const token of legacyTokens) {
        expect(content, `${file} still references legacy ${token}`).not.toContain(token);
      }
      expect(content, `${file} should not use bg-white`).not.toMatch(/\bbg-white\b/);
      expect(content, `${file} should not use #FFFFFF`).not.toMatch(/#ffffff/i);
    }
  });

  it('layers Cozy Artisan component utilities under @layer components so Tailwind utilities can override them', () => {
    const css = fs.readFileSync(path.join(ROOT, 'src/index.css'), 'utf8');
    const layerIdx = css.indexOf('@layer components {');
    const btnVellumIdx = css.indexOf('.artisan-btn-vellum {');
    const parchmentIdx = css.indexOf('.bg-parchment-tapestry {');

    expect(layerIdx).toBeGreaterThan(-1);
    expect(parchmentIdx).toBeGreaterThan(layerIdx);
    expect(btnVellumIdx).toBeGreaterThan(layerIdx);
  });

  it('provides high-contrast adaptive :focus-visible rings on parchment and dark forest surfaces', () => {
    const css = fs.readFileSync(path.join(ROOT, 'src/index.css'), 'utf8');
    expect(css).toContain('--artisan-focus-ring: #8C231D');
    expect(css).toContain('--artisan-focus-ring: #E8BE6B');
    expect(css).toContain('outline: 2px solid var(--artisan-focus-ring');

    const uiDir = path.join(ROOT, 'src/ui');
    for (const file of fs.readdirSync(uiDir).filter((f) => f.endsWith('.tsx'))) {
      const content = fs.readFileSync(path.join(uiDir, file), 'utf8');
      expect(
        content,
        `${file} should not use low-contrast focus-visible:outline-gold on parchment`,
      ).not.toMatch(/focus-visible:outline-gold(?!-bright)\b/);
    }
  });

  it('positions Island Chronicle below a 2-line phase banner and keeps all modals scroll-safe', () => {
    const chronicle = fs.readFileSync(
      path.join(ROOT, 'src/ui/EventFeedAndCostCard.tsx'),
      'utf8',
    );
    const app = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
    expect(chronicle).not.toContain('top-[3.75rem]');
    expect(chronicle).not.toContain('top-[4.15rem]');
    expect(app).toContain('top-[5.2rem]');
    expect(chronicle).not.toMatch(/\bfixed\b/);

    const turnOrder = fs.readFileSync(
      path.join(ROOT, 'src/ui/TurnOrderIntro.tsx'),
      'utf8',
    );
    expect(turnOrder).toContain('artisan-scroll');
    expect(turnOrder).toContain('overflow-y-auto');

    const overlays = fs.readFileSync(
      path.join(ROOT, 'src/ui/GameOverlays.tsx'),
      'utf8',
    );
    // Victory, Discard, Steal, Year of Plenty, Monopoly, Pause => all 6 modal panels scroll-safe
    const scrollablePanels = overlays.match(/artisan-scroll max-h-\[8[89]vh\] overflow-y-auto|artisan-scroll max-h-\[90vh\] overflow-y-auto/g) ?? [];
    expect(scrollablePanels.length).toBeGreaterThanOrEqual(6);
  });

  it('uses compact single-column opponent stack, flicker-free card fan wrappers, Cozy Artisan harbor plaques, and +10% 3D piece scales', () => {
    const topBar = fs.readFileSync(path.join(ROOT, 'src/ui/TopBar.tsx'), 'utf8');
    expect(topBar).toContain('flex w-max min-w-[8.1rem] max-w-[9.35rem] flex-col items-stretch gap-1 justify-self-start');

    const hand = fs.readFileSync(path.join(ROOT, 'src/ui/HandAndActions.tsx'), 'utf8');
    // Layer promotion rasterizes a tilted card once and resamples it, which looks blurry
    expect(hand).not.toContain('will-change-transform');
    expect(hand).toContain('pointer-events-none relative h-full w-full origin-bottom');
    expect(hand).toContain('group-hover:-translate-y-3 group-hover:scale-105 group-hover:rotate-0');
    expect(hand).not.toContain('transition-all duration-200 hover:z-20');

    const textures = fs.readFileSync(path.join(ROOT, 'src/scene/textures.ts'), 'utf8');
    expect(textures).toContain('#1B2E24');
    expect(textures).toContain('#C8963E');
    expect(textures).toContain('#FAF1DE');

    const boardScene = fs.readFileSync(path.join(ROOT, 'src/scene/BoardScene.tsx'), 'utf8');
    expect(boardScene).toContain('export const ROAD_BASE_SCALE = 1.1');
    expect(boardScene).toContain('export const BUILDING_BASE_SCALE = 1.3');
    expect(boardScene).not.toContain('rounded-full border border-red-300/80');
  });

  it('styles multiplayer OnlineLobby and IncomingTradeBar with Cozy Artisan rules and removes single-human assumptions', () => {
    const lobby = fs.readFileSync(path.join(ROOT, 'src/ui/OnlineLobby.tsx'), 'utf8');
    expect(lobby).toContain('ArtisanPanel');
    expect(lobby).not.toMatch(/\brounded-full\b/);

    const tradeBar = fs.readFileSync(path.join(ROOT, 'src/ui/IncomingTradeBar.tsx'), 'utf8');
    expect(tradeBar).toContain('ArtisanPanel');
    expect(tradeBar).not.toMatch(/\brounded-full\b/);

    const mainMenu = fs.readFileSync(path.join(ROOT, 'src/ui/MainMenu.tsx'), 'utf8');
    expect(mainMenu).toContain('py-3.5');

    for (const dir of ['src/ui', 'src/scene']) {
      const fullDir = path.join(ROOT, dir);
      for (const file of fs.readdirSync(fullDir).filter((f) => f.endsWith('.tsx'))) {
        const content = fs.readFileSync(path.join(fullDir, file), 'utf8');
        expect(
          content,
          `${dir}/${file} should use localPlayerId instead of players.find((p) => p.isHuman)`,
        ).not.toMatch(/players\.find\(\(p\)\s*=>\s*p\.isHuman\)/);
      }
    }
  });

  it('configures mobile landscape viewport, safe-area variables, and standalone PWA manifest', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    expect(html).toContain('viewport-fit=cover');
    expect(html).toContain('rel="manifest" href="/manifest.webmanifest"');

    const manifestRaw = fs.readFileSync(
      path.join(ROOT, 'public/manifest.webmanifest'),
      'utf8',
    );
    const manifest = JSON.parse(manifestRaw) as {
      display: string;
      orientation: string;
      icons: Array<{ src: string; sizes: string }>;
    };
    expect(manifest.display).toBe('standalone');
    expect(manifest.orientation).toBe('landscape');
    expect(manifest.icons.length).toBeGreaterThanOrEqual(2);
    for (const icon of manifest.icons) {
      const iconPath = path.join(ROOT, 'public', icon.src.replace(/^\//, ''));
      expect(fs.existsSync(iconPath), `Missing PWA icon ${icon.src}`).toBe(true);
    }

    const css = fs.readFileSync(path.join(ROOT, 'src/index.css'), 'utf8');
    expect(css).toContain('--safe-top: env(safe-area-inset-top, 0px)');
    expect(css).toContain('--safe-bottom: env(safe-area-inset-bottom, 0px)');
    expect(css).toContain('touch-action: manipulation');
  });
});
