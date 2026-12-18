import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { clamp, createRNG, lerp, smoothstep } from '../timeline.js';

/**
 * 1:1 严格复刻原片 00:00.0 ~ 00:04.2 真实开场（逐帧核对 step_75_shot_1 ~ step_75_shot_11）：
 * - 00:00.0 ~ 00:01.2 (shot_1~5): 纯黑深空中心一颗微弱白色奇点星火缓缓亮起
 * - 00:01.3 ~ 00:02.2 (shot_6~7): 奇点爆发紫白色分叉电弧闪电球 + 细长水平白色变形光针左右撕裂虚空
 * - 00:02.3 ~ 00:02.8 (shot_8):   电弧球瞬间引爆为巨型白紫放射毛刺冲击波星爆球 + 强水平闪光（配合全屏圆形彩虹晕环）
 * - 00:02.8 ~ 00:03.6 (shot_9~10): 360° 宇宙大爆炸星海爆射（3,400 道金/紫/白/蓝高速径向粒子流）+ 赤道银盘与上下双层水平冲击波光带扩散
 */
export function createBigBangIntro({ starTex, streakTex }) {
  const group = new THREE.Group();
  const rand = createRNG(20260001);
  const scale = CONFIG.particleScale;

  // ===== 1. 中心奇点星火（00:00.1 ~ 00:02.6） =====
  const seedCoreMat = new THREE.SpriteMaterial({
    map: starTex,
    color: new THREE.Color('#ffffff'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const seedCore = new THREE.Sprite(seedCoreMat);
  seedCore.renderOrder = 10;
  group.add(seedCore);

  const seedAuraMat = new THREE.SpriteMaterial({
    map: starTex,
    color: new THREE.Color('#c4b5fd'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const seedAura = new THREE.Sprite(seedAuraMat);
  seedAura.renderOrder = 9;
  group.add(seedAura);

  // 水平撕裂虚空的白色变形细光针（00:01.3 ~ 00:02.8，精准复刻 shot_6/7/8 水平光针）
  const splitNeedleMat = new THREE.SpriteMaterial({
    map: streakTex,
    color: new THREE.Color('#f5f3ff'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const splitNeedle = new THREE.Sprite(splitNeedleMat);
  splitNeedle.renderOrder = 10;
  group.add(splitNeedle);

  // ===== 2. 程序化分叉紫白电弧闪电球（00:01.25 ~ 00:02.45，精准复刻 shot_6 & shot_7！） =====
  // 28 条带二级分支的锯齿电弧线，每帧随时间微幅重算高频闪烁，模拟真实高压等离子放电！
  const boltGroup = new THREE.Group();
  group.add(boltGroup);

  const boltConfigs = [];
  const mainBoltCount = 26;
  for (let i = 0; i < mainBoltCount; i++) {
    const baseAngle = (i / mainBoltCount) * Math.PI * 2 + (rand() - 0.5) * 0.22;
    const lenMul = 0.65 + rand() * 0.65;
    const isHero = i % 4 === 0;
    const zTilt = (rand() - 0.5) * 0.6;
    boltConfigs.push({
      baseAngle,
      lenMul: isHero ? lenMul * 1.38 : lenMul,
      zTilt,
      seed: rand() * 100.0,
      hasBranch: rand() < 0.72,
      branchSide: rand() < 0.5 ? 1 : -1,
      branchAt: 0.42 + rand() * 0.28,
    });
  }

  // 每条主电弧 10 段 + 二级分叉 5 段 = 最多 15 段 = 30 顶点
  const maxSegs = mainBoltCount * 15;
  const boltPositions = new Float32Array(maxSegs * 2 * 3);
  const boltColors = new Float32Array(maxSegs * 2 * 3);
  const boltGeo = new THREE.BufferGeometry();
  boltGeo.setAttribute('position', new THREE.BufferAttribute(boltPositions, 3));
  boltGeo.setAttribute('color', new THREE.BufferAttribute(boltColors, 3));

  const boltMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const boltLines = new THREE.LineSegments(boltGeo, boltMat);
  boltLines.frustumCulled = false;
  boltLines.renderOrder = 11;
  boltGroup.add(boltLines);

  // 辅助外晕紫色等离子电弧薄雾片（增强闪电周边的紫罗兰辉光）
  const plasmaGlowGeo = new THREE.PlaneGeometry(4.2, 4.2);
  const plasmaGlowMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uRadius: { value: 0.5 },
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
      uniform float uRadius;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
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
        if (uOpacity <= 0.004) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r >= 1.0) discard;
        float a = atan(p.y, p.x);
        float rn = r / max(uRadius, 0.05);

        // 围绕奇点抖动的锯齿等离子闪电纹（补足 LineSegments 周围的毛刺放电辉光！）
        vec2 dir = vec2(cos(a), sin(a));
        float jag = noise(dir * 9.0 + vec2(uTime * 14.0, -uTime * 11.0));
        float arc = pow(clamp(1.0 - abs(sin(a * 11.0 + jag * 4.5 + uTime * 8.0)), 0.0, 1.0), 8.0);
        float arcMask = exp(-pow((rn - 0.55) * 2.2, 2.0)) * smoothstep(0.05, 0.25, rn);

        float core = exp(-rn * rn * 6.5);
        float mist = exp(-rn * rn * 2.6) * 0.28;
        float edgeWindow = smoothstep(0.86, 0.24, r);

        vec3 col = mix(vec3(0.55, 0.46, 0.96), vec3(1.0, 0.98, 1.0), clamp(core + arc * 0.85, 0.0, 1.0));
        float alpha = (core * 0.85 + mist + arc * arcMask * 0.92) * edgeWindow * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col * 1.25, clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const plasmaGlowMesh = new THREE.Mesh(plasmaGlowGeo, plasmaGlowMat);
  plasmaGlowMesh.renderOrder = 10;
  group.add(plasmaGlowMesh);

  // ===== 3. 00:02.48 宇宙大爆炸巨型放射毛刺星爆冲击波球（1:1 复刻 step_75_shot_8.png！） =====
  const shockGeo = new THREE.PlaneGeometry(7.2, 7.2);
  const shockMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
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
      uniform float uProgress;
      uniform float uOpacity;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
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
        if (uOpacity <= 0.004) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r >= 1.0) discard;

        float a = atan(p.y, p.x);
        vec2 dir = vec2(cos(a), sin(a));

        // 1:1 复刻 shot_8 标志性的「高密径向细毛刺放射球体 + 紫白锯齿边缘 + 纯黑外场零圆盘灰边」！
        float targetR = mix(0.14, 0.60, uProgress);
        float wobble = (noise(dir * 5.0 + uTime * 3.0) - 0.5) * 0.075;
        float rEdge = targetR + wobble;

        // 极高密度径向针状光线纹理
        float rays1 = 0.5 + 0.5 * sin(a * 72.0 + noise(dir * 14.0) * 6.0);
        float rays2 = 0.5 + 0.5 * sin(a * 148.0 - noise(dir * 24.0) * 5.0);
        float hairy = mix(0.32, 1.0, pow(rays1, 2.2) * 0.65 + pow(rays2, 2.6) * 0.55);

        float interior = 1.0 - smoothstep(rEdge * 0.30, rEdge * 1.02, r);
        float hotCore = exp(-pow(r / max(rEdge * 0.52, 0.05), 2.0));
        float shockRim = exp(-pow((r - rEdge * 0.88) / max(rEdge * 0.14, 0.02), 2.0)) * hairy;
        float outerFade = smoothstep(0.85, 0.45, r);

        vec3 lavRim = vec3(0.68, 0.62, 1.0);
        vec3 warmWhite = vec3(1.0, 0.97, 0.96);
        vec3 col = mix(lavRim, warmWhite, clamp(hotCore * 1.15 + interior * 0.45, 0.0, 1.0));

        float alpha = (hotCore * 0.94 + interior * hairy * 0.68 + shockRim * 0.96) * outerFade * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col * (1.02 + hotCore * 0.35), clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shockwaveMesh = new THREE.Mesh(shockGeo, shockMat);
  shockwaveMesh.renderOrder = 11;
  group.add(shockwaveMesh);

  // ===== 4. 00:02.6 ~ 00:03.6 宇宙大爆炸 360° 高速径向星流爆射（1:1 复刻 step_75_shot_9.png！） =====
  const burstCount = Math.round(3400 * scale);
  const quadGeo = new THREE.PlaneGeometry(1, 1);
  const burstGeo = new THREE.InstancedBufferGeometry();
  burstGeo.index = quadGeo.index;
  burstGeo.attributes.position = quadGeo.attributes.position;
  burstGeo.attributes.uv = quadGeo.attributes.uv;

  const bDir = new Float32Array(burstCount * 3);
  const bMeta = new Float32Array(burstCount * 3); // x: speed, y: size, z: phase
  const bCol = new Float32Array(burstCount * 3);

  const cWhite = new THREE.Color('#ffffff');
  const cGold = new THREE.Color('#fde68a');
  const cLav = new THREE.Color('#c4b5fd');
  const cBlue = new THREE.Color('#93c5fd');
  const cRose = new THREE.Color('#f472b6');

  for (let i = 0; i < burstCount; i++) {
    // 球面均匀爆射 + 略偏向赤道平面以无缝衔接 00:03.0 的银盘爆发
    const theta = rand() * Math.PI * 2;
    const u = (rand() * 2 - 1) * (rand() < 0.45 ? 0.55 : 1.0);
    const phi = Math.acos(clamp(u, -1, 1));

    bDir[i * 3] = Math.sin(phi) * Math.cos(theta);
    bDir[i * 3 + 1] = Math.cos(phi);
    bDir[i * 3 + 2] = Math.sin(phi) * Math.sin(theta);

    bMeta[i * 3] = 2.6 + Math.pow(rand(), 0.72) * 12.5;
    bMeta[i * 3 + 1] = 0.012 + Math.pow(rand(), 2.6) * 0.028;
    bMeta[i * 3 + 2] = rand();

    const s = bMeta[i * 3 + 2];
    const col = s < 0.36 ? cWhite : s < 0.62 ? cGold : s < 0.80 ? cLav : s < 0.93 ? cBlue : cRose;
    bCol[i * 3] = col.r;
    bCol[i * 3 + 1] = col.g;
    bCol[i * 3 + 2] = col.b;
  }

  burstGeo.setAttribute('aDir', new THREE.InstancedBufferAttribute(bDir, 3));
  burstGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(bMeta, 3));
  burstGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(bCol, 3));

  const burstMat = new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uAspect: { value: window.innerWidth / Math.max(window.innerHeight, 1) },
      uMap: { value: starTex },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aDir;
      attribute vec3 aMeta;
      attribute vec3 aColor;
      uniform float uProgress;
      uniform float uOpacity;
      uniform float uAspect;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vUv = uv;
        vColor = aColor;
        if (uOpacity <= 0.004) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          vAlpha = 0.0;
          return;
        }
        float radDist = aMeta.x * pow(clamp(uProgress, 0.0, 1.6), 0.82);
        vec3 wp = aDir * radDist;
        vec4 clipC = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
        if (clipC.w <= 0.12) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          vAlpha = 0.0;
          return;
        }
        vec2 ndc = clipC.xy / clipC.w;
        vec2 radial = vec2(ndc.x * uAspect, ndc.y);
        float dist = length(radial);
        vec2 dir2 = dist > 0.002 ? radial / dist : vec2(1.0, 0.0);
        vec2 perp = vec2(-dir2.y, dir2.x);

        float sz = aMeta.y / max(clipC.w * 0.14, 0.35);
        float len = sz * (3.2 + dist * 13.5);
        float wid = sz * 0.72;
        vec2 off = dir2 * (position.x * len) + perp * (position.y * wid);
        off.x /= uAspect;

        gl_Position = vec4(clipC.xy + off * clipC.w, clipC.z, clipC.w);
        vAlpha = uOpacity * smoothstep(0.02, 0.24, dist) * 0.92;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.004) discard;
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.015) discard;
        gl_FragColor = vec4(vColor * (1.05 + tex.r * 0.75), tex.a * vAlpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const burstMesh = new THREE.Mesh(burstGeo, burstMat);
  burstMesh.frustumCulled = false;
  burstMesh.renderOrder = 10;
  group.add(burstMesh);

  // 简易确定性噪声供闪电实时锯齿抖动使用
  function pseudoNoise(x) {
    const s = Math.sin(x * 12.9898) * 43758.5453;
    return (s - Math.floor(s)) * 2.0 - 1.0;
  }

  function updateLightningGeometry(t, radius) {
    // 每秒约 24 次高频跳变模拟真实高压电弧闪烁
    const tick = Math.floor(t * 24.0);
    let cursor = 0;

    for (let i = 0; i < mainBoltCount; i++) {
      const cfg = boltConfigs[i];
      const angle = cfg.baseAngle + pseudoNoise(cfg.seed + tick * 0.31) * 0.16;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const px = -dy;
      const py = dx;
      const totalLen = radius * cfg.lenMul * (0.78 + 0.36 * (0.5 + 0.5 * pseudoNoise(cfg.seed + tick * 0.7)));

      const segs = 9;
      let prevX = 0;
      let prevY = 0;
      let prevZ = 0;
      let branchOriginX = 0;
      let branchOriginY = 0;
      let branchOriginZ = 0;

      for (let s = 1; s <= segs; s++) {
        const u = s / segs;
        const jagAmp = totalLen * 0.13 * Math.sin(u * Math.PI);
        const jag = pseudoNoise(cfg.seed + s * 3.7 + tick * 1.9) * jagAmp;
        const nx = dx * totalLen * u + px * jag;
        const ny = dy * totalLen * u + py * jag;
        const nz = cfg.zTilt * totalLen * u * 0.35;

        const fade0 = 1.0 - (s - 1) / segs * 0.65;
        const fade1 = 1.0 - u * 0.78;
        const baseIdx = cursor * 6;
        boltPositions[baseIdx] = prevX;
        boltPositions[baseIdx + 1] = prevY;
        boltPositions[baseIdx + 2] = prevZ;
        boltPositions[baseIdx + 3] = nx;
        boltPositions[baseIdx + 4] = ny;
        boltPositions[baseIdx + 5] = nz;

        // 核心雪白 -> 末端电光淡紫
        boltColors[baseIdx] = lerp(0.75, 1.0, fade0);
        boltColors[baseIdx + 1] = lerp(0.68, 0.98, fade0);
        boltColors[baseIdx + 2] = 1.0;
        boltColors[baseIdx + 3] = lerp(0.65, 1.0, fade1);
        boltColors[baseIdx + 4] = lerp(0.55, 0.95, fade1);
        boltColors[baseIdx + 5] = 1.0;
        cursor++;

        if (cfg.hasBranch && Math.abs(u - cfg.branchAt) < 0.08) {
          branchOriginX = nx;
          branchOriginY = ny;
          branchOriginZ = nz;
        }
        prevX = nx;
        prevY = ny;
        prevZ = nz;
      }

      if (cfg.hasBranch) {
        const bAngle = angle + cfg.branchSide * (0.45 + 0.25 * Math.abs(pseudoNoise(cfg.seed + tick)));
        const bdx = Math.cos(bAngle);
        const bdy = Math.sin(bAngle);
        const bpx = -bdy;
        const bpy = bdx;
        const bLen = totalLen * 0.42;
        let bx = branchOriginX;
        let by = branchOriginY;
        let bz = branchOriginZ;
        for (let bs = 1; bs <= 4; bs++) {
          const bu = bs / 4;
          const bjag = pseudoNoise(cfg.seed * 2.1 + bs * 5.3 + tick * 2.3) * bLen * 0.16;
          const nbx = branchOriginX + bdx * bLen * bu + bpx * bjag;
          const nby = branchOriginY + bdy * bLen * bu + bpy * bjag;
          const nbz = branchOriginZ + cfg.zTilt * bLen * bu * 0.25;
          const f0 = 0.72 * (1.0 - (bs - 1) * 0.2);
          const f1 = 0.72 * (1.0 - bu * 0.85);
          const baseIdx = cursor * 6;
          boltPositions[baseIdx] = bx;
          boltPositions[baseIdx + 1] = by;
          boltPositions[baseIdx + 2] = bz;
          boltPositions[baseIdx + 3] = nbx;
          boltPositions[baseIdx + 4] = nby;
          boltPositions[baseIdx + 5] = nbz;
          boltColors[baseIdx] = 0.82 * f0;
          boltColors[baseIdx + 1] = 0.74 * f0;
          boltColors[baseIdx + 2] = 1.0 * f0;
          boltColors[baseIdx + 3] = 0.70 * f1;
          boltColors[baseIdx + 4] = 0.62 * f1;
          boltColors[baseIdx + 5] = 1.0 * f1;
          cursor++;
          bx = nbx;
          by = nby;
          bz = nbz;
        }
      }
    }

    boltGeo.setDrawRange(0, cursor * 2);
    boltGeo.attributes.position.needsUpdate = true;
    boltGeo.attributes.color.needsUpdate = true;
  }

  function update(t) {
    // 仅在 0.00s ~ 4.15s 活跃，之后完全隐藏零性能开销！
    const active = t < 4.15;
    group.visible = active;
    if (!active) return;

    // 1. 0.05s ~ 1.25s 奇点星火缓缓点燃 -> 2.4s 冲顶引爆
    const seedFadeIn = smoothstep(0.12, 1.35, t);
    const seedFadeOut = 1.0 - smoothstep(2.45, 3.05, t);
    const seedVis = seedFadeIn * seedFadeOut;
    const seedPulse = 0.90 + 0.10 * Math.sin(t * 14.0);
    const seedSize = lerp(0.14, 1.55, smoothstep(0.12, 2.35, t)) * seedPulse;
    seedCore.visible = seedVis > 0.003;
    seedCore.scale.set(seedSize, seedSize, 1);
    seedCoreMat.opacity = seedVis;

    seedAura.visible = seedVis > 0.003;
    seedAura.scale.set(seedSize * 2.8, seedSize * 2.8, 1);
    seedAuraMat.opacity = seedVis * 0.42;

    // 水平撕裂虚空的细白变形光针（00:01.30 ~ 00:02.85）
    const needleVis = smoothstep(1.22, 1.75, t) * (1.0 - smoothstep(2.60, 3.15, t));
    splitNeedle.visible = needleVis > 0.003;
    if (splitNeedle.visible) {
      const w = lerp(2.2, 16.5, smoothstep(1.25, 2.55, t));
      const h = lerp(0.18, 0.55, smoothstep(1.9, 2.55, t));
      splitNeedle.scale.set(w, h, 1);
      splitNeedleMat.opacity = needleVis * 0.95;
    }

    // 2. 00:01.20 ~ 00:02.45 紫白分叉电弧闪电球（精准复刻 shot_6 & shot_7！）
    const boltVis = smoothstep(1.18, 1.55, t) * (1.0 - smoothstep(2.20, 2.55, t));
    boltLines.visible = boltVis > 0.004;
    plasmaGlowMesh.visible = boltVis > 0.004;
    if (boltLines.visible) {
      const boltRadius = lerp(0.32, 1.52, smoothstep(1.20, 2.25, t));
      updateLightningGeometry(t, boltRadius);
      boltMat.opacity = boltVis * 0.95;

      plasmaGlowMat.uniforms.uTime.value = t;
      plasmaGlowMat.uniforms.uOpacity.value = boltVis * 0.88;
      plasmaGlowMat.uniforms.uRadius.value = lerp(0.18, 0.62, smoothstep(1.20, 2.25, t));
    }

    // 3. 00:02.18 ~ 00:02.98 巨型放射毛刺星爆冲击波球（精准复刻 shot_8！）
    const shockVis = smoothstep(2.15, 2.42, t) * (1.0 - smoothstep(2.62, 2.98, t));
    shockwaveMesh.visible = shockVis > 0.004;
    if (shockwaveMesh.visible) {
      shockMat.uniforms.uTime.value = t;
      shockMat.uniforms.uProgress.value = smoothstep(2.15, 2.85, t);
      shockMat.uniforms.uOpacity.value = shockVis;
    }

    // 4. 00:02.52 ~ 00:03.42 360° 宇宙大爆炸高速径向粒子爆射（shot_9 爆射，shot_10 前利落退场凸显双水平冲击波！）
    const burstVis = smoothstep(2.50, 2.80, t) * (1.0 - smoothstep(3.02, 3.42, t));
    burstMesh.visible = burstVis > 0.004;
    if (burstMesh.visible) {
      burstMat.uniforms.uProgress.value = clamp((t - 2.48) / 0.95, 0.02, 1.6);
      burstMat.uniforms.uOpacity.value = burstVis;
    }
  }

  function onResize(width, height) {
    burstMat.uniforms.uAspect.value = width / Math.max(height, 1);
  }

  return { group, update, onResize };
}
