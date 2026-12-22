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
export function createBigBangIntro({ starTex, glintTex, streakTex, nebulaTex }) {
  const group = new THREE.Group();
  const rand = createRNG(20260001);
  const scale = CONFIG.particleScale;

  // ===== 0. 2.2 升级：00:00.0 ~ 00:02.6「绚烂星河引力汇聚」2,600 道炫彩星尘 + 200 颗四芒钻星 + 6 道划空开场流星！ =====
  const infallCount = Math.round(2600 * scale);
  const infMeta = new Float32Array(infallCount * 4); // x: baseR, y: baseAngle, z: speed, w: zSpread
  const infSeed = new Float32Array(infallCount * 3); // x: size, y: phase, z: colorSeed
  const infCol = new Float32Array(infallCount * 3);
  const infDummy = new Float32Array(infallCount * 3);

  const icPure = new THREE.Color('#ffffff');
  const icSapphire = new THREE.Color('#60a5fa');
  const icCyan = new THREE.Color('#38bdf8');
  const icLav = new THREE.Color('#c084fc');
  const icRose = new THREE.Color('#f472b6');
  const icGold = new THREE.Color('#fde047');

  for (let i = 0; i < infallCount; i++) {
    const arm = i % 3;
    const u = Math.pow(rand(), 0.78);
    const baseR = 0.55 + u * 9.2;
    const armA = (arm / 3) * Math.PI * 2 + Math.log(baseR + 0.5) * 2.15 + (rand() + rand() - 1.0) * (0.36 + u * 0.55);
    infMeta[i * 4] = baseR;
    infMeta[i * 4 + 1] = armA;
    infMeta[i * 4 + 2] = 0.28 + rand() * 0.44;
    infMeta[i * 4 + 3] = (rand() + rand() - 1.0) * (0.45 + u * 2.8);

    infSeed[i * 3] = 0.30 + Math.pow(rand(), 3.0) * 1.48;
    infSeed[i * 3 + 1] = rand() * Math.PI * 2;
    infSeed[i * 3 + 2] = rand();

    const s = infSeed[i * 3 + 2];
    const col =
      s < 0.26 ? icPure : s < 0.46 ? icCyan : s < 0.64 ? icSapphire : s < 0.78 ? icLav : s < 0.90 ? icGold : icRose;
    infCol[i * 3] = col.r;
    infCol[i * 3 + 1] = col.g;
    infCol[i * 3 + 2] = col.b;
  }

  const infGeo = new THREE.BufferGeometry();
  infGeo.setAttribute('position', new THREE.BufferAttribute(infDummy, 3));
  infGeo.setAttribute('aMeta', new THREE.BufferAttribute(infMeta, 4));
  infGeo.setAttribute('aSeed', new THREE.BufferAttribute(infSeed, 3));
  infGeo.setAttribute('color', new THREE.BufferAttribute(infCol, 3));

  const infMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPull: { value: 0 },
      uOpacity: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
      uMap: { value: starTex },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uPull;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        // 粒子沿宇宙对数螺旋轨缓缓向奇点坍缩吸入，越靠近奇点旋转越快、星辉越炽！
        float cycle = fract(aSeed.z + uTime * aMeta.z * 0.26);
        float pullFac = mix(1.0, 0.22, pow(uPull, 1.45));
        float r = aMeta.x * (1.0 - cycle * 0.62) * pullFac + 0.08;
        float spin = uTime * (0.35 + (1.4 / (r + 0.45))) + uPull * 1.85;
        float ang = aMeta.y + spin;

        // 微微倾斜 18° 呈 3D 立体宇宙星河视角
        float x = cos(ang) * r;
        float yFlat = sin(ang) * r;
        float zFlat = aMeta.w * pullFac * (1.0 - cycle * 0.5);
        vec3 pos = vec3(x, yFlat * 0.64 + zFlat * 0.26, yFlat * 0.36 - zFlat * 0.65);

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        float tw = 0.48 + 0.52 * sin(uTime * (2.6 + aSeed.z * 4.0) + aSeed.y);
        float coreBoost = exp(-r * 0.45);
        float env = smoothstep(0.0, 0.12, cycle) * smoothstep(1.0, 0.78, cycle);

        vColor = mix(color, vec3(1.0, 0.98, 1.0), coreBoost * 0.65);
        vAlpha = tw * env * (0.58 + coreBoost * 0.65);

        float sz = aSeed.x * (1.0 + coreBoost * 0.85) * uPixelRatio * (34.0 / max(-mvPosition.z, 1.2));
        gl_PointSize = clamp(sz, 1.0, 11.5);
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
        gl_FragColor = vec4(vColor * (1.05 + tex.r * 0.72), tex.a * vAlpha * uOpacity);
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const infallRiver = new THREE.Points(infGeo, infMat);
  infallRiver.frustumCulled = false;
  infallRiver.renderOrder = 6;
  group.add(infallRiver);

  // 200 颗随星河旋臂璀璨闪耀的四芒钻石亮星（赋予 00:00~02:60 珠宝星海级绚烂！）
  const infGlintCount = Math.round(200 * Math.max(scale, 0.75));
  const igMeta = new Float32Array(infGlintCount * 4);
  const igSeed = new Float32Array(infGlintCount * 3);
  const igCol = new Float32Array(infGlintCount * 3);
  const igDummy = new Float32Array(infGlintCount * 3);
  for (let i = 0; i < infGlintCount; i++) {
    const arm = i % 3;
    const u = Math.pow(rand(), 0.72);
    const baseR = 0.8 + u * 8.4;
    igMeta[i * 4] = baseR;
    igMeta[i * 4 + 1] = (arm / 3) * Math.PI * 2 + Math.log(baseR + 0.5) * 2.15 + (rand() - 0.5) * 0.65;
    igMeta[i * 4 + 2] = 0.24 + rand() * 0.36;
    igMeta[i * 4 + 3] = (rand() - 0.5) * 2.2;
    igSeed[i * 3] = 2.0 + Math.pow(rand(), 2.2) * 3.4;
    igSeed[i * 3 + 1] = rand() * Math.PI * 2;
    igSeed[i * 3 + 2] = rand();
    const s = igSeed[i * 3 + 2];
    const col = s < 0.34 ? icPure : s < 0.58 ? icCyan : s < 0.78 ? icGold : s < 0.90 ? icRose : icLav;
    igCol[i * 3] = col.r;
    igCol[i * 3 + 1] = col.g;
    igCol[i * 3 + 2] = col.b;
  }
  const igGeo = new THREE.BufferGeometry();
  igGeo.setAttribute('position', new THREE.BufferAttribute(igDummy, 3));
  igGeo.setAttribute('aMeta', new THREE.BufferAttribute(igMeta, 4));
  igGeo.setAttribute('aSeed', new THREE.BufferAttribute(igSeed, 3));
  igGeo.setAttribute('color', new THREE.BufferAttribute(igCol, 3));
  const igMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPull: { value: 0 },
      uOpacity: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) },
      uMap: { value: glintTex || starTex },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aMeta;
      attribute vec3 aSeed;
      uniform float uTime;
      uniform float uPull;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float cycle = fract(aSeed.z + uTime * aMeta.z * 0.22);
        float pullFac = mix(1.0, 0.28, pow(uPull, 1.4));
        float r = aMeta.x * (1.0 - cycle * 0.55) * pullFac + 0.16;
        float ang = aMeta.y + uTime * (0.32 + 1.1 / (r + 0.5)) + uPull * 1.5;
        float x = cos(ang) * r;
        float yFlat = sin(ang) * r;
        vec3 pos = vec3(x, yFlat * 0.66 + aMeta.w * 0.24, yFlat * 0.34 - aMeta.w * 0.55);
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        float tw = 0.42 + 0.58 * pow(0.5 + 0.5 * sin(uTime * (3.2 + aSeed.z * 4.0) + aSeed.y), 1.8);
        float env = smoothstep(0.0, 0.14, cycle) * smoothstep(1.0, 0.78, cycle);
        vColor = color * (1.15 + tw * 0.45);
        vAlpha = tw * env * 0.92;
        gl_PointSize = clamp(aSeed.x * (0.75 + tw * 0.4) * uPixelRatio * (38.0 / max(-mvPosition.z, 1.4)), 2.0, 34.0);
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
  const infallGlints = new THREE.Points(igGeo, igMat);
  infallGlints.frustumCulled = false;
  infallGlints.renderOrder = 7;
  group.add(infallGlints);

  // 6 道于 00:00.4 ~ 00:04.3 优雅划破天幕的开场深空流星（让前 4 秒星空活起来！）
  const introMeteorDefs = [
    { t0: 0.35, dur: 1.05, sx: 6.2, sy: 3.4, ex: -1.8, ey: 0.6, z: -5.5, col: '#bae6fd' },
    { t0: 0.95, dur: 1.10, sx: -5.8, sy: 2.9, ex: 1.4, ey: -0.4, z: -6.2, col: '#fde68a' },
    { t0: 1.65, dur: 0.95, sx: 5.5, sy: -2.4, ex: -1.2, ey: 0.4, z: -5.8, col: '#f9a8d4' },
    { t0: 2.85, dur: 0.95, sx: -6.4, sy: 3.6, ex: 2.4, ey: 1.2, z: -6.5, col: '#7dd3fc' },
    { t0: 3.25, dur: 0.90, sx: 6.8, sy: 3.2, ex: -1.5, ey: 0.8, z: -6.0, col: '#fde68a' },
    { t0: 3.60, dur: 0.85, sx: -5.4, sy: -2.2, ex: 3.2, ey: -0.6, z: -6.2, col: '#e879f9' },
  ];
  const introMeteors = introMeteorDefs.map((def) => {
    const mat = new THREE.SpriteMaterial({
      map: streakTex,
      color: new THREE.Color(def.col),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    mat.rotation = Math.atan2(def.ey - def.sy, def.ex - def.sx);
    const sp = new THREE.Sprite(mat);
    sp.visible = false;
    sp.renderOrder = 8;
    group.add(sp);
    return { ...def, sp, mat };
  });

  // 奇点周围缓缓旋聚的幽邃宝蓝-月光紫星云吸积雾晕（+ 2.6s 大爆炸时瞬间化为星河云爆！）
  const genesisNebulaGeo = new THREE.PlaneGeometry(11.5, 11.5);
  const genesisNebulaMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uExpand: { value: 0 },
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
      uniform float uExpand;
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
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * 2.05 + vec2(1.7, -2.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        if (uOpacity <= 0.003) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r >= 1.0) discard;
        float a = atan(p.y, p.x);

        // 3.0 升级：纤维暗尘埃裂谷 + 电离星河丝缕（彻底打破呆板均质风车，呈现真实哈勃级原初星云坍缩！）
        float logR = log(max(r, 0.055));
        float swirl = a - logR * 1.95 + uTime * 0.36;
        vec2 suv = vec2(cos(swirl), sin(swirl)) * (1.25 + r * 2.45);
        float n1 = fbm(suv);
        float n2 = fbm(suv * 2.15 + vec2(n1 * 1.85, -n1 * 1.45));
        float n3 = fbm(vec2(cos(a - logR * 3.4 + uTime * 0.22), sin(a - logR * 3.4 + uTime * 0.22)) * (2.6 + r * 3.2));
        // 纤细电离丝缕脊线 + 暗尘埃雕刻对比
        float ridge = pow(clamp(1.0 - abs(n2 * 2.0 - 1.0), 0.0, 1.0), 2.8);
        float dustCarve = smoothstep(0.24, 0.72, n3);
        float arm = pow(0.5 + 0.5 * cos(a * 2.0 - logR * 3.2 + n1 * 2.6 + uTime * 0.44), 2.4);
        float fineThread = pow(0.5 + 0.5 * cos(a * 3.0 - logR * 6.2 - n2 * 2.1 + uTime * 0.55), 4.5);

        float radEnv = exp(-r * r * mix(3.6, 1.45, uExpand)) * smoothstep(0.98, 0.22, r);
        float shockRing = exp(-pow((r - mix(0.18, 0.78, uExpand)) * 6.5, 2.0)) * uExpand * (0.45 + 0.55 * n2);

        vec3 sapphire = vec3(0.14, 0.36, 0.96);
        vec3 amethyst = vec3(0.58, 0.32, 0.98);
        vec3 roseNeb = vec3(0.96, 0.44, 0.84);
        vec3 cyanIce = vec3(0.32, 0.88, 1.0);
        vec3 goldSpark = vec3(1.0, 0.88, 0.56);

        vec3 col = mix(sapphire, amethyst, smoothstep(0.24, 0.76, n2));
        col = mix(col, roseNeb, pow(ridge * (1.0 - n1), 1.3) * 1.45);
        col += cyanIce * (ridge * 0.65 + fineThread * 0.58) * (0.45 + arm * 0.55);
        col = mix(col, goldSpark, shockRing * 0.68 + exp(-r * r * 18.0) * 0.52);

        float alpha = (radEnv * (0.20 + arm * 0.44 + ridge * 0.36 + fineThread * 0.24) * (0.40 + 0.60 * dustCarve) + shockRing * 0.50) * uOpacity;
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(col * (1.26 + uExpand * 0.45), clamp(alpha, 0.0, 0.92));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const genesisNebula = new THREE.Mesh(genesisNebulaGeo, genesisNebulaMat);
  genesisNebula.position.z = -0.35;
  genesisNebula.renderOrder = 5;
  group.add(genesisNebula);

  // ===== 0B. 4.0 跨代升级：00:00.2 ~ 00:02.6《星际穿越》级相对论引力透镜爱因斯坦光环（随引力坍缩向奇点收束引爆！） =====
  const lensGeo = new THREE.PlaneGeometry(6.2, 6.2);
  const lensMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uCollapse: { value: 0 },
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
      uniform float uCollapse;
      varying vec2 vUv;
      void main() {
        if (uOpacity <= 0.004) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        if (r >= 1.0) discard;
        float a = atan(p.y, p.x);

        // 双光子球爱因斯坦引力透镜环：随时间从 0.62 优雅坍缩至 0.24，蓄力至临界点引爆大爆炸！
        float targetR = mix(0.60, 0.23, pow(uCollapse, 1.35));
        float warp = 0.014 * sin(a * 3.0 - uTime * 2.4) + 0.009 * cos(a * 5.0 + uTime * 3.2);
        float d1 = abs(r - (targetR + warp));
        float d2 = abs(r - (targetR * 1.24 - warp * 0.8));

        float photonRing = exp(-pow(d1 / 0.016, 2.0)) * 1.05;
        float innerHalo = exp(-pow(d1 / 0.075, 2.0)) * 0.34;
        float outerLensArc = exp(-pow(d2 / 0.024, 2.0)) * 0.52 * (0.45 + 0.55 * sin(a * 2.0 + uTime * 1.6));

        // 相对论多普勒蓝移/金紫偏色：一侧电光冰青蓝移、一侧香槟紫晶红移！
        float doppler = 0.5 + 0.5 * cos(a - uTime * 1.15);
        vec3 blueShift = vec3(0.42, 0.88, 1.0);
        vec3 goldShift = vec3(1.0, 0.82, 0.58);
        vec3 violetShift = vec3(0.72, 0.52, 1.0);
        vec3 ringCol = mix(violetShift, mix(goldShift, blueShift, doppler), 0.72);
        ringCol = mix(ringCol, vec3(1.0, 0.99, 1.0), clamp(photonRing * 0.85, 0.0, 0.96));

        float shimmer = 0.80 + 0.20 * sin(a * 14.0 - uTime * 6.0);
        float alpha = (photonRing + innerHalo + outerLensArc) * shimmer * smoothstep(0.98, 0.72, r) * uOpacity;
        if (alpha < 0.003) discard;
        gl_FragColor = vec4(ringCol * (1.25 + uCollapse * 0.55), clamp(alpha, 0.0, 0.96));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const einsteinRing = new THREE.Mesh(lensGeo, lensMat);
  einsteinRing.position.z = -0.10;
  einsteinRing.renderOrder = 8;
  group.add(einsteinRing);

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

  // ===== 2. 电影级体积发光等离子分叉电弧球（00:01.25 ~ 00:02.45，彻底淘汰 1px 细铁丝线！） =====
  // 每段电弧构建面向镜头的锥形体积发光丝带（炽白高压电芯 + 紫青等离子电晕），质感媲美 IMAX 特效！
  const boltGroup = new THREE.Group();
  group.add(boltGroup);

  const boltConfigs = [];
  const mainBoltCount = 26;
  for (let i = 0; i < mainBoltCount; i++) {
    const baseAngle = (i / mainBoltCount) * Math.PI * 2 + (rand() - 0.5) * 0.22;
    const lenMul = 0.68 + rand() * 0.68;
    const isHero = i % 3 === 0;
    const zTilt = (rand() - 0.5) * 0.55;
    boltConfigs.push({
      baseAngle,
      lenMul: isHero ? lenMul * 1.40 : lenMul,
      isHero,
      zTilt,
      seed: rand() * 100.0,
      hasBranch: rand() < 0.78,
      branchSide: rand() < 0.5 ? 1 : -1,
      branchAt: 0.38 + rand() * 0.30,
    });
  }

  // 每条主电弧 9 段 + 二级分叉 4 段 = 最多 13 段，每段 4 顶点 + 2 三角面（6 索引）
  const maxSegs = mainBoltCount * 14;
  const boltPositions = new Float32Array(maxSegs * 4 * 3);
  const boltUvs = new Float32Array(maxSegs * 4 * 2); // u: 沿段渐隐亮度, v: 垂直于电弧截面 [-1..1] 映射到 [0..1]
  const boltIndices = new Uint32Array(maxSegs * 6);
  for (let s = 0; s < maxSegs; s++) {
    const v = s * 4;
    const o = s * 6;
    boltIndices[o] = v;
    boltIndices[o + 1] = v + 1;
    boltIndices[o + 2] = v + 2;
    boltIndices[o + 3] = v + 1;
    boltIndices[o + 4] = v + 3;
    boltIndices[o + 5] = v + 2;
  }

  const boltGeo = new THREE.BufferGeometry();
  boltGeo.setIndex(new THREE.BufferAttribute(boltIndices, 1));
  boltGeo.setAttribute('position', new THREE.BufferAttribute(boltPositions, 3));
  boltGeo.setAttribute('uv', new THREE.BufferAttribute(boltUvs, 2));

  const boltMat = new THREE.ShaderMaterial({
    uniforms: {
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
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        if (uOpacity <= 0.004) discard;
        float crossD = abs(vUv.y - 0.5) * 2.0;
        float core = exp(-crossD * crossD * 24.0);
        float aura = exp(-crossD * crossD * 3.4);
        float energy = pow(clamp(vUv.x, 0.0, 1.0), 1.35);
        vec3 plasmaCol = mix(vec3(0.48, 0.34, 1.0), vec3(0.38, 0.86, 1.0), aura * 0.72);
        vec3 col = mix(plasmaCol, vec3(1.0, 0.99, 1.0), clamp(core * 1.15, 0.0, 1.0));
        float alpha = (core * 1.0 + aura * 0.54) * energy * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col * (1.30 + core * 0.82), clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const boltLines = new THREE.Mesh(boltGeo, boltMat);
  boltLines.frustumCulled = false;
  boltLines.renderOrder = 11;
  boltGroup.add(boltLines);

  // 电弧末梢跳跃的 56 颗高压等离子星火微粒
  const sparkCount = 56;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    map: starTex,
    color: new THREE.Color('#ddd6fe'),
    size: 0.14,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const plasmaSparks = new THREE.Points(sparkGeo, sparkMat);
  plasmaSparks.frustumCulled = false;
  plasmaSparks.renderOrder = 12;
  boltGroup.add(plasmaSparks);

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

        // 1:1 复刻 shot_8 标志性的「高密径向细毛刺放射球体 + 有机针刺破边 + 炽蓝紫电离内冕」！
        float targetR = mix(0.14, 0.56, uProgress);
        float wobble =
          (noise(dir * 5.0 + uTime * 3.0) - 0.5) * 0.095 +
          (noise(dir * 13.0 - uTime * 5.0) - 0.5) * 0.055;
        float rEdge = targetR + wobble;

        // 极高密度长短错落径向针状光芒
        float rays1 = 0.5 + 0.5 * sin(a * 64.0 + noise(dir * 14.0) * 6.5);
        float rays2 = 0.5 + 0.5 * sin(a * 142.0 - noise(dir * 26.0) * 5.5);
        float spikes = pow(rays1, 3.2) * 0.72 + pow(rays2, 3.4) * 0.56;
        float hairy = mix(0.28, 1.0, spikes);
        float outerSpikes = exp(-pow(max(r - rEdge * 0.82, 0.0) / max(rEdge * (0.28 + spikes * 0.24), 0.04), 2.0)) * spikes;

        float interior = 1.0 - smoothstep(rEdge * 0.28, rEdge * 1.02, r);
        float hotCore = exp(-pow(r / max(rEdge * 0.48, 0.05), 2.0));
        float shockRim = exp(-pow((r - rEdge * 0.86) / max(rEdge * 0.14, 0.02), 2.0)) * hairy;
        float outerFade = smoothstep(0.88, 0.42, r);

        vec3 electricIndigo = vec3(0.50, 0.54, 1.0);
        vec3 warmWhite = vec3(1.0, 0.98, 0.98);
        vec3 col = mix(electricIndigo, warmWhite, clamp(hotCore * 1.2 + interior * 0.52, 0.0, 1.0));

        float alpha = (hotCore * 0.96 + interior * hairy * 0.64 + shockRim * 0.88 + outerSpikes * 0.68) * outerFade * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col * (1.05 + hotCore * 0.35), clamp(alpha, 0.0, 1.0));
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

  function pushBoltQuad(cursor, x0, y0, z0, x1, y1, z1, w0, w1, e0, e1) {
    let dx = x1 - x0;
    let dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 0.0001;
    const nx = -dy / len;
    const ny = dx / len;

    const pOff = cursor * 12;
    boltPositions[pOff] = x0 - nx * w0;
    boltPositions[pOff + 1] = y0 - ny * w0;
    boltPositions[pOff + 2] = z0;

    boltPositions[pOff + 3] = x0 + nx * w0;
    boltPositions[pOff + 4] = y0 + ny * w0;
    boltPositions[pOff + 5] = z0;

    boltPositions[pOff + 6] = x1 - nx * w1;
    boltPositions[pOff + 7] = y1 - ny * w1;
    boltPositions[pOff + 8] = z1;

    boltPositions[pOff + 9] = x1 + nx * w1;
    boltPositions[pOff + 10] = y1 + ny * w1;
    boltPositions[pOff + 11] = z1;

    const uOff = cursor * 8;
    boltUvs[uOff] = e0;
    boltUvs[uOff + 1] = 0.0;
    boltUvs[uOff + 2] = e0;
    boltUvs[uOff + 3] = 1.0;
    boltUvs[uOff + 4] = e1;
    boltUvs[uOff + 5] = 0.0;
    boltUvs[uOff + 6] = e1;
    boltUvs[uOff + 7] = 1.0;
  }

  function updateLightningGeometry(t, radius) {
    // 每秒约 24 次高频跳变模拟真实高压等离子电弧闪烁
    const tick = Math.floor(t * 24.0);
    let cursor = 0;
    let sparkIdx = 0;

    for (let i = 0; i < mainBoltCount; i++) {
      const cfg = boltConfigs[i];
      const angle = cfg.baseAngle + pseudoNoise(cfg.seed + tick * 0.31) * 0.16;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const px = -dy;
      const py = dx;
      const totalLen = radius * cfg.lenMul * (0.78 + 0.36 * (0.5 + 0.5 * pseudoNoise(cfg.seed + tick * 0.7)));
      const baseHalfW = (cfg.isHero ? 0.044 : 0.028) * lerp(0.65, 1.15, clamp(radius / 1.5, 0, 1));

      const segs = 9;
      let prevX = 0;
      let prevY = 0;
      let prevZ = 0;
      let branchOriginX = 0;
      let branchOriginY = 0;
      let branchOriginZ = 0;

      for (let s = 1; s <= segs; s++) {
        const u0 = (s - 1) / segs;
        const u1 = s / segs;
        const jagAmp = totalLen * 0.135 * Math.sin(u1 * Math.PI);
        const jag = pseudoNoise(cfg.seed + s * 3.7 + tick * 1.9) * jagAmp;
        const nx = dx * totalLen * u1 + px * jag;
        const ny = dy * totalLen * u1 + py * jag;
        const nz = cfg.zTilt * totalLen * u1 * 0.35;

        const w0 = lerp(baseHalfW, 0.006, Math.pow(u0, 0.85));
        const w1 = lerp(baseHalfW, 0.005, Math.pow(u1, 0.85));
        const e0 = 1.0 - u0 * 0.55;
        const e1 = 1.0 - u1 * 0.82;
        pushBoltQuad(cursor++, prevX, prevY, prevZ, nx, ny, nz, w0, w1, e0, e1);

        if (cfg.hasBranch && Math.abs(u1 - cfg.branchAt) < 0.08) {
          branchOriginX = nx;
          branchOriginY = ny;
          branchOriginZ = nz;
        }
        prevX = nx;
        prevY = ny;
        prevZ = nz;
      }

      if (sparkIdx < sparkCount) {
        sparkPos[sparkIdx * 3] = prevX + pseudoNoise(cfg.seed + tick * 2.1) * 0.10;
        sparkPos[sparkIdx * 3 + 1] = prevY + pseudoNoise(cfg.seed + tick * 3.3) * 0.10;
        sparkPos[sparkIdx * 3 + 2] = prevZ;
        sparkIdx++;
      }

      if (cfg.hasBranch) {
        const bAngle = angle + cfg.branchSide * (0.44 + 0.26 * Math.abs(pseudoNoise(cfg.seed + tick)));
        const bdx = Math.cos(bAngle);
        const bdy = Math.sin(bAngle);
        const bpx = -bdy;
        const bpy = bdx;
        const bLen = totalLen * 0.44;
        const bHalfW = baseHalfW * 0.58;
        let bx = branchOriginX;
        let by = branchOriginY;
        let bz = branchOriginZ;
        for (let bs = 1; bs <= 4; bs++) {
          const bu0 = (bs - 1) / 4;
          const bu1 = bs / 4;
          const bjag = pseudoNoise(cfg.seed * 2.1 + bs * 5.3 + tick * 2.3) * bLen * 0.16;
          const nbx = branchOriginX + bdx * bLen * bu1 + bpx * bjag;
          const nby = branchOriginY + bdy * bLen * bu1 + bpy * bjag;
          const nbz = branchOriginZ + cfg.zTilt * bLen * bu1 * 0.25;
          const bw0 = lerp(bHalfW, 0.004, bu0);
          const bw1 = lerp(bHalfW, 0.003, bu1);
          const be0 = 0.78 * (1.0 - bu0 * 0.45);
          const be1 = 0.78 * (1.0 - bu1 * 0.88);
          pushBoltQuad(cursor++, bx, by, bz, nbx, nby, nbz, bw0, bw1, be0, be1);
          bx = nbx;
          by = nby;
          bz = nbz;
        }
        if (sparkIdx < sparkCount) {
          sparkPos[sparkIdx * 3] = bx;
          sparkPos[sparkIdx * 3 + 1] = by;
          sparkPos[sparkIdx * 3 + 2] = bz;
          sparkIdx++;
        }
      }
    }

    while (sparkIdx < sparkCount) {
      const a = pseudoNoise(sparkIdx * 4.7 + tick) * Math.PI;
      const r = radius * (0.45 + 0.7 * Math.abs(pseudoNoise(sparkIdx * 8.1 + tick)));
      sparkPos[sparkIdx * 3] = Math.cos(a) * r;
      sparkPos[sparkIdx * 3 + 1] = Math.sin(a) * r;
      sparkPos[sparkIdx * 3 + 2] = 0;
      sparkIdx++;
    }

    boltGeo.setDrawRange(0, cursor * 6);
    boltGeo.attributes.position.needsUpdate = true;
    boltGeo.attributes.uv.needsUpdate = true;
    sparkGeo.attributes.position.needsUpdate = true;
  }

  function update(t) {
    // 0.00s ~ 4.55s 活跃（含 03:20~04:45 划空流星），之后完全隐藏零性能开销！
    const active = t < 4.55;
    group.visible = active;
    if (!active) return;

    // 0. 00:00.0 ~ 00:03.2 漫天炫彩星河引力汇聚奇点 + 200 颗四芒钻星 + 6 道开场流星！
    const infallFadeIn = smoothstep(0.0, 0.45, t);
    const infallFadeOut = 1.0 - smoothstep(2.45, 2.95, t);
    const infallVis = infallFadeIn * infallFadeOut;
    infallRiver.visible = infallVis > 0.003;
    infallGlints.visible = infallVis > 0.003;
    if (infallRiver.visible) {
      const pull = smoothstep(0.35, 2.45, t);
      infMat.uniforms.uTime.value = t;
      infMat.uniforms.uPull.value = pull;
      infMat.uniforms.uOpacity.value = infallVis * 0.96;
      igMat.uniforms.uTime.value = t;
      igMat.uniforms.uPull.value = pull;
      igMat.uniforms.uOpacity.value = infallVis * 0.95;
    }

    for (let i = 0; i < introMeteors.length; i++) {
      const m = introMeteors[i];
      const p = (t - m.t0) / m.dur;
      if (p > 0.0 && p < 1.0) {
        m.sp.visible = true;
        m.sp.position.set(lerp(m.sx, m.ex, p), lerp(m.sy, m.ey, p), m.z);
        const env = Math.sin(p * Math.PI);
        m.sp.scale.set(lerp(1.6, 4.4, env), 0.13, 1);
        m.mat.opacity = env * 0.90;
      } else {
        m.sp.visible = false;
      }
    }

    const genNebIn = smoothstep(0.0, 0.75, t);
    const genNebOut = 1.0 - smoothstep(2.72, 3.16, t);
    const genNebVis = genNebIn * genNebOut;
    genesisNebula.visible = genNebVis > 0.003;
    if (genesisNebula.visible) {
      const expand = smoothstep(2.42, 3.25, t);
      genesisNebulaMat.uniforms.uTime.value = t;
      genesisNebulaMat.uniforms.uExpand.value = expand;
      genesisNebulaMat.uniforms.uOpacity.value = genNebVis * lerp(0.56, 0.92, expand);
      genesisNebula.scale.setScalar(lerp(0.82, 1.55, expand));
    }

    // 0B. 相对论引力透镜爱因斯坦环（00:00.20 ~ 00:02.62 随引力收束骤然引爆！）
    const lensVis = smoothstep(0.18, 0.72, t) * (1.0 - smoothstep(2.34, 2.66, t));
    einsteinRing.visible = lensVis > 0.003;
    if (einsteinRing.visible) {
      lensMat.uniforms.uTime.value = t;
      lensMat.uniforms.uCollapse.value = smoothstep(0.25, 2.45, t);
      lensMat.uniforms.uOpacity.value = lensVis * 0.82;
    }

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

    // 水平撕裂虚空的细白变形光针（00:01.30 ~ 00:02.85，丝滑指数收细无生硬宽肩）
    const needleVis = smoothstep(1.22, 1.75, t) * (1.0 - smoothstep(2.60, 3.15, t));
    splitNeedle.visible = needleVis > 0.003;
    if (splitNeedle.visible) {
      const w = lerp(2.4, 17.5, smoothstep(1.25, 2.55, t));
      const h = lerp(0.14, 0.34, smoothstep(1.9, 2.55, t));
      splitNeedle.scale.set(w, h, 1);
      splitNeedleMat.opacity = needleVis * 0.92;
    }

    // 2. 00:01.20 ~ 00:02.45 体积发光等离子分叉电弧闪电球（精准复刻 shot_6 & shot_7 并全面升维！）
    const boltVis = smoothstep(1.18, 1.55, t) * (1.0 - smoothstep(2.20, 2.55, t));
    boltLines.visible = boltVis > 0.004;
    plasmaSparks.visible = boltVis > 0.004;
    plasmaGlowMesh.visible = boltVis > 0.004;
    if (boltLines.visible) {
      const boltRadius = lerp(0.32, 1.56, smoothstep(1.20, 2.25, t));
      updateLightningGeometry(t, boltRadius);
      boltMat.uniforms.uOpacity.value = boltVis * 0.96;
      sparkMat.opacity = boltVis * 0.85;

      plasmaGlowMat.uniforms.uTime.value = t;
      plasmaGlowMat.uniforms.uOpacity.value = boltVis * 0.86;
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
    const pr = Math.min(window.devicePixelRatio, 1.5);
    infMat.uniforms.uPixelRatio.value = pr;
    igMat.uniforms.uPixelRatio.value = pr;
  }

  return { group, update, onResize };
}
