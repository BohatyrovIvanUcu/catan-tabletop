import { Html, useGLTF } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { TILE_HEIGHT } from '../engine/geometry.ts';
import { getLegalActions } from '../engine/rules.ts';
import type { GameAction, PlayerColor, ResourceType } from '../engine/types.ts';
import { useGameStore } from '../store/gameStore.ts';
import { BUILDING_BASE_SCALE, ROAD_BASE_SCALE } from './BoardScene.tsx';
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
  const floatingGains = useGameStore((s) => s.floatingGains);
  const dispatchHumanAction = useGameStore((s) => s.dispatchHumanAction);

  const [hovered, setHovered] = useState<HoverTarget>(null);
  const pulseGroupRef = useRef<THREE.Group | null>(null);

  const { scene: settlementScene } = useGLTF('/models/settlement.glb');
  const { scene: cityScene } = useGLTF('/models/city.glb');
  const { scene: roadScene } = useGLTF('/models/road.glb');
  const { scene: robberScene } = useGLTF('/models/robber.glb');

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
  const ghostRobber = useMemo(() => {
    const ghostMat = getGhostMaterial(humanColor);
    return cloneModelWithMaterials(robberScene, {
      castShadow: false,
      receiveShadow: false,
      mapMaterial: () => ghostMat,
    });
  }, [robberScene, humanColor]);

  const legalTargets = useMemo(() => {
    const vertexActions = new Map<number, GameAction>();
    const edgeActions = new Map<number, GameAction>();
    const hexActions = new Map<number, GameAction>();

    if (!isHumanTurn || !gameState || interactionMode === 'idle') {
      return { vertexActions, edgeActions, hexActions };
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
      } else if (
        (interactionMode === 'build_road' || interactionMode === 'road_building') &&
        (action.type === 'PLACE_SETUP_ROAD' || action.type === 'BUILD_ROAD')
      ) {
        edgeActions.set(action.edgeId, action);
      } else if (interactionMode === 'move_robber' && action.type === 'MOVE_ROBBER') {
        hexActions.set(action.hexId, action);
      }
    }

    return { vertexActions, edgeActions, hexActions };
  }, [isHumanTurn, gameState, interactionMode]);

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

          return (
            <group key={`v-spot-${vertexId}`} position={[vertex.x, TILE_HEIGHT, vertex.z]}>
              {/* Invisible comfortable hit volume */}
              <mesh
                position={[0, 0.08, 0]}
                onPointerOver={(e) => {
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
                <cylinderGeometry args={[0.21, 0.21, 0.18, 16]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>

              {/* Subtle dark outer contrast ring so golden spot pops on pale sand/wheat */}
              <mesh
                position={[0, 0.01, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <ringGeometry args={[0.19, 0.23, 28]} />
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
                position={[0, 0.014, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <ringGeometry args={[0.13, 0.195, 28]} />
                <meshStandardMaterial
                  color={isHovered ? '#FFFDF0' : '#FFE680'}
                  emissive={isHovered ? '#FFE694' : '#F5AE28'}
                  emissiveIntensity={isHovered ? 1.3 : 0.88}
                  transparent
                  opacity={isHovered ? 0.98 : 0.88}
                  roughness={0.28}
                  depthWrite={false}
                />
              </mesh>

              {/* Translucent 3D ghost preview */}
              {isHovered && (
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
                position={[0, 0.07, 0]}
                onPointerOver={(e) => {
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
                <boxGeometry args={[0.70, 0.20, 0.30]} />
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
