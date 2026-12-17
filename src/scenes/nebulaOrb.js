import * as THREE from 'three';
import { CONFIG, THEMES } from '../config.js';
import { clamp, createRNG, lerp, smoothstep } from '../timeline.js';

/**
 * 树顶星云水晶天球（Celestial Nebula Crystal Orb Topper）：
 * 1:1 复刻原片 00:06 / 00:10 / 00:11 树顶最具灵魂的标志性视觉元素（绝非普通平面五角星！）：
 * 1. 内部 3D FBM 动态翻涌星云球（暖桃金、星云绯粉、冰川蓝紫流云在透明球体内流转）
 * 2. 外层高折射钻石玻璃球壳（Fresnel 冰晶亮边 + 双高光镜面反射）
 * 3. 环绕天球旋转的微星土星光环（620 颗金色与钻白微星环绕球体）
 * 4. 360° 锋利太阳放射神光（Sunburst God-Rays）与日冕柔光晕
 */
export function createNebulaOrb({ glowTex, glintTex, sunburstTex }) {
  const group = new THREE.Group();
  const ORB_Y = 7.04;
  group.position.set(0, ORB_Y, 0);

  const rand = createRNG(20261210);

  // ===== 1. 内部体积感流云星云核（3D Simplex/FBM 风格程序化星云球 Shader） =====
  const innerGeo = new THREE.SphereGeometry(0.35, 48, 48);
  const innerMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uBoost: { value: 0 },
      uNebulaDeep: { value: new THREE.Color(0x1e1b4b) },
      uNebulaA: { value: new THREE.Color(0xfb923c) },
      uNebulaB: { value: new THREE.Color(0xec4899) },
      uNebulaC: { value: new THREE.Color(0x60a5fa) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vLocalPos = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uBoost;
      uniform vec3 uNebulaDeep;
      uniform vec3 uNebulaA;
      uniform vec3 uNebulaB;
      uniform vec3 uNebulaC;

      varying vec3 vLocalPos;
      varying vec3 vNormalW;
      varying vec3 vViewDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.05 + vec3(0.7, -0.5, 0.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        if (uOpacity <= 0.005) discard;

        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);

        // 视差深度采样，营造球体内部深邃旋转星云体积感
        vec3 sampleDir = vLocalPos * 2.4 - V * 0.45;
        float t = uTime * 0.42;
        vec3 q = vec3(
          fbm(sampleDir + vec3(t, -t * 0.6, 0.0)),
          fbm(sampleDir + vec3(-t * 0.5, t * 0.8, t * 0.4)),
          fbm(sampleDir + vec3(0.0, t * 0.4, -t * 0.7))
        );
        float cloud = fbm(sampleDir * 1.8 + q * 2.2);

        // 高对比度星云流云纹理：保留深邃幽蓝暗腔，凸显粉紫、暖金、冰蓝三色翻涌星云丝缕，绝不泛白成平面圆盘！
        vec3 col = mix(uNebulaDeep, uNebulaC, smoothstep(0.24, 0.56, cloud));
        col = mix(col, uNebulaB, smoothstep(0.46, 0.76, q.y));
        col = mix(col, uNebulaA, smoothstep(0.56, 0.88, q.x));
        float innerStar = pow(ndotv, 4.2) * smoothstep(0.45, 0.82, cloud);
        col += vec3(1.0, 0.96, 0.88) * (innerStar * 0.52 + uBoost * 0.45);

        float alpha = (0.88 + cloud * 0.12) * uOpacity;
        gl_FragColor = vec4(col * (0.92 + uBoost * 0.65), clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
  });
  const innerOrb = new THREE.Mesh(innerGeo, innerMat);
  group.add(innerOrb);

  // ===== 2. 外层冰晶折射玻璃球壳（清透水润水晶球面高光） =====
  const shellGeo = new THREE.SphereGeometry(0.375, 48, 48);
  const shellMat = new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 0 },
      uRimColor: { value: new THREE.Color(0xe0f2fe) },
      uGoldColor: { value: new THREE.Color(0xfef08a) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform vec3 uRimColor;
      uniform vec3 uGoldColor;
      varying vec3 vNormalW;
      varying vec3 vViewDir;

      void main() {
        if (uOpacity <= 0.005) discard;
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vViewDir);
        float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.4);

        // 左上与右下双镜面水晶球高光点
        vec3 L1 = normalize(vec3(-0.55, 0.72, 0.85));
        vec3 L2 = normalize(vec3(0.65, -0.45, 0.6));
        float spec1 = pow(max(dot(reflect(-L1, N), V), 0.0), 36.0);
        float spec2 = pow(max(dot(reflect(-L2, N), V), 0.0), 18.0) * 0.45;

        vec3 col = mix(uRimColor, uGoldColor, 0.35) * fresnel * 1.15 + vec3(1.0) * (spec1 * 1.25 + spec2 * 0.8);
        float alpha = clamp(fresnel * 0.72 + spec1 * 0.9 + spec2 * 0.4, 0.0, 1.0) * uOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const crystalShell = new THREE.Mesh(shellGeo, shellMat);
  group.add(crystalShell);

  // ===== 3. 环绕星云天球的微星光环（00:06 & 00:11 清晰可见的繁星光冕环） =====
  const haloCount = 560;
  const haloPos = new Float32Array(haloCount * 3);
  const haloSeed = new Float32Array(haloCount * 3);
  for (let i = 0; i < haloCount; i++) {
    const a = (i / haloCount) * Math.PI * 2 + (rand() - 0.5) * 0.05;
    const r = 0.48 + Math.pow(rand(), 1.6) * 0.34;
    const y = (rand() - 0.5) * 0.14;
    haloPos[i * 3] = Math.cos(a) * r;
    haloPos[i * 3 + 1] = y;
    haloPos[i * 3 + 2] = Math.sin(a) * r;

    haloSeed[i * 3] = 0.55 + Math.pow(rand(), 2.4) * 1.6;
    haloSeed[i * 3 + 1] = rand() * Math.PI * 2;
    haloSeed[i * 3 + 2] = rand();
  }
  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPos, 3));
  haloGeo.setAttribute('aSeed', new THREE.BufferAttribute(haloSeed, 3));

  const haloMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uColGold: { value: new THREE.Color(0xfef08a) },
      uColWhite: { value: new THREE.Color(0xffffff) },
      uMap: { value: glintTex },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vTwinkle;
      varying float vRole;

      void main() {
        vRole = aSeed.z;
        vTwinkle = 0.45 + 0.55 * sin(uTime * (3.0 + aSeed.z * 3.5) + aSeed.y);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSeed.x * uPixelRatio * (38.0 / max(-mvPosition.z, 0.6)), 1.0, 28.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      uniform vec3 uColGold;
      uniform vec3 uColWhite;
      varying float vTwinkle;
      varying float vRole;

      void main() {
        if (uOpacity <= 0.005) discard;
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.015) discard;
        vec3 col = mix(uColGold, uColWhite, step(0.55, vRole));
        gl_FragColor = vec4(col * 1.4, tex.a * vTwinkle * uOpacity);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const haloRing = new THREE.Points(haloGeo, haloMat);
  haloRing.rotation.x = 0.28;
  haloRing.rotation.z = -0.18;
  group.add(haloRing);

  // ===== 4. 360° 锋利太阳放射神光（1:1 复刻原片 00:10 树顶天球四周放射状细长神光！） =====
  const raysMatA = new THREE.SpriteMaterial({
    map: sunburstTex,
    color: new THREE.Color(0xfffbeb),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sunburstA = new THREE.Sprite(raysMatA);
  group.add(sunburstA);

  const raysMatB = new THREE.SpriteMaterial({
    map: sunburstTex,
    color: new THREE.Color(0xfde68a),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sunburstB = new THREE.Sprite(raysMatB);
  group.add(sunburstB);

  const coronaMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: new THREE.Color(0xfef08a),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coronaSprite = new THREE.Sprite(coronaMat);
  group.add(coronaSprite);

  function applyTheme(themeKey) {
    const th = THEMES[themeKey] || THEMES.opal;
    innerMat.uniforms.uNebulaDeep.value.set(th.nebulaDeep || '#1e1b4b');
    innerMat.uniforms.uNebulaA.value.set(th.nebulaA);
    innerMat.uniforms.uNebulaB.value.set(th.nebulaB);
    innerMat.uniforms.uNebulaC.value.set(th.nebulaC);

    shellMat.uniforms.uRimColor.value.set(th.veilPrimary);
    shellMat.uniforms.uGoldColor.value.set(th.glintA);

    haloMat.uniforms.uColGold.value.set(th.glintA);
    raysMatA.color.set(th.coreHot);
    raysMatB.color.set(th.glintA);
    coronaMat.color.set(th.coreGold);
  }

  applyTheme(CONFIG.themeKey);

  function update(t, morph, orbImpactBoost = 0) {
    // 随树成型在树顶凝聚苏醒（morph > 0.65 后完全点亮）
    const vis = smoothstep(0.52, 0.96, morph);
    group.visible = vis > 0.005;
    if (!group.visible) return;

    // 随形态进度从星盘升至树尖
    group.position.y = lerp(0.8, ORB_Y, smoothstep(0.35, 1.0, morph));
    const scalePop = lerp(0.25, 1.0, vis) * (1.0 + orbImpactBoost * 0.22);
    innerOrb.scale.setScalar(scalePop);
    crystalShell.scale.setScalar(scalePop);
    haloRing.scale.setScalar(scalePop);

    innerMat.uniforms.uTime.value = t;
    innerMat.uniforms.uOpacity.value = vis;
    innerMat.uniforms.uBoost.value = orbImpactBoost;

    shellMat.uniforms.uOpacity.value = vis;

    haloRing.rotation.y = t * 0.55;
    haloMat.uniforms.uTime.value = t;
    haloMat.uniforms.uOpacity.value = vis * 0.92;

    // 00:08.5 ~ 00:12 全景与推近镜头时从水晶球四周放射 360° 纤细太阳神光，不遮蔽球心星云！
    const burstIntro = CONFIG.fixedTime !== null ? smoothstep(5.5, 8.2, CONFIG.fixedTime) * vis : smoothstep(5.5, 8.2, t) * vis;
    const breathe = 0.94 + 0.06 * Math.sin(t * 2.8);
    const rayScale = (3.4 + orbImpactBoost * 1.45) * breathe * vis;

    sunburstA.position.z = -0.05;
    sunburstA.scale.set(rayScale, rayScale, 1);
    raysMatA.rotation = t * 0.06;
    raysMatA.opacity = clamp(burstIntro * 0.76 + orbImpactBoost * 0.38, 0, 1);

    sunburstB.position.z = -0.06;
    sunburstB.scale.set(rayScale * 0.8, rayScale * 0.8, 1);
    raysMatB.rotation = -t * 0.09 + 0.42;
    raysMatB.opacity = clamp(burstIntro * 0.48 + orbImpactBoost * 0.32, 0, 1);

    const cScale = (1.65 + orbImpactBoost * 0.9) * breathe * vis;
    coronaSprite.position.z = -0.12;
    coronaSprite.scale.set(cScale, cScale, 1);
    coronaMat.opacity = clamp(vis * 0.28 + orbImpactBoost * 0.35, 0, 1);
  }

  function onResize() {
    haloMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio, 2);
  }

  return {
    group,
    orbPosition: new THREE.Vector3(0, ORB_Y, 0),
    update,
    applyTheme,
    onResize,
  };
}
