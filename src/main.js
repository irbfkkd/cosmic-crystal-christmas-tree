import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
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
  getPhaseAt,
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
import { createWishCometSystem } from './scenes/wishComet.js';
import { createCosmicAudio } from './audio/cosmicAudio.js';

// ============================================================================
// 1. WebGL 渲染器、深空场景与后期光学管线初始化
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
renderer.toneMappingExposure = 1.02;

const scene = new THREE.Scene();
scene.background = new THREE.Color(THEMES[CONFIG.themeKey].bg);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / Math.max(window.innerHeight, 1), 0.1, 160);
camera.position.set(0, 0.36, 9.2);

// 360° 自由星河漫游控制器（在 12.2s 六幕电影运镜落幕或用户手动拖拽形态滑块后无缝接管）
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.enablePan = false;
controls.minDistance = 4.2;
controls.maxDistance = 22.0;
controls.maxPolarAngle = Math.PI * 0.53; // 防止穿入星盘正下方过深
controls.target.set(0, 3.45, 0);
controls.enabled = false;

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

// 精密调校的 HDR 星芒辉光：既让光核、四芒钻闪、金带与天球迸发璀璨神光，又保持深空纯黑与七重水晶纱裙丝缕分明
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.52, // strength
  0.44, // radius
  0.54  // threshold
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

