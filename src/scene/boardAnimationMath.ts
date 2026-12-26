// Pure animation math derived from Sculta asset definitions:
// Axis mapping: (x, y, z)_sculta -> (x, z, -y)_gltf

const WM_X = -0.42;
const WM_Y = 0.28;
const WM_YAW_RAD = (146 * Math.PI) / 180;
const WM_HUB_OFFSET = 0.12;
const WM_HUB_HEIGHT = 0.365;

export const WINDMILL_PIVOT_GLTF: readonly [number, number, number] = [
  WM_X + WM_HUB_OFFSET * Math.sin(WM_YAW_RAD),
  WM_HUB_HEIGHT,
  -(WM_Y - WM_HUB_OFFSET * Math.cos(WM_YAW_RAD)),
];

export const WINDMILL_AXIS_GLTF: readonly [number, number, number] = [
  Math.sin(WM_YAW_RAD),
  0,
  Math.cos(WM_YAW_RAD),
];

export const HARBOR_BOAT_PIVOT_GLTF: readonly [number, number, number] = [
  0.35,
  0.11,
  0.56,
];

export interface HarborBoatMotion {
  dy: number;
  pitchX: number;
  rollZ: number;
  yawY: number;
}

export interface SheepPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  scale: number;
}

export function computeWindmillAngle(hexId: number, timeSec: number): number {
  const baseSpeed = 0.85 + ((Math.abs(hexId) * 37) % 7) * 0.05; // 0.85..1.15 rad/s
  const phase = (hexId * 1.91) % (Math.PI * 2);
  // Analytic integral of baseSpeed + 0.18 * sin(0.45 * t + phase)
  // Instantaneous speed is always >= 0.67 rad/s > 0, so angle is strictly monotonic.
  return baseSpeed * timeSec - (0.18 / 0.45) * (Math.cos(0.45 * timeSec + phase) - Math.cos(phase));
}

export function computeHarborBoatMotion(harborId: number, timeSec: number): HarborBoatMotion {
  const phase = harborId * 1.37;
  const dy =
    Math.sin(timeSec * 1.35 + phase) * 0.006 +
    Math.sin(timeSec * 2.1 + phase * 1.7) * 0.002;
  const rollZ = Math.sin(timeSec * 1.15 + phase + 0.8) * 0.052;
  const pitchX = Math.sin(timeSec * 0.92 + phase + 2.1) * 0.032;
  const yawY = Math.sin(timeSec * 0.58 + phase + 0.4) * 0.028;
  return { dy, pitchX, rollZ, yawY };
}

interface MeadowMound {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  rotRad: number;
  h: number;
}

// Converted from hex_pasture.sculta: (x, y)_sculta -> (x, -y)_gltf, rotZ negated
const PASTURE_MOUNDS: readonly MeadowMound[] = [
  { cx: -0.46, cz: -0.22, rx: 0.17 * 1.15, rz: 0.17 * 0.9, rotRad: (-20 * Math.PI) / 180, h: 0.17 * 0.2 },
  { cx: 0.46, cz: 0.2, rx: 0.16 * 1.1, rz: 0.16 * 0.85, rotRad: (25 * Math.PI) / 180, h: 0.16 * 0.18 },
  { cx: 0.1, cz: 0.49, rx: 0.17 * 1.2, rz: 0.17 * 0.88, rotRad: (-8 * Math.PI) / 180, h: 0.17 * 0.2 },
];

const PASTURE_BASE_Y = 0.156;

export function getPastureSurfaceY(x: number, z: number): number {
  let maxY = PASTURE_BASE_Y;
  for (const m of PASTURE_MOUNDS) {
    const dx = x - m.cx;
    const dz = z - m.cz;
    const c = Math.cos(m.rotRad);
    const s = Math.sin(m.rotRad);
    const lx = (dx * c - dz * s) / m.rx;
    const lz = (dx * s + dz * c) / m.rz;
    const d2 = lx * lx + lz * lz;
    if (d2 < 1) {
      const domeY = 0.152 + m.h * Math.sqrt(1 - d2);
      if (domeY > maxY) maxY = domeY;
    }
  }
  return maxY;
}

