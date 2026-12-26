import { useGLTF } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { PlayerColor } from '../../engine/types.ts';
import { PLAYER_COLOR_HEX } from '../../scene/materials.ts';
import type { RulesModelId } from './rulesContent.ts';

interface RulesModelViewerProps {
  modelId: RulesModelId;
  playerColor?: PlayerColor;
  className?: string;
  label?: string;
  autoRotate?: boolean;
  initialRotationY?: number;
  rotationSpeed?: number;
}

const MODEL_PATHS: Record<RulesModelId, string> = {
  settlement: '/models/settlement.glb',
  city: '/models/city.glb',
  road: '/models/road.glb',
  ship: '/models/ship.glb',
  robber: '/models/robber.glb',
  pirate: '/models/pirate.glb',
  hex_forest: '/models/hex_forest.glb',
  hex_hills: '/models/hex_hills.glb',
  hex_pasture: '/models/hex_pasture.glb',
  hex_fields: '/models/hex_fields.glb',
  hex_mountains: '/models/hex_mountains.glb',
  hex_desert: '/models/hex_desert.glb',
  hex_gold: '/models/hex_gold.glb',
  hex_fog: '/models/hex_fog.glb',
  harbor_pier: '/models/harbor_pier.glb',
};

const PLAYER_COLORED_MODELS = new Set<RulesModelId>(['settlement', 'city', 'road', 'ship']);

function isHexModel(modelId: RulesModelId): boolean {
  return modelId.startsWith('hex_');
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mql.matches);
    const handler = (event: MediaQueryListEvent) => setReduced(event.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);

  return reduced;
}

interface ViewerErrorBoundaryState {
  hasError: boolean;
}

class ViewerErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  ViewerErrorBoundaryState
> {
  state: ViewerErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ViewerErrorBoundaryState {
    return { hasError: true };
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function CameraAim({
  position,
  target,
}: {
  position: [number, number, number];
  target: [number, number, number];
}): null {
  const { camera, invalidate } = useThree();
  useEffect(() => {
    camera.position.set(position[0], position[1], position[2]);
    camera.lookAt(target[0], target[1], target[2]);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, invalidate, position[0], position[1], position[2], target[0], target[1], target[2]]);
  return null;
}

interface NormalizedModelProps {
  modelId: RulesModelId;
  playerColor: PlayerColor;
  autoRotate: boolean;
  initialRotationY: number;
  rotationSpeed: number;
}

function NormalizedModel({
  modelId,
  playerColor,
  autoRotate,
  initialRotationY,
  rotationSpeed,
}: NormalizedModelProps): React.JSX.Element {
  const path = MODEL_PATHS[modelId];
  const { scene } = useGLTF(path);
  const { invalidate } = useThree();
  const turntableRef = useRef<THREE.Group | null>(null);

  const { group, createdMaterials } = useMemo(() => {
    const cloned = scene.clone(true);
    const disposables: THREE.Material[] = [];
    const applyPlayerColor = PLAYER_COLORED_MODELS.has(modelId);

    const makePrimary = () => {
      const baseColor = new THREE.Color(PLAYER_COLOR_HEX[playerColor]);
      const mat = new THREE.MeshStandardMaterial({
        name: `rules_primary_${playerColor}`,
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: playerColor === 'white' ? 0.1 : 0.14,
        roughness: 0.36,
        metalness: 0.04,
      });
      disposables.push(mat);
      return mat;
    };

    const makeTrim = () => {
      const mat = new THREE.MeshStandardMaterial({
        name: `rules_trim_${playerColor}`,
        color: new THREE.Color(playerColor === 'white' ? '#36302B' : '#FFF7E8'),
        roughness: 0.52,
        metalness: 0.02,
      });
      disposables.push(mat);
      return mat;
    };

    const makeSurface = () => {
      const mat =
        playerColor === 'white'
          ? new THREE.MeshStandardMaterial({
              name: `rules_surface_${playerColor}`,
              color: new THREE.Color('#F3F0E8'),
              emissive: new THREE.Color('#F3F0E8'),
              emissiveIntensity: 0.08,
              roughness: 0.48,
              metalness: 0.02,
            })
          : new THREE.MeshStandardMaterial({
              name: `rules_surface_${playerColor}`,
              color: new THREE.Color('#FFF7E8'),
              roughness: 0.52,
              metalness: 0.02,
            });
      disposables.push(mat);
      return mat;
    };

    let primaryMat: THREE.MeshStandardMaterial | null = null;
    let trimMat: THREE.MeshStandardMaterial | null = null;
    let surfaceMat: THREE.MeshStandardMaterial | null = null;

    const cloneIsolatedMaterial = (orig: THREE.Material): THREE.Material => {
      if (applyPlayerColor && orig.name === 'player_primary') {
        if (!primaryMat) primaryMat = makePrimary();
        return primaryMat;
      }
      if (applyPlayerColor && orig.name === 'player_trim') {
        if (!trimMat) trimMat = makeTrim();
        return trimMat;
      }
      if (applyPlayerColor && orig.name === 'player_surface') {
        if (!surfaceMat) surfaceMat = makeSurface();
        return surfaceMat;
      }
      const isolated = orig.clone();
      disposables.push(isolated);
      return isolated;
    };

    cloned.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      node.castShadow = true;
      node.receiveShadow = true;
      if (Array.isArray(node.material)) {
        node.material = node.material.map((m) => cloneIsolatedMaterial(m));
      } else if (node.material) {
        node.material = cloneIsolatedMaterial(node.material);
      }
    });

    const wrapper = new THREE.Group();
    wrapper.add(cloned);

    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const targetSpan =
      modelId === 'road'
        ? 1.95
        : isHexModel(modelId)
          ? 2.35
          : modelId === 'harbor_pier'
            ? 1.9
            : modelId === 'settlement'
              ? 1.65
              : modelId === 'city'
                ? 1.75
                : modelId === 'pirate'
                  ? 1.25
                  : modelId === 'ship'
                    ? 1.5
                    : 1.75;
    const scale = targetSpan / maxDim;

    cloned.scale.setScalar(scale);
    cloned.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

    return { group: wrapper, createdMaterials: disposables };
  }, [scene, modelId, playerColor]);

  useEffect(() => {
    if (turntableRef.current) {
      turntableRef.current.rotation.y = initialRotationY;
    }
  }, [modelId, initialRotationY]);

  useEffect(() => {
    invalidate();
    const raf = requestAnimationFrame(() => invalidate());
    return () => cancelAnimationFrame(raf);
  }, [group, initialRotationY, invalidate]);

  useEffect(() => {
    return () => {
      for (const mat of createdMaterials) {
        mat.dispose();
      }
    };
  }, [createdMaterials]);

  useFrame((_, delta) => {
    if (autoRotate && turntableRef.current) {
      turntableRef.current.rotation.y += Math.min(delta, 0.05) * rotationSpeed;
    }
  });

  return (
    <group ref={turntableRef} position={[0, -0.35, 0]}>
      <primitive object={group} />
      <mesh position={[0, -0.055, 0]} receiveShadow>
        <cylinderGeometry args={[1.38, 1.46, 0.1, 48]} />
        <meshStandardMaterial color="#D8C39C" roughness={0.78} metalness={0.04} />
      </mesh>
      <mesh position={[0, -0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <ringGeometry args={[1.28, 1.37, 48]} />
        <meshStandardMaterial color="#C8963E" roughness={0.42} metalness={0.28} />
      </mesh>
    </group>
  );
}

function ViewerFallback({ label }: { label?: string }): React.JSX.Element {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-vellum-deep/75 p-3 text-center">
      <div className="h-10 w-10 rounded-full border-2 border-gold bg-forest/90 shadow-sm" />
      {label && (
        <span className="font-headline text-label-sm font-bold text-ink">{label}</span>
      )}
    </div>
  );
}

export function RulesModelViewer({
  modelId,
  playerColor = 'red',
  className = 'h-48 w-full',
  label,
  autoRotate = true,
  initialRotationY = 0,
  rotationSpeed,
}: RulesModelViewerProps): React.JSX.Element {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [contextLost, setContextLost] = useState(false);

  const shouldRotate = autoRotate && !prefersReducedMotion;
  const effectiveRotationSpeed = rotationSpeed ?? (modelId === 'harbor_pier' ? 0.22 : 0.5);
  const shadowMapSize = shouldRotate ? 1024 : 512;

  const cameraPos: [number, number, number] = isHexModel(modelId)
    ? [2.6, 2.35, 2.9]
    : modelId === 'road'
      ? [2.25, 1.45, 2.5]
      : modelId === 'harbor_pier'
        ? [3.15, 2.45, 3.65]
        : modelId === 'settlement'
          ? [2.1, 1.65, 2.55]
          : modelId === 'city'
            ? [2.2, 1.7, 2.65]
            : modelId === 'pirate'
              ? [2.65, 1.95, 3.15]
              : modelId === 'ship'
                ? [2.35, 1.75, 2.8]
                : [2.05, 1.65, 2.5];

  const targetPos: [number, number, number] = [
    0,
    isHexModel(modelId)
      ? -0.1
      : modelId === 'road'
        ? 0.05
        : modelId === 'pirate'
          ? 0.18
          : 0.12,
    0,
  ];

  return (
    <div
      className={`pointer-events-none relative overflow-hidden rounded-sm border-2 border-gold/75 bg-gradient-to-b from-[#F5E9CE] via-[#EAD8B5] to-[#D7C096] shadow-inner select-none ${className}`}
      aria-label={label}
      role="img"
    >
      {contextLost ? (
        <ViewerFallback label={label} />
      ) : (
        <ViewerErrorBoundary fallback={<ViewerFallback label={label} />}>
          <Canvas
            frameloop={shouldRotate ? 'always' : 'demand'}
            shadows="soft"
            dpr={[1, 2]}
            camera={{ position: cameraPos, fov: 36, near: 0.1, far: 40 }}
            gl={{
              antialias: true,
              alpha: false,
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.08,
            }}
            onCreated={({ gl }) => {
              const canvas = gl.domElement;
              const onLost = (e: Event) => {
                e.preventDefault();
                setContextLost(true);
              };
              const onRestored = () => setContextLost(false);
              canvas.addEventListener('webglcontextlost', onLost, false);
              canvas.addEventListener('webglcontextrestored', onRestored, false);
            }}
          >
            <color attach="background" args={['#EEDFC1']} />
            <hemisphereLight args={['#FFF7E4', '#9E7952', 0.92]} />
            <directionalLight
              position={[5, 7, 5]}
              intensity={1.75}
              color="#FFF2D6"
              castShadow
              shadow-mapSize-width={shadowMapSize}
              shadow-mapSize-height={shadowMapSize}
            />
            <directionalLight position={[-4.5, 3.5, -4]} intensity={0.42} color="#CBE4FF" />

            <CameraAim position={cameraPos} target={targetPos} />

            <Suspense fallback={null}>
              <NormalizedModel
                modelId={modelId}
                playerColor={playerColor}
                autoRotate={shouldRotate}
                initialRotationY={initialRotationY}
                rotationSpeed={effectiveRotationSpeed}
              />
            </Suspense>
          </Canvas>
        </ViewerErrorBoundary>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Three Separate Static Building Model Windows (Road / Settlement / City)    */
/* -------------------------------------------------------------------------- */

const SHOWCASE_ITEMS: ReadonlyArray<{
  modelId: 'road' | 'settlement' | 'city';
  rotationY: number;
}> = [
  { modelId: 'road', rotationY: 0.42 },
  { modelId: 'settlement', rotationY: 0.55 },
  { modelId: 'city', rotationY: -0.48 },
];

export function RulesBuildingsShowcase({
  labels,
  className = '',
}: {
  labels: readonly [string, string, string];
  className?: string;
}): React.JSX.Element {
  return (
    <div className={`grid grid-cols-1 gap-3 sm:grid-cols-3 ${className}`}>
      {SHOWCASE_ITEMS.map((item, idx) => (
        <div
          key={item.modelId}
          className="flex flex-col overflow-hidden rounded-sm border-2 border-gold bg-vellum shadow-xs"
        >
          <RulesModelViewer
            modelId={item.modelId}
            autoRotate={false}
            initialRotationY={item.rotationY}
            className="h-36 w-full rounded-none border-0 border-b border-gold/55"
            label={labels[idx]}
          />
          <div className="px-2 py-2 text-center font-headline text-title-md font-bold text-ink">
            {labels[idx]}
          </div>
        </div>
      ))}
    </div>
  );
}
