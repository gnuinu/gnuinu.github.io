// 첫 장면, 앱 여섯 개, 마무리. 앱마다 핵심 동작 하나를 직접 해 볼 수 있습니다.
// build(limit) 가 자리 목록을 돌려주고, tick(dt, sim) 이 매 프레임 자리를 움직입니다.
// 로고의 색 조합. list 는 글자에 차례로 번지는 색, bg 는 첫 장면의 배경, [hue, sat] 은 나머지 장면의 배경에 입힐 색입니다.
const HUES = {
  rainbow: { list: ['#ff5a4e', '#ffb01f', '#ffd84d', '#2fbf8f', '#33b5e5', '#4a6bff', '#8a5bff', '#ff7eb6'] },
  sunset: { list: ['#7a3cc9', '#c23fb0', '#ff3d6e', '#ff6a4d', '#ff9d3c', '#ffd05a', '#ff9d3c', '#ff3d6e'], bg: '#ffeee4', hue: 350, sat: 0.62 },
  ocean: { list: ['#0b4fd8', '#1483f0', '#18b3e6', '#3fd9cf', '#8fecd8', '#3fd9cf', '#18b3e6', '#1483f0'], bg: '#e3f3fa', hue: 202, sat: 0.7 },
  forest: { list: ['#0f6b46', '#2a9d5a', '#74c04b', '#c6d94e', '#f0b93a', '#c6d94e', '#74c04b', '#2a9d5a'], bg: '#ecf4e3', hue: 135, sat: 0.4 },
  candy: { list: ['#ff7dbb', '#ffa9d4', '#c39dff', '#8fbdff', '#8feacf', '#ffe08a', '#ffa9d4', '#c39dff'], bg: '#fff0f7', hue: 318, sat: 0.65 },
  gold: { list: ['#9c5f0e', '#cf8a18', '#f5b82e', '#ffdf83', '#fff0b8', '#ffdf83', '#f5b82e', '#cf8a18'], bg: '#f7efdc', hue: 40, sat: 0.6 },
  stripe: { list: ['#d92b3a', '#f7c52b', '#1c5fb8', '#fffaf0', '#1f9a5b', '#ff7fa8'], bg: '#eadfca', hue: 28, sat: 0.4, band: 0.42 },
  ink: { list: ['#14161c', '#2b2f39', '#4b515e', '#7d8493', '#a9afbb', '#7d8493', '#4b515e', '#2b2f39'], night: ['#ffffff', '#dfe3ec', '#b7bdcb', '#8a91a1', '#6a7182', '#8a91a1', '#b7bdcb', '#dfe3ec'], bg: '#f2f2f0', hue: 220, sat: 0.06 },
};
// 지금 고른 겉모습. app.js 가 채웁니다.
const LOOK = { hue: 'rainbow', cut: 'round', move: 'still', text: '', dark: false, bg: '#eef1f7' };
const hues = () => { const h = HUES[LOOK.hue]; return ((LOOK.dark && h.night) || h.list).map(linear); };
const byDiagonal = (w) => {
  const list = hues(), n = list.length, { band } = HUES[LOOK.hue];
  if (band) return (x) => list[((Math.floor(x / band) % n) + n) % n]; // 색동은 섞지 않고 줄로 세웁니다
  return (x, y) => list[Math.floor((((x / w + 0.5) * 6 + y * 0.35 + Math.random() * 0.9) % n + n) % n)];
};
// 만지면 바뀌는 말(words.js 의 TALK). 마지막에 한 말을 기억해 두었다가 언어를 바꾸면 다시 적습니다.
const said = new Map();
const say = (id, ...what) => { said.set(id, what); document.getElementById(id).textContent = Lang.talk(...what); };
addEventListener('langchange', () => said.forEach((what, id) => say(id, ...what)));
const random = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;

const logoCut = () => (LOOK.wet ? wetCut(CUTS[LOOK.cut]) : CUTS[LOOK.cut]);

const SCENES = {};

SCENES.home = {
  bg: '#eef1f7', ink: '#141722', push: 1.25, stiff: 62, wide: true, par: 0.5, logo: true, rub: 0.068,
  build(limit, portrait) {
    if (LOOK.text.trim()) {
      const made = handwriting(limit, LOOK.text, (innerWidth / innerHeight) * (portrait ? 2.2 : 1.48), byDiagonal(portrait ? 4 : 8), LOOK.cut, LOOK.wet);
      if (made.spots.count) { this.box = [made.w, made.h * 1.1]; return made.spots; }
    }
    const { spots, w, h } = lettering(limit, portrait ? ['gnu', 'inu'] : ['gnuinu'], byDiagonal(portrait ? 4 : 8), LOOK.wet && portrait ? 2.7 : 2.05, logoCut());
    this.box = [w, portrait ? h : h - 0.2];
    return spots;
  },
};

