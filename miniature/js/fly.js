// 종이비행기: 끌거나 화살표로 방향을 잡고 도시 위를 납니다. 건물 앞에서는 저절로 떠오르고, 원판 끝에서는 돌아옵니다.
window.MiniFly = (() => {
  'use strict';
  const { sin, cos, min, max, hypot, atan2, exp, abs, PI } = Math, TAU = PI * 2, clamp = (v, a, b) => min(b, max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  function create({ E, R = 620, WATER = -3 }) {
    let on = false, p, yaw, pitch, roll, speed, cam, look, stick = [0, 0], aim = [0, 0], keys = {}, trail = 0, track = [], went = 0; const ease = (a, b, k, dt) => a + (b - a) * (1 - exp(-dt * k));
    return {
      get on() { return on; }, get at() { return p; }, get speed() { return speed; },
      begin(from) { on = true; const r = min(hypot(from[0], from[2]), 430) || 1, a = atan2(from[0], from[2]); p = [sin(a) * r, 150, cos(a) * r]; yaw = a + PI; pitch = -0.30; roll = 0; speed = 60; stick = [0, 0]; aim = [0, 0]; keys = {}; cam = look = null; trail = 0; track = []; went = 0; },
      end() { on = false; }, steer(x, y) { aim = [clamp(x, -1, 1), clamp(y, -1, 1)]; }, key(k, d) { keys[k] = d; },
      step(dt, t) {
        const kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), ky = (keys.down ? 1 : 0) - (keys.up ? 1 : 0); stick[0] = ease(stick[0], kx || aim[0], 4.5, dt); stick[1] = ease(stick[1], ky || aim[1], 4.5, dt); trail += dt;
        const f = () => [sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)]; let turn = -stick[0], want = -stick[1] * 0.62 - (trail < 1.6 ? 0.18 : 0);
        // 원판 끝에 가까워지면 가운데 쪽으로 돌립니다
        const r = hypot(p[0], p[2]), out = clamp((r - (R - 150)) / 120, 0, 1); if (out > 0) { const home = atan2(-p[0], -p[2]), d = ((home - yaw) % TAU + TAU * 1.5) % TAU - PI; turn = mix(turn, clamp(d * 1.6, -1.25, 1.25), out * min(1, abs(d) * 1.2)); }
        // 앞의 지붕을 미리 보고 떠오릅니다
        const d = f(); let need = -1e3; for (const s of [0, 0.25, 0.5, 0.8, 1.15, 1.5]) { const q = [p[0] + d[0] * speed * s, p[2] + d[2] * speed * s], h = max(E.height(q[0], q[1]), WATER) + 5.5; need = max(need, h - s * 26); } const lift = clamp((need - p[1]) / 16, 0, 1); want = mix(want, 0.75, lift); if (p[1] > 300) want = min(want, (320 - p[1]) * 0.02);
        yaw += turn * 1.05 * dt; pitch = ease(pitch, clamp(want, -0.85, 0.85), 2.8 + lift * 5, dt); roll = ease(roll, clamp(turn, -1, 1) * 0.95, 3.4, dt); speed = ease(speed, clamp(50 - sin(pitch) * 44, 32, 88), 1.1, dt);
        const g = f(); for (let i = 0; i < 3; i++) p[i] += g[i] * speed * dt; const floor = max(E.height(p[0], p[2]), WATER) + 2.2; if (p[1] < floor) p[1] = ease(p[1], floor, 9, dt);
        // 지나온 길에 점선을 남깁니다
        went += speed * dt; if (went > 2.5) { went = 0; track.push([p[0] - g[0] * 2.6, p[1] - g[1] * 2.6 - 0.25, p[2] - g[2] * 2.6, yaw, trail]); } track = track.filter((q) => trail - q[4] < 1.9);
        // 비행기의 축: 앞, 오른쪽, 위
        const wob = sin(t * 2.3) * 0.035, c = cos(roll + wob), s = sin(roll + wob), rx = [cos(yaw), 0, -sin(yaw)], ux = [-sin(yaw) * sin(pitch), cos(pitch), -cos(yaw) * sin(pitch)], right = rx.map((v, i) => v * c + ux[i] * s), up = ux.map((v, i) => v * c - rx[i] * s), back = 14.5 + (speed - 50) * 0.09;
        const eye = [p[0] - g[0] * back, p[1] - g[1] * back * 0.72 + 4.6, p[2] - g[2] * back], to = [p[0] + g[0] * 20, p[1] + g[1] * 20 + 1.4, p[2] + g[2] * 20]; const low = max(E.height(eye[0], eye[2]), WATER) + 1.6; eye[1] = max(eye[1], low);
        cam = cam ? cam.map((v, i) => ease(v, eye[i], 7, dt)) : eye; look = look ? look.map((v, i) => ease(v, to[i], 10, dt)) : to; const lean = roll * 0.30;
        return { view: { eye: cam, to: look, fov: 56 + (speed - 50) * 0.16, near: hypot(cam[0] - p[0], cam[1] - p[1], cam[2] - p[2]), blur: 0.10, zn: 0.8, zf: 9000, dial: 0 }, up: [cos(yaw) * sin(lean), cos(lean), -sin(yaw) * sin(lean)], plane: { p, r: right, u: up, f: g, k: 2.1 }, trail: track.map(([x, y, z, a, t0]) => [x, y, z, a, 1 - ((trail - t0) / 1.9) ** 1.6]) };
      },
    };
  }
  return { create };
})();
