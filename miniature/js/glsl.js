// 셰이더 1: 함께 쓰는 셈, 빛, 겉면. 재질 번호는 kit.js 의 M 과 같습니다. 모든 계산은 원판에 붙은 좌표(미터)에서 합니다.
window.MiniGL = (() => {
  'use strict';
  const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;precision highp sampler2DShadow;
`;
  const MATH = `
const float TAU=6.2831853,PI=3.14159265;
float sat(float x){return clamp(x,0.,1.);}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float hs(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec2 vogel(int i,float n,float a){float r=sqrt((float(i)+.5)/n),t=a+float(i)*2.3999632;return r*vec2(cos(t),sin(t));}
vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}
vec2 ball(vec3 d){return vec2(atan(d.z,d.x)/TAU+.5,asin(clamp(d.y,-1.,1.))/PI+.5);}
float bx(float x,float a,float b,float w){w=max(w,.0001);return clamp((min(x+w*.5,b)-max(x-w*.5,a))/w,0.,1.);}
float bpF(float t,float a,float b){return floor(t)*(b-a)+clamp(fract(t),a,b)-a;}
float bp(float x,float a,float b,float w){w=max(w,.0001);return (bpF(x+w*.5,a,b)-bpF(x-w*.5,a,b))/w;}
float bar(float x,float w,float f){float d=abs(fract(x-.5)-.5);return 1.-smoothstep(w-f,w+f,d);}
float hg(float m,float g){float k=1.+g*g-2.*g*m;return (1.-g*g)/(k*sqrt(k));}
`;
  const S = { HEAD, MATH };
  const VAR = (d) => `${d} vec3 vP,vN;${d} vec2 vU;flat ${d} vec3 vC;flat ${d} vec4 vM;`;
  S.full = HEAD + `out vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,1.,1.);}`;

  /* ---- 꼭짓점 ---- uBuild 는 첫 장면의 초. 건물마다 태어나는 때(aT.w)가 있고, 그때 제자리(aT.xyz)에서 자라납니다 */
  // aT.w 가 음수면 때를 타는 것입니다: -1..-999 는 저녁에만, -1001..-1999 는 낮에만 나오고, 숫자가 클수록 늦게 바뀝니다
  const GROW = `uniform float uBuild,uRise,uEve;
vec3 grow(vec3 p,vec4 a,out float k){k=1.;if(a.w<0.){float g=-a.w*.001;bool d=g>1.;if(d)g-=1.;k=smoothstep(g-.04,g+.04,uEve);if(d)k=1.-k;if(uBuild<90.)k=0.;vec3 o=a.xyz/32.;return o+(p-o)*vec3(mix(.7,1.,k),k,mix(.7,1.,k));}if(uBuild>90.||a.w<1.)return p;float s=uBuild-a.w*.001;if(s<=0.){k=0.;return p;}k=1.-exp(-6.5*s)*cos(8.5*s);vec3 o=a.xyz/32.;float w=mix(.5,1.,min(k,1.));return o+(p-o)*vec3(w,k,w);}
`;
  S.mesh = HEAD + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aU;layout(location=3)in vec4 aC;layout(location=4)in vec4 aM;layout(location=7)in vec4 aT;uniform mat4 uVP;uniform float uClip;${VAR('out')}${GROW}
void main(){float k;vP=grow(aP,aT,k);vM=floor(aM*255.+.5);if(uBuild<90.&&vM.x==4.&&vM.w<.5&&vP.y>0.)vP.y*=uRise;vN=aN;vU=aU;vC=aC.rgb*aC.rgb;gl_Position=uVP*vec4(vP,1.);if(k<=0.||uClip>-90.&&vP.y<uClip||uBuild>90.&&vM.x==5.&&vM.z>.5)gl_Position=vec4(2.,2.,2.,0.);}`;
  // 여럿 놓는 것: 나무 1, 사람 2, 차 3. 흰 칠은 저마다의 빛깔로 바뀝니다. iC 는 걷는 사람의 길(길이, 빠르기, 오르내림, 첫자리)
  S.inst = HEAD + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aU;layout(location=3)in vec4 aC;layout(location=4)in vec4 aM;layout(location=5)in vec4 iA;layout(location=6)in vec4 iB;layout(location=8)in vec4 iC;uniform mat4 uVP;uniform float uClip,uT,uWind,uLife,uBuild,uRise,uEve;uniform int uSort;uniform vec4 uSe,uWx;${VAR('out')}${MATH}
vec3 leaf(float k,float t){ // uSe: 봄 여름 가을 겨울
  vec3 pine=mix(vec3(.018,.052,.022),vec3(.036,.078,.030),t);if(k<.5)return pine*(1.-.18*uSe.w);
  vec3 sp=mix(vec3(.105,.190,.030),vec3(.170,.250,.050),t),su=mix(vec3(.034,.088,.018),vec3(.062,.130,.026),t),au,wi=mix(vec3(.150,.085,.040),vec3(.110,.075,.050),t);
  if(k<1.5){au=mix(vec3(.100,.125,.022),vec3(.230,.170,.028),t);if(t>.55)au=mix(vec3(.420,.170,.022),vec3(.360,.060,.018),fract(t*37.));if(t>.72)sp=mix(vec3(.74,.50,.55),vec3(.80,.66,.68),fract(t*53.));}
  else{au=mix(vec3(.50,.320,.022),vec3(.420,.300,.030),t);if(t<.8)sp=mix(vec3(.80,.55,.60),vec3(.86,.72,.74),fract(t*29.));}
  return sp*uSe.x+su*uSe.y+au*uSe.z+wi*uSe.w;}
