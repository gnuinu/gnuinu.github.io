// 중세 판타지 배경: 꽃 언덕의 성, 달빛 항구, 구름 위의 성. 미래 도시도 장면만 바꿔(city/js/city.js 의 PlateWorld) 이 코드로 그립니다.
// 성과 마을, 도시는 블렌더에서 빛을 넷으로 나눠 찍은 그림입니다(fantasy/bake). 시간에 맞춰 빛을 섞고, 하늘과 구름과 물은 바로 그립니다.
(() => {
  'use strict';
  const { SeaEngine: E, SeaSky: Sky, FantasyShaders: SH } = window; if (!E) return;
  const { gl, canvas, calm, clamp, mix, step, mix3, mul3, lin, program, use, set, bind, target, none, world, now, goal, pointer, finish, fit, run } = E;
  const R = Math.PI / 180, { sin, cos, tan, min, max, exp, round } = Math, small = matchMedia('(pointer: coarse)').matches, CFG = window.PlateWorld || {}, src = CFG.src || document.currentScript.src, base = src.replace(/js\/[^/]*$/, 'img/'), ver = (src.match(/\?.*$/) || [''])[0];
  const rng = (s) => { let a = (s ^ 0x9e3779b9) >>> 0; const f = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; for (let i = 0; i < 4; i++) f(); return f; };
  const progs = {}, prog = (n, vs = SH.quadV) => progs[n] || (progs[n] = program(vs, SH[n + 'F'])), tri = () => { gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  /* ---- 구름의 결 ---- */
  const NS = 64, noise = gl.createTexture();
  (() => {
    gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_3D, noise); gl.texStorage3D(gl.TEXTURE_3D, 7, gl.RGBA8, NS, NS, NS); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_3D, k, v));
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, NS, NS); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); use(prog('noise'));
    for (let z = 0; z < NS; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, noise, 0, z); set({ uZ: (z + 0.5) / NS }); tri(); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f);
  })();

  /* ---- 장면 ---- */
  // eye: 시점. low: 낮은 해와 달이 뜨는 쪽(방위, 높이). wide, tall: 그림에 담긴 각도(왼쪽, 오른쪽, 아래, 위의 탄젠트). focus: 화면이 좁을 때 가운데 둘 곳
  // fog: 옅은 안개, 높이에 따라 옅어지는 정도, 낮게 깔린 안개
  const SCENES = CFG.scenes || [
    { id: 'poppy', name: '꽃 언덕의 성', label: '붉은 꽃이 핀 언덕 너머 바위 위에 선 성과 마을', eye: [0, 0, 97.3], az: 15.5, el: 6.5, wide: [-0.56, 0.56, -0.33, 0.30], tall: [-0.35, 0.13, -0.54, 0.42], focus: [-0.12, 0.0], fog: [0.00016, 0.030, 0.0016], cover: 0.80, sway: 0.03, disc: 0.034, shift: 0.016, deep: [0.05, 0.08, 0.08], wet: 0.6 },
    { id: 'harbor', name: '달빛 항구', label: '등불 켜진 골목 끝에 돛배가 떠 있는 항구 마을', eye: [0, 0, 60], az: 8, el: 8.5, wide: [-0.56, 0.56, -0.40, 0.23], tall: [-0.25, 0.23, -0.55, 0.41], focus: [0.06, -0.07], fog: [0.00012, 0.045, 0.0012], cover: 0.62, sway: 0, disc: 0.050, shift: 0.03, deep: [0.03, 0.06, 0.09], wet: 1, beam: [-100, 476] },
    { id: 'skycastle', name: '구름 위의 성', label: '구름바다 위로 솟은 바위산의 성과 긴 돌다리', eye: [0, 0, 31], az: -15, moonEl: 15.5, el: 8, wide: [-0.56, 0.56, -0.27, 0.36], tall: [-0.17, 0.31, -0.46, 0.50], focus: [0.06, 0.04], fog: [0.00012, 0.02, 0.0002], cover: 0.60, sway: 0, disc: 0.036, shift: 0.05, deep: [0, 0, 0], wet: 0, sea: 1 },
  ];

  /* ---- 그림 ---- */
  const LIGHTS = ['low', 'high', 'sky', 'lamp', 'data'];
  function picture(id, shape) {
    const t = {}, ready = {}; let dead = false;
    const get = (n) => { if (t[n] !== undefined) return; t[n] = null; const img = new Image(); img.decoding = 'async'; img.src = `${base}${id}-${shape}-${n}.webp${ver}`;
      img.decode().then(() => { if (dead || gl.isContextLost()) return; const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); const data = n === 'data'; gl.texImage2D(gl.TEXTURE_2D, 0, data ? gl.RGBA8 : gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        if (!data) gl.generateMipmap(gl.TEXTURE_2D); [[gl.TEXTURE_MIN_FILTER, data ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v)); t[n] = x; ready[n] = true; if (calm.matches) window.Sea.setWeather({}); /* 움직임을 줄인 화면은 10초에 한 번만 그리므로 바로 다시 그리게 합니다 */ }).catch(() => { if (!dead) setTimeout(() => { if (!ready[n]) t[n] = undefined; }, 4000); }); };
    return { shape, t, get, has: (names) => names.every((n) => { get(n); return ready[n]; }), free() { dead = true; Object.values(t).forEach((x) => x && gl.deleteTexture(x)); } };
  }
  const blank = gl.createTexture(); bind(0, blank); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));

  /* ---- 시간의 빛깔: 해 높이마다 ---- */
  const KEYS = [ // 높이, 천정, 중간, 수평선, 해 둘레, 해나 달의 빛, 세기, 하늘빛, 세기, 안개
    [-16, '#050a1c', '#0c1734', '#1a2c54', '#0e1830', '#8fb0ff', 0.42, '#4a6cb8', 0.27, '#14244a'],
    [-9, '#0b1535', '#1b2954', '#3c4570', '#2c2034', '#8fb0ff', 0.12, '#5a70b0', 0.28, '#263258'],
    [-4, '#1f2f63', '#5b4d80', '#c27266', '#7a3420', '#ff8a5a', 0.06, '#7f7fb8', 0.36, '#7c5a68'],
    [-0.5, '#1d2f62', '#6c5a7c', '#e47a3c', '#c0521c', '#ff8440', 1.2, '#8b8cc4', 0.44, '#7a5660'],
    [3, '#20386c', '#7c7488', '#ee9a4a', '#d4701e', '#ff9a48', 2.7, '#929cce', 0.48, '#96706a'],
    [9, '#4672b0', '#a8b2c4', '#ffd8a4', '#d89a50', '#ffc88a', 3.0, '#a4b8dc', 0.56, '#d8c4a8'],
    [20, '#3c78c0', '#7fb0dc', '#dbe6ea', '#806a48', '#ffeccc', 2.5, '#a8c4ea', 0.64, '#b8cce0'],
    [90, '#2f6cba', '#6aa6dc', '#cfe2ee', '#604f38', '#fff4e0', 2.6, '#accaf0', 0.68, '#aec8e2'],
  ].map((k) => k.map((v) => (typeof v === 'string' ? lin(v) : v)));
  function light(alt, morning) {
    let i = 0; while (i < KEYS.length - 2 && alt > KEYS[i + 1][0]) i++; const a = KEYS[i], b = KEYS[i + 1], t = clamp((alt - a[0]) / (b[0] - a[0]), 0, 1), k = a.map((v, j) => (Array.isArray(v) ? mix3(v, b[j], t) : mix(v, b[j], t)));
    const du = step(-10, -2, alt) * step(16, 5, alt) * morning, hue = (c, h) => c.map((v, j) => v * mix(1, h[j], du)); // 아침은 저녁보다 맑고 분홍빛입니다
    return { zen: hue(k[1], [0.95, 1.12, 1.15]), mid: hue(k[2], [1, 1.05, 1.25]), hor: hue(k[3], [1, 0.95, 1.35]), glow: hue(k[4], [0.8, 0.8, 1.1]), sun: mul3(hue(k[5], [1, 1.05, 1.3]), k[6]), amb: mul3(hue(k[7], [1, 1.04, 1.08]), k[8]), fog: hue(k[9], [0.95, 1, 1.25]) };
  }

  /* ---- 새, 꽃잎, 빛나는 것 ---- */
  const bits = (() => { const n = 260, d = new Float32Array(n * 8), r = rng(5); for (let i = 0; i < n; i++) d.set([r(), r(), r(), 1, r(), r(), r(), 1], i * 8); return d; })();
  function flock(n, size, spin = 0) { const d = bits.slice(0, n * 8); for (let i = 0; i < n; i++) { d[i * 8 + 3] = size * mix(0.7, 1.4, d[i * 8 + 5]); d[i * 8 + 7] = spin * mix(0.8, 1.2, d[i * 8 + 4]); } const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); [0, 1].forEach((i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); }); gl.bindVertexArray(null); return { vao, n }; }
  const BITS = {
    poppy: [{ kind: 1, f: flock(16, 2.8, 0.10), box: [[-40, 480, 215], [120, 90, 14]], go: [60, 60, 26], day: 1 }, { kind: 0, f: flock(46, 0.030), box: [[-9, 2.2, 95.6], [18, 15, 3.4]], go: [0.5, 0.05, -0.06], day: 1, cols: ['#c81f14', '#f0b8a8'] }, { kind: -1, f: flock(80, 0.05), box: [[-16, 2.5, 94], [32, 26, 4]], go: [0.08, 0.02, 0.03], night: 1, cols: ['#ffd070', '#c8f080'] }],
    harbor: [{ kind: 1, f: flock(14, 1.0, 0.17), box: [[10, 220, 52], [70, 60, 9]], go: [40, 40, 14], day: 1 }],
    skycastle: [{ kind: 1, f: flock(18, 2.4, 0.12), box: [[30, 360, 96], [95, 70, 14]], go: [46, 46, 22], day: 1 }, { kind: -1, f: flock(110, 0.055), box: [[-8, 4, 27], [26, 26, 11]], go: [0.10, 0.03, 0.12], night: 1, dusk: 0.8, cols: ['#ffb860', '#ffe0a0'] }],
  };

  /* ---- 차와 승강기: 길을 따라 이어 달립니다 ---- */
  // 길 하나: [종류(0 땅, 1 하늘, 2 승강기, 3 하늘로 가는 승강기), [x, y, z, ...]]
  const POD = [{ gap: 42, speed: 13, axes: [2.5, 1.0, 1.05], side: 4.6, glow: 1 }, { gap: 290, speed: 40, axes: [4.4, 1.8, 1.9], side: 9, glow: 1.25 }, { gap: 230, speed: 15, axes: [4.2, 4.2, 6.4], side: 0, glow: 0.6 }, { gap: 520, speed: 42, axes: [6.5, 6.5, 10.5], side: 0, glow: 0.8 }], podBuf = gl.createBuffer(), podVao = gl.createVertexArray();
  gl.bindVertexArray(podVao); gl.bindBuffer(gl.ARRAY_BUFFER, podBuf); [0, 1, 2].forEach((i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }); gl.bindVertexArray(null);
  function traffic(id, shape, eye) {
    const r = rng(77), pods = []; for (const [kind, q] of (CFG.lanes || {})[`${id}-${shape}`] || []) {
      const P = [], S = [0], K = POD[kind]; for (let i = 0; i < q.length; i += 3) { P.push([q[i], q[i + 1], q[i + 2]]); const n = P.length; if (n > 1) S.push(S[n - 2] + Math.hypot(P[n - 1][0] - P[n - 2][0], P[n - 1][1] - P[n - 2][1], P[n - 1][2] - P[n - 2][2])); }
      const len = S[S.length - 1]; if (!(len > 1)) continue; for (const way of [1, -1]) { let n = max(kind > 1 ? 1 : 2, round(len / K.gap)); for (let i = 0; i < n; i++) pods.push({ K, kind, P, S, len, way, at: (i + r() * 0.7) / n * len, v: K.speed * (kind ? mix(0.94, 1.06, 0.5) : 1), tone: kind > 1 ? 0.1 : r(), big: kind > 1 ? 1 : mix(0.9, 1.25, r()), far: Math.hypot(P[0][0] - eye[0], P[0][1] - eye[1]) }); } }
    const cap = small ? 520 : 1000; if (pods.length > cap) { pods.forEach((p) => { p.rank = p.kind > 1 ? 0 : p.far * (0.6 + r()); }); pods.sort((a, b) => a.rank - b.rank); pods.length = cap; } return { pods, data: new Float32Array(pods.length * 12) };
  }
  function drive(tr, T, lit, bend) {
    let k = 0; const d = tr.data; for (const p of tr.pods) {
      let s = (p.at + p.v * T) % p.len; if (p.way < 0) s = p.len - s; let i = 1; while (i < p.S.length - 1 && p.S[i] < s) i++; const a = p.P[i - 1], b = p.P[i], L = p.S[i] - p.S[i - 1] || 1, u = (s - p.S[i - 1]) / L; let fx = (b[0] - a[0]) / L * p.way, fy = (b[1] - a[1]) / L * p.way, fz = (b[2] - a[2]) / L * p.way;
      const fade = clamp(min(s, p.len - s) / (p.kind ? 60 : 14), 0, 1), h = Math.hypot(fx, fy) || 1, sd = p.K.side, X = p.K.axes; let x = mix(a[0], b[0], u), y = mix(a[1], b[1], u), z = mix(a[2], b[2], u);
      if (bend && y > bend[0]) { let uy = bend[0] - y, uz = bend[1] + 6 - z; const n = Math.hypot(uy, uz) || 1; uy /= n; uz /= n; x += (fy * uz - fz * uy) * sd; y -= fx * uz * sd; z += fx * uy * sd; } // 벽에서는 땅이 선 만큼 차선도 함께 섭니다
      else { x += fy / h * sd; y -= fx / h * sd; if (p.kind === 1) z += sin(T * 0.5 + p.at) * 1.2; } if (p.kind > 1) { fx = 1; fy = 0; fz = 0; }
      d.set([x, y, z, p.tone, fx, fy, fz, p.K.glow * lit * (p.kind > 1 ? -1 : 1), X[0] * p.big, X[1] * p.big, X[2] * p.big, fade], k); k += 12; }
    gl.bindBuffer(gl.ARRAY_BUFFER, podBuf); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); return tr.pods.length;
  }
  // 흐린 날: 하늘빛이 잿빛으로 모이고 해가 가려집니다
  const lum = (c) => c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15;
  function cloudy(L, g, night) { if (g < 0.01) return L; const base = lum(L.mid) * 0.62 + lum(L.hor) * 0.40, to = (c, k, q) => mix3(c, [base * k * 0.93, base * k * 0.98, base * k * 1.05], g * q); return { ...L, zen: to(L.zen, 0.72, 0.95), mid: to(L.mid, 0.86, 0.95), hor: to(L.hor, 1.0, 0.92), glow: mul3(L.glow, 1 - g), sun: mul3(L.sun, 1 - g * 0.95), amb: mul3(mix3(L.amb, Array(3).fill(lum(L.amb)), g * 0.6), 1 + g * mix(0.75, 0.05, night)), fog: to(L.fog, 0.9, 0.9) }; }

  // 장면이 늘어도 전에 공유한 주소(#e1 같은)는 같은 풍경을 엽니다. base: 그때의 장면 수
  const at = (seed) => { const k = seed % 64; return k < SCENES.length ? k : k % (CFG.base || SCENES.length); };
  // 말려 올라간 땅: [접히는 거리, 첫 굽이 반지름, 끝 각, 둘째 굽이 반지름, 끝 각]
  const bent = (q) => { if (!q) return { uBend: [0, 0, 0, 0], uBend2: [0, 0, 0, 0] }; const [s, r1, a1, r2, a2] = q, a = a1 * R; return { uBend: [s, r1, a, a2 * R], uBend2: [s + (r1 - r2) * sin(a), 6 + r1 - (r1 - r2) * cos(a), r2, 0] }; };
  let W = null, view = null, keys = null; const cam = { x: 0, y: 0 };
  function open(seed) {
    if (W && W.from === seed) return W; // 4K 저장처럼 같은 풍경을 다시 펼칠 때는 받아 둔 그림을 그대로 씁니다
    const k = at(seed), s = SCENES[k], r = rng(Math.floor(seed / 64) + 1); if (W && W.pic) W.pic.free(); if (keys) { keys.a.free(); keys.b.free(); keys = null; }
    W = { ...s, from: seed, ...(CFG.weather ? {} : { time: true, here: true, km: () => 0 }), up: 0, pic: null, seed: [r(), r(), r()], bias: mix(-0.08, 0.10, r()) }; return W;
  }

  /* ---- 구름: 한 장을 여러 번에 나눠 그리고, 다 되면 앞의 장과 천천히 바꿉니다 ---- */
  const wind = [26, -7], SPAN = 2.4; // 초
  function clouds(T, env, w, h, quick, steps) {
    const cw = max(8, round(w)), ch = max(8, round(h)); let fresh = false;
    if (!keys || keys.a.w !== cw || keys.a.h !== ch) { if (keys) { keys.a.free(); keys.b.free(); keys.c.free(); } const mk = () => target(cw, ch, { count: 2 }); keys = { a: mk(), b: mk(), c: mk(), ta: T, tb: T + SPAN, tc: 0, done: 0, free() {} }; fresh = true; }
    const paint = (t, when, from, to) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, cw, ch); gl.enable(gl.SCISSOR_TEST); const y0 = Math.floor(from * ch), y1 = Math.floor(to * ch); gl.scissor(0, y0, cw, max(0, y1 - y0)); use(prog('cloud')); set({ ...env, uRect: [env.uRect[0], env.uRect[1], env.uRect[2] * 1.06, env.uRect[3] * 1.06], uWhen: when, uSteps: steps, uWind: wind }); if (y1 > y0) tri(); gl.disable(gl.SCISSOR_TEST); };
    if (fresh || quick || T < keys.ta || T > keys.tb + SPAN) { keys.ta = T; keys.tb = T + SPAN; paint(keys.a, keys.ta, 0, 1); paint(keys.b, keys.tb, 0, 1); keys.done = 0; }
    else {
      if (T >= keys.tb && keys.done >= 1) { const old = keys.a; keys.a = keys.b; keys.ta = keys.tb; keys.b = keys.c; keys.tb = keys.tc; keys.c = old; keys.done = 0; }
      if (keys.done < 1) { keys.tc = keys.tb + SPAN; const to = min(1, max(keys.done + 1 / 48, (T - keys.ta) / SPAN * 1.15)); paint(keys.c, keys.tc, keys.done, to); keys.done = to; }
    }
    return clamp((T - keys.ta) / (keys.tb - keys.ta), 0, 1);
  }

  const PX = [3.2e6, 2.2e6, 1.3e6, 0.7e6], CLOUD = [0.5, 0.42, 0.36, 0.30], STEPS = [96, 80, 60, 44];
  function render(dt, st) {
    const { T, tier } = st, [w, h] = fit(PX[tier]); if (!w || !W) return; const asp = w / h;
    if (!view || view.w !== w || view.h !== h) { if (view) view.all.forEach((t) => t.free()); const q = (n) => target(max(1, w >> n), max(1, h >> n)), main = target(w, h, { count: 2 }), r1 = q(3), r2 = q(3), b1 = q(2), b1t = q(2), b2 = q(4), b2t = q(4); view = { w, h, asp, msaa: null, main, b1, b1t, b2, b2t, r1, r2, all: [main, b1, b1t, b2, b2t, r1, r2] }; canvas.width = w; canvas.height = h; }

    // 시간: 해가 지면 같은 쪽에서 달이 떠오릅니다
    const { lat, lon } = world.place, s = Sky.sun(world.ms, lat, lon), alt = s.alt, wx = CFG.weather ? now : null, ease = dt > 1 || st.still ? 1 : 1 - exp(-dt * 0.9); if (wx) for (const n in goal) now[n] += (goal[n] - now[n]) * ease;
    const gray = wx ? step(0.55, 0.9, now.cover) * 0.92 : 0, L = cloudy(light(alt, s.hour < 0 ? 1 : 0), gray, step(-3, -11, alt)), night = step(-3, -11, alt), moon = alt < -7, moonUp = step(-7, -13, alt), el = moon ? mix(-4, W.moonEl || W.el, moonUp) : alt < 9 ? alt * W.el / 7.5 : 9 * W.el / 7.5 + (alt - 9), dir = [sin(W.az * R) * cos(el * R), cos(W.az * R) * cos(el * R), sin(el * R)];
    const low = moon ? moonUp : step(-2.2, 1.6, alt) * step(26, 11, alt), high = step(9, 26, alt), lamp = max(step(4, -3, alt), step(12, 3, alt) * 0.45, gray * 0.4);

    // 화면에 담는 범위
    const tall = asp < 0.82, need = tall ? 'tall' : 'wide', want = ['data', 'sky', low > 0.001 && 'low', high > 0.001 && 'high', lamp > 0.001 && 'lamp'].filter(Boolean);
    if (!W.pic || (W.pic.shape !== need && !W.next)) { const p = picture(W.id, need); if (W.pic) W.next = p; else W.pic = p; }
    if (W.next && (W.next.shape !== need || W.next.has(want))) { if (W.next.shape === need) { W.pic.free(); W.pic = W.next; } else W.next.free(); W.next = null; }
    const pic = W.pic, ok = pic.has(want); if (ok) { W.lit = true; if (W.up === 1) LIGHTS.forEach((n) => pic.get(n)); }
    const [l, r, b, t] = W[pic.shape], pw = r - l, ph = t - b; let hw = pw / 2, hh = ph / 2; if (asp > pw / ph) hh = hw / asp; else hw = hh * asp; const pad = 0.985; hw *= pad; hh *= pad;
    const cx = clamp(pic.shape === 'tall' ? (l + r) / 2 : W.focus[0], l + hw + pw * 0.006, r - hw - pw * 0.006), cy = clamp((b + t) / 2 + (asp > pw / ph ? W.focus[1] : 0), b + hh + ph * 0.006, t - hh - ph * 0.006), rect = [cx, cy, hw, hh];
    if (ok) W.up = dt > 1 || st.still ? 1 : clamp(W.up + dt / 1.4, 0, 1);

    const k = dt > 1 ? 1 : 1 - exp(-dt * 1.6); cam.x += (pointer.x - cam.x) * k; cam.y += (pointer.y - cam.y) * k; const sway = calm.matches ? 0 : 1, shift = [W.shift * (cam.x * 0.8 + sin(T * 0.11) * 0.6 * sway), W.shift * 0.35 * (-cam.y * 0.8 + sin(T * 0.083 + 1) * 0.6 * sway), 0];
    const cov = clamp(W.cover + W.bias - high * 0.08 - night * 0.16, 0, 1), full = wx ? (now.cover < 0.5 ? mix(0.30, 0.78, now.cover / 0.5) : mix(0.78, 1.35, (now.cover - 0.5) * 2)) + W.bias : cov, env = { uN: 8, uRect: rect, uEye: W.eye, uSun: dir, uSunC: moon ? mul3(L.sun, moonUp * 0.9) : mul3(L.sun, step(-6, 0, alt)), uZen: L.zen, uMid: W.dome ? L.mid.map((v, i) => v + W.dome[i] * night * gray * 0.45) : L.mid, uHor: W.dome ? L.hor.map((v, i) => v + W.dome[i] * night * (0.45 + gray * 0.7)) : L.hor, uGlow: moon ? mul3(L.glow, moonUp) : L.glow, uAmb: L.amb, uSeed: W.seed, uT: T, uNight: night, uSea: W.sea || 0, uCover: full, uPix: 2 * hh / h };
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(false); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_3D, noise);
    const q = CLOUD[tier], cap = min(1, 1100 / max(w, h) / q), blend = clouds(T, env, w * q * cap, h * q * cap, dt > 1 || st.still, st.still ? 110 : STEPS[tier]);

    const top = W.noon ? mul3([L.sun[0] * W.noon[0], L.sun[1] * W.noon[1], L.sun[2] * W.noon[2]], high) : mul3(L.sun, high * 0.92); // noon: 한낮 햇빛의 세기와 빛깔
    const F = W.fog, M = W.mist, thick = wx ? now.fog + now.rain * 0.10 + now.snow * 0.12 : 0, fog = M ? [F[0] + M[0] * thick, mix(F[1], M[1], min(1, now.fog)), F[2] + M[2] * thick, 0] : [F[0] * 0.8, F[1], F[2] * 0.6, 0], fogC = W.dome ? L.fog.map((v, i) => v + W.dome[i] * night * (1 + thick)) : L.fog;
    const bend = W.bend && W.bend[pic.shape], gain = W.gain || [[1, 1, 1], 1, 1, [1, 0.92, 0.82]]; // gain: 낮은 해의 빛깔, 하늘빛(밤에는 거들지 않음)과 불빛의 세기, 불빛의 빛깔
    Object.assign(env, bent(bend));
    gl.bindFramebuffer(gl.FRAMEBUFFER, view.main.f); gl.viewport(0, 0, w, h); use(prog('main')); LIGHTS.forEach((n, i) => bind(i, pic.t[n] || blank)); bind(9, keys.a.tex[0]); bind(10, keys.b.tex[0]); bind(11, keys.a.tex[1]); bind(12, keys.b.tex[1]);
    set({ ...env, uLow: 0, uHigh: 1, uSky: 2, uLamp: 3, uData: 4, uCa: 9, uCb: 10, uDa: 11, uDb: 12, uBlend: blend, uPhase: [T - keys.ta, T - keys.tb], uWind: wind, uCloudZ: 4 - W.eye[2], uPic: [l, b, pw, ph], uMix: [low, high, mix(gain[1], 1, night), lamp], uKey: L.sun.map((v, i) => v * low * mix(gain[0][i], 1, night)), uTop: top, uHot: W.hot || [2.6, 1.45, 0.62], uFlick: wx ? 0 : 1, uWx: wx ? [step(0.05, 0.6, now.snow) * step(4, 0, now.temp), now.rain, now.snow, gray] : [0, 0, 0, 0], uFire: mul3(gain[3], gain[2] * lamp * mix(0.9, 1.25, night)), uFog: fog, uFogC: fogC, uShift: shift, uMoonC: mul3([0.80, 0.90, 1.12], moon ? 1.15 * (1 - step(0.05, 0.6, gray)) : 0), uMoon: moon ? 1 : 0, uDisc: W.disc * (moon ? 1 : 0.62), uStars: step(-6, -13, alt) * (1 - gray), uSway: W.sway * sway, uWet: W.wet, uDeep: W.deep, uKindle: 0, uBeam: W.beam ? [...W.beam, 60.5, step(1, -6, alt) * 0.9] : [0, 0, 0, 0] }); tri();

    // 차와 승강기
    if (ok && CFG.lanes) { if (W.shape !== pic.shape) { W.shape = pic.shape; W.traffic = traffic(W.id, pic.shape, W.eye); }
      const lit = max(step(9, -2, alt), gray * 0.5, now.fog * 0.6), n = drive(W.traffic, T, lit, bend); if (n) { const u = [-0.6, -0.5, 0.65]; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]); use(prog('pod', SH.podV)); bind(4, pic.t.data || blank); set({ ...env, uData: 4, uPic: [l, b, pw, ph], uKey: mul3(L.sun, low), uTop: top, uFog: fog, uFogC: fogC, uShift: shift, uHi: u, uLit: lit }); gl.bindVertexArray(podVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); } }

    // 언덕의 사람
    const path = ok && CFG.walker && CFG.lanes[`${W.id}-${pic.shape}-walk`];
    if (path) { const hi = W.hi || [0, 45], a = hi[0] * R, e = hi[1] * R, near = L.sun.map((v, i) => v * low * mix(gain[0][i], 1, night)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
      CFG.walker(E, { q: path, T, dt: st.still ? 2 : dt, eye: W.eye, rect, from: W.from, rain: wx ? now.rain : 0, calm: calm.matches, tall, data: pic.t.data, uPic: [l, b, pw, ph], uShift: shift, uPix: env.uPix, key: near, top, amb: mul3(L.amb, mix(gain[1], 1, night)), sun: dir, hi: [sin(a) * cos(e), cos(a) * cos(e), sin(e)], fire: mul3(gain[3], gain[2]), lamp, slope: W.slope ? W.slope[pic.shape] : 0 }); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); }

    // 새와 꽃잎
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]); use(prog('bit', SH.bitV)); bind(4, pic.t.data || blank);
    const dusk = step(-9, -2, alt) * step(14, 4, alt), day = step(-5, 1, alt);
    if (ok) for (const x of BITS[W.id] || []) { const f = (x.day || 0) * day + (x.night || 0) * night + (x.dusk || 0) * dusk; if (f < 0.01) continue; const [c1, c2] = (x.cols || ['#141414', '#141414']).map(lin), glow = x.kind < 0 ? 2.4 : 1, lum = max(0.02, (L.amb[0] + L.amb[1]) * 0.5 + (L.sun[0] + L.sun[1]) * 0.12); set({ uData: 4, uRect: rect, uPic: [l, b, pw, ph], uEye: W.eye, uBox0: x.box[0], uBox1: x.box[1], uGo: x.go, uT: T, uH: h, uKind: x.kind, uCol: x.kind > 0 ? mul3(L.fog, 0.28) : mul3(c1, x.kind < 0 ? glow : lum * 1.6), uCol2: mul3(c2, x.kind < 0 ? glow : lum * 1.6), uFade: min(1, f) }); gl.bindVertexArray(x.f.vao); gl.drawArrays(gl.POINTS, 0, x.f.n); }
    gl.disable(gl.BLEND); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);

    // 햇살
    const at = [(dir[0] / dir[1] - cx) / hw * 0.5 + 0.5, (dir[2] / dir[1] - cy) / hh * 0.5 + 0.5], beam = dir[1] < 0.05 ? 0 : (moon ? 0.25 * moonUp : step(-3, 1, alt) * step(24, 9, alt) * 0.32) * (1 - gray);
    if (beam > 0.01) { use(prog('ray')); [[view.main.tex[1], view.r1, 0.75], [view.r1.tex[0], view.r2, 0.24], [view.r2.tex[0], view.r1, 0.08]].forEach(([src, dst, len]) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, dst.w, dst.h); bind(0, src); set({ uA: 0, uAt: at, uLen: len, uAsp: asp }); tri(); });
      gl.bindFramebuffer(gl.FRAMEBUFFER, view.main.f); gl.viewport(0, 0, w, h); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]); gl.enable(gl.BLEND); gl.blendColor(beam, beam, beam, 1); gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE); use(prog('copy')); bind(0, view.r1.tex[0]); set({ uA: 0 }); tri(); gl.disable(gl.BLEND); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); }
    finish(view, night, 0.55, min(st.intro, W.up));
  }
  SH.copyF = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D uA;void main(){o=vec4(texture(uA,v).rgb,0.);}`;
  run({ tiers: 4, open, render, info: () => ({ theme: W && W.id, size: view && [view.w, view.h], ready: !!(W && W.lit), up: W && W.up }) });
  Object.assign(window.Sea, { kinds: SCENES.map((s) => s.id), at });
})();
