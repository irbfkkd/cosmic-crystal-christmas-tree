import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { clamp, createRNG, lerp, smoothstep } from '../timeline.js';

/**
 * 1:1 摄影级银河星盘与宇宙漩涡（精准复刻原片 00:00 / 00:01 / 00:02 / 00:04.0 及 00:10 极细丝绒星毯）：
 * - 00:00 (step_49_shot_2): 水平星系地平线 + 暖金太阳核 + 悬于赤道上方的纤细淡冰蓝椭圆光环 + 蓝/金/白前景动感虚化星海
 * - 00:01 (step_35_shot_2): 真实哈勃级域扭曲 FBM 暗烟紫旋臂星云 + 镶满繁星的纤细螺旋星轨 + 丝雾斜贯冰紫赤道光幕
 * - 00:02 (step_29_shot_3): 深黑无瑕漩涡之眼 + 锐利淡紫白内环 + 左下流金右上银紫镶钻外环 + 镶星纵向极轨细丝 + 中心钻白四角冰晶尖塔
 * - 00:04.0 (step_49): 低空掠射星海直冲暖金太阳核 + 划破左上夜空的细长高轨流星光弧
 * - 00:10 (step_45_shot_1): 34,000 颗发丝级精细银钻/香槟金/幽蓝紫丝绒星毯 + 树底紧密暖金耀斑光池
 */
