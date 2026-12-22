import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { clamp, createRNG, lerp, smoothstep } from '../timeline.js';

/**
 * 1:1 复刻原片水晶圣诞树双形态无缝演变：
 * - 00:04.4 ~ 00:06.4 (step_49_shot_1 & step_29_shot_1): 凹面双曲埃菲尔式烟熏银紫拉丝水晶尖塔，直冲画顶、内蕴细碎暖金星火、底部泛起蓝青紫极光能量浪
 * - 00:07.0 ~ 00:12.5 (step_35_shot_3 & step_45_shot_1): 舒展为丰盈饱满的 7 层尖翼霜钻圣诞树（52,000 颗发丝级钻白/月光紫/香槟金星尘 + 1,050 颗高定珠宝四芒星芒），树尖雪白水晶峰直刺天球下三分之一！
 */

const TREE_TIERS = [
  { yTop: 6.84, yBot: 5.45, rTop: 0.01, rBot: 1.08, wings: 7, seed: 1.2 },
  { yTop: 6.08, yBot: 4.58, rTop: 0.22, rBot: 1.66, wings: 8, seed: 2.5 },
  { yTop: 5.26, yBot: 3.72, rTop: 0.44, rBot: 2.24, wings: 9, seed: 3.9 },
  { yTop: 4.42, yBot: 2.86, rTop: 0.68, rBot: 2.82, wings: 10, seed: 5.4 },
  { yTop: 3.56, yBot: 2.02, rTop: 0.96, rBot: 3.38, wings: 11, seed: 6.9 },
  { yTop: 2.70, yBot: 1.18, rTop: 1.24, rBot: 3.92, wings: 12, seed: 8.5 },
  { yTop: 1.88, yBot: 0.08, rTop: 1.54, rBot: 4.45, wings: 14, seed: 10.2 },
];

