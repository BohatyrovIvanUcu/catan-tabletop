import { Html, useGLTF } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { Anchor } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { TILE_HEIGHT } from '../engine/geometry.ts';
import { getLegalActions } from '../engine/rules.ts';
import type { GameAction, PlayerColor, ResourceType } from '../engine/types.ts';
import { useGameStore } from '../store/gameStore.ts';
import { ResourceBadgeIcon } from '../ui/ResourceCardArt.tsx';
import { useViewportProfile } from '../ui/useMobileLandscape.ts';
import { BUILDING_BASE_SCALE, ROAD_BASE_SCALE, SHIP_BASE_SCALE } from './BoardScene.tsx';
import {
  PLAYER_COLOR_HEX,
  RESOURCE_COLOR_HEX,
  cloneModelWithMaterials,
  clonePlayerPiece,
  getGhostMaterial,
} from './materials.ts';

type HoverTarget =
  | { kind: 'vertex'; id: number }
  | { kind: 'edge'; id: number }
  | { kind: 'hex'; id: number }
  | null;

const RESOURCE_SHORT_BADGE: Record<ResourceType, string> = {
  lumber: '🌲',
  brick: '🧱',
  wool: '🐑',
  grain: '🌾',
  ore: '⛰️',
};

function FloatingGainBadge({
  resource,
  playerColor,
  amount,
}: {
  resource: ResourceType;
  playerColor: PlayerColor;
  amount: number;
}): React.JSX.Element {
  const [risen, setRisen] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setRisen(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div
      className="flex items-center gap-1.5 rounded-full border border-white/60 px-2.5 py-0.5 text-xs font-extrabold text-white shadow-lg transition-all duration-1000 ease-out"
      style={{
        backgroundColor: RESOURCE_COLOR_HEX[resource],
        transform: risen ? 'translateY(-26px) scale(1)' : 'translateY(6px) scale(0.85)',
        opacity: risen ? 0.95 : 0,
      }}
    >
      <span
        className="inline-block h-2.5 w-2.5 rounded-full border border-white/80"
        style={{ backgroundColor: PLAYER_COLOR_HEX[playerColor] }}
      />
      <span>{RESOURCE_SHORT_BADGE[resource]}</span>
      <span>+{amount}</span>
    </div>
  );
}

