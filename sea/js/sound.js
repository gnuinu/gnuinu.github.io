// 배경 소리. sea/sound/ 의 30~45초짜리 소리를 겹쳐 가며 끝없이 이어 틉니다. 처음에는 꺼져 있고, 단추를 눌러야 파일을 받습니다.
(() => {
  'use strict';
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  // 준비된 파일. 새 소리를 sea/sound/이름.m4a 로 넣으면 여기에 이름을 더합니다. 여기 없는 소리는 장면에 적혀 있어도 건너뜁니다
  const READY = ['rain', 'waves', 'wind', 'forest', 'city', 'lapping', 'night', 'stream', 'car', 'alien'], VERSION = '1226a';
  /* ---- 장면마다 섞는 소리 ---- */
  // waves 파도, lapping 잔물결, forest 낮의 숲과 새, wind 산바람, stream 시냇물, night 풀벌레, city 먼 도시, car 차 안, space 우주, alien 외계, future 미래 도시. 비(rain)는 비가 오면 어디서나 더해집니다
  const MIX = {
    sea: { waves: 1, night: 0.3 },
    korea: { seongsan: { waves: 0.8, wind: 0.3 }, hallasan: { forest: 0.8, wind: 0.5 }, seoul: { city: 0.8 }, busan: { waves: 0.7, city: 0.3 }, ulsan: { forest: 0.6, stream: 0.5 }, dokdo: { waves: 1, wind: 0.4 }, suncheon: { forest: 0.5, lapping: 0.3, night: 1 }, boseong: { forest: 0.9, night: 0.9 } },
    world: { newyork: { city: 1 }, paris: { city: 0.8 }, santorini: { waves: 0.6 }, rio: { waves: 0.7, night: 0.4 }, fuji: { forest: 0.8, lapping: 0.4, night: 0.5 }, giza: { wind: 0.9 }, sydney: { lapping: 0.8, city: 0.3 }, golden: { waves: 0.7, wind: 0.3, city: 0.3 } },
    drive: { cold: { car: 1 }, warm: { car: 0.9, waves: 0.3 } },
    land: { alps: { wind: 0.9, stream: 0.3 }, canyon: { wind: 0.8 }, pillars: { forest: 0.7, stream: 0.5 } },
    alien: { float: { alien: 0.9, stream: 0.2 }, rings: { alien: 0.8, wind: 0.4 }, dream: { alien: 1 } },
    space: { '*': { space: 1 } },
    fantasy: { poppy: { forest: 0.9, night: 0.9 }, harbor: { lapping: 1, waves: 0.4 }, skycastle: { wind: 0.9 } },
    undersea: { '*': { lapping: 0.5 }, kelp: { lapping: 0.6 }, whale: { lapping: 0.35 }, jelly: { lapping: 0.35 } },
    city: { '*': { future: 1 }, riverside: { future: 0.8, lapping: 0.5 } },
  };

  // 날씨와 해 높이에 맞춘 크기
  function levels(m, w) {
    const day = step(-6, 2, w.alt), dark = 1 - step(-10, -4, w.alt), warm = step(8, 17, w.temp), wet = clamp(w.rain), calm = 1 - 0.6 * step(0.1, 0.6, wet + w.snow), hush = 1 - 0.3 * w.snow, v = { ...m };
    if (m.waves) v.waves = m.waves * clamp(0.75 + w.wind * 0.04, 0.75, 1.15);
    if (m.forest) { v.forest = m.forest * day * calm; v.wind = Math.max(m.wind || 0, m.forest * 0.5 * (1 - day)); }
    if (m.night) v.night = m.night * dark * warm * calm;
    for (const k of ['city', 'car', 'future']) if (v[k]) v[k] *= hush;
    if (w.snow > 0.1 && !m.car) v.wind = Math.max(v.wind || 0, 0.4 * w.snow);
    if (wet > 0.03) v.rain = 0.35 + 0.65 * wet;
    return v;
  }

  /* ---- 이어 틀기 ---- */
  const FADE = 3, RISE = new Float32Array(33).map((_, i) => Math.sin((i / 32) * Math.PI / 2)), FALL = RISE.slice().reverse();
  function player(ctx, dest) {
    const base = document.querySelector('script[src*="js/sound.js"]').src.replace(/js\/sound\.js.*/, 'sound/'), layers = {};
    const load = (l, k) => { l.state = 'loading'; fetch(`${base}${k}.m4a?v=${VERSION}`).then((r) => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then((b) => new Promise((yes, no) => ctx.decodeAudioData(b, yes, no))).then((b) => { l.buffer = b; l.state = 'ready'; }).catch(() => { l.state = ''; l.retry = performance.now() + 15000; }); };
    return (want) => {
      const t = ctx.currentTime;
      for (const k of READY) {
        const v = want[k] || 0; let l = layers[k]; if (!l && v < 0.02) continue;
        if (!l) { l = layers[k] = { gain: ctx.createGain(), next: 0, level: -1, retry: 0 }; l.gain.gain.value = 0; l.gain.connect(dest); }
        if (l.state !== 'ready') { if (!l.state && v >= 0.02 && performance.now() > l.retry) load(l, k); continue; }
        if (Math.abs(v - l.level) > 0.01) { l.gain.gain.cancelScheduledValues(t); l.level < 0 ? l.gain.gain.setValueAtTime(v, t) : l.gain.gain.setTargetAtTime(v, t, 1.2); l.level = v; }
        if (v < 0.02 || l.next > t + 4) continue;
        // 앞 소리가 사라지는 동안 다음 소리가 겹쳐 올라옵니다. 시작 자리를 조금씩 바꿔 같은 순서로 들리지 않게 합니다
        const at = Math.max(t + 0.05, l.next), from = Math.random() * 7, len = l.buffer.duration - from, src = ctx.createBufferSource(), g = ctx.createGain();
        src.buffer = l.buffer; src.connect(g); g.connect(l.gain); g.gain.value = 0; g.gain.setValueCurveAtTime(RISE, at, FADE); g.gain.setValueCurveAtTime(FALL, at + len - FADE, FADE - 0.05);
        src.start(at, from); src.onended = () => g.disconnect(); l.next = at + len - FADE;
      }
    };
  }

  /* ---- 단추 ---- */
  const { Sea, SeaSky: Sky, Lang } = window, button = document.getElementById('sound'), AC = window.AudioContext || window.webkitAudioContext; if (!button) return; if (!Sea || !AC) { button.hidden = true; return; }
  const page = document.body.dataset.world || 'sea', use = button.querySelector('use'), icon = use.getAttribute('href').replace(/#.*/, ''); let ctx = null, master = null, play = null, on = false, timer = 0, scene = null;
  const mix = () => { const m = MIX[page] || {}; return m[scene] && typeof m[scene] === 'object' ? m[scene] : m['*'] || (page === 'sea' ? m : {}); };
  const weather = () => { const { ms, place } = Sea.world, n = Sea.now, air = page === 'space' || page === 'undersea' ? 0 : 1; return { alt: Sky.sun(ms, place.lat, place.lon).alt, temp: n.temp, wind: n.wind * air, rain: n.rain * air, snow: n.snow * air }; };
  const want = () => levels(mix(), weather());
  const tick = () => { if (on && ctx.state === 'running') play(want()); };
  const offer = () => { const v = want(); button.hidden = !READY.some((k) => mix()[k] || v[k] >= 0.02); }; // 들려줄 소리가 아직 없는 장면에서는 단추를 감춥니다
  const name = () => { const ko = on ? '소리 끄기' : '소리 켜기'; button.setAttribute('aria-label', Lang.t(ko)); button.title = Lang.t(ko); use.setAttribute('href', `${icon}#${on ? 'sound' : 'mute'}`); };
  const remember = (v) => { try { v ? sessionStorage.setItem('gnuinu:sound', '1') : sessionStorage.removeItem('gnuinu:sound'); } catch {} };
  function turn(to) {
    on = to; remember(on); name(); clearInterval(timer);
    if (on) {
      if (!ctx) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} // 아이폰의 무음 스위치가 켜져 있어도, 직접 켠 소리는 들리게 합니다
        ctx = new AC(); const safe = ctx.createDynamicsCompressor(); safe.threshold.value = -9; safe.ratio.value = 6; safe.attack.value = 0.01; safe.release.value = 0.4; master = ctx.createGain(); master.gain.value = 0; master.connect(safe); safe.connect(ctx.destination); play = player(ctx, master); ctx.onstatechange = tick; }
      ctx.resume(); master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(1, ctx.currentTime, 0.4); tick(); timer = setInterval(tick, 700);
    } else if (ctx) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0, ctx.currentTime, 0.18); setTimeout(() => { if (!on) ctx.suspend(); }, 900); }
  }
  let waiting = false; // 이어 켜려는데 브라우저가 아직 막고 있는 동안
  button.addEventListener('click', () => { if (waiting && on && ctx.state !== 'running') { waiting = false; ctx.resume(); return; } waiting = false; turn(!on); }); addEventListener('langchange', name);
  window.SeaSound = { scene: (id) => { scene = id; offer(); tick(); }, state: () => ({ on, scene, ctx: ctx && ctx.state, want: want() }) };
  offer(); setInterval(offer, 2000);
  // 켜 둔 채 다른 배경으로 옮기면 이어집니다. 브라우저가 막으면 화면을 처음 누를 때 시작합니다
  let kept = false; try { kept = sessionStorage.getItem('gnuinu:sound') === '1'; } catch {}
  if (kept) { turn(true); const go = (e) => { if (e.target.closest && e.target.closest('#sound')) return; waiting = false; if (on) ctx.resume(); ['pointerup', 'keydown'].forEach((n) => removeEventListener(n, go)); }; waiting = ctx.state !== 'running'; ['pointerup', 'keydown'].forEach((n) => addEventListener(n, go)); }
})();
