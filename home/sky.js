/* 오늘의 하늘: 하루 24시간의 하늘빛을 가로로 펼치고 해와 달이 지나는 길을 얹습니다. 계산은 sea/js/sky.js 를 같이 씁니다. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id), S = window.SeaSky, { talk } = window.Lang;
  const canvas = $('sky-map'), g = canvas.getContext('2d'), hand = $('sky-time');
  if (!S || !g) { $('sky').hidden = true; return; }
  // 해 높이마다 하늘 꼭대기와 지평선의 색
  const TONES = [[-18, [6, 10, 28], [13, 21, 52]], [-10, [13, 22, 62], [44, 44, 104]], [-5, [34, 46, 110], [172, 92, 128]], [-1, [62, 90, 160], [242, 142, 96]], [4, [86, 140, 208], [255, 208, 146]], [12, [70, 144, 226], [190, 224, 248]], [45, [44, 124, 224], [168, 216, 250]]];
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), rgb = (c) => `rgb(${c.map(Math.round).join()})`;
  function tone(alt) {
    if (alt <= TONES[0][0]) return TONES[0].slice(1);
    for (let i = 1; i < TONES.length; i++) if (alt < TONES[i][0]) { const a = TONES[i - 1], b = TONES[i], k = (alt - a[0]) / (b[0] - a[0]); return [mix(a[1], b[1], k), mix(a[2], b[2], k)]; }
    return TONES.at(-1).slice(1);
  }
  window.gnuinuTone = tone; // 큰 창문의 하루 띠도 같은 색을 씁니다
  const MIN = 6e4, DAY = 1440, place = S.zonePlace(), stars = Array.from({ length: 150 }, (_, i) => { const r = (n) => { const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); }; return [r(1), r(2), 0.4 + r(3) * 0.9]; });
  let day = null, picked = null, backdrop = null;

  // 자정부터 5분마다 해와 달의 높이. 지평선을 지나는 때는 그 사이에서 다시 좁혀 찾습니다.
  function measure() {
    const d = new Date(), start = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    if (day && day.start === start) return;
    const sun = [], moon = [];
    for (let m = 0; m <= DAY; m += 5) { sun.push(S.sun(start + m * MIN, place.lat, place.lon).alt); moon.push(S.moon(start + m * MIN, place.lat, place.lon).alt); }
    const meet = (list, what, level, up) => {
      for (let i = 1; i < list.length; i++) if ((list[i - 1] < level) === up && (list[i] >= level) === up) {
        let a = (i - 1) * 5, b = i * 5;
        for (let n = 0; n < 12; n++) { const c = (a + b) / 2; if ((S[what](start + c * MIN, place.lat, place.lon).alt >= level) === up) b = c; else a = c; }
        return start + b * MIN;
      }
      return null;
    };
    const length = (from) => { const up = S.crossing(from, place.lat, place.lon, -0.833, false), down = S.crossing(from, place.lat, place.lon, -0.833, true); return up.exact && down.exact ? down.ms - up.ms : null; };
    const yesterday = length(start - DAY * MIN), today = length(start);
    day = { start, sun, moon, rise: meet(sun, 'sun', -0.833, true), set: meet(sun, 'sun', -0.833, false), up: meet(moon, 'moon', -0.3, true), down: meet(moon, 'moon', -0.3, false), length: today, change: today && yesterday ? today - yesterday : null };
    backdrop = null;
  }
  const at = (list, m) => { const i = Math.min(list.length - 2, Math.floor(m / 5)); return list[i] + (list[i + 1] - list[i]) * (m / 5 - i); };

  // 달: 밝은 반원과 어둠의 경계를 두 호로 그립니다.
  function moonShape(c, x, y, r, phase, light) {
    c.save(); c.translate(x, y); if (place.lat < 0) c.rotate(Math.PI);
    c.beginPath(); c.arc(0, 0, r, 0, 7); c.fillStyle = 'rgba(200,214,240,.2)'; c.fill();
    const full = phase % 1, right = full < 0.5, k = Math.cos(full * 2 * Math.PI);
    c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, !right);
    c.ellipse(0, 0, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, right ? k > 0 : k < 0);
    c.fillStyle = light; c.fill();
    c.clip(); c.fillStyle = 'rgba(120,130,150,.28)';
    for (const [a, b, q] of [[-0.3, -0.35, 0.3], [0.12, -0.42, 0.2], [-0.42, 0.08, 0.24], [0.3, 0.02, 0.2], [-0.05, 0.2, 0.16]]) { c.beginPath(); c.arc(a * r, b * r, q * r, 0, 7); c.fill(); }
    c.restore();
  }

  let W = 0, H = 0, ratio = 1;
  const px = (m) => (m / DAY) * W, ground = () => H * 0.74, py = (alt) => ground() - Math.sin(Math.max(-90, Math.min(90, alt)) * Math.PI / 180) * H * (alt > 0 ? 0.62 : 0.2);
  function paintBackdrop() {
    backdrop = Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height });
    const c = backdrop.getContext('2d'), base = ground(); c.scale(ratio, ratio);
    for (let x = 0; x < W; x += 1) {
      const [top, low] = tone(at(day.sun, (x / W) * DAY)), f = c.createLinearGradient(0, 0, 0, base);
      f.addColorStop(0, rgb(top)); f.addColorStop(0.55, rgb(mix(top, low, 0.42))); f.addColorStop(1, rgb(low));
      c.fillStyle = f; c.fillRect(x, 0, 1.6, base + 1);
    }
    for (const [u, v, r] of stars) { const dark = Math.min(1, Math.max(0, (-5 - at(day.sun, u * DAY)) / 9)); if (dark) { c.globalAlpha = dark * (0.35 + 0.5 * r) * (1 - v * 0.7); c.fillStyle = '#fff'; c.beginPath(); c.arc(u * W, v * base, r * 0.9, 0, 7); c.fill(); } }
    c.globalAlpha = 1;
    // 언덕 두 겹. 그 시각의 하늘빛을 조금 머금습니다.
    const hill = (x, n) => (n ? 0.055 * Math.sin(x * 0.0085 + 2) + 0.03 * Math.sin(x * 0.021) + 0.02 : 0.05 * Math.sin(x * 0.006 + 0.4) + 0.035 * Math.sin(x * 0.0172 + 1) - 0.05);
    for (let n = 0; n < 2; n++) for (let x = 0; x < W; x += 1) {
      const [top, low] = tone(at(day.sun, (x / W) * DAY)), y = base + hill(x, n) * H + n * H * 0.09;
      c.fillStyle = rgb(mix(mix(low, top, 0.5), [16, 24, 46], n ? 0.78 : 0.58)); c.fillRect(x, y, 1.6, H - y);
    }
  }
  function road(list, dash, color, width) {
    g.save(); g.beginPath(); g.rect(0, 0, W, ground() + 1); g.clip(); g.beginPath();
    for (let m = 0; m <= DAY; m += 5) { const y = py(list[m / 5]); m ? g.lineTo(px(m), y) : g.moveTo(px(m), y); }
    g.setLineDash(dash); g.lineCap = 'round'; g.lineWidth = width; g.strokeStyle = color; g.stroke(); g.restore();
  }
  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight, q = Math.min(2, devicePixelRatio || 1);
    if (!w || !h) return;
    measure();
    if (w !== W || h !== H || q !== ratio) { W = w; H = h; ratio = q; canvas.width = Math.round(W * q); canvas.height = Math.round(H * q); backdrop = null; }
    if (!backdrop) paintBackdrop();
    const m = picked ?? (Date.now() - day.start) / MIN, now = day.start + m * MIN, x = px(m), sun = at(day.sun, m), moon = at(day.moon, m), phase = S.moon(now, place.lat, place.lon).phase;
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(backdrop, 0, 0); g.setTransform(ratio, 0, 0, ratio, 0, 0);
    road(day.sun, [], 'rgba(255,255,255,.8)', 2); road(day.moon, [1, 6], 'rgba(255,255,255,.6)', 2);
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke();
    if (moon > -2) moonShape(g, x, py(moon), Math.min(15, H * 0.09), phase, '#f4f1e4');
    const y = py(sun), glow = g.createRadialGradient(x, y, 2, x, y, 40);
    g.save(); if (sun < 0) g.globalAlpha = 0.45;
    if (sun > -1) { glow.addColorStop(0, 'rgba(255,240,190,.9)'); glow.addColorStop(1, 'rgba(255,220,150,0)'); g.fillStyle = glow; g.fillRect(x - 40, y - 40, 80, 80); }
    g.beginPath(); g.arc(x, y, Math.min(12, H * 0.07), 0, 7); g.fillStyle = sun > -1 ? '#fff6d8' : '#ffcf7a'; g.fill(); g.restore();
    const clock = (ms) => new Intl.DateTimeFormat(Lang.locale(), { hour: 'numeric', minute: '2-digit' }).format(ms), alt = Math.round(sun);
    const text = talk(sun > -0.9 ? 'sunUp' : 'sunDown', clock(now), Math.abs(alt));
    $('sky-now').textContent = text; hand.setAttribute('aria-valuetext', text); if (picked === null) hand.value = Math.round(m);
    // 이름표는 화면 밖으로 나가지 않게 붙듭니다.
    const tag = $('sky-now'), half = tag.offsetWidth / 2; tag.style.translate = `${Math.max(8, Math.min(W - half * 2 - 8, x - half))}px 0`;
    $('sky-rise').textContent = day.rise ? clock(day.rise) : talk('none'); $('sky-set').textContent = day.set ? clock(day.set) : talk('none');
    $('sky-long').textContent = day.length ? talk('hm', Math.floor(day.length / 36e5), Math.round((day.length % 36e5) / MIN) % 60) : talk('none');
    $('sky-change').textContent = day.change === null ? '' : talk('longer', Math.round(day.change / 1000));
    $('sky-moon').textContent = talk('moonName', phase); $('sky-up').textContent = [day.up && talk('moonUp', clock(day.up)), day.down && talk('moonDown', clock(day.down))].filter(Boolean).join({ ja: '、', zh: '，' }[Lang.id] || ', ');
    const icon = $('moon-disc'), c = icon.getContext('2d'); icon.width = icon.height = 40 * q; c.scale(q, q); c.beginPath(); c.arc(20, 20, 20, 0, 7); c.fillStyle = '#141d3f'; c.fill(); moonShape(c, 20, 20, 15, phase, '#f4f1e4');
    $('sky-where').textContent = talk('skyAt', S.zoneName(Lang.locale()).replace(/^(GMT|UTC).*/, ''));
  }
  hand.addEventListener('input', () => { picked = +hand.value; draw(); });
  const back = () => { picked = null; draw(); };
  hand.addEventListener('blur', back); hand.addEventListener('pointerup', () => { clearTimeout(back.timer); back.timer = setTimeout(back, 2600); }); hand.addEventListener('pointerdown', () => clearTimeout(back.timer));
  new ResizeObserver(draw).observe(canvas);
  addEventListener('langchange', draw); document.addEventListener('visibilitychange', () => { if (!document.hidden) draw(); });
  setInterval(() => { if (!document.hidden && picked === null) draw(); }, 6e4);
})();
