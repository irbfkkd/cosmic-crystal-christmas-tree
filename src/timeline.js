/**
 * 确定性时间轴、缓动数学库与六幕原片运镜阶段定义
 */

export function clamp(x, min = 0, max = 1) {
  return x < min ? min : x > max ? max : x;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function smootherstep(edge0, edge1, x) {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function easeOutCubic(t) {
  t = clamp(t);
  return 1 - Math.pow(1 - t, 3);
}

export function easeInOutCubic(t) {
  t = clamp(t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutQuart(t) {
  t = clamp(t);
  return 1 - Math.pow(1 - t, 4);
}

export function easeInOutSine(t) {
  t = clamp(t);
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

export function rangeProgress(t, start, end) {
  return clamp((t - start) / (end - start), 0, 1);
}

/**
 * 确定性伪随机数生成器（Mulberry32）
 */
export function createRNG(seed = 20261225) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 与抖音原视频 00:00 ~ 00:15 逐帧对齐的六幕史诗视觉阶段
 */
export const CINEMA_PHASES = [
  { start: 0.0, end: 1.25, code: '01 · 银盘地平线', desc: '赤道平视星系盘 · 光谱彩虹晕环' },
  { start: 1.25, end: 2.25, code: '02 · 旋臂倾转', desc: '对数螺旋星河倾斜 · 耀斑光刃破空' },
  { start: 2.25, end: 3.65, code: '03 · 穹顶星漩', desc: '俯瞰双层同心光环 · 冰晶尖塔初醒' },
  { start: 3.65, end: 5.85, code: '04 · 星河拔地成树', desc: '俯冲仰视曲速穿梭 · 七重水晶纱裙喷薄' },
  { start: 5.85, end: 8.4, code: '05 · 流金绕枝燃星冕', desc: '棱镜金带螺旋盘升 · 点亮树顶星云天球' },
  { start: 8.4, end: 9999, code: '06 · 银河神树盛景', desc: '银河璀璨全景揭示 · 自由漫游与许愿共振' },
];

export function getPhaseAt(t) {
  for (let i = CINEMA_PHASES.length - 1; i >= 0; i--) {
    if (t >= CINEMA_PHASES[i].start) return CINEMA_PHASES[i];
  }
  return CINEMA_PHASES[0];
}

/**
 * 计算核心量子形态进度（0 = 纯星系漩涡盘，1 = 完整七重水晶圣诞树）
 * 支持用户在控制台中手动拖动滑块实时覆盖！
 */
export function computeAutoMorph(t) {
  // 0 ~ 2.75s 为纯粹星系漩涡盘（2.35s 中心水晶尖塔初醒），2.8s ~ 4.95s 螺旋喷薄成完整七重水晶圣诞树（确保 00:04 已呈现拔地冲顶的震撼树形！）
  return smootherstep(2.8, 4.95, t);
}
