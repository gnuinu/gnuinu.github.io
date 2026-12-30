// 사진: 시간을 멈추고, 틀과 흐림을 고른 뒤 같은 장면을 여러 번 겹쳐 그려 한 장으로 만듭니다.
window.MiniPhoto = (() => {
  'use strict';
  const { min, max, round, tan, atan, sqrt, PI } = Math;
  const SHAPES = { full: null, wide: [16, 9], tall: [9, 19.5], square: [1, 1] };
  // 화면에서 틀이 차지하는 크기 (0..1)
  const box = (shape, asp) => { const s = SHAPES[shape], a = s ? s[0] / s[1] : asp; return { a, w: a > asp ? 1 : a / asp, h: a > asp ? asp / a : 1 }; };
  // 틀 안만 꽉 차게 찍도록 화각과 큰 글자의 자리를 옮깁니다
  const crop = (s, b) => ({ ...s, fov: atan(tan(s.fov * PI / 360) * b.h) * 360 / PI, shift: s.shift ? [s.shift[0] / b.w, s.shift[1] / b.h] : undefined, word: [0.5 + (s.word[0] - 0.5) / b.w, 0.5 + (s.word[1] - 0.5) / b.h, s.word[2] / b.w, s.word[3]] });
  async function take({ E, canvas, state, shape, phone, tell }) {
    const asp = canvas.clientWidth / canvas.clientHeight, b = box(shape, asp), most = phone ? 3.6e6 : 8.3e6, long = phone ? 2796 : 3840; let w = b.a >= 1 ? long : long * b.a, h = w / b.a; const k = min(1, sqrt(most / (w * h))); w = round(w * k / 2) * 2; h = round(h * k / 2) * 2;
    const s = crop(state, b), N = phone ? 24 : 36, next = () => new Promise((r) => requestAnimationFrame(r)); E.force([w, h]);
    try { let blob = null; for (let i = 0; i < N; i++) { if (!E.draw({ ...s, keep: N, held: i > 0, moving: false })) return null; if (i === N - 1) blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.94)); tell((i + 1) / N); await next(); } return blob && { blob, w, h }; } finally { E.force(null); }
  }
  return { SHAPES, box, take };
})();
