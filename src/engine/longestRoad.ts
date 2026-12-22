import type { GameState } from './types.ts';

/**
 * Computes the exact longest simple-edge road length for `playerId` via backtracking DFS.
 * Roads may revisit vertices (e.g. a closed loop with a stem) without reusing an edge,
 * but cannot pass through a vertex occupied by an opponent's settlement or city.
 */
export function computeLongestRoadLength(state: GameState, playerId: number): number {
  const { vertices, edges } = state.board;

  const candidateStarts: number[] = [];
  for (const v of vertices) {
    const hasPlayerEdge = v.edgeIds.some((eid) => edges[eid].roadPlayerId === playerId);
    if (hasPlayerEdge) {
      candidateStarts.push(v.id);
    }
  }

  if (candidateStarts.length === 0) {
    return 0;
  }

  const usedEdges = new Set<number>();

  function dfs(vertexId: number): number {
    const building = vertices[vertexId].building;
    // If we arrived here along an edge, an opponent's building blocks passing through.
    if (usedEdges.size > 0 && building !== null && building.playerId !== playerId) {
      return 0;
    }

    let best = 0;
    for (const edgeId of vertices[vertexId].edgeIds) {
      if (usedEdges.has(edgeId)) continue;
      const edge = edges[edgeId];
      if (edge.roadPlayerId !== playerId) continue;

      const nextVertexId =
        edge.vertexIds[0] === vertexId ? edge.vertexIds[1] : edge.vertexIds[0];

      usedEdges.add(edgeId);
      const branchLength = 1 + dfs(nextVertexId);
      usedEdges.delete(edgeId);

      if (branchLength > best) {
        best = branchLength;
      }
    }
    return best;
  }

  let maxLength = 0;
  for (const startVertexId of candidateStarts) {
    const len = dfs(startVertexId);
    if (len > maxLength) {
      maxLength = len;
    }
  }

  return maxLength;
}

/**
 * Recomputes the Longest Road award (+2 VP) across all players, handling
 * minimum length (>= 5), road-splitting settlements, ties, and incumbent retention.
 */
export function recomputeLongestRoadAward(state: GameState): {
  holder: number | null;
  length: number;
} {
  const lengths = state.players.map((p) => computeLongestRoadLength(state, p.id));
  const maxLen = Math.max(0, ...lengths);

  if (maxLen < 5) {
    return { holder: null, length: 0 };
  }

  const leaders: number[] = [];
  for (let i = 0; i < lengths.length; i++) {
    if (lengths[i] === maxLen) {
      leaders.push(state.players[i].id);
    }
  }

  const prevHolder = state.longestRoadHolder;
  if (prevHolder !== null && leaders.includes(prevHolder)) {
    return { holder: prevHolder, length: maxLen };
  }

  if (leaders.length === 1) {
    return { holder: leaders[0], length: maxLen };
  }

  // Tie without the previous holder -> nobody holds the award
  return { holder: null, length: 0 };
}
