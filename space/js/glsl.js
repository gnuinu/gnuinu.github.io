// 우주 배경의 셰이더. 모두 화면 전체를 한 번 칠하면서 픽셀마다 광선을 쏘아 그립니다.
(() => {
  'use strict';
  const { HEAD, quadV } = window.SeaShaders, S = { quadV };

  /* ---- 함께 쓰는 것: 잡음, 별, 은하수 ---- */
  const BASE = HEAD + `precision highp sampler3D;
in vec2 v;out vec4 o;uniform mat3 uCam;uniform vec2 uTan;uniform vec3 uEye,uSun;uniform float uT,uPix;uniform vec4 uRnd;uniform sampler3D uN;
const float PI=3.14159265;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec4 n4(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(uN,(i+f+.5)/32.,0.);}
float n3(vec3 p){return n4(p).x;}
const mat3 ROT=mat3(.00,.80,.60,-.80,.36,-.48,-.60,-.48,.64);
float fbm(vec3 p,int k){float a=.5,s=0.,w=0.;for(int i=0;i<k;i++){s+=a*n3(p);w+=a;p=ROT*p*2.03+7.1;a*=.5;}return s/w;}
float ridge(vec3 p,int k){float a=.5,s=0.,w=0.;for(int i=0;i<k;i++){float n=1.-abs(n3(p)*2.-1.);s+=a*n*n;w+=a;p=ROT*p*2.07+3.7;a*=.52;}return s/w;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec2 ball(vec3 e,vec3 d,float r){float b=dot(e,d),c=dot(e,e)-r*r,h=b*b-c;if(h<0.)return vec2(1e9,-1e9);h=sqrt(h);return vec2(-b-h,-b+h);}
vec3 ray(){return normalize(uCam*vec3((v*2.-1.)*uTan,-1.));}
// 별: 하늘을 여섯 면으로 나눠 칸마다 하나씩. 크기는 픽셀에 맞춰 늘 또렷합니다.
vec3 stars(vec3 d,float gain){
  vec3 a=abs(d),c=vec3(0);vec2 q;float f;if(a.x>a.y&&a.x>a.z){q=d.yz/a.x;f=d.x>0.?0.:1.;}else if(a.y>a.z){q=d.xz/a.y;f=d.y>0.?2.:3.;}else{q=d.xy/a.z;f=d.z>0.?4.:5.;}
  for(int i=0;i<3;i++){float N=i==0?22.:i==1?64.:150.;vec2 g=(q*.5+.5)*N,id=floor(g);vec2 s=id+f*vec2(217.,91.)+float(i)*47.+uRnd.x*300.;float r=h1(s),k=i==0?.34:i==1?.30:.36;if(r>k)continue;
    vec2 at=.14+.72*vec2(h1(s+3.1),h1(s+7.7));vec2 w=(id+at)/N*2.-1.;vec3 e=f<1.5?vec3(sign(d.x),w):f<3.5?vec3(w.x,sign(d.y),w.y):vec3(w,sign(d.z));float l=length(normalize(e)-d)/uPix,m=h1(s+11.3);float b=i==0?.22+3.*pow(m,7.):i==1?.05+.5*m*m*m*m:.015+.12*m*m*m;float z=i==0?.70+.6*pow(m,7.):.66;
    float t=h1(s+19.7);vec3 tint=t<.55?mix(vec3(1.),vec3(.72,.83,1.),t*1.6):mix(vec3(1.),vec3(1.,.8,.58),(t-.55)*2.);c+=tint*b*exp(-l*l/(z*z));}
  return c*gain;}
vec3 milky(vec3 d,float gain){vec3 m=normalize(vec3(uRnd.y-.5,.8,uRnd.z-.5));float b=dot(d,m),e=exp(-b*b*20.);if(e<.01)return vec3(0);e*=smoothstep(.01,.08,e);float n=fbm(d*7.+uRnd.w*20.,5),k=fbm(d*13.+31.,5);float g=e*smoothstep(.30,.78,n+.2*e)*(1.-.9*smoothstep(.42,.60,k)*exp(-b*b*60.))*(.6+.8*n3(d*95.));return mix(vec3(.26,.36,.62),vec3(.80,.62,.46),e*n)*g*gain;}
`;

  /* ---- 지구: 위성 사진, 구름, 바다에 비친 해, 도시 불빛, 대기의 산란 ---- */
  const EARTH = `
uniform sampler2D uDay,uLit,uCld;uniform float uCloud;
const float HR=.0040,HM=.0017,TOP=1.027;const vec3 BR=vec3(.052,.121,.296)/HR;const float BM=.009/HM;
// 해 쪽으로 남은 공기의 두께. 땅에 가리면 아주 큰 값이 됩니다.
float chap(float r,float mu,float H){float X=r/H,c=sqrt(X*1.5708),d=exp(-(r-1.)/H);if(mu>=0.)return d*H*c/((c-1.)*mu+1.);float s=sqrt(max(1.-mu*mu,0.)),pr=r*s;float x0=max(pr/H,1.);return H*max(2.*sqrt(1.5708*x0)*exp(min((1.-pr)/H,9.))-d*c/((c-1.)*-mu+1.),0.);}
vec3 sunThru(vec3 p){float r=length(p),mu=dot(p,uSun)/r;return exp(-(BR*chap(r,mu,HR)+BM*1.1*chap(r,mu,HM)));}
vec3 air(vec3 e,vec3 d,float t0,float t1,float j,out vec3 T){
  const int K=18;float dt=(t1-t0)/float(K),mu=dot(d,uSun);vec3 R=vec3(0),M=vec3(0),od=vec3(0);
  for(int i=0;i<K;i++){vec3 p=e+d*(t0+(float(i)+j)*dt);float h=length(p)-1.,a=exp(-h/HR)*dt,m=exp(-h/HM)*dt;od+=BR*a*.5+BM*1.1*m*.5;vec3 k=exp(-od)*sunThru(p);R+=k*a;M+=k*m;od+=BR*a*.5+BM*1.1*m*.5;}
  T=exp(-od);float g=.78;return R*BR*.0597*(1.+mu*mu)+M*BM*.0796*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);}
vec2 geo(vec3 p){return vec2(atan(-p.z,p.x)/6.2831853+.5,.5-asin(clamp(p.y,-1.,1.))/PI);}
vec4 map(sampler2D s,vec2 u,vec2 gx,vec2 gy){return textureGrad(s,u,gx,gy);}
void grads(vec2 u,out vec2 gx,out vec2 gy){gx=dFdx(u);gy=dFdy(u);vec2 w=vec2(fract(u.x+.5),u.y);vec2 ax=dFdx(w),ay=dFdy(w);if(abs(ax.x)<abs(gx.x))gx=ax;if(abs(ay.x)<abs(gy.x))gy=ay;}
float cover(vec3 p,vec2 u,vec2 gx,vec2 gy,float fine){float c=map(uCld,vec2(u.x+uT*.000012,u.y),gx,gy).r;float n=0.;if(fine>.01){n=(fbm(p*95.,4)-.5)*1.1+(fbm(p*31.+4.,3)-.5)*.5;}return smoothstep(.06,.95,c+n*fine*(.10+c)*(1.25-c));}
vec3 ground(vec3 p,vec3 d,vec2 u,vec2 gx,vec2 gy,float fine){
  vec3 s=map(uDay,u,gx,gy).rgb;float sea=smoothstep(.02,.075,s.b-s.r*1.18)*smoothstep(-.02,.03,s.b-s.g);vec3 a=s*s*(s*.2+.8);
  float det=fine>.01?(fbm(p*140.,4)-.5)*fine:0.;a*=1.+det*.75*(1.-sea);a=mix(vec3(dot(a,vec3(.3,.55,.15))),a,.92)*1.18;
  float shal=smoothstep(.12,.62,s.b);a=mix(a,mix(vec3(.0045,.017,.05),vec3(.010,.052,.105),shal),sea);
  float c=cover(p,u,gx,gy,fine)*uCloud;float mu=dot(p,uSun);vec3 sh=normalize(uSun-p*mu);vec3 q=normalize(p+sh*.0042/max(mu,.25));vec2 uq=geo(q);float cs=map(uCld,vec2(uq.x+uT*.000012,uq.y),gx,gy).r;cs=smoothstep(.2,.95,cs)*uCloud;
  vec3 L=sunThru(p*1.0006)*smoothstep(-.02,.06,mu);float day=max(mu,0.);vec3 amb=vec3(.10,.17,.30)*smoothstep(-.12,.35,mu);
  vec3 col=a*(L*day*3.4*(1.-cs*.6)+amb);
  if(sea>.01){vec3 h=normalize(uSun-d);float nh=max(dot(p,h),0.),w=.045,g=nh*nh*(w-1.)+1.;float f=.02+.98*pow(1.-max(dot(-d,p),0.),5.);col+=L*sea*(1.-cs*.85)*min(w/(g*g),60.)*.16*(f+.25)*step(0.,mu)*day;}
  float lum=map(uDay,u,gx,gy).g;
  vec3 cl=vec3(.84,.87,.92)*(L*(day*2.15+.03)+amb*.8);cl*=.62+.42*smoothstep(.1,1.,c);col=mix(col,cl,min(c*1.02,.97));
  float n=1.-smoothstep(-.16,.03,mu);if(n>.01){float l=map(uLit,u,gx,gy).r;float gl=textureLod(uLit,u,3.2).r;float tw=fine>.01?.55+.9*fbm(p*420.,2):1.;col+=(vec3(1.,.74,.40)*l*l*2.7*tw+vec3(1.,.55,.22)*gl*.075+vec3(1.,.9,.7)*pow(l,6.)*1.8)*n*(1.-c*.82);col+=vec3(.0016,.0026,.0052)*(1.-sea*.5)*n+vec3(.0032,.0044,.0075)*c*n;}
  return col;}
`;
  S.earthF = BASE + EARTH + `
uniform vec3 uMoonD;uniform float uFine;uniform float uExpo;
void main(){
  vec3 d=ray();vec2 g=ball(uEye,d,1.),A=ball(uEye,d,TOP);vec3 p=normalize(uEye+d*(g.x<1e8?g.x:0.));vec2 u=geo(p),gx,gy;grads(u,gx,gy);
  vec3 c=vec3(0),T=vec3(1),s=vec3(0);bool hit=g.x>0.&&g.x<1e8;float edge=0.;
  if(A.x<1e8&&A.y>0.)s=air(uEye,d,max(A.x,0.),hit?g.x:A.y,.35+.3*ign(gl_FragCoord.xy),T);
  if(hit){c=ground(p,d,u,gx,gy,uFine);}
  else{c=stars(d,.7)+milky(d,.013);
    float ms=dot(d,uMoonD),mr=.030;if(ms>cos(mr)){vec3 x=normalize(cross(vec3(0,1,0),uMoonD)),y=cross(uMoonD,x);vec2 q=vec2(dot(d,x),dot(d,y))/sin(mr);float z=sqrt(max(1.-dot(q,q),0.));vec3 n=normalize(x*q.x+y*q.y-uMoonD*z);float k=max(dot(n,uSun),0.);c=mix(c,vec3(1.,.97,.92)*(.46-.24*smoothstep(.44,.60,fbm(vec3(q,z)*2.1+4.,4))+.16*(fbm(vec3(q,z)*11.,3)-.5))*(sqrt(k)*1.5+.004),smoothstep(1.,1.-uPix/mr*1.6,length(q)));}
    float sd=acos(clamp(dot(d,uSun),-1.,1.));c+=vec3(1.,.96,.9)*(60.*smoothstep(.0085,.0065,sd)+.9*exp(-sd*42.)+.13*exp(-sd*9.));}
  if(hit)s*=mix(vec3(1.),mix(vec3(.16,.26,.52),vec3(1.),smoothstep(-.06,.26,dot(p,uSun))),smoothstep(.02,.42,dot(p,-d)));c=c*T+s*vec3(12.5,12.,13.);
  // 밤 쪽 테두리의 옅은 대기광
  float b=length(cross(uEye,d)),al=b-1.0125;if(dot(uEye,d)<0.){float w=exp(-al*al/.0000045);vec3 q=normalize(uEye-d*dot(uEye,d));c+=vec3(.10,.17,.07)*w*.16*smoothstep(.05,-.25,dot(q,uSun));}
  o=vec4(c*uExpo,1.);}`;

  /* ---- 달: 분화구 땅을 한 번 만들어 두고, 그 위를 낮게 납니다 ---- */
  S.regoF = HEAD + `in vec2 v;out vec4 o;uniform float uSeed;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p,float N){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);vec2 a=mod(i,N),b=mod(i+1.,N);return mix(mix(h1(a+uSeed),h1(vec2(b.x,a.y)+uSeed),f.x),mix(h1(vec2(a.x,b.y)+uSeed),h1(b+uSeed),f.x),f.y);}
float pit(vec2 p,float N,float k,float s){vec2 g=p*N,i=floor(g);float h=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y),m=mod(c,N)+s*17.+uSeed;float r0=h1(m);if(r0>k)continue;vec2 at=c+.2+.6*vec2(h1(m+5.3),h1(m+9.1));float R=.16+.36*pow(h1(m+2.7),2.2),old=h1(m+13.9),l=length(g-at)/R;l*=1.+.045*sin(atan(g.y-at.y,g.x-at.x)*(3.+floor(h1(m+21.)*5.))+r0*50.);
  if(l<2.6){float bowl=l<1.?-(1.-l*l)*(.62+.38*l*l):0.;if(R>.36)bowl=max(bowl,-.62)+.20*exp(-l*l*42.);float rim=.27*exp(-pow((l-1.)*(l<1.?6.5:2.7),2.));h+=(bowl*.62+rim)*R*mix(1.,.22,old*old)*smoothstep(2.6,1.8,l);}}return h/N;}
float H(vec2 p){float h=0.;h+=(vn(p*4.,4.)-.5)*.034+(vn(p*9.,9.)-.5)*.012+(vn(p*21.,21.)-.5)*.0032+(vn(p*47.,47.)-.5)*.0010+(vn(p*103.,103.)-.5)*.00035;
  h+=pit(p,4.,.6,1.)*.34+pit(p,9.,.5,2.)*.42+pit(p,21.,.55,3.)*.50+pit(p,49.,.6,4.)*.52+pit(p,107.,.7,5.)*.50+pit(p,223.,.75,6.)*.46;return h;}
void main(){float e=.35/2048.;float a=H(v),x=H(v+vec2(e,0.)),y=H(v+vec2(0.,e));o=vec4(a,(x-a)/e,(y-a)/e,vn(v*6.,6.)*.6+vn(v*31.,31.)*.4);}`;
  S.moonF = BASE + EARTH + `
uniform sampler2D uLand;uniform vec2 uGo;uniform vec3 uEarth;uniform mat3 uSpin;uniform float uSteps,uShine;
const float TILE=1.;const mat2 M2=mat2(.8,.6,-.6,.8);
float hgt(vec2 p,float l){return textureLod(uLand,p+uGo,l).x;}
float land(vec3 p,float l){vec2 q=p.xz;return hgt(q,l)-dot(q,q)*.10;}
void main(){
  vec3 d=ray();float t=0.,hit=-1.;vec3 e=vec3(0.,uEye.y,0.);
  float top=.075;t=d.y<0.?max((top-e.y)/d.y,0.):0.;
  if(e.y<top||d.y<.05){float pt=t,p2=t;int K=int(uSteps);for(int i=0;i<K;i++){vec3 p=e+d*t;float l=log2(max(t*uPix*2048.,1.))*.75;float g=p.y-land(p,l);if(g<0.||(i==K-1&&g<.05)){hit=t;break;}p2=pt;pt=t;t+=max(g*.62,t*.0072+.0003);if(t>2.2||(d.y>0.&&p.y>top))break;}
    if(hit>0.){float a=pt,b=hit;for(float i=1.;i<10.;i++){float m=mix(p2,hit,i*.1);vec3 p=e+d*m;if(p.y<land(p,log2(max(m*uPix*2048.,1.))*.75)){b=m;break;}a=m;}for(int i=0;i<6;i++){float m=(a+b)*.5;vec3 p=e+d*m;if(p.y<land(p,log2(max(m*uPix*2048.,1.))*.75))b=m;else a=m;}hit=b;}}
  vec3 c;
  if(hit>0.){vec3 p=e+d*hit;float fp=hit*uPix*2048.,l=log2(max(fp,.6));float gz=clamp(-.5*log2(max(-d.y+.10,.10)),0.,1.7);vec4 s=textureLod(uLand,p.xz+uGo,l+gz);vec2 q=M2*(p.xz+uGo)*7.;vec4 z=textureLod(uLand,q,log2(max(fp*7.,1.))+gz);
    vec2 g=s.yz+(transpose(M2)*z.yz)*.22*smoothstep(1.3,.2,hit)-p.xz*.20;g/=1.+length(g)*.55;vec3 n=normalize(vec3(-g.x,1.,-g.y));
    float al=.115+.05*(s.w-.5)+.045*(textureLod(uLand,(p.xz+uGo)*.23,2.).w-.5);vec3 base=al*vec3(1.05,1.,.94);
    float sh=1.;if(uSun.y>.0){float st=.0022+hit*.006,l2=l+smoothstep(.2,1.,hit);float up=max(land(p,l2)-p.y,0.)+.00025;for(int i=0;i<36;i++){vec3 r=p+n*(.0005+hit*.0022)+uSun*st;float k=r.y-land(r,l2)+up;sh=min(sh,smoothstep(-.10,.10,k/st*7.));if(sh<.01||r.y>top)break;st+=max(k*.8,.0022+st*.05);}sh=mix(sh,1.,smoothstep(.9,1.6,hit)*.8);sh*=smoothstep(-.01,.03,uSun.y+hit*.1);}else sh=0.;
    float nl=max(dot(n,uSun)+.035,0.)/1.035,nv=max(dot(n,-d),.06),op=1.+.55*pow(max(dot(-d,uSun),0.),6.);c=base*vec3(1.,.97,.92)*nl/(nl+nv)*2.*sh*3.3*op;
    float el=.30+.70*max(dot(n,normalize(uEarth+vec3(0,.5,.4))),0.);c+=base*vec3(.50,.70,1.)*el*el*uShine;c+=base*vec3(.09,.10,.12)*max(uSun.y,0.)*(.4+.6*n.y);}
  else{
    c=stars(d,mix(.95,.42,smoothstep(-.02,.1,uSun.y)))+milky(d,mix(.024,.005,smoothstep(-.02,.1,uSun.y)));
    float R=.074;vec3 E=-uEarth/sin(R);vec2 g=ball(E,d,1.),A=ball(E,d,TOP);vec3 w=normalize(E+d*(g.x<1e8?g.x:-dot(E,d)));
    if(A.x<1e8){vec3 T,sc;vec3 sd=uSun;bool h=g.x<1e8;vec3 pe=uSpin*w,de=uSpin*d;sc=vec3(0);T=vec3(1);
      vec3 col=c;vec2 u=geo(pe),gx,gy;gx=vec2(uPix/sin(R)/6.28,0);gy=vec2(0,uPix/sin(R)/3.14);
      if(h){vec4 k=map(uDay,u,gx,gy);float cv=smoothstep(.12,.85,map(uCld,u,gx,gy).r),mu=dot(w,uSun);vec3 a=k.rgb*k.rgb;float sea=smoothstep(.02,.075,k.b-k.r*1.18);a=mix(a*1.3,vec3(.008,.034,.10),sea);a=mix(a,vec3(.82,.87,.93),cv);vec3 hh=normalize(uSun-d);float day=smoothstep(-.06,.12,mu)*max(mu*.92+.08,0.);col=a*vec3(1.,.95,.9)*day*2.7+sea*(1.-cv)*pow(max(dot(w,hh),0.),90.)*vec3(1.,.93,.8)*.45*day;col+=vec3(.12,.30,.75)*pow(1.-max(dot(w,-d),0.),2.6)*day*1.5;col+=vec3(1.,.7,.35)*pow(map(uLit,u,gx,gy).r,2.)*.5*smoothstep(.02,-.15,mu)*(1.-cv);
        float rim=length(cross(E,d));float ed=smoothstep(1.,1.-uPix/sin(R)*1.5,rim);c=mix(c*.0+vec3(.25,.5,1.)*smoothstep(-.1,.3,mu)*.8,col,ed);}
      else{float rim=length(cross(E,d))-1.;c+=vec3(.22,.48,1.)*exp(-rim/.011)*smoothstep(-.12,.35,dot(w,uSun))*.8;}}
    c+=vec3(.25,.45,1.)*.02*exp(-max(length(cross(E,d))-1.,0.)*3.)*smoothstep(-.4,.6,dot(normalize(-uEarth),uSun))*step(0.,dot(d,uEarth));
    float sd=acos(clamp(dot(d,uSun),-1.,1.));c+=vec3(1.,.97,.92)*(60.*smoothstep(.0085,.0065,sd)+.8*exp(-sd*34.));}
  o=vec4(c,1.);}`;

  /* ---- 가스 행성의 무늬: 띠마다 다른 바람과 소용돌이를 거슬러 따라가 한 장으로 그려 둡니다 ---- */
  S.gasF = BASE + `
uniform sampler2D uBand;uniform vec4 uMix;uniform vec4 uSpot[6];uniform vec3 uSpotC;uniform float uSpotN;
vec3 at(vec2 a){float c=cos(a.y);return vec3(c*cos(a.x),sin(a.y),-c*sin(a.x));}
float jet(float y){return sin(y*21.+.6)*.6+sin(y*43.+1.7)*.32+sin(y*9.)*.35;}
vec3 grad(vec3 p,float s){vec3 q=p*s;float e=.22;vec4 z=vec4(e,0,0,0);float a=n3(q);return vec3(n3(q+z.xyy)-a,n3(q+z.yxy)-a,n3(q+z.yyx)-a)/e;}
vec3 flow(vec3 p){float y=p.y,c=sqrt(max(1.-y*y,0.));vec3 w=cross(vec3(0,1,0),p)*jet(asin(clamp(y,-1.,1.)))*uMix.x;float edge=.35+.65*abs(cos(asin(clamp(y,-1.,1.))*21.+.6));
  vec3 q=p*vec3(1.,1.6,1.);w+=cross(p,grad(q,7.)*.26+grad(q+9.,17.)*.34+grad(q+3.,41.)*.24)*uMix.y*edge;
  for(int i=0;i<6;i++){vec3 s=at(uSpot[i].xy);vec3 r=p-s;r.y*=1.55;float l=length(r)/uSpot[i].z;if(l<2.2){float k=exp(-l*l*1.1);w=mix(w,cross(s,p)*uSpot[i].w*3.2,smoothstep(2.,.75,l));}}
  return w;}
void main(){
  vec2 a=vec2((v.x-.5)*2.*PI,(.5-v.y)*PI);vec3 p=at(a),p0=p;const int K=34;for(int i=0;i<K;i++){p=normalize(p-flow(p)*uMix.z);}
  float y=asin(clamp(p.y,-1.,1.));vec3 q=p*vec3(3.,30.,3.)+uRnd.xyz*9.;
  float st=fbm(q,5),fi=fbm(p*vec3(26.,46.,26.)+5.,5),bg=fbm(p*vec3(5.,11.,5.)+13.,4);
  float yy=y+(st-.5)*uMix.w*.10+(bg-.5)*uMix.w*.07;vec3 c=textureLod(uBand,vec2(yy/PI+.5,.5),0.).rgb;c*=c;
  c*=1.+(st-.5)*.62*uMix.w+(fi-.5)*.52*uMix.w;c=mix(c,vec3(dot(c,vec3(.33)))*vec3(1.05,1.,.94)*1.25,smoothstep(.60,.80,fi)*.40*uMix.w);c=mix(c,c*vec3(.72,.55,.42),smoothstep(.56,.74,bg)*.42*uMix.w);
  for(int i=0;i<6;i++){if(uSpot[i].z<.002)continue;vec3 s=at(uSpot[i].xy);vec3 r=p-s;r.y*=1.55;float l=length(r)/uSpot[i].z;if(l<1.7){float ang=atan(dot(r,vec3(0,1,0)),dot(r,normalize(cross(vec3(0,1,0),s))));float sp=fbm(vec3(l*5.5+ang*.25,cos(ang)*1.1,sin(ang)*1.1)+float(i)*4.,5);vec3 k=i==0?uSpotC*(.40+1.15*sp):vec3(.80,.74,.66)*(.8+.4*sp);if(i==0)k=mix(k,uSpotC*vec3(.78,.60,.55),smoothstep(.55,.1,l)*.6);float in1=smoothstep(1.02,.80,l+(sp-.5)*.22),ho=smoothstep(1.65,1.2,l)*(1.-in1);c=mix(c,vec3(.80,.74,.66)*(.85+.35*sp),ho*(i==0?.34:.22));c=mix(c,k,in1*(i==0?.95:.8));}}
  o=vec4(max(c,0.),1.);}`;

  /* ---- 지구의 구름: 무역풍과 편서풍, 저기압 소용돌이를 따라 흘려 만듭니다 ---- */
  S.cloudF = BASE + `
uniform vec4 uSpot[14];
vec3 at(vec2 a){float c=cos(a.y);return vec3(c*cos(a.x),sin(a.y),-c*sin(a.x));}
vec3 grad(vec3 p,float s){vec3 q=p*s;float e=.22;vec4 z=vec4(e,0,0,0);float a=n3(q);return vec3(n3(q+z.xyy)-a,n3(q+z.yxy)-a,n3(q+z.yyx)-a)/e;}
vec3 flow(vec3 p){float y=asin(clamp(p.y,-1.,1.));float u=.55*exp(-pow((abs(y)-.80)*3.4,2.))-.32*exp(-pow(y*3.,2.));vec3 w=cross(vec3(0,1,0),p)*u;w+=cross(p,grad(p,2.6)*.62+grad(p+5.,6.3)*.34+grad(p+9.,15.)*.17+grad(p+2.,36.)*.08);
  for(int i=0;i<14;i++){vec3 s=at(uSpot[i].xy);vec3 r=p-s;float l=length(r)/uSpot[i].z;if(l<3.){float k=exp(-l*l*.7);w+=(cross(s,p)*uSpot[i].w*3.4-r*uSpot[i].z*0.-r*1.1)*k;}}return w;}
void main(){
  vec2 a=vec2((v.x-.5)*2.*PI,(.5-v.y)*PI);vec3 p=at(a),p0=p;float y=a.y;const int K=40;for(int i=0;i<K;i++)p=normalize(p-flow(p)*.0125);
  float big=fbm(p0*2.3+uRnd.xyz*7.,4),mid=fbm(p*vec3(5.5,7.,5.5)+uRnd.zxy*9.,6),fine=fbm(p*vec3(19.,24.,19.)+3.,6),fl=fbm(p0*46.+(p-p0)*30.,5),fr=fbm(p0*120.+8.,4),st=ridge(p*vec3(13.,19.,13.)+11.,5);
  float ay=abs(y),wet=.20*exp(-pow((y-.09)*7.,2.))+.27*exp(-pow((ay-.95)*3.4,2.))-.20*exp(-pow((ay-.40)*4.2,2.))+.05*smoothstep(1.1,1.4,ay);
  float cy=0.;for(int i=0;i<14;i++){vec3 r=p0-at(uSpot[i].xy);float l=length(r)/uSpot[i].z;float sm=step(uSpot[i].z,.09);cy+=exp(-l*l*mix(.8,.5,sm))*mix(.16,.42,sm)-exp(-l*l*70.)*.9*sm;}
  float base=(mid-.5)*1.55+(big-.5)*1.35+wet+cy-.04;float br=(fine-.5)*1.0+(fl-.5)*.85+(fr-.5)*.45+(st-.42)*.40;float d=base+br;
  // 두꺼운 구름은 흰 덩어리로, 가장자리는 부서져 흩어지게
  float c=pow(smoothstep(-.02,.85,d),1.15)*(.62+.55*smoothstep(.32,.68,fl*.55+fine*.45));
  float trop=smoothstep(.70,.25,ay);c=max(c,smoothstep(.52,.70,fl*.62+fr*.38)*smoothstep(-.34,.10,base)*trop*.78);
  c=max(c,smoothstep(-.34,.40,base+(st-.42)*1.1+(fine-.5)*.5)*.20*smoothstep(.30,.62,st));
  o=vec4(clamp(c,0.,1.),0.,0.,1.);}`;

  /* ---- 토성과 목성 ---- */
  S.planetF = BASE + `
uniform sampler2D uMap,uRing;uniform float uFlat,uTurn,uRings,uShine;uniform vec3 uTint,uHaze;uniform vec4 uMoon[3];uniform vec3 uMoonC[3];
vec3 sq(vec3 p){return vec3(p.x,p.y/uFlat,p.z);}
vec4 ringAt(float r,float w){float x=(r-1.1)/1.3;if(x<0.||x>1.)return vec4(0);return textureLod(uRing,vec2(x,.5),max(log2(w/1.3*2048.),0.));}
vec3 body(vec3 p,vec3 d,float w){
  vec3 q=sq(p),n=normalize(vec3(q.x,q.y/uFlat,q.z));vec3 k=normalize(q);float lon=atan(-k.z,k.x)+uTurn;vec2 u=vec2(fract(lon/6.2831853+.5),.5-asin(clamp(k.y,-1.,1.))/PI);
  float nv=max(dot(n,-d),0.),lw=w/max(nv,.12);vec2 gx=vec2(w/6.283/max(length(k.xz),.15),0.),gy=vec2(0.,lw/PI);vec3 a=textureGrad(uMap,u,gx,gy).rgb*uTint;
  float mu=dot(n,uSun),l=smoothstep(-.05,.16,mu)*max(mu*.96+.04,0.),sh=1.;
  if(uRings>.5&&uSun.y*p.y<0.){float t=-p.y/uSun.y;vec3 r=p+uSun*t;float rr=length(r.xz);sh=1.-ringAt(rr,.012).a*.93;}
  for(int i=0;i<3;i++){if(uMoon[i].w<=0.)continue;vec3 m=uMoon[i].xyz-p;float t=dot(m,uSun);if(t>0.){float g=length(m-uSun*t);sh*=smoothstep(uMoon[i].w*.72,uMoon[i].w*1.18,g);}}
  float limb=pow(max(nv,0.),.42);vec3 c=a*l*sh*limb*1.95;
  c+=uHaze*pow(1.-nv,3.2)*smoothstep(-.12,.4,mu)*.55*sh;
  float back=smoothstep(.2,-.9,dot(-d,uSun));c+=uHaze*pow(1.-nv,7.)*smoothstep(-.35,.1,mu)*back*1.6;
  c+=a*uShine*(uRings>.5?(.25+.75*smoothstep(-.6,.5,n.y*sign(uSun.y))):1.)*limb;return c;}
void main(){
  vec3 d=ray(),e=uEye;vec3 c=stars(d,.55)+milky(d,.008);
  float sd=acos(clamp(dot(d,uSun),-1.,1.));vec3 sunny=vec3(1.,.97,.92)*(50.*smoothstep(.0052,.0036,sd)+.55*exp(-sd*30.)+.05*exp(-sd*6.));c+=sunny;
  vec3 es=sq(e),ds=sq(d);float L=length(ds);ds/=L;vec2 g=ball(es,ds,1.);g/=L;bool hit=g.x>0.&&g.x<1e8;float tb=hit?g.x:1e9;
  float b=length(cross(es,ds)),wpx=uPix*length(e);float ed=smoothstep(1.+wpx*.7,1.-wpx*.7,b)*step(dot(es,ds),0.);
  vec3 near=e+d*(-dot(es,ds)/L);
  // 달들
  float tm=1e9;vec3 mc=vec3(0);float ma=0.;for(int i=0;i<3;i++){float r=uMoon[i].w;if(r<=0.)continue;vec3 m=e-uMoon[i].xyz;float bb=length(cross(m,d)),tt=-dot(m,d);if(tt>0.&&tt<tm){float w=uPix*tt,aa=smoothstep(r+w*.7,r-w*.7,bb);if(aa>0.){vec2 h=ball(m,d,max(r,bb*1.0002));vec3 p=m+d*(h.x<1e8?h.x:tt);vec3 n=normalize(p);float mu=max(dot(n,uSun),0.),t0=fbm(n*3.3+float(i)*7.,4),t1=fbm(n*11.+float(i)*3.,3);vec3 a=uMoonC[i]*(.55+.6*t0+.5*(t1-.5));if(i==0)a=mix(a,vec3(.42,.20,.07),smoothstep(.55,.72,t1*.6+t0*.4)*.7);
      vec3 P=uMoon[i].xyz+p;vec3 PS=sq(P),SS=normalize(sq(uSun));float bs=length(cross(PS,SS));float ec=dot(PS,SS)<0.?smoothstep(.97,1.03,bs):1.;tm=tt;ma=aa;mc=a*sqrt(mu)*1.9*ec+a*uShine*.8;}}}
  vec3 pl=vec3(0);if(ed>0.){float t=hit?g.x:-dot(es,ds)/L;vec3 p=e+d*t;p=p/length(sq(p));pl=body(p,d,uPix*t);}
  float tr=1e9;vec4 rg=vec4(0);
  if(uRings>.5&&abs(d.y)>1e-4){tr=-e.y/d.y;if(tr>0.){vec3 p=e+d*tr;float r=length(p.xz),w=uPix*tr/max(abs(d.y),.02)*abs(dot(normalize(p.xz),normalize(d.xz)))+uPix*tr;vec4 q=ringAt(r,w);
      if(q.a>.001){float sg=dot(p,uSun);vec3 ps=sq(p),ss=normalize(sq(uSun));float bs=length(cross(ps,ss)),sh=dot(ps,ss)<0.?mix(.035,1.,smoothstep(.955,1.035,bs)):1.;float ld=max(abs(uSun.y),.06),same=step(0.,uSun.y*-d.y);
        float ph=dot(d,uSun),fw=pow(max(ph,0.),10.);float op=q.a,lit=mix((1.-op)*op*1.5*(.55+2.6*fw)+.012,op*(.55+.45*smoothstep(0.,.25,ld)+.35*pow(max(-ph,0.),8.)),same);
        vec3 nn=normalize(p);float ps2=smoothstep(-.4,1.,dot(nn,uSun))*.03;rg=vec4(q.rgb*(lit*sh*1.18+ps2*op+uShine*.25*op),smoothstep(0.,1.,op*1.02));}}}
  // 뒤에서 앞으로 차례로 겹칩니다
  float tp=hit?g.x:-dot(es,ds)/L;bool rf=tr<tp;
  if(!rf&&tr<1e8&&tr>0.)c=c*(1.-rg.a)+rg.rgb;if(tm>tp&&ma>0.)c=mix(c,mc,ma);c=mix(c,pl,ed);
  if(ed<1.)c+=uHaze*exp(-max(b-1.,0.)/.0042)*smoothstep(-.25,.35,dot(normalize(near),uSun))*.35*(1.-ed)*step(dot(es,ds),0.);
  if(tm<=tp&&ma>0.&&tm>tr)c=mix(c,mc,ma);if(rf&&tr>0.)c=c*(1.-rg.a)+rg.rgb;if(tm<=tp&&ma>0.&&tm<=tr)c=mix(c,mc,ma);
  o=vec4(c,1.);}`;

  /* ---- 태양 ---- */
  S.sunF = BASE + `
uniform vec3 uX,uY;uniform vec4 uLoop[7];uniform mat3 uRot;
vec3 heat(float t){t=clamp(t,0.,1.6);return vec3(smoothstep(-.05,.50,t)*1.05+max(t-.6,0.)*1.9,pow(max(t,0.),1.9)*.86+max(t-.75,0.)*1.3,pow(max(t,0.),4.2)*.30+max(t-1.,0.)*1.5);}
float cells(vec3 p,float t){vec3 i=floor(p),f=p-i;float a=9.,b=9.;for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 g=vec3(x,y,z);vec3 r=textureLod(uN,(i+g+.5)/32.,0.).xyz;r=.5+.38*sin(t*(.5+r)+6.2831*r);vec3 q=g+r-f;float l=dot(q,q);if(l<a){b=a;a=l;}else b=min(b,l);}return sqrt(b)-sqrt(a);}
void main(){
  vec3 d=ray(),e=uEye;float dist=length(e);vec2 g=ball(e,d,1.);float tc=-dot(e,d);vec3 m=e+d*tc;float b=length(m);vec2 s=vec2(dot(m,uX),dot(m,uY));float an=atan(s.y,s.x),h=b-1.,px=uPix*tc;
  vec3 c=vec3(0);
  if(g.x<1e8){vec3 n=normalize(e+d*g.x),p=uRot*n;float mu=max(dot(n,-d),0.),w=uPix*g.x/max(mu,.1);
    float act=smoothstep(.54,.74,fbm(p*vec3(2.1,3.2,2.1)+uRnd.xyz*8.,3)+.16*exp(-pow((abs(p.y)-.30)*5.,2.))-.03);
    vec3 fl=vec3(n3(p*9.+uT*.03),n3(p*9.+5.-uT*.025),n3(p*9.+11.))-.5;
    float net=ridge(p*7.+fl*.9+vec3(0,uT*.006,0),4),fine=fbm(p*34.+fl*2.5-vec3(uT*.02),4),gr=cells(p*46.+fl,uT*.55);gr=mix(.38,smoothstep(.02,.55,gr),smoothstep(.030,.008,w));
    float fil=ridge(p*vec3(5.,11.,5.)+fl*1.6+20.,4);
    float t=.42+.34*(net-.4)+.42*(fine-.5)+.12*(gr-.4)+.16*(fbm(p*2.6+9.,3)-.5);t+=act*(.26+.62*pow(ridge(p*22.+fl*4.+uT*.02,4),2.2));t-=.17*smoothstep(.70,.90,fil)*smoothstep(.45,.62,n3(p*2.3+40.))*(1.-act*.6);
    float sp=smoothstep(.74,.86,fbm(p*6.3+uRnd.zxy*13.,3)+act*.20-.02)*act;t=mix(t,.10+.10*gr,sp);t+=.10*smoothstep(.0,.6,sp)*(1.-smoothstep(.6,1.,sp));
    t*=mix(1.,.80,pow(1.-mu,2.));t+=.34*pow(1.-mu,5.);c=heat(t)*1.12;
    float ed=smoothstep(1.,1.-px*1.5,b);c=mix(heat(.62),c,ed);}
  // 테두리의 불길과 코로나
  float k=smoothstep(1.-px,1.+px,b);if(k>0.){
    vec3 q=vec3(cos(an),sin(an),0.);float hh=max(h,0.);
    float ray0=fbm(vec3(q.xy*3.2,hh*.7-uT*.008)+uRnd.wxy*9.,4),ray1=fbm(vec3(q.xy*11.,hh*1.1-uT*.012)+3.,4);float cor=exp(-hh*5.6)*.34*(.30+1.5*ray0*ray1*2.2)+.026/(1.+hh*hh*22.)*(.3+ray0);
    c+=mix(vec3(1.,.40,.10),vec3(1.,.60,.30),clamp(hh*1.6,0.,1.))*cor*k*1.3;
    float sp=ridge(vec3(q.xy*46.,hh*30.-uT*.10),3),lim=.006+.013*n3(vec3(q.xy*17.,uT*.03));c+=heat(.75)*smoothstep(lim,0.,hh)*(.35+sp)*k*.95;}
  for(int i=0;i<7;i++){vec4 L=uLoop[i];float da=an-L.x;da=atan(sin(da),cos(da));float x=da/L.y,y=max(h,-.02)/L.z;if(abs(x)>1.9||y>1.7)continue;
    float wob=(fbm(vec3(x*2.3,y*2.6,float(i)*5.+uT*.035),4)-.5);float r=length(vec2(x+wob*.42,y+wob*.34));
    float str=pow(ridge(vec3(r*4.6,atan(y,x)*1.5+uT*.05*(L.w>0.?1.:-1.),float(i)*9.+uT*.015),5),1.7),arc=exp(-pow((r-.86)*3.4,2.))+.35*exp(-pow((r-.5)*3.6,2.));
    float veil=exp(-pow((r-.75)*2.2,2.))*.12;float a=(arc*str*1.35+veil*(.7+wob))*smoothstep(1.7,.9,r)*smoothstep(-.02,.05,y+.03);c+=heat(.50+.32*str)*a*abs(L.w)*smoothstep(1.-.012,1.,b);}
  c+=stars(d,.16)*smoothstep(.25,1.1,h);
  o=vec4(max(c,0.),1.);}`;

  /* ---- 성운: 낮은 해상도로 부피를 훑고(1), 별과 함께 크게 폅니다(2) ---- */
  S.nebF = BASE + `
uniform vec3 uA,uB,uC,uCore;uniform float uSteps;
float dens(vec3 p,out float hot){vec3 w=(n4(p*.62+uRnd.xyz*17.).xyz-.5)*1.5+(n4(p*1.45+3.).xyz-.5)*.62;vec3 q=p+w;float a=fbm(q*.95+uRnd.zyx*11.,5),r=ridge(q*1.55+7.,4);float l=length(p*vec3(.72,.95,1.));
  float cav=smoothstep(.45,1.55,length((p-uCore)*vec3(1.,1.15,.8))+(a-.5)*1.9);hot=smoothstep(1.9,.2,length(p-uCore));float m=smoothstep(.46,.78,a*.72+r*.36-.05*l)*cav*smoothstep(3.7,1.6,l);return m;}
void main(){
  vec3 d=ray();float t=1.6,te=8.4,dt=(te-t)/uSteps;t+=dt*ign(gl_FragCoord.xy+floor(uRnd.w*64.));vec3 c=vec3(0);float T=1.;
  for(float i=0.;i<uSteps;i++){vec3 p=uEye+d*t;float hot,m=dens(p,hot);
    if(m>.004){float dm,x;vec3 lv=uCore-p;float ll=length(lv);x=dens(p+lv/ll*.20,dm)*1.2+dens(p+lv/ll*.55,dm)*1.6;float sh=exp(-x*2.1),fall=1./(.35+ll*ll*.75);
      float k=n3(p*1.25+uRnd.yzx*23.),k2=n3(p*3.1+9.);vec3 em=mix(uB,uA,smoothstep(.25,.95,hot*1.1+(k-.5)*.75));em=mix(em,uC,smoothstep(.50,.78,k2+(1.-hot)*.15)*.75);
      float a=m*dt*3.9;vec3 s=em*(sh*fall*2.3+.016)+vec3(1.,.86,.72)*sh*fall*fall*.22;c+=T*(1.-exp(-a))*s;T*=exp(-a*.92);if(T<.02)break;}
    float gl=length(p-uCore);c+=T*uA*dt*.020/(.10+gl*gl*1.6);t+=dt;}
  o=vec4(c,T);}`;
  S.nebMixF = BASE + `
uniform sampler2D uLow;uniform vec2 uLowS;uniform vec4 uLead[24];uniform vec3 uLeadC[24];uniform mat3 uInv;uniform float uAsp;
vec4 soft(vec2 u){vec2 t=1./uLowS;vec4 s=vec4(0);float w=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float k=(x==0?2.:1.)*(y==0?2.:1.);s+=texture(uLow,u+vec2(x,y)*t*.8)*k;w+=k;}return s/w;}
void main(){vec3 d=ray();vec4 n=soft(v);vec3 c=stars(d,.9)*mix(.12,1.,n.a)+milky(d,.02)*n.a+n.rgb;
  // 앞쪽의 밝은 별: 망원경 사진처럼 네 갈래 빛살
  vec2 q=(v*2.-1.)*vec2(uAsp,1.);for(int i=0;i<24;i++){vec4 L=uLead[i];vec2 p=q-L.xy;float px=2./uLowS.y*.5,r=length(p),z=L.z;float co=z*.00009/(r*r+.00001*z+px*px*.35);float sp=0.;if(z>.55){vec2 a=abs(mat2(.966,.259,-.259,.966)*p);float w=px*.9;sp=(exp(-a.x/(.045*z*z))*exp(-a.y*a.y/(w*w))+exp(-a.y/(.045*z*z))*exp(-a.x*a.x/(w*w)))*z*1.1;}c+=uLeadC[i]*min(co+sp,9.)*L.w;}
  o=vec4(c,1.);}`;

  /* ---- 은하: 위에서 본 그림을 한 장 만들어 두고(1), 얇은 원반으로 비스듬히 봅니다(2), 별과 성단은 점으로(3) ---- */
  const ARMS = `
uniform vec4 uGal;// 감긴 정도, 팔의 수, 막대 길이, 씨앗
float arm(vec2 p,out float r,out float ph){r=length(p);float a=atan(p.y,p.x);ph=a*uGal.y-log(max(r,.03))*uGal.y*uGal.x;return a;}
`;
  S.diskF = BASE + ARMS + `
void main(){
  vec2 p=(v*2.-1.)*1.12;vec3 s=vec3(p*3.,uGal.w);vec2 w=(vec2(fbm(s,4),fbm(s+11.,4))-.5)*.24+(vec2(fbm(s*3.4,4),fbm(s*3.4+17.,4))-.5)*.10;vec2 q=p+w*smoothstep(.06,.4,length(p));float r,ph;arm(q,r,ph);
  float cr=cos(ph),A=pow(max(.5+.5*cr,0.),1.7),B=pow(max(.5+.5*cos(ph*.5+1.3),0.),6.)*.45*(uGal.y>2.5?1.:.35);float fall=exp(-r*3.1)*smoothstep(1.08,.72,r),spur=ridge(vec3(q*9.,uGal.w+3.),5);
  float cl=fbm(vec3(q*13.,uGal.w+5.),5),fi=fbm(vec3(q*46.,uGal.w),4);float dsk=smoothstep(.10,.30,r);
  float young=(A*(.45+1.5*cl*cl*2.)+B*cl)*dsk*(.4+.8*fi);
  // 팔 안쪽 가장자리를 따라 어두운 먼지 길
  float lane=pow(max(.5+.5*cos(ph+1.05),0.),7.)*1.35+pow(max(.5+.5*cos(ph+.35),0.),9.)*.4;float dust=(lane*(.35+1.2*spur)+.80*smoothstep(.46,.72,spur)*(.35+A))*smoothstep(.05,.18,r)*smoothstep(1.02,.55,r)*(.5+.9*fbm(vec3(q*24.,uGal.w+8.),4));
  float hii=smoothstep(.70,.86,fbm(vec3(q*58.,uGal.w+21.),3)+A*.16)*A*dsk*smoothstep(.98,.6,r);
  vec2 bq=mat2(cos(uGal.w),-sin(uGal.w),sin(uGal.w),cos(uGal.w))*p;float bar=exp(-pow(length(bq*vec2(1.,3.1))/max(uGal.z,.02),2.2))*.9;
  vec3 c=vec3(1.,.77,.52)*exp(-r*5.4)*1.25*(.8+.4*fi)+vec3(.92,.80,.70)*fall*.12*(.3+1.4*cl*fi)+vec3(.46,.63,1.)*young*fall*2.6+vec3(1.,.28,.42)*hii*fall*4.0+vec3(1.,.80,.56)*bar;c*=smoothstep(1.1,.55,r);
  o=vec4(c,dust);}`;
  S.galF = BASE + `
uniform sampler2D uDisk;uniform float uSpinA;uniform vec4 uFar[10];uniform vec4 uFarC[10];uniform float uAsp;
void main(){
  vec3 d=ray(),e=uEye;vec3 c=stars(d,.34);float H=.030;
  // 멀리 있는 다른 은하들
  vec2 q=(v*2.-1.)*vec2(uAsp,1.);for(int i=0;i<10;i++){vec4 f=uFar[i];vec2 p=q-f.xy;if(dot(p,p)>f.z*f.z*40.)continue;float cs=cos(f.w),sn=sin(f.w);p=mat2(cs,-sn,sn,cs)*p;p.y/=uFarC[i].w;float r=length(p)/f.z,a=atan(p.y,p.x);c+=uFarC[i].rgb*(exp(-r*2.4)*.34*(.7+.5*cos(a*2.-log(r+.05)*4.))+.8*exp(-r*r*22.));}
  float t0=(H*3.-e.y)/d.y,t1=(-H*3.-e.y)/d.y;float a=min(t0,t1),b=max(t0,t1);a=max(a,0.);vec3 g=vec3(0);float T=1.;float cs=cos(uSpinA),sn=sin(uSpinA);
  if(b>a){float len=min(b-a,3.2);const int K=22;float dt=len/float(K),t=a+dt*ign(gl_FragCoord.xy);float lod=log2(max(uPix*length(e)*900.,1.));
    for(int i=0;i<K;i++){vec3 p=e+d*t;float r=length(p.xz);if(r<1.12){vec2 u=mat2(cs,-sn,sn,cs)*p.xz/1.12*.5+.5;vec4 s=textureLod(uDisk,u,lod);float h=abs(p.y),n=exp(-h*h/(H*H*(.5+1.6*exp(-r*7.)))),k=exp(-h*h/(H*H*.12));
        float da=s.a*k*dt*85.;vec3 ab=exp(-da*vec3(.72,1.,1.42));g+=T*s.rgb*n*dt*13.;c*=ab;T*=ab.g;g*=mix(vec3(1.),vec3(1.04,1.,.94),da*.3);}t+=dt;}}
  // 가운데 부푼 별 무리
  vec3 es=e*vec3(1.,1.55,1.),ds=d*vec3(1.,1.55,1.);float L=length(ds);ds/=L;float bb=length(cross(es,ds));float bl=.020/(bb*bb*5.2+.0075)*exp(-bb*4.6)+.6*exp(-bb*bb*260.);float under=smoothstep(.0,.03,bb);
  c+=g+vec3(1.,.80,.56)*bl*mix(1.,.45+.55*T,.85)*.42;
  o=vec4(c,1.);}`;
  S.dotV = HEAD + `layout(location=0) in vec4 aP;layout(location=1) in vec4 aC;uniform mat3 uCam;uniform vec2 uTan;uniform vec3 uEye;uniform float uSpinA,uSize;out vec3 k;
void main(){float c=cos(uSpinA),s=sin(uSpinA);vec3 p=vec3(c*aP.x-s*aP.z,aP.y,s*aP.x+c*aP.z)-uEye;vec3 q=transpose(uCam)*p;k=aC.rgb*aC.a;gl_Position=vec4(q.xy/uTan,-q.z*.5,-q.z);gl_PointSize=max(aP.w*uSize,1.);}`;
  S.dotF = HEAD + `in vec3 k;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);o=vec4(k*exp(-r*3.6)*step(r,1.),0.);}`;

  /* ---- 블랙홀: 중력에 휘는 빛의 길을 한 걸음씩 따라갑니다 (슈바르츠실트, 반지름 1) ---- */
  S.holeF = BASE + `
uniform float uSteps,uTaps;uniform vec3 uHotC;
vec4 disk(vec3 p,vec3 d,float w){float r=length(p.xz);const float A=2.7,B=11.5;if(r<A||r>B)return vec4(0);float a=atan(p.z,p.x),om=5.2/pow(r,1.5);float x=(r-A)/(B-A);
  float fade=pow(max(1.-x,0.),1.3),n=0.;for(int i=0;i<2;i++){float per=26.,ph=fract(uT/per+float(i)*.5),k=1.-abs(ph*2.-1.);float aa=a+om*(ph-.5)*per*.42+float(i)*2.1;vec2 u=vec2(cos(aa),sin(aa));float s=fbm(vec3(u*(1.6+r*.12),r*2.1+float(i)*9.),5),f=ridge(vec3(u*(3.2),r*5.2+float(i)*5.),4);n+=k*(s*.62+f*.5);}
  float den=smoothstep(.34,.86,n)*smoothstep(0.,.09,x)*pow(max(1.-x,0.),1.7);float bands=.72+.28*sin(r*7.+n*5.);
  // 도는 방향에 따라 다가오는 쪽이 더 밝고 푸르게(도플러)
  vec3 vel=normalize(vec3(p.z,0.,-p.x))*sqrt(.5/max(r-1.,.6))*1.0;float be=length(vel),ga=1./sqrt(max(1.-be*be,.08));float dop=1./(ga*(1.+dot(vel,d)));float gr=sqrt(max(1.-1.5/r,.05));float g=dop*gr;
  float T=pow(A/r,.72);float I=pow(g,2.3)*T*T*3.6;vec3 hot=mix(vec3(1.,.36,.10),mix(vec3(1.,.72,.42),uHotC,smoothstep(.75,1.25,T*g)),smoothstep(.25,.85,T*g));
  return vec4(hot*I*(.25+1.15*den)*bands*fade*1.25,clamp(den*1.6+.55*pow(1.-x,3.)*smoothstep(0.,.05,x),0.,.98));}
vec3 trace(vec3 d,float jit){
  vec3 p=uEye,d0=d;vec3 c=vec3(0);float T=1.;vec3 hv=cross(p,d);float h2=dot(hv,hv);float r=length(p);
  // 멀리서는 한 번에 다가갑니다
  float far=13.;if(r>far){vec2 g=ball(p,d,far);if(g.x<1e8&&g.x>0.){p+=d*g.x*.999;}else{float b=length(cross(p,d));vec3 q=normalize(p-d*dot(p,d));d=normalize(d-q*1.0*2./max(b,1.));r=1e9;}}
  bool in1=false;float hits=0.;if(r<1e8){float j=.8+.4*fract(ign(gl_FragCoord.xy)+jit);
    for(float i=0.;i<uSteps;i++){float rr=dot(p,p);r=sqrt(rr);if(r<1.){in1=true;break;}if(r>far*1.05&&dot(p,d)>0.)break;float dt=clamp((r-.92)*.16,.035,.75)*(i<1.?j:1.);if(abs(p.y)<.6)dt=min(dt,max(abs(p.y)*.9+.05,.05)*1.6);
      vec3 a=-1.5*h2*p/(rr*rr*r);vec3 d1=d+a*dt*.5,p1=p+d1*dt;
      if(p.y*p1.y<0.){float k=p.y/(p.y-p1.y);vec3 q=mix(p,p1,k);vec4 s=disk(q,normalize(d1),0.);s*=hits<.5?1.:hits<1.5?.85*smoothstep(2.66,2.80,sqrt(h2)):0.;hits+=1.;c+=T*s.rgb*(.3+s.a);T*=1.-s.a;if(T<.01)break;}
      // 원반 위아래로 옅게 번지는 빛
      float rq=length(p1.xz);if(rq>2.5&&rq<11.){float gl=exp(-abs(p1.y)*(7.5-rq*.35))*exp(-(rq-2.5)*.42);c+=T*vec3(1.,.55,.24)*gl*dt*.030;}
      p=p1;d=d1-1.5*h2*p1/pow(dot(p1,p1),2.5)*dt*.5;}
  }
  // 한 바퀴 돌아 나온 빛의 가는 고리. 화소보다 가늘어 광선으로 좇으면 점선이 되므로 굵기를 화소에 맞춰 그립니다
  {float b=sqrt(h2),w=max(.013,uPix*length(uEye)*.75);vec3 sd=normalize(cross(vec3(0,1,0),-normalize(uEye)));float lr=dot(normalize(d0+normalize(uEye)*dot(d0,-normalize(uEye))),sd);c+=T*vec3(1.,.70,.42)*exp(-pow((b-2.62)/w,2.))*min(.012/w,.8)*(1.2-.8*lr);}
  if(!in1&&T>.01){vec3 q=normalize(d);c+=T*(stars(q,.95)+milky(q,.014));}
  return c;}
void main(){vec3 c=vec3(0);for(float i=0.;i<uTaps;i++){vec2 a=uTaps<1.5?vec2(0):uTaps<2.5?(i<.5?vec2(-.25,.25):vec2(.25,-.25)):vec2(fract(i*.5)-.25,floor(i*.5)*.5-.25)*vec2(1.,1.)*1.1;vec3 k=min(trace(normalize(uCam*vec3((v*2.-1.)*uTan+a*uPix,-1.)),i*.37),vec3(8.));c+=k;}
  o=vec4(c/uTaps,1.);}`;

  window.SpaceShaders = S;
})();
