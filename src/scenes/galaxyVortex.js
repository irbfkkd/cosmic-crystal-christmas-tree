import * as THREE from 'three';
import { CONFIG, THEMES } from '../config.js';
import { clamp, createRNG, lerp, smoothstep } from '../timeline.js';

/**
 * 银河漩涡盘与基座系统（1:1 复刻 00:00 ~ 00:04 & 00:10 底部银河星盘）：
 * 1. 超新星耀斑中心核 + 赤道变形宽银幕光刃（00:00 水平耀斑、00:01 斜向切光）
 * 2. 00:02 穹顶双层同心光环（内层薰衣草银白锐环 + 外层璀璨金星环）+ 垂直极轨交叉环 + 对数旋臂光丝
 * 3. 00:02 ~ 00:04 从星漩中心觉醒拔起的钻石冰晶初生尖塔
 * 4. 22,000 颗常驻底部旋转银河星尘盘（无木质树干，神树直接矗立在绚烂旋转星系盘之上，支持许愿引力波扩散）
 */
export function createGalaxyVortex({ glowTex, glintTex, beamTex }) {
  const group = new THREE.Group();
  const rand = createRNG(77143132);
  const scale = CONFIG.particleScale;

  // ===== 1. 超新星中心光核与赤道光刃 =====
  const coreSpriteMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: new THREE.Color(0xfffef5),
    transparent: true,
    opacity: 1.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreSprite = new THREE.Sprite(coreSpriteMat);
  coreSprite.position.set(0, 0.06, 0);
  group.add(coreSprite);

  const coreHaloMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: new THREE.Color(0xfbbf24),
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreHalo = new THREE.Sprite(coreHaloMat);
  coreHalo.position.set(0, 0.05, 0);
  group.add(coreHalo);

  // 赤道宽银幕光刃（使用始终面向相机但锁定在星盘水平轴上的发光条，00:00 水平贯穿，00:01 随镜头倾斜成对角光刃）
  const beamMat = new THREE.SpriteMaterial({
    map: beamTex,
    color: new THREE.Color(0xfff7dc),
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const equatorialBeam = new THREE.Sprite(beamMat);
  equatorialBeam.position.set(0, 0.04, 0);
  group.add(equatorialBeam);

  // ===== 2. 穹顶嵌套同心漩涡环 + 极轨交叉光弧（1:1 复刻 00:02 step_33 画面） =====
  const vortexRingsGroup = new THREE.Group();
  group.add(vortexRingsGroup);

  function createLuminousRing(radius, tubeWidth, tiltX = 0, tiltZ = 0) {
    const geo = new THREE.RingGeometry(radius - tubeWidth, radius + tubeWidth, 160, 1);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uRadius: { value: radius },
        uHalfWidth: { value: tubeWidth },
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
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        varying vec3 vPos;

        void main() {
          float r = length(vPos.xz);
          float d = abs(r - uRadius) / max(uHalfWidth, 0.001);
          if (d >= 1.0) discard;
          // 像素级高斯光环截面：核心锐利明亮，内外边缘柔滑羽化
          float core = exp(-d * d * 11.5);
          float halo = pow(1.0 - d, 2.2) * 0.48;
          float angle = atan(vPos.z, vPos.x);
          float flow = 0.72 + 0.28 * sin(angle * 2.0 - uTime * 2.6);
          float fine = 0.86 + 0.14 * sin(angle * 16.0 + uTime * 4.8);
          vec3 col = mix(uColorA, uColorB, 0.5 + 0.5 * cos(angle - uTime * 1.1));
          vec3 hotCol = mix(col, vec3(1.0), core * 0.55);
          float alpha = (core + halo) * flow * fine * uOpacity;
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

  // 内圈：清冷明亮的薰衣草冰白同心环（r = 2.05，1:1 复刻原片 00:02 标志性双环内圈）
  const innerVortexRing = createLuminousRing(2.05, 0.22, 0.02, -0.02);
  // 外圈：璀璨暖金同心星环（r = 3.18）
  const outerVortexRing = createLuminousRing(3.18, 0.32, -0.015, 0.025);
  // 极轨纵向交叉细光弧（00:02 纵向从上至下切过漩涡中心的立体轨道线）
  const polarOrbitRing = createLuminousRing(4.95, 0.14, 0.08, Math.PI * 0.47);

  vortexRingsGroup.add(innerVortexRing, outerVortexRing, polarOrbitRing);

  // 4 条对数螺旋旋臂丝带（00:01 与 00:02 外围挥洒的星系旋臂流光）
  const spiralArms = [];
  for (let arm = 0; arm < 4; arm++) {
    const pts = [];
    const baseAngle = (arm / 4) * Math.PI * 2;
    const segs = 72;
    for (let j = 0; j <= segs; j++) {
      const p = j / segs;
      const r = 1.45 + Math.pow(p, 1.35) * 6.8;
      const theta = baseAngle + p * 3.85;
      pts.push(new THREE.Vector3(Math.cos(theta) * r, (Math.sin(p * 6.0 + arm) * 0.06) * (1 - p), Math.sin(theta) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 96, 0.032, 6, false);
    const tubeMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0xc4b5fd) },
        uOpacity: { value: 0.65 },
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
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          // vUv.x 沿旋臂从内向外渐隐，截面柔和发光
          // 丝滑柔和星云旋臂流光（无颗粒锯齿感）
          float along = sin(vUv.x * 3.14159) * (1.0 - vUv.x * 0.52);
          float pulse = 0.68 + 0.32 * sin(vUv.x * 16.0 - uTime * 3.2);
          float radialSoft = pow(sin(vUv.y * 3.14159), 1.6);
          float alpha = along * pulse * radialSoft * uOpacity;
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(uColor * 1.35, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const armMesh = new THREE.Mesh(tubeGeo, tubeMat);
    vortexRingsGroup.add(armMesh);
    spiralArms.push(armMesh);
  }

  // ===== 3. 00:02 漩涡中心初醒的水晶尖塔芽（Emerging Crystal Spire） =====
  const spireSegU = 48;
  const spireSegV = 28;
  const spireGeo = new THREE.BufferGeometry();
  const spirePos = [];
  const spireUvs = [];
  const spireIdx = [];
  for (let iv = 0; iv <= spireSegV; iv++) {
    const v = iv / spireSegV; // 0 = 塔尖, 1 = 喇叭裙底
    // 窄长锐利的凹面双曲冰晶尖塔，与 00:02 漩涡中心拔起的钻石银白尖塔一致
    const r = Math.pow(v, 2.6) * 0.44;
    const y = (1.0 - v) * 1.75;
    for (let iu = 0; iu <= spireSegU; iu++) {
      const u = iu / spireSegU;
      const a = u * Math.PI * 2;
      const pleat = 1.0 + 0.07 * Math.cos(a * 8.0);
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
        float fresnel = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))), 1.7);
        float silk = 0.72 + 0.28 * sin(vUv.x * 88.0 + uTime * 4.0);
        float tipGlow = pow(1.0 - vUv.y, 1.8);
        float hemFade = sin(vUv.y * 3.14159);
        vec3 col = mix(uColorRim, uColorCore, tipGlow * 0.75 + fresnel * 0.5);
        float alpha = (0.18 + fresnel * 0.55 + tipGlow * 0.75) * silk * (0.15 + hemFade * 0.5) * (1.0 - smoothstep(0.6, 1.0, vUv.y)) * uOpacity;
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col * 1.55, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const emergingSpire = new THREE.Mesh(spireGeo, spireMat);
  group.add(emergingSpire);

  // ===== 4. 常驻底部旋转银河星尘基座盘（22,000 颗彩色宝石星尘 + 00:00 前景曲速径向星流 + 许愿引力波环） =====
  const discCount = Math.round(21000 * scale);
  const discOrbit = new Float32Array(discCount * 4); // radius, baseAngle, yOffset, speed
  const discMeta = new Float32Array(discCount * 3); // size, twinklePhase, colorSeed
  const discColors = new Float32Array(discCount * 3);
  const dummyPos = new Float32Array(discCount * 3);

  for (let i = 0; i < discCount; i++) {
    // 复刻 00:02 漩涡之眼：内环 r < 2.0 留出深邃暗空衬托中心水晶尖塔，粒子高度聚拢于双环与对数旋臂！
    const u = rand();
    let r;
    if (u < 0.08) {
      // 少量中心金色微星
      r = 0.25 + Math.pow(rand(), 1.6) * 1.5;
    } else if (u < 0.46) {
      // 紧密聚拢于 r=2.15 内环与 r=3.25 金色外环（形成 00:02 清晰分明的双层璀璨星环！）
      const targetR = rand() < 0.42 ? 2.15 : 3.25;
      r = targetR + (rand() + rand() - 1.0) * 0.28;
    } else {
      // 广袤银河外盘（r = 2.2 ~ 9.4）
      r = 2.2 + Math.pow(rand(), 1.25) * 7.2;
    }

    const armIndex = i % 4;
    const spiralAngle = (armIndex / 4) * Math.PI * 2 + r * 0.62;
    const scatter = (rand() + rand() - 1.0) * (0.26 + r * 0.09);
    const angle = rand() < 0.78 ? spiralAngle + scatter : rand() * Math.PI * 2;

    const yOff = (rand() + rand() - 1.0) * (0.028 + r * 0.014);
    const omega = (0.52 / Math.pow(r + 0.55, 0.65)) * (0.85 + rand() * 0.3);

    discOrbit[i * 4] = r;
    discOrbit[i * 4 + 1] = angle;
    discOrbit[i * 4 + 2] = yOff;
    discOrbit[i * 4 + 3] = omega;

    discMeta[i * 3] = 0.36 + Math.pow(rand(), 3.6) * 1.75;
    discMeta[i * 3 + 1] = rand() * Math.PI * 2;
    discMeta[i * 3 + 2] = rand();

    dummyPos[i * 3] = Math.cos(angle) * r;
    dummyPos[i * 3 + 1] = yOff;
    dummyPos[i * 3 + 2] = Math.sin(angle) * r;
  }

  const discGeo = new THREE.BufferGeometry();
  discGeo.setAttribute('position', new THREE.BufferAttribute(dummyPos, 3));
  discGeo.setAttribute('aOrbit', new THREE.BufferAttribute(discOrbit, 4));
  discGeo.setAttribute('aMeta', new THREE.BufferAttribute(discMeta, 3));
  discGeo.setAttribute('color', new THREE.BufferAttribute(discColors, 3));

  const discMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uMorph: { value: 0 },
      uShockRadius: { value: -5.0 },
      uShockStrength: { value: 0.0 },
      uShockColor: { value: new THREE.Color(0xfef08a) },
      uMap: { value: glowTex },
      uGlintMap: { value: glintTex },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aOrbit;
      attribute vec3 aMeta;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uMorph;
      uniform float uShockRadius;
      uniform float uShockStrength;
      uniform vec3 uShockColor;

      varying vec3 vColor;
      varying float vAlpha;
      varying float vIsBig;

      void main() {
        float r = aOrbit.x;
        // 圣诞树成型后，树底银河星盘外缘略微收拢定型为 85% 屏宽的精致华丽底座
        float settledR = mix(r, r * 0.78, uMorph * smoothstep(3.5, 9.5, r));
        float angle = aOrbit.y - uTime * aOrbit.w * mix(1.25, 0.58, uMorph);

        // 许愿引力波涟漪起伏
        float shockDist = abs(settledR - uShockRadius);
        float shockWave = exp(-shockDist * shockDist * 2.2) * uShockStrength;

        vec3 pos = vec3(
          cos(angle) * settledR,
          aOrbit.z + shockWave * 0.22,
          sin(angle) * settledR
        );

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        float twinkle = 0.58 + 0.42 * sin(uTime * (1.8 + aMeta.z * 3.2) + aMeta.y);

        vColor = mix(color, uShockColor * 1.35, shockWave * 0.85);
        float radialFade = 1.0 - smoothstep(6.2, 9.5, settledR) * 0.65;
        vAlpha = twinkle * radialFade * (mix(0.46, 0.62, uMorph) + shockWave * 0.45);
        vIsBig = step(1.45, aMeta.x);

        float pSize = aMeta.x * (1.0 + shockWave * 0.55) * uPixelRatio * (38.0 / max(-mvPosition.z, 1.1));
        gl_PointSize = clamp(pSize, 1.0, 32.0);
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
        vec4 tex = vIsBig > 0.5 ? texture2D(uGlintMap, gl_PointCoord) : texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.015) discard;
        gl_FragColor = vec4(vColor * (0.85 + tex.r * 0.8), tex.a * vAlpha);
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

  // ===== 5. 树底引力波同心扩散环（许愿撞击时激起双层时空涟漪） =====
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
        gl_FragColor = vec4(col * 1.6, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shockRingMesh = new THREE.Mesh(shockRingGeo, shockRingMat);
  shockRingMesh.position.y = 0.02;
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
    beamMat.color.copy(cHot).lerp(cLav, 0.22);

    innerVortexRing.material.uniforms.uColorA.value.copy(cWhite);
    innerVortexRing.material.uniforms.uColorB.value.copy(cLav);

    outerVortexRing.material.uniforms.uColorA.value.copy(cInner);
    outerVortexRing.material.uniforms.uColorB.value.copy(cGold);

    polarOrbitRing.material.uniforms.uColorA.value.copy(cLav);
    polarOrbitRing.material.uniforms.uColorB.value.copy(cCyan);

    for (let i = 0; i < spiralArms.length; i++) {
      spiralArms[i].material.uniforms.uColor.value
        .copy(i % 2 === 0 ? cLav : cCyan)
        .lerp(cWhite, 0.35);
    }

    spireMat.uniforms.uColorCore.value.copy(cWhite);
    spireMat.uniforms.uColorRim.value.copy(cLav).lerp(cCyan, 0.35);

    discMat.uniforms.uShockColor.value.copy(cInner);
    shockRingMat.uniforms.uColorA.value.copy(cInner);
    shockRingMat.uniforms.uColorB.value.copy(cCyan);

    const colAttr = discGeo.getAttribute('color');
    for (let i = 0; i < discCount; i++) {
      const r = discOrbit[i * 4];
      const seed = discMeta[i * 3 + 2];
      let col;
      if (r < 1.35) {
        col = cWhite.clone().lerp(cInner, 0.55);
      } else if (Math.abs(r - 3.12) < 0.42 && seed < 0.65) {
        col = cInner.clone().lerp(cGold, 0.5);
      } else if (seed < 0.34) {
        col = cMid.clone().lerp(cCyan, 0.4);
      } else if (seed < 0.62) {
        col = cOuter.clone().lerp(cLav, 0.5);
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
  }

  applyTheme(CONFIG.themeKey);

  function update(t, morph, cameraRoll = 0, shockState = { radius: -5, strength: 0 }) {
    // 00:02 穹顶俯瞰阶段大幅收敛中心眩光，让漩涡之眼深邃纯净、中心钻石冰晶尖塔锋芒毕露！
    const overheadDip = 1.0 - smoothstep(1.5, 2.15, t) * (1.0 - smoothstep(2.75, 3.4, t)) * 0.82;
    const pulse = 0.92 + 0.08 * Math.sin(t * 4.2);

    const coreScale = lerp(1.75, 1.35, morph) * pulse * lerp(0.45, 1.0, overheadDip);
    coreSprite.scale.set(coreScale, coreScale, 1);
    coreSpriteMat.opacity = lerp(0.88, 0.42, morph) * overheadDip;

    const haloScale = lerp(4.2, 3.2, morph) * pulse * lerp(0.45, 1.0, overheadDip);
    coreHalo.scale.set(haloScale, haloScale * 0.48, 1);
    coreHaloMat.opacity = lerp(0.56, 0.30, morph) * overheadDip;

    // 赤道光刃：00:00 水平纤细耀斑，00:01 斜贯星河，00:02 穹顶俯瞰时隐去以免横切漩涡之眼
    const beamVis = overheadDip * (1.0 - smoothstep(1.65, 2.25, t) * 0.92) * (1.0 - morph * 0.88);
    equatorialBeam.scale.set(lerp(16.5, 8.0, morph), lerp(0.95, 0.55, morph), 1);
    beamMat.rotation = -cameraRoll;
    beamMat.opacity = clamp(beamVis, 0.0, 0.86);

    // 2. 穹顶漩涡双环与对数旋臂
    const ringFade = (1.0 - smoothstep(0.3, 0.92, morph)) * lerp(0.4, 1.0, smoothstep(0.6, 1.5, t));
    vortexRingsGroup.visible = ringFade > 0.005;
    if (vortexRingsGroup.visible) {
      innerVortexRing.rotation.y = -t * 0.42;
      outerVortexRing.rotation.y = -t * 0.32;
      innerVortexRing.material.uniforms.uTime.value = t;
      innerVortexRing.material.uniforms.uOpacity.value = ringFade * 0.95;

      outerVortexRing.material.uniforms.uTime.value = t;
      outerVortexRing.material.uniforms.uOpacity.value = ringFade * 0.88;

      const polarVis = smoothstep(1.3, 2.1, t) * ringFade;
      polarOrbitRing.material.uniforms.uTime.value = t;
      polarOrbitRing.material.uniforms.uOpacity.value = polarVis * 0.78;

      for (const arm of spiralArms) {
        arm.rotation.y = -t * 0.36;
        arm.material.uniforms.uTime.value = t;
        arm.material.uniforms.uOpacity.value = ringFade * 0.3 * smoothstep(0.85, 1.5, t);
      }
    }

    // 3. 00:02 漩涡中心初生钻石水晶尖塔（1.4s 萌发，2.35s 清晰锐利闪耀，随后无缝扩展为七重神树）
    const spireRise = smoothstep(1.35, 2.25, t);
    const spireVis = spireRise * (1.0 - smoothstep(0.15, 0.55, morph));
    emergingSpire.visible = spireVis > 0.005;
    if (emergingSpire.visible) {
      spireMat.uniforms.uTime.value = t;
      spireMat.uniforms.uOpacity.value = spireVis;
      const hScale = lerp(0.35, 1.18, spireRise);
      emergingSpire.scale.set(lerp(0.6, 1.12, spireRise), hScale, lerp(0.6, 1.12, spireRise));
      emergingSpire.rotation.y = t * 0.8;
    }

    // 4. 银河星尘盘与引力波
    discMat.uniforms.uTime.value = t;
    discMat.uniforms.uMorph.value = morph;
    discMat.uniforms.uShockRadius.value = shockState.radius;
    discMat.uniforms.uShockStrength.value = shockState.strength;

    shockRingMat.uniforms.uRadius.value = shockState.radius;
    shockRingMat.uniforms.uStrength.value = shockState.strength;
  }

  function onResize() {
    discMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio, 2);
  }

  return {
    group,
    update,
    applyTheme,
    onResize,
  };
}
