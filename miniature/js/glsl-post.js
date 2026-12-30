// 셰이더 3: 그늘진 구석, 겹쳐 고르기, 렌즈 흐림, 번짐, 마지막 색
(() => {
  'use strict';
  const S = window.MiniGL, { HEAD, MATH } = S, IN = `in vec2 q;out vec4 o;`;
  // 맞닿은 곳의 그늘 (GTAO). 깊이 그림만으로 셈합니다
  S.ao = HEAD + IN + MATH + `uniform sampler2D uZ;uniform vec4 uProj;uniform vec2 uLin,uRes;uniform float uFrame,uAoR,uAoK;uniform int uAoN;
float lz(vec2 u){float z=textureLod(uZ,u,0.).r*2.-1.;return uLin.x/(uLin.y-z);}
vec3 at(vec2 u){float z=lz(u);return vec3((u*2.-1.+uProj.zw)*uProj.xy*z,-z);}
void main(){float z0=textureLod(uZ,q,0.).r;if(z0>.9999){o=vec4(1.);return;}vec3 P=at(q);vec2 px=1./uRes;vec3 a=at(q+vec2(px.x,0.))-P,b=P-at(q-vec2(px.x,0.)),c=at(q+vec2(0.,px.y))-P,d=P-at(q-vec2(0.,px.y));vec3 N=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));P*=.9985;vec3 V=normalize(-P);
  float R=uAoR,rp=min(R/(-P.z*uProj.y*2.),.16),j=ign(gl_FragCoord.xy+5.588238*uFrame),j2=ign(gl_FragCoord.yx+3.1*uFrame+17.);if(rp*uRes.y<1.2){o=vec4(1.);return;}float v=0.;
  for(int s=0;s<uAoN;s++){float ph=PI/float(uAoN)*(float(s)+j);vec2 om=vec2(cos(ph),sin(ph));vec3 D=vec3(om,0.),oD=D-dot(D,V)*V,ax=normalize(cross(oD,V)),pN=N-ax*dot(N,ax);float ln=max(length(pN),1e-4),cn=clamp(dot(pN,V)/ln,0.,1.),n=sign(dot(oD,pN))*acos(cn),l0=cos(n+PI*.5),l1=cos(n-PI*.5),h0=l0,h1=l1;
    for(int i=0;i<4;i++){float t=(float(i)+j2)/4.;t=t*t+.012;vec2 e=om*rp*t*vec2(uRes.y/uRes.x,1.);vec3 A=at(q+e)-P,B=at(q-e)-P;float la=length(A),lb=length(B),wa=sat(2.-la/R*2.),wb=sat(2.-lb/R*2.);h0=max(h0,mix(l0,dot(A/la,V),wa));h1=max(h1,mix(l1,dot(B/lb,V),wb));}
    float g0=-acos(clamp(h1,-1.,1.)),g1=acos(clamp(h0,-1.,1.));v+=ln*((cn+2.*g0*sin(n)-cos(2.*g0-n))+(cn+2.*g1*sin(n)-cos(2.*g1-n)))*.25;}
  v=sat(v/float(uAoN));o=vec4(pow(v,uAoK));}`;
  // 그늘과 안개를 얹습니다. 반 크기 그림을 읽을 때는 깊이가 비슷한 점만 섞습니다
  S.join = HEAD + IN + MATH + `uniform sampler2D uC,uZ,uAo,uAir;uniform vec2 uLin,uRes;uniform float uAoOn;float lz(vec2 u){float z=textureLod(uZ,u,0.).r*2.-1.;return uLin.x/(uLin.y-z);}
void main(){vec4 c=texelFetch(uC,ivec2(gl_FragCoord.xy),0);float z=lz(q);vec2 h=vec2(textureSize(uAir,0)),g=q*h-.5,f=fract(g);g=(floor(g)+.5)/h;vec4 air=vec4(0);float ao=0.,w=0.;for(int i=0;i<4;i++){vec2 e=vec2(i&1,i>>1),u=g+e/h;float k=(e.x>.5?f.x:1.-f.x)*(e.y>.5?f.y:1.-f.y)+.02,d=lz(u);k*=1./(.004+abs(d-z)/z);air+=textureLod(uAir,u,0.)*k;ao+=textureLod(uAo,u,0.).r*k;w+=k;}air/=w;ao=mix(1.,ao/w,uAoOn);
  vec3 b=c.rgb;float a=mix(1.,ao,c.a);b*=mix(vec3(a),vec3(1.),0.);o=vec4(b*air.a+air.rgb,1.);}`;
  // 앞 장면과 겹쳐 계단을 지웁니다. 카메라가 움직인 만큼 되짚어 읽고, 둘레의 빛깔을 벗어난 것은 버립니다
  S.taa = HEAD + IN + MATH + `uniform sampler2D uC,uZ,uHist;uniform mat4 uInv,uNow,uPrev;uniform vec2 uJit,uRes;uniform float uA,uDial,uClamp;
vec3 Y(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}vec3 iY(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}vec3 T(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 iT(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.012);}
vec3 hist(vec2 u){vec2 p=u*uRes,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,t0=(c-1.)/uRes,t3=(c+2.)/uRes,t12=(c+w2/w12)/uRes;vec3 r=texture(uHist,vec2(t12.x,t0.y)).rgb*(w12.x*w0.y)+texture(uHist,vec2(t0.x,t12.y)).rgb*(w0.x*w12.y)+texture(uHist,t12).rgb*(w12.x*w12.y)+texture(uHist,vec2(t3.x,t12.y)).rgb*(w3.x*w12.y)+texture(uHist,vec2(t12.x,t3.y)).rgb*(w12.x*w3.y);float k=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y;return max(r/k,0.);}
void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=ivec2(uRes)-1;vec3 s=vec3(0),m1=vec3(0),m2=vec3(0);float w=0.,zm=1.;ivec2 zp=p;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 e=clamp(p+ivec2(x,y),ivec2(0),m);vec3 c=Y(T(texelFetch(uC,e,0).rgb));vec2 d=vec2(x,y)+uJit;float k=exp(-2.0*dot(d,d));s+=c*k;w+=k;m1+=c;m2+=c*c;float z=texelFetch(uZ,e,0).r;if(z<zm){zm=z;zp=e;}}
  s/=w;m1/=9.;vec3 sg=sqrt(max(m2/9.-m1*m1,0.));vec2 u=q;if(!(zm>.99997&&uDial>.5)){vec4 a=uInv*vec4((vec2(zp)+.5)/uRes*2.-1.,zm*2.-1.,1.);a/=a.w;vec4 n=uNow*a,r=uPrev*a;u=q+(r.xy/r.w-n.xy/n.w)*.5;}
  float al=uA;vec3 h;if(any(lessThan(u,vec2(0)))||any(greaterThan(u,vec2(1)))){h=s;al=1.;}else h=Y(T(hist(u)));
  vec3 e=h-m1,k=abs(e/max(sg*uClamp,vec3(.0012)));float t=max(k.x,max(k.y,k.z));if(t>1.)h=m1+e/t;vec3 c=iT(iY(mix(h,s,al)));if(!(dot(c,c)<1e9))c=vec3(0);o=vec4(max(c,0.),1.);}`;
  // 사진을 찍을 때: 고르지 않고 있는 그대로 겹칩니다
  S.keep = HEAD + IN + `uniform sampler2D uC;uniform float uA;void main(){vec3 c=texture(uC,q).rgb;if(!(dot(c,c)<1e9))c=vec3(0);o=vec4(min(c,vec3(40.)),uA);}`;

  /* ---- 렌즈 ---- */
  const LENS = `uniform sampler2D uZ;uniform vec4 uLens;uniform vec2 uLin;uniform float uDial;float lz(vec2 u){float z=textureLod(uZ,u,0.).r;if(z>.99997)return -1.;return uLin.x/(uLin.y-(z*2.-1.));}
float coc(float z){if(z<0.)return uDial>.5?0.:min(uLens.y,1.);return clamp(uLens.y*(1./uLens.x-1./z)*uLens.x,-1.,1.);}
`;
  S.lensA = HEAD + IN + `uniform sampler2D uC;uniform vec2 uRes;` + LENS + `void main(){vec2 e=.5/uRes;vec3 s=vec3(0);float w=0.,k=coc(lz(q));for(int i=0;i<4;i++){vec2 u=q+vec2(i&1,i>>1)*2.*e-e;vec3 c=texture(uC,u).rgb;float g=1./(1.+max(c.r,max(c.g,c.b))*.15);s+=c*g;w+=g;}o=vec4(s/w,k);}`;
  S.lensB = HEAD + IN + MATH + `uniform sampler2D uC;uniform vec2 uRes;uniform float uRad;uniform int uTap;` + LENS + `
void main(){vec4 c=texture(uC,q);float k0=abs(c.a),z0=lz(q),N=float(uTap);if(z0<0.)z0=1e6;vec3 s=vec3(0);float w=0.,fg=0.;float own=1./(N*max(k0*k0,.004));own=min(own,3.);s+=c.rgb*own;w+=own;
  for(int i=0;i<uTap;i++){float r=sqrt((float(i)+.5)/N),t=float(i)*2.3999632;vec2 u=q+vec2(cos(t),sin(t))*r*uRad/uRes;vec4 x=texture(uC,u);float k=abs(x.a),z=lz(u);if(z<0.)z=1e6;bool front=z<z0*.985;float kk=front?k:min(k,max(k0,.02));float hit=smoothstep(r-.10,r+.03,kk);float g=hit/(N*max(kk*kk,.006));s+=x.rgb*g;w+=g;if(front)fg+=hit/(N*max(k*k,.006));}
  float a=max(smoothstep(.35,1.4,k0*uRad),sat(fg*1.15)*smoothstep(.2,1.,uRad));o=vec4(s/max(w,1e-4),a);}`;
  S.lensC = HEAD + IN + `uniform sampler2D uC,uB;uniform vec2 uRes;void main(){vec3 c=texture(uC,q).rgb;vec2 e=.5/vec2(textureSize(uB,0));vec4 b=vec4(0);for(int i=0;i<4;i++)b+=texture(uB,q+(vec2(i&1,i>>1)*2.-1.)*e);b*=.25;o=vec4(mix(c,b.rgb,b.a),1.);}`;

  S.down = HEAD + IN + `uniform sampler2D uC;uniform float uFirst;void main(){vec2 p=1./vec2(textureSize(uC,0));vec3 s=vec3(0);float w=0.;for(int i=0;i<4;i++){vec2 e=vec2(i%2==0?-1.:1.,i<2?-1.:1.);vec3 c=texture(uC,q+e*p).rgb;float g=1.;if(uFirst>.5){float l=max(c.r,max(c.g,c.b));c*=max(l-.85,0.)/max(l,.001);c=min(c,vec3(14.));g=1./(1.+l*.25);}s+=c*g;w+=g;}o=vec4(s/w,1.);}`;
  S.up = HEAD + IN + `uniform sampler2D uC;void main(){vec2 p=1./vec2(textureSize(uC,0));vec3 s=texture(uC,q).rgb*4.;for(int i=0;i<4;i++){vec2 e=vec2(i%2==0?-1.:1.,i<2?-1.:1.);s+=texture(uC,q+e*p).rgb;s+=texture(uC,q+vec2(i<2?e.x:0.,i<2?0.:e.x)*p).rgb*2.;}o=vec4(s/16.,1.);}`;
  S.last = HEAD + IN + MATH + `uniform sampler2D uC,uB;uniform float uGlowK,uExpo,uDim,uRush,uSat,uPow,uT,uSharp,uFade;uniform vec2 uRes;uniform vec3 uTint;
vec3 agx(vec3 v){const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);v=A*v;v=clamp(log2(max(v,1e-10)),-12.47393,4.026069);v=(v+12.47393)/16.499999;vec3 x2=v*v,x4=x2*x2;v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
  v=pow(max(v,0.),vec3(uPow));float l=lum(v);v=l+uSat*(v-l);const mat3 B=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);return clamp(B*v,0.,1.);}
void main(){vec2 v=q-.5;float r2=dot(v,v);vec3 c;vec2 ca=v*r2*.0045;c=vec3(texture(uC,q-ca).r,texture(uC,q).g,texture(uC,q+ca).b);float g=fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453);
  if(uSharp>0.){vec2 e=1./uRes;vec3 n=texture(uC,q+vec2(e.x,0.)).rgb+texture(uC,q-vec2(e.x,0.)).rgb+texture(uC,q+vec2(0.,e.y)).rgb+texture(uC,q-vec2(0.,e.y)).rgb;float lc=lum(c),ln=lum(n)*.25,k=clamp((lc-ln)/(max(lc,ln)+.02),-.5,.5);c*=1.+k*uSharp;}
  if(uRush>.002){for(int i=0;i<11;i++)c+=texture(uC,q+(vec2(.5,.48)-q)*uRush*(float(i)+g)/11.).rgb;c/=12.;}c+=texture(uB,q).rgb*uGlowK;c*=uExpo*uTint;c*=1.-r2*uDim;c=agx(max(c,0.));o=vec4(c*uFade+(g-.5)*.010*(1.-.5*lum(c)),1.);}`;
})();
