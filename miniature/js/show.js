// 첫 장면 "서울 630년", 불꽃놀이, 새해 초읽기
window.MiniShow = (() => {
  'use strict';
  const { sin, cos, tan, abs, atan2, min, max, PI, random, round, floor, hypot } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, soft = (t) => 1 - (1 - clamp(t)) ** 3;
  const river = (x) => 215 + 46 * sin(x / 250 + 0.9), UP = 1.15, LONG = 12.8;
  // 솟아날 때 이름을 띄울 곳: 해, 이름, 자리
  const MARKS = [[1395, '경복궁', -150, 34, -358], [1398, '숭례문', -150, 26, -52], [1925, '서울역', -231, 26, 8], [1971, '남산타워', 40, 204, 60], [1975, '국회의사당', -458, 44, 352], [1982, '반포대교', 230, 20, 262], [1985, '63빌딩', -338, 134, 350], [1988, '무역센터', 296, 156, 446], [2014, 'DDP', 330, 28, -97], [2017, '롯데월드타워', 386, 250, 452]];
  const INK = { gold: [1, 0.62, 0.22], red: [1, 0.16, 0.10], rose: [1, 0.22, 0.46], blue: [0.20, 0.42, 1], sky: [0.35, 0.80, 1], green: [0.22, 1, 0.42], white: [1, 0.94, 0.84], violet: [0.62, 0.30, 1], amber: [1, 0.44, 0.10] }, PAIR = [['red', 'gold'], ['blue', 'white'], ['green', 'gold'], ['violet', 'rose'], ['gold', 'white'], ['sky', 'violet'], ['rose', 'white'], ['amber', 'red'], ['white', 'blue']];

  function create({ phone }) {
    let open = null, fire = [], plan = [], now = 0, until = 0; const MOST = phone ? 20 : 48, pick = (a) => a[floor(random() * a.length)];
    // 터지는 때는 솟아오르는 동안(UP)만큼 뒤입니다
    const burst = (x, y, z, r, kind = pick([0, 0, 1, 2, 3, 4]), ink = pick(PAIR), late = 0) => { fire.push({ x, y, z, r, t: now + UP + late, kind, c1: INK[ink[0]], c2: INK[ink[1]] }); if (fire.length > MOST) fire.shift(); };
    // spot(u, v) 는 옆으로 u(-1..1), 위로 v(0..1) 인 자리와 크기를 줍니다
    let where = null; const at = (t, u, v, s, kind, ink) => plan.push({ at: now + t, spot: where, u, v, s, kind, ink: PAIR[ink] }), gap = phone ? 1.7 : 1;
    /* 한 판: 한 발씩, 둘씩, 금빛 버들, 그리고 한꺼번에 */
    const party = (spot) => {
      plan = []; where = spot; [0, 0.45, -0.45, 0.8, -0.8].forEach((u, i) => at(0.1 + i * 0.95, u, 0.45 + (i % 2) * 0.3, 1.05, i % 2, i)); for (let i = 0; i < 4; i++) { const t = 5.4 + i * 1.25; at(t, -0.7 + i * 0.12, 0.35, 0.72, 2, 6 - i); at(t + 0.12, 0.7 - i * 0.12, 0.35, 0.72, 2, 6 - i); at(t + 0.55, (i % 2 ? 1 : -1) * 0.2, 0.82, 0.95, 4, 4); }
      for (let i = 0; i < 5; i++) { at(11 + i * 0.16, -0.9 + i * 0.45, 0.62 + (i % 2) * 0.16, 1.05, 3, 4); at(13.4 + i * 0.13, 0.9 - i * 0.45, 0.42, 0.62, 4, i); }
      const n = phone ? 16 : 30, g = 0.14 * gap; for (let i = 0; i < n; i++) at(15.4 + i * g, sin(i * 2.4) * 0.95, 0.2 + ((i * 0.618) % 1) * 0.7, 0.55 + ((i * 0.37) % 1) * 0.4, i % 5, i % 9);
      const e = 15.8 + n * g; for (let i = 0; i < 7; i++) at(e + (i % 2) * 0.25, -0.96 + i * 0.32, 0.72, 1.35, 3, 4); until = now + e + 5;
    };
    /* 새해 자정: 가운데에서 번지는 금빛 한 줄, 마주 보는 짝, 좌우로 오가는 물결, 점점 빨라지는 연발, 하늘을 덮는 버들 */
    const midnight = (spot) => {
      plan = []; where = spot; for (let i = -4; i <= 4; i++) if (!phone || i % 2 === 0) at(abs(i) * 0.10, i / 4.1, 0.86 - abs(i) * 0.07, 1.3, 3, 4);
      for (let i = 0; i < 5; i++) { const t = 2.7 + i * 1.5, u = 0.28 + (i % 3) * 0.27; at(t, -u, 0.42 + (i % 2) * 0.34, 1.12, i % 2, i + 1); at(t + 0.06, u, 0.42 + (i % 2) * 0.34, 1.12, i % 2, i + 1); at(t + 0.7, 0, 0.86, 1.2, i % 2 ? 2 : 1, (i * 2) % 9); if (!phone) { at(t + 0.35, -0.95, 0.22, 0.6, 4, 4); at(t + 0.4, 0.95, 0.22, 0.6, 4, 4); } }
      for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) if (!phone || i % 2 === 0) at(10.8 + r * 1.9 + i * 0.13, (r % 2 ? 1 : -1) * (i / 4 - 1), 0.30 + r * 0.14 + sin(i * 0.8) * 0.08, 0.66, [0, 4, 2, 1][r], [6, 4, 5, 0][r]);
      const n = phone ? 60 : 150; let t = 19; for (let i = 0; i < n; i++) { at(t, sin(i * 2.4) * 0.98, 0.12 + ((i * 0.618) % 1) * 0.84, 0.62 + ((i * 0.37) % 1) * 0.55, i % 5, i % 9); t += gap * mix(0.27, 0.075, i / n); }
      for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) if (!phone || (i + r) % 2 === 0) at(t + 0.5 + r * 0.8 + abs(i - 4) * 0.07, i / 4 - 1, 0.90 - r * 0.22, 1.45 - r * 0.15, 3, r === 1 ? 8 : 4); until = now + t + 7.5;
    };
    return {
      MARKS, burst, party, midnight, UP, stop() { plan = []; until = 0; }, get busy() { return now < until; }, get fire() { return fire; },
      step(s) { now = s.t; for (let i = plan.length - 1; i >= 0; i--) if (plan[i].at <= now) { const { spot, u, v, s: k, kind, ink } = plan.splice(i, 1)[0], [x, y, z, r] = spot(u, v); burst(x, y, z, r * k * (0.92 + random() * 0.16), kind, ink); } fire = fire.filter((f) => now - f.t < 3.8); if (fire.length) s.fire = fire; },
      // 도시 위에서 볼 때: 보는 쪽(az)에서 옆으로 넓게, 큰 글자 앞에서 터집니다
      over: (az, tall) => (u, v) => { const a = az(), p = sin(a), q = cos(a), d = -50 - random() * 190, w = tall() ? 390 : 520; return [q * u * w + p * d, 205 + v * (tall() ? 520 : 270), -p * u * w + q * d, tall() ? 165 : 150]; },
      // 들어가 있을 때: 보고 있는 쪽 하늘에서, 화면 위쪽에 걸리게 터집니다
      ahead: (eye, to, fov, look) => (u, v) => { const x = to[0] - eye[0], z = to[2] - eye[2], l = hypot(x, z) || 1, [yaw, up] = look(), a = atan2(x, z) + yaw, top = atan2(to[1] - eye[1], l) + up + fov * PI / 360, d = 400 + random() * 90, w = u * 175, e = max(top - 0.23 + v * 0.13, 0.13); return [eye[0] + sin(a) * d - cos(a) * w, eye[1] + tan(e) * d, eye[2] + cos(a) * d + sin(a) * w, 58]; },

      /* ---- 첫 장면 ---- */
      get open() { return open; }, begin() { open = { t: 0, fast: 1 }; }, skip() { if (open) open.fast = 9; }, LONG,
      // years 는 [해, 초] 의 표. 지금 몇 년인지와 카메라, 자라는 정도를 돌려줍니다
      play(dt, years) {
        if (!open) return null; open.t += dt * open.fast; const t = open.t; if (t >= LONG) { open = null; return null; } let i = 1; while (i < years.length - 1 && years[i][1] < t) i++; const [a, b] = [years[i - 1], years[i]], year = round(mix(a[0], b[0], clamp((t - a[1]) / (b[1] - a[1]))));
        const turn = (1 - step(0, LONG, t)) * PI * 1.18, near = 1 - step(3.5, LONG - 0.6, t);
        return { t, year, turn, tilt: mix(0, -13, near), zoom: mix(1, 0.80, near), sun: ((x) => x ** 2.6 * (1 + 2.6 * (1 - x)))(clamp(t / (LONG - 0.5))), state: { build: t, rise: soft(t / 1.6), grown: step(3, 11, t), life: step(8.7, 11.2, t), ring: step(10.4, 12.4, t), flood: step(0.7, 2.4, t) }, word: t < 11.6 ? step(0.1, 0.7, t) * (1 - step(11.2, 11.6, t)) : 0, name: step(11.8, 12.6, t), tags: MARKS.filter((m) => { const at = MARKS.time(m[0], years); return t > at - 0.05 && t < at + 1.75; }).map((m) => m[1]) };
      },
    };
  }
  MARKS.time = (y, T) => { let i = 1; while (i < T.length - 1 && T[i][0] < y) i++; const p = T[i - 1], q = T[i]; return mix(p[1], q[1], clamp((y - p[0]) / (q[0] - p[0]))); };
  return { create, MARKS, river };
})();
