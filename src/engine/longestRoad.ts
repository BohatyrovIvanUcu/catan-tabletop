import type { GameState } from './types.ts';

/**
 * Computes the exact longest simple-edge trade route length (roads + ships) for `playerId`
 * via backtracking DFS.
 * - Switching between a road and a ship at a vertex is ONLY allowed when `playerId` owns a
 *   settlement or city at that vertex (Seafarers rules p. 6).
 * - Opponent buildings and native villages (S6) block passing through a vertex.
 * - Returns 0 when `longestRoadEnabled === false` (S6, S7).
 */
export function computeLongestRoadLength(state: GameState, playerId: number): number {
  if (state.longestRoadEnabled === false) {
    return 0;
  }

  const { vertices, edges } = state.board;

  const candidateStarts: number[] = [];
  for (const v of vertices) {
    const hasPlayerEdge = v.edgeIds.some((eid) => {
      const e = edges[eid];
      return e.roadPlayerId === playerId || e.shipPlayerId === playerId;
    });
    if (hasPlayerEdge) {
      candidateStarts.push(v.id);
    }
  }

  if (candidateStarts.length === 0) {
    return 0;
  }

  const usedEdges = new Set<number>();

  function dfs(vertexId: number, prevKind: 'road' | 'ship' | null): number {
    const vertex = vertices[vertexId];
    const building = vertex.building;
    // If we arrived here along an edge, an opponent's building or native village blocks passing through.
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

    for (const edgeId of vertex.edgeIds) {
      if (usedEdges.has(edgeId)) continue;
      const edge = edges[edgeId];
      let edgeKind: 'road' | 'ship' | null = null;
      if (edge.roadPlayerId === playerId) edgeKind = 'road';
      else if (edge.shipPlayerId === playerId) edgeKind = 'ship';
      if (edgeKind === null) continue;

      // Road <-> Ship transition requires player's own settlement/city at this vertex
      if (prevKind !== null && prevKind !== edgeKind && !hasOwnBuilding) {
        continue;
      }

      const nextVertexId =
        edge.vertexIds[0] === vertexId ? edge.vertexIds[1] : edge.vertexIds[0];

      usedEdges.add(edgeId);
      const branchLength = 1 + dfs(nextVertexId, edgeKind);
      usedEdges.delete(edgeId);

      if (branchLength > best) {
        best = branchLength;
      }
    }
    return best;
  }

  let maxLength = 0;
  for (const startVertexId of candidateStarts) {
    const len = dfs(startVertexId, null);
    if (len > maxLength) {
      maxLength = len;
    }
  }

  return maxLength;
}

/**
 * Recomputes the Longest Road / Trade Route award (+2 VP) across all players, handling
 * minimum length (>= 5), road-splitting settlements, ties, and incumbent retention.
 */
export function recomputeLongestRoadAward(state: GameState): {
  holder: number | null;
  length: number;
} {
  if (state.longestRoadEnabled === false) {
    return { holder: null, length: 0 };
  }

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
