import type { SeededRng } from './rng.ts';
import {
  canPlayerClaimWonder,
  getEdgeKind,
  getEligibleTribeHarborVertices,
  getLegalPirateTargets,
  getLegalRobberHexes,
  getPlayerFortressVertex,
  getScenarioId,
  getValidShipMoveTargets,
  isEdgeBlockedByPirate,
  isPlayerShipLineConnectedToVertex,
  isShipMovable,
  isValidShipEdge,
} from './seafarersRules.ts';
import {
  BUILDING_COSTS,
  RESOURCE_TYPES,
  VP_TO_WIN,
  WONDER_STAGE_COSTS,
  isSeafarersBoardMode,
  type Difficulty,
  type GameAction,
  type GameState,
  type PublicGameView,
  type ResourceBundle,
  type ResourceType,
} from './types.ts';
import {
  canAfford,
  getTotalResourceCount,
  isValidRoadEdge,
  isValidSettlementVertex,
} from './rules.ts';

function emptyBundle(): ResourceBundle {
  return { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
}

/**
 * Constructs a minimal GameState view shim from a PublicGameView so Seafarers rule helpers
 * stay single-source-of-truth without exposing hidden server data.
 */
function toStateShim(view: PublicGameView): GameState {
  const players = Array.from({ length: view.opponents.length + 1 }, (_, id) => {
    if (id === view.viewerId) return view.self;
    const opp = view.opponents.find((o) => o.id === id)!;
    return {
      id: opp.id,
      name: opp.name,
      color: opp.color,
      isHuman: opp.isHuman,
      difficulty: opp.difficulty,
      resources: emptyBundle(),
      devCards: [],
      playedKnights: opp.playedKnights,
      remainingPieces: { ...opp.remainingPieces },
      ownedHarbors: [...opp.ownedHarbors],
      bonusVp: opp.bonusVp,
      clothCount: opp.clothCount,
      publicResourceCount: opp.cardCount,
      publicDevCardCount: opp.devCardCount,
    };
  });

  const longestRoadLengths = players.map((p) => {
    if (p.id === view.viewerId) return 0;
    return view.opponents.find((o) => o.id === p.id)?.longestRoadLength ?? 0;
  });

  return {
    config: {
      players: players.map((p) => ({
        name: p.name,
        color: p.color,
        isHuman: p.isHuman,
        difficulty: p.difficulty,
      })),
      mapPreset: 'classic',
      seed: 0,
      boardMode: view.boardMode ?? 'seafarers',
      seafarers: view.seafarers,
    },
    board: view.board,
    players,
    phase: view.phase,
    currentPlayerIndex: view.currentPlayerIndex,
    turnNumber: view.turnNumber,
    setupStepIndex: 0,
    lastSetupSettlementVertexId: null,
    robberReturnPhase: 'MAIN',
    diceRoll: view.diceRoll,
    robberHexId: view.robberHexId,
    devDeck: [],
    devDeckCount: view.devDeckCount,
    bank: view.bank,
    longestRoadHolder: view.longestRoadHolder,
    longestRoadLength: view.longestRoadLength,
    longestRoadLengths,
    largestArmyHolder: view.largestArmyHolder,
    largestArmySize: view.largestArmySize,
    winnerId: view.winnerId,
    pendingDiscardPlayerIds: view.pendingDiscardPlayerIds,
    roadBuildingRemaining: view.roadBuildingRemaining,
    devCardPlayedThisTurn: view.devCardPlayedThisTurn,
    rngState: 0,
    eventHistory: [],
    vpToWin: view.vpToWin,
    pirateHexId: view.pirateHexId,
    hasRobber: view.hasRobber,
    hasPirate: view.hasPirate,
    longestRoadEnabled: view.longestRoadEnabled,
    largestArmyEnabled: view.largestArmyEnabled,
    shipMovedThisTurn: view.shipMovedThisTurn,
    pendingGoldPicks: view.pendingGoldPicks,
    activeStealTarget: view.activeStealTarget,
    fortressAttackedThisTurn: view.fortressAttackedThisTurn,
    pirateFleetDestroyed: view.pirateFleetDestroyed,
    robberLeftDesert: view.robberLeftDesert,
    pairedTurnStage: view.pairedTurnStage,
    primaryPlayerIndex: view.primaryPlayerIndex,
    secondaryPlayerIndex: view.secondaryPlayerIndex,
  };
}

interface GoalTarget {
  x: number;
  z: number;
  weight: number;
  vertexIds: number[];
}

function isOpenBuildSpotIgnoringConnection(state: GameState, vertexId: number): boolean {
  const v = state.board.vertices[vertexId];
  if (!v || v.building !== null) return false;
  if (v.pirateFortress || v.nativeVillage) return false;
  for (const adjId of v.adjacentVertexIds) {
    if (state.board.vertices[adjId].building !== null) return false;
  }
  return v.hexIds.some((hid) => {
    const h = state.board.hexes[hid];
    return h.terrain !== 'sea' && h.terrain !== 'fog' && !h.noProduction;
  });
}

function getGoalTargets(state: GameState, playerId: number): GoalTarget[] {
  const sid = getScenarioId(state);
  const goals: GoalTarget[] = [];
  const { vertices, hexes } = state.board;

  if (sid === 'fog_islands') {
    for (const h of hexes) {
      if (h.terrain === 'fog') {
        goals.push({ x: h.x, z: h.z, weight: 2.2, vertexIds: [...h.vertexIds] });
      }
    }
  } else if (sid === 'forgotten_tribe') {
    for (const v of vertices) {
      if (v.tribeGift && v.tribeGift.claimedBy === null) {
        goals.push({
          x: v.x,
          z: v.z,
          weight: v.tribeGift.kind === 'vp' ? 3.8 : 3.0,
          vertexIds: [v.id],
        });
      }
    }
  } else if (sid === 'cloth_for_catan') {
    for (const v of vertices) {
      if (
        v.nativeVillage &&
        v.nativeVillage.clothRemaining > 0 &&
        !v.nativeVillage.connectedPlayerIds.includes(playerId)
      ) {
        goals.push({ x: v.x, z: v.z, weight: 4.5, vertexIds: [v.id] });
      }
    }
  } else if (sid === 'pirate_islands') {
    const fortVid = getPlayerFortressVertex(state.board, playerId);
    if (fortVid !== null && !state.players[playerId].fortressCaptured) {
      const fv = vertices[fortVid];
      goals.push({ x: fv.x, z: fv.z, weight: 10.0, vertexIds: [fortVid] });
    }
  } else if (sid === 'wonders_of_catan') {
    for (const v of vertices) {
      if (v.wonderSite && v.building === null) {
        goals.push({ x: v.x, z: v.z, weight: 4.8, vertexIds: [v.id] });
      }
    }
    for (const h of hexes) {
      if (h.isForeignZone && h.terrain !== 'sea' && h.terrain !== 'fog' && !h.noProduction) {
        const openVids = h.vertexIds.filter((vid) => isOpenBuildSpotIgnoringConnection(state, vid));
        if (openVids.length > 0) {
          goals.push({ x: h.x, z: h.z, weight: 2.6, vertexIds: openVids });
        }
      }
    }
  } else {
    // S1, S2, S4, New World: aim for unclaimed foreign islands
    const claimed = new Set(state.players[playerId].claimedForeignIslandIds ?? []);
    const home = new Set(state.players[playerId].homeIslandIds ?? []);
    for (const h of hexes) {
      if (h.terrain === 'sea' || h.terrain === 'fog' || h.islandId == null) continue;
      const isForeign =
        sid === 'heading_for_new_shores' || sid === 'through_the_desert'
          ? Boolean(h.isForeignZone)
          : !home.has(h.islandId);
      if (isForeign && !claimed.has(h.islandId)) {
        const openVids = h.vertexIds.filter((vid) => isOpenBuildSpotIgnoringConnection(state, vid));
        if (openVids.length > 0) {
          goals.push({
            x: h.x,
            z: h.z,
            weight: h.terrain === 'gold' ? 4.8 : 3.2,
            vertexIds: openVids,
          });
        }
      }
    }
  }

  // Always include EVERY buildable unowned Gold River across ALL scenarios (including S3, S8, and already-claimed islands!)
  if (sid !== 'forgotten_tribe' && sid !== 'cloth_for_catan') {
    for (const h of hexes) {
      if (h.terrain !== 'gold' || h.noProduction) continue;
      const alreadyOwned = h.vertexIds.some((vid) => vertices[vid].building?.playerId === playerId);
      if (alreadyOwned) continue;
      const openVids = h.vertexIds.filter((vid) => isOpenBuildSpotIgnoringConnection(state, vid));
      if (openVids.length > 0) {
        goals.push({ x: h.x, z: h.z, weight: 4.8, vertexIds: openVids });
      }
    }
  }

  return goals;
}

function minGoalDistEuclidean(
  goals: ReadonlyArray<GoalTarget>,
  x: number,
  z: number,
): number {
  if (goals.length === 0) return 0;
  let best = Infinity;
  for (const g of goals) {
    const d = Math.hypot(g.x - x, g.z - z) / g.weight;
    if (d < best) best = d;
  }
  return best;
}

/**
 * Computes weighted multi-source BFS distances from all goal vertices across the board graph.
 * Uses a fast bucket/queue relaxation (edges have unit cost 1.0, seeds carry priority offset).
 */
function computeVertexGoalDistances(
  state: GameState,
  playerId: number,
  goals: ReadonlyArray<GoalTarget>,
  mode: 'ship' | 'road',
): Float64Array {
  const { vertices, edges } = state.board;
  const dist = new Float64Array(vertices.length);
  dist.fill(Infinity);
  if (goals.length === 0) return dist;

  const queue: number[] = [];
  for (const g of goals) {
    const startCost = (10 - Math.min(9.5, g.weight)) * 0.35;
    for (const vid of g.vertexIds) {
      if (startCost < dist[vid]) {
        dist[vid] = startCost;
        queue.push(vid);
      }
    }
  }

  // Since all edges have uniform weight 1 and seed costs lie within ~[0.175, 2.8],
  // simple SPFA-style queue relaxation converges in milliseconds on Seafarers graphs.
  let head = 0;
  while (head < queue.length) {
    const vid = queue[head++];
    const baseD = dist[vid];
    const v = vertices[vid];
    for (const eid of v.edgeIds) {
      const e = edges[eid];
      const nextVid = e.vertexIds[0] === vid ? e.vertexIds[1] : e.vertexIds[0];
      const kind = getEdgeKind(e, state.board);

      if (mode === 'ship') {
        if (kind === 'land') continue;
        // Skip edges blocked by pirate or opponent ships (unless already owned by self)
        if (e.shipPlayerId !== playerId) {
          if (e.shipPlayerId != null || e.roadPlayerId != null) continue;
          if (isEdgeBlockedByPirate(state, eid)) continue;
        }
      } else {
        if (kind === 'sea') continue;
        if (e.roadPlayerId !== playerId) {
          if (e.roadPlayerId != null || e.shipPlayerId != null) continue;
        }
        const nextV = vertices[nextVid];
        if (nextV.building !== null && nextV.building.playerId !== playerId) continue;
      }

      const nd = baseD + 1.0;
      if (nd < dist[nextVid]) {
        dist[nextVid] = nd;
        queue.push(nextVid);
      }
    }
  }

  return dist;
}

function getEdgeGoalDistance(
  state: GameState,
  edgeId: number,
  goals: ReadonlyArray<GoalTarget>,
  bfsDist: Float64Array,
): number {
  const e = state.board.edges[edgeId];
  const d0 = bfsDist[e.vertexIds[0]];
  const d1 = bfsDist[e.vertexIds[1]];
  const minBfs = Math.min(d0, d1);
  if (Number.isFinite(minBfs)) {
    return minBfs;
  }
  return 100 + minGoalDistEuclidean(goals, e.x, e.z);
}

function scoreSetupVertex(state: GameState, playerId: number, vertexId: number): number {
  const v = state.board.vertices[vertexId];
  let score = 0;
  const seenRes = new Set<string>();
  for (const hid of v.hexIds) {
    const h = state.board.hexes[hid];
    if (h.terrain === 'sea' || h.terrain === 'desert' || h.terrain === 'fog' || h.noProduction) {
      continue;
    }
    const pips = h.pips;
    if (h.terrain === 'gold') {
      score += pips * 1.65 + 2.2;
    } else {
      score += pips;
      if (!seenRes.has(h.terrain)) {
        score += 1.4;
        seenRes.add(h.terrain);
      }
      // Seafarers heavily values lumber & wool for ships!
      if (h.terrain === 'lumber' || h.terrain === 'wool') score += 0.9;
    }
  }
  if (v.harbor) score += 1.2;
  // Slightly prefer coastal access to launch ships
  const touchesSea =
    v.hexIds.length < 3 || v.hexIds.some((hid) => state.board.hexes[hid].terrain === 'sea');
  if (touchesSea) score += 1.1;

  // Mild pull toward scenario objectives & gold rivers
  const goals = getGoalTargets(state, playerId);
  if (goals.length > 0) {
    score -= minGoalDistEuclidean(goals, v.x, v.z) * 0.25;
  }
  return score;
}

function chooseGoldPick(view: PublicGameView, rng: SeededRng): GameAction {
  const pid = view.viewerId;
  const owed = view.pendingGoldPicks?.[pid] ?? 0;
  const totalBank = getTotalResourceCount(view.bank);
  const count = Math.min(owed, totalBank);
  const out = emptyBundle();
  const res = view.self.resources;
  const bankCopy = { ...view.bank };

  // Prioritize target build (wonder stage > city > settlement > ship)
  const ownedWonder = view.board.wonders?.find((w) => w.claimedBy === pid && w.stage < 4);
  const priorities: ResourceType[] = ownedWonder
    ? [...RESOURCE_TYPES].sort((a, b) => {
        const needA = Math.max(0, WONDER_STAGE_COSTS[ownedWonder.id][a] - res[a]);
        const needB = Math.max(0, WONDER_STAGE_COSTS[ownedWonder.id][b] - res[b]);
        return needB - needA;
      })
    : [...RESOURCE_TYPES].sort((a, b) => {
        const wantA = (a === 'lumber' || a === 'wool' ? 0.5 : 0) + Math.max(0, 2 - res[a]);
        const wantB = (b === 'lumber' || b === 'wool' ? 0.5 : 0) + Math.max(0, 2 - res[b]);
        return wantB - wantA;
      });

  let picked = 0;
  while (picked < count) {
    let took = false;
    for (const r of priorities) {
      if (bankCopy[r] > 0 && picked < count) {
        out[r] += 1;
        bankCopy[r] -= 1;
        picked += 1;
        took = true;
        if (picked >= count) break;
      }
    }
    if (!took) {
      const avail = RESOURCE_TYPES.filter((r) => bankCopy[r] > 0);
      if (avail.length === 0) break;
      const r = avail[rng.nextInt(avail.length)];
      out[r] += 1;
      bankCopy[r] -= 1;
      picked += 1;
    }
  }
  return { type: 'PICK_GOLD_RESOURCES', playerId: pid, resources: out };
}

function chooseBestHarborVertex(state: GameState, playerId: number): number {
  const eligible = getEligibleTribeHarborVertices(state.board, playerId);
  let bestVid = eligible[0];
  let bestScore = -Infinity;
  for (const vid of eligible) {
    const v = state.board.vertices[vid];
    const prod = v.hexIds.reduce((s, hid) => {
      const h = state.board.hexes[hid];
      if (h.terrain === 'sea' || h.terrain === 'fog' || h.terrain === 'desert' || h.noProduction) {
        return s;
      }
      return s + (h.terrain === 'gold' ? h.pips * 1.5 : h.pips);
    }, 0);
    if (prod > bestScore) {
      bestScore = prod;
      bestVid = vid;
    }
  }
  return bestVid;
}

function chooseBestSeafarersCityVertex(
  state: GameState,
  playerId: number,
  robberHexId: number,
): number | null {
  let bestVid: number | null = null;
  let bestScore = -Infinity;
  for (const v of state.board.vertices) {
    if (v.building?.playerId !== playerId || v.building.kind !== 'settlement') continue;
    let score = 0;
    for (const hid of v.hexIds) {
      const h = state.board.hexes[hid];
      if (h.terrain === 'desert' || h.terrain === 'sea' || h.terrain === 'fog' || h.noProduction) {
        continue;
      }
      const mult = hid === robberHexId ? 0.6 : 1.0;
      const weight =
        h.terrain === 'gold' ? 1.65 : h.terrain === 'ore' || h.terrain === 'grain' ? 1.15 : 1.0;
      score += h.pips * weight * mult;
    }
    if (score > bestScore) {
      bestScore = score;
      bestVid = v.id;
    }
  }
  return bestVid;
}

function getTrueSelfVP(view: PublicGameView, state: GameState, pid: number): number {
  let vp = state.board.vertices.reduce(
    (s, v) => s + (v.building?.playerId === pid ? (v.building.kind === 'city' ? 2 : 1) : 0),
    0,
  );
  vp += view.self.bonusVp ?? 0;
  vp += Math.floor((view.self.clothCount ?? 0) / 2);
  if (view.longestRoadEnabled !== false && view.longestRoadHolder === pid) vp += 2;
  if (view.largestArmyEnabled !== false && view.largestArmyHolder === pid) vp += 2;
  vp += view.self.devCards.filter((c) => c.type === 'victory_point').length;
  return vp;
}

function deficitFor(res: ResourceBundle, cost: ResourceBundle): number {
  let d = 0;
  for (const r of RESOURCE_TYPES) {
    if (res[r] < cost[r]) d += cost[r] - res[r];
  }
  return d;
}

export function chooseSeafarersBotAction(
  view: PublicGameView,
  difficulty: Difficulty,
  rng: SeededRng,
): GameAction | null {
  if (!isSeafarersBoardMode(view.boardMode)) return null;
  const state = toStateShim(view);
  const pid = view.viewerId;
  const sid = getScenarioId(state);
  const vpTarget = view.vpToWin ?? VP_TO_WIN;

  // 1. Setup settlement (respects scenario restrictions & `!` forbidden vertices)
  if (view.phase === 'SETUP_SETTLEMENT') {
    const legal: number[] = [];
    for (const v of state.board.vertices) {
      if (isValidSettlementVertex(state, pid, v.id, true)) {
        legal.push(v.id);
      }
    }
    let bestVid = legal[0];
    let bestScore = -Infinity;
    for (const vid of legal) {
      const s =
        scoreSetupVertex(state, pid, vid) + (difficulty === 'easy' ? rng.next() * 4 : rng.next() * 0.25);
      if (s > bestScore) {
        bestScore = s;
        bestVid = vid;
      }
    }
    return { type: 'PLACE_SETUP_SETTLEMENT', vertexId: bestVid };
  }

  // 2. Setup road/ship (uses BFS graph distance & evaluates road expansion spots!)
  if (view.phase === 'SETUP_ROAD') {
    let setupVid: number | null = null;
    for (let i = view.recentPublicEvents.length - 1; i >= 0; i--) {
      const ev = view.recentPublicEvents[i];
      if (
        ev.type === 'BUILDING_PLACED' &&
        ev.playerId === pid &&
        ev.kind === 'settlement' &&
        ev.isSetup &&
        ev.vertexId !== undefined
      ) {
        setupVid = ev.vertexId;
        break;
      }
    }
    if (setupVid === null) {
      for (const v of state.board.vertices) {
        if (
          v.building?.playerId === pid &&
          v.edgeIds.every((eid) => {
            const e = state.board.edges[eid];
            return e.roadPlayerId !== pid && e.shipPlayerId !== pid;
          })
        ) {
          setupVid = v.id;
          break;
        }
      }
    }
    if (setupVid === null) return null;
    const v = state.board.vertices[setupVid];
    const shipCandidates: number[] = [];
    const roadCandidates: number[] = [];
    for (const eid of v.edgeIds) {
      if (isValidShipEdge(state, pid, eid, setupVid)) shipCandidates.push(eid);
      if (isValidRoadEdge(state, pid, eid, setupVid)) roadCandidates.push(eid);
    }
    const goals = getGoalTargets(state, pid);
    if (
      shipCandidates.length > 0 &&
      (roadCandidates.length === 0 ||
        sid === 'heading_for_new_shores' ||
        sid === 'through_the_desert' ||
        sid === 'forgotten_tribe' ||
        sid === 'cloth_for_catan' ||
        rng.next() < 0.65)
    ) {
      const shipBfs = computeVertexGoalDistances(state, pid, goals, 'ship');
      let bestEid = shipCandidates[0];
      let bestScore = -Infinity;
      for (const eid of shipCandidates) {
        const d = getEdgeGoalDistance(state, eid, goals, shipBfs);
        const score = -d + rng.next() * 0.2;
        if (score > bestScore) {
          bestScore = score;
          bestEid = eid;
        }
      }
      return { type: 'PLACE_SETUP_SHIP', edgeId: bestEid };
    }

    // Score road candidates toward high-value expansion spots & BFS goals (no more roadCandidates[0]!)
    const resolvedSetupVid: number = setupVid;
    const roadBfs = computeVertexGoalDistances(state, pid, goals, 'road');
    let bestRoadEid = roadCandidates[0];
    let bestRoadScore = -Infinity;
    for (const eid of roadCandidates) {
      const e = state.board.edges[eid];
      const otherVid: number =
        e.vertexIds[0] === resolvedSetupVid ? e.vertexIds[1] : e.vertexIds[0];
      const otherV = state.board.vertices[otherVid];
      let score = -getEdgeGoalDistance(state, eid, goals, roadBfs) * 0.9;
      for (const nextVid of otherV.adjacentVertexIds) {
        if (nextVid === resolvedSetupVid) continue;
        if (isValidSettlementVertex(state, pid, nextVid, true)) {
          score = Math.max(score, scoreSetupVertex(state, pid, nextVid) * 0.7);
        }
      }
      score += rng.next() * (difficulty === 'easy' ? 2.5 : 0.15);
      if (score > bestRoadScore) {
        bestRoadScore = score;
        bestRoadEid = eid;
      }
    }
    return { type: 'PLACE_SETUP_ROAD', edgeId: bestRoadEid };
  }

  // 3. Parallel Gold pick
  if (view.phase === 'GOLD_PICK') {
    return chooseGoldPick(view, rng);
  }

  // 4. S5 Place Tribe Harbor
  if (view.phase === 'PLACE_HARBOR') {
    const harborType = view.self.pendingHarbors?.[0];
    if (!harborType) return null;
    const vid = chooseBestHarborVertex(state, pid);
    return { type: 'PLACE_TRIBE_HARBOR', vertexId: vid, harborType };
  }

  // 5. Move Robber or Pirate (prioritizes Gold Rivers & leaders!)
  if (view.phase === 'MOVE_ROBBER') {
    const robberHexes = getLegalRobberHexes(state);
    const pirateTargets = getLegalPirateTargets(state, pid);

    let bestAction: GameAction | null = null;
    let bestScore = -Infinity;

    for (const hid of robberHexes) {
      const hex = state.board.hexes[hid];
      const goldMult = hex.terrain === 'gold' ? 1.55 : 1.0;
      let oppScore = 0;
      let selfPenalty = 0;
      let leaderBonus = 0;
      const seenOpps = new Set<number>();

      for (const vid of hex.vertexIds) {
        const b = state.board.vertices[vid].building;
        if (!b) continue;
        if (b.playerId === pid) {
          selfPenalty += (b.kind === 'city' ? 2 : 1) * hex.pips * goldMult;
        } else {
          const opp = view.opponents.find((o) => o.id === b.playerId);
          const vpScale = difficulty === 'easy' || !opp ? 1.0 : 1.0 + opp.visibleVP * 0.35;
          oppScore += (b.kind === 'city' ? 2 : 1) * hex.pips * goldMult * vpScale;
          if (opp && !seenOpps.has(opp.id)) {
            seenOpps.add(opp.id);
            if (opp.cardCount > 0) oppScore += difficulty === 'easy' ? 3 : 8;
            if (difficulty !== 'easy' && opp.visibleVP >= vpTarget - 3) {
              leaderBonus += (opp.visibleVP - (vpTarget - 5)) * 4.0;
            }
          }
        }
      }
      const s =
        oppScore +
        leaderBonus -
        selfPenalty * 1.4 +
        rng.next() * (difficulty === 'easy' ? 5 : 0.4);
      if (s > bestScore) {
        bestScore = s;
        bestAction = { type: 'MOVE_ROBBER', hexId: hid };
      }
    }

    for (const pt of pirateTargets) {
      let s = 0;
      if (pt !== null) {
        const hex = state.board.hexes[pt];
        let oppShips = 0;
        let selfShips = 0;
        for (const eid of hex.edgeIds) {
          const e = state.board.edges[eid];
          if (e.shipPlayerId === pid) selfShips += 1;
          else if (e.shipPlayerId != null) {
            const opp = view.opponents.find((o) => o.id === e.shipPlayerId);
            const vpScale = difficulty === 'easy' || !opp ? 1.0 : 1.0 + opp.visibleVP * 0.2;
            oppShips +=
              (1 +
                (opp && opp.cardCount > 0 ? 2 : 0) +
                (sid === 'cloth_for_catan' && opp && (opp.clothCount ?? 0) > 0 ? 3 : 0)) *
              vpScale;
          }
        }
        s = oppShips * 2.5 - selfShips * 3.0 + rng.next() * 0.4;
      } else {
        s = 0.5;
      }
      if (s > bestScore) {
        bestScore = s;
        bestAction = { type: 'MOVE_PIRATE', hexId: pt };
      }
    }

    return bestAction;
  }

  // 6. Steal (supports seven_any, pirate, cloth choice in S6!)
  if (view.phase === 'STEAL') {
    const mode = view.activeStealTarget ?? 'robber';
    let victimIds: number[] = [];
    if (mode === 'seven_any') {
      victimIds = view.opponents.filter((o) => o.cardCount > 0).map((o) => o.id);
    } else if (mode === 'pirate' && view.pirateHexId !== null && view.pirateHexId !== undefined) {
      const hex = state.board.hexes[view.pirateHexId];
      const set = new Set<number>();
      for (const eid of hex.edgeIds) {
        const sp = state.board.edges[eid].shipPlayerId;
        if (sp == null || sp === pid) continue;
        const opp = view.opponents.find((o) => o.id === sp);
        if (opp && (opp.cardCount > 0 || (sid === 'cloth_for_catan' && (opp.clothCount ?? 0) > 0))) {
          set.add(sp);
        }
      }
      victimIds = Array.from(set);
    } else {
      const hex = state.board.hexes[view.robberHexId];
      const set = new Set<number>();
      if (hex) {
        for (const vid of hex.vertexIds) {
          const b = state.board.vertices[vid].building;
          if (b && b.playerId !== pid) {
            const opp = view.opponents.find((o) => o.id === b.playerId);
            if (opp && opp.cardCount > 0) set.add(b.playerId);
          }
        }
      }
      victimIds = Array.from(set);
    }
    if (victimIds.length === 0) return null;
    victimIds.sort((a, b) => {
      const oa = view.opponents.find((o) => o.id === a)!;
      const ob = view.opponents.find((o) => o.id === b)!;
      return ob.visibleVP - oa.visibleVP || ob.cardCount - oa.cardCount;
    });
    const victimId = victimIds[0];
    const opp = view.opponents.find((o) => o.id === victimId)!;
    if (mode === 'pirate' && sid === 'cloth_for_catan' && (opp.clothCount ?? 0) > 0) {
      return { type: 'STEAL_CARD', victimId, stealKind: 'cloth' };
    }
    return { type: 'STEAL_CARD', victimId, stealKind: 'resource' };
  }

  // 7. PRE_ROLL in S7: play Knight or VP card as warship before rolling!
  if (view.phase === 'PRE_ROLL') {
    if (sid === 'pirate_islands' && !view.devCardPlayedThisTurn) {
      const hasKnight = view.self.devCards.some(
        (c) => c.type === 'knight' && c.boughtTurn < view.turnNumber,
      );
      if (hasKnight) return { type: 'PLAY_DEV_CARD', card: 'knight' };
      if (
        state.players.length >= 4 &&
        view.self.devCards.some((c) => c.type === 'victory_point' && c.boughtTurn < view.turnNumber)
      ) {
        return { type: 'PLAY_DEV_CARD', card: 'victory_point' };
      }
    }
    return null; // delegate to standard PRE_ROLL
  }

  // 8. ROAD_BUILDING: choose road or ship via BFS toward scenario objectives & gold rivers
  if (view.phase === 'ROAD_BUILDING') {
    const goals = getGoalTargets(state, pid);
    const shipBfs = computeVertexGoalDistances(state, pid, goals, 'ship');
    const roadBfs = computeVertexGoalDistances(state, pid, goals, 'road');
    let bestAction: GameAction | null = null;
    let bestScore = -Infinity;

    if ((view.self.remainingPieces.ship ?? 0) > 0) {
      for (const e of state.board.edges) {
        if (isValidShipEdge(state, pid, e.id, null)) {
          const d = getEdgeGoalDistance(state, e.id, goals, shipBfs);
          const s = -d + 1.5 + rng.next() * 0.2;
          if (s > bestScore) {
            bestScore = s;
            bestAction = { type: 'BUILD_SHIP', edgeId: e.id };
          }
        }
      }
    }
    if (view.self.remainingPieces.road > 0) {
      for (const e of state.board.edges) {
        if (isValidRoadEdge(state, pid, e.id, null)) {
          const d = getEdgeGoalDistance(state, e.id, goals, roadBfs);
          const s = -d + 0.8 + rng.next() * 0.2;
          if (s > bestScore) {
            bestScore = s;
            bestAction = { type: 'BUILD_ROAD', edgeId: e.id };
          }
        }
      }
    }
    return bestAction;
  }

  // 9. MAIN phase Seafarers priorities
  if (view.phase === 'MAIN') {
    const res = view.self.resources;
    const goals = getGoalTargets(state, pid);
    const totalCards = getTotalResourceCount(res);

    // S7: Convert knight/VP to warship first!
    if (sid === 'pirate_islands' && !view.devCardPlayedThisTurn) {
      const hasKnight = view.self.devCards.some(
        (c) => c.type === 'knight' && c.boughtTurn < view.turnNumber,
      );
      if (hasKnight) return { type: 'PLAY_DEV_CARD', card: 'knight' };
      if (
        state.players.length >= 4 &&
        view.self.devCards.some((c) => c.type === 'victory_point' && c.boughtTurn < view.turnNumber)
      ) {
        return { type: 'PLAY_DEV_CARD', card: 'victory_point' };
      }
    }

    // S7: Attack fortress when reached and warship strength is reasonable
    const fortVid = sid === 'pirate_islands' ? getPlayerFortressVertex(state.board, pid) : null;
    const connectedToFort =
      fortVid !== null && isPlayerShipLineConnectedToVertex(state.board, pid, fortVid);
    if (sid === 'pirate_islands' && !view.fortressAttackedThisTurn && !view.self.fortressCaptured) {
      if (connectedToFort) {
        const warships = state.board.edges.filter((e) => e.shipPlayerId === pid && e.isWarship).length;
        const strengthRemaining = state.board.vertices[fortVid!].pirateFortress?.strengthRemaining ?? 3;
        const threshold =
          strengthRemaining <= 1
            ? 3
            : difficulty === 'easy'
              ? 3
              : difficulty === 'medium'
                ? 4
                : 5;
        if (warships >= threshold || (view.turnNumber > 36 && warships >= 3)) {
          return { type: 'ATTACK_PIRATE_FORTRESS' };
        }
      }
    }

    // S8: Claim / Build Wonders of Catan
    let savingForWonder = false;
    if (sid === 'wonders_of_catan' && state.board.wonders) {
      const totalVp = getTrueSelfVP(view, state, pid);
      const owned = state.board.wonders.find((w) => w.claimedBy === pid);
      if (!owned) {
        for (const w of state.board.wonders) {
          if (canPlayerClaimWonder(state, pid, w.id, totalVp)) {
            return { type: 'CLAIM_WONDER', wonderId: w.id };
          }
        }
      } else if (owned.stage < 4) {
        const wCost = WONDER_STAGE_COSTS[owned.id];
        if (canAfford(res, wCost)) {
          return { type: 'BUILD_WONDER_STAGE', wonderId: owned.id };
        }
        if (deficitFor(res, wCost) <= 1) {
          savingForWonder = true;
        }
      }
    }

    // Build City BEFORE spamming extra ships (unless nearly affording an owned Wonder stage)
    if (
      view.self.remainingPieces.city > 0 &&
      canAfford(res, BUILDING_COSTS.city) &&
      !savingForWonder
    ) {
      const bestCity = chooseBestSeafarersCityVertex(state, pid, view.robberHexId);
      if (bestCity !== null) {
        return { type: 'BUILD_CITY', vertexId: bestCity };
      }
    }

    // Build Settlement when legal (valuing Gold Rivers, foreign islands, and Wonder sites)
    if (
      view.self.remainingPieces.settlement > 0 &&
      canAfford(res, BUILDING_COSTS.settlement) &&
      !savingForWonder
    ) {
      const claimed = new Set(view.self.claimedForeignIslandIds ?? []);
      const home = new Set(view.self.homeIslandIds ?? []);
      let bestSettle: number | null = null;
      let bestS = -Infinity;
      for (const v of state.board.vertices) {
        if (!isValidSettlementVertex(state, pid, v.id, false)) continue;
        let s = scoreSetupVertex(state, pid, v.id);
        if (sid === 'wonders_of_catan' && v.wonderSite) s += 12;
        const touchesUnownedGold = v.hexIds.some((hid) => {
          const h = state.board.hexes[hid];
          return (
            h.terrain === 'gold' &&
            !h.noProduction &&
            !h.vertexIds.some((vid) => state.board.vertices[vid].building?.playerId === pid)
          );
        });
        if (touchesUnownedGold) s += 3.5;
        if (
          sid === 'heading_for_new_shores' ||
          sid === 'four_islands' ||
          sid === 'through_the_desert' ||
          sid === 'new_world'
        ) {
          const grantsForeignVp = v.hexIds.some((hid) => {
            const h = state.board.hexes[hid];
            if (h.terrain === 'sea' || h.terrain === 'fog' || h.islandId == null) return false;
            const isForeign =
              sid === 'heading_for_new_shores' || sid === 'through_the_desert'
                ? Boolean(h.isForeignZone)
                : !home.has(h.islandId);
            return isForeign && !claimed.has(h.islandId);
          });
          if (grantsForeignVp) s += 4.0;
        }
        s += rng.next() * (difficulty === 'easy' ? 2.5 : 0.1);
        if (s > bestS) {
          bestS = s;
          bestSettle = v.id;
        }
      }
      if (bestSettle !== null) {
        return { type: 'BUILD_SETTLEMENT', vertexId: bestSettle };
      }
    }

    // S7: Prioritize dev cards (knights -> warships!) before spamming redundant ships
    const ownShipsCount = state.board.edges.filter((e) => e.shipPlayerId === pid).length;
    const ownWarshipsCount = state.board.edges.filter(
      (e) => e.shipPlayerId === pid && e.isWarship,
    ).length;
    if (
      sid === 'pirate_islands' &&
      !view.self.fortressCaptured &&
      (connectedToFort || ownShipsCount >= 4) &&
      ownWarshipsCount < 5 &&
      view.devDeckCount > 0 &&
      canAfford(res, BUILDING_COSTS.dev_card)
    ) {
      return { type: 'BUY_DEV_CARD' };
    }

    // Build ship toward active goals using BFS (no redundant ship-spam in S7 or dead ends!)
    const skipShipInS7 =
      sid === 'pirate_islands' && connectedToFort && ownShipsCount >= 5;
    if (
      !skipShipInS7 &&
      !savingForWonder &&
      (view.self.remainingPieces.ship ?? 0) > 0 &&
      canAfford(res, BUILDING_COSTS.ship) &&
      goals.length > 0
    ) {
      const shipBfs = computeVertexGoalDistances(state, pid, goals, 'ship');
      // Compute current closest BFS distance among vertices already connected to our ships/buildings
      let curBestDist = Infinity;
      for (const v of state.board.vertices) {
        const connected =
          v.building?.playerId === pid ||
          v.edgeIds.some((eid) => state.board.edges[eid].shipPlayerId === pid);
        if (connected && shipBfs[v.id] < curBestDist) {
          curBestDist = shipBfs[v.id];
        }
      }

      let bestShipEid: number | null = null;
      let bestDist = Infinity;
      for (const e of state.board.edges) {
        if (!isValidShipEdge(state, pid, e.id, null)) continue;
        if (getEdgeKind(e, state.board) === 'land' || isEdgeBlockedByPirate(state, e.id)) continue;
        const d =
          getEdgeGoalDistance(state, e.id, goals, shipBfs) +
          (difficulty === 'easy' ? rng.next() * 1.2 : rng.next() * 0.05);
        if (d < bestDist) {
          bestDist = d;
          bestShipEid = e.id;
        }
      }

      if (bestShipEid !== null) {
        const e = state.board.edges[bestShipEid];
        const rawDist = Math.min(shipBfs[e.vertexIds[0]], shipBfs[e.vertexIds[1]]);
        const opensSettlementSpot = e.vertexIds.some(
          (vid) => isOpenBuildSpotIgnoringConnection(state, vid),
        );
        const improvesTowardGoal = rawDist < curBestDist - 0.1 || opensSettlementSpot;
        if (improvesTowardGoal || totalCards >= 8) {
          return { type: 'BUILD_SHIP', edgeId: bestShipEid };
        }
      }
    }

    // Move an open-line ship closer to an unreached goal via BFS
    const allowShipMove = difficulty !== 'easy' || rng.next() >= 0.5;
    if (allowShipMove && !view.shipMovedThisTurn && sid !== 'pirate_islands' && goals.length > 0) {
      const shipBfs = computeVertexGoalDistances(state, pid, goals, 'ship');
      let bestMove: { fromEdgeId: number; toEdgeId: number; improvement: number } | null = null;
      for (const e of state.board.edges) {
        if (!isShipMovable(state, pid, e.id)) continue;
        const curDist = getEdgeGoalDistance(state, e.id, goals, shipBfs);
        const targets = getValidShipMoveTargets(state, pid, e.id);
        for (const tid of targets) {
          const newDist = getEdgeGoalDistance(state, tid, goals, shipBfs);
          const improvement = curDist - newDist;
          if (improvement > 0.15 && (!bestMove || improvement > bestMove.improvement)) {
            bestMove = { fromEdgeId: e.id, toEdgeId: tid, improvement };
          }
        }
      }
      if (bestMove) {
        return {
          type: 'MOVE_SHIP',
          fromEdgeId: bestMove.fromEdgeId,
          toEdgeId: bestMove.toEdgeId,
        };
      }
    }
  }

  return null;
}
