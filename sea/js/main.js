// 바다: 물과 하늘은 매 순간 그리고, 섬과 배, 구름은 블렌더로 빛을 나눠 찍은 그림(sea/img)에 지금의 빛을 입혀 세웁니다.
(() => {
  'use strict';
  if (!window.SeaEngine) return;
  const { SeaPlan: Plan, SeaPlates: PL, SeaGL: SH } = window;
  const { canvas, gl, calm, clamp, mix, step, mix3, mul3, add3, mul, place, look, program, use, set, bind, target, none, goal, now, world, pointer, solar, grade, finish, fit, run } = window.SeaEngine;
  const base = new URL('../img/', document.currentScript.src).href, ver = '?v=1225c'; // 그림을 새로 구우면 이 값을 올립니다

  /* ---- 준비 ---- */
  const P = { sky: program(SH.quadV, SH.skyF), sea: program(SH.quadV, SH.seaF), plate: program(SH.plateV, SH.plateF), gull: program(SH.gullV, SH.gullF), mist: program(SH.plateV, SH.mistF), beam: program(SH.beamV, SH.beamF), fall: program(SH.fallV, SH.fallF) };
  const soft = (mip, wrap = gl.CLAMP_TO_EDGE) => [[gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const ripple = (() => { // 잔물결의 결은 처음에 한 번만 굽습니다
    const n = 512, t = gl.createTexture(), f = gl.createFramebuffer(), p = program(SH.quadV, SH.rippleF); bind(0, t); gl.texStorage2D(gl.TEXTURE_2D, 10, gl.RGBA16F, n, n); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, n, n); use(p); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); bind(0, t); gl.generateMipmap(gl.TEXTURE_2D); soft(true, gl.REPEAT); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); gl.deleteFramebuffer(f); gl.deleteProgram(p.p); return t;
  })();
  const far = (() => { const t = gl.createTexture(); bind(0, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])); return t; })(); // 섬 그림이 오기 전의 물가 지도: 모두 먼바다

  /* ---- 그림 ---- */
  // a: 색, b: 낮은 해와 비스듬한 해와 높은 해, c: 하늘빛과 등불과 빛나는 곳, d: 윗면과 잎과 물에서의 높이, e: 투명도
  function pictures(name, parts) {
    const t = {}; let dead = false, left = parts.length;
    const get = (k) => { const img = new Image(); img.decoding = 'async'; img.src = `${base}${name}-${k}.webp${ver}`; img.decode().then(() => {
      if (dead || gl.isContextLost()) return; const x = gl.createTexture(); bind(0, x); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, k === 'a' ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); if (k !== 'shore') gl.generateMipmap(gl.TEXTURE_2D); soft(k !== 'shore'); t[k] = x; left--; if (calm.matches) window.Sea.setWeather({}); // 움직임을 줄인 화면은 10초에 한 번만 그리므로 바로 다시 그리게 합니다
    }).catch(() => { if (!dead) setTimeout(() => get(k), 4000); }); }; parts.forEach(get);
    return { t, ready: () => !left, free() { dead = true; Object.values(t).forEach((x) => gl.deleteTexture(x)); } };
  }
  const things = pictures('things', ['a', 'b', 'c', 'd', 'e']), skies = pictures('sky', ['b', 'c', 'e']);
  const item = (sheet, name) => ({ pic: sheet === 'sky' ? skies : things, size: PL.sheets[sheet].size, ...PL.sheets[sheet].items[name] });
  const G = Object.fromEntries(['yacht', 'trawler', 'buoy', 'float', 'whale', 'sails'].map((n) => [n, item('things', n)])); G.balloons = ['balloon-a', 'balloon-b'].map((n) => item('things', n)); G.far = Object.fromEntries(['hills', 'cone', 'mesa', 'pillars'].map((n) => [n, item('things', `far-${n}`)])); G.farFlip = Object.fromEntries(Object.entries(G.far).map(([k, g]) => [k, { ...g, box: [g.box[1], g.box[0], g.box[2], g.box[3]] }])); G.clouds = [1, 2, 3, 4, 5, 6].map((n) => item('sky', `cloud-${n}`));

  const DAY = () => (window.SeaDay ? window.SeaDay.id : '');
  const EYE = [0, 7.4, 0], FAR = 92, SIDE = 17, ISL = [-SIDE, 0, -FAR]; // 섬은 이 거리에서 찍었습니다
  let W = null, view = null;
  function open(seed) {
    if (W && W.seed === seed) return W; if (W) W.pic.free();
    W = Plan.plan(seed); const warm = Plan.season(world.ms, world.place.lat) > 17, name = `${W.landmark}-${warm && W.warm ? 'b' : W.other ? 'a' : 'c'}`, I = PL.isles[name], [l, r, b, t] = I.view;
    W.pic = pictures(name, ['a', 'b', 'c', 'd', 'e', 'shore']); W.up = 0; W.wait = 0; W.isle = { pic: W.pic, size: [1, 1], at: [0, 0, 1, 1], box: [SIDE + l * FAR, SIDE + r * FAR, EYE[1] + b * FAR, EYE[1] + t * FAR] }; W.theme = name;
    const at = (p) => p && [p[0], p[2], -p[1]]; W.lamp = at(I.lamp); W.hub = at(I.hub); W.pier = at(I.pier); W.cabin = at(I.fire) || at(I.hub && [I.hub[0], I.hub[1] - 1, 7]) || [W.pier[0] - 6, 5, -2];
    ISL[0] = -SIDE + W.dx; ISL[2] = -FAR + W.dz; return W;
  }

  /* ---- 화면 크기와 품질 ---- */
  const PX = [3.6e6, 2.2e6, 1.2e6, 0.7e6];
  function resize(tier) {
    const [w, h] = fit(PX[tier]); if (!w) return; if (view && view.w === w && view.h === h) return; if (view) view.all.forEach((t) => t.free()); canvas.width = w; canvas.height = h;
    const asp = w / h, fov = (asp > 1.2 ? 38 : mix(50, 38, clamp((asp - 0.45) / 0.75, 0, 1))) * Math.PI / 180, tan = Math.tan(fov / 2), pitch = asp > 1.2 ? 0.035 : 0.02;
    const q = (n) => target(Math.max(1, w >> n), Math.max(1, h >> n)), main = target(w, h), refl = q(1), b1 = q(2), b1t = q(2), b2 = q(4), b2t = q(4); view = { w, h, asp, tan, pitch, msaa: null, main, refl, b1, b1t, b2, b2t, all: [main, refl, b1, b1t, b2, b2t] };
  }

  /* ---- 지금 세계의 상태 ---- */
  let T = 0, hailed = -1e6, seen = null;
  const waves = [[0.25, 0.97, 27, 0.2], [-0.42, 0.9, 18, 0.13], [0.62, 0.78, 11.5, 0.085], [-0.15, 0.99, 7.4, 0.055], [-0.8, 0.6, 4.7, 0.035], [0.45, 0.89, 3.1, 0.023], [-0.55, 0.83, 2.1, 0.015], [0.9, 0.43, 1.45, 0.01], [-0.95, 0.3, 1, 0.007]]
    .map(([x, z, L, A]) => { const l = Math.hypot(x, z), k = 6.28318 / L; return { x: x / l, z: z / l, k, A, w: Math.sqrt(9.8 * k) * 0.62, ph: L * 1.7 }; });
  const waveU = new Float32Array(waves.flatMap((w) => [w.x, w.z, w.k, w.A])), phase = new Float32Array(waves.length);
  const seaAt = (x, z, swell) => waves.slice(0, 5).reduce((s, w, i) => s + w.A * swell * (2 * Math.exp(Math.sin((w.x * x + w.z * z) * w.k + phase[i]) - 1) - 0.92), 0);
  const beamStart = Math.random() * 6, lift = (p, o) => p.map((v, i) => v + o[i]);
  const CLOUDS = Array.from({ length: 30 }, (_, i) => { const h = (n) => { const s = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return s - Math.floor(s); }; return { x: h(1) * 1700, y: 62 + h(2) * 190 + (i % 3) * 26, z: -700 - h(3) * 460, s: 2.1 + h(4) * 2.3, need: (i + 0.5) / 30, m: i % 6, v: 0.8 + h(5) * 0.5 }; });

  // 그릴 것들. z 가 먼 것부터 그립니다. kind: 0 섬, 1 물에 뜬 것과 먼 섬, 2 구름
  function objects(sw, night, narrow) {
    const list = [], tilt = (x, z, d) => Math.atan((seaAt(x + d, z, sw) - seaAt(x - d, z, sw)) / (2 * d)) * 0.7, add = (g, x, y, z, s = 1, rz = 0, o = {}) => list.push({ g, z, m: place(x, y, z, 0, s, 0, rz), x: [x, y, s, rz], kind: 1, level: -50, ...o });
    const float = (g, x, z, s, sink, roll, d, o = {}) => { const h = seaAt(x, z, sw); add(g, x, h - sink, z, s, tilt(x, z, d) * roll + (o.sway || 0), { level: h, ...o }); };
    add(W.isle, ...ISL, 1, 0, { kind: 0 });
    if (W.hub) { const [x, y, z] = lift(W.hub, ISL); add(G.sails, x, y, z, 1, -T * (0.12 + now.wind * 0.05), { z: z + 6 }); }
    W.far.forEach((f, i) => { const u = ((i + 0.15 + f.at * 0.7) / W.far.length) * 2 - 1; add(i % 2 ? G.farFlip[f.kind] : G.far[f.kind], -u * f.z * 0.56, -1.5, f.z, f.s, 0, { level: 0 }); });
    // 돛단배: 왼쪽에서 오른쪽으로 아주 천천히
    for (let i = 0; i < W.sails; i++) { const run = 330, x = ((T * (0.55 - i * 0.09) + 205 + W.shift * 0.2 + i * 103) % run) - 150, z = -168 - i * 46 + Math.sin(x * 0.02 + i) * 12; float(G.yacht, x, z, 1.12, 0.05, 1, 3, { sway: 0.035 * Math.sin(T * 0.5 + i) - 0.035, fade: step(0, 12, Math.min(x + 150, 180 - x)) }); }
    const near = narrow, fx = mix(9, 34, near) + Math.sin(T * 0.021) * 5, fz = -118 + Math.cos(T * 0.017) * 5; if (W.fishing) float(G.trawler, fx, fz, 1, 0.02, 1, 2, { sway: 0.02 * Math.sin(T * 0.8) }); world.boat = [fx - 1.4, 3, fz];
    // 열기구와 물에 띄운 등불은 어떤 세계에만 있습니다
    if (W.balloons && now.rain < 0.4 && now.wind < 9) for (let i = 0; i < W.balloons; i++) { const x = ((T * 0.7 + W.shift + i * 137) % 420) - 210, z = -230 - ((i * 71 + W.shift) % 160); add(G.balloons[i % 2], x, 50 + ((i * 29 + W.shift) % 38) + Math.sin(T * 0.12 + i * 2) * 3, z, 1.1, 0.02 * Math.sin(T * 0.2 + i), { fade: step(0, 14, Math.min(x + 210, 210 - x)) }); }
    const feast = DAY() === 'seollal' || DAY() === 'chuseok'; // 설날과 추석에는 어느 바다에나 등불을 띄웁니다
    if ((feast || W.lanterns && night > 0.02) && now.rain < 0.4) for (let i = 0; i < (feast ? 30 : 16); i++) { const u = i * 2.399 + W.shift, x = mix(3, 13, near) + Math.cos(u) * Math.sqrt(i + 1) * mix(2.2, 5, near) + Math.sin(T * 0.05 + i) * 1.2, z = -62 + Math.sin(u) * Math.sqrt(i + 1) * 4.6 + Math.cos(T * 0.04 + i * 3) * 1.2; float(G.float, x, z, 1.35, 0.02, 1, 0.6, { fade: feast ? 1 : step(0.02, 0.5, night), lit: feast ? 0.45 : 0, blink: 0.85 + 0.15 * Math.sin(T * 3.1 + i * 7) }); }
    float(G.buoy, mix(2.6, 14.5, near), -47, 0.92, 0.02, 1.8, 1, { sway: 0.07 * Math.sin(T * 0.7), blink: Math.pow(0.5 + 0.5 * Math.sin(T * 1.05), 3) * 1.6 });
    // 갈매기: 비바람이 세거나 밤이면 쉽니다
    const awake = (1 - step(0.3, 0.6, night)) * (1 - step(0.2, 0.5, Math.max(now.rain, now.snow))); if (awake > 0.01) for (let i = 0; i < 7; i++) {
      const g = i < 4 ? 0 : 1, a = T * (g ? 0.045 : 0.06) + i * 0.42 + g * 2, R = g ? 34 : 24, x = (g ? 26 : ISL[0] + 4) + Math.cos(a) * R + Math.sin(i * 9) * 3, z = (g ? -120 : ISL[2] + 6) + Math.sin(a) * R * 0.6 + Math.cos(i * 7) * 3, y = (g ? 17 : 25) + Math.sin(T * 0.23 + i * 1.7) * 2.2 + i * 0.5, glide = step(-0.1, 0.5, Math.sin(T * 0.31 + i * 2.1));
      list.push({ gull: [Math.sin(T * 5.2 + i) * 0.55 * (1 - glide) + 0.16, Math.sin(a) * 0.30 + 0.08, 1.35, 0], at: [x, y, z], z, fade: awake });
    }
    // 고래: 1분 반에 한 번쯤 등을 보이고 숨을 내쉽니다
    const cyc = 92, n = Math.floor((T + 62) / cyc), t = ((T + 62) % cyc) / 15;
    if (t < 1) { const x = mix(4, 40, near) + ((n * 37) % 6) * near + t * 7, z = -92 - ((n * 53) % 20), up = Math.sin(Math.PI * t), h = seaAt(x, z, sw); add(G.whale, x, -1.75 + up * 1.65, z, 0.8, 0.24 * Math.cos(Math.PI * t), { level: h }); const p = clamp((t - 0.34) / 0.34, 0, 1); if (p > 0 && p < 1) list.push({ mist: p, m: place(x + 3.6, h + 0.55, z, 0, 1), z: z + 0.1, fade: step(0, 0.08, p) * (1 - step(0.45, 1, p)) }); }
    const wide = 1700; CLOUDS.forEach((c) => { const f = step(c.need - 0.02, c.need + 0.1, now.cover * 1.05) * (1 - 0.92 * step(0.62, 0.92, now.cover)) * (1 - 0.45 * night); if (f <= 0.01) return; const x = ((c.x + W.shift * 4.25 + T * c.v * (0.7 + now.wind * 0.12)) % wide) - wide / 2, ed = step(0, 110, Math.min(x + wide / 2, wide / 2 - x)); add(G.clouds[c.m], x, c.y, c.z, c.s * (0.75 + 0.25 * f), 0, { kind: 2, fade: f * ed }); });
    return list.sort((a, b) => a.z - b.z);
  }

  const tri = () => { gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  function draw(list, env, mirror) {
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(none); let on = null, sheet = null;
    const turn = (p) => { if (on !== p) { on = p; sheet = null; use(p); set(env); } };
    for (const o of list) {
      const fade = o.fade ?? 1; if (fade < 0.004) continue;
      if (o.gull) { turn(P.gull); set({ uAt: o.at, uF: o.gull, uFade: fade }); }
      else if (o.mist) { if (mirror) continue; turn(P.mist); set({ uM: o.m, uBox: [-2.2, 2.2, 0, 5.2], uAt: [0, 0, 1, 1], uSheet: [1, 1], uLevel: o.mist, uFade: fade }); }
      else {
        const { pic, size, at, box } = o.g; if (!pic.ready()) continue; turn(P.plate);
        if (sheet !== pic) { sheet = pic; ['a', 'b', 'c', 'd', 'e'].forEach((k, i) => bind(i, pic.t[k] || far)); set({ uA: 0, uB: 1, uC: 2, uD: 3, uE: 4 }); }
        // 물에 비친 섬은 앞쪽 물가에 맞춰 세워야 섬과 떨어져 보이지 않습니다
        const k = 0.9, m = mirror && !o.kind ? place(ISL[0] + SIDE * (1 - k), EYE[1] * (1 - k), ISL[2] + FAR * (1 - k), 0, k) : o.m;
        set({ uM: m, uBox: box, uAt: at, uSheet: size, uKind: o.kind, uLevel: o.level, uFade: fade, uLampOn: o.kind ? env.lampOn : Math.max(env.lampOn, env.hail), uGlowN: (o.blink ?? 1) * Math.max(env.lampOn, o.kind ? o.lit || 0 : env.hail) });
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  function render(dt, st) {
    T = st.T; resize(st.tier); if (!view || !W) return;
    const v = view, ease = 1 - Math.exp(-dt / 1.6), narrow = clamp((v.asp - 0.45) / 0.75, 0, 1); for (const k in goal) now[k] = mix(now[k], goal[k], ease);
    // 그림이 다 오면 밝힙니다. 7초가 지나도 오지 않으면 물과 하늘부터 보여 줍니다
    W.wait += Math.min(dt, 0.1); const got = W.pic.ready() && things.ready() && skies.ready(); if (got || W.wait > 7) W.up = dt > 1 || st.still ? 1 : clamp(W.up + dt / 0.9, 0, 1);
    waves.forEach((w, i) => { w.ph = (w.ph + w.w * dt) % 6.283185307; phase[i] = w.ph; });
    const s = solar(narrow), L = grade(s, W.dusk), { zen, mid, hor, glow, sunC, sunCol, ambU, ambD, gray, night, moonUp, moonC, lum, fogC, open: clear, moonKey, keyC, lampOn } = L, swell = clamp(0.62 + now.wind * 0.085, 0.6, 1.5) * (1 + now.rain * 0.12);
    // 기온에 따른 물빛: 추우면 짙은 청록, 따뜻하면 맑은 옥빛
    const warm = clamp((now.temp - 2) / 26, 0, 1), high = step(4, 26, s.alt), light = Math.max(0.018, lum(ambU) * 1.25) * mix(1, 0.75, gray);
    const deep = mul3(mix3([0.05, 0.115, 0.15], [0.02, 0.17, 0.235], warm), light * mix(1.0, 1.9, high)).map((c, i) => c * W.water[i]), shal = mul3(mix3([0.16, 0.36, 0.38], [0.12, 0.6, 0.56], warm), light * mix(0.8, 1.6, high)).map((c, i) => c * W.water[i]);
    const hazeK = 0.00042 + now.fog * 0.0075 + now.rain * 0.0011 + now.snow * 0.0018 + gray * 0.0003;

    /* 카메라: 숨 쉬듯 아주 조금 흔들립니다 */
    pointer.sx = mix(pointer.sx, pointer.x * W.mirror, 1 - Math.exp(-dt / 0.9)); pointer.sy = mix(pointer.sy, pointer.y, 1 - Math.exp(-dt / 0.9));
    const lean = v.asp < 1 ? (1 - v.asp) * 0.2 : 0, eye = [EYE[0] + pointer.sx * 0.5 + Math.sin(T * 0.05) * 0.25, EYE[1] + Math.sin(T * 0.21) * 0.07, 0], yaw = pointer.sx * 0.012 - lean, pit = v.pitch - pointer.sy * 0.006, f = [Math.sin(yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)];
    const nz = 2, fz = 3000, proj = new Float32Array([W.mirror / (v.tan * v.asp), 0, 0, 0, 0, 1 / v.tan, 0, 0, 0, 0, -(fz + nz) / (fz - nz), -1, 0, 0, (-2 * fz * nz) / (fz - nz), 0]);
    const V0 = look(eye, f, [0, 1, 0]), VP = mul(proj, V0), VPR = mul(VP, new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])), cam = new Float32Array([V0[0], V0[4], V0[8], V0[1], V0[5], V0[9], V0[2], V0[6], V0[10]]), tan = [v.tan * v.asp * W.mirror, v.tan], pix = 2 * v.tan / v.h;

    // 해의 높이에 따라 세 방향에서 찍은 빛을 섞습니다. 달빛은 높은 해의 그림을 빌려 씁니다
    const t = step(9, 42, s.alt), sunMix = moonKey ? [0, 0, 1] : t < 0.5 ? [1 - 2 * t, 2 * t, 0] : [0, 2 - 2 * t, 2 * t - 1], list = objects(swell, night, narrow);
    const sky = { uZen: zen, uMid: mid, uHor: hor, uGlow: mul3(glow, clear * 0.8 + 0.2), uSun: s.sun, uSunC: sunCol.some((x) => x > 0) ? sunCol : sunC, uMoon: s.moon, uMoonC: moonC, uMoonV: s.mshow, uMoonR: DAY() === 'chuseok' ? 0.052 : 0.0245, uFogC: fogC, uCover: now.cover * (now.cover > 0.5 ? 1 : 0.4), uHaze: hazeK, uNight: night, uT: T % 3600, uAur: W.aurora * night * (1 - now.cover * 0.8) * (1 - now.fog), uCam: cam, uTan: tan, uPix: pix };
    const beacon = !!W.lamp, lamp = lift(W.lamp || [0, 9, 0], ISL), since = (performance.now() - hailed) / 1000, hail = beacon && since < 9 ? step(0, 0.5, since) * step(9, 7.4, since) : 0, shine = Math.max(night, hail), ang = T * 0.42 + beamStart + (hail && !calm.matches ? 6.283185307 * step(0, 9, since) : 0), face = [0, Math.PI].reduce((m, k) => Math.max(m, Math.cos(ang + k - Math.atan2(eye[0] - lamp[0], eye[2] - lamp[2]))), 0);
    seen = beacon ? [VP, lamp] : null;
    const env = { ...sky, uVP: VP, uEye: eye, uKeyC: keyC, uAmbU: mul3(mix3(mix3(ambU, mul3(hor, lum(ambU) / Math.max(0.01, lum(hor))), 0.45 * step(16, 4, s.alt) * (1 - night)), Array(3).fill(lum(ambU)), gray * 0.8), mix(1.05, 0.95, gray)), uAmbD: mul3(ambD, 0.75), uSunMix: sunMix, uLeaf: W.leaf || [0, 0, 0], uLeafOn: W.leaf ? 1 : 0, uLampOn: lampOn, lampOn, uSnowCap: clamp(now.snow * 1.2 + step(1, -8, now.temp) * 0.42, 0, 1), uRain: now.rain, uTempT: warm, uBeam: 9 * Math.pow(face, 24) * shine, hail, uParty: DAY() === 'christmas' ? mix(0.45, 1, lampOn) : 0, uMirror: 0, uSunGain: moonKey ? 1 : mix(1.15, 1.5, step(4, 20, s.alt)) };

    gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    /* 물에 비칠 모습 */
    gl.bindFramebuffer(gl.FRAMEBUFFER, v.refl.f); gl.viewport(0, 0, v.refl.w, v.refl.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); draw(list, { ...env, uVP: VPR, uEye: [eye[0], -eye[1], eye[2]], uMirror: 1 }, true);
    /* 본 화면 */
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, v.main.f); gl.viewport(0, 0, v.w, v.h);
    use(P.sky); bind(2, ripple); set({ ...sky, uRip: 2, uStrat: step(0.35, 0.95, now.cover) * (1 - now.fog * 0.6), uDrift: T * (1.5 + now.wind * 0.35), uPhase: s.mphase, uFlip: (world.place.lat < 0 ? -1 : 1) * W.mirror, uStars: night * (1 - step(0.25, 0.8, now.cover)) * (1 - moonUp * 0.45) * (1 - now.fog) }); tri();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    use(P.sea); bind(0, v.refl.tex[0]); bind(1, W.pic.t.shore || far); bind(2, ripple); set({ ...env, uW: waveU, uPh: phase, uSwell: swell, uDeep: deep, uShal: shal, uKeyC: add3(keyC, mul3(ambU, 0.5)), uLamp: lamp, uPier: lift(W.pier, ISL), uCabin: lift(W.cabin, ISL), uBoat: world.boat, uLampI: beacon * shine * (0.5 + 1.8 * Math.pow(face, 10)), uPierI: lampOn, uBoatI: W.fishing ? lampOn : 0, uRef: 0, uShore: 1, uRip: 2, uShoreR: [-32, 24, 64, -48], uIsl: [ISL[0], ISL[2]], uIce: step(-3, -14, now.temp) }); tri();
    draw(list, env, false);
    if (beacon && shine > 0.01) { gl.blendFunc(gl.ONE, gl.ONE); use(P.beam); set({ uVP: VP, uLamp: lamp, uEye: eye, uAng: ang, uI: shine * (mix(0.85, 0.1 + 0.12 * hail, night) + now.fog * 0.16 + (now.rain + now.snow) * 0.08) }); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 12); }
    [[1, now.rain, 2600], [0, now.snow, 1500]].forEach(([rainy, k, n]) => { if (k < 0.03) return; gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); use(P.fall); const c = add3(mul3(hor, rainy ? 0.75 : 0.9), rainy ? [0.02, 0.022, 0.026] : add3(mul3(ambU, 0.35), [0.03, 0.033, 0.04])); set({ uVP: VP, uT: T % 3600, uRainy: rainy, uWind: clamp(now.wind, 0, 8), uEye: eye, uC: [...c, (rainy ? 0.42 : 0.95) * Math.min(1, k * 2)] }); gl.bindVertexArray(none); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(n * k)); });
    finish(v, night, st.tier < 3 ? 1 : 0, Math.min(st.intro, W.up));
  }

  /* 등대를 누르면 등대지기가 불을 켭니다. 낮에도 불빛이 바다를 한 바퀴 돕니다 */
  canvas.addEventListener('click', (e) => {
    if (!seen || !W.pic.ready() || document.body.classList.contains('open') || performance.now() - hailed < 9000) return;
    const [m, [x, y, z]] = seen, at = (h) => { const q = [0, 1, 3].map((r) => m[r] * x + m[4 + r] * h + m[8 + r] * z + m[12 + r]); return [(q[0] / q[2] * 0.5 + 0.5) * canvas.clientWidth, (0.5 - q[1] / q[2] * 0.5) * canvas.clientHeight]; }, top = at(y + 3), foot = at(y - 14);
    if (Math.abs(e.clientX - top[0]) > Math.max(24, (foot[1] - top[1]) * 0.16) || e.clientY < top[1] - 14 || e.clientY > foot[1] + 14) return;
    hailed = performance.now(); if (calm.matches) { window.Sea.setWeather({}); setTimeout(() => window.Sea.setWeather({}), 9100); } dispatchEvent(new CustomEvent('found', { detail: '등대지기를 만났습니다' }));
  });
  run({ tiers: PX.length, open, render, info: () => ({ w: view && view.w, h: view && view.h, theme: W && W.theme, up: W && W.up, ready: !!(W && W.pic.ready() && things.ready() && skies.ready()) }) });
})();
