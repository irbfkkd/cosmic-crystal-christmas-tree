import * as THREE from 'three';

/**
 * 1:1 原片电影级光学贴图库（零外部图片依赖）
 */

export function createSoftGlowTexture(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.14, 'rgba(255, 255, 255, 0.88)');
  grad.addColorStop(0.36, 'rgba(255, 255, 255, 0.30)');
  grad.addColorStop(0.70, 'rgba(255, 255, 255, 0.05)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createVolumetricMistTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.58)');
  grad.addColorStop(0.30, 'rgba(255, 255, 255, 0.30)');
  grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.08)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 锐利钻石四芒星芒 + 45° 对角副芒（1:1 复刻原片 00:10 满树璀璨星芒）
 */
export function createJewelGlintTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  const halo = ctx.createRadialGradient(half, half, 0, half, half, half * 0.34);
  halo.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  halo.addColorStop(0.18, 'rgba(255, 255, 255, 0.80)');
  halo.addColorStop(0.46, 'rgba(255, 255, 255, 0.16)');
  halo.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 2; i++) {
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(i * Math.PI * 0.5);

    const rayGrad = ctx.createLinearGradient(-half, 0, half, 0);
    rayGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    rayGrad.addColorStop(0.14, 'rgba(255, 255, 255, 0.14)');
    rayGrad.addColorStop(0.42, 'rgba(255, 255, 255, 0.86)');
    rayGrad.addColorStop(0.5, 'rgba(255, 255, 255, 1.0)');
    rayGrad.addColorStop(0.58, 'rgba(255, 255, 255, 0.86)');
    rayGrad.addColorStop(0.86, 'rgba(255, 255, 255, 0.14)');
    rayGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, half * 0.96, size * 0.014, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (let i = 0; i < 2; i++) {
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(Math.PI * 0.25 + i * Math.PI * 0.5);

    const subGrad = ctx.createLinearGradient(-half * 0.54, 0, half * 0.54, 0);
    subGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    subGrad.addColorStop(0.40, 'rgba(255, 255, 255, 0.32)');
    subGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.78)');
    subGrad.addColorStop(0.60, 'rgba(255, 255, 255, 0.32)');
    subGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

    ctx.fillStyle = subGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, half * 0.52, size * 0.009, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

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
 * 1:1 复刻原片 00:10 (step_47) 树顶珍珠天球四周的「纤细锐利 360° 星芒神光」
 * 细长精准的直线放射光芒，无灰雾圆圈边界！
 */
export function createSunburstRaysTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  // 紧凑柔和中心暖光核（无大灰球边缘）
  const core = ctx.createRadialGradient(half, half, 0, half, half, half * 0.34);
  core.addColorStop(0.0, 'rgba(255, 255, 255, 0.72)');
  core.addColorStop(0.32, 'rgba(255, 248, 232, 0.28)');
  core.addColorStop(0.75, 'rgba(255, 235, 200, 0.05)');
  core.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  ctx.globalCompositeOperation = 'lighter';
  const rayCount = 48;
  for (let i = 0; i < rayCount; i++) {
    const angle = (i / rayCount) * Math.PI * 2;
    const isHero = i % 6 === 0;
    const isMajor = i % 3 === 0;
    const len = half * (isHero ? 0.94 : isMajor ? 0.76 : 0.44 + ((i * 11) % 5) * 0.05);
    const halfW = size * (isHero ? 0.0085 : isMajor ? 0.006 : 0.004);
    const alpha = isHero ? 0.56 : isMajor ? 0.34 : 0.18;

    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(angle);

    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0.0, `rgba(255, 255, 255, ${alpha})`);
    g.addColorStop(0.25, `rgba(255, 250, 238, ${alpha * 0.55})`);
    g.addColorStop(0.65, `rgba(255, 240, 215, ${alpha * 0.12})`);
    g.addColorStop(0.95, 'rgba(255, 255, 255, 0.0)');
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -halfW);
    ctx.lineTo(len, 0);
    ctx.lineTo(0, halfW);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createNebulaDustTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  const blobs = [
    { x: 0, y: 0, r: 0.92, a: 0.28 },
    { x: -0.18, y: 0.1, r: 0.62, a: 0.20 },
    { x: 0.2, y: -0.12, r: 0.58, a: 0.18 },
    { x: 0.06, y: 0.16, r: 0.48, a: 0.15 },
    { x: -0.12, y: -0.18, r: 0.5, a: 0.15 },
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
