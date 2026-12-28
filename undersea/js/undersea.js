// 바닷속 배경: 산호초, 해초 숲, 고래의 바다, 해파리.
// 수면의 물결이 햇빛을 모으고 흩어서 바닥의 빛 그물과 물속 빛줄기를 함께 만듭니다. 빛은 지금의 해와 달을 따릅니다.
(() => {
  'use strict';
  const { SeaEngine: E, UnderShaders: SH, UnderKit: K } = window; if (!E) return;
  const { gl, canvas, calm, clamp, mix, step, mix3, mul3, add3, lin, mul, look, norm, cross, program, use, set, bind, texture, target, none, world, SHN, shadowTex, shadowF, solar, grade, finish, screen, fit, run } = E;
  const { rng, fbm, noise } = K, { sin, cos, tan, min, max, abs, sqrt, hypot, floor, asin, exp } = Math, R = Math.PI / 180, TAU = Math.PI * 2, small = matchMedia('(pointer: coarse)').matches;
  const progs = {}, prog = (n, vs = 'quadV', fs = n + 'F') => progs[n] || (progs[n] = program(SH[vs], SH[fs])), tri = () => { gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const plain = () => { gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(true); };
  const repeat = () => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); }, mips = () => { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); };

  /* ---- 무늬 그림: 잡음 상자, 부채산호의 그물, 뇌산호의 미로 ---- */
  const cube = gl.createTexture(); { const r = rng(20261229), d = new Uint8Array(32 ** 3 * 4); for (let i = 0; i < d.length; i++) d[i] = r() * 256; gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_3D, cube); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 32, 32, 32, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_3D, k, v)); }
  let laceT = null, mazeT = null;
  function patterns() {
    if (laceT) return; laceT = gl.createTexture(); bind(0, laceT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, K.lace(small ? 256 : 512)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); mips();
    const n = 192, a = [0, 1].map(() => target(n, n, { filter: gl.NEAREST })); plain(); gl.viewport(0, 0, n, n); use(prog('maze')); for (let i = 0; i <= 1400; i++) { gl.bindFramebuffer(gl.FRAMEBUFFER, a[i & 1].f); bind(0, a[1 - (i & 1)].tex[0]); set({ uA: 0, uInit: i ? 0 : 1 }); tri(); if (i % 100 === 0) gl.flush(); }
    const o = target(n, n); gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); use(prog('mazeOut')); bind(0, a[0].tex[0]); set({ uA: 0 }); tri(); mazeT = o.tex[0]; bind(0, mazeT); repeat(); mips(); gl.deleteFramebuffer(o.f); a.forEach((t) => t.free());
  }

  /* ---- 수면의 물결과 빛 그물 ---- */
  const WN = SH.WAVES, cauN = small ? 384 : 640, cau = target(cauN, cauN); bind(0, cau.tex[0]); repeat();
  function waves(tile, rough, seed) { const r = rng(seed), w = new Float32Array(WN * 4); for (let i = 0; i < WN; i++) { const m = 1.6 + 13 * (i / (WN - 1)) ** 1.35, a = r() * TAU; let x = Math.round(cos(a) * m), y = Math.round(sin(a) * m); if (!x && !y) x = 1; const kk = hypot(x, y) * TAU / tile, amp = rough * 0.052 * (tile / 12) / (hypot(x, y) ** 1.75); w.set([x * TAU / tile, y * TAU / tile, amp, sqrt(9.8 * kk) * 0.62], i * 4); } return w; }
  function ripple(sc, T) {
    const n = small ? 120 : 200; gl.bindFramebuffer(gl.FRAMEBUFFER, cau.f); gl.viewport(0, 0, cauN, cauN); plain(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); use(prog('cau', 'cauV')); set({ uW: sc.wave, uT: T, uGrid: n, uTile: sc.tile, uFocus: sc.focus }); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, n * n * 6); gl.disable(gl.BLEND); bind(0, cau.tex[0]); mips();
  }

  /* ---- 모형을 그래픽 카드에 올리기 ---- */
  const FL = gl.FLOAT, meshes = {};
  const attach = (stride, list) => list.forEach(([i, n, off]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, FL, false, stride, off); });
  function load(m) { const v = gl.createBuffer(), x = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, x); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.x, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null); return { v, x, n: m.x.length }; }
  const mesh = (key, make) => meshes[key] || (meshes[key] = load(make()));
  const single = (m) => { if (m.vao) return m; m.vao = gl.createVertexArray(); gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.v); attach(56, [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 4, 40]]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.x); gl.bindVertexArray(null); return m; };
  // 같은 모형을 여러 자리에: 자리마다 [x y z 크기, 돌림 4, 색 3 씨앗]
  function crowd(m, data, live = false) {
    const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.v); attach(56, [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 4, 40]]); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, live ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); attach(48, [[4, 4, 0], [5, 4, 16], [6, 4, 32]]); [4, 5, 6].forEach((i) => gl.vertexAttribDivisor(i, 1)); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.x); gl.bindVertexArray(null);
    const c = { n: data.length / 12, tris: m.n / 3, data, draw(part = 1) { if (!c.n) return; gl.bindVertexArray(vao); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, Math.ceil(c.n * part)); }, push() { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); }, free() { gl.deleteVertexArray(vao); gl.deleteBuffer(b); } }; return c;
  }
  const quat = (yaw, n = [0, 1, 0]) => { // 위쪽을 n 으로 눕힌 뒤 제자리에서 돌립니다
    const h = [n[2], 0, -n[0]], w = 1 + n[1], l = hypot(h[0], h[2], w) || 1, a = [h[0] / l, 0, h[2] / l, w / l], s = sin(yaw / 2), c = cos(yaw / 2); return [a[0] * c - a[2] * s, a[3] * s, a[2] * c + a[0] * s, a[3] * c]; };

  /* ---- 땅 ---- 부채꼴로 펼친 그물. 가까울수록 촘촘합니다 */
  function ground(H, rocky, reach = 60, side = 1.25) {
    const nz = small ? 150 : 230, nx = small ? 130 : 210, P = new Float32Array((nz + 1) * (nx + 1) * 8), X = new Uint32Array(nz * nx * 6); let q = 0;
    for (let i = 0; i <= nz; i++) { const d = 0.5 + reach * (i / nz) ** 2.1; for (let j = 0; j <= nx; j++) { const a = (j / nx * 2 - 1) * side, x = sin(a) * d, z = 3.2 - cos(a) * d, e = 0.04 + d * 0.006, h = H(x, z), hx = (H(x + e, z) - H(x - e, z)) / (2 * e), hz = (H(x, z + e) - H(x, z - e)) / (2 * e), n = norm([-hx, 1, -hz]), g = 0.55, av = (H(x + g, z) + H(x - g, z) + H(x, z + g) + H(x, z - g)) / 4; P.set([x, h, z, ...n, rocky(x, z, h, n), clamp(1 - (av - h) * 1.25, 0.25, 1)], q); q += 8; } }
    q = 0; for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) { const a = i * (nx + 1) + j, b = a + nx + 1; X.set([a, b, a + 1, a + 1, b, b + 1], q); q += 6; }
    const vao = gl.createVertexArray(), v = gl.createBuffer(), x = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, P, gl.STATIC_DRAW); attach(32, [[0, 3, 0], [1, 3, 12], [2, 2, 24]]); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, x); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, X, gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { draw() { gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, X.length, gl.UNSIGNED_INT, 0); }, free() { gl.deleteVertexArray(vao); gl.deleteBuffer(v); gl.deleteBuffer(x); } };
  }
  // 심기: put(종류, 자리, 크기, 돌림, 위쪽, 색). 가까운 것만 촘촘한 모형을 씁니다
  function garden(eye, near) {
    const bins = {}; return { put(kind, p, s, yaw, up, col, seed) { const d = hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]), fine = d < near * 0.62 * max(s, 0.5) ? 2 : d < near * 1.7 * max(s, 0.5) ? 1 : 0, sd = 1 + floor(seed * 3), key = `${kind}:${sd}:${fine}`; (bins[key] = bins[key] || []).push(...p, s, ...quat(yaw, up), ...col, seed); },
      done: () => Object.entries(bins).map(([key, a]) => { const [kind, sd, f] = key.split(':'); return { ...crowd(mesh(key, () => K.M[kind](+sd, +f)), new Float32Array(a)), kind, key }; }) };
  }

  /* ---- 물고기 떼 ---- 길은 시각만으로 정해지므로 같은 시각이면 늘 같은 자리에 있습니다 */
  function shoal({ kind, n, size, at, path, bend = 1, speed = 0.5, jitter = 0.15 }, r) {
    const id = ['chromis', 'tang', 'clown', 'butter', 'anthias', 'sardine', 'jack', 'damsel'].indexOf(kind), near = at ? hypot(at[0], at[1], at[2] - 3) : 9, fine = near < 9 || n < 12, m = mesh(`fish:${kind}:${fine ? 1 : 0}`, () => K.fish(kind, fine)), data = new Float32Array(n * 12), who = Array.from({ length: n }, () => ({ a: r(), b: r(), c: r(), d: r(), s: size * mix(1 - jitter, 1 + jitter, r()), e: r() })), c = crowd(m, data, true);
    return { id, bend, big: size > 0.3, draw: c.draw, free: c.free, step(T) { who.forEach((w, i) => { const p = path(w, T), q = path(w, T + 0.12), v = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = hypot(...v) || 1e-5, sp = l / 0.12; data.set([p[0], p[1], p[2], w.s, v[0] / l, clamp(v[1] / l, -0.55, 0.55), v[2] / l, w.a * 40 + T * (3.2 + min(sp / w.s, 5) * 2.6) * mix(0.9, 1.1, w.b), w.c, w.d, w.e, 0.12 * sin(T * 0.7 + w.a * 30)], i * 12); }); c.push(); } };
  }
  const wob = (w, T, k = 1) => [k * (sin(T * 0.53 + w.a * 50) + 0.6 * sin(T * 1.13 + w.b * 40)) * 0.5, k * sin(T * 0.61 + w.c * 60) * 0.35, k * cos(T * 0.47 + w.d * 50) * 0.5];
  // 산호 둘레를 맴도는 무리, 길게 흐르는 무리, 공처럼 뭉친 무리
  const mill = (c, rad, sp) => (w, T) => { const f = w.a * TAU + T * sp * mix(0.7, 1.3, w.b) * (w.d < 0.5 ? 1 : -1), q = rad[0] * mix(0.25, 1, sqrt(w.c)), o = wob(w, T, rad[0] * 0.18); return [c[0] + cos(f) * q + o[0], c[1] + (w.e - 0.5) * 2 * rad[1] + o[1] * 0.5, c[2] + sin(f) * q * (rad[2] || 1) + o[2]]; };
  const river = (c, rad, sp, long, thick, ph = 0) => (w, T) => { const f = ph + T * sp + (w.a - 0.5) * long, o = wob(w, T, thick[0] * 0.25), g = 1 + (w.b - 0.5) * thick[0] / rad[0] * 2; return [c[0] + cos(f) * rad[0] * g + o[0], c[1] + sin(f * 2 + 1) * rad[1] + (w.c - 0.5) * thick[1] * 2 * sin(Math.PI * clamp(w.a * 0.9 + 0.05, 0, 1)) + o[1], c[2] + sin(f) * rad[2] * g + (w.d - 0.5) * thick[0] + o[2]]; };
  const ball = (c, rad, sp) => (w, T) => { const u = w.a * 2 - 1, q = w.b ** 0.4, ring = sqrt(1 - u * u) * q, f = w.c * TAU + T * sp / (0.35 + ring) * mix(0.9, 1.1, w.d), br = 1 + 0.10 * sin(T * 0.31 + u * 3) + 0.08 * sin(f * 2 + T * 0.4), tilt = 0.25 * sin(T * 0.13); const x = cos(f) * ring * rad[0] * br, z = sin(f) * ring * rad[0] * br, y = u * q * rad[1] + x * tilt; return [c[0] + x + 0.8 * sin(T * 0.07), c[1] + y, c[2] + z]; };

  /* ---- 큰 동물 ---- */
  const posed = (p, f, s, roll = 0) => { // 앞(f)을 -z 로 보는 행렬
    const z = mul3(norm(f), -1), x0 = norm(cross([0, 1, 0], z)), y0 = cross(z, x0), c = cos(roll), k = sin(roll), x = add3(mul3(x0, c), mul3(y0, k)), y = add3(mul3(y0, c), mul3(x0, -k)); return new Float32Array([...mul3(x, s), 0, ...mul3(y, s), 0, ...mul3(z, s), 0, ...p, 1]); };
  function beast(kind, make, { size, path, beat, amp = 1, shown = () => 1 }) { return { make, size, path, beat, amp, kind, shown, m: null }; }
  function drawBeast(b, T, shadow) { const m = single(mesh(`beast:${b.kind}`, b.make)), p = b.path(T), q = b.path(T + 0.4), q2 = b.path(T + 0.8), f = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], g = [q2[0] - q[0], q2[1] - q[1], q2[2] - q[2]], bank = clamp((f[0] * g[2] - f[2] * g[0]) / (hypot(...f) ** 2 + 1e-6) * 5, -0.5, 0.5); set({ uM: posed(p, f, b.size, bank), uKind: b.kind, uBeat: b.beat(T), uAmp: b.amp, uCurl: bank * 2, uShown: b.shown(p) }); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); }

  /* ================= 장면 ================= */
  const pick = (r, a) => a[floor(r() * a.length) % a.length];
  const PINK = lin('#e08aa8'), CORALS = ['#c98a4b', '#b8742f', '#d6a65a', '#8f6bb0', '#5f7fc4', '#d77a8c', '#7f9a4a', '#c7b37a', '#b05a7c', '#4f9a94'].map(lin);

  /* 산호초: 모래 골 양옆으로 산호 언덕이 이어지고, 가운데 멀리 푸른 물이 열립니다 */
  function reef(W, r, k) {
    patterns(); const side = k % 2 ? -1 : 1, s0 = r() * 90, mounds = [[side * 2.9, -5.2, 1.7, 1.75], [side * -3.6, -7.4, 2.0, 1.9]]; for (let i = 0; i < 15; i++) { const z = -9 - i * 2.4 - r() * 2, x = (i % 2 ? 1 : -1) * mix(2.2, 9 + i * 0.6, r()); mounds.push([x, z, mix(1.1, 2.6, r()), mix(0.8, 2.6, r())]); }
    const mid = (z) => 0.9 * sin(z * 0.21 + s0) - 0.02 * z * side, hump = (x, z) => { let h = 0; for (const [mx, mz, q, top] of mounds) { const dx = x - mx, dz = z - mz, d = (dx * dx + dz * dz) / (q * q); if (d < 2.2) { const e = 1 - d / 2.2; h = max(h, top * (1 - (1 - e) ** 2.6) * (0.78 + 0.44 * noise(x * 0.9 + s0, z * 0.9))); } } return h; };
    const wall = (x, z) => { const d = abs(x - mid(z)); return step(2.4, 6.5, d) * (1.25 + 1.5 * fbm(x * 0.16 + s0, z * 0.16, 3)) + step(7, 16, d) * 1.6; };
    const H = (x, z) => -1.75 + 0.035 * z + 0.10 * noise(x * 0.4, z * 0.4 + s0) + 0.03 * sin(z * 1.7 + x * 0.5) * 0.3 + wall(x, z) + hump(x, z) + (fbm(x * 1.1 + s0, z * 1.1, 1) - 0.5) * 0.7 * clamp(wall(x, z) + hump(x, z), 0, 1), rk = (x, z) => clamp((wall(x, z) + hump(x, z)) * 1.7 - 0.12, 0, 1), up = (x, z) => norm([H(x - 0.12, z) - H(x + 0.12, z), 0.24, H(x, z - 0.12) - H(x, z + 0.12)]);
    const eye = [0, 0.15, 3], g = garden(eye, small ? 3.6 : 6.5), taken = [], free = (x, z, q) => { for (const t of taken) { const dx = x - t[0], dz = z - t[1], m = (t[2] + q) * 0.62; if (dx * dx + dz * dz < m * m) return false; } return true; };
    const plant = (kind, x, z, s, col, lean = 0.6, sink = 0.04) => { const n = up(x, z), u = norm([n[0] * lean, 1 - lean + n[1] * lean, n[2] * lean]); taken.push([x, z, s * 0.5]); g.put(kind, [x, H(x, z) - sink * s, z], s, r() * TAU, u, col, r()); };
    // 앞자리를 잡아 주는 큰 산호 몇 개
    const m0 = mounds[0], m1 = mounds[1]; plant('table', m0[0] - side * 0.35, m0[1] + 0.35, 1.5, lin('#b98a52'), 0.25); plant('brain', m0[0] - side * 1.25, m0[1] + 1.25, 1.0, lin('#a8a04e'), 0.6, 0.1); plant('stag', m1[0] + side * 0.6, m1[1] + 1.0, 1.35, lin('#6f86cc'), 0.4); plant('fan', m1[0] + side * 1.25, m1[1] + 0.5, 1.25, lin('#b33a6e'), 0.3); plant('nem', m0[0] - side * 0.75, m0[1] + 1.75, 1.25, lin('#b99a72'), 0.7); plant('finger', side * -2.15, -1.2, 0.95, lin('#c79a5e'), 0.5); plant('leaf', side * -2.75, -2.0, 0.8, lin('#a9764e'), 0.5); plant('sponge', m0[0] + side * 0.75, m0[1] + 1.1, 1.1, lin('#7e58b8'), 0.4); plant('stag', side * 2.35, -0.9, 1.0, lin('#d2a05a'), 0.4);
    const n = small ? 760 : 2100; for (let i = 0; i < n * 7 && taken.length < n; i++) {
      const fill = i > n * 2.4, d = 1.6 + (fill ? 20 : 38) * r() ** 1.25, a = (r() * 2 - 1) * 1.12, x = sin(a) * d, z = 3 - cos(a) * d, q = rk(x, z); if (q < 0.35 || hypot(x, z - 3) < 2.2) continue; const patch = noise(x * 0.55 + s0, z * 0.55, 7), tone = noise(x * 0.35, z * 0.35 + s0, 2), far = d > 16, s = (fill ? mix(0.14, 0.34, r()) : mix(0.28, 0.85, r() ** 1.6)) * (far ? 1.55 : 1); if (!free(x, z, s * 0.5)) continue;
      const t = (patch * 1.7 + r() * 0.55) % 1, kind = t < 0.26 ? 'stag' : t < 0.38 ? 'table' : t < 0.52 ? 'finger' : t < 0.63 ? 'brain' : t < 0.76 ? 'leaf' : t < 0.82 ? 'sponge' : t < 0.88 ? 'nem' : t < 0.95 ? 'fan' : 'rock', col = kind === 'rock' ? lin('#8a7a78') : mix3(CORALS[floor(tone * 23 + r() * 2.2) % CORALS.length], pick(r, CORALS), 0.25 * r()); plant(kind, x, z, kind === 'table' ? s * 1.25 : kind === 'nem' ? s * 0.8 : s, mul3(col, mix(0.8, 1.2, r())), kind === 'table' ? 0.2 : 0.6);
    }
    // 가파른 옆면: 언덕마다 둘레를 따라 촘촘히 붙입니다
    mounds.slice(0, small ? 5 : 9).forEach(([mx, mz, q], m) => { for (let i = 0; i < (small ? 70 : m < 2 ? 230 : 110); i++) { const a = r() * TAU, w = q * 1.483 * mix(0.45, 0.97, r()), x = mx + cos(a) * w, z = mz + sin(a) * w, s = mix(0.14, 0.46, r() ** 1.7), t = r(); if (rk(x, z) < 0.3 || hypot(x, z - 3) < 2 || !free(x, z, s * 0.22)) continue; const kind = t < 0.2 ? 'stag' : t < 0.36 ? 'leaf' : t < 0.52 ? 'finger' : t < 0.68 ? 'brain' : t < 0.76 ? 'nem' : t < 0.88 ? 'fan' : 'sponge'; plant(kind, x, z, s, mul3(pick(r, CORALS), mix(0.8, 1.2, r())), 0.92, 0.06); taken[taken.length - 1][2] = s * 0.28; } });
    for (let i = 0; i < 60; i++) { const z = 1.2 - r() * 16, x = mid(z) + (r() - 0.5) * 4.4; if (rk(x, z) > 0.25 || hypot(x, z - 3) < 1.6) continue; const t = r(); plant(t < 0.62 ? 'rock' : t < 0.9 ? 'stag' : 'star', x, z, t < 0.62 ? mix(0.06, 0.3, r() ** 2) : t < 0.9 ? mix(0.12, 0.3, r()) : 1, t < 0.9 ? lin('#a2978c') : lin('#c2502f'), 0.8, t < 0.62 ? 0.2 : 0.02); }
    const top = (m, y) => [m[0], H(m[0], m[1]) + y, m[1] + 0.4], nemo = [m0[0] - side * 0.75, H(m0[0] - side * 0.75, m0[1] + 1.75) + 0.42, m0[1] + 1.75];
    const fish = [{ kind: 'clown', n: 4, size: 0.115, at: nemo, path: mill(nemo, [0.26, 0.07], 0.5) }, { kind: 'chromis', n: small ? 50 : 120, size: 0.10, at: top(m0, 0.9), path: mill(top(m0, 0.95), [1.45, 0.42], 0.26) }, { kind: 'anthias', n: small ? 60 : 150, size: 0.105, at: top(m1, 0.9), path: mill(top(m1, 0.95), [1.7, 0.6], 0.24) }, { kind: 'tang', n: 7, size: 0.24, at: [side * 0.2, 0.0, -3.2], path: river([side * 0.4, -0.35, -4.6], [2.7, 0.18, 2.4], 0.16, 1.2, [0.7, 0.28], r() * 6) }, { kind: 'butter', n: 2, size: 0.21, at: [side * 1.6, 0, -2.6], path: river([side * 1.9, -0.15, -3.8], [1.2, 0.1, 1.0], -0.22, 0.5, [0.25, 0.1], 2) }, { kind: 'jack', n: small ? 26 : 60, size: 0.46, at: [0, 2.4, -13], path: river([0, 2.6, -14], [8.5, 0.5, 4.5], 0.085, 1.5, [1.7, 0.8], r() * 6) }, { kind: 'chromis', n: small ? 60 : 170, size: 0.12, at: [0, 1, -14], path: mill([side * -1.5, 0.9, -13], [4.2, 0.9], 0.16) }].map((o) => shoal(o, r));
    const tp = r() * TAU, shell = beast(1, K.turtle, { size: 1.0, beat: (T) => T * 1.35, path: (T) => { const f = tp + T * 0.055; return [cos(f) * 3.6 - side * 0.4, 0.95 + 0.35 * sin(f * 2), -6.2 + sin(f) * 3.2]; } });
    return { land: ground(H, (x, z) => rk(x, z)), props: g.done(), fish, beasts: [shell], eye, pitch: -0.05, fov: [0.60, 0.47], lift: 0.42, surf: 6.2, tile: 6.4, beam: 0.32, rough: 1, focus: 3.1, az: side * 38, px: [2.0e6, 1.3e6, 0.8e6, 0.5e6], motes: [900, 0.0028, [9, 7, 12]], ray: 0.045, flow: 0.055, bloom: 0.16, rip: 1, box: 13, mid: [0, -1, -7],
      sand: [0.44, 0.38, 0.285], rock: ['#6b5a50', '#7b5870', '#5d6a48'].map(lin), abs: [0.062, 0.020, 0.013], fog: [0.088, 0.046, 0.038], water: [[0.002, 0.10, 0.27], [0.006, 0.31, 0.62], [0.05, 0.60, 0.86], [0.30, 0.72, 0.80]] };
  }

  /* 해초 숲: 바닥에서 수면까지 자란 큰 해초 사이로 빛이 내려옵니다 */
  function kelp(W, r, k) {
    patterns(); const side = k % 2 ? -1 : 1, s0 = r() * 90, floorY = -2.6, surf = 8.2, H = (x, z) => floorY + 0.02 * z + 0.9 * (fbm(x * 0.22 + s0, z * 0.22, 5) - 0.45) + 0.55 * step(0.52, 0.75, noise(x * 0.5, z * 0.5 + s0, 3)) + 0.25 * (fbm(x * 1.3, z * 1.3 + s0, 2) - 0.5) + step(3, 9, abs(x)) * 0.5, up = (x, z) => norm([H(x - 0.12, z) - H(x + 0.12, z), 0.24, H(x, z - 0.12) - H(x, z + 0.12)]), eye = [0, 0, 3], g = garden(eye, small ? 3 : 5.5);
    const stalks = new K.Kit().ink(lin('#8a7a2c'), 10), GREEN = ['#8c8a2a', '#a08a24', '#7d8a34', '#96781e'].map(lin), spots = [[side * 2.6, -1.6], [side * -3.1, -3.2], [side * 4.4, -4.6], [side * -1.9, -7.5], [side * 1.2, -11]]; for (let i = 0; i < 400 && spots.length < (small ? 34 : 62); i++) { const z = 1 - r() * 32, x = (r() * 2 - 1) * (4 + abs(z - 3) * 0.95), gap = abs(x - side * 0.3 - 0.8 * sin(z * 0.2)); if (gap < 1.2 + abs(z) * 0.012 || spots.some((q) => hypot(q[0] - x, q[1] - z) < 1.25)) continue; spots.push([x, z]); }
    const stalk = small ? 0.62 : 1; spots.forEach(([x, z], i) => {
      const y0 = H(x, z), far = hypot(x, z - 3), many = far < 9 ? 1 : far < 18 ? 0.62 : 0.4, lean = [(r() - 0.5) * 1.5 + 0.5, 0, (r() - 0.5) * 1.5], ph = r() * 9, top = surf - 0.15, L = 26, at = (t) => { const y = mix(y0, top, min(t, 1)), over = max(t - 1, 0); return [x + lean[0] * t * t + 0.28 * sin(y * 0.9 + ph) + over * 9 * (0.8 + 0.3 * sin(ph)), y + (over > 0 ? -0.10 * sin(over * 20) : 0), z + lean[2] * t * t + 0.28 * cos(y * 0.75 + ph) + over * 5 * sin(ph)]; };
      const strands = far < 12 ? 3 : 2; for (let q = 0; q < strands; q++) { const ox = q ? 0.14 * cos(q * 2.4 + ph) : 0, oz = q ? 0.14 * sin(q * 2.4 + ph) : 0, tw = (t) => { const p = at(t), a = t * 9 + q * TAU / strands + ph; return [p[0] + ox + 0.10 * cos(a), p[1], p[2] + oz + 0.10 * sin(a)]; }, end = mix(1.05, 1.45, r()); stalks.tube(Array.from({ length: L + 1 }, (_, j) => { const t = (j / L) * end; return [tw(t), 0.0115, t, 0, 1]; }), far < 9 ? 6 : 4, false);
        const nb = floor(stalk * many * 62 * end); for (let b = 0; b < nb; b++) { const t = mix(0.10, end, (b + r()) / nb), p = tw(t), hi = step(0.75, 1.05, t), a = (b % 2 ? 0.9 : -0.9) + 0.45 + (r() - 0.5) * 1.5, tilt = mix(mix(-0.1, -0.75, r()), mix(0.05, -0.2, r()), hi), n = norm([sin(tilt) * cos(a) * -1, cos(tilt), sin(tilt) * sin(a)]); g.put('blade', p, mix(0.55, 1.05, r()) * (many < 1 ? 1.3 : 1), a, n, mul3(pick(r, GREEN), mix(0.75, 1.2, r())), r()); } }
      for (let q = 0; q < 2; q++) g.put('rock', [x + (r() - 0.5) * 0.7, H(x, z) - 0.05, z + (r() - 0.5) * 0.7], mix(0.4, 0.9, r()), r() * 6, [0, 1, 0], lin('#7a6a62'), r()); });
    for (let i = 0; i < (small ? 240 : 640); i++) { const d = 1.5 + 26 * r() ** 1.3, a = (r() * 2 - 1) * 1.1, x = sin(a) * d, z = 3 - cos(a) * d, t = r(), n = up(x, z); g.put(t < 0.3 ? 'rock' : t < 0.72 ? 'grass' : t < 0.82 ? 'leaf' : t < 0.9 ? 'finger' : t < 0.95 ? 'nem' : 'star', [x, H(x, z) - 0.03, z], t < 0.3 ? mix(0.2, 1.1, r() ** 2) : t < 0.72 ? mix(0.7, 1.7, r()) : t < 0.95 ? mix(0.2, 0.5, r()) : 1.1, r() * TAU, n, t < 0.3 ? lin('#77675f') : t < 0.72 ? pick(r, ['#7d2f34', '#8c4a2c', '#6d7a2c', '#96683a'].map(lin)) : t < 0.95 ? pick(r, ['#a3507a', '#c98a5a', '#b8b0a0'].map(lin)) : lin(pick(r, ['#c2562a', '#7c4a9a'])), r()); }
    const one = crowd(load(stalks.done()), new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 1, 1, 1, 0.3]));
    const fish = [{ kind: 'damsel', n: 5, size: 0.27, at: [0, -0.6, -2.2], path: river([side * 0.4, -0.75, -3.1], [2.0, 0.25, 1.8], 0.12, 5.2, [0.5, 0.4]) }, { kind: 'sardine', n: small ? 220 : 620, size: 0.2, at: [0, 2.4, -10], path: river([side * -0.5, 2.7, -10.5], [6.2, 0.9, 5.0], 0.13, 2.1, [1.7, 1.1], r() * 6) }, { kind: 'jack', n: 9, size: 0.42, at: [0, 0.8, -7], path: river([0, 0.7, -8], [4.5, 0.4, 4], -0.08, 1.1, [0.9, 0.5], 1) }].map((o) => shoal(o, r));
    return { land: ground(H, (x, z, h, n) => clamp(1.3 - n[1] + noise(x * 0.8, z * 0.8, 4) * 0.9, 0, 1), 46), props: [...g.done(), { ...one, kind: 'stalk' }], fish, beasts: [], eye, pitch: 0.17, fov: [0.68, 0.52], surf, tile: 8.5, beam: 0.36, rough: 1.05, focus: 4.0, az: side * 16, px: [1.9e6, 1.2e6, 0.75e6, 0.48e6], motes: [1100, 0.0030, [8, 8, 11]], ray: 0.052, rayC: [0.72, 1, 0.70], flow: 0.10, swing: 0.55, floor: floorY, tall: surf - floorY, canopy: 0.72, bloom: 0.26, rip: 0.35, box: 14, mid: [0, 1.5, -7],
      sand: [0.42, 0.40, 0.30], rock: ['#5a4c42', '#6e4450', '#4f5a34'].map(lin), abs: [0.07, 0.018, 0.03], fog: [0.115, 0.064, 0.080], water: [[0.003, 0.07, 0.085], [0.012, 0.24, 0.25], [0.12, 0.56, 0.42], [0.85, 1.0, 0.45]] };
  }

  /* 고래의 바다: 바닥이 보이지 않는 깊은 물 위쪽을 어미와 새끼가 천천히 지나갑니다 */
  function whales(W, r, k) {
    const side = k % 2 ? -1 : 1, lead = E.aspect() < 1 ? 1.62 : 1.40, big = (T) => { const f = lead + T * 0.028; return [side * cos(f) * 21, 1.6 + 1.2 * sin(f * 2 + 2.2), -26.5 + sin(f) * 14.5]; }, seen = (p) => step(58, 34, hypot(p[0], p[1], p[2] - 3));
    const calf = (T) => { const p = big(T + 3.5); return [p[0], p[1] + 2.4 + 0.4 * sin(T * 0.21), p[2] + 2.6]; };
    const beasts = [beast(3, () => K.whale(!small), { size: 12.5, path: big, beat: (T) => T * 0.62, shown: seen }), beast(3, () => K.whale(!small), { size: 5.4, path: calf, beat: (T) => T * 1.05 + 1, shown: seen }), ...[0, 1, 2].map((i) => beast(2, K.manta, { size: 1.9 - i * 0.25, amp: 1, beat: (T) => T * 1.15 + i * 2, path: (T) => { const f = 2.4 + i * 0.42 + T * 0.042; return [side * cos(f) * (9 + i), -2.8 - i * 0.7 + 0.5 * sin(f * 3), -13 + sin(f) * (7 + i)]; }, shown: (p) => step(40, 26, hypot(p[0], p[1], p[2] - 3)) }))];
    const fish = [shoal({ kind: 'sardine', n: small ? 420 : 1300, size: 0.24, at: [0, 0, -15], path: ball([side * -7.0, 0.4, -14], [2.7, 2.1], 0.34) }, r), shoal({ kind: 'jack', n: small ? 14 : 34, size: 0.6, at: [0, 0, -12], path: river([side * -5.5, 0.0, -15], [6.8, 0.8, 5.5], 0.13, 2.4, [1.8, 1.2]) }, r)];
    return { land: null, props: [], fish, beasts, eye: [0, -1.5, 3], pitch: 0.12, fov: [0.72, 0.55], surf: 9.5, tile: 19, rough: 1.15, focus: 8.5, az: side * -12, px: [2.0e6, 1.3e6, 0.8e6, 0.5e6], motes: [900, 0.0034, [12, 9, 14]], ray: 0.028, flow: 0, bloom: 0.22, rip: 0, box: 22, mid: [0, 1, -20], far: 60,
      sand: [0.5, 0.5, 0.5], rock: ['#555555', '#555555', '#555555'].map(lin), abs: [0.05, 0.016, 0.009], fog: [0.058, 0.030, 0.024], night: 1.9, water: [[0.0005, 0.018, 0.10], [0.002, 0.13, 0.46], [0.03, 0.44, 0.84], [0.28, 0.72, 0.95]] };
  }

  /* 해파리: 어두운 물에 떠 있는 해파리 떼. 낮에는 위에서 푸른 빛이 들고 밤에는 스스로 빛납니다 */
  function jellies(W, r, k) {
    const moon = k % 3 === 2, HU = moon ? [[[0.62, 0.72, 0.92], [0.80, 0.66, 0.90]]] : k % 3 === 1 ? [[[0.95, 0.42, 0.62], [0.55, 0.10, 0.34]], [[0.92, 0.55, 0.70], [0.50, 0.12, 0.40]]] : [[[1.0, 0.40, 0.07], [0.66, 0.10, 0.02]], [[1.0, 0.47, 0.12], [0.74, 0.14, 0.03]]], n = moon ? (small ? 30 : 54) : small ? 14 : 24, list = [];
    const lead = moon ? [[-0.75, 0.25, 0.7, 0.62], [0.95, -0.3, 0.1, 0.66], [0.2, 0.75, -1.3, 0.7], [-1.7, -0.6, -1.2, 0.7]] : [[-1.15, 0.85, -2.6, 1.05], [1.75, 0.1, -4.4, 1.15], [0.35, 1.9, -7.2, 1.1]];
    for (let i = 0; i < n; i++) { const d = (moon ? 3.6 : 4) + (moon ? 13 : 17) * r() ** (moon ? 1.2 : 0.9), a = (r() * 2 - 1) * 0.85, L = lead[i]; list.push({ at: L ? L.slice(0, 3) : [sin(a) * d, (r() * 2 - 1) * (2 + d * 0.28) + (moon ? 0 : 1.2), 3 - cos(a) * d], s: L ? L[3] : (moon ? mix(0.3, 0.6, r()) : mix(0.65, 1.2, r())), ph: r() * TAU, sp: mix(0.8, 1.25, r()) * (moon ? 1.25 : 1), tilt: [(r() - 0.5) * (moon ? 1.5 : 0.75), (r() - 0.5) * (moon ? 1.5 : 0.75)], hue: pick(r, HU), sd: r() * 20 }); }
    const near = single(mesh(`jelly:${moon}:1`, () => K.jelly(moon ? 'moon' : 'nettle', true))), far = single(mesh(`jelly:${moon}:0`, () => K.jelly(moon ? 'moon' : 'nettle', false)));
    const jelly = (T, eye) => { const D = list.map((j) => { const f = T * 0.95 * j.sp + j.ph, H = 12, y = ((j.at[1] + T * 0.045 * j.sp + 0.07 * sin(f - 0.8) + H * 50 + H / 2) % H) - H / 2, p = [j.at[0] + 0.35 * sin(T * 0.07 + j.sd), y, j.at[2] + 0.35 * cos(T * 0.06 + j.sd)], tx = j.tilt[0] + 0.12 * sin(T * 0.11 + j.sd), tz = j.tilt[1] + 0.12 * cos(T * 0.13 + j.sd); return { j, f, p, up: norm([tx, 1, tz]), d: hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]) }; }).sort((a, b) => b.d - a.d);
      for (const { j, f, p, up, d } of D) { const m = d < 7 ? near : far; set({ uAt: [...p, j.s], uQ: quat(j.sd, up), uJ: [f, j.sd, 1, moon ? 1 : 0], uCa: j.hue[0], uCb: j.hue[1] }); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); } };
    return { land: null, props: [], fish: [], beasts: [], jelly, lamp: moon ? 0.42 : 0.95, eye: [0, 0, 3], pitch: 0.02, fov: [0.66, 0.46], surf: 14, tile: 17, rough: 1, focus: 7.0, az: (k % 2 ? 1 : -1) * 14, px: [2.0e6, 1.3e6, 0.8e6, 0.5e6], motes: [1300, 0.0032, [7, 6, 9]], ray: 0.05, flow: 0, bloom: 0.42, rip: 0, box: 10, mid: [0, 0, -5],
      sand: [0.5, 0.5, 0.5], rock: ['#555555', '#555555', '#555555'].map(lin), abs: [0.05, 0.02, 0.010], fog: [0.085, 0.050, 0.038], water: moon ? [[0.002, 0.012, 0.06], [0.006, 0.05, 0.19], [0.03, 0.20, 0.44], [0.10, 0.28, 0.44]] : [[0.001, 0.016, 0.085], [0.004, 0.06, 0.23], [0.02, 0.21, 0.46], [0.08, 0.28, 0.46]] };
  }

  const NOTE = '빛과 생물의 모습을 본떠 상상으로 빚은 바닷속입니다';
  const THEMES = [
    { id: 'reef', name: '산호초', label: '물고기 떼가 오가는 산호초', time: true, note: NOTE, make: reef },
    { id: 'kelp', name: '해초 숲', label: '빛줄기가 내려오는 해초 숲', time: true, note: NOTE, make: kelp },
    { id: 'whale', name: '고래', label: '깊은 바다를 지나는 어미 고래와 새끼', time: true, note: NOTE, make: whales },
    { id: 'jelly', name: '해파리', label: '푸른 물에 떠 있는 해파리 떼', time: true, note: NOTE, make: jellies },
  ];

  /* ---- 시점: 끌면 천천히 둘러봅니다 ---- */
  const turn = { x: 0, y: 0, gx: 0, gy: 0, on: null }; canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', (e) => { if (e.button) return; turn.on = [e.pointerId, e.clientX, e.clientY]; try { canvas.setPointerCapture(e.pointerId); } catch {} });
  canvas.addEventListener('pointermove', (e) => { if (!turn.on || turn.on[0] !== e.pointerId) return; const q = 1.1 / min(innerWidth, innerHeight); turn.gx = clamp(turn.gx + (e.clientX - turn.on[1]) * q, -0.62, 0.62); turn.gy = clamp(turn.gy + (e.clientY - turn.on[2]) * q, -0.42, 0.5); turn.on = [e.pointerId, e.clientX, e.clientY]; if (calm.matches) window.Sea.setWeather({}); });
  ['pointerup', 'pointercancel'].forEach((n) => canvas.addEventListener(n, () => { turn.on = null; }));

  /* ---- 지금의 빛 ---- */
  function light(sc) {
    const s = solar(1), hour = window.SeaSky.sun(world.ms, world.place.lat, world.place.lon).hour, g = grade(s, [1, 1, 1]), day = step(-10, 13, s.alt), low = step(-7, 1, s.alt) * step(20, 4, s.alt), dark = 1 - step(-10, 0, s.alt), moonUp = 0.35 + 0.65 * s.mlight * step(-6, 12, s.malt);
    // 물에 들어온 빛은 아래로 꺾입니다. 해가 져도 41도보다 눕지 않습니다
    const el = mix(clamp(s.alt, 8, 62), 52, dark) * R, az = (sc.az + 16 * sin(clamp(hour, -90, 90) * R)) * R, ew = Math.acos(cos(el) / 1.333), L = [sin(az) * cos(ew), sin(ew), -cos(az) * cos(ew)], air = [sin(az) * cos(el), sin(el), -cos(az) * cos(el)];
    const sun = mul3(g.sunCol, 1.45 * step(-3, 8, s.alt) ** 0.6), LC = add3(sun, mul3([0.20, 0.34, 0.58], dark * moonUp * 0.95 * (sc.night || 1))), k = 0.085 * (sc.night || 1) * dark * (0.5 + moonUp) + day * mix(1, 0.78, low), tint = mix3([1, 1, 1], [1.7, 0.86, 0.82], low * 0.62), night = [0.42, 0.74, 1.25], w = sc.water.map((c) => { const lit = c.map((v, i) => v * 0.62 * k * mix(tint[i], night[i], dark)); return lit; });
    const up = add3(mul3([0.34, 0.60, 0.70], day * mix(1, 0.75, low)), mul3([0.08, 0.15, 0.25], dark * (0.45 + moonUp))).map((v, i) => v * mix(1, tint[i], 0.6)), dn = mul3(mix3(w[0], w[1], 0.55), 0.95);
    return { s, g, dark, day, low, L, air, u: { uL: L, uLC: LC, uUp: up, uDn: add3(dn, mul3(up, 0.10 + (sc.lift || 0))), uDeep: w[0], uMid: w[1], uTop: w[2], uGlow: mul3(w[3], mix(0.55, 0.9, day)).map((v, i) => v * mix(1, [1.35, 1, 0.8][i], low)), uSunA: air, uZen: add3(mul3(g.zen, 1.1), [0, 0.004, 0.01]), uHor: g.hor, uSunS: mul3(add3(sun, mul3([0.35, 0.45, 0.6], dark * moonUp * 0.5)), 1.3) } };
  }

  let view = null, now = null, low = null; const motes = gl.createVertexArray(), MOTES = 1400; { const r = rng(5), d = new Float32Array(MOTES * 4).map(() => r()), b = gl.createBuffer(); gl.bindVertexArray(motes); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); attach(16, [[0, 4, 0]]); gl.bindVertexArray(null); }
  function open(seed) {
    if (now) { const o = now.sc; if (o.land) o.land.free(); o.props.forEach((p) => p.free()); o.fish.forEach((f) => f.free()); }
    const k = floor(seed / 64), th = THEMES[(seed % 64) % THEMES.length], r = rng(seed), W = { ...th, km: () => 0 }; W.sc = th.make(W, r, k); W.sc.wave = waves(W.sc.tile, W.sc.rough, 7 + (k % 5)); if (!now || now.id !== th.id) Object.assign(turn, { x: 0, y: 0, gx: 0, gy: 0 }); now = W; return W;
  }
  const ortho = (r, n, f) => new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]), lens = (tx, ty, n, f) => new Float32Array([1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]);
  function render(dt, st) {
    const { W, T, tier } = st, sc = W.sc, [w, h] = fit(sc.px[tier]); if (!w) return;
    if (!view || view.w !== w || view.h !== h) { if (view) view.all.forEach((t) => t.free()); if (low) low.forEach((t) => t.free()); view = screen(w, h); const q = [max(2, Math.round(w / 3)), max(2, Math.round(h / 3))]; low = [target(...q), target(...q)]; canvas.width = w; canvas.height = h; }
    const k = dt > 1 ? 1 : 1 - exp(-dt * 4); if (!st.still) { turn.x += (turn.gx - turn.x) * k; turn.y += (turn.gy - turn.y) * k; }
    const asp = w / h, wide = step(0.6, 1.4, asp), ty = mix(sc.fov[0], sc.fov[1], wide), tx = ty * asp, eye = add3(sc.eye, [0.16 * sin(T * 0.19), 0.09 * sin(T * 0.27 + 1), 0.12 * sin(T * 0.13 + 2)]), yaw = -turn.x + 0.022 * sin(T * 0.11), pit = clamp(sc.pitch + mix(0.06, 0, wide) + turn.y * 0.8 + 0.012 * sin(T * 0.17), -0.6, 0.8), fwd = [sin(yaw) * cos(pit), sin(pit), -cos(yaw) * cos(pit)], roll = 0.012 * sin(T * 0.15), z = mul3(norm(fwd), -1), x0 = norm(cross([sin(roll), cos(roll), 0], z)), y0 = cross(z, x0), V = look(eye, fwd, [sin(roll), cos(roll), 0]), VP = mul(lens(tx, ty, 0.08, 220), V), cam = new Float32Array([...x0, ...y0, ...z]);
    const li = light(sc); W.dark = li.dark; const c0 = add3(sc.mid, [0, 0, 0]), SVP = mul(ortho(sc.box, 1, 70), look(add3(c0, mul3(li.L, 34)), mul3(li.L, -1), [0, 0, -1])), cast = (sc.land || sc.beasts.length || sc.fish.length) && !(small && tier > 2);
    const all = { ...li.u, uEye: eye, uT: T, uSurf: sc.surf, uTile: sc.tile, uCauK: 0.92, uCau: 6, uN: 7, uAbs: sc.abs, uFog: sc.fog, uGlowN: li.dark * 0.55, uSh: 5, uSVP: SVP, uShK: cast ? 1 : 0, uVP: VP, uFlow: sc.flow, uSwing: sc.swing || 0, uFloor: sc.floor || 0, uTall: sc.tall || 1, uBend: 1, uLace: 0, uMaze: 1 };
    const T1 = T - (W.t0 ?? (W.t0 = T - 2)); ripple(sc, T); sc.fish.forEach((f) => f.step(T1));
    const props = (P) => { use(P); set(all); if (laceT) { bind(0, laceT); bind(1, mazeT); } sc.props.forEach((p) => p.draw(p.key && p.key.endsWith('0') ? [1, 1, 0.75, 0.5][tier] : 1)); }; // 느린 기기에서는 먼 산호를 덜 심습니다
    if (cast && (st.still || dt > 1 || W.beat === undefined || ++W.beat % (tier > 1 ? 4 : 2) === 0)) { // 그림자는 두 장에 한 번
      W.beat = W.beat || 0;
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadowF); gl.viewport(0, 0, SHN, SHN); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); const vp = all.uVP; all.uVP = SVP;
      if (sc.land) { use(prog('landCast', 'landV')); set(all); sc.land.draw(); } if (sc.props.length) props(prog('cast', 'propV'));
      if (sc.fish.length) { use(prog('fishCast', 'fishV', 'landCast0F')); set(all); sc.fish.forEach((f) => { f.draw(); }); } if (sc.beasts.length) { use(prog('beastCast', 'beastV', 'landCast0F')); set(all); sc.beasts.forEach((b) => drawBeast(b, T1)); }
      all.uVP = vp; gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_3D, cube); bind(6, cau.tex[0]); bind(5, shadowTex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, (view.msaa || view.main).f); gl.viewport(0, 0, w, h); plain(); gl.clear(gl.DEPTH_BUFFER_BIT); use(prog('back')); set({ ...all, uW: sc.wave, uCam: cam, uTan: [tx, ty], uRough: 1, uCanopy: sc.canopy || 0 }); tri();
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    if (sc.props.length) props(prog('prop', 'propV'));
    if (sc.beasts.length) { use(prog('beast', 'beastV')); set(all); sc.beasts.forEach((b) => drawBeast(b, T1)); }
    if (sc.fish.length) { use(prog('fish', 'fishV')); set(all); sc.fish.forEach((f) => { set({ uKind: f.id }); f.draw(); }); }
    if (sc.land) { use(prog('land', 'landV')); set({ ...all, uSand: sc.sand, uRockA: sc.rock[0], uRockB: sc.rock[1], uRockC: sc.rock[2], uRip: sc.rip }); sc.land.draw(); }
    // 비치는 것들. 거리 칸(알파)은 그대로 둡니다
    gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    if (sc.jelly) { use(prog('jelly', 'jellyV')); set({ ...all, uLamp: sc.lamp * mix(0.75, 1, li.dark) }); sc.jelly(T1, eye); }
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); use(prog('mote', 'moteV')); set({ ...all, uBox: sc.motes[2], uPx: h / ty / 2, uSize: sc.motes[1], uDrift: [0.03, -0.016, 0.02], uCol: [0.9, 1, 1], uSelf: li.dark * (sc.jelly ? 1.4 : 0.9) }); gl.bindVertexArray(motes); gl.drawArrays(gl.POINTS, 0, min(MOTES, small ? sc.motes[0] * 0.6 : sc.motes[0]) | 0); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
    if (view.msaa) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, view.msaa.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, view.main.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
    // 빛줄기
    const [a, b] = low; gl.bindVertexArray(none); gl.bindFramebuffer(gl.FRAMEBUFFER, a.f); gl.viewport(0, 0, a.w, a.h); use(prog('ray')); bind(0, view.main.tex[0]); set({ ...all, uMain: 0, uCam: cam, uTan: [tx, ty], uSteps: st.still ? 40 : [26, 20, 14, 10][tier], uFar: sc.far || 30, uRay: sc.ray * mix(1, 0.56, li.low), uBeam: sc.beam || 0.55, uRayC: mix3(sc.rayC || mul3(sc.water[2], 1 / max(...sc.water[2])), [1, 0.50, 0.74], li.low * 0.72) }); tri();
    use(prog('soft')); for (const [src, dst, d] of [[a, b, [1.2 / a.w, 0]], [b, a, [0, 1.2 / a.h]], [a, b, [2.1 / a.w, 0]], [b, a, [0, 2.1 / a.h]]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); bind(0, src.tex[0]); set({ uA: 0, uD: d }); tri(); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, view.main.f); gl.viewport(0, 0, w, h); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); use(prog('add')); bind(0, a.tex[0]); set({ uA: 0 }); tri(); gl.disable(gl.BLEND);
    finish({ ...view, msaa: null }, li.dark, sc.bloom, st.intro);
  }
  run({ tiers: 4, open, render, info: () => ({ theme: now && now.id, tris: now && now.sc.props.reduce((a, p) => a + p.n * p.tris, 0) }) });
  Object.assign(window.Sea, { kinds: THEMES.map((t) => t.id), turn });
})();
