// 알갱이 렌더러. 구 하나를 사각형 한 장으로 그리고, 픽셀마다 구의 표면을 계산합니다.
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

  const beadProgram = link(COMMON + BEAD_IN + `
  void main(){
    vec3 c=uCenter+uScale*(uRot*aP.xyz); float r=aP.w*uScale;
    vQ=aQ*1.04; vO=c; vR=r; vC=aC;
    gl_Position=r<.0015?vec4(2.,2.,2.,1.):project(c+vec3(vQ*r,0.));
  }`, COMMON + SHADOW + `
  in vec2 vQ; flat in vec3 vO; flat in float vR; flat in vec3 vC;
  uniform vec3 uBg; out vec4 o;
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
    vec3 col=vC*(mix(ground,sky,n.y*.5+.5)*.52+dif*.86);
    vec3 h=normalize(L+vec3(0.,0.,1.));
    col+=pow(max(dot(n,h),0.),70.)*.34*sh;
    col+=pow(1.-nz,4.)*.22*(uBg*.8+.2);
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

  const wallProgram = link(COMMON + `
  layout(location=0) in vec2 aQ; out vec2 vQ;
  void main(){ vQ=aQ; gl_Position=vec4(aQ,0.,1.); }`, COMMON + SHADOW + `
  in vec2 vQ; uniform vec3 uBg; out vec4 o;
  void main(){
    vec3 P=vec3(vQ*vec2(H*uAspect,H)*(D+3.4)/D,-3.4);
    gl_FragDepth=.9999;
    float sh=shadow(P,.62,28);
    vec3 col=uBg*mix(.6,1.,sh);
    o=vec4(encode(col)+(ign(gl_FragCoord.xy)-.5)/255.,1.);
  }`);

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

  return {
    gl,
    draw(data, view) {
      const aspect = canvas.width / canvas.height;
      const extent = Math.max(HALF * aspect, HALF) * 1.15 + 2.5;
      const use = (prog) => {
        gl.useProgram(prog.p);
        gl.uniform1f(prog.u.uAspect, aspect);
        gl.uniform1f(prog.u.uExtent, extent);
        if (prog.u.uRot) {
          gl.uniformMatrix3fv(prog.u.uRot, false, view.rot);
          gl.uniform3f(prog.u.uCenter, view.x, view.y, 0);
          gl.uniform1f(prog.u.uScale, view.scale);
        }
        if (prog.u.uBg) gl.uniform3fv(prog.u.uBg, view.bg);
      };
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, beads);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);

      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, shadowSize, shadowSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      use(depthProgram);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
      use(wallProgram);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      use(beadProgram);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    },
  };
}
