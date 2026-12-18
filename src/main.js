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
  smootherstep,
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
// 1. 纯净 1:1 原片渲染器与电影光学后期管线（零 UI、零文字、完整 15 秒循环）
// ============================================================================
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;

const scene = new THREE.Scene();
scene.background = new THREE.Color(THEMES.opal.bg);

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / Math.max(window.innerHeight, 1), 0.1, 160);
camera.position.set(0, 0.34, 9.2);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.44, // strength
  0.38, // radius
  0.64  // threshold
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

      // 00:00 广角环形彩虹色散晕圈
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

      // 00:06 右上角微弱光学彩虹棱镜炫光
      if (uCornerPrism > 0.002) {
        vec2 cornerVec = vec2((vUv.x - 1.04) * uAspect, vUv.y - 0.86);
        float cd = length(cornerVec);
        float cBand = (cd - 0.17) / 0.07;
        if (cBand > -0.1 && cBand < 1.1) {
          float cEnv = exp(-pow((cBand - 0.5) * 2.6, 2.0));
          col += spectralColor(1.0 - clamp(cBand, 0.0, 1.0)) * cEnv * uCornerPrism * 0.15;
        }
      }

      col *= clamp(1.0 - r2 * 0.24, 0.0, 1.0);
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
// 3. 1:1 原视频 00:00 ~ 00:15 镜头时间轴（精准对齐每一帧仰角、构图比例与黑场循环）
// ============================================================================
const CAM_KEYFRAMES = [
  // 00:00 赤道平视星系盘 + 彩虹色散晕圈 + 前景彩色冲刺星流
  { t: 0.0, pos: [0.0, 0.34, 9.2], look: [0.0, 0.12, 0.0], roll: 0.0, fov: 48 },
  // 00:01 旋臂倾转 25° + 斜贯赤道光刃
  { t: 1.2, pos: [-1.45, 2.25, 7.45], look: [0.0, 0.06, 0.0], roll: -0.43, fov: 47 },
  // 00:02.3 穹顶俯瞰双层同心光环 + 极轨交叉弧 + 中心钻白冰晶尖塔
  { t: 2.35, pos: [0.3, 6.6, 5.9], look: [0.0, 0.35, 0.0], roll: -0.10, fov: 46 },
  // 00:03.2 蓄势俯冲贴近星盘
  { t: 3.25, pos: [-0.25, 1.45, 6.0], look: [0.0, 1.55, 0.0], roll: 0.08, fov: 50 },
  // 00:04.2 震撼低仰角：双曲流丝冰晶尖塔直刺画顶 + 外展树翼 + 斜掠虹光
  { t: 4.25, pos: [-0.1, 1.15, 5.1], look: [0.0, 3.85, 0.0], roll: 0.07, fov: 52 },
  // 00:06.0 英雄近景仰视：层叠羽化流丝树冠 + 斜切白金炫光带 + 右上角彩虹光晕
  { t: 6.0, pos: [0.16, 1.45, 5.55], look: [0.0, 3.92, 0.0], roll: 0.04, fov: 50 },
  // 00:09.6 全景史诗揭示（低机位微仰 9° 掠射银河星毯，满屏宽大七层彩钻树 + 360° 放射神光珍珠天球！）
  { t: 9.6, pos: [0.0, 1.88, 11.45], look: [0.0, 3.46, 0.0], roll: 0.0, fov: 46 },
  // 00:11.3 轻柔推近上部树冠与珍珠星云天球
  { t: 11.3, pos: [0.0, 2.95, 9.25], look: [0.0, 4.18, 0.0], roll: 0.0, fov: 46 },
  // 00:15.0 原片黑场渐隐收束并循环至 00:00
  { t: 15.0, pos: [0.0, 3.25, 8.65], look: [0.0, 4.35, 0.0], roll: 0.0, fov: 46 },
];

const tmpCamPos = new THREE.Vector3();
const tmpLookAt = new THREE.Vector3();

function sampleCameraTimeline(t) {
  const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
  const portraitZScale = aspect < 1.0 ? clamp(1.42 / Math.max(aspect, 0.48), 1.2, 1.78) : 1.0;

  let k0 = CAM_KEYFRAMES[0];
  let k1 = CAM_KEYFRAMES[CAM_KEYFRAMES.length - 1];
  for (let i = 0; i < CAM_KEYFRAMES.length - 1; i++) {
    if (t >= CAM_KEYFRAMES[i].t && t <= CAM_KEYFRAMES[i + 1].t) {
      k0 = CAM_KEYFRAMES[i];
      k1 = CAM_KEYFRAMES[i + 1];
      break;
    }
  }
  if (t >= k1.t) k0 = k1;

  const segP = k0 === k1 ? 1.0 : smootherstep(k0.t, k1.t, t);

  tmpCamPos.set(
    lerp(k0.pos[0], k1.pos[0], segP),
    lerp(k0.pos[1], k1.pos[1], segP),
    lerp(k0.pos[2], k1.pos[2], segP) * portraitZScale
  );
  tmpLookAt.set(
    lerp(k0.look[0], k1.look[0], segP),
    lerp(k0.look[1], k1.look[1], segP),
    lerp(k0.look[2], k1.look[2], segP)
  );
  return {
    pos: tmpCamPos,
    look: tmpLookAt,
    roll: lerp(k0.roll, k1.roll, segP),
    fov: lerp(k0.fov, k1.fov, segP),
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

  const introWarp = (1.0 - smoothstep(0.0, 1.35, t)) * 0.85;
  const eruptWarp = smoothstep(3.35, 4.25, t) * (1.0 - smoothstep(4.5, 6.2, t)) * 1.1;
  const warpAmount = Math.max(introWarp, eruptWarp);

  const halo0 = 1.0 - smoothstep(0.15, 1.45, t);
  const cornerPrism6 = smoothstep(5.0, 6.0, t) * (1.0 - smoothstep(6.4, 7.6, t));
  lensPass.uniforms.uLensHalo.value = halo0;
  lensPass.uniforms.uCornerPrism.value = cornerPrism6;
  lensPass.uniforms.uAberration.value = 0.0012 + warpAmount * 0.0022;
  lensPass.uniforms.uBlackFade.value =
    CONFIG.fixedTime === null ? easeInOutCubic(rangeProgress(t, 12.1, 13.7)) : 0.0;

  bloomPass.strength = 0.44 + eruptWarp * 0.10;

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