export function InteractiveLayer(): React.JSX.Element | null {
  const screen = useGameStore((s) => s.screen);
  const gameState = useGameStore((s) => s.gameState);
  const localPlayerId = useGameStore((s) => s.localPlayerId);
  const interactionMode = useGameStore((s) => s.interactionMode);
  const selectedMoveShipEdgeId = useGameStore((s) => s.selectedMoveShipEdgeId);
  const selectMoveShipSource = useGameStore((s) => s.selectMoveShipSource);
  const setupEdgeChoice = useGameStore((s) => s.setupEdgeChoice);
  const floatingGains = useGameStore((s) => s.floatingGains);
  const dispatchHumanAction = useGameStore((s) => s.dispatchHumanAction);

  const [hovered, setHovered] = useState<HoverTarget>(null);
  const pulseGroupRef = useRef<THREE.Group | null>(null);
  const { isCoarsePointer } = useViewportProfile();

  const { scene: settlementScene } = useGLTF('/models/settlement.glb');
  const { scene: cityScene } = useGLTF('/models/city.glb');
  const { scene: roadScene } = useGLTF('/models/road.glb');
  const { scene: shipScene } = useGLTF('/models/ship.glb');
  const { scene: robberScene } = useGLTF('/models/robber.glb');
  const { scene: pirateScene } = useGLTF('/models/pirate.glb');

  const activePlayer = gameState?.players[gameState.currentPlayerIndex] ?? null;
  const isHumanTurn =
    screen === 'playing' &&
    Boolean(gameState) &&
    gameState?.phase !== 'GAME_OVER' &&
    activePlayer?.id === localPlayerId;

  const humanColor: PlayerColor = activePlayer?.color ?? 'red';

  const ghostSettlement = useMemo(
    () => clonePlayerPiece(settlementScene, humanColor, { ghost: true }),
    [settlementScene, humanColor],
  );
  const ghostCity = useMemo(
    () => clonePlayerPiece(cityScene, humanColor, { ghost: true }),
    [cityScene, humanColor],
  );
  const ghostRoad = useMemo(
    () => clonePlayerPiece(roadScene, humanColor, { ghost: true }),
    [roadScene, humanColor],
  );
  const ghostShip = useMemo(
    () => clonePlayerPiece(shipScene, humanColor, { ghost: true }),
    [shipScene, humanColor],
  );
  const ghostRobber = useMemo(() => {
    const ghostMat = getGhostMaterial(humanColor);
    return cloneModelWithMaterials(robberScene, {
      castShadow: false,
      receiveShadow: false,
      mapMaterial: () => ghostMat,
    });
  }, [robberScene, humanColor]);
  const ghostPirate = useMemo(() => {
    const ghostMat = getGhostMaterial(humanColor);
    return cloneModelWithMaterials(pirateScene, {
      castShadow: false,
      receiveShadow: false,
      mapMaterial: () => ghostMat,
    });
  }, [pirateScene, humanColor]);

  const legalTargets = useMemo(() => {
    const vertexActions = new Map<number, GameAction>();
    const edgeActions = new Map<number, GameAction>();
    const shipEdgeActions = new Map<number, GameAction>();
    const moveSourceEdgeIds = new Set<number>();
    const hexActions = new Map<number, GameAction>();
    const pirateHexActions = new Map<number, GameAction>();
    let pirateFrameAction: GameAction | null = null;

    if (!isHumanTurn || !gameState || interactionMode === 'idle') {
      return {
        vertexActions,
        edgeActions,
        shipEdgeActions,
        moveSourceEdgeIds,
        hexActions,
        pirateHexActions,
        pirateFrameAction,
      };
    }

    const actions = getLegalActions(gameState);
    for (const action of actions) {
      if (
        interactionMode === 'build_settlement' &&
        (action.type === 'PLACE_SETUP_SETTLEMENT' || action.type === 'BUILD_SETTLEMENT')
      ) {
        vertexActions.set(action.vertexId, action);
      } else if (interactionMode === 'build_city' && action.type === 'BUILD_CITY') {
        vertexActions.set(action.vertexId, action);
      } else if (interactionMode === 'build_road' || interactionMode === 'road_building') {
        const isSetupOrRb = gameState.phase === 'SETUP_ROAD' || gameState.phase === 'ROAD_BUILDING';
        if (
          (action.type === 'PLACE_SETUP_ROAD' || action.type === 'BUILD_ROAD') &&
          (!isSetupOrRb || setupEdgeChoice !== 'ship')
        ) {
          edgeActions.set(action.edgeId, action);
        } else if (
          isSetupOrRb &&
          setupEdgeChoice === 'ship' &&
          (action.type === 'PLACE_SETUP_SHIP' || action.type === 'BUILD_SHIP')
        ) {
          shipEdgeActions.set(action.edgeId, action);
        }
      } else if (
        interactionMode === 'build_ship' &&
        (action.type === 'PLACE_SETUP_SHIP' || action.type === 'BUILD_SHIP')
      ) {
        shipEdgeActions.set(action.edgeId, action);
      } else if (interactionMode === 'move_ship_select' && action.type === 'MOVE_SHIP') {
        moveSourceEdgeIds.add(action.fromEdgeId);
      } else if (
        interactionMode === 'move_ship_target' &&
        action.type === 'MOVE_SHIP' &&
        action.fromEdgeId === selectedMoveShipEdgeId
      ) {
        shipEdgeActions.set(action.toEdgeId, action);
      } else if (interactionMode === 'place_tribe_harbor' && action.type === 'PLACE_TRIBE_HARBOR') {
        if (!vertexActions.has(action.vertexId)) {
          vertexActions.set(action.vertexId, action);
        }
      } else if (interactionMode === 'move_robber') {
        if (action.type === 'MOVE_ROBBER') {
          hexActions.set(action.hexId, action);
        } else if (action.type === 'MOVE_PIRATE') {
          if (action.hexId === null) {
            pirateFrameAction = action;
          } else {
            pirateHexActions.set(action.hexId, action);
          }
        }
      }
    }

    // Auto-fallback during setup/road building if chosen edge kind has 0 legal targets
    if (
      (interactionMode === 'build_road' || interactionMode === 'road_building') &&
      edgeActions.size === 0 &&
      shipEdgeActions.size === 0
    ) {
      for (const action of actions) {
        if (action.type === 'PLACE_SETUP_ROAD' || action.type === 'BUILD_ROAD') {
          edgeActions.set(action.edgeId, action);
        } else if (action.type === 'PLACE_SETUP_SHIP' || action.type === 'BUILD_SHIP') {
          shipEdgeActions.set(action.edgeId, action);
        }
      }
    }

    return {
      vertexActions,
      edgeActions,
      shipEdgeActions,
      moveSourceEdgeIds,
      hexActions,
      pirateHexActions,
      pirateFrameAction,
    };
  }, [isHumanTurn, gameState, interactionMode, selectedMoveShipEdgeId, setupEdgeChoice]);

  useEffect(() => {
    setHovered(null);
  }, [interactionMode, gameState?.phase, gameState?.currentPlayerIndex]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.body.style.cursor = hovered ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  useFrame(({ clock }) => {
    const grp = pulseGroupRef.current;
    if (!grp) return;
    const t = clock.getElapsedTime();
    const pulse = 0.94 + Math.sin(t * 4.2) * 0.08;
    const roadPadPulseX = 0.98 + Math.sin(t * 5.0) * 0.05;
    const roadPadPulseZ = 0.94 + Math.sin(t * 5.0) * 0.14;
    const roadBobY = 0.068 + Math.sin(t * 5.2) * 0.024;

    for (const child of grp.children) {
      const marker = child.getObjectByName('spot-marker');
      if (marker) {
        marker.scale.set(pulse, pulse, 1);
      }
      const roadPad = child.getObjectByName('spot-road-pad');
      if (roadPad) {
        roadPad.scale.set(roadPadPulseX, 1, roadPadPulseZ);
      }
      const roadBob = child.getObjectByName('spot-road-bob');
      if (roadBob) {
        roadBob.position.y = roadBobY;
      }
    }
  });

  if (screen !== 'playing' || !gameState) {
    return null;
  }

  const board = gameState.board;

  const handleSelect = (e: ThreeEvent<MouseEvent>, action: GameAction) => {
    e.stopPropagation();
    if (e.delta > 8) return;
    setHovered(null);
    dispatchHumanAction(action);
  };

  // Group floating gains per hex so simultaneous distributions stagger neatly
  const gainsPerHexCount = new Map<number, number>();

  return (
    <group name="interactive-layer">
      <group ref={pulseGroupRef}>
        {/* Legal settlement / city vertices */}
        {Array.from(legalTargets.vertexActions.entries()).map(([vertexId, action]) => {
          const vertex = board.vertices[vertexId];
          if (!vertex) return null;
          const isHovered = hovered?.kind === 'vertex' && hovered.id === vertexId;
          const facingY = Math.atan2(vertex.x, vertex.z);
          const ghostObj = interactionMode === 'build_city' ? ghostCity : ghostSettlement;

          const isHarborSpot =
            interactionMode === 'place_tribe_harbor' && action.type === 'PLACE_TRIBE_HARBOR';

          return (
            <group key={`v-spot-${vertexId}`} position={[vertex.x, TILE_HEIGHT, vertex.z]}>
              {/* Invisible comfortable hit volume */}
              <mesh
                position={[0, isHarborSpot ? 0.20 : isCoarsePointer ? 0.14 : 0.08, 0]}
                onPointerOver={(e) => {
                  if (e.pointerType === 'touch') return;
                  e.stopPropagation();
                  setHovered({ kind: 'vertex', id: vertexId });
                }}
                onPointerOut={(e) => {
                  e.stopPropagation();
                  setHovered((curr) =>
                    curr?.kind === 'vertex' && curr.id === vertexId ? null : curr,
                  );
                }}
                onClick={(e) => handleSelect(e, action)}
              >
                <cylinderGeometry
                  args={
                    isHarborSpot
                      ? [0.30, 0.30, 0.42, 16]
                      : isCoarsePointer
                        ? [0.30, 0.30, 0.28, 16]
                        : [0.21, 0.21, 0.18, 16]
                  }
                />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>

              {/* Subtle dark outer contrast ring so golden spot pops on pale sand/wheat */}
              <mesh
                position={[0, isHarborSpot ? 0.02 : 0.01, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <ringGeometry args={isHarborSpot ? [0.32, 0.38, 32] : [0.19, 0.23, 28]} />
                <meshBasicMaterial
                  color="#1E1510"
                  transparent
                  opacity={isHovered ? 0.85 : 0.62}
                  depthWrite={false}
                />
              </mesh>

              {/* Glowing placement ring */}
              <mesh
                name="spot-marker"
                position={[0, isHarborSpot ? 0.025 : 0.014, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <ringGeometry args={isHarborSpot ? [0.24, 0.34, 32] : [0.13, 0.195, 28]} />
                <meshStandardMaterial
                  color={isHarborSpot ? (isHovered ? '#FFE680' : '#67D8FF') : isHovered ? '#FFFDF0' : '#FFE680'}
                  emissive={isHarborSpot ? (isHovered ? '#F5AE28' : '#2BA6D6') : isHovered ? '#FFE694' : '#F5AE28'}
                  emissiveIntensity={isHovered ? 1.3 : 0.92}
                  transparent
                  opacity={isHovered ? 0.98 : 0.9}
                  roughness={0.28}
                  depthWrite={false}
                />
              </mesh>

              {/* Floating upright harbor placement badge above eligible coastal settlement */}
              {isHarborSpot && (
                <Html position={[0, 0.54, 0]} center zIndexRange={[15, 0]}>
                  <button
                    type="button"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      setHovered(null);
                      dispatchHumanAction(action);
                    }}
                    className={`pointer-events-auto flex cursor-pointer items-center gap-1 rounded-sm border-2 px-1.5 py-0.5 font-mono text-[0.62rem] font-bold shadow-md transition-transform hover:scale-110 ${
                      isHovered
                        ? 'border-gold-bright bg-forest text-gold-bright'
                        : 'border-gold bg-vellum text-ink'
                    }`}
                  >
                    {action.harborType === 'generic' ? (
                      <>
                        <Anchor className="h-3 w-3 shrink-0 text-player-blue" />
                        <span>3:1</span>
                      </>
                    ) : (
                      <>
                        <ResourceBadgeIcon
                          resource={action.harborType}
                          className="h-3.5 w-3.5 rounded-[2px]"
                        />
                        <span>2:1</span>
                      </>
                    )}
                  </button>
                </Html>
              )}

              {/* Translucent 3D ghost preview */}
              {isHovered && !isHarborSpot && (
                <group rotation={[0, facingY, 0]} scale={BUILDING_BASE_SCALE}>
                  <primitive object={ghostObj} />
                </group>
              )}
            </group>
          );
        })}

        {/* Legal road edges */}
        {Array.from(legalTargets.edgeActions.entries()).map(([edgeId, action]) => {
          const edge = board.edges[edgeId];
          if (!edge) return null;
          const isHovered = hovered?.kind === 'edge' && hovered.id === edgeId;

          return (
            <group
              key={`e-spot-${edgeId}`}
              position={[edge.x, TILE_HEIGHT, edge.z]}
              rotation={[0, -edge.angleRad, 0]}
            >
              {/* Invisible comfortable hit box */}
              <mesh
                position={[0, isCoarsePointer ? 0.11 : 0.07, 0]}
                onPointerOver={(e) => {
                  if (e.pointerType === 'touch') return;
                  e.stopPropagation();
                  setHovered({ kind: 'edge', id: edgeId });
                }}
                onPointerOut={(e) => {
                  e.stopPropagation();
                  setHovered((curr) =>
                    curr?.kind === 'edge' && curr.id === edgeId ? null : curr,
                  );
                }}
                onClick={(e) => handleSelect(e, action)}
              >
                <boxGeometry
                  args={isCoarsePointer ? [0.76, 0.26, 0.42] : [0.70, 0.20, 0.30]}
                />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>

              {/* High-contrast dark rim base so road slot never blends into sandy tile seams */}
              <mesh position={[0, 0.012, 0]}>
                <boxGeometry args={[0.66, 0.014, 0.21]} />
                <meshBasicMaterial
                  color="#1E1510"
                  transparent
                  opacity={isHovered ? 0.92 : 0.80}
                  depthWrite={false}
                />
              </mesh>

              {/* Vivid pulsing luminous golden-amber runway pad */}
              <mesh name="spot-road-pad" position={[0, 0.024, 0]}>
                <boxGeometry args={[0.58, 0.022, 0.14]} />
                <meshStandardMaterial
                  color={isHovered ? '#FFFFFF' : '#FFF199'}
                  emissive={isHovered ? '#FFE47A' : '#FFA800'}
                  emissiveIntensity={isHovered ? 1.85 : 1.35}
                  roughness={0.22}
                  metalness={0.05}
                />
              </mesh>

              {/* Always-visible bobbing 3D road silhouette beacon (snaps to ghostRoad on hover) */}
              {!isHovered && (
                <group name="spot-road-bob" position={[0, 0.068, 0]}>
                  <mesh>
                    <boxGeometry args={[0.50, 0.058, 0.095]} />
                    <meshStandardMaterial
                      color={PLAYER_COLOR_HEX[humanColor]}
                      emissive={PLAYER_COLOR_HEX[humanColor]}
                      emissiveIntensity={0.62}
                      roughness={0.32}
                      transparent
                      opacity={0.86}
                    />
                  </mesh>
                  <mesh position={[0, 0.032, 0]}>
                    <boxGeometry args={[0.45, 0.012, 0.042]} />
                    <meshStandardMaterial
                      color="#FFFBE0"
                      emissive="#FFD65A"
                      emissiveIntensity={1.1}
                      roughness={0.2}
                    />
                  </mesh>
                </group>
              )}

              {/* Translucent 3D ghost road seated cleanly on hover */}
              {isHovered && (
                <group scale={ROAD_BASE_SCALE}>
                  <primitive object={ghostRoad} />
                </group>
              )}
            </group>
          );
        })}

        {/* Legal Seafarers ship build / move target edges */}
        {Array.from(legalTargets.shipEdgeActions.entries()).map(([edgeId, action]) => {
          const edge = board.edges[edgeId];
          if (!edge) return null;
          const isHovered = hovered?.kind === 'edge' && hovered.id === edgeId;

          return (
            <group
              key={`sh-spot-${edgeId}`}
              position={[edge.x, 0.086, edge.z]}
              rotation={[0, -edge.angleRad, 0]}
            >
              <mesh
                position={[0, isCoarsePointer ? 0.13 : 0.1, 0]}
                onPointerOver={(e) => {
                  if (e.pointerType === 'touch') return;
                  e.stopPropagation();
                  setHovered({ kind: 'edge', id: edgeId });
                }}
                onPointerOut={(e) => {
                  e.stopPropagation();
                  setHovered((curr) =>
                    curr?.kind === 'edge' && curr.id === edgeId ? null : curr,
                  );
                }}
                onClick={(e) => handleSelect(e, action)}
              >
                <boxGeometry
                  args={isCoarsePointer ? [0.78, 0.30, 0.46] : [0.72, 0.24, 0.34]}
                />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>
              <mesh name="spot-road-pad" position={[0, 0.022, 0]}>
                <boxGeometry args={[0.62, 0.022, 0.18]} />
                <meshStandardMaterial
                  color={isHovered ? '#FAF1DE' : '#6FE3E0'}
                  emissive={isHovered ? '#E8BE6B' : '#1E96A8'}
                  emissiveIntensity={isHovered ? 1.7 : 1.15}
                  roughness={0.22}
                />
              </mesh>
              {isHovered && (
                <group scale={SHIP_BASE_SCALE}>
                  <primitive object={ghostShip} />
                </group>
              )}
            </group>
          );
        })}

        {/* Legal Seafarers ship move SOURCE edges */}
        {Array.from(legalTargets.moveSourceEdgeIds.values()).map((edgeId) => {
          const edge = board.edges[edgeId];
          if (!edge) return null;
          const isHovered = hovered?.kind === 'edge' && hovered.id === edgeId;

          return (
            <group
              key={`sh-src-${edgeId}`}
              position={[edge.x, 0.086, edge.z]}
              rotation={[0, -edge.angleRad, 0]}
            >
              <mesh
                position={[0, isCoarsePointer ? 0.18 : 0.16, 0]}
                onPointerOver={(e) => {
                  if (e.pointerType === 'touch') return;
                  e.stopPropagation();
                  setHovered({ kind: 'edge', id: edgeId });
                }}
                onPointerOut={(e) => {
                  e.stopPropagation();
                  setHovered((curr) =>
                    curr?.kind === 'edge' && curr.id === edgeId ? null : curr,
                  );
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (e.delta > 8) return;
                  setHovered(null);
                  selectMoveShipSource(edgeId);
                }}
              >
                <boxGeometry
                  args={isCoarsePointer ? [0.80, 0.38, 0.48] : [0.74, 0.34, 0.36]}
                />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>
              <mesh name="spot-marker" position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.28, 0.36, 24]} />
                <meshStandardMaterial
                  color={isHovered ? '#FAF1DE' : '#FFE680'}
                  emissive={isHovered ? '#E8BE6B' : '#32B3C4'}
                  emissiveIntensity={isHovered ? 1.5 : 1.0}
                  transparent
                  opacity={0.9}
                  depthWrite={false}
                />
              </mesh>
            </group>
          );
        })}

        {/* Legal robber hex targets */}
        {Array.from(legalTargets.hexActions.entries()).map(([hexId, action]) => {
          const hex = board.hexes[hexId];
          if (!hex) return null;
          const isHovered = hovered?.kind === 'hex' && hovered.id === hexId;
          const robberY = hex.number !== null ? TILE_HEIGHT + 0.045 : TILE_HEIGHT;

          return (
            <group key={`h-spot-${hexId}`} position={[hex.x, 0, hex.z]}>
              {/* Invisible hex hit disc */}
              <mesh
                position={[0, TILE_HEIGHT + 0.09, 0]}
                onPointerOver={(e) => {
                  if (e.pointerType === 'touch') return;
                  e.stopPropagation();
                  setHovered({ kind: 'hex', id: hexId });
                }}
                onPointerOut={(e) => {
                  e.stopPropagation();
                  setHovered((curr) =>
                    curr?.kind === 'hex' && curr.id === hexId ? null : curr,
                  );
                }}
                onClick={(e) => handleSelect(e, action)}
              >
                <cylinderGeometry args={[0.74, 0.74, 0.18, 6]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>

              {/* Glowing target ring around center/token */}
              <mesh
                name="spot-marker"
                position={[0, TILE_HEIGHT + 0.052, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <ringGeometry args={[0.28, 0.36, 32]} />
                <meshStandardMaterial
                  color={isHovered ? '#FFD4CE' : '#F38B7E'}
                  emissive={isHovered ? '#E65347' : '#C8433A'}
                  emissiveIntensity={isHovered ? 1.15 : 0.72}
                  transparent
                  opacity={isHovered ? 0.94 : 0.75}
                  roughness={0.35}
                  depthWrite={false}
                />
              </mesh>

              {/* Translucent 3D ghost robber */}
              {isHovered && (
                <group position={[0, robberY, 0]}>
                  <primitive object={ghostRobber} />
                </group>
              )}
            </group>
          );
        })}

        {/* Legal Seafarers pirate sea-hex targets */}
        {Array.from(legalTargets.pirateHexActions.entries()).map(([hexId, action]) => {
          const hex = board.hexes[hexId];
          if (!hex) return null;
          const isHovered = hovered?.kind === 'hex' && hovered.id === hexId;

          return (
            <group key={`ph-spot-${hexId}`} position={[hex.x, 0.086, hex.z]}>
              <mesh
                position={[0, 0.08, 0]}
                onPointerOver={(e) => {
                  if (e.pointerType === 'touch') return;
                  e.stopPropagation();
                  setHovered({ kind: 'hex', id: hexId });
                }}
                onPointerOut={(e) => {
                  e.stopPropagation();
                  setHovered((curr) =>
                    curr?.kind === 'hex' && curr.id === hexId ? null : curr,
                  );
                }}
                onClick={(e) => handleSelect(e, action)}
              >
                <cylinderGeometry args={[0.74, 0.74, 0.18, 6]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>

              <mesh
                name="spot-marker"
                position={[0, 0.024, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <ringGeometry args={[0.30, 0.39, 32]} />
                <meshStandardMaterial
                  color={isHovered ? '#FAF1DE' : '#6EDCE0'}
                  emissive={isHovered ? '#1FA2B5' : '#146A7D'}
                  emissiveIntensity={isHovered ? 1.25 : 0.78}
                  transparent
                  opacity={isHovered ? 0.94 : 0.76}
                  roughness={0.35}
                  depthWrite={false}
                />
              </mesh>

              {isHovered && (
                <group scale={1.15}>
                  <primitive object={ghostPirate} />
                </group>
              )}
            </group>
          );
        })}

        {/* Legal Seafarers outer sea-frame anchor for parking Pirate (hexId: null) */}
        {legalTargets.pirateFrameAction && (() => {
          const anchor = board.pirateFrameAnchor ?? [-(board.hexes.length >= 49 ? 8.58 : board.hexes.length >= 42 ? 7.71 : 6.84), -4.8];
          const isHovered = hovered?.kind === 'hex' && hovered.id === -1;
          return (
            <group position={[anchor[0], 0.086, anchor[1]]}>
              <mesh
                position={[0, 0.08, 0]}
                onPointerOver={(e) => {
                  if (e.pointerType === 'touch') return;
                  e.stopPropagation();
                  setHovered({ kind: 'hex', id: -1 });
                }}
                onPointerOut={(e) => {
                  e.stopPropagation();
                  setHovered((curr) =>
                    curr?.kind === 'hex' && curr.id === -1 ? null : curr,
                  );
                }}
                onClick={(e) => handleSelect(e, legalTargets.pirateFrameAction!)}
              >
                <cylinderGeometry args={[0.56, 0.56, 0.18, 24]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>
              <mesh name="spot-marker" position={[0, 0.028, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.26, 0.36, 28]} />
                <meshStandardMaterial
                  color={isHovered ? '#FAF1DE' : '#6EDCE0'}
                  emissive={isHovered ? '#1FA2B5' : '#146A7D'}
                  emissiveIntensity={isHovered ? 1.25 : 0.85}
                  transparent
                  opacity={0.86}
                  depthWrite={false}
                />
              </mesh>
              {isHovered && (
                <group scale={1.15}>
                  <primitive object={ghostPirate} />
                </group>
              )}
            </group>
          );
        })()}
      </group>

      {/* Floating +1 / +2 resource gain badges over rolled hexes */}
      {floatingGains.map((gain) => {
        const hex = board.hexes[gain.hexId];
        const player = gameState.players[gain.playerId];
        if (!hex || !player) return null;

        const idxInHex = gainsPerHexCount.get(gain.hexId) ?? 0;
        gainsPerHexCount.set(gain.hexId, idxInHex + 1);

        const spreadAngle = idxInHex * 1.15;
        const spreadRadius = idxInHex === 0 ? 0 : 0.34;
        const offsetX = Math.cos(spreadAngle) * spreadRadius;
        const offsetZ = Math.sin(spreadAngle) * spreadRadius;
        const offsetY = 0.68 + idxInHex * 0.18;

        return (
          <Html
            key={`gain-${gain.id}`}
            position={[hex.x + offsetX, offsetY, hex.z + offsetZ]}
            center
            distanceFactor={10}
            zIndexRange={[5, 1]}
            style={{ pointerEvents: 'none', userSelect: 'none' }}
          >
            <FloatingGainBadge
              resource={gain.resource}
              playerColor={player.color}
              amount={gain.amount}
            />
          </Html>
        );
      })}
    </group>
  );
}
