import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGameStore } from '../store/gameStore.ts';
import { cloneDieModel } from './materials.ts';

export type DieFace = 1 | 2 | 3 | 4 | 5 | 6;

const DIE_SIZE = 0.36;
const DIE_REST_Y = DIE_SIZE / 2; // 0.18 -> bottom rests at y = 0.00 on table_surface

// Elevated board plane so dice land right in the player's center of vision clear of props & robber
const BOARD_DICE_Y = 0.92;
const BOARD_DICE_SCALE = 1.55;
const REST_DICE_SCALE = 1.0;

// Side wooden table resting spots (out of the way after the graceful sweep-away animation)
const RED_REST_BASE = new THREE.Vector3(6.65, DIE_REST_Y, 0.85);
const YELLOW_REST_BASE = new THREE.Vector3(7.25, DIE_REST_Y, -0.15);
const RED_REST_5_6 = new THREE.Vector3(7.85, DIE_REST_Y, 0.85);
const YELLOW_REST_5_6 = new THREE.Vector3(8.45, DIE_REST_Y, -0.15);
const RED_REST_SF35 = new THREE.Vector3(9.15, DIE_REST_Y, 0.75);
const YELLOW_REST_SF35 = new THREE.Vector3(9.75, DIE_REST_Y, -0.25);
const RED_REST_SF42 = new THREE.Vector3(10.05, DIE_REST_Y, 0.75);
const YELLOW_REST_SF42 = new THREE.Vector3(10.65, DIE_REST_Y, -0.25);
const RED_REST_SF49 = new THREE.Vector3(10.95, DIE_REST_Y, 0.75);
const YELLOW_REST_SF49 = new THREE.Vector3(11.55, DIE_REST_Y, -0.25);

// Launch origins arcing from lower-right toward the center of the Catan island
const RED_LAUNCH = new THREE.Vector3(3.35, 2.95, 3.65);
const YELLOW_LAUNCH = new THREE.Vector3(4.15, 3.25, 2.75);

const NOOP_RAYCAST = () => {};

function disableRaycast(obj: THREE.Object3D): void {
  obj.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      node.raycast = NOOP_RAYCAST;
    }
  });
}

/**
 * Returns [rx, ry, rz] Euler ('XYZ') angles that orient public/models/die.glb
 * so the requested pip face (1..6) points straight up along +Y (0, 1, 0).
 *
 * Verified glTF face normals for die.glb:
 *   +Y = 1, -Y = 6, +Z = 2, -Z = 5, +X = 3, -X = 4
 */
export function getDieRotationForFace(face: DieFace): [number, number, number] {
  switch (face) {
    case 1:
      return [0, 0, 0];
    case 6:
      return [Math.PI, 0, 0];
    case 2:
      return [-Math.PI / 2, 0, 0];
    case 5:
      return [Math.PI / 2, 0, 0];
    case 3:
      return [0, 0, Math.PI / 2];
    case 4:
      return [0, 0, -Math.PI / 2];
  }
}

function clampDieFace(n: number): DieFace {
  const clamped = Math.min(6, Math.max(1, Math.round(n)));
  return clamped as DieFace;
}