SCENES.hanjan = {
  bg: '#14204a', ink: '#ffffff', dye: 3, box: [8.4, 8.4], push: 0.5, par: 0.35,
  players: 6, angle: 0.6, spin: null, chosen: -1,
  build(limit) {
    const P = this.players;
    const s = new Spots();
    const seat = [linear('#ffb01f'), linear('#ff6b5e'), linear('#4fd1b0'), linear('#6fa8ff')];
    for (let i = 0; i < P; i++) {
      const [x, y] = this.seat(i);
      s.add(x, y, 0, this.seatSize(i), i === this.chosen ? linear('#ffffff') : seat[i % (P % 4 === 1 ? 3 : 4)]);
    }
    const glass = [linear('#1fa463'), linear('#27b872'), linear('#178a52')], label = linear('#f4fff6'), cap = linear('#d8dee6');
    const body = fit(limit - P, 0.07, (d) => {
      const b = new Spots();
      revolve(b, [[0, -2.55], [0.7, -2.55], [0.84, -2.4], [0.84, 0.2], [0.74, 0.62], [0.36, 1.2], [0.3, 2.1]], d,
        (y) => (y > -1.75 && y < -0.35 ? label : pick(glass)));
      revolve(b, [[0.37, 2.1], [0.37, 2.42], [0, 2.44]], d, () => cap);
      return b;
    });
    this.body = body.list;
    body.list.forEach((p) => s.list.push(p));
    return s;
  },
  seat(i) { const a = Math.PI / 2 - (i / this.players) * TAU; return [Math.cos(a) * 3.55, Math.sin(a) * 3.55]; },
  seatSize(i) { return i === this.chosen ? 0.66 : 0.46; },
  tick(dt, sim) {
    if (this.spin) {
      const s = this.spin;
      s.t = Math.min(1, s.t + dt / s.time);
      this.angle = s.from + (s.to - s.from) * (1 - (1 - s.t) ** 3);
      if (s.t === 1) {
        this.spin = null;
        this.chosen = s.who;
        sim.color(s.who, linear('#ffffff'));
        say('hanjan-out', 'hit', s.who + 1);
      }
      sim.wake();
    }
    const c = Math.cos(this.angle), n = Math.sin(this.angle);
    for (let k = 0; k < this.body.length; k++) {
      const p = this.body[k];
      sim.aim(this.players + k, p[0] * c - p[1] * n, p[0] * n + p[1] * c, p[2]);
    }
    for (let i = 0; i < this.players; i++) sim.size(i, this.seatSize(i));
  },
  labels() {
    return Array.from({ length: this.players }, (_, i) => ({ j: i, text: i + 1, size: this.seatSize(i), color: '#10182f' }));
  },
  start(sim) {
    const range = document.getElementById('hanjan-n');
    range.addEventListener('input', () => {
      this.players = +range.value; this.chosen = -1; this.spin = null;
      say('hanjan-count', 'players', this.players); say('hanjan-out', 'none');
      sim.rebuild(this);
    });
    document.getElementById('hanjan-go').addEventListener('click', () => {
      if (this.spin) return;
      if (this.chosen >= 0) { this.chosen = -1; sim.rebuild(this); }
      const who = random(this.players);
      const goal = -(who / this.players) * TAU + (Math.random() - 0.5) * (TAU / this.players) * 0.6;
      let to = goal;
      while (to > this.angle - TAU * 5) to -= TAU;
      this.spin = { who, from: this.angle, to, t: 0, time: sim.calm ? 0.01 : 3.4 };
      say('hanjan-out', 'none');
      sim.wake();
    });
  },
};

