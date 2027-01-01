// 접힌 도시의 언덕에 있는 사람. 걷다가 멈춰서 바라보고, 앉고, 사진을 찍고, 비가 오면 우산을 씁니다.
// 몸은 관절 자리만 정해 보내고, 모양은 셰이더가 거리식으로 빚습니다. 좌표는 발 디딘 땅이 0 이고 미터입니다(x 오른쪽, y 도시 쪽, z 위).
(() => {
  'use strict';
  const C = window.PlateWorld; if (!C) return;
  const { sin, cos, tan, abs, min, max, PI, hypot, sqrt, floor } = Math, mix = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
  const mixv = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), add = (a, b) => a.map((v, i) => v + b[i]);

  /* ---- 하루의 걸음: 어디로 걸어가 무엇을 얼마나 하는지 미리 정해 두고 되풀이합니다 ---- */
  const PACE = 0.95, STRIDE = 1.06;
  function plan(r, width) {
    const acts = []; let at = 0.45 + r() * 0.3, t = 0; const first = at, put = (kind, dur, o) => { acts.push({ kind, t, dur, from: at, to: at, ...o }); t += dur; };
    const go = (to) => { const d = abs(to - at) * width; if (d < 0.5) return; put('walk', d / PACE + 1.3, { to, d, way: to > at ? 1 : -1 }); at = to; };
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
  function bend(a, c, l1, l2, pole) { let d = c.map((v, i) => v - a[i]), n = hypot(...d); const top = (l1 + l2) * 0.998; if (n > top) { c = a.map((v, i) => v + d[i] / n * top); d = c.map((v, i) => v - a[i]); n = top; }
    const u = d.map((v) => v / (n || 1)), k = (n * n + l1 * l1 - l2 * l2) / (2 * n || 1), h = sqrt(max(0, l1 * l1 - k * k)), dp = pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2], q = pole.map((v, i) => v - u[i] * dp), m = hypot(...q) || 1; return [a.map((v, i) => v + u[i] * k + q[i] / m * h), c]; }
  function pose(P, t, umbrella) {
    t = ((t % P.len) + P.len) % P.len; let i = P.acts.length - 1; while (i > 0 && P.acts[i].t > t) i--; const A = P.acts[i], B = P.acts[(i + P.acts.length - 1) % P.acts.length], s = t - A.t, dir = (x) => (x.kind === 'walk' ? x.way * 1.42 : x.kind === 'sit' ? 0.10 : 0.06 * (x.mood ? 1 : -1));
    // 자리와 방향. 걸음은 천천히 시작하고 멈춥니다
    let u = A.from, gone = 0, go = 0; if (A.kind === 'walk') { const q = clamp((s - 0.3) / (A.dur - 0.5)), e = 0.11, v = 1 / (1 - e), f = q < e ? v * q * q / (2 * e) : q > 1 - e ? 1 - v * (1 - q) * (1 - q) / (2 * e) : v * (q - e / 2); u = mix(A.from, A.to, f); gone = f * A.d; go = clamp(min(q, 1 - q) / e); }
    const yaw = mix(dir(B), dir(A), ease(s / 0.9)), on = (kind, up, down) => (A.kind === kind ? ease(s / up) * ease((A.dur - s) / down) : 0), dry = 1 - umbrella;
    const sit = on('sit', 2.0, 1.7) * dry, snap = on('photo', 1.1, 1) * dry, yawn = on('stretch', 1.5, 1.3) * dry, mood = (A.mood || 0) * ease(s / 1.2) * ease((A.dur - s) / 1.2) * (A.kind === 'look' ? 1 : 0), cyc = gone / STRIDE, br = sin(t * 1.5), low = A.kind === 'sit' && A.mood ? sit : 0;
    // 골반과 등
    const sway = sin(t * 0.55) * 0.012 * (1 - go) * (1 - sit), pel = [sway + 0.018 * sin(cyc * 2 * PI) * go, mix(0, -0.43, sit), mix(0.912 - 0.028 * go + 0.017 * cos((cyc - 0.3) * 4 * PI) * go, 0.125, sit)], lean = 0.045 * go + 0.02 + sin(PI * clamp(sit)) * 0.62 * (sit < 1 ? 1 : 0) + mix(0.34, -0.24, low / max(sit, 1e-3)) * sit - yawn * 0.10, up = [0, sin(lean), cos(lean)], along = (k, x = 0, f = 0) => [pel[0] * (1 - k) + x, pel[1] + up[1] * k + up[2] * f, pel[2] + up[2] * k - up[1] * f];
    const chest = along(0.30 + br * 0.002), neck = along(0.505), nod = mix(-0.06, -0.16, yawn) - sit * lean * 0.7, head = add(neck, [0, sin(lean * 0.4 + nod * 0.3) * 0.16 + 0.015, 0.165]);
    // 다리: 디딘 발은 땅에 붙어 있고 다른 발이 앞으로 넘어갑니다
    const J = [pel, chest, neck, head], legs = [], tw = 0.10 * go;
    for (const g of [-1, 1]) { const p = (((cyc + (g > 0 ? 0.5 : 0)) % 1) + 1) % 1, half = STRIDE * 0.3; let f, h; if (p < 0.6) { f = half * (1 - p / 0.3); h = 0.055 * ease((p - 0.42) / 0.18); } else { const q = (p - 0.6) / 0.4; f = -half + 2 * half * ease(q); h = 0.055 * (1 - q) + 0.085 * sin(PI * q); }
      const rest = g * 0.03 + (g > 0 ? 0.05 : 0) * mood, ank = [g * mix(mix(0.095, 0.075, go), 0.13, sit), mix(mix(rest, f, go), low * 0.20 + (g > 0 ? 0.07 : 0), sit), 0.075 + h * go], hip = add(pel, [g * 0.088, 0, 0]), [knee, foot] = bend(hip, ank, 0.43, 0.417, [g * 0.12, 1, 0.25]), toe = add(foot, [g * 0.03, 0.155 * (1 - 0.1 * go), -0.040 - (p < 0.6 ? h * 0.8 : -0.02 * sin(PI * (p - 0.6) / 0.4)) * go]); J.push(hip, knee, foot, toe); }
    // 팔: 손이 갈 자리를 동작마다 정해 섞습니다
    const hand = [1.21, 0];
    for (const g of [-1, 1]) { const sh = along(0.455, g * 0.185), sw = sin((cyc + (g > 0 ? 0 : 0.5)) * 2 * PI + 0.35) * 0.46 * go; let h = add(sh, [g * 0.05, sin(sw) * 0.5 + 0.05, -cos(sw) * 0.5 + max(0, sw) * 0.05]), pole = [g * 0.25, -1, -0.1];
      const to = (q, w, pl) => { h = mixv(h, q, w); if (pl) pole = mixv(pole, pl, w); };
      to([g * 0.205, pel[1] + 0.09, pel[2] + 0.02], mood * (1 - go) * (1 - sit), [g * 0.9, -1, 0]); // 주머니
      to(low > 0 ? [g * 0.30, pel[1] - 0.27, 0.05] : [g * 0.07, -0.02 + 0.03 * g, 0.40], sit, low > 0 ? [g * 0.3, -1, 0.2] : [g * 1, -0.2, -0.3]); // 무릎을 안거나 뒤로 짚고 앉기
      to([g * 0.075, 0.30, pel[2] + 0.75], snap, [g * 1, 0.1, -0.7]); to([g * 0.09, -0.03, pel[2] + 1.02], yawn, [g * 1, -0.2, 0.2]);
      if (g > 0) to([0.13, 0.20, pel[2] + 0.26], umbrella, [0.5, -0.6, -1]); else to([-0.205, 0.09, pel[2] + 0.02], umbrella * (1 - go), [-0.9, -1, 0]);
      const [el, ha] = bend(sh, h, 0.285, 0.265, pole); J.push(sh, el, ha); if (g > 0) { hand[0] = ha; } }
    const turn = (0.55 * sin(t * 0.31) + 0.35 * sin(t * 0.83 + 1)) * 0.75 * (1 - snap) * (1 - go * 0.75), c = cos(yaw), d = sin(yaw), q = tw ? tw : 0, spin = (v) => [v[0] * c + v[1] * d, -v[0] * d + v[1] * c, v[2]];
    return { u, J: J.map(spin), front: [d, c, 0], up: spin(up), face: [sin(yaw + turn + q * 0), cos(yaw + turn), 0], grip: spin(hand[0]), snap, sit };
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
  float leg=1e3;for(int i=4;i<12;i+=4){float l=join(cone(p,uJ[i],uJ[i+1],.092,.066),cone(p,uJ[i+1],uJ[i+2],.066,.050),.03);leg=min(leg,l);PUT(cone(p,uJ[i+2]-vec3(0,0,.025)-uFront*.035,uJ[i+3],.047,.040),3.)}PUT(leg,2.)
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
float shade(vec3 p,vec3 l,float k){float s=1.,t=.03;for(int i=0;i<16;i++){float d=map(p+l*t).x;s=min(s,k*d/t);t+=clamp(d,.02,.25);if(s<.02||t>2.6)break;}return clamp(s,0.,1.);}
float grain(vec2 p){return fract(sin(dot(floor(p),vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 a=vA+uShift.xy/uRel.y;vec3 D=normalize(vec3(a.x,1.,a.y)),O=-uRel;float L=length(vec3(a.x,1.,a.y));w0=uPix*uRel.y*.75;
  float t=(uRel.y-1.3)*L,best=1e3,bt=t;vec2 h=vec2(1e3,0.);for(int i=0;i<44;i++){vec3 p=O+D*t;h=map(p);if(h.x<best){best=h.x;bt=t;}if(h.x<.0015||t>(uRel.y+1.4)*L)break;t+=max(h.x*.9,.0015);}
  float A=clamp(1.-best/w0,0.,1.);if(best<.002)A=1.;vec3 c=vec3(0);
  if(A>.004){vec3 p=O+D*bt;float id=map(p).y;vec2 e=vec2(max(.006,w0*.35),0.);vec3 n=normalize(vec3(map(p+e.xyy).x-map(p-e.xyy).x,map(p+e.yxy).x-map(p-e.yxy).x,map(p+e.yyx).x-map(p-e.yyx).x)+1e-6);if(dot(n,D)>0.)n=normalize(n-D*dot(n,D)*1.02);
    vec3 al=id<1.5?vec3(.060,.078,.112):id<2.5?vec3(.050,.048,.047):id<3.5?vec3(.34,.33,.31):id<4.5?vec3(.50,.31,.22):id<5.5?vec3(.016,.013,.012):id<6.5?vec3(.30,.115,.050):id<7.5?vec3(.56,.36,.07):vec3(.02);
    float ao=clamp(.35+.65*map(p+n*.09).x/.09,.25,1.)*mix(.55,1.,smoothstep(0.,.5,p.z)),s1=shade(p+n*.02,uSunD,7.),s2=shade(p+n*.02,uHiD,7.);
    vec3 li=uAmb*(.50+.34*n.z)*ao+uKey*max(dot(n,uSunD),0.)*s1+uTop*max(dot(n,uHiD),0.)*s2+uFire*uLamp*(.05*max(n.y*.9-n.z*.3,0.)+.004)*ao;
    if(id>6.5&&id<7.5){n=normalize(vec3(p.xy-uGrip.xy,.75));li=uAmb*.80+(uKey*(.25+.6*max(dot(n,uSunD),0.))+uTop*(.25+.6*max(dot(n,uHiD),0.)))+uFire*uLamp*.03;li*=.90+.10*cos(atan(p.y-uGrip.y,p.x-uGrip.x)*8.);}
    /* 위는 우산: 얇은 천은 빛이 비칩니다 */ c=al*li;float fr=pow(1.-max(dot(-D,n),0.),4.);c+=(uAmb*.05+uFire*uLamp*.022*max(n.y+.3,0.))*fr;if(id>7.5)c=mix(vec3(.30,.42,.55),vec3(.55,.70,.95),step(0.,-n.y))*(.10+.55*uLamp);
    A*=smoothstep(-.01,.075,p.z-dot(uSlope,p.xy)+(grain(p.xy*vec2(90.,20.)+p.z)-.5)*.05);}
  // 발밑 그늘과 그림자
  float S=0.;if(A<.99){vec3 N=normalize(vec3(-uSlope,1.));float dn=dot(D,N);if(dn<-.001){float g=-dot(O,N)/dn;vec3 p=O+D*g;vec2 b=p.xy;float edge=smoothstep(1.45,.9,abs(b.x))*smoothstep(3.2,1.6,abs(b.y));if(edge>.01&&far(vA)<70.){float d=map(p+N*.03).x,ao=.60*exp(-max(d,0.)*7.),k1=dot(uKey,vec3(.33))*max(dot(N,uSunD),0.),k2=dot(uTop,vec3(.33))*max(dot(N,uHiD),0.),am=dot(uAmb,vec3(.33))*.8+1e-4;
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
