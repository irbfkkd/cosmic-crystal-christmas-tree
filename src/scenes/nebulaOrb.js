import * as THREE from 'three';
import { CONFIG, THEMES } from '../config.js';
import { clamp, createRNG, lerp, smoothstep } from '../timeline.js';

/**
 * 1:1 原片「珍珠星云水晶天球（Pearlescent Celestial Orb Topper）」
 * 彻底告别暗斑弹珠感，精准还原原片 00:10 (step_47) 与 00:11 树顶的梦幻清透质感：
 * - 上半球：清透发光的冰蓝-薰衣草-绯粉珍珠星云柔雾（背光通透感）
 * - 下半球（与树尖相接处）：炽烈纯金白星光核心自然衔接树顶
 * - 外球壳：晶莹剔透的冰钻玻璃高光与柔和白金亮边
 * - 四周：620 颗璀璨微星光环 + 柔和大气 360° 放射太阳神光
 */
export function createNebulaOrb({ glowTex, glintTex, sunburstTex, mistTex }) {
  const group = new THREE.Group();
  const ORB_Y = 7.06;
  group.position.set(0, ORB_Y, 0);

  const rand = createRNG(20261210);

  // ===== 1. 通透发光珍珠星云核 =====
  const innerGeo = new THREE.SphereGeometry(0.39, 48, 48);
  const innerMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uBoost: { value: 0 },
      uNebulaA: { value: new THREE.Color(0xfde68a) }, // 暖香槟金
      uNebulaB: { value: new THREE.Color(0xf5d0fe) }, // 珍珠星云淡紫粉
      uNebulaC: { value: new THREE.Color(0x93c5fd) }, // 清透冰川天蓝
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
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.02 + vec3(0.5, -0.4, 0.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        if (uOpacity <= 0.005) discard;

        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.2);

        // 柔和丝绸感内部星云流云（无深黑斑点，保持珍珠水晶球般通透明亮！）
        vec3 sp = vLocalPos * 2.1 - V * 0.3;
        float t = uTime * 0.35;
        float n1 = fbm(sp + vec3(t, -t * 0.4, 0.0));
        float n2 = fbm(sp * 1.6 + vec3(-t * 0.35, t * 0.6, n1 * 1.4));

        // 珍珠星云底色：清透冰蓝 -> 柔和薰衣草粉 -> 暖香槟星光
        vec3 upperMist = mix(uNebulaC * 0.72, uNebulaB * 0.95, smoothstep(0.25, 0.78, n2));
        upperMist = mix(upperMist, vec3(0.95, 0.97, 1.0), smoothstep(0.52, 0.88, n1) * 0.55);

        // 底部衔接树顶的炽烈金白恒星核（1:1 复刻原片 00:10 球体下缘耀眼金白光核！）
        float bottomGlow = smoothstep(0.32, -0.82, vLocalPos.y);
        vec3 col = mix(upperMist, mix(uNebulaA, vec3(1.0, 0.99, 0.96), 0.72), bottomGlow * 0.88);

        // 水晶球边缘清新钻白辉边
        col = mix(col, vec3(1.0, 0.98, 1.0), fresnel * 0.78 + uBoost * 0.35);

        gl_FragColor = vec4(col * (1.06 + bottomGlow * 0.42 + uBoost * 0.7), uOpacity * 0.94);
      }
    `,
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
  });
  const innerOrb = new THREE.Mesh(innerGeo, innerMat);
  innerOrb.renderOrder = 3;
  group.add(innerOrb);

  // ===== 2. 晶莹水晶玻璃高光外球壳 =====
  const shellGeo = new THREE.SphereGeometry(0.415, 48, 48);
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
        float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.8);

        vec3 L1 = normalize(vec3(-0.45, 0.78, 0.82));
        float spec1 = pow(max(dot(reflect(-L1, N), V), 0.0), 32.0);

        vec3 col = mix(uRimColor, uGoldColor, 0.35) * fresnel * 1.15 + vec3(1.0) * spec1 * 1.1;
        float alpha = clamp(fresnel * 0.68 + spec1 * 0.85, 0.0, 1.0) * uOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const crystalShell = new THREE.Mesh(shellGeo, shellMat);
  crystalShell.renderOrder = 4;
  group.add(crystalShell);

  // 树顶与天球底座交接处的炽白恒星耀点（还原 00:10 球体下端耀眼金白核心）
  const baseStarMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: new THREE.Color(0xfffbeb),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const baseStar = new THREE.Sprite(baseStarMat);
  baseStar.position.set(0, -0.26, 0.14);
  baseStar.renderOrder = 5;
  group.add(baseStar);

  // ===== 3. 环绕天球的 620 颗金白微星光冕环 =====
  const haloCount = 620;
  const haloPos = new Float32Array(haloCount * 3);
  const haloSeed = new Float32Array(haloCount * 3);
  for (let i = 0; i < haloCount; i++) {
    const a = (i / haloCount) * Math.PI * 2 + (rand() - 0.5) * 0.06;
    const r = 0.52 + Math.pow(rand(), 1.5) * 0.38;
    const y = (rand() - 0.5) * 0.16;
    haloPos[i * 3] = Math.cos(a) * r;
    haloPos[i * 3 + 1] = y;
    haloPos[i * 3 + 2] = Math.sin(a) * r;

    haloSeed[i * 3] = 0.48 + Math.pow(rand(), 2.4) * 1.45;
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
        gl_PointSize = clamp(aSeed.x * uPixelRatio * (36.0 / max(-mvPosition.z, 0.6)), 1.0, 26.0);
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
        gl_FragColor = vec4(col * 1.35, tex.a * vTwinkle * uOpacity);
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

  // ===== 4. 柔和大气 360° 放射太阳神光与暖金星冕（置于天球后方，绝不糊白球面） =====
  const raysMatA = new THREE.SpriteMaterial({
    map: sunburstTex,
    color: new THREE.Color(0xfffbeb),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sunburstA = new THREE.Sprite(raysMatA);
  sunburstA.renderOrder = 1;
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
  sunburstB.renderOrder = 1;
  group.add(sunburstB);

  const coronaMat = new THREE.SpriteMaterial({
    map: mistTex,
    color: new THREE.Color(0xfef08a),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coronaSprite = new THREE.Sprite(coronaMat);
  coronaSprite.renderOrder = 0;
  group.add(coronaSprite);

  function applyTheme(themeKey) {
    const th = THEMES[themeKey] || THEMES.opal;
    innerMat.uniforms.uNebulaA.value.set(th.glintA).lerp(new THREE.Color(0xffffff), 0.35);
    innerMat.uniforms.uNebulaB.value.set(th.nebulaB).lerp(new THREE.Color(0xffffff), 0.35);
    innerMat.uniforms.uNebulaC.value.set(th.nebulaC).lerp(new THREE.Color(0xffffff), 0.25);

    shellMat.uniforms.uRimColor.value.set(th.veilPrimary);
    shellMat.uniforms.uGoldColor.value.set(th.glintA);

    haloMat.uniforms.uColGold.value.set(th.glintA);
    raysMatA.color.set(th.coreHot);
    raysMatB.color.set(th.glintA).lerp(new THREE.Color(0xffffff), 0.35);
    coronaMat.color.set(th.coreGold);
  }

  applyTheme(CONFIG.themeKey);

  function update(t, morph, orbImpactBoost = 0) {
    // 00:04 仰拍冲顶时球体尚未全亮，00:05.6 起在树尖璀璨点亮（匹配原片 00:04 无球、00:06/00:10 闪耀星云球！）
    const timeGate = CONFIG.fixedTime !== null ? smoothstep(4.6, 6.2, CONFIG.fixedTime) : smoothstep(4.6, 6.2, t);
    const vis = smoothstep(0.55, 0.96, morph) * Math.max(timeGate, morph >= 0.99 && CONFIG.fixedTime === null && t > 6.5 ? 1.0 : 0.0);
    group.visible = vis > 0.005;
    if (!group.visible) return;

    group.position.y = lerp(2.0, ORB_Y, smoothstep(0.45, 1.0, morph));
    const scalePop = lerp(0.32, 1.0, vis) * (1.0 + orbImpactBoost * 0.2);
    innerOrb.scale.setScalar(scalePop);
    crystalShell.scale.setScalar(scalePop);
    haloRing.scale.setScalar(scalePop);

    innerMat.uniforms.uTime.value = t;
    innerMat.uniforms.uOpacity.value = vis;
    innerMat.uniforms.uBoost.value = orbImpactBoost;
    shellMat.uniforms.uOpacity.value = vis;

    baseStar.scale.setScalar(1.15 * scalePop * (1.0 + orbImpactBoost * 0.4));
    baseStarMat.opacity = clamp(vis * 0.88 + orbImpactBoost * 0.3, 0, 1);

    haloRing.rotation.y = t * 0.55;
    haloMat.uniforms.uTime.value = t;
    haloMat.uniforms.uOpacity.value = vis * 0.9;

    // 360° 柔和放射神光（在 00:08 ~ 00:12 全景时盛放！）
    const burstIntro = CONFIG.fixedTime !== null ? smoothstep(6.2, 8.8, CONFIG.fixedTime) * vis : smoothstep(6.2, 8.8, t) * vis;
    const breathe = 0.95 + 0.05 * Math.sin(t * 2.5);
    const rayScale = (4.6 + orbImpactBoost * 1.6) * breathe * vis;

    sunburstA.position.z = -0.15;
    sunburstA.scale.set(rayScale, rayScale, 1);
    raysMatA.rotation = t * 0.04;
    raysMatA.opacity = clamp(burstIntro * 0.92 + orbImpactBoost * 0.35, 0, 1);

    sunburstB.position.z = -0.18;
    sunburstB.scale.set(rayScale * 0.78, rayScale * 0.78, 1);
    raysMatB.rotation = -t * 0.06 + 0.38;
    raysMatB.opacity = clamp(burstIntro * 0.65 + orbImpactBoost * 0.3, 0, 1);

    const cScale = (2.75 + orbImpactBoost * 1.1) * breathe * vis;
    coronaSprite.position.z = -0.22;
    coronaSprite.scale.set(cScale, cScale, 1);
    coronaMat.opacity = clamp(vis * 0.45 + orbImpactBoost * 0.35, 0, 1);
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