SCENES.hex = {
  bg: '#c9f3e6', ink: '#0c2b2a', box: [8.6, 7], push: 0, par: 0.25, SHARDS: 60, popped: 0,
  colors: ['#ff4d74', '#ffa526', '#1fb573', '#2f86ff', '#9a55ff'].map(linear),
  build(limit) {
    this.SHARDS = Math.floor((limit - 60) / 60);
    this.cells = [];
    for (let r = 0; r < 7; r++) for (let c = 0; c < (r % 2 ? 7 : 8); c++) {
      this.cells.push({ r, c, x: (c - 3.5 + (r % 2) / 2) * 1.04, y: 2.72 - r * 0.905, hue: 0, on: true });
    }
    this.cells.forEach((cell, i) => {
      const near = this.around(i).filter((k) => k < i);
      cell.hue = near.length && Math.random() < 0.5 ? this.cells[pick(near)].hue : random(5);
    });
    const s = new Spots();
    this.cells.forEach((c) => s.add(c.x, c.y, 0, 0.51, this.colors[c.hue]));
    this.cells.forEach((c) => {
      for (let k = 0; k < this.SHARDS; k++) s.add(c.x, c.y, 0, 0, this.colors[c.hue]);
    });
    this.hover = [];
    this.refill = 0;
    return s;
  },
  around(i) {
    const a = this.cells[i], out = [];
    this.cells.forEach((b, k) => { if (k !== i && Math.hypot(a.x - b.x, a.y - b.y) < 1.15) out.push(k); });
    return out;
  },
  group(i, same) {
    const seen = new Set([i]), queue = [i];
    while (queue.length) for (const k of this.around(queue.pop())) {
      if (!seen.has(k) && this.cells[k].on && (!same || this.cells[k].hue === this.cells[i].hue)) { seen.add(k); queue.push(k); }
    }
    return [...seen];
  },
  at(ray) {
    if (!ray) return -1;
    const t = -ray.o[2] / ray.d[2], x = ray.o[0] + ray.d[0] * t, y = ray.o[1] + ray.d[1] * t;
    return this.cells.findIndex((c) => c.on && Math.hypot(c.x - x, c.y - y) < 0.52);
  },
  pop(i, sim) {
    if (i < 0 || !this.cells[i].on) return;
    const gang = this.group(i, true);
    if (gang.length < 2) { sim.kick(i, 0, 0, 7); say('hex-out', 'alone'); return; }
    gang.forEach((k) => {
      this.cells[k].on = false;
      sim.hide(k);
      if (sim.calm) return;
      const { x, y } = this.cells[k];
      for (let n = 0; n < this.SHARDS; n++) {
        const a = Math.random() * TAU, z = Math.random() * 2 - 1, q = Math.sqrt(1 - z * z), v = 3 + Math.random() * 7;
        const j = this.cells.length + k * this.SHARDS + n;
        sim.free(j, x + Math.cos(a) * q * 0.4, y + Math.sin(a) * q * 0.4, z * 0.4, Math.cos(a) * q * v, Math.sin(a) * q * v + 1.5, z * v, 0.05 + Math.random() * 0.07, 0.5 + Math.random() * 0.6);
      }
    });
    // 천장과 끊긴 방울은 떨어집니다.
    const held = new Set();
    this.cells.forEach((c, k) => { if (c.on && c.r === 0 && !held.has(k)) this.group(k, false).forEach((g) => held.add(g)); });
    let fell = 0;
    this.cells.forEach((c, k) => {
      if (!c.on || held.has(k)) return;
      c.on = false; fell++;
      if (sim.calm) sim.hide(k);
      else sim.free(k, c.x, c.y, 0, (Math.random() - 0.5) * 2, 1 + Math.random() * 2, Math.random() * 2, 0.51, 1.6);
    });
    this.popped += gang.length + fell;
    say('hex-out', 'pop', gang.length, fell, this.popped);
    if (!this.cells.some((c, k) => c.on && this.group(k, true).length > 1)) this.refill = 1.3;
    sim.wake();
  },
  move(ray, sim) {
    const i = this.at(ray), next = i < 0 ? [] : this.group(i, true);
    if (next.join() === this.hover.join()) return;
    this.hover.forEach((k) => { if (this.cells[k].on) sim.size(k, 0.51); });
    if (next.length > 1) next.forEach((k) => sim.size(k, 0.57));
    this.hover = next;
    document.body.style.cursor = next.length > 1 ? 'pointer' : '';
  },
  click(ray, sim) { this.pop(this.at(ray), sim); },
  tick(dt, sim) {
    if (this.refill > 0) { sim.wake(); if ((this.refill -= dt) <= 0) sim.rebuild(this); }
  },
  start(sim) {
    document.getElementById('hex-go').addEventListener('click', () => {
      let best = -1, most = 0;
      this.cells.forEach((c, k) => { const n = c.on ? this.group(k, true).length : 0; if (n > most) { most = n; best = k; } });
      this.pop(best, sim);
    });
  },
};

