// 씨앗값 하나로 정해지는 바다. 같은 값이면 언제나 같은 풍경입니다.
(() => {
  'use strict';
  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const LANDMARKS = { lighthouse: '등대가 있는 섬', windmill: '풍차가 도는 섬', pavilion: '팔각정이 있는 섬', tree: '큰 나무가 선 섬', ruins: '돌기둥이 남은 섬' };
  // 잎의 빛깔: 푸른 잎은 그림 그대로 두고, 나머지는 이 색으로 물들입니다
  const LEAF = { green: null, blossom: [0.93, 0.52, 0.64], autumn: [0.72, 0.24, 0.06], gold: [0.86, 0.55, 0.09] };
  // r() 을 부르는 차례를 바꾸면 전에 공유한 주소의 풍경이 달라집니다. 새 값은 맨 뒤에만 더합니다. 쓰지 않는 차례는 skip 으로 넘깁니다
  function plan(seed) {
    const r = rng(seed), pick = (a) => a[Math.floor(r() * a.length)], range = (a, b) => a + (b - a) * r(), skip = (n) => { while (n--) r(); };
    const w = { seed, landmark: pick(['lighthouse', 'lighthouse', 'windmill', 'pavilion', 'tree', 'ruins']), mirror: r() < 0.5 ? -1 : 1, dx: range(-6, 5), dz: range(-12, 6) };
    skip(10); w.mood = pick(['green', 'green', 'blossom', 'autumn', 'gold']); skip(6); w.leaf = LEAF[w.mood];
    w.water = pick([[1, 1, 1], [0.8, 1.12, 0.98], [0.9, 0.94, 1.16], [1.05, 1.02, 0.9]]); w.dusk = pick([[1, 1, 1], [1.06, 0.93, 1.12], [1.05, 1.06, 0.86], [0.92, 0.96, 1.2], [1.08, 0.9, 0.95]]);
    w.far = Array.from({ length: 1 + Math.floor(r() * 4) }, () => { const f = { kind: pick(['hills', 'hills', 'pillars', 'mesa', 'cone']) }; skip(2); f.at = r(); f.z = range(-740, -1000); f.s = range(0.85, 1.25); return f; });
    w.sails = pick([1, 1, 2, 3]); w.fishing = r() < 0.75; w.balloons = r() < 0.3 ? 2 + Math.floor(r() * 3) : 0; w.lanterns = r() < 0.4; w.aurora = r() < 0.28 ? range(0.6, 1) : 0; w.shift = range(0, 400); w.label = `${LANDMARKS[w.landmark]}과 돛단배가 보이는 잔잔한 바다`;
    w.warm = r() < 0.55; w.other = r() < 0.5;
    return w;
  }
  // 그달의 평균 기온을 위도로 어림합니다. 추운 철에 야자수 섬이 나오지 않게 하는 데만 씁니다
  const season = (ms, lat) => { const a = Math.abs(lat), day = (ms / 864e5) % 365.25, k = Math.cos((day - 24) / 365.25 * 2 * Math.PI) * (lat < 0 ? -1 : 1); return 28 - 0.0088 * a * a - k * Math.min(15, a * 0.36); };
  window.SeaPlan = { plan, season, rng };
})();
