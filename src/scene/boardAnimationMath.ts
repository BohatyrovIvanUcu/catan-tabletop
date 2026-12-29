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

// ---------------------------------------------------------------------------
// 1. Hills (Brick) kiln smoke & ember flicker
// Sculta chimney center: (0.46, -0.22, 0.505) -> glTF: (0.46, 0.505, 0.22)
// ---------------------------------------------------------------------------
export const KILN_CHIMNEY_GLTF: readonly [number, number, number] = [0.46, 0.505, 0.22];

export interface KilnSmokePuffPose {
  x: number;
  y: number;
  z: number;
  scale: number;
  opacity: number;
  rotY: number;
}

export function computeKilnSmokePuff(
  hexId: number,
  puffIndex: number,
  timeSec: number,
): KilnSmokePuffPose {
  const period = 3.6;
  const total = 6;
  const phaseOffset = ((Math.abs(hexId) * 0.73) % 1) * period + (puffIndex / total) * period;
  const wrapped = (((timeSec + phaseOffset) % period) + period) % period;
  const u = wrapped / period; // 0..1 lifecycle

  const swirl = u * Math.PI * 2 + puffIndex * 1.15 + hexId * 0.85;
  const driftX = u * 0.095 + Math.sin(swirl) * (0.012 + u * 0.016);
  const driftZ = -u * 0.055 + Math.cos(swirl * 0.85) * (0.010 + u * 0.014);
  const riseY = Math.pow(u, 0.9) * 0.34;

  const scale = 0.018 + u * 0.038;
  const fadeIn = smoothstep01(Math.min(1, u / 0.16));
  const fadeOut = 1 - smoothstep01(Math.max(0, (u - 0.35) / 0.65));
  const opacity = fadeIn * fadeOut * 0.62;

  return {
    x: KILN_CHIMNEY_GLTF[0] + driftX,
    y: KILN_CHIMNEY_GLTF[1] + riseY,
    z: KILN_CHIMNEY_GLTF[2] + driftZ,
    scale,
    opacity,
    rotY: swirl * 0.4,
  };
}

export function computeEmberFlicker(hexId: number, timeSec: number): number {
  const p = hexId * 1.47;
  const wave =
    0.55 * Math.sin(timeSec * 5.2 + p) +
    0.30 * Math.sin(timeSec * 8.9 + p * 1.7) +
    0.15 * Math.sin(timeSec * 13.7 + p * 2.3);
  return 1.05 + wave * 0.2; // strictly inside [0.85, 1.25]
}

// ---------------------------------------------------------------------------
// 2. Mountains (Ore) minecart cycle: emerge -> roll -> tip & unload -> return downhill
// Derived from hex_mountains.sculta:
// Portal origin (-0.31, -0.41, 0.171) -> glTF (-0.31, 0.171, 0.41), yaw = -16.4 deg
// ---------------------------------------------------------------------------
const MINE_YAW_RAD = (-16.4 * Math.PI) / 180;
export const MINE_PORTAL_GLTF: readonly [number, number, number] = [-0.31, 0.171, 0.41];
export const MINE_TRACK_DIR_GLTF: readonly [number, number] = [
  Math.cos(MINE_YAW_RAD),
  -Math.sin(MINE_YAW_RAD), // Sculta -Y -> glTF +Z
];
export const MINE_TRACK_YAW_GLTF = MINE_YAW_RAD;

export interface MinecartPose {
  visible: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number; // local Z rotation: negative tips +X nose down toward bunker
  loadScale: number;
  dumpProgress: number; // 0..1 while ore chunks arc into the bunker
  bunkerBounce: number; // 0..1 subtle bounce of bunker pile when ore lands
}

