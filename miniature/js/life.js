// 움직이는 것들: 신호를 지키는 차와 버스, 유람선, 순환선, 케이블카. 자리는 열두 수(자리와 방향, 크기와 빛깔씨와 갈래, 남는 넷)로 넘깁니다.
window.MiniLife = (() => {
  'use strict';
  const { mix } = window.MiniKit, { sin, cos, min, max, hypot, floor, PI, atan2, abs, sqrt } = Math;
  function create(city, { phone, rnd }) {
    const { R, WATER, river, ground } = window.MiniSeoul, step = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, LANE = 3.4;
    const ways = city.avenues.map(({ w, pts, mid = 0, bus }, id) => { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { id, w, mid, bus, pts, L, len: L[L.length - 1], stops: [] }; });
    // 큰길이 만나는 곳마다 신호를 둡니다. 남북으로 난 길은 0, 동서로 난 길은 1
    for (const c of city.crossings) for (const [id, turn] of [[c.v, 0], [c.h, 1]]) { const q = ways[id]; let best = [1e9, 0]; q.pts.forEach(([x, z], i) => { const d = hypot(x - c.x, z - c.z); if (d < best[0]) best = [d, q.L[i]]; }); if (best[0] < 16) q.stops.push({ s: best[1], half: (turn ? c.vw : c.hw) / 2 + 5, turn, late: c.late }); }
    const CYCLE = 34, green = (o, t) => { const p = (t + o.late) % CYCLE; return o.turn ? p > CYCLE / 2 + 1.5 && p < CYCLE - 3 : p < CYCLE / 2 - 3; };
    const lines = []; let nc = 0, nb = 0;
    for (const q of ways) { const lanes = max(1, floor((q.w / 2 - q.mid) / LANE - 0.2)); for (const d of [1, -1]) for (let l = 0; l < lanes; l++) { const only = q.bus && l === 0, gap = (phone ? 52 : 33) * (0.8 + rnd() * 0.5) * (only ? 2.1 : 1), n = floor(q.len / gap), cars = []; for (let k = 0; k < n; k++) { const big = only || !q.bus && l === lanes - 1 && rnd() < 0.16; cars.push({ s: (k + rnd() * 0.5) * q.len / n, v: 9, top: 11.5 + l * 0.8 + rnd() * 4, len: big ? 12.5 : 5.6, big, t: rnd(), k: big ? nb++ : nc++, on: 1 }); } lines.push({ q, d, off: q.mid + 1.75 + l * LANE, cars }); } }
    const S3 = [0, 0, 0]; for (const l of lines) for (const c of l.cars) if (!c.big) { c.sort = c.t < 0.13 ? 2 : c.t < 0.45 ? 1 : 0; c.i = S3[c.sort]++; }
    const kinds = [['car', 'car', 3, S3[0]], ['suv', 'suv', 3, S3[1]], ['taxi', 'taxi', 3, S3[2]], ['farCar', 'farCar', 3, nc], ['bus', 'bus', 3, nb], ['boat', 'boat', 0, 3], ['metro', 'metro', 0, 16], ['lift', 'gondola', 0, 1], ['nose', 'nose', 0, 4], ['train', 'train', 0, 12], ['dash', 'dash', 0, 40]], data = {}, count = {}; for (const [n, , , c] of kinds) { data[n] = new Float32Array(c * 12); count[n] = c; }
    const lift = (x, z) => { for (const b of city.bridges) if (abs(x - b.x) < b.w / 2 + 1 && z > b.a - 6 && z < b.b + 6) return b.y * min(1, step(b.a - 6, b.a + 34, z)) * min(1, step(b.b + 6, b.b - 34, z)) + 0.45; return z > -182 && z < -154 ? 0.2 : max(ground(x, z), 0) + 0.06; };
    const spot = (q, s) => { let a = 0, b = q.L.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (q.L[m] > s) b = m; else a = m; } const f = (s - q.L[a]) / (q.L[b] - q.L[a]), p = q.pts[a], r = q.pts[b]; return [mix(p[0], r[0], f), mix(p[1], r[1], f), (r[0] - p[0]) / (q.L[b] - q.L[a]), (r[1] - p[1]) / (q.L[b] - q.L[a])]; };
    // 앞차와의 틈과 빨간 불을 보고 밟거나 멈춥니다
    function drive(t, dt) {
      for (const { q, d, cars } of lines) { const n = cars.length; if (!n) continue; const reds = q.stops.filter((o) => !green(o, t)); for (let i = 0; i < n; i++) { const c = cars[i], e = cars[(i + 1) % n]; let gap = n > 1 ? ((e.s - c.s) % q.len + q.len) % q.len - (e.len + c.len) / 2 : 1e3, dv = c.v - e.v; for (const o of reds) { const at = d > 0 ? o.s : q.len - o.s, g = ((at - o.half - c.s) % q.len + q.len) % q.len - c.len / 2; if (g < gap && g > -1 && g < 90) { gap = g; dv = c.v; } } const want = 2 + max(0, c.v * 1.1 + c.v * dv / 5.5), a = 2.2 * (1 - (c.v / c.top) ** 4 - (want / max(gap, 0.3)) ** 2); c.a = max(a, -9); }
        for (const c of cars) { c.v = max(0, c.v + c.a * dt); c.s = (c.s + c.v * dt) % q.len; c.stop = mix(c.stop || 0, c.a < -0.4 || c.v < 0.6 ? 1 : 0, min(1, dt * 7)); } }
    }
    let clock = null; for (let i = 0; i < 160; i++) drive(i * 0.12, 0.12);
    // near 는 고운 차를 쓸 자리 (없으면 모두 거친 차)
    function step_(s) {
      const t = s.t; if (clock === null) clock = t - 1 / 60; let dt = t - clock; clock = t; if (dt < 0 || dt > 1.5) dt = 0.016; for (let left = dt; left > 0; left -= 0.05) drive(t - left + 20, min(left, 0.05));
      const near = s.detail, n = { car: 0, suv: 0, taxi: 0, farCar: 0, bus: 0 };
      for (const { q, d, off, cars } of lines) for (const c of cars) { const [px, pz, dx0, dz0] = spot(q, d > 0 ? c.s : q.len - c.s), dx = dx0 * d, dz = dz0 * d, x = px - dz * off, z = pz + dx * off; const edge = hypot(x, z); if (edge > R - 5) continue; const y = lift(x, z), z1 = 1 - step(R - 18, R - 5, edge), k = c.big ? 'bus' : near && hypot(x - near[0], z - near[2]) < (phone ? 70 : 130) ? ['car', 'suv', 'taxi'][c.sort] : 'farCar', D = data[k], i = n[k]++ * 12; if (i >= D.length) { n[k]--; continue; } D[i] = x; D[i + 1] = y; D[i + 2] = z; D[i + 3] = atan2(dx, dz); D[i + 4] = D[i + 5] = z1; D[i + 6] = c.sort === 2 ? 0.80 + c.t * 0.35 : c.t; D[i + 7] = c.big ? 1 : 0; D[i + 8] = c.stop; }
      Object.assign(count, n);
      for (let i = 0; i < 3; i++) { const q = (t * (3.2 + i) + i * 430) % 2200, back = q > 1100, x = (back ? 2200 - q : q) - 550, z = river(x) + [18, -30, 42][i], f = (river(x + 2) - river(x - 2)) / 4, e = back ? -1 : 1; data.boat.set([x, WATER + sin(t * 0.8 + i) * 0.12, z, atan2(e, f * e), 1, 1, 0.5, 0, 0, 0, 0, 0], i * 12); }
      for (let i = 0; i < 16; i++) { const a = t * 0.021 + (i % 8) * 0.0299 + (i > 7 ? PI : 0); data.metro.set([sin(a) * (R - 8), -29.6, cos(a) * (R - 8), a + PI / 2, 1, 1, 0.5, 0, 0, 0, 0, 0], i * 12); }
      // 서울역에 들어와 잠시 섰다가 다시 강을 건너 내려가는 기차 두 편
      { const P = city.rail, T = 84, len = (P.length - 1) * 12, at = (d) => { const f = min(P.length - 1.001, max(0, d / 12)), i = floor(f), e = f - i; return [0, 1, 2].map((j) => mix(P[i][j], P[i + 1][j], e)); }; let a = 0, b = 0; for (const s of [-1, 1]) { const p = (t + (s > 0 ? T / 2 : 0)) % T, k = p < 34 ? 1 - (1 - (1 - p / 34) ** 2) : p < 48 ? 0 : ((p - 48) / 36) ** 2, head = 4 + k * (len + 150); for (let i = 0; i < 8; i++) { const d = head + i * 17.3, u = at(d - 1), v = at(d + 1), m = at(d), r = hypot(m[0], m[2]); if (d > len - 4 || r > R - 8) continue; const e = 1 - step(R - 26, R - 8, r), end = i === 0 || i === 7, D = end ? data.nose : data.train, o = (end ? a++ : b++) * 12; D.set([m[0] + s * 2.32, m[1] + 0.3, m[2], atan2(v[0] - u[0], v[2] - u[2]) + (i === 0 ? PI : 0), e, e, 0.5, 0, 0, 0, 0, 0], o); } } count.nose = a; count.train = b; }
      { const L = s.trail || []; count.dash = min(40, L.length); for (let i = 0; i < count.dash; i++) { const [x, y, z, a, k] = L[i]; data.dash.set([x, y, z, a, k, k, 0.5, 0, 0, 0, 0, 0], i * 12); } }
      const [A, B] = city.cable, q = 0.5 - 0.5 * cos(t * 0.05), y = -6 * q * (1 - q) + 3; data.lift.set([mix(A[0], B[0], q), mix(A[1], B[1], q) + y, mix(A[2], B[2], q), atan2(B[0] - A[0], B[2] - A[2]), 1, 1, 0.5, 0, 0, 0, 0, 0]);
    }
    void sqrt; return { kinds, data, count, step: step_, green, CYCLE };
  }
  return { create };
})();
