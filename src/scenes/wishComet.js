import * as THREE from 'three';
import { clamp, lerp } from '../timeline.js';

/**
 * 独创「超新星许愿彗星 + 守护星灯 + 深空流星雨 + 五重宇宙联动波纹」驱动引擎：
 * - 点击夜空任意点（或点击 ✦ 许愿），在 3D 空间放飞一颗拖曳丝光彗尾与 260 颗碎星尾迹的许愿彗星
 * - 彗星划出优雅揽月弧线精准落入树顶星云天球 (0, 6.72, 0)，瞬间触发五重联动：
 *   1. 天球超新星脉动 + 360° 扩散星环冲击波
 *   2. 自树顶向下流淌过七重水晶树冠的流金能量浪潮 (treeWaveY)
 *   3. 树底 34,000 颗银河星毯的双层引力波涟漪 (floorRippleR)
 *   4. 深空背景划落双子流星
 *   5. 留下一颗永久环绕神树起舞的守护许愿星灯（最多 24 颗）
 */
export function createWishComet({ starTex, glintTex, streakTex }) {
  const group = new THREE.Group();
  const ORB_TARGET = new THREE.Vector3(0, 7.31, 0);

  const tintColor = new THREE.Color('#fde68a');
  const wishCount = { value: 0 };

  // ===== 1. 活跃飞行中的许愿彗星（升级为面向镜头 3D 体积锥形发光彗尾丝带 + 120 颗碎星尾迹！） =====
  const activeComets = [];
  const MAX_COMETS = 6;
  const TRAIL_SEGS = 48;

  function createCometSlot() {
    const slotGroup = new THREE.Group();
    slotGroup.visible = false;

    const headCoreMat = new THREE.SpriteMaterial({
      map: starTex,
      color: new THREE.Color('#ffffff'),
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const headCore = new THREE.Sprite(headCoreMat);
    headCore.scale.set(0.82, 0.82, 1);
    headCore.renderOrder = 14;

    const headGlintMat = new THREE.SpriteMaterial({
      map: glintTex,
      color: tintColor.clone(),
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const headGlint = new THREE.Sprite(headGlintMat);
    headGlint.scale.set(1.55, 1.55, 1);
    headGlint.renderOrder = 15;

    // 面向相机的 3D 体积锥形发光丝带彗尾（彻底告别 WebGL 1px 细线，炽白核心 + 流光棱镜羽化拖尾！）
    const vertCount = (TRAIL_SEGS + 1) * 2;
    const trailPos = new Float32Array(vertCount * 3);
    const trailUvs = new Float32Array(vertCount * 2);
    const trailIdx = new Uint16Array(TRAIL_SEGS * 6);
    for (let i = 0; i <= TRAIL_SEGS; i++) {
      const f = i / TRAIL_SEGS;
      trailUvs[i * 4] = f;
      trailUvs[i * 4 + 1] = 0.0;
      trailUvs[i * 4 + 2] = f;
      trailUvs[i * 4 + 3] = 1.0;
    }
    for (let i = 0; i < TRAIL_SEGS; i++) {
      const a = i * 2;
      const o = i * 6;
      trailIdx[o] = a;
      trailIdx[o + 1] = a + 1;
      trailIdx[o + 2] = a + 2;
      trailIdx[o + 3] = a + 1;
      trailIdx[o + 4] = a + 3;
      trailIdx[o + 5] = a + 2;
    }
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setIndex(new THREE.BufferAttribute(trailIdx, 1));
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
    trailGeo.setAttribute('uv', new THREE.BufferAttribute(trailUvs, 2));

    const trailMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: tintColor.clone() },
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
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          if (uOpacity <= 0.004) discard;
          float f = vUv.x; // 0 = 彗头，1 = 彗尾末梢
          float crossD = abs(vUv.y - 0.5) * 2.0;
          float spine = exp(-crossD * crossD * 22.0);
          float glow = exp(-crossD * crossD * 3.8);
          float along = pow(max(0.0, 1.0 - f), 1.65) * smoothstep(0.0, 0.04, f + 0.02);
          float shimmer = 0.82 + 0.18 * sin(f * 26.0 - uTime * 16.0);
          vec3 prismEdge = mix(uColor, vec3(0.68, 0.82, 1.0), f * 0.45);
          vec3 col = mix(prismEdge, vec3(1.0, 0.99, 0.96), clamp(spine * 1.15 * (1.0 - f * 0.45), 0.0, 1.0));
          float alpha = (spine * 0.95 + glow * 0.45) * along * shimmer * uOpacity;
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(col * (1.28 + spine * 0.72), clamp(alpha, 0.0, 1.0));
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const trailRibbon = new THREE.Mesh(trailGeo, trailMat);
    trailRibbon.frustumCulled = false;
    trailRibbon.renderOrder = 13;

    // 彗尾散落微星尘（120 颗/彗星）
    const wakeCount = 120;
    const wakePos = new Float32Array(wakeCount * 3);
    const wakeSeed = new Float32Array(wakeCount * 3);
    const wakeGeo = new THREE.BufferGeometry();
    wakeGeo.setAttribute('position', new THREE.BufferAttribute(wakePos, 3));
    wakeGeo.setAttribute('aSeed', new THREE.BufferAttribute(wakeSeed, 3));
    const wakeMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: tintColor.clone() },
        uOpacity: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
        uMap: { value: starTex },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aSeed;
        uniform float uPixelRatio;
        varying float vAlpha;
        void main() {
          vAlpha = aSeed.y;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSeed.x * uPixelRatio * (34.0 / max(-mvPosition.z, 1.0)), 1.0, 14.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform vec3 uColor;
        uniform float uOpacity;
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.005 || uOpacity <= 0.005) discard;
          vec4 tex = texture2D(uMap, gl_PointCoord);
          if (tex.a < 0.015) discard;
          vec3 col = mix(uColor, vec3(1.0), tex.r * 0.65);
          gl_FragColor = vec4(col * 1.25, tex.a * vAlpha * uOpacity);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const wakePoints = new THREE.Points(wakeGeo, wakeMat);
    wakePoints.frustumCulled = false;
    wakePoints.renderOrder = 13;

    slotGroup.add(trailRibbon, wakePoints, headCore, headGlint);
    group.add(slotGroup);

    return {
      group: slotGroup,
      headCore,
      headGlint,
      headGlintMat,
      trailGeo,
      trailPos,
      trailMat,
      wakeGeo,
      wakePos,
      wakeSeed,
      wakeMat,
      wakeCount,
      active: false,
      elapsed: 0,
      duration: 1.05,
      p0: new THREE.Vector3(),
      p1: new THREE.Vector3(),
      p2: new THREE.Vector3(),
      p3: ORB_TARGET.clone(),
      impacted: false,
      onImpact: null,
    };
  }

  for (let i = 0; i < MAX_COMETS; i++) {
    activeComets.push(createCometSlot());
  }

  // ===== 2. 击中天球时爆发的 3D 扩散冲击光环（在 y = 6.72 处向四周盛放） =====
  const impactRingGeo = new THREE.RingGeometry(0.45, 0.65, 96, 1);
  const impactRingMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: tintColor.clone() },
      uOpacity: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vPos;
      void main() {
        vPos = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vPos;
      void main() {
        if (uOpacity <= 0.004) discard;
        float r = length(vPos);
        float a = atan(vPos.y, vPos.x);
        float d = (r - 0.55) / 0.10;
        float core = exp(-d * d * 16.0);
        float aura = exp(-d * d * 4.5) * 0.34;
        float sparkle = 0.88 + 0.12 * sin(a * 6.0);
        vec3 col = mix(uColor, vec3(1.0), core * 0.78);
        gl_FragColor = vec4(col * 1.38, (core + aura) * sparkle * uOpacity);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const impactRing = new THREE.Mesh(impactRingGeo, impactRingMat);
  impactRing.position.copy(ORB_TARGET);
  impactRing.visible = false;
  impactRing.renderOrder = 12;
  group.add(impactRing);

  // ===== 3. 永久环绕神树的守护许愿星灯（最多 24 颗，每许一个愿点亮一颗！） =====
  const MAX_LANTERNS = 24;
  const lanterns = [];
  for (let i = 0; i < MAX_LANTERNS; i++) {
    const coreMat = new THREE.SpriteMaterial({
      map: glintTex,
      color: tintColor.clone(),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(coreMat);
    sp.visible = false;
    sp.renderOrder = 11;
    group.add(sp);
    lanterns.push({
      sprite: sp,
      mat: coreMat,
      active: false,
      bornAt: 0,
      angle0: (i / MAX_LANTERNS) * Math.PI * 2 + (i % 3) * 0.4,
      speed: 0.18 + (i % 5) * 0.045,
      height: 1.2 + ((i * 1.37) % 4.9),
      radius: 1.85 + ((i * 0.73) % 2.9),
      phase: i * 1.9,
    });
  }

  // ===== 4. 4.0 升级：16 通道电影级漫天流星雨盛典（支持一键触发 12 连发彩钻流星雨 + 许愿联动！） =====
  const MAX_METEORS = 16;
  const meteors = [];
  for (let i = 0; i < MAX_METEORS; i++) {
    const mat = new THREE.SpriteMaterial({
      map: streakTex,
      color: new THREE.Color('#eef6ff'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    sp.visible = false;
    sp.renderOrder = 2;
    group.add(sp);
    meteors.push({
      sprite: sp,
      mat,
      active: false,
      elapsed: 0,
      duration: 0.95,
      start: new THREE.Vector3(),
      end: new THREE.Vector3(),
    });
  }

  let nextAmbientMeteorT = 17.5;

  function spawnMeteor(delayOffset = 0, isWarm = false) {
    const slot = meteors.find((m) => !m.active) || meteors[0];
    slot.active = true;
    slot.elapsed = -delayOffset;
    slot.duration = 0.85 + Math.random() * 0.35;
    const fromRight = Math.random() < 0.7;
    const sx = (fromRight ? 1 : -1) * (6.0 + Math.random() * 11.0);
    const sy = 6.2 + Math.random() * 5.8;
    const sz = -14.0 - Math.random() * 8.0;
    slot.start.set(sx, sy, sz);
    slot.end.set(sx + (fromRight ? -1 : 1) * (10.5 + Math.random() * 5.5), sy - (4.2 + Math.random() * 2.5), sz);
    slot.mat.color.copy(isWarm ? tintColor : new THREE.Color('#e0f2fe'));
    slot.mat.rotation = Math.atan2(slot.end.y - slot.start.y, slot.end.x - slot.start.x);
    slot.sprite.visible = false;
  }

  // ===== 5. 2.0 升级：3D 光标微光星尘拖尾（200 颗环形缓冲微粒，轻移鼠标化作极细腻仙女霜尘！） =====
  const CURSOR_SPARK_COUNT = 200;
  const csPos = new Float32Array(CURSOR_SPARK_COUNT * 3);
  const csVel = new Float32Array(CURSOR_SPARK_COUNT * 3);
  const csLife = new Float32Array(CURSOR_SPARK_COUNT * 3); // x: age, y: maxAge, z: size
  for (let i = 0; i < CURSOR_SPARK_COUNT; i++) {
    csLife[i * 3] = 99.0;
    csLife[i * 3 + 1] = 1.0;
    csLife[i * 3 + 2] = 0.0;
  }
  const csGeo = new THREE.BufferGeometry();
  csGeo.setAttribute('position', new THREE.BufferAttribute(csPos, 3));
  csGeo.setAttribute('aLife', new THREE.BufferAttribute(csLife, 3));
  const csMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: tintColor.clone() },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
      uMap: { value: starTex },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aLife;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        float norm = aLife.x / max(aLife.y, 0.01);
        if (norm >= 1.0 || aLife.z <= 0.001) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          vAlpha = 0.0;
          return;
        }
        vAlpha = smoothstep(0.0, 0.14, norm) * pow(1.0 - norm, 1.65) * 0.82;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aLife.z * (1.0 - norm * 0.45) * uPixelRatio * (30.0 / max(-mvPosition.z, 1.0)), 1.0, 11.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uColor;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.005) discard;
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.015) discard;
        vec3 col = mix(uColor, vec3(1.0), tex.r * 0.72);
        gl_FragColor = vec4(col * 1.25, tex.a * vAlpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cursorSparks = new THREE.Points(csGeo, csMat);
  cursorSparks.frustumCulled = false;
  cursorSparks.renderOrder = 14;
  group.add(cursorSparks);
  let csCursor = 0;
  let csHasLive = false;

  // ===== 6. 2.0 升级：长按蓄力超新星奇点（按住夜空 0.35s+ 凝聚星光核心，松手释放双螺旋皇家超新星许愿！） =====
  const chargeCoreMat = new THREE.SpriteMaterial({
    map: glintTex,
    color: tintColor.clone(),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const chargeCore = new THREE.Sprite(chargeCoreMat);
  chargeCore.visible = false;
  chargeCore.renderOrder = 15;
  group.add(chargeCore);

  // 五重联动能量状态
  let impactClock = 99.0;
  let impactActive = false;
  let impactPower = 1.0;

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hitPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.6);
  const hitWorld = new THREE.Vector3();

  function evalCubic(p0, p1, p2, p3, u, target) {
    const inv = 1.0 - u;
    const b0 = inv * inv * inv;
    const b1 = 3.0 * inv * inv * u;
    const b2 = 3.0 * inv * u * u;
    const b3 = u * u * u;
    target.set(
      b0 * p0.x + b1 * p1.x + b2 * p2.x + b3 * p3.x,
      b0 * p0.y + b1 * p1.y + b2 * p2.y + b3 * p3.y,
      b0 * p0.z + b1 * p1.z + b2 * p2.z + b3 * p3.z
    );
    return target;
  }

  function launchFromWorld(startPos, onImpact = null, opts = {}) {
    const slot = activeComets.find((c) => !c.active) || activeComets[0];
    slot.active = true;
    slot.elapsed = 0;
    slot.duration = opts.duration || 1.05;
    slot.impacted = false;
    slot.onImpact = onImpact;
    slot.isGrand = Boolean(opts.isGrand);

    slot.p0.copy(startPos);
    const sideSign = opts.sideSign || (startPos.x >= 0 ? 1 : -1);
    const arcBoost = opts.isGrand ? 1.55 : 1.0;
    slot.p1.set(
      startPos.x * 0.90 + sideSign * 1.45 * arcBoost,
      Math.max(startPos.y + 1.85, 3.85),
      startPos.z + 1.65 * arcBoost
    );
    slot.p2.set(sideSign * 1.25 * arcBoost, 8.25, 1.45);
    slot.p3.copy(ORB_TARGET);

    // 初始化体积丝带全部在起点
    for (let i = 0; i <= TRAIL_SEGS; i++) {
      const o = i * 6;
      slot.trailPos[o] = startPos.x;
      slot.trailPos[o + 1] = startPos.y;
      slot.trailPos[o + 2] = startPos.z;
      slot.trailPos[o + 3] = startPos.x;
      slot.trailPos[o + 4] = startPos.y;
      slot.trailPos[o + 5] = startPos.z;
    }
    for (let i = 0; i < slot.wakeCount; i++) {
      slot.wakeSeed[i * 3] = 0.45 + Math.random() * 1.25;
      slot.wakeSeed[i * 3 + 1] = 0.0;
      slot.wakeSeed[i * 3 + 2] = Math.random();
    }
    slot.group.visible = true;
    slot.headGlintMat.color.copy(tintColor);
    slot.trailMat.uniforms.uColor.value.copy(tintColor);
    slot.wakeMat.uniforms.uColor.value.copy(tintColor);
  }

  function projectClientToWorld(clientX, clientY, camera, out) {
    ndc.x = (clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    ndc.y = -(clientY / Math.max(window.innerHeight, 1)) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    hitPlane.setFromNormalAndCoplanarPoint(camDir.negate(), new THREE.Vector3(0, 3.2, 0));
    if (!raycaster.ray.intersectPlane(hitPlane, out)) {
      out.set(ndc.x * 4.2, 3.2 + ndc.y * 2.8, 1.2);
    }
    out.x = clamp(out.x, -6.4, 6.4);
    out.y = clamp(out.y, 0.45, 7.8);
    out.z = clamp(out.z, -5.5, 5.5);
    return out;
  }

  function launchFromClient(clientX, clientY, camera, onImpact = null) {
    projectClientToWorld(clientX, clientY, camera, hitWorld);
    launchFromWorld(hitWorld, onImpact);
  }

  function launchGrandFromClient(clientX, clientY, camera, onImpact = null) {
    projectClientToWorld(clientX, clientY, camera, hitWorld);
    const pA = hitWorld.clone();
    const pB = hitWorld.clone();
    // 释放左右双螺旋皇家超新星双子彗星，交错飞吻树顶星云天球！
    launchFromWorld(pA, onImpact, { sideSign: 1, duration: 1.12, isGrand: true });
    launchFromWorld(pB, null, { sideSign: -1, duration: 1.18, isGrand: true });
    // 同时爆发一团璀璨微星烟花
    for (let i = 0; i < 18; i++) {
      const idx = csCursor;
      csCursor = (csCursor + 1) % CURSOR_SPARK_COUNT;
      const ang = (i / 18) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 0.7 + Math.random() * 1.4;
      csPos[idx * 3] = hitWorld.x;
      csPos[idx * 3 + 1] = hitWorld.y;
      csPos[idx * 3 + 2] = hitWorld.z;
      csVel[idx * 3] = Math.cos(ang) * spd;
      csVel[idx * 3 + 1] = Math.sin(ang) * spd + 0.35;
      csVel[idx * 3 + 2] = (Math.random() - 0.5) * 0.8;
      csLife[idx * 3] = 0.0;
      csLife[idx * 3 + 1] = 0.75 + Math.random() * 0.45;
      csLife[idx * 3 + 2] = 0.75 + Math.random() * 0.85;
    }
    csHasLive = true;
  }

  function emitCursorStar(clientX, clientY, camera, burst = 2) {
    if (!camera) return;
    projectClientToWorld(clientX, clientY, camera, hitWorld);
    for (let i = 0; i < burst; i++) {
      const idx = csCursor;
      csCursor = (csCursor + 1) % CURSOR_SPARK_COUNT;
      csPos[idx * 3] = hitWorld.x + (Math.random() - 0.5) * 0.14;
      csPos[idx * 3 + 1] = hitWorld.y + (Math.random() - 0.5) * 0.14;
      csPos[idx * 3 + 2] = hitWorld.z + (Math.random() - 0.5) * 0.14;
      csVel[idx * 3] = (Math.random() - 0.5) * 0.24;
      csVel[idx * 3 + 1] = 0.18 + Math.random() * 0.28;
      csVel[idx * 3 + 2] = (Math.random() - 0.5) * 0.18;
      csLife[idx * 3] = 0.0;
      csLife[idx * 3 + 1] = 0.65 + Math.random() * 0.45;
      csLife[idx * 3 + 2] = 0.38 + Math.random() * 0.62;
    }
    csHasLive = true;
  }

  function setChargeState(active, clientX, clientY, camera, charge01 = 0) {
    if (!active || charge01 <= 0.04 || !camera) {
      chargeCore.visible = false;
      return;
    }
    projectClientToWorld(clientX, clientY, camera, hitWorld);
    chargeCore.visible = true;
    chargeCore.position.copy(hitWorld);
    const s = lerp(0.45, 2.15, charge01);
    chargeCore.scale.set(s, s, 1);
    chargeCoreMat.opacity = clamp(charge01 * 0.95, 0, 0.98);
    chargeCoreMat.rotation = charge01 * 4.5;
    // 蓄力时向指尖微吸星尘
    if (Math.random() < 0.55) {
      const idx = csCursor;
      csCursor = (csCursor + 1) % CURSOR_SPARK_COUNT;
      const ang = Math.random() * Math.PI * 2;
      const dist = 0.45 + Math.random() * 0.55;
      csPos[idx * 3] = hitWorld.x + Math.cos(ang) * dist;
      csPos[idx * 3 + 1] = hitWorld.y + Math.sin(ang) * dist;
      csPos[idx * 3 + 2] = hitWorld.z;
      csVel[idx * 3] = -Math.cos(ang) * dist * 2.2;
      csVel[idx * 3 + 1] = -Math.sin(ang) * dist * 2.2;
      csVel[idx * 3 + 2] = 0;
      csLife[idx * 3] = 0.0;
      csLife[idx * 3 + 1] = 0.42;
      csLife[idx * 3 + 2] = 0.45 + charge01 * 0.6;
      csHasLive = true;
    }
  }

  function launchScenic(onImpact = null) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const p = new THREE.Vector3(
      side * (3.8 + Math.random() * 2.0),
      1.6 + Math.random() * 2.8,
      1.5 + Math.random() * 1.8
    );
    launchFromWorld(p, onImpact);
  }

  // 4.0 跨代魔法：一键触发「漫天星河流星雨盛典」（12 道彩钻流星交错划破天穹 + 双螺旋皇家超新星齐发！）
  function launchMeteorShower(onImpact = null) {
    const showerPalette = ['#fde68a', '#7dd3fc', '#f9a8d4', '#c4b5fd', '#ffffff', '#5eead4'];
    for (let i = 0; i < 12; i++) {
      const slot = meteors[i % MAX_METEORS];
      slot.active = true;
      slot.elapsed = -(i * 0.16 + Math.random() * 0.08);
      slot.duration = 0.85 + Math.random() * 0.45;
      const fromRight = i % 3 !== 0;
      const sx = (fromRight ? 1 : -1) * (5.5 + Math.random() * 12.0);
      const sy = 4.6 + Math.random() * 7.6;
      const sz = -10.0 - Math.random() * 10.0;
      slot.start.set(sx, sy, sz);
      slot.end.set(
        sx + (fromRight ? -1 : 1) * (12.0 + Math.random() * 7.0),
        sy - (4.0 + Math.random() * 3.6),
        sz
      );
      slot.mat.color.set(showerPalette[i % showerPalette.length]);
      slot.mat.rotation = Math.atan2(slot.end.y - slot.start.y, slot.end.x - slot.start.x);
      slot.sprite.visible = false;
    }
    // 同步左右双翼起飞双螺旋超新星许愿彗星，引爆全树流金瀑布 + 星镜湖三重引力涟漪！
    launchFromWorld(new THREE.Vector3(-4.4, 2.2, 2.2), onImpact, { sideSign: -1, duration: 1.05, isGrand: true });
    launchFromWorld(new THREE.Vector3(4.2, 2.6, 2.0), null, { sideSign: 1, duration: 1.15, isGrand: true });
  }

  function setTintColor(col) {
    tintColor.copy(col);
    impactRingMat.uniforms.uColor.value.copy(col);
    csMat.uniforms.uColor.value.copy(col);
    chargeCoreMat.color.copy(col);
    for (const l of lanterns) {
      if (l.active) l.mat.color.copy(col);
    }
  }

  const tmpPos = new THREE.Vector3();
  const tmpNext = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  const tmpToCam = new THREE.Vector3();
  const tmpSide = new THREE.Vector3();
  const camFallback = new THREE.Vector3(0, 2, 10);

  function update(dt, t, camera) {
    const camPos = camera ? camera.position : camFallback;
    // 1. 更新飞行中的许愿彗星
    for (const c of activeComets) {
      if (!c.active) continue;
      c.elapsed += dt;
      const u = clamp(c.elapsed / c.duration, 0, 1);
      // 略带加速俯冲入球感
      const eased = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;

      evalCubic(c.p0, c.p1, c.p2, c.p3, eased, tmpPos);
      c.headCore.position.copy(tmpPos);
      c.headGlint.position.copy(tmpPos);

      const fadeHead = u < 0.92 ? 1.0 : (1.0 - u) / 0.08;
      c.headCore.material.opacity = fadeHead;
      c.headGlintMat.opacity = fadeHead * (0.85 + 0.15 * Math.sin(t * 28.0));
      c.headGlint.scale.setScalar((1.28 + 0.28 * Math.sin(t * 24.0)) * (0.7 + fadeHead * 0.45));

      // 更新面向相机的 3D 体积锥形发光彗尾丝带
      const tailSpan = 0.30;
      for (let i = 0; i <= TRAIL_SEGS; i++) {
        const f = i / TRAIL_SEGS;
        const sampleU = clamp(eased - f * tailSpan, 0, 1);
        const sampleU2 = clamp(sampleU - 0.008, 0, 1);
        evalCubic(c.p0, c.p1, c.p2, c.p3, sampleU, tmpPos);
        evalCubic(c.p0, c.p1, c.p2, c.p3, sampleU2, tmpNext);
        tmpTan.subVectors(tmpPos, tmpNext);
        if (tmpTan.lengthSq() < 1e-6) {
          tmpTan.subVectors(c.p3, c.p0);
        }
        tmpTan.normalize();
        tmpToCam.subVectors(camPos, tmpPos).normalize();
        tmpSide.crossVectors(tmpTan, tmpToCam);
        if (tmpSide.lengthSq() < 1e-6) tmpSide.set(0, 1, 0);
        else tmpSide.normalize();

        // 彗头 0.22u 炽光宽幅 -> 彗尾优雅渐细至 0.015u 针尖
        const halfW = lerp(0.22, 0.014, Math.pow(f, 0.72)) * (0.35 + 0.65 * fadeHead);
        const o = i * 6;
        c.trailPos[o] = tmpPos.x - tmpSide.x * halfW;
        c.trailPos[o + 1] = tmpPos.y - tmpSide.y * halfW;
        c.trailPos[o + 2] = tmpPos.z - tmpSide.z * halfW;
        c.trailPos[o + 3] = tmpPos.x + tmpSide.x * halfW;
        c.trailPos[o + 4] = tmpPos.y + tmpSide.y * halfW;
        c.trailPos[o + 5] = tmpPos.z + tmpSide.z * halfW;
      }
      c.trailGeo.attributes.position.needsUpdate = true;
      c.trailMat.uniforms.uTime.value = t;
      c.trailMat.uniforms.uOpacity.value = fadeHead * 0.96;

      // 更新尾迹微星尘
      for (let i = 0; i < c.wakeCount; i++) {
        const frac = i / c.wakeCount;
        const sampleU = clamp(eased - frac * 0.34, 0, 1);
        evalCubic(c.p0, c.p1, c.p2, c.p3, sampleU, tmpPos);
        const jitter = frac * 0.45;
        const seed = c.wakeSeed[i * 3 + 2] * 6.283;
        c.wakePos[i * 3] = tmpPos.x + Math.cos(seed + t * 2.5) * jitter;
        c.wakePos[i * 3 + 1] = tmpPos.y + Math.sin(seed * 1.7 + t * 2.2) * jitter - frac * 0.16;
        c.wakePos[i * 3 + 2] = tmpPos.z + Math.sin(seed + t * 1.8) * jitter;
        c.wakeSeed[i * 3 + 1] = Math.pow(1.0 - frac, 1.5) * (0.55 + 0.45 * Math.sin(t * 14.0 + seed));
      }
      c.wakeGeo.attributes.position.needsUpdate = true;
      c.wakeGeo.attributes.aSeed.needsUpdate = true;
      c.wakeMat.uniforms.uOpacity.value = fadeHead;

      // 精准落入树顶星云天球，引爆五重宇宙联动！
      if (u >= 0.96 && !c.impacted) {
        c.impacted = true;
        impactActive = true;
        impactClock = 0.0;
        impactPower = c.isGrand ? 1.45 : 1.0;
        wishCount.value++;

        // 点亮一颗新的永久环绕守护许愿星灯
        const lantern = lanterns[(wishCount.value - 1) % MAX_LANTERNS];
        lantern.active = true;
        lantern.bornAt = t;
        lantern.mat.color.copy(tintColor);
        lantern.sprite.visible = true;

        // 划落双子流星（长按双螺旋超新星许愿更触发四连流星雨！）
        spawnMeteor(0.0, true);
        spawnMeteor(0.24, false);
        if (c.isGrand) {
          spawnMeteor(0.46, true);
          spawnMeteor(0.72, false);
        }

        if (typeof c.onImpact === 'function') {
          c.onImpact(wishCount.value, c.isGrand);
        }
      }

      if (u >= 1.0) {
        c.active = false;
        c.group.visible = false;
      }
    }

    // 2. 计算五重宇宙联动实时参数
    let orbImpact = 0;
    let treeWaveY = 9.0;
    let treeWaveStrength = 0;
    let floorRippleR = 0;
    let floorRippleStrength = 0;

    if (impactActive) {
      impactClock += dt;
      // 天球脉动 & 3D 冲击波光环（0.0s ~ 1.45s）
      const ringP = clamp(impactClock / 1.35, 0, 1);
      orbImpact = Math.exp(-impactClock * 2.3) * clamp(impactClock / 0.08, 0, 1) * impactPower;
      impactRing.visible = ringP < 1.0;
      if (impactRing.visible && camera) {
        impactRing.quaternion.copy(camera.quaternion);
        const rs = lerp(0.95, 5.2 * Math.min(impactPower, 1.28), 1.0 - Math.pow(1.0 - ringP, 2.5));
        impactRing.scale.setScalar(rs);
        impactRingMat.uniforms.uOpacity.value = Math.pow(1.0 - ringP, 1.8) * 0.95;
      }

      // 树冠自顶向下流金瀑布能量波（0.05s ~ 1.55s，从 y = 6.9 滑落至 y = -0.3）
      const treeP = clamp((impactClock - 0.04) / 1.42, 0, 1);
      if (treeP > 0 && treeP < 1) {
        treeWaveY = lerp(6.95, -0.35, treeP);
        treeWaveStrength = Math.sin(treeP * Math.PI) * 1.15 * Math.min(impactPower, 1.32);
      }

      // 树底 34,000 颗银河星毯双层引力波涟漪（1.05s ~ 3.05s，从 r = 0 扩散至 r = 9.4）
      const floorP = clamp((impactClock - 0.95) / 1.95, 0, 1);
      if (floorP > 0 && floorP < 1) {
        floorRippleR = lerp(0.2, 9.4, Math.pow(floorP, 0.85));
        floorRippleStrength = Math.sin(floorP * Math.PI) * (1.0 - floorP * 0.35) * Math.min(impactPower, 1.35);
      }

      if (impactClock > 3.2) {
        impactActive = false;
        impactRing.visible = false;
      }
    }

    // 3. 更新永久环绕神树的守护许愿星灯
    for (const l of lanterns) {
      if (!l.active) continue;
      const age = Math.max(0, t - l.bornAt);
      const fadeIn = clamp(age / 0.8, 0, 1);
      const a = l.angle0 + t * l.speed;
      const y = l.height + Math.sin(t * 1.4 + l.phase) * 0.22;
      const r = l.radius * (0.94 + 0.06 * Math.sin(t * 0.8 + l.phase));
      l.sprite.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      const tw = 0.62 + 0.38 * Math.sin(t * 3.8 + l.phase);
      l.sprite.scale.setScalar(lerp(0.22, 0.42, tw) * fadeIn);
      l.mat.opacity = tw * fadeIn * 0.86;
    }

    // 4. 定格观赏后每 7~11 秒偶发一颗极细自然深空流星
    if (t >= nextAmbientMeteorT) {
      spawnMeteor(0, false);
      nextAmbientMeteorT = t + 7.5 + Math.random() * 4.5;
    }

    for (const m of meteors) {
      if (!m.active) continue;
      m.elapsed += dt;
      if (m.elapsed < 0) {
        m.sprite.visible = false;
        continue;
      }
      const p = clamp(m.elapsed / m.duration, 0, 1);
      if (p >= 1.0) {
        m.active = false;
        m.sprite.visible = false;
        continue;
      }
      m.sprite.visible = true;
      m.sprite.position.lerpVectors(m.start, m.end, p);
      const env = Math.sin(p * Math.PI);
      m.sprite.scale.set(lerp(1.4, 4.6, env), 0.14, 1);
      m.mat.opacity = env * 0.85;
    }

    // 5. 更新 3D 光标星尘拖尾
    if (csHasLive) {
      let anyAlive = false;
      for (let i = 0; i < CURSOR_SPARK_COUNT; i++) {
        const age = csLife[i * 3];
        const maxAge = csLife[i * 3 + 1];
        if (age < maxAge) {
          csLife[i * 3] = age + dt;
          csPos[i * 3] += csVel[i * 3] * dt;
          csPos[i * 3 + 1] += csVel[i * 3 + 1] * dt;
          csPos[i * 3 + 2] += csVel[i * 3 + 2] * dt;
          csVel[i * 3] *= 0.97;
          csVel[i * 3 + 1] *= 0.97;
          if (age + dt < maxAge) anyAlive = true;
        }
      }
      csHasLive = anyAlive;
      csGeo.attributes.position.needsUpdate = true;
      csGeo.attributes.aLife.needsUpdate = true;
    }

    return {
      orbImpact,
      treeWaveY,
      treeWaveStrength,
      floorRippleR,
      floorRippleStrength,
    };
  }

  function clearLanterns() {
    wishCount.value = 0;
    impactActive = false;
    impactRing.visible = false;
    for (const l of lanterns) {
      l.active = false;
      l.sprite.visible = false;
    }
    for (const c of activeComets) {
      c.active = false;
      c.group.visible = false;
    }
  }

  function onResize() {
    const pr = Math.min(window.devicePixelRatio, 1.5);
    csMat.uniforms.uPixelRatio.value = pr;
    for (const c of activeComets) {
      c.wakeMat.uniforms.uPixelRatio.value = pr;
    }
  }

  return {
    group,
    launchFromClient,
    launchGrandFromClient,
    launchScenic,
    launchMeteorShower,
    emitCursorStar,
    setChargeState,
    setTintColor,
    clearLanterns,
    getWishCount: () => wishCount.value,
    update,
    onResize,
  };
}
