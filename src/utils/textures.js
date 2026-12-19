import * as THREE from 'three';

/**
 * 摄影级电影光学程序化贴图库（完全遵循原抖音视频高级银钻、月光紫、暖香槟金与深空星云质感）
 */

/**
 * 摄影级锐利微星贴图（针尖高亮核 + 极柔和自然大气衰减，彻底杜绝大块糖果色圆点！）
 */
export function createPinpointStarTexture(size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.09, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.24, 'rgba(255, 255, 255, 0.34)');
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.06)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 电影镜头光圈级极细四芒/六芒钻石星芒（还原原片 00:10 珠宝级锋利星闪！）
 */
export function createDiamondGlintTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  const halo = ctx.createRadialGradient(half, half, 0, half, half, half * 0.28);
  halo.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  halo.addColorStop(0.18, 'rgba(255, 255, 255, 0.85)');
  halo.addColorStop(0.50, 'rgba(255, 255, 255, 0.14)');
  halo.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.globalCompositeOperation = 'lighter';
  // 主十字光针（极细极长）
  for (let i = 0; i < 2; i++) {
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(i * Math.PI * 0.5);

    const g = ctx.createLinearGradient(-half, 0, half, 0);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    g.addColorStop(0.18, 'rgba(255, 255, 255, 0.14)');
    g.addColorStop(0.44, 'rgba(255, 255, 255, 0.88)');
    g.addColorStop(0.5, 'rgba(255, 255, 255, 1.0)');
    g.addColorStop(0.56, 'rgba(255, 255, 255, 0.88)');
    g.addColorStop(0.82, 'rgba(255, 255, 255, 0.14)');
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, half * 0.96, size * 0.011, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 45° 对角微细光针
  for (let i = 0; i < 2; i++) {
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(Math.PI * 0.25 + i * Math.PI * 0.5);

    const g = ctx.createLinearGradient(-half * 0.48, 0, half * 0.48, 0);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
    g.addColorStop(0.42, 'rgba(255, 255, 255, 0.30)');
    g.addColorStop(0.5, 'rgba(255, 255, 255, 0.72)');
    g.addColorStop(0.58, 'rgba(255, 255, 255, 0.30)');
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, half * 0.46, size * 0.008, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 丝雾宽银幕变形光刃贴图（还原 00:00 地平线、00:01 斜贯银河光刃与 00:06 斜掠光弧）
 */
export function createAnamorphicStreakTexture(width = 512, height = 128) {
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
      // 指数丝滑渐细光学光刃（彻底消除中心左右突兀加粗的矩形肩部！）
      const ax = Math.abs(nx);
      const needle = Math.exp(-Math.pow(ny * 26.0, 2.0)) * Math.exp(-ax * 2.15);
      const silkAura = Math.exp(-Math.pow(ny * 7.5, 2.0)) * Math.exp(-ax * 3.4) * 0.44;
      const softHalo = Math.exp(-Math.pow(ny * 3.2, 2.0)) * Math.exp(-Math.pow(nx * 3.2, 2.0)) * 0.22;
      const win = Math.pow(Math.max(0, 1.0 - nx * nx), 1.5) * Math.pow(Math.max(0, 1.0 - ny * ny), 1.4);

      const val = Math.min(1.0, (needle + silkAura + softHalo) * win);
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
 * 连续极坐标光学衍射 360° 丝雾星芒贴图（彻底告别生硬纸片三角尖刺，还原原片丝滑通透的电影神光！）
 */
export function createSunburstTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;
  const half = size / 2;

  for (let y = 0; y < size; y++) {
    const dy = (y - half + 0.5) / half;
    for (let x = 0; x < size; x++) {
      const dx = (x - half + 0.5) / half;
      const r = Math.hypot(dx, dy);
      if (r >= 1.0) continue;

      const a = Math.atan2(dy, dx);
      // 多频率平滑角向光学衍射谐波：数百道自然强弱交错的丝雾羽化神光，零锐利多边形三角边缘！
      const h1 = 0.5 + 0.5 * Math.cos(a * 12.0 + 0.35);
      const h2 = 0.5 + 0.5 * Math.cos(a * 28.0 - 0.80);
      const h3 = 0.5 + 0.5 * Math.cos(a * 46.0 + 1.45);
      const h4 = 0.5 + 0.5 * Math.cos(a * 84.0 - 0.42);
      const h5 = 0.5 + 0.5 * Math.cos(a * 5.0 + 0.90);

      const rays =
        Math.pow(h1, 5.5) * 0.36 +
        Math.pow(h2, 6.5) * 0.30 +
        Math.pow(h3, 7.5) * 0.22 +
        Math.pow(h4, 8.0) * 0.14 +
        Math.pow(h1 * h5, 3.0) * 0.22;

      // 丝滑指数径向衰减 + 外缘 100% 归零羽化窗口（彻底消除暗黑星空下任何微弱圆盘边界！）
      const edgeZero = Math.pow(Math.max(0.0, 1.0 - r), 1.85);
      const radialEnv = Math.exp(-r * 3.15) * edgeZero;
      const softCore = Math.exp(-r * r * 16.0) * 0.62 * edgeZero;
      const atmosphericHalo = Math.exp(-r * r * 5.2) * 0.14 * edgeZero;

      // 核心偏冰白钻石高光，外射线带极淡柔和香槟冷光
      const intensity = Math.min(1.0, softCore + atmosphericHalo + rays * radialEnv * 1.48);
      const warmMix = Math.min(1.0, r * 0.65);

      const idx = (y * size + x) * 4;
      data[idx] = 255;
      data[idx + 1] = Math.round(255 - warmMix * 10);
      data[idx + 2] = Math.round(255 - warmMix * 20);
      data[idx + 3] = Math.round(intensity * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 真实天文星云尘埃丝缕贴图（带絮状暗纹层次，还原原片银河与 00:02 漩涡云气！）
 */
export function createSilkNebulaTexture(size = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;

  const puffs = [
    { x: 0.0, y: 0.0, rx: 0.90, ry: 0.58, a: 0.24, rot: 0.1 },
    { x: -0.22, y: 0.08, rx: 0.62, ry: 0.42, a: 0.18, rot: -0.25 },
    { x: 0.24, y: -0.10, rx: 0.56, ry: 0.36, a: 0.17, rot: 0.32 },
    { x: 0.05, y: 0.16, rx: 0.48, ry: 0.30, a: 0.14, rot: -0.1 },
    { x: -0.10, y: -0.18, rx: 0.52, ry: 0.32, a: 0.14, rot: 0.2 },
  ];

  for (const p of puffs) {
    ctx.save();
    ctx.translate(half + p.x * half, half + p.y * half);
    ctx.rotate(p.rot);
    ctx.scale(1.0, p.ry / p.rx);
    const rad = p.rx * half;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rad);
    g.addColorStop(0.0, `rgba(255, 255, 255, ${p.a})`);
    g.addColorStop(0.45, `rgba(255, 255, 255, ${p.a * 0.42})`);
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
