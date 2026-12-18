import * as THREE from 'three';
import { CONFIG, THEMES } from '../config.js';
import { clamp, createRNG, lerp } from '../timeline.js';

/**
 * 1:1 原片电影级「双曲流丝羽化冰晶神树」
 * 融合四大层结构，精准同时还原 00:04/00:06 双曲拉丝冰晶冲顶 与 00:10 宽阔璀璨七层彩钻圣诞树：
 * 1. 8 层噪声羽化双曲流丝冰晶冠幕（FBM 有机锯齿羽化下摆 + 高频纵向玻璃拉丝 + Fresnel 冰白紫虹光边缘，彻底告别塑料硬边且树体饱满通透无黑洞！）
 * 2. 320 根飘逸双曲流银光丝（在 00:04/00:06 仰视时形成极具张力的流动丝绸星河丝缕）
 * 3. 58,000 颗高密宝石星尘粒子（8 层羽状分叉针叶 + 树底铺展羽枝 + GPU 星漩⇄神树螺旋喷薄形变）
 * 4. 1,150 颗多尺度四芒十字宝石星芒（暖金、霓虹玫粉、电光青、星云紫与纯钻白五色爆闪）
 */

const CANOPY_TIERS = [
  { yTop: 6.72, yBot: 5.55, rTop: 0.012, rBot: 1.05, branches: 10, seed: 1.1 },
  { yTop: 6.02, yBot: 4.74, rTop: 0.22, rBot: 1.56, branches: 12, seed: 2.3 },
  { yTop: 5.28, yBot: 3.92, rTop: 0.45, rBot: 2.08, branches: 14, seed: 3.7 },
  { yTop: 4.50, yBot: 3.10, rTop: 0.72, rBot: 2.58, branches: 16, seed: 5.2 },
  { yTop: 3.70, yBot: 2.28, rTop: 1.00, rBot: 3.08, branches: 18, seed: 6.8 },
  { yTop: 2.88, yBot: 1.48, rTop: 1.28, rBot: 3.56, branches: 20, seed: 8.4 },
  { yTop: 2.06, yBot: 0.72, rTop: 1.58, rBot: 4.00, branches: 22, seed: 10.1 },
  { yTop: 1.28, yBot: 0.06, rTop: 1.88, rBot: 4.42, branches: 26, seed: 11.9 },
];

