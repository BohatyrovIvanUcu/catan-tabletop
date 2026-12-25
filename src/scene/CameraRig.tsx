import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useGameStore, type CameraPreset } from '../store/gameStore.ts';

const PRESET_TARGETS_BASE: Record<
  CameraPreset,
  { position: THREE.Vector3; target: THREE.Vector3 }
> = {
  table45: {
    position: new THREE.Vector3(0.4, 9.4, 10.8),
    target: new THREE.Vector3(0.2, 0.2, 0.55),
  },
  top: {
    position: new THREE.Vector3(0.2, 15.2, 5.15),
    target: new THREE.Vector3(0.2, 0.2, 0.8),
  },
};

const PRESET_TARGETS_5_6: Record<
  CameraPreset,
  { position: THREE.Vector3; target: THREE.Vector3 }
> = {
  table45: {
    position: new THREE.Vector3(0.3, 14.5, 10.0),
    target: new THREE.Vector3(0.3, 0.2, 0.3),
  },
  top: {
    position: new THREE.Vector3(0.2, 19.2, 6.2),
    target: new THREE.Vector3(0.2, 0.2, 0.7),
  },
};

const MIN_POLAR_ANGLE = THREE.MathUtils.degToRad(15);
const MAX_POLAR_ANGLE = THREE.MathUtils.degToRad(68);
const MIN_DISTANCE = 5.5;
const MAX_DISTANCE_BASE = 18.5;
const MAX_DISTANCE_5_6 = 24.5;
const PAN_CLAMP_X_BASE = 4.5;
const PAN_CLAMP_Z_BASE = 4.2;
const PAN_CLAMP_X_5_6 = 6.8;
const PAN_CLAMP_Z_5_6 = 6.5;

const MENU_SCRATCH_POS = new THREE.Vector3();
const MENU_TARGET = new THREE.Vector3(0, 0.25, 0);

export function CameraRig(): React.JSX.Element {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();

  const screen = useGameStore((s) => s.screen);
  const cameraPreset = useGameStore((s) => s.cameraPreset);
  const cameraResetTick = useGameStore((s) => s.cameraResetTick);
  const gameState = useGameStore((s) => s.gameState);
  const menuPreviewBoard = useGameStore((s) => s.menuPreviewBoard);

  const isExpansion =
    (screen === 'playing' && gameState
      ? gameState.board.hexes.length
      : menuPreviewBoard.hexes.length) > 19;
  const presetTargets = isExpansion ? PRESET_TARGETS_5_6 : PRESET_TARGETS_BASE;
  const maxDistance = isExpansion ? MAX_DISTANCE_5_6 : MAX_DISTANCE_BASE;
  const panClampX = isExpansion ? PAN_CLAMP_X_5_6 : PAN_CLAMP_X_BASE;
  const panClampZ = isExpansion ? PAN_CLAMP_Z_5_6 : PAN_CLAMP_Z_BASE;

  const transitionRef = useRef<{
    active: boolean;
    desiredPos: THREE.Vector3;
    desiredTarget: THREE.Vector3;
  }>({
    active: false,
    desiredPos: PRESET_TARGETS_BASE.table45.position.clone(),
    desiredTarget: PRESET_TARGETS_BASE.table45.target.clone(),
  });

  const menuAngleRef = useRef(0.25);

  useEffect(() => {
    if (screen === 'menu') {
      transitionRef.current.active = false;
      return;
    }
    const preset = presetTargets[cameraPreset];
    transitionRef.current.desiredPos.copy(preset.position);
    transitionRef.current.desiredTarget.copy(preset.target);
    transitionRef.current.active = true;
  }, [cameraPreset, cameraResetTick, screen, isExpansion, presetTargets]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    const dt = Math.min(delta, 0.1);

    if (screen === 'menu') {
      menuAngleRef.current += dt * 0.085;
      const radius = isExpansion ? 14.2 : 11.4;
      const desiredX = Math.sin(menuAngleRef.current) * radius;
      const desiredZ = Math.cos(menuAngleRef.current) * radius;
      const desiredY = (isExpansion ? 9.2 : 7.35) + Math.sin(menuAngleRef.current * 0.7) * 0.35;

      const lerpAlpha = 1 - Math.exp(-3.5 * dt);
      MENU_SCRATCH_POS.set(desiredX, desiredY, desiredZ);
      camera.position.lerp(MENU_SCRATCH_POS, lerpAlpha);
      controls.target.lerp(MENU_TARGET, lerpAlpha);
      controls.update();
      return;
    }

    if (transitionRef.current.active) {
      const alpha = 1 - Math.exp(-6.5 * dt);
      camera.position.lerp(transitionRef.current.desiredPos, alpha);
      controls.target.lerp(transitionRef.current.desiredTarget, alpha);

      const posDist = camera.position.distanceTo(transitionRef.current.desiredPos);
      const targetDist = controls.target.distanceTo(transitionRef.current.desiredTarget);
      if (posDist < 0.025 && targetDist < 0.025) {
        camera.position.copy(transitionRef.current.desiredPos);
        controls.target.copy(transitionRef.current.desiredTarget);
        transitionRef.current.active = false;
      }
    }

    // Clamp pan target within the table boundary while shifting camera identically
    const clampedX = THREE.MathUtils.clamp(controls.target.x, -panClampX, panClampX);
    const clampedZ = THREE.MathUtils.clamp(controls.target.z, -panClampZ, panClampZ);
    const clampDx = clampedX - controls.target.x;
    const clampDz = clampedZ - controls.target.z;
    controls.target.x = clampedX;
    controls.target.z = clampedZ;
    controls.target.y = 0.2;
    camera.position.x += clampDx;
    camera.position.z += clampDz;
    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={screen === 'playing'}
      enableDamping
      dampingFactor={0.075}
      enablePan
      screenSpacePanning={false}
      panSpeed={1.0}
      rotateSpeed={0.75}
      zoomSpeed={0.85}
      mouseButtons={{
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.PAN,
        RIGHT: THREE.MOUSE.PAN,
      }}
      minPolarAngle={MIN_POLAR_ANGLE}
      maxPolarAngle={MAX_POLAR_ANGLE}
      minDistance={MIN_DISTANCE}
      maxDistance={maxDistance}
      onStart={() => {
        transitionRef.current.active = false;
      }}
    />
  );
}
