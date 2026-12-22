import { CONFIG, DEFAULT_WISH, THEMES, THEME_ORDER } from '../config.js';

export const ICONIC_CHAPTERS = [
  { id: 'lightning', name: '紫白电弧奇点', timeLabel: '00:02.0', t: 2.00, freeze: true },
  { id: 'vortex', name: '穹顶双环冰塔', timeLabel: '00:06.5', t: 6.46, freeze: true },
  { id: 'spire', name: '尖塔极光光刃', timeLabel: '00:09.6', t: 9.60, freeze: true },
  { id: 'orb', name: '巨型星云天球', timeLabel: '00:11.5', t: 11.48, freeze: true },
  { id: 'finale', name: '银河神树全景', timeLabel: '00:14.5', t: 14.50, freeze: false },
];

export function createStudioUi({
  onWish,
  onShower,
  onToggleCruise,
  onSelectTheme,
  onJumpChapter,
  onResumeLive,
  onToggleAudio,
  onSnapshot,
  onRecord,
  onReplay,
  onCleanChange,
}) {
  const introAudioBtn = document.getElementById('intro-audio-btn');
  const introAudioLabel = document.getElementById('intro-audio-label');
  const wishCard = document.getElementById('wish-card');
  const wishTitleEl = document.getElementById('wish-title');
  const wishOrnamentEl = document.getElementById('wish-ornament');
  const wishLinesEl = document.getElementById('wish-lines');
  const wishEnEl = document.getElementById('wish-en');
  const wishHintEl = document.getElementById('wish-hint');

  const dock = document.getElementById('studio-dock');
  const btnWish = document.getElementById('btn-wish');
  const btnShower = document.getElementById('btn-shower');
  const btnCruise = document.getElementById('btn-cruise');
  const wishBadge = document.getElementById('wish-badge');
  const btnPalette = document.getElementById('btn-palette');
  const paletteDot = document.getElementById('palette-dot');
  const popPalette = document.getElementById('pop-palette');
  const paletteList = document.getElementById('palette-list');

  const btnChapters = document.getElementById('btn-chapters');
  const popChapters = document.getElementById('pop-chapters');
  const chapterList = document.getElementById('chapter-list');
  const btnResumeLive = document.getElementById('btn-resume-live');

  const btnCustomize = document.getElementById('btn-customize');
  const btnAudio = document.getElementById('btn-audio');
  const btnSnapshot = document.getElementById('btn-snapshot');
  const btnRecord = document.getElementById('btn-record');
  const btnClean = document.getElementById('btn-clean');
  const btnReplay = document.getElementById('btn-replay');
  const btnHideDock = document.getElementById('btn-hide-dock');
  const showDockBtn = document.getElementById('show-dock-btn');
  const toggleCleanCardBtn = document.getElementById('toggle-clean-card-btn');
  const exitCleanBtn = document.getElementById('exit-clean-btn');

  const recIndicator = document.getElementById('rec-indicator');
  const recText = document.getElementById('rec-text');
  const toastEl = document.getElementById('studio-toast');

  const modal = document.getElementById('wish-modal');
  const modalClose = document.getElementById('modal-close');
  const inputTitle = document.getElementById('input-title');
  const inputLines = document.getElementById('input-lines');
  const inputEn = document.getElementById('input-en');
  const modalThemes = document.getElementById('modal-themes');
  const btnModalApply = document.getElementById('btn-modal-apply');
  const btnModalCopy = document.getElementById('btn-modal-copy');
  const modalStatus = document.getElementById('modal-status');

  let activeThemeKey = CONFIG.themeKey;
  let modalThemeKey = CONFIG.themeKey;
  let activeChapterId = 'finale';
  let isClean = CONFIG.clean;
  let isDockHidden = new URLSearchParams(window.location.search).get('dock') !== '1';
  let isCardHidden = false;
  let toastTimer = null;

  if (isClean) {
    document.body.classList.add('is-clean');
  }
  if (isDockHidden) {
    document.body.classList.add('is-dock-hidden');
  }

  function showToast(msg, ms = 2400) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), ms);
  }

  function closePopovers() {
    popPalette?.classList.remove('is-open');
    popPalette?.setAttribute('aria-hidden', 'true');
    btnPalette?.classList.remove('is-open');
    popChapters?.classList.remove('is-open');
    popChapters?.setAttribute('aria-hidden', 'true');
    btnChapters?.classList.remove('is-open');
  }

  function renderWishText(wish) {
    if (wishTitleEl) wishTitleEl.textContent = wish.title;
    if (wishLinesEl) {
      wishLinesEl.innerHTML = '';
      wish.lines.forEach((line) => {
        const p = document.createElement('p');
        p.textContent = line;
        wishLinesEl.appendChild(p);
      });
    }
    if (wishEnEl) wishEnEl.textContent = wish.en;
  }

  function applyThemeAccent(key) {
    activeThemeKey = key;
    const t = THEMES[key] || THEMES.opal;
    document.documentElement.style.setProperty('--accent', t.accent);
    if (paletteDot) paletteDot.style.background = t.swatch;
    paletteList?.querySelectorAll('.palette-item').forEach((el) => {
      el.classList.toggle('is-active', el.dataset.theme === key);
    });
  }

  // 构建 4 大高定光谱选项
  if (paletteList) {
    THEME_ORDER.forEach((key) => {
      const theme = THEMES[key];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'palette-item';
      btn.dataset.theme = key;
      btn.innerHTML = `
        <span class="palette-swatch" style="background:${theme.swatch}"></span>
        <span class="palette-meta">
          <span class="palette-name">${theme.name}</span>
          <span class="palette-desc">${theme.desc}</span>
        </span>
      `;
      btn.addEventListener('click', () => {
        applyThemeAccent(key);
        onSelectTheme?.(key);
        showToast(`✦ 光谱切换 · ${theme.name}`);
        closePopovers();
      });
      paletteList.appendChild(btn);
    });
  }

  // 构建 5 大电影定格 3D 环游瞬间
  function syncChapterButtons(frozen) {
    chapterList?.querySelectorAll('.chapter-item').forEach((el) => {
      el.classList.toggle('is-active', el.dataset.chapter === activeChapterId);
    });
    if (btnResumeLive) btnResumeLive.hidden = !frozen;
  }

  if (chapterList) {
    ICONIC_CHAPTERS.forEach((ch) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chapter-item';
      btn.dataset.chapter = ch.id;
      btn.innerHTML = `
        <span class="chapter-name">${ch.name}</span>
        <span class="chapter-time">${ch.timeLabel}</span>
      `;
      btn.addEventListener('click', () => {
        activeChapterId = ch.id;
        syncChapterButtons(ch.freeze);
        onJumpChapter?.(ch);
        showToast(ch.freeze ? `✦ 已定格「${ch.name}」· 拖拽可 360° 环游` : '✦ 已回到银河神树全景');
        closePopovers();
      });
      chapterList.appendChild(btn);
    });
  }

  btnResumeLive?.addEventListener('click', () => {
    activeChapterId = 'finale';
    syncChapterButtons(false);
    onResumeLive?.();
    showToast('✦ 已恢复全景流转');
    closePopovers();
  });

  // 弹窗主题芯片
  function renderModalThemes() {
    if (!modalThemes) return;
    modalThemes.innerHTML = '';
    THEME_ORDER.forEach((key) => {
      const th = THEMES[key];
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `modal-theme-chip${key === modalThemeKey ? ' is-active' : ''}`;
      chip.innerHTML = `<span class="palette-swatch" style="width:13px;height:13px;background:${th.swatch}"></span><span>${th.name}</span>`;
      chip.addEventListener('click', () => {
        modalThemeKey = key;
        renderModalThemes();
      });
      modalThemes.appendChild(chip);
    });
  }

  function openModal() {
    closePopovers();
    modalThemeKey = activeThemeKey;
    if (inputTitle) inputTitle.value = CONFIG.wish.title;
    if (inputLines) inputLines.value = CONFIG.wish.lines.join('\n');
    if (inputEn) inputEn.value = CONFIG.wish.en;
    if (modalStatus) modalStatus.textContent = '';
    renderModalThemes();
    modal?.classList.add('is-open');
    modal?.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    modal?.classList.remove('is-open');
    modal?.setAttribute('aria-hidden', 'true');
  }

  function readModalData() {
    const title = (inputTitle?.value || '').trim().slice(0, 40) || DEFAULT_WISH.title;
    const rawLines = (inputLines?.value || '')
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 4);
    const lines = rawLines.length > 0 ? rawLines : DEFAULT_WISH.lines;
    const en = (inputEn?.value || '').trim().slice(0, 80) || DEFAULT_WISH.en;
    return { title, lines, en, theme: modalThemeKey };
  }

  function buildShareUrl(data) {
    const url = new URL(window.location.href);
    url.search = '';
    if (data.theme && data.theme !== 'opal') url.searchParams.set('theme', data.theme);
    if (data.title !== DEFAULT_WISH.title) url.searchParams.set('title', data.title);
    if (data.lines.join('|') !== DEFAULT_WISH.lines.join('|')) url.searchParams.set('msg', data.lines.join('|'));
    if (data.en !== DEFAULT_WISH.en) url.searchParams.set('en', data.en);
    return url.toString();
  }

  btnModalApply?.addEventListener('click', () => {
    const data = readModalData();
    CONFIG.wish.title = data.title;
    CONFIG.wish.lines = data.lines;
    CONFIG.wish.en = data.en;
    renderWishText(CONFIG.wish);
    applyThemeAccent(data.theme);
    onSelectTheme?.(data.theme);
    closeModal();
    showToast('✦ 专属星空贺卡已即时更新');
  });

  btnModalCopy?.addEventListener('click', async () => {
    const data = readModalData();
    CONFIG.wish.title = data.title;
    CONFIG.wish.lines = data.lines;
    CONFIG.wish.en = data.en;
    renderWishText(CONFIG.wish);
    applyThemeAccent(data.theme);
    onSelectTheme?.(data.theme);

    const link = buildShareUrl(data);
    try {
      await navigator.clipboard.writeText(link);
      if (modalStatus) modalStatus.textContent = '✦ 专属链接已复制，发给想祝福的人即可打开观看！';
      showToast('✦ 专属星空贺卡链接已复制');
    } catch {
      if (modalStatus) modalStatus.textContent = link;
    }
  });

  modalClose?.addEventListener('click', closeModal);
  modal?.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  // 底部中控按钮事件绑定
  btnWish?.addEventListener('click', () => {
    closePopovers();
    onWish?.();
  });

  btnShower?.addEventListener('click', () => {
    closePopovers();
    onShower?.();
  });

  btnCruise?.addEventListener('click', () => {
    closePopovers();
    onToggleCruise?.();
  });

  btnPalette?.addEventListener('click', (e) => {
    e.stopPropagation();
    const opening = !popPalette?.classList.contains('is-open');
    closePopovers();
    if (opening) {
      popPalette?.classList.add('is-open');
      popPalette?.setAttribute('aria-hidden', 'false');
      btnPalette?.classList.add('is-open');
    }
  });

  btnChapters?.addEventListener('click', (e) => {
    e.stopPropagation();
    const opening = !popChapters?.classList.contains('is-open');
    closePopovers();
    if (opening) {
      popChapters?.classList.add('is-open');
      popChapters?.setAttribute('aria-hidden', 'false');
      btnChapters?.classList.add('is-open');
    }
  });

  btnCustomize?.addEventListener('click', openModal);

  function syncAudioUi(enabled) {
    if (btnAudio) {
      btnAudio.classList.toggle('is-active', enabled);
      const mutedIco = btnAudio.querySelector('.ico-muted');
      const soundIco = btnAudio.querySelector('.ico-sound');
      if (mutedIco) mutedIco.hidden = enabled;
      if (soundIco) soundIco.hidden = !enabled;
    }
    if (introAudioBtn) {
      introAudioBtn.classList.toggle('is-active', enabled);
    }
    if (introAudioLabel) {
      introAudioLabel.textContent = enabled ? '星际配乐已开启' : '开启星际配乐';
    }
  }

  function handleAudioToggle() {
    const enabled = Boolean(onToggleAudio?.());
    syncAudioUi(enabled);
    showToast(enabled ? '🔊 星际交响与水晶八音盒已开启' : '🔇 已静音');
  }

  btnAudio?.addEventListener('click', handleAudioToggle);
  introAudioBtn?.addEventListener('click', handleAudioToggle);

  btnSnapshot?.addEventListener('click', () => {
    closePopovers();
    onSnapshot?.();
    showToast('📷 高清星空留影已保存');
  });

  btnRecord?.addEventListener('click', () => {
    closePopovers();
    onRecord?.();
  });

  function setCleanMode(next) {
    isClean = Boolean(next);
    document.body.classList.toggle('is-clean', isClean);
    if (!isClean) {
      isCardHidden = false;
      document.body.classList.remove('is-card-hidden');
      if (toggleCleanCardBtn) toggleCleanCardBtn.textContent = '隐藏贺卡';
    }
    closePopovers();
    onCleanChange?.(isClean);
    if (isClean) {
      showToast('✦ 已进入纯享贺卡模式（右下角可切换仅看神树或按 H 退出）', 2200);
    }
  }

  function setDockHidden(next) {
    isDockHidden = Boolean(next);
    document.body.classList.toggle('is-dock-hidden', isDockHidden);
    closePopovers();
    if (isDockHidden) {
      showToast('✦ 已收起底栏 · 点击「展开控制栏」或按 D 恢复', 1800);
    }
  }

  function setCardHidden(next) {
    isCardHidden = Boolean(next);
    document.body.classList.toggle('is-card-hidden', isCardHidden);
    if (toggleCleanCardBtn) {
      toggleCleanCardBtn.textContent = isCardHidden ? '显示贺卡' : '隐藏贺卡';
    }
  }

  btnClean?.addEventListener('click', () => setCleanMode(!isClean));
  exitCleanBtn?.addEventListener('click', () => setCleanMode(false));
  toggleCleanCardBtn?.addEventListener('click', () => setCardHidden(!isCardHidden));
  btnHideDock?.addEventListener('click', () => setDockHidden(true));
  showDockBtn?.addEventListener('click', () => setDockHidden(false));

  btnReplay?.addEventListener('click', () => {
    closePopovers();
    activeChapterId = 'finale';
    syncChapterButtons(false);
    onReplay?.();
  });

  window.addEventListener('click', (e) => {
    if (!e.target.closest?.('.dock-pop-wrap')) {
      closePopovers();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === 'h' || e.key === 'H') {
      setCleanMode(!isClean);
    } else if (e.key === 'c' || e.key === 'C') {
      onToggleCruise?.();
    } else if (e.key === 'd' || e.key === 'D') {
      if (isClean) setCleanMode(false);
      else setDockHidden(!isDockHidden);
    } else if (e.key === 'Escape') {
      closeModal();
      closePopovers();
    }
  });

  renderWishText(CONFIG.wish);
  applyThemeAccent(CONFIG.themeKey);
  syncChapterButtons(false);

  return {
    showToast,
    isModalOpen: () => Boolean(modal?.classList.contains('is-open')),
    isCleanMode: () => isClean,
    isCardVisible: () => !isCardHidden,
    setCruiseActive(active) {
      btnCruise?.classList.toggle('is-active', Boolean(active));
    },
    pulseCardOrnament() {
      if (!wishOrnamentEl) return;
      wishOrnamentEl.classList.remove('is-pulsing');
      void wishOrnamentEl.offsetWidth;
      wishOrnamentEl.classList.add('is-pulsing');
      setTimeout(() => wishOrnamentEl.classList.remove('is-pulsing'), 900);
    },
    setWishCount(count) {
      if (wishBadge) {
        wishBadge.hidden = count <= 0;
        wishBadge.textContent = String(count);
      }
      if (wishHintEl && count > 0) {
        wishHintEl.textContent = `✦ 已点亮 ${count} 颗守护许愿星 · 轻触夜空继续许愿`;
        wishHintEl.classList.add('is-fulfilled');
      }
    },
    setRecording(active, secondsLeft = 15) {
      if (!recIndicator) return;
      recIndicator.hidden = !active;
      if (recText && active) {
        recText.textContent = `正在录制电影级大片… ${Math.max(0, Math.ceil(secondsLeft))}s`;
      }
    },
    updateVisibility({ t, isInteractiveStage, cardReceded, hideAllForFixed }) {
      const showIntroAudio = !hideAllForFixed && !isClean && t > 0.35 && t < 14.4;
      introAudioBtn?.classList.toggle('is-visible', showIntroAudio);

      const showDock = !hideAllForFixed && !isClean && isInteractiveStage;
      dock?.classList.toggle('is-visible', showDock && !isDockHidden);
      showDockBtn?.classList.toggle('is-visible', showDock && isDockHidden);

      const showCard = !hideAllForFixed && !isCardHidden && isInteractiveStage && !cardReceded;
      wishCard?.classList.toggle('is-visible', showCard);
      wishCard?.classList.toggle('is-receded', Boolean(cardReceded));
    },
  };
}
