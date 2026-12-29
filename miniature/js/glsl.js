// 미니어처의 셰이더. 재질 번호는 kit.js 의 M 과 같습니다. 모든 계산은 원판에 붙은 좌표(미터)에서 합니다.
window.MiniGL = (() => {
  'use strict';
  const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;precision highp sampler2DShadow;
`;
  const VAR = (d) => `${d} vec3 vP,vN;${d} vec2 vU;flat ${d} vec3 vC;flat ${d} vec4 vM;`;
  const S = {};
  S.full = HEAD + `out vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,1.,1.);}`;
  // 한 덩어리로 놓인 것
  S.mesh = HEAD + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aU;layout(location=3)in vec4 aC;layout(location=4)in vec4 aM;uniform mat4 uVP;uniform float uClip;${VAR('out')}
void main(){vP=aP;vN=aN;vU=aU;vC=aC.rgb*aC.rgb;vM=floor(aM*255.+.5);gl_Position=uVP*vec4(aP,1.);if(uClip>.5&&aP.y<-3.6)gl_Position=vec4(2.,2.,2.,0.);}`;
  // 여럿 놓는 것: 나무 1, 사람 2, 차 3. 흰 칠은 저마다의 빛깔로 바뀝니다
  S.inst = HEAD + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aU;layout(location=3)in vec4 aC;layout(location=4)in vec4 aM;layout(location=5)in vec4 iA;layout(location=6)in vec4 iB;uniform mat4 uVP;uniform float uClip,uT,uWind;uniform int uSort;${VAR('out')}
vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}
void main(){float s=sin(iA.w),c=cos(iA.w);vec3 l=aP*vec3(iB.x,iB.y,iB.x);if(uSort==1){float w=max(l.y-1.2,0.)*.012*uWind;l.x+=sin(uT*1.3+iA.x*.21+iA.z*.13)*w;l.z+=cos(uT*1.1+iA.z*.17)*w;}
  vP=iA.xyz+vec3(l.x*c+l.z*s,l.y,-l.x*s+l.z*c);vN=vec3(aN.x*c+aN.z*s,aN.y,-aN.x*s+aN.z*c);vU=aU;vC=aC.rgb*aC.rgb;vM=floor(aM*255.+.5);float t=iB.z,k=iB.w;
  if(aC.r>.99&&aC.g>.99){if(uSort==1){vec3 a=k<.5?mix(vec3(.020,.060,.026),vec3(.040,.085,.034),t):k<1.5?mix(vec3(.050,.115,.022),vec3(.130,.165,.030),t):mix(vec3(.42,.27,.022),vec3(.24,.23,.03),t*t);if(k>.5&&k<1.5&&t>.86)a=mix(vec3(.34,.12,.022),vec3(.40,.21,.03),fract(t*37.));vC=a;}
    else if(uSort==2){float g=fract(t*13.7);vC=g<.45?vec3(1.,.95,.88)*mix(.02,.62,pow(fract(t*71.),1.5)):mix(vec3(.30),hue(fract(t*7.3)),.55)*mix(.08,.42,fract(t*31.));}
    else{vC=k>.5?(t<.55?vec3(.03,.16,.42):t<.85?vec3(.06,.33,.12):vec3(.5,.05,.04)):t<.30?vec3(.72):t<.48?vec3(.02):t<.64?vec3(.34,.35,.37):t<.78?vec3(.13,.14,.16):t<.88?vec3(.78,.25,.02):t<.94?vec3(.03,.08,.28):vec3(.42,.025,.02);}}
  gl_Position=uVP*vec4(vP,1.);if(uClip>.5&&vP.y<-3.6)gl_Position=vec4(2.,2.,2.,0.);}`;
  S.none = HEAD + `void main(){}`;

  // 하늘빛이 얼마나 드는지: 위에서 찍은 높이 그림을 따라 둘레를 훑어 층마다 구워 둡니다
  S.sky = HEAD + `in vec2 q;out vec4 o;uniform sampler2D uTop;uniform float uY,uSpan;float H(vec2 p){return texture(uTop,p/uSpan+.5).r;}
