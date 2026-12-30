// 알갱이 렌더러. 구 하나를 사각형 한 장으로 그리고, 픽셀마다 구의 표면을 계산합니다.
// 테마(skin)마다 같은 알갱이를 다르게 그립니다. bead 와 night 는 구슬, block 은 정육면체, liquid 와 mercury 는 하나로 이어진 액체, neon 은 빛입니다.
// 그림자는 빛 쪽에서 한 번 더 그린 깊이로 만듭니다. 외부 라이브러리는 쓰지 않습니다.
const CAMERA = 26;   // 카메라 거리
const HALF = 5;      // z=0 에서 화면 높이의 절반
const STRIDE = 7;    // 위치 3, 반지름 1, 색 3

function createRenderer(canvas, count, shadowSize) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
  if (!gl) return null;

  const COMMON = `#version 300 es
  precision highp float; precision highp sampler2DShadow;
  const float D=${CAMERA}.0, H=${HALF}.0;
  const vec3 L=vec3(-.2542,.4661,.8474);
  const vec3 U=vec3(.9578,0.,.2873), V=vec3(.1339,.8847,-.4464);
  uniform float uAspect,uExtent;
  vec4 project(vec3 p){ float w=D-p.z; return vec4(p.x*D/(H*uAspect),p.y*D/H,0.,w); }
  `;
  const BEAD_IN = `
  layout(location=0) in vec2 aQ; layout(location=1) in vec4 aP; layout(location=2) in vec3 aC;
  uniform mat3 uRot; uniform vec3 uCenter; uniform float uScale;
  out vec2 vQ; flat out vec3 vO; flat out float vR; flat out vec3 vC;`;
  const SHADOW = `
  uniform sampler2DShadow uMap; uniform float uTexel;
  float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
  float shadow(vec3 P,float radius,int taps){
    vec3 s=vec3(dot(P,U)/uExtent,dot(P,V)/uExtent,-dot(P,L)/30.)*.5+.5;
    float a=ign(gl_FragCoord.xy)*6.2831853,sum=0.;
    for(int i=0;i<taps;i++){
      float r=sqrt((float(i)+.5)/float(taps)),t=a+float(i)*2.3999632;
      sum+=texture(uMap,vec3(s.xy+vec2(cos(t),sin(t))*r*radius/uExtent*.5,s.z-.0012));
    }
    return sum/float(taps);
  }
  vec3 encode(vec3 c){ return pow(clamp(c,0.,1.),vec3(1./2.2)); }`;
  // 벽: 알갱이를 지나온 빛이 색을 띤 채 번집니다. 가까이 번진 것(uSoft)과 넓게 번진 것(uWide)을 겹칩니다.
  const WALL = `
  uniform sampler2D uSoft,uWide; uniform float uTint;
  vec3 dye(vec4 a){ vec3 c=a.rgb/max(a.a,1e-3); c*=c; return mix(vec3(1.),pow(c/max(max(c.r,max(c.g,c.b)),.03),vec3(.62)),uTint); }
  vec3 wallAt(vec3 P,vec3 bg){
    vec2 s=vec2(dot(P,U),dot(P,V))/uExtent*.5+.5; vec4 a=texture(uSoft,s),b=texture(uWide,s);
    vec3 w=bg*(1.02-.0005*dot(P.xy-vec2(-4.,5.),P.xy-vec2(-4.,5.)));      // 왼쪽 위에서 드는 빛
    float lum=dot(bg,vec3(.2126,.7152,.0722));
    w*=mix(vec3(1.),dye(b)*.94,b.a*.5)*mix(vec3(1.),dye(a)*.80,a.a*.94);
    return w+(dye(a)*a.a*a.a*.055+dye(b)*b.a*.03)*uTint*mix(1.5,1.,min(lum*3.,1.));
  }`;

  const SPLAT_IN = BEAD_IN + ` uniform float uGrow;`;
  const beadProgram = link(COMMON + BEAD_IN + `
  void main(){
    vec3 c=uCenter+uScale*(uRot*aP.xyz); float r=aP.w*uScale;
    vQ=aQ*1.04; vO=c; vR=r; vC=aC;
    gl_Position=r<.0015?vec4(2.,2.,2.,1.):project(c+vec3(vQ*r,0.));
  }`, COMMON + SHADOW + `
  in vec2 vQ; flat in vec3 vO; flat in float vR; flat in vec3 vC;
  uniform vec3 uBg; uniform mat3 uRot; out vec4 o;
  void main(){
    float d=length(vQ),w=fwidth(d),a=clamp((1.-d)/w+.5,0.,1.);
    if(a<=0.) discard;
    vec2 q=vQ*min(1.,.995/max(d,1e-4)*step(.995,d)+step(d,.995));
    float nz=sqrt(max(0.,1.-dot(q,q)));
    vec3 n=vec3(q,nz),P=vO+n*vR;
    gl_FragDepth=.5-P.z/32.;
    float sh=shadow(P+n*.03,.09,8);
    float nl=dot(n,L),dif=max(nl,0.)*sh;
    vec3 sky=mix(vec3(1.),uBg,.25),ground=uBg*.55+.06;
    vec3 col=vC*(mix(ground,sky,n.y*.5+.5)*.50*mix(.52,1.,smoothstep(.05,.62,nz))+dif*.90);
    col+=vC*vC*smoothstep(-.75,.5,nl)*(.10+.14*sh);                       // 속을 지나 나온 빛
    vec3 r=vec3(2.*nz*q,2.*nz*nz-1.); float fr=.05+.95*pow(1.-nz,5.);
    float box=smoothstep(.905,.95,dot(r,L)),strip=smoothstep(.17,.05,abs(r.x-.62))*smoothstep(-.5,.35,r.y);
    float pass=dot(vO.xy,vec2(.80,.60))-uRot[2].x*22.-uRot[2].y*9.; pass=exp(-pass*pass*.16);   // 기울이면 글자 위를 지나가는 조명
    col+=box*(.42+.30*pass)*sh+strip*(.05+.16*pass)*mix(.4,1.,sh)+vC*pass*.10*sh;
    col+=fr*mix(uBg*.25,mix(uBg,vec3(1.),.45),smoothstep(-.5,.7,r.y))*.42;
    o=vec4(encode(col),a);
  }`);

  const depthProgram = link(COMMON + BEAD_IN + `
  void main(){
    vec3 c=uCenter+uScale*(uRot*aP.xyz); float r=aP.w*uScale;
    vQ=aQ; vO=c; vR=r; vC=aC;
    gl_Position=r<.0015?vec4(2.,2.,2.,1.):vec4((vec2(dot(c,U),dot(c,V))+aQ*r)/uExtent,0.,1.);
  }`, COMMON + `
  in vec2 vQ; flat in vec3 vO; flat in float vR; flat in vec3 vC;
  void main(){
    float d=dot(vQ,vQ); if(d>1.) discard;
    gl_FragDepth=.5-(dot(vO,L)+sqrt(1.-d)*vR)/60.;
  }`);

  const FULL = COMMON + `
  layout(location=0) in vec2 aQ; out vec2 vQ;
  void main(){ vQ=aQ; gl_Position=vec4(aQ,0.,1.); }`;
  const wallProgram = link(FULL, COMMON + SHADOW + WALL + `
  in vec2 vQ; uniform vec3 uBg; out vec4 o;
  void main(){
    vec3 P=vec3(vQ*vec2(H*uAspect,H)*(D+3.4)/D,-3.4);
    gl_FragDepth=.9999;
    o=vec4(encode(wallAt(P,uBg))+(ign(gl_FragCoord.xy)-.5)/255.,1.);
  }`);
  // 벽 그림자: 빛 쪽에서 본 알갱이의 색을 작게 그려 두 번 문지릅니다. 픽셀마다 흩어 재던 때의 줄무늬가 없습니다.
  const tintProgram = link(COMMON + BEAD_IN + `
  void main(){
    vec3 c=uCenter+uScale*(uRot*aP.xyz); float r=aP.w*uScale;
    vQ=aQ; vO=c; vR=r; vC=aC;
    gl_Position=r<.0015?vec4(2.,2.,2.,1.):vec4((vec2(dot(c,U),dot(c,V))+aQ*r*1.08)/uExtent,-dot(c,L)/60.,1.);
  }`, COMMON + `
  in vec2 vQ; flat in vec3 vO; flat in float vR; flat in vec3 vC; out vec4 o;
  void main(){ if(dot(vQ,vQ)>1.) discard; o=vec4(sqrt(vC),1.); }`);
  const softProgram = link(FULL, COMMON + `
  in vec2 vQ; uniform sampler2D uA; uniform vec2 uStep; uniform float uRoot; out vec4 o;
  void main(){
    vec4 s=vec4(0.); float sum=0.;
    for(int i=-7;i<=7;i++){ float x=float(i)/3.,w=exp(-.5*x*x); vec4 t=texture(uA,vQ*.5+.5+uStep*x,.6); s+=vec4(mix(t.rgb,t.rgb*t.rgb,uRoot),t.a)*w; sum+=w; }
    o=s/sum;
  }`);

  /* 블록: 시선과 정육면체가 만나는 자리를 계산합니다. 모서리는 면의 방향을 섞어 둥글게 보입니다. */
  const BOX = `
  uniform mat3 uRot;
  // o 에서 d 로 가는 선이 한 변의 절반이 b 인 상자에 닿는 거리. 빗나가면 x>y
  vec2 slab(vec3 o,vec3 d,float b){ d+=(1.-step(1e-5,abs(d)))*1e-5; vec3 k=abs(b/d),m=-o/d,n=m-k,f=m+k; return vec2(max(max(n.x,n.y),n.z),min(min(f.x,f.y),f.z)); }`;
  const makeBlock = () => ({
    solid: link(COMMON + BEAD_IN + `
    void main(){
      vec3 c=uCenter+uScale*(uRot*aP.xyz); float r=aP.w*uScale;
      vQ=aQ*1.6*r; vO=c; vR=r*.86; vC=aC;
      gl_Position=r<.0015?vec4(2.,2.,2.,1.):project(c+vec3(vQ,0.));
    }`, COMMON + SHADOW + BOX + `
    in vec2 vQ; flat in vec3 vO; flat in float vR; flat in vec3 vC;
    uniform vec3 uBg; out vec4 o;
    void main(){
      vec3 at=vec3(vQ,0.),d=normalize(vO+at-vec3(0.,0.,D));
      vec3 lo=at*uRot,ld=d*uRot; // 눈이 아니라 상자 옆에서 재야 소수점이 모자라 지직거리지 않습니다
      vec2 t=slab(lo,ld,vR); float gap=t.y-t.x,a=clamp(gap/fwidth(gap)+.5,0.,1.);
      if(gap<=0.||a<=0.) discard;
      vec3 p=(lo+ld*t.x)/vR,P=vO+at+d*t.x;
      vec3 n=uRot*normalize(sign(p)*pow(min(abs(p),1.),vec3(18.)));
      gl_FragDepth=.5-P.z/32.;
      float sh=shadow(P+n*.035,.09,8),dif=max(dot(n,L),0.)*sh;
      vec3 sky=mix(vec3(1.),uBg,.25),ground=uBg*.55+.06;
      vec3 col=vC*(mix(ground,sky,n.y*.5+.5)*.5+dif*.9);
      vec3 h=normalize(L-d); col+=pow(max(dot(n,h),0.),40.)*.16*sh;
      o=vec4(encode(col),a);
    }`),
    depth: link(COMMON + BEAD_IN + `
    void main(){
      vec3 c=uCenter+uScale*(uRot*aP.xyz); float r=aP.w*uScale;
      vQ=aQ*1.5*r; vO=c; vR=r*.86; vC=aC;
      gl_Position=r<.0015?vec4(2.,2.,2.,1.):vec4((vec2(dot(c,U),dot(c,V))+vQ)/uExtent,0.,1.);
    }`, COMMON + BOX + `
    in vec2 vQ; flat in vec3 vO; flat in float vR; flat in vec3 vC;
    void main(){
      vec3 q=U*vQ.x+V*vQ.y+L*4.; vec2 t=slab(q*uRot,-L*uRot,vR); if(t.x>t.y) discard;
      gl_FragDepth=.5-(dot(vO,L)+4.-t.x)/60.;
    }`),
  });

  /* 액체: 알갱이마다 넓게 번지는 무게를 작은 그림판에 더해 하나의 면으로 만듭니다. 앞에 있는 알갱이일수록 무겁습니다.
     한 장에는 색과 무게, 다른 한 장에는 높이와 퍼진 정도를 담고, 화면 크기로 옮기면서 면의 기울기와 비친 빛을 계산합니다. */
  const makeLiquid = () => ({
    // 가는 줄이 겹치는 장면에서는 맨 앞의 깊이를 먼저 그려 두고, 그보다 뒤에 있는 것은 섞지 않습니다.
    front: link(COMMON + BEAD_IN + `
    void main(){
      vec3 c=uCenter+uScale*(uRot*aP.xyz); float r=aP.w*uScale;
      vQ=aQ; vO=c; vR=r; vC=aC;
      gl_Position=r<.0015?vec4(2.,2.,2.,1.):project(c+vec3(aQ*r,0.));
    }`, COMMON + `
    in vec2 vQ; flat in vec3 vO; flat in float vR; flat in vec3 vC; uniform float uBack;
    void main(){ float d=dot(vQ,vQ); if(d>1.) discard; gl_FragDepth=.5-(vO.z+vR*sqrt(1.-d)-uBack)/32.; }`),
    splat: link(COMMON + SPLAT_IN + `
    out float vK;
    void main(){
      vec3 c=uCenter+uScale*(uRot*aP.xyz); float r=aP.w*uScale;
      vK=mix(uGrow,1.22,smoothstep(.16,.34,aP.w)); vQ=aQ*vK; vO=c; vR=r; vC=aC;
      gl_Position=r<.0015?vec4(2.,2.,2.,1.):project(c+vec3(vQ*r,0.));
    }`, COMMON + `
    in vec2 vQ; flat in vec3 vO; flat in float vR; flat in vec3 vC; in float vK;
    layout(location=0) out vec4 a; layout(location=1) out vec4 b;
    void main(){
      float d=dot(vQ,vQ),k=vK*vK; if(d>k) discard;
      float w=1.-d/k,e=1.-1./k; w=w*w/(e*e);
      float z=vO.z+vR*(d<1.?sqrt(1.-d):-.6*(sqrt(d)-1.)),W=w*exp(2.*clamp(z,-3.5,3.5));
      a=vec4(vC*W,W); b=vec4(z*W,w,0.,1.); gl_FragDepth=.5-z/32.;
    }`),
    // 알갱이 자국이 남지 않게 가로, 세로로 한 번씩 문지릅니다.
    blur: link(FULL, COMMON + `
    in vec2 vQ; uniform sampler2D uA,uB; uniform vec2 uStep; uniform float uDye;
    layout(location=0) out vec4 a; layout(location=1) out vec4 b;
    void main(){
      vec2 p=vQ*.5+.5; a=vec4(0.); b=vec4(0.); vec4 c=vec4(0.); float sum=0.;
      for(int i=-6;i<=6;i++){ float x=float(i)/2.6,w=exp(-.5*x*x); vec4 t=texture(uA,p+uStep*x); a+=t*w; c+=t*exp(-.5*x*x*uDye); vec4 q=texture(uB,p+uStep*x); q.g=min(q.g,2.); b+=q*w; sum+=w; }
      a/=sum; b/=sum; a.rgb=c.rgb/max(c.a,1e-6)*a.a;   // 색은 uDye 가 클수록 덜 번집니다. 글씨나 작은 무늬가 있는 장면에서 씁니다
        // 겹친 정도를 2 에서 자르면 문질러도 테두리가 제자리에 남습니다
    }`),
    skin: link(FULL, COMMON + SHADOW + WALL + `
    in vec2 vQ; uniform sampler2D uA,uB; uniform vec3 uBg; uniform vec2 uStep; uniform float uMetal,uFine,uDeep,uEnamel; out vec4 o;
    float high(vec2 p,float z){ vec4 a=texture(uA,p),b=texture(uB,p); return a.a>1e-4?mix(z-.12,b.r/a.a,smoothstep(.1,.6,b.g)):z-.12; }
    vec3 room(vec3 r){
      vec3 air=mix(uBg,vec3(.72,.76,.84),uMetal*.6);
      vec3 c=mix(air*.3+.02,mix(air,vec3(1.),.55),smoothstep(-.7,.8,r.y));
      c*=mix(1.,.32,uMetal*smoothstep(.3,.0,abs(r.y+.12)));
      c+=smoothstep(.80-.25*uDeep,.88+.1*uDeep,dot(r,normalize(vec3(-.45,.72,.55))))*1.5;
      c+=smoothstep(.13+.1*uDeep,.05-.05*uDeep,abs(r.x-.66))*smoothstep(-.5,.3,r.y)*.8;
      return c;
    }
    void main(){
      vec2 p=vQ*.5+.5; vec4 a=texture(uA,p),b=texture(uB,p);
      float f=b.g,w=max(fwidth(f),1e-3),cover=clamp((f-1.)/w+.5,0.,1.);
      vec3 S=vec3(vQ*vec2(H*uAspect,H)*(D+3.4)/D,-3.4);
      vec3 wall=wallAt(S,uBg);
      vec3 col=wall;
      if(cover>0.&&a.a>0.){
        float z=b.r/a.a; vec2 u=2.*vec2(H*uAspect,H)*uStep;
        vec2 g=vec2(high(p+vec2(uStep.x,0.),z)-high(p-vec2(uStep.x,0.),z),high(p+vec2(0.,uStep.y),z)-high(p-vec2(0.,uStep.y),z))/(2.*u);
        // 가장자리에서는 얇아지면서 옆으로 기웁니다
        vec2 q=vec2(texture(uB,p+vec2(uStep.x,0.)).g-texture(uB,p-vec2(uStep.x,0.)).g,texture(uB,p+vec2(0.,uStep.y)).g-texture(uB,p-vec2(0.,uStep.y)).g);
        g+=normalize(q+1e-5)*1.7*pow(1.-smoothstep(1.,1.85,f),2.)*min(1.,length(q)*6.);
        g*=min(1.,3.5/max(length(g),1e-3));
        vec3 n=normalize(vec3(-g*.85,1.)),c=a.rgb/a.a,P=vec3(vQ*vec2(H*uAspect,H)*(D-z)/D,z);
        vec3 v=normalize(vec3(0.,0.,D)-P),r=reflect(-v,n);
        float sh=mix(mix(.45,1.,uFine),1.,shadow(P+n*.08,.16,10)),fr=.04+.96*pow(1.-max(dot(n,v),0.),5.),dif=max(dot(n,L),0.);
        float thick=smoothstep(1.,1.9,f);
        vec3 body=c*(.42+.68*dif*sh+.18*n.y)+c*c*.12;
        body=mix(mix(wall,c*1.15,.62),body,.55+.45*thick);          // 얇은 곳은 뒤가 비칩니다
        vec3 paint=body+room(r)*fr*.9+mix(smoothstep(.93,.97,dot(r,L))*.85,smoothstep(.6,1.,dot(r,L))*.4,uFine)*sh;
        vec3 tint=mix(vec3(1.),pow(c/max(max(c.r,max(c.g,c.b)),.05),vec3(1.+.35*uDeep)),.8+.17*uDeep);
        tint*=mix(1.,smoothstep(-.05,.5,max(c.r,max(c.g,c.b))),uDeep);      // 어두운 색은 어두운 쇠로
        vec3 metal=room(r)*tint*mix(.66,1.,sh)*(1.12+.3*fr)+smoothstep(.95-.1*uDeep,.985,dot(r,L))*.6;
        // 상표처럼 칠한 곳(붉은 기가 도는 색)은 되비치지 않게 해서 글씨가 읽힙니다
        float coat=uEnamel*smoothstep(.02,.16,(c.r-c.b)/max(c.r,.05));
        vec3 flat_=c*(.62+.5*dif*sh)+room(r)*fr*.35;
        paint=mix(paint,flat_,coat); metal=mix(metal,flat_,coat);
        col=mix(wall,mix(paint,metal,uMetal),cover);
      }
      o=vec4(encode(col)+(ign(gl_FragCoord.xy)-.5)/255.,1.);
    }`),
  });

  /* 네온: 번지는 빛은 작은 그림판에 더해 두었다가 벽에 비추고, 알갱이는 스스로 빛나는 점으로 그립니다. */
  const makeNeon = () => ({
    splat: link(COMMON + SPLAT_IN + `
    void main(){
      vec3 c=uCenter+uScale*(uRot*aP.xyz); float r=aP.w*uScale;
      float R=r*mix(uGrow,2.,smoothstep(.12,.34,aP.w));
      vQ=aQ; vO=c; vR=mix(.05,.42,smoothstep(.12,.34,aP.w)); vC=aC;
      gl_Position=r<.0015?vec4(2.,2.,2.,1.):project(c+vec3(aQ*R,0.));
    }`, COMMON + `
    in vec2 vQ; flat in vec3 vO; flat in float vR; flat in vec3 vC; out vec4 a;
    void main(){ float d=1.-length(vQ); if(d<=0.) discard; a=vec4(vC*d*d*d*vR,1.); }`),
    wall: link(FULL, COMMON + SHADOW + `
    in vec2 vQ; uniform sampler2D uA; uniform vec3 uBg; uniform vec2 uStep; out vec4 o;
    void main(){
      vec2 p=vQ*.5+.5; vec3 g=texture(uA,p).rgb*.4;
      for(int i=0;i<12;i++){ float t=float(i)*2.3999632,r=sqrt(float(i)+1.)*2.2; g+=texture(uA,p+vec2(cos(t),sin(t))*r*uStep).rgb*.05; }
      vec3 col=uBg+1.-exp(-g*1.5);
      gl_FragDepth=.9999;
      o=vec4(encode(col)+(ign(gl_FragCoord.xy)-.5)/255.,1.);
    }`),
    core: link(COMMON + BEAD_IN + `
    void main(){
      vec3 c=uCenter+uScale*(uRot*aP.xyz); float r=aP.w*uScale;
      vQ=aQ*1.04; vO=c; vR=aP.w; vC=aC;
      gl_Position=r<.0015?vec4(2.,2.,2.,1.):project(c+vec3(vQ*r*mix(.62,1.,smoothstep(.12,.34,aP.w)),0.));
    }`, COMMON + SHADOW + `
    in vec2 vQ; flat in vec3 vO; flat in float vR; flat in vec3 vC; out vec4 o;
    void main(){
      float d=length(vQ),a=clamp((1.-d)/fwidth(d)+.5,0.,1.); if(a<=0.) discard;
      float big=smoothstep(.12,.34,vR),nz=sqrt(max(0.,1.-d*d));
      gl_FragDepth=.5-(vO.z+nz*vR)/32.;
      float far=smoothstep(-2.6,1.2,vO.z);                          // 뒤쪽 빛은 어둡게
      vec3 c=vC/max(max(vC.r,max(vC.g,vC.b)),.25);
      vec3 dot_=mix(c,vec3(1.),pow(nz,3.)*.38)*mix(.28,1.05,far);
      vec3 ball=mix(c*.86,vec3(1.),smoothstep(.78,.93,d)*.7);
      o=vec4(encode(mix(dot_,ball,big)),a);
    }`),
  });

  function link(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i).name;
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const beads = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, beads);
  gl.bufferData(gl.ARRAY_BUFFER, count * STRIDE * 4, gl.DYNAMIC_DRAW);
  [[1, 4, 0], [2, 3, 16]].forEach(([loc, size, offset]) => {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, STRIDE * 4, offset);
    gl.vertexAttribDivisor(loc, 1);
  });

  const map = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, map);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, shadowSize, shadowSize);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);

  // 액체와 네온이 쓰는 작은 그림판. 더한 값이 1 을 넘으므로 실수로 담습니다.
  const float = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  // 벽 그림자가 쓰는 그림판: 빛에서 본 색 한 장과 문지른 네 장
  const plate = (size, deep) => {
    const t = gl.createTexture(), fbo = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, deep ? 4 : 1, float ? gl.RGBA16F : gl.RGBA8, size, size);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, deep ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (deep) { const d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, size, size); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); }
    return { t, fbo, size };
  };
  const seen = plate(512, true), soft = [plate(256), plate(256)], wide = [plate(64), plate(64)];
  const pools = [0, 1].map(() => ({ fbo: null, w: 0, h: 0, tex: [] }));
  function pad(pool, n, w, h) {
    if (pool.fbo && pool.w === w && pool.h === h && pool.tex.length === n) return;
    pool.tex.forEach((t) => gl.deleteTexture(t));
    pool.fbo ||= gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, pool.fbo);
    for (let i = n; i < pool.tex.length; i++) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, null, 0);
    pool.tex = Array.from({ length: n }, (_, i) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
      return t;
    });
    if (n === 2) {
      pool.depth ||= gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, pool.depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    }
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, n === 2 ? pool.depth : null);
    gl.drawBuffers(pool.tex.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    pool.w = w; pool.h = h;
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('그림판을 만들지 못했습니다');
  }
  const kits = {}, kit = (name, make) => (kits[name] ||= make());

  return {
    gl,
    // 이 기기에서 그릴 수 있는 테마인지 미리 만들어 봅니다.
    ready(skin) {
      try {
        if (skin === 'block') kit('block', makeBlock);
        else if (skin === 'liquid' || skin === 'mercury') { if (!float) return false; kit('liquid', makeLiquid); pad(pools[0], 2, 8, 8); }
        else if (skin === 'neon') { if (!float) return false; kit('neon', makeNeon); pad(pools[0], 1, 8, 8); }
        return true;
      } catch (e) { console.warn(e); return false; }
    },
    draw(data, view) {
      const aspect = canvas.width / canvas.height, skin = view.skin;
      const extent = Math.max(HALF * aspect, HALF) * 1.15 + 2.5;
      const use = (prog, more = {}) => {
        const u = prog.u;
        gl.useProgram(prog.p);
        gl.uniform1f(u.uAspect, aspect);
        gl.uniform1f(u.uExtent, extent);
        if (u.uRot) gl.uniformMatrix3fv(u.uRot, false, view.rot);
        if (u.uCenter) { gl.uniform3f(u.uCenter, view.x, view.y, 0); gl.uniform1f(u.uScale, view.scale); }
        if (u.uBg) gl.uniform3fv(u.uBg, view.bg);
        if (u.uMap) gl.uniform1i(u.uMap, 0);
        if (u.uSoft) { gl.uniform1i(u.uSoft, 3); gl.uniform1i(u.uWide, 4); gl.uniform1f(u.uTint, { mercury: 0.12, block: 0.5 }[skin] ?? 0.72); }
        if (u.uA) gl.uniform1i(u.uA, 1);
        if (u.uB) gl.uniform1i(u.uB, 2);
        if (u.uStep) gl.uniform2f(u.uStep, more.step[0] / pools[0].w, more.step[1] / pools[0].h);
        if (u.uGrow) gl.uniform1f(u.uGrow, more.grow);
        if (u.uDye) gl.uniform1f(u.uDye, view.dye || 1);
        if (u.uBack) gl.uniform1f(u.uBack, 0.1 * view.scale);
        if (u.uFine) gl.uniform1f(u.uFine, view.fine ? 1 : 0); // 가는 줄에서는 그림자 잡티가 눈에 띄어 줄끼리의 그림자를 뺍니다
        if (u.uDeep) { gl.uniform1f(u.uDeep, view.deep || 0); gl.uniform1f(u.uEnamel, view.enamel || 0); }
        if (u.uMetal) gl.uniform1f(u.uMetal, skin === 'mercury' ? 1 : 0);
      };
      const all = () => gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      const read = (pool) => {
        pool.tex.forEach((t, i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
        gl.activeTexture(gl.TEXTURE0);
      };
      const screen = () => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, map);
        read(pools[0]);
      };
      const shadows = (prog) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target);
        gl.viewport(0, 0, shadowSize, shadowSize);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        use(prog); all();
        gl.bindFramebuffer(gl.FRAMEBUFFER, seen.fbo); gl.viewport(0, 0, seen.size, seen.size);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); use(tintProgram); all(); gl.bindTexture(gl.TEXTURE_2D, seen.t); gl.generateMipmap(gl.TEXTURE_2D);
        gl.disable(gl.DEPTH_TEST); gl.useProgram(softProgram.p); gl.uniform1i(softProgram.u.uA, 0); gl.activeTexture(gl.TEXTURE0);
        const rub = (from, to, x, y, root) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo); gl.viewport(0, 0, to.size, to.size); gl.bindTexture(gl.TEXTURE_2D, from.t); gl.uniform2f(softProgram.u.uStep, x / extent / 2, y / extent / 2); gl.uniform1f(softProgram.u.uRoot, root); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
        rub(seen, soft[1], 0.33, 0, 0); rub(soft[1], soft[0], 0, 0.33, 0); rub(soft[0], wide[1], 1.25, 0, 0); rub(wide[1], wide[0], 0, 1.25, 0);
        gl.enable(gl.DEPTH_TEST);
        [soft[0], wide[0]].forEach((x, i) => { gl.activeTexture(gl.TEXTURE3 + i); gl.bindTexture(gl.TEXTURE_2D, x.t); }); gl.activeTexture(gl.TEXTURE0);
      };
      // 알갱이의 빛이나 무게를 작은 그림판에 더합니다. 크기는 화면 높이로 정해 기기가 달라도 비슷하게 번집니다.
      const splat = (prog, n, height, grow, front) => {
        const h = Math.min(canvas.height * (front ? 1.7 : 1), height) | 0, w = Math.max(1, Math.round(h * aspect));
        gl.activeTexture(gl.TEXTURE0);
        if (n === 2) pad(pools[1], n, w, h);
        pad(pools[0], n, w, h);
        for (let i = 0; i < 2; i++) { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, null); }
        gl.activeTexture(gl.TEXTURE0);
        gl.bindFramebuffer(gl.FRAMEBUFFER, pools[0].fbo);
        gl.viewport(0, 0, w, h);
        for (let i = 0; i < n; i++) gl.clearBufferfv(gl.COLOR, i, [0, 0, 0, 0]);
        if (front) {
          gl.clear(gl.DEPTH_BUFFER_BIT); gl.colorMask(false, false, false, false);
          use(front); all();
          gl.colorMask(true, true, true, true); gl.depthMask(false);
        } else gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        use(prog, { grow }); all();
        gl.depthMask(true);
        gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
      };
      const wall = (prog, more) => { use(prog, more); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
      const solid = (prog) => { use(prog); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); all(); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); };

      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, beads);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);

      if (skin === 'liquid' || skin === 'mercury') {
        const k = kit('liquid', makeLiquid);
        shadows(depthProgram);
        const fine = view.fine; // 가는 줄로 된 장면
        splat(k.splat, 2, fine ? 1400 : shadowSize > 1024 ? 900 : 720, fine ? (view.rub ? 2.3 : 1.8) : 2.5, fine && k.front);
        const rub = (view.rub || (fine ? 0.027 : 0.085)) * view.scale * pools[0].h / (2 * HALF);
        gl.disable(gl.DEPTH_TEST);
        [[rub, 0], [0, rub]].forEach((step, i) => {
          read(pools[i]);
          gl.bindFramebuffer(gl.FRAMEBUFFER, pools[1 - i].fbo);
          wall(k.blur, { step });
        });
        gl.enable(gl.DEPTH_TEST);
        screen();
        wall(k.skin, { step: [1.5, 1.5] });
      } else if (skin === 'neon') {
        const k = kit('neon', makeNeon);
        splat(k.splat, 1, 360, 7);
        screen();
        wall(k.wall, { step: [1, 1] });
        solid(k.core);
      } else {
        const k = skin === 'block' ? kit('block', makeBlock) : { solid: beadProgram, depth: depthProgram };
        shadows(k.depth);
        screen();
        wall(wallProgram);
        solid(k.solid);
      }
    },
  };
}