export function computeMinecartPose(hexId: number, timeSec: number): MinecartPose {
  const period = 9.6;
  const phaseOffset = ((Math.abs(hexId) * 2.13) % period + period) % period;
  const u = ((((timeSec + phaseOffset) % period) + period) % period) / period;

  const sStart = -0.02;
  const sRampEnd = 0.06;
  const sDump = 0.302;
  const sHide = -0.04;

  let visible = true;
  let s = sStart;
  let dy = 0;
  let pitch = 0;
  let loadScale = 0;
  let dumpProgress = 0;
  let bunkerBounce = 0;

  if (u < 0.12) {
    // Underground refilling
    visible = false;
    s = sHide;
    dy = -0.024;
    loadScale = 1;
  } else if (u < 0.44) {
    // Emerge uphill out of portal and roll to the unloading bumper
    const t = (u - 0.12) / 0.32;
    const eased = smoothstep01(t);
    s = sStart + (sDump - sStart) * eased;
    loadScale = 1;
    if (s < sRampEnd) {
      const rT = Math.max(0, (s - sStart) / (sRampEnd - sStart));
      dy = -0.02 * (1 - rT);
      pitch = 0.2 * (1 - rT); // nose angled slightly uphill exiting shaft
    } else {
      dy = Math.abs(Math.sin(t * Math.PI * 10)) * 0.0012;
      pitch = 0;
    }
  } else if (u < 0.60) {
    // Pause at bumper, tip forward (+X nose down) and dump ore into bunker
    s = sDump;
    const t = (u - 0.44) / 0.16;
    const tipCurve = Math.sin(Math.min(1, t / 0.72) * Math.PI * 0.5);
    pitch = -0.62 * (t < 0.72 ? tipCurve : 1);
    dumpProgress = Math.min(1, t / 0.92);
    loadScale = Math.max(0, 1 - smoothstep01(t / 0.68));
    if (dumpProgress > 0.58) {
      const bT = (dumpProgress - 0.58) / 0.42;
      bunkerBounce = Math.sin(bT * Math.PI) * (1 - bT * 0.35);
    }
  } else if (u < 0.68) {
    // Right cart back upright
    s = sDump;
    const t = (u - 0.60) / 0.08;
    pitch = -0.62 * (1 - smoothstep01(t));
    loadScale = 0;
  } else if (u < 0.94) {
    // Empty cart rolls back and descends downhill into the dark mine shaft
    const t = (u - 0.68) / 0.26;
    const eased = smoothstep01(t);
    s = sDump + (sHide - sDump) * eased;
    loadScale = 0;
    if (s < sRampEnd) {
      const rT = Math.min(1, Math.max(0, (sRampEnd - s) / (sRampEnd - sHide)));
      dy = -0.024 * rT;
      pitch = 0.24 * rT; // rear (-X) angled downhill back into mine
    } else {
      dy = Math.abs(Math.sin(t * Math.PI * 9)) * 0.001;
      pitch = 0;
    }
  } else {
    // Hidden underground refilling
    visible = false;
    s = sHide;
    dy = -0.024;
    loadScale = 0;
  }

  return {
    visible,
    x: MINE_PORTAL_GLTF[0] + MINE_TRACK_DIR_GLTF[0] * s,
    y: MINE_PORTAL_GLTF[1] + dy,
    z: MINE_PORTAL_GLTF[2] + MINE_TRACK_DIR_GLTF[1] * s,
    yaw: MINE_TRACK_YAW_GLTF,
    pitch,
    loadScale,
    dumpProgress,
    bunkerBounce,
  };
}

export interface MineDumpChunkPose {
  visible: boolean;
  dx: number;
  dy: number;
  dz: number;
  rotX: number;
  rotZ: number;
}

export function computeMineDumpChunkPose(
  chunkIndex: 0 | 1 | 2,
  dumpProgress: number,
): MineDumpChunkPose {
  const start = 0.14 + chunkIndex * 0.12;
  const span = 0.48;
  if (dumpProgress <= start || dumpProgress >= start + span) {
    return { visible: false, dx: 0, dy: 0, dz: 0, rotX: 0, rotZ: 0 };
  }
  const t = (dumpProgress - start) / span;
  const targetZ = chunkIndex === 0 ? -0.016 : chunkIndex === 1 ? 0.015 : 0.002;
  const targetX = chunkIndex === 0 ? 0.105 : chunkIndex === 1 ? 0.118 : 0.112;
  const dx = 0.028 + (targetX - 0.028) * t;
  const dz = targetZ * t;
  const dy = 0.056 + 0.018 * Math.sin(t * Math.PI) - 0.064 * t * t;
  return {
    visible: true,
    dx,
    dy,
    dz,
    rotX: t * 5.2 + chunkIndex,
    rotZ: -t * 6.4 - chunkIndex * 0.7,
  };
}

