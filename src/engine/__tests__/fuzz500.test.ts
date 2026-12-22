import { describe, expect, it } from 'vitest';
import {
  chooseBotAction,
  createBotTurnTradeContext,
  evaluateTradeOffer,
  proposeBotTrade,
  type BotTurnTradeContext,
} from '../ai.ts';
import { buildPublicView } from '../publicView.ts';
import { createRng } from '../rng.ts';
import {
  applyAction,
  canAfford,
  createInitialState,
  getTotalVP,
} from '../rules.ts';
import {
  RESOURCE_TYPES,
  type Difficulty,
  type GameConfig,
  type MapPreset,
  type PlayerColor,
  type ResourceBundle,
} from '../types.ts';

const COLORS: PlayerColor[] = ['red', 'blue', 'orange', 'white'];
const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

function buildFuzzConfig(index: number): GameConfig {
  const playerCount = index % 2 === 0 ? 3 : 4;
  const mapPreset: MapPreset = index % 3 === 0 ? 'random_balanced' : 'classic';
  const mixedMode = index % 4 === 3;

  return {
    mapPreset,
    seed: 10_000 + index,
    players: Array.from({ length: playerCount }, (_, pid) => ({
      name: `Bot_${pid}`,
      color: COLORS[pid],
      isHuman: false,
      difficulty: mixedMode
        ? DIFFICULTIES[(index + pid) % 3]
        : DIFFICULTIES[index % 3],
    })),
  };
}

function addAcquiredResources(
  ctx: BotTurnTradeContext,
  want: ResourceBundle,
): void {
  for (const r of RESOURCE_TYPES) {
    if (want[r] > 0) {
      ctx.acquiredResources.add(r);
    }
  }
}

describe('500-game deterministic bot-vs-bot fuzz simulation', () => {
  it('completes 500 matches across 3/4 players, all difficulties, and both map presets with domestic trading', { timeout: 30_000 }, () => {
    const TOTAL_GAMES = 500;
    const MAX_TURNS = 400;
    const MAX_STEPS_PER_GAME = 5000;

    let totalTurns = 0;
    let maxTurnsObserved = 0;
    let totalDomesticTrades = 0;
    const winsByDifficulty: Record<Difficulty, number> = {
      easy: 0,
      medium: 0,
      hard: 0,
    };

    const startMs = performance.now();

    for (let g = 0; g < TOTAL_GAMES; g++) {
      const config = buildFuzzConfig(g);
      let state = createInitialState(config);
      const rng = createRng(config.seed ^ 0x517cc1b7);

      let lastTurnKey = `${state.turnNumber}:${state.currentPlayerIndex}`;
      let tradeCtx = createBotTurnTradeContext();
      let tradeAttemptedSinceChange = false;
      let steps = 0;

      while (state.phase !== 'GAME_OVER') {
        steps++;
        expect(steps).toBeLessThan(MAX_STEPS_PER_GAME);
        expect(state.turnNumber).toBeLessThan(MAX_TURNS);

        const turnKey = `${state.turnNumber}:${state.currentPlayerIndex}`;
        if (turnKey !== lastTurnKey) {
          lastTurnKey = turnKey;
          tradeCtx = createBotTurnTradeContext();
          tradeAttemptedSinceChange = false;
        }

        const actorId =
          state.phase === 'DISCARD'
            ? state.pendingDiscardPlayerIds[0]
            : state.currentPlayerIndex;
        const difficulty = state.players[actorId].difficulty;
        const view = buildPublicView(state, actorId);
        const action = chooseBotAction(view, difficulty, rng, tradeCtx);

        // Before settling for maritime trade or ending turn in MAIN, try domestic bot <-> bot trading
        if (
          state.phase === 'MAIN' &&
          (action.type === 'MARITIME_TRADE' || action.type === 'END_TURN') &&
          !tradeAttemptedSinceChange &&
          tradeCtx.tradesExecuted < 3
        ) {
          const proposal = proposeBotTrade(view, difficulty, rng, tradeCtx);
          let traded = false;

          if (proposal !== null) {
            const n = state.players.length;
            for (let offset = 1; offset < n; offset++) {
              const partnerId = (actorId + offset) % n;
              const partnerView = buildPublicView(state, partnerId);
              const partnerDiff = state.players[partnerId].difficulty;
              const resp = evaluateTradeOffer(
                partnerView,
                actorId,
                proposal.give,
                proposal.want,
                partnerDiff,
                rng,
              );

              if (resp.kind === 'ACCEPT') {
                state = applyAction(state, {
                  type: 'EXECUTE_TRADE',
                  partnerId,
                  give: proposal.give,
                  want: proposal.want,
                }).state;
                tradeCtx.tradesExecuted += 1;
                addAcquiredResources(tradeCtx, proposal.want);
                totalDomesticTrades += 1;
                traded = true;
                break;
              }

              if (resp.kind === 'COUNTER') {
                const violatesAntiCycle = RESOURCE_TYPES.some(
                  (r) => resp.give[r] > 0 && tradeCtx.acquiredResources.has(r),
                );
                if (
                  !violatesAntiCycle &&
                  canAfford(state.players[actorId].resources, resp.give)
                ) {
                  // Proposer evaluates the counter-offer from its own view
                  const counterCheck = evaluateTradeOffer(
                    view,
                    partnerId,
                    resp.want,
                    resp.give,
                    difficulty,
                    rng,
                  );
                  if (counterCheck.kind === 'ACCEPT') {
                    state = applyAction(state, {
                      type: 'EXECUTE_TRADE',
                      partnerId,
                      give: resp.give,
                      want: resp.want,
                    }).state;
                    tradeCtx.tradesExecuted += 1;
                    addAcquiredResources(tradeCtx, resp.want);
                    totalDomesticTrades += 1;
                    traded = true;
                    break;
                  }
                }
              }
            }
          }

          if (traded) {
            tradeAttemptedSinceChange = false;
            continue;
          }
          tradeAttemptedSinceChange = true;
        }

        state = applyAction(state, action).state;
        if (state.phase === 'MAIN') {
          tradeAttemptedSinceChange = false;
        }
      }

      expect(state.phase).toBe('GAME_OVER');
      expect(state.winnerId).not.toBeNull();
      const winnerId = state.winnerId!;
      expect(getTotalVP(state, winnerId)).toBeGreaterThanOrEqual(10);
      expect(state.turnNumber).toBeLessThan(MAX_TURNS);

      totalTurns += state.turnNumber;
      if (state.turnNumber > maxTurnsObserved) {
        maxTurnsObserved = state.turnNumber;
      }
      winsByDifficulty[state.players[winnerId].difficulty] += 1;
    }

    const elapsedMs = performance.now() - startMs;
    const avgTurns = totalTurns / TOTAL_GAMES;

    expect(totalDomesticTrades).toBeGreaterThan(0);

    console.info(
      `[fuzz500] 500/500 games finished in ${elapsedMs.toFixed(0)}ms | avgTurns=${avgTurns.toFixed(1)} | maxTurns=${maxTurnsObserved} | domesticTrades=${totalDomesticTrades} | winsByDiff=${JSON.stringify(winsByDifficulty)}`,
    );
  });
});
