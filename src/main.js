import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

import { CONFIG, THEMES } from './config.js';
import {
  clamp,
  computeAutoMorph,
  easeInOutCubic,
  lerp,
  rangeProgress,
  smoothstep,
} from './timeline.js';
import {
  createAnamorphicBeamTexture,
  createJewelGlintTexture,
  createNebulaDustTexture,
  createSoftGlowTexture,
  createSunburstRaysTexture,
  createVolumetricMistTexture,
} from './utils/textures.js';
import { createMilkyWaySky } from './scenes/milkyWaySky.js';
import { createGalaxyVortex } from './scenes/galaxyVortex.js';
import { createCrystalTree } from './scenes/crystalTree.js';
import { createSpiralRibbons } from './scenes/spiralRibbons.js';
import { createNebulaOrb } from './scenes/nebulaOrb.js';

// ============================================================================
// 1. 60fps 丝滑电影渲染器与光学后期管线（DPR 智能限幅 1.5，兼顾锐利与极致流畅）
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
renderer.toneMappingExposure = 1.02;

const scene = new THREE.Scene();
scene.background = new THREE.Color(THEMES.opal.bg);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / Math.max(window.innerHeight, 1), 0.1, 160);
camera.position.set(0, 0.34, 9.2);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.48, // strength：璀璨绚烂但绝不糊白
  0.40, // radius
  0.58  // threshold
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

