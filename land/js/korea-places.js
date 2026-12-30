// 한국 장소마다의 시점, 구름, 숲, 건물. 순서는 공유 주소에 들어가므로 새 장소는 맨 뒤에 더합니다.
(() => {
  'use strict';
  const clear = { lo: 900, hi: 1500, soft: 260, thr: 1.75, den: 0.002, spread: 2.4 }, white = [0.92, 0.93, 0.94], gull = (n, r) => [n, 5, r, [0.62, 0.62, 0.60]];
  const hill = (hs, x, z) => Math.max(0, ...hs.map(([a, b, r, h]) => { const d = Math.hypot(x - a, z - b) / (r * 1.16); return d < 1.27 ? h * Math.pow(Math.max(1 - d * d * 0.62, 0), 2.2) : 0; }));

  /* 도시: 96m 구획마다 아파트 단지, 낮은 집, 높은 건물을 놓습니다 */
  function blocks(a, { far, ok, zone }) {
    const { rnd, box } = a, step = 96, R = Math.ceil(far / step) + 14;
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
      const x = (i + 0.5) * step, z = (j + 0.5) * step, r = a.seen(x, z); if (r < 0 || r > far || !ok(x, z)) continue;
      const kind = zone(x, z, r), y = kind.y, near = r < (a.phone ? 2200 : 4200), v = rnd();
      if (kind.t === 'apt') {
        const fl = (kind.lo || 14) + Math.floor(rnd() * (kind.span || 16)), sd = rnd();
        if (v < 0.2) for (let k = 0; k < 3; k++) box(x - 26 + 26 * k, y, z + (k % 2 ? 18 : -18), 22, fl * 3.7 + rnd() * 14, 22, 0, 1, sd);
        else for (let k = 0; k < 2; k++) box(x + (rnd() - 0.5) * 8, y, z - 22 + k * 44, 58 + rnd() * 18, (fl - (k ? 0 : Math.floor(rnd() * 4))) * 2.9, 12.5, 0, 1, sd);
      } else if (kind.t === 'office') {
        const n = v < 0.45 ? 1 : 2; for (let k = 0; k < n; k++) { const w = n === 1 ? 44 + rnd() * 24 : 32 + rnd() * 10, h = kind.h * (0.45 + rnd() * rnd() * 1.1); box(x + (n === 1 ? 0 : k ? 21 : -21), y, z + (rnd() - 0.5) * 20, w, h, 34 + rnd() * 26, 0, 2, rnd()); if (near) box(x + (n === 1 ? 0 : k ? 21 : -21), y + h, z, w * 0.4, 5, 12, 0, 5); }
      } else {
        const cols = near ? 4 : 2, cell = 82 / cols; for (let p = 0; p < cols; p++) for (let q = 0; q < cols; q++) if (rnd() > 0.10) { const w = cell * (0.60 + rnd() * 0.26); box(x - 41 + (p + 0.5) * cell, y, z - 41 + (q + 0.5) * cell, w, 8 + rnd() * rnd() * 17, cell * (0.60 + rnd() * 0.26), 0, 0, rnd()); }
      }
    }
  }
  // 다리 하나: 상판, 교각, 가로등 줄과 모양(트러스, 아치)
  function crossing(a, x, z0, z1, { style = '', y = 21, w = 25, color = 5 } = {}) {
    const { box, bar } = a, n = Math.round(Math.abs(z1 - z0) / 60), L = (z1 - z0) / n; bar([x, y, z0], [x, y, z1], 2.4, 9, 0.5, w);
    [-1, 1].forEach((s) => bar([x + s * w / 2, y + 2.2, z0], [x + s * w / 2, y + 2.2, z1], 0.9, 4, 0.01));
    for (let i = 0; i <= n; i++) { const z = z0 + i * L; box(x, -4, z, w * 0.72, y + 3, 5, 0, 5, 0.4); if (i === n) break;
      if (style === 'arch' && i > 2 && i < n - 3) [-1, 1].forEach((s) => { let p = null; for (let k = 0; k <= 6; k++) { const t = k / 6, q = [x + s * w / 2, y + 17 * 4 * t * (1 - t), z + t * L]; if (p) bar(p, q, 1.8, color); if (k > 0 && k < 6) bar([q[0], y, q[2]], q, 0.7, color); p = q; } });
      if (style === 'truss' && i > 2 && i < n - 3) [-1, 1].forEach((s) => { const X = x + s * w / 2, H = y + 9; bar([X, H, z], [X, H, z + L], 1.3, color); for (let k = 0; k < 4; k++) { const A = z + (k / 4) * L, B = z + ((k + 1) / 4) * L; bar([X, k % 2 ? y : H, A], [X, k % 2 ? H : y, B], 1, color); } }); }
  }

  const HAN = (x) => -1500 + 300 * Math.sin(x / 2700 + 0.5) + 90 * Math.sin(x / 900);
  const SEOUL = [[350, -4000, 900, 250], [-600, -8300, 1300, 330], [-1750, -7600, 950, 326], [300, -13200, 3600, 824], [3700, -16500, 3200, 720], [-2700, -6500, 850, 284], [1950, -3300, 480, 150], [1500, -6900, 520, 113], [9300, -4700, 1100, 283], [-5200, -12500, 2600, 420], [-3700, -4300, 380, 92], [11000, 1500, 2200, 480], [-9500, -6500, 1500, 200], [2600, -10200, 700, 160]];
  function seoul(a) {
    const { box, round, bar, rnd } = a, D = (x, z, p, q) => Math.hypot(x - p, z - q);
    blocks(a, { far: a.phone ? 6500 : 9000, ok: (x, z) => Math.abs(z - HAN(x)) > 668 && hill(SEOUL, x, z) < 7 && D(x, z, -4250, -930) > 90 && D(x, z, 7900, -560) > 170, zone(x, z, r) {
      const d = Math.abs(z - HAN(x)), y = 11, south = z > HAN(x), v = rnd();
      if (!south && D(x, z, -150, -6300) < 950) return { t: v < 0.72 ? 'office' : 'low', h: 150, y }; if (!south && D(x, z, -900, -3150) < 480) return { t: v < 0.6 ? 'office' : 'low', h: 170, y };
      if (south && D(x, z, -5100, -560) < 900) return { t: v < 0.7 ? 'office' : 'apt', h: 200, y }; if (south && D(x, z, 7700, -300) < 800) return { t: v < 0.4 ? 'office' : 'apt', h: 120, y, lo: 20 };
      if (d < 1500) return { t: v < 0.66 ? 'apt' : v < 0.76 ? 'office' : 'low', h: 90, y, lo: south ? 12 : 14, span: 20 }; return { t: v < 0.70 ? 'low' : v < 0.90 ? 'apt' : 'office', h: 75, y };
    } });
    const deck = (x, o) => { if (a.seen(x, HAN(x), 900) > 0) crossing(a, x, HAN(x) + 690, HAN(x) - 690, o); };
    deck(300, { y: 22 }); deck(-1150, { style: 'arch', color: 3 }); deck(-2650, { style: 'arch', color: 3 }); deck(1700, {}); deck(2750, { style: 'truss', color: 8 }); deck(4100, { style: 'truss', color: 3 }); deck(5600, {}); deck(7100, { style: 'arch', color: 3 }); deck(-4000, {}); deck(-5700, { style: 'arch', color: 3 });
    [-1, 1].forEach((s) => a.jet([300 + s * 13, 21, HAN(300) + 430], [300 + s * 13, 21, HAN(300) - 430], [s, 0]));
    // 강변도로와 둔치의 가로등
    for (let x = -7600; x < 9200; x += 44) [-1, 1].forEach((s) => { const z = HAN(x) + s * 640, r = a.seen(x, z); if (r < 0 || r > 6800) return; box(x, 11, z, 0.5, 9.5, 0.5, 0, 3); box(x, 20.4, z + s * 1.4, 2.6, 0.7, 2.6, 0, 4, 0.01); const q = HAN(x + 22) + s * 497; if (r < 5200) { box(x + 22, a.ground(x + 22, q) - 0.5, q, 0.3, 5.2, 0.3, 0, 3); box(x + 22, a.ground(x + 22, q) + 4.6, q, 1.7, 0.7, 1.7, 0, 4, 0.01); } });
    // N서울타워
    let y = a.ground(350, -4000) - 4; round(350, y, -4000, 13, 96, 3, 0.5); [[30, 5, 3], [38, 9, 2], [38, 2, 4], [35, 8, 2], [27, 7, 3], [12, 20, 3]].reduce((b, [w, h, t]) => { round(350, b, -4000, w, h, t, t === 4 ? 0.52 : 0.2); return b + h; }, y + 92); box(350, y + 142, -4000, 4.6, 52, 4.6, 0, 8); box(350, y + 194, -4000, 2.4, 44, 2.4, 0, 3); box(350, y + 238, -4000, 3, 3, 3, 0, 4, 0.99);
    // 63빌딩, 여의도의 높은 건물들
    box(-4250, 11, -930, 52, 249, 30, 0.4, 6, 0.4); box(-4980, 11, -420, 50, 318, 44, 0.2, 2, 0.3); box(-5080, 11, -360, 46, 245, 44, 0.2, 2, 0.35); box(-4700, 11, -300, 44, 284, 44, 0.1, 2, 0.8); [[-22, -22], [22, 22]].forEach(([p, q]) => bar([-4980 + p, 11, -420 + q], [-4980 + p, 334, -420 + q], 4, 8));
    // 롯데월드타워
    for (let i = 0; i < 20; i++) { const t = i / 19, w = 72 * Math.pow(1 - t * 0.80, 0.62) + 2; round(7900, 11 + i * 26.2, -560, w, 26.4, 2, 0.55, w); } [-1, 1].forEach((s) => box(7900 + s * 9, 530, -560, 7, 36, 20, 0, 3)); round(7900, 531, -560, 24, 3, 4, 0.01);
  }

  const BUSAN = [[-1150, 250, 1300, 410], [-150, 1150, 900, 400], [2350, 2750, 1050, 220], [-400, -2300, 520, 246], [4300, -6200, 2300, 626], [5700, -3500, 700, 172], [900, -5200, 900, 230], [-2500, -4200, 1700, 420], [7300, -7000, 1700, 420]];
  function busan(a) {
    const { box, round, bar, rnd } = a, shore = (z) => 1330 + 0.00023 * z * z;
    const land = (x, z) => { if (Math.abs(z) < 1500) return x < shore(z) - 125; if (z > 0) return z > 1560 && x < 2450 - Math.max(z - 3300, 0) * 0.8; if (z > -1600) return false; if (Math.abs(x - 2050 - 0.1 * (z + 1500)) < 215) return false; return x > 2100 ? z < -1850 && x < 3560 + Math.max(-z - 2300, 0) * 0.9 : x < 1900; };
    blocks(a, { far: a.phone ? 5600 : 8200, ok: (x, z) => land(x, z) && hill(BUSAN, x, z) < 7 && !(x > 2280 && x < 3560 && z > -2800 && z < -1800), zone(x, z) { const y = 7, v = rnd(), beach = Math.abs(z) < 900 && x > shore(z) - 330; if (beach) return { t: v < 0.55 ? 'office' : 'low', h: 78, y }; if (x > 2300) return { t: v < 0.6 ? 'apt' : v < 0.8 ? 'office' : 'low', h: 130, y, lo: 22, span: 18 }; return { t: v < 0.62 ? 'low' : v < 0.88 ? 'apt' : 'office', h: 95, y, lo: 15 }; } });
    // 마린시티
    [[2420, -1960, 190], [2520, -2180, 232], [2640, -1930, 273], [2760, -2060, 301], [2880, -1920, 264], [2990, -2070, 292], [3110, -1950, 250], [3230, -2080, 220], [3350, -1960, 176], [2700, -2320, 205], [2900, -2300, 238], [3080, -2330, 186], [3260, -2310, 210], [3440, -2240, 160], [2480, -2460, 170], [2800, -2560, 150], [3100, -2580, 166], [3380, -2540, 140]].forEach(([x, z, h], i) => {
      const w = 40 + (i % 3) * 7, yaw = i * 0.7; if (i % 2) for (let k = 0; k < 5; k++) round(x, 7 + (h / 5) * k, z, w * (1 - k * k * 0.018), h / 5 + 0.2, 2, 0.2 + (i % 4) * 0.12, w * 0.74 * (1 - k * k * 0.018), yaw); else { box(x, 7, z, w, h * 0.86, 30, yaw, 2, 0.3 + (i % 5) * 0.14); box(x, 7, z, w * 0.62, h, 24, yaw, 2, 0.3); } round(x, 7 + h, z, 12, 3, 4, 0.5 + (i % 5) * 0.08); });
    // 광안대교: 곧은 현수교 900m(경간 200, 500, 200)와 양쪽으로 굽어 들어오는 접속교
    const P = [[1150, 2050], [1620, 1760], [2060, 1280], [2310, 780], [2360, 350], [2360, -550], [2325, -980], [2210, -1420], [2060, -1800], [1990, -2300], [1960, -2700]], path = [];
    for (let i = 0; i < P.length - 1; i++) { const p0 = P[Math.max(i - 1, 0)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(i + 2, P.length - 1)], straight = i === 4, m = straight ? 45 : Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 20); for (let k = 0; k < m; k++) { const t = k / m, f = (n) => (straight ? p1[n] + (p2[n] - p1[n]) * t : 0.5 * (2 * p1[n] + (p2[n] - p0[n]) * t + (2 * p0[n] - 5 * p1[n] + 4 * p2[n] - p3[n]) * t * t + (3 * p1[n] - p0[n] - 3 * p2[n] + p3[n]) * t * t * t)); path.push([f(0), f(1), straight]); } }
    for (let i = 0; i < path.length - 1; i++) { const [x, z, s] = path[i], [X, Z] = path[i + 1], l = Math.hypot(X - x, Z - z) || 1, nx = -(Z - z) / l * 12, nz = (X - x) / l * 12, ends = Math.min(i, path.length - i) / 22, lift = Math.min(1, ends), y = 12 + 26 * lift, y1 = 12 + 26 * Math.min(1, Math.min(i + 1, path.length - i - 1) / 22);
      [0, -9].forEach((o) => bar([x, y + o, z], [X, y1 + o, Z], 1.6, 9, 0.6, 24)); [-1, 1].forEach((k) => { const A = [x + nx * k, y, z + nz * k], B = [X + nx * k, y1, Z + nz * k]; bar([A[0], A[1] + 1.8, A[2]], [B[0], B[1] + 1.8, B[2]], 0.9, 4, i % 2 ? 0.01 : 0.55); bar(i % 2 ? A : [A[0], A[1] - 9, A[2]], i % 2 ? [B[0], B[1] - 9, B[2]] : B, 1, 3); }); if (!s && i % 4 === 0) box(x, -8, z, 20, y, 6, Math.atan2(X - x, Z - z), 5); }
    const top = 110, X = 2360, dk = 38; [150, -350].forEach((z) => { [-1, 1].forEach((k) => box(X + k * 14, -8, z, 6, top + 9, 8, 0, 3, 0.4)); [46, 78, 106].forEach((y) => box(X, y, z, 24, 5, 6, 0, 3)); box(X, -8, z, 46, 14, 24, 0, 5); [-1, 1].forEach((k) => bar([X + k * 17.4, 4, z], [X + k * 17.4, top, z], 0.8, 4, 0.6)); }); [350, -550].forEach((z) => box(X, -8, z, 36, 46, 30, 0, 5));
    const cable = (z) => (z > 150 ? mixY(top, dk + 2, (z - 150) / 200, 9) : z < -350 ? mixY(top, dk + 2, (-350 - z) / 200, 9) : dk + 8 + (top - dk - 8) * Math.pow((z + 100) / 250, 2)); function mixY(p, q, t, sag) { return p + (q - p) * t - sag * 4 * t * (1 - t); }
    for (let z = 350; z > -550; z -= 20) [-1, 1].forEach((k) => { const x = X + k * 13; bar([x, cable(z), z], [x, cable(z - 20), z - 20], 1.5, 4, (0.56 + (350 - z) / 2600) % 0.9); if (cable(z) - dk > 4) bar([x, dk, z], [x, cable(z), z], 0.5, 3); });
    for (let i = 0; i < 16; i++) { const x = 1650 + rnd() * 1500, z = 900 - rnd() * 1900; if (Math.abs(x - X) > 60) { box(x, -0.6, z, 4, 3, 13, 0.4, 3); box(x, 2, z, 0.5, 13, 0.5, 0, 3); } }
  }

  function village(a) {
    const { rnd, box } = a; for (let i = 0; i < 330; i++) { const t = rnd(), x = -330 - 550 * t + (rnd() - 0.5) * 420, z = -120 - 400 * t + (rnd() - 0.5) * 420, d = Math.hypot(x, z); if (d < 640) continue; box(x, 4.5, z, 9 + rnd() * 9, 6 + rnd() * rnd() * 14, 8 + rnd() * 7, 0.5 + Math.floor(rnd() * 2) * 1.57, 7, rnd()); }
  }
  function lighthouse(a) {
    const { box, round } = a, x = 176, z = 78, y = a.ground(x, z) - 1; round(x, y, z, 5, 15, 3, 0.5); round(x, y + 15, z, 3.4, 3, 4, 0.01); round(x, y + 18, z, 4, 1.4, 8); box(x + 14, y - 1, z + 3, 18, 6, 9, 0.4, 3); box(x - 12, y - 2, z + 12, 11, 5, 8, 0.4, 3);
  }

  // 순천만 갈대밭 사이를 지나는 나무 산책길
  function boardwalk(a) {
    const { bar, box, rnd } = a, way = [[330, -20], [262, -84], [196, -112], [150, -176], [92, -204], [70, -268], [128, -318], [206, -330], [262, -402], [352, -430], [430, -520]], y = 5.6;
    for (let i = 0; i < way.length - 1; i++) { const [x0, z0] = way[i], [x1, z1] = way[i + 1], l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l; bar([x0 - ux, y, z0 - uz], [x1 + ux, y, z1 + uz], 0.3, 26, 0.5, 2.8);
      [-1.4, 1.4].forEach((o) => { bar([x0 - uz * o, y + 1.1, z0 + ux * o], [x1 - uz * o, y + 1.1, z1 + ux * o], 0.14, 26); for (let t = 0; t < l; t += 5) { box(x0 + ux * t - uz * o, 0, z0 + uz * t + ux * o, 0.2, y + 1.1, 0.2, 0, 26); if (o > 0 && Math.round(t / 5) % 3 === 0) box(x0 + ux * t - uz * o, y + 1.1, z0 + uz * t + ux * o, 0.8, 0.8, 0.8, 0, 4, 0.01); } });
      for (let n = 0; n < l / 16; n++) if (rnd() < 0.7) { const t = rnd() * l, o = (rnd() - 0.5) * 1.6; box(x0 + ux * t - uz * o, y + 0.1, z0 + uz * t + ux * o, 0.5, 1.7, 0.4, rnd() * 6, [8, 3, 15, 11, 12][Math.floor(rnd() * 5)], rnd()); } }
    const [x, z] = way[5]; box(x, y, z, 9, 0.4, 9, 0.4, 26); [[-3, -3], [3, -3], [-3, 3], [3, 3]].forEach(([p, q]) => box(x + p, y, z + q, 0.3, 3.4, 0.3, 0, 26)); box(x, y + 3.3, z, 9, 2.6, 9, 0, 0, 0.6, 0.98);
  }

  window.LandPlaces.korea = [
    { id: 'seongsan', label: '하늘에서 본 제주 성산일출봉', ground: 10, moonlit: 1.5, lake: 0, warm: [0.35, 0.6], at: [4100, 5200], map: [230, 26000, 300], near: 12, sway: 0.4, wood: [8, 3000, 0.60, 0.05], haze: 0.8, birds: gull(6, 90), reach: 1300, trees: { R: 1500, mix: [0.35, 0.65], max: 6500 }, builds: village, cloud: { ...clear, tint: white },
      views: [{ ang: 62, dist: 1010, eye: 430, pitch: -0.265 }, { ang: 18, dist: 1050, eye: 400, pitch: -0.245 }, { ang: -48, dist: 960, eye: 390, pitch: -0.245 }] },
    { id: 'hallasan', label: '하늘에서 본 한라산 백록담', ground: 11, base: 1850, moonlit: 1.5, lake: 1842, warm: [0.3, 0.6], leaf: true, at: [7300, 2100], map: [230, 30000, 300], near: 12, sway: 0.4, wood: [12, 1720, 0.62, 0.16], haze: 0.85, birds: gull(3, 90), reach: 1400, trees: { R: 1300, mix: [0.55, 0.45], max: 6500 }, cloud: { lo: 700, hi: 1080, soft: 260, thr: 1.12, den: 0.0040, spread: 1.7, tint: white },
      views: [{ ang: 8, dist: 980, eye: 2290, pitch: -0.265 }, { ang: 172, dist: 1010, eye: 2280, pitch: -0.255 }, { ang: -76, dist: 980, eye: 2280, pitch: -0.25 }] },
    { id: 'seoul', town: 0.06, label: '하늘에서 본 서울 한강과 남산', ground: 16, moonlit: 0.4, lake: 0, warm: [0.35, 0.6], leaf: true, at: [2600, 6400], hills: SEOUL, map: [420, 28000, 520], near: 25, sway: 0.7, wood: [11, 700, 0.58, 0.20], haze: 1.05, glow: 1, trees: { R: 1700, mix: [0.12, 0.88], max: 6500 }, builds: seoul, cloud: { ...clear, tint: white },
      views: [{ ang: -3, dist: 0, c: [120, 420], eye: 470, pitch: -0.120 }, { ang: 82, dist: 0, c: [1200, -1500], eye: 560, pitch: -0.125 }, { ang: -78, dist: 0, c: [-900, -1500], eye: 540, pitch: -0.125 }] },
    { id: 'busan', town: 0.04, label: '하늘에서 본 부산 광안대교와 마린시티', ground: 17, moonlit: 0.4, lake: 0, warm: [0.4, 0.55], at: [5600, 3100], hills: BUSAN, map: [380, 28000, 460], near: 20, sway: 0.6, wood: [11, 900, 0.56, 0.24], haze: 0.95, glow: 1, birds: gull(5, 170), trees: { R: 1100, mix: [0.3, 0.7], max: 5000 }, builds: busan, cloud: { ...clear, tint: white },
      views: [{ ang: 74, dist: 0, c: [380, 60], eye: 420, pitch: -0.140 }, { ang: 34, dist: 0, c: [1050, 1500], eye: 330, pitch: -0.120 }, { ang: 118, dist: 0, c: [900, -1250], eye: 340, pitch: -0.125 }] },
    { id: 'ulsan', label: '하늘에서 본 설악산 울산바위', ground: 12, base: 700, moonlit: 1.5, lake: -300, warm: [0.3, 0.6], leaf: true, at: [1700, 8200], map: [300, 28000, 380], near: 15, sway: 0.5, wood: [11, 1500, 0.56, 0.30], haze: 0.95, birds: gull(3, 110), reach: 1500, trees: { R: 1100, mix: [0.32, 0.68], max: 7000 }, cloud: { lo: 300, hi: 640, soft: 190, thr: 1.36, den: 0.0036, spread: 2.0, tint: white },
      views: [{ ang: 168, dist: 1750, eye: 1010, pitch: -0.150 }, { ang: 14, dist: 1750, eye: 1080, pitch: -0.170 }, { ang: 205, dist: 1650, eye: 960, pitch: -0.140 }] },
    { id: 'dokdo', label: '하늘에서 본 동해의 독도', ground: 13, moonlit: 1.6, lake: 0, warm: [0.45, 0.5], at: [3300, 900], map: [200, 24000, 260], near: 10, sway: 0.35, wood: [8, 0, 0.99, -1], haze: 0.75, birds: gull(11, 105), reach: 1000, builds: lighthouse, cloud: { ...clear, tint: white },
      views: [{ ang: -4, dist: 860, eye: 270, pitch: -0.205 }, { ang: 158, dist: 900, eye: 280, pitch: -0.205 }, { ang: 42, dist: 880, eye: 250, pitch: -0.190 }] },
    { id: 'suncheon', label: '하늘에서 본 순천만의 갈대밭과 물길', ground: 14, moonlit: 1.5, lake: 0, warm: [0.05, 0.95], leaf: true, at: [6100, 1300], map: [120, 24000, 170], near: 8, sway: 0.3, wood: [10, 900, 0.40, 0.3], haze: 1.15, birds: gull(9, 70), reach: 700, glow: 1, builds: boardwalk, cloud: { lo: 40, hi: 150, soft: 80, thr: 1.60, den: 0.0030, spread: 2.2, tint: white },
      views: [{ ang: -14, dist: 0, c: [110, 120], eye: 178, pitch: -0.205 }, { ang: 10, dist: 0, c: [-40, 60], eye: 200, pitch: -0.225 }] },
    { id: 'boseong', label: '하늘에서 본 보성 녹차밭', ground: 15, moonlit: 1.6, lake: -2000, warm: [0.55, 0.45], leaf: true, at: [8800, 4700], map: [62, 14000, 90], near: 4, sway: 0.13, wood: [7.5, 900, 0.40, 0.2], haze: 1.5, birds: gull(3, 40), reach: 420, trees: { R: 340, mix: [0.45, 0.55], max: 5000, bare: 0.2 }, cloud: { lo: 20, hi: 120, soft: 60, thr: 1.42, den: 0.0036, spread: 2.0, tint: white },
      views: [{ ang: -24, dist: 0, c: [55, 60], eye: 104, pitch: -0.175 }, { ang: 26, dist: 0, c: [-75, 40], eye: 108, pitch: -0.180 }] },
  ];
})();
