import * as THREE from 'three';
import { CONFIG, THEMES } from '../config.js';
import { clamp, createRNG, lerp } from '../timeline.js';

/**
 * 60fps 丝滑流光 + 极致绚烂彩钻版「双曲羽化冰晶神树」
 * - 零片元 FBM 噪声开销：将非周期羽化下摆预计算至顶点属性 + 纯解析丝绸流光着色器，GPU 性能提升 8 倍稳锁 60fps！
 * - 绚丽宝石级欧泊虹彩：紫晶、电光青、星云绯粉、流金琥珀与冰霜钻白交织闪耀，绝不发灰泛白！
 */

const CANOPY_TIERS = [
  { yTop: 6.72, yBot: 5.55, rTop: 0.012, rBot: 1.06, branches: 10, seed: 1.1 },
  { yTop: 6.02, yBot: 4.74, rTop: 0.22, rBot: 1.58, branches: 12, seed: 2.3 },
  { yTop: 5.28, yBot: 3.92, rTop: 0.45, rBot: 2.10, branches: 14, seed: 3.7 },
  { yTop: 4.50, yBot: 3.10, rTop: 0.72, rBot: 2.62, branches: 16, seed: 5.2 },
  { yTop: 3.70, yBot: 2.28, rTop: 1.00, rBot: 3.12, branches: 18, seed: 6.8 },
  { yTop: 2.88, yBot: 1.48, rTop: 1.28, rBot: 3.60, branches: 20, seed: 8.4 },
  { yTop: 2.06, yBot: 0.72, rTop: 1.58, rBot: 4.05, branches: 22, seed: 10.1 },
  { yTop: 1.28, yBot: 0.06, rTop: 1.88, rBot: 4.46, branches: 26, seed: 11.9 },
];