/**
 * 电影级光学镜头色散与光谱彩虹晕环后期着色器：
 * - 1:1 复刻原片 00:00 (step_52) 环绕画面左右两侧的圆形彩虹光谱色散晕环（uLensHalo）
 * - 1:1 复刻原片 00:06 (step_31) 右上角掠过的微弱斜向彩虹棱镜炫光（uCornerPrism）
 * - 曲速俯冲时的边缘径向色差（uAberration）与原片 15s 循环模式的丝滑黑场渐隐（uBlackFade）
 */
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

    // 真实光学可见光谱色散映射 (t: 0 蓝紫 -> 0.5 翠绿/金黄 -> 1.0 暖橙红)
    vec3 spectralColor(float t) {
      vec3 c1 = vec3(0.36, 0.24, 0.92); // 堇紫蓝
      vec3 c2 = vec3(0.15, 0.78, 0.95); // 青蓝
      vec3 c3 = vec3(0.28, 0.92, 0.52); // 翠绿
      vec3 c4 = vec3(0.98, 0.84, 0.22); // 暖金
      vec3 c5 = vec3(0.96, 0.26, 0.22); // 绯红
      if (t < 0.25) return mix(c1, c2, t * 4.0);
      if (t < 0.50) return mix(c2, c3, (t - 0.25) * 4.0);
      if (t < 0.75) return mix(c3, c4, (t - 0.50) * 4.0);
      return mix(c4, c5, (t - 0.75) * 4.0);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float r2 = dot(centered, centered);

      // 边缘径向光学色差
      vec2 offset = centered * r2 * uAberration * 2.8;
      float cr = texture2D(tDiffuse, vUv + offset).r;
      float cg = texture2D(tDiffuse, vUv).g;
      float cb = texture2D(tDiffuse, vUv - offset * 0.9).b;
      vec3 col = vec3(cr, cg, cb);

      // 00:00 广角镜头环形彩虹色散晕圈（左右弧翼清晰柔和，上下自然消隐，与原片 step_52 完全一致）
      if (uLensHalo > 0.002) {
        vec2 metric = vec2(centered.x * uAspect, centered.y);
        float dist = length(metric);
        float ringBand = (dist - 0.62) / 0.19; // 0..1 跨越光谱环带
        if (ringBand > -0.15 && ringBand < 1.15) {
          float envelope = exp(-pow((ringBand - 0.5) * 2.55, 2.0));
          float sideMask = smoothstep(0.15, 0.55, abs(centered.x));
          vec3 rainbow = spectralColor(clamp(ringBand, 0.0, 1.0));
          col += rainbow * envelope * sideMask * uLensHalo * 0.24;
        }
      }

      // 00:06 近景金带冲顶时右上角的微弱棱镜彩虹炫光（复刻原片 step_31 右上角镜头炫光细节）
      if (uCornerPrism > 0.002) {
        vec2 cornerVec = vec2((vUv.x - 1.04) * uAspect, vUv.y - 0.86);
        float cd = length(cornerVec);
        float cBand = (cd - 0.17) / 0.07;
        if (cBand > -0.1 && cBand < 1.1) {
          float cEnv = exp(-pow((cBand - 0.5) * 2.6, 2.0));
          col += spectralColor(1.0 - clamp(cBand, 0.0, 1.0)) * cEnv * uCornerPrism * 0.13;
        }
      }

      // 电影微暗角，衬托宇宙深邃感
      col *= clamp(1.0 - r2 * 0.28, 0.0, 1.0);
      col *= (1.0 - clamp(uBlackFade, 0.0, 1.0));

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
const lensPass = new ShaderPass(CosmicLensShader);
composer.addPass(lensPass);

// ============================================================================
// 2. 程序化光学贴图与五大宇宙子场景组装
// ============================================================================
const glowTex = createSoftGlowTexture(128);
const mistTex = createVolumetricMistTexture(256);
const glintTex = createJewelGlintTexture(256);
const beamTex = createAnamorphicBeamTexture(512, 128);
const sunburstTex = createSunburstRaysTexture(512);
const nebulaTex = createNebulaDustTexture(256);

const audio = createCosmicAudio(CONFIG.audioEnabled);

const sky = createMilkyWaySky({ glowTex, glintTex, nebulaTex });
const galaxy = createGalaxyVortex({ glowTex, glintTex, beamTex, mistTex });
const tree = createCrystalTree({ glowTex, glintTex, mistTex });
const ribbons = createSpiralRibbons({ glowTex, glintTex });
const orb = createNebulaOrb({ glowTex, glintTex, sunburstTex, mistTex });

const wishTipEl = document.getElementById('wish-tip');
const wishComet = createWishCometSystem({
  camera,
  glowTex,
  glintTex,
  onOrbImpact: () => {
    sky.triggerShootingStars();
    audio.playWishChime();
    if (wishTipEl) {
      wishTipEl.textContent = '✦ 许愿星已融入星云天球 · 愿你所念皆星河璀璨';
    }
  },
});

scene.add(sky.group, galaxy.group, tree.group, ribbons.group, orb.group, wishComet.group);

// ============================================================================
// 3. 与抖音原视频 00:00 ~ 00:12 逐帧对齐的六幕史诗镜头轨迹
// ============================================================================
const CAM_KEYFRAMES = [
  // 00:00 赤道平视星系盘 + 彩虹色散晕圈 + 前景曲速星海
  { t: 0.0, pos: [0.0, 0.34, 9.2], look: [0.0, 0.12, 0.0], roll: 0.0, fov: 48 },
  // 00:01 旋臂倾转 25° + 斜贯星河赤道光刃
  { t: 1.2, pos: [-1.45, 2.25, 7.45], look: [0.0, 0.06, 0.0], roll: -0.43, fov: 47 },
  // 00:02.3 穹顶俯瞰双层同心星环 + 极轨交叉弧 + 中心冰晶尖塔初醒
  { t: 2.35, pos: [0.3, 6.6, 5.9], look: [0.0, 0.35, 0.0], roll: -0.10, fov: 46 },
  // 00:03.2 蓄势回掠星盘地平线
  { t: 3.3, pos: [-0.35, 1.65, 6.2], look: [0.0, 1.45, 0.0], roll: 0.12, fov: 50 },
  // 00:04.2 震撼低仰角：拉丝星河光丝与羽状星钻树拔地喷薄冲顶 + 前景斜切虹光炫带
  { t: 4.25, pos: [-0.14, 1.02, 5.15], look: [0.0, 3.68, 0.0], roll: 0.09, fov: 52 },
  // 00:06.1 低仰角英雄特写：璀璨拉丝星幕盛放 + 炽烈斜切金白光带 + 树顶星云球初现
  { t: 6.1, pos: [0.18, 1.42, 5.55], look: [0.0, 3.88, 0.0], roll: 0.05, fov: 50 },
  // 00:09.8 全景史诗揭示：完整羽状星钻神树 + 360° 放射神光珍珠天球 + 树底暖金星盘 + 斜向银河带
  { t: 9.6, pos: [0.0, 3.38, 13.0], look: [0.0, 3.48, 0.0], roll: 0.0, fov: 45 },
  // 00:11.2 轻推近景凝视树顶珍珠星云天球与璀璨树冠
  { t: 11.2, pos: [0.0, 4.35, 10.4], look: [0.0, 4.15, 0.0], roll: 0.0, fov: 45 },
  // 00:12.6 无缝定格至黄金比例全景自由漫游机位
  { t: 12.6, pos: [0.0, 3.38, 13.0], look: [0.0, 3.48, 0.0], roll: 0.0, fov: 45 },
];

const tmpCamPos = new THREE.Vector3();
const tmpLookAt = new THREE.Vector3();
let manualMorphOverride = null; // 用户拖动「星漩 ⇄ 神树」滑块时接管形态
let freeOrbitActive = false;
let userInteractedOrbit = false;

controls.addEventListener('start', () => {
  userInteractedOrbit = true;
});

function sampleCameraTimeline(t) {
  const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
  const portraitZScale = aspect < 1.0 ? clamp(1.38 / Math.max(aspect, 0.48), 1.18, 1.72) : 1.0;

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
  const roll = lerp(k0.roll, k1.roll, segP);
  const fov = lerp(k0.fov, k1.fov, segP);

  return { pos: tmpCamPos, look: tmpLookAt, roll, fov };
}

// ============================================================================
// 4. UI 控制台、主题切换、定制祝福分享与高清视频录制
// ============================================================================
const hudClock = document.getElementById('hud-clock');
const hudBarFill = document.getElementById('hud-bar-fill');
const hudPhase = document.getElementById('hud-phase');
const hudDesc = document.getElementById('hud-desc');
const wishCard = document.getElementById('wish-card');
const wishTitleEl = document.getElementById('wish-title');
const wishLinesEl = document.getElementById('wish-lines');
const wishEnEl = document.getElementById('wish-en');
const cosmosDock = document.getElementById('cosmos-dock');

const cleanBtn = document.getElementById('clean-btn');
const audioBtn = document.getElementById('audio-btn');
const wishToggleBtn = document.getElementById('wish-toggle-btn');
const replayBtn = document.getElementById('replay-btn');
const wishFireBtn = document.getElementById('wish-fire-btn');
const morphSlider = document.getElementById('morph-slider');
const modeBtn = document.getElementById('mode-btn');
const customizeBtn = document.getElementById('customize-btn');
const recordBtn = document.getElementById('record-btn');
const themeDots = Array.from(document.querySelectorAll('.theme-dot'));

function renderWishTypography() {
  if (wishTitleEl) wishTitleEl.textContent = CONFIG.wish.title;
  if (wishLinesEl) {
    wishLinesEl.innerHTML = '';
    for (const line of CONFIG.wish.lines) {
      const p = document.createElement('p');
      p.textContent = line;
      wishLinesEl.appendChild(p);
    }
  }
  if (wishEnEl) wishEnEl.textContent = CONFIG.wish.en;
}
renderWishTypography();

let startMs = performance.now();
let prevMs = startMs;
let upgradeUiUnlocked = CONFIG.fixedTime !== null && CONFIG.fixedTime >= 10.2 && !CONFIG.cleanMode;

function syncIntroClass(t) {
  // 默认前 11.8 秒保持 100% 纯净原片视野（无 UI 遮挡）；播放完毕或用户手动点击「升级面板 [H]」后展开全套升级控制台
  const inPureIntro = !upgradeUiUnlocked && t < 11.8 && manualMorphOverride === null;
  document.documentElement.classList.toggle('is-cinema-intro', inPureIntro);
  if (cleanBtn) {
    if (CONFIG.cleanMode) {
      cleanBtn.textContent = '退出清屏 [H]';
    } else if (inPureIntro) {
      cleanBtn.textContent = '✦ 升级面板 [H]';
    } else {
      cleanBtn.textContent = '纯享清屏 [H]';
    }
  }
}

function setCleanMode(isClean, fromUser = false) {
  CONFIG.cleanMode = isClean;
  document.documentElement.classList.toggle('is-clean', isClean);
  if (fromUser && !isClean) upgradeUiUnlocked = true;
  syncIntroClass(CONFIG.fixedTime ?? (performance.now() - startMs) / 1000);
}
setCleanMode(CONFIG.cleanMode, false);

function syncButtonsUI() {
  if (audioBtn) {
    const on = audio.isEnabled();
    audioBtn.textContent = on ? '♪ 星音' : '♪ 静音';
    audioBtn.classList.toggle('is-off', !on);
  }
  if (wishToggleBtn) {
    wishToggleBtn.textContent = CONFIG.showWishCard ? '✦ 寄语' : '✦ 无字';
    wishToggleBtn.classList.toggle('is-off', !CONFIG.showWishCard);
  }
  if (wishCard) {
    wishCard.classList.toggle('is-hidden-by-user', !CONFIG.showWishCard);
  }
  if (modeBtn) {
    modeBtn.textContent = CONFIG.originalLoop ? '原片15s循环' : '自由漫游';
  }
  for (const dot of themeDots) {
    dot.classList.toggle('is-active', dot.dataset.theme === CONFIG.themeKey);
  }
}
syncButtonsUI();

function switchTheme(themeKey) {
  if (!THEMES[themeKey]) return;
  CONFIG.themeKey = themeKey;
  scene.background.set(THEMES[themeKey].bg);
  sky.applyTheme(themeKey);
  galaxy.applyTheme(themeKey);
  tree.applyTheme(themeKey);
  ribbons.applyTheme(themeKey);
  orb.applyTheme(themeKey);
  wishComet.applyTheme(themeKey);
  syncButtonsUI();
}

for (const dot of themeDots) {
  dot.addEventListener('click', () => switchTheme(dot.dataset.theme));
}

cleanBtn?.addEventListener('click', () => {
  const inPureIntro = document.documentElement.classList.contains('is-cinema-intro');
  if (inPureIntro && !CONFIG.cleanMode) {
    upgradeUiUnlocked = true;
    syncIntroClass(12.0);
  } else {
    setCleanMode(!CONFIG.cleanMode, true);
  }
});
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (e.key === 'h' || e.key === 'H') {
    const inPureIntro = document.documentElement.classList.contains('is-cinema-intro');
    if (inPureIntro && !CONFIG.cleanMode) {
      upgradeUiUnlocked = true;
      syncIntroClass(12.0);
    } else {
      setCleanMode(!CONFIG.cleanMode, true);
    }
  }
});

