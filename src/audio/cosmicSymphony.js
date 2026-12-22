/**
 * 纯代码 Web Audio 电影级宇宙交响与空灵水晶八音盒（零外部音频素材）
 * - 实时同步 15s 原片剧情：奇点嗡鸣 -> 电弧晶闪 -> 02.45s 宇宙大爆炸次低音震撼 -> 06.8s 星塔升腾琶音 -> 12.09s 太阳神光大九和弦盛放
 * - 14.5s 定格后：无限温柔空灵的星空水晶八音盒变奏 + 深空五度暖垫
 * - 放飞许愿星与击中星云天球时：触发清透五声水晶风铃琶音与圣光共鸣和弦！
 */
export function createCosmicSymphony() {
  let ctx = null;
  let master = null;
  let reverbGain = null;
  let analyser = null;
  let freqBuf = null;
  let enabled = false;
  let padStarted = false;
  let lastMusicBoxStep = -1;
  let lastTriggerSec = -1;
  let impulseEnergy = 0;
  let smoothEnergy = 0;
  const firedCues = new Set();

  // D 大调星际空灵水晶八音盒音阶（Hz）
  const BOX_MELODY = [
    587.33, 739.99, 880.0, 1108.73, 1174.66, 880.0, 739.99, 659.25,
    587.33, 880.0, 987.77, 1174.66, 1318.51, 1174.66, 880.0, 739.99,
    493.88, 739.99, 880.0, 1174.66, 1479.98, 1318.51, 1108.73, 880.0,
    554.37, 659.25, 880.0, 1108.73, 1174.66, 987.77, 880.0, 739.99,
  ];

  function ensureContext() {
    if (ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = 0.0001;

    // 简易空间立体声延迟混响（赋予宏大宇宙殿堂空灵感）
    const delayL = ctx.createDelay(1.2);
    const delayR = ctx.createDelay(1.2);
    delayL.delayTime.value = 0.34;
    delayR.delayTime.value = 0.51;

    const fbL = ctx.createGain();
    const fbR = ctx.createGain();
    fbL.gain.value = 0.36;
    fbR.gain.value = 0.34;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2600;

    reverbGain = ctx.createGain();
    reverbGain.gain.value = 0.42;

    delayL.connect(fbL);
    fbL.connect(filter);
    filter.connect(delayR);
    delayR.connect(fbR);
    fbR.connect(delayL);

    delayL.connect(reverbGain);
    delayR.connect(reverbGain);
    reverbGain.connect(master);

    analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.82;
    freqBuf = new Uint8Array(analyser.frequencyBinCount);
    master.connect(analyser);
    analyser.connect(ctx.destination);

    // 把 delay 输入口挂在 reverbGain 上方便复用
    reverbGain._send = delayL;
    return true;
  }

  function startAmbientPad() {
    if (!ctx || padStarted) return;
    padStarted = true;
    const freqs = [73.42, 110.0, 146.83, 220.0]; // D2, A2, D3, A3 纯五度深空暖垫
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 460;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.09;
    padFilter.connect(padGain);
    padGain.connect(master);

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx < 2 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      osc.detune.value = (idx - 1.5) * 4.5;
      const g = ctx.createGain();
      g.gain.value = idx < 2 ? 0.38 : 0.16;
      osc.connect(g);
      g.connect(padFilter);
      osc.start();
    });
  }

  function playCrystalBell(freq, duration = 2.6, volume = 0.14, delaySec = 0) {
    if (!ctx || !enabled) return;
    impulseEnergy = Math.min(1.0, impulseEnergy + volume * 2.4);
    const now = ctx.currentTime + delaySec;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const osc3 = ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc3.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2.0, now);
    osc3.frequency.setValueAtTime(freq * 3.0, now);

    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    const g3 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.linearRampToValueAtTime(volume, now + 0.014);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.linearRampToValueAtTime(volume * 0.24, now + 0.01);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.45);

    g3.gain.setValueAtTime(0.0001, now);
    g3.gain.linearRampToValueAtTime(volume * 0.09, now + 0.008);
    g3.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.28);

    osc1.connect(g1);
    osc2.connect(g2);
    osc3.connect(g3);
    g1.connect(master);
    g2.connect(master);
    g3.connect(master);
    if (reverbGain && reverbGain._send) {
      g1.connect(reverbGain._send);
      g3.connect(reverbGain._send);
    }

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc1.stop(now + duration + 0.05);
    osc2.stop(now + duration * 0.5 + 0.05);
    osc3.stop(now + duration * 0.35 + 0.05);
  }

  function playSubBoom(startFreq = 98, endFreq = 32, duration = 2.2, volume = 0.34) {
    if (!ctx || !enabled) return;
    impulseEnergy = Math.min(1.0, impulseEnergy + volume * 2.2);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  function playChordSwell(notes, duration = 3.8, volume = 0.08) {
    if (!ctx || !enabled) return;
    notes.forEach((f, idx) => {
      playCrystalBell(f, duration, volume, idx * 0.055);
    });
  }

  function toggle() {
    if (!ensureContext()) return false;
    enabled = !enabled;
    if (enabled) {
      if (ctx.state === 'suspended') ctx.resume();
      startAmbientPad();
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(0.68, now, 0.25);
      // 轻敲一声清透启幕钟音给予即时反馈
      playCrystalBell(880.0, 1.8, 0.12, 0.02);
      playCrystalBell(1174.66, 2.2, 0.10, 0.14);
    } else {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(0.0001, now, 0.18);
    }
    return enabled;
  }

  function resetCues() {
    firedCues.clear();
    lastMusicBoxStep = -1;
    lastTriggerSec = -1;
  }

  function update(t) {
    if (!enabled || !ctx) return;
    if (t < lastTriggerSec - 1.0) {
      resetCues();
    }
    lastTriggerSec = t;

    // 1. 01.4s 奇点电弧初闪
    if (t >= 1.35 && t < 2.2 && !firedCues.has('arc')) {
      firedCues.add('arc');
      playChordSwell([587.33, 880.0, 1318.51], 1.6, 0.065);
    }
    // 2. 02.42s 宇宙大爆炸震撼低频冲击 + 晶铃爆发
    if (t >= 2.40 && t < 3.4 && !firedCues.has('bang')) {
      firedCues.add('bang');
      playSubBoom(110, 32, 2.4, 0.36);
      playChordSwell([293.66, 440.0, 587.33, 880.0, 1174.66], 3.2, 0.09);
    }
    // 3. 06.40s 穹顶双环与中心冰晶尖塔初醒
    if (t >= 6.40 && t < 7.5 && !firedCues.has('spire')) {
      firedCues.add('spire');
      playChordSwell([440.0, 587.33, 739.99, 1108.73, 1479.98], 3.4, 0.085);
    }
    // 4. 08.90s 埃菲尔尖塔极光斜掠光刃
    if (t >= 8.85 && t < 10.0 && !firedCues.has('slash')) {
      firedCues.add('slash');
      playSubBoom(78, 36, 1.5, 0.20);
      playChordSwell([493.88, 739.99, 987.77, 1318.51], 2.8, 0.085);
    }
    // 5. 11.95s 巨型星云天球 360° 太阳神光爆发（大九和弦辉煌盛放！）
    if (t >= 11.90 && t < 13.5 && !firedCues.has('sunburst')) {
      firedCues.add('sunburst');
      playSubBoom(92, 34, 2.5, 0.30);
      playChordSwell([293.66, 440.0, 587.33, 739.99, 880.0, 1108.73, 1318.51, 1479.98], 4.5, 0.095);
    }

    // 6. 14.4s 定格全景神树后：轻柔无限水晶八音盒旋律
    if (t >= 14.4) {
      const step = Math.floor((t - 14.4) / 0.62);
      if (step !== lastMusicBoxStep) {
        lastMusicBoxStep = step;
        const note = BOX_MELODY[step % BOX_MELODY.length];
        const accent = step % 4 === 0 ? 0.115 : 0.078;
        playCrystalBell(note, 2.4, accent, 0);
        if (step % 8 === 0) {
          playCrystalBell(note * 0.5, 3.6, 0.065, 0.04);
        }
      }
    }
  }

  function playWishLaunch() {
    if (!enabled || !ctx) return;
    playChordSwell([659.25, 880.0, 1174.66, 1479.98], 1.8, 0.08);
  }

  function playWishImpact() {
    if (!enabled || !ctx) return;
    playSubBoom(86, 36, 1.6, 0.22);
    playChordSwell([587.33, 739.99, 880.0, 1108.73, 1318.51, 1760.0], 3.8, 0.10);
  }

  function playMeteorShower() {
    if (!enabled || !ctx) return;
    playSubBoom(94, 34, 2.2, 0.28);
    // 璀璨竖琴滑音星河瀑布和弦
    const arp = [440.0, 587.33, 659.25, 739.99, 880.0, 1108.73, 1174.66, 1318.51, 1479.98, 1760.0];
    arp.forEach((f, idx) => {
      playCrystalBell(f, 3.2, 0.085, idx * 0.075);
    });
  }

  function getEnergy(dt = 0.016) {
    const safeDt = Math.max(dt, 0.016);
    impulseEnergy *= Math.exp(-safeDt * 2.4);
    let fftVal = 0;
    if (enabled && analyser && freqBuf) {
      analyser.getByteFrequencyData(freqBuf);
      let sum = 0;
      for (let i = 0; i < 24; i++) sum += freqBuf[i];
      fftVal = Math.min(1.0, (sum / (24 * 160)));
    }
    const target = enabled ? Math.min(1.0, Math.max(fftVal, impulseEnergy * 0.85)) : 0;
    smoothEnergy += (target - smoothEnergy) * (1.0 - Math.exp(-safeDt * 6.5));
    return smoothEnergy;
  }

  return {
    toggle,
    isEnabled: () => enabled,
    resetCues,
    update,
    playWishLaunch,
    playWishImpact,
    playMeteorShower,
    getEnergy,
  };
}
