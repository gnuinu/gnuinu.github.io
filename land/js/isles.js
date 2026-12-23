// 하늘에 떠 있는 바위: 모양을 빚고, 나무와 덩굴과 폭포를 붙입니다.
(() => {
  'use strict';
  if (!window.SeaEngine) return;
  const { gl, clamp, mix, step, mul, mul3, add3, look, place, use, set, shadowTex, shadowF, SHN, canvas } = window.SeaEngine, S = window.LandShaders;
  const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  function noise(x, y, z) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), l = (a, b, t) => a + (b - a) * t;
    return l(l(l(hash(i, j, k), hash(i + 1, j, k), u), l(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), l(l(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), l(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w) * 2 - 1;
  }
  const fbm = (x, y, z, n = 4) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += noise(x, y, z) * a; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 1.9; a *= 0.5; } return s; };
  const ridge = (x, y, z, n = 4) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += (1 - Math.abs(noise(x, y, z)) * 1.6) * a; x = x * 2.1 + 5.3; y = y * 2.1 + 9.1; z = z * 2.1 + 2.3; a *= 0.5; } return s; };

  function finishMesh(pos, idx, shade) {
    const n = pos.length / 3, nor = new Float32Array(pos.length);
    for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const p of [a, b, c]) { nor[p] += x; nor[p + 1] += y; nor[p + 2] += z; } }
    const packed = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) { const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) { nor[i * 3 + k] /= l; packed[i * 4 + k] = Math.round(nor[i * 3 + k] * 127); } packed[i * 4 + 3] = Math.round((clamp(shade(i, nor[i * 3 + 1]), 0, 1) * 2 - 1) * 127); }
    return { pos, idx, packed, nor };
  }
  // 위는 언덕, 아래는 여러 갈래로 뾰족하게 매달린 바위
  function rock(seed, { depth, hill, lean = 0, fine = 1 }) {
    const A = Math.round(200 * fine), RT = Math.round(56 * fine), RB = Math.round(104 * fine), rows = RT + RB + 1, pos = new Float32Array((A + 1) * rows * 3), idx = [], o = seed * 13.7; let p = 0;
    for (let r = 0; r < rows; r++) {
      const top = r <= RT, rho = top ? r / RT : 1 - (r - RT) / RB;
      for (let a = 0; a <= A; a++) {
        const t = ((a % A) / A) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), out = 0.80 + 0.42 * fbm(c * 1.1 + o, s * 1.1, o * 0.7, 4); let x = c * rho * out, z = s * rho * out, y;
        if (top) { const e = Math.min(1, (1 - rho) * 5.5); y = hill * (0.25 + 0.9 * Math.max(0, fbm(x * 1.7 + o, 4.2, z * 1.7, 5) + 0.28)) * Math.sqrt(e) * (1 - rho * rho * 0.55) + ridge(x * 4 + o, 1.3, z * 4, 4) * hill * 0.16 * e; } else {
          const u = 1 - rho, spike = Math.pow(clamp(ridge(x * 1.5 + o, 8.8, z * 1.5, 4), 0.05, 1.2), 1.5), w = 1 - Math.pow(rho, 3.2);
          y = -depth * (0.30 * Math.pow(u, 0.42) + 0.95 * Math.pow(u, 0.9) * spike * w + 0.16 * w * ridge(x * 5 + o, 2.2, z * 5, 3));
          const k = Math.min(1, u * 9), d = (fbm(x * 3 + o, y * 1.2, z * 3, 5) * 0.30 + ridge(c * 5 + o, y * 0.7, s * 5, 4) * 0.10 - 0.05) * k * (0.35 + rho); x += c * d; z += s * d; x += lean * y * 0.25;
        }
        pos[p++] = x; pos[p++] = y; pos[p++] = z;
      }
    }
    for (let r = 0; r < rows - 1; r++) for (let a = 0; a < A; a++) { const i = r * (A + 1) + a, j = i + A + 1; idx.push(i, i + 1, j, i + 1, j + 1, j); }
    const m = finishMesh(pos, new Uint32Array(idx), (i, ny) => { const y = pos[i * 3 + 1]; return y >= 0 ? 0.92 : mix(0.88, 0.45, clamp(-y / depth, 0, 1)) * (ny < -0.2 ? 0.75 : 1); });
    // 이음매의 결을 맞춥니다
    for (let r = 0; r < rows; r++) { const i = r * (A + 1), j = i + A; for (let k = 0; k < 4; k++) m.packed[j * 4 + k] = m.packed[i * 4 + k]; }
    const at = (r, a) => { const i = (r * (A + 1) + (a % A)) * 3; return [pos[i], pos[i + 1], pos[i + 2]]; };
    return { ...m, at, A, RT, RB, flat: (r, a) => m.nor[(r * (A + 1) + (a % A)) * 3 + 1] };
  }
  // 하늘에 세워진 거대한 바위 고리
  function hoop(seed) {
    const A = 260, B = 64, pos = new Float32Array((A + 1) * (B + 1) * 3), idx = [], o = seed * 9.1; let p = 0;
    for (let a = 0; a <= A; a++) for (let b = 0; b <= B; b++) { const t = ((a % A) / A) * Math.PI * 2, f = ((b % B) / B) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), arc = Math.min(1, Math.max(0, (Math.abs(((t - 1.1 + Math.PI * 3) % (Math.PI * 2)) - Math.PI) - 0.10 - 0.16 * noise(o, 3.3, 7.7)) / 0.5)), thick = (0.13 + 0.10 * noise(c * 1.6 + o, s * 1.6, 1.5) + 0.05 * noise(c * 5 + o, s * 5, 4.5)) * Math.pow(arc, 0.55) + 0.0005, cx = Math.cos(f), sx = Math.sin(f), n = 1 + 0.95 * fbm(c * 5 + cx * 0.6 + o, s * 5, sx * 0.9, 5) + 0.35 * ridge(c * 9 + o, s * 9, cx * 0.8 + sx * 0.7, 4); const R = 1 + cx * thick * n; pos[p++] = c * R; pos[p++] = s * R; pos[p++] = sx * thick * n * 1.15; }
    for (let a = 0; a < A; a++) for (let b = 0; b < B; b++) { const i = a * (B + 1) + b, j = i + B + 1; idx.push(i, j, i + 1, i + 1, j, j + 1); }
    return finishMesh(pos, new Uint32Array(idx), () => 0.85);
  }
  // 가지마다 잎 뭉치가 달린 나무 (높이 1 안팎). wide 는 넓게 퍼진 정도, n 은 잎 뭉치 수
  function tree(wide, n, U = 9, V = 6) {
    const pos = [], idx = [], sh = [];
    const limb = (a, b, ra, rb, bend) => { const s = pos.length / 3; for (let k = 0; k < 4; k++) { const t = k / 3, r = mix(ra, rb, t), w = Math.sin(t * Math.PI) * bend; for (let u = 0; u < 5; u++) { const q = (u / 5) * Math.PI * 2; pos.push(mix(a[0], b[0], t) + w + Math.cos(q) * r, mix(a[1], b[1], t), mix(a[2], b[2], t) - w * 0.6 + Math.sin(q) * r); sh.push(0.04); } } for (let k = 0; k < 3; k++) for (let u = 0; u < 5; u++) { const i = s + k * 5 + u, j = s + k * 5 + ((u + 1) % 5); idx.push(i, i + 5, j, j, i + 5, j + 5); } };
    const puff = (cx, cy, cz, r, o) => { const b = pos.length / 3; for (let v = 0; v <= V; v++) for (let u = 0; u <= U; u++) { const t = ((u % U) / U) * Math.PI * 2, f = (v / V) * Math.PI, x = Math.cos(t) * Math.sin(f), y = Math.cos(f), z = Math.sin(t) * Math.sin(f), k = 1 + 0.34 * noise(x * 1.7 + o, y * 1.7, z * 1.7 + o) + 0.2 * noise(x * 4 + o, y * 4, z * 4); pos.push(cx + x * r * k, cy + y * r * 0.78 * k, cz + z * r * k); sh.push(clamp(0.5 + 0.28 * y + (cy - 0.72) * 0.75 + Math.hypot(cx, cz) * 0.15, 0.2, 1)); } for (let v = 0; v < V; v++) for (let u = 0; u < U; u++) { const i = b + v * (U + 1) + u, j = i + U + 1; idx.push(i, i + 1, j, i + 1, j + 1, j); } };
    const fork = [0.05, 0.40, -0.03]; limb([0, -0.14, 0], fork, 0.052, 0.032, 0.035);
    for (let k = 0; k < n; k++) { const t = k * 2.39996 + 0.4, q = Math.sqrt((k + 0.35) / n), R = q * wide * (0.85 + 0.3 * hash(k, 3, 7)), c = [Math.cos(t) * R + 0.03, 0.88 - q * q * (0.30 + 0.12 * hash(k, 5, 1)) + (hash(k, 9, 2) - 0.5) * 0.08, Math.sin(t) * R]; puff(...c, (0.245 - q * 0.075) * (0.85 + 0.35 * hash(k, 1, 4)) * (n < 8 ? 1.35 : 1), k * 5.3); if (k % 2) limb(fork, [c[0] * 0.9, c[1] - 0.05, c[2] * 0.9], 0.024, 0.010, 0.02); }
    return finishMesh(new Float32Array(pos), new Uint32Array(idx), (i) => sh[i]);
  }
  function crystal() {
    const pos = [], idx = [], face = (a, b, c) => { const n = pos.length / 3; pos.push(...a, ...b, ...c); idx.push(n, n + 1, n + 2); };
    [[0, 0, 1, 0.17, 0, 0], [0.2, 0.08, 0.62, 0.11, 0.42, 0.1], [-0.18, 0.1, 0.7, 0.12, -0.34, 0.2], [0.02, -0.2, 0.5, 0.1, 0.05, -0.45]].forEach(([x, z, h, r, lx, lz]) => { const q = (u, y, k) => [x + Math.cos(u * 1.0472) * r * k + lx * y, y, z + Math.sin(u * 1.0472) * r * k + lz * y]; for (let u = 0; u < 6; u++) { const a = q(u, -0.15, 1), b2 = q(u + 1, -0.15, 1), c = q(u, h * 0.76, 0.9), d = q(u + 1, h * 0.76, 0.9), t = q(u, h, 0); face(a, c, b2); face(b2, c, d); face(c, t, d); } });
    return finishMesh(new Float32Array(pos), new Uint32Array(idx), () => 0.9);
  }

  const vaoOf = (m) => { const vao = gl.createVertexArray(), own = []; gl.bindVertexArray(vao); const buf = (t, d) => { const b = gl.createBuffer(); own.push(b); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); }; if (m) { buf(gl.ARRAY_BUFFER, m.pos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); buf(gl.ARRAY_BUFFER, m.packed); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 0, 0); buf(gl.ELEMENT_ARRAY_BUFFER, m.idx); } return { vao, buf, count: m ? m.idx.length : 0, free() { gl.deleteVertexArray(vao); own.forEach((b) => gl.deleteBuffer(b)); } }; };
  const withSpots = (m, spots) => { const v = vaoOf(m); v.buf(gl.ARRAY_BUFFER, new Float32Array(spots.flat())); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 24, 0); gl.vertexAttribDivisor(2, 1); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 24, 16); gl.vertexAttribDivisor(3, 1); gl.bindVertexArray(null); v.n = spots.length; return v; };

  function open(K, W, { need, phone }) {
    const cfg = K.isles, h = (n) => W.h(40 + n), fine = phone ? 0.6 : 1, tall = canvas.clientWidth < canvas.clientHeight * 0.8 ? 0.86 : 1, treeM = cfg.gems ? crystal() : tree(cfg.crown, phone ? 11 : 15, phone ? 8 : 10, phone ? 5 : 7), treeS = cfg.gems ? treeM : tree(cfg.crown, 6, 6, 4), kinds = cfg.shapes.map((s, i) => {
      const m = rock((W.seed % 5000) + i * 31 + 1, { ...s, fine }), spots = [], vines = []; let g = (W.seed % 9973) + i * 77;
      const rnd = () => { g = (Math.imul(g, 48271) + 11) & 0x7fffffff; return g / 0x7fffffff; };
      for (let k = 0; k < 900 && spots.length < cfg.trees * (phone ? 0.7 : 1); k++) { const r = Math.floor(Math.sqrt(rnd()) * m.RT * 0.97), a = Math.floor(rnd() * m.A), p = m.at(r, a); if (m.flat(r, a) > 0.62 && noise(p[0] * 3 + i, 2, p[2] * 3) > -0.25) spots.push([...p, (cfg.size[0] + rnd() * rnd() * cfg.size[1]) * tall, rnd(), rnd()]); }
      if (cfg.vines) for (let k = 0; k < cfg.vines; k++) { const a = Math.floor(rnd() * m.A), r = m.RT + Math.floor(rnd() * rnd() * m.RB * 0.22), p = m.at(r, a), L = 18 + rnd() * rnd() * 90; for (let j = 0; j < 3; j++) vines.push([...m.at(r, a + (j * (phone ? 1 : 2))), L * (0.55 + rnd() * 0.6), rnd(), rnd()]); }
      const v = vaoOf(m), far = vaoOf(rock((W.seed % 5000) + i * 31 + 1, { ...s, fine: fine * 0.42 })); gl.bindVertexArray(null); return { body: v, bodyFar: far, woodFar: spots.length ? withSpots(treeS, spots) : null, wood: spots.length ? withSpots(treeM, spots) : null, vine: vines.length ? withSpots(null, vines) : null, rim: Array.from({ length: 40 }, (_, k) => { const a = Math.floor((k / 40) * m.A); return [...m.at(m.RT, a), ...m.at(Math.round(m.RT * 0.93), a)]; }) };
    });
    const ring = cfg.hoops ? vaoOf(hoop(W.seed % 700)) : null; gl.bindVertexArray(null);
    /* 자리 잡기: 가까운 주인공 하나, 나머지는 멀어질수록 많이 */
    const asp = clamp(canvas.clientWidth / Math.max(1, canvas.clientHeight), 0.45, 2.4), half = Math.tan((asp > 1.2 ? 20 : mix(28, 20, clamp((asp - 0.45) / 0.75, 0, 1))) * Math.PI / 180) * asp, list = [], side = h(1) > 0.5 ? 1 : -1, n = cfg.count;
    for (let i = 0; i < n; i++) {
      const hero = i === 0, t = i / (n - 1), dist = hero ? cfg.near : mix(cfg.near * 1.35, cfg.far, Math.pow(t, 1.25) * 0.9 + 0.1 * h(i * 5 + 2)), R = (hero ? cfg.hero : mix(cfg.r[0], cfg.r[1], Math.pow(h(i * 5 + 3), 1.6))) * (1 + dist / cfg.far * 0.9) * (asp < 0.8 ? 0.68 : 1);
      let u = hero ? 0.46 * side : (((i * 0.618034 + h(9)) % 1) * 2 - 1) * 1.05; if (!hero && Math.sign(u) === side && dist < cfg.near * 2.2 && Math.abs(u) > 0.1) u = -u;
      const y = K.eye + (hero ? -20 : (h(i * 5 + 4) - 0.36) * dist * cfg.spread + (dist * 0.02)) - R * 0.1;
      list.push({ k: kinds[(i * 2 + Math.floor(h(11) * 4)) % kinds.length], x: u * half * dist, y, z: -dist, s: R, ry: h(i * 5 + 5) * 6.28, ph: h(i * 5 + 6) * 6.28, off: [i * 311, i * 97, i * 173]});
    }
    /* 폭포는 크게 보이는 섬 몇 곳에만. 화면 가운데 쪽 옆 가장자리에서 허공으로 떨어집니다 */
    const lip = (o) => { const m = place(0, 0, 0, o.ry, 1, 0, 0), d = [o.x > 0 ? -0.9 : 0.9, 0.44]; let best = null, top = -9; o.k.rim.forEach((p) => { const x = m[0] * p[0] + m[8] * p[2], z = m[2] * p[0] + m[10] * p[2], q = (x * d[0] + z * d[1]) / (Math.hypot(x, z) || 1) - p[4] * 0.8; if (q > top) { top = q; best = p; } }); return best; };
    const falls = cfg.falls ? [list[0], ...list.slice(1).filter((o) => Math.abs(o.x) < -o.z * half * 0.85).sort((a, b) => b.s / -b.z - a.s / -a.z).filter((o, i) => i % 3 === 0).slice(0, cfg.falls - 1)].map((o) => ({ i: list.indexOf(o), p: lip(o) })).sort((a, b) => b.i - a.i) : [];
    const hoops = ring ? Array.from({ length: cfg.hoops }, (_, i) => ({ x: (i ? -0.55 : 0.12) * -side * half * (4200 + i * 3600), y: K.eye + 260 + i * 330, z: -4200 - i * 3600, s: 900 + i * 240, ry: (0.25 + h(70 + i) * 0.7) * (i ? -1 : 1), rz: h(72 + i) * 6 })) : [];
    let mats = [], lit = null, SM = null, age = 0;
    const pose = (T) => { mats = list.map((o) => place(o.x, o.y + Math.sin(T * 0.06 + o.ph) * (6 + o.s * 0.02), o.z, o.ry + Math.sin(T * 0.008 + o.ph) * 0.05, o.s, Math.sin(T * 0.05 + o.ph) * 0.012, Math.cos(T * 0.043 + o.ph) * 0.012)); };
    const bodies = (coarse, VP, far) => { list.forEach((o, i) => { if (far && -o.z > far) return; set({ uVP: VP, uM: mats[i], uAt: [...o.off, o.s] }); const b = coarse || -o.z > cfg.near * 2 ? o.k.bodyFar : o.k.body; gl.bindVertexArray(b.vao); gl.drawElements(gl.TRIANGLES, b.count, gl.UNSIGNED_INT, 0); }); hoops.forEach((o) => { set({ uVP: VP, uM: place(o.x, o.y, o.z, o.ry, o.s, 0, o.rz + 0), uAt: [900, 400, 0, o.s] }); gl.bindVertexArray(ring.vao); gl.drawElements(gl.TRIANGLES, ring.count, gl.UNSIGNED_INT, 0); }); };
    const spots = (k, far, instanced) => list.forEach((o, i) => { const v = o.k[k === 'wood' && -o.z > cfg.near * 1.7 ? 'woodFar' : k]; if (!v || -o.z > far) return; set({ uM: mats[i], uBig: cfg.gems ? 1 : clamp(o.s / 190, 0.45, 1) }); gl.bindVertexArray(v.vao); instanced(v); });
    return {
      shadow(base, key) {
        pose(base.uT); if (lit && age++ < 10 && Math.hypot(...lit.map((x, i) => x - key[i])) < 0.004) return { uSM: SM }; lit = key.slice(); age = 0; const kd = key[1] < 0.1 ? [key[0], 0.1, key[2]] : key, ext = 3000, C = [0, 700, -2700], lv = look(add3(C, mul3(kd, 5000)), mul3(kd, -1), Math.abs(kd[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]); SM = mul(new Float32Array([1 / ext, 0, 0, 0, 0, 1 / ext, 0, 0, 0, 0, -1 / 5000, 0, 0, 0, -1, 1]), lv);
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadowF); gl.viewport(0, 0, SHN, SHN); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); use(need('rockD', S.rockV, S.plainF)); bodies(true, SM, 7000);
        if (list[0].k.wood) { use(need('treeD', S.treeV, S.plainF)); set({ uVP: SM, uT: base.uT, uWind: base.uWind, uGem: cfg.gems ? 1 : 0 }); spots('woodFar', 3500, (v) => gl.drawElementsInstanced(gl.TRIANGLES, v.count, gl.UNSIGNED_INT, 0, v.n)); }
        gl.disable(gl.DEPTH_TEST); return { uSM: SM };
      },
      draw(all, VP) {
        use(need('rock', S.rockV, S.rockF)); set(all); bodies(false, VP);
        use(need('tree', S.treeV, S.treeF)); set({ ...all, uVP: VP, uGem: cfg.gems ? 1 : 0 }); spots('wood', 9000, (v) => gl.drawElementsInstanced(gl.TRIANGLES, v.count, gl.UNSIGNED_INT, 0, v.n));
        if (cfg.vines) { use(need('vine', S.vineV, S.vineF)); set({ ...all, uVP: VP }); spots('vine', 4200, (v) => gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, v.n)); }
      },
      veil(all, VP, eye) {
        if (!cfg.falls) return; gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); use(need('falls', S.fallsV, S.fallsF)); set({ ...all, uVP: VP }); gl.bindVertexArray(null);
        gl.bindVertexArray(window.SeaEngine.none);
        for (const { i, p } of falls) { const o = list[i], m = mats[i], c = [0, 1, 2].map((k) => m[k] * p[0] + m[4 + k] * p[1] + m[8 + k] * p[2] + m[12 + k]), q = [0, 1, 2].map((k) => m[k] * p[3] + m[4 + k] * p[4] + m[8 + k] * p[5] + m[12 + k]), d = [c[0] - q[0], 0, c[2] - q[2]], l = Math.hypot(...d) || 1;
          set({ uTop: [q[0], q[1] + o.s * 0.004, q[2]], uOut: [d[0] / l, l, d[2] / l], uDrop: q[1] - c[1], uSize: [o.s * (0.055 + 0.012 * (i % 3)), o.s * (2.0 + (i % 4) * 0.25)] }); gl.drawArrays(gl.TRIANGLES, 0, 120); }
        gl.disable(gl.BLEND); gl.depthMask(true);
      },
      free() { kinds.forEach((k) => { k.body.free(); k.bodyFar.free(); k.wood && k.wood.free(); k.woodFar && k.woodFar.free(); k.vine && k.vine.free(); }); ring && ring.free(); },
    };
  }
  window.LandIsles = { open };
})();