export function createGalacticVortex({ starTex, glintTex, streakTex, nebulaTex }) {
  const group = new THREE.Group();
  const rand = createRNG(77143132);
  const scale = CONFIG.particleScale;

  // ===== 1. 中心暖金太阳耀斑 + 丝雾赤道光幕 + 树底暖金核心池 =====
  const coreStarMat = new THREE.SpriteMaterial({
    map: starTex,
    color: new THREE.Color('#fff9e6'),
    transparent: true,
    opacity: 1.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreStar = new THREE.Sprite(coreStarMat);
  coreStar.position.set(0, 0.06, 0);
  group.add(coreStar);

  const coreGoldHaloMat = new THREE.SpriteMaterial({
    map: starTex,
    color: new THREE.Color('#f59e0b'),
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreGoldHalo = new THREE.Sprite(coreGoldHaloMat);
  coreGoldHalo.position.set(0, 0.05, 0);
  group.add(coreGoldHalo);

  // 00:00 水平 / 00:01 斜贯全屏的丝雾冰白-薰衣草赤道光幕（精准还原 step_35_shot_2 带有冰紫边缘的丝滑斜光刃）
  const beamMat = new THREE.SpriteMaterial({
    map: streakTex,
    color: new THREE.Color('#e0e7ff'),
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const equatorialBeam = new THREE.Sprite(beamMat);
  equatorialBeam.position.set(0, 0.05, 0);
  group.add(equatorialBeam);

  // 00:00 & 00:04.0 贴地宝蓝大气星雾光晕（衬托前景璀璨星海的深空色彩层次）
  const horizonGlowMat = new THREE.SpriteMaterial({
    map: streakTex,
    color: new THREE.Color('#3b82f6'),
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const horizonGlow = new THREE.Sprite(horizonGlowMat);
  horizonGlow.position.set(0, 0.04, 0);
  group.add(horizonGlow);

  // 树底中央精密星轨星盘地坛 + 4.0 星镜湖液态水晶倒影波纹池（配合倒影神树呈现极致无垠镜湖美学！）
  const basePoolGeo = new THREE.PlaneGeometry(16.8, 16.8);
  basePoolGeo.rotateX(-Math.PI / 2);
  const basePoolMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uFinaleVis: { value: 0 },
      uGoldTint: { value: new THREE.Color('#ffea9e') },
      uRippleR: { value: 0 },
      uRippleStrength: { value: 0 },
      uAudioEnergy: { value: 0 },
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
      uniform float uFinaleVis;
      uniform vec3 uGoldTint;
      uniform float uRippleR;
      uniform float uRippleStrength;
      uniform float uAudioEnergy;
      varying vec2 vUv;
      void main() {
        if (uOpacity <= 0.002) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r >= 1.0) discard;
        float worldR = r * 8.4;
        float ang = atan(p.y, p.x);

        // 4.0 星镜湖：轻盈水波镜面反射涟漪 + 精致钻核 + 声波共振微光（克制通透，绝不遮挡倒影神树！）
        float core = exp(-r * r * 145.0) * (0.48 + uAudioEnergy * 0.18);
        float gold = exp(-r * r * 30.0) * (0.20 + uAudioEnergy * 0.08);
        float waterWave = 0.5 + 0.5 * sin(worldR * 6.5 - uTime * 1.35 + sin(ang * 5.0) * 0.65);
        float caustic = pow(0.5 + 0.5 * sin(ang * 16.0 - uTime * 0.90 + worldR * 4.6), 3.0) *
                        pow(0.5 + 0.5 * cos(ang * 10.0 + uTime * 0.62 - worldR * 3.1), 2.0);
        // 细密如丝的水镜星光微纹（与倒影树完美融为一体！）
        float lakeGlint = exp(-r * r * 3.8) * (0.045 + 0.13 * caustic + 0.04 * pow(waterWave, 3.0)) * (1.0 + uAudioEnergy * 0.35);

        // 终章双层精密天文星盘环与 12 宫星辰刻度（流金微光，许愿波与音乐节拍同步点亮！）
        float rot1 = ang - uTime * 0.065;
        float rot2 = ang + uTime * 0.048;
        float ringA = exp(-pow((worldR - 2.65) * 34.0, 2.0)) * (0.58 + 0.42 * sin(rot1 * 6.0));
        float ringB = exp(-pow((worldR - 4.55) * 30.0, 2.0)) * (0.55 + 0.45 * cos(rot2 * 4.0));
        float ringC = exp(-pow((worldR - 5.55) * 38.0, 2.0)) * 0.62;
        float ringD = exp(-pow((worldR - 6.85) * 42.0, 2.0)) * 0.34 * (0.55 + 0.45 * sin(rot1 * 12.0));

        // 精致星盘径向刻度线
        float tickZone = smoothstep(4.42, 4.52, worldR) * (1.0 - smoothstep(4.78, 4.88, worldR));
        float fineTicks = pow(0.5 + 0.5 * cos(rot2 * 48.0), 16.0) * tickZone * 0.72;
        float majorTicks = pow(0.5 + 0.5 * cos(rot1 * 12.0), 28.0) * smoothstep(2.50, 2.62, worldR) * (1.0 - smoothstep(3.05, 3.18, worldR)) * 0.95;

        // 12 颗星仪节点微光星
        float pipAngle = fract((rot1 / 6.2831853) * 12.0 + 0.5) - 0.5;
        float pip = exp(-(pipAngle * pipAngle * 220.0 + pow((worldR - 4.55) * 8.5, 2.0))) * 0.98;

        float astrolabe = (ringA + ringB + ringC + ringD + fineTicks + majorTicks + pip) * uFinaleVis * (0.36 + uRippleStrength * 0.62 + uAudioEnergy * 0.18);

        // 许愿落入天球后从树底星镜湖扩散的三重宇宙引力波涟漪光环！
        float rip1 = exp(-pow((worldR - uRippleR) * 2.1, 2.0));
        float rip2 = exp(-pow((worldR - max(uRippleR - 1.35, 0.0)) * 2.6, 2.0)) * 0.58;
        float rip3 = exp(-pow((worldR - max(uRippleR - 2.65, 0.0)) * 3.1, 2.0)) * 0.32;
        float ripple = (rip1 + rip2 + rip3) * uRippleStrength * (1.0 - smoothstep(0.76, 1.0, r));

        vec3 iceCol = vec3(0.46, 0.62, 0.98);
        vec3 col = mix(iceCol, uGoldTint, clamp(gold * 2.2 + astrolabe * 1.4 + ripple * 0.9, 0.0, 1.0));
        col = mix(col, vec3(1.0, 0.99, 0.96), clamp(core + pip * 0.45 + ripple * 0.55, 0.0, 1.0));
        float outerWin = 1.0 - smoothstep(0.76, 0.99, r);
        float alpha = (core + gold + lakeGlint + astrolabe + ripple * 0.65) * outerWin * uOpacity;
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const basePool = new THREE.Mesh(basePoolGeo, basePoolMat);
  basePool.position.y = 0.015;
  group.add(basePool);

  // ===== 2. 2.1 升级：哈勃级璀璨星河螺旋星云盘（2.85s 即随大爆炸绽放，宝蓝/极光青/星紫/金核流光！） =====
  const spiralDiskGeo = new THREE.PlaneGeometry(21.5, 21.5);
  spiralDiskGeo.rotateX(-Math.PI / 2);
  const spiralDiskMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uEyeHole: { value: 0 },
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
      uniform float uOpacity;
      uniform float uEyeHole;
      varying vec3 vPos;

      float hash2(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash2(i);
        float b = hash2(i + vec2(1.0, 0.0));
        float c = hash2(i + vec2(0.0, 1.0));
        float d = hash2(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm2(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = p * 2.04 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        if (uOpacity <= 0.003) discard;
        float r = length(vPos.xz);
        if (r > 10.6 || r < 0.22) discard;

        float angle = atan(vPos.z, vPos.x);
        float logR = log(max(r, 0.22));

        // 360° 无缝旋转域扭曲哈勃级星河旋臂 + 星团发光结节，彻底告别暗灰单薄雾盘！
        float rotA = angle - logR * 2.55 + uTime * 0.22;
        vec2 spUv = vec2(cos(rotA), sin(rotA)) * (1.35 + logR * 0.92);
        float n1 = fbm2(spUv);
        float n2 = fbm2(spUv * 2.15 + vec2(n1 * 1.65, -n1 * 1.25));
        float dustBreak = smoothstep(0.18, 0.78, n2);

        float armMain = 0.5 + 0.5 * cos(angle * 2.0 - logR * 4.3 + n1 * 1.7 + uTime * 0.34);
        float armWisp = 0.5 + 0.5 * cos(angle * 3.0 - logR * 7.0 - n2 * 1.45 + uTime * 0.48);
        float fineFilament = 0.5 + 0.5 * cos(angle * 2.0 - logR * 11.4 + n1 * 0.9 + uTime * 0.38);

        float nebula = (pow(armMain, 3.0) * 0.62 + pow(armWisp, 3.8) * 0.42) * (0.28 + 0.72 * dustBreak);
        float silkEdge = pow(fineFilament, 9.5) * smoothstep(0.28, 0.78, n1) * 0.65;
        // 旋臂内高亮恒星诞生云结（湛蓝青与暖金微光）
        float starNursery = pow(armMain * n2, 3.4) * 0.85;

        // 00:06.4 俯瞰双环时内环内部深邃引力星门微光 + 向心牵引细丝（告别单调死黑椭圆，极具神圣宇宙纵深！）
        float innerMask = mix(smoothstep(0.32, 1.35, r), smoothstep(2.10, 2.75, r), uEyeHole);
        float eyePortal = uEyeHole * (1.0 - smoothstep(1.45, 2.12, r)) * smoothstep(0.18, 0.72, r);
        float portalSpiral = pow(0.5 + 0.5 * cos(angle * 4.0 - logR * 8.5 + uTime * 0.85 + n1 * 2.2), 4.0);
        float portalGlow = eyePortal * (0.09 + 0.22 * portalSpiral * n2) * smoothstep(0.24, 1.35, r);
        float outerMask = 1.0 - smoothstep(5.2, 10.5, r);
        float coreWarmth = exp(-r * r * 0.14) * (1.0 - uEyeHole);

        vec3 royalSapphire = vec3(0.16, 0.34, 0.86);
        vec3 cosmicViolet = vec3(0.50, 0.42, 0.96);
        vec3 cyanRiver = vec3(0.42, 0.82, 1.0);
        vec3 silverWisp = vec3(0.90, 0.94, 1.0);
        vec3 warmCore = vec3(1.0, 0.84, 0.54);

        vec3 col = mix(royalSapphire, cosmicViolet, smoothstep(0.18, 0.78, n2));
        col = mix(col, cyanRiver, clamp(starNursery * 1.4 + pow(armMain, 4.0) * 0.42 + portalSpiral * eyePortal * 0.65, 0.0, 0.88));
        col = mix(col, silverWisp, clamp(silkEdge * 1.4, 0.0, 0.85));
        col = mix(col, warmCore, clamp(coreWarmth * 0.72, 0.0, 0.78));

        float alpha = ((nebula * 0.44 + silkEdge * 0.34 + starNursery * 0.24) * innerMask * outerMask + portalGlow) * uOpacity;
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(col * 1.15, clamp(alpha, 0.0, 0.68));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const spiralNebulaDisk = new THREE.Mesh(spiralDiskGeo, spiralDiskMat);
  spiralNebulaDisk.position.y = -0.02;
  group.add(spiralNebulaDisk);

  // ===== 2B. 2.1 升级：68 层 3D 立体星河云团（赋予 03:20~07:20 真正飞越星河大海的体积纵深！） =====
  const riverCloudGroup = new THREE.Group();
  group.add(riverCloudGroup);
  const riverClouds = [];
  if (nebulaTex) {
    const cloudCount = 68;
    for (let i = 0; i < cloudCount; i++) {
      const arm = i % 3;
      const p = Math.pow(rand(), 0.85);
      const r = 1.65 + p * 8.2;
      const a = (arm / 3) * Math.PI * 2 + Math.log(r + 0.5) * 2.85 + (rand() - 0.5) * 0.55;
      const pick = rand();
      const col = new THREE.Color(
        pick < 0.40 ? '#2563eb' : pick < 0.68 ? '#6d4aff' : pick < 0.88 ? '#38bdf8' : '#f59e0b'
      );
      const baseOp = (0.11 + rand() * 0.14) * (1.0 - p * 0.35);
      const mat = new THREE.SpriteMaterial({
        map: nebulaTex,
        color: col,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.set(Math.cos(a) * r, (rand() - 0.5) * (0.28 + p * 0.55), Math.sin(a) * r);
      const sz = (1.6 + rand() * 2.6) * (0.75 + p * 0.75);
      sp.scale.set(sz * 1.55, sz * 0.62, 1);
      riverCloudGroup.add(sp);
      riverClouds.push({ mat, baseOp, r, role: pick < 0.40 ? 0 : pick < 0.68 ? 1 : 2, origCol: col.clone() });
    }
  }

  // ===== 3. 00:02 专属锐利同心光环 + 00:00 悬浮淡冰细环 + 00:04.0 左上夜空高轨弧光 + 00:02 纵向极轨细丝 =====
  function createFineRing(radius, halfWidth, tiltX = 0, tiltZ = 0, sharpness = 22.0, arcLimit = 0.0) {
    const geo = new THREE.RingGeometry(radius - halfWidth, radius + halfWidth, 180, 1);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uRadius: { value: radius },
        uHalfWidth: { value: halfWidth },
        uSharpness: { value: sharpness },
        uColorA: { value: new THREE.Color('#f5f3ff') },
        uColorB: { value: new THREE.Color('#c4b5fd') },
        uOpacity: { value: 0 },
        uArcLimit: { value: arcLimit },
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
        uniform float uArcLimit;
        varying vec3 vPos;

        void main() {
          if (uOpacity <= 0.003) discard;
          float r = length(vPos.xz);
          float d = abs(r - uRadius) / max(uHalfWidth, 0.001);
          if (d >= 1.0) discard;
          float core = exp(-d * d * uSharpness);
          float halo = pow(1.0 - d, 3.0) * 0.28;
          float angle = atan(vPos.z, vPos.x);

          float arcMask = 1.0;
          if (uArcLimit > 0.5) {
            // 仅保留左上高空优雅彗星弧段（还原 00:04 step_49.png 左上夜空流星弧！）
            arcMask = smoothstep(-2.6, -1.8, angle) * (1.0 - smoothstep(-0.7, 0.1, angle));
          }

          float gradMix = 0.5 + 0.5 * sin(angle + 1.05 - uTime * 0.25);
          float shimmer = 0.85 + 0.15 * sin(angle * 32.0 + uTime * 3.8);
          vec3 col = mix(uColorA, uColorB, gradMix);
          col = mix(col, vec3(1.0), core * 0.48);
          float alpha = (core + halo) * shimmer * arcMask * uOpacity;
          if (alpha < 0.003) discard;
          gl_FragColor = vec4(col * (0.95 + core * 0.55), clamp(alpha, 0.0, 0.96));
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

  // 00:02 内环：极其锐利清透的月光银紫细环（r = 2.08）
  const innerRing = createFineRing(2.08, 0.13, 0.01, -0.01, 26.0);
  innerRing.material.uniforms.uColorA.value.set('#ddd6fe');
  innerRing.material.uniforms.uColorB.value.set('#f8fafc');

  // 00:02 外环：左下璀璨暖香槟金 -> 右上淡月光紫的精细环（r = 3.12）
  const outerRing = createFineRing(3.12, 0.21, -0.01, 0.015, 18.0);
  outerRing.material.uniforms.uColorA.value.set('#a78bfa');
  outerRing.material.uniforms.uColorB.value.set('#fbbf24');

  // 00:00 地平线上方微微浮起的柔光冰白椭圆环（加宽柔化彻底告别 1px 锯齿细线！）
  const horizonUpperRing = createFineRing(4.95, 0.125, 0.0, 0.0, 11.5);
  horizonUpperRing.position.y = 0.28;
  horizonUpperRing.material.uniforms.uColorA.value.set('#93c5fd');
  horizonUpperRing.material.uniforms.uColorB.value.set('#e0e7ff');

  // 00:04.0 左上夜空划过的优美高轨柔光星弧（丝滑抗锯齿）
  const highSkyArc = createFineRing(5.8, 0.145, 0.36, -0.18, 11.0, 1.0);
  highSkyArc.position.set(-0.6, 1.85, -1.2);
  highSkyArc.material.uniforms.uColorA.value.set('#c4b5fd');
  highSkyArc.material.uniforms.uColorB.value.set('#ffffff');

  // 00:02 纵向穿心极轨轻纱光带（彻底告别切屏 1px 锯齿 CAD 白虚线，改用极柔和微光薄纱 + 碎星珠链！）
  const polarArc = createFineRing(5.1, 0.19, 0.06, Math.PI * 0.47, 7.5);
  polarArc.material.uniforms.uColorA.value.set('#a5b4fc');
  polarArc.material.uniforms.uColorB.value.set('#e0e7ff');

  // 4.0 升级：00:05.8 ~ 00:07.6 嵌套在双同心环之间的神圣星座铭文星图环（极致天文仪表精致度！）
  const vortexDialGeo = new THREE.RingGeometry(2.12, 3.08, 128, 1);
  vortexDialGeo.rotateX(-Math.PI / 2);
  const vortexDialMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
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
      uniform float uOpacity;
      varying vec3 vPos;
      void main() {
        if (uOpacity <= 0.004) discard;
        float r = length(vPos.xz);
        float a = atan(vPos.z, vPos.x);
        float rotA = a + uTime * 0.18;
        float rotB = a - uTime * 0.12;
        float midRing = exp(-pow((r - 2.60) * 48.0, 2.0)) * (0.45 + 0.55 * sin(rotA * 8.0));
        float ticks36 = pow(0.5 + 0.5 * cos(rotB * 36.0), 110.0) * smoothstep(2.20, 2.28, r) * (1.0 - smoothstep(2.44, 2.52, r)) * 0.78;
        float ticks12 = pow(0.5 + 0.5 * cos(rotA * 12.0), 180.0) * smoothstep(2.64, 2.72, r) * (1.0 - smoothstep(2.96, 3.04, r)) * 0.95;
        float pipAng = fract((rotA / 6.2831853) * 12.0 + 0.5) - 0.5;
        float pip = exp(-(pipAng * pipAng * 320.0 + pow((r - 2.60) * 12.0, 2.0))) * 0.98;
        vec3 col = mix(vec3(0.76, 0.84, 1.0), vec3(1.0, 0.88, 0.58), 0.5 + 0.5 * sin(a + 1.0));
        float alpha = (midRing * 0.40 + ticks36 + ticks12 + pip) * uOpacity * 0.44;
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(col * 1.32, clamp(alpha, 0.0, 0.88));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const vortexDial = new THREE.Mesh(vortexDialGeo, vortexDialMat);
  vortexDial.position.y = 0.02;

  group.add(innerRing, outerRing, vortexDial, horizonUpperRing, highSkyArc, polarArc);

  // 00:02 镶嵌在外环 + 内环 + 纵向极轨上的 4,600 颗璀璨金钻星珠（1:1 复刻 step_29_shot_3 满环繁星质感！）
  const ringBeadCount = Math.round(4600 * scale);
  const rbPos = new Float32Array(ringBeadCount * 3);
  const rbCol = new Float32Array(ringBeadCount * 3);
  const rbSeed = new Float32Array(ringBeadCount * 3);
  const cBeadGold = new THREE.Color('#fde047');
  const cBeadAmber = new THREE.Color('#f59e0b');
  const cBeadWhite = new THREE.Color('#ffffff');
  const cBeadLav = new THREE.Color('#ddd6fe');

  const polarEuler = new THREE.Euler(0.06, 0, Math.PI * 0.47);
  const tmpV = new THREE.Vector3();

  for (let i = 0; i < ringBeadCount; i++) {
    const pick = rand();
    let col;
    if (pick < 0.70) {
      // 外环 r = 3.12 密布金钻微星珠链
      const a = rand() * Math.PI * 2;
      const r = 3.12 + (rand() + rand() - 1.0) * 0.14;
      rbPos[i * 3] = Math.cos(a) * r;
      rbPos[i * 3 + 1] = (rand() - 0.5) * 0.04;
      rbPos[i * 3 + 2] = Math.sin(a) * r;
      const warmSide = Math.sin(a + 1.05) > -0.15;
      col = warmSide ? (rand() < 0.56 ? cBeadGold : rand() < 0.84 ? cBeadAmber : cBeadWhite) : rand() < 0.55 ? cBeadWhite : cBeadLav;
    } else if (pick < 0.88) {
      // 内环 r = 2.08 精致银白微星
      const a = rand() * Math.PI * 2;
      const r = 2.08 + (rand() + rand() - 1.0) * 0.06;
      rbPos[i * 3] = Math.cos(a) * r;
      rbPos[i * 3 + 1] = (rand() - 0.5) * 0.03;
      rbPos[i * 3 + 2] = Math.sin(a) * r;
      col = rand() < 0.65 ? cBeadWhite : cBeadLav;
    } else {
      // 纵向穿心极轨上的星珠串（还原 step_29_shot_3 纵穿画面的点状星轨线！）
      const a = rand() * Math.PI * 2;
      const r = 5.1 + (rand() - 0.5) * 0.08;
      tmpV.set(Math.cos(a) * r, 0, Math.sin(a) * r).applyEuler(polarEuler);
      rbPos[i * 3] = tmpV.x;
      rbPos[i * 3 + 1] = tmpV.y;
      rbPos[i * 3 + 2] = tmpV.z;
      col = rand() < 0.7 ? cBeadWhite : cBeadLav;
    }

    rbSeed[i * 3] = 0.28 + Math.pow(rand(), 3.2) * 1.25;
    rbSeed[i * 3 + 1] = rand() * Math.PI * 2;
    rbSeed[i * 3 + 2] = rand();

    rbCol[i * 3] = col.r;
    rbCol[i * 3 + 1] = col.g;
    rbCol[i * 3 + 2] = col.b;
  }
  const rbGeo = new THREE.BufferGeometry();
  rbGeo.setAttribute('position', new THREE.BufferAttribute(rbPos, 3));
  rbGeo.setAttribute('color', new THREE.BufferAttribute(rbCol, 3));
  rbGeo.setAttribute('aSeed', new THREE.BufferAttribute(rbSeed, 3));
  const rbMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
      uMap: { value: starTex },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vTw;
      void main() {
        vColor = color;
        vTw = 0.45 + 0.55 * sin(uTime * (3.0 + aSeed.z * 4.0) + aSeed.y);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSeed.x * uPixelRatio * (34.0 / max(-mvPosition.z, 1.0)), 1.0, 10.5);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTw;
      void main() {
        if (uOpacity <= 0.004) discard;
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.015) discard;
        gl_FragColor = vec4(vColor * (1.0 + tex.r * 0.75), tex.a * vTw * uOpacity);
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ringBeads = new THREE.Points(rbGeo, rbMat);
  group.add(ringBeads);

  // ===== 4. 00:01 专属镶星纤细螺旋星轨（复刻 step_35_shot_2 左上至右下斜绕星河的亮闪星珠细环！） =====
  const armBeadCount = Math.round(5200 * scale);
  const abPos = new Float32Array(armBeadCount * 3);
  const abCol = new Float32Array(armBeadCount * 3);
  const abSeed = new Float32Array(armBeadCount * 3);
  const cArmIce = new THREE.Color('#dbeafe');
  const cArmBlue = new THREE.Color('#93c5fd');
  for (let i = 0; i < armBeadCount; i++) {
    const branch = i % 3;
    const p = Math.pow(rand(), 0.9);
    let r;
    let a;
    if (i < armBeadCount * 0.38) {
      // 清晰的倾斜外围星珠大环（1:1 对应 step_35_shot_2 上方那条星光熠熠的纤细大弧轨！）
      a = rand() * Math.PI * 2;
      r = 5.45 + (rand() + rand() - 1.0) * 0.16;
    } else {
      r = 0.8 + p * 6.8;
      a = (branch / 3) * Math.PI * 2 + Math.log(r + 0.4) * 3.05 + (rand() + rand() - 1.0) * (0.09 + p * 0.14);
    }
    abPos[i * 3] = Math.cos(a) * r;
    abPos[i * 3 + 1] = (rand() - 0.5) * 0.06;
    abPos[i * 3 + 2] = Math.sin(a) * r;
    abSeed[i * 3] = 0.24 + Math.pow(rand(), 3.2) * 1.15;
    abSeed[i * 3 + 1] = rand() * Math.PI * 2;
    abSeed[i * 3 + 2] = rand();

    const s = abSeed[i * 3 + 2];
    const col = s < 0.42 ? cBeadWhite : s < 0.72 ? cArmIce : s < 0.88 ? cBeadLav : s < 0.95 ? cArmBlue : cBeadGold;
    abCol[i * 3] = col.r;
    abCol[i * 3 + 1] = col.g;
    abCol[i * 3 + 2] = col.b;
  }
  const abGeo = new THREE.BufferGeometry();
  abGeo.setAttribute('position', new THREE.BufferAttribute(abPos, 3));
  abGeo.setAttribute('color', new THREE.BufferAttribute(abCol, 3));
  abGeo.setAttribute('aSeed', new THREE.BufferAttribute(abSeed, 3));
  const abMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
      uMap: { value: starTex },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vTw;
      void main() {
        vColor = color;
        vTw = 0.45 + 0.55 * sin(uTime * (2.6 + aSeed.z * 3.8) + aSeed.y);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSeed.x * uPixelRatio * (34.0 / max(-mvPosition.z, 1.0)), 1.0, 9.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTw;
      void main() {
        if (uOpacity <= 0.004) discard;
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.015) discard;
        gl_FragColor = vec4(vColor * (1.0 + tex.r * 0.7), tex.a * vTw * uOpacity);
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const spiralArmBeads = new THREE.Points(abGeo, abMat);
  group.add(spiralArmBeads);

  // ===== 5. 00:02 漩涡之眼中心初醒的精细钻白四角冰晶尖塔（1:1 复刻 step_29.png 中心尖塔！） =====
  const spireGeo = new THREE.BufferGeometry();
  const sPos = [];
  const sUvs = [];
  const sIdx = [];
  const sSegU = 48;
  const sSegV = 24;
  for (let iv = 0; iv <= sSegV; iv++) {
    const v = iv / sSegV;
    const r = Math.max(0.012, Math.pow(v, 2.55) * 0.52);
    const y = (1.0 - v) * 1.62;
    for (let iu = 0; iu <= sSegU; iu++) {
      const u = iu / sSegU;
      const a = u * Math.PI * 2;
      const diamond = 1.0 + 0.14 * Math.cos(a * 4.0);
      sPos.push(Math.cos(a) * r * diamond, y, Math.sin(a) * r * diamond);
      sUvs.push(u, v);
    }
  }
  for (let iv = 0; iv < sSegV; iv++) {
    for (let iu = 0; iu < sSegU; iu++) {
      const a = iv * (sSegU + 1) + iu;
      sIdx.push(a, a + sSegU + 1, a + 1, a + sSegU + 1, a + sSegU + 2, a + 1);
    }
  }
  spireGeo.setIndex(sIdx);
  spireGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  spireGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUvs, 2));
  spireGeo.computeVertexNormals();

  const spireMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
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
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        if (uOpacity <= 0.004) discard;
        float fresnel = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))), 1.85);
        float tipFade = smoothstep(0.0, 0.075, vUv.y);
        float tipGlow = pow(1.0 - vUv.y, 1.9);
        float baseSoft = 1.0 - smoothstep(0.42, 0.96, vUv.y);
        float angleU = vUv.x * 6.2831853;
        float silk = 0.62 + 0.38 * sin(angleU * 16.0 - vUv.y * 8.0 + uTime * 3.2);
        vec3 glassCol = mix(vec3(0.48, 0.62, 1.0), vec3(0.84, 0.86, 1.0), fresnel * 0.72 + silk * 0.28);
        vec3 col = mix(glassCol, vec3(1.0, 0.99, 1.0), clamp(tipGlow * 0.82 + fresnel * 0.45, 0.0, 1.0));
        float alpha = (0.18 + fresnel * 0.52 + tipGlow * 0.72) * silk * tipFade * baseSoft * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col * 1.48, clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const emergingSpire = new THREE.Mesh(spireGeo, spireMat);
  group.add(emergingSpire);

  const spireFlareMat = new THREE.SpriteMaterial({
    map: glintTex,
    color: new THREE.Color('#fff9eb'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const spireFlare = new THREE.Sprite(spireFlareMat);
  spireFlare.position.set(0, 0.24, 0);
  group.add(spireFlare);

  // 00:06.93 (step_77_shot_6) 尖塔从发光双环中心拔地拉起时底部的锐利冰蓝水平光刃！
  const pullLensFlareMat = new THREE.SpriteMaterial({
    map: streakTex,
    color: new THREE.Color('#c7d2fe'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const pullLensFlare = new THREE.Sprite(pullLensFlareMat);
  pullLensFlare.position.set(0, 0.16, 0.1);
  group.add(pullLensFlare);

  // ===== 6. 34,000 颗发丝级极细星尘银盘 / 树底丝绒星毯（如丝绸星粉般致密，绝无粗大圆点！） =====
  const discCount = Math.round(34000 * scale);
  const discOrbit = new Float32Array(discCount * 4);
  const discFloorR = new Float32Array(discCount);
  const discMeta = new Float32Array(discCount * 3);
  const discCol = new Float32Array(discCount * 3);
  const dummyPos = new Float32Array(discCount * 3);

  const cPure = new THREE.Color('#ffffff');
  const cIce = new THREE.Color('#dbeafe');
  const cSapphire = new THREE.Color('#60a5fa');
  const cLav = new THREE.Color('#c4b5fd');
  const cGold = new THREE.Color('#fde68a');
  const cAmber = new THREE.Color('#f59e0b');
  const cRose = new THREE.Color('#f472b6');

  for (let i = 0; i < discCount; i++) {
    const arm = i % 3;
    const p = Math.pow(rand(), 1.15);
    const r = 0.20 + p * 8.9;
    const spiralA = (arm / 3) * Math.PI * 2 + Math.log(r + 0.5) * 3.1;
    const angle = rand() < 0.72 ? spiralA + (rand() + rand() - 1.0) * (0.26 + p * 0.44) : rand() * Math.PI * 2;

    discOrbit[i * 4] = r;
    discOrbit[i * 4 + 1] = angle;
    discOrbit[i * 4 + 2] = (rand() + rand() - 1.0) * (0.018 + r * 0.010);
    discOrbit[i * 4 + 3] = (0.44 / Math.pow(r + 0.6, 0.6)) * (0.85 + rand() * 0.3);

    // 树底丝绒星毯：内密外疏（r = 0.10..8.6）
    discFloorR[i] = 0.10 + Math.pow(rand(), 1.18) * 8.5;

    // 发丝级微粒（0.18 ~ 0.85），近景远景皆细腻丝滑
    discMeta[i * 3] = 0.18 + Math.pow(rand(), 4.0) * 0.78;
    discMeta[i * 3 + 1] = rand() * Math.PI * 2;
    discMeta[i * 3 + 2] = rand();

    const s = discMeta[i * 3 + 2];
    let col;
    if (s < 0.38) col = cPure;
    else if (s < 0.60) col = cIce;
    else if (s < 0.80) col = cGold;
    else if (s < 0.90) col = cSapphire;
    else if (s < 0.96) col = cLav;
    else col = rand() < 0.55 ? cAmber : cRose;

    discCol[i * 3] = col.r;
    discCol[i * 3 + 1] = col.g;
    discCol[i * 3 + 2] = col.b;

    dummyPos[i * 3] = Math.cos(angle) * r;
    dummyPos[i * 3 + 1] = 0;
    dummyPos[i * 3 + 2] = Math.sin(angle) * r;
  }

  const discGeo = new THREE.BufferGeometry();
  discGeo.setAttribute('position', new THREE.BufferAttribute(dummyPos, 3));
  discGeo.setAttribute('aOrbit', new THREE.BufferAttribute(discOrbit, 4));
  discGeo.setAttribute('aFloorR', new THREE.BufferAttribute(discFloorR, 1));
  discGeo.setAttribute('aMeta', new THREE.BufferAttribute(discMeta, 3));
  discGeo.setAttribute('color', new THREE.BufferAttribute(discCol, 3));

  const discMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
      uMorph: { value: 0 },
      uEyeDim: { value: 0 },
      uGlobalVis: { value: 0 },
      uFloorTint: { value: new THREE.Color('#ffea9e') },
      uRippleR: { value: 0 },
      uRippleStrength: { value: 0 },
      uMap: { value: starTex },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aOrbit;
      attribute float aFloorR;
      attribute vec3 aMeta;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uMorph;
      uniform float uEyeDim;
      uniform vec3 uFloorTint;
      uniform float uRippleR;
      uniform float uRippleStrength;

      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float settledR = mix(aOrbit.x, aFloorR, smoothstep(0.15, 0.92, uMorph));
        float angle = aOrbit.y - uTime * aOrbit.w * mix(1.1, 0.42, uMorph);
        float eyeMask = mix(1.0, smoothstep(2.05, 2.60, aOrbit.x), uEyeDim);

        // 许愿引力波涟漪扫过星毯时，粒子立体微微托起并闪耀星辉！
        float rip1 = exp(-pow((settledR - uRippleR) * 1.35, 2.0));
        float rip2 = exp(-pow((settledR - max(uRippleR - 1.55, 0.0)) * 1.65, 2.0)) * 0.55;
        float ripple = (rip1 + rip2) * uRippleStrength * uMorph;

        vec3 pos = vec3(cos(angle) * settledR, aOrbit.z + ripple * 0.24, sin(angle) * settledR);
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        float tw = 0.48 + 0.52 * sin(uTime * (2.0 + aMeta.z * 3.8) + aMeta.y);

        // 树底中央暖金星海流光，外围柔和渐隐入纯黑宇宙
        vec3 tinted = mix(color, uFloorTint, uMorph * clamp((1.0 - smoothstep(0.25, 3.6, settledR)) * 0.72 + ripple * 0.85, 0.0, 1.0));
        vColor = mix(tinted, vec3(1.0), ripple * 0.55);
        float radialFade = 1.0 - smoothstep(4.2, 8.6, settledR) * 0.88;
        vAlpha = clamp((tw * radialFade * mix(0.64, 0.84, uMorph) + ripple * 0.62) * eyeMask, 0.0, 1.0);

        float sz = aMeta.x * (1.0 + ripple * 0.85) * uPixelRatio * (28.0 / max(-mvPosition.z, 1.1));
        gl_PointSize = clamp(sz, 1.0, 8.2);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uGlobalVis;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.005 || uGlobalVis <= 0.003) discard;
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.015) discard;
        gl_FragColor = vec4(vColor * (0.92 + tex.r * 0.68), tex.a * vAlpha * uGlobalVis);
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

  // ===== 7. 2.2 升级：00:02.9 ~ 00:05.2 低空掠射 3,400 道炫彩动感星海 + 420 颗海面四芒钻石星辉！ =====
  const warpDiscCount = Math.round(3400 * scale);
  const quadGeo = new THREE.PlaneGeometry(1, 1);
  const wdInstGeo = new THREE.InstancedBufferGeometry();
  wdInstGeo.index = quadGeo.index;
  wdInstGeo.attributes.position = quadGeo.attributes.position;
  wdInstGeo.attributes.uv = quadGeo.attributes.uv;

  const wdOrbit = new Float32Array(warpDiscCount * 4);
  const wdCol = new Float32Array(warpDiscCount * 3);
  const wdMeta = new Float32Array(warpDiscCount * 3);
  const cCyanSpark = new THREE.Color('#38bdf8');
  const cVioletSpark = new THREE.Color('#c084fc');

  for (let i = 0; i < warpDiscCount; i++) {
    const r = 1.15 + Math.pow(rand(), 0.85) * 9.2;
    const angle = rand() * Math.PI * 2;
    wdOrbit[i * 4] = r;
    wdOrbit[i * 4 + 1] = angle;
    wdOrbit[i * 4 + 2] = (rand() - 0.5) * 0.42;
    wdOrbit[i * 4 + 3] = 0.40 / Math.pow(r + 0.5, 0.6);

    wdMeta[i * 3] = 0.015 + Math.pow(rand(), 2.3) * 0.034;
    wdMeta[i * 3 + 1] = rand() * Math.PI * 2;
    wdMeta[i * 3 + 2] = rand();

    const s = wdMeta[i * 3 + 2];
    const c =
      s < 0.24 ? cCyanSpark : s < 0.44 ? cSapphire : s < 0.62 ? cGold : s < 0.76 ? cPure : s < 0.89 ? cVioletSpark : cRose;
    wdCol[i * 3] = c.r;
    wdCol[i * 3 + 1] = c.g;
    wdCol[i * 3 + 2] = c.b;
  }

  wdInstGeo.setAttribute('aOrbit', new THREE.InstancedBufferAttribute(wdOrbit, 4));
  wdInstGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(wdCol, 3));
  wdInstGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(wdMeta, 3));

  const wdMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWarpOpacity: { value: 1.0 },
      uAspect: { value: window.innerWidth / Math.max(window.innerHeight, 1) },
      uMap: { value: starTex },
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
        vec2 radial = vec2(ndc.x * uAspect, ndc.y - 0.02);
        float dist = length(radial);
        vec2 dir = dist > 0.002 ? radial / dist : vec2(0.0, -1.0);
        vec2 perp = vec2(-dir.y, dir.x);

        // 3.0 升级：超锐利光纤激光星轨（彻底告别粗胖彩色米粒椭圆，还原星际穿越级超光速星海！）
        float sz = aMeta.x / max(clipC.w * 0.24, 0.48);
        float len = sz * (2.6 + dist * 11.4);
        float wid = sz * 0.26;
        vec2 off = dir * (position.x * len) + perp * (position.y * wid);
        off.x /= uAspect;

        gl_Position = vec4(clipC.xy + off * clipC.w, clipC.z, clipC.w);
        vAlpha = uWarpOpacity * smoothstep(0.05, 0.30, dist) * 0.94;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.004) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        // 纤细光速丝核 + 彩色光学外晕 + 首尾柔化针尖
        float along = exp(-p.x * p.x * 2.8) * smoothstep(1.0, 0.55, abs(p.x));
        float core = exp(-p.y * p.y * 28.0);
        float halo = exp(-p.y * p.y * 5.2);
        float a = (core * 0.92 + halo * 0.42) * along * vAlpha;
        if (a < 0.004) discard;
        vec3 col = mix(vColor * 1.25, vec3(1.0, 0.99, 1.0), clamp(core * 0.78, 0.0, 0.92));
        gl_FragColor = vec4(col * 1.28, clamp(a, 0.0, 0.98));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const warpDiscMesh = new THREE.Mesh(wdInstGeo, wdMat);
  warpDiscMesh.frustumCulled = false;
  group.add(warpDiscMesh);

  // 420 颗跃动在 02:90~05:65 银河星海表面的璀璨四芒钻石星芒（赋予 03:48~04:85 宝石级绚烂星海！）
  const hgCount = Math.round(420 * Math.max(scale, 0.75));
  const hgPos = new Float32Array(hgCount * 3);
  const hgMeta = new Float32Array(hgCount * 3);
  const hgCol = new Float32Array(hgCount * 3);
  for (let i = 0; i < hgCount; i++) {
    const r = 1.2 + Math.pow(rand(), 0.78) * 8.8;
    const a = rand() * Math.PI * 2;
    hgPos[i * 3] = Math.cos(a) * r;
    hgPos[i * 3 + 1] = (rand() - 0.5) * 0.72;
    hgPos[i * 3 + 2] = Math.sin(a) * r;
    hgMeta[i * 3] = 2.0 + Math.pow(rand(), 2.2) * 3.8;
    hgMeta[i * 3 + 1] = rand() * Math.PI * 2;
    hgMeta[i * 3 + 2] = rand();
    const s = hgMeta[i * 3 + 2];
    const col = s < 0.30 ? cPure : s < 0.54 ? cCyanSpark : s < 0.74 ? cGold : s < 0.88 ? cRose : cVioletSpark;
    hgCol[i * 3] = col.r;
    hgCol[i * 3 + 1] = col.g;
    hgCol[i * 3 + 2] = col.b;
  }
  const hgGeo = new THREE.BufferGeometry();
  hgGeo.setAttribute('position', new THREE.BufferAttribute(hgPos, 3));
  hgGeo.setAttribute('aMeta', new THREE.BufferAttribute(hgMeta, 3));
  hgGeo.setAttribute('color', new THREE.BufferAttribute(hgCol, 3));
  const hgMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
      uMap: { value: glintTex },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aMeta;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float tw = 0.38 + 0.62 * pow(0.5 + 0.5 * sin(uTime * (3.0 + aMeta.z * 4.5) + aMeta.y), 1.8);
        vColor = color * (1.2 + tw * 0.5);
        vAlpha = tw * 0.94;
        gl_PointSize = clamp(aMeta.x * (0.76 + tw * 0.42) * uPixelRatio * (44.0 / max(-mvPosition.z, 1.2)), 2.0, 44.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (uOpacity <= 0.004 || vAlpha <= 0.004) discard;
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.015) discard;
        gl_FragColor = vec4(vColor, tex.a * vAlpha * uOpacity);
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const horizonGlints = new THREE.Points(hgGeo, hgMat);
  horizonGlints.frustumCulled = false;
  horizonGlints.renderOrder = 6;
  group.add(horizonGlints);

  function applyPalette(palette) {
    basePoolMat.uniforms.uGoldTint.value.copy(palette.floorTint);
    discMat.uniforms.uFloorTint.value.copy(palette.floorTint);
    coreGoldHaloMat.color.copy(palette.floorTint);
    for (let i = 0; i < riverClouds.length; i++) {
      const c = riverClouds[i];
      if (c.role === 0) c.mat.color.copy(palette.skyA);
      else if (c.role === 1) c.mat.color.copy(palette.skyB);
      else c.mat.color.copy(c.origCol).lerp(palette.aurora, 0.35);
    }
  }

  function update(t, morph, cameraRoll = 0, rippleR = 0, rippleStrength = 0, audioEnergy = 0) {
    // 00:00.0 ~ 00:02.60 为纯黑奇点与电弧大爆炸期，星系盘严格隐身，于 00:02.68 大爆炸瞬间绽放！
    const galReveal = smoothstep(2.65, 3.15, t);
    group.visible = galReveal > 0.003;
    if (!group.visible) return;

    // 1:1 严格对齐全部 32 帧真实时间窗：
    // - 00:02.7 ~ 00:04.8: 大爆炸赤道银盘 -> 双层冲击波地平线 -> 银盘低空掠射 (step_75_shot_9~11, step_77_shot_1)
    // - 00:04.8 ~ 00:05.9: 星弧抬升 -> 倾斜 26° 螺旋星河与斜贯赤道光幕 (step_77_shot_2~3)
    // - 00:05.8 ~ 00:07.85: 俯瞰双同心环与中心尖塔 (6.46s) -> 镜头下降同时尖塔从内环中央持续向上拔起成水晶漏斗 (6.93s~7.56s)!
    // - 00:12.4 ~ 00:15.0: 全景 34,000 颗发丝级星尘底毯 + 树底中心暖金核心池 (step_83_shot_6~10)
    const horizonWin = smoothstep(2.68, 3.10, t) * (1.0 - smoothstep(4.55, 5.15, t));
    const tiltWin = smoothstep(4.60, 5.18, t) * (1.0 - smoothstep(5.78, 6.25, t));
    const overheadWindow = smoothstep(5.65, 6.18, t) * (1.0 - smoothstep(7.35, 8.05, t));
    const eyeDarkWin = smoothstep(5.75, 6.25, t) * (1.0 - smoothstep(6.75, 7.25, t));
    const pullUpWin = smoothstep(6.55, 7.10, t) * (1.0 - smoothstep(7.45, 8.10, t));
    const pulse = 0.94 + 0.06 * Math.sin(t * 4.0);

    // 1. 中心太阳耀斑 & 赤道光幕 & 宝蓝地平线雾（终章克制收敛树底耀斑，让神圣天文星盘与镜面焦散清晰通透！）
    const finaleVis = smoothstep(12.6, 14.35, t);
    const coreDip = 1.0 - eyeDarkWin * 0.94;
    const coreS = lerp(lerp(2.15, 1.32, morph), 0.92, finaleVis) * pulse * lerp(0.10, 1.0, coreDip);
    coreStar.scale.set(coreS, coreS, 1);
    coreStarMat.opacity = lerp(lerp(0.95, 0.56, morph), 0.36, finaleVis) * coreDip * galReveal;

    const haloS = lerp(lerp(4.8, 3.1, morph), 2.35, finaleVis) * pulse * lerp(0.10, 1.0, coreDip);
    coreGoldHalo.scale.set(haloS, haloS * 0.42, 1);
    coreGoldHaloMat.opacity = lerp(lerp(0.68, 0.34, morph), 0.22, finaleVis) * coreDip * galReveal;

    basePoolMat.uniforms.uTime.value = t;
    basePoolMat.uniforms.uOpacity.value = morph * 0.88 * galReveal;
    basePoolMat.uniforms.uFinaleVis.value = finaleVis;
    basePoolMat.uniforms.uRippleR.value = rippleR;
    basePoolMat.uniforms.uRippleStrength.value = rippleStrength;
    basePoolMat.uniforms.uAudioEnergy.value = audioEnergy;

    const beamVis = (horizonWin + tiltWin * 0.78) * (1.0 - overheadWindow * 0.98) * galReveal;
    equatorialBeam.visible = beamVis > 0.005;
    equatorialBeam.scale.set(17.5, lerp(1.10, 0.72, horizonWin), 1);
    beamMat.rotation = -cameraRoll;
    beamMat.opacity = clamp(beamVis * 0.86, 0.0, 0.92);

    const hGlowVis = horizonWin * galReveal;
    horizonGlow.visible = hGlowVis > 0.01;
    horizonGlow.scale.set(16.0, 2.8, 1);
    horizonGlowMat.rotation = -cameraRoll;
    horizonGlowMat.opacity = hGlowVis * 0.36;

    // 2. 哈勃级璀璨星河螺旋星云圆盘 + 68 层 3D 立体星河云团（2.85s 即随大爆炸浩瀚展开！）
    const nebulaVis = smoothstep(2.85, 3.45, t) * (1.0 - smoothstep(7.25, 8.05, t));
    spiralNebulaDisk.visible = nebulaVis > 0.005;
    if (spiralNebulaDisk.visible) {
      spiralDiskMat.uniforms.uTime.value = t;
      spiralDiskMat.uniforms.uOpacity.value = nebulaVis * lerp(0.86, 1.0, smoothstep(4.2, 5.2, t));
      spiralDiskMat.uniforms.uEyeHole.value = eyeDarkWin;
    }

    riverCloudGroup.visible = nebulaVis > 0.005;
    if (riverCloudGroup.visible) {
      riverCloudGroup.rotation.y = -t * 0.14;
      for (let i = 0; i < riverClouds.length; i++) {
        const c = riverClouds[i];
        const eyeFade = eyeDarkWin > 0.01 && c.r < 3.2 ? 1.0 - eyeDarkWin * 0.88 : 1.0;
        c.mat.opacity = c.baseOp * nebulaVis * eyeFade;
      }
    }

    // 00:04.8 ~ 00:05.9 镶星纤细螺旋星轨（step_77_shot_2 & shot_3）
    spiralArmBeads.visible = tiltWin > 0.005;
    if (spiralArmBeads.visible) {
      spiralArmBeads.rotation.y = -t * 0.22;
      abMat.uniforms.uTime.value = t;
      abMat.uniforms.uOpacity.value = tiltWin * 0.95;
    }

    // 3. 00:05.8 ~ 00:07.85 锐利双同心环 + 4,600 颗金钻星珠（俯瞰 6.46s 并无缝衔接 6.93s/7.56s 发光底座拉起！）
    innerRing.visible = overheadWindow > 0.005;
    outerRing.visible = overheadWindow > 0.005;
    vortexDial.visible = overheadWindow > 0.005;
    // 隐藏穿屏硬直极轨面片，仅保留 ringBeads 中有机闪烁的纵向碎星珠轴，画面彻底纯净无割裂！
    polarArc.visible = false;
    ringBeads.visible = overheadWindow > 0.005;
    if (overheadWindow > 0.005) {
      innerRing.material.uniforms.uTime.value = t;
      innerRing.material.uniforms.uOpacity.value = overheadWindow * 0.94;
      outerRing.material.uniforms.uTime.value = t;
      outerRing.material.uniforms.uOpacity.value = overheadWindow * 0.88;
      vortexDialMat.uniforms.uTime.value = t;
      vortexDialMat.uniforms.uOpacity.value = overheadWindow * 0.90;
      ringBeads.rotation.y = -t * 0.18;
      rbMat.uniforms.uTime.value = t;
      rbMat.uniforms.uOpacity.value = overheadWindow * 0.96;
    }

    // 00:03.4 ~ 00:04.8 地平线上方悬浮纤细冰白椭圆环（柔光丝滑，绝不产生锯齿细线）
    horizonUpperRing.visible = horizonWin > 0.005;
    if (horizonUpperRing.visible) {
      horizonUpperRing.material.uniforms.uTime.value = t;
      horizonUpperRing.material.uniforms.uOpacity.value = horizonWin * 0.30;
    }

    // 00:04.55 ~ 00:05.28 镜头初抬时划过左上夜空的高轨弧（于 5.30s 前利落退场，杜绝 5.55s 右上孤立细线！）
    const arcWin = smoothstep(4.50, 4.82, t) * (1.0 - smoothstep(5.05, 5.32, t));
    highSkyArc.visible = arcWin > 0.005;
    if (highSkyArc.visible) {
      highSkyArc.material.uniforms.uTime.value = t;
      highSkyArc.material.uniforms.uOpacity.value = arcWin * 0.50;
    }

    // 4. 00:06.1 ~ 00:07.36 漩涡之眼中心冰晶尖塔（更修长剔透更具神圣仪式感，7.36s 前利落溶入拉丝漏斗！）
    const spireVis = smoothstep(5.95, 6.38, t) * (1.0 - smoothstep(6.92, 7.36, t));
    emergingSpire.visible = spireVis > 0.005;
    spireFlare.visible = spireVis > 0.005;
    pullLensFlare.visible = pullUpWin > 0.005;
    if (spireVis > 0.005) {
      spireMat.uniforms.uTime.value = t;
      spireMat.uniforms.uOpacity.value = spireVis;
      const pullP = smoothstep(6.55, 7.65, t);
      const sx = lerp(1.16, 3.6, pullP);
      const sy = lerp(1.36, 3.1, pullP);
      emergingSpire.scale.set(sx, sy, sx);
      emergingSpire.rotation.y = t * 0.65;
      spireFlare.scale.setScalar(lerp(1.65, 2.35, pullP));
      spireFlareMat.opacity = spireVis * 0.95;
    }
    if (pullLensFlare.visible) {
      pullLensFlare.scale.set(lerp(5.5, 9.5, pullUpWin), 0.45, 1);
      pullLensFlareMat.opacity = pullUpWin * 0.88;
    }

    // 5. 34,000 颗极细星尘底盘 + 00:02.9 ~ 00:04.8 前景动感虚化星海
    discMat.uniforms.uTime.value = t;
    discMat.uniforms.uMorph.value = morph;
    discMat.uniforms.uEyeDim.value = eyeDarkWin;
    discMat.uniforms.uGlobalVis.value = galReveal;
    discMat.uniforms.uRippleR.value = rippleR;
    discMat.uniforms.uRippleStrength.value = rippleStrength;

    wdMat.uniforms.uTime.value = t;
    wdMat.uniforms.uWarpOpacity.value = horizonWin * galReveal;

    const hgVis = Math.max(horizonWin, tiltWin * 0.75) * galReveal;
    horizonGlints.visible = hgVis > 0.005;
    if (horizonGlints.visible) {
      horizonGlints.rotation.y = -t * 0.16;
      hgMat.uniforms.uTime.value = t;
      hgMat.uniforms.uOpacity.value = hgVis * 0.92;
    }
  }

  function onResize(width, height) {
    const pr = Math.min(window.devicePixelRatio, 1.5);
    discMat.uniforms.uPixelRatio.value = pr;
    rbMat.uniforms.uPixelRatio.value = pr;
    abMat.uniforms.uPixelRatio.value = pr;
    hgMat.uniforms.uPixelRatio.value = pr;
    wdMat.uniforms.uAspect.value = width / Math.max(height, 1);
  }

  return { group, applyPalette, update, onResize };
}
