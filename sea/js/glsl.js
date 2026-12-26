// 바다의 셰이더: 하늘, 물, 섬과 배 그림, 갈매기, 등대 불빛, 비와 눈. y 가 위이고 카메라는 -z 를 봅니다.
(() => {
  'use strict';
  const { HEAD, SKY, quadV } = window.SeaShaders, S = { quadV };

  // 잔물결의 결: 이어 붙여도 이음매가 없는 한 장(높이와 두 방향 기울기, 거품 무늬)
  S.rippleF = HEAD + `in vec2 v;out vec4 o;
float r1(vec2 p,float n){p=mod(p,n);uvec2 q=uvec2(p)+uvec2(17u,43u)*uint(n);uint a=q.x*1597334677u^q.y*3812015801u;a^=a>>15;a*=2246822519u;a^=a>>13;return float(a>>8)/16777215.;}
vec2 g2(vec2 i,float n){float a=6.28318*r1(i,n);return vec2(cos(a),sin(a));}
float gn(vec2 p,float n){p*=n;vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(dot(g2(i,n),f),dot(g2(i+vec2(1,0),n),f-vec2(1,0)),u.x),mix(dot(g2(i+vec2(0,1),n),f-vec2(0,1)),dot(g2(i+1.,n),f-1.),u.x),u.y);}
float H(vec2 p){float s=0.,a=.5;for(float n=5.;n<90.;n*=2.){float g=gn(p+a*.37,n);s+=a*(.55-abs(g)*1.9);a*=.52;}return s;}
float W(vec2 p,float n){p*=n;vec2 i=floor(p),f=p-i;float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),c=i+g,d=g+vec2(r1(c,n),r1(c+7.,n))-f;float l=dot(d,d);if(l<a){b=a;a=l;}else b=min(b,l);}return sqrt(b)-sqrt(a);}
void main(){float e=1./512.,h=H(v),x=H(v+vec2(e,0))-H(v-vec2(e,0)),y=H(v+vec2(0,e))-H(v-vec2(0,e));vec2 w=v+vec2(gn(v,6.),gn(v+.5,6.))*.05;float f=1.-smoothstep(.0,.30,W(w,9.))*.65-smoothstep(0.,.34,W(w,23.))*.35;o=vec4(h*.8+.3,x*7.,y*7.,f);}`;

  /* 하늘: 별, 해와 달, 새털구름, 높은 구름 층 */
  S.skyF = HEAD + SKY + `
in vec2 v;out vec4 o;uniform mat3 uCam;uniform vec2 uTan;uniform float uStrat,uDrift,uPhase,uFlip,uStars,uMoonV,uMoonR,uPix;uniform sampler2D uRip;
float fb(vec2 p){return vn(p)*.5+vn(p*2.03+7.1)*.27+vn(p*4.1+3.7)*.15+vn(p*8.3+1.3)*.08;}
void main(){
  vec2 n=v*2.-1.;vec3 d=normalize(uCam*vec3(n*uTan,-1.));vec3 c=skyBase(d);vec2 a=vec2(atan(d.x,-d.z),asin(d.y));
  if(uStars>.01&&d.y>0.){for(int k=0;k<2;k++){float sz=k==0?.0032:.0068;vec2 g=a/sz+float(k)*31.,i=floor(g),f=g-i-.5;float r=h1(i+float(k)*71.);if(r>.968){vec2 q=vec2(h1(i+3.),h1(i+9.))*.6-.3;float m=fract(r*913.),s=length(f-q)*sz/uPix;c+=(k==0?.45:1.4)*(.2+m*m*m*1.6)*exp(-s*s*(k==0?1.1:.5))*(.75+.25*sin(uT*(1.+m*2.)+r*700.))*mix(vec3(.74,.85,1.),vec3(1.,.89,.74),fract(m*37.))*uStars*smoothstep(0.,.14,d.y);}}
    float band=d.x*.55+d.y*.9-.40,mw=exp(-band*band*22.)*fb(a*3.4+2.)*(.4+fb(a*9.));c+=vec3(.055,.068,.115)*mw*uStars*1.3;}
  // 별똥별: 가끔 하나씩
  if(uStars>.3){float e=floor(uT/23.),t=fract(uT/23.)*23.;if(t<1.1){vec2 b=vec2(a.x,d.y),s=vec2((h1(vec2(e,1.))-.5)*1.1,.3+.12*h1(vec2(e,5.))),dir=normalize(vec2(h1(vec2(e,9.))>.5?1.:-1.,-.42));vec2 q=b-s-dir*t*.34;float l=-dot(q,dir),w=abs(q.x*dir.y-q.y*dir.x);if(l>0.&&l<.13)c+=vec3(.9,.95,1.)*(1.-l/.13)*(1.-l/.13)*smoothstep(uPix*1.6,0.,w)*sin(t/1.1*3.14)*uStars*1.1;}}
  float clear=1.-smoothstep(.55,.95,uCover);
  float sc=acos(clamp(dot(d,uSun),-1.,1.)),sR=.0175;c=mix(c,max(c*1.25,uSunC*vec3(1.,.93,.78)*2.1)+vec3(.60,.46,.24),smoothstep(sR+uPix*1.3,sR-uPix*1.3,sc)*clear*smoothstep(-.03,0.,uSun.y+.02));
  // 달: 바다의 어두운 무늬와 차고 기우는 모양
  if(dot(d,uMoon)>.9&&uMoon.y>-.05){vec3 mx=normalize(cross(vec3(0,1,0),uMoon)),my=cross(uMoon,mx);vec2 i=vec2(-dot(d,mx),dot(d,my))/uMoonR;float r=length(i);
    if(r<1.05){vec3 N=vec3(i,sqrt(max(0.,1.-r*r)));float q=6.28318*uPhase,l=smoothstep(-.12,.22,N.x*sin(q)*uFlip-N.z*cos(q)),m=fb(i*1.7+7.),k=mix(.62,1.,smoothstep(.40,.62,m))*mix(.92,1.05,fb(i*6.+2.));
      c=mix(c,max(c,mix(c*1.05,vec3(1.,.965,.89)*k*mix(.80,1.,N.z),l)),clear*mix(.4,1.,uNight)*uMoonV*smoothstep(1.,1.-2.*uPix/uMoonR,r));}}
  // 새털구름: 바람에 길게 빗긴 결
  if(d.y>.015&&uStrat<.99){float D=1./(d.y+.10);vec2 p=vec2(d.x,-d.z)*D;p.x-=uDrift*.0009;vec2 q=mat2(.94,.34,-.34,.94)*p;q+=(vec2(fb(q*.9),fb(q*.9+5.))-.5)*1.1;float f=fb(vec2(q.x*.55,q.y*1.9))*.62+fb(vec2(q.x*1.6+4.,q.y*7.))*.38;
    float k=smoothstep(.46,.80,f)*smoothstep(.015,.16,d.y)*(1.-uStrat)*(1.-uNight*.8)*.62;c=mix(c,max(uHor,uMid)*1.08+uGlow*(.10+.45*pow(max(dot(d,uSun),0.),5.)),k);}
  // 높은 구름 층: 낮게 깔린 두꺼운 구름의 밑면
  if(uStrat>.01&&d.y>.004){float D=1./(d.y+.055);vec2 p=vec2(d.x,-d.z)*D+vec2(uDrift*.0016,0.);p+=(vec2(fb(p*.5),fb(p*.5+9.))-.5)*1.6;float f=fb(p*.62)*.6+fb(p*1.7+3.)*.4,g=fb(p*.62+vec2(.16,.10))*.6+fb(p*1.7+3.+vec2(.22,.14))*.4;
    float k=smoothstep(.98-uStrat*.80,1.14-uStrat*.66,f+.24)*uStrat;vec3 w=mix(uMid,uHor,.50)*(1.+(f-.5)*.62+(f-g)*1.9);w+=uGlow*pow(max(dot(d,uSun),0.),7.)*.3;c=mix(c,w,k*smoothstep(.004,.12,d.y)*.92);}
  o=vec4(c,1.);
}`;

  /* 물: 화면의 점마다 물결의 높이와 기울기를 구합니다. 긴 너울 아홉 겹에 잔물결의 결을 얹습니다 */
  S.seaF = HEAD + SKY + `
const int NW=9;in vec2 v;out vec4 o;uniform mat3 uCam;uniform vec2 uTan;uniform vec4 uW[NW];uniform float uPh[NW];uniform float uSwell,uPix,uRain,uIce,uLampI,uPierI,uBoatI,uWind;
uniform vec3 uEye,uDeep,uShal,uKeyC,uLamp,uPier,uCabin,uBoat;uniform mat4 uVP;uniform sampler2D uRef,uShore,uRip;uniform vec4 uShoreR;uniform vec2 uIsl;
vec3 wave(vec2 p,float s){vec3 r=vec3(0);for(int i=0;i<NW;i++){vec4 w=uW[i];float k=w.z,on=smoothstep(1.6,4.5,6.2832/k/s);if(on<=0.)continue;float a=dot(w.xy,p)*k+uPh[i],e=exp(sin(a)-1.),A=w.w*on*uSwell;r.x+=A*(e*2.-.92);r.yz+=w.xy*(A*2.*k*cos(a)*e);}return r;}
vec2 rip(vec2 p,float l,vec2 go){return texture(uRip,p/l+go*uT).yz;}
void main(){
  vec3 d=normalize(uCam*vec3((v*2.-1.)*uTan,-1.));float hz=smoothstep(uPix*.6,-uPix*.6,d.y+uPix*.2);if(hz<=0.)discard;d.y=min(d.y,-uPix*.35);
  float D=uEye.y/-d.y;vec2 p=uEye.xz+d.xz*D;float s=min(uPix*D*mix(1.,uEye.y>0.?D/uEye.y:1.,.22),60.);
  // 물결이 줄지어 보이지 않게 큰 결로 자리를 흔듭니다
  vec2 big=(texture(uRip,p/310.+uT*.0011).xw-.5);vec2 bend=big*9.;
  if(D<260.){float h=wave(p+bend,s).x;D=(uEye.y-h)/-d.y;p=uEye.xz+d.xz*D;}
  vec2 sh=(p-uIsl-uShoreR.xy)/uShoreR.zw;float dist=16.;if(all(greaterThan(sh,vec2(0)))&&all(lessThan(sh,vec2(1))))dist=texture(uShore,sh).r*16.;
  float calm=mix(.30,1.,smoothstep(0.,9.,dist));vec3 w=wave(p+bend,s)*calm;
  float gust=.55+.9*smoothstep(.30,.75,texture(uRip,p/190.+vec2(uT*.0032,uT*.0014)).x),chop=(.32+.55*clamp(uSwell-.55,0.,1.))*gust*mix(.6,1.,calm);
  vec2 q=mat2(.86,.51,-.51,.86)*p,n=(rip(p,17.,vec2(.021,.013))*1.25+rip(q,7.3,vec2(-.030,.041))*.95+rip(p.yx,2.9,vec2(.071,-.052))*.55)*chop;
  if(D<90.)n+=rip(q.yx,1.05,vec2(-.13,.11))*.26*chop*smoothstep(90.,25.,D);
  if(uRain>.01)n+=(vec2(texture(uRip,p/.9+vec2(uT*.7,uT*.31)).x,texture(uRip,p.yx/.8-vec2(uT*.41,uT*.63)).x)-.55)*.30*uRain*smoothstep(110.,12.,D);
  n*=1./(1.+s*.10);float so0=mix(.10,.01,smoothstep(20.,240.,D));vec3 N=normalize(vec3(-w.y-n.x,1.,-w.z-n.y)),P=vec3(p.x,w.x,p.y),V=-d,R=reflect(d,N);R.y=sqrt(R.y*R.y+so0*so0);R=normalize(R);
  float nv=dot(N,V),so=mix(.17,.02,smoothstep(20.,240.,D));nv=sqrt(nv*nv+so*so);float F=.02+.98*pow(1.-min(nv,1.),5.);F=min(F,mix(.86,.62,smoothstep(150.,1500.,D)));
  // 먼 물결은 여러 기울기가 한 점에 모이므로 조금 더 위쪽 하늘이 비칩니다
  vec3 sky=skyBase(normalize(R+vec3(0.,.10*smoothstep(20.,500.,D),0.)));
  vec4 c=uVP*vec4(p.x,0.,p.y,1.);vec2 uv=c.xy/c.w*.5+.5;float near=clamp(60./D,.12,1.);uv+=vec2((N.x-(-w.y)*.5)*.16,-abs(N.z)*.13)*near;vec4 ref=texture(uRef,clamp(uv,.002,.998));sky=mix(sky,ref.rgb/max(ref.a,.001),clamp(ref.a,0.,1.)*mix(.92,.5,smoothstep(110.,420.,D)));
  float tex=texture(uRip,p/23.+vec2(uT*.004)).x;
  vec3 body=mix(uDeep,uShal,exp(-dist*.42)*.85);body*=.9+.3*tex;body+=uShal*(max(w.x,0.)*.42+max(0.,dot(N.xz,normalize(uSun.xz+1e-4)))*.10);
  vec3 col=mix(body,sky,F);float open=1.-smoothstep(.5,.95,uCover);
  // 햇빛과 달빛의 길: 물결마다 부서지는 반짝임
  float rough=mix(1.,.45,smoothstep(20.,400.,D)),sp=max(dot(R,uSun),0.),gl=.35+1.5*smoothstep(.45,.95,texture(uRip,p/3.1+vec2(uT*.09,-uT*.07)).x);
  col+=uSunC*(pow(sp,700.*rough)*6.*gl+pow(sp,90.*rough)*.42+pow(sp,10.)*.035)*open*smoothstep(-.06,.03,uSun.y);
  float mp=max(dot(R,uMoon),0.);col+=uMoonC*(pow(mp,420.*rough)*1.7*gl+pow(mp,46.*rough)*.12)*open;
  vec3 l=uLamp-P;float ld=length(l);col+=vec3(1.,.72,.36)*uLampI*pow(max(dot(R,l/ld),0.),420.)*1.7*gl;
  l=uPier-P;ld=length(l);col+=vec3(1.,.6,.25)*uPierI*(pow(max(dot(R,l/ld),0.),190.)*1.2*gl+.35/(6.+ld*ld));
  l=uCabin-P;ld=length(l);col+=vec3(1.,.6,.27)*uPierI*pow(max(dot(R,l/ld),0.),150.)*.5*gl;
  l=uBoat-P;ld=length(l);col+=vec3(1.,.62,.28)*uBoatI*pow(max(dot(R,l/ld),0.),260.)*1.3*gl;
  // 거품: 물가에서 밀려오고 물러나는 띠, 바람이 셀 때 부서지는 물마루
  vec3 white=uHor*.42+uMid*.22+uKeyC*.36+.010;float web=texture(uRip,p/6.5+big*.3+vec2(uT*.006,-uT*.004)).w*.62+texture(uRip,q/2.6-vec2(uT*.010,uT*.007)).w*.38;
  if(dist<9.){float t=uT*.42+vn(p*.12)*7.,run=.55+.45*sin(t),edge=dist-.25,a=smoothstep(1.35+run*.9,.05,edge)*.95,b=smoothstep(.55,0.,abs(edge-2.6-1.5*fract(t*.159)))*(1.-fract(t*.159))*.55;float f=a*smoothstep(.98-a*.85,1.10-a*.45,web+.18)+b*smoothstep(.55,.80,web);col=mix(col,white,clamp(f,0.,1.)*.88);}
  float crest=smoothstep(.62,1.02,w.x/uSwell*1.6+tex*.5)*smoothstep(.95,1.35,uSwell)*smoothstep(260.,40.,D);col=mix(col,white,crest*smoothstep(.50,.80,web)*.7);
  // 얼음: 물에 뜬 조각. 가장자리는 둥글고, 옆면은 푸른 그늘이 집니다
  if(uIce>.01){vec2 a=(p+big*2.5+vec2(uT*.03,0.))/2.3,i=floor(a),f=a-i;float m=9.,m2=9.;vec2 id=i;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),k=i+g,e=g+vec2(h1(k),h1(k+19.))*.8+.1-f;float z=length(e)*(.75+.6*h1(k+5.));if(z<m){m2=m;m=z;id=k;}else m2=min(m2,z);}
    float pack=vn(id*.085+3.)*.72+h1(id+3.)*.28,keep=smoothstep(.0,.05,pack-(1.-uIce*.37))*smoothstep(2.4,5.,dist),gap=min(m2-m,.95-m*1.15),e=clamp(s*.8,.03,.4),rim=smoothstep(.10,.10+e,gap)*keep,top=smoothstep(.17,.17+e,gap)*keep;
    vec3 snow=(uHor*.30+uMid*.24+uKeyC*.30)*(.80+.30*tex);col=mix(col,mix(uShal*1.2+white*.22,snow,top),rim*smoothstep(420.,110.,D)*.92);}
  col=haze(col,d,D);o=vec4(col*hz,hz);
}`;

  /* 섬, 배, 먼 섬, 구름: 빛을 나눠 찍은 그림에 지금의 빛을 입힙니다 */
  S.plateV = HEAD + `uniform mat4 uVP,uM;uniform vec4 uBox,uAt;uniform vec2 uSheet;out vec2 vT;out vec3 vP;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vec4 w=uM*vec4(mix(uBox.xz,uBox.yw,q),0.,1.);vP=w.xyz;vT=(uAt.xy+vec2(q.x,1.-q.y)*uAt.zw)/uSheet;gl_Position=uVP*w;}`;
  S.plateF = HEAD + SKY + `
in vec2 vT;in vec3 vP;out vec4 o;uniform sampler2D uA,uB,uC,uD,uE;uniform vec3 uEye,uKeyC,uAmbU,uAmbD,uSunMix,uLeaf;uniform float uSunGain,uLampOn,uSnowCap,uRain,uMirror,uTempT,uGlowN,uFade,uBeam,uKind,uLeafOn,uLevel,uParty;
float fb(vec2 p){return vn(p)*.55+vn(p*2.1+5.)*.3+vn(p*4.3+9.)*.15;}
void main(){
  float A=texture(uE,vT).r;if(A<.004)discard;vec3 V=vP-uEye;float D=length(V);V/=D;vec3 b=texture(uB,vT).rgb,k=texture(uC,vT).rgb;b*=b*1.6;k.xy*=k.xy*vec2(1.6,4.);float sun=dot(b,uSunMix);
  if(uKind>1.5){ // 구름
    vec3 c=uKeyC*sun*1.12+mix(uMid,uHor,.35)*k.x*.62+uAmbU*k.x*.22;float gray=smoothstep(.55,.95,uCover);c=mix(c,skyBase(V)*(.78+.30*k.x),gray*.80);c+=uGlow*pow(max(dot(V,uSun),0.),6.)*.35*(1.-gray)*(1.-A*.6);float f=1.-exp(-D*(uHaze*.55+.00016));c=mix(c,skyBase(V),f);
    A*=uFade*(uMirror>.5?.55:1.);o=vec4(c*A,A);return;}
  vec4 m=texture(uD,vT);vec3 a=texture(uA,vT).rgb;float lum=dot(a,vec3(.3,.55,.15));
  a=mix(a,uLeaf*clamp(lum/.10,.25,2.6)*.95,m.g*uLeafOn);
  float green=smoothstep(1.04,1.25,a.g/max(a.r,.001))*step(a.b,a.g)*(1.-m.g*uLeafOn);a=mix(a,a*mix(vec3(1.35,.98,.72),vec3(.92,1.10,.80),uTempT),green*.7);
  float glow=smoothstep(.25,.6,k.z);
  if(uSnowCap>.01){vec2 q=vP.xy*(uKind>.5?.12:1.1);float n=fb(q)*.6+fb(q*3.7)*.4,s=smoothstep(1.06-uSnowCap*.86,1.18-uSnowCap*.80,m.r*.80+n*.46)*(1.-glow);a=mix(a,vec3(.82,.86,.93),s*.94);}
  a*=1.-uRain*.34*(.4+.6*m.r);
  vec3 c=a*(uKeyC*sun*uSunGain+mix(uAmbD,uAmbU,.35+.65*clamp(k.x,0.,1.))*k.x*1.12+vec3(1.,.56,.25)*k.y*uLampOn*.62);
  c+=mix(uHor,uMid,.5)*uRain*m.r*k.x*.05;
  vec3 dark=vec3(.018,.022,.028)+skyBase(normalize(vec3(V.x,.22,-V.z)))*.13;c=mix(c,dark+a*uGlowN*(2.1+uBeam*smoothstep(.72,.95,k.z)),glow);
  // 크리스마스: 나뭇잎에 감긴 작은 전구. 칸마다 하나씩, 잎이 있는 자리에만 켭니다
  if(uParty>.01&&uKind<.5){vec2 M=vec2(46.9,33.4),g=vT*M/.66,i=floor(g);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 j=i+vec2(x,y),p=(j+vec2(h1(j+3.),h1(j+11.)))*.66/M;float r=h1(j+23.),d=length((vT-p)*M);if(d>.42||r<.12)continue;
    vec3 t=textureLod(uA,p,1.).rgb;float fir=step(t.r*1.55,t.g)*step(t.r*.68,t.b)*step(t.b,t.g*.66)*step(t.r,.065),on=max(smoothstep(.35,.7,textureLod(uD,p,1.).g),fir)*smoothstep(.3,.6,textureLod(uE,p,1.).r)*(.62+.38*sin(uT*(.7+r*1.6)+r*60.));
    float q=fract(r*17.3);vec3 e=q<.50?vec3(1.,.66,.26):q<.67?vec3(1.,.09,.05):q<.82?vec3(.08,.80,.22):q<.92?vec3(.14,.34,1.):vec3(1.,.95,.86);c+=e*on*uParty*(exp(-d*d*170.)*3.2+exp(-d*d*24.)*.40);}}
  // 물에 닿는 자리: 물결 따라 오르내리고, 바로 위는 젖어 있습니다
  if(uKind<.5){float l=.10+.10*sin(uT*.55+vP.x*.35)+.10*(vn(vec2(vP.x*1.7,uT*.35))-.5),h=m.b*1.5;A*=smoothstep(l-.05,l+.07,h);c*=mix(.55,1.,smoothstep(l,l+.38,h));}
  else if(uKind<1.5){float h=vP.y-uLevel-.07*(vn(vec2(vP.x*2.6,uT*.8))-.5);if(uMirror<.5)A*=smoothstep(-.03,.05,h);else if(vP.y<0.)A=0.;}
  if(uMirror>.5)A*=mix(1.,.28,smoothstep(130.,520.,D));A*=uFade;o=vec4(haze(c,V,D)*A,A);
}`;

  // 갈매기: 날갯짓하는 모양을 식으로 그립니다. uF: 날개의 들림, uBank: 기울기
  S.gullV = HEAD + `uniform mat4 uVP;uniform vec3 uAt,uEye;uniform vec4 uF;out vec2 q;out vec3 vP;void main(){vec2 u=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=u;float c=cos(uF.y),s=sin(uF.y);vec2 r=mat2(c,s,-s,c)*(u*vec2(uF.z,uF.z*.62));vP=uAt+vec3(r,0.);gl_Position=uVP*vec4(vP,1.);}`;
  S.gullF = HEAD + SKY + `in vec2 q;in vec3 vP;out vec4 o;uniform vec4 uF;uniform vec3 uEye,uKeyC,uAmbU,uAmbD;uniform float uFade;
void main(){float x=abs(q.x),y=q.y*.62,e=fwidth(q.x)*1.2,f=uF.x,arm=min(x,.42),tip=max(x-.42,0.);float mid=arm*(.42+f*.72)+tip*(f*.95-.34)-tip*tip*.35-.05;float w=mix(.062,.050,x)*smoothstep(1.,.80,x)*(1.-.35*smoothstep(.0,.10,x)*smoothstep(.2,.1,x))+.004;float a=smoothstep(w+e,w-e,abs(y-mid));
  vec2 b=(vec2(q.x,y)-vec2(0.,-.045))/vec2(.070,.085);float bd=smoothstep(1.+e*12.,1.-e*12.,length(b));float A=max(a*step(x,.99),bd);if(A<.01)discard;
  float up=smoothstep(-w,w,y-mid),dk=smoothstep(.80,.88,x);vec3 base=mix(vec3(.80,.81,.82),vec3(.055),dk*(1.-bd));base=mix(base,base*vec3(.74,.78,.84),(1.-bd)*up*.45);vec3 c=base*(uKeyC*mix(.30,.62,mix(up,.8,bd))+mix(uAmbD,uAmbU,mix(up,.55,bd)));vec3 V=vP-uEye;float D=length(V);A*=uFade;o=vec4(haze(c,V/D,D)*A,A);}`;

  // 고래가 뿜는 물안개
  S.mistF = HEAD + SKY + `in vec2 vT;in vec3 vP;out vec4 o;uniform vec3 uEye,uKeyC,uAmbU;uniform float uFade,uLevel;void main(){vec2 p=vec2(vT.x*2.-1.,1.-vT.y);float t=uLevel,h=p.y/max(.05,min(1.,t*2.6)),w=.10+.62*p.y*p.y+.25*t*p.y;float n=vn(vec2(p.x*7.,p.y*6.-t*9.))*.6+vn(vec2(p.x*17.,p.y*15.-t*17.))*.4;float a=smoothstep(1.,.15,abs(p.x)/w)*smoothstep(1.,.55,h)*smoothstep(.12+t*.5,.75,n+.35*(1.-p.y))*smoothstep(0.,.04,p.y);a*=uFade*.85;vec3 V=vP-uEye;float D=length(V);o=vec4(haze(uAmbU*.8+uKeyC*.45,V/D,D)*a,a);}`;

  // 등대 불빛
  S.beamV = HEAD + `uniform mat4 uVP;uniform vec3 uLamp,uEye;uniform float uAng;out vec2 q;void main(){int i=gl_VertexID%6,b=gl_VertexID/6;vec2 u=i==0?vec2(0,-1):(i==1||i==3)?vec2(1,-1):(i==2||i==5)?vec2(0,1):vec2(1,1);q=u;float a=uAng+float(b)*3.14159;vec3 d=vec3(sin(a),-.035,cos(a));vec3 p=uLamp+d*(.4+u.x*95.);vec3 s=normalize(cross(d,uLamp-uEye));p+=s*u.y*(.45+u.x*7.);gl_Position=uVP*vec4(p,1.);}`;
  S.beamF = HEAD + `in vec2 q;out vec4 o;uniform float uI;void main(){float e=max(1.-q.y*q.y,0.);o=vec4(vec3(1.,.86,.6)*uI*e*e*pow(clamp(1.-q.x,0.,1.),2.2),0.);}`;

  // 비와 눈
  S.fallV = HEAD + `uniform mat4 uVP;uniform float uT,uRainy,uWind;uniform vec3 uEye;out float a;out vec2 q;
float h(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){float n=float(gl_InstanceID);vec3 r=vec3(h(n+.1),h(n+.37),h(n+.73));vec3 B=vec3(54.,24.,46.);float sp=uRainy>.5?17.+r.x*5.:1.1+r.x*.7;
  vec3 p=vec3(r.x*B.x+uT*uWind*(uRainy>.5?1.5:.5),r.y*B.y-uT*sp,r.z*B.z);if(uRainy<.5){p.x+=sin(uT*.6+r.y*30.)*.7;p.z+=cos(uT*.5+r.x*30.)*.5;}
  p=mod(p,B)-vec3(B.x*.5,3.,B.z+5.);p.y+=uEye.y-8.;
  vec2 u=vec2(gl_VertexID&1,gl_VertexID>>1)-.5;q=u*2.;vec2 z=uRainy>.5?vec2(.020,.75):vec2(.075+.06*r.z);vec3 o=vec3(u*z,0.);o.x-=o.y*(uRainy>.5?uWind*.05:0.);
  a=smoothstep(51.,38.,-p.z)*smoothstep(4.,9.,-p.z);gl_Position=uVP*vec4(p+o,1.);}`;
  S.fallF = HEAD + `in float a;in vec2 q;out vec4 o;uniform vec4 uC;uniform float uRainy;void main(){float k=uRainy>.5?(1.-q.x*q.x)*(1.-abs(q.y)):smoothstep(1.,.25,length(q));o=vec4(uC.rgb,uC.a*a*k);}`;
  window.SeaGL = S;
})();
