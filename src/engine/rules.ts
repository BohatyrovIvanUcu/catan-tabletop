import { generateBoard } from './boardGen.ts';
import { computeLongestRoadLength, recomputeLongestRoadAward } from './longestRoad.ts';
import { createRng } from './rng.ts';
import {
  BUILDING_COSTS,
  PIECE_LIMITS,
  RESOURCE_TYPES,
  VP_TO_WIN,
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
        ...Array<DevCardType>(5).fill('victory_point'),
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
      hexes: state.board.hexes,
      harbors: state.board.harbors,
      desertHexId: state.board.desertHexId,
      desertHexIds: state.board.desertHexIds ? [...state.board.desertHexIds] : undefined,
      boardMode: state.board.boardMode,
      vertices: state.board.vertices.map((v) => ({
        ...v,
        building: v.building ? { ...v.building } : null,
      })),
      edges: state.board.edges.map((e) => ({ ...e })),
    },
    players: state.players.map((p) => ({
      ...p,
      resources: { ...p.resources },
      devCards: p.devCards.map((c) => ({ ...c })),
      remainingPieces: { ...p.remainingPieces },
      ownedHarbors: [...p.ownedHarbors],
    })),
    diceRoll: state.diceRoll ? [state.diceRoll[0], state.diceRoll[1]] : null,
    devDeck: [...state.devDeck],
    bank: { ...state.bank },
    longestRoadLengths: [...state.longestRoadLengths],
    pendingDiscardPlayerIds: [...state.pendingDiscardPlayerIds],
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
  const pos = setupStepIndex < n ? setupStepIndex : 2 * n - 1 - setupStepIndex;
  return order[pos];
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
  if (state.longestRoadHolder === playerId) vp += 2;
  if (state.largestArmyHolder === playerId) vp += 2;
  return vp;
}

export function getTotalVP(state: GameState, playerId: number): number {
  const player = state.players[playerId];
  const vpCards = player.devCards.filter((c) => c.type === 'victory_point').length;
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

  // Distance rule: no adjacent vertex may have any building
  for (const adjId of vertex.adjacentVertexIds) {
    if (state.board.vertices[adjId].building !== null) {
      return false;
    }
  }

  if (isSetup) {
    return true;
  }

  // Main phase requires connection to player's own road
  return vertex.edgeIds.some((eid) => state.board.edges[eid].roadPlayerId === playerId);
}

