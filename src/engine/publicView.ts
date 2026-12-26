import { getBoardMode, getTotalResourceCount, getVisibleVP } from './rules.ts';
import {
  isSeafarersBoardMode,
  type GameEvent,
  type GameState,
  type PlayerState,
  type PublicGameView,
  type PublicOpponentView,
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
        ...(event.seafarers !== undefined ? { seafarers: { ...event.seafarers } } : {}),
      };

    case 'CARD_STOLEN': {
      if (event.thiefId === viewerId || event.victimId === viewerId) {
        return { ...event };
      }
      return {
        type: 'CARD_STOLEN',
        thiefId: event.thiefId,
        victimId: event.victimId,
        ...(event.stealKind ? { stealKind: event.stealKind } : {}),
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

    case 'TRIBE_GIFT_CLAIMED': {
      if (event.playerId === viewerId || event.kind !== 'dev_card') {
        return { ...event };
      }
      return {
        type: 'TRIBE_GIFT_CLAIMED',
        playerId: event.playerId,
        vertexId: event.vertexId,
        kind: 'dev_card',
      };
    }

    case 'PIRATE_RAID': {
      if (event.playerId === viewerId) {
        return {
          ...event,
          ...(event.lostResources ? { lostResources: { ...event.lostResources } } : {}),
        };
      }
      return {
        type: 'PIRATE_RAID',
        playerId: event.playerId,
        pirateStrength: event.pirateStrength,
        playerStrength: event.playerStrength,
        outcome: event.outcome,
        ...(event.lostCount !== undefined ? { lostCount: event.lostCount } : {}),
      };
    }

    case 'GOLD_PICKED':
      return {
        ...event,
        resources: { ...event.resources },
      };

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
    const ownedWonder = state.board.wonders?.find((w) => w.claimedBy === p.id) ?? null;
    const fortV = state.board.vertices.find((v) => v.pirateFortress?.ownerPlayerId === p.id);
    let warshipCount = 0;
    for (const e of state.board.edges) {
      if (e.shipPlayerId === p.id && e.isWarship) warshipCount += 1;
    }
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
      ...(p.bonusVp !== undefined ? { bonusVp: p.bonusVp } : {}),
      ...(p.clothCount !== undefined ? { clothCount: p.clothCount } : {}),
      ...(isSeafarersBoardMode(state.config.boardMode) ? { warshipCount } : {}),
      ...(ownedWonder ? { wonderId: ownedWonder.id, wonderStage: ownedWonder.stage } : {}),
      ...(fortV?.pirateFortress ? { fortressStrengthRemaining: fortV.pirateFortress.strengthRemaining } : {}),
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
      hexes: state.board.hexes.map((h) => {
        if (h.terrain === 'fog') {
          const { hiddenTerrain: _hidden, ...rest } = h;
          return { ...rest };
        }
        return { ...h };
      }),
      harbors: state.board.harbors.map((h) => ({ ...h })),
      desertHexId: state.board.desertHexId,
      desertHexIds: state.board.desertHexIds ? [...state.board.desertHexIds] : undefined,
      boardMode: state.board.boardMode,
      frameSize: state.board.frameSize,
      scenarioId: state.board.scenarioId,
      pirateStartHexId: state.board.pirateStartHexId,
      pirateFrameAnchor: state.board.pirateFrameAnchor ? [...state.board.pirateFrameAnchor] : undefined,
      piratePatrolHexIds: state.board.piratePatrolHexIds ? [...state.board.piratePatrolHexIds] : undefined,
      pirateSafeHexIds: state.board.pirateSafeHexIds ? [...state.board.pirateSafeHexIds] : undefined,
      fogNumberDeck: state.board.fogNumberDeck ? [] : undefined,
      fogNumberDeckCount: state.board.fogNumberDeckCount ?? state.board.fogNumberDeck?.length,
      clothReserve: state.board.clothReserve,
      wonders: state.board.wonders ? state.board.wonders.map((w) => ({ ...w })) : undefined,
      vertices: state.board.vertices.map((v) => ({
        ...v,
        building: v.building ? { ...v.building } : null,
        tribeGift: v.tribeGift
          ? v.tribeGift.claimedBy === null && v.tribeGift.kind === 'dev_card'
            ? { kind: 'dev_card', claimedBy: null }
            : { ...v.tribeGift }
          : v.tribeGift,
        nativeVillage: v.nativeVillage
          ? { ...v.nativeVillage, connectedPlayerIds: [...v.nativeVillage.connectedPlayerIds] }
          : v.nativeVillage,
        pirateFortress: v.pirateFortress ? { ...v.pirateFortress } : v.pirateFortress,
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
    seafarers: state.config.seafarers ? { ...state.config.seafarers } : undefined,
    vpToWin: state.vpToWin,
    pirateHexId: state.pirateHexId,
    hasRobber: state.hasRobber,
    hasPirate: state.hasPirate,
    longestRoadEnabled: state.longestRoadEnabled,
    largestArmyEnabled: state.largestArmyEnabled,
    shipMovedThisTurn: state.shipMovedThisTurn,
    pendingGoldPicks: state.pendingGoldPicks ? { ...state.pendingGoldPicks } : undefined,
    activeStealTarget: state.activeStealTarget,
    fortressAttackedThisTurn: state.fortressAttackedThisTurn,
    pirateFleetDestroyed: state.pirateFleetDestroyed,
    robberLeftDesert: state.robberLeftDesert,
    pairedTurnStage: state.pairedTurnStage,
    primaryPlayerIndex: state.primaryPlayerIndex,
    secondaryPlayerIndex: state.secondaryPlayerIndex,
  };
}
