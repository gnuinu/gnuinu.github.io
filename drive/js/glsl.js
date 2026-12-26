// 드라이빙 배경의 셰이더. 모든 물체는 길을 따라간 거리(s)와 길에서 옆으로 떨어진 거리(u)에 놓이고, 여기서 실제 자리로 옮깁니다.
(() => {
  'use strict';
  const { HEAD: H0, SKY, quadV } = window.SeaShaders, HEAD = H0 + 'precision highp sampler2DShadow;\n#define P(x) (13600./floor(13600./(x)+.5))\n';
  // 한 바퀴(3400m): 0~1330 도심, 1330~2100 숲, 2100~3050 물가, 3050~3400 숲. drive.js 의 zone 과 같은 식입니다.
  const ZONE = `
uniform float uS,uTheme;
float cityOf(float s){float t=mod(s,3400.);return smoothstep(0.,90.,t)*(1.-smoothstep(1280.,1380.,t));}
float openOf(float s){float t=mod(s,3400.);return smoothstep(2050.,2250.,t)*(1.-smoothstep(2950.,3120.,t));}
float crossOf(float s){float m=mod(s+136.,272.);return step(6.,m)*step(m,16.)*step(.9,cityOf(s));}
float halfW(float s){return mix(3.95,7.45,cityOf(s));}
`;
  const PATH = `
uniform sampler2D uPathT;uniform float uPathO,uOff,uMirror,uT;uniform mat4 uVP;
vec4 road(float s){float i=clamp((s-uPathO)*.5,0.,510.);int k=int(i);return mix(texelFetch(uPathT,ivec2(k,0),0),texelFetch(uPathT,ivec2(k+1,0),0),i-float(k));}
float hv(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float nv(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hv(i),hv(i+vec2(1,0)),f.x),mix(hv(i+vec2(0,1)),hv(i+1.),f.x),f.y);}
// 길 옆 땅의 높이
float land(float u,float s){
  float W=halfW(s),a=abs(u)-W,c=cityOf(s),o=openOf(s);if(a<=0.)return 0.;vec2 p=vec2(u,s);
  float n=nv(p/97.+3.)*.58+nv(p/39.+9.)*.28+nv(p/14.)*.14,h=smoothstep(5.,120.,a)*(n*30.-5.)+smoothstep(90.,380.,a)*46.*nv(p/230.+5.);
  h+=(nv(p/5.)-.5)*.5*smoothstep(3.,12.,a)-.34*smoothstep(1.2,2.8,a)*smoothstep(7.,4.,a);h=max(h,-2.4);
  float L=u<0.?o:0.;h=mix(h,-1.5*smoothstep(3.,9.,a)-8.5*smoothstep(8.,24.,a)+(nv(p/4.)-.5)*1.6*smoothstep(4.,14.,a),L);
  if(u>0.)h=h*(1.-o*.72)+o*(smoothstep(9.,75.,a)*(5.+4.*nv(p/33.))+smoothstep(50.,260.,a)*30.);
  return h*(1.-c)+c*.16*smoothstep(0.,.035,a)*(1.-crossOf(s));}
vec3 seat(float u,float y,float s,out vec4 r){r=road(s);return vec3(r.x+cos(r.w)*u,r.z+y,r.y+sin(r.w)*u);}
void done(vec3 P,float base){if(uMirror>.5)P.y=2.*base-P.y;gl_Position=uVP*vec4(P,1.);}
`;
  // 놓인 물체 하나의 점을 옮기기. iA: 옆, 앞, 방향, 크기
  const PUT = `
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aC;layout(location=3) in vec2 aT;layout(location=4) in vec4 aJ;layout(location=5) in vec4 aK;layout(location=6) in vec4 iA;layout(location=7) in vec4 iB;layout(location=8) in vec4 iC;
out vec3 vP,vN,vQ;out vec4 vC;out vec2 vT;flat out vec4 vB,vI;out vec3 vL;flat out vec3 vShow;
// 물건이 갑자기 나타나지 않게 합니다. uSee: 보이는 끝(앞 끝, 앞 시작, 뒤 끝, 뒤 시작), uBand: 모형을 바꾸는 자리(앞 두 값, 뒤 두 값)
// uLod: 0 그대로, 1 자세한 모형, 2 먼 모형, 3 가까워지며 자라남. vShow: 그릴 점의 아래와 위, 먼 끝에서 떠오른 정도
uniform vec4 uSee,uBand;uniform float uLod;
void put(vec3 l,vec3 n,float lift,float ground){
  float s=iA.y+uOff,b=s>0.?smoothstep(uBand.x,uBand.y,s):smoothstep(uBand.z,uBand.w,-s),see=(1.-smoothstep(uSee.y,uSee.x,s))*smoothstep(uSee.z,uSee.w,s);
#ifdef SHADOW
  if(uLod<2.5)b=step(.5,b);
#endif
  vShow=vec3(uLod==1.?b:0.,uLod==2.?b:1.,see);if(uLod==3.){l*=1.-b;see*=1.-b;}
  if(vShow.x>=vShow.y||see<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec4 r=road(s);float y0=ground>.5?land(iA.x,s+uS):0.,th=r.w+iA.z;vec2 F=vec2(sin(th),-cos(th)),R=vec2(cos(th),sin(th));
  vec2 c=vec2(r.x+cos(r.w)*iA.x,r.y+sin(r.w)*iA.x)+R*l.x-F*l.z;vP=vec3(c.x,r.z+y0+lift+l.y,c.y);vN=vec3(R.x*n.x-F.x*n.z,n.y,R.y*n.x-F.y*n.z);
  float cy=cos(iA.z),sy=sin(iA.z);vQ=vec3(iA.x+cy*l.x-sy*l.z,y0+lift+l.y,s+uS-sy*l.x-cy*l.z);vB=iB;vI=iC;vC=aC;vT=aT;vL=aP;
#ifdef SHADOW
  gl_Position=uVP*vec4(vP,1.);
#else
  done(vP,r.z);
#endif
}
vec2 spin(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(p.x*c-p.y*s,p.x*s+p.y*c);}
`;
  const LIGHT = `
uniform vec3 uEye,uKey,uKeyC,uAmbU,uAmbD,uHL,uHR,uHF,uLampC;uniform float uLit,uHead,uWet,uSnowG,uFog;uniform mat4 uSM0,uSM1;uniform highp sampler2DShadow uSh0,uSh1;uniform sampler2D uNoise;
float pcf(highp sampler2DShadow t,vec3 s,float e){float a=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)a+=texture(t,vec3(s.xy+(vec2(x,y)+.25)*e,s.z));return a/9.;}
float shadow(vec3 P,vec3 N){if(uKeyC.g<.004)return 1.;vec3 q=(uSM0*vec4(P+N*.045,1.)).xyz*.5+.5;if(all(greaterThan(q.xy,vec2(.01)))&&all(lessThan(q.xy,vec2(.99)))&&q.z<1.)return pcf(uSh0,q,1./2048.);
  q=(uSM1*vec4(P+N*.25,1.)).xyz*.5+.5;vec2 e=smoothstep(vec2(.5),vec2(.42),abs(q.xy-.5));if(q.z<1.&&e.x*e.y>0.)return mix(1.,pcf(uSh1,q,1./2048.),e.x*e.y);return 1.;}
float ggx(vec3 N,vec3 H,float ro){float a=max(ro*ro,.0025),d=max(dot(N,H),0.);d=d*d*(a*a-1.)+1.;return min(a*a/(3.14159*d*d)*.25,60.);}
// 둘레가 비치는 색: 하늘, 도심에서는 건물의 그늘과 창문 불빛
vec3 env(vec3 R,float ro,vec3 Q){vec3 d=R;d.y=abs(d.y)+.02;vec3 c=skyBase(normalize(mix(d,vec3(d.x,max(d.y,.3),d.z),ro)));float ci=cityOf(Q.z);
  if(ci>.01){float az=atan(R.x,-R.z),sk=(.24+.46*texture(uNoise,vec2(az*.9+Q.z*.004,.3)).r)*(.35+.65*abs(sin(az)));float b=smoothstep(sk+.04+ro*.4,sk-.02-ro*.4,R.y)*ci;vec3 w=mix(uAmbU,uAmbD,.5)*.22+uLit*uLampC*.10*(.4+1.6*smoothstep(.50,.78,texture(uNoise,vec2(az*2.4+Q.z*.008,R.y*1.8)).g)*(1.-ro));c=mix(c,w,b*.85);}
  return mix(c,uAmbD*mix(.16,.6,uSnowG*(1.-ci)),smoothstep(.04+ro*.2,-.10-ro*.4,R.y));}
void lamps(vec3 Q,vec3 N,vec3 V,float th,float ro,out vec3 di,out vec3 sp){
  di=vec3(0);sp=vec3(0);if(uLit<.01)return;float c=cos(th),s=sin(th);vec3 n=vec3(N.x*c+N.z*s,N.y,N.x*s-N.z*c),v=vec3(V.x*c+V.z*s,V.y,V.x*s-V.z*c);float k0=floor(Q.z/32.+.5);
  for(int i=-1;i<=1;i++)for(int j=0;j<2;j++){float z=(k0+float(i)+(j==0?0.:.5))*32.;if(j==1&&i==1)continue;float on=cityOf(z);if(on<.05)continue;float sd=j==0?1.:-1.;vec3 L=vec3(sd*(halfW(z)-1.),7.45,z)-Q;float d2=dot(L,L);L/=sqrt(d2);float I=uLit*on*46./(d2+3.)*smoothstep(-.05,.55,L.y);float nl=max(dot(n,L),0.);di+=I*(nl*.85+.15);if(ro<.6){vec3 H=normalize(L-v);sp+=I*nl*ggx(n,H,ro);}}
  di*=uLampC;sp*=uLampC;}
vec3 heads(vec3 P,vec3 N,vec3 V,float ro,out vec3 sp){sp=vec3(0);if(uHead<.01)return vec3(0);vec3 o=vec3(0);for(int i=0;i<2;i++){vec3 d=P-(i==0?uHL:uHR);float D=length(d);d/=D;float fw=dot(d,uHF);if(fw<.3)continue;float el=d.y-uHF.y,la=length(d.xz-uHF.xz*fw)*(dot(d.xz,vec2(-uHF.z,uHF.x))<0.?1.12:1.);
    float I=uHead*(mix(.05,1.,smoothstep(.022,-.018,el))*exp(-la*la*9.)*smoothstep(-.42,-.10,el)+.25*exp(-la*la*60.)*smoothstep(.09,.0,el))*560./(D*D+30.);vec3 c=vec3(1.,.93,.82)*I;o+=c*(max(dot(N,-d),0.)*.85+.13);if(ro<.6)sp+=c*ggx(N,normalize(-d-V),ro);}return o;}
vec3 shade(vec3 P,vec3 N,vec3 V,vec3 b,float ro,float f0,float ao,vec3 Q,float th){
  float sh=shadow(P,N),nl=max(dot(N,uKey),0.),nvw=max(dot(N,-V),.03),F=f0+(1.-f0)*pow(1.-nvw,5.)*(1.-ro*.75);vec3 dl,sl,hs,am=mix(uAmbD,uAmbU,N.y*.5+.5)*ao;lamps(Q,N,V,th,ro,dl,sl);vec3 hd=heads(P,N,V,ro,hs);
  return b*(am+uKeyC*nl*sh+dl*mix(ao,1.,.5)+hd)+uKeyC*nl*sh*ggx(N,normalize(uKey-V),ro)*(.3+F)*step(.0,f0-.001)+(sl+hs)*(.15+F)+env(reflect(V,N),ro,Q)*F*ao;}
vec3 mist(vec3 c,vec3 V,float D){float f=1.-exp(-D*uHaze-pow(D*uFog,1.6));vec3 k=skyBase(normalize(vec3(V.x,.03,V.z)));k=mix(k,uFogC,.35);return mix(clamp(c,0.,40.),k,f);}
float headTh(vec3 Q){return 0.;}
`;
  // 겹쳐 바꾸기: 점마다 정해진 값으로 두 모형이 서로의 빈자리를 채웁니다. 먼 끝에서는 하늘빛에서 떠오릅니다
  const SEEN = `flat in vec3 vShow;
bool gone(float lo,float hi){float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));return n<lo||n>=hi;}
vec3 dawn(vec3 c,vec3 V){return vShow.z>=1.?c:mix(skyBase(normalize(vec3(V.x,max(V.y,.03),V.z))),c,vShow.z);}
`;
  const TH = 'uniform float uTurnA,uTurnB;float thOf(vec3 Q){return uTurnA+uTurnB*(Q.z-uS);}\n';
  const S = {}, FR = HEAD + SKY + ZONE + LIGHT + TH, VB = HEAD + ZONE + PATH;

  /* ---- 하늘과 먼 산 ---- */
  S.skyF = HEAD + SKY + ZONE + `
in vec2 v;out vec4 o;uniform mat3 uCam;uniform vec2 uTan;uniform sampler2D uNoise;uniform float uPhase,uFlip,uStars,uMoonV,uDrift,uSnowG,uLit;uniform vec3 uAmbU,uKeyC,uKey;
float disk(vec3 d,vec3 c,float R,out vec2 q){vec3 x=normalize(cross(vec3(0,1,0),c)),y=cross(c,x);q=vec2(dot(d,x),dot(d,y))/R;return dot(d,c)>0.?length(q):9.;}
float ridge(float a,float f,float k){float h=0.,m=.5;for(int i=0;i<5;i++){vec4 t=textureLod(uNoise,vec2(a*f+k,k*.37+float(i)*.13),0.);h+=(1.-abs(t.r*2.-1.)*1.7)*m;f*=2.03;m*=.47;}return h;}
void main(){
  vec2 n=v*2.-1.;vec3 d=normalize(uCam*vec3(n*uTan,-1.));vec3 c=skyBase(d);
  if(uStars>.01&&d.y>-.02){vec3 g=d*330.;vec3 i=floor(g),f=fract(g)-.5;vec3 r=fract(vec3(h1(i.xy+i.z*37.),h1(i.yz+i.x*17.),h1(i.zx+i.y*53.)));if(r.x>.972){float m=length(f-(r-.5)*.5),b=pow(r.y,5.)*1.7+.10;c+=mix(vec3(.72,.83,1.),vec3(1.,.86,.7),r.z)*b*smoothstep(.17,.02,m)*(.8+.2*sin(uT*(1.+r.y*2.)+r.z*90.))*uStars*smoothstep(.02,.2,d.y);}}
  float clear=1.-smoothstep(.55,.95,uCover);vec2 q;
  if(dot(d,uSun)>0.){float m=acos(clamp(dot(d,uSun),-1.,1.));c+=(uSunC*2.6+vec3(1.,.85,.6)*.4)*smoothstep(.0145,.0115,m)*clear*smoothstep(-.03,.0,uSun.y+.02);c+=uSunC*(exp(-m*20.)*.42+exp(-m*80.)*.5)*clear*smoothstep(-.06,.02,uSun.y);}
  if(uMoon.y>-.05){float R=.0155,r=disk(d,uMoon,R,q);if(r<1.1){vec3 N=vec3(-q.x,q.y,sqrt(max(1.-r*r,0.)));float a=6.28318*uPhase,l=smoothstep(-.05,.25,N.x*sin(a)*uFlip-N.z*cos(a)),cr=.66+.5*smoothstep(.35,.65,texture(uNoise,q*.2).r);c=mix(c,max(c,c*1.03+vec3(1.,.96,.88)*.95*cr*l),smoothstep(1.,.93,r)*clear*mix(.45,1.,uNight)*uMoonV);}}
  if(d.y>.005){vec2 p=d.xz/(d.y+.09);vec2 mv=vec2(uDrift*.00006,0.);float w=texture(uNoise,p*.021+mv).r;float ci=texture(uNoise,vec2(p.x*.013+p.y*.010,p.y*.052)+mv*1.5+w*.06).r*.6+texture(uNoise,vec2(p.x*.04+p.y*.03,p.y*.17)+mv*2.+w*.09).r*.4;float hz=smoothstep(.01,.15,d.y);
    vec3 lit=max(uHor,uMid)*1.06+uKeyC*.14+uGlow*(.15+.55*pow(max(dot(d,uSun),0.),5.));c=mix(c,lit,smoothstep(.46,.80,ci)*.62*hz*(1.-uNight*.75)*(1.-smoothstep(.5,.9,uCover)));
    float cv=uCover;if(cv>.04){vec2 b=p*.030+mv*2.5;float f=texture(uNoise,b).r*.58+texture(uNoise,b*2.7+w*.1).r*.27+texture(uNoise,b*7.3).r*.15;vec2 so=normalize(uSun.xz+.001)*.010;float f2=texture(uNoise,b+so).r*.58+texture(uNoise,(b+so)*2.7+w*.1).r*.27+.075;float e=mix(.66,.22,cv),D=smoothstep(e,e+.17,f),sh=clamp(.5+(f-f2)*6.,0.,1.);
      vec3 dk=mix(uMid,uHor,.5)*mix(.82,.60,cv),br=max(uHor,uMid)*1.08+uKeyC*.42+uGlow*.45*pow(max(dot(d,uSun),0.),4.);vec3 k=mix(dk,br,sh*(1.-smoothstep(.55,1.,cv)*.75)*(1.-D*.3));c=mix(c,mix(k,skyBase(vec3(d.x,.03,d.z)),smoothstep(.20,.02,d.y)),D*smoothstep(.0,.09,d.y)*.94);}}
  // 먼 산줄기 세 겹
  float az=atan(d.x,-d.z),el=d.y/max(length(d.xz),.001),cold=1.-uTheme,op=openOf(uS);
  if(el<.42)for(int i=0;i<3;i++){float f=float(i),side=mix(1.,smoothstep(-.35,.5,az),uTheme*op),am=mix(vec3(.23,.15,.085),vec3(.085,.062,.05),uTheme)[i]*mix(1.,.45,cityOf(uS))*mix(.10,1.,side),fr=.115+f*.06,k=f*.31+.17+uS*.0000035*(f+1.);
    float h=ridge(az,fr,k)*am-.012-f*.004,ea=fwidth(el)*1.2;if(h<=el-ea)continue;float dn=(h-el),g=ridge(az*1.3+dn*3.1,fr*4.,k+.2+dn*.9),a2=az+dn*(1.5*step(.5,texture(uNoise,vec2(az*2.3+k,dn*2.)).g)-.6)+(g-.5)*.05,sl=(ridge(a2,fr*2.,k)-ridge(a2+.012,fr*2.,k))*am/.016;vec3 base=mix(vec3(.060,.078,.098),vec3(.075,.088,.052),uTheme);float sn=cold*smoothstep(.10,.52,(el/max(am,.01))+g*.55-.30)*(.6+.4*uSnowG);base=mix(base,vec3(.70,.78,.90),sn);
    float lt=clamp(.55+sl*sign(uKey.x+.001)*(-1.6)+(g-.5)*.9,0.,1.2);vec3 m=base*(uAmbU*.95+uKeyC*lt*max(uKey.y+.25,.1)*.9);vec3 hz=skyBase(normalize(vec3(d.x,.03,d.z)));float hf=mix(vec3(.72,.55,.36),vec3(.80,.62,.42),uTheme)[i];hf=mix(hf,1.,clamp(uHaze*260.-.20,0.,.96));m=mix(m,hz,clamp(hf+smoothstep(.05,.0,el)*.35,0.,1.));c=mix(c,m,smoothstep(el-ea,el+ea,h));}
  if(d.y<.0){vec3 hz=skyBase(normalize(vec3(d.x,.03,d.z)));c=mix(hz,mix(hz,uFogC,.35),.5);}
  o=vec4(c,1.);
}`;

  /* ---- 길과 땅 ---- */
  S.groundV = VB + `layout(location=0) in vec3 aG;out vec3 vP,vN,vQ;out float vA;
void main(){float s=aG.z+uOff,W=halfW(s+uS),u=aG.x*W+sign(aG.x)*aG.y;vec4 r;float S0=s+uS,y=land(u,S0);vP=seat(u,y,s,r);float a=abs(u)-W;vA=a;vec3 n=vec3(0,1,0);if(a>.2){float e=max(.35,a*.02);n=normalize(vec3(land(u-e,S0)-land(u+e,S0),2.*e,-(land(u,S0-e)-land(u,S0+e))));}
  // n: 오른쪽, 위, 앞
  vN=vec3(cos(r.w)*n.x+sin(r.w)*n.z,n.y,sin(r.w)*n.x-cos(r.w)*n.z);vQ=vec3(u,y,S0);gl_Position=uVP*vec4(vP,1.);}`;
  S.groundF = FR + `
in vec3 vP,vN,vQ;in float vA;out vec4 o;uniform sampler2D uRefl;uniform vec2 uRes;uniform float uWarm,uReflOn;uniform vec4 uTrack;
float line(float x,float w){float e=fwidth(x)*.8+.004;return smoothstep(w+e,w-e,abs(x));}
void main(){
  vec3 V=vP-uEye;float D=length(V);V/=D;float th=thOf(vQ),s=vQ.z,u=vQ.x,au=abs(u),W=halfW(s),ci=cityOf(s),op=openOf(s),cold=1.-uTheme;vec2 q=vec2(u,s);vec3 N=normalize(vN);
  vec4 n1=texture(uNoise,q/P(2.7)),n2=texture(uNoise,q/P(.46)),n3=texture(uNoise,q/P(23.)),n4=texture(uNoise,q/P(71.));vec3 b;float ro=.9,f0=.03,ao=1.,wet=uWet,pud=0.,bump=0.;
  float xr=crossOf(s);if(vA<.0||xr>.5){
    float lu=ci>.5&&au>3.72?au-5.55:au-1.88;float tr=exp(-pow((abs(lu)-.76)/.26,2.));
    b=vec3(.050,.051,.054)*(.72+.42*n1.r+.30*n3.r)*(.62+.76*n2.g);b*=1.-tr*.16;b*=1.-.55*smoothstep(.985,.999,1.-abs(texture(uNoise,q/P(9.)+.3).r-.5)*2.)*step(.5,n4.r);
    float worn=smoothstep(.30,.52,n1.g*.55+n2.r*.45+.10);float mk=max(line(au-.19,.062),line(au-(W-.32),.07));mk=max(mk,line(au-3.72,.07)*smoothstep(3.,2.8,mod(s,8.))*ci);
    // 횡단보도와 정지선
    mk*=1.-xr;float cz=mod(s+136.,272.),cw=step(cz,4.2)*step(.0,cz)*ci*step(.5,ci);mk=mix(mk,step(.5,fract(u/.92))*step(au,W-.5),cw);mk=max(mk,ci*step(abs((u>0.?cz+2.6:cz-6.8)),.19)*step(.3,au)*step(au,W-.4));
    vec3 mc=mix(vec3(.62,.62,.60),vec3(.62,.40,.055),line(au-.19,.075)*(1.-cw));b=mix(b,mc*(.8+.3*n1.r),mk*worn*.92);ro=mix(.86,.55,mk);
    // 눈: 바퀴 자국에는 녹고 가장자리와 가운데에 남습니다
    // 달리는 방향으로 길게 눌린 무늬라야 빨리 지나가도 번쩍이지 않습니다
    float w1=texture(uNoise,vec2(u/P(2.3),s/P(31.))).r,w2=texture(uNoise,vec2(u/P(.62),s/P(11.))).r;
    float sn=uSnowG*smoothstep(.34,.74,.17+n4.r*.20+w1*.22+w2*.10+(1.-tr)*.20*smoothstep(.2,1.,abs(abs(lu)-.76)*1.6)+.34*smoothstep(1.3,.1,W-au)+.10*(1.-ci)+cold*.02);b=mix(b,vec3(.60,.65,.72)*(.84+.20*w2),sn*.94);bump=sn;
    float damp=max(uWet,.62*uSnowG);pud=smoothstep(.50,.66,n3.r*.55+n4.g*.25+.24*tr+uWet*.12)*damp*(1.-sn);wet=max(damp*.62,pud)*(1.-sn);b*=mix(1.,.52,wet);ro=mix(mix(ro,.9,sn),.05,pud*.96+wet*.0);ro=mix(ro,.38,wet*(1.-pud)*.9);f0=mix(.03,.025,wet);
    vec2 bn=(texture(uNoise,q/P(.9)+vec2(.003,0.)).rg-texture(uNoise,q/P(.9)-vec2(.003,0.)).rg);N=normalize(N+vec3(bn.x,0.,bn.y)*(.55*(1.-pud))*smoothstep(60.,4.,D));if(uWet>.1&&pud>.2){vec2 rp=floor(q*3.);float rh=h1(rp+floor(uT*2.3+h1(rp)*7.)),rt=fract(uT*2.3+h1(rp)*7.);vec2 rc=fract(q*3.)-.5;float rr=length(rc),wv=sin((rr-rt*.5)*60.)*smoothstep(.06,.0,abs(rr-rt*.5))*(1.-rt)*step(.4,rh);N=normalize(N+vec3(rc.x,0.,rc.y)*wv*1.2*uWet*smoothstep(35.,8.,D));}
  }else if(ci>.5){ // 인도
    vec2 t=vec2(u,s)/vec2(.6,.3);t.x+=.5*mod(floor(t.y),2.);vec2 f=abs(fract(t)-.5);float g=smoothstep(.5-fwidth(t.x)*.7-.012,.5,f.x)+smoothstep(.5-fwidth(t.y)*.7-.02,.5,f.y);float r=h1(floor(t));b=mix(mix(vec3(.24,.235,.23),vec3(.30,.255,.205),uTheme),vec3(.17,.17,.175),step(.72,r)*.6)*(.78+.34*n1.r);b*=1.-.38*min(g,1.)*smoothstep(40.,8.,D);b=mix(b,vec3(.36,.355,.345)*(.8+.3*n1.r),step(vA,.20));
    if(vA<.04)b*=.75;float sn=uSnowG*smoothstep(.40,.62,n3.r*.5+n1.r*.35+.55*smoothstep(.9,.1,abs(vA-.75))-.06);b=mix(b,vec3(.68,.74,.82)*(.86+.2*n2.r),sn);bump=sn;wet=max(uWet,.4*uSnowG)*(1.-sn);b*=mix(1.,.62,wet);ro=mix(.88,.34,wet);ao=.72+.28*smoothstep(0.,.5,vA);ao*=mix(1.,.62,smoothstep(3.6,5.0,vA));pud=wet*.35*smoothstep(.5,.6,n3.r);
  }else{
    float gr=texture(uNoise,q/P(1.3)).g,up=N.y;vec3 gw=mix(vec3(.23,.175,.065),vec3(.095,.135,.035),smoothstep(.34,.66,n4.r*.6+n3.r*.4));gw*=(.60+.62*gr)*(.72+.5*n1.r);vec3 gc=vec3(.115,.095,.060)*(.6+.7*gr);b=mix(gc,gw,uTheme);
    b=mix(b,vec3(.20,.185,.165)*(.55+.7*n2.r),smoothstep(1.7,.7,vA+n1.r*.8-.4));vec3 rk=mix(vec3(.16,.155,.15),vec3(.27,.205,.145),uTheme)*(.5+.9*texture(uNoise,vec2(s/7.+u*.1,vQ.y/2.6)).r);b=mix(b,rk,smoothstep(.80,.62,up+(n1.r-.5)*.2));
    float shore=u<0.?op*smoothstep(-3.2,-5.2,vQ.y):0.;b=mix(b,mix(vec3(.16,.16,.165),vec3(.42,.33,.225),uTheme)*(.8+.35*n1.r),shore);
    float sn=max(uSnowG*smoothstep(.30,.46,n3.r*.35+n1.r*.25+up*.34-.14*smoothstep(1.6,.4,vA)),0.)*(1.-smoothstep(-5.0,-5.9,vQ.y)*op*step(u,0.));sn*=smoothstep(.55,.74,up+(n1.r-.5)*.15);
    vec2 bn=texture(uNoise,q/P(3.1)+vec2(.012,0.)).rr-vec2(texture(uNoise,q/P(3.1)-vec2(.012,0.)).r,texture(uNoise,q/P(3.1)+vec2(0.,.024)).r);N=normalize(N-vec3(bn.x,0.,bn.y)*mix(1.1,.55,sn)*smoothstep(140.,10.,D));
    b=mix(b,vec3(.74,.80,.89)*(.93+.10*n2.r),sn);bump=sn;ro=mix(.95,.75,sn);ao=mix(1.,.80,smoothstep(.6,3.,vA)*smoothstep(7.,4.,vA));wet=uWet*(1.-sn);b*=mix(1.,.72,wet);f0=.02;
  }
  // 내 차 밑의 그늘
  vec2 cq=vec2(u-uTrack.x,s-uS-uTrack.y);float un=smoothstep(1.25,.45,length(vec2(max(abs(cq.x)-.55,0.),max(abs(cq.y)-1.75,0.))));ao*=1.-un*.80*step(vA,0.);
  vec3 c=shade(vP,N,V,b,ro,f0,ao,vQ,th);c*=1.-un*.35*step(vA,0.);
  if(bump>.01){float sp=pow(texture(uNoise,q*2.3+V.xz*.35).g,18.)*smoothstep(30.,3.,D);c+=bump*sp*(uKeyC*shadow(vP,N)*2.4+uAmbU*.4);c+=bump*uAmbU*vec3(.0,.008,.03);}
  if(uReflOn>.5&&wet>.02&&(vA<0.||ci>.5)){vec2 sc=gl_FragCoord.xy/uRes;vec2 dn=vec2(N.x-vN.x,N.z-vN.z)*.05+(texture(uNoise,q/P(.7)).rg-.5)*.012*(1.-pud*.8);float lod=mix(3.2,.6,pud);vec3 rf=vec3(0);float wt=0.;for(int i=-2;i<=2;i++){float w=1.-abs(float(i))*.28;rf+=textureLod(uRefl,sc+dn+vec2(0.,float(i)*mix(.022,.004,pud)),lod).rgb*w;wt+=w;}rf/=wt;float F=.022+.978*pow(1.-max(dot(vec3(0,1,0),-V),0.),5.);F=mix(F*.55,F,pud);c=mix(c,rf,clamp(F*wet*1.15*(1.-un*.6),0.,.92));c+=rf*wet*.035;}
  o=vec4(mist(c,V,D),1.);
}`;

  /* ---- 바다와 호수 ---- */
  S.waterV = VB + `uniform vec3 uEye;uniform float uSea;out vec3 vP;void main(){int i=gl_VertexID;vec2 p=vec2((i&1)*2-1,(i>>1)*2-1)*5200.;vP=vec3(p.x+uEye.x,uSea,p.y+uEye.z);gl_Position=uVP*vec4(vP,1.);}`;
  S.waterF = FR + `in vec3 vP;out vec4 o;uniform float uWind;uniform vec2 uDriftP;
void main(){vec3 V=vP-uEye;float D=length(V);V/=D;vec2 w=vP.xz+uDriftP;float k=smoothstep(900.,20.,D);vec3 Q=vec3(-60.,-6.,uS);vec3 c;
  float a=0.,b=0.;vec2 p=w/47.;float m=1.;for(int i=0;i<4;i++){vec2 t=texture(uNoise,p+vec2(uT*.006,uT*.004)*float(i+1)*(i%2==0?1.:-1.)).rb-.5;a+=t.x*m;b+=t.y*m;p=mat2(1.7,1.1,-1.1,1.7)*p;m*=.62;}
  if(uTheme<.5){ // 얼어붙은 호수
    vec4 n=texture(uNoise,w/61.),n2=texture(uNoise,w/9.);float cr=smoothstep(.030,.0,abs(texture(uNoise,w/33.+n2.r*.05).r-.5))*.6+smoothstep(.02,.0,abs(texture(uNoise,w/14.+.4).r-.5))*.4;float sn=smoothstep(.42,.60,n.r*.65+n2.r*.35+uSnowG*.06);vec3 ice=mix(vec3(.055,.115,.15),vec3(.16,.27,.33),n2.b)+cr*.28;vec3 N=normalize(vec3(a*.02+(n2.r-.5)*.05*sn,1.,b*.02));vec3 bd=mix(ice,vec3(.74,.80,.89),sn);c=shade(vP,N,V,bd,mix(.10,.85,sn),mix(.045,.0,sn),1.,Q,0.);
  }else{float am=.16*(1.+uWind*.10);vec3 N=normalize(vec3(a*am*k+a*.02,1.,b*am*k+b*.02));vec3 R=reflect(V,N);R.y=abs(R.y);float F=.02+.98*pow(1.-max(dot(-V,N),0.),5.);vec3 body=mix(vec3(.004,.050,.070),vec3(.018,.17,.17),smoothstep(260.,20.,D))*(uAmbU*1.3+uKeyC*.35);c=mix(body,skyBase(normalize(R+vec3(0,.02,0))),min(F*1.25,1.));float g=pow(max(dot(R,normalize(uSun+vec3(0,.0,0))),0.),220.);c+=uSunC*g*6.*(1.-uCover)*smoothstep(-.02,.03,uSun.y);c+=uMoonC*pow(max(dot(R,uMoon),0.),160.)*1.6;float fo=smoothstep(.62,.80,texture(uNoise,w/19.+uT*.004).r*.6+(a+.5)*.35);c=mix(c,vec3(.7,.75,.76)*(uAmbU+uKeyC*.5),fo*.25*k);}
  o=vec4(mist(c,V,D*.55),1.);}`;

  /* ---- 놓인 물건 ---- */
  S.propV = VB + PUT + `void main(){vec3 l=aP,n=aN;if(aJ.z>6.5){float a=uT*.55+iC.x*6.;l.xy=spin(l.xy-vec2(0.,aJ.x),a)+vec2(0.,aJ.x);n.xy=spin(n.xy,a);}if(aC.a>9.5)l+=n*max(0.,length(vec2(iA.y+uOff-l.z,6.))*.0004-.014);vec3 k=iC.w>0.?vec3(1.,iC.w,iC.z):vec3(1.);put(l*iA.w*k,n,iC.y,iB.w);}`;
  S.propF = FR + SEEN + `in vec3 vP,vN,vQ,vL;in vec4 vC;in vec2 vT;flat in vec4 vB,vI;out vec4 o;uniform sampler2D uSign;
void main(){vec3 V=vP-uEye;float D=length(V);V/=D;vec3 N=normalize(vN);if(dot(N,V)>0.)N=-N;int m=int(vC.a+.5);vec3 b=vC.rgb*vB.rgb,e=vec3(0);float ro=.8,f0=.03;vec4 n=texture(uNoise,vec2(vQ.x+vQ.z,vQ.y)/1.7+vB.xy);
  if(m==1){ro=.38;f0=.25;}else if(m==2){e=uLampC*uLit*7.;b=vec3(.6);}else if(m==3){ro=.05;f0=.10;b*=.3;}else if(m==4){e=vC.rgb*4.;}else if(m==5){e=mix(vec3(.05),vec3(1.,.70,.38)*1.7,uLit)*step(.22,fract(vI.x*7.3+floor(vL.z*.4)*.37+floor(vL.x*.3)*.21));b=vec3(.05,.06,.07);ro=.08;f0=.06;}else if(m==6){vec3 h=normalize(vP-uEye);e=vC.rgb*uHead*2.6*exp(-D*.018);}
  else if(m==7){float t=fract(vQ.y*3.2);b*=.72+.4*t;ro=.7;}else if(m==8){float st=step(.5,fract(vT.x*(4.+floor(vI.x*4.))));b=mix(vB.rgb,vec3(.78,.76,.72),st);e=b*uLit*.10;}
  else if(m==9){float ce=floor(vI.x+.5);float as=(vI.w<.7?.95:vI.z)/vI.w*.5;vec2 su=(vec2(vT.x,1.-vT.y)-.5)*vec2(max(as,1.),max(1./as,1.))+.5;vec4 t=texture(uSign,(vec2(mod(ce,4.),floor(ce/4.))+clamp(su,.005,.995))/vec2(4.,8.));if(max(abs(su.x-.5),abs(su.y-.5))>.495)t.a=0.;vec3 bg=vB.rgb;b=mix(bg,vec3(.85),t.a);e=mix(bg*.35,mix(vec3(1.),bg*2.2,step(.5,fract(vI.x*.5)))*2.1,t.a)*(uLit*.95+.05);ro=.4;}
  else b*=.82+.32*n.r;
  if(m!=9&&m!=2&&m!=4&&m!=10){float sn=uSnowG*smoothstep(.45,.75,N.y+(n.r-.5)*.3);b=mix(b,vec3(.74,.80,.89),sn);ro=mix(ro,.85,sn);f0=mix(f0,.02,sn);e*=1.-sn;}b*=1.-uWet*.22;ro=mix(ro,ro*.55,uWet);
  float ao=mix(.55,1.,smoothstep(0.,.9,vQ.y+.1));vec3 c=shade(vP,N,V,b,ro,f0,ao,vQ,thOf(vQ))+e;o=vec4(dawn(mist(c,V,D),V),1.);}`;

  /* ---- 나무와 풀 ---- */
  S.leafV = VB + PUT + `uniform float uWind;void main(){vec3 l=aP;float t=uT*1.3+iC.x*17.+iA.x,w=(.010+.006*uWind)*max(l.y,0.);l.x+=sin(t)*w*.35+sin(t*2.7+l.z*2.)*w*.16;l.z+=cos(t*.8)*w*.25;put(l*iA.w*vec3(1.,iC.w,1.),aN,iC.y,iB.w);}`;
  const LEAFA = `uniform sampler2D uLeafT;float leafA(vec2 uv){vec2 z=vec2(textureSize(uLeafT,0));vec2 dx=dFdx(uv*z),dy=dFdy(uv*z);float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));float a=texture(uLeafT,uv).a*(1.+lod*.22);return clamp((a-.45)/max(fwidth(a),.0001)+.5,0.,1.);}\n`;
  S.leafF = FR + SEEN + LEAFA + `in vec3 vP,vN,vQ,vL;in vec4 vC;in vec2 vT;flat in vec4 vB,vI;out vec4 o;uniform float uA2C;
void main(){if(vShow.x>0.||vShow.y<1.){float n=smoothstep(.22,.78,texture(uNoise,vL.xy*.21+vL.z*vec2(.13,.17)+vI.x).r*.6+texture(uNoise,vL.zy*.63+vL.x*.4).r*.4);n=clamp(n,.002,.998);if(n<vShow.x||n>=vShow.y)discard;}vec3 V=vP-uEye;float D=length(V);V/=D;vec3 N=normalize(vN);float a=1.;vec3 b;float tr=0.,ao=1.;vec4 nn=texture(uNoise,vL.xz*.31+vL.y*.23+vI.x*vec2(3.7,1.9));
  if(vT.x<-.5){vec4 t=texture(uNoise,vec2(vT.x*2.,vL.y*.35));b=vC.rgb*(.55+.9*t.r);if(vI.x>.5&&uTheme<.5)b=mix(b,vec3(.5),.4);float sn=uSnowG*smoothstep(.55,.7,t.b+N.x*.3);b=mix(b,vec3(.7,.75,.83),sn*.6);}
  else{a=leafA(vT);if(uA2C<.5?a<.5:a<.02)discard;vec3 t=texture(uLeafT,vT).rgb;b=t*vB.rgb*(.75+.5*nn.r);tr=vC.a>1.5?.30:vT.x>.25&&vT.x<.5&&uTheme<.5?0.:1.;ao=vC.a>1.5?mix(.45,1.,smoothstep(0.,.35,vL.y)):mix(.50,1.,clamp(length(vN*vec3(1.,.6,1.))*.6+.25,0.,1.))*(.72+.35*nn.g);
    float sn=uSnowG*(vC.a>1.5?.35:1.)*smoothstep(.40,.74,N.y*.52+t.g*1.6+nn.b*.55-.10);b=mix(b,vec3(.76,.82,.91),sn);tr*=1.-sn*.7;}
  b*=1.-uWet*.2;float sh=shadow(vP,N),nl=max(dot(N,uKey)*.6+.4,0.);nl*=nl;vec3 dl,sl,hs;lamps(vQ,normalize(mix(N,-V,.4)),V,thOf(vQ),1.,dl,sl);vec3 hd=heads(vP,normalize(mix(N,-V,.6)),V,1.,hs);
  vec3 c=b*(mix(uAmbD,uAmbU,N.y*.5+.5)*ao+uKeyC*nl*sh+dl+hd);float bk=pow(max(dot(V,uKey),0.),4.);c+=b*uKeyC*bk*tr*sh*1.5;o=vec4(dawn(mist(c,V,D),V),a);}`;

  /* ---- 사람과 동물 ---- */
  S.walkV = VB + PUT + `uniform float uFolk;out vec3 vK;
void main(){vec3 l=aP,n=aN;float ph=iC.x,go=iC.y;if(aJ.z>8.5){float a=iC.z*(uFolk>.5?0.:1.)+sin(ph*2.)*.05*go;l.yz=spin(l.yz-aJ.xy,a)+aJ.xy;n.yz=spin(n.yz,a);}else if(aJ.z>7.5){float a=sin(uT*5.+iC.w*9.)*.5;l.xz=spin(l.xz-vec2(0.,aJ.y),a)+vec2(0.,aJ.y);}
  else if(aJ.z>.001){float p=ph+aJ.w,sw=sin(p)*aJ.z*go;if(abs(aK.z)>.001){float bend=aK.z>0.?max(0.,sin(p+1.2))*aK.z*go*1.35+.04:aK.z*(.35+.55*go*(.6+.4*sin(p)));l.yz=spin(l.yz-aK.xy,uFolk>.5?bend*(aK.z>0.?-1.:1.)*-1.:bend);l.yz+=aK.xy;n.yz=spin(n.yz,uFolk>.5?bend*(aK.z>0.?-1.:1.)*-1.:bend);}l.yz=spin(l.yz-aJ.xy,sw)+aJ.xy;n.yz=spin(n.yz,sw);}
  l.y+=abs(cos(ph))*.022*go;vK=aP;put(l*iA.w,n,0.,iB.w);if(uFolk>.5)vShow.z*=iB.x;}`;
  S.walkF = FR + SEEN + `in vec3 vP,vN,vQ,vL,vK;in vec4 vC;in vec2 vT;flat in vec4 vB,vI;out vec4 o;uniform float uFolk;
vec3 pal(float h,float k){h=fract(h*7.13+k*.37);if(uTheme<.5){return h<.18?vec3(.030,.035,.050):h<.34?vec3(.115,.125,.145):h<.48?vec3(.42,.30,.18):h<.62?vec3(.055,.095,.17):h<.74?vec3(.36,.055,.045):h<.86?vec3(.55,.54,.51):vec3(.075,.13,.105);}return h<.18?vec3(.70,.68,.63):h<.34?vec3(.10,.20,.36):h<.48?vec3(.62,.22,.10):h<.60?vec3(.72,.50,.14):h<.72?vec3(.055,.06,.075):h<.86?vec3(.36,.48,.42):vec3(.62,.36,.33);}
void main(){if(gone(0.,vShow.z))discard;vec3 V=vP-uEye;float D=length(V);V/=D;vec3 N=normalize(vN);if(dot(N,V)>.2)N=-N;vec3 b=vC.rgb;float ro=.85;int m=int(vC.a+.5);float h=vI.w;
  if(uFolk>.5){float sk=fract(h*13.7);if(m==0)b=sk<.45?vec3(.56,.36,.25):sk<.75?vec3(.42,.25,.16):vec3(.17,.090,.055);else if(m==1){b=pal(h,0.);if(fract(h*31.)<.25)b*=.72+.4*step(.5,fract(vK.y*13.));}else if(m==2){float g=fract(h*5.9);b=g<.35?vec3(.035,.05,.095):g<.6?vec3(.040,.040,.045):g<.8?vec3(.26,.22,.17):vec3(.11,.11,.12);if(uTheme>.5&&g>.8)b=pal(h,3.);}else if(m==3){b=fract(h*3.3)<.5?vec3(.55,.54,.52):vec3(.045,.035,.03);ro=.5;}else if(m==4)b=fract(h*9.1)<.6?vec3(.018,.014,.012):fract(h*9.1)<.85?vec3(.085,.045,.022):vec3(.30,.19,.09);else if(m==5)b=pal(h,1.);else if(m==6)b=pal(h,2.);}
  else if(m==1)b*=.80+.35*texture(uNoise,vK.zy*2.6+vK.x).r;else if(m==2){float f=texture(uNoise,vK.zy*.55+vec2(h*3.,vK.x*.12)).r;b=mix(b,h>.55?vec3(.030,.026,.024):vec3(.24,.095,.04),smoothstep(.50,.53,f));}else b*=.85+.3*texture(uNoise,vK.zy*3.+h).r;
  float ao=mix(.55,1.,smoothstep(0.,.8,vK.y));b*=1.-uWet*.2;vec3 c=shade(vP,N,V,b,ro,.03,ao,vQ,thOf(vQ));c+=b*pow(1.-max(dot(N,-V),0.),3.)*(uAmbU*.35+uKeyC*.18);o=vec4(mist(c,V,D),1.);}`;

  /* ---- 차 ---- iB: 색, iC: 구른 각, 앞바퀴 각, 브레이크, 기울기 */
  S.carV = VB + PUT + `out vec3 vM,vMN;void main(){vec3 l=aP,n=aN;if(aJ.z>.5){l.yz=spin(l.yz-aJ.xy,-iC.x)+aJ.xy;n.yz=spin(n.yz,-iC.x);if(aJ.w>.5){vec2 c=vec2(aK.x,aJ.y);l.xz=spin(l.xz-c,iC.y)+c;n.xz=spin(n.xz,iC.y);}}else{l.yz=spin(l.yz-vec2(.4,0.),iC.w)+vec2(.4,0.);}vM=aP;vMN=aN;put(l,n,0.,0.);}`;
  S.carF = FR + SEEN + `in vec3 vP,vN,vQ,vL,vM,vMN;in vec4 vC;in vec2 vT;flat in vec4 vB,vI;out vec4 o;uniform vec4 uGl;uniform vec4 uLy;uniform sampler2D uSign;uniform float uMine,uBlink,uFold;
float aa(float x){float e=fwidth(x)*.75+.0008;return smoothstep(-e,e,x);}
void main(){if(gone(vShow.x,vShow.y))discard;
  vec3 V=vP-uEye;float D=length(V);V/=D;vec3 N=normalize(vN);if(dot(N,V)>0.&&vC.a>.5)N=-N;int m=int(vC.a+.5);vec3 M=vM,mn=normalize(vMN),b=vC.rgb,e=vec3(0);float ro=.5,f0=.04,ao=mix(.35,1.,smoothstep(.10,.75,M.y)),coat=0.;
  if(m==0){
    float ax=abs(M.x);vec2 w1=vec2(M.z+1.40,M.y-.345),w2=vec2(M.z-1.38,M.y-.345);float wr=min(length(w1),length(w2));if(ax>.45&&wr<.398&&M.y<.80)discard;if(uMine>1.5&&M.z>-1.02)discard;
    float a=vT.x,H=vT.y,nx=abs(mn.x);b=vB.rgb;ro=.26;coat=1.;
    float side=aa(nx-.56),face=1.-aa(nx-.47);float gs=side*aa(a-.028)*aa(H-.095-a)*aa(H-.20)*(1.-aa(.030-abs(M.z-.27)))*(1.-aa(.010-abs(M.z-1.0)))*aa(uGl.w-.20-M.z-a*.9)*aa(M.z-uGl.x-.10-a*.55);
    float gf=face*aa(a-.012)*max(aa(M.z-uGl.x-.02)*aa(uGl.y-M.z),aa(M.z-uGl.z)*aa(uGl.w-M.z)*aa(.60+.16*(M.z-uGl.z)-ax));float gl=max(gs,gf);
    float ln=0.;if(a<.02&&M.y>.27&&nx>.5){ln=max(ln,1.-aa(abs(M.z+.66)-.0045));ln=max(ln,1.-aa(abs(M.z-.27)-.0045));ln=max(ln,1.-aa(abs(M.z-1.12+.35*smoothstep(.75,.35,M.y)*step(.0,M.z))-.0045));}if(M.z<uGl.x&&mn.y>.6)ln=max(ln,1.-aa(abs(ax-.70-.04*M.z)-.004));if(M.z>uGl.w&&M.z<2.24&&mn.y>.6)ln=max(ln,1.-aa(abs(M.z-uGl.w-.03)-.005));
    float trim=1.-aa(M.y-.335);trim=max(trim,ax>.45?1.-aa(wr-.428):0.);trim=max(trim,side*aa(a-.004)*(1.-aa(a-.026))*aa(H-.12));
    // 손잡이
    float hd=side*aa(.0085-abs(a+.115))*max(aa(.075-abs(M.z-.10)),aa(.075-abs(M.z-.93)))*step(a,0.);
    b=mix(b,vec3(.014),trim);b*=1.-ln*.88;if(trim>.5){coat=0.;ro=.6;}if(hd>.5){b=mix(vB.rgb,vec3(.5),.35);}
    if(gl>.01){vec3 g=vec3(.010,.012,.014);float inn=0.;b=mix(b,g,gl);ro=mix(ro,.04,gl);f0=mix(f0,.07,gl);coat=max(coat,gl);e+=gl*uLit*vec3(.10,.13,.18)*.05*(1.-aa(a-.20));}
    // 앞 등
    float fr=step(M.z,-1.98),bk=step(1.96,M.z);
    if(fr>.5){float hy=uLy.x+.05*smoothstep(.45,.85,ax);float fz=step(mn.z,-.30);float la=aa(.030-abs(M.y-hy))*aa(ax-.36)*aa(.86-ax)*fz;float dr=aa(.012-abs(M.y-hy-.022))*aa(ax-.30)*fz;b=mix(b,vec3(.03),max(la,0.));e+=vec3(.92,.96,1.)*(la*(.25+uLit*6.)+dr*(1.2+2.5*uLit));float gr=aa(.10-abs(M.y-uLy.x+.225))*aa(.52-ax);b=mix(b,vec3(.012),gr);if(gr>.5){coat=0.;b*=.6+.8*step(.4,fract(M.y*38.));}if(la>.5)coat=0.;}
    if(bk>.5){float y0=uLy.y,yy=M.y-y0-.018*smoothstep(.35,.9,ax);float hs=aa(.034-abs(yy))*aa(.875-ax),core=aa(.0075-abs(yy-.012))*aa(.84-ax),sg=aa(.024-abs(yy))*aa(ax-.52)*aa(.845-ax),rib=.55+.45*step(.32,fract(ax*34.));
      b=mix(b,vec3(.030,.002,.003),hs);if(hs>.5){ro=.12;f0=.05;coat=.7;}float on=.22+uLit*.75;e+=vec3(1.,.030,.016)*(core*(on*2.6+vI.z*2.)+sg*rib*(.05+uLit*.20+vI.z*2.4));
      if(uMine>.5)e+=vec3(1.,.34,.02)*sg*rib*uBlink*4.2;
      e+=vec3(1.,.02,.01)*vI.z*1.8*aa(.007-abs(M.y-uLy.w))*aa(.22-ax);
      float tl=1.-aa(abs(ax-.66+.10*(y0-M.y))-.003);tl=max(tl*step(M.y,y0+.10)*step(uLy.z-.10,M.y),(1.-aa(abs(M.y-uLy.z+.105)-.003))*step(ax,.67));b*=1.-tl*.85;
      vec2 rc=vec2(abs(M.x)/.33,abs(M.y-uLy.z)/.078);float rec=1.-smoothstep(.92,1.,max(rc.x,rc.y));b*=1.-rec*.35;
      vec2 pl=vec2(M.x/.26,(M.y-uLy.z)/.056);if(uMine>.5)pl.y/=max(uFold,.02);if(abs(pl.x)<1.&&abs(pl.y)<1.){vec2 pu=vec2(pl.x*.5+.5,.5-pl.y*.5);vec4 t=texture(uSign,uMine>.5?vec2(pu.x*594.,896.+pu.y*128.)/1024.:vec2(596.+pu.x*428.,896.+pu.y*92.)/1024.);b=mix(vec3(.58,.59,.58),vec3(.02),t.a);coat=0.;ro=.5;e+=b*uLit*.30;}
      float dy=.435+.035*smoothstep(.35,.75,ax),df=aa(dy-M.y);b=mix(b,vec3(.010),df);if(df>.5){coat=0.;ro=.55;float fin=step(.10,abs(fract(M.x*4.5+.5)-.5))+step(.46,ax);b*=.6+.7*min(fin,1.);b=mix(b,vec3(.20,.21,.22),(1.-aa(abs(M.y-dy+.012)-.004))*step(ax,.74));}
      float rf=aa(.012-abs(M.y-dy-.055))*aa(.085-abs(ax-.68));b=mix(b,vec3(.20,.004,.004),rf);e+=vec3(1.,.02,.01)*rf*(.05+uLit*.12);}
  }else if(m==1){ro=.92;f0=.03;float r=length(M.yz-vec2(.345,M.z<0.?-1.40:1.38));b*=.8+.5*step(.5,fract(r*60.))*step(r,.31);}else if(m==2){ro=.38;f0=.30;b*=.6;}else if(m==5){ro=.35;f0=.4;}else if(m==4){b=vB.rgb;ro=.26;coat=1.;}else{ro=.65;}
  float th=thOf(vQ);
  if(coat>0.&&uSnowG>.0&&uMine<.5){float sn=uSnowG*smoothstep(.80,.96,N.y+(texture(uNoise,vM.xz*.6).r-.5)*.35)*.85;b=mix(b,vec3(.72,.78,.87),sn);coat*=1.-sn;ro=mix(ro,.85,sn);}
  vec3 c=shade(vP,N,V,b,ro,f0,ao,vQ,th)+e;
  if(coat>0.){vec3 R=reflect(V,N);float F=.045+.955*pow(1.-max(dot(N,-V),0.),5.);vec3 en=env(R,.02,vQ);vec3 dl,sl,hs;lamps(vQ,N,V,th,.09,dl,sl);float sh=shadow(vP,N);c=mix(c,en,F*.92*coat*ao);c+=coat*(sl*.09+uKeyC*sh*max(dot(N,uKey),0.)*ggx(N,normalize(uKey-V),.07)*.07);
    if(uWet>.1){float dr=smoothstep(.74,.80,texture(uNoise,vM.xz*3.1+vM.y*1.7).g)*uWet;c+=dr*uAmbU*.12;}}
  o=vec4(dawn(mist(c,V,D),V),1.);
}`;
  // 1인칭 실내. 차와 같은 자리에 놓이고, 운전대는 축을 따라 돕니다
  S.cabinV = VB + PUT + `uniform float uSteer;uniform vec4 uAxis;uniform vec3 uSlide;out vec3 vM;void main(){vec3 l=aP,n=aN;if(uAxis.w>.5){l.xy=spin(l.xy,uSteer);n.xy=spin(n.xy,uSteer);float t=-.42;l.yz=spin(l.yz,t);n.yz=spin(n.yz,t);l+=uAxis.xyz;}l+=uSlide;vM=l;put(l,n,0.,0.);}`;
  S.cabinF = FR + `in vec3 vP,vN,vQ,vL,vM;in vec4 vC;in vec2 vT;flat in vec4 vB,vI;out vec4 o;uniform sampler2D uDash,uBack;uniform vec3 uRim;
void main(){vec3 V=normalize(vP-uEye),N=normalize(vN);if(dot(N,V)>0.)N=-N;int m=int(vC.a+.5);vec3 b=vC.rgb,e=vec3(0);float ro=.75,f0=.03;
  if(m==7){vec3 t=texture(uDash,vec2(vT.x,1.-vT.y)).rgb;o=vec4(t*mix(1.15,.62,uNight)+vec3(.004),1.);return;}if(m==8){o=vec4(uRim*mix(.35,.75,uLit),1.);return;}if(m==9){vec3 t=texture(uBack,vec2(1.-vT.x,vT.y)).rgb;vec2 q=(1.-abs(vT*2.-1.))*vec2(3.87,1.);float ed=smoothstep(.0,.16,q.x*q.y/(q.x+q.y+.001)); // 가장자리는 유리가 깎여 어둡습니다
    o=vec4(min(t,vec3(4.))*vec3(.80,.86,.88)*mix(1.,.72,uNight)*mix(.42,1.,ed)+uAmbU*.035*(.4+vT.y),1.);return;}
  if(m==6){vec4 g=texture(uNoise,(vM.xz+vM.y)*7.);b*=.8+.4*g.g;ro=.62;}else if(m==2){ro=.25;f0=.5;}else ro=.45;
  float open=smoothstep(.55,1.,vM.y)*(m==6&&vC.r>.06?.35:1.);float sh=shadow(vP+vec3(0,.6,0),N);vec3 am=mix(uAmbD*.35,uAmbU,clamp(N.y*.5+.5,0.,1.))*mix(.10,.55,open);vec3 dl,sl;lamps(vQ,N,V,thOf(vQ),.5,dl,sl);
  vec3 c=b*(am+uKeyC*max(dot(N,uKey),0.)*sh*.55*open+dl*.45*open)+env(reflect(V,N),ro,vQ)*(f0+.10*pow(1.-max(dot(N,-V),0.),4.))*.6*open;c+=b*uRim*uLit*.55*exp(-abs(vM.y-.86)*9.);o=vec4(c,1.);}`;

  /* ---- 건물 ---- iB: 폭(길 옆으로), 높이, 길이(길을 따라), iC: 씨앗, 모양, 가게, 층 높이 */
  S.towerV = VB + PUT + `out vec3 vW;flat out vec3 vF;void main(){vW=vec3(aP.x*iB.x,aP.y*iB.y,aP.z*iB.z);vF=aN;put(vW,aN,iC.y>20.?0.:-.0,0.);}`;
  S.towerF = FR + SEEN + `in vec3 vP,vN,vQ,vL,vW;in vec4 vC;in vec2 vT;flat in vec4 vB,vI;flat in vec3 vF;out vec4 o;
vec3 tone(float h){if(uTheme<.5)return h<.2?vec3(.17,.075,.055):h<.36?vec3(.23,.235,.25):h<.52?vec3(.30,.275,.24):h<.68?vec3(.075,.085,.10):h<.84?vec3(.36,.35,.33):vec3(.115,.14,.16);return h<.18?vec3(.58,.40,.26):h<.34?vec3(.62,.53,.40):h<.5?vec3(.50,.235,.145):h<.66?vec3(.60,.57,.52):h<.82?vec3(.42,.47,.44):vec3(.60,.34,.27);}
void main(){vec3 V=vP-uEye;float D=length(V);V/=D;vec3 N=normalize(vN);float sd=vI.x,th=thOf(vQ);vec3 b=tone(fract(sd*7.7)),e=vec3(0);float ro=.85,f0=.03,ao=1.;vec4 nz=texture(uNoise,vec2(vW.x+vW.z,vW.y)/6.+sd);
  if(vF.y>.5){b=mix(vec3(.16),b,.3);b=mix(b,vec3(.72,.78,.87),uSnowG*.95);o=vec4(dawn(mist(shade(vP,N,V,b,.9,.02,1.,vQ,th),V,D),V),1.);return;}
  bool sidef=abs(vF.x)>.5;float u=sidef?vW.z*sign(-vF.x):vW.x*sign(vF.z),y=vW.y,wd=sidef?vB.z:vB.x;u+=wd*.5;float st=vI.y,G=vI.z>.5?4.3:0.,fh=vI.w;bool glass=st>1.5;
  vec3 T=sidef?vec3(0,0,-sign(vF.x)):vec3(sign(vF.z),0,0);float c=cos(th),s=sin(th);vec3 vl=vec3(V.x*c+V.z*s,V.y,-V.x*s+V.z*c);vec3 rd=vec3(dot(vl,T),vl.y,-dot(vl,vF)); // 벽 안쪽이 +z
  if(y<G&&(sidef||vI.z>1.5)){ // 1층 가게
    float n=max(1.,floor(wd/6.2)),cw=wd/n,id=floor(u/cw),r=h1(vec2(id,sd*91.));vec2 f=vec2(u-id*cw,y);float fr=max(max(smoothstep(.28,.24,f.x),smoothstep(cw-.28,cw-.24,f.x)),max(smoothstep(.42,.38,f.y),smoothstep(3.12,3.16,f.y)));float mu=smoothstep(.045,.025,abs(f.x-cw*.33))+smoothstep(.045,.025,abs(f.x-cw*.66))+smoothstep(.035,.02,abs(f.y-2.45))*step(f.x,cw*.33);
    vec3 fc=mix(vec3(.03,.032,.035),mix(b,vec3(.10,.06,.035),.6),step(.5,r));float dp=5.5;vec3 q=vec3(f.x,f.y,0.);vec3 iv=(step(vec3(1e-9),rd)*2.-1.)/(abs(rd)+1e-4);float tx=((iv.x>0.?cw:0.)-q.x)*iv.x,ty=((iv.y>0.?3.5:0.05)-q.y)*iv.y,tz=dp*iv.z,t=max(min(min(tx,ty),tz),0.);vec3 h=q+rd*t;vec3 wl=mix(vec3(.62,.50,.36),mix(vec3(.70,.70,.68),vec3(.26,.34,.36),step(.7,h1(vec2(id,3.)+sd))),step(.45,r));vec3 rm;
    if(t==ty)rm=iv.y>0.?mix(wl,vec3(2.6,2.3,1.8),smoothstep(.40,.30,length(fract(h.xz*vec2(.55,.6))-.5))):vec3(.23,.17,.12)*(.7+.5*step(.5,fract(h.z*1.2)));else{vec2 g=t==tz?h.xy:h.zy;rm=wl*.75;vec2 sh=vec2(floor(g.x*3.2),floor(g.y*2.2));float it=h1(sh+id*7.+sd*31.);if(g.y>.5&&g.y<2.5){float th1=h1(vec2(id*3.,sd*17.));vec3 gd=mix(vec3(.55,.42,.30),mix(vec3(.75,.72,.66),vec3(.30,.36,.38),step(.5,th1)),h1(sh.yx+id));gd=mix(gd,vec3(.55,.18,.10),step(.93,it));vec2 gg=vec2(fract(g.x*3.2),fract(g.y*2.2));float hh=.45+.45*it;rm=mix(rm*.62,gd*.8,step(.10,gg.x)*step(gg.x,.55+.4*it)*step(gg.y,hh)*step(.22,h1(sh+3.))*step(.4,h1(vec2(id,9.)+sd)));rm*=1.-.45*step(.95,gg.y);}}
    rm*=exp(-h.z*.10);float opn=step(.12,r);vec3 inl=rm*mix(vec3(.10,.10,.11),mix(vec3(1.35,1.02,.66),vec3(1.05,1.10,1.12),step(.72,r)),uLit*opn+.12*(1.-uLit));if(D>120.)inl=wl*mix(vec3(.08),vec3(1.2,.85,.52),uLit*opn);
    float w=1.-min(fr+mu,1.);b=mix(fc,vec3(.01),w);e=inl*w*.95;ro=mix(.6,.05,w);f0=mix(.03,.06,w);ao=mix(.7,1.,smoothstep(0.,.5,y));
  }else{
    float yy=y-G,bw=glass?1.55:mix(2.5,3.6,fract(sd*3.1)),n=max(1.,floor(wd/bw)),cw=wd/n;vec2 id=vec2(floor(u/cw),floor(yy/fh));vec2 f=vec2(u-id.x*cw,yy-id.y*fh);float r=h1(id+sd*137.),r2=h1(id.yx+sd*71.);float top=vB.y-y;
    vec2 lo=glass?vec2(.05,.05):vec2(mix(.20,.30,fract(sd*5.))*cw,.80),hi=glass?vec2(cw-.05,fh-.32):vec2(cw-lo.x,fh-.45);vec2 px=vec2(max(fwidth(u),.004),max(fwidth(y),.004));vec2 a=smoothstep(lo-px,lo+px,f)*smoothstep(hi+px,hi-px,f);float w=a.x*a.y*step(1.1,top)*step(-.01,yy);float far=smoothstep(.35,1.3,max(px.x/cw,px.y/fh)*2.2);float cov=(hi.x-lo.x)*(hi.y-lo.y)/(cw*fh);w=mix(w,cov*step(1.1,top),far);
    float mull=glass?0.:max(smoothstep(.035+px.x,.02,abs(f.x-cw*.5)),smoothstep(.03+px.y,.02,abs(f.y-mix(lo.y,hi.y,.62))))*(1.-far);
    float sil=(1.-smoothstep(.0,.10,abs(f.y-lo.y+.07)))*step(lo.x-.08,f.x)*step(f.x,hi.x+.08)*(1.-far)*(glass?0.:1.);b*=.80+.34*nz.r;b*=1.-.20*smoothstep(.62,.85,texture(uNoise,vec2(u/3.,y/19.)+sd).r);float cor=glass?0.:smoothstep(.0,.05,top)*smoothstep(1.0,.94,top)+smoothstep(.22,.18,abs(yy-.12));b=mix(b,b*1.25+.03,clamp(cor+sil,0.,1.));
    if(!glass&&fract(sd*11.)<.5){vec2 bk=vec2(u/.42,y/.14);bk.x+=.5*mod(floor(bk.y),2.);vec2 g=abs(fract(bk)-.5);float gm=max(smoothstep(.44,.48,g.x),smoothstep(.36,.46,g.y));b*=1.-.22*gm*smoothstep(34.,10.,D);}
    float lt=glass?step(.30,h1(vec2(id.y,sd*53.)))*step(.22,r)*(.45+.35*r2):step(.56,r)*(.55+.6*r2);vec3 wc=mix(mix(vec3(1.,.64,.30),vec3(1.,.80,.55),r2),vec3(.72,.86,1.),step(glass?.45:.86,h1(id+sd*7.)));vec3 inl;
    if(D<150.&&far<.5){vec3 q=vec3(f,0.);vec3 iv=(step(vec3(1e-9),rd)*2.-1.)/(abs(rd)+1e-4);float dp=4.2,tx=((iv.x>0.?cw:0.)-q.x)*iv.x,ty=((iv.y>0.?fh-.2:.02)-q.y)*iv.y,tz=dp*iv.z,t=max(min(min(tx,ty),tz),0.);vec3 h=q+rd*t;vec3 wl=mix(vec3(.62,.54,.44),vec3(.50,.52,.52),h1(id+1.))*(.62+.55*h1(id+2.));if(glass)wl=mix(vec3(.60,.60,.58),vec3(.50,.46,.40),h1(vec2(id.y,sd)))*(.8+.3*h1(id+2.));vec3 rm=t==ty?(iv.y>0.?vec3(.8)+1.6*smoothstep(.45,.3,length(h.xz-vec2(cw*.5,2.))):vec3(.22,.15,.10)):wl*(t==tz?1.:.75);if(t==tz&&r2>.5){vec2 pc=h.xy-vec2(cw*.5,1.6);rm=mix(rm,vec3(.2,.3,.4)*r+.1,step(max(abs(pc.x)-.5,abs(pc.y)-.35),0.));}float cu=step(glass?2.:.55,r2)*step(min(f.x-lo.x,hi.x-f.x),(hi.x-lo.x)*.24*r2+.05);rm=mix(rm,vec3(.55,.50,.42)*(.7+.3*sin(f.x*50.)),cu);inl=rm*wc*(lt*uLit*1.25+.055);}else inl=wc*(lt*uLit*.62+.02);
    float ww=w*(1.-mull);b=mix(b,mix(vec3(.55),b,.5)*.8,w*mull);b=mix(b,vec3(.012,.016,.020),ww);e=inl*ww;ro=mix(ro,.05,ww);f0=mix(f0,glass?.12:.06,ww);
    ao=mix(.72,1.,smoothstep(0.,9.,y));if(!glass)ao*=1.-.35*smoothstep(.30,.0,f.y>hi.y?f.y-hi.y:9.)*0.;
  }
  if(uSnowG>.0&&vF.y<.5){float sl=smoothstep(.10,.0,abs(vB.y-y-.05));b=mix(b,vec3(.72,.78,.87),sl*uSnowG);}b*=1.-uWet*.18;
  vec3 col=shade(vP,N,V,b,ro,f0,ao,vQ,th)+e;o=vec4(dawn(mist(col,V,D),V),1.);}`;

  /* ---- 빛무리와 바닥 자국 ---- */
  S.glowV = VB + `layout(location=6) in vec4 iA;layout(location=7) in vec4 iB;layout(location=8) in vec4 iC;uniform vec3 uRight,uUp;out vec2 q;flat out vec4 vB;out float vD;uniform vec3 uEye;
void main(){int i=gl_VertexID;vec2 k=vec2(i==1||i==2||i==4?1.:-1.,i==2||i==4||i==5?1.:-1.);q=k;vB=iB;vec4 r;vec3 P;float s=iA.y+uOff;
  if(iC.y>.5){float u=iA.x+k.x*iC.z,ss=s+k.y*iC.w;P=seat(u,.03+iA.z,ss,r);}else{P=seat(iA.x,iA.z,s,r);vec3 t=normalize(uEye-P);P+=t*.3;P+=(uRight*k.x+uUp*k.y)*iA.w;}vD=length(P-uEye);done(P,r.z);}`;
  S.glowF = HEAD + `in vec2 q;flat in vec4 vB;in float vD;out vec4 o;uniform float uHaze;void main(){float r=length(q);if(r>1.)discard;float k=pow(1.-r,2.2)*.55+pow(1.-r,9.)*1.6;o=vec4(vB.rgb*k*exp(-vD*uHaze),vB.a*smoothstep(1.,.15,r));}`;

  /* ---- 비, 눈 ---- */
  S.dropV = HEAD + `uniform mat4 uVP;uniform vec3 uEye,uVel,uMove;uniform float uT,uMode;out float a;out vec2 q;float h(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){float n=float(gl_InstanceID);int i=gl_VertexID;vec2 k=vec2(i==1||i==2||i==4?1.:-1.,i==2||i==4||i==5?1.:-1.);q=k;vec3 r=vec3(h(n+.1),h(n+.37),h(n+.73)),B=uMode>.5?vec3(26.,14.,34.):vec3(30.,15.,40.);
  vec3 vel=uMode>.5?vec3(uVel.x,-(11.+r.x*4.),uVel.z):vec3(uVel.x+sin(uT*.9+r.y*30.)*.6,-(1.1+r.x*.8),uVel.z+cos(uT*.7+r.x*30.)*.6);vec3 p=r*B+vec3(0.,(uMode>.5?-(11.+r.x*4.):-(1.1+r.x*.8))*uT,0.)+uMove;if(uMode<.5)p.xz+=vec2(sin(uT*.6+r.y*30.),cos(uT*.5+r.x*30.))*.5;
  p=mod(p-uEye,B)-B*.5;p.y+=2.;vec3 P=uEye+p;float D=length(p);vec3 V=p/D;vec3 sp=vel*(uMode>.5?.030:.011);vec3 al=sp;vec3 sd=normalize(cross(al,V));float w=uMode>.5?.0035+.0009*D:.010+.012*r.z;P+=al*k.y*.5+sd*k.x*w;if(uMode<.5)P+=normalize(cross(V,sd))*k.y*w;a=smoothstep(.9,2.4,D)*smoothstep(B.z*.5,B.z*.3,D);gl_Position=uVP*vec4(P,1.);}`;
  S.dropF = HEAD + `in float a;in vec2 q;out vec4 o;uniform vec4 uC;uniform float uMode;void main(){float k=uMode>.5?(1.-abs(q.x))*(1.-q.y*q.y):smoothstep(1.,.2,length(q));o=vec4(uC.rgb,uC.a*a*k);}`;

  /* ---- 새 ---- */
  S.birdV = VB + `uniform vec3 uC;uniform float uSpan;out vec3 vN;out float vA;float h(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){int id=gl_InstanceID,v=gl_VertexID;float n=float(id),t=uT*(.10+.02*h(n))+n*.55;vec3 c=uC+vec3(sin(t)*26.+h(n+3.)*12.-6.,sin(t*1.7+n)*3.+h(n+5.)*7.,cos(t)*22.+h(n+7.)*14.);vec2 f=normalize(vec2(cos(t)*26.,-sin(t)*22.));float gl=smoothstep(.2,.7,sin(uT*.5+n*2.)),fl=sin(uT*(8.+h(n)*2.)+n*3.)*mix(.75,.12,gl)+.12;
  int tri=v/3,k=v%3;float sd=tri<3?1.:-1.;int j=tri%3;vec3 l;float w1=fl,w2=fl*1.5-.12;vec3 A=vec3(.05,0.,-.22),B=vec3(.05,0.,.16),M1=vec3(.5,sin(w1)*.5,-.16),M2=vec3(.5,sin(w1)*.5,.14),E=vec3(1.05,sin(w1)*.5+sin(w2)*.52,.10);
  if(j==0)l=k==0?A:k==1?M1:B;else if(j==1)l=k==0?B:k==1?M1:M2;else l=k==0?M1:k==1?E:M2;l.x*=sd;if(tri>=6){vec3 X=tri==6?vec3(0,0,-.55):vec3(0,0,.5);l=k==0?X:k==1?vec3(.07,.02,0.):vec3(-.07,.02,0.);}l*=uSpan;vA=abs(l.x)/uSpan;
  vec3 P=c+vec3(-f.y*l.x+f.x*-l.z,l.y,f.x*l.x+f.y*-l.z);vN=vec3(0,1,0);gl_Position=uVP*vec4(P,1.);}`;
  S.birdF = HEAD + `in vec3 vN;in float vA;out vec4 o;uniform vec3 uFeather,uAmbU,uKeyC;void main(){o=vec4(uFeather*mix(1.,.55,smoothstep(.75,1.,vA))*(uAmbU+uKeyC*.5),1.);}`;

  /* ---- 그림자 ---- */
  S.darkF = HEAD + 'void main(){}'; S.darkLeafF = HEAD + 'in vec2 vT;uniform sampler2D uLeafT;void main(){if(vT.x>-.5&&texture(uLeafT,vT).a<.4)discard;}';

  /* ---- 마무리: 달리는 속도만큼 번짐, 앞유리의 빗방울, 색 ---- */
  S.postF = HEAD + `in vec2 v;out vec4 o;uniform sampler2D uA,uDep,uNoise;uniform mat4 uVP;uniform mat3 uCam;uniform vec2 uTan;uniform vec3 uEye,uShift,uCarP,uCarF,uGrade;uniform vec2 uNF;uniform float uFirst,uGlass,uT,uAsp,uWipe,uTaps,uTheme;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float depth(vec2 c){float z=texture(uDep,c).r*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));}
void main(){
  vec2 c=v;float gl=0.;
  if(uGlass>.01){float z0=depth(v);if(z0>1.6){ // 앞유리에 맺힌 빗방울, 와이퍼가 지나가면 닦입니다
      vec2 p=vec2(v.x*uAsp,v.y);vec2 pv=vec2(uAsp*.36,-.55);vec2 d=p-pv;float an=atan(d.x,d.y),sw=sin(uWipe),since=mod(uWipe-asin(clamp(an/.95,-1.,1.)),3.14159);float clean=smoothstep(.0,2.6,since);
      vec2 of=vec2(0);for(int k=0;k<3;k++){float sc=k==0?9.:k==1?17.:30.;vec2 g=p*sc,i=floor(g),f=fract(g)-.5;vec3 r=vec3(h1(i+float(k)*31.),h1(i+7.+float(k)),h1(i+13.));float ph=fract(uT*.10+r.x);vec2 ce=(r.yz-.5)*.55;ce.y-=k==0?ph*ph*.3:0.;float R=mix(.10,.30,r.x)*uGlass*mix(.25,1.,clean)*step(.45,r.y+uGlass*.3)*smoothstep(0.,.15,ph)*smoothstep(1.,.7,ph);vec2 q=f-ce;float l=length(q*vec2(1.,.82));if(l<R){of-=q/R*(1.-l/R*.4)*.055;gl=max(gl,smoothstep(R,R*.5,l));}}
      c=clamp(v+of,0.,1.);float bl=smoothstep(.016,.008,abs(an-sw*.95))*step(length(d),1.35)*step(.28,length(d));if(bl>0.){o=vec4(mix(texture(uA,v).rgb,vec3(.004),bl*.92),1.);return;}}}
  float z=depth(c);vec2 n=c*2.-1.;vec3 P=uEye+uCam*vec3(n*uTan,-1.)*z;vec3 L=P-uCarP;float f=dot(L,uCarF),s=dot(L,vec3(-uCarF.z,0.,uCarF.x));bool mine=uFirst>.5?z<2.3:abs(s)<1.12&&abs(f)<2.6&&L.y<1.8&&L.y>.05;
  vec3 col=texture(uA,c).rgb;
  if(!mine&&uTaps>1.){vec4 q=uVP*vec4(P+uShift,1.);vec2 pv=q.w>.1?q.xy/q.w*.5+.5:c;vec2 m=(c-pv);float l=length(m);m*=min(1.,.045/max(l,1e-5));if(l>.0012){float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;float w=1.;for(float i=0.;i<uTaps;i++){vec2 k=c+m*((i+.5+j)/uTaps-.5);float zz=depth(k);vec3 PP=uEye+uCam*vec3((k*2.-1.)*uTan,-1.)*zz-uCarP;float ff=dot(PP,uCarF),ss=dot(PP,vec3(-uCarF.z,0.,uCarF.x));bool mm=uFirst>.5?zz<2.3:abs(ss)<1.12&&abs(ff)<2.6&&PP.y<1.8&&PP.y>.05;if(mm||any(greaterThan(abs(k-.5),vec2(.5))))continue;col+=min(texture(uA,k).rgb,vec3(12.));w++;}col/=w;}}
  col+=gl*.03;float lum=dot(col,vec3(.3,.55,.15));col=mix(vec3(lum),col,mix(.96,1.06,uTheme));col*=uGrade;o=vec4(col,1.);
}`;
  window.DriveShaders = { S, quadV, ZONE };
})();
