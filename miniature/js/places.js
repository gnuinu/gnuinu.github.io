// 들어가 볼 수 있는 여섯 곳: 가까이서 볼 모형과, 카메라 자리와, 그곳의 시각
window.MiniPlaces = (() => {
  'use strict';
  const { M, mix, TAU } = window.MiniKit, { sin, cos, PI, max, min, hypot, floor } = Math;
  // eye 에서 to 를 봅니다. pin 은 이름표 자리, near 는 또렷한 거리(미터), blur 는 흐림
  const LIST = [
    { id: 'palace', hour: 7, eye: [-117, 33, -186], to: [-147, 8, -330], pin: [-150, 26, -358], fov: 34, near: 125, blur: 0.5 },
    { id: 'bukchon', hour: 10, eye: [98.6, 34, -433], to: [91, 31, -340], pin: [98, 30, -372], fov: 46, near: 40, blur: 0.5 },
    { id: 'hangang', hour: 17.4, eye: [214, 11, 374], to: [118, 2, 344], pin: [138, 12, 356], fov: 36, near: 52, blur: 0.6 },
    { id: 'namsan', hour: 18.3, eye: [-62, 128, 236], to: [36, 122, 60], pin: [40, 196, 60], fov: 38, near: 200, blur: 0.4 },
    { id: 'banpo', hour: 20.5, eye: [326, 10, 326], to: [205, 15, 214], pin: [230, 24, 262], fov: 40, near: 110, blur: 0.5 },
    { id: 'euljiro', hour: 23, eye: [39, 6.2, -96.2], to: [80, 2.4, -97.4], pin: [82, 22, -97], fov: 46, near: 17, blur: 0.62 },
  ];

  function build({ k, rnd, out, T, ground, river, HALF, WATER, gate, hall, phone }) {
    const pick = (a) => a[floor(rnd() * a.length)], plain = (c, s = 0.5) => k.ink(c, M.plain, s), man = (x, y, z, yaw, pose = 0, tone) => out.man(x, y, z, yaw, pose, tone ?? rnd());
    // 기와 얹은 담
    const wall = (x0, z0, x1, z1, h = 3, col = '#c9bfa9') => { const l = hypot(x1 - x0, z1 - z0), yaw = -Math.atan2(z1 - z0, x1 - x0), n = max(1, Math.round(l / 12)); for (let i = 0; i < n; i++) { const a = mix(x0, x1, (i + 0.5) / n), b = mix(z0, z1, (i + 0.5) / n), y = ground(a, b); k.ink(col, M.stone, 0.4).box(a, y - 2, b, l / n + 0.05, h + 2, 0.7, yaw, { base: -2, noTop: true }); k.ink('#3f444b', M.tile, 0.3).box(a, y + h, b, l / n + 0.06, 0.6, 1.5, yaw, { t: 0, noTop: true, under: true }); k.ink('#33373d').box(a, y + h + 0.6, b, l / n + 0.06, 0.28, 0.6, yaw); } };
    const lamp = (x, z, h = 4.4, y = ground(x, z), c = '#ffd29a') => { plain('#3d4145').box(x, y, z, 0.16, h, 0.16); k.ink(c, M.light, 0, 90, 0).ball(x, y + h + 0.2, z, 0.32, 0.32, 8, 5); };

    /* 경복궁 */
    {
      const X = -150, sand = (x, z, w, d, c = '#c9b994') => k.ink(c, M.plain, 0.5).box(x, 0, z, w, 0.16, d); sand(X, -348, 150, 182);
      k.ink('#aba493', M.stone, 0.4).box(X, 0.05, -300, 7, 0.24, 84); k.ink('#9c9686', M.stone, 0.4).box(X, 0.02, -238, 40, 0.2, 26);
      gate(k, X, 0.1, -258, 27, 11, 7.6, 3, 0, 1.05); wall(X - 18, -258, -224, -258, 5); wall(X + 18, -258, -76, -258, 5); wall(-224, -258, -224, -438, 4); wall(-76, -258, -76, -438, 4); wall(-224, -438, -76, -438, 4);
      for (const s of [-1, 1]) { const x = X + s * 21; k.ink('#b5ada0', M.stone).box(x, 0, -240, 3.4, 2.4, 4.4); plain('#c3bbab').ball(x, 3.9, -240, 1.35, 1.6, 10, 6).ball(x - s * 0, 5.4, -238.8, 1.1, 1, 10, 6); hall(k, X + s * 66, 0.2, -266, 11, 11, 1, 0.9); }
      // 흥례문, 행각, 근정문
      const row = (x, z, l, yaw) => { const n = max(2, Math.round(l / 4)); const s = sin(yaw), c = cos(yaw); k.ink('#a69e8d', M.stone).box(x, 0, z, l + 1, 0.8, 7.4, yaw); k.ink('#6b2f22', M.paint, 0.75).box(x, 0.8, z, l, 3.2, 4.6, yaw, { noTop: true }); k.ink('#2f7a63', M.paint, 0.5).box(x, 3.9, z, l + 0.4, 0.9, 5.2, yaw, { noTop: true }); plain('#8e2f20'); for (let i = 0; i <= n; i++) for (const e of [-1, 1]) k.cyl(x + (i / n - 0.5) * l * c + e * 2.6 * s, 0.8, z - (i / n - 0.5) * l * s + e * 2.6 * c, 0.24, 3.4, 6); k.giwa(x, 4.8, z, l, 5.4, 2.7, { yaw, over: 1.3, lift: 0.3, gable: 0.7, white: true }); };
      hall(k, X, 1, -290, 17, 9, 2, 0.82); k.ink('#a69e8d', M.stone).box(X, 0, -290, 21, 1, 12); row(X - 36, -290, 50, 0); row(X + 36, -290, 50, 0);
      hall(k, X, 1.4, -318, 15, 8, 2, 0.82); k.ink('#a69e8d', M.stone).box(X, 0, -318, 19, 1.4, 11); row(X - 27, -318, 34, 0); row(X + 27, -318, 34, 0); row(X - 45, -354, 68, PI / 2); row(X + 45, -354, 68, PI / 2); row(X - 28, -390, 32, 0); row(X + 28, -390, 32, 0);
      // 근정전과 월대
      sand(X, -350, 84, 62, '#b9b1a0'); k.ink('#b4ad9e', M.stone, 0.3).box(X, 0, -340, 6.5, 0.32, 38); const pl = (y, w, d, h) => { k.ink('#c0b9aa', M.stone, 0.4).box(X, y, -360, w, h, d); plain('#cfc9bc'); for (const [a, b, l, yaw] of [[0, d / 2, w, 0], [0, -d / 2, w, 0], [w / 2, 0, d, PI / 2], [-w / 2, 0, d, PI / 2]]) { const n = Math.round(l / 2.6), sx = cos(yaw), sz = sin(yaw); for (let i = 0; i <= n; i++) { const t = (i / n - 0.5) * l; if (yaw === 0 && b > 0 && Math.abs(t) < 3.4) continue; k.box(X + a + t * sx, y + h, -360 + b + t * sz, 0.34, 1.2, 0.34); } if (yaw === 0 && b > 0) for (const s of [-1, 1]) k.box(X + s * (l / 4 + 1.7), y + h + 0.75, -360 + b, l / 2 - 3.4, 0.2, 0.2); else k.box(X + a, y + h + 0.75, -360 + b, l, 0.2, 0.2, yaw); } };
      pl(0, 50, 36, 1.9); pl(1.9, 41, 28, 1.8); for (let i = 0; i < 6; i++) k.ink('#c9c2b3', M.stone).box(X, 0, -360 + 18 + 0.3 + i * 0.6, 6.4, 1.9 - i * 0.32, 0.62).box(X, 1.9, -360 + 14 + 0.3 + i * 0.6, 6.4, 1.8 - i * 0.3, 0.62);
      hall(k, X, 3.7, -361, 26, 17, 2, 1.32); plain('#8c8574'); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.box(X + s * 5.4, 0.2, -324.5 - i * 2, 0.5, 1.1, 0.3);
      // 침전과 뒤뜰
      hall(k, X, 1.4, -404, 24, 10, 1, 0.95); k.ink('#a69e8d', M.stone).box(X, 0, -404, 28, 1.4, 13); hall(k, X - 24, 1, -404, 12, 8, 1, 0.8); hall(k, X + 24, 1, -404, 12, 8, 1, 0.8); hall(k, X, 1.2, -424, 20, 9, 1, 0.85); hall(k, X + 52, 0.8, -404, 9, 16, 1, 0.8); hall(k, X + 56, 0.8, -376, 8, 12, 1, 0.75); hall(k, X + 57, 0.8, -340, 8, 14, 1, 0.75); hall(k, X + 57, 0.8, -308, 9, 12, 1, 0.75);
      // 경회루
      { const x = -206, z = -368; k.ink('#8f8878', M.stone).box(x, 0, z, 33, 0.7, 40); k.ink('#1d5a5c', M.resin, 0.2).box(x, 0.5, z, 30, 0.28, 37); k.ink('#b3ab9b', M.stone).box(x + 3, 0, z, 21, 1.5, 23); plain('#bdb6a8'); for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) k.box(x + 3 + (i - 2.5) * 3.1, 1.5, z + (j - 2) * 4.3, 0.75, 3.8, 0.75); k.ink('#2f7a63', M.paint, 0.5).box(x + 3, 5.2, z, 18.6, 0.7, 20.4, 0, { under: true }); hall(k, x + 3, 5.9, z, 17, 19, 1, 0.85); }
      for (let i = 0; i < 70; i++) { const x = mix(-222, -78, rnd()), z = mix(-434, -262, rnd()); if (Math.abs(x - X) < 49 && z < -284 && z > -436 || Math.abs(x - X) < 24 || hypot(x + 206, z + 368) < 27 || x > -106 && [-404, -376, -340, -308].some((q) => Math.abs(z - q) < 10)) continue; out.tree(x, z, 5 + rnd() * 5, rnd() < 0.35 ? 0 : rnd() < 0.5 ? 2 : 1); }
      for (let i = 0; i < 90; i++) { const z = -232 - rnd() * 100; man(X + (rnd() - 0.5) * (z > -250 ? 36 : 22), 0.25, z); } for (let i = 0; i < 46; i++) man(X + (rnd() - 0.5) * 70, 0.3, -326 - rnd() * 14);
    }

    /* 북촌: 비탈을 오르는 골목과 한옥 */
    {
      const lane = (z) => 98 + 3 * sin((z + 292) / 26); const L = []; for (let i = 0; i <= 44; i++) { const z = -286 - i * 3.35; L.push([-3.1, -1, 1, 3.1].map((e) => { const x = lane(z) + e; return [x, ground(lane(z), z) + 0.35, z]; })); } k.ink('#a39d92', M.stone, 0.45).sheet(L); // 돌로 깐 길
      const house = (x, z, w, d, face) => {
        const y = max(ground(x, z), ground(x, z - d / 2) - 0.6), b = y - ground(x, z + d / 2) + 3; k.ink('#8f8779', M.stone, 0.6).box(x, y - b, z, w, b + 0.3, d, 0, { base: -b }); k.ink('#b9ad93').box(x, y + 0.3, z, w - 1, 0.06, d - 1);
        const W = '#ddd3bf', wl = (a, c, l, yaw) => { k.ink('#9b8f7c', M.stone, 0.7).box(a, y + 0.3, c, l, 1.2, 0.45, yaw, { noTop: true }); k.ink(W, M.plain, rnd()).box(a, y + 1.5, c, l, 0.9, 0.4, yaw, { noTop: true }); k.ink('#3f444b', M.tile, 0.3).box(a, y + 2.4, c, l, 0.4, 1, yaw, { noTop: true, under: true }); k.ink('#33373d').box(a, y + 2.8, c, l, 0.2, 0.42, yaw); }; wl(x, z + d / 2 - 0.3, w, 0); wl(x, z - d / 2 + 0.3, w, 0); wl(x + w / 2 - 0.3, z, d, PI / 2); wl(x - w / 2 + 0.3, z, d, PI / 2);
        const room = (a, c, ww, dd, yaw, h = 2.7) => { k.ink('#a79c89', M.stone).box(a, y + 0.3, c, ww + 1, 0.5, dd + 1, yaw); k.ink('#e4dac6', M.paint, 0.75).box(a, y + 0.8, c, ww, h, dd, yaw, { noTop: true }); plain('#6b452c'); const n = Math.round(ww / 2.4), sx = cos(yaw), sz = sin(yaw); for (let i = 0; i <= n; i++) for (const e of [-1, 1]) { const t = (i / n - 0.5) * ww; k.box(a + t * sx + e * dd / 2 * sz, y + 0.8, c - t * sz + e * dd / 2 * sx, 0.26, h, 0.26, yaw); } k.giwa(a, y + 0.8 + h, c, ww, dd, 2.1 + dd * 0.12, { yaw, over: 1.1, lift: 0.45, gable: 0.6, seed: rnd(), tone: pick(['#3f444b', '#474b50', '#3a3f47', '#50514f']) }); };
        room(x, z - d / 2 + 3.6, w - 2.6, 4.4, 0); room(x - face * (w / 2 - 3.2), z + 1.8, d - 7, 3.8, PI / 2); if (rnd() < 0.55) room(x + face * (w / 2 - 3), z + 2.4, d - 8.5, 3.4, PI / 2, 2.5); plain('#5b3a26').box(x + face * (w / 2 - 0.3), y + 0.3, z + d / 2 - 3.6, 0.6, 2.2, 1.9); if (rnd() < 0.7) out.tree(x + face, z + 2.5, 3.6 + rnd() * 2, pick([1, 2, 0]), y + 0.3); for (let i = 0; i < 4; i++) plain('#6a3f2b').lathe(x - face + i * 0.9, y + 0.3, z - d / 2 + 6.8, [[0.3, 0], [0.42, 0.5], [0.28, 0.85], [0.3, 0.95]], 8);
      };
      for (let r = 0; r < 9; r++) { const z = -299 - r * 15.2; for (const s of [-1, 1]) for (let c = 0; c < (s < 0 ? 4 : 4); c++) { const x = lane(z) + s * (3.4 + 8 + c * 16.2 + (c > 1 ? 4 : 0)); if (x < 34 || x > 163) continue; house(x + rnd() * 0.4, z, 15.4, 14.2, -s); } }
      for (let i = 0; i < 26; i++) { const z = -292 - rnd() * 138; man(lane(z) + (rnd() - 0.5) * 4.2, ground(lane(z), z) + 0.4, z, rnd() < 0.5 ? rnd() * 0.6 : PI + rnd() * 0.6); } for (let i = 0; i < 9; i++) { const z = -300 - i * 15.2; lamp(lane(z) + 2.9, z + 7.2, 4, ground(lane(z), z) + 0.3); }
      for (let i = 0; i < 3; i++) { const z = -307 - i * 30.4; plain('#6d6a66').box(lane(z) - 3, ground(lane(z), z), z + 7.4, 0.3, 8.5, 0.3); }
    }

    /* 을지로 골목 */
    {
      const Z = -97, x0 = 37, x1 = 128; k.ink('#55534f', M.stone, 0.4).box((x0 + x1) / 2, 0, Z, x1 - x0, 0.12, 50); let x = x0 + 5; const fronts = []; while (x < x1 - 4) { const w = 7 + rnd() * 4; for (const s of [-1, 1]) { const d = 15 + rnd() * 2; T.low(x + w / 2, Z + s * (4.4 + d / 2), w - 0.5, d, 0, true); fronts.push([x + w / 2, s, w]); } x += w; }
      for (const [a, s, w] of fronts) { const z = Z + s * 4.3, f = s < 0 ? 0 : PI; k.ink('#ffcf8a', M.light, 0, 30, 0).box(a, 0.2, z + s * 0.05, w - 1.4, 2.5, 0.12); T.sign(a, 2.9, z - s * 0.2, f, w - 1.2, 1.15); plain('#3a3a3a').box(a - w * 0.18, 0.1, z - s * 0.06, 0.14, 2.7, 0.1).box(a + w * 0.18, 0.1, z - s * 0.06, 0.14, 2.7, 0.1);
        if (rnd() < 0.75) { const q = z - s * 0.9; T.sign(a + w * 0.38, 4.6, q, PI / 2, 1.3, 3.2); T.sign(a + w * 0.38, 4.6, q, -PI / 2, 1.3, 3.2); plain('#444').box(a + w * 0.38, 7, z - s * 0.4, 0.1, 0.1, 1); } if (rnd() < 0.5) T.sign(a - w * 0.1, 6.4, z - s * 0.2, f, w * 0.6, 1.2);
        // 차양
        if (rnd() < 0.7) { k.ink(pick(['#c8402f', '#2f6fb0', '#2f8a5a', '#d9962c', '#e6e0d2']), M.tarp, rnd()); const y = 2.85; k.quad([a - w / 2 + 0.6, y - 0.35, z - s * 1.9], [a + w / 2 - 0.6, y - 0.35, z - s * 1.9], [a + w / 2 - 0.6, y + 0.1, z], [a - w / 2 + 0.6, y + 0.1, z]); } for (let i = 0; i < 2; i++) { plain('#c5c8c9').box(a + (rnd() - 0.5) * w * 0.6, 4 + rnd() * 5, z - s * 0.25, 0.9, 0.7, 0.45); } }
      // 노가리 골목의 탁자
      for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, a = x0 + 7 + (i >> 1) * 4.9 + rnd() * 0.8, z = Z + s * (2.35 + rnd() * 0.35); if (a > x1 - 4) continue; plain('#cfd2d4').cyl(a, 0.1, z, 0.06, 0.72, 6).cyl(a, 0.8, z, 0.62, 0.05, 14); for (let j = 0; j < 4; j++) { const t = j / 4 * TAU + rnd(), sx = a + sin(t) * 1.05, sz = z + cos(t) * 1.05; plain(pick(['#d8362a', '#d8362a', '#2f63b8', '#2f63b8', '#1f8a58'])).cyl(sx, 0.1, sz, 0.24, 0.44, 8, 0.19); if (rnd() < 0.8) man(sx, 0.2, sz, t + PI, 1); } k.ink('#ffb63c', M.light, 0, 12, 0); for (let j = 0; j < 3; j++) k.cyl(a + (rnd() - 0.5) * 0.7, 0.85, z + (rnd() - 0.5) * 0.7, 0.07, 0.24, 7); plain('#e9e6de').cyl(a + 0.1, 0.85, z - 0.1, 0.17, 0.03, 8); }
      // 머리 위 전구 줄과 전깃줄
      for (let i = 0; i < 15; i++) { const a = x0 + 6 + i * 5.7, sag = (t) => 5.6 - 0.9 * 4 * t * (1 - t), P = (t) => [a + (t - 0.5) * 3 * (i % 2 ? 1 : -1), sag(t), Z + (t - 0.5) * 8.6]; plain('#26282a'); for (let j = 0; j < 8; j++) k.bar(P(j / 8), P((j + 1) / 8), 0.035); k.ink('#ffcf86', M.light, 0, 120, 0); for (let j = 1; j < 8; j++) { const p = P(j / 8); k.ball(p[0], p[1] - 0.14, p[2], 0.11, 0.13, 6, 4); } }
      for (let i = 0; i < 4; i++) { const a = x0 + 12 + i * 23; plain('#77736d').box(a, 0, Z - 4, 0.3, 9.4, 0.3).box(a, 8.4, Z - 4, 0.14, 0.14, 2); plain('#5e6367').cyl(a + 0.4, 6.6, Z - 4, 0.3, 1, 8); plain('#1f2022'); for (let j = 0; j < 4 && i < 3; j++) for (let q = 0; q < 6; q++) { const f = (t) => [a + 23 * t, 8.5 - j * 0.35 - 2.6 * t * (1 - t), Z - 4.6 + j * 0.4]; k.bar(f(q / 6), f((q + 1) / 6), 0.04); } }
      for (let i = 0; i < 40; i++) man(x0 + 5 + rnd() * 84, 0.12, Z + (rnd() - 0.5) * 2, rnd() < 0.5 ? PI / 2 : -PI / 2);
    }

    /* 반포대교의 물줄기: 다리 양옆에서 나옵니다 */
    const jets = new window.MiniKit.Kit(4096);
    { const X = 230, zr = river(X), w = 22; for (const s of [-1, 1]) for (let j = 0; j < 3; j++) { const n = phone ? 60 : 110, g = []; for (let i = 0; i <= 14; i++) { const t = i / 14, d = (10 + j * 3.2) * t, y = 7.2 + (2.2 + j * 1.3) * t - (17.8 + j * 0.8) * t * t * 0.78, row = []; for (let q = 0; q <= n; q++) { const z = mix(zr - HALF + 10, zr + HALF - 10, q / n), e = 1 + 0.12 * sin(z * 0.5 + j); row.push([X + s * (w / 2 + 0.4 + d * e), max(y, WATER), z]); } g.push(row); } jets.ink('#ffffff', 0, 0).sheet(g, (i, q) => [mix(-HALF, HALF, q / n) + j * 17, i / 14]); } }

    /* 한강공원: 풀밭, 돗자리, 천막, 연, 자전거길 */
    {
      const G = (x, z) => ground(x, z), Z = (x, e) => river(x) + HALF + e; const g = []; for (let i = 0; i <= 8; i++) g.push(Array.from({ length: 41 }, (_, j) => { const x = 60 + j * 3.7, z = Z(x, 41 - i * 3.1); return [x, max(G(x, z), 0) + 0.12, z]; })); k.ink('#7c8c58', M.lawn).sheet(g, (i, j) => [j * 3.7, i * 3.1]);
      const steps = []; for (let i = 0; i < 5; i++) steps.push(i); k.ink('#b5afa2', M.stone, 0.4); for (let j = 0; j < 38; j++) { const x = 64 + j * 3.9, yaw = -Math.atan2(river(x + 2) - river(x - 2), 4); for (const i of steps) k.box(x, -4, Z(x, 0.6 + i * 1.1), 4, 1.6 + i * 0.68 + 1, 1.14, yaw); }
      const tent = (x, z, c, yaw) => { const y = G(x, z) + 0.12, s = 1.25, q = 6; k.ink(c, M.tarp, 0.5); const r = []; for (let i = 0; i <= q; i++) { const a = PI * i / q; r.push([-1, 1].map((e) => [x + (cos(a) * s) * cos(yaw) + e * 1.3 * sin(yaw), y + sin(a) * 1.35, z - cos(a) * s * sin(yaw) + e * 1.3 * cos(yaw)])); } k.sheet(r, (i, j) => [j * 2.6, 2]); const e = -1.3, o = [x + e * sin(yaw), y, z + e * cos(yaw)]; k.ink('#3b3f45', M.tarp, 0.5); for (let i = 0; i < q; i++) k.face([o[0], y, o[2]], r[i][0], r[i + 1][0]); };
      const spots = []; for (let i = 0; i < 400 && spots.length < 58; i++) { const x = 72 + rnd() * 128, z = Z(x, 19 + rnd() * 20); if (spots.every(([a, b]) => hypot(a - x, b - z) > 4.6)) spots.push([x, z]); }
      spots.forEach(([x, z], i) => { const y = G(x, z) + 0.14, yaw = rnd() * TAU; if (i % 3 === 0) tent(x, z, pick(['#e2683c', '#3f86c4', '#e0b23b', '#5a9e6a', '#d8d3c6', '#8b6fb8']), yaw); else { k.ink(pick(['#c94b40', '#e9e2d2', '#4a7fb0', '#d9a441', '#7a9c5e', '#dd8fa0']), M.plain, rnd()).box(x, y, z, 2.4, 0.05, 1.9, yaw); plain('#e8e3d6').box(x + 0.2, y + 0.05, z + 0.1, 0.5, 0.12, 0.4, yaw); plain('#d8362a').cyl(x - 0.3, y + 0.05, z + 0.2, 0.1, 0.24, 7); } for (let j = 0; j < 2 + rnd() * 2; j++) { const t = rnd() * TAU, r = i % 3 ? 0.7 : 2.1; man(x + sin(t) * r, y, z + cos(t) * r, rnd() * TAU, 1); } });
      for (let i = 0; i < 26; i++) { const x = 64 + rnd() * 138; man(x, G(x, Z(x, 12)) + 0.1, Z(x, 11 + rnd() * 6), rnd() < 0.5 ? PI / 2 : -PI / 2); } for (let i = 0; i < 24; i++) { const x = 66 + rnd() * 140, q = 1 + floor(rnd() * 4); man(x, -1.4 + q * 0.68, Z(x, 0.7 + q * 1.1), PI, 1); }
      for (let i = 0; i < 12; i++) { const x = 66 + i * 12; lamp(x, Z(x, 9.6), 4.2, G(x, Z(x, 9.6))); } for (let i = 0; i < 22; i++) { const x = 64 + rnd() * 140; out.tree(x, Z(x, 39 + rnd() * 3), 6 + rnd() * 3, rnd() < 0.5 ? 2 : 1); } for (let i = 0; i < 5; i++) { const x = 82 + i * 21; out.tree(x, Z(x, 20 + rnd() * 14), 5.5 + rnd() * 2, 1); }
      // 연
      for (let i = 0; i < 7; i++) { const x = 88 + i * 16, z = Z(x, 24 + rnd() * 8), p = [x - 12 - rnd() * 8, 15 + rnd() * 14, z - 16 - rnd() * 10], y = G(x, z) + 1.4, s = 1.5; plain('#d8d4ca'); k.bar([x, y, z], p, 0.03); k.ink(pick(['#e0483a', '#f0b429', '#3a86c8', '#2a9d6f']), M.tarp, 0.4).quad([p[0], p[1] - s, p[2]], [p[0] - 0.4, p[1] + 0.2, p[2] - s * 0.75], [p[0], p[1] + s * 0.8, p[2]], [p[0] + 0.4, p[1] + 0.2, p[2] + s * 0.75]); for (let j = 0; j < 4; j++) k.bar([p[0], p[1] - s - j * 0.6, p[2] + sin(j) * 0.2], [p[0], p[1] - s - j * 0.6 - 0.6, p[2] + sin(j + 1) * 0.2], 0.12); man(x, y - 1.3, z, PI); }
      // 푸드트럭과 편의점
      for (let i = 0; i < 4; i++) { const x = 92 + i * 27, z = Z(x, 41), y = G(x, z), c = pick(['#e8e1d0', '#e06a43', '#3f8f8a', '#f0c24a']); plain(c, 0.3).box(x, y + 0.7, z, 5, 2.3, 2.2).box(x + 3.1, y + 0.7, z, 1.3, 1.5, 2.1); plain('#222').box(x - 1.6, y, z, 0.8, 0.8, 2.3).box(x + 2.8, y, z, 0.8, 0.8, 2.2); k.ink('#ffd79a', M.light, 0, 60, 0).box(x - 0.4, y + 1.5, z - 1.12, 2.8, 1.1, 0.06); k.ink(c, M.tarp, 0.4).quad([x + 1.2, y + 2.6, z - 1.1], [x - 2, y + 2.6, z - 1.1], [x - 2, y + 2.9, z - 2.4], [x + 1.2, y + 2.9, z - 2.4]); for (let j = 0; j < 4; j++) man(x - 1 + j * 0.7, y + 0.1, z - 2.4 - rnd() * 1.6, 0); }
    }

    /* 남산: 전망대 마당, 봉수대, 성벽, 케이블카 */
    {
      const X = 40, Z = 60, y = ground(X, Z); k.ink('#a9a294', M.stone, 0.4).cyl(X, y - 7, Z, 25, 7.5, 32); plain('#8a857b'); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; k.box(X + sin(a) * 24.4, y + 0.5, Z + cos(a) * 24.4, 0.2, 1.2, 0.2); k.box(X + sin(a + 0.078) * 24.4, y + 1.5, Z + cos(a + 0.078) * 24.4, 3.9, 0.14, 0.14, a + 0.078); }
      for (let i = 0; i < 5; i++) { plain('#9b9484').lathe(X - 17 + i * 0.4, y + 0.5, Z + 10 - i * 4.4, [[1.5, 0], [1.2, 1.6], [0.7, 2.6], [0.7, 3.2]], 10); } hall(k, X + 15, y + 0.7, Z + 8, 7, 7, 1, 0.72); for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = 18 + rnd() * 5.6; man(X + sin(a) * r, y + 0.55, Z + cos(a) * r); } for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; lamp(X + sin(a) * 23, Z + cos(a) * 23, 3.4, y + 0.5); }
      let p = null; k.ink('#b0a894', M.stone, 0.5); for (let i = 0; i < 26; i++) { const t = i / 25, x = mix(X + 26, 152, t), z = mix(Z + 4, 118, t) + sin(t * 6) * 9, c = [x, ground(x, z) + 2.4, z]; if (p) k.bar(p, c, 1.2, 4.6); p = c; }
      const A = [X - 22, y + 5, Z - 14], B = [-58, ground(-58, -8) + 7, -8]; out.cable = [A, B]; plain('#c9c4b8').box(A[0], y - 3, A[2], 8, 8, 7).box(B[0], ground(-58, -8) - 1, B[2], 9, 8, 8); plain('#2b2d2f'); for (const e of [-1.4, 1.4]) for (let i = 0; i < 12; i++) { const f = (t) => [mix(A[0], B[0], t) + e * 0.6, mix(A[1], B[1], t) - 5 * 4 * t * (1 - t) * 0.3 + 3, mix(A[2], B[2], t) + e]; k.bar(f(i / 12), f((i + 1) / 12), 0.12); }
    }
    LIST.forEach((p) => { out.pins[p.id] = p.pin; }); out.jets = jets.done();
  }
  return { LIST, build };
})();