const CosmicLensShader = {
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
      vec3 c1 = vec3(0.36, 0.24, 0.92);
      vec3 c2 = vec3(0.15, 0.78, 0.95);
      vec3 c3 = vec3(0.28, 0.92, 0.52);
      vec3 c4 = vec3(0.98, 0.84, 0.22);
      vec3 c5 = vec3(0.96, 0.26, 0.22);
      if (t < 0.25) return mix(c1, c2, t * 4.0);
      if (t < 0.50) return mix(c2, c3, (t - 0.25) * 4.0);
      if (t < 0.75) return mix(c3, c4, (t - 0.50) * 4.0);
      return mix(c4, c5, (t - 0.75) * 4.0);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);

      vec2 offset = centered * r2 * uAberration * 2.8;
      float cr = texture2D(tDiffuse, vUv + offset).r;
      float cg = texture2D(tDiffuse, vUv).g;
      float cb = texture2D(tDiffuse, vUv - offset * 0.9).b;
      vec3 col = vec3(cr, cg, cb);

      if (uLensHalo > 0.002) {
        vec2 metric = vec2(centered.x * uAspect, centered.y);
        float dist = length(metric);
        float ringBand = (dist - 0.62) / 0.19;
        if (ringBand > -0.15 && ringBand < 1.15) {
          float envelope = exp(-pow((ringBand - 0.5) * 2.55, 2.0));
          float sideMask = smoothstep(0.15, 0.55, abs(centered.x));
          col += spectralColor(clamp(ringBand, 0.0, 1.0)) * envelope * sideMask * uLensHalo * 0.25;
        }
      }

      if (uCornerPrism > 0.002) {
        vec2 cornerVec = vec2((vUv.x - 1.04) * uAspect, vUv.y - 0.86);
        float cd = length(cornerVec);
        float cBand = (cd - 0.17) / 0.07;
        if (cBand > -0.1 && cBand < 1.1) {
          float cEnv = exp(-pow((cBand - 0.5) * 2.6, 2.0));
          col += spectralColor(1.0 - clamp(cBand, 0.0, 1.0)) * cEnv * uCornerPrism * 0.16;
        }
      }

      col *= clamp(1.0 - r2 * 0.22, 0.0, 1.0);
      col *= (1.0 - clamp(uBlackFade, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
const lensPass = new ShaderPass(CosmicLensShader);
composer.addPass(lensPass);

// ============================================================================
// 2. 五大原片子场景组装
// ============================================================================
const glowTex = createSoftGlowTexture(128);
const mistTex = createVolumetricMistTexture(256);
const glintTex = createJewelGlintTexture(256);
const beamTex = createAnamorphicBeamTexture(512, 128);
const sunburstTex = createSunburstRaysTexture(512);
const nebulaTex = createNebulaDustTexture(256);

const sky = createMilkyWaySky({ glowTex, glintTex, nebulaTex });
const galaxy = createGalaxyVortex({ glowTex, glintTex, beamTex, mistTex });
const tree = createCrystalTree({ glowTex, glintTex });
const ribbons = createSpiralRibbons({ glowTex, glintTex });
const orb = createNebulaOrb({ glowTex, glintTex, sunburstTex, mistTex });

scene.add(sky.group, galaxy.group, tree.group, ribbons.group, orb.group);

// ============================================================================
// 3. 一镜到底 Catmull-Rom 连续电影样条轨迹（彻底告别分段急停顿挫，全程失重丝滑滑翔！）
// ============================================================================
const SPLINE_NODES = [
  // t=0.0  赤道平视星系盘 + 彩虹晕环 + 彩色前景星流
  { t: 0.0,  pos: [0.0,  0.34,  9.2],  look: [0.0, 0.12, 0.0], roll:  0.00, fov: 48 },
  // t=1.2  侧倾 25° 旋臂飞掠 + 斜贯光刃
  { t: 1.2,  pos: [-1.5, 2.35,  7.4],  look: [0.0, 0.08, 0.0], roll: -0.43, fov: 47 },
  // t=2.35 穹顶俯瞰双层同心星环 + 中心钻石冰晶尖塔
  { t: 2.35, pos: [0.35, 6.55,  5.85], look: [0.0, 0.35, 0.0], roll: -0.10, fov: 46 },
  // t=3.3  顺滑俯冲切入星盘低空（无停顿连续过渡）
  { t: 3.3,  pos: [1.35, 2.35,  5.6],  look: [0.0, 1.85, 0.0], roll:  0.06, fov: 50 },
  // t=4.25 低空仰视双曲流丝树冠冲顶 + 流动斜光
  { t: 4.25, pos: [0.25, 1.18,  5.25], look: [0.0, 3.78, 0.0], roll:  0.07, fov: 52 },
  // t=6.0  环绕微升英雄近景：层叠羽化树翼 + 彩钻星芒 + 右上角彩虹炫光
  { t: 6.0,  pos: [-0.8, 1.62,  6.05], look: [0.0, 3.92, 0.0], roll:  0.03, fov: 49 },
  // t=8.2  大范围环轨拉远，揭幕完整璀璨银河神树
  { t: 8.2,  pos: [-0.9, 1.85,  9.85], look: [0.0, 3.55, 0.0], roll:  0.00, fov: 47 },
  // t=9.8  00:10 黄金全景定格掠射银河星毯
  { t: 9.8,  pos: [0.0,  1.92, 11.45], look: [0.0, 3.46, 0.0], roll:  0.00, fov: 46 },
  // t=11.5 丝滑前推凝视上部璀璨树冠与珍珠星云天球
  { t: 11.5, pos: [0.45, 2.95,  9.15], look: [0.0, 4.18, 0.0], roll:  0.00, fov: 46 },
  // t=15.0 优雅延续前推至黑场收尾并无缝衔接 00:00
  { t: 15.0, pos: [0.75, 3.35,  8.25], look: [0.0, 4.38, 0.0], roll:  0.00, fov: 46 },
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

// 将时间 t 连续单调映射到样条参数 u ∈ [0, 1]（保持速度连贯无断层）
function timeToSplineU(t) {
  const n = SPLINE_NODES.length;
  if (t <= SPLINE_NODES[0].t) return 0;
  if (t >= SPLINE_NODES[n - 1].t) return 1;
  for (let i = 0; i < n - 1; i++) {
    const t0 = SPLINE_NODES[i].t;
    const t1 = SPLINE_NODES[i + 1].t;
    if (t >= t0 && t <= t1) {
      const local = (t - t0) / (t1 - t0);
      return (i + local) / (n - 1);
    }
  }
  return 1;
}

// 1D Catmull-Rom 连续插值（用于 roll 与 fov，确保角速度平滑连续零顿挫）
function evalSplineScalar(t, key) {
  const n = SPLINE_NODES.length;
  const u = timeToSplineU(t) * (n - 1);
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

function sampleCameraTimeline(t) {
  const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
  const portraitZScale = aspect < 1.0 ? clamp(1.42 / Math.max(aspect, 0.48), 1.2, 1.78) : 1.0;

  const u = timeToSplineU(t);
  posCurve.getPoint(u, tmpCamPos);
  lookCurve.getPoint(u, tmpLookAt);
  tmpCamPos.z *= portraitZScale;

  return {
    pos: tmpCamPos,
    look: tmpLookAt,
    roll: evalSplineScalar(t, 'roll'),
    fov: evalSplineScalar(t, 'fov'),
  };
}

let startMs = performance.now();
let prevMs = startMs;

function renderFrame(t, dt) {
  const morph = computeAutoMorph(t);
  const cam = sampleCameraTimeline(t);

  if (Math.abs(camera.fov - cam.fov) > 0.02) {
    camera.fov = cam.fov;
    camera.updateProjectionMatrix();
  }
  camera.position.copy(cam.pos);
  camera.up.set(Math.sin(cam.roll), Math.cos(cam.roll), 0).normalize();
  camera.lookAt(cam.look);

  const introWarp = (1.0 - smoothstep(0.0, 1.35, t)) * 0.88;
  const eruptWarp = smoothstep(3.25, 4.25, t) * (1.0 - smoothstep(4.5, 6.1, t)) * 1.15;
  const warpAmount = Math.max(introWarp, eruptWarp);

  const halo0 = 1.0 - smoothstep(0.15, 1.45, t);
  const cornerPrism6 = smoothstep(5.0, 6.0, t) * (1.0 - smoothstep(6.5, 7.6, t));
  lensPass.uniforms.uLensHalo.value = halo0;
  lensPass.uniforms.uCornerPrism.value = cornerPrism6;
  lensPass.uniforms.uAberration.value = 0.0012 + warpAmount * 0.0022;
  lensPass.uniforms.uBlackFade.value =
    CONFIG.fixedTime === null ? easeInOutCubic(rangeProgress(t, 12.2, 13.8)) : 0.0;

  bloomPass.strength = 0.46 + eruptWarp * 0.12;

  sky.update(t, dt, warpAmount);
  galaxy.update(t, morph, cam.roll);
  tree.update(t, morph);
  ribbons.update(t, morph);
  orb.update(t, morph, 0);

  composer.render();
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - prevMs) / 1000, 0.08);
  prevMs = now;

  let t;
  if (CONFIG.fixedTime !== null) {
    t = CONFIG.fixedTime;
  } else {
    t = ((now - startMs) / 1000) % CONFIG.loopDuration;
  }
  renderFrame(t, CONFIG.fixedTime !== null ? 0 : dt);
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

  sky.onResize(w, h);
  galaxy.onResize(w, h);
  tree.onResize();
  ribbons.onResize();
  orb.onResize();
});

requestAnimationFrame(animate);
