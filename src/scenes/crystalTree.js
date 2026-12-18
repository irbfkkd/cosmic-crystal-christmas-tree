import * as THREE from 'three';
import { CONFIG, THEMES } from '../config.js';
import { clamp, createRNG, lerp } from '../timeline.js';

/**
 * 1:1 原片电影级「星河拉丝水晶神树」核心渲染器（彻底摒弃塑料几何伞裙！）
 * 由四层纯光学微结构精密融合，精准复刻原片 00:04 / 00:06 / 00:10 的真实质感：
 * 1. 420 根流光拉丝水晶光丝（Spun-Glass Gossamer Filaments）：沿双曲树身自然垂落并向枝尖拂展，复刻 00:04/00:06 如流银星丝般的极光光幕
 * 2. 280 团树心体积星雾（Soft Volumetric Starlight Mist）：零硬边柔雾赋予树冠通透丰盈的银紫金内发光体积感
 * 3. 56,000 颗羽状分叉枝梢星钻粒子（GPU 实时星漩⇄神树量子形变）：按 8 层自然错落的针叶枝杈与冰霜尖端密聚，彻底告别平滑圆锥感
 * 4. 880 颗多尺度四芒十字宝石星闪（含 95 颗主视觉璀璨英雄星芒）：暖金、玫粉、电光青、星云紫与纯钻白五色耀眼交织
 */

const BOUGH_TIERS = [
  { yRoot: 6.62, yTip: 5.55, rMax: 0.92, branches: 10, droop: 0.42 },
  { yRoot: 5.92, yTip: 4.72, rMax: 1.40, branches: 12, droop: 0.52 },
  { yRoot: 5.18, yTip: 3.88, rMax: 1.88, branches: 14, droop: 0.60 },
  { yRoot: 4.40, yTip: 3.04, rMax: 2.34, branches: 16, droop: 0.68 },
  { yRoot: 3.60, yTip: 2.22, rMax: 2.78, branches: 18, droop: 0.74 },
  { yRoot: 2.78, yTip: 1.42, rMax: 3.22, branches: 20, droop: 0.80 },
  { yRoot: 1.98, yTip: 0.68, rMax: 3.64, branches: 22, droop: 0.86 },
  { yRoot: 1.22, yTip: 0.14, rMax: 4.02, branches: 25, droop: 0.78 },
];

