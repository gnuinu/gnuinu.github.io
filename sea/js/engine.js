// 배경 장면들이 함께 쓰는 부분: WebGL 도우미, 해와 달, 하늘 빛깔, 시간 흐름.
(() => {
  'use strict';
  const { SeaSky: Sky, SeaShaders: SH } = window;
  const canvas = document.getElementById('view');
  // 홈 창문 안에서 돌 때(guest)는 홈이 버벅이지 않는 것이 먼저입니다. 그래픽 칩 없이 그리는 컴퓨터라면 시작하지 않고 그림에 맡깁니다.
  const guest = (() => { try { return window.frameElement; } catch { return null; } })(), yield_ = () => guest.dispatchEvent(new Event('giveup'));
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !!guest });
  if (guest && (!gl || /swiftshader|llvmpipe|basic render|software/i.test(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL || gl.RENDERER)))) { yield_(); return; }
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
  const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), mul3 = (a, k) => a.map((v) => v * k), add3 = (a, b) => a.map((v, i) => v + b[i]);
  const lin = (h) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);

  /* ---- 행렬 (열 우선) ---- */
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
  const place = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => {
    const [cy, sy, cx, sx, cz, sz] = [Math.cos(ry), Math.sin(ry), Math.cos(rx), Math.sin(rx), Math.cos(rz), Math.sin(rz)];
    return new Float32Array([(cy * cz + sy * sx * sz) * s, cx * sz * s, (-sy * cz + cy * sx * sz) * s, 0, (-cy * sz + sy * sx * cz) * s, cx * cz * s, (sy * sz + cy * sx * cz) * s, 0, sy * cx * s, -sx * s, cy * cx * s, 0, x, y, z, 1]);
  };
  const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const look = (e, f, up) => { const z = norm(f.map((v) => -v)), x = norm(cross(up, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); };

  /* ---- WebGL 도우미 ---- */
  function program(v, f) {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); p[t] = h; });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) + gl.getShaderInfoLog(p[gl.VERTEX_SHADER]) + gl.getShaderInfoLog(p[gl.FRAGMENT_SHADER]));
    const u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i), n = a.name.replace('[0]', ''); u[n] = { at: gl.getUniformLocation(p, a.name), t: a.type }; }
    return { p, u };
  }
  let cur;
  const use = (pr) => { cur = pr; gl.useProgram(pr.p); };
  function set(values) {
    for (const k in values) {
      const u = cur.u[k], v = values[k]; if (!u) continue;
      switch (u.t) {
        case gl.FLOAT: v.length ? gl.uniform1fv(u.at, v) : gl.uniform1f(u.at, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.at, v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.at, v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.at, v); break;
        case gl.INT_VEC2: gl.uniform2iv(u.at, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.at, false, v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.at, false, v); break;
        default: gl.uniform1i(u.at, v);
      }
    }
  }
  const bind = (unit, tex) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); };
  function texture(w, h, fmt, filter, data = null, [base, type] = [gl.RGBA, gl.HALF_FLOAT]) {
    const t = gl.createTexture(); bind(0, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, base, type, data);
    [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    return t;
  }
  function target(w, h, { count = 1, filter = gl.LINEAR, depth = false } = {}) {
    const f = gl.createFramebuffer(), tex = Array.from({ length: count }, () => texture(w, h, gl.RGBA16F, filter)); let rb = null;
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); tex.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    if (depth) { rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); }
    return { f, tex, w, h, free() { tex.forEach((t) => gl.deleteTexture(t)); if (rb) gl.deleteRenderbuffer(rb); gl.deleteFramebuffer(f); } };
  }
  const samples = (() => { const s = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES); return s && s.length ? Math.min(4, s[0]) : 0; })();
  function multisample(w, h) {
    const f = gl.createFramebuffer(), c = gl.createRenderbuffer(), d = gl.createRenderbuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.bindRenderbuffer(gl.RENDERBUFFER, c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
    gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    return { f, free() { gl.deleteRenderbuffer(c); gl.deleteRenderbuffer(d); gl.deleteFramebuffer(f); } };
  }

  const none = gl.createVertexArray();
  const upload = (m) => {
    const vao = gl.createVertexArray(), own = [0, 1, 2].map(() => gl.createBuffer()); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, own[0]); gl.bufferData(gl.ARRAY_BUFFER, m.pos, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribIPointer(0, 4, gl.SHORT, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, own[1]); gl.bufferData(gl.ARRAY_BUFFER, m.col, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, own[2]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao, n: m.idx.length, size: m.size, at: m.at, free() { gl.deleteVertexArray(vao); own.forEach((b) => gl.deleteBuffer(b)); } };
  };
  const SHN = 2048, shadowTex = gl.createTexture(), shadowF = gl.createFramebuffer();
  bind(0, shadowTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SHN, SHN, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0); gl.drawBuffers([gl.NONE]);

  /* ---- 하늘 빛깔: 해 높이마다 정해 둔 색을 이어 붙입니다 ---- */
  const KEYS = [
    // 높이, 천정, 중간, 수평선, 해 둘레, 햇빛(세기), 위쪽 빛, 아래쪽 빛
    [-18, '#040819', '#08112b', '#11203f', '#000000', '#000000', 0, '#16233f', '#0c1424'],
    [-11, '#0a1534', '#16264f', '#2b3d66', '#1a1420', '#000000', 0, '#1f2f52', '#121b30'],
    [-6, '#1a2c5c', '#4a4a82', '#b0708a', '#7a3a30', '#000000', 0, '#46507c', '#2a2d47'],
    [-2, '#33509a', '#9a719f', '#f2997a', '#d8683a', '#ff8a4a', 0.12, '#666a98', '#413a4d'],
    [1.5, '#4a6db4', '#d295a4', '#ffb884', '#ff9048', '#ff9a50', 0.95, '#7f83aa', '#5d4c55'],
    [6, '#4f82c8', '#c3bccb', '#ffd3a0', '#ffad5c', '#ffbb78', 1.35, '#a3aecb', '#82736c'],
    [14, '#4688d2', '#9cc3e2', '#f4e3cc', '#ffcf90', '#ffdcac', 1.6, '#b0c6e4', '#8b8a84'],
    [30, '#3b82d4', '#7fb8e8', '#d3e8f2', '#fff0d0', '#fff0d6', 1.75, '#b9d2ee', '#8f979a'],
    [90, '#3179d0', '#74b2e8', '#cbe5f3', '#ffffff', '#fff8ea', 1.85, '#bfd8f2', '#949ea2'],
  ].map((k) => k.map((v) => (typeof v === 'string' ? lin(v) : v)));
  function palette(alt) {
    let i = 0; while (i < KEYS.length - 2 && alt > KEYS[i + 1][0]) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = clamp((alt - a[0]) / (b[0] - a[0]), 0, 1);
    return a.map((v, j) => (Array.isArray(v) ? mix3(v, b[j], t) : mix(v, b[j], t)));
  }

  /* ---- 지금 세계의 상태 ---- */
  const goal = { cover: 0.15, rain: 0, snow: 0, fog: 0, wind: 2, temp: 15 }, now = { ...goal };
  const world = { place: Sky.zonePlace(), ms: Date.now(), jump: null };
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  // wide: 1 이면 가로 화면, 0 이면 세로 화면
  function solar(wide, [high, up] = [-78, 42]) {
    const { lat, lon } = world.place, s = Sky.sun(world.ms, lat, lon), m = Sky.moon(world.ms, lat, lon);
    // 해가 낮을 때는 늘 바다 쪽에 오도록 보는 방향을 맞추고, 높을 때는 옆에서 비추게 합니다. 높이는 실제 그대로입니다.
    const side = mix(1.5, 11, wide) * Math.sin(clamp(s.hour, -90, 90) * Math.PI / 180) + mix(1, 2, wide), az = mix(side, high, step(9, up, s.alt)) * Math.PI / 180, a = s.alt * Math.PI / 180;
    // 달은 화면 안에 들어오도록 높이를 눌러서 보여 줍니다.
    const ma = (m.alt < 7 ? m.alt : 7 + (m.alt - 7) * 0.13) * Math.PI / 180, mz = (mix(1, 9, wide) - (m.phase < 0.5 ? 14 * wide * (1 - m.light) : 0) + mix(3, 13, wide) * Math.sin(m.hour * Math.PI / 180)) * Math.PI / 180;
    const dir = (z, e) => [Math.sin(z) * Math.cos(e), Math.sin(e), -Math.cos(z) * Math.cos(e)];
    return { alt: s.alt, sun: dir(az, a), moon: dir(mz, ma), malt: m.alt, // 해와 달이 함께 보이는 것은 달이 해 가까이 있을 때(초승달, 그믐달)뿐입니다.
      mshow: Math.max(step(-3, -9, s.alt), 1 - step(0.25, 0.45, m.light)), mlight: m.light, mphase: m.phase };
  }


  /* 해 높이, 구름, 달빛, 안개를 섞어 이번 장면의 빛을 정합니다. dusk: 세계마다 다른 노을빛 */
  function grade(s, dusk) {
    const pal = palette(s.alt), gray = clamp((now.cover - 0.5) / 0.45, 0, 1) * 0.86, night = step(-3, -10, s.alt);
    let [, zen, mid, hor, glow, sunC, sunI, ambU, ambD] = pal;
    const du = step(-14, -3, s.alt) * step(22, 5, s.alt), hue = (c, k = 1) => c.map((v, i) => v * mix(1, dusk[i], du * k)); zen = hue(zen); mid = hue(mid, 1.4); hor = hue(hor); glow = hue(glow);
    // 달빛
    const moonUp = step(-1, 7, s.malt) * s.mlight * step(-4, -10, s.alt), moonC = mul3([0.62, 0.74, 1], moonUp);
    zen = add3(zen, mul3([0.006, 0.012, 0.03], moonUp)); mid = add3(mid, mul3([0.012, 0.022, 0.045], moonUp)); hor = add3(hor, mul3([0.022, 0.034, 0.055], moonUp));
    // 흐릴수록 잿빛으로, 비가 오면 조금 더 어둡게
    const lum = (c) => c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15, dim = 1 - now.rain * 0.22, day = step(-6, 12, s.alt), g0 = (c, k, tint) => mix3(c, mul3(mix3(tint, [1, 0.93, 0.86], step(12, -2, s.alt) * 0.5), lum(c) * k * dim), gray);
    zen = g0(zen, mix(1.15, 1.5, day), [0.9, 0.98, 1.12]); mid = g0(mid, 1.02, [0.93, 0.99, 1.08]); hor = g0(hor, 0.92, [0.96, 1, 1.04]);
    const fogC = mul3(mix3(hor, mid, 0.35), 1), open = 1 - gray;
    mid = mix3(mid, hor, now.fog * 0.75); zen = mix3(zen, mid, now.fog * 0.7);
    const sunCol = mul3(sunC, sunI), keyI = 1 - gray * 0.9, moonKey = s.alt < -4;
    const key = moonKey ? norm(add3(s.moon, [-0.75, 0.5, 0.7])) : norm(s.sun[1] < 0.03 ? [s.sun[0], 0.03, s.sun[2]] : s.sun), keyC = moonKey ? mul3([0.1, 0.135, 0.21], moonUp * (1 - gray * 0.7)) : mul3(sunCol, keyI);
    const lampOn = Math.max(step(3, -3, s.alt), now.fog * 0.8, now.rain * 0.5 * step(20, 5, s.alt));
    return { zen, mid, hor, glow, sunC, sunCol, ambU, ambD, gray, night, moonUp, moonC, lum, fogC, open, moonKey, key, keyC, lampOn };
  }

  /* 마무리: 밝은 곳이 번지고 화면이 서서히 밝아집니다 */
  const post = { blur: program(SH.quadV, SH.blurF), end: program(SH.quadV, SH.endF) };
  function finish(v, night, bloom, intro, punch = 0) {
    gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(none);
    if (v.msaa) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, v.msaa.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, v.main.f); gl.blitFramebuffer(0, 0, v.w, v.h, 0, 0, v.w, v.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
    const pass = (src, dst, d, cut = 0) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, dst.w, dst.h); bind(0, src.tex[0]); set({ uA: 0, uD: d, uCut: cut }); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    if (bloom) { use(post.blur); pass(v.main, v.b1t, [1 / v.b1.w, 0], mix(1, 0.62, night)); pass(v.b1t, v.b1, [0, 1 / v.b1.h]); pass(v.b1, v.b2t, [1.4 / v.b2.w, 0]); pass(v.b2t, v.b2, [0, 1.4 / v.b2.h]); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, v.w, v.h); use(post.end); bind(0, v.main.tex[0]); bind(1, v.b1.tex[0]); bind(2, v.b2.tex[0]); set({ uA: 0, uB: 1, uC2: 2, uBloom: bloom, uPunch: punch, uAsp: v.asp, uIn: intro * intro * (3 - 2 * intro) }); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // 화면 크기에 맞춘 그림판들
  // shot: 큰 그림으로 저장하는 동안만 정해 두는 크기
  const coarse = matchMedia('(pointer: coarse)').matches; let shot = null;
  const aspect = () => (shot ? shot[0] / shot[1] : canvas.clientWidth / Math.max(1, canvas.clientHeight)); // 풍경을 펼칠 폭도 이 비율을 따릅니다
  function fit(px) {
    if (shot) return shot; const cw = canvas.clientWidth, ch = canvas.clientHeight; if (!cw || !ch) return [0, 0];
    const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(px / (cw * ch))); return [Math.max(2, Math.round(cw * d)), Math.max(2, Math.round(ch * d))];
  }
  function screen(w, h) {
    const msaa = samples > 1 && !(shot && coarse) ? multisample(w, h) : null, main = target(w, h, { depth: !msaa }), q = (n) => target(w >> n || 1, h >> n || 1), b1 = q(2), b1t = q(2), b2 = q(4), b2t = q(4);
    return { w, h, asp: w / h, msaa, main, b1, b1t, b2, b2t, all: [main, b1, b1t, b2, b2t, ...(msaa ? [msaa] : [])] };
  }

  /* ---- 시간 흐름 ---- */
  // scene: { tiers, open(seed) -> 세계, render(dt, state), info(), swift }
  // swift: 빠르게 달리는 장면. PC 에서는 모니터 속도에 맞춰 그리고(60Hz 60장, 75Hz 75장, 120Hz 60장), 자주 밀리면 절반으로 낮췄다가 30초쯤 뒤 다시 올려 봅니다(세 번까지).
  // 30장이면 잔잔한 움직임에 충분하고, 하루 종일 띄워 두어도 전기를 덜 씁니다.
  function run(scene) {
    const st = { T: 0, intro: 0, tier: Math.min(scene.tiers - 1, Math.max(matchMedia('(pointer: coarse)').matches ? 1 : 0, +(guest?.dataset.tier || 0))), W: null };
    let busy = false, held = false, shots = 0, heavy = 0, last = -1e6, raf = 0, slow = 0, count = 0, late = 0, low = 1e3, bad = 0, wait = 0, falls = 0, every = scene.swift && !coarse ? 10.7 : 31, next = null, clock = () => Date.now();
    const frame = (dt) => { st.intro = clamp(st.intro + (next ? -dt / 0.7 : dt / 1.8), 0, 1); scene.render(dt, st); };
    function tick(t) {
      raf = requestAnimationFrame(tick);
      const gap = t - last; if (held || gap < (calm.matches ? 10000 : every)) return;
      last = t; const dt = Math.min(gap / 1000, 0.1);
      if (world.jump) { const j = world.jump; j.t = Math.min(1, j.t + dt / j.len); const e = j.t * j.t * (3 - 2 * j.t); world.ms = mix(j.from, clock(), e); if (j.t >= 1) world.jump = null; } else world.ms = clock();
      if (next && (st.intro === 0 || calm.matches)) { st.W = scene.open(st.seed = next.seed); next.done(st.W); next = null; }
      if (!calm.matches) st.T += dt; frame(calm.matches ? 10 : dt);
      // 버거운 기기에서는 조금씩 가볍게. 창문 안에서는 1.5초마다 한 장 그리는 시간을 재서, 거듭 길면 낮추고 더 낮출 수 없으면 그림에 맡깁니다.
      if (guest && ++shots % 45 === 0) spent().then((ms) => { heavy = ms > 38 ? heavy + 1 : 0; if (heavy > 2) { heavy = 0; if (st.tier < scene.tiers - 1) st.tier++; else yield_(); } });
      if (every < 20) { if (gap < 400) { low = Math.min(low, gap); if (gap > low * 1.6) late++; if (++count === 90) { bad = late > 15 ? bad + 1 : 0; late = count = 0; if (bad > 1) { every = 24; bad = 0; wait = 900 << falls++; } } } }
      else if (wait && falls < 4 && !--wait) { every = 10.7; slow = count = 0; }
      else if (gap < 400) { slow += gap; if (++count === 90 || (count > 11 && slow / count > 85)) { if (slow / count > 47 && st.tier < scene.tiers - 1) st.tier++; slow = count = 0; } } else slow = count = 0;
    }
    // 방금 그린 한 장을 그래픽 칩이 끝낼 때까지의 시간(ms). 기다리는 동안 화면을 붙잡지 않습니다.
    const spent = (from = performance.now()) => new Promise((done) => {
      const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), c = new MessageChannel(); if (!s) return done(0); gl.flush();
      c.port1.onmessage = () => { const ms = performance.now() - from; if (ms < 1500 && !gl.isContextLost() && gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED) return c.port2.postMessage(0); gl.deleteSync(s); c.port1.close(); done(ms); }; c.port2.postMessage(0);
    });
    // 보여 주기 전에 미리 몇 장 그려 보고 이 기기에 맞는 단계를 고릅니다.
    async function trial(most) {
      busy = true; cancelAnimationFrame(raf); let ms = 0;
      const one = () => { const from = performance.now(); st.T += 0.033; frame(0.033); return spent(from); };
      for (;;) { await one(); ms = await one(); for (let i = 0; i < 2 && ms > most; i++) ms = Math.min(ms, await one()); if (ms <= most || st.tier >= scene.tiers - 1) break; st.tier = Math.min(scene.tiers - 1, st.tier + (ms > most * 3 ? 2 : 1)); }
      busy = false; play(); return { ms, tier: st.tier };
    }
    const play = () => { cancelAnimationFrame(raf); if (!document.hidden && st.W && !busy) { slow = count = late = 0; last = -1e6; raf = requestAnimationFrame(tick); } };
    document.addEventListener('visibilitychange', play);
    new ResizeObserver(() => { if (calm.matches && st.W && !busy) frame(0); }).observe(canvas);
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = (e.clientY / innerHeight) * 2 - 1; } });
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); });
    canvas.addEventListener('webglcontextrestored', () => location.reload());
    // 이 기기의 화면 비율로 긴 쪽 3840 픽셀까지 크게 그립니다. 메모리가 모자라면 한 단계 줄입니다.
    async function large() {
      if (busy || !st.W) return null; busy = true; cancelAnimationFrame(raf); const was = st.intro, hold = document.createElement('canvas'), rest = () => new Promise((r) => setTimeout(r, 0));
      st.intro = 1; st.still = true; frame(0.0001); hold.width = canvas.width; hold.height = canvas.height; hold.getContext('2d').drawImage(canvas, 0, 0); hold.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none'; canvas.after(hold);
      const { width: a, height: b } = window.screen, ratio = clamp(Math.max(a, b) / Math.max(1, Math.min(a, b)), 1, 2.4), tall = coarse ? canvas.clientHeight > canvas.clientWidth : b > a, most = Math.min(3840, gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)); let out = null, wider = false;
      try {
        for (const k of [1, 0.75]) {
          const long = Math.round(most * k / 2) * 2, short = Math.round(long / ratio / 2) * 2; shot = tall ? [short, long] : [long, short]; for (let i = 0; i < 9 && gl.getError(); i++);
          if (!wider && Math.abs(Math.log(aspect() * canvas.clientHeight / canvas.clientWidth)) > 0.12) { wider = true; st.W = scene.open(st.seed); } // 창과 비율이 많이 다르면 그 폭으로 다시 펼칩니다
          for (let i = 0; i < 6; i++) { frame(0.0001); await rest(); } frame(0.0001);
          if (gl.isContextLost()) break; if (gl.getError()) continue;
          const [w, h] = shot, blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.92)); if (blob) { out = { blob, w, h }; break; }
        }
      } finally { shot = null; st.still = false; busy = false; st.intro = was; if (wider && !gl.isContextLost()) st.W = scene.open(st.seed); if (!gl.isContextLost()) frame(0.0001); hold.remove(); play(); }
      return out;
    }
    window.Sea = {
      trial, hold(on) { held = on; }, // 홈의 창문이 씁니다
      start(seed) { st.seed = seed; st.T = (seed % 977) * 1.3; st.W = scene.open(seed); play(); return st.W; }, change: (seed) => new Promise((done) => { next = { seed, done }; last = -1e6; }),
      world, now, goal,
      setClock(fn, len = 5) { world.jump = { t: 0, len, from: world.ms }; clock = fn; if (len === 0) { world.jump = null; world.ms = fn(); } last = -1e6; },
      setWeather(w, quick) { for (const k in goal) if (Number.isFinite(w[k])) { goal[k] = w[k]; if (quick) now[k] = w[k]; } last = -1e6; },
      advance(sec) { st.T += sec; }, still(dt = 0.0001) { cancelAnimationFrame(raf); st.intro = 1; st.T += dt; if (!world.jump) world.ms = clock(); frame(dt); }, // 지금 화면을 그림 파일로. 그린 직후에 읽어야 합니다.
      photo: (type = 'image/jpeg', q = 0.94) => new Promise((done) => { const was = st.intro; st.intro = 1; frame(0.02); canvas.toBlob(done, type, q); st.intro = was; }), large, info: () => ({ tier: st.tier, every, samples, ...scene.info() }),
    };
    document.documentElement.classList.add('live');
  }

  window.SeaEngine = { canvas, gl, calm, clamp, mix, step, mix3, mul3, add3, lin, mul, place, norm, cross, dot, look, program, use, set, bind, texture, target, none, upload, SHN, shadowTex, shadowF, goal, now, world, pointer, solar, grade, finish, screen, fit, aspect, run };
})();
