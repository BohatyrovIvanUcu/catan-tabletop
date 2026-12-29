import { Html, useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { TILE_HEIGHT } from '../engine/geometry.ts';
import {
  isExpansion56BoardMode,
  isSeafarersBoardMode,
  type EdgeNode,
  type HarborSpec,
  type HexTile,
  type PlayerColor,
  type TerrainType,
  type VertexNode,
  type WonderId,
  type WonderState,
} from '../engine/types.ts';
import {
  useGameStore,
  type FogRevealAnimation,
  type WonderBuildAnimation,
} from '../store/gameStore.ts';
import { BankCardTrays } from './BankCardTrays.tsx';
import {
  HARBOR_BOAT_PIVOT_GLTF,
  WINDMILL_AXIS_GLTF,
  WINDMILL_PIVOT_GLTF,
  computeEmberFlicker,
  computeFogRevealMotion,
  computeForestBirdPose,
  computeForestLeafPose,
  computeGoldRiverFlowPose,
  computeGoldSparklePose,
  computeHarborBoatMotion,
  computeKilnSmokePuff,
  computeMineDumpChunkPose,
  computeMinecartPose,
  computeSheepPose,
  computeWindmillAngle,
  computeWonderIdleMotion,
  computeWonderStageMotion,
} from './boardAnimationMath.ts';
import {
  PLAYER_COLOR_HEX,
  cloneModelWithMaterials,
  clonePlayerPiece,
} from './materials.ts';
import {
  createSeaTimeUniform,
  enhanceForestWindModel,
  enhanceGoldRiverModel,
  enhanceSeaFrameModel,
} from './seaShaders.ts';
import {
  COASTAL_KIT_MODEL_PATHS,
  computeSeafarersShorelinePieces,
  getCoastalShipRenderOffset,
  type CoastalKitKind,
} from './seafarersShoreline.ts';
import {
  getBankCardFaceTexture,
  getCardDeckSideTexture,
  getHarborBannerTexture,
  getHarborSignTexture,
  getNumberTokenTexture,
  getSeafarersChitTexture,
  getWonderTabletopCardTexture,
} from './textures.ts';
import { useBoardAnimationsEnabled } from './useBoardAnimations.ts';

const TERRAIN_MODEL_PATH: Record<TerrainType, string> = {
  lumber: '/models/hex_forest.glb',
  brick: '/models/hex_hills.glb',
  wool: '/models/hex_pasture.glb',
  grain: '/models/hex_fields.glb',
  ore: '/models/hex_mountains.glb',
  desert: '/models/hex_desert.glb',
  gold: '/models/hex_gold.glb',
  sea: '/models/hex_sea.glb',
  fog: '/models/hex_fog.glb',
};

const SEA_WATER_Y = 0.086;
const CHIT_HEIGHT = 0.042;
const LAIR_DISC_HEIGHT = 0.052;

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

const TRAY_SLOTS_SF35: ReadonlyArray<TraySlot> = [
  { position: [0, 0, 8.25], rotationY: 0, markerOffset: [1.8, 0] },
  { position: [0, 0, -8.25], rotationY: Math.PI, markerOffset: [-1.8, 0] },
  { position: [-9.35, 0, 2.85], rotationY: Math.PI / 2, markerOffset: [0, -1.8] },
  { position: [9.35, 0, 3.15], rotationY: -Math.PI / 2, markerOffset: [0, -1.8] },
];

const TRAY_SLOTS_SF42: ReadonlyArray<TraySlot> = [
  { position: [0, 0, 8.3], rotationY: 0, markerOffset: [1.8, 0] },
  { position: [0, 0, -8.3], rotationY: Math.PI, markerOffset: [-1.8, 0] },
  { position: [-10.25, 0, 2.85], rotationY: Math.PI / 2, markerOffset: [0, -1.8] },
  { position: [10.25, 0, 3.15], rotationY: -Math.PI / 2, markerOffset: [0, -1.8] },
];

const TRAY_SLOTS_SF49: ReadonlyArray<TraySlot> = [
  { position: [0, 0, 8.35], rotationY: 0, markerOffset: [1.8, 0] },
  { position: [0, 0, -8.35], rotationY: Math.PI, markerOffset: [-1.8, 0] },
  { position: [-11.15, 0, 2.85], rotationY: Math.PI / 2, markerOffset: [0, -1.8] },
  { position: [11.15, 0, 3.15], rotationY: -Math.PI / 2, markerOffset: [0, -1.8] },
];

const TRAY_SLOTS_SF56: ReadonlyArray<TraySlot> = [
  { position: [-2.45, 0, 8.6], rotationY: 0, markerOffset: [-1.85, 0] },
  { position: [2.45, 0, 8.6], rotationY: 0, markerOffset: [1.85, 0] },
  { position: [-2.45, 0, -8.6], rotationY: Math.PI, markerOffset: [-1.85, 0] },
  { position: [2.45, 0, -8.6], rotationY: Math.PI, markerOffset: [1.85, 0] },
  { position: [-12.15, 0, 3.1], rotationY: Math.PI / 2, markerOffset: [0, -1.85] },
  { position: [12.15, 0, 3.1], rotationY: -Math.PI / 2, markerOffset: [0, -1.85] },
];

const TRAY_SLOTS_SF63: ReadonlyArray<TraySlot> = [
  { position: [-2.45, 0, 8.65], rotationY: 0, markerOffset: [-1.85, 0] },
  { position: [2.45, 0, 8.65], rotationY: 0, markerOffset: [1.85, 0] },
  { position: [-2.45, 0, -8.65], rotationY: Math.PI, markerOffset: [-1.85, 0] },
  { position: [2.45, 0, -8.65], rotationY: Math.PI, markerOffset: [1.85, 0] },
  { position: [-13.05, 0, 3.1], rotationY: Math.PI / 2, markerOffset: [0, -1.85] },
  { position: [13.05, 0, 3.1], rotationY: -Math.PI / 2, markerOffset: [0, -1.85] },
];

const MENU_PREVIEW_PLAYERS: ReadonlyArray<{
  id: number;
  color: PlayerColor;
  remainingPieces: { settlement: number; city: number; road: number; ship?: number };
}> = [
  { id: 0, color: 'red', remainingPieces: { settlement: 5, city: 4, road: 15, ship: 15 } },
  { id: 1, color: 'blue', remainingPieces: { settlement: 5, city: 4, road: 15, ship: 15 } },
  { id: 2, color: 'orange', remainingPieces: { settlement: 5, city: 4, road: 15, ship: 15 } },
  { id: 3, color: 'white', remainingPieces: { settlement: 5, city: 4, road: 15, ship: 15 } },
];

const MENU_PREVIEW_PLAYERS_5_6: ReadonlyArray<{
  id: number;
  color: PlayerColor;
  remainingPieces: { settlement: number; city: number; road: number; ship?: number };
}> = [
  ...MENU_PREVIEW_PLAYERS,
  { id: 4, color: 'green', remainingPieces: { settlement: 5, city: 4, road: 15, ship: 15 } },
  { id: 5, color: 'purple', remainingPieces: { settlement: 5, city: 4, road: 15, ship: 15 } },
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

const SMOKE_PUFF_COUNT = 6;
const SMOKE_GEOMETRY = new THREE.IcosahedronGeometry(1, 1);
const ORE_CHUNK_GEOMETRY = new THREE.DodecahedronGeometry(0.015, 0);
const LEAF_GEOMETRY = new THREE.PlaneGeometry(0.022, 0.014);
const RIVER_FOAM_GEOMETRY = new THREE.PlaneGeometry(0.072, 0.018);
const RIVER_FLAKE_GEOMETRY = new THREE.OctahedronGeometry(0.011, 0);
const GOLD_SPARKLE_GEOMETRY = new THREE.OctahedronGeometry(1, 0);
const BIRD_WING_GEOMETRY = new THREE.BoxGeometry(0.024, 0.004, 0.056);
const BIRD_BODY_GEOMETRY = new THREE.ConeGeometry(0.009, 0.044, 5);

const KilnSmokeEffect = React.memo(function KilnSmokeEffect({
  hexId,
  animationsEnabled,
}: {
  hexId: number;
  animationsEnabled: boolean;
}): React.JSX.Element {
  const refs = useRef<Array<THREE.Mesh | null>>([]);
  const elapsedRef = useRef(0);
  const materials = useMemo(
    () =>
      Array.from({ length: SMOKE_PUFF_COUNT }, (_, i) => {
        const shade = i % 2 === 0 ? '#E8E2D8' : '#D4CBC0';
        return new THREE.MeshStandardMaterial({
          color: shade,
          roughness: 0.96,
          metalness: 0,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        });
      }),
    [],
  );

  useEffect(() => {
    return () => {
      for (const m of materials) m.dispose();
    };
  }, [materials]);

  useLayoutEffect(() => {
    for (let i = 0; i < SMOKE_PUFF_COUNT; i++) {
      const mesh = refs.current[i];
      if (!mesh) continue;
      const pose = computeKilnSmokePuff(hexId, i, elapsedRef.current);
      mesh.position.set(pose.x, pose.y, pose.z);
      mesh.scale.setScalar(pose.scale);
      mesh.rotation.y = pose.rotY;
      materials[i].opacity = pose.opacity;
      mesh.visible = pose.opacity > 0.01;
    }
  }, [hexId, materials]);

  useFrame((_, delta) => {
    if (!animationsEnabled) return;
    elapsedRef.current += Math.min(delta, 0.05);
    const t = elapsedRef.current;
    for (let i = 0; i < SMOKE_PUFF_COUNT; i++) {
      const mesh = refs.current[i];
      if (!mesh) continue;
      const pose = computeKilnSmokePuff(hexId, i, t);
      mesh.position.set(pose.x, pose.y, pose.z);
      mesh.scale.setScalar(pose.scale);
      mesh.rotation.y = pose.rotY;
      materials[i].opacity = pose.opacity;
      mesh.visible = pose.opacity > 0.01;
    }
  });

  return (
    <group name="kiln-smoke">
      {materials.map((mat, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            refs.current[idx] = el;
          }}
          geometry={SMOKE_GEOMETRY}
          material={mat}
          renderOrder={3}
        />
      ))}
    </group>
  );
});

const MINE_YAW_RAD = (-16.4 * Math.PI) / 180;
const MINE_DUMP_ORIGIN: readonly [number, number, number] = [
  -0.31 + Math.cos(MINE_YAW_RAD) * 0.302,
  0.171,
  0.41 + -Math.sin(MINE_YAW_RAD) * 0.302,
];

const OreMinecartEffect = React.memo(function OreMinecartEffect({
  hexId,
  animationsEnabled,
}: {
  hexId: number;
  animationsEnabled: boolean;
}): React.JSX.Element {
  const { scene } = useGLTF('/models/minecart.glb');
  const cartModel = useMemo(
    () => cloneModelWithMaterials(scene, { castShadow: true, receiveShadow: true }),
    [scene],
  );
  const oreMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#9BA8B8',
        roughness: 0.44,
        metalness: 0.52,
      }),
    [],
  );

  useEffect(() => {
    return () => {
      oreMaterial.dispose();
    };
  }, [oreMaterial]);

  const cartRef = useRef<THREE.Group | null>(null);
  const loadRef = useRef<THREE.Group | null>(null);
  const chunkRefs = useRef<Array<THREE.Mesh | null>>([null, null, null]);
  const elapsedRef = useRef(0);

  const applyPose = (t: number) => {
    const pose = computeMinecartPose(hexId, t);
    const grp = cartRef.current;
    if (grp) {
      grp.visible = pose.visible;
      grp.position.set(pose.x, pose.y, pose.z);
      grp.rotation.set(0, pose.yaw, pose.pitch);
    }
    const load = loadRef.current;
    if (load) {
      load.visible = pose.loadScale > 0.02;
      const s = Math.max(0.01, pose.loadScale);
      load.scale.set(s, s, s);
    }
    for (let i = 0; i < 3; i++) {
      const chunk = chunkRefs.current[i];
      if (!chunk) continue;
      const cp = computeMineDumpChunkPose(i as 0 | 1 | 2, pose.dumpProgress);
      chunk.visible = cp.visible;
      if (cp.visible) {
        chunk.position.set(cp.dx, cp.dy, cp.dz);
        chunk.rotation.set(cp.rotX, 0, cp.rotZ);
      }
    }
  };

  useLayoutEffect(() => {
    // Start slightly into the cycle so static view shows the cart rolling on the rails
    applyPose(elapsedRef.current + 2.5);
  }, [hexId]);

  useFrame((_, delta) => {
    if (!animationsEnabled) return;
    elapsedRef.current += Math.min(delta, 0.05);
    applyPose(elapsedRef.current + 2.5);
  });

  return (
    <group name="ore-minecart-effect">
      <group ref={cartRef}>
        <primitive object={cartModel} />
        <group ref={loadRef} position={[0, 0.047, 0]}>
          <mesh position={[-0.014, 0.004, -0.006]} geometry={ORE_CHUNK_GEOMETRY} material={oreMaterial} castShadow />
          <mesh position={[0.014, 0.005, 0.005]} scale={0.9} geometry={ORE_CHUNK_GEOMETRY} material={oreMaterial} castShadow />
          <mesh position={[0.0, 0.012, 0.0]} scale={0.82} geometry={ORE_CHUNK_GEOMETRY} material={oreMaterial} castShadow />
        </group>
      </group>
      {/* Tumbling ore chunks arcing from the tipped cart into the wooden bunker */}
      <group position={[MINE_DUMP_ORIGIN[0], MINE_DUMP_ORIGIN[1], MINE_DUMP_ORIGIN[2]]} rotation={[0, MINE_YAW_RAD, 0]}>
        {[0, 1, 2].map((idx) => (
          <mesh
            key={idx}
            ref={(el) => {
              chunkRefs.current[idx] = el;
            }}
            visible={false}
            scale={0.78}
            geometry={ORE_CHUNK_GEOMETRY}
            material={oreMaterial}
            castShadow
          />
        ))}
      </group>
    </group>
  );
});

