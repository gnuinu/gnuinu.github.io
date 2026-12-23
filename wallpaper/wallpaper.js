// 미리보기의 낮, 노을, 밤을 바꿉니다. 시간을 고르면 그 시간의 풍경으로, 고르지 않으면 지금 시간의 풍경으로 엽니다.
(() => {
  'use strict';
  const h = new Date().getHours(), now = h >= 7 && h < 16 ? 'day' : (h >= 16 && h < 19) || (h >= 5 && h < 7) ? 'dusk' : 'night';
  const pics = [...document.querySelectorAll('img[data-n]')], links = [...document.querySelectorAll('li a, .head a')].map((a) => [a, a.getAttribute('href')]);
  let time = now;
  const load = (img) => { const still = 'still' in img.dataset, src = `img/${img.dataset.n}${still ? '' : `-${time}`}.webp`; // 태양, 성운, 은하, 블랙홀은 시간과 상관없이 한 장입니다
    if (img.getAttribute('src') === src) return; const next = new Image(); next.src = src; next.decode().catch(() => {}).then(() => { if (still || src.includes(`-${time}.`)) img.src = src; }); };
  // 화면 가까이 온 것부터 받습니다.
  const near = new Set(), eye = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { near.add(e.target); load(e.target); } else near.delete(e.target); }), { rootMargin: '500px' });
  pics.forEach((p) => eye.observe(p));
  document.querySelector(`input[value=${now}]`).checked = true;
  document.getElementById('times').addEventListener('change', (e) => { time = e.target.value; near.forEach(load); links.forEach(([a, to]) => { a.href = to.replace(/(#|$)/, `${to.includes('?') ? '&' : '?'}time=${time}$1`); }); });
})();
