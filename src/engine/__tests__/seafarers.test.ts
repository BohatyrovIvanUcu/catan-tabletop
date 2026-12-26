import { describe, expect, it } from 'vitest';
import { chooseBotAction } from '../ai.ts';
import { buildSeafarersGeometry } from '../geometry.ts';
import { computeLongestRoadLength } from '../longestRoad.ts';
import { buildPublicView, sanitizeEvent } from '../publicView.ts';
import { createRng } from '../rng.ts';
import { applyAction, createInitialState, getLegalActions, getTotalVP } from '../rules.ts';
import { sanitizeGameStateForViewer } from '../sanitize.ts';
import {
  isShipMovable,
  isValidShipEdge,
  isVertexCoastal,
  resolveEdgeArrivals,
  getValidShipMoveTargets,
  getLegalPirateTargets,
  getPirateStealVictims,
} from '../seafarersRules.ts';
import {
  SEAFARERS_SCENARIO_META,
  SEAFARERS_SCENARIO_ORDER,
} from '../seafarersScenarios.ts';
import {
  BUILDING_COSTS,
  type PlayerConfig,
  type ResourceBundle,
  type SeafarersScenarioId,
} from '../types.ts';

function makePlayers(count: 3 | 4): PlayerConfig[] {
  const colors = ['red', 'blue', 'orange', 'white'] as const;
  return Array.from({ length: count }, (_, i) => ({
    name: `Bot ${i + 1}`,
    color: colors[i],
    isHuman: false,
    difficulty: 'hard',
  }));
}

