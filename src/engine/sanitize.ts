import { sanitizeEvent } from './publicView.ts';
import { getTotalResourceCount } from './rules.ts';
import type { GameState, PlayerState, ResourceBundle } from './types.ts';

function zeroBundle(): ResourceBundle {
  return { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
}

function sanitizePlayer(
  player: PlayerState,
  viewerId: number,
  revealAll: boolean,
): PlayerState {
  if (revealAll || player.id === viewerId) {
    return {
      ...player,
      resources: { ...player.resources },
      devCards: player.devCards.map((c) => ({ ...c })),
      remainingPieces: { ...player.remainingPieces },
      ownedHarbors: [...player.ownedHarbors],
      publicResourceCount: getTotalResourceCount(player.resources),
      publicDevCardCount: player.devCards.length,
    };
  }

  return {
    ...player,
    resources: zeroBundle(),
    devCards: [],
    remainingPieces: { ...player.remainingPieces },
    ownedHarbors: [...player.ownedHarbors],
    publicResourceCount: getTotalResourceCount(player.resources),
    publicDevCardCount: player.devCards.length,
  };
}

/**
 * Produces a network-safe GameState snapshot tailored to `viewerId`.
 * Strips `rngState`, `devDeck` card order, unauthorized private event fields,
 * and (while the match is active) opponents' resource hands and unrevealed devCards.
 */
export function sanitizeGameStateForViewer(
  state: GameState,
  viewerId: number,
): GameState {
  const revealAll = state.phase === 'GAME_OVER';

  return {
    ...state,
    config: {
      mapPreset: state.config.mapPreset,
      boardMode: state.config.boardMode,
      seed: 0,
      rollForTurnOrder: state.config.rollForTurnOrder,
      players: state.config.players.map((p) => ({ ...p })),
    },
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
    players: state.players.map((p) => sanitizePlayer(p, viewerId, revealAll)),
    diceRoll: state.diceRoll ? [state.diceRoll[0], state.diceRoll[1]] : null,
    devDeck: [],
    devDeckCount: state.devDeck.length,
    bank: { ...state.bank },
    longestRoadLengths: [...state.longestRoadLengths],
    pendingDiscardPlayerIds: [...state.pendingDiscardPlayerIds],
    rngState: 0,
    eventHistory: state.eventHistory.map((ev) => sanitizeEvent(ev, viewerId)),
    turnOrder: state.turnOrder ? [...state.turnOrder] : undefined,
    turnOrderRolls: state.turnOrderRolls
      ? state.turnOrderRolls.map((r) => ({ ...r }))
      : undefined,
    pairedTurnStage: state.pairedTurnStage,
    primaryPlayerIndex: state.primaryPlayerIndex,
    secondaryPlayerIndex: state.secondaryPlayerIndex,
  };
}
