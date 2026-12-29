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

const PRESET_TARGETS_SF35: Record<
  CameraPreset,
  { position: THREE.Vector3; target: THREE.Vector3 }
> = {
  table45: {
    position: new THREE.Vector3(0.3, 16.8, 13.0),
    target: new THREE.Vector3(0.2, 0.2, 0.35),
  },
  top: {
    position: new THREE.Vector3(0.2, 23.0, 6.6),
    target: new THREE.Vector3(0.2, 0.2, 0.5),
  },
};

const PRESET_TARGETS_SF42: Record<
  CameraPreset,
  { position: THREE.Vector3; target: THREE.Vector3 }
> = {
  table45: {
    position: new THREE.Vector3(0.3, 18.0, 13.8),
    target: new THREE.Vector3(0.2, 0.2, 0.35),
  },
  top: {
    position: new THREE.Vector3(0.2, 24.6, 7.0),
    target: new THREE.Vector3(0.2, 0.2, 0.5),
  },
};

const PRESET_TARGETS_SF49: Record<
  CameraPreset,
  { position: THREE.Vector3; target: THREE.Vector3 }
> = {
  table45: {
    position: new THREE.Vector3(0.3, 19.4, 14.6),
    target: new THREE.Vector3(0.2, 0.2, 0.35),
  },
  top: {
    position: new THREE.Vector3(0.2, 26.2, 7.4),
    target: new THREE.Vector3(0.2, 0.2, 0.5),
  },
};

const PRESET_TARGETS_SF56: Record<
  CameraPreset,
  { position: THREE.Vector3; target: THREE.Vector3 }
> = {
  table45: {
    position: new THREE.Vector3(0.3, 21.0, 15.6),
    target: new THREE.Vector3(0.2, 0.2, 0.35),
  },
  top: {
    position: new THREE.Vector3(0.2, 28.4, 7.8),
    target: new THREE.Vector3(0.2, 0.2, 0.5),
  },
};

const PRESET_TARGETS_SF63: Record<
  CameraPreset,
  { position: THREE.Vector3; target: THREE.Vector3 }
> = {
  table45: {
    position: new THREE.Vector3(0.3, 22.8, 16.8),
    target: new THREE.Vector3(0.2, 0.2, 0.35),
  },
  top: {
    position: new THREE.Vector3(0.2, 30.8, 8.2),
    target: new THREE.Vector3(0.2, 0.2, 0.5),
  },
};

const MIN_POLAR_ANGLE = THREE.MathUtils.degToRad(15);
const MAX_POLAR_ANGLE = THREE.MathUtils.degToRad(68);
const MIN_DISTANCE = 5.5;
const MAX_DISTANCE_BASE = 18.5;
const MAX_DISTANCE_5_6 = 24.5;
const MAX_DISTANCE_SF35 = 28.0;
const MAX_DISTANCE_SF42 = 30.0;
const MAX_DISTANCE_SF49 = 32.0;
const MAX_DISTANCE_SF56 = 35.0;
const MAX_DISTANCE_SF63 = 38.5;
const PAN_CLAMP_X_BASE = 4.5;
const PAN_CLAMP_Z_BASE = 4.2;
const PAN_CLAMP_X_5_6 = 6.8;
const PAN_CLAMP_Z_5_6 = 6.5;
const PAN_CLAMP_X_SF35 = 9.2;
const PAN_CLAMP_Z_SF35 = 8.0;
const PAN_CLAMP_X_SF42 = 10.2;
const PAN_CLAMP_Z_SF42 = 8.4;
const PAN_CLAMP_X_SF49 = 11.2;
const PAN_CLAMP_Z_SF49 = 8.6;
const PAN_CLAMP_X_SF56 = 12.4;
const PAN_CLAMP_Z_SF56 = 9.0;
const PAN_CLAMP_X_SF63 = 13.6;
const PAN_CLAMP_Z_SF63 = 9.4;

const MENU_SCRATCH_POS = new THREE.Vector3();
const MENU_TARGET = new THREE.Vector3(0, 0.25, 0);