SCENES.lotto = {
  bg: '#5b45d9', ink: '#ffffff', fine: true, dye: 3, box: [7.6, 9.9], push: 0, par: 0.3, tilt: 0.2,
  R: 2.72, r: 0.42, time: -1, drawn: [], order: [],
  hue(n) { return linear(n <= 10 ? '#ffc233' : n <= 20 ? '#3fa9f5' : n <= 30 ? '#ff5d5d' : n <= 40 ? '#a9b0ba' : '#4fcf70'); },
  build(limit) {
    const s = new Spots();
    if (this.time >= 0) say('lotto-out', 'drum'); // 뽑은 공이 통으로 돌아가므로 글도 처음으로
    this.time = -1; this.drawn = []; this.shown = 0;
    this.balls = Array.from({ length: 45 }, (_, i) => {
      const a = Math.random() * TAU, q = Math.sqrt(Math.random()) * 1.9;
      return { x: Math.cos(a) * q, y: Math.sin(a) * q - 0.4, z: (Math.random() - 0.5) * 2.4, vx: 0, vy: 0, vz: 0, out: -1 };
    });
    for (let i = 0; i < 240; i++) this.solve(1 / 60, 0);
    this.balls.forEach((b, i) => s.add(b.x, b.y + 1.1, b.z, this.r, this.hue(i + 1)));
    const glass = [linear('#cfc6ff'), linear('#e4deff'), linear('#b4a6ff')];
    // 유리 통의 둘레와 받침. 액체일 때는 촘촘히 이은 가는 관이라 안의 공이 가려지지 않습니다.
    const cage = LOOK.wet ? fit(limit - 45, 0.05, (d) => {
      const c = new Spots(), y0 = 1.1, step = limit > 10000 ? 0.024 : 0.036;
      const loop = (R, r, gap, at) => { const n = Math.round((TAU * R) / gap); for (let k = 0; k < n; k++) { const a = (k / n) * TAU, p = at(Math.cos(a) * R, Math.sin(a) * R); c.add(p[0], p[1] + y0, p[2], r, glass[0]); } };
      loop(this.R + 0.42, 0.14, step, (u, v) => [u, v, 0]);
      for (const t of [0.62, -0.62, 1.2, -1.2]) loop(this.R + 0.4, 0.036, step, (u, v) => [u * Math.cos(t), v, u * Math.sin(t)]);
      loop(this.R + 0.4, 0.036, step, (u, v) => [u, 0, v]);
      const base = new Spots();
      revolve(base, [[0, 4.72], [0.22, 4.66], [0.3, 4.46], [0.22, 4.28]], d, () => glass[0]);
      revolve(base, [[1.15, -1.95], [1.25, -2.15], [1.9, -2.45], [1.9, -2.62], [0, -2.62]], d, () => glass[0]);
      base.list.forEach((p) => c.add(p[0], p[1], p[2], Math.min(0.15, p[3] * 1.9), p[4]));
      return c;
    }) : fit(limit - 45, 0.07, (d) => {
      const c = new Spots();
      const tube = (R, thick, z) => {
        for (let k = 0; k < Math.round((TAU * R) / d); k++) for (let m = 0; m < 8; m++) {
          const a = (k / Math.round((TAU * R) / d)) * TAU, b = (m / 8) * TAU, q = R + Math.cos(b) * thick;
          c.add(Math.cos(a) * q, Math.sin(a) * q + 1.1, z + Math.sin(b) * thick, d * 0.58, pick(glass));
        }
      };
      tube(this.R + 0.42, 0.11, 0);
      // 둥근 통으로 보이게 하는 가는 살
      const rib = (at) => { const n = Math.round((TAU * (this.R + 0.4)) / (d * 0.9)); for (let k = 0; k < n; k++) { const a = (k / n) * TAU, q = this.R + 0.4, p = at(Math.cos(a) * q, Math.sin(a) * q); c.add(p[0], p[1] + 1.1, p[2], d * 0.42, glass[1]); } };
      for (const t of [0.62, -0.62, 1.2, -1.2]) rib((u, v) => [u * Math.cos(t), v, u * Math.sin(t)]);
      rib((u, v) => [u, 0, v]);
      revolve(c, [[0, 4.72], [0.22, 4.66], [0.3, 4.46], [0.22, 4.28]], d, () => pick(glass));
      revolve(c, [[1.15, -1.95], [1.25, -2.15], [1.9, -2.45], [1.9, -2.62], [0, -2.62]], d, () => pick(glass));
      return c;
    });
    cage.list.forEach((p) => s.list.push(p));
    return s;
  },
  solve(dt, wind) {
    const B = this.balls, r = this.r;
    for (const b of B) {
      if (b.out >= 0) continue;
      b.vy -= 13 * dt;
      if (wind) {
        const up = Math.exp(-((b.x * b.x + b.z * b.z) / 1.6));
        b.vy += wind * (up * 74 + 4) * dt;
        b.vx += wind * (-b.y * 6 + (Math.random() - 0.5) * 90) * dt;
        b.vz += wind * (Math.random() - 0.5) * 90 * dt;
      }
      const drag = Math.exp(-(wind ? 1.1 : 1.8) * dt);
      b.x += (b.vx *= drag) * dt; b.y += (b.vy *= drag) * dt; b.z += (b.vz *= drag) * dt;
      const q = Math.hypot(b.x, b.y, b.z), max = this.R - r + 0.25;
      if (q > max) {
        const nx = b.x / q, ny = b.y / q, nz = b.z / q, v = b.vx * nx + b.vy * ny + b.vz * nz;
        b.x = nx * max; b.y = ny * max; b.z = nz * max;
        if (v > 0) { b.vx -= 1.55 * v * nx; b.vy -= 1.55 * v * ny; b.vz -= 1.55 * v * nz; }
      }
    }
    for (let i = 0; i < 45; i++) for (let k = i + 1; k < 45; k++) {
      const a = B[i], b = B[k];
      if (a.out >= 0 || b.out >= 0) continue;
      const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, q = Math.hypot(dx, dy, dz) || 0.001;
      if (q >= 2 * r) continue;
      const nx = dx / q, ny = dy / q, nz = dz / q, gap = (2 * r - q) * 0.5;
      a.x -= nx * gap; a.y -= ny * gap; a.z -= nz * gap;
      b.x += nx * gap; b.y += ny * gap; b.z += nz * gap;
      const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny + (b.vz - a.vz) * nz;
      if (v < 0) { const j = v * 0.75; a.vx += j * nx; a.vy += j * ny; a.vz += j * nz; b.vx -= j * nx; b.vy -= j * ny; b.vz -= j * nz; }
    }
  },
  tick(dt, sim) {
    if (this.time < 0) return;
    this.time += dt;
    const start = sim.calm ? 0 : 2.3, gap = sim.calm ? 0 : 0.42;
    for (let n = 0; n < 6; n++) {
      if (this.time > start + n * gap && this.balls[this.order[n] - 1].out < 0) {
        const num = this.order[n];
        this.balls[num - 1].out = [...this.order].sort((a, b) => a - b).indexOf(num);
        this.drawn.push(num);
      }
    }
    const wind = this.time < start + 6 * gap ? 1 : 0;
    for (let k = 0; k < 2; k++) this.solve(dt / 2, sim.calm ? 0 : wind);
    this.balls.forEach((b, i) => {
      if (b.out >= 0) { sim.send(i, (b.out - 2.5) * 1.22, -3.85, 0.9); sim.size(i, 0.56); }
      else sim.put(i, b.x, b.y + 1.1, b.z);
    });
    if (this.drawn.length === 6 && !this.told) {
      this.told = true;
      say('lotto-out', 'list', [...this.order].sort((a, b) => a - b).join(', '));
    }
    if (this.time > start + 6 * gap + 3.5) this.time = -1;
    else sim.wake();
  },
  labels() { return this.drawn.map((n) => ({ j: n - 1, text: n, size: 0.56, color: n > 10 && n <= 30 ? '#fff' : '#1c1440' })); },
  start(sim) {
    document.getElementById('lotto-go').addEventListener('click', () => {
      const pool = Array.from({ length: 45 }, (_, i) => i + 1);
      this.order = Array.from({ length: 6 }, () => pool.splice(random(pool.length), 1)[0]);
      this.balls.forEach((b, i) => {
        if (b.out < 0) return;
        b.out = -1; b.x = 0; b.y = 1.5; b.z = 0; b.vx = b.vy = b.vz = 0; sim.size(i, this.r);
      });
      this.drawn = []; this.told = false; this.time = 0;
      say('lotto-out', 'none');
      sim.wake();
    });
  },
};

