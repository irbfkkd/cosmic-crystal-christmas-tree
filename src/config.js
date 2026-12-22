/**
 * 星河凝树 · 终极高定升级版配置
 * 支持 URL 定制与调试参数：
 *   ?theme=opal|aurora|rose|gold    宇宙光谱主题（默认 opal 1:1 原片银钻）
 *   ?title=Merry%20Christmas        主标题（花体英文）
 *   ?msg=第一行|第二行|第三行        祝福诗句（使用 | 分行）
 *   ?en=May%20your%20winter...      英文星际跋文
 *   ?clean=1                        默认进入零 UI 纯享宇宙大片模式
 *   ?loop=1                         开启 15s 自动循环模式（默认播放完毕永久定格交互）
 *   ?t=14.5                         定格在指定秒数（便于逐帧校验）
 *   ?quality=low|medium|high        粒子密度档位
 */

const params = new URLSearchParams(window.location.search);
const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
const qualityParam = params.get('quality');
const quality = qualityParam || (isMobile ? 'medium' : 'high');

export const THEMES = {
  opal: {
    id: 'opal',
    name: '星河银钻',
    desc: '1:1 原片高定 · 钻白 / 月光紫 / 香槟金',
    swatch: 'linear-gradient(135deg, #ffffff 0%, #c4b5fd 52%, #fde68a 100%)',
    accent: '#fde68a',
    skyA: '#3869b8',
    skyB: '#5a4ca8',
    aurora: '#6366f1',
    canopyDeep: '#24295c',
    canopyMid: '#adb7fa',
    canopyEdge: '#7dd3fc',
    ribbonWarm: '#fad97a',
    ribbonCool: '#c2d1ff',
    orbVoid: '#090e2b',
    orbBlue: '#3b82f6',
    orbViolet: '#7c5cff',
    orbPeach: '#ffd6b3',
    sunburstA: '#f8fbff',
    sunburstB: '#dbe7ff',
    floorTint: '#ffea9e',
    wishTint: '#fde68a',
  },
  aurora: {
    id: 'aurora',
    name: '极光圣夜',
    desc: '冰川极光 · 翡翠青 / 冰晶白 / 浅星金',
    swatch: 'linear-gradient(135deg, #ecfeff 0%, #2dd4bf 52%, #38bdf8 100%)',
    accent: '#5eead4',
    skyA: '#0f766e',
    skyB: '#1d4ed8',
    aurora: '#14b8a6',
    canopyDeep: '#0d3b4c',
    canopyMid: '#67e8f9',
    canopyEdge: '#5eead4',
    ribbonWarm: '#a7f3d0',
    ribbonCool: '#bae6fd',
    orbVoid: '#082f49',
    orbBlue: '#0284c7',
    orbViolet: '#14b8a6',
    orbPeach: '#d1fae5',
    sunburstA: '#f0fdfa',
    sunburstB: '#67e8f9',
    floorTint: '#99f6e4',
    wishTint: '#5eead4',
  },
  rose: {
    id: 'rose',
    name: '星云粉钻',
    desc: '玫瑰星云 · 樱花粉钻 / 丝绒紫 / 香槟金',
    swatch: 'linear-gradient(135deg, #fff1f2 0%, #f472b6 54%, #fde68a 100%)',
    accent: '#f9a8d4',
    skyA: '#831843',
    skyB: '#581c87',
    aurora: '#ec4899',
    canopyDeep: '#4a1237',
    canopyMid: '#f9a8d4',
    canopyEdge: '#e879f9',
    ribbonWarm: '#fbcfe8',
    ribbonCool: '#fde68a',
    orbVoid: '#3b0764',
    orbBlue: '#9d174d',
    orbViolet: '#c026d3',
    orbPeach: '#ffe4e6',
    sunburstA: '#fff1f2',
    sunburstB: '#fbcfe8',
    floorTint: '#f9a8d4',
    wishTint: '#f472b6',
  },
  gold: {
    id: 'gold',
    name: '流金超新星',
    desc: '皇家流金 · 琥珀星金 / 象牙白 / 暮光铜',
    swatch: 'linear-gradient(135deg, #fffbeb 0%, #fbbf24 55%, #ea580c 100%)',
    accent: '#fcd34d',
    skyA: '#78350f',
    skyB: '#312e81',
    aurora: '#f59e0b',
    canopyDeep: '#451a03',
    canopyMid: '#fcd34d',
    canopyEdge: '#fed7aa',
    ribbonWarm: '#fef08a',
    ribbonCool: '#fdba74',
    orbVoid: '#271305',
    orbBlue: '#b45309',
    orbViolet: '#9a3412',
    orbPeach: '#fef3c7',
    sunburstA: '#fffef2',
    sunburstB: '#fbbf24',
    floorTint: '#fcd34d',
    wishTint: '#fbbf24',
  },
  obsidian: {
    id: 'obsidian',
    name: '极夜铂钻',
    desc: '高定典藏 · 冰川铂金 / 深蓝星钻 / 午夜黑曜',
    swatch: 'linear-gradient(135deg, #ffffff 0%, #93c5fd 52%, #1e3a8a 100%)',
    accent: '#bae6fd',
    skyA: '#1d4ed8',
    skyB: '#1e1b4b',
    aurora: '#38bdf8',
    canopyDeep: '#0c1a3e',
    canopyMid: '#93c5fd',
    canopyEdge: '#e0f2fe',
    ribbonWarm: '#f1f5f9',
    ribbonCool: '#7dd3fc',
    orbVoid: '#040a1d',
    orbBlue: '#1d4ed8',
    orbViolet: '#38bdf8',
    orbPeach: '#e0f2fe',
    sunburstA: '#ffffff',
    sunburstB: '#93c5fd',
    floorTint: '#bae6fd',
    wishTint: '#7dd3fc',
  },
};

export const THEME_ORDER = ['opal', 'aurora', 'rose', 'gold', 'obsidian'];

export const DEFAULT_WISH = {
  title: 'Merry Christmas',
  lines: [
    '跨越亿万光年的星尘，',
    '为你凝成一棵永恒闪烁的水晶树。',
    '愿你眼底常有星河，岁岁皆如所愿。',
  ],
  en: 'Born from starlight, glowing forever for you.',
};

function parseWishLines(raw) {
  if (!raw) return DEFAULT_WISH.lines;
  const cleaned = raw
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);
  return cleaned.length > 0 ? cleaned : DEFAULT_WISH.lines;
}

const rawTheme = params.get('theme');
const initialTheme = rawTheme && THEMES[rawTheme] ? rawTheme : 'opal';

export const CONFIG = {
  loopDuration: 15.0,
  loop: params.get('loop') === '1',
  clean: params.get('clean') === '1',
  themeKey: initialTheme,
  quality,
  particleScale: quality === 'low' ? 0.55 : quality === 'medium' ? 0.78 : 1.0,
  fixedTime: params.has('t') ? Math.max(0, parseFloat(params.get('t')) || 0) : null,
  wish: {
    title: (params.get('title') || '').trim().slice(0, 40) || DEFAULT_WISH.title,
    lines: parseWishLines(params.get('msg')),
    en: (params.get('en') || '').trim().slice(0, 80) || DEFAULT_WISH.en,
  },
};
