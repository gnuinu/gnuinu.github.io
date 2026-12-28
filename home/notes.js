/* 달력에 적기: 날짜를 누르면 그날 할 일이나 기념일을 적습니다. 이 브라우저(gnuinu:notes)에만 남습니다. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id), { read, write, key, at, serial, long, md } = window.gnuinuHome, { t, talk } = window.Lang;
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const FEW = 5, today = () => key(new Date());
  let notes = [], open = '', all = false;
  const load = () => { try { const v = JSON.parse(read('gnuinu:notes')); notes = (Array.isArray(v) ? v : []).filter((n) => n && /^\d{4}-\d\d-\d\d$/.test(n.d) && typeof n.t === 'string'); } catch { notes = []; } };
  const save = () => { if (!write('gnuinu:notes', notes.length ? JSON.stringify(notes) : null)) $('note-out').textContent = t('이 브라우저에는 저장할 수 없습니다'); };
  // 해마다 돌아오는 날은 그해의 날짜로 옮깁니다. 2월 29일은 없는 해에 28일로 봅니다.
  const inYear = (n, y) => { const [, m, d] = n.d.split('-').map(Number); return key(new Date(y, m - 1, Math.min(d, new Date(y, m, 0).getDate()))); };
  const on = (k) => notes.filter((n) => (n.y ? k >= n.d && inYear(n, +k.slice(0, 4)) === k : n.d === k));
  const next = (n) => { const now = today(); if (!n.y) return n.d; const y = +now.slice(0, 4), first = inYear(n, y); if (n.d > now) return n.d; return first >= now ? first : inYear(n, y + 1); };

  function row(n, k) {
    const left = serial(at(k)) - serial(at(today())), years = n.y ? +k.slice(0, 4) - +n.d.slice(0, 4) : 0;
    const bin = el('button', { type: 'button', className: 'bin', ariaLabel: talk('erase', n.t) });
    bin.addEventListener('click', () => { notes.splice(notes.indexOf(n), 1); save(); draw(); ($('notes').querySelector('.bin') || $('days').querySelector(`[data-day="${open || today()}"]`) || $('month')).focus?.(); });
    const small = el('small', {}, `${md(at(k))}${n.y ? `, ${years > 0 ? talk('nth', years) : t('해마다')}` : ''}`);
    return el('li', { className: left === 0 ? 'now' : '' }, el('b', {}, talk('left', left)), el('span', {}, n.t, small), bin);
  }
  function draw() {
    const now = today(), mine = notes.map((n) => [n, next(n)]).sort((a, b) => (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
    const list = [...mine.filter((x) => x[1] >= now), ...mine.filter((x) => x[1] < now).reverse()];
    $('notes').replaceChildren(...(all ? list : list.slice(0, FEW)).map(([n, k]) => row(n, k)));
    $('more-notes').hidden = list.length <= FEW; $('more-notes').textContent = all ? t('접기') : talk('moreNotes', list.length - FEW); $('more-notes').setAttribute('aria-expanded', all);
    const here = on(now); $('today-note').hidden = !here.length; $('today-note').textContent = here.map((n) => n.t).join(', ');
    $('note-tip').hidden = !!list.length || !!open;
    mark();
  }
  function mark() {
    document.querySelectorAll('#days [data-day]').forEach((b) => {
      const k = b.dataset.day, here = on(k);
      b.classList.toggle('noted', here.length > 0); b.setAttribute('aria-expanded', k === open);
      b.setAttribute('aria-label', [long(at(k)), ...here.map((n) => n.t)].join(', '));
    });
  }
  function choose(k) {
    open = k === open ? '' : k;
    $('note').hidden = !open; $('note-out').textContent = '';
    if (open) { $('note-text').setAttribute('aria-label', talk('writeOn', md(at(open)))); $('note-text').placeholder = talk('writeOn', md(at(open))); if (matchMedia('(hover:hover)').matches) $('note-text').focus({ preventScroll: true }); }
    draw();
  }
  $('days').addEventListener('click', (e) => { const b = e.target.closest('[data-day]'); if (b) choose(b.dataset.day); });
  $('note').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('note-text').value.replace(/\s+/g, ' ').trim();
    if (!text) return $('note-text').focus();
    notes.push({ d: open, t: text.slice(0, 40), ...($('note-year').checked ? { y: 1 } : {}) }); save();
    const day = open; $('note-text').value = ''; $('note-year').checked = false; choose(day);
    $('days').querySelector(`[data-day="${day}"]`)?.focus({ preventScroll: true });
  });
  $('note').addEventListener('keydown', (e) => { if (e.key === 'Escape') { const day = open; choose(day); $('days').querySelector(`[data-day="${day}"]`)?.focus(); } });
  $('more-notes').addEventListener('click', () => { all = !all; draw(); });
  addEventListener('calendar', mark); // 달을 넘기면 다시 표시합니다
  addEventListener('newday', draw);
  addEventListener('langchange', () => { if (open) { const k = open; open = ''; choose(k); } else draw(); });
  addEventListener('storage', (e) => { if (e.key === 'gnuinu:notes') { load(); draw(); } });
  load(); draw();
})();
