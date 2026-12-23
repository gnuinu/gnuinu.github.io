// 장면마다 다른 값. 씨앗값을 64로 나눈 나머지가 장소 번호입니다. 맨 뒤에 더하는 것은 괜찮지만 순서를 바꾸면 전에 공유한 주소의 풍경이 달라집니다.
(() => {
  'use strict';
  window.LandPlaces = {
    land: [
      // wood: [나무 간격, 자라는 높이, 견디는 비탈, 빽빽함]  cloud: 바닥, 윗면, 두께, 성김, 짙기, 뭉침
      { id: 'alps', label: '높은 곳에서 내려다본 눈 덮인 산맥과 호수', ground: 0, moonlit: 0.6, eye: 1020, pitch: -0.13, tall: -0.02, lake: 0, wood: [26, 860, 0.62, 0.14], leaf: true, birds: [5, 13, 170, [0.05, 0.045, 0.04]], cloud: { lo: 60, hi: 520, soft: 170, thr: 1.30, den: 0.0042, spread: 2.6 } },
      { id: 'canyon', label: '높은 곳에서 내려다본 붉은 협곡과 강', ground: 1, moonlit: 0.6, eye: 1270, pitch: -0.19, tall: -0.02, lake: -30, wood: [22, 620, 0.80, -0.26], haze: 0.8, birds: [4, 14, 190, [0.05, 0.04, 0.035]], cloud: { lo: 0, hi: 330, soft: 120, thr: 1.85, den: 0.003, spread: 2.2 } },
      { id: 'pillars', label: '구름바다 위로 솟은 돌기둥 봉우리들', ground: 2, moonlit: 0.6, eye: 1010, pitch: -0.12, tall: -0.02, lake: -400, wood: [20, 2600, 0.40, 0.34], leaf: true, haze: 1.25, birds: [7, 11, 150, [0.6, 0.6, 0.58]], cloud: { lo: -60, hi: 430, soft: 190, thr: 0.88, den: 0.0052, spread: 1.1 } },
    ],
    alien: [
      { id: 'float', label: '폭포가 쏟아지는 떠 있는 바위산과 거대한 행성', ground: 3, moonlit: 1, eye: 1080, pitch: -0.045, tall: 0, lake: 0, wood: [24, 2600, 0.46, 0.34], haze: 1.15, glow: 1, motes: [0.25, 0.95, 0.85],
        sky: { zen: [0.80, 1.02, 1.04], mid: [0.90, 1.06, 1.0], hor: [0.95, 1.04, 0.98] }, planet: (w) => ({ dir: [(w.h(1) > 0.5 ? -1 : 1) * (0.24 + 0.1 * w.h(31)), 0.25, -1], size: 0.23 + 0.05 * w.h(32), tint: w.h(33) > 0.5 ? [0.36, 0.60, 0.80] : [0.75, 0.55, 0.42] }),
        isles: { count: 17, near: 1450, far: 11500, hero: 330, r: [95, 330], spread: 0.17, trees: 150, size: [15, 30], crown: 0.46, vines: 130, falls: 3, shapes: [{ depth: 1.7, hill: 0.62 }, { depth: 1.15, hill: 0.40, lean: 0.3 }, { depth: 2.3, hill: 0.75, lean: -0.2 }, { depth: 0.85, hill: 0.34 }] }, birds: [7, 19, 230, [0.05, 0.10, 0.13]],
        cloud: { lo: 0, hi: 420, soft: 190, thr: 1.02, den: 0.0042, spread: 1.7, tint: [0.88, 0.93, 0.92] } },
      { id: 'rings', label: '고리 두른 행성이 뜬 붉은 사막과 떠 있는 바위', ground: 4, moonlit: 1, eye: 1150, pitch: -0.07, tall: 0, lake: -900, wood: [20, 0, 0.99, -1], haze: 1.25, glow: 1, motes: [1, 0.45, 0.15],
        sky: { zen: [1.55, 0.86, 0.72], mid: [1.45, 0.84, 0.62], hor: [1.22, 0.86, 0.62], key: [1.10, 0.92, 0.76], hue: [1.50, 0.93, 0.50], amount: 0.80 }, planet: (w) => ({ dir: [(w.h(1) > 0.5 ? -1 : 1) * 0.27, 0.27, -1], size: 0.13 + 0.03 * w.h(32), tint: [0.86, 0.68, 0.46], ring: true }),
        isles: { count: 19, near: 1700, far: 11500, hero: 260, r: [45, 260], spread: 0.17, trees: 26, size: [22, 46], vines: 0, falls: false, gems: true, shapes: [{ depth: 2.2, hill: 0.55 }, { depth: 1.5, hill: 0.8, lean: 0.5 }, { depth: 2.8, hill: 0.45, lean: -0.4 }] },
        cloud: { lo: 40, hi: 330, soft: 150, thr: 1.42, den: 0.0022, spread: 2.0, tint: [1.0, 0.80, 0.66] } },
      { id: 'dream', label: '분홍 구름바다 위에 떠 있는 섬과 거대한 바위 고리', ground: 5, moonlit: 1, eye: 1120, pitch: -0.06, tall: 0, lake: -2000, wood: [20, 0, 0.99, -1], haze: 0.9, glow: 0.8, motes: [1, 0.7, 0.95],
        sky: { zen: [1.02, 0.86, 1.22], mid: [1.22, 0.92, 1.16], hor: [1.10, 0.92, 1.04] }, planet: (w) => ({ dir: [(w.h(1) > 0.5 ? -1 : 1) * 0.20, 0.13, -1], size: 0.25, tint: [0.92, 0.66, 0.80] }),
        isles: { count: 15, near: 1550, far: 11000, hero: 300, r: [80, 300], spread: 0.14, trees: 150, size: [15, 30], crown: 0.38, vines: 0, falls: 2, hoops: 2, shapes: [{ depth: 1.2, hill: 0.45 }, { depth: 1.8, hill: 0.5, lean: 0.3 }, { depth: 0.8, hill: 0.32 }] }, birds: [6, 18, 240, [0.5, 0.42, 0.52]],
        cloud: { lo: 60, hi: 540, soft: 300, thr: 0.86, den: 0.0060, spread: 1.5, tint: [0.84, 0.70, 0.82] } },
    ],
  };
})();
