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
import { createCosmosBackdrop } from './scenes/cosmosBackdrop.js';
import { createGalacticVortex } from './scenes/galacticVortex.js';
import { createCrystalTree } from './scenes/crystalTree.js';
import { createLightRibbons } from './scenes/lightRibbons.js';
import { createCelestialOrb } from './scenes/celestialOrb.js';

// ============================================================================
// 1. 电影级 60fps 渲染器与光学后期管线（纯 1:1 原抖音视频复刻）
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
scene.background = new THREE.Color('#010206');

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / Math.max(window.innerHeight, 1), 0.1, 160);
camera.position.set(0, 0.34, 9.2);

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
 * 1:1 原片镜头光学色散与大气光带后期：
 * - 00:00 (step_49_shot_2): 左右圆形彩虹光谱晕环 + 画面上方约 20% 处的极淡水平大气冰蓝光带
 * - 00:06 (step_29_shot_1): 右上角柔和圆形彩虹棱镜炫光
 * - 00:12.2 ~ 00:14.0: 原片黑场丝滑渐隐并无缝循环
 */
const CinemaLensShader = {
  uniforms: {
    tDiffuse: { value: null },
    uAspect: { value: window.innerWidth / Math.max(window.innerHeight, 1) },
    uLensHalo: { value: 1.0 },
    uCornerPrism: { value: 0.0 },
    uAberration: { value: 0.0014 },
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

      if (uLensHalo > 0.002) {
        vec2 metric = vec2(centered.x * uAspect, centered.y);
        float dist = length(metric);
        float ringBand = (dist - 0.62) / 0.19;
        if (ringBand > -0.15 && ringBand < 1.15) {
          float env = exp(-pow((ringBand - 0.5) * 2.55, 2.0));
          float sideMask = smoothstep(0.16, 0.55, abs(centered.x));
          col += spectralColor(clamp(ringBand, 0.0, 1.0)) * env * sideMask * uLensHalo * 0.24;
        }
        // 复刻 00:00 step_49_shot_2 画面上方约 82% 高度的柔和水平冰蓝大气光带
        float topBand = exp(-pow((vUv.y - 0.82) * 34.0, 2.0));
        col += vec3(0.45, 0.58, 0.85) * topBand * uLensHalo * 0.18;
      }

      if (uCornerPrism > 0.002) {
        vec2 cornerVec = vec2((vUv.x - 1.04) * uAspect, vUv.y - 0.86);
        float cd = length(cornerVec);
        float cBand = (cd - 0.17) / 0.07;
        if (cBand > -0.1 && cBand < 1.1) {
          float cEnv = exp(-pow((cBand - 0.5) * 2.6, 2.0));
          col += spectralColor(1.0 - clamp(cBand, 0.0, 1.0)) * cEnv * uCornerPrism * 0.18;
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
// 2. 五大原片摄影级子场景组装
// ============================================================================
const starTex = createPinpointStarTexture(128);
const glintTex = createDiamondGlintTexture(256);
const streakTex = createAnamorphicStreakTexture(512, 128);
const sunburstTex = createSunburstTexture(512);
const nebulaTex = createSilkNebulaTexture(256);

const backdrop = createCosmosBackdrop({ starTex, glintTex, nebulaTex });
const vortex = createGalacticVortex({ starTex, glintTex, streakTex });
const tree = createCrystalTree({ starTex, glintTex });
const ribbons = createLightRibbons({ starTex, glintTex, streakTex, sunburstTex });
const orb = createCelestialOrb({ starTex, sunburstTex });

scene.add(backdrop.group, vortex.group, tree.group, ribbons.group, orb.group);

// ============================================================================
// 3. 1:1 原抖音视频全部 9 个真实镜头一镜到底 Catmull-Rom 连续运镜轨迹！
//    00:00 地平线彩虹晕 -> 00:01 丝雾旋臂斜倾 -> 00:02 俯瞰双环尖塔 ->
//    00:03.8 低空地平线回掠 -> 00:04.6 仰视双曲尖塔喷薄 -> 00:05.8 英雄斜掠光刃 ->
//    00:07.3 树顶巨型星云天球与星海光冕特写 -> 00:09.8 完整七层银钻圣诞树全景 ->
//    00:11.4 重返巨型星云天球特写 -> 00:12.4~00:15.0 黑场收尾循环
// ============================================================================
const SPLINE_NODES = [
  { t: 0.0,  pos: [0.0,  0.34,  9.2],  look: [0.0, 0.12, 0.0], roll:  0.00, fov: 48 }, // step_49_shot_2 (00:00)
  { t: 1.1,  pos: [-1.4, 2.25,  7.55], look: [0.0, 0.06, 0.0], roll: -0.45, fov: 47 }, // step_35_shot_2 (00:01)
  { t: 2.35, pos: [0.25, 6.85,  5.45], look: [0.0, 0.28, 0.0], roll: -0.10, fov: 46 }, // step_29_shot_3 (00:02)
  { t: 3.75, pos: [0.0,  0.42,  8.15], look: [0.0, 0.25, 0.0], roll:  0.02, fov: 50 }, // step_49        (00:04.0)
  { t: 4.65, pos: [0.0,  0.82,  4.32], look: [0.0, 3.45, 0.0], roll:  0.04, fov: 54 }, // step_49_shot_1 (00:04.6 仰视双曲尖塔直冲画顶!)
  { t: 5.85, pos: [0.16, 1.18,  4.18], look: [0.0, 3.72, 0.0], roll:  0.03, fov: 52 }, // step_29_shot_1 (00:05.8 塔尖触顶+斜掠极光光刃!)
  { t: 7.35, pos: [0.0,  5.95,  2.55], look: [0.0, 6.42, 0.0], roll:  0.00, fov: 48 }, // step_35_shot_3 (00:07.3 树尖刺入透明星云巨球!)
  { t: 9.85, pos: [0.0,  1.88,  9.95], look: [0.0, 3.42, 0.0], roll:  0.00, fov: 46 }, // step_45_shot_1 (00:10.0 满屏七层银钻圣诞树全景!)
  { t: 11.4, pos: [0.0,  5.90,  2.75], look: [0.0, 6.40, 0.0], roll:  0.00, fov: 48 }, // step_35        (00:11.4 重返巨型星云天球特写!)
  { t: 15.0, pos: [0.0,  6.02,  2.42], look: [0.0, 6.50, 0.0], roll:  0.00, fov: 48 }, // fade to black -> loop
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

function sampleCamera(t) {
  const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
  const portraitZScale = aspect < 1.0 ? clamp(1.42 / Math.max(aspect, 0.48), 1.2, 1.78) : 1.0;
  const u = timeToU(t);
  posCurve.getPoint(u, tmpCamPos);
  lookCurve.getPoint(u, tmpLookAt);
  tmpCamPos.z *= portraitZScale;
  return {
    pos: tmpCamPos,
    look: tmpLookAt,
    roll: evalScalar(t, 'roll'),
    fov: evalScalar(t, 'fov'),
  };
}

let startMs = performance.now();

function renderFrame(t) {
  // 00:00 ~ 00:03.8 为纯净银河漩涡与低空地平线回掠，00:03.85 ~ 00:05.35 疾速拔地喷薄成双曲水晶神树！
  const morph = smootherstep(3.82, 5.25, t);
  const cam = sampleCamera(t);

  if (Math.abs(camera.fov - cam.fov) > 0.02) {
    camera.fov = cam.fov;
    camera.updateProjectionMatrix();
  }
  camera.position.copy(cam.pos);
  camera.up.set(Math.sin(cam.roll), Math.cos(cam.roll), 0).normalize();
  camera.lookAt(cam.look);

  // 径向速度星轨：00:00 地平线 + 00:04.6 拔地冲顶 + 00:07.3 飙升巨球特写！
  const warp0 = (1.0 - smoothstep(0.0, 1.15, t)) * 0.82;
  const warp4 = smoothstep(4.0, 4.7, t) * (1.0 - smoothstep(5.2, 6.2, t)) * 1.15;
  const warp7 = smoothstep(6.4, 7.2, t) * (1.0 - smoothstep(7.8, 8.6, t)) * 0.85;
  const warpAmount = Math.max(warp0, warp4, warp7);

  const halo0 = 1.0 - smoothstep(0.15, 1.25, t);
  const cornerPrism6 = smoothstep(5.1, 5.85, t) * (1.0 - smoothstep(6.3, 7.1, t));
  lensPass.uniforms.uLensHalo.value = halo0;
  lensPass.uniforms.uCornerPrism.value = cornerPrism6;
  lensPass.uniforms.uAberration.value = 0.0012 + warpAmount * 0.0020;
  lensPass.uniforms.uBlackFade.value =
    CONFIG.fixedTime === null ? easeInOutCubic(rangeProgress(t, 12.2, 13.8)) : 0.0;

  bloomPass.strength = 0.46 + warp4 * 0.10;

  backdrop.update(t, warpAmount);
  vortex.update(t, morph, cam.roll);
  tree.update(t, morph);
  ribbons.update(t, morph);
  orb.update(t, morph);

  composer.render();
}

function animate(now) {
  requestAnimationFrame(animate);
  const t = CONFIG.fixedTime !== null ? CONFIG.fixedTime : ((now - startMs) / 1000) % CONFIG.loopDuration;
  renderFrame(t);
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

  backdrop.onResize(w, h);
  vortex.onResize(w, h);
  tree.onResize();
  ribbons.onResize();
  orb.onResize();
});

requestAnimationFrame(animate);