audioBtn?.addEventListener('click', () => {
  audio.toggle();
  syncButtonsUI();
});

wishToggleBtn?.addEventListener('click', () => {
  CONFIG.showWishCard = !CONFIG.showWishCard;
  syncButtonsUI();
});

function restartCinematic() {
  CONFIG.fixedTime = null;
  manualMorphOverride = null;
  freeOrbitActive = false;
  userInteractedOrbit = false;
  upgradeUiUnlocked = false;
  controls.enabled = false;
  camera.up.set(0, 1, 0);
  startMs = performance.now();
  prevMs = startMs;
  if (wishTipEl) {
    wishTipEl.textContent = '✦ 轻触深空放飞许愿彗星 · 拖拽 360° 环游星河';
  }
}

replayBtn?.addEventListener('click', restartCinematic);

modeBtn?.addEventListener('click', () => {
  CONFIG.originalLoop = !CONFIG.originalLoop;
  syncButtonsUI();
  if (CONFIG.originalLoop) {
    restartCinematic();
  }
});

morphSlider?.addEventListener('input', () => {
  manualMorphOverride = parseFloat(morphSlider.value) / 1000;
  // 手动推演量子形态时立即解锁 360° 自由环绕视角，方便全方位鉴赏星系 ⇄ 神树形变
  if (!freeOrbitActive) {
    freeOrbitActive = true;
    controls.enabled = true;
    camera.up.set(0, 1, 0);
    controls.target.set(0, lerp(0.5, 3.5, manualMorphOverride), 0);
    controls.update();
  } else {
    controls.target.set(0, lerp(0.5, 3.5, manualMorphOverride), 0);
  }
});

