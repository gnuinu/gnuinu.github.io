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
  color('pillar', '#a8483a'); color('tile', '#4b5563'); color('tileD', '#3b4450'); color('dan', '#3f8f7f'); color('danR', '#d9785c'); color('marble', '#ddd6c8');
  color('b1', '#e2604a', 46); color('b2', '#f3d9a0', 46); color('b3', '#3e7f9c', 46); color('basket', '#8f6a48');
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

  /* 씨앗값 하나로 정해지는 세계. 같은 값이면 언제나 같은 풍경입니다. */
  const repaint = (name, h) => { const p = palette[C[name]], c = hex(h); p[0] = c[0]; p[1] = c[1]; p[2] = c[2]; };
  const LANDMARKS = { lighthouse: '등대가 있는 섬', windmill: '풍차가 도는 섬', pavilion: '팔각정이 있는 섬', tree: '큰 나무가 선 섬', ruins: '돌기둥이 남은 섬' };
  function plan(seed) {
    const r = rng(seed), pick = (a) => a[Math.floor(r() * a.length)], range = (a, b) => a + (b - a) * r();
    const w = { seed, landmark: pick(['lighthouse', 'lighthouse', 'windmill', 'pavilion', 'tree', 'ruins']), mirror: r() < 0.5 ? -1 : 1, dx: range(-6, 5), dz: range(-12, 6), nx: Math.floor(r() * 900), nz: Math.floor(r() * 900), rx: range(64, 82), rz: range(41, 51), rough: range(0.4, 0.85), hill: range(7, 21), tx: Math.round(range(54, 72)), tz: Math.round(range(44, 54)), houses: pick([0, 1, 1, 2, 3]), trees: Math.round(range(6, 17)), mood: pick(['green', 'green', 'blossom', 'autumn', 'gold']), mix: r() };
    const paint = { sand: pick([['#e3cfa2', '#b49c74'], ['#efe6d2', '#c2b598'], ['#e8c3ae', '#bb9280'], ['#8d8683', '#625d5e']]), roof: pick([['#b4513f', '#96412f'], ['#3f6d8c', '#335a76'], ['#5b7a55', '#486445'], ['#d09a45', '#b07f34'], ['#6a5a78', '#564864']]), stripe: pick(['#c8483c', '#c8483c', '#2f6690', '#2f3a48', '#d8943a', '#3f8a78']), sail: pick([['#fffaf0', '#e8745f'], ['#fffaf0', '#3f7fa8'], ['#e9785c', '#fffaf0'], ['#f0c25a', '#c65f45'], ['#8fc4bd', '#fffaf0']]), buoy: pick(['#e0563f', '#e0563f', '#e3b23a', '#3f9a72']), leaf: { green: ['#5f8f4c', '#4a7a42', '#7ba659'], blossom: ['#f0b3c4', '#e292aa', '#fbd6dd'], autumn: ['#d9733a', '#b9502f', '#eba04a'], gold: ['#e3b13f', '#c98f2e', '#f2d06a'] }[w.mood] };
    repaint('sand', paint.sand[0]); repaint('wet', paint.sand[1]); repaint('roof', paint.roof[0]); repaint('roofD', paint.roof[1]); repaint('red', paint.stripe); repaint('sail', paint.sail[0]); repaint('sailS', paint.sail[1]); repaint('buoy', paint.buoy); ['leaf', 'leafD', 'leafL'].forEach((n, i) => repaint(n, paint.leaf[i]));
    w.water = pick([[1, 1, 1], [0.8, 1.12, 0.98], [0.9, 0.94, 1.16], [1.05, 1.02, 0.9]]); w.dusk = pick([[1, 1, 1], [1.06, 0.93, 1.12], [1.05, 1.06, 0.86], [0.92, 0.96, 1.2], [1.08, 0.9, 0.95]]);
    w.far = Array.from({ length: 1 + Math.floor(r() * 4) }, (_, i, ) => ({ kind: pick(['hills', 'hills', 'pillars', 'mesa', 'cone']), seed: 1 + Math.floor(r() * 500), X: Math.round(range(54, 136)), at: r(), z: range(-740, -1000), s: range(0.85, 1.25) }));
    w.sails = pick([1, 1, 2, 3]); w.fishing = r() < 0.75; w.balloons = r() < 0.3 ? 2 + Math.floor(r() * 3) : 0; w.lanterns = r() < 0.4; w.aurora = r() < 0.28 ? range(0.6, 1) : 0; w.shift = range(0, 400); w.label = `${LANDMARKS[w.landmark]}과 돛단배가 보이는 잔잔한 바다`;
    return w;
  }

  /* 섬. 한 칸이 0.25m, 가로 최대 42m. */
  const V = 0.25, IX = 176, IZ = 116, BASE = 6;
  const top = new Float32Array(IX * IZ); // 땅 높이(칸), 바다면은 BASE
  function island(w) {
    const g = new Grid(IX, 116, IZ), r = rng(w.seed + 11), T = { x: w.tx, z: w.tz };
    const homes = [[112, 58], [138, 48], [92, 74]].slice(0, w.houses);
    for (let z = 0; z < IZ; z++) for (let x = 0; x < IX; x++) {
      const ex = (x - 88) / w.rx, ez = (z - 56) / w.rz, wob = (fbm(x * 0.045 + w.nx, z * 0.045 + w.nz) - 0.5) * w.rough, d = Math.sqrt(ex * ex + ez * ez) + wob;
      let h = d > 1 ? (1 - d) * 26 : 15 * (1 - Math.pow(Math.max(0, d), 1.7)) + fbm(x * 0.07 + w.nx + 40, z * 0.07 + w.nz) * 7 * (1 - d);
      h += Math.exp(-(((x - T.x) / 27) ** 2 + ((z - T.z) / 25) ** 2)) * w.hill;
      homes.forEach(([hx, hz], i) => { const k = i ? 11 : 14, flat = Math.exp(-(((x - hx) / k) ** 4 + ((z - hz) / k) ** 4)); h = h * (1 - flat) + 10 * flat; });
      const e = Math.max(0, 1 - Math.hypot(x - T.x, z - T.z) / 15), lift = w.hill + 10; if (e > 0) h = h * (1 - Math.min(1, e * 2.4)) + lift * Math.min(1, e * 2.4);
      const rim = Math.min(x, z, IX - 1 - x, IZ - 1 - z); if (rim < 5) h = Math.min(h, rim - 5);
      top[x + z * IX] = Math.max(0, Math.round(h) + BASE);
    }
    const H = (x, z) => (x < 0 || z < 0 || x >= IX || z >= IZ ? 0 : top[Math.round(x) + Math.round(z) * IX]);
    for (let z = 0; z < IZ; z++) for (let x = 0; x < IX; x++) {
      const h = H(x, z), steep = Math.max(Math.abs(H(x + 1, z) - H(x - 1, z)), Math.abs(H(x, z + 1) - H(x, z - 1))), n = fbm(x * 0.13 + 9, z * 0.13 + 4);
      for (let y = 0; y < h; y++) {
        const up = y - BASE; let c;
        if (up < 1) c = C.wet; else if (up < 4 + n * 2.5) c = steep > 3 ? C.rockL : C.sand; else c = steep > 3 || y < h - 2 ? (hash(x >> 1, (z >> 1) + (y >> 1) * 71) > 0.55 ? C.rock : hash(x >> 2, y >> 1) > 0.4 ? C.rockL : C.rockD) : n > 0.5 ? C.grass : C.grassD;
        g.a[g.i(x, y, z)] = c;
      }
    }
    // 바닷가 바위: 물가에 닿은 자리만 골라 놓습니다
    for (let k = 0, n = 0; k < 400 && n < 24; k++) { const x = 6 + r() * (IX - 12), z = 6 + r() * (IZ - 12), h = H(x, z); if (h < BASE - 2 || h > BASE + 2 || (x > 118 && z > 60)) continue; n++; const s = 1.6 + r() * 3.4; g.ball(x, BASE + s * 0.1, z, s * 1.25, s, s, (i, j) => (hash(i >> 1, j >> 1) > 0.5 ? C.rock : C.rockD)); }
    const b = H(T.x, T.z), at = { x: T.x, z: T.z, y: b }; let mark = {};
    for (let y = -3; y < 2; y++) g.disc(T.x, b + y, T.z, 12, C.rockL);
    if (w.landmark === 'lighthouse') mark = lighthouse(g, at); else if (w.landmark === 'windmill') mark = windmill(g, at); else if (w.landmark === 'pavilion') mark = pavilion(g, at); else if (w.landmark === 'tree') mark = greatTree(g, at, r); else mark = ruins(g, at, r);
    homes.forEach(([x, z], i) => cabin(g, x, z, H(x, z), i ? 0.72 : 1));
    // 집에서 선착장까지 길
    const cx = homes.length ? 112 : T.x + 6, cz = homes.length ? 58 : T.z + 6, px = 132;
    for (let z = cz + 9; z < IZ; z++) { const x = cx + (px - cx) * Math.min(1, (z - cz - 9) / 22) ** 0.8; for (let k = -2; k <= 2; k++) { const h = H(x + k, z); if (h > BASE + 1) g.set(x + k, h - 1, z, C.path); } }
    const deck = BASE + 5; let from = 84; while (from < 104 && H(px, from) > deck) from++;
    for (let z = from; z < IZ; z++) for (let x = px - 4; x <= px + 4; x++) g.set(x, deck, z, z % 3 === 0 ? C.woodD : C.wood);
    for (let z = from + 4; z < IZ; z += 8) [px - 4, px + 4].forEach((x) => g.box(x, 0, z, x, deck + 2, z, C.woodD));
    g.box(px + 4, deck, IZ - 2, px + 4, deck + 9, IZ - 2, C.woodD); g.box(px + 3, deck + 9, IZ - 2, px + 4, deck + 11, IZ - 1, C.lantern);
    // 나무 심을 자리
    const spots = [];
    for (let k = 0; k < 900 && spots.length < w.trees; k++) { const x = Math.round(12 + r() * (IX - 24)), z = Math.round(10 + r() * (IZ - 26)); if (H(x, z) < BASE + 5 || Math.hypot(x - T.x, z - T.z) < (w.landmark === 'tree' ? 24 : 17) || homes.some(([a, c]) => Math.abs(x - a) < 17 && z - c > -11 && z - c < 26) || (Math.abs(x - px) < 9 && z > 70) || spots.some(([a, c]) => Math.hypot(x - a, z - c) < 8)) continue; spots.push([x, z]); }
    const first = homes[0]; return { g, H, T, mark, cabin: first ? [first[0], H(...first) + 7, first[1] + 10] : mark.glow || [T.x, b + 6, T.z + 12], pier: [px + 4, deck + 10, IZ - 1], spots };
  }
  function lighthouse(g, T) {
    const b = T.y, tall = 56;
    for (let y = 0; y < tall; y++) { const t = y / tall, rad = 7.6 - 2.7 * t; g.disc(T.x, b + 2 + y, T.z, rad, (t > 0.22 && t < 0.4) || (t > 0.62 && t < 0.8) ? C.red : C.white); }
    [18, 34, 48].forEach((y) => { const q = 7.6 - 2.7 * (y - 3) / tall; g.box(T.x - 1, b + y, T.z + 4, T.x, b + y + 3, T.z + 8, 0); g.box(T.x - 1, b + y, T.z + 4, T.x, b + y + 3, Math.floor(T.z + q - 1), C.window); });
    g.box(T.x - 2, b + 2, T.z + 6, T.x + 1, b + 8, T.z + 7, C.door);
    const q = b + 2 + tall, ring = (y, a) => g.set(T.x + Math.cos(a / 40 * 6.283) * 7, q + y, T.z + Math.sin(a / 40 * 6.283) * 7, C.metal);
    g.disc(T.x, q, T.z, 7.4, C.metal); g.disc(T.x, q + 1, T.z, 7.4, C.metal);
    for (let a = 0; a < 40; a++) { if (a % 4 === 0) { ring(2, a); ring(3, a); } ring(4, a); }
    for (let y = 2; y < 10; y++) g.disc(T.x, q + y, T.z, 4.1, C.lamp);
    for (let a = 0; a < 8; a++) for (let y = 2; y < 10; y++) g.set(T.x + Math.cos(a * 0.785 + 0.39) * 4.1, q + y, T.z + Math.sin(a * 0.785 + 0.39) * 4.1, C.metal);
    for (let y = 0; y < 6; y++) g.disc(T.x, q + 10 + y, T.z, 5.6 - y, C.red);
    g.box(T.x, q + 16, T.z, T.x, q + 19, T.z, C.metal);
    return { lamp: [T.x + 0.5, q + 6, T.z + 0.5] };
  }
  function windmill(g, T) {
    const b = T.y + 2, tall = 36;
    for (let y = 0; y < tall; y++) g.disc(T.x, b + y, T.z, 9.4 - 3.4 * (y / tall), y < 3 ? C.rockL : C.white);
    for (let y = 0; y < 9; y++) g.disc(T.x, b + tall + y, T.z, 7.4 - y * y * 0.085, y ? (y % 3 === 2 ? C.roofD : C.roof) : C.woodD);
    g.box(T.x - 2, b, T.z + 7, T.x + 2, b + 8, T.z + 9, C.door);
    [[0, 15], [0, 26]].forEach(([x, y]) => g.box(T.x + x - 1, b + y, T.z + 5, T.x + x + 1, b + y + 3, T.z + Math.floor(9.4 - 3.4 * (y / tall)), C.window));
    g.box(T.x, b + tall, T.z + 5, T.x + 1, b + tall + 1, T.z + 10, C.woodD);
    return { hub: [T.x + 1, b + tall + 1, T.z + 11.5], glow: [T.x, b + 8, T.z + 14] };
  }
  function blades() { const g = new Grid(63, 63, 2), c = 31; g.box(c - 2, c - 2, 0, c + 2, c + 2, 1, C.woodD); for (let k = 3; k < 31; k++) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([x, y]) => { g.set(c + x * k, c + y * k, 0, C.woodD); if (k > 7) for (let e = 1; e < 7; e++) if (e === 6 || k % 5 === 0 || k === 30) g.set(c + x * k - y * e, c + y * k + x * e, 0, C.wood); else g.set(c + x * k - y * e, c + y * k + x * e, 0, C.sail); }); return g; }
  function pavilion(g, T) {
    const b = T.y + 2, oct = (x, z) => { const a = Math.abs(x), c = Math.abs(z); return Math.max(a, c, (a + c) * 0.7071 * 1.0); }, layer = (y, R, c) => { for (let z = -Math.ceil(R); z <= R; z++) for (let x = -Math.ceil(R); x <= R; x++) if (oct(x, z) <= R) g.set(T.x + x, y, T.z + z, typeof c === 'function' ? c(x, z) : c); };
    for (let y = 0; y < 3; y++) layer(b + y, 13 - y, C.rockL); layer(b + 3, 10.5, C.wood);
    const cols = Array.from({ length: 8 }, (_, i) => [Math.cos((i + 0.5) * 0.7854) * 9.6, Math.sin((i + 0.5) * 0.7854) * 9.6]);
    cols.forEach(([x, z]) => g.box(Math.round(T.x + x), b + 4, Math.round(T.z + z), Math.round(T.x + x) + 1, b + 19, Math.round(T.z + z) + 1, C.pillar));
    layer(b + 7, 9.6, (x, z) => (oct(x, z) > 8.7 && !(z > 7 && Math.abs(x) < 4) ? C.pillar : 0)); layer(b + 18, 10.4, C.dan); layer(b + 19, 11.2, (x, z) => ((x + z) & 1 ? C.dan : C.danR));
    // 기와지붕: 처마 끝이 살짝 들립니다
    for (let z = -17; z <= 17; z++) for (let x = -17; x <= 17; x++) { const o = oct(x, z), rr = Math.hypot(x, z); if (o > 15.4) continue; const t = o / 15.4, y = 20 + 13 * Math.pow(1 - t, 1.55) + Math.max(0, rr - 13.6) * 0.9; for (let k = 0; k < 2; k++) g.set(T.x + x, b + y + k, T.z + z, k ? (Math.round(Math.atan2(z, x) * 9) % 2 ? C.tile : C.tileD) : C.woodD); if (o < 9) for (let k = 20; k < y; k++) g.set(T.x + x, b + k, T.z + z, C.woodD); }
    g.ball(T.x, b + 36, T.z, 1.7, 2.6, 1.7, C.tileD); g.box(T.x - 1, b + 13, T.z - 1, T.x + 1, b + 16, T.z + 1, C.lantern);
    return { glow: [T.x, b + 13, T.z + 7] };
  }
  function greatTree(g, T, r) {
    const b = T.y, puffs = [[0, 34, 0, 15]];
    for (let y = -2; y < 27; y++) g.disc(T.x + Math.sin(y * 0.12) * 2, b + y, T.z, 4.6 - y * 0.08 + (y < 4 ? (4 - y) * 0.9 : 0), hash(y >> 1, 3) > 0.5 ? C.trunk : C.woodD);
    for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + r() * 0.5, L = 13 + r() * 8, hy = 22 + r() * 11; for (let t = 0; t < 1; t += 0.03) g.ball(T.x + Math.cos(a) * L * t, b + 17 + (hy - 17) * Math.sqrt(t), T.z + Math.sin(a) * L * 0.8 * t, 1.7 - t, 1.5 - t * 0.7, 1.7 - t, C.trunk); puffs.push([Math.cos(a) * L, hy + 2, Math.sin(a) * L * 0.8, 7.5 + r() * 3.5]); }
    puffs.forEach(([x, y, z, q]) => g.ball(T.x + x, b + y, T.z + z, q * 1.12, q * 0.78, q, (i, j, k, d) => (d > 0.74 && hash(i * 3 + j, k * 5 + j) < 0.32 ? 0 : hash(i + j * 3, k) > 0.7 ? C.leafL : hash(i, k + j) > 0.4 ? C.leaf : C.leafD)));
    [[-13, 6], [11, 8], [2, 13]].forEach(([x, z]) => { g.box(T.x + x, b + 14, T.z + z, T.x + x, b + 24, T.z + z, C.woodD); g.box(T.x + x - 1, b + 11, T.z + z - 1, T.x + x + 1, b + 13, T.z + z + 1, C.lantern); });
    return { glow: [T.x + 2, b + 11, T.z + 15] };
  }
  function ruins(g, T, r) {
    const b = T.y + 2; for (let y = 0; y < 2; y++) g.disc(T.x, b + y, T.z, 17 - y * 2, C.rockL);
    const tops = []; for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283 + 0.2, x = T.x + Math.cos(a) * 15, z = T.z + Math.sin(a) * 11, whole = k > 3 || r() > 0.5, h = whole ? 25 : 8 + Math.floor(r() * 12); for (let y = 0; y < h; y++) g.disc(x, b + 2 + y, z, y < 2 || (whole && y > h - 3) ? 2.3 : 1.5, hash(k, y >> 2) > 0.4 ? C.marble : C.rockL); tops.push(whole ? [x, z] : null); }
    for (let k = 0; k < 7; k++) { const p = tops[k], q = tops[(k + 1) % 7]; if (p && q && r() > 0.35) for (let t = 0; t <= 1; t += 0.05) { const x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t; g.box(x - 1, b + 27, z - 1, x + 1, b + 29, z + 1, C.marble); } }
    g.disc(T.x, b + 2, T.z, 4.5, C.rockD); g.disc(T.x, b + 3, T.z, 3.4, C.lantern); g.ball(T.x, b + 6, T.z, 1.6, 3.4, 1.6, C.lantern);
    return { glow: [T.x, b + 8, T.z + 5] };
  }
  function cabin(g, cx, cz, f, k) {
    const X = Math.round(10 * k), Z = Math.round(7 * k), h = Math.round(11 * k), R = Z + 3;
    g.box(cx - X - 1, f - 3, cz - Z - 1, cx + X + 1, f, cz + Z + 1, C.rockL); g.box(cx - X, f + 1, cz - Z, cx + X, f + h, cz + Z, C.wall);
    for (let i = 0; i < R; i++) { g.box(cx - X - 2, f + h + i, cz - Z - 2 + i, cx + X + 2, f + h + i, cz + Z + 2 - i, i % 3 === 2 ? C.roofD : C.roof); if (i < Z) [-X, X].forEach((x) => g.box(cx + x, f + h + i, cz - Z + i, cx + x, f + h + i, cz + Z - i, C.wall)); }
    g.box(cx + X - 5, f + h + 3, cz - 3, cx + X - 3, f + h + R + 3, cz - 1, C.rockL); g.box(cx - 2, f + 1, cz + Z, cx + 1, f + Math.round(8 * k), cz + Z, C.door);
    [cx - X + 2, cx + X - 5].forEach((x) => { g.box(x - 1, f + 3, cz + Z, x + 4, f + h - 2, cz + Z, C.wood); g.box(x, f + 4, cz + Z, x + 3, f + h - 3, cz + Z, C.window); });
    g.box(cx + X, f + 4, cz - 2, cx + X, f + h - 3, cz + 2, C.window);
  }

  function trees(isl, kinds, seed) {
    const g = new Grid(IX, 116, IZ), r = rng(seed);
    isl.spots.forEach(([x, z], i) => {
      const h = isl.H(x, z), s = 0.75 + r() * 0.5, kind = r() < kinds[1] ? kinds[2] : kinds[0];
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
  function farIsland(seed, X, kind) {
    const Z = 24, g = new Grid(X, 56, Z), r = rng(seed), rocks = Array.from({ length: 5 + Math.floor(X / 16) }, () => [X * (0.1 + r() * 0.8), Z * (0.3 + r() * 0.4), 3 + r() * 5, 14 + r() * 36]);
    for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++) {
      const u = (x / X) * 2 - 1, w = (z / Z) * 2 - 1, d = u * u + w * w * 0.8; let h = 0;
      if (kind === 'pillars') rocks.forEach(([a, c, q, t]) => { const e = Math.hypot(x - a, z - c) / (q * (0.85 + 0.3 * noise(x * 0.4, z * 0.4 + a))); if (e < 1) h = Math.max(h, t * (1 - e ** 5) + 2 * noise(x * 0.5, z)); });
      else if (d < 1) { const n = fbm(x * 0.05 + seed * 5, z * 0.06 + seed); h = kind === 'mesa' ? Math.min(11 + 13 * noise(x * 0.05 + seed, 2) + 2 * noise(x * 0.3, z * 0.3), (1 - d) * 46 * (0.4 + 0.9 * n)) : kind === 'cone' ? Math.min(44 * Math.max(0, 1 - Math.hypot(u, w * 0.55)) ** 1.35 + 5 * n * (1 - d), 34 + n * 3) : (1 - d) ** 0.8 * (9 + 28 * n); }
      h = Math.round(h); for (let y = 0; y < h && y < 56; y++) g.a[g.i(x, y, z)] = y > h - 3 && y > 2 && !(kind === 'cone' && y > 24) ? C.far : C.farR;
    } return g;
  }
  function balloon(c1, c2) { const g = new Grid(23, 34, 23), cc = 11; for (let y = 10; y < 34; y++) { const t = (y - 10) / 23, q = t < 0.45 ? 3 + 8 * Math.sin(t / 0.45 * 1.5708) : 11 * Math.sqrt(Math.max(0, 1 - ((t - 0.45) / 0.56) ** 2)); for (let z = 0; z < 23; z++) for (let x = 0; x < 23; x++) if (Math.hypot(x - cc, z - cc) <= q) g.set(x, y, z, Math.floor((Math.atan2(z - cc, x - cc) + 3.1416) / 0.7854) % 2 ? c1 : c2); } g.box(cc - 2, 0, cc - 2, cc + 2, 3, cc + 2, C.basket); [[-2, -2], [2, -2], [-2, 2], [2, 2]].forEach(([a, b]) => g.box(cc + a, 4, cc + b, cc + a, 9, cc + b, C.woodD)); return g; }
  function lantern() { const g = new Grid(5, 6, 5); g.box(0, 0, 0, 4, 0, 4, C.woodD); g.box(1, 1, 1, 3, 4, 3, C.lantern); return g; }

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
    parts: { Grid, mesh, cloud, farIsland, C, rng, hash, fbm },
    build(seed) {
      const w = plan(seed), isl = island(w), at = [IX / 2, BASE, IZ / 2], rel = ([x, y, z]) => [(x - at[0]) * V, (y - at[1]) * V, (z - at[2]) * V], opt = { back: false };
      const grove = (kinds, n) => mesh(trees(isl, kinds, seed + n), V, at, opt);
      return {
        world: w, island: mesh(isl.g, V, at, opt), pine: grove(['pine', w.mix * 0.6, 'leaf'], 1), leaf: grove(['leaf', w.mix * 0.5, 'pine'], 2), palm: grove(['palm', w.mix * 0.4, 'leaf'], 3),
        sail: mesh(sailboat(), 0.19, [25, 3, 10.5]), fishing: mesh(fishing(), 0.19, [19, 3, 8.5]), buoy: mesh(buoy(), 0.14, [6.5, 3, 6.5]), whale: mesh(whale(), 0.24, [36, 9, 13.5]), spout: mesh(spout(), 0.2, [6.5, 0, 6.5], { ao: false }), gull: mesh(gull(), 0.085, [13.5, 3, 6.5], { ao: false }),
        blades: mesh(blades(), V, [31.5, 31.5, 1]), balloons: [mesh(balloon(C.b1, C.b2), 0.55, [11.5, 0, 11.5]), mesh(balloon(C.b3, C.b2), 0.55, [11.5, 0, 11.5])], float: mesh(lantern(), 0.16, [2.5, 1, 2.5]),
        clouds: Array.from({ length: 7 }, (_, i) => { const g = cloud((seed % 9000) + i * 13 + 1); return mesh(g, 4, [g.x / 2, 3, g.z / 2], { vary: 0.012, back: false }); }),
        far: w.far.map((f) => mesh(farIsland(f.seed, f.X, f.kind), 2, [f.X / 2, 1, 12], opt)),
        shore: shore(), lamp: isl.mark.lamp ? rel(isl.mark.lamp) : null, hub: isl.mark.hub ? rel(isl.mark.hub) : null, cabin: rel(isl.cabin), pier: rel(isl.pier),
      };
    },
  };
})();
