// 복셀 모형. 작은 칸을 채운 뒤 바깥에 드러난 면만 골라 메시로 만듭니다.
(() => {
  'use strict';
  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const hash = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
  }
  const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + noise(x * 4.3 + 1, y * 4.3 + 9) * 0.15;
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

  // 색 목록. 네 번째 값: 밤에 빛나는 정도. 다섯째: 기온에 따라 물드는 풀빛(1).
  const C = {};
  const palette = [[0, 0, 0, 0]];
  const color = (name, h, glow = 0) => { C[name] = palette.length; palette.push([...hex(h), glow]); };
  color('sand', '#e3cfa2'); color('wet', '#b49c74'); color('rock', '#8b8785'); color('rockD', '#6c6a6e'); color('rockL', '#a5a09b');
  color('grass', '#7da256'); color('grassD', '#678f4b'); color('path', '#cdb88c');
  color('white', '#f3eee4'); color('red', '#c8483c'); color('roof', '#b4513f'); color('roofD', '#96412f'); color('metal', '#414a59'); color('lamp', '#ffe2a0', 255);
  color('wall', '#efe3cc'); color('wood', '#8f6a48'); color('woodD', '#6d4f36'); color('window', '#ffcf7e', 170); color('door', '#4d7288');
  color('trunk', '#7b5b40'); color('leaf', '#5f8f4c'); color('leafD', '#4a7a42'); color('leafL', '#7ba659'); color('pine', '#3f6b4b'); color('pineD', '#335a42');
  color('palm', '#6fa04c'); color('palmD', '#55853f'); color('coco', '#6a4a33');
  color('hull', '#f4efe6'); color('hullB', '#33587c'); color('sail', '#fffaf0'); color('sailS', '#e8745f'); color('deck', '#b98a5b'); color('lantern', '#ffd27a', 230);
  color('buoy', '#e0563f'); color('beacon', '#ff6a50', 255);
  color('whale', '#43586f'); color('whaleL', '#c9d3da'); color('foam', '#ffffff'); color('gull', '#fbfbf8'); color('gullT', '#5b6472'); color('beak', '#f0a53a');
  color('cloud', '#ffffff'); color('far', '#6f8a6a'); color('farR', '#7d8288');

  class Grid {
    constructor(x, y, z) { this.x = x; this.y = y; this.z = z; this.a = new Uint8Array(x * y * z); }
    i(x, y, z) { return x + this.x * (z + this.z * y); }
    has(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.x && y < this.y && z < this.z; }
    get(x, y, z) { return this.has(x, y, z) ? this.a[this.i(x, y, z)] : 0; }
    set(x, y, z, c) { x = Math.round(x); y = Math.round(y); z = Math.round(z); if (this.has(x, y, z)) this.a[this.i(x, y, z)] = c; }
    box(x0, y0, z0, x1, y1, z1, c) { for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.set(x, y, z, c); }
    ball(cx, cy, cz, rx, ry, rz, c) {
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let z = Math.floor(cz - rz); z <= cz + rz; z++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2;
        if (d <= 1) { const k = typeof c === 'function' ? c(x, y, z, d) : c; if (k) this.set(x, y, z, k); }
      }
    }
    disc(cx, y, cz, r, c) { for (let z = Math.floor(cz - r); z <= cz + r; z++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x - cx) ** 2 + (z - cz) ** 2 <= r * r) this.set(x, y, z, c); }
  }

  const FACES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  // size: 한 칸 크기, at: 칸 좌표에서 원점이 될 자리, back: 뒷면(-z)도 만들지
  function mesh(g, size, at, { back = true, ao = true, seed = 5, vary = 0.035 } = {}) {
    let pos = new Int16Array(65536), col = new Uint8Array(65536), n = 0;
    const idx = [];
    const solid = (x, y, z) => g.get(x, y, z) !== 0;
    for (let y = 0; y < g.y; y++) for (let z = 0; z < g.z; z++) for (let x = 0; x < g.x; x++) {
      const c = g.a[g.i(x, y, z)];
      if (!c) continue;
      const lid = solid(x, y + 1, z) ? 0 : 32, p = palette[c], tint = p[3] ? 1 : 1 - vary + 2 * vary * hash(x * 7 + y * 131 + seed, z * 13 + y * 17);
      for (let f = 0; f < 6; f++) {
        if (f === 5 && !back) continue;
        const [nx, ny, nz] = FACES[f];
        if (solid(x + nx, y + ny, z + nz)) continue;
        if ((n + 4) * 4 > pos.length) { const a = new Int16Array(pos.length * 2); a.set(pos); pos = a; const b = new Uint8Array(col.length * 2); b.set(col); col = b; }
        const u = f < 2 ? [0, 1, 0] : [1, 0, 0], v = f < 4 && f > 1 ? [0, 0, 1] : f < 2 ? [0, 0, 1] : [0, 1, 0], occ = [];
        for (let k = 0; k < 4; k++) {
          const a = k === 1 || k === 2 ? 1 : 0, b = k > 1 ? 1 : 0, sa = a * 2 - 1, sb = b * 2 - 1;
          let o = 0;
          if (ao) {
            const X = x + nx, Y = y + ny, Z = z + nz;
            const s1 = solid(X + u[0] * sa, Y + u[1] * sa, Z + u[2] * sa), s2 = solid(X + v[0] * sb, Y + v[1] * sb, Z + v[2] * sb);
            const s3 = solid(X + u[0] * sa + v[0] * sb, Y + u[1] * sa + v[1] * sb, Z + u[2] * sa + v[2] * sb);
            o = s1 && s2 ? 3 : s1 + s2 + s3;
          }
          occ.push(o);
          const q = (n + k) * 4;
          pos[q] = x + (nx > 0 ? 1 : 0) + u[0] * a + v[0] * b; pos[q + 1] = y + (ny > 0 ? 1 : 0) + u[1] * a + v[1] * b; pos[q + 2] = z + (nz > 0 ? 1 : 0) + u[2] * a + v[2] * b;
          pos[q + 3] = f + o * 8 + lid;
          for (let e = 0; e < 3; e++) col[q + e] = Math.min(255, p[e] * tint);
          col[q + 3] = p[3];
        }
        if (occ[0] + occ[2] > occ[1] + occ[3]) idx.push(n + 1, n + 2, n + 3, n + 1, n + 3, n); else idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
        n += 4;
      }
    }
    return { pos: pos.slice(0, n * 4), col: col.slice(0, n * 4), idx: new Uint32Array(idx), size, at };
  }

  /* 등대섬. 한 칸이 0.25m, 섬은 가로 약 42m. */
  const V = 0.25, IX = 176, IZ = 116, BASE = 6;
  const top = new Float32Array(IX * IZ); // 땅 높이(칸), 바다면은 BASE
  function island() {
    const g = new Grid(IX, 112, IZ), r = rng(11);
    const T = { x: 62, z: 50 };
    for (let z = 0; z < IZ; z++) for (let x = 0; x < IX; x++) {
      const ex = (x - 88) / 80, ez = (z - 56) / 50, wob = (fbm(x * 0.045, z * 0.045) - 0.5) * 0.62;
      const d = Math.sqrt(ex * ex + ez * ez) + wob;
      let h = d > 1 ? (1 - d) * 26 : 15 * (1 - Math.pow(d, 1.7)) + fbm(x * 0.07 + 40, z * 0.07) * 7 * (1 - d);
      const hill = Math.exp(-(((x - T.x) / 27) ** 2 + ((z - T.z) / 25) ** 2)); h += hill * 15;
      const flat = Math.exp(-(((x - 112) / 15) ** 4 + ((z - 60) / 14) ** 4)); h = h * (1 - flat) + 10 * flat;
      const e = Math.max(0, 1 - Math.hypot(x - T.x, z - T.z) / 15); if (e > 0) h = h * (1 - Math.min(1, e * 2.4)) + 25 * Math.min(1, e * 2.4);
      top[x + z * IX] = Math.max(0, Math.round(h) + BASE);
    }
    const H = (x, z) => (x < 0 || z < 0 || x >= IX || z >= IZ ? 0 : top[Math.round(x) + Math.round(z) * IX]);
    for (let z = 0; z < IZ; z++) for (let x = 0; x < IX; x++) {
      const h = H(x, z), steep = Math.max(Math.abs(H(x + 1, z) - H(x - 1, z)), Math.abs(H(x, z + 1) - H(x, z - 1)));
      const n = fbm(x * 0.13 + 9, z * 0.13 + 4);
      for (let y = 0; y < h; y++) {
        const up = y - BASE; let c;
        if (up < 1) c = C.wet; else if (up < 4 + n * 2.5) c = steep > 3 ? C.rockL : C.sand; else c = steep > 3 || y < h - 2 ? (hash(x >> 1, (z >> 1) + (y >> 1) * 71) > 0.55 ? C.rock : hash(x >> 2, y >> 1) > 0.4 ? C.rockL : C.rockD) : n > 0.5 ? C.grass : C.grassD;
        g.a[g.i(x, y, z)] = c;
      }
    }
    // 바닷가 바위
    for (let k = 0; k < 26; k++) {
      const a = r() * 6.283, d = 0.86 + r() * 0.2, x = 88 + Math.cos(a) * 80 * d, z = 56 + Math.sin(a) * 50 * d, s = 1.6 + r() * 3.4;
      if (x > 118 && z > 60) continue;
      g.ball(x, BASE + s * 0.1, z, s * 1.25, s, s, (i, j) => (hash(i >> 1, j >> 1) > 0.5 ? C.rock : C.rockD));
    }
    // 등대: 위로 갈수록 가늘어지고 붉은 띠가 둘
    const b = H(T.x, T.z), tall = 56;
    for (let y = -2; y < 3; y++) g.disc(T.x, b + y, T.z, 11, C.rockL);
    for (let y = 0; y < tall; y++) { const t = y / tall, rad = 7.6 - 2.7 * t; g.disc(T.x, b + 3 + y, T.z, rad, (t > 0.22 && t < 0.4) || (t > 0.62 && t < 0.8) ? C.red : C.white); }
    const w = (y) => g.box(T.x - 1, b + y, T.z + 4, T.x, b + y + 3, T.z + 8, 0);
    [18, 34, 48].forEach((y) => { w(y); const q = 7.6 - 2.7 * (y - 3) / tall; g.box(T.x - 1, b + y, T.z + 4, T.x, b + y + 3, Math.floor(T.z + q - 1), C.window); });
    g.box(T.x - 2, b + 3, T.z + 6, T.x + 1, b + 9, T.z + 7, C.door);
    const q = b + 3 + tall;
    g.disc(T.x, q, T.z, 7.4, C.metal); g.disc(T.x, q + 1, T.z, 7.4, C.metal);
    for (let a = 0; a < 40; a++) { const x = T.x + Math.cos(a / 40 * 6.283) * 7, z = T.z + Math.sin(a / 40 * 6.283) * 7; if (a % 4 === 0) { g.set(x, q + 2, z, C.metal); g.set(x, q + 3, z, C.metal); } g.set(x, q + 4, z, C.metal); }
    for (let y = 2; y < 10; y++) g.disc(T.x, q + y, T.z, 4.1, C.lamp);
    for (let a = 0; a < 8; a++) for (let y = 2; y < 10; y++) g.set(T.x + Math.cos(a * 0.785 + 0.39) * 4.1, q + y, T.z + Math.sin(a * 0.785 + 0.39) * 4.1, C.metal);
    for (let y = 0; y < 6; y++) g.disc(T.x, q + 10 + y, T.z, 5.6 - y, C.red);
    g.box(T.x, q + 16, T.z, T.x, q + 19, T.z, C.metal);
    // 오두막
    const cx = 112, cz = 58, f = H(cx, cz);
    g.box(cx - 11, f - 2, cz - 8, cx + 11, f, cz + 8, C.rockL);
    g.box(cx - 10, f + 1, cz - 7, cx + 10, f + 11, cz + 7, C.wall);
    for (let k = 0; k < 10; k++) { g.box(cx - 12, f + 11 + k, cz - 9 + k, cx + 12, f + 11 + k, cz + 9 - k, k % 3 === 2 ? C.roofD : C.roof); if (k < 7) { g.box(cx - 10, f + 11 + k, cz - 7 + k, cx - 10, f + 11 + k, cz + 7 - k, C.wall); g.box(cx + 10, f + 11 + k, cz - 7 + k, cx + 10, f + 11 + k, cz + 7 - k, C.wall); } }
    g.box(cx + 5, f + 14, cz - 3, cx + 7, f + 24, cz - 1, C.rockL);
    g.box(cx - 2, f + 1, cz + 7, cx + 1, f + 8, cz + 7, C.door);
    [cx - 8, cx + 5].forEach((x) => { g.box(x - 1, f + 3, cz + 7, x + 4, f + 9, cz + 7, C.wood); g.box(x, f + 4, cz + 7, x + 3, f + 8, cz + 7, C.window); });
    g.box(cx + 10, f + 4, cz - 2, cx + 10, f + 8, cz + 2, C.window);
    // 오두막에서 선착장까지 길
    const px = 132;
    for (let z = cz + 9; z < IZ; z++) { const x = cx + (px - cx) * Math.min(1, (z - cz - 9) / 22) ** 0.8; for (let k = -2; k <= 2; k++) { const h = H(x + k, z); if (h > BASE + 1) g.set(x + k, h - 1, z, C.path); } }
    // 선착장
    const deck = BASE + 5;
    for (let z = 84; z < IZ; z++) for (let x = px - 4; x <= px + 4; x++) { g.set(x, deck, z, z % 3 === 0 ? C.woodD : C.wood); if (deck - 1 > 0 && H(x, z) >= deck) g.set(x, deck, z, C.wood); }
    for (let z = 90; z < IZ; z += 8) [px - 4, px + 4].forEach((x) => g.box(x, 0, z, x, deck + 2, z, C.woodD));
    g.box(px + 4, deck, IZ - 2, px + 4, deck + 9, IZ - 2, C.woodD); g.box(px + 3, deck + 9, IZ - 2, px + 4, deck + 11, IZ - 1, C.lantern);
    const spots = [[90, 38], [98, 30], [84, 72], [134, 50], [142, 58], [126, 36], [40, 62], [146, 44], [78, 82], [116, 30], [96, 84]];
    return { g, H, T, lampY: q + 6, cabin: [cx, f + 7, cz + 10], pier: [px + 4, deck + 10, IZ - 1], spots };
  }

  function trees(isl, kind) {
    const g = new Grid(IX, 112, IZ), r = rng(kind.length * 7 + 3);
    isl.spots.forEach(([x, z], i) => {
      const h = isl.H(x, z); if (h < BASE + 5) return;
      const s = 0.8 + r() * 0.45;
      if (kind === 'pine') {
        const t = Math.round(27 * s); g.box(x, h, z, x + 1, h + t, z + 1, C.trunk);
        for (let y = 5; y <= t + 3; y++) { const k = 1 - (y - 5) / (t - 1), saw = ((y * 0.23) % 1) * 1.9; const q = Math.max(0.6, 7.6 * s * k + 1.4 - saw); g.ball(x + 0.5, h + y, z + 0.5, q, 0.6, q, (a, b, c, d) => (d > 0.3 && hash(a * 3 + b, c * 5) < 0.12 ? 0 : hash(a + b, c) > 0.45 ? C.pine : C.pineD)); }
      } else if (kind === 'leaf') {
        const t = Math.round(12 * s); g.box(x, h, z, x + 1, h + t + 3, z + 1, C.trunk);
        [[0, 0, 0, 1], [5, -2, 2, 0.72], [-5, -1, -1, 0.75], [1, 4, -3, 0.7], [-2, 0, 5, 0.66]].forEach(([a, b, c, q]) => g.ball(x + a * s, h + t + 6 + b, z + c * s, 7.4 * s * q, 6 * s * q, 7 * s * q, (i2, j, k, d) => (d > 0.72 && hash(i2 * 3 + j, k * 5 + j) < 0.3 ? 0 : hash(i2 + j * 3, k) > 0.72 ? C.leafL : hash(i2, k + j) > 0.4 ? C.leaf : C.leafD)));
      } else {
        const t = Math.round(26 * s), lean = (r() - 0.5) * 0.7, lz = (r() - 0.5) * 0.4; let ex = x, ez = z;
        for (let y = 0; y < t; y++) { ex = x + lean * (y * y) / t * 0.55; ez = z + lz * (y * y) / t * 0.4; g.box(Math.round(ex), h + y, Math.round(ez), Math.round(ex) + 1, h + y, Math.round(ez) + 1, y % 3 ? C.trunk : C.woodD); }
        for (let a = 0; a < 9; a++) { const an = a / 9 * 6.283 + i, L = 11 + r() * 3; for (let k = 0; k <= L * 2; k++) { const d = k / 2, u = d / L, y = h + t + 1 + 3.4 * Math.sin(u * 1.9) - 7.5 * u * u, w2 = u < 0.12 ? 0 : 1.5 * (1 - u * 0.75); for (let e = -Math.round(w2); e <= Math.round(w2); e++) g.set(ex + Math.cos(an) * d - Math.sin(an) * e, y - Math.abs(e) * 0.7, ez + Math.sin(an) * d + Math.cos(an) * e, (k + e) % 3 ? C.palm : C.palmD); } }
        g.ball(ex + 1, h + t - 1, ez + 1, 2, 1.6, 2, C.coco);
      }
    });
    return g;
  }

  function hull(g, L, W, y0, H, cz, c1, c2) {
    for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) { const u = (x / (L - 1)) * 2 - 1, end = u > 0 ? 1 - Math.pow(u, 2.6) : 1 - Math.pow(-u, 6) * 0.45, w = W * end * (0.62 + 0.38 * (y / H)); if (u > 0.9 + 0.1 * (y / H)) continue; for (let z = -Math.floor(w); z <= Math.floor(w); z++) if (y === 0 || y === H - 2 || Math.abs(z) >= w - 1.2 || x < 2 || u > 0.86) g.set(x, y0 + y, cz + z, y === H - 2 && Math.abs(z) < w - 1 ? C.deck : y < H * 0.45 ? c2 : c1); }
  }
  function sailboat() {
    const g = new Grid(52, 66, 21), cz = 10;
    hull(g, 50, 7, 0, 8, cz, C.hull, C.hullB); g.box(12, 8, cz - 3, 22, 11, cz + 3, C.hull); g.box(13, 9, cz + 3, 21, 10, cz + 3, C.window);
    g.box(27, 7, cz, 27, 64, cz, C.wood); g.box(6, 13, cz, 27, 13, cz, C.wood);
    for (let y = 15; y < 62; y++) { const t = (y - 15) / 47, w = Math.round(20 * (1 - t) ** 0.9), belly = Math.sin(t * 2.6) * 2.4; for (let k = 0; k <= w; k++) g.set(26 - k, y, cz + belly * Math.sin((k / (w + 1)) * 3.1), y > 40 && y < 45 ? C.sailS : C.sail); }
    for (let y = 11; y < 54; y++) { const t = (y - 11) / 43, w = Math.round(19 * (1 - t)); for (let k = 0; k <= w; k++) g.set(28 + k, y, cz + 2 * Math.sin((k / (w + 1)) * 3) * (1 - t), C.sail); }
    g.set(27, 65, cz, C.lantern); return g;
  }
  function fishing() {
    const g = new Grid(40, 30, 17), cz = 8;
    hull(g, 38, 6, 0, 8, cz, C.hull, C.red); g.box(8, 7, cz - 4, 18, 15, cz + 4, C.white); g.box(9, 11, cz + 4, 17, 13, cz + 4, C.window); g.box(18, 11, cz - 3, 18, 13, cz + 3, C.window); g.box(7, 16, cz - 5, 20, 16, cz + 5, C.hullB);
    g.box(13, 17, cz, 13, 26, cz, C.woodD); g.box(13, 27, cz, 13, 28, cz, C.lantern); g.box(26, 8, cz, 26, 18, cz, C.woodD); g.box(24, 8, cz - 2, 29, 9, cz + 2, C.wood); return g;
  }
  function buoy() {
    const g = new Grid(13, 24, 13);
    for (let y = 0; y < 5; y++) g.disc(6, y, 6, y < 1 ? 5 : 6, C.buoy); for (let y = 5; y < 15; y++) { const q = 4 - (y - 5) * 0.28; [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => g.set(6 + a * q, y, 6 + b * q, y > 8 && y < 11 ? C.white : C.buoy)); }
    g.disc(6, 15, 6, 2.4, C.metal); g.box(5, 16, 5, 7, 18, 7, C.beacon); return g;
  }
  function whale() {
    const g = new Grid(64, 22, 27), cz = 13;
    for (let x = 0; x < 50; x++) { const t = x / 49, q = 9 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)), 0.62) * (t < 0.5 ? 0.45 + t * 1.1 : 1); g.ball(x + 13, 9 - (1 - t) * 1.5, cz, 1, q * 0.92, q, (a, y, z) => (y < 6 && t > 0.3 ? C.whaleL : hash(a, z + y * 3) > 0.93 ? C.rockD : C.whale)); }
    for (let k = 0; k < 13; k++) { const w = 3.2 - Math.abs(k - 5) * 0.33; for (let e = 0; e < w; e++) { g.set(12 - k * 0.55 - e, 9 + k * 0.14, cz + k, C.whale); g.set(12 - k * 0.55 - e, 9 + k * 0.14, cz - k, C.whale); } } g.box(9, 8, cz - 2, 15, 9, cz + 2, C.whale);
    for (let k = 0; k < 4; k++) g.box(28 - k, 16 + k, cz, 31 - k, 16 + k, cz, C.whale); return g;
  }
  function spout() { const g = new Grid(13, 26, 13), r = rng(4); for (let y = 0; y < 26; y++) { const w = 0.6 + (y / 26) ** 2 * 5.4; for (let k = 0; k < 2 + y * 0.5; k++) g.set(6 + (r() - 0.5) * 2 * w, y, 6 + (r() - 0.5) * 2 * w, C.foam); } return g; }
  function gull() {
    const g = new Grid(27, 6, 13); g.ball(13, 2.5, 6, 1.4, 1.4, 4.6, C.gull); g.ball(13, 3.4, 10, 1.2, 1.2, 1.4, C.gull); g.set(13, 3, 12, C.beak); g.box(12, 3, 0, 14, 3, 1, C.gull);
    for (let k = 1; k <= 12; k++) { const w = k < 6 ? 2 : 3 - (k - 5) * 0.32; for (let e = 0; e < Math.max(1, w); e++) { const z = 7 - (k > 6 ? (k - 6) * 0.6 : 0) - e, c = k > 10 ? C.gullT : C.gull; g.set(13 + k, 3, z, c); g.set(13 - k, 3, z, c); } } return g;
  }
  function cloud(seed) {
    // 뭉게구름: 큰 덩이 위에 작은 덩이를 얹고 밑은 고르지 않게 깎습니다
    const r = rng(seed * 97 + 13), X = 64 + Math.floor(r() * 26), Z = 30, g = new Grid(X, 30, Z), n = 4 + Math.floor(r() * 3), lumps = [];
    for (let k = 0; k < n; k++) { const t = (k + 0.5 + (r() - 0.5) * 0.5) / n, m = 1 - Math.abs(t * 2 - 1) ** 1.8, q = 4.5 + m * 5 * (0.55 + r() * 0.8), x = X * (0.16 + t * 0.68), z = Z / 2 + (r() - 0.5) * 7; lumps.push([x, 4 + q * 0.5, z, q]); for (let j = 0; j < 4; j++) { const a = r() * 6.283, p = q * (0.4 + r() * 0.28); lumps.push([x + Math.cos(a) * q * 0.85, 4 + q * (0.55 + r() * 0.6), z + Math.sin(a) * q * 0.7, p]); } }
    lumps.forEach(([x, y, z, q]) => g.ball(x, y, z, q * 1.12, q, q, (i, j, k, d) => (j < 3 + 2.4 * noise(i * 0.16 + seed * 5, k * 0.2) || (d > 0.8 && hash(i * 3 + j * 7, k * 5 + j) < 0.35) ? 0 : C.cloud)));
    return g;
  }
  function farIsland(seed, X) {
    const Z = 24, g = new Grid(X, 40, Z);
    for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++) { const u = (x / X) * 2 - 1, w = (z / Z) * 2 - 1, d = u * u + w * w * 0.8; if (d > 1) continue; const h = Math.round((1 - d) ** 0.8 * (9 + 28 * fbm(x * 0.05 + seed * 5, z * 0.06 + seed))); for (let y = 0; y < h; y++) g.a[g.i(x, y, z)] = y > h - 3 && y > 2 ? C.far : C.farR; } return g;
  }

  // 섬까지의 거리(물가의 거품과 얕은 물 색에 씁니다). 칸 하나가 0.75m.
  function shore() {
    const S = 3, pad = 24, W = Math.ceil(IX / S) + pad * 2, H = Math.ceil(IZ / S) + pad * 2, d = new Float32Array(W * H).fill(999);
    for (let z = 0; z < IZ; z++) for (let x = 0; x < IX; x++) if (top[x + z * IX] > BASE) d[pad + Math.floor(x / S) + (pad + Math.floor(z / S)) * W] = 0;
    const relax = (i, j, o, k) => { const v = d[j + o] + k; if (v < d[i]) d[i] = v; };
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = x + y * W; relax(i, i, -1, 1); relax(i, i, -W, 1); relax(i, i, -W - 1, 1.414); relax(i, i, -W + 1, 1.414); }
    for (let y = H - 2; y > 0; y--) for (let x = W - 2; x > 0; x--) { const i = x + y * W; relax(i, i, 1, 1); relax(i, i, W, 1); relax(i, i, W + 1, 1.414); relax(i, i, W - 1, 1.414); }
    const cell = S * V, out = new Uint8Array(W * H); for (let i = 0; i < out.length; i++) out[i] = Math.min(255, (d[i] * cell / 16) * 255);
    return { data: out, w: W, h: H, x0: (-IX / 2 - pad * S) * V, z0: (-IZ / 2 - pad * S) * V, sx: W * cell, sz: H * cell };
  }

  window.SeaModels = {
    build() {
      const isl = island(), at = [IX / 2, BASE, IZ / 2], rel = ([x, y, z]) => [(x - at[0]) * V, (y - at[1]) * V, (z - at[2]) * V], opt = { back: false };
      return {
        island: mesh(isl.g, V, at, opt), pine: mesh(trees(isl, 'pine'), V, at, opt), leaf: mesh(trees(isl, 'leaf'), V, at, opt), palm: mesh(trees(isl, 'palm'), V, at, opt),
        sail: mesh(sailboat(), 0.19, [25, 3, 10.5]), fishing: mesh(fishing(), 0.19, [19, 3, 8.5]), buoy: mesh(buoy(), 0.14, [6.5, 3, 6.5]), whale: mesh(whale(), 0.24, [36, 9, 13.5]), spout: mesh(spout(), 0.2, [6.5, 0, 6.5], { ao: false }), gull: mesh(gull(), 0.085, [13.5, 3, 6.5], { ao: false }),
        clouds: Array.from({ length: 7 }, (_, i) => { const g = cloud(i + 1); return mesh(g, 4, [g.x / 2, 3, g.z / 2], { vary: 0.012, back: false }); }),
        far: [mesh(farIsland(1, 130), 2, [65, 1, 12], opt), mesh(farIsland(2, 90), 2, [45, 1, 12], opt), mesh(farIsland(4, 60), 2, [30, 1, 12], opt)],
        shore: shore(), lamp: rel([isl.T.x + 0.5, isl.lampY, isl.T.z + 0.5]), cabin: rel(isl.cabin), pier: rel(isl.pier),
      };
    },
  };
})();
