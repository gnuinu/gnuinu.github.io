// 미리보기의 낮, 노을, 밤을 바꿉니다. 시간을 고르면 그 시간의 풍경으로, 고르지 않으면 지금 시간의 풍경으로 엽니다.
(() => {
  'use strict';
  const TIMES = ['day', 'dusk', 'night'], h = new Date().getHours(), now = h >= 7 && h < 16 ? 'day' : (h >= 16 && h < 19) || (h >= 5 && h < 7) ? 'dusk' : 'night';
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), wide = matchMedia('(min-width: 761px)'), bar = document.getElementById('bar'), t = (s) => window.Lang?.t(s) ?? s;
  // 미니어처의 둘째 칸은 시간마다 다른 곳을 보여 줍니다.
  const PLACE = { day: ['경복궁', 'palace'], dusk: ['한강공원', 'hangang'], night: ['반포대교', 'banpo'] }, HOUR = { day: 11, dusk: 17.3, night: 21 };
  let time = now, chosen = false;
  const link = (to, when) => (!chosen ? to : to.replace(/(#|$)/, `${to.includes('?') ? '&' : '?'}${to.includes('/miniature/') ? `hour=${HOUR[when]}` : `time=${when}`}$1`));
  const tiles = [...document.querySelectorAll('li a')].map((a) => { const img = a.querySelector('img'), name = img.dataset.n;
    return { a, img, name, to: a.getAttribute('href'), still: 'still' in img.dataset, big: !!a.closest('.w6, .w7, .w12') }; }); // 태양, 성운, 은하, 블랙홀은 시간과 상관없이 한 장입니다
  const more = [...document.querySelectorAll('.head a')].map((a) => [a, a.getAttribute('href')]);
  const file = (x, when) => `img/${x.big && wide.matches ? 'l/' : ''}${x.name}${x.still ? '' : `-${when}`}.webp`;
  const name = (x, when) => { if (x.name !== 'place') return; const [word, spot] = PLACE[when]; x.a.querySelector('span').textContent = t(word); x.a.href = link(`../miniature/#${spot}`, when); };
  const picture = async (src) => { const img = new Image(); img.alt = ''; img.src = src; await img.decode().catch(() => {}); return img; };

  // 새 그림을 위에 겹쳐 서서히 바꿉니다. wait 만큼 늦게 시작해 누른 곳에서부터 번져 나갑니다.
  const paint = async (x, wait = 0) => { const src = file(x, time); if (x.src === src) return; x.src = src;
    const next = await picture(src); if (x.src !== src) return;
    if (calm.matches || !x.img.getAttribute('src')) { x.img.src = src; name(x, time); return; }
    setTimeout(() => { if (x.src !== src) return; next.className = 'next'; next.dataset.n = x.name; x.img.after(next); next.offsetWidth; next.className = ''; name(x, time);
      setTimeout(() => { if (next.isConnected) { x.img.remove(); x.img = next; } }, 760); }, wait); };

  // 화면 가까이 온 것부터 받습니다.
  const near = new Set(), of = new Map(tiles.map((x) => [x.a, x]));
  const eye = new IntersectionObserver((es) => es.forEach((e) => { const x = of.get(e.target); if (e.isIntersecting) { near.add(x); paint(x); } else near.delete(x); }), { rootMargin: '500px' });
  tiles.forEach((x) => eye.observe(x.a));
  document.querySelector(`#times input[value=${now}]`).checked = true;
  document.getElementById('times').addEventListener('change', (e) => { time = e.target.value; chosen = true; const b = e.target.parentNode.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    near.forEach((x) => { const r = x.a.getBoundingClientRect(); paint(x, Math.min(700, Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy) * 0.5)); });
    tiles.forEach((x) => { if (x.name === 'place') name(x, time); else x.a.href = link(x.to, time); }); more.forEach(([a, to]) => { a.href = link(to, time); }); });

  // 마우스를 왼쪽에서 오른쪽으로 옮기면 낮, 노을, 밤이 차례로 겹칩니다.
  const ease = (a, b, k) => { const u = Math.min(1, Math.max(0, (k - a) / (b - a))); return u * u * (3 - 2 * u); };
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) tiles.filter((x) => !x.still).forEach((x) => { let day = null, pics, k = 0, to = 0, raf = 0, on = false;
    const step = () => { raf = 0; k += (to - k) * (calm.matches ? 1 : 0.2); if (Math.abs(to - k) < 0.002) k = to; day.style.setProperty('--k', k.toFixed(3)); pics[1].style.opacity = ease(0.2, 0.48, k); pics[2].style.opacity = ease(0.54, 0.82, k);
      name(x, k < 0.34 ? 'day' : k < 0.68 ? 'dusk' : 'night'); if (k !== to && on) raf = requestAnimationFrame(step); };
    const at = (e) => { const r = x.a.getBoundingClientRect(); to = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); };
    x.a.addEventListener('pointerenter', async (e) => { if (e.pointerType !== 'mouse') return; on = true; at(e); k = to;
      if (!day) { pics = await Promise.all(TIMES.map((w) => picture(file(x, w)))); if (!day) { day = document.createElement('div'); day.className = 'day'; day.append(...pics, document.createElement('i')); x.a.append(day); } }
      if (!on) return; step(); day.offsetWidth; x.a.classList.add('skim'); });
    x.a.addEventListener('pointermove', (e) => { if (!on) return; at(e); if (day && !raf) raf = requestAnimationFrame(step); });
    x.a.addEventListener('pointerleave', () => { on = false; x.a.classList.remove('skim'); name(x, time); }); });
  addEventListener('langchange', () => tiles.forEach((x) => name(x, time)));

  // 지금 보고 있는 분류를 줄에 표시합니다.
  const tabs = [...bar.querySelectorAll('nav a')], heads = tabs.map((a) => document.getElementById(a.hash.slice(1))), nav = tabs[0].parentNode; let at = null, due = 0;
  const mark = () => { due = 0; const edge = bar.getBoundingClientRect().bottom + 90, end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4; let i = heads.findLastIndex((e) => e.getBoundingClientRect().top < edge); if (end) i = heads.length - 1;
    const a = tabs[Math.max(0, i)]; if (a === at) return; at?.removeAttribute('aria-current'); at = a; a.setAttribute('aria-current', 'true'); nav.scrollTo({ left: a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2, behavior: calm.matches ? 'auto' : 'smooth' }); };
  addEventListener('scroll', () => { due ||= requestAnimationFrame(mark); }, { passive: true }); addEventListener('resize', mark); mark();
})();
