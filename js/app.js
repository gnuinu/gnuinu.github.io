// 알갱이의 움직임, 스크롤에 따른 장면 전환, 손가락과 마우스 입력.
(() => {
  const root = document.documentElement, body = document.body;
  const canvas = document.getElementById('stage');
  const sections = [...document.querySelectorAll('main > section')];
  const dots = [...document.querySelectorAll('.dots a')];
  const small = Math.min(innerWidth, innerHeight) < 600 || (navigator.hardwareConcurrency || 8) <= 4;
  const N = small ? 7100 : 14200;
  let view3d = null;
  try { view3d = createRenderer(canvas, N, small ? 1024 : 2048); } catch (e) { console.warn(e); }
  // 다음 단추는 방문 기록을 남기지 않고 넘어갑니다. 뒤로 가기가 장면마다 걸리지 않습니다.
  document.querySelectorAll('.next').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); document.querySelector(a.hash).scrollIntoView(); }));
  // 3D 를 쓸 수 없으면 알갱이 대신 그림을 보이고, 오른쪽 점은 직접 맞춥니다.
  function flat() {
    root.classList.remove('live'); root.classList.add('nogl');
    const away = (s) => { const r = s.getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - innerHeight / 2); };
    const mark = () => { const near = sections.reduce((a, b) => (away(b) < away(a) ? b : a)); dots.forEach((d) => d.toggleAttribute('aria-current', d.hash === `#${near.id}`)); };
    addEventListener('scroll', mark, { passive: true });
    mark();
  }
  if (!view3d) return flat(); // 글과 링크만으로도 쓸 수 있습니다.
  root.classList.add('live');
  document.getElementById('grain').textContent = N.toLocaleString('ko-KR');

  // 겉모습: 재질(skin), 색(hue), 글자 모양(cut), 움직임(move). 주소의 ?skin=liquid&hue=ocean, 전에 고른 값 순서로 정합니다.
  const DARK = { night: [0.1, 0.55], neon: [0.045, 0.6] }, KEYS = ['skin', 'hue', 'cut', 'move'];
  const look = document.getElementById('skin'), query = new URLSearchParams(location.search);
  const choices = (key) => [...look.querySelectorAll(`input[name=${key}]`)].map((r) => r.value).filter((v) => key !== 'skin' || view3d.ready(v));
  LOOK.skin = 'bead';
  for (const key of KEYS) {
    let kept = null; try { kept = localStorage.getItem('gnuinu:' + key); } catch {}
    LOOK[key] = [query.get(key), kept].find((v) => v && choices(key).includes(v)) || LOOK[key];
  }
  { let kept = null; try { kept = localStorage.getItem('gnuinu:text'); } catch {} LOOK.text = tidy(query.get('text') ?? kept); }
  LOOK.dark = LOOK.skin in DARK; LOOK.wet = LOOK.skin === 'liquid' || LOOK.skin === 'mercury';
  const hsl = (h, s, l) => '#' + [0, 8, 4].map((n) => { const k = (n + h / 30) % 12, v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(v * 255).toString(16).padStart(2, '0'); }).join('');
  // 장면의 배경. 색 조합을 고르면 같은 밝기에서 색만 바꾸고(글씨가 읽히는 범위 안에서), 밤과 네온은 어둡게 내립니다.
  function tones({ bg, ink, logo }) {
    const p = HUES[LOOK.hue];
    if (p.bg) {
      if (logo) bg = p.bg;
      else {
        const c = [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16) / 255), l = (Math.max(...c) + Math.min(...c)) / 2, white = parseInt(ink.slice(1, 3), 16) > 128;
        bg = hsl((p.hue + (l * 97) % 24 - 12 + 360) % 360, p.sat, white ? Math.min(0.3, l) : Math.max(0.8, l));
      }
    }
    if (!LOOK.dark) return { bg, ink };
    const c = [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16) / 255), hi = Math.max(...c), lo = Math.min(...c), [light, rich] = DARK[LOOK.skin];
    const s = hi === lo ? 0 : Math.min(rich, (hi - lo) / (1 - Math.abs(hi + lo - 1))), mid = (hi + lo) / 2, span = (hi - lo) / 2 || 1;
    const hex = c.map((v) => Math.round((light + ((v - mid) / span) * s * light) * 255).toString(16).padStart(2, '0')).join('');
    return { bg: `#${hex}`, ink: '#f4f5fb' };
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const F = () => new Float32Array(N);
  const F3 = () => new Float32Array(N * 3);
  let P = F3(), V = F3(), T = F3(), C = F3(), G = F3(), R = F(), Q = F();   // 위치, 속도, 목표, 색, 목표 색, 반지름, 목표 반지름
  const wait = F(), life = F(), data = new Float32Array(N * STRIDE);
  const labels = document.getElementById('labels');
  const cam = { rot: new Float32Array(9), x: 0, y: 0, scale: 1, bg: new Float32Array([0.85, 0.87, 0.92]) };
  const goal = { x: 0, y: 0, scale: 1, bg: [0.85, 0.87, 0.92] };
  const mouse = { x: 0, y: 0, power: 0, on: false, down: null, yaw: 0, tilt: [0, 0] };
  let scene = null, age = 0, heat = 0, W = 1, H = 1, quality = 1, awake = 0, running = false, last = 0, clock = 0;

  const sim = {
    get scene() { return scene; },
    get calm() { return calm.matches; },
    count: N,
    wake() { awake = performance.now() + 2600; if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } },
    // 목표를 옮깁니다. 자리를 잡은 뒤에는 알갱이도 함께 옮겨 모양이 흐트러지지 않습니다.
    aim(j, x, y, z) {
      const k = j * 3;
      if (age > 1.3) { P[k] += x - T[k]; P[k + 1] += y - T[k + 1]; P[k + 2] += z - T[k + 2]; }
      T[k] = x; T[k + 1] = y; T[k + 2] = z;
    },
    send(j, x, y, z) { const k = j * 3; T[k] = x; T[k + 1] = y; T[k + 2] = z; },
    put(j, x, y, z) { const k = j * 3; P[k] = T[k] = x; P[k + 1] = T[k + 1] = y; P[k + 2] = T[k + 2] = z; V[k] = V[k + 1] = V[k + 2] = 0; },
    size(j, r) { if (Q[j] !== r) { Q[j] = r; sim.wake(); } },
    color(j, c) { G.set(c, j * 3); },
    hide(j) { R[j] = Q[j] = 0; },
    kick(j, x, y, z) { V[j * 3] += x; V[j * 3 + 1] += y; V[j * 3 + 2] += z; sim.wake(); },
    free(j, x, y, z, vx, vy, vz, r, t) {
      const k = j * 3;
      P[k] = x; P[k + 1] = y; P[k + 2] = z; V[k] = vx; V[k + 1] = vy; V[k + 2] = vz;
      R[j] = Q[j] = r; life[j] = t;
    },
    rebuild(s) { if (s === scene) settle(s, 0.35, 0.45); },
  };

  const portrait = () => W < H * 0.95;

  // 화면 크기에 맞춰 모양이 놓일 자리를 정합니다.
  function place(now) {
    const wide = (10 * W) / H, [bw, bh] = scene.box;
    let x, y, w, h;
    if (portrait()) {
      // 위 단추와 아래 글 사이에 남는 자리를 재서 그 안에 꼭 맞춥니다.
      const u = 10 / H, top = 64; let end = sections.find((s) => SCENES[s.id] === scene).querySelector('.text').offsetTop - 14;
      // 고르는 창이 열려 있으면 그 위에 맞춰 모양이 가려지지 않게 합니다
      if (look.open) end = Math.max(top + 80, look.querySelector('.looks').getBoundingClientRect().top - 14);
      x = 0; y = 5 - ((top + end) / 2) * u; w = wide * 0.88; h = Math.max(1, Math.min(5.2, (end - top) * u));
    }
    else if (scene.wide && look.open) { const a = look.querySelector('.looks').getBoundingClientRect().right + 24, b = W - 70; x = ((a + b) / 2 - W / 2) * (10 / H); y = 0.6; w = (b - a) * (10 / H); h = 5.4; }
    else if (scene.wide) { x = 0; y = 1.25; w = wide * 0.8; h = 5.4; }
    else { x = wide * 0.215; y = -0.1; w = wide * 0.43; h = 8.4; }
    goal.x = x; goal.y = y; goal.scale = Math.min(w / bw, h / bh);
    if (now) { cam.x = x; cam.y = y; cam.scale = goal.scale; }
  }

  // 지금 알갱이들을 새 모양의 자리에 나눠 맡깁니다. 왼쪽 것은 왼쪽으로 가도록 줄을 세웁니다.
  function settle(next, stir, startAge) {
    const spots = next.build(N, portrait()).list, count = Math.min(spots.length, N);
    const order = (key) => { const keys = new Float32Array(N); for (let i = 0; i < N; i++) keys[i] = key(i); return Uint32Array.from(keys.keys()).sort((a, b) => keys[a] - keys[b]); };
    const from = order((i) => P[i * 3] + P[i * 3 + 1] * 0.35);
    const to = order((i) => { const s = spots[i % count]; return s[0] + s[1] * 0.35 + (i >= count ? 0.01 : 0); });
    const p = F3(), v = F3(), c = F3(), r = F();
    for (let i = 0; i < N; i++) {
      const a = from[i], b = to[i], s = spots[b % count];
      for (let k = 0; k < 3; k++) {
        p[b * 3 + k] = P[a * 3 + k]; v[b * 3 + k] = V[a * 3 + k]; c[b * 3 + k] = C[a * 3 + k];
        T[b * 3 + k] = s[k]; G[b * 3 + k] = s[4][k];
      }
      r[b] = R[a];
      Q[b] = b < count ? s[3] : 0;
      life[b] = 0;
      wait[b] = stir * (Math.random() * 0.22 + 0.3 * (i / N));
    }
    P = p; V = v; C = c; R = r;
    heat = stir; age = startAge;
    if (calm.matches) { P.set(T); C.set(G); R.set(Q); V.fill(0); heat = 0; age = 9; }
    sim.wake();
  }

  function enter(next, now) {
    if (scene === next) return;
    scene = next;
    body.style.cursor = '';
    mouse.yaw = 0;
    paint();
    settle(next, 1, 0);
    place(now);
    dots.forEach((d) => d.toggleAttribute('aria-current', d.hash === `#${sections.find((s) => SCENES[s.id] === next).id}`));
  }

  function paint() {
    const { bg, ink } = tones(scene);
    goal.bg = linear(bg);
    root.style.setProperty('--bg', bg);
    root.style.setProperty('--ink', ink);
    LOOK.bg = bg;
    root.dataset.skin = cam.skin = LOOK.skin;
cam.fine = scene.fine; cam.dye = scene.dye; cam.deep = scene.deep; cam.enamel = scene.enamel; // 액체일 때 가는 줄로 짜는 장면인지, 색을 얼마나 또렷하게 남길지
    document.querySelector('meta[name="theme-color"]').content = bg;
  }

  // 겉모습 고르기. 바꾸면 알갱이가 한 번 흩어졌다가 새 모습으로 모입니다.
  function show() {
    look.querySelectorAll('input[type=radio]').forEach((r) => { r.checked = r.value === LOOK[r.name]; r.closest('label').hidden = !choices(r.name).includes(r.value); });
    document.getElementById('hue-now').textContent = look.querySelector('input[name=hue]:checked').closest('label').textContent.trim();
  }
  function wear(next) {
    const old = { ...LOOK };
    Object.assign(LOOK, next);
    LOOK.dark = LOOK.skin in DARK; LOOK.wet = LOOK.skin === 'liquid' || LOOK.skin === 'mercury';
    for (const key of KEYS) try { localStorage.setItem('gnuinu:' + key, LOOK[key]); } catch {}
    const same = (...keys) => keys.every((k) => old[k] === LOOK[k]);
    paint(); show();
    // 앱을 소개하는 장면은 재질을 바꿀 때만 다시 모읍니다. 색은 배경만 바뀝니다.
    if (scene.logo ? !same('skin', 'hue', 'cut') : !same('skin')) { settle(scene, same('skin', 'cut') ? 0.25 : 0.8, 0.1); place(); }
    sim.wake();
  }
  show();
  addEventListener('langchange', show);
  look.addEventListener('toggle', () => { place(); sim.wake(); });
  look.addEventListener('change', (e) => { if (e.target.name) wear({ [e.target.name]: e.target.value }); });
  document.getElementById('mix').addEventListener('click', () => wear(Object.fromEntries(KEYS.map((key) => [key, pick(choices(key).filter((v) => v !== LOOK[key]))]))));

  // 내 글자: 적는 대로 로고 자리에 모입니다. 비우면 원래 로고로 돌아옵니다.
  const field = document.getElementById('mine');
  field.value = LOOK.text;
  let typing = 0;
  const write = () => {
    const text = tidy(field.value);
    if (text === LOOK.text) return;
    LOOK.text = text;
    try { if (text.trim()) localStorage.setItem('gnuinu:text', text); else localStorage.removeItem('gnuinu:text'); } catch {}
    if (scene === SCENES.home) { settle(scene, 0.6, 0.15); place(); } else document.getElementById('home').scrollIntoView();
  };
  field.addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(write, 280); });
  field.addEventListener('change', () => { clearTimeout(typing); write(); field.value = LOOK.text; });
  field.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) field.blur(); });
  document.getElementById('name-it').addEventListener('click', () => { look.open = true; field.focus({ preventScroll: true }); field.select(); });

  // 단추의 말을 잠깐 바꿔 결과를 알립니다.
  const tell = (button, ko) => { button.textContent = Lang.t(ko); clearTimeout(button.wait); button.wait = setTimeout(() => { button.textContent = Lang.t(button.dataset.ko); }, 1800); };
  document.getElementById('send').addEventListener('click', async (e) => {
    const url = new URL(location.pathname, location.origin);
    if (LOOK.text.trim()) url.searchParams.set('text', LOOK.text.trim());
    for (const key of KEYS) url.searchParams.set(key, LOOK[key]);
    if (matchMedia('(pointer:coarse)').matches && navigator.share) { try { await navigator.share({ url: url.href }); return; } catch (err) { if (err.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url.href); tell(e.target, '복사했습니다'); } catch { prompt(Lang.t('주소 복사'), url.href); }
  });
  // 그림 저장: 지금 모양을 화면 비율 그대로 가운데에 두고 긴 쪽 3840 픽셀로 다시 그립니다.
  document.getElementById('keep').addEventListener('click', (e) => {
    const button = e.target, was = { x: cam.x, y: cam.y, scale: cam.scale }, [bw, bh] = scene.box;
    const long = Math.min(small ? 2880 : 3840, view3d.gl.getParameter(view3d.gl.MAX_RENDERBUFFER_SIZE)), k = long / Math.max(W, H);
    Object.assign(cam, { x: 0, y: 0, scale: Math.min((10 * W / H) * 0.84 / bw, 7 / bh) });
    canvas.width = Math.round(W * k); canvas.height = Math.round(H * k);
    let done;
    try { draw(); done = new Promise((ok) => canvas.toBlob(ok, 'image/png')); } catch { done = Promise.resolve(null); }
    Object.assign(cam, was); canvas.width = 1; resize(); draw();
    tell(button, '만드는 중');
    done.then(async (blob) => {
      if (!blob) return tell(button, '저장하지 못했습니다');
      const file = new File([blob], `gnuinu-${(LOOK.text.trim() || 'gnuinu').replace(/[\\/:*?"<>|\s]+/g, '-')}.png`, { type: 'image/png' });
      if (matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return tell(button, '저장했습니다'); } catch (err) { if (err.name === 'AbortError') return tell(button, button.dataset.ko); } }
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
      tell(button, '저장했습니다');
    });
  });
  document.addEventListener('pointerdown', (e) => { if (!look.contains(e.target)) look.open = false; });
  look.addEventListener('keydown', (e) => { if (e.key === 'Escape' && look.open) { look.open = false; look.querySelector('summary').focus(); } });

  function watchScroll() {
    let best = null, near = Infinity;
    for (const s of sections) {
      const r = s.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - innerHeight / 2);
      if (d < near) { near = d; best = s; }
    }
    enter(SCENES[best.id]);
  }

  function resize() {
    const flip = portrait();
    W = Math.max(1, canvas.clientWidth); H = Math.max(1, canvas.clientHeight);
    const ratio = Math.min(devicePixelRatio || 1, 2) * quality;
    const w = Math.max(1, Math.round(W * ratio)), h = Math.max(1, Math.round(H * ratio));
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w; canvas.height = h;
    if (!scene) return;
    if (flip !== portrait() && (scene === SCENES.home)) settle(scene, 0.4, 0.4);
    place(true);
    draw(); // 크기를 바꾸면 그림이 지워지므로 바로 다시 그립니다.
    sim.wake();
  }

  // 포인터가 가리키는 선을 모양의 좌표로 옮깁니다.
  function ray() {
    const m = cam.rot, s = cam.scale;
    const back = (x, y, z) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
    const x = (mouse.x / W * 2 - 1) * HALF * (W / H), y = (1 - mouse.y / H * 2) * HALF;
    const o = back(-cam.x / s, -cam.y / s, CAMERA / s), d = back(x, y, -CAMERA), q = Math.hypot(...d);
    return { o, d: d.map((v) => v / q) };
  }

  function step(dt) {
    age += dt; clock += dt;
    heat *= Math.exp(-2.6 * dt);
    if (scene.tick) scene.tick(dt, sim);

    const ease = calm.matches ? 1 : 1 - Math.exp(-5.5 * dt);
    cam.rub = scene.rub; // 햄버거 수처럼 장면 안에서 바뀝니다
    cam.x += (goal.x - cam.x) * ease; cam.y += (goal.y - cam.y) * ease; cam.scale += (goal.scale - cam.scale) * ease;
    for (let k = 0; k < 3; k++) cam.bg[k] += (goal.bg[k] - cam.bg[k]) * (1 - Math.exp(-7 * dt));

    const par = calm.matches ? 0 : scene.par * mouse.power;
    const lean = cam.skin === 'block' ? 1 : 0; // 블록은 옆면이 보이게 살짝 돌려 둡니다
    const pitch = (scene.tilt || lean * 0.14) + (mouse.y / H - 0.5) * par * 0.7, yaw = mouse.yaw - lean * 0.24 + (moving() === 'sway' ? Math.sin(clock * 1.3) * 0.42 : 0) + (mouse.x / W - 0.5) * par * 1.3;
    mouse.tilt[0] += (pitch - mouse.tilt[0]) * ease; mouse.tilt[1] += (yaw - mouse.tilt[1]) * ease;
    const ca = Math.cos(mouse.tilt[0]), sa = Math.sin(mouse.tilt[0]), cb = Math.cos(mouse.tilt[1]), sb = Math.sin(mouse.tilt[1]);
    cam.rot.set([cb, sa * sb, -ca * sb, 0, ca, sa, sb, -sa * cb, ca * cb]);

    mouse.power += ((mouse.on ? 1 : 0) - mouse.power) * (1 - Math.exp(-6 * dt));
    const { o, d } = ray(), reach = calm.matches ? 0 : (scene.push || 0) * mouse.power, reach2 = reach * reach;
    const full = scene.stiff || 230, go = smooth(0.2, 1.5, age), k0 = 15 + (full - 15) * go, damp = (LOOK.wet ? 0.8 : 1.5) * Math.sqrt(k0); // 액체는 출렁입니다
    const soft = 1 - Math.exp(-9 * dt), tint = 1 - Math.exp(-5 * dt), swirl = heat * 34;

    for (let i = 0, k = 0; i < N; i++, k += 3) {
      if (life[i] > 0) {
        life[i] -= dt;
        V[k + 1] -= 15 * dt;
        P[k] += V[k] * dt; P[k + 1] += V[k + 1] * dt; P[k + 2] += V[k + 2] * dt;
        if (R[i] < 0.3) R[i] *= Math.exp(-2.4 * dt);
        if (life[i] <= 0) { life[i] = 0; R[i] = Q[i] = 0; P[k] = T[k]; P[k + 1] = T[k + 1]; P[k + 2] = T[k + 2]; V[k] = V[k + 1] = V[k + 2] = 0; }
        data[i * STRIDE + 3] = R[i];
        continue;
      }
      const x = P[k], y = P[k + 1], z = P[k + 2];
      let ax = 0, ay = 0, az = 0;
      if (wait[i] > 0) wait[i] -= dt;
      else { ax = (T[k] - x) * k0; ay = (T[k + 1] - y) * k0; az = (T[k + 2] - z) * k0; }
      if (swirl > 0.3) {
        ax += swirl * Math.sin(y * 0.9 + clock * 1.7 + z);
        ay += swirl * Math.sin(z * 1.1 + x * 0.6 + clock * 1.3);
        az += swirl * 1.5 * Math.sin(x * 0.8 - y * 0.7 + clock * 1.9);
      }
      if (reach > 0.02) {
        const qx = x - o[0], qy = y - o[1], qz = z - o[2], t = qx * d[0] + qy * d[1] + qz * d[2];
        const nx = qx - t * d[0], ny = qy - t * d[1], nz = qz - t * d[2], q2 = nx * nx + ny * ny + nz * nz;
        if (q2 < reach2) {
          const q = Math.sqrt(q2) + 1e-4, f = (1 - q / reach) * 150 / q;
          ax += nx * f; ay += ny * f; az += nz * f + (1 - q / reach) * 40;
        }
      }
      V[k] += (ax - V[k] * damp) * dt; V[k + 1] += (ay - V[k + 1] * damp) * dt; V[k + 2] += (az - V[k + 2] * damp) * dt;
      P[k] += V[k] * dt; P[k + 1] += V[k + 1] * dt; P[k + 2] += V[k + 2] * dt;
      R[i] += (Q[i] - R[i]) * soft;
      C[k] += (G[k] - C[k]) * tint; C[k + 1] += (G[k + 1] - C[k + 1]) * tint; C[k + 2] += (G[k + 2] - C[k + 2]) * tint;
    }
  }

  // 로고의 움직임. 자리는 그대로 두고 그릴 때만 옮깁니다. 화면 움직임을 줄인 기기에서는 가만히 있습니다.
  const moving = () => (scene.logo && !calm.matches && LOOK.move !== 'still' ? LOOK.move : '');
  function draw() {
    const move = moving(), lift = Math.min(1, age / 2);
    for (let i = 0, k = 0, n = 0; i < N; i++, k += 3, n += STRIDE) {
      data[n] = P[k]; data[n + 1] = P[k + 1]; data[n + 2] = P[k + 2]; data[n + 3] = R[i];
      if (move === 'wave') { data[n + 1] += Math.sin(P[k] * 1.1 - clock * 2.4) * 0.17 * lift; data[n + 2] += Math.cos(P[k] * 1.1 - clock * 2.4) * 0.3 * lift; }
      else if (move === 'hop') data[n + 1] += Math.max(0, Math.sin(P[k] * 0.75 - clock * 3.4)) ** 2 * 0.36 * lift;
      data[n + 4] = C[k]; data[n + 5] = C[k + 1]; data[n + 6] = C[k + 2];
    }
    view3d.draw(data, cam);
    const list = scene.labels && age > 0.9 ? scene.labels() : [];
    while (labels.children.length < list.length) labels.append(document.createElement('span'));
    [...labels.children].forEach((el, i) => {
      const l = list[i];
      el.hidden = !l;
      if (!l) return;
      const k = l.j * 3, m = cam.rot, s = cam.scale;
      const X = cam.x + s * (m[0] * P[k] + m[3] * P[k + 1] + m[6] * P[k + 2]);
      const Y = cam.y + s * (m[1] * P[k] + m[4] * P[k + 1] + m[7] * P[k + 2]);
      const Z = s * (m[2] * P[k] + m[5] * P[k + 1] + m[8] * P[k + 2]);
      const w = CAMERA / (CAMERA - Z), px = H / 10;
      el.textContent = l.text;
      el.style.cssText = `color:${l.color};font-size:${l.size * s * px * 0.95}px;transform:translate(${W / 2 + X * w * px}px,${H / 2 - Y * w * px}px) translate(-50%,-50%)`;
    });
  }

  let slow = 0, seen = 0;
  function frame(now) {
    const raw = Math.max(0, now - last); // 쉬다가 깨어난 첫 프레임은 시각이 앞설 수 있습니다
    last = now;
    step(Math.min(raw / 1000, 1 / 30));
    draw();
    // 느린 기기에서는 해상도를 낮춰 부드러움을 지킵니다.
    if (raw < 200) { seen++; if (raw > 26) slow++; }
    if (seen === 50) { if (slow > 25 && quality > 0.55) { quality *= 0.8; resize(); } seen = slow = 0; }
    if ((now < awake || moving()) && !document.hidden) requestAnimationFrame(frame);
    else running = false;
  }

  // 입력
  const isControl = (t) => t.closest && t.closest('a,button,input,label,dialog,details');
  addEventListener('pointermove', (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true;
    if (mouse.down) {
      const dx = e.clientX - mouse.down.lastX;
      mouse.down.lastX = e.clientX;
      if (scene.turn) mouse.yaw += dx * 0.009;
    }
    if (scene.move && e.pointerType === 'mouse') scene.move(isControl(e.target) ? null : ray(), sim);
    sim.wake();
  }, { passive: true });
  addEventListener('pointerdown', (e) => {
    if (isControl(e.target)) return;
    if (e.pointerType !== 'mouse') { mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; }
    mouse.down = { x: e.clientX, y: e.clientY, lastX: e.clientX };
    sim.wake();
  }, { passive: true });
  addEventListener('pointerup', (e) => {
    const d = mouse.down;
    mouse.down = null;
    if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 9) {
      mouse.x = e.clientX; mouse.y = e.clientY;
      const r = ray();
      if (scene.click) scene.click(r, sim);
      else if (!calm.matches) burst(r);
    }
    if (e.pointerType !== 'mouse') mouse.on = false;
    sim.wake();
  }, { passive: true });
  addEventListener('pointercancel', () => { mouse.down = null; mouse.on = false; sim.wake(); });
  root.addEventListener('pointerleave', () => { mouse.on = false; sim.wake(); });

  function burst({ o, d }) {
    for (let k = 0; k < N * 3; k += 3) {
      const qx = P[k] - o[0], qy = P[k + 1] - o[1], qz = P[k + 2] - o[2], t = qx * d[0] + qy * d[1] + qz * d[2];
      const nx = qx - t * d[0], ny = qy - t * d[1], nz = qz - t * d[2], q = Math.hypot(nx, ny, nz) + 0.05;
      if (q > 2.4) continue;
      const f = ((1 - q / 2.4) ** 1.5 * 26) / q;
      V[k] += nx * f; V[k + 1] += ny * f; V[k + 2] += nz * f + Math.random() * (1 - q / 2.4) * 22;
    }
  }

  addEventListener('scroll', watchScroll, { passive: true });
  addEventListener('resize', resize);
  // 앱 안에서 열린 브라우저는 resize 신호 없이 화면 크기가 바뀌기도 해서, 그림판 크기를 직접 지켜봅니다.
  new ResizeObserver(resize).observe(canvas);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sim.wake(); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); flat(); });
  canvas.addEventListener('webglcontextrestored', () => location.reload());

  // 시작: 흩어진 알갱이가 날아와 글자가 됩니다.
  resize();
  const first = hues();
  for (let i = 0; i < N; i++) {
    const a = Math.random() * TAU, q = 7 + Math.random() * 9;
    P[i * 3] = Math.cos(a) * q; P[i * 3 + 1] = Math.sin(a) * q; P[i * 3 + 2] = (Math.random() - 0.7) * 9;
    R[i] = 0.05; C.set(pick(first), i * 3);
  }
  Object.values(SCENES).forEach((s) => { if (s.start) s.start(sim); });
  let best = sections[0];
  if (location.hash) best = sections.find((s) => '#' + s.id === location.hash) || best;
  enter(SCENES[best.id], true);
  cam.bg.set(goal.bg);
  watchScroll();
})();

// 전체 앱 목록
(() => {
  const dialog = document.getElementById('all');
  document.querySelectorAll('[data-all]').forEach((b) => b.addEventListener('click', () => dialog.showModal()));
  dialog.addEventListener('click', (e) => { if (e.target === dialog || e.target.closest('[data-close]')) dialog.close(); });
  // 내 컴퓨터에서 미리 볼 때는 이미 공개된 서비스 주소로 엽니다.
  if (['', 'localhost', '127.0.0.1'].includes(location.hostname)) {
    document.querySelectorAll('a[href^="/"]').forEach((a) => { a.href = 'https://www.gnuinu.com' + a.getAttribute('href'); });
  }
})();
