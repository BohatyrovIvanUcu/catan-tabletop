import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { inspectGlb } from './glbInspector';
import { buildSeafarersGeometry } from '../src/engine/geometry';

const MODELS_DIR = path.resolve(process.cwd(), 'public/models');

function modelPath(name: string): string {
  return path.join(MODELS_DIR, `${name}.glb`);
}

function span(min: number, max: number): number {
  return max - min;
}

function isInsidePointyTopHex(dx: number, dz: number, radius: number): boolean {
  const inradius = radius * (Math.sqrt(3) / 2);
  const ax = Math.abs(dx);
  const az = Math.abs(dz);
  if (ax >= inradius) return false;
  return 0.5 * ax + (Math.sqrt(3) / 2) * az < inradius;
}

describe('Task 2 tabletop & player prop GLB assets', () => {
  it('settlement.glb matches resting plane, footprint, height, and player materials', () => {
    const file = modelPath('settlement');
    expect(fs.existsSync(file)).toBe(true);
    const glb = inspectGlb(file);

    expect(glb.vertices.length).toBeGreaterThan(20);
    expect(glb.min[1]).toBeGreaterThanOrEqual(-0.005);
    expect(glb.min[1]).toBeLessThanOrEqual(0.005);
    expect(glb.max[1]).toBeGreaterThanOrEqual(0.17);
    expect(glb.max[1]).toBeLessThanOrEqual(0.24);

    const sx = span(glb.min[0], glb.max[0]);
    const sz = span(glb.min[2], glb.max[2]);
    expect(sx).toBeGreaterThanOrEqual(0.26);
    expect(sx).toBeLessThanOrEqual(0.31);
    expect(sz).toBeGreaterThanOrEqual(0.26);
    expect(sz).toBeLessThanOrEqual(0.31);

    expect(glb.materialNames).toContain('player_primary');
    expect(glb.materialNames).toContain('player_trim');
    expect(glb.materialNames).toContain('player_surface');
  });

  it('city.glb matches resting plane, footprint, height, and player materials', () => {
    const file = modelPath('city');
    expect(fs.existsSync(file)).toBe(true);
    const glb = inspectGlb(file);

    expect(glb.vertices.length).toBeGreaterThan(30);
    expect(glb.min[1]).toBeGreaterThanOrEqual(-0.005);
    expect(glb.min[1]).toBeLessThanOrEqual(0.005);
    expect(glb.max[1]).toBeGreaterThanOrEqual(0.30);
    expect(glb.max[1]).toBeLessThanOrEqual(0.40);

    const sx = span(glb.min[0], glb.max[0]);
    const sz = span(glb.min[2], glb.max[2]);
    expect(sx).toBeGreaterThanOrEqual(0.30);
    expect(sx).toBeLessThanOrEqual(0.35);
    expect(sz).toBeGreaterThanOrEqual(0.30);
    expect(sz).toBeLessThanOrEqual(0.35);

    expect(glb.materialNames).toContain('player_primary');
    expect(glb.materialNames).toContain('player_trim');
    expect(glb.materialNames).toContain('player_surface');
  });

  it('road.glb is aligned along X axis with exact dimensions and player materials', () => {
    const file = modelPath('road');
    expect(fs.existsSync(file)).toBe(true);
    const glb = inspectGlb(file);

    expect(glb.vertices.length).toBeGreaterThan(16);
    expect(glb.min[1]).toBeGreaterThanOrEqual(-0.005);
    expect(glb.min[1]).toBeLessThanOrEqual(0.005);
    expect(glb.max[1]).toBeGreaterThanOrEqual(0.06);
    expect(glb.max[1]).toBeLessThanOrEqual(0.08);

    const sx = span(glb.min[0], glb.max[0]);
    const sz = span(glb.min[2], glb.max[2]);
    expect(sx).toBeGreaterThanOrEqual(0.60);
    expect(sx).toBeLessThanOrEqual(0.64);
    expect(sz).toBeGreaterThanOrEqual(0.10);
    expect(sz).toBeLessThanOrEqual(0.12);

    expect(glb.materialNames).toContain('player_primary');
    expect(glb.materialNames).toContain('player_trim');
  });

  it('robber.glb stays within radial footprint <= 0.145 and height 0.44..0.48', () => {
    const file = modelPath('robber');
    expect(fs.existsSync(file)).toBe(true);
    const glb = inspectGlb(file);

    expect(glb.vertices.length).toBeGreaterThan(30);
    expect(glb.min[1]).toBeGreaterThanOrEqual(-0.005);
    expect(glb.min[1]).toBeLessThanOrEqual(0.005);
    expect(glb.max[1]).toBeGreaterThanOrEqual(0.44);
    expect(glb.max[1]).toBeLessThanOrEqual(0.48);

    let maxRadius = 0;
    for (const [vx, , vz] of glb.vertices) {
      const r = Math.hypot(vx, vz);
      if (r > maxRadius) maxRadius = r;
    }
    expect(maxRadius).toBeLessThanOrEqual(0.145);
    expect(maxRadius).toBeGreaterThanOrEqual(0.10);
    expect(glb.materialNames.length).toBeGreaterThanOrEqual(2);
  });

  it('sea_frame.glb surrounds the 19 pointy-top hexes without overlapping r <= 0.99 of any hex center', () => {
    const file = modelPath('sea_frame');
    expect(fs.existsSync(file)).toBe(true);
    const glb = inspectGlb(file);

    expect(glb.vertices.length).toBeGreaterThan(50);
    expect(glb.min[1]).toBeGreaterThanOrEqual(-0.02);
    expect(glb.min[1]).toBeLessThanOrEqual(0.005);
    expect(glb.max[1]).toBeGreaterThanOrEqual(0.14);
    expect(glb.max[1]).toBeLessThanOrEqual(0.32);

    // Outer hexagonal rim ~5.95 radius (flat-top: vertices at +/-5.95 on X, flats at +/-5.15 on Z)
    expect(glb.max[0]).toBeGreaterThanOrEqual(5.75);
    expect(glb.max[0]).toBeLessThanOrEqual(6.15);
    expect(glb.min[0]).toBeLessThanOrEqual(-5.75);
    expect(glb.min[0]).toBeGreaterThanOrEqual(-6.15);
    expect(glb.max[2]).toBeGreaterThanOrEqual(4.95);
    expect(glb.max[2]).toBeLessThanOrEqual(5.35);
    expect(glb.min[2]).toBeLessThanOrEqual(-4.95);
    expect(glb.min[2]).toBeGreaterThanOrEqual(-5.35);

    const centers: Array<[number, number]> = [];
    for (let q = -2; q <= 2; q++) {
      for (let r = -2; r <= 2; r++) {
        if (Math.abs(q + r) <= 2) {
          centers.push([Math.sqrt(3) * (q + r / 2), 1.5 * r]);
        }
      }
    }
    expect(centers).toHaveLength(19);

    let overlapCount = 0;
    for (const [vx, , vz] of glb.vertices) {
      for (const [cx, cz] of centers) {
        if (isInsidePointyTopHex(vx - cx, vz - cz, 0.99)) {
          overlapCount += 1;
        }
      }
    }
    expect(overlapCount).toBe(0);

    expect(glb.materialNames.length).toBeGreaterThanOrEqual(2);
  });

  it('harbor_pier.glb rests at y=0 and extends outward along +Z', () => {
    const file = modelPath('harbor_pier');
    expect(fs.existsSync(file)).toBe(true);
    const glb = inspectGlb(file);

    expect(glb.vertices.length).toBeGreaterThan(30);
    expect(glb.min[1]).toBeGreaterThanOrEqual(-0.005);
    expect(glb.min[1]).toBeLessThanOrEqual(0.005);
    // Extends into sea along +Z
    expect(glb.max[2]).toBeGreaterThan(0.5);
    expect(glb.min[2]).toBeGreaterThanOrEqual(-0.25);
    expect(glb.max[1]).toBeGreaterThan(0.25);
    expect(glb.materialNames.length).toBeGreaterThanOrEqual(2);
  });

  it('number_token.glb is a turned disc with radius 0.235..0.245 and height 0.042..0.048', () => {
    const file = modelPath('number_token');
    expect(fs.existsSync(file)).toBe(true);
    const glb = inspectGlb(file);

    expect(glb.vertices.length).toBeGreaterThan(20);
    expect(glb.min[1]).toBeGreaterThanOrEqual(-0.005);
    expect(glb.min[1]).toBeLessThanOrEqual(0.005);
    expect(glb.max[1]).toBeGreaterThanOrEqual(0.042);
    expect(glb.max[1]).toBeLessThanOrEqual(0.048);

    let maxRadius = 0;
    for (const [vx, , vz] of glb.vertices) {
      const r = Math.hypot(vx, vz);
      if (r > maxRadius) maxRadius = r;
    }
    expect(maxRadius).toBeGreaterThanOrEqual(0.235);
    expect(maxRadius).toBeLessThanOrEqual(0.245);
    expect(glb.materialNames.length).toBeGreaterThanOrEqual(1);
  });

  it('die.glb is a centered 0.36 cube with die_body and die_pips materials and recessed pips', () => {
    const file = modelPath('die');
    expect(fs.existsSync(file)).toBe(true);
    const glb = inspectGlb(file);

    expect(glb.vertices.length).toBeGreaterThan(50);
    for (let axis = 0; axis < 3; axis++) {
      expect(glb.min[axis]).toBeGreaterThanOrEqual(-0.185);
      expect(glb.min[axis]).toBeLessThanOrEqual(-0.175);
      expect(glb.max[axis]).toBeGreaterThanOrEqual(0.175);
      expect(glb.max[axis]).toBeLessThanOrEqual(0.185);
    }

    expect(glb.materialNames).toContain('die_body');
    expect(glb.materialNames).toContain('die_pips');

    // Verify recessed pip vertices exist inside each face plane (|coord| in [0.155, 0.178])
    const hasRecessedOnFace = (axis: 0 | 1 | 2, sign: 1 | -1) =>
      glb.vertices.some((v) => {
        const primary = v[axis] * sign;
        const otherMax = Math.max(
          ...([0, 1, 2] as const)
            .filter((a) => a !== axis)
            .map((a) => Math.abs(v[a])),
        );
        return primary > 0.15 && primary < 0.178 && otherMax < 0.13;
      });

    expect(hasRecessedOnFace(1, 1)).toBe(true);  // +Y (1)
    expect(hasRecessedOnFace(1, -1)).toBe(true); // -Y (6)
    expect(hasRecessedOnFace(2, 1)).toBe(true);  // +Z (2)
    expect(hasRecessedOnFace(2, -1)).toBe(true); // -Z (5)
    expect(hasRecessedOnFace(0, 1)).toBe(true);  // +X (3)
    expect(hasRecessedOnFace(0, -1)).toBe(true); // -X (4)
  });

  it('table_surface.glb is ~22x16x0.6 with top face at y=0', () => {
    const file = modelPath('table_surface');
    expect(fs.existsSync(file)).toBe(true);
    const glb = inspectGlb(file);

    expect(glb.vertices.length).toBeGreaterThan(20);
    expect(glb.max[1]).toBeGreaterThanOrEqual(-0.005);
    expect(glb.max[1]).toBeLessThanOrEqual(0.005);
    expect(glb.min[1]).toBeGreaterThanOrEqual(-0.65);
    expect(glb.min[1]).toBeLessThanOrEqual(-0.55);

    const sx = span(glb.min[0], glb.max[0]);
    const sz = span(glb.min[2], glb.max[2]);
    expect(sx).toBeGreaterThanOrEqual(21.5);
    expect(sx).toBeLessThanOrEqual(22.5);
    expect(sz).toBeGreaterThanOrEqual(15.5);
    expect(sz).toBeLessThanOrEqual(16.5);
  });

  it('player_tray.glb is a ~2.2x0.9x0.14 tray resting at y=0', () => {
    const file = modelPath('player_tray');
    expect(fs.existsSync(file)).toBe(true);
    const glb = inspectGlb(file);

    expect(glb.vertices.length).toBeGreaterThan(20);
    expect(glb.min[1]).toBeGreaterThanOrEqual(-0.005);
    expect(glb.min[1]).toBeLessThanOrEqual(0.005);
    expect(glb.max[1]).toBeGreaterThanOrEqual(0.12);
    expect(glb.max[1]).toBeLessThanOrEqual(0.16);

    const sx = span(glb.min[0], glb.max[0]);
    const sz = span(glb.min[2], glb.max[2]);
    expect(sx).toBeGreaterThanOrEqual(2.10);
    expect(sx).toBeLessThanOrEqual(2.30);
    expect(sz).toBeGreaterThanOrEqual(0.82);
    expect(sz).toBeLessThanOrEqual(0.98);
  });

  it('player_tray_seafarers.glb is a ~2.89x0.9x0.14 4-slot tray resting at y=0', () => {
    const file = modelPath('player_tray_seafarers');
    expect(fs.existsSync(file)).toBe(true);
    const glb = inspectGlb(file);

    expect(glb.vertices.length).toBeGreaterThan(20);
    expect(glb.min[1]).toBeGreaterThanOrEqual(-0.005);
    expect(glb.min[1]).toBeLessThanOrEqual(0.005);
    expect(glb.max[1]).toBeGreaterThanOrEqual(0.12);
    expect(glb.max[1]).toBeLessThanOrEqual(0.16);

    const sx = span(glb.min[0], glb.max[0]);
    const sz = span(glb.min[2], glb.max[2]);
    expect(sx).toBeGreaterThanOrEqual(2.80);
    expect(sx).toBeLessThanOrEqual(2.98);
    expect(sz).toBeGreaterThanOrEqual(0.82);
    expect(sz).toBeLessThanOrEqual(0.98);

    expect(glb.materialNames).toContain('tray_wood');
    expect(glb.materialNames).toContain('tray_felt');
  });

  it('card_tray.glb is a ~2.52x1.12x0.24 3-slot card holder resting at y=0', () => {
    const file = modelPath('card_tray');
    expect(fs.existsSync(file)).toBe(true);
    const glb = inspectGlb(file);

    expect(glb.vertices.length).toBeGreaterThan(20);
    expect(glb.min[1]).toBeGreaterThanOrEqual(-0.005);
    expect(glb.min[1]).toBeLessThanOrEqual(0.005);
    expect(glb.max[1]).toBeGreaterThanOrEqual(0.21);
    expect(glb.max[1]).toBeLessThanOrEqual(0.27);

    const sx = span(glb.min[0], glb.max[0]);
    const sz = span(glb.min[2], glb.max[2]);
    expect(sx).toBeGreaterThanOrEqual(2.46);
    expect(sx).toBeLessThanOrEqual(2.58);
    expect(sz).toBeGreaterThanOrEqual(1.06);
    expect(sz).toBeLessThanOrEqual(1.18);

    expect(glb.materialNames).toContain('card_tray_body');
    expect(glb.materialNames).toContain('card_tray_felt');
  });

  it('sea_frame_5_6.glb surrounds all 30 pointy-top hexes without overlapping r <= 0.99 of any hex center', () => {
    const file = modelPath('sea_frame_5_6');
    expect(fs.existsSync(file)).toBe(true);
    const glb = inspectGlb(file);

    expect(glb.vertices.length).toBeGreaterThan(100);
    expect(glb.min[1]).toBeGreaterThanOrEqual(-0.02);
    expect(glb.min[1]).toBeLessThanOrEqual(0.005);
    expect(glb.max[1]).toBeGreaterThanOrEqual(0.20);
    expect(glb.max[1]).toBeLessThanOrEqual(0.32);

    const rowRanges: ReadonlyArray<readonly [number, number, number]> = [
      [-3, 1, 3],
      [-2, 0, 3],
      [-1, -1, 3],
      [0, -2, 3],
      [1, -2, 2],
      [2, -2, 1],
      [3, -2, 0],
    ];
    const centers: Array<[number, number]> = [];
    for (const [r, qMin, qMax] of rowRanges) {
      for (let q = qMin; q <= qMax; q++) {
        centers.push([Math.sqrt(3) * (q + r / 2 - 0.5), 1.5 * r]);
      }
    }
    expect(centers).toHaveLength(30);

    let overlapCount = 0;
    for (const [vx, , vz] of glb.vertices) {
      for (const [cx, cz] of centers) {
        if (isInsidePointyTopHex(vx - cx, vz - cz, 0.99)) {
          overlapCount += 1;
        }
      }
    }
    expect(overlapCount).toBe(0);

    expect(glb.materialNames).toContain('sea_water');
    expect(glb.materialNames).toContain('frame_wood');
  });

  it('player_marker_1.glb and player_marker_2.glb rest at y=0 with expected dimensions and materials', () => {
    const m1 = inspectGlb(modelPath('player_marker_1'));
    expect(m1.min[1]).toBeGreaterThanOrEqual(-0.005);
    expect(m1.min[1]).toBeLessThanOrEqual(0.005);
    expect(m1.max[1]).toBeGreaterThanOrEqual(0.68);
    expect(m1.max[1]).toBeLessThanOrEqual(0.76);
    expect(m1.materialNames).toContain('marker_gold');
    expect(m1.materialNames).toContain('marker_gold_numeral');

    const m2 = inspectGlb(modelPath('player_marker_2'));
    expect(m2.min[1]).toBeGreaterThanOrEqual(-0.005);
    expect(m2.min[1]).toBeLessThanOrEqual(0.005);
    expect(m2.max[1]).toBeGreaterThanOrEqual(0.60);
    expect(m2.max[1]).toBeLessThanOrEqual(0.68);
    expect(m2.materialNames).toContain('marker_silver');
    expect(m2.materialNames).toContain('marker_silver_numeral');
  });

  it('seafarers prop GLBs match resting plane, footprint, and material contracts', () => {
    const ship = inspectGlb(modelPath('ship'));
    expect(ship.min[1]).toBeGreaterThanOrEqual(-0.005);
    expect(ship.min[1]).toBeLessThanOrEqual(0.005);
    expect(ship.max[1]).toBeGreaterThanOrEqual(0.30);
    expect(ship.max[1]).toBeLessThanOrEqual(0.42);
    expect(span(ship.min[0], ship.max[0])).toBeGreaterThanOrEqual(0.58);
    expect(span(ship.min[0], ship.max[0])).toBeLessThanOrEqual(0.68);
    expect(ship.materialNames).toContain('player_primary');
    expect(ship.materialNames).toContain('player_trim');
    expect(ship.materialNames).toContain('player_surface');

    const pirate = inspectGlb(modelPath('pirate'));
    expect(pirate.min[1]).toBeGreaterThanOrEqual(-0.01);
    expect(pirate.min[1]).toBeLessThanOrEqual(0.005);
    expect(pirate.max[1]).toBeGreaterThanOrEqual(0.38);
    expect(pirate.max[1]).toBeLessThanOrEqual(0.50);
    expect(pirate.materialNames.length).toBeGreaterThanOrEqual(3);

    const chit = inspectGlb(modelPath('catan_chit'));
    expect(chit.min[1]).toBeGreaterThanOrEqual(-0.005);
    expect(chit.min[1]).toBeLessThanOrEqual(0.005);
    expect(chit.max[1]).toBeGreaterThanOrEqual(0.03);
    expect(chit.max[1]).toBeLessThanOrEqual(0.06);
    expect(chit.materialNames).toContain('chit_face');
    expect(chit.materialNames).toContain('chit_rim');

    const lair = inspectGlb(modelPath('pirate_lair'));
    expect(lair.min[1]).toBeGreaterThanOrEqual(-0.005);
    expect(lair.min[1]).toBeLessThanOrEqual(0.005);
    expect(lair.max[1]).toBeGreaterThanOrEqual(0.04);
    expect(lair.max[1]).toBeLessThanOrEqual(0.08);
    expect(lair.materialNames.length).toBeGreaterThanOrEqual(2);

    const hut = inspectGlb(modelPath('village_hut'));
    expect(hut.min[1]).toBeGreaterThanOrEqual(-0.005);
    expect(hut.min[1]).toBeLessThanOrEqual(0.005);
    expect(hut.max[1]).toBeGreaterThanOrEqual(0.18);
    expect(hut.max[1]).toBeLessThanOrEqual(0.30);
    expect(hut.materialNames.length).toBeGreaterThanOrEqual(3);

    const wonder = inspectGlb(modelPath('wonder_marker'));
    expect(wonder.min[1]).toBeGreaterThanOrEqual(-0.005);
    expect(wonder.min[1]).toBeLessThanOrEqual(0.005);
    expect(wonder.max[1]).toBeGreaterThanOrEqual(0.04);
    expect(wonder.max[1]).toBeLessThanOrEqual(0.08);
    expect(wonder.materialNames).toContain('marker_brass');
    expect(wonder.materialNames).toContain('marker_stone');
  });

  it('seafarers sea frames (35/42/49/56/63) surround their hexes without overlapping r <= 0.99 of any hex center', () => {
    for (const size of [35, 42, 49, 56, 63] as const) {
      const file = modelPath(`sea_frame_sf_${size}`);
      expect(fs.existsSync(file)).toBe(true);
      const glb = inspectGlb(file);
      expect(glb.min[1]).toBeGreaterThanOrEqual(-0.02);
      expect(glb.min[1]).toBeLessThanOrEqual(0.005);
      expect(glb.max[1]).toBeGreaterThanOrEqual(0.20);
      expect(glb.max[1]).toBeLessThanOrEqual(0.32);
      expect(glb.materialNames).toContain('sea_water');
      expect(glb.materialNames).toContain('frame_wood');

      const geo = buildSeafarersGeometry(size);
      expect(geo.hexes).toHaveLength(size);
      let overlapCount = 0;
      for (const [vx, , vz] of glb.vertices) {
        for (const hex of geo.hexes) {
          if (isInsidePointyTopHex(vx - hex.x, vz - hex.z, 0.99)) {
            overlapCount += 1;
          }
        }
      }
      expect(overlapCount, `sea_frame_sf_${size} overlaps hex interior`).toBe(0);
    }
  });

  it('modular coastal shoreline kit GLBs rest at y=0 with expected coastal materials', () => {
    const baseCoast = [
      'coast_edge_a',
      'coast_edge_b',
      'coast_edge_rocky',
      'coast_edge_harbor',
      'coast_cape',
      'coast_bay',
      'coast_bay_rocky',
    ] as const;

    for (const name of baseCoast) {
      const file = modelPath(name);
      expect(fs.existsSync(file), `Missing ${name}.glb`).toBe(true);
      const glb = inspectGlb(file);
      expect(glb.vertices.length, `${name} vertices`).toBeGreaterThan(20);
      expect(glb.min[1], `${name} minY`).toBeGreaterThanOrEqual(-0.005);
      expect(glb.min[1], `${name} minY`).toBeLessThanOrEqual(0.005);
      expect(glb.max[1], `${name} maxY`).toBeGreaterThanOrEqual(0.10);
      expect(glb.max[1], `${name} maxY`).toBeLessThanOrEqual(0.30);
      expect(glb.materialNames).toContain('sea_shallow');
      expect(glb.materialNames).toContain('sea_foam');
      expect(glb.materialNames).toContain('coastal_sand_wet');
      expect(glb.materialNames).toContain('coastal_sand');
      if (name.includes('rocky')) {
        expect(glb.materialNames).toContain('coastal_rocks');
      }
    }
  });

  it('staged 3D Wonder GLBs and modular wall segment are grounded, player-tinted, and expose animation nodes', () => {
    const wonders = [
      { name: 'wonder_castle', minH: 0.72, maxH: 0.92, requiredNodes: ['base', 'stage_1', 'stage_2', 'stage_3', 'stage_4'] },
      { name: 'wonder_great_theater', minH: 0.60, maxH: 0.78, requiredNodes: ['base', 'stage_1', 'stage_2', 'stage_3', 'stage_4'] },
      { name: 'wonder_monument', minH: 0.84, maxH: 1.02, requiredNodes: ['base', 'stage_1', 'stage_2', 'stage_3', 'stage_4'] },
      { name: 'wonder_great_wall', minH: 0.60, maxH: 0.78, requiredNodes: ['base', 'stage_1', 'stage_2', 'stage_3', 'stage_4'] },
      { name: 'wonder_great_bridge', minH: 0.66, maxH: 0.82, requiredNodes: ['card_base', 'base', 'stage_1', 'stage_2', 'stage_3', 'stage_4'] },
      { name: 'wonder_lighthouse', minH: 0.90, maxH: 1.04, requiredNodes: ['card_base', 'base', 'stage_1', 'stage_2', 'stage_3', 'stage_4'] },
      { name: 'wonder_great_library', minH: 0.78, maxH: 0.92, requiredNodes: ['base', 'stage_1', 'stage_2', 'stage_3', 'stage_4'] },
      { name: 'wonder_wall_segment', minH: 0.56, maxH: 0.70, requiredNodes: ['wall_body', 'tower_body', 'beacon'] },
    ] as const;

    for (const w of wonders) {
      const file = modelPath(w.name);
      expect(fs.existsSync(file), `Missing ${w.name}.glb`).toBe(true);
      const glb = inspectGlb(file);
      expect(glb.vertices.length, `${w.name} vertices`).toBeGreaterThan(100);
      expect(glb.min[1], `${w.name} minY`).toBeGreaterThanOrEqual(-0.005);
      expect(glb.min[1], `${w.name} minY`).toBeLessThanOrEqual(0.005);
      expect(glb.max[1], `${w.name} maxY`).toBeGreaterThanOrEqual(w.minH);
      expect(glb.max[1], `${w.name} maxY`).toBeLessThanOrEqual(w.maxH);
      expect(glb.materialNames, `${w.name} player_primary`).toContain('player_primary');
      for (const nodeName of w.requiredNodes) {
        expect(glb.nodeNames, `${w.name} missing node ${nodeName}`).toContain(nodeName);
      }
    }

    const bridge = inspectGlb(modelPath('wonder_great_bridge'));
    expect(span(bridge.min[0], bridge.max[0])).toBeGreaterThanOrEqual(0.96);
    expect(span(bridge.min[0], bridge.max[0])).toBeLessThanOrEqual(1.06);
  });

  it('seafarers 5-6 nautical paired markers (1 & 2) rest at y=0 with expected dimensions and materials', () => {
    for (const marker of [
      { name: 'player_marker_sf_1', minH: 0.66, maxH: 0.78 },
      { name: 'player_marker_sf_2', minH: 0.60, maxH: 0.72 },
    ] as const) {
      const file = modelPath(marker.name);
      expect(fs.existsSync(file), `Missing ${marker.name}.glb`).toBe(true);
      const glb = inspectGlb(file);
      expect(glb.vertices.length, `${marker.name} vertices`).toBeGreaterThan(80);
      expect(glb.min[1], `${marker.name} minY`).toBeGreaterThanOrEqual(-0.005);
      expect(glb.min[1], `${marker.name} minY`).toBeLessThanOrEqual(0.005);
      expect(glb.max[1], `${marker.name} maxY`).toBeGreaterThanOrEqual(marker.minH);
      expect(glb.max[1], `${marker.name} maxY`).toBeLessThanOrEqual(marker.maxH);
      const w = span(glb.min[0], glb.max[0]);
      expect(w, `${marker.name} width`).toBeGreaterThanOrEqual(0.45);
      expect(w, `${marker.name} width`).toBeLessThanOrEqual(0.55);
      expect(glb.materialNames.length, `${marker.name} materials`).toBeGreaterThanOrEqual(4);
    }
  });

  it('minecart.glb rests cleanly at y=0 with expected miniature dimensions and materials', () => {
    const file = modelPath('minecart');
    expect(fs.existsSync(file)).toBe(true);
    const glb = inspectGlb(file);
    expect(glb.vertices.length).toBeGreaterThan(50);
    expect(glb.min[1]).toBeGreaterThanOrEqual(-0.005);
    expect(glb.min[1]).toBeLessThanOrEqual(0.005);
    expect(glb.max[1]).toBeGreaterThanOrEqual(0.05);
    expect(glb.max[1]).toBeLessThanOrEqual(0.07);
    expect(span(glb.min[0], glb.max[0])).toBeGreaterThanOrEqual(0.075);
    expect(span(glb.min[0], glb.max[0])).toBeLessThanOrEqual(0.105);
    expect(span(glb.min[2], glb.max[2])).toBeGreaterThanOrEqual(0.055);
    expect(span(glb.min[2], glb.max[2])).toBeLessThanOrEqual(0.08);
    expect(glb.materialNames).toContain('minecart_wheel');
    expect(glb.materialNames).toContain('minecart_iron');
    expect(glb.materialNames).toContain('minecart_wood');
  });
});
