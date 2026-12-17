/**
 * 纯代码 Web Audio API「空灵星际八音盒 & 深空宇宙共振声景」合成器（零外部音频文件）
 * - 深空五度泛音暖垫（Cosmic Ambient Pad）
 * - 水晶钟琴八音盒圣诞星空变奏旋律（带立体声反馈混响延迟）
 * - 许愿彗星撞击树顶星云天球时的五声音阶水晶风铃琶音
 */
export function createCosmicAudio(initiallyEnabled = true) {
  let ctx = null;
  let masterGain = null;
  let delayNode = null;
  let enabled = initiallyEnabled;
  let unlocked = false;
  let melodyTimer = null;
  let noteIndex = 0;

  // 空灵圣诞星空水晶八音盒音列（《Silent Night / 平安夜》与星际五度泛音交织，静谧浪漫）
  const MELODY_NOTES = [
    { freq: 392.00, dur: 0.95 }, // G4
    { freq: 440.00, dur: 0.48 }, // A4
    { freq: 392.00, dur: 0.95 }, // G4
    { freq: 329.63, dur: 1.45 }, // E4
    { freq: 392.00, dur: 0.95 }, // G4
    { freq: 440.00, dur: 0.48 }, // A4
    { freq: 392.00, dur: 0.95 }, // G4
    { freq: 329.63, dur: 1.45 }, // E4
    { freq: 587.33, dur: 1.15 }, // D5
    { freq: 587.33, dur: 0.65 }, // D5
    { freq: 493.88, dur: 1.45 }, // B4
    { freq: 523.25, dur: 1.15 }, // C5
    { freq: 523.25, dur: 0.65 }, // C5
    { freq: 392.00, dur: 1.55 }, // G4
    { freq: 440.00, dur: 0.95 }, // A4
    { freq: 440.00, dur: 0.55 }, // A4
    { freq: 523.25, dur: 0.95 }, // C5
    { freq: 493.88, dur: 0.55 }, // B4
    { freq: 440.00, dur: 0.95 }, // A4
    { freq: 392.00, dur: 0.95 }, // G4
    { freq: 440.00, dur: 0.55 }, // A4
    { freq: 392.00, dur: 0.95 }, // G4
    { freq: 329.63, dur: 1.65 }, // E4
  ];

  function initGraph() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = enabled ? 0.26 : 0.0;
    masterGain.connect(ctx.destination);

    // 太空混响反馈延迟线
    delayNode = ctx.createDelay(1.2);
    delayNode.delayTime.value = 0.38;
    const fbGain = ctx.createGain();
    fbGain.gain.value = 0.42;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2400;

    delayNode.connect(lp);
    lp.connect(fbGain);
    fbGain.connect(delayNode);
    delayNode.connect(masterGain);

    // 深空柔和 C 大调九和弦暖垫（极低音量衬托深邃宇宙呼吸感）
    const padFreqs = [130.81, 196.0, 246.94, 293.66]; // C3, G3, B3, D4
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 420;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.11;
    padFilter.connect(padGain);
    padGain.connect(masterGain);

    for (const f of padFreqs) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      osc.detune.value = (Math.random() - 0.5) * 8;
      osc.connect(padFilter);
      osc.start();
    }

    startMelodyLoop();
  }

  function playCelestaNote(freq, volume = 0.22, decay = 1.9) {
    if (!ctx || !enabled || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // 基频正弦 + 高八度泛音三角形波，模拟空灵水晶八音盒音色
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2.0, now);

    const g1 = ctx.createGain();
    const g2 = ctx.createGain();

    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.linearRampToValueAtTime(volume, now + 0.014);
    g1.gain.exponentialRampToValueAtTime(0.0008, now + decay);

    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.linearRampToValueAtTime(volume * 0.18, now + 0.008);
    g2.gain.exponentialRampToValueAtTime(0.0005, now + decay * 0.45);

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(masterGain);
    g1.connect(delayNode);
    g2.connect(delayNode);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + decay + 0.05);
    osc2.stop(now + decay * 0.5 + 0.05);
  }

  function startMelodyLoop() {
    if (melodyTimer) clearTimeout(melodyTimer);
    function step() {
      const item = MELODY_NOTES[noteIndex % MELODY_NOTES.length];
      noteIndex++;
      if (enabled && ctx && ctx.state === 'running') {
        playCelestaNote(item.freq, 0.21, 2.1);
        // 偶尔轻触低八度伴奏根音
        if (noteIndex % 4 === 1) {
          playCelestaNote(item.freq * 0.5, 0.09, 2.6);
        }
      }
      melodyTimer = setTimeout(step, item.dur * 1000);
    }
    melodyTimer = setTimeout(step, 350);
  }

  function unlock() {
    if (!enabled) return;
    if (!ctx) initGraph();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    unlocked = true;
  }

  function setEnabled(next) {
    enabled = Boolean(next);
    if (enabled && !ctx) {
      initGraph();
    }
    if (ctx) {
      if (enabled && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      masterGain.gain.setTargetAtTime(enabled ? 0.26 : 0.0, ctx.currentTime, 0.12);
    }
    return enabled;
  }

  function toggle() {
    return setEnabled(!enabled);
  }

  function playWishChime() {
    if (!enabled) return;
    unlock();
    if (!ctx || ctx.state !== 'running') return;
    // 清脆五声水晶风铃上行琶音
    const chime = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5];
    chime.forEach((f, idx) => {
      setTimeout(() => playCelestaNote(f, 0.16, 1.5), idx * 65);
    });
  }

  // 首次用户点击或按键时自动优雅唤醒浏览器音频上下文
  const autoUnlockHandler = () => {
    if (!unlocked && enabled) unlock();
  };
  window.addEventListener('pointerdown', autoUnlockHandler, { passive: true });
  window.addEventListener('keydown', autoUnlockHandler, { passive: true });

  return {
    unlock,
    toggle,
    setEnabled,
    isEnabled: () => enabled,
    playWishChime,
  };
}
