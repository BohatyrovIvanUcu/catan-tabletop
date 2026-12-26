import { describe, expect, it } from 'vitest';
import { buildBoardGeometry, HEX_RADIUS, TILE_HEIGHT } from '../geometry.ts';
import { generateBoard } from '../boardGen.ts';
import type { HarborType, TerrainType } from '../types.ts';

describe('board geometry', () => {
  it('produces exact counts: 19 hexes, 54 vertices, 72 edges, 9 coastal harbors', () => {
    const topo = buildBoardGeometry();

    expect(HEX_RADIUS).toBe(1.0);
    expect(TILE_HEIGHT).toBe(0.16);
    expect(topo.hexes).toHaveLength(19);
    expect(topo.vertices).toHaveLength(54);
    expect(topo.edges).toHaveLength(72);
    expect(topo.harborSlots).toHaveLength(9);

    for (const slot of topo.harborSlots) {
      const edge = topo.edges[slot.edgeId];
      expect(edge).toBeDefined();
      expect(edge.isCoastal).toBe(true);
      expect(edge.hexIds).toHaveLength(1);
      expect(slot.vertexIds).toHaveLength(2);
      expect(slot.vertexIds[0]).not.toBe(slot.vertexIds[1]);
      expect(edge.vertexIds).toContain(slot.vertexIds[0]);
      expect(edge.vertexIds).toContain(slot.vertexIds[1]);
      // Outward normal should point away from the adjacent hex center
      const hex = topo.hexes[slot.hexId];
      const dx = slot.x - hex.x;
      const dz = slot.z - hex.z;
      const expectedAngle = Math.atan2(dz, dx);
      expect(slot.angleRad).toBeCloseTo(expectedAngle, 6);
    }

    // No two harbor slots share a vertex
    const harborVertices = new Set<number>();
    for (const slot of topo.harborSlots) {
      for (const vid of slot.vertexIds) {
        expect(harborVertices.has(vid)).toBe(false);
        harborVertices.add(vid);
      }
    }
  });

  it('connects every edge between 2 vertices at Euclidean distance 1.0 ± 1e-6', () => {
    const topo = buildBoardGeometry();
    for (const edge of topo.edges) {
      const v1 = topo.vertices[edge.vertexIds[0]];
      const v2 = topo.vertices[edge.vertexIds[1]];
      const dist = Math.hypot(v2.x - v1.x, v2.z - v1.z);
      expect(Math.abs(dist - 1.0)).toBeLessThan(1e-6);
    }
  });
});

describe('board generation', () => {
  const EXPECTED_TERRAINS: Partial<Record<TerrainType, number>> = {
    lumber: 4,
    wool: 4,
    grain: 4,
    brick: 3,
    ore: 3,
    desert: 1,
  };

  const EXPECTED_NUMBERS: Record<number, number> = {
    2: 1,
    3: 2,
    4: 2,
    5: 2,
    6: 2,
    8: 2,
    9: 2,
    10: 2,
    11: 2,
    12: 1,
  };

  const EXPECTED_HARBORS: Record<HarborType, number> = {
    generic: 4,
    lumber: 1,
    brick: 1,
    wool: 1,
    grain: 1,
    ore: 1,
  };

  function assertBoardCounts(board: ReturnType<typeof generateBoard>) {
    const terrainCounts: Record<string, number> = {};
    const numberCounts: Record<number, number> = {};
    const harborCounts: Record<string, number> = {};

    let desertCount = 0;
    for (const hex of board.hexes) {
      terrainCounts[hex.terrain] = (terrainCounts[hex.terrain] ?? 0) + 1;
      if (hex.terrain === 'desert') {
        expect(hex.number).toBeNull();
        expect(hex.id).toBe(board.desertHexId);
        desertCount += 1;
      } else {
        expect(hex.number).not.toBeNull();
        const num = hex.number!;
        numberCounts[num] = (numberCounts[num] ?? 0) + 1;
      }
    }

    expect(desertCount).toBe(1);
    expect(terrainCounts).toEqual(EXPECTED_TERRAINS);
    expect(numberCounts).toEqual(EXPECTED_NUMBERS);

    for (const harbor of board.harbors) {
      harborCounts[harbor.type] = (harborCounts[harbor.type] ?? 0) + 1;
    }
    expect(harborCounts).toEqual(EXPECTED_HARBORS);
  }

  it('generates classic beginner board with exact counts and desert robber start', () => {
    const board = generateBoard('classic', 1);
    assertBoardCounts(board);

    // Classic layout should also never have adjacent 6/8
    for (const hex of board.hexes) {
      if (hex.number === 6 || hex.number === 8) {
        for (const nId of hex.neighborHexIds) {
          const neighbor = board.hexes[nId];
          expect(neighbor.number).not.toBe(6);
          expect(neighbor.number).not.toBe(8);
        }
      }
    }
  });

  it('generates random_balanced across 100 seeds without adjacent 6 or 8 and preserves counts', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const board = generateBoard('random_balanced', seed);
      assertBoardCounts(board);

      for (const hex of board.hexes) {
        if (hex.number === 6 || hex.number === 8) {
          for (const nId of hex.neighborHexIds) {
            const neighbor = board.hexes[nId];
            expect(neighbor.number).not.toBe(6);
            expect(neighbor.number).not.toBe(8);
          }
        }
      }
    }
  });
});

