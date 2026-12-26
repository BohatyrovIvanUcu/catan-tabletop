import { computeEdgeKind } from './geometry.ts';
import { createRng } from './rng.ts';
import { SEAFARERS_SCENARIO_META } from './seafarersScenarios.ts';
import {
  RESOURCE_TYPES,
  isSeafarersBoardMode,
  type BoardState,
  type EdgeNode,
  type GameEvent,
  type GameState,
  type HarborType,
  type PlayerState,
  type ResourceBundle,
  type ResourceType,
  type SeafarersScenarioId,
  type WonderId,
} from './types.ts';

export function isSeafarersMode(state: Pick<GameState, 'config'>): boolean {
  return isSeafarersBoardMode(state.config.boardMode);
}

export function getScenarioId(state: Pick<GameState, 'config' | 'board'>): SeafarersScenarioId | null {
  if (!isSeafarersMode(state)) return null;
  return state.config.seafarers?.scenarioId ?? state.board.scenarioId ?? null;
}

export function getScenarioMeta(state: Pick<GameState, 'config' | 'board'>) {
  const sid = getScenarioId(state);
  return sid ? SEAFARERS_SCENARIO_META[sid] : null;
}

export function isEdgeBlockedByPirate(state: Pick<GameState, 'board' | 'pirateHexId'>, edgeId: number): boolean {
  if (state.pirateHexId === undefined || state.pirateHexId === null) {
    return false;
  }
  const edge = state.board.edges[edgeId];
  return edge ? edge.hexIds.includes(state.pirateHexId) : false;
}

export function getEdgeKind(edge: EdgeNode, board: BoardState): 'land' | 'coast' | 'sea' {
  return edge.edgeKind ?? computeEdgeKind(edge, board.hexes);
}

export function isVertexCoastal(board: BoardState, vertexId: number): boolean {
  const v = board.vertices[vertexId];
  if (!v) return false;
  const touchesLand = v.hexIds.some((hid) => {
    const t = board.hexes[hid].terrain;
    return t !== 'sea' && t !== 'fog';
  });
  const touchesSea =
    v.hexIds.length < 3 ||
    v.hexIds.some((hid) => board.hexes[hid].terrain === 'sea');
  return touchesLand && touchesSea;
}

export function getPlayerWarshipCount(state: Pick<GameState, 'board'>, playerId: number): number {
  let count = 0;
  for (const e of state.board.edges) {
    if (e.shipPlayerId === playerId && e.isWarship) {
      count += 1;
    }
  }
  return count;
}

export function getPlayerFortressVertex(
  board: BoardState,
  playerId: number,
): number | null {
  for (const v of board.vertices) {
    if (v.pirateFortress && v.pirateFortress.ownerPlayerId === playerId) {
      return v.id;
    }
  }
  return null;
}

export function isPlayerShipLineConnectedToVertex(
  board: BoardState,
  playerId: number,
  targetVertexId: number,
): boolean {
  // BFS along player's ships from any player building on the board
  const visited = new Set<number>();
  const queue: number[] = [];
  for (const v of board.vertices) {
    if (v.building?.playerId === playerId) {
      visited.add(v.id);
      queue.push(v.id);
    }
  }
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur === targetVertexId) return true;
    const v = board.vertices[cur];
    if (v.building && v.building.playerId !== playerId) continue;
    for (const eid of v.edgeIds) {
      const e = board.edges[eid];
      if (e.shipPlayerId !== playerId) continue;
      const next = e.vertexIds[0] === cur ? e.vertexIds[1] : e.vertexIds[0];
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return false;
}

export function isPlayerConnectedToAnyNativeVillage(
  board: BoardState,
  playerId: number,
): boolean {
  return board.vertices.some(
    (v) => v.nativeVillage && v.nativeVillage.connectedPlayerIds.includes(playerId),
  );
}

