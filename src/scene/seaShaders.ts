import * as THREE from 'three';

export interface SeaTimeUniform {
  value: number;
}

export function createSeaTimeUniform(): SeaTimeUniform {
  return { value: 0 };
}

type SeaMaterialRole = 'deep' | 'shallow' | 'foam';

function resolveSeaRole(meshName: string, materialName: string): SeaMaterialRole | null {
  const key = `${meshName} ${materialName}`.toLowerCase();
  if (key.includes('sea_foam')) return 'foam';
  if (key.includes('sea_shallow')) return 'shallow';
  if (key.includes('sea_water')) return 'deep';
  return null;
}

function patchWaterMaterial(
  mat: THREE.MeshStandardMaterial,
  timeUniform: SeaTimeUniform,
  role: 'deep' | 'shallow',
): void {
  const isShallow = role === 'shallow';
  mat.customProgramCacheKey = () => (isShallow ? 'catan_sea_shallow' : 'catan_sea_deep');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = timeUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vSeaWorldPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vSeaWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    const waveAmp = isShallow ? '0.075' : '0.055';
    const shimmerColor = isShallow ? 'vec3(0.45, 0.88, 0.94)' : 'vec3(0.24, 0.68, 0.84)';
    const roughSwing = isShallow ? '0.06' : '0.05';

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime;
varying vec3 vSeaWorldPos;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{
  vec2 p = vSeaWorldPos.xz;
  float r = length(p);
  float w1 = sin(p.x * 2.1 + p.y * 1.3 - uTime * 1.1);
  float w2 = cos(p.x * -1.7 + p.y * 2.4 + uTime * 0.85);
  float w3 = sin(r * 4.6 + uTime * 1.45);
  float ripple = (w1 + w2 * 0.8 + w3 * 0.6) / 2.4;
  float crest = smoothstep(0.32, 0.95, ripple);
  diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - ${waveAmp} * 0.45), ${shimmerColor}, crest * ${waveAmp} * 2.1);
}`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
{
  vec2 pr = vSeaWorldPos.xz;
  float rf = sin(pr.x * 3.1 - pr.y * 2.3 + uTime * 1.25) * cos(pr.x * 1.9 + pr.y * 2.8 - uTime * 0.9);
  roughnessFactor = clamp(roughnessFactor + rf * ${roughSwing}, 0.08, 0.92);
}`,
      );
  };
  mat.needsUpdate = true;
}

function patchFoamMaterial(
  mat: THREE.MeshStandardMaterial,
  timeUniform: SeaTimeUniform,
  foamMode: 'radial' | 'localZ' = 'radial',
): void {
  if (foamMode === 'localZ') {
    mat.customProgramCacheKey = () => 'catan_sea_foam_localz';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = timeUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uTime;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
{
  vec3 wp = (modelMatrix * vec4(transformed, 1.0)).xyz;
  float surge = sin(uTime * 1.55 + wp.x * 1.6 + wp.z * 1.9);
  transformed.z += surge * 0.022;
  transformed.y += sin(uTime * 1.55 + wp.x * 1.3 + wp.z * 1.7) * 0.0025;
}`,
        );
    };
    mat.needsUpdate = true;
    return;
  }

  mat.customProgramCacheKey = () => 'catan_sea_foam';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = timeUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTime;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
  vec3 wp = (modelMatrix * vec4(transformed, 1.0)).xyz;
  float r = length(wp.xz);
  vec2 dir = normalize(wp.xz + vec2(1e-5, 0.0));
  float ang = atan(wp.z, wp.x);
  float surge = sin(uTime * 1.55 + ang * 4.0 + r * 2.2);
  transformed.xz += dir * (surge * 0.022);
  transformed.y += sin(uTime * 1.55 + ang * 4.0) * 0.0025;
}`,
      );
  };
  mat.needsUpdate = true;
}

export function enhanceSeaFrameModel(
  seaModel: THREE.Group,
  timeUniform: SeaTimeUniform,
  options: { foamMode?: 'radial' | 'localZ' } = {},
): () => void {
  const clonedMaterials: THREE.Material[] = [];
  const foamMode = options.foamMode ?? 'radial';

  seaModel.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const orig = node.material;
    if (!(orig instanceof THREE.MeshStandardMaterial)) return;

    const role = resolveSeaRole(node.name, orig.name);
    if (!role) return;

    const cloned = orig.clone();
    clonedMaterials.push(cloned);
    node.material = cloned;

    if (role === 'deep' || role === 'shallow') {
      patchWaterMaterial(cloned, timeUniform, role);
    } else if (role === 'foam') {
      patchFoamMaterial(cloned, timeUniform, foamMode);
    }
  });

  return () => {
    for (const mat of clonedMaterials) {
      mat.dispose();
    }
  };
}

