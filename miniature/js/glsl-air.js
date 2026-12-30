// 셰이더 2: 하늘, 구름, 안개, 강, 비와 눈, 불꽃
(() => {
  'use strict';
  const S = window.MiniGL, { HEAD, MATH, LIT } = S;
  const PUFF = `uniform sampler3D uPuff;uniform vec4 uCl,uCw,uFog; // uCl 아래, 위, 덮인 정도, 1/크기 · uCw 바람 xz, 원판 반지름(0이면 끝없이), 짙기 · uFog 짙기, 높이, 덩어리, 먼 안개
float cloud(vec3 p,bool fine){float h=(p.y-uCl.x)/(uCl.y-uCl.x);if(h<=0.||h>=1.)return 0.;float cov=uCl.z;if(uCw.z>0.){cov*=smoothstep(uCw.z,uCw.z*.70,length(p.xz));cov=min(cov,mix(.33,1.,smoothstep(.02,-.62,dot(p.xz,normalize(uEye.xz+1e-3))/uCw.z)));} // 원판 위에서는 보는 쪽을 틔우고, 짙은 구름은 뒤로 몹니다

  vec3 q=(vec3(p.x+uCw.x,p.y*1.3,p.z+uCw.y)*uCl.w).xzy;vec4 n=texture(uPuff,q);float base=n.r*.70+n.g*.30,pr=smoothstep(0.,.14,h)*smoothstep(1.,.30,h);float d=base*(.35+.65*pr)-(1.-cov);if(d<=0.)return 0.;d*=smoothstep(0.,.10,h)*smoothstep(1.,.72,h);
  if(fine){vec4 m=texture(uPuff,q*4.1+vec3(uT*.003,0.,-uT*.004));d-=(1.-(m.g*.62+m.b*.38))*.17*(1.-sat(d*2.));}return sat(d*3.6);}
void cyl(vec3 o,vec3 d,float r,inout float a,inout float b){float A=max(dot(d.xz,d.xz),1e-6),B=dot(o.xz,d.xz),C=dot(o.xz,o.xz)-r*r,D=B*B-A*C;if(D<=0.){b=a-1.;return;}D=sqrt(D);a=max(a,(-B-D)/A);b=min(b,(-B+D)/A);}
void slab(vec3 o,vec3 d,float y0,float y1,inout float a,inout float b){float k=abs(d.y)<1e-4?(d.y<0.?-1e-4:1e-4):d.y,p=(y0-o.y)/k,q=(y1-o.y)/k;a=max(a,min(p,q));b=min(b,max(p,q));}
`;
  const DOME = `uniform vec3 uZen,uSunG;
vec3 dome(vec3 d){float y=max(d.y,0.),mu=dot(d,uSunD);vec3 c=mix(uHor,uZen,1.-exp(-y*3.3));return c+uSunG*(.32*pow(mu*.5+.5,5.)*exp(-y*2.6)+.20*pow(max(mu,0.),40.));}
`;
  const MARCH = `
vec4 clouds(vec3 o,vec3 d,float tm,float j,int N){float a=0.,b=tm;slab(o,d,uCl.x,uCl.y,a,b);if(uCw.z>0.)cyl(o,d,uCw.z,a,b);else b=min(b,14000.);if(b<=a||uCl.z<.02)return vec4(0,0,0,1);
  float len=min(b-a,(uCl.y-uCl.x)*7.),st=len/float(N),T=1.,mu=dot(d,uSunD),ph=mix(hg(mu,.72),hg(mu,-.18),.42),sc=(uCl.y-uCl.x)*.012;vec3 c=vec3(0);float far=0.;
  for(int i=0;i<N;i++){float t=a+(float(i)+j)*st;vec3 p=o+d*t;float den=cloud(p,true);if(den<=0.)continue;float tau=0.;for(int k=0;k<4;k++){float s=(float(k)+.5)*(float(k)+1.)*7.*sc;tau+=cloud(p+uSunD*s,false)*(float(k)*2.+2.)*7.*sc;}tau*=uCw.w;
    float h=sat((p.y-uCl.x)/(uCl.y-uCl.x)),ts=exp(-tau)*.95+.30*exp(-tau*.22)+.10*exp(-tau*.06);vec3 l=uSunC*ts*ph*1.15*(1.-.55*exp(-den*uCw.w*st*2.))+mix(uDn*1.5+uUp*.32,uUp*1.18,h)*(.45+.55*h);l*=1.-uWx.z*(uCw.z>0.?.46*(1.-.45*h):.22);
    if(uLamp>.01&&uCw.z>0.)l+=vec3(1.,.58,.28)*uLamp*.030*(1.-h);for(int k=0;k<4;k++)if(uBoom[k].w>0.){vec3 e=uBoom[k].xyz-p;l+=uBoomC[k]*uBoom[k].w*.35/(dot(e,e)+2500.);}
    float dT=exp(-den*uCw.w*st);c+=T*(1.-dT)*l;far+=T*(1.-dT)*t;T*=dT;if(T<.02)break;}
  if(uCw.z<=0.&&T<.999){float t=far/max(1.-T,1e-3),f=1.-exp(-t*.00011);c=mix(c,dome(vec3(d.x,max(d.y,0.)*.6,d.z))*(1.-T),f);}return vec4(c,T);}
`;
  // 입체 잡음: r 큰 뭉치, g b a 점점 잔 알갱이. 이어 붙여도 티가 나지 않습니다
  S.puff = HEAD + `in vec2 q;out vec4 o;uniform float uW;
vec3 h3(vec3 p){uvec3 v=uvec3(ivec3(p)+4096);v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return vec3(v)*(1./4294967296.);}
float wor(vec3 p,float n){p*=n;vec3 c=floor(p),f=p-c;float m=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),r=g+h3(mod(c+g,n))-f;m=min(m,dot(r,r));}return 1.-sqrt(m);}
float per(vec3 p,float n){p*=n;vec3 c=floor(p),f=p-c,w=f*f*f*(f*(f*6.-15.)+10.);float s=0.;for(int i=0;i<8;i++){vec3 g=vec3(i&1,(i>>1)&1,(i>>2)&1),e=normalize(h3(mod(c+g,n)+vec3(0.,0.,n*3.))-.5);vec3 k=mix(1.-w,w,g);s+=dot(e,f-g)*k.x*k.y*k.z;}return s;}
void main(){vec3 p=vec3(q,uW);float a=0.,m=1.;for(int i=0;i<4;i++){a+=per(p,4.*exp2(float(i)))*m;m*=.5;}a=clamp(a*.75+.5,0.,1.);float w1=wor(p,4.)*.625+wor(p,8.)*.25+wor(p,16.)*.125,w2=wor(p,8.)*.625+wor(p,16.)*.25+wor(p,32.)*.125,w3=wor(p,16.)*.7+wor(p,32.)*.3;float pw=clamp((a-(w1-1.))/(2.-w1)*1.35-.30,0.,1.);o=vec4(clamp(mix(pw,w1,.45)*1.25-.05,0.,1.),w1,w2,w3);}`;
  // 구름이 땅에 드리우는 그늘
  S.shade = HEAD + LIT + PUFF + `in vec2 q;out vec4 o;void main(){vec3 p=vec3((q.x-.5)*uSpan,0.,(q.y-.5)*uSpan);float a=0.,b=1e5;slab(p,uSunD,uCl.x,uCl.y,a,b);if(uCl.z<.02||uSunD.y<.03){o=vec4(1.);return;}float t=0.,s=(b-a)/9.;for(int i=0;i<9;i++)t+=cloud(p+uSunD*(a+(float(i)+.5)*s),false);t=exp(-t*min(s,40.)*uCw.w*.55);o=vec4(mix(1.,t,.86));}`;
  // 유리와 물에 비치는 둘레: 하늘과 구름, 그리고 이웃 건물의 실루엣
  S.env = HEAD + LIT + PUFF + DOME + MARCH + `in vec2 q;out vec4 o;void main(){float a=(q.x-.5)*TAU,e=(q.y-.5)*PI;vec3 d=vec3(cos(a)*cos(e),sin(e),sin(a)*cos(e));vec3 c=dome(vec3(d.x,abs(d.y),d.z));
  if(d.y>.02){vec4 k=clouds(vec3(0,30,0),d,1e5,.5,9);c=c*k.a+k.rgb;}
  float g=q.x*150.,id=floor(g),h=.03+.25*pow(hs(vec2(id,2.)),2.2)+.07*hs(vec2(floor(g/5.),5.)),m=smoothstep(h+.012,h-.012,e);vec3 b=(uUp*.42+uSunC*.09*(.4+.6*hs(vec2(id,9.))))*mix(.32,.62,hs(vec2(id,4.)));vec2 w=vec2(fract(g)*4.,e*190.);b+=vec3(1.,.70,.40)*uLamp*.42*step(.60,hs(floor(w)+id*7.))*step(.25,fract(w.x))*step(.3,fract(w.y));b=mix(b,uHor,.25);
  c=mix(c,b,m);if(d.y<0.)c=mix(c,uDn*.9+uUp*.10+vec3(1.,.60,.30)*uLamp*.10,smoothstep(0.,-.12,d.y));o=vec4(min(c,vec3(30.)),1.);}`;

  /* ---- 안개와 구름 ---- 반 크기로 그려 합칩니다 */
  S.air = HEAD + LIT + PUFF + DOME + MARCH + `in vec2 q;out vec4 o;uniform sampler2D uZ;uniform mat4 uInv;uniform float uR;uniform int uN;
float tap(vec3 p){vec3 c=(uSM*vec4(p,1.)).xyz*.5+.5;float s=any(lessThan(c.xy,vec2(0)))||any(greaterThan(c.xy,vec2(1)))?1.:texture(uShadow,vec3(c.xy,c.z-.0006));return s*cloudSh(p);}
void main(){float z=textureLod(uZ,q,0.).r;vec4 b=uInv*vec4(q*2.-1.,z*2.-1.,1.);vec3 d=b.xyz/b.w-uEye;float tm=length(d);d/=tm;if(z>.99997)tm=1e5;float j=jit();vec3 c=vec3(0);float T=1.;
  // 땅에 깔리는 안개
  float a=0.,e=min(tm,uDial>.5?1e5:2600.);float top=uFog.y*4.5;if(uDial>.5){cyl(uEye,d,uR,a,e);slab(uEye,d,-3.5,top,a,e);}
  if(e>a&&uFog.x+uFog.w>1e-7){float mu=dot(d,uSunD),ph=mix(hg(mu,.62),hg(mu,-.1),.45);vec3 am=uDial>.5?uUp*.95+uHor*.20:dome(normalize(vec3(d.x,max(d.y,0.)*.4+.02,d.z)));float N=float(uN);
    for(int i=0;i<uN;i++){float s0=(float(i))/N,s1=(float(i)+1.)/N;if(uDial<=.5){s0*=s0;s1*=s1;}float t=mix(a,e,mix(s0,s1,j)),st=(e-a)*(s1-s0);vec3 p=uEye+d*t;float lm=1.;if(uFog.z>0.){vec4 n=texture(uPuff,vec3(p.x+uCw.x*.6,p.z+uCw.y*.6,p.y*2.+uT*1.2)*uCl.w*1.7);lm=mix(1.,smoothstep(.30,.78,n.r*.65+n.g*.35)*1.7,uFog.z);}
      float den=uFog.x*exp(-max(p.y,0.)/uFog.y)*lm+uFog.w;if(uDial>.5)den*=smoothstep(uR,uR*.86,length(p.xz));vec3 ld,l=am+uSunC*ph*tap(p)*(uDial>.5?.55:.85);if(uLamp>.01)l+=lampAt(p,ld)*uLamp*.55+textureLod(uGlow,p.xz/uSpan+.5,4.).rgb*uLamp*exp(-max(p.y,0.)/30.)*.28;for(int k=0;k<4;k++)if(uBoom[k].w>0.){vec3 v=uBoom[k].xyz-p;l+=uBoomC[k]*uBoom[k].w*.18/(dot(v,v)+900.);}
      float dT=exp(-den*st);c+=T*(1.-dT)*l;T*=dT;if(T<.01)break;}}
  vec4 k=clouds(uEye,d,tm,j,uN*2);if(uEye.y>uCl.y){c=k.rgb+k.a*c;}else{c=c+T*k.rgb;}o=vec4(c,T*k.a);}`;

  /* ---- 강 ---- 뒤집어 찍은 그림을 물결로 흔들어 비춥니다 */
  S.waterV = HEAD + `uniform mat4 uVP;uniform float uR,uY;out vec3 vP;void main(){float a=float(gl_VertexID/3*2+(gl_VertexID%3==2?2:0))*3.14159265/64.;vec2 p=gl_VertexID%3==0?vec2(0):vec2(sin(a),cos(a))*uR;vP=vec3(p.x,uY,p.y);gl_Position=uVP*vec4(vP,1.);}`;
  S.waterF = HEAD + `in vec3 vP;out vec4 o;` + LIT + `uniform sampler2D uRef;uniform vec2 uRes;uniform float uMirror,uIce;
void main(){vec3 V=vP-uEye;float D=length(V);V/=D;vec2 w=vP.xz;float px=max(length(dFdx(w)),length(dFdy(w)));mat2 A=mat2(.80,.60,-.60,.80),B=mat2(.28,.96,-.96,.28);float f1=smoothstep(3.6,.5,px),f2=smoothstep(1.1,.15,px),f3=smoothstep(.35,.04,px);
  vec2 s=(texture(uNoise,A*w/143.+vec2(uT*.0021,uT*.0013)).rg-.5)*.045+(texture(uNoise,B*w/61.+vec2(uT*.006,-uT*.004)).gb-.5)*.075;s+=(texture(uNoise,A*w/23.7-vec2(uT*.013,uT*.008)).rg-.5)*.15*f1;s+=(texture(uNoise,B*w/8.3+vec2(-uT*.022,uT*.026)).gr-.5)*.21*f2;s+=(texture(uNoise,A*B*w/2.9+vec2(uT*.05,-uT*.034)).bg-.5)*.20*f3;
  if(uWx.z>.02)s+=rings(w)*uWx.z*.055*smoothstep(.12,.02,px)+(vec2(hs(floor(w*1.7)+floor(uT*9.)),hs(floor(w*1.7)-floor(uT*9.)))-.5)*.10*uWx.z*f1;
  float gust=smoothstep(.42,.64,texture(uNoise,vec2(w.x*.0021+w.y*.0009,w.y*.0085-w.x*.0011)+uT*.0007).a);s*=mix(.55,1.45,gust);vec3 N=normalize(vec3(s.x,1.,s.y));float nv=max(dot(N,-V),.02),F=.022+.978*pow(1.-nv,5.),ro=mix(.24,.09,f1)+uWx.z*.08+gust*.10;vec3 R=reflect(V,N);R.y=abs(R.y);vec4 big=texture(uNoise,w/310.+uT*.0004);
  vec3 r=env(R,ro*.8);if(uMirror>.5){vec2 q=gl_FragCoord.xy/uRes+vec2(s.x,s.y*1.5)*min(70./D+.02,.55);float st=(.035+.10*(1.-V.y*V.y))*min(90./D+.12,1.),j=jit();vec4 m=vec4(0);for(int i=0;i<6;i++)m+=textureLod(uRef,q+vec2((fract(j*5.+float(i)*.618)-.5)*st*.16,((float(i)+j)/6.-.45)*st),1.2);m/=6.;r=r*(1.-m.a)+m.rgb;}
  float sh=shadow(vP,vec3(0,1,0));vec4 S4=sky(vP,vec3(0,1,0));float bk=abs(w.y-215.-46.*sin(w.x/250.+.9)),shal=smoothstep(46.,77.,bk+(big.g-.5)*22.);vec3 deep=mix(vec3(.007,.040,.050),vec3(.020,.082,.082),smoothstep(.25,.8,big.a));deep=mix(deep,vec3(.045,.120,.098),shal*.62);deep=mix(deep,vec3(.030,.052,.046),uSe.w*.55);
  vec3 li=uUp*S4.z+uSunC*max(uSunD.y,0.)*sh*.8;vec3 c=deep*li*1.15+deep*lamps(vP,vec3(0,1,0))*uLamp;c=mix(c,r*mix(.55,1.,S4.z),min(F*1.05+.03+gust*.035,1.));if(uSunD.y>0.)c+=uSunC*sh*ggx(N,V,uSunD,mix(.30,.13,f1))*(F+.02)*2.2;c+=deep*boom(vP,vec3(0,1,0));
  // 겨울 강가의 살얼음과 그 위의 눈
  if(uIce>.01){float e=texture(uNoise,w/57.).a*.55+texture(uNoise,w/13.).g*.45,bk=smoothstep(.55,.97,1.-S4.z)*.0;float ic=smoothstep(.70-.20*uIce,.72-.20*uIce,e+bk);float cr=smoothstep(.03,.0,abs(texture(uNoise,w/21.).r-.5));vec3 ib=mix(vec3(.34,.42,.45),vec3(.78,.82,.88),uWx.y*.8*smoothstep(.40,.60,texture(uNoise,w/9.).a+.1))*(1.-cr*.35);vec3 il=ib*(uUp*S4.z+uSunC*max(uSunD.y,0.)*sh+lamps(vP,vec3(0,1,0))*uLamp);il=mix(il,r,.10+.4*F);c=mix(c,il,ic*.92);}
  o=vec4(min(c,vec3(60.)),.35);}`;

  /* ---- 바탕 ---- 도시를 볼 때는 눈금이 새겨진 바닥과 벽과 큰 글자, 들어갔을 때는 하늘과 산과 끝없는 도시 */
  S.backV = HEAD + `out vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,.99998,1.);}`;
  // 글자는 textureGrad 로 읽습니다. if 안에서 그냥 읽으면 네모 테두리의 점이 엉뚱하게 흐린 단계를 집어 가는 선이 생깁니다.
  const BACK = `in vec2 q;out vec4 o;` + LIT + DOME + `uniform mat4 uInv,uVP;uniform float uFloor,uRim,uHour,uTitle,uRing,uNight,uMoonP,uR;uniform vec4 uBox;uniform vec3 uInk,uWord,uHot,uMoonD;uniform sampler2D uName,uText;uniform vec4 uSpots[2],uDig;uniform float uDigN; // uDig 숫자 넷, uDigN 자릿수(0이면 이름)


/* 원판 밖으로 이어지는 도시: 18미터 칸마다 상자 하나. 눈길을 칸에서 칸으로 옮기며 처음 부딪히는 벽과 지붕을 찾습니다 */
const mat2 TURN=mat2(.9613,.2756,-.2756,.9613);const float CELL=18.,TALL=104.;uniform int uFar;uniform float uOut,uReach;
float stream(vec2 p){return abs(p.y-(215.+46.*sin(p.x/250.+.9)))-78.;}
// 갈래: 0 길, 1 낮은 집, 2 아파트, 3 빌딩, 4 풀밭, 5 강
float lot(vec2 id,out vec4 b,out float kind,out float sd){vec2 m=mod(id,vec2(9.,7.)),k=floor(id/vec2(9.,7.)),c=(id+.5)*CELL,l=m-1.;b=vec4(0);sd=hs(id);kind=0.;float w=stream(c*TURN)-14.;if(w<0.){kind=5.;return 0.;}vec4 z=textureLod(uNoise,c/5200.+.21,0.);if(z.r<.20){kind=4.;return 0.;}if(m.x<.5||m.y<.5)return 0.;if(z.r<.25||w<30.||hs(k+5.)<.05){kind=4.;return 0.;}float q=hs(k+17.);
  if(z.g>.56&&q>.22){kind=2.;if(mod(l.y,2.)>.5)return 0.;float s=l.x<3.5?0.:4.;if(l.x-s>2.5)return 0.;vec2 o=(id-l+vec2(s,l.y))*CELL;b=vec4(o+vec2(1.5,3.),o+vec2(52.5,14.5));sd=hs(o);return 36.+30.*q+7.*sd;}
  if(z.a>.62||z.g<.34&&q>.55){kind=3.;vec2 o=(id-l+floor(l*.5)*2.)*CELL;sd=hs(o+3.);if(sd<.12)return 0.;vec2 e=vec2(2.5+6.*fract(sd*7.),2.5+6.*fract(sd*13.));b=vec4(o+e,o+2.*CELL-e);return 20.+sd*sd*78.;}
  kind=1.;if(sd>.95)return 0.;float e=.8+2.6*fract(sd*11.),f=.8+2.6*fract(sd*19.);b=vec4(id*CELL+vec2(e,f),(id+1.)*CELL-vec2(f,e));return 6.+fract(sd*5.)*fract(sd*5.)*13.;}
struct Hit{float t,h,sd,kind;vec3 n;vec4 b;};
Hit march(vec3 o,vec3 d,float t0,float t1,int n){Hit H=Hit(-1.,0.,0.,0.,vec3(0),vec4(0));vec2 g=d.xz+step(abs(d.xz),vec2(1e-5))*2e-5,st=sign(g),inv=1./g,id=floor((o.xz+g*t0)/CELL),s=((id+.5+st*.5)*CELL-o.xz)*inv,dl=abs(CELL*inv);float ta=t0;
  for(int i=0;i<n;i++){float tb=min(s.x,s.y),y=min(o.y+d.y*ta,o.y+d.y*tb);if(y<TALL){vec4 b;float k,sd,h=lot(id,b,k,sd)*uOut*(1.-smoothstep(.72,1.,ta/uReach));if(h>y){vec2 a=(b.xy-o.xz)*inv,c=(b.zw-o.xz)*inv,lo=min(a,c),hi=max(a,c);float tn=max(max(lo.x,lo.y),t0),tf=min(hi.x,hi.y);
      if(tn<tf){if(o.y+d.y*tn<h)return Hit(tn,h,sd,k,lo.x>lo.y?vec3(-st.x,0.,0.):vec3(0.,0.,-st.y),b);if(d.y<0.){float t=(h-o.y)/d.y;if(t<tf)return Hit(t,h,sd,k,vec3(0,1,0),b);}}}}
    if(tb>t1)break;if(s.x<s.y){s.x+=dl.x;id.x+=st.x;}else{s.y+=dl.y;id.y+=st.y;}ta=tb;}
  return H;}
vec3 warmth(float h){return h<.62?vec3(1.,.56,.24):h<.86?vec3(1.,.80,.54):vec3(.72,.86,1.);}
vec3 block(Hit H,vec2 g,float y,vec3 d,float fp){float f1=fract(H.sd*17.),f2=fract(H.sd*29.);vec3 N=vec3(H.n.xz*TURN,0.).xzy;N.y=H.n.y;vec3 a,e=vec3(0);float sun=max(dot(N,uSunD),0.),ao=1.;
  if(H.n.y>.5){a=H.kind<1.5?(f1<.40?vec3(.085,.170,.115):f1<.74?vec3(.30,.29,.27):vec3(.30,.155,.105)):H.kind<2.5?vec3(.27,.30,.27):vec3(.24,.24,.235);a*=.75+.5*f2;vec2 q=min(g-H.b.xy,H.b.zw-g);float ed=min(q.x,q.y);ao=mix(1.,.55+.45*smoothstep(.2,1.5,ed),1.-smoothstep(.5,3.,fp));vec2 c=abs(g-mix(H.b.xy,H.b.zw,.3+.4*f1))-2.2;a=mix(a,a*1.7+.05,step(max(c.x,c.y),0.)*(1.-smoothstep(1.,4.,fp)));a=mix(a,vec3(.80,.84,.90),uWx.y*.8);if(H.kind>2.5&&H.h>62.)e+=vec3(1.,.10,.05)*uLamp*step(ed,1.)*.5*(1.-smoothstep(1.,5.,fp))*step(.5,fract(uT*.4+f1));}
  else{float u=abs(H.n.x)>.5?g.y:g.x;vec2 c=H.kind<1.5?vec2(3.2,3.1):H.kind<2.5?vec2(3.5,2.85):vec2(2.0,3.8),w=vec2(u,y)/c,id=floor(w),f=fract(w);float far=smoothstep(.30,1.05,fp/c.y),m=step(.16,f.x)*step(f.x,.84)*step(.28,f.y)*step(f.y,.86);m=mix(m,.42,far);float on=H.kind<1.5?mix(uOn.x,uOn.y,.45):H.kind<2.5?uOn.x:uOn.z,h=hs(id+H.sd*91.),L=mix(smoothstep(on*1.02,on*1.02-.05,h),on*.8,far)*uLamp;
    a=H.kind<1.5?mix(vec3(.265,.110,.070),vec3(.44,.40,.34),step(.42,f1)):H.kind<2.5?mix(vec3(.60,.56,.49),vec3(.55,.57,.58),f1):mix(vec3(.13,.19,.23),vec3(.40,.37,.33),step(.6,f1));a*=.8+.4*f2;ao=.50+.50*smoothstep(0.,22.,y);vec3 R=reflect(d,N);R.y=abs(R.y);a=mix(a,a*.28+.02,m);e=mix(warmth(fract(h*37.+H.sd)),vec3(1.,.66,.38),far)*m*L*1.75+dome(R)*m*(1.-L)*.16;e+=a*vec3(1.,.55,.24)*uLamp*1.3*exp(-y/9.);}
  return a*(uUp*ao*.95+uSunC*sun*.82)+e;}
vec3 land(vec2 g,vec2 w,float fp,float s,vec3 d,vec3 o){vec2 id=floor(g/CELL);vec4 b;float k,sd,h=lot(id,b,k,sd);vec4 t=texture(uNoise,w/61.);float near=1.-smoothstep(2.,12.,fp);
  if(stream(w)<0.){vec3 R=vec3(d.x,-d.y,d.z);return mix(mix(vec3(.014,.062,.066),vec3(.030,.052,.046),uSe.w*.55)*(uUp+uSunC*max(uSunD.y,0.)*.8)*1.1,dome(R),min(.022+.978*pow(1.-max(-d.y,.02),5.)*1.05+.06,1.))+uSunC*pow(max(dot(normalize(R+vec3(0.,.02,0.)),uSunD),0.),90.)*.6+vec3(1.,.6,.3)*uLamp*.05*smoothstep(-34.,0.,stream(w));}
  vec3 a=vec3(.150,.146,.140),e=vec3(0);vec2 m=mod(id,vec2(9.,7.));bool X=m.y<.5&&k<.5,Y=m.x<.5&&k<.5;float ao=1.;
  if(k>3.5){a=mix(vec3(.075,.110,.030),vec3(.150,.135,.050),t.r)*(uSe.y*vec3(.7,1.1,.7)+uSe.x*vec3(1.2,1.4,.95)+uSe.z*1.2)+vec3(.150,.115,.070)*uSe.w;a*=.45+.95*t.a;vec2 q=g/5.5,i=floor(q),f=fract(q)-.5-(vec2(hs(i+3.),hs(i+8.))-.5)*.4;float r=.22+.22*hs(i),tr=step(.28,hs(i+1.))*smoothstep(r,r-.12,length(f))*(1.-smoothstep(.8,4.,fp));a=mix(a,(uSe.w>.5?vec3(.085,.070,.045):vec3(.030,.062,.018))*(1.+1.4*max(dot(normalize(f+1e-4),normalize(TURN*uSunD.xz)),0.)),tr*.9);}
  else if(X||Y){float c=X?g.y-(id.y+.5)*CELL:g.x-(id.x+.5)*CELL,l=X?g.x:g.y;a=mix(vec3(.055),vec3(.21,.205,.195),smoothstep(6.8,7.4,abs(c)));if(!(X&&Y)){a=mix(a,vec3(.42,.36,.14),(1.-smoothstep(.12,.30+fp*.3,abs(c)))*near*.8);}
    float side=sign(c),ln=side*(abs(c)<4.?2.2:5.2),q=fract((l*side-uT*(7.+3.*hs(vec2(ln,X?id.y:id.x))))/31.+hs(vec2(ln*3.,X?id.y:id.x+50.)))-.5,car=smoothstep(.055+fp*.004,.02,abs(q))*smoothstep(1.3+fp*.2,.3,abs(c-ln));e+=(side>0.?vec3(1.,.93,.78):vec3(1.,.10,.04))*uLamp*mix(.10,car*1.9,near);a=mix(a,vec3(.5),car*near*.6*(1.-uLamp));
    float p=(fract(l/27.)-.5)*27.,q2=abs(abs(c)-7.6);e+=vec3(1.,.56,.24)*uLamp*mix(.34,.10+.95*exp(-(p*p+q2*q2)/34.),near);}
  else{a*=.8+.4*t.a;e+=vec3(1.,.55,.24)*uLamp*.10;if(h>0.){vec2 q=max(max(b.xy-g,g-b.zw),0.);ao=.40+.60*smoothstep(0.,8.,length(q));float fk=uFar>0&&uOut>.01?smoothstep(.72,1.,s/uReach):1.;if(fk>0.){ao=mix(ao,1.,fk);vec2 i=floor(g/6.),v=abs(fract(g/6.)-.5);float z=hs(i);a=mix(a,k<1.5?vec3(.25,.22,.18)*(.7+.6*sd):vec3(.42,.41,.38),fk);e+=warmth(fract(z*9.))*uLamp*mix(step(.42,z)*smoothstep(.44,.18,max(v.x,v.y))*1.1,.34,smoothstep(1.5,8.,fp))*fk*(.45+uOn.x);}}}
  float sh=1.;if(uFar>80&&s<1500.&&uSunD.y>.02&&uOut>.5){vec3 l=vec3(TURN*uSunD.xz,uSunD.y).xzy;sh=march(vec3(g.x,.1,g.y),l,.3,min(TALL/uSunD.y,130.),9).t>0.?0.:1.;sh=mix(sh,.75,smoothstep(900.,1500.,s));}
  a=mix(a,vec3(.80,.84,.90),uWx.y*(X||Y?.25:.75));return a*(uUp*ao*.92+uSunC*max(uSunD.y,0.)*sh*.82)+e;}

float ridge(float a,float n,float s){return texture(uNoise,vec2(a*n,s)).g*.60+texture(uNoise,vec2(a*n*4.,s*3.1)).g*.27+texture(uNoise,vec2(a*n*13.,s*5.3)).a*.13;}
vec3 outside(vec3 d){vec3 c=dome(d);float up=max(d.y,0.),mu=dot(d,uSunD);float clear=1.-smoothstep(.45,.95,uWx.w+uWx.z);
  if(uNight>.01){vec3 g=d*150.;vec3 id=floor(g),f=fract(g)-.5;float h=hs(id.xy+id.z*31.7);c+=vec3(.9,.95,1.)*step(.994,h)*smoothstep(.22,.0,length(f))*smoothstep(.04,.30,up)*uNight*.55*fract(h*919.);
    float m=dot(d,uMoonD),r=.0165;vec3 mx=normalize(cross(vec3(0,1,0),uMoonD)),my=cross(uMoonD,mx);vec2 e=vec2(dot(d,mx),dot(d,my))/r;float l=length(e);if(l<1.2&&m>0.){float zz=sqrt(max(1.-l*l,0.)),lit=smoothstep(-.12,.16,dot(vec3(e,zz),vec3(sin(uMoonP),0.,-cos(uMoonP))));vec4 t=texture(uNoise,e*.11+.3);c=mix(c,vec3(1.25,1.18,1.02)*(.55+.65*t.g)*(lit+.012),smoothstep(1.03,.97,l)*uNight);}c+=vec3(.30,.33,.42)*pow(max(m,0.),260.)*uNight*(.5-.5*cos(uMoonP))*.5;}
  else c+=uSunC*smoothstep(.99988,.99994,mu)*22.;
  vec2 fl=normalize(d.xz+1e-6);float az=atan(d.z,d.x)/TAU+.5;vec3 hz=dome(vec3(fl.x,.015,fl.y));float north=.72+.42*(-fl.y),fg=sat(uWx.z*.5+uWx.w*.6);
  for(int i=0;i<3;i++){float f=float(i),h=mix(.088,.026,f*.5)*north*(.30+ridge(az,3.+f*2.,f*.31+.1)*1.25)-.006,w=.0010;float m=smoothstep(h+w,h-w,d.y);vec4 t=texture(uNoise,vec2(az*(40.+f*20.),d.y*9.));vec3 g=(uUp*.75+uSunC*.16)*mix(vec3(.075,.105,.080),vec3(.60,.63,.68),uWx.y*.55)*(.65+.7*t.a);c=mix(c,mix(g,hz,sat(mix(.90,.58,f*.5)+fg*.4)),m);}
  // 지평선까지 이어지는 도시
  if(d.y<.020){float bn=az*1500.,b1=hs(vec2(floor(bn),1.)),b2=hs(vec2(floor(bn/9.),2.)),h=.0010+.0085*b1*b2+.0035*b2;float m=smoothstep(h+.0006,h-.0006,d.y);vec3 g=(uUp*.8+uSunC*.18)*mix(vec3(.20,.20,.20),vec3(.34,.32,.29),b1);g+=vec3(1.,.72,.42)*uLamp*.55*step(.62,hs(vec2(floor(bn*4.),floor(d.y*1900.))));c=mix(c,mix(g,hz,sat(.60+fg*.4)),m);}
  float E=max(uEye.y,1.2),tg=d.y<-.0004?-E/d.y:1e6,rr=dot(d.xz,d.xz),B=dot(uEye.xz,d.xz),Q=dot(uEye.xz,uEye.xz)-uR*uR,t0=Q<0.?(-B+sqrt(B*B-rr*Q))/rr:0.;if(tg<t0)return hz;
  Hit H;H.t=-1.;vec3 og=vec3(TURN*uEye.xz,E).xzy,dg=vec3(TURN*d.xz,d.y).xzy;if(uOut>.01&&uFar>0&&Q<0.){float a=t0,z=min(tg,uReach);if(E>TALL&&d.y<0.)a=max(a,(TALL-E)/d.y);if(d.y>1e-4)z=min(z,(TALL-E)/d.y);if(a<z&&E+d.y*a<=TALL+.1)H=march(og,dg,a,z,uFar);}
  float s=H.t>0.?H.t:tg;if(s<9e5){vec2 g=og.xz+dg.xz*s;vec3 l=H.t>0.?block(H,g,E+d.y*s,d,s*.0011):land(g,uEye.xz+d.xz*s,s/max(-d.y,.03)*.0011,s,d,og);c=mix(l,hz,1.-exp(-s*(mix(.00024,.00040,uNight)+fg*.0012)));}
  return c;}
`;
  // 들어가 있을 때는 깊이를 쓰지 않는 쪽을 씁니다. 앞에 가린 자리는 아예 셈하지 않습니다
  S.farF = HEAD + BACK + `void main(){vec4 a=uInv*vec4(q*2.-1.,-1.,1.),z=uInv*vec4(q*2.-1.,1.,1.);o=vec4(min(outside(normalize(z.xyz/z.w-a.xyz/a.w)),vec3(60.)),0.);}`;
  S.backF = HEAD + BACK + `void main(){gl_FragDepth=.99999;vec4 a=uInv*vec4(q*2.-1.,-1.,1.),z=uInv*vec4(q*2.-1.,1.,1.);vec3 d=normalize(z.xyz/z.w-a.xyz/a.w);float gr=texture(uNoise,gl_FragCoord.xy/310.).a;vec3 c=uBg*mix(1.12,.80,smoothstep(.15,1.10,length((q-vec2(.42,.64))*vec2(1.15,1.))))*(.985+.03*gr);
  if(uDial<.999)c=mix(outside(d),c,uDial);
  if(d.y<-.0001&&uDial>.001){float s=(uFloor-uEye.y)/d.y;vec3 p=uEye+d*s;float r=length(p.xz),k=exp(-max(r-uRim*1.12,0.)/(uRim*.36));
    float sh=mix(shadow(p,vec3(0,1,0)),1.,smoothstep(uRim*1.12,uRim*1.7,r)),ct=smoothstep(uRim*.93,uRim*1.22,r);vec4 t=texture(uNoise,p.xz*.0047);vec3 f=uBg2*(mix(.48,1.,sh)*mix(.30,1.,ct))*(.96+.08*t.a);f+=uLamp*vec3(1.,.55,.25)*.055*exp(-(r-uRim)/60.);
    vec3 bo=boom(p,vec3(0,1,0));f+=uBg2*bo*3.;
    {float g=atan(p.x,p.z)/TAU*24.+15.;float w=fwidth(r)+.001,an=fract(g/24.)*24.,arc=r*.2618;float m=abs(fract(an+.5)-.5)*arc,qm=abs(fract(an*4.+.5)-.5)*arc*.25;float ln=0.;float r0=uRim+16.;ln=max(ln,(1.-smoothstep(.8,.8+w,m))*bx(r,r0,r0+20.,w));ln=max(ln,(1.-smoothstep(.45,.45+w,qm))*bx(r,r0,r0+9.,w)*.75);ln=max(ln,(1.-smoothstep(.45,.45+w,abs(r-r0)))*.7);
      float id=mod(floor(an+.5),24.);vec2 lp=vec2((an-floor(an+.5))*arc,r-(r0+44.));vec2 t=vec2(lp.x/64.,lp.y/32.)+.5,tx=dFdx(t)/vec2(8.,12.),ty=dFdy(t)/vec2(8.,12.);if(t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.)ln=max(ln,textureGrad(uText,(vec2(mod(id,8.),5.+floor(id/8.))+t)/vec2(8.,12.),tx,ty).r);
      ln*=smoothstep(0.,.02,uRing-an/24.);f=mix(f,uInk,ln*.82);for(int i=0;i<8;i++){float h=i<4?uSpots[0][i]:uSpots[1][i-4];if(h<0.)continue;vec2 e=vec2((mod(an-h+12.,24.)-12.)*arc,r-(r0+20.));f=mix(f,uHot,(1.-smoothstep(3.4,3.4+w,length(e)))*step(an/24.,uRing));}}
    c=mix(c,f,k*uDial);vec4 h=uVP*vec4(p,1.);if(k*uDial>.02&&r<uRim+90.)gl_FragDepth=min(h.z/h.w*.5+.5,.99998);}
  if(uTitle>.001){vec2 t=(q-uBox.xy)/uBox.zw,m=vec2(1.,-1.)/uBox.zw,tx=dFdx(q)*m,ty=dFdy(q)*m;if(t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.){vec2 g=vec2(t.x,1.-t.y);if(uDigN>.5){float k=t.x*uDigN,i=min(floor(k),uDigN-1.),n=i<.5?uDig.x:i<1.5?uDig.y:i<2.5?uDig.z:uDig.w;g.x=(n+k-i)/10.;tx.x*=uDigN*.1;ty.x*=uDigN*.1;}float w=textureGrad(uName,g,tx,ty).r;c=mix(c,uWord*(.97+.06*gr),w*uTitle*mix(.58,1.,smoothstep(.0,.6,t.y)));if(w>.02)gl_FragDepth=.99999;}}
  o=vec4(min(c,vec3(60.)),0.);}`;

  // 분수의 물줄기와 빛의 막
  S.jetV = HEAD + `layout(location=0)in vec3 aP;layout(location=2)in vec2 aU;layout(location=4)in vec4 aM;uniform mat4 uVP;out vec3 vP;out vec2 vU;flat out vec4 vM;void main(){vP=aP;vU=aU;vM=floor(aM*255.+.5);gl_Position=uVP*vec4(aP,1.);}`;
  S.jetF = HEAD + `in vec3 vP;in vec2 vU;flat in vec4 vM;out vec4 o;` + MATH + `uniform sampler2D uNoise;uniform float uT,uLamp,uJet;uniform vec3 uUp,uSunC,uEye;
void main(){float side=sign(vP.x-230.),edge=230.-side*11.;if((uEye.x-230.)*side<0.&&mix(uEye.y,vP.y,(edge-uEye.x)/(vP.x-uEye.x))<7.5)discard; // 다리 아래로 비치는 반대편 물줄기는 뺍니다
  float t=vU.y;float n=texture(uNoise,vec2(vU.x*.11,t*.30-uT*.55)).a*.6+texture(uNoise,vec2(vU.x*.43,t*.8-uT*1.2)).r*.5,dr=texture(uNoise,vec2(vU.x*1.9,t*3.1-uT*2.3)).g;float st=.55+.45*sin(vU.x*5.2);float a=smoothstep(.30,.75,n)*mix(1.,.35,t)*smoothstep(0.,.04,t)*smoothstep(1.,.72,t)*st*uJet;a*=mix(1.,.55+1.1*smoothstep(.45,.7,dr),smoothstep(.15,.8,t));vec3 c=mix(vec3(.75,.85,.9)*(uUp*.5+uSunC*.12),mix(hue(vU.x*.0065+uT*.045),vec3(1.),.10)*1.7,uLamp);o=vec4(c*a,min(a*1.05,.9));}`;

  /* ---- 비, 눈, 꽃잎 ---- 정해 둔 자리 없이 번호와 시각만으로 자리를 셈합니다 */
  S.dropV = HEAD + MATH + `uniform mat4 uVP;uniform vec3 uEye,uSize,uVel,uAt;uniform float uT,uLen,uWide,uR,uSwirl,uPxl;uniform vec2 uRes;uniform int uKind;out vec2 vQ;out float vA;out vec3 vW;flat out float vH;
void main(){int id=gl_InstanceID;float f=float(id);vec3 h=vec3(hs(vec2(f,1.7)),hs(vec2(f,5.3)),hs(vec2(f,9.1)));vec3 p=h*uSize+uVel*uT*(.85+.3*h.x);if(uKind>0){p.x+=sin(uT*(.6+h.y)+h.x*40.)*uSwirl;p.z+=cos(uT*(.5+h.z)+h.y*40.)*uSwirl;}p=mod(p-uAt,uSize)-uSize*.5+uAt;vA=1.;if(uR>0.&&length(p.xz)>uR){gl_Position=vec4(2.,2.,2.,0.);return;}
  vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vQ=c;vH=fract(h.x*7.7+h.z*3.1);vW=p;float D=length(p-uEye);
  if(uKind==0){vec3 v=normalize(uVel),s=normalize(cross(v,p-uEye));float w=max(uWide,D*uPxl*.55);vA=uWide/w;p+=v*c.y*uLen*.5+s*c.x*w;gl_Position=uVP*vec4(p,1.);}
  else{float w=uWide*(.55+.9*h.y),m=max(w,D*uPxl*.75);vA=min(w*w/(m*m)*1.6,1.);vec4 g=uVP*vec4(p,1.);vec2 e=c;if(uKind==2){float a=uT*(1.5+h.x*2.)+h.y*9.;e=vec2(c.x*cos(a)*cos(a*.7)-c.y*sin(a)*.7,c.x*sin(a)*cos(a*.7)+c.y*cos(a)*.7);}g.xy+=e*m/uPxl/uRes*2.*vec2(1.);gl_Position=g;}
  vA*=smoothstep(.6,2.2,D);}`;
  S.dropF = HEAD + `in vec2 vQ;in float vA;in vec3 vW;flat in float vH;out vec4 o;` + LIT + `uniform int uKind;uniform float uAmt;uniform vec3 uTone;
void main(){float a;vec3 b;if(uKind==0){a=(1.-vQ.x*vQ.x)*smoothstep(1.,.2,abs(vQ.y))*.42;b=vec3(.85,.92,1.);}else if(uKind==1){float l=length(vQ);a=smoothstep(1.,.15,l)*.95;b=vec3(.96,.98,1.);}else{float l=length(vQ*vec2(1.,1.5));a=smoothstep(1.,.82,l);b=uTone*(.75+.5*vH);}
  if(vH>uAmt)discard;a*=vA;if(a<.004)discard;vec3 d,l=uUp*1.05+uSunC*.16*cloudSh(vW)+lampAt(vW,d)*uLamp*(uKind==0?2.2:1.2);for(int i=0;i<4;i++)if(uBoom[i].w>0.){vec3 e=uBoom[i].xyz-vW;l+=uBoomC[i]*uBoom[i].w*.5/(dot(e,e)+900.);}o=vec4(b*l*a,a);}`;

  /* ---- 불꽃 ---- iA 터지는 자리와 때, iB 빛깔과 갈래, iC 둘째 빛깔과 세기. 별마다 여섯 마디의 꼬리를 그립니다 */
  S.fireV = HEAD + MATH + `layout(location=5)in vec4 iA;layout(location=6)in vec4 iB;layout(location=8)in vec4 iC;uniform mat4 uVP;uniform float uT,uPxl,uFlip;uniform vec2 uRes;uniform vec3 uEye;out vec2 vQ;out vec3 vC;
const int SEG=7;
void main(){int v=gl_VertexID%6,seg=(gl_VertexID/6)%SEG;float star=float(gl_VertexID/6/SEG),seed=fract(iA.w*.731+iA.x*.013)*97.,t=uT-iA.w;int kind=int(iB.w+.5);float pw=iC.w;vec3 p[2];float br=0.;vec2 c=vec2(v==1||v==2||v==4?1.:-1.,v==2||v==4||v==5?1.:0.);
  float f0=(float(seg)+c.y)/float(SEG);
  float N=kind==3?150.:kind==4?210.:kind==1?170.:230.;vec3 a,b;float w=1.;vC=vec3(0);vQ=vec2(c.x,f0);
  if(t<0.){ // 솟아오르는 꼬리
    float up=1.15,u=1.+t/up;if(star>0.||u<0.){gl_Position=vec4(2.,2.,2.,0.);return;}for(int i=0;i<2;i++){float k=max(u-(1.-(float(seg)+float(i))/float(SEG))*.16,0.),e=1.-(1.-k)*(1.-k);p[i]=vec3(iA.x+sin(k*9.+seed)*pw*.006,mix(-2.,iA.y,e),iA.z+cos(k*7.+seed)*pw*.006);}vC=vec3(1.,.72,.36)*1.6*f0*(1.-u*.6);w=.55;}
  else{if(star>=N){gl_Position=vec4(2.,2.,2.,0.);return;}float life=kind==3?3.3:kind==4?2.0:2.15,h=hs(vec2(star,seed)),h2=hs(vec2(star+31.,seed+3.)),h3=hs(vec2(star+77.,seed+9.));life*=.80+.35*h;if(t>life){gl_Position=vec4(2.,2.,2.,0.);return;}
    float z=1.-2.*(star+.5)/N,r=sqrt(1.-z*z),g=star*2.3999632+seed;vec3 d=vec3(cos(g)*r,z,sin(g)*r);if(kind==2){float q=star/N*TAU;d=vec3(cos(q),0.,sin(q));float tl=seed;d=vec3(d.x,d.x*sin(tl)*.7+d.z*cos(tl)*.6,d.z);d=normalize(d);}float sp=kind==4?(.35+.65*h2):kind==2?1.:(.90+.14*h2);if(kind==1&&star>N*.72){sp*=.48;}
    float k=1.35,trail=kind==3?1.25:kind==4?.34:kind==2?.17:.46;for(int i=0;i<2;i++){float s=max(t-trail*(1.-(float(seg)+float(i))/float(SEG))*min(1.,t*1.4+.15),0.),e=(1.-exp(-k*s))/k;p[i]=iA.xyz+d*sp*pw*k*e*1.02;p[i].y-=(kind==3?13.:8.5)*pw*.011*(s/k-e/k)*2.;}
    float fade=1.-t/life;vec3 col=mix(iB.rgb,iC.rgb,smoothstep(.25,.62,t/life));if(kind==1&&star>N*.72)col=iC.rgb;if(kind==4)col=mix(col,vec3(1.,.95,.85),.4);float tw=kind==4||kind==3?.45+.9*step(.42,hs(vec2(star,floor(uT*21.)))):1.;float flash=exp(-t*9.)*(kind==2?1.1:5.);vC=col*(pow(fade,1.25)*1.9*tw+flash)*mix(.10,1.,f0*f0);w=mix(.35,1.,f0);}
  if(uFlip>-90.){p[0].y=2.*uFlip-p[0].y;p[1].y=2.*uFlip-p[1].y;}
  vec4 A=uVP*vec4(p[0],1.),B=uVP*vec4(p[1],1.);vec4 P=c.y>.5?B:A;if(A.w<.1||B.w<.1){gl_Position=vec4(2.,2.,2.,0.);return;}vec2 e=(B.xy/B.w-A.xy/A.w)*uRes;float l=length(e);e=l>.01?e/l:vec2(0,1);float wd=max(pw*.0085*w/(P.w*uPxl),.85);vC*=min(1.,pw*.0085*w/(P.w*uPxl)/.85+.25);P.xy+=vec2(-e.y,e.x)*c.x*wd*2./uRes*P.w+(c.y>.5?1.:-1.)*e*wd*.6/uRes*P.w;gl_Position=P;}`;
  S.fireF = HEAD + `in vec2 vQ;in vec3 vC;out vec4 o;void main(){float a=1.-vQ.x*vQ.x;o=vec4(vC*a*a*3.2,0.);}`;
})();