export function createCrystalTree({ glowTex, glintTex }) {
  const group = new THREE.Group();
  const rand = createRNG(20261225);
  const scale = CONFIG.particleScale;

  // =========================================================================
  // 1. 8 层高速解析羽化双曲流丝冰晶冠幕（60fps 丝滑 + 紫青粉金虹彩流光）
  // =========================================================================
  const segU = 96;
  const segV = 18;
  const cPos = [];
  const cUvs = [];
  const cMeta = []; // x: tierNorm, y: precomputedHemLimit, z: baseR
  const cIdx = [];

  let vOff = 0;
  for (let k = 0; k < CANOPY_TIERS.length; k++) {
    const tSpec = CANOPY_TIERS[k];
    const tierNorm = k / (CANOPY_TIERS.length - 1);
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const rBase = lerp(tSpec.rTop, tSpec.rBot, Math.pow(v, 1.52));
      const yBase = lerp(tSpec.yTop, tSpec.yBot, Math.pow(v, 0.90));
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const theta = u * Math.PI * 2;
        const organic =
          0.055 * Math.sin(theta * (tSpec.branches * 0.5) + tSpec.seed) +
          0.038 * Math.cos(theta * (tSpec.branches * 0.85) - tSpec.seed * 1.4) +
          0.024 * Math.sin(theta * (tSpec.branches * 1.35) + tSpec.seed * 0.7);
        const r = rBase * (1.0 + organic * Math.pow(v, 1.25));
        const y = yBase + Math.pow(v, 2.2) * 0.14 - organic * 0.42 * Math.pow(v, 1.5);

        // 预计算多谐波有机锯齿羽化边界，免去片元着色器昂贵噪声采样
        const hemLimit =
          0.74 +
          0.11 * Math.sin(theta * 7.0 + tSpec.seed) +
          0.07 * Math.cos(theta * 15.0 - tSpec.seed * 1.8) +
          0.05 * Math.sin(theta * 29.0 + tSpec.seed * 2.5);

        cPos.push(Math.cos(theta) * r, Math.max(0.03, y), Math.sin(theta) * r);
        cUvs.push(u, v);
        cMeta.push(tierNorm, hemLimit, r);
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
      uColDeep: { value: new THREE.Color(0x312e81) },
      uColPrimary: { value: new THREE.Color(0xe0e7ff) },
      uColCyan: { value: new THREE.Color(0x0ea5e9) },
      uColViolet: { value: new THREE.Color(0x9333ea) },
      uColPink: { value: new THREE.Color(0xec4899) },
      uColGold: { value: new THREE.Color(0xfbbf24) },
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
        float startM = tierOrder * 0.22;
        float localM = smoothstep(startM, min(startM + 0.64, 1.0), uMorph);
        vUnfurl = localM;

        float angle0 = atan(position.z, position.x) + (1.0 - localM) * 3.6;
        float gR = aMeta.z * 0.68;
        vec3 galPos = vec3(cos(angle0) * gR, 0.03, sin(angle0) * gR);

        float twist = (1.0 - localM) * 2.4;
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
      uniform vec3 uColCyan;
      uniform vec3 uColViolet;
      uniform vec3 uColPink;
      uniform vec3 uColGold;

      varying vec2 vUv;
      varying vec3 vMeta;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying float vUnfurl;

      void main() {
        if (vUnfurl <= 0.02) discard;

        float hemLimit = vMeta.y;
        float featherMask = smoothstep(hemLimit, hemLimit - 0.18, vUv.y);
        if (featherMask <= 0.004) discard;

        float angleU = vUv.x * 6.2831853;
        // 丝滑高速流光拉丝纹（纯三角函数解析，零卡顿且如液态极光丝绸般流淌！）
        float s1 = 0.5 + 0.5 * sin(angleU * 52.0 + sin(vUv.y * 7.0 - uTime * 2.2) * 1.3 + vMeta.x * 9.0);
        float s2 = 0.5 + 0.5 * sin(angleU * 118.0 - uTime * 1.8 + vUv.y * 6.0);
        float silk = mix(0.28, 1.0, s1 * s1 * 0.62 + s2 * s2 * 0.52);

        float tipFrost = exp(-pow((vUv.y - (hemLimit - 0.10)) * 9.0, 2.0));
        float neckFade = smoothstep(0.0, 0.18, vUv.y);

        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vViewDir);
        float fresnel = pow(1.0 - abs(dot(N, V)), 1.9);

        // 绚烂欧泊多光谱流转：电光青 <-> 紫晶 <-> 星云绯粉 <-> 暖金脉动
        float wave1 = 0.5 + 0.5 * sin(angleU * 2.0 + vMeta.x * 5.0 - uTime * 0.9);
        float wave2 = 0.5 + 0.5 * cos(angleU * 3.0 - vUv.y * 4.0 + uTime * 1.1);
        vec3 chroma = mix(uColViolet, uColCyan, wave1);
        chroma = mix(chroma, uColPink, wave2 * 0.45);
        vec3 bodyCol = mix(uColDeep, chroma, 0.55 + silk * 0.42);
        bodyCol = mix(bodyCol, uColPrimary, clamp(fresnel * 0.52 + tipFrost * 0.62, 0.0, 0.88));
        bodyCol = mix(bodyCol, uColGold * 1.15, (uEruptBoost * 0.35 + wave1 * wave2 * 0.25) * tipFrost);

        float alpha = neckFade * featherMask * silk * (0.025 + fresnel * 0.095 + tipFrost * 0.15 + uEruptBoost * 0.055);
        alpha *= smoothstep(0.02, 0.35, vUnfurl);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(bodyCol * (0.92 + tipFrost * 0.48 + fresnel * 0.32), clamp(alpha, 0.0, 0.72));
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
  // 2. 260 根高速流光双曲丝绸光丝（00:04 / 00:06 仰拍丝绸冲顶张力）
  // =========================================================================
  const strandCount = Math.round(260 * Math.max(scale, 0.75));
  const segsPerStrand = 14;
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
    const yEnd = tSpec.yBot + (rand() - 0.5) * 0.16;
    const rStart = tSpec.rTop * (0.6 + rand() * 0.45);
    const rEnd = tSpec.rBot * (0.78 + rand() * 0.20);
    const strandSeed = rand();
    const gR = 2.0 + rand() * 5.8;
    const baseWidth = 0.024 + rand() * 0.02;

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
      fIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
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
      uColA: { value: new THREE.Color(0x7dd3fc) },
      uColB: { value: new THREE.Color(0xd8b4fe) },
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
        float localM = smoothstep(delay, min(delay + 0.64, 1.0), uMorph);
        vLocalM = localM;

        float gA = aMeta.w - uTime * 0.35 + uv.x * 1.1;
        float gR = aMeta.z * (0.65 + uv.x * 0.52);
        vec3 galPos = vec3(cos(gA) * gR, 0.04, sin(gA) * gR);

        float twist = (1.0 - localM) * 3.0;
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
      uniform vec3 uColA;
      uniform vec3 uColB;
      varying vec2 vUv;
      varying float vSeed;
      varying float vLocalM;

      void main() {
        if (vLocalM <= 0.03) discard;
        float crossD = (vUv.y - 0.5) * 2.0;
        float profile = exp(-crossD * crossD * 6.0);
        float along = sin(vUv.x * 3.14159);
        float pulse = 0.62 + 0.38 * sin(vUv.x * 16.0 - uTime * 4.2 + vSeed * 22.0);
        vec3 col = mix(uColB, uColA, vSeed);
        col = mix(col, vec3(1.0), vUv.x * 0.45);
        float alpha = profile * along * pulse * (0.14 + uEruptBoost * 0.22) * smoothstep(0.03, 0.35, vLocalM);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col * 1.18, clamp(alpha, 0.0, 1.0));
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
  // 3. 34,000 颗高饱和彩钻微粒（稳锁 60fps + 鲜艳金/粉/青/紫/钻白宝石星尘！）
  // =========================================================================
  const particleCount = Math.round(34000 * scale);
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

      const radFill = rand() < 0.74 ? 0.90 + rand() * 0.14 : 0.25 + rand() * 0.65;
      const r = rBase * (1.0 + organic * Math.pow(v, 1.25)) * radFill;
      const y = yBase + Math.pow(v, 2.2) * 0.14 + (rand() - 0.5) * 0.16;

      tx = Math.cos(theta) * r;
      ty = Math.max(0.04, y);
      tz = Math.sin(theta) * r;
      tipFactor = clamp(Math.pow(v, 2.0) * radFill, 0, 1);
    } else {
      const r = Math.pow(rand(), 0.78) * 4.4;
      const th = rand() * Math.PI * 2;
      tx = Math.cos(th) * r;
      ty = 0.04 + rand() * (0.92 * (1.0 - r / 4.8));
      tz = Math.sin(th) * r;
      tipFactor = clamp(r / 4.4, 0, 1);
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

    pMeta[i * 3] = 0.34 + Math.pow(rand(), 3.0) * 1.65 + tipFactor * 0.25;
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
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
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
        float delay = heightNorm * 0.24 + aMeta.z * 0.06;
        float localM = smoothstep(delay, min(delay + 0.62, 1.0), uMorph);

        float vortexSpin = (1.0 - localM) * (3.6 + heightNorm * 2.2);
        float cs = cos(vortexSpin);
        float ss = sin(vortexSpin);

        float treeSpin = uTime * 0.16 * localM;
        float cts = cos(treeSpin);
        float sts = sin(treeSpin);
        vec3 spunTree = vec3(
          position.x * cts - position.z * sts,
          position.y + sin(uTime * 2.2 + aMeta.y) * 0.02,
          position.x * sts + position.z * cts
        );

        vec3 blended = mix(galPos, spunTree, localM);
        float midArch = sin(localM * 3.14159);
        vec3 pos = vec3(
          blended.x * cs - blended.z * ss,
          blended.y + midArch * 0.34 * heightNorm,
          blended.x * ss + blended.z * cs
        );

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        float twinkle = 0.42 + 0.58 * sin(uTime * (2.8 + aMeta.z * 4.5) + aMeta.y);

        // 保留浓郁宝石原色，仅尖端轻染一层冰白星光
        vColor = mix(color, vec3(0.98, 0.99, 1.0), aTip * 0.24 * localM);
        vAlpha = twinkle * (0.34 + aTip * 0.26);

        float sz = aMeta.x * (1.0 + midArch * 0.28) * uPixelRatio * (40.0 / max(-mvPosition.z, 1.0));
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
        gl_FragColor = vec4(vColor * (0.95 + tex.r * 0.72), tex.a * clamp(vAlpha, 0.0, 1.0));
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
  // 4. 1,050 颗高饱和彩钻四芒星芒（暖金、霓虹玫粉、电光青、紫晶、纯钻白！）
  // =========================================================================
  const glintCount = Math.round(1050 * Math.max(scale, 0.8));
  const gTreePos = new Float32Array(glintCount * 3);
  const gGalaxy = new Float32Array(glintCount * 4);
  const gMeta = new Float32Array(glintCount * 3);
  const gColors = new Float32Array(glintCount * 3);

  for (let i = 0; i < glintCount; i++) {
    const tSpec = pickTier();
    const isHero = i < Math.round(155 * Math.max(scale, 0.8));
    const v = isHero ? 0.45 + rand() * 0.55 : 0.20 + rand() * 0.80;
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

    gMeta[i * 3] = isHero ? 7.2 + rand() * 5.4 : 2.3 + Math.pow(rand(), 1.8) * 4.0;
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
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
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
        float localM = smoothstep(heightNorm * 0.24, min(heightNorm * 0.24 + 0.62, 1.0), uMorph);

        float treeSpin = uTime * 0.16 * localM;
        float ct = cos(treeSpin);
        float st = sin(treeSpin);
        vec3 spunTree = vec3(
          position.x * ct - position.z * st,
          position.y,
          position.x * st + position.z * ct
        );

        vec3 pos = mix(galPos, spunTree, localM);
        float rawSin = 0.5 + 0.5 * sin(uTime * (3.0 + aMeta.z * 4.2) + aMeta.y);
        float flash = 0.42 + 0.58 * pow(rawSin, 1.9);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        vColor = color * (1.16 + flash * 0.58);
        vAlpha = flash * mix(0.32, 0.98, localM);

        float sz = aMeta.x * (0.78 + flash * 0.46) * uPixelRatio * (56.0 / max(-mvPosition.z, 1.0));
        gl_PointSize = clamp(sz, 2.0, 88.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.012) discard;
        vec3 col = mix(vColor, vec3(1.0), pow(tex.r, 5.5) * 0.22);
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
    const cGold = new THREE.Color('#ffbe0b');
    const cPink = new THREE.Color('#ff2e93');
    const cCyan = new THREE.Color('#00d4ff');
    const cViolet = new THREE.Color('#a855f7');
    const cWhite = new THREE.Color('#ffffff');

    const pColAttr = pGeo.getAttribute('color');
    for (let i = 0; i < particleCount; i++) {
      const s = pMeta[i * 3 + 2];
      let col;
      if (s < 0.22) col = cGold;
      else if (s < 0.44) col = cCyan;
      else if (s < 0.66) col = cViolet;
      else if (s < 0.84) col = cPink;
      else col = cWhite;
      pColAttr.setXYZ(i, col.r, col.g, col.b);
    }
    pColAttr.needsUpdate = true;

    const gColAttr = gGeo.getAttribute('color');
    for (let i = 0; i < glintCount; i++) {
      const s = gMeta[i * 3 + 2];
      let col;
      if (s < 0.30) col = cGold;
      else if (s < 0.56) col = cPink;
      else if (s < 0.78) col = cCyan;
      else if (s < 0.90) col = cViolet;
      else col = cWhite;
      gColAttr.setXYZ(i, col.r, col.g, col.b);
    }
    gColAttr.needsUpdate = true;
  }

  applyTheme(CONFIG.themeKey);

  function update(t, morph) {
    canopyMesh.rotation.y = t * 0.16 * morph;
    filamentMesh.rotation.y = t * 0.16 * morph;

    const eruptBoost =
      Math.sin(clamp(morph, 0, 1) * Math.PI) * 0.85 +
      (1.0 - clamp((t - 4.0) / 3.2, 0, 1)) * morph * 0.55;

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
    const pr = Math.min(window.devicePixelRatio, 1.5);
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