export function CameraRig(): React.JSX.Element {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera, size } = useThree();
  const isCompactLandscape = size.height <= 600 && size.width > size.height;
  const distanceMultiplier = isCompactLandscape ? 1.1 : 1.0;
  const maxDistanceMultiplier = isCompactLandscape ? 1.15 : 1.0;

  const screen = useGameStore((s) => s.screen);
  const cameraPreset = useGameStore((s) => s.cameraPreset);
  const cameraResetTick = useGameStore((s) => s.cameraResetTick);
  const gameState = useGameStore((s) => s.gameState);
  const menuPreviewBoard = useGameStore((s) => s.menuPreviewBoard);

  const hexCount =
    screen === 'playing' && gameState
      ? gameState.board.hexes.length
      : menuPreviewBoard.hexes.length;
  const sizeKey =
    hexCount >= 63
      ? 'sf63'
      : hexCount >= 56
        ? 'sf56'
        : hexCount >= 49
          ? 'sf49'
          : hexCount >= 42
            ? 'sf42'
            : hexCount >= 35
              ? 'sf35'
              : hexCount > 19
                ? '5_6'
                : 'base';
  const presetTargets =
    sizeKey === 'sf63'
      ? PRESET_TARGETS_SF63
      : sizeKey === 'sf56'
        ? PRESET_TARGETS_SF56
        : sizeKey === 'sf49'
          ? PRESET_TARGETS_SF49
          : sizeKey === 'sf42'
            ? PRESET_TARGETS_SF42
            : sizeKey === 'sf35'
              ? PRESET_TARGETS_SF35
              : sizeKey === '5_6'
                ? PRESET_TARGETS_5_6
                : PRESET_TARGETS_BASE;
  const maxDistance =
    (sizeKey === 'sf63'
      ? MAX_DISTANCE_SF63
      : sizeKey === 'sf56'
        ? MAX_DISTANCE_SF56
        : sizeKey === 'sf49'
          ? MAX_DISTANCE_SF49
          : sizeKey === 'sf42'
            ? MAX_DISTANCE_SF42
            : sizeKey === 'sf35'
              ? MAX_DISTANCE_SF35
              : sizeKey === '5_6'
                ? MAX_DISTANCE_5_6
                : MAX_DISTANCE_BASE) * maxDistanceMultiplier;
  const panClampX =
    sizeKey === 'sf63'
      ? PAN_CLAMP_X_SF63
      : sizeKey === 'sf56'
        ? PAN_CLAMP_X_SF56
        : sizeKey === 'sf49'
          ? PAN_CLAMP_X_SF49
          : sizeKey === 'sf42'
            ? PAN_CLAMP_X_SF42
            : sizeKey === 'sf35'
              ? PAN_CLAMP_X_SF35
              : sizeKey === '5_6'
                ? PAN_CLAMP_X_5_6
                : PAN_CLAMP_X_BASE;
  const panClampZ =
    sizeKey === 'sf63'
      ? PAN_CLAMP_Z_SF63
      : sizeKey === 'sf56'
        ? PAN_CLAMP_Z_SF56
        : sizeKey === 'sf49'
          ? PAN_CLAMP_Z_SF49
          : sizeKey === 'sf42'
            ? PAN_CLAMP_Z_SF42
            : sizeKey === 'sf35'
              ? PAN_CLAMP_Z_SF35
              : sizeKey === '5_6'
                ? PAN_CLAMP_Z_5_6
                : PAN_CLAMP_Z_BASE;
  const menuRadius =
    sizeKey === 'sf63'
      ? 21.4
      : sizeKey === 'sf56'
        ? 20.0
        : sizeKey === 'sf49'
          ? 18.6
          : sizeKey === 'sf42'
            ? 17.4
            : sizeKey === 'sf35'
              ? 16.0
              : sizeKey === '5_6'
                ? 14.2
                : 11.4;
  const menuHeight =
    sizeKey === 'sf63'
      ? 13.8
      : sizeKey === 'sf56'
        ? 13.0
        : sizeKey === 'sf49'
          ? 12.2
          : sizeKey === 'sf42'
            ? 11.2
            : sizeKey === 'sf35'
              ? 10.4
              : sizeKey === '5_6'
                ? 9.2
                : 7.35;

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
    const controls = controlsRef.current;
    if (!controls) return;
    controls.touches.ONE = THREE.TOUCH.PAN;
    controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;
  }, []);

  useEffect(() => {
    if (screen === 'menu') {
      transitionRef.current.active = false;
      return;
    }
    const preset = presetTargets[cameraPreset];
    transitionRef.current.desiredTarget.copy(preset.target);
    transitionRef.current.desiredPos
      .copy(preset.position)
      .sub(preset.target)
      .multiplyScalar(distanceMultiplier)
      .add(preset.target);
    transitionRef.current.active = true;
  }, [cameraPreset, cameraResetTick, screen, sizeKey, presetTargets, distanceMultiplier]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    const dt = Math.min(delta, 0.1);

    if (screen === 'menu') {
      menuAngleRef.current += dt * 0.085;
      const desiredX = Math.sin(menuAngleRef.current) * menuRadius;
      const desiredZ = Math.cos(menuAngleRef.current) * menuRadius;
      const desiredY = menuHeight + Math.sin(menuAngleRef.current * 0.7) * 0.35;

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
      touches={{
        ONE: THREE.TOUCH.PAN,
        TWO: THREE.TOUCH.DOLLY_ROTATE,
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
