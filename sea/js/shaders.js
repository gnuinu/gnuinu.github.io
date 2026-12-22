// 셰이더. 하늘 빛깔 함수(SKY)를 하늘, 바다, 물체가 함께 써서 색이 늘 어울립니다.
(() => {
  'use strict';
  const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n';
  const SKY = `
uniform vec3 uZen,uMid,uHor,uGlow,uSun,uSunC,uMoon,uMoonC,uFogC;uniform float uCover,uHaze,uNight,uT,uAur;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
vec3 skyBase(vec3 d){
  float h=max(d.y,0.);
  vec3 c=mix(uHor,uMid,smoothstep(0.,.17,h));c=mix(c,uZen,smoothstep(.07,.62,h));
  float s=max(dot(d,uSun),0.),open=1.-uCover*.8;
  c+=uGlow*(pow(s,5.)*.2+pow(s,28.)*.26+pow(s,220.)*.3)*open;
  float m=max(dot(d,uMoon),0.);c+=uMoonC*(pow(m,40.)*.045+pow(m,500.)*.16)*open;
  if(uAur>.01&&d.y>.0&&d.z<0.){float x=atan(d.x,-d.z)*3.,q=0.;for(int i=0;i<3;i++){float f=float(i),w=x+.5*sin(x*1.3+uT*.05+f*2.)+.25*sin(x*3.1-uT*.07+f);float b=.13+.07*f+.05*sin(w*1.7+f*4.);float k=smoothstep(b-.02,b+.015,d.y)*exp(-(d.y-b)*(9.-f));q+=max(k,0.)*(.55+.45*vn(vec2(w*7.+uT*.12,f*9.)));}c+=mix(vec3(.12,.75,.45),vec3(.42,.25,.8),smoothstep(.12,.5,d.y))*q*uAur*.17;}
  return c;
}
vec3 haze(vec3 c,vec3 d,float dist){float f=1.-exp(-dist*uHaze);vec3 k=skyBase(normalize(vec3(d.x,.012,d.z)));return mix(c,mix(k,uFogC,.35),f);}
`;
  // 바다 물결: 긴 너울부터 잔물결까지 아홉 겹. 칸보다 작은 물결은 빼서 멀리서 지글거리지 않게 합니다.
  const WAVE = `
const int NW=9;uniform vec4 uW[NW];uniform float uPh[NW];uniform float uSwell;
vec3 wave(vec2 p,float s){vec3 r=vec3(0);for(int i=0;i<NW;i++){vec4 w=uW[i];float k=w.z,on=smoothstep(2.2,5.,6.2832/k/s);if(on<=0.)continue;float a=dot(w.xy,p)*k+uPh[i],e=exp(sin(a)-1.),A=w.w*on*uSwell;r.x+=A*(e*2.-.92);r.yz+=w.xy*(A*2.*k*cos(a)*e);}return r;}
`;
  const S = {};

  S.quadV = HEAD + `out vec2 v;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);v=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;

  S.skyF = HEAD + SKY + `
in vec2 v;out vec4 o;uniform mat3 uCam;uniform vec2 uTan;uniform float uStrat,uDrift,uPhase,uFlip,uStars,uMoonV;
void main(){
  vec2 n=v*2.-1.;vec3 d=normalize(uCam*vec3(n*uTan,-1.));vec3 c=skyBase(d);
  // 별
  if(uStars>.01&&d.y>0.){vec2 a=vec2(atan(d.x,-d.z),asin(d.y)),g=a/.0021,i=floor(g);float r=h1(i);
    if(r>.9966){float b=pow(fract(r*7919.),2.5)*1.1+.14,tw=.75+.25*sin(uT*(.4+b)+r*900.);c+=mix(vec3(.75,.85,1.),vec3(1.,.9,.75),fract(r*331.))*b*tw*uStars*smoothstep(.0,.16,d.y);}
    float mw=smoothstep(.55,.9,vn(a*3.2+vec2(a.y*2.6,0))*.7+vn(a*11.)*.3)*smoothstep(.9,.1,abs(a.x*.8-a.y+.05)*1.6);c+=vec3(.05,.06,.1)*mw*uStars*.5;}
  // 별똥별: 가끔 하나씩
  if(uStars>.3){float e=floor(uT/23.),t=fract(uT/23.)*23.;if(t<1.1){vec2 a=vec2(atan(d.x,-d.z),d.y),s=vec2((h1(vec2(e,1.))-.5)*1.1,.3+.12*h1(vec2(e,5.))),dir=normalize(vec2(h1(vec2(e,9.))>.5?1.:-1.,-.42));vec2 q=a-s-dir*t*.34;float l=-dot(q,dir),w=abs(q.x*dir.y-q.y*dir.x);if(l>0.&&l<.13)c+=vec3(.9,.95,1.)*(1.-l/.13)*smoothstep(.0021,.0006,w)*sin(t/1.1*3.14)*uStars*1.1;}}
  // 해: 작은 칸으로 이루어진 원
  float clear=1.-smoothstep(.55,.95,uCover);
  vec3 sx=normalize(cross(vec3(0,1,0),uSun)),sy=cross(uSun,sx);vec2 q=vec2(dot(d,sx),dot(d,sy));
  if(dot(d,uSun)>0.){float u=.0036;vec2 i=(floor(q/u)+.5)*u;float R=.0305,r=length(i);if(r<R){float k=.93+.07*h1(floor(q/u)+3.);c=mix(c,mix(uSunC,vec3(1.,.9,.66)*max(uSunC.r,.3),.62)*k*mix(1.9,1.55,r/R),clear*smoothstep(-.03,.0,uSun.y+.02));}}
  // 달
  if(dot(d,uMoon)>.9&&uMoon.y>-.05){vec3 mx=normalize(cross(vec3(0,1,0),uMoon)),my=cross(uMoon,mx);vec2 m=vec2(-dot(d,mx),dot(d,my));float u=.0024;vec2 i=(floor(m/u)+.5)*u;float R=.0245,r=length(i)/R;
    if(r<1.){vec3 N=vec3(i/R,sqrt(1.-r*r));float a=6.28318*uPhase;float l=smoothstep(-.12,.22,N.x*sin(a)*uFlip-N.z*cos(a));float cr=.8+.2*smoothstep(.35,.6,vn(i/R*2.4+7.)*.65+vn(i/R*5.+2.)*.35);
      c=mix(c,max(c,mix(c*1.05,vec3(1.,.96,.86)*.98*cr,l)),clear*mix(.4,1.,uNight)*uMoonV);}}
  // 옅은 새털구름
  if(d.y>.02&&uStrat<.99){vec2 a=vec2(atan(d.x,-d.z)-uDrift*.00035,d.y),i=(floor(a/.0042)+.5)*.0042;float f=vn(vec2(i.x*3.2+i.y*5.,i.y*21.))*.6+vn(vec2(i.x*9.+4.,i.y*52.))*.4;
    float k=smoothstep(.5,.86,f)*smoothstep(.03,.13,d.y)*(1.-uStrat)*(1.-uNight*.8)*.5;c=mix(c,max(uHor,uMid)*1.1+uGlow*(.12+.3*pow(max(dot(d,uSun),0.),4.)),k);}
  // 높은 구름 층: 하늘 천장에 깔린 네모난 조각들
  if(uStrat>.01&&d.y>.012){float D=70./d.y;vec2 p=d.xz*D/1.;float L=exp2(floor(log2(max(D/220.,1.))));float w=5.*L;vec2 i=floor((p+vec2(uDrift,0))/w)*w;
    float f=vn(i*.011)*.5+vn(i*.028+9.)*.3+vn(i*.07+3.)*.2;float a=smoothstep(1.02-uStrat*.95,1.2-uStrat*.75,f+.18)*uStrat;
    vec3 k=mix(uMid,uHor,.55)*mix(.93,1.05,vn(i*.03+20.))*(1.+.06*(h1(i)-.5));k+=uGlow*pow(max(dot(d,uSun),0.),7.)*.3;c=mix(c,k,a*smoothstep(.012,.2,d.y)*.85);}
  o=vec4(c,1.);
}`;

  // 바다 1단계: 칸마다 높이와 색을 한 번만 계산해 텍스처에 적습니다.
  S.cellF = HEAD + SKY + WAVE + `
layout(location=0) out vec4 oC;layout(location=1) out vec4 oH;
uniform float uS0,uD0,uRain,uSnow,uIce;uniform ivec2 uGrid;uniform vec3 uEye,uDeep,uShal,uKeyC,uLamp,uPier,uBoat;uniform float uLampI,uPierI,uBoatI;uniform mat4 uVP;uniform sampler2D uRef,uShore;uniform vec4 uShoreR;uniform vec2 uIsl;
void main(){
  ivec2 id=ivec2(gl_FragCoord.xy);int band=id.y/uGrid.y,row=id.y-band*uGrid.y;float k=exp2(float(band)),s=uS0*k;
  vec2 p=vec2((float(id.x-uGrid.x/2)+.5)*s,-(uD0*k+(float(row)+.5)*s));
  vec3 w=wave(p,s);
  vec2 sh=(p-uIsl-uShoreR.xy)/uShoreR.zw;float dist=16.;if(all(greaterThan(sh,vec2(0)))&&all(lessThan(sh,vec2(1))))dist=texture(uShore,sh).r*16.;
  float calm=smoothstep(0.,9.,dist);w*=mix(.35,1.,calm);
  // 칸 높이로 계단을 만들되, 넘어가는 순간은 부드럽게
  float q=w.x/s,f=floor(q),h=(f+smoothstep(.3,.7,q-f))*s;h=mix(h,w.x,smoothstep(.5,1.5,s));
  float r=h1(vec2(id)+.5),r2=h1(vec2(id)*1.7+31.);
  vec2 jit=vec2(sin(uT*(.5+r)+r*40.),cos(uT*(.45+r2)+r2*50.))*(.014+.012*uSwell);
  vec3 N=normalize(vec3(-w.y+jit.x,1.,-w.z+jit.y));
  vec3 P=vec3(p.x,h,p.y),V=uEye-P;float D=length(V);V/=D;
  vec3 R=reflect(-V,N);R.y=abs(R.y)+.004;R=normalize(R);
  float F=.02+.98*pow(1.-max(dot(N,V),0.),5.);F=min(F,.86);
  vec3 sky=skyBase(R);
  // 섬, 배, 구름이 비친 모습
  vec4 c=uVP*vec4(p.x,0.,p.y,1.);vec2 uv=c.xy/c.w*.5+.5;uv+=vec2(N.x*.09,-abs(N.z)*.09)*clamp(60./D,.12,1.);vec4 ref=texture(uRef,clamp(uv,.002,.998));sky=mix(sky,ref.rgb/max(ref.a,.001),clamp(ref.a,0.,1.)*mix(.88,.4,smoothstep(110.,420.,D)));
  float lit=dot(uKeyC,vec3(.33));
  vec3 body=mix(uDeep,uShal,exp(-dist*.42)*.85);body*=.92+.16*r;body+=uShal*max(w.x,0.)*.35;
  vec3 col=mix(body,sky,F);
  float open=1.-smoothstep(.5,.95,uCover);
  float sp=max(dot(R,uSun),0.);col+=uSunC*(pow(sp,420.)*4.+pow(sp,60.)*.32+pow(sp,10.)*.035)*open*smoothstep(-.06,.03,uSun.y)*(.55+.9*r);
  float mp=max(dot(R,uMoon),0.);col+=uMoonC*(pow(mp,300.)*1.15+pow(mp,40.)*.1)*open*(.4+r);
  vec3 q1=normalize(uLamp-P);col+=vec3(1.,.72,.36)*uLampI*pow(max(dot(R,q1),0.),500.)*1.5;
  q1=uPier-P;float pd=length(q1);col+=vec3(1.,.6,.25)*uPierI*(pow(max(dot(R,q1/pd),0.),160.)*1.1+.5/(6.+pd*pd));
  q1=uBoat-P;pd=length(q1);col+=vec3(1.,.62,.28)*uBoatI*pow(max(dot(R,q1/pd),0.),260.)*1.2;
  // 물가의 거품
  vec3 white=uHor*.55+uMid*.25+uKeyC*.42+.012;
  float edge=dist+.5*sin(uT*.55+vn(p*.35)*9.)+(r-.5)*.7;float foam=smoothstep(1.5,.5,edge)+.55*smoothstep(.45,0.,abs(edge-2.9-.5*sin(uT*.3)))*step(.35,r);
  foam+=step(1.02,vn(p*.55+vec2(uT*.05,0))*.5+vn(p*2.3)*.5+w.x*.18/uSwell)*.4;
  col=mix(col,white,clamp(foam,0.,1.)*.75);
  // 빗방울 자국, 눈과 얼음
  if(uRain>.01){float tk=floor(uT*3.+r*7.),dr=step(1.-.05*uRain,h1(vec2(id)+tk*13.7));col=mix(col,white*1.1,dr*.45*smoothstep(260.,30.,D));}
  if(uIce>.01){vec2 a=floor((p+vec2(uT*.03,0))/.5);float e=vn(a*.13)*.72+vn(a*.31+5.)*.28;float ice=step(1.-uIce*.36,e)*step(3.,dist);col=mix(col,white*1.05*(.93+.1*r2),ice*.9);h+=ice*.09;}
  col=haze(col,-V,D);
  oC=vec4(col,1.);oH=vec4(h,0.,0.,1.);
}`;

  // 바다 2단계: 칸 하나가 상자 하나. 위, 앞, 옆 세 면만 그립니다.
  S.seaV = HEAD + `
uniform mat4 uVP;uniform float uS0,uD0;uniform ivec2 uGrid;uniform sampler2D uCol,uHgt;flat out vec3 c;
void main(){
  int n=gl_InstanceID,x=n%uGrid.x,y=n/uGrid.x,band=y/uGrid.y,row=y-band*uGrid.y;float k=exp2(float(band)),s=uS0*k;
  float h=texelFetch(uHgt,ivec2(x,y),0).r;vec3 col=texelFetch(uCol,ivec2(x,y),0).rgb;
  float cx=float(x-uGrid.x/2)*s,z=-(uD0*k+float(row+1)*s);
  int f=gl_VertexID/6,i=gl_VertexID%6;vec2 q=i==0?vec2(0,0):(i==1||i==3)?vec2(1,0):(i==2||i==5)?vec2(0,1):vec2(1,1);
  vec3 p;float deep=s*2.+.5;
  if(f==0){p=vec3(cx+q.x*s,h,z+q.y*s);c=col;}
  else if(f==1){p=vec3(cx+q.x*s,h-q.y*deep,z+s);c=col*.8;}
  else{p=vec3(cx+(cx+s*.5>0.?0.:s),h-q.y*deep,z+q.x*s);c=col*.88;}
  gl_Position=uVP*vec4(p,1.);
}`;
  S.seaF = HEAD + `flat in vec3 c;out vec4 o;void main(){o=vec4(c,1.);}`;

  // 복셀 물체
  S.voxV = HEAD + `
layout(location=0) in ivec4 aP;layout(location=1) in vec4 aC;uniform mat4 uVP,uM;uniform vec3 uAt;uniform float uSize,uFlap;
out vec3 vP;out vec4 vC;out float vO;flat out float vS;flat out vec3 vN;flat out vec3 vQ;
void main(){
  int k=aP.w,f=k&7;vO=float((k>>3)&3);vS=float(k>>5);vN=f==0?vec3(1,0,0):f==1?vec3(-1,0,0):f==2?vec3(0,1,0):f==3?vec3(0,-1,0):f==4?vec3(0,0,1):vec3(0,0,-1);
  vec3 p=(vec3(aP.xyz)-uAt)*uSize;p.y+=uFlap*max(abs(p.x)-.1,0.);vQ=vec3(aP.xyz);
  vec4 w=uM*vec4(p,1.);vN=normalize(mat3(uM)*vN);vP=w.xyz;vC=aC;gl_Position=uVP*w;
}`;
  S.voxF = HEAD + SKY + `
in vec3 vP;in vec4 vC;in float vO;flat in float vS;flat in vec3 vN;flat in vec3 vQ;out vec4 o;
uniform vec3 uEye,uKey,uKeyC,uAmbU,uAmbD,uPier,uCabin;uniform float uPierI,uSnowCap,uCloud,uMirror,uTempT,uGlowN,uFade,uBeam;uniform mat4 uSM;uniform highp sampler2DShadow uShadow;uniform float uUseShadow;
float shade(){if(uUseShadow<.5)return 1.;vec4 q=uSM*vec4(vP+vN*.16,1.);vec3 s=q.xyz*.5+.5;if(any(lessThan(s,vec3(0)))||any(greaterThan(s,vec3(1))))return 1.;float a=0.,t=1./2048.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)a+=texture(uShadow,vec3(s.xy+vec2(x,y)*t*1.2,s.z-.0014));return a/9.;}
void main(){
  if(uMirror>.5&&vP.y<-.05)discard;
  vec3 V=vP-uEye;float D=length(V);V/=D;vec3 c;
  if(uCloud>.5){
    float up=vN.y*.5+.5,l=max(dot(vN,uKey),0.),th=pow(max(dot(V,uSun),0.),6.);
    vec3 lo=mix(uMid,uHor,.45)*.86,hi=mix(uHor,uMid,.2)*1.06+uKeyC*.36;c=mix(lo,hi,clamp(up*.55+l*.6,0.,1.));c=mix(c,skyBase(V)*.955,smoothstep(.55,.95,uCover)*.72);c+=uGlow*th*.5*(1.-uCover*.7);c*=vC.rgb;
    float hz=uHaze*.55;float f=1.-exp(-D*hz);c=mix(c,skyBase(V),clamp(f,0.,1.));float A=uMirror>.5?.5*uFade:1.;o=vec4(mix(skyBase(V),c,uFade)*A,A);return;
  }
  vec3 b=pow(clamp(vC.rgb,0.,1.),vec3(2.2));
  float green=smoothstep(1.04,1.18,b.g/max(b.r,.001))*step(b.b,b.g);
  b=mix(b,b*mix(vec3(1.25,.98,.72),vec3(.78,1.12,.7),uTempT),green*.7);
  if(vS>.5&&vC.a<.01){float q=h1(floor(vQ.xz*.5)+floor(vQ.y))+.001;b=mix(b,vec3(.84,.88,.95),step(q,uSnowCap*1.1)*.93);}
  float l=max(dot(vN,uKey),0.);if(l>0.)l*=shade();
  float ao=1.-clamp(vO,0.,3.)*.17;vec3 amb=mix(uAmbD,uAmbU,vN.y*.5+.5)+uHor*.16*max(vN.z,0.);
  c=b*(amb*ao+uKeyC*l*(.75+.25*ao));
  vec3 p=uPier-vP;float d2=dot(p,p);c+=b*vec3(1.,.55,.22)*uPierI*(.25+max(dot(vN,normalize(p)),0.))*5./(3.+d2);
  p=uCabin-vP;d2=dot(p,p);c+=b*vec3(1.,.58,.26)*uPierI*(.2+max(dot(vN,normalize(p)),0.))*5./(4.+d2);
  c+=b*vC.a*uGlowN*vec3(1.,.8,.5)*(vC.a>.95?2.6+uBeam:1.7);
  float A=uMirror>.5?mix(1.,.28,smoothstep(130.,520.,D)):1.;o=vec4(haze(c,V,D)*A,A);
}`;
  S.depthF = HEAD + `void main(){}`;

  // 등대 불빛
  S.beamV = HEAD + `uniform mat4 uVP;uniform vec3 uLamp,uEye;uniform float uAng;out vec2 q;void main(){int i=gl_VertexID%6,b=gl_VertexID/6;vec2 u=i==0?vec2(0,-1):(i==1||i==3)?vec2(1,-1):(i==2||i==5)?vec2(0,1):vec2(1,1);q=u;float a=uAng+float(b)*3.14159;vec3 d=vec3(sin(a),-.035,cos(a));vec3 p=uLamp+d*(1.+u.x*95.);vec3 s=normalize(cross(d,uLamp-uEye));p+=s*u.y*(.55+u.x*7.);gl_Position=uVP*vec4(p,1.);}`;
  S.beamF = HEAD + `in vec2 q;out vec4 o;uniform float uI;void main(){float e=max(1.-q.y*q.y,0.);o=vec4(vec3(1.,.86,.6)*uI*e*e*pow(clamp(1.-q.x,0.,1.),2.2),0.);}`;

  // 비와 눈
  S.fallV = HEAD + `uniform mat4 uVP;uniform float uT,uRainy,uWind;uniform vec3 uEye;out float a;
float h(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){float n=float(gl_InstanceID);int v=gl_VertexID;vec3 r=vec3(h(n+.1),h(n+.37),h(n+.73));vec3 B=vec3(54.,24.,46.);float sp=uRainy>.5?17.+r.x*5.:1.1+r.x*.7;
  vec3 p=vec3(r.x*B.x+uT*uWind*(uRainy>.5?1.5:.5),r.y*B.y-uT*sp,r.z*B.z);if(uRainy<.5){p.x+=sin(uT*.6+r.y*30.)*.7;p.z+=cos(uT*.5+r.x*30.)*.5;}
  p=mod(p,B)-vec3(B.x*.5,3.,B.z+7.);p.y+=uEye.y-8.;
  int f=v/6,i=v%6;vec2 u=i==0?vec2(0,0):(i==1||i==3)?vec2(1,0):(i==2||i==5)?vec2(0,1):vec2(1,1);u-=.5;vec3 z=uRainy>.5?vec3(.016,.62,.016):vec3(.055+.05*r.z);
  vec3 o=f==0?vec3(u,.5):f==1?vec3(u.x,.5,u.y):vec3(.5*(p.x>0.?-1.:1.),u.y,u.x);o*=z;o.x-=o.y*(uRainy>.5?uWind*.05:0.);
  a=f==0?1.:f==1?1.15:.85;a*=smoothstep(53.,40.,-p.z);gl_Position=uVP*vec4(p+o,1.);}`;
  S.fallF = HEAD + `in float a;out vec4 o;uniform vec4 uC;void main(){o=vec4(uC.rgb*a,uC.a*min(a,1.));}`;

  // 마무리: 번지는 빛, 밝기 정리, 가장자리 어둡게, 띠 없애기
  S.blurF = HEAD + `in vec2 v;out vec4 o;uniform sampler2D uA;uniform vec2 uD;uniform float uCut;void main(){vec3 c=vec3(0);float w[5]=float[](.204,.18,.124,.066,.028);for(int i=-4;i<=4;i++){vec3 t=min(texture(uA,v+uD*float(i)).rgb,vec3(6.));if(uCut>0.){float m=max(t.r,max(t.g,t.b));t*=smoothstep(uCut,uCut*1.8,m);}c+=t*w[abs(i)];}o=vec4(c,1.);}`;
  S.endF = HEAD + `in vec2 v;out vec4 o;uniform sampler2D uA,uB,uC2;uniform float uBloom,uT,uAsp,uIn;
vec3 tone(vec3 c){float m=max(c.r,max(c.g,c.b));float k=m<.7?m:.7+.3*(1.-exp(-(m-.7)/.42));vec3 t=c*(k/max(m,1e-5));return mix(t,vec3(k),smoothstep(1.2,5.,m)*.55);}
void main(){vec3 c=texture(uA,v).rgb;c+=(texture(uB,v).rgb*.5+texture(uC2,v).rgb*.6)*uBloom;vec2 q=(v-.5)*vec2(min(uAsp,1.8)/1.8,1.);c*=1.-dot(q,q)*.42;c=tone(max(c,0.))*uIn;c=pow(c,vec3(1./2.2));
  float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));o=vec4(c+(n-.5)/255.,1.);}`;

  Object.assign(S, { HEAD, SKY });
  window.SeaShaders = S;
})();