void main(){vec2 p=(q-.5)*uSpan;if(H(p)>uY+.6){vec2 b=p;float m=1e4;for(int i=0;i<8;i++){float a=float(i)*.7854;vec2 e=p+vec2(cos(a),sin(a))*6.5;float h=H(e);if(h<m){m=h;b=e;}}p=b;}
  float v=0.;vec2 d=vec2(0);for(int i=0;i<14;i++){float a=(float(i)+.5)*.4488;vec2 e=vec2(cos(a),sin(a));float t=0.;float r=2.6;for(int j=0;j<7;j++){t=max(t,(H(p+e*r)-uY)/r);r*=1.75;}float s=1./(1.+t*t);v+=s;d+=e*s;}o=vec4(d/v*.5+.5,v/14.,1.);}`;
  S.top = HEAD + `in vec3 vP;in vec3 vN;in vec2 vU;flat in vec3 vC;flat in vec4 vM;out vec4 o;void main(){o=vec4(vP.y,0.,0.,1.);}`;

  const LIT = `uniform vec3 uEye,uSunD,uSunC,uUp,uDn,uBg,uBg2;uniform float uLamp,uT,uSpan,uFrame,uHaze;uniform vec3 uOn;uniform mat4 uSM;uniform sampler2DShadow uShadow;uniform sampler3D uSky;uniform sampler2D uMap,uGlow,uNoise,uText;uniform float uTexel;
