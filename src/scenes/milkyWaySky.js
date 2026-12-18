import * as THREE from 'three';
import { CONFIG, THEMES } from '../config.js';
import { clamp, createRNG } from '../timeline.js';

/**
 * 绚烂深空宇宙天幕（1:1 还原原片 00:00 & 00:10 满屏璀璨银河星海与瑰丽星云色彩）：
 * 1. 横贯全屏左下至右上的多层彩色银河星云（电光蓝、深空靛紫、星云绯粉、暖金尘埃核）+ 10,000 颗银河高密繁星
 * 2. 覆盖全天球四季限的 3,200 颗多尺度曲速繁星（杜绝死黑空洞角落，00:00/00:04 丝滑径向曲速拉丝）
 * 3. 140 颗遍布四周星空的璀璨十字亮星与漂浮微尘星光，营造深邃灵动的宇宙呼吸感
 */
export function createMilkyWaySky({ glowTex, glintTex, nebulaTex }) {
  const group = new THREE.Group();
  const rand = createRNG(20261201);
  const scale = CONFIG.particleScale;

  // ===== 1. 斜贯全屏的璀璨彩色银河带 =====
  const milkyWayGroup = new THREE.Group();
  milkyWayGroup.position.set(0, 3.2, -26);
  milkyWayGroup.rotation.z = 0.56; // 精确匹配原片左下至右上约 32° 斜向银河
  group.add(milkyWayGroup);

  // 多层次绚丽星云云团（深靛蓝基底 + 电光青紫云脊 + 玫瑰粉紫与暖金星云核心）
  const cloudCount = 52;
  const cloudSprites = [];
  for (let i = 0; i < cloudCount; i++) {
    const u = (i / (cloudCount - 1) - 0.5) * 2.3;
    const isCore = i % 3 === 0;
    const mat = new THREE.SpriteMaterial({
      map: nebulaTex,
      color: new THREE.Color(),
      transparent: true,
      opacity: (isCore ? 0.24 : 0.16) * (0.6 + rand() * 0.55) * (1.0 - Math.abs(u) * 0.28),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    const x = u * 34.0 + (rand() - 0.5) * 3.2;
    const y = Math.sin(u * 2.6) * 1.4 + (rand() - 0.5) * (isCore ? 2.2 : 5.2);
    const z = (rand() - 0.5) * 4.0;
    const s = (isCore ? 7.5 : 12.5) + rand() * 9.5;
    sp.position.set(x, y, z);
    sp.scale.set(s * 1.55, s * 0.85, 1);
    milkyWayGroup.add(sp);
    cloudSprites.push({ sprite: sp, role: rand(), baseOp: mat.opacity });
  }

  // 四周深空点缀极淡紫蓝星云光晕，消除边缘死黑死板感
  const ambientNebulaPositions = [
    [-19, 10, -28, 16, 0x3b82f6, 0.08],
    [18, -3, -27, 15, 0x7c3aed, 0.09],
    [-16, -2, -26, 14, 0xec4899, 0.07],
    [15, 12, -29, 17, 0x38bdf8, 0.09],
  ];
  for (const [nx, ny, nz, ns, colHex, op] of ambientNebulaPositions) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: nebulaTex,
        color: new THREE.Color(colHex),
        transparent: true,
        opacity: op,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sp.position.set(nx, ny, nz);
    sp.scale.set(ns * 1.4, ns, 1);
    group.add(sp);
  }

  // 银河带内 10,500 颗绚丽密集繁星（蓝、紫、金、粉、白交织闪烁）
  const mwStarCount = Math.round(10500 * scale);
  const mwPositions = new Float32Array(mwStarCount * 3);
  const mwColors = new Float32Array(mwStarCount * 3);
  const mwSeeds = new Float32Array(mwStarCount * 3);

  for (let i = 0; i < mwStarCount; i++) {
    const u = (rand() - 0.5) * 2.4;
    const inDenseCore = rand() < 0.7;
    const spread =
      (rand() + rand() + rand() - 1.5) * (inDenseCore ? 3.2 : 7.8) * (0.7 + Math.abs(u) * 0.35);
    mwPositions[i * 3] = u * 38.0;
    mwPositions[i * 3 + 1] = Math.sin(u * 2.5) * 1.3 + spread;
    mwPositions[i * 3 + 2] = (rand() - 0.5) * 6.0;

    mwSeeds[i * 3] = 0.45 + Math.pow(rand(), 2.8) * 2.35;
    mwSeeds[i * 3 + 1] = 1.0 + rand() * 3.8;
    mwSeeds[i * 3 + 2] = rand();
  }

  const mwGeo = new THREE.BufferGeometry();
  mwGeo.setAttribute('position', new THREE.BufferAttribute(mwPositions, 3));
  mwGeo.setAttribute('color', new THREE.BufferAttribute(mwColors, 3));
  mwGeo.setAttribute('aSeed', new THREE.BufferAttribute(mwSeeds, 3));

  const mwMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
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
        float tw = 0.56 + 0.44 * sin(uTime * aSeed.y + aSeed.z * 31.4);
        vAlpha = tw;
        gl_PointSize = clamp(aSeed.x * uPixelRatio * (58.0 / max(-mvPosition.z, 1.0)), 1.0, 18.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.015) discard;
        gl_FragColor = vec4(vColor * (0.9 + tex.r * 0.8), tex.a * vAlpha * 0.96);
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  milkyWayGroup.add(new THREE.Points(mwGeo, mwMat));

  // ===== 2. 全天球 3,200 颗 3D 径向曲速拉丝繁星（60fps 单 DrawCall，铺满整个深空） =====
  const warpStarCount = Math.round(3200 * scale);
  const quadGeo = new THREE.PlaneGeometry(1, 1);
  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = quadGeo.index;
  instGeo.attributes.position = quadGeo.attributes.position;
  instGeo.attributes.uv = quadGeo.attributes.uv;

  const starOrigins = new Float32Array(warpStarCount * 3);
  const starMeta = new Float32Array(warpStarCount * 3);
  const starCols = new Float32Array(warpStarCount * 3);

  for (let i = 0; i < warpStarCount; i++) {
    const theta = rand() * Math.PI * 2;
    const u = rand() * 2 - 1;
    const phi = Math.acos(clamp(u, -1, 1));
    const r = 13.0 + rand() * 34.0;

    starOrigins[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starOrigins[i * 3 + 1] = r * Math.cos(phi) * 0.82 + 2.8;
    starOrigins[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) - 3.0;

    starMeta[i * 3] = 0.013 + Math.pow(rand(), 2.9) * 0.036;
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

        float twinkle = 0.55 + 0.45 * sin(uTime * (1.4 + aMeta.z * 2.8) + aMeta.y);
        float sizeNdc = aMeta.x / max(clipCenter.w * 0.17, 0.42);

        float streakLen = sizeNdc * (1.0 + uWarp * (3.6 + dist * 8.2));
        float streakWid = sizeNdc * mix(1.0, 0.52, clamp(uWarp, 0.0, 1.0));

        vec2 localOffset = dir * (position.x * streakLen) + perp * (position.y * streakWid);
        localOffset.x /= uAspect;

        gl_Position = vec4(clipCenter.xy + localOffset * clipCenter.w, clipCenter.z, clipCenter.w);
        vAlpha = twinkle * mix(0.88, 1.0, clamp(uWarp, 0.0, 1.0));
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.015 || vAlpha <= 0.001) discard;
        gl_FragColor = vec4(vColor * (0.95 + tex.r * 0.75), tex.a * vAlpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const warpStars = new THREE.Mesh(instGeo, warpStarMat);
  warpStars.frustumCulled = false;
  group.add(warpStars);

  // ===== 3. 140 颗遍布四周天幕的璀璨十字星芒亮星（合并为单 Points DrawCall，零性能开销却让整片星空无比绚烂！） =====
  const heroStarCount = 140;
  const hPos = new Float32Array(heroStarCount * 3);
  const hMeta = new Float32Array(heroStarCount * 3); // size, phase, role
  const hCol = new Float32Array(heroStarCount * 3);

  for (let i = 0; i < heroStarCount; i++) {
    const inBand = i < 75;
    if (inBand) {
      const u = (rand() - 0.5) * 2.1;
      const sx = u * 30.0;
      const sy = Math.sin(u * 2.2) * 1.2 + (rand() - 0.5) * 5.2;
      // 旋入银河倾斜坐标
      const ca = Math.cos(0.56);
      const sa = Math.sin(0.56);
      hPos[i * 3] = sx * ca - sy * sa;
      hPos[i * 3 + 1] = sx * sa + sy * ca + 3.2;
      hPos[i * 3 + 2] = -22.0 - rand() * 6.0;
    } else {
      // 遍布左右两侧与上方深空，还原原片 00:10 满天星斗闪烁的绚烂氛围
      hPos[i * 3] = (rand() - 0.5) * 44.0;
      hPos[i * 3 + 1] = -2.0 + rand() * 19.0;
      hPos[i * 3 + 2] = -16.0 - rand() * 14.0;
    }
    hMeta[i * 3] = 2.6 + Math.pow(rand(), 2.2) * 5.8;
    hMeta[i * 3 + 1] = rand() * Math.PI * 2;
    hMeta[i * 3 + 2] = rand();
  }

  const hGeo = new THREE.BufferGeometry();
  hGeo.setAttribute('position', new THREE.BufferAttribute(hPos, 3));
  hGeo.setAttribute('aMeta', new THREE.BufferAttribute(hMeta, 3));
  hGeo.setAttribute('color', new THREE.BufferAttribute(hCol, 3));

  const hMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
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
        float tw = 0.42 + 0.58 * pow(0.5 + 0.5 * sin(uTime * (1.8 + aMeta.z * 2.8) + aMeta.y), 1.8);
        vAlpha = tw * 0.92;
        gl_PointSize = clamp(aMeta.x * (0.75 + tw * 0.4) * uPixelRatio * (68.0 / max(-mvPosition.z, 2.0)), 3.0, 44.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.015) discard;
        vec3 col = mix(vColor, vec3(1.0), pow(tex.r, 3.5) * 0.45);
        gl_FragColor = vec4(col * 1.18, tex.a * vAlpha);
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  group.add(new THREE.Points(hGeo, hMat));

  // ===== 4. 漂浮在树周 3D 空间中的 500 颗空灵上升星尘微粒（赋予一镜到底流动空气感！） =====
  const moteCount = 500;
  const motePos = new Float32Array(moteCount * 3);
  const moteMeta = new Float32Array(moteCount * 3); // size, speed, phase
  const moteCol = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const r = 1.2 + rand() * 9.5;
    const a = rand() * Math.PI * 2;
    motePos[i * 3] = Math.cos(a) * r;
    motePos[i * 3 + 1] = rand() * 10.5;
    motePos[i * 3 + 2] = Math.sin(a) * r;

    moteMeta[i * 3] = 0.5 + Math.pow(rand(), 2.5) * 1.8;
    moteMeta[i * 3 + 1] = 0.18 + rand() * 0.45;
    moteMeta[i * 3 + 2] = rand() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('aMeta', new THREE.BufferAttribute(moteMeta, 3));
  moteGeo.setAttribute('color', new THREE.BufferAttribute(moteCol, 3));

  const moteMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
      uMap: { value: glowTex },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aMeta;
      uniform float uTime;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = color;
        float y = mod(position.y + uTime * aMeta.y, 10.5);
        float driftX = sin(uTime * 0.7 + aMeta.z) * 0.25;
        float driftZ = cos(uTime * 0.6 + aMeta.z) * 0.25;
        vec4 mvPosition = modelViewMatrix * vec4(position.x + driftX, y, position.z + driftZ, 1.0);
        float tw = 0.45 + 0.55 * sin(uTime * 3.0 + aMeta.z);
        vAlpha = tw * sin(clamp(y / 10.5, 0.0, 1.0) * 3.14159) * 0.68;
        gl_PointSize = clamp(aMeta.x * uPixelRatio * (40.0 / max(-mvPosition.z, 1.0)), 1.0, 18.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.015) discard;
        gl_FragColor = vec4(vColor * 1.2, tex.a * vAlpha);
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  group.add(new THREE.Points(moteGeo, moteMat));

  // ===== 色彩赋值 =====
  function applyTheme(themeKey) {
    const th = THEMES[themeKey] || THEMES.opal;
    const cBlue = new THREE.Color('#3b82f6');
    const cCyan = new THREE.Color(th.glintC);
    const cViolet = new THREE.Color('#8b5cf6');
    const cPink = new THREE.Color(th.glintB);
    const cGold = new THREE.Color(th.glintA);
    const cWhite = new THREE.Color(0xffffff);

    for (const c of cloudSprites) {
      let col;
      if (c.role < 0.34) col = cBlue.clone().lerp(cCyan, 0.35);
      else if (c.role < 0.68) col = cViolet.clone().lerp(cBlue, 0.35);
      else if (c.role < 0.86) col = cPink.clone().lerp(cViolet, 0.45);
      else col = cGold.clone().lerp(cWhite, 0.35);
      c.sprite.material.color.copy(col).multiplyScalar(0.75);
    }

    const mwColAttr = mwGeo.getAttribute('color');
    for (let i = 0; i < mwStarCount; i++) {
      const r = mwSeeds[i * 3 + 2];
      const col =
        r < 0.34
          ? cWhite.clone().lerp(cCyan, 0.42)
          : r < 0.62
          ? cWhite.clone().lerp(cViolet, 0.52)
          : r < 0.80
          ? cGold
          : r < 0.92
          ? cPink
          : cWhite;
      mwColAttr.setXYZ(i, col.r, col.g, col.b);
    }
    mwColAttr.needsUpdate = true;

    const stColAttr = instGeo.getAttribute('aColor');
    for (let i = 0; i < warpStarCount; i++) {
      const r = starMeta[i * 3 + 2];
      const col =
        r < 0.40
          ? cWhite.clone().lerp(cCyan, 0.32)
          : r < 0.68
          ? cWhite.clone().lerp(cViolet, 0.45)
          : r < 0.86
          ? cGold
          : cPink;
      stColAttr.setXYZ(i, col.r, col.g, col.b);
    }
    stColAttr.needsUpdate = true;

    const hColAttr = hGeo.getAttribute('color');
    for (let i = 0; i < heroStarCount; i++) {
      const r = hMeta[i * 3 + 2];
      const col = r < 0.32 ? cWhite : r < 0.58 ? cGold : r < 0.80 ? cCyan : cPink;
      hColAttr.setXYZ(i, col.r, col.g, col.b);
    }
    hColAttr.needsUpdate = true;

    const mColAttr = moteGeo.getAttribute('color');
    for (let i = 0; i < moteCount; i++) {
      const r = i % 4;
      const col = r === 0 ? cGold : r === 1 ? cCyan : r === 2 ? cPink : cWhite;
      mColAttr.setXYZ(i, col.r, col.g, col.b);
    }
    mColAttr.needsUpdate = true;
  }

  applyTheme(CONFIG.themeKey);

  function update(t, _dt, warpAmount) {
    mwMat.uniforms.uTime.value = t;
    warpStarMat.uniforms.uTime.value = t;
    warpStarMat.uniforms.uWarp.value = warpAmount;
    hMat.uniforms.uTime.value = t;
    moteMat.uniforms.uTime.value = t;
  }

  function onResize(width, height) {
    const pr = Math.min(window.devicePixelRatio, 1.5);
    mwMat.uniforms.uPixelRatio.value = pr;
    hMat.uniforms.uPixelRatio.value = pr;
    moteMat.uniforms.uPixelRatio.value = pr;
    warpStarMat.uniforms.uAspect.value = width / Math.max(height, 1);
  }

  return {
    group,
    update,
    applyTheme,
    onResize,
  };
}