export function createCrystalTree({ glowTex, glintTex, mistTex }) {
  const group = new THREE.Group();
  const rand = createRNG(20261225);
  const scale = CONFIG.particleScale;

  // =========================================================================
  // 1. 420 根流光拉丝冰晶光丝（合并单网格单次 DrawCall，复刻 00:04 / 00:06 / 00:10 拉丝星幕）
  // =========================================================================
  const strandCount = Math.round(420 * Math.max(scale, 0.72));
  const segsPerStrand = 18;
  const fPos = [];
  const fUvs = [];
  const fMeta = []; // x: strandSeed, y: heightOrder, z: galaxyRadius, w: galaxyAngle
  const fIdx = [];

  let vCursor = 0;
  for (let sIdx = 0; sIdx < strandCount; sIdx++) {
    const tierIdx = Math.min(BOUGH_TIERS.length - 1, Math.floor(Math.pow(rand(), 0.75) * BOUGH_TIERS.length));
    const tier = BOUGH_TIERS[tierIdx];
    const isLongSpireStrand = sIdx < strandCount * 0.24;

    const baseTheta = rand() * Math.PI * 2;
    const swirlDelta = (rand() < 0.5 ? 1 : -1) * (0.28 + rand() * 0.55);
    const yStart = isLongSpireStrand ? 6.62 - rand() * 0.65 : tier.yRoot + (rand() - 0.5) * 0.3;
    const yEnd = isLongSpireStrand ? 0.22 + rand() * 2.4 : tier.yTip + (rand() - 0.5) * 0.28;
    const envelopeAtEnd = lerp(3.72, 0.18, Math.pow(clamp(yEnd / 6.7, 0, 1), 0.88));
    const rStart = isLongSpireStrand ? 0.02 + rand() * 0.08 : lerp(0.08, tier.rMax * 0.25, rand());
    const rEnd = isLongSpireStrand
      ? envelopeAtEnd * (0.68 + rand() * 0.26)
      : tier.rMax * (0.76 + rand() * 0.22);

    const strandSeed = rand();
    const gR = 2.0 + rand() * 5.8;
    const gA = baseTheta;
    const baseWidth = isLongSpireStrand ? 0.032 + rand() * 0.024 : 0.028 + rand() * 0.026;

    const pts = [];
    for (let j = 0; j <= segsPerStrand; j++) {
      const p = j / segsPerStrand;
      // 凹面双曲喇叭弧线：顶端笔直陡峭，向枝梢优雅甩出飘逸尾翼！
      const r = lerp(rStart, rEnd, Math.pow(p, 1.55));
      const y = lerp(yStart, yEnd, Math.pow(p, 0.85)) + Math.sin(p * Math.PI) * 0.12;
      const th = baseTheta + swirlDelta * Math.pow(p, 1.25);
      pts.push(new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r));
    }

    for (let j = 0; j <= segsPerStrand; j++) {
      const p = j / segsPerStrand;
      const curr = pts[j];
      const next = pts[Math.min(segsPerStrand, j + 1)];
      const prev = pts[Math.max(0, j - 1)];
      const tan = next.clone().sub(prev).normalize();
      const radOut = new THREE.Vector3(curr.x, 0.01, curr.z).normalize();
      const side = new THREE.Vector3().crossVectors(tan, radOut).normalize();

      // 两端细尖如发丝，中段盈润透亮
      const w = baseWidth * Math.sin(p * Math.PI) * 1.15;

      fPos.push(curr.x - side.x * w, curr.y - side.y * w, curr.z - side.z * w);
      fPos.push(curr.x + side.x * w, curr.y + side.y * w, curr.z + side.z * w);
      fUvs.push(p, 0, p, 1);

      const hOrder = clamp(curr.y / 6.8, 0, 1);
      fMeta.push(strandSeed, hOrder, gR, gA);
      fMeta.push(strandSeed, hOrder, gR, gA);
    }

    for (let j = 0; j < segsPerStrand; j++) {
      const a = vCursor + j * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      fIdx.push(a, b, c, b, d, c);
    }
    vCursor += (segsPerStrand + 1) * 2;
  }

  const filamentGeo = new THREE.BufferGeometry();
  filamentGeo.setIndex(fIdx);
  filamentGeo.setAttribute('position', new THREE.Float32BufferAttribute(fPos, 3));
  filamentGeo.setAttribute('uv', new THREE.Float32BufferAttribute(fUvs, 2));
  filamentGeo.setAttribute('aMeta', new THREE.Float32BufferAttribute(fMeta, 4));

  const filamentMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMorph: { value: 0 },
      uEruptBoost: { value: 0 },
      uResonanceY: { value: -10.0 },
      uResonanceBoost: { value: 0.0 },
      uColPrimary: { value: new THREE.Color(0xeef2ff) },
      uColSecondary: { value: new THREE.Color(0x7dd3fc) },
      uColAccent: { value: new THREE.Color(0xc4b5fd) },
      uColGold: { value: new THREE.Color(0xfef08a) },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uMorph;

      varying vec2 vUv;
      varying float vSeed;
      varying float vHeight;
      varying float vLocalM;
      varying vec3 vWorldPos;

      void main() {
        vUv = uv;
        vSeed = aMeta.x;
        vHeight = aMeta.y;

        float delay = aMeta.y * 0.25 + aMeta.x * 0.08;
        float localM = smoothstep(delay, min(delay + 0.65, 1.0), uMorph);
        vLocalM = localM;

        float gA = aMeta.w - uTime * 0.35 + uv.x * 1.1;
        float gR = aMeta.z * (0.65 + uv.x * 0.55);
        vec3 galPos = vec3(cos(gA) * gR, 0.04, sin(gA) * gR);

        // 螺旋拔地扭转与微风拂动
        float twist = (1.0 - localM) * 3.4;
        float ct = cos(twist);
        float st = sin(twist);
        vec3 blended = mix(galPos, position, localM);
        float sway = sin(uTime * 1.8 + aMeta.x * 18.0 + uv.x * 4.0) * 0.04 * uv.x * localM;
        vec3 pos = vec3(
          blended.x * ct - blended.z * st + sway,
          blended.y,
          blended.x * st + blended.z * ct
        );

        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uEruptBoost;
      uniform float uResonanceY;
      uniform float uResonanceBoost;
      uniform vec3 uColPrimary;
      uniform vec3 uColSecondary;
      uniform vec3 uColAccent;
      uniform vec3 uColGold;

      varying vec2 vUv;
      varying float vSeed;
      varying float vHeight;
      varying float vLocalM;
      varying vec3 vWorldPos;

      void main() {
        if (vLocalM <= 0.03) discard;
        // 丝滑纤维横截面高斯软边（绝无硬多边形边缘！）
        float crossD = (vUv.y - 0.5) * 2.0;
        float threadProfile = exp(-crossD * crossD * 5.5);
        float alongFade = sin(vUv.x * 3.14159);

        float pulse = 0.62 + 0.38 * sin(vUv.x * 16.0 - uTime * 3.6 + vSeed * 25.0);
        float resWave = exp(-pow((vWorldPos.y - uResonanceY) * 1.6, 2.0)) * uResonanceBoost;

        vec3 col = mix(uColAccent, uColSecondary, vSeed);
        col = mix(col, uColPrimary, 0.52 + (1.0 - vUv.x) * 0.35);
        col = mix(col, uColGold * 1.3, clamp(resWave * 0.8 + uEruptBoost * 0.22 * vUv.x, 0.0, 0.85));

        // 00:04/00:06 仰视喷薄阶段拉丝光幕丝绸感更强，全景时轻盈通透衬托满树宝石星芒
        float alpha = threadProfile * alongFade * pulse * (0.14 + uEruptBoost * 0.16 + resWave * 0.22) * smoothstep(0.03, 0.35, vLocalM);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col * (1.05 + uEruptBoost * 0.45 + resWave * 0.6), clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const filamentMesh = new THREE.Mesh(filamentGeo, filamentMat);
  filamentMesh.frustumCulled = false;
  group.add(filamentMesh);

  // =========================================================================
  // 2. 280 团树心体积星雾（零硬边柔光，赋予神树如银河星云般丰润的内发光层次）
  // =========================================================================
  const mistCount = 280;
  const mistPos = new Float32Array(mistCount * 3);
  const mistMeta = new Float32Array(mistCount * 3); // size, phase, tint
  const mistCol = new Float32Array(mistCount * 3);

  for (let i = 0; i < mistCount; i++) {
    const h = Math.pow(rand(), 0.78); // 0 = 底层, 1 = 树尖
    const y = lerp(0.35, 6.55, h);
    const maxR = lerp(3.15, 0.12, Math.pow(h, 0.92));
    const r = Math.pow(rand(), 0.65) * maxR * 0.78;
    const th = rand() * Math.PI * 2;

    mistPos[i * 3] = Math.cos(th) * r;
    mistPos[i * 3 + 1] = y;
    mistPos[i * 3 + 2] = Math.sin(th) * r;

    mistMeta[i * 3] = lerp(2.2, 0.65, h) * (0.75 + rand() * 0.55);
    mistMeta[i * 3 + 1] = rand() * Math.PI * 2;
    mistMeta[i * 3 + 2] = rand();
  }

  const mistGeo = new THREE.BufferGeometry();
  mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3));
  mistGeo.setAttribute('aMeta', new THREE.BufferAttribute(mistMeta, 3));
  mistGeo.setAttribute('color', new THREE.BufferAttribute(mistCol, 3));

  const mistMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMorph: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uMap: { value: mistTex },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aMeta;
      uniform float uTime;
      uniform float uMorph;
      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vColor = color;
        float hNorm = clamp(position.y / 6.8, 0.0, 1.0);
        float lm = smoothstep(hNorm * 0.25, min(hNorm * 0.25 + 0.65, 1.0), uMorph);
        vec3 pos = vec3(position.x * lm, position.y * lm, position.z * lm);
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        float breathe = 0.85 + 0.15 * sin(uTime * 1.4 + aMeta.y);
        vAlpha = 0.052 * breathe * smoothstep(0.15, 0.85, lm);
        gl_PointSize = clamp(aMeta.x * uPixelRatio * (115.0 / max(-mvPosition.z, 1.2)), 6.0, 165.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.002) discard;
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.01) discard;
        gl_FragColor = vec4(vColor, tex.a * vAlpha);
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mistCloud = new THREE.Points(mistGeo, mistMat);
  mistCloud.frustumCulled = false;
  group.add(mistCloud);

  // =========================================================================
  // 3. 56,000 颗羽状针叶星钻粒子（自然分叉枝梢 + 璀璨银白冰霜尖端 + GPU 星漩形变）
  // =========================================================================
  const particleCount = Math.round(56000 * scale);
  const pTreePos = new Float32Array(particleCount * 3);
  const pGalaxy = new Float32Array(particleCount * 4);
  const pMeta = new Float32Array(particleCount * 3); // size, phase, role
  const pTipBias = new Float32Array(particleCount); // 越靠近枝尖越亮白璀璨
  const pColors = new Float32Array(particleCount * 3);

  // 预生成 8 层自然错落的立体主枝骨骼
  const allBranches = [];
  for (let k = 0; k < BOUGH_TIERS.length; k++) {
    const tSpec = BOUGH_TIERS[k];
    for (let b = 0; b < tSpec.branches; b++) {
      const baseAngle = (b / tSpec.branches) * Math.PI * 2 + k * 0.41 + (rand() - 0.5) * 0.24;
      const lenScale = 0.84 + rand() * 0.28;
      allBranches.push({
        tierIdx: k,
        yRoot: tSpec.yRoot + (rand() - 0.5) * 0.24,
        yTip: tSpec.yTip + (rand() - 0.5) * 0.22,
        rLen: tSpec.rMax * lenScale,
        angle: baseAngle,
        droop: tSpec.droop * (0.8 + rand() * 0.4),
        weight: Math.pow(tSpec.rMax, 1.05),
      });
    }
  }
  const totalBranchWeight = allBranches.reduce((acc, b) => acc + b.weight, 0);
  function pickBranch() {
    let target = rand() * totalBranchWeight;
    for (let i = 0; i < allBranches.length; i++) {
      target -= allBranches[i].weight;
      if (target <= 0) return allBranches[i];
    }
    return allBranches[allBranches.length - 1];
  }

  for (let i = 0; i < particleCount; i++) {
    let tx, ty, tz, tipFactor;

    if (i < particleCount * 0.78) {
      // 78%：密聚于 8 层自然羽状主枝与侧生松针小杈，塑造原片 00:10 锯齿羽状闪耀树冠轮廓！
      const br = pickBranch();
      const s = Math.pow(rand(), 0.68);
      const rCore = br.rLen * s;
      const droopY = lerp(br.yRoot, br.yTip, Math.pow(s, 0.92)) - Math.sin(s * Math.PI) * br.droop * 0.16;

      const subSpread = (rand() < 0.5 ? 1 : -1) * Math.pow(rand(), 1.35) * (0.14 + 0.42 * (1.0 - s * 0.45));
      const featherAngle = br.angle + subSpread * 0.48;
      const featherR = rCore + Math.abs(subSpread) * 0.20;
      const verticalFluff = (rand() + rand() - 1.0) * (0.12 + (1.0 - s) * 0.18);

      tx = Math.cos(featherAngle) * featherR;
      ty = Math.max(0.05, droopY + verticalFluff);
      tz = Math.sin(featherAngle) * featherR;
      tipFactor = clamp(Math.pow(s, 1.8), 0, 1);
    } else if (i < particleCount * 0.88) {
      // 10%：底部低矮羽枝星尘填实树底中心，与银河底座自然融为一体（消除底心空洞）
      const r = Math.pow(rand(), 0.75) * 3.65;
      const th = rand() * Math.PI * 2;
      tx = Math.cos(th) * r;
      ty = 0.06 + rand() * (1.05 * (1.0 - r / 4.2));
      tz = Math.sin(th) * r;
      tipFactor = clamp(r / 3.65, 0, 1);
    } else {
      // 12%：树冠表层垂落的双曲流银光丝尘幕
      const h = Math.pow(rand(), 0.85);
      const y = lerp(0.18, 6.74, h);
      const coneR = lerp(3.68, 0.05, Math.pow(h, 0.85));
      const r = coneR * (0.72 + rand() * 0.28);
      const th = rand() * Math.PI * 2;
      tx = Math.cos(th) * r;
      ty = y;
      tz = Math.sin(th) * r;
      tipFactor = clamp(0.45 + rand() * 0.55, 0, 1);
    }

    pTreePos[i * 3] = tx;
    pTreePos[i * 3 + 1] = ty;
    pTreePos[i * 3 + 2] = tz;
    pTipBias[i] = tipFactor;

    // 对应的银河漩涡轨道态（95% 分布于双环与 4 条对数旋臂，保证 00:02 漩涡中心深邃纯净）
    const arm = i % 4;
    const gR = rand() < 0.05 ? 0.35 + rand() * 1.45 : 2.02 + Math.pow(rand(), 1.25) * 6.5;
    const gAngle = (arm / 4) * Math.PI * 2 + gR * 0.64 + (rand() + rand() - 1.0) * (0.24 + gR * 0.09);
    const gY = (rand() + rand() - 1.0) * (0.025 + gR * 0.012);
    const gOmega = (0.58 / Math.pow(gR + 0.45, 0.62)) * (0.85 + rand() * 0.3);

    pGalaxy[i * 4] = gR;
    pGalaxy[i * 4 + 1] = gAngle;
    pGalaxy[i * 4 + 2] = gY;
    pGalaxy[i * 4 + 3] = gOmega;

    pMeta[i * 3] = 0.28 + Math.pow(rand(), 3.2) * 1.45 + tipFactor * 0.22;
    pMeta[i * 3 + 1] = rand() * Math.PI * 2;
    pMeta[i * 3 + 2] = rand();
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pTreePos, 3));
  pGeo.setAttribute('aGalaxy', new THREE.BufferAttribute(pGalaxy, 4));
  pGeo.setAttribute('aMeta', new THREE.BufferAttribute(pMeta, 3));
  pGeo.setAttribute('aTip', new THREE.BufferAttribute(pTipBias, 1));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3));

  const pMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMorph: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uResonanceY: { value: -10.0 },
      uResonanceBoost: { value: 0.0 },
      uGoldColor: { value: new THREE.Color(0xfef08a) },
      uMap: { value: glowTex },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aGalaxy;
      attribute vec3 aMeta;
      attribute float aTip;

      uniform float uTime;
      uniform float uMorph;
      uniform float uPixelRatio;
      uniform float uResonanceY;
      uniform float uResonanceBoost;
      uniform vec3 uGoldColor;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float gR = aGalaxy.x;
        float gTheta = aGalaxy.y - uTime * aGalaxy.w;
        vec3 galPos = vec3(cos(gTheta) * gR, aGalaxy.z, sin(gTheta) * gR);

        float heightNorm = clamp(position.y / 6.8, 0.0, 1.0);
        float delay = heightNorm * 0.28 + aMeta.z * 0.08;
        float localM = smoothstep(delay, min(delay + 0.62, 1.0), uMorph);

        // 00:04 螺旋喷薄气旋弧线
        float vortexSpin = (1.0 - localM) * (4.0 + heightNorm * 2.4);
        float cs = cos(vortexSpin);
        float ss = sin(vortexSpin);

        float treeSpin = uTime * 0.14 * localM;
        float cts = cos(treeSpin);
        float sts = sin(treeSpin);
        vec3 spunTree = vec3(
          position.x * cts - position.z * sts,
          position.y + sin(uTime * 1.9 + aMeta.y) * 0.022,
          position.x * sts + position.z * cts
        );

        vec3 blended = mix(galPos, spunTree, localM);
        float midArch = sin(localM * 3.14159);
        vec3 pos = vec3(
          blended.x * cs - blended.z * ss,
          blended.y + midArch * 0.35 * heightNorm,
          blended.x * ss + blended.z * cs
        );

        float resWave = exp(-pow((pos.y - uResonanceY) * 1.8, 2.0)) * uResonanceBoost;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        float twinkle = 0.45 + 0.55 * sin(uTime * (2.4 + aMeta.z * 4.2) + aMeta.y);

        // 枝尖自然提亮为晶钻银白霜光，中段保持高饱和五彩宝石星尘，呈现原片 00:10 绝美层次！
        vec3 col = mix(color, vec3(0.96, 0.98, 1.0), aTip * 0.38 * localM);
        vColor = mix(col, uGoldColor * 1.45, clamp(resWave * 0.82 + midArch * 0.2, 0.0, 1.0));
        vAlpha = twinkle * (0.34 + aTip * 0.26 + resWave * 0.4);

        float sz = aMeta.x * (1.0 + midArch * 0.3 + resWave * 0.55) * uPixelRatio * (38.0 / max(-mvPosition.z, 1.0));
        gl_PointSize = clamp(sz, 1.0, 28.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.015) discard;
        gl_FragColor = vec4(vColor * (0.9 + tex.r * 0.72), tex.a * clamp(vAlpha, 0.0, 1.0));
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const treeParticles = new THREE.Points(pGeo, pMat);
  treeParticles.frustumCulled = false;
  group.add(treeParticles);

  // =========================================================================
  // 4. 880 颗多尺度四芒十字宝石星芒（含 95 颗主视觉璀璨大星芒，还原 00:10 满树星钻爆闪！）
  // =========================================================================
  const glintCount = Math.round(880 * Math.max(scale, 0.75));
  const gTreePos = new Float32Array(glintCount * 3);
  const gGalaxy = new Float32Array(glintCount * 4);
  const gMeta = new Float32Array(glintCount * 3); // size, phase, role
  const gColors = new Float32Array(glintCount * 3);

  for (let i = 0; i < glintCount; i++) {
    const br = pickBranch();
    const isHero = i < Math.round(95 * Math.max(scale, 0.75));
    const s = isHero ? 0.45 + rand() * 0.55 : 0.25 + rand() * 0.75;
    const r = br.rLen * s * (0.92 + rand() * 0.14);
    const a = br.angle + (rand() - 0.5) * 0.28;
    const y = lerp(br.yRoot, br.yTip, Math.pow(s, 0.92)) + (rand() - 0.5) * 0.16;

    gTreePos[i * 3] = Math.cos(a) * r;
    gTreePos[i * 3 + 1] = Math.max(0.12, y);
    gTreePos[i * 3 + 2] = Math.sin(a) * r;

    const gR = 2.02 + rand() * 5.8;
    const gA = rand() * Math.PI * 2;
    gGalaxy[i * 4] = gR;
    gGalaxy[i * 4 + 1] = gA;
    gGalaxy[i * 4 + 2] = (rand() - 0.5) * 0.06;
    gGalaxy[i * 4 + 3] = 0.45 / Math.pow(gR + 0.5, 0.6);

    gMeta[i * 3] = isHero ? 6.8 + rand() * 4.8 : 2.2 + Math.pow(rand(), 1.9) * 3.8;
    gMeta[i * 3 + 1] = rand() * Math.PI * 2;
    gMeta[i * 3 + 2] = rand();
  }

  const gGeo = new THREE.BufferGeometry();
  gGeo.setAttribute('position', new THREE.BufferAttribute(gTreePos, 3));
  gGeo.setAttribute('aGalaxy', new THREE.BufferAttribute(gGalaxy, 4));
  gGeo.setAttribute('aMeta', new THREE.BufferAttribute(gMeta, 3));
  gGeo.setAttribute('color', new THREE.BufferAttribute(gColors, 3));

  const gMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMorph: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uResonanceY: { value: -10.0 },
      uResonanceBoost: { value: 0.0 },
      uMap: { value: glintTex },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aGalaxy;
      attribute vec3 aMeta;

      uniform float uTime;
      uniform float uMorph;
      uniform float uPixelRatio;
      uniform float uResonanceY;
      uniform float uResonanceBoost;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float gTheta = aGalaxy.y - uTime * aGalaxy.w;
        vec3 galPos = vec3(cos(gTheta) * aGalaxy.x, aGalaxy.z, sin(gTheta) * aGalaxy.x);

        float heightNorm = clamp(position.y / 6.8, 0.0, 1.0);
        float localM = smoothstep(heightNorm * 0.28, min(heightNorm * 0.28 + 0.62, 1.0), uMorph);

        float treeSpin = uTime * 0.14 * localM;
        float ct = cos(treeSpin);
        float st = sin(treeSpin);
        vec3 spunTree = vec3(
          position.x * ct - position.z * st,
          position.y,
          position.x * st + position.z * ct
        );

        vec3 pos = mix(galPos, spunTree, localM);
        float resWave = exp(-pow((pos.y - uResonanceY) * 1.8, 2.0)) * uResonanceBoost;

        float rawSin = 0.5 + 0.5 * sin(uTime * (2.6 + aMeta.z * 3.6) + aMeta.y);
        float flash = 0.36 + 0.64 * pow(rawSin, 2.1);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        vColor = color * (1.12 + flash * 0.52 + resWave * 0.85);
        vAlpha = flash * mix(0.32, 0.98, localM) + resWave * 0.38;

        float sz = aMeta.x * (0.76 + flash * 0.44 + resWave * 0.45) * uPixelRatio * (52.0 / max(-mvPosition.z, 1.0));
        gl_PointSize = clamp(sz, 2.0, 92.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.01) discard;
        vec3 col = mix(vColor, vec3(1.0), pow(tex.r, 3.8) * 0.45);
        gl_FragColor = vec4(col, tex.a * clamp(vAlpha, 0.0, 1.0));
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const jewelGlints = new THREE.Points(gGeo, gMat);
  jewelGlints.frustumCulled = false;
  group.add(jewelGlints);

  // ===== 主题色彩应用 =====
  function applyTheme(themeKey) {
    const th = THEMES[themeKey] || THEMES.opal;
    const cPrim = new THREE.Color(th.veilPrimary);
    const cSec = new THREE.Color(th.veilSecondary);
    const cAcc = new THREE.Color(th.veilAccent);
    const cGold = new THREE.Color(th.glintA);
    const cPink = new THREE.Color(th.glintB);
    const cCyan = new THREE.Color(th.glintC);
    const cWhite = new THREE.Color(th.glintD);

    filamentMat.uniforms.uColPrimary.value.copy(cPrim).lerp(cWhite, 0.35);
    filamentMat.uniforms.uColSecondary.value.copy(cSec);
    filamentMat.uniforms.uColAccent.value.copy(cAcc);
    filamentMat.uniforms.uColGold.value.copy(cGold);

    pMat.uniforms.uGoldColor.value.copy(cGold);

    const mColAttr = mistGeo.getAttribute('color');
    for (let i = 0; i < mistCount; i++) {
      const s = mistMeta[i * 3 + 2];
      const col = s < 0.38 ? cAcc : s < 0.68 ? cSec : s < 0.88 ? cGold : cPink;
      mColAttr.setXYZ(i, col.r, col.g, col.b);
    }
    mColAttr.needsUpdate = true;

    const pColAttr = pGeo.getAttribute('color');
    for (let i = 0; i < particleCount; i++) {
      const s = pMeta[i * 3 + 2];
      let col;
      if (s < 0.28) {
        col = cWhite.clone().lerp(cPrim, 0.5);
      } else if (s < 0.50) {
        col = cAcc;
      } else if (s < 0.70) {
        col = cSec;
      } else if (s < 0.87) {
        col = cGold;
      } else {
        col = cPink;
      }
      pColAttr.setXYZ(i, col.r, col.g, col.b);
    }
    pColAttr.needsUpdate = true;

    const gColAttr = gGeo.getAttribute('color');
    for (let i = 0; i < glintCount; i++) {
      const s = gMeta[i * 3 + 2];
      let col;
      if (s < 0.32) {
        col = cWhite;
      } else if (s < 0.60) {
        col = cGold;
      } else if (s < 0.80) {
        col = cPink;
      } else {
        col = cCyan;
      }
      gColAttr.setXYZ(i, col.r, col.g, col.b);
    }
    gColAttr.needsUpdate = true;
  }

  applyTheme(CONFIG.themeKey);

  function update(t, morph, resonance = { y: -10, boost: 0 }) {
    filamentMesh.rotation.y = t * 0.14 * morph;
    mistCloud.rotation.y = t * 0.14 * morph;

    const eruptBoost = Math.sin(clamp(morph, 0, 1) * Math.PI) * 0.85 + (1.0 - clamp((t - 4.0) / 3.5, 0, 1)) * morph * 0.55;

    filamentMat.uniforms.uTime.value = t;
    filamentMat.uniforms.uMorph.value = morph;
    filamentMat.uniforms.uEruptBoost.value = clamp(eruptBoost, 0, 1.2);
    filamentMat.uniforms.uResonanceY.value = resonance.y;
    filamentMat.uniforms.uResonanceBoost.value = resonance.boost;

    mistMat.uniforms.uTime.value = t;
    mistMat.uniforms.uMorph.value = morph;

    pMat.uniforms.uTime.value = t;
    pMat.uniforms.uMorph.value = morph;
    pMat.uniforms.uResonanceY.value = resonance.y;
    pMat.uniforms.uResonanceBoost.value = resonance.boost;

    gMat.uniforms.uTime.value = t;
    gMat.uniforms.uMorph.value = morph;
    gMat.uniforms.uResonanceY.value = resonance.y;
    gMat.uniforms.uResonanceBoost.value = resonance.boost;
  }

  function onResize() {
    const pr = Math.min(window.devicePixelRatio, 2);
    mistMat.uniforms.uPixelRatio.value = pr;
    pMat.uniforms.uPixelRatio.value = pr;
    gMat.uniforms.uPixelRatio.value = pr;
  }

  return {
    group,
    update,
    applyTheme,
    onResize,
  };
}