float hs(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float hs3(vec3 p){return hs(p.xy+p.z*17.31);}
float shadow(vec3 p,vec3 n){p+=n*uTexel*1.4;vec4 h=uSM*vec4(p,1.);vec3 c=h.xyz*.5+.5;if(any(lessThan(c,vec3(0)))||any(greaterThan(c,vec3(1))))return 1.;c.z-=.00025;float s=0.,a=fract(sin(dot(gl_FragCoord.xy+uFrame*7.13,vec2(12.9898,78.233)))*43758.5)*6.283;vec2 z=1.15/vec2(textureSize(uShadow,0));for(int i=0;i<7;i++){float r=sqrt((float(i)+.5)/7.),b=a+float(i)*2.39996;s+=texture(uShadow,vec3(c.xy+vec2(cos(b),sin(b))*r*z*1.7,c.z));}return s/7.;}
vec3 env(vec3 r){float u=clamp(r.y,0.,1.);vec3 c=mix(uBg*1.12,uUp*.95,pow(u,.55));c+=uSunC*(pow(max(dot(r,uSunD),0.),900.)*9.+pow(max(dot(r,uSunD),0.),14.)*.045);return r.y<0.?mix(c,uDn*.6,min(-r.y*5.,1.)):c;}
vec4 sky(vec3 p,vec3 n){vec3 e=p+n*3.4;vec4 t=texture(uSky,vec3(e.xz/uSpan+.5,sqrt(clamp(e.y/280.,0.,1.))));return vec4(t.xy*2.-1.,t.z,1.);}
// 거리의 불빛은 땅에 그린 그림을 높이에 따라 번지게 해서 읽습니다
vec3 street(vec3 p,vec3 n){float g=max(p.y,0.);float l=2.6+log2(1.+g*.35);vec2 u=(p.xz+n.xz*(6.+g*.4))/uSpan+.5;vec3 c=textureLod(uGlow,u,l).rgb*.65+textureLod(uGlow,u,l+2.).rgb*.6;return c*exp(-g/26.)*(n.y<-.2?1.5:1.);}
`;
  const BX = `float bx(float x,float a,float b,float w){w=max(w,.0001);return clamp((min(x+w*.5,b)-max(x-w*.5,a))/w,0.,1.);}
float bar(float x,float w,float f){float d=abs(fract(x-.5)-.5);return 1.-smoothstep(w-f,w+f,d);}
`;
  S.lit = HEAD + VAR('in') + `out vec4 o;` + LIT + BX + `uniform float uTrain;uniform int uPass;
void main(){vec3 N=normalize(vN),V=vP-uEye;float D=length(V);V/=D;int k=int(vM.x);if(uPass==1&&k==4&&vP.y<-2.6)discard;vec3 b=vC,e=vec3(0);float rough=1.,spec=.04,ao=1.,sd=vM.y/255.,thin=0.;vec2 u=vU,fu=fwidth(u)+1e-5;vec4 n1=texture(uNoise,vP.xz*.013+vP.y*.021),n2=texture(uNoise,vP.xz*.11+vP.yx*.07);
  if(k==1){ // 창이 뚫린 벽: 0 살림집, 1 상가, 2 아파트, 3 사무실
    int st=int(vM.z);float lit=vM.w/255.;vec2 c=st==0?vec2(3.3,3.1):st==1?vec2(3.6,3.1):st==2?vec2(3.55,2.85):vec2(3.,3.7);vec2 g=u/c,id=floor(g),f=fract(g),w=fu/c;vec4 r=st==0?vec4(.24,.76,.30,.78):st==1?vec4(.10,.90,.28,.82):st==2?vec4(.05,.95,.20,.86):vec4(.16,.84,.20,.84);
    float far=smoothstep(.55,1.3,max(w.x,w.y)),mk=bx(f.x,r.x,r.y,w.x)*bx(f.y,r.z,r.w,w.y);if(st==0&&hs(id+sd*91.)<.22)mk=0.;if(u.y<.2)mk=0.;mk=mix(mk,(r.y-r.x)*(r.w-r.z)*.9,far);
    b*=.86+.28*n2.a;if(st<2&&sd<.7&&st==0)b*=.90+.14*step(.5,fract(u.y*6.))*(1.-smoothstep(.2,.8,fu.y*6.));b*=1.-.10*smoothstep(4.,0.,u.y);if(st==2){float ba=bx(f.y,.0,.13,w.y);b=mix(b,b*1.08,ba);b*=1.-.35*bx(f.y,.86,1.,w.y)*(1.-far);}if(st==3)b*=1.-.10*bx(f.x,.0,.08,w.x);
    // 창틀이 위쪽과 해가 드는 쪽으로 드리운 그늘
    float sh=bx(f.y,r.w-.12,r.w,w.y)*mk;vec3 gl=mix(vec3(.035,.045,.055),vec3(.09,.10,.11),hs(id+sd*7.));vec3 R=reflect(V,N);float F=.05+.6*pow(1.-max(dot(-V,N),0.),4.);
    float room=hs(id+floor(sd*255.)*3.7),on=st==0||st==2?uOn.x:st==1?uOn.y:uOn.z;if(st==1&&u.y<3.4)on=max(on,uOn.y*1.3);float L=smoothstep(on*1.02,on*1.02-.06,room)*uLamp;L=mix(L,on*uLamp*.9,far);vec3 warm=mix(vec3(1.,.50,.18),vec3(1.,.76,.48),hs(id*1.7+sd));if(st==3)warm=mix(warm,vec3(.86,.93,1.),.55);if(hs(id*2.3+sd)>.93)warm=vec3(.55,.70,1.);
    float in1=.55+.75*hs(id+9.)*(.6+.8*f.y);e=warm*L*mk*in1*(st==1&&u.y<3.4?1.25:.82);b=mix(b,gl,mk);b*=1.-.4*sh;spec=mix(.03,F,mk);rough=mix(1.,.12,mk);}
  else if(k==2){ // 유리 벽
    int st=int(vM.z);vec2 c=st==0?vec2(1.6,4.):st==1?vec2(3.2,4.):vec2(2.2,3.6);vec2 g=u/c,id=floor(g),f=fract(g),w=fu/c;float far=smoothstep(.5,1.4,max(w.x*.5,w.y));float mu=max(1.-bx(f.x,.05,.95,w.x),st==1?1.-bx(f.y,.03,.97,w.y):0.),sp=1.-bx(f.y,.0,.80,w.y);mu=mix(mu,.12,far);sp=mix(sp,.2,far);
    vec3 tint=b;b=mix(tint*.13,tint*.45,sp*.6);b=mix(b,tint*.8+.03,mu*.8);float tilt=(hs(id+sd*13.)-.5)*.035*(1.-far);N=normalize(N+vec3(tilt,tilt*.6,-tilt));float room=hs(id+sd*331.),L=smoothstep(uOn.z*1.05,uOn.z*1.05-.05,room)*uLamp*(.35+.65*hs(id+sd*5.));L=mix(L,uOn.z*uLamp*.62,far);e=mix(vec3(1.,.74,.45),vec3(.80,.90,1.),step(.5,hs(vec2(id.y,sd*9.))))*L*(1.-sp)*(1.-mu)*.85;if(st==2)e*=vec3(1.1,.85,.5);float F=.10+.75*pow(1.-max(dot(-V,N),0.),3.);spec=F*(1.-mu*.8);rough=.04;b+=tint*tint*.0;}
  else if(k==3){ // 평평한 옥상: 난간과 방수 칠
    vec2 h=vM.zw*.25,q=h-abs(u);float ed=min(q.x,q.y),w=max(fu.x,fu.y);float p=1.-smoothstep(.38,.38+w,ed);b*=.72+.5*n2.a;b=mix(b,b*.62,smoothstep(.35,.75,n1.g)*.5);b=mix(b,vec3(.42,.41,.39),p*.85);ao*=mix(.62+.38*smoothstep(.3,2.6,ed),1.,p);}
  else if(k==4){ // 땅
    vec2 m=vP.xz/uSpan+.5;b=texture(uMap,m).rgb;b*=b;float hi=smoothstep(6.,13.,vP.y);vec3 so=mix(vec3(.050,.072,.022),vec3(.120,.105,.045),n1.r);so=mix(so,vec3(.30,.285,.26)*(.55+.9*n2.r),smoothstep(.76,.52,N.y+n1.a*.16-.08));if(vM.z<.5&&vM.w<.5)b=mix(b,so,hi);b*=.84+.32*n2.b;if(vM.w>.5){b=vec3(.058,.060,.063)*(.8+.4*n2.a);float x=abs(u.x-floor(vM.w)*0.-11.);float ln=bar(u.x/3.4,.045,fu.x/3.4)*step(.45,fract(u.y/8.));b=mix(b,vec3(.55),ln*.7*(1.-smoothstep(1.,3.,fu.y)));}
    if(vP.y<-1.)b=mix(b,vec3(.10,.095,.075),smoothstep(-1.,-3.,vP.y));vec3 g=textureLod(uGlow,m,1.).rgb;e=b*g*uLamp*2.1*(vM.w>.5?1.:1.-hi);}
  else if(k==5){ // 원판 옆면: 아스팔트, 흙, 돌층
    float d=u.y;vec2 a=vec2(vU.x*.02,vP.y*.11);vec4 s=texture(uNoise,a),s2=texture(uNoise,vec2(vU.x*.006,vP.y*.35));float lay=fract((vP.y+s.r*5.)/6.5);b=mix(vec3(.20,.135,.085),vec3(.36,.27,.19),s2.g);b=mix(b,vec3(.12,.095,.08),smoothstep(.45,.5,lay)*smoothstep(.62,.55,lay));b*=.6+.8*s.a;float pebble=smoothstep(.62,.7,texture(uNoise,vec2(vU.x*.09,vP.y*.13)).r);b=mix(b,vec3(.45,.42,.38),pebble*.5);b=mix(b,vec3(.10,.10,.105),smoothstep(-1.6,-.6,vP.y)*step(vP.y,2.)*.8);}
  else if(k==6){ // 기와
    float c=fract(u.x/.62),w=fu.x/.62,rg=smoothstep(.5,.1,abs(c-.5));rg=mix(rg,.45,smoothstep(.5,1.4,w));float row=fract(u.y/.5);b*=(.42+.95*rg)*(.85+.3*n2.a)*(1.-.22*smoothstep(.75,1.,row)*(1.-smoothstep(.3,1.,fu.y/.5)));spec=.05;rough=.5;}
  else if(k==7){ // 불빛: a 는 세기, b 가 0 이면 밤에만, 1 은 깜빡임, 2 는 늘, 3 은 빛깔이 흐름
    float a=vM.z/25.;int m=int(vM.w);float on=m==0?uLamp:m==1?uLamp*(.35+.65*smoothstep(.2,.9,sin(uT*2.1+sd*30.))):m==2?1.:uLamp;if(m==3)b=mix(vec3(.25,.55,1.),vec3(1.,.35,.75),.5+.5*sin(uT*.35+sd*20.+vP.y*.02));e=b*a*on;b*=.6;}
  else if(k==8){ // 간판
    vec2 cell=vec2(mod(vM.z,8.),floor(vM.z/8.)),t=(cell+clamp(u,.01,.99))/vec2(8.,12.);float a=texture(uText,t).r;vec3 c=b;if(vM.w>.5){b=c;o=vec4(0);if(a<.5)discard;}else{float neon=step(.45,sd),br=.75+.25*step(.12,fract(sin(floor(uT*1.7)+sd*90.)*43.));float wh=step(.7,min(c.r,min(c.g,c.b)));vec3 bd=neon>.5?vec3(.03,.03,.035):c*.62,tx=mix(vec3(.9),vec3(.32,.03,.02),wh);b=mix(bd,neon>.5?c*.7:tx,a);e=(neon>.5?c*a*1.9*br:mix(c*.34,tx,a))*uLamp*uOn.y*1.1;}}
  else if(k==9){float r=texture(uNoise,vP.xy*.06+vP.z*.03).a;b*=.5+r;}
  else if(k==11){spec=.45;rough=.3;b*=.6;}
  else if(k==12){ // 단청
    if(sd>.4&&sd<.6){float x=fract((abs(N.x)>.5?vP.z:vP.x)/1.15),y=fract(vP.y/.55),far=smoothstep(.3,.9,fwidth(vP.x)+fwidth(vP.z));vec3 c=x<.5?vec3(.045,.23,.17):vec3(.06,.13,.30);c=mix(c,vec3(.62,.12,.07),step(abs(x-.5),.09)+step(.86,x));c=mix(c,vec3(.75,.62,.36),step(.8,y)*.7);b=mix(c,vec3(.10,.17,.135),far);}else if(sd>.6){float x=fract((abs(N.x)>.5?vP.z:vP.x)/1.5),y=u.y;float mu=max(bar(x*4.,.10,fwidth(x)*4.),bar(y*2.4,.10,fwidth(y)*2.4));b=mix(vec3(.38,.30,.20),vec3(.16,.045,.03),clamp(mu+step(y,.9),0.,1.));e=vec3(1.,.62,.28)*uLamp*.34*(1.-mu)*step(.9,y);}b*=.85+.3*n2.a;}
  else if(k==13){ // 다듬은 돌
    vec2 q=abs(N.y)>.7?vP.xz:vec2(abs(N.x)>abs(N.z)?vP.z:vP.x,vP.y);vec2 z=abs(N.y)>.7?vec2(1.5,1.05):vec2(1.7,.8);float ro=floor(q.y/z.y);vec2 g=vec2(q.x/z.x+hs(vec2(ro,3.))*.7,q.y/z.y),fw=fwidth(g);float j=max(bar(g.x,.035,fw.x),bar(g.y,.045,fw.y))*(1.-smoothstep(.25,.8,max(fw.x,fw.y)));b*=(.80+.36*hs(floor(g)+7.))*(.86+.28*n2.a);b*=1.-.45*j;}
  else if(k==14){ // 천막: 안에 켜진 불이 비칩니다
    b*=.85+.3*n2.a;thin=.5;e=b*uLamp*uOn.y*(.25+.6*smoothstep(3.6,0.,abs(u.y-2.)))*vec3(1.2,.95,.7);}
  else if(k==15){vec2 g=u*vec2(26.,18.);vec3 c=.5+.5*cos(6.283*(vec3(.0,.33,.67)+u.x*.5+sin(u.y*4.+uT*.4)*.25+uT*.05+sd));float r=smoothstep(.34,.30,length(u-vec2(.5+.28*sin(uT*.5),.5+.18*cos(uT*.37))));c=mix(c,vec3(1.,.95,.85)-c*.7,r);b=vec3(.02);e=c*mix(.55,1.55,uLamp)*(.8+.2*step(.2,fract(g.y)));}
  else if(k==16){b*=.65+.75*n2.a;b*=.9+.2*step(.5,fract(u.x*.16));vec3 g=textureLod(uGlow,vP.xz/uSpan+.5,2.).rgb;e=b*g*uLamp*1.4;}
  else if(k==17){ // 굳은 물의 단면
    float d=clamp((-3.-vP.y)/9.,0.,1.);b=mix(vec3(.045,.30,.33),vec3(.01,.085,.12),d);e=b*(uUp*.30+uSunC*.05)*(1.-d*.5)+vec3(.02,.10,.12)*uLamp*.35;spec=.08;rough=.08;b*=.7;}
  else if(k==18){float r=texture(uNoise,vec2(vU.x*.004,vP.y*.22+vU.x*.0007)).a,g=fract(r*9.+vP.y*.5);b*=.55+.75*r+.18*g;spec=.05;rough=.35;}
  else if(k==10){b*=.55+.9*n2.a;ao=.55+.45*smoothstep(-.6,.7,N.y);thin=.35;}
  else b*=.88+.24*n2.a;
  vec4 S=sky(vP,N);float vis=S.z*sqrt(S.z)*ao;vec3 bent=normalize(vec3(S.x,.75,S.y));float up=dot(N,bent)*.5+.5;vec3 amb=mix(uDn,uUp,up)*vis;float sh=shadow(vP,N),nl=max(dot(N,uSunD),0.);if(thin>0.)nl=mix(nl,max(dot(N,uSunD)*.5+.5,0.)*.8,thin);vec3 c=b*(amb+uSunC*nl*sh);
  if(k!=4&&k!=16&&k!=7&&k!=5&&k!=18)c+=b*street(vP,N)*uLamp*1.05;c+=e;
  if(spec>.03){vec3 R=reflect(V,N);vec3 rf=env(R)*mix(.35,1.,S.z);if(uLamp>.01)rf+=street(vP+R*12.,vec3(0,1,0))*uLamp*.5*step(R.y,.3);c+=rf*spec*(1.-rough*.7);c+=uSunC*sh*spec*pow(max(dot(R,uSunD),0.),mix(400.,20.,rough))*3.*(1.-rough*.5);}
  c=mix(c,uBg*.9,(1.-exp(-D*uHaze))*.9);o=vec4(c,1.);}`;

  // 강: 뒤집어 찍은 그림을 물결로 흔들어 비춥니다
  S.waterV = HEAD + `uniform mat4 uVP;uniform float uR,uY;out vec3 vP;void main(){float a=float(gl_VertexID/3*2+(gl_VertexID%3==2?2:0))*3.14159265/64.;vec2 p=gl_VertexID%3==0?vec2(0):vec2(sin(a),cos(a))*uR;vP=vec3(p.x,uY,p.y);gl_Position=uVP*vec4(vP,1.);}`;
  S.waterF = HEAD + `in vec3 vP;out vec4 o;` + LIT + `uniform sampler2D uRef;uniform vec2 uRes;uniform float uMirror,uCalm;
void main(){vec3 V=vP-uEye;float D=length(V);V/=D;vec2 w=vP.xz;vec4 a=texture(uNoise,w/47.+vec2(uT*.010,uT*.004)),b=texture(uNoise,w/17.-vec2(uT*.017,uT*.011)),d=texture(uNoise,w/5.3+vec2(-uT*.03,uT*.021));float nr=smoothstep(420.,30.,D);vec2 s=(a.rg-.5)*.05+(b.rg-.5)*.08+(d.rg-.5)*.12*nr;vec3 N=normalize(vec3(s.x,1.,s.y)*vec3(uCalm,1.,uCalm));float F=.03+.97*pow(1.-max(dot(-V,N),0.),5.);vec3 R=reflect(V,N);R.y=abs(R.y);
  vec3 r=min(env(R),vec3(1.5));if(uMirror>.5){vec2 q=gl_FragCoord.xy/uRes+vec2(s.x,s.y*1.6)*min(60./D+.012,.5);vec4 m=texture(uRef,q);r=r*(1.-m.a)+m.rgb;}
  float sh=shadow(vP,vec3(0,1,0));vec4 S=sky(vP,vec3(0,1,0));vec3 deep=mix(vec3(.010,.082,.100),vec3(.016,.112,.126),smoothstep(.25,.8,a.a));vec3 c=deep*(uUp*S.z+uSunC*max(uSunD.y,0.)*sh*.9);c+=deep*street(vP,vec3(0,1,0))*uLamp;c=mix(c,r,min(F*1.15+.05,1.));c+=uSunC*sh*pow(max(dot(R,uSunD),0.),240.)*.9;c=mix(c,uBg*.9,(1.-exp(-D*uHaze))*.9);o=vec4(c,1.);}`;

  // 바탕: 눈금이 새겨진 바닥과, 끝없이 이어지는 벽, 그 위의 큰 글자
  S.backV = HEAD + `out vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,.99999,1.);}`;
  // 글자는 textureGrad 로 읽습니다. if 안에서 그냥 읽으면 네모 테두리의 점이 엉뚱하게 흐린 단계를 집어 가는 선이 생깁니다.
  S.backF = HEAD + `in vec2 q;out vec4 o;` + LIT + BX + `uniform mat4 uInv,uVP;uniform float uFloor,uRim,uHour,uDial,uTitle,uWide;uniform vec4 uBox;uniform vec3 uInk,uWord,uHot;uniform sampler2D uName;uniform vec4 uSpots[2];
