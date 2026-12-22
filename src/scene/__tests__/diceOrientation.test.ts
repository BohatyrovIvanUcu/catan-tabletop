import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { getDieRotationForFace, type DieFace } from '../DiceRoller';

/**
 * Local glTF face normals for public/models/die.glb:
 * +Y = 1, -Y = 6, +Z = 2, -Z = 5, +X = 3, -X = 4
 */
const DIE_FACE_NORMALS: Record<DieFace, readonly [number, number, number]> = {
  1: [0, 1, 0],
  6: [0, -1, 0],
  2: [0, 0, 1],
  5: [0, 0, -1],
  3: [1, 0, 0],
  4: [-1, 0, 0],
};

describe('getDieRotationForFace', () => {
  it('rotates each glTF die face normal (1..6) cleanly onto +Y (0, 1, 0)', () => {
    const faces: DieFace[] = [1, 2, 3, 4, 5, 6];
    const up = new THREE.Vector3(0, 1, 0);

    for (const face of faces) {
      const [rx, ry, rz] = getDieRotationForFace(face);
      const euler = new THREE.Euler(rx, ry, rz, 'XYZ');
      const [nx, ny, nz] = DIE_FACE_NORMALS[face];
      const transformed = new THREE.Vector3(nx, ny, nz).applyEuler(euler);

      expect(transformed.x).toBeCloseTo(up.x, 5);
      expect(transformed.y).toBeCloseTo(up.y, 5);
      expect(transformed.z).toBeCloseTo(up.z, 5);
    }
  });

  it('keeps opposite faces summing to 7', () => {
    const up = new THREE.Vector3(0, 1, 0);
    const down = new THREE.Vector3(0, -1, 0);

    for (const face of [1, 2, 3, 4, 5, 6] as DieFace[]) {
      const opposite = (7 - face) as DieFace;
      const [rx, ry, rz] = getDieRotationForFace(face);
      const euler = new THREE.Euler(rx, ry, rz, 'XYZ');
      const [ox, oy, oz] = DIE_FACE_NORMALS[opposite];
      const transformedOpp = new THREE.Vector3(ox, oy, oz).applyEuler(euler);

      expect(transformedOpp.distanceTo(down)).toBeLessThan(1e-5);

      const [fx, fy, fz] = DIE_FACE_NORMALS[face];
      const transformedFace = new THREE.Vector3(fx, fy, fz).applyEuler(euler);
      expect(transformedFace.distanceTo(up)).toBeLessThan(1e-5);
    }
  });
});
