(() => {
  'use strict';
  const { Sea, SeaSky: Sky, Lang } = window, { t } = Lang;
  if (!Sea) return;
  const $ = (id) => document.getElementById(id), body = document.body, noun = body.dataset.noun, object = noun + ((noun.charCodeAt(noun.length - 1) - 0xac00) % 28 ? '을' : '를');
  const read = (k) => { try { return localStorage.getItem(`gnuinu:sea:${k}`); } catch { return null; } };
  const write = (k, v) => { try { v === null ? localStorage.removeItem(`gnuinu:sea:${k}`) : localStorage.setItem(`gnuinu:sea:${k}`, v); } catch {} };
  const midnight = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return +d; };
  const hm = (ms) => new Date(ms).toLocaleTimeString(Lang.locale(), { hour: 'numeric', minute: '2-digit' });
  const pick = (name) => document.querySelector(`input[name=${name}]:checked`).value;
  const airless = !$('skies'); // 우주에는 날씨 줄이 없고, 날씨도 받지 않습니다
  let live = null, failed = false, exact = false, world = null;
  // 단추의 그림을 상태(그리는 중, 끝남)에 맞춰 바꾸고, 결과는 한 줄로 알립니다.
  let hush = 0;
  const say = (ko, ms = 2800) => { $('said').textContent = t(ko); clearTimeout(hush); if (ko && ms) hush = setTimeout(() => { $('said').textContent = ''; }, ms); };
  function mark(b, on) {
    const use = b.querySelector('use'), old = b.dataset.icon || (b.dataset.icon = use.getAttribute('href')); clearTimeout(b.timer);
    if (on) b.dataset.on = on; else delete b.dataset.on;
    use.setAttribute('href', on === 'busy' || on === 'done' ? old.replace(/#.*/, `#${on}`) : old);
    if (on === 'done') b.timer = setTimeout(() => mark(b), 2000);
  }

  /* 시간: '지금'이 아니면 오늘의 그 순간에 머뭅니다 */
  function moment(kind) {
    const { lat, lon } = Sea.world.place, day = midnight(), at = (h, evening) => Sky.crossing(day, lat, lon, h, evening).ms;
    if (kind === 'dawn') return at(2.4, false);
    if (kind === 'dusk') return at(2.4, true);
    if (kind === 'day') return (at(-0.8, false) + at(-0.8, true)) / 2;
    return at(-0.8, true) + 3.2 * 36e5;
  }
  // 1월 1일: 먼저 새해 첫 해가 뜨는 것을 보고 나서 지금 시각으로 옮겨 갑니다. 시간이나 날씨를 고르면 바로 끝냅니다
  let dawning = 0;
  function firstSun() {
    const { lat, lon } = Sea.world.place, day = midnight(), a = Sky.crossing(day, lat, lon, -3.5, false).ms, b = Sky.crossing(day, lat, lon, 5, false).ms, from = dawning ? 0 : Date.now();
    if (from) { firstSun.at = from; Sea.setWeather({ ...Sky.KINDS.clear, cover: 0.3, wind: 2 }, true); dawning = setTimeout(() => { settle(); applyTime(7); applySky(); }, 34000); }
    Sea.setClock(() => a + (b - a) * Math.min(1, (Date.now() - firstSun.at) / 30000), 0); show();
  }
  const settle = () => { clearTimeout(dawning); dawning = 0; };
  // 빠른 하루: 지금 보이는 시각에서 이어서 6분에 하루가 지나갑니다.
  function applyTime(len = 5) {
    if (dawning) return show();
    const k = pick('time'), t0 = Date.now(), from = Sea.world.ms, ms = k === 'now' || k === 'fast' ? 0 : moment(k);
    Sea.setClock(k === 'now' ? () => Date.now() : k === 'fast' ? () => from + (Date.now() - t0) * 240 : () => ms, k === 'fast' ? 0 : len); show();
  }

  /* 날씨 */
  function applySky(quick) {
    if (airless || dawning) return show();
    const k = pick('sky'), temp = live ? live.temp : 15;
    if (k === 'now') Sea.setWeather(live || { ...Sky.KINDS.clear, wind: 2, temp }, quick);
    else Sea.setWeather({ ...Sky.KINDS[k], wind: k === 'rain' ? 3.5 : 2, temp: k === 'snow' ? Math.min(temp, -2) : k === 'rain' ? Math.max(temp, 4) : temp }, quick);
    show();
  }
  async function loadWeather(quick) {
    if (airless) return show();
    try { live = await Sky.weather(Sea.world.place); failed = false; } catch { failed = true; }
    if (!failed) applySky(quick); else show();
  }

  /* 글자 */
  function show() {
    const time = pick('time'), sky = airless ? 'clear' : pick('sky'), name = { dawn: '해돋이', day: '한낮', dusk: '노을', night: '밤', fast: '빠른 하루' }[time];
    $('clock').textContent = hm(Date.now());
    if (airless) return spaceText(name);
    if (Lang.en) return english(time, sky, name);
    const weather = sky !== 'now' ? `${{ clear: '맑은', partly: '구름 낀', rain: '비 오는', snow: '눈 오는', fog: '안개 낀' }[sky]} ${noun}` : live ? `${live.name}, ${Math.round(live.temp)}도` : failed ? `날씨를 받지 못해 맑은 ${object} 보여 드립니다` : '날씨를 확인하는 중입니다';
    $('state').textContent = dawning ? '새해 첫 해돋이' : name ? `${name}, ${weather}` : weather;
    const { lat, lon } = Sea.world.place, day = midnight(), up = Sky.crossing(day, lat, lon, -0.833, false), down = Sky.crossing(day, lat, lon, -0.833, true), n = dawning ? 0 : Date.now();
    const sun = !up.exact || !down.exact ? '' : n < up.ms ? `해돋이 ${hm(up.ms)}` : n < down.ms ? `해넘이 ${hm(down.ms)}` : `오늘 해는 ${hm(down.ms)}에 졌습니다`;
    const zone = Sky.zoneName(); $('where').textContent = [exact ? '내 위치 기준' : zone ? `${zone} 시간대 기준` : '', sun].filter(Boolean).join(', ');
  }

  /* 우주: 천체 이름과, 지금 지구에서 그곳까지의 거리 */
  function spaceText(name) {
    if (!world) return; const lit = world.time && name, own = t(world.name); $('state').textContent = lit ? `${own}, ${Lang.en ? t(name).toLowerCase() : name}` : own;
    const { lat, lon } = Sea.world.place, day = midnight(), up = Sky.crossing(day, lat, lon, -0.833, false), down = Sky.crossing(day, lat, lon, -0.833, true), n = Date.now(), km = world.km(), zone = Sky.zoneName(Lang.locale());
    if (world.here) { const sun = !up.exact || !down.exact ? '' : n < up.ms ? (Lang.en ? `sunrise ${hm(up.ms)}` : `해돋이 ${hm(up.ms)}`) : n < down.ms ? (Lang.en ? `sunset ${hm(down.ms)}` : `해넘이 ${hm(down.ms)}`) : Lang.en ? `the sun set at ${hm(down.ms)}` : `오늘 해는 ${hm(down.ms)}에 졌습니다`; const s = [exact ? (Lang.en ? 'Your location' : '내 위치 기준') : zone && (Lang.en ? zone : `${zone} 시간대 기준`), sun].filter(Boolean).join(', '); $('where').textContent = s && s[0].toUpperCase() + s.slice(1); return; }
    if (!km) { $('where').textContent = t(world.note); return; }
    const sec = km / 299792.458, comma = (x) => Math.round(x).toLocaleString(Lang.locale()), m = Math.floor(sec / 60), s = Math.round(sec % 60);
    if (Lang.en) { const v = Lang.us ? km / 1.609344 : km, unit = Lang.us ? 'miles' : 'km', far = v > 1e9 ? `${(v / 1e9).toFixed(2)} billion` : v > 1e6 ? `${(v / 1e6).toFixed(1)} million` : comma(Math.round(v / 100) * 100); $('where').textContent = `${far} ${unit} from Earth right now, ${m > 20 ? `${Math.round(sec / 60)} minutes` : m ? `${m} min ${s} s` : `${sec.toFixed(1)} seconds`} at the speed of light`; return; }
    const man = Math.round(km / 1e4), far = km > 1e8 ? `${Math.floor(man / 1e4)}억 ${comma(Math.round(man % 1e4 / 10) * 10)}만 km` : `${Math.floor(km / 1e4)}만 ${comma(Math.round(km % 1e4 / 100) * 100)}km`;
    $('where').textContent = `지금 지구에서 ${far}, 빛으로 ${m > 20 ? `${Math.round(sec / 60)}분` : m ? `${m}분 ${s}초` : `${sec.toFixed(1)}초`}`;
  }

  function english(time, sky, name) {
    const small = (s) => s[0].toLowerCase() + s.slice(1), deg = live && (Lang.us ? `${Math.round(live.temp * 1.8 + 32)}°F` : `${Math.round(live.temp)}°C`);
    const weather = sky !== 'now' ? { clear: 'Clear skies', partly: 'Some clouds', rain: 'Rain', snow: 'Snow', fog: 'Fog' }[sky] : live ? `${t(live.name)}, ${deg}` : failed ? 'No weather data, showing clear skies' : t('날씨를 확인하는 중입니다');
    $('state').textContent = dawning ? t('새해 첫 해돋이') : name ? `${t(name)}, ${small(weather)}` : weather;
    const { lat, lon } = Sea.world.place, day = midnight(), up = Sky.crossing(day, lat, lon, -0.833, false), down = Sky.crossing(day, lat, lon, -0.833, true), n = dawning ? 0 : Date.now();
    const sun = !up.exact || !down.exact ? '' : n < up.ms ? `sunrise ${hm(up.ms)}` : n < down.ms ? `sunset ${hm(down.ms)}` : `the sun set at ${hm(down.ms)}`;
    const line = [exact ? 'Your location' : Sky.zoneName(Lang.locale()), sun].filter(Boolean).join(', '); $('where').textContent = line && line[0].toUpperCase() + line.slice(1);
  }

  /* 위치 */
  const locate = $('locate');
  function whenLocated(p) { Sea.world.place = { lat: Math.round(p.coords.latitude * 10) / 10, lon: Math.round(p.coords.longitude * 10) / 10, exact: true }; exact = true; mark(locate, 'set'); if (dawning) firstSun(); applyTime(3); loadWeather(); }
  if (!navigator.geolocation) locate.hidden = true;
  locate.addEventListener('click', () => {
    mark(locate, 'busy');
    navigator.geolocation.getCurrentPosition((p) => { write('here', '1'); whenLocated(p); say('내 위치에 맞췄습니다'); }, (e) => { mark(locate, exact ? 'set' : ''); say(e.code === 1 ? '브라우저 설정에서 위치를 허용해 주세요' : '위치를 찾지 못했습니다', 4000); }, { timeout: 15000, maximumAge: 36e5 });
  });
  // 전에 허용한 사람은 다시 묻지 않고 맞춥니다.
  if (read('here') && navigator.permissions) navigator.permissions.query({ name: 'geolocation' }).then((s) => { if (s.state === 'granted') navigator.geolocation.getCurrentPosition(whenLocated, () => {}, { timeout: 15000, maximumAge: 36e5 }); }).catch(() => {});

  /* 전체 화면: 켜져 있는 동안 화면이 꺼지지 않게 합니다 */
  const full = $('full'), root = document.documentElement, isFull = () => document.fullscreenElement || document.webkitFullscreenElement;
  full.hidden = !(root.requestFullscreen || root.webkitRequestFullscreen);
  let lock = null;
  const awake = async () => { try { if (isFull() && !document.hidden) lock = lock && !lock.released ? lock : await navigator.wakeLock.request('screen'); else if (lock) { await lock.release(); lock = null; } } catch {} };
  const toggle = () => { const r = isFull() ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : (root.requestFullscreen || root.webkitRequestFullscreen).call(root); if (r && r.catch) r.catch(() => {}); };
  const fullName = () => { full.textContent = t(isFull() ? '전체 화면 끝내기' : '전체 화면'); };
  full.addEventListener('click', toggle);
  ['fullscreenchange', 'webkitfullscreenchange'].forEach((n) => document.addEventListener(n, () => { fullName(); if (isFull()) open(false); awake(); wake(); }));

  /* 둘러보기 */
  const more = $('more'), panel = $('panel');
  function open(on) { panel.hidden = !on; more.setAttribute('aria-expanded', on); more.textContent = t(on ? '닫기' : '둘러보기'); body.classList.toggle('open', on); wake(); }
  more.addEventListener('click', () => open(panel.hidden));
  $('view').addEventListener('click', () => { if (!panel.hidden) open(false); });
  $('times').addEventListener('change', () => { if (dawning) { settle(); applySky(); } write('time', pick('time') === 'now' ? null : pick('time')); applyTime(); });
  if (!airless) $('skies').addEventListener('change', () => { if (dawning) { settle(); applyTime(); } write('sky', pick('sky') === 'now' ? null : pick('sky')); applySky(); });
  const keep = $('keep'); keep.checked = read('keep') === '1'; body.classList.toggle('keep', keep.checked);
  keep.addEventListener('change', () => { write('keep', keep.checked ? '1' : null); body.classList.toggle('keep', keep.checked); });
  // 주소에 시간이나 날씨가 있으면(?time=night) 저장된 값보다 먼저 씁니다. 이때는 저장하지 않습니다.
  const asked = new URLSearchParams(location.search), first = (k) => asked.get(k) || read(k);
  [['time', 'times'], ['sky', 'skies']].forEach(([k]) => { const el = first(k) && document.querySelector(`input[name=${k}][value="${CSS.escape(first(k))}"]`); if (el) el.checked = true; });

  /* 풍경: 열 때마다 새로 정하고, 주소 끝의 값이 있으면 그 풍경을 엽니다 */
  const fromHash = () => { const m = /^#([0-9a-z]{1,6})$/.exec(location.hash); return m ? parseInt(m[1], 36) : 0; };
  // 모두 볼 때는 방금 본 곳이 잇달아 나오지 않게 고릅니다
  const kinds = $('kinds'), sorts = Sea.kinds || [], roll = () => { const r = 1 + Math.floor(Math.random() * 2176782335 * 0.99), k = kinds ? sorts.indexOf(pick('kind')) : -1, n = sorts.length; return n ? r - (r % 64) + 64 + (k >= 0 ? k : seed && n > 1 ? ((seed % 64) % n + 1 + r % (n - 1)) % n : r % n) : r; }, view = $('view'), again = $('again'), share = $('share');
  let seed = 0, born = Date.now(), busy = false, next = 0;
  const fresh = [], named = (w) => { world = w; if (airless) { $('times').hidden = !w.time; if (navigator.geolocation) locate.hidden = !w.here; show(); } view.setAttribute('aria-label', t(w.label)); view.removeAttribute('ko-aria-label'); fresh.forEach((f) => f()); if (window.SeaSound && window.SeaSound.scene) window.SeaSound.scene(sorts.length ? sorts[(seed % 64) % sorts.length] : 'sea'); };
  async function change(s) { if (busy) { next = s; return; } busy = true; seed = s; born = Date.now(); const w = await Sea.change(s); named(w); busy = false; if (next) { const n = next; next = 0; change(n); } }
  again.addEventListener('click', () => { if (location.hash) history.replaceState(null, '', location.pathname); change(roll()); });
  // 고른 풍경은 다음에 열 때도 이어집니다.
  if (kinds) {
    const name = `kind:${body.dataset.world}`, el = read(name) && kinds.querySelector(`input[value="${CSS.escape(read(name))}"]`); if (el) el.checked = true;
    kinds.addEventListener('change', () => { const k = pick('kind'); write(name, k === 'all' ? null : k); if (k !== 'all' && sorts[(seed % 64) % sorts.length] !== k) again.click(); });
  }
  addEventListener('hashchange', () => { if (fromHash()) change(fromHash()); });
  // 공유: 휴대폰은 공유 창, 컴퓨터는 주소 복사
  const phone = matchMedia('(pointer: coarse)');
  share.addEventListener('click', async () => {
    const url = `${location.origin}${location.pathname}#${seed.toString(36)}`;
    if (phone.matches && navigator.share) { try { await navigator.share({ title: document.title, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); mark(share, 'done'); say('주소를 복사했습니다'); } catch { location.hash = seed.toString(36); say('주소창의 주소를 복사해 주세요', 4000); }
  });
  // 그림으로 저장: 휴대폰은 공유 창(사진에 저장), 컴퓨터는 파일로 내려받습니다.
  const saver = (button, tag, draw) => {
    if (!button) return; let ready = null, busy = false; fresh.push(() => { if (ready) { ready = null; mark(button); say(''); } });
    button.addEventListener('click', async () => {
      if (busy) return; let file = ready; ready = null;
      if (!file) {
        busy = true; mark(button, 'busy'); await new Promise((r) => setTimeout(r, 60));
        const d = new Date(), two = (n) => String(n).padStart(2, '0'), blob = await draw().catch(() => null); busy = false; if (!blob) { mark(button); return say('저장하지 못했습니다'); }
        file = new File([blob], `gnuinu-${location.pathname.split('/')[1]}${tag}-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.jpg`, { type: 'image/jpeg' });
      }
      if (phone.matches && navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file] }); say(''); return mark(button, 'done'); } catch (err) { if (err.name === 'AbortError') { say(''); return mark(button); } if (err.name === 'NotAllowedError') { mark(button, 'ready'); say('다 그렸습니다. 한 번 더 누르면 저장합니다', 8000); ready = file; return; } } // 그리는 데 오래 걸리면 한 번 더 눌러야 공유 창이 열립니다
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); mark(button, 'done'); say('저장했습니다');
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

  addEventListener('langchange', () => { say(''); show(); fullName(); more.textContent = t(panel.hidden ? '둘러보기' : '닫기'); if (world) { view.setAttribute('aria-label', t(world.label)); view.removeAttribute('ko-aria-label'); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { awake(); if (Date.now() - checked > 9e5) refresh(); show(); } });
  let checked = Date.now(), dayKey = midnight();
  function refresh() { checked = Date.now(); loadWeather(); }
  setInterval(() => { show(); if (midnight() !== dayKey) { dayKey = midnight(); if (!['now', 'fast'].includes(pick('time'))) applyTime(3); } if (!document.hidden && Date.now() - checked > (failed ? 12e4 : 9e5)) refresh(); }, 10000);

  seed = fromHash() || roll(); named(Sea.start(seed)); applyTime(0); applySky(true); loadWeather(true); wake();
  // 숨은 재미: 장면이 찾았다고 알리면 한 줄로 보여 줍니다. 특별한 날에는 인사말을 건넵니다
  addEventListener('found', (e) => say(e.detail, 3600));
  const today = window.SeaDay && window.SeaDay.id; if (today) { if (today === 'newyear' && pick('time') === 'now') firstSun(); setTimeout(() => say({ newyear: '새해 복 많이 받으세요', seollal: '설날입니다. 새해 복 많이 받으세요', chuseok: '풍성한 한가위 보내세요', christmas: '메리 크리스마스' }[today], 5200), 2200); }
})();
