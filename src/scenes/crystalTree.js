import * as THREE from 'three';
import { CONFIG, THEMES } from '../config.js';
import { clamp, createRNG, lerp } from '../timeline.js';

/**
 * 七重双曲冰晶纱裙参数表（自顶层 k=0 至底层大裙摆 k=6）
 * 精确匹配原片 00:04 / 00:06 / 00:10 的凹面双曲喇叭伞裙廓形与层叠波浪花边
 */
export const TIER_SPECS = [
  { yTop: 6.76, yBot: 5.42, rTop: 0.015, rBot: 0.84, pleats: 7, phase: 0.2 },
  { yTop: 5.96, yBot: 4.52, rTop: 0.24, rBot: 1.32, pleats: 8, phase: 0.9 },
  { yTop: 5.14, yBot: 3.62, rTop: 0.46, rBot: 1.82, pleats: 9, phase: 1.7 },
  { yTop: 4.28, yBot: 2.72, rTop: 0.72, rBot: 2.30, pleats: 10, phase: 2.5 },
  { yTop: 3.40, yBot: 1.82, rTop: 0.98, rBot: 2.78, pleats: 11, phase: 3.4 },
  { yTop: 2.52, yBot: 0.96, rTop: 1.24, rBot: 3.24, pleats: 12, phase: 4.2 },
  { yTop: 1.66, yBot: 0.14, rTop: 1.48, rBot: 3.68, pleats: 13, phase: 5.1 },
];

/**
 * 计算某一层水晶纱裙在参数 (u, v) 处的精确 3D 坐标
 * u: [0, 1] 圆周角，v: [0, 1] 从层顶颈部到底部波浪花边裙摆
 */
export function evalTierSurface(tierIdx, u, v) {
  const spec = TIER_SPECS[tierIdx];
  const theta = u * Math.PI * 2;
  // 双曲凹面外翻曲线（顶部收束陡峭，底部优雅外展如芭蕾冰晶纱裙）
  const bellV = Math.pow(v, 1.38);
  const baseR = lerp(spec.rTop, spec.rBot, bellV);

  const wave = Math.cos(theta * spec.pleats + spec.phase);
  const subWave = Math.sin(theta * (spec.pleats * 2) - spec.phase * 0.7) * 0.28;
  const pleatAmp = (0.035 + 0.095 * Math.pow(v, 1.45)) * (wave + subWave);

  const r = baseR * (1.0 + pleatAmp);
  // 外凸的波峰处裙摆微垂成尖瓣，波谷微收
  const y = lerp(spec.yTop, spec.yBot, v) - 0.13 * Math.pow(v, 1.75) * wave;

  return {
    x: Math.cos(theta) * r,
    y,
    z: Math.sin(theta) * r,
    r,
    theta,
    wave,
  };
}

/**
 * 七重宇宙水晶圣诞树主体：
 * 1. 7 层半透明虹彩拉丝冰晶纱裙（Gossamer Iridescent Crystal Veil Skirts）+ 飘逸流苏光丝
 * 2. 38,000 颗 GPU 实时量子形变宝石星尘粒子（从旋转对数星系漩涡螺旋喷薄凝结成七重树身）
 * 3. 480 颗高亮度四芒十字衍射钻石星芒（金、玫粉、电光青、星云紫、纯白五色交织闪烁）
 */
