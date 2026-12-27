/* 날마다, 시간마다 달라지는 칸: 오늘의 운세와 지금 세계는 */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const { read, write, stem, branch } = window.gnuinuHome, { t, talk } = window.Lang;
  const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

  /* 오늘의 운세: 띠와 그날의 간지(일진) 관계로만 정합니다. 무작위가 없어 언제 봐도 그날은 같은 말이 나옵니다. */
  const ANIMALS = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지']; // 저장할 때 쓰는 이름
  const ELEMENT = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4]; // 지지의 오행: 0 나무 1 불 2 흙 3 쇠 4 물
  const HATE = [7, 6, 9, 8, 11, 10, 1, 0, 3, 2, 5, 4], HARM = [7, 6, 5, 4, 3, 2, 1, 0, 11, 10, 9, 8], PUNISH = [[0, 3], [2, 5], [1, 10], [7, 10]];
  function relation(me, day) {
    if (me === day) return ['내 방식대로 밀고 가도 되는 날', 'same'];
    if ((me + day) % 12 === 1) return ['부탁하면 들어주는 날', 'six'];
    if ((me - day) % 4 === 0) return ['여럿이 하면 잘 풀리는 날', 'three'];
    if (Math.abs(me - day) === 6) return ['계획이 바뀌기 쉬운 날', 'clash'];
    if (HATE[me] === day) return ['사소한 말에 서운해지기 쉬운 날', 'hate'];
    if (PUNISH.some((p) => p.includes(me) && p.includes(day))) return ['서두르면 손이 두 번 가는 날', 'punish'];
    if (HARM[me] === day) return ['한 번 더 확인하면 좋은 날', 'harm'];
    return ['하던 대로 하면 되는 날', 'plain'];
  }
  // 그날 천간의 오행이 내 띠의 오행과 만나는 다섯 가지, 양의 날과 음의 날
  const ADVICE = [
    ['비슷한 사람이 모입니다. 혼자 정하지 말고 한 번 물어보세요.', '고집이 세지기 쉽습니다. 급하지 않은 결정은 하루 묵혀 두세요.'],
    ['말과 글이 잘 통합니다. 미뤄 둔 답장을 오늘 보내 보세요.', '남을 챙길 일이 많습니다. 내 밥부터 제때 드세요.'],
    ['돈이 들고 나는 날입니다. 사기 전에 가격을 한 번 더 비교하세요.', '손에 잡히는 결과가 나옵니다. 작은 일부터 끝내세요.'],
    ['할 일이 몰립니다. 제일 급한 것 하나만 먼저 하세요.', '지켜보는 눈이 있습니다. 약속 시간만 지켜도 절반은 갑니다.'],
    ['도움이 먼저 찾아옵니다. 연락이 오면 미루지 말고 받으세요.', '쉬어 가도 되는 날입니다. 저녁 약속은 하나만 잡으세요.'],
  ];
  let me = ANIMALS.indexOf(read('gnuinu:zodiac')), choosing = false;
  const animals = ANIMALS.map((name, i) => {
    const b = el('button', { type: 'button' }, talk('animal', i));
    b.addEventListener('click', () => { me = i; choosing = false; write('gnuinu:zodiac', name); drawFortune(); $('zodiac').focus(); });
    return b;
  });
  $('animals').append(...animals);
  $('zodiac').addEventListener('click', () => { choosing = !choosing; drawFortune(); if (choosing) animals[me].focus(); });
  function drawFortune() {
    const known = me >= 0, now = new Date(), s = stem(now), b = branch(now);
    $('zodiac').hidden = !known; $('animals').hidden = known && !choosing; $('luck').hidden = !known || choosing;
    animals.forEach((x, i) => { x.textContent = talk('animal', i); x.setAttribute('aria-pressed', i === me); });
    $('zodiac').setAttribute('aria-expanded', choosing);
    if (!known) return;
    const [head, why] = relation(me, b), mine = ELEMENT[me], day = Math.floor(s / 2);
    $('zodiac').textContent = talk('sign', me);
    $('luck-head').textContent = t(head);
    $('luck-line').textContent = t(ADVICE[(day - mine + 5) % 5][s % 2]);
    $('luck-why').textContent = talk('why', b, me, why);
  }

  /* 지금 세계는: 그곳의 시각과 실제 해 높이에 맞는 풍경을 보여 줍니다. 서쪽부터 동쪽 순서입니다. */
  const PLACES = [['golden', '샌프란시스코', 'America/Los_Angeles', 37.8, -122.5], ['newyork', '뉴욕', 'America/New_York', 40.7, -74], ['rio', '리우', 'America/Sao_Paulo', -22.9, -43.2], ['paris', '파리', 'Europe/Paris', 48.9, 2.3],
    ['santorini', '산토리니', 'Europe/Athens', 36.4, 25.4], ['giza', '기자', 'Africa/Cairo', 30, 31.1], ['fuji', '후지산', 'Asia/Tokyo', 35.4, 138.7], ['sydney', '시드니', 'Australia/Sydney', -33.9, 151.2]];
  const { scenes } = window.gnuinuItems, R = Math.PI / 180;
  function light(t, lat, lon) { // 해의 높이로 네 시간대를 나눕니다
    const day = t / 864e5 - 10957.5, g = (357.53 + 0.98560028 * day) * R, l = (280.46 + 0.98564736 * day) * R + (1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R;
    const ra = Math.atan2(Math.cos(23.44 * R) * Math.sin(l), Math.cos(l)), dec = Math.asin(Math.sin(23.44 * R) * Math.sin(l)), h = (280.4606 + 360.9856473 * day + lon) * R - ra;
    const alt = Math.asin(Math.sin(lat * R) * Math.sin(dec) + Math.cos(lat * R) * Math.cos(dec) * Math.cos(h)) / R;
    return alt > 9 ? 'day' : alt < -7 ? 'night' : Math.sin(h) < 0 ? 'dawn' : 'dusk';
  }
  const clock = (zone) => { // 이 기기의 날짜와 다르면 어제, 내일을 붙입니다
    const f = (tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, dateStyle: 'short' }).format(new Date()), a = f(zone), b = f(undefined);
    return `${a < b ? talk('ago') : a > b ? talk('ahead') : ''}${new Intl.DateTimeFormat(Lang.locale(), { timeZone: zone, hour: 'numeric', minute: '2-digit' }).format(new Date())}`;
  };
  const rows = PLACES.map(([id, name, zone, lat, lon]) => {
    const x = scenes.find((q) => q.id === id), img = el('img', { alt: '', width: 88, height: 66, loading: 'lazy' }), time = el('time'), a = el('a', {}, img, el('b', {}, name), time);
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || !window.gnuinuStage.visit) return;
      if (window.gnuinuStage.visit({ ...x, time: a.dataset.time, line: talk('nowAt', clock(zone)), href: a.getAttribute('href'), pic: a.dataset.time === x.time ? '' : `${id}-${a.dataset.time}-l` })) e.preventDefault();
    });
    $('places').append(el('li', {}, a));
    return () => {
      const part = light(Date.now(), lat, lon);
      time.textContent = clock(zone);
      if (a.dataset.time === part) return;
      a.dataset.time = part; img.src = `clips/${id}-${part}-s.webp`; a.href = x.href.replace(/time=\w+/, `time=${part}`);
    };
  });
  const draw = () => { drawFortune(); try { rows.forEach((f) => f()); } catch { $('world-now').hidden = true; } };
  draw();
  addEventListener('langchange', draw);
  // 분이 바뀔 때 맞춰 고칩니다.
  let tick;
  const next = () => { clearTimeout(tick); if (!document.hidden) tick = setTimeout(() => { draw(); next(); }, 60050 - (Date.now() % 60000)); };
  next();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) draw(); next(); });
})();