void main(){vM=floor(aM*255.+.5);float t=iB.z,k=iB.w,out_=0.;vec3 l=aP*vec3(iB.x,iB.y,iB.x),n=aN,o=iA.xyz;float yaw=iA.w;
  if(uSort==1){float w=max(l.y-1.2,0.)*.014*uWind;l.x+=sin(uT*1.3+iA.x*.21+iA.z*.13)*w+sin(uT*3.1+l.y*2.+l.z*3.)*w*.25;l.z+=cos(uT*1.1+iA.z*.17)*w;if(uBuild<90.){float g=clamp((uBuild-(iA.y>5.||fract(t*61.)<.12?1.4+length(iA.xz-vec2(-150.,-330.))*.0011:3.2+length(iA.xz-vec2(-130.,-210.))*.0076))*1.6,0.,1.);l*=g;if(g<=0.)out_=1.;o.y*=o.y>0.?uRise:1.;}
    if(vM.x==19.){float keep=k<.5?1.:mix(1.,.03,uSe.w)*mix(1.,.86,uSe.z);if(vM.y/255.>keep)out_=1.;}}
  if(uSort==2){float part=vM.z,go=iC.y;if(iC.x>0.){float L=iC.x,s=mod(uT*go+iC.w*L*2.,L*2.);bool b=s>L;s=b?2.*L-s:s;o+=vec3(sin(yaw)*s,iC.z*s/L,cos(yaw)*s);if(b)yaw+=PI;}
    if(part>.5&&part<4.5&&iC.x>0.){float a=sin(uT*go*2.9+iC.w*40.)*(part<2.5?.52:.38)*(part==1.||part==4.?1.:-1.),h=vM.w*.01*iB.y,y=l.y-h,s=sin(a),c=cos(a);l.y=y*c-l.z*s+h;l.z=y*s+l.z*c;}
    if(part>5.5){if(uSe.w<.5||fract(t*23.7)>.60)out_=1.;}else if(part>4.5&&(uWx.z+uWx.w<.25||fract(t*17.3)>.72))out_=1.; // 겨울의 긴 외투와 비 오는 날의 우산
    if(uLife<t||k>0.&&uEve<k||k<0.&&uEve>-k)out_=1.;vM.z=0.;vM.w=0.;} // iB.w: 양수는 저녁에만, 음수는 낮에만 나오는 사람
  if(uSort==3){if(uLife<fract(t*7.7))out_=1.;if(iC.x<-.5&&vM.x==7.)vM.z=0.;if(vM.x==7.&&vM.w==5.){if(iC.x>.5)vM.w=2.;else{vM.w=0.;vM.z*=.35;}}} // 뒤의 붉은 등: 멈출 때는 낮에도 밝게
  float s=sin(yaw),c=cos(yaw);vP=o+vec3(l.x*c+l.z*s,l.y,-l.x*s+l.z*c);vN=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c);vU=aU;vC=aC.rgb*aC.rgb;
  if(aC.r>.99&&aC.g>.99){if(uSort==2&&aC.b<.5){float g=fract(t*43.1);vC=g<.34?vec3(.012,.018,.040):g<.62?vec3(.016):g<.78?vec3(.045,.075,.15):g<.9?vec3(.30,.25,.18):vec3(.12);}
    else if(uSort==1){vC=leaf(k,t);vM.w=k;}
    else if(uSort==2){float g=fract(t*13.7);vC=g<mix(.35,.62,uSe.w)?mix(vec3(1.,.95,.88),vec3(.9,.95,1.),fract(t*5.))*mix(.015,.60,pow(fract(t*71.),1.8)):mix(vec3(.28),hue(fract(t*7.3)),.52)*mix(.06,.40,fract(t*31.));if(vM.x==14.)vC=mix(vec3(.75),hue(fract(t*3.3)),.7)*.55;}
    else{vC=k>.5?(t<.55?vec3(.03,.16,.42):t<.85?vec3(.06,.33,.12):vec3(.5,.05,.04)):t<.26?vec3(.74):t<.44?vec3(.018):t<.60?vec3(.36,.37,.39):t<.74?vec3(.12,.13,.15):t<.86?vec3(.80,.27,.02):t<.93?vec3(.03,.07,.26):vec3(.40,.02,.02);}}
  gl_Position=uVP*vec4(vP,1.);if(out_>.5||uClip>-90.&&vP.y<uClip)gl_Position=vec4(2.,2.,2.,0.);}`;
  S.none = HEAD + `in vec2 vU;flat in vec4 vM;uniform sampler2D uLeaf;void main(){if(vM.x==19.&&texture(uLeaf,vU).a<.42)discard;}`;

  // 하늘빛이 얼마나 드는지: 위에서 찍은 높이 그림을 따라 둘레를 훑어 층마다 구워 둡니다
  S.sky = HEAD + `in vec2 q;out vec4 o;uniform sampler2D uTop;uniform float uY,uSpan;float H(vec2 p){return texture(uTop,p/uSpan+.5).r;}
void main(){vec2 p=(q-.5)*uSpan;if(H(p)>uY+.6){vec2 b=p;float m=1e4;for(int i=0;i<8;i++){float a=float(i)*.7854;vec2 e=p+vec2(cos(a),sin(a))*5.5;float h=H(e);if(h<m){m=h;b=e;}}p=b;}
  float v=0.;vec2 d=vec2(0);for(int i=0;i<16;i++){float a=(float(i)+.5)*.3927;vec2 e=vec2(cos(a),sin(a));float t=0.;float r=2.4;for(int j=0;j<8;j++){t=max(t,(H(p+e*r)-uY)/r);r*=1.65;}float s=1./(1.+t*t);v+=s;d+=e*s;}o=vec4(d/v*.5+.5,v/16.,1.);}`;
  S.top = HEAD + `in vec3 vP;in vec3 vN;in vec2 vU;flat in vec3 vC;flat in vec4 vM;out vec4 o;void main(){o=vec4(vP.y,0.,0.,1.);}`;
  // 작은 불빛 수천 개를 칸마다 모아 둡니다: 한 장은 빛깔, 한 장은 빛이 오는 쪽
  S.lampV = HEAD + `layout(location=5)in vec4 iA;layout(location=6)in vec4 iB;uniform vec4 uVol;uniform float uY;out vec2 vW;flat out vec4 vA,vB;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vA=iA;vB=iB;float r=iB.w;vW=iA.xz+c*r;gl_Position=vec4((vW-uVol.xy)/uVol.z*2.,0.,1.);if(abs(iA.y-uY)>r)gl_Position=vec4(2.,2.,2.,0.);}`;
  S.lampF = HEAD + `in vec2 vW;flat in vec4 vA,vB;uniform vec4 uVol;uniform float uY;layout(location=0)out vec4 a;layout(location=1)out vec4 b;void main(){vec3 d=vA.xyz-vec3(vW.x,uY,vW.y);float l=dot(d,d),r=vB.w,cell=uVol.z/256.;float f=max(1.-l/(r*r),0.);float i=f*f/(l+1.2+cell*cell*.35);vec3 c=vB.rgb*i;a=vec4(c,1.);b=vec4(normalize(d)*dot(c,vec3(.2126,.7152,.0722)),1.);}`;

  /* ---- 빛 ---- */
  const LIT = MATH + `uniform vec3 uEye,uSunD,uSunC,uUp,uDn,uBg,uBg2,uHor;uniform float uLamp,uT,uSpan,uFrame,uTexel,uTexelD,uDial,uBuild;uniform vec3 uOn;uniform vec4 uWx,uSe,uVol;uniform mat4 uSM,uSD;uniform vec2 uSoft;uniform float uCasc;uniform sampler2DShadow uShadow,uShadowD;uniform sampler2D uShR,uShRD;uniform sampler3D uSky,uVolA,uVolB;uniform sampler2D uNoise,uGlow,uCloudSh,uEnv;uniform vec4 uBoom[4];uniform vec3 uBoomC[4];