wishFireBtn?.addEventListener('click', () => {
  if (CONFIG.fixedTime !== null) {
    startMs = performance.now() - CONFIG.fixedTime * 1000;
    CONFIG.fixedTime = null;
  }
  // 确保在圣诞树形态下放飞许愿彗星视觉效果最震撼
  if (manualMorphOverride !== null && manualMorphOverride < 0.7) {
    manualMorphOverride = 1.0;
    if (morphSlider) morphSlider.value = '1000';
  }
  const side = Math.random() < 0.5 ? -1 : 1;
  wishComet.launchWishFromWorld(new THREE.Vector3(side * (2.6 + Math.random() * 1.4), 1.4 + Math.random() * 1.6, 2.5));
});

// 区分鼠标/手指「轻点放飞许愿彗星」与「拖拽 360° 旋转视角」
let downInfo = null;
canvas.addEventListener('pointerdown', (e) => {
  downInfo = { x: e.clientX, y: e.clientY, time: performance.now() };
});
window.addEventListener('pointermove', (e) => {
  wishComet.sprinklePointerDust(e.clientX, e.clientY);
});
canvas.addEventListener('pointerup', (e) => {
  if (!downInfo) return;
  const dist = Math.hypot(e.clientX - downInfo.x, e.clientY - downInfo.y);
  const elapsed = performance.now() - downInfo.time;
  downInfo = null;
  if (dist < 7 && elapsed < 380) {
    const currentT = CONFIG.fixedTime ?? (performance.now() - startMs) / 1000;
    const currentMorph = manualMorphOverride ?? computeAutoMorph(currentT);
    if (currentMorph > 0.65) {
      wishComet.launchWishAtScreen(e.clientX, e.clientY);
    }
  }
});

