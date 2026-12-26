import { describe, expect, it } from 'vitest';
import {
  WINDMILL_AXIS_GLTF,
  computeFogRevealMotion,
  computeHarborBoatMotion,
  computeSheepPose,
  computeWindmillAngle,
  getPastureSurfaceY,
} from '../boardAnimationMath.ts';

// Static obstacle positions converted from hex_pasture.sculta: (x, y)_sculta -> (x, -y)_gltf
const OBSTACLES: ReadonlyArray<{ name: string; x: number; z: number; minClear: number }> = [
  { name: 'north-west tree trunk', x: -0.48, z: -0.24, minClear: 0.14 },
  { name: 'north-east tree trunk', x: 0.49, z: -0.22, minClear: 0.14 },
  { name: 'water trough', x: -0.36, z: 0.34, minClear: 0.14 },
  { name: 'hay bale', x: 0.38, z: 0.35, minClear: 0.14 },
];

describe('boardAnimationMath', () => {
  it('keeps all roaming sheep inside pasture clearance ring and clear of props', () => {
    for (let hexId = 0; hexId < 19; hexId++) {
      for (const sheepIndex of [0, 1, 2] as const) {
        for (let step = 0; step < 200; step++) {
          const t = (step / 199) * 60;
          const pose = computeSheepPose(hexId, sheepIndex, t);

          expect(Number.isFinite(pose.x)).toBe(true);
          expect(Number.isFinite(pose.y)).toBe(true);
          expect(Number.isFinite(pose.z)).toBe(true);
          expect(Number.isFinite(pose.yaw)).toBe(true);
          expect(Number.isFinite(pose.pitch)).toBe(true);

          const r = Math.hypot(pose.x, pose.z);
          expect(
            r,
            `hex=${hexId} sheep=${sheepIndex} t=${t.toFixed(2)} r=${r.toFixed(3)} < 0.33`,
          ).toBeGreaterThanOrEqual(0.33);
          expect(
            r,
            `hex=${hexId} sheep=${sheepIndex} t=${t.toFixed(2)} r=${r.toFixed(3)} > 0.72`,
          ).toBeLessThanOrEqual(0.72);

          expect(
            pose.y,
            `hex=${hexId} sheep=${sheepIndex} t=${t.toFixed(2)} y=${pose.y.toFixed(3)} < 0.154`,
          ).toBeGreaterThanOrEqual(0.154);

          for (const obs of OBSTACLES) {
            const dist = Math.hypot(pose.x - obs.x, pose.z - obs.z);
            expect(
              dist,
              `hex=${hexId} sheep=${sheepIndex} t=${t.toFixed(2)} too close to ${obs.name}: ${dist.toFixed(3)}`,
            ).toBeGreaterThanOrEqual(obs.minClear);
          }
        }
      }
    }
  });

  it('computes pasture surface height above base plate on mounds', () => {
    expect(getPastureSurfaceY(0, 0)).toBeGreaterThanOrEqual(0.154);
    expect(getPastureSurfaceY(0.1, 0.49)).toBeGreaterThan(0.18);
  });

  it('advances windmill angle strictly monotonically with distinct speeds per hex', () => {
    const axisLen = Math.hypot(...WINDMILL_AXIS_GLTF);
    expect(axisLen).toBeCloseTo(1, 5);

    for (let hexId = 0; hexId < 5; hexId++) {
      let prev = computeWindmillAngle(hexId, 0);
      for (let i = 1; i <= 40; i++) {
        const next = computeWindmillAngle(hexId, i * 0.5);
        expect(next).toBeGreaterThan(prev);
        prev = next;
      }
    }

    const a0 = computeWindmillAngle(0, 10);
    const a1 = computeWindmillAngle(1, 10);
    expect(a0).not.toBeCloseTo(a1, 3);
  });

  it('produces finite, bounded gentle harbor boat oscillations', () => {
    for (let harborId = 0; harborId < 9; harborId++) {
      for (let i = 0; i < 60; i++) {
        const m = computeHarborBoatMotion(harborId, i * 0.25);
        expect(Number.isFinite(m.dy)).toBe(true);
        expect(Math.abs(m.dy)).toBeLessThanOrEqual(0.012);
        expect(Math.abs(m.rollZ)).toBeLessThanOrEqual(0.06);
        expect(Math.abs(m.pitchX)).toBeLessThanOrEqual(0.04);
        expect(Math.abs(m.yawY)).toBeLessThanOrEqual(0.035);
      }
    }
  });

  it('computes smooth fog reveal motion for land and sea tiles', () => {
    const landStart = computeFogRevealMotion(0, true);
    expect(landStart.hexY).toBeCloseTo(-0.34, 5);
    expect(landStart.cloudOpacity).toBeCloseTo(1, 5);
    expect(landStart.tokenVisible).toBe(false);
    expect(landStart.coastY).toBeCloseTo(-0.22, 5);

    const landMid = computeFogRevealMotion(0.5, true);
    expect(landMid.hexY).toBeGreaterThan(-0.34);
    expect(landMid.cloudY).toBeGreaterThan(0);
    expect(landMid.cloudOpacity).toBeGreaterThan(0);
    expect(landMid.cloudOpacity).toBeLessThan(1);
    expect(landMid.tokenVisible).toBe(false);
    expect(landMid.rippleOpacity).toBeGreaterThan(0);
    expect(landMid.goldHaloOpacity).toBeGreaterThan(0);

    const landEnd = computeFogRevealMotion(1, true);
    expect(landEnd.hexY).toBeCloseTo(0, 5);
    expect(landEnd.hexScale).toBeCloseTo(1, 5);
    expect(landEnd.coastY).toBeCloseTo(0, 5);
    expect(landEnd.cloudOpacity).toBeCloseTo(0, 5);
    expect(landEnd.tokenVisible).toBe(true);
    expect(landEnd.tokenYOffset).toBeCloseTo(0, 5);
    expect(landEnd.tokenScale).toBeCloseTo(1, 5);

    const seaStart = computeFogRevealMotion(0, false);
    const seaMid = computeFogRevealMotion(0.5, false);
    const seaEnd = computeFogRevealMotion(1, false);
    expect(seaStart.hexY).toBe(0);
    expect(seaMid.hexY).toBe(0);
    expect(seaEnd.hexY).toBe(0);
    expect(seaStart.cloudOpacity).toBeCloseTo(1, 5);
    expect(seaEnd.cloudOpacity).toBeCloseTo(0, 5);
  });
});
