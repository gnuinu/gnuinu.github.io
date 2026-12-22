(() => {
  'use strict';
  const { SeaSky: Sky, SeaModels: Models, SeaShaders: SH } = window;
  const canvas = document.getElementById('view');
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  const floatOK = gl && (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  if (!floatOK) return;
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

  /* ---- 준비 ---- */
  const P = { sky: program(SH.quadV, SH.skyF), cell: program(SH.quadV, SH.cellF), sea: program(SH.seaV, SH.seaF), vox: program(SH.voxV, SH.voxF), depth: program(SH.voxV, SH.depthF), beam: program(SH.beamV, SH.beamF), fall: program(SH.fallV, SH.fallF), blur: program(SH.quadV, SH.blurF), end: program(SH.quadV, SH.endF) };
  const none = gl.createVertexArray();
  const ISL = [-17, 0, -92];
  let M, G, shoreTex, W; // 지금 펼쳐진 세계
  const upload = (m) => {
    const vao = gl.createVertexArray(), own = [0, 1, 2].map(() => gl.createBuffer()); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, own[0]); gl.bufferData(gl.ARRAY_BUFFER, m.pos, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribIPointer(0, 4, gl.SHORT, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, own[1]); gl.bufferData(gl.ARRAY_BUFFER, m.col, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, own[2]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao, n: m.idx.length, size: m.size, at: m.at, free() { gl.deleteVertexArray(vao); own.forEach((b) => gl.deleteBuffer(b)); } };
  };
  function open(seed) {
    if (G) { Object.values(G).flat().forEach((g) => g.free()); gl.deleteTexture(shoreTex); }
    M = Models.build(seed); W = M.world; G = {};
    for (const k in M) if (M[k] && M[k].idx) G[k] = upload(M[k]); else if (Array.isArray(M[k]) && M[k][0] && M[k][0].idx) G[k] = M[k].map(upload);
    shoreTex = texture(M.shore.w, M.shore.h, gl.R8, gl.LINEAR, M.shore.data, [gl.RED, gl.UNSIGNED_BYTE]);
    for (const k in M) if (M[k] && M[k].idx) M[k] = 1; // 그래픽 카드로 옮긴 모형은 비웁니다
    ISL[0] = -17 + W.dx; ISL[2] = -92 + W.dz;
  }
  const SHN = 2048, shadowTex = gl.createTexture(), shadowF = gl.createFramebuffer();
  bind(0, shadowTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SHN, SHN, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
  gl.bindFramebuffer(gl.FRAMEBUFFER, shadowF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0); gl.drawBuffers([gl.NONE]);

  /* ---- 화면 크기와 품질 ---- */
  const phone = matchMedia('(pointer: coarse)').matches;
  const TIER = [{ px: 4.2e6, cell: 0.0082, bloom: 1 }, { px: 2.2e6, cell: 0.0105, bloom: 1 }, { px: 1.2e6, cell: 0.014, bloom: 1 }, { px: 0.7e6, cell: 0.019, bloom: 0 }];
  let tier = phone ? 1 : 0, view = null;
  const EYE = [0, 7.4, 0];
  function resize() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight; if (!cw || !ch) return;
    const T = TIER[tier], d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(T.px / (cw * ch))), w = Math.max(2, Math.round(cw * d)), h = Math.max(2, Math.round(ch * d));
    if (view && view.w === w && view.h === h && view.tier === tier) return;
    if (view) view.all.forEach((t) => t.free());
    canvas.width = w; canvas.height = h;
    const asp = w / h, fov = (asp > 1.2 ? 38 : mix(50, 38, clamp((asp - 0.45) / 0.75, 0, 1))) * Math.PI / 180, tan = Math.tan(fov / 2), pitch = asp > 1.2 ? 0.035 : 0.02;
    const near = EYE[1] / Math.tan(fov / 2 - pitch) * 0.9, unit = near * T.cell * (tan / 0.344), rows = Math.round(near / unit), s0 = near / rows;
    let cols = Math.ceil((2 * tan * asp * near * 2 * 1.12 + 3) / s0); cols = Math.min(cols + (cols & 1), 2048);
    const bands = 6, cell = target(cols, rows * bands, { count: 2, filter: gl.NEAREST });
    const msaa = samples > 1 ? multisample(w, h) : null, main = target(w, h, { depth: !msaa }), refl = target(Math.ceil(w / 2), Math.ceil(h / 2), { depth: true });
    const b1 = target(w >> 2 || 1, h >> 2 || 1), b1t = target(w >> 2 || 1, h >> 2 || 1), b2 = target(w >> 4 || 1, h >> 4 || 1), b2t = target(w >> 4 || 1, h >> 4 || 1);
    view = { w, h, tier, asp, tan, pitch, near, s0, cols, rows, bands, cell, msaa, main, refl, b1, b1t, b2, b2t, all: [cell, main, refl, b1, b1t, b2, b2t, ...(msaa ? [msaa] : [])] };
  }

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
  let T = 0, last = -1e6;
  const waves = [[0.25, 0.97, 27, 0.2], [-0.42, 0.9, 18, 0.13], [0.62, 0.78, 11.5, 0.085], [-0.15, 0.99, 7.4, 0.055], [-0.8, 0.6, 4.7, 0.035], [0.45, 0.89, 3.1, 0.023], [-0.55, 0.83, 2.1, 0.015], [0.9, 0.43, 1.45, 0.01], [-0.95, 0.3, 1, 0.007]]
    .map(([x, z, L, A]) => { const l = Math.hypot(x, z), k = 6.28318 / L; return { x: x / l, z: z / l, k, A, w: Math.sqrt(9.8 * k) * 0.62, ph: L * 1.7 }; });
  const waveU = new Float32Array(waves.flatMap((w) => [w.x, w.z, w.k, w.A])), phase = new Float32Array(waves.length);
  const seaAt = (x, z, swell) => waves.slice(0, 5).reduce((s, w, i) => s + w.A * swell * (2 * Math.exp(Math.sin((w.x * x + w.z * z) * w.k + phase[i]) - 1) - 0.92), 0);

  const beamStart = Math.random() * 6;
  const lift = (p, o) => p.map((v, i) => v + o[i]);
  const CLOUDS = Array.from({ length: 30 }, (_, i) => { const h = (n) => { const s = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return s - Math.floor(s); }; return { x: h(1) * 1500, y: 86 + h(2) * 150 + (i % 3) * 22, z: -620 - h(3) * 420, s: 0.55 + h(4) * 0.75, need: (i + 0.5) / 30, m: i % 7, v: 0.8 + h(5) * 0.5 }; });

  function solar() {
    const { lat, lon } = world.place, s = Sky.sun(world.ms, lat, lon), m = Sky.moon(world.ms, lat, lon);
    // 해가 낮을 때는 늘 바다 쪽에 오도록 보는 방향을 맞추고, 높을 때는 옆에서 비추게 합니다. 높이는 실제 그대로입니다.
    const wide = view ? clamp((view.asp - 0.45) / 0.75, 0, 1) : 1; // 세로 화면에서는 가운데로 모읍니다
    const side = mix(1.5, 11, wide) * Math.sin(clamp(s.hour, -90, 90) * Math.PI / 180) + mix(1, 2, wide), az = mix(side, -78, step(9, 42, s.alt)) * Math.PI / 180, a = s.alt * Math.PI / 180;
    // 달은 화면 안에 들어오도록 높이를 눌러서 보여 줍니다.
    const ma = (m.alt < 7 ? m.alt : 7 + (m.alt - 7) * 0.13) * Math.PI / 180, mz = (mix(1, 9, wide) - (m.phase < 0.5 ? 14 * wide * (1 - m.light) : 0) + mix(3, 13, wide) * Math.sin(m.hour * Math.PI / 180)) * Math.PI / 180;
    const dir = (z, e) => [Math.sin(z) * Math.cos(e), Math.sin(e), -Math.cos(z) * Math.cos(e)];
    return { alt: s.alt, sun: dir(az, a), moon: dir(mz, ma), malt: m.alt, // 해와 달이 함께 보이는 것은 달이 해 가까이 있을 때(초승달, 그믐달)뿐입니다.
      mshow: Math.max(step(-3, -9, s.alt), 1 - step(0.25, 0.45, m.light)), mlight: m.light, mphase: m.phase };
  }

  function objects(sw, night) {
    const list = [], bob = (x, z, y0 = 0) => y0 + seaAt(x, z, sw), tilt = (x, z, d) => [Math.atan((seaAt(x, z + d, sw) - seaAt(x, z - d, sw)) / (2 * d)) * -0.7, Math.atan((seaAt(x + d, z, sw) - seaAt(x - d, z, sw)) / (2 * d)) * 0.7];
    list.push({ g: G.island, m: place(...ISL), shadow: 1, still: 1 });
    const hot = now.temp >= 23, cold = now.temp < 6;
    list.push({ g: hot ? G.palm : cold ? G.pine : G.leaf, m: place(...ISL), shadow: 1, still: 1 });
    // 멀리 있는 섬들
    W.far.forEach((f, i) => { const u = ((i + 0.15 + f.at * 0.7) / W.far.length) * 2 - 1; list.push({ g: G.far[i], m: place(-u * f.z * 0.56, -1.5, f.z, 0, f.s) }); });
    if (M.hub) list.push({ g: G.blades, m: place(...lift(M.hub, ISL), 0, 1, 0, -T * (0.12 + now.wind * 0.05)), still: 1 });
    // 돛단배: 왼쪽에서 오른쪽으로 아주 천천히
    for (let i = 0; i < W.sails; i++) {
      const run = 330, sx = ((T * (0.55 - i * 0.09) + 205 + W.shift * 0.2 + i * 103) % run) - 150, sz = -168 - i * 46 + Math.sin(sx * 0.02 + i) * 12, ts = tilt(sx, sz, 3);
      list.push({ g: G.sail, m: place(sx, bob(sx, sz) - 0.1, sz, -Math.cos(sx * 0.02 + i) * 0.2, 1.15, ts[0] + 0.05 * Math.sin(T * 0.5 + i), ts[1]) });
    }
    const near = clamp((view.asp - 0.45) / 0.75, 0, 1), fx = mix(9, 34, near) + Math.sin(T * 0.021) * 5, fz = -118 + Math.cos(T * 0.017) * 5, tf = tilt(fx, fz, 2);
    if (W.fishing) list.push({ g: G.fishing, m: place(fx, bob(fx, fz) - 0.12, fz, 0.35 + Math.sin(T * 0.03) * 0.25, 1, tf[0], tf[1] + 0.03 * Math.sin(T * 0.8)) });
    world.boat = [fx, 5, fz];
    // 열기구, 물에 띄운 등불은 어떤 세계에만 있습니다
    if (W.balloons && now.rain < 0.4 && now.wind < 9) for (let i = 0; i < W.balloons; i++) { const x = ((T * 0.7 + W.shift + i * 137) % 420) - 210, z = -230 - ((i * 71 + W.shift) % 160); list.push({ g: G.balloons[i % 2], m: place(x, 52 + ((i * 29 + W.shift) % 38) + Math.sin(T * 0.12 + i * 2) * 3, z, i + T * 0.02, 1) }); }
    if (W.lanterns && night > 0.02 && now.rain < 0.4) for (let i = 0; i < 16; i++) { const u = i * 2.399 + W.shift, x = mix(3, 13, near) + Math.cos(u) * Math.sqrt(i + 1) * mix(2.2, 5, near) + Math.sin(T * 0.05 + i) * 1.2, z = -62 + Math.sin(u) * Math.sqrt(i + 1) * 4.6 + Math.cos(T * 0.04 + i * 3) * 1.2, t = tilt(x, z, 0.6); list.push({ g: G.float, m: place(x, bob(x, z), z, i + T * 0.03, 1.4 * night, t[0], t[1]) }); }
    const bx = mix(2.6, 14.5, near), bz = -47, tb = tilt(bx, bz, 1);
    list.push({ g: G.buoy, m: place(bx, bob(bx, bz) - 0.15, bz, 0.4, 1, tb[0] * 1.6 + 0.05 * Math.sin(T * 0.9), tb[1] * 1.6 + 0.06 * Math.sin(T * 0.7)), blink: 0.5 + 0.5 * Math.sin(T * 1.05) });
    // 갈매기: 비바람이 세거나 밤이면 쉽니다
    if (night < 0.6 && now.rain < 0.5 && now.snow < 0.5) for (let i = 0; i < 7; i++) {
      const g = i < 4 ? 0 : 1, a = T * (g ? 0.045 : 0.06) + i * 0.42 + g * 2, R = g ? 34 : 24, x = (g ? 26 : ISL[0] + 4) + Math.cos(a) * R + Math.sin(i * 9) * 3, z = (g ? -120 : ISL[2] + 6) + Math.sin(a) * R * 0.6 + Math.cos(i * 7) * 3, y = (g ? 17 : 25) + Math.sin(T * 0.23 + i * 1.7) * 2.2 + i * 0.5;
      const glide = step(-0.1, 0.5, Math.sin(T * 0.31 + i * 2.1)), fl = Math.sin(T * 5.2 + i) * 0.62 * (1 - glide) + 0.13;
      list.push({ g: G.gull, m: place(x, y, z, -a, 1.25, 0, 0.22), flap: fl });
    }
    // 고래: 1분 반에 한 번쯤 등을 보이고 숨을 내쉽니다
    const cyc = 92, n = Math.floor((T + 62) / cyc), t = ((T + 62) % cyc) / 15;
    if (t < 1) { const wx = mix(4, 40, near) + ((n * 37) % 6) * near + t * 7, wz = -92 - ((n * 53) % 20), up = Math.sin(Math.PI * t); list.push({ g: G.whale, m: place(wx, -2.2 + up * 2.1, wz, 0.12, 0.72, 0, 0.3 * Math.cos(Math.PI * t)) }); const sp = step(0.36, 0.44, t) * (1 - step(0.52, 0.68, t)); if (sp > 0.02) { const q = place(wx + 2.65, 0.9, wz, T * 0.2, 0.7); for (let k = 4; k < 7; k++) q[k] *= sp; list.push({ g: G.spout, m: q }); } }
    // 구름
    const wide = 1500; CLOUDS.forEach((c) => { const f = step(c.need - 0.02, c.need + 0.1, now.cover * 1.05); if (f <= 0.01) return; const x = ((c.x + T * c.v * (0.7 + now.wind * 0.12)) % wide) - wide / 2, ed = step(0, 90, Math.min(x + wide / 2, wide / 2 - x)); list.push({ g: G.clouds[c.m], m: place(x, c.y, c.z, 0, c.s * (0.75 + 0.25 * f)), cloud: 1, fade: f * ed }); });
    return list;
  }

  function draw(list, pass) {
    for (const o of list) {
      if (pass === 'shadow' && !o.shadow) continue;
      set({ uM: o.m, uAt: o.g.at, uSize: o.g.size, uFlap: o.flap || 0 });
      if (pass !== 'shadow') set({ uCloud: o.cloud || 0, uFade: o.fade ?? 1, uUseShadow: o.still ? 1 : 0, uGlowN: (o.blink ?? 1) * frameU.glowN });
      gl.bindVertexArray(o.g.vao); gl.drawElements(gl.TRIANGLES, o.g.n, gl.UNSIGNED_INT, 0);
    }
  }

  const pointer = { x: 0, y: 0, sx: 0, sy: 0 }, frameU = { glowN: 0 };
  let intro = 0, next = null;
  function render(dt) {
    resize(); if (!view) return;
    const v = view, ease = 1 - Math.exp(-dt / 1.6);
    for (const k in goal) now[k] = mix(now[k], goal[k], ease);
    waves.forEach((w, i) => { w.ph = (w.ph + w.w * dt) % 6.283185307; phase[i] = w.ph; });
    const s = solar(), pal = palette(s.alt), gray = clamp((now.cover - 0.5) / 0.45, 0, 1) * 0.86, night = step(-3, -10, s.alt);
    let [, zen, mid, hor, glow, sunC, sunI, ambU, ambD] = pal;
    const du = step(-14, -3, s.alt) * step(22, 5, s.alt), hue = (c, k = 1) => c.map((v, i) => v * mix(1, W.dusk[i], du * k)); zen = hue(zen); mid = hue(mid, 1.4); hor = hue(hor); glow = hue(glow);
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
    const lampOn = Math.max(step(3, -3, s.alt), now.fog * 0.8, now.rain * 0.5 * step(20, 5, s.alt)), swell = clamp(0.62 + now.wind * 0.085, 0.6, 1.5) * (1 + now.rain * 0.12);
    frameU.glowN = lampOn;
    // 기온에 따른 물빛: 추우면 짙은 청록, 따뜻하면 맑은 옥빛
    const warm = clamp((now.temp - 2) / 26, 0, 1), light = Math.max(0.018, lum(ambU) * 1.25) * mix(1, 0.75, gray);
    const deep = mul3(mix3([0.05, 0.115, 0.15], [0.02, 0.17, 0.235], warm), light * 1.5).map((v, i) => v * W.water[i]), shal = mul3(mix3([0.16, 0.36, 0.38], [0.12, 0.6, 0.56], warm), light * 1.35).map((v, i) => v * W.water[i]);
    const hazeK = 0.00042 + now.fog * 0.0075 + now.rain * 0.0011 + now.snow * 0.0018 + gray * 0.0003;

    /* 카메라: 숨 쉬듯 아주 조금 흔들립니다 */
    pointer.sx = mix(pointer.sx, pointer.x * W.mirror, 1 - Math.exp(-dt / 0.9)); pointer.sy = mix(pointer.sy, pointer.y, 1 - Math.exp(-dt / 0.9));
    const narrow = v.asp < 1 ? (1 - v.asp) * 0.16 : 0, eye = [EYE[0] + pointer.sx * 0.5 + Math.sin(T * 0.05) * 0.25, EYE[1] + Math.sin(T * 0.21) * 0.07, 0];
    const yaw = pointer.sx * 0.012 - narrow, pit = v.pitch - pointer.sy * 0.006, f = [Math.sin(yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)];
    const nz = 2, fz = 3000, proj = new Float32Array([W.mirror / (v.tan * v.asp), 0, 0, 0, 0, 1 / v.tan, 0, 0, 0, 0, -(fz + nz) / (fz - nz), -1, 0, 0, (-2 * fz * nz) / (fz - nz), 0]);
    const V0 = look(eye, f, [0, 1, 0]), VP = mul(proj, V0), flip = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), VPR = mul(VP, flip), cam3 = new Float32Array([V0[0], V0[4], V0[8], V0[1], V0[5], V0[9], V0[2], V0[6], V0[10]]);
    /* 그림자: 섬만 */
    const C0 = [ISL[0], 8, ISL[2]], ext = 30, lv = look(add3(C0, mul3(key, 70)), mul3(key, -1), Math.abs(key[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]), lp = new Float32Array([1 / ext, 0, 0, 0, 0, 1 / ext, 0, 0, 0, 0, -1 / 65, 0, 0, 0, -70 / 65, 1]), SM = mul(lp, lv);
    const list = objects(swell, night);
    gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowF); gl.viewport(0, 0, SHN, SHN); gl.clear(gl.DEPTH_BUFFER_BIT);
    if (Math.max(...keyC) > 0.004) { use(P.depth); set({ uVP: SM }); draw(list, 'shadow'); }

    const sky = { uZen: zen, uMid: mid, uHor: hor, uGlow: mul3(glow, open * 0.8 + 0.2), uSun: s.sun, uSunC: mul3(sunCol.some((x) => x > 0) ? sunCol : sunC, 1), uMoon: s.moon, uMoonC: moonC, uMoonV: s.mshow, uFogC: fogC, uCover: now.cover * (now.cover > 0.5 ? 1 : 0.4), uHaze: hazeK, uNight: night, uT: T % 3600, uAur: W.aurora * night * (1 - now.cover * 0.8) * (1 - now.fog) };
    const beacon = !!M.lamp, lamp = lift(M.lamp || [0, 9, 0], ISL), pier = lift(M.pier, ISL), cabin = lift(M.cabin, ISL), ang = T * 0.42 + beamStart;
    const face = [0, Math.PI].reduce((m, k) => Math.max(m, Math.cos(ang + k - Math.atan2(eye[0] - lamp[0], eye[2] - lamp[2]))), 0);
    const vox = { ...sky, uKey: key, uKeyC: keyC, uAmbU: mul3(mix3(ambU, Array(3).fill(lum(ambU)), gray * 0.8), mix(1.05, 0.95, gray)), uAmbD: mul3(ambD, 0.75), uPier: pier, uCabin: cabin, uPierI: lampOn, uSnowCap: clamp(now.snow * 1.2 + step(1, -6, now.temp) * 0.75, 0, 1), uTempT: warm, uBeam: 9 * Math.pow(face, 24) * night, uSM: SM, uShadow: 2 };

    /* 물에 비칠 모습 */
    gl.bindFramebuffer(gl.FRAMEBUFFER, v.refl.f); gl.viewport(0, 0, v.refl.w, v.refl.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    use(P.vox); bind(2, shadowTex); set({ ...vox, uVP: VPR, uEye: [eye[0], -eye[1], eye[2]], uMirror: 1 }); draw(list);
    /* 바다 칸 계산 */
    gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, v.cell.f); gl.viewport(0, 0, v.cell.w, v.cell.h); use(P.cell); bind(0, v.refl.tex[0]); bind(1, shoreTex); gl.bindVertexArray(none);
    set({ ...sky, uW: waveU, uPh: phase, uSwell: swell, uS0: v.s0, uD0: v.near, uGrid: [v.cols, v.rows], uEye: eye, uDeep: deep, uShal: shal, uKeyC: add3(keyC, mul3(ambU, 0.5)), uLamp: lamp, uPier: pier, uBoat: world.boat, uLampI: beacon * night * (0.5 + 1.8 * Math.pow(face, 10)), uPierI: lampOn, uBoatI: W.fishing ? lampOn : 0, uVP: VP, uRef: 0, uShore: 1, uShoreR: [M.shore.x0, M.shore.z0, M.shore.sx, M.shore.sz], uIsl: [ISL[0], ISL[2]], uRain: now.rain, uSnow: now.snow, uIce: step(0.5, -5, now.temp) });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    /* 본 화면 */
    gl.bindFramebuffer(gl.FRAMEBUFFER, v.msaa ? v.msaa.f : v.main.f); gl.viewport(0, 0, v.w, v.h); gl.clear(gl.DEPTH_BUFFER_BIT);
    use(P.sky); set({ ...sky, uCam: cam3, uTan: [v.tan * v.asp * W.mirror, v.tan], uStrat: step(0.35, 0.95, now.cover) * (1 - now.fog * 0.6), uDrift: T * (1.5 + now.wind * 0.35), uPhase: s.mphase, uFlip: (world.place.lat < 0 ? -1 : 1) * W.mirror, uStars: night * (1 - step(0.25, 0.8, now.cover)) * (1 - moonUp * 0.45) * (1 - now.fog) }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    use(P.vox); bind(2, shadowTex); set({ ...vox, uVP: VP, uEye: eye, uMirror: 0 }); draw(list);
    use(P.sea); bind(0, v.cell.tex[0]); bind(1, v.cell.tex[1]); gl.bindVertexArray(none); set({ uVP: VP, uS0: v.s0, uD0: v.near, uGrid: [v.cols, v.rows], uCol: 0, uHgt: 1 }); gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, v.cols * v.rows * v.bands);
    gl.enable(gl.BLEND); gl.depthMask(false);
    if (beacon && night > 0.01) { gl.blendFunc(gl.ONE, gl.ONE); use(P.beam); set({ uVP: VP, uLamp: lamp, uEye: eye, uAng: ang, uI: night * (0.1 + now.fog * 0.16 + (now.rain + now.snow) * 0.08) }); gl.drawArrays(gl.TRIANGLES, 0, 12); }
    [[1, now.rain, 2600], [0, now.snow, 1500]].forEach(([rainy, k, n]) => { if (k < 0.03) return; gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); use(P.fall); const c = add3(mul3(hor, rainy ? 0.75 : 0.9), rainy ? [0.02, 0.022, 0.026] : add3(mul3(ambU, 0.35), [0.03, 0.033, 0.04])); set({ uVP: VP, uT: T % 3600, uRainy: rainy, uWind: clamp(now.wind, 0, 8), uEye: eye, uC: [...c, (rainy ? 0.34 : 0.92) * Math.min(1, k * 2)] }); gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, Math.round(n * k)); });
    gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);
    if (v.msaa) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, v.msaa.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, v.main.f); gl.blitFramebuffer(0, 0, v.w, v.h, 0, 0, v.w, v.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
    /* 번지는 빛 */
    const pass = (src, dst, d, cut = 0) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.f); gl.viewport(0, 0, dst.w, dst.h); bind(0, src.tex[0]); set({ uA: 0, uD: d, uCut: cut }); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const bloom = TIER[tier].bloom; if (bloom) { use(P.blur); pass(v.main, v.b1t, [1 / v.b1.w, 0], mix(1, 0.62, night)); pass(v.b1t, v.b1, [0, 1 / v.b1.h]); pass(v.b1, v.b2t, [1.4 / v.b2.w, 0]); pass(v.b2t, v.b2, [0, 1.4 / v.b2.h]); }
    intro = clamp(intro + (next ? -dt / 0.7 : dt / 1.8), 0, 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, v.w, v.h); use(P.end); bind(0, v.main.tex[0]); bind(1, v.b1.tex[0]); bind(2, v.b2.tex[0]); set({ uA: 0, uB: 1, uC2: 2, uBloom: bloom, uAsp: v.asp, uIn: intro * intro * (3 - 2 * intro) }); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* ---- 시간 흐름 ---- */
  // 30장이면 잔잔한 움직임에 충분하고, 하루 종일 띄워 두어도 전기를 덜 씁니다.
  let raf = 0, slow = 0, count = 0, clock = () => Date.now();
  function tick(t) {
    raf = requestAnimationFrame(tick);
    const gap = t - last; if (gap < (calm.matches ? 10000 : 31)) return;
    last = t; const dt = Math.min(gap / 1000, 0.1);
    if (world.jump) { const j = world.jump; j.t = Math.min(1, j.t + dt / j.len); const e = j.t * j.t * (3 - 2 * j.t); world.ms = mix(j.from, clock(), e); if (j.t >= 1) world.jump = null; } else world.ms = clock();
    if (next && (intro === 0 || calm.matches)) { open(next.seed); next.done(W); next = null; }
    if (!calm.matches) T += dt; render(calm.matches ? 10 : dt);
    // 버거운 기기에서는 조금씩 가볍게
    if (gap < 400) { slow += gap; if (++count === 90) { if (slow / count > 47 && tier < TIER.length - 1) tier++; slow = count = 0; } } else slow = count = 0;
  }
  const play = () => { cancelAnimationFrame(raf); if (!document.hidden && W) { slow = count = 0; last = -1e6; raf = requestAnimationFrame(tick); } };
  document.addEventListener('visibilitychange', play);
  new ResizeObserver(() => { if (calm.matches && view) render(0); }).observe(canvas);
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = (e.clientY / innerHeight) * 2 - 1; } });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); });
  canvas.addEventListener('webglcontextrestored', () => location.reload());

  window.Sea = {
    start(seed) { T = (seed % 977) * 1.3; open(seed); play(); return W; }, change: (seed) => new Promise((done) => { next = { seed, done }; last = -1e6; }),
    world, now, goal,
    setClock(fn, len = 5) { world.jump = { t: 0, len, from: world.ms }; clock = fn; if (len === 0) { world.jump = null; world.ms = fn(); } last = -1e6; },
    setWeather(w, quick) { for (const k in goal) if (Number.isFinite(w[k])) { goal[k] = w[k]; if (quick) now[k] = w[k]; } last = -1e6; },
    advance(sec) { T += sec; }, still(dt = 0.0001) { cancelAnimationFrame(raf); intro = 1; T += dt; if (!world.jump) world.ms = clock(); render(dt); }, info: () => ({ tier, w: view && view.w, h: view && view.h, cells: view && view.cols * view.rows * view.bands, samples }),
  };
  document.documentElement.classList.add('live');
})();
