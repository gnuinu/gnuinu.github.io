/* 큰 창문과 풍경 띠, 게임 줄. PC 는 창문에서 진짜 풍경이 돌아가고, 휴대폰은 띠를 옆으로 넘깁니다. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const { WORLDS, scenes, games } = window.gnuinuItems, { site } = window.gnuinuHome;
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const phone = matchMedia('(max-width:760px)'), calm = matchMedia('(prefers-reduced-motion:reduce)');
  const quiet = () => calm.matches || navigator.connection?.saveData;
  const strip = $('strip'), glass = $('glass');

  /* 처음 풍경은 지금 시간대에 맞는 곳에서 고르고, 다른 화면에 다녀오면 보던 곳을 그대로 둡니다. */
  const hour = new Date().getHours(), part = hour < 5 || hour >= 19 ? 'night' : hour < 8 ? 'dawn' : hour < 16 ? 'day' : 'dusk';
  const kept = () => { try { return sessionStorage.getItem('gnuinu:scene'); } catch { return null; } };
  const keep = (id) => { try { sessionStorage.setItem('gnuinu:scene', id); } catch { /* 없어도 됩니다 */ } };
  const fit = scenes.filter((x) => x.time === part);
  let at = scenes.findIndex((x) => x.id === kept());
  if (at < 0) at = scenes.indexOf(fit[Math.floor(Math.random() * fit.length)]);

  /* 영상은 보일 때만 만들고 끝나면 바로 치웁니다. */
  function play(box, file) {
    if (box.querySelector('video')) return;
    const v = el('video', { muted: true, loop: true, playsInline: true, src: `clips/${file}.mp4`, tabIndex: -1 });
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
    if (box.dataset.start) v.addEventListener('loadedmetadata', () => { v.currentTime = box.dataset.start * v.duration; }, { once: true });
    v.addEventListener('playing', () => v.classList.add('on'), { once: true });
    (box.querySelector('picture') || box.querySelector('img')).after(v);
    v.play().catch(() => {});
  }
  function stop(box) { const v = box.querySelector('video'); if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); } }
  function hover(a, file) {
    let t;
    a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !quiet() && !a.dataset.live) t = setTimeout(() => play(a, file), 80); });
    a.addEventListener('pointerleave', () => { clearTimeout(t); if (!a.dataset.on) stop(a); });
  }
  // 손가락으로 쓰는 화면에서는 충분히 보이는 것만 움직입니다.
  const eye = (root, much) => new IntersectionObserver((es) => es.forEach((e) => {
    const a = e.target;
    if (e.intersectionRatio >= much && !quiet()) { a.dataset.on = 1; play(a, a.dataset.clip); } else { delete a.dataset.on; stop(a); }
  }), { root, threshold: [0, much] });

  /* 풍경 띠 */
  const cards = scenes.map((x, idx) => {
    const near = idx === at || Math.abs(idx - at) <= 4 || idx < 6;
    const a = el('a', { href: x.href }, el('picture', {}, Object.assign(el('source'), { media: '(max-width:760px)', srcset: `clips/${x.id}-p.webp` }), el('img', { src: `clips/${x.id}-w.webp`, alt: '', loading: near ? 'eager' : 'lazy', decoding: 'async', ...(idx === at ? { fetchPriority: 'high' } : {}) })), el('span', {}, el('b', {}, x.title), el('i', {}, x.line)));
    a.dataset.clip = `${x.id}-p`;
    a.addEventListener('click', (e) => {
      keep(x.id);
      if (phone.matches || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault(); show(scenes.indexOf(x));
    });
    hover(a, `${x.id}-w`);
    return a;
  });
  strip.append(...cards.map((a) => el('li', {}, a)));
  const tabs = Object.entries(WORLDS).map(([k, name]) => {
    const b = el('button', { type: 'button' }, name);
    b.addEventListener('click', () => { const i = scenes.findIndex((x) => x.from === k); phone.matches ? slide(i, true) : show(i); });
    return b;
  });
  $('worlds').append(...tabs);
  const slide = (i, smooth) => { const li = cards[i].parentNode; strip.scrollTo({ left: li.offsetLeft - (phone.matches ? (strip.clientWidth - li.offsetWidth) / 2 : strip.clientWidth / 2 - li.offsetWidth / 2), behavior: smooth && !calm.matches ? 'smooth' : 'auto' }); };
  function mark(i) {
    at = i;
    const k = Object.keys(WORLDS).indexOf(scenes[i].from);
    tabs.forEach((b, n) => { b.setAttribute('aria-pressed', n === k); if (n === k) $('worlds').scrollTo({ left: b.offsetLeft - ($('worlds').clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); });
    cards.forEach((a, n) => (n === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  }

  /* 창문(PC): 그림을 먼저 보이고, 고른 채로 잠깐 머물면 진짜 풍경이 그 위에 떠오릅니다. */
  let wait, told, cur, seenWindow = true;
  const sign = () => { $('place').textContent = Lang.t(cur.title); $('place-line').textContent = Lang.t(cur.line); };
  addEventListener('langchange', () => { sign(); mark(at); if (!phone.matches) slide(at); });
  function show(i, first, as) {
    const x = as || scenes[i = (i + scenes.length) % scenes.length]; cur = x;
    mark(i); if (!phone.matches) { slide(i, !first); if (!first) keep(x.id); }
    sign(); $('enter').href = x.href;
    if (phone.matches) return;
    $('window').classList.add('tell'); clearTimeout(told); told = setTimeout(() => $('window').classList.remove('tell'), 3000);
    clearTimeout(wait);
    glass.querySelectorAll('iframe').forEach((f) => f.remove());
    const img = el('img', { src: `clips/${x.pic || `${x.id}-l`}.webp`, alt: '', loading: 'eager', ...(first ? { fetchPriority: 'high' } : {}) });
    img.decode().catch(() => {}).then(() => { if (cur !== x) return; glass.append(img); img.getBoundingClientRect(); img.className = 'on'; setTimeout(() => { while (glass.firstChild !== img && glass.firstChild) glass.firstChild.remove(); }, 650); });
    if (!quiet()) wait = setTimeout(() => alive(x), first ? 900 : 700);
  }
  function alive(x) {
    if (cur !== x || phone.matches || !seenWindow || document.hidden) return;
    const f = el('iframe', { src: `${x.href.replace('#', '&sky=clear#')}`, title: '', tabIndex: -1 });
    f.setAttribute('aria-hidden', 'true');
    f.addEventListener('load', async () => {
      try {
        const w = f.contentWindow;
        w.document.head.append(Object.assign(w.document.createElement('style'), { textContent: 'body>*:not(#view){visibility:hidden!important}' }));
        for (let n = 0; n < 200 && !w.Sea?.world; n++) await new Promise((r) => setTimeout(r, 60));
        await new Promise((r) => setTimeout(r, 350));
      } catch { /* 그림만 남겨 둡니다 */ return; }
      if (cur === x) f.className = 'on';
    });
    glass.append(f);
  }
  // 창문이 화면 밖에 있는 동안은 풍경을 쉬게 합니다.
  new IntersectionObserver(([e]) => {
    seenWindow = e.isIntersecting;
    const f = glass.querySelector('iframe');
    if (f) f.style.display = seenWindow ? '' : 'none'; else if (seenWindow && !phone.matches && glass.firstChild && !quiet()) { clearTimeout(wait); wait = setTimeout(() => alive(cur), 500); }
  }).observe($('window'));
  // 지금 세계는(daily.js)에서 고르면 그곳의 지금 시간대로 창문을 바꿉니다. 휴대폰은 풍경을 바로 엽니다.
  window.gnuinuStage = { visit(x) { if (phone.matches) return false; show(scenes.findIndex((s) => s.id === x.id), false, x); scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); return true; } };
  $('prev-s').addEventListener('click', () => show(at - 1));
  $('next-s').addEventListener('click', () => show(at + 1));
  $('enter').addEventListener('click', () => keep(scenes[at].id));
  $('window').addEventListener('click', (e) => { if (!e.target.closest('a,button')) $('enter').click(); });

  /* 휴대폰: 가운데 온 풍경만 움직입니다. */
  let near;
  strip.addEventListener('scroll', () => {
    if (!phone.matches) return;
    clearTimeout(near);
    near = setTimeout(() => {
      const mid = strip.scrollLeft + strip.clientWidth / 2, i = cards.reduce((b, a, n) => { const d = Math.abs(a.parentNode.offsetLeft + a.parentNode.offsetWidth / 2 - mid); return d < b[0] ? [d, n] : b; }, [1e9, 0])[1];
      if (i !== at) { mark(i); keep(scenes[i].id); }
    }, 90);
  }, { passive: true });
  const stripEye = eye(null, 0.7);

  /* 게임과 앱 */
  $('games').append(...games.map((x) => {
    const a = el('a', { href: site + x.href }, el('img', { src: `clips/${x.id}-p.webp`, alt: '', width: 576, height: 1024, loading: 'lazy', decoding: 'async' }), el('b', {}, x.title));
    a.dataset.clip = `${x.id}-p`; hover(a, a.dataset.clip);
    return el('li', {}, a);
  }));
  const tiles = [...document.querySelectorAll('.apps a')];
  tiles.forEach((a) => { a.dataset.clip += '-w'; hover(a, a.dataset.clip); });

  /* 미니어처 서울: 지금 시간대의 그림을 걸고, 올리면 그 시각부터 하루가 돌아갑니다. 옆의 이름을 가리키면 그곳을 보여 줍니다. */
  const mini = $('mini-pic'), look = (id) => el('img', { src: `clips/miniature-${id}.webp`, alt: '', width: 1280, height: 800, decoding: 'async' });
  mini.prepend(Object.assign(look(part), { loading: 'lazy' })); mini.dataset.start = { dawn: 6.7, day: 12, dusk: 17.3, night: 21 }[part] / 24;
  tiles.push(mini); hover(mini, mini.dataset.clip);

  /* PC 에서는 그림 위에 진짜 모형을 띄웁니다. 보일 때만 돌고, 느리거나 그릴 수 없으면 그림과 영상으로 돌아갑니다. */
  const mouse = matchMedia('(hover:hover) and (pointer:fine)'), idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
  let room = null, tired = false, inView = false, going, turning;
  const home = () => (mini.dataset.live ? room.contentWindow.MiniHome : null);
  const clear = () => { delete mini.dataset.live; room?.remove(); room = null; };
  function build() {
    if (room || tired || !inView || phone.matches || !mouse.matches || quiet()) return;
    const f = room = el('iframe', { src: `../miniature/?embed&lang=${Lang.id}`, title: '', tabIndex: -1 }); f.setAttribute('aria-hidden', 'true');
    f.addEventListener('ready', () => { if (room !== f) return; mini.dataset.live = 1; f.className = 'on'; setTimeout(() => stop(mini), 800); home().rest(!inView); if (mini.matches(':hover')) home().turn(true); });
    f.addEventListener('giveup', () => { tired = true; if (room === f) setTimeout(clear); });
    mini.append(f);
  }
  new IntersectionObserver(([e]) => { inView = e.isIntersecting; home()?.rest(!inView); if (inView) idle(build); }, { threshold: 0.1 }).observe(mini);
  addEventListener('langchange', () => { if (room) { clear(); build(); } });
  phone.addEventListener('change', () => { if (phone.matches) clear(); else build(); });
  mini.addEventListener('pointerenter', () => { clearTimeout(going); turning = setTimeout(() => home()?.turn(true), 80); });
  mini.addEventListener('pointerleave', () => { clearTimeout(turning); home()?.turn(false); home()?.visit(null); }); // 장소를 보다가 그림으로 건너오면 그대로 둘러볼 수 있습니다

  document.querySelectorAll('#spots a').forEach((a) => {
    const id = a.dataset.spot; let pic;
    const on = () => { clearTimeout(going); if (home()) { going = setTimeout(() => home()?.visit(id), 180); return; } if (!pic) { pic = look(id); pic.className = 'spot'; mini.append(pic); pic.getBoundingClientRect(); } pic.classList.add('on'); };
    const off = () => { clearTimeout(going); pic?.classList.remove('on'); going = setTimeout(() => home()?.visit(null), 250); };
    a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') on(); }); a.addEventListener('pointerleave', off);
    a.addEventListener('focus', () => { if (a.matches(':focus-visible')) on(); }); a.addEventListener('blur', off);
  });
  /* 들를 곳의 시각은 오늘 해가 뜨고 지는 때를 따라갑니다. 모형의 이름표와 같은 계산입니다. */
  const two = (n) => String(n).padStart(2, '0'), Day = window.MiniSky;
  if (Day) document.querySelectorAll('#spots time').forEach((t) => { const m = Math.round(Day.clock(+t.dataset.hour, Day.today()) * 12) * 5; t.textContent = `${two(Math.floor(m / 60))}:${two(m % 60)}`; });
  /* 섣달그믐에는 자정의 불꽃을 알리고, 저녁부터는 남은 시간을 셉니다. 한국 시각입니다. */
  const eve = () => {
    const d = new Date(Date.now() + 324e5), last = d.getUTCMonth() === 11 && d.getUTCDate() === 31, first = d.getUTCMonth() === 0 && d.getUTCDate() === 1, line = $('mini-line'); if (!last && !first) return false;
    const s = 86400 - (d.getTime() / 1000 % 86400 | 0), left = `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
    line.textContent = Lang.t(first ? '새해 복 많이 받으세요. 불꽃은 언제든 다시 올릴 수 있습니다.' : d.getUTCHours() < 18 ? '오늘 밤 자정, 이 도시 위로 불꽃이 오릅니다.' : '자정에 불꽃이 오릅니다. 새해까지 {t}').replace('{t}', left); line.className = 'eve'; return last;
  };
  if (eve()) setTimeout(() => setInterval(eve, 1000), 1000 - Date.now() % 1000);
  addEventListener('langchange', eve);
  const tileEye = eye(null, 0.85);

  function lay() {
    stripEye.disconnect(); tileEye.disconnect();
    [...cards, ...tiles, ...document.querySelectorAll('#games a')].forEach((a) => { delete a.dataset.on; stop(a); });
    clearTimeout(wait); glass.replaceChildren();
    show(at, true);
    if (phone.matches) { slide(at); cards.forEach((a) => stripEye.observe(a)); }
    if (matchMedia('(hover:none)').matches) { tiles.forEach((a) => tileEye.observe(a)); document.querySelectorAll('#games a').forEach((a) => tileEye.observe(a)); }
  }
  phone.addEventListener('change', lay);
  document.addEventListener('visibilitychange', () => { document.querySelectorAll('main video').forEach((v) => (document.hidden ? v.pause() : v.play().catch(() => {}))); });
  lay();

  /* 휴대폰의 찾기 단추 */
  $('seek').addEventListener('click', () => { document.body.classList.add('seeking'); $('q').focus(); });
  $('search').addEventListener('focusout', (e) => { if (!$('search').contains(e.relatedTarget)) setTimeout(() => { if (!$('search').contains(document.activeElement)) document.body.classList.remove('seeking'); }, 150); });
})();
