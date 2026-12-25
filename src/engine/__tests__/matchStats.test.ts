import { describe, expect, it } from 'vitest';
import { computeMatchStats, DICE_SUMS } from '../matchStats.ts';
import { createInitialState } from '../rules.ts';
import { sanitizeGameStateForViewer } from '../sanitize.ts';
import type { GameConfig, GameState } from '../types.ts';

function makeBaseState(playerCount: 3 | 4 = 3): GameState {
  const colors = ['red', 'blue', 'orange', 'white'] as const;
  const config: GameConfig = {
    mapPreset: 'classic',
    seed: 77,
    rngSeed: 999,
    players: Array.from({ length: playerCount }, (_, idx) => ({
      name: `P${idx}`,
      color: colors[idx],
      isHuman: idx === 0,
      difficulty: 'medium' as const,
    })),
  };
  return createInitialState(config);
}

describe('computeMatchStats', () => {
  it('handles empty match eventHistory cleanly with zeroed totals and matrix', () => {
    const state = makeBaseState(3);
    const stats = computeMatchStats(state);

    expect(stats.dice.totalRolls).toBe(0);
    expect(stats.dice.sevensCount).toBe(0);
    expect(stats.dice.mostRolledSums).toEqual([]);
    expect(stats.dice.leastRolledSums).toEqual([]);
    expect(stats.dice.maxBarValue).toBe(1);
    for (const s of DICE_SUMS) {
      expect(stats.dice.counts[s]).toBe(0);
      expect(stats.dice.expected[s]).toBe(0);
    }

    expect(stats.steals.totalSteals).toBe(0);
    expect(stats.steals.matrix).toEqual([
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ]);
    expect(stats.steals.stolenByPlayer).toEqual([0, 0, 0]);
    expect(stats.steals.lostByPlayer).toEqual([0, 0, 0]);
    expect(stats.steals.netByPlayer).toEqual([0, 0, 0]);
    expect(stats.steals.robberMovesByPlayer).toEqual([0, 0, 0]);

    expect(stats.economy).toHaveLength(3);
    for (const row of stats.economy) {
      expect(row.resourcesFromDice).toBe(0);
      expect(row.cardsDiscardedOnSeven).toBe(0);
      expect(row.domesticTrades).toBe(0);
      expect(row.bankTrades).toBe(0);
      expect(row.devCardsBought).toBe(0);
      expect(row.devCardsPlayed).toBe(0);
      expect(row.monopolyCardsStolen).toBe(0);
    }
  });

  it('aggregates dice rolls, ties, steals matrix, robber moves, and player economy accurately', () => {
    const state = makeBaseState(3);
    const zero = { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };

    state.eventHistory.push(
      { type: 'DICE_ROLLED', playerId: 0, d1: 3, d2: 4, sum: 7, turnNumber: 1 },
      { type: 'DICE_ROLLED', playerId: 1, d1: 3, d2: 3, sum: 6, turnNumber: 2 },
      { type: 'DICE_ROLLED', playerId: 2, d1: 4, d2: 4, sum: 8, turnNumber: 3 },
      { type: 'DICE_ROLLED', playerId: 0, d1: 2, d2: 5, sum: 7, turnNumber: 4 },
      { type: 'DICE_ROLLED', playerId: 1, d1: 2, d2: 4, sum: 6, turnNumber: 5 },
      { type: 'DICE_ROLLED', playerId: 2, d1: 1, d2: 1, sum: 2, turnNumber: 6 },
      { type: 'ROBBER_MOVED', playerId: 0, fromHexId: 0, toHexId: 5 },
      { type: 'ROBBER_MOVED', playerId: 0, fromHexId: 5, toHexId: 8 },
      { type: 'ROBBER_MOVED', playerId: 2, fromHexId: 8, toHexId: 3 },
      { type: 'CARD_STOLEN', thiefId: 0, victimId: 1, resource: 'ore' },
      { type: 'CARD_STOLEN', thiefId: 0, victimId: 1, resource: 'grain' },
      { type: 'CARD_STOLEN', thiefId: 0, victimId: 2, resource: 'wool' },
      { type: 'CARD_STOLEN', thiefId: 2, victimId: 0, resource: 'lumber' },
      {
        type: 'RESOURCES_DISTRIBUTED',
        distributions: [
          { playerId: 0, hexId: 1, resource: 'lumber', amount: 2 },
          { playerId: 1, hexId: 2, resource: 'ore', amount: 1 },
          { playerId: 0, hexId: 3, resource: 'grain', amount: 1 },
        ],
      },
      {
        type: 'CARDS_DISCARDED',
        playerId: 1,
        resources: { ...zero, ore: 2, wool: 2 },
        count: 4,
      },
      {
        type: 'TRADE_EXECUTED',
        proposerId: 0,
        partnerId: 2,
        give: { ...zero, lumber: 1 },
        want: { ...zero, wool: 1 },
      },
      {
        type: 'MARITIME_TRADE_EXECUTED',
        playerId: 2,
        give: 'wool',
        giveCount: 3,
        receive: 'ore',
      },
      { type: 'DEV_CARD_BOUGHT', playerId: 1, cardType: 'monopoly' },
      { type: 'DEV_CARD_BOUGHT', playerId: 1, cardType: 'victory_point' },
      { type: 'DEV_CARD_PLAYED', playerId: 1, card: 'monopoly', resource: 'lumber', stolenFromTotal: 5 },
      { type: 'DEV_CARD_PLAYED', playerId: 0, card: 'knight' },
      // Out-of-bounds event guard check
      { type: 'CARD_STOLEN', thiefId: 99, victimId: -1 },
    );

    const stats = computeMatchStats(state);

    expect(stats.dice.totalRolls).toBe(6);
    expect(stats.dice.sevensCount).toBe(2);
    expect(stats.dice.counts[6]).toBe(2);
    expect(stats.dice.counts[7]).toBe(2);
    expect(stats.dice.counts[8]).toBe(1);
    expect(stats.dice.counts[2]).toBe(1);
    expect(stats.dice.expected[7]).toBeCloseTo(1, 5);
    expect(stats.dice.expected[2]).toBeCloseTo(6 / 36, 5);
    expect(stats.dice.mostRolledCount).toBe(2);
    expect(stats.dice.mostRolledSums).toEqual([6, 7]);
    expect(stats.dice.leastRolledCount).toBe(0);
    expect(stats.dice.leastRolledSums).toEqual([3, 4, 5, 9, 10, 11, 12]);

    expect(stats.steals.totalSteals).toBe(5);
    expect(stats.steals.matrix).toEqual([
      [0, 2, 1],
      [0, 0, 0],
      [1, 0, 0],
    ]);
    expect(stats.steals.stolenByPlayer).toEqual([3, 0, 1]);
    expect(stats.steals.lostByPlayer).toEqual([1, 2, 1]);
    expect(stats.steals.netByPlayer).toEqual([2, -2, 0]);
    expect(stats.steals.robberMovesByPlayer).toEqual([2, 0, 1]);

    expect(stats.economy[0].resourcesFromDice).toBe(3);
    expect(stats.economy[0].resourcesByType).toEqual({ ...zero, lumber: 2, grain: 1 });
    expect(stats.economy[0].domesticTrades).toBe(1);
    expect(stats.economy[0].devCardsPlayed).toBe(1);
    expect(stats.economy[0].monopolyCardsStolen).toBe(0);

    expect(stats.economy[1].resourcesFromDice).toBe(1);
    expect(stats.economy[1].cardsDiscardedOnSeven).toBe(4);
    expect(stats.economy[1].devCardsBought).toBe(2);
    expect(stats.economy[1].devCardsPlayed).toBe(1);
    expect(stats.economy[1].monopolyCardsStolen).toBe(5);

    expect(stats.economy[2].domesticTrades).toBe(1);
    expect(stats.economy[2].bankTrades).toBe(1);
  });

  it('produces identical results on unsanitized server state and sanitized online viewer state', () => {
    const state = makeBaseState(4);
    const zero = { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };

    state.eventHistory.push(
      { type: 'DICE_ROLLED', playerId: 1, d1: 2, d2: 6, sum: 8, turnNumber: 1 },
      { type: 'DICE_ROLLED', playerId: 3, d1: 4, d2: 3, sum: 7, turnNumber: 2 },
      { type: 'ROBBER_MOVED', playerId: 3, fromHexId: 0, toHexId: 4 },
      { type: 'CARD_STOLEN', thiefId: 3, victimId: 1, resource: 'ore' },
      { type: 'CARD_STOLEN', thiefId: 1, victimId: 2, resource: 'brick' },
      { type: 'DEV_CARD_BOUGHT', playerId: 2, cardType: 'victory_point' },
      { type: 'DEV_CARD_PLAYED', playerId: 2, card: 'monopoly', resource: 'grain', stolenFromTotal: 3 },
      { type: 'CARDS_DISCARDED', playerId: 0, resources: { ...zero, lumber: 4 }, count: 4 },
      {
        type: 'RESOURCES_DISTRIBUTED',
        distributions: [{ playerId: 2, hexId: 1, resource: 'wool', amount: 2 }],
      },
      {
        type: 'TRADE_EXECUTED',
        proposerId: 1,
        partnerId: 3,
        give: { ...zero, brick: 1 },
        want: { ...zero, ore: 1 },
      },
      {
        type: 'MARITIME_TRADE_EXECUTED',
        playerId: 0,
        give: 'grain',
        giveCount: 4,
        receive: 'ore',
      },
    );

    const serverStats = computeMatchStats(state);
    const viewerStats = computeMatchStats(sanitizeGameStateForViewer(state, 0));

    expect(viewerStats).toEqual(serverStats);
  });
});