describe('5–6 player extension geometry & board generation', () => {
  const EXPECTED_TERRAINS_5_6: Partial<Record<TerrainType, number>> = {
    lumber: 6,
    wool: 6,
    grain: 6,
    brick: 5,
    ore: 5,
    desert: 2,
  };

  const EXPECTED_NUMBERS_5_6: Record<number, number> = {
    2: 2,
    3: 3,
    4: 3,
    5: 3,
    6: 3,
    8: 3,
    9: 3,
    10: 3,
    11: 3,
    12: 2,
  };

  const EXPECTED_HARBORS_5_6: Record<HarborType, number> = {
    generic: 5,
    wool: 2,
    lumber: 1,
    brick: 1,
    grain: 1,
    ore: 1,
  };

  function assertExpansionCounts(board: ReturnType<typeof generateBoard>) {
    const terrainCounts: Record<string, number> = {};
    const numberCounts: Record<number, number> = {};
    const harborCounts: Record<string, number> = {};

    const desertIds: number[] = [];
    for (const hex of board.hexes) {
      terrainCounts[hex.terrain] = (terrainCounts[hex.terrain] ?? 0) + 1;
      if (hex.terrain === 'desert') {
        expect(hex.number).toBeNull();
        desertIds.push(hex.id);
      } else {
        expect(hex.number).not.toBeNull();
        const num = hex.number!;
        numberCounts[num] = (numberCounts[num] ?? 0) + 1;
      }
    }

    expect(desertIds).toHaveLength(2);
    expect(board.desertHexIds).toEqual(desertIds);
    expect(board.desertHexId).toBe(desertIds[0]);
    expect(terrainCounts).toEqual(EXPECTED_TERRAINS_5_6);
    expect(numberCounts).toEqual(EXPECTED_NUMBERS_5_6);

    for (const harbor of board.harbors) {
      harborCounts[harbor.type] = (harborCounts[harbor.type] ?? 0) + 1;
    }
    expect(harborCounts).toEqual(EXPECTED_HARBORS_5_6);
  }

  it('produces exact 5–6 counts: 30 hexes, 80 vertices, 109 edges, 11 non-adjacent coastal harbors', () => {
    const topo = buildBoardGeometry('expansion_5_6');
    expect(topo.hexes).toHaveLength(30);
    expect(topo.vertices).toHaveLength(80);
    expect(topo.edges).toHaveLength(109);
    expect(topo.harborSlots).toHaveLength(11);

    for (const edge of topo.edges) {
      const v1 = topo.vertices[edge.vertexIds[0]];
      const v2 = topo.vertices[edge.vertexIds[1]];
      expect(Math.abs(Math.hypot(v2.x - v1.x, v2.z - v1.z) - 1.0)).toBeLessThan(1e-6);
    }

    const harborVertices = new Set<number>();
    for (const slot of topo.harborSlots) {
      const edge = topo.edges[slot.edgeId];
      expect(edge.isCoastal).toBe(true);
      for (const vid of slot.vertexIds) {
        expect(harborVertices.has(vid)).toBe(false);
        harborVertices.add(vid);
      }
    }
  });

  it('generates canonical 5–6 classic board with exact counts and no adjacent 6/8', () => {
    const board = generateBoard('classic', 1, 'expansion_5_6');
    assertExpansionCounts(board);
    for (const hex of board.hexes) {
      if (hex.number === 6 || hex.number === 8) {
        for (const nId of hex.neighborHexIds) {
          expect(board.hexes[nId].number).not.toBe(6);
          expect(board.hexes[nId].number).not.toBe(8);
        }
      }
    }
  });

  it('generates random_balanced 5–6 across 100 seeds without adjacent 6 or 8', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const board = generateBoard('random_balanced', seed, 'expansion_5_6');
      assertExpansionCounts(board);
      for (const hex of board.hexes) {
        if (hex.number === 6 || hex.number === 8) {
          for (const nId of hex.neighborHexIds) {
            expect(board.hexes[nId].number).not.toBe(6);
            expect(board.hexes[nId].number).not.toBe(8);
          }
        }
      }
    }
  });
});
