// 드라이빙 배경: 길을 따라 달리며 도심, 숲, 물가를 지나갑니다. 3인칭은 차 뒤에서, 1인칭은 운전석에서 봅니다.
(() => {
  'use strict';
  if (!window.SeaEngine) return;
  const { DriveShaders: { S: SH, quadV }, DriveKit: Kit } = window, E = window.SeaEngine;
  const { canvas, gl, calm, clamp, mix, step, mul3, add3, mix3, mul, look, norm, cross, dot, program, use, set, bind, texture, target, none, now, world, pointer, solar, grade, finish, screen, fit, aspect, run } = E;
  const LAP = 3400, WRAP = 13600, CH = 40, BACK = 4, AHEAD = 21, NEAR = 2, GROW = 4, TAU = Math.PI * 2, LANE = 1.88, SEA = -5.7;
  const THEMES = [
    { id: 'cold', label: '눈 내린 도시와 숲을 달리는 길', dusk: [0.66, 0.97, 1.12], grade: [0.95, 1, 1.07], lamp: [0.80, 0.90, 1], paint: [0.008, 0.028, 0.055], rim: [0.10, 0.45, 1] },
    { id: 'warm', label: '바닷가 도시와 들판을 달리는 길', dusk: [1.12, 0.96, 0.82], grade: [1.05, 1, 0.93], lamp: [1, 0.70, 0.40], paint: [0.36, 0.035, 0.018], rim: [1, 0.42, 0.10] },
  ];
  const coarse = matchMedia('(pointer: coarse)').matches, asked = new URLSearchParams(location.search);
  const store = { get: (k) => { try { return localStorage.getItem(`gnuinu:drive:${k}`); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(`gnuinu:drive:${k}`, v); } catch {} } };
  let seat = (asked.get('cam') || store.get('cam')) === 'cabin' ? 1 : 0;

  /* ---- 길 ---- 앞으로 나아간 거리 S 하나로 방향과 높이가 정해집니다 */
  const cityOf = (s) => { const t = ((s % LAP) + LAP) % LAP; return step(0, 90, t) * (1 - step(1280, 1380, t)); }, openOf = (s) => { const t = ((s % LAP) + LAP) % LAP; return step(2050, 2250, t) * (1 - step(2950, 3120, t)); };
  const halfW = (s) => mix(3.95, 7.45, cityOf(s));
  const bend = (s) => (0.24 * Math.sin(s / 330 + 1) + 0.13 * Math.sin(s / 151 + 2.2)) * (1 - 0.86 * cityOf(s)), rise = (s) => (1 - cityOf(s)) * (1 - openOf(s)) * (2.4 * Math.sin(s / 170) + 1.0 * Math.sin(s / 83 + 1));
  const PN = 512, pathT = texture(PN, 1, gl.RGBA32F, gl.NEAREST, null, [gl.RGBA, gl.FLOAT]), pathD = new Float32Array(PN * 4); let pathO = 0;
  function layRoad(S) { // 2m 마다 (x, z, 높이, 방향). 차가 있는 곳이 (0, 0)
    const g0 = Math.floor((S - 170) / 2), at = (S - g0 * 2) / 2; pathO = g0 * 2 - S; let x = 0, z = 0; for (let i = 0; i < PN; i++) { const s = (g0 + i) * 2, w = bend(s); pathD[i * 4] = x; pathD[i * 4 + 1] = z; pathD[i * 4 + 2] = rise(s); pathD[i * 4 + 3] = w; const m = bend(s + 1); x += 2 * Math.sin(m); z -= 2 * Math.cos(m); }
    const i = Math.floor(at), f = at - i, ox = mix(pathD[i * 4], pathD[i * 4 + 4], f), oz = mix(pathD[i * 4 + 1], pathD[i * 4 + 5], f); for (let k = 0; k < PN; k++) { pathD[k * 4] -= ox; pathD[k * 4 + 1] -= oz; }
    bind(0, pathT); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PN, 1, gl.RGBA, gl.FLOAT, pathD);
  }
  const road = (s) => { const q = clamp((s - pathO) / 2, 0, PN - 2), i = Math.floor(q), f = q - i; return [0, 1, 2, 3].map((k) => mix(pathD[i * 4 + k], pathD[i * 4 + 4 + k], f)); };
  const place = (u, y, s) => { const r = road(s); return [r[0] + Math.cos(r[3]) * u, r[2] + y, r[1] + Math.sin(r[3]) * u]; };

  /* ---- 그림판: 결, 나뭇잎, 간판, 계기판 ---- */
  const rng = (s) => { s = (s * 16807 + 12345) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
  function sheet(w, h, data, { mip = true, wrap = gl.CLAMP_TO_EDGE } = {}) { const t = texture(w, h, gl.RGBA8, gl.LINEAR, data, [gl.RGBA, gl.UNSIGNED_BYTE]); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, k, wrap)); if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); } const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an && mip) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; }
  const noise = (() => {
    const N = 256, out = new Uint8Array(N * N * 4), r = rng(77); [[4, 6], [12, 4], [6, 5], [3, 4]].forEach(([base, oct], c) => {
      const f = new Float32Array(N * N); let amp = 1; for (let o = 0; o < oct; o++) { const n = base << o, g = Float32Array.from({ length: n * n }, r); for (let y = 0; y < N; y++) { const v = y / N * n, j = Math.floor(v), b = v - j, fy = b * b * (3 - 2 * b), j0 = j * n, j1 = ((j + 1) % n) * n; for (let x = 0; x < N; x++) { const u = x / N * n, i = Math.floor(u), a = u - i, fx = a * a * (3 - 2 * a), i1 = (i + 1) % n; f[y * N + x] += amp * mix(mix(g[j0 + i], g[j0 + i1], fx), mix(g[j1 + i], g[j1 + i1], fx), fy); } } amp *= 0.56; }
      let m = 0, d = 0; f.forEach((v) => { m += v; }); m /= f.length; f.forEach((v) => { d += (v - m) ** 2; }); d = Math.sqrt(d / f.length); f.forEach((v, i) => { out[i * 4 + c] = clamp(0.5 + (v - m) / d * 0.165, 0, 1) * 255; });
    }); return sheet(N, N, out, { wrap: gl.REPEAT });
  })();
  const paper = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
  function leaves(cold) {
    const Z = 256, [, g] = paper(Z * 4, Z), r = rng(cold ? 5 : 9), out = new Uint8Array(Z * Z * 16); g.lineCap = 'round'; const cell = (i, f) => { g.save(); g.beginPath(); g.rect(i * Z + 2, 2, Z - 4, Z - 4); g.clip(); g.translate(i * Z, 0); f(); g.restore(); }, rgb = (a, b, t, k = 1) => `rgb(${a.map((v, i) => Math.round(mix(v, b[i], t) * k)).join(',')})`;
    cell(0, () => { // 솔가지
      g.strokeStyle = '#3a2a1c'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 128); g.lineTo(236, 128); g.stroke();
      for (let k = 0; k < 2; k++) for (let i = 0; i < 26; i++) { const x = 4 + i * 8.6, sd = i % 2 ? 1 : -1, L = (112 - i * 2.9) * (0.75 + r() * 0.35), a = 0.62 + r() * 0.22, ex = x + Math.cos(a) * L, ey = 128 + sd * Math.sin(a) * L; if (!k) { g.strokeStyle = '#33261a'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, 128); g.lineTo(ex, ey); g.stroke(); }
        const m = Math.floor(L / 2.4); for (let j = 0; j < m; j++) { const t = j / m, px = mix(x, ex, t), py = mix(128, ey, t), s2 = j % 2 ? 1 : -1, b = a * sd + s2 * (0.7 + r() * 0.4), l = 15 * (1 - t * 0.45) * (0.7 + r() * 0.5); g.strokeStyle = rgb([34, 58, 38], [66, 96, 58], r(), 0.8 + 0.3 * k); g.lineWidth = 1.7; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(b) * l, py + Math.sin(b) * l); g.stroke(); } }
      for (let j = 0; j < 90; j++) { const x = r() * 238, b = (r() - 0.5) * 2.2, l = 12 + r() * 8; g.strokeStyle = rgb([34, 58, 38], [66, 96, 58], r()); g.lineWidth = 1.7; g.beginPath(); g.moveTo(x, 128); g.lineTo(x + Math.cos(b) * l, 128 + Math.sin(b) * l); g.stroke(); }
    });
    cell(1, () => {
      if (cold) { const twig = (x, y, a, l, w) => { if (l < 9) return; const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l; g.strokeStyle = rgb([74, 62, 54], [120, 108, 100], r()); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke(); const n = 2 + (r() < 0.6 ? 1 : 0); for (let i = 0; i < n; i++) twig(mix(x, ex, 0.45 + r() * 0.55), mix(y, ey, 0.45 + r() * 0.55), a + (r() - 0.5) * 1.7, l * (0.62 + r() * 0.2), Math.max(1.5, w * 0.68)); }; for (let k = 0; k < 6; k++) twig(128 + (r() - 0.5) * 30, 128 + (r() - 0.5) * 30, k * 1.05 + r() * 0.5, 50, 4.2); }
      else for (let i = 0; i < 260; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 108, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, s = 7 + r() * 7; g.save(); g.translate(x, y); g.rotate(r() * TAU); g.fillStyle = rgb([58, 84, 30], [142, 150, 62], r() * (0.4 + i / 420)); g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * 0.75, s, 0); g.quadraticCurveTo(0, s * 0.75, -s, 0); g.fill(); g.restore(); }
    });
    cell(2, () => { // 야자 잎: 잎자루 양쪽으로 가는 잎이 하나씩 갈라져 나옵니다
      for (let k = 0; k < 2; k++) for (let i = 0; i < 27; i++) { const t = (i + 0.2 + k * 0.5) / 27, x = 6 + t * 226, L = 120 * Math.pow(Math.sin(Math.PI * (0.13 + t * 0.80)), 0.7), a = 1.12 - t * 0.72 + (r() - 0.5) * 0.10, w = (2.7 - t * 1.1) * (k ? 1 : 1.12); [-1, 1].forEach((s) => { const ex = x + Math.cos(a) * L * 0.96, ey = 128 + s * Math.min(Math.sin(a) * L, 121), mx = x + Math.cos(a + 0.16) * L * 0.5, my = 128 + s * Math.sin(a + 0.16) * L * 0.5, nx = -Math.sin(a) * w, ny = Math.cos(a) * w * s; g.fillStyle = rgb([36, 66, 32], [98, 124, 56], r() * 0.8 + k * 0.2, k ? 1 : 0.8); g.beginPath(); g.moveTo(x - 1.5, 128); g.quadraticCurveTo(mx + nx, my + ny, ex, ey); g.quadraticCurveTo(mx - nx, my - ny, x + 2.5, 128); g.fill(); }); }
      g.fillStyle = '#9c9552'; g.beginPath(); g.moveTo(0, 124); g.lineTo(250, 127); g.lineTo(250, 129); g.lineTo(0, 132); g.fill(); });
    cell(3, () => { for (let i = 0; i < 120; i++) { const x = 20 + r() * 216, h = (90 + r() * 140) * (1 - Math.abs(x - 128) / 210), b = (r() - 0.5) * 90; g.strokeStyle = cold ? rgb([112, 92, 58], [176, 156, 112], r()) : rgb([92, 100, 54], [168, 156, 108], r()); g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x + b * 0.2, 256 - h * 0.6, x + b, 256 - h); g.stroke(); if (r() < 0.45) { g.lineWidth = 5; g.beginPath(); g.moveTo(x + b * 0.86, 256 - h * 0.90); g.lineTo(x + b, 256 - h); g.stroke(); } } });
    const px = g.getImageData(0, 0, Z * 4, Z).data; for (let c = 0; c < 4; c++) { const s = [0, 0, 0, 0]; const each = (f) => { for (let y = 0; y < Z; y++) for (let x = c * Z; x < c * Z + Z; x++) f((y * Z * 4 + x) * 4); }; each((i) => { if (px[i + 3] > 200) { s[0] += px[i]; s[1] += px[i + 1]; s[2] += px[i + 2]; s[3]++; } }); each((i) => { const a = px[i + 3] / 255; for (let k = 0; k < 3; k++) out[i + k] = 255 * (mix(s[k] / s[3], px[i + k], a) / 255) ** 2.2 * 1.0; out[i + 3] = px[i + 3]; }); }
    return sheet(Z * 4, Z, out);
  }
  const signs = (() => {
    const W = 1024, H = 1024, [c, g] = paper(W, H), T = ['온기 커피', '새벽 빵집', '달빛 서점', '국수', '꽃집', '약국', 'HOTEL', 'BAR', 'BOOKS', 'COFFEE', '분식', '사진관', '미용실', 'VINYL', 'BAKERY', '식당', '자전거', 'CINEMA', '문구', 'TEA', '찻집', '세탁소', 'NOODLE', 'WINE', '골목 식당', 'FLOWER', '안경', 'GALLERY'];
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; T.forEach((t, i) => { let z = 104; const f = () => { g.font = `700 ${z}px "Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif`; }; f(); while (g.measureText(t).width > 240 && z > 20) { z -= 4; f(); } g.fillText(t, (i % 4) * 256 + 128, Math.floor(i / 4) * 128 + 68); }); g.textBaseline = 'alphabetic';
    // 번호판: 판의 가로세로 비율(520 x 112)대로 그립니다. 왼쪽 594칸은 내 차, 오른쪽 428칸은 다른 차입니다.
    const plate = (t, x, w, h, z, gap) => { g.font = `700 ${z}px "Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif`; if ('letterSpacing' in g) g.letterSpacing = `${gap}px`; const m = g.measureText(t); g.fillText(t, x + (w + gap) / 2, 896 + h / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2); if ('letterSpacing' in g) g.letterSpacing = '0px'; };
    plate('gnuinu', 0, 594, 128, 118, 10); plate('12가 3480', 596, 428, 92, 76, 2);
    const tex = sheet(W, H, new Uint8Array(g.getImageData(0, 0, W, H).data.buffer)); let on = 'gnuinu';
    // 내 차의 번호판을 다른 글로 바꿉니다
    return { tex, mine(t) { if (t === on) return; on = t; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; g.clearRect(0, 896, 594, 128); plate(t, 0, 594, 128, t === 'gnuinu' ? 118 : 104, t === 'gnuinu' ? 10 : 4); bind(0, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 896, 594, 128, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(g.getImageData(0, 896, 594, 128).data.buffer)); gl.generateMipmap(gl.TEXTURE_2D); } };
  })();
  const dash = (() => {
    const [c, g] = paper(1024, 320), tex = sheet(1024, 320, null, { mip: false }); let last = '';
    return { tex, draw(speed, S, T, P) {
      const d = new Date(), hm = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, k = `${speed}${hm}${Math.floor(S / 4)}`; if (k === last) return; last = k; g.fillStyle = '#04060a'; g.fillRect(0, 0, 1024, 320); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const rim = `rgb(${P.rim.map((v) => Math.round(255 * v ** 0.45)).join(',')})`, F = '"Pretendard","Apple SD Gothic Neo",sans-serif';
      g.save(); g.scale(1, 320 / 173); // 계기판
      g.fillStyle = '#fff'; g.font = `600 78px ${F}`; g.fillText(speed, 256, 104); g.fillStyle = '#8b95a5'; g.font = `500 19px ${F}`; g.fillText('km/h', 256, 134); g.textAlign = 'left'; g.fillStyle = '#c9d1dc'; g.font = `600 24px ${F}`; g.fillText('D', 40, 60); g.textAlign = 'right'; g.fillText(hm, 474, 60); g.lineCap = 'round'; g.lineWidth = 7; [[40, 170, 0.72, '#6f7a89'], [342, 472, Math.min(speed / 110, 1), rim]].forEach(([a, b, t, col]) => { g.strokeStyle = '#1b222d'; g.beginPath(); g.moveTo(a, 128); g.lineTo(b, 128); g.stroke(); g.strokeStyle = col; g.beginPath(); g.moveTo(a, 128); g.lineTo(mix(a, b, t), 128); g.stroke(); }); g.restore();
      g.save(); g.beginPath(); g.rect(520, 0, 504, 320); g.clip(); g.fillStyle = '#0c121b'; g.fillRect(520, 0, 504, 320); g.translate(772, 236); const w0 = bend(S); // 지도: 실제로 달리는 길
      g.strokeStyle = '#18212e'; g.lineWidth = 9; for (let i = -3; i < 6; i++) { const y = -((i * 60) - (S % 60)) * 1.0; g.beginPath(); g.moveTo(-260, y + 30); g.lineTo(260, y - 30); g.stroke(); } const line = (a, b, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); let x = 0, y = 0, on = false; for (let s = a; s <= b; s += 12) { const w = bend(S + s) - w0; if (s > a) { x += Math.sin(w) * 9; y -= Math.cos(w) * 9; } if (s === a && a < 0) { x = 0; y = -a * 0.75; } on ? g.lineTo(x, y) : g.moveTo(x, y); on = true; } g.stroke(); };
      line(-120, 0, '#3a4658', 13); line(0, 420, '#3a4658', 15); line(0, 420, rim, 7); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -20); g.lineTo(14, 16); g.lineTo(0, 8); g.lineTo(-14, 16); g.fill(); g.restore();
      const px = g.getImageData(0, 0, 1024, 320).data; const o = new Uint8Array(px.length); for (let i = 0; i < px.length; i++) o[i] = i % 4 === 3 ? 255 : 255 * (px[i] / 255) ** 2.2; bind(0, tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1024, 320, gl.RGBA, gl.UNSIGNED_BYTE, o);
    } };
  })();

  /* ---- 모형 올리기 ---- */
  function mesh(k) {
    const vao = gl.createVertexArray(), inst = gl.createBuffer(); gl.bindVertexArray(vao);
    const attr = (at, data, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, n, gl.FLOAT, false, 0, 0); };
    attr(0, k.p, 3); attr(1, k.n, 3); attr(2, k.c, 4); attr(3, k.uv, 2); if (k.j.some((v) => v)) { attr(4, k.j, 4); attr(5, k.k, 4); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(k.x), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, inst); [6, 7, 8].forEach((a, i) => { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(a, 1); }); gl.bindVertexArray(null);
    const m = { n: k.x.length, count: 0, load(a) { m.count = a.length / 12; if (!m.count) return; gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, a instanceof Float32Array ? a : new Float32Array(a), gl.DYNAMIC_DRAW); }, draw() { if (!m.count) return; gl.bindVertexArray(vao); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, m.count); } };
    return m;
  }
  const cache = {}, get = (k, f) => cache[k] || (cache[k] = f()), one = (f) => mesh(f());
  const CARS = { sedan: { gl: [-1.02, -0.20, 0.86, 1.62], ly: [0.63, 0.885, 0.665, 0.985] }, suv: { gl: [-0.87, -0.14, 1.64, 2.08], ly: [0.80, 1.02, 0.80, 1.50] }, van: { gl: [-1.34, -0.42, 2.16, 2.32], ly: [0.80, 1.12, 0.80, 1.80] } };
  // 길가에 놓는 것: [가까운 모형, 먼 모형(없으면 가까이서만), 그리는 방법]
  const P = Kit.props, KINDS = {
    tower: [() => { const k = new Kit.Kit(); k.box(0, 0, 0, 1, 1, 1); return k; }, 'same', 'tower'],
    pine0: [() => Kit.pine(1), () => Kit.pine(1, true), 'leaf'], pine1: [() => Kit.pine(2), () => Kit.pine(2, true), 'leaf'], pine2: [() => Kit.pine(3), () => Kit.pine(3, true), 'leaf'], broad0: [() => Kit.broad(1), () => Kit.broad(1, true), 'leaf'], broad1: [() => Kit.broad(2), () => Kit.broad(2, true), 'leaf'], palm0: [() => Kit.palm(1), () => Kit.palm(1, true), 'leaf'], palm1: [() => Kit.palm(2), () => Kit.palm(2, true), 'leaf'],
    tuft0: [() => Kit.tuft(1), null, 'leaf'], tuft1: [() => Kit.tuft(2), null, 'leaf'], bush: [() => Kit.bush(1), 'same', 'leaf'],
    lamp: [P.lamp, 'same', 'prop'], signal: [P.signal, 'same', 'prop'], bench: [P.bench, null, 'prop'], stop: [P.stop, 'same', 'prop'], planter: [P.planter, null, 'prop'], bin: [P.bin, null, 'prop'], pole: [P.pole, 'same', 'prop'], wire: [P.wire, 'same', 'prop'], rail: [P.rail, 'same', 'prop'], marker: [P.marker, 'same', 'prop'], fence: [P.fence, 'same', 'prop'], hay: [P.hay, 'same', 'prop'], rock0: [() => P.rock(1), 'same', 'prop'], rock1: [() => P.rock(2), 'same', 'prop'],
    house0: [() => P.house(0), 'same', 'prop'], house1: [() => P.house(1), 'same', 'prop'], house2: [() => P.house(2), 'same', 'prop'], house3: [() => P.house(3), 'same', 'prop'], turbine: [P.turbine, 'same', 'prop'], boat: [P.boat, 'same', 'prop'], awning: [P.awning, 'same', 'prop'], sign: [P.sign, 'same', 'prop'], blade: [P.blade, 'same', 'prop'],
    sedan: [() => Kit.car('sedan'), () => Kit.car('sedan', false), 'car'], suv: [() => Kit.car('suv'), () => Kit.car('suv', false), 'car'], van: [() => Kit.car('van'), () => Kit.car('van', false), 'car'],
  };
  // 가까워질 때 다루는 법: 0 늘 같은 모형, 1 먼 모형과 겹쳐서 바꿈, 3 가까워지며 자라남
  const modes = {}; for (const k in KINDS) modes[k] = !KINDS[k][1] ? 3 : KINDS[k][1] === 'same' ? 0 : 1;
  const SEE = [835, 700, -158, -125], BAND = [62, 78, 28, 39], RISE = [112, 158, 28, 39], PASS = [80, 94, 60, 75]; // 차 앞뒤로 몇 m 에서 (glsl.js 의 uSee, uBand)
  const near = (k) => get(`${k}+`, () => one(KINDS[k][0])), far = (k) => (KINDS[k][1] === 'same' ? get(`${k}=`, () => one(KINDS[k][0])) : KINDS[k][1] ? get(`${k}-`, () => one(KINDS[k][1])) : null);

  /* ---- 한 바퀴에 놓이는 것들 ---- */
  const PAINT = [[0.62, 0.63, 0.64], [0.62, 0.63, 0.64], [0.020, 0.021, 0.024], [0.020, 0.021, 0.024], [0.13, 0.14, 0.15], [0.33, 0.34, 0.35], [0.025, 0.06, 0.13], [0.30, 0.022, 0.016], [0.10, 0.13, 0.11], [0.42, 0.36, 0.27]];
  function plant(W, n) {
    const r = rng(W.seed % 99991 * 13 + n * 7919 + 3), cold = W.t === 0, chunks = new Map(), beasts = [], stands = [];
    const put = (kind, u, s, yaw = 0, k = 1, col = [1, 1, 1], g = 1, c = [r(), 0, 0, 0]) => { const S = n * LAP + s, q = Math.floor(S / CH); let m = chunks.get(q); if (!m) chunks.set(q, m = {}); (m[kind] || (m[kind] = [])).push(u, S, yaw, k, ...col, g, ...c); };
    const pick = (a) => a[Math.floor(r() * a.length)], tint = (a = 0.82, b = 1.12) => { const k = mix(a, b, r()); return [k * (0.94 + r() * 0.12), k, k * (0.92 + r() * 0.14)]; }, NEON = cold ? [[0.02, 0.07, 0.12], [0.30, 0.02, 0.04], [0.015, 0.018, 0.025], [0.02, 0.16, 0.15], [0.09, 0.03, 0.17], [0.34, 0.15, 0.02]] : [[0.16, 0.05, 0.025], [0.05, 0.08, 0.05], [0.42, 0.34, 0.22], [0.03, 0.05, 0.08], [0.36, 0.13, 0.03], [0.02, 0.02, 0.022]];
    /* 도심 */
    for (let k = -1; k < 5; k++) {
      const a = Math.max(24, 136 + 272 * k + 20), b = Math.min(1296, 136 + 272 * (k + 1) - 2); if (b - a < 20) continue;
      [1, -1].forEach((sd) => {
        const yaw = sd > 0 ? 0 : Math.PI; let x = a; while (x < b - 9) {
          let w = 11 + r() * 15; if (b - x - w < 10) w = b - x; const edge = step(0, 220, Math.min(x, 1310 - x)), tall = r(), d = 13 + r() * 7, s = x + w / 2, face = 7.45 + 4.75, h = 4.3 + 3.3 * Math.round(cold ? mix(2, 5, r()) + edge * tall * tall * 13 : mix(1, 3, r()) + edge * tall * tall * 5), glass = tall > (cold ? 0.62 : 0.86) ? 2 : 1; put('tower', sd * (face + d / 2), s, 0, 1, [d, h, w - (r() < 0.25 ? 1.6 : 0.02)], 0, [r(), glass, 1, glass > 1 ? 3.7 : 3.3]);
          const n2 = w > 17 ? 2 : 1; for (let i = 0; i < n2; i++) { const L = Math.min(w / n2 - 1.6, 3.4 + r() * 3), c = x + (i + 0.5) * w / n2, col = pick(NEON); if (r() < 0.86) put('sign', sd * (face - 0.02), c + sd * L / 2, yaw, 1, col, 0, [Math.floor(r() * 28), 3.33, L, 0.86]); if (r() < (cold ? 0.35 : 0.62)) put('awning', sd * (face - 0.02), c + sd * (L + 0.8) / 2, yaw, 1, cold ? pick([[0.05, 0.10, 0.16], [0.25, 0.03, 0.03], [0.04, 0.09, 0.07]]) : pick([[0.45, 0.10, 0.04], [0.06, 0.16, 0.14], [0.52, 0.32, 0.06], [0.10, 0.16, 0.28]]), 0, [r(), 2.72, L + 0.8, 1]); if (r() < 0.5) put('blade', sd * (face - 0.02), c + (r() - 0.5) * 3, yaw, 1, pick(NEON), 0, [Math.floor(r() * 28), 4.9 + r() * 3, 1, 0.62]); }
          x += w; }
        // 뒤로 보이는 높은 건물
        for (let s = a; s < b; s += 24 + r() * 26) { const edge = step(-40, 330, Math.min(s, 1330 - s)), h = (cold ? mix(26, 150, r() * r()) : mix(16, 62, r() * r())) * mix(0.35, 1, edge), w = 18 + r() * 16; put('tower', sd * (46 + r() * 52), s, 0, 1, [18 + r() * 16, h, w], 0, [r(), r() < 0.65 ? 2 : 1, 0, 3.6]); }
        // 가로수와 길가 물건
        for (let s = Math.ceil((a + 4) / 16) * 16 + (sd > 0 ? 8 : 0); s < b - 4; s += 16) { const e = 7.45 + 1.15; if (r() < 0.9) { put('planter', sd * e, s); put(cold ? 'broad0' : r() < 0.72 ? pick(['palm0', 'palm1']) : 'broad1', sd * e, s, r() * 6, cold ? 0.72 + r() * 0.12 : 0.80 + r() * 0.16, cold ? [1, 1, 1] : tint(), 1, [r(), 0, 0, 1]); } if (r() < 0.34) put('bench', sd * (e + 0.25), s + 4, yaw + Math.PI * 0, 1); else if (r() < 0.3) put('bin', sd * e, s + 3.4); }
        for (let s = a + 6; s < b - 8; s += 5.9) if (r() < 0.40) { const K = r() < 0.55 ? 'sedan' : r() < 0.78 ? 'suv' : 'van'; put(K, sd * (6.26 + (r() - 0.5) * 0.12), s, sd > 0 ? 0 : Math.PI, 1, pick(PAINT), 0, [r() * 6, 0, 0, 0]); }
        const st = a + 60 + r() * 60; if (k >= 0 && k < 4) { put('stop', sd * (7.45 + 1.8), st, yaw); for (let i = 0; i < 4; i++) if (r() < 0.8) stands.push({ u: sd * (7.45 + 1.0 + r() * 1.1), s: st - 1.6 + i * 1.1, yaw: -sd * 1.57 + (r() - 0.5) * 1.4, h: r(), v: Math.floor(r() * 3) }); }
      });
      const c = 136 + 272 * k; if (c > 60 && c < 1290) { put('signal', 7.45 + 0.6, c + 18, 0); put('signal', -7.45 - 0.6, c - 2, Math.PI); [1, -1].forEach((sd) => { if (r() < 0.8) put(pick(['sedan', 'suv']), sd * (13 + r() * 2), c + 11 - sd * 2, sd > 0 ? -Math.PI / 2 : Math.PI / 2, 1, pick(PAINT), 0, [0, 0, 1, 0]); [0, 1, 2].forEach((i) => { if (r() < 0.75) stands.push({ u: sd * (7.45 + 0.7 + r() * 1.4), s: c + 1 + i * 1.3, yaw: -sd * 1.57 + (r() - 0.5) * 0.5, h: r(), v: Math.floor(r() * 3) }); }); }); }
    }
    for (let i = 0; i <= 42; i++) { const s = i * 32; if (cityOf(s) > 0.5) put('lamp', 7.45 + 0.55, s, 0); if (cityOf(s + 16) > 0.5) put('lamp', -7.45 - 0.55, s + 16, Math.PI); }
    /* 자연 */
    const trees = cold ? ['pine0', 'pine1', 'pine2', 'pine0', 'pine1', 'broad1'] : ['broad0', 'broad1', 'broad0', 'pine2', 'broad1'];
    for (let q = 0; q < 860; q++) { const s = 1335 + r() * 2050, o = openOf(s), sd = r() < 0.5 ? 1 : -1, a = 3.6 + Math.pow(r(), 1.7) * 135; if (sd < 0 && o > 0.02) continue; if (sd > 0 && o > 0.3 && (a < 46 || r() < 0.55)) continue; const ed = halfW(s); if (cityOf(s) > 0.02 && a < 10) continue; const K = pick(trees); put(K, sd * (ed + a), s, r() * 6.28, (K[0] === 'p' ? 0.72 : 0.78) + r() * 0.55, tint(0.78, 1.15), 1, [r(), -0.1, 0, 0.9 + r() * 0.25]); if (r() < 0.3) put('bush', sd * (ed + 3 + r() * 14), s + 2, r() * 6, 0.7 + r() * 0.9, cold ? [1, 1, 1] : tint(0.75, 1)); }
    for (let q = 0; q < (cold ? 5200 : 9000); q++) { const s = 1330 + r() * 2070, sd = r() < 0.5 ? 1 : -1, a = 1.5 + Math.pow(r(), 1.9) * 34; if (cityOf(s) > 0.02 || (sd < 0 && openOf(s) > 0.1 && a > 5.5) || (cold && r() < 0.6)) continue; put(r() < 0.5 ? 'tuft0' : 'tuft1', sd * (halfW(s) + a), s, r() * 6, 0.7 + r() * 0.9, tint(0.75, 1.15), 1, [r(), 0, 0, cold ? 0.8 : 1 + r() * 0.5]); }
    for (let s = 2060; s < 3110; s += 4) if (openOf(s) > 0.03) { put('rail', -(halfW(s) + 0.75), s, Math.PI, 1, [1, 1, 1], 0, [0, 0, 0, 0]); if (r() < 0.34) put(pick(['rock0', 'rock1']), -(halfW(s) + 9 + r() * 13), s, r() * 6, 0.6 + r() * r() * 2.6, cold ? [1, 1, 1] : [1.5, 1.2, 0.92]); }
    for (let s = 1400; s < 3390; s += 20) { put('marker', halfW(s) + 0.55, s); if (openOf(s) < 0.03 && cityOf(s) < 0.02) put('marker', -(halfW(s) + 0.55), s); }
    for (let s = 1440; s < 3340; s += 48) { put('pole', 3.95 + 5.6, s, 0, 1, [1, 1, 1], 0); if (s + 48 < 3340) put('wire', 3.95 + 5.6, s + 24, (bend(n * LAP + s + 24) * 0), 1, [1, 1, 1], 0); }
    for (let i = 0; i < 13; i++) { const s = 1480 + r() * 1850, sd = openOf(s) > 0.02 ? 1 : r() < 0.5 ? 1 : -1; put(`house${Math.floor(r() * 2) * 2 + (cold ? 0 : 1)}`, sd * (24 + r() * 34), s, (sd > 0 ? 0 : Math.PI) + (r() - 0.5) * 0.7, 0.9 + r() * 0.2, [1, 1, 1], 1, [r(), 0.4, 0, 0]); }
    for (let i = 0; i < 6; i++) put('turbine', 170 + r() * 190, 2150 + i * 150 + r() * 60, (r() - 0.5) * 0.3, 0.62 + r() * 0.2, [1, 1, 1], 1, [r(), -1, 0, 0]);
    if (!cold) { for (let i = 0; i < 26; i++) put('boat', -(70 + r() * r() * 420), 2120 + r() * 1000, r() * 6.28, 0.9 + r() * 0.8, [1, 1, 1], 0, [r(), SEA, 0, 0]); for (let i = 0; i < 18; i++) put('hay', 24 + r() * 60, 2180 + r() * 800, r() * 6); for (let s = 2090; s < 3080; s += 14 + r() * 8) if (openOf(s) > 0.2) put(pick(['palm0', 'palm1']), -(halfW(s) + 2.4), s, r() * 6, 0.82 + r() * 0.25, tint(), 1, [r(), 0, 0, 1]); }
    for (let s = 2170; s < 3020; s += 3.2) if (openOf(s) > 0.4) put('fence', 3.95 + 8.2, s, 0, 1, cold ? [0.7, 0.72, 0.75] : [1, 1, 1]);
    /* 동물 */
    const herd = (kind, m, s0, u0, spread, k, mode = 0) => { for (let i = 0; i < m; i++) beasts.push({ kind: Array.isArray(kind) ? kind[i % kind.length] : kind, u: u0 + (r() - 0.5) * spread * 0.55, s: s0 + (r() - 0.5) * spread, yaw: mode === 1 ? 0 : r() * 6.28, k: k * (0.88 + r() * 0.24), h: r(), mode }); };
    if (cold) { [1450, 1620, 1790, 1960, 3180, 3310].forEach((s, i) => { const sd = i % 2 ? -1 : 1; herd(['deer', 'doe', 'doe'], 3 + Math.floor(r() * 3), s + r() * 60, sd * (12 + r() * 3), 11, 1.08); }); [1530, 1880, 3240].forEach((s) => herd('fox', 1, s + r() * 40, (r() < 0.5 ? 1 : -1) * 7.2, 0, 1.25, 1)); herd(['horse'], 6, 2420, 25, 28, 1); herd(['deer', 'doe', 'doe', 'doe'], 6, 2740, 19, 24, 1.08); herd(['horse'], 4, 2880, 24, 20, 1); }
    else { herd('sheep', 15, 2300, 21, 34, 1.05); herd('cow', 7, 2480, 24, 34, 1); herd('horse', 5, 2660, 19, 22, 1, 1); herd('sheep', 12, 2850, 22, 30, 1.05); herd('cow', 5, 1560, 17, 20, 1); herd(['deer', 'doe', 'doe'], 4, 1850, -14, 14, 1.05); herd('horse', 4, 3200, 17, 20, 1); }
    beasts.forEach((b) => { b.s += n * LAP; }); stands.forEach((b) => { b.s += n * LAP; });
    return { chunks, beasts, stands };
  }

  /* ---- 장면 열기 ---- */
  const GRID = (() => { // 길 폭은 -1~1, 그 밖은 떨어진 거리(m)
    const side = [0, 0.035, 0.6, 1.3, 2, 2.8, 3.6, 4.6, 6, 8, 10.5, 14, 18, 23, 30, 39, 50, 64, 82, 106, 138, 180, 236, 310, 410, 560], xs = [...side.slice(1).reverse().map((a) => [-1, a]), [-1, 0], [-0.6, 0], [-0.2, 0], [0.2, 0], [0.6, 0], [1, 0], ...side.slice(1).map((a) => [1, a])], zs = []; for (let z = -152; z <= 848; z += z < -40 ? 8 : z < 120 ? 2 : z < 320 ? 4 : 8) zs.push(z);
    const v = [], x = [], M = xs.length; zs.forEach((z) => xs.forEach(([a, b]) => v.push(a, b, z))); for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j; x.push(a, a + 1, a + M + 1, a, a + M + 1, a + M); }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(x), gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, n: x.length };
  })();
  const Pr = {}, prog = (k, v, f) => Pr[k] || (Pr[k] = program(v, f)), dark = (v) => v.replace('precision highp float;', '#define SHADOW\nprecision highp float;');
  const PROG = { tower: () => prog('tower', SH.towerV, SH.towerF), prop: () => prog('prop', SH.propV, SH.propF), leaf: () => prog('leaf', SH.leafV, SH.leafF), car: () => prog('car', SH.carV, SH.carF), walk: () => prog('walk', SH.walkV, SH.walkF) };
  const SHADE = { tower: () => prog('tower~', dark(SH.towerV), SH.darkF), prop: () => prog('prop~', dark(SH.propV), SH.darkF), leaf: () => prog('leaf~', dark(SH.leafV), SH.darkLeafF), car: () => prog('car~', dark(SH.carV), SH.darkF), walk: () => prog('walk~', dark(SH.walkV), SH.darkF) };
  const leafT = [null, null], shadows = [0, 1].map(() => { const t = gl.createTexture(), f = gl.createFramebuffer(), n = E.SHN; bind(0, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, n, n, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v)); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); return { t, f }; });
  const folk = (t) => ['a', 'b', 'c'].map((v, i) => get(`folk${t}${v}`, () => mesh(Kit.person(t === 0, i === 1, i === 1 ? 1 : i === 2 ? -1 : 0)))), umbrella = () => get('umbrella', () => mesh(Kit.umbrella())), beast = (k) => get(`beast${k}`, () => mesh(Kit.beast(Kit.BEASTS[k])));
  const ego = () => get('ego', () => mesh(Kit.car('sedan'))), cabin = () => get('cabin', () => mesh(Kit.cabin())), helm = () => get('helm', () => mesh(Kit.wheel())), rear = () => get('rear', () => mesh(Kit.rear()));
  const glow = (() => { const vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); [6, 7, 8].forEach((a, i) => { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(a, 1); }); gl.bindVertexArray(null); return { vao, load(a) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.DYNAMIC_DRAW); this.n = a.length / 12; } }; })();
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  let W = null, view = null, back = null, drops = 0;
  function open(seed) {
    const h = (n) => { const x = Math.sin((seed % 99991) * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); }, t = (seed % 64) % THEMES.length, was = W && W.seed === seed ? W : null;
    W = { seed, t, P: THEMES[t], label: THEMES[t].label, S: was ? was.S : LAP * 4 + (asked.has('s') ? +asked.get('s') : h(11) * LAP), X: 0, Z: 0, v: 15, laps: new Map(), q: null, steer: 0, near: {}, far: {} };
    if (was) { W.X = was.X; W.Z = was.Z; } leafT[t] = leafT[t] || leaves(t === 0); return W;
  }
  const lapOf = (n) => { let l = W.laps.get(n); if (!l) { l = plant(W, n); W.laps.set(n, l); W.laps.forEach((_, k) => { if (Math.abs(k - n) > 2) W.laps.delete(k); }); } return l; };
  // 차가 40m 나아갈 때마다 보이는 구간의 물건을 다시 모읍니다
  function gather(tier) {
    const q = Math.floor(W.S / CH); if (W.q === q && W.tier === tier) return; W.q = q; W.tier = tier; W.base = q * CH; const N = {}, F = {}, thin = tier > 1 ? 0.5 : tier ? 0.75 : 1;
    for (let c = q - BACK; c <= q + AHEAD; c++) { const m = lapOf(Math.floor((c * CH + 1) / LAP)).chunks.get(c), prev = lapOf(Math.floor((c * CH + CH - 1) / LAP)).chunks.get(c); [m, prev !== m ? prev : null].forEach((g) => { if (!g) return; const close = c >= q - 1 && c <= q + NEAR; for (const k in g) { const to = [], src = g[k], cut = KINDS[k][2] === 'leaf' && thin < 1; if (modes[k] === 3 ? c >= q - 1 && c <= q + GROW : close) to.push(N); if (modes[k] === 1 || (!modes[k] && !close)) to.push(F); to.forEach((o) => { const a = o[k] || (o[k] = []); for (let i = 0; i < src.length; i += 12) { if (cut && src[i + 8] > thin) continue; for (let j = 0; j < 12; j++) a.push(j === 1 ? src[i + 1] - W.base : src[i + j]); } }); } }); }
    W.near = {}; W.far = {}; for (const k in N) { near(k).load(N[k]); W.near[k] = near(k); } for (const k in F) { far(k).load(F[k]); W.far[k] = far(k); }
  }

  /* 움직이는 것들: 다른 차, 사람, 동물 */
  function stir(T, v, wet) {
    const lists = {}, add = (m, u, S, yaw, k, col, g, c) => { let l = lists[m.id || (m.id = Math.random())]; if (!l) l = lists[m.id] = { m, a: [] }; l.a.push(u, S - W.base, yaw, k, ...col, g, ...c); }, S = W.S, cars = [], glows = [], A = lapOf(Math.floor(S / LAP)), B = lapOf(Math.floor((S + 600) / LAP)), C = lapOf(Math.floor((S - 95) / LAP)), cold = W.t === 0;
    // 마주 오는 차: 일정한 간격으로 흘러옵니다
    const gap = 132, vo = 15.5, o0 = Math.ceil((S - 170 + vo * T) / gap), names = ['sedan', 'suv', 'sedan', 'van', 'suv']; for (let i = o0; i < o0 + 9; i++) { const h = hash(i * 3.1), s = i * gap + (h - 0.5) * 74 - vo * T; if (hash(i * 9.7) < 0.25) continue; cars.push({ k: names[Math.floor(hash(i * 5.3) * 5)], u: -LANE, s, yaw: Math.PI, col: PAINT[Math.floor(h * 10)], roll: T * vo / 0.345, br: 0 }); }
    [[62, 9, 0.071, 0.3], [205, 26, 0.043, 0.62], [-34, 7, 0.06, 0.12]].forEach(([d, a, w, h], i) => { const s = S + d + a * Math.sin(T * w + i * 2), h2 = (hash(W.seed % 997 + i) + h) % 1; cars.push({ k: names[Math.floor(h2 * 5)], u: LANE, s, yaw: 0, col: PAINT[Math.floor(h2 * 10)], roll: s / 0.345, br: Math.cos(T * w + i * 2) < -0.55 ? 1 : 0 }); });
    W.moving = { near: {}, far: {} }; cars.forEach((c) => [true, false].forEach((close) => { const d = c.s - S; if (close ? d < -PASS[3] || d > PASS[1] : d > -PASS[2] && d < PASS[0]) return; const o = close ? W.moving.near : W.moving.far, m = get(`mv${c.k}${close ? '+' : '-'}`, () => mesh(Kit.car(c.k, close))); (o[c.k] || (o[c.k] = { m, a: [] })).a.push(c.u, c.s - W.base, c.yaw, 1, ...c.col, 0, c.roll % TAU, 0, c.br, 0); })); [W.moving.near, W.moving.far].forEach((o) => { for (const k in o) { o[k].m.load(o[k].a); o[k] = o[k].m; } });
    // 인도를 걷는 사람들
    // 도심 끝(20m, 1300m)에서는 모퉁이를 돌아 건물 뒤로 들어갑니다
    const corner = (s, u, yaw) => {
      const n = Math.floor((s + 400) / LAP), t = s - n * LAP, a = Math.abs(u), sd = Math.sign(u), end = t < 660 ? -1 : 1, at = end < 0 ? 20 - (10.3 - a) : 1300 + (10.3 - a), e = (t - at) * end; if (e <= 0) return [u, s, yaw, 1];
      const L = 37 - a, out = (yaw === 0) === (end > 0), side = (out ? 1 : -1) * sd * Math.PI / 2, wrap = (d) => d - TAU * Math.round(d / TAU); if (e < L) return [sd * (a + e), n * LAP + at, yaw + wrap(side - yaw) * step(0, 1.1, e), 1];
      return [sd * 37, n * LAP + at - end * (e - L), side + wrap(yaw + Math.PI - side) * step(0, 1.1, e - L), step(9, 7, e - L)];
    };
    const people = folk(W.t), stream = (sd, dir, a, sp, gapP) => { const o = Math.ceil((S - 82 - dir * sp * T) / gapP), n = Math.ceil(334 / gapP); for (let i = o; i < o + n; i++) { const id = i * 7.7 + sd * 31 + dir * 13 + a * 5, h = hash(id), s = i * gapP + (h - 0.5) * gapP * 0.9 + dir * sp * T; const d = s - S; if (d > 250 || hash(id + 1) < 0.22) continue; const m = hash(id + 2), kid = m > 0.93, k = kid ? 0.70 : 0.93 + m * 0.14, u = sd * (7.45 + a + (hash(id + 3) - 0.5) * 0.7), way = dir > 0 ? 0 : Math.PI, [cu, cs, cy, vis] = corner(s, u, way), ph = TAU * T * sp / (1.42 * k) + h * 9; if (vis <= 0) continue; add(people[Math.floor(hash(id + 4) * 3)], cu, cs, cy, k, [vis, 1, 1], 1, [ph, 1, 0, hash(id + 5)]);
      if (wet > 0.12 && hash(id + 6) < 0.72 && !kid) add(umbrella(), cu, cs, cy, k * step(0.12, 0.3, wet), [vis, 1, 1], 1, [ph, 0, 0, hash(id + 7)]); else if (hash(id + 8) < 0.13) { const c = corner(s + dir, u - sd * 0.78, way); add(beast(hash(id + 9) < 0.5 ? 'dog' : 'pup'), c[0], c[1], c[2], c[3] * step(245, 195, d) * step(0.3, 0.12, wet * (hash(id + 6) < 0.72 ? 1 : 0)), [1, 1, 1], 1, [T * 9 + h * 7, 0.8, 0.1, h]); } } };
    stream(1, 1, 2.1, 1.32, 5.4); stream(1, -1, 3.3, 1.22, 6.1); stream(-1, -1, 2.1, 1.32, 5.8); stream(-1, 1, 3.3, 1.24, 6.6);
    [...new Set([C, A, B])].forEach((L) => {
      L.stands.forEach((p) => { if (p.s > S - 82 && p.s < S + 250) { add(people[p.v], p.u, p.s, p.yaw + 0.2 * Math.sin(T * 0.3 + p.h * 9), 0.92 + p.h * 0.15, [1, 1, 1], 1, [T * 0.7 + p.h * 9, 0.05, 0, p.h]); if (wet > 0.12 && p.h < 0.6) add(umbrella(), p.u, p.s, p.yaw, 0.95 * step(0.12, 0.3, wet), [1, 1, 1], 1, [0, 0, 0, p.h]); } });
      L.beasts.forEach((b) => { const run = b.mode === 1, fox = b.kind === 'fox', s = run ? b.s + (S - b.s) * (fox ? 0.26 : 0.42) : b.s; if (s < S - 90 || s > S + 335) return; if (run) { add(beast(b.kind), b.u, s, 0.03, b.k, [1, 1, 1], 1, [(s * (fox ? 3.26 : 1.16)) % TAU + b.h * 6, 1.15, 0.12, b.h]); return; } const w = Math.sin(T * 0.13 + b.h * 40), go = step(0.72, 0.95, w), down = step(0.1, -0.35, Math.sin(T * 0.21 + b.h * 70)); add(beast(b.kind), b.u, b.s, b.yaw + Math.sin(T * 0.05 + b.h * 20) * 0.5, b.k, b.kind === 'horse' ? [[1, 1, 1], [0.55, 0.5, 0.5], [1.9, 1.8, 1.6]][Math.floor(b.h * 3)] : [1, 1, 1], 1, [T * 5 + b.h * 9, go * 0.35, mix(0.05, b.kind === 'deer' || b.kind === 'doe' || b.kind === 'horse' ? 1.15 : 0.75, down * (1 - go)), b.h]); });
    });
    W.folk = []; W.beasts = []; for (const k in lists) { const { m, a } = lists[k]; m.load(a); (people.includes(m) || m === cache.umbrella ? W.folk : W.beasts).push(m); }
    W.cars = cars; return { glows };
  }
  function glows(lit, T) {
    const a = [], L = W.P.lamp, S = W.S, on = (u, s, y, k, c, al = 0) => { const f = step(SEE[0], SEE[1], s - S) * step(-150, -110, s - S); if (f > 0) a.push(u, s - W.base, y, k, ...mul3(c, f), al, 0, 0, 0, 0); }, pool = (u, s, w, l, c) => a.push(u, s - W.base, 0, 1, ...c, 0, 0, 1, w, l);
    if (lit > 0.02) { const k0 = Math.floor((S - 150) / 16); for (let k = k0; k < k0 + 62; k++) { const s = k * 16, sd = k % 2 ? -1 : 1; if (cityOf(s) > 0.5) on(sd * (halfW(s) - 1.42), s, 7.5, 0.95, mul3(L, 0.55 * lit)); }
      W.cars.forEach((c) => { const d = c.s - S; if (d < -150) return; const f = c.yaw ? -1 : 1, y = CARS[c.k].ly[0]; [-1, 1].forEach((x) => { if (f < 0) on(c.u + x * 0.66, c.s - 2.32, y, 0.55 + Math.min(d * 0.006, 1.2), mul3([1, 0.94, 0.84], 1.15 * lit)); else on(c.u + x * 0.68, c.s - 2.34, CARS[c.k].ly[1], 0.34 + c.br * 0.3, mul3([1, 0.04, 0.02], (0.35 + c.br * 0.7) * lit)); }); if (f < 0) pool(c.u, c.s - 9.5, 1.9, 7, mul3([1, 0.92, 0.80], 0.10 * lit)); else pool(c.u, c.s - 3.7, 1.1, 1.8, mul3([1, 0.05, 0.03], 0.05 * lit)); });
      pool(W.u, S - 3.6, 1.15, 1.9, mul3([1, 0.05, 0.03], 0.055 * lit)); }
    if (W.wink) { [-1, 1].forEach((x) => on(W.u + x * 0.70, S - 2.36, CARS.sedan.ly[1], 0.62, mul3([1, 0.36, 0.03], 0.75))); pool(W.u, S - 3.7, 1.5, 2.2, mul3([1, 0.36, 0.03], 0.05 + 0.06 * lit)); }
    const c0 = Math.floor((S - 290) / 272); for (let k = c0; k < c0 + 5; k++) { const s = 136 + 272 * k + 18; if (cityOf(s) > 0.6) [-3.4, -5.9].forEach((x) => on(7.45 + 0.6 + x + 0.36, s - 0.25, 5.89, 0.5, mul3([0.05, 0.9, 0.42], 0.35 + 0.35 * lit))); }
    glow.load(a.length ? a : new Array(12).fill(0));
  }

  /* ---- 차를 두 번 누르면 비상등으로 인사하고, 번호판에 인사말이 잠깐 나옵니다 ---- */
  const hello = { at: -1e6, n: 0, fold: 1, words: { ko: ['고마워요', '안전 운전', '천천히 가요', '좋은 하루'], en: ['THANKS', 'DRIVE SAFE', 'TAKE IT EASY', 'NICE DAY'], ja: ['ありがとう', '安全運転', 'ゆっくり行こう', 'よい一日を'], zh: ['谢谢', '安全驾驶', '慢慢来', '祝你愉快'] } }; let carBox = null;
  function greet(still) {
    const s = (performance.now() - hello.at) / 1000, last = 6.4; if (s > last + 1) { hello.fold = 1; W.wink = 0; signs.mine('gnuinu'); return; } if (still) return;
    const words = hello.words[window.Lang ? window.Lang.id : 'ko'], turn = (a) => Math.abs(Math.cos(clamp((s - a) / 0.5, 0, 1) * Math.PI)); // 판이 한 번 뒤집히며 글이 바뀝니다
    W.wink = s < 5.1 ? step(0, 0.10, s % 0.85) * step(0.50, 0.40, s % 0.85) : 0; if (calm.matches) W.wink = s < last ? 0.8 : 0; hello.fold = calm.matches ? 1 : Math.min(turn(0.35), turn(last)); signs.mine(s > (calm.matches ? 0 : 0.6) && s < last + 0.25 ? words[hello.n % words.length] : 'gnuinu');
  }
  canvas.style.touchAction = 'manipulation'; let tapped = -1e6;
  canvas.addEventListener('click', (e) => {
    if (!carBox || document.body.classList.contains('open')) return; const [m, local] = carBox, xs = [], ys = [];
    for (let i = 0; i < 8; i++) { const [x, y, z] = local(i & 1 ? 0.95 : -0.95, i & 2 ? 1.5 : 0, i & 4 ? 2.4 : -2.4), q = [0, 1, 3].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]); xs.push((q[0] / q[2] * 0.5 + 0.5) * canvas.clientWidth); ys.push((0.5 - q[1] / q[2] * 0.5) * canvas.clientHeight); }
    if (e.clientX < Math.min(...xs) || e.clientX > Math.max(...xs) || e.clientY < Math.min(...ys) || e.clientY > Math.max(...ys)) { tapped = -1e6; return; }
    const t = performance.now(); if (t - tapped > 500) { tapped = t; return; } tapped = -1e6; if (t - hello.at < 7400) return; hello.at = t; hello.n = Math.floor(Math.random() * 4); if (store.get('hello') === null) { hello.n = 0; store.set('hello', '1'); }
    if (calm.matches) { window.Sea.setWeather({}); setTimeout(() => window.Sea.setWeather({}), 7500); }
  });

  /* ---- 그리기 ---- */
  function boards(w, h, tier) {
    if (view && view.w === w && view.h === h && view.tier === tier) return view; if (view) { view.all.forEach((b) => b.free()); gl.deleteTexture(view.flat.t); gl.deleteTexture(view.flat.z); gl.deleteFramebuffer(view.flat.f); }
    view = screen(w, h); view.tier = tier; const rw = w >> 1, rh = h >> 1; view.refl = target(rw, rh, { depth: true }); bind(0, view.refl.tex[0]); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); view.all.push(view.refl);
    const t = texture(w, h, gl.RGBA16F, gl.LINEAR), z = texture(w, h, gl.DEPTH_COMPONENT24, gl.NEAREST, null, [gl.DEPTH_COMPONENT, gl.UNSIGNED_INT]), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, z, 0); view.flat = { t, z, f }; return view;
  }
  const lens = (tan, asp, n, f) => new Float32Array([1 / (tan * asp), 0, 0, 0, 0, 1 / tan, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]);
  const sees = (eye, fwd, tan, asp, n, f) => { const z = norm(mul3(fwd, -1)), x = norm(cross([0, 1, 0], z)), y = cross(z, x); return { eye, fwd: mul3(z, -1), right: x, up: y, cam: new Float32Array([...x, ...y, ...z]), vp: mul(lens(tan, asp, n, f), look(eye, fwd, [0, 1, 0])), tan: [tan * asp, tan], nf: [n, f] }; };
  function lightBox(key, c, R, W0) { // 그림자가 떨리지 않게 칸에 맞춥니다
    const z = key, x = norm(cross(Math.abs(z[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0], z)), y = cross(z, x), px = 2 * R / E.SHN, snap = (a) => { const w = dot(a, [W0[0], 0, W0[1]]), q = dot(a, c) + w; return Math.round(q / px) * px - w; }, cx = snap(x), cy = snap(y), cz = dot(z, c), D = 260;
    return new Float32Array([x[0] / R, y[0] / R, -z[0] / D, 0, x[1] / R, y[1] / R, -z[1] / D, 0, x[2] / R, y[2] / R, -z[2] / D, 0, -cx / R, -cy / R, cz / D, 1]);
  }
  const tri = (n = 3) => { gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES, 0, n); };
  function render(dt, st) {
    const T = st.T, tier = st.tier, [w, h] = fit([2.6e6, 1.5e6, 0.95e6, 0.6e6][tier]); if (!w) return; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const v = boards(w, h, tier), asp = v.asp, wide = clamp((asp - 0.45) / 0.75, 0, 1), cold = W.t === 0, first = seat;
    /* 달리기 */
    const e = 1 - Math.exp(-dt / 1.6); for (const k in now) now[k] += (E.goal[k] - now[k]) * (dt > 1 ? 1 : e);
    const c = cityOf(W.S + 30), want = mix(cold ? 19 : 20.5, 12.2, c) * (1 - now.rain * 0.1 - now.fog * 0.12); W.v += (want - W.v) * Math.min(1, dt * 0.3); if (!calm.matches && !st.still && dt < 1) { const d = W.v * dt, m = bend(W.S + d / 2); W.S += d; W.X += Math.sin(m) * d; W.Z -= Math.cos(m) * d; }
    const S = W.S, W0 = WRAP * Math.floor((S - 600) / WRAP), uS = S - W0; layRoad(S); gather(tier); W.u = LANE + 0.07 * Math.sin(T * 0.31); const kap = (bend(S + 6) - bend(S - 6)) / 12, th = bend(S); W.steer += (kap - W.steer) * Math.min(1, dt * 3 + (dt < 0.001 ? 1 : 0)); stir(T, W.v, Math.max(now.rain, now.snow * 0.8));
    /* 빛 */
    pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 2.5); pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 2.5);
    const s = solar(wide, [cold ? -62 : -58, 34]), L = grade(s, W.P.dusk), lit = L.lampOn, snowG = clamp(cold ? 0.80 + now.snow * 0.25 - now.rain * 0.55 : now.snow * 0.8, 0, 1), wet = now.rain, damp = Math.max(wet, 0.62 * snowG);
    const k = mix(1, cold ? 1.0 : 1.06, 1), key = L.key, keyC = mul3(L.keyC, (L.moonKey ? 1.1 : 1.45) * k), ambU = add3(mul3(L.ambU, 0.86), mul3(cold ? [0.010, 0.014, 0.024] : [0.014, 0.013, 0.018], L.night)), ambD = mix3(mul3(L.ambD, 0.72), mul3(L.ambU, 0.75), snowG * (1 - c) * 0.6);
    greet(st.still);
    /* 카메라 */
    const F = (a) => [Math.sin(a), 0, -Math.cos(a)], carP = place(W.u, 0, 0), carF = F(th), carR = [Math.cos(th), 0, Math.sin(th)], local = (x, y, z) => add3(add3(carP, mul3(carR, x)), [-carF[0] * z, y, -carF[2] * z]); let cam;
    const hum = 0.004 * (Math.sin(T * 9.1) + Math.sin(T * 13.7)) * (st.still ? 0 : 1);
    if (first) { const eye = local(-0.37, 1.175 + hum * 0.5, mix(0.24, 0.20, wide)), yaw = bend(S + 22) - th, a = th + yaw * 0.6 + pointer.sx * 0.20 + mix(0.10, 0.05, wide), p = -0.045 - pointer.sy * 0.08 - mix(0.03, 0, wide); cam = sees(eye, [Math.sin(a) * Math.cos(p), Math.sin(p), -Math.cos(a) * Math.cos(p)], Math.tan(mix(33, 24.5, wide) * Math.PI / 180), asp, 0.07, 4200); }
    else { const D = mix(8.6, 6.7, wide), o = pointer.sx * 0.34 + 0.10 * Math.sin(T * 0.05), ab = bend(S - 5) * 0.7 + th * 0.3 + o, eye = add3(carP, [-Math.sin(ab) * D, mix(2.7, 2.02, wide) - pointer.sy * 0.55 + hum, Math.cos(ab) * D]), aim = add3(place(W.u * 0.86, 0, 11), [0, mix(0.9, 1.35, wide), 0]); aim[0] = mix(aim[0], carP[0] + Math.sin(ab) * 8, 0.45); aim[2] = mix(aim[2], carP[2] - Math.cos(ab) * 8, 0.45); cam = sees(eye, norm(aim.map((q, i) => q - eye[i])), Math.tan(mix(29, 21.5, wide) * Math.PI / 180), asp, 0.25, 4200); }
    const hy = CARS.sedan.ly[0], hz = -2.3, W2 = [W.X, W.Z], SM = [lightBox(key, local(0, 0, first ? -16 : -12), 26, W2), lightBox(key, place(0, 0, 62), 105, W2)];
    const all = {
      uZen: L.zen, uMid: L.mid, uHor: L.hor, uGlow: mul3(L.glow, L.open * 0.8 + 0.2), uSun: s.sun, uSunC: L.sunCol.some((x) => x > 0) ? L.sunCol : L.sunC, uMoon: s.moon, uMoonC: L.moonC, uFogC: L.fogC, uCover: now.cover, uNight: L.night, uAur: cold ? L.night * (1 - now.cover * 0.9) * (1 - now.fog) * step(1700, 2100, ((S % LAP) + LAP) % LAP) * 0.55 : 0, uT: T,
      uHaze: 0.00042 * (1 + now.fog * 6 + now.rain * 1.6 + now.snow * 2 + L.gray * 0.4), uFog: 1 / (760 - 610 * clamp(now.fog + now.snow * 0.55 + now.rain * 0.4, 0, 1)),
      uS, uTheme: W.t, uPathO: pathO, uOff: W.base - S, uMirror: 0, uEye: cam.eye, uKey: key, uKeyC: keyC, uAmbU: ambU, uAmbD: ambD, uLampC: W.P.lamp, uLit: lit, uHead: lit, uWet: wet, uSnowG: snowG, uHL: local(-0.68, hy, hz), uHR: local(0.68, hy, hz), uHF: norm([carF[0], -0.035, carF[2]]), uSM0: SM[0], uSM1: SM[1], uTurnA: th, uTurnB: kap, uWind: now.wind, uRim: W.P.rim, uGrade: W.P.grade,
      uBlink: W.wink, uFold: hello.fold, uSee: SEE, uBand: BAND, uLod: 0, uPathT: 0, uNoise: 1, uSh0: 2, uSh1: 3, uLeafT: 4, uSign: 5, uRefl: 6, uDash: 7, uBack: 8,
    };
    const units = () => { bind(0, pathT); bind(1, noise); bind(2, shadows[0].t); bind(3, shadows[1].t); bind(4, leafT[W.t]); bind(5, signs.tex); }, go = (p, more) => { use(p); set(all); if (more) set(more); };
    ego().load([W.u, S - W.base, 0, 1, ...W.P.paint, 0, (S / 0.345) % TAU, kap * 9, 0, hum * 0.4]); glows(lit, T); carBox = first ? null : [cam.vp, local];
    /* 그림자 */
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    const flock = (more) => { const T0 = more.cast ? SHADE : PROG; W.folk.length && (go(T0.walk(), { uFolk: 1, uSee: [245, 195, -80, -62], ...more }), W.folk.forEach((m) => m.draw())); W.beasts.length && (go(T0.walk(), { uFolk: 0, uSee: [330, 250, -88, -64], ...more }), W.beasts.forEach((m) => m.draw())); };
    const lay = (set0, more, skip) => { const by = {}; for (const kk in set0) (by[KINDS[kk][2]] || (by[KINDS[kk][2]] = [])).push(kk); ['tower', 'car', 'prop', 'leaf'].forEach((b) => { if (!by[b] || (skip && skip.includes(b))) return; go((more && more.cast ? SHADE : PROG)[b](), more); by[b].forEach((kk) => { if (b === 'car') set({ uGl: CARS[kk].gl, uLy: CARS[kk].ly, uMine: 0 }); if (skip && skip.includes(kk)) return; const m = modes[kk], c = more && more.cast; set({ uLod: m === 1 && (set0 === W.far || set0 === W.moving.far) ? 2 : m, uBand: m === 3 ? RISE : set0 === W.moving.near || set0 === W.moving.far ? PASS : BAND, uSee: c && b !== 'tower' ? [190, 185, -70, -65] : SEE }); set0[kk].draw(); }); }); };
    units(); const sun = keyC[1] > 0.004;
    shadows.forEach((sh, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, sh.f); gl.viewport(0, 0, E.SHN, E.SHN); gl.clear(gl.DEPTH_BUFFER_BIT); if (!sun || (i && tier > 2)) return; gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2.2, 4); bind(2, null); bind(3, null); const more = { uVP: SM[i], cast: true }; lay(W.near, more, ['tuft0', 'tuft1', 'awning'].slice(i ? 0 : 2)); lay(W.moving.near, more); lay(W.far, more, i ? ['wire', 'awning', 'sign', 'blade', 'boat', 'turbine'] : ['car', 'prop', 'leaf']); if (!i || tier < 2) flock(more); go(SHADE.car(), more); ego().draw(); gl.disable(gl.POLYGON_OFFSET_FILL); });
    units(); const mirrorS = [CARS.sedan.gl, CARS.sedan.ly];
    /* 하늘과 땅과 물건: 거울(젖은 길), 룸미러, 본 화면이 함께 씁니다 */
    const sky = (cm, flip) => { gl.disable(gl.DEPTH_TEST); gl.depthMask(false); const m = flip ? cm.cam.map((q, i) => (i % 3 === 1 ? -q : q)) : cm.cam; go(prog('sky', quadV, SH.skyF), { uCam: m, uTan: cm.tan, uPhase: s.mphase, uFlip: 1, uStars: L.night * (1 - now.cover) * (1 - now.fog), uMoonV: s.mshow, uDrift: (world.ms / 1000) % 1e5 }); tri(); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); };
    const mine = (more) => { go(PROG.car(), more); set({ uGl: mirrorS[0], uLy: mirrorS[1], uMine: first ? 2 : 1 }); ego().draw(); };
    const lights = (cm, more) => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); go(prog('glow', SH.glowV, SH.glowF), { uVP: cm.vp, uRight: cm.right, uUp: cm.up, ...more }); gl.bindVertexArray(glow.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, glow.n); gl.disable(gl.BLEND); gl.depthMask(true); };
    const water = [-60, 100, 260, 420, 580, 740].some((d) => openOf(S + d) > 0.01);
    const ground = (cm, refl) => { go(prog('ground', SH.groundV, SH.groundF), { uVP: cm.vp, uOff: Math.floor(S / 8) * 8 - S, uRes: [w, h], uReflOn: refl, uTrack: [first ? 1e4 : W.u, 0, 0, 0] }); gl.bindVertexArray(GRID.vao); gl.drawElements(gl.TRIANGLES, GRID.n, gl.UNSIGNED_SHORT, 0); if (water) { go(prog('water', SH.waterV, SH.waterF), { uVP: cm.vp, uSea: SEA, uDriftP: [W.X % 4700, W.Z % 4700] }); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } };
    const mirror = damp > 0.02 && tier < 3;
    if (mirror) { gl.bindFramebuffer(gl.FRAMEBUFFER, v.refl.f); gl.viewport(0, 0, v.refl.w, v.refl.h); gl.clear(gl.DEPTH_BUFFER_BIT); sky(cam, true); const more = { uVP: cam.vp, uMirror: 1, uA2C: 0 }; lay(W.near, more, ['tuft0', 'tuft1', 'planter', 'bench', 'bin', 'rail', 'fence', 'marker', 'bush']); lay(W.far, more, ['tuft0', 'tuft1', 'bush', 'rail', 'fence', 'marker', 'wire', 'awning']); lay(W.moving.near, more); lay(W.moving.far, more); mine(more); if (tier < 2) flock(more); lights(cam, { uMirror: 1 }); bind(6, v.refl.tex[0]); gl.generateMipmap(gl.TEXTURE_2D); }
    if (first && (!back || (W.beat = (W.beat || 0) + 1) % 2 === 0 || st.still)) { if (!back) { back = target(480, 124, { depth: true }); units(); } gl.bindFramebuffer(gl.FRAMEBUFFER, back.f); gl.viewport(0, 0, back.w, back.h); gl.clear(gl.DEPTH_BUFFER_BIT); const cm = sees(local(0, 1.24, 1.9), [-carF[0], -0.03, -carF[2]], Math.tan(0.13), 480 / 124, 0.3, 4200), more = { uVP: cm.vp, uEye: cm.eye, uA2C: 0, uHead: 0 }; sky(cm, false); const keep = all.uEye; all.uEye = cm.eye; ground(cm, 0); lay(W.near, more, ['tuft0', 'tuft1', 'bench', 'bin']); lay(W.far, more, ['wire']); lay(W.moving.near, more); lay(W.moving.far, more); if (tier < 2) flock(more); lights(cm); all.uEye = keep; }
    const into = v.msaa ? v.msaa.f : v.flat.f; gl.bindFramebuffer(gl.FRAMEBUFFER, into); gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT); const more = { uVP: cam.vp, uA2C: v.msaa ? 1 : 0 };
    sky(cam, false); bind(6, v.refl.tex[0]);
    if (first) { dash.draw(Math.round(W.v * 3.6), S, T, W.P); bind(0, pathT); bind(7, dash.tex); bind(8, back.tex[0]); const at = [W.u, S - W.base, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0]; cabin().load(at); helm().load(at); rear().load(at); go(prog('cabin', SH.cabinV, SH.cabinF), { uVP: cam.vp, uAxis: [0, 0, 0, 0], uSteer: 0, uSlide: [0, 0, 0] }); cabin().draw(); set({ uAxis: [-0.37, 0.795, -0.34, 1], uSteer: -W.steer * 60 }); helm().draw(); set({ uAxis: [0, 0, 0, 0], uSteer: 0, uSlide: [Math.min(0, 0.64 * Math.tan(Math.min(1.2, Math.atan(cam.tan[0]) + mix(0.10, 0.05, wide))) - 0.37 - 0.162), mix(0.045, 0.022, wide), 0] }); rear().draw(); }
    mine(more); lay(W.moving.near, more); lay(W.near, more, ['leaf']); lay(W.moving.far, more); flock(more); lay(W.far, more, ['leaf']); ground(cam, mirror ? 1 : 0);
    if (v.msaa) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); lay(W.near, more, ['tower', 'car', 'prop']); lay(W.far, more, ['tower', 'car', 'prop']); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    /* 새, 빛무리, 비와 눈 */
    const birds = cold ? step(1480, 1800, S % LAP) * step(3390, 3080, S % LAP) : 1; if (birds > 0) { const o = openOf(S + 90), at = place(mix(26, -34, o), mix(24, 17, o) + 60 * (1 - birds), 105 + 30 * Math.sin(T * 0.05) + 640 * (1 - birds)); go(prog('bird', SH.birdV, SH.birdF), { uVP: cam.vp, uC: at, uSpan: cold ? 0.62 : 0.55, uFeather: cold ? [0.05, 0.05, 0.055] : [0.75, 0.75, 0.74] }); gl.bindVertexArray(none); gl.drawArraysInstanced(gl.TRIANGLES, 0, 24, cold ? 11 : 13); }
    lights(cam);
    const flurry = cold && now.rain < 0.05 ? Math.max(now.snow, 0.10 * step(0.2, 0.5, now.cover)) : now.snow, rainN = Math.round(now.rain * (tier > 1 ? 1500 : 3200)), snowN = Math.round(flurry * (tier > 1 ? 1700 : 3600)); if (rainN + snowN) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); const vel = mul3(carF, -W.v), rec = [-(W.X % 4420) , 0, -(W.Z % 5440)]; [[1, rainN], [0, snowN]].forEach(([mode, n]) => { if (!n) return; go(prog('drop', SH.dropV, SH.dropF), { uVP: cam.vp, uVel: vel, uMove: rec, uMode: mode, uC: mode ? [...add3(mul3(L.ambU, 0.9), [0.04, 0.045, 0.05]), 0.26] : [...add3(add3(mul3(L.ambU, 0.95), mul3(keyC, 0.25)), mul3(W.P.lamp, 0.12 * lit)), 0.85] }); gl.bindVertexArray(none); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n); }); gl.disable(gl.BLEND); gl.depthMask(true); }
    /* 마무리 */
    if (v.msaa) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, v.msaa.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, v.flat.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
    gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, v.main.f); gl.viewport(0, 0, w, h); bind(0, v.flat.t); bind(1, v.flat.z); bind(2, noise); use(prog('post', quadV, SH.postF)); set({ uA: 0, uDep: 1, uNoise: 2, uVP: cam.vp, uCam: cam.cam, uTan: cam.tan, uEye: cam.eye, uShift: mul3(carF, calm.matches ? 0 : W.v / 72), uCarP: carP, uCarF: carF, uGrade: W.P.grade, uNF: cam.nf, uFirst: first, uGlass: first ? now.rain : 0, uT: T, uAsp: asp, uWipe: T * 3.1, uTaps: calm.matches || tier > 2 ? 0 : tier > 1 ? 5 : 9, uTheme: W.t }); tri();
    finish({ ...v, msaa: null }, L.night, mix(0.10, 0.34, Math.max(L.night, lit * 0.6)), st.intro);
  }
  run({ tiers: 4, swift: true, open, render, info: () => ({ theme: W.P.id, s: Math.round(((W.S % LAP) + LAP) % LAP), v: W.v, size: view && [view.w, view.h] }) });
  /* 시점: 차 뒤(3인칭)와 운전석(1인칭). 단추, 둘러보기, V 키로 바꿉니다 */
  const seats = document.getElementById('seats'), swap = (k, keep = true) => { seat = k; if (keep) store.set('cam', k ? 'cabin' : 'chase'); if (seats) seats.querySelector(`input[value=${k ? 'cabin' : 'chase'}]`).checked = true; if (calm.matches && W) window.Sea.setWeather({}); };
  swap(seat, false); if (seats) seats.addEventListener('change', (e) => swap(e.target.value === 'cabin' ? 1 : 0)); const seatB = document.getElementById('seat'); if (seatB) seatB.addEventListener('click', () => swap(seat ? 0 : 1)); addEventListener('keydown', (e) => { if ((e.key === 'v' || e.key === 'V' || e.key === 'ㅍ') && !e.metaKey && !e.ctrlKey && !e.altKey) swap(seat ? 0 : 1); });
  Object.assign(window.Sea, { kinds: THEMES.map((t) => t.id), go: (s) => { W.S = LAP * 4 + s; W.q = null; }, cam: (k) => { if (k !== undefined) swap(k ? 1 : 0, false); return seat; } });
})();
