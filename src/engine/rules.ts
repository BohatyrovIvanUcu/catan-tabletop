import { generateBoard } from './boardGen.ts';
import { computeLongestRoadLength, recomputeLongestRoadAward } from './longestRoad.ts';
import { createRng } from './rng.ts';
import {
  attachTribeHarborToBoard,
  canPlayerClaimWonder,
  executePirateFleetMoveAndRaids,
  findWarshipCandidateEdge,
  getCountOfVillagesWithCloth,
  getEdgeKind,
  getEligibleTribeHarborVertices,
  getLegalPirateTargets,
  getLegalRobberHexes,
  getMovableShipEdges,
  getPirateStealVictims,
  getPlayerFortressVertex,
  getScenarioId,
  getScenarioMeta,
  getValidShipMoveTargets,
  isPlayerShipLineConnectedToVertex,
  isSeafarersMode,
  isValidShipEdge,
  isVertexCoastal,
  removeFrontierShips,
  resolveEdgeArrivals,
  resolveForeignIslandBonus,
  revealAdjacentFogForEdge,
} from './seafarersRules.ts';
import {
  BUILDING_COSTS,
  PIECE_LIMITS,
  RESOURCE_TYPES,
  SEAFARERS_PIECE_LIMITS,
  VP_TO_WIN,
  WONDER_STAGE_COSTS,
  getBankInitialCount,
  getBoardModeForPlayerCount,
  type BoardMode,
  type DevCardType,
  type GameAction,
  type GameConfig,
  type GameEvent,
  type GameState,
  type PlayerState,
  type ResourceBundle,
  type ResourceType,
  type TurnOrderRoll,
} from './types.ts';

export function getBoardMode(state: Pick<GameState, 'config' | 'players'>): BoardMode {
  return state.config.boardMode ?? getBoardModeForPlayerCount(state.players.length);
}

export function isPairedTurnMode(state: Pick<GameState, 'config' | 'players'>): boolean {
  return getBoardMode(state) === 'expansion_5_6';
}

export function isSecondaryPlayerTurn(state: Pick<GameState, 'pairedTurnStage'>): boolean {
  return state.pairedTurnStage === 'SECOND';
}

