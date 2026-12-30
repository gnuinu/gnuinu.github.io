// 건물, 다리, 탑: 상자와 둥근 기둥 두 모형을 수만 번 늘이고 돌려 씁니다. 창문과 불빛은 셰이더가 그립니다.
(() => {
  'use strict';
  if (!window.SeaEngine) return;
  const { gl, mul, mul3, add3, look, use, set, shadowTex, shadowF, SHN, none } = window.SeaEngine, S = window.LandShaders;
  // 종류: 0 낮은 집, 1 아파트, 2 유리 건물, 3 흰 구조물, 4 불빛, 5 콘크리트, 6 금빛 유리, 7 바닷가 집, 8 주황 철골, 9 찻길,
  // 23 화강암, 24 피라미드 돌층, 25 피라미드 겉돌, 26 나무판,
  // 10 파리 석조, 11 벽돌, 12 흰 회벽, 13 갈색 철탑, 14 석회암, 15 파란 돔, 16 흰 타일, 17 청동, 18 검은 지붕, 19 금, 20 금문교 주홍, 21 짙은 강철, 22 동석
  S.buildV = S.HEAD + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 iP;layout(location=3) in vec4 iS;layout(location=4) in vec3 iK;uniform mat4 uVP;out vec3 vP,vN,vL,vS;flat out vec3 fN;flat out vec2 vK,vY;
void main(){vY=vec2(cos(iP.w),sin(iP.w));float cp=cos(iS.w),sp=sin(iS.w),cy=cos(iP.w),sy=sin(iP.w);vec3 l=aP*iS.xyz,n=aN;if(iK.z!=0.){l.xz*=1.-iK.z*(aP.y+.5);if(abs(aN.y)<.5)n=normalize(vec3(aN.x,iK.z*.5*(abs(aN.x)*iS.x+abs(aN.z)*iS.z)/iS.y,aN.z));}vec3 a=vec3(l.x,l.y*cp+l.z*sp,-l.y*sp+l.z*cp),b=vec3(n.x,n.y*cp+n.z*sp,-n.y*sp+n.z*cp);vP=vec3(a.x*cy+a.z*sy,a.y,-a.x*sy+a.z*cy)+iP.xyz;vN=vec3(b.x*cy+b.z*sy,b.y,-b.x*sy+b.z*cy);vL=l;vS=iS.xyz;vK=iK.xy;fN=aN;gl_Position=uVP*vec4(vP,1.);}`;
  S.buildF = S.HEAD + window.SeaShaders.SKY + S.AIR + `
uniform sampler3D uTex;uniform mat4 uSM;uniform highp sampler2DShadow uShadow;uniform float uLit,uSnow,uWet,uRound;in vec3 vP,vN,vL,vS;flat in vec3 fN;flat in vec2 vK,vY;out vec4 o;
float isle(vec3 P,vec3 N){vec4 q=uSM*vec4(P+N*2.5,1.);vec3 s=q.xyz*.5+.5;if(any(lessThan(s,vec3(0)))||any(greaterThan(s,vec3(1))))return 1.;float a=0.,t=1.2/2048.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)a+=texture(uShadow,vec3(s.xy+vec2(x,y)*t,s.z-.0008));return a/9.;}
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}
// 창살 무늬를 화면 점 크기만큼 고르게 재서, 멀리서도 줄이 끊기거나 어른거리지 않습니다
float bx(float f,float a,float b,float w){w=max(w,.05);float s=0.;for(int i=-1;i<=1;i++)s+=max(0.,min(f+w*.5,b+float(i))-max(f-w*.5,a+float(i)));return min(s/w,1.);}
float sharp1(float x){return 1.-smoothstep(.10,.45,fwidth(x));}
// 방마다 다른 불: 전구빛, 따뜻한 흰빛, 차가운 흰빛. 밝기도 방마다 다르고 천장 쪽이 조금 밝습니다
vec3 roomC(float r){return r<.52?vec3(1.,.62,.30):r<.82?vec3(1.,.78,.52):vec3(.78,.89,1.);}
float roomL(float r,float h){return (.22+1.25*r*r)*mix(.70,1.18,h);}
void main(){
  vec3 V=vP-uEye;float D=length(V);V/=D;vec3 N=normalize(vN);int k=int(vK.x+.5);float sd=vK.y,y=vL.y+vS.y*.5,fade=1.;
  float u=uRound>.5?atan(fN.x,fN.z)*vS.x*.5:abs(fN.x)>.5?vL.z:vL.x,face=abs(fN.x)>.5?1.:0.;if(uRound>.5)u=atan(vL.x/vS.x,vL.z/vS.z)*vS.x*.5;bool top=fN.y>.5;
  vec2 cw=k==1?vec2(3.6,2.9):k==0||k==7||k==12?vec2(3.2,3.):k==10?vec2(2.9,3.3):k==11||k==14?vec2(3.1,3.4):vec2(3.,3.7);vec2 g=vec2(u,y)/cw,id=floor(g),f=fract(g);vec2 fw=min(fwidth(vec2(u,y))/cw,vec2(4.));float sharp=1.-smoothstep(.60,1.5,max(fw.x,fw.y));vec2 bw=fw*.8;
  float lm=max(0.,log2(max(max(fw.x,fw.y)*2.4,.001))),l0=floor(lm);vec2 ga=floor(g/exp2(l0)),gc=floor(g/exp2(l0+1.));float grain=mix(pow(hs(ga+sd*917.+l0*13.),4.),pow(hs(gc+sd*917.+l0*13.+13.),4.),fract(lm))*3.4+.10;
  vec3 b,e=vec3(0);float gls=0.,win=0.,r1=hs(id+sd*917.),r2=hs(id.yx+sd*311.+5.);
  if(k==4){vec3 c=sd<.03?vec3(1.,.93,.82):sd>.97?vec3(1.,.12,.06):hue(sd+uT*.012);b=vec3(.45);e=uLit*c*(sd<.03||sd>.97?1.1:.8+.35*sin(uT*.7+vP.x*.012+vP.z*.012));}
  else if(k==9){b=vec3(.075);if(top){float w=vS.x,x=vL.x/w+.5,ln=abs(fract(x*8.)-.5);b=mix(b,vec3(.5),smoothstep(.44,.47,ln)*.35*sharp1(x*8.));float al=vP.x+vP.z,dr=sign(x-.5),id2=floor(x*8.);float car=step(.70,hs(vec2(floor(al/15.-dr*uT*.9+id2*3.7),id2)));vec2 cf=vec2(fract(al/15.-dr*uT*.9+id2*3.7),fract(x*8.));float body=car*step(.25,cf.x)*step(cf.x,.56)*step(.22,cf.y)*step(cf.y,.78);b=mix(b,mix(vec3(.7),vec3(.10,.11,.13),hs(vec2(floor(al/15.-dr*uT*.9+id2*3.7),4.))),body);e=uLit*(vec3(1.,.62,.28)*.10+car*mix(vec3(1.,.92,.75),vec3(1.,.09,.04),step(0.,dr))*.9*smoothstep(.5,.2,abs(cf.y-.5))*smoothstep(.8,.5,abs(cf.x-.5)*2.));}}
  else if(top){b=k==0?(sd<.42?vec3(.13,.27,.18):sd<.7?vec3(.30,.29,.27):vec3(.34,.17,.12)):k==7?(sd<.45?vec3(.62,.22,.09):sd<.75?vec3(.11,.22,.36):vec3(.30,.29,.28)):k==10||k==18?vec3(.155,.175,.205):k==12?vec3(.60,.595,.58):k==11?vec3(.17,.165,.16):k==3||k==5?vec3(.42):k==13?vec3(.17,.11,.075):k==14?vec3(.50,.44,.34):k==15?vec3(.05,.16,.42):k==16?vec3(.60,.59,.56):k==17?vec3(.21,.40,.34):k==19?vec3(.72,.47,.13):k==20?vec3(.52,.115,.045):k==21?vec3(.15,.16,.17):k==22?vec3(.40,.39,.36):vec3(.27,.27,.265);b*=.8+.4*texture(uTex,vP/19.).a;
    vec2 q=vL.xz,hs2=vS.xz*.5,ed=hs2-abs(q);float px=max(fwidth(q.x),fwidth(q.y)),em=min(ed.x,ed.y);
    if((k==0||k==7)&&max(vS.x,vS.z)<24.){ // 낮은 집은 용마루에서 양쪽으로 기운 지붕으로 보이게 합니다
      bool lx=vS.x>vS.z;float c=lx?q.y:q.x,a=lx?q.x:q.y,w=lx?hs2.y:hs2.x,L=lx?hs2.x:hs2.y,hip=fract(sd*7.)<.5?step(L-abs(a),w-abs(c)*1.):0.;vec2 t=hip>.5?(lx?vec2(sign(a),0.):vec2(0.,sign(a))):(lx?vec2(0.,sign(c)):vec2(sign(c),0.));
      vec3 n=normalize(vec3(t.x*.62,1.,t.y*.62));N=vec3(n.x*vY.x+n.z*vY.y,n.y,-n.x*vY.y+n.z*vY.x);float fin=1.-smoothstep(.12,.5,px);b*=1.-.16*fin*smoothstep(.30,.5,abs(fract((hip>.5?abs(a):abs(c))*1.7)-.5));b*=1.-.25*smoothstep(.45+px,.1,abs(c))*(1.-hip)*(1.-smoothstep(.3,1.2,px));
    }else if(k!=9&&vS.x>9.&&vS.z>9.&&(k<3||k==5||k==11||k==14||k==10)){ // 옥상: 난간, 그 안쪽 그늘, 실외기와 배관
      float fin=1.-smoothstep(.35,1.6,px);b=mix(b,b*.62,smoothstep(2.4,.9,em)*.6*fin);b=mix(b,vec3(.50,.49,.47),(1.-smoothstep(.55,.75+px,em))*fin);
      vec2 gc=q/5.2+sd*31.,ic=floor(gc),fc=abs(fract(gc)-.5);float on=step(.70,hs(ic+floor(sd*97.)))*step(3.4,em);vec2 sz=.16+.24*vec2(hs(ic+3.),hs(ic+8.));vec2 ou=(fract(gc)-.5)+vec2(.10,.10);
      b*=1.-.45*on*fin*step(abs(ou.x),sz.x)*step(abs(ou.y),sz.y);b=mix(b,vec3(.55,.56,.56)*(.8+.3*hs(ic+1.)),on*fin*step(fc.x,sz.x)*step(fc.y,sz.y));
    }
    if(k==2&&vS.y>105.)e=uLit*vec3(1.,.05,.02)*smoothstep(1.6+px*1.1,.4,length(q-hs2*.5))*(.25+.75*smoothstep(.2,.8,sin(uT*1.7+sd*40.)))*4.;
    if(k==16||k==22)e=uLit*vec3(.95,.93,.88)*.22;else if(k==14)e=uLit*b*vec3(1.,.72,.42)*(sd>.92?.12:.045);b=mix(b,vec3(.80,.84,.90),uSnow*.85);}
  else if(k==1){
    vec3 w=sd<.4?vec3(.62,.60,.555):sd<.7?vec3(.56,.575,.59):vec3(.60,.53,.45);b=w;b*=.74+.38*hs(vec2(sd*91.,3.));float hi=y/vS.y;vec3 ac=sd<.22?vec3(.42,.46,.52):sd<.45?vec3(.52,.40,.30):sd<.68?vec3(.36,.42,.40):sd<.85?vec3(.55,.50,.44):vec3(.30,.33,.40);b=mix(b,ac,max(step(hi,.10),step(.93,hi))*.75);float un=fract(g.x/6.+sd*3.),st=step(.84,un);if(face<.5)b=mix(b,mix(b,ac,.65),bx(un,.84,1.,bw.x/6.));if(face<.5){vec2 m=vec2(bx(f.x,.09,.91,bw.x),bx(f.y,.27,.92,bw.y));win=mix(.55,m.x*m.y,sharp)*mix(1.,.35,st*sharp);b*=1.-.30*sharp*bx(f.y,.92,1.12,bw.y);b*=1.-.22*sharp*bx(f.y,0.,.18,bw.y);b*=mix(.80,1.,sharp);}
    else{win=0.;float s=smoothstep(.24,.20,abs(vL.z/vS.z))*smoothstep(.70,.72,y/vS.y)*smoothstep(.94,.92,y/vS.y);b=mix(b,sd<.33?vec3(.10,.24,.42):sd<.66?vec3(.42,.17,.09):vec3(.12,.34,.27),s*.75);}
    float r3=fract(r2*7.31),on=step(mix(.68,.42,hs(vec2(sd*43.,7.))),r1)*win*roomL(r3,f.y)*1.15;e=uLit*mix(.42*win*grain,on,sharp)*mix(vec3(1.,.72,.44),roomC(fract(r2*3.7+sd)),sharp)*.70;gls=win*.75;
  }else if(k==2||k==6){
    vec2 m=vec2(bx(f.x,.05,.96,bw.x),bx(f.y,.10,.95,bw.y));win=mix(.80,m.x*m.y,sharp);b=k==6?vec3(.42,.26,.10):sd<.28?vec3(.19,.25,.29):sd<.60?vec3(.31,.34,.36):sd<.85?vec3(.52,.49,.44):vec3(.24,.21,.18);
    float occ=mix(.16,.60,hs(vec2(sd*29.,2.))),bay=hs(vec2(floor(id.x/(2.+floor(sd*4.))),id.y)+sd*77.),lit=max(step(.90,hs(vec2(id.y,sd*313.)))*(.45+.55*step(.25,r1)),step(1.-occ,bay)*(.30+.70*step(.35,r1)))*(.45+.75*r2*r2);
    e=uLit*mix(.30*win*grain*(.6+occ),lit*win,sharp)*mix(vec3(1.,.80,.56),roomC(fract(sd*7.7+floor(r1*1.3)*.5)*.62+.38),.75)*.74;gls=win;b*=1.-.20*sharp*bx(fract(g.x*2.),0.,.12,bw.x*2.);
    if(vS.y>95.&&k==2){float up=vS.y-y;e+=uLit*(sd<.45?vec3(1.,.82,.55):sd<.86?vec3(.62,.80,1.):mix(vec3(1.),hue(sd*9.),.7))*step(hs(vec2(sd*71.,9.)),.30)*(smoothstep(4.4,3.8,up)*.85+.07*exp(-up/14.));}
  }else if(k==0||k==7){
    vec2 m=vec2(bx(f.x,.25,.77,bw.x),bx(f.y,.33,.77,bw.y));win=mix(.24,m.x*m.y,sharp);b=k==7?vec3(.60,.585,.55):sd<.45?vec3(.31,.155,.105):sd<.75?vec3(.50,.45,.38):vec3(.42,.41,.40);e=uLit*mix(.13*grain*vec3(1.,.70,.40),step(.56,r1)*win*roomL(fract(r2*5.3),f.y)*1.3*roomC(fract(r2*3.1)*.9),sharp)*.78;gls=win*.6;
  }else if(k==10||k==11||k==14){
    vec2 m=vec2(bx(f.x,.29,.71,bw.x),bx(f.y,.21,.79,bw.y));win=mix(.26,m.x*m.y,sharp);b=k==10?mix(vec3(.60,.525,.405),vec3(.68,.62,.51),sd):k==11?(sd<.4?vec3(.225,.115,.085):sd<.7?vec3(.31,.235,.175):vec3(.42,.385,.335)):vec3(.56,.48,.35);
    if(k==10){float bl=smoothstep(.10,.0,abs(f.y-.06))*step(.5,abs(fract(id.y/3.)-.33)*3.);b*=1.-.35*sharp*bl;}b*=.86+.22*texture(uTex,vP/31.).a;float on=step(k==14?.80:.54,r1)*win*roomL(fract(r2*5.3),f.y)*1.3;e=uLit*mix(.17*grain*vec3(1.,.72,.42),on*roomC(fract(r2*3.1)*.86),sharp)*.70;if(k==14)e+=uLit*b*vec3(1.,.72,.42)*(sd>.92?.60:.10+.5*sd*sd)*exp(-max(y,0.)/(sd>.92?70.:22.));gls=win*.6;
  }else if(k==12){
    vec2 m=vec2(bx(f.x,.37,.63,bw.x),bx(f.y,.25,.69,bw.y));win=m.x*m.y*step(.45,r2)*sharp;b=sd<.86?vec3(.62,.61,.585):sd<.93?vec3(.70,.50,.36):vec3(.74,.64,.45);b=mix(b,vec3(.06,.13,.25),win);e=uLit*(vec3(1.,.72,.40)*(win*step(.35,r1)*1.5+.30*exp(-abs(y-vS.y*.55)/5.)*step(.35,sd)+.05));
  }else if(k==13){b=vec3(.155,.108,.078);e=uLit*(1.-smoothstep(-.06,.03,uSun.y))*vec3(1.,.60,.20)*(.36+.22*smoothstep(0.,.5,abs(N.y)))*(1.+.5*step(.985,hs(floor(vP.xy*.4)+floor(uT*3.))));}
  else if(k==15)b=vec3(.045,.150,.40);else if(k==16){b=vec3(.60,.59,.555)*(.93+.09*texture(uTex,vP/6.).a);e=uLit*vec3(.95,.93,.88)*.20;gls=.12;}
  else if(k==17){b=vec3(.20,.385,.325);e=uLit*vec3(.7,1.,.85)*.10;}else if(k==18)b=vec3(.105,.118,.140);else if(k==19){b=vec3(.70,.45,.12);gls=.35;e=uLit*vec3(1.,.66,.2)*.25;}
  else if(k==22){b=vec3(.40,.39,.36)*(.93+.09*texture(uTex,vP/6.).a);e=uLit*vec3(.95,.93,.88)*.24;}else if(k==21){b=vec3(.135,.145,.155);e=uLit*vec3(1.,.74,.45)*.10;}else if(k==20){b=vec3(.52,.115,.045);e=uLit*vec3(1.,.42,.16)*.13;}else if(k==8)b=vec3(.42,.19,.10);else b=k==3?vec3(.66,.67,.68):vec3(.42,.41,.39);
  if(k==23){vec2 jt=abs(fract(vP.xz/6.)-.5);b=vec3(.47,.385,.32)*(.88+.2*texture(uTex,vP/7.).a);if(top)b*=1.-.22*smoothstep(.47,.49,max(jt.x,jt.y))*(1.-smoothstep(.3,1.2,fwidth(vP.x)+fwidth(vP.z)));e=uLit*b*vec3(1.,.74,.44)*(top?.20:.12);}
  if(k==26){b=vec3(.33,.255,.18)*(.75+.5*texture(uTex,vP/vec3(3.,9.,3.)).a);e=uLit*vec3(1.,.70,.40)*.05;}
  if(k==24||k==25){float n1=texture(uTex,vP/90.).r,n2=texture(uTex,vP/23.).b,c0=(y+n1*1.2)/1.42,fw=fwidth(c0),ln=mix(smoothstep(.02,.34,abs(fract(c0)-.5)),.70,smoothstep(.25,.9,fw));float bk=hs(vec2(floor(u/2.1+hs(vec2(floor(c0),2.))*3.),floor(c0)));bk=mix(bk,.5,smoothstep(.25,.9,max(fw,fwidth(u)/2.1)));
    b=mix(vec3(.385,.285,.185),vec3(.60,.465,.315),n2*.55+n1*.45)*(.56+.52*ln)*(.82+.34*bk);b*=.80+.36*texture(uTex,vec3(u/40.,y/160.,sd)).b;N=normalize(N+vec3(0.,(ln-.5)*-.5,0.)+(vec3(n2,.5,texture(uTex,vP.zyx/23.).b)-.5)*.5);
    if(k==25)b=mix(b,vec3(.62,.535,.41)*(.80+.34*n2),.8);e=uLit*b*vec3(1.,.66,.30)*(.40+.42*max(dot(normalize(vN),normalize(vec3(.5,.3,.8))),0.))*exp(-max(y,0.)/80.);}
  if(!top&&y<4.4&&(k==0||k==2||k==10||k==11)){float sx=u/6.5,si=hs(vec2(floor(sx),sd*131.)),px=fwidth(y),fin=1.-smoothstep(.5,2.6,px),in1=step(.06,fract(sx))*step(fract(sx),.94);vec3 sc=si<.5?vec3(1.,.82,.58):si<.80?vec3(.85,.93,1.):k>9?vec3(1.,.74,.46):mix(vec3(1.),hue(si*7.),.6);float op=step(.22,si)*in1;
    b=mix(b,mix(vec3(.05),mix(vec3(.42),sc*.5,.7),step(3.1,y)),op*fin);win=0.;gls=mix(gls,step(y,3.1)*.6*op,fin);e=mix(e,uLit*sc*(step(y,3.1)*.55+step(3.1,y)*1.15)*op,fin);}
  b*=1.-uWet*.2;float sh=isle(vP,N),l=max(dot(N,uKey),0.);float low=1.-exp(-max(y,0.)/16.);if(k>2&&k!=7&&k!=6)low=1.;vec3 am=mix(uAmbD*1.2,uAmbU,N.y*.5+.5)*mix(1.55,1.12,smoothstep(.03,.34,uSun.y))*(.50+.50*low)+uTown*.35;if(k==24||k==25)am*=mix(vec3(1.),vec3(1.0,.72,.56),smoothstep(.30,.05,uSun.y)*smoothstep(-.10,.0,uSun.y));
  vec3 c=b*(1.-gls*.80)*(am+uKeyC*l*sh);if(gls>.01){vec3 R=reflect(V,N);R.y=abs(R.y);float F=.10+.9*pow(1.-max(dot(-V,N),0.),4.);vec3 s=skyBase(normalize(R+vec3(0,.04+(r1-.5)*.10*sharp,0)));if(k==2){ // 유리에 비친 하늘과 맞은편 건물들
      float cl=texture(uTex,vec3(R.xz*.9+vec2(vP.x,vP.z)/900.,sd)).r;s=mix(vec3(dot(s,vec3(.3,.59,.11))),s,.72)*(.72+.62*smoothstep(.40,.66,cl));float un=floor(u/13.+V.x*4.+V.z*3.),ht=(14.+vS.y*.62*pow(hs(vec2(un,sd*31.)),1.6))*(1.-uNight);s*=mix(vec3(.40,.41,.43),vec3(1.),smoothstep(-.9,.9,(y-ht)/max(1.,fwidth(y))));}if(k==6)s*=vec3(1.25,.82,.38);c+=gls*(s*min(F*1.4+.10,1.)+uKeyC*pow(max(dot(R,uKey),0.),90.)*2.5*sh);}
  if(k<3||k==5||k==7||k==10||k==11)e+=uLit*(b+.03)*vec3(1.,.62,.30)*(.46*exp(-max(y,0.)/8.)+.08*exp(-max(y,0.)/40.))*(top?.3:1.);c+=e*(1.+smoothstep(2000.,7000.,D)*.4);o=vec4(air(c,V,D,vP.y),D);
}`;
  /* ---- 가까운 나무: 땅의 원뿔 대신 가지와 잎이 있는 나무를 세웁니다 ---- */
  // 종류: 0 바늘잎나무, 1 넓은잎나무, 2 벚나무, 3 야자수
  S.woodV = S.HEAD + `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 iP;layout(location=3) in vec4 iS;layout(location=4) in vec3 iK;uniform mat4 uVP;uniform float uT,uWind;out vec3 vP,vN,vL;flat out vec2 vK;