export function createCrystalTree({ glowTex, glintTex }) {
  const group = new THREE.Group();
  const rand = createRNG(20261225);
  const scale = CONFIG.particleScale;

  // =========================================================================
  // 1. 七重半透明虹彩拉丝水晶纱裙网格（合并为单网格单次 DrawCall，极致流畅）
  // =========================================================================
  const segU = 96;
  const segV = 26;
  const veilPos = [];
  const veilUvs = [];
  const veilTierAttr = []; // x: tierNorm (0..1), y: baseRadius
  const veilIdx = [];

  let vertexOffset = 0;
  for (let k = 0; k < TIER_SPECS.length; k++) {
    const tierNorm = k / (TIER_SPECS.length - 1);
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const p = evalTierSurface(k, u, v);
        veilPos.push(p.x, p.y, p.z);
        veilUvs.push(u, v);
        veilTierAttr.push(tierNorm, p.r);
      }
    }
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = vertexOffset + iv * (segU + 1) + iu;
        const b = a + segU + 1;
        veilIdx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    vertexOffset += (segV + 1) * (segU + 1);
  }

  const veilGeo = new THREE.BufferGeometry();
  veilGeo.setIndex(veilIdx);
  veilGeo.setAttribute('position', new THREE.Float32BufferAttribute(veilPos, 3));
  veilGeo.setAttribute('uv', new THREE.Float32BufferAttribute(veilUvs, 2));
  veilGeo.setAttribute('aTier', new THREE.Float32BufferAttribute(veilTierAttr, 2));
  veilGeo.computeVertexNormals();

  const veilMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMorph: { value: 0 },
      uResonanceY: { value: -10.0 },
      uResonanceBoost: { value: 0.0 },
      uColPrimary: { value: new THREE.Color(0xe2e8ff) },
      uColSecondary: { value: new THREE.Color(0x7dd3fc) },
      uColAccent: { value: new THREE.Color(0xc4b5fd) },
      uColGold: { value: new THREE.Color(0xfde047) },
    },
    vertexShader: /* glsl */ `
      attribute vec2 aTier;

      uniform float uTime;
      uniform float uMorph;

      varying vec2 vUv;
      varying float vTier;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      varying float vUnfurl;

      void main() {
        vUv = uv;
        vTier = aTier.x;

        // 底层率先从银河盘漩涡拔起，逐层向上如花萼般螺旋舒展绽放
        float tierOrder = 1.0 - aTier.x; // 0 = 底层, 1 = 顶层
        float startM = tierOrder * 0.28;
        float localM = smoothstep(startM, startM + 0.68, uMorph);
        vUnfurl = localM;

        // 银河盘初始态：平铺旋转于 y=0 星盘内圈
        float angle0 = atan(position.z, position.x) + (1.0 - localM) * 3.6;
        float galaxyR = aTier.y * 0.72;
        vec3 galaxyPos = vec3(cos(angle0) * galaxyR, 0.02, sin(angle0) * galaxyR);

        // 成树态：轻柔微风呼吸律动
        float breeze = sin(uTime * 1.4 + uv.x * 12.566 + aTier.x * 4.0) * 0.025 * uv.y;
        vec3 treePos = position + vec3(normal.x * breeze, 0.0, normal.z * breeze);

        // 螺旋扭转过渡
        float twist = (1.0 - localM) * 2.4;
        float ct = cos(twist);
        float st = sin(twist);
        vec3 morphed = mix(galaxyPos, treePos, localM);
        vec3 finalPos = vec3(
          morphed.x * ct - morphed.z * st,
          morphed.y,
          morphed.x * st + morphed.z * ct
        );

        vec4 wp = modelMatrix * vec4(finalPos, 1.0);
        vWorldPos = wp.xyz;
        vec3 rotNormal = vec3(
          normal.x * ct - normal.z * st,
          normal.y,
          normal.x * st + normal.z * ct
        );
        vNormalW = normalize(mat3(modelMatrix) * rotNormal);
        vViewDir = normalize(cameraPosition - wp.xyz);

        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uMorph;
      uniform float uResonanceY;
      uniform float uResonanceBoost;
      uniform vec3 uColPrimary;
      uniform vec3 uColSecondary;
      uniform vec3 uColAccent;
      uniform vec3 uColGold;

      varying vec2 vUv;
      varying float vTier;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      varying float vUnfurl;

      void main() {
        if (vUnfurl <= 0.01) discard;

        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vViewDir);
        float fresnel = pow(1.0 - abs(dot(N, V)), 1.85);

        // 纵向拉丝冰晶丝绸纹理（1:1 复刻原片 00:04 / 00:06 / 00:10 半透明玻璃丝绒条纹）
        float angleU = vUv.x * 6.2831853;
        float filament1 = 0.5 + 0.5 * sin(angleU * 42.0 + sin(vUv.y * 7.0 - uTime * 1.8) * 1.6);
        float filament2 = 0.5 + 0.5 * sin(angleU * 96.0 - uTime * 1.2 + vTier * 5.0);
        float silk = mix(0.45, 1.0, pow(filament1, 2.2) * 0.65 + pow(filament2, 3.0) * 0.55);

        // 每层纱裙下摆的发光冰晶滚边（Scalloped Luminous Hem）
        float hemRim = pow(vUv.y, 5.2);
        // 层顶衔接处柔和渐隐
        float neckFade = smoothstep(0.0, 0.20, vUv.y);

        // 虹彩欧泊渐变：随视角 Fresnel 与圆周角度在星云紫、电光青、冰蓝银与暖香槟金间流转
        float irid = 0.5 + 0.5 * sin(angleU * 3.0 + fresnel * 4.0 - uTime * 0.7);
        vec3 baseCol = mix(uColAccent, uColSecondary, irid);
        baseCol = mix(baseCol, uColPrimary, fresnel * 0.48 + hemRim * 0.62);

        // 爆发成型瞬间（00:04）与许愿能量波掠过时的流金棱镜高光
        float eruptFlash = sin(clamp(uMorph, 0.0, 1.0) * 3.14159) * 0.45;
        float resWave = exp(-pow((vWorldPos.y - uResonanceY) * 1.7, 2.0)) * uResonanceBoost;
        baseCol = mix(baseCol, uColGold * 1.2, clamp(eruptFlash * hemRim + resWave * 0.72, 0.0, 0.85));

        // 极致薄透的蝉翼拉丝冰晶感：内部暗透衬托彩色宝石四芒星，边缘褶皱与波浪裙摆清亮勾勒七重轮廓！
        float alpha = neckFade * silk * (0.012 + fresnel * 0.072 + hemRim * 0.21 + resWave * 0.12);
        alpha *= smoothstep(0.02, 0.35, vUnfurl);

        if (alpha < 0.003) discard;
        gl_FragColor = vec4(baseCol * (0.78 + hemRim * 0.62 + resWave * 0.55), alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const veilMesh = new THREE.Mesh(veilGeo, veilMat);
  group.add(veilMesh);

  // =========================================================================
  // 2. 38,000 颗 GPU 实时量子形变宝石星尘粒子（Galaxy Vortex ⇄ 7-Tier Crystal Tree）
  // =========================================================================
  const particleCount = Math.round(36000 * scale);
  const pTreePos = new Float32Array(particleCount * 3);
  const pGalaxy = new Float32Array(particleCount * 4); // radius, angle, yOff, omega
  const pMeta = new Float32Array(particleCount * 3); // size, phase, colorSeed
  const pColors = new Float32Array(particleCount * 3);

  for (let i = 0; i < particleCount; i++) {
    // 按层面积权重分配到 7 层水晶纱裙表面、花边裙摆与树心星雾体积
    const tierPick = Math.min(TIER_SPECS.length - 1, Math.floor(Math.pow(rand(), 0.76) * TIER_SPECS.length));
    const u = rand();
    // 偏向裙摆花边（v 靠近 1）聚拢，复刻每层树檐璀璨密集的星尘边沿
    const v = Math.pow(rand(), 0.68);
    const surf = evalTierSurface(tierPick, u, v);

    // 70% 贴合水晶纱裙丝缕表面，30% 填充在纱裙内侧体积形成深邃立体晶簇
    const radialFill = rand() < 0.72 ? 0.94 + rand() * 0.11 : 0.32 + rand() * 0.62;
    const tx = surf.x * radialFill;
    const ty = surf.y + (rand() - 0.5) * 0.12;
    const tz = surf.z * radialFill;

    pTreePos[i * 3] = tx;
    pTreePos[i * 3 + 1] = Math.max(0.05, ty);
    pTreePos[i * 3 + 2] = tz;

    // 对应的银河漩涡轨道态：94% 聚拢在 r >= 2.05 双环与对数旋臂上，让 00:02 漩涡之眼深邃纯净！
    const arm = i % 4;
    const gR = rand() < 0.06 ? 0.35 + rand() * 1.5 : 2.05 + Math.pow(rand(), 1.28) * 6.4;
    const gAngle = (arm / 4) * Math.PI * 2 + gR * 0.62 + (rand() + rand() - 1.0) * (0.28 + gR * 0.09);
    const gY = (rand() + rand() - 1.0) * (0.03 + gR * 0.012);
    const gOmega = (0.62 / Math.pow(gR + 0.45, 0.62)) * (0.85 + rand() * 0.3);

    pGalaxy[i * 4] = gR;
    pGalaxy[i * 4 + 1] = gAngle;
    pGalaxy[i * 4 + 2] = gY;
    pGalaxy[i * 4 + 3] = gOmega;

    pMeta[i * 3] = 0.26 + Math.pow(rand(), 3.6) * 1.18;
    pMeta[i * 3 + 1] = rand() * Math.PI * 2;
    pMeta[i * 3 + 2] = rand();
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pTreePos, 3));
  pGeo.setAttribute('aGalaxy', new THREE.BufferAttribute(pGalaxy, 4));
  pGeo.setAttribute('aMeta', new THREE.BufferAttribute(pMeta, 3));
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

      uniform float uTime;
      uniform float uMorph;
      uniform float uPixelRatio;
      uniform float uResonanceY;
      uniform float uResonanceBoost;
      uniform vec3 uGoldColor;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        // 银河旋转态位置
        float gR = aGalaxy.x;
        float gTheta = aGalaxy.y - uTime * aGalaxy.w;
        vec3 galPos = vec3(cos(gTheta) * gR, aGalaxy.z, sin(gTheta) * gR);

        // 按树高错峰螺旋喷薄升起（树底先聚，树尖如喷泉般冲顶）
        float heightNorm = clamp(position.y / 6.8, 0.0, 1.0);
        float delay = heightNorm * 0.34 + aMeta.z * 0.08;
        float localM = smoothstep(delay, min(delay + 0.62, 1.0), uMorph);

        // 喷薄过程中的螺旋上升气旋弧线
        float vortexSpin = (1.0 - localM) * (3.8 + heightNorm * 2.5);
        float cs = cos(vortexSpin);
        float ss = sin(vortexSpin);

        // 成树后缓慢优雅自转 + 星尘呼吸微颤
        float treeSpin = uTime * 0.14 * localM;
        float cts = cos(treeSpin);
        float sts = sin(treeSpin);
        vec3 spunTree = vec3(
          position.x * cts - position.z * sts,
          position.y + sin(uTime * 1.8 + aMeta.y) * 0.025,
          position.x * sts + position.z * cts
        );

        vec3 blended = mix(galPos, spunTree, localM);
        // 叠加过渡态漩涡旋转与冲顶流线张力
        float midArch = sin(localM * 3.14159);
        vec3 pos = vec3(
          blended.x * cs - blended.z * ss,
          blended.y + midArch * 0.35 * heightNorm,
          blended.x * ss + blended.z * cs
        );

        float resWave = exp(-pow((pos.y - uResonanceY) * 1.8, 2.0)) * uResonanceBoost;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        float twinkle = 0.48 + 0.52 * sin(uTime * (2.2 + aMeta.z * 3.8) + aMeta.y);

        vColor = mix(color, uGoldColor * 1.35, clamp(resWave * 0.8 + midArch * 0.2, 0.0, 1.0));
        // 精细微钻透明度，杜绝数万粒子在树心叠加泛白，保留高饱和宝石火彩！
        vAlpha = twinkle * (0.24 + resWave * 0.34);

        float sz = aMeta.x * (1.0 + midArch * 0.28 + resWave * 0.5) * uPixelRatio * (34.0 / max(-mvPosition.z, 1.0));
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
        gl_FragColor = vec4(vColor * (0.85 + tex.r * 0.75), tex.a * vAlpha);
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
  // 3. 480 颗高亮度四芒十字宝石钻闪（1:1 复刻原片 00:10 树身璀璨的金/粉/青/白十字星芒！）
  // =========================================================================
  const glintCount = Math.round(480 * Math.max(scale, 0.7));
  const gTreePos = new Float32Array(glintCount * 3);
  const gGalaxy = new Float32Array(glintCount * 4);
  const gMeta = new Float32Array(glintCount * 3); // size, phase, role
  const gColors = new Float32Array(glintCount * 3);

  for (let i = 0; i < glintCount; i++) {
    const tierIdx = Math.min(TIER_SPECS.length - 1, Math.floor(Math.pow(rand(), 0.82) * TIER_SPECS.length));
    const spec = TIER_SPECS[tierIdx];
    // 优先镶嵌在每层波浪尖瓣与中下裙摆外表面，视觉最闪耀
    const onTip = rand() < 0.58;
    const pleatIdx = Math.floor(rand() * spec.pleats);
    const u = onTip
      ? ((pleatIdx * Math.PI * 2 - spec.phase) / spec.pleats + (rand() - 0.5) * 0.06) / (Math.PI * 2)
      : rand();
    const v = onTip ? 0.72 + rand() * 0.28 : 0.22 + rand() * 0.76;
    const surf = evalTierSurface(tierIdx, ((u % 1) + 1) % 1, v);

    gTreePos[i * 3] = surf.x * 1.02;
    gTreePos[i * 3 + 1] = surf.y;
    gTreePos[i * 3 + 2] = surf.z * 1.02;

    const gR = 2.05 + rand() * 5.6;
    const gA = rand() * Math.PI * 2;
    gGalaxy[i * 4] = gR;
    gGalaxy[i * 4 + 1] = gA;
    gGalaxy[i * 4 + 2] = (rand() - 0.5) * 0.06;
    gGalaxy[i * 4 + 3] = 0.45 / Math.pow(gR + 0.5, 0.6);

    gMeta[i * 3] = 3.6 + Math.pow(rand(), 2.0) * 5.8;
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
        float localM = smoothstep(heightNorm * 0.3, min(heightNorm * 0.3 + 0.65, 1.0), uMorph);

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

        // 钻石火彩闪烁：锐利峰值脉冲，像真实宝石折射星芒
        float rawSin = 0.5 + 0.5 * sin(uTime * (2.6 + aMeta.z * 3.4) + aMeta.y);
        float flash = 0.32 + 0.68 * pow(rawSin, 2.4);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        vColor = color * (1.05 + flash * 0.52 + resWave * 0.8);
        vAlpha = flash * mix(0.35, 0.96, localM) + resWave * 0.35;

        float sz = aMeta.x * (0.75 + flash * 0.48 + resWave * 0.5) * uPixelRatio * (50.0 / max(-mvPosition.z, 1.0));
        gl_PointSize = clamp(sz, 2.0, 72.0);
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
        // 保留浓郁的金、粉、青宝石色星芒翼，仅针尖一点晶白高光
        vec3 col = mix(vColor, vec3(1.0), pow(tex.r, 5.0) * 0.30);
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

    veilMat.uniforms.uColPrimary.value.copy(cPrim);
    veilMat.uniforms.uColSecondary.value.copy(cSec);
    veilMat.uniforms.uColAccent.value.copy(cAcc);
    veilMat.uniforms.uColGold.value.copy(cGold);

    pMat.uniforms.uGoldColor.value.copy(cGold);

    const pColAttr = pGeo.getAttribute('color');
    for (let i = 0; i < particleCount; i++) {
      const s = pMeta[i * 3 + 2];
      let col;
      if (s < 0.24) {
        col = cSec;
      } else if (s < 0.48) {
        col = cAcc;
      } else if (s < 0.72) {
        col = cGold;
      } else if (s < 0.88) {
        col = cPink;
      } else {
        col = cPrim;
      }
      pColAttr.setXYZ(i, col.r, col.g, col.b);
    }
    pColAttr.needsUpdate = true;

    // 480 颗四芒宝石星闪：原片 00:10 最具辨识度的 暖金 + 玫粉 + 电光青 + 晶钻白 四色交相辉映
    const gColAttr = gGeo.getAttribute('color');
    for (let i = 0; i < glintCount; i++) {
      const s = gMeta[i * 3 + 2];
      let col;
      if (s < 0.34) {
        col = cGold;
      } else if (s < 0.58) {
        col = cPink;
      } else if (s < 0.80) {
        col = cCyan;
      } else {
        col = cWhite;
      }
      gColAttr.setXYZ(i, col.r, col.g, col.b);
    }
    gColAttr.needsUpdate = true;
  }

  applyTheme(CONFIG.themeKey);

  function update(t, morph, resonance = { y: -10, boost: 0 }) {
    // 纱裙整体随树体微旋，与 GPU 粒子自转同步
    veilMesh.rotation.y = t * 0.14 * morph;

    veilMat.uniforms.uTime.value = t;
    veilMat.uniforms.uMorph.value = morph;
    veilMat.uniforms.uResonanceY.value = resonance.y;
    veilMat.uniforms.uResonanceBoost.value = resonance.boost;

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
