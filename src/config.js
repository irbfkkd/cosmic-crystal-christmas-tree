/**
 * 全局配置与四大高对比宝石级宇宙光谱主题
 */

const params = new URLSearchParams(window.location.search);

function parseLines(raw, fallback) {
  if (!raw) return fallback;
  const arr = raw
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
  return arr.length ? arr : fallback;
}

const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
const qualityParam = params.get('quality');
const quality = qualityParam || (isMobile ? 'medium' : 'high');

export const THEMES = {
  // 1:1 复刻原视频：清透冰晶蓝紫纱裙 + 深邃暗空内衬 + 暖金/玫红/电光青高饱和四芒星闪
  opal: {
    id: 'opal',
    label: '星河欧泊 (原片)',
    bg: '#020309',
    coreHot: '#fffdf2',
    coreGold: '#f59e0b',
    veilPrimary: '#c7d2fe',
    veilSecondary: '#38bdf8',
    veilAccent: '#8b5cf6',
    ribbonCore: '#fff3c4',
    ribbonGlow: '#f59e0b',
    ribbonPrismA: '#06b6d4',
    ribbonPrismB: '#ec4899',
    discInner: '#fbbf24',
    discMid: '#3b82f6',
    discOuter: '#9333ea',
    glintA: '#ffb703', // 璀璨琥珀暖金
    glintB: '#ff2e93', // 霓虹玫红粉钻
    glintC: '#00e5ff', // 电光青蓝
    glintD: '#f8fafc', // 晶钻白
    nebulaDeep: '#1e1b4b',
    nebulaA: '#fb923c',
    nebulaB: '#ec4899',
    nebulaC: '#60a5fa',
  },
  // 流金超新星
  gold: {
    id: 'gold',
    label: '流金超新星',
    bg: '#040307',
    coreHot: '#fffbeb',
    coreGold: '#d97706',
    veilPrimary: '#fde68a',
    veilSecondary: '#f59e0b',
    veilAccent: '#ea580c',
    ribbonCore: '#fef9c3',
    ribbonGlow: '#d97706',
    ribbonPrismA: '#fbbf24',
    ribbonPrismB: '#f97316',
    discInner: '#fde047',
    discMid: '#d97706',
    discOuter: '#9a3412',
    glintA: '#ffd166',
    glintB: '#f97316',
    glintC: '#fef08a',
    glintD: '#ffffff',
    nebulaDeep: '#291507',
    nebulaA: '#fbbf24',
    nebulaB: '#ea580c',
    nebulaC: '#fde68a',
  },
  // 极夜冰蓝极光
  aurora: {
    id: 'aurora',
    label: '极夜冰蓝',
    bg: '#01040b',
    coreHot: '#ecfeff',
    coreGold: '#0284c7',
    veilPrimary: '#bae6fd',
    veilSecondary: '#06b6d4',
    veilAccent: '#6366f1',
    ribbonCore: '#cffafe',
    ribbonGlow: '#14b8a6',
    ribbonPrismA: '#0ea5e9',
    ribbonPrismB: '#8b5cf6',
    discInner: '#67e8f9',
    discMid: '#0284c7',
    discOuter: '#4f46e5',
    glintA: '#22d3ee',
    glintB: '#818cf8',
    glintC: '#2dd4bf',
    glintD: '#ffffff',
    nebulaDeep: '#081e36',
    nebulaA: '#22d3ee',
    nebulaB: '#6366f1',
    nebulaC: '#10b981',
  },
  // 星云玫瑰粉钻
  rose: {
    id: 'rose',
    label: '星云粉钻',
    bg: '#050108',
    coreHot: '#fdf2f8',
    coreGold: '#db2777',
    veilPrimary: '#f9a8d4',
    veilSecondary: '#ec4899',
    veilAccent: '#a855f7',
    ribbonCore: '#fef3c7',
    ribbonGlow: '#f59e0b',
    ribbonPrismA: '#ec4899',
    ribbonPrismB: '#a855f7',
    discInner: '#f472b6',
    discMid: '#d946ef',
    discOuter: '#6b21a8',
    glintA: '#fbbf24',
    glintB: '#ff2e93',
    glintC: '#d946ef',
    glintD: '#ffffff',
    nebulaDeep: '#2b0926',
    nebulaA: '#fb7185',
    nebulaB: '#d946ef',
    nebulaC: '#fbbf24',
  },
};

const initialThemeKey = THEMES[params.get('theme')] ? params.get('theme') : 'opal';

export const CONFIG = {
  cinematicDuration: 12.6,
  loopTotalDuration: 15.0,
  originalLoop: params.get('loop') === '1',

  cleanMode: params.get('clean') === '1',
  urlClean: params.get('clean') === '1',
  // 默认先 100% 还原无字原片；当通过定制分享链接打开（带 title/msg）或用户点击「✦ 寄语」时优雅展开祝福卡片
  showWishCard: params.has('wish') ? params.get('wish') === '1' : params.has('title') || params.has('msg'),

  themeKey: initialThemeKey,

  wish: {
    title: params.get('title') || 'Merry Christmas',
    lines: parseLines(params.get('msg'), [
      '我不懂代码的浪漫，',
      '但我把整片星河凝成圣诞树送给你。',
      '愿你眼底有星辰，岁岁常欢愉。',
    ]),
    en: params.get('en') || 'From stardust vortex to eternal crystal light.',
  },

  quality,
  particleScale: quality === 'low' ? 0.48 : quality === 'medium' ? 0.74 : 1.0,

  audioEnabled: params.get('audio') !== '0',
  fixedTime: params.has('t') ? Math.max(0, parseFloat(params.get('t')) || 0) : null,
  autoRecord: params.get('record') === '1',
};
