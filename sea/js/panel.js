(() => {
  'use strict';
  const { Sea, SeaSky: Sky } = window;
  if (!Sea) return;
  const $ = (id) => document.getElementById(id), body = document.body, noun = body.dataset.noun, object = noun + ((noun.charCodeAt(noun.length - 1) - 0xac00) % 28 ? '을' : '를');
  const read = (k) => { try { return localStorage.getItem(`gnuinu:sea:${k}`); } catch { return null; } };
  const write = (k, v) => { try { v === null ? localStorage.removeItem(`gnuinu:sea:${k}`) : localStorage.setItem(`gnuinu:sea:${k}`, v); } catch {} };
  const midnight = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return +d; };
  const hm = (ms) => new Date(ms).toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
  const pick = (name) => document.querySelector(`input[name=${name}]:checked`).value;
  let live = null, failed = false, exact = false;

  /* 시간: '지금'이 아니면 오늘의 그 순간에 머뭅니다 */
  function moment(kind) {
    const { lat, lon } = Sea.world.place, day = midnight(), at = (h, evening) => Sky.crossing(day, lat, lon, h, evening).ms;
    if (kind === 'dawn') return at(2.4, false);
    if (kind === 'dusk') return at(2.4, true);
    if (kind === 'day') return (at(-0.8, false) + at(-0.8, true)) / 2;
    return at(-0.8, true) + 3.2 * 36e5;
  }
  // 빠른 하루: 지금 보이는 시각에서 이어서 6분에 하루가 지나갑니다.
  function applyTime(len = 5) {
    const k = pick('time'), t0 = Date.now(), from = Sea.world.ms, ms = k === 'now' || k === 'fast' ? 0 : moment(k);
    Sea.setClock(k === 'now' ? () => Date.now() : k === 'fast' ? () => from + (Date.now() - t0) * 240 : () => ms, k === 'fast' ? 0 : len); show();
  }

  /* 날씨 */
  function applySky(quick) {
    const k = pick('sky'), temp = live ? live.temp : 15;
    if (k === 'now') Sea.setWeather(live || { ...Sky.KINDS.clear, wind: 2, temp }, quick);
    else Sea.setWeather({ ...Sky.KINDS[k], wind: k === 'rain' ? 3.5 : 2, temp: k === 'snow' ? Math.min(temp, -2) : k === 'rain' ? Math.max(temp, 4) : temp }, quick);
    show();
  }
  async function loadWeather(quick) {
    try { live = await Sky.weather(Sea.world.place); failed = false; } catch { failed = true; }
    if (!failed) applySky(quick); else show();
  }

  /* 글자 */
  function show() {
    const time = pick('time'), sky = pick('sky'), name = { dawn: '해돋이', day: '한낮', dusk: '노을', night: '밤', fast: '빠른 하루' }[time];
    $('clock').textContent = new Date().toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
    const weather = sky !== 'now' ? `${{ clear: '맑은', partly: '구름 낀', rain: '비 오는', snow: '눈 오는', fog: '안개 낀' }[sky]} ${noun}` : live ? `${live.name}, ${Math.round(live.temp)}도` : failed ? `날씨를 받지 못해 맑은 ${object} 보여 드립니다` : '날씨를 확인하는 중입니다';
    $('state').textContent = name ? `${name}, ${weather}` : weather;
    const { lat, lon } = Sea.world.place, day = midnight(), up = Sky.crossing(day, lat, lon, -0.833, false), down = Sky.crossing(day, lat, lon, -0.833, true), n = Date.now();
    const sun = !up.exact || !down.exact ? '' : n < up.ms ? `해돋이 ${hm(up.ms)}` : n < down.ms ? `해넘이 ${hm(down.ms)}` : `오늘 해는 ${hm(down.ms)}에 졌습니다`;
    const zone = Sky.zoneName(); $('where').textContent = [exact ? '내 위치 기준' : zone ? `${zone} 시간대 기준` : '', sun].filter(Boolean).join(', ');
  }

  /* 위치 */
  const locate = $('locate');
  function whenLocated(p) { Sea.world.place = { lat: Math.round(p.coords.latitude * 10) / 10, lon: Math.round(p.coords.longitude * 10) / 10, exact: true }; exact = true; locate.textContent = '내 위치에 맞췄습니다'; applyTime(3); loadWeather(); }
  if (!navigator.geolocation) locate.hidden = true;
  locate.addEventListener('click', () => {
    locate.textContent = '위치를 확인하는 중입니다';
    navigator.geolocation.getCurrentPosition((p) => { write('here', '1'); whenLocated(p); }, (e) => { locate.textContent = e.code === 1 ? '브라우저에서 위치를 허용해 주세요' : '위치를 찾지 못했습니다. 다시 누르기'; }, { timeout: 15000, maximumAge: 36e5 });
  });
  // 전에 허용한 사람은 다시 묻지 않고 맞춥니다.
  if (read('here') && navigator.permissions) navigator.permissions.query({ name: 'geolocation' }).then((s) => { if (s.state === 'granted') navigator.geolocation.getCurrentPosition(whenLocated, () => {}, { timeout: 15000, maximumAge: 36e5 }); }).catch(() => {});

  /* 전체 화면: 켜져 있는 동안 화면이 꺼지지 않게 합니다 */
  const full = $('full'), root = document.documentElement, isFull = () => document.fullscreenElement || document.webkitFullscreenElement;
  full.hidden = !(root.requestFullscreen || root.webkitRequestFullscreen);
  let lock = null;
  const awake = async () => { try { if (isFull() && !document.hidden) lock = lock && !lock.released ? lock : await navigator.wakeLock.request('screen'); else if (lock) { await lock.release(); lock = null; } } catch {} };
  const toggle = () => { const r = isFull() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (root.requestFullscreen || root.webkitRequestFullscreen).call(root); if (r && r.catch) r.catch(() => {}); };
  full.addEventListener('click', toggle);
  ['fullscreenchange', 'webkitfullscreenchange'].forEach((n) => document.addEventListener(n, () => { full.textContent = isFull() ? '전체 화면 끝내기' : '전체 화면'; if (isFull()) open(false); awake(); wake(); }));

  /* 둘러보기 */
  const more = $('more'), panel = $('panel');
  function open(on) { panel.hidden = !on; more.setAttribute('aria-expanded', on); more.textContent = on ? '닫기' : '둘러보기'; body.classList.toggle('open', on); wake(); }
  more.addEventListener('click', () => open(panel.hidden));
  $('view').addEventListener('click', () => { if (!panel.hidden) open(false); });
  $('times').addEventListener('change', () => { write('time', pick('time') === 'now' ? null : pick('time')); applyTime(); });
  $('skies').addEventListener('change', () => { write('sky', pick('sky') === 'now' ? null : pick('sky')); applySky(); });
  const keep = $('keep'); keep.checked = read('keep') === '1'; body.classList.toggle('keep', keep.checked);
  keep.addEventListener('change', () => { write('keep', keep.checked ? '1' : null); body.classList.toggle('keep', keep.checked); });
  // 주소에 시간이나 날씨가 있으면(?time=night) 저장된 값보다 먼저 씁니다. 이때는 저장하지 않습니다.
  const asked = new URLSearchParams(location.search), first = (k) => asked.get(k) || read(k);
  [['time', 'times'], ['sky', 'skies']].forEach(([k]) => { const el = first(k) && document.querySelector(`input[name=${k}][value="${CSS.escape(first(k))}"]`); if (el) el.checked = true; });

  /* 풍경: 열 때마다 새로 정하고, 주소 끝의 값이 있으면 그 풍경을 엽니다 */
  const fromHash = () => { const m = /^#([0-9a-z]{1,6})$/.exec(location.hash); return m ? parseInt(m[1], 36) : 0; };
  const kinds = $('kinds'), sorts = Sea.kinds || [], roll = () => { const r = 1 + Math.floor(Math.random() * 2176782335 * 0.99), k = kinds ? sorts.indexOf(pick('kind')) : -1; return sorts.length ? r - (r % 64) + 64 + (k < 0 ? r % sorts.length : k) : r; }, view = $('view'), again = $('again'), share = $('share');
  let seed = 0, born = Date.now(), busy = false, next = 0;
  const named = (w) => { view.setAttribute('aria-label', w.label); share.textContent = '이 풍경 주소 복사'; };
  async function change(s) { if (busy) { next = s; return; } busy = true; seed = s; born = Date.now(); const w = await Sea.change(s); named(w); busy = false; if (next) { const n = next; next = 0; change(n); } }
  again.addEventListener('click', () => { if (location.hash) history.replaceState(null, '', location.pathname); change(roll()); });
  // 고른 풍경은 다음에 열 때도 이어집니다.
  if (kinds) {
    const name = `kind:${body.dataset.world}`, el = read(name) && kinds.querySelector(`input[value="${CSS.escape(read(name))}"]`); if (el) el.checked = true;
    kinds.addEventListener('change', () => { const k = pick('kind'); write(name, k === 'all' ? null : k); if (k !== 'all' && sorts[(seed % 64) % sorts.length] !== k) again.click(); });
  }
  addEventListener('hashchange', () => { if (fromHash()) change(fromHash()); });
  share.addEventListener('click', async () => { const url = `${location.origin}${location.pathname}#${seed.toString(36)}`; try { await navigator.clipboard.writeText(url); share.textContent = '주소를 복사했습니다'; } catch { location.hash = seed.toString(36); share.textContent = '주소창의 주소를 복사해 주세요'; } });
  // 그림으로 저장: 휴대폰은 공유 창(사진에 저장), 컴퓨터는 파일로 내려받습니다.
  const saver = (button, tag, draw) => {
    if (!button) return; const label = button.textContent; let ready = null, timer = 0;
    const say = (t, ms = 2600) => { button.textContent = t; clearTimeout(timer); if (ms) timer = setTimeout(() => { button.textContent = label; ready = null; }, ms); };
    button.addEventListener('click', async () => {
      if (button.disabled) return; let file = ready; ready = null;
      if (!file) {
        button.disabled = true; say('그리는 중', 0); await new Promise((r) => setTimeout(r, 60));
        const d = new Date(), two = (n) => String(n).padStart(2, '0'), blob = await draw().catch(() => null); button.disabled = false; if (!blob) return say('저장하지 못했습니다');
        file = new File([blob], `gnuinu-${location.pathname.split('/')[1]}${tag}-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.jpg`, { type: 'image/jpeg' });
      }
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file] }); return say(label, 1); } catch (err) { if (err.name === 'AbortError') return say(label, 1); if (err.name === 'NotAllowedError') { say('눌러서 저장하기', 60000); ready = file; return; } } // 그리는 데 오래 걸리면 한 번 더 눌러야 공유 창이 열립니다
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); say('저장했습니다');
    });
  };
  saver($('photo'), '', () => Sea.photo()); saver($('photo4k'), '-4k', async () => { const r = await Sea.large(); return r && r.blob; });
  const hourly = $('hourly'); hourly.checked = read('hourly') === '1'; hourly.addEventListener('change', () => { write('hourly', hourly.checked ? '1' : null); born = Date.now(); });
  setInterval(() => { if (hourly.checked && !document.hidden && Date.now() - born > 36e5) change(roll()); }, 20000);

  /* 가만히 두면 풍경만 남습니다 */
  let timer, px = -1, py = -1;
  function wake() { body.classList.remove('idle'); clearTimeout(timer); timer = setTimeout(() => { if (panel.hidden && !document.querySelector('.ui:focus-visible, .ui :focus-visible')) body.classList.add('idle'); else wake(); }, 4500); }
  addEventListener('pointermove', (e) => { if (Math.abs(e.clientX - px) + Math.abs(e.clientY - py) > 2) wake(); px = e.clientX; py = e.clientY; });
  ['pointerdown', 'keydown', 'focusin'].forEach((n) => addEventListener(n, wake));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { open(false); more.focus(); } });

  document.addEventListener('visibilitychange', () => { if (!document.hidden) { awake(); if (Date.now() - checked > 9e5) refresh(); show(); } });
  let checked = Date.now(), dayKey = midnight();
  function refresh() { checked = Date.now(); loadWeather(); }
  setInterval(() => { show(); if (midnight() !== dayKey) { dayKey = midnight(); if (!['now', 'fast'].includes(pick('time'))) applyTime(3); } if (!document.hidden && Date.now() - checked > (failed ? 12e4 : 9e5)) refresh(); }, 10000);

  seed = fromHash() || roll(); named(Sea.start(seed)); applyTime(0); applySky(true); loadWeather(true); wake();
})();
