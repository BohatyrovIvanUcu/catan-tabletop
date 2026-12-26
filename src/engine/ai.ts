import type { SeededRng } from './rng.ts';
import { canAfford, getTotalResourceCount } from './rules.ts';
import { chooseSeafarersBotAction } from './seafarersAi.ts';
import {
  BUILDING_COSTS,
  RESOURCE_TYPES,
  VP_TO_WIN,
  WONDER_STAGE_COSTS,
  isSeafarersBoardMode,
  type BoardState,
  type Difficulty,
  type GameAction,
  type PublicGameView,
  type ResourceBundle,
  type ResourceType,
  type TradeResponse,
} from './types.ts';

function getVpToWin(view: PublicGameView): number {
  return view.vpToWin ?? VP_TO_WIN;
}

export interface BotTurnTradeContext {
  tradesExecuted: number;
  humanPrompted: boolean;
  acquiredResources: Set<ResourceType>;
}

export function createBotTurnTradeContext(): BotTurnTradeContext {
  return {
    tradesExecuted: 0,
    humanPrompted: false,
    acquiredResources: new Set<ResourceType>(),
  };
}

function emptyBundle(): ResourceBundle {
  return { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
}

function addBundles(a: ResourceBundle, b: ResourceBundle): ResourceBundle {
  return {
    lumber: a.lumber + b.lumber,
    brick: a.brick + b.brick,
    wool: a.wool + b.wool,
    grain: a.grain + b.grain,
    ore: a.ore + b.ore,
  };
}

function subBundles(a: ResourceBundle, b: ResourceBundle): ResourceBundle {
  return {
    lumber: a.lumber - b.lumber,
    brick: a.brick - b.brick,
    wool: a.wool - b.wool,
    grain: a.grain - b.grain,
    ore: a.ore - b.ore,
  };
}

function isValidSettlementOnView(
  board: BoardState,
  playerId: number,
  vertexId: number,
  isSetup: boolean,
): boolean {
  const vertex = board.vertices[vertexId];
  if (!vertex || vertex.building !== null) return false;
  if (vertex.pirateFortress || vertex.nativeVillage) return false;
  if (isSeafarersBoardMode(board.boardMode)) {
    const touchesLand = vertex.hexIds.some((hid) => {
      const t = board.hexes[hid].terrain;
      return t !== 'sea' && t !== 'fog';
    });
    if (!touchesLand) return false;
    if (board.scenarioId === 'forgotten_tribe' || board.scenarioId === 'cloth_for_catan') {
      const touchesMain = vertex.hexIds.some((hid) => {
        const h = board.hexes[hid];
        return h.terrain !== 'sea' && h.terrain !== 'fog' && !h.noProduction;
      });
      if (!touchesMain) return false;
    }
    if (board.scenarioId === 'pirate_islands' && vertex.setupAllowed !== true && vertex.colorClaimPlayerId !== playerId) {
      return false;
    }
  }
  for (const adjId of vertex.adjacentVertexIds) {
    if (board.vertices[adjId].building !== null) return false;
  }
  if (isSetup) return !vertex.forbiddenSetup && vertex.setupAllowed !== false;
  return vertex.edgeIds.some(
    (eid) => board.edges[eid].roadPlayerId === playerId || board.edges[eid].shipPlayerId === playerId,
  );
}

function isValidRoadOnView(
  board: BoardState,
  playerId: number,
  edgeId: number,
  setupVertexId: number | null,
): boolean {
  const edge = board.edges[edgeId];
  if (!edge || edge.roadPlayerId !== null || (edge.shipPlayerId ?? null) !== null) return false;
  if (isSeafarersBoardMode(board.boardMode) && edge.edgeKind === 'sea') return false;
  if (setupVertexId !== null) {
    return edge.vertexIds[0] === setupVertexId || edge.vertexIds[1] === setupVertexId;
  }
  for (const vid of edge.vertexIds) {
    const vertex = board.vertices[vid];
    if (vertex.building?.playerId === playerId) return true;
    if (
      vertex.building === null &&
      !vertex.nativeVillage &&
      vertex.edgeIds.some(
        (otherEid) => otherEid !== edgeId && board.edges[otherEid].roadPlayerId === playerId,
      )
    ) {
      return true;
    }
  }
  return false;
}

function getValidSettlementVertices(view: PublicGameView, isSetup: boolean): number[] {
  const out: number[] = [];
  for (const v of view.board.vertices) {
    if (isValidSettlementOnView(view.board, view.viewerId, v.id, isSetup)) {
      out.push(v.id);
    }
  }
  return out;
}

function getValidRoadEdges(view: PublicGameView, setupVertexId: number | null): number[] {
  const out: number[] = [];
  for (const e of view.board.edges) {
    if (isValidRoadOnView(view.board, view.viewerId, e.id, setupVertexId)) {
      out.push(e.id);
    }
  }
  return out;
}

function getHarborRateOnView(
  view: PublicGameView,
  playerId: number,
  resource: ResourceType,
): 2 | 3 | 4 {
  let best: 2 | 3 | 4 = 4;
  for (const v of view.board.vertices) {
    if (v.building?.playerId !== playerId || v.harbor === null) continue;
    if (v.harbor === resource) return 2;
    if (v.harbor === 'generic') best = 3;
  }
  return best;
}

function getStealCandidatesOnView(view: PublicGameView, hexId: number): number[] {
  const hex = view.board.hexes[hexId];
  if (!hex) return [];
  const oppById = new Map(view.opponents.map((o) => [o.id, o]));
  const ids = new Set<number>();
  for (const vid of hex.vertexIds) {
    const b = view.board.vertices[vid].building;
    if (!b || b.playerId === view.viewerId) continue;
    const opp = oppById.get(b.playerId);
    if (opp && opp.cardCount > 0) {
      ids.add(b.playerId);
    }
  }
  return Array.from(ids).sort((a, b) => a - b);
}

function computeBoardLongestRoad(
  board: BoardState,
  playerId: number,
  longestRoadEnabled = true,
): number {
  if (!longestRoadEnabled) return 0;
  const { vertices, edges } = board;
  const isSeafarers = isSeafarersBoardMode(board.boardMode);
  const starts: number[] = [];
  for (const v of vertices) {
    if (
      v.edgeIds.some((eid) => {
        const e = edges[eid];
        return e.roadPlayerId === playerId || (isSeafarers && e.shipPlayerId === playerId);
      })
    ) {
      starts.push(v.id);
    }
  }
  if (starts.length === 0) return 0;

  const usedEdges = new Set<number>();
  function dfs(vid: number, prevKind: 'road' | 'ship' | null): number {
    const vertex = vertices[vid];
    const building = vertex.building;
    if (usedEdges.size > 0) {
      if (building !== null && building.playerId !== playerId) {
        return 0;
      }
      if (vertex.nativeVillage) {
        return 0;
      }
    }
    const hasOwnBuilding = building !== null && building.playerId === playerId;
    let best = 0;
    for (const eid of vertex.edgeIds) {
      if (usedEdges.has(eid)) continue;
      const edge = edges[eid];
      let edgeKind: 'road' | 'ship' | null = null;
      if (edge.roadPlayerId === playerId) edgeKind = 'road';
      else if (isSeafarers && edge.shipPlayerId === playerId) edgeKind = 'ship';
      if (edgeKind === null) continue;
      if (prevKind !== null && prevKind !== edgeKind && !hasOwnBuilding) continue;

      const nextVid = edge.vertexIds[0] === vid ? edge.vertexIds[1] : edge.vertexIds[0];
      usedEdges.add(eid);
      const len = 1 + dfs(nextVid, edgeKind);
      usedEdges.delete(eid);
      if (len > best) best = len;
    }
    return best;
  }

  let maxLen = 0;
  for (const s of starts) {
    const len = dfs(s, null);
    if (len > maxLen) maxLen = len;
  }
  return maxLen;
}

function findSetupSettlementVertexId(view: PublicGameView): number {
  for (let i = view.recentPublicEvents.length - 1; i >= 0; i--) {
    const ev = view.recentPublicEvents[i];
    if (
      ev.type === 'BUILDING_PLACED' &&
      ev.playerId === view.viewerId &&
      ev.kind === 'settlement' &&
      ev.isSetup &&
      ev.vertexId !== undefined
    ) {
      return ev.vertexId;
    }
  }
  for (const v of view.board.vertices) {
    if (
      v.building?.playerId === view.viewerId &&
      v.edgeIds.every((eid) => view.board.edges[eid].roadPlayerId !== view.viewerId)
    ) {
      return v.id;
    }
  }
  throw new Error('Could not locate setup settlement vertex in PublicGameView');
}

function getPlayerProduction(
  board: BoardState,
  playerId: number,
  robberHexId?: number,
): ResourceBundle {
  const prod = emptyBundle();
  for (const v of board.vertices) {
    if (v.building?.playerId !== playerId) continue;
    const mult = v.building.kind === 'city' ? 2 : 1;
    for (const hid of v.hexIds) {
      if (hid === robberHexId) continue;
      const h = board.hexes[hid];
      if (h.terrain === 'desert' || h.terrain === 'sea' || h.terrain === 'fog' || h.noProduction) {
        continue;
      }
      if (h.terrain === 'gold') {
        const share = h.pips * mult * 0.25;
        for (const r of RESOURCE_TYPES) {
          prod[r] += share;
        }
        continue;
      }
      prod[h.terrain] += h.pips * mult;
    }
  }
  return prod;
}

function getSelfTotalVP(view: PublicGameView): number {
  let vp = 0;
  for (const v of view.board.vertices) {
    if (v.building?.playerId === view.viewerId) {
      vp += v.building.kind === 'city' ? 2 : 1;
    }
  }
  vp += view.self.bonusVp ?? 0;
  vp += Math.floor((view.self.clothCount ?? 0) / 2);
  if (view.longestRoadEnabled !== false && view.longestRoadHolder === view.viewerId) vp += 2;
  if (view.largestArmyEnabled !== false && view.largestArmyHolder === view.viewerId) vp += 2;
  vp += view.self.devCards.filter((c) => c.type === 'victory_point').length;
  return vp;
}

/**
 * Lightweight public-history belief estimator for opponents' likely resources.
 * Strictly reads `view.recentPublicEvents`, board production, and public `cardCount`.
 */
function estimateOpponentResources(view: PublicGameView): Map<number, ResourceBundle> {
  const beliefs = new Map<number, ResourceBundle>();
  for (const opp of view.opponents) {
    beliefs.set(opp.id, emptyBundle());
  }

  const subtractCost = (pid: number, cost: ResourceBundle): void => {
    const b = beliefs.get(pid);
    if (!b) return;
    for (const r of RESOURCE_TYPES) {
      b[r] = Math.max(0, b[r] - cost[r]);
    }
  };

  for (const ev of view.recentPublicEvents) {
    switch (ev.type) {
      case 'RESOURCES_DISTRIBUTED':
        for (const d of ev.distributions) {
          const b = beliefs.get(d.playerId);
          if (b) b[d.resource] += d.amount;
        }
        break;

      case 'BUILDING_PLACED':
        if (!ev.isSetup) {
          subtractCost(ev.playerId, BUILDING_COSTS[ev.kind]);
        }
        break;

      case 'DEV_CARD_BOUGHT':
        subtractCost(ev.playerId, BUILDING_COSTS.dev_card);
        break;

      case 'MARITIME_TRADE_EXECUTED': {
        const b = beliefs.get(ev.playerId);
        if (b) {
          b[ev.give] = Math.max(0, b[ev.give] - ev.giveCount);
          b[ev.receive] += 1;
        }
        break;
      }

      case 'TRADE_EXECUTED': {
        const prop = beliefs.get(ev.proposerId);
        if (prop) {
          for (const r of RESOURCE_TYPES) {
            prop[r] = Math.max(0, prop[r] - ev.give[r]) + ev.want[r];
          }
        }
        const part = beliefs.get(ev.partnerId);
        if (part) {
          for (const r of RESOURCE_TYPES) {
            part[r] = Math.max(0, part[r] - ev.want[r]) + ev.give[r];
          }
        }
        break;
      }

      case 'CARDS_DISCARDED':
        subtractCost(ev.playerId, ev.resources);
        break;

      case 'DEV_CARD_PLAYED': {
        if (ev.card === 'year_of_plenty' && ev.resources) {
          const b = beliefs.get(ev.playerId);
          if (b) {
            b[ev.resources[0]] += 1;
            if (ev.resources[1]) b[ev.resources[1]] += 1;
          }
        } else if (ev.card === 'monopoly' && ev.resource) {
          for (const [id, b] of beliefs.entries()) {
            if (id === ev.playerId) {
              b[ev.resource] += ev.stolenFromTotal ?? 0;
            } else {
              b[ev.resource] = 0;
            }
          }
        }
        break;
      }

      case 'CARD_STOLEN':
        if (ev.resource) {
          const thief = beliefs.get(ev.thiefId);
          if (thief) thief[ev.resource] += 1;
          const victim = beliefs.get(ev.victimId);
          if (victim) victim[ev.resource] = Math.max(0, victim[ev.resource] - 1);
        }
        break;

      case 'GOLD_PICKED': {
        const b = beliefs.get(ev.playerId);
        if (b) {
          for (const r of RESOURCE_TYPES) {
            b[r] += ev.resources[r];
          }
        }
        break;
      }

      case 'WONDER_STAGE_BUILT':
        subtractCost(ev.playerId, WONDER_STAGE_COSTS[ev.wonderId]);
        break;

      case 'PIRATE_RAID':
        if (ev.lostResources) {
          const b = beliefs.get(ev.playerId);
          if (b) {
            for (const r of RESOURCE_TYPES) {
              b[r] = Math.max(0, b[r] - (ev.lostResources[r] ?? 0));
            }
          }
        }
        break;
    }
  }

  // Calibrate beliefs against exact public `cardCount`
  for (const opp of view.opponents) {
    const b = beliefs.get(opp.id)!;
    if (opp.cardCount <= 0) {
      for (const r of RESOURCE_TYPES) b[r] = 0;
      continue;
    }
    const sum = RESOURCE_TYPES.reduce((acc, r) => acc + b[r], 0);
    if (sum > 0) {
      const scale = opp.cardCount / sum;
      for (const r of RESOURCE_TYPES) {
        b[r] *= scale;
      }
    } else {
      const prod = getPlayerProduction(view.board, opp.id, view.robberHexId);
      const prodSum = RESOURCE_TYPES.reduce((acc, r) => acc + prod[r], 0);
      if (prodSum > 0) {
        for (const r of RESOURCE_TYPES) {
          b[r] = (prod[r] / prodSum) * opp.cardCount;
        }
      } else {
        for (const r of RESOURCE_TYPES) {
          b[r] = opp.cardCount / RESOURCE_TYPES.length;
        }
      }
    }
  }

  return beliefs;
}

function canReachOpenSettlementInOneOrTwoRoads(view: PublicGameView): boolean {
  if (view.self.remainingPieces.settlement <= 0) return false;
  if (getValidSettlementVertices(view, false).length > 0) return true;
  if (view.self.remainingPieces.road <= 0) return false;

  const firstEdges = getValidRoadEdges(view, null);
  for (const eid of firstEdges) {
    const edge = view.board.edges[eid];
    for (const vid of edge.vertexIds) {
      if (isValidSettlementOnView(view.board, view.viewerId, vid, true)) {
        return true;
      }
    }
  }
  return false;
}

function hasSettlementOnBoard(view: PublicGameView): boolean {
  return view.board.vertices.some(
    (v) => v.building?.playerId === view.viewerId && v.building.kind === 'settlement',
  );
}

function deficitFor(resources: ResourceBundle, cost: ResourceBundle): number {
  let d = 0;
  for (const r of RESOURCE_TYPES) {
    if (resources[r] < cost[r]) d += cost[r] - resources[r];
  }
  return d;
}

interface HandBoardCaps {
  canBuildSettlementNow: boolean;
  canExpandSettlement: boolean;
  canBuildCity: boolean;
  canBuyDev: boolean;
  canBuildRoad: boolean;
  canBuildShip: boolean;
  wonderStageCost: ResourceBundle | null;
  specHarbors: Record<ResourceType, boolean>;
}

function hasLegalShipEdgeOnView(view: PublicGameView): boolean {
  if (!isSeafarersBoardMode(view.boardMode) || (view.self.remainingPieces.ship ?? 0) <= 0) {
    return false;
  }
  const pirateHex =
    view.pirateHexId !== null && view.pirateHexId !== undefined
      ? view.board.hexes[view.pirateHexId]
      : undefined;
  for (const e of view.board.edges) {
    if (e.shipPlayerId != null || e.roadPlayerId != null) continue;
    if (e.edgeKind === 'land') continue;
    if (pirateHex && pirateHex.edgeIds.includes(e.id)) continue;
    for (const vid of e.vertexIds) {
      const v = view.board.vertices[vid];
      if (v.building?.playerId === view.viewerId) return true;
      if (
        v.building === null &&
        !v.nativeVillage &&
        v.edgeIds.some(
          (otherEid) => otherEid !== e.id && view.board.edges[otherEid].shipPlayerId === view.viewerId,
        )
      ) {
        return true;
      }
    }
  }
  return false;
}

function computeHandBoardCaps(view: PublicGameView): HandBoardCaps {
  const canBuildSettlementNow =
    view.self.remainingPieces.settlement > 0 &&
    getValidSettlementVertices(view, false).length > 0;
  const canExpandSettlement =
    canBuildSettlementNow || canReachOpenSettlementInOneOrTwoRoads(view);
  const canBuildCity =
    view.self.remainingPieces.city > 0 && hasSettlementOnBoard(view);
  const canBuyDev = view.devDeckCount > 0;
  const canBuildRoad =
    view.self.remainingPieces.road > 0 && getValidRoadEdges(view, null).length > 0;
  const canBuildShip = hasLegalShipEdgeOnView(view);
  const ownedWonder =
    view.board.scenarioId === 'wonders_of_catan'
      ? view.board.wonders?.find((w) => w.claimedBy === view.viewerId && w.stage < 4)
      : undefined;
  const wonderStageCost = ownedWonder ? WONDER_STAGE_COSTS[ownedWonder.id] : null;

  return {
    canBuildSettlementNow,
    canExpandSettlement,
    canBuildCity,
    canBuyDev,
    canBuildRoad,
    canBuildShip,
    wonderStageCost,
    specHarbors: {
      lumber: view.self.ownedHarbors.includes('lumber'),
      brick: view.self.ownedHarbors.includes('brick'),
      wool: view.self.ownedHarbors.includes('wool'),
      grain: view.self.ownedHarbors.includes('grain'),
      ore: view.self.ownedHarbors.includes('ore'),
    },
  };
}

function scoreHand(
  view: PublicGameView,
  resources: ResourceBundle,
  difficulty: Difficulty,
  caps: HandBoardCaps = computeHandBoardCaps(view),
): number {
  let score = 0;
  const total = getTotalResourceCount(resources);

  const {
    canBuildSettlementNow,
    canExpandSettlement,
    canBuildCity,
    canBuyDev,
    canBuildRoad,
    canBuildShip,
    wonderStageCost,
    specHarbors,
  } = caps;

  // Base card value with diminishing surplus returns (respecting 2:1 harbors)
  for (const r of RESOURCE_TYPES) {
    const count = resources[r];
    if (count <= 0) continue;
    const hasSpecHarbor = specHarbors[r];
    const cap = hasSpecHarbor ? 4 : 2;
    const core = Math.min(count, cap);
    const excess = Math.max(0, count - cap);
    const baseWeight = r === 'ore' || r === 'grain' ? 1.15 : 1.0;
    score += core * baseWeight + excess * (hasSpecHarbor ? 0.75 : 0.45);
  }

  // Owned Wonder stage progress bonus (S8)
  if (wonderStageCost) {
    const def = deficitFor(resources, wonderStageCost);
    if (def === 0) score += 16.5;
    else if (def === 1) score += 6.5;
    else if (def === 2) score += 2.8;
  }

  // Goal progress bonuses
  if (canBuildCity) {
    const def = deficitFor(resources, BUILDING_COSTS.city);
    if (def === 0) score += 14.5;
    else if (def === 1) score += 5.0;
    else if (def === 2) score += 1.8;
  }

  if (canExpandSettlement) {
    const def = deficitFor(resources, BUILDING_COSTS.settlement);
    const mult = canBuildSettlementNow ? 1.0 : 0.72;
    if (def === 0) score += 13.5 * mult;
    else if (def === 1) score += 4.6 * mult;
    else if (def === 2) score += 1.6 * mult;
  }

  if (canBuildRoad) {
    const def = deficitFor(resources, BUILDING_COSTS.road);
    const roadPriority =
      canBuildSettlementNow
        ? 0.65
        : canExpandSettlement || (difficulty === 'hard' && view.self.remainingPieces.road <= 11)
          ? 1.0
          : 0.55;
    if (def === 0) score += 4.2 * roadPriority;
    else if (def === 1) score += 1.3 * roadPriority;
  }

  if (canBuildShip) {
    const def = deficitFor(resources, BUILDING_COSTS.ship);
    const sid = view.board.scenarioId;
    const shipHighPriority =
      sid === 'fog_islands' ||
      sid === 'forgotten_tribe' ||
      sid === 'cloth_for_catan' ||
      sid === 'pirate_islands';
    if (def === 0) score += shipHighPriority ? 6.2 : 4.5;
    else if (def === 1) score += shipHighPriority ? 2.1 : 1.5;
  }

  if (canBuyDev) {
    const def = deficitFor(resources, BUILDING_COSTS.dev_card);
    const armyBonus =
      difficulty === 'hard' && view.self.playedKnights >= 1 ? 1.2 : 1.0;
    if (def === 0) score += 5.2 * armyBonus;
    else if (def === 1) score += 1.7 * armyBonus;
  }

  // 7-roll discard risk penalty (slightly steeper with 5–6 players)
  if (total > 7) {
    const discardPenalty = 1.45 + Math.max(0, view.opponents.length - 2) * 0.22;
    score -= (total - 7) * discardPenalty;
  }

  return score;
}

function getNeededResources(view: PublicGameView): Set<ResourceType> {
  const needed = new Set<ResourceType>();
  const res = view.self.resources;
  const caps = computeHandBoardCaps(view);

  const goals: ResourceBundle[] = [];
  if (caps.wonderStageCost) {
    goals.push(caps.wonderStageCost);
  }
  if (caps.canBuildCity) {
    goals.push(BUILDING_COSTS.city);
  }
  if (view.self.remainingPieces.settlement > 0 && caps.canExpandSettlement) {
    goals.push(BUILDING_COSTS.settlement);
  }
  if (caps.canBuildRoad) {
    goals.push(BUILDING_COSTS.road);
  }
  if (caps.canBuildShip) {
    goals.push(BUILDING_COSTS.ship);
  }
  if (caps.canBuyDev) {
    goals.push(BUILDING_COSTS.dev_card);
  }

  for (const goal of goals) {
    for (const r of RESOURCE_TYPES) {
      if (res[r] < goal[r]) needed.add(r);
    }
  }
  return needed;
}

function scoreVertexExpansion(
  view: PublicGameView,
  vertexId: number,
  difficulty: Difficulty,
  isSetup: boolean,
): number {
  const vertex = view.board.vertices[vertexId];
  const ownProd = getPlayerProduction(view.board, view.viewerId);

  let pipSum = 0;
  let weightedPips = 0;
  let goldBonus = 0;
  const newResources = new Set<ResourceType>();

  for (const hid of vertex.hexIds) {
    const h = view.board.hexes[hid];
    if (h.terrain === 'desert' || h.terrain === 'sea' || h.terrain === 'fog' || h.noProduction) {
      continue;
    }
    if (h.terrain === 'gold') {
      pipSum += h.pips;
      weightedPips += h.pips * (difficulty === 'easy' ? 1.25 : 1.65);
      goldBonus += difficulty === 'easy' ? 1.0 : 3.2;
      continue;
    }
    pipSum += h.pips;
    newResources.add(h.terrain);

    // On medium/hard, value resources we currently produce little/none of
    const currentProd = ownProd[h.terrain];
    let scarcityMult = 1.0;
    if (difficulty !== 'easy') {
      if (currentProd === 0) scarcityMult = 1.35;
      else if (currentProd <= 3) scarcityMult = 1.15;
    }
    // Slight emphasis on grain/ore/brick/lumber balance
    if (h.terrain === 'grain' || h.terrain === 'ore') {
      scarcityMult += difficulty === 'hard' ? 0.12 : 0.05;
    }
    weightedPips += h.pips * scarcityMult;
  }

  let score = (difficulty === 'easy' ? pipSum * 1.4 : weightedPips * 2.8) + goldBonus;

  // Resource diversity bonus
  let newlyCoveredCount = 0;
  for (const r of newResources) {
    if (ownProd[r] === 0) newlyCoveredCount++;
  }
  const divWeight = difficulty === 'easy' ? 0.8 : 2.6;
  score += newResources.size * divWeight + (isSetup ? newlyCoveredCount * 2.2 : 0);

  // Harbor value
  if (vertex.harbor !== null && !view.self.ownedHarbors.includes(vertex.harbor)) {
    if (vertex.harbor === 'generic') {
      score += difficulty === 'hard' ? 2.4 : 1.4;
    } else {
      const harborRes = vertex.harbor;
      const futureProd =
        ownProd[harborRes] +
        vertex.hexIds.reduce((s, hid) => {
          const h = view.board.hexes[hid];
          return h.terrain === harborRes ? s + h.pips : s;
        }, 0);
      if (difficulty === 'hard') {
        score += futureProd >= 5 ? 4.2 : futureProd >= 3 ? 2.5 : 1.0;
      } else {
        score += futureProd >= 4 ? 2.0 : 0.8;
      }
    }
  }

  // Open neighbor expansion spots (at distance 2)
  let openExpand = 0;
  for (const adjId of vertex.adjacentVertexIds) {
    for (const adj2Id of view.board.vertices[adjId].adjacentVertexIds) {
      if (adj2Id !== vertexId && isValidSettlementOnView(view.board, view.viewerId, adj2Id, true)) {
        openExpand++;
      }
    }
  }
  score += openExpand * (difficulty === 'hard' ? 0.45 : 0.2);

  // Hard mode main-phase: bonus for splitting an opponent's continuous road
  if (!isSetup && difficulty === 'hard') {
    const roadCountsByOpp = new Map<number, number>();
    for (const eid of vertex.edgeIds) {
      const owner = view.board.edges[eid].roadPlayerId;
      if (owner !== null && owner !== view.viewerId) {
        roadCountsByOpp.set(owner, (roadCountsByOpp.get(owner) ?? 0) + 1);
      }
    }
    for (const [oppId, cnt] of roadCountsByOpp.entries()) {
      if (cnt >= 2) {
        score += oppId === view.longestRoadHolder ? 7.0 : 3.5;
      }
    }
  }

  return score;
}

function chooseSetupSettlement(
  view: PublicGameView,
  difficulty: Difficulty,
  rng: SeededRng,
): GameAction {
  const candidates = getValidSettlementVertices(view, true);
  let bestVertex = candidates[0];
  let bestScore = -Infinity;

  const noiseAmp = difficulty === 'easy' ? 14.0 : difficulty === 'medium' ? 0.45 : 0.05;
  for (const vid of candidates) {
    const s = scoreVertexExpansion(view, vid, difficulty, true) + rng.next() * noiseAmp;
    if (s > bestScore) {
      bestScore = s;
      bestVertex = vid;
    }
  }
  return { type: 'PLACE_SETUP_SETTLEMENT', vertexId: bestVertex };
}

function chooseSetupRoad(
  view: PublicGameView,
  difficulty: Difficulty,
  rng: SeededRng,
): GameAction {
  const setupVertexId = findSetupSettlementVertexId(view);
  const candidates = getValidRoadEdges(view, setupVertexId);

  let bestEdge = candidates[0];
  let bestScore = -Infinity;
  const noiseAmp = difficulty === 'easy' ? 6.0 : 0.1;

  for (const eid of candidates) {
    const edge = view.board.edges[eid];
    const otherVid = edge.vertexIds[0] === setupVertexId ? edge.vertexIds[1] : edge.vertexIds[0];
    const otherV = view.board.vertices[otherVid];

    let score = edge.isCoastal ? -0.3 : 0.5;
    // Look 1 step further from otherVid to valid expansion spots
    for (const nextVid of otherV.adjacentVertexIds) {
      if (nextVid === setupVertexId) continue;
      if (isValidSettlementOnView(view.board, view.viewerId, nextVid, true)) {
        score = Math.max(score, scoreVertexExpansion(view, nextVid, difficulty, true));
      }
    }
    score += rng.next() * noiseAmp;
    if (score > bestScore) {
      bestScore = score;
      bestEdge = eid;
    }
  }

  return { type: 'PLACE_SETUP_ROAD', edgeId: bestEdge };
}

function choosePreRollAction(
  view: PublicGameView,
  difficulty: Difficulty,
  rng: SeededRng,
): GameAction {
  const hasPlayableKnight =
    !view.devCardPlayedThisTurn &&
    view.self.devCards.some((c) => c.type === 'knight' && c.boughtTurn < view.turnNumber);

  if (hasPlayableKnight) {
    // Check immediate Largest Army victory
    const nextKnights = view.self.playedKnights + 1;
    const vpTarget = getVpToWin(view);
    const takesArmy =
      view.largestArmyEnabled !== false &&
      view.largestArmyHolder !== view.viewerId &&
      nextKnights >= 3 &&
      nextKnights > view.largestArmySize;
    if (takesArmy && (getSelfTotalVP(view) + 2 >= vpTarget || difficulty !== 'easy')) {
      return { type: 'PLAY_DEV_CARD', card: 'knight' };
    }

    // Check if robber currently blocks one of our productive hexes
    let maxOwnPips = 0;
    let robberBlocksOwn = false;
    let robberHexPips = 0;
    for (const v of view.board.vertices) {
      if (v.building?.playerId !== view.viewerId) continue;
      for (const hid of v.hexIds) {
        const h = view.board.hexes[hid];
        if (h.terrain === 'desert' || h.terrain === 'sea' || h.terrain === 'fog' || h.noProduction) {
          continue;
        }
        const effectivePips = h.terrain === 'gold' ? h.pips * 1.5 : h.pips;
        if (effectivePips > maxOwnPips) maxOwnPips = effectivePips;
        if (hid === view.robberHexId) {
          robberBlocksOwn = true;
          robberHexPips = effectivePips;
        }
      }
    }

    if (robberBlocksOwn) {
      if (difficulty === 'hard' && (robberHexPips >= maxOwnPips || robberHexPips >= 4)) {
        return { type: 'PLAY_DEV_CARD', card: 'knight' };
      }
      if (difficulty === 'medium' && robberHexPips >= 5) {
        return { type: 'PLAY_DEV_CARD', card: 'knight' };
      }
      if (difficulty === 'easy' && rng.next() < 0.35) {
        return { type: 'PLAY_DEV_CARD', card: 'knight' };
      }
    }
  }

  return { type: 'ROLL_DICE' };
}

function chooseDiscardAction(
  view: PublicGameView,
  difficulty: Difficulty,
  rng: SeededRng,
): GameAction {
  const remaining = { ...view.self.resources };
  const discarded = emptyBundle();
  const total = getTotalResourceCount(remaining);
  const toDiscard = Math.floor(total / 2);
  const caps = computeHandBoardCaps(view);

  // O(toDiscard * 5) greedy removal preserving highest remaining hand utility
  for (let step = 0; step < toDiscard; step++) {
    let bestRes: ResourceType = RESOURCE_TYPES[0];
    let bestScore = -Infinity;

    for (const r of RESOURCE_TYPES) {
      if (remaining[r] <= 0) continue;
      remaining[r] -= 1;
      const noise = difficulty === 'easy' ? rng.next() * 1.5 : 0;
      const s = scoreHand(view, remaining, difficulty, caps) + noise;
      remaining[r] += 1;
      if (s > bestScore) {
        bestScore = s;
        bestRes = r;
      }
    }

    remaining[bestRes] -= 1;
    discarded[bestRes] += 1;
  }

  return {
    type: 'DISCARD_RESOURCES',
    playerId: view.viewerId,
    resources: discarded,
  };
}

function chooseMoveRobberAction(
  view: PublicGameView,
  difficulty: Difficulty,
  rng: SeededRng,
): GameAction {
  const oppById = new Map(view.opponents.map((o) => [o.id, o]));
  const beliefs = difficulty === 'easy' ? null : estimateOpponentResources(view);
  const needed = getNeededResources(view);
  const vpTarget = getVpToWin(view);

  let bestHexId = -1;
  let bestScore = -Infinity;

  for (const hex of view.board.hexes) {
    if (hex.id === view.robberHexId) continue;
    if (hex.terrain === 'sea' || hex.terrain === 'fog') continue;

    const goldMult = hex.terrain === 'gold' ? 1.55 : 1.0;
    let touchesSelf = false;
    let oppImpact = 0;
    let hasStealableVictim = false;
    let leaderBonus = 0;
    let stealNeedBonus = 0;

    const seenOpps = new Set<number>();
    for (const vid of hex.vertexIds) {
      const b = view.board.vertices[vid].building;
      if (!b) continue;
      if (b.playerId === view.viewerId) {
        touchesSelf = true;
        continue;
      }
      const opp = oppById.get(b.playerId);
      if (!opp) continue;

      const mult = b.kind === 'city' ? 2 : 1;
      const vpMult = difficulty === 'easy' ? 1.0 : 1.0 + opp.visibleVP * 0.45;
      oppImpact += hex.pips * mult * vpMult * goldMult;

      if (!seenOpps.has(opp.id)) {
        seenOpps.add(opp.id);
        if (opp.cardCount > 0) {
          hasStealableVictim = true;
          if (difficulty === 'hard' && beliefs) {
            const bMap = beliefs.get(opp.id);
            if (bMap) {
              for (const r of needed) {
                stealNeedBonus = Math.max(stealNeedBonus, bMap[r]);
              }
            }
          }
        }
        if (difficulty !== 'easy' && opp.visibleVP >= vpTarget - 3) {
          leaderBonus += (opp.visibleVP - (vpTarget - 5)) * 4.0;
          if (opp.id === view.secondaryPlayerIndex) {
            leaderBonus += 3.5;
          }
        }
      }
    }

    let score = oppImpact + leaderBonus;
    if (touchesSelf) score -= 10000;
    if (hasStealableVictim && difficulty !== 'easy') score += 12.0 + stealNeedBonus * 2.0;
    if (hex.terrain === 'desert' && seenOpps.size === 0) score -= 50;
    if (difficulty === 'easy') score += rng.next() * 8.0;
    else score += rng.next() * 0.05;

    if (score > bestScore) {
      bestScore = score;
      bestHexId = hex.id;
    }
  }

  return { type: 'MOVE_ROBBER', hexId: bestHexId };
}

function chooseStealAction(
  view: PublicGameView,
  difficulty: Difficulty,
  rng: SeededRng,
): GameAction {
  const candidates = getStealCandidatesOnView(view, view.robberHexId);
  if (candidates.length === 1 || difficulty === 'easy') {
    return {
      type: 'STEAL_CARD',
      victimId: candidates[rng.nextInt(candidates.length)],
    };
  }

  const oppById = new Map(view.opponents.map((o) => [o.id, o]));
  const beliefs = estimateOpponentResources(view);
  const needed = getNeededResources(view);

  let bestVictim = candidates[0];
  let bestScore = -Infinity;

  for (const vid of candidates) {
    const opp = oppById.get(vid)!;
    let score = opp.visibleVP * 5.0 + Math.min(opp.cardCount, 6) * 0.6;
    if (difficulty === 'hard') {
      const bMap = beliefs.get(vid);
      if (bMap && opp.cardCount > 0) {
        let neededProb = 0;
        for (const r of needed) neededProb += bMap[r] / opp.cardCount;
        score += neededProb * 8.0;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestVictim = vid;
    }
  }

  return { type: 'STEAL_CARD', victimId: bestVictim };
}

function scoreRoadEdge(
  view: PublicGameView,
  edgeId: number,
  difficulty: Difficulty,
  myCurRoadLen?: number,
): { score: number; unlocksSettlement: boolean; movesTowardGoodSpot: boolean; newRoadLen: number } {
  const edge = view.board.edges[edgeId];
  let unlocksSettlement = false;
  let movesTowardGoodSpot = false;
  let expansionValue = 0;

  for (const vid of edge.vertexIds) {
    const v = view.board.vertices[vid];
    if (v.building?.playerId === view.viewerId) continue;

    // Check if this endpoint itself becomes a valid settlement spot
    if (isValidSettlementOnView(view.board, view.viewerId, vid, true)) {
      unlocksSettlement = true;
      expansionValue = Math.max(expansionValue, scoreVertexExpansion(view, vid, difficulty, false) + 6.0);
    }

    // Look 1 hop past `vid` if `vid` is unblocked
    if (v.building === null) {
      for (const adjId of v.adjacentVertexIds) {
        if (isValidSettlementOnView(view.board, view.viewerId, adjId, true)) {
          movesTowardGoodSpot = true;
          expansionValue = Math.max(
            expansionValue,
            scoreVertexExpansion(view, adjId, difficulty, false) * 0.65,
          );
        }
      }
    }
  }

  let score = expansionValue;
  const roadsPlacedCount = 15 - view.self.remainingPieces.road;
  let newLen = roadsPlacedCount;

  // Only run full DFS longest-road check when the award is enabled and player has >= 3 roads/ships
  const longestRoadEnabled = view.longestRoadEnabled !== false;
  const shipsPlacedCount =
    isSeafarersBoardMode(view.boardMode) ? 15 - (view.self.remainingPieces.ship ?? 15) : 0;
  if (longestRoadEnabled && roadsPlacedCount + shipsPlacedCount >= 3) {
    const curLen =
      myCurRoadLen ??
      (view.longestRoadHolder === view.viewerId
        ? view.longestRoadLength
        : computeBoardLongestRoad(view.board, view.viewerId, true));
    edge.roadPlayerId = view.viewerId;
    newLen = computeBoardLongestRoad(view.board, view.viewerId, true);
    edge.roadPlayerId = null;

    if (newLen > curLen) {
      const beatsHolder =
        view.longestRoadHolder !== view.viewerId &&
        newLen >= 5 &&
        newLen > view.longestRoadLength;
      if (beatsHolder) {
        score += 24.0;
      } else if (view.longestRoadHolder === view.viewerId && difficulty === 'hard') {
        score += 5.5;
      } else if (newLen >= 4) {
        score += difficulty === 'hard' ? 4.0 : 2.2;
      } else {
        score += 1.2;
      }
    }
  }

  return { score, unlocksSettlement, movesTowardGoodSpot, newRoadLen: newLen };
}

function chooseBestCityVertex(view: PublicGameView): number | null {
  let bestVid: number | null = null;
  let bestScore = -Infinity;
  for (const v of view.board.vertices) {
    if (v.building?.playerId !== view.viewerId || v.building.kind !== 'settlement') continue;
    let score = 0;
    for (const hid of v.hexIds) {
      const h = view.board.hexes[hid];
      if (h.terrain === 'desert' || h.terrain === 'sea' || h.terrain === 'fog' || h.noProduction) {
        continue;
      }
      const mult = hid === view.robberHexId ? 0.6 : 1.0;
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

function chooseBestSettlementVertex(
  view: PublicGameView,
  difficulty: Difficulty,
  rng: SeededRng,
): number | null {
  const valid = getValidSettlementVertices(view, false);
  if (valid.length === 0) return null;
  let bestVid = valid[0];
  let bestScore = -Infinity;
  const noiseAmp = difficulty === 'easy' ? 4.0 : 0.05;
  for (const vid of valid) {
    const s = scoreVertexExpansion(view, vid, difficulty, false) + rng.next() * noiseAmp;
    if (s > bestScore) {
      bestScore = s;
      bestVid = vid;
    }
  }
  return bestVid;
}

function chooseMainAction(
  view: PublicGameView,
  difficulty: Difficulty,
  rng: SeededRng,
): GameAction {
  const res = view.self.resources;
  const totalCards = getTotalResourceCount(res);
  const currentVP = getSelfTotalVP(view);
  const vpTarget = getVpToWin(view);
  const longestRoadEnabled = view.longestRoadEnabled !== false;

  const canCity =
    view.self.remainingPieces.city > 0 && canAfford(res, BUILDING_COSTS.city);
  const bestCityVid = canCity ? chooseBestCityVertex(view) : null;

  const canSettlement =
    view.self.remainingPieces.settlement > 0 &&
    canAfford(res, BUILDING_COSTS.settlement);
  const bestSettlementVid = canSettlement
    ? chooseBestSettlementVertex(view, difficulty, rng)
    : null;

  const canRoad =
    view.self.remainingPieces.road > 0 && canAfford(res, BUILDING_COSTS.road);
  const legalRoadEdges = canRoad ? getValidRoadEdges(view, null) : [];

  // Evaluate road candidates once
  let bestRoadEdge: number | null = null;
  let bestRoadInfo = { score: -Infinity, unlocksSettlement: false, movesTowardGoodSpot: false };
  let winningRoadEdge: number | null = null;

  if (legalRoadEdges.length > 0) {
    const roadsPlacedCount = 15 - view.self.remainingPieces.road;
    const shipsPlacedCount =
      isSeafarersBoardMode(view.boardMode) ? 15 - (view.self.remainingPieces.ship ?? 15) : 0;
    const myCurLen =
      longestRoadEnabled && roadsPlacedCount + shipsPlacedCount >= 3
        ? view.longestRoadHolder === view.viewerId
          ? view.longestRoadLength
          : computeBoardLongestRoad(view.board, view.viewerId, true)
        : roadsPlacedCount;

    for (const eid of legalRoadEdges) {
      const info = scoreRoadEdge(view, eid, difficulty, myCurLen);
      // Check if this road wins Longest Road AND wins the game immediately
      if (
        longestRoadEnabled &&
        currentVP + 2 >= vpTarget &&
        view.longestRoadHolder !== view.viewerId &&
        info.newRoadLen >= 5 &&
        info.newRoadLen > view.longestRoadLength
      ) {
        winningRoadEdge = eid;
        break;
      }
      const s = info.score + (difficulty === 'easy' ? rng.next() * 2.5 : 0);
      if (s > bestRoadInfo.score) {
        bestRoadInfo = { ...info, score: s };
        bestRoadEdge = eid;
      }
    }
  }

  // 1. Immediate win check
  if (currentVP + 1 >= vpTarget) {
    if (bestCityVid !== null) return { type: 'BUILD_CITY', vertexId: bestCityVid };
    if (bestSettlementVid !== null) {
      return { type: 'BUILD_SETTLEMENT', vertexId: bestSettlementVid };
    }
  }
  if (winningRoadEdge !== null) {
    return { type: 'BUILD_ROAD', edgeId: winningRoadEdge };
  }

  // Check playable dev cards (Knight can be played in PRE_ROLL or MAIN)
  const playableCards = new Set(
    !view.devCardPlayedThisTurn
      ? view.self.devCards
          .filter(
            (c) =>
              c.type !== 'victory_point' &&
              c.boughtTurn < view.turnNumber,
          )
          .map((c) => c.type)
      : [],
  );

  // 2. Build City / Settlement (top VP & production upgrades)
  if (bestCityVid !== null && bestSettlementVid !== null) {
    // Prefer city slightly unless settlement gives huge missing resources or wins
    return { type: 'BUILD_CITY', vertexId: bestCityVid };
  }
  if (bestCityVid !== null) {
    return { type: 'BUILD_CITY', vertexId: bestCityVid };
  }
  if (bestSettlementVid !== null) {
    return { type: 'BUILD_SETTLEMENT', vertexId: bestSettlementVid };
  }

  // 3. Play impactful dev cards
  if (playableCards.has('knight')) {
    const nextKnights = view.self.playedKnights + 1;
    const takesArmy =
      view.largestArmyEnabled !== false &&
      view.largestArmyHolder !== view.viewerId &&
      nextKnights >= 3 &&
      nextKnights > view.largestArmySize;
    if (takesArmy && (currentVP + 2 >= vpTarget || difficulty !== 'easy')) {
      return { type: 'PLAY_DEV_CARD', card: 'knight' };
    }
    const robberBlocksOwn = view.board.vertices.some(
      (v) =>
        v.building?.playerId === view.viewerId &&
        v.hexIds.includes(view.robberHexId),
    );
    const hasStealTarget = view.board.hexes.some(
      (h) => h.id !== view.robberHexId && getStealCandidatesOnView(view, h.id).length > 0,
    );
    if (robberBlocksOwn || (difficulty === 'hard' && hasStealTarget && view.self.playedKnights >= 2)) {
      if (difficulty !== 'easy' || rng.next() < 0.35) {
        return { type: 'PLAY_DEV_CARD', card: 'knight' };
      }
    }
  }

  if (playableCards.has('monopoly')) {
    const beliefs = estimateOpponentResources(view);
    let bestMonoRes: ResourceType = 'ore';
    let bestMonoGain = -1;

    for (const r of RESOURCE_TYPES) {
      let est = 0;
      if (difficulty === 'easy') {
        est = view.opponents.reduce((s, o) => s + o.cardCount * 0.2, 0) + (res[r] === 0 ? 0.5 : 0);
      } else {
        for (const opp of view.opponents) {
          est += beliefs.get(opp.id)?.[r] ?? 0;
        }
      }
      if (est > bestMonoGain) {
        bestMonoGain = est;
        bestMonoRes = r;
      }
    }

    const totalOppCards = view.opponents.reduce((s, o) => s + o.cardCount, 0);
    if (bestMonoGain >= 1.5 || (difficulty === 'easy' && totalOppCards >= 3)) {
      return { type: 'PLAY_DEV_CARD', card: 'monopoly', resource: bestMonoRes };
    }
  }

  const caps = computeHandBoardCaps(view);

  if (playableCards.has('year_of_plenty')) {
    const totalBank = getTotalResourceCount(view.bank);
    const baseScore = scoreHand(view, res, difficulty, caps);
    let bestAction: GameAction | null = null;
    let bestDelta = -Infinity;

    if (totalBank === 0) {
      bestAction = {
        type: 'PLAY_DEV_CARD',
        card: 'year_of_plenty',
        resource1: 'lumber',
        resource2: null,
      };
      bestDelta = 0;
    } else if (totalBank === 1) {
      for (const r of RESOURCE_TYPES) {
        if (view.bank[r] < 1) continue;
        const trial = { ...res, [r]: res[r] + 1 };
        const delta = scoreHand(view, trial, difficulty, caps) - baseScore;
        if (delta > bestDelta) {
          bestDelta = delta;
          bestAction = {
            type: 'PLAY_DEV_CARD',
            card: 'year_of_plenty',
            resource1: r,
            resource2: null,
          };
        }
      }
    } else {
      for (let i = 0; i < RESOURCE_TYPES.length; i++) {
        const r1 = RESOURCE_TYPES[i];
        if (view.bank[r1] < 1) continue;
        for (let j = i; j < RESOURCE_TYPES.length; j++) {
          const r2 = RESOURCE_TYPES[j];
          if (r1 === r2 ? view.bank[r1] < 2 : view.bank[r2] < 1) continue;
          const trial = { ...res };
          trial[r1] += 1;
          trial[r2] += 1;
          const delta = scoreHand(view, trial, difficulty, caps) - baseScore;
          if (delta > bestDelta) {
            bestDelta = delta;
            bestAction = {
              type: 'PLAY_DEV_CARD',
              card: 'year_of_plenty',
              resource1: r1,
              resource2: r2,
            };
          }
        }
      }
    }

    if (bestAction && bestDelta >= 2.0) {
      return bestAction;
    }
  }

  if (
    playableCards.has('road_building') &&
    view.self.remainingPieces.road > 0 &&
    getValidRoadEdges(view, null).length > 0
  ) {
    return { type: 'PLAY_DEV_CARD', card: 'road_building' };
  }

  // 4. Build strategic Road
  if (bestRoadEdge !== null) {
    const hasValidSettlementSpots = getValidSettlementVertices(view, false).length > 0;
    const closeToSettlement =
      view.self.remainingPieces.settlement > 0 &&
      hasValidSettlementSpots &&
      deficitFor(res, BUILDING_COSTS.settlement) <= 2 &&
      res.lumber === 1 &&
      res.brick === 1;

    const claimsLongestRoad =
      bestRoadInfo.score >= 20.0;
    const worthyRoad =
      claimsLongestRoad ||
      bestRoadInfo.unlocksSettlement ||
      (bestRoadInfo.movesTowardGoodSpot && !closeToSettlement) ||
      totalCards >= 7 ||
      (res.lumber >= 2 && res.brick >= 2);

    if (worthyRoad) {
      return { type: 'BUILD_ROAD', edgeId: bestRoadEdge };
    }
  }

  // 5. Buy Development Card
  if (view.devDeckCount > 0 && canAfford(res, BUILDING_COSTS.dev_card)) {
    const closeToCity =
      view.self.remainingPieces.city > 0 &&
      hasSettlementOnBoard(view) &&
      res.grain >= 2 &&
      res.ore >= 2;
    const shouldBuyDev =
      !closeToCity ||
      totalCards >= 7 ||
      (view.largestArmyEnabled !== false &&
        difficulty === 'hard' &&
        view.self.playedKnights >= 1 &&
        view.largestArmyHolder !== view.viewerId);

    if (shouldBuyDev) {
      return { type: 'BUY_DEV_CARD' };
    }
  }

  // 6. Maritime Trade when it clearly improves hand / unlocks a build / sheds >7 risk
  const baseScore = scoreHand(view, res, difficulty, caps);
  let bestMaritime: GameAction | null = null;
  let bestMaritimeDelta = -Infinity;

  for (const give of RESOURCE_TYPES) {
    const rate = getHarborRateOnView(view, view.viewerId, give);
    if (res[give] < rate) continue;
    for (const receive of RESOURCE_TYPES) {
      if (receive === give || view.bank[receive] < 1) continue;
      const trial = { ...res };
      trial[give] -= rate;
      trial[receive] += 1;
      const delta = scoreHand(view, trial, difficulty, caps) - baseScore;
      if (delta > bestMaritimeDelta) {
        bestMaritimeDelta = delta;
        bestMaritime = {
          type: 'MARITIME_TRADE',
          give,
          giveCount: rate,
          receive,
        };
      }
    }
  }

  if (bestMaritime && (bestMaritimeDelta >= 2.2 || (totalCards >= 8 && bestMaritimeDelta >= 0.8))) {
    return bestMaritime;
  }

  return { type: 'END_TURN' };
}

/**
 * Selects a legal, difficulty-appropriate action using ONLY the fair `PublicGameView`.
 */
export function chooseBotAction(
  view: PublicGameView,
  difficulty: Difficulty,
  rng: SeededRng,
  _tradeContext?: BotTurnTradeContext,
): GameAction {
  if (isSeafarersBoardMode(view.boardMode) && view.phase !== 'GAME_OVER' && view.phase !== 'DISCARD') {
    const sfAction = chooseSeafarersBotAction(view, difficulty, rng);
    if (sfAction) return sfAction;
  }

  switch (view.phase) {
    case 'SETUP_SETTLEMENT':
      return chooseSetupSettlement(view, difficulty, rng);

    case 'SETUP_ROAD':
      return chooseSetupRoad(view, difficulty, rng);

    case 'PRE_ROLL':
      return choosePreRollAction(view, difficulty, rng);

    case 'DISCARD':
      return chooseDiscardAction(view, difficulty, rng);

    case 'GOLD_PICK':
    case 'PLACE_HARBOR': {
      const sfFallback = chooseSeafarersBotAction(view, difficulty, rng);
      if (sfFallback) return sfFallback;
      throw new Error(`No bot action available for phase ${view.phase}`);
    }

    case 'MOVE_ROBBER':
      return chooseMoveRobberAction(view, difficulty, rng);

    case 'STEAL':
      return chooseStealAction(view, difficulty, rng);

    case 'ROAD_BUILDING': {
      const legal = getValidRoadEdges(view, null);
      let bestEdge = legal[0];
      let bestScore = -Infinity;
      for (const eid of legal) {
        const s =
          scoreRoadEdge(view, eid, difficulty).score +
          (difficulty === 'easy' ? rng.next() * 3.0 : 0);
        if (s > bestScore) {
          bestScore = s;
          bestEdge = eid;
        }
      }
      return { type: 'BUILD_ROAD', edgeId: bestEdge };
    }

    case 'MAIN':
      return chooseMainAction(view, difficulty, rng);

    case 'GAME_OVER':
      throw new Error('chooseBotAction called in GAME_OVER phase');
  }
}

function isValidTradeBundles(give: ResourceBundle, want: ResourceBundle): boolean {
  let giveTotal = 0;
  let wantTotal = 0;
  for (const r of RESOURCE_TYPES) {
    const g = give[r];
    const w = want[r];
    if (!Number.isInteger(g) || g < 0 || !Number.isInteger(w) || w < 0) return false;
    if (g > 0 && w > 0) return false;
    giveTotal += g;
    wantTotal += w;
  }
  return giveTotal > 0 && wantTotal > 0;
}

/**
 * Evaluates an incoming domestic trade offer from `proposerId`.
 * Orientation: `give` = offered by proposer (bot receives), `want` = requested by proposer (bot pays).
 */
export function evaluateTradeOffer(
  view: PublicGameView,
  proposerId: number,
  give: ResourceBundle,
  want: ResourceBundle,
  difficulty: Difficulty,
  rng: SeededRng,
): TradeResponse {
  if (!isValidTradeBundles(give, want)) return { kind: 'REJECT' };
  if (!canAfford(view.self.resources, want)) return { kind: 'REJECT' };

  const proposer = view.opponents.find((o) => o.id === proposerId);

  // Hard mode leader denial: never help a player within 2 VP of winning
  if (difficulty === 'hard' && proposer && proposer.visibleVP >= getVpToWin(view) - 2) {
    return { kind: 'REJECT' };
  }

  const caps = computeHandBoardCaps(view);
  const beforeScore = scoreHand(view, view.self.resources, difficulty, caps);
  const afterHand = subBundles(addBundles(view.self.resources, give), want);
  const delta = scoreHand(view, afterHand, difficulty, caps) - beforeScore;

  const giveTotal = getTotalResourceCount(give);
  const wantTotal = getTotalResourceCount(want);

  let acceptThreshold =
    difficulty === 'easy' ? -0.2 : difficulty === 'medium' ? 0.45 : 1.05;
  if (giveTotal > wantTotal) {
    acceptThreshold -= 0.45;
  }
  if (difficulty === 'easy' && rng.next() < 0.15) {
    acceptThreshold -= 0.4;
  }

  if (delta >= acceptThreshold) {
    return { kind: 'ACCEPT' };
  }

  // Try to construct a close, fair counter-offer in proposer's orientation
  // (counterGive <= 2 cards from proposer, counterWant = 1 card from self)
  if (wantTotal !== 1) return { kind: 'REJECT' };

  const needed = getNeededResources(view);
  const beliefs = difficulty === 'easy' ? null : estimateOpponentResources(view);
  const proposerBelief = beliefs?.get(proposerId);

  let bestCounter: { give: ResourceBundle; want: ResourceBundle; delta: number } | null = null;

  // Candidate 1: ask for 2:1 of the offered resource if proposer has >= 2 cards
  if (giveTotal === 1 && proposer && proposer.cardCount >= 2) {
    const offeredRes = RESOURCE_TYPES.find((r) => give[r] === 1);
    if (offeredRes) {
      const counterGive = { ...emptyBundle(), [offeredRes]: 2 };
      const cAfter = subBundles(addBundles(view.self.resources, counterGive), want);
      const cDelta = scoreHand(view, cAfter, difficulty, caps) - beforeScore;
      if (cDelta >= acceptThreshold) {
        bestCounter = { give: counterGive, want: { ...want }, delta: cDelta };
      }
    }
  }

  // Candidate 2: 1:1 asking for a resource we actually need (that proposer may hold)
  for (const r of needed) {
    if (want[r] > 0 || give[r] > 0) continue;
    if (proposerBelief && proposerBelief[r] < 0.6) continue;
    const counterGive = { ...emptyBundle(), [r]: 1 };
    const cAfter = subBundles(addBundles(view.self.resources, counterGive), want);
    const cDelta = scoreHand(view, cAfter, difficulty, caps) - beforeScore;
    if (cDelta >= acceptThreshold && (!bestCounter || cDelta > bestCounter.delta)) {
      bestCounter = { give: counterGive, want: { ...want }, delta: cDelta };
    }
  }

  if (bestCounter) {
    return { kind: 'COUNTER', give: bestCounter.give, want: bestCounter.want };
  }

  return { kind: 'REJECT' };
}

/**
 * Proposes a domestic trade during the bot's MAIN phase.
 * Enforces max 3 trades per turn, anti-cycling guard (`tradeContext.acquiredResources`),
 * and fair ratios only (1:1 or generous 2:1, never 1:3 predatory offers).
 */
export function proposeBotTrade(
  view: PublicGameView,
  difficulty: Difficulty,
  rng: SeededRng,
  tradeContext: BotTurnTradeContext,
): { give: ResourceBundle; want: ResourceBundle } | null {
  if (view.phase !== 'MAIN') return null;
  if (view.pairedTurnStage === 'SECOND') return null;
  if (tradeContext.tradesExecuted >= 3) return null;
  if (view.opponents.every((o) => o.cardCount <= 0)) return null;

  const res = view.self.resources;
  const needed = getNeededResources(view);
  if (needed.size === 0) return null;

  const caps = computeHandBoardCaps(view);
  const beforeScore = scoreHand(view, res, difficulty, caps);
  const beliefs = difficulty === 'easy' ? null : estimateOpponentResources(view);

  const minGain = difficulty === 'easy' ? 1.0 : difficulty === 'medium' ? 1.4 : 1.6;

  let bestOffer: { give: ResourceBundle; want: ResourceBundle } | null = null;
  let bestScore = -Infinity;

  for (const wantRes of needed) {
    // Estimate if anyone at the table likely holds wantRes
    let oppSupply = 0;
    if (beliefs) {
      for (const opp of view.opponents) {
        oppSupply += beliefs.get(opp.id)?.[wantRes] ?? 0;
      }
    } else {
      oppSupply = view.opponents.reduce((s, o) => s + o.cardCount * 0.2, 0);
    }
    if (oppSupply < 0.25 && view.opponents.every((o) => o.cardCount < 2)) continue;

    for (const giveRes of RESOURCE_TYPES) {
      if (giveRes === wantRes) continue;
      if (tradeContext.acquiredResources.has(giveRes)) continue;
      if (res[giveRes] < 1) continue;

      // Try 1:1 and (if surplus) generous 2:1
      const maxGive = res[giveRes] >= 3 ? 2 : 1;
      for (let giveCount = 1; giveCount <= maxGive; giveCount++) {
        const give = { ...emptyBundle(), [giveRes]: giveCount };
        const want = { ...emptyBundle(), [wantRes]: 1 };
        const after = subBundles(addBundles(res, want), give);
        const delta = scoreHand(view, after, difficulty, caps) - beforeScore;

        if (delta < minGain) continue;

        // Slight preference for 1:1 over 2:1 when both achieve the same goal,
        // and slight preference for resources opponents likely hold
        const ratioBonus = giveCount === 1 ? 0.6 : 0.0;
        const supplyBonus = Math.min(oppSupply, 3.0) * 0.25;
        const totalScore = delta + ratioBonus + supplyBonus + rng.next() * 0.05;

        if (totalScore > bestScore) {
          bestScore = totalScore;
          bestOffer = { give, want };
        }
      }
    }
  }

  return bestOffer;
}
