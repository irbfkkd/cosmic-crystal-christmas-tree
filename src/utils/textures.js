import * as THREE from 'three';

/**
 * 纯代码程序化高精度光学贴图库（零外部图片依赖）
 */

export function createSoftGlowTexture(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.1, 'rgba(255, 255, 255, 0.82)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.28)');
  grad.addColorStop(0.62, 'rgba(255, 255, 255, 0.05)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 锐利高对比四芒十字宝石衍射星针（减小中心雾团半径，突出纤细锋利的十字星芒与宝石原色）
 */
export function createJewelGlintTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  // 紧凑宝石发光核（不糊成大白团）
  const halo = ctx.createRadialGradient(half, half, 0, half, half, half * 0.32);
  halo.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  halo.addColorStop(0.2, 'rgba(255, 255, 255, 0.68)');
  halo.addColorStop(0.55, 'rgba(255, 255, 255, 0.14)');
  halo.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // 主四芒星针（0° 与 90°，锋利修长）
  for (let i = 0; i < 2; i++) {
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(i * Math.PI * 0.5);

    const rayGrad = ctx.createLinearGradient(-half, 0, half, 0);
    rayGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    rayGrad.addColorStop(0.18, 'rgba(255, 255, 255, 0.18)');
    rayGrad.addColorStop(0.44, 'rgba(255, 255, 255, 0.85)');
    rayGrad.addColorStop(0.5, 'rgba(255, 255, 255, 1.0)');
    rayGrad.addColorStop(0.56, 'rgba(255, 255, 255, 0.85)');
    rayGrad.addColorStop(0.82, 'rgba(255, 255, 255, 0.18)');
    rayGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, half * 0.98, size * 0.014, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 45° 对角副微芒
  for (let i = 0; i < 2; i++) {
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(Math.PI * 0.25 + i * Math.PI * 0.5);

    const subGrad = ctx.createLinearGradient(-half * 0.48, 0, half * 0.48, 0);
    subGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    subGrad.addColorStop(0.42, 'rgba(255, 255, 255, 0.32)');
    subGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.7)');
    subGrad.addColorStop(0.58, 'rgba(255, 255, 255, 0.32)');
    subGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

    ctx.fillStyle = subGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, half * 0.48, size * 0.009, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 变形宽银幕赤道光刃贴图（全二维平滑高斯椭圆衰减，彻底消除任何矩形硬边或阶梯断层）
 */
export function createAnamorphicBeamTexture(width = 512, height = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(width, height);
  const data = img.data;

  for (let y = 0; y < height; y++) {
    const ny = (y / (height - 1) - 0.5) * 2.0; // -1..1
    for (let x = 0; x < width; x++) {
      const nx = (x / (width - 1) - 0.5) * 2.0; // -1..1

      // 纤细锋利的赤道拉丝光束 + 柔和中心椭圆核，四周平滑归零
      const sharpLine = Math.exp(-Math.pow(ny * 18.5, 2.0)) * Math.exp(-Math.pow(nx * 1.65, 2.0));
      const softCore = Math.exp(-Math.pow(ny * 5.2, 2.0)) * Math.exp(-Math.pow(nx * 3.4, 2.0)) * 0.55;
      const edgeWindow = Math.pow(Math.max(0, 1.0 - nx * nx), 1.5) * Math.pow(Math.max(0, 1.0 - ny * ny), 1.5);

      const val = Math.min(1.0, (sharpLine + softCore) * edgeWindow);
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
 * 360° 放射太阳神光贴图（中心留出柔和空腔，绝不把树顶星云水晶球内部的绚丽流云盖成白球！）
 */
export function createSunburstRaysTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  // 仅在球体边缘（r = 0.13*half）向外辐射纤细神光，球心保持清透
  const ringGlow = ctx.createRadialGradient(half, half, half * 0.08, half, half, half * 0.52);
  ringGlow.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  ringGlow.addColorStop(0.18, 'rgba(255, 255, 255, 0.38)');
  ringGlow.addColorStop(0.48, 'rgba(255, 255, 255, 0.10)');
  ringGlow.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = ringGlow;
  ctx.fillRect(0, 0, size, size);

  const rayCount = 40;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < rayCount; i++) {
    const angle = (i / rayCount) * Math.PI * 2;
    const isCardinal = i % 10 === 0;
    const isMajor = i % 2 === 0;
    const innerR = half * 0.10;
    const len = half * (isCardinal ? 0.98 : isMajor ? 0.80 : 0.56 + ((i * 7) % 5) * 0.05);
    const thickness = size * (isCardinal ? 0.0085 : isMajor ? 0.0055 : 0.0035);
    const alpha = isCardinal ? 0.78 : isMajor ? 0.42 : 0.22;

    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(angle);

    const g = ctx.createLinearGradient(innerR, 0, len, 0);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    g.addColorStop(0.10, `rgba(255, 255, 255, ${alpha})`);
    g.addColorStop(0.42, `rgba(255, 255, 255, ${alpha * 0.42})`);
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(innerR, -thickness * 0.5);
    ctx.lineTo(innerR + (len - innerR) * 0.12, -thickness);
    ctx.lineTo(len, 0);
    ctx.lineTo(innerR + (len - innerR) * 0.12, thickness);
    ctx.lineTo(innerR, thickness * 0.5);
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
    { x: -0.18, y: 0.1, r: 0.62, a: 0.2 },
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
