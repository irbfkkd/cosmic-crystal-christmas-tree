import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

import { CONFIG, THEMES } from './config.js';
import {
  clamp,
  easeInOutCubic,
  lerp,
  rangeProgress,
  smootherstep,
  smoothstep,
} from './timeline.js';
import {
  createAnamorphicStreakTexture,
  createDiamondGlintTexture,
  createPinpointStarTexture,
  createSilkNebulaTexture,
  createSunburstTexture,
} from './utils/textures.js';
import { createBigBangIntro } from './scenes/bigBangIntro.js';
import { createCosmosBackdrop } from './scenes/cosmosBackdrop.js';
import { createGalacticVortex } from './scenes/galacticVortex.js';
import { createCrystalTree } from './scenes/crystalTree.js';
import { createLightRibbons } from './scenes/lightRibbons.js';
import { createCelestialOrb } from './scenes/celestialOrb.js';
import { createWishComet } from './scenes/wishComet.js';
import { createCosmicSymphony } from './audio/cosmicSymphony.js';
import { createStudioUi } from './ui/studioUi.js';

// ============================================================================
// 1. 电影级 60fps 渲染器与光学后期管线（100% 完整保留原片 32 帧 15s 史诗运镜 + 终极交互升级）
// ============================================================================
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  preserveDrawingBuffer: true, // 支持一键高清 PNG 星空留影
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#000000');

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / Math.max(window.innerHeight, 1), 0.1, 160);
camera.position.set(0, 0.0, 8.8);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.50,
  0.42,
  0.56
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

const CinemaLensShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0.0 },
    uAspect: { value: window.innerWidth / Math.max(window.innerHeight, 1) },
    uAnamorphic: { value: 0.24 },
    uAnamorphicTint: { value: new THREE.Color('#93c5fd') },
    uLensHalo: { value: 0.0 },
    uShockBandOffset: { value: 0.0 },
    uShockBandUpper: { value: 0.0 },
    uShockBandLower: { value: 0.0 },
    uCornerPrism: { value: 0.0 },
    uAberration: { value: 0.0012 },
    uBlackFade: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uAspect;
    uniform float uAnamorphic;
    uniform vec3 uAnamorphicTint;
    uniform float uLensHalo;
    uniform float uShockBandOffset;
    uniform float uShockBandUpper;
    uniform float uShockBandLower;
    uniform float uCornerPrism;
    uniform float uAberration;
    uniform float uBlackFade;
    varying vec2 vUv;

    float filmHash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    vec3 extractHot(vec2 uv) {
      vec3 c = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb;
      float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
      return c * smoothstep(0.76, 1.18, luma);
    }

    vec3 spectralColor(float t) {
      // 高定光学水晶色散光谱（皇家宝蓝 -> 冰晶青 -> 钻白 -> 薰衣草紫 -> 玫瑰香槟，彻底淘汰泥泞暗绿棕圈！）
      vec3 c1 = vec3(0.30, 0.34, 0.96);
      vec3 c2 = vec3(0.32, 0.82, 1.00);
      vec3 c3 = vec3(0.92, 0.95, 1.00);
      vec3 c4 = vec3(0.76, 0.56, 0.98);
      vec3 c5 = vec3(1.00, 0.78, 0.62);
      if (t < 0.25) return mix(c1, c2, t * 4.0);
      if (t < 0.50) return mix(c2, c3, (t - 0.25) * 4.0);
      if (t < 0.75) return mix(c3, c4, (t - 0.50) * 4.0);
      return mix(c4, c5, (t - 0.75) * 4.0);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);

      vec2 offset = centered * r2 * uAberration * 2.6;
      float cr = texture2D(tDiffuse, vUv + offset).r;
      float cg = texture2D(tDiffuse, vUv).g;
      float cb = texture2D(tDiffuse, vUv - offset * 0.9).b;
      vec3 col = vec3(cr, cg, cb);

      // 4.0 跨代升级：IMAX 物理级水平变形镜头银蓝/香槟光丝眩光（仅在高光星核与钻石火彩上折射，暗部纯黑丝绒！）
      if (uAnamorphic > 0.004) {
        vec3 streak = vec3(0.0);
        streak += (extractHot(vUv + vec2(0.012, 0.0)) + extractHot(vUv - vec2(0.012, 0.0))) * 0.30;
        streak += (extractHot(vUv + vec2(0.028, 0.0)) + extractHot(vUv - vec2(0.028, 0.0))) * 0.23;
        streak += (extractHot(vUv + vec2(0.052, 0.0)) + extractHot(vUv - vec2(0.052, 0.0))) * 0.17;
        streak += (extractHot(vUv + vec2(0.088, 0.0)) + extractHot(vUv - vec2(0.088, 0.0))) * 0.12;
        streak += (extractHot(vUv + vec2(0.138, 0.0)) + extractHot(vUv - vec2(0.138, 0.0))) * 0.08;
        streak += (extractHot(vUv + vec2(0.205, 0.0)) + extractHot(vUv - vec2(0.205, 0.0))) * 0.045;
        vec3 anamCol = mix(streak, streak * uAnamorphicTint * 1.25, 0.62);
        col += anamCol * uAnamorphic;
      }

      if (uLensHalo > 0.002) {
        vec2 metric = vec2(centered.x * uAspect, centered.y);
        float dist = length(metric);
        float ringBand = (dist - 0.66) / 0.11;
        if (ringBand > -0.2 && ringBand < 1.2) {
          float env = exp(-pow((ringBand - 0.5) * 3.1, 2.0));
          float innerSheen = exp(-pow((ringBand - 0.28) * 6.5, 2.0)) * 0.42;
          float sideMask = smoothstep(0.18, 0.52, abs(centered.x));
          col += spectralColor(clamp(ringBand, 0.0, 1.0)) * (env + innerSheen) * sideMask * uLensHalo * 0.24;
        }
      }

      // 2.2 升级：棱镜幻彩弧形双层冲击波（冰青外缘 -> 炽钻白核心 -> 蔷薇紫晶内晕，彻底告别灰白呆板横带！）
      float edgeAtten = 0.56 + 0.44 * exp(-centered.x * centered.x * 4.5);
      float curveShift = centered.x * centered.x * 0.055;
      float shimmerX = 0.85 + 0.15 * sin(centered.x * 26.0);
      if (uShockBandUpper > 0.002) {
        float yUp = 0.50 + uShockBandOffset - curveShift;
        float coreUp = exp(-pow((vUv.y - yUp) * 62.0, 2.0));
        float cyanFringe = exp(-pow((vUv.y - (yUp + 0.011)) * 28.0, 2.0)) * 0.52;
        float roseFringe = exp(-pow((vUv.y - (yUp - 0.012)) * 24.0, 2.0)) * 0.46;
        vec3 upWave =
          vec3(1.0, 0.99, 1.0) * coreUp * 0.96 +
          vec3(0.32, 0.84, 1.0) * cyanFringe +
          vec3(0.84, 0.52, 1.0) * roseFringe;
        col += upWave * edgeAtten * shimmerX * uShockBandUpper * 0.62;
      }
      if (uShockBandLower > 0.002) {
        float yDn = 0.50 - uShockBandOffset + curveShift;
        float coreDn = exp(-pow((vUv.y - yDn) * 56.0, 2.0));
        float cyanFringe = exp(-pow((vUv.y - (yDn - 0.012)) * 26.0, 2.0)) * 0.54;
        float roseFringe = exp(-pow((vUv.y - (yDn + 0.012)) * 24.0, 2.0)) * 0.48;
        vec3 dnWave =
          vec3(1.0, 0.99, 1.0) * coreDn * 0.98 +
          vec3(0.34, 0.84, 1.0) * cyanFringe +
          vec3(0.92, 0.50, 0.94) * roseFringe;
        col += dnWave * edgeAtten * shimmerX * uShockBandLower * 0.64;
      }

      if (uCornerPrism > 0.002) {
        vec2 cornerVec = vec2((vUv.x - 1.05) * uAspect, vUv.y - 0.88);
        float cd = length(cornerVec);
        float cBand = (cd - 0.16) / 0.045;
        if (cBand > -0.15 && cBand < 1.15) {
          float cEnv = exp(-pow((cBand - 0.5) * 3.2, 2.0));
          col += spectralColor(1.0 - clamp(cBand, 0.0, 1.0)) * cEnv * uCornerPrism * 0.14;
        }
      }

      // 电影胶片微粒防色带抖动 + 柔美暗角收边
      float grain = (filmHash(vUv * 920.0 + fract(uTime) * 37.0) - 0.5) * 0.010;
      col = max(col + grain, 0.0);
      col *= clamp(1.0 - r2 * 0.22, 0.0, 1.0);
      col *= (1.0 - clamp(uBlackFade, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
const lensPass = new ShaderPass(CinemaLensShader);
composer.addPass(lensPass);

// ============================================================================
// 2. 七大摄影级子场景与实时高定光谱流转引擎
// ============================================================================
const starTex = createPinpointStarTexture(128);
const glintTex = createDiamondGlintTexture(256);
const streakTex = createAnamorphicStreakTexture(512, 128);
const sunburstTex = createSunburstTexture(512);
const nebulaTex = createSilkNebulaTexture(256);

const bigBang = createBigBangIntro({ starTex, glintTex, streakTex, nebulaTex });
const backdrop = createCosmosBackdrop({ starTex, glintTex, nebulaTex });
const vortex = createGalacticVortex({ starTex, glintTex, streakTex, nebulaTex });
const tree = createCrystalTree({ starTex, glintTex });
const ribbons = createLightRibbons({ starTex, glintTex, streakTex, sunburstTex });
const orb = createCelestialOrb({ starTex, sunburstTex });
const wishComet = createWishComet({ starTex, glintTex, streakTex });
const symphony = createCosmicSymphony();

scene.add(
  bigBang.group,
  backdrop.group,
  vortex.group,
  tree.group,
  ribbons.group,
  orb.group,
  wishComet.group
);

// 液态星光平滑调色板（切换四大光谱时像流体星光一样丝滑过渡）
const PALETTE_KEYS = [
  'skyA', 'skyB', 'aurora',
  'canopyDeep', 'canopyMid', 'canopyEdge',
  'ribbonWarm', 'ribbonCool',
  'orbVoid', 'orbBlue', 'orbViolet', 'orbPeach',
  'sunburstA', 'sunburstB', 'floorTint', 'wishTint',
];

function makePaletteState(themeId) {
  const src = THEMES[themeId] || THEMES.opal;
  const out = {};
  for (const k of PALETTE_KEYS) out[k] = new THREE.Color(src[k]);
  return out;
}

let targetThemeKey = CONFIG.themeKey;
const currentPalette = makePaletteState(targetThemeKey);
const targetPalette = makePaletteState(targetThemeKey);

function applyAllPalettes() {
  const isOpal = targetThemeKey === 'opal';
  backdrop.applyPalette(currentPalette);
  vortex.applyPalette(currentPalette);
  tree.applyPalette(currentPalette, isOpal);
  ribbons.applyPalette(currentPalette);
  orb.applyPalette(currentPalette);
  wishComet.setTintColor(currentPalette.wishTint);
  lensPass.uniforms.uAnamorphicTint.value.copy(currentPalette.canopyEdge);
}

applyAllPalettes();

function setTheme(themeId) {
  if (!THEMES[themeId]) return;
  targetThemeKey = themeId;
  const src = THEMES[themeId];
  for (const k of PALETTE_KEYS) targetPalette[k].set(src[k]);
  // 若在定格截图模式 (?t=...) 下立即同步颜色
  if (CONFIG.fixedTime !== null) {
    for (const k of PALETTE_KEYS) currentPalette[k].copy(targetPalette[k]);
    applyAllPalettes();
  }
}

// ============================================================================
// 3. 1:1 原片 32 帧真实一镜到底样条运镜 + 定格后 360° 自由环游与智能推近星云天球
// ============================================================================
const SPLINE_NODES = [
  { t: 0.00,  pos: [0.0,  0.00,  8.80], look: [0.0, 0.00, 0.0], roll:  0.00, fov: 48 },
  { t: 2.48,  pos: [0.0,  0.02,  8.60], look: [0.0, 0.00, 0.0], roll:  0.00, fov: 50 },
  { t: 3.48,  pos: [0.0,  0.24,  9.00], look: [0.0, 0.06, 0.0], roll:  0.00, fov: 49 },
  { t: 4.25,  pos: [0.0,  0.34,  8.90], look: [0.0, 0.12, 0.0], roll:  0.00, fov: 48 },
  { t: 5.45,  pos: [-1.4, 2.25,  7.55], look: [0.0, 0.06, 0.0], roll: -0.45, fov: 47 },
  { t: 6.46,  pos: [0.25, 6.85,  5.45], look: [0.0, 0.28, 0.0], roll: -0.10, fov: 46 },
  { t: 7.05,  pos: [0.10, 3.15,  6.75], look: [0.0, 0.90, 0.0], roll: -0.02, fov: 48 },
  { t: 7.65,  pos: [0.0,  1.05,  6.35], look: [0.0, 1.80, 0.0], roll:  0.00, fov: 51 },
  { t: 8.46,  pos: [0.0,  0.84,  4.32], look: [0.0, 3.45, 0.0], roll:  0.04, fov: 54 },
  { t: 9.65,  pos: [0.16, 1.18,  4.18], look: [0.0, 3.72, 0.0], roll:  0.03, fov: 52 },
  { t: 10.52, pos: [0.0,  5.85,  3.35], look: [0.0, 6.72, 0.0], roll:  0.00, fov: 48 },
  { t: 11.48, pos: [0.0,  6.52,  2.26], look: [0.0, 7.08, 0.0], roll:  0.00, fov: 48 },
  { t: 12.10, pos: [0.0,  6.42,  2.66], look: [0.0, 7.02, 0.0], roll:  0.00, fov: 48 },
  { t: 12.88, pos: [0.0,  4.58,  5.65], look: [0.0, 5.45, 0.0], roll:  0.00, fov: 47 },
  { t: 14.85, pos: [0.0,  2.02, 10.45], look: [0.0, 3.65, 0.0], roll:  0.00, fov: 46 },
];

const posCurve = new THREE.CatmullRomCurve3(
  SPLINE_NODES.map((n) => new THREE.Vector3(...n.pos)),
  false,
  'centripetal',
  0.5
);
const lookCurve = new THREE.CatmullRomCurve3(
  SPLINE_NODES.map((n) => new THREE.Vector3(...n.look)),
  false,
  'centripetal',
  0.5
);

function timeToU(t) {
  const n = SPLINE_NODES.length;
  if (t <= SPLINE_NODES[0].t) return 0;
  if (t >= SPLINE_NODES[n - 1].t) return 1;
  for (let i = 0; i < n - 1; i++) {
    const t0 = SPLINE_NODES[i].t;
    const t1 = SPLINE_NODES[i + 1].t;
    if (t >= t0 && t <= t1) {
      let local = (t - t0) / (t1 - t0);
      // 终段拉远 (12.88s -> 14.85s) 采用 2.5 次平滑缓出：初速与前段 C1 无缝衔接，末速丝滑归零彻底消除硬刹车！
      if (i === n - 2) {
        local = 1.0 - Math.pow(1.0 - local, 2.5);
      }
      return (i + local) / (n - 1);
    }
  }
  return 1;
}

function evalScalar(t, key) {
  const n = SPLINE_NODES.length;
  const u = timeToU(t) * (n - 1);
  const idx = clamp(Math.floor(u), 0, n - 2);
  const f = u - idx;
  const p0 = SPLINE_NODES[Math.max(0, idx - 1)][key];
  const p1 = SPLINE_NODES[idx][key];
  const p2 = SPLINE_NODES[Math.min(n - 1, idx + 1)][key];
  const p3 = SPLINE_NODES[Math.min(n - 1, idx + 2)][key];
  const f2 = f * f;
  const f3 = f2 * f;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * f +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * f2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * f3)
  );
}

