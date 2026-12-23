// 도시 설계. 씨앗값 하나로 강, 도심, 건물, 상징물을 정하고 모두 상자(가로, 높이, 세로)로 내보냅니다.
(() => {
  'use strict';
  const { rng, fbm, hash } = window.SeaModels.parts;
  const CELL = 80, LOT = 60;
  const K = { WIN: 0, BAND: 1, GLASS: 2, PLAIN: 3, GLOW: 4, WATER: 5, DECK: 6, GROUND: 7, LEAF: 8 };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const LOOKS = [
    { wall: ['#e9ecef', '#d5dbe0', '#c3ccd4', '#f3f1ec', '#aeb9c4'], glass: '#5f8ba6', a: '#ffb45e', b: '#6fd6d0' },
    { wall: ['#ece1d0', '#d9c8b0', '#c7ae92', '#f4ecdf', '#b59f8a'], glass: '#6d8f95', a: '#ff9a62', b: '#8fd0ff' },
    { wall: ['#d9dde6', '#b9c0d2', '#9aa4bd', '#ebedf4', '#7f8aa8'], glass: '#4d6f9c', a: '#ff8fae', b: '#9fc4ff' },
    { wall: ['#dfe8e0', '#c2d2c6', '#a3b9ab', '#f0f3ec', '#8aa395'], glass: '#4f8c86', a: '#ffd27a', b: '#7ff0c4' },
    { wall: ['#e6d8d3', '#cdb5ae', '#b18f8a', '#f1e8e3', '#977774'], glass: '#7a7f9e', a: '#ffc27a', b: '#c9a2ff' },
  ];
  const LANDMARKS = { elevator: '하늘로 이어진 우주 엘리베이터', rings: '전망대를 얹은 첨탑', terrace: '숲을 품은 계단 도시', twins: '구름다리로 이어진 쌍둥이 탑' };

  function plan(seed) {
    const r = rng(seed), pick = (a) => a[Math.floor(r() * a.length)], range = (a, b) => a + (b - a) * r();
    const w = { seed, look: pick(LOOKS), landmark: pick(Object.keys(LANDMARKS)), mirror: r() < 0.5 ? -1 : 1, alt: range(620, 860), sx: range(0, 500), sz: range(0, 500) };
    w.river = { on: r() < 0.8, x: range(-900, 500), amp: range(260, 720), f: range(0.0006, 0.0011), ph: range(0, 6.28), w: range(110, 230), slope: range(-0.25, 0.25) };
    w.hubs = Array.from({ length: 3 }, (_, i) => [range(-700, 1100) + (i - 1) * 900, -1500 - i * 1500 - range(0, 900), range(420, 900)]);
    w.mark = [range(180, 620), range(-3300, -4300)];
    w.dusk = pick([[1, 1, 1], [1.06, 0.93, 1.12], [1.05, 1.06, 0.86], [0.92, 0.96, 1.2], [1.08, 0.9, 0.95]]); w.aurora = r() < 0.2 ? range(0.5, 0.9) : 0;
    w.ships = 1 + Math.floor(r() * 3); w.green = range(0.14, 0.3); w.shift = range(0, 400);
    w.label = `높은 곳에서 내려다본 미래 도시. 멀리 ${LANDMARKS[w.landmark]}가 보입니다`.replace('첨탑가', '첨탑이').replace('탑가', '탑이');
    return w;
  }

  function build(seed, wide) {
    const w = plan(seed), look = w.look, walls = look.wall.map(hex), A = hex(look.a), B = hex(look.b), glass = hex(look.glass), leafs = ['#5f8f55', '#4b7a49', '#7aa561', '#86a94f'].map(hex);
    let n = 0, cap = 65536, f = new Float32Array(cap * 6), c = new Uint8Array(cap * 8);
    // 가운데 x, 바닥 y, 가운데 z, 크기, 색, 겉면 종류, 빛깔, 난수
    const box = (x, y, z, sx, sy, sz, col, kind, glow = A, rnd = 0.5) => {
      if (n === cap) { cap *= 2; const a = new Float32Array(cap * 6); a.set(f); f = a; const b = new Uint8Array(cap * 8); b.set(c); c = b; }
      f.set([x, y, z, sx, sy, sz], n * 6); c.set([col[0], col[1], col[2], kind, glow[0], glow[1], glow[2], Math.floor(rnd * 255)], n * 8); n++;
    };
    const round = (x, y, z, R, h, ...rest) => { box(x, y, z, R * 1.84, h, R * 0.76, ...rest); box(x, y, z, R * 1.42, h - 0.4, R * 1.42, ...rest); box(x, y, z, R * 0.76, h - 0.8, R * 1.84, ...rest); };
    const riverAt = (z) => w.river.x + w.river.slope * z + Math.sin(z * w.river.f + w.river.ph) * w.river.amp;
    const wet = (x, z) => w.river.on && Math.abs(x - riverAt(z)) < w.river.w;
    const [mx, mz] = w.mark, near = (x, z, R) => Math.hypot(x - mx, z - mz) < R;

    const tree = (r, x, z, y, s) => { const g = leafs[Math.floor(r() * 4)]; box(x, y, z, s, s * 0.9, s, g, K.LEAF, A, r()); if (s > 9) box(x + (r() - 0.5) * s * 0.5, y + s * 0.6, z + (r() - 0.5) * s * 0.5, s * 0.66, s * 0.7, s * 0.66, leafs[Math.floor(r() * 4)], K.LEAF, A, r()); };
    function park(r, x, z, far) {
      box(x, 0, z, LOT + 8, 4, LOT + 8, leafs[1], K.LEAF, A, r());
      if (r() < 0.3) round(x + 4, 4, z - 4, 13, 1.2, glass, K.WATER);
      for (let i = far ? 11 : 0; i < 15; i++) tree(r, x + (r() - 0.5) * 58, z + (r() - 0.5) * 58, 4, 6 + r() * 7 + (far ? 5 : 0));
      if (r() < 0.22) for (let i = 0; i < 6; i++) round(x, 4 + i * 4, z, 22 * Math.sqrt(1 - (i / 6.4) ** 2), 4, glass, K.GLASS, B, 0.9);
    }
    const garden = (r, x, y, z, s) => { box(x, y, z, s, 1.6, s, leafs[0], K.LEAF, A, r()); for (let i = 0; i < 3; i++) tree(r, x + (r() - 0.5) * s * 0.7, z + (r() - 0.5) * s * 0.7, y + 1, 5 + r() * 3); };
    const roof = (r, x, y, z, s, far) => { if (far) return; const q = r(); if (q < 0.3) garden(r, x, y, z, s * 0.8); else if (q < 0.7) for (let i = 0; i < 3; i++) box(x + (r() - 0.5) * s * 0.6, y, z + (r() - 0.5) * s * 0.6, 5 + r() * 8, 3 + r() * 7, 5 + r() * 8, walls[4], K.PLAIN); else if (q < 0.73) round(x, y, z, Math.min(11, s * 0.36), 1.6, A, K.GLOW, B); };
    function low(r, x, z, d, far) {
      if (r() < 0.4) { // 넓고 낮은 건물 하나에 큰 옥상 정원
        const h = 12 + r() * 26 + d * 40, s = 52; box(x, 4, z, s, h, s, walls[Math.floor(r() * 4)], r() < 0.6 ? K.BAND : K.GLASS, A, r()); if (r() < 0.75) { box(x, 4 + h, z, s - 6, 1.6, s - 6, leafs[1], K.LEAF, A, r()); if (!far) for (let i = 0; i < 8; i++) tree(r, x + (r() - 0.5) * 38, z + (r() - 0.5) * 38, 5 + h, 5 + r() * 6); } else round(x, 4 + h, z, 17, 9, glass, K.GLASS, B, 0.8); return;
      }
      const m = 2; for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const s = 24 + r() * 5, h = 14 + r() * r() * 60 + d * 60, X = x + (i - 0.5) * 31, Z = z + (j - 0.5) * 31, k = r(); if (r() < 0.1) { if (!far) for (let q = 0; q < 3; q++) tree(r, X + (r() - 0.5) * 18, Z + (r() - 0.5) * 18, 4, 7 + r() * 5); continue; } box(X, 4, Z, s, h, s * (0.8 + r() * 0.25), walls[Math.floor(k * 4.99)], k < 0.5 ? K.WIN : K.BAND, A, r()); roof(r, X, 4 + h, Z, s, far); }
    }
    function tower(r, x, z, H, far) {
      const wall = walls[Math.floor(r() * 5)], kind = r() < 0.36 ? K.WIN : r() < 0.55 ? K.BAND : K.GLASS, col = kind === K.GLASS ? glass : wall, glow = r() < 0.7 ? A : B, q = r(), rnd = r(), lit = r() < 0.4 ? K.GLOW : K.PLAIN, trim = lit === K.GLOW ? glow : wall;
      box(x, 4, z, LOT - 6, 14 + r() * 14, LOT - 6, walls[1], K.BAND, glow, r());
      if (q < 0.34) { // 계단식
        let y = 4, s = 46 + r() * 8, left = H; const t = 3 + Math.floor(r() * 3);
        for (let i = 0; i < t; i++) { const h = i === t - 1 ? left : left * (0.36 + r() * 0.22); box(x, y, z, s, h, s * (0.86 + 0.14 * (i & 1)), col, kind, glow, rnd); y += h; left -= h; box(x, y, z, s + 2, 2, s + 2, wall, K.PLAIN); if (!far && i < t - 1) garden(r, x, y + 1, z, s * 0.96); s *= 0.72 + r() * 0.1; }
        box(x, y + 2, z, s * 0.9, 5, s * 0.9, trim, lit, glow); box(x, y + 7, z, 3, 26 + H * 0.12, 3, wall, K.PLAIN);
      } else if (q < 0.58) { // 둥근 탑
        const R = 21 + r() * 6; round(x, 4, z, R, H, col, kind, glow, rnd); round(x, 4 + H * 0.62, z, R + 3, 5, trim, lit, glow); round(x, 4 + H, z, R * 0.7, H * 0.08 + 6, wall, K.PLAIN); round(x, 12 + H * 1.08, z, R * 0.5, 4, trim, lit, glow);
      } else if (q < 0.8) { // 두 판을 어긋나게 세운 탑
        const g = 13; box(x - g, 4, z, 19, H, 48, col, kind, glow, rnd); box(x + g, 4, z, 19, H * (0.72 + r() * 0.2), 44, wall, K.WIN, glow, rnd); box(x, 4, z, 7, H * 0.9, 30, trim, lit, glow); for (let i = 1; i < 4; i++) box(x, H * i * 0.2 + 4, z, 30, 6, 16, wall, K.PLAIN);
      } else { // 위가 넓은 탑
        const s = 30; box(x, 4, z, s, H, s, col, kind, glow, rnd); for (let i = 0; i < 4; i++) box(x, H * 0.76 + i * H * 0.075, z, s + 8 + i * 6, H * 0.055, s + 8 + i * 6, wall, K.BAND, glow, rnd); if (!far) garden(r, x, 4 + H * 1.04, z, 50); box(x, H + 4, z, 4, 30, 4, trim, lit, glow);
      }
    }

    box(0, -1, -5200, 26000, 1, 14000, [70, 74, 84], K.GROUND, A);
    const reach = 1000, slope = 0.42 * wide + 0.1;
    let close = 0;
    for (let iz = 6; iz > -112; iz--) for (let ix = -92; ix <= 92; ix++) {
      const x = (ix + 0.5) * CELL, z = (iz + 0.5) * CELL; if (Math.abs(x) > reach + Math.max(0, -z) * slope) continue;
      if (z > -4300) close = n;
      const r = rng(seed ^ Math.imul(ix + 500, 73856093) ^ Math.imul(iz + 500, 19349663)), far = z < -3400;
      if (wet(x, z)) { box(x, 0, z, CELL, 1, CELL, glass, K.WATER); continue; }
      if (near(x, z, w.landmark === 'terrace' ? 330 : 190)) continue;
      const d0 = fbm(ix * 0.11 + w.sx, iz * 0.11 + w.sz), hub = w.hubs.reduce((m, [a, b, q]) => Math.max(m, Math.exp(-(((x - a) ** 2 + (z - b) ** 2) / (q * q)))), 0), bank = w.river.on && Math.abs(x - riverAt(z)) < w.river.w + 95;
      if (r() < w.green + (bank ? 0.55 : 0) || d0 < 0.36) { park(r, x, z, far); continue; }
      box(x, 0, z, LOT + 4, 4, LOT + 4, walls[3], K.PLAIN, A, r());
      const d = hub * 0.95 + Math.max(0, d0 - 0.45) * 1.1, H0 = 50 + d * d * 460 * (0.55 + r() * 0.75), H = H0 < 260 ? H0 : 260 + 270 * (1 - Math.exp((260 - H0) / 420)); // 폭이 60 안쪽이라 너무 가늘어지지 않게 누릅니다
      if (d < 0.16 + r() * 0.12) low(r, x, z, d, far); else tower(r, x, z, H, far);
    }
    // 고가 도로: 여섯 블록마다 한 줄
    for (let k = -15; k <= 15; k++) { const x = k * 6 * CELL; box(x, 34, -4600, 15, 4, 10200, walls[2], K.DECK, A, hash(k, 3)); }
    for (let k = 1; k < 19; k++) { const z = -k * 6 * CELL; box(0, 46, z, (reach - z * slope) * 2, 4, 15, walls[2], K.DECK, B, hash(k, 9)); }

    // 상징물
    const r = rng(seed + 77);
    if (w.landmark === 'elevator') {
      // 네 날개가 돌아가며 한 단씩 물러나 가운데 첨탑으로 모입니다
      const T = walls[0], S = walls[3], wing = (d, L, y, W) => { const [a, b] = [[1, 0], [0, 1], [-1, 0], [0, -1]][d]; return (h, col, kind, glow, over = 0) => box(mx + a * L / 2, y, mz + b * L / 2, a ? L + over : W + over, h, b ? L + over : W + over, col, kind, glow, 0.35); };
      [[210, 12], [180, 12]].forEach(([s, h], i) => { box(mx, i * 12, mz, s, h, s, S, K.BAND, A, 0.4); box(mx, i * 12 + h, mz, s - 4, 1.5, s - 4, leafs[i], K.LEAF); }); for (let k = 0; k < 60; k++) { const a = r() * 6.283, q = 74 + r() * 26; tree(r, mx + Math.cos(a) * q, mz + Math.sin(a) * q, q > 88 ? 13 : 25, 7 + r() * 6); }
      [92, 72, 53].forEach((L, k) => { for (let d = 0; d < 4; d++) { const h = 90 + (k * 4 + d) * 28, W = 34 + k * 5; wing(d, L, 24, W)(h, glass, K.GLASS, B); wing(d, L, 24, W + 1.6)(0.1, T, K.PLAIN, A); wing(d, L, 24 + h, W)(5, T, K.PLAIN, A, 2); wing(d, L - 6, 29 + h, W - 6)(1.5, leafs[k], K.LEAF, A); for (let y = 90 + d * 14; y < h; y += 118) wing(d, L, 24 + y, W)(6, S, K.BAND, A, 1.6); } });
      let y = 24; [[52, 420], [40, 70], [30, 46]].forEach(([s, h], i) => { box(mx, y, mz, s, h, s, i === 1 ? T : glass, i === 1 ? K.WIN : K.GLASS, B, 0.4); y += h; box(mx, y, mz, s + 3, 5, s + 3, T, K.PLAIN); y += 5; });
      // 꼭대기 승강장과 하늘로 이어진 줄. 승강기는 아래 cars 에서 오르내립니다
      [[30, 10], [44, 12], [50, 14], [42, 8]].forEach(([R, h], i) => { round(mx, y, mz, R, h, i === 2 ? glass : i % 2 ? S : T, i === 2 ? K.GLASS : K.BAND, A, 0.6); y += h; }); round(mx, y - 21, mz, 52, 3, A, K.GLOW, A); round(mx, y, mz, 32, 2, leafs[0], K.LEAF, A);
      box(mx, y, mz, 8, 9000, 8, S, K.PLAIN); [-27, 27].forEach((o) => { box(mx + o, y, mz, 5, 9000, 5, S, K.DECK, [226, 232, 240], 1); box(mx + o, y, mz, 13, 16, 13, T, K.PLAIN); });
    } else if (w.landmark === 'rings') {
      for (let i = 0; i < 12; i++) round(mx, i * 80, mz, 62 * Math.pow(1 - i / 12.6, 0.75) + 5, 80, i % 4 === 3 ? glass : walls[0], i % 4 === 3 ? K.GLASS : K.WIN, B, 0.4); box(mx, 960, mz, 5, 170, 5, walls[1], K.PLAIN);
      [[430, 78], [640, 58], [800, 38]].forEach(([y, R]) => { [0.62, 0.86, 1, 0.94, 0.7].forEach((k, i) => round(mx, y + i * 13, mz, R * k, 13, i === 2 ? glass : walls[i % 2 ? 3 : 0], i === 2 ? K.GLASS : K.BAND, A, 0.5)); round(mx, y + 25, mz, R + 2, 3, A, K.GLOW, A); round(mx, y + 65, mz, R * 0.6, 2, leafs[0], K.LEAF, A); });
    } else if (w.landmark === 'terrace') {
      for (let i = 0; i < 14; i++) { const s = 620 * (1 - i / 15); box(mx, i * 38, mz, s, 34, s, i % 2 ? walls[0] : walls[3], i % 2 ? K.BAND : K.WIN, A, 0.35); box(mx, i * 38 + 34, mz, s + 5, 4, s + 5, leafs[i % 3], K.LEAF); for (let k = 0; k < 46 - i * 2; k++) { const e = Math.floor(r() * 4), u = (r() - 0.5) * s, v = s / 2 - 8; tree(r, mx + (e < 2 ? u : e === 2 ? v : -v), mz + (e === 0 ? v : e === 1 ? -v : u), i * 38 + 37, 9 + r() * 8); } }
      box(mx, 532, mz, 34, 120, 34, glass, K.GLASS, B, 0.9); box(mx, 652, mz, 40, 6, 40, B, K.GLOW, B);
    } else {
      [-85, 85].forEach((o, i) => { for (let k = 0; k < 8; k++) round(mx + o, k * 100, mz + o * 0.3, 52 - k * 3.4, 100, k % 3 === 1 ? glass : walls[i], k % 3 === 1 ? K.GLASS : K.BAND, B, 0.3 + i * 0.3); round(mx + o, 800, mz + o * 0.3, 20, 60, walls[3], K.PLAIN); round(mx + o, 860, mz + o * 0.3, 13, 8, A, K.GLOW, A); });
      [250, 450, 650].forEach((y) => { box(mx, y, mz, 190, 16, 70, walls[3], K.BAND, A, 0.4); box(mx, y + 16, mz, 170, 2, 60, leafs[0], K.LEAF); for (let k = 0; k < 14; k++) tree(r, mx + (r() - 0.5) * 150, mz + (r() - 0.5) * 48, y + 17, 8 + r() * 5); box(mx, y - 3, mz, 180, 3, 60, A, K.GLOW, A); });
    }

    // 하늘길을 다니는 탈것: 길, 높이, 처음 자리, 빠르기
    const cars = [], rc = rng(seed + 5), lane = (dir, at, y, count, sp) => { for (let i = 0; i < count; i++) cars.push(at + (rc() - 0.5) * 9, y + (rc() - 0.5) * 12, rc() * 9000, sp * (0.85 + rc() * 0.3), dir, rc()); };
    for (let k = -9; k <= 9; k++) if (k) { const x = k * 3 * CELL; lane(0, x - 9, 170 + (hash(k, 1) * 5 | 0) * 34, 24, 26); lane(0, x + 9, 170 + (hash(k, 2) * 5 | 0) * 34, 24, -26); }
    for (let k = 3; k < 22; k++) { const z = -k * 4 * CELL; lane(1, z - 9, 150 + (hash(k, 5) * 6 | 0) * 34, 16, 28); lane(1, z + 9, 150 + (hash(k, 6) * 6 | 0) * 34, 16, -28); }
    if (w.landmark === 'elevator') for (const o of [-27, 27]) for (let i = 0; i < 12; i++) for (const part of [0, 1]) cars.push(mx + o, mz, i * 300 + (o > 0 ? 130 : 0), o > 0 ? 64 : -64, 2, part); // 한 줄은 올라가고 한 줄은 내려옵니다
    return { world: w, boxes: f.slice(0, n * 6), looks: c.slice(0, n * 8), n, close, cars: new Float32Array(cars) };
  }

  function airship() {
    const { Grid, mesh, C } = window.SeaModels.parts, g = new Grid(66, 30, 23), c = 11;
    for (let x = 2; x < 62; x++) { const t = (x - 2) / 59, q = 9.6 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.04 + t * 0.94)), 0.55) * (t < 0.3 ? 0.55 + t * 1.5 : 1); for (let y = 0; y < 23; y++) for (let z = 0; z < 23; z++) if (Math.hypot(y - c, z - c) <= q) g.set(x, y + 6, z, Math.abs(y - c) < 1 ? C.sailS : C.white); }
    for (let k = 0; k < 9; k++) { g.box(k, 17, c - 1, k + 5, 17 + 9 - k, c + 1, C.sailS); g.box(k, 17 - 9 + k, c - 1, k + 5, 17, c + 1, C.sailS); g.box(k, 16, c - 9 + k, k + 5, 18, c + 9 - k, C.sailS); }
    g.box(24, 3, c - 3, 46, 8, c + 3, C.white); g.box(25, 4, c - 3, 45, 5, c - 3, C.window); g.box(25, 4, c + 3, 45, 5, c + 3, C.window); g.set(35, 2, c, C.beacon);
    return mesh(g, 1.7, [33, 17, 11.5]);
  }
  window.CityBuild = { build, airship, K };
})();