void main(){gl_FragDepth=.99999;vec4 a=uInv*vec4(q*2.-1.,-1.,1.),z=uInv*vec4(q*2.-1.,1.,1.);vec3 d=normalize(z.xyz/z.w-a.xyz/a.w);vec3 c=uBg*mix(1.10,.86,smoothstep(.2,1.05,length((q-vec2(.42,.62))*vec2(1.1,1.))));
  if(uDial<.999){vec3 y=mix(uBg*1.05,uUp*1.05,smoothstep(-.02,.5,d.y));y+=uSunC*(pow(max(dot(d,uSunD),0.),24.)*.12+pow(max(dot(d,uSunD),0.),1500.)*3.);c=mix(y,c,uDial);}
  if(d.y<-.0001){float s=(uFloor-uEye.y)/d.y;vec3 p=uEye+d*s;float r=length(p.xz),k=exp(-max(r-uRim*1.12,0.)/(uRim*.34));
    float sh=mix(shadow(p,vec3(0,1,0)),1.,smoothstep(uRim*1.12,uRim*1.7,r)),ct=smoothstep(uRim*.90,uRim*1.30,r);vec3 f=uBg2*(mix(.52,1.,sh)*mix(.42,1.,ct));f+=uLamp*vec3(1.,.55,.25)*.05*exp(-(r-uRim)/60.);
    if(uDial>.001){float g=atan(p.x,p.z)/6.2831853*24.+15.;float w=fwidth(r)+.001,an=fract(g/24.)*24.,arc=r*.2618;float m=abs(fract(an+.5)-.5)*arc,qm=abs(fract(an*4.+.5)-.5)*arc*.25;float ln=0.;float r0=uRim+16.;ln=max(ln,(1.-smoothstep(.8,.8+w,m))*bx(r,r0,r0+20.,w));ln=max(ln,(1.-smoothstep(.45,.45+w,qm))*bx(r,r0,r0+9.,w)*.75);ln=max(ln,(1.-smoothstep(.45,.45+w,abs(r-r0)))*.7);
      float id=mod(floor(an+.5),24.);vec2 lp=vec2((an-floor(an+.5))*arc,r-(r0+44.));vec2 t=vec2(lp.x/64.,lp.y/32.)+.5,tx=dFdx(t)/vec2(8.,12.),ty=dFdy(t)/vec2(8.,12.);if(t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.)ln=max(ln,textureGrad(uText,(vec2(mod(id,8.),5.+floor(id/8.))+t)/vec2(8.,12.),tx,ty).r);
      float df=abs(mod(an-uHour+12.,24.)-12.);f=mix(f,mix(uInk,uHot,smoothstep(.55,.0,df)*.0),ln*.82);for(int i=0;i<8;i++){float h=i<4?uSpots[0][i]:uSpots[1][i-4];if(h<0.)continue;vec2 e=vec2((mod(an-h+12.,24.)-12.)*arc,r-(r0+20.));f=mix(f,uHot,1.-smoothstep(3.4,3.4+w,length(e)));}}
    c=mix(c,f,k*uDial);vec4 h=uVP*vec4(p,1.);if(k*uDial>.02&&r<uRim+90.)gl_FragDepth=min(h.z/h.w*.5+.5,.99999);}
  if(uTitle>.001){vec2 t=(q-uBox.xy)/uBox.zw,m=vec2(1.,-1.)/uBox.zw,tx=dFdx(q)*m,ty=dFdy(q)*m;if(t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.){float w=textureGrad(uName,vec2(t.x,1.-t.y),tx,ty).r;c=mix(c,uWord,w*uTitle*mix(.62,1.,smoothstep(.0,.6,t.y)));if(w>.02)gl_FragDepth=.99999;}}
  o=vec4(c,1.);}`;

  // 분수의 물줄기와 빛의 막: 빛을 더하기만 합니다
  S.jetV = HEAD + `layout(location=0)in vec3 aP;layout(location=2)in vec2 aU;layout(location=4)in vec4 aM;uniform mat4 uVP;out vec3 vP;out vec2 vU;flat out vec4 vM;void main(){vP=aP;vU=aU;vM=floor(aM*255.+.5);gl_Position=uVP*vec4(aP,1.);}`;
  S.jetF = HEAD + `in vec3 vP;in vec2 vU;flat in vec4 vM;out vec4 o;uniform sampler2D uNoise;uniform float uT,uLamp,uJet;uniform vec3 uUp,uSunC,uEye;vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}