function createEmptyBundle(): ResourceBundle {
  return { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
}

function createInitialBank(boardMode: BoardMode): ResourceBundle {
  const initialCount = getBankInitialCount(boardMode);
  return {
    lumber: initialCount,
    brick: initialCount,
    wool: initialCount,
    grain: initialCount,
    ore: initialCount,
  };
}

function createShuffledDevDeck(
  seed: number,
  boardMode: BoardMode,
  options?: { removeVpCards?: boolean },
): { deck: DevCardType[]; nextRngState: number } {
  const isExpansion = boardMode === 'expansion_5_6';
  const raw: DevCardType[] = isExpansion
    ? [
        ...Array<DevCardType>(20).fill('knight'),
        ...Array<DevCardType>(5).fill('victory_point'),
        ...Array<DevCardType>(3).fill('road_building'),
        ...Array<DevCardType>(3).fill('year_of_plenty'),
        ...Array<DevCardType>(3).fill('monopoly'),
      ]
    : [
        ...Array<DevCardType>(14).fill('knight'),
        ...(options?.removeVpCards ? [] : Array<DevCardType>(5).fill('victory_point')),
        ...Array<DevCardType>(2).fill('road_building'),
        ...Array<DevCardType>(2).fill('year_of_plenty'),
        ...Array<DevCardType>(2).fill('monopoly'),
      ];
  const rng = createRng(seed ^ 0x9e3779b9);
  const deck = rng.shuffle(raw);
  return { deck, nextRngState: rng.getState() };
}

export function getTotalResourceCount(bundle: ResourceBundle): number {
  return (
    bundle.lumber + bundle.brick + bundle.wool + bundle.grain + bundle.ore
  );
}

export function getPlayerResourceCount(
  player: Pick<PlayerState, 'resources' | 'publicResourceCount'>,
): number {
  return player.publicResourceCount ?? getTotalResourceCount(player.resources);
}

export function getPlayerDevCardCount(
  player: Pick<PlayerState, 'devCards' | 'publicDevCardCount'>,
): number {
  return player.publicDevCardCount ?? player.devCards.length;
}

export function canAfford(resources: ResourceBundle, cost: ResourceBundle): boolean {
  for (const r of RESOURCE_TYPES) {
    if (resources[r] < cost[r]) return false;
  }
  return true;
}

function cloneState(state: GameState): GameState {
  return {
    ...state,
    board: {
      hexes: state.board.hexes.map((h) => ({ ...h })),
      harbors: state.board.harbors.map((h) => ({ ...h })),
      desertHexId: state.board.desertHexId,
      desertHexIds: state.board.desertHexIds ? [...state.board.desertHexIds] : undefined,
      boardMode: state.board.boardMode,
      frameSize: state.board.frameSize,
      scenarioId: state.board.scenarioId,
      pirateStartHexId: state.board.pirateStartHexId,
      pirateFrameAnchor: state.board.pirateFrameAnchor ? [...state.board.pirateFrameAnchor] : undefined,
      piratePatrolHexIds: state.board.piratePatrolHexIds ? [...state.board.piratePatrolHexIds] : undefined,
      fogNumberDeck: state.board.fogNumberDeck ? [...state.board.fogNumberDeck] : undefined,
      fogNumberDeckCount: state.board.fogNumberDeckCount,
      clothReserve: state.board.clothReserve,
      wonders: state.board.wonders ? state.board.wonders.map((w) => ({ ...w })) : undefined,
      vertices: state.board.vertices.map((v) => ({
        ...v,
        building: v.building ? { ...v.building } : null,
        tribeGift: v.tribeGift ? { ...v.tribeGift } : v.tribeGift,
        nativeVillage: v.nativeVillage
          ? { ...v.nativeVillage, connectedPlayerIds: [...v.nativeVillage.connectedPlayerIds] }
          : v.nativeVillage,
        pirateFortress: v.pirateFortress ? { ...v.pirateFortress } : v.pirateFortress,
      })),
      edges: state.board.edges.map((e) => ({ ...e })),
    },
    players: state.players.map((p) => ({
      ...p,
      resources: { ...p.resources },
      devCards: p.devCards.map((c) => ({ ...c })),
      remainingPieces: { ...p.remainingPieces },
      ownedHarbors: [...p.ownedHarbors],
      homeIslandIds: p.homeIslandIds ? [...p.homeIslandIds] : undefined,
      claimedForeignIslandIds: p.claimedForeignIslandIds ? [...p.claimedForeignIslandIds] : undefined,
      pendingHarbors: p.pendingHarbors ? [...p.pendingHarbors] : undefined,
    })),
    diceRoll: state.diceRoll ? [state.diceRoll[0], state.diceRoll[1]] : null,
    devDeck: [...state.devDeck],
    bank: { ...state.bank },
    longestRoadLengths: [...state.longestRoadLengths],
    pendingDiscardPlayerIds: [...state.pendingDiscardPlayerIds],
    pendingGoldPicks: state.pendingGoldPicks ? { ...state.pendingGoldPicks } : undefined,
    eventHistory: [...state.eventHistory],
    turnOrder: state.turnOrder ? [...state.turnOrder] : undefined,
    turnOrderRolls: state.turnOrderRolls,
  };
}

export function getTurnOrder(state: Pick<GameState, 'players' | 'turnOrder'>): number[] {
  if (state.turnOrder && state.turnOrder.length === state.players.length) {
    return state.turnOrder;
  }
  return state.players.map((p) => p.id);
}

/**
 * Every player rolls 2d6; higher sums go first. Tied players re-roll among themselves
 * (recursively) until the order is strict. Returns the order and every roll made.
 */
export function rollForTurnOrder(
  playerIds: number[],
  rng: ReturnType<typeof createRng>,
): { order: number[]; rolls: TurnOrderRoll[] } {
  const rolls: TurnOrderRoll[] = [];

  function resolve(ids: number[], round: number): number[] {
    const sums = new Map<number, number>();
    for (const id of ids) {
      const d1 = rng.nextInt(6) + 1;
      const d2 = rng.nextInt(6) + 1;
      rolls.push({ playerId: id, d1, d2, round });
      sums.set(id, d1 + d2);
    }
    const distinct = Array.from(new Set(sums.values())).sort((a, b) => b - a);
    const out: number[] = [];
    for (const sum of distinct) {
      const group = ids.filter((id) => sums.get(id) === sum);
      out.push(...(group.length === 1 ? group : resolve(group, round + 1)));
    }
    return out;
  }

  return { order: resolve(playerIds, 0), rolls };
}

function getSetupPlayerIndex(setupStepIndex: number, order: number[]): number {
  const n = order.length;
  if (setupStepIndex < n) {
    return order[setupStepIndex];
  }
  if (setupStepIndex < 2 * n) {
    return order[2 * n - 1 - setupStepIndex];
  }
  // Round 3 (Scenario 6: Cloth for Catan): starts with the player who built last in Round 2 (order[0])
  return order[setupStepIndex - 2 * n];
}

export function getPlayerHarborRate(
  state: GameState,
  playerId: number,
  resource: ResourceType,
): 2 | 3 | 4 {
  let best: 2 | 3 | 4 = 4;
  for (const v of state.board.vertices) {
    if (v.building?.playerId !== playerId || v.harbor === null) continue;
    if (v.harbor === resource) return 2;
    if (v.harbor === 'generic') best = 3;
  }
  return best;
}

export function getVisibleVP(state: GameState, playerId: number): number {
  let vp = 0;
  for (const v of state.board.vertices) {
    if (v.building?.playerId === playerId) {
      vp += v.building.kind === 'city' ? 2 : 1;
    }
  }
  if (state.longestRoadEnabled !== false && state.longestRoadHolder === playerId) vp += 2;
  if (state.largestArmyEnabled !== false && state.largestArmyHolder === playerId) vp += 2;
  const player = state.players[playerId];
  if (player) {
    vp += player.bonusVp ?? 0;
    if (player.clothCount) {
      vp += Math.floor(player.clothCount / 2);
    }
  }
  return vp;
}

export function getTotalVP(state: GameState, playerId: number): number {
  const player = state.players[playerId];
  const isS7_4p = getScenarioId(state) === 'pirate_islands' && state.players.length >= 4;
  const vpCards = isS7_4p
    ? 0
    : player.devCards.filter((c) => c.type === 'victory_point').length;
  return getVisibleVP(state, playerId) + vpCards;
}

export function isValidSettlementVertex(
  state: GameState,
  playerId: number,
  vertexId: number,
  isSetup: boolean,
): boolean {
  const vertex = state.board.vertices[vertexId];
  if (!vertex || vertex.building !== null) return false;
  if (vertex.pirateFortress) return false;

  // In Seafarers, never allow building on pure ocean vertices (touching only sea/fog)
  if (isSeafarersMode(state)) {
    const touchesLand = vertex.hexIds.some((hid) => {
      const t = state.board.hexes[hid].terrain;
      return t !== 'sea' && t !== 'fog';
    });
    if (!touchesLand) return false;

    // Never allow settlements on native villages (S6) or non-producing tribe islets (S5)
    if (vertex.nativeVillage) return false;
    const sid = getScenarioId(state);
    if (sid === 'forgotten_tribe' || sid === 'cloth_for_catan') {
      const touchesMainLand = vertex.hexIds.some((hid) => {
        const h = state.board.hexes[hid];
        return h.terrain !== 'sea' && h.terrain !== 'fog' && !h.noProduction;
      });
      if (!touchesMainLand) return false;
    }
    if (sid === 'pirate_islands') {
      // On West islands, player can only build on their own color claim vertex
      const isEast = vertex.setupAllowed === true;
      if (!isEast && vertex.colorClaimPlayerId !== playerId) return false;
    }
  }

  // Distance rule: no adjacent vertex may have any building
  for (const adjId of vertex.adjacentVertexIds) {
    if (state.board.vertices[adjId].building !== null) {
      return false;
    }
  }

  if (isSetup) {
    if (vertex.forbiddenSetup) return false;
    if (vertex.setupAllowed === false) return false;
    return true;
  }

  // Main phase requires connection to player's own road OR ship
  return vertex.edgeIds.some((eid) => {
    const e = state.board.edges[eid];
    return e.roadPlayerId === playerId || e.shipPlayerId === playerId;
  });
}

export function isValidRoadEdge(
  state: GameState,
  playerId: number,
  edgeId: number,
  setupVertexId: number | null = null,
): boolean {
  const edge = state.board.edges[edgeId];
  if (!edge || edge.roadPlayerId !== null || (edge.shipPlayerId ?? null) !== null) return false;

  if (isSeafarersMode(state)) {
    const kind = getEdgeKind(edge, state.board);
    if (kind === 'sea') return false;
  }

  if (setupVertexId !== null) {
    const meta = getScenarioMeta(state);
    if (meta?.mandatoryCoastalSetupShips && isSeafarersMode(state)) {
      const v = state.board.vertices[setupVertexId];
      if (v && isVertexCoastal(state.board, setupVertexId)) {
        // S2 & S3: coastal setup settlement MUST place a ship, not a road!
        return false;
      }
    }
    return edge.vertexIds[0] === setupVertexId || edge.vertexIds[1] === setupVertexId;
  }

  for (const vid of edge.vertexIds) {
    const vertex = state.board.vertices[vid];
    if (vertex.building?.playerId === playerId) {
      return true;
    }
    // Can extend from an existing own road only if the vertex is NOT blocked by an opponent's building
    if (vertex.building === null && !vertex.nativeVillage) {
      const hasConnectedOwnRoad = vertex.edgeIds.some(
        (otherEid) => otherEid !== edgeId && state.board.edges[otherEid].roadPlayerId === playerId,
      );
      if (hasConnectedOwnRoad) {
        return true;
      }
    }
  }

  return false;
}

export function getRobberStealVictims(
  state: GameState,
  thiefId: number,
  hexId: number,
): number[] {
  const hex = state.board.hexes[hexId];
  if (!hex) return [];
  const victimSet = new Set<number>();
  for (const vid of hex.vertexIds) {
    const b = state.board.vertices[vid].building;
    if (b !== null && b.playerId !== thiefId) {
      if (getPlayerResourceCount(state.players[b.playerId]) > 0) {
        victimSet.add(b.playerId);
      }
    }
  }
  return Array.from(victimSet).sort((a, b) => a - b);
}

function getLegalRoadEdges(state: GameState, playerId: number): number[] {
  const out: number[] = [];
  for (const edge of state.board.edges) {
    if (isValidRoadEdge(state, playerId, edge.id, null)) {
      out.push(edge.id);
    }
  }
  return out;
}

function getLegalShipEdges(state: GameState, playerId: number): number[] {
  if (!isSeafarersMode(state)) return [];
  const out: number[] = [];
  for (const edge of state.board.edges) {
    if (isValidShipEdge(state, playerId, edge.id, null)) {
      out.push(edge.id);
    }
  }
  return out;
}

function getPendingGoldPlayerIds(state: GameState): number[] {
  if (!state.pendingGoldPicks) return [];
  return Object.entries(state.pendingGoldPicks)
    .filter(([, count]) => count > 0)
    .map(([pid]) => Number(pid))
    .sort((a, b) => a - b);
}

function generatePickCombinations(
  bank: ResourceBundle,
  targetCount: number,
  maxPerCall = 15,
): ResourceBundle[] {
  const results: ResourceBundle[] = [];
  const current = createEmptyBundle();
  function dfs(idx: number, remaining: number): void {
    if (results.length >= maxPerCall) return;
    if (idx === RESOURCE_TYPES.length - 1) {
      const res = RESOURCE_TYPES[idx];
      if (remaining <= bank[res]) {
        current[res] = remaining;
        results.push({ ...current });
      }
      return;
    }
    const res = RESOURCE_TYPES[idx];
    const maxTake = Math.min(bank[res], remaining);
    for (let take = maxTake; take >= 0; take--) {
      current[res] = take;
      dfs(idx + 1, remaining - take);
      if (results.length >= maxPerCall) return;
    }
  }
  dfs(0, targetCount);
  return results;
}

function generateDiscardCombinations(
  hand: ResourceBundle,
  targetCount: number,
): ResourceBundle[] {
  const results: ResourceBundle[] = [];
  const current = createEmptyBundle();

  function dfs(idx: number, remaining: number): void {
    if (idx === RESOURCE_TYPES.length - 1) {
      const res = RESOURCE_TYPES[idx];
      if (remaining <= hand[res]) {
        current[res] = remaining;
        results.push({ ...current });
      }
      return;
    }
    const res = RESOURCE_TYPES[idx];
    const maxTake = Math.min(hand[res], remaining);
    for (let take = 0; take <= maxTake; take++) {
      current[res] = take;
      dfs(idx + 1, remaining - take);
    }
  }

  dfs(0, targetCount);
  return results;
}

export function createInitialState(config: GameConfig): GameState {
  const boardMode = config.boardMode ?? getBoardModeForPlayerCount(config.players.length);
  const playerCount = config.players.length;
  if ((boardMode === 'base' || boardMode === 'seafarers') && playerCount !== 3 && playerCount !== 4) {
    throw new Error(`${boardMode} Catan requires 3 or 4 players, got ${playerCount}`);
  }
  if (boardMode === 'expansion_5_6' && playerCount !== 5 && playerCount !== 6) {
    throw new Error(`Catan 5-6 Extension requires 5 or 6 players, got ${playerCount}`);
  }

  const seafarersConfig =
    boardMode === 'seafarers'
      ? (config.seafarers ?? { scenarioId: 'heading_for_new_shores', mapVariant: 'official' })
      : undefined;
  const seafarersMeta = seafarersConfig
    ? getScenarioMeta({ config: { ...config, boardMode, seafarers: seafarersConfig }, board: {} as GameState['board'] })
    : null;

  const isS5 = seafarersConfig?.scenarioId === 'forgotten_tribe';
  const isS7_3p = seafarersConfig?.scenarioId === 'pirate_islands' && playerCount <= 3;

  const { deck, nextRngState } = createShuffledDevDeck(
    config.rngSeed ?? config.seed,
    boardMode,
    { removeVpCards: isS7_3p },
  );

  // S5 draws the top 4 dev cards face-down onto the outer islets
  const drawnForS5: DevCardType[] = [];
  if (isS5) {
    for (let i = 0; i < 4 && deck.length > 0; i++) {
      drawnForS5.push(deck.pop()!);
    }
  }

  const board = generateBoard(config.mapPreset, config.seed, boardMode, {
    seafarers: seafarersConfig,
    playerCount,
    drawnDevCardsForS5: drawnForS5,
  });

  let rngState = nextRngState;
  let turnOrder: number[] = config.players.map((_, id) => id);
  let turnOrderRolls: TurnOrderRoll[] = [];
  if (config.rollForTurnOrder) {
    const rng = createRng(rngState);
    const rolled = rollForTurnOrder(turnOrder, rng);
    turnOrder = rolled.order;
    turnOrderRolls = rolled.rolls;
    rngState = rng.getState();
  }

  const isExpansion = boardMode === 'expansion_5_6';
  const isSeafarers = boardMode === 'seafarers';
  const players: PlayerState[] = config.players.map((p, id) => {
    const remainingPieces: PlayerState['remainingPieces'] = isSeafarers
      ? { ...SEAFARERS_PIECE_LIMITS }
      : { ...PIECE_LIMITS };
    const ownedHarbors: PlayerState['ownedHarbors'] = [];
    if (seafarersConfig?.scenarioId === 'pirate_islands') {
      // Account for pre-placed East settlement, East ship, and West fortress settlement
      remainingPieces.settlement = Math.max(0, remainingPieces.settlement - 2);
      remainingPieces.ship = Math.max(0, (remainingPieces.ship ?? 15) - 1);
      for (const v of board.vertices) {
        if (v.building?.playerId === id && v.harbor && !ownedHarbors.includes(v.harbor)) {
          ownedHarbors.push(v.harbor);
        }
      }
    }
    return {
      id,
      name: p.name,
      color: p.color,
      isHuman: p.isHuman,
      difficulty: p.difficulty,
      resources: createEmptyBundle(),
      devCards: [],
      playedKnights: 0,
      remainingPieces,
      ownedHarbors,
      ...(isSeafarers
        ? {
            bonusVp: 0,
            clothCount: 0,
            homeIslandIds: [],
            claimedForeignIslandIds: [],
            pendingHarbors: [],
            fortressCaptured: false,
          }
        : {}),
    };
  });

  return {
    config: {
      ...config,
      boardMode,
      ...(seafarersConfig ? { seafarers: { ...seafarersConfig } } : {}),
      players: config.players.map((p) => ({ ...p })),
    },
    board,
    players,
    phase: 'SETUP_SETTLEMENT',
    currentPlayerIndex: turnOrder[0],
    turnNumber: 0,
    setupStepIndex: 0,
    lastSetupSettlementVertexId: null,
    robberReturnPhase: 'MAIN',
    diceRoll: null,
    robberHexId: board.desertHexId,
    devDeck: deck,
    bank: createInitialBank(boardMode),
    longestRoadHolder: null,
    longestRoadLength: 0,
    longestRoadLengths: Array<number>(players.length).fill(0),
    largestArmyHolder: null,
    largestArmySize: 0,
    winnerId: null,
    pendingDiscardPlayerIds: [],
    roadBuildingRemaining: 0,
    devCardPlayedThisTurn: false,
    rngState,
    turnOrder,
    turnOrderRolls,
    pairedTurnStage: isExpansion ? 'FIRST' : undefined,
    primaryPlayerIndex: isExpansion ? turnOrder[0] : undefined,
    secondaryPlayerIndex: isExpansion ? turnOrder[3 % turnOrder.length] : undefined,
    ...(isSeafarers && seafarersMeta
      ? {
          vpToWin: seafarersMeta.vpToWin,
          pirateHexId: seafarersMeta.hasPirate ? (board.pirateStartHexId ?? null) : undefined,
          hasRobber: seafarersMeta.hasRobber,
          hasPirate: seafarersMeta.hasPirate,
          longestRoadEnabled: seafarersMeta.longestRoadEnabled,
          largestArmyEnabled: seafarersMeta.largestArmyEnabled,
          shipMovedThisTurn: false,
          pendingGoldPicks: {},
          fortressAttackedThisTurn: false,
          pirateFleetDestroyed: false,
          robberLeftDesert: false,
        }
      : {}),
    eventHistory: [
      {
        type: 'GAME_STARTED',
        mapPreset: config.mapPreset,
        seed: config.seed,
        playerCount: players.length,
        boardMode,
        ...(seafarersConfig ? { seafarers: { ...seafarersConfig } } : {}),
      },
    ],
  };
}

export function getLegalActions(state: GameState): GameAction[] {
  const player = state.players[state.currentPlayerIndex];
  const actions: GameAction[] = [];

  switch (state.phase) {
    case 'GAME_OVER':
      return actions;

    case 'SETUP_SETTLEMENT': {
      for (const v of state.board.vertices) {
        if (isValidSettlementVertex(state, player.id, v.id, true)) {
          actions.push({ type: 'PLACE_SETUP_SETTLEMENT', vertexId: v.id });
        }
      }
      return actions;
    }

    case 'SETUP_ROAD': {
      if (state.lastSetupSettlementVertexId === null) return actions;
      const v = state.board.vertices[state.lastSetupSettlementVertexId];
      for (const eid of v.edgeIds) {
        if (isValidRoadEdge(state, player.id, eid, state.lastSetupSettlementVertexId)) {
          actions.push({ type: 'PLACE_SETUP_ROAD', edgeId: eid });
        }
        if (isSeafarersMode(state) && isValidShipEdge(state, player.id, eid, state.lastSetupSettlementVertexId)) {
          actions.push({ type: 'PLACE_SETUP_SHIP', edgeId: eid });
        }
      }
      return actions;
    }

    case 'PRE_ROLL': {
      actions.push({ type: 'ROLL_DICE' });
      if (!state.devCardPlayedThisTurn) {
        if (player.devCards.some((c) => c.type === 'knight' && c.boughtTurn < state.turnNumber)) {
          actions.push({ type: 'PLAY_DEV_CARD', card: 'knight' });
        }
        if (
          getScenarioId(state) === 'pirate_islands' &&
          state.players.length >= 4 &&
          player.devCards.some((c) => c.type === 'victory_point' && c.boughtTurn < state.turnNumber)
        ) {
          actions.push({ type: 'PLAY_DEV_CARD', card: 'victory_point' });
        }
      }
      return actions;
    }

    case 'DISCARD': {
      const targetId = state.pendingDiscardPlayerIds[0];
      if (targetId === undefined) return actions;
      const targetPlayer = state.players[targetId];
      const discardCount = Math.floor(getTotalResourceCount(targetPlayer.resources) / 2);
      const combos = generateDiscardCombinations(targetPlayer.resources, discardCount);
      for (const resources of combos) {
        actions.push({ type: 'DISCARD_RESOURCES', playerId: targetId, resources });
      }
      return actions;
    }

    case 'GOLD_PICK': {
      const pendingIds = getPendingGoldPlayerIds(state);
      const targetId = pendingIds[0];
      if (targetId === undefined) return actions;
      const owed = state.pendingGoldPicks?.[targetId] ?? 0;
      const totalBank = getTotalResourceCount(state.bank);
      const pickCount = Math.min(owed, totalBank);
      const combos = generatePickCombinations(state.bank, pickCount, 24);
      for (const resources of combos) {
        actions.push({ type: 'PICK_GOLD_RESOURCES', playerId: targetId, resources });
      }
      return actions;
    }

    case 'PLACE_HARBOR': {
      const pid = state.pendingHarborPlayerId ?? player.id;
      const pendingPlayer = state.players[pid];
      const harborType = pendingPlayer?.pendingHarbors?.[0];
      if (harborType) {
        for (const vid of getEligibleTribeHarborVertices(state.board, pid)) {
          actions.push({ type: 'PLACE_TRIBE_HARBOR', vertexId: vid, harborType });
        }
      }
      return actions;
    }

    case 'MOVE_ROBBER': {
      if (isSeafarersMode(state)) {
        for (const hexId of getLegalRobberHexes(state)) {
          actions.push({ type: 'MOVE_ROBBER', hexId });
        }
        for (const pHexId of getLegalPirateTargets(state, player.id)) {
          actions.push({ type: 'MOVE_PIRATE', hexId: pHexId });
        }
      } else {
        for (const hex of state.board.hexes) {
          if (hex.id !== state.robberHexId) {
            actions.push({ type: 'MOVE_ROBBER', hexId: hex.id });
          }
        }
      }
      return actions;
    }

    case 'STEAL': {
      const stealMode = state.activeStealTarget ?? 'robber';
      const sid = getScenarioId(state);
      if (stealMode === 'seven_any') {
        for (const p of state.players) {
          if (p.id !== player.id && getPlayerResourceCount(p) > 0) {
            actions.push({ type: 'STEAL_CARD', victimId: p.id, stealKind: 'resource' });
          }
        }
        return actions;
      }
      const victims =
        stealMode === 'pirate'
          ? getPirateStealVictims(state, player.id, state.pirateHexId ?? null)
          : getRobberStealVictims(state, player.id, state.robberHexId);
      for (const victimId of victims) {
        const vp = state.players[victimId];
        if (getPlayerResourceCount(vp) > 0 || stealMode !== 'pirate') {
          actions.push({ type: 'STEAL_CARD', victimId, stealKind: 'resource' });
        }
        if (stealMode === 'pirate' && sid === 'cloth_for_catan' && (vp.clothCount ?? 0) > 0) {
          actions.push({ type: 'STEAL_CARD', victimId, stealKind: 'cloth' });
        }
      }
      return actions;
    }

    case 'ROAD_BUILDING': {
      for (const edgeId of getLegalRoadEdges(state, player.id)) {
        actions.push({ type: 'BUILD_ROAD', edgeId });
      }
      if (isSeafarersMode(state) && (player.remainingPieces.ship ?? 0) > 0) {
        for (const edgeId of getLegalShipEdges(state, player.id)) {
          actions.push({ type: 'BUILD_SHIP', edgeId });
        }
      }
      return actions;
    }

    case 'MAIN': {
      if (player.remainingPieces.road > 0 && canAfford(player.resources, BUILDING_COSTS.road)) {
        for (const edgeId of getLegalRoadEdges(state, player.id)) {
          actions.push({ type: 'BUILD_ROAD', edgeId });
        }
      }

      if (isSeafarersMode(state)) {
        if ((player.remainingPieces.ship ?? 0) > 0 && canAfford(player.resources, BUILDING_COSTS.ship)) {
          for (const edgeId of getLegalShipEdges(state, player.id)) {
            actions.push({ type: 'BUILD_SHIP', edgeId });
          }
        }
        if (!state.shipMovedThisTurn) {
          for (const fromEdgeId of getMovableShipEdges(state, player.id)) {
            const targets = getValidShipMoveTargets(state, player.id, fromEdgeId);
            for (const toEdgeId of targets) {
              actions.push({ type: 'MOVE_SHIP', fromEdgeId, toEdgeId });
            }
          }
        }
      }

      if (
        player.remainingPieces.settlement > 0 &&
        canAfford(player.resources, BUILDING_COSTS.settlement)
      ) {
        for (const v of state.board.vertices) {
          if (isValidSettlementVertex(state, player.id, v.id, false)) {
            actions.push({ type: 'BUILD_SETTLEMENT', vertexId: v.id });
          }
        }
      }

      if (player.remainingPieces.city > 0 && canAfford(player.resources, BUILDING_COSTS.city)) {
        for (const v of state.board.vertices) {
          if (v.building?.playerId === player.id && v.building.kind === 'settlement') {
            actions.push({ type: 'BUILD_CITY', vertexId: v.id });
          }
        }
      }

      if (
        (state.devDeckCount ?? state.devDeck.length) > 0 &&
        canAfford(player.resources, BUILDING_COSTS.dev_card)
      ) {
        actions.push({ type: 'BUY_DEV_CARD' });
      }

      // S7: Attack own pirate fortress once per turn
      const sid = getScenarioId(state);
      if (sid === 'pirate_islands' && !state.fortressAttackedThisTurn && !player.fortressCaptured) {
        const fortVid = getPlayerFortressVertex(state.board, player.id);
        if (
          fortVid !== null &&
          isPlayerShipLineConnectedToVertex(state.board, player.id, fortVid)
        ) {
          actions.push({ type: 'ATTACK_PIRATE_FORTRESS' });
        }
      }

      // S8: Claim / Build Wonders of Catan
      if (sid === 'wonders_of_catan' && state.board.wonders) {
        const totalVp = getTotalVP(state, player.id);
        const owned = state.board.wonders.find((w) => w.claimedBy === player.id);
        if (!owned) {
          for (const w of state.board.wonders) {
            if (canPlayerClaimWonder(state, player.id, w.id, totalVp)) {
              actions.push({ type: 'CLAIM_WONDER', wonderId: w.id });
            }
          }
        } else if (owned.stage < 4 && canAfford(player.resources, WONDER_STAGE_COSTS[owned.id])) {
          actions.push({ type: 'BUILD_WONDER_STAGE', wonderId: owned.id });
        }
      }

      if (!state.devCardPlayedThisTurn) {
        const playable = new Set(
          player.devCards
            .filter((c) => c.type !== 'victory_point' && c.boughtTurn < state.turnNumber)
            .map((c) => c.type),
        );
        if (playable.has('knight')) {
          actions.push({ type: 'PLAY_DEV_CARD', card: 'knight' });
        }
        if (
          sid === 'pirate_islands' &&
          state.players.length >= 4 &&
          player.devCards.some((c) => c.type === 'victory_point' && c.boughtTurn < state.turnNumber)
        ) {
          actions.push({ type: 'PLAY_DEV_CARD', card: 'victory_point' });
        }
        if (playable.has('road_building')) {
          actions.push({ type: 'PLAY_DEV_CARD', card: 'road_building' });
        }
        if (playable.has('year_of_plenty')) {
          const totalBank = getTotalResourceCount(state.bank);
          if (totalBank === 0) {
            actions.push({
              type: 'PLAY_DEV_CARD',
              card: 'year_of_plenty',
              resource1: 'lumber',
              resource2: null,
            });
          } else if (totalBank === 1) {
            for (const r of RESOURCE_TYPES) {
              if (state.bank[r] >= 1) {
                actions.push({
                  type: 'PLAY_DEV_CARD',
                  card: 'year_of_plenty',
                  resource1: r,
                  resource2: null,
                });
              }
            }
          } else {
            for (let i = 0; i < RESOURCE_TYPES.length; i++) {
              const r1 = RESOURCE_TYPES[i];
              if (state.bank[r1] < 1) continue;
              for (let j = i; j < RESOURCE_TYPES.length; j++) {
                const r2 = RESOURCE_TYPES[j];
                if (r1 === r2 ? state.bank[r1] >= 2 : state.bank[r2] >= 1) {
                  actions.push({
                    type: 'PLAY_DEV_CARD',
                    card: 'year_of_plenty',
                    resource1: r1,
                    resource2: r2,
                  });
                }
              }
            }
          }
        }
        if (playable.has('monopoly')) {
          for (const resource of RESOURCE_TYPES) {
            actions.push({ type: 'PLAY_DEV_CARD', card: 'monopoly', resource });
          }
        }
      }

      for (const give of RESOURCE_TYPES) {
        const rate = getPlayerHarborRate(state, player.id, give);
        if (player.resources[give] >= rate) {
          for (const receive of RESOURCE_TYPES) {
            if (receive !== give && state.bank[receive] >= 1) {
              actions.push({
                type: 'MARITIME_TRADE',
                give,
                giveCount: rate,
                receive,
              });
            }
          }
        }
      }

      actions.push({ type: 'END_TURN' });
      return actions;
    }
  }
}

function payCost(player: PlayerState, bank: ResourceBundle, cost: ResourceBundle): void {
  for (const r of RESOURCE_TYPES) {
    player.resources[r] -= cost[r];
    bank[r] += cost[r];
  }
}

function updateLongestRoadAndEmit(next: GameState, events: GameEvent[]): void {
  for (let i = 0; i < next.players.length; i++) {
    next.longestRoadLengths[i] = computeLongestRoadLength(next, next.players[i].id);
  }
  const { holder, length } = recomputeLongestRoadAward(next);
  if (holder !== next.longestRoadHolder) {
    const prev = next.longestRoadHolder;
    next.longestRoadHolder = holder;
    next.longestRoadLength = length;
    events.push({
      type: 'AWARD_CHANGED',
      award: 'longest_road',
      previousHolder: prev,
      newHolder: holder,
      value: length,
    });
  } else {
    next.longestRoadLength = length;
  }
}

function checkActivePlayerVictory(next: GameState, events: GameEvent[]): boolean {
  if (next.phase === 'SETUP_SETTLEMENT' || next.phase === 'SETUP_ROAD') {
    return false;
  }
  const activePlayer = next.players[next.currentPlayerIndex];
  const totalVP = getTotalVP(next, activePlayer.id);
  const targetVp = next.vpToWin ?? VP_TO_WIN;
  const sid = getScenarioId(next);

  // S8: Wonders of Catan dual win condition
  if (sid === 'wonders_of_catan' && next.board.wonders) {
    const ownedWonder = next.board.wonders.find((w) => w.claimedBy === activePlayer.id);
    const myStages = ownedWonder?.stage ?? 0;
    const completedWonder = myStages >= 4;
    const maxOppStages = Math.max(
      0,
      ...next.board.wonders
        .filter((w) => w.claimedBy !== null && w.claimedBy !== activePlayer.id)
        .map((w) => w.stage),
    );
    const leadsWonderWithTenVp = totalVP >= 10 && myStages > maxOppStages;
    if (completedWonder || leadsWonderWithTenVp) {
      next.phase = 'GAME_OVER';
      next.winnerId = activePlayer.id;
      events.push({
        type: 'GAME_WON',
        winnerId: activePlayer.id,
        totalVP,
        turnNumber: next.turnNumber,
      });
      return true;
    }
    return false;
  }

  // S7: Pirate Islands requires capturing own fortress AND having >= 10 VP
  if (sid === 'pirate_islands') {
    if (activePlayer.fortressCaptured && totalVP >= 10) {
      next.phase = 'GAME_OVER';
      next.winnerId = activePlayer.id;
      events.push({
        type: 'GAME_WON',
        winnerId: activePlayer.id,
        totalVP,
        turnNumber: next.turnNumber,
      });
      return true;
    }
    return false;
  }

  // S6: Cloth for Catan ALSO ends when <= 3 villages still have cloth left
  if (sid === 'cloth_for_catan' && getCountOfVillagesWithCloth(next.board) <= 3) {
    let bestPlayer = activePlayer;
    let bestVp = getTotalVP(next, activePlayer.id);
    let bestCloth = activePlayer.clothCount ?? 0;
    for (const p of next.players) {
      const vp = getTotalVP(next, p.id);
      const cl = p.clothCount ?? 0;
      if (vp > bestVp || (vp === bestVp && cl > bestCloth)) {
        bestPlayer = p;
        bestVp = vp;
        bestCloth = cl;
      }
    }
    next.phase = 'GAME_OVER';
    next.winnerId = bestPlayer.id;
    events.push({
      type: 'GAME_WON',
      winnerId: bestPlayer.id,
      totalVP: bestVp,
      turnNumber: next.turnNumber,
    });
    return true;
  }

  if (totalVP >= targetVp) {
    next.phase = 'GAME_OVER';
    next.winnerId = activePlayer.id;
    events.push({
      type: 'GAME_WON',
      winnerId: activePlayer.id,
      totalVP,
      turnNumber: next.turnNumber,
    });
    return true;
  }
  return false;
}

function executeSteal(
  next: GameState,
  thiefId: number,
  victimId: number,
  events: GameEvent[],
  stealKind: 'resource' | 'cloth' = 'resource',
): void {
  const victim = next.players[victimId];
  const thief = next.players[thiefId];

  if (stealKind === 'cloth') {
    if ((victim.clothCount ?? 0) <= 0) {
      throw new Error(`Victim ${victimId} has no cloth to steal`);
    }
    victim.clothCount = (victim.clothCount ?? 0) - 1;
    thief.clothCount = (thief.clothCount ?? 0) + 1;
    events.push({
      type: 'CARD_STOLEN',
      thiefId,
      victimId,
      stealKind: 'cloth',
    });
    return;
  }

  const total = getTotalResourceCount(victim.resources);
  if (total <= 0) {
    throw new Error(`Victim ${victimId} has no resources to steal`);
  }

  const rng = createRng(next.rngState);
  let pick = rng.nextInt(total);
  next.rngState = rng.getState();

  let stolen: ResourceType = RESOURCE_TYPES[0];
  for (const r of RESOURCE_TYPES) {
    if (pick < victim.resources[r]) {
      stolen = r;
      break;
    }
    pick -= victim.resources[r];
  }

  victim.resources[stolen] -= 1;
  thief.resources[stolen] += 1;

  events.push({
    type: 'CARD_STOLEN',
    thiefId,
    victimId,
    resource: stolen,
    stealKind: 'resource',
  });
}

function consumePlayableDevCard(
  player: PlayerState,
  cardType: Exclude<DevCardType, 'victory_point'>,
  turnNumber: number,
): void {
  const idx = player.devCards.findIndex(
    (c) => c.type === cardType && c.boughtTurn < turnNumber,
  );
  if (idx < 0) {
    throw new Error(`Player ${player.id} has no playable ${cardType} dev card`);
  }
  player.devCards.splice(idx, 1);
}

/**
 * Pure deterministic state transition for a single Catan action.
 * Throws an Error on any illegal action.
 */
export function applyAction(
  state: GameState,
  action: GameAction,
): { state: GameState; events: GameEvent[] } {
  if (state.phase === 'GAME_OVER') {
    throw new Error('Game is already over');
  }

  const next = cloneState(state);
  const events: GameEvent[] = [];
  const player = next.players[next.currentPlayerIndex];

  switch (action.type) {
    case 'PLACE_SETUP_SETTLEMENT': {
      if (next.phase !== 'SETUP_SETTLEMENT') {
        throw new Error(`Cannot place setup settlement in phase ${next.phase}`);
      }
      if (!isValidSettlementVertex(next, player.id, action.vertexId, true)) {
        throw new Error(`Invalid setup settlement vertex ${action.vertexId}`);
      }
      const vertex = next.board.vertices[action.vertexId];
      vertex.building = { playerId: player.id, kind: 'settlement' };
      player.remainingPieces.settlement -= 1;
      if (vertex.harbor !== null && !player.ownedHarbors.includes(vertex.harbor)) {
        player.ownedHarbors.push(vertex.harbor);
      }

      events.push({
        type: 'BUILDING_PLACED',
        playerId: player.id,
        kind: 'settlement',
        vertexId: action.vertexId,
        isSetup: true,
      });

      // Record home island(s) during setup (S2 Four Islands & New World)
      if (isSeafarersMode(next)) {
        if (!player.homeIslandIds) player.homeIslandIds = [];
        for (const hid of vertex.hexIds) {
          const h = next.board.hexes[hid];
          if (h.islandId != null && !player.homeIslandIds.includes(h.islandId)) {
            player.homeIslandIds.push(h.islandId);
          }
        }
      }

      // Starting resources: Round 2 normally, OR Round 3 ONLY in Scenario 6 (Cloth for Catan)
      const metaForSetup = getScenarioMeta(next);
      const grantSetupResources =
        metaForSetup?.setupRounds === 3
          ? next.setupStepIndex >= next.players.length * 2
          : next.setupStepIndex >= next.players.length;
      if (grantSetupResources) {
        const distributions: Array<{
          playerId: number;
          hexId: number;
          resource: ResourceType;
          amount: number;
        }> = [];
        let goldCount = 0;
        for (const hexId of vertex.hexIds) {
          const hex = next.board.hexes[hexId];
          if (hex.terrain === 'desert' || hex.terrain === 'sea' || hex.terrain === 'fog' || hex.noProduction) continue;
          if (hex.terrain === 'gold') {
            goldCount += 1;
            continue;
          }
          const res = hex.terrain;
          if (next.bank[res] >= 1) {
            next.bank[res] -= 1;
            player.resources[res] += 1;
            distributions.push({ playerId: player.id, hexId, resource: res, amount: 1 });
          }
        }
        if (distributions.length > 0) {
          events.push({ type: 'RESOURCES_DISTRIBUTED', distributions });
        }
        if (goldCount > 0 && getTotalResourceCount(next.bank) > 0) {
          if (!next.pendingGoldPicks) next.pendingGoldPicks = {};
          next.pendingGoldPicks[player.id] =
            (next.pendingGoldPicks[player.id] ?? 0) +
            Math.min(goldCount, getTotalResourceCount(next.bank));
        }
      }

      next.lastSetupSettlementVertexId = action.vertexId;
      next.phase = 'SETUP_ROAD';
      break;
    }

    case 'PLACE_SETUP_ROAD':
    case 'PLACE_SETUP_SHIP': {
      if (next.phase !== 'SETUP_ROAD') {
        throw new Error(`Cannot place setup ${action.type} in phase ${next.phase}`);
      }
      const isShip = action.type === 'PLACE_SETUP_SHIP';
      if (next.lastSetupSettlementVertexId === null) {
        throw new Error('No setup settlement placed');
      }
      if (isShip) {
        if (!isValidShipEdge(next, player.id, action.edgeId, next.lastSetupSettlementVertexId)) {
          throw new Error(`Invalid setup ship edge ${action.edgeId}`);
        }
        next.board.edges[action.edgeId].shipPlayerId = player.id;
        next.board.edges[action.edgeId].shipBuiltTurn = 0;
        player.remainingPieces.ship = (player.remainingPieces.ship ?? 15) - 1;
      } else {
        if (!isValidRoadEdge(next, player.id, action.edgeId, next.lastSetupSettlementVertexId)) {
          throw new Error(`Invalid setup road edge ${action.edgeId}`);
        }
        next.board.edges[action.edgeId].roadPlayerId = player.id;
      }
      if (!isShip) {
        player.remainingPieces.road -= 1;
      }
      next.longestRoadLengths[player.id] = computeLongestRoadLength(next, player.id);

      events.push({
        type: 'BUILDING_PLACED',
        playerId: player.id,
        kind: isShip ? 'ship' : 'road',
        edgeId: action.edgeId,
        isSetup: true,
      });

      // Reveal fog in S3 if setup ship/road points toward fog!
      if (isSeafarersMode(next)) {
        revealAdjacentFogForEdge(next, player.id, action.edgeId, events);
      }

      next.setupStepIndex += 1;
      next.lastSetupSettlementVertexId = null;

      const totalSetupSteps = next.players.length * (getScenarioMeta(next)?.setupRounds ?? 2);
      if (next.setupStepIndex < totalSetupSteps) {
        next.currentPlayerIndex = getSetupPlayerIndex(next.setupStepIndex, getTurnOrder(next));
        next.phase = 'SETUP_SETTLEMENT';
      } else {
        const order = getTurnOrder(next);
        next.currentPlayerIndex = order[0];
        next.turnNumber = 1;
        // If any player owed a starting gold pick (round 2/3 settlement touching gold or fog reveal), resolve before turn 1 roll
        if (getPendingGoldPlayerIds(next).length > 0 && getTotalResourceCount(next.bank) > 0) {
          next.goldReturnPhase = 'PRE_ROLL';
          next.phase = 'GOLD_PICK';
        } else {
          next.pendingGoldPicks = {};
          next.phase = 'PRE_ROLL';
        }
        if (isPairedTurnMode(next)) {
          next.primaryPlayerIndex = order[0];
          next.secondaryPlayerIndex = order[3 % order.length];
          next.pairedTurnStage = 'FIRST';
        }
      }
      break;
    }

    case 'ROLL_DICE': {
      if (next.phase !== 'PRE_ROLL') {
        throw new Error(`Cannot roll dice in phase ${next.phase}`);
      }
      const rng = createRng(next.rngState);
      const d1 = rng.nextInt(6) + 1;
      const d2 = rng.nextInt(6) + 1;
      next.rngState = rng.getState();

      const sum = d1 + d2;
      next.diceRoll = [d1, d2];
      events.push({
        type: 'DICE_ROLLED',
        playerId: player.id,
        d1,
        d2,
        sum,
        turnNumber: next.turnNumber,
      });

      // S7: Pirate Fleet moves and raids BEFORE production / 7 handling!
      let raidGoldAdded = false;
      if (getScenarioId(next) === 'pirate_islands') {
        const raid = executePirateFleetMoveAndRaids(next, d1, d2, events);
        raidGoldAdded = raid.goldPicksAdded;
      }

      if (sum === 7) {
        const pending: number[] = [];
        const order = getTurnOrder(next);
        const startPos = Math.max(0, order.indexOf(next.currentPlayerIndex));
        for (let offset = 0; offset < order.length; offset++) {
          const idx = order[(startPos + offset) % order.length];
          const p = next.players[idx];
          if (getTotalResourceCount(p.resources) > 7) {
            pending.push(p.id);
          }
        }
        next.pendingDiscardPlayerIds = pending;
        next.robberReturnPhase = 'MAIN';

        if (getScenarioId(next) === 'pirate_islands') {
          // No robber move on 7 in S7: discard -> steal 1 from any opponent -> MAIN
          if (pending.length > 0) {
            next.activeStealTarget = 'seven_any';
            next.phase = 'DISCARD';
          } else {
            const hasVictim = next.players.some(
              (p) => p.id !== player.id && getTotalResourceCount(p.resources) > 0,
            );
            if (hasVictim) {
              next.activeStealTarget = 'seven_any';
              next.phase = 'STEAL';
            } else {
              next.phase = raidGoldAdded && getPendingGoldPlayerIds(next).length > 0 ? 'GOLD_PICK' : 'MAIN';
              if (next.phase === 'GOLD_PICK') next.goldReturnPhase = 'MAIN';
            }
          }
        } else {
          next.activeStealTarget = 'robber';
          next.phase = pending.length > 0 ? 'DISCARD' : 'MOVE_ROBBER';
        }
      } else {
        // Compute owed amounts per resource per player and per hex
        const owedByResource: Record<
          ResourceType,
          Array<{ playerId: number; hexId: number; amount: number }>
        > = {
          lumber: [],
          brick: [],
          wool: [],
          grain: [],
          ore: [],
        };
        const owedGoldByPlayer = new Map<number, number>();

        for (const hex of next.board.hexes) {
          if (
            hex.number !== sum ||
            hex.id === next.robberHexId ||
            hex.terrain === 'desert' ||
            hex.terrain === 'sea' ||
            hex.terrain === 'fog' ||
            hex.noProduction
          ) {
            continue;
          }
          if (hex.terrain === 'gold') {
            for (const vid of hex.vertexIds) {
              const b = next.board.vertices[vid].building;
              if (!b) continue;
              const amt = b.kind === 'city' ? 2 : 1;
              owedGoldByPlayer.set(b.playerId, (owedGoldByPlayer.get(b.playerId) ?? 0) + amt);
            }
            continue;
          }
          const res = hex.terrain;
          for (const vid of hex.vertexIds) {
            const b = next.board.vertices[vid].building;
            if (!b) continue;
            owedByResource[res].push({
              playerId: b.playerId,
              hexId: hex.id,
              amount: b.kind === 'city' ? 2 : 1,
            });
          }
        }

        const distributions: Array<{
          playerId: number;
          hexId: number;
          resource: ResourceType;
          amount: number;
        }> = [];

        for (const res of RESOURCE_TYPES) {
          const entries = owedByResource[res];
          if (entries.length === 0) continue;

          const totalOwed = entries.reduce((acc, e) => acc + e.amount, 0);
          const recipientIds = new Set(entries.map((e) => e.playerId));

          if (next.bank[res] >= totalOwed) {
            for (const entry of entries) {
              next.bank[res] -= entry.amount;
              next.players[entry.playerId].resources[res] += entry.amount;
              distributions.push({
                playerId: entry.playerId,
                hexId: entry.hexId,
                resource: res,
                amount: entry.amount,
              });
            }
          } else if (recipientIds.size === 1 && next.bank[res] > 0) {
            // Single recipient gets whatever remains in the bank
            let available = next.bank[res];
            next.bank[res] = 0;
            for (const entry of entries) {
              if (available <= 0) break;
              const grant = Math.min(available, entry.amount);
              available -= grant;
              next.players[entry.playerId].resources[res] += grant;
              distributions.push({
                playerId: entry.playerId,
                hexId: entry.hexId,
                resource: res,
                amount: grant,
              });
            }
          }
          // If >=2 recipients and bank[res] < totalOwed: nobody receives this resource
        }

        if (distributions.length > 0) {
          events.push({ type: 'RESOURCES_DISTRIBUTED', distributions });
        }

        // S6: Native villages produce cloth tokens when their number is rolled
        if (getScenarioId(next) === 'cloth_for_catan') {
          for (const v of next.board.vertices) {
            const nv = v.nativeVillage;
            if (!nv || nv.number !== sum || nv.clothRemaining <= 0) continue;
            for (const pid of nv.connectedPlayerIds) {
              if (nv.clothRemaining > 0) {
                nv.clothRemaining -= 1;
                next.players[pid].clothCount = (next.players[pid].clothCount ?? 0) + 1;
                events.push({
                  type: 'CLOTH_GAINED',
                  playerId: pid,
                  vertexId: v.id,
                  amount: 1,
                  reason: 'roll',
                });
              } else if ((next.board.clothReserve ?? 0) > 0) {
                next.board.clothReserve = (next.board.clothReserve ?? 0) - 1;
                next.players[pid].clothCount = (next.players[pid].clothCount ?? 0) + 1;
                events.push({
                  type: 'CLOTH_GAINED',
                  playerId: pid,
                  vertexId: v.id,
                  amount: 1,
                  reason: 'roll',
                });
              }
            }
          }
          const clothWon = checkActivePlayerVictory(next, events);
          if (clothWon) break;
        }

        // Queue gold picks after standard production (so bank counts are final!)
        if (owedGoldByPlayer.size > 0 && getTotalResourceCount(next.bank) > 0) {
          if (!next.pendingGoldPicks) next.pendingGoldPicks = {};
          for (const [pid, amt] of owedGoldByPlayer.entries()) {
            next.pendingGoldPicks[pid] = (next.pendingGoldPicks[pid] ?? 0) + amt;
          }
        }

        if (
          (raidGoldAdded || owedGoldByPlayer.size > 0) &&
          getPendingGoldPlayerIds(next).length > 0 &&
          getTotalResourceCount(next.bank) > 0
        ) {
          next.goldReturnPhase = 'MAIN';
          next.phase = 'GOLD_PICK';
        } else {
          next.pendingGoldPicks = {};
          next.phase = 'MAIN';
        }
      }
      break;
    }

    case 'DISCARD_RESOURCES': {
      if (next.phase !== 'DISCARD') {
        throw new Error(`Cannot discard resources in phase ${next.phase}`);
      }
      if (!next.pendingDiscardPlayerIds.includes(action.playerId)) {
        throw new Error(`Player ${action.playerId} does not need to discard`);
      }
      const discardingPlayer = next.players[action.playerId];
      const totalHand = getTotalResourceCount(discardingPlayer.resources);
      const requiredDiscard = Math.floor(totalHand / 2);

      let discardSum = 0;
      for (const r of RESOURCE_TYPES) {
        const amt = action.resources[r];
        if (!Number.isInteger(amt) || amt < 0 || amt > discardingPlayer.resources[r]) {
          throw new Error(`Invalid discard amount for ${r}: ${amt}`);
        }
        discardSum += amt;
      }
      if (discardSum !== requiredDiscard) {
        throw new Error(
          `Player ${action.playerId} must discard ${requiredDiscard} cards, got ${discardSum}`,
        );
      }

      for (const r of RESOURCE_TYPES) {
        const amt = action.resources[r];
        discardingPlayer.resources[r] -= amt;
        next.bank[r] += amt;
      }

      events.push({
        type: 'CARDS_DISCARDED',
        playerId: action.playerId,
        resources: { ...action.resources },
        count: requiredDiscard,
      });

      next.pendingDiscardPlayerIds = next.pendingDiscardPlayerIds.filter(
        (id) => id !== action.playerId,
      );
      if (next.pendingDiscardPlayerIds.length === 0) {
        if (getScenarioId(next) === 'pirate_islands') {
          const hasVictim = next.players.some(
            (p) => p.id !== player.id && getTotalResourceCount(p.resources) > 0,
          );
          if (hasVictim) {
            next.activeStealTarget = 'seven_any';
            next.phase = 'STEAL';
          } else {
            next.phase = getPendingGoldPlayerIds(next).length > 0 && getTotalResourceCount(next.bank) > 0 ? 'GOLD_PICK' : 'MAIN';
            if (next.phase === 'GOLD_PICK') next.goldReturnPhase = 'MAIN';
          }
        } else {
          next.phase = 'MOVE_ROBBER';
        }
      }
      break;
    }

    case 'PICK_GOLD_RESOURCES': {
      if (next.phase !== 'GOLD_PICK') {
        throw new Error(`Cannot pick gold resources in phase ${next.phase}`);
      }
      const owed = next.pendingGoldPicks?.[action.playerId] ?? 0;
      if (owed <= 0) {
        throw new Error(`Player ${action.playerId} does not owe gold picks`);
      }
      const totalBank = getTotalResourceCount(next.bank);
      const requiredPick = Math.min(owed, totalBank);
      let pickSum = 0;
      for (const r of RESOURCE_TYPES) {
        const amt = action.resources[r];
        if (!Number.isInteger(amt) || amt < 0 || amt > next.bank[r]) {
          throw new Error(`Invalid gold pick amount for ${r}: ${amt}`);
        }
        pickSum += amt;
      }
      if (pickSum !== requiredPick) {
        throw new Error(`Player ${action.playerId} must pick ${requiredPick} resources, got ${pickSum}`);
      }
      const picker = next.players[action.playerId];
      for (const r of RESOURCE_TYPES) {
        const amt = action.resources[r];
        next.bank[r] -= amt;
        picker.resources[r] += amt;
      }
      events.push({
        type: 'GOLD_PICKED',
        playerId: action.playerId,
        resources: { ...action.resources },
        count: requiredPick,
      });
      if (next.pendingGoldPicks) {
        delete next.pendingGoldPicks[action.playerId];
      }
      // If bank ran out or no more pending players, return cleanly
      if (getPendingGoldPlayerIds(next).length === 0 || getTotalResourceCount(next.bank) === 0) {
        next.pendingGoldPicks = {};
        next.phase = next.goldReturnPhase ?? 'MAIN';
      }
      break;
    }

    case 'MOVE_ROBBER': {
      if (next.phase !== 'MOVE_ROBBER') {
        throw new Error(`Cannot move robber in phase ${next.phase}`);
      }
      if (isSeafarersMode(next)) {
        const legal = getLegalRobberHexes(next);
        if (!legal.includes(action.hexId)) {
          throw new Error(`Invalid Seafarers robber hexId ${action.hexId}`);
        }
      } else {
        if (action.hexId < 0 || action.hexId >= next.board.hexes.length) {
          throw new Error(`Invalid hexId ${action.hexId}`);
        }
        if (action.hexId === next.robberHexId) {
          throw new Error('Robber must move to a different hex');
        }
      }

      const fromHexId = next.robberHexId;
      next.robberHexId = action.hexId;
      if (getScenarioId(next) === 'forgotten_tribe' && next.board.desertHexIds?.includes(fromHexId)) {
        next.robberLeftDesert = true;
      }
      next.activeStealTarget = 'robber';
      events.push({
        type: 'ROBBER_MOVED',
        playerId: player.id,
        fromHexId,
        toHexId: action.hexId,
      });

      const victims = getRobberStealVictims(next, player.id, action.hexId);
      if (victims.length === 0) {
        next.phase = next.robberReturnPhase;
      } else if (victims.length === 1) {
        executeSteal(next, player.id, victims[0], events, 'resource');
        next.phase = next.robberReturnPhase;
      } else {
        next.phase = 'STEAL';
      }
      break;
    }

    case 'MOVE_PIRATE': {
      if (next.phase !== 'MOVE_ROBBER') {
        throw new Error(`Cannot move pirate in phase ${next.phase}`);
      }
      const legal = getLegalPirateTargets(next, player.id);
      if (!legal.includes(action.hexId)) {
        throw new Error(`Invalid pirate target ${String(action.hexId)}`);
      }
      const fromHexId = next.pirateHexId ?? null;
      next.pirateHexId = action.hexId;
      next.activeStealTarget = 'pirate';
      events.push({
        type: 'PIRATE_MOVED',
        playerId: player.id,
        fromHexId,
        toHexId: action.hexId,
      });

      const victims = getPirateStealVictims(next, player.id, action.hexId);
      const isClothScenario = getScenarioId(next) === 'cloth_for_catan';
      if (victims.length === 0) {
        next.phase = next.robberReturnPhase;
      } else if (victims.length === 1) {
        const vp = next.players[victims[0]];
        const hasRes = getTotalResourceCount(vp.resources) > 0;
        const hasCloth = isClothScenario && (vp.clothCount ?? 0) > 0;
        if (hasRes && hasCloth) {
          next.phase = 'STEAL'; // Player chooses resource OR cloth
        } else {
          executeSteal(next, player.id, victims[0], events, hasCloth ? 'cloth' : 'resource');
          const wonSteal = checkActivePlayerVictory(next, events);
          if (!wonSteal) next.phase = next.robberReturnPhase;
        }
      } else {
        next.phase = 'STEAL';
      }
      break;
    }

    case 'STEAL_CARD': {
      if (next.phase !== 'STEAL') {
        throw new Error(`Cannot steal card in phase ${next.phase}`);
      }
      const stealMode = next.activeStealTarget ?? 'robber';
      const stealKind = action.stealKind ?? 'resource';
      const victims =
        stealMode === 'seven_any'
          ? next.players
              .filter((p) => p.id !== player.id && getTotalResourceCount(p.resources) > 0)
              .map((p) => p.id)
          : stealMode === 'pirate'
            ? getPirateStealVictims(next, player.id, next.pirateHexId ?? null)
            : getRobberStealVictims(next, player.id, next.robberHexId);
      if (!victims.includes(action.victimId)) {
        throw new Error(`Invalid steal victim ${action.victimId}`);
      }
      executeSteal(next, player.id, action.victimId, events, stealKind);
      const wonAfterSteal = checkActivePlayerVictory(next, events);
      if (!wonAfterSteal) {
        if (getPendingGoldPlayerIds(next).length > 0 && getTotalResourceCount(next.bank) > 0) {
          next.goldReturnPhase = next.robberReturnPhase;
          next.phase = 'GOLD_PICK';
        } else {
          next.phase = next.robberReturnPhase;
        }
      }
      break;
    }

    case 'BUILD_ROAD': {
      const isFree = next.phase === 'ROAD_BUILDING';
      if (next.phase !== 'MAIN' && !isFree) {
        throw new Error(`Cannot build road in phase ${next.phase}`);
      }
      if (player.remainingPieces.road <= 0) {
        throw new Error(`Player ${player.id} has no roads remaining`);
      }
      if (!isFree && !canAfford(player.resources, BUILDING_COSTS.road)) {
        throw new Error(`Player ${player.id} cannot afford a road`);
      }
      if (!isValidRoadEdge(next, player.id, action.edgeId, null)) {
        throw new Error(`Invalid road edge ${action.edgeId}`);
      }

      if (!isFree) {
        payCost(player, next.bank, BUILDING_COSTS.road);
      }
      next.board.edges[action.edgeId].roadPlayerId = player.id;
      player.remainingPieces.road -= 1;

      events.push({
        type: 'BUILDING_PLACED',
        playerId: player.id,
        kind: 'road',
        edgeId: action.edgeId,
        isSetup: false,
      });

      const triggeredGold = isSeafarersMode(next)
        ? revealAdjacentFogForEdge(next, player.id, action.edgeId, events)
        : false;

      updateLongestRoadAndEmit(next, events);
      const won = checkActivePlayerVictory(next, events);

      if (!won && isFree) {
        next.roadBuildingRemaining -= 1;
        const canContinue =
          next.roadBuildingRemaining > 0 &&
          ((player.remainingPieces.road > 0 && getLegalRoadEdges(next, player.id).length > 0) ||
            (isSeafarersMode(next) &&
              (player.remainingPieces.ship ?? 0) > 0 &&
              getLegalShipEdges(next, player.id).length > 0));
        if (!canContinue) {
          next.roadBuildingRemaining = 0;
          next.phase = 'MAIN';
        }
      }
      if (!won && triggeredGold && getPendingGoldPlayerIds(next).length > 0) {
        next.goldReturnPhase = next.phase === 'ROAD_BUILDING' ? 'ROAD_BUILDING' : 'MAIN';
        next.phase = 'GOLD_PICK';
      }
      break;
    }

    case 'BUILD_SHIP': {
      const isFree = next.phase === 'ROAD_BUILDING';
      if (next.phase !== 'MAIN' && !isFree) {
        throw new Error(`Cannot build ship in phase ${next.phase}`);
      }
      if ((player.remainingPieces.ship ?? 0) <= 0) {
        throw new Error(`Player ${player.id} has no ships remaining`);
      }
      if (!isFree && !canAfford(player.resources, BUILDING_COSTS.ship)) {
        throw new Error(`Player ${player.id} cannot afford a ship`);
      }
      if (!isValidShipEdge(next, player.id, action.edgeId, null)) {
        throw new Error(`Invalid ship edge ${action.edgeId}`);
      }

      if (!isFree) {
        payCost(player, next.bank, BUILDING_COSTS.ship);
      }
      next.board.edges[action.edgeId].shipPlayerId = player.id;
      next.board.edges[action.edgeId].shipBuiltTurn = next.turnNumber;
      player.remainingPieces.ship = (player.remainingPieces.ship ?? 15) - 1;

      events.push({
        type: 'BUILDING_PLACED',
        playerId: player.id,
        kind: 'ship',
        edgeId: action.edgeId,
        isSetup: false,
      });

      const triggeredGold = revealAdjacentFogForEdge(next, player.id, action.edgeId, events);
      const { enterPlaceHarbor } = resolveEdgeArrivals(
        next,
        player.id,
        action.edgeId,
        isFree ? 'ROAD_BUILDING' : 'MAIN',
        events,
      );

      updateLongestRoadAndEmit(next, events);
      const won = checkActivePlayerVictory(next, events);

      if (!won && isFree) {
        next.roadBuildingRemaining -= 1;
        const canContinue =
          next.roadBuildingRemaining > 0 &&
          ((player.remainingPieces.road > 0 && getLegalRoadEdges(next, player.id).length > 0) ||
            ((player.remainingPieces.ship ?? 0) > 0 && getLegalShipEdges(next, player.id).length > 0));
        if (!canContinue) {
          next.roadBuildingRemaining = 0;
          next.phase = 'MAIN';
        }
      }
      if (!won && enterPlaceHarbor) {
        next.phase = 'PLACE_HARBOR';
      } else if (!won && triggeredGold && getPendingGoldPlayerIds(next).length > 0) {
        next.goldReturnPhase = next.phase === 'ROAD_BUILDING' ? 'ROAD_BUILDING' : 'MAIN';
        next.phase = 'GOLD_PICK';
      }
      break;
    }

    case 'MOVE_SHIP': {
      if (next.phase !== 'MAIN') {
        throw new Error(`Cannot move ship in phase ${next.phase}`);
      }
      const validTargets = getValidShipMoveTargets(next, player.id, action.fromEdgeId);
      if (!validTargets.includes(action.toEdgeId)) {
        throw new Error(`Invalid ship move ${action.fromEdgeId} -> ${action.toEdgeId}`);
      }
      const fromEdge = next.board.edges[action.fromEdgeId];
      const toEdge = next.board.edges[action.toEdgeId];
      fromEdge.shipPlayerId = null;
      fromEdge.shipBuiltTurn = null;
      toEdge.shipPlayerId = player.id;
      toEdge.shipBuiltTurn = next.turnNumber;
      next.shipMovedThisTurn = true;

      events.push({
        type: 'SHIP_MOVED',
        playerId: player.id,
        fromEdgeId: action.fromEdgeId,
        toEdgeId: action.toEdgeId,
      });

      const triggeredGold = revealAdjacentFogForEdge(next, player.id, action.toEdgeId, events);
      const { enterPlaceHarbor } = resolveEdgeArrivals(next, player.id, action.toEdgeId, 'MAIN', events);

      updateLongestRoadAndEmit(next, events);
      const won = checkActivePlayerVictory(next, events);
      if (!won && enterPlaceHarbor) {
        next.phase = 'PLACE_HARBOR';
      } else if (!won && triggeredGold && getPendingGoldPlayerIds(next).length > 0) {
        next.goldReturnPhase = 'MAIN';
        next.phase = 'GOLD_PICK';
      }
      break;
    }

    case 'PLACE_TRIBE_HARBOR': {
      if (next.phase !== 'PLACE_HARBOR') {
        throw new Error(`Cannot place tribe harbor in phase ${next.phase}`);
      }
      const pid = next.pendingHarborPlayerId ?? player.id;
      const p = next.players[pid];
      if (!p.pendingHarbors || p.pendingHarbors[0] !== action.harborType) {
        throw new Error(`Player ${pid} does not have pending harbor ${action.harborType}`);
      }
      const eligible = getEligibleTribeHarborVertices(next.board, pid);
      if (!eligible.includes(action.vertexId)) {
        throw new Error(`Invalid vertex ${action.vertexId} for tribe harbor`);
      }
      p.pendingHarbors.shift();
      attachTribeHarborToBoard(next.board, action.vertexId, action.harborType);
      if (!p.ownedHarbors.includes(action.harborType)) {
        p.ownedHarbors.push(action.harborType);
      }
      events.push({
        type: 'HARBOR_PLACED',
        playerId: pid,
        vertexId: action.vertexId,
        harborType: action.harborType,
      });
      next.pendingHarborPlayerId = null;
      next.phase = next.pendingHarborReturnPhase ?? 'MAIN';
      break;
    }

    case 'ATTACK_PIRATE_FORTRESS': {
      if (next.phase !== 'MAIN') {
        throw new Error(`Cannot attack pirate fortress in phase ${next.phase}`);
      }
      if (getScenarioId(next) !== 'pirate_islands') {
        throw new Error('Pirate fortresses only exist in Scenario 7');
      }
      if (next.fortressAttackedThisTurn || player.fortressCaptured) {
        throw new Error('Cannot attack pirate fortress again this turn');
      }
      const fortVid = getPlayerFortressVertex(next.board, player.id);
      if (
        fortVid === null ||
        !isPlayerShipLineConnectedToVertex(next.board, player.id, fortVid)
      ) {
        throw new Error('Shipping line has not reached own pirate fortress');
      }
      const fort = next.board.vertices[fortVid].pirateFortress!;
      const rng = createRng(next.rngState);
      const pirateStrength = rng.nextInt(6) + 1;
      next.rngState = rng.getState();

      let playerStrength = 0;
      for (const e of next.board.edges) {
        if (e.shipPlayerId === player.id && e.isWarship) playerStrength += 1;
      }

      let outcome: 'win' | 'loss' | 'tie' = 'tie';
      let lostShips = 0;
      let captured = false;

      if (playerStrength > pirateStrength) {
        outcome = 'win';
        fort.strengthRemaining = Math.max(0, fort.strengthRemaining - 1);
        if (fort.strengthRemaining === 0) {
          captured = true;
          next.board.vertices[fortVid].pirateFortress = null;
          next.board.vertices[fortVid].building = { playerId: player.id, kind: 'settlement' };
          player.fortressCaptured = true;
          // If all active fortresses are captured, Pirate Fleet is destroyed!
          const anyLeft = next.board.vertices.some((v) => v.pirateFortress != null);
          if (anyLeft === false) {
            next.pirateFleetDestroyed = true;
          }
        }
      } else if (playerStrength < pirateStrength) {
        outcome = 'loss';
        lostShips = removeFrontierShips(next, player.id, fortVid, 2);
      } else {
        outcome = 'tie';
        lostShips = removeFrontierShips(next, player.id, fortVid, 1);
      }

      next.fortressAttackedThisTurn = true;
      events.push({
        type: 'FORTRESS_ATTACKED',
        playerId: player.id,
        vertexId: fortVid,
        pirateStrength,
        playerStrength,
        outcome,
        remainingStrength: fort.strengthRemaining,
        captured,
        lostShips,
      });

      const won = checkActivePlayerVictory(next, events);
      if (!won) {
        // Per rules p.22: battle ends the active player's turn immediately!
        const order = getTurnOrder(next);
        const pos = order.indexOf(next.currentPlayerIndex);
        const nextIndex = order[(pos + 1) % order.length];
        next.currentPlayerIndex = nextIndex;
        next.turnNumber += 1;
        next.diceRoll = null;
        next.devCardPlayedThisTurn = false;
        next.roadBuildingRemaining = 0;
        next.shipMovedThisTurn = false;
        next.fortressAttackedThisTurn = false;
        next.phase = 'PRE_ROLL';
        events.push({
          type: 'TURN_ENDED',
          playerId: player.id,
          nextPlayerId: next.players[nextIndex].id,
          turnNumber: next.turnNumber,
        });
        checkActivePlayerVictory(next, events);
      }
      break;
    }

    case 'CLAIM_WONDER': {
      if (next.phase !== 'MAIN') {
        throw new Error(`Cannot claim wonder in phase ${next.phase}`);
      }
      const totalVp = getTotalVP(next, player.id);
      if (!canPlayerClaimWonder(next, player.id, action.wonderId, totalVp)) {
        throw new Error(`Cannot claim wonder ${action.wonderId}`);
      }
      const wonder = next.board.wonders!.find((w) => w.id === action.wonderId)!;
      wonder.claimedBy = player.id;
      events.push({
        type: 'WONDER_CLAIMED',
        playerId: player.id,
        wonderId: action.wonderId,
      });
      break;
    }

    case 'BUILD_WONDER_STAGE': {
      if (next.phase !== 'MAIN') {
        throw new Error(`Cannot build wonder stage in phase ${next.phase}`);
      }
      const wonder = next.board.wonders?.find((w) => w.id === action.wonderId);
      if (!wonder || wonder.claimedBy !== player.id || wonder.stage >= 4) {
        throw new Error(`Player ${player.id} cannot build stage on ${action.wonderId}`);
      }
      const cost = WONDER_STAGE_COSTS[action.wonderId];
      if (!canAfford(player.resources, cost)) {
        throw new Error(`Player ${player.id} cannot afford stage of ${action.wonderId}`);
      }
      payCost(player, next.bank, cost);
      wonder.stage += 1;
      events.push({
        type: 'WONDER_STAGE_BUILT',
        playerId: player.id,
        wonderId: action.wonderId,
        stage: wonder.stage,
      });
      checkActivePlayerVictory(next, events);
      break;
    }

    case 'BUILD_SETTLEMENT': {
      if (next.phase !== 'MAIN') {
        throw new Error(`Cannot build settlement in phase ${next.phase}`);
      }
      if (player.remainingPieces.settlement <= 0) {
        throw new Error(`Player ${player.id} has no settlements remaining`);
      }
      if (!canAfford(player.resources, BUILDING_COSTS.settlement)) {
        throw new Error(`Player ${player.id} cannot afford a settlement`);
      }
      if (!isValidSettlementVertex(next, player.id, action.vertexId, false)) {
        throw new Error(`Invalid settlement vertex ${action.vertexId}`);
      }

      payCost(player, next.bank, BUILDING_COSTS.settlement);
      const vertex = next.board.vertices[action.vertexId];
      vertex.building = { playerId: player.id, kind: 'settlement' };
      player.remainingPieces.settlement -= 1;
      if (vertex.harbor !== null && !player.ownedHarbors.includes(vertex.harbor)) {
        player.ownedHarbors.push(vertex.harbor);
      }

      events.push({
        type: 'BUILDING_PLACED',
        playerId: player.id,
        kind: 'settlement',
        vertexId: action.vertexId,
        isSetup: false,
      });

      // Award foreign island bonus VP tokens (S1/S2/S4 +2, S8/New World +1)
      if (isSeafarersMode(next)) {
        resolveForeignIslandBonus(next, player, action.vertexId, events);
      }

      // Building a settlement may split an opponent's road
      updateLongestRoadAndEmit(next, events);
      const wonAfterSettle = checkActivePlayerVictory(next, events);

      // S5: Auto-place pending tribe harbor if player built a coastal settlement without a harbor
      if (
        !wonAfterSettle &&
        getScenarioId(next) === 'forgotten_tribe' &&
        (player.pendingHarbors?.length ?? 0) > 0 &&
        vertex.harbor === null &&
        isVertexCoastal(next.board, action.vertexId)
      ) {
        const harborType = player.pendingHarbors!.shift()!;
        attachTribeHarborToBoard(next.board, action.vertexId, harborType);
        if (!player.ownedHarbors.includes(harborType)) {
          player.ownedHarbors.push(harborType);
        }
        events.push({
          type: 'HARBOR_PLACED',
          playerId: player.id,
          vertexId: action.vertexId,
          harborType,
        });
      }
      break;
    }

    case 'BUILD_CITY': {
      if (next.phase !== 'MAIN') {
        throw new Error(`Cannot build city in phase ${next.phase}`);
      }
      if (player.remainingPieces.city <= 0) {
        throw new Error(`Player ${player.id} has no cities remaining`);
      }
      if (!canAfford(player.resources, BUILDING_COSTS.city)) {
        throw new Error(`Player ${player.id} cannot afford a city`);
      }
      const vertex = next.board.vertices[action.vertexId];
      if (!vertex || vertex.building?.playerId !== player.id || vertex.building.kind !== 'settlement') {
        throw new Error(`Vertex ${action.vertexId} does not hold player's settlement`);
      }

      payCost(player, next.bank, BUILDING_COSTS.city);
      vertex.building = { playerId: player.id, kind: 'city' };
      player.remainingPieces.city -= 1;
      player.remainingPieces.settlement += 1;

      events.push({
        type: 'BUILDING_PLACED',
        playerId: player.id,
        kind: 'city',
        vertexId: action.vertexId,
        isSetup: false,
      });

      checkActivePlayerVictory(next, events);
      break;
    }

    case 'BUY_DEV_CARD': {
      if (next.phase !== 'MAIN') {
        throw new Error(`Cannot buy dev card in phase ${next.phase}`);
      }
      if (next.devDeck.length === 0) {
        throw new Error('Development card deck is empty');
      }
      if (!canAfford(player.resources, BUILDING_COSTS.dev_card)) {
        throw new Error(`Player ${player.id} cannot afford a dev card`);
      }

      payCost(player, next.bank, BUILDING_COSTS.dev_card);
      const cardType = next.devDeck.pop()!;
      player.devCards.push({ type: cardType, boughtTurn: next.turnNumber });

      events.push({
        type: 'DEV_CARD_BOUGHT',
        playerId: player.id,
        cardType,
      });

      // Buying a VP card can push active player to >= 10 VP immediately
      checkActivePlayerVictory(next, events);
      break;
    }

    case 'PLAY_DEV_CARD': {
      const returnPhase: 'PRE_ROLL' | 'MAIN' =
        next.phase === 'PRE_ROLL' ? 'PRE_ROLL' : 'MAIN';
      const sid = getScenarioId(next);
      const isS7_4pVpKnight =
        action.card === 'victory_point' &&
        sid === 'pirate_islands' &&
        next.players.length >= 4;

      if (action.card === 'knight' || isS7_4pVpKnight) {
        if (next.phase !== 'PRE_ROLL' && next.phase !== 'MAIN') {
          throw new Error(
            `Cannot play ${action.card} in phase ${next.phase}; may only be played on your turn before or after rolling dice`,
          );
        }
      } else if (next.phase !== 'MAIN') {
        throw new Error(`Cannot play ${action.card} in phase ${next.phase}`);
      }

      if (next.devCardPlayedThisTurn) {
        throw new Error('Already played a development card this turn');
      }

      if (isS7_4pVpKnight) {
        const idx = player.devCards.findIndex(
          (c) => c.type === 'victory_point' && c.boughtTurn < next.turnNumber,
        );
        if (idx < 0) throw new Error(`Player ${player.id} has no playable VP card`);
        player.devCards.splice(idx, 1);
      } else if (action.card === 'victory_point') {
        throw new Error('Victory point cards cannot be played outside Scenario 7 (4 players)');
      } else {
        consumePlayableDevCard(player, action.card, next.turnNumber);
      }
      next.devCardPlayedThisTurn = true;

      if (action.card === 'knight' || isS7_4pVpKnight) {
        if (sid === 'pirate_islands') {
          events.push({ type: 'DEV_CARD_PLAYED', playerId: player.id, card: action.card });
          const shipEdgeId = findWarshipCandidateEdge(next, player.id);
          if (shipEdgeId !== null) {
            next.board.edges[shipEdgeId].isWarship = true;
            events.push({
              type: 'WARSHIP_CONVERTED',
              playerId: player.id,
              edgeId: shipEdgeId,
              usedCard: action.card === 'victory_point' ? 'victory_point' : 'knight',
            });
          }
          next.phase = returnPhase;
          break;
        }

        player.playedKnights += 1;
        events.push({ type: 'DEV_CARD_PLAYED', playerId: player.id, card: 'knight' });

        if (
          next.largestArmyEnabled !== false &&
          player.playedKnights >= 3 &&
          player.playedKnights > next.largestArmySize
        ) {
          const prev = next.largestArmyHolder;
          next.largestArmyHolder = player.id;
          next.largestArmySize = player.playedKnights;
          if (prev !== player.id) {
            events.push({
              type: 'AWARD_CHANGED',
              award: 'largest_army',
              previousHolder: prev,
              newHolder: player.id,
              value: player.playedKnights,
            });
          }
        }

        const won = checkActivePlayerVictory(next, events);
        if (!won) {
          next.robberReturnPhase = returnPhase;
          next.phase = 'MOVE_ROBBER';
        }
      } else if (action.card === 'road_building') {
        events.push({ type: 'DEV_CARD_PLAYED', playerId: player.id, card: 'road_building' });
        const legalRoads = getLegalRoadEdges(next, player.id);
        const legalShips = isSeafarersMode(next) ? getLegalShipEdges(next, player.id) : [];
        const totalAvailPieces =
          (legalRoads.length > 0 ? player.remainingPieces.road : 0) +
          (isSeafarersMode(next) && legalShips.length > 0 ? (player.remainingPieces.ship ?? 0) : 0);
        if (totalAvailPieces <= 0) {
          next.roadBuildingRemaining = 0;
          next.phase = 'MAIN';
        } else {
          next.roadBuildingRemaining = Math.min(2, totalAvailPieces);
          next.phase = 'ROAD_BUILDING';
        }
      } else if (action.card === 'year_of_plenty') {
        const { resource1, resource2 } = action;
        const totalBank = getTotalResourceCount(next.bank);
        if (resource2 === null) {
          if (totalBank > 1) {
            throw new Error('Must pick 2 resources for Year of Plenty when bank has >= 2 cards');
          }
          if (totalBank === 1) {
            if (next.bank[resource1] < 1) {
              throw new Error(`Bank does not have ${resource1}`);
            }
            next.bank[resource1] -= 1;
            player.resources[resource1] += 1;
          }
        } else {
          if (resource1 === resource2) {
            if (next.bank[resource1] < 2) {
              throw new Error(`Bank does not have 2 ${resource1}`);
            }
            next.bank[resource1] -= 2;
            player.resources[resource1] += 2;
          } else {
            if (next.bank[resource1] < 1 || next.bank[resource2] < 1) {
              throw new Error(`Bank lacks requested Year of Plenty resources`);
            }
            next.bank[resource1] -= 1;
            next.bank[resource2] -= 1;
            player.resources[resource1] += 1;
            player.resources[resource2] += 1;
          }
        }

        events.push({
          type: 'DEV_CARD_PLAYED',
          playerId: player.id,
          card: 'year_of_plenty',
          resources: [resource1, resource2],
        });
      } else if (action.card === 'monopoly') {
        let totalStolen = 0;
        for (const other of next.players) {
          if (other.id === player.id) continue;
          const amount = other.resources[action.resource];
          if (amount > 0) {
            other.resources[action.resource] = 0;
            player.resources[action.resource] += amount;
            totalStolen += amount;
          }
        }
        events.push({
          type: 'DEV_CARD_PLAYED',
          playerId: player.id,
          card: 'monopoly',
          resource: action.resource,
          stolenFromTotal: totalStolen,
        });
      }
      break;
    }

    case 'MARITIME_TRADE': {
      if (next.phase !== 'MAIN') {
        throw new Error(`Cannot maritime trade in phase ${next.phase}`);
      }
      if (action.give === action.receive) {
        throw new Error('Cannot maritime trade a resource for itself');
      }
      const requiredRate = getPlayerHarborRate(next, player.id, action.give);
      if (action.giveCount !== requiredRate) {
        throw new Error(
          `Expected harbor rate ${requiredRate}:1 for ${action.give}, got ${action.giveCount}`,
        );
      }
      if (player.resources[action.give] < action.giveCount) {
        throw new Error(`Insufficient ${action.give} for maritime trade`);
      }
      if (next.bank[action.receive] < 1) {
        throw new Error(`Bank has no ${action.receive} left`);
      }

      player.resources[action.give] -= action.giveCount;
      next.bank[action.give] += action.giveCount;
      next.bank[action.receive] -= 1;
      player.resources[action.receive] += 1;

      events.push({
        type: 'MARITIME_TRADE_EXECUTED',
        playerId: player.id,
        give: action.give,
        giveCount: action.giveCount,
        receive: action.receive,
      });
      break;
    }

    case 'EXECUTE_TRADE': {
      if (next.phase !== 'MAIN') {
        throw new Error(`Cannot execute domestic trade in phase ${next.phase}`);
      }
      if (isSecondaryPlayerTurn(next)) {
        throw new Error("Domestic trading is not allowed during the second player's adapted turn");
      }
      if (action.partnerId === player.id) {
        throw new Error('Cannot trade with yourself');
      }
      const partner = next.players[action.partnerId];
      if (!partner) {
        throw new Error(`Invalid trade partner ${action.partnerId}`);
      }

      let giveTotal = 0;
      let wantTotal = 0;
      for (const r of RESOURCE_TYPES) {
        const g = action.give[r];
        const w = action.want[r];
        if (!Number.isInteger(g) || g < 0 || !Number.isInteger(w) || w < 0) {
          throw new Error(`Invalid trade quantity for ${r}`);
        }
        if (g > 0 && w > 0) {
          throw new Error(`Duplicate resource ${r} on both sides of trade`);
        }
        if (player.resources[r] < g) {
          throw new Error(`Proposer lacks ${g} ${r}`);
        }
        if (partner.resources[r] < w) {
          throw new Error(`Partner lacks ${w} ${r}`);
        }
        giveTotal += g;
        wantTotal += w;
      }

      if (giveTotal + wantTotal <= 0) {
        throw new Error('At least one side of a trade must be non-empty');
      }

      for (const r of RESOURCE_TYPES) {
        player.resources[r] -= action.give[r];
        partner.resources[r] += action.give[r];
        partner.resources[r] -= action.want[r];
        player.resources[r] += action.want[r];
      }

      events.push({
        type: 'TRADE_EXECUTED',
        proposerId: player.id,
        partnerId: partner.id,
        give: { ...action.give },
        want: { ...action.want },
      });
      break;
    }

    case 'END_TURN': {
      if (next.phase !== 'MAIN') {
        throw new Error(`Cannot end turn in phase ${next.phase}`);
      }
      const prevPlayerId = player.id;
      const order = getTurnOrder(next);

      if (isPairedTurnMode(next)) {
        const stage = next.pairedTurnStage ?? 'FIRST';
        if (stage === 'FIRST') {
          const primaryId = next.primaryPlayerIndex ?? prevPlayerId;
          const secondaryId =
            next.secondaryPlayerIndex ?? order[(order.indexOf(primaryId) + 3) % order.length];
          next.primaryPlayerIndex = primaryId;
          next.secondaryPlayerIndex = secondaryId;
          next.pairedTurnStage = 'SECOND';
          next.currentPlayerIndex = secondaryId;
          next.devCardPlayedThisTurn = false;
          next.roadBuildingRemaining = 0;
          // Player 2 takes an adapted turn immediately in MAIN without rolling dice
          next.phase = 'MAIN';

          events.push({
            type: 'TURN_ENDED',
            playerId: prevPlayerId,
            nextPlayerId: next.players[secondaryId].id,
            turnNumber: next.turnNumber,
            endedStage: 'FIRST',
            nextStage: 'SECOND',
            primaryPlayerId: primaryId,
            secondaryPlayerId: secondaryId,
          });

          checkActivePlayerVictory(next, events);
          break;
        }

        const prevPrimaryId = next.primaryPlayerIndex ?? order[0];
        const prevPrimaryPos = order.indexOf(prevPrimaryId);
        const nextPrimaryPos = ((prevPrimaryPos >= 0 ? prevPrimaryPos : 0) + 1) % order.length;
        const nextPrimary = order[nextPrimaryPos];
        const nextSecondary = order[(nextPrimaryPos + 3) % order.length];
        next.primaryPlayerIndex = nextPrimary;
        next.secondaryPlayerIndex = nextSecondary;
        next.pairedTurnStage = 'FIRST';
        next.currentPlayerIndex = nextPrimary;
        next.turnNumber += 1;
        next.diceRoll = null;
        next.devCardPlayedThisTurn = false;
        next.roadBuildingRemaining = 0;
        next.phase = 'PRE_ROLL';

        events.push({
          type: 'TURN_ENDED',
          playerId: prevPlayerId,
          nextPlayerId: next.players[nextPrimary].id,
          turnNumber: next.turnNumber,
          endedStage: 'SECOND',
          nextStage: 'FIRST',
          primaryPlayerId: nextPrimary,
          secondaryPlayerId: nextSecondary,
        });

        checkActivePlayerVictory(next, events);
        break;
      }

      const pos = order.indexOf(next.currentPlayerIndex);
      const nextIndex = order[(pos + 1) % order.length];
      next.currentPlayerIndex = nextIndex;
      next.turnNumber += 1;
      next.diceRoll = null;
      next.devCardPlayedThisTurn = false;
      next.roadBuildingRemaining = 0;
      next.shipMovedThisTurn = false;
      next.fortressAttackedThisTurn = false;
      next.phase = 'PRE_ROLL';

      events.push({
        type: 'TURN_ENDED',
        playerId: prevPlayerId,
        nextPlayerId: next.players[nextIndex].id,
        turnNumber: next.turnNumber,
      });

      // If the new active player already has >= 10 VP (e.g. inherited Longest Road on opponent's turn),
      // they win immediately upon starting their turn!
      checkActivePlayerVictory(next, events);
      break;
    }
  }

  next.eventHistory.push(...events);
  return { state: next, events };
}