function buildSettledQuaternion(face: DieFace, yawRad: number): THREE.Quaternion {
  const [rx, ry, rz] = getDieRotationForFace(face);
  const faceQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'XYZ'));
  const yawQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yawRad);
  return yawQuat.multiply(faceQuat);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function DiceRoller(): React.JSX.Element {
  const { scene } = useGLTF('/models/die.glb');
  const screen = useGameStore((s) => s.screen);
  const gameState = useGameStore((s) => s.gameState);
  const menuPreviewBoard = useGameStore((s) => s.menuPreviewBoard);
  const diceAnimation = useGameStore((s) => s.diceAnimation);
  const botSpeed = useGameStore((s) => s.botSpeed);

  const hexCount =
    screen === 'playing' && gameState
      ? gameState.board.hexes.length
      : menuPreviewBoard.hexes.length;
  const redRest =
    hexCount >= 49
      ? RED_REST_SF49
      : hexCount >= 42
        ? RED_REST_SF42
        : hexCount >= 35
          ? RED_REST_SF35
          : hexCount > 19
            ? RED_REST_5_6
            : RED_REST_BASE;
  const yellowRest =
    hexCount >= 49
      ? YELLOW_REST_SF49
      : hexCount >= 42
        ? YELLOW_REST_SF42
        : hexCount >= 35
          ? YELLOW_REST_SF35
          : hexCount > 19
            ? YELLOW_REST_5_6
            : YELLOW_REST_BASE;

  const redRef = useRef<THREE.Group | null>(null);
  const yellowRef = useRef<THREE.Group | null>(null);

  const redModel = useMemo(() => {
    const model = cloneDieModel(scene, 'red');
    disableRaycast(model);
    return model;
  }, [scene]);
  const yellowModel = useMemo(() => {
    const model = cloneDieModel(scene, 'yellow');
    disableRaycast(model);
    return model;
  }, [scene]);

  const animStateRef = useRef<{
    rollId: number;
    elapsed: number;
    rollDuration: number;
    holdDuration: number;
    exitDuration: number;
    active: boolean;
    d1: DieFace;
    d2: DieFace;
    redBoardPos: THREE.Vector3;
    yellowBoardPos: THREE.Vector3;
    redFinalQuat: THREE.Quaternion;
    yellowFinalQuat: THREE.Quaternion;
    redSpinAxis: THREE.Vector3;
    yellowSpinAxis: THREE.Vector3;
  }>({
    rollId: -1,
    elapsed: 10,
    rollDuration: 0.54,
    holdDuration: 1.25,
    exitDuration: 0.48,
    active: false,
    d1: 6,
    d2: 5,
    redBoardPos: new THREE.Vector3(-0.56, BOARD_DICE_Y, 0.30),
    yellowBoardPos: new THREE.Vector3(0.56, BOARD_DICE_Y, -0.22),
    redFinalQuat: buildSettledQuaternion(6, 0.22),
    yellowFinalQuat: buildSettledQuaternion(5, -0.34),
    redSpinAxis: new THREE.Vector3(1.1, 0.7, -0.6).normalize(),
    yellowSpinAxis: new THREE.Vector3(-0.8, 1.0, 0.7).normalize(),
  });

  const initializedRef = useRef(false);

  useLayoutEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    if (redRef.current) {
      redRef.current.position.copy(redRest);
      redRef.current.scale.setScalar(REST_DICE_SCALE);
      redRef.current.quaternion.copy(animStateRef.current.redFinalQuat);
    }
    if (yellowRef.current) {
      yellowRef.current.position.copy(yellowRest);
      yellowRef.current.scale.setScalar(REST_DICE_SCALE);
      yellowRef.current.quaternion.copy(animStateRef.current.yellowFinalQuat);
    }
  }, [redRest, yellowRest]);

  useEffect(() => {
    if (!diceAnimation) {
      animStateRef.current.rollId = -1;
      animStateRef.current.active = false;
      const redGroup = redRef.current;
      const yellowGroup = yellowRef.current;
      if (redGroup) {
        redGroup.position.copy(redRest);
        redGroup.scale.setScalar(REST_DICE_SCALE);
        redGroup.quaternion.copy(buildSettledQuaternion(6, 0.22));
      }
      if (yellowGroup) {
        yellowGroup.position.copy(yellowRest);
        yellowGroup.scale.setScalar(REST_DICE_SCALE);
        yellowGroup.quaternion.copy(buildSettledQuaternion(5, -0.34));
      }
      return;
    }

    if (diceAnimation.rollId !== animStateRef.current.rollId) {
      const d1 = clampDieFace(diceAnimation.d1);
      const d2 = clampDieFace(diceAnimation.d2);
      const seedA = ((diceAnimation.rollId * 37) % 100) / 100;
      const seedB = ((diceAnimation.rollId * 73 + 19) % 100) / 100;
      const redYaw = 0.16 + (seedA - 0.5) * 0.42;
      const yellowYaw = -0.24 + (0.5 - seedB) * 0.42;

      const fast = botSpeed === 2;
      animStateRef.current = {
        rollId: diceAnimation.rollId,
        elapsed: 0,
        rollDuration: fast ? 0.30 : 0.56,
        holdDuration: fast ? 0.65 : 1.35,
        exitDuration: fast ? 0.28 : 0.50,
        active: true,
        d1,
        d2,
        redBoardPos: new THREE.Vector3(
          -0.56 + (seedA - 0.5) * 0.28,
          BOARD_DICE_Y,
          0.32 + (seedB - 0.5) * 0.24,
        ),
        yellowBoardPos: new THREE.Vector3(
          0.56 + (seedB - 0.5) * 0.28,
          BOARD_DICE_Y,
          -0.22 + (seedA - 0.5) * 0.24,
        ),
        redFinalQuat: buildSettledQuaternion(d1, redYaw),
        yellowFinalQuat: buildSettledQuaternion(d2, yellowYaw),
        redSpinAxis: new THREE.Vector3(1.0 + seedA * 0.5, 0.8, -0.7).normalize(),
        yellowSpinAxis: new THREE.Vector3(-0.9, 1.1, 0.6 + seedB * 0.4).normalize(),
      };
    }
  }, [diceAnimation, botSpeed, redRest, yellowRest]);

  useFrame((_, delta) => {
    const redGroup = redRef.current;
    const yellowGroup = yellowRef.current;
    if (!redGroup || !yellowGroup) return;

    const anim = animStateRef.current;
    if (!anim.active) return;

    const totalDuration = anim.rollDuration + anim.holdDuration + anim.exitDuration;
    anim.elapsed = Math.min(totalDuration, anim.elapsed + Math.min(delta, 0.05));

    if (anim.elapsed <= anim.rollDuration) {
      // Stage 1: Toss & bounce onto the center of the Catan island
      const t = anim.rollDuration > 0 ? anim.elapsed / anim.rollDuration : 1;
      const eased = 1 - Math.pow(1 - t, 3);
      const bounceEnvelope = Math.pow(1 - t, 1.35);
      const bounce = Math.abs(Math.sin(t * Math.PI * 2.5)) * bounceEnvelope;
      const scale = THREE.MathUtils.lerp(1.15, BOARD_DICE_SCALE, eased);

      redGroup.position.lerpVectors(RED_LAUNCH, anim.redBoardPos, eased);
      redGroup.position.y = BOARD_DICE_Y + bounce * 1.45;
      redGroup.scale.setScalar(scale);

      yellowGroup.position.lerpVectors(YELLOW_LAUNCH, anim.yellowBoardPos, eased);
      yellowGroup.position.y = BOARD_DICE_Y + bounce * 1.65;
      yellowGroup.scale.setScalar(scale);

      const remainingSpin = (1 - eased) * Math.PI * 4.5;
      const spinRed = new THREE.Quaternion().setFromAxisAngle(anim.redSpinAxis, remainingSpin);
      const spinYellow = new THREE.Quaternion().setFromAxisAngle(
        anim.yellowSpinAxis,
        remainingSpin * 1.12,
      );

      redGroup.quaternion.copy(anim.redFinalQuat).multiply(spinRed);
      yellowGroup.quaternion.copy(anim.yellowFinalQuat).multiply(spinYellow);
      return;
    }

    const holdEnd = anim.rollDuration + anim.holdDuration;
    if (anim.elapsed <= holdEnd) {
      // Stage 2: Clear readable pause right on the center of the board
      const holdElapsed = anim.elapsed - anim.rollDuration;
      const pop = holdElapsed < 0.14 ? Math.sin((holdElapsed / 0.14) * Math.PI) * 0.09 : 0;

      redGroup.position.copy(anim.redBoardPos);
      redGroup.quaternion.copy(anim.redFinalQuat);
      redGroup.scale.setScalar(BOARD_DICE_SCALE + pop);

      yellowGroup.position.copy(anim.yellowBoardPos);
      yellowGroup.quaternion.copy(anim.yellowFinalQuat);
      yellowGroup.scale.setScalar(BOARD_DICE_SCALE + pop);
      return;
    }

    // Stage 3: Graceful sweep-away arc off the board onto the side wooden table
    const exitT = Math.min(1, (anim.elapsed - holdEnd) / Math.max(0.01, anim.exitDuration));
    const u = easeInOutCubic(exitT);
    const arcLift = Math.sin(u * Math.PI) * 0.9;
    const scale = THREE.MathUtils.lerp(BOARD_DICE_SCALE, REST_DICE_SCALE, u);

    redGroup.position.lerpVectors(anim.redBoardPos, redRest, u);
    redGroup.position.y += arcLift;
    redGroup.scale.setScalar(scale);
    redGroup.quaternion.copy(anim.redFinalQuat);

    yellowGroup.position.lerpVectors(anim.yellowBoardPos, yellowRest, u);
    yellowGroup.position.y += arcLift * 1.08;
    yellowGroup.scale.setScalar(scale);
    yellowGroup.quaternion.copy(anim.yellowFinalQuat);

    if (exitT >= 1) {
      redGroup.position.copy(redRest);
      redGroup.scale.setScalar(REST_DICE_SCALE);
      redGroup.quaternion.copy(anim.redFinalQuat);
      yellowGroup.position.copy(yellowRest);
      yellowGroup.scale.setScalar(REST_DICE_SCALE);
      yellowGroup.quaternion.copy(anim.yellowFinalQuat);
      anim.active = false;
    }
  });

  return (
    <group name="dice-roller">
      <group ref={redRef}>
        <primitive object={redModel} />
      </group>
      <group ref={yellowRef}>
        <primitive object={yellowModel} />
      </group>
    </group>
  );
}
