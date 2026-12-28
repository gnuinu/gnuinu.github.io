// 바닷속의 셰이더: 물결이 모은 빛 그물, 물속 빛줄기, 산호와 바닥, 해초, 물고기, 고래, 해파리.
(() => {
  'use strict';
  const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp sampler2DShadow;\n';
  const S = {}, WAVES = 18;

  /* ---- 함께 쓰는 값과 함수 ---- */
  // uL 물속 햇빛 방향(위쪽), uLC 햇빛, uUp 위에서 오는 빛, uDn 아래에서 오는 빛, uAbs 깊이에 따라 사라지는 빛, uFog 거리에 따라 흐려지는 정도
  const COMMON = `
uniform vec3 uEye,uL,uLC,uUp,uDn,uAbs,uFog,uDeep,uMid,uTop,uGlow;uniform float uT,uSurf,uTile,uCauK,uGlowN;uniform sampler2D uCau;uniform sampler3D uN;
vec4 n3(vec3 p){p/=32.;return textureLod(uN,p,0.);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(uN,(i+f+.5)/32.,0.).r;}
vec4 vn4(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return textureLod(uN,(i+f+.5)/32.,0.);}
float fbm(vec3 p){return vn(p)*.52+vn(p*2.03+7.1)*.27+vn(p*4.1+3.7)*.14+vn(p*8.3+1.9)*.07;}
// 물 자체의 빛깔: 위는 밝고 아래는 어둡고, 해 쪽은 환합니다
vec3 water(vec3 d){float y=d.y;vec3 c=mix(uDeep,uMid,smoothstep(-.75,.12,y));c=mix(c,uTop,smoothstep(.02,.95,y)*.9);float s=max(dot(d,uL),0.);return c+uGlow*(pow(s,4.)*.10+pow(s,14.)*.17+pow(s,70.)*.22);}
vec3 veil(vec3 c,vec3 d,float t){vec3 f=exp(-uFog*t);return c*f+water(d)*(1.-exp(-dot(uFog,vec3(.18,.36,.46))*1.15*t));}
float net(vec3 p);
float caustic(vec3 p,float soft){float d=max(uSurf-p.y,0.);vec2 q=p.xz+uL.xz/uL.y*d;float a=textureLod(uCau,q/uTile,soft).r,b=textureLod(uCau,q.yx/(uTile*1.63)+.37,soft+.6).r;return mix(a,sqrt(a*b)*1.08,.4);}
float net(vec3 p){float c=caustic(p,.3);return .30+c*c*.62;}
`;
  const SHADOW = `
uniform sampler2DShadow uSh;uniform mat4 uSVP;uniform float uShK;
float shade(vec3 p,vec3 n){if(uShK<.01)return 1.;vec4 q=uSVP*vec4(p+n*.035,1.);vec3 s=q.xyz*.5+.5;if(s.x<.002||s.x>.998||s.y<.002||s.y>.998||s.z>.999)return 1.;float v=0.;const float e=1.1/2048.;s.z-=.0009;
 v+=texture(uSh,s+vec3(-e,-e,0));v+=texture(uSh,s+vec3(e,-e,0));v+=texture(uSh,s+vec3(-e,e,0));v+=texture(uSh,s+vec3(e,e,0));v+=texture(uSh,s);v*=.2;vec2 w=smoothstep(vec2(.5),vec2(.44),abs(s.xy-.5));return mix(1.,v,w.x*w.y*uShK);}
// 물속에서 물체가 받는 빛
vec3 lit(vec3 p,vec3 n,vec3 alb,float ao,float wrap,float sh){
 vec3 tr=exp(-uAbs*max(uSurf-p.y,0.));float nl=dot(n,uL),d=max((nl+wrap)/(1.+wrap),0.);
 vec3 sun=uLC*tr*d*sh*mix(1.,net(p),uCauK*smoothstep(-.1,.4,nl+wrap*.4));vec3 amb=mix(uDn,uUp,n.y*.5+.5)*mix(tr,vec3(1),.35)*ao;
 return alb*(sun+amb);}
`;
  S.quadV = HEAD + `out vec2 v;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);v=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;

  /* ---- 물결 ---- 되풀이되는 한 칸 안에서 파동 여러 개를 더합니다. uW = (kx, kz, 높이, 빠르기) */
  const WAVE = `uniform vec4 uW[${WAVES}];uniform float uT;
vec3 wave(vec2 q){vec3 o=vec3(0);for(int i=0;i<${WAVES};i++){vec4 w=uW[i];float a=dot(w.xy,q)-w.w*uT+float(i)*1.7;o+=vec3(w.xy*cos(a),sin(a))*w.z;}return o;}`;
  // 빛 그물: 촘촘한 그물을 물결이 꺾은 자리로 옮기고, 좁아진 만큼 밝게 더합니다
  S.cauV = HEAD + WAVE + `uniform int uGrid;uniform float uTile,uFocus;out float j;void main(){int n=uGrid,q=gl_VertexID/6,c=gl_VertexID%6;ivec2 g=ivec2(q%n,q/n)+ivec2(c==1||c==3||c==4,c==2||c==4||c==5);vec2 p=(vec2(g)/float(n)*1.3-.15)*uTile;vec2 b=p;vec3 m=vec3(0);for(int i=0;i<${WAVES};i++){vec4 w=uW[i];float f=dot(w.xy,p)-w.w*uT+float(i)*1.7,s=sin(f)*w.z*uFocus;b-=w.xy*cos(f)*w.z*uFocus;m+=vec3(w.x*w.x,w.y*w.y,w.x*w.y)*s;}j=(1.+m.x)*(1.+m.y)-m.z*m.z;gl_Position=vec4(b/uTile*2.-1.,0.,1.);}`;
  S.cauF = HEAD + `in float j;out vec4 o;void main(){o=vec4(min(1./max(abs(j),.05),9.));}`;

  /* ---- 배경: 수면을 아래에서 올려다본 모습 ---- */
  S.backF = HEAD + COMMON.replace('uniform float uT,', 'uniform float ') + WAVE + `in vec2 v;out vec4 o;uniform mat3 uCam;uniform vec2 uTan;uniform vec3 uSunA,uZen,uHor,uSunS;uniform float uRough,uCanopy;
void main(){vec3 d=normalize(uCam*vec3((v*2.-1.)*uTan,-1.));vec3 c=water(d);float far=400.;
 if(d.y>.004){float t=(uSurf-uEye.y)/d.y;vec2 q=uEye.xz+d.xz*t;far=min(t,400.);if(t<140.){vec3 w=wave(q)+vec3(wave(q.yx*.31+3.).yx*1.2,0.);w.xy+=(vec2(vn(vec3(q*2.3,uT*.5)),vn(vec3(q*2.3+9.,uT*.5+4.)))-.5)*.16+(vec2(vn(vec3(q*6.1,uT*.9)),vn(vec3(q*6.1+5.,uT*.9+2.)))-.5)*.08;w.xy*=uRough*smoothstep(140.,20.,t);vec3 n=normalize(vec3(-w.x,1.,-w.y));vec3 r=refract(d,-n,1.333);float up=0.;vec3 k=water(reflect(d,-n));k*=.82;
  if(dot(r,r)>.1){float ci=dot(d,n),F=pow(1.-clamp(ci,0.,1.),5.);up=(1.-clamp(F*1.6,0.,.9))*smoothstep(.0,.42,r.y);float s=max(dot(r,uSunA),0.);vec3 sky=mix(uHor,uZen,smoothstep(.05,.75,r.y))+uSunS*(pow(s,700.)*9.+pow(s,60.)*.7+pow(s,9.)*.16);k=mix(k,sky,up);}
  if(uCanopy>.0){float m=smoothstep(.42,.62,fbm(vec3(q*.32,2.))+.10*w.z);k*=1.-m*uCanopy;}
  c=veil(k,d,t*.72);}}
 o=vec4(c,far);}`;

  /* ---- 바닥 ---- */
  S.landV = HEAD + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aM;uniform mat4 uVP;out vec3 p,n;out vec2 m;void main(){p=aP;n=aN;m=aM;gl_Position=uVP*vec4(aP,1.);}`;
  S.landF = HEAD + COMMON + SHADOW + `in vec3 p,n;in vec2 m;out vec4 o;uniform vec3 uSand,uRockA,uRockB,uRockC;uniform float uRip;
// 모래 결: 물살이 지나간 자국
float rip(vec2 q){float w=vn(vec3(q*.35,1.))*7.+vn(vec3(q*1.3,4.))*1.6;float a=q.y*7.+q.x*1.4+w;return pow(.5+.5*sin(a),1.6)*.55+vn(vec3(q*9.,2.))*.16+vn(vec3(q*31.,3.))*.08;}
void main(){vec3 d=p-uEye;float t=length(d);d/=t;vec3 N=normalize(n);float near=exp(-t*.09),rk=smoothstep(.25,.6,m.x+(fbm(p*1.7)-.5)*.5);
 float e=.02+t*.0025,h0=rip(p.xz);vec3 ns=normalize(N+vec3(h0-rip(p.xz+vec2(e,0)),0.,h0-rip(p.xz+vec2(0,e)))/e*.028*uRip*near);
 vec3 q=p*3.1;float f0=fbm(q),b0=vn(p*11.)*.5+vn(p*27.)*.25;vec2 k=vec2(.05+t*.003,0.);vec3 gr=vec3(fbm(q+k.xyy*3.)-f0+(vn((p+k.xyy)*11.)*.5+vn((p+k.xyy)*27.)*.25-b0)*.35,fbm(q+k.yxy*3.)-f0+(vn((p+k.yxy)*11.)*.5+vn((p+k.yxy)*27.)*.25-b0)*.35,fbm(q+k.yyx*3.)-f0+(vn((p+k.yyx)*11.)*.5+vn((p+k.yyx)*27.)*.25-b0)*.35)/k.x;vec3 nr=normalize(N-gr*.30*(.25+near));
 vec3 sand=uSand*(.82+.3*vn(p*2.3)+.2*vn(vec3(p.xz*60.,1.))*near);sand=mix(sand,uSand*vec3(.55,.52,.44),smoothstep(.6,.85,vn(vec3(p.xz*5.,7.)))*.35);
 vec4 z=vn4(p*1.25);vec3 rock=mix(uRockA,uRockB,smoothstep(.35,.65,z.x));rock=mix(rock,uRockC,smoothstep(.55,.75,z.y)*.8);rock*=.22+1.35*f0;rock*=.7+.6*vn(p*19.);rock=mix(rock,sand,smoothstep(.55,.95,N.y)*smoothstep(.5,.3,f0)*.65);
 vec3 a=mix(sand,rock,rk),nn=normalize(mix(ns,nr,rk));float ao=m.y*mix(1.,.45+.75*f0,rk);
 vec3 c=lit(p,nn,a,ao,mix(.05,.2,rk),shade(p,N));o=vec4(veil(c,d,t),t);}`;

  /* ---- 심어 놓은 것들: 산호, 바위, 해초 ---- */
  const TURN = `vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}`;
  S.propV = HEAD + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aC;layout(location=3)in vec4 aE;layout(location=4)in vec4 iA;layout(location=5)in vec4 iQ;layout(location=6)in vec4 iC;
uniform mat4 uVP;uniform float uT,uFlow,uSwing,uFloor,uTall;out vec3 p,n,tint,lp;out vec4 e;out float ph;flat out int mat;` + TURN + `
vec3 flow(vec3 w,float k){float a=uT*.75+w.x*.32+w.z*.21,b=uT*.47+w.z*.27-w.x*.12;return vec3(sin(a)*.75+sin(b*2.1+1.)*.25,0.,cos(b)*.45+sin(a*1.7)*.2)*k;}
void main(){lp=aP;vec3 w=iA.xyz+qr(iQ,aP*iA.w);n=qr(iQ,aN);mat=int(aC.a+.5);tint=iC.rgb*aC.rgb;ph=iC.a;e=aE;
 if(aE.z>0.){vec3 f=flow(iA.xyz+aP*.4+ph*4.,uFlow*aE.z*iA.w);if(mat==5)f*=.36;if(mat==8){float s=sin(uT*1.1+aE.y*5.+ph*40.);f=f*.42+qr(iQ,vec3(0.,.09*s,.10*cos(uT*.9+aE.y*4.+ph*30.)))*aE.y*iA.w;}w+=f;w.y-=dot(f,f)*.35;}
 // 큰 해초: 줄기와 잎이 같은 물살을 따라 함께 휩니다
 if(mat>=8){vec3 b=mat==10?w:iA.xyz;float k=clamp((b.y-uFloor)/uTall,0.,1.);w+=flow(vec3(b.x,b.y*.35,b.z)*.7,uSwing*k*sqrt(k));}
 p=w;gl_Position=uVP*vec4(w,1.);}`;
  S.propF = HEAD + COMMON + SHADOW + `in vec3 p,n,tint,lp;in vec4 e;in float ph;flat in int mat;out vec4 o;uniform sampler2D uLace,uMaze;
void main(){vec3 d=p-uEye;float t=length(d);d/=t;vec3 N=normalize(n);if(!gl_FrontFacing&&(mat==3||mat==4||mat==6||mat==7||mat==8))N=-N;float near=exp(-t*.13),wrap=.35,ao=e.w,sss=0.,spec=0.;vec3 a=tint,em=vec3(0);
 if(mat==6){float k=texture(uLace,vec2(e.x,1.-e.y)).r;if(k<mix(.42,.16,smoothstep(3.,14.,t)))discard;sss=.55;a*=.8+.5*k;}
 if(mat==0){vec3 q=p*70.;float b=vn(q);N=normalize(N+(vec3(vn(q+vec3(.7,0,0)),vn(q+vec3(0,.7,0)),vn(q+vec3(0,0,.7)))-b)*.9*near);float tip=smoothstep(.62,1.,e.y);a*=mix(.55,1.12,smoothstep(0.,.6,e.y))*(.85+.3*b);a=mix(a,mix(a,vec3(.95,.93,.86),.62)*1.25,tip);sss=.18;}
 else if(mat==1){vec3 l=lp*2.3;vec3 w=pow(abs(normalize(lp+vec3(0,.05,0))),vec3(3.));w/=w.x+w.y+w.z;const float z=1.9;vec2 k=vec2(.004,0.);
  #define MZ(q) (texture(uMaze,(q).yz*z).r*w.x+texture(uMaze,(q).xz*z).r*w.y+texture(uMaze,(q).xy*z).r*w.z)
  float h=MZ(l+ph);vec3 g=vec3(MZ(l+ph+k.xyy),MZ(l+ph+k.yxy),MZ(l+ph+k.yyx))-h;N=normalize(N-g*2.4*(.3+near));a*=mix(.34,1.2,smoothstep(.2,.75,h));ao*=mix(.45,1.,h);}
 else if(mat==2){float f=fbm(p*3.3),b=vn(p*14.)*.5+vn(p*33.)*.3;vec2 k=vec2(.03,0.);vec3 g=vec3(vn((p+k.xyy)*14.)*.5+vn((p+k.xyy)*33.)*.3+fbm((p+k.xyy)*3.3)*1.4,vn((p+k.yxy)*14.)*.5+vn((p+k.yxy)*33.)*.3+fbm((p+k.yxy)*3.3)*1.4,vn((p+k.yyx)*14.)*.5+vn((p+k.yyx)*33.)*.3+fbm((p+k.yyx)*3.3)*1.4)-b-f*1.4;N=normalize(N-g/k.x*.11*(.3+near));
  vec4 z=vn4(p*2.1+ph*9.);a=mix(a,a.brg*vec3(1.5,.8,1.),smoothstep(.55,.7,z.x)*.65);a=mix(a,vec3(.42,.36,.2),smoothstep(.55,.72,z.y)*.6);a=mix(a,vec3(.36,.12,.2),smoothstep(.62,.72,z.z)*.55*smoothstep(.2,-.5,N.y+.2));a*=.4+1.1*f;ao*=.5+.6*f;}
 else if(mat==3){float r=abs(fract(e.x*26.+.3*vn(p*9.))-.5);a*=.42+.5*smoothstep(0.,1.,e.y)+.22*r;a=mix(a,vec3(.95,.92,.82),smoothstep(.93,1.,e.y)*.7);sss=.35;}
 else if(mat==4){float b=vn(p*34.);a*=.7+.5*b;N=normalize(N+(vec3(vn(p*34.+vec3(.6,0,0)),vn(p*34.+vec3(0,.6,0)),vn(p*34.+vec3(0,0,.6)))-b)*.8*near);wrap=.45;}
 else if(mat==5){a*=mix(.32,1.,e.y);a=mix(a,tint*1.3+vec3(.18,.12,.2),smoothstep(.84,.95,e.y));sss=.6;wrap=.6;spec=.12;}
 else if(mat==7){a*=mix(.5,1.25,e.y);sss=.5;}
 else if(mat==8){float r=abs(e.x-.5)*2.,w=vn(vec3(e.x*7.,e.y*26.,ph*30.));a*=.72+.5*w;a=mix(a,a*vec3(1.5,1.35,.9),smoothstep(.72,1.,r)*.5);vec3 g=vec3(0.,cos(e.y*70.+r*5.)*.18,sin(e.x*30.+e.y*16.)*.3);N=normalize(N+g*near*1.4);sss=1.5;spec=.22;}
 else if(mat==9){a*=1.5;sss=.9;spec=.4;}
 else if(mat==10){a*=.55+.3*vn(p*20.);sss=.3;spec=.25;}
 float sh=shade(p,N);vec3 c=lit(p,N,a,ao,wrap,sh);vec3 tr=exp(-uAbs*max(uSurf-p.y,0.));
 // 얇은 것은 뒤에서 온 빛이 비쳐 보입니다
 if(sss>0.){float b=pow(max(dot(d,uL)*.5+.5,0.),2.)*(.35+.65*abs(dot(N,uL)));c+=a*a*uLC*tr*b*sss*1.6*mix(.5,1.,sh)*mix(.6,1.25,caustic(p,1.5)*.6);}
 if(spec>0.){vec3 h=normalize(uL-d);c+=uLC*tr*pow(max(dot(N,h),0.),38.)*spec*sh;}
 float rim=pow(1.-clamp(dot(N,-d),0.,1.),3.);c+=water(reflect(d,N))*rim*.12*ao;
 // 밤에는 산호가 스스로 은은하게 빛납니다
 if(uGlowN>.0&&mat!=2&&mat<7){float g=smoothstep(.45,.8,vn(vec3(ph*31.,2.,5.)));c+=mix(a,a*a*3.2,.5)*vec3(.35,1.,.8)*uGlowN*g*(.35+.65*e.y)*ao;}
 o=vec4(veil(c+em,d,t),t);}`;
  // 그림자용: 얇은 그물만 뚫어 줍니다
  S.castF = HEAD + `in vec3 p,n,tint,lp;in vec4 e;in float ph;flat in int mat;uniform sampler2D uLace;void main(){if(mat==6&&texture(uLace,vec2(e.x,1.-e.y)).r<.35)discard;}`;
  S.landCast0F = HEAD + `void main(){}`;
  S.landCastF = HEAD + `in vec3 p,n;in vec2 m;void main(){}`;

  /* ---- 물고기 ---- iA 자리와 크기, iB 앞 방향과 꼬리치는 박자, iC 색 변화 */
  S.fishV = HEAD + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aC;layout(location=3)in vec4 aE;layout(location=4)in vec4 iA;layout(location=5)in vec4 iQ;layout(location=6)in vec4 iC;uniform mat4 uVP;uniform float uBend;out vec3 p,n,lp;out vec4 e;out vec4 ic;
void main(){float u=aP.z+.5,w=uBend*(.03+.10*u*u+.03*max(u-1.,0.)*6.);vec3 q=aP,N=aN;float a=iQ.w-u*4.2;q.x+=sin(a)*w;float s=cos(a)*-4.2*w;N.z-=s*N.x;if(aE.z>1.5){q.x+=sign(aP.x)*.03*sin(iQ.w*.6)*smoothstep(.06,.14,abs(aP.x));}
 vec3 f=normalize(iQ.xyz),r=normalize(cross(f,vec3(0,1,0))),up=cross(r,f);float ro=iC.w;vec3 r1=r*cos(ro)+up*sin(ro),u1=-r*sin(ro)+up*cos(ro);
 p=iA.xyz+(r1*q.x+u1*q.y-f*q.z)*iA.w;n=normalize(r1*N.x+u1*N.y-f*N.z);lp=aP;e=aE;ic=iC;gl_Position=uVP*vec4(p,1.);}`;
  S.fishF = HEAD + COMMON + SHADOW + `in vec3 p,n,lp;in vec4 e;in vec4 ic;out vec4 o;uniform int uKind;
float bd(float x,float a,float w){return smoothstep(w+.012,w-.012,abs(x-a));}
void main(){vec3 d=p-uEye;float t=length(d);d/=t;vec3 N=normalize(n);if(!gl_FrontFacing)N=-N;float u=e.x,v=e.y,fin=step(.5,e.z),y=lp.y,near=exp(-t*.3);vec3 a=vec3(.5);float sil=.25,sss=fin*.8;
 if(uKind==0){a=mix(vec3(.16,.52,.50),vec3(.05,.30,.42),smoothstep(-.2,.9,v));a=mix(a,vec3(.30,.75,.72),.35*fin);sil=.5;} // 자리돔
 else if(uKind==1){ // 블루탱
  a=vec3(.015,.10,.62);float k=smoothstep(.02,-.02,abs(y-.045-.05*sin(u*4.))-.045*smoothstep(.12,.3,u)*smoothstep(1.02,.8,u));float hole=smoothstep(.055,.075,length(vec2((u-.45)*.9,y-.02)));a=mix(a,vec3(.004,.006,.02),k*hole);a=mix(a,vec3(.95,.72,.03),smoothstep(.93,.99,u)*step(abs(v),mix(.95,.75,fin))*smoothstep(1.35,.9,u*.98+abs(v)*.1));if(fin>.5&&u<.95)a=mix(a,vec3(.004,.006,.02),smoothstep(1.3,1.45,abs(v)));sil=.12;}
 else if(uKind==2){ // 흰동가리
  a=mix(vec3(.95,.28,.02),vec3(.98,.42,.05),smoothstep(.3,-.6,v));float b=max(max(bd(u,.235+.02*v,.042),bd(u,.545+.045*(1.-abs(v)),.05)),bd(u,.895,.035)),k=max(max(bd(u,.235+.02*v,.057),bd(u,.545+.045*(1.-abs(v)),.066)),bd(u,.895,.05));a=mix(a,vec3(.01),k);a=mix(a,vec3(.93,.95,.98),b);if(fin>.5)a=mix(a,vec3(.01),smoothstep(1.32,1.45,abs(v))+smoothstep(1.24,1.28,u));sil=.1;}
 else if(uKind==3){ // 나비고기
  a=vec3(.98,.74,.06);a=mix(a,vec3(.97,.95,.86),smoothstep(.62,.35,u)*smoothstep(.9,-.2,v));float s=sin((u*1.1+y*1.4)*62.);a=mix(a,a*vec3(.55,.5,.4),smoothstep(.6,.95,s)*.5*(1.-fin)*smoothstep(.2,.3,u));a=mix(a,vec3(.01),bd(u,.125+.02*v,.03)*(1.-fin)*step(u,.3));a=mix(a,vec3(.02,.02,.03),smoothstep(.085,.06,length(vec2(u-.80,y-.12))));sil=.12;}
 else if(uKind==4){ // 안티아스
  a=mix(vec3(.98,.36,.10),vec3(.92,.30,.42),smoothstep(-.3,.8,ic.x*2.-1.+v*.3));a=mix(a,vec3(.98,.62,.30),smoothstep(.1,-.8,v)*.6);a=mix(a,vec3(.75,.2,.75),fin*.35);sil=.18;}
 else if(uKind==5){a=mix(vec3(.62,.68,.72),vec3(.03,.10,.16),smoothstep(.15,.62,v));a=mix(a,vec3(.05,.12,.16),smoothstep(.02,.0,length(vec2(fract(u*9.)-.5,(v-.12)*1.2))-.16)*step(.25,u)*step(u,.8)*.6*(1.-fin));sil=1.3;} // 정어리
 else if(uKind==6){a=mix(vec3(.66,.71,.74),vec3(.10,.17,.22),smoothstep(.0,.9,v));a=mix(a,vec3(.75,.62,.12),fin*.5+bd(v,.12,.07)*.3);sil=1.;} // 전갱이
 else {a=mix(vec3(.98,.33,.02),vec3(.85,.20,.02),smoothstep(-.4,.8,v));sil=.12;} // 가리발디
 if(uKind==5||uKind==6)a*=mix(1.,.38,fin);
 a*=.92+.16*ic.y;
 if(fin<.5){float sc=vn(vec3(u*95.,lp.y*150.,3.));a*=mix(1.,.82+.36*sc,near);
  // 아가미와 눈
  float gl=bd(length(vec2((u-.10)*.95,y+.0)),.155,.006)*step(.12,u)*step(abs(v),.8);a*=1.-gl*.45*near;float r=length(vec2(u-.115,y-.022));a=mix(a,vec3(.82,.80,.70)*.6,smoothstep(.030,.026,r));a=mix(a,vec3(.005),smoothstep(.020,.016,r));if(r<.019)sil=.9;}
 else {float ry=abs(sin((abs(v)>1.0001?u*3.:v)*46.));a*=.72+.4*ry;}
 float sh=mix(1.,shade(p,N),.8);vec3 c=lit(p,N,a,mix(.7,1.,v*.5+.5),.25,sh),r=reflect(d,N),tr=exp(-uAbs*max(uSurf-p.y,0.));
 float F=.08+.92*pow(1.-clamp(dot(-d,N),0.,1.),4.);c+=(water(r)*1.3+uLC*tr*.5*pow(max(dot(r,uL),0.),5.)*mix(1.,caustic(p,.8),.7))*sil*mix(F*.6,.5,smoothstep(.8,1.2,sil))*mix(1.,.25,smoothstep(.1,.6,v)*step(.8,sil))*(1.-fin*.85);
 c+=a*uLC*tr*sss*.25*pow(max(dot(d,uL)*.5+.5,0.),2.);
 o=vec4(veil(c,d,t),t);}`;

  /* ---- 큰 동물 ---- uM 놓는 자리(열 우선), uBeat 박자, uAmp 크기 */
  S.beastV = HEAD + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aC;layout(location=3)in vec4 aE;uniform mat4 uVP,uM;uniform int uKind;uniform float uBeat,uAmp,uCurl;out vec3 p,n,lp,ln;out vec4 e;flat out int mat;
vec3 rz(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c-v.y*s,v.x*s+v.y*c,v.z);}vec3 rx(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,v.y*c-v.z*s,v.y*s+v.z*c);}vec3 ry(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c+v.z*s,v.y,-v.x*s+v.z*c);}
vec3 move(vec3 q,vec4 E){
 if(uKind==1){ // 거북: 앞발은 크게 젓고 뒷발은 방향만 잡습니다
  float k=E.z;float s=1.;if(k>4.5){k-=4.;s=-1.;}if(k>=1.&&k<2.){float t=k-1.;vec3 o=vec3(s*.2,.015,-.31);q-=o;float a=(sin(uBeat)*.46-.06)*(.45+.6*t);q=rx(q,cos(uBeat)*.45*t);q=rz(q,a*s);q=ry(q,s*(.18*cos(uBeat)-.05));q+=o;}else if(k>=2.){float t=k-2.;vec3 o=vec3(s*.17,0.,.36);q-=o;q=rz(q,s*(.18*sin(uBeat+1.)-.1)*t);q=ry(q,-s*.3*t);q+=o;}return q;}
 if(uKind==2){float t=abs(q.x),w=uAmp*(sin(uBeat-t*1.7)*pow(t,1.55)*.42+.05*sin(uBeat+1.2));q.y+=w;q.x*=1.-.16*abs(w)*t;q.z+=.03*sin(uBeat-q.z*2.)*0.;q.y+=.05*sin(uBeat*.5-q.z*2.)*smoothstep(.4,1.2,q.z);return q;}
 // 고래: 몸이 위아래로 크게 물결칩니다
 {if(E.z>=.9&&E.z<2.5||E.z<=-.9){float t=abs(E.z)-1.,s=sign(E.z);vec3 o=vec3(s*.074,-.052,.27);q-=o;q=rz(q,-s*(.42+.16*sin(uBeat*.5+s*.4))*(.6+.5*t));q=ry(q,-s*(.25+.10*sin(uBeat*.37)));q+=o;}
  float u=q.z,b=smoothstep(.25,1.05,u),y=uAmp*(sin(uBeat-u*3.0)*b*b*.115+.010*sin(uBeat));float sl=uAmp*(cos(uBeat-u*3.0)*-3.0*b*b*.115);if(E.z>2.5){vec3 o=vec3(0,0,.975);q-=o;q=rx(q,-.75*uAmp*cos(uBeat-3.6)*.55);q+=o;}
  q.y+=y;q.x+=uCurl*u*u*.12;return q;}}