SCENES.viz = {
  bg: '#0f3342', ink: '#eefaf8', fine: true, box: [9.3, 7], tilt: 0.56, push: 0.75, par: 0.4, turn: true, fix: 0,
  build(limit) {
    // 액체일 때는 줄을 줄이고 작은 알갱이를 촘촘히 이어, 줄 하나하나가 매끈한 관이 됩니다.
    this.wet = LOOK.wet;
    this.rows = this.wet ? (limit > 10000 ? 18 : 14) : limit > 10000 ? 49 : 33;
    this.cols = Math.min(this.wet ? 700 : 290, Math.floor(limit / this.rows));
    const s = new Spots();
    for (let i = 0; i < this.rows; i++) for (let k = 0; k < this.cols; k++) s.add(0, 0, 0, 0.034, [0, 0, 0]);
    this.shape((j, x, y, z, color) => { s.list[j] = [x, y, z, this.dot(y), color]; });
    return s;
  },
  dot(y) { return this.wet ? (this.rows > 15 ? 0.056 : 0.066) + 0.014 * Math.max(0, Math.min(1, y + 1.5)) : 0.0275 + 0.02 * Math.max(0, Math.min(1, y + 1.5)); },
  // 날짜(줄)마다 오차의 분포. 뒤로 갈수록 예측이 한쪽으로 밀리고, 보정하면 0 으로 모입니다.
  shape(put) {
    const cool = linear('#7ff0da'), hot = linear('#ff9d5c'), low = linear('#3f8fa0');
    let mae = 0;
    for (let i = 0; i < this.rows; i++) {
      const day = i / (this.rows - 1), keep = 1 - this.fix;
      const mean = (0.25 * Math.sin(i * 0.9) + 2.3 * smooth(0.3, 1, day)) * keep + 0.08 * Math.sin(i * 1.7);
      const sd = 0.36 + 0.5 * keep * (0.5 + 0.5 * Math.sin(i * 0.55 + 1));
      let sum = 0, area = 0;
      for (let k = 0; k < this.cols; k++) {
        const x = (k / (this.cols - 1) - 0.5) * 8.4;
        const g = Math.exp(-((x - mean) ** 2) / (2 * sd * sd)) + 0.16 * Math.exp(-((x - mean - 1.1 * keep) ** 2) / 0.12);
        sum += Math.abs(x) * g; area += g;
        const y = (g * 1.25) / Math.sqrt(sd);
        put(i * this.cols + k, x, y - 1.5, (day - 0.5) * 6.6, mix(low, mix(cool, hot, smooth(0.5, 2.2, Math.abs(x))), Math.min(1, y * 1.3)));
      }
      mae += sum / area;
    }
    return mae / this.rows;
  },
  start(sim) {
    const range = document.getElementById('viz-n');
    const update = () => {
      this.fix = range.value / 100;
      const mae = this.shape((j, x, y, z, color) => { if (sim.scene === this) { sim.aim(j, x, y, z); sim.color(j, color); sim.size(j, this.dot(y)); } });
      say('viz-out', 'error', mae.toFixed(2));
      say('viz-count', 'list', `${range.value}%`);
      sim.wake();
    };
    this.rows = 33; this.cols = 150;
    range.addEventListener('input', update);
    update();
  },
};