// Non-overlapping closed roaming loops strictly inside clear pasture zones (glTF XZ)
const SHEEP_LOOPS: readonly (readonly (readonly [number, number])[])[] = [
  // Loop 0 (South meadow)
  [
    [-0.14, 0.44],
    [0.04, 0.52],
    [0.22, 0.46],
    [0.14, 0.38],
    [-0.04, 0.39],
  ],
  // Loop 1 (North meadow)
  [
    [-0.22, -0.42],
    [-0.04, -0.47],
    [0.16, -0.45],
    [0.24, -0.36],
    [0.04, -0.38],
    [-0.14, -0.37],
  ],
  // Loop 2 (East meadow)
  [
    [0.38, -0.02],
    [0.49, 0.05],
    [0.44, 0.18],
    [0.36, 0.09],
  ],
];

const SHEEP_SCALES: readonly [number, number, number] = [1.08, 0.96, 1.02];

function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function normalizeAngle(rad: number): number {
  let a = rad % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(a: number, b: number, t: number): number {
  return a + normalizeAngle(b - a) * t;
}

export function computeSheepPose(
  hexId: number,
  sheepIndex: 0 | 1 | 2,
  timeSec: number,
): SheepPose {
  const loop = SHEEP_LOOPS[sheepIndex];
  const n = loop.length;
  const reverse = (Math.abs(hexId) + sheepIndex) % 2 === 1;
  const legDuration = 3.2 + ((Math.abs(hexId) * 13 + sheepIndex * 7) % 5) * 0.25;
  const walkRatio = 0.62;
  const totalCycle = n * legDuration;

  const phaseOffset =
    ((Math.abs(hexId) * 1.73 + sheepIndex * 2.11) % 1) * totalCycle;
  const wrapped = (((timeSec + phaseOffset) % totalCycle) + totalCycle) % totalCycle;

  const rawLeg = Math.floor(wrapped / legDuration);
  const legFrac = (wrapped - rawLeg * legDuration) / legDuration;

  const idxA = reverse ? (n - (rawLeg % n)) % n : rawLeg % n;
  const idxB = reverse ? (idxA - 1 + n) % n : (idxA + 1) % n;
  const idxPrev = reverse ? (idxA + 1) % n : (idxA - 1 + n) % n;

  const pA = loop[idxA];
  const pB = loop[idxB];
  const pPrev = loop[idxPrev];

  const moveYaw = Math.atan2(-(pB[1] - pA[1]), pB[0] - pA[0]);
  const prevYaw = Math.atan2(-(pA[1] - pPrev[1]), pA[0] - pPrev[0]);

  const scaleBase = SHEEP_SCALES[sheepIndex];
  const scaleJitter = (((Math.abs(hexId) * 19 + sheepIndex * 11) % 5) - 2) * 0.015;
  const scale = scaleBase + scaleJitter;

  if (legFrac < walkRatio) {
    const u = legFrac / walkRatio;
    const s = smoothstep01(u);
    const x = pA[0] + (pB[0] - pA[0]) * s;
    const z = pA[1] + (pB[1] - pA[1]) * s;
    const hop = Math.abs(Math.sin(u * Math.PI * 3)) * 0.014;
    const y = getPastureSurfaceY(x, z) + hop;
    const yaw = lerpAngle(prevYaw, moveYaw, smoothstep01(Math.min(1, u * 4.5)));
    const pitch = Math.sin(u * Math.PI * 6) * 0.03;
    return { x, y, z, yaw, pitch, scale };
  }

  // Brief grazing pause at destination waypoint
  const grazeU = (legFrac - walkRatio) / (1 - walkRatio);
  const x = pB[0];
  const z = pB[1];
  const y = getPastureSurfaceY(x, z);
  const dip = Math.sin(grazeU * Math.PI);
  const nibble = Math.sin(grazeU * Math.PI * 6) * 0.035;
  const pitch = dip * 0.16 + dip * nibble;
  const lookAround = Math.sin(grazeU * Math.PI * 2) * 0.08;
  return { x, y, z, yaw: moveYaw + lookAround, pitch, scale };
}

export const FOG_REVEAL_DURATION_MS = 1350;
export const FOG_REVEAL_TTL_MS = 1500;
export const FOG_GOLD_MODAL_DELAY_MS = 1450;

export interface FogRevealMotion {
  cloudY: number;
  cloudScaleXZ: number;
  cloudScaleY: number;
  cloudRotY: number;
  cloudOpacity: number;
  rippleScale: number;
  rippleOpacity: number;
  hexY: number;
  hexScale: number;
  coastY: number;
  tokenVisible: boolean;
  tokenYOffset: number;
  tokenScale: number;
  goldHaloOpacity: number;
  goldHaloScale: number;
}

export function computeFogRevealMotion(progress: number, isLand: boolean): FogRevealMotion {
  const p = Math.min(1, Math.max(0, progress));

  // Fog clouds lift, expand, gently swirl, and dissipate (p = 0 -> 0.85)
  const cloudT = Math.min(1, p / 0.85);
  const cloudEase = 1 - Math.pow(1 - cloudT, 3);
  const cloudY = cloudEase * 0.82;
  const cloudScaleXZ = 1 + cloudEase * 0.42;
  const cloudScaleY = 1 - cloudEase * 0.45;
  const cloudRotY = cloudEase * 0.24;
  const cloudOpacity = Math.max(0, Math.pow(1 - cloudT, 1.65));

  // Water surf/mist ripple (p = 0.05 -> 0.82)
  const rippleT = Math.min(1, Math.max(0, (p - 0.05) / 0.77));
  const rippleScale = 0.72 + (1 - Math.pow(1 - rippleT, 2)) * 0.68;
  const rippleOpacity = Math.sin(rippleT * Math.PI) * 0.58;

  // Gold discovery halo (p = 0.28 -> 1.0)
  const goldT = Math.min(1, Math.max(0, (p - 0.28) / 0.72));
  const goldHaloOpacity = Math.sin(goldT * Math.PI) * 0.85;
  const goldHaloScale = 0.94 + goldT * 0.16;

  if (!isLand) {
    return {
      cloudY,
      cloudScaleXZ,
      cloudScaleY,
      cloudRotY,
      cloudOpacity,
      rippleScale,
      rippleOpacity,
      hexY: 0,
      hexScale: 1,
      coastY: 0,
      tokenVisible: true,
      tokenYOffset: 0,
      tokenScale: 1,
      goldHaloOpacity,
      goldHaloScale,
    };
  }

  // Land tile emergence out of the sea (p = 0.08 -> 0.68)
  const riseT = Math.min(1, Math.max(0, (p - 0.08) / 0.60));
  const easeOut = 1 - Math.pow(1 - riseT, 3);
  const buoyancy = Math.sin(riseT * Math.PI) * (1 - riseT) * 0.045;
  const hexY = -0.34 * (1 - easeOut) + buoyancy;
  const hexScale = 0.86 + 0.14 * easeOut;

  // Coastal beach strips follow slightly behind (p = 0.20 -> 0.72)
  const coastT = Math.min(1, Math.max(0, (p - 0.20) / 0.52));
  const coastY = -0.22 * Math.pow(1 - coastT, 3);

  // Number token drops in with a damped spring (p = 0.52 -> 0.90)
  let tokenVisible = false;
  let tokenYOffset = 0.52;
  let tokenScale = 0.75;
  if (p >= 0.52) {
    const tokT = Math.min(1, (p - 0.52) / 0.38);
    const spring = 1 - Math.exp(-9 * tokT) * Math.cos(10 * tokT);
    tokenVisible = true;
    tokenYOffset = tokT >= 1 ? 0 : Math.max(0, (1 - spring) * 0.52);
    tokenScale = 0.75 + 0.25 * Math.min(1, tokT * 1.4);
  }

  return {
    cloudY,
    cloudScaleXZ,
    cloudScaleY,
    cloudRotY,
    cloudOpacity,
    rippleScale,
    rippleOpacity,
    hexY,
    hexScale,
    coastY,
    tokenVisible,
    tokenYOffset,
    tokenScale,
    goldHaloOpacity,
    goldHaloScale,
  };
}

export const WONDER_CLAIM_DURATION_MS = 900;
export const WONDER_STAGE_DURATION_MS = 1150;
export const WONDER_BUILD_TTL_MS = 1450;

export interface WonderStageMotion {
  yOffset: number;
  scaleXZ: number;
  scaleY: number;
  ringScale: number;
  ringOpacity: number;
  moteRiseY: number;
  moteOpacity: number;
  haloScale: number;
  haloOpacity: number;
}

export function computeWonderStageMotion(
  progress: number,
  isFinalStage: boolean,
): WonderStageMotion {
  const p = Math.min(1, Math.max(0, progress));

  // Damped spring rise for newly constructed masonry stage (settles cleanly to exact 0 / 1 at p = 1)
  let yOffset = 0;
  let scaleXZ = 1;
  let scaleY = 1;
  if (p < 1) {
    const riseT = Math.min(1, p / 0.72);
    const spring = 1 - Math.exp(-7.5 * riseT) * Math.cos(8.5 * riseT);
    const settleFade = 1 - smoothstep01(Math.max(0, (p - 0.72) / 0.28));
    yOffset = -0.22 * (1 - spring) * (p < 0.72 ? 1 : settleFade);
    const easeOut = 1 - Math.pow(1 - riseT, 3);
    scaleXZ = 0.78 + 0.22 * easeOut;
    scaleY = 0.35 + 0.65 * Math.min(1.06, spring * 0.96 + 0.04 * easeOut);
    if (p >= 0.72) {
      scaleY = 1 + (scaleY - 1) * settleFade;
    }
  }

  // Expanding golden dust/sparkle ring
  const ringT = Math.min(1, p / 0.85);
  const ringEase = 1 - Math.pow(1 - ringT, 2.2);
  const ringScale = 0.55 + ringEase * 1.15;
  const ringOpacity = p < 1 ? Math.sin(ringT * Math.PI) * 0.78 : 0;

  // Rising golden sparkle motes
  const moteT = Math.min(1, Math.max(0, (p - 0.06) / 0.94));
  const moteRiseY = (1 - Math.pow(1 - moteT, 2)) * 0.68;
  const moteOpacity = p < 1 ? Math.sin(moteT * Math.PI) * 0.92 : 0;

  // Final stage (4/4) celebratory golden light column
  const haloT = isFinalStage ? Math.min(1, p) : 0;
  const haloScale = isFinalStage ? 0.88 + haloT * 0.42 : 1;
  const haloOpacity = isFinalStage && p < 1 ? Math.sin(haloT * Math.PI) * 0.52 : 0;

  return {
    yOffset,
    scaleXZ,
    scaleY,
    ringScale,
    ringOpacity,
    moteRiseY,
    moteOpacity,
    haloScale,
    haloOpacity,
  };
}

export interface WonderIdleMotion {
  pennantYaw: number;
  pennantRoll: number;
  flameScaleY: number;
  flameScaleXZ: number;
  beaconScale: number;
  beaconGlow: number;
}

export function computeWonderIdleMotion(seed: number, timeSec: number): WonderIdleMotion {
  const phase = seed * 1.63;
  const pennantYaw = Math.sin(timeSec * 2.4 + phase) * 0.075;
  const pennantRoll = Math.sin(timeSec * 3.1 + phase * 1.3) * 0.045;
  const flicker =
    0.5 + 0.32 * Math.sin(timeSec * 7.8 + phase) + 0.18 * Math.sin(timeSec * 12.4 + phase * 2.1);
  const flameScaleY = 0.88 + flicker * 0.24;
  const flameScaleXZ = 0.94 + (1 - flicker) * 0.12;
  const pulse = 0.5 + 0.5 * Math.sin(timeSec * 2.8 + phase);
  const beaconScale = 0.96 + pulse * 0.09;
  const beaconGlow = 0.65 + pulse * 0.35;
  return {
    pennantYaw,
    pennantRoll,
    flameScaleY,
    flameScaleXZ,
    beaconScale,
    beaconGlow,
  };
}
