import * as THREE from 'three';
import { CONFIG, THEMES } from '../config.js';
import { clamp, createRNG, lerp, smoothstep } from '../timeline.js';

/**
 * 银河漩涡盘、星尘旋臂与常驻基座系统（彻底告别硬管线，全星尘流光化！）
 * 1:1 复刻原片：
 * - 00:00 (step_52): 水平星系地平线 + 炽热金白核 + 前景向镜头迎面拉丝冲刺的彩色宝石星海
 * - 00:01 (step_38): 斜倾 25° 的多环星尘旋臂 + 锋利斜贯赤道光刃（全由密集微星带与丝雾构成，无生硬粗管）
 * - 00:02 (step_33): 俯瞰清晰的双层同心发光环（内层薰衣草银白环 + 外层繁星璀璨暖金环）+ 纵向极轨星尘弧 + 中心锋利钻石冰晶尖塔
 * - 00:10 (step_47): 树底炽热暖金光池无缝铺展为 88% 屏宽的旋转银河彩钻星尘底座
 */
export function createGalaxyVortex({ glowTex, glintTex, beamTex, mistTex }) {
  const group = new THREE.Group();
  const rand = createRNG(77143132);
  const scale = CONFIG.particleScale;

  // ===== 1. 中心超新星光核 + 树底暖金星池 + 赤道宽银幕光刃 =====
  const coreSpriteMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: new THREE.Color(0xfffef5),
    transparent: true,
    opacity: 1.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreSprite = new THREE.Sprite(coreSpriteMat);
  coreSprite.position.set(0, 0.08, 0);
  group.add(coreSprite);

  const coreHaloMat = new THREE.SpriteMaterial({
    map: mistTex,
    color: new THREE.Color(0xfbbf24),
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreHalo = new THREE.Sprite(coreHaloMat);
  coreHalo.position.set(0, 0.06, 0);
  group.add(coreHalo);

  // 树底宽阔暖金星池平贴光晕（1:1 还原 00:10 step_47 树底中央如晨曦般发光的金色地面核心！）
  const basePoolGeo = new THREE.PlaneGeometry(11.5, 11.5);
  basePoolGeo.rotateX(-Math.PI / 2);
  const basePoolMat = new THREE.ShaderMaterial({
    uniforms: {
      uColorHot: { value: new THREE.Color(0xfffbeb) },
      uColorGold: { value: new THREE.Color(0xf59e0b) },
      uColorOuter: { value: new THREE.Color(0x6366f1) },
      uOpacity: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorHot;
      uniform vec3 uColorGold;
      uniform vec3 uColorOuter;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        if (uOpacity <= 0.002) discard;
        float r = length(vUv - 0.5) * 2.0;
        if (r >= 1.0) discard;
        float hot = exp(-r * r * 32.0);
        float gold = exp(-r * r * 7.5);
        float outer = pow(1.0 - r, 2.8) * 0.26;
        vec3 col = mix(uColorOuter, uColorGold, clamp(gold * 1.4, 0.0, 1.0));
        col = mix(col, uColorHot, hot);
        float alpha = (hot * 0.65 + gold * 0.34 + outer) * uOpacity;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const basePool = new THREE.Mesh(basePoolGeo, basePoolMat);
  basePool.position.y = 0.015;
  group.add(basePool);

  const beamMat = new THREE.SpriteMaterial({
    map: beamTex,
    color: new THREE.Color(0xfff8e6),
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const equatorialBeam = new THREE.Sprite(beamMat);
  equatorialBeam.position.set(0, 0.06, 0);
  group.add(equatorialBeam);

  // ===== 2. 00:02 穹顶双层同心发光星环 + 纵向极轨星尘弧（像素级柔和羽化，零硬边） =====
  const vortexRingsGroup = new THREE.Group();
  group.add(vortexRingsGroup);

  function createLuminousRing(radius, halfWidth, tiltX = 0, tiltZ = 0, sharpness = 13.0) {
    const geo = new THREE.RingGeometry(radius - halfWidth, radius + halfWidth, 180, 1);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uRadius: { value: radius },
        uHalfWidth: { value: halfWidth },
        uSharpness: { value: sharpness },
        uColorA: { value: new THREE.Color(0xede9fe) },
        uColorB: { value: new THREE.Color(0xfde047) },
        uOpacity: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uRadius;
        uniform float uHalfWidth;
        uniform float uSharpness;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        varying vec3 vPos;

        void main() {
          float r = length(vPos.xz);
          float d = abs(r - uRadius) / max(uHalfWidth, 0.001);
          if (d >= 1.0) discard;
          float core = exp(-d * d * uSharpness);
          float halo = pow(1.0 - d, 2.4) * 0.44;
          float angle = atan(vPos.z, vPos.x);
          float flow = 0.72 + 0.28 * sin(angle * 2.0 - uTime * 2.4);
          float shimmer = 0.85 + 0.15 * sin(angle * 22.0 + uTime * 4.5);
          vec3 col = mix(uColorA, uColorB, 0.5 + 0.5 * cos(angle - uTime * 1.1));
          vec3 hotCol = mix(col, vec3(1.0), core * 0.58);
          float alpha = (core + halo) * flow * shimmer * uOpacity;
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(hotCol * (0.95 + core * 0.85), clamp(alpha, 0.0, 1.0));
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = tiltX;
    mesh.rotation.z = tiltZ;
    return mesh;
  }

  // 内圈：清冷明亮的薰衣草银白锐环（r = 2.08）
  const innerVortexRing = createLuminousRing(2.08, 0.24, 0.015, -0.015, 16.0);
  // 外圈：璀璨暖金与紫金交织的星尘外环（r = 3.22）
  const outerVortexRing = createLuminousRing(3.22, 0.36, -0.015, 0.02, 11.0);
  // 外围极淡大银环（00:00 边缘与 00:01 斜倾时自然呈现深邃多层星盘边界）
  const rimOrbitRing = createLuminousRing(5.85, 0.38, 0.01, 0.01, 9.0);
  // 极轨纵向交叉细光弧（00:02 纵向切过漩涡中心的立体星轨）
  const polarOrbitRing = createLuminousRing(5.1, 0.14, 0.08, Math.PI * 0.47, 18.0);

  vortexRingsGroup.add(innerVortexRing, outerVortexRing, rimOrbitRing, polarOrbitRing);

  // ===== 3. 00:02 漩涡中心初生钻石冰晶尖塔（纯星光拉丝锥 + 中心钻石星芒） =====
  const spireSegU = 56;
  const spireSegV = 30;
  const spireGeo = new THREE.BufferGeometry();
  const spirePos = [];
  const spireUvs = [];
  const spireIdx = [];
  for (let iv = 0; iv <= spireSegV; iv++) {
    const v = iv / spireSegV; // 0 = 塔尖, 1 = 喇叭底缘
    const r = Math.pow(v, 2.55) * 0.56;
    const y = (1.0 - v) * 1.85;
    for (let iu = 0; iu <= spireSegU; iu++) {
      const u = iu / spireSegU;
      const a = u * Math.PI * 2;
      const pleat = 1.0 + 0.05 * Math.cos(a * 8.0);
      spirePos.push(Math.cos(a) * r * pleat, y, Math.sin(a) * r * pleat);
      spireUvs.push(u, v);
    }
  }
  for (let iv = 0; iv < spireSegV; iv++) {
    for (let iu = 0; iu < spireSegU; iu++) {
      const a = iv * (spireSegU + 1) + iu;
      const b = a + spireSegU + 1;
      spireIdx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  spireGeo.setIndex(spireIdx);
  spireGeo.setAttribute('position', new THREE.Float32BufferAttribute(spirePos, 3));
  spireGeo.setAttribute('uv', new THREE.Float32BufferAttribute(spireUvs, 2));
  spireGeo.computeVertexNormals();

  const spireMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColorCore: { value: new THREE.Color(0xffffff) },
      uColorRim: { value: new THREE.Color(0xc4b5fd) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColorCore;
      uniform vec3 uColorRim;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        float fresnel = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))), 1.5);
        float silk = 0.65 + 0.35 * sin(vUv.x * 96.0 + uTime * 3.5);
        float tipGlow = pow(1.0 - vUv.y, 1.5);
        float baseSoft = 1.0 - smoothstep(0.55, 1.0, vUv.y);
        vec3 col = mix(uColorRim, uColorCore, tipGlow * 0.8 + fresnel * 0.45);
        float alpha = (0.28 + fresnel * 0.55 + tipGlow * 0.78) * silk * baseSoft * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col * 1.45, clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const emergingSpire = new THREE.Mesh(spireGeo, spireMat);
  group.add(emergingSpire);

  const spireStarMat = new THREE.SpriteMaterial({
    map: glintTex,
    color: new THREE.Color(0xffffff),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const spireStar = new THREE.Sprite(spireStarMat);
  spireStar.position.set(0, 0.35, 0);
  group.add(spireStar);

  // ===== 4. 22,000 颗常驻银河星尘盘（00:02 双环聚拢 -> 00:10 丝滑铺展为无缝宽广星海星毯，稳锁 60fps！） =====
  const discCount = Math.round(22000 * scale);
  const discOrbit = new Float32Array(discCount * 4); // vortexRadius, baseAngle, yOffset, omega
  const discFloorR = new Float32Array(discCount); // 00:10 成树后铺展的无缝星毯半径（消除生硬残留圆圈！）
  const discMeta = new Float32Array(discCount * 3);
  const discColors = new Float32Array(discCount * 3);
  const dummyPos = new Float32Array(discCount * 3);

  for (let i = 0; i < discCount; i++) {
    const u = rand();
    let r;
    let angle;

    if (u < 0.14) {
      r = 2.08 + (rand() + rand() - 1.0) * 0.18;
      angle = rand() * Math.PI * 2;
    } else if (u < 0.36) {
      r = 3.22 + (rand() + rand() - 1.0) * 0.26;
      angle = rand() * Math.PI * 2;
    } else if (u < 0.72) {
      const arm = i % 4;
      const p = Math.pow(rand(), 1.12);
      r = 1.9 + p * 7.6;
      const spiralTheta = (arm / 4) * Math.PI * 2 + p * 4.4;
      const spread = (rand() + rand() + rand() - 1.5) * (0.14 + p * 0.28);
      angle = spiralTheta + spread;
    } else if (u < 0.80) {
      r = 0.15 + Math.pow(rand(), 1.4) * 1.85;
      angle = rand() * Math.PI * 2;
    } else {
      r = 2.4 + Math.pow(rand(), 1.15) * 7.4;
      angle = rand() * Math.PI * 2;
    }

    // 成树后：内密外广、完全均匀自然的银河彩钻星毯（从 0.2 连续铺展至 8.8，毫无生硬双圆圈痕迹！）
    discFloorR[i] = 0.18 + Math.pow(rand(), 0.92) * 8.6;

    const yOff = (rand() + rand() - 1.0) * (0.025 + r * 0.015);
    const omega = (0.48 / Math.pow(r + 0.55, 0.62)) * (0.85 + rand() * 0.3);

    discOrbit[i * 4] = r;
    discOrbit[i * 4 + 1] = angle;
    discOrbit[i * 4 + 2] = yOff;
    discOrbit[i * 4 + 3] = omega;

    discMeta[i * 3] = 0.44 + Math.pow(rand(), 3.2) * 2.15;
    discMeta[i * 3 + 1] = rand() * Math.PI * 2;
    discMeta[i * 3 + 2] = rand();

    dummyPos[i * 3] = Math.cos(angle) * r;
    dummyPos[i * 3 + 1] = yOff;
    dummyPos[i * 3 + 2] = Math.sin(angle) * r;
  }

  const discGeo = new THREE.BufferGeometry();
  discGeo.setAttribute('position', new THREE.BufferAttribute(dummyPos, 3));
  discGeo.setAttribute('aOrbit', new THREE.BufferAttribute(discOrbit, 4));
  discGeo.setAttribute('aFloorR', new THREE.BufferAttribute(discFloorR, 1));
  discGeo.setAttribute('aMeta', new THREE.BufferAttribute(discMeta, 3));
  discGeo.setAttribute('color', new THREE.BufferAttribute(discColors, 3));

  const discMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
      uMorph: { value: 0 },
      uEyeDim: { value: 0 },
      uShockRadius: { value: -5.0 },
      uShockStrength: { value: 0.0 },
      uShockColor: { value: new THREE.Color(0xfef08a) },
      uMap: { value: glowTex },
      uGlintMap: { value: glintTex },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aOrbit;
      attribute float aFloorR;
      attribute vec3 aMeta;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uMorph;
      uniform float uEyeDim;
      uniform float uShockRadius;
      uniform float uShockStrength;
      uniform vec3 uShockColor;

      varying vec3 vColor;
      varying float vAlpha;
      varying float vIsBig;

      void main() {
        // 00:02 为同心星环半径，00:10 丝滑铺展为无缝宽广星海星毯！
        float settledR = mix(aOrbit.x, aFloorR, smoothstep(0.15, 0.92, uMorph));
        float angle = aOrbit.y - uTime * aOrbit.w * mix(1.22, 0.56, uMorph);

        float eyeMask = mix(1.0, smoothstep(0.6, 1.88, aOrbit.x), uEyeDim);

        float shockDist = abs(settledR - uShockRadius);
        float shockWave = exp(-shockDist * shockDist * 2.2) * uShockStrength;

        vec3 pos = vec3(
          cos(angle) * settledR,
          aOrbit.z + shockWave * 0.24,
          sin(angle) * settledR
        );

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        float twinkle = 0.50 + 0.50 * sin(uTime * (2.0 + aMeta.z * 3.6) + aMeta.y);

        // 成树后中心星毯呈现温暖流金星辉，外围渐变为璀璨宝蓝、紫罗兰与粉钻星海
        vec3 baseTint = mix(color, vec3(1.0, 0.86, 0.45), uMorph * (1.0 - smoothstep(0.4, 3.2, settledR)) * 0.72);
        vColor = mix(baseTint, uShockColor * 1.45, shockWave * 0.85);
        float radialFade = 1.0 - smoothstep(5.8, 9.4, settledR) * 0.55;
        vAlpha = twinkle * radialFade * eyeMask * (mix(0.60, 0.82, uMorph) + shockWave * 0.48);
        vIsBig = step(1.55, aMeta.x);

        float pSize = aMeta.x * (1.0 + shockWave * 0.6) * uPixelRatio * (42.0 / max(-mvPosition.z, 1.0));
        gl_PointSize = clamp(pSize, 1.0, 34.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform sampler2D uGlintMap;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vIsBig;

      void main() {
        if (vAlpha < 0.006) discard;
        vec4 tex = vIsBig > 0.5 ? texture2D(uGlintMap, gl_PointCoord) : texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.012) discard;
        gl_FragColor = vec4(vColor * (0.85 + tex.r * 0.75), tex.a * vAlpha);
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const discPoints = new THREE.Points(discGeo, discMat);
  discPoints.frustumCulled = false;
  group.add(discPoints);

  // ===== 5. 00:00 前景彩色星海径向冲刺拉丝粒子（1:1 还原原片 step_52 前景蓝/金/粉/紫星点向镜头疾驰的动感！） =====
  const warpDiscCount = Math.round(1600 * scale);
  const quadGeo = new THREE.PlaneGeometry(1, 1);
  const wdInstGeo = new THREE.InstancedBufferGeometry();
  wdInstGeo.index = quadGeo.index;
  wdInstGeo.attributes.position = quadGeo.attributes.position;
  wdInstGeo.attributes.uv = quadGeo.attributes.uv;

  const wdOrbit = new Float32Array(warpDiscCount * 4);
  const wdColor = new Float32Array(warpDiscCount * 3);
  const wdMeta = new Float32Array(warpDiscCount * 3);

  for (let i = 0; i < warpDiscCount; i++) {
    const r = 1.6 + Math.pow(rand(), 0.9) * 7.8;
    const angle = rand() * Math.PI * 2;
    wdOrbit[i * 4] = r;
    wdOrbit[i * 4 + 1] = angle;
    wdOrbit[i * 4 + 2] = (rand() - 0.5) * 0.22;
    wdOrbit[i * 4 + 3] = 0.42 / Math.pow(r + 0.5, 0.6);

    wdMeta[i * 3] = 0.012 + Math.pow(rand(), 2.4) * 0.026;
    wdMeta[i * 3 + 1] = rand() * Math.PI * 2;
    wdMeta[i * 3 + 2] = rand();
  }

  wdInstGeo.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(wdOrbit, 4));
  wdInstGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(wdColor, 3));
  wdInstGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(wdMeta, 3));

  const wdMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWarpOpacity: { value: 1.0 },
      uAspect: { value: window.innerWidth / Math.max(window.innerHeight, 1) },
      uMap: { value: glowTex },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aOrbit;
      attribute vec3 aColor;
      attribute vec3 aMeta;

      uniform float uTime;
      uniform float uWarpOpacity;
      uniform float uAspect;

      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vUv = uv;
        vColor = aColor;
        if (uWarpOpacity <= 0.005) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          vAlpha = 0.0;
          return;
        }
        float a = aOrbit.y - uTime * aOrbit.w;
        vec3 wp = vec3(cos(a) * aOrbit.x, aOrbit.z, sin(a) * aOrbit.x);
        vec4 clipC = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
        if (clipC.w <= 0.15) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          vAlpha = 0.0;
          return;
        }
        vec2 ndc = clipC.xy / clipC.w;
        // 仅在水平面下方前景区域拉出向镜头飞驰的径向星轨（原片 00:00 独有透视冲刺感）
        vec2 radial = vec2(ndc.x * uAspect, ndc.y - 0.02);
        float dist = length(radial);
        vec2 dir = dist > 0.002 ? radial / dist : vec2(0.0, -1.0);
        vec2 perp = vec2(-dir.y, dir.x);

        float sz = aMeta.x / max(clipC.w * 0.22, 0.45);
        float len = sz * (2.6 + dist * 11.0);
        float wid = sz * 0.65;

        vec2 off = dir * (position.x * len) + perp * (position.y * wid);
        off.x /= uAspect;
        gl_Position = vec4(clipC.xy + off * clipC.w, clipC.z, clipC.w);
        vAlpha = uWarpOpacity * smoothstep(0.08, 0.45, dist) * 0.78;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.005) discard;
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.015) discard;
        gl_FragColor = vec4(vColor * 1.25, tex.a * vAlpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const warpDiscMesh = new THREE.Mesh(wdInstGeo, wdMat);
  warpDiscMesh.frustumCulled = false;
  group.add(warpDiscMesh);

  // ===== 6. 树底引力波同心扩散环（许愿撞击触发） =====
  const shockRingGeo = new THREE.PlaneGeometry(14, 14);
  shockRingGeo.rotateX(-Math.PI / 2);
  const shockRingMat = new THREE.ShaderMaterial({
    uniforms: {
      uRadius: { value: -5.0 },
      uStrength: { value: 0.0 },
      uColorA: { value: new THREE.Color(0xfef08a) },
      uColorB: { value: new THREE.Color(0x38bdf8) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uRadius;
      uniform float uStrength;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec3 vPos;

      void main() {
        if (uStrength <= 0.002) discard;
        float r = length(vPos.xz);
        float ring1 = exp(-pow((r - uRadius) * 4.2, 2.0));
        float ring2 = exp(-pow((r - max(uRadius - 0.95, 0.0)) * 5.5, 2.0)) * 0.65;
        float alpha = (ring1 + ring2) * uStrength * (1.0 - smoothstep(5.0, 6.8, r));
        if (alpha < 0.004) discard;
        vec3 col = mix(uColorB, uColorA, ring1 / max(ring1 + ring2, 0.001));
        gl_FragColor = vec4(col * 1.5, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shockRingMesh = new THREE.Mesh(shockRingGeo, shockRingMat);
  shockRingMesh.position.y = 0.025;
  group.add(shockRingMesh);

  // ===== 主题色彩应用 =====
  function applyTheme(themeKey) {
    const th = THEMES[themeKey] || THEMES.opal;
    const cHot = new THREE.Color(th.coreHot);
    const cGold = new THREE.Color(th.coreGold);
    const cInner = new THREE.Color(th.discInner);
    const cMid = new THREE.Color(th.discMid);
    const cOuter = new THREE.Color(th.discOuter);
    const cPink = new THREE.Color(th.glintB);
    const cCyan = new THREE.Color(th.glintC);
    const cLav = new THREE.Color(th.veilAccent);
    const cWhite = new THREE.Color(0xffffff);

    coreSpriteMat.color.copy(cHot);
    coreHaloMat.color.copy(cGold);
    beamMat.color.copy(cHot).lerp(cLav, 0.16);

    basePoolMat.uniforms.uColorHot.value.copy(cHot);
    basePoolMat.uniforms.uColorGold.value.copy(cInner);
    basePoolMat.uniforms.uColorOuter.value.copy(cOuter);

    innerVortexRing.material.uniforms.uColorA.value.copy(cWhite);
    innerVortexRing.material.uniforms.uColorB.value.copy(cLav);

    outerVortexRing.material.uniforms.uColorA.value.copy(cInner);
    outerVortexRing.material.uniforms.uColorB.value.copy(cGold);

    rimOrbitRing.material.uniforms.uColorA.value.copy(cCyan);
    rimOrbitRing.material.uniforms.uColorB.value.copy(cLav);

    polarOrbitRing.material.uniforms.uColorA.value.copy(cWhite);
    polarOrbitRing.material.uniforms.uColorB.value.copy(cLav);

    spireMat.uniforms.uColorCore.value.copy(cWhite);
    spireMat.uniforms.uColorRim.value.copy(cLav).lerp(cCyan, 0.3);

    discMat.uniforms.uShockColor.value.copy(cInner);
    shockRingMat.uniforms.uColorA.value.copy(cInner);
    shockRingMat.uniforms.uColorB.value.copy(cCyan);

    const colAttr = discGeo.getAttribute('color');
    for (let i = 0; i < discCount; i++) {
      const r = discOrbit[i * 4];
      const seed = discMeta[i * 3 + 2];
      let col;
      if (r < 1.6) {
        col = cWhite.clone().lerp(cInner, 0.58);
      } else if (Math.abs(r - 2.08) < 0.22) {
        col = cWhite.clone().lerp(cLav, 0.45);
      } else if (Math.abs(r - 3.22) < 0.30 && seed < 0.72) {
        col = cInner.clone().lerp(cGold, 0.45);
      } else if (seed < 0.34) {
        col = cMid.clone().lerp(cCyan, 0.42);
      } else if (seed < 0.62) {
        col = cOuter.clone().lerp(cLav, 0.52);
      } else if (seed < 0.82) {
        col = cInner;
      } else if (seed < 0.93) {
        col = cPink;
      } else {
        col = cWhite;
      }
      colAttr.setXYZ(i, col.r, col.g, col.b);
    }
    colAttr.needsUpdate = true;

    const wdColAttr = wdInstGeo.getAttribute('aColor');
    for (let i = 0; i < warpDiscCount; i++) {
      const s = wdMeta[i * 3 + 2];
      const col = s < 0.32 ? cCyan : s < 0.58 ? cMid : s < 0.78 ? cInner : s < 0.92 ? cPink : cWhite;
      wdColAttr.setXYZ(i, col.r, col.g, col.b);
    }
    wdColAttr.needsUpdate = true;
  }

  applyTheme(CONFIG.themeKey);

  function update(t, morph, cameraRoll = 0, shockState = { radius: -5, strength: 0 }) {
    const overheadWindow = smoothstep(1.5, 2.15, t) * (1.0 - smoothstep(2.75, 3.4, t));
    const overheadDip = 1.0 - overheadWindow * 0.86;
    const pulse = 0.93 + 0.07 * Math.sin(t * 4.2);

    // 1. 中心光核、树底暖金星池与赤道光刃
    const coreScale = lerp(1.9, 1.55, morph) * pulse * lerp(0.4, 1.0, overheadDip);
    coreSprite.scale.set(coreScale, coreScale, 1);
    coreSpriteMat.opacity = lerp(0.92, 0.58, morph) * overheadDip;

    const haloScale = lerp(4.8, 3.8, morph) * pulse * lerp(0.4, 1.0, overheadDip);
    coreHalo.scale.set(haloScale, haloScale * 0.46, 1);
    coreHaloMat.opacity = lerp(0.62, 0.42, morph) * overheadDip;

    basePoolMat.uniforms.uOpacity.value = morph * 0.58;

    // 00:00 水平耀斑 + 00:01 斜贯星河赤道光刃，00:02 俯瞰时隐藏以免切断漩涡之眼
    const beamVis = overheadDip * (1.0 - smoothstep(1.65, 2.25, t) * 0.95) * (1.0 - morph * 0.9);
    equatorialBeam.scale.set(lerp(18.0, 8.0, morph), lerp(0.98, 0.52, morph), 1);
    beamMat.rotation = -cameraRoll;
    beamMat.opacity = clamp(beamVis, 0.0, 0.9);

    // 2. 双层同心发光环 + 外缘微光环 + 纵向极轨弧
    const ringFade = 1.0 - smoothstep(0.28, 0.88, morph);
    vortexRingsGroup.visible = ringFade > 0.005;
    if (vortexRingsGroup.visible) {
      innerVortexRing.rotation.y = -t * 0.42;
      outerVortexRing.rotation.y = -t * 0.30;
      rimOrbitRing.rotation.y = -t * 0.18;

      innerVortexRing.material.uniforms.uTime.value = t;
      innerVortexRing.material.uniforms.uOpacity.value = ringFade * lerp(0.45, 0.96, smoothstep(0.5, 1.6, t));

      outerVortexRing.material.uniforms.uTime.value = t;
      outerVortexRing.material.uniforms.uOpacity.value = ringFade * lerp(0.4, 0.88, smoothstep(0.5, 1.6, t));

      rimOrbitRing.material.uniforms.uTime.value = t;
      rimOrbitRing.material.uniforms.uOpacity.value = ringFade * 0.42;

      const polarVis = smoothstep(1.35, 2.1, t) * ringFade;
      polarOrbitRing.material.uniforms.uTime.value = t;
      polarOrbitRing.material.uniforms.uOpacity.value = polarVis * 0.78;
    }

    // 3. 00:02 漩涡中心初生钻石冰晶尖塔
    const spireRise = smoothstep(1.35, 2.25, t);
    const spireVis = spireRise * (1.0 - smoothstep(0.15, 0.55, morph));
    emergingSpire.visible = spireVis > 0.005;
    spireStar.visible = spireVis > 0.005;
    if (emergingSpire.visible) {
      spireMat.uniforms.uTime.value = t;
      spireMat.uniforms.uOpacity.value = spireVis;
      const hScale = lerp(0.35, 1.15, spireRise);
      emergingSpire.scale.set(lerp(0.6, 1.08, spireRise), hScale, lerp(0.6, 1.08, spireRise));
      emergingSpire.rotation.y = t * 0.75;

      spireStar.scale.setScalar(1.35 * spireRise);
      spireStarMat.opacity = spireVis * 0.85;
    }

    // 4. 银河星尘盘与 00:00 前景冲刺拉丝星海
    discMat.uniforms.uTime.value = t;
    discMat.uniforms.uMorph.value = morph;
    discMat.uniforms.uEyeDim.value = overheadWindow * (1.0 - morph);
    discMat.uniforms.uShockRadius.value = shockState.radius;
    discMat.uniforms.uShockStrength.value = shockState.strength;

    wdMat.uniforms.uTime.value = t;
    wdMat.uniforms.uWarpOpacity.value = (1.0 - smoothstep(0.25, 1.15, t)) * (1.0 - morph);

    shockRingMat.uniforms.uRadius.value = shockState.radius;
    shockRingMat.uniforms.uStrength.value = shockState.strength;
  }

  function onResize(width, height) {
    discMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio, 1.5);
    wdMat.uniforms.uAspect.value = width / Math.max(height, 1);
  }

  return {
    group,
    update,
    applyTheme,
    onResize,
  };
}
