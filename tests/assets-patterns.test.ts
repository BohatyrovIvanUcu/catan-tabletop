import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const PATTERNS_DIR = path.resolve(process.cwd(), 'public/patterns');

const EXPECTED_PATTERNS = [
  'cozy_parchment_pattern.webp',
  'cozy_forest_pattern.webp',
] as const;

describe('Cozy Artisan seamless botanical pattern assets', () => {
  it('contains both valid, compact WebP pattern textures', () => {
    for (const filename of EXPECTED_PATTERNS) {
      const fullPath = path.join(PATTERNS_DIR, filename);
      expect(fs.existsSync(fullPath), `missing ${filename}`).toBe(true);

      const buf = fs.readFileSync(fullPath);
      expect(buf.length, `${filename} should be non-empty`).toBeGreaterThan(2_000);
      expect(buf.length, `${filename} should stay compact (< 250 KB)`).toBeLessThan(250_000);

      // WebP RIFF container magic: "RIFF" at 0..3 and "WEBP" at 8..11
      expect(buf.subarray(0, 4).toString('ascii'), `${filename} RIFF header`).toBe('RIFF');
      expect(buf.subarray(8, 12).toString('ascii'), `${filename} WEBP signature`).toBe('WEBP');
    }
  });
});