export function attachTribeHarborToBoard(
  board: BoardState,
  vertexId: number,
  harborType: HarborType,
): void {
  const vertex = board.vertices[vertexId];
  if (!vertex) return;
  vertex.harbor = harborType;

  const incidentCoastal = vertex.edgeIds
    .map((eid) => board.edges[eid])
    .filter((e): e is EdgeNode => Boolean(e && getEdgeKind(e, board) === 'coast'));
  const candidate =
    incidentCoastal.find((e) => e.harborId === null && e.shipPlayerId === null) ??
    incidentCoastal.find((e) => e.harborId === null) ??
    incidentCoastal[0];
  if (!candidate) return;

  const landHex = candidate.hexIds
    .map((hid) => board.hexes[hid])
    .find((h) => h && h.terrain !== 'sea' && h.terrain !== 'fog');
  if (!landHex) return;

  const id = board.harbors.length;
  const angleRad = Math.atan2(candidate.z - landHex.z, candidate.x - landHex.x);
  board.harbors.push({
    id,
    edgeId: candidate.id,
    vertexIds: [vertexId, vertexId],
    hexId: landHex.id,
    x: candidate.x,
    z: candidate.z,
    angleRad,
    type: harborType,
  });
  if (candidate.harborId === null) {
    candidate.harborId = id;
  }
}

export function getEligibleTribeHarborVertices(
  board: BoardState,
  playerId: number,
): number[] {
  const out: number[] = [];
  for (const v of board.vertices) {
    if (
      v.building?.playerId === playerId &&
      v.harbor === null &&
      isVertexCoastal(board, v.id)
    ) {
      out.push(v.id);
    }
  }
  return out;
}

/**
 * Checks whether `edgeId` is a valid edge for `playerId` to build/place a ship.
 */
