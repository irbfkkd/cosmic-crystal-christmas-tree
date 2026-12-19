import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { clamp, createRNG, lerp, smoothstep } from '../timeline.js';

/**
 * 1:1 复刻原片两类标志性流光丝带：
 * 1. 00:04.4 ~ 00:06.4 (step_49_shot_1 & step_29_shot_1): 贯穿树身中下部的炽烈斜掠白金-蓝紫棱镜光刃 + 柔和星爆光团（零生硬垂直细针！）
 * 2. 00:06.5 ~ 00:12.5 (step_35_shot_3 & step_45_shot_1): 紧密编织在树冠前方的丝绒白金斜向星河光带（首尾 14% 柔和羽化 + 背面自然隐入树冠，彻底杜绝生硬截断头！）
 */
export function createLightRibbons({ starTex, glintTex, streakTex, sunburstTex }) {
  const group = new THREE.Group();
  const rand = createRNG(93091069);
  const scale = CONFIG.particleScale;

  // ===== 1. 紧贴树冠编织的丝滑银金斜绕星河光带（主丝带 + 副轻纱伴带） =====
  function evalRibbonPos(s, phaseOffset = 0, turns = 3.25) {
    const y = lerp(0.22, 6.66, s);
    // radiusBias = 0.93：让光带像编织光纱一样嵌进树冠尖翼内部
    const coneR = lerp(4.10, 0.08, Math.pow(s, 0.88)) * 0.93;
    const theta = phaseOffset + s * Math.PI * 2.0 * turns;
    return new THREE.Vector3(Math.cos(theta) * coneR, y, Math.sin(theta) * coneR);
  }

  function buildWovenRibbon(phaseOffset, turns, baseHalfW) {
    const segs = 260;
    const pos = [];
    const uvs = [];
    const idx = [];
    for (let i = 0; i <= segs; i++) {
      const s = i / segs;
      const p = evalRibbonPos(s, phaseOffset, turns);
      const pN = evalRibbonPos(Math.min(1, s + 0.004), phaseOffset, turns);
      const tan = pN.clone().sub(p).normalize();
      const rad = new THREE.Vector3(p.x, 0, p.z).normalize();
      const side = new THREE.Vector3()
        .crossVectors(tan, rad)
        .normalize()
        .lerp(new THREE.Vector3(0, 1, 0), 0.45)
        .normalize();

      // 两端自然收尖，避免任何钝角几何截断！
      const endTaper = Math.sin(clamp(s, 0, 1) * Math.PI);
      const w = baseHalfW * lerp(1.30, 0.25, Math.pow(s, 0.82)) * (0.25 + 0.75 * Math.pow(endTaper, 0.45));
      pos.push(p.x - side.x * w, p.y - side.y * w, p.z - side.z * w);
      pos.push(p.x + side.x * w, p.y + side.y * w, p.z + side.z * w);
      uvs.push(s, 0, s, 1);
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setIndex(idx);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    return geo;
  }

  function makeWovenMat(opacityScale = 1.0, tintWarm = 1.0) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uOpacityScale: { value: opacityScale },
        uTintWarm: { value: tintWarm },
        uWarmCol: { value: new THREE.Color('#fad97a') },
        uCoolCol: { value: new THREE.Color('#c2d1ff') },
        uWishWaveY: { value: 9.0 },
        uWishStrength: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying float vFrontFace;
        varying float vWorldY;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldY = wp.y;
          vec3 radialW = normalize(vec3(wp.x, 0.0, wp.z) + vec3(0.0001));
          vec3 viewXZ = normalize(vec3(cameraPosition.x - wp.x, 0.0, cameraPosition.z - wp.z) + vec3(0.0001));
          // 前侧优雅高光，绕至左右树缘切线处平滑羽化溶入星尘，彻底杜绝任何生硬截断端头！
          vFrontFace = smoothstep(-0.18, 0.68, dot(radialW, viewXZ));
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        uniform float uOpacityScale;
        uniform float uTintWarm;
        uniform vec3 uWarmCol;
        uniform vec3 uCoolCol;
        uniform float uWishWaveY;
        uniform float uWishStrength;
        varying vec2 vUv;
        varying float vFrontFace;
        varying float vWorldY;

        void main() {
          if (uOpacity <= 0.004) discard;
          float d = (vUv.y - 0.5) * 2.0;
          float ad = abs(d);
          float core = exp(-ad * ad * 24.0);
          float halo = exp(-ad * ad * 4.2);
          float weave = 0.72 + 0.28 * sin(vUv.x * 34.0 - uTime * 3.4 + d * 7.0);
          float shimmer = 0.80 + 0.20 * sin(vUv.x * 110.0 + uTime * 6.0);
          float wishBand = exp(-pow((vWorldY - uWishWaveY) * 1.1, 2.0)) * uWishStrength;

          vec3 warmCol = mix(uWarmCol, vec3(1.0, 0.99, 0.96), clamp(core * 0.88 + wishBand * 0.4, 0.0, 1.0));
          vec3 coolCol = mix(uCoolCol, vec3(1.0), clamp(core * 0.88 + wishBand * 0.4, 0.0, 1.0));
          vec3 col = mix(coolCol, warmCol, uTintWarm * 0.78);

          // 首尾 18% 丝滑渐隐 + 切线外缘柔化至 8%，像纺在水晶树枝里的银金星纱！
          float endFade = smoothstep(0.0, 0.18, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
          float depthMask = mix(0.08, 1.0, vFrontFace);
          float alpha = (halo * 0.24 + core * 0.52 + wishBand * 0.42) * weave * shimmer * endFade * depthMask * uOpacity * uOpacityScale;
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col * (1.18 + wishBand * 0.55), clamp(alpha, 0.0, 0.96));
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }

  const mainWovenMat = makeWovenMat(0.92, 0.72);
  const subWovenMat = makeWovenMat(0.42, 0.22);

  const mainWoven = new THREE.Mesh(buildWovenRibbon(0.55, 3.35, 0.118), mainWovenMat);
  const subWoven = new THREE.Mesh(buildWovenRibbon(3.65, 3.15, 0.095), subWovenMat);
  mainWoven.renderOrder = 3;
  subWoven.renderOrder = 3;
  group.add(mainWoven, subWoven);

  // 伴随银金光带攀升的 5,200 颗极细金白星尘流
  const sparkCount = Math.round(5200 * scale);
  const sparkMeta = new Float32Array(sparkCount * 4);
  const sparkSeed = new Float32Array(sparkCount * 3);
  const dummyPos = new Float32Array(sparkCount * 3);
  for (let i = 0; i < sparkCount; i++) {
    sparkMeta[i * 4] = rand();
    sparkMeta[i * 4 + 1] = (rand() + rand() - 1.0) * 0.24;
    sparkMeta[i * 4 + 2] = (rand() + rand() - 1.0) * 0.18;
    sparkMeta[i * 4 + 3] = 0.038 + rand() * 0.068;
    sparkSeed[i * 3] = 0.28 + Math.pow(rand(), 3.4) * 1.15;
    sparkSeed[i * 3 + 1] = rand() * Math.PI * 2;
    sparkSeed[i * 3 + 2] = rand();
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(dummyPos, 3));
  sparkGeo.setAttribute('aMeta', new THREE.BufferAttribute(sparkMeta, 4));
  sparkGeo.setAttribute('aSeed', new THREE.BufferAttribute(sparkSeed, 3));
  const sparkMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uSparkCol: { value: new THREE.Color('#fad97a') },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
      uMap: { value: starTex },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vTw;
      void main() {
        float s = fract(aMeta.x + uTime * aMeta.w);
        float y = mix(0.22, 6.66, s) + aMeta.z;
        float coneR = mix(4.10, 0.08, pow(s, 0.88)) * 0.93 + aMeta.y;
        float theta = 0.55 + s * 6.2831853 * 3.35;
        vec4 mvPosition = modelViewMatrix * vec4(cos(theta) * coneR, y, sin(theta) * coneR, 1.0);
        vTw = 0.45 + 0.55 * sin(uTime * 4.2 + aSeed.y);
        gl_PointSize = clamp(aSeed.x * uPixelRatio * (28.0 / max(-mvPosition.z, 1.0)), 1.0, 9.5);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      uniform vec3 uSparkCol;
      varying float vTw;
      void main() {
        if (uOpacity <= 0.004) discard;
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.015) discard;
        vec3 col = mix(uSparkCol, vec3(1.0), tex.r * 0.65);
        gl_FragColor = vec4(col * 1.12, tex.a * vTw * uOpacity * 0.62);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ribbonSparks = new THREE.Points(sparkGeo, sparkMat);
  ribbonSparks.frustumCulled = false;
  group.add(ribbonSparks);

  // ===== 2. 00:04.4 ~ 00:06.4 专属「贯穿树心的电影斜掠极光棱镜光刃 + 柔和太阳星爆核」（1:1 复刻 step_49_shot_1 & step_29_shot_1！） =====
  const flareGroup = new THREE.Group();
  group.add(flareGroup);

  const diagBeamMat = new THREE.SpriteMaterial({
    map: streakTex,
    color: new THREE.Color('#fff9e6'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const diagBeam = new THREE.Sprite(diagBeamMat);
  diagBeam.scale.set(9.8, 1.25, 1);
  diagBeamMat.rotation = 0.30;
  flareGroup.add(diagBeam);

  // 蓝青极光棱镜光层（贴合在白金主光刃下方）
  const cyanBeamMat = new THREE.SpriteMaterial({
    map: streakTex,
    color: new THREE.Color('#38bdf8'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cyanBeam = new THREE.Sprite(cyanBeamMat);
  cyanBeam.position.set(0.08, -0.14, -0.04);
  cyanBeam.scale.set(8.6, 1.75, 1);
  cyanBeamMat.rotation = 0.30;
  flareGroup.add(cyanBeam);

  // 薰衣草紫红霓光伴层（还原 step_49_shot_1 & step_29_shot_1 底部极光紫红波光！）
  const violetBeamMat = new THREE.SpriteMaterial({
    map: streakTex,
    color: new THREE.Color('#c084fc'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const violetBeam = new THREE.Sprite(violetBeamMat);
  violetBeam.position.set(-0.22, -0.24, -0.06);
  violetBeam.scale.set(8.2, 2.25, 1);
  violetBeamMat.rotation = 0.33;
  flareGroup.add(violetBeam);

  // 柔和的中心太阳星爆光核（改用 sunburst + starTex，彻底告别右侧僵硬垂直细长激光十字！）
  const burstRaysMat = new THREE.SpriteMaterial({
    map: sunburstTex,
    color: new THREE.Color('#fff7d6'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const burstRays = new THREE.Sprite(burstRaysMat);
  burstRays.position.set(-0.28, -0.05, 0.08);
  flareGroup.add(burstRays);

  const burstGlowMat = new THREE.SpriteMaterial({
    map: starTex,
    color: new THREE.Color('#ffffff'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const burstGlow = new THREE.Sprite(burstGlowMat);
  burstGlow.position.set(-0.28, -0.05, 0.10);
  flareGroup.add(burstGlow);

  // 树顶特写（00:07.3 & 00:11.4）斜绕树尖金带上的精致小巧钻星节点（精准落在树尖流金光带上！）
  const peakGlintMat = new THREE.SpriteMaterial({
    map: glintTex,
    color: new THREE.Color('#fff5d1'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const peakGlint = new THREE.Sprite(peakGlintMat);
  peakGlint.position.set(0.06, 6.08, 0.36);
  peakGlint.scale.set(0.58, 0.58, 1);
  peakGlint.renderOrder = 6;
  group.add(peakGlint);

  // 树顶特写专用紧贴尖峰斜掠的金白细光带（精准贴合树尖雪峰，绝不突兀刺出黑场！）
  const peakSlashMat = new THREE.SpriteMaterial({
    map: streakTex,
    color: new THREE.Color('#fff4c4'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const peakSlash = new THREE.Sprite(peakSlashMat);
  peakSlash.position.set(-0.02, 5.96, 0.34);
  peakSlash.scale.set(1.12, 0.22, 1);
  peakSlashMat.rotation = 0.46;
  peakSlash.renderOrder = 6;
  group.add(peakSlash);

  function applyPalette(palette) {
    mainWovenMat.uniforms.uWarmCol.value.copy(palette.ribbonWarm);
    mainWovenMat.uniforms.uCoolCol.value.copy(palette.ribbonCool);
    subWovenMat.uniforms.uWarmCol.value.copy(palette.ribbonWarm);
    subWovenMat.uniforms.uCoolCol.value.copy(palette.ribbonCool);
    sparkMat.uniforms.uSparkCol.value.copy(palette.ribbonWarm);
  }

  function update(t, morph, wishWaveY = 9.0, wishStrength = 0.0) {
    // 00:08.1 之前完全隐藏，零杂线干扰奇点/大爆炸/漩涡
    group.visible = t > 8.10 && morph > 0.15;
    if (!group.visible) return;

    // 仅让树冠编织光带与星尘随圣诞树同步自转；斜掠电影光刃与树顶特写高光保持世界坐标正对镜头！
    const treeSpinY = t * 0.14 * morph;
    mainWoven.rotation.y = treeSpinY;
    subWoven.rotation.y = treeSpinY;
    ribbonSparks.rotation.y = treeSpinY;

    // 紧贴树冠编织的白金斜绕星河带（00:09.6 起渐显，00:10.5~00:15.0 璀璨绕枝）
    const wovenVis = smoothstep(9.55, 10.65, t) * morph;
    mainWoven.visible = wovenVis > 0.005;
    subWoven.visible = wovenVis > 0.005;
    ribbonSparks.visible = wovenVis > 0.005;
    if (wovenVis > 0.005) {
      mainWovenMat.uniforms.uTime.value = t;
      mainWovenMat.uniforms.uOpacity.value = wovenVis * 0.86;
      mainWovenMat.uniforms.uWishWaveY.value = wishWaveY;
      mainWovenMat.uniforms.uWishStrength.value = wishStrength;
      subWovenMat.uniforms.uTime.value = t;
      subWovenMat.uniforms.uOpacity.value = wovenVis * 0.78;
      subWovenMat.uniforms.uWishWaveY.value = wishWaveY;
      subWovenMat.uniforms.uWishStrength.value = wishStrength;
      sparkMat.uniforms.uTime.value = t;
      sparkMat.uniforms.uOpacity.value = wovenVis * (1.0 + wishStrength * 0.35);
    }

    // 00:08.15 ~ 00:10.65 世界坐标正对镜头的斜掠白金-蓝紫极光光刃（精准对应 step_77_shot_9~11 & step_83_shot_1！）
    const slashVis = smoothstep(8.15, 8.85, t) * (1.0 - smoothstep(10.05, 10.65, t));
    flareGroup.visible = slashVis > 0.005;
    if (flareGroup.visible) {
      const p = smoothstep(8.15, 10.25, t);
      flareGroup.position.set(lerp(-0.26, -0.10, p), lerp(1.22, 2.24, p), 1.68);
      diagBeam.scale.set(lerp(6.8, 8.8, p), lerp(0.82, 1.08, p), 1);
      cyanBeam.scale.set(lerp(6.4, 7.8, p), lerp(1.35, 1.55, p), 1);
      violetBeam.scale.set(lerp(6.2, 7.4, p), lerp(1.65, 1.85, p), 1);

      const intensity = lerp(0.68, 0.95, p) * slashVis;
      diagBeamMat.opacity = intensity;
      cyanBeamMat.opacity = intensity * lerp(0.76, 0.48, p);
      violetBeamMat.opacity = intensity * lerp(0.68, 0.52, p);
      burstRaysMat.opacity = intensity * 0.62;
      burstRaysMat.rotation = t * 0.12;
      burstRays.scale.setScalar(lerp(1.45, 1.85, p) + Math.sin(t * 7.0) * 0.12);
      burstGlowMat.opacity = intensity * 0.72;
      burstGlow.scale.setScalar(lerp(0.85, 1.12, p) + Math.sin(t * 7.0) * 0.08);
    }

    // 00:10.4 ~ 00:12.3 巨球特写期树尖斜绕金带的高光与钻星节点（step_83_shot_2~5）
    const closeOrbWin = smoothstep(10.35, 10.85, t) * (1.0 - smoothstep(11.85, 12.45, t));
    peakGlint.visible = closeOrbWin > 0.01;
    peakSlash.visible = closeOrbWin > 0.01;
    if (peakGlint.visible) {
      peakGlintMat.opacity = closeOrbWin * (0.72 + 0.28 * Math.sin(t * 5.5));
      peakSlashMat.opacity = closeOrbWin * 0.80;
    }
  }

  function onResize() {
    sparkMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio, 1.5);
  }

  return { group, applyPalette, update, onResize };
}