SCENES.mac = {
  bg: '#ffc83d', ink: '#2e1600', fine: true, rub: 0.085, deep: 1, dye: 4, box: [8.2, 7.4], tilt: 0.3, push: 0.5, par: 0.45, turn: true, count: 1,
  burger(d) {
    const b = new Spots();
    const bun = ['#e08f3c', '#d9822f', '#e89c4a'].map(linear), crumb = ['#f4cf94', '#efc583'].map(linear), meat = ['#6b3a22', '#5a2e1a', '#7a4528'].map(linear);
    const leaf = ['#6cc644', '#4fae35', '#8bd65c'].map(linear), cheese = linear('#ffb316'), seed = linear('#fff3d6');
    const wavy = (x, y, z, a) => { const w = 1 + 0.045 * Math.sin(a * 11); return [x * w, y + 0.1 * Math.sin(a * 17), z * w]; };
    const dome = Array.from({ length: 13 }, (_, i) => { const t = (i / 12) * Math.PI * 0.5; return [3 * Math.sin(t), 1.15 + 1.75 * Math.cos(t)]; });
    if (LOOK.wet) {
      // 액체와 수은은 이웃한 알갱이끼리 녹아 붙으므로, 층마다 둥근 고리로 떼어 골을 남깁니다.
      const ring = (top, low, out, color, place) => {
        const mid = (top + low) / 2, h = (top - low) / 2;
        revolve(b, Array.from({ length: 9 }, (_, i) => { const t = (i / 8 - 0.5) * Math.PI; return [out - 0.42 * (1 - Math.cos(t)), mid - h * Math.sin(t)]; }), d, color, place);
      };
      const wave = (x, y, z, a) => { const w = 1 + 0.04 * Math.sin(a * 11); return [x * w, y + 0.07 * Math.sin(a * 11 + 1), z * w]; };
      revolve(b, [...dome.map(([r, y]) => [r, y + 0.12]), [2.86, 1.12], [2.6, 1.06]], d, () => bun[0]);
      if (this.count > 8) { // 아주 작을 때는 몇 층만 두껍게 남겨야 햄버거로 보입니다
        ring(0.92, 0.3, 3.3, () => leaf[0]);
        ring(0.1, -0.75, 3, () => meat[0]);
        ring(-0.92, -1.3, 3.15, () => cheese);
        revolve(b, [[2.7, -1.5], [2.98, -1.85], [2.8, -2.35], [2.2, -2.5]], d, () => bun[0]);
        return b;
      }
      for (let k = 0; k < (this.count > 2 ? 0 : 46); k++) {
        const t = Math.acos(1 - (k + 0.5) / 58), a = k * 2.39996;
        b.add(3 * Math.sin(t) * Math.cos(a), 1.27 + 1.76 * Math.cos(t), 3 * Math.sin(t) * Math.sin(a), 0.11, seed);
      }
      ring(0.98, 0.7, 3.2, () => leaf[0], wave);
      ring(0.56, 0.08, 3.02, () => meat[0]);
      ring(-0.06, -0.42, 2.94, () => crumb[0]);
      ring(-0.56, -0.82, 3.2, () => leaf[0], wave);
      ring(-0.94, -1.12, 3.08, () => cheese, (x, y, z, a) => [x, y - 0.3 * Math.max(0, Math.cos(a * 4)) ** 4, z]);
      ring(-1.24, -1.7, 3.0, () => meat[0]);
      revolve(b, [[2.6, -1.82], [2.88, -1.88], [2.98, -2.08], [2.86, -2.4], [2.5, -2.58], [2.1, -2.62]], d, () => bun[0]);
      return b;
    }
    revolve(b, [...dome, [2.85, 0.98]], d, () => pick(bun));
    const seeds = Math.round(Math.min(90, 1.6 / d / d));
    for (let k = 0; k < seeds; k++) {
      const t = Math.acos(1 - (k + 0.5) / (seeds * 1.22)), a = k * 2.39996;
      b.add(3.03 * Math.sin(t) * Math.cos(a), 1.17 + 1.78 * Math.cos(t), 3.03 * Math.sin(t) * Math.sin(a), Math.max(0.075, d * 0.5), seed);
    }
    revolve(b, [[2.95, 0.95], [3.2, 0.78], [2.95, 0.66]], d, () => pick(leaf), wavy);
    revolve(b, [[2.9, 0.58], [3.04, 0.38], [2.9, 0.12]], d, () => pick(meat));
    revolve(b, [[2.86, 0.04], [2.94, -0.18], [2.86, -0.42]], d, () => pick(crumb));
    revolve(b, [[2.95, -0.5], [3.2, -0.66], [2.95, -0.76]], d, () => pick(leaf), wavy);
    revolve(b, [[2.94, -0.78], [3.1, -0.9], [3.12, -1.02]], d, () => cheese, (x, y, z, a) => [x, y - 0.95 * Math.max(0, -0.8 - y) * Math.max(0, Math.cos(a * 4)) ** 4, z]);
    revolve(b, [[2.9, -0.96], [3.04, -1.18], [2.9, -1.42]], d, () => pick(meat));
    revolve(b, [[2.92, -1.48], [2.98, -1.8], [2.7, -2.2], [2.2, -2.3]], d, () => pick(bun));
    return b;
  },
  build(limit) {
    const n = Math.max(1, this.count);
    const cols = Math.max(1, Math.ceil(Math.sqrt(n * 1.05) - 0.06)), rows = Math.ceil(n / cols), tall = LOOK.wet && n > 1 ? 0.98 : 0.86, cell = 8 / Math.max(cols, rows * (LOOK.wet && n > 1 ? 1.1 : 1.02)), k = cell / (n === 1 ? 7 : LOOK.wet ? 8.6 : 7.4);
    this.rub = 0.076 * k * Math.min(1.5, n ** 0.25); // 작아질수록 덜 문질러야 옆 햄버거와 붙지 않습니다
    const one = fit(Math.floor(limit / n), 0.06, (d) => this.burger(d));
    const s = new Spots();
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / cols), inRow = r === rows - 1 ? n - r * cols : cols;
      const ox = ((i % cols) - (inRow - 1) / 2) * cell, oy = ((rows - 1) / 2 - r) * cell * tall - 0.2;
      one.list.forEach((p) => s.add(ox + p[0] * k, oy + p[1] * k, p[2] * k, p[3] * k, this.count ? p[4] : mix(p[4], linear(LOOK.bg), 0.55)));
    }
    return s;
  },
  start(sim) {
    const range = document.getElementById('mac-n'), PRICE = 5700;
    const steps = [3000, 5700, 7000, 9000, 12000, 15000, 20000, 25000, 30000, 40000, 50000, 70000, 100000, 130000, 160000, 200000];
    range.max = steps.length - 1;
    const read = () => range.setAttribute('aria-valuetext', Lang.talk('money', steps[range.value]));
    addEventListener('langchange', read); read();
    range.addEventListener('input', () => {
      const money = steps[range.value], count = Math.floor(money / PRICE);
      read(); say('mac-count', 'money', money); say('mac-out', 'burgers', count);
      if (count !== this.count) { this.count = count; sim.rebuild(this); }
    });
  },
};

