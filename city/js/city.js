(() => {
  'use strict';
  if (!window.SeaEngine) return;
  const { SeaModels, SeaShaders: SH, CityBuild } = window;
  const { canvas, gl, clamp, mix, step, mix3, mul3, add3, mul, place, look, program, use, set, bind, none, upload, SHN, shadowTex, shadowF, now, world, pointer, solar, grade, finish, screen, run } = window.SeaEngine;

  /* ---- 셰이더 ---- */
  // 상자마다 보이는 세 면(위, 앞, 옆)만 그립니다. uRef: 보는 쪽(그림자에서는 빛 쪽)
  const boxV = SH.HEAD + `
layout(location=0) in vec3 iP;layout(location=1) in vec3 iS;layout(location=2) in vec4 iC;layout(location=3) in vec4 iG;
uniform mat4 uVP;uniform vec3 uRef;uniform float uSun3;out vec3 vP,vL;flat out vec3 vN,vS,vG;flat out vec4 vC;flat out float vR;
void main(){
  int f=gl_VertexID/6,i=gl_VertexID%6;vec2 q=i==0?vec2(0,0):(i==1||i==3)?vec2(1,0):(i==2||i==5)?vec2(0,1):vec2(1,1);
  float sx=uSun3>.5?sign(uRef.x+1e-4):(uRef.x>iP.x?1.:-1.),sz=uSun3>.5?sign(uRef.z+1e-4):(uRef.z>iP.z?1.:-1.);
  vec3 p;if(f==0){p=vec3(q.x-.5,1.,q.y-.5);vN=vec3(0,1,0);}else if(f==1){p=vec3(q.x-.5,q.y,.5*sz);vN=vec3(0,0,sz);}else{p=vec3(.5*sx,q.y,q.x-.5);vN=vec3(sx,0,0);}
  vL=(p+vec3(.5,0.,.5))*iS;vP=iP+p*iS;vS=iS;vC=vec4(iC.rgb,floor(iC.a*255.+.5));vG=iG.rgb;vR=iG.a;gl_Position=uVP*vec4(vP,1.);
}`;
  const boxF = SH.HEAD + SH.SKY + `
in vec3 vP,vL;flat in vec3 vN,vS,vG;flat in vec4 vC;flat in float vR;out vec4 o;
uniform vec3 uEye,uKey,uKeyC,uAmbU,uAmbD,uDeep;uniform float uLit,uSnowCap,uMist,uWet,uTempT;uniform mat4 uSM;uniform highp sampler2DShadow uShadow;
float shade(){vec4 q=uSM*vec4(vP+vN*2.5,1.);vec3 s=q.xyz*.5+.5;if(any(lessThan(s,vec3(0)))||any(greaterThan(s,vec3(1))))return 1.;float a=0.,t=1./2048.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)a+=texture(uShadow,vec3(s.xy+vec2(x,y)*t,s.z-.0012));return a/9.;}
void main(){
  vec3 V=vP-uEye;float D=length(V);V/=D;int k=int(vC.a);vec3 b=pow(vC.rgb,vec3(2.2)),G=pow(vG,vec3(2.2)),e=vec3(0),c;
  bool top=vN.y>.5;vec2 u=top?vL.xz:vec2(abs(vN.x)>.5?vL.z:vL.x,vL.y);
  vec2 g=u/4.,id=floor(g),fr=fract(g);float fw=max(length(vec2(dFdx(g.x),dFdy(g.x))),length(vec2(dFdx(g.y),dFdy(g.y)))),det=smoothstep(.75,.25,fw);
  float r=h1(id+floor(vR*97.)*13.);
  // 촘촘한 칸 무늬
  float edge=1.-smoothstep(.0,.09+fw,min(min(fr.x,1.-fr.x),min(fr.y,1.-fr.y)));
  float grain=mix(1.,(.93+.14*r)*(1.-.13*edge),det);
  float gls=0.;vec3 R=reflect(V,vN);
  if(k==5){
    vec2 w=vP.xz;float t=uT;vec3 N=normalize(vec3((vn(w*.03+vec2(t*.12,0))-.5)*.10+(vn(w*.11-vec2(0,t*.3))-.5)*.10,1.,(vn(w*.034+vec2(9.,t*.1))-.5)*.10+(vn(w*.12+vec2(t*.25,4.))-.5)*.10));
    R=reflect(V,N);R.y=abs(R.y)+.01;R=normalize(R);float F=.03+.97*pow(1.-max(dot(-V,N),0.),5.);
    c=mix(uDeep,skyBase(R),clamp(F*1.25,0.,.92));float op=1.-smoothstep(.5,.95,uCover);c+=uSunC*(pow(max(dot(R,uSun),0.),240.)*3.+pow(max(dot(R,uSun),0.),24.)*.22)*op*smoothstep(-.06,.03,uSun.y)+uMoonC*pow(max(dot(R,uMoon),0.),90.)*.7*op;
    float gl2=vn(vec2(w.x*.045,w.y*.006+t*.03));c+=uLit*mix(vec3(1.,.6,.28),vec3(.3,.75,.9),step(.5,vn(w*.004)))*pow(gl2,5.)*.55;c*=.94+.1*h1(floor(w/4.));
  }else{
    float l=max(dot(vN,uKey),0.);if(l>0.)l*=shade();
    float deepAO=mix(.34,1.,smoothstep(-20.,120.,vP.y));float ao=top?mix(.62,1.,smoothstep(0.,70.,vP.y)):deepAO*mix(.72,1.,smoothstep(0.,9.,vL.y));
    if(k==8){b=mix(b*vec3(1.2,.95,.7),b*vec3(.85,1.08,.8),uTempT);grain=mix(1.,.8+.4*r,det);}
    if(top&&k!=4&&k!=7){float q=h1(floor(vP.xz/4.));b=mix(b,vec3(.84,.88,.95),step(q+.001,uSnowCap)*.92);}
    vec3 amb=top?uAmbU:mix(uAmbD,uAmbU,.52)*1.04+uHor*.12*max(vN.z,0.);
    if(k==7){ // 길: 차선과 가로등, 흐르는 차
      vec2 m=mod(vP.xz,80.),q=min(m,80.-m);b=vec3(.05,.054,.064);vec2 cc=vP.xz;float on=smoothstep(3000.,1200.,D);
      float a1=step(q.x,7.)*smoothstep(.55,.9,vn(vec2(cc.y*.09+uT*(m.x>40.?1.4:-1.4),floor(cc.x/80.+.5)*7.+step(40.,m.x)*3.))),a2=step(q.y,7.)*smoothstep(.55,.9,vn(vec2(cc.x*.09+uT*(m.y>40.?1.4:-1.4),floor(cc.y/80.+.5)*5.+step(40.,m.y)*3.)));
      e+=uLit*(vec3(1.,.62,.3)*(.10+.6*a1*on)+vec3(1.,.8,.55)*.6*a2*on);ao=.55;grain=1.;
    }
    if(k<=2&&!top){
      float win,p=.12+.34*fract(vR*7.)*fract(vR*7.),strip=k==1?1.:0.;
      if(k==0)win=step(.22,fr.x)*step(fr.x,.8)*step(.24,fr.y)*step(fr.y,.8);else if(k==1)win=step(.3,fr.y)*step(fr.y,.86);else win=step(.07,fr.x)*step(.07,fr.y);
      float avg=k==0?.32:k==1?.56:.86;win=mix(avg,win,det);
      vec2 room=k==1?vec2(floor(id.x/3.),id.y):id;float rr=h1(room+floor(vR*211.)*7.);float on=mix(p,step(1.-p,rr),det);
      gls=win;vec3 wc=mix(vec3(1.,.66,.34),vec3(.62,.82,1.),step(.7,fract(vR*13.)));wc=mix(wc,G,step(.9,fract(vR*31.)));
      e+=wc*win*on*(.35+.75*fract(rr*17.))*uLit*(k==2?.5:.8);
      b=mix(b,b*.28,win*(k==2?.25:.8));
    }
    c=b*grain*(amb*ao+uKeyC*l);
    if(gls>0.){float F=.06+.6*pow(1.-max(dot(-V,vN),0.),4.);vec3 q=normalize(vec3(R.x,max(R.y,.02)+.05,R.z));c=mix(c,skyBase(q)*mix(.5,1.,deepAO),gls*F*(k==2?1.:.7));c+=uSunC*pow(max(dot(R,uSun),0.),60.)*gls*.5*(1.-uCover);}
    if(top&&uWet>.01)c=mix(c,skyBase(normalize(vec3(R.x,abs(R.y)+.02,R.z))),uWet*.22);
    if(k==4){c=b*(amb*.8+uKeyC*l*.6);e+=G*(uLit*1.05+.04);}
    if(k==6){float al=vS.y>200.?vL.y:vS.x>vS.z?vL.x:vL.z,ac=vS.y>200.?.5:vS.x>vS.z?vL.z:vL.x;float side=ac>7.5?1.:-1.;float f1=vn(vec2(al*.055-uT*side*(vS.y>200.?.35:1.5),side*4.+vR*50.));float car=smoothstep(.62,.86,f1);
      vec3 cc=side>0.?vec3(1.,.9,.72):vec3(1.,.32,.2);if(vS.y>200.)cc=G;float lane=top?step(abs(abs(ac-7.5)-3.6),2.):1.;e+=cc*car*(top?lane:.35)*(uLit*1.5+.04)+G*uLit*.14;if(top)c=mix(c,vec3(.8),car*lane*.5*(1.-uLit));}
    c+=e;
  }
  c=mix(c,skyBase(V),smoothstep(1600.,6200.,vP.y));
  // 낮게 깔린 안개
  float mist=uMist*exp(-max(vP.y,0.)/(70.+90.*min(uMist,1.)))*(.55+.9*vn(vP.xz*.0011+vec2(uT*.006,0.)))*(1.-exp(-D/1500.));
  c=mix(c,uFogC*1.02+uGlow*.1*pow(max(dot(V,uSun),0.),3.),clamp(mist,0.,.97));
  float hz=1.-exp(-pow(D*uHaze*1.25,1.45));c=mix(c,mix(skyBase(normalize(vec3(V.x,.012,V.z))),uFogC,.35),hz);o=vec4(c,1.);
}`;
  // 하늘길의 탈것
  const carV = SH.HEAD + `
layout(location=0) in vec4 iA;layout(location=1) in vec2 iB;uniform mat4 uVP;uniform float uT2;uniform vec3 uEye;out vec3 vC2;out float vF;flat out float vD,vK;
void main(){
  int f=gl_VertexID/6,i=gl_VertexID%6;vec2 q=i==0?vec2(0,0):(i==1||i==3)?vec2(1,0):(i==2||i==5)?vec2(0,1):vec2(1,1);q-=.5;
  bool away=iB.x<.5,lift=iB.x>1.5;float L=9000.,m=mod(iA.z+iA.w*uT2,L);vec3 c=away?vec3(iA.x,iA.y,-m+300.):vec3(m-L*.5,iA.y,iA.x);if(lift)c=vec3(iA.x,570.+mod(iA.z+iA.w*uT2,3600.),iA.y);
  float d=length(c-uEye),g=max(1.,d/2600.);vec3 s=(away?vec3(4.4,3.2,12.):vec3(12.,3.2,4.4))*g;if(lift)s=iB.y<.5?vec3(24.,50.,24.):vec3(32.,13.,32.);
  vec3 p=f==0?vec3(q.x,.5,q.y):f==1?vec3(q.x,q.y,.5):vec3(uEye.x>c.x?.5:-.5,q.y,q.x);
  float head=away?(iA.w>0.?0.:1.):step(0.,(away?0.:p.x)*sign(iA.w));vC2=mix(vec3(1.,.28,.16),vec3(1.,.92,.78),head);vF=f==0?1.:f==1?.8:.7;vK=lift?(iB.y<.5?.45:1.):0.;if(lift)vC2=iA.w>0.?vec3(1.,.44,.12):vec3(.10,.46,.95);vD=d;gl_Position=uVP*vec4(c+p*s,1.);
}`;
  const carF = SH.HEAD + `in vec3 vC2;in float vF;flat in float vD,vK;uniform float uLit;uniform vec3 uAmbU,uKeyC,uHor;uniform float uHaze;out vec4 o;void main(){vec3 c=mix(vec3(.75,.78,.82),vC2,vK)*(uAmbU+uKeyC*.35)*vF+vC2*uLit*1.3*smoothstep(6500.,1500.,vD);o=vec4(mix(c,uHor,1.-exp(-vD*uHaze*(vK>0.?.3:1.))),1.);}`;

  const P = { sky: program(SH.quadV, SH.skyF), box: program(boxV, boxF), depth: program(boxV, SH.HEAD + 'void main(){}'), car: program(carV, carF), vox: program(SH.voxV, SH.voxF), fall: program(SH.fallV, SH.fallF) };
  const ship = upload(CityBuild.airship());
  let W, view = null, city = null;

  function open(seed) {
    if (city) { gl.deleteVertexArray(city.vao); gl.deleteVertexArray(city.cars); city.own.forEach((b) => gl.deleteBuffer(b)); [...city.clouds, ...city.hills].forEach((m) => m.free()); }
    const asp = canvas.clientWidth / Math.max(1, canvas.clientHeight), B = CityBuild.build(seed, clamp(asp, 0.5, 2.4)), own = [], buf = (data) => { const b = gl.createBuffer(); own.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); };
    const at = (i, n, type, nrm, st, off) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, nrm, st, off); gl.vertexAttribDivisor(i, 1); };
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); buf(B.boxes); at(0, 3, gl.FLOAT, false, 24, 0); at(1, 3, gl.FLOAT, false, 24, 12); buf(B.looks); at(2, 4, gl.UNSIGNED_BYTE, true, 8, 0); at(3, 4, gl.UNSIGNED_BYTE, true, 8, 4);
    const cars = gl.createVertexArray(); gl.bindVertexArray(cars); buf(B.cars); at(0, 4, gl.FLOAT, false, 24, 0); at(1, 2, gl.FLOAT, false, 24, 16); gl.bindVertexArray(null);
    const { cloud, mesh, farIsland } = SeaModels.parts, hills = Array.from({ length: 4 }, (_, i) => upload(mesh(farIsland((seed % 700) + i * 9 + 1, 150, i === 2 ? 'cone' : 'hills'), 30, [75, 1, 12], { back: false }))), clouds = Array.from({ length: 6 }, (_, i) => { const g = cloud((seed % 9000) + i * 17 + 3); return upload(mesh(g, 7, [g.x / 2, 3, g.z / 2], { vary: 0.012 })); });
    city = { vao, cars, own, n: B.n, close: B.close, carN: B.cars.length / 6, clouds, hills }; W = B.world; return W;
  }

  const PX = [4.2e6, 2.2e6, 1.2e6, 0.7e6];
  function resize(tier) {
    const cw = canvas.clientWidth, ch = canvas.clientHeight; if (!cw || !ch) return;
    const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(PX[tier] / (cw * ch))), w = Math.max(2, Math.round(cw * d)), h = Math.max(2, Math.round(ch * d));
    if (view && view.w === w && view.h === h) return;
    if (view) view.all.forEach((t) => t.free());
    canvas.width = w; canvas.height = h; const scr = screen(w, h); view = { ...scr, tan: Math.tan((scr.asp > 1.2 ? 40 : mix(54, 40, clamp((scr.asp - 0.45) / 0.75, 0, 1))) * Math.PI / 360) };
  }

  function render(dt, st) {
    resize(st.tier); if (!view) return;
    const v = view, T = st.T, ease = 1 - Math.exp(-dt / 1.6), goal = window.Sea ? window.Sea.goal : now; for (const k in goal) now[k] = mix(now[k], goal[k], ease);
    const wide = clamp((v.asp - 0.45) / 0.75, 0, 1), s = solar(wide), L = grade(s, W.dusk), { zen, mid, hor, glow, sunC, sunCol, ambU, ambD, gray, night, moonUp, moonC, lum, fogC, open: clear, key, keyC, lampOn } = L;
    const warm = clamp((now.temp - 2) / 26, 0, 1), light = Math.max(0.02, lum(ambU) * 1.25), hazeK = 0.000085 + now.fog * 0.00016 + now.rain * 0.00011 + now.snow * 0.00016 + gray * 0.00003;
    /* 카메라: 한 바퀴에 15분쯤 걸리는 큰 원을 그리며 떠 있습니다 */
    pointer.sx = mix(pointer.sx, pointer.x * W.mirror, 1 - Math.exp(-dt / 0.9)); pointer.sy = mix(pointer.sy, pointer.y, 1 - Math.exp(-dt / 0.9));
    const a = T / 145, eye = [Math.sin(a) * 420 * (0.4 + 0.6 * wide) + pointer.sx * 26, W.alt + Math.sin(T * 0.07) * 9, 140 + Math.cos(a) * 260], yaw = pointer.sx * 0.02 - Math.sin(a) * 0.05 + (1 - wide) * 0.03, pit = -0.2 - pointer.sy * 0.012 + (1 - wide) * -0.115, f = [Math.sin(yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)];
    const persp = (n, fr) => new Float32Array([W.mirror / (v.tan * v.asp), 0, 0, 0, 0, 1 / v.tan, 0, 0, 0, 0, -(fr + n) / (fr - n), -1, 0, 0, (-2 * fr * n) / (fr - n), 0]), V0 = look(eye, f, [0, 1, 0]), VP = mul(persp(25, 16000), V0), cam3 = new Float32Array([V0[0], V0[4], V0[8], V0[1], V0[5], V0[9], V0[2], V0[6], V0[10]]);
    const ext = 2100, C0 = [0, 100, -2300], kd = key[1] < 0.16 ? mul3([key[0], 0.16, key[2]], 1 / Math.hypot(key[0], 0.16, key[2])) : key, lv = look(add3(C0, mul3(kd, 3000)), mul3(kd, -1), Math.abs(kd[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]), SM = mul(new Float32Array([1 / ext, 0, 0, 0, 0, 1 / ext, 0, 0, 0, 0, -1 / 3200, 0, 0, 0, -3000 / 3200, 1]), lv);
    gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowF); gl.viewport(0, 0, SHN, SHN); gl.clear(gl.DEPTH_BUFFER_BIT);
    if (Math.max(...keyC) > 0.004) { use(P.depth); set({ uVP: SM, uRef: kd, uSun3: 1 }); gl.bindVertexArray(city.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, city.close); }

    gl.bindFramebuffer(gl.FRAMEBUFFER, v.msaa ? v.msaa.f : v.main.f); gl.viewport(0, 0, v.w, v.h); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
    const sky = { uZen: zen, uMid: mid, uHor: hor, uGlow: mul3(glow, clear * 0.8 + 0.2), uSun: s.sun, uSunC: sunCol.some((x) => x > 0) ? sunCol : sunC, uMoon: s.moon, uMoonC: moonC, uMoonV: s.mshow, uFogC: fogC, uCover: now.cover * (now.cover > 0.5 ? 1 : 0.4), uHaze: hazeK, uNight: night, uT: T % 3600, uAur: W.aurora * night * (1 - now.cover * 0.8) * (1 - now.fog) };
    use(P.sky); gl.bindVertexArray(none); set({ ...sky, uCam: cam3, uTan: [v.tan * v.asp * W.mirror, v.tan], uStrat: step(0.35, 0.95, now.cover) * (1 - now.fog * 0.6), uDrift: T * (1.5 + now.wind * 0.35), uPhase: s.mphase, uFlip: (world.place.lat < 0 ? -1 : 1) * W.mirror, uStars: night * (1 - step(0.25, 0.8, now.cover)) * (1 - moonUp * 0.45) * (1 - now.fog) }); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    const base = { uEye: eye, uKey: key, uKeyC: keyC, uAmbU: mix3(ambU, Array(3).fill(lum(ambU)), gray * 0.8), uAmbD: mul3(ambD, 0.8), uSnowCap: clamp(now.snow * 1.2 + step(1, -6, now.temp) * 0.7, 0, 1), uTempT: warm };
    use(P.box); bind(2, shadowTex); set({ ...sky, ...base, uVP: VP, uRef: eye, uSun3: 0, uSM: SM, uShadow: 2, uLit: lampOn, uMist: now.fog * 2.6 + 0.15 * step(16, 1, Math.abs(s.alt)) + now.rain * 0.25, uWet: now.rain, uDeep: mul3(mix3([0.05, 0.12, 0.16], [0.02, 0.18, 0.24], warm), light * 1.4) }); gl.bindVertexArray(city.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, city.n);
    use(P.car); set({ uVP: VP, uT2: T, uEye: eye, uLit: lampOn, uAmbU: ambU, uKeyC: keyC, uHor: hor, uHaze: hazeK }); gl.bindVertexArray(city.cars); gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, city.carN);
    /* 먼 산, 비행선, 구름 */
    use(P.vox); set({ ...sky, uHaze: hazeK * 0.8, ...base, uVP: VP, uMirror: 0, uUseShadow: 0, uShadow: 2, uSM: SM, uPier: [0, -9e3, 0], uCabin: [0, -9e3, 0], uPierI: 0, uBeam: 0, uFlap: 0 });
    const vox = (g, m, cloud, fade = 1) => { set({ uM: m, uAt: g.at, uSize: g.size, uCloud: cloud, uFade: fade, uGlowN: lampOn }); gl.bindVertexArray(g.vao); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); };
    city.hills.forEach((g, i) => vox(g, place((i - 1.5) * 4300 + W.shift * 2, -60, -9300 - (i % 2) * 500, 0, 1), 0));
    if (now.wind < 12) for (let i = 0; i < W.ships; i++) { const run2 = 3600, d = i % 2 ? -1 : 1, x = (((T * 7 + W.shift * 9 + i * 1400) % run2) - run2 / 2) * d; vox(ship, place(x, W.alt - 190 - i * 70 + Math.sin(T * 0.1 + i) * 5, -1150 - i * 620, d > 0 ? 0 : Math.PI, 1, 0, 0), 0); }
    for (let i = 0; i < 22; i++) { const h = (n) => { const q = Math.sin(i * 91.7 + n * 47.3 + W.shift) * 43758.5453; return q - Math.floor(q); }, need = (i + 0.5) / 22, k = step(need - 0.02, need + 0.12, now.cover * 0.95); if (k < 0.02) continue; const span = 9000, x = ((h(1) * span + T * (3 + now.wind * 0.6)) % span) - span / 2, z = -1500 - h(2) * 3600, ed = step(0, 500, Math.min(x + span / 2, span / 2 - x)); vox(city.clouds[i % 6], place(x, W.alt - 330 + h(3) * 420 + (now.cover > 0.7 ? 190 : 0), z, 0, (0.7 + h(4) * 0.8) * (0.15 + 0.85 * k * ed)), 1); }
    gl.enable(gl.BLEND); gl.depthMask(false); gl.disable(gl.DEPTH_TEST);
    [[1, now.rain, 2600], [0, now.snow, 1500]].forEach(([rainy, k, n]) => { if (k < 0.03) return; gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); use(P.fall); gl.bindVertexArray(none); const c = add3(mul3(hor, rainy ? 0.75 : 0.9), rainy ? [0.02, 0.022, 0.026] : add3(mul3(ambU, 0.35), [0.03, 0.033, 0.04])); set({ uVP: mul(persp(2, 200), V0), uT: T % 3600, uRainy: rainy, uWind: clamp(now.wind, 0, 8), uEye: [eye[0], eye[1] - 6, eye[2]], uC: [...c, (rainy ? 0.34 : 0.92) * Math.min(1, k * 2)] }); gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, Math.round(n * k)); });
    finish(v, night, st.tier < 3 ? 1 : 0, st.intro);
  }
  run({ tiers: PX.length, open, render, info: () => ({ w: view && view.w, h: view && view.h, boxes: city && city.n }) });
})();