// ---------------------------------------------------------------------------
// 3. Forest (Lumber) woodland birds & fluttering falling leaves
// ---------------------------------------------------------------------------
export interface ForestBirdPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  bankRoll: number;
  wingFlapRad: number;
}

export function computeForestBirdPose(
  hexId: number,
  birdIndex: 0 | 1,
  timeSec: number,
): ForestBirdPose {
  const speed = (birdIndex === 0 ? 0.58 : -0.46) * (1 + ((Math.abs(hexId) * 7) % 3) * 0.06);
  const phase = hexId * 1.93 + birdIndex * Math.PI;
  const theta = timeSec * speed + phase;

  const rx = birdIndex === 0 ? 0.52 : 0.44;
  const rz = birdIndex === 0 ? 0.44 : 0.52;
  const wobble = Math.sin(theta * 2 + birdIndex) * 0.06;

  const x = Math.cos(theta) * (rx + wobble);
  const z = Math.sin(theta) * (rz - wobble * 0.6);
  const y = (birdIndex === 0 ? 0.64 : 0.59) + Math.sin(timeSec * 1.6 + phase) * 0.032;

  const vx = -Math.sin(theta) * rx * speed;
  const vz = Math.cos(theta) * rz * speed;
  const yaw = Math.atan2(-vz, vx);
  const bankRoll = speed > 0 ? 0.22 : -0.22;

  // Alternate gentle flapping bursts with smooth gliding
  const flapGate = Math.max(0, Math.sin(timeSec * 1.15 + birdIndex * 2.4 + hexId));
  const wingFlapRad =
    flapGate > 0.3
      ? Math.sin(timeSec * 11.5 + birdIndex * 1.7) * 0.48
      : Math.sin(timeSec * 2.0 + birdIndex) * 0.08 + 0.14;

  return { x, y, z, yaw, bankRoll, wingFlapRad };
}

export interface ForestLeafPose {
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  opacity: number;
  scale: number;
}

const LEAF_ANCHORS: readonly (readonly [number, number])[] = [
  [0.44, -0.22],
  [-0.46, -0.24],
  [-0.20, 0.48],
  [0.18, 0.50],
  [-0.48, 0.14],
  [0.24, -0.46],
];

export function computeForestLeafPose(
  hexId: number,
  leafIndex: number,
  timeSec: number,
): ForestLeafPose {
  const anchor = LEAF_ANCHORS[Math.abs(leafIndex) % LEAF_ANCHORS.length];
  const period = 4.6 + ((Math.abs(hexId) * 5 + leafIndex * 3) % 4) * 0.45;
  const offset = (leafIndex / LEAF_ANCHORS.length) * period + ((Math.abs(hexId) * 0.91) % period);
  const u = ((((timeSec + offset) % period) + period) % period) / period;

  const flutter = u * Math.PI * 2 * 1.8 + leafIndex * 1.4 + hexId * 0.7;
  const x = anchor[0] + Math.sin(flutter) * 0.065;
  const z = anchor[1] + Math.cos(flutter * 0.85) * 0.055;
  const y = 0.50 - u * 0.32;

  const fadeIn = smoothstep01(Math.min(1, u / 0.14));
  const fadeOut = 1 - smoothstep01(Math.max(0, (u - 0.8) / 0.2));

  return {
    x,
    y,
    z,
    rotX: Math.sin(flutter * 1.2) * 0.9,
    rotY: flutter * 0.7,
    rotZ: Math.cos(flutter) * 0.8,
    opacity: fadeIn * fadeOut * 0.9,
    scale: 0.9 + ((leafIndex * 13) % 5) * 0.08,
  };
}

