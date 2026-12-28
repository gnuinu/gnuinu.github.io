// 바닷속의 모형: 산호, 바위, 해초, 물고기, 고래, 거북, 가오리, 해파리를 코드로 빚습니다. 단위는 미터, 물고기의 앞은 -z입니다.
// 점마다 [자리 3, 방향 3, 색 3, 재질, 무늬 자리 u v, 흔들림, 그늘]
(() => {
  'use strict';
  const { sin, cos, PI, max, min, abs, sqrt, floor, hypot, atan2, exp, sign } = Math, TAU = PI * 2;
  const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const rng = (s) => { let a = (s ^ 0x9e3779b9) >>> 0; const f = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; for (let i = 0; i < 4; i++) f(); return f; };
  // 매끈한 3차원 잡음 (0~1)
  const H = (() => { const r = rng(41), t = new Float32Array(4096); for (let i = 0; i < 4096; i++) t[i] = r(); return (x, y, z) => t[(Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & 4095]; })();
  const noise = (x, y, z = 0) => { const i = floor(x), j = floor(y), k = floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), l = (c) => mix(mix(H(i, j, c), H(i + 1, j, c), u), mix(H(i, j + 1, c), H(i + 1, j + 1, c), u), v); return mix(l(k), l(k + 1), w); };
  const fbm = (x, y, z = 0, o = 4) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); n += a; a *= 0.5; x = x * 2.03 + 11.3; y = y * 2.03 + 5.7; z = z * 2.03 + 3.1; } return s / n; };

  class Kit {
    constructor() { this.v = []; this.x = []; this.n = 0; this.col = [1, 1, 1]; this.mat = 0; }
    ink(col, mat = 0) { this.col = col; this.mat = mat; return this; }
    put(p, n, u = 0, v = 0, sway = 0, ao = 1) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], this.col[0], this.col[1], this.col[2], this.mat, u, v, sway, ao); return this.n++; }
    // 가로줄마다 점을 돌려주는 함수로 면을 짭니다. f(i, j) -> [자리, u, v, 흔들림, 그늘]
    sheet(rows, cols, f, { wrap = false, flip = false } = {}) {
      const P = [], b = this.n; for (let i = 0; i <= rows; i++) { P.push([]); for (let j = 0; j <= cols; j++) P[i].push(f(i, j)); }
      const at = (i, j) => P[clamp(i, 0, rows)][wrap ? (j + cols) % cols : clamp(j, 0, cols)][0];
      for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { let n = cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, j + 1), at(i, j - 1))); if (hypot(...n) < 1e-12) n = i ? sub(at(rows, 0), at(rows - 1, 0)) : sub(at(0, 0), at(1, 0)); n = unit(n); if (flip) n = mul(n, -1); const q = P[i][j]; this.put(q[0], n, q[1], q[2], q[3], q[4] ?? 1); }
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = b + i * (cols + 1) + j, c = a + cols + 1; this.x.push(a, a + 1, c, a + 1, c + 1, c); } return this;
    }
    // 길을 따라가는 관. pts = [[자리, 굵기, v, 흔들림, 그늘]]. 끝은 둥글게 닫습니다
    tube(pts, seg = 6, round = true) {
      let side = null; const L = pts.length, rings = pts.map((q, i) => { const d = unit(sub(pts[min(L - 1, i + 1)][0], pts[max(0, i - 1)][0])); let u = side ? sub(side, mul(d, dot(side, d))) : cross(abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], d); u = unit(u); side = u; return { q, u, w: cross(d, u), d }; });
      const b = this.n; rings.forEach(({ q, u, w }) => { for (let j = 0; j <= seg; j++) { const a = (j / seg) * TAU, n = add(mul(u, cos(a)), mul(w, sin(a))); this.put(add(q[0], mul(n, q[1])), n, j / seg, q[2], q[3] || 0, q[4] ?? 1); } });
      for (let i = 0; i < L - 1; i++) for (let j = 0; j < seg; j++) { const a = b + i * (seg + 1) + j, c = a + seg + 1; this.x.push(a, a + 1, c, a + 1, c + 1, c); }
      if (round) { const e = rings[L - 1], q = e.q, t = this.put(add(q[0], mul(e.d, q[1] * 0.8)), e.d, 0.5, q[2], q[3] || 0, q[4] ?? 1), s = b + (L - 1) * (seg + 1); for (let j = 0; j < seg; j++) this.x.push(s + j, s + j + 1, t); } return this;
    }
    ball(o, rx, ry = rx, rz = rx, seg = 12, rows = 8, f = null, from = -PI / 2) { return this.sheet(rows, seg, (i, j) => { const e = mix(from, PI / 2, i / rows), a = (j / seg) * TAU, d = [cos(e) * cos(a), sin(e), cos(e) * sin(a)], k = f ? f(d) : 1; return [[o[0] + d[0] * rx * k, o[1] + d[1] * ry * k, o[2] + d[2] * rz * k], j / seg, i / rows, 0, mix(0.35, 1, sm(-0.5, 0.6, d[1]))]; }, { wrap: true }); }
    done() { return { v: new Float32Array(this.v), x: new Uint32Array(this.x) }; }
  }

  /* ---- 산호 ---- u, v 의 v 는 밑동 0, 끝 1. 끝은 셰이더가 밝게 칠합니다 */
  const M = {};
  // 사슴뿔산호: 가지가 위로 갈라지며 자랍니다
  M.stag = (s, fine) => {
    const k = new Kit(), r = rng(s), seg = [3, 4, 6][fine], top = fine ? 3 : 2, grow = (p, d, rad, len, lv) => {
      const n = fine > 1 ? 4 : 2, pts = [], bend = unit([r() - 0.5, 0.9, r() - 0.5]); let q = p, e = d; const mids = [];
      for (let i = 0; i <= n; i++) { const t = i / n, y = q[1]; pts.push([q, rad * mix(1, 0.62, t) * (1 + 0.12 * (r() - 0.5)), clamp(mix(lv / (top + 1), (lv + 1) / (top + 1), t) + (lv > 1 ? 0.12 * t : 0)), 0, sm(-0.05, 0.42, y) * 0.75 + 0.25]); if (i > 0 && i < n) mids.push([q, e]); if (i < n) { e = unit(add(e, mul(bend, 0.22 / n))); q = add(q, mul(e, len / n)); } }
      k.tube(pts, seg, fine > 0); if (lv >= top) return; const kids = lv === 0 ? 3 : 2 + (r() < 0.45 ? 1 : 0), a0 = r() * TAU, side = unit(cross(e, [0.3, 0.2, 0.9])), up = cross(side, e);
      for (let i = 0; i < kids; i++) { const a = a0 + (i / kids) * TAU + r() * 0.7, w = mix(0.45, 0.85, r()), nd = unit(add(add(mul(e, cos(w)), mul(add(mul(side, cos(a)), mul(up, sin(a))), sin(w))), [0, 0.28, 0])); grow(q, nd, rad * mix(0.62, 0.75, r()), len * mix(0.62, 0.95, r()), lv + 1); }
      if (lv < top && fine && mids.length) mids.forEach(([m, md]) => { if (r() < 0.5) { const a = r() * TAU, nd = unit(add(mul(md, 0.5), [cos(a) * 0.9, 0.5, sin(a) * 0.9])); grow(m, nd, rad * 0.55, len * mix(0.35, 0.6, r()), top); } });
    };
    const stems = fine ? 8 : 7; for (let i = 0; i < stems; i++) { const a = (i / stems) * TAU + r(), w = i ? mix(0.4, 1.05, r()) : 0.1; grow([cos(a) * 0.09, -0.06, sin(a) * 0.09], unit([cos(a) * sin(w), cos(w), sin(a) * sin(w)]), 0.036, mix(0.2, 0.31, r()), 0); } return k.done();
  };
  // 탁자산호: 넓은 판 위에 짧은 가지가 빽빽합니다
  M.table = (s, fine) => {
    const k = new Kit(), r = rng(s), rim = (a) => 1 + 0.16 * sin(a * 2 + s) + 0.09 * sin(a * 5 + s * 1.7) + 0.05 * sin(a * 11 + s), top = (x, z) => 0.34 + 0.06 * noise(x * 2.4 + s, z * 2.4) + 0.05 * hypot(x, z);
    k.sheet(4, 12, (i, j) => { const t = i / 4, a = (j / 12) * TAU, w = mix(0.13, 0.34, t * t); return [[cos(a) * w, mix(-0.1, 0.32, t), sin(a) * w], j / 12, 0.05, 0, mix(0.4, 0.25, t)]; }, { wrap: true });
    const R = fine ? 7 : 4, C = fine ? 44 : 22; for (const under of [0, 1]) k.sheet(R, C, (i, j) => { const t = i / R, a = (j / C) * TAU, w = t * rim(a), x = cos(a) * w, z = sin(a) * w; return [[x, top(x, z) - (under ? 0.05 * (1 - t * t) + 0.012 : 0), z], j / C, under ? 0 : mix(0.2, 0.65, t), 0, under ? 0.18 : 0.62 + 0.2 * t]; }, { wrap: true, flip: !!under });
    const n = [90, 230, 620][fine]; for (let i = 0; i < n; i++) { const a = r() * TAU, q = sqrt(r()) * 1.02, w = q * rim(a), x = cos(a) * w, z = sin(a) * w, h = mix(0.05, 0.1, r()) * (fine ? 1 : 1.5), lean = q ** 3 * 0.9, y = top(x, z) - 0.012, tip = [x + cos(a) * lean * h, y + h * (1 - lean * 0.5), z + sin(a) * lean * h], g = [0.036, 0.024, 0.016][fine]; k.tube([[[x, y, z], g, 0.45, 0, 0.6], [tip, g * 0.62, 1, 0, 1]], [3, 4, 5][fine], fine > 1); } return k.done();
  };
  // 뇌산호: 굽이치는 골은 셰이더가 새깁니다
  M.brain = (s, fine) => { const k = new Kit().ink([1, 1, 1], 1); k.ball([0, 0.05, 0], 0.5, 0.42, 0.5, fine ? 40 : 18, fine ? 22 : 9, (d) => 0.86 + 0.28 * noise(d[0] * 1.6 + s, d[1] * 1.6, d[2] * 1.6 + s), -0.7); return k.done(); };
  // 손가락산호: 뭉툭한 기둥 무리
  M.finger = (s, fine) => { const k = new Kit(), r = rng(s), n = fine ? 26 : 13; for (let i = 0; i < n; i++) { const q = sqrt(i / n), a = i * 2.4 + r() * 0.5, h = mix(0.55, 0.24, q) * mix(0.75, 1.2, r()), g = mix(0.05, 0.075, r()), o = [cos(a) * q * 0.32, -0.06, sin(a) * q * 0.32], d = unit([cos(a) * q * 0.75, 1, sin(a) * q * 0.75]), pts = [], m = fine ? 7 : 3; for (let j = 0; j <= m; j++) { const t = j / m; pts.push([add(add(o, mul(d, h * t)), [(noise(t * 3, i + s) - 0.5) * 0.06, 0, (noise(t * 3, i + 9, s) - 0.5) * 0.06]), g * (0.85 + 0.35 * noise(t * 4, i * 3.1, s)) * (t > 0.99 ? 0.72 : 1), mix(0.1, 0.95, t), 0, mix(0.22, 1, sm(0, 0.7, t))]); } k.tube(pts, fine ? 9 : 5); } return k.done(); };
  // 양배추산호: 얇은 판이 겹겹이 말려 올라갑니다
  M.leaf = (s, fine) => { const k = new Kit().ink([1, 1, 1], 3), r = rng(s), n = fine ? 13 : 7; for (let i = 0; i < n; i++) { const q = i / n, a0 = i * 2.4 + r(), span = mix(1.5, 2.8, r()), h = mix(0.44, 0.2, q) * mix(0.8, 1.2, r()), w0 = mix(0.03, 0.2, q), out = mix(0.12, 0.42, q), ph = r() * 9, R = fine ? 6 : 3, C = fine ? 22 : 9; k.sheet(R, C, (y, x) => { const t = y / R, a = a0 + (x / C - 0.5) * span * mix(0.6, 1, t), wv = t * t * 0.05 * (sin(a * 9 + ph) + 0.6 * sin(a * 17 + ph * 2)), w = w0 + out * t ** 1.3 + wv, e = 1 - 0.25 * abs(x / C - 0.5) ** 2 * 4; return [[cos(a) * w, -0.05 + h * t * e + wv * 0.5, sin(a) * w], x / C, t, 0, mix(0.25, 1, t)]; }); } return k.done(); };
  // 관해면: 속이 빈 관 몇 개
  M.sponge = (s, fine) => { const k = new Kit().ink([1, 1, 1], 4), r = rng(s), n = 4 + floor(r() * 3), C = fine ? 16 : 9; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r(), q = i ? 0.15 : 0, h = mix(0.35, 0.8, r()) * (i ? 0.85 : 1.1), g = mix(0.06, 0.085, r()), lean = [cos(a) * 0.22 * (i ? 1 : 0.3), 0, sin(a) * 0.22 * (i ? 1 : 0.3)], R = fine ? 10 : 5; k.sheet(R + 3, C, (y, x) => { const inn = y > R, t = inn ? 1 - (y - R) * 0.09 : y / R, b = (x / C) * TAU, w = g * (inn ? 0.72 - (y - R) * 0.05 : 0.75 + 0.35 * sm(0, 0.8, t) + 0.16 * noise(b * 1.2, t * 7, i + s)); return [[cos(a) * q + lean[0] * t * h * 1.5 + cos(b) * w, -0.05 + h * t, sin(a) * q + lean[2] * t * h * 1.5 + sin(b) * w], x / C, t, 0, inn ? mix(0.5, 0.06, (y - R) / 3) : mix(0.3, 1, t)]; }, { wrap: true }); } return k.done(); };
  // 말미잘: 흐름에 눕는 촉수
  M.nem = (s, fine) => { const k = new Kit().ink([1, 1, 1], 5), r = rng(s), n = [44, 100, 210][fine], m = [2, 4, 6][fine]; k.ball([0, -0.02, 0], 0.2, 0.12, 0.2, 14, 5, null, -0.2); for (let i = 0; i < n; i++) { const q = sqrt((i + 0.5) / n), a = i * 2.39996, h = mix(0.17, 0.27, r()), o = [cos(a) * q * 0.19, 0.09 * (1 - q * q), sin(a) * q * 0.19], pts = []; let d = unit([cos(a) * q * 1.3, 1, sin(a) * q * 1.3]), p = o; for (let j = 0; j <= m; j++) { const t = j / m; pts.push([p, [0.019, 0.012, 0.0085][fine] * (1 - 0.25 * t) * (t > 0.86 ? 1.5 : 1), t, t * t, mix(0.3, 1, t)]); d = unit(add(d, [(r() - 0.5) * 0.35, 0.08, (r() - 0.5) * 0.35])); p = add(p, mul(d, h / m)); } k.tube(pts, [3, 4, 5][fine]); } return k.done(); };
  // 부채산호: 그물무늬 그림을 입힌 판
  M.fan = (s, fine) => { const k = new Kit().ink([1, 1, 1], 6), n = fine ? 10 : 5; k.sheet(n, n, (i, j) => { const y = i / n, x = j / n - 0.5; return [[x * 1.1, y - 0.03, 0.22 * x * x + 0.05 * sin(y * 3 + s)], j / n, y, y * y * 0.35, mix(0.5, 1, y)]; }); return k.done(); };
  // 바위
  M.rock = (s, fine) => { const k = new Kit().ink([1, 1, 1], 2); k.ball([0, 0, 0], 0.5, 0.4, 0.5, fine ? 48 : 20, fine ? 28 : 11, (d) => { const a = fbm(d[0] * 1.5 + s * 3.1, d[1] * 1.5, d[2] * 1.5, 4), b = abs(noise(d[0] * 2.6 + s, d[1] * 2.6 + 4, d[2] * 2.6) - 0.5) * 2; return 0.62 + 0.72 * a + 0.13 * b; }, -1.0); return k.done(); };
  // 바닥의 짧은 해초
  M.grass = (s, fine) => { const k = new Kit().ink([1, 1, 1], 7), r = rng(s), n = fine ? 26 : 12; for (let i = 0; i < n; i++) { const a = r() * TAU, q = sqrt(r()) * 0.13, h = mix(0.12, 0.34, r()), o = [cos(a) * q, -0.02, sin(a) * q], f = r() * PI, w = 0.009, l = [(r() - 0.5) * 0.25, 0, (r() - 0.5) * 0.25], m = fine ? 5 : 3; k.sheet(m, 1, (y, x) => { const t = y / m, g = w * (1 - t ** 3 * 0.8) * (x ? 1 : -1); return [[o[0] + l[0] * t * t + cos(f) * g, o[1] + h * t, o[2] + l[2] * t * t + sin(f) * g], x, t, t * t, mix(0.35, 1, t)]; }); } return k.done(); };
  // 불가사리
  M.star = () => { const k = new Kit().ink([1, 1, 1], 0); k.sheet(5, 40, (i, j) => { const t = i / 5, a = (j / 40) * TAU, arm = 0.34 + 0.66 * (0.5 + 0.5 * cos(a * 5)) ** 1.6, w = 0.12 * arm * t; return [[cos(a) * w, 0.035 * (1 - t * t) * (0.6 + 0.4 * arm), sin(a) * w], j / 40, 0.55 + 0.4 * (1 - t), 0, 1]; }, { wrap: true, flip: true }); return k.done(); };

  /* ---- 큰 해초(자이언트 켈프) ---- */
  // 잎 하나: 공기주머니에서 뻗어 나가는 쭈글쭈글한 긴 잎. 줄기 쪽이 원점, 잎은 +x 로 뻗습니다
  M.blade = (s, fine) => { const k = new Kit().ink([1, 1, 1], 8), m = fine ? 14 : 6, c = fine ? 4 : 2; k.sheet(m, c, (i, j) => { const t = i / m, y = j / c - 0.5, w = 0.115 * sin(PI * min(1, t * 1.02 + 0.02) ** 0.62) ** 0.8, rf = abs(y) * 2; return [[0.05 + t * 0.8, y * 2 * w * 0.5 - 0.16 * t * t, 0.022 * sin(t * 17 + s + (y > 0 ? 2 : 0)) * rf + 0.02 * sin(t * 6 + s)], y + 0.5, t, t, 1]; }); k.ink([1, 1, 1], 9); k.sheet(5, 7, (i, j) => { const t = i / 5, a = (j / 7) * TAU, w = 0.021 * sin(PI * mix(0.08, 0.95, t)); return [[t * 0.085, cos(a) * w, sin(a) * w], 0.5, 0.1, 0.02, 1]; }, { wrap: true }); return k.done(); };

  /* ---- 물고기 ---- 무늬 자리: u 는 머리 0, 꼬리 시작 1, 꼬리지느러미 1~1.3. v 는 배 -1, 등 1. 흔들림 칸에는 지느러미인지(1), 가슴지느러미인지(2)를 적습니다 */
  // shape: h 몸 높이, w 두께, peak 가장 높은 곳, tail 꼬리자루 두께, fork 꼬리 갈라짐, span 꼬리 크기, dors 등지느러미 높이, anal
  const SPECIES = {
    chromis: { h: 0.23, w: 0.085, peak: 0.36, tail: 0.055, fork: 0.72, span: 0.2, dors: 0.07, anal: 0.07 }, tang: { h: 0.29, w: 0.075, peak: 0.42, tail: 0.045, fork: 0.35, span: 0.21, dors: 0.075, anal: 0.07, long: 1 },
    clown: { h: 0.215, w: 0.1, peak: 0.36, tail: 0.075, fork: -0.25, span: 0.15, dors: 0.075, anal: 0.06, long: 1 }, butter: { h: 0.33, w: 0.065, peak: 0.45, tail: 0.055, fork: -0.05, span: 0.15, dors: 0.08, anal: 0.08, long: 1, snout: 1 },
    anthias: { h: 0.175, w: 0.075, peak: 0.34, tail: 0.05, fork: 0.95, span: 0.2, dors: 0.075, anal: 0.055, long: 1 }, sardine: { h: 0.125, w: 0.062, peak: 0.38, tail: 0.025, fork: 0.8, span: 0.13, dors: 0.045, anal: 0.02 },
    jack: { h: 0.185, w: 0.08, peak: 0.36, tail: 0.022, fork: 0.95, span: 0.21, dors: 0.055, anal: 0.05 }, damsel: { h: 0.25, w: 0.1, peak: 0.42, tail: 0.07, fork: 0.45, span: 0.2, dors: 0.075, anal: 0.07, long: 1 },
  };
  function fish(name, fine = true) {
    const S = SPECIES[name], k = new Kit(), R = fine ? 18 : 9, C = fine ? 14 : 8;
    const hh = (u) => { const a = u < S.peak ? sin((u / S.peak) * PI / 2) ** (S.snout ? 0.95 : 0.66) : mix(1, S.tail / S.h, sm(0, 1, (u - S.peak) / (1.0 - S.peak)) ** 0.92); return S.h * max(a, 0.02) * (S.snout && u < 0.16 ? mix(0.55, 1, sm(0.03, 0.16, u)) : 1); }, ww = (u) => S.w * max(u < 0.3 ? sin((u / 0.3) * PI / 2) ** 0.7 : mix(1, 0.12, ((u - 0.3) / 0.7) ** 1.25), 0.02), z = (u) => -0.5 + u;
    k.sheet(R, C, (i, j) => { const u = (i / R) ** 1.15, a = (j / C) * TAU, s = sin(a), c = cos(a); return [[c * ww(u), s * hh(u) * (s < 0 ? 1.03 : 0.97), z(u)], u, s, 0, 1]; }, { wrap: true, flip: true });
    const fin = (rows, cols, f) => k.sheet(rows, cols, f);
    // 꼬리지느러미
    fin(8, 5, (i, j) => { const y = i / 8 * 2 - 1, t = j / 5, l = S.span * (0.55 + 0.6 * S.fork * abs(y) ** 1.4 + (S.fork < 0 ? 0.3 * (1 - y * y) : 0)), sp = mix(S.tail * 0.9, S.span * 0.95, t ** 0.8); return [[0, y * sp, 0.485 + l * t], 1 + 0.3 * t, y, 1, 1]; });
    // 등, 뒷지느러미
    const strip = (a, b, h, up) => fin(fine ? 12 : 6, 2, (i, j) => { const e = i / (fine ? 12 : 6), u = mix(a, b, e), t = j / 2, lift = h * (sin(PI * clamp(e * 0.93 + 0.07)) ** 0.55) * (S.long ? 1 : mix(1.25, 0.35, e)); return [[0, up * (hh(u) * 0.93 + lift * t), z(u) + t * lift * 0.75], u, up * (1 + t * 0.5), 1, 1]; });
    strip(S.long ? 0.26 : 0.36, S.long ? 0.93 : 0.8, S.dors, 1); strip(0.56, S.long ? 0.93 : 0.86, S.anal, -1);
    // 가슴, 배지느러미
    [-1, 1].forEach((s) => { fin(4, 3, (i, j) => { const y = i / 4 - 0.5, t = j / 3, l = 0.13 * (1 - 0.8 * y * y); return [[s * (ww(0.3) * 0.96 + t * l * 0.42), -hh(0.3) * 0.2 + y * 0.075 * (0.35 + t) - 0.02 * t, z(0.29) + t * l], 0.35, -0.2, 2, 1]; }); fin(3, 2, (i, j) => { const y = i / 3, t = j / 2; return [[s * (ww(0.36) * 0.35 + 0.02 * t), -hh(0.36) * 0.95 - 0.07 * t * (1 - 0.4 * y), z(0.34) + y * 0.06 + t * 0.05], 0.4, -1.2, 1, 1]; }); });
    return k.done();
  }

  /* ---- 바다거북 ---- 재질 1 등딱지, 2 살, 흔들림 칸은 앞발 1~2, 뒷발 3~4 (소수는 끝으로 갈수록 커짐) */
  function turtle() {
    const k = new Kit().ink([1, 1, 1], 1), out = (a) => { const c = cos(a), s = sin(a); return [c * 0.36 * (1 - 0.1 * max(s, 0)), s * (s > 0 ? 0.52 : 0.44)]; }; // s>0 뒤쪽
    k.sheet(12, 36, (i, j) => { const t = sin((i / 12) * PI / 2), a = (j / 36) * TAU, [x, z] = out(a); return [[x * t, 0.19 * cos((i / 12) * PI / 2) ** 0.8, z * t], x * t, z * t, 0, 1]; }, { wrap: true, flip: true });
    k.ink([1, 1, 1], 3).sheet(6, 36, (i, j) => { const t = 1 - i / 6, a = (j / 36) * TAU, [x, z] = out(a); return [[x * t, -0.075 * (1 - t ** 4), z * t], x * t, z * t, 0, 1]; }, { wrap: true, flip: true });
    k.ink([1, 1, 1], 2); k.sheet(12, 14, (i, j) => { const u = i / 12, a = (j / 14) * TAU, w = u < 0.55 ? mix(0.02, 0.088, sin(min(1, u / 0.42) * PI / 2) ** 0.7) : mix(0.088, 0.075, u), h = w * (u < 0.5 ? 0.95 : 0.8); return [[cos(a) * w, 0.03 + sin(a) * h + (1 - u) * 0.03, mix(-0.7, -0.38, u)], u, sin(a), 0, 1]; }, { wrap: true, flip: true });
    [-1, 1].forEach((s) => { const paddle = (o, len, sweep, wide, id, n = 12) => { for (const top of [1, -1]) k.sheet(n, 5, (i, j) => { const t = i / n, y = j / 5 - 0.5, w = wide * sin(PI * clamp(t * 0.86 + 0.13)) ** 0.7 * (1 - 0.35 * t), x = o[0] + len * t, z = o[2] + sweep * t ** 1.5 + y * w, th = 0.018 * (1 - t * 0.75) * sqrt(max(0, 1 - 4 * y * y)); return [[s * x, o[1] + top * th, z], t, y, id + (t * 0.98) + (s < 0 ? 4 : 0), 1]; }, { flip: (top > 0) === (s < 0) }); }; paddle([0.2, 0.015, -0.31], 0.62, 0.34, 0.2, 1); paddle([0.17, 0.0, 0.36], 0.27, 0.16, 0.16, 2, 7); });
    return k.done();
  }

  /* ---- 쥐가오리 ---- u 는 몸 가운데 0, 날개 끝 1. v 는 앞 0 뒤 1 */
  function manta() {
    const k = new Kit().ink([1, 1, 1], 1), lead = (t) => -0.42 + 0.30 * t ** 1.5 + 0.13 * t, trail = (t) => 0.46 - 0.52 * sm(0, 0.35, t) * 0.62 - 0.06 * t + 0.33 * t ** 3 * 0.72;
    for (const top of [1, -1]) { k.ink([1, 1, 1], top > 0 ? 1 : 2); for (const s of [-1, 1]) k.sheet(22, 14, (i, j) => { const t = i / 22, y = j / 14, a = lead(t), b = max(trail(t), a + 0.004), z = mix(a, b, y), th = (0.115 * exp(-t * t * 9) + 0.030 * (1 - t)) * sin(PI * y ** 0.72) ** 0.75; return [[s * t * 1.05, top * th * (top > 0 ? 1 : 0.8), z], t, y, 0, 1]; }, { flip: (top > 0) === (s < 0) }); }
    k.ink([1, 1, 1], 1); [-1, 1].forEach((s) => k.sheet(6, 6, (i, j) => { const t = i / 6, a = (j / 6) * TAU, w = 0.035 * (1 - 0.5 * t); return [[s * (0.15 - 0.03 * t) + cos(a) * w * 0.35, 0.0 - 0.03 * t + sin(a) * w, -0.40 - 0.2 * t], 0.1, 0, 0, 1]; }, { wrap: true })); k.tube([0, 0.25, 0.5, 0.75, 1].map((t) => [[0, 0.01, 0.42 + 0.8 * t], 0.012 * (1 - 0.8 * t), 1]), 5); return k.done();
  }

  /* ---- 혹등고래 ---- 길이 1. u 는 코끝 0, 꼬리자루 1. v 는 등 1, 배 -1. 흔들림 칸: 몸 0, 가슴지느러미 1~2(왼 -), 꼬리 3 */
  function whale(fine = true) {
    const k = new Kit().ink([1, 1, 1], 1), R = fine ? 64 : 28, C = fine ? 40 : 18, key = (a) => (u) => { let i = 0; while (i < a.length - 2 && u > a[i + 1][0]) i++; const p = a[max(0, i - 1)], q = a[i], n = a[i + 1], m = a[min(a.length - 1, i + 2)], t = clamp((u - q[0]) / (n[0] - q[0])), d = n[0] - q[0], s0 = i ? (n[1] - p[1]) / (n[0] - p[0]) : (n[1] - q[1]) / d, s1 = (m[1] - q[1]) / (m[0] - q[0]), t2 = t * t, t3 = t2 * t; return q[1] * (2 * t3 - 3 * t2 + 1) + s0 * d * (t3 - 2 * t2 + t) + n[1] * (3 * t2 - 2 * t3) + s1 * d * (t3 - t2); };
    const up = key([[0, 0.004], [0.04, 0.022], [0.12, 0.042], [0.2, 0.058], [0.26, 0.068], [0.4, 0.083], [0.55, 0.08], [0.7, 0.06], [0.85, 0.036], [0.95, 0.021], [1, 0.012]]), dn = key([[0, 0.006], [0.03, 0.036], [0.1, 0.071], [0.2, 0.098], [0.3, 0.107], [0.42, 0.098], [0.55, 0.074], [0.7, 0.047], [0.85, 0.028], [0.95, 0.018], [1, 0.010]]), wd = key([[0, 0.004], [0.03, 0.033], [0.1, 0.06], [0.2, 0.083], [0.32, 0.096], [0.45, 0.091], [0.6, 0.066], [0.75, 0.038], [0.88, 0.018], [0.95, 0.0125], [1, 0.012]]);
    k.sheet(R, C, (i, j) => { const u = (i / R) ** 1.12, a = (j / C) * TAU, c = cos(a), s = sin(a), y = s > 0 ? s * up(u) : s * dn(u); let g = 0; if (s < -0.12 && u < 0.56) g = 0; return [[c * abs(c) ** -0.12 * wd(u) + g, y, u], u, s, 0, 1]; }, { wrap: true, flip: true });
    // 등지느러미
    for (const s of [-1, 1]) k.sheet(8, 4, (i, j) => { const e = i / 8, t = j / 4, u = mix(0.60, 0.71, e), h = 0.024 * sin(PI * e ** 1.6) ** 0.8; return [[s * 0.006 * (1 - t) * sin(PI * e), up(u) - 0.004 + h * t, u + t * h * 0.9], u, 1, 0, 1]; }, { flip: s < 0 });
    // 가슴지느러미: 몸길이의 3분의 1, 앞쪽이 울퉁불퉁합니다
    for (const s of [-1, 1]) for (const top of [1, -1]) k.sheet(20, 6, (i, j) => { const t = i / 20, y = j / 6, w = 0.076 * (sin(PI * clamp(t * 0.8 + 0.18)) ** 0.7), bump = 0.0055 * sin(t * 34) * (1 - y) * t, z = 0.235 + 0.115 * t ** 1.4 + w * (y - 0.32) - bump, th = 0.0125 * (1 - t * 0.75) * sin(PI * y ** 0.7) ** 0.7; return [[s * (0.074 + 0.285 * t), -0.052 - 0.055 * t + top * th, z], t, y, s * (1 + t * 0.98), 1]; }, { flip: (top > 0) === (s < 0) });
    // 꼬리
    for (const s of [-1, 1]) for (const top of [1, -1]) k.sheet(14, 6, (i, j) => { const t = i / 14, y = j / 6, a = 0.975 + 0.075 * t ** 1.5 + 0.018 * t, b = 1.062 + 0.012 * sin(t * 30) * t * 0.35 - 0.028 * exp(-t * 14) + 0.052 * t ** 2.2 - 0.012 * t; return [[s * t * 0.158, top * 0.0085 * (1 - t * 0.8) * sin(PI * y ** 0.7) ** 0.7, mix(a, max(b, a + 0.002), y)], t, y, 3, 1]; }, { flip: (top > 0) === (s < 0) });
    return k.done();
  }

  /* ---- 해파리 ---- 갓: u 는 둘레, v 는 꼭대기 0 가장자리 1. 재질 1 갓, 2 속갓, 3 입팔, 4 촉수. 흔들림 칸은 아래로 내려온 정도 */
  function jelly(kind = 'nettle', fine = true) {
    const k = new Kit(), moon = kind === 'moon', C = fine ? 64 : 32, R = fine ? 18 : 10, prof = (t) => { const a = t * (moon ? 1.42 : 1.72); return [sin(a) * 0.5, (cos(a) - 1) * (moon ? 0.24 : 0.44)]; };
    for (const inn of [0, 1]) { k.ink([1, 1, 1], inn ? 2 : 1); k.sheet(R, C, (i, j) => { const t = i / R, a = (j / C) * TAU, p = prof(t), sc = 1 + (t > 0.86 ? 0.045 * (t - 0.86) / 0.14 * cos(a * (moon ? 8 : 16) * 2) : 0), q = (inn ? 0.9 - 0.14 * (1 - t) : 1) * p[0] * sc; return [[cos(a) * q, p[1] * (inn ? 0.93 : 1) - (inn ? 0.05 * (1 - t) : 0), sin(a) * q], j / C, t, 0, 1]; }, { wrap: true, flip: true }); }
    // 입팔: 프릴이 잡힌 띠
    const arms = 4, len = moon ? 0.55 : 3.4, m = fine ? 110 : 44; k.ink([1, 1, 1], 3); for (let q = 0; q < arms; q++) for (const lay of [0, 1]) { const a = (q / arms) * TAU + 0.4 + lay * 0.5, ph = q * 1.9 + lay * 3; k.sheet(m, 5, (i, j) => { const t = i / m, y = j / 5 - 0.5, w = (moon ? 0.1 : 0.15) * sin(PI * clamp(t * 0.9 + 0.09)) ** 0.6 * (1 - 0.5 * t), f = abs(y) * 2, r0 = 0.07 * (1 - t), rf = (0.045 * sin(t * len * 19 + ph + y * 3) + 0.022 * sin(t * len * 43 + ph * 2)) * f * (1 - 0.4 * t); return [[cos(a) * (r0 + rf) - sin(a) * y * w, -0.2 - len * t, sin(a) * (r0 + rf) + cos(a) * y * w], y + 0.5, t, len * t, 1]; }); }
    // 촉수
    const n = moon ? (fine ? 90 : 40) : 24, L = moon ? 0.28 : 4.6, g = moon ? 5 : fine ? 40 : 18, rim = prof(1); k.ink([1, 1, 1], 4); for (let q = 0; q < n; q++) { const a = (q / n) * TAU + 0.05, w = moon ? 0.0035 : 0.0075, l = L * (0.7 + 0.3 * H(q, 3, 1)); k.sheet(g, 1, (i, j) => { const t = i / g, y = (j - 0.5) * w * 2 * (1 - 0.7 * t); return [[cos(a) * rim[0] - sin(a) * y, rim[1] - l * t, sin(a) * rim[0] + cos(a) * y], q / n, t, l * t, 1]; }); }
    return k.done();
  }

  // 부채산호의 그물 그림: 가지가 갈라지며 부채꼴을 메웁니다
  function lace(n = 512) {
    const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), r = rng(12); x.strokeStyle = '#fff'; x.lineCap = 'round';
    // 빈 곳을 찾아 자라기: 가장 가까운 가지에서 조금씩 뻗습니다
    const pts = [], nodes = [{ x: 0.5, y: 0.02, p: -1, w: 0 }], step = 0.0135; for (let i = 0; i < 1500; i++) { const a = mix(-1.35, 1.35, r()), q = sqrt(r()) * (0.93 - 0.08 * abs(a) + 0.03 * sin(a * 9)); pts.push([0.5 + sin(a) * q * 0.55, 0.03 + cos(a) * q * 0.98]); }
    for (let it = 0; it < 190 && pts.length; it++) { const pull = new Map(); for (let i = pts.length - 1; i >= 0; i--) { let best = -1, bd = 9; const [px, py] = pts[i]; for (let j = 0; j < nodes.length; j++) { const d = (nodes[j].x - px) ** 2 + (nodes[j].y - py) ** 2; if (d < bd) { bd = d; best = j; } } if (bd < 0.00022) { pts.splice(i, 1); continue; } const d = sqrt(bd), e = pull.get(best) || [0, 0]; e[0] += (px - nodes[best].x) / d; e[1] += (py - nodes[best].y) / d; pull.set(best, e); } pull.forEach(([dx, dy], j) => { const l = hypot(dx, dy) || 1; nodes.push({ x: nodes[j].x + (dx / l) * step, y: nodes[j].y + (dy / l) * step, p: j, w: 0 }); }); if (nodes.length > 2600) break; }
    for (let i = nodes.length - 1; i > 0; i--) nodes[nodes[i].p].w += nodes[i].w + 1;
    nodes.forEach((o, i) => { if (!i) return; const p = nodes[o.p]; x.lineWidth = n * (0.0036 + 0.00055 * sqrt(o.w)); x.beginPath(); x.moveTo(p.x * n, (1 - p.y) * n); x.lineTo(o.x * n, (1 - o.y) * n); x.stroke(); });
    // 가까운 가지끼리 잇는 가는 그물
    x.lineWidth = n * 0.0026; for (let i = 1; i < nodes.length; i += 1) { const o = nodes[i]; for (let q = 0; q < 2; q++) { const m = nodes[1 + floor(r() * (nodes.length - 1))]; const d = hypot(o.x - m.x, o.y - m.y); if (d < 0.045 && d > 0.015) { x.beginPath(); x.moveTo(o.x * n, (1 - o.y) * n); x.lineTo(m.x * n, (1 - m.y) * n); x.stroke(); } } } return c;
  }

  window.UnderKit = { Kit, M, SPECIES, fish, turtle, manta, whale, jelly, lace, rng, noise, fbm, mix, clamp, sm, unit, cross, add, sub, mul, dot };
})();
