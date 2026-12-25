import { getBoardMode, getTotalResourceCount, getVisibleVP } from './rules.ts';
import type {
  GameEvent,
  GameState,
  PlayerState,
  PublicGameView,
  PublicOpponentView,
} from './types.ts';

const RECENT_PUBLIC_EVENT_LIMIT = 120;

function clonePlayer(player: PlayerState): PlayerState {
  return {
    ...player,
    resources: { ...player.resources },
    devCards: player.devCards.map((c) => ({ ...c })),
    remainingPieces: { ...player.remainingPieces },
    ownedHarbors: [...player.ownedHarbors],
  };
}

export function sanitizeEvent(event: GameEvent, viewerId: number): GameEvent {
  switch (event.type) {
    case 'GAME_STARTED':
      return {
        type: 'GAME_STARTED',
        mapPreset: event.mapPreset,
        seed: 0,
        playerCount: event.playerCount,
        ...(event.boardMode !== undefined ? { boardMode: event.boardMode } : {}),
      };

    case 'CARD_STOLEN': {
      if (event.thiefId === viewerId || event.victimId === viewerId) {
        return { ...event };
      }
      return {
        type: 'CARD_STOLEN',
        thiefId: event.thiefId,
        victimId: event.victimId,
      };
    }

    case 'DEV_CARD_BOUGHT': {
      if (event.playerId === viewerId) {
        return { ...event };
      }
      return {
        type: 'DEV_CARD_BOUGHT',
        playerId: event.playerId,
      };
    }

    case 'RESOURCES_DISTRIBUTED':
      return {
        type: 'RESOURCES_DISTRIBUTED',
        distributions: event.distributions.map((d) => ({ ...d })),
      };

    case 'TRADE_EXECUTED':
      return {
        ...event,
        give: { ...event.give },
        want: { ...event.want },
      };

    case 'CARDS_DISCARDED':
      return {
        ...event,
        resources: { ...event.resources },
      };

    case 'DEV_CARD_PLAYED':
      return event.resources
        ? { ...event, resources: [event.resources[0], event.resources[1]] }
        : { ...event };

    default:
      return { ...event };
  }
}

/**
 * Builds a fair, sanitized PublicGameView for `viewerId`.
 * Strictly strips opponents' hidden resource hands and unrevealed VP dev cards,
 * and redacts private event fields (`CARD_STOLEN.resource`, `DEV_CARD_BOUGHT.cardType`)
 * when `viewerId` is not an authorized participant.
 */
export function buildPublicView(state: GameState, viewerId: number): PublicGameView {
  const selfPlayer = state.players[viewerId];
  if (!selfPlayer) {
    throw new Error(`Invalid viewerId ${viewerId}`);
  }

  const opponents: PublicOpponentView[] = [];
  for (const p of state.players) {
    if (p.id === viewerId) continue;
    opponents.push({
      id: p.id,
      name: p.name,
      color: p.color,
      isHuman: p.isHuman,
      difficulty: p.difficulty,
      cardCount: getTotalResourceCount(p.resources),
      devCardCount: p.devCards.length,
      playedKnights: p.playedKnights,
      visibleVP: getVisibleVP(state, p.id),
      longestRoadLength: state.longestRoadLengths[p.id] ?? 0,
      remainingPieces: { ...p.remainingPieces },
      ownedHarbors: [...p.ownedHarbors],
    });
  }

  const startIdx = Math.max(0, state.eventHistory.length - RECENT_PUBLIC_EVENT_LIMIT);
  const recentPublicEvents: GameEvent[] = [];
  for (let i = startIdx; i < state.eventHistory.length; i++) {
    recentPublicEvents.push(sanitizeEvent(state.eventHistory[i], viewerId));
  }

  return {
    viewerId,
    self: clonePlayer(selfPlayer),
    opponents,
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
    phase: state.phase,
    currentPlayerIndex: state.currentPlayerIndex,
    turnNumber: state.turnNumber,
    diceRoll: state.diceRoll ? [state.diceRoll[0], state.diceRoll[1]] : null,
    robberHexId: state.robberHexId,
    devDeckCount: state.devDeck.length,
    bank: { ...state.bank },
    longestRoadHolder: state.longestRoadHolder,
    longestRoadLength: state.longestRoadLength,
    largestArmyHolder: state.largestArmyHolder,
    largestArmySize: state.largestArmySize,
    winnerId: state.winnerId,
    pendingDiscardPlayerIds: [...state.pendingDiscardPlayerIds],
    roadBuildingRemaining: state.roadBuildingRemaining,
    devCardPlayedThisTurn: state.devCardPlayedThisTurn,
    recentPublicEvents,
    boardMode: getBoardMode(state),
    pairedTurnStage: state.pairedTurnStage,
    primaryPlayerIndex: state.primaryPlayerIndex,
    secondaryPlayerIndex: state.secondaryPlayerIndex,
  };
}