export function createCrystalTree({ starTex, glintTex }) {
  const group = new THREE.Group();
  const rand = createRNG(20261225);
  const scale = CONFIG.particleScale;

  // =========================================================================
  // 1. 7 层丰盈流丝羽化双曲水晶树冠（00:04.5-00:06 烟熏紫银埃菲尔尖塔 -> 00:10 丰满银钻圣诞树）
  // =========================================================================
  const segU = 104;
  const segV = 18;
  const cPos = [];
  const cUvs = [];
  const cMeta = [];
  const cIdx = [];

  let vOff = 0;
  for (let k = 0; k < TREE_TIERS.length; k++) {
    const tSpec = TREE_TIERS[k];
    const tierNorm = k / (TREE_TIERS.length - 1);
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const rBase = lerp(tSpec.rTop, tSpec.rBot, Math.pow(v, 1.54));
      const yBase = lerp(tSpec.yTop, tSpec.yBot, Math.pow(v, 0.88));
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const theta = u * Math.PI * 2;
        const wingMod =
          0.078 * Math.sin(theta * (tSpec.wings * 0.5) + tSpec.seed) +
          0.045 * Math.cos(theta * (tSpec.wings * 0.9) - tSpec.seed * 1.5) +
          0.025 * Math.sin(theta * (tSpec.wings * 1.4) + tSpec.seed * 0.8);
        const r = rBase * (1.0 + wingMod * Math.pow(v, 1.25));
        const y = yBase + Math.pow(v, 2.3) * 0.16 - wingMod * 0.36 * Math.pow(v, 1.4);

        const hemLimit =
          0.77 +
          0.10 * Math.sin(theta * 6.0 + tSpec.seed) +
          0.06 * Math.cos(theta * 14.0 - tSpec.seed * 1.7) +
          0.04 * Math.sin(theta * 27.0 + tSpec.seed * 2.4);

        cPos.push(Math.cos(theta) * r, Math.max(0.04, y), Math.sin(theta) * r);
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
      uSpireShape: { value: 0 },
      uDeepCol: { value: new THREE.Color('#24295c') },
      uMidCol: { value: new THREE.Color('#adb7fa') },
      uEdgeCol: { value: new THREE.Color('#7dd3fc') },
      uWishCol: { value: new THREE.Color('#fde68a') },
      uWishWaveY: { value: 9.0 },
      uWishStrength: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aMeta;
      uniform float uTime;
      uniform float uMorph;
      uniform float uSpireShape;

      varying vec2 vUv;
      varying vec3 vMeta;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying float vUnfurl;
      varying float vHeightNorm;
      varying float vWorldY;

      void main() {
        vUv = uv;
        vMeta = aMeta;

        float tierOrder = 1.0 - aMeta.x;
        float startM = tierOrder * 0.18;
        float localM = smoothstep(startM, min(startM + 0.58, 1.0), uMorph);
        vUnfurl = localM;

        float hNorm = clamp(position.y / 6.84, 0.0, 1.0);
        vHeightNorm = hNorm;
        // 00:07.0~00:10.0 凹面双曲埃菲尔玻璃尖塔：中上部优雅收束且树尖平滑圆润无细杆天线，下摆双翼大展！
        float concavePinch = mix(1.0, mix(1.22, 0.46, pow(hNorm, 0.74)), uSpireShape);
        vec3 sculptedTree = vec3(
          position.x * concavePinch,
          position.y * mix(1.0, 1.07, uSpireShape),
          position.z * concavePinch
        );

        float angle0 = atan(position.z, position.x) + (1.0 - localM) * 3.4;
        float gR = aMeta.z * 0.62;
        vec3 galPos = vec3(cos(angle0) * gR, 0.03, sin(angle0) * gR);

        float twist = (1.0 - localM) * 2.2;
        float ct = cos(twist);
        float st = sin(twist);
        vec3 morphed = mix(galPos, sculptedTree, localM);
        vec3 finalPos = vec3(
          morphed.x * ct - morphed.z * st,
          morphed.y,
          morphed.x * st + morphed.z * ct
        );

        vec4 wp = modelMatrix * vec4(finalPos, 1.0);
        vWorldY = wp.y;
        vec3 rotN = vec3(normal.x * ct - normal.z * st, normal.y, normal.x * st + normal.z * ct);
        vNormalW = normalize(mat3(modelMatrix) * rotN);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSpireShape;
      uniform vec3 uDeepCol;
      uniform vec3 uMidCol;
      uniform vec3 uEdgeCol;
      uniform vec3 uWishCol;
      uniform float uWishWaveY;
      uniform float uWishStrength;

      varying vec2 vUv;
      varying vec3 vMeta;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying float vUnfurl;
      varying float vHeightNorm;
      varying float vWorldY;

      void main() {
        if (vUnfurl <= 0.02) discard;

        float hemLimit = vMeta.y;
        // 3.0 升级：仰视尖塔期采用宽幅丝绒冰晶羽化，彻底消除 08:75~09:65 仰视穿层时的水平暗边伞缝！
        float featherW = mix(0.24, 0.40, uSpireShape);
        float laceMicro = 0.035 * sin(vUv.x * 6.2831853 * 22.0 + vMeta.x * 7.0);
        float featherMask = smoothstep(hemLimit + laceMicro, hemLimit + laceMicro - featherW, vUv.y);
        if (featherMask <= 0.004) discard;

        float angleU = vUv.x * 6.2831853;
        float s1 = 0.5 + 0.5 * sin(angleU * 66.0 + sin(vUv.y * 7.0 - uTime * 2.0) * 1.1 + vMeta.x * 8.0);
        float s2 = 0.5 + 0.5 * sin(angleU * 144.0 - uTime * 1.5 + vUv.y * 5.0);
        float silk = mix(0.36, 1.0, s1 * s1 * 0.62 + s2 * s2 * 0.52);

        float tipFrost = exp(-pow((vUv.y - (hemLimit - 0.11)) * 7.5, 2.0)) * mix(1.0, 0.28, uSpireShape);
        // 顶部宽幅有机波浪羽化（仰视尖塔期进一步放宽羽化带，彻底融化层间几何边界！）
        float topWave = 0.06 * sin(angleU * 7.0 + vMeta.x * 5.2) + 0.03 * cos(angleU * 13.0 - vMeta.x * 3.1);
        float neckFade = smoothstep(0.02 + topWave, mix(0.38, 0.54, uSpireShape) + topWave, vUv.y);

        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vViewDir);
        float fresnel = pow(1.0 - abs(dot(N, V)), 1.85);

        // 奢华全息欧泊水晶折射色彩：深邃午夜宝蓝内阴影 + 冰紫/极光青/香槟玫瑰棱镜火彩（还原 step_83_shot_10 珠宝级层次！）
        vec3 deepGlass = mix(uDeepCol * 0.56, vec3(0.20, 0.16, 0.46), uSpireShape * 0.62);
        vec3 iceLavender = mix(uMidCol, vec3(0.66, 0.58, 0.98), uSpireShape * 0.52);
        vec3 iceCyan = uEdgeCol;
        vec3 opalRose = mix(vec3(0.96, 0.72, 0.94), uWishCol, 0.42);
        vec3 frostWhite = vec3(0.98, 0.99, 1.0);

        float tintWave = 0.5 + 0.5 * sin(angleU * 2.0 + vMeta.x * 4.0 - uTime * 0.65);
        float prismWave = 0.5 + 0.5 * cos(angleU * 5.0 - vUv.y * 8.0 + uTime * 0.9 + vMeta.x * 3.2);
        vec3 midCol = mix(iceLavender, iceCyan, tintWave * 0.62);
        midCol = mix(midCol, opalRose, pow(prismWave, 3.0) * (1.0 - uSpireShape) * 0.34);
        vec3 bodyCol = mix(deepGlass, midCol, 0.44 + silk * 0.48);

        // 00:08.5~00:10.0 底部蓝青/品红极光折射色
        float baseAurora = (1.0 - smoothstep(0.08, 0.48, vHeightNorm)) * uSpireShape;
        vec3 auroraTint = mix(vec3(0.22, 0.78, 1.0), vec3(0.86, 0.48, 0.98), 0.5 + 0.5 * sin(angleU * 3.0 + uTime));
        bodyCol = mix(bodyCol, auroraTint, baseAurora * 0.42);

        // 许愿能量瀑布：自树顶滑落七层树冠的丝绒流金高光浪潮！
        float wishBand = exp(-pow((vWorldY - uWishWaveY) * 1.15, 2.0)) * uWishStrength;
        bodyCol = mix(bodyCol, mix(uWishCol, vec3(1.0), 0.45), clamp(wishBand * 0.85, 0.0, 0.92));

        // 树尖最高层雪白冰晶高光
        float summitSnow = smoothstep(0.76, 0.98, vHeightNorm) * (1.0 - uSpireShape * 0.45);
        bodyCol = mix(bodyCol, frostWhite, clamp(fresnel * 0.58 + tipFrost * 0.74 + summitSnow * 0.52, 0.0, 0.96));

        float alpha = neckFade * featherMask * silk * (0.044 + fresnel * 0.145 + tipFrost * 0.21 + uSpireShape * 0.042 + summitSnow * 0.085 + wishBand * 0.18);
        alpha *= smoothstep(0.02, 0.35, vUnfurl);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(bodyCol * (0.96 + tipFrost * 0.52 + fresnel * 0.36 + wishBand * 0.65), clamp(alpha, 0.0, 0.88));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
  canopyMesh.frustumCulled = false;
  // renderOrder=4 让刺入天球下三分之一的雪白水晶尖峰清晰叠加在天球玻璃前缘（1:1 复刻 step_35.png！）
  canopyMesh.renderOrder = 4;
  group.add(canopyMesh);

  // =========================================================================
  // 1B. 3.0 升级：树心深海琉璃水晶雕塑内芯（赋予 7 层树冠真实巴卡拉厚重立体纵深，告别空心单薄感！）
  // =========================================================================
  const coreGeo = new THREE.CylinderGeometry(0.04, 1.85, 6.45, 48, 24, true);
  coreGeo.translate(0, 3.35, 0);
  const coreMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uVis: { value: 0 },
      uSpireShape: { value: 0 },
      uDeepCol: { value: new THREE.Color('#24295c') },
      uMidCol: { value: new THREE.Color('#adb7fa') },
      uEdgeCol: { value: new THREE.Color('#7dd3fc') },
      uWishCol: { value: new THREE.Color('#fde68a') },
      uWishWaveY: { value: 9.0 },
      uWishStrength: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      uniform float uSpireShape;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying float vWorldY;
      void main() {
        vUv = uv;
        float hNorm = clamp(position.y / 6.84, 0.0, 1.0);
        float pinch = mix(1.0, mix(1.12, 0.42, pow(hNorm, 0.74)), uSpireShape);
        vec3 p = vec3(position.x * pinch, position.y * mix(1.0, 1.04, uSpireShape), position.z * pinch);
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldY = wp.y;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uVis;
      uniform vec3 uDeepCol;
      uniform vec3 uMidCol;
      uniform vec3 uEdgeCol;
      uniform vec3 uWishCol;
      uniform float uWishWaveY;
      uniform float uWishStrength;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying float vWorldY;
      void main() {
        if (uVis <= 0.004) discard;
        float ndotv = abs(dot(normalize(vNormalW), normalize(vViewDir)));
        float centerThick = pow(ndotv, 1.45);
        float angleU = vUv.x * 6.2831853;
        float rib = 0.65 + 0.35 * sin(angleU * 14.0 - vUv.y * 12.0 + uTime * 1.1);
        float vEnv = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
        float wishBand = exp(-pow((vWorldY - uWishWaveY) * 1.15, 2.0)) * uWishStrength;
        // 内部深宝石蓝紫折射阴影 + 边缘柔润极光冰青，衬托表层钻白光丝极致立体！
        vec3 col = mix(uDeepCol * 0.72, mix(uMidCol, uEdgeCol, 0.45) * 0.62, (1.0 - centerThick) * 0.65 + rib * 0.25);
        col = mix(col, uWishCol, clamp(wishBand * 0.75, 0.0, 0.85));
        float alpha = centerThick * vEnv * uVis * (0.34 + wishBand * 0.22);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.56));
      }
    `,
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const innerCoreMesh = new THREE.Mesh(coreGeo, coreMat);
  innerCoreMesh.frustumCulled = false;
  innerCoreMesh.renderOrder = 2;
  group.add(innerCoreMesh);

  // =========================================================================
  // 1C. 3.0 升级：3,800 颗巴黎高定七层悬链珍珠流光花环（芳登广场珠宝级垂弧灯链，终章璀璨流光！）
  // =========================================================================
  const garlandCount = Math.round(3800 * Math.max(scale, 0.75));
  const glPos = new Float32Array(garlandCount * 3);
  const glMeta = new Float32Array(garlandCount * 4); // x: size, y: phase, z: alongArc, w: tierNorm
  let gCursor = 0;
  for (let k = 0; k < TREE_TIERS.length; k++) {
    const tSpec = TREE_TIERS[k];
    const scallops = Math.max(6, Math.round(tSpec.wings * 0.85));
    const perTier = Math.floor(garlandCount / TREE_TIERS.length);
    const tierNorm = k / (TREE_TIERS.length - 1);
    const vEdge = 0.80;
    const rBase = lerp(tSpec.rTop, tSpec.rBot, Math.pow(vEdge, 1.54)) * 0.96;
    const yBase = lerp(tSpec.yTop, tSpec.yBot, Math.pow(vEdge, 0.88)) + 0.05;
    const droopAmp = lerp(0.11, 0.26, tierNorm);

    for (let j = 0; j < perTier && gCursor < garlandCount; j++) {
      const frac = j / perTier;
      const theta = frac * Math.PI * 2 + tSpec.seed * 0.45;
      const localArc = (frac * scallops) % 1.0; // [0..1] 单段悬链垂弧
      // 真实悬链抛物线垂坠 + 双线精致微偏
      const sag = 4.0 * localArc * (1.0 - localArc);
      const wingMod =
        0.072 * Math.sin(theta * (tSpec.wings * 0.5) + tSpec.seed) +
        0.040 * Math.cos(theta * (tSpec.wings * 0.9) - tSpec.seed * 1.5);
      const r = rBase * (1.0 + wingMod * 0.75) * (0.985 + sag * 0.045) + (rand() - 0.5) * 0.03;
      const y = yBase - sag * droopAmp + (rand() - 0.5) * 0.025;

      glPos[gCursor * 3] = Math.cos(theta) * r;
      glPos[gCursor * 3 + 1] = Math.max(0.14, y);
      glPos[gCursor * 3 + 2] = Math.sin(theta) * r;

      const isJewelNode = Math.abs(localArc - 0.5) < 0.045 || localArc < 0.03;
      glMeta[gCursor * 4] = isJewelNode ? 1.15 + rand() * 0.75 : 0.36 + rand() * 0.42;
      glMeta[gCursor * 4 + 1] = rand() * Math.PI * 2;
      glMeta[gCursor * 4 + 2] = frac;
      glMeta[gCursor * 4 + 3] = tierNorm;
      gCursor++;
    }
  }
  const garlandGeo = new THREE.BufferGeometry();
  garlandGeo.setAttribute('position', new THREE.BufferAttribute(glPos.subarray(0, gCursor * 3), 3));
  garlandGeo.setAttribute('aMeta', new THREE.BufferAttribute(glMeta.subarray(0, gCursor * 4), 4));
  const garlandMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uVis: { value: 0 },
      uWarmCol: { value: new THREE.Color('#fde68a') },
      uEdgeCol: { value: new THREE.Color('#e0f2fe') },
      uWishWaveY: { value: 9.0 },
      uWishStrength: { value: 0.0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
      uMap: { value: starTex },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uWishWaveY;
      uniform float uWishStrength;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vWarmMix;
      varying float vWish;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec4 mvPosition = viewMatrix * wp;
        // 沿珍珠链流淌的优雅星光波纹（高定珠宝流光！）
        float wave = pow(0.5 + 0.5 * sin(aMeta.z * 37.699 - uTime * 2.1 + aMeta.w * 4.5), 2.4);
        float tw = 0.52 + 0.48 * sin(uTime * 3.6 + aMeta.y);
        float wishBand = exp(-pow((wp.y - uWishWaveY) * 1.1, 2.0)) * uWishStrength;
        vWish = wishBand;
        vWarmMix = clamp(0.45 + 0.55 * sin(aMeta.y + aMeta.z * 18.0), 0.0, 1.0);
        vAlpha = clamp((0.36 + wave * 0.58) * tw + wishBand * 0.72, 0.0, 1.0);
        float sz = aMeta.x * (0.95 + wave * 0.45 + wishBand * 0.7) * uPixelRatio * (34.0 / max(-mvPosition.z, 1.2));
        gl_PointSize = clamp(sz, 1.2, 12.5);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uVis;
      uniform vec3 uWarmCol;
      uniform vec3 uEdgeCol;
      varying float vAlpha;
      varying float vWarmMix;
      varying float vWish;
      void main() {
        if (uVis <= 0.004 || vAlpha <= 0.004) discard;
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.015) discard;
        vec3 col = mix(uEdgeCol, uWarmCol, vWarmMix);
        col = mix(col, vec3(1.0, 0.99, 0.96), clamp(tex.r * 0.72 + vWish * 0.55, 0.0, 1.0));
        gl_FragColor = vec4(col * (1.22 + vWish * 0.65), tex.a * vAlpha * uVis * 0.92);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const garlandPoints = new THREE.Points(garlandGeo, garlandMat);
  garlandPoints.frustumCulled = false;
  garlandPoints.renderOrder = 6;
  group.add(garlandPoints);

  // =========================================================================
  // 2. 280 根飘逸烟熏银紫流丝（复刻 step_49_shot_1 & step_29_shot_1 塔侧飘飞的冰丝光缕！）
  // =========================================================================
  const strandCount = Math.round(280 * Math.max(scale, 0.75));
  const segsPerStrand = 14;
  const fPos = [];
  const fUvs = [];
  const fMeta = [];
  const fIdx = [];

  let vCursor = 0;
  for (let sIdx = 0; sIdx < strandCount; sIdx++) {
    const tierIdx = Math.min(TREE_TIERS.length - 1, Math.floor(Math.pow(rand(), 0.75) * TREE_TIERS.length));
    const tSpec = TREE_TIERS[tierIdx];
    const baseTheta = rand() * Math.PI * 2;
    const swirlDelta = (rand() < 0.5 ? 1 : -1) * (0.28 + rand() * 0.48);
    const yStart = tSpec.yTop;
    const yEnd = tSpec.yBot + (rand() - 0.5) * 0.16;
    const rStart = tSpec.rTop * (0.6 + rand() * 0.45);
    const rEnd = tSpec.rBot * (0.82 + rand() * 0.22);
    const strandSeed = rand();
    const baseWidth = 0.018 + rand() * 0.016;

    const pts = [];
    for (let j = 0; j <= segsPerStrand; j++) {
      const p = j / segsPerStrand;
      const r = lerp(rStart, rEnd, Math.pow(p, 1.54));
      const y = lerp(yStart, yEnd, Math.pow(p, 0.88)) + Math.pow(p, 2.3) * 0.14;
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

      const hOrder = clamp(curr.y / 6.84, 0, 1);
      fMeta.push(strandSeed, hOrder, baseTheta, 0);
      fMeta.push(strandSeed, hOrder, baseTheta, 0);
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
      uSpireShape: { value: 0 },
      uTintCol: { value: new THREE.Color('#adb7fa') },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uMorph;
      uniform float uSpireShape;
      varying vec2 vUv;
      varying float vSeed;
      varying float vLocalM;

      void main() {
        vUv = uv;
        vSeed = aMeta.x;
        float delay = aMeta.y * 0.20 + aMeta.x * 0.06;
        float localM = smoothstep(delay, min(delay + 0.60, 1.0), uMorph);
        vLocalM = localM;

        float hNorm = clamp(position.y / 6.84, 0.0, 1.0);
        float pinch = mix(1.0, mix(1.22, 0.46, pow(hNorm, 0.74)), uSpireShape);
        vec3 sculpted = vec3(position.x * pinch, position.y * mix(1.0, 1.07, uSpireShape), position.z * pinch);

        float gR = 2.0 + aMeta.x * 5.2;
        float gA = aMeta.z - uTime * 0.35 + uv.x * 1.1;
        vec3 galPos = vec3(cos(gA) * gR, 0.04, sin(gA) * gR);

        vec3 pos = mix(galPos, sculpted, localM);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSpireShape;
      uniform vec3 uTintCol;
      varying vec2 vUv;
      varying float vSeed;
      varying float vLocalM;

      void main() {
        if (vLocalM <= 0.03) discard;
        float crossD = (vUv.y - 0.5) * 2.0;
        float profile = exp(-crossD * crossD * 7.0);
        float along = sin(vUv.x * 3.14159);
        float pulse = 0.65 + 0.35 * sin(vUv.x * 14.0 - uTime * 3.8 + vSeed * 20.0);
        vec3 col = mix(uTintCol, vec3(0.98, 0.98, 1.0), 0.45 + vUv.x * 0.45);
        float alpha = profile * along * pulse * (0.11 + uSpireShape * 0.22) * smoothstep(0.03, 0.35, vLocalM);
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col * 1.15, clamp(alpha, 0.0, 0.92));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const filamentMesh = new THREE.Mesh(filamentGeo, filamentMat);
  filamentMesh.frustumCulled = false;
  filamentMesh.renderOrder = 4;
  group.add(filamentMesh);

  // =========================================================================
  // 3. 52,000 颗发丝级精细钻白/月光紫/香槟金星尘（饱满立体 + 树尖高密雪钻峰！）
  // =========================================================================
  const particleCount = Math.round(52000 * scale);
  const pTreePos = new Float32Array(particleCount * 3);
  const pGalaxy = new Float32Array(particleCount * 4);
  const pMeta = new Float32Array(particleCount * 3);
  const pTipBias = new Float32Array(particleCount);
  const pColors = new Float32Array(particleCount * 3);

  const tierWeights = TREE_TIERS.map((t) => Math.pow(t.rBot, 1.05));
  const totalTierW = tierWeights.reduce((a, b) => a + b, 0);
  function pickTier() {
    let target = rand() * totalTierW;
    for (let i = 0; i < TREE_TIERS.length; i++) {
      target -= tierWeights[i];
      if (target <= 0) return TREE_TIERS[i];
    }
    return TREE_TIERS[TREE_TIERS.length - 1];
  }

  const cPure = new THREE.Color('#ffffff');
  const cIce = new THREE.Color('#e0e7ff');
  const cLav = new THREE.Color('#c4b5fd');
  const cChampagne = new THREE.Color('#fde68a');
  const cWarmGold = new THREE.Color('#f59e0b');
  const cRose = new THREE.Color('#f472b6');
  const cCyan = new THREE.Color('#7dd3fc');

  for (let i = 0; i < particleCount; i++) {
    let tx, ty, tz, tipFactor;

    if (i < particleCount * 0.10) {
      // 专门加强顶部两层（y = 5.1..6.86）的细密雪钻星尘，确保 00:07.3 & 00:11.4 巨球特写下树尖璀璨饱满！
      const tSpec = i < particleCount * 0.06 ? TREE_TIERS[0] : TREE_TIERS[1];
      const v = Math.pow(rand(), 0.78);
      const rBase = lerp(tSpec.rTop, tSpec.rBot, Math.pow(v, 1.48));
      const yBase = lerp(tSpec.yTop, tSpec.yBot, Math.pow(v, 0.88));
      const theta = rand() * Math.PI * 2;
      const radFill = rand() < 0.74 ? 0.84 + rand() * 0.18 : 0.18 + rand() * 0.66;
      const r = rBase * radFill;
      tx = Math.cos(theta) * r;
      ty = Math.max(0.05, yBase + (rand() - 0.5) * 0.10);
      tz = Math.sin(theta) * r;
      tipFactor = clamp(0.45 + (1.0 - v) * 0.55, 0, 1);
    } else if (i < particleCount * 0.90) {
      const tSpec = pickTier();
      const v = Math.pow(rand(), 0.74);
      const rBase = lerp(tSpec.rTop, tSpec.rBot, Math.pow(v, 1.54));
      const yBase = lerp(tSpec.yTop, tSpec.yBot, Math.pow(v, 0.88));
      const theta = rand() * Math.PI * 2;
      const wingMod =
        0.078 * Math.sin(theta * (tSpec.wings * 0.5) + tSpec.seed) +
        0.045 * Math.cos(theta * (tSpec.wings * 0.9) - tSpec.seed * 1.5);

      const radFill = rand() < 0.72 ? 0.88 + rand() * 0.14 : 0.22 + rand() * 0.66;
      const r = rBase * (1.0 + wingMod * Math.pow(v, 1.25)) * radFill;
      const y = yBase + Math.pow(v, 2.3) * 0.16 + (rand() - 0.5) * 0.15;

      tx = Math.cos(theta) * r;
      ty = Math.max(0.05, y);
      tz = Math.sin(theta) * r;
      tipFactor = clamp(Math.pow(v, 1.9) * radFill, 0, 1);
    } else {
      const r = Math.pow(rand(), 0.76) * 4.45;
      const th = rand() * Math.PI * 2;
      tx = Math.cos(th) * r;
      ty = 0.04 + rand() * (0.95 * (1.0 - r / 4.9));
      tz = Math.sin(th) * r;
      tipFactor = clamp(r / 4.45, 0, 1);
    }

    pTreePos[i * 3] = tx;
    pTreePos[i * 3 + 1] = ty;
    pTreePos[i * 3 + 2] = tz;
    pTipBias[i] = tipFactor;

    const arm = i % 3;
    const gR = 2.02 + Math.pow(rand(), 1.25) * 6.5;
    const gAngle = (arm / 3) * Math.PI * 2 + Math.log(gR + 0.5) * 3.1 + (rand() + rand() - 1.0) * 0.35;
    pGalaxy[i * 4] = gR;
    pGalaxy[i * 4 + 1] = gAngle;
    pGalaxy[i * 4 + 2] = (rand() - 0.5) * 0.04;
    pGalaxy[i * 4 + 3] = 0.46 / Math.pow(gR + 0.55, 0.62);

    pMeta[i * 3] = 0.22 + Math.pow(rand(), 3.7) * 0.98 + tipFactor * 0.15;
    pMeta[i * 3 + 1] = rand() * Math.PI * 2;
    pMeta[i * 3 + 2] = rand();

    // 原片 00:10 高定珠宝级精细色彩比：68% 钻白/冰银/月光紫 + 22% 香槟金/暖琥珀金 + 10% 精微珠宝玫粉与冰青反光！
    const s = pMeta[i * 3 + 2];
    let col;
    if (s < 0.34) col = cPure;
    else if (s < 0.54) col = cIce;
    else if (s < 0.68) col = cLav;
    else if (s < 0.83) col = cChampagne;
    else if (s < 0.90) col = cWarmGold;
    else if (s < 0.95) col = cRose;
    else col = cCyan;

    pColors[i * 3] = col.r;
    pColors[i * 3 + 1] = col.g;
    pColors[i * 3 + 2] = col.b;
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
      uSpireShape: { value: 0 },
      uThemeTint: { value: new THREE.Color('#ffffff') },
      uThemeMix: { value: 0.0 },
      uWishCol: { value: new THREE.Color('#fde68a') },
      uWishWaveY: { value: 9.0 },
      uWishStrength: { value: 0.0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
      uMap: { value: starTex },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aGalaxy;
      attribute vec3 aMeta;
      attribute float aTip;

      uniform float uTime;
      uniform float uMorph;
      uniform float uSpireShape;
      uniform vec3 uThemeTint;
      uniform float uThemeMix;
      uniform vec3 uWishCol;
      uniform float uWishWaveY;
      uniform float uWishStrength;
      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float gR = aGalaxy.x;
        float gTheta = aGalaxy.y - uTime * aGalaxy.w;
        vec3 galPos = vec3(cos(gTheta) * gR, aGalaxy.z, sin(gTheta) * gR);

        float hNorm = clamp(position.y / 6.84, 0.0, 1.0);
        float delay = hNorm * 0.22 + aMeta.z * 0.06;
        float localM = smoothstep(delay, min(delay + 0.58, 1.0), uMorph);

        float pinch = mix(1.0, mix(1.22, 0.46, pow(hNorm, 0.74)), uSpireShape);
        vec3 sculpted = vec3(position.x * pinch, position.y * mix(1.0, 1.07, uSpireShape), position.z * pinch);

        float treeSpin = uTime * 0.14 * localM;
        float ct = cos(treeSpin);
        float st = sin(treeSpin);
        vec3 spun = vec3(
          sculpted.x * ct - sculpted.z * st,
          sculpted.y + sin(uTime * 2.0 + aMeta.y) * 0.015,
          sculpted.x * st + sculpted.z * ct
        );

        float vortexSpin = (1.0 - localM) * (3.2 + hNorm * 2.0);
        float cv = cos(vortexSpin);
        float sv = sin(vortexSpin);
        vec3 blended = mix(galPos, spun, localM);
        vec3 pos = vec3(blended.x * cv - blended.z * sv, blended.y, blended.x * sv + blended.z * cv);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        float tw = 0.45 + 0.55 * sin(uTime * (2.6 + aMeta.z * 4.2) + aMeta.y);

        float wishBand = exp(-pow((pos.y - uWishWaveY) * 1.1, 2.0)) * uWishStrength * localM;

        vec3 baseCol = mix(color, mix(color, uThemeTint, 0.55), uThemeMix);
        vec3 spireWarm = mix(baseCol, vec3(1.0, 0.88, 0.48), step(0.68, aMeta.z) * uSpireShape * 0.85);
        vColor = mix(spireWarm, vec3(1.0), aTip * 0.40 * localM);
        vColor = mix(vColor, mix(uWishCol, vec3(1.0), 0.45), clamp(wishBand * 0.85, 0.0, 0.95));
        vAlpha = clamp((tw * (0.44 + aTip * 0.32) + wishBand * 0.65) * smoothstep(0.05, 0.35, localM), 0.0, 1.0);

        float sz = aMeta.x * (1.0 + wishBand * 0.72) * uPixelRatio * (32.0 / max(-mvPosition.z, 1.0));
        gl_PointSize = clamp(sz, 1.0, 13.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.005) discard;
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.015) discard;
        gl_FragColor = vec4(vColor * (0.96 + tex.r * 0.65), tex.a * clamp(vAlpha, 0.0, 1.0));
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const treeParticles = new THREE.Points(pGeo, pMat);
  treeParticles.frustumCulled = false;
  treeParticles.renderOrder = 5;
  group.add(treeParticles);

  // =========================================================================
  // 4. 1,050 颗高定珠宝级极细光圈四芒星芒（严格收在树冠内部，绝不散落黑底外缘！）
  // =========================================================================
  const glintCount = Math.round(1050 * Math.max(scale, 0.78));
  const gTreePos = new Float32Array(glintCount * 3);
  const gMeta = new Float32Array(glintCount * 3);
  const gColors = new Float32Array(glintCount * 3);

  for (let i = 0; i < glintCount; i++) {
    const tSpec = pickTier();
    const isHero = i < Math.round(110 * Math.max(scale, 0.78));
    const v = isHero ? 0.48 + rand() * 0.46 : 0.18 + rand() * 0.78;
    const rBase = lerp(tSpec.rTop, tSpec.rBot, Math.pow(v, 1.54));
    const yBase = lerp(tSpec.yTop, tSpec.yBot, Math.pow(v, 0.88));
    const theta = rand() * Math.PI * 2;
    const r = rBase * (0.78 + rand() * 0.20);

    gTreePos[i * 3] = Math.cos(theta) * r;
    gTreePos[i * 3 + 1] = Math.max(0.28, yBase + Math.pow(v, 2.3) * 0.14 + (rand() - 0.5) * 0.10);
    gTreePos[i * 3 + 2] = Math.sin(theta) * r;

    gMeta[i * 3] = isHero ? 5.6 + rand() * 4.4 : 1.8 + Math.pow(rand(), 2.0) * 3.0;
    gMeta[i * 3 + 1] = rand() * Math.PI * 2;
    gMeta[i * 3 + 2] = rand();

    const s = gMeta[i * 3 + 2];
    let col;
    if (s < 0.42) col = cPure;
    else if (s < 0.72) col = cChampagne;
    else if (s < 0.85) col = cRose;
    else if (s < 0.94) col = cCyan;
    else col = cLav;

    gColors[i * 3] = col.r;
    gColors[i * 3 + 1] = col.g;
    gColors[i * 3 + 2] = col.b;
  }

  const gGeo = new THREE.BufferGeometry();
  gGeo.setAttribute('position', new THREE.BufferAttribute(gTreePos, 3));
  gGeo.setAttribute('aMeta', new THREE.BufferAttribute(gMeta, 3));
  gGeo.setAttribute('color', new THREE.BufferAttribute(gColors, 3));

  const gMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMorph: { value: 0 },
      uSpireShape: { value: 0 },
      uWishCol: { value: new THREE.Color('#fde68a') },
      uWishWaveY: { value: 9.0 },
      uWishStrength: { value: 0.0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
      uMap: { value: glintTex },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aMeta;
      uniform float uTime;
      uniform float uMorph;
      uniform float uSpireShape;
      uniform vec3 uWishCol;
      uniform float uWishWaveY;
      uniform float uWishStrength;
      uniform float uPixelRatio;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float hNorm = clamp(position.y / 6.84, 0.0, 1.0);
        float localM = smoothstep(hNorm * 0.22, min(hNorm * 0.22 + 0.58, 1.0), uMorph);
        float pinch = mix(1.0, mix(1.22, 0.46, pow(hNorm, 0.74)), uSpireShape);
        vec3 sculpted = vec3(position.x * pinch, position.y * mix(1.0, 1.07, uSpireShape), position.z * pinch);

        float treeSpin = uTime * 0.14 * localM;
        float ct = cos(treeSpin);
        float st = sin(treeSpin);
        vec3 pos = vec3(sculpted.x * ct - sculpted.z * st, sculpted.y, sculpted.x * st + sculpted.z * ct);

        float rawSin = 0.5 + 0.5 * sin(uTime * (2.8 + aMeta.z * 3.8) + aMeta.y);
        float flash = 0.38 + 0.62 * pow(rawSin, 2.2);
        float wishBand = exp(-pow((pos.y - uWishWaveY) * 1.1, 2.0)) * uWishStrength * localM;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        vec3 baseCol = mix(color, vec3(1.0, 0.90, 0.58), uSpireShape * 0.72);
        baseCol = mix(baseCol, uWishCol, clamp(wishBand * 0.75, 0.0, 0.85));
        vColor = baseCol * (1.1 + flash * 0.52 + wishBand * 0.68);
        vAlpha = clamp((flash + wishBand * 0.55) * smoothstep(0.35, 0.92, localM) * mix(1.0, 0.40, uSpireShape), 0.0, 1.0);

        float sz = aMeta.x * mix(1.0, 0.42, uSpireShape) * (0.76 + flash * 0.38 + wishBand * 0.55) * uPixelRatio * (46.0 / max(-mvPosition.z, 1.2));
        gl_PointSize = clamp(sz, 1.5, 62.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.005) discard;
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.012) discard;
        vec3 col = mix(vColor, vec3(1.0), pow(tex.r, 4.0) * 0.48);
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
  jewelGlints.renderOrder = 6;
  group.add(jewelGlints);

  // =========================================================================
  // 5. 2.0 升级：340 枚真 3D 切面巴卡拉钻晶枝间垂坠（精准镶嵌七层枝翼，360° 环游真实多面钻光闪烁！）
  // =========================================================================
  const prismCount = Math.round(340 * Math.max(scale, 0.72));
  const prismGeo = new THREE.OctahedronGeometry(0.036, 0);
  prismGeo.scale(0.64, 1.72, 0.64);
  prismGeo.computeVertexNormals();

  const prPos = new Float32Array(prismCount * 3);
  const prMeta = new Float32Array(prismCount * 4); // x: scale, y: phase, z: spinSpeed, w: rimBias
  for (let i = 0; i < prismCount; i++) {
    // 全部精准镶嵌在七层枝翼尖端与晶丝之间，零突兀悬浮块，宛如高定巴卡拉水晶垂饰！
    const tSpec = pickTier();
    const v = 0.34 + rand() * 0.62;
    const rBase = lerp(tSpec.rTop, tSpec.rBot, Math.pow(v, 1.54));
    const yBase = lerp(tSpec.yTop, tSpec.yBot, Math.pow(v, 0.88));
    const th = rand() * Math.PI * 2;
    const wingMod =
      0.078 * Math.sin(th * (tSpec.wings * 0.5) + tSpec.seed) +
      0.045 * Math.cos(th * (tSpec.wings * 0.9) - tSpec.seed * 1.5);
    const r = rBase * (1.0 + wingMod * Math.pow(v, 1.25)) * (0.76 + rand() * 0.22);
    prPos[i * 3] = Math.cos(th) * r;
    prPos[i * 3 + 1] = Math.max(0.32, yBase + Math.pow(v, 2.3) * 0.14 - 0.03);
    prPos[i * 3 + 2] = Math.sin(th) * r;
    prMeta[i * 4] = 0.48 + Math.pow(rand(), 2.2) * 0.72;
    prMeta[i * 4 + 1] = rand() * Math.PI * 2;
    prMeta[i * 4 + 2] = (rand() < 0.5 ? 1 : -1) * (0.7 + rand() * 1.6);
    prMeta[i * 4 + 3] = v;
  }

  prismGeo.setAttribute('aInstPos', new THREE.InstancedBufferAttribute(prPos, 3));
  prismGeo.setAttribute('aInstMeta', new THREE.InstancedBufferAttribute(prMeta, 4));

  const prismMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uVis: { value: 0 },
      uColMid: { value: new THREE.Color('#adb7fa') },
      uColEdge: { value: new THREE.Color('#7dd3fc') },
      uWishCol: { value: new THREE.Color('#fde68a') },
      uWishWaveY: { value: 9.0 },
      uWishStrength: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aInstPos;
      attribute vec4 aInstMeta;

      uniform float uTime;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      varying float vPhase;
      varying float vIsFloat;

      void main() {
        vPhase = aInstMeta.y;
        vIsFloat = aInstMeta.w;

        // 每枚切面钻晶独立自转并微微摇曳，折射出真实多面宝石火彩！
        float spin = uTime * aInstMeta.z + aInstMeta.y;
        float cs = cos(spin);
        float ss = sin(spin);
        float tilt = sin(uTime * 1.3 + aInstMeta.y) * 0.16;
        float ct = cos(tilt);
        float st = sin(tilt);

        vec3 p = position * aInstMeta.x;
        // 先自转 Y，再微倾 Z
        vec3 pRot = vec3(p.x * cs - p.z * ss, p.y, p.x * ss + p.z * cs);
        pRot = vec3(pRot.x * ct - pRot.y * st, pRot.x * st + pRot.y * ct, pRot.z);

        vec3 nRot = vec3(normal.x * cs - normal.z * ss, normal.y, normal.x * ss + normal.z * cs);
        nRot = vec3(nRot.x * ct - nRot.y * st, nRot.x * st + nRot.y * ct, nRot.z);

        vec3 instOrigin = aInstPos;
        instOrigin.y += sin(uTime * 2.1 + aInstMeta.y) * 0.02;

        vec4 wp = modelMatrix * vec4(instOrigin + pRot, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * nRot);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uVis;
      uniform vec3 uColMid;
      uniform vec3 uColEdge;
      uniform vec3 uWishCol;
      uniform float uWishWaveY;
      uniform float uWishStrength;

      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      varying float vPhase;
      varying float vIsFloat;

      void main() {
        if (uVis <= 0.004) discard;
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vViewDir);
        float ndotv = abs(dot(N, V));
        float fresnel = pow(1.0 - ndotv, 2.2);

        // 双主光源切面高光（树顶天球顶光 + 镜头侧前方冷钻高光），360° 环游时切面真实闪耀！
        vec3 L1 = normalize(vec3(0.0, 7.31, 0.0) - vWorldPos);
        vec3 L2 = normalize(vec3(0.45, 0.55, 0.75));
        float spec1 = pow(max(dot(reflect(-L1, N), V), 0.0), 20.0);
        float spec2 = pow(max(dot(reflect(-L2, N), V), 0.0), 28.0);
        float facetLit = 0.25 + 0.75 * max(dot(N, L1), 0.0);

        // 真实钻石色散虹彩（高定施华洛世奇微棱镜火彩）
        float dispAngle = dot(N, V) * 6.0 + vPhase + uTime * 1.4;
        vec3 rainbowFire = vec3(
          0.55 + 0.45 * sin(dispAngle),
          0.55 + 0.45 * sin(dispAngle + 2.094),
          0.55 + 0.45 * sin(dispAngle + 4.188)
        );

        float wishBand = exp(-pow((vWorldPos.y - uWishWaveY) * 1.1, 2.0)) * uWishStrength;
        vec3 baseGlass = mix(uColMid, uColEdge, fresnel * 0.7);
        vec3 col = baseGlass * facetLit + rainbowFire * fresnel * 0.65;
        col += vec3(1.0, 0.99, 0.96) * (spec1 * 1.25 + spec2 * 1.45);
        col = mix(col, mix(uWishCol, vec3(1.0), 0.45), clamp(wishBand * 0.85, 0.0, 0.92));

        float tw = 0.48 + 0.52 * pow(0.5 + 0.5 * sin(uTime * 3.4 + vPhase), 2.0);
        float alpha = (0.14 + fresnel * 0.42 + spec1 * 0.72 + spec2 * 0.88 + wishBand * 0.48) * tw * uVis;
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col * (1.22 + wishBand * 0.55), clamp(alpha, 0.0, 0.98));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const crystalPrisms = new THREE.InstancedMesh(prismGeo, prismMat, prismCount);
  const identMat = new THREE.Matrix4();
  for (let i = 0; i < prismCount; i++) crystalPrisms.setMatrixAt(i, identMat);
  crystalPrisms.instanceMatrix.needsUpdate = true;
  crystalPrisms.frustumCulled = false;
  crystalPrisms.renderOrder = 6;
  group.add(crystalPrisms);

  function applyPalette(palette, isDefaultOpal = true) {
    canopyMat.uniforms.uDeepCol.value.copy(palette.canopyDeep);
    canopyMat.uniforms.uMidCol.value.copy(palette.canopyMid);
    canopyMat.uniforms.uEdgeCol.value.copy(palette.canopyEdge);
    canopyMat.uniforms.uWishCol.value.copy(palette.wishTint);
    filamentMat.uniforms.uTintCol.value.copy(palette.canopyMid);
    pMat.uniforms.uThemeTint.value.copy(palette.canopyMid);
    pMat.uniforms.uThemeMix.value = isDefaultOpal ? 0.0 : 0.62;
    pMat.uniforms.uWishCol.value.copy(palette.wishTint);
    gMat.uniforms.uWishCol.value.copy(palette.wishTint);
    prismMat.uniforms.uColMid.value.copy(palette.canopyMid);
    prismMat.uniforms.uColEdge.value.copy(palette.canopyEdge);
    prismMat.uniforms.uWishCol.value.copy(palette.wishTint);
    coreMat.uniforms.uDeepCol.value.copy(palette.canopyDeep);
    coreMat.uniforms.uMidCol.value.copy(palette.canopyMid);
    coreMat.uniforms.uEdgeCol.value.copy(palette.canopyEdge);
    coreMat.uniforms.uWishCol.value.copy(palette.wishTint);
    garlandMat.uniforms.uWarmCol.value.copy(palette.wishTint);
    garlandMat.uniforms.uEdgeCol.value.copy(palette.canopyEdge);
  }

  function update(t, morph, wishWaveY = 9.0, wishStrength = 0.0) {
    group.visible = morph > 0.002;
    if (!group.visible) return;

    // 1:1 对齐真实 32 帧时间轴：
    // 00:06.8 ~ 00:09.85 为凹面双曲埃菲尔玻璃尖塔 (step_77_shot_6~11, step_83_shot_1)
    // 00:09.65 ~ 00:11.15 提前平滑舒展归位至 y=6.84，确保天球在 y=7.31 凝聚时树尖优雅轻吻球底绝不刺穿球心！
    const spireShape = 1.0 - smoothstep(9.65, 11.15, t);

    canopyMesh.rotation.y = t * 0.14 * morph;
    innerCoreMesh.rotation.y = t * 0.14 * morph;
    filamentMesh.rotation.y = t * 0.14 * morph;
    crystalPrisms.rotation.y = t * 0.14 * morph;
    garlandPoints.rotation.y = t * 0.14 * morph;

    coreMat.uniforms.uTime.value = t;
    coreMat.uniforms.uVis.value = smoothstep(0.18, 0.85, morph);
    coreMat.uniforms.uSpireShape.value = spireShape;
    coreMat.uniforms.uWishWaveY.value = wishWaveY;
    coreMat.uniforms.uWishStrength.value = wishStrength;

    canopyMat.uniforms.uTime.value = t;
    canopyMat.uniforms.uMorph.value = morph;
    canopyMat.uniforms.uSpireShape.value = spireShape;
    canopyMat.uniforms.uWishWaveY.value = wishWaveY;
    canopyMat.uniforms.uWishStrength.value = wishStrength;

    filamentMat.uniforms.uTime.value = t;
    filamentMat.uniforms.uMorph.value = morph;
    filamentMat.uniforms.uSpireShape.value = spireShape;

    pMat.uniforms.uTime.value = t;
    pMat.uniforms.uMorph.value = morph;
    pMat.uniforms.uSpireShape.value = spireShape;
    pMat.uniforms.uWishWaveY.value = wishWaveY;
    pMat.uniforms.uWishStrength.value = wishStrength;

    gMat.uniforms.uTime.value = t;
    gMat.uniforms.uMorph.value = morph;
    gMat.uniforms.uSpireShape.value = spireShape;
    gMat.uniforms.uWishWaveY.value = wishWaveY;
    gMat.uniforms.uWishStrength.value = wishStrength;

    const prismVis = smoothstep(12.25, 13.85, t) * morph;
    crystalPrisms.visible = prismVis > 0.004;
    garlandPoints.visible = prismVis > 0.004;
    if (crystalPrisms.visible) {
      prismMat.uniforms.uTime.value = t;
      prismMat.uniforms.uVis.value = prismVis;
      prismMat.uniforms.uWishWaveY.value = wishWaveY;
      prismMat.uniforms.uWishStrength.value = wishStrength;
      garlandMat.uniforms.uTime.value = t;
      garlandMat.uniforms.uVis.value = prismVis;
      garlandMat.uniforms.uWishWaveY.value = wishWaveY;
      garlandMat.uniforms.uWishStrength.value = wishStrength;
    }
  }

  function onResize() {
    const pr = Math.min(window.devicePixelRatio, 1.5);
    pMat.uniforms.uPixelRatio.value = pr;
    gMat.uniforms.uPixelRatio.value = pr;
    garlandMat.uniforms.uPixelRatio.value = pr;
  }

  return { group, applyPalette, update, onResize };
}