const FOREST_CANOPY_NAMES = new Set([
  'forest_pine_deep',
  'forest_pine_mid',
  'forest_pine_bright',
  'gold_pine_deep',
  'gold_pine_bright',
]);

export function enhanceForestWindModel(
  model: THREE.Group,
  timeUniform: SeaTimeUniform,
): () => void {
  const clonedMaterials: THREE.Material[] = [];

  model.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const orig = node.material;
    if (!(orig instanceof THREE.MeshStandardMaterial)) return;
    const matName = (orig.name || '').toLowerCase();
    const meshName = (node.name || '').toLowerCase();
    const matches =
      FOREST_CANOPY_NAMES.has(matName) ||
      meshName.includes('crowns_') ||
      meshName.includes('pines_');
    if (!matches) return;

    const cloned = orig.clone();
    clonedMaterials.push(cloned);
    node.material = cloned;
    cloned.customProgramCacheKey = () => 'catan_forest_wind';
    cloned.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = timeUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uTime;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
{
  vec4 wp = modelMatrix * vec4(transformed, 1.0);
  float h = max(0.0, transformed.y - 0.19);
  float gust = sin(uTime * 1.45 + wp.x * 2.2 + wp.z * 1.7);
  float flutter = cos(uTime * 2.7 + wp.x * 4.1 - wp.z * 3.3) * 0.35;
  transformed.x += (gust + flutter) * h * 0.042;
  transformed.z += sin(uTime * 1.15 - wp.x * 1.9 + wp.z * 2.5) * h * 0.032;
}`,
        );
    };
    cloned.needsUpdate = true;
  });

  return () => {
    for (const mat of clonedMaterials) {
      mat.dispose();
    }
  };
}

export function enhanceGoldRiverModel(
  model: THREE.Group,
  timeUniform: SeaTimeUniform,
): () => void {
  const clonedMaterials: THREE.Material[] = [];

  model.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const orig = node.material;
    if (!(orig instanceof THREE.MeshStandardMaterial)) return;
    const key = `${node.name} ${orig.name}`.toLowerCase();
    const isDeep = key.includes('gold_river_deep');
    const isWater = key.includes('gold_river_water');
    if (!isDeep && !isWater) return;

    const cloned = orig.clone();
    clonedMaterials.push(cloned);
    node.material = cloned;
    cloned.customProgramCacheKey = () =>
      isDeep ? 'catan_gold_river_deep' : 'catan_gold_river_water';
    cloned.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = timeUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vRiverLocalPos;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
vRiverLocalPos = transformed;`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uTime;
varying vec3 vRiverLocalPos;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
{
  vec2 p = vRiverLocalPos.xz;
  float ang = atan(p.y, p.x);
  float flow = sin(ang * 8.0 + uTime * 2.6 + length(p) * 18.0);
  float shimmer = sin(p.x * 26.0 - p.y * 22.0 - uTime * 3.4) * cos(p.x * 19.0 + p.y * 24.0 + uTime * 2.1);
  float crest = smoothstep(0.30, 0.95, (flow * 0.65 + shimmer * 0.35));
  float glint = smoothstep(0.76, 0.98, shimmer);
  vec3 foamTint = ${isDeep ? 'vec3(0.36, 0.80, 0.92)' : 'vec3(0.58, 0.92, 0.96)'};
  diffuseColor.rgb = mix(diffuseColor.rgb, foamTint, crest * 0.28);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.88, 0.44), glint * 0.38);
}`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
{
  vec2 pr = vRiverLocalPos.xz;
  float rf = sin(pr.x * 20.0 + pr.y * 16.0 - uTime * 2.8);
  roughnessFactor = clamp(roughnessFactor + rf * 0.06, 0.06, 0.85);
}`,
        );
    };
    cloned.needsUpdate = true;
  });

  return () => {
    for (const mat of clonedMaterials) {
      mat.dispose();
    }
  };
}