const LEAF_COUNT = 6;

const ForestLifeEffect = React.memo(function ForestLifeEffect({
  hexId,
  animationsEnabled,
}: {
  hexId: number;
  animationsEnabled: boolean;
}): React.JSX.Element {
  const birdRefs = useRef<Array<THREE.Group | null>>([null, null]);
  const leftWingRefs = useRef<Array<THREE.Mesh | null>>([null, null]);
  const rightWingRefs = useRef<Array<THREE.Mesh | null>>([null, null]);
  const leafRefs = useRef<Array<THREE.Mesh | null>>([]);
  const elapsedRef = useRef(0);

  const birdMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#3B2F26',
        roughness: 0.85,
        metalness: 0,
      }),
    [],
  );
  const leafMaterials = useMemo(
    () =>
      Array.from({ length: LEAF_COUNT }, (_, i) => {
        const colors = ['#7FB04F', '#C7A93B', '#5E9847', '#D9933B', '#6FA14B', '#B89B36'];
        return new THREE.MeshStandardMaterial({
          color: colors[i % colors.length],
          roughness: 0.72,
          metalness: 0,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
        });
      }),
    [],
  );

  useEffect(() => {
    return () => {
      birdMat.dispose();
      for (const m of leafMaterials) m.dispose();
    };
  }, [birdMat, leafMaterials]);

  const applyPose = (t: number) => {
    for (let i = 0; i < 2; i++) {
      const grp = birdRefs.current[i];
      if (!grp) continue;
      const pose = computeForestBirdPose(hexId, i as 0 | 1, t);
      grp.position.set(pose.x, pose.y, pose.z);
      grp.rotation.set(pose.bankRoll, pose.yaw, 0);
      const lw = leftWingRefs.current[i];
      const rw = rightWingRefs.current[i];
      if (lw) lw.rotation.x = pose.wingFlapRad;
      if (rw) rw.rotation.x = -pose.wingFlapRad;
    }
    for (let i = 0; i < LEAF_COUNT; i++) {
      const mesh = leafRefs.current[i];
      if (!mesh) continue;
      const lp = computeForestLeafPose(hexId, i, t);
      mesh.position.set(lp.x, lp.y, lp.z);
      mesh.rotation.set(lp.rotX, lp.rotY, lp.rotZ);
      mesh.scale.setScalar(lp.scale);
      leafMaterials[i].opacity = lp.opacity;
      mesh.visible = lp.opacity > 0.02;
    }
  };

  useLayoutEffect(() => {
    applyPose(elapsedRef.current);
  }, [hexId]);

  useFrame((_, delta) => {
    if (!animationsEnabled) return;
    elapsedRef.current += Math.min(delta, 0.05);
    applyPose(elapsedRef.current);
  });

  return (
    <group name="forest-life">
      {[0, 1].map((idx) => (
        <group
          key={`bird-${idx}`}
          ref={(el) => {
            birdRefs.current[idx] = el;
          }}
        >
          <mesh rotation={[0, 0, -Math.PI / 2]} geometry={BIRD_BODY_GEOMETRY} material={birdMat} />
          <mesh
            ref={(el) => {
              leftWingRefs.current[idx] = el;
            }}
            position={[0, 0.002, 0.024]}
            geometry={BIRD_WING_GEOMETRY}
            material={birdMat}
          />
          <mesh
            ref={(el) => {
              rightWingRefs.current[idx] = el;
            }}
            position={[0, 0.002, -0.024]}
            geometry={BIRD_WING_GEOMETRY}
            material={birdMat}
          />
        </group>
      ))}
      {leafMaterials.map((mat, idx) => (
        <mesh
          key={`leaf-${idx}`}
          ref={(el) => {
            leafRefs.current[idx] = el;
          }}
          geometry={LEAF_GEOMETRY}
          material={mat}
          renderOrder={3}
        />
      ))}
    </group>
  );
});

const RIVER_FOAM_COUNT = 6;
const RIVER_FLAKE_COUNT = 3;
const GOLD_SPARKLE_COUNT = 6;

const GoldRiverEffect = React.memo(function GoldRiverEffect({
  hexId,
  animationsEnabled,
}: {
  hexId: number;
  animationsEnabled: boolean;
}): React.JSX.Element {
  const foamRefs = useRef<Array<THREE.Mesh | null>>([]);
  const flakeRefs = useRef<Array<THREE.Mesh | null>>([]);
  const sparkleRefs = useRef<Array<THREE.Mesh | null>>([]);
  const elapsedRef = useRef(0);

  const foamMaterials = useMemo(
    () =>
      Array.from(
        { length: RIVER_FOAM_COUNT },
        () =>
          new THREE.MeshBasicMaterial({
            color: '#F2FBFF',
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
          }),
      ),
    [],
  );
  const flakeMaterials = useMemo(
    () =>
      Array.from(
        { length: RIVER_FLAKE_COUNT },
        () =>
          new THREE.MeshStandardMaterial({
            color: '#FFD74B',
            emissive: '#F5B82E',
            emissiveIntensity: 0.55,
            metalness: 0.9,
            roughness: 0.16,
            transparent: true,
            opacity: 0.9,
          }),
      ),
    [],
  );
  const sparkleMaterials = useMemo(
    () =>
      Array.from(
        { length: GOLD_SPARKLE_COUNT },
        () =>
          new THREE.MeshBasicMaterial({
            color: '#FFF1A6',
            transparent: true,
            opacity: 0,
            depthWrite: false,
          }),
      ),
    [],
  );

  useEffect(() => {
    return () => {
      for (const m of foamMaterials) m.dispose();
      for (const m of flakeMaterials) m.dispose();
      for (const m of sparkleMaterials) m.dispose();
    };
  }, [foamMaterials, flakeMaterials, sparkleMaterials]);

  const applyPose = (t: number) => {
    for (let i = 0; i < RIVER_FOAM_COUNT; i++) {
      const mesh = foamRefs.current[i];
      if (!mesh) continue;
      const fp = computeGoldRiverFlowPose(hexId, i, RIVER_FOAM_COUNT, t, {
        period: 4.8,
        maxT: 1.0,
        y: 0.181,
      });
      mesh.position.set(fp.x, fp.y, fp.z);
      mesh.rotation.set(-Math.PI / 2, 0, fp.yaw);
      mesh.scale.set(fp.scale, 1, 1);
      foamMaterials[i].opacity = fp.opacity * 0.78;
      mesh.visible = fp.opacity > 0.02;
    }
    for (let i = 0; i < RIVER_FLAKE_COUNT; i++) {
      const mesh = flakeRefs.current[i];
      if (!mesh) continue;
      const fl = computeGoldRiverFlowPose(hexId, i, RIVER_FLAKE_COUNT, t, {
        period: 6.2,
        maxT: 0.86,
        laneOffset: (i - 1) * 0.024,
        y: 0.183,
      });
      mesh.position.set(fl.x, fl.y, fl.z);
      mesh.rotation.set(0, t * 2.4 + i, 0);
      mesh.scale.setScalar(fl.scale * 0.85);
      flakeMaterials[i].opacity = fl.opacity;
      mesh.visible = fl.opacity > 0.04;
    }
    for (let i = 0; i < GOLD_SPARKLE_COUNT; i++) {
      const mesh = sparkleRefs.current[i];
      if (!mesh) continue;
      const sp = computeGoldSparklePose(hexId, i, t);
      mesh.position.set(sp.x, sp.y, sp.z);
      mesh.rotation.set(0, sp.rotY, Math.PI / 4);
      mesh.scale.set(sp.scale, sp.scale * 1.4, sp.scale);
      sparkleMaterials[i].opacity = sp.opacity;
      mesh.visible = sp.opacity > 0.04;
    }
  };

  useLayoutEffect(() => {
    applyPose(elapsedRef.current);
  }, [hexId]);

  useFrame((_, delta) => {
    if (!animationsEnabled) return;
    elapsedRef.current += Math.min(delta, 0.05);
    applyPose(elapsedRef.current);
  });

  return (
    <group name="gold-river-life">
      {foamMaterials.map((mat, idx) => (
        <mesh
          key={`foam-${idx}`}
          ref={(el) => {
            foamRefs.current[idx] = el;
          }}
          geometry={RIVER_FOAM_GEOMETRY}
          material={mat}
          renderOrder={3}
        />
      ))}
      {flakeMaterials.map((mat, idx) => (
        <mesh
          key={`flake-${idx}`}
          ref={(el) => {
            flakeRefs.current[idx] = el;
          }}
          geometry={RIVER_FLAKE_GEOMETRY}
          material={mat}
          renderOrder={4}
        />
      ))}
      {sparkleMaterials.map((mat, idx) => (
        <mesh
          key={`sparkle-${idx}`}
          ref={(el) => {
            sparkleRefs.current[idx] = el;
          }}
          geometry={GOLD_SPARKLE_GEOMETRY}
          material={mat}
          renderOrder={5}
        />
      ))}
    </group>
  );
});

const CoastalSeaFrameMesh = React.memo(function CoastalSeaFrameMesh({
  modelPath,
  timeUniform,
}: {
  modelPath: string;
  timeUniform: { value: number };
}): React.JSX.Element {
  const { scene: seaScene } = useGLTF(modelPath);
  const seaModel = useMemo(
    () => cloneModelWithMaterials(seaScene, { castShadow: true, receiveShadow: true }),
    [seaScene],
  );

  useEffect(() => {
    const dispose = enhanceSeaFrameModel(seaModel, timeUniform);
    return dispose;
  }, [seaModel, timeUniform]);

  return <primitive object={seaModel} />;
});

