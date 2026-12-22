import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const CARDS_DIR = path.resolve(process.cwd(), 'public/cards');

const EXPECTED_CARDS = [
  'res_lumber.png',
  'res_brick.png',
  'res_wool.png',
  'res_grain.png',
  'res_ore.png',
  'dev_knight.png',
  'dev_victory_point.png',
  'dev_road_building.png',
  'dev_year_of_plenty.png',
  'dev_monopoly.png',
  'award_longest_road.png',
  'award_largest_army.png',
] as const;

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

describe('2D illustrated card assets', () => {
  it('contains all 12 valid, reasonably sized PNG card illustrations', () => {
    for (const filename of EXPECTED_CARDS) {
      const fullPath = path.join(CARDS_DIR, filename);
      expect(fs.existsSync(fullPath), `missing ${filename}`).toBe(true);

      const buf = fs.readFileSync(fullPath);
      expect(buf.length, `${filename} too large`).toBeLessThan(1_000_000);
      expect(buf.subarray(0, 8).equals(PNG_MAGIC), `${filename} invalid PNG magic`).toBe(true);

      const width = buf.readUInt32BE(16);
      const height = buf.readUInt32BE(20);
      expect(width, `${filename} width`).toBeGreaterThanOrEqual(256);
      expect(height, `${filename} height`).toBeGreaterThanOrEqual(256);
    }
  });
});
