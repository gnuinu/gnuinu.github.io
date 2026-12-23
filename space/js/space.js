// 우주 배경: 지구, 달, 목성, 토성, 태양, 성운, 은하, 블랙홀.
// 지구는 지금 이 순간의 해 위치 그대로이고, 달과 행성은 하루의 시각에 따라 빛이 드는 쪽이 바뀝니다.
(() => {
  'use strict';
  const { SeaEngine: E, SeaSky: Sky, SpaceShaders: SH } = window; if (!E) return;
  const { gl, canvas, calm, clamp, mix, step, mix3, mul3, add3, lin, norm, cross, dot, program, use, set, bind, texture, target, none, world, pointer, finish, fit, aspect, run } = E;
  const R = Math.PI / 180, TAU = Math.PI * 2, { sin, cos, tan, atan2, asin, sqrt, exp, abs, min, max } = Math, small = matchMedia('(pointer: coarse)').matches;
  const rng = (s) => { let a = (s ^ 0x9e3779b9) >>> 0; const f = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; for (let i = 0; i < 4; i++) f(); return f; };
  const progs = {}, prog = (n, f = SH[n + 'F'], vs = SH.quadV) => progs[n] || (progs[n] = program(vs, f)), tri = () => { gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  // 모든 장면이 함께 쓰는 값(시간, 잡음, 픽셀 크기, 시점)을 넣고 화면을 칠합니다
  let base = { h: 1 }; const paint = (c, more) => { set({ ...base, uPix: 2 * c.tan[1] / base.h, uCam: c.cam, uTan: c.tan, uEye: c.eye, ...more }); tri(); };
  const wrap = (s, t = s, aniso = 0) => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, s); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, t); const x = aniso && gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, min(aniso, gl.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); };
  const mips = () => { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); };

  /* ---- 32칸 잡음 상자: 셰이더의 모든 무늬가 여기서 나옵니다 ---- */
  const noise = gl.createTexture(); { const r = rng(20261223), d = new Uint8Array(32 ** 3 * 4); for (let i = 0; i < d.length; i++) d[i] = r() * 256; gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_3D, noise); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 32, 32, 32, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_WRAP_R, gl.REPEAT]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_3D, k, v)); }

  /* ---- 위성 사진: 필요한 장면을 열 때만 받습니다 ---- */
  const pics = {}, pic = (name) => {
    if (pics[name]) return pics[name]; const p = pics[name] = { t: texture(1, 1, gl.RGBA8, gl.LINEAR, new Uint8Array([0, 0, 0, 255]), [gl.RGBA, gl.UNSIGNED_BYTE]), ok: false }, img = new Image();
    img.onload = () => { const most = gl.getParameter(gl.MAX_TEXTURE_SIZE); let src = img; if (img.width > most) { src = document.createElement('canvas'); src.width = most; src.height = most / 2; src.getContext('2d').drawImage(img, 0, 0, most, most / 2); } bind(6, p.t); gl.texImage2D(gl.TEXTURE_2D, 0, name === 'earth' ? gl.RGBA8 : gl.R8, name === 'earth' ? gl.RGBA : gl.RED, gl.UNSIGNED_BYTE, src); mips(); wrap(gl.REPEAT, gl.CLAMP_TO_EDGE, 8); p.ok = true; if (calm.matches) window.Sea.setWeather({}); };
    img.onerror = () => { p.ok = true; }; img.src = new URL(`img/${name}.webp?v=1223k`, location.href.replace(/[?#].*/, '')).href; return p;
  };
  // 한 번만 그려 두는 그림. 느린 기기가 멈칫하지 않게 가로 띠로 나눠 그립니다.
  function bake(w, h, name, values, strips = 8, from = null) { const t = target(w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, t.f); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); use(prog(name)); bind(0, from); set({ uN: 7, ...values }); gl.enable(gl.SCISSOR_TEST); for (let i = 0; i < strips; i++) { gl.scissor(0, Math.floor(i * h / strips), w, Math.ceil(h / strips) + 1); tri(); gl.flush(); } gl.disable(gl.SCISSOR_TEST); gl.deleteFramebuffer(t.f); bind(0, t.tex[0]); mips(); return t.tex[0]; }

  /* ---- 시점: 끌면 천천히 돌아갑니다 ---- */
  const turn = { x: 0, y: 0, gx: 0, gy: 0, vx: 0, on: null }; canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', (e) => { if (e.button) return; turn.on = [e.pointerId, e.clientX, e.clientY]; try { canvas.setPointerCapture(e.pointerId); } catch {} });
  canvas.addEventListener('pointermove', (e) => { if (!turn.on || turn.on[0] !== e.pointerId) return; const k = 1.5 / min(innerWidth, innerHeight); turn.gx += (e.clientX - turn.on[1]) * k; turn.gy = clamp(turn.gy + (e.clientY - turn.on[2]) * k, -0.75, 0.75); turn.on = [e.pointerId, e.clientX, e.clientY]; if (calm.matches) window.Sea.setWeather({}); });
  ['pointerup', 'pointercancel'].forEach((n) => canvas.addEventListener(n, () => { turn.on = null; }));
  const frameOf = (eye, fwd, up, t, asp, roll = 0) => { const z = mul3(norm(fwd), -1), x0 = norm(cross(up, z)), y0 = cross(z, x0), c = cos(roll), s = sin(roll), x = add3(mul3(x0, c), mul3(y0, s)), y = add3(mul3(y0, c), mul3(x0, -s)); return { eye, x, y, z, tan: [t * asp, t], cam: new Float32Array([...x, ...y, ...z]) }; };
  // 가운데 물체를 화면의 (sx, sy) 자리에 두고 바라봅니다
  const orbit = (dist, yaw, pit, t, asp, [sx, sy] = [0, 0], roll = 0) => { const eye = [dist * sin(yaw) * cos(pit), dist * sin(pit), dist * cos(yaw) * cos(pit)], f0 = frameOf(eye, mul3(eye, -1), [0, 1, 0], t, asp, roll), fwd = add3(mul3(f0.z, -1), add3(mul3(f0.x, -sx * t * asp), mul3(f0.y, -sy * t))), f = frameOf(eye, fwd, f0.y, t, asp, 0); return f; };
  const hourOf = () => { const { lat, lon } = world.place; return Sky.sun(world.ms, lat, lon); };

  /* ---- 지구 ---- */
  let sky = null; // 구름 지도. 날마다 다른 하늘이 됩니다
  function clouds() {
    if (sky) return sky; const r = rng((Date.now() / 864e5) | 0), sp = new Float32Array(56), w = small ? 1536 : 3072;
    for (let i = 0; i < 14; i++) { const small1 = i > 10, north = i % 2 ? 1 : -1, lat = (small1 ? mix(11, 21, r()) : mix(36, 60, r())) * north; sp.set([r() * TAU - Math.PI, lat * R, small1 ? mix(0.045, 0.07, r()) : mix(0.13, 0.26, r()), north * (small1 ? 1.5 : mix(0.7, 1.15, r()))], i * 4); }
    sky = bake(w, w / 2, 'cloud', { uRnd: [r(), r(), r(), r()], uSpot: sp }, 16); bind(0, sky); wrap(gl.REPEAT, gl.CLAMP_TO_EDGE, 8); return sky;
  }
  const geo = (lat, lon) => [cos(lat) * cos(lon), sin(lat), -cos(lat) * sin(lon)];
  function sunward(ms) { const p = Sky.sun(ms, 90, 0), q = Sky.sun(ms, 0, 0); return geo(p.alt * R, -q.hour * R); }
  function earth(W, r, k) {
    const kind = k % 4, near = [[0.86, 0, 0.30], [1.15, -62, 0.34], [2.6, 14, 0.30], [0.62, 38, 0.26]][kind], P = { ...world.place };
    ['earth', 'lights'].forEach(pic); clouds();
    return { px: [2.6e6, 1.7e6, 1.0e6, 0.55e6], bloom: 0.2, ready: () => pic('earth').ok && pic('lights').ok,
      draw({ dt, T, asp, h }) {
        const wide = step(0.7, 1.3, asp), k0 = dt > 1 ? 1 : 1 - exp(-dt * 0.7); P.lat += (world.place.lat - P.lat) * k0; let dl = world.place.lon - P.lon; dl -= Math.round(dl / 360) * 360; P.lon += dl * k0;
        const H = near[0] * mix(1.12, 1, wide), dip = Math.acos(1 / (1 + H)), t = mix(0.62, 0.44, wide), globe = kind === 2, az = near[1] * R + turn.x * 0.8 + 0.05 * sin(T * 0.013), lat = clamp(P.lat, -58, 58) * R, lon = P.lon * R + 0.07 * sin(T * 0.021);
        const p = geo(lat, lon), N = [-sin(lat) * cos(lon), cos(lat), sin(lat) * sin(lon)], Ea = [-sin(lon), 0, -cos(lon)], tg = add3(mul3(N, cos(az)), mul3(Ea, sin(az)));
        // 지평선이 화면 위쪽에 오도록 고개를 숙이고, 그때 가운데에 내 지역이 오도록 뒤로 물러섭니다
        const up0 = globe ? -0.02 : mix(0.44, 0.56, wide) * Math.atan(t) * 1.0, pitch = globe ? 90 * R : dip + up0 + turn.y * 0.5, off = Math.PI / 2 - pitch, g = globe ? turn.y : asin(clamp((1 + H) * sin(off), -0.98, 0.98)) - off;
        const dir = add3(mul3(p, cos(g)), mul3(tg, -sin(g))), f = add3(mul3(p, sin(g)), mul3(tg, cos(g))), eye = mul3(dir, 1 + H), fwd = add3(mul3(f, cos(pitch)), mul3(dir, -sin(pitch)));
        let c = frameOf(eye, fwd, globe ? tg : dir, t, asp, globe ? -0.25 : -0.04); if (globe) { const s = [mix(0, 0.22, wide), mix(0.12, -0.04, wide)]; c = frameOf(eye, add3(mul3(c.z, -1), add3(mul3(c.x, -s[0] * t * asp), mul3(c.y, -s[1] * t))), c.y, t, asp); }
        const sun = sunward(world.ms), m = Sky.moon(world.ms, 0, 0), m9 = Sky.moon(world.ms, 90, 0), night = step(0.12, -0.25, dot(dir, sun)); W.dark = night;
        // 달은 실제 방향에서, 화면에 들어올 때만 보입니다
        const moon = geo(m9.alt * R, -m.hour * R);
        use(prog('earth')); bind(0, pic('earth').t); bind(1, pic('lights').t); bind(2, sky);
        paint(c, { uDay: 0, uLit: 1, uCld: 2, uSun: sun, uMoonD: moon, uCloud: 1, uFine: step(1.1, 0.35, (1 + H) * 2 * t / h * 900), uExpo: mix(1.0, 1.5, night) });
      } };
  }

  /* ---- 달: 지평선 위로 지구가 떠 있습니다 ---- */
  let rego = null;
  function moonland(W, r, k) {
    ['earth', 'lights'].forEach(pic); clouds(); const n = small ? 1536 : 2048; if (!rego) { rego = bake(n, n, 'rego', { uSeed: 3 }, 24); bind(0, rego); wrap(gl.REPEAT); } const go = [r(), r()], way = r() * TAU, side = k % 2 ? -1 : 1, spin0 = r() * 0.8 - 0.4;
    return { px: [1.9e6, 0.95e6, 0.55e6, 0.32e6], bloom: 0.36, ready: () => pic('earth').ok,
      draw({ T, asp, tier, st }) {
        const s = hourOf(), wide = step(0.7, 1.3, asp), t = mix(0.42, 0.29, wide), el = (s.alt > 0 ? 3.5 + s.alt * 0.42 : 3.5 + s.alt * 1.2) * R, ang = (215 + 95 * sin(s.hour * R)) * R * side, sun = [sin(ang) * cos(el), sin(el), -cos(ang) * cos(el)];
        const pitch = mix(-0.03, -0.085, wide) + clamp(turn.y, -0.2, 0.3) * 0.5, yaw = turn.x * 0.7, eye = [0, 0.135, 0], fwd = [-sin(yaw) * cos(pitch), sin(pitch), -cos(yaw) * cos(pitch)], c = frameOf(eye, fwd, [0, 1, 0], t, asp, 0.03 * side), ex = mix(0.0, -0.16, wide) * side, ey = mix(0.15, 0.05, wide), E0 = norm([ex, ey, -1]);
        const L = world.place.lon * R + Math.PI / 2 + spin0 + T * 0.004, tl = 0.3, cl = cos(L), sl = sin(L); // 보이는 쪽의 가운데가 내 지역 근처
        const Mx = [-sl, 0, -cl], Mz = [cl, 0, -sl], rot = [Mx[0], 0, Mx[2], 0, 1, 0, Mz[0], 0, Mz[2]]; const ct = cos(tl), stt = sin(tl), A = [ct, stt, 0, -stt, ct, 0, 0, 0, 1], M = new Float32Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let q = 0; for (let m = 0; m < 3; m++) q += rot[m * 3 + j] * A[i * 3 + m]; M[i * 3 + j] = q; }
        W.dark = step(2, -6, s.alt); const d = T * 0.00055; use(prog('moon')); bind(0, pic('earth').t); bind(1, pic('lights').t); bind(2, sky); bind(3, rego);
        paint(c, { uDay: 0, uLit: 1, uCld: 2, uLand: 3, uSun: sun, uEarth: E0, uSpin: M, uGo: [go[0], go[1] - d], uSteps: st.still ? 190 : [120, 96, 74, 56][tier], uShine: mix(0.10, 1.15, W.dark) });
      } };
  }

  /* ---- 목성과 토성 ---- */
  const strip = (stops) => { const d = new Uint8Array(512 * 4), c = stops.map(([l, h]) => [l, [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))]); for (let i = 0; i < 512; i++) { const lat = (i + 0.5) / 512 * 180 - 90; let j = 0; while (j < c.length - 2 && lat > c[j + 1][0]) j++; const k = step(c[j][0], c[j + 1][0], lat), v = mix3(c[j][1], c[j + 1][1], k); d.set([...v.map(Math.round), 255], i * 4); } return texture(512, 1, gl.RGBA8, gl.LINEAR, d, [gl.RGBA, gl.UNSIGNED_BYTE]); };
  const JUP = [[-90, '#6f7480'], [-66, '#8c8886'], [-52, '#b0a498'], [-44, '#9c8472'], [-38, '#d2c4b0'], [-33, '#b0917a'], [-28, '#e4d8c6'], [-22, '#dccbb4'], [-19, '#a86f4e'], [-13, '#8f5a3e'], [-9, '#b98a68'], [-6, '#ecdfca'], [0, '#e6d3b4'], [4, '#efe4d2'], [7, '#a9704c'], [12, '#7f4a32'], [17, '#a2694a'], [20, '#e8dcc8'], [26, '#e2d3bc'], [30, '#b89a80'], [35, '#dccdb8'], [41, '#ab9280'], [48, '#c0b2a2'], [60, '#94908e'], [90, '#6b7280']];
  const SAT = [[-90, '#b59a6c'], [-70, '#c8ab78'], [-55, '#d9bd8a'], [-42, '#cfae7a'], [-32, '#e2c897'], [-20, '#d6b782'], [-10, '#ecd6a8'], [0, '#f3e2ba'], [9, '#ead2a2'], [18, '#d4b47e'], [28, '#e0c594'], [40, '#cbaa76'], [52, '#d3b688'], [64, '#b9a17c'], [76, '#a39a86'], [90, '#8b9096']];
  let maps = {}, ringT = null;
  function rings() {
    if (ringT) return ringT; const n = 2048, d = new Uint8Array(n * 4), r = rng(77), tab = Array.from({ length: 4096 }, r), no = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return mix(tab[i & 4095], tab[(i + 1) & 4095], u); }, fb = (x, o) => { let s = 0, a = 0.5, w = 0; for (let i = 0; i < o; i++) { s += a * no(x); w += a; x = x * 2.17 + 13.7; a *= 0.62; } return s / w; }, box = (x, a, b, e = 0.0015) => step(a - e, a + e, x) * step(b + e, b - e, x);
    for (let i = 0; i < n; i++) { const x = 1.1 + (i + 0.5) / n * 1.3, f = fb(x * 95, 6), g = fb(x * 34 + 9, 4); let o = 0, c = [0.8, 0.74, 0.66]; const put = (op, col) => { if (op > 0) { o = op; c = col; } };
      put(box(x, 1.115, 1.235, 0.01) * 0.018, [0.5, 0.47, 0.43]); put(box(x, 1.239, 1.526) * mix(0.07, 0.30, step(0.35, 0.72, f)) * mix(0.8, 1.3, (x - 1.24) / 0.28), mix3([0.34, 0.30, 0.26], [0.52, 0.46, 0.40], f));
      put(box(x, 1.526, 1.95) * clamp(0.62 + 0.62 * step(1.56, 1.68, x) * (0.55 + 0.6 * f) - 0.30 * step(0.55, 0.78, g) * step(1.62, 1.56, x), 0.3, 0.985), mul3(mix3([0.74, 0.62, 0.47], [0.98, 0.88, 0.73], step(0.25, 0.75, f)), 0.78 + 0.3 * step(1.53, 1.72, x)));
      put(box(x, 1.95, 2.027) * (0.05 + 0.16 * step(0.45, 0.75, fb(x * 120, 4))), [0.55, 0.51, 0.46]); put(box(x, 2.027, 2.267) * (0.52 + 0.20 * (f - 0.5) + 0.14 * step(2.06, 2.03, x)) * (1 - box(x, 2.2115, 2.2165, 0.0006)) * (1 - box(x, 2.2635, 2.2645, 0.0005)), mul3([0.86, 0.78, 0.68], 0.72 + 0.26 * f)); put(exp(-(((x - 2.328) / 0.0018) ** 2)) * 0.32, [0.8, 0.76, 0.7]);
      d.set([...c.map((v) => clamp(v, 0, 1) * 255), o * 255], i * 4); }
    ringT = texture(n, 1, gl.RGBA8, gl.LINEAR, d, [gl.RGBA, gl.UNSIGNED_BYTE]); bind(0, ringT); mips(); return ringT;
  }
  function planet(W, r, k, sat) {
    const id = sat ? 'sat' : 'jup'; if (!maps[id]) { const w = small ? 1536 : 2048, sp = new Float32Array(24); sat ? 0 : sp.set([0.35, -22.5 * R, 0.20, 0.42, 2.1, -33 * R, 0.055, 1, 2.62, -33 * R, 0.048, 1, 3.15, -33 * R, 0.052, 1, -1.6, 14 * R, 0.045, -1, -2.6, 41 * R, 0.05, -1]); const band = strip(sat ? SAT : JUP);
      maps[id] = bake(w, w / 2, 'gas', { uBand: 0, uRnd: [0.31, 0.62, 0.17, 0.5], uMix: sat ? [0.16, 0.035, 0.05, 0.22] : [0.34, 0.19, 0.052, 1], uSpot: sp, uSpotC: [0.62, 0.23, 0.12], uSpotN: 6 }, 12, band); bind(0, maps[id]); wrap(gl.REPEAT, gl.CLAMP_TO_EDGE, 8); }
    const side = k % 2 ? -1 : 1, tilt = sat ? mix(9, 21, r()) * R : mix(-7, 6, r()) * R, yaw0 = (r() - 0.5) * 0.5, roll = sat ? side * mix(13, 24, r()) * R : side * mix(4, 14, r()) * R, m0 = r() * TAU, close = r();
    return { px: [2.6e6, 1.7e6, 1.0e6, 0.55e6], bloom: 0.30, ready: () => true,
      draw({ T, asp }) {
        const s = hourOf(), wide = step(0.6, 1.6, asp), t = 0.2, az = (28 + 27 * (1 - cos(s.hour * R)) + 16 * sin(s.hour * R)) * R * side, el = (sat ? 13 : 5) * R, sun = [sin(az) * cos(el), sin(el), cos(az) * cos(el)];
        const dist = sat ? mix(15.5, 11.2, wide) * mix(1.06, 0.9, close) : mix(9.8, 6.3, wide) * mix(1.05, 0.9, close), c = orbit(dist, yaw0 - turn.x, clamp(tilt + turn.y, -1.4, 1.4), t, asp, sat ? [mix(0, 0.16, wide) * side, mix(0.10, 0, wide)] : [mix(0.10, 0.30, wide) * side, mix(0.14, -0.05, wide)], sat ? mix(roll * 1.9, roll, wide) : roll);
        const orb = (d, w, p, y = 0) => { const a = p + T * w; return [d * sin(a), y, d * cos(a)]; };
        const M = sat ? [...orb(2.75, 0.010, m0, 0.0), 0.022, ...orb(3.4, 0.007, m0 + 2.3), 0.027, ...orb(4.6, 0.005, m0 + 4.4), 0.03] : [...orb(1.95, 0.016, yaw0 - 0.42 * side + (m0 - 3) * 0.05, 0.04), 0.052, ...orb(2.9, 0.010, yaw0 + 0.52 * side, -0.02), 0.043, ...orb(4.6, 0.006, m0), 0.06];
        W.dark = step(50, 95, abs(az / R)); use(prog('planet')); bind(0, maps[id]); bind(1, sat ? rings() : maps[id]);
        paint(c, { uMap: 0, uRing: 1, uSun: sun, uFlat: sat ? 0.905 : 0.935, uTurn: (sat ? 0 : 0.35 + Math.PI / 2 - yaw0 * 1 + 0.30 * side) + T * 0.0042, uRings: sat ? 1 : 0, uShine: sat ? 0.016 : 0.007, uTint: sat ? [1, 0.95, 0.86] : [1.05, 0.98, 0.92], uHaze: sat ? [0.95, 0.78, 0.5] : [0.62, 0.66, 0.78], uMoon: new Float32Array(M), uMoonC: new Float32Array(sat ? [0.6, 0.6, 0.62, 0.62, 0.6, 0.56, 0.62, 0.46, 0.24] : [0.95, 0.78, 0.36, 0.72, 0.68, 0.62, 0.42, 0.38, 0.34]) });
      } };
  }

  /* ---- 태양 ---- */
  function sunball(W, r, k) {
    const side = k % 2 ? -1 : 1, L = new Float32Array(28), base = side > 0 ? [0.15, 2.5] : [0.65, 3.0], n = 7; for (let i = 0; i < n; i++) L.set([mix(base[0], base[1], (i + 0.2 + r() * 0.6) / n), mix(0.035, 0.085, r()), 0, (r() < 0.5 ? -1 : 1) * mix(0.55, 1, r())], i * 4); for (let i = 0; i < n; i++) L[i * 4 + 2] = L[i * 4 + 1] * mix(0.9, 1.7, r()); L[4 * 3 + 1] = 0.105; L[4 * 3 + 2] = 0.19;
    const lon = r() * TAU;
    return { px: [1.7e6, 0.95e6, 0.55e6, 0.32e6], bloom: 0.62, ready: () => true,
      draw({ T, asp }) {
        const wide = step(0.7, 1.5, asp), t = mix(0.30, 0.22, wide), c = orbit(mix(6.4, 5.0, wide), 0, 0, t, asp, [mix(0.16, 0.24, wide) * side, mix(-0.46, -0.62, wide)]), a = lon + T * 0.006 - turn.x, p = -0.15 + clamp(turn.y, -0.6, 0.6), ca = cos(a), sa = sin(a), cp = cos(p), sp = sin(p);
        use(prog('sun')); paint(c, { uX: [1, 0, 0], uY: [0, 1, 0], uLoop: L, uRot: [ca, sa * sp, -sa * cp, 0, cp, sp, sa, -ca * sp, ca * cp] });
      } };
  }

  /* ---- 성운 ---- */
  const HUES = [[[0.16, 0.62, 0.78], [0.86, 0.34, 0.16], [0.95, 0.62, 0.26]], [[0.40, 0.50, 1.0], [0.92, 0.20, 0.34], [1.0, 0.52, 0.40]], [[0.20, 0.72, 0.66], [0.52, 0.24, 0.62], [0.96, 0.46, 0.34]]];
  function nebula(W, r, k) {
    const hue = HUES[k % 3], core = [mix(-0.35, 0.35, r()), mix(0.05, 0.4, r()), mix(-0.2, 0.2, r())], stars = Array.from({ length: 24 }, (_, i) => { const near = i < 11, a = r() * TAU, d = near ? 0.03 + 0.19 * r() ** 1.3 : 0, big = i === 0 ? 0.85 : i === 11 ? 0.95 : i === 12 ? 0.7 : near ? mix(0.16, 0.5, r() ** 2) : mix(0.12, 0.45, r() ** 2); return { near, x: near ? d * cos(a) : r() * 2 - 1, y: near ? d * sin(a) * 0.8 : r() * 2 - 1, z: big, w: near ? 0.85 : 0.7, c: r() < 0.7 ? mix3([0.78, 0.88, 1], [1, 1, 1], r()) : mix3([1, 0.82, 0.6], [1, 0.94, 0.86], r()) }; }), yaw0 = (r() - 0.5) * 0.8; let low = null;
    return { px: [2.4e6, 1.6e6, 1.0e6, 0.5e6], bloom: 0.42, ready: () => true, free() { if (low) low.free(); },
      draw({ T, asp, w, h, tier, st, into }) {
        const q = st.still ? 0.62 : [0.5, 0.42, 0.40, 0.36][tier], lw = max(2, Math.round(w * q)), lh = max(2, Math.round(h * q)); if (!low || low.w !== lw || low.h !== lh) { if (low) low.free(); low = target(lw, lh); }
        const wide = step(0.7, 1.3, asp), t = mix(0.52, 0.40, wide), c = orbit(4.9, yaw0 + 0.10 * sin(T * 0.013) - turn.x * 0.5, 0.06 + 0.04 * sin(T * 0.017) + turn.y * 0.5, t, asp), v = add3(core, mul3(c.eye, -1)), zc = -dot(v, c.z), at = [dot(v, c.x) / zc / t, dot(v, c.y) / zc / t];
        const all = { uCore: core, uA: hue[0], uB: hue[1], uC: hue[2] }, L = new Float32Array(96), C = new Float32Array(72); stars.forEach((s, i) => { L.set([s.near ? at[0] + s.x : s.x * asp - c.eye[0] * 0.05, s.near ? at[1] + s.y : s.y, s.z, s.w], i * 4); C.set(s.c, i * 3); });
        gl.bindFramebuffer(gl.FRAMEBUFFER, low.f); gl.viewport(0, 0, lw, lh); use(prog('neb')); paint(c, { ...all, uSteps: st.still ? 64 : [44, 34, 28, 22][tier] });
        into(); use(prog('nebMix')); bind(0, low.tex[0]); paint(c, { ...all, uLow: 0, uLowS: [lw, lh], uLead: L, uLeadC: C, uAsp: asp });
      } };
  }

  /* ---- 은하 ---- */
  function galaxy(W, r, k) {
    const arms = [2, 2, 3, 2][k % 4], wind = mix(2.1, 2.9, r()), bar = k % 4 === 1 ? 0.17 : 0.07, gal = [wind, arms, bar, mix(1, 9, r())], size = small ? 1536 : 2048, tex = bake(size, size, 'disk', { uGal: gal }, 12);
    const n = small ? 9000 : 20000, P = new Float32Array(n * 8), gauss = () => { let s = 0; for (let i = 0; i < 4; i++) s += r(); return (s - 2) * 1.0; };
    for (let i = 0; i < n; i++) { const old = i % 5 === 0, q = -Math.log(1 - r() * 0.96) * 0.27 + 0.06, ph = (old ? r() * TAU : gauss() * 1.5) + TAU * Math.floor(r() * arms), a = (ph + Math.log(q) * arms * wind) / arms, x = q * cos(a) + gauss() * 0.02, y = q * sin(a) + gauss() * 0.02, big = r() ** 14, c = old ? [1, 0.78, 0.55] : r() < 0.08 ? [1, 0.42, 0.5] : mix3([0.55, 0.72, 1], [0.9, 0.95, 1], r()); P.set([x, gauss() * 0.014 + (old ? gauss() * 0.02 : 0), y, 1.5 + 4.2 * big, ...c, (0.05 + 0.10 * r() + 0.55 * big) * (q > 1 ? 0.4 : 1)], i * 8); }
    const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, P, gl.STATIC_DRAW); [0, 1].forEach((i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); }); gl.bindVertexArray(null);
    const pit0 = mix(24, 46, r()) * R, roll = (k % 2 ? -1 : 1) * mix(14, 30, r()) * R, F = new Float32Array(40), FC = new Float32Array(40); for (let i = 0; i < 10; i++) { F.set([r() * 3.4 - 1.7, r() * 2 - 1, mix(0.006, 0.022, r() ** 2), r() * 3], i * 4); FC.set([...mul3(mix3([1, 0.8, 0.6], [0.65, 0.78, 1], r()), 0.55), mix(0.3, 0.9, r())], i * 4); }
    return { px: [2.4e6, 1.5e6, 0.9e6, 0.5e6], bloom: 0.46, ready: () => true, free() { gl.deleteTexture(tex); gl.deleteBuffer(buf); gl.deleteVertexArray(vao); },
      draw({ T, asp, h }) {
        const wide = step(0.6, 1.5, asp), t = 0.4, c = orbit(mix(3.2, 2.1, wide), 0.05 * sin(T * 0.02) - turn.x * 0.8, clamp(pit0 + turn.y, 0.05, 1.5), t, asp, [0, mix(0.06, 0, wide)], mix(roll * 2.0, roll, wide)), spin = T * 0.0035, all = { uSpinA: spin };
        use(prog('gal')); bind(0, tex); paint(c, { ...all, uDisk: 0, uFar: F, uFarC: FC, uAsp: asp });
        use(prog('dot', SH.dotF, SH.dotV)); set({ uCam: c.cam, uTan: c.tan, uEye: c.eye, ...all, uSize: h / 1000 }); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(vao); gl.drawArrays(gl.POINTS, 0, n); gl.disable(gl.BLEND);
      } };
  }

  /* ---- 블랙홀 ---- */
  function hole(W, r, k) {
    const side = k % 2 ? -1 : 1, pit = mix(5.5, 11, r()) * R, roll = side * mix(6, 17, r()) * R;
    return { px: [1.3e6, 0.62e6, 0.36e6, 0.22e6], bloom: 0.62, ready: () => true,
      draw({ T, asp, tier, st }) {
        const wide = step(0.6, 1.5, asp), t = 0.36, c = orbit(mix(27, 19, wide), 0.12 * sin(T * 0.011) - turn.x, clamp(pit + 0.015 * sin(T * 0.019) + turn.y, -1.45, 1.45), t, asp, [mix(0, 0.10, wide) * side, mix(0.10, 0.02, wide)], mix(roll * 2.4, roll, wide));
        use(prog('hole')); paint(c, { uSteps: st.still ? 240 : [170, 150, 120, 100][tier], uTaps: st.still ? 4 : tier ? 1 : 2, uHotC: [1, 0.93, 0.84] });
      } };
  }

  /* ---- 장면 목록 ---- */
  // time: 시각에 따라 빛이 바뀌는 장면. here: 내 위치를 쓰는 장면
  const THEMES = [
    { id: 'earth', name: '지구', label: '우주에서 내려다본 지구', time: true, here: true, make: earth },
    { id: 'moon', name: '달', label: '달의 땅 위로 떠 있는 지구', time: true, make: moonland },
    { id: 'jupiter', name: '목성', label: '줄무늬 구름과 대적점이 보이는 목성', time: true, make: (W, r, k) => planet(W, r, k, false) },
    { id: 'saturn', name: '토성', label: '고리를 두른 토성', time: true, make: (W, r, k) => planet(W, r, k, true) },
    { id: 'sun', name: '태양', label: '불길이 솟는 태양 표면', make: sunball },
    { id: 'nebula', name: '성운', label: '별이 태어나는 빛나는 성운', note: '상상으로 그린 성운입니다', make: nebula },
    { id: 'galaxy', name: '은하', label: '별과 먼지가 감긴 나선 은하', note: '상상으로 그린 나선 은하입니다', make: galaxy },
    { id: 'blackhole', name: '블랙홀', label: '빛이 휘어 보이는 블랙홀과 뜨거운 원반', note: '중력에 휘는 빛의 길을 계산해 그렸습니다', make: hole },
  ];
  // 지금 지구에서 그 천체까지의 거리(km). 행성은 궤도 요소로 계산한 값이라 1% 안쪽으로 맞습니다.
  function far(id, ms) {
    if (id === 'moon') return moonKm(ms); const T = (ms / 864e5 - 10957.5) / 36525, at = (a, e, L0, L1, w0) => { const w = w0 * R, M = (L0 + L1 * T) * R - w; let u = M; for (let i = 0; i < 6; i++) u = M + e * sin(u); const x = a * (cos(u) - e), y = a * sqrt(1 - e * e) * sin(u); return [x * cos(w) - y * sin(w), x * sin(w) + y * cos(w)]; };
    const e = at(1.00000261, 0.01671123, 100.46457166, 35999.37244981, 102.93768193), p = { sun: [0, 0], jupiter: at(5.202887, 0.04838624, 34.39644051, 3034.74612775, 14.72847983), saturn: at(9.53667594, 0.05386179, 49.95424423, 1222.49362201, 92.59887831) }[id]; return p ? Math.hypot(p[0] - e[0], p[1] - e[1]) * 149597870.7 : 0;
  }
  const moonKm = (ms) => { const d = ms / 864e5 - 10957.5, M = (134.963 + 13.064993 * d) * R, D = (297.85 + 12.190749 * d) * R; return 385001 - 20905 * cos(M) - 3699 * cos(2 * D - M) - 2956 * cos(2 * D) - 570 * cos(2 * M); };

  let view = null, now = null;
  function open(seed) {
    if (now && now.sc.free) now.sc.free(); const k = Math.floor(seed / 64), th = THEMES[(seed % 64) % THEMES.length], r = rng(seed), W = { ...th, dark: 0, up: 0, rnd: [r(), r(), r(), r()] }; W.km = () => far(th.id, Date.now()); W.sc = th.make(W, r, k); if (!now || now.id !== th.id) Object.assign(turn, { x: 0, y: 0, gx: 0, gy: 0 }); now = W; return W;
  }
  const board = (w, h) => { const main = target(w, h), q = (n) => target(w >> n || 1, h >> n || 1), b1 = q(2), b1t = q(2), b2 = q(4), b2t = q(4); return { w, h, asp: w / h, msaa: null, main, b1, b1t, b2, b2t, all: [main, b1, b1t, b2, b2t] }; };
  function render(dt, st) {
    const { W, T, tier } = st, sc = W.sc, [w, h] = fit(sc.px[tier]); if (!w) return;
    if (!view || view.w !== w || view.h !== h) { if (view) view.all.forEach((t) => t.free()); view = board(w, h); canvas.width = w; canvas.height = h; }
    const k = dt > 1 ? 1 : 1 - exp(-dt * 5); if (!st.still) { turn.x += (turn.gx - turn.x) * k; turn.y += (turn.gy - turn.y) * k; }
    if (sc.ready()) W.up = dt > 1 || st.still ? 1 : clamp(W.up + dt / 1.2, 0, 1);
    const into = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, view.main.f); gl.viewport(0, 0, w, h); }, asp = w / h; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_3D, noise);
    base = { uN: 7, uT: T, uRnd: W.rnd, h }; into(); sc.draw({ dt, T, asp, w, h, tier, st, into }); finish(view, W.dark || 0, sc.bloom, min(st.intro, W.up));
  }
  run({ tiers: 4, open, render, info: () => ({ theme: now && now.id, size: view && [view.w, view.h] }) });
  Object.assign(window.Sea, { kinds: THEMES.map((t) => t.id), turn });
})();
