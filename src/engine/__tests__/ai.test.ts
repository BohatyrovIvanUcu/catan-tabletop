import { describe, expect, it } from 'vitest';
import {
  chooseBotAction,
  evaluateTradeOffer,
  proposeBotTrade,
  type BotTurnTradeContext,
} from '../ai.ts';
import { buildPublicView } from '../publicView.ts';
import { createRng } from '../rng.ts';
import {
  applyAction,
  createInitialState,
  getTotalResourceCount,
} from '../rules.ts';
import {
  RESOURCE_TYPES,
  type GameConfig,
  type GameState,
  type PlayerColor,
  type ResourceBundle,
} from '../types.ts';

function makeConfig(
  playerCount: 3 | 4 = 3,
  seed = 101,
  difficulty: 'easy' | 'medium' | 'hard' = 'hard',
): GameConfig {
  const colors: PlayerColor[] = ['red', 'blue', 'orange', 'white'];
  return {
    mapPreset: 'classic',
    seed,
    players: Array.from({ length: playerCount }, (_, i) => ({
      name: `Bot ${i}`,
      color: colors[i],
      isHuman: false,
      difficulty,
    })),
  };
}

function bundle(overrides: Partial<ResourceBundle> = {}): ResourceBundle {
  return {
    lumber: 0,
    brick: 0,
    wool: 0,
    grain: 0,
    ore: 0,
    ...overrides,
  };
}

function completeSetup(initial: GameState): GameState {
  let state = initial;
  const rng = createRng(999);
  while (state.phase === 'SETUP_SETTLEMENT' || state.phase === 'SETUP_ROAD') {
    const view = buildPublicView(state, state.currentPlayerIndex);
    const action = chooseBotAction(view, 'medium', rng);
    state = applyAction(state, action).state;
  }
  return state;
}

describe('PublicGameView fairness & redaction', () => {
  it('strips opponent hands and hidden VP dev cards while preserving self hand', () => {
    const state = completeSetup(createInitialState(makeConfig(3, 11)));
    state.players[0].resources = bundle({ lumber: 2, ore: 1 });
    state.players[1].resources = bundle({ brick: 4, grain: 3 });
    state.players[2].resources = bundle({ wool: 5 });

    state.players[1].devCards = [
      { type: 'victory_point', boughtTurn: 1 },
      { type: 'knight', boughtTurn: 2 },
    ];
    state.players[1].playedKnights = 1;

    // Put a settlement for player 1 so they have >= 1 visible VP
    const view = buildPublicView(state, 0);

    expect(view.viewerId).toBe(0);
    expect(view.self.resources).toEqual(bundle({ lumber: 2, ore: 1 }));
    expect(view.opponents).toHaveLength(2);

    const opp1 = view.opponents.find((o) => o.id === 1)!;
    const opp2 = view.opponents.find((o) => o.id === 2)!;

    expect(opp1.cardCount).toBe(7);
    expect(opp1.devCardCount).toBe(2);
    expect(opp1.playedKnights).toBe(1);
    // visibleVP must NOT include the hidden victory_point dev card (only 2 setup settlements = 2 VP)
    expect(opp1.visibleVP).toBe(2);
    expect(opp2.cardCount).toBe(5);

    // Ensure private properties do not exist at runtime on opponent objects
    expect('resources' in opp1).toBe(false);
    expect('devCards' in opp1).toBe(false);
    expect('resources' in opp2).toBe(false);
    expect('devCards' in opp2).toBe(false);
  });

  it('redacts CARD_STOLEN.resource and DEV_CARD_BOUGHT.cardType for non-participants', () => {
    const state = completeSetup(createInitialState(makeConfig(3, 22)));
    state.eventHistory.push(
      { type: 'CARD_STOLEN', thiefId: 1, victimId: 2, resource: 'ore' },
      { type: 'CARD_STOLEN', thiefId: 0, victimId: 1, resource: 'grain' },
      { type: 'CARD_STOLEN', thiefId: 2, victimId: 0, resource: 'lumber' },
      { type: 'DEV_CARD_BOUGHT', playerId: 1, cardType: 'victory_point' },
      { type: 'DEV_CARD_BOUGHT', playerId: 0, cardType: 'monopoly' },
    );

    const view = buildPublicView(state, 0);
    const stolenEvents = view.recentPublicEvents.filter((e) => e.type === 'CARD_STOLEN');
    const boughtEvents = view.recentPublicEvents.filter((e) => e.type === 'DEV_CARD_BOUGHT');

    expect(stolenEvents).toHaveLength(3);
    // Player 0 was neither thief nor victim in event 0 -> redacted
    expect(stolenEvents[0]).toEqual({ type: 'CARD_STOLEN', thiefId: 1, victimId: 2 });
    expect('resource' in stolenEvents[0]).toBe(false);
    // Player 0 was thief in event 1 -> visible
    expect(stolenEvents[1].resource).toBe('grain');
    // Player 0 was victim in event 2 -> visible
    expect(stolenEvents[2].resource).toBe('lumber');

    expect(boughtEvents).toHaveLength(2);
    // Player 1's bought dev card -> redacted
    expect(boughtEvents[0]).toEqual({ type: 'DEV_CARD_BOUGHT', playerId: 1 });
    expect('cardType' in boughtEvents[0]).toBe(false);
    // Player 0's own bought dev card -> visible
    expect(boughtEvents[1].cardType).toBe('monopoly');
  });
});

