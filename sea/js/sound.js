// 배경 소리. 녹음한 파일 없이 브라우저가 그 자리에서 만들어 냅니다. 처음에는 꺼져 있고, 단추를 눌러야 시작합니다.
// 이어지는 소리(바람, 비, 물가)는 잡음을 걸러 만들고, 가끔 나는 소리(파도, 새, 종)는 몇 초 앞까지 미리 짜 둡니다.
(() => {
  'use strict';
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

  /* ---- 장면마다 섞는 소리 ---- */
  // surf 파도, lap 잔물결, wind 바람, stream 시냇물, city 도시, birds 새, gulls 갈매기, night 풀벌레, owl 소쩍새, pad 낮게 깔리는 울림, chime 유리 종, road 달리는 차, hover 하늘 차, bell 부표의 종
  const SEA = { surf: 0.8, lap: 0.5, wind: 0.35, gulls: 0.8, bell: 0.5 }, WOOD = { wind: 0.5, birds: 0.9, night: 0.8, owl: 0.7 }, SPACE = { pad: 1 };
  const MIX = {
    sea: SEA,
    korea: { seongsan: { surf: 0.75, wind: 0.5, gulls: 0.6, birds: 0.3, night: 0.3 }, hallasan: { ...WOOD, wind: 0.8 }, seoul: { city: 0.8, wind: 0.3, birds: 0.5, night: 0.35 }, busan: { city: 0.45, surf: 0.65, gulls: 0.6, wind: 0.3 }, ulsan: { ...WOOD, stream: 0.3 }, dokdo: { surf: 1, wind: 0.7, gulls: 1 }, suncheon: { wind: 0.7, lap: 0.35, birds: 0.9, night: 1 }, boseong: { ...WOOD, wind: 0.5, night: 0.9 } },
    world: { newyork: { city: 1, wind: 0.25, lap: 0.25 }, paris: { city: 0.7, birds: 0.7, wind: 0.2, night: 0.2 }, santorini: { surf: 0.5, wind: 0.5, gulls: 0.5, night: 0.3 }, rio: { surf: 0.6, wind: 0.4, birds: 0.6, night: 0.6, city: 0.2 }, fuji: { ...WOOD, lap: 0.4 }, giza: { wind: 1 }, sydney: { lap: 0.7, city: 0.45, gulls: 0.7, wind: 0.3 }, golden: { surf: 0.55, wind: 0.7, gulls: 0.5, city: 0.3, bell: 0.3 } },
    drive: { cold: { road: 1, wind: 0.35 }, warm: { road: 1, surf: 0.3, gulls: 0.25 } },
    land: { alps: { wind: 0.95, stream: 0.4, birds: 0.35 }, canyon: { wind: 0.85, birds: 0.2, night: 0.5 }, pillars: { ...WOOD, stream: 0.45 } },
    alien: { float: { pad: 0.6, wind: 0.6, chime: 0.6, stream: 0.3 }, rings: { pad: 0.7, wind: 0.95 }, dream: { pad: 0.8, wind: 0.35, chime: 0.9 } },
    space: { earth: SPACE, moon: SPACE, jupiter: SPACE, saturn: { pad: 1, chime: 0.25 }, sun: SPACE, nebula: { pad: 1, chime: 0.35 }, galaxy: { pad: 1, chime: 0.35 }, blackhole: SPACE },
    fantasy: { poppy: { wind: 0.5, birds: 1, night: 0.9, owl: 0.5 }, harbor: { lap: 0.9, wind: 0.3, gulls: 0.6, bell: 0.45, night: 0.3 }, skycastle: { wind: 1, birds: 0.25, chime: 0.2 } },
    city: { downtown: { city: 0.6, hover: 0.9, pad: 0.25 }, elevator: { city: 0.4, hover: 0.8, pad: 0.35, wind: 0.3 }, riverside: { city: 0.45, hover: 0.6, lap: 0.7, pad: 0.2 } },
  };
  const LOUD = { surf: 0.85, lap: 0.30, wind: 0.60, stream: 0.15, city: 0.34, night: 0.04, pad: 0.13, road: 0.40, rain: 0.34 };

  /* ---- 소리 하나하나 ---- */
  function build(ctx, dest) {
    const R = Math.random, range = (a, b) => a + (b - a) * R(), rate = ctx.sampleRate, pan = (x) => { if (!ctx.createStereoPanner) return ctx.createGain(); const p = ctx.createStereoPanner(); p.pan.value = clamp(x, -1, 1); return p; };
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, filter = (type, f, q = 0.7) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }, chain = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n[n.length - 1]; };
    // 잡음: 흰색, 분홍색, 갈색. 이어 붙는 자리가 들리지 않게 끝과 처음을 겹칩니다
    const noise = (kind, sec) => { const n = Math.floor(sec * rate), f = Math.floor(rate * 0.6), buf = ctx.createBuffer(2, n, rate); for (let c = 0; c < 2; c++) { const a = new Float32Array(n + f); let x = 0, y = 0, z = 0; for (let i = 0; i < n + f; i++) { const w = R() * 2 - 1; if (kind === 'white') a[i] = w * 0.5; else if (kind === 'brown') { x = (x + 0.02 * w) / 1.02; a[i] = x * 3.2; } else { x = 0.99765 * x + w * 0.099046; y = 0.963 * y + w * 0.2965164; z = 0.57 * z + w * 1.0526913; a[i] = (x + y + z + w * 0.1848) * 0.11; } } const o = buf.getChannelData(c); for (let i = 0; i < n; i++) { const t = i < f ? i / f : 1; o[i] = a[i] * Math.sqrt(t) + (i < f ? a[n + i] * Math.sqrt(1 - t) : 0); } } return buf; };
    const made = {}, N = { white: () => made.w || (made.w = noise('white', 7)), pink: () => made.p || (made.p = noise('pink', 11)), brown: () => made.b || (made.b = noise('brown', 13)) };
    const loop = (buf, t = ctx.currentTime, end = 0, speed = 1) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = speed; s.start(t, R() * buf.duration); if (end) s.stop(end); return s; };
    // 울림: 넓은 곳에서 들리는 잔향
    const wet = ctx.createConvolver(); { const n = Math.floor(rate * 2.6), b = ctx.createBuffer(2, n, rate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / n; l += ((R() * 2 - 1) - l) * (0.55 - 0.42 * t); d[i] = l * Math.pow(1 - t, 3.2) * (i < rate * 0.012 ? 0 : 1); } } wet.buffer = b; wet.connect(gain(0.7, dest)); }
    const place = (x, dry, far) => { const p = pan(x); p.connect(gain(dry, dest)); p.connect(gain(far, wet)); return p; };

    /* 이어지는 소리: 켤 때 만들고, 크기만 바꿉니다 */
    const wander = []; // 천천히 떠도는 값들: [대상, 낮은 값, 높은 값, 다음 때, 걸리는 시간]
    const drift = (param, a, b, sec) => { param.value = (a + b) / 2; wander.push({ param, a, b, sec, at: ctx.currentTime }); };
    const beds = {
      wind(out) { const low = filter('bandpass', 260, 0.7), hi = filter('bandpass', 780, 1.1), a = gain(1), b = gain(0.3); chain(loop(N.pink()), low, a, out); chain(loop(N.pink()), hi, b, out); drift(a.gain, 0.45, 1.7, 3.2); drift(low.frequency, 170, 420, 4.1); drift(b.gain, 0.02, 0.42, 3.7); drift(hi.frequency, 520, 1150, 4.6); },
      surf(out) { chain(loop(N.brown()), filter('lowpass', 420), gain(0.13), out); chain(loop(N.pink()), filter('bandpass', 900, 0.4), gain(0.10), out); },
      lap(out) { const a = gain(0.5); chain(loop(N.pink()), filter('lowpass', 520), a, out); drift(a.gain, 0.2, 0.55, 2.6); },
      stream(out) { const f = filter('bandpass', 2300, 0.8), g = gain(0.5); chain(loop(N.pink()), filter('bandpass', 850, 0.5), out); chain(loop(N.white()), f, g, out); drift(f.frequency, 1700, 3000, 1.1); drift(g.gain, 0.2, 0.55, 0.9); },
      city(out) { const g = gain(0.4); chain(loop(N.brown()), filter('lowpass', 260), gain(0.55), out); chain(loop(N.pink()), filter('bandpass', 560, 0.5), g, out); drift(g.gain, 0.45, 0.9, 5); },
      rain(out) { chain(loop(N.white()), filter('highpass', 1100), filter('lowpass', 8200), gain(0.30), out); chain(loop(N.pink()), filter('bandpass', 620, 0.5), gain(0.42), out); },
      road(out) { const tyre = gain(0.4), eng = gain(0.10); chain(loop(N.brown()), filter('lowpass', 210), gain(0.7), out); chain(loop(N.pink()), filter('bandpass', 640, 0.5), tyre, out); drift(tyre.gain, 0.5, 0.85, 4); const lp = filter('lowpass', 210, 0.9); [52, 104.3, 78.2].forEach((f, i) => { const o = ctx.createOscillator(); o.type = i ? 'triangle' : 'sawtooth'; o.start(); drift(o.frequency, f * 0.985, f * 1.02, 5); o.connect(gain([1, 0.5, 0.35][i], lp)); }); chain(lp, eng, out); },
      night(out) { // 풀벌레: 여섯 마리의 울음을 한 바퀴에 적어 되풀이합니다
        const sec = 9.7, n = Math.floor(sec * rate), b = ctx.createBuffer(2, n, rate), L = b.getChannelData(0), Q = b.getChannelData(1); for (let k = 0; k < 6; k++) { const f = [3950, 4240, 4520, 4810, 2780, 3400][k], x = R(), amp = [1, 0.7, 0.55, 0.45, 0.4, 0.3][k], trill = k > 3, gap = trill ? 0.055 : range(0.55, 0.95), len = trill ? 0.03 : 0.018; for (let t = range(0, gap); t < sec; t += gap * range(0.96, 1.05)) { if (trill && Math.sin(t / sec * 6.283 * (k - 3) + k) < 0.1) continue; const m = trill ? 1 : 3 + (R() < 0.4 ? 1 : 0); for (let j = 0; j < m; j++) { const s = Math.floor((t + j * 0.034) * rate), l = Math.floor(len * rate); for (let i = 0; i < l; i++) { const w = Math.sin(Math.PI * i / l), v = Math.sin(6.28318 * f * i / rate) * w * w * amp; L[(s + i) % n] += v * (1 - x); Q[(s + i) % n] += v * x; } } } }
        const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.start(); s.connect(out); s.connect(gain(0.5, wet)); },
      pad(out) { const lp = filter('lowpass', 1400, 0.5); [[55, 0.35], [82.41, 0.4], [110, 0.5], [164.81, 0.5], [220, 0.42], [246.94, 0.26], [329.63, 0.24], [440, 0.10]].forEach(([f, a], i) => { [-1, 1].forEach((s) => { const o = ctx.createOscillator(), g = gain(a * 0.3), p = pan(s * 0.6); o.type = i < 2 ? 'triangle' : 'sine'; o.frequency.value = f * (1 + s * 0.0016); o.start(); chain(o, g, p, lp); drift(g.gain, a * 0.05, a * 0.55, 7 + i * 1.3); }); }); lp.connect(out); lp.connect(gain(0.6, wet)); const w = gain(0.25); chain(loop(N.pink()), filter('bandpass', 240, 1.2), w, out); drift(w.gain, 0.02, 0.4, 9); },
    };
    const on = {}; // 이름: { g, v }
    function level(name, v) { if (!on[name]) { if (v < 0.004) return; const g = gain(0, dest); beds[name](g); on[name] = { g, v: 0 }; } const o = on[name]; if (Math.abs(o.v - v) > 0.002) { o.v = v; o.g.gain.setTargetAtTime(v, ctx.currentTime, 1.3); } }

    /* 가끔 나는 소리 */
    const env = (p, t, a, peak, d) => { p.setValueAtTime(0.0001, t); p.linearRampToValueAtTime(peak, t + a); p.exponentialRampToValueAtTime(0.0001, t + a + d); };
    const tone = (t, freqs, dur, amp, to, type = 'sine') => { const o = ctx.createOscillator(), g = gain(0, to); o.type = type; o.frequency.setValueAtTime(freqs[0], t); freqs.slice(1).forEach((f, i) => o.frequency.exponentialRampToValueAtTime(f, t + dur * (i + 1) / (freqs.length - 1))); env(g.gain, t, Math.min(0.02, dur * 0.25), amp, dur); o.connect(g); o.start(t); o.stop(t + dur + 0.1); };
    const voice = ctx.createPeriodicWave(new Float32Array([0, 0, 0, 0, 0, 0, 0]), new Float32Array([0, 1, 0.75, 0.6, 0.28, 0.16, 0.08]));
    const play = {
      surf(t, k) { // 파도 한 번: 밀려와 부서지고, 거품이 자갈 사이로 빠집니다
        const x = range(-0.7, 0.7), up = range(1.8, 2.8), size = range(0.6, 1.1) * k, p = place(x, 1, 0.15), end = t + up + 7; const f = filter('lowpass', 260, 0.4), g = gain(0, p); f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(1900 * size + 500, t + up); f.frequency.exponentialRampToValueAtTime(320, end); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.80 * size, t + up); g.gain.exponentialRampToValueAtTime(0.001, end); chain(loop(N.pink(), t, end), f, g);
        const h = filter('bandpass', 3400, 0.5), w = gain(0, p), t1 = t + up * 0.86; h.frequency.setValueAtTime(3400, t1); h.frequency.exponentialRampToValueAtTime(5200, t1 + 5); w.gain.setValueAtTime(0.0001, t1); w.gain.linearRampToValueAtTime(0.20 * size, t1 + 0.7); w.gain.exponentialRampToValueAtTime(0.0005, t1 + 5.2); chain(loop(N.white(), t1, t1 + 5.4), h, w); },
      lap(t, k) { const p = place(range(-0.8, 0.8), 1, 0.2), d = range(0.18, 0.5), f = filter('lowpass', range(500, 1300), 1.6), g = gain(0, p); env(g.gain, t, d * 0.4, 0.34 * k * range(0.4, 1), d); f.frequency.setTargetAtTime(280, t + d * 0.4, 0.12); chain(loop(N.pink(), t, t + d * 2), f, g); if (R() < 0.45) { const b = range(380, 760); tone(t + d * 0.5, [b, b * 1.5], 0.07, 0.035 * k, p); } },
      stream(t, k) { const b = range(520, 1500); tone(t, [b, b * range(1.15, 1.6)], range(0.03, 0.08), 0.022 * k * range(0.3, 1), place(range(-0.6, 0.6), 1, 0.15)); },
      drop(t, k) { const b = range(1500, 4600); tone(t, [b * 1.25, b], range(0.012, 0.035), 0.028 * k * range(0.2, 1), place(range(-0.9, 0.9), 1, 0.1)); },
      gulls(t, k) { const p = place(range(-0.8, 0.8), 0.45, 0.8), n = 2 + Math.floor(R() * 5), b = range(820, 1060), a = 0.075 * k * range(0.35, 1); const f = filter('bandpass', 2100, 0.7); f.connect(p); let s = t; for (let i = 0; i < n; i++) { const d = i < 1 && n > 3 ? range(0.5, 0.8) : range(0.20, 0.34), o = ctx.createOscillator(), g = gain(0, f), top = b * (1 - i * 0.02); o.setPeriodicWave(voice); o.frequency.setValueAtTime(top * 0.82, s); o.frequency.linearRampToValueAtTime(top * 1.32, s + d * 0.22); o.frequency.exponentialRampToValueAtTime(top * 0.86, s + d); g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(a, s + d * 0.2); g.gain.linearRampToValueAtTime(a * 0.55, s + d * 0.7); g.gain.linearRampToValueAtTime(0.0001, s + d); o.connect(g); o.start(s); o.stop(s + d + 0.05); s += d + range(0.05, 0.14); } },
      birds(t, k) { const p = place(range(-0.9, 0.9), 0.55, 0.55), a = 0.13 * k * range(0.2, 1), s = R(); let u = t;
        if (s < 0.35) { const hi = range(3900, 4700), n = 2 + Math.floor(R() * 4); for (let i = 0; i < n; i++) { tone(u, [hi, hi * 0.97], 0.10, a, p); tone(u + 0.15, [hi * 0.79, hi * 0.77], 0.13, a * 0.9, p); u += 0.36; } } // 박새
        else if (s < 0.65) { const n = 2 + Math.floor(R() * 5), b = range(3200, 4200); for (let i = 0; i < n; i++) { tone(u, [b * 1.35, b * 0.85, b * 1.05], range(0.05, 0.09), a, p); u += range(0.13, 0.4); } } // 참새
        else if (s < 0.93) { const b = range(2300, 3100), n = 6 + Math.floor(R() * 7); for (let i = 0; i < n; i++) { const c = b * Math.pow(1.122, Math.floor(R() * 6)); tone(u, [c, c * range(0.86, 1.25), c * range(0.9, 1.1)], range(0.05, 0.16), a * 0.8, p); u += range(0.09, 0.2); } } // 지저귐
        else { const n = 2 + Math.floor(R() * 3); for (let i = 0; i < n; i++) { tone(u, [668, 655], 0.16, a * 1.1, p); tone(u + 0.34, [532, 520], 0.26, a * 1.1, p); u += 1.35; } } }, // 뻐꾸기
      owl(t, k) { const p = place(range(-0.8, 0.8), 0.15, 0.8), n = 2 + Math.floor(R() * 3); for (let i = 0; i < n; i++) { const s = t + i * 2.3; tone(s, [905, 890], 0.10, 0.055 * k, p); tone(s + 0.32, [1120, 1100], 0.14, 0.066 * k, p); tone(s + 0.62, [1010, 975], 0.22, 0.066 * k, p); } },
      bell(t, k) { const p = place(range(0.2, 0.7), 0.25, 0.8), n = 1 + Math.floor(R() * 3); for (let i = 0; i < n; i++) { const s = t + i * range(1.1, 2.1), a = 0.030 * k * range(0.4, 1); [[1, 1, 3.2], [2.02, 0.6, 2.4], [2.74, 0.45, 1.6], [4.1, 0.22, 0.9]].forEach(([m, v, d]) => { const o = ctx.createOscillator(), g = gain(0, p); o.frequency.value = 612 * m; env(g.gain, s, 0.004, a * v, d); o.connect(g); o.start(s); o.stop(s + d + 0.1); }); } },
      horn(t, k) { const p = place(0.1, 0.2, 1), f = filter('lowpass', 420), g = gain(0, f); f.connect(p); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.10 * k, t + 0.35); g.gain.setValueAtTime(0.10 * k, t + 2.4); g.gain.linearRampToValueAtTime(0.0001, t + 3.1); [98, 146.8].forEach((x) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = x; o.connect(g); o.start(t); o.stop(t + 3.2); }); },
      chime(t, k) { const b = 440 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][Math.floor(R() * 8)] / 12), p = place(range(-0.8, 0.8), 0.12, 0.9); [[1, 1, 3.4], [2.76, 0.32, 1.7], [5.4, 0.12, 0.8]].forEach(([m, v, d]) => { const o = ctx.createOscillator(), g = gain(0, p); o.frequency.value = b * m; env(g.gain, t, 0.012, 0.034 * k * v, d); o.connect(g); o.start(t); o.stop(t + d + 0.1); }); },
      city(t, k, wetRoad) { const d = range(4, 7), s = R() < 0.5 ? -1 : 1, p = pan(-s * 0.9), g = gain(0, p), f = filter('bandpass', 420, 0.6); p.connect(gain(1, dest)); if (p.pan) { p.pan.setValueAtTime(-s * 0.9, t); p.pan.linearRampToValueAtTime(s * 0.9, t + d); } f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(900 + wetRoad * 1500, t + d * 0.5); f.frequency.linearRampToValueAtTime(360, t + d); const a = range(0.05, 0.13) * k * (1 + wetRoad); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a, t + d * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + d); chain(loop(N.pink(), t, t + d), f, g); },
      hover(t, k) { const d = range(3.5, 6), s = R() < 0.5 ? -1 : 1, p = pan(-s * 0.9), g = gain(0, p), f = filter('bandpass', 300, 1.4), m = t + d * range(0.4, 0.55); p.connect(gain(0.8, dest)); p.connect(gain(0.35, wet)); if (p.pan) { p.pan.setValueAtTime(-s * 0.9, t); p.pan.linearRampToValueAtTime(s * 0.9, t + d); } f.frequency.setValueAtTime(520, t); f.frequency.linearRampToValueAtTime(700, m); f.frequency.exponentialRampToValueAtTime(240, t + d); const a = range(0.05, 0.12) * k; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(a, m); g.gain.exponentialRampToValueAtTime(0.0001, t + d); chain(loop(N.pink(), t, t + d), f, g); const b = range(130, 190), o = ctx.createOscillator(), q = gain(0.16, g); o.type = 'triangle'; o.frequency.setValueAtTime(b * 1.06, t); o.frequency.setValueAtTime(b * 1.06, m - 0.3); o.frequency.exponentialRampToValueAtTime(b * 0.9, m + 0.6); o.connect(q); o.start(t); o.stop(t + d); },
    };
    const due = {}; // 다음에 울릴 때
    const often = (name, on, gap, until, fire) => { const t0 = ctx.currentTime; if (!(on > 0.02)) { delete due[name]; return; } if (due[name] === undefined) due[name] = t0 + 0.2 + R() * Math.min(gap(), 6); if (due[name] < t0) due[name] = t0 + 0.05 + R() * Math.min(gap(), 6); while (due[name] < until) { fire(due[name], on); due[name] += Math.max(0.02, gap()); } };

    // 지금 장면과 날씨에 맞춰 크기를 정하고, until 까지 울릴 소리를 짜 둡니다
    return function tune(m, w, until) {
      const calm = 1 - 0.75 * step(0.1, 0.6, w.rain + w.snow), day = step(-6, 2, w.alt), dawn = step(-7, 0, w.alt) * step(18, 5, w.alt), dark = 1 - step(-10, -4, w.alt), hush = 1 - 0.35 * w.snow, warm = step(8, 17, w.temp), gust = clamp(0.35 + w.wind * 0.13, 0.35, 1.9), rough = clamp(0.75 + w.wind * 0.05, 0.75, 1.5);
      const v = { surf: (m.surf || 0) * rough, lap: m.lap || 0, wind: (m.wind || 0) * gust, stream: m.stream || 0, city: (m.city || 0) * (1 - 0.45 * dark) * hush, night: (m.night || 0) * dark * warm * calm, pad: m.pad || 0, road: (m.road || 0) * hush, rain: m.pad >= 0.7 ? 0 : clamp(w.rain * 1.25) };
      for (const k in v) level(k, v[k] * LOUD[k]);
      wander.forEach((x) => { while (x.at < until) { x.param.setTargetAtTime(range(x.a, x.b), Math.max(x.at, ctx.currentTime), x.sec * 0.55); x.at = Math.max(x.at, ctx.currentTime) + x.sec * range(0.7, 1.3); } });
      const birds = (m.birds || 0) * day * calm * step(-8, 6, w.temp), G = LOUD.surf;
      often('surf', v.surf, () => range(4.2, 7.6), until, (t, k) => play.surf(t, k * G)); often('lap', v.lap, () => range(0.35, 1.5), until, play.lap); often('stream', v.stream, () => range(0.05, 0.35), until, play.stream); often('drop', v.rain, () => range(0.02, 0.22) / Math.max(0.3, w.rain), until, play.drop);
      often('gulls', (m.gulls || 0) * day * calm * (1 - w.fog * 0.6), () => range(7, 24), until, play.gulls); often('birds', birds, () => range(2, 9) * (1 - 0.55 * dawn), until, play.birds); often('owl', (m.owl || 0) * dark * calm * warm, () => range(16, 45), until, play.owl);
      often('bell', m.bell || 0, () => range(14, 34), until, play.bell); often('horn', m.surf && m.bell && w.fog > 0.5 ? w.fog : 0, () => range(26, 40), until, play.horn); often('chime', m.chime || 0, () => range(2.5, 9), until, play.chime);
      often('city', v.city, () => range(3, 11) * (1 + dark), until, (t, k) => play.city(t, k, clamp(w.rain))); often('hover', m.hover || 0, () => range(2.5, 8) * (1 + dark * 0.6), until, play.hover);
    };
  }
  window.SeaSound = { MIX, build };

  /* ---- 단추 ---- */
  const { Sea, SeaSky: Sky, Lang } = window, button = document.getElementById('sound'), AC = window.AudioContext || window.webkitAudioContext; if (!button) return; if (!Sea || !AC) { button.hidden = true; return; }
  const page = document.body.dataset.world || 'sea', use = button.querySelector('use'), icon = use.getAttribute('href').replace(/#.*/, ''); let ctx = null, master = null, tune = null, on = false, timer = 0, scene = null;
  const mix = () => { const m = MIX[page]; return m.surf !== undefined ? m : m[scene] || Object.values(m)[0]; };
  const weather = () => { const { ms, place } = Sea.world, n = Sea.now, airless = page === 'space'; return { alt: Sky.sun(ms, place.lat, place.lon).alt, temp: n.temp, wind: airless ? 0 : n.wind, rain: airless ? 0 : n.rain, snow: airless ? 0 : n.snow, fog: airless ? 0 : n.fog }; };
  const tick = () => { if (on && ctx.state === 'running') tune(mix(), weather(), ctx.currentTime + 2.6); };
  const name = () => { const ko = on ? '소리 끄기' : '소리 켜기'; button.setAttribute('aria-label', Lang.t(ko)); button.title = Lang.t(ko); ['ko-aria-label', 'ko-title'].forEach((a) => button.removeAttribute(a)); use.setAttribute('href', `${icon}#${on ? 'sound' : 'mute'}`); };
  const remember = (v) => { try { v ? sessionStorage.setItem('gnuinu:sound', '1') : sessionStorage.removeItem('gnuinu:sound'); } catch {} };
  function turn(to) {
    on = to; remember(on); name(); clearInterval(timer);
    if (on) {
      if (!ctx) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} // 아이폰의 무음 스위치가 켜져 있어도, 직접 켠 소리는 들리게 합니다
        ctx = new AC(); const safe = ctx.createDynamicsCompressor(); safe.threshold.value = -14; safe.ratio.value = 5; safe.attack.value = 0.01; safe.release.value = 0.4; master = ctx.createGain(); master.gain.value = 0; master.connect(safe); safe.connect(ctx.destination); tune = build(ctx, master); ctx.onstatechange = tick; }
      ctx.resume(); master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(1, ctx.currentTime, 0.7); tick(); timer = setInterval(tick, 700);
    } else if (ctx) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(0, ctx.currentTime, 0.18); setTimeout(() => { if (!on) ctx.suspend(); }, 900); }
  }
  let waiting = false; // 이어 켜려는데 브라우저가 아직 막고 있는 동안
  button.addEventListener('click', () => { if (waiting && on && ctx.state !== 'running') { waiting = false; ctx.resume(); return; } waiting = false; turn(!on); }); addEventListener('langchange', name);
  Object.assign(window.SeaSound, { scene: (id) => { scene = id; tick(); }, state: () => ({ on, scene, ctx: ctx && ctx.state }) });
  // 켜 둔 채 다른 배경으로 옮기면 이어집니다. 브라우저가 막으면 화면을 처음 누를 때 시작합니다
  let kept = false; try { kept = sessionStorage.getItem('gnuinu:sound') === '1'; } catch {}
  if (kept) { turn(true); const go = (e) => { if (e.target.closest && e.target.closest('#sound')) return; waiting = false; if (on) ctx.resume(); ['pointerup', 'keydown'].forEach((n) => removeEventListener(n, go)); }; waiting = ctx.state !== 'running'; ['pointerup', 'keydown'].forEach((n) => addEventListener(n, go)); }
})();
