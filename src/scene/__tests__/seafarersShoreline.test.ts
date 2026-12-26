import { describe, expect, it } from 'vitest';
import { buildSeafarersGeometry } from '../../engine/geometry.ts';
import type { BoardGraph } from '../../engine/types.ts';
import {
  computeSeafarersShorelinePieces,
  getCoastalShipRenderOffset,
} from '../seafarersShoreline.ts';

function makeWaterBoard(): BoardGraph {
  const geo = buildSeafarersGeometry(35);
  return {
    hexes: geo.hexes.map((h) => ({ ...h, terrain: 'sea', number: null, pips: 0 })),
    vertices: geo.vertices.map((v) => ({ ...v, harbor: null, building: null })),
    edges: geo.edges.map((e) => ({
      ...e,
      harborId: null,
      roadPlayerId: null,
      shipPlayerId: null,
      edgeKind: 'sea',
    })),
    harbors: [],
    desertHexId: -1,
    boardMode: 'seafarers',
    frameSize: 35,
  };
}

describe('computeSeafarersShorelinePieces', () => {
  it('places 6 edge strips, 6 capes, and 0 bays around a 1-hex island', () => {
    const board = makeWaterBoard();
    // Pick an interior hex with 6 neighbors
    const center = board.hexes.find((h) => h.q === 0 && h.r === 0)!;
    center.terrain = 'wool';

    const pieces = computeSeafarersShorelinePieces(board);
    const edges = pieces.filter((p) => p.kind.startsWith('coast_edge_'));
    const capes = pieces.filter((p) => p.kind === 'coast_cape');
    const bays = pieces.filter((p) => p.kind.startsWith('coast_bay'));

    expect(edges).toHaveLength(6);
    expect(capes).toHaveLength(6);
    expect(bays).toHaveLength(0);
  });

  it('places 10 edge strips, 8 capes, and 2 bays around a 2-hex island', () => {
    const board = makeWaterBoard();
    const h1 = board.hexes.find((h) => h.q === 0 && h.r === 0)!;
    const h2 = board.hexes.find((h) => h.q === 1 && h.r === 0)!;
    h1.terrain = 'lumber';
    h2.terrain = 'grain';

    const pieces = computeSeafarersShorelinePieces(board);
    const edges = pieces.filter((p) => p.kind.startsWith('coast_edge_'));
    const capes = pieces.filter((p) => p.kind === 'coast_cape');
    const bays = pieces.filter((p) => p.kind.startsWith('coast_bay'));

    expect(edges).toHaveLength(10);
    expect(capes).toHaveLength(8);
    expect(bays).toHaveLength(2);
  });

  it('assigns coast_edge_harbor to edges with harbors and ignores fog hexes', () => {
    const board = makeWaterBoard();
    const land = board.hexes.find((h) => h.q === 0 && h.r === 0)!;
    const fog = board.hexes.find((h) => h.q === 1 && h.r === 0)!;
    land.terrain = 'brick';
    fog.terrain = 'fog';

    const harborEdge = board.edges.find((e) => e.hexIds.includes(land.id))!;
    harborEdge.harborId = 0;
    harborEdge.edgeKind = 'coast';

    const pieces = computeSeafarersShorelinePieces(board);
    const harborPiece = pieces.find((p) => p.key === `ce-${harborEdge.id}`);
    expect(harborPiece?.kind).toBe('coast_edge_harbor');

    // Fog hex alone creates zero shore pieces
    const edges = pieces.filter((p) => p.kind.startsWith('coast_edge_'));
    expect(edges).toHaveLength(6);

    const offset = getCoastalShipRenderOffset(board, harborEdge);
    expect(Math.hypot(offset.dx, offset.dz)).toBeGreaterThan(0.05);
    expect(offset.y).toBeGreaterThan(0.086);
  });
});