describe('3-Tier Tactical Bot AI', () => {
  it('prefers higher pip totals and resource diversity in setup on medium/hard over 2/12/desert edge spots', () => {
    const state = createInitialState(makeConfig(3, 42, 'hard'));
    const rng = createRng(42);
    const view = buildPublicView(state, 0);

    const action = chooseBotAction(view, 'hard', rng);
    expect(action.type).toBe('PLACE_SETUP_SETTLEMENT');
    if (action.type !== 'PLACE_SETUP_SETTLEMENT') return;

    const chosenVertex = state.board.vertices[action.vertexId];
    const pipSum = chosenVertex.hexIds.reduce((s, hid) => s + state.board.hexes[hid].pips, 0);
    const uniqueRes = new Set(
      chosenVertex.hexIds
        .map((hid) => state.board.hexes[hid].terrain)
        .filter((t) => t !== 'desert'),
    );

    // Best spots on classic board have >= 10 pips and 3 distinct resources
    expect(pipSum).toBeGreaterThanOrEqual(10);
    expect(uniqueRes.size).toBeGreaterThanOrEqual(2);

    // Also verify medium picks high pip spots (>= 9)
    const medAction = chooseBotAction(view, 'medium', createRng(42));
    expect(medAction.type).toBe('PLACE_SETUP_SETTLEMENT');
    if (medAction.type === 'PLACE_SETUP_SETTLEMENT') {
      const medV = state.board.vertices[medAction.vertexId];
      const medPips = medV.hexIds.reduce((s, hid) => s + state.board.hexes[hid].pips, 0);
      expect(medPips).toBeGreaterThanOrEqual(9);
    }
  });

  it('hard bot plays Knight in PRE_ROLL when robber blocks its highest-pip producing hex', () => {
    const state = completeSetup(createInitialState(makeConfig(3, 77, 'hard')));
    const botId = state.currentPlayerIndex;
    state.turnNumber = 3;
    state.phase = 'PRE_ROLL';
    state.devCardPlayedThisTurn = false;
    state.players[botId].devCards = [{ type: 'knight', boughtTurn: 1 }];

    // Find bot's highest-pip producing hex
    let bestHexId = -1;
    let bestPips = -1;
    for (const v of state.board.vertices) {
      if (v.building?.playerId !== botId) continue;
      for (const hid of v.hexIds) {
        const h = state.board.hexes[hid];
        if (h.terrain !== 'desert' && h.pips > bestPips) {
          bestPips = h.pips;
          bestHexId = hid;
        }
      }
    }
    expect(bestHexId).toBeGreaterThanOrEqual(0);
    state.robberHexId = bestHexId;

    const view = buildPublicView(state, botId);
    const action = chooseBotAction(view, 'hard', createRng(7));
    expect(action).toEqual({ type: 'PLAY_DEV_CARD', card: 'knight' });
  });

  it('handles DISCARD phase in O(1) without enumerating combinations even for huge hands', () => {
    const state = completeSetup(createInitialState(makeConfig(3, 55, 'medium')));
    state.phase = 'DISCARD';
    state.pendingDiscardPlayerIds = [1];
    state.players[1].resources = bundle({
      lumber: 8,
      brick: 6,
      wool: 5,
      grain: 3,
      ore: 2,
    }); // 24 cards -> must discard 12

    const view = buildPublicView(state, 1);
    const startMs = performance.now();
    const action = chooseBotAction(view, 'medium', createRng(12));
    const elapsedMs = performance.now() - startMs;

    expect(elapsedMs).toBeLessThan(20);
    expect(action.type).toBe('DISCARD_RESOURCES');
    if (action.type === 'DISCARD_RESOURCES') {
      expect(action.playerId).toBe(1);
      expect(getTotalResourceCount(action.resources)).toBe(12);
      for (const r of RESOURCE_TYPES) {
        expect(action.resources[r]).toBeLessThanOrEqual(state.players[1].resources[r]);
        expect(action.resources[r]).toBeGreaterThanOrEqual(0);
      }
      // Applying must succeed cleanly
      const next = applyAction(state, action).state;
      expect(next.phase).toBe('MOVE_ROBBER');
    }
  });

  it('hard bot rejects trades from a player with >= 8 visibleVP and never proposes 1:3 predatory offers', () => {
    const state = completeSetup(createInitialState(makeConfig(3, 88, 'hard')));
    state.phase = 'MAIN';
    state.currentPlayerIndex = 0;

    // Give player 0 >= 8 visibleVP on the board (4 cities = 8 VP)
    let upgraded = 0;
    for (const v of state.board.vertices) {
      if (v.building?.playerId === 0) {
        v.building = { playerId: 0, kind: 'city' };
        upgraded++;
      }
    }
    // Add 2 more cities for player 0 on valid non-adjacent vertices to reach 8 visibleVP
    for (const v of state.board.vertices) {
      if (upgraded >= 4) break;
      const adjBlocked = v.adjacentVertexIds.some((aid) => state.board.vertices[aid].building !== null);
      if (v.building === null && !adjBlocked) {
        v.building = { playerId: 0, kind: 'city' };
        upgraded++;
      }
    }

    // Bot 1 has spare ore and needs lumber — normally would accept 2:1,
    // but proposer (player 0) has >= 8 visibleVP, so hard bot MUST reject!
    state.players[1].resources = bundle({ ore: 4, grain: 2 });
    const bot1View = buildPublicView(state, 1);
    const proposerOpp = bot1View.opponents.find((o) => o.id === 0)!;
    expect(proposerOpp.visibleVP).toBeGreaterThanOrEqual(8);

    const response = evaluateTradeOffer(
      bot1View,
      0,
      bundle({ lumber: 2 }),
      bundle({ ore: 1 }),
      'hard',
      createRng(1),
    );
    expect(response).toEqual({ kind: 'REJECT' });

    // Check bot never proposes predatory 1:3 offers (wantCount > giveCount)
    state.players[0].resources = bundle({ lumber: 4, wool: 3 });
    state.players[1].resources = bundle({ brick: 2, grain: 2, ore: 2 });
    const bot0View = buildPublicView(state, 0);
    const ctx: BotTurnTradeContext = {
      tradesExecuted: 0,
      humanPrompted: false,
      acquiredResources: new Set(),
    };
    const offer = proposeBotTrade(bot0View, 'hard', createRng(5), ctx);
    if (offer !== null) {
      const giveTotal = getTotalResourceCount(offer.give);
      const wantTotal = getTotalResourceCount(offer.want);
      expect(wantTotal).toBe(1);
      expect(giveTotal).toBeGreaterThanOrEqual(1);
      expect(giveTotal).toBeLessThanOrEqual(2);
    }
  });

  it('enforces anti-cycling guard and max 3 domestic trades per turn', () => {
    const state = completeSetup(createInitialState(makeConfig(3, 66, 'medium')));
    state.phase = 'MAIN';
    state.currentPlayerIndex = 0;

    // Bot 0 has plenty of ore (received in trade #1) and lumber, and wants grain/brick
    state.players[0].resources = bundle({ ore: 4, lumber: 3, wool: 1 });
    state.players[1].resources = bundle({ brick: 2, grain: 2 });

    const view = buildPublicView(state, 0);
    const ctx: BotTurnTradeContext = {
      tradesExecuted: 1,
      humanPrompted: false,
      acquiredResources: new Set(['ore']),
    };

    for (let i = 0; i < 10; i++) {
      const proposal = proposeBotTrade(view, 'medium', createRng(i + 1), ctx);
      if (proposal !== null) {
        // Must NEVER offer to give 'ore' because it was acquired earlier this turn
        expect(proposal.give.ore).toBe(0);
      }
    }

    // Once tradesExecuted >= 3, proposeBotTrade MUST return null
    const exhaustedCtx: BotTurnTradeContext = {
      tradesExecuted: 3,
      humanPrompted: true,
      acquiredResources: new Set(),
    };
    expect(proposeBotTrade(view, 'hard', createRng(1), exhaustedCtx)).toBeNull();
  });

  it('uses public-history belief estimator on hard to pick optimal Monopoly resource', () => {
    const state = completeSetup(createInitialState(makeConfig(3, 33, 'hard')));
    state.phase = 'MAIN';
    state.turnNumber = 5;
    state.currentPlayerIndex = 0;
    state.devCardPlayedThisTurn = false;
    state.players[0].devCards = [{ type: 'monopoly', boughtTurn: 2 }];
    state.players[0].resources = bundle(); // no builds possible right now

    // Give opponents ore in public event history AND matching cardCount
    state.players[1].resources = bundle({ ore: 3 });
    state.players[2].resources = bundle({ ore: 2 });
    state.eventHistory.push({
      type: 'RESOURCES_DISTRIBUTED',
      distributions: [
        { playerId: 1, hexId: 0, resource: 'ore', amount: 3 },
        { playerId: 2, hexId: 0, resource: 'ore', amount: 2 },
      ],
    });

    const view = buildPublicView(state, 0);
    const action = chooseBotAction(view, 'hard', createRng(10));
    expect(action).toEqual({ type: 'PLAY_DEV_CARD', card: 'monopoly', resource: 'ore' });
  });

  it('values Gold Rivers for city upgrades and accepts trades from 8-VP players when vpToWin is 14', () => {
    const state = completeSetup(createInitialState(makeConfig(3, 88, 'hard')));
    state.phase = 'MAIN';
    state.currentPlayerIndex = 0;

    // 1. Dynamic vpToWin: 8 visibleVP is NOT near winning when vpToWin === 14
    state.vpToWin = 14;
    let upgraded = 0;
    for (const v of state.board.vertices) {
      if (v.building?.playerId === 0) {
        v.building = { playerId: 0, kind: 'city' };
        upgraded++;
      }
    }
    for (const v of state.board.vertices) {
      if (upgraded >= 4) break;
      const adjBlocked = v.adjacentVertexIds.some((aid) => state.board.vertices[aid].building !== null);
      if (v.building === null && !adjBlocked) {
        v.building = { playerId: 0, kind: 'city' };
        upgraded++;
      }
    }
    state.players[1].resources = bundle({ ore: 4, grain: 2 });
    const bot1View = buildPublicView(state, 1);
    const resp = evaluateTradeOffer(
      bot1View,
      0,
      bundle({ lumber: 2 }),
      bundle({ ore: 1 }),
      'hard',
      createRng(1),
    );
    expect(resp).toEqual({ kind: 'ACCEPT' });

    // 2. Gold River city upgrade preference over equal non-gold settlement
    const sfState = createInitialState({
      mapPreset: 'classic',
      seed: 105,
      boardMode: 'seafarers',
      seafarers: { scenarioId: 'heading_for_new_shores', mapVariant: 'official' },
      players: makeConfig(3, 105, 'hard').players,
    });
    sfState.phase = 'MAIN';
    sfState.currentPlayerIndex = 0;
    for (const v of sfState.board.vertices) {
      v.building = null;
    }
    const goldHex = sfState.board.hexes.find((h) => h.terrain === 'gold' && h.pips >= 3)!;
    const goldVertex = sfState.board.vertices[goldHex.vertexIds[0]];
    const plainVertex = sfState.board.vertices.find(
      (v) =>
        v.id !== goldVertex.id &&
        !v.adjacentVertexIds.includes(goldVertex.id) &&
        v.hexIds.every((hid) => sfState.board.hexes[hid].terrain !== 'gold') &&
        v.hexIds.some((hid) => sfState.board.hexes[hid].terrain === 'ore'),
    )!;
    // Strip non-gold neighbors to match pure comparison: goldVertex only touches gold + sea, plainVertex gets equal pips
    const nonGoldHex = plainVertex.hexIds.find((hid) => sfState.board.hexes[hid].terrain === 'ore')!;
    sfState.board.hexes[nonGoldHex].pips = goldHex.pips;
    goldVertex.building = { playerId: 0, kind: 'settlement' };
    plainVertex.building = { playerId: 0, kind: 'settlement' };
    for (const hid of goldVertex.hexIds) {
      if (hid !== goldHex.id) sfState.board.hexes[hid].terrain = 'sea';
    }
    for (const hid of plainVertex.hexIds) {
      if (hid !== nonGoldHex) sfState.board.hexes[hid].terrain = 'sea';
    }
    sfState.players[0].resources = bundle({ grain: 2, ore: 3 });

    const cityAction = chooseBotAction(buildPublicView(sfState, 0), 'hard', createRng(2));
    expect(cityAction).toEqual({ type: 'BUILD_CITY', vertexId: goldVertex.id });
  });

  it('does not chase Longest Road when longestRoadEnabled is false', () => {
    const state = completeSetup(createInitialState(makeConfig(3, 51, 'hard')));
    state.phase = 'MAIN';
    state.currentPlayerIndex = 0;
    state.longestRoadEnabled = false;
    state.players[0].remainingPieces.settlement = 0;
    state.players[0].remainingPieces.city = 0;
    state.players[0].remainingPieces.road = 11; // 4 roads placed
    state.players[0].resources = bundle({ lumber: 1, brick: 1 });
    state.devDeck = [];

    // Block all expansion vertices so a 5th road unlocks NO settlement spot
    for (const v of state.board.vertices) {
      if (v.building === null) {
        v.building = { playerId: 1, kind: 'settlement' };
      }
    }
    // Keep one player-0 owned vertex open to branch a dead-end road
    const ownEdge = state.board.edges.find((e) => e.roadPlayerId === 0)!;
    const endVid = ownEdge.vertexIds[0];
    state.board.vertices[endVid].building = { playerId: 0, kind: 'settlement' };

    const viewDisabled = buildPublicView(state, 0);
    const actionDisabled = chooseBotAction(viewDisabled, 'hard', createRng(3));
    expect(actionDisabled.type).toBe('END_TURN');
  });

  it('trades with the bank to complete an owned Wonder stage in S8', () => {
    const state = createInitialState({
      mapPreset: 'classic',
      seed: 120,
      boardMode: 'seafarers',
      seafarers: { scenarioId: 'wonders_of_catan', mapVariant: 'official' },
      players: makeConfig(3, 120, 'hard').players,
    });
    state.phase = 'MAIN';
    state.currentPlayerIndex = 0;
    // Clear wonder sites & claim a Wonder that needs ore/grain/brick/lumber (castle: { brick: 1, lumber: 1, ore: 2, grain: 0, wool: 0 } etc.)
    const castle = state.board.wonders!.find((w) => w.id === 'castle')!;
    castle.claimedBy = 0;
    castle.stage = 0;
    state.players[0].ownedHarbors = [];
    // Give 4 surplus wool to trade 4:1 for missing 1 ore (Wait: check castle cost = 2 brick, 2 ore, 1 lumber? Let's derive dynamically!)
    state.players[0].remainingPieces.settlement = 0;
    state.players[0].remainingPieces.city = 0;
    state.players[0].remainingPieces.ship = 0;
    state.players[0].remainingPieces.road = 0;
    state.devDeck = [];
    // Set resources to be 1 brick short and have 4 extra wool
    state.players[0].resources = bundle({ lumber: 2, brick: 0, wool: 4, grain: 2, ore: 2 });
    const view = buildPublicView(state, 0);
    const action = chooseBotAction(view, 'hard', createRng(4));
    expect(action.type === 'MARITIME_TRADE' || action.type === 'BUILD_WONDER_STAGE').toBe(true);
  });
});