float jit(){return ign(gl_FragCoord.xy+5.588238*uFrame);}
float cloudSh(vec3 p){vec2 g=p.xz-uSunD.xz/max(uSunD.y,.12)*max(p.y,0.);return texture(uCloudSh,g/uSpan+.5).r;}
// 가린 것이 멀수록 번지는 그림자. 먼저 날것의 깊이로 얼마나 떨어진 것이 가리는지 보고, 그만큼 넓게 고릅니다
float soft(sampler2DShadow S,sampler2D Z,vec3 c,float k,float bias,float a){float px=1./float(textureSize(Z,0).x),m=0.,n=0.,wide=min(k*.055,.03);for(int i=0;i<4;i++){float z=textureLod(Z,c.xy+vogel(i,4.,a)*max(wide,px*2.),0.).r;if(z<c.z-bias){m+=z;n+=1.;}}if(n<.5)return 1.;float pen=clamp((c.z-m/n)*k,px*1.3,max(wide,px*1.3)),s=0.;for(int i=0;i<5;i++)s+=texture(S,vec3(c.xy+vogel(i,5.,a+2.4)*pen,c.z-bias));return s/5.;}
// uCasc 1: 들어간 곳. 가까운 그림에 모든 것이 있어 그 안에서는 그것만 씁니다. 0: 도시 전체. 가까운 그림에는 움직이는 것만 있습니다
float shadow(vec3 p,vec3 n){float a=jit()*TAU,s=1.,e=1.;vec3 d=(uSD*vec4(p+n*uTexelD*1.6,1.)).xyz*.5+.5;float in_=d.z<1.&&d.z>0.?smoothstep(.499,.47,max(abs(d.x-.5),abs(d.y-.5))):0.;if(in_>0.)e=soft(uShadowD,uShRD,d,uSoft.y,.00022,a);
  if(uCasc<.5||in_<1.){vec3 c=(uSM*vec4(p+n*uTexel*1.5,1.)).xyz*.5+.5;if(c.z<1.&&max(abs(c.x-.5),abs(c.y-.5))<.498)s=soft(uShadow,uShR,c,uSoft.x,.00026,a+1.3);s=uCasc>.5?mix(s,e,in_):min(s,mix(1.,e,in_));}else s=e;return s*cloudSh(p);}
vec3 env(vec3 r,float rough){return textureLod(uEnv,ball(r),rough*6.).rgb;}
float spread(vec2 p){return clamp((uBuild-2.5-length(p-vec2(-130.,-210.))*.0066)*.8,0.,1.);} // 첫 장면에서 옛 도성에서부터 번져 나가는 도시
vec4 sky(vec3 p,vec3 n){vec3 e=p+n*3.2;vec4 t=texture(uSky,vec3(e.xz/uSpan+.5,sqrt(clamp(e.y/280.,0.,1.))));if(uBuild<90.&&p.y<60.)t.xyz=mix(vec3(.5,.5,1.),t.xyz,spread(p.xz));return vec4(t.xy*2.-1.,t.z,1.);}
vec3 street(vec3 p,vec3 n){float g=max(p.y,0.);float l=2.+log2(1.+g*.35);vec2 u=(p.xz+n.xz*(6.+g*.4))/uSpan+.5;vec3 c=textureLod(uGlow,u,l).rgb*.65+textureLod(uGlow,u,l+2.).rgb*.6;return c*exp(-g/26.)*(n.y<-.2?1.5:1.)*smoothstep(-7.,-3.,p.y);}
// 가로등과 간판의 불빛
vec3 lampAt(vec3 p,out vec3 dir){vec3 u=vec3((p.xz-uVol.xy)/uVol.z+.5,pow(clamp(p.y/uVol.w,0.,1.),.625));vec2 b=min(u.xy,1.-u.xy);float in_=smoothstep(0.,.03,min(b.x,b.y))*smoothstep(1.,.9,u.z)*smoothstep(-9.,-6.,p.y);dir=vec3(0,1,0);if(in_<=0.)return vec3(0);vec3 A=texture(uVolA,u).rgb,B=texture(uVolB,u).xyz;dir=B/(lum(A)+1e-4);return A*in_;}
vec3 lamps(vec3 p,vec3 n){vec3 d,a=lampAt(p+n*uVol.z*.0026,d);return a*max(.30+.95*dot(n,d),0.)+street(p,n)*.55;}
vec3 boom(vec3 p,vec3 n){vec3 c=vec3(0);for(int i=0;i<4;i++){if(uBoom[i].w<=0.)continue;vec3 d=uBoom[i].xyz-p;float l=dot(d,d);c+=uBoomC[i]*uBoom[i].w*(max(dot(n,d)/sqrt(l),0.)*.85+.15)/(l+900.);}return c;}
vec3 fres(vec3 f0,float r,float nv){vec4 c0=vec4(-1.,-.0275,-.572,.022),c1=vec4(1.,.0425,1.04,-.04),q=r*c0+c1;float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;vec2 ab=vec2(-1.04,1.04)*a+q.zw;return f0*ab.x+ab.y;}
float ggx(vec3 N,vec3 V,vec3 L,float r){vec3 h=normalize(L-V);float nh=max(dot(N,h),0.),nl=max(dot(N,L),0.),nv=max(dot(N,-V),.05),a=max(r*r,.006),d=nh*nh*(a*a-1.)+1.,D=a*a/(PI*d*d),k=(r+1.)*(r+1.)*.125;return min(D*nl/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k)),30.);}
// 빗방울이 그리는 동그라미
vec2 rings(vec2 p){vec2 s=vec2(0);for(int i=0;i<2;i++){vec2 g=p*(i==0?.95:1.5)+float(i)*7.3,c=floor(g),f=fract(g)-.5;float h=hs(c+float(i)*19.),t=fract(uT*.95+h);vec2 d=f-(vec2(hs(c+3.),hs(c+5.))-.5)*.5;float l=length(d),r=t*.42;s+=d/max(l,.02)*sin((l-r)*70.)*smoothstep(.09,0.,abs(l-r))*(1.-t);}return s;}
`;
  S.LIT = LIT;

  /* ---- 겉면 ---- */
  const FACE = `