SCENES.saju = {
  bg: '#2c1c5e', ink: '#fff6dc', box: [8.7, 8.7], push: 0.7, stiff: 110, par: 0.5, year: 1995,
  index() { return (((this.year - 4) % 60) + 60) % 60; },
  build(limit) {
    const now = this.index(), text = ganji(now);
    const gold = ['#ffd45e', '#ffc53d', '#ffe08a'].map(linear), dim = linear('#8f78d8');
    const s = new Spots();
    for (let i = 0; i < 60; i++) {
      const a = Math.PI / 2 - ((i - now) / 60) * TAU;
      s.add(Math.cos(a) * 4.05, Math.sin(a) * 4.05, 0, i === now ? 0.3 : 0.12, i === now ? linear('#ff6a5c') : dim);
    }
    const draw = (c) => {
      c.font = '900 3.35px "Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR","Malgun Gothic",sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 0.05;
      c.fillText(text, 0, 0.1); c.strokeText(text, 0, 0.1);
    };
    const chars = fit(limit - 60, 0.0575, (d) => {
      const b = new Spots();
      [0, 1, -1].forEach((layer) => inside(7.6, 4.4, d, draw).forEach(([x, y]) => b.add(x + (layer ? d / 2 : 0), y + (layer ? d * 0.29 : 0), layer * d * 0.82, d * 0.55, pick(gold))));
      return b;
    });
    chars.list.forEach((p) => s.list.push(p));
    return s;
  },
  start(sim) {
    const range = document.getElementById('saju-n');
    const t = new Date(), y0 = t.getFullYear(), a = Math.floor((14 - t.getMonth() - 1) / 12), y = y0 + 4800 - a, m = t.getMonth() + 1 + 12 * a - 3;
    const jdn = t.getDate() + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
    const day = (jdn + 49) % 60;
    range.max = y0;
    const update = () => {
      this.year = +range.value;
      say('saju-count', 'year', this.year);
      say('saju-out', 'born', this.index(), day);
    };
    range.addEventListener('input', () => { update(); sim.rebuild(this); });
    update();
  },
};

SCENES.made = {
  bg: '#eef1f7', ink: '#141722', push: 1.1, stiff: 62, par: 0.5, logo: true, rub: 0.068,
  build(limit) {
    const { spots, w, h } = lettering(limit, ['opus', '5.6'], byDiagonal(5), 2.5, logoCut());
    this.box = [w, h];
    return spots;
  },
};

