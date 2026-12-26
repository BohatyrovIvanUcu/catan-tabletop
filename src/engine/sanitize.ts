import { sanitizeEvent } from './publicView.ts';
import { getTotalResourceCount } from './rules.ts';
import type { BoardState, GameState, PlayerState, ResourceBundle } from './types.ts';

function zeroBundle(): ResourceBundle {
  return { lumber: 0, brick: 0, wool: 0, grain: 0, ore: 0 };
}

export function sanitizeBoardForClient(board: BoardState): BoardState {
  return {
    hexes: board.hexes.map((h) => {
      if (h.terrain === 'fog') {
        const { hiddenTerrain: _hidden, ...rest } = h;
        return { ...rest };
      }
      return { ...h };
    }),
    harbors: board.harbors.map((h) => ({ ...h })),
    desertHexId: board.desertHexId,
    desertHexIds: board.desertHexIds ? [...board.desertHexIds] : undefined,
    boardMode: board.boardMode,
    frameSize: board.frameSize,
    scenarioId: board.scenarioId,
    pirateStartHexId: board.pirateStartHexId,
    pirateFrameAnchor: board.pirateFrameAnchor ? [...board.pirateFrameAnchor] : undefined,
    piratePatrolHexIds: board.piratePatrolHexIds ? [...board.piratePatrolHexIds] : undefined,
    pirateSafeHexIds: board.pirateSafeHexIds ? [...board.pirateSafeHexIds] : undefined,
    fogNumberDeck: board.fogNumberDeck ? [] : undefined,
    fogNumberDeckCount: board.fogNumberDeckCount ?? board.fogNumberDeck?.length,
    clothReserve: board.clothReserve,
    wonders: board.wonders ? board.wonders.map((w) => ({ ...w })) : undefined,
    vertices: board.vertices.map((v) => ({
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
    edges: board.edges.map((e) => ({ ...e })),
  };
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
      homeIslandIds: player.homeIslandIds ? [...player.homeIslandIds] : undefined,
      claimedForeignIslandIds: player.claimedForeignIslandIds
        ? [...player.claimedForeignIslandIds]
        : undefined,
      pendingHarbors: player.pendingHarbors ? [...player.pendingHarbors] : undefined,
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
    homeIslandIds: player.homeIslandIds ? [...player.homeIslandIds] : undefined,
    claimedForeignIslandIds: player.claimedForeignIslandIds
      ? [...player.claimedForeignIslandIds]
      : undefined,
    pendingHarbors: player.pendingHarbors ? [...player.pendingHarbors] : undefined,
    publicResourceCount: getTotalResourceCount(player.resources),
    publicDevCardCount: player.devCards.length,
  };
}

/**
 * Produces a network-safe GameState snapshot tailored to `viewerId`.
 * Strips `rngState`, `devDeck` card order, unauthorized private event fields,
 * Seafarers hidden fog terrains/deck & unclaimed S5 dev cards,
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
      ...(state.config.seafarers ? { seafarers: { ...state.config.seafarers } } : {}),
      seed: 0,
      rollForTurnOrder: state.config.rollForTurnOrder,
      players: state.config.players.map((p) => ({ ...p })),
    },
    board: sanitizeBoardForClient(state.board),
    players: state.players.map((p) => sanitizePlayer(p, viewerId, revealAll)),
    diceRoll: state.diceRoll ? [state.diceRoll[0], state.diceRoll[1]] : null,
    devDeck: [],
    devDeckCount: state.devDeck.length,
    bank: { ...state.bank },
    longestRoadLengths: [...state.longestRoadLengths],
    pendingDiscardPlayerIds: [...state.pendingDiscardPlayerIds],
    pendingGoldPicks: state.pendingGoldPicks ? { ...state.pendingGoldPicks } : undefined,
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