// ---------------------------------------------------------------------------
// 4. Gold River flowing foam/gold flakes & twinkling sparkles
// Centerline converted from hex_gold.sculta: (x, y)_sculta -> (x, -y)_gltf
// ---------------------------------------------------------------------------
export const GOLD_RIVER_PATH_GLTF: readonly (readonly [number, number])[] = [
  [-0.44, -0.24],
  [-0.47, -0.04],
  [-0.45, 0.19],
  [-0.28, 0.41],
  [0.00, 0.51],
  [0.28, 0.43],
  [0.48, 0.27],
];

function sampleRiverPath(t: number): { x: number; z: number; yaw: number } {
  const pts = GOLD_RIVER_PATH_GLTF;
  const segCount = pts.length - 1;
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * segCount;
  const idx = Math.min(segCount - 1, Math.floor(scaled));
  const localT = scaled - idx;
  const a = pts[idx];
  const b = pts[idx + 1];
  return {
    x: a[0] + (b[0] - a[0]) * localT,
    z: a[1] + (b[1] - a[1]) * localT,
    yaw: Math.atan2(-(b[1] - a[1]), b[0] - a[0]),
  };
}

export interface GoldRiverFlowPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
  opacity: number;
}

export function computeGoldRiverFlowPose(
  hexId: number,
  index: number,
  total: number,
  timeSec: number,
  options?: { period?: number; maxT?: number; laneOffset?: number; y?: number },
): GoldRiverFlowPose {
  const period = options?.period ?? 4.8;
  const maxT = options?.maxT ?? 1.0;
  const y = options?.y ?? 0.179;
  const offset = (index / Math.max(1, total)) * period + ((Math.abs(hexId) * 0.67) % period);
  const u = ((((timeSec + offset) % period) + period) % period) / period;
  const t = u * maxT;

  const p = sampleRiverPath(t);
  const lane = options?.laneOffset ?? (((index % 3) - 1) * 0.022);
  // Perpendicular to heading (cos yaw, -sin yaw) is (sin yaw, cos yaw)
  const x = p.x + Math.sin(p.yaw) * lane;
  const z = p.z + Math.cos(p.yaw) * lane;

  const fadeIn = smoothstep01(Math.min(1, u / 0.12));
  const fadeOut = 1 - smoothstep01(Math.max(0, (u - 0.84) / 0.16));

  return {
    x,
    y,
    z,
    yaw: p.yaw,
    scale: 0.78 + fadeIn * fadeOut * 0.34,
    opacity: fadeIn * fadeOut * 0.86,
  };
}

const GOLD_SPARKLE_ANCHORS: readonly (readonly [number, number, number])[] = [
  [0.44, 0.24, 0.01], // gold bullion deck
  [0.49, 0.22, 0.05], // extra bullion bar
  [0.27, 0.215, 0.34], // wooden sluice trough
  [-0.36, 0.37, -0.42], // main cliff gold vein
  [-0.33, 0.22, -0.13], // cave crystal outcrop
  [-0.06, 0.205, 0.43], // sunlit river bend
];

export interface GoldSparklePose {
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  opacity: number;
}

export function computeGoldSparklePose(
  hexId: number,
  sparkleIndex: number,
  timeSec: number,
): GoldSparklePose {
  const anchor = GOLD_SPARKLE_ANCHORS[Math.abs(sparkleIndex) % GOLD_SPARKLE_ANCHORS.length];
  const period = 2.6 + (sparkleIndex % 3) * 0.55;
  const phase = (hexId * 1.13 + sparkleIndex * 0.89) % period;
  const u = ((((timeSec + phase) % period) + period) % period) / period;

  // Brief bright twinkle pulse for crisp jewelled gleam
  const twinkle = u < 0.42 ? Math.sin((u / 0.42) * Math.PI) : 0;
  return {
    x: anchor[0],
    y: anchor[1] + twinkle * 0.025,
    z: anchor[2],
    scale: 0.008 + twinkle * 0.028,
    rotY: u * Math.PI * 1.2 + sparkleIndex,
    opacity: twinkle * 0.95,
  };
}
