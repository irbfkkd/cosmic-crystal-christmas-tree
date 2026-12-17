import * as THREE from 'three';
import { CONFIG, THEMES } from '../config.js';
import { clamp, createRNG, smoothstep } from '../timeline.js';

/**
 * 深空背景层：
 * 1. 斜贯左下至右上的璀璨银河星尘带（1:1 复刻原片 00:00 与 00:10 背景斜向银河）
 * 2. 4,200 颗支持动态径向曲速拉丝（Warp Streak）的 3D 深空繁星（还原 00:00 与 00:04 冲刺星轨）
 * 3. 双子许愿流星（终章与点击许愿时划破银河）
 */
export function createMilkyWaySky({ glowTex, glintTex, nebulaTex }) {
  const group = new THREE.Group();
  const rand = createRNG(20261201);
  const scale = CONFIG.particleScale;

  // ===== 1. 斜贯天幕的银河星云尘埃带 + 14,000 颗银河微星 =====
  const milkyWayGroup = new THREE.Group();
  // 原片 00:10 中银河从左下方约 -36° 斜穿至右上方
  milkyWayGroup.position.set(0, 3.6, -28);
  milkyWayGroup.rotation.z = 0.62;
  group.add(milkyWayGroup);

  const cloudCount = 34;
  const cloudSprites = [];
  for (let i = 0; i < cloudCount; i++) {
    const u = (i / (cloudCount - 1) - 0.5) * 2.0; // -1 ~ 1
    const mat = new THREE.SpriteMaterial({
      map: nebulaTex,
      color: new THREE.Color(),
      transparent: true,
      opacity: (0.11 + rand() * 0.11) * (1.0 - Math.abs(u) * 0.45),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    const x = u * 34.0 + (rand() - 0.5) * 3.5;
    const y = Math.sin(u * 2.8) * 1.3 + (rand() - 0.5) * 2.6;
    const z = (rand() - 0.5) * 4.0;
    const s = 9.5 + rand() * 11.0;
    sp.position.set(x, y, z);
    sp.scale.set(s * 1.45, s * 0.82, 1);
    milkyWayGroup.add(sp);
    cloudSprites.push({ sprite: sp, tintMix: rand(), baseOpacity: mat.opacity });
  }

  // 银河密集微星带
  const mwStarCount = Math.round(13500 * scale);
  const mwPositions = new Float32Array(mwStarCount * 3);
  const mwColors = new Float32Array(mwStarCount * 3);
  const mwSeeds = new Float32Array(mwStarCount * 3); // size, twinkleSpeed, colorRole

  for (let i = 0; i < mwStarCount; i++) {
    const u = (rand() - 0.5) * 2.2;
    // 高斯式集中于银河中轴，两侧渐稀
    const spread = (rand() + rand() + rand() - 1.5) * 3.8 * (0.65 + Math.abs(u) * 0.45);
    const x = u * 36.0;
    const y = Math.sin(u * 2.4) * 1.1 + spread;
    const z = (rand() - 0.5) * 6.0;

    mwPositions[i * 3] = x;
    mwPositions[i * 3 + 1] = y;
    mwPositions[i * 3 + 2] = z;

    mwSeeds[i * 3] = 0.35 + Math.pow(rand(), 3.0) * 1.85;
    mwSeeds[i * 3 + 1] = 0.8 + rand() * 3.5;
    mwSeeds[i * 3 + 2] = rand();
  }

  const mwGeo = new THREE.BufferGeometry();
  mwGeo.setAttribute('position', new THREE.BufferAttribute(mwPositions, 3));
  mwGeo.setAttribute('color', new THREE.BufferAttribute(mwColors, 3));
  mwGeo.setAttribute('aSeed', new THREE.BufferAttribute(mwSeeds, 3));

  const mwMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uMap: { value: glowTex },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aSeed;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uTime;
      uniform float uPixelRatio;

      void main() {
        vColor = color;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float tw = 0.62 + 0.38 * sin(uTime * aSeed.y + aSeed.z * 31.4);
        vAlpha = tw;
        gl_PointSize = aSeed.x * uPixelRatio * (52.0 / max(-mvPosition.z, 1.0));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.01) discard;
        gl_FragColor = vec4(vColor * (0.75 + tex.r * 0.65), tex.a * vAlpha * 0.88);
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const mwStars = new THREE.Points(mwGeo, mwMat);
  milkyWayGroup.add(mwStars);

  // ===== 2. 3D 径向曲速拉丝深空星空（Instanced 屏幕空间径向拉伸片元，无惧 Windows ANGLE 线宽限制） =====
  const warpStarCount = Math.round(3800 * scale);
  const quadGeo = new THREE.PlaneGeometry(1, 1);
  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = quadGeo.index;
  instGeo.attributes.position = quadGeo.attributes.position;
  instGeo.attributes.uv = quadGeo.attributes.uv;

  const starOrigins = new Float32Array(warpStarCount * 3);
  const starMeta = new Float32Array(warpStarCount * 3); // baseSize, phase, colorMix
  const starCols = new Float32Array(warpStarCount * 3);

  for (let i = 0; i < warpStarCount; i++) {
    // 环绕球壳分布，避开紧贴树心的区域
    const theta = rand() * Math.PI * 2;
    const u = rand() * 2 - 1;
    const phi = Math.acos(clamp(u, -1, 1));
    const r = 14.0 + rand() * 36.0;

    starOrigins[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starOrigins[i * 3 + 1] = r * Math.cos(phi) * 0.75 + 2.5;
    starOrigins[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) - 4.0;

    starMeta[i * 3] = 0.011 + Math.pow(rand(), 3.2) * 0.032;
    starMeta[i * 3 + 1] = rand() * Math.PI * 2;
    starMeta[i * 3 + 2] = rand();
  }

  instGeo.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(starOrigins, 3));
  instGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(starMeta, 3));
  instGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(starCols, 3));

  const warpStarMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uWarp: { value: 0 },
      uAspect: { value: window.innerWidth / Math.max(window.innerHeight, 1) },
      uMap: { value: glowTex },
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

        vec4 clipCenter = projectionMatrix * modelViewMatrix * vec4(aOrigin, 1.0);
        if (clipCenter.w <= 0.05) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          vAlpha = 0.0;
          return;
        }

        vec2 ndc = clipCenter.xy / clipCenter.w;
        vec2 radial = vec2(ndc.x * uAspect, ndc.y);
        float dist = length(radial);
        vec2 dir = dist > 0.001 ? radial / dist : vec2(0.0, 1.0);
        vec2 perp = vec2(-dir.y, dir.x);

        float twinkle = 0.55 + 0.45 * sin(uTime * (1.2 + aMeta.z * 2.4) + aMeta.y);
        float sizeNdc = aMeta.x / max(clipCenter.w * 0.18, 0.45);

        // 曲速冲刺时沿屏幕径向拉出精致纤细的星轨（00:00 地平线冲刺 & 00:04 拔地喷薄）
        float streakLen = sizeNdc * (1.0 + uWarp * (3.2 + dist * 7.5));
        float streakWid = sizeNdc * mix(1.0, 0.55, clamp(uWarp, 0.0, 1.0));

        vec2 localOffset = dir * (position.x * streakLen) + perp * (position.y * streakWid);
        localOffset.x /= uAspect;

        gl_Position = vec4(clipCenter.xy + localOffset * clipCenter.w, clipCenter.z, clipCenter.w);
        vAlpha = twinkle * mix(0.75, 0.88, clamp(uWarp, 0.0, 1.0));
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.01 || vAlpha <= 0.001) discard;
        gl_FragColor = vec4(vColor * (0.8 + tex.r * 0.7), tex.a * vAlpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const warpStars = new THREE.Mesh(instGeo, warpStarMat);
  warpStars.frustumCulled = false;
  group.add(warpStars);

  // 远景璀璨亮星十字微芒点缀
  const brightStarCount = 46;
  const brightSprites = [];
  for (let i = 0; i < brightStarCount; i++) {
    const mat = new THREE.SpriteMaterial({
      map: glintTex,
      color: new THREE.Color(0xffffff),
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    const inMilkyWay = i < 28;
    if (inMilkyWay) {
      const u = (rand() - 0.5) * 1.9;
      sp.position.set(u * 29.0, Math.sin(u * 2.2) * 1.2 + (rand() - 0.5) * 3.4, (rand() - 0.5) * 2.0);
      milkyWayGroup.add(sp);
    } else {
      sp.position.set((rand() - 0.5) * 42.0, 1.0 + rand() * 15.0, -18.0 - rand() * 14.0);
      group.add(sp);
    }
    const baseS = 0.28 + rand() * 0.42;
    sp.scale.set(baseS, baseS, 1);
    brightSprites.push({ sprite: sp, baseS, phase: rand() * 6.28, role: i % 4 });
  }

  // ===== 3. 天际许愿流星 =====
  const meteors = [];
  for (let m = 0; m < 2; m++) {
    const mGeo = new THREE.PlaneGeometry(3.2, 0.075);
    const mMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xffffff) },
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
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          // 右端流星头极亮，向左渐隐拖尾
          float head = pow(vUv.x, 3.2);
          float coreY = exp(-pow((vUv.y - 0.5) * 6.5, 2.0));
          float alpha = head * coreY * uOpacity;
          if (alpha < 0.005) discard;
          vec3 col = mix(uColor, vec3(1.0), pow(vUv.x, 8.0));
          gl_FragColor = vec4(col * 1.6, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(mGeo, mMat);
    mesh.visible = false;
    group.add(mesh);
    meteors.push({
      mesh,
      mat: mMat,
      active: false,
      age: 0,
      dur: 1.15,
      startPos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
    });
  }

  function triggerShootingStars() {
    for (let i = 0; i < meteors.length; i++) {
      const m = meteors[i];
      m.active = true;
      m.age = -i * 0.22;
      m.dur = 1.05 + i * 0.2;
      m.startPos.set(-10.5 + i * 4.5, 9.2 + i * 1.4, -16.0 - i * 2.0);
      m.vel.set(13.5, -5.6, 0.0);
      m.mesh.rotation.z = Math.atan2(m.vel.y, m.vel.x);
    }
  }

  // ===== 主题色彩应用 =====
  function applyTheme(themeKey) {
    const th = THEMES[themeKey] || THEMES.opal;
    const cA = new THREE.Color(th.veilSecondary);
    const cB = new THREE.Color(th.veilAccent);
    const cGold = new THREE.Color(th.glintA);
    const cPink = new THREE.Color(th.glintB);
    const cWhite = new THREE.Color(0xffffff);

    for (const c of cloudSprites) {
      c.sprite.material.color
        .copy(cA)
        .lerp(cB, c.tintMix)
        .lerp(cPink, c.tintMix > 0.72 ? 0.32 : 0.0)
        .multiplyScalar(0.58);
    }

    const mwColAttr = mwGeo.getAttribute('color');
    for (let i = 0; i < mwStarCount; i++) {
      const r = mwSeeds[i * 3 + 2];
      const col =
        r < 0.42
          ? cWhite.clone().lerp(cA, 0.45)
          : r < 0.74
          ? cWhite.clone().lerp(cB, 0.55)
          : r < 0.9
          ? cGold
          : cPink;
      mwColAttr.setXYZ(i, col.r, col.g, col.b);
    }
    mwColAttr.needsUpdate = true;

    const stColAttr = instGeo.getAttribute('aColor');
    for (let i = 0; i < warpStarCount; i++) {
      const r = starMeta[i * 3 + 2];
      const col =
        r < 0.52
          ? cWhite.clone().lerp(cA, 0.3)
          : r < 0.8
          ? cWhite.clone().lerp(cB, 0.42)
          : r < 0.93
          ? cGold
          : cPink;
      stColAttr.setXYZ(i, col.r, col.g, col.b);
    }
    stColAttr.needsUpdate = true;

    for (const b of brightSprites) {
      const col = b.role === 0 ? cGold : b.role === 1 ? cA : b.role === 2 ? cPink : cWhite;
      b.sprite.material.color.copy(col);
    }

    for (const m of meteors) {
      m.mat.uniforms.uColor.value.copy(cA).lerp(cGold, 0.45);
    }
  }

  applyTheme(CONFIG.themeKey);

  let autoMeteorFired = false;

  function update(t, dt, warpAmount) {
    mwMat.uniforms.uTime.value = t;
    warpStarMat.uniforms.uTime.value = t;
    warpStarMat.uniforms.uWarp.value = warpAmount;

    for (const b of brightSprites) {
      const pulse = 0.68 + 0.34 * Math.sin(t * 2.3 + b.phase);
      const s = b.baseS * pulse;
      b.sprite.scale.set(s, s, 1);
      b.sprite.material.opacity = 0.45 + 0.48 * pulse;
    }

    // 9.6s 全景揭示时自动划过一道浪漫银河流星
    if (t < 1.0) autoMeteorFired = false;
    if (t >= 9.6 && t < 10.2 && !autoMeteorFired) {
      autoMeteorFired = true;
      triggerShootingStars();
    }

    for (const m of meteors) {
      if (!m.active) continue;
      m.age += dt;
      if (m.age < 0) {
        m.mesh.visible = false;
        continue;
      }
      const p = m.age / m.dur;
      if (p >= 1.0) {
        m.active = false;
        m.mesh.visible = false;
        continue;
      }
      m.mesh.visible = true;
      m.mesh.position.copy(m.startPos).addScaledVector(m.vel, m.age);
      m.mat.uniforms.uOpacity.value = Math.sin(p * Math.PI) * 0.95;
    }
  }

  function onResize(width, height) {
    mwMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio, 2);
    warpStarMat.uniforms.uAspect.value = width / Math.max(height, 1);
  }

  return {
    group,
    update,
    applyTheme,
    onResize,
    triggerShootingStars,
  };
}