// 360° 自由环游与智能推近状态（仅在 14.5s 定格后或定格瞬间模式生效）
const orbit = {
  targetTheta: 0,
  targetPhi: 0,
  targetZoom: 1.0, // 1.0 = 全景标准距离，0.24 = 近赏树顶巨型星云天球，1.42 = 广角银河
  theta: 0,
  phi: 0,
  zoom: 1.0,
  userInteracted: false,
};

function resetOrbit() {
  orbit.targetTheta = 0;
  orbit.targetPhi = 0;
  orbit.targetZoom = 1.0;
  orbit.userInteracted = false;
}

const pointerTarget = { x: 0, y: 0 };
const pointerSmooth = { x: 0, y: 0 };
const forcePreviewUi = new URLSearchParams(window.location.search).get('ui') === '1';
let frozenChapterT = null; // 若用户选择定格某个电影瞬间，保存该时间点并允许 360° 自由环游
let isAutoCruise = false; // 4.0 电影无人自动缓巡模式（360° 无人机慢速环飞赏树！）

let startMs = performance.now();
let prevMs = startMs;
let liveTime = 0;

function isInteractiveNow() {
  if (forcePreviewUi) return true;
  if (CONFIG.fixedTime !== null || CONFIG.loop) return false;
  return frozenChapterT !== null || liveTime >= 14.4;
}

