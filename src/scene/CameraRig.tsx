import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useGameStore, type CameraPreset } from '../store/gameStore.ts';

const PRESET_TARGETS: Record<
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

const MIN_POLAR_ANGLE = THREE.MathUtils.degToRad(15);
const MAX_POLAR_ANGLE = THREE.MathUtils.degToRad(68);
const MIN_DISTANCE = 6.5;
const MAX_DISTANCE = 18.5;
const PAN_CLAMP_X = 4.5;
const PAN_CLAMP_Z = 4.2;

const MENU_SCRATCH_POS = new THREE.Vector3();
const MENU_TARGET = new THREE.Vector3(0, 0.25, 0);

export function CameraRig(): React.JSX.Element {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();

  const screen = useGameStore((s) => s.screen);
  const cameraPreset = useGameStore((s) => s.cameraPreset);

  const transitionRef = useRef<{
    active: boolean;
    desiredPos: THREE.Vector3;
    desiredTarget: THREE.Vector3;
  }>({
    active: false,
    desiredPos: PRESET_TARGETS.table45.position.clone(),
    desiredTarget: PRESET_TARGETS.table45.target.clone(),
  });

  const menuAngleRef = useRef(0.25);

  useEffect(() => {
    if (screen === 'menu') {
      transitionRef.current.active = false;
      return;
    }
    const preset = PRESET_TARGETS[cameraPreset];
    transitionRef.current.desiredPos.copy(preset.position);
    transitionRef.current.desiredTarget.copy(preset.target);
    transitionRef.current.active = true;
  }, [cameraPreset, screen]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    const dt = Math.min(delta, 0.1);

    if (screen === 'menu') {
      menuAngleRef.current += dt * 0.085;
      const radius = 11.4;
      const desiredX = Math.sin(menuAngleRef.current) * radius;
      const desiredZ = Math.cos(menuAngleRef.current) * radius;
      const desiredY = 7.35 + Math.sin(menuAngleRef.current * 0.7) * 0.35;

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

    // Clamp pan target within the table boundary
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -PAN_CLAMP_X, PAN_CLAMP_X);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, -PAN_CLAMP_Z, PAN_CLAMP_Z);
    controls.target.y = 0.2;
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
      panSpeed={0.65}
      rotateSpeed={0.75}
      zoomSpeed={0.85}
      minPolarAngle={MIN_POLAR_ANGLE}
      maxPolarAngle={MAX_POLAR_ANGLE}
      minDistance={MIN_DISTANCE}
      maxDistance={MAX_DISTANCE}
      onStart={() => {
        transitionRef.current.active = false;
      }}
    />
  );
}
