import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { clamp, createRNG } from '../timeline.js';

/**
 * 真实摄影级深空宇宙背景（1:1 复刻原片 00:00 / 00:04 / 00:07 / 00:10 天幕）：
 * 1. 丝绒深黑宇宙底色上斜贯全屏的写实银河星尘带（带自然尘埃暗带与高密星团，蓝银为主、微融暖金与幽紫）
 * 2. 遍布 360° 天球的自然多星等写实恒星（00:00、00:04.5、00:07.3 冲刺时化作锐利流线星轨！）
 * 3. 110 颗自然星光微闪亮星（纯白、冰蓝白、暖星金为主，克制高级，绝非廉价霓虹彩点）
 */
export function createCosmosBackdrop({ starTex, glintTex, nebulaTex }) {
  const group = new THREE.Group();
  const rand = createRNG(20261201);
  const scale = CONFIG.particleScale;

  // ===== 1. 写实斜向银河星尘带（中左后方穿过树背斜贯右上，1:1 复刻原片 00:10 银河！） =====
  const milkyWayGroup = new THREE.Group();
  milkyWayGroup.position.set(-1.5, 3.5, -28);
  milkyWayGroup.rotation.z = 0.50;
  group.add(milkyWayGroup);

  // 分层斑驳星云尘埃（2.1 升级：124 层广角主星河 + 副星河支流尘带，让 00:00~00:15 每一帧都漫天星河！）
  const cloudSprites = [];
  const cloudCount = 124;
  for (let i = 0; i < cloudCount; i++) {
    const isSecondaryStream = i >= 92;
    const u = isSecondaryStream
      ? ((i - 92) / 31 - 0.5) * 2.4
      : (i / 91 - 0.5) * 2.6;
    const isDustSpine = i % 3 === 0;
    const col = new THREE.Color();
    const pick = rand();
    if (pick < 0.42) col.set('#3869b8'); // 深空星海宝蓝
    else if (pick < 0.68) col.set('#6350c4'); // 幽邃月光紫
    else if (pick < 0.86) col.set('#7fa8e8'); // 冰银星尘脊
    else col.set('#d4b182'); // 银河暖金尘核

    const baseOp =
      (isSecondaryStream ? 0.13 : isDustSpine ? 0.27 : 0.15) *
      (0.58 + rand() * 0.62) *
      (1.0 - Math.abs(u) * 0.16);
    const mat = new THREE.SpriteMaterial({
      map: nebulaTex,
      color: col,
      transparent: true,
      opacity: baseOp,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    if (isSecondaryStream) {
      // 柔和的副星河支流轻拂左上方与远景，消除大块空黑天幕
      sp.position.set(
        u * 40.0 - 4.0 + (rand() - 0.5) * 4.2,
        7.8 + Math.cos(u * 2.2) * 3.2 + (rand() - 0.5) * 4.0,
        (rand() - 0.5) * 5.0
      );
    } else {
      sp.position.set(
        u * 40.0 + (rand() - 0.5) * 3.8,
        Math.sin(u * 2.6) * 1.8 + (rand() - 0.5) * (isDustSpine ? 2.4 : 6.0),
        (rand() - 0.5) * 4.2
      );
    }
    const s = (isDustSpine ? 5.6 : 10.6) + rand() * 8.2;
    sp.scale.set(s * (1.5 + rand() * 0.5), s * (0.64 + rand() * 0.35), 1);
    milkyWayGroup.add(sp);
    cloudSprites.push({ mat, baseOp, role: pick < 0.42 ? 0 : pick < 0.68 ? 1 : 2, origCol: col.clone() });
  }

  // 22,000 颗极细写实银河微星（主星河 + 广角繁星支流 + 闪烁星团聚簇，打造真正的浩瀚漫天星河！）
  const mwCount = Math.round(22000 * scale);
  const mwPos = new Float32Array(mwCount * 3);
  const mwCol = new Float32Array(mwCount * 3);
  const mwSeed = new Float32Array(mwCount * 3);

  const cIce = new THREE.Color('#dbeafe');
  const cBlue = new THREE.Color('#93c5fd');
  const cLav = new THREE.Color('#d8b4fe');
  const cWarm = new THREE.Color('#fef3c7');
  const cPure = new THREE.Color('#ffffff');

  for (let i = 0; i < mwCount; i++) {
    const isBranch = i >= mwCount * 0.76;
    const u = (rand() - 0.5) * 2.6;
    if (isBranch) {
      // 广角外围支流与深空微星团（填满镜头俯仰旋转时四周的深邃宇宙感）
      const spread = (rand() + rand() - 1.0) * 9.5;
      mwPos[i * 3] = u * 44.0;
      mwPos[i * 3 + 1] = (rand() < 0.5 ? 7.5 : -6.2) + Math.cos(u * 2.3) * 3.0 + spread;
      mwPos[i * 3 + 2] = (rand() - 0.5) * 8.0;
    } else {
      const clusterOff = Math.sin(u * 7.5) * 0.72;
      const spread = (rand() + rand() + rand() - 1.5) * (rand() < 0.70 ? 3.1 : 7.6);
      mwPos[i * 3] = u * 40.0;
      mwPos[i * 3 + 1] = Math.sin(u * 2.6) * 1.5 + clusterOff + spread;
      mwPos[i * 3 + 2] = (rand() - 0.5) * 5.6;
    }

    mwSeed[i * 3] = 0.38 + Math.pow(rand(), 3.4) * 1.95;
    mwSeed[i * 3 + 1] = 0.8 + rand() * 3.2;
    mwSeed[i * 3 + 2] = rand();

    const r = mwSeed[i * 3 + 2];
    const col = r < 0.36 ? cPure : r < 0.66 ? cIce : r < 0.84 ? cBlue : r < 0.93 ? cLav : cWarm;
    mwCol[i * 3] = col.r;
    mwCol[i * 3 + 1] = col.g;
    mwCol[i * 3 + 2] = col.b;
  }

  const mwGeo = new THREE.BufferGeometry();
  mwGeo.setAttribute('position', new THREE.BufferAttribute(mwPos, 3));
  mwGeo.setAttribute('color', new THREE.BufferAttribute(mwCol, 3));
  mwGeo.setAttribute('aSeed', new THREE.BufferAttribute(mwSeed, 3));

  const mwMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uVis: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
      uMap: { value: starTex },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = color;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vAlpha = 0.58 + 0.42 * sin(uTime * aSeed.y + aSeed.z * 31.4);
        gl_PointSize = clamp(aSeed.x * uPixelRatio * (56.0 / max(-mvPosition.z, 1.0)), 1.0, 14.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uVis;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (uVis <= 0.003) discard;
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.015) discard;
        gl_FragColor = vec4(vColor * (0.9 + tex.r * 0.7), tex.a * vAlpha * 0.94 * uVis);
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  milkyWayGroup.add(new THREE.Points(mwGeo, mwMat));

  // ===== 2. 全天球 2,800 颗自然恒星（支持 00:00 / 00:04.6 / 00:07.3 电影级径向速度星轨！） =====
  const warpCount = Math.round(2800 * scale);
  const quadGeo = new THREE.PlaneGeometry(1, 1);
  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = quadGeo.index;
  instGeo.attributes.position = quadGeo.attributes.position;
  instGeo.attributes.uv = quadGeo.attributes.uv;

  const origins = new Float32Array(warpCount * 3);
  const meta = new Float32Array(warpCount * 3);
  const cols = new Float32Array(warpCount * 3);

  for (let i = 0; i < warpCount; i++) {
    const theta = rand() * Math.PI * 2;
    const u = rand() * 2 - 1;
    const phi = Math.acos(clamp(u, -1, 1));
    const r = 14.0 + rand() * 34.0;

    origins[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    origins[i * 3 + 1] = r * Math.cos(phi) * 0.82 + 3.2;
    origins[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) - 2.0;

    meta[i * 3] = 0.010 + Math.pow(rand(), 3.3) * 0.030;
    meta[i * 3 + 1] = rand() * Math.PI * 2;
    meta[i * 3 + 2] = rand();

    const s = meta[i * 3 + 2];
    const c = s < 0.48 ? cPure : s < 0.78 ? cIce : s < 0.90 ? cWarm : cLav;
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }

  instGeo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(origins, 3));
  instGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(meta, 3));
  instGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(cols, 3));

  const warpMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWarp: { value: 0 },
      uVis: { value: 0 },
      uAspect: { value: window.innerWidth / Math.max(window.innerHeight, 1) },
      uMap: { value: starTex },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aOrigin;
      attribute vec3 aMeta;
      attribute vec3 aColor;
      uniform float uTime;
      uniform float uWarp;
      uniform float uAspect;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vUv = uv;
        vColor = aColor;
        vec4 clipC = projectionMatrix * modelViewMatrix * vec4(aOrigin, 1.0);
        if (clipC.w <= 0.05) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          vAlpha = 0.0;
          return;
        }
        vec2 ndc = clipC.xy / clipC.w;
        vec2 radial = vec2(ndc.x * uAspect, ndc.y);
        float dist = length(radial);
        vec2 dir = dist > 0.001 ? radial / dist : vec2(0.0, 1.0);
        vec2 perp = vec2(-dir.y, dir.x);

        float tw = 0.62 + 0.38 * sin(uTime * (1.2 + aMeta.z * 2.5) + aMeta.y);
        float sz = aMeta.x / max(clipC.w * 0.16, 0.40);
        float len = sz * (1.0 + uWarp * (4.2 + dist * 9.5));
        float wid = sz * mix(1.0, 0.45, clamp(uWarp, 0.0, 1.0));

        vec2 off = dir * (position.x * len) + perp * (position.y * wid);
        off.x /= uAspect;
        gl_Position = vec4(clipC.xy + off * clipC.w, clipC.z, clipC.w);
        vAlpha = tw * mix(0.86, 1.0, clamp(uWarp, 0.0, 1.0));
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uVis;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.004 || uVis <= 0.003) discard;
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.015) discard;
        gl_FragColor = vec4(vColor * (0.95 + tex.r * 0.7), tex.a * vAlpha * uVis);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const warpMesh = new THREE.Mesh(instGeo, warpMat);
  warpMesh.frustumCulled = false;
  group.add(warpMesh);

  // ===== 3. 110 颗自然璀璨远景主星（克制高级的星芒亮星，衬托深空纵深） =====
  const heroCount = 110;
  const hPos = new Float32Array(heroCount * 3);
  const hMeta = new Float32Array(heroCount * 3);
  const hCol = new Float32Array(heroCount * 3);

  for (let i = 0; i < heroCount; i++) {
    if (i < 55) {
      const u = (rand() - 0.5) * 2.2;
      const sx = u * 30.0;
      const sy = Math.sin(u * 2.4) * 1.2 + (rand() - 0.5) * 5.0;
      const ca = Math.cos(0.57);
      const sa = Math.sin(0.57);
      hPos[i * 3] = sx * ca - sy * sa;
      hPos[i * 3 + 1] = sx * sa + sy * ca + 3.0;
      hPos[i * 3 + 2] = -22.0 - rand() * 5.0;
    } else {
      hPos[i * 3] = (rand() - 0.5) * 44.0;
      hPos[i * 3 + 1] = -1.5 + rand() * 19.0;
      hPos[i * 3 + 2] = -16.0 - rand() * 14.0;
    }
    hMeta[i * 3] = 2.0 + Math.pow(rand(), 2.4) * 4.2;
    hMeta[i * 3 + 1] = rand() * Math.PI * 2;
    hMeta[i * 3 + 2] = rand();

    const s = hMeta[i * 3 + 2];
    const col = s < 0.48 ? cPure : s < 0.78 ? cIce : cWarm;
    hCol[i * 3] = col.r;
    hCol[i * 3 + 1] = col.g;
    hCol[i * 3 + 2] = col.b;
  }

  const hGeo = new THREE.BufferGeometry();
  hGeo.setAttribute('position', new THREE.BufferAttribute(hPos, 3));
  hGeo.setAttribute('aMeta', new THREE.BufferAttribute(hMeta, 3));
  hGeo.setAttribute('color', new THREE.BufferAttribute(hCol, 3));

  const hMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uVis: { value: 0 },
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
        vColor = color;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float tw = 0.50 + 0.50 * pow(0.5 + 0.5 * sin(uTime * (1.6 + aMeta.z * 2.5) + aMeta.y), 1.8);
        vAlpha = tw * 0.88;
        gl_PointSize = clamp(aMeta.x * (0.78 + tw * 0.35) * uPixelRatio * (62.0 / max(-mvPosition.z, 2.0)), 2.5, 32.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uVis;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (uVis <= 0.003) discard;
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.015) discard;
        gl_FragColor = vec4(vColor * 1.15, tex.a * vAlpha * uVis);
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  group.add(new THREE.Points(hGeo, hMat));

  // ===== 4. 2.0 升级：全景深空极光丝绒幕帘（仅在 12.8s+ 终章柔光展开，平衡左上方夜空且随四大光谱与许愿波流转！） =====
  const auroraGeo = new THREE.PlaneGeometry(48, 13.5, 76, 12);
  const aPosAttr = auroraGeo.attributes.position;
  for (let i = 0; i < aPosAttr.count; i++) {
    const x = aPosAttr.getX(i);
    const y = aPosAttr.getY(i);
    const nx = x / 24.0;
    const bendZ = -Math.pow(nx, 2.0) * 6.5 + Math.sin(nx * 2.4) * 2.2;
    const archY = y + Math.cos(nx * 1.45) * 2.2 - Math.abs(nx) * 0.8;
    aPosAttr.setXYZ(i, x, archY, bendZ);
  }
  auroraGeo.computeVertexNormals();

  const auroraMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uVis: { value: 0 },
      uColA: { value: new THREE.Color('#3869b8') },
      uColB: { value: new THREE.Color('#6366f1') },
      uColC: { value: new THREE.Color('#fde68a') },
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
      uniform float uVis;
      uniform vec3 uColA;
      uniform vec3 uColB;
      uniform vec3 uColC;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        if (uVis <= 0.003) discard;
        float x = vUv.x;
        float y = vUv.y;
        // 多频丝绸垂幕折褶极光光柱
        float wave1 = sin(x * 11.0 + uTime * 0.28 + noise(vec2(x * 4.0, uTime * 0.12)) * 3.2);
        float wave2 = sin(x * 23.0 - uTime * 0.36 + y * 2.5);
        float curtain = pow(0.5 + 0.5 * wave1, 2.2) * 0.65 + pow(0.5 + 0.5 * wave2, 3.0) * 0.35;
        float fineRays = 0.65 + 0.35 * sin(x * 64.0 + wave1 * 2.4 - uTime * 0.55);

        float vFade = smoothstep(0.0, 0.28, y) * pow(1.0 - y, 1.55);
        float hFade = smoothstep(0.0, 0.22, x) * smoothstep(1.0, 0.78, x);
        // 左侧与高空偏丰润，巧妙平衡右侧银河星带
        float balance = mix(1.05, 0.68, smoothstep(0.45, 0.92, x));

        vec3 col = mix(uColA, uColB, clamp(y * 1.15 + curtain * 0.35, 0.0, 1.0));
        col = mix(col, uColC, pow(curtain, 3.4) * (1.0 - y) * 0.32);

        float alpha = curtain * fineRays * vFade * hFade * balance * uVis * 0.22;
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(col * 1.12, clamp(alpha, 0.0, 0.42));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const auroraMesh = new THREE.Mesh(auroraGeo, auroraMat);
  auroraMesh.position.set(-3.2, 8.2, -23.5);
  auroraMesh.rotation.z = -0.14;
  group.add(auroraMesh);

  // ===== 5. 2.0 升级：3D 电影浅景深漂浮星雪光斑（前景/中景立体视差漂浮，随鼠标与 360° 环游展现极致空间层次！） =====
  const bokehCount = Math.round(240 * Math.max(scale, 0.72));
  const bkPos = new Float32Array(bokehCount * 3);
  const bkMeta = new Float32Array(bokehCount * 4); // x: size, y: phase, z: speed, w: tintMix
  for (let i = 0; i < bokehCount; i++) {
    const a = rand() * Math.PI * 2;
    const isForeground = i < bokehCount * 0.32;
    const r = isForeground ? 4.4 + rand() * 5.2 : 2.8 + rand() * 9.5;
    bkPos[i * 3] = Math.cos(a) * r;
    bkPos[i * 3 + 1] = 0.25 + rand() * 8.8;
    bkPos[i * 3 + 2] = Math.sin(a) * r;
    bkMeta[i * 4] = isForeground ? 1.55 + rand() * 2.2 : 0.75 + rand() * 1.25;
    bkMeta[i * 4 + 1] = rand() * Math.PI * 2;
    bkMeta[i * 4 + 2] = 0.12 + rand() * 0.24;
    bkMeta[i * 4 + 3] = rand();
  }
  const bkGeo = new THREE.BufferGeometry();
  bkGeo.setAttribute('position', new THREE.BufferAttribute(bkPos, 3));
  bkGeo.setAttribute('aMeta', new THREE.BufferAttribute(bkMeta, 4));

  const bkMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uVis: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
      uColWarm: { value: new THREE.Color('#fde68a') },
      uColCool: { value: new THREE.Color('#c7d2fe') },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;
      varying float vTint;
      varying float vSoft;

      void main() {
        float driftY = mod(position.y + uTime * aMeta.z, 9.2) + 0.15;
        float swayX = position.x + sin(uTime * 0.45 + aMeta.y) * 0.36;
        float swayZ = position.z + cos(uTime * 0.38 + aMeta.y * 1.3) * 0.36;
        vec4 mvPosition = modelViewMatrix * vec4(swayX, driftY, swayZ, 1.0);
        float dist = max(-mvPosition.z, 0.8);

        // 越靠近镜头散景越柔化（真实电影浅景深大光圈 bokeh！）
        float nearBoost = smoothstep(10.5, 3.2, dist);
        vSoft = nearBoost;
        vTint = aMeta.w;
        float tw = 0.45 + 0.55 * sin(uTime * (1.2 + aMeta.z * 4.0) + aMeta.y);
        float yEnv = smoothstep(0.15, 1.2, driftY) * smoothstep(9.35, 7.6, driftY);
        vAlpha = tw * yEnv * mix(0.36, 0.18, nearBoost);

        float sz = aMeta.x * (1.0 + nearBoost * 2.1) * uPixelRatio * (34.0 / dist);
        gl_PointSize = clamp(sz, 1.5, 28.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uVis;
      uniform vec3 uColWarm;
      uniform vec3 uColCool;
      varying float vAlpha;
      varying float vTint;
      varying float vSoft;

      void main() {
        if (uVis <= 0.004 || vAlpha <= 0.004) discard;
        vec2 p = (gl_PointCoord - 0.5) * 2.0;
        float r = length(p);
        if (r >= 1.0) discard;
        // 电影光学光圈散景环：中心柔润 + 极细亮圈 + 外缘丝滑羽化
        float disc = smoothstep(1.0, mix(0.15, 0.55, vSoft), r);
        float rim = exp(-pow((r - 0.72) * 7.5, 2.0)) * 0.32 * vSoft;
        float core = exp(-r * r * 6.0) * (1.0 - vSoft * 0.55);
        vec3 col = mix(uColCool, uColWarm, step(0.58, vTint));
        col = mix(col, vec3(1.0), core * 0.55);
        float a = (disc * 0.48 + rim + core * 0.65) * (1.0 - r * r) * vAlpha * uVis;
        if (a < 0.003) discard;
        gl_FragColor = vec4(col * 1.15, clamp(a, 0.0, 0.85));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bokehPoints = new THREE.Points(bkGeo, bkMat);
  bokehPoints.frustumCulled = false;
  bokehPoints.renderOrder = 7;
  group.add(bokehPoints);

  function applyPalette(palette) {
    for (let i = 0; i < cloudSprites.length; i++) {
      const item = cloudSprites[i];
      if (item.role === 0) item.mat.color.copy(palette.skyA);
      else if (item.role === 1) item.mat.color.copy(palette.skyB);
      else item.mat.color.copy(item.origCol).lerp(palette.aurora, 0.35);
    }
    auroraMat.uniforms.uColA.value.copy(palette.skyA);
    auroraMat.uniforms.uColB.value.copy(palette.aurora);
    auroraMat.uniforms.uColC.value.copy(palette.wishTint);
    bkMat.uniforms.uColWarm.value.copy(palette.wishTint);
    bkMat.uniforms.uColCool.value.copy(palette.canopyEdge);
  }

  function update(t, warpAmount, cosmosVis = 1.0, wishBoost = 0.0, finaleVis = 0.0) {
    // 00:00 ~ 00:02.5 宇宙大爆炸前严格纯黑虚空，大爆炸瞬间绽放深空银河与漫天星海！
    group.visible = cosmosVis > 0.003;
    if (!group.visible) return;

    mwMat.uniforms.uTime.value = t;
    mwMat.uniforms.uVis.value = cosmosVis * (1.0 + wishBoost * 0.25);
    warpMat.uniforms.uTime.value = t;
    warpMat.uniforms.uWarp.value = warpAmount;
    warpMat.uniforms.uVis.value = cosmosVis;
    hMat.uniforms.uTime.value = t;
    hMat.uniforms.uVis.value = cosmosVis * (1.0 + wishBoost * 0.32);
    for (let i = 0; i < cloudSprites.length; i++) {
      cloudSprites[i].mat.opacity = cloudSprites[i].baseOp * cosmosVis * (1.0 + wishBoost * 0.28);
    }

    auroraMesh.visible = finaleVis > 0.004;
    if (auroraMesh.visible) {
      auroraMat.uniforms.uTime.value = t;
      auroraMat.uniforms.uVis.value = finaleVis * cosmosVis * (1.0 + wishBoost * 0.55);
    }

    bokehPoints.visible = finaleVis > 0.004;
    if (bokehPoints.visible) {
      bkMat.uniforms.uTime.value = t;
      bkMat.uniforms.uVis.value = finaleVis * cosmosVis * (1.0 + wishBoost * 0.35);
    }
  }

  function onResize(width, height) {
    const pr = Math.min(window.devicePixelRatio, 1.5);
    mwMat.uniforms.uPixelRatio.value = pr;
    hMat.uniforms.uPixelRatio.value = pr;
    bkMat.uniforms.uPixelRatio.value = pr;
    warpMat.uniforms.uAspect.value = width / Math.max(height, 1);
  }

  return { group, applyPalette, update, onResize };
}
