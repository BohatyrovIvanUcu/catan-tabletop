import { RESOURCE_TYPES, type GameState, type ResourceBundle } from './types.ts';

export const DICE_SUMS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;
export type DiceSum = (typeof DICE_SUMS)[number];

export interface DiceRollStats {
  totalRolls: number;
  counts: Record<DiceSum, number>;
  expected: Record<DiceSum, number>;
  maxBarValue: number;
  sevensCount: number;
  mostRolledSums: DiceSum[];
  mostRolledCount: number;
  leastRolledSums: DiceSum[];
  leastRolledCount: number;
}

export interface StealStats {
  totalSteals: number;
  /** matrix[thiefId][victimId] = count of cards stolen */
  matrix: number[][];
  stolenByPlayer: number[];
  lostByPlayer: number[];
  netByPlayer: number[];
  robberMovesByPlayer: number[];
}

export interface PlayerEconomyStats {
  playerId: number;
  resourcesFromDice: number;
  resourcesByType: ResourceBundle;
  cardsDiscardedOnSeven: number;
  domesticTrades: number;
  bankTrades: number;
  devCardsBought: number;
  devCardsPlayed: number;
  monopolyCardsStolen: number;
}

export interface MatchStats {
  dice: DiceRollStats;
  steals: StealStats;
  economy: PlayerEconomyStats[];
}

function emptyBundle(): ResourceBundle {
  return { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
}

function isDiceSum(value: number): value is DiceSum {
  return Number.isInteger(value) && value >= 2 && value <= 12;
}

/**
 * Purely aggregates end-of-match statistics from `GameState.eventHistory`.
 * Relies only on public event fields so offline and sanitized online states produce identical results.
 */
export function computeMatchStats(state: GameState): MatchStats {
  const n = state.players.length;
  const isValidPlayer = (pid: number): boolean =>
    Number.isInteger(pid) && pid >= 0 && pid < n;

  const counts = {
    2: 0,
    3: 0,
    4: 0,
    5: 0,
    6: 0,
    7: 0,
    8: 0,
    9: 0,
    10: 0,
    11: 0,
    12: 0,
  } satisfies Record<DiceSum, number>;
  let totalRolls = 0;

  const matrix: number[][] = Array.from({ length: n }, () => Array<number>(n).fill(0));
  const stolenByPlayer = Array<number>(n).fill(0);
  const lostByPlayer = Array<number>(n).fill(0);
  const robberMovesByPlayer = Array<number>(n).fill(0);
  let totalSteals = 0;

  const economy: PlayerEconomyStats[] = Array.from({ length: n }, (_, playerId) => ({
    playerId,
    resourcesFromDice: 0,
    resourcesByType: emptyBundle(),
    cardsDiscardedOnSeven: 0,
    domesticTrades: 0,
    bankTrades: 0,
    devCardsBought: 0,
    devCardsPlayed: 0,
    monopolyCardsStolen: 0,
  }));

  for (const ev of state.eventHistory) {
    switch (ev.type) {
      case 'DICE_ROLLED': {
        if (isDiceSum(ev.sum)) {
          counts[ev.sum] += 1;
          totalRolls += 1;
        }
        break;
      }

      case 'ROBBER_MOVED': {
        if (isValidPlayer(ev.playerId)) {
          robberMovesByPlayer[ev.playerId] += 1;
        }
        break;
      }

      case 'CARD_STOLEN': {
        totalSteals += 1;
        const validThief = isValidPlayer(ev.thiefId);
        const validVictim = isValidPlayer(ev.victimId);
        if (validThief) {
          stolenByPlayer[ev.thiefId] += 1;
        }
        if (validVictim) {
          lostByPlayer[ev.victimId] += 1;
        }
        if (validThief && validVictim) {
          matrix[ev.thiefId][ev.victimId] += 1;
        }
        break;
      }

      case 'RESOURCES_DISTRIBUTED': {
        for (const d of ev.distributions) {
          if (isValidPlayer(d.playerId) && RESOURCE_TYPES.includes(d.resource)) {
            economy[d.playerId].resourcesFromDice += d.amount;
            economy[d.playerId].resourcesByType[d.resource] += d.amount;
          }
        }
        break;
      }

      case 'CARDS_DISCARDED': {
        if (isValidPlayer(ev.playerId)) {
          economy[ev.playerId].cardsDiscardedOnSeven += ev.count;
        }
        break;
      }

      case 'TRADE_EXECUTED': {
        if (isValidPlayer(ev.proposerId)) {
          economy[ev.proposerId].domesticTrades += 1;
        }
        if (isValidPlayer(ev.partnerId) && ev.partnerId !== ev.proposerId) {
          economy[ev.partnerId].domesticTrades += 1;
        }
        break;
      }

      case 'MARITIME_TRADE_EXECUTED': {
        if (isValidPlayer(ev.playerId)) {
          economy[ev.playerId].bankTrades += 1;
        }
        break;
      }

      case 'DEV_CARD_BOUGHT': {
        if (isValidPlayer(ev.playerId)) {
          economy[ev.playerId].devCardsBought += 1;
        }
        break;
      }

      case 'DEV_CARD_PLAYED': {
        if (isValidPlayer(ev.playerId)) {
          economy[ev.playerId].devCardsPlayed += 1;
          if (ev.card === 'monopoly') {
            economy[ev.playerId].monopolyCardsStolen += ev.stolenFromTotal ?? 0;
          }
        }
        break;
      }

      default:
        break;
    }
  }

  const expected = {
    2: (totalRolls * 1) / 36,
    3: (totalRolls * 2) / 36,
    4: (totalRolls * 3) / 36,
    5: (totalRolls * 4) / 36,
    6: (totalRolls * 5) / 36,
    7: (totalRolls * 6) / 36,
    8: (totalRolls * 5) / 36,
    9: (totalRolls * 4) / 36,
    10: (totalRolls * 3) / 36,
    11: (totalRolls * 2) / 36,
    12: (totalRolls * 1) / 36,
  } satisfies Record<DiceSum, number>;

  let maxBarValue = 1;
  let mostRolledCount = 0;
  let leastRolledCount = totalRolls > 0 ? Infinity : 0;

  for (const s of DICE_SUMS) {
    const c = counts[s];
    maxBarValue = Math.max(maxBarValue, c, expected[s]);
    if (c > mostRolledCount) mostRolledCount = c;
    if (totalRolls > 0 && c < leastRolledCount) leastRolledCount = c;
  }

  const mostRolledSums =
    totalRolls > 0 ? DICE_SUMS.filter((s) => counts[s] === mostRolledCount) : [];
  const leastRolledSums =
    totalRolls > 0 ? DICE_SUMS.filter((s) => counts[s] === leastRolledCount) : [];

  const netByPlayer = stolenByPlayer.map((stolen, id) => stolen - lostByPlayer[id]);

  return {
    dice: {
      totalRolls,
      counts,
      expected,
      maxBarValue,
      sevensCount: counts[7],
      mostRolledSums,
      mostRolledCount,
      leastRolledSums,
      leastRolledCount,
    },
    steals: {
      totalSteals,
      matrix,
      stolenByPlayer,
      lostByPlayer,
      netByPlayer,
      robberMovesByPlayer,
    },
    economy,
  };
}
