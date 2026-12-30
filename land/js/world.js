// 실제 같은 풍경: 땅을 한 번 빚어 두고, 해와 구름과 카메라만 매 순간 다시 그립니다.
(() => {
  'use strict';
  if (!window.SeaEngine) return;
  const { LandShaders: S, LandPlaces: PLACES, LandIsles: Isles, LandBuilds: Builds } = window;
  const E = window.SeaEngine, { canvas, gl, calm, clamp, mix, step, mix3, mul3, add3, mul, look, norm, cross, program, use, set, bind, texture, target, none, SHN, shadowTex, shadowF, goal, now, world, pointer, solar, grade, finish, screen, fit: sized, run } = E;
  const list = PLACES[document.body.dataset.world];

  /* ---- 준비 ---- */
  const phone = matchMedia('(pointer: coarse)').matches, N = phone ? 1024 : 2048, deep = !!gl.getExtension('EXT_color_buffer_float');
  const fit = (s) => (N === 2048 ? s : s.replaceAll('/2048.', `/${N}.`).replaceAll('ivec2(2047)', `ivec2(${N - 1})`));
  const P = {}, need = (k, v, f) => (P[k] = P[k] || program(fit(v), fit(f)));
  const quad = (k, f) => need(k, S.quadV, f), bind3 = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_3D, t); };
  const tri = () => { gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const plain = () => { gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(true); };
  function sheet(w, h, fmt, filter, type = gl.HALF_FLOAT, mip = false) {
    const t = texture(w, h, fmt, filter, null, [gl.RGBA, type]), f = gl.createFramebuffer(); if (mip) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return { t, f, w, h, free() { gl.deleteTexture(t); gl.deleteFramebuffer(f); } };
  }
  // 깊이만 담는 판: 건물 사이의 그늘을 잴 때 읽습니다
  function deepOf(w, h) {
    const t = gl.createTexture(), f = gl.createFramebuffer(); bind(0, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST)); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); return { t, f, free() { gl.deleteTexture(t); gl.deleteFramebuffer(f); } };
  }
  const into = (s) => { gl.bindFramebuffer(gl.FRAMEBUFFER, s.f); gl.viewport(0, 0, s.w, s.h); };

  const tex3 = (() => {
    const n = 64, t = gl.createTexture(), f = gl.createFramebuffer(); bind3(0, t);
    gl.texStorage3D(gl.TEXTURE_3D, 5, gl.RGBA8, n, n, n);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_3D, k, v));
    plain(); use(quad('noise', S.noiseF)); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, n, n); gl.activeTexture(gl.TEXTURE7);
    for (let z = 0; z < n; z++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, z); set({ uZ: (z + 0.5) / n }); tri(); }
    bind3(0, t); gl.generateMipmap(gl.TEXTURE_3D); gl.bindTexture(gl.TEXTURE_3D, null); gl.deleteFramebuffer(f); return t;
  })();

  /* ---- 땅 빚기 ---- */
  let W = null, K = null, land = null, view = null, isles = null, mapU = null, pose = null, shape = null;
  const asp = E.aspect, tanOf = (a) => Math.tan((a > 1.2 ? 40 : mix(56, 40, clamp((a - 0.45) / 0.75, 0, 1))) * Math.PI / 360);
  function bake() {
    if (land) land.all.forEach((x) => x.free());
    const a = clamp(asp(), 0.45, 3.6), k = tanOf(a) * a * 1.12 + 0.16, [r0, far, zo] = K.map || [420, 30000, 520]; mapU = [r0, Math.log(far / r0), k, zo];
    const raw = sheet(N, N, deep ? gl.RGBA32F : gl.RGBA16F, gl.NEAREST, deep ? gl.FLOAT : gl.HALF_FLOAT), H = sheet(N, N, deep ? gl.RGBA32F : gl.RGBA16F, gl.NEAREST, deep ? gl.FLOAT : gl.HALF_FLOAT), low = sheet(N / 2, N / 2, gl.RGBA16F, gl.LINEAR), nrm = sheet(N, N, gl.RGBA16F, gl.LINEAR, gl.HALF_FLOAT, true), sha = sheet(N / 2, N / 2, gl.RGBA16F, gl.LINEAR);
    plain(); const u = { uMap: mapU, uSeed: W.at, uShape: W.shape, uLake: K.lake, uKind: K.ground, uWood: K.wood, uNear: K.trees ? K.trees.R : 0, ...shape };
    into(raw); use(K.views ? quad('heightK', S.placeF) : quad('height', S.heightF)); set(u); tri();
    into(H); use(K.views ? quad('coverK', S.coverK) : quad('cover', S.coverF)); bind(0, raw.t); set({ ...u, uH: 0 }); tri();
    into(low); use(quad('copy', S.copyF)); bind(0, H.t); set({ uA: 0 }); tri();
    into(nrm); use(quad('normal', S.normalF)); bind(0, H.t); bind(1, low.t); set({ ...u, uH: 0, uLow: 1 }); tri(); bind(0, nrm.t); gl.generateMipmap(gl.TEXTURE_2D);
    raw.free(); tiles = new Map(); land = { H, low, nrm, sha, all: [H, low, nrm, sha], lit: null, k };
  }
  // 이미 빚은 땅에서 한 점의 높이를 읽습니다 (장소 좌표)
  let tiles = new Map();
  function ground(x, z, ch = 0) {
    const [c, s, dist] = pose.p, a = x - pose.c[0], b = z - pose.c[1], X = c * a + s * b, Z = -s * a + c * b - dist, r = mapU[3] - Z, u = X / (2 * mapU[2] * r) + 0.5, v = Math.log(r / mapU[0]) / mapU[1];
    if (u <= 0 || u >= 1 || v <= 0 || v >= 1) return 0;
    const px = Math.floor(u * N), py = Math.floor(v * N), tx = px >> 6, ty = py >> 6, key = ty * 64 + tx; let t = tiles.get(key);
    if (!t) { t = new Float32Array(16384); gl.bindFramebuffer(gl.FRAMEBUFFER, land.H.f); gl.readPixels(tx * 64, ty * 64, 64, 64, gl.RGBA, gl.FLOAT, t); tiles.set(key, t); }
    return t[((py & 63) * 64 + (px & 63)) * 4 + ch];
  }
  const grids = {};
  function grid(z) {
    if (grids[z]) return grids[z];
    const n = Math.floor((N - 1) / z) + 1, idx = new Uint32Array((n - 1) * (n * 2 + 1)); let p = 0;
    for (let y = 0; y < n - 1; y++) { for (let x = 0; x < n; x++) { idx[p++] = y * n + x; idx[p++] = (y + 1) * n + x; } idx[p++] = 0xffffffff; }
    const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
    return (grids[z] = { vao, n, count: idx.length, z });
  }

  function open(seed) {
    K = list[(seed % 64) % list.length]; const h = (n) => { const s = Math.sin((seed % 99991) * 12.9898 + n * 78.233) * 43758.5453; return s - Math.floor(s); };
    W = { at: [Math.floor(h(1) * 9000), Math.floor(h(2) * 9000)], shape: [h(3) * 6.28, h(4) * 6.28, h(5), h(6)], mirror: 1, seed, h, dusk: mix3([0.94, 0.95, 1.08], [1.08, 0.98, 0.92], h(7)), aurora: h(8) < 0.4 ? 0.6 + h(9) * 0.6 : 0, label: K.label, kind: K.id, leaf: h(10) };
    // 실제 장소는 땅이 늘 같고, 보는 자리와 계절만 달라집니다
    pose = shape = null; W.warm = null;
    if (K.views) { const pick = K.views[Math.floor(h(11) * K.views.length)], back = pick.dist && asp() < 0.8 ? 1.6 : 1, low = K.base || 0, // 세로 화면에서는 물러나서 다 담습니다
        o = { ...pick, dist: pick.dist * back, eye: low + (pick.eye - low) * back }, g = o.ang * Math.PI / 180, c = o.c || [0, 0]; W.at = K.at; W.warm = K.warm[0] + K.warm[1] * h(12); W.aurora = 0; pose = { ...o, p: [Math.cos(g), Math.sin(g), o.dist, g], c }; shape = { uPose: pose.p, uCenter: c, uHill: [...(K.hills || []).flat(), ...Array(56).fill(0)].slice(0, 56), ...(K.form ? { uForm: [...K.form.flatMap(([a, b, c2, d, r1, r2, t, lawn = 0]) => [a, b, c2, d, r1, r2, t, lawn]), ...Array(256).fill(0)].slice(0, 256) } : {}), uLook: K.look || [0, 1e5, 0, 0], uSea: K.sea || [0.03, 0.05, 0.048], uShoal: K.shoal || [0.05, 0.08, 0.07], uSurf: K.surf || 0, uPave: K.pave || [0, 0, 0, 0], uTurn: K.turn || 0 }; }
    bake(); if (isles) { isles.free(); isles = null; } if (K.isles && Isles) isles = Isles.open(K, W, { need, tex3, bind3, phone });
    if ((K.builds || K.trees) && Builds) isles = Builds.open(K, W, { need, phone, pose, tan: land.k, ground });
    if (view) view.fresh = true; return W;
  }

  /* ---- 화면 크기와 품질 ---- */
  const TIER = [{ px: 3.4e6, z: 2, fog: 2, steps: 44 }, { px: 1.9e6, z: 2, fog: 2.4, steps: 36 }, { px: 1.1e6, z: 3, fog: 3, steps: 28 }, { px: 0.62e6, z: 4, fog: 3.6, steps: 22 }];
  function resize(tier) {
    const q = TIER[tier], [w, h] = sized(q.px); if (!w) return;
    if (view && view.w === w && view.h === h && view.tier === tier) return;
    if (view) view.all.forEach((t) => t.free());
    canvas.width = w; canvas.height = h; const scr = screen(w, h), scene = target(w, h, { depth: !scr.msaa }), thin = q.fog * (K && K.town ? 1.35 : 1), fw = Math.ceil(w / thin), fh = Math.ceil(h / thin), // 도시는 구름이 적어 조금 성기게 그립니다
      fogs = [0, 1, 2].map(() => target(fw, fh, { count: 2 })), deep3 = deepOf(w, h), aos = [0, 1].map(() => target(w >> 1, h >> 1)), mir = target(w >> 1, h >> 1);
    view = { ...scr, tier, scene, fogs, deep3, aos, mir, tan: tanOf(scr.asp), all: [...scr.all, scene, ...fogs, deep3, ...aos, mir], fresh: true, frame: 0, past: 0 };
    if (land && tanOf(scr.asp) * scr.asp * 1.1 + 0.05 > land.k) bake();
  }

  let windT = 0, oldVP = null;
  function render(dt, st) {
    resize(st.tier); if (!view) return;
    const v = view, q = TIER[st.tier], T = st.T, ease = 1 - Math.exp(-dt / 1.6); for (const k in goal) now[k] = mix(now[k], goal[k], ease);
    windT += dt * (5 + now.wind * 2.2); v.frame++;
    const wide = clamp((v.asp - 0.45) / 0.75, 0, 1), s = solar(wide, K.views && [-124, 27]), L = grade(s, W.dusk), { sunC, sunCol, ambD, gray, night, moonUp, lum, open: clear, lampOn } = L, starry = L.moonKey && !K.town ? 1 - moonUp : 0, key = starry ? norm(add3(mul3(L.key, moonUp), mul3([-0.62, 0.52, 0.30], starry))) : L.key,  sk = K.sky || {}, shine = 1 + night * ((K.moonlit || 0) * 0.9 + (K.town || K.isles ? 0 : 1.5)), // 자연의 밤은 달빛에 산과 물이 보일 만큼 밝힙니다
      tint = (c, t) => { const l = lum(c), k = sk.hue && t !== sk.key && t !== sk.glow ? sk.amount * (1 - night * 0.5) : 0; return (t ? c.map((x, i) => x * t[i]) : c).map((x, i) => (k ? mix(x, l * sk.hue[i], k) : x) * (t ? mix(1, shine, 0.35) : 1)); };
    const zen = tint(L.zen, sk.zen), mid = tint(L.mid, sk.mid), hor = tint(L.hor, sk.hor), glow = tint(L.glow, sk.glow), fogC = tint(L.fogC, sk.hor), keyC = tint(starry ? L.keyC.map((x, i) => Math.max(x, [0.040, 0.062, 0.112][i] * starry * (1 - gray * 0.7))) : L.keyC, sk.key), // 달이 없는 밤에도 별빛에 산의 굴곡이 드러납니다
      ambU = tint(L.ambU, sk.mid), warm = W.warm === null ? clamp((now.temp - 2) / 24, 0, 1) : W.warm;

    /* 카메라: 아주 천천히 옆으로 흐릅니다 */
    pointer.sx = mix(pointer.sx, pointer.x, 1 - Math.exp(-dt / 0.9)); pointer.sy = mix(pointer.sy, pointer.y, 1 - Math.exp(-dt / 0.9));
    const SW = (pose && pose.sway) || K.sway || 1, a = T / 150, sway = (0.45 + 0.55 * wide) * SW, top = pose ? pose.eye : K.eye, eye = [Math.sin(a) * 130 * sway + pointer.sx * 14, top + Math.sin(T * 0.045) * 14 * SW, (Math.cos(a * 0.7) * 60 - 60) * SW], yaw = -Math.sin(a) * 0.028 + pointer.sx * 0.012, pit = (pose ? pose.pitch : K.pitch) + (1 - wide) * (K.tall || 0) - pointer.sy * 0.008, f = [Math.sin(yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)];
    const nz = K.near || 30, fz = 42000, V0 = look(eye, f, [0, 1, 0]), VP = mul(new Float32Array([1 / (v.tan * v.asp), 0, 0, 0, 0, 1 / v.tan, 0, 0, 0, 0, -(fz + nz) / (fz - nz), -1, 0, 0, (-2 * fz * nz) / (fz - nz), 0]), V0), cam3 = new Float32Array([V0[0], V0[4], V0[8], V0[1], V0[5], V0[9], V0[2], V0[6], V0[10]]);

    /* 모든 셰이더가 함께 쓰는 값 */
    const base = { uMap: mapU, uSeed: W.at, uShape: W.shape, uLake: K.lake, uKind: K.ground, ...shape, uT: T % 7200, uEye: eye, uKey: key, uKeyC: mul3(keyC, (K.sunny || 1.65) * shine), uAmbU: mul3(mix3(ambU, Array(3).fill(lum(ambU)), gray * 0.8), 0.78 * shine), uAmbD: mul3(ambD, 0.7 * shine),
      uZen: zen, uMid: mid, uHor: hor, uGlow: mul3(glow, clear * 0.8 + 0.2), uSun: s.sun, uSunC: sunCol.some((x) => x > 0) ? sunCol : sunC, uMoon: s.moon, uMoonC: L.moonC, uMoonV: s.mshow, uFogC: fogC, uCover: now.cover, uNight: night, uAur: W.aurora * night * (1 - now.cover * 0.8) * (1 - now.fog),
      uHaze: 0.000052 * (K.haze || 1) * (1 + now.fog * 2.6 + now.rain * 1.7 + now.snow * 2.2 + gray * 0.5), uAir: 1, uAirC: mix3([1, 1, 1], [0.86, 0.95, 1.1], clear * (1 - night)), uSnow: clamp(now.snow * 1.1 + (K.sand ? 0 : step(3, -7, now.temp) * 0.6), 0, 1), uWarm: warm, uWet: now.rain, uLit: Math.max(night, K.town ? step(10, -2, s.alt) : step(4, -4, s.alt)) * (K.glow || 0) * (K.town ? 1.25 : 1), uWind: now.wind, uLeaf: K.leaf ? step(0.62, 0.7, W.leaf) : 0, uIsles: isles ? 1 : 0, uFrost: step(-3, -10, now.temp), uPark: K.wild ? 0 : 1, uMirror: K.town && st.tier < 3 ? 1 : 0 };
    base.uTown = mul3([1, 0.60, 0.33], base.uLit * (K.town || 0) * (1 + now.cover * 0.5 + now.fog * 0.6)); // 도시가 밤하늘에 내는 빛

    /* 산 그림자는 해가 움직인 만큼만 다시 계산합니다 */
    plain(); if (!land.lit || Math.hypot(...land.lit.map((x, i) => x - key[i])) > 0.0025) { into(land.sha); use(quad('shade', S.shadeF)); bind(0, land.low.t); set({ ...base, uLow: 0 }); tri(); land.lit = key.slice(); }
    const extra = isles ? isles.shadow(base, key, eye) : null, all = { ...base, ...(extra || { uSM: VP }), uTex: 7, uH: 0, uNrm: 1, uSha: 2, uLow: 3, uShadow: 4 };
    const maps = () => { bind(0, land.H.t); bind(1, land.nrm.t); bind(2, land.sha.t); bind(3, land.low.t); bind(4, shadowTex); bind3(7, tex3); };

    gl.bindFramebuffer(gl.FRAMEBUFFER, v.msaa ? v.msaa.f : v.scene.f); gl.viewport(0, 0, v.w, v.h); gl.clear(gl.DEPTH_BUFFER_BIT); maps();
    const pl = K.planet && K.planet(W);
    use(quad('sky', S.skyF)); set({ ...all, uCam: cam3, uTan: [v.tan * v.asp, v.tan], uPhase: s.mphase, uFlip: world.place.lat < 0 ? -1 : 1, uStars: night * (1 - step(0.25, 0.85, now.cover)) * (1 - moonUp * 0.35) * (1 - now.fog), uDrift: windT * 0.5, uHigh: W.shape[2], uPlanet: pl ? [...norm(pl.dir), pl.size] : [0, 1, 0, 0], uTintP: pl ? pl.tint : [1, 1, 1], uRing: pl && pl.ring ? 1 : 0 }); tri();
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    if (isles) { isles.draw(all, VP, eye); maps(); }
    const g = grid(q.z); if (K.ground !== 5) { const key3 = K.views ? 'landK' : 'land'; use(need(key3, S.landV, S[K.views ? 'landK' : 'landF'])); set({ ...all, uVP: VP }); gl.uniform3i(P[key3].u.uGrid.at, g.n, g.n, g.z); gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLE_STRIP, g.count, gl.UNSIGNED_INT, 0); }
    /* 새들 */
    if (K.birds && night < 0.75 && now.rain < 0.4 && now.snow < 0.4) { const [n, span, R, fea] = K.birds; use(need('bird', S.birdV, S.birdF)); gl.bindVertexArray(none); [0, 1].forEach((i) => { set({ ...all, uVP: VP, uT: T % 7200 + i * 300, uSpan: span, uR: R * (1 + i * 0.7), uFeather: fea, uC: K.isles ? [(W.h(41) > 0.5 ? -1 : 1) * R * (0.5 + 0.8 * wide), top - 30 + i * 480, -R * (3.1 + i * 6)] : [(i ? -1 : 1) * (W.h(20) > 0.5 ? 1 : -1) * R * 1.5 * (0.4 + 0.6 * wide), top - 60 * Math.min(1, R / 170) + i * R * 0.6, -R * (4.4 + i * 5)] }); // 떠 있는 섬에서는 섬을 피해 납니다
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 24, n - i * 2); }); }
    if (isles) isles.veil(all, VP, eye, T);
    plain(); const from = v.msaa ? v.msaa.f : v.scene.f, copy = (to, bit) => { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to); gl.blitFramebuffer(0, 0, v.w, v.h, 0, 0, v.w, v.h, bit, gl.NEAREST); }; if (v.msaa) copy(v.scene.f, gl.COLOR_BUFFER_BIT);
    /* 건물 사이, 바위 틈의 그늘 */
    const shady = st.tier < 3; if (shady) {
      copy(v.deep3.f, gl.DEPTH_BUFFER_BIT); const [a, b] = v.aos, tan2 = [v.tan * v.asp, v.tan]; into(a); use(quad('ao', S.aoF)); bind(0, v.deep3.t); set({ uZ: 0, uTan: tan2, uNF: [nz, fz], uRad: K.shade || [10, 0.02] }); tri();
      use(quad('aoB', S.aoB)); into(b); bind(0, a.tex[0]); set({ uA: 0, uD: [1 / a.w, 0] }); tri(); into(a); bind(0, b.tex[0]); set({ uA: 0, uD: [0, 1 / a.h] }); tri();
      if (base.uMirror) { into(v.mir); use(quad('mir', S.mirF)); bind(0, v.deep3.t); bind(1, v.scene.tex[0]); bind3(7, tex3); set({ ...base, uZ: 0, uScene: 1, uTex: 7, uCam: cam3, uTan: tan2, uNF: [nz, fz], uTall: mix(0.06, 0.10, night) + now.wind * 0.004, uGain: mix(1, 2.1, night), uRays: [6, 5, 4][st.tier] }); tri(); }
    }

    /* 구름 */
    const c = K.cloud, thick = clamp(now.fog * 1 + now.rain * 0.35 + now.snow * 0.3, 0, 1), rounds = calm.matches ? 10 : st.still ? (dt < 0.001 ? 8 : 2) : 1; let here;
    // 움직임을 줄인 화면은 10초에 한 장이라, 구름의 거친 알갱이를 그 자리에서 여러 번 겹쳐 고릅니다.
    for (let i = 0; i < rounds; i++) { here = v.fogs[v.frame & 1]; const past = v.fogs[(v.frame + 1) & 1]; into(here); use(quad('fog', S.fogF)); bind(0, v.scene.tex[0]); bind(1, past.tex[0]); bind(2, past.tex[1]); bind(3, land.low.t); bind3(7, tex3);
    set({ ...base, uScene: 0, uPast: 1, uPastD: 2, uLow: 3, uTex: 7, uCam: cam3, uTan: [v.tan * v.asp, v.tan], uSlab: [c.lo, c.hi + thick * (c.rise || 160) + Math.sin(T * 0.013) * 14, c.soft, 0], uSlab2: [c.thr - thick * 0.42 - now.cover * 0.05, c.den, c.den * 90, c.spread], uCloudC: c.tint || [1, 1, 1], uOldVP: oldVP || VP, uFrame: v.frame % 64, uKeep: (v.past = v.fresh || (dt < 0.001 && !i) ? 0 : Math.min(v.past + 1, 10)) / (v.past + 1), uSteps: q.steps, uWindT: windT }); tri(); v.fresh = false; oldVP = VP; if (i < rounds - 1) v.frame++; }
    { const raw = here; here = v.fogs[2]; into(here); use(quad('calm', S.calmF)); bind(0, raw.tex[0]); bind(1, raw.tex[1]); set({ uFogT: 0, uFogD: 1 }); tri(); }
    into({ f: v.main.f, w: v.w, h: v.h }); use(quad('join', S.joinF)); bind(0, v.scene.tex[0]); bind(1, here.tex[0]); bind(2, here.tex[1]); bind(3, v.aos[0].tex[0]); bind(5, v.mir.tex[0]); bind(6, v.deep3.t); set({ uScene: 0, uFogT: 1, uFogD: 2, uAO: 3, uMir: 5, uMirror: base.uMirror, uLake: K.lake, uEye: eye, uCam: cam3, uTan: [v.tan * v.asp, v.tan], uZ: 6, uNF: [nz, fz], uShadeK: [shady ? mix(1, 0.6, night) : 0, 9000] }); tri();

    /* 비, 눈, 빛 알갱이 */
    gl.enable(gl.BLEND); const dv = need('drop', S.dropV, S.dropF), near = mul(new Float32Array([1 / (v.tan * v.asp), 0, 0, 0, 0, 1 / v.tan, 0, 0, 0, 0, -1.02, -1, 0, 0, -2.02, 0]), V0), sky0 = lum(hor), drops = (mode, n, col) => { use(dv); gl.bindVertexArray(none); set({ uVP: near, uEye: eye, uRight: [V0[0], V0[4], V0[8]], uUp: [V0[1], V0[5], V0[9]], uT: T % 3600, uWind: clamp(now.wind, 0, 8), uMode: mode, uAsp: v.asp, uC: col }); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, Math.round(n)); };
    if (now.rain > 0.03) { gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); drops(1, 3400 * now.rain, [...add3(mul3(hor, 0.8), [0.03, 0.032, 0.036]), 0.30]); }
    if (now.snow > 0.03) { gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); drops(0, 2600 * now.snow, [...add3(mul3(hor, 0.95), [0.05 + sky0 * 0.2, 0.055 + sky0 * 0.2, 0.06 + sky0 * 0.2]), 0.9]); }
    if (K.motes && base.uLit > 0.02 && now.rain < 0.5) { gl.blendFunc(gl.SRC_ALPHA, gl.ONE); drops(2, 260, [...K.motes, base.uLit]); }
    finish({ ...v, msaa: null }, night, st.tier < 3 ? (K.town ? 1 + 0.35 * night : 1) : 0, st.intro, K.town ? mix(0.42, 0.12, night) : 0);
  }
  run({ tiers: TIER.length, open, render, info: () => ({ w: view && view.w, h: view && view.h, kind: K && K.id }) });
  window.Sea.kinds = list.map((k) => k.id);
})();