export function isValidRoadEdge(
  state: GameState,
  playerId: number,
  edgeId: number,
  setupVertexId: number | null = null,
): boolean {
  const edge = state.board.edges[edgeId];
  if (!edge || edge.roadPlayerId !== null) return false;

  if (setupVertexId !== null) {
    return edge.vertexIds[0] === setupVertexId || edge.vertexIds[1] === setupVertexId;
  }

  for (const vid of edge.vertexIds) {
    const vertex = state.board.vertices[vid];
    if (vertex.building?.playerId === playerId) {
      return true;
    }
    // Can extend from an existing own road only if the vertex is NOT blocked by an opponent's building
    if (vertex.building === null) {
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
  if (boardMode === 'base' && playerCount !== 3 && playerCount !== 4) {
    throw new Error(`Base Catan requires 3 or 4 players, got ${playerCount}`);
  }
  if (boardMode === 'expansion_5_6' && playerCount !== 5 && playerCount !== 6) {
    throw new Error(`Catan 5-6 Extension requires 5 or 6 players, got ${playerCount}`);
  }

  const board = generateBoard(config.mapPreset, config.seed, boardMode);
  const { deck, nextRngState } = createShuffledDevDeck(config.rngSeed ?? config.seed, boardMode);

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
  const players: PlayerState[] = config.players.map((p, id) => ({
    id,
    name: p.name,
    color: p.color,
    isHuman: p.isHuman,
    difficulty: p.difficulty,
    resources: createEmptyBundle(),
    devCards: [],
    playedKnights: 0,
    remainingPieces: { ...PIECE_LIMITS },
    ownedHarbors: [],
  }));

  return {
    config: {
      ...config,
      boardMode,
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
    eventHistory: [
      {
        type: 'GAME_STARTED',
        mapPreset: config.mapPreset,
        seed: config.seed,
        playerCount: players.length,
        boardMode,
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
      }
      return actions;
    }

    case 'PRE_ROLL': {
      actions.push({ type: 'ROLL_DICE' });
      if (
        !state.devCardPlayedThisTurn &&
        player.devCards.some((c) => c.type === 'knight' && c.boughtTurn < state.turnNumber)
      ) {
        actions.push({ type: 'PLAY_DEV_CARD', card: 'knight' });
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

    case 'MOVE_ROBBER': {
      for (const hex of state.board.hexes) {
        if (hex.id !== state.robberHexId) {
          actions.push({ type: 'MOVE_ROBBER', hexId: hex.id });
        }
      }
      return actions;
    }

    case 'STEAL': {
      const victims = getRobberStealVictims(state, player.id, state.robberHexId);
      for (const victimId of victims) {
        actions.push({ type: 'STEAL_CARD', victimId });
      }
      return actions;
    }

    case 'ROAD_BUILDING': {
      for (const edgeId of getLegalRoadEdges(state, player.id)) {
        actions.push({ type: 'BUILD_ROAD', edgeId });
      }
      return actions;
    }

    case 'MAIN': {
      if (player.remainingPieces.road > 0 && canAfford(player.resources, BUILDING_COSTS.road)) {
        for (const edgeId of getLegalRoadEdges(state, player.id)) {
          actions.push({ type: 'BUILD_ROAD', edgeId });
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

      if (!state.devCardPlayedThisTurn) {
        const playable = new Set(
          player.devCards
            .filter((c) => c.type !== 'victory_point' && c.boughtTurn < state.turnNumber)
            .map((c) => c.type),
        );
        if (playable.has('knight')) {
          actions.push({ type: 'PLAY_DEV_CARD', card: 'knight' });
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
  if (totalVP >= VP_TO_WIN) {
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
): void {
  const victim = next.players[victimId];
  const thief = next.players[thiefId];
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

      // Round 2 grants 1 starting resource from each adjacent productive hex
      if (next.setupStepIndex >= next.players.length) {
        const distributions: Array<{
          playerId: number;
          hexId: number;
          resource: ResourceType;
          amount: number;
        }> = [];
        for (const hexId of vertex.hexIds) {
          const hex = next.board.hexes[hexId];
          if (hex.terrain === 'desert') continue;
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
      }

      next.lastSetupSettlementVertexId = action.vertexId;
      next.phase = 'SETUP_ROAD';
      break;
    }

    case 'PLACE_SETUP_ROAD': {
      if (next.phase !== 'SETUP_ROAD') {
        throw new Error(`Cannot place setup road in phase ${next.phase}`);
      }
      if (
        next.lastSetupSettlementVertexId === null ||
        !isValidRoadEdge(next, player.id, action.edgeId, next.lastSetupSettlementVertexId)
      ) {
        throw new Error(`Invalid setup road edge ${action.edgeId}`);
      }
      next.board.edges[action.edgeId].roadPlayerId = player.id;
      player.remainingPieces.road -= 1;
      next.longestRoadLengths[player.id] = computeLongestRoadLength(next, player.id);

      events.push({
        type: 'BUILDING_PLACED',
        playerId: player.id,
        kind: 'road',
        edgeId: action.edgeId,
        isSetup: true,
      });

      next.setupStepIndex += 1;
      next.lastSetupSettlementVertexId = null;

      if (next.setupStepIndex < next.players.length * 2) {
        next.currentPlayerIndex = getSetupPlayerIndex(next.setupStepIndex, getTurnOrder(next));
        next.phase = 'SETUP_SETTLEMENT';
      } else {
        const order = getTurnOrder(next);
        next.currentPlayerIndex = order[0];
        next.turnNumber = 1;
        next.phase = 'PRE_ROLL';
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
        next.phase = pending.length > 0 ? 'DISCARD' : 'MOVE_ROBBER';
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

        for (const hex of next.board.hexes) {
          if (hex.number !== sum || hex.id === next.robberHexId || hex.terrain === 'desert') {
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

        next.phase = 'MAIN';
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
        next.phase = 'MOVE_ROBBER';
      }
      break;
    }

    case 'MOVE_ROBBER': {
      if (next.phase !== 'MOVE_ROBBER') {
        throw new Error(`Cannot move robber in phase ${next.phase}`);
      }
      if (action.hexId < 0 || action.hexId >= next.board.hexes.length) {
        throw new Error(`Invalid hexId ${action.hexId}`);
      }
      if (action.hexId === next.robberHexId) {
        throw new Error('Robber must move to a different hex');
      }

      const fromHexId = next.robberHexId;
      next.robberHexId = action.hexId;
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
        executeSteal(next, player.id, victims[0], events);
        next.phase = next.robberReturnPhase;
      } else {
        next.phase = 'STEAL';
      }
      break;
    }

    case 'STEAL_CARD': {
      if (next.phase !== 'STEAL') {
        throw new Error(`Cannot steal card in phase ${next.phase}`);
      }
      const victims = getRobberStealVictims(next, player.id, next.robberHexId);
      if (!victims.includes(action.victimId)) {
        throw new Error(`Invalid steal victim ${action.victimId}`);
      }
      executeSteal(next, player.id, action.victimId, events);
      next.phase = next.robberReturnPhase;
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

      updateLongestRoadAndEmit(next, events);
      const won = checkActivePlayerVictory(next, events);

      if (!won && isFree) {
        next.roadBuildingRemaining -= 1;
        if (
          next.roadBuildingRemaining <= 0 ||
          player.remainingPieces.road <= 0 ||
          getLegalRoadEdges(next, player.id).length === 0
        ) {
          next.roadBuildingRemaining = 0;
          next.phase = 'MAIN';
        }
      }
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

      // Building a settlement may split an opponent's road
      updateLongestRoadAndEmit(next, events);
      checkActivePlayerVictory(next, events);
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
      if (action.card === 'knight') {
        if (next.phase !== 'PRE_ROLL' && next.phase !== 'MAIN') {
          throw new Error(
            `Cannot play knight in phase ${next.phase}; knight may only be played on your turn before or after rolling dice`,
          );
        }
      } else if (next.phase !== 'MAIN') {
        throw new Error(`Cannot play ${action.card} in phase ${next.phase}`);
      }

      if (next.devCardPlayedThisTurn) {
        throw new Error('Already played a development card this turn');
      }

      consumePlayableDevCard(player, action.card, next.turnNumber);
      next.devCardPlayedThisTurn = true;

      if (action.card === 'knight') {
        player.playedKnights += 1;
        events.push({ type: 'DEV_CARD_PLAYED', playerId: player.id, card: 'knight' });

        if (player.playedKnights >= 3 && player.playedKnights > next.largestArmySize) {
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
        const legalEdges = getLegalRoadEdges(next, player.id);
        if (player.remainingPieces.road <= 0 || legalEdges.length === 0) {
          next.roadBuildingRemaining = 0;
          next.phase = 'MAIN';
        } else {
          next.roadBuildingRemaining = Math.min(2, player.remainingPieces.road);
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
