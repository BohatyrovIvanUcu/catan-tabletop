import { useGLTF } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import React, { Suspense } from 'react';
import * as THREE from 'three';
import { BoardScene } from './BoardScene.tsx';
import { CameraRig } from './CameraRig.tsx';
import { DiceRoller } from './DiceRoller.tsx';
import { detectGraphicsProfile } from './graphicsProfile.ts';
import { InteractiveLayer } from './InteractiveLayer.tsx';

const ALL_MODEL_PATHS = [
  '/models/table_surface.glb',
  '/models/sea_frame.glb',
  '/models/sea_frame_5_6.glb',
  '/models/sea_frame_sf_35.glb',
  '/models/sea_frame_sf_42.glb',
  '/models/sea_frame_sf_49.glb',
  '/models/sea_frame_sf_56.glb',
  '/models/sea_frame_sf_63.glb',
  '/models/hex_forest.glb',
  '/models/hex_hills.glb',
  '/models/hex_pasture.glb',
  '/models/hex_fields.glb',
  '/models/hex_mountains.glb',
  '/models/hex_desert.glb',
  '/models/hex_gold.glb',
  '/models/hex_sea.glb',
  '/models/hex_fog.glb',
  '/models/coast_edge_a.glb',
  '/models/coast_edge_b.glb',
  '/models/coast_edge_rocky.glb',
  '/models/coast_edge_harbor.glb',
  '/models/coast_cape.glb',
  '/models/coast_bay.glb',
  '/models/coast_bay_rocky.glb',
  '/models/harbor_pier.glb',
  '/models/number_token.glb',
  '/models/settlement.glb',
  '/models/city.glb',
  '/models/road.glb',
  '/models/ship.glb',
  '/models/robber.glb',
  '/models/pirate.glb',
  '/models/catan_chit.glb',
  '/models/pirate_lair.glb',
  '/models/village_hut.glb',
  '/models/wonder_marker.glb',
  '/models/wonder_castle.glb',
  '/models/wonder_great_theater.glb',
  '/models/wonder_monument.glb',
  '/models/wonder_great_wall.glb',
  '/models/wonder_great_bridge.glb',
  '/models/wonder_lighthouse.glb',
  '/models/wonder_great_library.glb',
  '/models/wonder_wall_segment.glb',
  '/models/die.glb',
  '/models/player_tray.glb',
  '/models/player_tray_seafarers.glb',
  '/models/card_tray.glb',
  '/models/player_marker_1.glb',
  '/models/player_marker_2.glb',
  '/models/player_marker_sf_1.glb',
  '/models/player_marker_sf_2.glb',
  '/models/sheep.glb',
] as const;

for (const modelPath of ALL_MODEL_PATHS) {
  useGLTF.preload(modelPath);
}

const GRAPHICS = detectGraphicsProfile();

export function TabletopCanvas(): React.JSX.Element {
  return (
    <div
      className="relative h-full w-full select-none"
      data-testid="tabletop-canvas"
      onMouseDown={(e) => {
        if (e.button === 1) e.preventDefault();
      }}
    >
      <Canvas
        shadows={GRAPHICS.shadows ? 'soft' : false}
        dpr={GRAPHICS.dpr}
        camera={{
          position: [0.4, 8.7, 9.8],
          fov: 40,
          near: 0.2,
          far: 100,
        }}
        gl={{
          antialias: GRAPHICS.antialias,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
      >
        {/* Warm sunlit tabletop room ambience (never dark void) */}
        <color attach="background" args={['#E7D9C4']} />
        <fog attach="fog" args={['#E7D9C4', 42, 92]} />

        {/* Sky-to-warm-wood hemisphere fill */}
        <hemisphereLight args={['#D8EEFF', '#B68B61', 0.78]} />

        {/* Primary golden-hour afternoon sunlight */}
        <directionalLight
          position={[9.5, 13.5, 8.0]}
          intensity={1.85}
          color="#FFF4DE"
          castShadow={GRAPHICS.shadows}
          shadow-mapSize-width={GRAPHICS.shadowMapSize}
          shadow-mapSize-height={GRAPHICS.shadowMapSize}
          shadow-camera-near={2}
          shadow-camera-far={52}
          shadow-camera-left={-18.5}
          shadow-camera-right={18.5}
          shadow-camera-top={18.5}
          shadow-camera-bottom={-18.5}
          shadow-bias={-0.0004}
        />

        {/* Subtle cool rim accent to catch Sculta bevels */}
        <directionalLight position={[-9.0, 6.5, -8.5]} intensity={0.38} color="#CBE4FF" />

        <Suspense fallback={null}>
          <BoardScene />
          <InteractiveLayer />
          <DiceRoller />
        </Suspense>

        <CameraRig />
      </Canvas>
    </div>
  );
}