void main(){float side=sign(vP.x-230.),edge=230.-side*11.;if((uEye.x-230.)*side<0.&&mix(uEye.y,vP.y,(edge-uEye.x)/(vP.x-uEye.x))<7.5)discard; // 다리 아래로 비치는 반대편 물줄기는 뺍니다
  float t=vU.y;float n=texture(uNoise,vec2(vU.x*.11,t*.30-uT*.55)).a*.6+texture(uNoise,vec2(vU.x*.43,t*.8-uT*1.2)).r*.5;float st=.55+.45*sin(vU.x*5.2);float a=smoothstep(.30,.75,n)*mix(1.,.35,t)*smoothstep(0.,.04,t)*smoothstep(1.,.72,t)*st*uJet;vec3 c=mix(vec3(.75,.85,.9)*(uUp*.5+uSunC*.12),mix(hue(vU.x*.0065+uT*.045),vec3(1.),.10)*1.35,uLamp);o=vec4(c*a,min(a*1.15,.92));}`;

  /* ---- 마무리 ---- */
  S.blur = HEAD + `in vec2 q;out vec4 o;uniform sampler2D uC,uZ;uniform vec2 uRes;uniform vec4 uLens;uniform float uFrame;float dz(vec2 u){float z=texture(uZ,u).r*2.-1.;return 2.*uLens.z*uLens.w/(uLens.w+uLens.z-z*(uLens.w-uLens.z));}bool far(float z){return z>uLens.w*.9;}float coc(float z){return far(z)?1.:clamp(uLens.y*(1./uLens.x-1./z)*uLens.x,-1.,1.);}float hit(float r,float k){return smoothstep(r-.12,r+.02,abs(k));}