// 유리 너머의 방: 칸 안의 자리에서 시선을 뻗어 벽, 바닥, 천장 가운데 먼저 닿는 곳을 칠합니다
vec3 room(vec2 p,vec3 z,vec3 v,float id,float shop){v=normalize(v+vec3(1e-4,1e-4,0.));vec3 t=vec3(((v.x>0.?z.x:0.)-p.x)/v.x,((v.y>0.?z.y:0.)-p.y)/v.y,z.z/v.z);float m=min(t.x,min(t.y,t.z));vec3 h=vec3(p,0.)+v*m,c;float a=hs(vec2(id,3.1)),b=hs(vec2(id,7.7));vec3 wall=mix(vec3(.62,.56,.46),mix(vec3(.50,.58,.60),vec3(.66,.52,.42),b),a);
  if(m==t.y)c=v.y>0.?vec3(.80)+smoothstep(.75,.45,length(h.xz-z.xz*vec2(.5,.45)))*3.*(1.-shop)+shop*2.2*step(.5,fract(h.z*.8+.2)):mix(vec3(.30,.18,.10),vec3(.45,.40,.34),b);
  else if(m==t.z){c=wall;float s=hs(vec2(floor(h.x*mix(.9,2.6,shop)+id*9.),id));if(shop>.5){vec2 g=vec2(h.x*3.2,h.y*2.6);c=mix(vec3(.35,.30,.24),hue(hs(floor(g)+id*3.))*.5+.12,step(.12,fract(g.x))*step(.18,fract(g.y))*step(h.y,2.1));}else{c=mix(c,wall*vec3(.34,.27,.22),step(h.y,.5+1.5*s)*step(.35,s));c=mix(c,hue(b)*.35+.1,bx(h.x,.9,1.7,.02)*bx(h.y,1.35,1.95,.02)*step(.5,a));}}
  else c=wall*.82;
  vec3 d=h-z*vec3(.5,.8,.45);return c/(1.+.22*dot(d,d));}
vec3 bump(vec3 N,float h){vec3 x=dFdx(vP),y=dFdy(vP),a=cross(y,N),b=cross(N,x);float d=dot(x,a);vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b);return normalize(abs(d)*N-g);}
`;
  S.lit = HEAD + VAR('in') + `out vec4 o;` + LIT + FACE + `uniform sampler2D uMap,uText,uLeaf,uRef;uniform vec2 uRes;uniform int uPass;uniform float uPlane,uGrown,uHaze,uMirror,uDug;