export function createCrystalTree({ glowTex, glintTex }) {
  const group = new THREE.Group();
  const rand = createRNG(20261225);
  const scale = CONFIG.particleScale;

  // =========================================================================
  // 1. 8 层噪声羽化双曲流丝冰晶树冠（零塑料硬边 + 饱满晶莹流丝体积感！）
  // =========================================================================
  const segU = 108;
  const segV = 24;
  const cPos = [];
  const cUvs = [];
  const cMeta = []; // x: tierNorm, y: tierSeed, z: baseR
  const cIdx = [];

  let vOff = 0;
  for (let k = 0; k < CANOPY_TIERS.length; k++) {
    const tSpec = CANOPY_TIERS[k];
    const tierNorm = k / (CANOPY_TIERS.length - 1);
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      // 强劲的凹面双曲喇叭弧度：顶部陡峭收束，外缘锋利上扬甩出树翼（精确复刻 00:04 / 00:06 / 00:10 剪影！）
      const rBase = lerp(tSpec.rTop, tSpec.rBot, Math.pow(v, 1.52));
      const yBase = lerp(tSpec.yTop, tSpec.yBot, Math.pow(v, 0.90));
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const theta = u * Math.PI * 2;
        // 非周期性有机多谐波枝翼起伏（彻底打破机械等距波浪伞裙感）
        const organic =
          0.055 * Math.sin(theta * (tSpec.branches * 0.5) + tSpec.seed) +
          0.038 * Math.cos(theta * (tSpec.branches * 0.85) - tSpec.seed * 1.4) +
          0.024 * Math.sin(theta * (tSpec.branches * 1.35) + tSpec.seed * 0.7);
        const r = rBase * (1.0 + organic * Math.pow(v, 1.25));
        const y = yBase + Math.pow(v, 2.2) * 0.14 - organic * 0.45 * Math.pow(v, 1.5);
        cPos.push(Math.cos(theta) * r, Math.max(0.03, y), Math.sin(theta) * r);
        cUvs.push(u, v);
        cMeta.push(tierNorm, tSpec.seed, r);
      }
    }
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = vOff + iv * (segU + 1) + iu;
        const b = a + segU + 1;
        cIdx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    vOff += (segV + 1) * (segU + 1);
  }

  const canopyGeo = new THREE.BufferGeometry();
  canopyGeo.setIndex(cIdx);
  canopyGeo.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
  canopyGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cUvs, 2));
  canopyGeo.setAttribute('aMeta', new THREE.Float32BufferAttribute(cMeta, 3));
  canopyGeo.computeVertexNormals();

  const canopyMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMorph: { value: 0 },
      uEruptBoost: { value: 0 },
      uColDeep: { value: new THREE.Color(0x2e2968) },
      uColPrimary: { value: new THREE.Color(0xeef2ff) },
      uColSecondary: { value: new THREE.Color(0x7dd3fc) },
      uColAccent: { value: new THREE.Color(0xc4b5fd) },
      uColGold: { value: new THREE.Color(0xfde047) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aMeta;
      uniform float uTime;
      uniform float uMorph;

      varying vec2 vUv;
      varying vec3 vMeta;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying float vUnfurl;

      void main() {
        vUv = uv;
        vMeta = aMeta;

        float tierOrder = 1.0 - aMeta.x;
        float startM = tierOrder * 0.24;
        float localM = smoothstep(startM, min(startM + 0.66, 1.0), uMorph);
        vUnfurl = localM;

        float angle0 = atan(position.z, position.x) + (1.0 - localM) * 3.8;
        float gR = aMeta.z * 0.68;
        vec3 galPos = vec3(cos(angle0) * gR, 0.03, sin(angle0) * gR);

        float twist = (1.0 - localM) * 2.6;
        float ct = cos(twist);
        float st = sin(twist);
        vec3 morphed = mix(galPos, position, localM);
        vec3 finalPos = vec3(
          morphed.x * ct - morphed.z * st,
          morphed.y,
          morphed.x * st + morphed.z * ct
        );

        vec4 wp = modelMatrix * vec4(finalPos, 1.0);
        vec3 rotN = vec3(normal.x * ct - normal.z * st, normal.y, normal.x * st + normal.z * ct);
        vNormalW = normalize(mat3(modelMatrix) * rotN);
        vViewDir = normalize(cameraPosition - wp.xyz);

        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uEruptBoost;
      uniform vec3 uColDeep;
      uniform vec3 uColPrimary;
      uniform vec3 uColSecondary;
      uniform vec3 uColAccent;
      uniform vec3 uColGold;

      varying vec2 vUv;
      varying vec3 vMeta;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying float vUnfurl;

      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        if (vUnfurl <= 0.02) discard;

        float angleU = vUv.x * 6.2831853;
        vec2 cylCoord = vec2(cos(angleU), sin(angleU));

        // 1. 有机噪声锯齿羽化下摆（彻底消除任何几何多边形切线，像真实结霜针叶冰晶枝梢般自然羽化！）
        float nEdge =
          noise2(cylCoord * 5.5 + vMeta.y) * 0.55 +
          noise2(cylCoord * 13.0 - vMeta.y * 1.7) * 0.30 +
          noise2(cylCoord * 29.0 + vMeta.y * 2.3) * 0.15;
        float hemLimit = 0.62 + nEdge * 0.36;
        float featherMask = smoothstep(hemLimit, hemLimit - 0.19, vUv.y);
        if (featherMask <= 0.004) discard;

        // 2. 高频纵向拉丝玻璃丝绸纹理（精确复刻 00:04 & 00:06 流动极光冰丝质感！）
        float silk1 = 0.5 + 0.5 * sin(angleU * 58.0 + sin(vUv.y * 8.0 - uTime * 1.6) * 1.4 + vMeta.y);
        float silk2 = 0.5 + 0.5 * sin(angleU * 135.0 - uTime * 1.1 + vUv.y * 5.0);
        float silk = mix(0.32, 1.0, pow(silk1, 2.0) * 0.6 + pow(silk2, 2.8) * 0.55);

        // 3. 枝梢结霜高光带（紧贴有机羽化边缘前方闪耀钻白与冰紫微光）
        float tipFrost = exp(-pow((vUv.y - (hemLimit - 0.12)) * 8.5, 2.0));
        float neckFade = smoothstep(0.0, 0.18, vUv.y);

        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vViewDir);
        float fresnel = pow(1.0 - abs(dot(N, V)), 1.9);

        // 4. 色彩：深邃通透幽紫蓝内衬 -> 虹彩冰青/星云紫丝缕 -> 钻白霜边
        float irid = 0.5 + 0.5 * sin(angleU * 3.0 + fresnel * 3.5 - uTime * 0.6);
        vec3 bodyCol = mix(uColDeep, mix(uColAccent, uColSecondary, irid), 0.45 + silk * 0.45);
        bodyCol = mix(bodyCol, uColPrimary, clamp(fresnel * 0.68 + tipFrost * 0.72, 0.0, 1.0));
        bodyCol = mix(bodyCol, uColGold * 1.15, uEruptBoost * tipFrost * 0.35);

        float alpha = neckFade * featherMask * silk * (0.026 + fresnel * 0.095 + tipFrost * 0.15 + uEruptBoost * 0.055);
        alpha *= smoothstep(0.02, 0.35, vUnfurl);

        if (alpha < 0.004) discard;
        gl_FragColor = vec4(bodyCol * (0.82 + tipFrost * 0.45 + fresnel * 0.3), clamp(alpha, 0.0, 0.72));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
  canopyMesh.frustumCulled = false;
  group.add(canopyMesh);

  // =========================================================================
  // 2. 320 根飘逸双曲流银光丝（紧贴双曲树冠，增强 00:04 / 00:06 丝绸星瀑拉丝张力）
  // =========================================================================
  const strandCount = Math.round(320 * Math.max(scale, 0.72));
  const segsPerStrand = 18;
  const fPos = [];
  const fUvs = [];
  const fMeta = [];
  const fIdx = [];

  let vCursor = 0;
  for (let sIdx = 0; sIdx < strandCount; sIdx++) {
    const tierIdx = Math.min(CANOPY_TIERS.length - 1, Math.floor(Math.pow(rand(), 0.78) * CANOPY_TIERS.length));
    const tSpec = CANOPY_TIERS[tierIdx];
    const baseTheta = rand() * Math.PI * 2;
    const swirlDelta = (rand() < 0.5 ? 1 : -1) * (0.24 + rand() * 0.46);
    const yStart = tSpec.yTop;
    const yEnd = tSpec.yBot + (rand() - 0.5) * 0.18;
    const rStart = tSpec.rTop * (0.6 + rand() * 0.45);
    const rEnd = tSpec.rBot * (0.78 + rand() * 0.20);
    const strandSeed = rand();
    const gR = 2.0 + rand() * 5.8;
    const baseWidth = 0.024 + rand() * 0.022;

    const pts = [];
    for (let j = 0; j <= segsPerStrand; j++) {
      const p = j / segsPerStrand;
      const r = lerp(rStart, rEnd, Math.pow(p, 1.52));
      const y = lerp(yStart, yEnd, Math.pow(p, 0.9)) + Math.pow(p, 2.2) * 0.12;
      const th = baseTheta + swirlDelta * Math.pow(p, 1.25);
      pts.push(new THREE.Vector3(Math.cos(th) * r, Math.max(0.05, y), Math.sin(th) * r));
    }

    for (let j = 0; j <= segsPerStrand; j++) {
      const p = j / segsPerStrand;
      const curr = pts[j];
      const next = pts[Math.min(segsPerStrand, j + 1)];
      const prev = pts[Math.max(0, j - 1)];
      const tan = next.clone().sub(prev).normalize();
      const radOut = new THREE.Vector3(curr.x, 0.01, curr.z).normalize();
      const side = new THREE.Vector3().crossVectors(tan, radOut).normalize();
      const w = baseWidth * Math.sin(p * Math.PI);

      fPos.push(curr.x - side.x * w, curr.y - side.y * w, curr.z - side.z * w);
      fPos.push(curr.x + side.x * w, curr.y + side.y * w, curr.z + side.z * w);
      fUvs.push(p, 0, p, 1);

      const hOrder = clamp(curr.y / 6.8, 0, 1);
      fMeta.push(strandSeed, hOrder, gR, baseTheta);
      fMeta.push(strandSeed, hOrder, gR, baseTheta);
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
      uColPrimary: { value: new THREE.Color(0xffffff) },
      uColAccent: { value: new THREE.Color(0xc4b5fd) },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uMorph;
      varying vec2 vUv;
      varying float vSeed;
      varying float vLocalM;

      void main() {
        vUv = uv;
        vSeed = aMeta.x;
        float delay = aMeta.y * 0.24 + aMeta.x * 0.08;
        float localM = smoothstep(delay, min(delay + 0.65, 1.0), uMorph);
        vLocalM = localM;

        float gA = aMeta.w - uTime * 0.35 + uv.x * 1.1;
        float gR = aMeta.z * (0.65 + uv.x * 0.52);
        vec3 galPos = vec3(cos(gA) * gR, 0.04, sin(gA) * gR);

        float twist = (1.0 - localM) * 3.2;
        float ct = cos(twist);
        float st = sin(twist);
        vec3 blended = mix(galPos, position, localM);
        vec3 pos = vec3(blended.x * ct - blended.z * st, blended.y, blended.x * st + blended.z * ct);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uEruptBoost;
      uniform vec3 uColPrimary;
      uniform vec3 uColAccent;
      varying vec2 vUv;
      varying float vSeed;
      varying float vLocalM;

      void main() {
        if (vLocalM <= 0.03) discard;
        float crossD = (vUv.y - 0.5) * 2.0;
        float profile = exp(-crossD * crossD * 6.0);
        float along = sin(vUv.x * 3.14159);
        float pulse = 0.65 + 0.35 * sin(vUv.x * 15.0 - uTime * 3.5 + vSeed * 22.0);
        vec3 col = mix(uColAccent, uColPrimary, 0.55 + vUv.x * 0.45);
        float alpha = profile * along * pulse * (0.14 + uEruptBoost * 0.22) * smoothstep(0.03, 0.35, vLocalM);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col * 1.15, clamp(alpha, 0.0, 1.0));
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
  // 3. 58,000 颗高密宝石微钻星尘（紧贴 8 层双曲树翼与羽枝尖端，GPU 星漩形变）
  // =========================================================================
  const particleCount = Math.round(58000 * scale);
  const pTreePos = new Float32Array(particleCount * 3);
  const pGalaxy = new Float32Array(particleCount * 4);
  const pMeta = new Float32Array(particleCount * 3);
  const pTipBias = new Float32Array(particleCount);
  const pColors = new Float32Array(particleCount * 3);

  const tierWeights = CANOPY_TIERS.map((t) => Math.pow(t.rBot, 1.15));
  const totalTierW = tierWeights.reduce((a, b) => a + b, 0);
  function pickTier() {
    let target = rand() * totalTierW;
    for (let i = 0; i < CANOPY_TIERS.length; i++) {
      target -= tierWeights[i];
      if (target <= 0) return CANOPY_TIERS[i];
    }
    return CANOPY_TIERS[CANOPY_TIERS.length - 1];
  }

  for (let i = 0; i < particleCount; i++) {
    let tx, ty, tz, tipFactor;

    if (i < particleCount * 0.88) {
      const tSpec = pickTier();
      const v = Math.pow(rand(), 0.70);
      const rBase = lerp(tSpec.rTop, tSpec.rBot, Math.pow(v, 1.52));
      const yBase = lerp(tSpec.yTop, tSpec.yBot, Math.pow(v, 0.90));
      const theta = rand() * Math.PI * 2;
      const organic =
        0.055 * Math.sin(theta * (tSpec.branches * 0.5) + tSpec.seed) +
        0.038 * Math.cos(theta * (tSpec.branches * 0.85) - tSpec.seed * 1.4);

      // 72% 贴合冰晶冠表层与锋利翼尖，28% 充盈内部晶簇体积
      const radFill = rand() < 0.72 ? 0.90 + rand() * 0.14 : 0.25 + rand() * 0.65;
      const r = rBase * (1.0 + organic * Math.pow(v, 1.25)) * radFill;
      const y = yBase + Math.pow(v, 2.2) * 0.14 + (rand() - 0.5) * 0.16;

      tx = Math.cos(theta) * r;
      ty = Math.max(0.04, y);
      tz = Math.sin(theta) * r;
      tipFactor = clamp(Math.pow(v, 2.0) * radFill, 0, 1);
    } else {
      // 12%：树底厚实璀璨星尘裙垫，将树冠底缘与平展银河底座融为一体
      const r = Math.pow(rand(), 0.78) * 4.35;
      const th = rand() * Math.PI * 2;
      tx = Math.cos(th) * r;
      ty = 0.04 + rand() * (0.95 * (1.0 - r / 4.8));
      tz = Math.sin(th) * r;
      tipFactor = clamp(r / 4.35, 0, 1);
    }

    pTreePos[i * 3] = tx;
    pTreePos[i * 3 + 1] = ty;
    pTreePos[i * 3 + 2] = tz;
    pTipBias[i] = tipFactor;

    const arm = i % 4;
    const gR = rand() < 0.05 ? 0.35 + rand() * 1.45 : 2.02 + Math.pow(rand(), 1.25) * 6.5;
    const gAngle = (arm / 4) * Math.PI * 2 + gR * 0.64 + (rand() + rand() - 1.0) * (0.24 + gR * 0.09);
    const gY = (rand() + rand() - 1.0) * (0.025 + gR * 0.012);
    const gOmega = (0.58 / Math.pow(gR + 0.45, 0.62)) * (0.85 + rand() * 0.3);

    pGalaxy[i * 4] = gR;
    pGalaxy[i * 4 + 1] = gAngle;
    pGalaxy[i * 4 + 2] = gY;
    pGalaxy[i * 4 + 3] = gOmega;

    pMeta[i * 3] = 0.26 + Math.pow(rand(), 3.2) * 1.38 + tipFactor * 0.25;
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
      uMap: { value: glowTex },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aGalaxy;
      attribute vec3 aMeta;
      attribute float aTip;

      uniform float uTime;
      uniform float uMorph;
      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float gR = aGalaxy.x;
        float gTheta = aGalaxy.y - uTime * aGalaxy.w;
        vec3 galPos = vec3(cos(gTheta) * gR, aGalaxy.z, sin(gTheta) * gR);

        float heightNorm = clamp(position.y / 6.8, 0.0, 1.0);
        float delay = heightNorm * 0.26 + aMeta.z * 0.07;
        float localM = smoothstep(delay, min(delay + 0.62, 1.0), uMorph);

        float vortexSpin = (1.0 - localM) * (3.8 + heightNorm * 2.2);
        float cs = cos(vortexSpin);
        float ss = sin(vortexSpin);

        float treeSpin = uTime * 0.12 * localM;
        float cts = cos(treeSpin);
        float sts = sin(treeSpin);
        vec3 spunTree = vec3(
          position.x * cts - position.z * sts,
          position.y + sin(uTime * 1.9 + aMeta.y) * 0.018,
          position.x * sts + position.z * cts
        );

        vec3 blended = mix(galPos, spunTree, localM);
        float midArch = sin(localM * 3.14159);
        vec3 pos = vec3(
          blended.x * cs - blended.z * ss,
          blended.y + midArch * 0.32 * heightNorm,
          blended.x * ss + blended.z * cs
        );

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        float twinkle = 0.45 + 0.55 * sin(uTime * (2.6 + aMeta.z * 4.2) + aMeta.y);

        vColor = mix(color, vec3(0.98, 0.99, 1.0), aTip * 0.30 * localM);
        vAlpha = twinkle * (0.26 + aTip * 0.22);

        float sz = aMeta.x * (1.0 + midArch * 0.26) * uPixelRatio * (36.0 / max(-mvPosition.z, 1.0));
        gl_PointSize = clamp(sz, 1.0, 26.0);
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
  // 4. 1,150 颗高亮度多尺度四芒十字宝石星芒（还原 00:10 满树璀璨金/粉/青/白爆闪！）
  // =========================================================================
  const glintCount = Math.round(1150 * Math.max(scale, 0.78));
  const gTreePos = new Float32Array(glintCount * 3);
  const gGalaxy = new Float32Array(glintCount * 4);
  const gMeta = new Float32Array(glintCount * 3);
  const gColors = new Float32Array(glintCount * 3);

  for (let i = 0; i < glintCount; i++) {
    const tSpec = pickTier();
    const isHero = i < Math.round(135 * Math.max(scale, 0.78));
    const v = isHero ? 0.55 + rand() * 0.45 : 0.22 + rand() * 0.78;
    const rBase = lerp(tSpec.rTop, tSpec.rBot, Math.pow(v, 1.52));
    const yBase = lerp(tSpec.yTop, tSpec.yBot, Math.pow(v, 0.90));
    const theta = rand() * Math.PI * 2;
    const r = rBase * (0.86 + rand() * 0.18);

    gTreePos[i * 3] = Math.cos(theta) * r;
    gTreePos[i * 3 + 1] = Math.max(0.08, yBase + Math.pow(v, 2.2) * 0.14 + (rand() - 0.5) * 0.12);
    gTreePos[i * 3 + 2] = Math.sin(theta) * r;

    const gR = 2.02 + rand() * 5.8;
    const gA = rand() * Math.PI * 2;
    gGalaxy[i * 4] = gR;
    gGalaxy[i * 4 + 1] = gA;
    gGalaxy[i * 4 + 2] = (rand() - 0.5) * 0.06;
    gGalaxy[i * 4 + 3] = 0.45 / Math.pow(gR + 0.5, 0.6);

    gMeta[i * 3] = isHero ? 6.4 + rand() * 5.2 : 2.1 + Math.pow(rand(), 1.9) * 3.8;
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
      uMap: { value: glintTex },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aGalaxy;
      attribute vec3 aMeta;
      uniform float uTime;
      uniform float uMorph;
      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float gTheta = aGalaxy.y - uTime * aGalaxy.w;
        vec3 galPos = vec3(cos(gTheta) * aGalaxy.x, aGalaxy.z, sin(gTheta) * aGalaxy.x);

        float heightNorm = clamp(position.y / 6.8, 0.0, 1.0);
        float localM = smoothstep(heightNorm * 0.26, min(heightNorm * 0.26 + 0.62, 1.0), uMorph);

        float treeSpin = uTime * 0.12 * localM;
        float ct = cos(treeSpin);
        float st = sin(treeSpin);
        vec3 spunTree = vec3(
          position.x * ct - position.z * st,
          position.y,
          position.x * st + position.z * ct
        );

        vec3 pos = mix(galPos, spunTree, localM);
        float rawSin = 0.5 + 0.5 * sin(uTime * (2.8 + aMeta.z * 3.8) + aMeta.y);
        float flash = 0.42 + 0.58 * pow(rawSin, 2.0);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        vColor = color * (1.12 + flash * 0.52);
        vAlpha = flash * mix(0.32, 0.98, localM);

        float sz = aMeta.x * (0.76 + flash * 0.44) * uPixelRatio * (50.0 / max(-mvPosition.z, 1.0));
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
        vec3 col = mix(vColor, vec3(1.0), pow(tex.r, 5.2) * 0.26);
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

  function applyTheme(themeKey) {
    const th = THEMES[themeKey] || THEMES.opal;
    const cDeep = new THREE.Color(th.veilDeep);
    const cPrim = new THREE.Color(th.veilPrimary);
    const cSec = new THREE.Color(th.veilSecondary);
    const cAcc = new THREE.Color(th.veilAccent);
    const cGold = new THREE.Color(th.glintA);
    const cPink = new THREE.Color(th.glintB);
    const cCyan = new THREE.Color(th.glintC);
    const cWhite = new THREE.Color(th.glintD);

    canopyMat.uniforms.uColDeep.value.copy(cDeep);
    canopyMat.uniforms.uColPrimary.value.copy(cPrim);
    canopyMat.uniforms.uColSecondary.value.copy(cSec);
    canopyMat.uniforms.uColAccent.value.copy(cAcc);
    canopyMat.uniforms.uColGold.value.copy(cGold);

    filamentMat.uniforms.uColPrimary.value.copy(cWhite);
    filamentMat.uniforms.uColAccent.value.copy(cAcc);

    const pColAttr = pGeo.getAttribute('color');
    for (let i = 0; i < particleCount; i++) {
      const s = pMeta[i * 3 + 2];
      let col;
      if (s < 0.28) col = cWhite.clone().lerp(cPrim, 0.45);
      else if (s < 0.50) col = cAcc;
      else if (s < 0.70) col = cSec;
      else if (s < 0.87) col = cGold;
      else col = cPink;
      pColAttr.setXYZ(i, col.r, col.g, col.b);
    }
    pColAttr.needsUpdate = true;

    const gColAttr = gGeo.getAttribute('color');
    for (let i = 0; i < glintCount; i++) {
      const s = gMeta[i * 3 + 2];
      let col;
      if (s < 0.30) col = cWhite;
      else if (s < 0.60) col = cGold;
      else if (s < 0.80) col = cPink;
      else col = cCyan;
      gColAttr.setXYZ(i, col.r, col.g, col.b);
    }
    gColAttr.needsUpdate = true;
  }

  applyTheme(CONFIG.themeKey);

  function update(t, morph) {
    canopyMesh.rotation.y = t * 0.12 * morph;
    filamentMesh.rotation.y = t * 0.12 * morph;

    const eruptBoost =
      Math.sin(clamp(morph, 0, 1) * Math.PI) * 0.8 +
      (1.0 - clamp((t - 4.2) / 3.2, 0, 1)) * morph * 0.6;

    canopyMat.uniforms.uTime.value = t;
    canopyMat.uniforms.uMorph.value = morph;
    canopyMat.uniforms.uEruptBoost.value = clamp(eruptBoost, 0, 1.2);

    filamentMat.uniforms.uTime.value = t;
    filamentMat.uniforms.uMorph.value = morph;
    filamentMat.uniforms.uEruptBoost.value = clamp(eruptBoost, 0, 1.2);

    pMat.uniforms.uTime.value = t;
    pMat.uniforms.uMorph.value = morph;

    gMat.uniforms.uTime.value = t;
    gMat.uniforms.uMorph.value = morph;
  }

  function onResize() {
    const pr = Math.min(window.devicePixelRatio, 2);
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