// ============================================================================
// 4. 丝滑 360° 拖拽环游 + 滚轮/双指缩放 + 轻触夜空放飞许愿星 + 双击回正
// ============================================================================
let dragPointerId = null;
let dragStartX = 0;
let dragStartY = 0;
let dragLastX = 0;
let dragLastY = 0;
let dragMoved = 0;
let holdStartMs = 0;
let lastTrailX = -999;
let lastTrailY = -999;
const activeTouches = new Map();
let lastPinchDist = null;

function handleWishImpact(count, isGrand = false) {
  ui.setWishCount(count);
  ui.pulseCardOrnament?.();
  symphony.playWishImpact();
  if (isGrand) {
    ui.showToast('✦ 双螺旋超新星星愿已点亮银河', 2200);
  }
}

function triggerScenicWish() {
  if (liveTime < 14.2 && frozenChapterT === null && CONFIG.fixedTime === null) return;
  wishComet.launchScenic(handleWishImpact);
  symphony.playWishLaunch();
  ui.showToast('✦ 许愿星已划破星河飞向星云天球', 2000);
}

function triggerMeteorShower() {
  if (liveTime < 14.2 && frozenChapterT === null && CONFIG.fixedTime === null) return;
  wishComet.launchMeteorShower(handleWishImpact);
  symphony.playMeteorShower();
  ui.showToast('✦ 漫天星河流星雨盛典已绽放！', 2600);
}

function setAutoCruise(next) {
  isAutoCruise = Boolean(next);
  if (isAutoCruise) {
    orbit.userInteracted = true;
    ui.showToast('✦ 已开启 360° 电影自动缓巡 · 拖拽屏幕可随时接管视角', 2600);
  } else {
    resetOrbit();
    ui.showToast('✦ 已退出自动缓巡并回到黄金构图', 1800);
  }
  ui.setCruiseActive?.(isAutoCruise);
}

canvas.addEventListener('pointerdown', (e) => {
  if (!isInteractiveNow() || ui.isModalOpen()) return;
  activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (activeTouches.size === 1) {
    dragPointerId = e.pointerId;
    dragStartX = dragLastX = e.clientX;
    dragStartY = dragLastY = e.clientY;
    dragMoved = 0;
    holdStartMs = performance.now();
    canvas.setPointerCapture?.(e.pointerId);
    document.body.classList.add('is-dragging');
  } else {
    dragPointerId = null;
    holdStartMs = 0;
    wishComet.setChargeState(false);
    const pts = [...activeTouches.values()];
    lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }
});

