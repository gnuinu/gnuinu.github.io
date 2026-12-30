// 미니어처의 모형 도구. 면을 한 덩어리로 모아 한 번에 그립니다.
// 꼭짓점 하나는 40바이트: 자리(실수 3), 바깥쪽(정수 4), 무늬 자리(실수 2, 미터), 빛깔(4), 재질(4: 종류, 씨앗, 값1, 값2), 태어나는 자리와 때(짧은 정수 4)
// 일꾼(worker) 안에서도 돌아야 하므로 화면(document)은 쓰지 않습니다.
window.MiniKit = (() => {
  'use strict';
  const { sin, cos, abs, min, max, hypot, PI } = Math, TAU = PI * 2, BYTES = 40;
  // 재질 번호는 glsl.js 와 같습니다
  const M = { plain: 0, wall: 1, glass: 2, roof: 3, ground: 4, base: 5, tile: 6, light: 7, sign: 8, rock: 9, leaves: 10, brass: 11, paint: 12, stone: 13, tarp: 14, screen: 15, lawn: 16, resin: 17, wood: 18, leaf: 19, skin: 20 };
  const mix = (a, b, t) => a + (b - a) * t, unit = (v) => { const l = hypot(...v) || 1; return v.map((x) => x / l); }, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  class Kit {
    constructor(size = 1 << 16) { this.buf = new ArrayBuffer(size * BYTES); this.see(); this.n = 0; this.idx = new Uint32Array(size * 2); this.m = 0; this.c = [255, 255, 255, 255]; this.k = [0, 0, 0, 0]; this.o = [0, 0, 0, 0, 1]; this.g = [0, 0, 0, 0]; }
    see() { this.f = new Float32Array(this.buf); this.i8 = new Int8Array(this.buf); this.u8 = new Uint8Array(this.buf); this.i16 = new Int16Array(this.buf); }
    // 붓: 빛깔과 재질. seed 는 0..1
    ink(c, mat = 0, seed = 0, a = 0, b = 0) { this.c = typeof c === 'string' ? hex(c) : c; this.k = [mat, Math.floor(seed * 255), a, b]; return this; }
    // 이 뒤로 놓는 것이 첫 장면에서 솟아나는 자리와 때(초). 0 이면 처음부터 있습니다. 0..-1 은 저녁에만, -1..-2 는 낮에만 나옵니다
    tag(x = 0, y = 0, z = 0, t = 0) { this.g = [Math.round(x * 32), Math.round(y * 32), Math.round(z * 32), Math.round(t * 1000)]; return this; }
    // 이 뒤로 놓는 것의 자리와 방향 (cx, y, cz, 돌림)
    at(x = 0, y = 0, z = 0, yaw = 0) { this.o = [x, y, z, sin(yaw), cos(yaw)]; return this; }
    v(p, n, u, w) {
      if ((this.n + 1) * BYTES > this.buf.byteLength) { const b = new ArrayBuffer(this.buf.byteLength * 2); new Uint8Array(b).set(this.u8); this.buf = b; this.see(); }
      const o = this.o, s = o[3], c = o[4], i = this.n * 10, j = this.n * BYTES, f = this.f, e = this.i8, b = this.u8, C = this.c, K = this.k, g = this.g, t = j / 2 + 16;
      f[i] = o[0] + p[0] * c + p[2] * s; f[i + 1] = o[1] + p[1]; f[i + 2] = o[2] - p[0] * s + p[2] * c; e[j + 12] = (n[0] * c + n[2] * s) * 127; e[j + 13] = n[1] * 127; e[j + 14] = (-n[0] * s + n[2] * c) * 127; f[i + 4] = u; f[i + 5] = w;
      b[j + 24] = C[0]; b[j + 25] = C[1]; b[j + 26] = C[2]; b[j + 27] = 255; b[j + 28] = K[0]; b[j + 29] = K[1]; b[j + 30] = K[2]; b[j + 31] = K[3]; this.i16[t] = g[0]; this.i16[t + 1] = g[1]; this.i16[t + 2] = g[2]; this.i16[t + 3] = g[3]; return this.n++;
    }
    tri(a, b, c) { if (this.m + 3 > this.idx.length) { const t = new Uint32Array(this.idx.length * 2); t.set(this.idx); this.idx = t; } this.idx[this.m++] = a; this.idx[this.m++] = b; this.idx[this.m++] = c; }
    // 네 점(바깥에서 보아 반시계). 무늬 자리는 미터
    quad(a, b, c, d, uv, n = unit(cross(sub(b, a), sub(d, a)))) { const w = uv || [[0, 0], [hypot(...sub(b, a)), 0], [hypot(...sub(b, a)), hypot(...sub(d, a))], [0, hypot(...sub(d, a))]], i = [a, b, c, d].map((p, k) => this.v(p, n, w[k][0], w[k][1])); this.tri(i[0], i[1], i[2]); this.tri(i[0], i[2], i[3]); return this; }
    face(a, b, c) { const n = unit(cross(sub(b, a), sub(c, a))), l = hypot(...sub(b, a)), i = [this.v(a, n, 0, 0), this.v(b, n, l, 0), this.v(c, n, l / 2, hypot(...sub(c, a)))]; this.tri(...i); return this; }
    // 바닥 가운데가 (x, y, z). 옆면의 무늬는 땅에서 잰 높이. top 은 윗면의 붓, t 는 위로 갈수록 좁아지는 정도
    box(x, y, z, w, h, d, yaw = 0, { top, t = 0, base = 0, noTop = false, under = false } = {}) {
      const s = sin(yaw), c = cos(yaw), P = (a, b, e) => { const k = b ? 1 - t : 1, X = a * w / 2 * k, Z = e * d / 2 * k; return [x + X * c + Z * s, y + (b ? h : 0), z - X * s + Z * c]; }, v0 = base, v1 = base + h;
      [[[-1, 1], [1, 1], w], [[1, 1], [1, -1], d], [[1, -1], [-1, -1], w], [[-1, -1], [-1, 1], d]].forEach(([a, b, l], i) => { const o = i * 37; this.quad(P(a[0], 0, a[1]), P(b[0], 0, b[1]), P(b[0], 1, b[1]), P(a[0], 1, a[1]), [[o, v0], [o + l, v0], [o + l, v1], [o, v1]]); });
      if (!noTop) { const C = this.c, K = this.k; if (top) top(); const a = w * (1 - t) / 2, b = d * (1 - t) / 2; this.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), [[-a, b], [a, b], [a, -b], [-a, -b]]); this.c = C; this.k = K; }
      if (under) this.quad(P(-1, 0, -1), P(1, 0, -1), P(1, 0, 1), P(-1, 0, 1)); return this;
    }
    // 두 점을 잇는 각재
    bar(a, b, w, h = w) { const d = unit(sub(b, a)), l = hypot(...sub(b, a)), up = abs(d[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0], s = unit(cross(up, d)), u = cross(d, s), P = (e, i, j) => [0, 1, 2].map((k) => e[k] + s[k] * i * w / 2 + u[k] * j * h / 2); const r = [[1, -1], [1, 1], [-1, 1], [-1, -1]]; r.forEach(([i, j], q) => { const [m, n] = r[(q + 1) % 4]; this.quad(P(a, m, n), P(a, i, j), P(b, i, j), P(b, m, n), [[0, 0], [w, 0], [w, l], [0, l]]); }); return this; }
    // 돌려 깎은 모양: 아래부터 [반지름, 높이]. a0..a1 만 돌릴 수도 있습니다
    lathe(x, y, z, line, seg = 16, { a0 = 0, a1 = TAU, sx = 1, sz = 1, flat = false } = {}) {
      const L = [0]; line.forEach((p, i) => { if (i) L.push(L[i - 1] + hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1])); }); const nr = (i) => { const p = line[max(0, i - 1)], q = line[min(line.length - 1, i + 1)], l = hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; };
      if (flat) { for (let i = 0; i < line.length - 1; i++) for (let j = 0; j < seg; j++) { const A = a0 + (a1 - a0) * j / seg, B = a0 + (a1 - a0) * (j + 1) / seg, P = (r, t, h) => [x + sin(t) * r * sx, y + h, z + cos(t) * r * sz], [r0, h0] = line[i], [r1, h1] = line[i + 1], w0 = (r0 + 0.001) * (B - A); if (r1 < 0.01) this.face(P(r0, A, h0), P(r0, B, h0), P(0, A, h1)); else if (r0 < 0.01) this.face(P(0, A, h0), P(r1, B, h1), P(r1, A, h1)); else this.quad(P(r0, A, h0), P(r0, B, h0), P(r1, B, h1), P(r1, A, h1), [[j * w0, h0], [j * w0 + w0, h0], [j * w0 + w0, h1], [j * w0, h1]]); } return this; }
      const R = max(...line.map((p) => p[0])), row = line.map(([r, h], i) => Array.from({ length: seg + 1 }, (_, j) => { const t = a0 + (a1 - a0) * j / seg, [nx, ny] = nr(i); return this.v([x + sin(t) * r * sx, y + h, z + cos(t) * r * sz], unit([sin(t) * nx / sx, ny, cos(t) * nx / sz]), t * R, L[i]); }));
      for (let i = 0; i < line.length - 1; i++) for (let j = 0; j < seg; j++) { this.tri(row[i][j], row[i][j + 1], row[i + 1][j + 1]); this.tri(row[i][j], row[i + 1][j + 1], row[i + 1][j]); } return this;
    }
    cyl(x, y, z, r, h, seg = 12, r1 = r) { this.lathe(x, y, z, [[r, 0], [r1, h]], seg); if (r1 > 0.02) this.lathe(x, y, z, [[r1, h], [0.001, h + 0.001]], seg, { flat: true }); return this; }
    ball(x, y, z, r, ry = r, seg = 10, n = 6, half = false) { return this.lathe(x, y, z, Array.from({ length: n + 1 }, (_, i) => { const a = half ? i / n * PI / 2 : -PI / 2 + i / n * PI; return [max(cos(a) * r, 0.001), sin(a) * ry]; }), seg); }
    // 매끈한 면: g[i][j] = [x, y, z]. uv(i, j) 가 없으면 길이로 잽니다. i 가 위로, j 가 오른쪽으로 갈 때 바깥을 봅니다
    sheet(g, uv, flip = false) {
      const A = g.length, B = g[0].length, at = (i, j) => g[max(0, min(A - 1, i))][max(0, min(B - 1, j))], id = g.map((row, i) => row.map((p, j) => { let n = unit(cross(sub(at(i, j + 1), at(i, j - 1)), sub(at(i + 1, j), at(i - 1, j)))); if (flip) n = n.map((x) => -x); const q = uv ? uv(i, j) : [hypot(...sub(p, at(i, 0))), hypot(...sub(p, at(0, j)))]; return this.v(p, n, q[0], q[1]); }));
      for (let i = 0; i < A - 1; i++) for (let j = 0; j < B - 1; j++) { const [a, b, c, d] = [id[i][j], id[i][j + 1], id[i + 1][j + 1], id[i + 1][j]]; if (flip) { this.tri(a, c, b); this.tri(a, d, c); } else { this.tri(a, b, c); this.tri(a, c, d); } } return this;
    }
    // 기와지붕: 처마는 귀퉁이로 갈수록 들리고, 지붕면은 안으로 살짝 휩니다. w 는 앞에서 본 너비, gable 은 옆의 삼각 벽 크기(0 이면 우진각)
    giwa(x, y, z, w, d, h, { yaw = 0, over = 1.2, lift = 0.5, gable = 0.45, seg = 8, white = false, seed = 0.5, tone = '#3f444b' } = {}) {
      const [ox, oy, oz, os, oc] = this.o, s = sin(yaw), c = cos(yaw), save = this.o; this.o = [ox + x * oc + z * os, oy + y, oz - x * os + z * oc, os * c + oc * s, oc * c - os * s];
      const W = w / 2 + over, D = d / 2 + over, R = max(W - D * (1 - gable * 0.75), W * 0.2), hip = 0.55, eave = (k) => lift * k ** 4, prof = (t) => h * ((1 - t) * 0.72 + (1 - t) ** 2 * 0.28);
      const X = (t) => (t < hip ? R : R + (W - R) * (t - hip) / (1 - hip)); // 용마루에서 처마로 t = 0..1
      this.ink(tone, M.tile, seed); const nT = 6;
      for (const f of [1, -1]) this.sheet(Array.from({ length: nT + 1 }, (_, i) => { const t = 1 - i / nT; return Array.from({ length: seg + 1 }, (_, j) => { const u = j / seg * 2 - 1; return [f * u * X(t), prof(t) + eave(abs(u)) * t * t, f * D * t]; }); }), (i, j) => [(j / seg * 2 - 1) * X(1 - i / nT) + 50, (1 - i / nT) * D * 1.2]);
      for (const f of [1, -1]) this.sheet(Array.from({ length: 4 }, (_, i) => { const t = mix(1, hip, i / 3); return Array.from({ length: seg + 1 }, (_, j) => { const u = j / seg * 2 - 1; return [f * X(t), prof(t) + eave(abs(u)) * t * t, -f * u * D * t]; }); }), (i, j) => [(j / seg * 2 - 1) * D + 50, (1 - i / 3) * (W - R) * 1.2]);
      this.ink(white ? '#e8e2d4' : '#b9ab95', white ? M.paint : M.plain, seed); for (const f of [1, -1]) this.face([f * R, prof(hip), f * D * hip], [f * R, prof(hip), -f * D * hip], [f * R, prof(0) - 0.05, 0]);
      this.ink(white ? '#d9d5ca' : '#33373d', 0); const k = white ? 0.55 : 0.34; this.box(0, h - 0.1, 0, R * 2 + 0.5, k * 1.3, k); for (const f of [1, -1]) { this.box(f * (R + 0.1), h - 0.1, 0, k, k * 2.4, k * 1.1); for (const e of [1, -1]) { this.bar([f * R, prof(0.02) + k * 0.4, 0], [f * R, prof(hip) + k * 0.4, e * D * hip], k * 0.8); this.bar([f * R, prof(hip) + k * 0.4, e * D * hip], [f * W * 0.985, prof(1) + lift + k * 0.35, e * D * 0.985], k * 0.8); } }
      // 처마 밑과 서까래 끝
      this.ink(white ? '#3d6e5e' : '#6a4c34', white ? M.paint : M.plain, seed); const e0 = 0.34; for (const f of [1, -1]) { this.sheet([0, 1].map((i) => Array.from({ length: seg + 1 }, (_, j) => { const u = j / seg * 2 - 1; return [f * u * W, eave(abs(u)) - e0 * (1 - i), f * D]; }))); this.sheet([0, 1].map((i) => Array.from({ length: seg + 1 }, (_, j) => { const u = j / seg * 2 - 1; return [f * W, eave(abs(u)) - e0 * (1 - i), -f * u * D]; }))); this.sheet([[w / 2, d / 2, 0.2], [W, D, -e0]].map(([a, b, q], i) => Array.from({ length: seg + 1 }, (_, j) => { const u = j / seg * 2 - 1; return [f * u * a, q + (i ? eave(abs(u)) : 0), f * b]; }))); this.sheet([[w / 2, d / 2, 0.2], [W, D, -e0]].map(([a, b, q], i) => Array.from({ length: seg + 1 }, (_, j) => { const u = j / seg * 2 - 1; return [f * a, q + (i ? eave(abs(u)) : 0), -f * u * b]; }))); }
      this.o = save; return this;
    }
    // 잎이 그려진 네모 한 장. 빛은 나무 가운데에서 바깥을 본 쪽으로 받아 둥글게 보입니다
    card(p, r, u, w, h, mid, cell = 0) { const e = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const q = [0, 1, 2].map((i) => p[i] + r[i] * a * w / 2 + u[i] * b * h / 2); return this.v(q, unit([q[0] - mid[0], (q[1] - mid[1]) * 0.8 + 0.25, q[2] - mid[2]]), (cell % 2 + (a + 1) / 2) / 2, (Math.floor(cell / 2) + (1 - b) / 2) / 2); }); this.tri(e[0], e[1], e[2]); this.tri(e[0], e[2], e[3]); return this; }
    done() { return { data: new Uint8Array(this.buf, 0, this.n * BYTES), index: this.idx.subarray(0, this.m), n: this.n, tris: this.m / 3 }; }
  }
  return { Kit, M, mix, unit, sub, cross, hex, rng, TAU, BYTES };
})();
