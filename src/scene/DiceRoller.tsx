import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGameStore } from '../store/gameStore.ts';
import { cloneDieModel } from './materials.ts';

export type DieFace = 1 | 2 | 3 | 4 | 5 | 6;

const DIE_SIZE = 0.36;
const DIE_REST_Y = DIE_SIZE / 2; // 0.18 -> bottom plane at y = 0.00 on table_surface

// Landing coordinates clearly to the right of sea_frame.glb (x <= 5.95) and south of tray 3 (z <= -1.7)
const RED_START = new THREE.Vector3(6.25, 2.35, 3.1);
const RED_END = new THREE.Vector3(6.95, DIE_REST_Y, 0.65);

const YELLOW_START = new THREE.Vector3(7.45, 2.55, 2.5);
const YELLOW_END = new THREE.Vector3(7.65, DIE_REST_Y, -0.35);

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

export function DiceRoller(): React.JSX.Element {
  const { scene } = useGLTF('/models/die.glb');
  const diceAnimation = useGameStore((s) => s.diceAnimation);
  const botSpeed = useGameStore((s) => s.botSpeed);

  const redRef = useRef<THREE.Group | null>(null);
  const yellowRef = useRef<THREE.Group | null>(null);

  const redModel = useMemo(() => cloneDieModel(scene, 'red'), [scene]);
  const yellowModel = useMemo(() => cloneDieModel(scene, 'yellow'), [scene]);

  const animStateRef = useRef<{
    rollId: number;
    elapsed: number;
    duration: number;
    active: boolean;
    d1: DieFace;
    d2: DieFace;
    redFinalQuat: THREE.Quaternion;
    yellowFinalQuat: THREE.Quaternion;
    redSpinAxis: THREE.Vector3;
    yellowSpinAxis: THREE.Vector3;
  }>({
    rollId: -1,
    elapsed: 1,
    duration: 0.45,
    active: false,
    d1: 6,
    d2: 5,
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
      redRef.current.position.copy(RED_END);
      redRef.current.quaternion.copy(animStateRef.current.redFinalQuat);
    }
    if (yellowRef.current) {
      yellowRef.current.position.copy(YELLOW_END);
      yellowRef.current.quaternion.copy(animStateRef.current.yellowFinalQuat);
    }
  }, []);

  useEffect(() => {
    if (!diceAnimation) {
      animStateRef.current.rollId = -1;
      animStateRef.current.active = false;
      const redGroup = redRef.current;
      const yellowGroup = yellowRef.current;
      if (redGroup) {
        redGroup.position.copy(RED_END);
        redGroup.quaternion.copy(buildSettledQuaternion(6, 0.22));
      }
      if (yellowGroup) {
        yellowGroup.position.copy(YELLOW_END);
        yellowGroup.quaternion.copy(buildSettledQuaternion(5, -0.34));
      }
      return;
    }

    if (diceAnimation.rollId !== animStateRef.current.rollId) {
      const d1 = clampDieFace(diceAnimation.d1);
      const d2 = clampDieFace(diceAnimation.d2);
      const seedTilt = ((diceAnimation.rollId * 37) % 100) / 100;
      const redYaw = 0.18 + (seedTilt - 0.5) * 0.45;
      const yellowYaw = -0.28 + (0.5 - seedTilt) * 0.45;

      animStateRef.current = {
        rollId: diceAnimation.rollId,
        elapsed: 0,
        duration: botSpeed === 2 ? 0.22 : 0.44,
        active: true,
        d1,
        d2,
        redFinalQuat: buildSettledQuaternion(d1, redYaw),
        yellowFinalQuat: buildSettledQuaternion(d2, yellowYaw),
        redSpinAxis: new THREE.Vector3(1.0 + seedTilt * 0.5, 0.8, -0.7).normalize(),
        yellowSpinAxis: new THREE.Vector3(-0.9, 1.1, 0.6 + seedTilt * 0.4).normalize(),
      };
    }
  }, [diceAnimation, botSpeed]);

  useFrame((_, delta) => {
    const redGroup = redRef.current;
    const yellowGroup = yellowRef.current;
    if (!redGroup || !yellowGroup) return;

    const anim = animStateRef.current;
    if (!anim.active) return;

    anim.elapsed = Math.min(anim.duration, anim.elapsed + Math.min(delta, 0.05));
    const t = anim.duration > 0 ? anim.elapsed / anim.duration : 1;
    const eased = 1 - Math.pow(1 - t, 3);

    // 2.5 damped bounces along the tabletop path
    const bounceEnvelope = Math.pow(1 - t, 1.35);
    const bounce = Math.abs(Math.sin(t * Math.PI * 2.5)) * bounceEnvelope;

    redGroup.position.lerpVectors(RED_START, RED_END, eased);
    redGroup.position.y = DIE_REST_Y + bounce * 1.15;

    yellowGroup.position.lerpVectors(YELLOW_START, YELLOW_END, eased);
    yellowGroup.position.y = DIE_REST_Y + bounce * 1.35;

    // Spin into exact target face orientation
    const remainingSpin = (1 - eased) * Math.PI * 4.5;
    const spinRed = new THREE.Quaternion().setFromAxisAngle(anim.redSpinAxis, remainingSpin);
    const spinYellow = new THREE.Quaternion().setFromAxisAngle(
      anim.yellowSpinAxis,
      remainingSpin * 1.12,
    );

    redGroup.quaternion.copy(anim.redFinalQuat).multiply(spinRed);
    yellowGroup.quaternion.copy(anim.yellowFinalQuat).multiply(spinYellow);

    if (t >= 1) {
      redGroup.position.copy(RED_END);
      redGroup.quaternion.copy(anim.redFinalQuat);
      yellowGroup.position.copy(YELLOW_END);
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
