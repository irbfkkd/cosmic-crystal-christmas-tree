import * as THREE from 'three';
import { CONFIG, THEMES } from '../config.js';
import { clamp, createRNG, lerp, smoothstep } from '../timeline.js';

/**
 * 1:1 原片流金螺旋光带（零白板遮挡，紧密贴合双曲树冠并带 00:04/00:06 精致斜掠棱镜炫光！）
 */
export function createSpiralRibbons({ glowTex, glintTex }) {
  const group = new THREE.Group();
  const rand = createRNG(93091069);
  const scale = CONFIG.particleScale;

  function evalHelixPoint(s, phaseOffset = 0, turns = 3.2, radiusBias = 0.99) {
    const y = lerp(0.16, 6.66, s);
    // 紧密贴合 8 层宽底双曲树冠轮廓，不悬空于黑场中
    const coneR = lerp(4.32, 0.10, Math.pow(s, 0.88)) * radiusBias;
    const theta = phaseOffset + s * Math.PI * 2.0 * turns;
    return new THREE.Vector3(Math.cos(theta) * coneR, y, Math.sin(theta) * coneR);
  }

  function buildSoftRibbonMesh(phaseOffset, turns, baseHalfWidth, radiusBias) {
    const segs = 260;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= segs; i++) {
      const s = i / segs;
      const p = evalHelixPoint(s, phaseOffset, turns, radiusBias);
      const pNext = evalHelixPoint(Math.min(1, s + 0.004), phaseOffset, turns, radiusBias);
      const tangent = pNext.clone().sub(p).normalize();
      const radialOut = new THREE.Vector3(p.x, 0, p.z).normalize();
      const side = new THREE.Vector3()
        .crossVectors(tangent, radialOut)
        .normalize()
        .lerp(new THREE.Vector3(0, 1, 0), 0.32)
        .normalize();

      const w =
        baseHalfWidth *
        lerp(1.45, 0.36, Math.pow(s, 0.85)) *
        Math.sin(clamp(s * 12.0, 0, 1) * Math.PI * 0.5);

      positions.push(p.x - side.x * w, p.y - side.y * w, p.z - side.z * w);
      positions.push(p.x + side.x * w, p.y + side.y * w, p.z + side.z * w);
      uvs.push(s, 0, s, 1);
    }

    for (let i = 0; i < segs; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    const geo = new THREE.BufferGeometry();
    geo.setIndex(indices);
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    return geo;
  }

  const ribbonVertex = /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;

  const ribbonFragment = /* glsl */ `
    uniform float uTime;
    uniform float uProgress;
    uniform float uOpacity;
    uniform float uPrismAmount;
    uniform float uFlareBoost;
    uniform vec3 uColCore;
    uniform vec3 uColGlow;
    uniform vec3 uColPrismA;
    uniform vec3 uColPrismB;
    varying vec2 vUv;

    void main() {
      float s = vUv.x;
      if (s > uProgress + 0.03) discard;

      float distCenter = (vUv.y - 0.5) * 2.0;
      float absD = abs(distCenter);
      float hotCore = exp(-absD * absD * 14.0);
      float mistyHalo = exp(-absD * absD * 2.8);

      float silk = 0.72 + 0.28 * sin(vUv.y * 26.0 + s * 36.0 - uTime * 5.0);
      float flowWave = 0.70 + 0.30 * sin(s * 20.0 - uTime * 3.6);
      float bodyMask = smoothstep(uProgress + 0.025, uProgress - 0.07, s);
      float headFlare = exp(-pow((s - uProgress) * 14.0, 2.0)) * step(0.02, uProgress) * step(uProgress, 0.99);

      vec3 prismEdge = distCenter < 0.0 ? uColPrismA : uColPrismB;
      vec3 col = mix(uColGlow, prismEdge, smoothstep(0.28, 0.92, absD) * uPrismAmount);
      col = mix(col, uColCore, clamp(hotCore * 1.15 + uFlareBoost * 0.25, 0.0, 1.0));

      float alpha = (mistyHalo * 0.34 + hotCore * 0.48 + headFlare * 0.45) * silk * flowWave * bodyMask * uOpacity;
      alpha *= smoothstep(0.0, 0.05, s) * (1.0 - smoothstep(0.94, 1.0, s) * 0.3);

      if (alpha < 0.004) discard;
      gl_FragColor = vec4(col * (1.05 + uFlareBoost * 0.55 + headFlare * 1.3), clamp(alpha, 0.0, 1.0));
    }
  `;

  function makeMat(opacity, prism) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uOpacity: { value: opacity },
        uPrismAmount: { value: prism },
        uFlareBoost: { value: 0 },
        uColCore: { value: new THREE.Color(0xfffef5) },
        uColGlow: { value: new THREE.Color(0xfde047) },
        uColPrismA: { value: new THREE.Color(0x38bdf8) },
        uColPrismB: { value: new THREE.Color(0xf472b6) },
      },
      vertexShader: ribbonVertex,
      fragmentShader: ribbonFragment,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }

  const mainRibbon = new THREE.Mesh(buildSoftRibbonMesh(0.4, 3.2, 0.28, 0.985), makeMat(0.68, 0.45));
  const subRibbon = new THREE.Mesh(buildSoftRibbonMesh(0.4 + Math.PI, 3.2, 0.16, 0.975), makeMat(0.42, 0.38));
  group.add(mainRibbon, subRibbon);

  // ===== 00:04 & 00:06 纤细锐利的 3D 弧形斜掠光刃（贴合树身，绝不变成大片白雾遮住树冠！） =====
  const arcPts = [];
  for (let i = 0; i <= 48; i++) {
    const p = i / 48;
    const x = lerp(-4.2, 4.2, p);
    const y = lerp(1.2, 3.3, p) + Math.sin(p * Math.PI) * 0.45;
    const z = 1.6 + Math.sin(p * Math.PI) * 1.45;
    arcPts.push(new THREE.Vector3(x, y, z));
  }
  const slashGeo = new THREE.BufferGeometry();
  const sPos = [];
  const sUvs = [];
  const sIdx = [];
  for (let i = 0; i < arcPts.length; i++) {
    const p = i / (arcPts.length - 1);
    const curr = arcPts[i];
    const hw = 0.24 * Math.sin(p * Math.PI);
    sPos.push(curr.x, curr.y - hw, curr.z);
    sPos.push(curr.x, curr.y + hw, curr.z);
    sUvs.push(p, 0, p, 1);
  }
  for (let i = 0; i < arcPts.length - 1; i++) {
    const a = i * 2;
    sIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  slashGeo.setIndex(sIdx);
  slashGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
  slashGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUvs, 2));

  const slashMat = new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 0 },
      uColCore: { value: new THREE.Color(0xffffff) },
      uColGold: { value: new THREE.Color(0xfef08a) },
      uColCyan: { value: new THREE.Color(0x38bdf8) },
      uColPink: { value: new THREE.Color(0xf472b6) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform vec3 uColCore;
      uniform vec3 uColGold;
      uniform vec3 uColCyan;
      uniform vec3 uColPink;
      varying vec2 vUv;

      void main() {
        if (uOpacity <= 0.004) discard;
        float d = (vUv.y - 0.5) * 2.0;
        float ad = abs(d);
        float core = exp(-ad * ad * 22.0);
        float halo = exp(-ad * ad * 4.5);
        float xWin = pow(sin(vUv.x * 3.14159), 1.4);
        float nodeFlare = exp(-pow((vUv.x - 0.42) * 5.2, 2.0)) * exp(-ad * ad * 5.0);

        vec3 prism = d > 0.0 ? uColCyan : uColPink;
        vec3 col = mix(prism, uColGold, clamp(halo * 1.2, 0.0, 1.0));
        col = mix(col, uColCore, clamp(core * 1.15 + nodeFlare * 0.85, 0.0, 1.0));
        float alpha = (halo * 0.34 + core * 0.66 + nodeFlare * 0.52) * xWin * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col * 1.28, clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const diagonalSlash = new THREE.Mesh(slashGeo, slashMat);
  group.add(diagonalSlash);

  // ===== 7,200 颗沿银金螺旋丝带飞升的密集星尘流 =====
  const sparkCount = Math.round(4600 * scale);
  const sparkMeta = new Float32Array(sparkCount * 4);
  const sparkSeed = new Float32Array(sparkCount * 3);
  const dummyPos = new Float32Array(sparkCount * 3);

  for (let i = 0; i < sparkCount; i++) {
    sparkMeta[i * 4] = rand();
    sparkMeta[i * 4 + 1] = (rand() + rand() - 1.0) * 0.34;
    sparkMeta[i * 4 + 2] = (rand() + rand() - 1.0) * 0.24;
    sparkMeta[i * 4 + 3] = 0.042 + rand() * 0.08;

    sparkSeed[i * 3] = 0.45 + Math.pow(rand(), 2.9) * 1.95;
    sparkSeed[i * 3 + 1] = rand() * Math.PI * 2;
    sparkSeed[i * 3 + 2] = i % 2 === 0 ? 0.0 : Math.PI;
  }

  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(dummyPos, 3));
  sparkGeo.setAttribute('aMeta', new THREE.BufferAttribute(sparkMeta, 4));
  sparkGeo.setAttribute('aSeed', new THREE.BufferAttribute(sparkSeed, 3));

  const sparkMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uColCore: { value: new THREE.Color(0xfffef5) },
      uColGlow: { value: new THREE.Color(0xfde047) },
      uMap: { value: glowTex },
      uGlintMap: { value: glintTex },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uProgress;
      uniform float uPixelRatio;
      uniform vec3 uColCore;
      uniform vec3 uColGlow;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vBig;

      void main() {
        float s = fract(aMeta.x + uTime * aMeta.w);
        if (s > uProgress + 0.02 || uProgress < 0.02) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          vAlpha = 0.0;
          vBig = 0.0;
          return;
        }
        float y = mix(0.16, 6.66, s) + aMeta.z;
        float coneR = mix(4.32, 0.10, pow(s, 0.88)) * 0.985 + aMeta.y;
        float theta = 0.4 + aSeed.z + s * 6.2831853 * 3.2;

        vec3 pos = vec3(cos(theta) * coneR, y, sin(theta) * coneR);
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);

        float twinkle = 0.50 + 0.50 * sin(uTime * 4.2 + aSeed.y);
        float headBoost = exp(-pow((s - uProgress) * 14.0, 2.0));
        vColor = mix(uColGlow, uColCore, 0.58 + twinkle * 0.34 + headBoost * 0.4);
        vAlpha = twinkle * smoothstep(0.0, 0.05, s) * (1.0 - smoothstep(0.93, 1.0, s)) * 0.58;
        vBig = step(1.85, aSeed.x);

        float sz = aSeed.x * (0.85 + headBoost * 0.55) * uPixelRatio * (38.0 / max(-mvPosition.z, 1.0));
        gl_PointSize = clamp(sz, 1.0, 28.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform sampler2D uGlintMap;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vBig;
      void main() {
        if (vAlpha <= 0.005) discard;
        vec4 tex = vBig > 0.5 ? texture2D(uGlintMap, gl_PointCoord) : texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.015) discard;
        gl_FragColor = vec4(vColor * (0.9 + tex.r * 0.78), tex.a * vAlpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const ribbonSparks = new THREE.Points(sparkGeo, sparkMat);
  ribbonSparks.frustumCulled = false;
  group.add(ribbonSparks);

  function applyTheme(themeKey) {
    const th = THEMES[themeKey] || THEMES.opal;
    const cCore = new THREE.Color(th.ribbonCore);
    const cGlow = new THREE.Color(th.ribbonGlow);
    const cPA = new THREE.Color(th.ribbonPrismA);
    const cPB = new THREE.Color(th.ribbonPrismB);

    for (const mat of [mainRibbon.material, subRibbon.material]) {
      mat.uniforms.uColCore.value.copy(cCore);
      mat.uniforms.uColGlow.value.copy(cGlow);
      mat.uniforms.uColPrismA.value.copy(cPA);
      mat.uniforms.uColPrismB.value.copy(cPB);
    }
    sparkMat.uniforms.uColCore.value.copy(cCore);
    sparkMat.uniforms.uColGlow.value.copy(cGlow);
  }

  applyTheme(CONFIG.themeKey);

  function update(t, morph) {
    group.rotation.y = t * 0.12 * morph;
    const autoProg = smoothstep(2.95, 5.45, t);
    const ribbonProg = clamp(Math.max(morph, autoProg * morph), 0, 1);

    const slashWindow = smoothstep(3.4, 4.3, t) * (1.0 - smoothstep(6.2, 7.5, t));
    diagonalSlash.visible = slashWindow > 0.005 && morph > 0.45;
    if (diagonalSlash.visible) {
      slashMat.uniforms.uOpacity.value = slashWindow * 0.48;
      // 动态顺势向上流淌攀升（告别僵硬静止光弧，呈现原片流动冲击感！）
      const riseP = smoothstep(3.5, 7.0, t);
      diagonalSlash.position.y = lerp(-0.55, 1.35, riseP);
      diagonalSlash.rotation.z = lerp(-0.08, 0.14, riseP);
      diagonalSlash.rotation.y = -group.rotation.y + Math.sin(t * 1.4) * 0.12;
    }

    for (const mat of [mainRibbon.material, subRibbon.material]) {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uProgress.value = ribbonProg;
      mat.uniforms.uFlareBoost.value = slashWindow * 0.55;
      mat.uniforms.uPrismAmount.value = lerp(0.24, 0.78, slashWindow);
    }

    sparkMat.uniforms.uTime.value = t;
    sparkMat.uniforms.uProgress.value = ribbonProg;
  }

  function onResize() {
    sparkMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio, 1.5);
  }

  return {
    group,
    update,
    applyTheme,
    onResize,
  };
}