window.addEventListener('pointermove', (e) => {
  pointerTarget.x = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
  pointerTarget.y = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;

  if (activeTouches.has(e.pointerId)) {
    activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }

  if (activeTouches.size === 2 && isInteractiveNow()) {
    const pts = [...activeTouches.values()];
    const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    if (lastPinchDist && dist > 10) {
      const ratio = lastPinchDist / dist;
      orbit.targetZoom = clamp(orbit.targetZoom * ratio, 0.24, 1.42);
      orbit.userInteracted = true;
    }
    lastPinchDist = dist;
    return;
  }

  if (dragPointerId !== e.pointerId || !isInteractiveNow()) {
    // 2.0 升级：全景定格后轻移鼠标，指尖洒下极细腻 3D 仙女微光星尘拖尾！
    if (
      dragPointerId === null &&
      isInteractiveNow() &&
      frozenChapterT === null &&
      !ui.isModalOpen() &&
      e.pointerType !== 'touch' &&
      Math.hypot(e.clientX - lastTrailX, e.clientY - lastTrailY) > 16
    ) {
      lastTrailX = e.clientX;
      lastTrailY = e.clientY;
      wishComet.emitCursorStar(e.clientX, e.clientY, camera, 2);
    }
    return;
  }
  const dx = e.clientX - dragLastX;
  const dy = e.clientY - dragLastY;
  dragLastX = e.clientX;
  dragLastY = e.clientY;
  dragMoved += Math.hypot(dx, dy);

  if (dragMoved > 5) {
    holdStartMs = 0;
    wishComet.setChargeState(false);
    if (isAutoCruise) {
      isAutoCruise = false;
      ui.setCruiseActive?.(false);
    }
    orbit.userInteracted = true;
    orbit.targetTheta -= dx * 0.0068;
    orbit.targetPhi = clamp(orbit.targetPhi + dy * 0.0046, -0.34, 0.92);
  }
});

function finishPointer(e) {
  activeTouches.delete(e.pointerId);
  if (activeTouches.size < 2) lastPinchDist = null;
  if (dragPointerId !== e.pointerId) return;

  const heldSec = holdStartMs > 0 ? (performance.now() - holdStartMs) / 1000 : 0;
  holdStartMs = 0;
  wishComet.setChargeState(false);

  dragPointerId = null;
  document.body.classList.remove('is-dragging');
  canvas.releasePointerCapture?.(e.pointerId);

  // 短轻触放飞单颗许愿彗星；长按夜空 0.36s+ 松手释放「双螺旋皇家超新星许愿」！
  if (dragMoved < 7 && isInteractiveNow() && frozenChapterT === null && !ui.isModalOpen()) {
    if (heldSec >= 0.36) {
      wishComet.launchGrandFromClient(e.clientX, e.clientY, camera, handleWishImpact);
    } else {
      wishComet.launchFromClient(e.clientX, e.clientY, camera, handleWishImpact);
    }
    symphony.playWishLaunch();
  }
}

window.addEventListener('pointerup', finishPointer);
window.addEventListener('pointercancel', finishPointer);

canvas.addEventListener(
  'wheel',
  (e) => {
    if (!isInteractiveNow() || ui.isModalOpen()) return;
    e.preventDefault();
    const factor = Math.exp(e.deltaY * 0.00085);
    orbit.targetZoom = clamp(orbit.targetZoom * factor, 0.24, 1.42);
    orbit.userInteracted = true;
  },
  { passive: false }
);

canvas.addEventListener('dblclick', () => {
  if (!isInteractiveNow()) return;
  if (isAutoCruise) {
    isAutoCruise = false;
    ui.setCruiseActive?.(false);
  }
  resetOrbit();
  ui.showToast('✦ 视角已丝滑回正', 1500);
});

// ============================================================================
// 5. 高定极简 UI 与高清截图 / 15 秒电影级 WebM 录制器
// ============================================================================
let mediaRecorder = null;
let recordStopTimer = null;
let recordEndAt = 0;

function takeSnapshot() {
  composer.render();
  const link = document.createElement('a');
  link.download = `cosmic-crystal-christmas-tree-${targetThemeKey}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function startRecording() {
  if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
    ui.showToast('当前浏览器不支持原生录制，可改用 📷 高清留影');
    return;
  }
  if (mediaRecorder && mediaRecorder.state === 'recording') {
    mediaRecorder.stop();
    return;
  }
  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const stream = canvas.captureStream(30);
  const chunks = [];
  mediaRecorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_500_000 });
  mediaRecorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };
  mediaRecorder.onstop = () => {
    clearTimeout(recordStopTimer);
    ui.setRecording(false);
    const blob = new Blob(chunks, { type: 'video/webm' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cosmic-crystal-christmas-tree-${targetThemeKey}.webm`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    ui.showToast('🎬 15 秒电影级大片已导出保存');
  };

  // 从 00:00.0 奇点大爆炸开始干净录制完整 15.6 秒大片！
  frozenChapterT = null;
  CONFIG.fixedTime = null;
  resetOrbit();
  cardShiftSmooth = 0;
  portraitLiftSmooth = 0;
  symphony.resetCues();
  startMs = performance.now();
  liveTime = 0;

  const totalSec = 15.6;
  recordEndAt = performance.now() + totalSec * 1000;
  mediaRecorder.start();
  ui.setRecording(true, totalSec);
  recordStopTimer = setTimeout(() => {
    if (mediaRecorder && mediaRecorder.state === 'recording') mediaRecorder.stop();
  }, totalSec * 1000);
}

