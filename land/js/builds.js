// 건물, 다리, 탑: 상자와 둥근 기둥 두 모형을 수만 번 늘이고 돌려 씁니다. 창문과 불빛은 셰이더가 그립니다.
(() => {
  'use strict';
  if (!window.SeaEngine) return;
  const { gl, mul, mul3, add3, look, use, set, shadowTex, shadowF, SHN, none } = window.SeaEngine, S = window.LandShaders;
  // 종류: 0 낮은 집, 1 아파트, 2 유리 건물, 3 흰 구조물, 4 불빛, 5 콘크리트, 6 금빛 유리, 7 바닷가 집, 8 주황 철골, 9 찻길,
  // 10 파리 석조, 11 벽돌, 12 흰 회벽, 13 갈색 철탑, 14 석회암, 15 파란 돔, 16 흰 타일, 17 청동, 18 검은 지붕, 19 금, 20 금문교 주홍, 21 짙은 강철, 22 동석
  S.buildV = S.HEAD + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 iP;layout(location=3) in vec4 iS;layout(location=4) in vec3 iK;uniform mat4 uVP;out vec3 vP,vN,vL,vS;flat out vec3 fN;flat out vec2 vK;
void main(){float cp=cos(iS.w),sp=sin(iS.w),cy=cos(iP.w),sy=sin(iP.w);vec3 l=aP*iS.xyz,n=aN;if(iK.z!=0.){l.xz*=1.-iK.z*(aP.y+.5);if(abs(aN.y)<.5)n=normalize(vec3(aN.x,iK.z*.5*(abs(aN.x)*iS.x+abs(aN.z)*iS.z)/iS.y,aN.z));}vec3 a=vec3(l.x,l.y*cp+l.z*sp,-l.y*sp+l.z*cp),b=vec3(n.x,n.y*cp+n.z*sp,-n.y*sp+n.z*cp);vP=vec3(a.x*cy+a.z*sy,a.y,-a.x*sy+a.z*cy)+iP.xyz;vN=vec3(b.x*cy+b.z*sy,b.y,-b.x*sy+b.z*cy);vL=l;vS=iS.xyz;vK=iK.xy;fN=aN;gl_Position=uVP*vec4(vP,1.);}`;
  S.buildF = S.HEAD + window.SeaShaders.SKY + S.AIR + `
uniform sampler3D uTex;uniform mat4 uSM;uniform highp sampler2DShadow uShadow;uniform float uLit,uSnow,uWet,uRound;in vec3 vP,vN,vL,vS;flat in vec3 fN;flat in vec2 vK;out vec4 o;
float isle(vec3 P,vec3 N){vec4 q=uSM*vec4(P+N*2.5,1.);vec3 s=q.xyz*.5+.5;if(any(lessThan(s,vec3(0)))||any(greaterThan(s,vec3(1))))return 1.;float a=0.,t=1.2/2048.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)a+=texture(uShadow,vec3(s.xy+vec2(x,y)*t,s.z-.0008));return a/9.;}
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}
float sharp1(float x){return 1.-smoothstep(.10,.45,fwidth(x));}
void main(){
  vec3 V=vP-uEye;float D=length(V);V/=D;vec3 N=normalize(vN);int k=int(vK.x+.5);float sd=vK.y,y=vL.y+vS.y*.5,fade=1.;
  float u=uRound>.5?atan(fN.x,fN.z)*vS.x*.5:abs(fN.x)>.5?vL.z:vL.x,face=abs(fN.x)>.5?1.:0.;if(uRound>.5)u=atan(vL.x/vS.x,vL.z/vS.z)*vS.x*.5;bool top=fN.y>.5;
  vec2 cw=k==1?vec2(3.6,2.9):k==0||k==7||k==12?vec2(3.2,3.):k==10?vec2(2.9,3.3):k==11||k==14?vec2(3.1,3.4):vec2(3.,3.7);vec2 g=vec2(u,y)/cw,id=floor(g),f=fract(g);vec2 fw=min(fwidth(vec2(u,y))/cw,vec2(4.));float sharp=1.-smoothstep(.28,.85,max(fw.x,fw.y));
  float lm=max(0.,log2(max(max(fw.x,fw.y)*2.4,.001))),l0=floor(lm);vec2 ga=floor(g/exp2(l0)),gc=floor(g/exp2(l0+1.));float grain=mix(pow(hs(ga+sd*917.+l0*13.),4.),pow(hs(gc+sd*917.+l0*13.+13.),4.),fract(lm))*3.4+.10;
  vec3 b,e=vec3(0);float gls=0.,win=0.,r1=hs(id+sd*917.),r2=hs(id.yx+sd*311.+5.);
  if(k==4){vec3 c=sd<.03?vec3(1.,.93,.82):sd>.97?vec3(1.,.12,.06):hue(sd+uT*.012);b=vec3(.45);e=uLit*c*(sd<.03||sd>.97?1.1:.8+.35*sin(uT*.7+vP.x*.012+vP.z*.012));}
  else if(k==9){b=vec3(.075);if(top){float w=vS.x,x=vL.x/w+.5,ln=abs(fract(x*8.)-.5);b=mix(b,vec3(.5),smoothstep(.44,.47,ln)*.35*sharp1(x*8.));float al=vP.x+vP.z,dr=sign(x-.5),id2=floor(x*8.);float car=step(.70,hs(vec2(floor(al/15.-dr*uT*.9+id2*3.7),id2)));vec2 cf=vec2(fract(al/15.-dr*uT*.9+id2*3.7),fract(x*8.));float body=car*step(.25,cf.x)*step(cf.x,.56)*step(.22,cf.y)*step(cf.y,.78);b=mix(b,mix(vec3(.7),vec3(.10,.11,.13),hs(vec2(floor(al/15.-dr*uT*.9+id2*3.7),4.))),body);e=uLit*(vec3(1.,.62,.28)*.10+car*mix(vec3(1.,.92,.75),vec3(1.,.09,.04),step(0.,dr))*.9*smoothstep(.5,.2,abs(cf.y-.5))*smoothstep(.8,.5,abs(cf.x-.5)*2.));}}
  else if(top){b=k==0?(sd<.42?vec3(.13,.27,.18):sd<.7?vec3(.30,.29,.27):vec3(.34,.17,.12)):k==7?(sd<.45?vec3(.62,.22,.09):sd<.75?vec3(.11,.22,.36):vec3(.30,.29,.28)):k==10||k==18?vec3(.155,.175,.205):k==12?vec3(.60,.595,.58):k==11?vec3(.17,.165,.16):k==3||k==5?vec3(.42):k==13?vec3(.17,.11,.075):k==14?vec3(.50,.44,.34):k==15?vec3(.05,.16,.42):k==16?vec3(.60,.59,.56):k==17?vec3(.21,.40,.34):k==19?vec3(.72,.47,.13):k==20?vec3(.52,.115,.045):k==21?vec3(.15,.16,.17):k==22?vec3(.40,.39,.36):vec3(.27,.27,.265);b*=.8+.4*texture(uTex,vP/19.).a;b=mix(b,vec3(.80,.84,.90),uSnow*.85);}
  else if(k==1){
    vec3 w=sd<.4?vec3(.62,.60,.555):sd<.7?vec3(.56,.575,.59):vec3(.60,.53,.45);b=w;b*=.80+.30*hs(vec2(sd*91.,3.));if(face<.5){vec2 m=smoothstep(vec2(.06,.24),vec2(.12,.30),f)*smoothstep(vec2(.94,.95),vec2(.88,.89),f);win=mix(.55,m.x*m.y,sharp);b*=1.-.22*sharp*smoothstep(.24,.12,f.y);b*=mix(.80,1.,sharp);}
    else{win=0.;float s=smoothstep(.24,.20,abs(vL.z/vS.z))*smoothstep(.70,.72,y/vS.y)*smoothstep(.94,.92,y/vS.y);b=mix(b,sd<.33?vec3(.10,.24,.42):sd<.66?vec3(.42,.17,.09):vec3(.12,.34,.27),s*.75);}
    float on=step(.55,r1)*win;e=uLit*mix(.50*win*grain,on,sharp)*mix(vec3(1.,.70,.40),vec3(.85,.90,1.),step(.72,r2))*.62;gls=win*.75;
  }else if(k==2||k==6){
    vec2 m=smoothstep(vec2(0.),vec2(.10,.16),f)*smoothstep(vec2(1.),vec2(.92,.90),f);win=mix(.80,m.x*m.y,sharp);b=k==6?vec3(.42,.26,.10):mix(vec3(.30,.33,.35),vec3(.52,.50,.46),step(.6,sd));float lit=step(.50,hs(vec2(floor(id.x/4.),id.y)+sd*77.))*(.45+.55*step(.35,r1));e=uLit*mix(.40*win*grain,lit*win,sharp)*mix(vec3(1.,.80,.55),vec3(.80,.90,1.),step(.5,sd))*.62;gls=win;
  }else if(k==0||k==7){
    vec2 m=smoothstep(vec2(.22,.30),vec2(.28,.36),f)*smoothstep(vec2(.80,.80),vec2(.74,.74),f);win=mix(.24,m.x*m.y,sharp);b=k==7?vec3(.60,.585,.55):sd<.45?vec3(.31,.155,.105):sd<.75?vec3(.50,.45,.38):vec3(.42,.41,.40);e=uLit*mix(.13*grain,step(.60,r1)*win,sharp)*vec3(1.,.70,.40)*.7;gls=win*.6;
  }else if(k==10||k==11||k==14){
    vec2 m=smoothstep(vec2(.26,.18),vec2(.32,.24),f)*smoothstep(vec2(.74,.82),vec2(.68,.76),f);win=mix(.26,m.x*m.y,sharp);b=k==10?mix(vec3(.60,.525,.405),vec3(.68,.62,.51),sd):k==11?(sd<.4?vec3(.225,.115,.085):sd<.7?vec3(.31,.235,.175):vec3(.42,.385,.335)):vec3(.56,.48,.35);
    if(k==10){float bl=smoothstep(.10,.0,abs(f.y-.06))*step(.5,abs(fract(id.y/3.)-.33)*3.);b*=1.-.35*sharp*bl;}b*=.86+.22*texture(uTex,vP/31.).a;float on=step(k==14?.80:.58,r1)*win;e=uLit*mix(.17*grain,on,sharp)*vec3(1.,.72,.42)*.62;if(k==14)e+=uLit*b*vec3(1.,.72,.42)*.55*exp(-max(y,0.)/70.);gls=win*.6;
  }else if(k==12){
    vec2 m=smoothstep(vec2(.34,.22),vec2(.40,.28),f)*smoothstep(vec2(.66,.72),vec2(.60,.66),f);win=m.x*m.y*step(.45,r2)*sharp;b=sd<.86?vec3(.62,.61,.585):sd<.93?vec3(.70,.50,.36):vec3(.74,.64,.45);b=mix(b,vec3(.06,.13,.25),win);e=uLit*(vec3(1.,.72,.40)*(win*step(.35,r1)*1.5+.30*exp(-abs(y-vS.y*.55)/5.)*step(.35,sd)+.05));
  }else if(k==13){b=vec3(.155,.108,.078);e=uLit*vec3(1.,.60,.20)*(.36+.22*smoothstep(0.,.5,abs(N.y)))*(1.+.5*step(.985,hs(floor(vP.xy*.4)+floor(uT*3.))));}
  else if(k==15)b=vec3(.045,.150,.40);else if(k==16){b=vec3(.60,.59,.555)*(.93+.09*texture(uTex,vP/6.).a);e=uLit*vec3(.95,.93,.88)*.20;gls=.12;}
  else if(k==17){b=vec3(.20,.385,.325);e=uLit*vec3(.7,1.,.85)*.10;}else if(k==18)b=vec3(.105,.118,.140);else if(k==19){b=vec3(.70,.45,.12);gls=.35;e=uLit*vec3(1.,.66,.2)*.25;}
  else if(k==22){b=vec3(.40,.39,.36)*(.93+.09*texture(uTex,vP/6.).a);e=uLit*vec3(.95,.93,.88)*.24;}else if(k==21){b=vec3(.135,.145,.155);e=uLit*vec3(1.,.74,.45)*.10;}else if(k==20){b=vec3(.52,.115,.045);e=uLit*vec3(1.,.42,.16)*.13;}else if(k==8)b=vec3(.55,.20,.07);else b=k==3?vec3(.66,.67,.68):vec3(.42,.41,.39);
  b*=1.-uWet*.2;float sh=isle(vP,N),l=max(dot(N,uKey),0.);float low=1.-exp(-max(y,0.)/16.);if(k>2&&k!=7&&k!=6)low=1.;vec3 am=mix(uAmbD*1.2,uAmbU,N.y*.5+.5)*mix(1.55,1.2,smoothstep(.03,.34,uSun.y))*(.50+.50*low);
  vec3 c=b*(1.-gls*.80)*(am+uKeyC*l*sh);if(gls>.01){vec3 R=reflect(V,N);R.y=abs(R.y);float F=.10+.9*pow(1.-max(dot(-V,N),0.),4.);vec3 s=skyBase(normalize(R+vec3(0,.04,0)));if(k==6)s*=vec3(1.25,.82,.38);c+=gls*(s*min(F*1.4+.10,1.)+uKeyC*pow(max(dot(R,uKey),0.),90.)*2.5*sh);}
  if(k<4||k==7||k==10||k==11)e+=uLit*vec3(1.,.66,.34)*.10*exp(-max(y,0.)/7.);c+=e*(1.+smoothstep(2000.,7000.,D)*.4);o=vec4(air(c,V,D,vP.y),D);
}`;
  // 다리에서 쏟아지는 무지개 분수
  S.jetV = S.HEAD + `uniform mat4 uVP;uniform vec3 uA,uB,uSide;uniform float uT;out vec2 q;out vec3 vP;void main(){int n=gl_VertexID/6,i=gl_VertexID%6,c=n%60,r=n/60;vec2 u=i==0?vec2(0,0):(i==1||i==3)?vec2(1,0):(i==2||i==5)?vec2(0,1):vec2(1,1);float s=(float(c)+u.x)/60.,t=(float(r)+u.y)/6.;vec3 w=mix(uA,uB,s)+uSide*t*15.;w.y+=t*7.-t*t*(uA.y+7.);w+=uSide*sin(uT*.8+s*18.)*t*4.;vP=w;q=vec2(s,t);gl_Position=uVP*vec4(w,1.);}`;
  S.jetF = S.HEAD + window.SeaShaders.SKY + S.AIR + `uniform sampler3D uTex;uniform float uLit;in vec2 q;in vec3 vP;out vec4 o;vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}void main(){vec3 V=vP-uEye;float D=length(V);V/=D;float a=texture(uTex,vec3(q.x*9.,q.y*.5-uT*.25,.3)).r*.6+texture(uTex,vec3(q.x*31.,q.y-uT*.5,.7)).b*.4;float k=smoothstep(.30,.62,a)*smoothstep(1.,.75,q.y);vec3 c=mix(vec3(.8),hue(q.x*1.4+uT*.02),.55)*(uAmbU*.6+uLit*.75);o=vec4(air(c,V,D,vP.y),k*.42*uLit);}`;

  function unit(round) {
    const p = [], n = [], x = []; const quad = (a, b, c, d, N) => { const k = p.length / 3; [a, b, c, d].forEach((v, i) => { p.push(...v); n.push(...(N.length === 4 && Array.isArray(N[0]) ? N[i] : N)); }); x.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    if (!round) { const h = 0.5; quad([-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h], [0, 0, 1]); quad([h, -h, -h], [-h, -h, -h], [-h, h, -h], [h, h, -h], [0, 0, -1]); quad([h, -h, h], [h, -h, -h], [h, h, -h], [h, h, h], [1, 0, 0]); quad([-h, -h, -h], [-h, -h, h], [-h, h, h], [-h, h, -h], [-1, 0, 0]); quad([-h, h, h], [h, h, h], [h, h, -h], [-h, h, -h], [0, 1, 0]); quad([-h, -h, -h], [h, -h, -h], [h, -h, h], [-h, -h, h], [0, -1, 0]); } else {
      const M = 18; for (let i = 0; i < M; i++) { const a = (i / M) * 6.28318, b = ((i + 1) / M) * 6.28318, A = [Math.sin(a), Math.cos(a)], B = [Math.sin(b), Math.cos(b)]; quad([A[0] / 2, -0.5, A[1] / 2], [B[0] / 2, -0.5, B[1] / 2], [B[0] / 2, 0.5, B[1] / 2], [A[0] / 2, 0.5, A[1] / 2], [[A[0], 0, A[1]], [B[0], 0, B[1]], [B[0], 0, B[1]], [A[0], 0, A[1]]]); quad([0, 0.5, 0], [A[0] / 2, 0.5, A[1] / 2], [B[0] / 2, 0.5, B[1] / 2], [0, 0.5, 0], [0, 1, 0]); }
    }
    return { p: new Float32Array(p), n: new Float32Array(n), x: new Uint16Array(x) };
  }
  function batch(mesh, data) {
    const vao = gl.createVertexArray(), own = [], buf = (t, d) => { const b = gl.createBuffer(); own.push(b); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); }, at = (i, n, st, off, div) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, off); gl.vertexAttribDivisor(i, div); };
    gl.bindVertexArray(vao); buf(gl.ARRAY_BUFFER, mesh.p); at(0, 3, 0, 0, 0); buf(gl.ARRAY_BUFFER, mesh.n); at(1, 3, 0, 0, 0); buf(gl.ELEMENT_ARRAY_BUFFER, mesh.x); buf(gl.ARRAY_BUFFER, new Float32Array(data)); at(2, 4, 44, 0, 1); at(3, 4, 44, 16, 1); at(4, 3, 44, 32, 1); gl.bindVertexArray(null);
    return { n: data.length / 11, draw() { if (!data.length) return; gl.bindVertexArray(vao); gl.drawElementsInstanced(gl.TRIANGLES, mesh.x.length, gl.UNSIGNED_SHORT, 0, data.length / 11); }, free() { gl.deleteVertexArray(vao); own.forEach((b) => gl.deleteBuffer(b)); } };
  }

  // 상자와 기둥으로 안 되는 모양(돔, 조개껍데기 지붕, 동상)은 삼각형을 그대로 씁니다
  function solid(p, n, k) {
    const vao = gl.createVertexArray(), own = [], buf = (i, w, d) => { const b = gl.createBuffer(); own.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, w, gl.FLOAT, false, 0, 0); };
    gl.bindVertexArray(vao); buf(0, 3, p); buf(1, 3, n); buf(4, 3, k); gl.bindVertexArray(null);
    return { n: p.length / 3, draw() { if (!p.length) return; gl.bindVertexArray(vao); gl.vertexAttrib4f(2, 0, 0, 0, 0); gl.vertexAttrib4f(3, 1, 1, 1, 0); gl.drawArrays(gl.TRIANGLES, 0, p.length / 3); }, free() { gl.deleteVertexArray(vao); own.forEach((b) => gl.deleteBuffer(b)); } };
  }

  function open(K, W, { need, phone, pose, tan, ground }) {
    const boxes = [], rounds = [], sp = [], sn = [], sk = [], [c, s, dist, ang] = pose.p, [cx, cz] = pose.c, jets = [];
    const world = (x, z) => { const a = x - cx, b = z - cz; return [c * a + s * b, -s * a + c * b - dist]; };
    let g = 7919; const rnd = () => { g = (Math.imul(g, 48271) + 11) & 0x7fffffff; return g / 0x7fffffff; };
    const put = (list, x, y, z, w, h, d, yaw, type, seed, pitch = 0, taper = 0) => { const p = world(x, z); list.push(p[0], y, p[1], yaw + ang, w, h, d, pitch, type, seed, taper); };
    const api = {
      rnd, phone, W, ground, home: [cx - s * dist, cz + c * dist],
      // y 는 바닥 높이입니다
      box: (x, y, z, w, h, d, yaw = 0, type = 5, seed = rnd(), taper = 0) => put(boxes, x, y + h / 2, z, w, h, d, yaw, type, seed, 0, taper),
      round: (x, y, z, w, h, type = 3, seed = rnd(), d = w, yaw = 0, taper = 0) => put(rounds, x, y + h / 2, z, w, h, d, yaw, type, seed, 0, taper),
      bar: (a, b, t, type = 5, seed = rnd(), t2 = t) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); if (l < 0.01) return; put(boxes, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, t2, t, l, Math.atan2(d[0], d[2]), type, seed, Math.asin(d[1] / l)); },
      // grid[i][j] = [x, y, z] 를 이어 붙인 매끈한 면. out 은 바깥쪽을 정하는 가운데 점입니다
      sheet: (g, type, seed, out) => {
        const at = (i, j) => g[Math.max(0, Math.min(g.length - 1, i))][Math.max(0, Math.min(g[0].length - 1, j))], N = (i, j) => { const a = at(i + 1, j).map((v, k) => v - at(i - 1, j)[k]), b = at(i, j + 1).map((v, k) => v - at(i, j - 1)[k]); let m = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const l = Math.hypot(...m) || 1, p = at(i, j); m = m.map((v) => v / l); return m[0] * (p[0] - out[0]) + m[1] * (p[1] - out[1]) + m[2] * (p[2] - out[2]) < 0 ? m.map((v) => -v) : m; };
        const put3 = (i, j) => { const [x, y, z] = at(i, j), w = world(x, z), m = N(i, j); sp.push(w[0], y, w[1]); sn.push(c * m[0] + s * m[2], m[1], -s * m[0] + c * m[2]); sk.push(type, seed, 0); };
        for (let i = 0; i < g.length - 1; i++) for (let j = 0; j < g[0].length - 1; j++) [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]].forEach(([p, q]) => put3(i + p, j + q));
      },
      // 돌려 깎은 모양: 아래부터 [반지름, 높이]
      lathe(x, y, z, line, type, seed = 0.5, M = 20) { const g = []; for (let i = 0; i <= M; i++) { const t = (i / M) * 6.28318; g.push(line.map(([r, h]) => [x + Math.sin(t) * Math.max(r, 0.01), y + h, z + Math.cos(t) * Math.max(r, 0.01)])); } api.sheet(g, type, seed, [x, y + line[0][1] - 1, z]); },
      jet: (a, b, side) => { const A = world(a[0], a[2]), B = world(b[0], b[2]), o = world(cx, cz), q = world(cx + side[0], cz + side[1]); jets.push({ uA: [A[0], a[1], A[1]], uB: [B[0], b[1], B[1]], uSide: [q[0] - o[0], 0, q[1] - o[1]] }); },
      // 화면에 들어올 자리인지
      seen: (x, z, pad = 150) => { const [X, Z] = world(x, z), r = -Z; return r > -120 && Math.abs(X) < r * tan * 1.25 + pad + 160 ? r : -1; },
    };
    K.builds(api, K);
    const A = batch(unit(false), boxes), B = batch(unit(true), rounds), C = solid(sp, sn, sk), both = (f) => { f(0); A.draw(); C.draw(); if (B.n) { f(1); B.draw(); } };
    let lit = null, SM = null;
    return {
      count: A.n + B.n,
      shadow(base, key) {
        if (lit && Math.hypot(...lit.map((x, i) => x - key[i])) < 0.004) return { uSM: SM }; lit = key.slice();
        const kd = key[1] < 0.12 ? [key[0], 0.12, key[2]] : key, ext = K.reach || 2400, C0 = [0, 60 + (K.base || 0), -ext * 0.92], lv = look(add3(C0, mul3(kd, 2200)), mul3(kd, -1), Math.abs(kd[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]); SM = mul(new Float32Array([1 / ext, 0, 0, 0, 0, 1 / ext, 0, 0, 0, 0, -1 / 2600, 0, 0, 0, -0.85, 1]), lv);
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadowF); gl.viewport(0, 0, SHN, SHN); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); use(need('buildD', S.buildV, S.plainF)); set({ uVP: SM }); A.draw(); B.draw(); C.draw(); gl.disable(gl.DEPTH_TEST); return { uSM: SM };
      },
      draw(all, VP) { use(need('build', S.buildV, S.buildF)); set({ ...all, uVP: VP }); both((r) => set({ uRound: r })); },
      veil(all, VP) {
        if (!jets.length || all.uLit < 0.05 || all.uSnow > 0.3) return; gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); use(need('jet', S.jetV, S.jetF)); set({ ...all, uVP: VP }); gl.bindVertexArray(none); jets.forEach((j) => { set(j); gl.drawArrays(gl.TRIANGLES, 0, 2160); }); gl.disable(gl.BLEND); gl.depthMask(true);
      },
      free() { A.free(); B.free(); C.free(); },
    };
  }
  window.LandBuilds = { open };
})();
