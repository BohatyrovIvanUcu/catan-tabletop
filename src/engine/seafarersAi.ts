import type { SeededRng } from './rng.ts';
import { getEdgeKind, getScenarioId, isEdgeBlockedByPirate, isShipMovable, isValidShipEdge, getValidShipMoveTargets, getLegalRobberHexes, getLegalPirateTargets, getEligibleTribeHarborVertices, getPlayerFortressVertex, isPlayerShipLineConnectedToVertex, canPlayerClaimWonder } from './seafarersRules.ts';
import {
  BUILDING_COSTS,
  RESOURCE_TYPES,
  WONDER_STAGE_COSTS,
  type Difficulty,
  type GameAction,
  type GameState,
  type PublicGameView,
  type ResourceBundle,
  type ResourceType,
} from './types.ts';
import { canAfford, getTotalResourceCount, isValidRoadEdge, isValidSettlementVertex } from './rules.ts';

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
  };
}

function getGoalPositions(state: GameState, playerId: number): Array<{ x: number; z: number; weight: number }> {
  const sid = getScenarioId(state);
  const goals: Array<{ x: number; z: number; weight: number }> = [];
  const { vertices, hexes } = state.board;

  if (sid === 'fog_islands') {
    for (const h of hexes) {
      if (h.terrain === 'fog') goals.push({ x: h.x, z: h.z, weight: 2.0 });
    }
  } else if (sid === 'forgotten_tribe') {
    for (const v of vertices) {
      if (v.tribeGift && v.tribeGift.claimedBy === null) {
        goals.push({ x: v.x, z: v.z, weight: v.tribeGift.kind === 'vp' ? 3.5 : 2.8 });
      }
    }
  } else if (sid === 'cloth_for_catan') {
    for (const v of vertices) {
      if (
        v.nativeVillage &&
        v.nativeVillage.clothRemaining > 0 &&
        !v.nativeVillage.connectedPlayerIds.includes(playerId)
      ) {
        goals.push({ x: v.x, z: v.z, weight: 4.5 });
      }
    }
  } else if (sid === 'pirate_islands') {
    const fortVid = getPlayerFortressVertex(state.board, playerId);
    if (fortVid !== null && !state.players[playerId].fortressCaptured) {
      const fv = vertices[fortVid];
      goals.push({ x: fv.x, z: fv.z, weight: 10.0 });
    }
  } else if (sid === 'wonders_of_catan') {
    for (const v of vertices) {
      if (v.wonderSite && v.building === null) {
        goals.push({ x: v.x, z: v.z, weight: 4.5 });
      }
    }
    for (const h of hexes) {
      if (h.isForeignZone) goals.push({ x: h.x, z: h.z, weight: 2.4 });
    }
  } else {
    // S1, S2, S4, New World: aim for foreign islands & gold rivers
    const claimed = new Set(state.players[playerId].claimedForeignIslandIds ?? []);
    const home = new Set(state.players[playerId].homeIslandIds ?? []);
    for (const h of hexes) {
      if (h.terrain === 'sea' || h.terrain === 'fog' || h.islandId == null) continue;
      const isForeign =
        sid === 'heading_for_new_shores' || sid === 'through_the_desert'
          ? Boolean(h.isForeignZone)
          : !home.has(h.islandId);
      if (isForeign && !claimed.has(h.islandId)) {
        goals.push({ x: h.x, z: h.z, weight: h.terrain === 'gold' ? 4.2 : 3.0 });
      }
    }
  }

  return goals;
}

function minGoalDist(
  goals: ReadonlyArray<{ x: number; z: number; weight: number }>,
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
      score += pips * 1.45;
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
  const touchesSea = v.hexIds.length < 3 || v.hexIds.some((hid) => state.board.hexes[hid].terrain === 'sea');
  if (touchesSea) score += 1.1;

  // Mild pull toward scenario objectives
  const goals = getGoalPositions(state, playerId);
  if (goals.length > 0) {
    score -= minGoalDist(goals, v.x, v.z) * 0.25;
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
        // Prefer wood/wool/grain/ore/brick balance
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
    const prod = v.hexIds.reduce((s, hid) => s + state.board.hexes[hid].pips, 0);
    if (prod > bestScore) {
      bestScore = prod;
      bestVid = vid;
    }
  }
  return bestVid;
}

