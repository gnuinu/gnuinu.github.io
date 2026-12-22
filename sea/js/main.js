(() => {
  'use strict';
  if (!window.SeaEngine) return;
  const { SeaModels: Models, SeaShaders: SH } = window;
  const { canvas, gl, clamp, mix, step, mix3, mul3, add3, mul, place, look, program, use, set, bind, texture, target, none, upload, SHN, shadowTex, shadowF, goal, now, world, pointer, solar, grade, finish, screen, run } = window.SeaEngine;

  /* ---- 준비 ---- */
  const P = { sky: program(SH.quadV, SH.skyF), cell: program(SH.quadV, SH.cellF), sea: program(SH.seaV, SH.seaF), vox: program(SH.voxV, SH.voxF), depth: program(SH.voxV, SH.depthF), beam: program(SH.beamV, SH.beamF), fall: program(SH.fallV, SH.fallF) };
  const ISL = [-17, 0, -92];
  let M, G, shoreTex, W; // 지금 펼쳐진 세계
  function open(seed) {
    if (G) { Object.values(G).flat().forEach((g) => g.free()); gl.deleteTexture(shoreTex); }
    M = Models.build(seed); W = M.world; G = {};
    for (const k in M) if (M[k] && M[k].idx) G[k] = upload(M[k]); else if (Array.isArray(M[k]) && M[k][0] && M[k][0].idx) G[k] = M[k].map(upload);
    shoreTex = texture(M.shore.w, M.shore.h, gl.R8, gl.LINEAR, M.shore.data, [gl.RED, gl.UNSIGNED_BYTE]);
    for (const k in M) if (M[k] && M[k].idx) M[k] = 1; // 그래픽 카드로 옮긴 모형은 비웁니다
    ISL[0] = -17 + W.dx; ISL[2] = -92 + W.dz;
    return W;
  }
  /* ---- 화면 크기와 품질 ---- */
  const TIER = [{ px: 4.2e6, cell: 0.0082, bloom: 1 }, { px: 2.2e6, cell: 0.0105, bloom: 1 }, { px: 1.2e6, cell: 0.014, bloom: 1 }, { px: 0.7e6, cell: 0.019, bloom: 0 }];
  let tier = 0, view = null;
  const EYE = [0, 7.4, 0];
  function resize() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight; if (!cw || !ch) return;
    const T = TIER[tier], d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(T.px / (cw * ch))), w = Math.max(2, Math.round(cw * d)), h = Math.max(2, Math.round(ch * d));
    if (view && view.w === w && view.h === h && view.tier === tier) return;
    if (view) view.all.forEach((t) => t.free());
    canvas.width = w; canvas.height = h;
    const asp = w / h, fov = (asp > 1.2 ? 38 : mix(50, 38, clamp((asp - 0.45) / 0.75, 0, 1))) * Math.PI / 180, tan = Math.tan(fov / 2), pitch = asp > 1.2 ? 0.035 : 0.02;
    const near = EYE[1] / Math.tan(fov / 2 - pitch) * 0.9, unit = near * T.cell * (tan / 0.344), rows = Math.round(near / unit), s0 = near / rows;
    let cols = Math.ceil((2 * tan * asp * near * 2 * 1.12 + 3) / s0); cols = Math.min(cols + (cols & 1), 2048);
    const bands = 6, cell = target(cols, rows * bands, { count: 2, filter: gl.NEAREST });
    const scr = screen(w, h), refl = target(Math.ceil(w / 2), Math.ceil(h / 2), { depth: true });
    view = { ...scr, tier, tan, pitch, near, s0, cols, rows, bands, cell, refl, all: [...scr.all, cell, refl] };
  }

  /* ---- 지금 세계의 상태 ---- */
  let T = 0;
  const waves = [[0.25, 0.97, 27, 0.2], [-0.42, 0.9, 18, 0.13], [0.62, 0.78, 11.5, 0.085], [-0.15, 0.99, 7.4, 0.055], [-0.8, 0.6, 4.7, 0.035], [0.45, 0.89, 3.1, 0.023], [-0.55, 0.83, 2.1, 0.015], [0.9, 0.43, 1.45, 0.01], [-0.95, 0.3, 1, 0.007]]
    .map(([x, z, L, A]) => { const l = Math.hypot(x, z), k = 6.28318 / L; return { x: x / l, z: z / l, k, A, w: Math.sqrt(9.8 * k) * 0.62, ph: L * 1.7 }; });
  const waveU = new Float32Array(waves.flatMap((w) => [w.x, w.z, w.k, w.A])), phase = new Float32Array(waves.length);
  const seaAt = (x, z, swell) => waves.slice(0, 5).reduce((s, w, i) => s + w.A * swell * (2 * Math.exp(Math.sin((w.x * x + w.z * z) * w.k + phase[i]) - 1) - 0.92), 0);

  const beamStart = Math.random() * 6;
  const lift = (p, o) => p.map((v, i) => v + o[i]);
  const CLOUDS = Array.from({ length: 30 }, (_, i) => { const h = (n) => { const s = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return s - Math.floor(s); }; return { x: h(1) * 1500, y: 86 + h(2) * 150 + (i % 3) * 22, z: -620 - h(3) * 420, s: 0.55 + h(4) * 0.75, need: (i + 0.5) / 30, m: i % 7, v: 0.8 + h(5) * 0.5 }; });

  function objects(sw, night) {
    const list = [], bob = (x, z, y0 = 0) => y0 + seaAt(x, z, sw), tilt = (x, z, d) => [Math.atan((seaAt(x, z + d, sw) - seaAt(x, z - d, sw)) / (2 * d)) * -0.7, Math.atan((seaAt(x + d, z, sw) - seaAt(x - d, z, sw)) / (2 * d)) * 0.7];
    list.push({ g: G.island, m: place(...ISL), shadow: 1, still: 1 });
    const hot = now.temp >= 23, cold = now.temp < 6;
    list.push({ g: hot ? G.palm : cold ? G.pine : G.leaf, m: place(...ISL), shadow: 1, still: 1 });
    // 멀리 있는 섬들
    W.far.forEach((f, i) => { const u = ((i + 0.15 + f.at * 0.7) / W.far.length) * 2 - 1; list.push({ g: G.far[i], m: place(-u * f.z * 0.56, -1.5, f.z, 0, f.s) }); });
    if (M.hub) list.push({ g: G.blades, m: place(...lift(M.hub, ISL), 0, 1, 0, -T * (0.12 + now.wind * 0.05)), still: 1 });
    // 돛단배: 왼쪽에서 오른쪽으로 아주 천천히
    for (let i = 0; i < W.sails; i++) {
      const run = 330, sx = ((T * (0.55 - i * 0.09) + 205 + W.shift * 0.2 + i * 103) % run) - 150, sz = -168 - i * 46 + Math.sin(sx * 0.02 + i) * 12, ts = tilt(sx, sz, 3);
      list.push({ g: G.sail, m: place(sx, bob(sx, sz) - 0.1, sz, -Math.cos(sx * 0.02 + i) * 0.2, 1.15, ts[0] + 0.05 * Math.sin(T * 0.5 + i), ts[1]) });
    }
    const near = clamp((view.asp - 0.45) / 0.75, 0, 1), fx = mix(9, 34, near) + Math.sin(T * 0.021) * 5, fz = -118 + Math.cos(T * 0.017) * 5, tf = tilt(fx, fz, 2);
    if (W.fishing) list.push({ g: G.fishing, m: place(fx, bob(fx, fz) - 0.12, fz, 0.35 + Math.sin(T * 0.03) * 0.25, 1, tf[0], tf[1] + 0.03 * Math.sin(T * 0.8)) });
    world.boat = [fx, 5, fz];
    // 열기구, 물에 띄운 등불은 어떤 세계에만 있습니다
    if (W.balloons && now.rain < 0.4 && now.wind < 9) for (let i = 0; i < W.balloons; i++) { const x = ((T * 0.7 + W.shift + i * 137) % 420) - 210, z = -230 - ((i * 71 + W.shift) % 160); list.push({ g: G.balloons[i % 2], m: place(x, 52 + ((i * 29 + W.shift) % 38) + Math.sin(T * 0.12 + i * 2) * 3, z, i + T * 0.02, 1) }); }
    if (W.lanterns && night > 0.02 && now.rain < 0.4) for (let i = 0; i < 16; i++) { const u = i * 2.399 + W.shift, x = mix(3, 13, near) + Math.cos(u) * Math.sqrt(i + 1) * mix(2.2, 5, near) + Math.sin(T * 0.05 + i) * 1.2, z = -62 + Math.sin(u) * Math.sqrt(i + 1) * 4.6 + Math.cos(T * 0.04 + i * 3) * 1.2, t = tilt(x, z, 0.6); list.push({ g: G.float, m: place(x, bob(x, z), z, i + T * 0.03, 1.4 * night, t[0], t[1]) }); }
    const bx = mix(2.6, 14.5, near), bz = -47, tb = tilt(bx, bz, 1);
    list.push({ g: G.buoy, m: place(bx, bob(bx, bz) - 0.15, bz, 0.4, 1, tb[0] * 1.6 + 0.05 * Math.sin(T * 0.9), tb[1] * 1.6 + 0.06 * Math.sin(T * 0.7)), blink: 0.5 + 0.5 * Math.sin(T * 1.05) });
    // 갈매기: 비바람이 세거나 밤이면 쉽니다
    if (night < 0.6 && now.rain < 0.5 && now.snow < 0.5) for (let i = 0; i < 7; i++) {
      const g = i < 4 ? 0 : 1, a = T * (g ? 0.045 : 0.06) + i * 0.42 + g * 2, R = g ? 34 : 24, x = (g ? 26 : ISL[0] + 4) + Math.cos(a) * R + Math.sin(i * 9) * 3, z = (g ? -120 : ISL[2] + 6) + Math.sin(a) * R * 0.6 + Math.cos(i * 7) * 3, y = (g ? 17 : 25) + Math.sin(T * 0.23 + i * 1.7) * 2.2 + i * 0.5;
      const glide = step(-0.1, 0.5, Math.sin(T * 0.31 + i * 2.1)), fl = Math.sin(T * 5.2 + i) * 0.62 * (1 - glide) + 0.13;
      list.push({ g: G.gull, m: place(x, y, z, -a, 1.25, 0, 0.22), flap: fl });
    }
    // 고래: 1분 반에 한 번쯤 등을 보이고 숨을 내쉽니다
    const cyc = 92, n = Math.floor((T + 62) / cyc), t = ((T + 62) % cyc) / 15;
    if (t < 1) { const wx = mix(4, 40, near) + ((n * 37) % 6) * near + t * 7, wz = -92 - ((n * 53) % 20), up = Math.sin(Math.PI * t); list.push({ g: G.whale, m: place(wx, -2.2 + up * 2.1, wz, 0.12, 0.72, 0, 0.3 * Math.cos(Math.PI * t)) }); const sp = step(0.36, 0.44, t) * (1 - step(0.52, 0.68, t)); if (sp > 0.02) { const q = place(wx + 2.65, 0.9, wz, T * 0.2, 0.7); for (let k = 4; k < 7; k++) q[k] *= sp; list.push({ g: G.spout, m: q }); } }
    // 구름
    const wide = 1500; CLOUDS.forEach((c) => { const f = step(c.need - 0.02, c.need + 0.1, now.cover * 1.05); if (f <= 0.01) return; const x = ((c.x + T * c.v * (0.7 + now.wind * 0.12)) % wide) - wide / 2, ed = step(0, 90, Math.min(x + wide / 2, wide / 2 - x)); list.push({ g: G.clouds[c.m], m: place(x, c.y, c.z, 0, c.s * (0.75 + 0.25 * f)), cloud: 1, fade: f * ed }); });
    return list;
  }

  function draw(list, pass) {
    for (const o of list) {
      if (pass === 'shadow' && !o.shadow) continue;
      set({ uM: o.m, uAt: o.g.at, uSize: o.g.size, uFlap: o.flap || 0 });
      if (pass !== 'shadow') set({ uCloud: o.cloud || 0, uFade: o.fade ?? 1, uUseShadow: o.still ? 1 : 0, uGlowN: (o.blink ?? 1) * frameU.glowN });
      gl.bindVertexArray(o.g.vao); gl.drawElements(gl.TRIANGLES, o.g.n, gl.UNSIGNED_INT, 0);
    }
  }

  const frameU = { glowN: 0 };
  function render(dt, st) {
    T = st.T; tier = st.tier; resize(); if (!view) return;
    const v = view, ease = 1 - Math.exp(-dt / 1.6);
    for (const k in goal) now[k] = mix(now[k], goal[k], ease);
    waves.forEach((w, i) => { w.ph = (w.ph + w.w * dt) % 6.283185307; phase[i] = w.ph; });
    const s = solar(clamp((v.asp - 0.45) / 0.75, 0, 1)), L = grade(s, W.dusk), { zen, mid, hor, glow, sunC, sunCol, ambU, ambD, gray, night, moonUp, moonC, lum, fogC, open, key, keyC, lampOn } = L, swell = clamp(0.62 + now.wind * 0.085, 0.6, 1.5) * (1 + now.rain * 0.12);
    frameU.glowN = lampOn;
    // 기온에 따른 물빛: 추우면 짙은 청록, 따뜻하면 맑은 옥빛
    const warm = clamp((now.temp - 2) / 26, 0, 1), light = Math.max(0.018, lum(ambU) * 1.25) * mix(1, 0.75, gray);
    const deep = mul3(mix3([0.05, 0.115, 0.15], [0.02, 0.17, 0.235], warm), light * 1.5).map((v, i) => v * W.water[i]), shal = mul3(mix3([0.16, 0.36, 0.38], [0.12, 0.6, 0.56], warm), light * 1.35).map((v, i) => v * W.water[i]);
    const hazeK = 0.00042 + now.fog * 0.0075 + now.rain * 0.0011 + now.snow * 0.0018 + gray * 0.0003;

    /* 카메라: 숨 쉬듯 아주 조금 흔들립니다 */
    pointer.sx = mix(pointer.sx, pointer.x * W.mirror, 1 - Math.exp(-dt / 0.9)); pointer.sy = mix(pointer.sy, pointer.y, 1 - Math.exp(-dt / 0.9));
    const narrow = v.asp < 1 ? (1 - v.asp) * 0.16 : 0, eye = [EYE[0] + pointer.sx * 0.5 + Math.sin(T * 0.05) * 0.25, EYE[1] + Math.sin(T * 0.21) * 0.07, 0];
    const yaw = pointer.sx * 0.012 - narrow, pit = v.pitch - pointer.sy * 0.006, f = [Math.sin(yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)];
    const nz = 2, fz = 3000, proj = new Float32Array([W.mirror / (v.tan * v.asp), 0, 0, 0, 0, 1 / v.tan, 0, 0, 0, 0, -(fz + nz) / (fz - nz), -1, 0, 0, (-2 * fz * nz) / (fz - nz), 0]);
    const V0 = look(eye, f, [0, 1, 0]), VP = mul(proj, V0), flip = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), VPR = mul(VP, flip), cam3 = new Float32Array([V0[0], V0[4], V0[8], V0[1], V0[5], V0[9], V0[2], V0[6], V0[10]]);
    /* 그림자: 섬만 */
    const C0 = [ISL[0], 8, ISL[2]], ext = 30, lv = look(add3(C0, mul3(key, 70)), mul3(key, -1), Math.abs(key[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]), lp = new Float32Array([1 / ext, 0, 0, 0, 0, 1 / ext, 0, 0, 0, 0, -1 / 65, 0, 0, 0, -70 / 65, 1]), SM = mul(lp, lv);
    const list = objects(swell, night);
    gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowF); gl.viewport(0, 0, SHN, SHN); gl.clear(gl.DEPTH_BUFFER_BIT);
    if (Math.max(...keyC) > 0.004) { use(P.depth); set({ uVP: SM }); draw(list, 'shadow'); }

    const sky = { uZen: zen, uMid: mid, uHor: hor, uGlow: mul3(glow, open * 0.8 + 0.2), uSun: s.sun, uSunC: mul3(sunCol.some((x) => x > 0) ? sunCol : sunC, 1), uMoon: s.moon, uMoonC: moonC, uMoonV: s.mshow, uFogC: fogC, uCover: now.cover * (now.cover > 0.5 ? 1 : 0.4), uHaze: hazeK, uNight: night, uT: T % 3600, uAur: W.aurora * night * (1 - now.cover * 0.8) * (1 - now.fog) };
    const beacon = !!M.lamp, lamp = lift(M.lamp || [0, 9, 0], ISL), pier = lift(M.pier, ISL), cabin = lift(M.cabin, ISL), ang = T * 0.42 + beamStart;
    const face = [0, Math.PI].reduce((m, k) => Math.max(m, Math.cos(ang + k - Math.atan2(eye[0] - lamp[0], eye[2] - lamp[2]))), 0);
    const vox = { ...sky, uKey: key, uKeyC: keyC, uAmbU: mul3(mix3(ambU, Array(3).fill(lum(ambU)), gray * 0.8), mix(1.05, 0.95, gray)), uAmbD: mul3(ambD, 0.75), uPier: pier, uCabin: cabin, uPierI: lampOn, uSnowCap: clamp(now.snow * 1.2 + step(1, -6, now.temp) * 0.75, 0, 1), uTempT: warm, uBeam: 9 * Math.pow(face, 24) * night, uSM: SM, uShadow: 2 };

    /* 물에 비칠 모습 */
    gl.bindFramebuffer(gl.FRAMEBUFFER, v.refl.f); gl.viewport(0, 0, v.refl.w, v.refl.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    use(P.vox); bind(2, shadowTex); set({ ...vox, uVP: VPR, uEye: [eye[0], -eye[1], eye[2]], uMirror: 1 }); draw(list);
    /* 바다 칸 계산 */
    gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, v.cell.f); gl.viewport(0, 0, v.cell.w, v.cell.h); use(P.cell); bind(0, v.refl.tex[0]); bind(1, shoreTex); gl.bindVertexArray(none);
    set({ ...sky, uW: waveU, uPh: phase, uSwell: swell, uS0: v.s0, uD0: v.near, uGrid: [v.cols, v.rows], uEye: eye, uDeep: deep, uShal: shal, uKeyC: add3(keyC, mul3(ambU, 0.5)), uLamp: lamp, uPier: pier, uBoat: world.boat, uLampI: beacon * night * (0.5 + 1.8 * Math.pow(face, 10)), uPierI: lampOn, uBoatI: W.fishing ? lampOn : 0, uVP: VP, uRef: 0, uShore: 1, uShoreR: [M.shore.x0, M.shore.z0, M.shore.sx, M.shore.sz], uIsl: [ISL[0], ISL[2]], uRain: now.rain, uSnow: now.snow, uIce: step(0.5, -5, now.temp) });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    /* 본 화면 */
    gl.bindFramebuffer(gl.FRAMEBUFFER, v.msaa ? v.msaa.f : v.main.f); gl.viewport(0, 0, v.w, v.h); gl.clear(gl.DEPTH_BUFFER_BIT);
    use(P.sky); set({ ...sky, uCam: cam3, uTan: [v.tan * v.asp * W.mirror, v.tan], uStrat: step(0.35, 0.95, now.cover) * (1 - now.fog * 0.6), uDrift: T * (1.5 + now.wind * 0.35), uPhase: s.mphase, uFlip: (world.place.lat < 0 ? -1 : 1) * W.mirror, uStars: night * (1 - step(0.25, 0.8, now.cover)) * (1 - moonUp * 0.45) * (1 - now.fog) }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    use(P.vox); bind(2, shadowTex); set({ ...vox, uVP: VP, uEye: eye, uMirror: 0 }); draw(list);
    use(P.sea); bind(0, v.cell.tex[0]); bind(1, v.cell.tex[1]); gl.bindVertexArray(none); set({ uVP: VP, uS0: v.s0, uD0: v.near, uGrid: [v.cols, v.rows], uCol: 0, uHgt: 1 }); gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, v.cols * v.rows * v.bands);
    gl.enable(gl.BLEND); gl.depthMask(false);
    if (beacon && night > 0.01) { gl.blendFunc(gl.ONE, gl.ONE); use(P.beam); set({ uVP: VP, uLamp: lamp, uEye: eye, uAng: ang, uI: night * (0.1 + now.fog * 0.16 + (now.rain + now.snow) * 0.08) }); gl.drawArrays(gl.TRIANGLES, 0, 12); }
    [[1, now.rain, 2600], [0, now.snow, 1500]].forEach(([rainy, k, n]) => { if (k < 0.03) return; gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); use(P.fall); const c = add3(mul3(hor, rainy ? 0.75 : 0.9), rainy ? [0.02, 0.022, 0.026] : add3(mul3(ambU, 0.35), [0.03, 0.033, 0.04])); set({ uVP: VP, uT: T % 3600, uRainy: rainy, uWind: clamp(now.wind, 0, 8), uEye: eye, uC: [...c, (rainy ? 0.34 : 0.92) * Math.min(1, k * 2)] }); gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, Math.round(n * k)); });
    finish(v, night, TIER[tier].bloom, st.intro);
  }

  run({ tiers: TIER.length, open, render, info: () => ({ w: view && view.w, h: view && view.h, cells: view && view.cols * view.rows * view.bands }) });
})();
