import * as THREE from 'three';
import type { PlayerColor, ResourceType } from '../engine/types.ts';

export const PLAYER_COLOR_HEX: Record<PlayerColor, string> = {
  red: '#E62429',
  blue: '#1668EB',
  orange: '#FF7A00',
  white: '#FFFFFF',
  green: '#1D8A4E',
  purple: '#8E35C9',
};

const PLAYER_EMISSIVE_INTENSITY: Record<PlayerColor, number> = {
  red: 0.16,
  blue: 0.16,
  orange: 0.15,
  white: 0.12,
  green: 0.15,
  purple: 0.16,
};

export const RESOURCE_COLOR_HEX: Record<ResourceType, string> = {
  lumber: '#2F6343',
  brick: '#B95F3C',
  wool: '#87B956',
  grain: '#DFB448',
  ore: '#6C7682',
};

const playerPrimaryCache = new Map<PlayerColor, THREE.MeshStandardMaterial>();
const playerTrimCache = new Map<PlayerColor, THREE.MeshStandardMaterial>();
const playerSurfaceCache = new Map<PlayerColor, THREE.MeshStandardMaterial>();
const ghostMaterialCache = new Map<PlayerColor, THREE.MeshStandardMaterial>();
const dieBodyCache = new Map<'red' | 'yellow', THREE.MeshStandardMaterial>();
const diePipsCache = new Map<'red' | 'yellow', THREE.MeshStandardMaterial>();

export function getPlayerPrimaryMaterial(color: PlayerColor): THREE.MeshStandardMaterial {
  const existing = playerPrimaryCache.get(color);
  if (existing) {
    return existing;
  }
  const baseColor = new THREE.Color(PLAYER_COLOR_HEX[color]);
  const mat = new THREE.MeshStandardMaterial({
    name: `player_primary_${color}`,
    color: baseColor,
    emissive: baseColor,
    emissiveIntensity: PLAYER_EMISSIVE_INTENSITY[color],
    roughness: 0.36,
    metalness: 0.04,
  });
  playerPrimaryCache.set(color, mat);
  return mat;
}

export function getPlayerTrimMaterial(color: PlayerColor): THREE.MeshStandardMaterial {
  const existing = playerTrimCache.get(color);
  if (existing) {
    return existing;
  }
  // White pieces get a bold dark charcoal-espresso trim so doors, roofs & plinths pop against sand/snow;
  // colored pieces get crisp warm porcelain trim for high contrast against vivid walls & roofs.
  const hex = color === 'white' ? '#36302B' : '#FFF7E8';
  const mat = new THREE.MeshStandardMaterial({
    name: `player_trim_${color}`,
    color: new THREE.Color(hex),
    roughness: 0.52,
    metalness: 0.02,
  });
  playerTrimCache.set(color, mat);
  return mat;
}

export function getPlayerSurfaceMaterial(color: PlayerColor): THREE.MeshStandardMaterial {
  const existing = playerSurfaceCache.get(color);
  if (existing) {
    return existing;
  }
  const mat =
    color === 'white'
      ? new THREE.MeshStandardMaterial({
          name: `player_surface_${color}`,
          color: new THREE.Color('#F3F0E8'),
          emissive: new THREE.Color('#F3F0E8'),
          emissiveIntensity: 0.08,
          roughness: 0.48,
          metalness: 0.02,
        })
      : new THREE.MeshStandardMaterial({
          name: `player_surface_${color}`,
          color: new THREE.Color('#FFF7E8'),
          roughness: 0.52,
          metalness: 0.02,
        });
  playerSurfaceCache.set(color, mat);
  return mat;
}

export function getGhostMaterial(color: PlayerColor): THREE.MeshStandardMaterial {
  const existing = ghostMaterialCache.get(color);
  if (existing) {
    return existing;
  }
  const hex = PLAYER_COLOR_HEX[color];
  const mat = new THREE.MeshStandardMaterial({
    name: `ghost_${color}`,
    color: new THREE.Color(hex),
    emissive: new THREE.Color(hex),
    emissiveIntensity: 0.42,
    roughness: 0.45,
    metalness: 0.0,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  ghostMaterialCache.set(color, mat);
  return mat;
}

export function getDieBodyMaterial(variant: 'red' | 'yellow'): THREE.MeshStandardMaterial {
  const existing = dieBodyCache.get(variant);
  if (existing) {
    return existing;
  }
  const mat = new THREE.MeshStandardMaterial({
    name: `die_body_${variant}`,
    color: new THREE.Color(variant === 'red' ? '#C81E1E' : '#F5CF1B'),
    roughness: 0.22,
    metalness: 0.04,
  });
  dieBodyCache.set(variant, mat);
  return mat;
}

export function getDiePipsMaterial(variant: 'red' | 'yellow'): THREE.MeshStandardMaterial {
  const existing = diePipsCache.get(variant);
  if (existing) {
    return existing;
  }
  const mat = new THREE.MeshStandardMaterial({
    name: `die_pips_${variant}`,
    color: new THREE.Color(variant === 'red' ? '#F5D01A' : '#C81E1E'),
    roughness: 0.30,
    metalness: 0.02,
  });
  diePipsCache.set(variant, mat);
  return mat;
}

function replaceMeshMaterial(
  mat: THREE.Material,
  mapper: (materialName: string, original: THREE.Material) => THREE.Material,
): THREE.Material {
  return mapper(mat.name, mat);
}

/**
 * Clones a GLTF scene graph, enables cast/receive shadows, and maps named materials.
 */
export function cloneModelWithMaterials(
  source: THREE.Object3D,
  options: {
    castShadow?: boolean;
    receiveShadow?: boolean;
    mapMaterial?: (materialName: string, original: THREE.Material) => THREE.Material;
  } = {},
): THREE.Group {
  const clone = source.clone(true) as THREE.Group;
  const { castShadow = true, receiveShadow = true, mapMaterial } = options;

  clone.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.castShadow = castShadow;
    node.receiveShadow = receiveShadow;
    if (!mapMaterial) return;

    if (Array.isArray(node.material)) {
      node.material = node.material.map((m) => replaceMeshMaterial(m, mapMaterial));
    } else if (node.material) {
      node.material = replaceMeshMaterial(node.material, mapMaterial);
    }
  });

  return clone;
}

export function clonePlayerPiece(
  source: THREE.Object3D,
  color: PlayerColor,
  options: { ghost?: boolean; castShadow?: boolean } = {},
): THREE.Group {
  const { ghost = false, castShadow = !ghost } = options;
  if (ghost) {
    const ghostMat = getGhostMaterial(color);
    return cloneModelWithMaterials(source, {
      castShadow: false,
      receiveShadow: false,
      mapMaterial: () => ghostMat,
    });
  }

  const primary = getPlayerPrimaryMaterial(color);
  const trim = getPlayerTrimMaterial(color);
  const surface = getPlayerSurfaceMaterial(color);
  return cloneModelWithMaterials(source, {
    castShadow,
    receiveShadow: true,
    mapMaterial: (name, original) => {
      if (name === 'player_primary') return primary;
      if (name === 'player_trim') return trim;
      if (name === 'player_surface') return surface;
      return original;
    },
  });
}

export function cloneDieModel(
  source: THREE.Object3D,
  variant: 'red' | 'yellow',
): THREE.Group {
  const body = getDieBodyMaterial(variant);
  const pips = getDiePipsMaterial(variant);
  return cloneModelWithMaterials(source, {
    castShadow: true,
    receiveShadow: true,
    mapMaterial: (name, original) => {
      if (name === 'die_body') return body;
      if (name === 'die_pips') return pips;
      return original;
    },
  });
}
