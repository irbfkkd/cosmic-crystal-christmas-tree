import * as THREE from 'three';
import { CONFIG, THEMES } from '../config.js';
import { clamp, createRNG, lerp, smoothstep } from '../timeline.js';

/**
 * 棱镜流金螺旋光带系统（1:1 复刻原片 00:04 / 00:06 前景炽烈斜掠金白光带与七彩棱镜色散边缘，以及 00:10 缠绕全树的金色流光丝带）
 */
export function createSpiralRibbons({ glowTex, glintTex }) {
  const group = new THREE.Group();
  const rand = createRNG(93091069);
  const scale = CONFIG.particleScale;

  /**
   * 沿七重双曲圣诞树外廓包络线计算螺旋轨迹
   * s ∈ [0, 1]: 0 = 底部银河盘起笔, 1 = 树顶星云天球底部收束
   */
  function evalHelixPoint(s, phaseOffset = 0, turns = 3.15, radiusBias = 1.04) {
    const y = lerp(0.16, 6.72, s);
    // 贴合七重双曲圆锥外廓包络并带轻微层间起伏
    const coneR = lerp(3.72, 0.14, Math.pow(s, 0.88)) * radiusBias;
    const tierRipple = 1.0 + 0.045 * Math.sin(s * Math.PI * 13.0);
    const r = coneR * tierRipple;
    const theta = phaseOffset + s * Math.PI * 2.0 * turns;
    return new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r);
  }

  function buildRibbonMesh(phaseOffset, turns, baseHalfWidth, radiusBias) {
    const segs = 240;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= segs; i++) {
      const s = i / segs;
      const p = evalHelixPoint(s, phaseOffset, turns, radiusBias);
      const pNext = evalHelixPoint(Math.min(1, s + 0.004), phaseOffset, turns, radiusBias);
      const tangent = pNext.clone().sub(p).normalize();
      const radialOut = new THREE.Vector3(p.x, 0, p.z).normalize();
      // 让丝带平面朝外倾斜，无论低仰角还是平视都能展现饱满宽阔的流光切面
      const side = new THREE.Vector3().crossVectors(tangent, radialOut).normalize().lerp(new THREE.Vector3(0, 1, 0), 0.35).normalize();

      // 下宽上窄，匹配透视张力
      const w = baseHalfWidth * lerp(1.35, 0.42, Math.pow(s, 0.85)) * Math.sin(clamp(s * 14.0, 0, 1) * Math.PI * 0.5);

      positions.push(p.x - side.x * w, p.y - side.y * w, p.z - side.z * w);
      positions.push(p.x + side.x * w, p.y + side.y * w, p.z + side.z * w);

      uvs.push(s, 0);
      uvs.push(s, 1);
    }

    for (let i = 0; i < segs; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    const geo = new THREE.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    return geo;
  }

  const ribbonShaderTemplate = {
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uProgress;
      uniform float uOpacity;
      uniform float uPrismAmount;
      uniform float uResonanceY;
      uniform float uResonanceBoost;
      uniform vec3 uColCore;
      uniform vec3 uColGlow;
      uniform vec3 uColPrismA;
      uniform vec3 uColPrismB;

      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        float s = vUv.x;
        if (s > uProgress + 0.02) discard;

        // 丝带横向截面对称柔和光芯 + 双侧棱镜色散翼（还原 00:04 / 00:06 金白主光带边缘的青/紫粉光谱虹彩！）
        float distCenter = (vUv.y - 0.5) * 2.0; // -1 ~ 1
        float absD = abs(distCenter);
        float hotCore = exp(-absD * absD * 16.0);
        float softHalo = exp(-absD * absD * 3.8);

        // 生长前端的炽烈彗星浪峰
        float headFlare = exp(-pow((s - uProgress) * 18.0, 2.0)) * step(0.02, uProgress) * step(uProgress, 0.99);
        float bodyMask = smoothstep(uProgress + 0.015, uProgress - 0.06, s);

        // 持续向上奔涌的流光能量波纹
        float flowWave = 0.72 + 0.28 * sin(s * 26.0 - uTime * 4.2);
        float fineSilk = 0.84 + 0.16 * sin(vUv.y * 24.0 + s * 40.0 - uTime * 6.0);

        float resWave = exp(-pow((vWorldPos.y - uResonanceY) * 1.6, 2.0)) * uResonanceBoost;

        // 色彩合成：纯白炽热芯 -> 暖金光晕 -> 两侧一青一粉棱镜虹边
        vec3 prismEdge = distCenter < 0.0 ? uColPrismA : uColPrismB;
        vec3 col = mix(prismEdge, uColGlow, smoothstep(0.95, 0.32, absD));
        col = mix(col, uColCore, hotCore);
        col = mix(col, mix(uColGlow, uColCore, hotCore), 1.0 - uPrismAmount * (1.0 - hotCore));

        float intensity = (0.85 + headFlare * 1.4 + resWave * 1.1) * flowWave * fineSilk;
        float alpha = (softHalo * 0.42 + hotCore * 0.38 + headFlare * 0.45) * bodyMask * uOpacity;
        alpha *= smoothstep(0.0, 0.05, s) * (1.0 - smoothstep(0.94, 1.0, s) * 0.4);

        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col * intensity, clamp(alpha, 0.0, 1.0));
      }
    `,
  };

  function makeRibbonMaterial(opacity = 0.9, prism = 0.65) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uOpacity: { value: opacity },
        uPrismAmount: { value: prism },
        uResonanceY: { value: -10.0 },
        uResonanceBoost: { value: 0.0 },
        uColCore: { value: new THREE.Color(0xfffdf2) },
        uColGlow: { value: new THREE.Color(0xf59e0b) },
        uColPrismA: { value: new THREE.Color(0x38bdf8) },
        uColPrismB: { value: new THREE.Color(0xf472b6) },
      },
      vertexShader: ribbonShaderTemplate.vertexShader,
      fragmentShader: ribbonShaderTemplate.fragmentShader,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }

  // 主流金丝带（精致纤亮，在 00:04 / 00:06 斜切镜头并带棱镜虹光，00:10 呈现清晰流金螺旋）
  const mainRibbonGeo = buildRibbonMesh(0.45, 3.15, 0.145, 1.035);
  const mainRibbonMat = makeRibbonMaterial(0.72, 0.75);
  const mainRibbon = new THREE.Mesh(mainRibbonGeo, mainRibbonMat);

  // 伴生副流金细丝带
  const subRibbonGeo = buildRibbonMesh(0.45 + Math.PI, 3.15, 0.085, 1.025);
  const subRibbonMat = makeRibbonMaterial(0.46, 0.48);
  const subRibbon = new THREE.Mesh(subRibbonGeo, subRibbonMat);

  group.add(mainRibbon, subRibbon);

  // ===== 伴随光带螺旋飞升的 2,400 颗流金火花微粒 =====
  const sparkCount = Math.round(2400 * scale);
  const sparkMeta = new Float32Array(sparkCount * 4); // baseS, radialJitter, yJitter, speed
  const sparkSeed = new Float32Array(sparkCount * 3); // size, phase, strand
  const dummyPos = new Float32Array(sparkCount * 3);

  for (let i = 0; i < sparkCount; i++) {
    sparkMeta[i * 4] = rand();
    sparkMeta[i * 4 + 1] = (rand() - 0.5) * 0.28;
    sparkMeta[i * 4 + 2] = (rand() - 0.5) * 0.22;
    sparkMeta[i * 4 + 3] = 0.055 + rand() * 0.085;

    sparkSeed[i * 3] = 0.65 + Math.pow(rand(), 2.8) * 2.4;
    sparkSeed[i * 3 + 1] = rand() * Math.PI * 2;
    sparkSeed[i * 3 + 2] = i % 2 === 0 ? 0.0 : Math.PI;
  }

  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(dummyPos, 3));
  sparkGeo.setAttribute('aMeta', new THREE.BufferAttribute(sparkMeta, 4));
  sparkGeo.setAttribute('aSeed', new THREE.BufferAttribute(sparkSeed, 3));

  const sparkMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uColCore: { value: new THREE.Color(0xfffdf2) },
      uColGlow: { value: new THREE.Color(0xfbbf24) },
      uMap: { value: glowTex },
      uGlintMap: { value: glintTex },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      attribute vec3 aSeed;

      uniform float uTime;
      uniform float uProgress;
      uniform float uPixelRatio;
      uniform vec3 uColCore;
      uniform vec3 uColGlow;

      varying vec3 vColor;
      varying float vAlpha;
      varying float vBig;

      void main() {
        float s = fract(aMeta.x + uTime * aMeta.w);
        if (s > uProgress + 0.02 || uProgress < 0.02) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          vAlpha = 0.0;
          vBig = 0.0;
          return;
        }

        float y = mix(0.16, 6.72, s) + aMeta.z;
        float coneR = mix(3.72, 0.14, pow(s, 0.88)) * 1.04 + aMeta.y;
        float theta = 0.45 + aSeed.z + s * 6.2831853 * 3.15;

        vec3 pos = vec3(cos(theta) * coneR, y, sin(theta) * coneR);
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);

        float twinkle = 0.55 + 0.45 * sin(uTime * 4.5 + aSeed.y);
        float headBoost = exp(-pow((s - uProgress) * 14.0, 2.0));
        vColor = mix(uColGlow, uColCore, 0.35 + twinkle * 0.4 + headBoost * 0.45);
        vAlpha = twinkle * smoothstep(0.0, 0.06, s) * (1.0 - smoothstep(0.92, 1.0, s)) * 0.46;
        vBig = step(2.1, aSeed.x);

        float sz = aSeed.x * (0.8 + headBoost * 0.6) * uPixelRatio * (36.0 / max(-mvPosition.z, 1.0));
        gl_PointSize = clamp(sz, 1.0, 28.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform sampler2D uGlintMap;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vBig;

      void main() {
        if (vAlpha <= 0.005) discard;
        vec4 tex = vBig > 0.5 ? texture2D(uGlintMap, gl_PointCoord) : texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.015) discard;
        gl_FragColor = vec4(vColor * (0.9 + tex.r * 0.8), tex.a * vAlpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const ribbonSparks = new THREE.Points(sparkGeo, sparkMat);
  ribbonSparks.frustumCulled = false;
  group.add(ribbonSparks);

  function applyTheme(themeKey) {
    const th = THEMES[themeKey] || THEMES.opal;
    const cCore = new THREE.Color(th.ribbonCore);
    const cGlow = new THREE.Color(th.ribbonGlow);
    const cPA = new THREE.Color(th.ribbonPrismA);
    const cPB = new THREE.Color(th.ribbonPrismB);

    for (const mat of [mainRibbonMat, subRibbonMat]) {
      mat.uniforms.uColCore.value.copy(cCore);
      mat.uniforms.uColGlow.value.copy(cGlow);
      mat.uniforms.uColPrismA.value.copy(cPA);
      mat.uniforms.uColPrismB.value.copy(cPB);
    }
    sparkMat.uniforms.uColCore.value.copy(cCore);
    sparkMat.uniforms.uColGlow.value.copy(cGlow);
  }

  applyTheme(CONFIG.themeKey);

  function update(t, morph, resonance = { y: -10, boost: 0 }) {
    group.rotation.y = t * 0.14 * morph;

    // 光带进度随形态展开：在 00:04 (t=4s) 已攀升过半形成震撼斜切光刃，00:06.2 登顶引燃星云球！
    const autoProg = smoothstep(2.95, 5.25, t);
    const ribbonProg = CONFIG.fixedTime !== null ? Math.min(morph * 1.12, 1.0) : Math.min(morph * 1.15, Math.max(autoProg, morph));

    // 00:04~00:07 近景仰拍时增强棱镜虹彩，全景时回归纯净流金丝带（与原片 00:06 vs 00:10 完全一致！）
    const closeUpPrism = 1.0 - smoothstep(6.8, 9.2, t) * 0.52;

    for (const mat of [mainRibbonMat, subRibbonMat]) {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uProgress.value = clamp(ribbonProg, 0, 1);
      mat.uniforms.uResonanceY.value = resonance.y;
      mat.uniforms.uResonanceBoost.value = resonance.boost;
    }
    mainRibbonMat.uniforms.uPrismAmount.value = 0.76 * closeUpPrism;
    subRibbonMat.uniforms.uPrismAmount.value = 0.48 * closeUpPrism;

    sparkMat.uniforms.uTime.value = t;
    sparkMat.uniforms.uProgress.value = clamp(ribbonProg, 0, 1);
  }

  function onResize() {
    sparkMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio, 2);
  }

  return {
    group,
    update,
    applyTheme,
    onResize,
  };
}
