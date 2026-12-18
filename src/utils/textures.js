import * as THREE from 'three';

/**
 * 电影级程序化光学贴图库（零外部图片依赖）
 * 专门针对 1:1 复刻抖音星河水晶圣诞树原片的摄影级辉光、柔雾、星芒与神光调校
 */

/**
 * 柔和点光源核（星尘微粒通用）
 */
export function createSoftGlowTexture(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.14, 'rgba(255, 255, 255, 0.85)');
  grad.addColorStop(0.36, 'rgba(255, 255, 255, 0.28)');
  grad.addColorStop(0.70, 'rgba(255, 255, 255, 0.05)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 超柔和树心体积星雾贴图（用于营造原片 00:04 / 00:06 / 00:10 树身内部的氤氲星光柔晕）
 */
export function createVolumetricMistTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.65)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.36)');
  grad.addColorStop(0.62, 'rgba(255, 255, 255, 0.10)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 高定光学十字星芒 + 45° 对角纤细副芒贴图（还原原片 00:10 树身密集闪耀的钻石星芒）
 */
export function createJewelGlintTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  // 柔和发光核心
  const halo = ctx.createRadialGradient(half, half, 0, half, half, half * 0.36);
  halo.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  halo.addColorStop(0.18, 'rgba(255, 255, 255, 0.78)');
  halo.addColorStop(0.48, 'rgba(255, 255, 255, 0.18)');
  halo.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // 水平 & 垂直修长锐利主十字光针
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 2; i++) {
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(i * Math.PI * 0.5);

    const rayGrad = ctx.createLinearGradient(-half, 0, half, 0);
    rayGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    rayGrad.addColorStop(0.16, 'rgba(255, 255, 255, 0.14)');
    rayGrad.addColorStop(0.43, 'rgba(255, 255, 255, 0.85)');
    rayGrad.addColorStop(0.5, 'rgba(255, 255, 255, 1.0)');
    rayGrad.addColorStop(0.57, 'rgba(255, 255, 255, 0.85)');
    rayGrad.addColorStop(0.84, 'rgba(255, 255, 255, 0.14)');
    rayGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, half * 0.99, size * 0.015, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 45° 对角精细副芒（丰富宝石星闪层次）
  for (let i = 0; i < 2; i++) {
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(Math.PI * 0.25 + i * Math.PI * 0.5);

    const subGrad = ctx.createLinearGradient(-half * 0.56, 0, half * 0.56, 0);
    subGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    subGrad.addColorStop(0.40, 'rgba(255, 255, 255, 0.34)');
    subGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.78)');
    subGrad.addColorStop(0.60, 'rgba(255, 255, 255, 0.34)');
    subGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

    ctx.fillStyle = subGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, half * 0.55, size * 0.01, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 变形宽银幕赤道光刃（纯二维高斯衰减，零硬边）
 */
export function createAnamorphicBeamTexture(width = 512, height = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(width, height);
  const data = img.data;

  for (let y = 0; y < height; y++) {
    const ny = (y / (height - 1) - 0.5) * 2.0;
    for (let x = 0; x < width; x++) {
      const nx = (x / (width - 1) - 0.5) * 2.0;
      const sharpLine = Math.exp(-Math.pow(ny * 20.0, 2.0)) * Math.exp(-Math.pow(nx * 1.45, 2.0));
      const wideGlow = Math.exp(-Math.pow(ny * 6.5, 2.0)) * Math.exp(-Math.pow(nx * 2.8, 2.0)) * 0.45;
      const edgeWindow = Math.pow(Math.max(0, 1.0 - nx * nx), 1.4) * Math.pow(Math.max(0, 1.0 - ny * ny), 1.4);

      const val = Math.min(1.0, (sharpLine + wideGlow) * edgeWindow);
      const idx = (y * width + x) * 4;
      data[idx] = 255;
      data[idx + 1] = 255;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(val * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 1:1 复刻原片 00:10 树顶天球四周的「柔和大气 360° 太阳神光」
 * 融合中心大气日冕光晕 + 64 道柔羽放射光束（杜绝生硬黑缝针刺感，呈现真实电影镜头星芒）
 */
export function createSunburstRaysTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  // 柔和广阔的日冕大气光环
  const atmosphere = ctx.createRadialGradient(half, half, half * 0.04, half, half, half * 0.72);
  atmosphere.addColorStop(0.0, 'rgba(255, 255, 255, 0.55)');
  atmosphere.addColorStop(0.18, 'rgba(255, 252, 240, 0.36)');
  atmosphere.addColorStop(0.45, 'rgba(255, 240, 210, 0.11)');
  atmosphere.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = atmosphere;
  ctx.fillRect(0, 0, size, size);

  // 64 道宽窄交织、羽化柔和的 360° 电影放射光束
  ctx.globalCompositeOperation = 'lighter';
  const rayCount = 64;
  for (let i = 0; i < rayCount; i++) {
    const angle = (i / rayCount) * Math.PI * 2;
    const isHero = i % 8 === 0;
    const isMajor = i % 4 === 0;
    const len = half * (isHero ? 0.92 : isMajor ? 0.76 : 0.48 + ((i * 13) % 7) * 0.04);
    const widthRad = isHero ? 0.032 : isMajor ? 0.024 : 0.016;
    const alpha = isHero ? 0.34 : isMajor ? 0.22 : 0.12;

    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(angle);

    const g = ctx.createLinearGradient(half * 0.05, 0, len, 0);
    g.addColorStop(0.0, `rgba(255, 255, 255, ${alpha})`);
    g.addColorStop(0.28, `rgba(255, 250, 235, ${alpha * 0.48})`);
    g.addColorStop(0.62, `rgba(255, 240, 220, ${alpha * 0.10})`);
    g.addColorStop(0.92, 'rgba(255, 255, 255, 0.0)');
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(half * 0.05, 0);
    ctx.lineTo(len, -len * widthRad);
    ctx.lineTo(len, len * widthRad);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 柔和银河星云尘埃团贴图
 */
export function createNebulaDustTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  const blobs = [
    { x: 0, y: 0, r: 0.92, a: 0.26 },
    { x: -0.18, y: 0.1, r: 0.62, a: 0.18 },
    { x: 0.2, y: -0.12, r: 0.58, a: 0.17 },
    { x: 0.06, y: 0.16, r: 0.48, a: 0.14 },
    { x: -0.12, y: -0.18, r: 0.5, a: 0.14 },
  ];

  for (const b of blobs) {
    const cx = half + b.x * half;
    const cy = half + b.y * half;
    const rad = b.r * half;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0.0, `rgba(255, 255, 255, ${b.a})`);
    g.addColorStop(0.45, `rgba(255, 255, 255, ${b.a * 0.42})`);
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
