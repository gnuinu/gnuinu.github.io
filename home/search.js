/* 사이트 안 검색. 검색어는 어디로도 보내지 않고 이 화면에서만 맞춰 봅니다. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const { site, comma, burgers, data, showRound } = window.gnuinuHome, { t, talk } = window.Lang;
  const el = (tag, text, props) => Object.assign(document.createElement(tag), { textContent: text }, props);

  /* 한글을 자모로 풀어서 비교하면 "한ㅈ", "한자"처럼 치는 도중에도 한잔각이 나옵니다. */
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const JUNG = 'ㅏ ㅐ ㅑ ㅒ ㅓ ㅔ ㅕ ㅖ ㅗ ㅗㅏ ㅗㅐ ㅗㅣ ㅛ ㅜ ㅜㅓ ㅜㅔ ㅜㅣ ㅠ ㅡ ㅡㅣ ㅣ'.split(' ');
  const JONG = ' ,ㄱ,ㄲ,ㄱㅅ,ㄴ,ㄴㅈ,ㄴㅎ,ㄷ,ㄹ,ㄹㄱ,ㄹㅁ,ㄹㅂ,ㄹㅅ,ㄹㅌ,ㄹㅍ,ㄹㅎ,ㅁ,ㅂ,ㅂㅅ,ㅅ,ㅆ,ㅇ,ㅈ,ㅊ,ㅋ,ㅌ,ㅍ,ㅎ'.split(',').map((s) => s.trim());
  const PAIR = { ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ' };
  const each = (s, f) => [...s.normalize('NFC').toLowerCase().replace(/\s/g, '')].map((c) => {
    const n = c.charCodeAt(0) - 0xac00;
    return n >= 0 && n < 11172 ? f(Math.floor(n / 588), Math.floor(n / 28) % 21, n % 28) : PAIR[c] || c;
  }).join('');
  const jamo = (s) => each(s, (a, b, c) => CHO[a] + JUNG[b] + JONG[c]);
  const initials = (s) => each(s, (a) => CHO[a]);

  /* 찾을 거리 */
  const icon = (app) => `icons/${app}.jpg`;
  // 이름은 네 언어로 모두 찾을 수 있습니다. 덧붙인 찾는 말(words)은 한국어입니다.
  const item = (title, note, href, img, words = '', others = window.WORDS[title] || []) => ({
    title, note, href, img, others,
    name: jamo(title), names: others.map(jamo), first: initials(title), words: words.split(',').map(jamo).join('|'),
  });
  const shownTitle = (x) => (Lang.id === 'ko' ? x.title : x.others[['en', 'ja', 'zh'].indexOf(Lang.id)] || x.title);
  const fixed = [...document.querySelectorAll('.apps a')].map((a) => item(a.dataset.name, a.dataset.note, a.href, a.dataset.icon, a.dataset.words));
  fixed.push(item('배경화면', '움직이는 풍경', '../wallpaper/', 'clips/fuji-w.webp', '월페이퍼,바탕화면,풍경,잠금 화면,이미지 저장'), item('알갱이 체험', '만져 보는 첫 화면', '/#home', '../icon-180.png', '첫 화면,3d,체험,장난감,인트로'));
  fixed.push(item('드라이브', '배경화면', '../drive/', 'clips/coastroad-w.webp', '지금 드라이브,드라이빙,운전,자동차,도로,1인칭,3인칭,배경화면,월페이퍼'));
  [
    ['horse-race', '경마', '말,달리기,레이스'], ['spin-wheel', '룰렛', '돌림판,뽑기'], ['touch-roulette', '손가락 룰렛', '터치'],
    ['bomb-card', '폭탄 카드', '뒤집기'], ['reaction', '반응 속도', '순발력'], ['telepathy', '텔레파시', '소수파'],
    ['nunchi', '눈치게임', '눈치 게임'], ['stop-five', '5초 정지', '오초,타이머,스톱워치'], ['funnel-drop', '깔때기', '구슬'],
    ['couple-balance', '커플 밸런스', '연인,밸런스 게임'], ['ladder', '사다리 타기', '사다리,줄 긋기,내기'],
  ].forEach(([id, title, words]) => fixed.push(item(title, '한잔각 게임', `${site}/hanjan-gak/#/play/${id}`, icon('hanjan-gak'), `술 게임,벌칙,${words}`)));
  [
    ['사주팔자', '생년월일,만세력,일주'], ['사주로 보는 오늘의 운세', '일진'], ['타로', '카드,점'], ['궁합', '연인,커플'], ['MBTI', '엠비티아이,성격'], ['좋은 날 달력', '길일,택일,이사,날짜'],
  ].forEach(([title, words]) => fixed.push(item(title, '운세 편의점', `${site}/saju/`, icon('saju'), `운세,${words}`)));
  [
    ['정확도 진단', '?view=diagnostics', '산점도,잔차,실제값,예측값'], ['조건별 비교', '?view=comparison', '히트맵,모델 비교'],
    ['불확실성', '?view=uncertainty', '예측 구간,신뢰도'], ['시간별 추이', '?view=time', '드리프트,시계열'],
    ['내 데이터', '#mine', 'csv,엑셀,붙여 넣기,내 예측'], ['시각화 라이브러리', '#patterns', '차트 모음,그래프'], ['차트 읽는 법', '#guide', '노트,설명'],
  ].forEach(([title, to, words]) => fixed.push(item(title, 'Viz Atlas', `${site}/viz-atlas/${to}`, icon('viz-atlas'), words)));
  [
    ['오늘의 하늘', '#sky', '일출,일몰,해 뜨는 시간,해 지는 시간,달 모양,보름달,월출'], ['달력 메모', '#cal', '디데이,기념일,생일,할 일,일정,메모,캘린더'], ['내 이름 써 보기', '/#home', '글자,이모지,로고,첫 화면,이름'],
    ['로또 당첨 번호', '#lotto', '로또 번호,복권,지난 회차,추첨'], ['오늘의 질문', '#ask', '밸런스'], ['오늘의 운세', '#fortune', '띠,운세,일진'], ['지금 세계는', '#world-now', '세계 시간,세계 시계,시차,뉴욕 시간,파리 시간'], ['달력', '#cal', '날짜,음력,일정'], ['내 기록', '#mine', '최고 점수,엽전,출석'], ['새 소식', '#news', '공지,업데이트'],
    ['Claude 무료 이용권', '/#beg', '클로드,쿠폰,깡통'],
  ].forEach(([title, href, words]) => fixed.push(item(title, href[0] === '#' ? '이 화면' : '알갱이 체험', href, '../favicon.svg', words)));

  // 배경화면의 풍경들
  [
    ['한국', '../korea/', 'dokdo', '지금 한국,대한민국'],
    ['서울', '../korea/#1u', 'seoul', '한국,한강,남산타워,북한산,롯데타워,야경'], ['부산 광안대교', '../korea/#1v', 'busan', '한국,광안리,해운대,마린시티,바다,야경'], ['성산일출봉', '../korea/#1s', 'seongsan', '한국,제주도,일출,분화구'], ['독도', '../korea/#1x', 'dokdo', '한국,울릉도,동해,섬'], ['한라산 백록담', '../korea/#1t', 'hallasan', '한국,제주도,분화구,산'], ['설악산 울산바위', '../korea/#1w', 'ulsan', '한국,강원도,속초,단풍,산'], ['보성 녹차밭', '../korea/#1z', 'boseong', '한국,전라남도,차밭,녹차'], ['순천만', '../korea/#1y', 'suncheon', '한국,전라남도,갈대,갯벌,습지'],
    ['세계', '../world/', 'newyork', '지금 세계,해외,여행,도시'],
    ['뉴욕', '../world/#1s', 'newyork', '세계,미국,맨해튼,자유의 여신상,브루클린,야경'], ['파리', '../world/#1t', 'paris', '세계,프랑스,에펠탑,센강,루브르'], ['산토리니', '../world/#1u', 'santorini', '세계,그리스,섬,바다'], ['리우데자네이루', '../world/#1v', 'rio', '세계,브라질,예수상,코파카바나'], ['후지산', '../world/#78', 'fuji', '세계,일본,호수,산'], ['기자의 피라미드', '../world/#3p', 'giza', '세계,이집트,스핑크스,사막'], ['시드니', '../world/#3q', 'sydney', '세계,호주,오페라 하우스,하버 브리지'], ['금문교', '../world/#3r', 'golden', '세계,미국,샌프란시스코,다리,안개'],
    ['바닷길', '../drive/?cam=chase#20x', 'coastroad', '드라이브,드라이빙,운전,바다,노을,야자수'], ['눈길', '../drive/?cam=chase#1s0', 'snowroad', '드라이브,드라이빙,운전,겨울,숲,사슴'],
    ['자연', '../land/', 'alps', '지금 자연'],
    ['설산', '../land/#3k', 'alps', '자연,산,눈,호수'], ['협곡', '../land/#1t', 'canyon', '자연,그랜드캐니언,사막,강'], ['구름 봉우리', '../land/#3m', 'pillars', '자연,장가계,안개,산'],
    ['외계', '../alien/', 'rings', '지금 외계'],
    ['붉은 행성', '../alien/#1t', 'rings', '외계,토성,사막,화성'], ['떠 있는 산', '../alien/#5c', 'float', '외계,아바타,폭포,판도라'], ['꿈결 구름', '../alien/#3m', 'dream', '외계,분홍,고리,우주'],
    ['우주', '../space/', 'earth', '지금 우주,별,행성,우주에서 본'],
    ['지구', '../space/#74', 'earth', '우주,행성,낮과 밤,도시 불빛'], ['달', '../space/#8x', 'moon', '우주,위성,달 표면,크레이터'], ['목성', '../space/#1u', 'jupiter', '우주,행성,대적점'], ['토성', '../space/#3n', 'saturn', '우주,행성,고리'],
    ['태양', '../space/#3o', 'sun', '우주,항성,해,별', 1], ['성운', '../space/#79', 'nebula', '우주,별구름,가스', 1], ['은하', '../space/#3q', 'galaxy', '우주,은하수,별', 1], ['블랙홀', '../space/#3r', 'blackhole', '우주,인터스텔라,중력', 1],
    ['판타지', '../fantasy/', 'poppy', '중세 판타지,중세,성,마법'],
    ['꽃 언덕의 성', '../fantasy/#5c', 'poppy', '중세 판타지,양귀비,꽃밭,성,마을,노을'], ['달빛 항구', '../fantasy/#5d', 'harbor', '중세 판타지,등대,돛배,보름달,항구,야경'], ['구름 위의 성', '../fantasy/#5e', 'skycastle', '중세 판타지,성,구름바다,다리'],
    ['미니어처 서울', '../miniature/', 'miniature', '미니어처,모형,디오라마,도시,하루,돌리기'],
    ['을지로 골목', '../miniature/#euljiro', 'miniature', '미니어처 서울,노가리,골목,밤,간판'], ['반포대교', '../miniature/#banpo', 'miniature', '미니어처 서울,분수,무지개,한강,야경'], ['한강공원', '../miniature/#hangang', 'miniature', '미니어처 서울,돗자리,노을,강'], ['북촌', '../miniature/#bukchon', 'miniature', '미니어처 서울,한옥,기와,골목'],
    ['바다', '../sea/', 'lighthouse', '지금 바다'],
    ['등대섬', '../sea/#2t', 'lighthouse', '바다,섬,노을'], ['풍차섬', '../sea/#b8', 'windmill', '바다,섬,노을'],
    ['바닷속', '../undersea/', 'reef', '바다,수족관,아쿠아리움,물고기,잠수'],
    ['산호초', '../undersea/#1s', 'reef', '바닷속,물고기,산호,열대어,거북'], ['고래', '../undersea/#1u', 'whale', '바닷속,혹등고래,새끼 고래'], ['해파리', '../undersea/#1v', 'jelly', '바닷속,발광,심해,밤'], ['해초 숲', '../undersea/#1t', 'kelp', '바닷속,다시마,켈프,물고기 떼'],
    ['미래 도시', '../city/', 'downtown', '지금 미래 도시'],
    ['고층 지구', '../city/#e1', 'downtown', '미래 도시,빌딩,야경'], ['우주 엘리베이터', '../city/#e2', 'elevator', '미래 도시,승강기,야경'], ['강변', '../city/#8f', 'riverside', '미래 도시,빌딩,야경,산책로'], ['접힌 도시', '../city/#1v', 'folded', '미래 도시,서울,한강,꿈,상상'],
  ].forEach(([title, href, img, words, still]) => fixed.push(item(title, '배경화면', href, `../wallpaper/img/${img}${still ? '' : '-day'}.webp`, `월페이퍼,풍경,${words}`)));

  const UNIT = { 만: 1e4, 억: 1e8 };
  function computed(text) {
    const out = [], t = text.replace(/[\s,]/g, ''), round = t.match(/^(?:로또)?(\d{1,5})(회차?)?$/), money = t.match(/^(\d{1,12}(?:\.\d+)?)(만|억)?(원)?$/);
    const draw = round && data.draws.find((d) => d.round === +round[1]);
    if (draw) out.push({ title: talk('drawOf', draw.round), note: draw.date.replaceAll('-', '.'), href: '#lotto', img: icon('lotto-gak'), run: () => showRound(draw.round) });
    const won = money ? Math.round(money[1] * (UNIT[money[2]] || 1)) : 0;
    if (won >= 100 || (won && money[3])) out.push({ title: talk('won', won), note: talk('burgers', burgers(won)), href: `${site}/mac-per-mac/?p=${won}`, img: icon('mac-per-mac') });
    return out;
  }

  function search(text) {
    const words = text.trim().split(/\s+/);
    if (/^[ㅏ-ㅣ]/.test(words[0])) return [];
    const parts = words.map((w) => [jamo(w), /^[ㄱ-ㅎ]+$/.test(w)]);
    const score = (x) => {
      let sum = 0;
      for (const [w, short] of parts) {
        const at = (short ? [x.first] : [x.name, ...x.names]).map((n) => n.indexOf(w)).filter((i) => i >= 0);
        if (at.length) sum += Math.min(...at) ? 1 : 0;
        else if (!short && x.words.includes(w)) sum += 3;
        // "한잔각 룰렛", "빅맥 아이폰"처럼 앱 이름을 함께 적어도 찾습니다.
        else if (!short && [x.note, t(x.note)].some((n) => jamo(n).includes(w))) sum += 4;
        else return -1;
      }
      return sum;
    };
    const goods = data.catalog.map((c) => item(c.name, talk('burgers', burgers(c.priceKRW)), `${site}/mac-per-mac/?q=${encodeURIComponent(c.name)}`, icon('mac-per-mac'), `${c.category},가격`, ['en', 'ja', 'zh'].map((l) => c.i18n?.[l]?.[0] || c.name)));
    const shown = fixed.filter((x) => x.href !== '#mine' || !$('mine').hidden);
    const found = [...shown, ...goods].map((x) => [score(x), x]).filter(([s]) => s >= 0).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
    return [...computed(text), ...found].slice(0, 7);
  }

  /* 화면 */
  const form = $('search'), q = $('q'), box = $('found'), say = $('found-note'), hits = $('hits');
  const pick = (title) => fixed.find((x) => x.title === title);
  const close = () => { box.hidden = true; };
  function draw() {
    const text = q.value.trim();
    const list = text ? search(text) : ['룰렛', '타로', '로또 당첨 번호', '바다', '시각화 라이브러리'].map(pick).filter(Boolean);
    say.textContent = !text ? t('이런 것을 찾을 수 있습니다') : list.length ? talk('found', list.length) : t('맞는 것이 없습니다. 게임 이름, 물건, 금액, 로또 회차로 찾아보세요.');
    hits.classList.toggle('typed', !!text); // Enter로 열릴 첫 줄 표시
    hits.replaceChildren(...list.map((x) => {
      const li = el('li', ''), a = el('a', '', { href: x.href });
      a.append(el('img', '', { src: x.img, width: 36, height: 36, alt: '' }), el('b', x.others ? shownTitle(x) : x.title), el('span', t(x.note)));
      a.addEventListener('click', (e) => {
        x.run?.();
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        close();
        if (x.href[0] !== '#') return;
        // 같은 화면 안에서는 주소를 바꾸지 않고 그 칸으로 옮겨 갑니다.
        e.preventDefault();
        const to = document.querySelector(x.href);
        to.tabIndex = -1;
        to.focus({ preventScroll: true });
        to.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
        to.classList.remove('here'); void to.offsetWidth; to.classList.add('here');
      });
      li.append(a);
      return li;
    }));
    box.hidden = false;
  }
  q.addEventListener('input', draw);
  q.addEventListener('focus', () => { if (box.hidden) draw(); });
  q.addEventListener('click', () => { if (box.hidden) draw(); });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!q.value.trim()) return;
    draw();
    hits.querySelector('a')?.click();
  });
  form.addEventListener('keydown', (e) => {
    if (e.isComposing || box.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); q.focus(); close(); return; }
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const line = [q, ...hits.querySelectorAll('a')];
    line[(line.indexOf(document.activeElement) + step + line.length) % line.length].focus();
  });
  form.addEventListener('focusout', (e) => { if (e.relatedTarget && !form.contains(e.relatedTarget)) close(); });
  document.addEventListener('pointerdown', (e) => { if (!form.contains(e.target)) close(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input,textarea,select')) return;
    e.preventDefault(); q.focus();
  });
})();
