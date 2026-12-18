import * as THREE from 'three';
import { CONFIG, THEMES } from '../config.js';
import { clamp, createRNG, lerp, smoothstep } from '../timeline.js';

/**
 * 1:1 原片流光星河螺旋带（彻底去除僵硬细橙管，改用柔羽银金星尘流光带 + 00:04/00:06 棱镜斜掠耀斑浪！）
 * - 00:04 / 00:06 (step_51 / step_31): 前景中下树身斜掠过炽烈白金-青蓝-绯粉棱镜炫光波带
 * - 00:10 (step_47): 宽柔梦幻的银白流金星河丝带无缝融入羽状树冠，并伴随 6,500 颗璀璨流金星尘盘升至树顶天球
 */
export function createSpiralRibbons({ glowTex, glintTex }) {
  const group = new THREE.Group();
  const rand = createRNG(93091069);
  const scale = CONFIG.particleScale;

  function evalHelixPoint(s, phaseOffset = 0, turns = 2.85, radiusBias = 1.02) {
    const y = lerp(0.20, 6.70, s);
    const coneR = lerp(3.82, 0.14, Math.pow(s, 0.86)) * radiusBias;
    const ripple = 1.0 + 0.04 * Math.sin(s * Math.PI * 14.0);
    const r = coneR * ripple;
    const theta = phaseOffset + s * Math.PI * 2.0 * turns;
    return new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r);
  }

  function buildSoftRibbonMesh(phaseOffset, turns, baseHalfWidth, radiusBias) {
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
      const side = new THREE.Vector3()
        .crossVectors(tangent, radialOut)
        .normalize()
        .lerp(new THREE.Vector3(0, 1, 0), 0.35)
        .normalize();

      const w =
        baseHalfWidth *
        lerp(1.42, 0.38, Math.pow(s, 0.85)) *
        Math.sin(clamp(s * 12.0, 0, 1) * Math.PI * 0.5);

      positions.push(p.x - side.x * w, p.y - side.y * w, p.z - side.z * w);
      positions.push(p.x + side.x * w, p.y + side.y * w, p.z + side.z * w);
      uvs.push(s, 0, s, 1);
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

  const ribbonVertex = /* glsl */ `
    varying vec2 vUv;
    varying vec3 vWorldPos;
    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const ribbonFragment = /* glsl */ `
    uniform float uTime;
    uniform float uProgress;
    uniform float uOpacity;
    uniform float uPrismAmount;
    uniform float uFlareBoost;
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
      if (s > uProgress + 0.03) discard;

      float distCenter = (vUv.y - 0.5) * 2.0;
      float absD = abs(distCenter);
      // 极度柔羽的光雾丝带：中心炽白流金，向外如极光般自然消散，毫无塑料丝线边界！
      float hotCore = exp(-absD * absD * 14.0);
      float mistyHalo = exp(-absD * absD * 2.6);

      // 丝带内部微细光丝拉丝质感
      float silk = 0.72 + 0.28 * sin(vUv.y * 28.0 + s * 36.0 - uTime * 5.2);
      float flowWave = 0.68 + 0.32 * sin(s * 22.0 - uTime * 3.8);
      float bodyMask = smoothstep(uProgress + 0.025, uProgress - 0.07, s);
      float headFlare = exp(-pow((s - uProgress) * 14.0, 2.0)) * step(0.02, uProgress) * step(uProgress, 0.99);

      float resWave = exp(-pow((vWorldPos.y - uResonanceY) * 1.6, 2.0)) * uResonanceBoost;

      vec3 prismEdge = distCenter < 0.0 ? uColPrismA : uColPrismB;
      vec3 col = mix(uColGlow, prismEdge, smoothstep(0.25, 0.92, absD) * uPrismAmount);
      col = mix(col, uColCore, clamp(hotCore * 1.15 + uFlareBoost * 0.28, 0.0, 1.0));

      float alpha = (mistyHalo * 0.34 + hotCore * 0.44 + headFlare * 0.5) * silk * flowWave * bodyMask * uOpacity;
      alpha *= smoothstep(0.0, 0.06, s) * (1.0 - smoothstep(0.93, 1.0, s) * 0.35);

      if (alpha < 0.004) discard;
      gl_FragColor = vec4(col * (1.02 + uFlareBoost * 0.75 + headFlare * 1.4 + resWave * 1.1), clamp(alpha, 0.0, 1.0));
    }
  `;

  function makeMat(opacity, prism) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uOpacity: { value: opacity },
        uPrismAmount: { value: prism },
        uFlareBoost: { value: 0 },
        uResonanceY: { value: -10.0 },
        uResonanceBoost: { value: 0.0 },
        uColCore: { value: new THREE.Color(0xfffef7) },
        uColGlow: { value: new THREE.Color(0xfde68a) },
        uColPrismA: { value: new THREE.Color(0x38bdf8) },
        uColPrismB: { value: new THREE.Color(0xf472b6) },
      },
      vertexShader: ribbonVertex,
      fragmentShader: ribbonFragment,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }

  // 主银金星河柔雾光带（宽柔贴合树冠，还原 00:10 原片银白偏暖金的梦幻斜绕光带！）
  const mainRibbon = new THREE.Mesh(buildSoftRibbonMesh(0.35, 2.85, 0.26, 0.99), makeMat(0.66, 0.55));
  // 伴生副星河光带
  const subRibbon = new THREE.Mesh(buildSoftRibbonMesh(0.35 + Math.PI, 2.85, 0.17, 0.98), makeMat(0.42, 0.42));

  group.add(mainRibbon, subRibbon);

  // ===== 00:04 & 00:06 专属「斜掠前景炽烈棱镜光刃」（高宽羽化窗彻底消除任何矩形硬边！） =====
  const slashGeo = new THREE.PlaneGeometry(12.5, 4.4);
  const slashMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColCore: { value: new THREE.Color(0xffffff) },
      uColGold: { value: new THREE.Color(0xfef08a) },
      uColCyan: { value: new THREE.Color(0x38bdf8) },
      uColPink: { value: new THREE.Color(0xf472b6) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColCore;
      uniform vec3 uColGold;
      uniform vec3 uColCyan;
      uniform vec3 uColPink;
      varying vec2 vUv;

      void main() {
        if (uOpacity <= 0.004) discard;
        float x = (vUv.x - 0.5) * 2.0;
        float curveY = (vUv.y - 0.5) * 2.0 - sin(x * 1.35) * 0.08;
        float absY = abs(curveY);

        // 柔和边界衰减窗，确保抵达平面边缘前早已完全归零
        float yWin = pow(sin(clamp(vUv.y, 0.0, 1.0) * 3.14159), 2.4);
        float xWin = exp(-x * x * 2.4) * pow(sin(clamp(vUv.x, 0.0, 1.0) * 3.14159), 1.6);

        float core = exp(-absY * absY * 68.0);
        float goldWing = exp(-absY * absY * 18.0);
        float prismWing = exp(-absY * absY * 7.5);
        float burstNode = exp(-pow((x + 0.12) * 3.6, 2.0) - absY * absY * 18.0);

        vec3 prismCol = curveY > 0.0 ? uColCyan : uColPink;
        vec3 col = mix(prismCol, uColGold, clamp(goldWing * 1.4, 0.0, 1.0));
        col = mix(col, uColCore, clamp(core * 1.15 + burstNode * 0.85, 0.0, 1.0));

        float alpha = (prismWing * 0.24 + goldWing * 0.34 + core * 0.68 + burstNode * 0.45) * xWin * yWin * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col * 1.22, clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const diagonalSlash = new THREE.Mesh(slashGeo, slashMat);
  diagonalSlash.position.set(0.0, 2.55, 2.25);
  diagonalSlash.rotation.z = 0.24;
  diagonalSlash.rotation.y = -0.12;
  group.add(diagonalSlash);

  // ===== 6,400 颗沿银金星河光带飞升的璀璨星尘流 =====
  const sparkCount = Math.round(6400 * scale);
  const sparkMeta = new Float32Array(sparkCount * 4); // baseS, radialJitter, yJitter, speed
  const sparkSeed = new Float32Array(sparkCount * 3); // size, phase, strand
  const dummyPos = new Float32Array(sparkCount * 3);

  for (let i = 0; i < sparkCount; i++) {
    sparkMeta[i * 4] = rand();
    sparkMeta[i * 4 + 1] = (rand() + rand() - 1.0) * 0.32;
    sparkMeta[i * 4 + 2] = (rand() + rand() - 1.0) * 0.26;
    sparkMeta[i * 4 + 3] = 0.045 + rand() * 0.085;

    sparkSeed[i * 3] = 0.48 + Math.pow(rand(), 3.0) * 1.95;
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
      uColCore: { value: new THREE.Color(0xfffef7) },
      uColGlow: { value: new THREE.Color(0xfde047) },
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

        float y = mix(0.20, 6.70, s) + aMeta.z;
        float coneR = mix(3.82, 0.14, pow(s, 0.86)) * 0.99 + aMeta.y;
        float theta = 0.35 + aSeed.z + s * 6.2831853 * 2.85;

        vec3 pos = vec3(cos(theta) * coneR, y, sin(theta) * coneR);
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);

        float twinkle = 0.50 + 0.50 * sin(uTime * 4.2 + aSeed.y);
        float headBoost = exp(-pow((s - uProgress) * 14.0, 2.0));
        vColor = mix(uColGlow, uColCore, 0.55 + twinkle * 0.35 + headBoost * 0.45);
        vAlpha = twinkle * smoothstep(0.0, 0.06, s) * (1.0 - smoothstep(0.92, 1.0, s)) * 0.54;
        vBig = step(1.85, aSeed.x);

        float sz = aSeed.x * (0.85 + headBoost * 0.6) * uPixelRatio * (38.0 / max(-mvPosition.z, 1.0));
        gl_PointSize = clamp(sz, 1.0, 30.0);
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
        gl_FragColor = vec4(vColor * (0.9 + tex.r * 0.78), tex.a * vAlpha);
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

    for (const mat of [mainRibbon.material, subRibbon.material]) {
      mat.uniforms.uColCore.value.copy(cCore);
      mat.uniforms.uColGlow.value.copy(cGlow);
      mat.uniforms.uColPrismA.value.copy(cPA);
      mat.uniforms.uColPrismB.value.copy(cPB);
    }

    slashMat.uniforms.uColCore.value.set(0xffffff);
    slashMat.uniforms.uColGold.value.copy(cCore).lerp(cGlow, 0.35);
    slashMat.uniforms.uColCyan.value.copy(cPA);
    slashMat.uniforms.uColPink.value.copy(cPB);

    sparkMat.uniforms.uColCore.value.copy(cCore);
    sparkMat.uniforms.uColGlow.value.copy(cGlow);
  }

  applyTheme(CONFIG.themeKey);

  function update(t, morph, resonance = { y: -10, boost: 0 }) {
    group.rotation.y = t * 0.14 * morph;

    const autoProg = smoothstep(2.95, 5.45, t);
    const ribbonProg = clamp(Math.max(morph, autoProg * morph), 0, 1);

    // 00:04 ~ 00:06.6 近景仰拍时爆发斜切棱镜炫光，随后丝滑退隐融入 00:10 优雅全景流金带
    const slashWindow = smoothstep(3.4, 4.3, t) * (1.0 - smoothstep(6.2, 7.6, t));
    diagonalSlash.visible = slashWindow > 0.005 && morph > 0.4;
    if (diagonalSlash.visible) {
      slashMat.uniforms.uTime.value = t;
      slashMat.uniforms.uOpacity.value = slashWindow * 0.68;
      // 随镜头仰角微升，与 00:04/00:06 画面斜切位置精准呼应
      diagonalSlash.position.y = lerp(1.9, 3.1, smoothstep(3.8, 6.4, t));
      diagonalSlash.rotation.y = -group.rotation.y - 0.08; // 保持面向正面斜切镜头
    }

    for (const mat of [mainRibbon.material, subRibbon.material]) {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uProgress.value = ribbonProg;
      mat.uniforms.uFlareBoost.value = slashWindow * 0.7;
      mat.uniforms.uPrismAmount.value = lerp(0.28, 0.82, slashWindow);
      mat.uniforms.uResonanceY.value = resonance.y;
      mat.uniforms.uResonanceBoost.value = resonance.boost;
    }

    sparkMat.uniforms.uTime.value = t;
    sparkMat.uniforms.uProgress.value = ribbonProg;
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
