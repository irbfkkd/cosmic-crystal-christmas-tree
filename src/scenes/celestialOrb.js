import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { clamp, createRNG, lerp, smoothstep } from '../timeline.js';

/**
 * 1:1 复刻原片最具辨识度的核心奇观 ——「通透深空星云玻璃天球 & 5,600 颗双层蕾丝星海光冕」
 * 精准对齐两大经典镜位：
 * - 近景特写 (00:07.3 step_35_shot_3 & 00:11.4 step_35.png)：
 *   树尖雪白水晶峰刺入天球下三分之一；球内呈现清晰剔透的深邃蓝紫星云暗纹 + 中上部暖桃白旋转星系核（绝不过曝死白！）+ 环绕球体的极细蕾丝状双环微星光冕！
 * - 远景全景 (00:10.0 step_45_shot_1.png)：
 *   球体通透可见蓝紫桃白星云肌理，下缘与树尖交汇处迸发炽烈金白光核，背后绽放 360° 极细丝滑金白太阳放射神光！
 */
export function createCelestialOrb({ starTex, sunburstTex }) {
  const group = new THREE.Group();
  // 精准定位在 y = 6.72，让树顶 y = 6.80 的水晶尖峰自然刺入天球下三分之一（1:1 复刻 step_35.png！）
  group.position.set(0, 6.72, 0);

  const rand = createRNG(20261211);
  const scale = CONFIG.particleScale;

  // ===== 1. 通透星云螺旋星系水晶球核（克制亮度，杜绝 Bloom 过曝白饼，还原深邃蓝紫+暖桃星云！） =====
  const innerGeo = new THREE.SphereGeometry(0.47, 64, 64);
  const innerMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uWideMode: { value: 0 },
      uWishImpact: { value: 0 },
      uVoidCol: { value: new THREE.Color('#141c47') },
      uBlueCol: { value: new THREE.Color('#3d5cb8') },
      uVioletCol: { value: new THREE.Color('#7561bd') },
      uPeachCol: { value: new THREE.Color('#ffdbc2') },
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
      uniform float uWideMode;
      uniform float uWishImpact;
      uniform vec3 uVoidCol;
      uniform vec3 uBlueCol;
      uniform vec3 uVioletCol;
      uniform vec3 uPeachCol;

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
          p = p * 2.08 + vec3(0.42, -0.31, 0.27);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        if (uOpacity <= 0.004) discard;
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.8);

        // 球内视差涡旋采样：形成逼真的微型旋转星系与深邃尘埃暗带
        float t = uTime * 0.22;
        vec3 sp = vLocalPos * 2.45 - V * 0.32;
        float ang = atan(sp.y - 0.18, sp.x + 0.10);
        float rad = length(sp.xy - vec2(-0.10, 0.18));
        float swirlA = ang + rad * 2.4 - t * 0.65;
        vec3 swirled = vec3(cos(swirlA) * rad, sin(swirlA) * rad, sp.z);

        float n1 = fbm(swirled * 1.45 + vec3(t * 0.4, -t * 0.2, 0.0));
        float n2 = fbm(sp * 2.1 + vec3(-t * 0.25, t * 0.35, n1 * 1.8));
        float dustLane = smoothstep(0.32, 0.72, n2);
        float spiralArm = 0.5 + 0.5 * sin(ang * 2.0 - rad * 5.2 + n1 * 3.2 - t);

        // 深邃宇宙级配色（支持四大高定光谱实时平滑过渡，严格压低暗部层次绝不过曝！）
        vec3 voidIndigo = uVoidCol;
        vec3 cosmicBlue = uBlueCol;
        vec3 twilightViolet = uVioletCol;
        vec3 iceMist = mix(uBlueCol, vec3(0.88, 0.94, 1.0), 0.55);
        vec3 warmRose = mix(uVioletCol, uPeachCol, 0.45);
        vec3 peachCore = uPeachCol;

        vec3 col = mix(voidIndigo, cosmicBlue, smoothstep(0.22, 0.68, n1));
        col = mix(col, twilightViolet, smoothstep(0.35, 0.78, dustLane) * 0.68);
        col = mix(col, iceMist, smoothstep(0.58, 0.90, spiralArm * n1) * 0.52);
        col = mix(col, warmRose, smoothstep(0.52, 0.85, n2) * 0.38);

        // 暗尘带对比度增强（还原 step_35.png 球体右下方清晰幽深的宇宙暗云纹！）
        float shadowSide = smoothstep(-0.25, 0.65, vLocalPos.x * 0.7 - vLocalPos.y * 0.65);
        col *= mix(1.0, 0.58, shadowSide * (1.0 - n1 * 0.65));

        // 球体中上部聚焦的暖桃金白星系核心（精准复刻 step_35.png 标志性暖桃发光星云心！）
        float coreDist = length(vLocalPos.xy - vec2(-0.08, 0.20));
        float coreGlow = exp(-coreDist * coreDist * 5.8) * pow(ndotv, 0.65);
        float coreHot = exp(-coreDist * coreDist * 22.0) * ndotv;
        col = mix(col, peachCore, clamp(coreGlow * 0.88, 0.0, 0.92));
        col += vec3(1.0, 0.95, 0.88) * coreHot * 0.42;

        // 00:10 全景模式下，仅在球底与树尖交汇处点亮暖白金光核，保留上半球清晰星云纹理！
        float bottomFlare = smoothstep(0.02, -0.88, vLocalPos.y) * uWideMode;
        col = mix(col, vec3(1.0, 0.96, 0.86), bottomFlare * 0.82);

        // 锐利通透的冰白玻璃球折射边缘（fresnel 细边）+ 许愿落球超新星璀璨脉动
        float rimLine = pow(1.0 - ndotv, 4.2);
        col = mix(col, vec3(0.86, 0.92, 1.0), clamp(fresnel * 0.55 + rimLine * 0.78 + uWishImpact * 0.32, 0.0, 0.95));

        gl_FragColor = vec4(col * (0.86 + bottomFlare * 0.25 + uWishImpact * 0.45), uOpacity * 0.93);
      }
    `,
    transparent: true,
    blending: THREE.NormalBlending,
    depthWrite: false,
  });
  const innerOrb = new THREE.Mesh(innerGeo, innerMat);
  innerOrb.renderOrder = 2;
  group.add(innerOrb);

  // ===== 2. 极薄水晶玻璃外壳高光 =====
  const shellGeo = new THREE.SphereGeometry(0.482, 56, 56);
  const shellMat = new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 0 },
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
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        if (uOpacity <= 0.004) discard;
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vViewDir);
        float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.6);
        vec3 L = normalize(vec3(-0.35, 0.72, 0.85));
        float spec = pow(max(dot(reflect(-L, N), V), 0.0), 42.0);
        vec3 col = vec3(0.84, 0.90, 1.0) * fresnel * 0.92 + vec3(1.0, 0.98, 0.95) * spec * 0.65;
        gl_FragColor = vec4(col, clamp(fresnel * 0.62 + spec * 0.52, 0.0, 0.92) * uOpacity);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const crystalShell = new THREE.Mesh(shellGeo, shellMat);
  crystalShell.renderOrder = 3;
  group.add(crystalShell);

  // ===== 3. 5,600 颗发丝级精细双层蕾丝星海光冕（1:1 复刻 step_35.png & step_35_shot_3.png 细碎金银星环云！） =====
  const haloCount = Math.round(5600 * scale);
  const haloPos = new Float32Array(haloCount * 3);
  const haloCol = new Float32Array(haloCount * 3);
  const haloSeed = new Float32Array(haloCount * 3);

  const cGold = new THREE.Color('#fde68a');
  const cAmber = new THREE.Color('#f59e0b');
  const cWhite = new THREE.Color('#ffffff');
  const cLav = new THREE.Color('#d8b4fe');
  const cIce = new THREE.Color('#bae6fd');

  for (let i = 0; i < haloCount; i++) {
    const angle = rand() * Math.PI * 2;
    const layer = rand();
    let r;
    let spreadZ;
    if (layer < 0.36) {
      // 外圈精致蕾丝星环边（step_35.png 外缘清晰的一圈银紫流金细环！）
      const wave = 0.025 * Math.sin(angle * 3.0 + 0.6) + 0.015 * Math.cos(angle * 7.0);
      r = 0.68 + wave + (rand() + rand() - 1.0) * 0.055;
      spreadZ = (rand() - 0.5) * 0.14;
    } else if (layer < 0.78) {
      // 中层涡旋微星云带（紧抱天球四周旋转的细密星尘）
      const swirlR = 0.51 + Math.pow(rand(), 1.15) * 0.24;
      const wisp = 0.028 * Math.sin(angle * 4.0 - swirlR * 9.0);
      r = swirlR + wisp;
      spreadZ = (rand() + rand() - 1.0) * 0.26;
    } else {
      // 最外围飞散细碎微星尘
      r = 0.72 + Math.pow(rand(), 1.8) * 0.26;
      spreadZ = (rand() + rand() - 1.0) * 0.36;
    }

    haloPos[i * 3] = Math.cos(angle) * r;
    haloPos[i * 3 + 1] = Math.sin(angle) * r;
    haloPos[i * 3 + 2] = spreadZ;

    // 极细微针尖星点（杜绝近景变成粗大圆点！）
    haloSeed[i * 3] = 0.16 + Math.pow(rand(), 3.8) * 0.68;
    haloSeed[i * 3 + 1] = rand() * Math.PI * 2;
    haloSeed[i * 3 + 2] = rand();

    const s = haloSeed[i * 3 + 2];
    const col = s < 0.34 ? cWhite : s < 0.64 ? cGold : s < 0.80 ? cLav : s < 0.92 ? cIce : cAmber;
    haloCol[i * 3] = col.r;
    haloCol[i * 3 + 1] = col.g;
    haloCol[i * 3 + 2] = col.b;
  }

  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPos, 3));
  haloGeo.setAttribute('color', new THREE.BufferAttribute(haloCol, 3));
  haloGeo.setAttribute('aSeed', new THREE.BufferAttribute(haloSeed, 3));

  const haloMat = new THREE.ShaderMaterial({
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
        float spin = uTime * (0.14 + aSeed.z * 0.16);
        float cs = cos(spin);
        float ss = sin(spin);
        vec3 p = vec3(
          position.x * cs - position.y * ss,
          position.x * ss + position.y * cs,
          position.z
        );
        vTw = 0.42 + 0.58 * sin(uTime * (3.2 + aSeed.z * 4.2) + aSeed.y);
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        // 严格钳制最大像素为 6.2px，近景特写下如真实星空钻石粉尘般极其细腻！
        gl_PointSize = clamp(aSeed.x * uPixelRatio * (18.5 / max(-mvPosition.z, 0.75)), 1.0, 6.2);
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
        gl_FragColor = vec4(vColor * (1.08 + tex.r * 0.72), tex.a * vTw * uOpacity * 0.96);
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const haloCloud = new THREE.Points(haloGeo, haloMat);
  haloCloud.renderOrder = 1;
  group.add(haloCloud);

  // 环绕天球的极细银紫蕾丝双雾环（精确复刻 step_35.png 球外那圈轻盈柔和的蕾丝光环！）
  const haloRingGeo = new THREE.RingGeometry(0.49, 0.88, 128, 1);
  const haloRingMat = new THREE.ShaderMaterial({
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
        float r = length(vPos.xy);
        float a = atan(vPos.y, vPos.x);
        float innerMist = exp(-pow((r - 0.56) / 0.11, 2.0)) * 0.45;
        float laceRing = exp(-pow((r - 0.69 - 0.018 * sin(a * 3.0 + 0.6)) / 0.045, 2.0)) * 0.85;
        float wisp = 0.62 + 0.38 * sin(a * 5.0 - uTime * 1.2 + r * 12.0);
        vec3 col = mix(vec3(0.68, 0.68, 0.96), vec3(0.98, 0.88, 0.68), 0.5 + 0.5 * cos(a * 2.0 - 0.5));
        float alpha = (innerMist + laceRing) * wisp * uOpacity * 0.24;
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const haloFogRing = new THREE.Mesh(haloRingGeo, haloRingMat);
  haloFogRing.renderOrder = 1;
  group.add(haloFogRing);

  // ===== 4. 00:10 全景专属极细 360° 金白太阳放射神光 & 底部衔接星核 =====
  const raysMatA = new THREE.SpriteMaterial({
    map: sunburstTex,
    color: new THREE.Color('#fffbeb'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sunburstA = new THREE.Sprite(raysMatA);
  sunburstA.position.z = -0.16;
  sunburstA.renderOrder = 0;
  group.add(sunburstA);

  const raysMatB = new THREE.SpriteMaterial({
    map: sunburstTex,
    color: new THREE.Color('#fde68a'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sunburstB = new THREE.Sprite(raysMatB);
  sunburstB.position.z = -0.20;
  sunburstB.renderOrder = 0;
  group.add(sunburstB);

  const baseFlareMat = new THREE.SpriteMaterial({
    map: starTex,
    color: new THREE.Color('#fff7d6'),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const baseFlare = new THREE.Sprite(baseFlareMat);
  baseFlare.position.set(0, -0.34, 0.14);
  baseFlare.renderOrder = 5;
  group.add(baseFlare);

  function applyPalette(palette) {
    innerMat.uniforms.uVoidCol.value.copy(palette.orbVoid);
    innerMat.uniforms.uBlueCol.value.copy(palette.orbBlue);
    innerMat.uniforms.uVioletCol.value.copy(palette.orbViolet);
    innerMat.uniforms.uPeachCol.value.copy(palette.orbPeach);
    raysMatA.color.copy(palette.sunburstA);
    raysMatB.color.copy(palette.sunburstB);
    baseFlareMat.color.copy(palette.sunburstA);
  }

  function update(t, morph, wishImpact = 0.0) {
    // 1:1 复刻原片三段式天球封神高潮 (step_83_shot_2 ~ shot_10)：
    // 1. 10.10s ~ 10.75s (shot_2): 5,600 颗星海蕾丝光环率先在树尖四周凝结成型！
    // 2. 10.60s ~ 11.80s (shot_3~4): 透明深空星云玻璃球于光环中央凝实并微胀至全屏视觉高潮！
    // 3. 11.75s ~ 12.60s (shot_5~6): 树尖交汇处骤然迸发满屏 360° 炽烈金白太阳神光，随即无缝拉远揭示全景神树！
    const haloVis = smoothstep(10.05, 10.55, t) * smoothstep(0.75, 0.98, morph);
    group.visible = haloVis > 0.004;
    if (!group.visible) return;

    const orbBodyVis = smoothstep(10.52, 11.08, t);
    const burstSurge = smoothstep(11.68, 12.08, t) * (1.0 - smoothstep(12.22, 13.05, t));
    const wideMode = smoothstep(12.20, 13.45, t);
    const swell =
      1.0 +
      smoothstep(10.90, 11.55, t) * (1.0 - smoothstep(11.95, 12.75, t)) * 0.14 +
      wishImpact * 0.18;
    const pop = lerp(0.68, 1.0, orbBodyVis) * swell;

    innerOrb.visible = orbBodyVis > 0.004;
    crystalShell.visible = orbBodyVis > 0.004;
    innerOrb.scale.setScalar(pop);
    crystalShell.scale.setScalar(pop);

    const haloPop = lerp(0.85, 1.04, smoothstep(10.05, 11.35, t)) * swell;
    haloCloud.scale.setScalar(haloPop);
    haloFogRing.scale.setScalar(haloPop);

    innerMat.uniforms.uTime.value = t;
    innerMat.uniforms.uOpacity.value = orbBodyVis;
    innerMat.uniforms.uWideMode.value = Math.max(wideMode, burstSurge * 0.38);
    innerMat.uniforms.uWishImpact.value = wishImpact;
    shellMat.uniforms.uOpacity.value = orbBodyVis;

    // 12.09s 神光爆发后蕾丝光环柔和淡退，突出 360° 放射太阳神光！
    const haloFade = 1.0 - wideMode * 0.42 - burstSurge * 0.35 + wishImpact * 0.45;
    haloMat.uniforms.uTime.value = t;
    haloMat.uniforms.uOpacity.value = haloVis * clamp(haloFade, 0.35, 1.0);
    haloRingMat.uniforms.uTime.value = t;
    haloRingMat.uniforms.uOpacity.value = haloVis * clamp(lerp(1.0, 0.22, Math.max(wideMode, burstSurge)) + wishImpact * 0.45, 0.0, 1.0);

    // 12.09s (step_83_shot_5) 满屏爆发丝滑 360° 太阳神光且完整保留球内深空蓝紫桃白星云层次！
    const rayActive = Math.max(burstSurge, wideMode, wishImpact);
    const rayScale = lerp(2.2, 5.4, wideMode) + burstSurge * 2.1 + wishImpact * 2.3;
    sunburstA.visible = rayActive > 0.01;
    sunburstB.visible = rayActive > 0.01;
    sunburstA.scale.set(rayScale, rayScale, 1);
    raysMatA.rotation = t * 0.035;
    raysMatA.opacity = clamp(burstSurge * 0.92 + wideMode * 0.96 + wishImpact * 0.35, 0.0, 1.0);

    sunburstB.scale.set(rayScale * 0.82, rayScale * 0.82, 1);
    raysMatB.rotation = -t * 0.055 + 0.35;
    raysMatB.opacity = clamp(burstSurge * 0.72 + wideMode * 0.68 + wishImpact * 0.45, 0.0, 0.98);

    baseFlare.scale.setScalar(lerp(0.45, 1.25, wideMode) + burstSurge * 0.65 + wishImpact * 0.75);
    baseFlareMat.opacity = clamp(orbBodyVis * 0.22 + burstSurge * 0.76 + wideMode * 0.90 + wishImpact * 0.45, 0.0, 1.0);
  }

  function onResize() {
    haloMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio, 1.5);
  }

  return { group, applyPalette, update, onResize };
}
