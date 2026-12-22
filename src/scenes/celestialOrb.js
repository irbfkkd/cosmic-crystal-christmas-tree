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
  // 3.0 精调定位于 y = 7.31（半径 0.48 -> 下缘 y = 6.83），与树尖 y = 6.84 毫米级完美吻合，彻底杜绝穿入球壁！
  group.position.set(0, 7.31, 0);

  const rand = createRNG(20261211);
  const scale = CONFIG.particleScale;

  // ===== 1. 博物馆级深空玻璃星云天球（球内含双层视差微星星座 + 冰蓝极光云弧 + 暖桃星系核 + 锐利晶莹玻璃边！） =====
  const innerGeo = new THREE.SphereGeometry(0.48, 64, 64);
  const innerMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uWideMode: { value: 0 },
      uWishImpact: { value: 0 },
      uVoidCol: { value: new THREE.Color('#090e2b') },
      uBlueCol: { value: new THREE.Color('#3b82f6') },
      uVioletCol: { value: new THREE.Color('#7c5cff') },
      uPeachCol: { value: new THREE.Color('#ffd6b3') },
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
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = p * 2.06 + vec3(0.42, -0.31, 0.27);
          a *= 0.5;
        }
        return v;
      }

      // 球内 3D 视差针尖微星星座层（三层深浅视差，拉近观赏可见球内真实繁星浮沉！）
      float innerStarLayer(vec3 p, float gridScale, float t) {
        vec3 g = p * gridScale;
        vec3 cell = floor(g);
        vec3 f = fract(g) - 0.5;
        float h = hash(cell);
        if (h < 0.70) return 0.0;
        vec3 jitter = vec3(hash(cell + 1.3), hash(cell + 2.7), hash(cell + 4.1)) - 0.5;
        float d = length(f - jitter * 0.56);
        float tw = 0.52 + 0.48 * sin(t * (3.0 + h * 5.2) + h * 42.0);
        return exp(-d * d * 96.0) * smoothstep(0.70, 0.99, h) * tw;
      }

      void main() {
        if (uOpacity <= 0.004) discard;
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.8);

        // 2.0 升级：5 阶丝绒域扭曲微缩螺旋星系（彻底消除生硬紫色色块，还原韦伯望远镜级丝缕星云！）
        float t = uTime * 0.18;
        vec3 sp = vLocalPos * 2.30 - V * 0.38;
        float ang = atan(sp.y + 0.08, sp.x + 0.14);
        float rad = length(sp.xy - vec2(-0.14, -0.08));
        float swirlA = ang + rad * 2.45 - t * 0.58;
        vec3 swirled = vec3(cos(swirlA) * rad, sin(swirlA) * rad, sp.z);

        float warp = fbm(swirled * 1.15 + vec3(t * 0.24, -t * 0.18, 0.0));
        float n1 = fbm(swirled * 1.65 + vec3(warp * 1.35, -warp * 1.1, t * 0.14));
        float n2 = fbm(sp * 2.45 + vec3(-t * 0.20, t * 0.28, n1 * 1.45));
        float spiralArm = pow(0.5 + 0.5 * sin(ang * 2.0 - rad * 5.2 + warp * 3.4 - t), 1.8);
        float fineWisp = pow(clamp(n1 * 0.65 + n2 * 0.45, 0.0, 1.0), 2.1);

        // 深邃丝绒宇宙空洞底色 + 丝滑渐变的宝蓝/冰青/紫晶云缕（单层平滑过渡，零硬边界色块！）
        vec3 voidIndigo = uVoidCol * 0.34;
        vec3 cosmicBlue = uBlueCol;
        vec3 electricCyan = mix(uBlueCol, vec3(0.56, 0.92, 1.0), 0.68);
        vec3 twilightViolet = mix(uVioletCol, vec3(0.86, 0.68, 1.0), 0.25);
        vec3 peachCore = uPeachCol;

        vec3 col = mix(voidIndigo, cosmicBlue * 0.88, pow(n1, 1.45));
        // 丝滑柔和的紫晶尘埃带（与旋臂相融，绝不出现剪纸状紫色硬斑！）
        col = mix(col, twilightViolet * 0.82, clamp(pow(n2, 1.9) * (0.45 + 0.55 * spiralArm) * 0.62, 0.0, 0.58));
        col += electricCyan * fineWisp * spiralArm * 0.46;

        // 上右方璀璨冰青星云弧（1:1 复刻 step_83_shot_4 上方湛蓝冰青极光！）
        float upperCyanPos = length(vLocalPos.xy - vec2(0.12, 0.34));
        float upperCyan = exp(-upperCyanPos * upperCyanPos * 4.6) * (0.35 + 0.65 * n1);
        col += electricCyan * upperCyan * 0.88;

        // 3.0 升级：紧致雕琢的韦伯级棒旋星系黄金玫瑰核 + 细腻暗尘埃衬托（彻底告别过曝大片白块，保留 90% 深邃宝蓝星海！）
        float coreDist = length(vLocalPos.xy - vec2(-0.14, -0.06));
        float barShape = exp(-(pow((vLocalPos.x + 0.14) * 5.2, 2.0) + pow((vLocalPos.y + 0.06) * 9.5, 2.0)));
        float dustCarve = smoothstep(0.26, 0.72, fbm(swirled * 2.8 + vec3(1.2, -0.8, 0.4)));
        float coreGlow = exp(-coreDist * coreDist * 18.5) * pow(ndotv, 0.65) * (0.65 + 0.35 * dustCarve);
        float coreHot = (exp(-coreDist * coreDist * 58.0) + barShape * 0.38) * ndotv;
        col = mix(col, peachCore, clamp(coreGlow * 0.78, 0.0, 0.80));
        col += vec3(1.0, 0.94, 0.84) * coreHot * 0.42;

        // 球内三层 3D 视差闪烁微型星海（远/中/近不同视差深度！）
        float starsDeep = innerStarLayer(vLocalPos - V * 0.62 + vec3(t * 0.05, 0.0, 0.0), 10.5, uTime * 0.85);
        float starsMid = innerStarLayer(vLocalPos - V * 0.38 - vec3(0.0, t * 0.06, 0.0), 16.0, uTime * 1.1);
        float starsNear = innerStarLayer(vLocalPos - V * 0.16 + vec3(-t * 0.04, t * 0.04, 0.0), 23.0, uTime * 1.35);
        vec3 starSparkle = vec3(0.95, 0.98, 1.0) * (starsDeep * 1.65 + starsMid * 1.45 + starsNear * 1.15) * pow(ndotv, 0.42);
        col += starSparkle;

        // 水晶球玻璃上缘焦散折射亮弧（博物馆级手工水晶球质感！）
        float causticArc = exp(-pow((vLocalPos.y - 0.52) * 5.0, 2.0)) * exp(-pow((vLocalPos.x - 0.22) * 3.4, 2.0)) * (1.0 - ndotv) * 1.6;
        col += vec3(0.82, 0.94, 1.0) * causticArc * 0.42;

        // 全景模式下仅在最底部与树尖接吻处点亮微巧钻石光核，完整保留 90% 球体深空宝蓝星云质感！
        float bottomKiss = smoothstep(-0.56, -0.98, vLocalPos.y) * uWideMode;
        col = mix(col, vec3(1.0, 0.97, 0.92), bottomKiss * 0.52);

        // 极清透水晶玻璃色散细边（带极轻微虹彩折射！）+ 许愿落球超新星脉动
        float rimLine = pow(1.0 - ndotv, 4.4);
        vec3 rimPrism = mix(vec3(0.76, 0.92, 1.0), vec3(0.98, 0.88, 1.0), 0.5 + 0.5 * sin(ang * 2.0 + uTime));
        col = mix(col, rimPrism, clamp(fresnel * 0.38 + rimLine * 0.92 + uWishImpact * 0.34, 0.0, 0.98));

        // 凝结初期以星云高光与玻璃边率先流光显影，绝不出现生硬平涂灰黑圆盘！
        float lumMask = clamp(0.45 + uOpacity * 0.55 + rimLine * 0.5 + coreGlow * 0.4 + upperCyan * 0.4, 0.0, 1.0);
        float alpha = smoothstep(0.0, 0.85, uOpacity) * lumMask * 0.95;
        gl_FragColor = vec4(col * (0.96 + bottomKiss * 0.16 + uWishImpact * 0.48), alpha);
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
  const shellGeo = new THREE.SphereGeometry(0.494, 56, 56);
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
        // 3.0 升级：多频丝缕涡旋蕾丝星云环（告别 10:65 呆板灰白甜甜圈，呈现正在坍缩凝聚的璀璨星系胚胎！）
        float spiral1 = sin(a * 5.0 - uTime * 1.8 + r * 22.0);
        float spiral2 = cos(a * 9.0 + uTime * 1.2 - r * 30.0);
        float waveR1 = 0.59 + 0.026 * sin(a * 3.0 - uTime * 0.9) + 0.014 * spiral1;
        float waveR2 = 0.69 + 0.022 * cos(a * 4.0 + uTime * 0.7) - 0.012 * spiral2;
        float filamentA = exp(-pow((r - waveR1) / 0.026, 2.0)) * (0.55 + 0.45 * spiral1);
        float filamentB = exp(-pow((r - waveR2) / 0.032, 2.0)) * (0.50 + 0.50 * spiral2);
        float innerMist = exp(-pow((r - 0.53) / 0.055, 2.0)) * (0.28 + 0.22 * spiral1);
        vec3 colA = vec3(0.42, 0.78, 1.0);
        vec3 colB = vec3(0.84, 0.66, 1.0);
        vec3 colGold = vec3(1.0, 0.90, 0.68);
        vec3 col = mix(colA, colB, 0.5 + 0.5 * cos(a * 2.0 - uTime * 0.5));
        col = mix(col, colGold, clamp(pow(max(0.0, spiral1 * spiral2), 1.5) * 0.75, 0.0, 0.75));
        float alpha = (innerMist + filamentA * 0.95 + filamentB * 0.72) * uOpacity * 0.24;
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(col * 1.24, alpha);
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
  baseFlare.position.set(0, -0.45, 0.14);
  baseFlare.renderOrder = 5;
  group.add(baseFlare);

  // ===== 5. 2.0 升级：终章专属双层极细高定钻晶星仪轨道环（13.2s+ 优雅环绕天球，滚轮拉近观赏堪称惊艳！） =====
  function createOrbAstrolabeRing(radius, tube, tiltX, tiltZ, colHex) {
    const geo = new THREE.TorusGeometry(radius, tube, 12, 128);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uColor: { value: new THREE.Color(colHex) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vPos;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        void main() {
          vPos = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vViewDir = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uColor;
        varying vec3 vPos;
        varying vec3 vNormalW;
        varying vec3 vViewDir;
        void main() {
          if (uOpacity <= 0.004) discard;
          float a = atan(vPos.y, vPos.x);
          // 沿星环游走的流光高光星节 + 柔和金属微光
          float pulse1 = pow(0.5 + 0.5 * sin(a * 2.0 - uTime * 1.45), 6.0);
          float pulse2 = pow(0.5 + 0.5 * cos(a * 5.0 + uTime * 0.9), 4.0) * 0.45;
          float glint = 0.32 + pulse1 * 0.85 + pulse2;
          vec3 col = mix(uColor, vec3(1.0), clamp(pulse1 * 0.85, 0.0, 1.0));
          gl_FragColor = vec4(col * 1.35, clamp(glint * uOpacity, 0.0, 0.92));
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.set(tiltX, 0, tiltZ);
    mesh.renderOrder = 4;
    mesh.visible = false;
    return mesh;
  }

  const orbRingA = createOrbAstrolabeRing(0.62, 0.0048, Math.PI * 0.41, 0.34, '#fde68a');
  const orbRingB = createOrbAstrolabeRing(0.73, 0.0038, Math.PI * 0.58, -0.44, '#bae6fd');
  group.add(orbRingA, orbRingB);

  function applyPalette(palette) {
    innerMat.uniforms.uVoidCol.value.copy(palette.orbVoid);
    innerMat.uniforms.uBlueCol.value.copy(palette.orbBlue);
    innerMat.uniforms.uVioletCol.value.copy(palette.orbViolet);
    innerMat.uniforms.uPeachCol.value.copy(palette.orbPeach);
    raysMatA.color.copy(palette.sunburstA);
    raysMatB.color.copy(palette.sunburstB);
    baseFlareMat.color.copy(palette.sunburstA);
    orbRingA.material.uniforms.uColor.value.copy(palette.wishTint);
    orbRingB.material.uniforms.uColor.value.copy(palette.canopyEdge);
  }

  function update(t, morph, wishImpact = 0.0) {
    // 1:1 复刻原片三段式天球封神高潮 (step_83_shot_2 ~ shot_10)：
    // 1. 10.05s ~ 10.75s (shot_2): 5,600 颗清冽星海蕾丝空心光环率先于树尖之上凝结（内部纯黑星空，绝无暗灰圆盘！）
    // 2. 10.75s ~ 11.80s (shot_3~4): 深空玻璃星云天球从光环中央璀璨凝实并微胀至全屏视觉高潮！
    // 3. 11.75s ~ 12.60s (shot_5~6): 树尖吻合处骤然迸发满屏 360° 丝雾光学衍射神光，随即无缝拉远揭示全景神树！
    const haloVis = smoothstep(10.05, 10.55, t) * smoothstep(0.75, 0.98, morph);
    group.visible = haloVis > 0.004;
    if (!group.visible) return;

    const orbBodyVis = smoothstep(10.74, 11.35, t);
    const burstSurge = smoothstep(11.70, 12.08, t) * (1.0 - smoothstep(12.24, 13.05, t));
    const wideMode = smoothstep(12.25, 13.55, t);
    const swell =
      1.0 +
      smoothstep(10.95, 11.55, t) * (1.0 - smoothstep(11.95, 12.75, t)) * 0.13 +
      wishImpact * 0.18;
    const pop = lerp(0.78, 1.0, orbBodyVis) * swell;

    innerOrb.visible = orbBodyVis > 0.004;
    crystalShell.visible = orbBodyVis > 0.004;
    innerOrb.scale.setScalar(pop);
    crystalShell.scale.setScalar(pop);

    const haloPop = lerp(0.86, 1.02, smoothstep(10.05, 11.35, t)) * swell;
    haloCloud.scale.setScalar(haloPop);
    haloFogRing.scale.setScalar(haloPop);

    innerMat.uniforms.uTime.value = t;
    innerMat.uniforms.uOpacity.value = orbBodyVis;
    innerMat.uniforms.uWideMode.value = Math.max(wideMode, burstSurge * 0.35);
    innerMat.uniforms.uWishImpact.value = wishImpact;
    shellMat.uniforms.uOpacity.value = orbBodyVis;

    // 12.09s 神光爆发后蕾丝光环柔和收敛，保持球体清透质感
    const haloFade = 1.0 - wideMode * 0.48 - burstSurge * 0.32 + wishImpact * 0.45;
    haloMat.uniforms.uTime.value = t;
    haloMat.uniforms.uOpacity.value = haloVis * clamp(haloFade, 0.32, 1.0);
    haloRingMat.uniforms.uTime.value = t;
    haloRingMat.uniforms.uOpacity.value = haloVis * clamp(lerp(1.0, 0.18, Math.max(wideMode, burstSurge)) + wishImpact * 0.45, 0.0, 1.0);

    // 12.09s 满屏爆发丝雾 360° 光学衍射神光，拉远至 14.5s+ 收敛为精致轻盈高定星冕（绝非夸张尖刺太阳贴纸！）
    const rayActive = Math.max(burstSurge, wideMode, wishImpact);
    const rayScale = lerp(2.0, 3.65, wideMode) + burstSurge * 3.15 + wishImpact * 2.1;
    sunburstA.visible = rayActive > 0.01;
    sunburstB.visible = rayActive > 0.01;
    sunburstA.scale.set(rayScale, rayScale, 1);
    raysMatA.rotation = t * 0.032;
    raysMatA.opacity = clamp(burstSurge * 0.96 + wideMode * 0.78 + wishImpact * 0.38, 0.0, 1.0);

    sunburstB.scale.set(rayScale * 0.80, rayScale * 0.80, 1);
    raysMatB.rotation = -t * 0.048 + 0.35;
    raysMatB.opacity = clamp(burstSurge * 0.78 + wideMode * 0.52 + wishImpact * 0.45, 0.0, 0.95);

    // 紧收在球底与树尖接吻处（y = -0.47），在 12:15 神光爆发和 15:80 全景下均完整保留深空蓝紫天球晶莹质感！
    baseFlare.position.set(0, -0.47, 0.14);
    baseFlare.scale.setScalar(lerp(0.22, 0.44, wideMode) + burstSurge * 0.44 + wishImpact * 0.48);
    baseFlareMat.opacity = clamp(orbBodyVis * 0.12 + burstSurge * 0.68 + wideMode * 0.48 + wishImpact * 0.40, 0.0, 0.88);

    // 终章专属双层钻晶星仪微环（13.2s+ 优雅显现，许愿撞击时同步流光增亮！）
    const ringVis = smoothstep(13.25, 14.75, t);
    orbRingA.visible = ringVis > 0.004;
    orbRingB.visible = ringVis > 0.004;
    if (orbRingA.visible) {
      orbRingA.rotation.y = t * 0.24;
      orbRingB.rotation.y = -t * 0.19;
      orbRingA.scale.setScalar(1.0 + wishImpact * 0.14);
      orbRingB.scale.setScalar(1.0 + wishImpact * 0.22);
      orbRingA.material.uniforms.uTime.value = t;
      orbRingA.material.uniforms.uOpacity.value = ringVis * (0.48 + wishImpact * 0.45);
      orbRingB.material.uniforms.uTime.value = t;
      orbRingB.material.uniforms.uOpacity.value = ringVis * (0.38 + wishImpact * 0.45);
    }
  }

  function onResize() {
    haloMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio, 1.5);
  }

  return { group, applyPalette, update, onResize };
}