const ui = createStudioUi({
  onWish: triggerScenicWish,
  onShower: triggerMeteorShower,
  onToggleCruise: () => setAutoCruise(!isAutoCruise),
  onSelectTheme: setTheme,
  onJumpChapter: (ch) => {
    CONFIG.fixedTime = null;
    if (isAutoCruise) {
      isAutoCruise = false;
      ui.setCruiseActive?.(false);
    }
    resetOrbit();
    if (ch.freeze) {
      frozenChapterT = ch.t;
    } else {
      frozenChapterT = null;
      startMs = performance.now() - ch.t * 1000;
      liveTime = ch.t;
    }
  },
  onResumeLive: () => {
    frozenChapterT = null;
    if (isAutoCruise) {
      isAutoCruise = false;
      ui.setCruiseActive?.(false);
    }
    resetOrbit();
    startMs = performance.now() - 14.5 * 1000;
    liveTime = 14.5;
  },
  onToggleAudio: () => symphony.toggle(),
  onSnapshot: takeSnapshot,
  onRecord: startRecording,
  onReplay: () => {
    frozenChapterT = null;
    CONFIG.fixedTime = null;
    if (isAutoCruise) {
      isAutoCruise = false;
      ui.setCruiseActive?.(false);
    }
    resetOrbit();
    cardShiftSmooth = 0;
    portraitLiftSmooth = 0;
    wishComet.clearLanterns();
    symphony.resetCues();
    startMs = performance.now();
    liveTime = 0;
  },
  onCleanChange: () => {},
});

// ============================================================================
// 6. 相机融合与逐帧主循环
// ============================================================================
const tmpCamPos = new THREE.Vector3();
const tmpLookAt = new THREE.Vector3();
let cardShiftSmooth = 0;
let portraitLiftSmooth = 0;

function sampleCamera(sceneT, clockT, dt) {
  const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
  const isWideDesktop = aspect >= 1.15;
  const portraitZScale = aspect < 1.0 ? clamp(1.42 / Math.max(aspect, 0.48), 1.2, 1.78) : 1.0;

  const u = timeToU(sceneT);
  posCurve.getPoint(u, tmpCamPos);
  lookCurve.getPoint(u, tmpLookAt);
  tmpCamPos.z *= portraitZScale;

  // 平滑阻尼更新 360° 自由轨道与 4.0 电影自动缓巡无人航拍曲线
  const safeDt = Math.max(dt, 0.016);
  if (isAutoCruise && frozenChapterT === null && sceneT >= 14.35) {
    orbit.targetTheta += safeDt * 0.22;
    orbit.targetPhi = 0.06 + Math.sin(clockT * 0.22) * 0.16;
    orbit.targetZoom = 0.88 + 0.18 * Math.sin(clockT * 0.17);
  }
  const damp = 1.0 - Math.exp(-safeDt * 7.5);
  orbit.theta += (orbit.targetTheta - orbit.theta) * damp;
  orbit.phi += (orbit.targetPhi - orbit.phi) * damp;
  orbit.zoom += (orbit.targetZoom - orbit.zoom) * damp;

  const holdWeight =
    frozenChapterT !== null || forcePreviewUi
      ? 1.0
      : CONFIG.fixedTime !== null
        ? 0.0
        : smootherstep(14.35, 15.65, sceneT);

  // 将右侧贺卡构图微左偏直接融进 12.70s~14.80s 的拉远轨迹（五阶 smootherstep，首尾零速度零加速度，彻底杜绝停顿后再左拽的卡断感！）
  const isRecordingNow = Boolean(mediaRecorder && mediaRecorder.state === 'recording');
  const allowCardFraming =
    !isRecordingNow &&
    !CONFIG.loop &&
    (CONFIG.fixedTime === null || forcePreviewUi) &&
    frozenChapterT === null &&
    !orbit.userInteracted &&
    ui.isCardVisible();

  const cardGlide = forcePreviewUi ? 1.0 : smootherstep(12.70, 14.80, sceneT);
  const desiredShift = allowCardFraming && isWideDesktop ? 1.15 * cardGlide : 0.0;
  const desiredPortraitLift = allowCardFraming && aspect < 1.0 ? cardGlide : 0.0;

  if (forcePreviewUi) {
    cardShiftSmooth = desiredShift;
    portraitLiftSmooth = desiredPortraitLift;
  } else {
    // 播放拉远期间与 12.88s~14.85s 镜头弧线精准同步，用户交互切换贺卡时以温柔阻尼过渡
    const shiftDamp = 1.0 - Math.exp(-safeDt * 4.8);
    cardShiftSmooth += (desiredShift - cardShiftSmooth) * shiftDamp;
    portraitLiftSmooth += (desiredPortraitLift - portraitLiftSmooth) * shiftDamp;
  }

  if (holdWeight > 0.001) {
    // 若在定格全景树时用滚轮拉近，焦点智能平滑上移至树顶星云天球 (y=7.24)！
    const orbFocusMix =
      frozenChapterT === null ? smoothstep(0.62, 0.28, orbit.zoom) : 0.0;
    const baseLookY = lerp(tmpLookAt.y, 7.24, orbFocusMix);
    tmpLookAt.set(0, baseLookY, 0);

    // 将样条终点向量转换为球坐标，再叠加 360° 轨道旋转与缩放
    const offset = tmpCamPos.clone().sub(tmpLookAt);
    const baseRadius = Math.max(offset.length(), 2.0);
    const baseTheta = Math.atan2(offset.x, offset.z);
    const basePhi = Math.asin(clamp(offset.y / baseRadius, -0.95, 0.95));

    const r = baseRadius * lerp(1.0, orbit.zoom, holdWeight);
    const th = baseTheta + orbit.theta * holdWeight;
    const ph = clamp(basePhi + orbit.phi * holdWeight, -0.45, 1.25);

    tmpCamPos.set(
      tmpLookAt.x + r * Math.cos(ph) * Math.sin(th),
      tmpLookAt.y + r * Math.sin(ph),
      tmpLookAt.z + r * Math.cos(ph) * Math.cos(th)
    );

    // 呼吸微晃 + 轻盈鼠标 3D 视差微倾（从 14.35s 起以零初速丝滑淡入，帧率无关阻尼）
    const idleT = Math.max(0, clockT - 14.35);
    const ptrDamp = 1.0 - Math.exp(-safeDt * 2.4);
    pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * ptrDamp;
    pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * ptrDamp;
    const parallaxW = holdWeight * (orbit.userInteracted ? 0.35 : 1.0);

    tmpCamPos.x += Math.sin(idleT * 0.28) * 0.11 * holdWeight + pointerSmooth.x * 0.42 * parallaxW;
    tmpCamPos.y += (1.0 - Math.cos(idleT * 0.24)) * 0.035 * holdWeight - pointerSmooth.y * 0.22 * parallaxW;
  } else {
    pointerSmooth.x = 0;
    pointerSmooth.y = 0;
  }

  // 全程连续无缝叠加桌面贺卡右留白与竖屏抬升，绝不在某一秒突然跳变！
  tmpCamPos.x += cardShiftSmooth;
  tmpLookAt.x += cardShiftSmooth * 0.92;
  tmpCamPos.y -= portraitLiftSmooth * 1.15;
  tmpLookAt.y -= portraitLiftSmooth * 1.45;

  // 4.0 电影感大爆炸冲击波微幅镜头震颤（2.42s ~ 3.05s，克制澎湃的 IMAX 临场感！）
  if (CONFIG.fixedTime === null && sceneT >= 2.40 && sceneT <= 3.12) {
    const shakeEnv = smoothstep(2.40, 2.50, sceneT) * Math.exp(-(sceneT - 2.48) * 5.2);
    const amp = shakeEnv * 0.085;
    tmpCamPos.x += Math.sin(sceneT * 68.0) * amp;
    tmpCamPos.y += Math.cos(sceneT * 54.0) * amp * 0.75;
  }

  return {
    pos: tmpCamPos,
    look: tmpLookAt,
    roll: frozenChapterT !== null && orbit.userInteracted ? 0 : evalScalar(sceneT, 'roll'),
    fov: evalScalar(sceneT, 'fov'),
  };
}

