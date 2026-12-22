(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const local = ['', 'localhost', '127.0.0.1'].includes(location.hostname);
  const site = local ? 'https://www.gnuinu.com' : '';
  // 저장소가 막힌 브라우저에서도 화면은 그대로 열립니다.
  const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
  const write = (key, value) => { try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value); return true; } catch { return false; } };
  const parse = (key) => { try { return JSON.parse(read(key)); } catch { return null; } };
  const comma = (n) => n.toLocaleString('ko-KR');
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props);

  if (local) document.querySelectorAll('.apps a,.foot a').forEach((a) => { a.href = site + a.getAttribute('href'); });

  /* 날짜 */
  const WEEK = '일월화수목금토';
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const at = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const long = (d) => `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일`;
  const serial = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const pillar = (d) => { const i = (serial(d) + 17) % 60; return '갑을병정무기경신임계'[i % 10] + '자축인묘진사오미신유술해'[i % 12]; };
  const lunar = (d) => {
    try {
      const f = new Intl.DateTimeFormat('ko-KR-u-ca-dangi', { month: 'numeric', day: 'numeric' });
      if (f.resolvedOptions().calendar !== 'dangi') return '';
      const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
      return `음력 ${p.month}월 ${p.day}일, `;
    } catch { return ''; }
  };

  let now, shown;
  function drawCalendar() {
    const y = shown.getFullYear(), m = shown.getMonth(), last = new Date(y, m + 1, 0).getDate();
    $('month').textContent = `${y}년 ${m + 1}월`;
    const cells = [...Array(shown.getDay()).fill(0), ...Array.from({ length: last }, (_, i) => i + 1)];
    while (cells.length % 7) cells.push(0);
    $('days').replaceChildren(...Array.from({ length: cells.length / 7 }, (_, w) => {
      const tr = el('tr', '');
      cells.slice(w * 7, w * 7 + 7).forEach((n) => {
        const td = el('td', '');
        td.append(el('span', n || ''));
        if (n && key(new Date(y, m, n)) === key(now)) td.setAttribute('aria-current', 'date');
        tr.append(td);
      });
      return tr;
    }));
  }
  const turn = (by) => { shown = new Date(shown.getFullYear(), shown.getMonth() + by, 1); drawCalendar(); };
  $('prev-m').addEventListener('click', () => turn(-1));
  $('next-m').addEventListener('click', () => turn(1));

  /* 검색 */
  const engines = { naver: ['https://search.naver.com/search.naver', 'query'], google: ['https://www.google.com/search', 'q'] };
  const engine = $('engine'), q = $('q'), hits = $('hits');
  if (engines[read('gnuinu:engine')]) engine.value = read('gnuinu:engine');
  const aim = () => { [$('search').action, q.name] = engines[engine.value]; };
  engine.addEventListener('change', () => { write('gnuinu:engine', engine.value); aim(); });
  aim();
  const flat = (s) => s.toLowerCase().replace(/\s/g, '');
  const apps = [...document.querySelectorAll('.apps li a, .scenes a')];
  q.addEventListener('input', () => {
    const t = flat(q.value);
    const found = t ? apps.filter((a) => a.dataset.words.split(' ').some((w) => flat(w).startsWith(t)) || flat(a.dataset.words).includes(t)) : [];
    hits.replaceChildren(...found.slice(0, 4).map((a) => {
      const li = el('li', ''), link = el('a', '', { href: a.href });
      link.append(el('img', '', { src: a.querySelector('img').src, width: 36, height: 36, alt: '' }), el('b', a.querySelector('b').textContent), el('span', a.dataset.note || a.querySelector('span').textContent));
      li.append(link);
      return li;
    }));
    hits.hidden = !found.length;
  });
  $('search').addEventListener('keydown', (e) => {
    if (e.isComposing || hits.hidden) return;
    if (e.key === 'Escape') { hits.hidden = true; q.focus(); return; }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step || e.target === engine) return;
    e.preventDefault();
    const line = [q, ...hits.querySelectorAll('a')];
    line[(line.indexOf(document.activeElement) + step + line.length) % line.length].focus();
  });
  document.addEventListener('pointerdown', (e) => { if (!$('search').contains(e.target)) hits.hidden = true; });

  /* 로또 */
  let draws = [], view = 0;
  const color = (n) => ['#fbc72e', '#74c7f0', '#ff8a80', '#b9bfca', '#a9d64f'][Math.min(4, Math.floor((n - 1) / 10))];
  function drawRound() {
    const d = draws[view], day = at(d.date);
    $('round').textContent = `${comma(d.round)}회, ${day.getFullYear()}년 ${long(day)} 추첨`;
    $('balls').replaceChildren(...[...d.numbers, d.bonus].map((n, i) => {
      const li = el('li', n);
      li.style.background = color(n);
      if (i === 6) li.setAttribute('aria-label', `보너스 ${n}`);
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
    $('next-draw').textContent = left ? `다음 추첨은 ${long(day)}, ${left}일 남았습니다.` : '오늘 저녁 8시 35분에 추첨합니다.';
  }
  fetch(`${site}/lotto-gak/data/draws.json`).then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => {
    draws = d.draws; view = draws.length - 1; drawRound();
  }).catch(() => { $('round').textContent = '당첨 번호를 불러오지 못했습니다. 잠시 뒤 새로고침하거나 당첨각에서 확인해 주세요.'; });

  /* 빅맥 */
  let price = 5700;
  const won = $('won');
  function count() {
    const digits = won.value.replace(/\D/g, '').slice(0, 14), n = +digits, burgers = n / price;
    won.value = digits ? comma(n) : '';
    const text = burgers >= 1e8 ? `${comma(+(burgers / 1e8).toFixed(1))}억` : burgers >= 100 ? comma(Math.round(burgers)) : String(+burgers.toFixed(burgers < 1 ? 2 : 1));
    $('burgers').textContent = n ? `빅맥 ${text}개` : '금액을 넣어 주세요';
    $('mac-open').href = `${site}/mac-per-mac/${n ? `?p=${n}` : ''}`;
    $('chips').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', +b.value === n));
  }
  won.addEventListener('input', count);
  won.addEventListener('focus', () => won.select());
  const chips = (list) => $('chips').replaceChildren(...list.map(([name, value]) => {
    const b = el('button', name, { type: 'button', value });
    b.addEventListener('click', () => { won.value = String(value); count(); });
    return b;
  }));
  chips([['아메리카노', 4500], ['영화 티켓', 15000], ['에어팟 프로 3', 359000], ['맥 미니', 890000]]);
  count();
  fetch(`${site}/mac-per-mac/data/prices.json`).then((r) => r.json()).then((d) => {
    const kr = d.markets.find((m) => m.id === 'KR'), of = (id) => d.catalog.find((c) => c.id === id)?.priceKRW;
    if (!(kr?.bigMacPrice > 0)) return;
    price = kr.bigMacPrice;
    $('mac-base').textContent = `한 개 ${comma(price)}원 기준입니다.`;
    chips([['아메리카노', of('americano')], ['영화 티켓', of('movie-ticket')], ['에어팟 프로 3', of('airpods-pro')], ['맥 미니', of('mac-mini')]].filter((x) => x[1]));
    count();
  }).catch(() => {});

  /* 오늘의 질문 */
  const QUESTIONS = [
    ['둘 중 하나만 먹는다면', '짜장', '짬뽕'], ['치킨은', '후라이드', '양념', '반반'], ['여행을 간다면', '바다', '산', '도시'],
    ['초능력을 하나 고른다면', '순간이동', '투명인간', '시간 정지'], ['더 무서운 것은', '벌레', '높은 곳', '월요일'], ['아침에 마시는 것은', '커피', '물', '없음'],
    ['계절을 하나 고른다면', '봄', '여름', '가을', '겨울'], ['지금 더 급한 것은', '돈', '시간', '잠'], ['연락은', '전화', '메시지'],
    ['더 싫은 사람은', '늦는 사람', '말 끊는 사람'], ['주말 아침은', '늦잠', '일찍 외출'], ['여행 계획은', '빽빽하게', '가서 정하기'],
    ['영화는', '집에서', '영화관에서'], ['선물은', '실용적인 것', '기억에 남는 것'], ['집을 고른다면', '넓은 거실', '넓은 침실'],
    ['늦은 밤 갑자기', '드라이브', '치킨'], ['탕수육은', '부어서', '찍어서'], ['라면에 하나만 넣는다면', '달걀', '치즈', '파'],
    ['붕어빵은', '머리부터', '꼬리부터'], ['붕어빵 속은', '팥', '슈크림'], ['비 오는 날은', '집에 있기', '산책하기'],
    ['물냉면과 비빔냉면 중에는', '물', '비빔'], ['휴가가 하루 생긴다면', '아무것도 안 하기', '밀린 일 하기', '당일치기 여행'], ['알람은', '한 번에 일어나기', '다섯 개 맞추기'],
    ['민트초코는', '좋다', '싫다'], ['책은', '종이책', '전자책'], ['엘리베이터를 놓치면', '기다리기', '계단으로 가기'],
    ['사진은', '많이 찍는 편', '거의 안 찍는 편'], ['김밥 꽁다리는', '내가 먹기', '양보하기'], ['더 갖고 싶은 것은', '하루 더', '돈 조금 더'],
  ];
  function drawQuestion() {
    const today = key(now), all = parse('gnuinu:answers') || {};
    const [text, ...options] = QUESTIONS[serial(now) % QUESTIONS.length];
    $('question').textContent = text;
    $('answers').replaceChildren(...options.map((o) => {
      const b = el('button', o, { type: 'button' });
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
    const n = Object.keys(all).length;
    $('ask-out').textContent = all[today] ? `지금까지 ${comma(n)}일 답했습니다. 내일은 다른 질문이 올라옵니다.` : '내일은 다른 질문이 올라옵니다.';
  }

  /* 메모 */
  const note = $('note');
  let timer;
  note.addEventListener('input', () => {
    clearTimeout(timer);
    const ok = write('gnuinu:memo', note.value || null);
    timer = setTimeout(() => { $('saved').textContent = ok ? '저장했습니다' : '이 브라우저에서는 저장할 수 없습니다'; }, 400);
  });

  /* 내 기록: 같은 주소에 있는 앱들이 이 기기에 남긴 값을 읽기만 합니다. */
  function drawRecords() {
    const rows = [], best = +read('refinery.best.v1'), coins = parse('saju_coins_v1')?.amount, picks = parse('lottogak:v1:history');
    if (best > 0) rows.push(['Hex Refinery 최고 점수', `${comma(best)}점`]);
    if (read('refinery.session.v3')) rows.push(['Hex Refinery', '이어서 할 판이 있습니다']);
    if (Array.isArray(picks) && picks.length) rows.push(['당첨각에서 뽑은 기록', `${picks.length}건`]);
    if (coins >= 0) {
      rows.push(['운세 편의점 엽전', `${comma(coins)}냥`]);
      rows.push(['오늘 출석 도장', parse('saju_state_v1')?.attendDate === key(now) ? '찍었습니다' : '아직입니다']);
    }
    $('records').replaceChildren(...rows.map(([k, v]) => { const d = el('div', ''); d.append(el('dt', k), el('dd', v)); return d; }));
    $('no-records').hidden = rows.length > 0;
  }

  /* 첫 화면 설정 */
  const start = $('start');
  start.addEventListener('change', () => { if (!write('gnuinu:start', start.checked ? 'home' : null)) start.checked = false; });

  function refresh() {
    const t = new Date();
    if (!now || key(t) !== key(now)) {
      now = t; shown = new Date(t.getFullYear(), t.getMonth(), 1);
      $('today').textContent = long(t);
      $('lunar').textContent = `${lunar(t)}${pillar(t)}일`;
      drawCalendar(); drawQuestion();
    }
    drawNext(); drawRecords();
    if (document.activeElement !== note) note.value = read('gnuinu:memo') || '';
    start.checked = read('gnuinu:start') === 'home';
  }
  refresh();
  addEventListener('pageshow', refresh);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
})();
