// 한국의 장소들. 땅의 뼈대는 알려진 높이와 크기를 따르고, 잔결만 노이즈로 채웁니다. 좌표는 미터, x는 동쪽, y는 남쪽입니다.
(() => {
  'use strict';
  const S = window.LandShaders; if (!S) return;
  const HEAD_OF = S.heightF.slice(0, S.heightF.indexOf('void main(){')), POSE = `
uniform vec4 uPose;uniform vec2 uCenter;vec2 toPlace(vec2 p){p.y+=uPose.z;return vec2(uPose.x*p.x-uPose.y*p.y,uPose.y*p.x+uPose.x*p.y)+uCenter;}
`;
  // 성산일출봉 10, 백록담 11, 울산바위 12, 독도 13, 순천만 14, 보성 15, 서울 16, 부산 17
  S.placeF = HEAD_OF + POSE + `
uniform vec4 uHill[14];
float cap(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
float tea(vec2 q){float x=q.x-60.*sin(q.y/190.);return 62.*smoothstep(8.,250.,abs(x+18.))+24.*fb(q/210.+3.,2)+13.*sin(q.y/62.+x/90.)*smoothstep(20.,130.,abs(x))+.035*max(-q.y,0.);}
float hills(vec2 q,vec2 n,float rough,out float ero){float s=0.;ero=0.;float m=0.;for(int i=0;i<14;i++){vec4 a=uHill[i];if(a.w<=0.)continue;float d=length((q-a.xy)+vec2(fb(n/520.+float(i),3),fb(n/520.+9.,3))*a.z*.32)/a.z;if(d<1.4){float k=pow(max(1.-d*d*.62,0.),2.2);m=max(m,k);s=max(s,a.w*k);}}
  if(m>.001){float r=rock(n/1500.,3.4,.12,ero);s*=1.+(r*.9+ero*.13)*smoothstep(.02,.4,m);}return max(s,0.);}
void main(){
  vec2 p=toWorld(v),q=toPlace(p),n=q+uSeed;float r=uMap.w-p.y,px=r*uMap.y/2048.,h=0.,ero=0.,mat=0.,dens=1.,lv=uLake;
  if(uKind==10){
    vec2 w=q+vec2(fb(n/170.,4),fb(n/170.+9.,4))*46.;float a=atan(w.y,w.x),d=length(w*vec2(1.,1.12)),R=248.,west=smoothstep(-.15,.75,-cos(a-.42));
    float teeth=1.-abs(fract(a*5.4+fb(n/70.,2)*.9)-.5)*2.,rim=139.+13.*sin(a*2.+.9)+teeth*21.+fb(n/30.,3)*34.;
    float in1=smoothstep(R-112.,R-6.,d);float ins=mix(91.+fb(n/80.,3)*7.,rim,in1*in1*(1.4-.4*in1));
    float s=max(d-R,0.),rib=fb(vec2(a*17.,d/190.)+4.,3);float sea=mix(rim,36.+fb(n/140.,3)*74.,smoothstep(0.,66.,s+rib*32.));sea=mix(sea,-16.,smoothstep(58.+60.*fb(n/210.+2.,2),165.,s+rib*40.));
    float gr=mix(mix(rim,8.,1.-pow(1.-clamp(s/330.,0.,1.),2.2)),-16.,smoothstep(250.,400.,s+rib*60.));float o1=mix(sea,gr,west);h=d<R?ins:o1;h+=(1.-west)*smoothstep(0.,30.,s)*fb(n/16.,3)*9.*smoothstep(-10.,20.,h);
    float ld=min(min(cap(q,vec2(-330.,-120.),vec2(-880.,-520.))-330.,cap(q,vec2(-900.,-420.),vec2(-1750.,240.))-75.),q.x+2150.+300.*sin(q.y/1500.))+fb(n/300.,5)*190.;
    float low=mix(-16.,7.,smoothstep(34.,-26.,ld))+smoothstep(-300.,-1500.,ld)*(34.+fb(n/900.,4)*60.);float inl=smoothstep(40.,-10.,ld);
    vec2 id;float e,c=cell(q/1500.,id,e);if(q.x<-2700.){low+=step(.45,hh(id))*(60.+80.*hh(id+4.))*pow(max(1.-c*2.6,0.),1.4);vec2 hq=(q-vec2(-23500.,5200.))/vec2(8200.,10500.);low+=1180.*exp(-pow(dot(hq,hq),.72)*2.1)+150.*smoothstep(-4000.,-15000.,q.x);}
    vec2 u=(q-vec2(2500.,-3000.))+fb(n/400.,4)*260.;float ud=length(u*vec2(.62,1.)*mat2(.8,.6,-.6,.8))/1050.;float ul=mix(-16.,18.+fb(n/300.,3)*16.,smoothstep(1.,.93,ud))+112.*exp(-dot(u-vec2(150.,700.),u-vec2(150.,700.))/90000.)*step(ud,1.);
    {vec2 f1;float f2,f3=cell(q/88.+fb(n/300.,2),f1,f2);float bd=smoothstep(.035,.075,f2);mat=inl*smoothstep(R+230.,R+300.,d)*(.12+.88*hh(f1+9.))*bd;low+=inl*(1.-bd)*1.6;}dens=mix(smoothstep(.0,.25,fb(n/190.,3)+west*.12)*smoothstep(R-60.,R+20.,d),.8*smoothstep(.10,.26,fb(n/330.+7.,3)),smoothstep(R+200.,R+320.,d));h=max(max(h,low),ul);h=min(h,181.);
  }else if(uKind==11){
    vec2 w=q+vec2(fb(n/240.,4),fb(n/240.+9.,4))*62.;w.y*=1.42;float a=atan(w.y,w.x),d=length(w),R=292.,ws=smoothstep(-.55,.6,-cos(a+.5));
    float rib=fb(vec2(a*13.,d/260.)+2.,4),rim=1886.+48.*ws+16.*sin(a*3.)+fb(n/46.,4)*40.+rib*22.;
    float i0=mix(70.,190.,ws),k=smoothstep(i0,R,d+rib*30.*ws);h=mix(1845.+fb(n/90.,3)*7.,rim,mix(k,k*k*(1.6-.6*k),.5));
    float s=max(d-R,0.);if(d>R){float cl=ws*.9+.1*sin(a*2.);h=rim-cl*165.*smoothstep(4.,95.,s+rib*46.)-(1.-cl)*52.*smoothstep(0.,260.,s)-680.*(1.-exp(-s/2300.))-1080.*(1.-exp(-s/8800.));float g=rock(n/2100.,3.6,.12,ero);h+=g*230.*smoothstep(60.,1500.,s)+ero*26.*smoothstep(0.,400.,s);
      vec2 id;float e,c=cell(q/1700.,id,e),z=hh(id+2.);h+=smoothstep(3200.,5200.,s)*step(.35,z)*(70.+130.*z)*(pow(max(1.-c*2.7,0.),1.2)-.45*smoothstep(.11,.02,c));}
    float ld=length((q-vec2(118.,18.))*vec2(1.,1.25)+fb(n/60.,3)*26.);h-=9.*smoothstep(74.,46.,ld)*step(d,R);lv=ld<150.&&d<R?uLake:0.;dens=smoothstep(500.,1500.,s);mat=ws*smoothstep(0.,1.,k);
  }else if(uKind==12){
    float s=q.x,t=q.y+130.*sin(s/640.)+fb(n/260.,4)*90.;float b1=rock(n/2500.,3.4,.12,ero);
    h=470.+b1*330.+190.*exp(-abs(t)/520.)*smoothstep(1900.,700.,abs(s))+ero*22.;h+=smoothstep(900.,6200.,q.y)*(560.+b1*620.)*smoothstep(7500.,1500.,q.x);h-=smoothstep(2600.,9500.,q.x)*640.;h-=smoothstep(-600.,-3000.,q.y)*150.;
    float env=smoothstep(1040.,900.,abs(s)),pk=.60+.40*pow(abs(cos(s/335.*1.5708+.5)),.55);vec2 id,i2;float e,e2;
    float c=cell(vec2(s/118.,t/92.)+fb(n/140.,3)*.55,id,e),k=hh(id+5.),c2=cell(vec2(s/43.,t/40.)+fb(n/50.,3)*.5+7.,i2,e2),k2=hh(i2);
    float hw=122.+34.*sin(s/210.)+fb(n/70.,4)*70.;float body=smoothstep(hw+16.,hw-20.,abs(t))*env;
    float top=(118.+112.*pk)*(.70+.30*k)*sqrt(max(1.-c*c*1.55,.04))+34.*k2*sqrt(max(1.-c2*c2*1.7,0.))+fb(vec2(s/15.,t/60.),3)*20.;
    float skirt=smoothstep(330.,90.,abs(t))*env;h+=skirt*46.+body*top;vec2 i3;float e3,c3=cell(n/105.,i3,e3);h+=(1.-body)*skirt*step(.62,hh(i3))*52.*sqrt(max(1.-c3*c3*9.,0.));h-=body*(1.-abs(fb(vec2(s/26.,t/22.),3))*3.2)*7.;mat=body;dens=1.-body*.93;
  }else if(uKind==13){
    h=-26.+fb(n/120.,3)*8.;vec2 w=q+vec2(fb(n/90.,4),fb(n/90.+9.,4))*44.;
    vec2 a=(w-vec2(-232.,-30.))*mat2(.86,.5,-.5,.86);float d=length(a*vec2(1.,.80))/158.,rg=1.-abs(fb(n/75.,4))*2.4;float r1=rock(n/330.,3.2,.16,ero);float ws=-26.+(178.*pow(max(1.-d*.90,0.),.86)+rg*20.+r1*64.+ero*26.+14.)*smoothstep(1.03,.93,d);
    vec2 b=(w-vec2(222.,42.))*mat2(.82,-.57,.57,.82);d=length(b*vec2(.86,1.10))/150.;float ea=-26.+(122.*pow(max(1.-pow(max(d,0.),2.6),0.),.62)+fb(n/42.,4)*30.+r1*30.+ero*20.)*smoothstep(1.03,.93,d);ea-=78.*smoothstep(33.,15.,length(w-vec2(262.,18.)));
    h=max(h,max(ws,ea));vec4 rk[7]=vec4[](vec4(-300.,-262.,34.,99.),vec4(-22.,-205.,21.,45.),vec4(16.,-168.,10.,26.),vec4(-6.,96.,9.,33.),vec4(-420.,70.,17.,20.),vec4(120.,-150.,14.,17.),vec4(392.,-60.,15.,22.));
    for(int i=0;i<7;i++){float e=length((q-rk[i].xy)*(1.+.3*fb(n/18.+float(i),3)))/rk[i].z;h=max(h,-26.+(rk[i].w+26.)*smoothstep(1.35,.45,e+fb(n/9.,3)*.4));}
    h+=smoothstep(-6.,10.,h)*(fb(n/11.,3)*9.-abs(fb(n/27.+3.,3))*22.+3.);h=min(h,168.);dens=0.;mat=smoothstep(.0,.16,fb(n/60.+4.,4)+.05);
  }else if(uKind==14){
    float c=165.*sin(q.y/215.+.4)*smoothstep(150.,-250.,q.y)*smoothstep(-2300.,-900.,q.y)+70.*sin(q.y/520.),dx=q.x-c,hw=26.+max(-q.y,0.)*.020+smoothstep(-900.,-3200.,q.y)*900.;float bank=abs(dx)+fb(n/70.,4)*26.;
    float mud=1.5+fb(n/130.,4)*1.1;float creek=smoothstep(.030,.004,abs(fb(n/240.+2.,4)))+.8*smoothstep(.030,.004,abs(fb(n/95.+6.,3)))*smoothstep(200.,60.,bank-hw);
    vec2 id,i2;float e,k1=cell(n/118.,id,e)*118.,z=hh(id+3.),k2=cell(n/52.+4.,i2,e)*52.,z2=hh(i2+8.);float left=smoothstep(60.,-120.,dx+90.),edge=fb(n/9.,3)*2.4;
    float bed=smoothstep(.05,-.04,fb(n/620.+1.5,3)+.10-.5*smoothstep(420.,1050.,abs(q.x)));float ci=max(step(.26,z)*smoothstep(1.4,-1.4,k1+edge-(14.+36.*z)),step(.42,z2)*smoothstep(1.2,-1.2,k2+edge-(5.+15.*z2)));
    float open=smoothstep(hw+9.,hw+26.,bank);float reed=max(ci,bed)*open*smoothstep(-2600.,-1500.,q.y);float red=smoothstep(.0,.10,fb(n/85.+3.,4)+.04)*(1.-reed)*smoothstep(hw+4.,hw+16.,bank)*smoothstep(hw+190.,hw+60.,bank);
    h=mud-creek*2.4*(1.-reed);h=mix(-3.,h,smoothstep(hw-9.,hw+7.,bank));h+=reed*(2.7+fb(n/2.6,2)*1.5*smoothstep(1.4,.5,px)+fb(n/.9,2)*1.6*smoothstep(.55,.2,px));mat=reed-red;dens=0.;
    float hl=smoothstep(900.,2300.,abs(q.x+120.)+max(-q.y-4200.,0.)*.55+fb(n/900.,4)*700.);float g=rock(n/2300.,3.2,.11,ero);h+=hl*max(150.+g*420.,0.);if(hl>.03){dens=smoothstep(.03,.12,hl);mat*=1.-dens;}
  }else if(uKind==15){
    float b=tea(q),dl=2.,sl=length(vec2(tea(q+vec2(dl,0.))-b,tea(q+vec2(0.,dl))-b))/dl;float x=q.x-60.*sin(q.y/190.);float rg=rock(n/900.,3.,.10,ero);
    float far=smoothstep(520.,1500.,-q.y+abs(x)*.5),up=smoothstep(230.,420.,abs(x)+fb(n/160.,3)*90.);h=b+far*(110.+rg*260.)+up*(26.+rg*70.);
    float t=(1.-smoothstep(.0,.25,far))*(1.-smoothstep(.0,.35,up))*smoothstep(.10,.17,sl)*smoothstep(.34,.30,abs(fb(n/130.+5.,3)))*smoothstep(-.17,-.13,fb(n/300.+2.,2));
    float ph=b/.92,fr=abs(fract(ph)-.5)*2.,row=smoothstep(.86,.42,fr)*step(.075,fract(ph/13.+.3));float sp=.92/max(sl,.06);row=mix(row,.60,smoothstep(sp*.22,sp*.55,px));h+=t*row*1.05;mat=t;dens=t>.4?row:smoothstep(.02,.3,max(far,up)+.7*smoothstep(.12,.2,fb(n/75.,3)));
  }else{
    float base=uKind==16?12.:8.;float g=hills(q,n,.1,ero);float rf=length(q-vec2(0.,-1500.)),ring=smoothstep(9300.,14500.,rf+fb(n/2600.,3)*2600.);if(ring>0.){float g2=rock(n/2600.,3.3,.11,ero);g=max(g,ring*max(170.+g2*560.,0.));}h=base+g;dens=smoothstep(9.,26.,g);{vec2 g0=abs(fract(q/96.)-.5)*96.;float ed=max(g0.x,g0.y);dens=max(dens,.62*step(33.,ed)*step(ed,41.)*step(px,5.));}
    if(uKind==16){float c=-1500.+300.*sin(q.x/2700.+.5)+90.*sin(q.x/900.),d=abs(q.y-c)+fb(n/240.,3)*24.;float isl=length((q-vec2(-3350.,c-60.))*vec2(.34,1.));h=mix(-5.,h,smoothstep(462.,486.,d));h=max(h,mix(-5.,6.+fb(n/60.,3)*5.,smoothstep(118.,96.,isl+fb(n/60.,3)*30.)));mat=-smoothstep(640.,610.,d)*(1.-smoothstep(5.,20.,g))-step(isl,118.);dens=max(dens,.24*step(d,625.)*step(0.,fb(n/60.,2)));}
    else{float sh=1330.+.00023*q.y*q.y+fb(n/420.,3)*36.;float l=smoothstep(26.,-26.,q.x-sh)*step(abs(q.y),1560.);float bch=smoothstep(-105.,-70.,q.x-sh)*l*smoothstep(900.,780.,abs(q.y));
      float nn=max(-q.y-1500.-fb(n/300.,3)*60.,-1e4);float no=smoothstep(-16.,16.,nn)*(1.-smoothstep(118.,142.,142.-abs(q.x-2060.+.12*(q.y+1500.)))*0.);float riv=smoothstep(150.,118.,abs(q.x-2050.-.10*(q.y+1500.)));no*=1.-riv;float e=q.x-3720.-max(-q.y-2300.,0.)*.9+fb(n/420.,4)*130.;no*=smoothstep(26.,-26.,e);no*=smoothstep(-16.,16.,-q.y-1500.-smoothstep(2150.,2300.,q.x)*260.);
      float so=smoothstep(-20.,20.,q.y-1480.+fb(n/300.,3)*70.)*smoothstep(26.,-26.,q.x-2700.-fb(n/380.,4)*300.+max(q.y-3300.,0.)*.8);float db=smoothstep(255.,225.,length(q-vec2(3780.,-2060.))+fb(n/80.,3)*50.);
      float land=max(max(l,max(no,so)),db);h=mix(-14.,h,land);h+=db*(1.-no)*22.*smoothstep(255.,90.,length(q-vec2(3780.,-2060.)));dens*=1.-smoothstep(-150.,-105.,q.x-sh)*l;mat=bch-db;h=mix(h,2.2+5.*smoothstep(30.,-95.,q.x-sh),bch);dens=max(dens*land,db);}
  }
  float under=step(h,lv);o=vec4(max(h,lv),under>.5?1.+exp((h-lv)/6.):2.+min((h-lv)/6.,2.),dens,mat);
}`;
  // 나무를 얹습니다. 마지막 값은 장소마다 다른 바닥 재질입니다.
  S.coverK = HEAD_OF + POSE + `uniform sampler2D uH;uniform vec4 uWood;uniform float uNear;
void main(){
  ivec2 i=ivec2(gl_FragCoord.xy),n=textureSize(uH,0)-1;vec4 c=texelFetch(uH,i,0);vec2 p=toWorld(v),q=toPlace(p)+uSeed;float r=uMap.w-p.y,px=r*uMap.y/2048.;
  if(uKind==15&&c.a>.4||uKind==14&&c.b<=0.||uKind==13){o=vec4(c.r,c.g,uKind==15?c.b*.5:0.,c.a);return;}
  vec2 pr=toWorld((vec2(min(i+ivec2(3,0),n))+.5)/2048.),pu=toWorld((vec2(min(i+ivec2(0,3),n))+.5)/2048.);float a=texelFetch(uH,min(i+ivec2(3,0),n),0).r,b=texelFetch(uH,min(i+ivec2(0,3),n),0).r;
  vec3 N=normalize(cross(vec3(pr.x-p.x,a-c.r,pr.y-p.y),vec3(pu.x-p.x,b-c.r,pu.y-p.y)));N*=sign(N.y);
  float dn=c.b*smoothstep(uWood.z,uWood.z+.16,N.y)*smoothstep(uWood.y,uWood.y-260.,c.r+fb(q/420.,3)*300.)*step(2.,c.g);dn*=smoothstep(-.30,.12,fb(q/(uWood.x*24.)+5.,4)+uWood.w);dn=max(dn,0.);
  float t=trees(q,uWood.x*.62,uWood.x*1.5,dn*.95,px)*step(.06,dn);if(uNear>0.)t*=smoothstep(uNear*.74,uNear,length(p)); /* 가까운 자리는 builds.js 가 진짜 모양의 나무를 심습니다 */o=vec4(c.r+t,c.g,dn>.02?mix(.5*step(.0,-dn),1.,1.)*dn:0.,c.a);
}`;

  /* ---- 바닥 색 ---- */
  const G = S.GROUND, from = G.indexOf('  if(uKind==0){'), to = G.indexOf('  b*=1.-uWet*.35;');
  const MATS = `
  float mt=texture(uLow,u).a;vec2 Q=toPlace(P.xz);
  vec3 grass=mix(vec3(.145,.125,.050),vec3(.060,.115,.028),uWarm)*(.62+.75*n4)*(.8+.4*n2);
  vec3 leaf=mix(mix(vec3(.018,.042,.018),vec3(.048,.078,.024),n2),mix(vec3(.30,.13,.025),vec3(.24,.055,.02),smoothstep(.45,.6,n4)),uLeaf*smoothstep(.40,.56,n2*.6+n1*.4)*.85);leaf=mix(mix(vec3(.020,.044,.019),vec3(.050,.074,.026),n2),mix(vec3(.155,.110,.038),mix(vec3(.205,.075,.026),vec3(.235,.140,.035),smoothstep(.40,.55,texture(uTex,W/71.).r)),smoothstep(.42,.60,texture(uTex,W/170.).r)),uLeaf*smoothstep(.44,.58,texture(uTex,W/128.).r*.65+n1*.35)*.80);leaf=mix(leaf,vec3(.058,.062,.026)*(.8+.4*n2),uLeaf*smoothstep(2200.,6500.,D)*.55);leaf*=(.50+1.0*wood)*(.8+.4*n4)*(.72+.56*texture(uTex,W/39.).b);
  if(uKind==10){
    float st=texture(uTex,vec3(W.x/90.,W.y/26.,W.z/90.)).r;b=mix(vec3(.10,.088,.070),vec3(.27,.235,.18),st)*(.6+.8*n3)*(.65+.7*n5);b=mix(b,grass,smoothstep(.52,.74,up+(n2-.5)*.30));
    float fk=clamp((mt-.12)/.88,0.,1.);vec3 fd=mix(vec3(.085,.15,.040),vec3(.15,.19,.065),smoothstep(.2,.35,fk));fd=mix(fd,vec3(.25,.21,.095),smoothstep(.46,.54,fk));fd=mix(fd,vec3(.115,.085,.060),smoothstep(.72,.78,fk));fd*=(.8+.4*n4)*(.85+.3*n3);b=mix(b,fd,smoothstep(.06,.12,mt)*smoothstep(.8,.95,up));
    b=mix(b,vec3(.33,.29,.21),smoothstep(6.,2.,P.y)*step(.7,up));b=mix(b,leaf,smoothstep(.10,.30,wood));
  }else if(uKind==11){
    float st=texture(uTex,vec3(W.x/34.,W.y/300.,W.z/34.)).b;b=mix(vec3(.15,.14,.13),vec3(.38,.35,.31),n2)*(.45+.85*st);vec3 g2=mix(vec3(.15,.13,.055),vec3(.075,.125,.035),uWarm)*(.65+.7*n4);g2=mix(g2,vec3(.035,.055,.024),smoothstep(.50,.60,n3*.4+n2*.6)*.7);
    b=mix(b,g2,smoothstep(.56,.80,up+(n2-.5)*.30));b=mix(b,mix(b,vec3(.30,.285,.26)*(.6+.8*n3),.8),smoothstep(.55,.68,n1*.5+n3*.5)*smoothstep(1500.,1850.,P.y)*.8);b=mix(b,leaf,smoothstep(.10,.30,wood));
  }else if(uKind==12){
    float st=texture(uTex,vec3(W.x/30.,W.y/360.,W.z/30.)).b,cr=texture(uTex,vec3(W.x/75.,W.y/900.,W.z/75.)).b;b=mix(vec3(.34,.32,.29),vec3(.62,.585,.53),n2)*(.50+.62*st)*(.55+.62*cr);b=mix(b,vec3(.30,.21,.14),smoothstep(.55,.72,n1*.4+n5*.6)*.35);
    vec3 fl=mix(vec3(.10,.10,.045),vec3(.05,.085,.028),uWarm);fl=mix(fl,vec3(.24,.10,.03),uLeaf*.6);b=mix(b,fl*(.6+.8*n4),(1.-clamp(mt,0.,1.))*smoothstep(.45,.7,up));b=mix(b,leaf,smoothstep(.10,.28,wood)*mix(1.,.8,mt));
  }else if(uKind==13){
    float st=texture(uTex,vec3(W.x/60.,W.y/17.,W.z/60.)).r;b=mix(vec3(.115,.095,.075),vec3(.34,.275,.205),st*.6+n2*.4)*(.55+.8*n3)*(.62+.75*n5);b=mix(b,mix(grass,vec3(.075,.12,.035),.5),smoothstep(.40,.62,up+(n2-.5)*.4)*smoothstep(12.,34.,P.y)*clamp(mt,0.,1.));b=mix(b,vec3(.42,.40,.36),smoothstep(.62,.75,n4)*smoothstep(30.,60.,P.y)*.35);b=mix(b,vec3(.05,.048,.042),smoothstep(7.,1.5,P.y));
  }else if(uKind==14){
    b=mix(vec3(.105,.090,.072),vec3(.165,.145,.115),n2)*(.90+.18*n4);float rd=clamp(-mt,0.,1.)*smoothstep(.36,.60,n4*.5+n3*.5);b=mix(b,mix(vec3(.20,.035,.040),vec3(.30,.075,.055),n3),rd*.9);
    float s1=texture(uTex,vec3(W.x/7.,W.y/9.,W.z/3.4)).a,s2=texture(uTex,W/31.).a;vec3 re=mix(mix(vec3(.36,.255,.120),vec3(.215,.185,.075),smoothstep(.42,.62,n1*.6+n2*.4)),vec3(.120,.185,.050),uWarm*.7)*mix(1.,.35+1.25*s1,smoothstep(2600.,500.,D))*(.74+.46*s2);{vec2 wq=W.xz/310.+vec2(uT*.014*(1.+uWind*.25),uT*.004);float gs=texture(uTex,vec3(wq,.35)).r*.65+texture(uTex,vec3(wq*2.9,.7)).r*.35;re*=mix(.80,1.34,smoothstep(.40,.62,gs));re=mix(re,vec3(.52,.44,.30)*(.6+.7*s1),smoothstep(.50,.66,gs)*smoothstep(.45,.62,texture(uTex,W/3.1).a)*.55*smoothstep(1500.,200.,D));} // 바람이 갈대밭을 쓸고 지나갑니다
    b*=mix(.62,1.,smoothstep(1.2,2.6,P.y+n3*.8));b=mix(b,re,smoothstep(.3,.6,mt));b=mix(b,leaf,smoothstep(.10,.30,wood));sp=0.;
  }else if(uKind==15){
    b=mix(b,grass*vec3(1.1,1.,.8),.65);float tm=smoothstep(.35,.55,mt),bx=tea(Q),ph=bx/.92,fw=fwidth(ph),row=smoothstep(.90,.50,abs(fract(ph)-.5)*2.);row=mix(row,.62,smoothstep(.30,.75,fw))*mix(step(.075,fract(ph/13.+.3)),.93,smoothstep(.25,.9,fw/13.*6.));b=mix(grass,vec3(.17,.135,.07),smoothstep(.46,.70,n2*.6+n4*.4)*.35);b=mix(b,leaf*vec3(.8,1.,.8),smoothstep(.10,.30,wood)*(1.-tm));b=mix(b,mix(vec3(.040,.036,.022),mix(vec3(.060,.140,.018),vec3(.125,.225,.032),n1*.5+uWarm*.4)*(.70+.6*n4)*(.85+.3*n2),row),tm);
  }else{
    float ct=1.-smoothstep(5.,24.,P.y-(uKind==16?12.:8.));vec2 g0=abs(fract(Q/96.)-.5)*96.,gb=abs(fract(Q/480.)-.5)*480.;float aa=max(D*.0011,.4);float rd=smoothstep(42.-aa,42.+aa,max(g0.x,g0.y)),bg=smoothstep(228.-aa,228.+aa,max(gb.x,gb.y)),shore=0.,dR=0.;
    if(uKind==16){dR=abs(Q.y+1500.-300.*sin(Q.x/2700.+.5)-90.*sin(Q.x/900.));shore=smoothstep(639.-aa,642.+aa,dR)*smoothstep(669.+aa,666.-aa,dR);bg=max(bg,shore);} // 강변북로와 올림픽대로
    vec3 gr=mix(vec3(.15,.145,.14),vec3(.26,.245,.225),n3);gr=mix(gr,vec3(.07,.10,.04),smoothstep(.55,.62,n2)*.7);gr=mix(gr,vec3(.050,.051,.055),max(rd,bg));{float wv=smoothstep(3600.,8600.,D);gr=mix(gr,mix(vec3(.17,.17,.165),vec3(.34,.33,.32),texture(uTex,W/120.).a*.6+n2*.4),wv);}vec3 pk=mix(grass,vec3(.05,.085,.03),.4);float park=clamp(-mt,0.,1.);
    b=mix(pk,gr,ct*(1.-park));vec3 rk=mix(vec3(.30,.28,.25),vec3(.50,.46,.41),n2)*(.55+.7*n5);b=mix(b,rk,smoothstep(.80,.66,up)*smoothstep(130.,330.,P.y));b=mix(b,vec3(.60,.52,.39)*(.9+.2*n4),clamp(mt,0.,1.));b=mix(b,leaf,smoothstep(.10,.30,wood));
    float pvd=0.;if(uPave.z>0.){vec2 pv=Q-uPave.xy;float pe=max(abs(pv.x)-uPave.z,abs(pv.y)-uPave.w)+fb(Q/60.,2)*8.;float pd=smoothstep(3.,-3.,pe)*smoothstep(uLake+3.,uLake+6.,P.y);vec2 jt=abs(fract(Q/7.)-.5);N=normalize(mix(N,vec3(0.,1.,0.),pd*.92));b=mix(b,vec3(.37,.325,.285)*(.92+.12*n4)*(1.-.18*smoothstep(.45,.49,max(jt.x,jt.y))*smoothstep(700.,200.,D)),pd);ct*=1.-pd;pvd=pd;}
    // 길 위의 불빛과 차
    float al=gb.x>gb.y?Q.y:Q.x,ln=gb.x>gb.y?fract(Q.x/480.)-.5:fract(Q.y/480.)-.5;float ac=gb.x>gb.y?Q.x:Q.y,of=(fract(ac/480.+.5)-.5)*480.;if(shore>.2){al=Q.x;ac=Q.y>-1500.?960.:0.;of=dR-654.;}float dir=sign(of),lane=floor(of/3.6),cx=al/21.-dir*uT*.6+lane*3.7,cs=step(.45,fract(sin(floor(cx)*91.7+lane*17.+floor(ac/480.+.5)*7.)*4375.5));float cw=max(aa*.7,.8);vec2 cp=vec2((fract(cx)-.5)*21.,(fract(of/3.6)-.5)*3.6);vec3 cars=cs*smoothstep(cw*1.6,cw*.5,length(cp))*min(1.,1.6/cw)*mix(vec3(1.,.88,.66)*2.2,vec3(1.,.10,.04)*1.8,step(0.,dir));
    float fr=smoothstep(7000.,1200.,D);float lp=pow(.5+.5*cos(al*6.2832/32.),3.),lz=smoothstep(3200.,700.,D);e=uLit*ct*(1.-park)*(1.-clamp(mt,0.,1.))*(vec3(1.,.60,.27)*(rd*(.12+.12*mix(.4,lp,lz))+bg*(.36+.34*mix(.4,lp,lz)))+bg*cars*fr*1.35+vec3(1.,.70,.40)*.035)*(1.-.88*smoothstep(.08,.26,wood));
    if(uKind>=16&&uPark>0.){vec2 pc=Q/vec2(52.,44.),ph=floor(pc);ph=fract(sin(vec2(dot(ph,vec2(127.1,311.7)),dot(ph,vec2(269.5,183.3))))*437.585);e+=uLit*park*(1.-smoothstep(.08,.26,wood))*smoothstep(.90,.98,up)*smoothstep(40.,24.,P.y)*vec3(1.,.74,.44)*(.010+.012*n4+.20*step(.42,ph.x)*pow(max(1.-length(fract(pc)-.5-(ph-.5)*.62)*(3.6+ph.y*2.),0.),2.)*smoothstep(5200.,1800.,D));}if(pvd>0.)e+=uLit*pvd*b*vec3(1.,.72,.42)*(.16+.22*pow(max(1.-length(fract(Q/34.)-.5)*1.7,0.),2.));if(uKind==17)e+=uLit*clamp(mt,0.,1.)*vec3(1.,.8,.55)*.07;
  }
  if(uKind<16||wood>.1||mt<-.3)b=mix(b,vec3(.82,.86,.92),smoothstep(.50,.74,up+(n3-.5)*.12)*uSnow*(uKind==14||uKind==13?.55:.9));else b=mix(b,vec3(.70,.73,.78),uSnow*.5*up);
`;
  const NOISE = HEAD_OF.slice(HEAD_OF.indexOf('vec2 h2('), HEAD_OF.indexOf('// 물길이 깎아')), TEA = S.placeF.match(/float tea\(.*\n/)[0];
  let KG = G.slice(0, from) + MATS + G.slice(to);
  KG = KG.replace('vec3 am=mix(uAmbD*.75,uAmbU,up*.5+.5)*ao*ao;', 'vec3 am=mix(uAmbD*1.1,uAmbU,up*.5+.5)*mix(2.4,1.18,smoothstep(.03,.34,uSun.y))*ao*mix(ao,1.,.35);');
  KG = KG.replace('b*=mix(.5,1.,smoothstep(uLake+.5,uLake+12.,P.y));', 'if(uKind!=11&&uKind<14)b*=mix(.55,1.,smoothstep(uLake+.5,uLake+9.,P.y));').replace('vec3 ground(', POSE + NOISE + TEA + 'uniform vec4 uPave;vec3 ground(');
  let L = S.landF.replace(G, KG.replace('(uKind==2?3.4:2.2)*det', '(uKind==2?3.4:uKind==14?.7:2.2)*det'));
  const swap = (a, b) => { if (!L.includes(a)) throw new Error('korea: ' + a.slice(0, 40)); L = L.replace(a, b); };
  swap('float gust=smoothstep(.42', 'if(uKind==10||uKind==13||uKind==17){vec3 q4=vec3(w2/57.,uT*.02),q5=vec3(w/21.,uT*.045);float z=smoothstep(5200.,300.,D);a+=((texture(uTex,q4).r-.5)*1.5+(texture(uTex,q5).r-.5)*1.3)*z;b+=((texture(uTex,q4.yxz+.6).r-.5)*1.5+(texture(uTex,q5.yxz+.1).r-.5)*1.3)*z;}if(uKind==16){vec3 q4=vec3(w2/57.,uT*.02),q5=vec3(w/19.,uT*.045);float z=smoothstep(6200.,500.,D)*.85;a+=((texture(uTex,q4).r-.5)*1.2+(texture(uTex,q5).r-.5)*1.3)*z;b+=((texture(uTex,q4.yxz+.6).r-.5)*1.2+(texture(uTex,q5.yxz+.1).r-.5)*1.3)*z;}float gust=smoothstep(.42');
  swap('float wet=vP.y<uLake+.6?1.:0.;', 'float wet=vP.y<.6?1.:0.;if(uKind==11){vec2 K=toPlace(vP.xz)-vec2(118.,18.);if(vP.y<uLake+.5&&dot(K,K)<24000.)wet=1.;}else if(uLake<-100.)wet=0.;');
  swap('if(uKind==1)body=vec3(.10,.075,.04)*(uAmbU+uKeyC*.4);if(uKind==3)body=vec3(.01,.06,.075)*(uAmbU*1.3+uKeyC*.3)+uLit*vec3(0.,.05,.06);',
    'float sh0=min(texture(uLow,vU).g,2.),shal=smoothstep(1.02,1.7,sh0),sf=sh0;if(uKind==10||uKind==13||uKind==17){float rr=uKind==13?11.:8.;for(int i=0;i<6;i++){float a=float(i)*1.047+.4;sf=max(sf,min(texture(uLow,toUV(vP.xz+vec2(cos(a),sin(a))*rr)).g,2.));}}vec3 li=uAmbU*1.25+uKeyC*.35;if(uKind==10)body=mix(vec3(.004,.050,.085),vec3(.03,.21,.21),shal)*li;if(uKind==13)body=mix(vec3(.004,.034,.078),vec3(.015,.14,.16),shal)*li;if(uKind==14)body=mix(vec3(.055,.060,.052),vec3(.10,.09,.07),shal)*li;if(uKind==16)body=vec3(.030,.050,.048)*li;if(uKind==17)body=mix(vec3(.006,.045,.072),vec3(.05,.17,.17),shal)*li;');
  swap('c+=uSunC*pow(max(dot(R,uSun),0.),500.)', `if(uKind>=16&&uLit>.01&&(uMirror<.5||uKind==17)){vec2 rd=normalize(R.xz);float rp=texture(uTex,vec3(w/vec2(23.,15.),uT*.06)).r,r2=texture(uTex,vec3(w/71.,uT*.03)).r,nr=smoothstep(2600.,300.,D),az=atan(V.x,-V.z)*150.+((rp-.5)*(1.6+3.2*nr)+(r2-.5)*(2.+3.*nr))*k;float id=floor(az),f=fract(az);vec3 z=fract(sin(vec3(id,id+7.,id+13.))*vec3(4375.5,2371.3,9137.1));
      // 빛기둥마다 높이가 달라 길이가 다릅니다: 낮은 창은 건너편 물가에만, 높은 건물은 길게 비칩니다
      float hc=mix(9.,uKind==16?95.:150.,z.y*z.y*z.y),city=0.,glo=0.,tt=170.;for(int i=0;i<9;i++){vec2 qx=vP.xz+rd*tt,uu=toUV(qx);if(uu.x<0.||uu.x>1.||uu.y>1.)break;vec4 lw=texture(uLow,uu);if(lw.g>2.&&lw.r<45.&&lw.a>-.6){float fd=smoothstep(9000.,3000.,tt),ry=max(R.y,0.)*tt;city=max(city,exp(-ry/hc)*fd);glo=max(glo,exp(-ry/26.)*fd);}tt*=1.55;}
      float brk=mix(.75,smoothstep(.36,.66,rp*.7+r2*.3)*1.7,smoothstep(5000.,900.,D))*(1.-uMirror),cl=smoothstep(.35,1.,z.x);c+=uLit*F*1.5*sin(f*3.1416)*(cl*cl*1.9*city+.10*glo)*brk*mix(vec3(1.,.64,.30),mix(vec3(.72,.86,1.),mix(vec3(1.,.22,.16),vec3(.25,1.,.7),step(.93,z.z)),step(.86,z.z)),step(.74,fract(z.y*7.)))+uLit*F*vec3(1.,.62,.30)*.22*glo*brk;
      if(uKind==17){vec2 q0=toPlace(vP.xz),dr=vec2(uPose.x*R.x-uPose.y*R.z,uPose.y*R.x+uPose.x*R.z);float t0=(2360.-q0.x)/(abs(dr.x)<.001?.001:dr.x);if(t0>0.&&t0<4000.){float zz=q0.y+dr.y*t0,yy=R.y*t0;float on=smoothstep(-1150.,-950.,zz)*smoothstep(900.,700.,zz);vec3 hc=clamp(abs(fract(.56+(350.-zz)/2600.+uT*.012+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);float cb=smoothstep(-560.,-500.,zz)*smoothstep(360.,300.,zz);c+=uLit*F*on*(vec3(1.,.72,.42)*.55*exp(-abs(yy-38.)/26.)+hc*cb*.55*exp(-abs(yy-70.)/46.));}}}
    if(uKind==10||uKind==13||uKind==17){float fn=texture(uTex,vec3(w/61.+uT*.004,uT*.012)).r*.6+texture(uTex,vec3(w/17.,uT*.03)).r*.4;float f3=texture(uTex,vec3(w/7.5,uT*.05)).b,sw=.5+.5*sin((sh0-1.)*17.-uT*.7+fn*9.);sf=mix(sh0,sf,smoothstep(.38,.60,texture(uTex,vec3(w/83.,uT*.01)).r));float fo=smoothstep(.52,.80,fn*.95+f3*.5+.42*smoothstep(1.5,2.,sf)+.26*sw*smoothstep(1.15,1.7,sh0)-.42);fo+=smoothstep(.70,.78,fn)*smoothstep(3.,9.,uWind)*.4;c=mix(c,vec3(.80,.86,.88)*(uAmbU*1.1+uKeyC*.55),clamp(fo,0.,1.)*.85);}
    c+=uSunC*pow(max(dot(R,uSun),0.),500.)`);
  S.landK = L;
})();
