import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { inspectGlb } from './glbInspector';

const BIOME_HEXES = [
  'hex_forest',
  'hex_hills',
  'hex_pasture',
  'hex_fields',
  'hex_mountains',
  'hex_desert',
  'hex_gold',
] as const;

const MODELS_DIR = path.resolve(__dirname, '../public/models');

describe('Biome Hex Diorama Assets', () => {
  it('test_biome_hexes_obey_clearance_contract', () => {
    const expectedRadius = 0.985;
    const expectedHalfWidth = expectedRadius * (Math.sqrt(3) / 2); // ~0.853035

    for (const name of BIOME_HEXES) {
      const glbPath = path.join(MODELS_DIR, `${name}.glb`);
      expect(fs.existsSync(glbPath), `Missing GLB file: ${glbPath}`).toBe(true);

      const info = inspectGlb(glbPath);
      expect(info.vertices.length, `${name} should contain vertices`).toBeGreaterThan(0);

      // 1. Vertical bounds: rests at y=0, real 3D diorama relief (> 0.35)
      expect(info.min[1], `${name} minY`).toBeGreaterThanOrEqual(-0.005);
      expect(info.min[1], `${name} minY`).toBeLessThanOrEqual(0.005);
      expect(info.max[1], `${name} maxY relief`).toBeGreaterThan(0.35);

      // 2. Pointy-top hex outer XZ footprint: max|z| ~ 0.985, max|x| ~ 0.853
      const maxAbsX = Math.max(Math.abs(info.min[0]), Math.abs(info.max[0]));
      const maxAbsZ = Math.max(Math.abs(info.min[2]), Math.abs(info.max[2]));
      expect(Math.abs(maxAbsZ - expectedRadius), `${name} pointy-top Z radius`).toBeLessThanOrEqual(0.015);
      expect(Math.abs(maxAbsX - expectedHalfWidth), `${name} pointy-top X half-width`).toBeLessThanOrEqual(0.015);
      expect(Math.abs(info.min[0] + info.max[0]), `${name} X symmetry`).toBeLessThanOrEqual(0.015);
      expect(Math.abs(info.min[2] + info.max[2]), `${name} Z symmetry`).toBeLessThanOrEqual(0.015);

      // 3. Clearance contract for all vertices above base plate (y > 0.165, strictly covering y > 0.17)
      const propVertices = info.vertices.filter(([, y]) => y > 0.165);
      expect(propVertices.length, `${name} should have diorama props above y=0.165`).toBeGreaterThan(0);

      for (const [x, y, z] of propVertices) {
        const r = Math.hypot(x, z);
        expect(
          r,
          `${name} prop vertex at (${x.toFixed(3)}, ${y.toFixed(3)}, ${z.toFixed(3)}) violates central clearing r >= 0.305`,
        ).toBeGreaterThanOrEqual(0.305);
        expect(
          r,
          `${name} prop vertex at (${x.toFixed(3)}, ${y.toFixed(3)}, ${z.toFixed(3)}) violates outer clearance r <= 0.765`,
        ).toBeLessThanOrEqual(0.765);
      }

      // 4. Clean named PBR materials
      expect(info.materialNames.length, `${name} materials`).toBeGreaterThanOrEqual(2);
      for (const matName of info.materialNames) {
        expect(matName.length, `${name} empty material name`).toBeGreaterThan(0);
        expect(matName, `${name} duplicate material suffix`).not.toMatch(/\.\d{3}$/);
      }
    }
  });

  it('hex_sea.glb and hex_fog.glb match pointy-top hex footprints and resting planes', () => {
    const sea = inspectGlb(path.join(MODELS_DIR, 'hex_sea.glb'));
    expect(sea.min[1]).toBeGreaterThanOrEqual(-0.005);
    expect(sea.min[1]).toBeLessThanOrEqual(0.005);
    expect(sea.max[1]).toBeGreaterThanOrEqual(0.07);
    expect(sea.max[1]).toBeLessThanOrEqual(0.11);
    expect(sea.max[2]).toBeGreaterThanOrEqual(0.98);
    expect(sea.max[2]).toBeLessThanOrEqual(1.01);
    expect(sea.materialNames).toContain('sea_water');

    const fog = inspectGlb(path.join(MODELS_DIR, 'hex_fog.glb'));
    expect(fog.min[1]).toBeGreaterThanOrEqual(-0.005);
    expect(fog.min[1]).toBeLessThanOrEqual(0.005);
    expect(fog.max[1]).toBeGreaterThanOrEqual(0.20);
    expect(fog.max[1]).toBeLessThanOrEqual(0.36);
    expect(fog.max[2]).toBeGreaterThanOrEqual(0.97);
    expect(fog.max[2]).toBeLessThanOrEqual(1.01);
    expect(fog.materialNames.length).toBeGreaterThanOrEqual(2);
  });
});