void main(){vec3 N=normalize(vN),V=vP-uEye;float D=length(V);V/=D;int k=int(vM.x);vec3 b=vC,e=vec3(0);float rough=.9,metal=0.,ao=1.,sd=vM.y/255.,thin=0.,road=0.,snowK=1.,wetK=1.,glassy=0.;vec2 u=vU,fu=fwidth(u)+1e-5;float px=max(fu.x,fu.y);
  vec4 n1=texture(uNoise,vP.xz*.013+vP.y*.021),n2=texture(uNoise,vP.xz*.11+vP.yx*.07);
  if(k==19){vec4 t=texture(uLeaf,u);float lod=max(log2(px*512.),0.);if(t.a*(1.+lod*.28)<.45)discard;if(!gl_FrontFacing)N=N;b*=mix(.62,1.25,t.r);thin=1.;rough=.55;ao=.45+.55*smoothstep(-.7,.6,N.y);}
  else if(k==10){float den=vM.w<.5?1.:mix(1.,.30,uSe.w);if(den<.99&&hs(floor(gl_FragCoord.xy)+uFrame*1.7)>den+.25*(n2.b-.5))discard;vec4 n3=texture(uNoise,vP.xz*.31+vP.y*.27);N=normalize(N+(vec3(n3.r,n3.g,n3.b)-.5)*1.5);b*=(.45+1.1*n3.a)*(.7+.6*n2.a);ao=.42+.58*smoothstep(-.7,.6,N.y);thin=.6;rough=.8;}
  else if(k==1){ // 창이 뚫린 벽: 0 살림집, 1 상가, 2 아파트, 3 사무실
    int st=int(vM.z);bool shop=st==1&&u.y<3.1&&u.y>.12;vec2 c=st==0?vec2(3.3,3.1):st==1?vec2(3.6,3.1):st==2?vec2(3.55,2.85):vec2(3.,3.7);vec2 g=u/c,id=floor(g),f=fract(g),w=fu/c;vec4 r=st==0?vec4(.20,.80,.30,.80):st==1?(shop?vec4(.05,.95,.05,.86):vec4(.12,.88,.28,.84)):st==2?vec4(.05,.95,.17,.88):vec4(.14,.86,.20,.86);
    float far=smoothstep(.40,1.1,max(w.x,w.y)),h1=hs(id+sd*91.),h2=hs(id*1.7+sd*37.),h3=hs(id+floor(sd*255.)*3.7);if(st==0&&h1<.20)r.xy=vec2(.34,.66);bool no=st==0&&h2<.13||u.y<.12;
    vec3 T=normalize(cross(vec3(0,1,0),N)),v=vec3(dot(V,T),V.y,max(-dot(V,N),.06));float dep=st==2?.55:shop?.35:.20;vec2 q=f+v.xy/v.z*dep/c;
    float mk=no?0.:bp(f.x,r.x,r.y,w.x)*bp(f.y,r.z,r.w,w.y),in_=no?0.:bx(q.x,r.x,r.y,w.x)*bx(q.y,r.z,r.w,w.y);mk=mix(mk,(r.y-r.x)*(r.w-r.z)*(st==0?.8:1.),smoothstep(.8,1.6,max(w.x,w.y)));in_=mix(in_*mk,mk,far);float rev=mk-in_;
    // 벽: 벽돌, 때, 층 띠, 가스관, 실외기
    float near=1.-smoothstep(.02,.09,px),str=texture(uNoise,vec2(u.x*.23+sd*7.,u.y*.016)).a;b*=.80+.36*n2.a;b*=1.-.34*smoothstep(.46,.80,str);b*=1.-.22*smoothstep(3.5,0.,u.y);
    if(st==0){vec2 z=vec2(.24,.078),m=u/z;float ro=floor(m.y);m.x+=mod(ro,2.)*.5;float jn=max(bar(m.x,.04,.05),bar(m.y,.09,.10))*near;b*=mix(1.,.72+.56*hs(vec2(floor(m.x),ro)),near);b=mix(b,vec3(.36,.34,.31),jn*.55);}
    else if(st==1){vec2 m=u/vec2(.6,.3);b*=1.-.22*max(bar(m.x,.02,.03),bar(m.y,.03,.05))*(1.-smoothstep(.04,.16,px));}
    if(st==2){b*=1.-.30*bp(f.y,.90,1.,w.y);b*=mix(vec3(1.),vec3(.62,.52,.44),bx(u.y,-9.,8.55,fu.y))*mix(1.,.90,step(.5,fract(sd*7.))*bx(fract(u.y/42.),.72,1.,fu.y/42.));}else if(st!=1)b*=1.-.16*bx(f.y,.965,1.,w.y)*(1.-far);if(st==3)b*=1.-.12*bx(f.x,.0,.07,w.x);
    if(st<2&&far<.9&&uPass==0){float pq=fract(u.x/11.3+sd),pw=.0062,pf=fu.x/11.3;float pi_=bx(pq,.5,.5+pw,pf);b=mix(b,st==0?vec3(.62,.44,.06):vec3(.30),pi_);b*=1.-.5*bx(pq,.5+pw,.5+pw*2.2,pf);
      if(h1>.74&&!shop&&!no){vec2 a=f-vec2(r.y+.015,.05);vec2 z=vec2(.245,.20);float box=bx(a.x,0.,z.x,w.x)*bx(a.y,0.,z.y,w.y);float fan=length((a/z-vec2(.40,.5))*vec2(z.x*c.x/(z.y*c.y),1.));vec3 ac=vec3(.62,.62,.60)*(1.-.62*smoothstep(.42,.38,fan)*(.75+.25*step(.5,fract(fan*9.))));b=mix(b*(1.-.35*bx(a.x,-.02,z.x+.03,w.x)*bx(a.y,-.12,0.,w.y)),ac,box);mk*=1.-box;in_*=1.-box;rev*=1.-box;}}
    vec3 wallb=b;b=mix(b,wallb*vec3(.60,.58,.56),rev);
    // 유리와 창살과 방
    float nx=st==2?4.:shop?3.:2.,fr=st==2?.030:.040;vec2 s=(q-r.xz)/(r.yw-r.xz);vec2 sw=w/(r.yw-r.xz);float sash=max(1.-bp(s.x*nx,fr*nx*.5,1.-fr*nx*.5,sw.x*nx),max((1.-bx(s.y,.035,.965,sw.y))*(1.-smoothstep(.3,.8,sw.y)),st==2||shop?bar(s.y+.28,.02,.02)*step(.5,s.y)*(1.-smoothstep(.05,.2,sw.y)):0.))*(1.-far);
    float on=st==0||st==2?uOn.x:st==1?uOn.y:uOn.z;if(shop)on=max(on,uOn.y*1.35);float L=smoothstep(on*1.02,on*1.02-.05,h3)*uLamp;L=mix(L,on*uLamp*.92,far);vec3 warm=mix(vec3(1.,.50,.19),vec3(1.,.77,.50),h2);if(st==3)warm=mix(warm,vec3(.86,.93,1.),.6);if(h1>.90)warm=vec3(.62,.78,1.);
    vec3 in3=vec3(.36,.30,.24);if(far<.97){vec2 p=vec2(q.x*c.x,q.y*c.y);in3=room(p,vec3(c.x,c.y,st==3?7.:shop?5.:4.),v,h3+sd,shop?1.:0.);float cu=hs(id*3.1+sd);if(!shop&&cu>.42){float side=cu>.8?1.:smoothstep(.02,-.02,abs(s.x-.5)*-1.+mix(.18,.42,fract(cu*9.)));vec3 cl=mix(vec3(.72,.66,.56),hue(fract(cu*31.))*.35+.3,.25)*(.72+.28*sin(s.x*c.x*26.+cu*40.));in3=mix(in3,cl*.55,side*.92);}in3=mix(in3,vec3(.36,.30,.24),far);}
    float F=.045+.75*pow(1.-max(dot(-V,N),0.),4.);e=warm*in3*L*in_*(1.-sash)*(shop?3.4:2.3);b=mix(b,in3*.10*(1.-L),in_*(1.-sash));b=mix(b,mix(vec3(.80),vec3(.22,.20,.19),step(st==2?.98:.55,sd)),in_*sash);b=mix(b,b*.55,in_*far);glassy=in_*(1.-sash);rough=mix(rough,.06,glassy);N=normalize(N+(vec3(h1,h2,h3)-.5)*.018*glassy*(1.-far));wetK=1.-glassy;}
  else if(k==2){ // 유리 벽
    int st=int(vM.z);vec2 c=st==0?vec2(1.6,4.):st==1?vec2(3.2,4.):vec2(2.2,3.6);vec2 g=u/c,id=floor(g),f=fract(g),w=fu/c;float far=smoothstep(.4,1.2,max(w.x*.5,w.y));float mu=max(1.-bp(f.x,.03,.97,w.x),st==1?1.-bp(f.y,.02,.98,w.y):0.),sp=1.-bp(f.y,.0,.80,w.y);mu=mix(mu,.09,far);sp=mix(sp,.2,far);
    vec3 T=normalize(cross(vec3(0,1,0),N)),v=vec3(dot(V,T),V.y,max(-dot(V,N),.06)),tint=b;float h1=hs(id+sd*331.),fl=hs(vec2(id.y,sd*9.)),L=smoothstep(uOn.z*1.05,uOn.z*1.05-.05,mix(h1,hs(vec2(floor(id.x/5.),id.y)+sd*17.),.65))*uLamp;L=mix(L,uOn.z*uLamp*.62,far);
    vec3 in3=vec3(.42);if(far<.97&&uPass==0){vec2 bay=vec2(floor(g.x/3.),id.y);vec2 p=vec2((g.x-bay.x*3.)*c.x,f.y*c.y);in3=mix(room(p,vec3(c.x*3.,c.y,8.),v,hs(bay+sd),0.),in3,far);}
    vec3 wm=mix(vec3(1.,.74,.45),vec3(.80,.91,1.),step(.42,fl));if(st==2)wm=vec3(1.1,.80,.46);e=wm*in3*L*(1.-sp)*(1.-mu)*1.9;b=mix(tint*.05,tint*.30,sp);b=mix(b,tint*.7+.04,mu*.8);float ti=(h1-.5)*.030*(1.-far);N=normalize(N+vec3(ti,ti*.5,-ti));glassy=(1.-mu*.8);rough=mix(.30,.035,glassy);metal=.0;wetK=0.;}
  else if(k==3){ // 평평한 옥상: 난간, 방수 칠, 얼룩
    vec2 h=vM.zw*.25,q=h-abs(u);float ed=min(q.x,q.y),w=max(fu.x,fu.y);float p=1.-smoothstep(.34,.34+w,ed);b*=.66+.62*n2.a;b=mix(b,b*vec3(.50,.52,.50),smoothstep(.42,.75,n1.g)*.65);float seam=bar(u.x/2.6,.008,fu.x/2.6)*(1.-smoothstep(.05,.2,px));b*=1.-.25*seam;b=mix(b,vec3(.40,.39,.37)*(.8+.3*n2.b),p*.9);ao*=mix(.55+.45*smoothstep(.2,2.4,ed),1.,p);rough=.75;}
  else if(k==4){ // 땅
    vec2 m=vP.xz/uSpan+.5;vec4 t=texture(uMap,m);b=t.rgb*t.rgb;road=t.a;float hi=smoothstep(6.,13.,vP.y);
    vec3 gr=mix(vec3(.052,.078,.020),vec3(.120,.110,.040),n1.r);gr=gr*(uSe.y*vec3(.72,1.10,.70)+uSe.x*vec3(1.25,1.45,.95)+uSe.z)+vec3(.170,.128,.072)*uSe.w*(.6+.6*n1.r);
    vec4 r1=texture(uNoise,vec2(vP.x+vP.z,vP.y*1.6)*.021),r2=texture(uNoise,vec2(vP.x-vP.z,vP.y*.6)*.071);float cr=smoothstep(.40,.52,r1.a)*.75+.25;vec3 rk=mix(vec3(.34,.32,.29),vec3(.46,.43,.39),r2.b)*(.42+.85*r2.a)*cr;float rx=smoothstep(.80,.56,N.y+n1.a*.18-.09);vec3 so=mix(gr*(.62+.75*n2.r),rk,rx);
    if(vM.z<.5&&vM.w<.5){b=mix(b,so,hi);N=mix(N,bump(N,(r1.a*3.+r2.a*1.2)*rx),hi*.8);road*=1.-hi;}
    vec3 grass=vec3(uSe.x*.9+uSe.y*.72+uSe.z+uSe.w*1.25,uSe.x*1.15+uSe.y*1.05+uSe.z+uSe.w*.86,uSe.x*.8+uSe.y*.7+uSe.z+uSe.w*.78);float green=smoothstep(.0,.035,b.g-max(b.r,b.b));b*=mix(vec3(1.),grass,green*(1.-hi));
    vec4 n4=texture(uNoise,vP.xz*.9);b*=mix(1.,.72+.56*n4.a,(1.-smoothstep(.1,.5,D*.004)));b*=.80+.40*n2.b;
    if(vM.w>.5){road=1.;b=vec3(.050,.052,.055)*(.72+.56*n2.a);float ln=bar(u.x/3.4,.022,fu.x/3.4)*step(.45,fract(u.y/8.));b=mix(b,vec3(.55),ln*.75*(1.-smoothstep(1.,3.,fu.y)));}
    if(uBuild<90.&&vM.w<.5){float w=smoothstep(0.,1.,(uBuild-2.5-length(vP.xz-vec2(-130.,-210.))*.0066)*.8+(n1.a-.5)*.5);vec4 n7=texture(uNoise,vP.zx*.0031+.2);vec2 fg=(mat2(.93,.37,-.37,.93)*vP.xz+(n7.rg-.5)*46.)/vec2(37.,24.),fi=floor(fg),fd=abs(fract(fg)-.5);float fh=hs(fi+7.);vec3 fl=gr*mix(.74,1.42,fh)*mix(vec3(1.),vec3(1.22,.98,.62),step(.55,fract(fh*7.)))*(.86+.28*texture(uNoise,vP.xz*.0137).a);fl*=1.-.42*smoothstep(.5-px*.03-.03,.5-.012,max(fd.x,fd.y));fl=mix(gr*(.62+.75*n1.a),fl,smoothstep(.36,.52,n7.b));b=mix(fl*1.12,b,max(w,hi));road*=w;} // 첫 장면: 들판 위로 옛 도성에서부터 길이 번져 나갑니다
    b=mix(b,b*.72,road*smoothstep(.45,.7,n1.a)*.6);rough=mix(.95,.86,road);if(vP.y<-1.)b=mix(b,vec3(.10,.095,.075),smoothstep(-1.,-3.,vP.y));}
  else if(k==5){ // 원판 옆면: 아스팔트 밑의 흙, 붉은 점토, 모래와 자갈, 금이 간 바위
    if(vM.z>.5&&acos(clamp(dot(normalize(vP.xz),normalize(uEye.xz)),-1.,1.))<(uBuild-uDug)*1.9+(n1.a-.5)*.02)discard;
    vec4 s=texture(uNoise,vec2(vU.x*.0131,vP.y*.041)),s2=texture(uNoise,vec2(vU.x*.0047+.37,vP.y*.023+.61)),s3=texture(uNoise,vec2(vU.x*.0831,vP.y*.097)),s4=texture(uNoise,vec2(vU.x*.0307-vP.y*.02,vP.y*.063+vU.x*.007));float d=-vP.y+(s2.r-.5)*9.+(s.r-.5)*3.;
    vec3 soil=vec3(.115,.078,.050),clay=vec3(.225,.118,.070),sand=vec3(.330,.245,.155),rock=vec3(.150,.142,.135);b=mix(soil,clay,smoothstep(4.,5.2,d));b=mix(b,sand,smoothstep(12.,12.8,d)*smoothstep(17.5,16.5,d+s4.g*2.));b=mix(b,rock,smoothstep(19.,20.5,d));b*=.50+1.0*s.a;b*=.80+.40*s3.a*(1.-smoothstep(.25,1.4,px));
    float pb=0.;for(int i=0;i<2;i++){vec2 g=vec2(vU.x+float(i)*1.7,vP.y+float(i)*.9)/(i==0?2.7:1.3),c=floor(g);float h=hs(c+float(i)*31.);if(h<(i==0?.17:.24)){vec2 e=(fract(g)-.5-vec2(hs(c+3.)-.5,hs(c+5.)-.5)*.5)*vec2(1.,1.35);float r=.13+.17*hs(c+9.);pb=max(pb,smoothstep(r,r-.07-px*.3,length(e)));}}pb*=smoothstep(.36,.60,s4.b)*(1.-smoothstep(.4,1.6,px));b=mix(b,vec3(.30,.27,.24)*(.6+.7*s3.a),pb*.8);float ck=smoothstep(.030,.0,abs(s4.r-.5))*smoothstep(19.5,22.,d);b*=1.-.6*ck;b=mix(b,vec3(.055),smoothstep(-2.2,-1.2,vP.y)*step(vP.y,1.4)*.85);b=mix(b,b*vec3(1.35,1.2,1.),smoothstep(.5,.6,fract(d*.31+s.g))*.25);
    N=bump(N,(s.a*1.4+pb*.6-ck*.6)*(1.-smoothstep(.8,3.,px)));snowK=0.;wetK=.3;}
  else if(k==6){ // 기와: 수키와와 암키와의 골
    float c=fract(u.x/.60),w=fu.x/.60,far=smoothstep(.35,1.1,w),x=(c-.5)*2.,rg=smoothstep(.60,.30,abs(x));vec3 T=normalize(cross(vec3(0,1,0),N)+1e-5);float tl=abs(x)<.52?x*1.25:-sign(x)*(1.-abs(x))*1.5;N=normalize(N+T*tl*(1.-far)*.85);float row=fract(u.y/.34+floor(u.x/.60)*.03);b*=mix(.50+.80*rg,.95,far)*(.72+.56*n2.a)*(1.-.35*smoothstep(.80,1.,row)*(1.-smoothstep(.3,1.,fu.y/.34)));b*=.85+.3*hs(floor(vec2(u.x/.60,u.y/.34))+sd);ao*=mix(.55+.45*rg,.9,far);rough=.46;snowK=mix(1.,.55+.6*(1.-rg),1.-far);}
  else if(k==7){ // 불빛: a 는 세기, b 가 0 이면 밤에만, 1 은 깜빡임, 2 는 늘, 3 은 빛깔이 흐름, 4 는 신호등(life.js 와 같은 차례)
    float a=vM.z/25.;int m=int(vM.w);float on=m==0?uLamp:m==1?uLamp*(.35+.65*smoothstep(.2,.9,sin(uT*2.1+sd*30.))):m==2?1.:uLamp;if(m==4){float p=mod(uT+20.+mod(vM.y,128.),34.),g=vM.y>127.5?step(18.5,p)*step(p,31.):step(p,14.);on=b.r>b.g?1.-g:g;}if(m==3)b=mix(vec3(.25,.55,1.),vec3(1.,.35,.75),.5+.5*sin(uT*.35+sd*20.+vP.y*.02));e=b*a*on*1.5;b*=.6;snowK=.3;}
  else if(k==8){ // 간판
    vec2 cell=vec2(mod(vM.z,8.),floor(vM.z/8.)),t=(cell+clamp(u,.01,.99))/vec2(8.,12.);float a=texture(uText,t).r;vec3 c=b;if(vM.w>.5){if(a<.5)discard;}
    else{float neon=step(.45,sd),br=.80+.20*step(.10,fract(sin(floor(uT*1.7)+sd*90.)*43.));float wh=step(.7,min(c.r,min(c.g,c.b)));float gl=textureLod(uText,t,2.6).r*.6+textureLod(uText,t,4.).r*.55;float fr=1.-bx(u.x,.015,.985,fu.x)*bx(u.y,.03,.97,fu.y);
      vec3 bd=neon>.5?vec3(.025,.024,.028)*(.7+.6*n2.a):c*.58,tx=mix(vec3(.92),vec3(.34,.03,.02),wh);b=mix(bd,neon>.5?c*.7:tx,a);b=mix(b,vec3(.16,.16,.17),fr);vec3 on=neon>.5?mix(c,vec3(1.),.35)*a*3.4+c*gl*.55:mix(c*.62*(.75+.5*smoothstep(1.,.4,abs(u.y-.5)*2.)),tx*1.05,a);e=on*br*(1.-fr)*uLamp*uOn.y*1.35;rough=.35;}snowK=.0;}
  else if(k==9){float r=texture(uNoise,vP.xy*.06+vP.z*.03).a;b*=.5+r;}
  else if(k==11){rough=.16;metal=.0;b*=.72;glassy=.6;}
  else if(k==12){ // 단청
    if(sd>.4&&sd<.6){float a=(abs(N.x)>.5?vP.z:vP.x),x=fract(a/1.15),y=fract(vP.y/.55),far=smoothstep(.3,.9,fwidth(vP.x)+fwidth(vP.z));vec3 c=x<.5?vec3(.040,.235,.170):vec3(.055,.125,.32);float ci=length(vec2((x-.25-.5*step(.5,x))*1.15,(y-.45)*.55));c=mix(c,vec3(.70,.16,.07),smoothstep(.20,.17,ci));c=mix(c,vec3(.78,.62,.30),smoothstep(.11,.09,ci));c=mix(c,vec3(.62,.10,.06),step(abs(x-.5),.05)+step(.93,x));c=mix(c,vec3(.80,.70,.48),step(.84,y)*.8);b=mix(c,vec3(.10,.17,.135),far);}
    else if(sd>.6){float x=fract((abs(N.x)>.5?vP.z:vP.x)/1.5),y=u.y;float mu=max(bar(x*4.,.10,fwidth(x)*4.),bar(y*2.4,.10,fwidth(y)*2.4));b=mix(vec3(.42,.34,.23),vec3(.15,.040,.028),clamp(mu+step(y,.9),0.,1.));e=vec3(1.,.60,.27)*uLamp*.55*(1.-mu)*step(.9,y);}b*=.80+.4*n2.a;rough=.7;}
  else if(k==13){ // 다듬은 돌
    vec2 q=abs(N.y)>.7?vP.xz:vec2(abs(N.x)>abs(N.z)?vP.z:vP.x,vP.y);vec2 z=abs(N.y)>.7?vec2(1.5,1.05):vec2(1.7,.8);float ro=floor(q.y/z.y);vec2 g=vec2(q.x/z.x+hs(vec2(ro,3.))*.7,q.y/z.y),fw=fwidth(g);float fa=1.-smoothstep(.12,.6,max(fw.x,fw.y)),j=max(bar(g.x,.018,fw.x),bar(g.y,.026,fw.y))*fa;vec4 n4=texture(uNoise,q*.6);b*=mix(1.,.72+.50*hs(floor(g)+7.),fa)*(.74+.5*n4.a);b*=1.-.55*j;b=mix(b,b*vec3(.55,.57,.50),smoothstep(.55,.8,n1.a)*.5);N=bump(N,(n4.a*.06-j*.05)*fa);rough=.82;}
  else if(k==14){b*=.80+.4*n2.a;thin=.7;e=b*uLamp*uOn.y*(.18+.5*smoothstep(3.6,0.,abs(u.y-2.)))*vec3(1.2,.95,.7);rough=.7;}
  else if(k==15){vec2 g=u*vec2(64.,44.);vec3 c=.5+.5*cos(6.283*(vec3(.0,.33,.67)+u.x*.5+sin(u.y*4.+uT*.4)*.25+uT*.05+sd));float r=smoothstep(.34,.30,length(u-vec2(.5+.28*sin(uT*.5),.5+.18*cos(uT*.37))));c=mix(c,vec3(1.,.95,.85)-c*.7,r);float dt=smoothstep(.5,.3,length(fract(g)-.5));b=vec3(.02);e=c*c*mix(.9,2.6,uLamp)*mix(1.,dt*1.8,1.-smoothstep(.2,.8,fwidth(g.x)));rough=.2;}
  else if(k==16){vec3 grass=vec3(uSe.x*.95+uSe.y*.70+uSe.z+uSe.w*1.35,uSe.x*1.2+uSe.y*1.05+uSe.z+uSe.w*.92,uSe.x*.8+uSe.y*.7+uSe.z+uSe.w*.85);vec2 gq=mat2(.8,.6,-.6,.8)*vP.xz;vec4 n4=mix(texture(uNoise,gq*1.31),vec4(.5),smoothstep(.006,.045,px)),n6=mix(texture(uNoise,gq.yx*.23+.3),vec4(.5),smoothstep(.06,.4,px)),n5=texture(uNoise,vP.xz*.0171);b*=grass*(.30+.44*n2.a+.40*n4.a+.45*n6.a)*(.70+.6*n5.r);b=mix(b,b*vec3(1.35,1.15,.75),smoothstep(.5,.75,n5.b*.6+n6.g*.4)*.6);thin=.25;N=normalize(N+vec3(n4.r-.5,0.,n4.g-.5)*.5);}
  else if(k==17){float d=clamp((-3.-vP.y)/9.,0.,1.);b=mix(vec3(.045,.26,.29),vec3(.01,.070,.10),d);e=b*(uUp*.30+uSunC*.05)*(1.-d*.5)+vec3(.02,.09,.11)*uLamp*.3;rough=.05;b*=.7;snowK=0.;}
  else if(k==18){float r=texture(uNoise,vec2(vU.x*.004,vP.y*.22+vU.x*.0007)).a,g=fract(r*9.+vP.y*.5);b*=.45+.85*r+.22*g;rough=.24;glassy=.35;snowK=0.;wetK=0.;}
  else if(k==20){ // 살과 머리카락과 옷
    b*=.82+.36*n2.a;thin=.15;rough=.8;}
  else b*=.80+.4*n2.a;
  if(k==4||k==16||k==13)road=max(road,k==13?.35:k==16?0.:road);

  vec4 S4=sky(vP,N);float vis=mix(1.,S4.z*sqrt(S4.z),uGrown),open=smoothstep(.12,.45,S4.z);
  // 젖음과 눈
  float wet=uWx.x*wetK*mix(.35,1.,smoothstep(.0,.8,N.y))*mix(.4,1.,open),pud=0.;vec3 Nw=N;
  if(wet>.01){b*=mix(1.,.52,wet*(k==2||k==7||k==8?0.:1.));rough=mix(rough,min(rough,.34),wet);if(N.y>.93&&(k==4||k==13||k==0)){pud=smoothstep(.50,.62,n1.a*.55+n2.r*.45+road*.10)*wet;rough=mix(rough,.03,pud);Nw=normalize(mix(N+(vec3(n2.r,0.,n2.g)-vec3(.5,0.,.5))*.10,vec3(0,1,0),pud));if(uWx.z>.02&&px<.12&&uPass==0){vec2 g=rings(vP.xz)*uWx.z*(1.-smoothstep(.03,.12,px));Nw=normalize(Nw+vec3(g.x,0.,g.y)*.16);}N=Nw;}}
  float cov=0.;if(uWx.y>.005&&snowK>0.){float up=N.y+(n2.b-.5)*.45,lim=mix(.95,.42,uWx.y);cov=smoothstep(lim,lim+.18,up)*smoothstep(.10,.34,S4.z+(thin>0.?.3:0.))*snowK*smoothstep(0.,.25,uWx.y);if(k==4||k==13){float tr=road*mix(1.,.55,uWx.w*.6)*smoothstep(1.05,.35,n1.a*.8+n2.a*.5);cov*=1.-tr*.88;}if(k==10||k==19)cov*=.72;vec3 sn=vec3(.80,.84,.90)*(.90+.14*n2.a);b=mix(b,sn,cov);rough=mix(rough,.75,cov);glassy*=1.-cov;e*=1.-cov*.8;thin*=1.-cov;pud*=1.-cov;metal*=1.-cov;}

  vec3 bent=normalize(vec3(S4.x,.8,S4.y)+N*.3);vec3 amb=mix(uDn,uUp,dot(N,bent)*.5+.5)*vis*ao;amb+=uSunC*max(uSunD.y,0.)*vec3(.085,.075,.062)*(.55-.45*N.y)*vis;
  float sh=shadow(vP,normalize(vN)),nl=dot(N,uSunD);vec3 sun=uSunC*sh*max(nl,0.);if(thin>0.){sun=uSunC*sh*(max(nl,0.)*.75+max(.35+.65*nl,0.)*.25*thin);sun+=uSunC*sh*max(-nl,0.)*thin*.42*(.6+.8*pow(max(dot(V,uSunD),0.),4.))*vec3(1.15,1.1,.55);}
  vec3 lp=lamps(vP,N)*uLamp,df=b*(1.-metal),c=df*(amb+sun+lp*1.15*mix(1.,.42,cov)+boom(vP,N));if(cov>.0)c+=df*cov*amb*.15;
  vec3 R=reflect(V,N);float nv=max(dot(N,-V),.001);vec3 F=fres(mix(vec3(.04),b,metal),rough,nv);if(glassy>0.)F=mix(F,vec3(.06+.94*pow(1.-nv,5.))+.05,glassy*(k==2?1.:.6));
  if(R.y<0.&&k!=5)R.y=abs(R.y)*.3;vec3 rf=env(R,rough)*mix(.18,1.,mix(1.,S4.z,.85));if(uLamp>.01){vec3 d,a=lampAt(vP+R*5.,d);rf+=a*uLamp*.55*(1.-rough*.6);}
  // 젖은 땅은 물웅덩이처럼 거울이 됩니다
  if(uPass==0&&uMirror>.5&&wet>.02&&N.y>.8&&abs(vP.y-uPlane)<2.2&&cov<.9){vec2 q=gl_FragCoord.xy/uRes+N.xz*min(26./D,.22);float st=mix(.16,.012,pud)*min(30./D,1.);vec4 m=vec4(0);float j=jit();for(int i=0;i<6;i++)m+=textureLod(uRef,q+vec2((fract(j*7.+float(i)*.618)-.5)*st*.22,((float(i)+j)/6.-.42)*st),mix(2.6,.4,pud));m/=6.;vec3 pr=rf*(1.-m.a)+m.rgb;rf=mix(rf,pr,smoothstep(.02,.3,wet)*(1.-cov));F=max(F,vec3(mix(.05,.10,pud)+.8*pow(1.-nv,4.)*wet));}
  vec3 sp=rf*F*ao;c+=sp;if(uSunD.y>0.)c+=uSunC*sh*ggx(N,V,uSunD,max(rough,.10))*F*1.4*PI;if(cov>.3&&D<140.){float g=hs(floor(vP.xz*42.)+floor(vP.y*42.));c+=uSunC*sh*step(.9965,g)*cov*1.6*smoothstep(140.,20.,D);}
  c+=e;float ar=lum(df*(amb+lp*.7)+sp*.5)/max(lum(c),1e-4);
  if(uHaze>0.)c=mix(c,uHor,1.-exp(-D*uHaze));o=vec4(min(c,vec3(60.)),uPass==1?1.:sat(ar));}`;
  return S;
})();