void main(){lp=aP;ln=aN;e=aE;mat=int(aC.a+.5);vec3 q=move(aP,aE);vec3 t1=normalize(abs(aN.y)<.9?cross(aN,vec3(0,1,0)):cross(aN,vec3(1,0,0))),t2=cross(aN,t1);const float h=.004;vec3 a=move(aP+t1*h,aE)-q,b=move(aP+t2*h,aE)-q;vec3 N=normalize(cross(a,b));if(dot(cross(t1,t2),aN)<0.)N=-N;
 p=(uM*vec4(q,1.)).xyz;n=normalize(mat3(uM)*N);gl_Position=uVP*vec4(p,1.);}`;
  S.beastF = HEAD + COMMON + SHADOW + `in vec3 p,n,lp,ln;in vec4 e;flat in int mat;out vec4 o;uniform int uKind;uniform float uShown;
vec2 cell(vec2 q){vec2 i=floor(q),f=fract(q);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),r=g+.5+.38*(n3(vec3(i+g,3.)*1.0+.5).xy-.5)*2.-f;float m=dot(r,r);if(m<a){b=a;a=m;}else if(m<b)b=m;}return sqrt(vec2(a,b));}
void main(){vec3 d=p-uEye;float t=length(d);d/=t;vec3 N=normalize(n);vec3 a=vec3(.3);float spec=.1,ao=1.,near=exp(-t*.1);
 if(uKind==1){ // 거북
  if(mat==1){vec2 q=vec2(abs(e.x)*4.6+.35*step(.24,abs(e.x)),e.y*4.4+.5*step(.12,abs(e.x)));if(abs(e.x)<.12)q.x=.5;vec2 c=cell(q);float ed=smoothstep(.02,.12,c.y-c.x);float ray=vn(vec3(q*vec2(9.,9.)+c.x*6.,2.));a=mix(vec3(.10,.055,.02),vec3(.34,.21,.075),ray);a=mix(a,vec3(.42,.31,.14),smoothstep(.5,.75,vn(vec3(q*3.,8.)))*.6);a=mix(vec3(.30,.24,.13),a,ed);spec=.25;}
  else if(mat==3){a=vec3(.78,.70,.46)*(.85+.2*vn(lp*20.));}
  else {vec2 c=cell(e.z>.5?vec2(e.x*13.,e.y*7.+4.):vec2(e.x*12.,e.y*5.+9.));float ed=smoothstep(.03,.16,c.y-c.x);ed=mix(.72,ed,smoothstep(14.,4.,t));a=mix(vec3(.50,.44,.28),vec3(.13,.10,.055)*(.7+.6*vn(lp*30.)),ed);a=mix(a,vec3(.72,.65,.44),smoothstep(-.1,-.7,ln.y)*.75);if(e.z<.5){float r=length(vec2(e.x-.26,e.y-.22));a=mix(a,vec3(.01),smoothstep(.10,.08,r)*step(abs(e.y),.9));if(r<.09)spec=1.5;}}
 }else if(uKind==2){ // 쥐가오리
  float x=abs(lp.x),z=lp.z;if(mat==1){a=vec3(.018,.024,.034)*(.8+.5*vn(lp*18.));float s=smoothstep(.035,.0,abs(z+.17-.35*x)-.045*smoothstep(.55,.08,x))*smoothstep(.62,.3,x)*smoothstep(.05,.12,x);a=mix(a,vec3(.5,.54,.56),s*.8);}
  else {a=mix(vec3(.46,.49,.50),vec3(.06,.07,.085),smoothstep(.72,1.02,x+.25*z+.12*vn(lp*6.)));a=mix(a,vec3(.03),smoothstep(.62,.72,vn(vec3(lp.xz*17.,4.)))*smoothstep(.45,.2,x)*smoothstep(-.1,.1,z));for(int i=0;i<5;i++){float g=abs(z+.16-float(i)*.062-x*.12);a=mix(a,vec3(.12),smoothstep(.009,.004,g)*step(.05,x)*step(x,.17));}}spec=.18;
 }else{ // 혹등고래
  float u=lp.z,v=e.y;bool body=abs(e.z)<.5;a=vec3(.030,.040,.052)*(.75+.55*fbm(lp*vec3(26.,26.,9.)));
  if(body){float w=smoothstep(-.35,-.95,v+.35*(fbm(lp*vec3(20.,20.,12.))-.5))*smoothstep(.72,.42,u);a=mix(a,vec3(.42,.46,.48),w*.85);
   // 턱과 배의 주름
   float k=smoothstep(-.02,-.28,v)*smoothstep(.56,.48,u)*smoothstep(.0,.05,u);float an=atan(ln.y,ln.x),g=.5+.5*cos((asin(clamp(lp.x/.1,-1.,1.))*1.0)*46.);N=normalize(N+k*vec3(0.));a*=mix(1.,.42+.62*smoothstep(.12,.6,g),k);ao*=mix(1.,.7+.3*g,k);
   // 따개비와 긁힌 자국
   vec2 c=cell(vec2(lp.z*46.,(abs(lp.x)+lp.y)*46.));float b=smoothstep(.30,.18,c.x)*step(.72,n3(vec3(floor(lp.z*46.),floor((abs(lp.x)+lp.y)*46.),6.)+.5).g)*smoothstep(.34,.02,u);a=mix(a,vec3(.42,.42,.38),b*.8);
   float r=length(vec2((u-.193)*1.2,(lp.y+.034)*1.5));a=mix(a,vec3(.004),smoothstep(.0075,.0055,r));float mo=smoothstep(.0035,.0015,abs(lp.y+.012+.10*(u-.0)*step(.0,u)-.0*u+.055*smoothstep(.13,.2,u)*0.))*step(u,.185);a*=1.-mo*.75;}
  else if(abs(e.z)<2.5){float top=step(0.,ln.y);a=mix(vec3(.55,.60,.62),a*1.3,smoothstep(.35,.65,fbm(lp*vec3(30.))+top*.28-.1));}
  else {float top=step(0.,ln.y);a=mix(mix(vec3(.5,.54,.56),a,smoothstep(.4,.6,fbm(lp*22.))),a,top);}
  a*=.9+.25*vn(lp*vec3(9.,9.,60.));spec=.16;}
 float sh=mix(1.,shade(p,N),.9);vec3 c=lit(p,N,a,ao*(.62+.38*(N.y*.5+.5)),.18,sh),tr=exp(-uAbs*max(uSurf-p.y,0.)),h=normalize(uL-d);
 c+=uLC*tr*pow(max(dot(N,h),0.),26.)*spec*.5*sh;c+=water(reflect(d,N))*(.03+.5*pow(1.-clamp(dot(N,-d),0.,1.),4.))*.5;
 vec3 q=veil(c,d,t);o=vec4(mix(water(d),q,uShown),t);}`;

  /* ---- 해파리 ---- 비치는 갓과 띠. 뒤에서 앞으로 겹쳐 그립니다 */
  S.jellyV = HEAD + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aC;layout(location=3)in vec4 aE;uniform mat4 uVP;uniform vec4 uAt,uQ,uJ;uniform float uT;out vec3 p,n;out vec4 e;flat out int mat;` + TURN + `
// uJ: 박자, 흔들림 씨앗, 세기, 종류
float pulse(float a){float s=.5+.5*sin(a);return s*s*(3.-2.*s);}
vec3 move(vec3 q,vec4 E,int m){float k=E.z;float a=uJ.x;
 if(m<=2){float v=E.y,c=pulse(a-v*1.25);float r=1.+(.10-.34*c)*pow(v,1.7)+.03*(1.-v);q.xz*=r;q.y=q.y*(1.+.24*c*(1.-.3*v))+.05*c-.05*pow(v,4.)*(1.-c);return q;}
 float c=pulse(a-1.25-min(k,1.)*.6),r=1.+(.10-.34*c)*(m==4?1.:.15);q.xz*=mix(r,1.,smoothstep(0.,1.2,k));q.y+=.05*c;
 float s=uJ.y,am=uJ.z*(m==4?.17:.12)*pow(k,1.15);q.x+=am*(sin(uT*.55-k*1.55+s)+.5*sin(uT*.9-k*3.1+s*2.+E.x*3.*float(m==4)));q.z+=am*(cos(uT*.47-k*1.35+s*1.7)+.45*sin(uT*.8-k*2.7+s+E.x*5.*float(m==4)));q.xz*=1.-.10*float(m==4)*smoothstep(0.,2.5,k);return q;}
void main(){mat=int(aC.a+.5);e=aE;vec3 q=move(aP,aE,mat);vec3 t1=normalize(abs(aN.y)<.9?cross(aN,vec3(0,1,0)):cross(aN,vec3(1,0,0))),t2=cross(aN,t1);vec3 a=move(aP+t1*.003,aE,mat)-q,b=move(aP+t2*.003,aE,mat)-q;vec3 N=normalize(cross(a,b));if(dot(cross(t1,t2),aN)<0.)N=-N;
 p=uAt.xyz+qr(uQ,q*uAt.w);n=qr(uQ,N);gl_Position=uVP*vec4(p,1.);}`;
  S.jellyF = HEAD + COMMON + `in vec3 p,n;in vec4 e;flat in int mat;out vec4 o;uniform vec4 uJ;uniform vec3 uCa,uCb;uniform float uLamp;
void main(){vec3 d=p-uEye;float t=length(d);d/=t;vec3 N=normalize(n);if(dot(N,d)>0.)N=-N;float f=1.-min(abs(dot(N,d)),1.),a=0.;vec3 c=uCa;bool moon=uJ.w>.5;
 vec3 li=uUp*1.25+uDn*.5+uLC*exp(-uAbs*max(uSurf-p.y,0.))*(.35+.65*pow(max(dot(d,uL)*.5+.5,0.),2.))*mix(1.,caustic(p,1.2),.5)+uLamp*mix(vec3(1.,.93,.85),vec3(1),.5);
 if(mat==1){float v=e.y,th=e.x*6.28318;if(moon){a=.10+.55*pow(f,2.2);float r=v;for(int i=0;i<4;i++){float q=float(i)*1.5708+.6;vec2 g=vec2(cos(th),sin(th))*r-vec2(cos(q),sin(q))*.31;float l=length(g);float k=smoothstep(.05,.02,abs(l-.125))*smoothstep(-.6,.3,-dot(normalize(g),vec2(cos(q),sin(q)))+.75);a=max(a,k*.75);c=mix(c,uCb,k);}float vein=pow(.5+.5*cos(th*32.+sin(v*9.)*.6),14.)*smoothstep(.45,.9,v);a+=vein*.16;a+=.35*smoothstep(.95,1.,v);}
  else {float s=pow(.5+.5*cos(th*16.),5.)*smoothstep(.10,.55,v),g=vn(vec3(e.x*220.,v*46.,uJ.y*9.));a=.20+.62*pow(f,1.5);c=mix(uCa,uCb,s*.85);a+=s*.24;c*=.80+.42*g;a+=.12*smoothstep(.62,.8,g);a+=.3*smoothstep(.93,1.,v);c=mix(c,uCa*1.35,smoothstep(.35,.0,v)*.5);}}
 else if(mat==2){a=(moon?.05:.16)+.3*pow(f,2.);c=mix(uCa,uCb,.35)*1.1;}
 else if(mat==3){float v=e.y,r=abs(e.x-.5)*2.;float l=vn(vec3(e.x*7.,v*(moon?16.:64.),uJ.y))*.6+vn(vec3(e.x*19.,v*(moon?40.:170.),uJ.y+4.))*.4;a=(moon?.24:.34)*(1.-.72*v)*(.30+.9*r*r)*smoothstep(.22,.62,l+.22*r)*1.5;c=mix(uCa,vec3(1.,.90,.82),moon?.5:.34)*(.75+.5*l);}
 else {float v=e.y;a=(moon?.3:.55)*(1.-v*.85)*mix(1.,.3,smoothstep(3.,14.,t));c=moon?uCa:mix(uCb,uCa,.35);}
 a=clamp(a,0.,.94);vec3 q=c*li*(.72+.5*f)+c*pow(f,3.)*li*.5;q=veil(q,d,t);float k=exp(-dot(uFog,vec3(.1,.4,.5))*t*.9);a*=mix(.25,1.,k);o=vec4(q*a,a);}`;

  /* ---- 떠다니는 알갱이와 거품 ---- */
  S.moteV = HEAD + `layout(location=0)in vec4 aS;uniform mat4 uVP;uniform vec3 uEye,uBox;uniform float uT,uPx,uSize;uniform vec3 uDrift;out float a,r;out vec3 w;flat out float seed;void main(){vec3 q=aS.xyz*uBox+uDrift*uT+vec3(sin(uT*.21+aS.w*40.),sin(uT*.17+aS.w*71.),cos(uT*.19+aS.w*53.))*.22;q=mod(q-uEye+uBox*.5,uBox)-uBox*.5+uEye;w=q;gl_Position=uVP*vec4(q,1.);float z=gl_Position.w,s=uSize*mix(.45,1.5,pow(fract(aS.w*17.),4.));float c=abs(1./max(z,.12)-1./3.2)*.011;float px=(s/max(z,.12)+c)*uPx;a=clamp(s*s/((s+c*z)*(s+c*z)),.03,1.)*smoothstep(.15,.5,z)*smoothstep(uBox.z*.5,uBox.z*.3,z);r=px;seed=aS.w;gl_PointSize=clamp(px,1.2,90.);a*=min(px/1.2,1.);}`;
  S.moteF = HEAD + COMMON + `in float a,r;in vec3 w;flat in float seed;out vec4 o;uniform vec3 uCol;uniform float uSelf;void main(){vec2 q=gl_PointCoord*2.-1.;float l=dot(q,q);if(l>1.)discard;float s=smoothstep(1.,.25,l);vec3 d=w-uEye;float t=length(d);d/=t;vec3 tr=exp(-uAbs*max(uSurf-w.y,0.));vec3 c=uCol*(uUp*.8+uLC*tr*.55*mix(.4,1.4,caustic(w,2.))*(.35+pow(max(dot(d,uL),0.),4.)*1.6));if(uSelf>0.){float b=pow(.5+.5*sin(uT*(.5+seed*.9)+seed*90.),6.);c+=vec3(.15,.75,1.)*uSelf*b*step(.55,fract(seed*7.7));}o=vec4(c*exp(-uFog*t)*s*a,0.);}`;

  /* ---- 물속 빛줄기 ---- 화면을 작게 줄여, 눈에서 물체까지 가는 길에 쌓이는 빛을 더합니다 */
  S.rayF = HEAD + COMMON + SHADOW + `in vec2 v;out vec4 o;uniform mat3 uCam;uniform vec2 uTan;uniform sampler2D uMain;uniform int uSteps;uniform float uFar,uRay,uBeam;uniform vec3 uRayC;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){vec3 d=normalize(uCam*vec3((v*2.-1.)*uTan,-1.));float end=min(texture(uMain,v).a,uFar);if(d.y>0.)end=min(end,(uSurf-uEye.y)/d.y);float dt=end/float(uSteps),s=ign(gl_FragCoord.xy);vec3 acc=vec3(0);float g=.62,c=dot(d,uL),ph=.10+.9*(1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.30;
 for(int i=0;i<uSteps;i++){float t=(float(i)+s)*dt;vec3 p=uEye+d*t;float dep=max(uSurf-p.y,0.);vec2 q=p.xz+uL.xz/uL.y*dep;float k=textureLod(uCau,q/uTile*uBeam,2.6).r*.6+textureLod(uCau,q.yx/uTile*uBeam*.37+.2,2.6).r*.5;k=max(k-.9,0.);k=min(k*k*2.2+k*.3,3.);k=mix(k,k*.6,smoothstep(0.,14.,dep));
  acc+=k*exp(-uAbs*dep*.8-uFog*t*.8)*(uShK>.01?mix(.15,1.,shade(p,vec3(0,1,0))):1.)*dt;}
 o=vec4(acc*uLC*uRayC*ph*uRay,1.);}`;
  S.softF = HEAD + `in vec2 v;out vec4 o;uniform sampler2D uA;uniform vec2 uD;void main(){vec3 c=texture(uA,v).rgb*.28;c+=(texture(uA,v+uD).rgb+texture(uA,v-uD).rgb)*.22;c+=(texture(uA,v+uD*2.2).rgb+texture(uA,v-uD*2.2).rgb)*.14;o=vec4(c,0.);}`;
  S.addF = HEAD + `in vec2 v;out vec4 o;uniform sampler2D uA;void main(){o=vec4(texture(uA,v).rgb,0.);}`;
  // 뇌산호의 미로 무늬: 반응과 확산을 되풀이해 얻습니다
  S.mazeF = HEAD + `out vec4 o;uniform sampler2D uA;uniform float uInit;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}void main(){ivec2 p=ivec2(gl_FragCoord.xy),s=textureSize(uA,0);if(uInit>.5){float k=step(.86,h(floor(gl_FragCoord.xy/6.)));o=vec4(1.-k*.5,k*.3+h(gl_FragCoord.xy)*.02,0,1);return;}
 #define T(x,y) texelFetch(uA,(p+ivec2(x,y)+s)%s,0).rg
 vec2 c=T(0,0),l=(T(1,0)+T(-1,0)+T(0,1)+T(0,-1))*.2+(T(1,1)+T(-1,1)+T(1,-1)+T(-1,-1))*.05-c;float r=c.x*c.y*c.y;c+=vec2(1.*l.x-r+.029*(1.-c.x),.5*l.y+r-(.029+.057)*c.y);o=vec4(clamp(c,0.,1.),0,1);}`;
  S.mazeOutF = HEAD + `in vec2 v;out vec4 o;uniform sampler2D uA;void main(){o=vec4(smoothstep(.06,.30,texture(uA,v).g));}`;

  window.UnderShaders = { ...S, WAVES };
})();