// ===== 定制专属星空祝福弹窗逻辑 =====
const wishModal = document.getElementById('wish-modal');
const modalClose = document.getElementById('modal-close');
const inputTitle = document.getElementById('input-title');
const inputLines = document.getElementById('input-lines');
const inputEn = document.getElementById('input-en');
const btnApplyWish = document.getElementById('btn-apply-wish');
const btnCopyLink = document.getElementById('btn-copy-link');
const modalStatus = document.getElementById('modal-status');

function openModal() {
  if (!wishModal) return;
  inputTitle.value = CONFIG.wish.title;
  inputLines.value = CONFIG.wish.lines.join('\n');
  inputEn.value = CONFIG.wish.en;
  modalStatus.textContent = '';
  wishModal.classList.add('is-open');
  wishModal.setAttribute('aria-hidden', 'false');
}

function closeModal() {
  if (!wishModal) return;
  wishModal.classList.remove('is-open');
  wishModal.setAttribute('aria-hidden', 'true');
}

function applyModalInputs() {
  const tVal = inputTitle.value.trim();
  const lVal = inputLines.value
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  const eVal = inputEn.value.trim();

  if (tVal) CONFIG.wish.title = tVal;
  if (lVal.length) CONFIG.wish.lines = lVal;
  if (eVal) CONFIG.wish.en = eVal;
  CONFIG.showWishCard = true;
  renderWishTypography();
  syncButtonsUI();
}

customizeBtn?.addEventListener('click', openModal);
modalClose?.addEventListener('click', closeModal);
wishModal?.addEventListener('click', (e) => {
  if (e.target === wishModal) closeModal();
});

btnApplyWish?.addEventListener('click', () => {
  applyModalInputs();
  modalStatus.textContent = '✦ 已实时更新到星空画面！';
  setTimeout(closeModal, 600);
});

btnCopyLink?.addEventListener('click', async () => {
  applyModalInputs();
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('theme', CONFIG.themeKey);
  url.searchParams.set('title', CONFIG.wish.title);
  url.searchParams.set('msg', CONFIG.wish.lines.join('|'));
  url.searchParams.set('en', CONFIG.wish.en);

  try {
    await navigator.clipboard.writeText(url.toString());
    modalStatus.textContent = '✦ 专属星空祝福链接已复制，快发给重要的人吧！';
  } catch {
    modalStatus.textContent = url.toString();
  }
});

// ===== 一键录制 15 秒高清 WebM 视频 =====
let activeRecorder = null;
function startVideoRecording() {
  if (activeRecorder || typeof MediaRecorder === 'undefined') return;
  restartCinematic();

  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
    ? 'video/webm;codecs=vp9'
    : 'video/webm';
  const stream = canvas.captureStream(60);
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 14_000_000 });
  const chunks = [];
  activeRecorder = recorder;

  recordBtn?.classList.add('is-recording');
  if (recordBtn) recordBtn.textContent = '● 录制中...';

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };
  recorder.onstop = () => {
    activeRecorder = null;
    recordBtn?.classList.remove('is-recording');
    if (recordBtn) recordBtn.textContent = '● 录制';
    const blob = new Blob(chunks, { type: 'video/webm' });
    const dlUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = dlUrl;
    a.download = `cosmic-crystal-christmas-tree-${CONFIG.themeKey}.webm`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(dlUrl), 5000);
  };

  recorder.start();
  setTimeout(() => {
    if (recorder.state === 'recording') recorder.stop();
  }, 14800);
}

