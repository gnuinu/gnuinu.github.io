// 실제 같은 풍경의 셰이더. 하늘 빛깔은 바다, 도시와 같은 함수(SeaShaders.SKY)를 씁니다.
(() => {
  'use strict';
  const { HEAD: H0, SKY } = window.SeaShaders;
  const HEAD = H0 + 'precision highp sampler3D;precision highp sampler2DShadow;\n';
  // 땅의 격자: 가까운 곳은 촘촘하고 멀수록 성긴 부채꼴이라 어디서나 화면의 점 하나와 비슷한 크기가 됩니다.
  const MAP = `
uniform vec4 uMap;
vec2 toWorld(vec2 u){float r=uMap.x*exp(u.y*uMap.y);return vec2((u.x-.5)*2.*uMap.z*r,uMap.w-r);}
vec2 toUV(vec2 p){float r=max(uMap.w-p.y,uMap.x*.5);return vec2(p.x/(2.*uMap.z*r)+.5,log(r/uMap.x)/uMap.y);}
`;
  const AIR = `
uniform vec3 uEye,uKey,uKeyC,uAmbU,uAmbD,uAirC;uniform float uAir;
// 공기: 멀수록 푸르게 흐려지고, 낮은 곳일수록 짙습니다.
vec3 air(vec3 c,vec3 V,float D,float y){
  float low=exp(-max(y+400.,0.)/1700.)*.75+.25;vec3 k=exp(-D*uHaze*uAir*low*vec3(.62,.86,1.25));
  float s=max(dot(V,uSun),0.);vec3 f=skyBase(normalize(vec3(V.x,.03,V.z)));f=mix(f,uFogC,.2)*uAirC+uGlow*pow(s,6.)*.12;
  return c*k+f*(1.-k)+uTown*.75*exp(-max(y,0.)/260.)*(1.-exp(-D*D/3.4e7));
}
`;
  const S = {};
  const quadV = window.SeaShaders.quadV;

  /* ---- 3차원 무늬: 구름, 바위, 이끼가 함께 씁니다 ---- */
  S.noiseF = HEAD + `
in vec2 v;out vec4 o;uniform float uZ;
vec3 h3(vec3 p,float n){p=mod(p,n);p=fract(p*vec3(.1031,.1030,.0973)+.013);p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float gn(vec3 p,float n){vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);float r=0.;
  for(int k=0;k<8;k++){vec3 c=vec3(k&1,(k>>1)&1,(k>>2)&1);vec3 g=h3(i+c,n)*2.-1.;vec3 w=mix(1.-u,u,c);r+=dot(g,f-c)*w.x*w.y*w.z;}return r;}
float wo(vec3 p,float n){vec3 i=floor(p),f=fract(p);float d=1.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 c=vec3(x,y,z),q=c+h3(i+c,n)-f;d=min(d,dot(q,q));}return 1.-sqrt(d);}
void main(){vec3 p=vec3(v,uZ);
  float a=gn(p*4.,4.)*.55+gn(p*8.,8.)*.28+gn(p*16.,16.)*.14+gn(p*32.,32.)*.07;
  float w=wo(p*4.,4.)*.6+wo(p*8.,8.)*.27+wo(p*16.,16.)*.13;
  float r=0.,m=.5;for(float f=6.;f<50.;f*=2.){r+=(1.-abs(gn(p*f+.0,f))*2.6)*m;m*=.5;}
  o=vec4(a*.95+.5,w,clamp(r,0.,1.),clamp(gn(p*24.,24.)*.8+.5,0.,1.));}`;

  /* ---- 땅의 높이 ---- */
  S.heightF = HEAD + MAP + `
in vec2 v;out vec4 o;uniform int uKind;uniform vec2 uSeed;uniform vec4 uShape;uniform float uLake;
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 nd(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.);
  vec2 a=h2(i)*2.-1.,b=h2(i+vec2(1,0))*2.-1.,c=h2(i+vec2(0,1))*2.-1.,d=h2(i+1.)*2.-1.;
  float A=dot(a,f),B=dot(b,f-vec2(1,0)),C=dot(c,f-vec2(0,1)),D=dot(d,f-1.);
  return vec3(A+u.x*(B-A)+u.y*(C-A)+u.x*u.y*(A-B-C+D),a+u.x*(b-a)+u.y*(c-a)+u.x*u.y*(a-b-c+d)+du*(u.yx*(A-B-C+D)+vec2(B,C)-A));}
float fb(vec2 p,int n){float s=0.,a=.5;for(int i=0;i<n;i++){s+=nd(p).x*a;p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
// 물길이 깎아 낸 골: 비탈 방향으로 결을 세우고, 그 골이 다시 비탈이 되어 가지를 칩니다.
vec3 gully(vec2 p,vec2 d){vec2 ip=floor(p),fp=fract(p);vec3 s=vec3(0);float t=0.;for(int i=-2;i<=1;i++)for(int j=-2;j<=1;j++){vec2 c=vec2(i,j),q=fp+c-h2(ip-c)*.5;float w=exp(-dot(q,q)*2.);t+=w;float m=dot(q,d)*6.2832;s+=vec3(cos(m),-sin(m)*(q+d))*w;}return s/t;}
float rock(vec2 p,float tiles,float power,out float ero){
  vec3 n=vec3(0);float f=1.,a=.5;for(int i=0;i<4;i++){vec3 q=nd(p*f+float(i)*17.3);n+=q*vec3(1.,f,f)*a;f*=2.;a*=.36;}
  vec2 d=n.zy*vec2(1.,-1.)*2.6;vec3 h=vec3(0);a=.5;f=1.;
  for(int i=0;i<7;i++){h+=gully(p*tiles*f,d+h.zy*vec2(1.,-1.)*1.6)*a*vec3(1.,f,f);a*=.43;f*=2.;}
  ero=h.x;return n.x+h.x*power;}
float cell(vec2 p,out vec2 id,out float e){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 c=vec2(x,y),q=c+.15+.7*h2(i+c)-f;float d=dot(q,q);if(d<a){b=a;a=d;id=i+c;}else b=min(b,d);}a=sqrt(a);b=sqrt(b);e=b-a;return a;}
// 나무: 촘촘히 선 원뿔. 멀어서 낱그루가 안 보이면 숲의 두께로 이어집니다.
float trees(vec2 p,float w,float tall,float dens,float px){vec2 id;float e,s=0.;for(int k=0;k<2;k++){vec2 q=p/w+float(k)*7.7;float d=cell(q,id,e),r=hh(id+3.);float on=step(r,dens);s=max(s,on*(.55+.45*fract(r*37.))*clamp(1.-d*1.9,0.,1.));}return mix(tall*s,tall*.42*dens,smoothstep(w*.34,w*.95,px));}
void main(){
  vec2 p=toWorld(v);float r=uMap.w-p.y,px=r*uMap.y/2048.,h,tree=0.,ero=0.;vec2 q=p+uSeed;
  float way=sin(p.y*.00042+uShape.x)*(.10*r+120.)+sin(p.y*.0011+uShape.y)*160.,side=p.x-way,far=smoothstep(5500.,13000.,r),near=smoothstep(3200.,900.,r);
  if(uKind==0){ // 설산
    float vw=420.+.05*r,wall=smoothstep(vw*.55,vw*3.6,abs(side));
    float m=rock(q/4300.,3.6,.115,ero);float amp=mix(1450.,2200.,far);
    h=wall*(400.+amp*(.36+m*1.3))+far*900.*(.35+m*.7)-60.;h+=(1.-wall)*(70.*fb(q/500.,4)+ero*26.-64.);
    h=mix(h,min(h,260.+(h-260.)*.32),near);h+=fb(q/60.,3)*9.;
  }else if(uKind==1){ // 협곡
    float vw=230.+.035*r,w=abs(side)+fb(q/900.,4)*520.;float m=rock(q/5200.,4.,.06,ero);
    float plat=760.+m*620.+far*250.,t=smoothstep(vw*.5,vw*5.2,w);h=mix(-70.,plat,t);
    // 단단한 층은 절벽으로, 무른 층은 비탈로 남습니다
    float bed=150.,tw=fb(q/2600.,2)*1.3,y=h/bed+tw;float wv=.42*sin(y*2.3+uShape.x)/2.3+.5*sin(y*4.9+uShape.y)/4.9;y+=wv;float fy=fract(y),cl=.40+.45*hh(vec2(floor(y),3.)+uSeed);y=floor(y)+mix(fy,smoothstep(cl,min(cl+.42,1.),fy),.55+.4*hh(vec2(floor(y),9.)+uSeed));h=mix(h,(y-wv-tw)*bed,smoothstep(-40.,60.,h));
    h+=ero*30.*t+fb(q/90.,4)*22.-(1.-t)*48.;h=mix(h,min(h,300.),near);
  }else if(uKind==2){ // 구름 위 봉우리
    vec2 id;float e,c=cell(q/760.+vec2(fb(q/900.,2),fb(q/900.+9.,2))*.7,id,e),k=hh(id+uSeed),wall=smoothstep(180.,900.,abs(side)+fb(q/700.,2)*300.);
    float m=rock(q/2600.,3.,.10,ero);float R=.26+.20*fract(k*7.),tall=(420.+900.*k)*mix(1.,1.5,far);
    float body=smoothstep(R+.10,R-.07,c+fb(q/150.,4)*.16)*smoothstep(0.,.10,e);h=-80.+260.*m*.8+wall*body*tall*(1.+ero*.09)*(1.-.35*c/R*body);
    vec2 i2;float e2,c2=cell(q/250.+4.,i2,e2),k2=hh(i2);h+=wall*smoothstep(.36,.2,c2+fb(q/80.,3)*.2)*step(.45,k2)*(140.+420.*k2)*smoothstep(R+.45,R,c);
    h+=fb(q/70.,4)*26.;h=mix(h,min(h,230.),near);
  }else if(uKind==3){ // 외계 밀림
    float m=rock(q/3400.,3.4,.10,ero),vw=360.+.05*r,wall=smoothstep(vw*.4,vw*3.4,abs(side));h=wall*(260.+1300.*(.32+m*1.2)*mix(1.,1.5,far))-60.+ero*40.;h+=fb(q/80.,4)*20.;h=mix(h,min(h,200.),near);
  }else if(uKind==4){ // 붉은 행성
    vec2 id;float e,m=rock(q/4600.,3.6,.07,ero),c=cell(q/2100.+fb(q/1500.,3)*.5,id,e),k=hh(id);float body=smoothstep(.46,.27,c+fb(q/420.,4)*.2+near*.5)*step(.4,k)*smoothstep(0.,.36,e);
    h=120.+m*300.+body*(420.+560.*k)*mix(1.,1.6,far)*(1.-.12*c)+ero*26.;float bed=84.,y=h/bed,fy=fract(y);h=(floor(y)+mix(fy,smoothstep(.4,1.,fy),mix(.7,.3,smoothstep(1500.,6000.,r))))*bed;
    float dn=q.y+fb(q/800.,3)*700.;h+=(1.-body)*(abs(fract(dn/210.)-.5)*2.)*26.*smoothstep(9000.,2500.,r);h+=fb(q/60.,4)*9.;h=mix(h,min(h,260.),near);
  }else{h=-900.+200.*fb(q/1500.,4);}
  float lake=step(h,uLake);
  o=vec4(max(h,uLake),lake,ero,1.);
}`;
  // 나무를 얹은 높이. 비탈이 급하거나 너무 높은 곳에는 나무가 없습니다.
  S.coverF = S.heightF.replace(/void main\(\)\{[\s\S]*$/, `uniform sampler2D uH;uniform vec4 uWood;
void main(){
  ivec2 i=ivec2(gl_FragCoord.xy),n=textureSize(uH,0)-1;vec4 c=texelFetch(uH,i,0);vec2 p=toWorld(v),q=p+uSeed;float r=uMap.w-p.y,px=r*uMap.y/2048.;
  vec2 pr=toWorld((vec2(min(i+ivec2(3,0),n))+.5)/2048.),pu=toWorld((vec2(min(i+ivec2(0,3),n))+.5)/2048.);
  float a=texelFetch(uH,min(i+ivec2(3,0),n),0).r,b=texelFetch(uH,min(i+ivec2(0,3),n),0).r;
  vec3 N=normalize(cross(vec3(pr.x-p.x,a-c.r,pr.y-p.y),vec3(pu.x-p.x,b-c.r,pu.y-p.y)));N*=sign(N.y);
  float dens=smoothstep(uWood.z,uWood.z+.16,N.y)*smoothstep(uWood.y,uWood.y-260.,c.r+fb(q/420.,3)*420.)*(1.-c.g)*smoothstep(uLake+2.,uLake+14.,c.r);
  dens*=smoothstep(-.30,.12,fb(q/520.+5.,4)+uWood.w);float t=trees(q,uWood.x*.62,uWood.x*1.5,dens*.95,px);
  o=vec4(c.r+t,c.g,dens,t/(uWood.x*1.5));
}`);

  /* ---- 비탈, 가려진 정도 ---- */
  S.normalF = HEAD + MAP + `
in vec2 v;out vec4 o;uniform sampler2D uH,uLow;
vec3 at(ivec2 i){i=clamp(i,ivec2(0),textureSize(uH,0)-1);vec2 p=toWorld((vec2(i)+.5)/vec2(textureSize(uH,0)));return vec3(p.x,texelFetch(uH,i,0).r,p.y);}
void main(){ivec2 i=ivec2(gl_FragCoord.xy);vec3 N=normalize(cross(at(i+ivec2(1,0))-at(i-ivec2(1,0)),at(i+ivec2(0,1))-at(i-ivec2(0,1))));N*=sign(N.y);
  vec3 P=at(i);float occ=0.;for(int k=0;k<10;k++){float a=float(k)*.6283+.3;vec2 d=vec2(cos(a),sin(a));float m=0.;for(float t=14.;t<900.;t*=2.05){vec2 q=P.xz+d*t;float h=texture(uLow,toUV(q)).r;m=max(m,(h-P.y)/length(vec2(t,h-P.y)));}occ+=m;}
  o=vec4(N.x,N.z,clamp(1.-occ*.1,0.,1.),texelFetch(uH,i,0).b);}`;
  S.copyF = HEAD + `in vec2 v;out vec4 o;uniform sampler2D uA;void main(){ivec2 n=textureSize(uA,0),i=ivec2(v*vec2(n));vec4 c=vec4(0);for(int k=0;k<4;k++)c+=texelFetch(uA,clamp(i+ivec2(k&1,k>>1)-1,ivec2(0),n-1),0);o=c*.25;}`;
  // 산이 드리우는 그림자: 해가 있는 쪽으로 땅을 더듬어 갑니다.
  S.shadeF = HEAD + MAP + `
in vec2 v;out vec4 o;uniform sampler2D uLow;uniform vec3 uKey;
void main(){vec2 p=toWorld(v);float r=uMap.w-p.y,y=texture(uLow,v).r+r*.0016+1.,s=1.,t=r*.004+6.;
  vec2 e=1./vec2(textureSize(uLow,0));y+=min(60.,.35*max(abs(texture(uLow,v+vec2(e.x,0.)).r-texture(uLow,v-vec2(e.x,0.)).r),abs(texture(uLow,v+vec2(0.,e.y)).r-texture(uLow,v-vec2(0.,e.y)).r)));
  for(int i=0;i<44;i++){vec3 q=vec3(p.x,y,p.y)+uKey*t;vec2 u=toUV(q.xz);if(u.x<0.||u.x>1.||u.y<0.||u.y>1.||q.y>4200.)break;float d=q.y-texture(uLow,u).r;s=min(s,.5+d/(t*.022+2.));if(s<0.)break;t+=max(6.+t*.075,d*.25);}
  o=vec4(smoothstep(0.,1.,s));}`;

  /* ---- 땅 그리기 ---- */
  S.landV = HEAD + MAP + `uniform mat4 uVP;uniform sampler2D uH;uniform ivec3 uGrid;out vec2 vU;out vec3 vP;
void main(){int c=uGrid.x;ivec2 i=min(ivec2(gl_VertexID%c,gl_VertexID/c)*uGrid.z,ivec2(2047));vU=(vec2(i)+.5)/2048.;vec2 p=toWorld(vU);vP=vec3(p.x,texelFetch(uH,i,0).r,p.y);gl_Position=uVP*vec4(vP,1.);}`;
  const GROUND = `
uniform sampler2D uNrm,uSha,uLow;uniform sampler3D uTex;uniform int uKind;uniform float uSnow,uWarm,uWet,uLit,uLake,uWind,uLeaf,uPark;uniform vec2 uSeed;uniform mat4 uSM;uniform highp sampler2DShadow uShadow;uniform float uIsles;
float cloudShade(vec3 P){if(uKeyC.g<.02)return 1.;vec2 q=(P.xz+uSeed+uKey.xz/max(uKey.y,.15)*(1500.-P.y))/9000.+vec2(uT*.0011*(1.+uWind*.12),0.);float f=texture(uTex,vec3(q,.37)).r*.65+texture(uTex,vec3(q*2.7,.71)).r*.35;return 1.-smoothstep(.62-uCover*.32,.74-uCover*.25,f)*.72*smoothstep(.02,.2,uCover)*(1.-smoothstep(.7,.95,uCover));}
float isleShade(vec3 P){if(uIsles<.5)return 1.;vec4 q=uSM*vec4(P,1.);vec3 s=q.xyz*.5+.5;if(any(lessThan(s,vec3(0)))||any(greaterThan(s,vec3(1))))return 1.;float a=0.,t=1.6/2048.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)a+=texture(uShadow,vec3(s.xy+vec2(x,y)*t,s.z-.0016));return a/9.;}
vec3 ground(vec2 u,vec3 P,float D,bool fine){
  vec4 g=texture(uNrm,u);vec3 N=vec3(g.x,sqrt(max(1.-g.x*g.x-g.y*g.y,.0004)),g.y);float wood=g.a,ao=g.b;vec3 W=P+vec3(uSeed.x,0.,uSeed.y);
  float n5=fine?texture(uTex,W/330.).b:.5,n1=texture(uTex,W/1900.).r,n2=texture(uTex,W/310.).r,n3=fine?texture(uTex,W/47.).b:.5,n4=fine?texture(uTex,W/13.).a:.5,up=N.y;vec3 b,e=vec3(0);float sp=0.;
  float det=smoothstep(4200.,500.,D);if(fine){vec3 q=W/(uKind==2?85.:46.);float z=.03;vec3 dn=vec3(texture(uTex,q+vec3(z,0,0)).r-texture(uTex,q-vec3(z,0,0)).r,0.,texture(uTex,q+vec3(0,0,z)).r-texture(uTex,q-vec3(0,0,z)).r);vec3 q2=W/263.;z=.02;vec3 d2=vec3(texture(uTex,q2+vec3(z,0,0)).b-texture(uTex,q2-vec3(z,0,0)).b,0.,texture(uTex,q2+vec3(0,0,z)).b-texture(uTex,q2-vec3(0,0,z)).b);N=normalize(N-(dn*(uKind==2?3.4:2.2)*det+d2*.75*smoothstep(9000.,2500.,D)*(1.-smoothstep(.80,.97,up)))*(1.-wood*.8));}
  if(uKind==0){
    b=mix(vec3(.17,.155,.145),vec3(.30,.275,.25),n2);b=mix(b,vec3(.24,.17,.12),smoothstep(.5,.75,n1)*.5);b*=(.72+.5*n3)*(.62+.75*n5);
    vec3 gr=mix(vec3(.135,.125,.055),vec3(.085,.135,.035),uWarm)*(.7+.7*n2);float gg=smoothstep(.70,.86,up+(n2-.5)*.25)*smoothstep(1050.,620.,P.y+(n1-.5)*600.);b=mix(b,gr,gg);
    vec3 fo=mix(mix(vec3(.020,.040,.020),vec3(.045,.066,.026),n2),mix(vec3(.27,.155,.03),vec3(.20,.07,.02),step(.55,n4)),uLeaf*smoothstep(.50,.62,n2*.6+n1*.4)*.75);b=mix(b,fo*(.45+1.1*wood),smoothstep(.10,.30,wood));
    float line=mix(1080.,1700.,uWarm)-uSnow*1900.;float sn=smoothstep(line-160.,line+190.,P.y+(n1-.5)*900.+(n2-.5)*240.)*smoothstep(.52,.70,up+(n3-.5)*.10);b=mix(b,vec3(.80,.85,.92)*(.95+.08*n4),sn*mix(1.,.75,wood));sp=sn*.25;
  }else if(uKind==1){
    float y=P.y+n1*70.+n2*16.;float band=texture(uTex,vec3(y/210.,.3,.5)).r,thin=texture(uTex,vec3(.2,y/52.,.7)).r;
    b=mix(vec3(.36,.135,.062),vec3(.56,.30,.15),smoothstep(.36,.66,band));b=mix(b,vec3(.68,.48,.31),smoothstep(.60,.70,thin)*.6);b=mix(b,vec3(.20,.075,.045),smoothstep(.40,.30,thin)*.6);b*=.68+.55*n3;
    b=mix(b,vec3(.47,.27,.15)*(.75+.5*n2),smoothstep(.72,.92,up)*.8);float gr=smoothstep(.80,.95,up)*smoothstep(.47,.62,n2);b=mix(b,mix(vec3(.17,.15,.07),vec3(.12,.15,.055),uWarm)*(.7+.6*n4),gr*.62);b=mix(b,vec3(.055,.072,.030)*(.45+1.1*wood),smoothstep(.12,.32,wood));
    float sn=smoothstep(.7,.86,up)*smoothstep(.02,.5,uSnow-(1.-smoothstep(200.,900.,P.y))*.3);b=mix(b,vec3(.82,.86,.92),sn);
  }else if(uKind==2){
    b=mix(vec3(.20,.185,.16),vec3(.40,.36,.30),n2);float st=texture(uTex,vec3(W.x/60.,W.y/420.,W.z/60.)).b;b*=.5+.75*st;b=mix(b,vec3(.27,.17,.10),smoothstep(.5,.7,n1)*.45);
    vec3 gr=mix(vec3(.09,.095,.035),vec3(.045,.09,.026),uWarm)*(.65+.8*n4);gr=mix(gr,vec3(.27,.12,.03),uLeaf*smoothstep(.45,.6,n2)*.7);b=mix(b,gr,max(smoothstep(.10,.45,wood),smoothstep(.36,.62,up+(n3-.5)*.35)*.92));
    float sn=smoothstep(.45,.7,up)*uSnow;b=mix(b,vec3(.80,.85,.92),sn*.95);
  }else if(uKind==3){
    b=mix(vec3(.12,.115,.13),vec3(.26,.24,.25),n2)*(.6+.7*n3);vec3 gr=mix(vec3(.025,.085,.055),vec3(.06,.14,.05),n2)*(.6+.9*n4);gr=mix(gr,vec3(.16,.05,.15),smoothstep(.56,.68,n1)*.8);b=mix(b,gr,max(smoothstep(.1,.4,wood),smoothstep(.5,.72,up)));
    float ve=smoothstep(.80,.93,texture(uTex,W/140.).b)*(.4+.6*n1);float dot2=smoothstep(.70,.80,n4)*smoothstep(.2,.6,wood);e=uLit*(vec3(.02,.55,.62)*ve*.9+mix(vec3(.05,.8,.65),vec3(.65,.18,.9),smoothstep(.45,.6,n1))*dot2*.6);
    b=mix(b,vec3(.80,.85,.92),smoothstep(.5,.75,up)*uSnow*.9);
  }else{
    float y=P.y+n1*60.+n2*14.;float band=texture(uTex,vec3(y/190.,.3,.5)).r;b=mix(vec3(.30,.085,.045),vec3(.52,.21,.10),smoothstep(.35,.65,band))*(.65+.6*n3);b=mix(b,vec3(.50,.215,.105)*(.85+.3*n2),smoothstep(.80,.95,up));
    float ve=smoothstep(.86,.95,texture(uTex,W/230.).b)*smoothstep(.6,.9,up);e=uLit*vec3(1.,.30,.06)*ve*.7;b=mix(b,vec3(.86,.80,.80),smoothstep(.7,.9,up)*uSnow*.9);
  }
  b*=1.-uWet*.35;b*=mix(.5,1.,smoothstep(uLake+.5,uLake+12.,P.y));float sh=texture(uSha,u).r*isleShade(P);float cs=cloudShade(P);float l=max(dot(N,uKey),0.);
  vec3 am=mix(uAmbD*.75,uAmbU,up*.5+.5)*ao*ao;vec3 bo=uKeyC*b*.10*(1.-up)*ao;
  vec3 c=b*(am+uKeyC*l*sh*cs*(.35+.65*ao)+bo);
  if(wood>.2){float th=pow(max(dot(normalize(P-uEye),uKey),0.),3.);c+=b*uKeyC*th*.5*sh*cs*wood;}
  c+=sp*uKeyC*pow(max(dot(reflect(normalize(P-uEye),N),uKey),0.),18.)*sh*.5;return c+e;}
`;
  S.landF = HEAD + SKY + MAP + AIR + GROUND + `
in vec2 vU;in vec3 vP;out vec4 o;uniform sampler2D uH;uniform float uFrost,uMirror;
void main(){
  vec3 V=vP-uEye;float D=length(V);V/=D;vec3 c;
  float wet=vP.y<uLake+.6?1.:0.;
  if(wet>.5){
    vec2 w=vP.xz;float k=smoothstep(9000.,300.,D);vec2 w2=mat2(.83,.56,-.56,.83)*w;vec3 q=vec3(w/613.,uT*.004);float a=texture(uTex,q).r-.5,b=texture(uTex,q.yxz+.37).r-.5;vec3 q2=vec3(w2/239.,uT*.009);a+=(texture(uTex,q2).r-.5)*.8;b+=(texture(uTex,q2.yxz+.2).r-.5)*.8;float gust=smoothstep(.42,.62,texture(uTex,vec3(w2/2900.+uT*.0008,.8)).r);k*=.35+gust;
    vec3 N=normalize(vec3(a*.11*(1.+uWind*.12)*k,1.,b*.11*(1.+uWind*.12)*k));vec3 R=reflect(V,N);R.y=abs(R.y)+.003;R=normalize(R);vec3 s=skyBase(R);
    float t=30.,hit=0.;vec3 Q;for(int i=0;i<34&&uMirror<.5;i++){Q=vP+R*t;vec2 u=toUV(Q.xz);if(u.x<0.||u.x>1.||u.y>1.||Q.y>3800.)break;float d=Q.y-texture(uLow,u).r;if(d<0.){hit=1.;break;}t+=max(18.+t*.05,d*.45);}
    if(hit>.5){vec2 u=toUV(Q.xz);float y=texture(uLow,u).r;s=air(ground(u,vec3(Q.x,y,Q.z),D+t,false),R,D+t,y);}
    float F=min(1.,(.025+.975*pow(1.-max(dot(-V,N),0.),5.))*1.7);vec3 body=mix(vec3(.008,.034,.046),vec3(.012,.085,.092),uWarm)*(uAmbU*1.3+uKeyC*.35*texture(uSha,vU).r);if(uKind==1)body=vec3(.10,.075,.04)*(uAmbU+uKeyC*.4);if(uKind==3)body=vec3(.01,.06,.075)*(uAmbU*1.3+uKeyC*.3)+uLit*vec3(0.,.05,.06);
    c=mix(body,s,F);c+=uSunC*pow(max(dot(R,uSun),0.),500.)*.12*(1.-uCover)*step(hit,.5)*smoothstep(-.02,.03,uSun.y);
    { // 윤슬: 낮은 해 아래로 길게 놓이는 반짝임
      vec2 sa=normalize(uSun.xz+vec2(1e-4)),ra=normalize(R.xz);float dz=dot(ra,vec2(-sa.y,sa.x)),gl=exp(-dz*dz*900.)*exp(-max(R.y-uSun.y,0.)*6.)*step(0.,dot(ra,sa));float sp=texture(uTex,vec3(w2/43.,uT*.05)).r*.5+texture(uTex,vec3(w/13.,uT*.09)).r*.5,far=smoothstep(900.,6000.,D);
      c+=uSunC*gl*mix(smoothstep(.52,.66,sp)*1.5,.05+smoothstep(.49,.60,texture(uTex,vec3(w2/vec2(420.,150.),uT*.03)).r)*.34,far)*F*1.5*(1.-uCover)*step(hit,.5)*smoothstep(-.02,.03,uSun.y);}c=mix(c,vec3(.7,.78,.86)*(uAmbU+uKeyC*.6)*(.8+.3*texture(uTex,vec3(w/600.,.5)).r),uFrost*.85);
  }else c=ground(vU,vP,D,true);
  o=vec4(air(c,V,D,vP.y),D);
}`;

  /* ---- 하늘 ---- */
  S.skyF = HEAD + SKY + `
in vec2 v;out vec4 o;uniform mat3 uCam;uniform vec2 uTan;uniform float uPhase,uFlip,uStars,uMoonV,uDrift,uHigh;uniform sampler3D uTex;uniform vec3 uAmbU,uKeyC;uniform int uKind;uniform vec4 uPlanet;uniform vec3 uTintP;uniform float uRing;
float disk(vec3 d,vec3 c,float R,out vec2 q){vec3 x=normalize(cross(vec3(0,1,0),c)),y=cross(c,x);q=vec2(dot(d,x),dot(d,y))/R;return dot(d,c)>0.?length(q):9.;}
void main(){
  vec2 n=v*2.-1.;vec3 d=normalize(uCam*vec3(n*uTan,-1.));vec3 c=skyBase(d);float px=fwidth(n.y)*uTan.y;
  if(uStars>.01&&d.y>-.02){vec3 a=abs(d);vec3 g=d*330.;vec3 i=floor(g),f=fract(g)-.5;vec3 r=fract(vec3(h1(i.xy+i.z*37.),h1(i.yz+i.x*17.),h1(i.zx+i.y*53.)));if(r.x>.975){float m=length(f-(r-.5)*.5);float b=pow(r.y,5.)*1.6+.10;c+=mix(vec3(.72,.83,1.),vec3(1.,.86,.7),r.z)*b*smoothstep(.17,.02,m)*(.8+.2*sin(uT*(1.+r.y*2.)+r.z*90.))*uStars*smoothstep(-.01,.16,d.y);}
    vec3 w=vec3(d.x*.8+d.y*.6,d.y*.8-d.x*.6,d.z);float t=texture(uTex,d*.9).r-.5,t2=texture(uTex,d*2.7+.3).r-.5,t3=texture(uTex,d*7.1+.6).r-.5,la=w.y+t*.16+t2*.05,dark=1.-smoothstep(.02,1.3,uTown.r*24.);
    if(dark>.01){float mw=exp(-la*la*20.),core=exp(-la*la*95.),lane=smoothstep(.02,.20,texture(uTex,vec3(w.x*1.5,w.y*4.2,w.z*1.5)).r-.5+t2*.5+t3*.35)*exp(-la*la*170.);
      vec3 h=d*520.,j=floor(h),k=fract(h)-.5;vec3 z=fract(vec3(h1(j.xy+j.z*31.),h1(j.yz+j.x*13.),h1(j.zx+j.y*41.)));float dust=step(1.-.16*mw-.012,z.x)*smoothstep(.34,.04,length(k-(z.yzx-.5)*.5))*(.12+pow(z.y,4.)*1.3);
      c+=dark*uStars*smoothstep(.0,.22,d.y)*((vec3(.016,.019,.034)*mw*(1.+t2*1.2)+vec3(.040,.031,.034)*core*(1.+t3*.9))*(1.-.82*lane)+mix(vec3(.62,.72,1.),vec3(1.,.86,.72),z.z)*dust*.62*(1.-.8*lane));}}
  float clear=1.-smoothstep(.55,.95,uCover);vec2 q;float cover=0.;
  if(uPlanet.w>0.){ // 하늘을 채운 거대한 행성
    vec3 P=normalize(uPlanet.xyz);float r=disk(d,P,uPlanet.w,q);vec3 X=normalize(cross(vec3(0,1,0),P)),Y=cross(P,X),pc=vec3(0);float al=0.;
    vec3 S=vec3(dot(uSun,X),dot(uSun,Y),-dot(uSun,P));S=normalize(mix(normalize(S+vec3(0.,.0,.25)),vec3(-.62,.30,.72),uNight));
    vec2 tl=mat2(.93,-.36,.36,.93)*q;
    if(r<1.){vec3 N=vec3(q,sqrt(max(1.-r*r,0.)));vec2 t2=tl;float la=t2.y,lo=atan(t2.x,sqrt(max(1.-dot(t2,t2),.0001)));float w=texture(uTex,vec3(lo*.16+uT*.00012,la*.5,.2)).r-.5;float b=texture(uTex,vec3(.31,la*1.3+w*.16,.6)).r,b2=texture(uTex,vec3(lo*.35+uT*.0002,la*2.6+w*.3,.1)).r;
      vec3 a=mix(uTintP*.55,mix(uTintP,vec3(1.),.45),smoothstep(.34,.66,b));a=mix(a,uTintP*vec3(.75,.5,.5),smoothstep(.55,.75,b2)*.5);float l=smoothstep(-.10,.55,dot(N,S));pc=a*(l*1.15+.012);pc+=uTintP*pow(1.-N.z,3.)*l*.6;al=smoothstep(1.,1.-px/uPlanet.w*1.5,r);}
    if(uRing>.5){vec2 rq=vec2(tl.x,tl.y*5.2);float R=length(rq);if(R>1.28&&R<2.35&&!(r<1.&&tl.y>0.)){float g=texture(uTex,vec3(R*1.7,.2,.4)).r*.6+texture(uTex,vec3(R*6.,.7,.1)).r*.4;float ra=smoothstep(.36,.62,g)*smoothstep(1.28,1.36,R)*smoothstep(2.35,2.2,R)*.85;vec3 rc=mix(uTintP,vec3(1.,.93,.85),.55)*.95;pc=mix(pc,rc,ra);al=max(al,ra);}}
    // 낮에는 하늘빛에 잠겨 옅게 보입니다
    vec3 sk=c;float thin=mix(.50,1.,uNight)*(1.-smoothstep(.45,.95,uCover)*.9)*smoothstep(-.05,.16,d.y);c=mix(c,mix(sk*.72,sk*.25,uNight)+pc*mix(.55,.8,uNight),al*thin);cover=al*thin;
  }
  if(dot(d,uSun)>0.){float m=acos(clamp(dot(d,uSun),-1.,1.));float s=smoothstep(.0125,.0100,m);c+=(uSunC*2.6+vec3(1.,.85,.6)*.4)*s*clear*smoothstep(-.03,.0,uSun.y+.02)*(1.-cover);c+=uSunC*(exp(-m*26.)*.35+exp(-m*90.)*.5)*clear*smoothstep(-.06,.02,uSun.y);}
  if(uMoon.y>-.05&&uPlanet.w<=0.){float R=.0165,r=disk(d,uMoon,R,q);if(r<1.1){vec3 N=vec3(-q.x,q.y,sqrt(max(1.-r*r,0.)));float a=6.28318*uPhase,l=smoothstep(-.05,.25,N.x*sin(a)*uFlip-N.z*cos(a));float cr=.62+.5*smoothstep(.35,.65,texture(uTex,vec3(q*.34,.3)).r)+.12*texture(uTex,vec3(q*1.1,.6)).b;c=mix(c,max(c,c*1.03+vec3(1.,.96,.88)*.95*cr*l),smoothstep(1.,.93,r)*clear*mix(.45,1.,uNight)*uMoonV);}}
  // 새털구름과 높은 구름
  if(d.y>.012){vec2 p=d.xz/(d.y+.045);vec2 mv=vec2(uDrift*.00012,0.);float ci=texture(uTex,vec3(p.x*.045+mv.x+p.y*.03,p.y*.16,.15)).r*.55+texture(uTex,vec3(p.x*.13+mv.x*1.6+p.y*.09,p.y*.52,.45)).r*.3+texture(uTex,vec3(p*.6+mv*3.,.8)).r*.15;
    float hz=smoothstep(.012,.16,d.y),k=smoothstep(.50,.78,ci+uHigh*.10)*.55*hz*(1.-uNight*.90);vec3 lit=max(uHor,uMid)*1.08+uKeyC*.16+uGlow*(.15+.5*pow(max(dot(d,uSun),0.),5.));c=mix(c,lit,k*(1.-smoothstep(.5,.9,uCover)));
    float D=0.,cv=uCover;if(cv>.05){vec2 b=p*.10+mv*1.5;float f=texture(uTex,vec3(b,.55)).r*.62+texture(uTex,vec3(b*2.6+mv,.25)).r*.26+texture(uTex,vec3(b*7.,.65)).r*.12;vec2 so=uSun.xz*.012;float f2=texture(uTex,vec3(b+so,.55)).r*.62+texture(uTex,vec3((b+so)*2.6+mv,.25)).r*.26+.06;
      float e=mix(.66,.24,cv);D=smoothstep(e,e+.16,f);float sh=clamp(.5+(f-f2)*7.,0.,1.);vec3 dk=mix(uMid,uHor,.5)*mix(.80,.62,cv),br=max(uHor,uMid)*1.08+uKeyC*.42+uGlow*.4*pow(max(dot(d,uSun),0.),4.);vec3 k2=mix(dk,br,sh*(1.-smoothstep(.55,1.,cv)*.75)*(1.-D*.35));k2=mix(k2,skyBase(vec3(d.x,.03,d.z)),smoothstep(.22,.03,d.y));k2+=uTown*.30*smoothstep(.75,.0,d.y);c=mix(c,k2,D*smoothstep(.012,.10,d.y)*mix(.94,mix(.08,.94,smoothstep(.3,.8,cv)),uNight));}}
  o=vec4(c,60000.);
}`;

  /* ---- 부피가 있는 구름과 골짜기 안개 ---- */
  S.fogF = HEAD + SKY + MAP + AIR + `
in vec2 v;layout(location=0) out vec4 o;layout(location=1) out vec4 oD;uniform sampler2D uScene,uPast,uPastD,uLow;uniform sampler3D uTex;uniform mat3 uCam;uniform vec2 uTan,uSeed;uniform vec4 uSlab,uSlab2;uniform mat4 uOldVP;uniform float uFrame,uKeep,uSteps,uWindT;uniform vec3 uCloudC;
float puff(vec3 p,float lod){
  vec3 q=p+vec3(uSeed.x+uWindT,0.,uSeed.y);float big=textureLod(uTex,vec3(q.xz/9500.,.15),0.).r,mid=textureLod(uTex,vec3(q.xz/3300.,.6).xzy,0.).r;
  float top=uSlab.y+(big-.5)*uSlab.z*2.6+(mid-.5)*uSlab.z*1.6;float d=(top-p.y)/uSlab.z;if(d<=-1.)return 0.;
  float s=textureLod(uTex,q/vec3(1300.,900.,1300.)-vec3(0,uT*.0012,0),lod).g*.62+textureLod(uTex,q/vec3(420.,330.,420.)-vec3(0,uT*.003,0),lod).g*.26+textureLod(uTex,q/130.,lod).r*.14;
  float k=clamp(d,-1.,1.)*.8+(s-.55)*1.9+.55-uSlab2.x-(big-.5)*uSlab2.w;return clamp(k*3.2,0.,1.)*smoothstep(uSlab.x-220.,uSlab.x,p.y);}
void main(){
  vec2 n=v*2.-1.;vec3 d=normalize(uCam*vec3(n*uTan,-1.));float far=min(textureLod(uScene,v,0.).a,26000.);
  float hi=uSlab.y+uSlab.z*2.2,lo=uSlab.x-220.,t0=0.,t1=far;if(uEye.y>hi){if(d.y>=-.0005)t1=-1.;else t0=(hi-uEye.y)/d.y;}else if(d.y>0.)t1=min(t1,(hi-uEye.y)/d.y);if(d.y<0.)t1=min(t1,(lo-uEye.y)/d.y);t0=max(t0,120.);
  vec3 L=vec3(0);float T=1.,dist=0.,wt=0.;
  if(t1>t0){
    float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uFrame*.61803);float grow=pow(max(t1/t0,1.0001),1./uSteps),lin=(t1-t0)/uSteps,t=t0;float mu=dot(d,uKey);
    float ph=mix(.42+.58*pow(max(mu,0.),3.),1.9*pow(max(mu,0.),14.)+.4,.35);vec3 am=mix(uAmbU,skyBase(vec3(d.x,.05,d.z)),.45);
    for(float i=0.;i<uSteps;i++){float a=t0+lin*i,b=t0*pow(grow,i);float s0=mix(a,b,.62),s1=mix(t0+lin*(i+1.),t0*pow(grow,i+1.),.62),st=s1-s0;t=s0+st*j;if(t>t1)break;vec3 p=uEye+d*t;float lod=clamp(log2(st/90.),0.,3.);float q=puff(p,lod);
      if(q>.004){float sh=0.;for(float k=1.;k<4.;k++)sh+=puff(p+uKey*(55.*k*k),lod+k*.5)*k;float li=exp(-sh*uSlab2.z*1.05)+.20*exp(-sh*uSlab2.z*.22);float dep=clamp((uSlab.y+uSlab.z-p.y)/(uSlab.z*2.6),0.,1.);
        vec3 c=uCloudC*(uKeyC*li*ph*1.02*(1.-exp(-q*5.))+am*mix(.86,.44,dep));c+=uGlow*pow(max(dot(d,uSun),0.),6.)*.22*li;float e=exp(-q*st*uSlab2.y);vec3 ca=air(c,d,t,p.y);L+=T*(1.-e)*ca;dist+=T*(1.-e)*t;wt+=T*(1.-e);T*=e;if(T<.015)break;}}
  }
  float D=wt>.001?dist/wt:far;vec4 r=vec4(L,T);
  if(uKeep>0.){vec3 P=uEye+d*D;vec4 c=uOldVP*vec4(P,1.);vec2 u=c.xy/c.w*.5+.5;if(all(greaterThan(u,vec2(0)))&&all(lessThan(u,vec2(1)))){vec4 h=textureLod(uPast,u,0.);float hd=textureLod(uPastD,u,0.).g;float k=uKeep*smoothstep(.35,.05,abs(hd-far)/far);r=mix(r,h,k);}}
  o=r;oD=vec4(D,far,0.,1.);
}`;
  // 구름은 점마다 다른 자리에서 재므로, 이웃한 점끼리 고르게 섞어 알갱이를 지웁니다 (깊이가 다른 점은 섞지 않습니다)
  S.calmF = HEAD + `in vec2 v;layout(location=0) out vec4 o;layout(location=1) out vec4 oD;uniform sampler2D uFogT,uFogD;
void main(){ivec2 n=textureSize(uFogT,0)-1,i=ivec2(gl_FragCoord.xy);vec4 d=texelFetch(uFogD,i,0),a=vec4(0);float w=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){if(abs(x)+abs(y)>3)continue;ivec2 q=clamp(i+ivec2(x,y),ivec2(0),n);float g=exp(-float(x*x+y*y)*.28)/(.03+abs(texelFetch(uFogD,q,0).g-d.g)/d.g);a+=texelFetch(uFogT,q,0)*g;w+=g;}o=a/w;oD=d;}`;
  /* ---- 건물 사이와 처마 밑의 그늘: 깊이에서 이웃한 면이 얼마나 가리는지 잽니다 ---- */
  const DEEP = `uniform sampler2D uZ;uniform vec2 uTan,uNF;float dz(ivec2 i){float z=texelFetch(uZ,i,0).r*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));}vec3 at(ivec2 i){ivec2 n=textureSize(uZ,0);i=clamp(i,ivec2(0),n-1);return vec3(((vec2(i)+.5)/vec2(n)*2.-1.)*uTan,-1.)*dz(i);}`;
  S.aoF = HEAD + DEEP + `in vec2 v;out vec4 o;uniform vec2 uRad;
void main(){vec2 n=vec2(textureSize(uZ,0));ivec2 i0=ivec2(gl_FragCoord.xy)*2;vec3 P=at(i0);float z=-P.z;if(z>16000.){o=vec4(1.,z,0.,1.);return;}
  vec3 l=P-at(i0-ivec2(1,0)),r=at(i0+ivec2(1,0))-P,d=P-at(i0-ivec2(0,1)),u=at(i0+ivec2(0,1))-P;vec3 N=normalize(cross(i0.x>0&&abs(l.z)<abs(r.z)?l:r,i0.y>0&&abs(d.z)<abs(u.z)?d:u)); // 화면 왼쪽 끝과 맨 아래 줄은 안쪽 이웃만 봅니다
  float R=min(uRad.x+z*uRad.y,170.),px=min(R/(z*uTan.y)*.5,.11),a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,s=0.;vec2 as=vec2(uTan.y/uTan.x,1.);
  for(int i=0;i<16;i++){float t=(float(i)+.5)/16.,g=a+float(i)*2.3999632;vec2 q=v+vec2(cos(g),sin(g))*as*px*t*sqrt(t);q=1.-abs(1.-abs(q));vec3 w=at(ivec2(min(q*n,n-1.)))-P;float m=dot(w,w);s+=max(dot(w,N)-.006*z*.12-.4,0.)/(m+R*R*.012)*R*smoothstep(R*R*1.6,R*R*.3,m);}
  o=vec4(clamp(1.-s*.145,0.,1.),z,0.,1.);}`;
  S.aoB = HEAD + `in vec2 v;out vec4 o;uniform sampler2D uA;uniform vec2 uD;void main(){vec4 c=textureLod(uA,v,0.);float s=c.r,w=1.;for(int i=1;i<=3;i++)for(int k=-1;k<=1;k+=2){vec4 t=textureLod(uA,v+uD*float(i*k),0.);float g=exp(-float(i*i)*.16)*max(0.,1.-abs(t.g-c.g)/(c.g*.02+1.5));s+=t.r*g;w+=g;}o=vec4(s/w,c.g,0.,1.);}`;
  /* ---- 물에 비친 도시: 화면에 이미 그린 건물과 다리, 불빛을 물결 따라 세로로 늘여 비춥니다 ---- */
  S.mirF = HEAD + SKY + AIR + DEEP + `in vec2 v;out vec4 o;uniform sampler2D uScene;uniform sampler3D uTex;uniform mat3 uCam;uniform float uLake,uWind,uTall,uGain;uniform int uRays;
void main(){
  o=vec4(0);ivec2 n=textureSize(uZ,0),i0=ivec2(gl_FragCoord.xy)*2;vec3 P=at(i0);float z=-P.z;if(z>15000.)return;
  vec3 W=uEye+uCam*P;if(abs(W.y-uLake)>1.2+z*.0004)return;
  float D=length(P);vec3 V=normalize(uCam*P);vec2 e=normalize(V.xz),s=vec2(-e.y,e.x);float foot=z*uTan.y*2./float(n.y)/max(-V.y,.05);
  vec2 q=vec2(dot(W.xz,s),dot(W.xz,e));float l1=log2(max(foot*.7,1.)),l2=log2(max(foot*2.6,1.));
  float a=textureLod(uTex,vec3(q/vec2(190.,90.),uT*.018),l1).r-.5,b=textureLod(uTex,vec3(q/vec2(52.,24.),uT*.05),l2).r-.5,c=textureLod(uTex,vec3(q.yx/vec2(24.,61.)+.4,uT*.04),l2).r-.5;
  float ws=(a*.10+b*.12)*(.6+uWind*.07),wx=(c*.05+a*.03)*(.6+uWind*.07),ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 sum=vec3(0);
  for(int j=0;j<uRays;j++){
    float g=(float(j)+ig)/float(uRays)*2.-1.;vec2 sl=e*(g*abs(g)*uTall+ws)+s*(wx+(fract(ig*7.+float(j)*.618)-.5)*.012);
    vec3 N=normalize(vec3(sl.x,1.,sl.y)),R=reflect(V,N);R.y=max(R.y,.006);R=normalize(R);vec3 r=R*uCam;float F=min(1.,(.025+.975*pow(1.-max(dot(-V,N),0.),5.))*1.7);
    float t=max(3.,foot*.8)*(.8+.5*ig),pt=0.,hit=0.;vec2 u;for(int i=0;i<24;i++){vec3 k=P+r*t;if(k.z>-15.)break;u=k.xy/(-k.z*uTan)*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float df=-k.z-dz(ivec2(u*vec2(n)));if(df>0.&&df<(t-pt)*1.6+14.){hit=1.;break;}pt=t;t*=1.36;}
    if(hit>.5){float lo=pt,hi=t;for(int i=0;i<5;i++){float m=(lo+hi)*.5;vec3 k=P+r*m;u=k.xy/(-k.z*uTan)*.5+.5;if(-k.z>dz(ivec2(u*vec2(n))))hi=m;else lo=m;}
      sum+=(min(textureLod(uScene,u,0.).rgb,vec3(7.))*uGain-skyBase(R))*F*smoothstep(0.,.05,1.-u.y)*smoothstep(0.,.06,min(u.x,1.-u.x));}
  }
  o=vec4(sum/float(uRays)*(air(vec3(1.),V,D,W.y)-air(vec3(0.),V,D,W.y)),1.);
}`;
  S.joinF = HEAD + DEEP + `in vec2 v;out vec4 o;uniform sampler2D uScene,uFogT,uFogD,uAO,uMir;uniform vec2 uShadeK;uniform float uMirror,uLake;uniform vec3 uEye;uniform mat3 uCam;
void main(){vec4 s=texture(uScene,v);float far=min(s.a,26000.);vec2 n=vec2(textureSize(uFogT,0)),p=v*n-.5,i=floor(p),f=p-i;vec4 a=vec4(0);float w=0.;for(int k=0;k<4;k++){vec2 c=vec2(k&1,k>>1);ivec2 q=clamp(ivec2(i+c),ivec2(0),ivec2(n)-1);float g=(c.x>.5?f.x:1.-f.x)*(c.y>.5?f.y:1.-f.y)+.002;g*=1./(.02+abs(texelFetch(uFogD,q,0).g-far)/far);a+=texelFetch(uFogT,q,0)*g;w+=g;}a/=w;
  if(uShadeK.x>.0){float ao=texture(uAO,v).r,l=max(s.r,max(s.g,s.b));s.rgb*=mix(vec3(1.),mix(vec3(ao)*vec3(.94,.97,1.06),vec3(1.),ao*ao),uShadeK.x*exp(-far/uShadeK.y)*(1.-smoothstep(.55,1.6,l)));}
  if(uMirror>.5&&s.a<16000.){vec3 k=at(ivec2(gl_FragCoord.xy));vec4 m=texture(uMir,v);if(abs(uEye.y+(uCam*k).y-uLake)<.8-k.z*.0003)s.rgb=max(s.rgb+m.rgb/max(m.a,.25),s.rgb*.3);}
  o=vec4(s.rgb*a.a+a.rgb,1.);}`;

  /* ---- 비, 눈, 떠다니는 빛 ---- */
  S.dropV = HEAD + `uniform mat4 uVP;uniform vec3 uEye,uRight,uUp;uniform float uT,uWind,uMode,uAsp;out vec2 q;out float a;
float h(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){float n=float(gl_InstanceID);int i=gl_VertexID;q=(i==0?vec2(0,0):(i==1||i==3)?vec2(1,0):(i==2||i==5)?vec2(0,1):vec2(1,1))*2.-1.;vec3 r=vec3(h(n+.1),h(n+.37),h(n+.73)),B=uMode>1.5?vec3(150.,90.,140.):vec3(54.,30.,46.);
  float sp=uMode<.5?1.2+r.x*.7:uMode<1.5?19.+r.x*6.:-.35-r.x*.5;vec3 p=vec3(r.x*B.x+uT*uWind*(uMode<.5?.5:uMode<1.5?1.4:.25),r.y*B.y-uT*sp,r.z*B.z);if(uMode<.5||uMode>1.5){p.x+=sin(uT*.6+r.y*30.)*(uMode>1.5?3.:.7);p.z+=cos(uT*.5+r.x*30.)*.6;}
  p=mod(p,B)-vec3(B.x*.5,B.y*.5,B.z+5.);float z=-p.z;p+=uEye;float s=uMode<.5?.028+.03*r.z:uMode<1.5?.011:.10+.16*r.z*r.z;vec3 U=uMode>.5&&uMode<1.5?normalize(vec3(-uWind*.05,1.,0.))*.55:uUp*s;p+=uRight*q.x*s+U*q.y;
  a=smoothstep(B.z+4.,B.z*.6,z)*smoothstep(3.,9.,z);if(uMode>1.5)a*=.5+.5*sin(uT*(.4+r.x)+r.y*40.);gl_Position=uVP*vec4(p,1.);}`;
  S.dropF = HEAD + `in vec2 q;in float a;out vec4 o;uniform vec4 uC;uniform float uMode;void main(){float r=uMode>.5&&uMode<1.5?(1.-q.x*q.x)*(1.-q.y*q.y):uMode<.5?smoothstep(1.,.45,length(q)):pow(max(1.-length(q),0.),2.5);o=vec4(uC.rgb,uC.a*a*r);}`;

  /* ---- 떠 있는 바위, 나무, 덩굴, 폭포, 새 ---- */
  const LIT = `
uniform sampler3D uTex;uniform mat4 uSM;uniform highp sampler2DShadow uShadow;uniform int uKind;uniform float uLit,uSnow,uWarm,uWet;
float isle(vec3 P,vec3 N,float b){vec4 q=uSM*vec4(P+N*b,1.);vec3 s=q.xyz*.5+.5;if(any(lessThan(s,vec3(0)))||any(greaterThan(s,vec3(1))))return 1.;float a=0.,t=1.3/2048.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)a+=texture(uShadow,vec3(s.xy+vec2(x,y)*t,s.z-.0008));return a/9.;}
`;
  S.rockV = HEAD + `layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;uniform mat4 uVP,uM;uniform vec4 uAt;out vec3 vP,vN,vQ;out float vA;void main(){vec4 w=uM*vec4(aP,1.);vP=w.xyz;vN=mat3(uM)*aN.xyz;vA=aN.w*.5+.5;vQ=aP*uAt.w+uAt.xyz;gl_Position=uVP*w;}`;
  S.rockF = HEAD + SKY + AIR + LIT + `
in vec3 vP,vN,vQ;in float vA;out vec4 o;
void main(){
  vec3 V=vP-uEye;float D=length(V);V/=D;vec3 N=normalize(vN);float up=N.y;
  float n1=texture(uTex,vQ/900.).r,n2=texture(uTex,vQ/230.).r,n3=texture(uTex,vQ/61.).b,n4=texture(uTex,vQ/17.).a,st=texture(uTex,vec3(vQ.x/110.,vQ.y/760.,vQ.z/110.)).b;
  float z=.02;vec3 q=vQ/92.,g=vec3(texture(uTex,q+vec3(z,0,0)).b-texture(uTex,q-vec3(z,0,0)).b,texture(uTex,q+vec3(0,z,0)).b-texture(uTex,q-vec3(0,z,0)).b,texture(uTex,q+vec3(0,0,z)).b-texture(uTex,q-vec3(0,0,z)).b);
  q=vQ/310.;g=g*.8+1.1*vec3(texture(uTex,q+vec3(z,0,0)).b-texture(uTex,q-vec3(z,0,0)).b,.4*(texture(uTex,q+vec3(0,z,0)).b-texture(uTex,q-vec3(0,z,0)).b),texture(uTex,q+vec3(0,0,z)).b-texture(uTex,q-vec3(0,0,z)).b);
  N=normalize(N-g*smoothstep(9000.,900.,D));vec3 b,e=vec3(0);float moss=smoothstep(.30,.62,up+(n3-.5)*.5+(n2-.5)*.5);
  if(uKind==3){b=mix(vec3(.13,.12,.125),vec3(.33,.30,.27),n2)*(.45+.8*st);b=mix(b,vec3(.24,.17,.11),smoothstep(.5,.7,n1)*.4);vec3 gr=mix(vec3(.028,.085,.03),vec3(.085,.16,.04),n2)*(.55+.9*n4);gr=mix(gr,vec3(.17,.055,.15),smoothstep(.57,.68,n1)*.7);float drip=smoothstep(.52,.75,n1*.5+st*.5)*smoothstep(-.7,.1,up)*.55;b=mix(b,gr,max(moss,drip));
    float ve=smoothstep(.80,.92,texture(uTex,vQ/150.).b);e=uLit*(vec3(.02,.60,.62)*ve*(.35+.65*moss)+mix(vec3(.05,.85,.60),vec3(.70,.16,.95),smoothstep(.45,.6,n1))*smoothstep(.70,.80,n4)*moss*.55);}
  else if(uKind==4){float y=vQ.y+n1*70.+n2*20.,bd=texture(uTex,vec3(y/260.,.3,.5)).r;b=mix(vec3(.20,.055,.035),vec3(.50,.20,.10),smoothstep(.36,.64,bd))*(.45+.8*st);b=mix(b,vec3(.52,.24,.12),smoothstep(.55,.85,up)*.7);float ve=smoothstep(.83,.93,texture(uTex,vQ/210.).b);e=vec3(1.,.27,.05)*ve*(uLit*1.3+.10);moss=0.;}
  else{st=mix(st,texture(uTex,vQ/170.).b,.75);b=mix(vec3(.36,.30,.37),vec3(.70,.60,.62),n2)*(.42+.85*st);b=mix(b,b*vec3(.55,.52,.62),smoothstep(.55,.75,n1));b=mix(b,mix(vec3(.62,.30,.42),vec3(.34,.42,.40),smoothstep(.42,.6,n1))*(.6+.6*n4),moss*.9);float ve=smoothstep(.84,.94,texture(uTex,vQ/190.).b);e=uLit*vec3(.95,.55,.95)*ve*.9;}
  b=mix(b,vec3(.82,.86,.92),smoothstep(.45,.75,up)*uSnow*.9);b*=1.-uWet*.3;
  float ao=vA*(.55+.45*smoothstep(.15,.55,n3+st*.4));vec3 am=mix(uAmbD*.9+uHor*.13,uAmbU,N.y*.5+.5)*ao;float l=max(dot(N,uKey),0.),sh=isle(vP,normalize(vN),5.);
  vec3 c=b*(am+uKeyC*l*sh+uKeyC*.05*(1.-up)*ao)+e;c+=uGlow*.10*pow(1.-max(dot(-V,normalize(vN)),0.),4.)*pow(max(dot(V,uSun),0.),3.);o=vec4(air(c,V,D,vP.y),D);
}`;
  S.plainF = HEAD + 'void main(){}';
  S.treeV = HEAD + `layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec4 iP;layout(location=3) in vec2 iR;uniform mat4 uVP,uM;uniform float uT,uWind,uGem,uBig;out vec3 vP,vN;out float vA,vR,vH;
void main(){vec4 w=uM*vec4(iP.xyz,1.);float a=iR.x*6.283,c=cos(a),s=sin(a);vec3 p=aP;if(uGem>.5){float t=(iR.y-.5)*1.1;p.x+=p.y*t;}p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);vec3 n=vec3(aN.x*c+aN.z*s,aN.y,-aN.x*s+aN.z*c);p.xz+=(1.-uGem)*max(p.y,0.)*.012*(1.+uWind*.3)*vec2(sin(uT*.9+iR.x*40.),cos(uT*.7+iR.y*40.));p.y*=mix(.86+.3*iR.x,1.,uGem);vP=w.xyz+p*iP.w*uBig;vN=n;vA=aN.w*.5+.5;vR=iR.y;vH=aP.y;gl_Position=uVP*vec4(vP,1.);}`;
  S.treeF = HEAD + SKY + AIR + LIT + `
in vec3 vP,vN;in float vA,vR,vH;out vec4 o;uniform float uGem;
void main(){vec3 V=vP-uEye;float D=length(V);V/=D;vec3 N=normalize(vN),b,e=vec3(0);float n=texture(uTex,vP/19.).r,n4=texture(uTex,vP/7.).a;
  if(uGem>.5){b=uKind==4?vec3(.55,.13,.07):vec3(.55,.45,.75);float f=pow(1.-max(dot(-V,N),0.),2.);vec3 r=skyBase(normalize(reflect(V,N)*vec3(1,.6,1)+vec3(0,.3,0)));vec3 c=b*(uAmbU*.7+uKeyC*max(dot(N,uKey),0.)*.8)+r*(.12+.5*f);e=(uKind==4?vec3(1.,.30,.08):vec3(.7,.5,1.))*(uLit*1.1+.12)*(.25+.75*smoothstep(1.,0.,vH));o=vec4(air(c+e,V,D,vP.y),D);return;}
  bool wood=vA<.12;float lf=texture(uTex,vP/5.3).a*.6+texture(uTex,vP.yzx/11.).a*.4;if(!wood&&lf<mix(.56,.30,smoothstep(.0,.55,abs(dot(V,N))))*smoothstep(3800.,1500.,D))discard;N=normalize(N+(vec3(n,n4,texture(uTex,vP.zxy/19.).r)-.5)*1.3);
  if(uKind==3){b=mix(vec3(.030,.085,.028),vec3(.10,.17,.035),vR);b=mix(b,vec3(.20,.06,.17),step(.86,vR)*.85);}else b=mix(mix(vec3(.80,.36,.50),vec3(.95,.66,.74),vR),vec3(1.,.86,.90),smoothstep(.55,.95,vA)*.6)*1.12;if(wood)b=vec3(.10,.075,.06);b*=.55+.9*n4;b=mix(b,vec3(.82,.86,.92),smoothstep(.35,.7,N.y)*uSnow*.85);
  float sh=isle(vP,N,6.),l=max(dot(N,uKey)*.8+.2,0.),th=pow(max(dot(V,uKey),0.),3.);vec3 c=b*(mix(uAmbD,uAmbU,N.y*.5+.5)*vA+uKeyC*sh*(l*vA+th*.7));
  if(!wood)e=uLit*(uKind==3?mix(vec3(.04,.75,.65),vec3(.65,.2,.95),step(.6,vR)):vec3(1.,.5,.75))*(smoothstep(.62,.78,n4)*.8+.05);o=vec4(air(c+e,V,D,vP.y),D);}`;
  S.vineV = HEAD + `layout(location=2) in vec4 iP;layout(location=3) in vec2 iR;uniform mat4 uVP,uM;uniform vec3 uEye;uniform float uT,uWind;out vec3 vP;out vec2 q;out float vR;
void main(){int k=gl_VertexID/6,i=gl_VertexID%6;vec2 u=i==0?vec2(0,0):(i==1||i==3)?vec2(1,0):(i==2||i==5)?vec2(0,1):vec2(1,1);float t=(float(k)+u.y)/6.;vec3 w=(uM*vec4(iP.xyz,1.)).xyz;float L=iP.w;w.y-=t*L;w.x+=sin(uT*.5+iR.x*30.+t*2.)*t*t*L*.02*(1.+uWind*.3);vec3 s=normalize(cross(vec3(0,1,0),uEye-w));w+=s*(u.x-.5)*mix(2.6,1.2,t)*(.6+.6*iR.y);vP=w;q=vec2(u.x,t);vR=iR.y;gl_Position=uVP*vec4(w,1.);}`;
  S.vineF = HEAD + SKY + AIR + LIT + `in vec3 vP;in vec2 q;in float vR;out vec4 o;void main(){vec3 V=vP-uEye;float D=length(V);V/=D;float n=texture(uTex,vP/11.).a,lf=texture(uTex,vP/4.3).a;if(lf<.30+.5*abs(q.x-.5)+.22*q.y)discard;vec3 b=mix(vec3(.03,.075,.022),vec3(.09,.13,.04),vR)*(.5+n);vec3 c=b*(uAmbU*.8+uKeyC*.45*isle(vP,vec3(0),0.));c+=uLit*mix(vec3(.05,.9,.75),vec3(.6,.25,1.),step(.6,vR))*(smoothstep(.55,.75,n)*.7+smoothstep(.93,1.,q.y));o=vec4(air(c,V,D,vP.y),D);}`;
  S.fallsV = HEAD + `uniform mat4 uVP;uniform vec3 uEye,uTop,uOut;uniform vec2 uSize;uniform float uDrop;out vec2 q;out vec3 vP;out float vW;void main(){int k=gl_VertexID/6,i=gl_VertexID%6;vec2 u=i==0?vec2(0,0):(i==1||i==3)?vec2(1,0):(i==2||i==5)?vec2(0,1):vec2(1,1);float t=(float(k)+u.y)/20.;t*=t*.4+.6;
  // 땅 위를 흐르다가 가장자리를 넘으면 떨어집니다
  float a=min(t/.08,1.),b=max(t-.08,0.)/.92;vec3 w=uTop+vec3(uOut.x,0,uOut.z)*(uOut.y*a*1.02+uSize.x*1.5*sqrt(b));w.y-=uDrop*a*a+uSize.y*b*(.3+.7*b);vec3 s=normalize(cross(vec3(0,1,0),uEye-w));vW=.45+.55*a+b*2.6;w+=s*(u.x-.5)*uSize.x*vW;vP=w;q=vec2(u.x,t);gl_Position=uVP*vec4(w,1.);}`;
  S.fallsF = HEAD + SKY + AIR + `uniform sampler3D uTex;uniform float uLit;uniform vec2 uSize;in vec2 q;in vec3 vP;in float vW;out vec4 o;void main(){vec3 V=vP-uEye;float D=length(V);V/=D;float x=q.x-.5;float y=sqrt(q.y)*uSize.y;float a=texture(uTex,vec3(x*vW*.55,y/520.-uT*.16,.3)).r*.6+texture(uTex,vec3(x*vW*1.7,y/210.-uT*.33,.7)).b*.4;float e=smoothstep(.5,.16,abs(x)+(a-.5)*.25);float k=smoothstep(.36+q.y*.16,.64+q.y*.12,a+.14*(1.-q.y))*e*smoothstep(.92,.3,q.y)*smoothstep(0.,.05,q.y);vec3 c=vec3(.84,.92,.97)*(uAmbU*1.02+uKeyC*.36)+uLit*vec3(.03,.28,.32);o=vec4(air(c,V,D,vP.y),k*.82);}`;
  S.birdV = HEAD + `uniform mat4 uVP;uniform vec3 uEye,uC;uniform float uT,uSpan,uR;out vec3 vP;out float vL;float h(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){float n=float(gl_InstanceID);int v=gl_VertexID;float a=uT*(.045+.012*h(n))+n*.33+h(n+3.)*.5,R=uR*(.75+.5*h(n+7.));vec3 c=uC+vec3(cos(a)*R,sin(uT*.11+n*1.7)*uR*.09+n*uR*.03,sin(a)*R*.7);vec3 f=normalize(vec3(-sin(a),0.,cos(a)*.7)),s=normalize(cross(f,vec3(0,1,0)));float gl=smoothstep(-.2,.6,sin(uT*.3+n*2.1)),fl=sin(uT*4.2+n*3.)*.55*(1.-gl)+.16;
  vec3 p[12]=vec3[](vec3(0,0,.42),vec3(0,0,-.2),vec3(.42,1,-.02),vec3(.42,1,.17),vec3(0,0,.3),vec3(.42,1,-.02),vec3(.42,1,.17),vec3(.42,1,-.02),vec3(1,1.6,-.16),vec3(0,0,.55),vec3(.05,0,-.1),vec3(-.05,0,-.5));
  int i=v%12;float m=v<12?1.:-1.;vec3 q=p[i];float lift=q.x*fl*(q.x>.5?.7:1.);vec3 w=c+(s*q.x*m+f*q.z+vec3(0,lift+.12*q.x,0))*uSpan;vP=w;vL=q.x;gl_Position=uVP*vec4(w,1.);}`;
  S.birdF = HEAD + SKY + AIR + `in vec3 vP;in float vL;out vec4 o;uniform vec3 uFeather;uniform float uLit;void main(){vec3 V=vP-uEye;float D=length(V);V/=D;vec3 c=uFeather*(uAmbU+uKeyC*.35)+uLit*vec3(.05,.5,.6)*vL*vL;o=vec4(air(c,V,D,vP.y),D);}`;

  Object.assign(S, { HEAD, AIR, MAP, GROUND, quadV });
  window.LandShaders = S;
})();
