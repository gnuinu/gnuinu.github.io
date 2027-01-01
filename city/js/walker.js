// 접힌 도시의 언덕에 있는 사람. 걷다가 멈춰서 바라보고, 앉고, 사진을 찍고, 비가 오면 우산을 씁니다.
// 몸은 관절 자리만 정해 보내고, 모양은 셰이더가 거리식으로 빚습니다. 좌표는 발 디딘 땅이 0 이고 미터입니다(x 오른쪽, y 도시 쪽, z 위).
(() => {
  'use strict';
  const C = window.PlateWorld; if (!C) return;
  const { sin, cos, tan, abs, min, max, PI, hypot, sqrt, floor } = Math, mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
  const mixv = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), add = (a, b) => a.map((v, i) => v + b[i]);

  /* ---- 걸음걸이: 사람이 편히 걸을 때의 엉덩이, 무릎, 발목 각도(도). 뒤꿈치가 닿는 순간부터 한 바퀴를 5% 간격으로 ---- */
  const HIP = [29, 28, 24.5, 20, 15, 10, 5, 0, -4.5, -8.5, -11, -10, -4, 5, 14, 22, 28, 31.5, 32, 30.5], KNEE = [4, 10, 16, 18, 16, 12.5, 9, 6.5, 6, 8, 13, 24, 38, 52, 60, 60, 51, 35, 17, 5], ANKLE = [0, -5, -3, 1, 3.5, 5.5, 7, 8.5, 9.5, 9, 5, -4, -15, -17, -11, -4, 0, 2, 2, 1];
  const THIGH = 0.43, SHIN = 0.417, SOLE = 0.075, CYCLE = 1.18, TURN = 0.5, RAD = PI / 180;
  const curve = (q, p) => { p = (p - floor(p)) * 20; const i = floor(p), t = p - i, a = q[(i + 19) % 20], b = q[i % 20], c = q[(i + 1) % 20], d = q[(i + 2) % 20]; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
  // 골반에서 본 발목 자리와 발의 기울기(발끝이 들리면 +). amp 0 은 선 자세입니다
  function raw(p, amp) { const h = mix(3, curve(HIP, p) * 0.94, amp) * RAD, k = mix(6, curve(KNEE, p), amp) * RAD, a = mix(3, curve(ANKLE, p), amp) * RAD; return { f: THIGH * sin(h) + SHIN * sin(h - k), z: -THIGH * cos(h) - SHIN * cos(h - k), tilt: max(h - k + a, -0.9) }; }
  // 발이 땅에 놓인 자리. 발끝이 들리면 뒤꿈치, 뒤꿈치가 들리면 발볼을 축으로 구릅니다
  const HEEL = -0.045, BALL = 0.125, roll = (tilt) => { const x = tilt > 0 ? HEEL : BALL; return x * cos(tilt) + SOLE * sin(tilt) - x; }, spot = (l) => l.f + roll(l.tilt);
  // 몸은 고른 속도로 나아갑니다. 디딘 동안(0~0.6)은 발이 땅에 붙어 있도록 앞뒤 자리를 바로잡고, 건너가는 동안 그 차이를 부드럽게 잇습니다
  const fit = (() => { let n = 0, a = 0, b = 0, c = 0, d = 0; for (let p = 0.04; p < 0.561; p += 0.02) { const y = spot(raw(p, 1)); n++; a += p; b += y; c += p * p; d += p * y; } const k = (n * d - a * b) / (n * c - a * a); return [(b - k * a) / n, k]; })(), STRIDE = -fit[1];
  const gap = (p) => fit[0] + fit[1] * p - spot(raw(p, 1)), g0 = gap(0.6), g1 = gap(0), m0 = (gap(0.6) - gap(0.58)) / 0.02 * 0.4, m1 = (gap(0.02) - gap(0)) / 0.02 * 0.4;
  const plant = (p) => { p -= floor(p); if (p <= 0.6) return gap(p); const t = (p - 0.6) / 0.4, t2 = t * t, t3 = t2 * t; return g0 * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + g1 * (3 * t2 - 2 * t3) + m1 * (t3 - t2); };
  const tread = (p) => spot(raw(p, 1)) + plant(p); // 몸에서 본 발 디딘 자리
  const ground = (p, amp) => min(...[p, p + 0.5].flatMap((v) => { const l = raw(v, amp); return [HEEL, BALL].map((x) => l.z + x * sin(l.tilt) - SOLE * cos(l.tilt)); })), stand = (p, amp) => { let v = 0; for (let i = -2; i <= 2; i++) v -= ground(p + i * 0.02, amp); return v / 5; };
  // 한 번 걷기: 오른발을 먼저 떼고(0~0.4), 마지막에는 뒷발을 앞발 옆에 모으며(끝의 0.4) 섭니다. q 는 걸음 바퀴 수입니다
  const START = 0.10, IN = 0.4, OUT = 0.45, ramp = (q, w) => (q <= 0 ? 0 : q >= w ? q - w / 2 : w * (() => { const t = q / w; return t * t * t * t * (t * (t - 3) + 2.5); })());
  const span = (n) => n / 2 + 0.4, body = (q, n) => { const e = span(n); return ramp(min(q, e - OUT), IN) + (q > e - OUT ? OUT / 2 - ramp(e - q, OUT) : 0); }, far = (n) => STRIDE * (span(n) - IN / 2 - OUT / 2);
  function steps(d) { let n = 1, best = 9; for (let i = 1; i < d / 0.45 + 3; i++) { const off = abs(d / far(i) - 0.97); if (off < best) { best = off; n = i; } } return { n, top: d / far(n), q: span(n) }; }
  // 그 순간의 두 발: 땅에 놓인 동안은 놓인 자리에 그대로 있습니다
  function tracks(w, q, d) { const V = STRIDE * w.top, gone = clamp(V * body(q, w.n), 0, d), hold = (v, x) => v + V * 0.05 * Math.tanh(x / 0.05), last = w.n % 2 ? 1 : -1;
    const feet = [-1, 1].map((g) => { let v = tread(START + q + (g > 0 ? 0.5 : 0)) * w.top; const a = g > 0 ? 0 : 0.5, b = w.q - (g === last ? 0.9 : 0.4);
      // 공중에 있는 발은 놓일 자리를 너무 멀리 좇지 않습니다
      const from = (g < 0 && q > 0.5 ? -hold(V * body(0.5, w.n), q - 0.5) : -gone) + g * 0.03, land = w.q - 0.5, to = (g === last && q < land ? hold(d - V * body(land, w.n), land - q) : d - gone) + g * 0.03; v = mix(from, v, ease((q - a) / 0.4)); return mix(v, to, ease((q - b) / 0.4)); });
    return { gone, feet, amp: min(1, w.top) * ease(q / IN) * ease((w.q - q) / IN) }; }

  /* ---- 하루의 걸음: 어디로 걸어가 무엇을 얼마나 하는지 미리 정해 두고 되풀이합니다 ---- */
  function plan(r, width) {
    const acts = []; let at = 0.45 + r() * 0.3, t = 0; const first = at, put = (kind, dur, o) => { acts.push({ kind, t, dur, from: at, to: at, ...o }); t += dur; };
    const go = (to) => { const d = abs(to - at) * width; if (d < 0.5) return; const w = steps(d); put('walk', TURN + w.q * CYCLE + 0.1, { to, d, w, way: to > at ? 1 : -1 }); at = to; };
    const stops = ['sit', 'look', 'photo', 'sit', 'look', 'stretch', 'look']; if (r() < 0.5) stops.unshift(stops.pop()); put('look', 9, { mood: 0 });
    for (const s of stops) {
      const far = mix(0.22, 0.6, r()); go(at + far > 1 ? at - far : at - far < 0 ? at + far : r() < 0.5 ? at + far : at - far);
      put('look', s === 'look' ? 10 + r() * 9 : 3 + r() * 2, { mood: floor(r() * 2) });
      if (s === 'sit') put('sit', 26 + r() * 16, { mood: floor(r() * 2) }); else if (s === 'photo') put('photo', 8, {}); else if (s === 'stretch') put('stretch', 5.5, {});
      if (s !== 'look') put('look', 3 + r() * 3, { mood: floor(r() * 2) });
    }
    go(first); return { acts, len: t };
  }

  /* ---- 몸 ---- */
  // 두 마디로 된 팔다리: 뿌리와 끝이 정해지면 가운데 관절은 pole 쪽으로 굽습니다
  function bend(a, c, l1, l2, pole) { let d = c.map((v, i) => v - a[i]), n = hypot(...d); const e = 0.018, edge = l1 + l2 - e, top = n > edge ? edge + e * (1 - Math.exp((edge - n) / e)) * 0.98 : n; if (n > edge) { c = a.map((v, i) => v + d[i] / n * top); d = c.map((v, i) => v - a[i]); n = top; }
    const u = d.map((v) => v / (n || 1)), k = (n * n + l1 * l1 - l2 * l2) / (2 * n || 1), h = sqrt(max(0, l1 * l1 - k * k)), dp = pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2], q = pole.map((v, i) => v - u[i] * dp), m = hypot(...q) || 1; return [a.map((v, i) => v + u[i] * k + q[i] / m * h), c]; }
  function pose(P, t, umbrella) {
    t = ((t % P.len) + P.len) % P.len; let i = P.acts.length - 1; while (i > 0 && P.acts[i].t > t) i--; const A = P.acts[i], B = P.acts[(i + P.acts.length - 1) % P.acts.length], s = t - A.t, dir = (x) => (x.kind === 'walk' ? x.way * 1.42 : x.kind === 'sit' ? 0.10 : 0.06 * (x.mood ? 1 : -1));
    // 자리와 방향. 걸음은 천천히 시작하고 멈춥니다
    let u = A.from, go = 0, q = 0, feet = null; if (A.kind === 'walk') { q = clamp((s - TURN) / CYCLE, 0, A.w.q); const w = tracks(A.w, q, A.d); go = w.amp; feet = w.feet; u = mix(A.from, A.to, w.gone / A.d); }
    const p0 = START + q, full = min(go, 1), around = abs(dir(A) - dir(B)) > 0.5 ? clamp(s / 0.95) : 0; // around: 몸을 돌릴 때 제자리에서 발을 번갈아 옮깁니다
    const yaw = mix(dir(B), dir(A), ease(s / 0.9)), on = (kind, up, down) => (A.kind === kind ? ease(s / up) * ease((A.dur - s) / down) : 0), dry = 1 - umbrella;
    const sit = on('sit', 2.0, 1.7) * dry, snap = on('photo', 1.1, 1) * dry, yawn = on('stretch', 1.5, 1.3) * dry, mood = (A.mood || 0) * ease(s / 1.2) * ease((A.dur - s) / 1.2) * (A.kind === 'look' ? 1 : 0), br = sin(t * 1.5) * (1 - full), low = A.kind === 'sit' && A.mood ? sit : 0;
    // 골반과 등
    const sway = sin(t * 0.55) * 0.012 * (1 - full) * (1 - sit), pel = [sway + 0.020 * sin((p0 - 0.05) * 2 * PI) * -full, mix(0, -0.43, sit), mix(stand(p0, go) - 0.008 * (1 - full) - 0.012 * sin(PI * around), 0.125, sit)], lean = 0.035 * full + 0.02 + sin(PI * clamp(sit)) * 0.62 * (sit < 1 ? 1 : 0) + mix(0.34, -0.24, low / max(sit, 1e-3)) * sit - yawn * 0.10, up = [0, sin(lean), cos(lean)], along = (k, x = 0, f = 0) => [pel[0] * (1 - k) + x, pel[1] + up[1] * k + up[2] * f, pel[2] + up[2] * k - up[1] * f];
    const chest = along(0.30 + br * 0.002), neck = along(0.505), nod = mix(-0.06, -0.16, yawn) - sit * lean * 0.7, head = add(neck, [0, sin(lean * 0.4 + nod * 0.3) * 0.16 + 0.015, 0.165]);
    // 다리: 디딘 발은 땅에 붙어 있고 다른 발이 앞으로 넘어갑니다
    const J = [pel, chest, neck, head], legs = [];
    for (const g of [-1, 1]) { const l = raw(p0 + (g > 0 ? 0.5 : 0), go), rest = g * 0.03 + (g > 0 ? 0.05 : 0) * mood, hop = 0.05 * sin(PI * clamp(around * 2 - (g > 0 ? 0 : 1))), still = min(1, full * 4), tilt = l.tilt * still, f = feet ? feet[g > 0 ? 1 : 0] - roll(tilt) : rest;
      const ank = [g * mix(mix(0.095, 0.062, full), 0.13, sit), mix(f, low * 0.20 + (g > 0 ? 0.07 : 0), sit), mix(0.075, max(0.05, pel[2] + l.z), still) + hop], hip = add(pel, [g * 0.088, -0.009 * g * cos(p0 * 2 * PI) * -full, 0]), [knee, foot] = bend(hip, ank, THIGH, SHIN, [g * 0.12 * (1 - full), 1, 0.25]), toe = add(foot, [g * 0.03, 0.155 * cos(tilt) + 0.037 * sin(tilt), 0.155 * sin(tilt) - 0.037 * cos(tilt)]); J.push(hip, knee, foot, toe); }
    // 팔: 손이 갈 자리를 동작마다 정해 섞습니다
    const hand = [1.21, 0];
    for (const g of [-1, 1]) { const ph = cos((p0 + (g > 0 ? 0.5 : 0) - 0.03) * 2 * PI), sh = along(0.455, g * 0.185, -0.022 * ph * full), sw = (0.01 - 0.28 * ph) * full + 0.03, el0 = sw + 0.16 + (0.08 - 0.12 * ph) * full; let h = add(sh, [g * 0.045, 0.285 * sin(sw) + 0.265 * sin(el0), -0.285 * cos(sw) - 0.265 * cos(el0)]), pole = [g * 0.25, -1, -0.1];
      const to = (q, w, pl) => { h = mixv(h, q, w); if (pl) pole = mixv(pole, pl, min(1, w * 6)); };
      to([g * 0.205, pel[1] + 0.09, pel[2] + 0.02], mood * (1 - full) * (1 - sit), [g * 0.9, -1, 0]); // 주머니
      to(low > 0 ? [g * 0.30, pel[1] - 0.27, 0.05] : [g * 0.07, -0.02 + 0.03 * g, 0.40], sit, low > 0 ? [g * 0.3, -1, 0.2] : [g * 1, -0.2, -0.3]); // 무릎을 안거나 뒤로 짚고 앉기
      to([g * 0.075, 0.30, pel[2] + 0.75], snap, [g * 1, 0.1, -0.7]); to([g * 0.09, -0.03, pel[2] + 1.02], yawn, [g * 1, -0.2, 0.2]); h = add(h, [g * 0.34 * sin(PI * yawn), 0.20 * sin(PI * yawn), 0]); // 팔을 옆으로 크게 돌려 올립니다
     
      if (g > 0) to([0.13, 0.20, pel[2] + 0.26], umbrella, [0.5, -0.6, -1]); else to([-0.205, 0.09, pel[2] + 0.02], umbrella * (1 - full), [-0.9, -1, 0]);
      const [el, ha] = bend(sh, h, 0.285, 0.265, pole); J.push(sh, el, ha); if (g > 0) { hand[0] = ha; } }
    const turn = (0.55 * sin(t * 0.31) + 0.35 * sin(t * 0.83 + 1)) * 0.75 * (1 - snap) * (1 - full * 0.75), c = cos(yaw), d = sin(yaw), spin = (v) => [v[0] * c + v[1] * d, -v[0] * d + v[1] * c, v[2]];
    return { u, J: J.map(spin), front: [d, c, 0], up: spin(up), face: [sin(yaw + turn), cos(yaw + turn), 0], grip: spin(hand[0]), snap, sit };
  }

  /* ---- 그리기 ---- */
  const HEAD = `#version 300 es
precision highp float;precision highp int;
`, VS = HEAD + `uniform vec3 uRel,uShift;uniform vec4 uRect;uniform float uPix;out vec2 vA;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float z=uRel.y;vA=(uRel.xz+vec2(0.,.98)-uShift.xy+q*vec2(1.5,1.55))/z;gl_Position=vec4((vA-uRect.xy)/uRect.zw,0.,1.);}`, FS = HEAD + `in vec2 vA;out vec4 o;uniform sampler2D uData;uniform vec4 uPic;uniform vec3 uRel,uShift,uJ[18],uFront,uUp,uFace,uGrip,uKey,uTop,uAmb,uSunD,uHiD,uFire;uniform vec2 uSlope;uniform float uPix,uOpen,uSnap,uLamp;
float w0;
float cone(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 ba=b-a,pa=p-a;float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.,1.);return length(pa-ba*h)-mix(r1,r2,h);}
float join(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
// 거리와 재질: 1 외투 2 바지 3 신발 4 살 5 머리카락 6 가방 7 우산 8 화면
vec2 map(vec3 p){vec2 m=vec2(1e3,0.);vec3 R=vec3(uFront.y,-uFront.x,0.);
  #define PUT(D,I) {float x_=D;if(x_<m.x)m=vec2(x_,I);}
  float leg=1e3;for(int i=4;i<12;i+=4){float l=join(cone(p,uJ[i],uJ[i+1],.092,.066),cone(p,uJ[i+1],uJ[i+2],.066,.050),.03);leg=min(leg,l);vec3 v=(uJ[i+3]-uJ[i+2])/.16;PUT(cone(p,uJ[i+2]-v*.032-cross(R,v)*.037,uJ[i+3],.047,.038),3.)}PUT(leg,2.)
  vec3 mid=mix(uJ[0],uJ[1],.5),q=p-mid;float fl=dot(q,uFront);vec3 e=p+uFront*fl*.42; // 몸통은 앞뒤로 납작합니다
  float body=join(cone(e,uJ[0]-uUp*.02,uJ[1],.168,.172),cone(e,uJ[12]*.86+uJ[1]*.14,uJ[15]*.86+uJ[1]*.14,.070,.070),.13);body=join(body,cone(p,mix(uJ[4],uJ[5],.06),mix(uJ[4],uJ[5],.34),.108,.098),.07);body=join(body,cone(p,mix(uJ[8],uJ[9],.06),mix(uJ[8],uJ[9],.34),.108,.098),.07);
  for(int i=12;i<18;i+=3){body=join(body,join(cone(p,uJ[i],uJ[i+1],.060,.049),cone(p,uJ[i+1],mix(uJ[i+1],uJ[i+2],.90),.050,.038),.02),.035);PUT(cone(p,mix(uJ[i+1],uJ[i+2],.93),uJ[i+2]+(uJ[i+2]-uJ[i+1])*.16,.032,.026),4.)}
  body=join(body,cone(p,uJ[2]-uUp*.05,uJ[2]+uUp*.012,.075,.062),.05);PUT(body,1.)
  vec3 h=uJ[3];PUT(cone(p,uJ[2],h-vec3(0,0,.04),.049,.047),4.)PUT(cone(p,h+uFace*.018-vec3(0,0,.045),h+uFace*.012+vec3(0,0,.03),.066,.083),4.)
  float hair=cone(p,h-uFace*.022+vec3(0,0,.032),h-uFace*.030-vec3(0,0,.030),.098,.080);hair=max(hair,dot(p-h,uFace)*.8-(p.z-h.z)*.55-.030);PUT(hair,5.)
  vec3 c=mix(uJ[0],uJ[2],.60)-uFront*.185;q=p-c;vec3 b=abs(vec3(dot(q,R),dot(q,uFront),dot(q,uUp)))-vec3(.095,.030,.150);PUT(length(max(b,0.))+min(max(b.x,max(b.y,b.z)),0.)-.055,6.)
  q-=-uFront*.075-uUp*.07;b=abs(vec3(dot(q,R),dot(q,uFront),dot(q,uUp)))-vec3(.070,.015,.050);PUT(length(max(b,0.))+min(max(b.x,max(b.y,b.z)),0.)-.028,6.)
  if(uSnap>.3){vec3 s=(uJ[14]+uJ[17])*.5+vec3(0,0,.055);q=p-s;b=abs(vec3(dot(q,R),dot(q,uFront),q.z))-vec3(.072,.004,.034);PUT(length(max(b,0.))+min(max(b.x,max(b.y,b.z)),0.)-.004,8.)}
  if(uOpen>.02){vec3 g=uGrip,t=g+vec3(-.03,-.02,.80);PUT(cone(p,g-vec3(0,0,.10),t-vec3(0,0,.03),.008,.008),3.)float r=mix(.06,.56,uOpen),H=mix(.70,.26,uOpen);q=p-t;float l=length(q.xy),an=atan(q.y,q.x),ri=.5+.5*cos(an*8.);float top=-H*(l*l)/(r*r)*(1.-.07*ri*l/r);float d=abs(q.z-top)*.62-.004;d=max(d,(l-r*(1.-.045*(1.-ri)))*.9);PUT(d,7.)}
  m.x+=w0*.5;return m;}
float far(vec2 a){vec4 m=textureLod(uData,(a-uPic.xy)/uPic.zw,0.);return m.g<.5?1e5:.5*exp(m.r*255./254.*10.0858);}
// 몸을 감싼 기둥을 비껴가는 빛은 따라가 볼 필요가 없습니다
bool near(vec3 o,vec3 d){float m=dot(d.xy,d.xy),R=mix(.64,.86,step(.02,uOpen));if(m<1e-5)return dot(o.xy,o.xy)<R*R;float t=-dot(o.xy,d.xy)/m;vec2 q=o.xy+d.xy*t;float g=R*R-dot(q,q);if(g<0.)return false;float z=o.z+d.z*t,w=sqrt(g/m)*abs(d.z);return z+w>-.2&&z-w<mix(2.05,2.35,step(.02,uOpen));}
float shade(vec3 p,vec3 l,float k){if(!near(p,l))return 1.;float s=1.,t=.03;for(int i=0;i<16;i++){float d=map(p+l*t).x;s=min(s,k*d/t);t+=clamp(d,.02,.25);if(s<.02||t>2.6)break;}return clamp(s,0.,1.);}
float grain(vec2 p){return fract(sin(dot(floor(p),vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 a=vA+uShift.xy/uRel.y;vec3 D=normalize(vec3(a.x,1.,a.y)),O=-uRel;float L=length(vec3(a.x,1.,a.y));w0=uPix*uRel.y*.75;
  float t=(uRel.y-1.3)*L,best=1e3,bt=t;vec2 h=vec2(1e3,0.);if(near(O,D))for(int i=0;i<44;i++){vec3 p=O+D*t;h=map(p);if(h.x<best){best=h.x;bt=t;}if(h.x<.0015||t>(uRel.y+1.4)*L)break;t+=max(h.x*.9,.0015);}
  float A=clamp(1.-best/w0,0.,1.);if(best<.002)A=1.;vec3 c=vec3(0);
  if(A>.004){vec3 p=O+D*bt;float id=map(p).y;vec2 e=vec2(max(.006,w0*.35),0.);vec3 n=normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x)+1e-6);if(dot(n,D)>0.)n=normalize(n-D*dot(n,D)*1.02);
    vec3 al=id<1.5?vec3(.060,.078,.112):id<2.5?vec3(.050,.048,.047):id<3.5?vec3(.34,.33,.31):id<4.5?vec3(.50,.31,.22):id<5.5?vec3(.016,.013,.012):id<6.5?vec3(.30,.115,.050):id<7.5?vec3(.56,.36,.07):vec3(.02);
    float ao=clamp(.35+.65*map(p+n*.09).x/.09,.25,1.)*mix(.55,1.,smoothstep(0.,.5,p.z)),s1=shade(p+n*.02,uSunD,7.),s2=shade(p+n*.02,uHiD,7.);
    vec3 li=uAmb*(.50+.34*n.z)*ao+uKey*max(dot(n,uSunD),0.)*s1+uTop*max(dot(n,uHiD),0.)*s2+uFire*uLamp*(.05*max(n.y*.9-n.z*.3,0.)+.004)*ao;
    if(id>6.5&&id<7.5){n=normalize(vec3(p.xy-uGrip.xy,.75));li=uAmb*.80+(uKey*(.25+.6*max(dot(n,uSunD),0.))+uTop*(.25+.6*max(dot(n,uHiD),0.)))+uFire*uLamp*.13;li*=.90+.10*cos(atan(p.y-uGrip.y,p.x-uGrip.x)*8.);}
    /* 위는 우산: 얇은 천은 빛이 비칩니다 */ c=al*li;float fr=pow(1.-max(dot(-D,n),0.),4.);c+=(uAmb*.05+uFire*uLamp*.022*max(n.y+.3,0.))*fr;if(id>7.5)c=mix(vec3(.30,.42,.55),vec3(.55,.70,.95),step(0.,-n.y))*(.10+.55*uLamp);
    A*=smoothstep(-.01,.075,p.z-dot(uSlope,p.xy)+(grain(p.xy*vec2(90.,20.)+p.z)-.5)*.05);}
  // 발밑 그늘과 그림자
  float S=0.;if(A<.99){vec3 N=normalize(vec3(-uSlope,1.));float dn=dot(D,N);if(dn<-.001){float g=-dot(O,N)/dn;vec3 p=O+D*g;vec2 b=p.xy;float edge=smoothstep(1.45,.9,abs(b.x))*smoothstep(3.2,1.6,abs(b.y));if(edge>.01&&far(vA)<70.){float d=dot(b,b)<1.3?map(p+N*.03).x:1.,ao=.60*exp(-max(d,0.)*7.),k1=dot(uKey,vec3(.33))*max(dot(N,uSunD),0.),k2=dot(uTop,vec3(.33))*max(dot(N,uHiD),0.),am=dot(uAmb,vec3(.33))*.8+1e-4;
      float s1=k1>.001?shade(p+N*.03,uSunD,5.):1.,s2=k2>.001?shade(p+N*.03,uHiD,5.):1.;S=(1.-(am*(1.-ao)+k1*s1*(1.-ao*.4)+k2*s2*(1.-ao*.4))/(am+k1+k2))*edge*(.86+.28*grain(p.xy*vec2(70.,24.)));}}}
  S=clamp(S,0.,.9);o=vec4(c*A,A+(1.-A)*S);}`;

  const kit = {}; let P = null, key = '', wet = 0;
  // 걸을 길: [x, y, z, ...]. 화면에 발까지 보이고, 왼쪽 아래의 시각과 오른쪽 아래의 단추에 겹치지 않는 곳만 걷습니다
  const at = (q, x) => { let i = 3; while (i < q.length - 3 && q[i] < x) i += 3; const t = clamp((x - q[i - 3]) / (q[i] - q[i - 3])); return [x, mix(q[i - 2], q[i + 1], t), mix(q[i - 1], q[i + 2], t), (q[i + 2] - q[i - 1]) / (q[i] - q[i - 3])]; };
  C.walker = (E, { q, T, dt, eye, rect, from, rain, calm, bends, ...env }) => {
    const { gl, program, use, set, bind, none } = E, [cx, cy, hw, hh] = rect, seen = [], cw = E.canvas.clientWidth || 1440, from0 = env.tall ? 0.5 : max(0.25, min(0.4, 300 / cw)), to0 = env.tall ? 0.93 : 1 - min(0.35, 340 / cw); for (let i = 0; i < q.length; i += 3) { const y = q[i + 1], a = (q[i] - eye[0]) / y, b = (q[i + 2] - eye[2]) / y, left = (a - cx + hw) / (2 * hw); if (left > from0 && left < to0 && b > cy - hh + 0.006) seen.push(q[i]); }
    if (seen.length < 2) return; const lo = seen[0], hi = seen[seen.length - 1], k = `${from}:${lo.toFixed(1)}:${hi.toFixed(1)}`;
    if (k !== key) { key = k; let a = (from * 2654435761) >>> 0; P = plan(() => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, hi - lo); }
    wet = dt > 1 || calm ? +(rain > 0.25) : clamp(wet + (rain > 0.25 ? dt : -dt) / 1.6); const b = pose(P, calm ? 4 : T, ease(wet)), [x, y, z, sx] = at(q, mix(lo, hi, b.u)), J = new Float32Array(54); b.J.forEach((v, i) => J.set(v, i * 3));
    // 비탈에서는 두 발이 저마다 땅을 밟습니다
    for (const i of [6, 7, 10, 11]) J[i * 3 + 2] += J[i * 3] * sx;
    kit.t = T; kit.p = kit.p || program(VS, FS); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use(kit.p); bind(4, env.data);
    set({ uData: 4, uPic: env.uPic, uRect: rect, uShift: env.uShift, uPix: env.uPix, uRel: [x - eye[0], y - eye[1], z - eye[2]], uJ: J, uFront: b.front, uUp: b.up, uFace: b.face, uGrip: b.grip, uKey: env.key, uTop: env.top, uAmb: env.amb, uSunD: env.sun, uHiD: env.hi, uFire: env.fire, uLamp: env.lamp, uSlope: [sx, env.slope], uOpen: ease(wet), uSnap: b.snap });
    gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND);
    C.walker.last = [((x - eye[0]) / (y - eye[1]) - cx) / hw / 2 + 0.5, 0.5 - ((z - eye[2]) / (y - eye[1]) - cy) / hh / 2, 1.5 / (y - eye[1]) / hh / 2 * E.canvas.height]; // 화면에서의 자리
  };
  C.walker.now = () => ({ plan: P, t: kit.t }); // 살펴볼 때 씁니다
})();