// 뒤의 벽과 글자는 늘 또렷합니다(sky). 그 앞의 흐린 건물이 번져 나온 만큼만 덮어서, 건물 둘레가 칼로 자른 듯 남지 않게 합니다
void main(){vec3 c=texture(uC,q).rgb;float z=dz(q);bool sky=far(z);float R=uRes.y*.016;if(uLens.y<.001){o=vec4(c,1.);return;}
  if(sky){float any=0.;for(int i=0;i<8;i++){float t=float(i)*2.39996;any+=far(dz(q+vec2(cos(t),sin(t))*(i%2==0?1.:.5)*R/uRes))?0.:1.;}if(any<.5){o=vec4(c,1.);return;}}
  float m=sky?0.:coc(z),w=1.,big=0.,near=0.;vec3 s=c;float a=fract(sin(dot(gl_FragCoord.xy+uFrame*3.7,vec2(12.98,78.23)))*43758.5)*6.283;
  for(int i=0;i<30;i++){float r=sqrt((float(i)+.5)/30.),t=a+float(i)*2.39996;vec2 u=q+vec2(cos(t),sin(t))*r*R/uRes;float zz=dz(u),k=coc(zz);bool b=far(zz);if(sky&&b)continue;
    float g=hit(r,k>0.&&zz>=z?min(k,max(m,0.)+.02):k);vec3 x=texture(uC,u).rgb;float l=g*(1.+min(dot(x,vec3(.33)),6.)*.12);s+=x*l;w+=l;near+=g;big=max(big,g*abs(k));}
  if(sky){float rest=max(big*big*30.-near,0.);s+=c*rest;w+=rest;}
  o=vec4(s/w,1.);}`;
  S.keep = HEAD + `in vec2 q;out vec4 o;uniform sampler2D uC;uniform float uA;void main(){vec3 c=texture(uC,q).rgb;if(!(dot(c,c)<1e9))c=vec3(0);o=vec4(min(c,vec3(40.)),uA);}`;
  S.down = HEAD + `in vec2 q;out vec4 o;uniform sampler2D uC;uniform float uFirst;void main(){vec2 p=1./vec2(textureSize(uC,0));vec3 s=vec3(0);for(int i=0;i<4;i++){vec2 e=vec2(i%2==0?-1.:1.,i<2?-1.:1.);vec3 c=texture(uC,q+e*p).rgb;if(uFirst>.5){float l=max(c.r,max(c.g,c.b));c*=max(l-1.,0.)/max(l,.001);c=min(c,vec3(9.));}s+=c;}o=vec4(s*.25,1.);}`;
  S.up = HEAD + `in vec2 q;out vec4 o;uniform sampler2D uC;void main(){vec2 p=1./vec2(textureSize(uC,0));vec3 s=texture(uC,q).rgb*4.;for(int i=0;i<4;i++){vec2 e=vec2(i%2==0?-1.:1.,i<2?-1.:1.);s+=texture(uC,q+e*p).rgb*2.;s+=texture(uC,q+vec2(i<2?e.x:0.,i<2?0.:e.x)*p*1.5).rgb;}o=vec4(s/16.,1.);}`;
  S.last = HEAD + `in vec2 q;out vec4 o;uniform sampler2D uC,uB;uniform float uGlowK,uExpo,uDim,uRush;uniform vec2 uRes;vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec3 c=texture(uC,q).rgb;if(uRush>.002){float a=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);for(int i=0;i<11;i++)c+=texture(uC,q+(vec2(.5,.48)-q)*uRush*(float(i)+a)/11.).rgb;c/=12.;}c+=texture(uB,q).rgb*uGlowK;c*=uExpo;c=aces(c*.78);float lu=dot(c,vec3(.21,.72,.07));c=mix(vec3(lu),c,1.12);c=pow(clamp(c,0.,1.),vec3(1./2.2));vec2 v=q-.5;c*=1.-dot(v,v)*uDim;float g=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);o=vec4(c+(g-.5)/200.,1.);}`;
  return S;
})();