function renderFrame(sceneT, clockT, dt) {
  // 1. 液态星光实时平滑渐变当前调色板
  if (CONFIG.fixedTime === null) {
    const blend = 1.0 - Math.exp(-Math.max(dt, 0.016) * 4.2);
    let dirty = false;
    for (const k of PALETTE_KEYS) {
      const c = currentPalette[k];
      const g = targetPalette[k];
      if (Math.abs(c.r - g.r) + Math.abs(c.g - g.g) + Math.abs(c.b - g.b) > 0.0006) {
        c.lerp(g, blend);
        dirty = true;
      }
    }
    if (dirty) applyAllPalettes();
  }

  // 2. 相机与后期参数（开篇 00:00 即置身绚烂璀璨漫天星河，02:45 大爆炸瞬间全幕星河轰然绽放！）
  const cosmosVis = lerp(0.66, 1.0, smoothstep(2.15, 3.05, sceneT));
  const introSplendor = 1.0 - smoothstep(4.65, 7.20, sceneT);
  const morph = smootherstep(6.75, 8.45, sceneT);
  const cam = sampleCamera(sceneT, clockT, dt);

  if (Math.abs(camera.fov - cam.fov) > 0.02) {
    camera.fov = cam.fov;
    camera.updateProjectionMatrix();
  }
  camera.position.copy(cam.pos);
  camera.up.set(Math.sin(cam.roll), Math.cos(cam.roll), 0).normalize();
  camera.lookAt(cam.look);

  // 3. 更新长按超新星蓄力态与五重宇宙联动波纹
  if (dragPointerId !== null && holdStartMs > 0 && dragMoved < 7 && isInteractiveNow() && frozenChapterT === null) {
    const heldSec = (performance.now() - holdStartMs) / 1000;
    if (heldSec > 0.14) {
      wishComet.setChargeState(true, dragLastX, dragLastY, camera, clamp((heldSec - 0.14) / 0.55, 0, 1));
    }
  }
  const wishFx = wishComet.update(CONFIG.fixedTime !== null ? 0 : dt, clockT, camera);

  const warpBang = smoothstep(2.65, 3.05, sceneT) * (1.0 - smoothstep(3.85, 4.55, sceneT)) * 0.92;
  const warpSpire = smoothstep(7.70, 8.45, sceneT) * (1.0 - smoothstep(9.60, 10.45, sceneT)) * 1.10;
  const warpOrb = smoothstep(10.50, 11.15, sceneT) * (1.0 - smoothstep(11.65, 12.25, sceneT)) * 0.72;
  const warpAmount = Math.max(warpBang, warpSpire, warpOrb);

  const haloBang = smoothstep(2.18, 2.46, sceneT) * (1.0 - smoothstep(4.02, 4.48, sceneT));

  const bandProg = smoothstep(3.02, 3.85, sceneT);
  const shockBandOffset = lerp(0.08, 0.34, bandProg);
  // 上下双弧形冲击波于 03:95 前利落消隐，让 04:15 地平线掠射画面 100% 澄澈震撼！
  const shockBandUpper = smoothstep(3.04, 3.28, sceneT) * (1.0 - smoothstep(3.62, 3.98, sceneT));
  const shockBandLower = smoothstep(3.04, 3.28, sceneT) * (1.0 - smoothstep(3.52, 3.86, sceneT));

  const cornerPrism = smoothstep(8.55, 9.35, sceneT) * (1.0 - smoothstep(9.95, 10.55, sceneT));

  const bangFlash = smoothstep(2.20, 2.50, sceneT) * (1.0 - smoothstep(2.65, 3.15, sceneT));
  const sunFlash = smoothstep(11.75, 12.10, sceneT) * (1.0 - smoothstep(12.25, 12.85, sceneT));
  const audioEnergy = CONFIG.fixedTime !== null ? 0.0 : symphony.getEnergy(dt);
  bloomPass.strength = 0.46 + bangFlash * 0.24 + sunFlash * 0.20 + warpSpire * 0.07 + wishFx.orbImpact * 0.18 + audioEnergy * 0.10;

  lensPass.uniforms.uTime.value = clockT;
  lensPass.uniforms.uAnamorphic.value = 0.16 + bangFlash * 0.26 + sunFlash * 0.28 + wishFx.orbImpact * 0.22 + audioEnergy * 0.10;
  lensPass.uniforms.uLensHalo.value = haloBang;
  lensPass.uniforms.uShockBandOffset.value = shockBandOffset;
  lensPass.uniforms.uShockBandUpper.value = shockBandUpper;
  lensPass.uniforms.uShockBandLower.value = shockBandLower;
  lensPass.uniforms.uCornerPrism.value = cornerPrism;
  lensPass.uniforms.uAberration.value = 0.0012 + warpAmount * 0.0020 + bangFlash * 0.0036 + wishFx.orbImpact * 0.0024;
  lensPass.uniforms.uBlackFade.value =
    CONFIG.fixedTime === null && CONFIG.loop ? easeInOutCubic(rangeProgress(sceneT, 14.72, 15.00)) : 0.0;

  // 定格某一电影瞬间时，时间窗锁定在 sceneT，但粒子与星云仍随 clockT 鲜活呼吸！
  const animT = frozenChapterT !== null ? sceneT : clockT;
  const finaleVis = smoothstep(12.6, 14.35, sceneT);
  bigBang.update(sceneT);
  backdrop.update(animT, warpAmount, cosmosVis, wishFx.orbImpact + audioEnergy * 0.35, finaleVis, introSplendor);
  vortex.update(sceneT, morph, cam.roll, wishFx.floorRippleR, wishFx.floorRippleStrength, audioEnergy);
  tree.update(sceneT, morph, wishFx.treeWaveY, wishFx.treeWaveStrength, audioEnergy);
  ribbons.update(sceneT, morph, wishFx.treeWaveY, wishFx.treeWaveStrength);
  orb.update(sceneT, morph, wishFx.orbImpact, audioEnergy);

  composer.render();

  // 4. 音频剧情同步与零干扰 UI 状态切换
  if (CONFIG.fixedTime === null && frozenChapterT === null) {
    symphony.update(sceneT);
  }

  const interactiveStage = isInteractiveNow();
  document.body.classList.toggle('is-interactive', interactiveStage);

  const isRecording = Boolean(mediaRecorder && mediaRecorder.state === 'recording');
  if (isRecording) {
    ui.setRecording(true, (recordEndAt - performance.now()) / 1000);
  }

  ui.updateVisibility({
    t: sceneT,
    isInteractiveStage: interactiveStage && !isRecording,
    cardReceded: orbit.userInteracted || frozenChapterT !== null || orbit.zoom < 0.78,
    hideAllForFixed: (CONFIG.fixedTime !== null && !forcePreviewUi) || CONFIG.loop,
  });
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - prevMs) / 1000, 0.08);
  prevMs = now;

  let sceneT;
  let clockT;
  if (CONFIG.fixedTime !== null) {
    sceneT = CONFIG.fixedTime;
    clockT = CONFIG.fixedTime;
  } else {
    clockT = (now - startMs) / 1000;
    if (CONFIG.loop) {
      clockT = clockT % CONFIG.loopDuration;
    }
    liveTime = clockT;
    sceneT = frozenChapterT !== null ? frozenChapterT : clockT;
  }

  renderFrame(sceneT, clockT, dt);
}

// 供调试与自动化验证快速激发许愿与漫天流星雨特效
window.__COSMOS_SIMULATE_WISH__ = () => {
  wishComet.launchScenic(handleWishImpact);
};
window.__COSMOS_SHOWER__ = () => {
  wishComet.launchMeteorShower(handleWishImpact);
};

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = Math.max(window.innerHeight, 1);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(w, h);
  composer.setSize(w, h);
  lensPass.uniforms.uAspect.value = w / h;

  bigBang.onResize(w, h);
  backdrop.onResize(w, h);
  vortex.onResize(w, h);
  tree.onResize();
  ribbons.onResize();
  orb.onResize();
  wishComet.onResize();
});

requestAnimationFrame(animate);
