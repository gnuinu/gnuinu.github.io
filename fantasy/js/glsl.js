// 중세 판타지와 미래 도시 배경의 셰이더. 좌표는 미터이고 z 가 위, 카메라는 +y 를 봅니다.
// 성과 마을, 도시는 블렌더에서 빛을 나눠 찍은 그림이고, 하늘과 구름, 물, 안개, 등대 빛줄기, 새와 꽃잎은 여기서 그립니다.
(() => {
  'use strict';
  const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;
`, F = {};
  F.quadV = HEAD + `out vec2 v;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);v=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;

  // 구름의 결을 담은 64칸 상자. 어느 방향으로 이어 붙여도 이음매가 없습니다.
  F.noiseF = HEAD + `in vec2 v;out vec4 o;uniform float uZ;
vec3 h3(vec3 p,float n){uvec3 q=uvec3(ivec3(mod(p,n))+7);uint a=q.x*1597334677u^q.y*3812015801u^q.z*2798796415u;a^=a>>15;a*=2246822519u;a^=a>>13;uint b=a*3266489917u;b^=b>>16;uint c=b*668265263u;c^=c>>15;return vec3(uvec3(a,b,c)>>8)/16777215.;}
float cell(vec3 p,float n){p*=n;vec3 i=floor(p),f=p-i;float m=1.;for(int z=-1;z<2;z++)for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec3 g=vec3(x,y,z),d=g+h3(i+g,n)-f;m=min(m,dot(d,d));}return 1.-sqrt(m);}
float gn(vec3 p,float n){p*=n;vec3 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);float r=0.;for(int k=0;k<8;k++){vec3 g=vec3(k&1,(k>>1)&1,k>>2),w=mix(1.-u,u,g);r+=w.x*w.y*w.z*dot(normalize(h3(i+g,n)-.5),f-g);}return r;}
void main(){vec3 p=vec3(v,uZ);float a=0.,w=.6;for(float n=4.;n<33.;n*=2.){a+=gn(p,n)*w;w*=.5;}a=clamp(a*1.05+.5,0.,1.);
  float b=cell(p,4.)*.625+cell(p,8.)*.25+cell(p,16.)*.125,c=cell(p,8.)*.625+cell(p,16.)*.25+cell(p,32.)*.125;o=vec4(clamp(mix(b,1.,0.)*.55+a*.62-.12,0.,1.),b,c,a);}`;

  const SKY = `uniform sampler3D uN;uniform vec4 uRect;uniform vec3 uEye,uSun,uSunC,uZen,uMid,uHor,uGlow,uAmb,uSeed;uniform float uT,uNight;
vec3 ray(vec2 v){return vec3(uRect.x+(v.x*2.-1.)*uRect.z,1.,uRect.y+(v.y*2.-1.)*uRect.w);}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float dither(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
// 해가 있는 쪽 수평선일수록 밝고 붉습니다
vec3 air(vec3 d){float h=max(d.z,0.),s=max(dot(d,uSun),0.),l=pow(s,5.);vec3 c=mix(uHor,uMid,smoothstep(0.,.20,h));c=mix(c,uZen,smoothstep(.10,.52,h));c=mix(c*mix(.62,1.,smoothstep(-.2,.95,s)),c,uNight);
  return c+uGlow*(l*.17*exp(-h*4.5)+pow(s,40.)*.20+pow(s,500.)*.30);}
`;
  const SWELL = `// 구름바다의 높이: 뭉게뭉게 솟은 봉우리와 골
float swell(vec2 p){vec2 q=p-uWind*uWhen*.10+uSeed.xy*900.;float a=textureLod(uN,vec3(q/1500.,.2+uWhen*.0002),0.).a,b=textureLod(uN,vec3(q/520.,.6+uWhen*.0005),0.).g,far=smoothstep(300.,2600.,p.y);return 3.+(a-.5)*mix(52.,150.,far)+(b-.45)*mix(36.,60.,far)+(textureLod(uN,vec3(q.yx/190.,.35+uWhen*.0010),0.).g-.5)*17.*(1.-far);}
`;
  // 구름: 빛줄기를 따라 가며 두께와 햇빛을 더합니다. 여러 프레임에 나눠 그리므로 넉넉하게 계산합니다.
  F.cloudF = HEAD + SKY + `in vec2 v;layout(location=0) out vec4 o;layout(location=1) out vec4 o1;uniform float uWhen,uSea,uCover;uniform vec2 uWind;uniform int uSteps;
const float LO=1300.,HI=5200.;
float sky(vec3 p,bool fine){float h=(p.z-LO)/(HI-LO);if(h<0.||h>1.)return 0.;p.xy-=uWind*uWhen;p+=uSeed*9000.;
  float big=textureLod(uN,vec3(p.xy/46000.,.31),0.).a*.6+textureLod(uN,vec3(p.yx/19000.,.77),0.).a*.4,c=smoothstep(.62-uCover*.34,.80-uCover*.22,big);if(c<.01)return 0.;
  float base=textureLod(uN,p/vec3(12500.,12500.,7800.)+vec3(0,0,uWhen*.0006),0.).r,shape=smoothstep(0.,.10,h)*smoothstep(1.,.28,h);float d=base*shape-(1.-c*.72);
  if(fine&&d>-.14){vec3 q=p/vec3(4200.,4200.,3400.);float e=textureLod(uN,q+vec3(0,0,-uWhen*.0022),0.).b;d-=smoothstep(.90,.35,e)*.30*mix(1.,.6,h);d-=smoothstep(.90,.35,textureLod(uN,q*4.1+.4,0.).b)*.13;d+=.13;}return clamp(d*3.4,0.,1.);}
${SWELL}float sea(vec3 p,bool fine){float top=swell(p.xy);if(p.z>top+3.)return 0.;vec3 q=p;q.xy-=uWind*uWhen*.10;float e=textureLod(uN,q/vec3(120.,120.,90.)+vec3(0,0,uWhen*.0018),0.).g*.60+(fine?textureLod(uN,q/38.+vec3(0,0,uWhen*.004),0.).b*.40:.2);return clamp((top-p.z)/16.+(e-.60)*2.6,0.,1.);}
float hg(float c,float g){return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5);}
// 4×4 칸에 고르게 나눈 값: 합칠 때 네 칸 폭으로 평균 내면 무늬가 남지 않는다
float grid(vec2 p){ivec2 q=ivec2(p)&3,h=q&1,g=q>>1;int a=(h.x^h.y)*2+h.y,b=(g.x^g.y)*2+g.y;return (float(a*4+b)+.5)/16.;}
void main(){vec3 d=ray(v),n=normalize(d);float len=length(d),cs=dot(n,uSun),dz=grid(gl_FragCoord.xy);vec3 acc=vec3(0);float T=1.,far=1e5;
  vec3 L=normalize(vec3(uSun.xy,max(uSun.z,.10)));float ph=.40+min(hg(cs,.55)*.20,.75)+min(hg(cs,.90)*.012,.75);
  if(uSea>.5&&n.z<.30){ // 구름바다
    float t0=n.z<0.?max(2.,(uEye.z-62.)/max(-n.z,1e-4)*0.):2.,t=t0,hit=-1.;int N=uSteps*2;
    for(int i=0;i<N;i++){float st=max(1.6,t*.020)*(i==0?dz+.2:1.);t+=st;if(t>9000.||T<.02)break;vec3 p=uEye+n*t;if(p.z>150.&&n.z>0.)break;float gap=p.z-swell(p.xy)-4.;if(gap>0.){t+=min(gap*1.1/max(.25,1.),t*.06);continue;}float q=sea(p,true);if(q<.01)continue;if(hit<0.)hit=t;
      float sh=0.;for(int j=1;j<6;j++){float s=float(j*j)*3.2;sh+=sea(p+L*s,j<3)*float(2*j-1)*3.2;}float light=exp(-sh*.070)*.80+exp(-sh*.012)*.20,up=smoothstep(-26.,30.,p.z)*.75+.25*clamp((p.z-swell(p.xy))/20.+1.,0.,1.);
      vec3 c=uSunC*light*ph*mix(.05,.62,up)+uAmb*mix(.16,.88,up);float mist=1.-exp(-t/1900.);c=mix(c,air(normalize(vec3(n.xy,.015))),mist);float a=(1.-exp(-q*st*.17))*exp(-t*t/2.4e7);acc+=T*a*c;T*=1.-a;}
    if(hit>0.)far=hit/len;}
  if(T>.02&&n.z>.006){float a=LO/n.z,b=min(HI/n.z,a+26000.);if(a<60000.){float st=(b-a)/float(uSteps)*.62,t=a+st*dz;float keep=T;
    for(int i=0;i<uSteps*2;i++){if(T<.02*keep||t>b)break;vec3 p=n*t;if(sky(p,false)<=0.){t+=st*2.;continue;}float q=sky(p,true);
      if(q>.003){float sh=0.;for(int j=1;j<6;j++){float s=float(j*j)*62.;sh+=sky(p+L*s,j<4)*float(2*j-1)*62.;}float light=exp(-sh*.0052)*.80+exp(-sh*.0010)*.20,h=(p.z-LO)/(HI-LO);
        vec3 c=uSunC*light*ph*(1.-exp(-q*7.)*.45)*.80+uAmb*mix(.24,1.05,h*h*.6+h*.4)*(1.-q*.25);float mist=1.-exp(-t/24000.);c=mix(c,air(n),mist);float al=1.-exp(-q*st*.0042);acc+=T*al*c;T*=1.-al;}
      t+=st;}
    }}
  o=vec4(acc,1.-T);o1=vec4(far,0.,0.,1.);}`;

  // 햇살: 하늘의 밝은 곳을 해에서 바깥쪽으로 늘입니다
  F.rayF = HEAD + `in vec2 v;out vec4 o;uniform sampler2D uA;uniform vec2 uAt;uniform float uLen,uAsp;void main(){vec2 d=(uAt-v)*uLen;vec3 c=vec3(0);float w=0.,k=1.;float z=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));for(int i=0;i<12;i++){c+=texture(uA,v+d*(float(i)+z*.9)/12.).rgb*k;w+=k;k*=.93;}o=vec4(c/w,1.);}`;

  const NEAR = `uniform vec4 uBend,uBend2;uniform vec4 uPic,uFog;uniform vec3 uFogC,uKey,uTop,uShift;
// 화면의 각도를 그림의 자리로
vec2 at(vec2 a){return (a-uPic.xy)/uPic.zw;}
float dist(float r){return .5*exp(r*255./254.*10.0858);}
// 낮은 곳에 깔리는 안개를 거리만큼 더합니다
float haze(vec3 d,float z){float a=uEye.z,b=d.z*z,k=uFog.y,h=abs(b)<.01?exp(-a*k):(exp(-a*k)-exp(-(a+b)*k))/(b*k);return 1.-exp(-(z*uFog.x+max(h,0.)*z*uFog.z)*length(d));}
// 말려 올라간 땅(접힌 도시): uBend = 접히기 시작하는 거리, 첫 굽이의 반지름과 끝 각, 둘째 굽이의 끝 각. uBend2 = 둘째 굽이의 중심과 반지름. 시선이 강물에 닿는 앞뒤 거리(x), 땅을 따라간 거리(y), 기운 각(z)
vec3 fold(float m){for(int i=0;i<2;i++){float R=(i==0?uBend.y:uBend2.z)+6.;vec2 o=vec2(0.,uEye.z)-(i==0?vec2(uBend.x,uBend.y+6.):uBend2.xy);float A=1.+m*m,B=o.x+m*o.y,D=B*B-A*(dot(o,o)-R*R);if(D<0.)continue;float y=(sqrt(D)-B)/A;vec2 p=o+y*vec2(1.,m);float a=atan(p.x,-p.y),lo=i==0?0.:uBend.z;
  if(a>=lo&&a<=(i==0?uBend.z:uBend.w+.03))return vec3(y,uBend.x+(i==0?a*uBend.y:uBend.z*uBend.y+(a-uBend.z)*uBend2.z),a);}return vec3(0);}
vec3 upAt(vec3 p){return uBend.x>0.&&p.y>uBend.x?normalize(vec3(0.,uBend.x-p.y,uBend.y+6.-p.z)):vec3(0,0,1);}
vec3 mist(vec3 d){vec3 n=normalize(vec3(d.x,1.,max(d.z,.004)));float s=max(dot(n,uSun),0.);return uFogC*(.72+.28*s)+uSunC*(pow(s,9.)*.13+pow(s,60.)*.12)*(1.-uNight*.75);}
`;
  F.mainF = HEAD + SKY + NEAR + `in vec2 v;layout(location=0) out vec4 o;layout(location=1) out vec4 o1;
uniform sampler2D uLow,uHigh,uSky,uLamp,uData,uCa,uCb,uDa,uDb;uniform vec4 uMix,uBeam,uWx;uniform vec3 uFire,uHot,uMoonC,uDeep;uniform vec2 uWind,uPhase;uniform float uCloudZ,uSea,uBlend,uStars,uSway,uDisc,uWet,uMoon,uPix,uKindle,uFlick;
${SWELL.replace(/uWhen/g, 'uT')}vec3 lit(vec2 p,float n){vec3 c=vec3(0);if(uMix.x>.001)c+=texture(uLow,p).rgb*1.25*uKey;if(uMix.y>.001)c+=texture(uHigh,p).rgb*1.25*uTop;c+=texture(uSky,p).rgb*1.25*uAmb*uMix.z;
  if(uMix.w>.001){vec3 l=texture(uLamp,p).rgb;float m=max(l.r,l.g),k=smoothstep(.45,1.,m);c+=l*2.*mix(vec3(1.),uHot,k)*uFire*n;}return c;}
// 구름은 조금 전에 그린 두 장을 바람만큼 밀어서 겹칩니다
vec2 slide(vec3 d,float dt,float h,float k){float z=abs(d.z)<.012?.012*sign(d.z+1e-6):d.z;vec2 x=d.xy*(h/z)-uWind*k*dt;vec3 q=vec3(x,h);q=q/(q.y);return (q.xz-uRect.xy)/uRect.zw*.5/1.06+.5;}
vec4 cloud(vec3 d,out float far){float below=uSea*step(d.z,.012),h=mix(2600.,uCloudZ,below),k=mix(1.,.10,below);vec2 a=clamp(slide(d,uPhase.x,h,k),.002,.998),b=clamp(slide(d,uPhase.y,h,k),.002,.998);
  far=0.;vec2 e=1./vec2(textureSize(uCa,0));vec4 c=vec4(0);for(int i=0;i<16;i++){vec2 o=e*(vec2(i&3,i>>2)-1.5);c+=mix(texture(uCa,a+o),texture(uCb,b+o),uBlend);}for(int i=0;i<4;i++){vec2 o=e*vec2((i&1)*2-1,(i>>1)*2-1);far+=min(6000.,mix(texture(uDa,a+o*2.).r,texture(uDb,b+o*2.).r,uBlend))*.25;}return c/16.;}
vec4 cloud(vec3 d){float f;return cloud(d,f);}
vec3 stars(vec3 d){vec2 a=vec2(d.x/d.y,d.z/d.y)/.0032;vec3 c=vec3(0);for(int k=0;k<2;k++){vec2 g=k==0?a:a*.47+31.;vec2 i=floor(g),f=g-i-.5;float r=hash(i+float(k)*71.);if(r>.968){vec2 q=vec2(hash(i+3.),hash(i+9.))*.6-.3;float m=fract(r*913.),s=length(f-q)*(k==0?.0032:.0068)/uPix;float b=(k==0?.5:1.5)*(.25+m*m*m*1.6)*exp(-s*s*(k==0?1.1:.5));c+=b*(.72+.28*sin(uT*(1.+m*2.)+r*700.))*mix(vec3(.72,.84,1.),vec3(1.,.88,.72),fract(m*37.));}}
  float band=d.x*.55+d.z*.9-.12,mw=exp(-band*band*26.)*(.35+1.1*textureLod(uN,vec3(d.xz*1.1,.4),0.).a*textureLod(uN,vec3(d.xz*3.7,.9),0.).a*2.);return c+vec3(.060,.075,.13)*mw;}
vec3 disc(vec3 d){float c=dot(d,uSun);if(uMoon<.5){float s=smoothstep(uDisc+uPix*1.5,uDisc-uPix*1.5,acos(min(c,1.)));return uSunC*vec3(1.,.90,.72)*s*1.7;}
  vec3 x=normalize(cross(uSun,vec3(0,0,1))),y=cross(x,uSun);vec2 q=vec2(dot(d,x),dot(d,y))/uDisc;float r=length(q);vec3 g=uMoonC*(.10*exp(-max(r-1.,0.)*1.1)+.055*exp(-max(r-1.,0.)*.28));if(r<1.05&&c>0.){vec3 n=vec3(q,sqrt(max(0.,1.-r*r)));float m=textureLod(uN,n*.34+.2,0.).a*.6+textureLod(uN,n*.9+.7,0.).a*.4,p=textureLod(uN,n*1.7,0.).g;float t=mix(.42,1.,smoothstep(.42,.58,m))*mix(.86,1.08,p);g+=uMoonC*t*mix(.72,1.,n.z)*smoothstep(1.,1.-2.*uPix/uDisc,r)*.95;}return g;}
vec3 heaven(vec3 q,bool full){vec3 d=normalize(q),c=air(d);if(full&&uStars>.01)c+=stars(q)*uStars*smoothstep(0.,.10,d.z);if(full)c+=disc(d)*smoothstep(-.004,.004,d.z);vec4 k=cloud(q);return c*(1.-k.a)+k.rgb;}
// 땅의 한 점이 구름바다에 얼마나 잠겼는지. 거리 그림의 이웃 네 칸을 따로 재서 섞어야 풀과 바위의 가장자리가 매끈합니다
float sunk(vec2 p,vec2 g){vec2 n=vec2(textureSize(uData,0)),x=p*n-.5,i=floor(x),f=x-i;float r=0.,w=0.;for(int k=0;k<4;k++){vec2 c=vec2(k&1,k>>1);vec4 m=texelFetch(uData,ivec2(clamp(i+c,vec2(0),n-1.)),0);float b=mix(1.-f.x,f.x,c.x)*mix(1.-f.y,f.y,c.y)*(m.g+.001);vec3 P=uEye+vec3(g.x,1.,g.y)*dist(m.r);if(P.z<70.){vec3 q=P;q.xy-=uWind*uT*.10;float e=textureLod(uN,q/vec3(120.,120.,90.)+vec3(0,0,uT*.0018),0.).g*.6+textureLod(uN,q/38.+vec3(0,0,uT*.004),0.).b*.4;r+=b*smoothstep(-3.,15.,swell(P.xy)-P.z+(e-.58)*34.);}w+=b;}return r/w;}
void main(){vec2 a=ray(v).xz;vec3 d=vec3(a.x,1.,a.y);vec2 p=at(a);
  // 바람에 흔들리는 꽃과 풀, 천천히 움직이는 시점
  vec4 m=texture(uData,p);float z=dist(m.r);vec2 g=a+uShift.xy/z;for(int i=0;i<2;i++){z=dist(texture(uData,at(g)).r);g=a+uShift.xy/z;}
  if(uSway>0.){float y=clamp(1.3/max(.02,-a.y),1.,60.),w=uT*1.25;vec2 q=vec2(a.x*y,y);float gust=.55+.75*textureLod(uN,vec3(q*.021-vec2(w*.020,0),.3),0.).a,s=sin(q.x*1.1+q.y*.8-w*1.5)*.6+sin(q.x*2.7-q.y*1.9-w*2.6)*.3;vec2 e=g+vec2(s*gust+gust*.5,-abs(s)*.12)*uSway/y*smoothstep(-.09,-.22,a.y);if(texture(uData,at(e)).b>.25)g=e;}
  p=at(g);m=texture(uData,p);z=dist(m.r);d=vec3(g.x,1.,g.y);
  float cover=m.g,far;vec3 q=ray(v);vec4 k=cloud(q,far);float n=1.+uFlick*(-.06+.06*sin(uT*7.+floor(p.x*90.)*1.7+floor(p.y*50.)*2.3)*sin(uT*3.1+floor(p.x*40.)));vec3 c=vec3(0);
  if(cover<.995){vec3 u=normalize(q);c=air(u);if(uStars>.01)c+=stars(q)*uStars*smoothstep(0.,.10,u.z);vec3 y=disc(u);c=c*(1.-k.a)+k.rgb+y*(1.-k.a*(uMoon>.5?1.:.72));}
  vec3 back=c;
  if(cover>.004){vec3 s;float wet=smoothstep(.75,.95,m.b);
    if(uBend.x>0.){ // 접힌 도시의 물: 구워 둔 비침을 물결만큼 흔들고, 결이 강을 따라 벽을 오르게 합니다. 그림은 갈림길 밖에서 읽어야 경계에 줄이 생기지 않습니다
      vec2 b=p;vec3 k1=vec3(1),k2=vec3(0);if(wet>.5){vec3 B=fold(d.z);if(B.x<=0.||z>B.x*1.12)B=d.z<-.002?vec3(-uEye.z/d.z,-uEye.z/d.z,0.):vec3(0);if(B.x>0.){z=B.x;
        vec3 U=vec3(0.,-sin(B.z),cos(B.z)),T=vec3(0.,cos(B.z),sin(B.z)),V=-normalize(d);float face=max(dot(V,U),.004),foot=z*uPix/face,t=uT;vec2 w=vec2(d.x*z,B.y),g1=mat2(.94,.34,-.34,.94)*w,g2=mat2(.87,-.49,.49,.87)*w;
        vec2 r=(vec2(textureLod(uN,vec3(g1/vec2(150.,260.)+vec2(0,t*.016),t*.020),0.).a,textureLod(uN,vec3(g1.yx/vec2(300.,170.)+vec2(t*.012,.4),t*.020),0.).a)-.5)/(1.+foot*foot*.0009)+(vec2(textureLod(uN,vec3(g2/vec2(44.,70.)+vec2(0,t*.030),t*.05),0.).a,textureLod(uN,vec3(g2.yx/vec2(80.,48.)+vec2(t*.024,.7),t*.05),0.).a)-.5)*.8/(1.+foot*foot*.014);
        r*=B.z>0.?smoothstep(uBend.w,uBend.w-.10,B.z):1.;b=p+r*vec2(.0030,.0060*min(1.,face*1.4));if(textureLod(uData,b,0.).b<.75)b=p;k1+=(r.x+r.y)*.62;
        vec3 N=normalize(U+vec3(1,0,0)*r.x*.5+T*r.y*.5),H=normalize(uSun+V);k2=(uMoon>.5?uMoonC:uSunC)*pow(max(dot(N,H),0.),90.)*.35*step(0.,uSun.z);}}
      s=lit(b,n)/max(textureLod(uData,b,0.).g,.05)*k1+k2;}
    if(wet>.5&&d.z<0.&&uBend.x<=0.){ // 물: 잔물결에 하늘과 불빛이 비칩니다
      z=min(-uEye.z/d.z,30000.);vec3 P=uEye+d*z;float f=z*uPix*3.;vec2 w=P.xy;vec3 N=vec3(0,0,1);float t=uT;
      // 결이 줄지어 보이지 않도록 크기마다 방향을 틀고, 큰 물결로 자리를 흔듭니다
      vec2 big=vec2(textureLod(uN,vec3(w/163.+t*.002,.2+t*.004),0.).a,textureLod(uN,vec3(w.yx/163.+.7,.2+t*.004),0.).a)-.5,w1=mat2(.80,.60,-.60,.80)*w+big*26.,w2=mat2(.39,-.92,.92,.39)*w+big*14.;
      vec2 r=(vec2(textureLod(uN,vec3(w1/21.+t*.011,t*.021),0.).a,textureLod(uN,vec3(w1.yx/21.+.37-t*.011,t*.021),0.).a)-.5)*.34/(1.+f*.10)+(vec2(textureLod(uN,vec3(w2/6.1-t*.026,t*.05),0.).a,textureLod(uN,vec3(w2.yx/6.1+.61+t*.026,t*.05),0.).a)-.5)*.30/(1.+f*.5)+big*.12;
      N=normalize(vec3(r*uWet,1.));vec3 D=normalize(d),R=reflect(D,N);R.z=abs(R.z)+.002;float fr=.03+.97*pow(1.-max(dot(-D,N),0.),5.);fr=mix(fr,.55,smoothstep(300.,3000.,z)*.5);
      vec3 sky=heaven(vec3(R.xz/max(R.y,.05),0.).xzy+vec3(0,1,0),false),hit=vec3(0);float got=0.,hid=0.,st=z*.018+1.5;vec3 Q=P;
      for(int i=0;i<18;i++){Q+=R*st;st*=1.28;vec3 e=Q-uEye;if(e.y<1.)break;vec2 b=at(e.xz/e.y+uShift.xy*0.);if(b.x<0.||b.x>1.||b.y<0.||b.y>1.)break;vec4 h=texture(uData,b);float y=dist(h.r);if(h.g>.5&&h.b<.75&&y<e.y&&y>e.y-st*2.2-6.){hit=lit(b,n);got=h.g;break;}if(h.g>.5&&h.b<.75&&y<e.y*.5)hid+=.25;}
      sky*=1.-.45*min(hid,1.);sky=mix(sky,hit,got*.92);s=mix(uDeep*(uAmb*1.2+uSunC*.05),sky,fr);
      // 해와 달이 물 위에 부서지는 길
      vec3 H=normalize(uSun-D);float sp=0.;vec2 gp=w/(1.2+f*1.6);vec3 hN=vec3(r*uWet*1.0,1.);float al=dot(normalize(hN),H),e2=max(0.,acos(min(1.,al)));sp=exp(-e2*e2/(.0032+.0016*uWet));float tw=hash(floor(gp*vec2(1.6,.7))+floor(uT*3.+hash(floor(gp*vec2(1.6,.7)))*7.));sp*=.35+2.2*smoothstep(.62,1.,tw);s+=(uMoon>.5?uMoonC*1.5:uSunC*1.6)*sp*(1.-got)*(1.-k.a*0.)*step(0.,uSun.z);
    }else if(uBend.x<=0.||wet<=.5){if(uBend.x<=0.)s=lit(p,n)/max(cover,.05);
      // 날씨: 윗면에 눈이 쌓이고, 비에는 젖어서 어두워지며 하늘이 비칩니다
      if(uWx.x+uWx.y>.01){float up=smoothstep(.22,.42,m.b);if(up>.01){vec3 P=uEye+d*z;float occ=clamp(dot(texture(uSky,p).rgb,vec3(3.2)),.30,1.),q=textureLod(uN,vec3(P.xy/26.,.4),0.).a*.5+textureLod(uN,vec3(P.yx/7.,.8),0.).a*.5;vec3 w=(uAmb*.86+uKey*.22+uTop*.5)*occ+texture(uLamp,p).rgb*uMix.w*2.2*uFire;
        s=mix(s,s*.62+mix(uHor,uMid,.6)*.10*occ,up*uWx.y);s=mix(s,w,up*uWx.x*mix(.72,.96,smoothstep(.36,.58,q)));}}}
    float h=haze(d,z);vec3 fc=mist(d);
    if(uKindle>.01&&z<600.)h*=.9;
    s=mix(s,fc,h);
    if(uSea>.5){float soft=sunk(p,g)*smoothstep(0.,.5,k.a);s=mix(s,k.rgb/max(k.a,.05),soft);} // 구름바다에 잠긴 곳
    c=mix(back,s,cover);
  }
  // 비와 눈
  if(uWx.y+uWx.z>.01){vec2 u=(a-uRect.xy)/uRect.w;vec3 w=mix(uHor,uMid,.4)*.9+uAmb*.25+uFire*.05*uMix.w;float r=0.;
    if(uWx.y>.01)for(int i=0;i<4;i++){float k=1.+float(i)*.62;vec2 e=u*vec2(34.,1.5)*k;e.x+=e.y*1.5+float(i)*17.3;float id=floor(e.x),h=hash(vec2(id,float(i)*9.));e.y+=uT*(5.2+h*1.8)+h*31.;float y=fract(e.y),on=step(1.-uWx.y*.62,hash(vec2(id,floor(e.y)+float(i)*57.)));r+=on*smoothstep(.09+.02*k,.0,abs(fract(e.x)-.5))*smoothstep(0.,.16,y)*smoothstep(.62,.10,y)*(.30/k)*uWx.y;}
    if(uWx.z>.01)for(int i=0;i<6;i++){float k=3.+float(i)*2.6;vec2 e=u*k;e.y+=uT*(.85+float(i)*.22);e.x+=sin(uT*.35+float(i)*2.1)*.7+uT*.16+float(i)*7.7;vec2 id=floor(e);float h=hash(id+float(i)*31.);if(h>uWx.z*.75)continue;vec2 c0=vec2(hash(id+3.),hash(id+8.))*.56-.28+vec2(sin(uT*1.1+h*40.),0.)*.10;float l=length(fract(e)-.5-c0),R0=.045+.05*hash(id+5.);r+=smoothstep(R0,R0*(.25+.06*float(i)),l)*(.85-.07*float(i));}
    c=mix(c,w,clamp(r,0.,.85));}
  // 등대 빛줄기: 시선과 빛줄기가 가장 가까운 거리로 밝기를 정합니다
  if(uBeam.w>.001){vec3 D=normalize(d),w0=uEye-uBeam.xyz;float zz=cover>.5?z*length(d):1e6;for(int i=0;i<2;i++){float an=uT*.42+float(i)*3.14159;vec3 B=vec3(cos(an),sin(an),.012);
      // 빛줄기가 보는 쪽을 지날 때 화면 전체가 번쩍이지 않게 미리 옅어집니다
      float shy=1.-smoothstep(.86,.992,dot(B.xy,normalize(w0.xy)));if(shy<.002)continue;float b=dot(D,B),dd=dot(D,w0),ee=dot(B,w0),den=max(1.-b*b,1e-4),s=(ee-b*dd)/den,t=(b*ee-dd)/den;s=clamp(s,0.,1600.);t=max(0.,dot(uBeam.xyz+B*s-uEye,D));if(t>zz)continue;float r=length(uEye+D*t-uBeam.xyz-B*s),wd=1.3+s*.030;c+=vec3(1.,.80,.50)*uBeam.w*shy*exp(-r*r/(wd*wd))*exp(-s/420.)*(.10+.5/(1.+s*.05))/sqrt(den+.02);}
    vec3 L=normalize(uBeam.xyz-uEye);float q0=max(0.,1.-dot(D,L));c+=vec3(1.,.74,.42)*uBeam.w*(.0000035/(q0+.0000060))*(.45+.8*pow(abs(dot(vec2(cos(uT*.42),sin(uT*.42)),normalize(w0.xy))),24.));}
  o=vec4(max(c,0.),1.);o1=vec4(back*(1.-cover)*step(.0,1.),1.);}`;

  // 새, 꽃잎, 반딧불, 불티
  F.bitV = HEAD + `layout(location=0) in vec4 aA;layout(location=1) in vec4 aB;uniform sampler2D uData;uniform vec4 uRect,uPic;uniform vec3 uEye,uBox0,uBox1,uGo;uniform float uT,uH,uKind;out vec4 vP;out float vZ;
void main(){vec3 p=aA.xyz;float s=aA.w,t=uT*mix(.7,1.3,aB.x);if(uKind<.5){vec3 q=fract(p+uGo*uT*mix(.6,1.4,aB.y)/uBox1);p=uBox0+q*uBox1;p+=vec3(sin(t*1.1+aB.z*40.),cos(t*.9+aB.x*30.)*.6,sin(t*1.7+aB.y*50.)*.5)*s*18.;}
  else{float a=t*aB.w+aB.z*6.283;p=uBox0+vec3(cos(a)*uBox1.x,sin(a)*uBox1.y,sin(a*2.+aB.x*6.)*uBox1.z)*mix(.55,1.25,aB.y)+(aA.xyz-.5)*uGo;}
  vec3 e=p-uEye;float z=max(e.y,.1);vec2 a=e.xz/z,n=(a-uRect.xy)/uRect.zw;vec4 m=textureLod(uData,(a-uPic.xy)/uPic.zw,0.);float d=.5*exp(m.r*255./254.*10.0858),px=s/z/uRect.w*uH*.5;
  gl_Position=e.y<.4||(m.g>.5&&d<z)?vec4(9.,9.,9.,1.):vec4(n,0.,1.);gl_PointSize=clamp(px*2.,1.5,90.);vP=vec4(aB.xyz,min(1.,px*2./1.5));vZ=z;}`;
  F.bitF = HEAD + `in vec4 vP;in float vZ;out vec4 o;uniform vec3 uCol,uCol2,uFogC;uniform float uT,uKind,uFade;void main(){vec2 q=gl_PointCoord*2.-1.;q.y=-q.y;
  if(uKind>.5){float f=sin(uT*(7.+vP.x*3.)+vP.z*40.)*.55+.42,x=abs(q.x),y=q.y-f*x*(1.5-x)+.15,w=.085*(1.-x)+.015;float a=smoothstep(w+.10,w,abs(y))*step(x,.98);a=max(a,smoothstep(.13,.05,length((q+vec2(0,.12))*vec2(1.4,1.))));o=vec4(uCol,1.)*a*uFade*vP.w;return;} // 새
  if(uKind<-.5){float r=length(q),b=.55+.45*sin(uT*(1.2+vP.x*2.)+vP.y*30.);b*=b;o=vec4(mix(uCol,uCol2,vP.z)*(exp(-r*r*7.)+exp(-r*r*50.)*2.)*smoothstep(1.,.6,r)*b*uFade*vP.w,0.);return;} // 빛나는 것
  float an=uT*(1.+vP.x*2.)+vP.y*9.,c=cos(an),s=sin(an);q=mat2(c,-s,s,c)*q;q.x/=.35+.65*abs(sin(uT*1.7+vP.z*20.));float a=smoothstep(1.,.75,length(vec2(q.x*1.3,q.y+q.x*q.x*.4)));o=vec4(mix(uCol,uCol2,vP.z)*(.65+.5*vP.x),1.)*a*uFade*vP.w;}`;

  // 달리고 나는 차와 승강기: 매끈한 알 모양을 시선으로 바로 계산합니다. 건물 뒤로 가면 거리 그림과 견주어 가립니다
  F.podV = HEAD + `layout(location=0) in vec4 aA;layout(location=1) in vec4 aB;layout(location=2) in vec4 aC;uniform vec4 uRect;uniform vec3 uEye,uShift;uniform float uPix;out vec2 vA;flat out vec3 vC,vF,vX;flat out vec4 vS;flat out float vK;
void main(){vec3 p=aA.xyz-uEye;float z=max(p.y,1.);vec3 x=aC.xyz;float k=max(1.,.95*uPix*z/min(x.y,x.z)),r=max(x.x,x.z)*1.25*sqrt(k)+abs(aB.w)*(3.2*k+1.5);vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vA=p.xz/z-uShift.xy/z+q*(r/z+uPix*2.);vC=p;vF=aB.xyz;vX=x*vec3(max(1.,k*.7),k,k);vS=vec4(aA.w,aC.w,aB.w,0);vK=k;
  gl_Position=p.y<4.||aC.w<=0.?vec4(9.,9.,9.,1.):vec4((vA-uRect.xy)/uRect.zw,0.,1.);}`;
  F.podF = HEAD + SKY.replace(/uniform vec3 uEye/, 'uniform highp vec3 uEye') + NEAR + `in vec2 vA;flat in vec3 vC,vF,vX;flat in vec4 vS;flat in float vK;layout(location=0) out vec4 o;uniform sampler2D uData;uniform vec3 uHi;uniform float uPix,uLit;
void main(){float z=vC.y;vec4 m=texture(uData,at(vA+uShift.xy/z));float sl=uBend.x>0.?z*.045:0.,vis=m.g<.5?1.:smoothstep(z-vX.x*2.-6.-sl,z-vX.x-1.-sl,dist(m.r));if(vis<.01)discard;
  vec3 f=vF,s=normalize(cross(f,upAt(vC+uEye))),u=cross(s,f),d=vec3(vA.x+uShift.x/z,1.,vA.y+uShift.y/z);
  vec3 O=-vec3(dot(vC,f),dot(vC,s),dot(vC,u))/vX,D=vec3(dot(d,f),dot(d,s),dot(d,u))/vX;float t=-dot(O,D)/dot(D,D);vec3 q=O+D*t;float b=length(q),w=uPix*z*length(D)/length(d)*.9;float a=clamp((1.-b)/w+.5,0.,1.);
  vec3 c=vec3(0);float key=vS.x,glow=abs(vS.z),car=step(0.,vS.z);
  if(car>.5)a*=clamp((q.z+.30)/(uPix*z/vX.z)+.5,0.,1.);
  if(a>.003){q=b<1.?q-D/length(D)*sqrt(1.-b*b):q/b;vec3 n=normalize(f*q.x/vX.x+s*q.y/vX.y+u*q.z/vX.z),V=normalize(d);
    vec3 body=key<.40?vec3(.60,.62,.64):key<.66?vec3(.08,.09,.11):key<.86?vec3(.32,.34,.38):key<.93?vec3(.30,.06,.05):key<.97?vec3(.05,.13,.24):vec3(.50,.36,.10);float glass=car>.5?smoothstep(.22,.30,q.z)*smoothstep(.95,.84,q.z)*smoothstep(.74,.62,abs(q.x+.06)):smoothstep(.62,.52,abs(q.z));
    vec3 R=reflect(V,n),k=air(normalize(vec3(R.xy,abs(R.z)+.02)));float fr=.05+.6*pow(1.-max(dot(-V,n),0.),4.);vec3 al=mix(body,vec3(.02,.025,.03),glass);
    c=al*(uAmb*(.62+.38*n.z)+uKey*max(dot(n,uSun),0.)+uTop*max(dot(n,uHi),0.));c=mix(c,k,mix(fr*.6,.16+fr*.8,glass));
    c+=uLit*glow*(vec3(1.,.93,.8)*3.2*smoothstep(.80,.93,q.x)*smoothstep(.5,.2,abs(q.z+.1))*car+vec3(1.,.07,.03)*2.2*smoothstep(-.82,-.93,q.x)*smoothstep(.45,.2,abs(q.z))*car+vec3(1.,.80,.5)*mix(2.2,.35,car)*glass);}
  // 앞은 흰 불, 뒤는 붉은 불
  vec2 h=(vC+f*vX.x).xz/(vC+f*vX.x).y-(vA+uShift.xy/z),e=(vC-f*vX.x).xz/(vC-f*vX.x).y-(vA+uShift.xy/z);float to=dot(f,normalize(-vC)),rr=1.05/z+uPix*1.1;vec3 L=(vec3(1.,.90,.74)*(.20+1.6*smoothstep(-.2,.9,to))*exp(-dot(h,h)/(rr*rr))+vec3(1.,.09,.04)*(.18+1.0*smoothstep(-.2,.9,-to))*exp(-dot(e,e)/(rr*rr)))*uLit*glow*car*1.5/sqrt(vK);
  if(car<.5){vec2 g=(vA+uShift.xy/z-vC.xz/z)*z/(vX.z*1.5);L=vec3(1.,.78,.48)*.55*uLit*glow*exp(-dot(g,g)*1.6);}
  float hz=haze(d,z);c=mix(c,mist(d),hz);a*=min(1.,1.6/vK);float A=vS.y*vis;o=vec4((c*a+L*(1.-hz*.8))*A,a*A);}`;
  window.FantasyShaders = F;
})();
