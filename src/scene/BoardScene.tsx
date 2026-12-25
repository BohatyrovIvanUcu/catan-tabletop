import { Html, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { TILE_HEIGHT } from '../engine/geometry.ts';
import type {
  EdgeNode,
  HarborSpec,
  HexTile,
  PlayerColor,
  TerrainType,
  VertexNode,
} from '../engine/types.ts';
import { useGameStore } from '../store/gameStore.ts';
import { BankCardTrays } from './BankCardTrays.tsx';
import {
  HARBOR_BOAT_PIVOT_GLTF,
  WINDMILL_AXIS_GLTF,
  WINDMILL_PIVOT_GLTF,
  computeHarborBoatMotion,
  computeSheepPose,
  computeWindmillAngle,
} from './boardAnimationMath.ts';
import { cloneModelWithMaterials, clonePlayerPiece } from './materials.ts';
import { createSeaTimeUniform, enhanceSeaFrameModel } from './seaShaders.ts';
import {
  getHarborBannerTexture,
  getHarborSignTexture,
  getNumberTokenTexture,
} from './textures.ts';
import { useBoardAnimationsEnabled } from './useBoardAnimations.ts';

const TERRAIN_MODEL_PATH: Record<TerrainType, string> = {
  lumber: '/models/hex_forest.glb',
  brick: '/models/hex_hills.glb',
  wool: '/models/hex_pasture.glb',
  grain: '/models/hex_fields.glb',
  ore: '/models/hex_mountains.glb',
  desert: '/models/hex_desert.glb',
};

interface TraySlot {
  position: [number, number, number];
  rotationY: number;
  markerOffset: [number, number];
}

const TRAY_SLOTS: ReadonlyArray<TraySlot> = [
  { position: [0, 0, 6.2], rotationY: 0, markerOffset: [1.45, 0] },
  { position: [0, 0, -6.2], rotationY: Math.PI, markerOffset: [-1.45, 0] },
  { position: [-6.95, 0, 2.55], rotationY: Math.PI / 2, markerOffset: [0, -1.45] },
  { position: [6.95, 0, 3.05], rotationY: -Math.PI / 2, markerOffset: [0, -1.45] },
];

const TRAY_SLOTS_5_6: ReadonlyArray<TraySlot> = [
  { position: [-1.65, 0, 7.6], rotationY: 0, markerOffset: [-1.45, 0] },
  { position: [1.65, 0, 7.6], rotationY: 0, markerOffset: [1.45, 0] },
  { position: [-1.65, 0, -7.6], rotationY: Math.PI, markerOffset: [-1.45, 0] },
  { position: [1.65, 0, -7.6], rotationY: Math.PI, markerOffset: [1.45, 0] },
  { position: [-8.0, 0, 3.05], rotationY: Math.PI / 2, markerOffset: [0, -1.45] },
  { position: [8.0, 0, 3.35], rotationY: -Math.PI / 2, markerOffset: [0, -1.45] },
];

const MENU_PREVIEW_PLAYERS: ReadonlyArray<{
  id: number;
  color: PlayerColor;
  remainingPieces: { settlement: number; city: number; road: number };
}> = [
  { id: 0, color: 'red', remainingPieces: { settlement: 5, city: 4, road: 15 } },
  { id: 1, color: 'blue', remainingPieces: { settlement: 5, city: 4, road: 15 } },
  { id: 2, color: 'orange', remainingPieces: { settlement: 5, city: 4, road: 15 } },
  { id: 3, color: 'white', remainingPieces: { settlement: 5, city: 4, road: 15 } },
];

const MENU_PREVIEW_PLAYERS_5_6: ReadonlyArray<{
  id: number;
  color: PlayerColor;
  remainingPieces: { settlement: number; city: number; road: number };
}> = [
  ...MENU_PREVIEW_PLAYERS,
  { id: 4, color: 'green', remainingPieces: { settlement: 5, city: 4, road: 15 } },
  { id: 5, color: 'purple', remainingPieces: { settlement: 5, city: 4, road: 15 } },
];

const WINDMILL_AXIS_VEC = new THREE.Vector3(
  WINDMILL_AXIS_GLTF[0],
  WINDMILL_AXIS_GLTF[1],
  WINDMILL_AXIS_GLTF[2],
).normalize();

const PastureFlock = React.memo(function PastureFlock({
  hexId,
  animationsEnabled,
}: {
  hexId: number;
  animationsEnabled: boolean;
}): React.JSX.Element {
  const { scene } = useGLTF('/models/sheep.glb');
  const sheepModels = useMemo(
    () => [
      cloneModelWithMaterials(scene, { castShadow: true, receiveShadow: true }),
      cloneModelWithMaterials(scene, { castShadow: true, receiveShadow: true }),
      cloneModelWithMaterials(scene, { castShadow: true, receiveShadow: true }),
    ],
    [scene],
  );
  const refs = useRef<Array<THREE.Group | null>>([null, null, null]);
  const elapsedRef = useRef(0);

  useLayoutEffect(() => {
    for (let i = 0; i < 3; i++) {
      const grp = refs.current[i];
      if (!grp) continue;
      const pose = computeSheepPose(hexId, i as 0 | 1 | 2, elapsedRef.current);
      grp.position.set(pose.x, pose.y, pose.z);
      grp.rotation.set(0, pose.yaw, -pose.pitch);
      grp.scale.setScalar(pose.scale);
    }
  }, [hexId]);

  useFrame((_, delta) => {
    if (!animationsEnabled) return;
    elapsedRef.current += Math.min(delta, 0.05);
    const t = elapsedRef.current;
    for (let i = 0; i < 3; i++) {
      const grp = refs.current[i];
      if (!grp) continue;
      const pose = computeSheepPose(hexId, i as 0 | 1 | 2, t);
      grp.position.set(pose.x, pose.y, pose.z);
      grp.rotation.set(0, pose.yaw, -pose.pitch);
      grp.scale.setScalar(pose.scale);
    }
  });

  return (
    <group name="pasture-flock">
      {sheepModels.map((model, idx) => (
        <group
          key={idx}
          ref={(el) => {
            refs.current[idx] = el;
          }}
        >
          <primitive object={model} />
        </group>
      ))}
    </group>
  );
});

const CoastalSeaFrameMesh = React.memo(function CoastalSeaFrameMesh({
  modelPath,
  animationsEnabled,
}: {
  modelPath: string;
  animationsEnabled: boolean;
}): React.JSX.Element {
  const { scene: seaScene } = useGLTF(modelPath);
  const seaModel = useMemo(
    () => cloneModelWithMaterials(seaScene, { castShadow: true, receiveShadow: true }),
    [seaScene],
  );
  const timeUniform = useMemo(() => createSeaTimeUniform(), []);

  useEffect(() => {
    const dispose = enhanceSeaFrameModel(seaModel, timeUniform);
    return dispose;
  }, [seaModel, timeUniform]);

  useFrame((_, delta) => {
    if (!animationsEnabled) return;
    timeUniform.value += Math.min(delta, 0.05);
  });

  return <primitive object={seaModel} />;
});

const PairedMarkerProp = React.memo(function PairedMarkerProp({
  marker,
  slot,
  active,
  animationsEnabled,
}: {
  marker: 1 | 2;
  slot: TraySlot;
  active: boolean;
  animationsEnabled: boolean;
}): React.JSX.Element {
  const modelPath = marker === 1 ? '/models/player_marker_1.glb' : '/models/player_marker_2.glb';
  const { scene } = useGLTF(modelPath);
  const model = useMemo(
    () => cloneModelWithMaterials(scene, { castShadow: true, receiveShadow: true }),
    [scene],
  );
  const ringRef = useRef<THREE.Mesh | null>(null);
  const pulseRef = useRef(0);

  useFrame((_, delta) => {
    if (!active || !ringRef.current || !animationsEnabled) return;
    pulseRef.current += Math.min(delta, 0.05) * 3.2;
    const mat = ringRef.current.material as THREE.MeshBasicMaterial;
    mat.opacity = 0.42 + Math.sin(pulseRef.current) * 0.22;
  });

  const posX = slot.position[0] + slot.markerOffset[0];
  const posZ = slot.position[2] + slot.markerOffset[1];
  // Angle marker slightly toward the front camera for clear readability
  const faceYaw = Math.atan2(-posX * 0.35, 10.0 - posZ);

  return (
    <group position={[posX, 0, posZ]}>
      <group rotation={[0, faceYaw, 0]} scale={1.15}>
        <primitive object={model} />
      </group>
      {active && (
        <mesh ref={ringRef} position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.29, 0.39, 32]} />
          <meshBasicMaterial
            color={marker === 1 ? '#E8BE6B' : '#CBD5E1'}
            transparent
            opacity={0.55}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
});

interface HexTileMeshProps {
  hex: HexTile;
  isHighlighted: boolean;
  animationsEnabled: boolean;
}

const HexTileMesh = React.memo(function HexTileMesh({
  hex,
  isHighlighted,
  animationsEnabled,
}: HexTileMeshProps): React.JSX.Element {
  const { scene } = useGLTF(TERRAIN_MODEL_PATH[hex.terrain]);
  const { model, rotorPivot } = useMemo(() => {
    const cloned = cloneModelWithMaterials(scene, { castShadow: true, receiveShadow: true });
    let pivot: THREE.Group | null = null;

    if (hex.terrain === 'grain') {
      const rotorParts: THREE.Object3D[] = [];
      cloned.traverse((node) => {
        if (node.name === 'windmill_spars' || node.name === 'windmill_sails') {
          rotorParts.push(node);
        }
      });
      if (rotorParts.length > 0) {
        pivot = new THREE.Group();
        pivot.name = 'windmill_rotor_pivot';
        pivot.position.set(
          WINDMILL_PIVOT_GLTF[0],
          WINDMILL_PIVOT_GLTF[1],
          WINDMILL_PIVOT_GLTF[2],
        );
        for (const part of rotorParts) {
          part.position.sub(pivot.position);
          pivot.add(part);
        }
        cloned.add(pivot);
      }
    } else if (hex.terrain === 'wool') {
      cloned.traverse((node) => {
        if (node.name === 'flock_wool' || node.name === 'flock_dark') {
          node.visible = false;
        }
      });
    }

    return { model: cloned, rotorPivot: pivot };
  }, [scene, hex.terrain]);

  const elapsedRef = useRef(0);

  useFrame((_, delta) => {
    if (!animationsEnabled || !rotorPivot) return;
    elapsedRef.current += Math.min(delta, 0.05);
    rotorPivot.quaternion.setFromAxisAngle(
      WINDMILL_AXIS_VEC,
      computeWindmillAngle(hex.id, elapsedRef.current),
    );
  });

  return (
    <group position={[hex.x, 0, hex.z]} rotation={[0, 0, 0]}>
      <primitive object={model} />
      {hex.terrain === 'wool' && (
        <PastureFlock hexId={hex.id} animationsEnabled={animationsEnabled} />
      )}
      {isHighlighted && (
        <mesh position={[0, TILE_HEIGHT + 0.008, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 6]}>
          <ringGeometry args={[0.81, 0.92, 6]} />
          <meshStandardMaterial
            color="#F5C451"
            emissive="#F5B82E"
            emissiveIntensity={0.85}
            transparent
            opacity={0.78}
            roughness={0.4}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
});

interface NumberTokenMeshProps {
  hex: HexTile;
  tokenNumber: number;
  isBlocked: boolean;
}

const NumberTokenMesh = React.memo(function NumberTokenMesh({
  hex,
  tokenNumber,
  isBlocked,
}: NumberTokenMeshProps): React.JSX.Element {
  const { scene } = useGLTF('/models/number_token.glb');
  const model = useMemo(
    () => cloneModelWithMaterials(scene, { castShadow: true, receiveShadow: true }),
    [scene],
  );
  const labelTex = useMemo(
    () => getNumberTokenTexture(tokenNumber, isBlocked),
    [tokenNumber, isBlocked],
  );

  return (
    <group position={[hex.x, TILE_HEIGHT, hex.z]}>
      <primitive object={model} />
      {/* Seated inside the recessed top face (y=0.041, rim at r=0.204..0.230) */}
      <mesh position={[0, 0.0425, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.202, 40]} />
        <meshStandardMaterial map={labelTex} roughness={0.55} metalness={0.0} />
      </mesh>
      {isBlocked && (
        <mesh position={[0, 0.0475, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.204, 0.244, 40]} />
          <meshStandardMaterial
            color="#B92B27"
            emissive="#D93832"
            emissiveIntensity={0.65}
            roughness={0.4}
          />
        </mesh>
      )}
    </group>
  );
});

interface HarborPierMeshProps {
  harbor: HarborSpec;
  animationsEnabled: boolean;
}

const HarborPierMesh = React.memo(function HarborPierMesh({
  harbor,
  animationsEnabled,
}: HarborPierMeshProps): React.JSX.Element {
  const { scene } = useGLTF('/models/harbor_pier.glb');
  const { model, boatPivot } = useMemo(() => {
    const cloned = cloneModelWithMaterials(scene, { castShadow: true, receiveShadow: true });
    const boatParts: THREE.Object3D[] = [];
    cloned.traverse((node) => {
      if (
        node.name === 'boat_hull' ||
        node.name === 'boat_mast' ||
        node.name === 'harbor_sail'
      ) {
        boatParts.push(node);
      }
    });

    let pivot: THREE.Group | null = null;
    if (boatParts.length > 0) {
      pivot = new THREE.Group();
      pivot.name = 'harbor_boat_pivot';
      pivot.position.set(
        HARBOR_BOAT_PIVOT_GLTF[0],
        HARBOR_BOAT_PIVOT_GLTF[1],
        HARBOR_BOAT_PIVOT_GLTF[2],
      );
      for (const part of boatParts) {
        part.position.sub(pivot.position);
        pivot.add(part);
      }
      cloned.add(pivot);
    }

    return { model: cloned, boatPivot: pivot };
  }, [scene]);

  const elapsedRef = useRef(0);
  useFrame((_, delta) => {
    if (!animationsEnabled || !boatPivot) return;
    elapsedRef.current += Math.min(delta, 0.05);
    const motion = computeHarborBoatMotion(harbor.id, elapsedRef.current);
    boatPivot.position.y = HARBOR_BOAT_PIVOT_GLTF[1] + motion.dy;
    boatPivot.rotation.set(motion.pitchX, motion.yawY, motion.rollZ);
  });

  const signTex = useMemo(() => getHarborSignTexture(harbor.type), [harbor.type]);
  const bannerTex = useMemo(() => getHarborBannerTexture(harbor.type), [harbor.type]);
  const rotationY = Math.PI / 2 - harbor.angleRad;

  return (
    <group position={[harbor.x, 0, harbor.z]} rotation={[0, rotationY, 0]}>
      <primitive object={model} />
      {/* Painted flat medallion on the central twin-pier quay pedestal */}
      <group position={[0, 0.197, 0.48]} rotation={[0, -rotationY, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[0.135, 36]} />
          <meshStandardMaterial map={signTex} roughness={0.52} metalness={0.0} />
        </mesh>
      </group>
      {/* Slender wooden signpost + always-readable camera-facing harbor trade badge */}
      <mesh position={[0, 0.285, 0.52]} castShadow>
        <cylinderGeometry args={[0.013, 0.016, 0.18, 10]} />
        <meshStandardMaterial color="#5C3B21" roughness={0.78} metalness={0.0} />
      </mesh>
      <sprite position={[0, 0.50, 0.52]} scale={[0.70, 0.35, 1]} renderOrder={5}>
        <spriteMaterial map={bannerTex} transparent depthWrite={false} />
      </sprite>
    </group>
  );
});

export const ROAD_BASE_SCALE = 1.1;

interface RoadPieceProps {
  edge: EdgeNode;
  color: PlayerColor;
  dropKey: number | null;
}

const RoadPiece = React.memo(function RoadPiece({
  edge,
  color,
  dropKey,
}: RoadPieceProps): React.JSX.Element {
  const { scene } = useGLTF('/models/road.glb');
  const model = useMemo(() => clonePlayerPiece(scene, color), [scene, color]);
  const groupRef = useRef<THREE.Group | null>(null);
  const puffRef = useRef<THREE.Mesh | null>(null);
  const animRef = useRef<{ active: boolean; elapsed: number; lastKey: number | null }>({
    active: false,
    elapsed: 0,
    lastKey: null,
  });

  useLayoutEffect(() => {
    const grp = groupRef.current;
    if (!grp) return;

    if (dropKey !== null && dropKey !== animRef.current.lastKey) {
      animRef.current = { active: true, elapsed: 0, lastKey: dropKey };
      grp.position.set(edge.x, TILE_HEIGHT + 0.48, edge.z);
    } else if (!animRef.current.active) {
      grp.position.set(edge.x, TILE_HEIGHT, edge.z);
      grp.scale.setScalar(ROAD_BASE_SCALE);
    }
    grp.rotation.set(0, -edge.angleRad, 0);
  }, [dropKey, edge.x, edge.z, edge.angleRad]);

  useFrame((_, delta) => {
    const grp = groupRef.current;
    if (!grp || !animRef.current.active) return;

    animRef.current.elapsed += Math.min(delta, 0.05);
    const t = Math.min(1, animRef.current.elapsed / 0.42);
    const spring = 1 - Math.exp(-10 * t) * Math.cos(12 * t);
    const yOffset = Math.max(0, (1 - spring) * 0.48);
    grp.position.y = TILE_HEIGHT + yOffset;
    const scaleBoost = ROAD_BASE_SCALE * (1 + (1 - t) * 0.08 * Math.sin(t * Math.PI));
    grp.scale.setScalar(scaleBoost);

    if (puffRef.current) {
      puffRef.current.visible = t < 0.85;
      const pScale = 0.6 + t * 1.1;
      puffRef.current.scale.set(pScale, pScale, 1);
      const mat = puffRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, (1 - t / 0.85) * 0.42);
    }

    if (t >= 1) {
      grp.position.y = TILE_HEIGHT;
      grp.scale.setScalar(ROAD_BASE_SCALE);
      animRef.current.active = false;
      if (puffRef.current) puffRef.current.visible = false;
    }
  });

  return (
    <group>
      <group ref={groupRef} scale={ROAD_BASE_SCALE}>
        <primitive object={model} />
      </group>
      <mesh
        ref={puffRef}
        position={[edge.x, TILE_HEIGHT + 0.008, edge.z]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
      >
        <ringGeometry args={[0.16, 0.25, 24]} />
        <meshBasicMaterial color="#F5EAD6" transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
});

interface BuildingPieceProps {
  vertex: VertexNode;
  kind: 'settlement' | 'city';
  color: PlayerColor;
  dropKey: number | null;
}

export const BUILDING_BASE_SCALE = 1.3;

const BuildingPiece = React.memo(function BuildingPiece({
  vertex,
  kind,
  color,
  dropKey,
}: BuildingPieceProps): React.JSX.Element {
  const { scene } = useGLTF(kind === 'city' ? '/models/city.glb' : '/models/settlement.glb');
  const model = useMemo(() => clonePlayerPiece(scene, color), [scene, color]);
  const groupRef = useRef<THREE.Group | null>(null);
  const puffRef = useRef<THREE.Mesh | null>(null);
  const animRef = useRef<{ active: boolean; elapsed: number; lastKey: number | null }>({
    active: false,
    elapsed: 0,
    lastKey: null,
  });

  // Subtle organic facing outward from board center
  const facingY = useMemo(() => {
    const baseAngle = Math.atan2(vertex.x, vertex.z);
    const jitter = (((vertex.id * 17) % 11) - 5) * 0.045;
    return baseAngle + jitter;
  }, [vertex.id, vertex.x, vertex.z]);

  useLayoutEffect(() => {
    const grp = groupRef.current;
    if (!grp) return;

    if (dropKey !== null && dropKey !== animRef.current.lastKey) {
      animRef.current = { active: true, elapsed: 0, lastKey: dropKey };
      grp.position.set(vertex.x, TILE_HEIGHT + 0.56, vertex.z);
    } else if (!animRef.current.active) {
      grp.position.set(vertex.x, TILE_HEIGHT, vertex.z);
      grp.scale.setScalar(BUILDING_BASE_SCALE);
    }
    grp.rotation.set(0, facingY, 0);
  }, [dropKey, vertex.x, vertex.z, facingY]);

  useFrame((_, delta) => {
    const grp = groupRef.current;
    if (!grp || !animRef.current.active) return;

    animRef.current.elapsed += Math.min(delta, 0.05);
    const t = Math.min(1, animRef.current.elapsed / 0.46);
    const spring = 1 - Math.exp(-10 * t) * Math.cos(12 * t);
    const yOffset = Math.max(0, (1 - spring) * 0.56);
    grp.position.y = TILE_HEIGHT + yOffset;
    const scaleBoost = BUILDING_BASE_SCALE * (1 + (1 - t) * 0.1 * Math.sin(t * Math.PI));
    grp.scale.setScalar(scaleBoost);

    if (puffRef.current) {
      puffRef.current.visible = t < 0.85;
      const pScale = 0.7 + t * 1.25;
      puffRef.current.scale.set(pScale, pScale, 1);
      const mat = puffRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, (1 - t / 0.85) * 0.45);
    }

    if (t >= 1) {
      grp.position.y = TILE_HEIGHT;
      grp.scale.setScalar(BUILDING_BASE_SCALE);
      animRef.current.active = false;
      if (puffRef.current) puffRef.current.visible = false;
    }
  });

  const basePadRadius = kind === 'city' ? 0.233 : 0.207;

  return (
    <group>
      {/* Grounded dark contact pad so settlements & cities pop cleanly off every biome */}
      <mesh
        position={[vertex.x, TILE_HEIGHT + 0.004, vertex.z]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <circleGeometry args={[basePadRadius, 24]} />
        <meshBasicMaterial color="#1C140E" transparent opacity={0.58} depthWrite={false} />
      </mesh>
      <group ref={groupRef} scale={BUILDING_BASE_SCALE}>
        <primitive object={model} />
      </group>
      <mesh
        ref={puffRef}
        position={[vertex.x, TILE_HEIGHT + 0.008, vertex.z]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
      >
        <ringGeometry args={[0.18, 0.28, 24]} />
        <meshBasicMaterial color="#F5EAD6" transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
});

interface RobberPieceProps {
  hex: HexTile;
}

function RobberPiece({ hex }: RobberPieceProps): React.JSX.Element {
  const { scene } = useGLTF('/models/robber.glb');
  const model = useMemo(
    () => cloneModelWithMaterials(scene, { castShadow: true, receiveShadow: true }),
    [scene],
  );

  const targetY = hex.number !== null ? TILE_HEIGHT + 0.045 : TILE_HEIGHT;
  const groupRef = useRef<THREE.Group | null>(null);
  const initializedRef = useRef(false);
  const hopRef = useRef<{
    active: boolean;
    elapsed: number;
    from: THREE.Vector3;
    to: THREE.Vector3;
  }>({
    active: false,
    elapsed: 0,
    from: new THREE.Vector3(hex.x, targetY, hex.z),
    to: new THREE.Vector3(hex.x, targetY, hex.z),
  });

  useLayoutEffect(() => {
    const grp = groupRef.current;
    if (!grp || initializedRef.current) return;
    initializedRef.current = true;
    grp.position.set(hex.x, targetY, hex.z);
  }, [hex.x, hex.z, targetY]);

  useEffect(() => {
    const nextTo = new THREE.Vector3(hex.x, targetY, hex.z);
    if (!hopRef.current.to.equals(nextTo)) {
      const currentPos = groupRef.current
        ? groupRef.current.position.clone()
        : hopRef.current.to.clone();
      hopRef.current = {
        active: true,
        elapsed: 0,
        from: currentPos,
        to: nextTo,
      };
    }
  }, [hex.x, hex.z, targetY]);

  useFrame((_, delta) => {
    const grp = groupRef.current;
    if (!grp || !hopRef.current.active) return;

    hopRef.current.elapsed += Math.min(delta, 0.05);
    const t = Math.min(1, hopRef.current.elapsed / 0.38);
    const eased = 1 - Math.pow(1 - t, 3);
    grp.position.lerpVectors(hopRef.current.from, hopRef.current.to, eased);
    grp.position.y += Math.sin(t * Math.PI) * 0.65;

    if (t >= 1) {
      grp.position.copy(hopRef.current.to);
      hopRef.current.active = false;
    }
  });

  return (
    <group ref={groupRef}>
      <primitive object={model} />
      {hex.number !== null && (
        <Html
          position={[0.26, 0.44, 0]}
          center
          distanceFactor={10.5}
          zIndexRange={[5, 1]}
          style={{ pointerEvents: 'none', userSelect: 'none' }}
        >
          <div className="bg-forest-tapestry bevel-gold flex items-center gap-1 rounded-sm border-2 border-gold px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-tight text-gold-bright tabular-nums">
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              className="h-3 w-3 shrink-0"
              fill="none"
            >
              <circle cx="8" cy="8" r="6" stroke="#E8655B" strokeWidth="2.1" />
              <line x1="3.8" y1="12.2" x2="12.2" y2="3.8" stroke="#E8655B" strokeWidth="2.1" strokeLinecap="round" />
            </svg>
            <span>{hex.number}</span>
          </div>
        </Html>
      )}
    </group>
  );
}

interface PlayerTrayPropProps {
  slot: TraySlot;
  color: PlayerColor;
  settlements: number;
  cities: number;
  roads: number;
}

const PlayerTrayProp = React.memo(function PlayerTrayProp({
  slot,
  color,
  settlements,
  cities,
  roads,
}: PlayerTrayPropProps): React.JSX.Element {
  const { scene: trayScene } = useGLTF('/models/player_tray.glb');
  const { scene: settlementScene } = useGLTF('/models/settlement.glb');
  const { scene: cityScene } = useGLTF('/models/city.glb');
  const { scene: roadScene } = useGLTF('/models/road.glb');

  const trayModel = useMemo(
    () => cloneModelWithMaterials(trayScene, { castShadow: true, receiveShadow: true }),
    [trayScene],
  );

  const pocketFloorY = 0.046;

  const miniSettlements = useMemo(() => {
    const count = Math.max(0, Math.min(5, settlements));
    const coords: Array<[number, number]> = [
      [-0.82, -0.14],
      [-0.56, -0.14],
      [-0.86, 0.14],
      [-0.69, 0.14],
      [-0.52, 0.14],
    ];
    return coords.slice(0, count).map((pos, idx) => ({
      pos,
      model: clonePlayerPiece(settlementScene, color),
      key: idx,
    }));
  }, [settlementScene, color, settlements]);

  const miniCities = useMemo(() => {
    const count = Math.max(0, Math.min(4, cities));
    const coords: Array<[number, number]> = [
      [-0.14, -0.14],
      [0.14, -0.14],
      [-0.14, 0.15],
      [0.14, 0.15],
    ];
    return coords.slice(0, count).map((pos, idx) => ({
      pos,
      model: clonePlayerPiece(cityScene, color),
      key: idx,
    }));
  }, [cityScene, color, cities]);

  const miniRoads = useMemo(() => {
    const count = Math.max(0, Math.min(15, roads));
    const items: Array<{ pos: [number, number, number]; model: THREE.Group; key: number }> = [];
    for (let i = 0; i < count; i++) {
      const col = i % 3;
      const layer = Math.floor(i / 3);
      const x = 0.69 + (col - 1) * 0.16;
      const z = (layer % 2 === 0 ? -0.05 : 0.05);
      const y = pocketFloorY + layer * 0.036;
      items.push({
        pos: [x, y, z],
        model: clonePlayerPiece(roadScene, color),
        key: i,
      });
    }
    return items;
  }, [roadScene, color, roads]);

  return (
    <group position={slot.position} rotation={[0, slot.rotationY, 0]}>
      <primitive object={trayModel} />
      {miniSettlements.map((item) => (
        <group
          key={`ts-${item.key}`}
          position={[item.pos[0], pocketFloorY, item.pos[1]]}
          scale={0.56}
        >
          <primitive object={item.model} />
        </group>
      ))}
      {miniCities.map((item) => (
        <group
          key={`tc-${item.key}`}
          position={[item.pos[0], pocketFloorY, item.pos[1]]}
          scale={0.5}
        >
          <primitive object={item.model} />
        </group>
      ))}
      {miniRoads.map((item) => (
        <group
          key={`tr-${item.key}`}
          position={item.pos}
          rotation={[0, Math.PI / 2, 0]}
          scale={0.52}
        >
          <primitive object={item.model} />
        </group>
      ))}
    </group>
  );
});

export function BoardScene(): React.JSX.Element {
  const screen = useGameStore((s) => s.screen);
  const gameState = useGameStore((s) => s.gameState);
  const menuPreviewBoard = useGameStore((s) => s.menuPreviewBoard);
  const diceAnimation = useGameStore((s) => s.diceAnimation);
  const lastPlacedEntity = useGameStore((s) => s.lastPlacedEntity);
  const animationsEnabled = useBoardAnimationsEnabled();

  const { scene: tableScene } = useGLTF('/models/table_surface.glb');

  const tableModel = useMemo(
    () => cloneModelWithMaterials(tableScene, { castShadow: false, receiveShadow: true }),
    [tableScene],
  );

  const [highlightedSum, setHighlightedSum] = useState<number | null>(null);
  const lastRollHighlightRef = useRef<number>(-1);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const diceRollId = diceAnimation?.rollId ?? null;
  const diceD1 = diceAnimation?.d1 ?? 0;
  const diceD2 = diceAnimation?.d2 ?? 0;

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (diceRollId === null) {
      if (highlightTimerRef.current !== null) {
        clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = null;
      }
      lastRollHighlightRef.current = -1;
      setHighlightedSum(null);
      return;
    }

    if (diceRollId !== lastRollHighlightRef.current) {
      lastRollHighlightRef.current = diceRollId;
      if (highlightTimerRef.current !== null) {
        clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = null;
      }

      const sum = diceD1 + diceD2;
      if (sum === 7) {
        setHighlightedSum(null);
        return;
      }

      setHighlightedSum(sum);
      highlightTimerRef.current = setTimeout(() => {
        highlightTimerRef.current = null;
        setHighlightedSum((curr) => (curr === sum ? null : curr));
      }, 900);
    }
  }, [diceRollId, diceD1, diceD2]);

  const activeBoard = screen === 'playing' && gameState ? gameState.board : menuPreviewBoard;
  const isExpansion = activeBoard.hexes.length > 19;
  const traySlots = isExpansion ? TRAY_SLOTS_5_6 : TRAY_SLOTS;
  const robberHexId =
    screen === 'playing' && gameState ? gameState.robberHexId : activeBoard.desertHexId;
  const robberHex = activeBoard.hexes[robberHexId] ?? activeBoard.hexes[activeBoard.desertHexId];

  const players =
    screen === 'playing' && gameState
      ? gameState.players
      : isExpansion
        ? MENU_PREVIEW_PLAYERS_5_6
        : MENU_PREVIEW_PLAYERS;

  const showPairedMarkers =
    screen === 'playing' &&
    gameState !== null &&
    isExpansion &&
    gameState.primaryPlayerIndex !== undefined &&
    gameState.secondaryPlayerIndex !== undefined;

  return (
    <group name="board-diorama">
      {/* Wooden tavern table surface (top at y = 0.00) */}
      <group scale={isExpansion ? [1.28, 1, 1.42] : [1, 1, 1]}>
        <primitive object={tableModel} />
      </group>

      {/* Coastal hexagonal sea frame (water at y = 0.09) */}
      <CoastalSeaFrameMesh
        key={isExpansion ? 'sea-5-6' : 'sea-base'}
        modelPath={isExpansion ? '/models/sea_frame_5_6.glb' : '/models/sea_frame.glb'}
        animationsEnabled={animationsEnabled}
      />

      {/* Pointy-top terrain diorama hexes */}
      {activeBoard.hexes.map((hex) => (
        <HexTileMesh
          key={hex.id}
          hex={hex}
          animationsEnabled={animationsEnabled}
          isHighlighted={
            highlightedSum !== null &&
            hex.number === highlightedSum &&
            hex.id !== robberHexId &&
            hex.terrain !== 'desert'
          }
        />
      ))}

      {/* 18 number tokens */}
      {activeBoard.hexes.map((hex) =>
        hex.number !== null ? (
          <NumberTokenMesh
            key={`tok-${hex.id}`}
            hex={hex}
            tokenNumber={hex.number}
            isBlocked={hex.id === robberHexId}
          />
        ) : null,
      )}

      {/* 9 coastal harbor piers with upright rate badges */}
      {activeBoard.harbors.map((harbor) => (
        <HarborPierMesh
          key={`harbor-${harbor.id}`}
          harbor={harbor}
          animationsEnabled={animationsEnabled}
        />
      ))}

      {/* Placed roads */}
      {activeBoard.edges.map((edge) => {
        if (edge.roadPlayerId === null) return null;
        const owner = players[edge.roadPlayerId];
        if (!owner) return null;
        const dropKey =
          lastPlacedEntity?.kind === 'road' && lastPlacedEntity.id === edge.id
            ? lastPlacedEntity.key
            : null;
        return (
          <RoadPiece
            key={`road-${edge.id}`}
            edge={edge}
            color={owner.color}
            dropKey={dropKey}
          />
        );
      })}

      {/* Placed settlements and cities */}
      {activeBoard.vertices.map((vertex) => {
        if (vertex.building === null) return null;
        const owner = players[vertex.building.playerId];
        if (!owner) return null;
        const dropKey =
          lastPlacedEntity &&
          lastPlacedEntity.kind === vertex.building.kind &&
          lastPlacedEntity.id === vertex.id
            ? lastPlacedEntity.key
            : null;
        return (
          <BuildingPiece
            key={`bldg-${vertex.id}-${vertex.building.kind}`}
            vertex={vertex}
            kind={vertex.building.kind}
            color={owner.color}
            dropKey={dropKey}
          />
        );
      })}

      {/* Robber pawn (y=0.16 on desert, y=0.205 atop blocked number token) */}
      {robberHex && <RobberPiece hex={robberHex} />}

      {/* Decorative wooden player piece trays around the board */}
      {players.map((p, idx) => (
        <PlayerTrayProp
          key={`tray-${p.id}`}
          slot={traySlots[idx] ?? traySlots[0]}
          color={p.color}
          settlements={p.remainingPieces.settlement}
          cities={p.remainingPieces.city}
          roads={p.remainingPieces.road}
        />
      ))}

      {/* Standing 3D First (1) & Second (2) Player Markers in 5–6 player extension */}
      {showPairedMarkers && gameState && (
        <>
          <PairedMarkerProp
            marker={1}
            slot={traySlots[gameState.primaryPlayerIndex!] ?? traySlots[0]}
            active={gameState.phase !== 'GAME_OVER' && gameState.pairedTurnStage === 'FIRST'}
            animationsEnabled={animationsEnabled}
          />
          <PairedMarkerProp
            marker={2}
            slot={traySlots[gameState.secondaryPlayerIndex!] ?? traySlots[0]}
            active={gameState.phase !== 'GAME_OVER' && gameState.pairedTurnStage === 'SECOND'}
            animationsEnabled={animationsEnabled}
          />
        </>
      )}

      {/* Two 3-slot mahogany bank & development card trays flanking the board */}
      <BankCardTrays />
    </group>
  );
}