void main(){float c=cos(iP.w),s=sin(iP.w);vec3 l=aP*iS.xyz;l.xz+=aP.y*aP.y*iS.y*.012*(1.+uWind*.35)*vec2(sin(uT*1.1+iK.y*40.),cos(uT*.9+iK.y*60.));vP=vec3(l.x*c+l.z*s,l.y,-l.x*s+l.z*c)+iP.xyz;vN=vec3(aN.x*c+aN.z*s,aN.y,-aN.x*s+aN.z*c);vL=aP;vK=iK.xy;gl_Position=uVP*vec4(vP,1.);}`;
  S.woodF = S.HEAD + window.SeaShaders.SKY + S.AIR + `
uniform sampler3D uTex;uniform mat4 uSM;uniform highp sampler2DShadow uShadow;uniform float uLit,uSnow,uWarm,uWet,uLeaf;uniform vec2 uSeed;in vec3 vP,vN,vL;flat in vec2 vK;out vec4 o;
float isle(vec3 P){vec4 q=uSM*vec4(P,1.);vec3 s=q.xyz*.5+.5;if(any(lessThan(s,vec3(0)))||any(greaterThan(s,vec3(1))))return 1.;float a=0.,t=1.4/2048.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)a+=texture(uShadow,vec3(s.xy+vec2(x,y)*t,s.z-.0012));return a/9.;}
void main(){
  vec3 V=vP-uEye;float D=length(V);V/=D;int k=int(vK.x+.5);float sd=vK.y,ra=length(vL.xz);vec3 N=normalize(vN);if(dot(N,V)>0.&&k==3)N=-N;
  float shell=step(1.5,length(vN));bool bark=k==0?vL.y<.13&&ra<.05&&shell<.5:k==3?ra<.05&&vL.y<.86:vL.y<.40&&ra<.075;float n=texture(uTex,vP/3.1).a,m=texture(uTex,vP/9.3).r,fine=smoothstep(420.,120.,D);
  if(!bark&&k!=3){float e=abs(dot(V,N)),h=(texture(uTex,vP/7.7).a-.5)*1.5+(texture(uTex,vP.zxy/4.1).b-.42)*.7+(n-.5)*.4+.5;if(shell>.5?h<mix(.50,k==0?.40:.62,step(.5,float(k)))+(1.-fine)*.02:h<mix(.52,.10,smoothstep(0.,.5,e))*fine)discard;}
  N=normalize(N+(vec3(n,texture(uTex,vP.yzx/3.1).a,m)-.5)*(k==0?1.1:1.5)*(k==3?0.:1.));
  vec3 W=vP+vec3(uSeed.x,0.,uSeed.y),b;float au=uLeaf*smoothstep(.44,.58,texture(uTex,W/128.).r*.65+sd*.35)*.9;
  if(k==0)b=mix(vec3(.022,.050,.026),vec3(.052,.088,.036),sd);else if(k==1){b=mix(vec3(.040,.078,.022),vec3(.098,.145,.036),sd*.7+uWarm*.3);b=mix(b,mix(vec3(.34,.105,.028),vec3(.42,.25,.045),fract(sd*7.)),au);}else if(k==2)b=mix(vec3(.60,.27,.35),vec3(.70,.47,.52),sd);else b=mix(vec3(.060,.100,.026),vec3(.13,.16,.045),sd);
  float ins=k==0?smoothstep(.05,.42,ra+vL.y*.2):k==3?1.:smoothstep(.10,.42,length(vL-vec3(0.,.62,0.)));if(bark){b=vec3(.105,.080,.060)*(.7+.6*n);ins=.7;}else b*=(.55+.9*m)*(.45+1.1*texture(uTex,vP/7.7).a)*(shell>.5?1.08:.72);
  b=mix(b,vec3(.80,.85,.92),smoothstep(.15,.6,N.y)*uSnow*.9);b*=1.-uWet*.25;
  float ao=mix(.38,1.,ins)*mix(.55,1.,smoothstep(.05,.45,vL.y)),sh=isle(vP+normalize(vN)*1.2),l=max(dot(N,uKey)*.75+.25,0.),th=pow(max(dot(V,uKey),0.),3.);
  vec3 am=mix(uAmbD*1.1,uAmbU,N.y*.5+.5)*mix(1.7,1.12,smoothstep(.03,.34,uSun.y));vec3 c=b*(am*ao+uKeyC*sh*(l*ao+th*.55*ins));o=vec4(air(c+uLit*b*vec3(1.,.7,.4)*.06,V,D,vP.y),D);
}`;
  function woods() {
    const mesh = () => { const p = [], n = [], x = []; return { p, n, x, tri(a, b, c, na, nb, nc) { const k = p.length / 3; p.push(...a, ...b, ...c); n.push(...na, ...nb, ...nc); x.push(k, k + 1, k + 2); }, done: () => ({ p: new Float32Array(p), n: new Float32Array(n), x: new Uint16Array(x) }) }; };
    const unitv = (v) => { const l = Math.hypot(...v) || 1; return v.map((a) => a / l); }, h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
    const trunk = (m, r0, r1, y1, bend = 0) => { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.2832, b = (i + 1) / 5 * 6.2832, A = [Math.sin(a), 0, Math.cos(a)], B = [Math.sin(b), 0, Math.cos(b)], q = (v, r, y) => [v[0] * r + bend * y * y, y, v[2] * r]; m.tri(q(A, r0, 0), q(B, r0, 0), q(B, r1, y1), A, B, B); m.tri(q(A, r0, 0), q(B, r1, y1), q(A, r1, y1), A, B, A); } };
    // 층층이 처진 가지
    const conifer = (T, M, leafy = false) => { const m = mesh(), q = leafy ? 2 : 1, big = (v) => v.map((x) => x * q); trunk(m, 0.028, 0.018, 0.2); if (leafy) for (let i = 0; i < 9; i++) { const a = i / 9 * 6.2832, b = (i + 1) / 9 * 6.2832, A = [Math.sin(a), 0.5, Math.cos(a)], B = [Math.sin(b), 0.5, Math.cos(b)]; m.tri([0, 0.97, 0], [A[0] * 0.33, 0.10, A[2] * 0.33], [B[0] * 0.33, 0.10, B[2] * 0.33], unitv([A[0] + B[0], 1, A[2] + B[2]]), unitv(A), unitv(B)); } for (let t = 0; t < T; t++) { const f = t / T, y = 0.07 + 0.80 * Math.pow(f, 0.94), R = 0.5 * Math.pow(1 - f, 0.82) + 0.03, top = Math.min(1, y + 0.40 * (1 - f) + 0.10), off = h(t, 1) * 6.28, pt = (i) => { const a = (i % M) / M * 6.2832 + off, r = R * (i % 2 ? 0.66 : 0.88 + 0.24 * h(i % M, t)); return [Math.sin(a) * r, y - (i % 2 ? -0.018 : 0.018) + 0.02 * h(i % M, t + 9), Math.cos(a) * r]; }, nr = (v) => unitv([v[0] / R, 0.75, v[2] / R]);
      for (let i = 0; i < M; i++) { const a = pt(i), b = pt(i + 1); m.tri([0, top, 0], a, b, big(unitv([a[0] + b[0], R * 1.6, a[2] + b[2]])), big(nr(a)), big(nr(b))); } } return m.done(); };
    // 크고 작은 덩어리 몇 개로 된 둥근 나무
    const ico = (() => { const t = 1.618, v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(unitv), f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]].map((q) => q.map((i) => v[i])); return (sub) => { let g = f; for (let s = 0; s < sub; s++) g = g.flatMap(([a, b, c]) => { const q = (p, r) => unitv(p.map((x, i) => x + r[i])), A = q(a, b), B = q(b, c), C = q(c, a); return [[a, A, C], [A, b, B], [C, B, c], [A, B, C]]; }); return g; }; })();
    const broad = (sub, blobs, leafy = false) => { const m = mesh(), g = ico(sub); trunk(m, 0.040, 0.028, 0.42); for (const w of leafy ? [0.90, 1.12] : [1]) blobs.forEach(([x, y, z, r0], n) => g.forEach((t) => { const r = r0 * w, out = w > 1 ? 2 : 1; const q = t.map((v) => { const k = r * (0.86 + 0.28 * h(Math.round(v[0] * 50) + n, Math.round(v[1] * 50 + v[2] * 170))); return [x + v[0] * k, y + v[1] * k * 0.86, z + v[2] * k]; }), nr = t.map((v, i) => unitv([v[0] + (q[i][0]) * 1.4, v[1] + (q[i][1] - 0.58) * 1.6, v[2] + (q[i][2]) * 1.4]).map((x) => x * out)); m.tri(...q, ...nr); })); return m.done(); };
    const palm = () => { const m = mesh(); trunk(m, 0.030, 0.018, 0.86, 0.04); const c = [0.03, 0.85, 0]; for (let i = 0; i < 15; i++) { const a = i / 15 * 6.2832 + h(i, 3) * 0.4, up = 0.30 + 0.75 * h(i, 5) - (i % 3 === 0 ? 0.5 : 0), L = 0.34 + 0.08 * h(i, 7), d = [Math.sin(a), Math.cos(a)], s = [d[1], -d[0]], P = (t, w) => { const r = L * t; return [c[0] + d[0] * r + s[0] * w, c[1] + L * (up * t - 1.25 * t * t) - Math.abs(w) * 0.5, c[2] + d[1] * r + s[1] * w]; }, W = [0.004, 0.032, 0.034, 0.024, 0.002], up1 = unitv([d[0] * 0.3, 1, d[1] * 0.3]); for (let k = 0; k < 4; k++) [-1, 1].forEach((e) => { const A = P(k / 4, 0), B = P((k + 1) / 4, 0), C = P(k / 4, W[k] * e), D = P((k + 1) / 4, W[k + 1] * e), n = unitv([up1[0] - s[0] * e * 0.4, 1, up1[2] - s[1] * e * 0.4]); m.tri(A, B, D, n, n, n); m.tri(A, D, C, n, n, n); }); } return m.done(); };
    const big = [[0, 0.62, 0, 0.30], [0.20, 0.52, 0.10, 0.22], [-0.18, 0.55, 0.13, 0.23], [0.02, 0.50, -0.21, 0.23], [0.05, 0.80, 0.02, 0.20]];
    return { near: [conifer(10, 14, true), broad(1, big, true), broad(1, big, true), palm()], far: [conifer(4, 8), broad(0, big.slice(0, 4)), broad(0, big.slice(0, 4)), palm()] };
  }

  // 다리에서 쏟아지는 무지개 분수
  S.jetV = S.HEAD + `uniform mat4 uVP;uniform vec3 uA,uB,uSide;uniform float uT;out vec2 q;out vec3 vP;void main(){int n=gl_VertexID/6,i=gl_VertexID%6,c=n%60,r=n/60;vec2 u=i==0?vec2(0,0):(i==1||i==3)?vec2(1,0):(i==2||i==5)?vec2(0,1):vec2(1,1);float s=(float(c)+u.x)/60.,t=(float(r)+u.y)/6.;vec3 w=mix(uA,uB,s)+uSide*t*15.;w.y+=t*7.-t*t*(uA.y+7.);w+=uSide*sin(uT*.8+s*18.)*t*4.;vP=w;q=vec2(s,t);gl_Position=uVP*vec4(w,1.);}`;
  S.jetF = S.HEAD + window.SeaShaders.SKY + S.AIR + `uniform sampler3D uTex;uniform float uLit;in vec2 q;in vec3 vP;out vec4 o;vec3 hue(float h){return clamp(abs(fract(h+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}void main(){vec3 V=vP-uEye;float D=length(V);V/=D;float a=texture(uTex,vec3(q.x*9.,q.y*.5-uT*.25,.3)).r*.6+texture(uTex,vec3(q.x*31.,q.y-uT*.5,.7)).b*.4;float k=smoothstep(.30,.62,a)*smoothstep(1.,.75,q.y);vec3 c=mix(vec3(.8),hue(q.x*1.4+uT*.02),.55)*(uAmbU*.6+uLit*.75);o=vec4(air(c,V,D,vP.y),k*.42*uLit);}`;

  function unit(round) {
    const p = [], n = [], x = []; const quad = (a, b, c, d, N) => { const k = p.length / 3; [a, b, c, d].forEach((v, i) => { p.push(...v); n.push(...(N.length === 4 && Array.isArray(N[0]) ? N[i] : N)); }); x.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    if (!round) { const h = 0.5; quad([-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h], [0, 0, 1]); quad([h, -h, -h], [-h, -h, -h], [-h, h, -h], [h, h, -h], [0, 0, -1]); quad([h, -h, h], [h, -h, -h], [h, h, -h], [h, h, h], [1, 0, 0]); quad([-h, -h, -h], [-h, -h, h], [-h, h, h], [-h, h, -h], [-1, 0, 0]); quad([-h, h, h], [h, h, h], [h, h, -h], [-h, h, -h], [0, 1, 0]); quad([-h, -h, -h], [h, -h, -h], [h, -h, h], [-h, -h, h], [0, -1, 0]); } else {
      const M = 18; for (let i = 0; i < M; i++) { const a = (i / M) * 6.28318, b = ((i + 1) / M) * 6.28318, A = [Math.sin(a), Math.cos(a)], B = [Math.sin(b), Math.cos(b)]; quad([A[0] / 2, -0.5, A[1] / 2], [B[0] / 2, -0.5, B[1] / 2], [B[0] / 2, 0.5, B[1] / 2], [A[0] / 2, 0.5, A[1] / 2], [[A[0], 0, A[1]], [B[0], 0, B[1]], [B[0], 0, B[1]], [A[0], 0, A[1]]]); quad([0, 0.5, 0], [A[0] / 2, 0.5, A[1] / 2], [B[0] / 2, 0.5, B[1] / 2], [0, 0.5, 0], [0, 1, 0]); }
    }
    return { p: new Float32Array(p), n: new Float32Array(n), x: new Uint16Array(x) };
  }
  function batch(mesh, data) {
    const vao = gl.createVertexArray(), own = [], buf = (t, d) => { const b = gl.createBuffer(); own.push(b); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); }, at = (i, n, st, off, div) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, off); gl.vertexAttribDivisor(i, div); };
    gl.bindVertexArray(vao); buf(gl.ARRAY_BUFFER, mesh.p); at(0, 3, 0, 0, 0); buf(gl.ARRAY_BUFFER, mesh.n); at(1, 3, 0, 0, 0); buf(gl.ELEMENT_ARRAY_BUFFER, mesh.x); buf(gl.ARRAY_BUFFER, new Float32Array(data)); at(2, 4, 44, 0, 1); at(3, 4, 44, 16, 1); at(4, 3, 44, 32, 1); gl.bindVertexArray(null);
    return { n: data.length / 11, draw() { if (!data.length) return; gl.bindVertexArray(vao); gl.drawElementsInstanced(gl.TRIANGLES, mesh.x.length, gl.UNSIGNED_SHORT, 0, data.length / 11); }, free() { gl.deleteVertexArray(vao); own.forEach((b) => gl.deleteBuffer(b)); } };
  }

  // 상자와 기둥으로 안 되는 모양(돔, 조개껍데기 지붕, 동상)은 삼각형을 그대로 씁니다
  function solid(p, n, k) {
    const vao = gl.createVertexArray(), own = [], buf = (i, w, d) => { const b = gl.createBuffer(); own.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, w, gl.FLOAT, false, 0, 0); };
    gl.bindVertexArray(vao); buf(0, 3, p); buf(1, 3, n); buf(4, 3, k); gl.bindVertexArray(null);
    return { n: p.length / 3, draw() { if (!p.length) return; gl.bindVertexArray(vao); gl.vertexAttrib4f(2, 0, 0, 0, 0); gl.vertexAttrib4f(3, 1, 1, 1, 0); gl.drawArrays(gl.TRIANGLES, 0, p.length / 3); }, free() { gl.deleteVertexArray(vao); own.forEach((b) => gl.deleteBuffer(b)); } };
  }

  function open(K, W, { need, phone, pose, tan, ground }) {
    const boxes = [], rounds = [], sp = [], sn = [], sk = [], wood = {}, [c, s, dist, ang] = pose.p, [cx, cz] = pose.c, jets = [];
    const world = (x, z) => { const a = x - cx, b = z - cz; return [c * a + s * b, -s * a + c * b - dist]; };
    let g = 7919; const rnd = () => { g = (Math.imul(g, 48271) + 11) & 0x7fffffff; return g / 0x7fffffff; };
    const put = (list, x, y, z, w, h, d, yaw, type, seed, pitch = 0, taper = 0) => { const p = world(x, z); list.push(p[0], y, p[1], yaw + ang, w, h, d, pitch, type, seed, taper); };
    const api = {
      rnd, phone, W, ground, home: [cx - s * dist, cz + c * dist],
      // y 는 바닥 높이입니다
      box: (x, y, z, w, h, d, yaw = 0, type = 5, seed = rnd(), taper = 0) => put(boxes, x, y + h / 2, z, w, h, d, yaw, type, seed, 0, taper),
      round: (x, y, z, w, h, type = 3, seed = rnd(), d = w, yaw = 0, taper = 0) => put(rounds, x, y + h / 2, z, w, h, d, yaw, type, seed, 0, taper),
      bar: (a, b, t, type = 5, seed = rnd(), t2 = t) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); if (l < 0.01) return; put(boxes, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, t2, t, l, Math.atan2(d[0], d[2]), type, seed, Math.asin(d[1] / l)); },
      // grid[i][j] = [x, y, z] 를 이어 붙인 매끈한 면. out 은 바깥쪽을 정하는 가운데 점입니다
      sheet: (g, type, seed, out) => {
        const at = (i, j) => g[Math.max(0, Math.min(g.length - 1, i))][Math.max(0, Math.min(g[0].length - 1, j))], N = (i, j) => { const a = at(i + 1, j).map((v, k) => v - at(i - 1, j)[k]), b = at(i, j + 1).map((v, k) => v - at(i, j - 1)[k]); let m = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; const l = Math.hypot(...m) || 1, p = at(i, j); m = m.map((v) => v / l); return m[0] * (p[0] - out[0]) + m[1] * (p[1] - out[1]) + m[2] * (p[2] - out[2]) < 0 ? m.map((v) => -v) : m; };
        const put3 = (i, j) => { const [x, y, z] = at(i, j), w = world(x, z), m = N(i, j); sp.push(w[0], y, w[1]); sn.push(c * m[0] + s * m[2], m[1], -s * m[0] + c * m[2]); sk.push(type, seed, 0); };
        for (let i = 0; i < g.length - 1; i++) for (let j = 0; j < g[0].length - 1; j++) [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]].forEach(([p, q]) => put3(i + p, j + q));
      },
      // 돌려 깎은 모양: 아래부터 [반지름, 높이]
      lathe(x, y, z, line, type, seed = 0.5, M = 20) { const g = []; for (let i = 0; i <= M; i++) { const t = (i / M) * 6.28318; g.push(line.map(([r, h]) => [x + Math.sin(t) * Math.max(r, 0.01), y + h, z + Math.cos(t) * Math.max(r, 0.01)])); } api.sheet(g, type, seed, [x, y + line[0][1] - 1, z]); },
      // 나무 한 그루 (y 는 밑동). 가까우면 촘촘한 모형을 씁니다
      tree(x, y, z, h, kind = 1, seed = rnd(), w = kind === 0 ? 0.42 : kind === 3 ? 0.9 : 0.95) { const p = world(x, z), key = (Math.hypot(...p) < (phone ? 110 : kind === 0 ? 280 : 170) * Math.min(1, h / 9) ? 'near' : 'far') + kind; (wood[key] = wood[key] || []).push(p[0], y, p[1], seed * 6.283, h * w, h, h * w, 0, kind, seed, 0); },
      jet: (a, b, side) => { const A = world(a[0], a[2]), B = world(b[0], b[2]), o = world(cx, cz), q = world(cx + side[0], cz + side[1]); jets.push({ uA: [A[0], a[1], A[1]], uB: [B[0], b[1], B[1]], uSide: [q[0] - o[0], 0, q[1] - o[1]] }); },
      // 화면에 들어올 자리인지
      seen: (x, z, pad = 150) => { const [X, Z] = world(x, z), r = -Z; return r > -120 && Math.abs(X) < r * tan * 1.25 + pad + 160 ? r : -1; },
    };
    if (K.builds) K.builds(api, K);
    // 땅의 숲(원뿔)이 비워 둔 가까운 자리에 나무를 심습니다
    if (K.trees) { const { R, mix = [0.5, 0.5], max = 5200, clear, bare } = K.trees, lane = clear && world(clear[0], clear[1]), tall = K.wood[0] * 1.5, cap = phone ? max * 0.35 : max; let st = K.wood[0] * 0.56; const list = [];
      for (let d = 6; d < R; d += st) for (let X = -d * tan - 30; X < d * tan + 30; X += st) { const a1 = X + (rnd() - 0.5) * st * 0.9, b1 = -d + (rnd() - 0.5) * st * 0.9, v = rnd(), e = Math.hypot(a1, b1); if (e > R * (0.74 + 0.26 * rnd()) || e < 6) continue; if (lane) { const l2 = lane[0] ** 2 + lane[1] ** 2, t = Math.min(1.05, (a1 * lane[0] + b1 * lane[1]) / l2); if (Math.hypot(a1 - lane[0] * t, b1 - lane[1] * t) < clear[2]) continue; } // 탑처럼 가려지면 안 되는 것 앞은 비웁니다
        const q = b1 + dist, x = c * a1 - s * q + cx, z = s * a1 + c * q + cz, dn = ground(x, z, 2); if (dn > 0.03 && v < dn * 1.05 && !(bare && ground(x, z, 3) > bare)) list.push([x, z, e]); }
      const keep = Math.min(1, cap / list.length), up = Math.min(1.5, Math.pow(1 / keep, 0.3)); list.forEach(([x, z]) => { if (rnd() > keep) return; const t = rnd(); let k = 0, m = mix[0]; while (t > m && k < mix.length - 1) m += mix[++k]; api.tree(x, ground(x, z) - 0.5, z, tall * (0.62 + 0.55 * rnd()) * (k === 1 || k === 2 ? 0.82 : 1) * up, k); }); }
    const forest = Object.keys(wood).length ? (() => { const M = woods(); return Object.entries(wood).map(([k, d]) => batch(M[k.slice(0, -1)][+k.slice(-1)], d)); })() : [];
    const A = batch(unit(false), boxes), B = batch(unit(true), rounds), C = solid(sp, sn, sk), both = (f) => { f(0); A.draw(); C.draw(); if (B.n) { f(1); B.draw(); } };
    let lit = null, SM = null;
    return {
      count: A.n + B.n + forest.reduce((n, f) => n + f.n, 0),
      shadow(base, key) {
        if (lit && Math.hypot(...lit.map((x, i) => x - key[i])) < 0.004) return { uSM: SM }; lit = key.slice();
        const kd = key[1] < 0.12 ? [key[0], 0.12, key[2]] : key, ext = K.reach || 2400, C0 = [0, 60 + (K.base || 0), -ext * 0.92], lv = look(add3(C0, mul3(kd, 2200)), mul3(kd, -1), Math.abs(kd[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]); SM = mul(new Float32Array([1 / ext, 0, 0, 0, 0, 1 / ext, 0, 0, 0, 0, -1 / 2600, 0, 0, 0, -0.85, 1]), lv);
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadowF); gl.viewport(0, 0, SHN, SHN); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); use(need('buildD', S.buildV, S.plainF)); set({ uVP: SM }); A.draw(); B.draw(); C.draw(); if (forest.length) { use(need('woodD', S.woodV, S.plainF)); set({ uVP: SM, uT: base.uT, uWind: base.uWind }); forest.forEach((f) => f.draw()); } gl.disable(gl.DEPTH_TEST); return { uSM: SM };
      },
      draw(all, VP) { use(need('build', S.buildV, S.buildF)); set({ ...all, uVP: VP }); both((r) => set({ uRound: r })); if (forest.length) { use(need('wood', S.woodV, S.woodF)); set({ ...all, uVP: VP }); forest.forEach((f) => f.draw()); } },
      veil(all, VP) {
        if (!jets.length || all.uLit < 0.05 || all.uSnow > 0.3) return; gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); use(need('jet', S.jetV, S.jetF)); set({ ...all, uVP: VP }); gl.bindVertexArray(none); jets.forEach((j) => { set(j); gl.drawArrays(gl.TRIANGLES, 0, 2160); }); gl.disable(gl.BLEND); gl.depthMask(true);
      },
      free() { [A, B, C, ...forest].forEach((x) => x.free()); },
    };
  }
  window.LandBuilds = { open };
})();