// 빈 깡통. 동전을 던지면 땡그랑 떨어져 쌓입니다.
SCENES.beg = {
  bg: '#ff7452', ink: '#2b0d07', fine: true, rub: 0.05, enamel: 1, dye: 9, box: [5.6, 6], tilt: 0.5, push: 0.45, par: 0.35,
  COINS: 12, FLOOR: 0.15, coins: [], total: 0,
  build(limit) {
    this.coins = [];
    const s = new Spots(), gold = linear('#ffc93c'), edge = linear('#e39a12');
    // 동전 한 닢의 알갱이 자리
    this.disc = [[0, 0]];
    for (let ring = 1; ring < 5; ring++) for (let k = 0; k < ring * 6; k++) {
      const a = (k / (ring * 6)) * TAU;
      this.disc.push([Math.cos(a) * ring * 0.15, Math.sin(a) * ring * 0.15]);
    }
    for (let c = 0; c < this.COINS; c++) this.disc.forEach((p, k) => s.add(0, 5, 0, 0, k > 36 ? edge : gold));
    // 상표에 쓸 글씨를 그려 두고, 알갱이마다 그 자리의 색을 읽습니다.
    const W = 720, H = 240;
    pad.width = W; pad.height = H;
    pen.save(); pen.translate(W / 2, H / 2); pen.scale(1, 1.22);
    pen.font = '800 172px "Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif';
    pen.textAlign = 'center'; pen.textBaseline = 'middle';
    pen.fillText(Lang.talk('can'), 0, 6, 500); pen.restore();
    const ink = pen.getImageData(0, 0, W, H).data;
    const glow = LOOK.skin === 'neon', paper = linear(glow ? '#4a3d33' : '#fff3dc'), letter = linear(glow ? '#ff4a2a' : '#c22d16'); // 네온은 글씨만 켭니다
    const tin = [linear('#c9d0d8'), linear('#dfe4ea'), linear('#b3bcc7')], dark = glow ? [linear('#2b323b')] : [linear('#7f8894'), linear('#8d96a2')]; // 안쪽 빛이 글씨 사이로 새지 않게 네온에서는 어둡게
    const wall = (y, a) => {
      if (y > 1.11 || y < -1.41) return LOOK.wet ? tin[1] : pick(tin);
      let t = a - Math.PI / 2; if (t > Math.PI) t -= TAU;
      const u = Math.round(W / 2 - t * 2 * 118), v = Math.round(H / 2 - (y + 0.15) * 100);
      return u >= 0 && u < W && v >= 0 && v < H && ink[(v * W + u) * 4 + 3] > 110 ? letter : paper;
    };
    const can = fit(limit - s.count, 0.06, (d) => {
      const c = new Spots();
      // 뒤쪽 바깥 면은 보이지 않으니 비워 두고, 그만큼 상표를 촘촘히 짜서 글씨를 또렷하게 합니다.
      const face = (x, y, z) => (z < -0.7 ? null : [x, y, z]);
      revolve(c, [[1.7, -2], [1.95, -2], [2.08, -1.9], [2, -1.75], [2.07, -1.6], [2, -1.42]], d, wall, face);
      const from = c.count;
      revolve(c, [[2, -1.4], [2, 1.1]], d * 0.66, wall, face);
      if (glow) for (let k = from; k < c.count; k++) c.list[k][3] *= 1.8; // 네온의 빛점은 작아서, 틈으로 안쪽이 비치지 않게 키웁니다
      revolve(c, [[2, 1.12], [2.07, 1.3], [2, 1.46]], d, wall, face);
      revolve(c, [[2, 1.46], [2.12, 1.62], [2.02, 1.72], [1.9, 1.6]], d, wall);
      revolve(c, [[1.86, 1.55], [1.86, this.FLOOR], [0, this.FLOOR]], d, () => pick(dark));
      return c;
    });
    can.list.forEach((p) => s.list.push(p));
    return s;
  },
  drop(sim) {
    if (this.coins.length === this.COINS) { sim.rebuild(this); say('beg-out', 'empty'); return; }
    const n = this.coins.length, a = n * 2.4, q = n % 3 ? 0.95 : 0.25;
    const y = this.FLOOR + 0.14 + n * 0.115;
    this.coins.push({
      x: Math.cos(a) * q, z: Math.sin(a) * q, y, t: 0, rest: (Math.random() - 0.5) * 0.3, way: Math.random() * TAU,
      land: sim.calm ? 0 : Math.sqrt((5 - y) / 13), told: false,
    });
    this.disc.forEach((p, k) => sim.size(n * this.disc.length + k, 0.1));
    sim.wake();
  },
  tick(dt, sim) {
    this.coins.forEach((c, n) => {
      if (c.done) return;
      c.t += dt;
      const past = c.t - c.land;
      const y = past < 0 ? 5 - 13 * c.t * c.t : c.y + Math.abs(Math.sin(past * 11)) * 0.3 * Math.exp(-past * 7);
      const spin = c.rest + (past < 0 ? past * 13 : Math.sin(past * 24) * 0.25 * Math.exp(-past * 6));
      const cs = Math.cos(spin), sn = Math.sin(spin), cw = Math.cos(c.way), sw = Math.sin(c.way);
      this.disc.forEach(([u, v], k) => {
        const h = v * sn, w = v * cs;
        sim.put(n * this.disc.length + k, c.x + u * cw - w * sw, y + h, c.z + u * sw + w * cw);
      });
      if (past >= 0 && !c.told) {
        c.told = true;
        this.total++;
        say('beg-out', n + 1 === this.COINS ? 'full' : `coin${(this.total - 1) % 6}`);
        if (!sim.calm) for (let j = this.COINS * this.disc.length; j < sim.count; j++) sim.kick(j, 0, -1.6, 0);
      }
      if (past > 1 || (sim.calm && c.told)) c.done = true;
      sim.wake();
    });
  },
  click(ray, sim) { this.drop(sim); },
  start(sim) {
    document.getElementById('beg-go').addEventListener('click', () => this.drop(sim));
    // 깡통에 적힌 글씨도 바꿉니다. 다시 지으면 던진 동전은 비워집니다.
    addEventListener('langchange', () => { const had = this.coins.length; sim.rebuild(this); if (had && !this.coins.length) say('beg-out', 'empty'); });
  },
};
