/**
 * 1:1 原片配置
 * 支持调试参数：
 *   ?t=14.5          定格在指定秒数（0.0 ~ 15.0+）
 *   ?loop=1          开启 15s 自动循环模式（默认结束后永久定格观赏整棵神树）
 *   ?quality=low|medium|high
 */

const params = new URLSearchParams(window.location.search);
const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
const qualityParam = params.get('quality');
const quality = qualityParam || (isMobile ? 'medium' : 'high');

export const THEMES = {
  opal: {
    id: 'opal',
    bg: '#020309',
    coreHot: '#fffef7',
    coreGold: '#f59e0b',
    veilDeep: '#2e2968',
    veilPrimary: '#eef2ff',
    veilSecondary: '#7dd3fc',
    veilAccent: '#c4b5fd',
    ribbonCore: '#fffef5',
    ribbonGlow: '#fde047',
    ribbonPrismA: '#38bdf8',
    ribbonPrismB: '#f472b6',
    discInner: '#fde68a',
    discMid: '#60a5fa',
    discOuter: '#a855f7',
    glintA: '#ffba08',
    glintB: '#ff2e93',
    glintC: '#00d9ff',
    glintD: '#ffffff',
    nebulaA: '#fde68a',
    nebulaB: '#e9d5ff',
    nebulaC: '#93c5fd',
  },
};

export const CONFIG = {
  loopDuration: 15.0,
  loop: params.get('loop') === '1',
  themeKey: 'opal',
  quality,
  particleScale: quality === 'low' ? 0.55 : quality === 'medium' ? 0.78 : 1.0,
  fixedTime: params.has('t') ? Math.max(0, parseFloat(params.get('t')) || 0) : null,
};