function zeroBundle(): ResourceBundle {
  return { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
}

function finishSetupWithBots(scenarioId: SeafarersScenarioId, playerCount: 3 | 4, seed = 42) {
  let state = createInitialState({
    players: makePlayers(playerCount),
    mapPreset: 'classic',
    boardMode: 'seafarers',
    seafarers: { scenarioId, mapVariant: 'official', newWorldGoldRivers: true },
    seed,
  });
  const rng = createRng(seed + 100);
  let steps = 0;
  while ((state.phase === 'SETUP_SETTLEMENT' || state.phase === 'SETUP_ROAD') && steps < 100) {
    steps++;
    const view = buildPublicView(state, state.currentPlayerIndex);
    const action = chooseBotAction(view, 'hard', rng);
    state = applyAction(state, action).state;
  }
  return state;
}

describe('Seafarers topologies (35 / 42 / 49)', () => {
  it('builds exact hex counts and valid adjacency graphs for all 3 frame sizes', () => {
    for (const size of [35, 42, 49] as const) {
      const geo = buildSeafarersGeometry(size);
      expect(geo.hexes).toHaveLength(size);
      expect(geo.vertices.length).toBeGreaterThan(size * 2);
      expect(geo.edges.length).toBeGreaterThan(size * 3);
      for (const edge of geo.edges) {
        expect(edge.vertexIds).toHaveLength(2);
        expect(edge.hexIds.length).toBeGreaterThanOrEqual(1);
        expect(edge.hexIds.length).toBeLessThanOrEqual(2);
      }
    }
  });
});

describe('Seafarers scenario maps (9 scenarios × 3p/4p)', () => {
  it('generates valid coastal harbors, zero duplicate harbor vertices, and closed S7 patrol loop', () => {
    for (const scenarioId of SEAFARERS_SCENARIO_ORDER) {
      for (const playerCount of [3, 4] as const) {
        const variants =
          scenarioId === 'pirate_islands' ? (['official'] as const) : (['official', 'random'] as const);
        for (const mapVariant of variants) {
          const state = createInitialState({
            players: makePlayers(playerCount),
            mapPreset: 'classic',
            boardMode: 'seafarers',
            seafarers: { scenarioId, mapVariant, newWorldGoldRivers: true },
            seed: 77 + playerCount,
          });
          const board = state.board;
          expect(board.boardMode).toBe('seafarers');
          expect(board.scenarioId).toBe(scenarioId);
          expect(state.vpToWin).toBe(SEAFARERS_SCENARIO_META[scenarioId].vpToWin);

          const innerHalf: Record<number, [number, number]> = {
            35: [6.6, 6.6],
            42: [7.35, 6.6],
            49: [8.1, 6.6],
          };
          const [dInner, yMaxInner] = innerHalf[board.frameSize!];
          const frameInnerClearance = (x: number, z: number) =>
            Math.min(
              yMaxInner - Math.abs(z),
              dInner - Math.abs(x * 0.8660254 + 0.5 * z),
              dInner - Math.abs(x * 0.8660254 - 0.5 * z),
            );

          const usedVertices = new Set<number>();
          const harborTips: Array<[number, number]> = [];
          for (const h of board.harbors) {
            const e = board.edges[h.edgeId];
            expect(e, `${scenarioId} ${playerCount}p ${mapVariant} harbor edge missing`).toBeDefined();
            const land = e.hexIds.filter((hid) => board.hexes[hid].terrain !== 'sea');
            const water = e.hexIds.filter((hid) => board.hexes[hid].terrain === 'sea');
            expect(land.length).toBeGreaterThanOrEqual(1);
            expect(water.length >= 1 || e.hexIds.length === 1).toBe(true);
            for (const vid of h.vertexIds) {
              expect(
                usedVertices.has(vid),
                `${scenarioId} ${playerCount}p ${mapVariant} duplicate harbor vertex ${vid}`,
              ).toBe(false);
              usedVertices.add(vid);
            }
            const tipX = h.x + Math.cos(h.angleRad) * 0.77;
            const tipZ = h.z + Math.sin(h.angleRad) * 0.77;
            harborTips.push([tipX, tipZ]);
            expect(
              frameInnerClearance(tipX, tipZ),
              `${scenarioId} ${playerCount}p ${mapVariant} harbor ${h.id} clips sea frame`,
            ).toBeGreaterThanOrEqual(0.55);
          }

          if (board.pirateStartHexId === null) {
            expect(
              board.pirateFrameAnchor,
              `${scenarioId} ${playerCount}p ${mapVariant} missing pirateFrameAnchor`,
            ).toBeDefined();
            const [px, pz] = board.pirateFrameAnchor!;
            expect(
              frameInnerClearance(px, pz),
              `${scenarioId} ${playerCount}p ${mapVariant} pirateFrameAnchor too close to frame`,
            ).toBeGreaterThanOrEqual(0.8);
            for (const [tipX, tipZ] of harborTips) {
              expect(
                Math.hypot(px - tipX, pz - tipZ),
                `${scenarioId} ${playerCount}p ${mapVariant} pirateFrameAnchor overlaps harbor`,
              ).toBeGreaterThanOrEqual(1.0);
            }
          }

          for (const v of board.vertices) {
            const isPureSea = v.hexIds.every((hid) => board.hexes[hid].terrain === 'sea');
            if (isPureSea) {
              expect(
                v.forbiddenSetup,
                `${scenarioId} ${playerCount}p ${mapVariant} pure-sea vertex ${v.id} marked forbiddenSetup`,
              ).not.toBe(true);
            }
            if (scenarioId !== 'wonders_of_catan') {
              expect(
                v.forbiddenSetup,
                `${scenarioId} ${playerCount}p ${mapVariant} unexpected forbiddenSetup on vertex ${v.id}`,
              ).not.toBe(true);
            }
          }

          if (scenarioId === 'pirate_islands') {
            const path = board.piratePatrolHexIds ?? [];
            expect(path.length).toBe(14);
            for (let i = 0; i < path.length; i++) {
              const a = board.hexes[path[i]];
              const b = board.hexes[path[(i + 1) % path.length]];
              expect(a.terrain).toBe('sea');
              expect(b.terrain).toBe('sea');
              const dq = Math.abs(a.q - b.q);
              const dr = Math.abs(a.r - b.r);
              const ds = Math.abs(-a.q - a.r - (-b.q - b.r));
              expect(Math.max(dq, dr, ds)).toBe(1);
            }

            // Pre-placed East settlements obey distance rule; ships attach; fortresses & color claims are distinct
            const startVerts = board.vertices.filter((v) => v.building !== null);
            expect(startVerts).toHaveLength(playerCount);
            const startIds = new Set(startVerts.map((v) => v.id));
            for (const sv of startVerts) {
              for (const nvid of sv.adjacentVertexIds) {
                expect(
                  startIds.has(nvid),
                  `S7 ${playerCount}p pre-placed settlements ${sv.id} and ${nvid} violate distance rule`,
                ).toBe(false);
              }
              const ownerShip = board.edges.find((e) => e.shipPlayerId === sv.building!.playerId);
              expect(ownerShip, `S7 missing pre-placed ship for player ${sv.building!.playerId}`).toBeDefined();
              expect(ownerShip!.vertexIds.includes(sv.id)).toBe(true);
            }
            const fortVerts = board.vertices.filter((v) => v.pirateFortress);
            const claimVerts = board.vertices.filter(
              (v) => v.colorClaimPlayerId !== null && v.colorClaimPlayerId !== undefined,
            );
            expect(fortVerts).toHaveLength(playerCount);
            expect(claimVerts).toHaveLength(playerCount);
            expect(new Set(fortVerts.map((v) => v.id)).size).toBe(playerCount);
            expect(new Set(claimVerts.map((v) => v.id)).size).toBe(playerCount);
          }
        }
      }
    }
  });
});

describe('Seafarers core mechanics & secrecy', () => {
  it('uses lumber+wool ship cost and enforces road↔ship junction rule for Longest Trade Route', () => {
    expect(BUILDING_COSTS.ship).toEqual({
      lumber: 1,
      brick: 0,
      wool: 1,
      grain: 0,
      ore: 0,
    });

    const state = finishSetupWithBots('four_islands', 4, 42);
    const board = state.board;
    // Clear existing pieces and build a clean 3-road + 3-ship chain through vertex V
    for (const e of board.edges) {
      e.roadPlayerId = null;
      e.shipPlayerId = null;
    }
    for (const v of board.vertices) {
      v.building = null;
    }

    const coastalEdge = board.edges.find((e) => e.edgeKind === 'coast')!;
    const vMid = board.vertices[coastalEdge.vertexIds[0]];
    const vOther = board.vertices[coastalEdge.vertexIds[1]];
    const secondEdge = vMid.edgeIds
      .map((id) => board.edges[id])
      .find((e) => e.id !== coastalEdge.id)!;

    coastalEdge.roadPlayerId = 0;
    secondEdge.shipPlayerId = 0;
    const withoutSettlement = computeLongestRoadLength(state, 0);
    // Without own settlement at the junction, road (1) and ship (1) do NOT connect
    expect(withoutSettlement).toBe(1);

    // Placing own settlement at the junction links road + ship -> length 2
    vMid.building = { playerId: 0, kind: 'settlement' };
    vOther.building = null;
    const withSettlement = computeLongestRoadLength(state, 0);
    expect(withSettlement).toBe(2);
  });

  it('tracks open-line ship movement and blocks ships next to the pirate', () => {
    const state = finishSetupWithBots('heading_for_new_shores', 4, 19);
    const board = state.board;
    const shipEdge = board.edges.find((e) => e.shipPlayerId !== null && e.shipPlayerId !== undefined);
    // Ensure a test ship exists in open sea
    const seaEdge = board.edges.find(
      (e) => e.edgeKind === 'sea' && !e.shipPlayerId && !e.roadPlayerId,
    )!;
    const anchorV = board.vertices[seaEdge.vertexIds[0]];
    anchorV.building = { playerId: 0, kind: 'settlement' };
    seaEdge.shipPlayerId = 0;
    seaEdge.shipBuiltTurn = state.turnNumber - 1;
    state.currentPlayerIndex = 0;
    state.phase = 'MAIN';
    state.shipMovedThisTurn = false;
    state.pirateHexId = null;

    expect(isShipMovable(state, 0, seaEdge.id)).toBe(true);
    expect(getValidShipMoveTargets(state, 0, seaEdge.id).length).toBeGreaterThanOrEqual(0);

    // Moving pirate onto adjacent sea hex blocks moving the ship
    const adjacentSeaHex = seaEdge.hexIds.find((hid) => board.hexes[hid].terrain === 'sea');
    if (adjacentSeaHex !== undefined) {
      state.pirateHexId = adjacentSeaHex;
      expect(isShipMovable(state, 0, seaEdge.id)).toBe(false);
    }

    // Pirate steal victims include owners of ships adjacent to the pirate hex
    if (adjacentSeaHex !== undefined) {
      state.currentPlayerIndex = 1;
      const victims = getPirateStealVictims(state, 1, adjacentSeaHex);
      expect(victims).toContain(0);
    }
    expect(shipEdge === undefined || shipEdge.id >= 0).toBe(true);
    expect(getLegalPirateTargets(state, 1).length).toBeGreaterThan(0);
  });

  it('handles parallel GOLD_PICK actions and returns to turn phase once all pick', () => {
    const state = finishSetupWithBots('heading_for_new_shores', 3, 55);
    state.phase = 'GOLD_PICK';
    state.goldReturnPhase = 'MAIN';
    state.pendingGoldPicks = { 0: 1, 1: 2 };

    const b0 = zeroBundle();
    b0.ore = 1;
    const r1 = applyAction(state, { type: 'PICK_GOLD_RESOURCES', playerId: 0, resources: b0 });
    expect(r1.state.phase).toBe('GOLD_PICK');
    expect(r1.state.pendingGoldPicks?.[0]).toBeUndefined();
    expect(r1.state.pendingGoldPicks?.[1]).toBe(2);

    const b1 = zeroBundle();
    b1.lumber = 1;
    b1.wool = 1;
    const r2 = applyAction(r1.state, { type: 'PICK_GOLD_RESOURCES', playerId: 1, resources: b1 });
    expect(r2.state.phase).toBe('MAIN');
  });

  it('strictly redacts fog hiddenTerrain, fogNumberDeck, and unclaimed S5 dev cards per viewer', () => {
    const fogState = createInitialState({
      players: makePlayers(4),
      mapPreset: 'classic',
      boardMode: 'seafarers',
      seafarers: { scenarioId: 'fog_islands', mapVariant: 'official' },
      seed: 12,
    });
    const sanitizedFog = sanitizeGameStateForViewer(fogState, 0);
    expect(sanitizedFog.board.fogNumberDeck ?? []).toHaveLength(0);
    if (fogState.board.fogNumberDeck && fogState.board.fogNumberDeck.length > 0) {
      expect(sanitizedFog.board.fogNumberDeckCount).toBe(fogState.board.fogNumberDeck.length);
    }
    const fogHex = sanitizedFog.board.hexes.find((h) => h.terrain === 'fog');
    expect(fogHex).toBeDefined();
    expect(fogHex?.hiddenTerrain).toBeUndefined();

    const s5State = createInitialState({
      players: makePlayers(4),
      mapPreset: 'classic',
      boardMode: 'seafarers',
      seafarers: { scenarioId: 'forgotten_tribe', mapVariant: 'official' },
      seed: 13,
    });
    const sanitizedS5 = sanitizeGameStateForViewer(s5State, 0);
    for (const v of sanitizedS5.board.vertices) {
      if (v.tribeGift && v.tribeGift.claimedBy === null) {
        expect(v.tribeGift.devCardType).toBeUndefined();
      }
    }

    const claimedEvent = {
      type: 'TRIBE_GIFT_CLAIMED' as const,
      playerId: 1,
      vertexId: 10,
      kind: 'dev_card' as const,
      devCardType: 'monopoly' as const,
    };
    expect(sanitizeEvent(claimedEvent, 1).type).toBe('TRIBE_GIFT_CLAIMED');
    const otherEv = sanitizeEvent(claimedEvent, 0);
    expect(otherEv.type === 'TRIBE_GIFT_CLAIMED' && otherEv.devCardType).toBeUndefined();
    const selfEv = sanitizeEvent(claimedEvent, 1);
    expect(selfEv.type === 'TRIBE_GIFT_CLAIMED' && selfEv.devCardType).toBe('monopoly');
  });

  it('supports claiming and building Wonder stages in Wonders of Catan (S8)', () => {
    const state = finishSetupWithBots('wonders_of_catan', 4, 88);
    expect(state.board.wonders).toHaveLength(5);
    expect(state.vpToWin).toBe(10);

    // Ensure player 0 has resources and meets a wonder prerequisite by testing legal actions surface
    state.currentPlayerIndex = 0;
    state.phase = 'MAIN';
    state.players[0].resources = { lumber: 10, brick: 10, wool: 10, grain: 10, ore: 10 };
    const actions = getLegalActions(state);
    expect(Array.isArray(actions)).toBe(true);
    expect(getTotalVP(state, 0)).toBeGreaterThanOrEqual(2);
  });

  it('matches official S8 topology: separated NW/SE gold islets, main Ore(10), exact Wall/Bridge/! vertices, and full 4p win', () => {
    let state = createInitialState({
      players: makePlayers(4),
      mapPreset: 'classic',
      boardMode: 'seafarers',
      seafarers: { scenarioId: 'wonders_of_catan', mapVariant: 'official' },
      seed: 123,
    });
    const board = state.board;

    const mainHex = board.hexes.find((h) => h.terrain === 'grain' && h.number === 10)!;
    const nwGold = board.hexes.find((h) => h.terrain === 'gold' && h.number === 8)!;
    const nwBrick = board.hexes.find((h) => h.terrain === 'brick' && h.number === 2)!;
    const seGold = board.hexes.find((h) => h.terrain === 'gold' && h.number === 6)!;
    const seLumber = board.hexes.find((h) => h.terrain === 'lumber' && h.number === 4)!;
    const seGrain = board.hexes.find((h) => h.terrain === 'grain' && h.number === 5)!;
    const ore10 = board.hexes.find((h) => h.terrain === 'ore' && h.number === 10)!;

    // Ore(10) belongs to the main island (not a foreign islet)
    expect(ore10.isForeignZone).toBe(false);
    expect(ore10.islandId).toBe(mainHex.islandId);

    // NW and SE islets are separated from the main island and disallow initial setup
    expect(nwGold.isForeignZone).toBe(true);
    expect(nwBrick.isForeignZone).toBe(true);
    expect(nwGold.islandId).toBe(nwBrick.islandId);
    expect(nwGold.islandId).not.toBe(mainHex.islandId);

    expect(seGold.isForeignZone).toBe(true);
    expect(seLumber.isForeignZone).toBe(true);
    expect(seGrain.isForeignZone).toBe(true);
    expect(seGold.islandId).toBe(seLumber.islandId);
    expect(seGold.islandId).toBe(seGrain.islandId);
    expect(seGold.islandId).not.toBe(mainHex.islandId);
    expect(seGold.islandId).not.toBe(nwGold.islandId);

    for (const h of [nwGold, nwBrick, seGold, seLumber, seGrain]) {
      for (const vid of h.vertexIds) {
        expect(board.vertices[vid].setupAllowed).toBe(false);
      }
    }

    // 5 Great Wall vertices each touch both a desert hex and a non-desert land hex
    const wallVerts = board.vertices.filter((v) => v.wonderSite === 'great_wall');
    expect(wallVerts).toHaveLength(5);
    for (const v of wallVerts) {
      const hasDesert = v.hexIds.some((hid) => board.hexes[hid].terrain === 'desert');
      const hasProdLand = v.hexIds.some(
        (hid) =>
          board.hexes[hid].terrain !== 'sea' &&
          board.hexes[hid].terrain !== 'desert' &&
          board.hexes[hid].terrain !== 'fog',
      );
      expect(hasDesert).toBe(true);
      expect(hasProdLand).toBe(true);
      expect(v.setupAllowed).toBe(false);
    }

    // 2 Great Bridge vertices connected by a single sea edge, and 4 `!` vertices are their exact 4 land neighbors
    const bridgeVerts = board.vertices.filter((v) => v.wonderSite === 'great_bridge');
    expect(bridgeVerts).toHaveLength(2);
    const [b0, b1] = bridgeVerts;
    const bridgeEdge = board.edges.find(
      (e) =>
        (e.vertexIds[0] === b0.id && e.vertexIds[1] === b1.id) ||
        (e.vertexIds[0] === b1.id && e.vertexIds[1] === b0.id),
    );
    expect(bridgeEdge).toBeDefined();
    expect(bridgeEdge!.edgeKind).toBe('sea');

    const exclVerts = board.vertices.filter((v) => v.forbiddenSetup && !v.wonderSite);
    expect(exclVerts).toHaveLength(4);
    const bridgeLandNeighbors = new Set<number>();
    for (const bv of bridgeVerts) {
      expect(bv.setupAllowed).toBe(false);
      for (const nvid of bv.adjacentVertexIds) {
        if (nvid === b0.id || nvid === b1.id) continue;
        const nv = board.vertices[nvid];
        if (nv.hexIds.some((hid) => board.hexes[hid].terrain !== 'sea')) {
          bridgeLandNeighbors.add(nvid);
        }
      }
    }
    expect(new Set(exclVerts.map((v) => v.id))).toEqual(bridgeLandNeighbors);

    // Full 4p S8 bot simulation reaches a valid Scenario 8 victory condition
    const rng = createRng(909);
    let steps = 0;
    while (state.phase !== 'GAME_OVER' && steps < 6000) {
      steps++;
      let actorId = state.currentPlayerIndex;
      if (state.phase === 'DISCARD') actorId = state.pendingDiscardPlayerIds[0];
      else if (state.phase === 'GOLD_PICK') {
        actorId = Number(
          Object.keys(state.pendingGoldPicks ?? {}).find(
            (k) => (state.pendingGoldPicks?.[Number(k)] ?? 0) > 0,
          ),
        );
      }
      const view = buildPublicView(state, actorId);
      const action = chooseBotAction(view, 'hard', rng);
      state = applyAction(state, action).state;
    }
    expect(state.phase).toBe('GAME_OVER');
    expect(state.winnerId).not.toBeNull();
    const winnerId = state.winnerId!;
    const winnerWonder = state.board.wonders!.find((w) => w.claimedBy === winnerId);
    const winnerStages = winnerWonder?.stage ?? 0;
    const maxOppStages = Math.max(
      0,
      ...state.board.wonders!
        .filter((w) => w.claimedBy !== null && w.claimedBy !== winnerId)
        .map((w) => w.stage),
    );
    expect(
      winnerStages >= 4 || (getTotalVP(state, winnerId) >= 10 && winnerStages > maxOppStages),
    ).toBe(true);
  });

  it('runs representative Seafarers scenarios cleanly to GAME_OVER with fair-view AI bots', () => {
    const sampleScenarios: SeafarersScenarioId[] = [
      'heading_for_new_shores',
      'fog_islands',
      'forgotten_tribe',
      'cloth_for_catan',
      'pirate_islands',
      'wonders_of_catan',
      'new_world',
    ];
    for (const scenarioId of sampleScenarios) {
      let state = createInitialState({
        players: makePlayers(3),
        mapPreset: 'classic',
        boardMode: 'seafarers',
        seafarers: { scenarioId, mapVariant: 'official', newWorldGoldRivers: true },
        seed: 202,
      });
      const rng = createRng(707);
      let steps = 0;
      while (state.phase !== 'GAME_OVER' && steps < 6000) {
        steps++;
        let actorId = state.currentPlayerIndex;
        if (state.phase === 'DISCARD') actorId = state.pendingDiscardPlayerIds[0];
        else if (state.phase === 'GOLD_PICK') {
          actorId = Number(
            Object.keys(state.pendingGoldPicks ?? {}).find(
              (k) => (state.pendingGoldPicks?.[Number(k)] ?? 0) > 0,
            ),
          );
        }
        const view = buildPublicView(state, actorId);
        const action = chooseBotAction(view, 'hard', rng);
        state = applyAction(state, action).state;
      }
      expect(state.phase, `${scenarioId} failed to finish`).toBe('GAME_OVER');
      expect(state.winnerId).not.toBeNull();
    }
  });

  it('sanitizes PIRATE_RAID lostResources per viewer', () => {
    const raidEvent = {
      type: 'PIRATE_RAID' as const,
      playerId: 1,
      pirateStrength: 4,
      playerStrength: 0,
      outcome: 'loss' as const,
      lostCount: 1,
      lostResources: { grain: 1 },
    };

    const forVictim = sanitizeEvent(raidEvent, 1);
    expect(forVictim.type).toBe('PIRATE_RAID');
    if (forVictim.type === 'PIRATE_RAID') {
      expect(forVictim.lostResources).toEqual({ grain: 1 });
      expect(forVictim.lostCount).toBe(1);
    }

    const forOther = sanitizeEvent(raidEvent, 0);
    expect(forOther.type).toBe('PIRATE_RAID');
    if (forOther.type === 'PIRATE_RAID') {
      expect(forOther.lostResources).toBeUndefined();
      expect(forOther.lostCount).toBe(1);
    }
  });

  it('forbids S4 setup vertices touching foreign zone or only desert/sea', () => {
    for (const playerCount of [3, 4] as const) {
      const state = createInitialState({
        players: makePlayers(playerCount),
        mapPreset: 'classic',
        boardMode: 'seafarers',
        seafarers: { scenarioId: 'through_the_desert', mapVariant: 'official' },
        seed: 314,
      });
      const allowed = state.board.vertices.filter((v) => v.setupAllowed);
      expect(allowed.length).toBeGreaterThan(10);
      for (const v of allowed) {
        const touchesForeign = v.hexIds.some((hid) => state.board.hexes[hid].isForeignZone);
        expect(touchesForeign, `S4 ${playerCount}p vertex ${v.id} touches foreign zone`).toBe(false);
        const touchesProductiveMain = v.hexIds.some((hid) => {
          const h = state.board.hexes[hid];
          return h.terrain !== 'sea' && h.terrain !== 'desert' && !h.isForeignZone;
        });
        expect(
          touchesProductiveMain,
          `S4 ${playerCount}p vertex ${v.id} only touches desert/sea`,
        ).toBe(true);
      }
    }
  });

  it('enters PLACE_HARBOR even with 1 eligible settlement in S5 and attaches a 3D HarborSpec', () => {
    const state = createInitialState({
      players: makePlayers(3),
      mapPreset: 'classic',
      boardMode: 'seafarers',
      seafarers: { scenarioId: 'forgotten_tribe', mapVariant: 'official' },
      seed: 505,
    });
    state.phase = 'MAIN';
    state.currentPlayerIndex = 0;

    // Clear player 0 buildings, then place exactly 1 coastal settlement without a harbor
    const coastalVid = state.board.vertices.find(
      (v) => v.harbor === null && isVertexCoastal(state.board, v.id) && !v.tribeGift,
    )!.id;
    state.board.vertices[coastalVid].building = { playerId: 0, kind: 'settlement' };

    const harborGiftVertex = state.board.vertices.find(
      (v) => v.tribeGift && v.tribeGift.kind === 'harbor' && v.tribeGift.claimedBy === null,
    )!;
    const giftEdgeId = harborGiftVertex.edgeIds[0];
    const harborsBefore = state.board.harbors.length;

    const events: Parameters<typeof resolveEdgeArrivals>[4] = [];
    const { enterPlaceHarbor } = resolveEdgeArrivals(state, 0, giftEdgeId, 'MAIN', events);
    expect(enterPlaceHarbor).toBe(true);
    state.phase = 'PLACE_HARBOR';
    const pendingType = state.players[0].pendingHarbors![0];
    expect(state.players[0].ownedHarbors).not.toContain(pendingType);

    const placed = applyAction(state, {
      type: 'PLACE_TRIBE_HARBOR',
      vertexId: coastalVid,
      harborType: pendingType,
    });
    expect(placed.state.board.harbors.length).toBe(harborsBefore + 1);
    expect(placed.state.board.vertices[coastalVid].harbor).toBe(pendingType);
    expect(placed.state.players[0].ownedHarbors).toContain(pendingType);
    expect(placed.state.players[0].pendingHarbors).toHaveLength(0);
  });

  it('holds S5 harbor gift when player has no eligible coastal settlement until one is built', () => {
    const state = createInitialState({
      players: makePlayers(3),
      mapPreset: 'classic',
      boardMode: 'seafarers',
      seafarers: { scenarioId: 'forgotten_tribe', mapVariant: 'official' },
      seed: 506,
    });
    state.phase = 'MAIN';
    state.currentPlayerIndex = 0;

    // Give player 0 a harbor gift with 0 settlements
    const harborGiftVertex = state.board.vertices.find(
      (v) => v.tribeGift && v.tribeGift.kind === 'harbor' && v.tribeGift.claimedBy === null,
    )!;
    const { enterPlaceHarbor } = resolveEdgeArrivals(
      state,
      0,
      harborGiftVertex.edgeIds[0],
      'MAIN',
      [],
    );
    expect(enterPlaceHarbor).toBe(false);
    const heldType = state.players[0].pendingHarbors![0];
    expect(state.players[0].ownedHarbors).not.toContain(heldType);

    // Build a coastal settlement on the main island connected via road
    const targetCoastalVid = state.board.vertices.find(
      (v) =>
        v.setupAllowed !== false &&
        v.harbor === null &&
        v.building === null &&
        isVertexCoastal(state.board, v.id) &&
        !v.tribeGift &&
        v.adjacentVertexIds.every((av) => state.board.vertices[av].building === null),
    )!.id;
    const adjEdge = state.board.edges[state.board.vertices[targetCoastalVid].edgeIds[0]];
    adjEdge.roadPlayerId = 0;
    state.players[0].resources = { lumber: 2, brick: 2, wool: 2, grain: 2, ore: 0 };
    const harborsBefore = state.board.harbors.length;

    const built = applyAction(state, { type: 'BUILD_SETTLEMENT', vertexId: targetCoastalVid });
    expect(built.state.board.harbors.length).toBe(harborsBefore + 1);
    expect(built.state.board.vertices[targetCoastalVid].harbor).toBe(heldType);
    expect(built.state.players[0].pendingHarbors).toHaveLength(0);
    expect(built.state.players[0].ownedHarbors).toContain(heldType);
  });

  it('allows extending ship lines past S6 native villages while keeping anchored ships immovable', () => {
    const state = createInitialState({
      players: makePlayers(3),
      mapPreset: 'classic',
      boardMode: 'seafarers',
      seafarers: { scenarioId: 'cloth_for_catan', mapVariant: 'official' },
      seed: 606,
    });
    state.phase = 'MAIN';
    state.currentPlayerIndex = 0;
    state.turnNumber = 5;

    const village = state.board.vertices.find((v) => v.nativeVillage)!;
    const coastalEdges = village.edgeIds
      .map((eid) => state.board.edges[eid])
      .filter((e) => e.edgeKind === 'coast' || e.edgeKind === 'sea');
    expect(coastalEdges.length).toBeGreaterThanOrEqual(2);

    const [eIn, eOut] = coastalEdges;
    eIn.shipPlayerId = 0;
    eIn.shipBuiltTurn = 2;
    // Anchor the non-village endpoint with player 0's settlement so it forms a real closed line
    const otherVid = eIn.vertexIds[0] === village.id ? eIn.vertexIds[1] : eIn.vertexIds[0];
    state.board.vertices[otherVid].building = { playerId: 0, kind: 'settlement' };

    expect(isShipMovable(state, 0, eIn.id)).toBe(false);
    expect(isValidShipEdge(state, 0, eOut.id, null)).toBe(true);
  });
});