const PairedMarkerProp = React.memo(function PairedMarkerProp({
  marker,
  slot,
  active,
  animationsEnabled,
  seafarersTheme = false,
}: {
  marker: 1 | 2;
  slot: TraySlot;
  active: boolean;
  animationsEnabled: boolean;
  seafarersTheme?: boolean;
}): React.JSX.Element {
  const modelPath = seafarersTheme
    ? marker === 1
      ? '/models/player_marker_sf_1.glb'
      : '/models/player_marker_sf_2.glb'
    : marker === 1
      ? '/models/player_marker_1.glb'
      : '/models/player_marker_2.glb';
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
  seaTimeUniform: { value: number };
  revealKey?: number | null;
  revealDurationMs?: number;
}

const HexTileMesh = React.memo(function HexTileMesh({
  hex,
  isHighlighted,
  animationsEnabled,
  seaTimeUniform,
  revealKey = null,
  revealDurationMs = 1350,
}: HexTileMeshProps): React.JSX.Element {
  const { scene } = useGLTF(TERRAIN_MODEL_PATH[hex.terrain]);
  const { model, rotorPivot, glowMaterial } = useMemo(() => {
    const cloned = cloneModelWithMaterials(scene, {
      castShadow: hex.terrain !== 'sea',
      receiveShadow: true,
    });
    let pivot: THREE.Group | null = null;
    let glowMat: { mat: THREE.MeshStandardMaterial; baseIntensity: number } | null = null;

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
    } else if (hex.terrain === 'brick' || hex.terrain === 'ore' || hex.terrain === 'gold') {
      const targetName =
        hex.terrain === 'brick'
          ? 'hills_kiln_ember'
          : hex.terrain === 'ore'
            ? 'mountains_lantern'
            : 'gold_lantern';
      cloned.traverse((node) => {
        if (glowMat || !(node instanceof THREE.Mesh)) return;
        const orig = node.material;
        if (!(orig instanceof THREE.MeshStandardMaterial)) return;
        if ((orig.name || '').toLowerCase() === targetName || (node.name || '').toLowerCase() === targetName) {
          const mat = orig.clone();
          node.material = mat;
          glowMat = {
            mat,
            baseIntensity: mat.emissiveIntensity || 1.4,
          };
        }
      });
    }

    return {
      model: cloned,
      rotorPivot: pivot,
      glowMaterial: glowMat as { mat: THREE.MeshStandardMaterial; baseIntensity: number } | null,
    };
  }, [scene, hex.terrain]);

  useEffect(() => {
    if (!glowMaterial) return;
    return () => {
      glowMaterial.mat.dispose();
    };
  }, [glowMaterial]);

  useEffect(() => {
    const cleanups: Array<() => void> = [];
    if (hex.terrain === 'sea') {
      cleanups.push(enhanceSeaFrameModel(model, seaTimeUniform));
    } else if (hex.terrain === 'lumber') {
      cleanups.push(enhanceForestWindModel(model, seaTimeUniform));
    } else if (hex.terrain === 'gold') {
      cleanups.push(enhanceForestWindModel(model, seaTimeUniform));
      cleanups.push(enhanceGoldRiverModel(model, seaTimeUniform));
    }
    return () => {
      for (const fn of cleanups) fn();
    };
  }, [hex.terrain, model, seaTimeUniform]);

  const elapsedRef = useRef(0);
  const innerGroupRef = useRef<THREE.Group | null>(null);
  const revealAnimRef = useRef<{
    active: boolean;
    elapsed: number;
    durationSec: number;
    lastKey: number | null;
  }>({
    active: false,
    elapsed: 0,
    durationSec: 1.35,
    lastKey: null,
  });

  useLayoutEffect(() => {
    const grp = innerGroupRef.current;
    if (!grp) return;
    if (
      revealKey !== null &&
      revealKey !== revealAnimRef.current.lastKey &&
      hex.terrain !== 'sea' &&
      hex.terrain !== 'fog'
    ) {
      revealAnimRef.current = {
        active: true,
        elapsed: 0,
        durationSec: Math.max(0.2, revealDurationMs / 1000),
        lastKey: revealKey,
      };
      const m = computeFogRevealMotion(0, true);
      grp.position.y = m.hexY;
      grp.scale.setScalar(m.hexScale);
    } else if (!revealAnimRef.current.active) {
      grp.position.y = 0;
      grp.scale.setScalar(1);
    }
  }, [revealKey, revealDurationMs, hex.terrain]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (revealAnimRef.current.active && innerGroupRef.current) {
      revealAnimRef.current.elapsed += dt;
      const p = Math.min(1, revealAnimRef.current.elapsed / revealAnimRef.current.durationSec);
      const m = computeFogRevealMotion(p, true);
      innerGroupRef.current.position.y = m.hexY;
      innerGroupRef.current.scale.setScalar(m.hexScale);
      if (p >= 1) {
        innerGroupRef.current.position.y = 0;
        innerGroupRef.current.scale.setScalar(1);
        revealAnimRef.current.active = false;
      }
    }
    if (!animationsEnabled) return;
    if (rotorPivot) {
      elapsedRef.current += dt;
      rotorPivot.quaternion.setFromAxisAngle(
        WINDMILL_AXIS_VEC,
        computeWindmillAngle(hex.id, elapsedRef.current),
      );
    } else if (glowMaterial) {
      elapsedRef.current += dt;
      glowMaterial.mat.emissiveIntensity =
        glowMaterial.baseIntensity * computeEmberFlicker(hex.id, elapsedRef.current);
    }
  });

  return (
    <group position={[hex.x, 0, hex.z]} rotation={[0, 0, 0]}>
      <group ref={innerGroupRef}>
        <primitive object={model} />
        {hex.terrain === 'wool' && (
          <PastureFlock hexId={hex.id} animationsEnabled={animationsEnabled} />
        )}
        {hex.terrain === 'brick' && (
          <KilnSmokeEffect hexId={hex.id} animationsEnabled={animationsEnabled} />
        )}
        {hex.terrain === 'ore' && (
          <OreMinecartEffect hexId={hex.id} animationsEnabled={animationsEnabled} />
        )}
        {hex.terrain === 'lumber' && (
          <ForestLifeEffect hexId={hex.id} animationsEnabled={animationsEnabled} />
        )}
        {hex.terrain === 'gold' && (
          <GoldRiverEffect hexId={hex.id} animationsEnabled={animationsEnabled} />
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
    </group>
  );
});

interface NumberTokenMeshProps {
  hex: HexTile;
  tokenNumber: number;
  isBlocked: boolean;
  revealKey?: number | null;
  revealDurationMs?: number;
}

const NumberTokenMesh = React.memo(function NumberTokenMesh({
  hex,
  tokenNumber,
  isBlocked,
  revealKey = null,
  revealDurationMs = 1350,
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
  const groupRef = useRef<THREE.Group | null>(null);
  const revealAnimRef = useRef<{
    active: boolean;
    elapsed: number;
    durationSec: number;
    lastKey: number | null;
  }>({
    active: false,
    elapsed: 0,
    durationSec: 1.35,
    lastKey: null,
  });

  useLayoutEffect(() => {
    const grp = groupRef.current;
    if (!grp) return;
    if (revealKey !== null && revealKey !== revealAnimRef.current.lastKey) {
      revealAnimRef.current = {
        active: true,
        elapsed: 0,
        durationSec: Math.max(0.2, revealDurationMs / 1000),
        lastKey: revealKey,
      };
      grp.visible = false;
      grp.position.set(hex.x, TILE_HEIGHT + 0.52, hex.z);
      grp.scale.setScalar(0.75);
    } else if (!revealAnimRef.current.active) {
      grp.visible = true;
      grp.position.set(hex.x, TILE_HEIGHT, hex.z);
      grp.scale.setScalar(1);
    }
  }, [revealKey, revealDurationMs, hex.x, hex.z]);

  useFrame((_, delta) => {
    const grp = groupRef.current;
    if (!grp || !revealAnimRef.current.active) return;
    revealAnimRef.current.elapsed += Math.min(delta, 0.05);
    const p = Math.min(1, revealAnimRef.current.elapsed / revealAnimRef.current.durationSec);
    const m = computeFogRevealMotion(p, true);
    grp.visible = m.tokenVisible;
    grp.position.set(hex.x, TILE_HEIGHT + m.tokenYOffset, hex.z);
    grp.scale.setScalar(m.tokenScale);
    if (p >= 1) {
      grp.visible = true;
      grp.position.set(hex.x, TILE_HEIGHT, hex.z);
      grp.scale.setScalar(1);
      revealAnimRef.current.active = false;
    }
  });

  return (
    <group ref={groupRef} position={[hex.x, TILE_HEIGHT, hex.z]}>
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
  const { scene: chitScene } = useGLTF('/models/catan_chit.glb');
  const model = useMemo(() => clonePlayerPiece(scene, color), [scene, color]);
  const bonusCount = Math.max(0, vertex.bonusVpTokens ?? 0);
  const baseElevation = TILE_HEIGHT + bonusCount * CHIT_HEIGHT;
  const chitModels = useMemo(
    () =>
      Array.from({ length: bonusCount }, () =>
        cloneModelWithMaterials(chitScene, { castShadow: true, receiveShadow: true }),
      ),
    [chitScene, bonusCount],
  );
  const vpTex = useMemo(() => getSeafarersChitTexture('vp'), []);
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
      grp.position.set(vertex.x, baseElevation + 0.56, vertex.z);
    } else if (!animRef.current.active) {
      grp.position.set(vertex.x, baseElevation, vertex.z);
      grp.scale.setScalar(BUILDING_BASE_SCALE);
    }
    grp.rotation.set(0, facingY, 0);
  }, [dropKey, vertex.x, vertex.z, facingY, baseElevation]);

  useFrame((_, delta) => {
    const grp = groupRef.current;
    if (!grp || !animRef.current.active) return;

    animRef.current.elapsed += Math.min(delta, 0.05);
    const t = Math.min(1, animRef.current.elapsed / 0.46);
    const spring = 1 - Math.exp(-10 * t) * Math.cos(12 * t);
    const yOffset = Math.max(0, (1 - spring) * 0.56);
    grp.position.y = baseElevation + yOffset;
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
      grp.position.y = baseElevation;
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
        <circleGeometry args={[bonusCount > 0 ? Math.max(basePadRadius, 0.24) : basePadRadius, 24]} />
        <meshBasicMaterial color="#1C140E" transparent opacity={0.58} depthWrite={false} />
      </mesh>
      {/* Stacked Seafarers foreign-island / bonus VP Catan chits under the building */}
      {chitModels.map((chit, idx) => (
        <group key={`vp-chit-${idx}`} position={[vertex.x, TILE_HEIGHT + idx * CHIT_HEIGHT, vertex.z]}>
          <primitive object={chit} />
          {idx === chitModels.length - 1 && (
            <mesh position={[0, CHIT_HEIGHT + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.175, 24]} />
              <meshStandardMaterial map={vpTex} roughness={0.55} />
            </mesh>
          )}
        </group>
      ))}
      <group ref={groupRef} scale={BUILDING_BASE_SCALE}>
        <primitive object={model} />
      </group>
      <mesh
        ref={puffRef}
        position={[vertex.x, baseElevation + 0.008, vertex.z]}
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

const CoastalKitPiece = React.memo(function CoastalKitPiece({
  kind,
  x,
  z,
  rotationY,
  timeUniform,
  revealKey = null,
  revealDurationMs = 1350,
}: {
  kind: CoastalKitKind;
  x: number;
  z: number;
  rotationY: number;
  timeUniform: { value: number };
  revealKey?: number | null;
  revealDurationMs?: number;
}): React.JSX.Element {
  const { scene } = useGLTF(COASTAL_KIT_MODEL_PATHS[kind]);
  const model = useMemo(
    () => cloneModelWithMaterials(scene, { castShadow: false, receiveShadow: true }),
    [scene],
  );
  const groupRef = useRef<THREE.Group | null>(null);
  const revealAnimRef = useRef<{
    active: boolean;
    elapsed: number;
    durationSec: number;
    lastKey: number | null;
  }>({
    active: false,
    elapsed: 0,
    durationSec: 1.35,
    lastKey: null,
  });

  useEffect(() => {
    return enhanceSeaFrameModel(model, timeUniform, { foamMode: 'localZ' });
  }, [model, timeUniform]);

  useLayoutEffect(() => {
    const grp = groupRef.current;
    if (!grp) return;
    if (revealKey !== null && revealKey !== revealAnimRef.current.lastKey) {
      revealAnimRef.current = {
        active: true,
        elapsed: 0,
        durationSec: Math.max(0.2, revealDurationMs / 1000),
        lastKey: revealKey,
      };
      grp.position.y = computeFogRevealMotion(0, true).coastY;
    } else if (!revealAnimRef.current.active) {
      grp.position.y = 0;
    }
  }, [revealKey, revealDurationMs]);

  useFrame((_, delta) => {
    const grp = groupRef.current;
    if (!grp || !revealAnimRef.current.active) return;
    revealAnimRef.current.elapsed += Math.min(delta, 0.05);
    const p = Math.min(1, revealAnimRef.current.elapsed / revealAnimRef.current.durationSec);
    grp.position.y = computeFogRevealMotion(p, true).coastY;
    if (p >= 1) {
      grp.position.y = 0;
      revealAnimRef.current.active = false;
    }
  });

  return (
    <group ref={groupRef} position={[x, 0, z]} rotation={[0, rotationY, 0]}>
      <primitive object={model} />
    </group>
  );
});

const FogRevealEffect = React.memo(function FogRevealEffect({
  hex,
  reveal,
}: {
  hex: HexTile;
  reveal: FogRevealAnimation;
}): React.JSX.Element {
  const { scene } = useGLTF('/models/hex_fog.glb');
  const { cloudModel, cloudMaterials } = useMemo(() => {
    const cloned = cloneModelWithMaterials(scene, { castShadow: false, receiveShadow: false });
    const mats: THREE.Material[] = [];
    cloned.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const matList = Array.isArray(node.material) ? node.material : [node.material];
      const isBaseWater =
        node.name === 'fog_base_water' ||
        matList.some((m) => m && m.name === 'fog_base_water');
      if (isBaseWater) {
        node.visible = false;
        return;
      }
      const clonedMats = matList.map((mat) => {
        const next = mat.clone();
        next.transparent = true;
        next.depthWrite = false;
        if ('opacity' in next) {
          next.opacity = 1;
        }
        mats.push(next);
        return next;
      });
      node.material = Array.isArray(node.material) ? clonedMats : clonedMats[0];
      node.renderOrder = 6;
    });
    return { cloudModel: cloned, cloudMaterials: mats };
  }, [scene]);

  useEffect(() => {
    return () => {
      for (const m of cloudMaterials) {
        m.dispose();
      }
    };
  }, [cloudMaterials]);

  const cloudGroupRef = useRef<THREE.Group | null>(null);
  const rippleMeshRef = useRef<THREE.Mesh | null>(null);
  const goldHaloRef = useRef<THREE.Mesh | null>(null);
  const elapsedRef = useRef(0);
  const durationSec = Math.max(0.2, reveal.durationMs / 1000);
  const isLand = reveal.terrain !== 'sea' && reveal.terrain !== 'fog';
  const isGold = reveal.terrain === 'gold';

  useFrame((_, delta) => {
    elapsedRef.current += Math.min(delta, 0.05);
    const p = Math.min(1, elapsedRef.current / durationSec);
    const m = computeFogRevealMotion(p, isLand);

    const cloudGrp = cloudGroupRef.current;
    if (cloudGrp) {
      cloudGrp.visible = m.cloudOpacity > 0.01;
      cloudGrp.position.y = m.cloudY;
      cloudGrp.scale.set(m.cloudScaleXZ, m.cloudScaleY, m.cloudScaleXZ);
      cloudGrp.rotation.y = m.cloudRotY;
      for (const mat of cloudMaterials) {
        if ('opacity' in mat) {
          mat.opacity = m.cloudOpacity;
        }
      }
    }

    const ripple = rippleMeshRef.current;
    if (ripple) {
      ripple.visible = m.rippleOpacity > 0.01;
      ripple.scale.setScalar(m.rippleScale);
      const rMat = ripple.material as THREE.MeshBasicMaterial;
      rMat.opacity = m.rippleOpacity;
    }

    const halo = goldHaloRef.current;
    if (halo) {
      halo.visible = m.goldHaloOpacity > 0.01;
      halo.scale.setScalar(m.goldHaloScale);
      const hMat = halo.material as THREE.MeshBasicMaterial;
      hMat.opacity = m.goldHaloOpacity;
    }
  });

  return (
    <group position={[hex.x, 0, hex.z]}>
      <group ref={cloudGroupRef}>
        <primitive object={cloudModel} />
      </group>
      <mesh
        ref={rippleMeshRef}
        position={[0, SEA_WATER_Y + 0.016, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={4}
      >
        <ringGeometry args={[0.72, 0.92, 36]} />
        <meshBasicMaterial color="#EDF6FC" transparent opacity={0} depthWrite={false} />
      </mesh>
      {isGold && (
        <mesh
          ref={goldHaloRef}
          position={[0, TILE_HEIGHT + 0.014, 0]}
          rotation={[-Math.PI / 2, 0, Math.PI / 6]}
          visible={false}
          renderOrder={5}
        >
          <ringGeometry args={[0.84, 0.96, 6]} />
          <meshBasicMaterial color="#F5C451" transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
});

export const SHIP_BASE_SCALE = 1.05;

interface ShipPieceProps {
  edge: EdgeNode;
  color: PlayerColor;
  isWarship: boolean;
  dropKey: number | null;
  animationsEnabled: boolean;
  waterOffset: { dx: number; dz: number; y: number };
}

const ShipPiece = React.memo(function ShipPiece({
  edge,
  color,
  isWarship,
  dropKey,
  animationsEnabled,
  waterOffset,
}: ShipPieceProps): React.JSX.Element {
  const { scene } = useGLTF('/models/ship.glb');
  const model = useMemo(() => clonePlayerPiece(scene, color), [scene, color]);
  const groupRef = useRef<THREE.Group | null>(null);
  const bobRef = useRef<THREE.Group | null>(null);
  const animRef = useRef<{ active: boolean; elapsed: number; lastKey: number | null }>({
    active: false,
    elapsed: 0,
    lastKey: null,
  });
  const timeRef = useRef(edge.id * 0.73);
  const baseX = edge.x + waterOffset.dx;
  const baseZ = edge.z + waterOffset.dz;
  const baseY = waterOffset.y;

  useLayoutEffect(() => {
    const grp = groupRef.current;
    if (!grp) return;
    if (dropKey !== null && dropKey !== animRef.current.lastKey) {
      animRef.current = { active: true, elapsed: 0, lastKey: dropKey };
      grp.position.set(baseX, baseY + 0.45, baseZ);
    } else if (!animRef.current.active) {
      grp.position.set(baseX, baseY, baseZ);
      grp.scale.setScalar(SHIP_BASE_SCALE);
    }
    grp.rotation.set(0, -edge.angleRad, 0);
  }, [dropKey, baseX, baseZ, baseY, edge.angleRad]);

  useFrame((_, delta) => {
    const grp = groupRef.current;
    const bob = bobRef.current;
    const dt = Math.min(delta, 0.05);
    if (grp && animRef.current.active) {
      animRef.current.elapsed += dt;
      const t = Math.min(1, animRef.current.elapsed / 0.42);
      const spring = 1 - Math.exp(-9 * t) * Math.cos(11 * t);
      grp.position.y = baseY + Math.max(0, (1 - spring) * 0.45);
      if (t >= 1) {
        grp.position.y = baseY;
        grp.scale.setScalar(SHIP_BASE_SCALE);
        animRef.current.active = false;
      }
    }
    if (bob) {
      const heel = isWarship ? 0.16 : 0;
      if (animationsEnabled) {
        timeRef.current += dt;
        bob.position.y = Math.sin(timeRef.current * 2.1) * 0.008;
        bob.rotation.set(heel + Math.sin(timeRef.current * 1.7) * 0.03, 0, Math.cos(timeRef.current * 1.5) * 0.035);
      } else {
        bob.position.y = 0;
        bob.rotation.set(heel, 0, 0);
      }
    }
  });

  return (
    <group ref={groupRef} scale={SHIP_BASE_SCALE}>
      <group ref={bobRef}>
        <primitive object={model} />
        {isWarship && (
          <mesh position={[0.04, 0.34, 0]} rotation={[0, 0, -Math.PI / 2]}>
            <coneGeometry args={[0.042, 0.14, 4]} />
            <meshStandardMaterial color="#B92B27" emissive="#8C231D" emissiveIntensity={0.35} roughness={0.45} />
          </mesh>
        )}
      </group>
    </group>
  );
});

interface PiratePieceProps {
  x: number;
  z: number;
  animationsEnabled: boolean;
}

function PiratePiece({ x, z, animationsEnabled }: PiratePieceProps): React.JSX.Element {
  const { scene } = useGLTF('/models/pirate.glb');
  const model = useMemo(
    () => cloneModelWithMaterials(scene, { castShadow: true, receiveShadow: true }),
    [scene],
  );
  const groupRef = useRef<THREE.Group | null>(null);
  const bobRef = useRef<THREE.Group | null>(null);
  const initializedRef = useRef(false);
  const waveRef = useRef(0);
  const hopRef = useRef<{
    active: boolean;
    elapsed: number;
    from: THREE.Vector3;
    to: THREE.Vector3;
  }>({
    active: false,
    elapsed: 0,
    from: new THREE.Vector3(x, SEA_WATER_Y, z),
    to: new THREE.Vector3(x, SEA_WATER_Y, z),
  });

  useLayoutEffect(() => {
    const grp = groupRef.current;
    if (!grp || initializedRef.current) return;
    initializedRef.current = true;
    grp.position.set(x, SEA_WATER_Y, z);
  }, [x, z]);

  useEffect(() => {
    const nextTo = new THREE.Vector3(x, SEA_WATER_Y, z);
    if (!hopRef.current.to.equals(nextTo)) {
      const currentPos = groupRef.current
        ? groupRef.current.position.clone()
        : hopRef.current.to.clone();
      hopRef.current = { active: true, elapsed: 0, from: currentPos, to: nextTo };
    }
  }, [x, z]);

  useFrame((_, delta) => {
    const grp = groupRef.current;
    const dt = Math.min(delta, 0.05);
    if (grp && hopRef.current.active) {
      hopRef.current.elapsed += dt;
      const t = Math.min(1, hopRef.current.elapsed / 0.44);
      const eased = 1 - Math.pow(1 - t, 3);
      grp.position.lerpVectors(hopRef.current.from, hopRef.current.to, eased);
      grp.position.y += Math.sin(t * Math.PI) * 0.72;
      if (t >= 1) {
        grp.position.copy(hopRef.current.to);
        hopRef.current.active = false;
      }
    }
    if (bobRef.current && animationsEnabled) {
      waveRef.current += dt;
      bobRef.current.position.y = Math.sin(waveRef.current * 1.9) * 0.012;
      bobRef.current.rotation.z = Math.sin(waveRef.current * 1.4) * 0.045;
    }
  });

  return (
    <group ref={groupRef}>
      <group ref={bobRef} scale={1.15}>
        <primitive object={model} />
      </group>
    </group>
  );
}

const TribeGiftProp = React.memo(function TribeGiftProp({
  vertex,
}: {
  vertex: VertexNode;
}): React.JSX.Element | null {
  const gift = vertex.tribeGift;
  const { scene: chitScene } = useGLTF('/models/catan_chit.glb');
  const model = useMemo(
    () => cloneModelWithMaterials(chitScene, { castShadow: true, receiveShadow: true }),
    [chitScene],
  );
  const vpTex = useMemo(() => getSeafarersChitTexture('vp'), []);
  const harborSignTex = useMemo(
    () => (gift?.kind === 'harbor' && gift.harborType ? getHarborSignTexture(gift.harborType) : null),
    [gift],
  );
  const harborBannerTex = useMemo(
    () =>
      gift?.kind === 'harbor' && gift.harborType ? getHarborBannerTexture(gift.harborType) : null,
    [gift],
  );

  const devCardMaterials = useMemo(() => {
    if (gift?.kind !== 'dev_card') return null;
    const top = new THREE.MeshStandardMaterial({
      map: getBankCardFaceTexture('dev_card'),
      roughness: 0.48,
      metalness: 0.04,
    });
    const side = new THREE.MeshStandardMaterial({
      map: getCardDeckSideTexture(),
      roughness: 0.65,
      metalness: 0.0,
    });
    const bottom = new THREE.MeshStandardMaterial({
      color: '#4A321F',
      roughness: 0.72,
      metalness: 0.0,
    });
    return {
      list: [side, side, top, bottom, side, side],
      dispose: () => {
        top.dispose();
        side.dispose();
        bottom.dispose();
      },
    };
  }, [gift?.kind]);

  useEffect(() => {
    return () => {
      devCardMaterials?.dispose();
    };
  }, [devCardMaterials]);

  if (!gift || gift.claimedBy !== null) return null;

  return (
    <group position={[vertex.x, TILE_HEIGHT, vertex.z]}>
      {/* Seated dark-walnut plinth so gifts never float over coastal edges */}
      <mesh position={[0, -0.026, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.165, 0.18, 0.056, 20]} />
        <meshStandardMaterial color="#4A321F" roughness={0.78} metalness={0.02} />
      </mesh>

      {gift.kind === 'dev_card' && devCardMaterials && (
        <mesh position={[0, 0.021, 0]} material={devCardMaterials.list} castShadow receiveShadow>
          <boxGeometry args={[0.4, 0.038, 0.55]} />
        </mesh>
      )}

      {gift.kind === 'harbor' && harborSignTex && harborBannerTex && (
        <>
          <group scale={0.86}>
            <primitive object={model} />
            <mesh position={[0, CHIT_HEIGHT + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.175, 24]} />
              <meshStandardMaterial map={harborSignTex} roughness={0.5} />
            </mesh>
          </group>
          <mesh position={[0, 0.11, 0]} castShadow>
            <cylinderGeometry args={[0.011, 0.013, 0.15, 8]} />
            <meshStandardMaterial color="#5C3B21" roughness={0.78} metalness={0.0} />
          </mesh>
          <sprite position={[0, 0.29, 0]} scale={[0.52, 0.26, 1]} renderOrder={5}>
            <spriteMaterial map={harborBannerTex} transparent depthWrite={false} />
          </sprite>
        </>
      )}

      {gift.kind === 'vp' && (
        <group scale={1.04}>
          <primitive object={model} />
          <mesh position={[0, CHIT_HEIGHT + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.175, 24]} />
            <meshStandardMaterial map={vpTex} roughness={0.5} />
          </mesh>
        </group>
      )}
    </group>
  );
});

const NativeVillageProp = React.memo(function NativeVillageProp({
  vertex,
}: {
  vertex: VertexNode;
}): React.JSX.Element | null {
  const village = vertex.nativeVillage;
  const { scene: hutScene } = useGLTF('/models/village_hut.glb');
  const { scene: chitScene } = useGLTF('/models/catan_chit.glb');
  const hutModel = useMemo(
    () => cloneModelWithMaterials(hutScene, { castShadow: true, receiveShadow: true }),
    [hutScene],
  );
  const clothCount = Math.max(0, village?.clothRemaining ?? 0);
  const chitModels = useMemo(
    () =>
      Array.from({ length: Math.min(clothCount, 5) }, () =>
        cloneModelWithMaterials(chitScene, { castShadow: true, receiveShadow: true }),
      ),
    [chitScene, clothCount],
  );
  const clothTex = useMemo(() => getSeafarersChitTexture('cloth'), []);
  const numTex = useMemo(
    () => (village ? getNumberTokenTexture(village.number, false) : null),
    [village],
  );

  if (!village) return null;

  return (
    <group position={[vertex.x, TILE_HEIGHT, vertex.z]}>
      <primitive object={hutModel} />
      {numTex && (
        <mesh position={[0.19, 0.025, 0.14]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.115, 24]} />
          <meshStandardMaterial map={numTex} roughness={0.52} />
        </mesh>
      )}
      {chitModels.map((chit, idx) => (
        <group key={`cloth-${idx}`} position={[-0.18, idx * 0.032, 0.14]} scale={0.55}>
          <primitive object={chit} />
          {idx === chitModels.length - 1 && (
            <mesh position={[0, CHIT_HEIGHT + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.175, 20]} />
              <meshStandardMaterial map={clothTex} roughness={0.55} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
});

const PirateFortressProp = React.memo(function PirateFortressProp({
  vertex,
  ownerColor,
}: {
  vertex: VertexNode;
  ownerColor: PlayerColor | null;
}): React.JSX.Element | null {
  const fortress = vertex.pirateFortress;
  const { scene: lairScene } = useGLTF('/models/pirate_lair.glb');
  const { scene: markerScene } = useGLTF('/models/wonder_marker.glb');
  const strength = Math.max(0, fortress?.strengthRemaining ?? 0);
  const lairModels = useMemo(
    () =>
      Array.from({ length: strength }, () =>
        cloneModelWithMaterials(lairScene, { castShadow: true, receiveShadow: true }),
      ),
    [lairScene, strength],
  );
  const claimDisc = useMemo(
    () => cloneModelWithMaterials(markerScene, { castShadow: true, receiveShadow: true }),
    [markerScene],
  );
  const claimTex = useMemo(
    () => (ownerColor ? getSeafarersChitTexture('vp', ownerColor) : null),
    [ownerColor],
  );

  if (!fortress || strength <= 0) return null;

  return (
    <group position={[vertex.x, TILE_HEIGHT, vertex.z]}>
      {ownerColor && (
        <group position={[0, 0, 0]}>
          <primitive object={claimDisc} />
          {claimTex && (
            <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.14, 24]} />
              <meshStandardMaterial map={claimTex} roughness={0.45} />
            </mesh>
          )}
        </group>
      )}
      {lairModels.map((lair, idx) => (
        <group key={`lair-${idx}`} position={[0, (ownerColor ? 0.048 : 0) + idx * LAIR_DISC_HEIGHT, 0]}>
          <primitive object={lair} />
        </group>
      ))}
    </group>
  );
});

const WonderSiteProp = React.memo(function WonderSiteProp({
  vertex,
}: {
  vertex: VertexNode;
}): React.JSX.Element | null {
  const site = vertex.wonderSite;
  const { scene: markerScene } = useGLTF('/models/wonder_marker.glb');
  const model = useMemo(
    () => cloneModelWithMaterials(markerScene, { castShadow: true, receiveShadow: true }),
    [markerScene],
  );
  const tex = useMemo(() => (site ? getSeafarersChitTexture(site) : null), [site]);

  if (!site || !tex) return null;

  return (
    <group position={[vertex.x, TILE_HEIGHT + 0.002, vertex.z]} scale={1.08}>
      <primitive object={model} />
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.145, 24]} />
        <meshStandardMaterial map={tex} roughness={0.45} />
      </mesh>
    </group>
  );
});

interface PlayerTrayPropProps {
  slot: TraySlot;
  color: PlayerColor;
  settlements: number;
  cities: number;
  roads: number;
  ships?: number;
}

const PlayerTrayProp = React.memo(function PlayerTrayProp({
  slot,
  color,
  settlements,
  cities,
  roads,
  ships,
}: PlayerTrayPropProps): React.JSX.Element {
  const hasShipPocket = ships !== undefined;
  const shiftX = hasShipPocket ? -0.345 : 0;
  const { scene: trayScene } = useGLTF(
    hasShipPocket ? '/models/player_tray_seafarers.glb' : '/models/player_tray.glb',
  );
  const { scene: settlementScene } = useGLTF('/models/settlement.glb');
  const { scene: cityScene } = useGLTF('/models/city.glb');
  const { scene: roadScene } = useGLTF('/models/road.glb');
  const { scene: shipScene } = useGLTF('/models/ship.glb');

  const trayModel = useMemo(
    () => cloneModelWithMaterials(trayScene, { castShadow: true, receiveShadow: true }),
    [trayScene],
  );

  const pocketFloorY = 0.046;

  const miniSettlements = useMemo(() => {
    const count = Math.max(0, Math.min(5, settlements));
    const coords: Array<[number, number]> = [
      [-0.82 + shiftX, -0.14],
      [-0.56 + shiftX, -0.14],
      [-0.86 + shiftX, 0.14],
      [-0.69 + shiftX, 0.14],
      [-0.52 + shiftX, 0.14],
    ];
    return coords.slice(0, count).map((pos, idx) => ({
      pos,
      model: clonePlayerPiece(settlementScene, color),
      key: idx,
    }));
  }, [settlementScene, color, settlements, shiftX]);

  const miniCities = useMemo(() => {
    const count = Math.max(0, Math.min(4, cities));
    const coords: Array<[number, number]> = [
      [-0.14 + shiftX, -0.14],
      [0.14 + shiftX, -0.14],
      [-0.14 + shiftX, 0.15],
      [0.14 + shiftX, 0.15],
    ];
    return coords.slice(0, count).map((pos, idx) => ({
      pos,
      model: clonePlayerPiece(cityScene, color),
      key: idx,
    }));
  }, [cityScene, color, cities, shiftX]);

  const miniRoads = useMemo(() => {
    const count = Math.max(0, Math.min(15, roads));
    const items: Array<{ pos: [number, number, number]; model: THREE.Group; key: number }> = [];
    for (let i = 0; i < count; i++) {
      const col = i % 3;
      const layer = Math.floor(i / 3);
      const x = 0.69 + shiftX + (col - 1) * 0.16;
      const z = (layer % 2 === 0 ? -0.05 : 0.05);
      const y = pocketFloorY + layer * 0.036;
      items.push({
        pos: [x, y, z],
        model: clonePlayerPiece(roadScene, color),
        key: i,
      });
    }
    return items;
  }, [roadScene, color, roads, shiftX]);

  const miniShips = useMemo(() => {
    if (ships === undefined) return [];
    const count = Math.max(0, Math.min(15, ships));
    const items: Array<{ pos: [number, number, number]; model: THREE.Group; key: number }> = [];
    for (let i = 0; i < count; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      items.push({
        pos: [1.035 + (col - 1) * 0.19, pocketFloorY, (row - 2) * 0.13],
        model: clonePlayerPiece(shipScene, color),
        key: i,
      });
    }
    return items;
  }, [shipScene, color, ships]);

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
      {miniShips.map((item) => (
        <group
          key={`tsh-${item.key}`}
          position={item.pos}
          scale={0.28}
        >
          <primitive object={item.model} />
        </group>
      ))}
    </group>
  );
});

const WONDER_MODEL_PATHS: Record<WonderId, string> = {
  castle: '/models/wonder_castle.glb',
  great_theater: '/models/wonder_great_theater.glb',
  great_library: '/models/wonder_great_library.glb',
  monument: '/models/wonder_monument.glb',
  great_wall: '/models/wonder_great_wall.glb',
  great_bridge: '/models/wonder_great_bridge.glb',
  lighthouse: '/models/wonder_lighthouse.glb',
};

const WONDER_DIORAMA_SCALE: Record<WonderId, number> = {
  castle: 0.9,
  great_theater: 0.9,
  great_library: 0.9,
  monument: 0.88,
  great_wall: 0.9,
  great_bridge: 0.86,
  lighthouse: 0.84,
};

const WONDER_WALL_SEGMENT_PATH = '/models/wonder_wall_segment.glb';

const SPARKLE_ANGLES: readonly number[] = [0, 1.05, 2.09, 3.14, 4.19, 5.24];

const WonderBuildBurstEffect = React.memo(function WonderBuildBurstEffect({
  activeAnim,
  position,
  scale = 1,
  isFinalStage,
}: {
  activeAnim: WonderBuildAnimation;
  position: [number, number, number];
  scale?: number;
  isFinalStage: boolean;
}): React.JSX.Element {
  const ringRef = useRef<THREE.Mesh | null>(null);
  const ringMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const motesGroupRef = useRef<THREE.Group | null>(null);
  const moteMatRefs = useRef<Array<THREE.MeshBasicMaterial | null>>([]);
  const haloRef = useRef<THREE.Mesh | null>(null);
  const haloMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const startMsRef = useRef<number>(0);

  useLayoutEffect(() => {
    startMsRef.current = performance.now();
  }, [activeAnim.id]);

  useFrame(() => {
    const elapsed = performance.now() - startMsRef.current;
    const progress = Math.min(1, Math.max(0, elapsed / activeAnim.durationMs));
    const motion = computeWonderStageMotion(progress, isFinalStage);

    if (ringRef.current && ringMatRef.current) {
      ringRef.current.scale.setScalar(motion.ringScale * scale);
      ringMatRef.current.opacity = motion.ringOpacity;
    }
    if (motesGroupRef.current) {
      motesGroupRef.current.position.y = motion.moteRiseY * scale;
      motesGroupRef.current.rotation.y = progress * 1.4;
      for (let i = 0; i < SPARKLE_ANGLES.length; i++) {
        const m = moteMatRefs.current[i];
        if (m) m.opacity = motion.moteOpacity;
      }
    }
    if (haloRef.current && haloMatRef.current) {
      haloRef.current.scale.set(motion.haloScale * scale, 1, motion.haloScale * scale);
      haloMatRef.current.opacity = motion.haloOpacity;
    }
  });

  return (
    <group position={position}>
      <mesh ref={ringRef} position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.38, 0.48, 32]} />
        <meshBasicMaterial
          ref={ringMatRef}
          color="#FFE69E"
          transparent
          opacity={0}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <group ref={motesGroupRef}>
        {SPARKLE_ANGLES.map((ang, i) => (
          <mesh
            key={i}
            position={[
              Math.cos(ang) * 0.34 * scale,
              (0.12 + (i % 3) * 0.08) * scale,
              Math.sin(ang) * 0.34 * scale,
            ]}
            scale={0.036 * scale}
          >
            <octahedronGeometry args={[1, 0]} />
            <meshBasicMaterial
              ref={(el) => {
                moteMatRefs.current[i] = el;
              }}
              color="#FFE9A3"
              transparent
              opacity={0}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>
      {isFinalStage && (
        <mesh ref={haloRef} position={[0, 0.65 * scale, 0]}>
          <cylinderGeometry args={[0.26, 0.42, 1.3 * scale, 20, 1, true]} />
          <meshBasicMaterial
            ref={haloMatRef}
            color="#FFE28A"
            transparent
            opacity={0}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
});

function collectWonderNodes(root: THREE.Object3D): {
  cardBase: THREE.Object3D | null;
  base: THREE.Object3D | null;
  stages: Array<THREE.Object3D | null>;
  pennants: THREE.Object3D[];
  flames: THREE.Object3D[];
  beacons: THREE.Object3D[];
} {
  const stages: Array<THREE.Object3D | null> = [null, null, null, null];
  let cardBase: THREE.Object3D | null = null;
  let base: THREE.Object3D | null = null;
  const pennants: THREE.Object3D[] = [];
  const flames: THREE.Object3D[] = [];
  const beacons: THREE.Object3D[] = [];

  root.traverse((node) => {
    if (node.name === 'card_base') cardBase = node;
    else if (node.name === 'base') base = node;
    else if (node.name === 'stage_1') stages[0] = node;
    else if (node.name === 'stage_2') stages[1] = node;
    else if (node.name === 'stage_3') stages[2] = node;
    else if (node.name === 'stage_4') stages[3] = node;
    else if (node.name === 'fx_pennant') pennants.push(node);
    else if (node.name === 'fx_flame') flames.push(node);
    else if (node.name === 'fx_beacon') beacons.push(node);
  });

  return { cardBase, base, stages, pennants, flames, beacons };
}

function captureNodeBaseY(nodes: {
  base: THREE.Object3D | null;
  stages: Array<THREE.Object3D | null>;
}): { baseY: number; stageYs: number[] } {
  return {
    baseY: nodes.base ? nodes.base.position.y : 0,
    stageYs: nodes.stages.map((s) => (s ? s.position.y : 0)),
  };
}

const WonderMiniatureDiorama = React.memo(function WonderMiniatureDiorama({
  wonderId,
  stage,
  ownerColor,
  activeAnim,
  animationsEnabled,
  isTabletop = true,
  position,
  rotationY = 0,
  scale = 0.9,
}: {
  wonderId: WonderId;
  stage: number;
  ownerColor: PlayerColor;
  activeAnim: WonderBuildAnimation | null;
  animationsEnabled: boolean;
  isTabletop?: boolean;
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
}): React.JSX.Element {
  const { scene } = useGLTF(WONDER_MODEL_PATHS[wonderId]);
  const model = useMemo(() => clonePlayerPiece(scene, ownerColor), [scene, ownerColor]);
  const nodes = useMemo(() => collectWonderNodes(model), [model]);
  const restPos = useMemo(() => captureNodeBaseY(nodes), [nodes]);
  const animStartRef = useRef<number>(0);
  const idleTimeRef = useRef<number>(0);
  const seed = useMemo(
    () =>
      wonderId === 'castle'
        ? 1
        : wonderId === 'great_theater'
          ? 2
          : wonderId === 'monument'
            ? 3
            : wonderId === 'great_wall'
              ? 4
              : wonderId === 'great_library'
                ? 6
                : wonderId === 'lighthouse'
                  ? 7
                  : 5,
    [wonderId],
  );

  useLayoutEffect(() => {
    if (nodes.cardBase) nodes.cardBase.visible = isTabletop;
    if (nodes.base) {
      nodes.base.visible = true;
      nodes.base.position.y = restPos.baseY;
      nodes.base.scale.set(1, 1, 1);
    }
    for (let i = 0; i < 4; i++) {
      const s = nodes.stages[i];
      if (!s) continue;
      s.visible = stage >= i + 1;
      s.position.y = restPos.stageYs[i];
      s.scale.set(1, 1, 1);
    }
    if (activeAnim) {
      animStartRef.current = performance.now();
    }
  }, [nodes, restPos, isTabletop, stage, activeAnim?.id]);

  useFrame((_, delta) => {
    if (!animationsEnabled) return;
    idleTimeRef.current += Math.min(delta, 0.05);

    if (activeAnim) {
      const elapsed = performance.now() - animStartRef.current;
      const progress = Math.min(1, Math.max(0, elapsed / activeAnim.durationMs));
      const motion = computeWonderStageMotion(progress, activeAnim.stage >= 4);
      const targetNode =
        activeAnim.stage === 0 ? nodes.base : nodes.stages[activeAnim.stage - 1] ?? null;
      const targetBaseY =
        activeAnim.stage === 0 ? restPos.baseY : restPos.stageYs[activeAnim.stage - 1] ?? 0;
      if (targetNode) {
        targetNode.position.y = targetBaseY + motion.yOffset;
        targetNode.scale.set(motion.scaleXZ, motion.scaleY, motion.scaleXZ);
      }
    }

    if (stage >= 4) {
      const idle = computeWonderIdleMotion(seed, idleTimeRef.current);
      for (const p of nodes.pennants) {
        p.rotation.y = idle.pennantYaw * 0.22;
        p.rotation.z = idle.pennantRoll * 0.35;
      }
      for (const f of nodes.flames) {
        f.scale.set(idle.flameScaleXZ, idle.flameScaleY, idle.flameScaleXZ);
      }
      for (const b of nodes.beacons) {
        b.scale.setScalar(idle.beaconScale);
      }
    }
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <group scale={scale}>
        <primitive object={model} />
      </group>
      {activeAnim && animationsEnabled && (
        <WonderBuildBurstEffect
          key={activeAnim.id}
          activeAnim={activeAnim}
          position={[0, 0.02, 0]}
          scale={scale}
          isFinalStage={activeAnim.stage >= 4}
        />
      )}
    </group>
  );
});

const OnBoardWallSegmentPiece = React.memo(function OnBoardWallSegmentPiece({
  x,
  z,
  rotationY,
  ownerColor,
  showTower,
  showBeacon,
  activeAnim,
  animationsEnabled,
  segIndex,
}: {
  x: number;
  z: number;
  rotationY: number;
  ownerColor: PlayerColor;
  showTower: boolean;
  showBeacon: boolean;
  activeAnim: WonderBuildAnimation | null;
  animationsEnabled: boolean;
  segIndex: number;
}): React.JSX.Element {
  const { scene } = useGLTF(WONDER_WALL_SEGMENT_PATH);
  const model = useMemo(() => clonePlayerPiece(scene, ownerColor), [scene, ownerColor]);
  const parts = useMemo(() => {
    let wallBody: THREE.Object3D | null = null;
    let towerBody: THREE.Object3D | null = null;
    let beacon: THREE.Object3D | null = null;
    const flames: THREE.Object3D[] = [];
    const pennants: THREE.Object3D[] = [];
    model.traverse((n) => {
      if (n.name === 'wall_body') wallBody = n;
      else if (n.name === 'tower_body') towerBody = n;
      else if (n.name === 'beacon') beacon = n;
      else if (n.name === 'fx_flame') flames.push(n);
      else if (n.name === 'fx_pennant') pennants.push(n);
    });
    return { wallBody, towerBody, beacon, flames, pennants };
  }, [model]);
  const groupRef = useRef<THREE.Group | null>(null);
  const animStartRef = useRef<number>(0);
  const idleRef = useRef<number>(0);

  const shouldAnimateThis =
    activeAnim !== null &&
    ((activeAnim.stage >= 1 && activeAnim.stage <= 4 && segIndex === activeAnim.stage - 1) ||
      (activeAnim.stage === 3 && showTower) ||
      (activeAnim.stage === 4 && (showTower || showBeacon)));

  useLayoutEffect(() => {
    if (parts.wallBody) (parts.wallBody as THREE.Object3D).visible = true;
    if (parts.towerBody) (parts.towerBody as THREE.Object3D).visible = showTower;
    if (parts.beacon) (parts.beacon as THREE.Object3D).visible = showBeacon;
    if (groupRef.current) {
      groupRef.current.position.set(x, TILE_HEIGHT + 0.002, z);
      groupRef.current.scale.set(1, 1, 1);
    }
    if (shouldAnimateThis) {
      animStartRef.current = performance.now();
    }
  }, [parts, x, z, showTower, showBeacon, shouldAnimateThis, activeAnim?.id]);

  useFrame((_, delta) => {
    if (!animationsEnabled) return;
    idleRef.current += Math.min(delta, 0.05);

    if (shouldAnimateThis && activeAnim && groupRef.current) {
      const elapsed = performance.now() - animStartRef.current;
      const progress = Math.min(1, Math.max(0, elapsed / activeAnim.durationMs));
      const motion = computeWonderStageMotion(progress, activeAnim.stage >= 4);
      groupRef.current.position.y = TILE_HEIGHT + 0.002 + motion.yOffset * 0.6;
      groupRef.current.scale.set(motion.scaleXZ, motion.scaleY, motion.scaleXZ);
    }

    if (showBeacon) {
      const idle = computeWonderIdleMotion(10 + segIndex, idleRef.current);
      for (const f of parts.flames) {
        f.scale.set(idle.flameScaleXZ, idle.flameScaleY, idle.flameScaleXZ);
      }
      for (const p of parts.pennants) {
        p.rotation.y = idle.pennantYaw * 0.22;
        p.rotation.z = idle.pennantRoll * 0.35;
      }
    }
  });

  return (
    <group>
      <group
        ref={groupRef}
        position={[x, TILE_HEIGHT + 0.002, z]}
        rotation={[0, rotationY, 0]}
      >
        <primitive object={model} />
      </group>
      {shouldAnimateThis && activeAnim && animationsEnabled && (
        <WonderBuildBurstEffect
          key={`${activeAnim.id}-${segIndex}`}
          activeAnim={activeAnim}
          position={[x, TILE_HEIGHT + 0.02, z]}
          scale={0.72}
          isFinalStage={activeAnim.stage >= 4}
        />
      )}
    </group>
  );
});

const OnBoardGreatWall = React.memo(function OnBoardGreatWall({
  board,
  wonder,
  ownerColor,
  activeAnim,
  animationsEnabled,
}: {
  board: { hexes: HexTile[]; vertices: VertexNode[]; edges: EdgeNode[] };
  wonder: WonderState;
  ownerColor: PlayerColor;
  activeAnim: WonderBuildAnimation | null;
  animationsEnabled: boolean;
}): React.JSX.Element | null {
  const wallEdges = useMemo(() => {
    const wallVertIds = new Set(
      board.vertices.filter((v) => v.wonderSite === 'great_wall').map((v) => v.id),
    );
    return board.edges
      .filter((e) => wallVertIds.has(e.vertexIds[0]) && wallVertIds.has(e.vertexIds[1]))
      .sort((a, b) => a.z - b.z)
      .map((e) => {
        const desertHex = e.hexIds
          .map((hid) => board.hexes[hid])
          .find((h) => h && h.terrain === 'desert');
        let ox = 0;
        let oz = 0;
        if (desertHex) {
          const dx = desertHex.x - e.x;
          const dz = desertHex.z - e.z;
          const len = Math.hypot(dx, dz) || 1;
          ox = (dx / len) * 0.14;
          oz = (dz / len) * 0.14;
        }
        return {
          id: e.id,
          x: e.x + ox,
          z: e.z + oz,
          rotationY: -e.angleRad,
        };
      });
  }, [board]);

  if (wonder.stage < 1 || wallEdges.length === 0) return null;
  const visibleCount = Math.min(wonder.stage, wallEdges.length);

  return (
    <group name="onboard-great-wall">
      {wallEdges.slice(0, visibleCount).map((seg, idx) => (
        <OnBoardWallSegmentPiece
          key={`gw-seg-${seg.id}`}
          x={seg.x}
          z={seg.z}
          rotationY={seg.rotationY}
          ownerColor={ownerColor}
          showTower={(wonder.stage >= 3 && (idx === 0 || idx === 2)) || (wonder.stage >= 4 && idx === 3)}
          showBeacon={wonder.stage >= 4 && (idx === 0 || idx === 3)}
          activeAnim={activeAnim}
          animationsEnabled={animationsEnabled}
          segIndex={idx}
        />
      ))}
    </group>
  );
});

const OnBoardGreatBridge = React.memo(function OnBoardGreatBridge({
  board,
  wonder,
  ownerColor,
  activeAnim,
  animationsEnabled,
}: {
  board: { vertices: VertexNode[]; edges: EdgeNode[] };
  wonder: WonderState;
  ownerColor: PlayerColor;
  activeAnim: WonderBuildAnimation | null;
  animationsEnabled: boolean;
}): React.JSX.Element | null {
  const bridgeEdge = useMemo(() => {
    const ids = new Set(
      board.vertices.filter((v) => v.wonderSite === 'great_bridge').map((v) => v.id),
    );
    return (
      board.edges.find((e) => ids.has(e.vertexIds[0]) && ids.has(e.vertexIds[1])) ?? null
    );
  }, [board]);

  if (!bridgeEdge || wonder.stage < 1) return null;

  return (
    <WonderMiniatureDiorama
      wonderId="great_bridge"
      stage={wonder.stage}
      ownerColor={ownerColor}
      activeAnim={activeAnim}
      animationsEnabled={animationsEnabled}
      isTabletop={false}
      position={[bridgeEdge.x, SEA_WATER_Y + 0.002, bridgeEdge.z]}
      rotationY={-bridgeEdge.angleRad}
      scale={1}
    />
  );
});

const OnBoardLighthouse = React.memo(function OnBoardLighthouse({
  board,
  wonder,
  ownerColor,
  activeAnim,
  animationsEnabled,
}: {
  board: { vertices: VertexNode[]; edges: EdgeNode[] };
  wonder: WonderState;
  ownerColor: PlayerColor;
  activeAnim: WonderBuildAnimation | null;
  animationsEnabled: boolean;
}): React.JSX.Element | null {
  const lhEdge = useMemo(() => {
    const ids = new Set(
      board.vertices.filter((v) => v.wonderSite === 'lighthouse').map((v) => v.id),
    );
    return (
      board.edges.find((e) => ids.has(e.vertexIds[0]) && ids.has(e.vertexIds[1])) ?? null
    );
  }, [board]);

  if (!lhEdge || wonder.stage < 1) return null;

  return (
    <WonderMiniatureDiorama
      wonderId="lighthouse"
      stage={wonder.stage}
      ownerColor={ownerColor}
      activeAnim={activeAnim}
      animationsEnabled={animationsEnabled}
      isTabletop={false}
      position={[lhEdge.x, SEA_WATER_Y + 0.002, lhEdge.z]}
      rotationY={0}
      scale={0.78}
    />
  );
});

const PirateSafeZoneMarker = React.memo(function PirateSafeZoneMarker({
  hex,
}: {
  hex: HexTile;
}): React.JSX.Element {
  const tex = useMemo(() => getSeafarersChitTexture('forbidden'), []);
  return (
    <group position={[hex.x, SEA_WATER_Y + 0.012, hex.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.28, 0.34, 24]} />
        <meshBasicMaterial color="#E8BE6B" transparent opacity={0.78} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.24, 24]} />
        <meshStandardMaterial map={tex} roughness={0.42} />
      </mesh>
    </group>
  );
});

const WONDER_CARD_WIDTH = 1.62;
const WONDER_CARD_DEPTH = 2.025;
const WONDER_CARD_HEIGHT = 0.036;
const WONDER_CARD_ROW_Z = -8.46;
const WONDER_CARD_SPACING = 1.82;

function getWonderTokenTarget(stage: number): [number, number] {
  if (stage <= 0) {
    // Upper-right claim medallion on the 512×640 canvas (414, 110)
    return [0.49, -0.655];
  }
  const clamped = Math.min(4, Math.max(1, stage));
  return [-0.457 + (clamped - 1) * 0.304, 0.717];
}

const WonderTabletopCard = React.memo(function WonderTabletopCard({
  wonder,
  x,
  z,
  ownerColor,
  activeAnim,
  animationsEnabled,
}: {
  wonder: WonderState;
  x: number;
  z: number;
  ownerColor: PlayerColor | null;
  activeAnim: WonderBuildAnimation | null;
  animationsEnabled: boolean;
}): React.JSX.Element {
  const tex = useMemo(() => getWonderTabletopCardTexture(wonder.id), [wonder.id]);
  const tokenGroupRef = useRef<THREE.Group | null>(null);
  const [targetX, targetZ] = getWonderTokenTarget(wonder.stage);
  const isComplete = wonder.stage >= 4;

  useLayoutEffect(() => {
    if (tokenGroupRef.current) {
      tokenGroupRef.current.position.set(targetX, WONDER_CARD_HEIGHT + 0.002, targetZ);
    }
  }, [wonder.claimedBy]);

  useFrame((_, delta) => {
    const grp = tokenGroupRef.current;
    if (!grp) return;
    if (!animationsEnabled) {
      grp.position.set(targetX, WONDER_CARD_HEIGHT + 0.002, targetZ);
      return;
    }
    const alpha = Math.min(1, Math.min(delta, 0.05) * 9);
    grp.position.x = THREE.MathUtils.lerp(grp.position.x, targetX, alpha);
    grp.position.z = THREE.MathUtils.lerp(grp.position.z, targetZ, alpha);
    grp.position.y = WONDER_CARD_HEIGHT + 0.002;
  });

  const rimColor = isComplete ? '#E8BE6B' : '#4B3321';

  return (
    <group position={[x, 0, z]}>
      {/* Portrait laminated cardstock slab resting flush on y = 0 */}
      <mesh position={[0, WONDER_CARD_HEIGHT / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[WONDER_CARD_WIDTH, WONDER_CARD_HEIGHT, WONDER_CARD_DEPTH]} />
        <meshStandardMaterial color={rimColor} roughness={isComplete ? 0.32 : 0.62} metalness={isComplete ? 0.35 : 0.06} />
      </mesh>
      {/* Top Wonder illustration + 4-stage track */}
      <mesh position={[0, WONDER_CARD_HEIGHT + 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[WONDER_CARD_WIDTH - 0.03, WONDER_CARD_DEPTH - 0.03]} />
        <meshStandardMaterial map={tex} roughness={0.46} metalness={0.04} />
      </mesh>
      {/* Subtle golden glow bezel when completed (4/4) */}
      {isComplete && (
        <mesh
          position={[0, WONDER_CARD_HEIGHT + 0.0015, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[1, WONDER_CARD_DEPTH / WONDER_CARD_WIDTH, 1]}
        >
          <ringGeometry args={[0.78, 0.85, 4]} />
          <meshBasicMaterial color="#FFE69E" transparent opacity={0.45} depthWrite={false} />
        </mesh>
      )}
      {/* Staged 3D Wonder miniature rising on top of the card artwork when claimed */}
      {ownerColor !== null && (
        <WonderMiniatureDiorama
          wonderId={wonder.id}
          stage={wonder.stage}
          ownerColor={ownerColor}
          activeAnim={activeAnim}
          animationsEnabled={animationsEnabled}
          isTabletop
          position={[-0.06, WONDER_CARD_HEIGHT + 0.002, -0.18]}
          scale={WONDER_DIORAMA_SCALE[wonder.id]}
        />
      )}
      {/* 3D wooden player claim/stage progress token */}
      {ownerColor !== null && (
        <group ref={tokenGroupRef} position={[targetX, WONDER_CARD_HEIGHT + 0.002, targetZ]}>
          <mesh position={[0, 0.028, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.095, 0.105, 0.056, 24]} />
            <meshStandardMaterial
              color={PLAYER_COLOR_HEX[ownerColor]}
              roughness={0.34}
              metalness={0.06}
            />
          </mesh>
          <mesh position={[0, 0.057, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.078, 0.098, 24]} />
            <meshStandardMaterial color="#E8BE6B" roughness={0.3} metalness={0.45} />
          </mesh>
        </group>
      )}
    </group>
  );
});

const WonderTabletopRow = React.memo(function WonderTabletopRow({
  wonders,
  players,
  wonderBuildAnimations,
  animationsEnabled,
}: {
  wonders: ReadonlyArray<WonderState>;
  players: ReadonlyArray<{ id: number; color: PlayerColor }>;
  wonderBuildAnimations: ReadonlyArray<WonderBuildAnimation>;
  animationsEnabled: boolean;
}): React.JSX.Element {
  const spacing = wonders.length > 5 ? 1.68 : WONDER_CARD_SPACING;
  const rowZ = wonders.length > 5 ? -8.56 : WONDER_CARD_ROW_Z;
  const halfSpan = ((wonders.length - 1) * spacing) / 2;
  return (
    <group name="wonder-tabletop-row">
      {wonders.map((w, idx) => {
        const owner = w.claimedBy !== null ? players[w.claimedBy] ?? null : null;
        const activeAnim = wonderBuildAnimations.find((a) => a.wonderId === w.id) ?? null;
        return (
          <WonderTabletopCard
            key={w.id}
            wonder={w}
            x={-halfSpan + idx * spacing}
            z={rowZ}
            ownerColor={owner?.color ?? null}
            activeAnim={activeAnim}
            animationsEnabled={animationsEnabled}
          />
        );
      })}
    </group>
  );
});

export function BoardScene(): React.JSX.Element {
  const screen = useGameStore((s) => s.screen);
  const gameState = useGameStore((s) => s.gameState);
  const menuPreviewBoard = useGameStore((s) => s.menuPreviewBoard);
  const menuPreviewPlayerCount = useGameStore((s) => s.menuPreviewPlayerCount);
  const diceAnimation = useGameStore((s) => s.diceAnimation);
  const fogReveals = useGameStore((s) => s.fogReveals);
  const wonderBuildAnimations = useGameStore((s) => s.wonderBuildAnimations);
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
  const hexCount = activeBoard.hexes.length;
  const isSeafarers = isSeafarersBoardMode(activeBoard.boardMode) || hexCount >= 35;
  const is56 = hexCount === 30;
  const isPaired =
    isExpansion56BoardMode(activeBoard.boardMode) || hexCount === 30 || hexCount >= 56;
  const boardSizeKey =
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
              : is56
                ? '5_6'
                : 'base';
  const seaFramePath =
    boardSizeKey === 'sf63'
      ? '/models/sea_frame_sf_63.glb'
      : boardSizeKey === 'sf56'
        ? '/models/sea_frame_sf_56.glb'
        : boardSizeKey === 'sf49'
          ? '/models/sea_frame_sf_49.glb'
          : boardSizeKey === 'sf42'
            ? '/models/sea_frame_sf_42.glb'
            : boardSizeKey === 'sf35'
              ? '/models/sea_frame_sf_35.glb'
              : boardSizeKey === '5_6'
                ? '/models/sea_frame_5_6.glb'
                : '/models/sea_frame.glb';
  const tableScale: [number, number, number] =
    boardSizeKey === 'sf63'
      ? [2.16, 1, 1.78]
      : boardSizeKey === 'sf56'
        ? [1.98, 1, 1.72]
        : boardSizeKey === 'sf49'
          ? [1.78, 1, 1.64]
          : boardSizeKey === 'sf42'
            ? [1.66, 1, 1.6]
            : boardSizeKey === 'sf35'
              ? [1.56, 1, 1.58]
              : boardSizeKey === '5_6'
                ? [1.28, 1, 1.42]
                : [1, 1, 1];
  const wonders = activeBoard.wonders ?? [];
  const hasWonders = wonders.length > 0;
  const baseTraySlots =
    boardSizeKey === 'sf63'
      ? TRAY_SLOTS_SF63
      : boardSizeKey === 'sf56'
        ? TRAY_SLOTS_SF56
        : boardSizeKey === 'sf49'
          ? TRAY_SLOTS_SF49
          : boardSizeKey === 'sf42'
            ? TRAY_SLOTS_SF42
            : boardSizeKey === 'sf35'
              ? TRAY_SLOTS_SF35
              : boardSizeKey === '5_6'
                ? TRAY_SLOTS_5_6
                : TRAY_SLOTS;
  const traySlots = useMemo(() => {
    if (!hasWonders) return baseTraySlots;
    if (boardSizeKey === 'sf49') {
      return baseTraySlots.map((slot, idx) =>
        idx === 1
          ? {
              ...slot,
              position: [slot.position[0], slot.position[1], -10.75] as [number, number, number],
            }
          : slot,
      );
    }
    if (boardSizeKey === 'sf63') {
      return baseTraySlots.map((slot, idx) =>
        idx === 2 || idx === 3
          ? {
              ...slot,
              position: [slot.position[0], slot.position[1], -10.95] as [number, number, number],
            }
          : slot,
      );
    }
    return baseTraySlots;
  }, [hasWonders, boardSizeKey, baseTraySlots]);
  const frameHalfX =
    boardSizeKey === 'sf63'
      ? 11.57
      : boardSizeKey === 'sf56'
        ? 10.71
        : boardSizeKey === 'sf49'
          ? 9.84
          : boardSizeKey === 'sf42'
            ? 8.97
            : boardSizeKey === 'sf35'
              ? 8.11
              : 5.95;

  const seaTimeUniform = useMemo(() => createSeaTimeUniform(), []);
  useFrame((_, delta) => {
    if (!animationsEnabled) return;
    seaTimeUniform.value += Math.min(delta, 0.05);
  });

  const hasRobber = screen === 'playing' && gameState ? gameState.hasRobber !== false : !isSeafarers || activeBoard.desertHexId >= 0;
  const robberHexId =
    screen === 'playing' && gameState ? gameState.robberHexId : activeBoard.desertHexId;
  const robberHex =
    hasRobber && robberHexId >= 0
      ? activeBoard.hexes[robberHexId] ?? activeBoard.hexes[activeBoard.desertHexId]
      : null;

  const hasPirate =
    isSeafarers &&
    (screen === 'playing' && gameState
      ? gameState.hasPirate !== false
      : activeBoard.pirateStartHexId !== undefined);
  const pirateHexId =
    screen === 'playing' && gameState
      ? gameState.pirateHexId ?? null
      : activeBoard.pirateStartHexId ?? null;
  const pirateAnchor: [number, number] =
    pirateHexId !== null && activeBoard.hexes[pirateHexId]
      ? [activeBoard.hexes[pirateHexId].x, activeBoard.hexes[pirateHexId].z]
      : activeBoard.pirateFrameAnchor ?? [frameHalfX - 1.85, 0];

  const previewPlayers = isPaired
    ? MENU_PREVIEW_PLAYERS_5_6.slice(0, Math.max(5, Math.min(6, menuPreviewPlayerCount)))
    : MENU_PREVIEW_PLAYERS.slice(0, Math.max(3, Math.min(4, menuPreviewPlayerCount)));
  const players =
    screen === 'playing' && gameState ? gameState.players : previewPlayers;

  const showPairedMarkers =
    screen === 'playing' &&
    gameState !== null &&
    isPaired &&
    gameState.primaryPlayerIndex !== undefined &&
    gameState.secondaryPlayerIndex !== undefined;

  const shorelinePieces = useMemo(
    () => (isSeafarers ? computeSeafarersShorelinePieces(activeBoard) : []),
    [isSeafarers, activeBoard],
  );

  const fogRevealByHexId = useMemo(() => {
    const map = new Map<number, FogRevealAnimation>();
    if (screen !== 'playing') return map;
    for (const reveal of fogReveals) {
      map.set(reveal.hexId, reveal);
    }
    return map;
  }, [screen, fogReveals]);

  return (
    <group name="board-diorama">
      {/* Wooden tavern table surface (top at y = 0.00) */}
      <group scale={tableScale}>
        <primitive object={tableModel} />
      </group>

      {/* Coastal hexagonal sea frame (water at y = 0.09) */}
      <CoastalSeaFrameMesh
        key={boardSizeKey}
        modelPath={seaFramePath}
        timeUniform={seaTimeUniform}
      />

      {/* Pointy-top terrain diorama hexes */}
      {activeBoard.hexes.map((hex) => {
        const reveal = fogRevealByHexId.get(hex.id);
        return (
          <HexTileMesh
            key={`${boardSizeKey}-${hex.id}-${hex.terrain}`}
            hex={hex}
            animationsEnabled={animationsEnabled}
            seaTimeUniform={seaTimeUniform}
            revealKey={reveal ? reveal.id : null}
            revealDurationMs={reveal?.durationMs}
            isHighlighted={
              highlightedSum !== null &&
              hex.number === highlightedSum &&
              hex.id !== robberHexId &&
              hex.terrain !== 'desert' &&
              hex.terrain !== 'sea' &&
              hex.terrain !== 'fog'
            }
          />
        );
      })}

      {/* Modular sculpted coastal beaches, surf foam, turquoise shallows & granite outcrops */}
      {isSeafarers &&
        shorelinePieces.map((piece) => {
          const reveal =
            piece.hexIds
              .map((hid) => fogRevealByHexId.get(hid))
              .find((r): r is FogRevealAnimation => Boolean(r && r.terrain !== 'sea')) ?? null;
          return (
            <CoastalKitPiece
              key={piece.key}
              kind={piece.kind}
              x={piece.x}
              z={piece.z}
              rotationY={piece.rotationY}
              timeUniform={seaTimeUniform}
              revealKey={reveal ? reveal.id : null}
              revealDurationMs={reveal?.durationMs}
            />
          );
        })}

      {/* Dissipating fog cloud canopy, surf ripple & gold discovery shimmer */}
      {screen === 'playing' &&
        isSeafarers &&
        fogReveals.map((reveal) => {
          const hex = activeBoard.hexes[reveal.hexId];
          return hex ? (
            <FogRevealEffect key={`fog-reveal-${reveal.id}`} hex={hex} reveal={reveal} />
          ) : null;
        })}

      {/* Number tokens */}
      {activeBoard.hexes.map((hex) => {
        if (hex.number === null) return null;
        const reveal = fogRevealByHexId.get(hex.id);
        return (
          <NumberTokenMesh
            key={`tok-${hex.id}`}
            hex={hex}
            tokenNumber={hex.number}
            isBlocked={hasRobber && hex.id === robberHexId}
            revealKey={reveal ? reveal.id : null}
            revealDurationMs={reveal?.durationMs}
          />
        );
      })}

      {/* Coastal harbor piers with upright rate badges */}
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

      {/* Placed Seafarers ships */}
      {isSeafarers &&
        activeBoard.edges.map((edge) => {
          if (edge.shipPlayerId === null || edge.shipPlayerId === undefined) return null;
          const owner = players[edge.shipPlayerId];
          if (!owner) return null;
          const dropKey =
            lastPlacedEntity?.kind === 'ship' && lastPlacedEntity.id === edge.id
              ? lastPlacedEntity.key
              : null;
          return (
            <ShipPiece
              key={`ship-${edge.id}`}
              edge={edge}
              color={owner.color}
              isWarship={Boolean(edge.isWarship)}
              dropKey={dropKey}
              animationsEnabled={animationsEnabled}
              waterOffset={getCoastalShipRenderOffset(activeBoard, edge)}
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

      {/* Seafarers scenario vertex props: S5 tribe gifts, S6 native villages, S7 pirate fortresses, S8 wonder sites & forbidden markers */}
      {isSeafarers &&
        activeBoard.vertices.map((vertex) => (
          <React.Fragment key={`sf-v-${vertex.id}`}>
            {vertex.tribeGift && <TribeGiftProp vertex={vertex} />}
            {vertex.nativeVillage && <NativeVillageProp vertex={vertex} />}
            {vertex.pirateFortress && (
              <PirateFortressProp
                vertex={vertex}
                ownerColor={
                  vertex.colorClaimPlayerId !== null && vertex.colorClaimPlayerId !== undefined
                    ? players[vertex.colorClaimPlayerId]?.color ?? null
                    : null
                }
              />
            )}
            {vertex.wonderSite &&
              !(
                (vertex.wonderSite === 'great_wall' &&
                  (wonders.find((w) => w.id === 'great_wall')?.stage ?? 0) >= 1) ||
                (vertex.wonderSite === 'great_bridge' &&
                  (wonders.find((w) => w.id === 'great_bridge')?.stage ?? 0) >= 1) ||
                (vertex.wonderSite === 'lighthouse' &&
                  (wonders.find((w) => w.id === 'lighthouse')?.stage ?? 0) >= 1)
              ) && <WonderSiteProp vertex={vertex} />}
          </React.Fragment>
        ))}

      {/* Scenario 7 (5–6): safe sea hex `!` where pirate fleet skips raids */}
      {isSeafarers &&
        activeBoard.pirateSafeHexIds?.map((hid) => {
          const hex = activeBoard.hexes[hid];
          return hex ? <PirateSafeZoneMarker key={`psafe-${hid}`} hex={hex} /> : null;
        })}

      {/* Live on-board Scenario 8 3D Great Wall segments, Great Bridge & Lighthouse crossings */}
      {isSeafarers && hasWonders && (() => {
        const wallWonder = wonders.find((w) => w.id === 'great_wall');
        const wallOwner =
          wallWonder && wallWonder.claimedBy !== null ? players[wallWonder.claimedBy] ?? null : null;
        const bridgeWonder = wonders.find((w) => w.id === 'great_bridge');
        const bridgeOwner =
          bridgeWonder && bridgeWonder.claimedBy !== null
            ? players[bridgeWonder.claimedBy] ?? null
            : null;
        const lighthouseWonder = wonders.find((w) => w.id === 'lighthouse');
        const lighthouseOwner =
          lighthouseWonder && lighthouseWonder.claimedBy !== null
            ? players[lighthouseWonder.claimedBy] ?? null
            : null;
        return (
          <>
            {wallWonder && wallOwner && (
              <OnBoardGreatWall
                board={activeBoard}
                wonder={wallWonder}
                ownerColor={wallOwner.color}
                activeAnim={wonderBuildAnimations.find((a) => a.wonderId === 'great_wall') ?? null}
                animationsEnabled={animationsEnabled}
              />
            )}
            {bridgeWonder && bridgeOwner && (
              <OnBoardGreatBridge
                board={activeBoard}
                wonder={bridgeWonder}
                ownerColor={bridgeOwner.color}
                activeAnim={wonderBuildAnimations.find((a) => a.wonderId === 'great_bridge') ?? null}
                animationsEnabled={animationsEnabled}
              />
            )}
            {lighthouseWonder && lighthouseOwner && (
              <OnBoardLighthouse
                board={activeBoard}
                wonder={lighthouseWonder}
                ownerColor={lighthouseOwner.color}
                activeAnim={wonderBuildAnimations.find((a) => a.wonderId === 'lighthouse') ?? null}
                animationsEnabled={animationsEnabled}
              />
            )}
          </>
        );
      })()}

      {/* Robber pawn (y=0.16 on desert, y=0.205 atop blocked number token) */}
      {robberHex && <RobberPiece hex={robberHex} />}

      {/* Seafarers Pirate ship pawn */}
      {hasPirate && (
        <PiratePiece
          x={pirateAnchor[0]}
          z={pirateAnchor[1]}
          animationsEnabled={animationsEnabled}
        />
      )}

      {/* Decorative wooden player piece trays around the board */}
      {players.map((p, idx) => (
        <PlayerTrayProp
          key={`tray-${p.id}`}
          slot={traySlots[idx] ?? traySlots[0]}
          color={p.color}
          settlements={p.remainingPieces.settlement}
          cities={p.remainingPieces.city}
          roads={p.remainingPieces.road}
          ships={isSeafarers ? p.remainingPieces.ship : undefined}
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
            seafarersTheme={isSeafarers}
          />
          <PairedMarkerProp
            marker={2}
            slot={traySlots[gameState.secondaryPlayerIndex!] ?? traySlots[0]}
            active={gameState.phase !== 'GAME_OVER' && gameState.pairedTurnStage === 'SECOND'}
            animationsEnabled={animationsEnabled}
            seafarersTheme={isSeafarers}
          />
        </>
      )}

      {/* Two 3-slot mahogany bank & development card trays flanking the board */}
      <BankCardTrays />

      {/* Scenario 8: portrait Wonder cards laid neatly along the top table edge */}
      {hasWonders && (
        <WonderTabletopRow
          wonders={wonders}
          players={players}
          wonderBuildAnimations={wonderBuildAnimations}
          animationsEnabled={animationsEnabled}
        />
      )}
    </group>
  );
}
