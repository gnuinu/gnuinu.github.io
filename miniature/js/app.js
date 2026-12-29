// 미니어처 서울의 화면: 돌리기, 시각 눈금, 이름표, 장소로 내려가기
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id), { sin, cos, tan, min, max, abs, hypot, floor, round, PI, exp } = Math, TAU = PI * 2, mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => min(b, max(a, v)), ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const canvas = $('view'), body = document.body, { LIST } = window.MiniPlaces, L = window.Lang, asked = new URLSearchParams(location.search), calm = matchMedia('(prefers-reduced-motion: reduce)'), phone = matchMedia('(pointer: coarse)').matches && min(screen.width, screen.height) < 820;
  const embed = asked.has('embed'), tell = (n) => window.frameElement?.dispatchEvent(new Event(n)); if (embed) body.classList.add('embed'); // 홈 안에 놓일 때: 모형만 보이고, 1초에 30장만 그립니다
  const NAME = { palace: '경복궁', bukchon: '북촌', hangang: '한강공원', namsan: '남산', banpo: '반포대교', euljiro: '을지로 골목' };
  const NOTE = { palace: '근정전 앞마당에 하루의 첫 빛이 들어옵니다. 문 세 개를 지나야 닿는 곳입니다.', bukchon: '기와지붕이 비탈을 따라 내려가고, 그 끝에 남산이 서 있습니다.', hangang: '강 쪽으로 돗자리를 펴고, 해가 다리 뒤로 넘어가기를 기다립니다.', namsan: '탑에 불이 들어오면 도시가 한 바퀴 빙 둘러 켜집니다.', banpo: '다리 양옆에서 물줄기가 쏟아지고, 빛이 그 위를 천천히 지나갑니다.', euljiro: '낮에는 철물과 인쇄, 밤에는 탁자와 맥주잔이 골목을 채웁니다.' };
  // 이 시각부터 보여 줄 한마디
  const LINES = [[0, '막차는 떠났고, 간판은 아직 안 잡니다.'], [2, '택시 지붕의 불빛만 길을 압니다.'], [4, '첫차를 기다리는 사람이 벌써 있습니다.'], [5.5, '산부터 밝아집니다.'], [6.6, '궁궐 지붕에 해가 닿습니다.'], [8, '모두가 같은 열차를 타려고 합니다.'], [9.5, '골목은 조용하고, 카페는 문을 엽니다.'], [11.6, '점심 줄이 건물보다 깁니다.'], [13.3, '해가 강을 건너갑니다.'], [15.3, '그림자가 길 하나를 건넜습니다.'], [16.8, '강가에 돗자리를 펴기 좋은 때입니다.'], [17.8, '퇴근길 위로 하늘이 식습니다.'], [18.8, '창문이 하나씩 켜집니다.'], [20, '다리가 물을 뿌립니다.'], [21.5, '골목은 이제 시작입니다.']];
  const day = (h) => ((h % 24) + 24) % 24, seoul = () => ((Date.now() / 36e5 + 9) % 24), say = (h) => new Intl.DateTimeFormat(L.locale(), { hour: L.id === 'en' ? 'numeric' : '2-digit', minute: '2-digit', hour12: L.id === 'en', hourCycle: L.id === 'en' ? undefined : 'h23', timeZone: 'UTC' }).format(new Date(round(day(h) * 60) * 6e4));
  const fail = () => { if (embed) tell('giveup'); body.classList.add('wait'); $('load').textContent = L.t('이 브라우저에서는 모형을 그릴 수 없습니다. WebGL 2 를 켜거나 다른 브라우저로 열어 보세요.'); };

  /* ---- 상태 ---- hour 는 24를 넘어 이어집니다. 카메라는 늘 그 시각의 눈금 앞에 섭니다 */
  let E = null, ratio = 0.5, hour = asked.has('hour') ? clamp(+asked.get('hour') || 0, 0, 23.99) : seoul(), goal = hour, live = !asked.has('hour'), spin = 0, tilt = 0, tiltTo = 0, zoom = 1, zoomTo = 1, play = false, hold = false, touched = 0, still = 0, clock = 0, before = 0;
  let swiped = false, at = null, was = null, f = 0, from = null, look = [0, 0], lookTo = [0, 0]; // at: 들어간 곳, f: 0 도시 .. 1 그곳, from: 곳에서 곳으로 갈 때 떠난 자리
  const overview = (h) => {
    const asp = E.aspect, tall = asp < 1, fov = tall ? 32 : 27, a = (h - 15) / 24 * TAU, e = clamp((tall ? 40 : 31) + tilt, 13, 66) * PI / 180, D = max(2380, 690 / (tan(fov * PI / 360) * asp)) * zoom, y = tall ? mix(-60, 10, 1 - zoom) : mix(26, 14, (1 - zoom) * 1.6);
    return { eye: [sin(a) * cos(e) * D, sin(e) * D + y, cos(a) * cos(e) * D], to: [0, y, 0], fov, near: D - 60, blur: 1.05 * min(2250 / D, clamp(D / 2250, 0.7, 1)), haze: 0, hour: h, zn: D * 0.2, zf: D + 6500 };
  };
  const spotView = (p) => { const asp = E.aspect, d = p.to.map((v, i) => v - p.eye[i]), r = hypot(d[0], d[2]), yaw = Math.atan2(d[0], d[2]) + look[0], pit = Math.atan2(d[1], r) + look[1], l = hypot(...d), side = look[0] * p.near * 0.12, c = [cos(yaw), 0, -sin(yaw)]; return { eye: p.eye.map((v, i) => v + c[i] * side), to: [p.eye[0] + sin(yaw) * cos(pit) * l, p.eye[1] + sin(pit) * l, p.eye[2] + cos(yaw) * cos(pit) * l], fov: asp < 1 ? p.fov * 1.42 : p.fov, near: p.near, blur: p.blur, haze: 0.00035, hour: p.hour, zn: 0.5, zf: 4000 }; };
  // 두 자리 사이: 멀리서는 빠르게, 가까이서는 천천히 다가갑니다
  const between = (a, b, t) => { const g = (x, y) => x * (y / x) ** t, k = (g(a.near, b.near) - a.near) / ((b.near - a.near) || 1), dh = ((b.hour - a.hour) % 24 + 36) % 24 - 12, pull = b.near < a.near ? k : t; return { eye: a.eye.map((v, i) => mix(v, b.eye[i], pull) + (i === 1 ? sin(t * PI) * 40 * (a.haze ? 1 : 0.4) : 0)), to: a.to.map((v, i) => mix(v, b.to[i], min(1, pull * 1.0))), fov: mix(a.fov, b.fov, t), near: g(a.near, b.near), blur: mix(a.blur, b.blur, t), haze: mix(a.haze, b.haze, t), hour: a.hour + dh * t, zn: max(0.5, g(a.zn, b.zn)), zf: mix(a.zf, b.zf, t) }; };

  /* ---- 이름표와 눈금 ---- */
  const tags = LIST.map((p) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'tag'; b.innerHTML = '<b><span></span><i></i></b>'; b.addEventListener('click', () => { if (!swiped) enter(p); }); $('tags').append(b); return { p, b, lift: 0 }; });
  const ticks = $('ticks'); for (let i = 0; i <= 96; i++) { const s = document.createElement('span'); s.style.left = `${i / 96 * 100}%`; if (i % 4 === 0) s.className = 'h'; ticks.append(s); } for (let h = 0; h <= 24; h += 3) { const s = document.createElement('em'); s.style.left = `${h / 24 * 100}%`; s.textContent = h; ticks.append(s); } LIST.forEach((p) => { const s = document.createElement('u'); s.style.left = `${p.hour / 24 * 100}%`; ticks.append(s); });
  const words = () => { tags.forEach(({ p, b }) => { b.querySelector('span').textContent = L.t(NAME[p.id]); b.querySelector('i').textContent = say(p.hour); }); if (E) ratio = E.title({ ko: '서울', en: 'SEOUL', ja: 'ソウル', zh: '首尔' }[L.id]); shown = ''; if (at) fill(at); wake(); };
  let shown = '', lineNow = '', night = null;
  const write = (h) => { const c = say(h); if (c !== shown) { shown = c; $('clock').textContent = c; $('hour').value = floor(day(h) * 60) % 1440; $('hour').setAttribute('aria-valuetext', c); const w = L.t(LINES.findLast(([t]) => day(h) >= t)[1]); if (w !== lineNow) { lineNow = w; $('line').textContent = w; } } };
  const placeTags = (v) => {
    const W = canvas.clientWidth, H = canvas.clientHeight, foot = $('city').getBoundingClientRect().top - 12, put = []; const list = tags.map((t) => { const q = E.project(v, E.pins[t.p.id]); t.x = q[0] * W; t.y = q[1] * H; t.w = t.w || t.b.offsetWidth; t.h = t.h || t.b.offsetHeight; return t; }).sort((a, b) => b.y - a.y);
    for (const t of list) { let up = 26; const x = clamp(t.x, t.w / 2 + 4, W - t.w / 2 - 4); for (let i = 0; i < 12; i++) { const y = t.y - up, hit = put.find((o) => abs(o[0] - x) < (o[2] + t.w) / 2 + 2 && abs(o[1] - y) < t.h - 2); if (!hit) break; up += t.h * 0.5; } put.push([x, t.y - up, t.w]); t.lift += (up - t.lift) * (still ? 1 : 0.2); if (!t.lift) t.lift = up; const y = t.y - t.lift; t.b.style.transform = `translate(${(x - t.w / 2).toFixed(1)}px,${(y - t.h).toFixed(1)}px)`; t.b.style.setProperty('--pole', `${t.lift.toFixed(1)}px`); t.b.style.visibility = y > foot || y < 70 ? 'hidden' : ''; const due = abs(((v.hour - t.p.hour) % 24 + 36) % 24 - 12) < 0.6; if (due !== t.due) { t.due = due; t.b.classList.toggle('due', due); } }
  };

  /* ---- 들어가고 나오기 ---- */
  const fill = (p) => { $('when').textContent = say(p.hour); $('name').textContent = L.t(NAME[p.id]); $('note').textContent = L.t(NOTE[p.id]); };
  let flight = null, focusBack = null;
  function enter(p, { push = true } = {}) {
    if (!E || at === p) return; hush(); setPlay(false); live = false; const now = pose(); if (!at) focusBack = tags.find((t) => t.p === p).b; from = now; at = p; look = [0, 0]; lookTo = [0, 0]; flight = calm.matches ? null : { t: 0, d: 2.5 }; if (calm.matches) from = null; body.classList.add('in'); $('card').hidden = true; void $('card').offsetWidth; fill(p); setTimeout(() => { if (at === p) { $('card').hidden = false; $('name').focus({ preventScroll: true }); } }, calm.matches ? 0 : 1500); if (push) history[history.state && history.state.at ? 'replaceState' : 'pushState']({ at: p.id }, '', `#${p.id}`); wake();
  }
  function leave() { if (!at) return; const now = pose(), h = at.hour; hour = goal = hour + (((h - hour) % 24 + 36) % 24 - 12); from = now; at = null; flight = calm.matches ? null : { t: 0, d: 2.1 }; if (calm.matches) from = null; $('card').hidden = true; body.classList.remove('in'); spin = 0; if (focusBack) { focusBack.focus({ preventScroll: true }); focusBack = null; } wake(); }
  const back = () => { if (history.state && history.state.at) history.back(); else { history.replaceState(null, '', location.pathname + location.search); leave(); } };
  addEventListener('popstate', () => { const p = LIST.find((q) => `#${q.id}` === location.hash); if (p) enter(p, { push: false }); else leave(); });
  const pose = () => { const v = at ? spotView(at) : overview(hour); return flight && from ? between(from, v, ease(flight.t)) : v; };

  /* ---- 한 장 ---- */
  const spots = new Float32Array(8).fill(-1); LIST.forEach((p, i) => { spots[i] = p.hour; }); let raf = 0, slow = 0, count = 0, drops = 0, weak = false;
  let rest = false; const wake = () => { still = 0; if (!raf && E && !rest) { before = 0; raf = requestAnimationFrame(tick); } };
  function tick(ms) {
    raf = 0; if (rest) return; const gap = before ? ms - before : 16, dt = min(gap, 60) / 1000; // 오래 두면 한 장씩 걸러 그립니다
    if (before && gap < 30 && (embed ? !hold && !flight : ms - touched > 25000 && !play && !flight)) { raf = requestAnimationFrame(tick); return; } before = ms; if (!calm.matches) clock += dt;
    let moving = hold || !!flight;
    if (flight) { flight.t += min(gap, 250) / 1000 / flight.d; if (flight.t >= 1) { flight = null; from = null; } }
    if (!at) {
      if (play) { goal += dt * 24 / 44; hour = goal; moving = true; } else if (live && !hold) { const n = seoul(); goal += ((n - goal) % 24 + 36) % 24 - 12; if (abs(goal - hour) < 0.004) hour = goal; }
      if (!hold && abs(spin) > 0.002) { goal += spin * dt; hour = goal; spin *= exp(-dt * 2.4); moving = true; } const d = goal - hour; if (abs(d) > 0.0005) { hour += d * (1 - exp(-dt * (embed && live ? 2 : 9))); if (abs(d) > 0.006) moving = true; } else hour = goal;
      for (const [a, b, s] of [[tilt, tiltTo, 'tilt'], [zoom, zoomTo, 'zoom']]) if (abs(a - b) > 0.0008) { const v = a + (b - a) * (1 - exp(-dt * 10)); if (s === 'tilt') tilt = v; else zoom = v; moving = true; }
    } else for (let i = 0; i < 2; i++) if (abs(look[i] - lookTo[i]) > 0.0003) { look[i] += (lookTo[i] - look[i]) * (1 - exp(-dt * 7)); moving = true; }
    if (calm.matches) { hour = goal; tilt = tiltTo; zoom = zoomTo; look = [...lookTo]; }
    const v = pose(), t = flight ? ease(flight.t) : 1, deep = at ? (from && from.haze > 0.0002 ? 1 : t) : flight ? 1 - t : 0, h = day(v.hour), asp = E.aspect, wide = min(asp < 1 ? 0.9 : 0.62, 0.46 / (asp * ratio)); f = deep;
    const far = E.project(v, [-sin((v.hour - 15) / 24 * TAU) * 620, 50, -cos((v.hour - 15) / 24 * TAU) * 620]), rise = 1 - far[1] + wide * asp * ratio * 0.72;
    const s = { ...v, shift: asp < 1 ? [0, -0.2 * deep] : [embed ? 0 : -0.2 * deep * clamp(asp - 1, 0, 1), 0], hour: h, t: 40 + clock, moving, spots, calm: calm.matches, dial: 1 - deep, word: [0.5, min(asp < 1 ? 0.86 : 0.975, rise), wide, clamp(1 - deep * 3, 0, 1)], jet: clamp(min(h - 19.2, 22.4 - h) * 2, 0, 1), shade: at && deep > 0.5 || !at && deep > 0.5 ? 260 : 0, rush: flight ? sin(PI * t) * 0.075 : 0, keep: calm.matches ? 32 : 7, mirror: !weak };
    if (at) was = at; if (s.shade) { s.focus = v.to; s.detail = was.eye; } const light = E.draw(s); write(at ? at.hour : hour); if (!at && deep < 0.5 && !embed) placeTags(v);
    if (light) { const n = light.lamp > 0.45 || light.bg[0] + light.bg[1] + light.bg[2] < 0.9; if (n !== night) { night = n; body.classList.toggle('night', n); document.querySelector('meta[name=theme-color]').content = n ? '#0f1736' : '#d9cfbd'; } }
    // 느린 기기에서는 해상도를 낮춥니다. 잠깐 바빴던 것이면 다시 올리고, 여러 번 되풀이되면 낮은 채로 둡니다. 일부러 걸러 그리는 동안은 재지 않습니다
    if (gap < 4000 && (embed || ms - touched < 25000 || play || flight)) { slow = mix(slow || min(gap, 60), min(gap, 300), 0.06); count += max(1, gap / 50); if (count > 45 && slow > (embed ? 48 : 34)) { const q = E.quality(); if (q > 0.5) E.quality(slow > 90 ? 0.5 : max(0.5, q * 0.82)); else weak = true; if (++drops > 3 && embed) { rest = true; tell('giveup'); return; } count = 0; slow = 0; } else if (count > 240 && slow < (embed ? 40 : 20) && drops < 7 && E.quality() < 1) { E.quality(min(1, E.quality() / 0.82)); count = 0; slow = 0; } }
    still = moving ? 0 : still + 1; if (!calm.matches || still < 34) raf = requestAnimationFrame(tick);
  }

  /* ---- 손 ---- */
  const hush = () => { $('hint').classList.add('off'); }, poke = () => { touched = performance.now(); wake(); };
  const setPlay = (on) => { play = on; $('play').setAttribute('aria-pressed', on); if (on) { live = false; spin = 0; hush(); poke(); } };
  const fingers = new Map(), grips = [canvas, $('tags')], grip = (n, f) => grips.forEach((g) => g.addEventListener(n, f)); let pinch = 0, last = 0, trail = 0; // 이름표에서 시작한 손짓도 돌리기로 받고, 움직이지 않았을 때만 들어갑니다
  grip('pointerdown', (e) => { if (e.button) return; trail = 0; swiped = false; if (e.target === canvas) canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); hold = true; spin = 0; last = e.timeStamp; pinch = 0; canvas.classList.add('hold'); if (!at) { live = false; setPlay(false); goal = hour; } poke(); });
  grip('pointermove', (e) => {
    const p = fingers.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; trail += abs(dx) + abs(dy); if (trail > 8 && !swiped && e.target !== canvas) { swiped = true; e.target.closest('.tag').setPointerCapture(e.pointerId); } p[0] = e.clientX; p[1] = e.clientY; poke();
    if (fingers.size > 1) { const [a, b] = [...fingers.values()], d = hypot(a[0] - b[0], a[1] - b[1]); if (pinch && !at) zoomTo = clamp(zoomTo * pinch / d, 0.42, 1); pinch = d; return; }
    if (at) { const k = 1.1 / canvas.clientHeight; lookTo = [clamp(lookTo[0] + dx * k, -0.36, 0.36), clamp(lookTo[1] + dy * k * 0.7, -0.10, 0.16)]; return; }
    const v = overview(hour), rad = 620 / (tan(v.fov * PI / 360) * v.near) * canvas.clientHeight / 2, dh = -dx / rad / TAU * 24, dt = max(e.timeStamp - last, 4) / 1000; last = e.timeStamp; goal += dh; hour = goal; spin = mix(spin, clamp(dh / dt, -26, 26), 0.35); tiltTo = clamp(tiltTo + dy * 0.12, -20, 32); if (abs(dx) > 2) hush();
  });
  const up = (e) => { if (!fingers.delete(e.pointerId)) return; pinch = 0; if (fingers.size) return; hold = false; canvas.classList.remove('hold'); if (embed && trail < 8 && e.type === 'pointerup') window.frameElement?.closest('a')?.click(); if (e.timeStamp - last > 90 || calm.matches) spin = 0; poke(); }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  if (!embed) grip('wheel', (e) => { e.preventDefault(); if (at) return; if (e.ctrlKey || abs(e.deltaY) > abs(e.deltaX)) zoomTo = clamp(zoomTo * exp(clamp(e.deltaY, -80, 80) * 0.0016), 0.42, 1); else { live = false; goal += e.deltaX * 0.006; } poke(); }, { passive: false });
  $('hour').addEventListener('input', (e) => { live = false; setPlay(false); spin = 0; const h = +e.target.value / 60; goal = hour + (((h - hour) % 24 + 36) % 24 - 12); shown = ''; hush(); poke(); });
  $('play').addEventListener('click', () => setPlay(!play)); $('today').addEventListener('click', () => { setPlay(false); spin = 0; live = true; hush(); poke(); }); $('back').addEventListener('click', back); $('next').addEventListener('click', () => enter(LIST[(LIST.indexOf(at) + 1) % LIST.length]));
  addEventListener('keydown', (e) => { if (e.altKey || e.ctrlKey || e.metaKey || /^(SELECT|INPUT)$/.test(e.target.tagName)) return; if (e.key === 'Escape' && at) { back(); return; } const x = { ArrowLeft: -1, ArrowRight: 1 }[e.key], y = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (!x && !y) return; e.preventDefault(); if (at) lookTo = [clamp(lookTo[0] - (x || 0) * 0.06, -0.36, 0.36), clamp(lookTo[1] + (y || 0) * 0.03, -0.10, 0.16)]; else { live = false; setPlay(false); goal += (x || 0) / 4; tiltTo = clamp(tiltTo + (y || 0) * 4, -20, 32); hush(); } poke(); });
  addEventListener('resize', () => { tags.forEach((t) => { t.w = t.h = 0; }); wake(); }); addEventListener('langchange', () => { tags.forEach((t) => { t.w = t.h = 0; }); words(); }); calm.addEventListener('change', wake); document.addEventListener('visibilitychange', () => { before = 0; count = 0; slow = 0; });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); E = null; if (embed) tell('giveup'); }); canvas.addEventListener('webglcontextrestored', () => location.reload());

  /* ---- 시작 ---- 안내 글이 먼저 보이도록 한 박자 쉬고 모형을 만듭니다 */
  words(); write(hour); requestAnimationFrame(() => setTimeout(() => {
    try { E = window.MiniEngine.create(canvas, { phone }); } catch (e) { console.error(e); } if (!E) return fail(); words(); touched = performance.now(); const p = LIST.find((q) => `#${q.id}` === location.hash); if (p) { at = p; body.classList.add('in'); fill(p); $('card').hidden = false; live = false; }
    if (!calm.matches && !p) { const h = goal; goal = h; hour = h - 2.6; } wake(); requestAnimationFrame(() => requestAnimationFrame(() => body.classList.remove('wait'))); setTimeout(hush, 12000);
    // 홈이 부르는 것들: turn 하루 돌리기, visit 장소로 내려가기(없으면 돌아오기), rest 안 보이는 동안 쉬기
    if (embed) { window.MiniHome = { turn(on) { if (at) return; setPlay(on); if (!on) { spin = 0; live = true; poke(); } }, visit(id) { const q = LIST.find((o) => o.id === id); if (q) enter(q, { push: false }); else if (at) { leave(); live = true; } }, rest(on) { rest = on; if (!on) wake(); } }; setTimeout(() => tell('ready'), 300); }
    if (asked.has('test')) window.Mini = { E, enter, leave, set: (h) => { live = false; goal = hour = h; wake(); }, get state() { return { hour, at: at && at.id, flight: !!flight, zoom, tilt, q: E.quality(), slow, load: E.load }; } };
  }, 30));
})();
