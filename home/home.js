(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const local = ['', 'localhost', '127.0.0.1'].includes(location.hostname);
  const site = local ? 'https://www.gnuinu.com' : '';
  // 저장소가 막힌 브라우저에서도 화면은 그대로 열립니다.
  const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
  const write = (key, value) => { try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value); return true; } catch { return false; } };
  const parse = (key) => { try { return JSON.parse(read(key)); } catch { return null; } };
  const { t, talk } = window.Lang; // 말은 words.js 에 있습니다
  const comma = (n) => n.toLocaleString('ko-KR');
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props);

  if (local) document.querySelectorAll('.apps a[href^="/"]:not([href*="#"]),.foot a').forEach((a) => { a.href = site + a.getAttribute('href'); });

  /* 날짜 */
  const WEEK = '일월화수목금토';
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const at = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const md = (d) => talk('md', d.getMonth() + 1, d.getDate());
  const long = (d) => (Lang.id === 'ko' ? `${md(d)} ${WEEK[d.getDay()]}요일` : d.toLocaleDateString(Lang.locale(), { month: 'long', day: 'numeric', weekday: 'long' }));
  const serial = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const cycle = (d) => (serial(d) + 17) % 60;
  const lunar = (d) => {
    try {
      const f = new Intl.DateTimeFormat('ko-KR-u-ca-dangi', { month: 'numeric', day: 'numeric' });
      if (f.resolvedOptions().calendar !== 'dangi') return '';
      const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
      return talk('lunar', p.month, p.day);
    } catch { return ''; }
  };

  /* 공휴일. 음력 명절과 대체공휴일까지 계산합니다. 임시공휴일과 선거일은 ONCE에 직접 적습니다. */
  const ONCE = { '2023-10-02': '임시공휴일', '2024-04-10': '국회의원 선거', '2024-10-01': '임시공휴일', '2025-01-27': '임시공휴일', '2025-06-03': '대통령 선거', '2026-06-03': '지방선거' };
  const FIXED = [[1, 1, '새해 첫날'], [3, 1, '삼일절', 1], [5, 1, '노동절', 1], [5, 5, '어린이날', 1], [6, 6, '현충일'], [7, 17, '제헌절', 1], [8, 15, '광복절', 1], [10, 3, '개천절', 1], [10, 9, '한글날', 1], [12, 25, '성탄절', 1]];
  const years = {};
  function holidays(y) {
    if (years[y]) return years[y];
    const off = {}, moved = [];
    // 대체공휴일 규정이 지금과 다른 해는 표시하지 않습니다.
    if (y < 2023) return (years[y] = off);
    const add = (d, name, rule) => {
      const k = key(d), day = d.getDay();
      if (rule && (off[k] || day === 0 || (rule === 1 && day === 6))) moved.push([d, name]);
      off[k] = off[k] ? `${off[k]}, ${name}` : name;
    };
    FIXED.forEach(([m, d, name, rule]) => { if (y >= 2026 || (name !== '노동절' && name !== '제헌절')) add(new Date(y, m - 1, d), name, rule); });
    try {
      const f = new Intl.DateTimeFormat('en-u-ca-dangi', { month: 'numeric', day: 'numeric' });
      if (f.resolvedOptions().calendar === 'dangi') {
        for (let d = new Date(y, 0, 1); d.getFullYear() === y; d = new Date(y, d.getMonth(), d.getDate() + 1)) {
          const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value])), feast = { '1/1': '설날', '8/15': '추석' }[`${p.month}/${p.day}`];
          if (`${p.month}/${p.day}` === '4/8') add(d, '부처님오신날', 1);
          if (feast) [-1, 0, 1].forEach((n) => add(new Date(y, d.getMonth(), d.getDate() + n), n ? `${feast} 연휴` : feast, 2));
        }
      }
    } catch { /* 음력을 모르는 브라우저에서는 양력 공휴일만 표시합니다. */ }
    Object.entries(ONCE).forEach(([k, name]) => { if (k.startsWith(`${y}-`)) off[k] = name; });
    moved.sort((a, b) => a[0] - b[0]).forEach(([from, name]) => {
      const d = new Date(from);
      do d.setDate(d.getDate() + 1); while (off[key(d)] || d.getDay() % 6 === 0);
      off[key(d)] = `${name.replace(' 연휴', '')} 대체공휴일`;
    });
    return (years[y] = off);
  }

  let now, shown, soon;
  /* 다음 쉬는 날. 일요일과 겹치는 날은 건너뜁니다. */
  const off_ = (k) => holiday(holidays(at(k).getFullYear())[k]);
  // 공휴일 이름은 한국어로 계산해 두고, 보여 줄 때 바꿉니다.
  const holiday = (ko) => ko.split(', ').map((x) => (x.endsWith(' 대체공휴일') ? talk('instead', t(x.slice(0, -6))) : x.endsWith(' 연휴') ? talk('eve', t(x.slice(0, -3))) : t(x))).join(', ');
  const nextOff = () => { for (let i = 0; i < 400; i++) { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i); if (d.getDay() && holidays(d.getFullYear())[key(d)]) return key(d); } return ''; };
  const until = (k) => talk('until', serial(at(k)) - serial(now));
  function drawCalendar() {
    const y = shown.getFullYear(), m = shown.getMonth(), last = new Date(y, m + 1, 0).getDate();
    $('month').textContent = talk('ym', y, m + 1);
    const off = holidays(y), days = Object.keys(off).filter((k) => at(k).getMonth() === m).sort();
    $('holidays').replaceChildren(...days.map((k) => { const li = el('li', ''); li.append(el('b', talk('day', at(k).getDate())), ` ${holiday(off[k])}${k === soon ? `, ${until(k)}` : ''}`); return li; }));
    $('next-off').textContent = soon && !days.includes(soon) ? talk('nextOff', until(soon), off_(soon)) : '';
    const cells = [...Array(shown.getDay()).fill(0), ...Array.from({ length: last }, (_, i) => i + 1)];
    while (cells.length % 7) cells.push(0);
    $('days').replaceChildren(...Array.from({ length: cells.length / 7 }, (_, w) => {
      const tr = el('tr', '');
      cells.slice(w * 7, w * 7 + 7).forEach((n) => {
        const td = el('td', '');
        if (n) td.append(el('button', n, { type: 'button' })), td.firstChild.dataset.day = key(new Date(y, m, n));
        if (n && off[key(new Date(y, m, n))]) td.className = 'off';
        if (n && key(new Date(y, m, n)) === key(now)) td.setAttribute('aria-current', 'date');
        tr.append(td);
      });
      return tr;
    }));
    dispatchEvent(new Event('calendar')); // notes.js 가 적어 둔 날에 점을 찍습니다
  }
  const turn = (by) => { shown = new Date(shown.getFullYear(), shown.getMonth() + by, 1); drawCalendar(); };
  $('prev-m').addEventListener('click', () => turn(-1));
  $('next-m').addEventListener('click', () => turn(1));

  /* 로또 */
  const data = { draws: [], catalog: [] };
  let draws = data.draws, view = 0, failed = false;
  const drawAgain = () => { if (draws.length) drawRound(); else $('round').textContent = t(failed ? '불러오지 못했습니다. 새로고침해 주세요.' : '불러오는 중'); };
  const color = (n) => ['#fbc72e', '#74c7f0', '#ff8a80', '#b9bfca', '#a9d64f'][Math.min(4, Math.floor((n - 1) / 10))];
  function drawRound() {
    const d = draws[view], day = at(d.date);
    $('round').textContent = talk('round', d.round, day.getFullYear() === new Date().getFullYear() ? 0 : day.getFullYear(), md(day));
    $('balls').replaceChildren(...[...d.numbers, d.bonus].map((n, i) => {
      const li = el('li');
      li.append(el('span', n));
      li.style.background = color(n);
      if (i === 6) li.setAttribute('aria-label', talk('bonus', n));
      return li;
    }));
    $('older').disabled = view === 0;
    $('newer').disabled = view === draws.length - 1;
  }
  $('older').addEventListener('click', () => { view--; drawRound(); });
  $('newer').addEventListener('click', () => { view++; drawRound(); });
  function drawNext() {
    // 추첨은 한국 시각 토요일 저녁 8시 35분입니다.
    const kst = new Date(Date.now() + 9 * 36e5), late = kst.getUTCHours() * 60 + kst.getUTCMinutes() >= 1235;
    const left = kst.getUTCDay() === 6 && late ? 7 : 6 - kst.getUTCDay();
    const day = new Date(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate() + left);
    $('next-draw').textContent = left ? talk('nextDraw', md(day)) : talk('tonight');
  }
  fetch(`${site}/lotto-gak/data/draws.json`).then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => {
    draws = data.draws = d.draws; view = draws.length - 1; drawRound();
  }).catch(() => { failed = true; drawAgain(); });

  /* 빅맥 */
  let price = 5700;
  const won = $('won');
  const burgers = (amount) => {
    const n = amount / price;
    return n >= 1e8 ? talk('many', comma(+(n / 1e8).toFixed(1))) : n >= 100 ? comma(Math.round(n)) : String(+n.toFixed(n < 1 ? 2 : 1));
  };
  /* 결과만큼 햄버거를 쌓습니다. 소수점은 그만큼 베어 문 햄버거로 그립니다. */
  const pile = $('pile'), burger = new Image();
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  let amount = 0, frame = 0;
  function stack(n, still) {
    amount = n;
    cancelAnimationFrame(frame);
    const w = pile.clientWidth, h = pile.clientHeight, ratio = Math.min(3, devicePixelRatio || 1);
    if (!w || !burger.complete || !burger.naturalWidth) return;
    let size = Math.min(h, 72);
    while (size > 9 && Math.ceil(n / Math.floor(w / size)) * size > h) size--;
    const cols = Math.floor(w / size), total = Math.min(n, cols * Math.floor(h / size)), many = Math.ceil(total);
    pile.width = w * ratio; pile.height = h * ratio;
    const g = pile.getContext('2d'), begin = performance.now(), gap = Math.min(70, 420 / Math.max(1, many));
    const paint = (now) => {
      const t = still || calm.matches ? 1e9 : now - begin;
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.clearRect(0, 0, w, h);
      for (let i = 0; i < many; i++) {
        const p = Math.min(1, (t - i * gap) / 260);
        if (p <= 0) break;
        const part = Math.min(1, total - i), x = (i % cols) * size, y = h - (Math.floor(i / cols) + 1) * size - (1 - p * p) * h;
        g.drawImage(burger, 0, 0, burger.naturalWidth * part, burger.naturalHeight, x + size * .04, y + size * .04, size * .92 * part, size * .92);
      }
      if (t < many * gap + 260) frame = requestAnimationFrame(paint);
    };
    paint(begin);
  }
  burger.onload = () => stack(amount);
  burger.src = 'burger.svg';
  let wide = 0;
  new ResizeObserver(() => { if (pile.clientWidth !== wide) { wide = pile.clientWidth; stack(amount, true); } }).observe(pile);

  function count() {
    const digits = won.value.replace(/\D/g, '').slice(0, 14), n = +digits;
    won.value = digits ? comma(n) : '';
    $('burgers').textContent = n ? talk('burgers', burgers(n)) : t('금액을 넣어 주세요');
    stack(n / price);
    $('mac-open').href = `${site}/mac-per-mac/${n ? `?p=${n}` : ''}`;
    $('chips').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', +b.value === n));
  }
  won.addEventListener('input', count);
  won.addEventListener('focus', () => won.select());
  let goods = [];
  const chips = (list) => $('chips').replaceChildren(...(goods = list).map(([name, value]) => {
    const b = el('button', t(name), { type: 'button', value });
    b.addEventListener('click', () => { won.value = String(value); count(); b.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); });
    return b;
  }));
  chips([['아메리카노', 4700], ['영화 티켓', 15000], ['에어팟 프로 3', 369000], ['맥 미니', 1499000]]);
  count();
  fetch(`${site}/mac-per-mac/data/prices.json`).then((r) => r.json()).then((d) => {
    const kr = d.markets.find((m) => m.id === 'KR'), of = (id) => d.catalog.find((c) => c.id === id)?.priceKRW;
    if (!(kr?.bigMacPrice > 0)) return;
    price = kr.bigMacPrice;
    data.catalog = d.catalog;
    $('mac-base').textContent = talk('base', price);
    chips([['아메리카노', of('americano')], ['영화 티켓', of('movie-ticket')], ['에어팟 프로 3', of('airpods-pro')], ['맥 미니', of('mac-mini')]].filter((x) => x[1]));
    count();
  }).catch(() => {});

  /* 오늘의 질문 */
  const QUESTIONS = [
    ['짜장이냐 짬뽕이냐', '짜장', '짬뽕'], ['치킨은 역시?', '후라이드', '양념', '반반'], ['지금 떠난다면 어디로?', '바다', '산', '도시'],
    ['초능력을 하나 고른다면?', '순간이동', '투명인간', '시간 정지'], ['뭐가 제일 무서워요?', '벌레', '높은 곳', '월요일'], ['아침에 제일 먼저 마시는 건?', '커피', '물', '없음'],
    ['제일 좋아하는 계절은?', '봄', '여름', '가을', '겨울'], ['지금 제일 모자란 건?', '돈', '시간', '잠'], ['급한 연락은 어떻게?', '전화', '메시지'],
    ['누가 더 싫어요?', '늦는 사람', '말 끊는 사람'], ['주말 아침엔?', '늦잠', '일찍 외출'], ['여행 계획은 어떻게?', '빽빽하게', '가서 정하기'],
    ['영화는 어디서?', '집에서', '영화관에서'], ['받고 싶은 선물은?', '실용적인 것', '기억에 남는 것'], ['집을 고른다면 어디가 넓어야?', '넓은 거실', '넓은 침실'],
    ['갑자기 밤 11시, 뭐 할까?', '드라이브', '치킨'], ['탕수육 소스는?', '부어서', '찍어서'], ['라면에 하나만 넣는다면?', '달걀', '치즈', '파'],
    ['붕어빵은 어디부터?', '머리부터', '꼬리부터'], ['붕어빵 속은?', '팥', '슈크림'], ['비 오는 날엔?', '집에 있기', '산책하기'],
    ['냉면 고르기, 물이냐 비빔이냐', '물#물냉면', '비빔'], ['휴가가 하루 생긴다면?', '아무것도 안 하기', '밀린 일 하기', '당일치기 여행'], ['아침 알람은?', '한 번에 일어나기', '다섯 개 맞추기'],
    ['민트초코, 어때요?', '좋다', '싫다'], ['책은 뭘로 읽어요?', '종이책', '전자책'], ['엘리베이터를 눈앞에서 놓쳤다', '기다리기', '계단으로 가기'],
    ['사진 많이 찍어요?', '많이 찍는 편', '거의 안 찍는 편'], ['김밥 꽁다리는 누구 거?', '내가 먹기', '양보하기'], ['하나만 준다면?', '하루 더', '돈 조금 더'],
  ];
  // 고른 답은 한국어로 저장합니다. 같은 낱말이라도 뜻이 다르면 # 뒤에 words.js 의 열쇠를 적습니다.
  const label = (q, a) => { const o = q.find((x) => x.split('#')[0] === a); return Lang.id === 'ko' || !o ? a : t(o.split('#').pop()); };
  function drawQuestion() {
    const today = key(now), all = parse('gnuinu:answers') || {};
    const q = QUESTIONS[serial(now) % QUESTIONS.length], text = q[0], options = q.slice(1).map((o) => o.split('#')[0]);
    $('question').textContent = t(text);
    $('answers').replaceChildren(...options.map((o) => {
      const b = el('button', label(q, o), { type: 'button' });
      b.setAttribute('aria-pressed', all[today] === o);
      b.addEventListener('click', () => {
        all[today] = o; write('gnuinu:answers', JSON.stringify(all)); drawAnswer(all, today);
        $('answers').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
      });
      return b;
    }));
    drawAnswer(all, today);
  }
  function drawAnswer(all, today) {
    const last = Object.keys(all).filter((k) => k < today).sort().pop();
    const q = last && QUESTIONS[serial(at(last)) % QUESTIONS.length], before = last && talk('before', md(at(last)), t(q[0]), label(q, all[last]));
    $('ask-out').textContent = all[today] ? before || t('내일은 다른 걸 물어볼게요.') : '';
  }

  /* 내 기록: 같은 주소에 있는 앱들이 이 기기에 남긴 값을 읽기만 합니다. */
  function drawRecords() {
    const rows = [], best = +read('refinery.best.v1'), coins = parse('saju_coins_v1')?.amount, picks = parse('lottogak:v1:history');
    if (best > 0) rows.push([talk('best'), talk('points', comma(best))]);
    if (read('refinery.session.v3')) rows.push(['Hex Refinery', talk('resume')]);
    if (Array.isArray(picks) && picks.length) rows.push([talk('picks'), talk('count', picks.length)]);
    if (coins >= 0) {
      rows.push([talk('coins'), talk('nyang', comma(coins))]);
      rows.push([talk('stamp'), talk(parse('saju_state_v1')?.attendDate === key(now) ? 'stamped' : 'notYet')]);
    }
    $('records').replaceChildren(...rows.map(([k, v]) => { const d = el('div', ''); d.append(el('dt', k), el('dd', v)); return d; }));
    $('mine').hidden = !rows.length;
  }

  /* 첫 화면 설정 */
  const start = $('start');
  start.addEventListener('change', () => { if (!write('gnuinu:start', start.checked ? 'home' : null)) start.checked = false; });

  function drawToday() {
    $('long-date').textContent = long(now);
    $('lunar').textContent = `${lunar(now)}${talk('pillar', cycle(now))}`;
    drawCalendar(); drawQuestion();
  }
  function refresh() {
    const d = new Date();
    if (!now || key(d) !== key(now)) { now = d; soon = nextOff(); shown = new Date(d.getFullYear(), d.getMonth(), 1); drawToday(); dispatchEvent(new Event('newday')); }
    drawNext(); drawRecords(); $('mac-base').textContent = talk('base', price);
    start.checked = read('gnuinu:start') === 'home';
  }
  refresh();
  const more = document.getElementById('more-news'), old = document.querySelector('#news ul'); more.addEventListener('click', () => { const on = old.classList.toggle('all'); more.setAttribute('aria-expanded', on); news(); });
  const news = () => document.querySelectorAll('#news time').forEach((x) => { x.textContent = md(at(x.dateTime)); }) || (more.textContent = old.classList.contains('all') ? t('접기') : talk('moreNotes', old.children.length - 6));
  news();
  addEventListener('langchange', () => { drawToday(); news(); drawNext(); drawRecords(); drawAgain(); $('mac-base').textContent = talk('base', price); chips(goods); count(); });
  // search.js가 이어서 씁니다.
  window.gnuinuHome = { site, read, write, key, at, serial, long, md, stem: (d) => cycle(d) % 10, branch: (d) => cycle(d) % 12, comma, burgers, data, showRound: (n) => { view = draws.findIndex((d) => d.round === n); drawRound(); } };
  addEventListener('pageshow', refresh);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
})();
