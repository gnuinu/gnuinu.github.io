// 서울을 지름 1.2km 로 줄여 담은 원판. 실제 거리를 지킨 지도가 아니라, 산과 강과 길의 차례만 지킨 모형입니다.
// x 는 동쪽, z 는 남쪽, y 는 위. 길이는 미터입니다. 자리를 바꾸면 places.js 의 여섯 곳과 이름표도 함께 봅니다.
window.MiniSeoul = (() => {
  'use strict';
  const { Kit, M, mix, hex, rng, TAU } = window.MiniKit, { sin, cos, abs, min, max, hypot, floor, round, PI, exp } = Math;
  const R = 620, WATER = -3, HALF = 78, SPAN = 1280, step = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // 매끈한 잡음
  const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const noise = (x, y) => { const a = floor(x), b = floor(y), u = step(0, 1, x - a), v = step(0, 1, y - b); return mix(mix(hash(a, b), hash(a + 1, b), u), mix(hash(a, b + 1), hash(a + 1, b + 1), u), v); };
  const fbm = (x, y, n = 4) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * noise(x, y); x = x * 2.03 + 17; y = y * 2.03 + 5; a /= 2; } return s; };

  /* ---- 땅 ---- */
  const river = (x) => 215 + 46 * sin(x / 250 + 0.9), off = (x, z) => abs(z - river(x)) - HALF; // 물가에서 떨어진 거리, 음수면 물 위
  // 산: 가운데, 반지름, 높이, 거친 정도
  const HILLS = [[-120, -600, 200, 128, 1], [70, -680, 230, 165, 1.1], [-400, -470, 165, 92, 0.9], [330, -560, 190, 80, 0.6], [100, -470, 150, 30, 0.1], [40, 60, 128, 98, 0.35], [-150, 690, 170, 72, 0.7], [170, 690, 150, 44, 0.6]];
  const PALACE = [-226, -74, -440, -256], inside = ([a, b, c, d], x, z, p = 0) => x > a - p && x < b + p && z > c - p && z < d + p;
  function hill(x, z) { let h = 0; for (const [cx, cz, r, a, k] of HILLS) { const d = hypot(x - cx, z - cz) / r; if (d >= 1.05) continue; const n = fbm(x / 46 + cx, z / 46) - 0.5, e = 1 - abs(fbm(x / 70 + 3, z / 70 + cx) - 0.47) * 3.2, t = max(0, 1 - (d + n * 0.22 * k)); h = max(h, a * (t * t * (3 - 2 * t)) ** 0.92 * (1 + k * 0.30 * (e - 0.55) * step(0, 0.35, t))); } return h; }
  const STREAM = -168, stream = (x, z) => (x > -128 && x < 640 ? abs(z - STREAM - 5 * sin(x / 70)) : 99);
  const flatAt = (x, z) => { const [a, b, c, d] = PALACE, q = max(a - x, x - b, c - z, z - d); return step(z < c ? 58 : 26, 0, q); };
  function ground(x, z) {
    const o = off(x, z); let y = hill(x, z); y = mix(y, 0, flatAt(x, z)); const s = stream(x, z); if (s < 9) y -= 5.6 * step(8.5, 6, s);
    if (o < 40) y = mix(-13, y, step(-34, 3, o)) ; return y;
  }

  /* ---- 길 ---- 곧은 격자를 살짝 구부려 씁니다 */
  const calm = (x, z) => step(40, 120, off(x, z)) * (1 - step(120, 60, hypot(x + 150, (z + 230) * 0.55))) ;
  const warp = (x, z) => { const w = calm(x, z); return [x + 11 * w * sin(z / 95 + 0.5) + 7 * w * sin(x / 60 + z / 170), z + 9 * w * sin(x / 120 + 1)]; };
  const turn = (x, z) => { const [a, b] = warp(x - 4, z), [c, d] = warp(x + 4, z); return -Math.atan2(d - b, c - a); };
  const line = (pts, w) => { const out = []; for (let i = 0; i < pts.length - 1; i++) { const n = max(1, round(hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) / 14)); for (let k = i ? 1 : 0; k <= n; k++) { const x = mix(pts[i][0], pts[i + 1][0], k / n), z = mix(pts[i][1], pts[i + 1][1], k / n); out.push(warp(x, z)); } } return { w, pts: out }; };
  const bank = (k, w) => ({ w, pts: Array.from({ length: 90 }, (_, i) => { const x = -620 + i * 14; return [x, river(x) + k]; }) });
  const XS = [-400, -190, 230, 430], BRIDGE = { '-400': 20, '-190': 22, 230: 22, 430: 24 };
  const AVENUES = [line([[-620, -235], [620, -235]], 20), line([[-620, -130], [620, -130]], 24), line([[-620, -62], [620, -62]], 20), line([[-150, -246], [-150, -130]], 34), line([[-150, -130], [-150, -62]], 26),
    line([[-150, -62], [-190, 20], [-190, 620]], 22), line([[-400, -330], [-400, 620]], 20), line([[230, -420], [230, 620]], 22), line([[430, -420], [430, 620]], 24), line([[30, 372], [30, 620]], 24),
    line([[-620, 405], [620, 405]], 24), line([[-620, 520], [620, 520]], 24), bank(-HALF - 20, 15), bank(HALF + 50, 16)];

  /* ---- 비워 둘 자리 ---- */
  const KEEP = [], keep = (x0, x1, z0, z1) => KEEP.push([x0, x1, z0, z1]);
  keep(-240, -60, -450, -246); keep(28, 168, -436, -290); keep(36, 128, -122, -72); keep(-140, -74, -118, -74); keep(276, 384, -122, -72); keep(-172, -128, -78, -36); keep(352, 418, 422, 484); keep(254, 322, 420, 500); keep(-376, -300, 318, 384); keep(-500, -412, 316, 392);
  const free = (x, z, r) => hypot(x, z) + r < R - 5 && off(x, z) > (z > river(x) ? 60 : 10) + r * 0.7 && stream(x, z) > 9 + r && !KEEP.some((k) => inside(k, x, z, r)) && hill(x, z) * (1 - flatAt(x, z)) < 24;

  // 들어가 보는 곳의 눈앞을 가리지 않을 높이
  const clear = (x, z, r, h) => { for (const p of window.MiniPlaces ? window.MiniPlaces.LIST : []) { const dx = p.to[0] - p.eye[0], dz = p.to[2] - p.eye[2], l = hypot(dx, dz), a = ((x - p.eye[0]) * dx + (z - p.eye[2]) * dz) / l, b = abs((x - p.eye[0]) * dz - (z - p.eye[2]) * dx) / l; if (a > -r - 14 && a < l * 0.96 && b < r + 9 + max(a, 0) * 0.62) h = min(h, p.eye[1] + (p.to[1] - p.eye[1]) * max(a, 0) / l - 7 - max(a, 0) * 0.05 - ground(x, z)); } return h; };
  const SIGNS = ['호프', '노래방', '약국', '치킨', '국밥', '족발', '커피', 'PC방', '모텔', '당구장', '세탁소', '부동산', '은행', '학원', '치과', '포차', '분식', '냉면', '만화방', '사진관', '곱창', '전당포', '인쇄', '조명', '철물', '빵집', '꽃집', '안경', '서점', '찜질방', '갈비', '24시'];

  /* ---- 건물 ---- */
  function city(k, rnd, out, phone) {
    const pick = (a) => a[floor(rnd() * a.length)], ROOF = ['#3d7a57', '#3d7a57', '#467f63', '#8b8a86', '#a3a09a', '#75787a', '#9a5b45'], BRICK = ['#935e4c', '#9d6a56', '#84503f', '#a97963', '#8a5c4b', '#b9a183', '#c7b9a2', '#9d968a', '#a88f70', '#7d5a48'], PALE = ['#cdc4b4', '#bfb6a6', '#dad2c4', '#b3aa9c', '#a5a29c', '#98a0a6', '#c4ab8c', '#8f8a84'];
    const top = (w, d, c = pick(ROOF)) => () => k.ink(c, M.roof, rnd(), min(255, w * 2), min(255, d * 2));
    // 옥상의 것들: 계단실, 물탱크, 실외기
    const roofs = (x, y, z, w, d, yaw, big) => {
      const s = sin(yaw), c = cos(yaw), P = (a, b) => [x + a * c + b * s, z - a * s + b * c]; if (rnd() < 0.85) { const [p, q] = P((rnd() - 0.5) * w * 0.5, (rnd() - 0.5) * d * 0.5), e = big ? 5 : 2.6 + rnd(); k.ink(pick(PALE), M.plain, rnd()).box(p, y, q, e, big ? 4 : 2.6, e * 0.9, yaw); if (rnd() < 0.5) k.ink(pick(['#3b78b5', '#d9b23c', '#c9ccce', '#3b78b5']), M.plain).cyl(p, y + (big ? 4 : 2.6), q, 0.9, 1.5, 8); }
      const n = big ? 5 : floor(rnd() * 4); for (let i = 0; i < n; i++) { const [p, q] = P((rnd() - 0.5) * w * 0.8, (rnd() - 0.5) * d * 0.8); k.ink('#c5c8c9', M.plain, rnd()).box(p, y, q, 1.2 + rnd() * (big ? 2.5 : 0.4), 0.9 + rnd() * (big ? 1.2 : 0.2), 1, yaw); }
    };
    const sign = (x, y, z, yaw, w, h, i = floor(rnd() * SIGNS.length)) => { const s = sin(yaw), c = cos(yaw), P = (a, b, e) => [x + a * c + e * s, y + b, z - a * s + e * c]; if (h > w) i += 64; k.ink([[255, 90, 70], [90, 200, 255], [255, 214, 90], [130, 255, 160], [255, 130, 210], [255, 250, 240]][floor(rnd() * 6)], M.sign, rnd(), i, 0).quad(P(-w / 2, 0, 0.07), P(w / 2, 0, 0.07), P(w / 2, h, 0.07), P(-w / 2, h, 0.07), [[0, 1], [1, 1], [1, 0], [0, 0]]); }; // 등을 맞댄 두 장이 겹쳐 보이지 않게 7cm 씩 앞으로
    // 연립과 상가. style 0 살림집, 1 상가, 3 사무실
    function low(x, z, w, d, yaw, shop) {
      const y = ground(x, z), f = min(2 + floor(rnd() * 3.4) + (shop && rnd() < 0.5 ? 1 + floor(rnd() * 3) : 0), hypot(x - 82, z + 97) < 60 ? 9 : floor((clear(x, z, w * 0.6, 99) - 3.6) / 3.1)), h = f * 3.1 + 0.6; if (f < 1) return; k.ink(pick(shop ? [...BRICK, ...PALE] : BRICK), M.wall, rnd(), shop ? 1 : 0, shop ? 120 : 110).box(x, y - 4, z, w, h + 4, d, yaw, { top: top(w, d), base: -4 }); roofs(x, y + h, z, w, d, yaw);
      if (shop) for (let i = 0; i < 4; i++) if (rnd() < 0.55) { const a = yaw + i * PI / 2, e = (i % 2 ? w : d) / 2 + 0.12, l = i % 2 ? d : w; sign(x + sin(a) * e, y + 3.0 + floor(rnd() * max(1, f - 1)) * 3.1, z + cos(a) * e, a, min(l * 0.8, 5 + rnd() * 3), 1.3); if (rnd() < 0.4) { const g = (rnd() - 0.5) * l * 0.8, q = 0.9; sign(x + sin(a) * (e + q) + cos(a) * g, y + 4 + rnd() * 2, z + cos(a) * (e + q) - sin(a) * g, a + PI / 2, 1.4, 3.6); sign(x + sin(a) * (e + q) + cos(a) * g, y + 4 + rnd() * 2, z + cos(a) * (e + q) - sin(a) * g, a - PI / 2, 1.4, 3.6); } }
      if (!shop && rnd() < 0.018) { k.ink('#b9b2a6', M.plain).box(x, y + h, z, 3, 7, 3, yaw, { t: 0.2 }); k.ink('#ff2b20', M.light, 0, 90, 1).box(x, y + h + 7, z, 0.35, 3.2, 0.35, yaw).box(x, y + h + 8.9, z, 1.9, 0.35, 0.35, yaw); }
    }
    function tower(x, z, w, d, h, yaw, kind) {
      h = min(h, clear(x, z, max(w, d) * 0.7, 999) - 6); if (h < 24) return h < 9 ? undefined : low(x, z, min(w, 20), min(d, 18), yaw, true);
      const y = ground(x, z), glass = kind !== 'old' && rnd() < 0.62, c = glass ? pick(['#6f8fa5', '#5c7c93', '#86a0ae', '#4f6a7d', '#8d9aa0', '#5e7f7c']) : pick(PALE), mat = glass ? M.glass : M.wall, seed = rnd(); if (rnd() < 0.6) { k.ink(pick(PALE), M.wall, rnd(), 1, 170).box(x, y - 3, z, w * 1.35, 13, d * 1.3, yaw, { top: top(w * 1.35, d * 1.3, '#8f8d88'), base: -3 }); }
      const cut = rnd(), g = (yy, ww, dd, hh, last) => { k.ink(c, mat, seed, glass ? floor(rnd() * 3) : 3, 150).box(x, y + yy, z, ww, hh, dd, yaw, { top: top(ww, dd, '#84868a'), base: yy }); if (last) roofs(x, y + yy + hh, z, ww, dd, yaw, true); };
      if (cut < 0.55) g(0, w, d, h, true); else if (cut < 0.8) { g(0, w, d, h * 0.72); g(h * 0.72, w * 0.72, d * 0.72, h * 0.28, true); } else { g(0, w, d, h * 0.5); g(h * 0.5, w * 0.84, d * 0.84, h * 0.3); g(h * 0.8, w * 0.6, d * 0.6, h * 0.2, true); }
      if (h > 88) { k.ink('#ff3322', M.light, 0, 120, 1).box(x, y + h + 5, z, 0.8, 0.8, 0.8); }
    }
    function apart(x, z, l, yaw, h, no) { h = min(h, clear(x, z, l * 0.5, 999)); if (h < 12) return; const y = ground(x, z), c = pick(['#e4dccd', '#ddd8cf', '#e9e3d6', '#d8d5cf', '#d9c4ab', '#c9d0d2', '#e3d2bd']); k.ink(c, M.wall, rnd(), 2, 150).box(x, y - 3, z, l, h + 3, 11.5, yaw, { top: top(l, 11.5, '#8c9a8c'), base: -3 }); const s = sin(yaw), q = cos(yaw); for (const e of [-1, 1]) { k.ink(pick(['#7ea3bd', '#c98a5e', '#8fae8a', '#b9a4c0']), M.plain).box(x + q * e * (l / 2 + 0.15), y, z - s * e * (l / 2 + 0.15), 0.3, h + 1.6, 4, yaw); k.ink([70, 74, 84], M.sign, 0.5, 32 + (no % 8), 1); const a = yaw + e * PI / 2, X = x + sin(a) * (l / 2 + 0.36), Z = z + cos(a) * (l / 2 + 0.36), A = cos(a), B = sin(a); k.quad([X - A * 3, y + h - 7, Z + B * 3], [X + A * 3, y + h - 7, Z - B * 3], [X + A * 3, y + h - 3.6, Z - B * 3], [X - A * 3, y + h - 3.6, Z + B * 3], [[0, 1], [1, 1], [1, 0], [0, 0]]); }
      for (let i = -1; i <= 1; i++) { k.ink('#cfcabf', M.plain).box(x + q * i * l * 0.3, y + h, z - s * i * l * 0.3, 5, 3, 6, yaw); } }

    /* 격자를 거듭 나눠 골목까지 */
    const cbd = (x, z) => max(exp(-(((x + 90) / 185) ** 2 + ((z + 140) / 112) ** 2)), exp(-(((x + 400) / 90) ** 2 + ((z - 350) / 60) ** 2)) * 0.95, z > 330 ? exp(-(((x - 330) / 200) ** 2 + ((z - 440) / 80) ** 2)) : 0), minor = out.minor;
    let blockNo = 100;
    function fill(x0, x1, z0, z1, edge) {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, [X, Z] = warp(cx, cz); if (hypot(X, Z) > R + 40) return; const o = off(X, Z), c = cbd(X, Z);
      // 강가의 아파트 단지
      if (o > 22 && o < 150 && c < 0.55 && hash(round(cx), 7) < 0.86) { const h = 34 + hash(round(cx / 90), 3) * 26; blockNo += 1; const n = max(1, floor(d / 30)); for (let j = 0; j < n; j++) { const l = min(46, w - 10), q = max(1, floor(w / 58)); for (let i = 0; i < q; i++) { const px = x0 + (i + 0.5) * w / q, pz = z0 + (j + 0.5) * d / n, [a, b] = warp(px, pz); if (free(a, b, l * 0.42)) apart(a, b, l, turn(px, pz) + (hash(j, blockNo) - 0.5) * 0.08, h * (0.86 + rnd() * 0.24), blockNo++); for (let t = 0; t < 7; t++) { const [e, f] = warp(px + (rnd() - 0.5) * w / q, pz + 13 + rnd() * 4); if (free(e, f, 2)) out.tree(e, f, 4 + rnd() * 4, 1); } } } return; }
      // 고층
      if (rnd() < c * 1.35 - 0.14) { const n = w > d * 1.5 ? 2 : 1, m = d > w * 1.5 ? 2 : 1; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const px = x0 + (i + 0.5) * w / n, pz = z0 + (j + 0.5) * d / m, [a, b] = warp(px, pz), ww = min(34, w / n - 5) * (0.72 + rnd() * 0.26), dd = min(32, d / m - 5) * (0.72 + rnd() * 0.26); if (ww > 7 && dd > 7 && free(a, b, max(ww, dd) * 0.62)) tower(a, b, ww, dd, 30 + c * (36 + rnd() ** 1.4 * 104), turn(px, pz), rnd() < 0.3 ? 'old' : ''); for (let t = 0; t < (w / n + d / m) / 7; t++) { const e = floor(rnd() * 4), [u, v] = warp(px + (e > 1 ? rnd() - 0.5 : e - 0.5) * (w / n - 3), pz + (e > 1 ? e - 2.5 : rnd() - 0.5) * (d / m - 3)); if (free(u, v, 1.5)) out.tree(u, v, 4 + rnd() * 3.5, 1); } } return; }
      const s = c > 0.3 || edge ? 14 + rnd() * 3 : 11.5 + rnd() * 2.5, n = max(1, round(w / s)), m = max(1, round(d / s)), gx = w / n, gz = d / m;
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const rim = i === 0 || j === 0 || i === n - 1 || j === m - 1, px = x0 + (i + 0.5) * gx, pz = z0 + (j + 0.5) * gz, [a, b] = warp(px, pz), ww = gx - 1.3 - rnd() * 1.6, dd = gz - 1.3 - rnd() * 1.6; if (free(a, b, max(ww, dd) * 0.6)) { if (rnd() < 0.06) { out.tree(a, b, 5 + rnd() * 4, 1); continue; } low(a, b, ww, dd, turn(px, pz) + (rnd() - 0.5) * 0.05, rim && (edge || rnd() < 0.35 + c)); } }
    }
    function split(x0, x1, z0, z1, depth) {
      const w = x1 - x0, d = z1 - z0; if (max(w, d) < 52 || (depth > 1 && max(w, d) < 74 && rnd() < 0.45)) return fill(x0, x1, z0, z1, depth < 2);
      const g = depth === 0 ? 9 : depth < 3 ? 6.5 : 4.5, t = 0.38 + rnd() * 0.24; if (w > d) { const x = mix(x0, x1, t); minor.push(line([[x, z0 - 2], [x, z1 + 2]], g)); split(x0, x - g / 2 - 1, z0, z1, depth + 1); split(x + g / 2 + 1, x1, z0, z1, depth + 1); } else { const z = mix(z0, z1, t); minor.push(line([[x0 - 2, z], [x1 + 2, z]], g)); split(x0, x1, z0, z - g / 2 - 1, depth + 1); split(x0, x1, z + g / 2 + 1, z1, depth + 1); }
    }
    const zs = [[-640, 0], [-235, 20], [-130, 24], [-62, 20], [river(0), 0]], half = (p) => p / 2 + 3.5;
    const cols = (list) => { for (let i = 0; i < list.length - 1; i++) out.cols.push([list[i][0] + half(list[i][1]), list[i + 1][0] - half(list[i + 1][1])]); return out.cols.splice(0); };
    const N = cols([[-640, 0], [-400, 20], [-150, 30], [230, 22], [430, 24], [640, 0]]), S = cols([[-640, 0], [-400, 20], [-190, 22], [30, 24], [230, 22], [430, 24], [640, 0]]);
    for (const [a, b] of N) for (let j = 0; j < 4; j++) split(a, b, zs[j][0] + half(zs[j][1]), j === 3 ? 215 : zs[j + 1][0] - half(zs[j + 1][1]), 0);
    for (const [a, b] of S) for (const [c, d] of [[255, 405 - 15], [405 + 15, 520 - 15], [520 + 15, 640]]) split(a, b, c, d, 0);
    return { low, tower, apart, roofs, sign, top, pick };
  }

  /* ---- 이름난 것들 ---- */
  function landmarks(k, rnd, out, T) {
    const steel = '#c9ced2', G = (x, z) => ground(x, z);
    // 남산타워
    { const [x, z] = [40, 60], y = G(x, z) - 1; k.ink('#b9b4a9', M.stone).cyl(x, y - 6, z, 17, 8, 24); k.ink('#d8d5cd', M.wall, 0.3, 3, 200).cyl(x, y + 2, z, 9, 7, 20); k.ink('#e4e2dc', M.plain).lathe(x, y + 9, z, [[3.6, 0], [2.7, 8], [2.4, 34]], 16); k.ink('#d5d8da', M.plain).lathe(x, y + 42, z, [[2.4, 0], [5.6, 3.2], [6.4, 4.2]], 24); k.ink('#6f8fa5', M.glass, 0.7, 1, 255).lathe(x, y + 46.2, z, [[6.4, 0], [6.9, 3], [6.9, 6.4], [6.2, 9.2]], 28); k.ink('#e6e6e2', M.plain).lathe(x, y + 55.4, z, [[6.5, 0], [6.6, 0.8], [4.6, 1.6], [4.4, 5.4], [3, 6.2], [1.5, 7]], 24); k.ink('#ffffff', M.light, 0.42, 110, 3).lathe(x, y + 45.4, z, [[6.62, 0], [6.62, 0.7]], 24).lathe(x, y + 56.3, z, [[6.6, 0], [6.5, 0.7]], 24); for (let i = 0; i < 6; i++) k.ink(i % 2 ? '#e9e7e2' : '#d2482f', M.plain).cyl(x, y + 62 + i * 5.2, z, 1.25 - i * 0.17, 5.2, 8, 1.1 - i * 0.17); k.ink('#ff3322', M.light, 0, 140, 1).ball(x, y + 94, z, 0.7);
      out.spot('tower', x, y + 50, z); }
    // 서울광장과 시청
    { k.ink('#5d8a3e', M.lawn).cyl(-122, 0.05, -88, 14, 0.25, 32); k.ink('#6f97a6', M.glass, 0.2, 1, 200).sheet(Array.from({ length: 9 }, (_, i) => Array.from({ length: 13 }, (_, j) => { const t = i / 8; return [-120 + j * 2.9, t * 21 + 2 * sin(j * 0.5), -108 + 9 * (1 - (1 - t) ** 2) * -0.6 + 7 * sin(t * 2.6)]; })), (i, j) => [j * 2.9, i * 2.8]); k.ink('#b9b3a5', M.wall, 0.4, 3, 200).box(-100, 0, -96, 34, 12, 9, 0, { top: T.top(34, 9, '#7f8a86') }).box(-100, 12, -96, 7, 7, 7, 0); k.ink('#7fa08f', M.plain).cyl(-100, 19, -96, 3.4, 1, 14).ball(-100, 20, -96, 3, 3, 14, 5, true); }
    // 숭례문
    { k.ink('#6d7a4a', M.lawn).cyl(-150, 0, -52, 19, 0.3, 24); gate(k, -150, 0.2, -52, 25, 10, 7.5, 1, 0); }
    // 동대문의 은빛 곡면
    { const X = 330, Z = -97; k.ink('#b7bcc0', M.plain, 0.6).sheet(Array.from({ length: 9 }, (_, i) => Array.from({ length: 41 }, (_, j) => { const t = i / 8, a = -j / 40 * TAU, e = 1 + 0.22 * sin(a * 2 + 0.6) + 0.10 * sin(a * 3); const q = cos(t * PI / 2) ** 0.42; return [X + cos(a) * 45 * e * q, sin(t * PI / 2) * (13 + 5 * sin(a + 1)), Z + sin(a) * 19 * e * q]; })), (i, j) => [j * 3, i * 2], true); k.ink('#ffffff', M.light, 0.1, 30, 0); for (let i = 0; i < 90; i++) { const a = rnd() * TAU, e = 0.98 + 0.22 * sin(a * 2 + 0.6) + 0.10 * sin(a * 3); k.box(X + cos(a) * 45 * e, 1 + rnd() * 5, Z - sin(a) * -19 * e, 0.4, 0.4, 0.4); } }
    // 63빌딩: 금빛 유리
    { const x = -338, z = 350, y = G(x, z); k.ink('#a9834a', M.glass, 0.5, 2, 190).lathe(x, y - 2, z, [[19, 0], [17.4, 8], [15.4, 30], [14.2, 70], [13.8, 118], [13.8, 122]], 4, { flat: true, sx: 1.25, sz: 0.72, a0: PI / 4, a1: PI / 4 + TAU }); k.ink('#8a7040', M.plain).box(x, y + 118, z, 18, 4, 9, 0); }
    // 국회의사당
    { const x = -458, z = 352, y = G(x, z); k.ink('#7f9c55', M.lawn).box(x, y - 0.5, z - 20, 60, 0.8, 26); k.ink('#d8d3c6', M.plain).box(x, y, z, 44, 3, 32).box(x, y + 15, z, 46, 3, 34); k.ink('#c8c2b3', M.wall, 0.5, 3, 160).box(x, y + 3, z, 38, 12, 26); k.ink('#e6e1d4', M.plain); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) k.box(x - 20 + i * 5.7, y + 3, z + s * 15, 1.5, 12, 1.5); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.box(x + s * 21, y + 3, z - 11 + i * 5.5, 1.5, 12, 1.5); k.ink('#6fa390', M.plain, 0.4).cyl(x, y + 18, z, 11.6, 1.6, 28).ball(x, y + 19.6, z, 11, 8.4, 28, 9, true); }
    // 잠실의 가장 높은 탑
    { const x = 386, z = 452, y = G(x, z); k.ink('#9fb4c0', M.glass, 0.35, 0, 200).lathe(x, y - 2, z, [[21, 0], [20.4, 30], [18.6, 90], [15.6, 150], [11.6, 200], [7.4, 232], [6.4, 240]], 24, { sx: 1, sz: 0.94 }); k.ink('#e9edf0', M.light, 0.3, 26, 0).sheet([0, 1].map((e) => Array.from({ length: 13 }, (_, i) => { const t = i / 12, h = t * 240, r = [21, 20.4, 18.6, 15.6, 11.6, 7.4, 6.4], q = min(5.999, [0, 30, 90, 150, 200, 232, 240].findIndex((v) => v >= h) - 1 < 0 ? 0 : [0, 30, 90, 150, 200, 232, 240].findIndex((v) => v >= h) - 1), H = [0, 30, 90, 150, 200, 232, 240], rr = mix(r[q], r[q + 1], (h - H[q]) / (H[q + 1] - H[q])); return [x + (e - 0.5) * 1.6, y - 2 + h, z + rr * 0.94 + 0.2]; }))); k.ink('#dfe6ea', M.plain, 0.2); for (const s of [-1, 1]) k.sheet(Array.from({ length: 7 }, (_, i) => { const t = i / 6; return [0, 1].map((e) => { const a = s * mix(1.3, 0.45, t) + (e - 0.5) * 0.5, r = 6.4 * (1 - t * 0.55); return [x + sin(a) * r, y + 238 + t * 24, z + cos(a) * r]; }); })); k.ink('#cfcac0', M.wall, 0.6, 1, 200).box(x - 2, y - 2, z, 62, 16, 60, 0, { top: T.top(62, 60, '#7e8482'), base: -2 }); }
    // 삼성동: 계단처럼 좁아지는 유리탑
    { const x = 284, z = 446, y = G(x, z); k.ink('#5e7f95', M.glass, 0.8, 1, 200); for (let i = 0; i < 6; i++) k.box(x + i * 1.6, y - 2 + i * 24, z, 30 - i * 3.4, 26, 26 - i * 1.6, 0, { top: T.top(30 - i * 3.4, 26, '#6f777d'), base: i * 24 }); k.ink('#c2beb5', M.wall, 0.3, 1, 220).box(x - 4, y - 2, z + 32, 56, 14, 26, 0, { top: T.top(56, 26, '#8b8d8a'), base: -2 }); k.ink('#ffffff', M.screen, 0.3, 0, 0).quad([x + 24.2, y + 3, z + 45.2], [x + 24.2, y + 3, z + 19.2], [x + 24.2, y + 22, z + 19.2], [x + 24.2, y + 22, z + 45.2], [[0, 0], [1.4, 0], [1.4, 1], [0, 1]]).quad([x - 2, y + 3, z + 45.2], [x + 24.2, y + 3, z + 45.2], [x + 24.2, y + 22, z + 45.2], [x - 2, y + 22, z + 45.2], [[0, 0], [1.4, 0], [1.4, 1], [0, 1]]); }

    /* 다리 */
    const DECK = 7.5; for (const X of XS) { const a = river(X) - HALF - 26, b = river(X) + HALF + 62, w = BRIDGE[X]; out.bridges.push({ x: X, a, b, y: DECK, w }); const Y = (z) => DECK * min(1, step(a - 6, a + 34, z)) * min(1, step(b + 6, b - 34, z)), n = 26;
      k.ink('#8f908e', M.plain, 0.5); const cut = Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n)); k.ink('#46484b', M.ground, 0, 1).sheet(cut.map((z) => [X + w / 2, X - w / 2].map((x) => [x, Y(z) + 0.4, z])), (i, j) => [j ? 0 : w, cut[i]], false);
      k.ink('#aeb0ae', M.plain, 0.5); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const z0 = cut[i], z1 = cut[i + 1]; k.bar([X + s * w / 2, Y(z0) - 0.5, z0], [X + s * w / 2, Y(z1) - 0.5, z1], 0.5, 2.2); k.bar([X + s * (w / 2 + 0.3), Y(z0) + 1.5, z0], [X + s * (w / 2 + 0.3), Y(z1) + 1.5, z1], 0.16); } k.ink('#77797a', M.plain).sheet(cut.map((z) => [X - w / 2, X + w / 2].map((x) => [x, Y(z) - 1.4, z])));
      for (let z = a + 36; z < b - 30; z += 19) k.ink('#74726c', M.plain, 0.4).box(X, -14, z, w * 0.72, DECK + 12.6, 3.2, 0, { t: 0.08 });
      for (let z = a + 14; z < b - 8; z += 13) for (const s of [-1, 1]) { k.ink('#6b6f73', M.plain).box(X + s * (w / 2 - 0.5), Y(z), z, 0.16, 5.4, 0.16); k.ink('#ffd9a0', M.light, 0, 100, 0).box(X + s * (w / 2 - 1.2), Y(z) + 5.3, z, 1, 0.22, 0.4); }
      if (X === -190) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z0 = a + 34 + i * 32, q = 12, P = (t) => [X + s * (w / 2 + 0.2), DECK + 13 * sin(t * PI), z0 + 32 * t]; k.ink('#7ea0a8', M.plain); for (let j = 0; j < q; j++) k.bar(P(j / q), P((j + 1) / q), 1.1, 1.2); for (let j = 1; j < q; j++) k.bar([X + s * (w / 2 + 0.2), DECK, z0 + 32 * j / q], P(j / q), 0.3); }
      if (X === 430) { const z = river(X), h = 62; k.ink('#d8d6cf', M.plain, 0.4); for (const [p, q] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { k.bar([X + p * 15, -12, z + q * 9], [X + p * 13, DECK + 4, z + q * 8], 3); k.bar([X + p * 13, DECK + 4, z + q * 8], [X + p * 1.5, h, z + q * 1.5], 2.4); } k.box(X, h, z, 5, 7, 5, 0, { t: 0.3 }); k.ink('#ffcf7a', M.light, 0, 130, 0).cyl(X, h + 7, z, 1.4, 3, 8, 0.5); k.ink('#e9e7e0', M.plain); for (const s of [-1, 1]) for (let i = 1; i <= 8; i++) for (const e of [-1, 1]) k.bar([X + s * 1.2, h - 1 - i * 0.9, z + e * 1.4], [X + s * (w / 2 - 0.4), DECK + 0.6, z + e * (6 + i * 8)], 0.24); k.ink('#7fd0ff', M.light, 0.55, 40, 3); for (const s of [-1, 1]) for (let i = 2; i <= 8; i += 2) for (const e of [-1, 1]) k.bar([X + s * 1.2, h - 1.4 - i * 0.9, z + e * 1.6], [X + s * (w / 2 - 0.4), DECK + 0.4, z + e * (6 + i * 8)], 0.12); }
    }
  }
  // 돌 받침 위에 두 겹 지붕을 얹은 성문. holes 는 홍예문 개수
  function gate(k, x, y, z, w, d, h, holes, yaw, big = 1) {
    k.at(x, y, z, yaw); const bw = w * 1.32; k.ink('#b3aa98', M.stone, 0.4); const hw = 4.2 * big, gap = holes === 3 ? bw * 0.29 : 0, H = Array.from({ length: holes }, (_, i) => (i - (holes - 1) / 2) * gap), edge = [-bw / 2, ...H.flatMap((c) => [c - hw / 2, c + hw / 2]), bw / 2];
    for (let i = 0; i < edge.length; i += 2) { const a = edge[i], b = edge[i + 1]; k.box((a + b) / 2, 0, 0, b - a, h, d * 1.25, 0, { noTop: true }); } H.forEach((c) => { k.ink('#b3aa98', M.stone, 0.4).box(c, h * 0.72, 0, hw, h * 0.28, d * 1.25, 0, { under: true, noTop: true }); k.ink('#4a2119', M.paint, 0.2).box(c, 0, 0, hw, h * 0.72, d * 0.3); }); k.ink('#a39b8a', M.stone).box(0, h, 0, bw, 0.3, d * 1.25); k.ink('#8d8676', M.stone); for (const s of [-1, 1]) k.box(0, h + 0.3, s * d * 0.6, bw, 1, 0.5);
    hall(k, 0, h + 0.3, 0, w, d, 2, big); k.at();
  }
  // 단청 칠한 전각: 붉은 기둥, 초록 공포, 한 겹이나 두 겹 지붕
  function hall(k, x, y, z, w, d, tiers = 1, big = 1, white = true) {
    const ph = 4.2 * big, n = max(2, round(w / (4.6 * big))), m = max(2, round(d / (4.6 * big))); const story = (y0, W, D, H) => { k.ink('#6b2f22', M.paint, 0.75).box(x, y0, z, W - 0.9, H, D - 0.9, 0, { noTop: true }); k.ink('#8e2f20', M.plain, 0.3); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) k.cyl(x + (i / n - 0.5) * W, y0, z + s * D / 2, 0.34 * big, H, 7); for (let i = 1; i < m; i++) for (const s of [-1, 1]) k.cyl(x + s * W / 2, y0, z + (i / m - 0.5) * D, 0.34 * big, H, 7); k.ink('#2f7a63', M.paint, 0.5).box(x, y0 + H - 0.2, z, W + 0.6, 1.1 * big, D + 0.6, 0, { noTop: true }).box(x, y0 + H + 0.7 * big, z, W + 1.6, 0.9 * big, D + 1.6, 0, { noTop: true, under: true }); };
    story(y, w, d, ph); if (tiers === 2) { k.giwa(x, y + ph + 1.4 * big, z, w, d, 3.4 * big, { over: 2.4 * big, lift: 1.1 * big, gable: 0, white }); story(y + ph + 3.0 * big, w * 0.8, d * 0.74, 2.2 * big); k.giwa(x, y + ph + 6.4 * big, z, w * 0.8, d * 0.74, 4.6 * big, { over: 2.6 * big, lift: 1.2 * big, white }); } else k.giwa(x, y + ph + 1.4 * big, z, w, d, d * 0.42 + 0.6, { over: 1.7 * big, lift: 0.8 * big, white });
  }

  /* ---- 땅 무늬 ---- 빛깔 그림 한 장과, 밤에 바닥이 받는 불빛 그림 한 장 */
  function paint(size, minor, rnd) {
    const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.setTransform(size / SPAN, 0, 0, size / SPAN, size / 2, size / 2); return [c, g]; }, [A, a] = mk(), [B, b] = mk();
    a.fillStyle = '#78756c'; a.fillRect(-SPAN / 2, -SPAN / 2, SPAN, SPAN); b.fillStyle = '#000'; b.fillRect(-SPAN / 2, -SPAN / 2, SPAN, SPAN);
    for (let i = 0; i < 2600; i++) { const v = 118 + rnd() * 46; a.fillStyle = `rgba(${v},${v - 4},${v - 14},.35)`; a.fillRect((rnd() - 0.5) * SPAN, (rnd() - 0.5) * SPAN, 8 + rnd() * 22, 8 + rnd() * 22); }
    const lots = [KEEP[0], KEEP[1]], okay = ([x, z]) => hill(x, z) * (1 - flatAt(x, z)) < 14 && !lots.some((q) => inside(q, x, z)) && off(x, z) > 4; minor = minor.flatMap(({ w, pts }) => { const o = []; let cur = []; for (const p of pts) { if (okay(p)) cur.push(p); else { if (cur.length > 1) o.push({ w, pts: cur }); cur = []; } } if (cur.length > 1) o.push({ w, pts: cur }); return o; });
    const path = (g, pts) => { g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); }, along = (k) => Array.from({ length: 100 }, (_, i) => { const x = -640 + i * 13; return [x, river(x) + k]; });
    // 강가 풀밭과 산책로
    a.lineCap = 'butt'; a.lineJoin = 'round'; for (const [k, w] of [[HALF + 21, 46], [-HALF - 7, 18]]) { a.strokeStyle = '#75845a'; a.lineWidth = w; path(a, along(k)); a.stroke(); } a.strokeStyle = '#a06656'; a.lineWidth = 3; path(a, along(HALF + 12)); a.stroke(); a.strokeStyle = '#b9b2a2'; a.lineWidth = 2.4; path(a, along(HALF + 16)); a.stroke();
    // 골목, 길, 큰길
    b.lineJoin = 'round'; b.lineCap = 'round'; a.lineCap = 'round'; for (const { w, pts } of minor) { a.strokeStyle = '#6a6a69'; a.lineWidth = w; path(a, pts); a.stroke(); b.strokeStyle = w > 8 ? 'rgba(255,170,90,.50)' : 'rgba(255,160,84,.26)'; b.lineWidth = w * 0.9; path(b, pts); b.stroke(); }
    for (const { w, pts } of minor) if (w > 8) { a.strokeStyle = 'rgba(226,200,96,.8)'; a.lineWidth = 0.4; path(a, pts); a.stroke(); }
    for (const { w, pts } of AVENUES) { a.strokeStyle = '#a7a297'; a.lineWidth = w + 7; path(a, pts); a.stroke(); } for (const { w, pts } of AVENUES) { a.strokeStyle = '#46484b'; a.lineWidth = w; path(a, pts); a.stroke(); b.strokeStyle = 'rgba(255,176,98,.62)'; b.lineWidth = w; path(b, pts); b.stroke(); }
    for (const { w, pts } of AVENUES) { a.lineCap = 'butt'; a.strokeStyle = '#d8ae3c'; a.lineWidth = 0.55; path(a, pts); a.stroke(); a.strokeStyle = 'rgba(235,235,228,.85)'; a.lineWidth = 0.4; a.setLineDash([3.2, 4.6]); for (let q = 3.4; q < w / 2 - 1; q += 3.4) for (const s of [-1, 1]) { path(a, pts.map(([x, z], i) => { const [p, r] = pts[max(0, i - 1)], [u, v] = pts[min(pts.length - 1, i + 1)], l = hypot(u - p, v - r); return [x - (v - r) / l * q * s, z + (u - p) / l * q * s]; })); a.stroke(); } a.setLineDash([]); }
    // 큰길이 만나는 곳: 차선을 지우고 건널목을 긋습니다
    const V = AVENUES.slice(3, 10), Hz = [0, 1, 2, 10, 11].map((i) => AVENUES[i]); for (const v of V) for (const h of Hz) { let best = [9, 0, 0]; for (const p of v.pts) for (const q of h.pts) { const d = hypot(p[0] - q[0], p[1] - q[1]); if (d < best[0]) best = [d, p[0], q[1]]; } if (best[0] >= 9) continue; const [, x, z] = best, p = v.w / 2, q = h.w / 2; a.fillStyle = '#4a4c4f'; a.fillRect(x - p, z - q, p * 2, q * 2); a.fillStyle = 'rgba(238,238,232,.9)'; for (let i = -p + 0.6; i < p - 0.5; i += 1.7) for (const s of [-1, 1]) a.fillRect(x + i, z + s * (q + 2.6) - 1.5, 0.9, 3); for (let i = -q + 0.6; i < q - 0.5; i += 1.7) for (const s of [-1, 1]) a.fillRect(x + s * (p + 2.6) - 1.5, z + i, 3, 0.9); const g = b.createRadialGradient(x, z, 0, x, z, 34); g.addColorStop(0, 'rgba(255,214,150,.55)'); g.addColorStop(1, 'rgba(255,190,120,0)'); b.fillStyle = g; b.fillRect(x - 34, z - 34, 68, 68); }
    const spot = (x, z, r, c, k = 0.8) => { const g = b.createRadialGradient(x, z, 0, x, z, r); g.addColorStop(0, `rgba(${c},${k})`); g.addColorStop(1, `rgba(${c},0)`); b.fillStyle = g; b.fillRect(x - r, z - r, r * 2, r * 2); };
    // 가로등 웅덩이
    for (const { w, pts } of AVENUES) for (let i = 1; i < pts.length; i += 1) spot(pts[i][0] + (i % 2 ? w / 2 : -w / 2), pts[i][1], 9, '255,196,120', 0.35);
    // 이름난 곳의 불빛과 바닥
    spot(-150, -345, 60, '255,190,110', 0.35); for (let i = 0; i < 9; i++) for (const e of [-34, -4, 32, 58]) spot(98 + e, -300 - i * 15, 13, '255,176,96', e === -4 ? 0.5 : 0.22); for (let i = 0; i < 9; i++) spot(42 + i * 10, -97, 15, i % 3 ? '255,170,80' : '255,90,110', 0.62); spot(330, -97, 60, '210,225,255', 0.16); spot(40, 60, 40, '255,200,140', 0.4); spot(306, 480, 70, '190,200,255', 0.5); spot(386, 452, 60, '220,230,255', 0.45); spot(140, river(140) + HALF + 20, 60, '255,210,150', 0.35);
    b.globalCompositeOperation = 'multiply'; b.lineCap = 'butt'; b.strokeStyle = '#000'; b.lineWidth = HALF * 2 - 3; path(b, along(0)); b.stroke(); b.globalCompositeOperation = 'source-over';
    return [A, B];
  }

  /* ---- 모두 짓기 ---- */
  function build({ phone }) {
    const rnd = rng(20261229), k = new Kit(phone ? 1 << 17 : 1 << 18), out = { minor: [], cols: [], trees: [], people: [], bridges: [], pins: {}, lights: [], tree(x, z, h, kind = 1, y = ground(x, z)) { this.trees.push(x, y - 0.2, z, h, kind, rnd()); }, man(x, y, z, yaw = rnd() * TAU, pose = 0, tone = rnd()) { this.people.push(x, y, z, yaw, pose, tone); }, spot(id, x, y, z) { this.pins[id] = [x, y, z]; } };
    // 땅
    const n = phone ? 200 : 300, g = []; for (let i = 0; i <= n; i++) { const row = []; for (let j = 0; j <= n; j++) { const u = j / n * 2 - 1, v = 1 - i / n * 2, x = u * Math.sqrt(1 - v * v / 2) * R, z = v * Math.sqrt(1 - u * u / 2) * R; row.push([x, ground(x, z), z]); } g.push(row); } k.ink('#ffffff', M.ground).sheet(g, (i, j) => [g[i][j][0], g[i][j][2]]);
    // 옆면: 흙과 바위, 그 아래 순환선이 도는 홈, 나무 받침
    const q = 360, ring = (r, y0, y1, uv) => { const f = (y) => (typeof y === 'function' ? y : () => y); k.sheet([f(y0), f(y1)].map((y) => Array.from({ length: q + 1 }, (_, j) => { const a = j / q * TAU, x = sin(a) * r, z = cos(a) * r; return [x, y(x, z), z]; })), uv || ((i, j) => [j / q * TAU * r, i ? 0 : 1])); }, top = (x, z) => ground(x * 0.998, z * 0.998), SLOT = [-30, -19];
    k.ink('#7a6248', M.base); ring(R, SLOT[1], top, (i, j) => { const a = j / q * TAU; return [a * R, i ? top(sin(a) * R, cos(a) * R) - SLOT[1] : 0]; }); ring(R, -52, SLOT[0], (i, j) => [j / q * TAU * R, i ? -21 : -43]);
    k.ink('#5b5f63', M.plain, 0.2); k.sheet([[R, SLOT[1]], [R - 15, SLOT[1]]].map(([r, y]) => Array.from({ length: q + 1 }, (_, j) => { const a = j / q * TAU; return [sin(a) * r, y, cos(a) * r]; })), null, false); k.ink('#6d6f70', M.plain, 0.2).sheet([[R, SLOT[0]], [R - 15, SLOT[0]]].map(([r, y]) => Array.from({ length: q + 1 }, (_, j) => { const a = j / q * TAU; return [sin(a) * r, y, cos(a) * r]; }))); k.ink('#d9d6cc', M.stone, 0.9, 1); ring(R - 15, SLOT[0], SLOT[1], (i, j) => [j / q * TAU * R, i * 11]);
    for (let i = 0; i < 60; i++) { const a = (i + 0.5) / 60 * TAU; k.ink('#9aa0a3', M.plain).box(sin(a) * (R - 1.6), SLOT[0], cos(a) * (R - 1.6), 2.2, SLOT[1] - SLOT[0], 2, a); k.ink('#fff3dc', M.light, 0, 90, 2).box(sin(a + 0.052) * (R - 9), SLOT[1] - 0.8, cos(a + 0.052) * (R - 9), 14, 0.4, 0.8, a + 0.052); } k.ink('#3ba55a', M.light, 0, 14, 2); ring(R - 14.8, SLOT[0] + 7.6, SLOT[0] + 8.5);
    k.ink('#6b4427', M.wood, 0.4); k.lathe(0, -66, 0, [[R + 12, 0], [R + 16, 2], [R + 16, 10], [R + 13, 13], [R - 1, 14]], 200);
    // 강과 물의 단면
    k.ink('#1f6f78', M.resin); { const seg = 26; for (const s of [0, 1]) { const g2 = []; for (let i = 0; i <= 1; i++) { const row = []; for (let j = 0; j <= seg; j++) { let a = 0; const t = j / seg; const x0 = s ? 1 : -1; let lo = 0, hi = PI; const want = (t - 0.5) * 2 * (HALF + 1); for (let it = 0; it < 30; it++) { a = (lo + hi) / 2; const x = x0 * sin(a) * R, z = cos(a) * R; if (z - river(x) > want) lo = a; else hi = a; } const x = x0 * sin(a) * (R + 0.15), z = cos(a) * (R + 0.15); row.push([x, i ? WATER : ground(x * 0.996, z * 0.996) + 0.3, z]); } g2.push(row); } k.sheet(g2.map((r) => r.map((p) => [p[0], max(p[1], -14), p[2]])), (i, j) => [j * 6, i], !s); } }
    const T = city(k, rnd, out, phone); landmarks(k, rnd, out, T);
    { const mid = (x) => STREAM + 5 * sin(x / 70); k.ink('#2b7f86', M.resin, 0.3); k.sheet([1, -1].map((e) => Array.from({ length: 110 }, (_, j) => { const x = -124 + j * 6.7; return [x, -4.5, mid(x) + e * 5.6]; }).filter((p) => hypot(p[0], p[2]) < R - 1))); for (const X of [-60, 0, 60, 120, 176, 230, 300, 365, 430, 490, 550]) { const w = X === 230 || X === 430 ? 26 : 9, z = mid(X); k.ink('#55565a', M.plain, 0.4).box(X, -0.9, z, w, 1.05, 22); k.ink('#b9b3a6', M.stone, 0.5); for (const s of [-1, 1]) k.box(X + s * w / 2, -0.9, z, 0.5, 2.1, 22); } }
    if (window.MiniPlaces) window.MiniPlaces.build({ k, rnd, out, T, ground, river, HALF, WATER, gate, hall, STREAM, hill, off, SIGNS, phone });
    for (const [x0, x1, z0, z1] of KEEP.slice(3)) for (let i = 0; i < (x1 - x0 + z1 - z0) / 5; i++) { const e = floor(rnd() * 4), x = e > 1 ? mix(x0, x1, rnd()) : e ? x1 - 3 : x0 + 3, z = e > 1 ? (e > 2 ? z1 - 3 : z0 + 3) : mix(z0, z1, rnd()); if (off(x, z) > 5 && hypot(x, z) < R - 8) out.tree(x, z, 4.5 + rnd() * 3, rnd() < 0.2 ? 0 : 1); }
    // 산과 강가와 큰길의 나무
    for (let i = 0; i < (phone ? 1100 : 2300); i++) { const a = rnd() * TAU, d = 26 + 104 * Math.sqrt(rnd()) , x = 40 + sin(a) * d, z = 60 + cos(a) * d; if (hill(x, z) > 6 && off(x, z) > 8) out.tree(x, z, 4.4 + rnd() * 4.2, rnd() < 0.3 ? 0 : rnd() < 0.12 ? 2 : 1); }
    const need = phone ? 0.5 : 1; for (let i = 0; i < 42000 * need; i++) { const a = rnd() * TAU, d = R * Math.sqrt(rnd()) - 5, x = sin(a) * d, z = cos(a) * d, h = hill(x, z); if (h < 9 || flatAt(x, z) > 0.2 || off(x, z) < 6 || hypot(x - 40, z - 60) < 19 || KEEP.slice(1, 2).some((e) => inside(e, x, z))) continue; const s = hypot(ground(x + 3, z) - ground(x - 3, z), ground(x, z + 3) - ground(x, z - 3)) / 6; if (s > (z < -300 ? 1.75 : 1.4) || s > 1.2 && rnd() < 0.45 || rnd() < (h > 80 ? 0.72 : h > 60 ? 0.35 : 0)) continue; out.tree(x, z, 4.6 + rnd() * 4.4, rnd() < 0.34 ? 0 : rnd() < 0.1 ? 2 : 1); }
    AVENUES.forEach(({ w, pts }, t) => { if (t > 11) return; pts.forEach(([x, z], i) => { if (!i || off(x, z) < 26 || hill(x, z) > 24 || hypot(x, z) > R - 12) return; const [p, r] = pts[i - 1], l = hypot(x - p, z - r) || 1; for (const s of [-1, 1]) for (const e of [0, 0.5]) { const X = mix(x, p, e) - (z - r) / l * s * (w / 2 + 2), Z = mix(z, r, e) + (x - p) / l * s * (w / 2 + 2); if (!KEEP.slice(3).some((q2) => inside(q2, X, Z, -3))) { out.tree(X, Z, 5 + rnd() * 2.4, t < 5 ? 2 : 1); if (rnd() < 0.5) out.man(X + rnd() * 2 - 1, ground(X, Z) + 0.1, Z + 3 + rnd() * 5); } } }); });
    for (let i = 0; i < 700 * need; i++) { const x = (rnd() - 0.5) * R * 2, s = rnd() < 0.75 ? 1 : -1, z = river(x) + s * (HALF + (s > 0 ? 9 + rnd() * 30 : 5 + rnd() * 7)); if (hypot(x, z) < R - 8 && !XS.some((b) => abs(b - x) < 17) && !(s > 0 && x > 70 && x < 205)) out.tree(x, z, 4 + rnd() * 4.5, rnd() < 0.2 ? 0 : 1); }
    return { mesh: k.done(), ...out, map: paint(phone ? 1536 : 2560, out.minor, rnd), avenues: AVENUES };
  }
  return { build, ground, river, off, R, WATER, HALF, SPAN, SIGNS, hill, XS };
})();
