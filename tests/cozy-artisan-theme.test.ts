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
});