export function chooseSeafarersBotAction(
  view: PublicGameView,
  difficulty: Difficulty,
  rng: SeededRng,
): GameAction | null {
  if (view.boardMode !== 'seafarers') return null;
  const state = toStateShim(view);
  const pid = view.viewerId;
  const sid = getScenarioId(state);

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
      const s = scoreSetupVertex(state, pid, vid) + (difficulty === 'easy' ? rng.next() * 4 : rng.next() * 0.25);
      if (s > bestScore) {
        bestScore = s;
        bestVid = vid;
      }
    }
    return { type: 'PLACE_SETUP_SETTLEMENT', vertexId: bestVid };
  }

  // 2. Setup road/ship (handles mandatory coastal ships in S2/S3 & strategic ships elsewhere)
  if (view.phase === 'SETUP_ROAD') {
    // Locate the just-placed setup settlement (one without any adjacent own road or ship)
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
    const goals = getGoalPositions(state, pid);
    if (shipCandidates.length > 0 && (roadCandidates.length === 0 || sid === 'heading_for_new_shores' || sid === 'through_the_desert' || sid === 'forgotten_tribe' || sid === 'cloth_for_catan' || rng.next() < 0.65)) {
      let bestEid = shipCandidates[0];
      let bestScore = -Infinity;
      for (const eid of shipCandidates) {
        const e = state.board.edges[eid];
        const score = -minGoalDist(goals, e.x, e.z) + rng.next() * 0.2;
        if (score > bestScore) {
          bestScore = score;
          bestEid = eid;
        }
      }
      return { type: 'PLACE_SETUP_SHIP', edgeId: bestEid };
    }
    return { type: 'PLACE_SETUP_ROAD', edgeId: roadCandidates[0] };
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

  // 5. Move Robber or Pirate (respects S5/S6/S7/S8 constraints!)
  if (view.phase === 'MOVE_ROBBER') {
    const robberHexes = getLegalRobberHexes(state);
    const pirateTargets = getLegalPirateTargets(state, pid);

    let bestAction: GameAction | null = null;
    let bestScore = -Infinity;

    for (const hid of robberHexes) {
      const hex = state.board.hexes[hid];
      let oppScore = 0;
      let selfPenalty = 0;
      for (const vid of hex.vertexIds) {
        const b = state.board.vertices[vid].building;
        if (!b) continue;
        if (b.playerId === pid) selfPenalty += (b.kind === 'city' ? 2 : 1) * hex.pips;
        else {
          const opp = view.opponents.find((o) => o.id === b.playerId);
          oppScore += (b.kind === 'city' ? 2 : 1) * hex.pips + (opp && opp.cardCount > 0 ? 3 : 0);
        }
      }
      const s = oppScore - selfPenalty * 1.4 + rng.next() * (difficulty === 'easy' ? 5 : 0.4);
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
            oppShips += 1 + (opp && opp.cardCount > 0 ? 2 : 0) + (sid === 'cloth_for_catan' && opp && (opp.clothCount ?? 0) > 0 ? 3 : 0);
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
      const hasKnight = view.self.devCards.some((c) => c.type === 'knight' && c.boughtTurn < view.turnNumber);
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

  // 8. ROAD_BUILDING: choose road or ship toward scenario objectives
  if (view.phase === 'ROAD_BUILDING') {
    const goals = getGoalPositions(state, pid);
    let bestAction: GameAction | null = null;
    let bestScore = -Infinity;

    if ((view.self.remainingPieces.ship ?? 0) > 0) {
      for (const e of state.board.edges) {
        if (isValidShipEdge(state, pid, e.id, null)) {
          const s = -minGoalDist(goals, e.x, e.z) + 1.5 + rng.next() * 0.2;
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
          const s = -minGoalDist(goals, e.x, e.z) + 0.8 + rng.next() * 0.2;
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
    const goals = getGoalPositions(state, pid);

    // S7: Convert knight/VP to warship first!
    if (sid === 'pirate_islands' && !view.devCardPlayedThisTurn) {
      const hasKnight = view.self.devCards.some((c) => c.type === 'knight' && c.boughtTurn < view.turnNumber);
      if (hasKnight) return { type: 'PLAY_DEV_CARD', card: 'knight' };
      if (
        state.players.length >= 4 &&
        view.self.devCards.some((c) => c.type === 'victory_point' && c.boughtTurn < view.turnNumber)
      ) {
        return { type: 'PLAY_DEV_CARD', card: 'victory_point' };
      }
    }

    // S7: Attack fortress when reached and warship count is adequate
    if (sid === 'pirate_islands' && !view.fortressAttackedThisTurn && !view.self.fortressCaptured) {
      const fortVid = getPlayerFortressVertex(state.board, pid);
      if (fortVid !== null && isPlayerShipLineConnectedToVertex(state.board, pid, fortVid)) {
        const warships = state.board.edges.filter((e) => e.shipPlayerId === pid && e.isWarship).length;
        const threshold = difficulty === 'easy' ? 2 : difficulty === 'medium' ? 3 : 4;
        if (warships >= threshold || view.turnNumber > 28) {
          return { type: 'ATTACK_PIRATE_FORTRESS' };
        }
      }
    }

    // S8: Claim / Build Wonders of Catan
    if (sid === 'wonders_of_catan' && state.board.wonders) {
      const totalVp =
        state.board.vertices.reduce(
          (s, v) => s + (v.building?.playerId === pid ? (v.building.kind === 'city' ? 2 : 1) : 0),
          0,
        ) +
        (view.self.bonusVp ?? 0) +
        (view.longestRoadHolder === pid ? 2 : 0) +
        (view.largestArmyHolder === pid ? 2 : 0) +
        view.self.devCards.filter((c) => c.type === 'victory_point').length;

      const owned = state.board.wonders.find((w) => w.claimedBy === pid);
      if (!owned) {
        for (const w of state.board.wonders) {
          if (canPlayerClaimWonder(state, pid, w.id, totalVp)) {
            return { type: 'CLAIM_WONDER', wonderId: w.id };
          }
        }
      } else if (owned.stage < 4 && canAfford(res, WONDER_STAGE_COSTS[owned.id])) {
        return { type: 'BUILD_WONDER_STAGE', wonderId: owned.id };
      }
    }

    // Build settlement if legal (always great in Seafarers for foreign VP bonus & cities!)
    if (view.self.remainingPieces.settlement > 0 && canAfford(res, BUILDING_COSTS.settlement)) {
      let bestSettle: number | null = null;
      let bestS = -Infinity;
      for (const v of state.board.vertices) {
        if (!isValidSettlementVertex(state, pid, v.id, false)) continue;
        let s = scoreSetupVertex(state, pid, v.id);
        if (sid === 'wonders_of_catan' && v.wonderSite) s += 12;
        if (s > bestS) {
          bestS = s;
          bestSettle = v.id;
        }
      }
      if (bestSettle !== null) {
        return { type: 'BUILD_SETTLEMENT', vertexId: bestSettle };
      }
    }

    // Build ship toward scenario objectives (foreign islands / fog / gifts / villages / fortress)
    if ((view.self.remainingPieces.ship ?? 0) > 0 && canAfford(res, BUILDING_COSTS.ship)) {
      let bestShipEid: number | null = null;
      let bestDist = Infinity;
      for (const e of state.board.edges) {
        if (!isValidShipEdge(state, pid, e.id, null)) continue;
        if (getEdgeKind(e, state.board) === 'land' || isEdgeBlockedByPirate(state, e.id)) continue;
        const d = minGoalDist(goals, e.x, e.z);
        if (d < bestDist) {
          bestDist = d;
          bestShipEid = e.id;
        }
      }
      if (bestShipEid !== null) {
        const shouldBuildShip =
          sid === 'pirate_islands' ||
          sid === 'cloth_for_catan' ||
          sid === 'forgotten_tribe' ||
          sid === 'fog_islands' ||
          getTotalResourceCount(res) >= 6 ||
          rng.next() < 0.7;
        if (shouldBuildShip) {
          return { type: 'BUILD_SHIP', edgeId: bestShipEid };
        }
      }
    }

    // Move an open-line ship closer to an unreached goal
    if (!view.shipMovedThisTurn && sid !== 'pirate_islands' && goals.length > 0) {
      let bestMove: { fromEdgeId: number; toEdgeId: number; improvement: number } | null = null;
      for (const e of state.board.edges) {
        if (!isShipMovable(state, pid, e.id)) continue;
        const curDist = minGoalDist(goals, e.x, e.z);
        const targets = getValidShipMoveTargets(state, pid, e.id);
        for (const tid of targets) {
          const te = state.board.edges[tid];
          const newDist = minGoalDist(goals, te.x, te.z);
          const improvement = curDist - newDist;
          if (improvement > 0.35 && (!bestMove || improvement > bestMove.improvement)) {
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
