import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

import { CONFIG } from './config.js';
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

// ============================================================================
// 1. 电影级 60fps 渲染器与光学后期管线（1:1 逐帧对齐抖音原片全部 32 帧 15.0s 时间轴）
// ============================================================================
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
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
  0.50, // strength
  0.42, // radius
  0.56  // threshold
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

/**
 * 1:1 原片镜头光学色散与宇宙大爆炸水平双波后期：
 * - 00:02.2 ~ 00:04.4 (step_75_shot_8~11): 宇宙大爆炸触发左右广角圆形彩虹光谱色散晕环！
 * - 00:03.1 ~ 00:04.5 (step_75_shot_10~11): 大爆炸后上下对称扩散的宽柔冰蓝紫水平冲击波光带（下波出画、上波悬停于 82% 高度渐隐）！
 * - 00:08.5 ~ 00:10.4 (step_77_shot_10~11): 尖塔斜掠高潮时右上角柔和圆形彩虹棱镜炫光！
 * - 00:14.72 ~ 00:15.00: 仅在循环尾端 0.28s 轻柔淡黑，无缝衔接 00:00.00 纯黑奇点开场！
 */
const CinemaLensShader = {
  uniforms: {
    tDiffuse: { value: null },
    uAspect: { value: window.innerWidth / Math.max(window.innerHeight, 1) },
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
    uniform float uAspect;
    uniform float uLensHalo;
    uniform float uShockBandOffset;
    uniform float uShockBandUpper;
    uniform float uShockBandLower;
    uniform float uCornerPrism;
    uniform float uAberration;
    uniform float uBlackFade;
    varying vec2 vUv;

    vec3 spectralColor(float t) {
      vec3 c1 = vec3(0.32, 0.24, 0.90);
      vec3 c2 = vec3(0.16, 0.76, 0.94);
      vec3 c3 = vec3(0.28, 0.90, 0.52);
      vec3 c4 = vec3(0.98, 0.82, 0.24);
      vec3 c5 = vec3(0.95, 0.28, 0.24);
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

      // 00:02.2 ~ 00:04.4 广角圆形彩虹光谱色散晕环（step_75_shot_8~11）
      if (uLensHalo > 0.002) {
        vec2 metric = vec2(centered.x * uAspect, centered.y);
        float dist = length(metric);
        float ringBand = (dist - 0.62) / 0.19;
        if (ringBand > -0.15 && ringBand < 1.15) {
          float env = exp(-pow((ringBand - 0.5) * 2.55, 2.0));
          float sideMask = smoothstep(0.16, 0.54, abs(centered.x));
          col += spectralColor(clamp(ringBand, 0.0, 1.0)) * env * sideMask * uLensHalo * 0.30;
        }
      }

      // 00:03.1 ~ 00:04.5 大爆炸后上下扩散的水平双冲击波光带（1:1 复刻 step_75_shot_10 & shot_11！）
      if (uShockBandUpper > 0.002) {
        float yUp = 0.50 + uShockBandOffset;
        float coreUp = exp(-pow((vUv.y - yUp) * 30.0, 2.0));
        float mistUp = exp(-pow((vUv.y - yUp) * 10.0, 2.0)) * 0.46;
        col += vec3(0.72, 0.78, 0.99) * (coreUp + mistUp) * uShockBandUpper * 0.58;
      }
      if (uShockBandLower > 0.002) {
        float yDn = 0.50 - uShockBandOffset;
        float coreDn = exp(-pow((vUv.y - yDn) * 26.0, 2.0));
        float mistDn = exp(-pow((vUv.y - yDn) * 9.5, 2.0)) * 0.48;
        col += vec3(0.75, 0.80, 1.0) * (coreDn + mistDn) * uShockBandLower * 0.64;
      }

      // 00:08.5 ~ 00:10.4 右上角圆形彩虹棱镜炫光（step_77_shot_10~11）
      if (uCornerPrism > 0.002) {
        vec2 cornerVec = vec2((vUv.x - 1.04) * uAspect, vUv.y - 0.86);
        float cd = length(cornerVec);
        float cBand = (cd - 0.17) / 0.07;
        if (cBand > -0.1 && cBand < 1.1) {
          float cEnv = exp(-pow((cBand - 0.5) * 2.6, 2.0));
          col += spectralColor(1.0 - clamp(cBand, 0.0, 1.0)) * cEnv * uCornerPrism * 0.22;
        }
      }

      col *= clamp(1.0 - r2 * 0.22, 0.0, 1.0);
      col *= (1.0 - clamp(uBlackFade, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
const lensPass = new ShaderPass(CinemaLensShader);
composer.addPass(lensPass);

// ============================================================================
// 2. 六大原片摄影级子场景组装（含真实 00:00~00:03.6 奇点电弧宇宙大爆炸开场！）
// ============================================================================
const starTex = createPinpointStarTexture(128);
const glintTex = createDiamondGlintTexture(256);
const streakTex = createAnamorphicStreakTexture(512, 128);
const sunburstTex = createSunburstTexture(512);
const nebulaTex = createSilkNebulaTexture(256);

const bigBang = createBigBangIntro({ starTex, streakTex });
const backdrop = createCosmosBackdrop({ starTex, glintTex, nebulaTex });
const vortex = createGalacticVortex({ starTex, glintTex, streakTex });
const tree = createCrystalTree({ starTex, glintTex });
const ribbons = createLightRibbons({ starTex, glintTex, streakTex, sunburstTex });
const orb = createCelestialOrb({ starTex, sunburstTex });

scene.add(bigBang.group, backdrop.group, vortex.group, tree.group, ribbons.group, orb.group);

// ============================================================================
// 3. 1:1 严格对齐抖音原片全部 32 帧 (00:00.0 ~ 00:15.0) 的一镜到底连续运镜样条！
//    00:00.0~00:01.2 纯黑奇点星火 -> 00:01.3~00:02.2 紫白分叉电弧闪电球 ->
//    00:02.48 毛刺星爆冲击波+彩虹晕环 -> 00:02.97 360° 大爆炸星海爆射 ->
//    00:03.48 上下双水平冲击波 -> 00:04.00 银盘地平线掠射 ->
//    00:05.45 倾斜26°螺旋星河 -> 00:06.46 俯瞰双环与中心冰晶尖塔 ->
//    00:06.93~00:07.56 镜头压低同时尖塔从内环拔地拉起成双曲漏斗 ->
//    00:08.46~00:10.14 埃菲尔水晶尖塔冲顶与居中斜掠极光光刃 ->
//    00:10.48 星环率先凝于树尖 -> 00:11.09~00:11.52 巨型透明星云天球成型胀满半屏 ->
//    00:12.09 满屏360°太阳神光爆发 -> 00:12.6~00:15.0 史诗拉远揭示完整七层银钻圣诞树全景！
// ============================================================================
const SPLINE_NODES = [
  { t: 0.00,  pos: [0.0,  0.00,  8.80], look: [0.0, 0.00, 0.0], roll:  0.00, fov: 48 }, // shot_1 (00:00.0 纯黑奇点)
  { t: 2.48,  pos: [0.0,  0.02,  8.60], look: [0.0, 0.00, 0.0], roll:  0.00, fov: 50 }, // shot_8 (00:02.48 毛刺星爆冲击波)
  { t: 3.48,  pos: [0.0,  0.24,  9.00], look: [0.0, 0.06, 0.0], roll:  0.00, fov: 49 }, // shot_10 (00:03.48 上下双水平冲击波)
  { t: 4.25,  pos: [0.0,  0.34,  8.90], look: [0.0, 0.12, 0.0], roll:  0.00, fov: 48 }, // shot_11 (00:04.0~4.5 银盘地平线)
  { t: 5.45,  pos: [-1.4, 2.25,  7.55], look: [0.0, 0.06, 0.0], roll: -0.45, fov: 47 }, // shot_3 (00:05.45 倾斜螺旋星河)
  { t: 6.46,  pos: [0.25, 6.85,  5.45], look: [0.0, 0.28, 0.0], roll: -0.10, fov: 46 }, // shot_5 (00:06.46 俯瞰双环尖塔)
  { t: 7.05,  pos: [0.10, 3.15,  6.75], look: [0.0, 0.90, 0.0], roll: -0.02, fov: 48 }, // shot_6 (00:06.93 俯角降低尖塔拉高)
  { t: 7.65,  pos: [0.0,  1.05,  6.35], look: [0.0, 1.80, 0.0], roll:  0.00, fov: 51 }, // shot_7 (00:07.56 发光双环拉成水晶漏斗)
  { t: 8.46,  pos: [0.0,  0.84,  4.32], look: [0.0, 3.45, 0.0], roll:  0.04, fov: 54 }, // shot_9 (00:08.46 埃菲尔尖塔直冲画顶)
  { t: 9.65,  pos: [0.16, 1.18,  4.18], look: [0.0, 3.72, 0.0], roll:  0.03, fov: 52 }, // shot_11/s83_1 (00:09.5~10.1 塔尖触顶+斜掠光刃)
  { t: 10.52, pos: [0.0,  5.45,  3.25], look: [0.0, 6.18, 0.0], roll:  0.00, fov: 48 }, // s83_2 (00:10.48 星环率先凝于树尖)
  { t: 11.48, pos: [0.0,  6.06,  2.18], look: [0.0, 6.55, 0.0], roll:  0.00, fov: 48 }, // s83_3~4 (00:11.1~11.5 巨型星云玻璃球填满半屏!)
  { t: 12.10, pos: [0.0,  5.98,  2.58], look: [0.0, 6.48, 0.0], roll:  0.00, fov: 48 }, // s83_5 (00:12.09 满屏360°太阳神光爆发!)
  { t: 12.88, pos: [0.0,  4.30,  5.45], look: [0.0, 5.15, 0.0], roll:  0.00, fov: 47 }, // s83_6~7 (00:12.6~13.1 史诗拉远揭示上层树冠)
  { t: 14.35, pos: [0.0,  1.88, 10.05], look: [0.0, 3.42, 0.0], roll:  0.00, fov: 46 }, // s83_9~10 (00:14.35+ 完整七层银钻圣诞树全景定格!)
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
      return (i + (t - t0) / (t1 - t0)) / (n - 1);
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

const tmpCamPos = new THREE.Vector3();
const tmpLookAt = new THREE.Vector3();
const replayBtn = document.getElementById('replay-btn');

// 定格观赏全景树后的轻盈 3D 鼠标/触控视差微倾（同 pink-crystal-christmas-tree 丝滑手感！）
const pointerTarget = { x: 0, y: 0 };
const pointerSmooth = { x: 0, y: 0 };
window.addEventListener('pointermove', (e) => {
  pointerTarget.x = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
  pointerTarget.y = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
});

function sampleCamera(t) {
  const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
  const portraitZScale = aspect < 1.0 ? clamp(1.42 / Math.max(aspect, 0.48), 1.2, 1.78) : 1.0;
  const u = timeToU(t);
  posCurve.getPoint(u, tmpCamPos);
  lookCurve.getPoint(u, tmpLookAt);
  tmpCamPos.z *= portraitZScale;

  // 14.35s 到达全景神树后，相机永久定格守望整棵树：叠加极轻柔的呼吸微晃 + 鼠标/手指 3D 视差微倾！
  const holdWeight = smoothstep(14.1, 15.4, t);
  if (holdWeight > 0.001) {
    const idleTime = Math.max(0, t - 14.1);
    const interactiveW = CONFIG.fixedTime !== null ? 0 : holdWeight;
    pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * 0.05;
    pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * 0.05;

    tmpCamPos.x += Math.sin(idleTime * 0.32) * 0.14 * holdWeight + pointerSmooth.x * 0.52 * interactiveW;
    tmpCamPos.y += Math.cos(idleTime * 0.25) * 0.06 * holdWeight - pointerSmooth.y * 0.28 * interactiveW;
  }

  return {
    pos: tmpCamPos,
    look: tmpLookAt,
    roll: evalScalar(t, 'roll'),
    fov: evalScalar(t, 'fov'),
  };
}

let startMs = performance.now();

function renderFrame(t) {
  // 00:00.0 ~ 00:02.55 严格纯黑虚空（仅奇点与紫白电弧闪电）；00:02.60 大爆炸瞬间绽放深空宇宙！
  const cosmosVis = smoothstep(2.58, 3.55, t);

  // 00:06.75 ~ 00:08.45 从发光双环中心无缝向上拔起成双曲水晶圣诞树！
  const morph = smootherstep(6.75, 8.45, t);
  const cam = sampleCamera(t);

  if (Math.abs(camera.fov - cam.fov) > 0.02) {
    camera.fov = cam.fov;
    camera.updateProjectionMatrix();
  }
  camera.position.copy(cam.pos);
  camera.up.set(Math.sin(cam.roll), Math.cos(cam.roll), 0).normalize();
  camera.lookAt(cam.look);

  // 径向速度星轨：00:02.8~00:04.2 大爆炸地平线 + 00:07.8~00:10.2 尖塔冲顶 + 00:10.6~00:11.6 飙升巨球！
  const warpBang = smoothstep(2.65, 3.05, t) * (1.0 - smoothstep(3.85, 4.55, t)) * 0.92;
  const warpSpire = smoothstep(7.70, 8.45, t) * (1.0 - smoothstep(9.60, 10.45, t)) * 1.10;
  const warpOrb = smoothstep(10.50, 11.15, t) * (1.0 - smoothstep(11.65, 12.25, t)) * 0.72;
  const warpAmount = Math.max(warpBang, warpSpire, warpOrb);

  // 00:02.20 ~ 00:04.45 广角圆形彩虹光谱色散晕环（step_75_shot_8~11）
  const haloBang = smoothstep(2.18, 2.46, t) * (1.0 - smoothstep(4.02, 4.48, t));

  // 00:03.10 ~ 00:04.50 大爆炸上下双层水平冲击波光带（step_75_shot_10 处对称张开 ±0.28，shot_11 上波悬停 0.83）
  const bandProg = smoothstep(3.02, 3.85, t);
  const shockBandOffset = lerp(0.08, 0.33, bandProg);
  const shockBandUpper = smoothstep(3.04, 3.30, t) * (1.0 - smoothstep(4.02, 4.60, t));
  const shockBandLower = smoothstep(3.04, 3.30, t) * (1.0 - smoothstep(3.56, 3.92, t));

  // 00:08.5 ~ 00:10.4 右上角圆形彩虹棱镜炫光（step_77_shot_10~11）
  const cornerPrism = smoothstep(8.55, 9.35, t) * (1.0 - smoothstep(9.95, 10.55, t));

  // 大爆炸冲击波 & 12.09s 太阳神光爆发时微抬 Bloom 强化影院冲击力
  const bangFlash = smoothstep(2.20, 2.50, t) * (1.0 - smoothstep(2.65, 3.15, t));
  const sunFlash = smoothstep(11.75, 12.10, t) * (1.0 - smoothstep(12.25, 12.85, t));
  bloomPass.strength = 0.48 + bangFlash * 0.24 + sunFlash * 0.22 + warpSpire * 0.08;

  lensPass.uniforms.uLensHalo.value = haloBang;
  lensPass.uniforms.uShockBandOffset.value = shockBandOffset;
  lensPass.uniforms.uShockBandUpper.value = shockBandUpper;
  lensPass.uniforms.uShockBandLower.value = shockBandLower;
  lensPass.uniforms.uCornerPrism.value = cornerPrism;
  lensPass.uniforms.uAberration.value = 0.0012 + warpAmount * 0.0020 + bangFlash * 0.0032;
  // 默认结束后永久定格观赏整棵神树（不黑屏）；仅在 ?loop=1 时于 15.0s 尾端淡黑无缝循环！
  lensPass.uniforms.uBlackFade.value =
    CONFIG.fixedTime === null && CONFIG.loop ? easeInOutCubic(rangeProgress(t, 14.72, 15.00)) : 0.0;

  bigBang.update(t);
  backdrop.update(t, warpAmount, cosmosVis);
  vortex.update(t, morph, cam.roll);
  tree.update(t, morph);
  ribbons.update(t, morph);
  orb.update(t, morph);

  composer.render();

  if (replayBtn) {
    const showReplay = t >= 14.8 && !CONFIG.loop && CONFIG.fixedTime === null;
    replayBtn.classList.toggle('is-visible', showReplay);
  }
}

function animate(now) {
  requestAnimationFrame(animate);
  let t;
  if (CONFIG.fixedTime !== null) {
    t = CONFIG.fixedTime;
  } else {
    t = (now - startMs) / 1000;
    if (CONFIG.loop) {
      t = t % CONFIG.loopDuration;
    }
  }
  renderFrame(t);
}

if (replayBtn) {
  replayBtn.addEventListener('click', () => {
    CONFIG.fixedTime = null;
    startMs = performance.now();
    replayBtn.classList.remove('is-visible');
  });
}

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
});

requestAnimationFrame(animate);
