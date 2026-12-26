import { describe, expect, it } from 'vitest';
import { SEAFARERS_SCENARIO_ORDER } from '../../../engine/seafarersScenarios.ts';
import { BUILDING_COSTS, WONDER_STAGE_COSTS } from '../../../engine/types.ts';
import {
  getDiceProbability,
  getDiscardAmount,
  RULES_CHAPTER_IDS,
  RULES_CONTENT,
} from '../rulesContent.ts';

describe('rulesContent & interactive rulebook helpers', () => {
  it('provides complete localized ua and en content for all 8 chapters', () => {
    for (const locale of ['ua', 'en'] as const) {
      const book = RULES_CONTENT[locale];
      expect(book.title.trim().length).toBeGreaterThan(0);
      expect(book.chapters.map((c) => c.id)).toEqual([...RULES_CHAPTER_IDS]);

      for (const ch of book.chapters) {
        expect(ch.shortTitle.trim().length).toBeGreaterThan(0);
        expect(ch.title.trim().length).toBeGreaterThan(0);
        expect(ch.subtitle.trim().length).toBeGreaterThan(0);
      }

      // 5 summary stat tiles on overview page
      expect(book.overview.stats).toHaveLength(5);

      // 6 terrains (5 productive + desert) totaling 19 hexes
      expect(book.resources.terrains).toHaveLength(6);
      const totalTiles = book.resources.terrains.reduce((sum, t) => sum + t.tileCount, 0);
      expect(totalTiles).toBe(19);
      const totalBank = book.resources.terrains.reduce((sum, t) => sum + t.bankCount, 0);
      expect(totalBank).toBe(95);

      // 4 building entries
      expect(book.building.items.map((i) => i.id)).toEqual([
        'road',
        'settlement',
        'city',
        'dev_card',
      ]);

      // 5 dev card types totaling 25 cards
      expect(book.devCards.cards).toHaveLength(5);
      const totalDevCards = book.devCards.cards.reduce((sum, c) => sum + c.count, 0);
      expect(totalDevCards).toBe(25);

      // 2 special awards & 5 scoring items
      expect(book.victory.awards.map((a) => a.id)).toEqual([
        'longest_road',
        'largest_army',
      ]);
      expect(book.victory.scoringItems).toHaveLength(5);

      // 5–6 player extension chapter
      expect(book.expansion56.stats).toHaveLength(5);
      expect(book.expansion56.devDeckItems).toHaveLength(5);
      const totalExtDevCards = book.expansion56.devDeckItems.reduce(
        (sum, c) => sum + c.count,
        0,
      );
      expect(totalExtDevCards).toBe(34);

      // Seafarers chapter: ship build card, feature cards, wonders gallery, model labels & all 9 scenarios
      expect(book.seafarers.shipBuild.id).toBe('ship');
      expect(book.seafarers.shipBuild.stockCount).toBe(15);
      expect(book.seafarers.shipBuild.cost).toEqual(BUILDING_COSTS.ship);
      expect(book.seafarers.shipBuild.rules.length).toBeGreaterThanOrEqual(2);
      expect(book.seafarers.featureCards.map((c) => c.modelId)).toEqual([
        'pirate',
        'hex_gold',
        'hex_fog',
      ]);
      for (const card of book.seafarers.featureCards) {
        expect(card.title.trim().length).toBeGreaterThan(0);
        expect(card.rules.length).toBeGreaterThanOrEqual(2);
      }
      expect(book.seafarers.wondersSection.items.map((w) => w.id)).toEqual([
        'castle',
        'great_theater',
        'monument',
        'great_wall',
        'great_bridge',
        'great_library',
        'lighthouse',
      ]);
      expect(
        book.seafarers.wondersSection.items.filter((w) => w.extension56Only).map((w) => w.id),
      ).toEqual(['great_library', 'lighthouse']);
      for (const w of book.seafarers.wondersSection.items) {
        expect(w.cost).toEqual(WONDER_STAGE_COSTS[w.id]);
        expect(w.prerequisite.trim().length).toBeGreaterThan(0);
        expect(w.description.trim().length).toBeGreaterThan(0);
      }
      for (const modelId of ['ship', 'pirate', 'hex_gold', 'hex_fog'] as const) {
        expect(book.seafarers.modelLabels[modelId].trim().length).toBeGreaterThan(0);
      }

      expect(book.seafarers.scenarios.map((s) => s.id)).toEqual([...SEAFARERS_SCENARIO_ORDER]);
      for (const sc of book.seafarers.scenarios) {
        expect(sc.paragraphs.length, `${locale} ${sc.id} paragraphs`).toBeGreaterThanOrEqual(2);
        expect(sc.highlights.length, `${locale} ${sc.id} highlights`).toBeGreaterThanOrEqual(2);
        expect(sc.shortName.trim().length).toBeGreaterThan(0);
      }
    }

    // No raw RPG dice notation ("2d6") in user-facing text
    expect(JSON.stringify(RULES_CONTENT)).not.toContain('2d6');

    // Consistent Ukrainian terminology: "порт" instead of "гавань", "вівця" instead of "вовна"
    expect(JSON.stringify(RULES_CONTENT.ua)).not.toMatch(/гаван/i);
    expect(JSON.stringify(RULES_CONTENT.ua)).not.toMatch(/вовн/i);
    expect(RULES_CONTENT.ua.trade.harborTitle).toBe('Торгівля через порти');
  });

  it('computes exact 2d6 probabilities summing to 36 outcomes', () => {
    let totalWays = 0;
    for (let sum = 2; sum <= 12; sum++) {
      const prob = getDiceProbability(sum);
      expect(prob.sum).toBe(sum);
      expect(prob.pairs).toHaveLength(prob.ways);
      for (const [d1, d2] of prob.pairs) {
        expect(d1 + d2).toBe(sum);
        expect(d1).toBeGreaterThanOrEqual(1);
        expect(d1).toBeLessThanOrEqual(6);
        expect(d2).toBeGreaterThanOrEqual(1);
        expect(d2).toBeLessThanOrEqual(6);
      }
      totalWays += prob.ways;
    }
    expect(totalWays).toBe(36);
    expect(getDiceProbability(6).pips).toBe(5);
    expect(getDiceProbability(8).pips).toBe(5);
    expect(getDiceProbability(7).ways).toBe(6);
    expect(getDiceProbability(2).ways).toBe(1);
    expect(getDiceProbability(12).ways).toBe(1);
    expect(getDiceProbability(1).ways).toBe(0);
    expect(getDiceProbability(13).ways).toBe(0);
  });

  it('computes exact discard counts on a roll of 7', () => {
    for (let n = 0; n <= 7; n++) {
      expect(getDiscardAmount(n)).toBe(0);
    }
    expect(getDiscardAmount(8)).toBe(4);
    expect(getDiscardAmount(9)).toBe(4);
    expect(getDiscardAmount(10)).toBe(5);
    expect(getDiscardAmount(11)).toBe(5);
    expect(getDiscardAmount(12)).toBe(6);
    expect(getDiscardAmount(15)).toBe(7);
  });
});
