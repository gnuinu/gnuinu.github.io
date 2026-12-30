// 도시의 소리. 배경화면에서 쓰는 녹음(sea/sound)을 함께 씁니다. 처음에는 꺼져 있고, 단추를 눌러야 파일을 받습니다.
window.MiniSound = (() => {
  'use strict';
  const NAMES = ['city', 'wind', 'forest', 'night', 'lapping', 'stream', 'rain'], VERSION = '1226a', FADE = 3, RISE = new Float32Array(33).map((_, i) => Math.sin((i / 32) * Math.PI / 2)), FALL = RISE.slice().reverse(), AC = window.AudioContext || window.webkitAudioContext;
  // want() 는 소리마다의 크기(0..1)를 돌려줍니다
  function create(want) {
    let ctx = null, master = null, on = false, timer = 0; const layers = {};
    const load = (l, k) => { l.state = 'loading'; fetch(`../sea/sound/${k}.m4a?v=${VERSION}`).then((r) => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then((b) => new Promise((yes, no) => ctx.decodeAudioData(b, yes, no))).then((b) => { l.buffer = b; l.state = 'ready'; }).catch(() => { l.state = ''; l.retry = performance.now() + 15000; }); };
    const tick = () => {
      if (!on || ctx.state !== 'running') return; const w = want(), t = ctx.currentTime;
      for (const k of NAMES) { const v = w[k] || 0; let l = layers[k]; if (!l && v < 0.02) continue; if (!l) { l = layers[k] = { gain: ctx.createGain(), next: 0, level: -1, retry: 0 }; l.gain.gain.value = 0; l.gain.connect(master); } if (l.state !== 'ready') { if (!l.state && v >= 0.02 && performance.now() > l.retry) load(l, k); continue; }
        if (Math.abs(v - l.level) > 0.01) { l.gain.gain.cancelScheduledValues(t); if (l.level < 0) l.gain.gain.setValueAtTime(v, t); else l.gain.gain.setTargetAtTime(v, t, 0.9); l.level = v; } if (v < 0.02 || l.next > t + 4) continue;
        const at = Math.max(t + 0.05, l.next), from = Math.random() * 7, len = l.buffer.duration - from, src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = l.buffer; src.connect(g); g.connect(l.gain); g.gain.value = 0; g.gain.setValueCurveAtTime(RISE, at, FADE); g.gain.setValueCurveAtTime(FALL, at + len - FADE, FADE - 0.05); src.start(at, from); src.onended = () => g.disconnect(); l.next = at + len - FADE; }
    };
    return {
      able: !!AC, get on() { return on; }, layers,
      turn(to) {
        on = to; clearInterval(timer);
        if (on) { if (!ctx) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} ctx = new AC(); const safe = ctx.createDynamicsCompressor(); safe.threshold.value = -9; safe.ratio.value = 6; safe.attack.value = 0.01; safe.release.value = 0.4; master = ctx.createGain(); master.gain.value = 0; master.connect(safe); safe.connect(ctx.destination); ctx.onstatechange = tick; } ctx.resume(); master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0.9, ctx.currentTime, 0.4); tick(); timer = setInterval(tick, 500); }
        else if (ctx) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0, ctx.currentTime, 0.18); setTimeout(() => { if (!on) ctx.suspend(); }, 900); }
      },
      hush(away) { if (ctx && on) away ? ctx.suspend() : ctx.resume(); },
    };
  }
  return { create };
})();
