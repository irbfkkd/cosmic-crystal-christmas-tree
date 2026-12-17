import * as THREE from 'three';
import { CONFIG, THEMES } from '../config.js';
import { clamp, lerp } from '../timeline.js';

/**
 * 独创灵魂交互系统：
 * 1. 指尖 3D 引力星尘流光（鼠标/手指划过深空时实时洒下悬浮闪烁的棱镜星尘微粒）
 * 2. 点击夜空放飞「超新星许愿彗星」：沿 3D 螺旋揽月弧线飞入树顶星云水晶天球（y = 7.04），
 *    撞击瞬间触发「天球耀斑盛放 -> 七重纱裙与金带自顶向下流金共振波 -> 银河底座双层引力波扩散 -> 天际双子流星」四重宇宙联动！
 */
export function createWishCometSystem({ camera, glowTex, glintTex, onOrbImpact }) {
  const group = new THREE.Group();
  const ORB_TARGET = new THREE.Vector3(0, 7.04, 0);

  // ===== 1. 指尖星尘流光 + 天球爆发礼花粒子池 =====
  const MAX_SPARKS = 520;
  const sparkPos = new Float32Array(MAX_SPARKS * 3);
  const sparkVel = new Float32Array(MAX_SPARKS * 3);
  const sparkLife = new Float32Array(MAX_SPARKS * 2); // age, maxLife
  const sparkColor = new Float32Array(MAX_SPARKS * 3);
  const sparkSize = new Float32Array(MAX_SPARKS);

  for (let i = 0; i < MAX_SPARKS; i++) {
    sparkLife[i * 2] = 999;
    sparkLife[i * 2 + 1] = 1;
    sparkPos[i * 3 + 1] = -999;
  }

  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkColor, 3));
  sparkGeo.setAttribute('aSize', new THREE.BufferAttribute(sparkSize, 1));

  const sparkMat = new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uMap: { value: glintTex },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      uniform float uPixelRatio;
      varying vec3 vColor;
      void main() {
        vColor = color;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        if (aSize <= 0.01) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = 0.0;
          return;
        }
        gl_PointSize = clamp(aSize * uPixelRatio * (48.0 / max(-mvPosition.z, 0.6)), 1.0, 64.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec3 vColor;
      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.015) discard;
        gl_FragColor = vec4(vColor * (0.9 + tex.r * 0.9), tex.a);
      }
    `,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  group.add(sparkPoints);

  let sparkCursor = 0;
  let palette = [
    new THREE.Color(0xfef08a),
    new THREE.Color(0x38bdf8),
    new THREE.Color(0xf472b6),
    new THREE.Color(0xffffff),
  ];

  function emitSpark(pos, vel, size, maxLife, col) {
    const idx = sparkCursor;
    sparkCursor = (sparkCursor + 1) % MAX_SPARKS;

    sparkPos[idx * 3] = pos.x;
    sparkPos[idx * 3 + 1] = pos.y;
    sparkPos[idx * 3 + 2] = pos.z;

    sparkVel[idx * 3] = vel.x;
    sparkVel[idx * 3 + 1] = vel.y;
    sparkVel[idx * 3 + 2] = vel.z;

    sparkLife[idx * 2] = 0;
    sparkLife[idx * 2 + 1] = maxLife;

    sparkColor[idx * 3] = col.r;
    sparkColor[idx * 3 + 1] = col.g;
    sparkColor[idx * 3 + 2] = col.b;

    sparkSize[idx] = size;
  }

  // ===== 2. 超新星许愿彗星核 =====
  const cometHeadMat = new THREE.SpriteMaterial({
    map: glintTex,
    color: new THREE.Color(0xffffff),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cometHead = new THREE.Sprite(cometHeadMat);
  cometHead.visible = false;
  group.add(cometHead);

  const cometGlowMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: new THREE.Color(0xfef08a),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cometGlow = new THREE.Sprite(cometGlowMat);
  cometHead.add(cometGlow);

  const comet = {
    active: false,
    age: 0,
    duration: 0.92,
    p0: new THREE.Vector3(),
    p1: new THREE.Vector3(),
    p2: new THREE.Vector3(),
    currPos: new THREE.Vector3(),
  };

  // 全场景四重共振状态机
  const resonance = {
    active: false,
    age: 0,
    orbBoost: 0,
    treeWaveY: -10,
    treeBoost: 0,
    shockRadius: -5,
    shockStrength: 0,
  };

  const raycaster = new THREE.Raycaster();
  const tmpVec = new THREE.Vector3();
  const tmpVel = new THREE.Vector3();

  function screenToWorldOnTreePlane(clientX, clientY, distOffset = 0) {
    const ndc = new THREE.Vector2(
      (clientX / Math.max(window.innerWidth, 1)) * 2 - 1,
      -(clientY / Math.max(window.innerHeight, 1)) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
    const camDist = camera.position.distanceTo(new THREE.Vector3(0, 3.5, 0));
    const targetDist = Math.max(3.5, camDist * 0.78 + distOffset);
    return raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, targetDist);
  }

  function sprinklePointerDust(clientX, clientY) {
    const worldP = screenToWorldOnTreePlane(clientX, clientY, -1.2);
    for (let i = 0; i < 2; i++) {
      tmpVec.set(
        worldP.x + (Math.random() - 0.5) * 0.22,
        worldP.y + (Math.random() - 0.5) * 0.22,
        worldP.z + (Math.random() - 0.5) * 0.22
      );
      tmpVel.set(
        (Math.random() - 0.5) * 0.45,
        0.18 + Math.random() * 0.42,
        (Math.random() - 0.5) * 0.45
      );
      const col = palette[Math.floor(Math.random() * palette.length)];
      emitSpark(tmpVec, tmpVel, 1.1 + Math.random() * 1.6, 0.65 + Math.random() * 0.45, col);
    }
  }

  function launchWishAtScreen(clientX, clientY) {
    const startWorld = screenToWorldOnTreePlane(clientX, clientY, -0.5);
    launchWishFromWorld(startWorld);
  }

  function launchWishFromWorld(startWorld) {
    comet.active = true;
    comet.age = 0;
    comet.p0.copy(startWorld);
    comet.p2.copy(ORB_TARGET);

    // 构造向外优雅侧弯揽月的 3D 控制点
    const sideSign = startWorld.x >= 0 ? 1 : -1;
    comet.p1.set(
      lerp(startWorld.x, 0, 0.35) + sideSign * 2.4,
      Math.max(startWorld.y, 3.2) + 2.2,
      lerp(startWorld.z, 0, 0.45) + 1.8
    );

    cometHead.visible = true;
    cometHead.position.copy(startWorld);
  }

  function triggerOrbExplosion() {
    resonance.active = true;
    resonance.age = 0;

    // 树顶星云球迸射 88 颗绚烂宝石花火
    for (let i = 0; i < 88; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 1.6 + Math.random() * 3.8;
      tmpVel.set(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed * 0.85 + 0.6,
        Math.sin(phi) * Math.sin(theta) * speed
      );
      const col = palette[i % palette.length];
      emitSpark(ORB_TARGET, tmpVel, 2.0 + Math.random() * 2.6, 0.85 + Math.random() * 0.65, col);
    }

    if (onOrbImpact) onOrbImpact();
  }

  function applyTheme(themeKey) {
    const th = THEMES[themeKey] || THEMES.opal;
    palette = [
      new THREE.Color(th.glintA),
      new THREE.Color(th.glintB),
      new THREE.Color(th.glintC),
      new THREE.Color(0xffffff),
    ];
    cometGlowMat.color.set(th.glintA);
  }

  applyTheme(CONFIG.themeKey);

  function update(dt) {
    // 1. 更新许愿彗星飞行与螺旋彗尾
    if (comet.active) {
      comet.age += dt;
      const u = clamp(comet.age / comet.duration, 0, 1);
      const easeU = u * u * (3 - 2 * u);
      const inv = 1 - easeU;

      comet.currPos
        .set(0, 0, 0)
        .addScaledVector(comet.p0, inv * inv)
        .addScaledVector(comet.p1, 2 * inv * easeU)
        .addScaledVector(comet.p2, easeU * easeU);

      cometHead.position.copy(comet.currPos);
      const s = 0.85 + Math.sin(u * Math.PI) * 0.55;
      cometHead.scale.set(s, s, 1);
      cometGlow.scale.set(1.8, 1.8, 1);
      cometHeadMat.opacity = 1.0;
      cometGlowMat.opacity = 0.85;

      // 沿途洒下密集七彩彗尾
      for (let k = 0; k < 5; k++) {
        tmpVec.set(
          comet.currPos.x + (Math.random() - 0.5) * 0.14,
          comet.currPos.y + (Math.random() - 0.5) * 0.14,
          comet.currPos.z + (Math.random() - 0.5) * 0.14
        );
        tmpVel.set(
          (Math.random() - 0.5) * 0.65,
          (Math.random() - 0.5) * 0.65 - 0.25,
          (Math.random() - 0.5) * 0.65
        );
        emitSpark(tmpVec, tmpVel, 1.6 + Math.random() * 2.0, 0.55 + Math.random() * 0.35, palette[k % palette.length]);
      }

      if (u >= 1.0) {
        comet.active = false;
        cometHead.visible = false;
        triggerOrbExplosion();
      }
    }

    // 2. 更新四重宇宙共振波（天球耀斑 -> 树身流金下行波 -> 银河盘双层引力波）
    if (resonance.active) {
      resonance.age += dt;
      const a = resonance.age;

      // 天球高光爆发（0 ~ 1.4s）
      resonance.orbBoost = Math.exp(-a * 2.4) * 1.65;

      // 自树顶 y=7.1 向树底 y=0 奔涌的流金能量浪潮（0 ~ 1.15s）
      if (a <= 1.35) {
        resonance.treeWaveY = lerp(7.15, -0.4, clamp(a / 1.1, 0, 1));
        resonance.treeBoost = Math.sin(clamp(a / 1.35, 0, 1) * Math.PI) * 1.35;
      } else {
        resonance.treeWaveY = -10;
        resonance.treeBoost = 0;
      }

      // 能量抵达树底银河盘后（a >= 0.85s）向外扩散双层引力波光环
      if (a >= 0.82) {
        const sa = a - 0.82;
        const sp = clamp(sa / 1.75, 0, 1);
        resonance.shockRadius = sp * 7.2;
        resonance.shockStrength = (1.0 - sp) * 1.15;
      } else {
        resonance.shockRadius = -5;
        resonance.shockStrength = 0;
      }

      if (a > 2.7) {
        resonance.active = false;
        resonance.orbBoost = 0;
        resonance.treeBoost = 0;
        resonance.shockStrength = 0;
      }
    }

    // 3. 更新所有星尘微粒物理与衰减
    const posAttr = sparkGeo.getAttribute('position');
    const sizeAttr = sparkGeo.getAttribute('aSize');
    let dirty = false;

    for (let i = 0; i < MAX_SPARKS; i++) {
      const age = sparkLife[i * 2];
      const maxL = sparkLife[i * 2 + 1];
      if (age >= maxL) {
        if (sparkSize[i] > 0) {
          sparkSize[i] = 0;
          dirty = true;
        }
        continue;
      }

      const nextAge = age + dt;
      sparkLife[i * 2] = nextAge;
      const lifeRatio = 1.0 - clamp(nextAge / maxL, 0, 1);

      sparkVel[i * 3] *= 0.97;
      sparkVel[i * 3 + 1] = sparkVel[i * 3 + 1] * 0.97 - dt * 0.35;
      sparkVel[i * 3 + 2] *= 0.97;

      sparkPos[i * 3] += sparkVel[i * 3] * dt;
      sparkPos[i * 3 + 1] += sparkVel[i * 3 + 1] * dt;
      sparkPos[i * 3 + 2] += sparkVel[i * 3 + 2] * dt;

      sparkSize[i] = Math.max(0.02, sparkSize[i] * (0.985 * lifeRatio + 0.25 * (1 - lifeRatio)));
      if (nextAge >= maxL) sparkSize[i] = 0;
      dirty = true;
    }

    if (dirty) {
      posAttr.needsUpdate = true;
      sizeAttr.needsUpdate = true;
    }

    return {
      orbBoost: resonance.orbBoost,
      treeResonance: { y: resonance.treeWaveY, boost: resonance.treeBoost },
      shockState: { radius: resonance.shockRadius, strength: resonance.shockStrength },
    };
  }

  function onResize() {
    sparkMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio, 2);
  }

  return {
    group,
    update,
    applyTheme,
    onResize,
    sprinklePointerDust,
    launchWishAtScreen,
    launchWishFromWorld,
  };
}
