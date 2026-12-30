// 세계의 장소들. korea.js 의 셰이더에 땅을 네 가지 더합니다: 18 도시(강, 해안, 섬, 공원을 자료로 받음), 19 기자, 20 후지산, 21 산토리니.
(() => {
  'use strict';
  const S = window.LandShaders; if (!S || !S.placeF) return;
  const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('globe: ' + a.slice(0, 50)); return s.replace(a, () => b); };
  /* 도시의 물과 땅: 굵기가 변하는 선분을 모아 만듭니다. (x1,z1,x2,z2), (r1,r2,종류) — 0 물, 1 섬, 2 공원(네모), 3 모래밭 */
  // 오래된 도시는 구역마다 길의 방향이 다릅니다. 건물을 놓는 쪽(LandTurn)과 같은 식이어야 길과 건물이 맞습니다.
  const TURN = `vec2 turn(vec2 q){if(uTurn<.01)return q;vec2 i=floor((q+260.*sin(q.yx/700.))/1400.);float a=mod(i.x*3.+i.y*5.+70.,7.)/7.*uTurn-uTurn*.43;return vec2(cos(a)*q.x+sin(a)*q.y,cos(a)*q.y-sin(a)*q.x);}
`;
  const FORM = `
uniform vec4 uForm[64];uniform vec4 uLook;uniform float uTurn;
${TURN}float form(vec2 q,out float park,out float sand,out float lawn){float w=1e5;park=0.;sand=0.;lawn=0.;
  for(int i=0;i<32;i++){vec4 a=uForm[i*2],b=uForm[i*2+1];if(b.x<=0.)break;vec2 d=a.zw-a.xy;float l=dot(d,d),t=l>0.?dot(q-a.xy,d)/l:0.;
    if(b.z>1.5&&b.z<2.5){float L=sqrt(l),al=abs(t-.5)*L-L*.5,ac=abs(dot(q-a.xy,vec2(-d.y,d.x))/L)-b.x;park=max(park,smoothstep(6.,-6.,max(al,ac)));if(b.w>0.)lawn=max(lawn,smoothstep(3.,-3.,max(al,ac+b.x-b.w)));continue;}
    t=clamp(t,0.,1.);float e=length(q-a.xy-d*t)-mix(b.x,b.y,t);if(b.z>3.5){lawn=max(lawn,2.*smoothstep(8.,-8.,e+fb(q/40.,2)*30.));continue;}if(b.z<.5)w=min(w,e);else if(b.z<1.5)w=max(w,-e);else sand=max(sand,smoothstep(20.,-20.,e));}
  return w;}
`;
  let H = S.placeF; H = swap(H, 'void main(){', FORM + 'void main(){');
  H = swap(H, '  }else{\n    float base=uKind==16?12.:8.;', `  }else if(uKind==18){
    float g=hills(q,n,.1,ero),dm=0.;for(int i=0;i<14;i++){vec4 a=uHill[i];if(a.w>=0.)continue;vec2 e=q-a.xy+vec2(fb(n/210.+float(i),4),fb(n/210.+7.,4))*a.z*.30;float d=length(e)/a.z;if(d<1.25){float k=pow(max(1.-pow(d,2.3),0.),.62),y=-a.w*k*(1.+fb(n/70.,3)*.12)+26.*smoothstep(1.25,.8,d);if(y>g){g=y;dm=smoothstep(.0,.12,k);}}}
    float rf=length(q),ring=smoothstep(uLook.y,uLook.y*1.6,rf+fb(n/2600.,3)*2600.);if(ring>0.&&uLook.x>0.){float g2=rock(n/2600.,3.3,.11,ero);g=max(g,ring*max(uLook.x*(.35+g2),0.));}
    float pk,sd,lw,w=form(q,pk,sd,lw)+fb(n/190.,3)*uLook.z;h=8.+g;dens=smoothstep(9.,26.,g);vec2 g0=abs(fract(turn(q)/96.)-.5)*96.;float ed=max(g0.x,g0.y);dens=max(dens,.62*step(33.,ed)*step(ed,41.)*step(px,5.)*uLook.w);
    float sn=sd*smoothstep(95.,70.,w)*(1.-smoothstep(4.,14.,g));dens*=1.-smoothstep(130.,95.,w)*sd*(1.-smoothstep(4.,14.,g));dens=max(dens*(1.-min(lw,1.)*step(g,9.)),pk*max(1.-lw,0.)*(.55+.4*smoothstep(-.12,.10,fb(n/120.,3))));h=mix(h,2.2+5.*smoothstep(0.,95.,w),sn);
    h=mix(-9.,h,smoothstep(-7.,7.,w));dens*=smoothstep(4.,14.,w)*(1.-smoothstep(1.,2.,lw))*(1.-smoothstep(.30,.75,dm)*smoothstep(.55,.2,fb(n/160.,3)+.45));mat=sn-max(pk,(1.-smoothstep(46.,58.,w))*(1.-sn)*.75);
  }else if(uKind==19){
    // 기자: 고원 위의 피라미드 셋과 작은 피라미드들, 동쪽은 나일강 골짜기
    float east=smoothstep(520.,900.,q.x+fb(n/420.,4)*260.+q.y*.12);float du=fb(n/1500.,4);h=58.+du*46.+fb(n/210.,4)*9.+smoothstep(500.,-6000.,q.x)*70.;
    float dn=q.x*.35+q.y+fb(n/700.,3)*520.;h+=(1.-east)*smoothstep(1100.,2600.,length(q-vec2(-250.,250.)))*(24.*pow(1.-abs(fract(dn/360.)-.5)*2.,1.6)+abs(fract(dn/92.+.3)-.5)*5.);h=mix(h,60.+fb(n/160.,3)*3.,smoothstep(1500.,900.,length((q-vec2(-250.,260.))*vec2(1.,.9))));h=mix(h,20.+fb(n/600.,3)*3.,east);
    vec4 py[9]=vec4[](vec4(0.,0.,115.,146.),vec4(-334.,354.,107.,143.),vec4(-574.,738.,52.,65.),vec4(150.,-50.,24.,30.),vec4(150.,5.,24.,30.),vec4(150.,60.,24.,30.),vec4(-520.,836.,20.,28.),vec4(-575.,836.,20.,26.),vec4(-630.,836.,20.,24.));
    for(int i=0;i<9;i++){vec2 e=abs(q-py[i].xy);float m=max(e.x,e.y),k=1.-m/(py[i].z*.94);if(k>0.){float ru=fb(n/7.,3)*1.0*smoothstep(3.,1.,px)+fb(n/23.,3)*1.1;float yy=57.+py[i].w*.94*min(k,i==0?.955:1.)+ru*(1.-smoothstep(.72,.76,k)*(i==1?.8:0.));if(yy>h){h=yy;mat=1.;}}else if(m<py[i].z*1.35)h=mix(h,58.,smoothstep(1.35,1.05,m/py[i].z));}
    // 스핑크스
    vec2 sp=(q-vec2(505.,372.));if(abs(sp.x)<60.&&abs(sp.y)<40.){h=mix(h,46.,smoothstep(40.,34.,abs(sp.y))*smoothstep(60.,50.,abs(sp.x)));}
    float nl=abs(q.x-7800.-500.*sin(q.y/2600.))-330.;h=mix(4.,h,smoothstep(-20.,20.,nl));mat=mat>.5?mat:-east;dens=smoothstep(.7,.95,east)*smoothstep(-.02,.10,fb(n/260.,4))*.55;
  }else if(uKind==20){
    // 후지산: 밑으로 갈수록 완만해지는 원뿔, 앞에는 호수와 낮은 산
    vec2 w=q+vec2(fb(n/1900.,4),fb(n/1900.+9.,4))*420.;float r0=length(w),a=atan(w.y,w.x);float rib=1.-abs(fb(vec2(a*9.,r0/5200.)+3.,4))*2.4,cr=min(r0,900.-r0*.5);
    float cone=2930.*exp(-max(r0-330.,0.)/3750.);h=850.+cone-90.*smoothstep(330.,120.,r0)+rib*(58.*smoothstep(300.,1500.,r0)*smoothstep(8200.,2600.,r0))+fb(n/600.,4)*40.;h+=210.*exp(-dot(q-vec2(2350.,900.),q-vec2(2350.,900.))/700000.);
    vec2 k0=(q-vec2(-250.,12700.))+vec2(fb(n/900.,4),fb(n/900.+5.,4))*900.;float ld=length(k0*vec2(.40,1.))-1250.;h=mix(836.+fb(n/300.,3)*9.,h,smoothstep(150.,3000.,ld));
    float g=rock(n/2500.,3.4,.12,ero);float md=smoothstep(9800.,12600.,q.y+fb(n/1500.,3)*1300.)*smoothstep(1500.,3300.,abs(q.x+300.)+fb(n/900.,3)*900.)+smoothstep(7500.,12000.,abs(q.x))*.8*smoothstep(1000.,7000.,q.y);h+=clamp(md,0.,1.3)*max(140.+g*640.,0.);h+=smoothstep(-6000.,-15000.,q.y)*max(300.+g*900.,0.);
    ld=max(ld,-(length((k0-vec2(500.,150.))*vec2(.8,1.))-170.));h=mix(812.,max(h,832.),smoothstep(-60.,60.,ld));
    vec2 pg=q-vec2(150.,15060.);float ph=exp(-dot(pg*vec2(.62,1.),pg*vec2(.62,1.))/19000.);h+=88.*ph;
    float ch=(ld>0.?1.:0.)*(1.-smoothstep(0.,.2,md))*(1.-smoothstep(.02,.10,ph));mat=ch*smoothstep(7200.,9500.,q.y);dens=(1.-.93*smoothstep(1300.,500.,ld)*(1.-smoothstep(.05,.25,md)))*smoothstep(2550.,2150.,h)*smoothstep(-.10,.08,fb(n/700.,4)+md*.4-.30*ch*smoothstep(9300.,10600.,q.y)+.30);dens=max(dens,.85*smoothstep(.10,.25,ph)*smoothstep(13.,19.,length(pg))*smoothstep(34.,18.,pg.y));if(pg.y>22.&&ph>.12)dens=0.;lv=length(k0*vec2(.40,1.))<1900.?uLake:0.;
  }else if(uKind==21){
    // 산토리니: 서쪽은 화산이 무너져 생긴 절벽, 동쪽은 완만한 비탈
    float c=700.*sin(q.y/2300.+.9)-250.*sin(q.y/900.)+fb(n/420.,4)*260.,s=q.x-c;float top=235.+95.*sin(q.y/1500.+1.)+fb(n/500.,3)*50.;float rb=fb(vec2(q.y/46.,s/260.),4),st=(s+rb*70.)/230.;
    float cl=smoothstep(0.,1.,clamp(st,0.,1.));float y=cl;float band=5.;y=(floor(y*band)+smoothstep(.25,.95,fract(y*band)))/band;y=mix(cl,y,.55);h=mix(-26.,top,y)+rb*22.*y;h=mix(h,h*exp(-max(s-300.,0.)/2100.)-4.,smoothstep(240.,500.,s));h=mix(h,-26.,smoothstep(3300.,3900.,s+fb(n/700.,4)*500.));
    h=mix(h,-26.,smoothstep(-3050.,-3250.,q.y+fb(n/200.,3)*120.));vec2 v0=q-vec2(-2500.,900.)+vec2(fb(n/300.,4),fb(n/300.+4.,4))*300.;float vd=length(v0)/820.;float vh=-26.+(26.+96.*pow(max(1.-vd,0.),.8)+abs(fb(n/70.,4))*40.)*smoothstep(1.02,.93,vd);h=max(h,vh);
    vec2 t0=q-vec2(-4300.,-2600.)+vec2(fb(n/500.,4),fb(n/500.+4.,4))*500.;float td=length(t0*vec2(1.,.55))/950.;h=max(h,-26.+(26.+210.*pow(max(1.-td,0.),.5))*smoothstep(1.02,.90,td));mat=step(vd,1.)*step(.0,vh+20.);dens=0.;
  }else{
    float base=uKind==16?12.:8.;`);
  H = swap(H, '  float under=step(h,lv);', '  if(uKind>17)dens=dens<.2?0.:max(dens,.38);\n  float under=step(h,lv);');
  S.placeF = H;
  S.coverK = swap(S.coverK, 'if(uKind==15&&c.a>.4||', 'if(uKind==15&&c.a>.4||uKind==21||');

  S.coverK = swap(S.coverK, 'o=vec4(c.r+t,', 'if(uKind==18){float H=uWood.x*1.5;t=H*.85*sqrt(clamp(t/H,0.,1.));}o=vec4(c.r+t,'); // 도시의 나무는 둥근 활엽수
  let L = S.landK;
  L = swap(L, '  }else{\n    float ct=1.-smoothstep(5.,24.,', `  }else if(uKind==19){
    float wv=texture(uTex,vec3(W.xz/420.,.2)).r*2.6,rf=smoothstep(1500.,250.,D),cr=W.x*.82+W.z*.57,rp=sin(cr*.62+wv*9.+texture(uTex,vec3(W.xz/61.,.6)).r*7.),r2=sin(cr*.083+wv*7.);
    b=mix(vec3(.43,.315,.195),vec3(.57,.435,.285),n1*.55+n2*.45)*mix(.80,1.06,smoothstep(.40,.60,texture(uTex,vec3(W.xz/1300.,.8)).r*.7+n2*.3))*(1.+.055*rp*rf*(1.-smoothstep(.6,2.5,fwidth(cr*.62)))+.05*r2);b=mix(b,vec3(.40,.30,.205),smoothstep(.56,.74,texture(uTex,W/210.).b)*.30);b*=.93+.14*n4;
    // 유적 둘레는 돌 부스러기로 조금 어둡고, 그 사이로 아스팔트 길이 지납니다
    float ruin=smoothstep(330.,150.,length((Q-vec2(170.,-20.))*vec2(.8,1.)))+smoothstep(260.,120.,length((Q-vec2(-250.,-20.))*vec2(1.,.8)));b=mix(b,vec3(.36,.275,.19)*(.7+.6*n3),clamp(ruin,0.,1.)*.45);
    {vec2 pt[10]=vec2[](vec2(620.,-330.),vec2(210.,-230.),vec2(-170.,-200.),vec2(-420.,60.),vec2(-520.,420.),vec2(-790.,560.),vec2(-900.,860.),vec2(-600.,1010.),vec2(-60.,760.),vec2(430.,520.));float dr=1e5,al=0.;for(int i=0;i<9;i++){vec2 A=pt[i],B=pt[i+1]-A,q=Q+vec2(sin(Q.y/90.),cos(Q.x/110.))*14.-A;float t=clamp(dot(q,B)/dot(B,B),0.,1.),dd=length(q-B*t);if(dd<dr){dr=dd;al=t*length(B);}}float aa=max(D*.0011,.5);b=mix(b,b*.86,smoothstep(17.+aa,8.,dr)*.6);b=mix(b,vec3(.215,.190,.165)*(.85+.3*n4),smoothstep(4.+aa,4.-aa,dr)*min(1.,4./aa)*.85);b=mix(b,vec3(.55,.52,.45),smoothstep(.35+aa*.5,.1,dr)*step(.5,fract(al/9.))*min(1.,.35/aa));e+=uLit*vec3(1.,.62,.28)*.42*smoothstep(15.,0.,dr)*exp(-pow((fract(al/46.)-.5)*5.2,2.));}
    if(mt>.5){float c0=P.y/1.45,fw=fwidth(c0),cs=mix(smoothstep(.0,.30,abs(fract(c0)-.5)),.62,smoothstep(.3,.9,fw));float bl=texture(uTex,vec3(W.x/7.,W.y/3.,W.z/7.)).a;b=mix(vec3(.40,.29,.18),vec3(.60,.46,.30),n3*.6+bl*.4)*(.62+.44*cs)*(.82+.32*n5);if(mt>1.5)b=vec3(.66,.555,.41)*(.86+.2*n4);}
    float gr=clamp(-mt,0.,1.);if(gr>.01){vec2 id;vec2 fq=floor(Q/vec2(170.,110.));float fr=fract(sin(dot(fq,vec2(12.98,78.23)))*43758.5);vec3 fd=mix(vec3(.055,.115,.028),vec3(.13,.155,.05),fr);fd=mix(fd,vec3(.30,.225,.14),step(.62,fr)*.8);b=mix(b,fd*(.8+.4*n4),gr);}
    b=mix(b,vec3(.035,.062,.022)*(.5+wood),smoothstep(.10,.30,wood));e+=uLit*step(.5,mt)*vec3(1.,.66,.30)*.16*smoothstep(230.,60.,P.y)+uLit*gr*vec3(1.,.62,.3)*.03*smoothstep(.5,.7,n3)*smoothstep(1500.,3200.,D);
  }else if(uKind==20){
    float r0=length(Q);b=mix(vec3(.125,.085,.075),vec3(.225,.155,.130),n2)*(.70+.6*n3)*(.75+.5*n5);b=mix(b,mix(grass,vec3(.10,.115,.05),.4),smoothstep(2450.,1900.,P.y+(n2-.5)*500.));
    float sl=mix(2150.,3000.,uWarm)-uSnow*1300.;float a0=atan(Q.y,Q.x),st=texture(uTex,vec3(a0*2.1,r0/9000.,.4)).b+.5*texture(uTex,vec3(a0*6.3,r0/5000.,.7)).b;float sn=smoothstep(sl-240.,sl+260.,P.y+(st-.75)*1250.)*step(P.y,4200.);b=mix(b,vec3(.84,.88,.94),sn*.97);sp=sn*.2;
    float tn=clamp(mt,0.,1.);vec2 g1=abs(fract(Q/vec2(64.,52.))-.5);b=mix(b,mix(mix(vec3(.15,.15,.09),vec3(.075,.115,.038),smoothstep(.38,.55,n2)),vec3(.08),smoothstep(.45,.47,max(g1.x,g1.y))*.7),tn*(1.-smoothstep(.1,.3,wood)));
    vec3 lf=leaf;float ck=uWarm>.62?smoothstep(.50,.60,texture(uTex,W/300.).r*.6+n4*.4)*smoothstep(1050.,900.,P.y):0.;lf=mix(lf,vec3(.60,.30,.36)*(.7+.6*n4),ck*.9);b=mix(b,lf,smoothstep(.10,.30,wood)*(1.-sn));e=uLit*tn*vec3(1.,.70,.40)*.05*smoothstep(.45,.6,n3)*(1.-smoothstep(.10,.30,wood))*smoothstep(1800.,5200.,D);
  }else if(uKind==21){
    float y=P.y+n1*36.+n2*16.;float bd=texture(uTex,vec3(y/170.,.3,.5)).r,th=texture(uTex,vec3(.2,y/44.,.7)).r;b=mix(vec3(.17,.105,.075),vec3(.36,.22,.145),smoothstep(.36,.62,bd));b=mix(b,vec3(.46,.39,.31),smoothstep(.58,.70,th)*.7);b=mix(b,vec3(.10,.075,.065),smoothstep(.42,.32,th)*.6);b*=(.60+.6*n3)*(.70+.6*n5);
    vec3 sc=mix(vec3(.36,.30,.20),vec3(.19,.20,.09),smoothstep(.45,.62,n2+uWarm*.1))*(.75+.5*n4);vec2 tg=floor((Q+n1*300.)/vec2(120.,70.));sc*=.8+.4*fract(sin(dot(tg,vec2(12.98,78.23)))*43758.5);b=mix(b,sc,smoothstep(.72,.92,up)*smoothstep(20.,60.,P.y));b=mix(b,vec3(.050,.045,.043)*(.6+.9*n3),clamp(mt,0.,1.));b=mix(b,vec3(.07,.055,.048),smoothstep(9.,2.,P.y));
  }else{
    float ct=1.-smoothstep(5.,24.,`);
  L = swap(L, 'if(uKind<16||wood>.1||mt<-.3)', 'if(uKind<16||uKind>18||wood>.1||mt<-.3)');
  L = swap(L, 'if(uKind==16){vec3 q4', 'if(uKind==16||uKind==18&&uSurf<=.5){vec3 q4');
  L = L.replaceAll('uKind==10||uKind==13||uKind==17', 'uKind==10||uKind==13||uKind==17||uKind==21||uKind==18&&uSurf>.5');
  L = swap(L, 'if(uKind==17)body=', 'if(uKind==18||uKind==20)body=mix(uSea,uShoal,shal)*li;if(uKind==19)body=vec3(.045,.060,.045)*li;if(uKind==21)body=mix(vec3(.003,.040,.095),vec3(.02,.17,.22),shal)*li;if(uKind==17)body=');
  L = swap(L, 'if(uKind>=16&&uLit>.01&&', 'if(uKind>=16&&uKind<19&&uLit>.01&&');
  L = swap(L, 'c+=uLit*F*1.5*sin(f*3.1416)', 'c+=uLit*F*(uKind==18?.95:1.5)*sin(f*3.1416)');
  L = swap(L, 'uniform sampler2D uNrm,', TURN.replace('vec2 turn', 'uniform vec3 uSea,uShoal;uniform float uSurf,uTurn;vec2 turn') + 'uniform sampler2D uNrm,');
  L = swap(L, 'P.y-(uKind==16?12.:8.));', 'P.y-(uKind==16?12.:8.));if(uKind==18)Q=turn(Q);');
  L = swap(L, "if(uKind==11){vec2 K=toPlace(vP.xz)", "if(uKind==20)wet=vP.y<uLake+.6&&toPlace(vP.xz).y>9000.?1.:0.;if(uKind==11){vec2 K=toPlace(vP.xz)");
  L = swap(L, 'uKind==14?.7:2.2)*det', 'uKind==14?.7:uKind==19?.22:2.2)*det');
  // 사막의 노을: 거친 모래알이 낮은 햇빛을 받아 붉게 물들고, 피라미드가 긴 그림자를 끕니다
  L = swap(L, 'vec3 c=b*(am+uKeyC*l*sh*cs*(.35+.65*ao)+bo);', 'if(uKind==19){float g=smoothstep(.30,.05,uSun.y)*smoothstep(-.10,.0,uSun.y);l=mix(l,sqrt(max(dot(N,uKey)+.03,0.))*.78,g);am*=mix(vec3(1.),vec3(1.0,.70,.54),g);}vec3 c=b*(am+uKeyC*l*sh*cs*(.35+.65*ao)+bo);');
  L = swap(L, 'vec3 ground(', 'float sandShade(vec3 P){if(uIsles<.5)return 1.;vec4 q=uSM*vec4(P,1.);vec3 s=q.xyz*.5+.5;if(any(lessThan(s,vec3(0)))||any(greaterThan(s,vec3(1))))return 1.;float a=0.,t=mix(1.1,2.7,smoothstep(.30,.07,uSun.y))/2048.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++)a+=texture(uShadow,vec3(s.xy+vec2(x,y)*t,s.z-.0016));return a/25.;}\nvec3 ground(');
  L = swap(L, 'float sh=texture(uSha,u).r*isleShade(P);', 'float sh=uKind==19?sandShade(P):texture(uSha,u).r*isleShade(P);');
  // 먼 땅은 하늘에 녹아듭니다
  L = swap(L, 'o=vec4(air(c,V,D,vP.y),D);', 'c=air(c,V,D,vP.y);if(uKind>17)c=mix(c,skyBase(normalize(vec3(V.x,.012,V.z))),smoothstep(9000.,25000.,D)*(uKind==20?.0:.92));o=vec4(c,D);');
  // 바위산은 숲 대신 화강암 빛
  L = swap(L, 'vec3 rk=mix(vec3(.30,.28,.25),vec3(.50,.46,.41),n2)*(.55+.7*n5);', 'vec3 rk=mix(vec3(.30,.28,.25),vec3(.50,.46,.41),n2)*(.55+.7*n5);if(uKind==18){float sk=texture(uTex,vec3(W.x/40.,W.y/420.,W.z/40.)).b;rk=mix(vec3(.17,.145,.125),vec3(.36,.31,.27),n2)*(.5+.75*sk);b=mix(b,rk,smoothstep(.72,.52,up)*smoothstep(30.,70.,P.y));}');
  S.landK = L;

  window.LandTurn = (T) => (x, z) => { const f = (p, q) => Math.floor((p + 260 * Math.sin(q / 700)) / 1400), i = f(x, z), j = f(z, x); return { id: i * 1000 + j, a: T ? ((((i * 3 + j * 5 + 70) % 7) + 7) % 7) / 7 * T - T * 0.43 : 0 }; };
  // 자료와 같은 모양을 자바스크립트에서도 재서, 물 위나 공원에 건물을 놓지 않습니다.
  window.LandForm = (list) => (x, z) => {
    let w = 1e5, park = false, sand = false;
    for (const [x1, z1, x2, z2, r1, r2, t] of list) {
      const dx = x2 - x1, dz = z2 - z1, l = dx * dx + dz * dz; let k = l ? ((x - x1) * dx + (z - z1) * dz) / l : 0;
      if (t === 2) { const L = Math.sqrt(l); if (Math.abs(k - 0.5) * L < L / 2 + 34 && Math.abs((x - x1) * -dz + (z - z1) * dx) / L < r1 + 34) park = true; continue; }
      k = Math.min(1, Math.max(0, k)); const e = Math.hypot(x - x1 - dx * k, z - z1 - dz * k) - (r1 + (r2 - r1) * k);
      if (t === 0) w = Math.min(w, e); else if (t === 1) w = Math.max(w, -e); else if (e < 0) sand = true;
    }
    return { w, park, sand };
  };
})();