export function isValidShipEdge(
  state: GameState,
  playerId: number,
  edgeId: number,
  setupVertexId: number | null = null,
): boolean {
  if (!isSeafarersMode(state)) return false;
  const edge = state.board.edges[edgeId];
  if (!edge) return false;
  if (edge.roadPlayerId !== null || edge.shipPlayerId !== null) return false;

  const kind = getEdgeKind(edge, state.board);
  if (kind !== 'coast' && kind !== 'sea') return false;

  if (setupVertexId !== null) {
    return edge.vertexIds[0] === setupVertexId || edge.vertexIds[1] === setupVertexId;
  }

  if (isEdgeBlockedByPirate(state, edgeId)) return false;

  // Scenario 7 (Pirate Islands): special shipping lane constraints
  const sid = getScenarioId(state);
  if (sid === 'pirate_islands') {
    const fortVid = getPlayerFortressVertex(state.board, playerId);
    const player = state.players[playerId];
    if (fortVid !== null && !player.fortressCaptured) {
      // Cannot branch or extend past own fortress or block another player's color claim
      for (const vid of edge.vertexIds) {
        const v = state.board.vertices[vid];
        if (v.colorClaimPlayerId != null && v.colorClaimPlayerId !== playerId) {
          return false;
        }
        if (v.pirateFortress && v.pirateFortress.ownerPlayerId !== playerId) {
          return false;
        }
      }
      // If a vertex already has the player's fortress, cannot extend further out from it
      const touchesOwnFortress = edge.vertexIds.some((vid) => vid === fortVid);
      if (touchesOwnFortress) {
        // Allowed only if completing the connection TO the fortress (not leaving it)
        const alreadyReached = isPlayerShipLineConnectedToVertex(state.board, playerId, fortVid);
        if (alreadyReached) return false;
      }
    }
  }

  for (const vid of edge.vertexIds) {
    const vertex = state.board.vertices[vid];
    if (vertex.building?.playerId === playerId) {
      return true;
    }
    // Ships can continue building past native villages (moving ships off connected lines stays blocked in isShipMovable)
    if (vertex.building === null) {
      const hasOwnShip = vertex.edgeIds.some(
        (oe) => oe !== edgeId && state.board.edges[oe].shipPlayerId === playerId,
      );
      if (hasOwnShip) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Checks whether a single ship at `fromEdgeId` belongs to an open shipping line and can move.
 */
export function isShipMovable(
  state: GameState,
  playerId: number,
  fromEdgeId: number,
): boolean {
  if (!isSeafarersMode(state)) return false;
  if (state.shipMovedThisTurn) return false;

  const sid = getScenarioId(state);
  if (sid === 'pirate_islands') return false; // Warships/lane ships don't relocate in S7

  const edge = state.board.edges[fromEdgeId];
  if (!edge || edge.shipPlayerId !== playerId) return false;
  if (edge.isWarship) return false;
  if (edge.shipBuiltTurn === state.turnNumber) return false;
  if (isEdgeBlockedByPirate(state, fromEdgeId)) return false;

  // An edge is at the open end of a shipping line if at least one of its two vertices has:
  // - NO building (neither own nor opponent),
  // - NO native village (S6 closes lines to villages forever!),
  // - NO other ship belonging to `playerId`.
  const [vA, vB] = edge.vertexIds;
  const isOpenEnd = (vid: number): boolean => {
    const v = state.board.vertices[vid];
    if (v.building !== null) return false;
    if (v.nativeVillage) return false;
    const otherOwnShip = v.edgeIds.some(
      (eid) => eid !== fromEdgeId && state.board.edges[eid].shipPlayerId === playerId,
    );
    return !otherOwnShip;
  };

  const openA = isOpenEnd(vA);
  const openB = isOpenEnd(vB);
  if (!openA && !openB) return false;

  // Check if the OTHER endpoint belongs to a closed line (Wait: if A is the open end, trace
  // from B along player's ships — a line connecting two own settlements is closed, so ANY edge
  // whose removal leaves a closed component is NOT allowed; here an open-end edge can only be
  // part of a closed loop if the branch actually loops back to another building via B, which is
  // impossible for a degree-1 endpoint A!)
  return true;
}

export function getMovableShipEdges(state: GameState, playerId: number): number[] {
  const out: number[] = [];
  if (!isSeafarersMode(state) || state.shipMovedThisTurn) return out;
  for (const e of state.board.edges) {
    if (isShipMovable(state, playerId, e.id)) {
      out.push(e.id);
    }
  }
  return out;
}

export function getValidShipMoveTargets(
  state: GameState,
  playerId: number,
  fromEdgeId: number,
): number[] {
  if (!isShipMovable(state, playerId, fromEdgeId)) return [];
  const orig = state.board.edges[fromEdgeId];
  // Temporarily clear `fromEdgeId` when computing legal destination edges
  const savedShip = orig.shipPlayerId;
  orig.shipPlayerId = null;
  const targets: number[] = [];
  for (const e of state.board.edges) {
    if (e.id === fromEdgeId) continue;
    if (isValidShipEdge(state, playerId, e.id, null)) {
      targets.push(e.id);
    }
  }
  orig.shipPlayerId = savedShip;
  return targets;
}

/**
 * Valid hexes where the Robber may move in the current state.
 */
export function getLegalRobberHexes(state: GameState): number[] {
  if (state.hasRobber === false) return [];
  const sid = getScenarioId(state);
  const out: number[] = [];
  const mainIslandHexId =
    sid === 'forgotten_tribe'
      ? state.board.hexes.find((h) => !h.noProduction && h.terrain !== 'sea')?.islandId ?? null
      : null;

  for (const h of state.board.hexes) {
    if (h.id === state.robberHexId) continue;
    if (h.terrain === 'sea' || h.terrain === 'fog') continue;
    if (sid === 'forgotten_tribe') {
      if (h.islandId !== mainIslandHexId) continue;
      if (state.robberLeftDesert && state.board.desertHexIds?.includes(h.id)) continue;
    }
    if (sid === 'cloth_for_catan' && h.noProduction) continue;
    out.push(h.id);
  }
  return out;
}

/**
 * Valid targets where the Pirate may move (`number` hexId for a sea hex, `null` for the ocean frame).
 */
export function getLegalPirateTargets(state: GameState, playerId: number): Array<number | null> {
  if (!isSeafarersMode(state) || state.hasPirate === false) return [];
  const sid = getScenarioId(state);
  if (sid === 'pirate_islands') return []; // Fleet moves automatically on dice roll!
  if (sid === 'cloth_for_catan' && !isPlayerConnectedToAnyNativeVillage(state.board, playerId)) {
    return [];
  }

  const targets: Array<number | null> = [];
  for (const h of state.board.hexes) {
    if (h.terrain === 'sea' && h.id !== state.pirateHexId) {
      targets.push(h.id);
    }
  }
  if (state.pirateHexId !== null && state.pirateHexId !== undefined) {
    targets.push(null);
  }
  return targets;
}

export function getPirateStealVictims(
  state: GameState,
  thiefId: number,
  pirateHexId: number | null,
): number[] {
  if (pirateHexId === null) return [];
  const hex = state.board.hexes[pirateHexId];
  if (!hex) return [];
  const sid = getScenarioId(state);
  const victims = new Set<number>();
  for (const eid of hex.edgeIds) {
    const e = state.board.edges[eid];
    if (e.shipPlayerId === null || e.shipPlayerId === undefined || e.shipPlayerId === thiefId) {
      continue;
    }
    const p = state.players[e.shipPlayerId];
    const hasCards =
      (p.publicResourceCount ??
        (p.resources.lumber + p.resources.brick + p.resources.wool + p.resources.grain + p.resources.ore)) >
      0;
    const hasCloth = sid === 'cloth_for_catan' && (p.clothCount ?? 0) > 0;
    if (hasCards || hasCloth) {
      victims.add(e.shipPlayerId);
    }
  }
  return Array.from(victims).sort((a, b) => a - b);
}

/**
 * Computes whether a player satisfies the prerequisite to claim a Wonder in Scenario 8.
 */
export function canPlayerClaimWonder(
  state: GameState,
  playerId: number,
  wonderId: WonderId,
  totalVp: number,
): boolean {
  const wonders = state.board.wonders;
  if (!wonders) return false;
  // Player can only own 1 wonder
  if (wonders.some((w) => w.claimedBy === playerId)) return false;
  const wonder = wonders.find((w) => w.id === wonderId);
  if (!wonder || wonder.claimedBy !== null) return false;

  const cities = state.board.vertices.filter(
    (v) => v.building?.playerId === playerId && v.building.kind === 'city',
  );

  switch (wonderId) {
    case 'castle':
      return cities.length >= 1 && totalVp >= 6;
    case 'great_theater':
      return cities.length >= 2;
    case 'great_library':
      return cities.length >= 2;
    case 'monument':
      return (
        cities.some((v) => v.harbor !== null) &&
        (state.longestRoadLengths[playerId] ?? 0) >= 5
      );
    case 'great_wall':
      return state.board.vertices.some(
        (v) => v.wonderSite === 'great_wall' && v.building?.playerId === playerId,
      );
    case 'great_bridge':
      return state.board.vertices.some(
        (v) => v.wonderSite === 'great_bridge' && v.building?.playerId === playerId,
      );
    case 'lighthouse':
      return state.board.vertices.some(
        (v) => v.wonderSite === 'lighthouse' && v.building?.playerId === playerId,
      );
  }
}

export function getCountOfVillagesWithCloth(board: BoardState): number {
  let count = 0;
  for (const v of board.vertices) {
    if (v.nativeVillage && v.nativeVillage.clothRemaining > 0) {
      count += 1;
    }
  }
  return count;
}

/**
 * Reveals any adjacent fog hexes touching the endpoints of `edgeId` (Scenario 3: Oceania).
 * Immediately grants 1 resource of the revealed land tile (or queues a 1-card GOLD_PICK).
 */
export function revealAdjacentFogForEdge(
  next: GameState,
  playerId: number,
  edgeId: number,
  events: GameEvent[],
): boolean {
  const sid = getScenarioId(next);
  if (sid !== 'fog_islands') return false;
  const edge = next.board.edges[edgeId];
  if (!edge) return false;

  let triggeredGoldPick = false;
  const candidateHexIds = new Set<number>();
  for (const vid of edge.vertexIds) {
    for (const hid of next.board.vertices[vid].hexIds) {
      candidateHexIds.add(hid);
    }
  }

  for (const hid of candidateHexIds) {
    const hex = next.board.hexes[hid];
    if (hex.terrain !== 'fog') continue;

    const revealedTerrain = hex.hiddenTerrain ?? 'sea';
    let revealedNum: number | null = null;
    if (revealedTerrain !== 'sea' && revealedTerrain !== 'desert') {
      const deck = next.board.fogNumberDeck ?? [];
      if (deck.length > 0) {
        revealedNum = deck.shift()!;
        next.board.fogNumberDeckCount = deck.length;
      }
    }

    hex.terrain = revealedTerrain;
    hex.hiddenTerrain = undefined;
    hex.number = revealedNum;
    hex.pips = revealedNum === null ? 0 : 6 - Math.abs(7 - revealedNum);

    // Update edge kinds for all 6 edges of the revealed hex
    for (const eid of hex.edgeIds) {
      const e = next.board.edges[eid];
      e.edgeKind = computeEdgeKind(e, next.board.hexes);
    }

    events.push({
      type: 'FOG_REVEALED',
      playerId,
      hexId: hid,
      terrain: revealedTerrain,
      number: revealedNum,
    });

    // Discoverer immediately receives 1 resource card from the newly discovered land tile
    if (revealedTerrain === 'gold') {
      const totalBank =
        next.bank.lumber + next.bank.brick + next.bank.wool + next.bank.grain + next.bank.ore;
      if (totalBank > 0) {
        if (!next.pendingGoldPicks) next.pendingGoldPicks = {};
        next.pendingGoldPicks[playerId] = (next.pendingGoldPicks[playerId] ?? 0) + 1;
        triggeredGoldPick = true;
      }
    } else if (
      revealedTerrain !== 'sea' &&
      revealedTerrain !== 'desert' &&
      revealedTerrain !== 'fog'
    ) {
      if (next.bank[revealedTerrain] >= 1) {
        next.bank[revealedTerrain] -= 1;
        next.players[playerId].resources[revealedTerrain] += 1;
        events.push({
          type: 'RESOURCES_DISTRIBUTED',
          distributions: [
            { playerId, hexId: hid, resource: revealedTerrain, amount: 1 },
          ],
        });
      }
    }
  }

  return triggeredGoldPick;
}

/**
 * Handles claiming Scenario 5 tribe gifts or connecting Scenario 6 native villages
 * when a player builds or moves a ship touching `edgeId`.
 */
export function resolveEdgeArrivals(
  next: GameState,
  playerId: number,
  edgeId: number,
  returnPhase: 'MAIN' | 'ROAD_BUILDING',
  events: GameEvent[],
): { enterPlaceHarbor: boolean } {
  const sid = getScenarioId(next);
  const edge = next.board.edges[edgeId];
  if (!edge) return { enterPlaceHarbor: false };

  let enterPlaceHarbor = false;
  const player = next.players[playerId];

  for (const vid of edge.vertexIds) {
    const v = next.board.vertices[vid];

    // S5: Forgotten Tribe gifts
    if (sid === 'forgotten_tribe' && v.tribeGift && v.tribeGift.claimedBy === null) {
      const gift = v.tribeGift;
      gift.claimedBy = playerId;

      if (gift.kind === 'vp') {
        player.bonusVp = (player.bonusVp ?? 0) + 1;
        events.push({
          type: 'TRIBE_GIFT_CLAIMED',
          playerId,
          vertexId: vid,
          kind: 'vp',
        });
      } else if (gift.kind === 'dev_card') {
        const cardType = gift.devCardType ?? 'knight';
        player.devCards.push({ type: cardType, boughtTurn: next.turnNumber });
        events.push({
          type: 'TRIBE_GIFT_CLAIMED',
          playerId,
          vertexId: vid,
          kind: 'dev_card',
          devCardType: cardType,
        });
      } else if (gift.kind === 'harbor' && gift.harborType) {
        const harborType: HarborType = gift.harborType;
        events.push({
          type: 'TRIBE_GIFT_CLAIMED',
          playerId,
          vertexId: vid,
          kind: 'harbor',
          harborType,
        });
        const eligible = getEligibleTribeHarborVertices(next.board, playerId);
        if (eligible.length >= 1) {
          if (!player.pendingHarbors) player.pendingHarbors = [];
          player.pendingHarbors.push(harborType);
          next.pendingHarborReturnPhase = returnPhase;
          next.pendingHarborPlayerId = playerId;
          enterPlaceHarbor = true;
        } else {
          if (!player.pendingHarbors) player.pendingHarbors = [];
          player.pendingHarbors.push(harborType);
        }
      }
    }

    // S6: Cloth for Catan native villages
    if (
      sid === 'cloth_for_catan' &&
      v.nativeVillage &&
      !v.nativeVillage.connectedPlayerIds.includes(playerId)
    ) {
      v.nativeVillage.connectedPlayerIds.push(playerId);
      if (v.nativeVillage.clothRemaining > 0) {
        v.nativeVillage.clothRemaining -= 1;
        player.clothCount = (player.clothCount ?? 0) + 1;
        events.push({
          type: 'CLOTH_GAINED',
          playerId,
          vertexId: vid,
          amount: 1,
          reason: 'connect',
        });
      }
    }
  }

  return { enterPlaceHarbor };
}

/**
 * Awards foreign island bonus VP tokens (+2 in S1/S2/S4, +1 in S8/New World)
 * when a player builds their FIRST settlement on a foreign island.
 */
export function resolveForeignIslandBonus(
  next: GameState,
  player: PlayerState,
  vertexId: number,
  events: GameEvent[],
): void {
  const meta = getScenarioMeta(next);
  if (!meta || meta.foreignIslandBonusVp <= 0) return;

  const v = next.board.vertices[vertexId];
  const claimed = new Set(player.claimedForeignIslandIds ?? []);
  const home = new Set(player.homeIslandIds ?? []);

  const touchedForeignIslandIds = new Set<number>();
  for (const hid of v.hexIds) {
    const h = next.board.hexes[hid];
    if (h.terrain === 'sea' || h.terrain === 'fog' || h.islandId == null) continue;
    if (meta.id === 'heading_for_new_shores' || meta.id === 'through_the_desert' || meta.id === 'wonders_of_catan') {
      if (h.isForeignZone) touchedForeignIslandIds.add(h.islandId);
    } else {
      // S2 (Four Islands) & New World: any island where player did not place a starting settlement
      if (!home.has(h.islandId)) touchedForeignIslandIds.add(h.islandId);
    }
  }

  for (const islandId of touchedForeignIslandIds) {
    if (claimed.has(islandId)) continue;
    claimed.add(islandId);
    const vp = meta.foreignIslandBonusVp;
    v.bonusVpTokens = (v.bonusVpTokens ?? 0) + vp;
    player.bonusVp = (player.bonusVp ?? 0) + vp;
    events.push({
      type: 'FOREIGN_ISLAND_BONUS',
      playerId: player.id,
      vertexId,
      islandId,
      vp,
    });
  }
  player.claimedForeignIslandIds = Array.from(claimed);
}

/**
 * Finds the closest non-warship on an open shipping line to convert into a Warship in S7.
 */
export function findWarshipCandidateEdge(state: GameState, playerId: number): number | null {
  // BFS from player's buildings along player's ships; pick first non-warship
  const visitedEdges = new Set<number>();
  const queue: number[] = [];
  for (const v of state.board.vertices) {
    if (v.building?.playerId === playerId) {
      queue.push(v.id);
    }
  }
  const visitedVerts = new Set<number>(queue);
  while (queue.length > 0) {
    const vid = queue.shift()!;
    for (const eid of state.board.vertices[vid].edgeIds) {
      const e = state.board.edges[eid];
      if (e.shipPlayerId !== playerId || visitedEdges.has(eid)) continue;
      visitedEdges.add(eid);
      if (!e.isWarship) {
        return eid;
      }
      const nextVid = e.vertexIds[0] === vid ? e.vertexIds[1] : e.vertexIds[0];
      if (!visitedVerts.has(nextVid)) {
        visitedVerts.add(nextVid);
        queue.push(nextVid);
      }
    }
  }
  return null;
}

/**
 * Executes the Scenario 7 Pirate Fleet movement + raids BEFORE production/7 handling.
 */
export function executePirateFleetMoveAndRaids(
  next: GameState,
  d1: number,
  d2: number,
  events: GameEvent[],
): { goldPicksAdded: boolean } {
  const loop = next.board.piratePatrolHexIds;
  if (!loop || loop.length === 0 || next.pirateFleetDestroyed) {
    return { goldPicksAdded: false };
  }

  const steps = Math.min(d1, d2);
  const fromHexId = next.pirateHexId ?? loop[0];
  const curIdx = Math.max(0, loop.indexOf(fromHexId));
  const nextHexId = loop[(curIdx + steps) % loop.length];
  next.pirateHexId = nextHexId;

  events.push({
    type: 'PIRATE_FLEET_MOVED',
    fromHexId,
    toHexId: nextHexId,
    steps,
  });

  // 5–6 player rule (PDF p. 18): no raids occur when the pirate fleet stops on a `!` safe sea hex
  if (next.board.pirateSafeHexIds?.includes(nextHexId)) {
    return { goldPicksAdded: false };
  }

  // Raid every player with a settlement/city bordering the pirate's new hex
  const raidedPlayers = new Set<number>();
  const hex = next.board.hexes[nextHexId];
  for (const vid of hex.vertexIds) {
    const b = next.board.vertices[vid].building;
    if (b) raidedPlayers.add(b.playerId);
  }

  let goldPicksAdded = false;
  const rng = createRng(next.rngState);
  for (const pid of raidedPlayers) {
    const p = next.players[pid];
    const playerStrength = getPlayerWarshipCount(next, pid);
    if (playerStrength > steps) {
      const totalBank =
        next.bank.lumber + next.bank.brick + next.bank.wool + next.bank.grain + next.bank.ore;
      if (totalBank > 0) {
        if (!next.pendingGoldPicks) next.pendingGoldPicks = {};
        next.pendingGoldPicks[pid] = (next.pendingGoldPicks[pid] ?? 0) + 1;
        goldPicksAdded = true;
      }
      events.push({
        type: 'PIRATE_RAID',
        playerId: pid,
        pirateStrength: steps,
        playerStrength,
        outcome: 'win',
      });
    } else if (playerStrength < steps) {
      const cityCount = next.board.vertices.filter(
        (v) => v.building?.playerId === pid && v.building.kind === 'city',
      ).length;
      const toLose = 1 + cityCount;
      let lost = 0;
      const lostResources: Partial<Record<ResourceType, number>> = {};
      for (let i = 0; i < toLose; i++) {
        const totalHand =
          p.resources.lumber + p.resources.brick + p.resources.wool + p.resources.grain + p.resources.ore;
        if (totalHand <= 0) break;
        let pick = rng.nextInt(totalHand);
        for (const r of RESOURCE_TYPES) {
          if (pick < p.resources[r]) {
            p.resources[r] -= 1;
            next.bank[r] += 1;
            lost += 1;
            lostResources[r] = (lostResources[r] ?? 0) + 1;
            break;
          }
          pick -= p.resources[r];
        }
      }
      events.push({
        type: 'PIRATE_RAID',
        playerId: pid,
        pirateStrength: steps,
        playerStrength,
        outcome: 'loss',
        lostCount: lost,
        ...(lost > 0 ? { lostResources } : {}),
      });
    } else {
      events.push({
        type: 'PIRATE_RAID',
        playerId: pid,
        pirateStrength: steps,
        playerStrength,
        outcome: 'tie',
      });
    }
  }
  next.rngState = rng.getState();

  return { goldPicksAdded };
}

/**
 * Finds up to `count` frontier ships (closest to player's fortress) to destroy on a failed fortress attack.
 */
export function removeFrontierShips(
  next: GameState,
  playerId: number,
  fortressVertexId: number,
  count: number,
): number {
  let removed = 0;
  for (let i = 0; i < count; i++) {
    // BFS outward from fortressVertexId to find the nearest player ship
    const queue = [fortressVertexId];
    const visitedV = new Set<number>([fortressVertexId]);
    let targetEdgeId: number | null = null;
    while (queue.length > 0 && targetEdgeId === null) {
      const vid = queue.shift()!;
      for (const eid of next.board.vertices[vid].edgeIds) {
        const e = next.board.edges[eid];
        if (e.shipPlayerId === playerId) {
          targetEdgeId = eid;
          break;
        }
        const nv = e.vertexIds[0] === vid ? e.vertexIds[1] : e.vertexIds[0];
        if (!visitedV.has(nv)) {
          visitedV.add(nv);
          queue.push(nv);
        }
      }
    }
    if (targetEdgeId === null) break;
    const e = next.board.edges[targetEdgeId];
    e.shipPlayerId = null;
    e.shipBuiltTurn = null;
    e.isWarship = false;
    next.players[playerId].remainingPieces.ship = (next.players[playerId].remainingPieces.ship ?? 0) + 1;
    removed += 1;
  }
  return removed;
}

export function capBundleForGoldPick(
  _bundle: ResourceBundle,
  bank: ResourceBundle,
): number {
  return bank.lumber + bank.brick + bank.wool + bank.grain + bank.ore;
}