recordBtn?.addEventListener('click', () => {
  if (activeRecorder && activeRecorder.state === 'recording') {
    activeRecorder.stop();
  } else {
    startVideoRecording();
  }
});

if (CONFIG.autoRecord) {
  setTimeout(startVideoRecording, 300);
}

// ============================================================================
// 5. 主渲染时间轴循环
// ============================================================================
const pointerParallax = { tx: 0, ty: 0, sx: 0, sy: 0 };
let viewShift = 0;
window.addEventListener('pointermove', (e) => {
  pointerParallax.tx = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
  pointerParallax.ty = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
});

function renderFrame(t, dt) {
  const morph = manualMorphOverride !== null ? manualMorphOverride : computeAutoMorph(t);

  if (morphSlider && manualMorphOverride === null) {
    morphSlider.value = String(Math.round(morph * 1000));
  }

  // 镜头与 360° 自由漫游无缝衔接
  let currentRoll = 0;
  const shouldEnableFreeOrbit =
    CONFIG.fixedTime === null &&
    !CONFIG.originalLoop &&
    (manualMorphOverride !== null || t >= CONFIG.cinematicDuration);

  if (shouldEnableFreeOrbit && !freeOrbitActive) {
    freeOrbitActive = true;
    camera.up.set(0, 1, 0);
    controls.target.set(0, 3.35, 0);
    controls.enabled = true;
    controls.update();
  }

  if (freeOrbitActive && CONFIG.fixedTime === null && !CONFIG.originalLoop) {
    // 用户尚未主动拖拽时，赋予轻柔呼吸推轨与微视差，画面永远灵动鲜活
    if (!userInteractedOrbit) {
      pointerParallax.sx += (pointerParallax.tx - pointerParallax.sx) * 0.04;
      pointerParallax.sy += (pointerParallax.ty - pointerParallax.sy) * 0.04;
      const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
      const baseZ = (aspect < 1.0 ? clamp(1.38 / Math.max(aspect, 0.48), 1.18, 1.72) : 1.0) * 13.2;
      const gentleOrbit = (t - CONFIG.cinematicDuration) * 0.08;
      camera.position.set(
        Math.sin(gentleOrbit) * 1.4 + pointerParallax.sx * 0.42,
        3.9 + Math.sin(t * 0.35) * 0.14 - pointerParallax.sy * 0.25,
        Math.cos(gentleOrbit) * baseZ
      );
      controls.target.set(0, 3.35, 0);
    }
    controls.update();
  } else {
    const camState = sampleCameraTimeline(t);
    currentRoll = camState.roll;
    if (Math.abs(camera.fov - camState.fov) > 0.02) {
      camera.fov = camState.fov;
      camera.updateProjectionMatrix();
    }
    camera.position.copy(camState.pos);
    camera.up.set(Math.sin(currentRoll), Math.cos(currentRoll), 0).normalize();
    camera.lookAt(camState.look);
  }

  // 计算曲速径向拉丝强度（00:00 地平线飞掠 & 00:03.6~00:05.6 星河拔地喷薄瞬间达到峰值）
  const introWarp = (1.0 - smoothstep(0.0, 1.35, t)) * 0.85;
  const eruptWarp = smoothstep(3.35, 4.25, t) * (1.0 - smoothstep(4.5, 6.2, t)) * 1.15;
  const warpAmount = CONFIG.fixedTime !== null || manualMorphOverride === null ? Math.max(introWarp, eruptWarp) : 0.0;

  // 光学后期参数：00:00 圆形光谱彩虹晕环 + 00:06 右上角棱镜炫光 + 原片循环模式 12.2s~14.5s 黑场渐隐
  const halo0 = 1.0 - smoothstep(0.15, 1.45, t);
  const cornerPrism6 = smoothstep(5.1, 6.0, t) * (1.0 - smoothstep(6.4, 7.6, t));
  lensPass.uniforms.uLensHalo.value = manualMorphOverride !== null ? 0.0 : halo0;
  lensPass.uniforms.uCornerPrism.value = manualMorphOverride !== null ? 0.0 : cornerPrism6;
  lensPass.uniforms.uAberration.value = 0.0012 + warpAmount * 0.0022;

  const blackFade =
    CONFIG.originalLoop && CONFIG.fixedTime === null
      ? easeInOutCubic(rangeProgress(t, 12.1, 13.8))
      : 0.0;
  lensPass.uniforms.uBlackFade.value = blackFade;

  // 动态微调辉光：00:04~00:06 能量喷薄时增强璀璨度，00:10 全景保持晶钻熠熠生辉
  bloomPass.strength = 0.50 + eruptWarp * 0.14;

  if (t >= 11.8 && !CONFIG.originalLoop && !CONFIG.cleanMode) {
    upgradeUiUnlocked = true;
  }
  syncIntroClass(t);

  // 终章寄语出现时，在横屏下通过投影偏移把神树平移到右侧黄金分割位（不影响 360° 环绕轴心）
  const aspectNow = window.innerWidth / Math.max(window.innerHeight, 1);
  const wantShift =
    aspectNow > 1.15 && CONFIG.showWishCard && !CONFIG.cleanMode && (t >= 9.0 || manualMorphOverride !== null) ? 1 : 0;
  viewShift += (wantShift - viewShift) * (CONFIG.fixedTime !== null ? 1.0 : Math.min(1, dt * 2.2));
  if (viewShift > 0.002) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.setViewOffset(w, h, -w * 0.13 * viewShift, 0, w, h);
  } else if (camera.view && camera.view.enabled) {
    camera.clearViewOffset();
  }

  // 更新许愿彗星与四重宇宙共振状态
  const wishState = wishComet.update(dt);

  // 更新五大子场景
  sky.update(t, dt, warpAmount);
  galaxy.update(t, morph, currentRoll, wishState.shockState);
  tree.update(t, morph, wishState.treeResonance);
  ribbons.update(t, morph, wishState.treeResonance);
  orb.update(t, morph, wishState.orbBoost);

  // 更新 HUD 时间轴与终章寄语显隐
  const phase = getPhaseAt(t);
  if (hudClock) hudClock.textContent = `${t.toFixed(1).padStart(4, '0')}s`;
  if (hudBarFill) {
    const pct = clamp(t / CONFIG.cinematicDuration, 0, 1) * 100;
    hudBarFill.style.width = `${pct.toFixed(1)}%`;
  }
  if (hudPhase) hudPhase.textContent = phase.code;
  if (hudDesc) hudDesc.textContent = phase.desc;

  const showWishNow = (t >= 9.0 || manualMorphOverride !== null) && blackFade < 0.3;
  if (wishCard) wishCard.classList.toggle('is-visible', showWishNow);
  if (cosmosDock) cosmosDock.classList.toggle('is-awake', t >= 9.5 || manualMorphOverride !== null);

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
    t = (now - startMs) / 1000;
    if (CONFIG.originalLoop && t >= CONFIG.loopTotalDuration) {
      startMs = now;
      t = 0;
    }
  }

  renderFrame(t, CONFIG.fixedTime !== null ? 0 : dt);
}

// 供自动化逐帧视觉检验与任意时刻快照的确定性渲染接口
window.__COSMOS_RENDER_AT__ = (t) => {
  manualMorphOverride = null;
  freeOrbitActive = false;
  controls.enabled = false;
  CONFIG.fixedTime = t;
  renderFrame(t, 0);
};

window.__COSMOS_TRIGGER_WISH__ = (totalSec = 1.05) => {
  const baseT = CONFIG.fixedTime ?? 10.5;
  const savedFixed = CONFIG.fixedTime;
  CONFIG.fixedTime = null;
  wishComet.launchWishFromWorld(new THREE.Vector3(2.8, 2.2, 2.6));
  const steps = Math.max(1, Math.round(totalSec * 60));
  const stepDt = totalSec / steps;
  for (let i = 1; i <= steps; i++) {
    renderFrame(baseT + i * stepDt, stepDt);
  }
  CONFIG.fixedTime = savedFixed;
};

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
  wishComet.onResize();
});

requestAnimationFrame(animate);
