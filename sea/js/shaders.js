// 배경 장면들이 함께 쓰는 셰이더: 하늘 빛깔 함수(SKY)와 마무리.
(() => {
  'use strict';
  const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n';
  const SKY = `
uniform vec3 uZen,uMid,uHor,uGlow,uSun,uSunC,uMoon,uMoonC,uFogC;uniform vec3 uTown;uniform float uCover,uHaze,uNight,uT,uAur;
float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
vec3 skyBase(vec3 d){
  float h=max(d.y,0.);
  vec3 c=mix(uHor,uMid,smoothstep(0.,.17,h));c=mix(c,uZen,smoothstep(.07,.62,h));
  float s=max(dot(d,uSun),0.),open=1.-uCover*.8;
  c+=uGlow*(pow(s,5.)*.2+pow(s,28.)*.26+pow(s,220.)*.3)*open;
  float m=max(dot(d,uMoon),0.);c+=uMoonC*(pow(m,40.)*.045+pow(m,500.)*.16)*open;
  c+=uTown*vec3(.92,1.02,1.1)*(exp(-h*24.)*1.05+exp(-h*7.)*.05); // 밤 도시의 불빛이 낮은 하늘에 번집니다
  if(uAur>.01&&d.y>.0&&d.z<0.){float x=atan(d.x,-d.z)*3.,q=0.;for(int i=0;i<3;i++){float f=float(i),w=x+.5*sin(x*1.3+uT*.05+f*2.)+.25*sin(x*3.1-uT*.07+f);float b=.13+.07*f+.05*sin(w*1.7+f*4.);float k=smoothstep(b-.02,b+.015,d.y)*exp(-(d.y-b)*(9.-f));q+=max(k,0.)*(.55+.45*vn(vec2(w*7.+uT*.12,f*9.)));}c+=mix(vec3(.12,.75,.45),vec3(.42,.25,.8),smoothstep(.12,.5,d.y))*q*uAur*.17;}
  return c;
}
vec3 haze(vec3 c,vec3 d,float dist){float f=1.-exp(-dist*uHaze);vec3 k=skyBase(normalize(vec3(d.x,.012,d.z)));return mix(c,mix(k,uFogC,.35),f);}
`;
  const S = {};

  S.quadV = HEAD + `out vec2 v;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);v=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;

  // 마무리: 번지는 빛, 밝기 정리, 가장자리 어둡게, 띠 없애기
  S.blurF = HEAD + `in vec2 v;out vec4 o;uniform sampler2D uA;uniform vec2 uD;uniform float uCut;void main(){vec3 c=vec3(0);float w[5]=float[](.204,.18,.124,.066,.028);for(int i=-4;i<=4;i++){vec3 t=min(texture(uA,v+uD*float(i)).rgb,vec3(6.));if(uCut>0.){float m=max(t.r,max(t.g,t.b));t*=smoothstep(uCut,uCut*1.8,m);}c+=t*w[abs(i)];}o=vec4(c,1.);}`;
  S.endF = HEAD + `in vec2 v;out vec4 o;uniform sampler2D uA,uB,uC2;uniform float uBloom,uT,uAsp,uIn,uPunch;
vec3 tone(vec3 c){float m=max(c.r,max(c.g,c.b));float k=m<.7?m:.7+.3*(1.-exp(-(m-.7)/.42));vec3 t=c*(k/max(m,1e-5));return mix(t,vec3(k),smoothstep(1.2,5.,m)*.55);}
void main(){vec3 c=texture(uA,v).rgb;c+=(texture(uB,v).rgb*.5+texture(uC2,v).rgb*.6)*uBloom;vec2 q=(v-.5)*vec2(min(uAsp,1.8)/1.8,1.);c*=1.-dot(q,q)*.42;c=tone(max(c,0.))*uIn;c=pow(c,vec3(1./2.2));if(uPunch>0.){c=mix(c,c*c*(3.-2.*c),uPunch);c=max(mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.+uPunch*.4),0.);}
  float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));o=vec4(c+(n-.5)/255.,1.);}`;

  Object.assign(S, { HEAD, SKY });
  window.SeaShaders = S;
})();
