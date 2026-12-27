/* space.js: turns the lines of a story into a place you travel through.
   Everything is flat: flat letters, fine lines and one dot. The depth comes only from the camera moving and focusing.
   You never need to edit this file. The words live in the .html pages. */
window.Space = (() => {
  const G = window.GLYPHS, D = 10, TH = .42, PAD = G.qd;
  const bin = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
  const V = new Int16Array(bin(G.v)), I = new Uint16Array(bin(G.i)), KERN = {};
  for (const k in G.k) { const d = k.split(',').map(Number), p = [...G.k[k]]; for (let i = 0; i < p.length; i += 2) KERN[p[i] + p[i + 1]] = d; }
  const EM = 8192, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const rnd = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

  /* ---- small maths helpers: turning and moving the camera ---- */
  const qAxis = (x, y, z, a) => { const s = Math.sin(a / 2); return [x * s, y * s, z * s, Math.cos(a / 2)]; };
  const qMul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const qRot = (q, v) => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; };
  const qSlerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = d < 0 ? -1 : 1; d *= s; let u = 1 - t, v = t; if (d < .9995) { const o = Math.acos(d), n = Math.sin(o); u = Math.sin(u * o) / n; v = Math.sin(v * o) / n; } const q = a.map((x, i) => x * u + b[i] * v * s), l = Math.hypot(...q); return q.map(x => x / l); };
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], bez = (a, b, c, d, t) => { const u = 1 - t; return a.map((x, i) => u * u * u * x + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]); };
  const mat = (q, p) => { const x = qRot(q, [1, 0, 0]), y = qRot(q, [0, 1, 0]), z = qRot(q, [0, 0, 1]); return [...x, 0, ...y, 0, ...z, 0, ...p, 1]; };
  const conj = q => [-q[0], -q[1], -q[2], q[3]];

  /* ---- the ways the camera can travel ----
     "in":   the dot opens, and the next page is inside it.
     "out":  you pull back, and the page you were on becomes the dot of the next one.
     "core": straight through the middle of the drawing.
     The rest turn, fall, climb and roll. t: how far. q: which way to turn. b: how much to swing out. e: the side the new room comes in from. */
  const R = Math.PI / 180, yaw = a => qAxis(0, 1, 0, a * R), pit = a => qAxis(1, 0, 0, a * R), rol = a => qAxis(0, 0, 1, a * R);
  const MOVES = {
    left: w => ({ t: [-w * .5 - 4, 0, -6], q: yaw(90), b: [0, 0, 3], e: [-1, 0], a: 90 }),
    right: w => ({ t: [w * .5 + 4, 0, -6], q: yaw(-90), b: [0, 0, 3], e: [1, 0], a: 90 }),
    floor: () => ({ t: [0, 3, -13], q: pit(-90), b: [0, 2, 0], e: [0, -1], a: 90 }),
    sky: () => ({ t: [0, -3, -13], q: pit(90), b: [0, -2, 0], e: [0, 1], a: 90 }),
    fall: () => ({ t: [0, -30, 0], q: rol(0), b: [0, 0, 1.5], e: [0, -1], a: 0 }),
    up: () => ({ t: [0, 26, -3], q: rol(0), b: [0, 0, 2.5], e: [0, 1], a: 0 }),
    east: w => ({ t: [w * 1.7 + 2, 0, 0], q: rol(0), b: [0, 0, 6], e: [1, 0], a: 0 }),
    west: w => ({ t: [-w * 1.7 - 2, 0, 0], q: rol(0), b: [0, 0, 6], e: [-1, 0], a: 0 }),
    corner: (w, h) => ({ t: [w * 1.35 + 2, -h * 1.5, 0], q: rol(0), b: [0, 0, 8], e: [.8, -.6], a: 0 }),
    roll: (w, h) => ({ t: [w * .9 + 3, -h * .9, -4], q: rol(-90), b: [0, 0, 4], e: [.8, -.6], a: 0, r: 1 }),
    unroll: (w, h) => ({ t: [-w * .6 - 2, h * 1.4, -4], q: rol(90), b: [0, 0, 4], e: [-.5, .86], a: 0, r: 1 }),
    behind: () => ({ t: [0, 0, 0], q: yaw(180), e: [-1, 0], a: 180 }),
    wall: () => ({ t: [0, 0, 0], q: yaw(-90), e: [1, 0], a: 90 }),
    wheel: (w, h, a, b) => { const c = a.art.c, n = a.art.n, o = [c[0] * U, c[1] * U, -D]; const at = e => { const q = rol(-360 / n * e); return { q, p: add(add(o, qRot(q, o), -1), [0, 0, 2.6 * Math.sin(e * Math.PI)]) }; }; return { t: at(1).p, q: at(1).q, e: [0, -1], a: 0, path: at }; },
    hallL: w => ({ t: [w * .16, 0, -11], q: yaw(34), b: [0, 0, 0], e: [-1, 0], a: 34 }),
    hallR: w => ({ t: [-w * .16, 0, -11], q: yaw(-34), b: [0, 0, 0], e: [1, 0], a: 34 }),
    core: (w, h, a) => { const c = a.art?.c || [0, 0]; return { t: [c[0] * U * 3.1, c[1] * U * 3.1, -31], q: rol(0), e: [0, 0], a: 0, straight: 1 }; },
  };

  /* pages that stay flat and arrive as a shape:
     "dots": printed in, dot by dot. "bars": columns rise like a chart. "tide": a wave carries it in. "cut": the page is sliced open.
     "card": the old page shrinks to a card and is thrown away. "deal": the new one is thrown in. "swap": same room, only the letters change. */
  const FLAT = ['dots', 'bars', 'tide', 'cut', 'card', 'deal', 'swap'], TIME = { in: 1750, out: 1750, core: 1700, wheel: 1300, swap: 1350, tunnel: 2700, bars: 1700 };
  /* and how the letters behave when they get there */
  const TYPE = ['', 'rise', 'gather', 'comb', 'bend', 'wave', 'lines', 'write', 'fade'];

  /* ---- colours ---- */
  const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
  const TONE = { // background, letters, accent, quiet, where the light falls, where it fades
    white: ['#ffffff', '#0b0b0b', '#ff5a00', '#d9d6d3', '#ffffff', '#f5f3f1'],
    black: ['#0b0b0b', '#ffffff', '#ff5a00', '#46403c', '#2a130a', '#080808'],
    orange: ['#ff5a00', '#0b0b0b', '#ffffff', '#ff9258', '#ff6d17', '#fb4f00'],
  }; for (const k in TONE) TONE[k] = TONE[k].map(hex);

  /* ---- drawing programs. A "mask" keeps every page inside its own room: 1 inside the circle, 2 outside it, 3 past the edge, 4 before it. ---- */
  const MASK = `uniform vec4 uC,uM;uniform vec3 uE;uniform vec2 uZ;
  float cov(){int m=int(uC.w+.5);if(m==0)return 1.;vec2 p=gl_FragCoord.xy;float a;
  if(m<3)a=clamp(uC.z-distance(p,uC.xy)+.5,0.,1.);
  else if(m<5)a=clamp((dot((p-uZ*.5)/(uZ.y*.5),uE.xy)-uE.z)*uZ.y*.5+.5,0.,1.);
  else if(m<7){vec2 g=mat2(.7071,.7071,-.7071,.7071)*(p-uC.xy),c=(floor(g/uM.x)+.5)*uM.x;float t=clamp(uM.y*1.75-.75*length(c)/uM.z,0.,1.);t=t*t*(3.-2.*t);a=clamp(t*uM.x*.74-distance(g,c)+.5,0.,1.)*step(.001,t);}
  else if(m<9){float i=floor(p.x/uZ.x*uM.x),k=uM.z<.5?i/(uM.x-1.):uM.z<1.5?1.-i/(uM.x-1.):abs(i/(uM.x-1.)*2.-1.),t=clamp(uM.y*1.6-.6*k,0.,1.);t=1.-pow(1.-t,2.4);a=clamp(t*(uZ.y+2.)-p.y,0.,1.);}
  else if(m<11){vec2 d=p-uC.xy;float c=cos(uM.w),s=sin(uM.w);d=abs(vec2(c*d.x+s*d.y,c*d.y-s*d.x))-uM.xy+uM.z;a=clamp(uM.z-length(max(d,0.))-min(max(d.x,d.y),0.)+.5,0.,1.);}
  else if(m<13){vec2 n=(p-uZ*.5)/(uZ.y*.5);float l=dot(n,vec2(uE.y,-uE.x));a=clamp((dot(n,uE.xy)-uE.z+uM.x*sin(l*uM.y+uM.z)+uM.x*.4*sin(l*uM.y*1.9-uM.z*1.4))*uZ.y*.5+.5,0.,1.);}
  else a=clamp((uE.z-abs(dot((p-uZ*.5)/(uZ.y*.5),uE.xy)-uM.x))*uZ.y*.5+.5,0.,1.);
  return (m&1)==1?a:1.-a;}`;
  const HEAD = `#version 300 es
  precision highp float;precision highp int;`;
  const PLACE = `layout(location=0)in vec4 a0;layout(location=1)in vec4 a1;layout(location=2)in vec4 a2;layout(location=3)in vec2 a3;
  uniform mat4 uV,uP;uniform float uU,uW,uPw,uAsp,uFoc,uBl,uGr,uSp;uniform vec2 uPt;uniform float uMo,uT,uDi,uEm;uniform vec4 uBk;uniform float uBk2,uBk3;flat out float vCol;flat out float vB;flat out float vF;out float vS;flat out float vAl;out float vCy;
  float hs(float n){return fract(sin(n*127.1+11.7)*43758.5453);}
  float turn(float st){return clamp(uT*(1.+st)-min(1.,fract(a2.w)/.998)*st,0.,1.);}
  float grown(){if(uMo<4.5||uMo>5.5)return 1.;float t=turn(1.);return t*t*(3.-2.*t);}
  vec3 at(float x,float y,float s){return vec3(x*uU,y*uU,-${D}.)*mix(1.,s,uSp);}
  float weight(float ox){float own=a2.x<0.?uW:a2.x,w=own*grown();vec4 c=uP*uV*vec4(at(ox+.5*mix(a3.x,a3.y,own),a1.z,a1.w),1.);if(uPw>0.&&c.w>0.){vec2 d=(c.xy/c.w-uPt)*vec2(uAsp,1.);w=clamp(w+uPw*exp(-dot(d,d)*7.),0.,1.);}return w;}
  float soft(float ox){vec4 c=uV*vec4(at(ox+.5*a3.y,a1.z,a1.w),1.);float z=max(.02,-c.z);vS=a1.w;vF=uBl>0.?smoothstep(.06,.34,z/uFoc):1.;return min(${(PAD * .92).toFixed(3)},uBl*abs(uFoc/z-1.));}
  vec2 spin(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x-s*v.y,s*v.x+c*v.y);}
  vec2 dance(vec2 c,vec2 v){ // c: the middle of a letter, on the line. v: a corner of it, measured from there.
    vAl=1.;vCy=.3;if(uMo<.5)return c+v;float q=fract(a2.w)/.998,ln=floor(a2.w),t,k;
    if(uMo<1.5){t=turn(.8);k=pow(1.-t,3.);float d=-uDi*k*1.2*uEm;vCy=(v.y+d)/uEm;return c+v+vec2(0.,d);}
    if(uMo<2.5){t=uT;k=pow(1.-t,2.6);vAl=smoothstep(.05,.6,t);return vec2(uBk.x+(c.x-uBk.x)*(1.+k*1.7),c.y)+v;}
    if(uMo<3.5){t=turn(.6);k=pow(1.-t,3.);float w=mod(floor(q*uBk2+.5),2.)*2.-1.;vAl=smoothstep(0.,.45,t);return c+v+vec2(0.,w*k*uEm*1.9);}
    if(uMo<4.5){k=1.-uT;k=k*k*(3.-2.*k);vAl=smoothstep(0.,.35,uT);if(k<.0008)return c+v;float K=k*5.4/max(1.,2.*uBk.z+uBk3*3.1),R=1./K,r=R+c.y-uBk.y,a=(c.x-uBk.x)/r-uDi*k*k*2.4;return vec2(uBk.x+sin(a)*r,uBk.y+cos(a)*r-R*(1.-k*k))+spin(v,-a);}
    if(uMo<5.5){t=turn(1.);vAl=smoothstep(0.,.22,t);return c+v;}
    if(uMo<6.5){t=clamp(uT*1.3-.3*min(1.,ln/3.),0.,1.);k=pow(1.-t,3.);return c+v+vec2(uDi*(mod(ln,2.)*-2.+1.)*k*uBk.w*2.3,0.);}
    if(uMo<7.5){vAl=clamp((uT*1.01-q)*45.,0.,1.);return c+v;}
    vAl=smoothstep(0.,1.,uT);return c+v;}`;
  const VS = HEAD + PLACE + `
  void main(){float own=a2.x<0.?uW:a2.x,ox=mix(a1.x,a1.y,uW),w=weight(ox);vCol=a2.y;vB=soft(ox);if(vB>.036){gl_Position=vec4(2.,2.,2.,1.);return;}
  float hw=.5*mix(a3.x,a3.y,own);vec2 p=dance(vec2(ox+hw,a1.z-(1.-uGr)*a2.z),vec2(mix(a0.x,a0.z,w)-.5*mix(a3.x,a3.y,w),mix(a0.y,a0.w,w)));gl_Position=uP*uV*vec4(at(p.x,p.y,a1.w),1.);}`;
  const INK = `uniform vec3 uFg,uAc,uDm;uniform float uA,uHot;vec3 ink(float c,float s){return c<.5?uFg:c<1.5?uAc:mix(uDm,uAc,uHot*smoothstep(3.6,7.4,s));}`;
  const RISE = `flat in float vAl;in float vCy;float rise(){return vAl*smoothstep(-.30,-.27,vCy)*(1.-smoothstep(.93,.96,vCy));}`;
  const FS = HEAD + `flat in float vCol;flat in float vB;flat in float vF;in float vS;${MASK}${INK}${RISE}out vec4 o;
  void main(){o=vec4(ink(vCol,vS),uA*cov()*vF*rise()*(1.-smoothstep(.006,.036,vB)));}`;
  const VB = HEAD + PLACE + `out vec2 vT;flat out float vW;
  void main(){float own=a2.x<0.?uW:a2.x,ox=mix(a1.x,a1.y,uW),w=weight(ox);vCol=a2.y;vB=soft(ox);vW=w;vT=a0.zw;if(vB<.004){gl_Position=vec4(2.,2.,2.,1.);return;}
  float hw=.5*mix(a3.x,a3.y,own);vec2 p=dance(vec2(ox+hw,a1.z),vec2(a0.x-.5*mix(a3.x,a3.y,w),a0.y));gl_Position=uP*uV*vec4(at(p.x,p.y,a1.w),1.);}`;
  const FB = HEAD + `in vec2 vT;flat in float vW;flat in float vCol;flat in float vB;flat in float vF;in float vS;uniform sampler2D uTx;${MASK}${INK}${RISE}out vec4 o;
  float lev(float l){vec2 t=vec2(vT.x,vT.y+l/3.);return mix(texture(uTx,t).r,texture(uTx,t+vec2(0.,1./6.)).r,vW)*1.004;}
  void main(){float b=vB*.5,l=b<.045?smoothstep(.018,.045,b):1.+smoothstep(.045,.1,b),a=l<1.?mix(lev(0.),lev(1.),l):mix(lev(1.),lev(2.),l-1.);o=vec4(ink(vCol,vS),uA*cov()*a*vF*rise());}`;
  const VL = HEAD + `layout(location=0)in vec4 a;layout(location=1)in vec4 b;layout(location=2)in vec3 c;uniform mat4 uV,uP;uniform float uU,uPx,uFoc,uBl;uniform vec2 uZ;out float vD;out float vT;flat out float vCol;out float vHw;out float vS;
  vec4 at(vec3 p){return uV*vec4(vec3(p.x*uU,p.y*uU,-${D}.)*p.z,1.);}
  void main(){vec4 p=at(a.xyz),q=at(b.xyz);float n=-.08;if(p.z>n&&q.z>n){gl_Position=vec4(2.,2.,2.,1.);return;}if(p.z>n)p=mix(q,p,(n-q.z)/(p.z-q.z));if(q.z>n)q=mix(p,q,(n-p.z)/(q.z-p.z));
  vec4 P=uP*p,Q=uP*q;vec2 d=(Q.xy/Q.w-P.xy/P.w)*uZ*.5;float l=length(d);d=l>1e-4?d/l:vec2(1.,0.);vec4 o=c.x<.5?P:Q;float z=max(.05,c.x<.5?-p.z:-q.z);
  float soft=min(9.,uBl*abs(uFoc/z-1.)*46.)*uPx;vHw=c.z*uPx*.5+soft;vCol=mod(a.w,4.);vS=soft;float w=vHw+1.;vD=c.y*w;vT=c.x<.5?floor(a.w/4.)/4096.:b.w;o.xy+=(vec2(-d.y,d.x)*c.y*w+d*(c.x*2.-1.)*.6)/(uZ*.5)*o.w;gl_Position=o;}`;
  const FL = HEAD + `in float vD;in float vT;flat in float vCol;in float vHw;in float vS;uniform float uDr;${MASK}${INK}out vec4 o;
  void main(){if(vT>uDr)discard;float w=vHw,a=vS>.6?(1.-smoothstep(0.,w,abs(vD)))*min(1.,1.6*uZ.y/900./(w)):clamp(w-abs(vD)+.5,0.,1.);o=vec4(ink(vCol,0.),uA*cov()*a);}`;
  const VD = HEAD + `layout(location=0)in vec3 a;uniform mat4 uV,uP;uniform vec3 uEy;uniform float uS,uPx,uBl;out float vD;out float vR;
  void main(){vec3 p=mod(a-uEy+uS*.5,uS)-uS*.5+uEy;vec4 v=uV*vec4(p,1.);vD=length(v.xyz);gl_Position=uP*v;vR=(1.1+uBl*26.*min(1.2,abs(${D}./vD-1.)))*uPx;gl_PointSize=vR*2.+2.;}`;
  const FD = HEAD + `in float vD;in float vR;uniform float uS,uQ,uPx;uniform vec3 uTn;${MASK}out vec4 o;
  void main(){float r=length(gl_PointCoord-.5)*(vR*2.+2.),a=clamp(vR-r+.5,0.,1.);if(a<=0.)discard;float sz=vR/uPx;o=vec4(uTn,a*uQ*cov()*(1.-smoothstep(uS*.2,uS*.48,vD))*smoothstep(1.5,5.,vD)*mix(.75,.10,smoothstep(1.,14.,sz)));}`;
  const VQ = HEAD + `layout(location=0)in vec2 a;uniform vec2 uZ;void main(){gl_Position=vec4(a/uZ*2.-1.,0.,1.);}`;
  const FQ = HEAD + `uniform vec4 uL[2];uniform vec3 uBg[2],uHi[2],uLo[2],uDc;uniform vec3 uDot;uniform int uMode;uniform float uA,uNo;${MASK}out vec4 o;
  float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  vec3 room(int i){vec2 d=(gl_FragCoord.xy-uL[i].xy)/uZ.y;float r=length(d);vec3 c=mix(uBg[i],uHi[i],uL[i].z*exp(-r*r*3.2));return mix(c,uLo[i],smoothstep(.35,1.55,r)*uL[i].w);}
  void main(){if(uMode==1){float a=clamp(uDot.z-distance(gl_FragCoord.xy,uDot.xy)+.5,0.,1.);if(a<=0.)discard;o=vec4(uDc,a*uA*cov());return;}if(uMode==2){o=vec4(uDc,uA*cov());return;}
  float a=cov();vec3 c=room(0);if(uC.w>.5){vec3 b=room(1);if(uC.w>2.5&&uC.w<4.5){float d=dot((gl_FragCoord.xy-uZ*.5)/(uZ.y*.5),uE.xy)-uE.z;b*=1.-uNo*exp(-max(d,0.)*5.);c*=1.-uNo*.6*exp(-max(-d,0.)*9.);}c=mix(c,b,a);}
  o=vec4(c+(h(gl_FragCoord.xy)-.5)*.012,1.);}`;

  let cap = 2, slow = 16, count = 0, gl, pr = {}, cv, LAT, QB, TX, W, H, SH, dpr, U, S = [], x = 0, v = 0, goal = 0, raf = 0, last = 0, onRest = () => {}, live = false, ptr = [0, 0], pt = [9, 9], look = [0, 0], calmer, pw = 0, pwT = 0, cover = false;
  const soft = new Image(); const softReady = new Promise(r => { soft.onload = () => { TX && texture(); r(); wake(); }; soft.onerror = r; }); soft.src = G.s;
  const prog = (a, b) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k.replace('[0]', '')] = gl.getUniformLocation(p, k); } return { p, u }; };
  function boot(canvas) {
    cv = canvas; gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) return false;
    setup(); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; }); cv.addEventListener('webglcontextrestored', () => { setup(); S.forEach(s => s.gpu = null); wake(); });
    return true;
  }
  function texture() { gl.bindTexture(gl.TEXTURE_2D, TX); if (!soft.complete || !soft.naturalWidth) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([0])); return; } gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, soft); for (const [k, q] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, q); }
  function setup() {
    pr = { g: prog(VS, FS), b: prog(VB, FB), l: prog(VL, FL), d: prog(VD, FD), q: prog(VQ, FQ) }; TX = gl.createTexture(); texture();
    const n = 12, g = 4.6, a = []; for (let i = 0; i < n; i++)for (let j = 0; j < n; j++)for (let k = 0; k < n; k++) { const q = i * 144 + j * 12 + k; if (rnd(q) < .42) a.push((i + rnd(q + 1)) * g, (j + rnd(q + 2)) * g, (k + rnd(q + 3)) * g); }
    LAT = gl.createVertexArray(); gl.bindVertexArray(LAT); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); LAT.n = a.length / 3; LAT.s = n * g;
    QB = gl.createVertexArray(); QB.b = gl.createBuffer(); gl.bindVertexArray(QB); gl.bindBuffer(gl.ARRAY_BUFFER, QB.b); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  }

  /* ---- setting type: measure, wrap and place the letters ---- */
  const adv = (c, w) => { const m = G.m[c] || G.m[' ']; return mix(m[0], m[1], w) / EM; }, kern = (a, b, w) => { const k = KERN[a + b]; return k ? mix(k[0], k[1], w) / EM : 0; };
  const wide = (cs, w, tr) => { let x = 0; cs.forEach((c, i) => { x += c.c === '●' ? c.r : adv(c.c, w) + tr; if (i) x += kern(cs[i - 1].c, c.c, w); }); return x - tr; };
  function chars(el) { // reads the words out of the page
    const o = []; const go = (n, a) => { for (const c of n.childNodes) { if (c.nodeType === 3) for (const ch of c.data.replace(/[ \n\t\r]+/g, ' ')) o.push({ c: ch === '→' ? '>' : ch, a }); else if (c.nodeName === 'BR') o.push({ br: 1 }); else if (c.nodeType === 1 && !c.hidden) go(c, c.nodeName === 'I' ? 2 : a || c.nodeName === 'B' || c.nodeName === 'EM'); } }; go(el, 0);
    const t = []; for (const c of o) { if (c.br) { while (t.length && t[t.length - 1].c === ' ') t.pop(); t.push(c); } else if (c.c !== ' ' || (t.length && t[t.length - 1].c !== ' ' && !t[t.length - 1].br)) t.push(c.c === '●' ? { ...c, r: .92 } : c); } while (t.length && t[t.length - 1].c === ' ') t.pop(); return t;
  }
  function wrap(cs, max, w, tr) {
    const L = [[]], words = []; let cur = []; for (const c of cs) { if (c.br) { words.push(cur, 'br'); cur = []; } else if (c.c === ' ') { words.push(cur); cur = []; } else cur.push(c); } words.push(cur);
    for (const q of words) { if (q === 'br') { L.push([]); continue; } const l = L[L.length - 1], t = l.length ? [...l, { c: ' ', a: q[0] && q[0].a }, ...q] : q; if (l.length && wide(t, w, tr) > max) L.push(q); else L[L.length - 1] = t; } return L;
  }
  function fit(cs, w, o) { // the biggest size that still reads comfortably
    const n = cs.length, tall = W < H * .8, one = o.one && !tall, k = n <= 14 ? 0 : n <= 34 ? 1 : n <= 72 ? 2 : n <= 130 ? 3 : 4;
    const cap = Math.min((tall ? [.23, .15, .108, .083, .07][k] : [.2, .112, .07, .046, .037][k]) * W, SH * [.36, .24, .15, .1, .078][k]) * (o.size || 1), ml = (tall ? [3, 5, 7, 9, 11] : [2, 3, 4, 5, 6])[k], bw = (tall ? 1 : [1, .9, .82, .74, .7][k]) * (W - 2 * o.mx), lh = [.98, 1.02, 1.08, 1.16, 1.2][k], tr = [-.042, -.036, -.028, -.018, -.012][k];
    let z = cap, L; for (let i = 0; i < 60; i++) { L = wrap(cs, bw / z, w, tr); if (L.length <= (one ? 1 : 99) && L.length <= Math.max(ml, cs.filter(c => c.br).length + 1) && L.length * lh * z <= o.bh && Math.max(...L.map(l => wide(l, w, tr))) * z <= bw + .5) break; z *= .965; }
    let a = Math.max(...L.map(l => wide(l, w, tr))) * .5, b = Math.max(...L.map(l => wide(l, w, tr))); for (let i = 0; i < 9; i++) { const m = (a + b) / 2, q = wrap(cs, m, w, tr); if (q.length <= L.length && Math.max(...q.map(l => wide(l, w, tr))) <= m + .001) b = m; else a = m; } const q = wrap(cs, b + .0005, w, tr); if (q.length <= L.length) L = q;
    return { L, z, lh: lh * z, tr, k };
  }
  const dotOf = (c, w) => { const m = G.m[c]; let o = m[2], best = null; for (const n of m[6]) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = o; i < o + n; i++) { const X = mix(V[i * 4], V[i * 4 + 2], w), Y = mix(V[i * 4 + 1], V[i * 4 + 3], w); x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } o += n; if (!best || (c === '…' ? x0 > best.x0 : c === 'i' ? y0 > best.y0 : y1 < best.y1)) best = { x0, x1, y0, y1 }; } return { x: (best.x0 + best.x1) / 2 / EM, y: (best.y0 + best.y1) / 2 / EM, r: Math.max(best.x1 - best.x0, best.y1 - best.y0) / 2 / EM }; };

  /* a page is a pile of flat words, each on its own sheet of glass. Seen from the right spot they line up into a sentence. */
  const pile = () => ({ v: [], i: [], sv: [], si: [], l: [] });
  function put(P, c, z, x0, x1, y, s, o = {}) { // one letter: once as a crisp shape, once as a soft one
    const m = G.m[c]; if (!m || !m[5]) return; const k = z / EM, gw = o.w ?? -1, col = o.col || 0, a0 = m[0] * k, a1 = m[1] * k, cs = Math.cos(o.rot || 0), sn = Math.sin(o.rot || 0), tail = [x0, x1, y, s, gw, col, o.h || 0, o.q || 0, o.rot != null ? 0 : a0, o.rot != null ? 0 : a1];
    const n = P.v.length / 14; for (let j = m[2]; j < m[2] + m[3]; j++) { const p = [V[j * 4] * k, V[j * 4 + 1] * k, V[j * 4 + 2] * k, V[j * 4 + 3] * k]; if (o.rot != null) P.v.push(p[0] * cs - p[1] * sn, p[0] * sn + p[1] * cs, p[2] * cs - p[3] * sn, p[2] * sn + p[3] * cs, ...tail); else P.v.push(...p, ...tail); }
    for (let j = m[4]; j < m[4] + m[5]; j++) P.i.push(n + I[j]);
    const q = G.q[c]; if (!q) return; const [tx, ty, tw, th, ex, ey] = q, f = P.sv.length / 14, TW = soft.naturalWidth || 1024, HH = soft.naturalHeight || G.sh; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const X = (ex + a * tw / G.qp) * z, Y = (ey + b * th / G.qp) * z; P.sv.push(o.rot != null ? X * cs - Y * sn : X, o.rot != null ? X * sn + Y * cs : Y, (tx + a * tw) / TW, (ty + b * th) / HH, ...tail); } P.si.push(f, f + 1, f + 2, f, f + 2, f + 3);
  }
  const box = (P, x, y, w, h, col) => { const f = P.v.length / 14; for (const [a, b] of [[0, 0], [w, 0], [w, h], [0, h]]) P.v.push(a, b, a, b, x, x, y, 1, 1, col, b, 0, w, w); P.i.push(f, f + 1, f + 2, f, f + 2, f + 3); };
  /* fine lines: every point is [x, y, depth] */
  function line(P, pts, col, w, t0 = 0, t1 = 1) { const n = pts.length - 1; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[i + 1], q = col + 4 * Math.round(mix(t0, t1, i / n) * 4096); for (const [e, s] of [[0, -1], [0, 1], [1, 1], [0, -1], [1, 1], [1, -1]]) P.l.push(...a, q, ...b, mix(t0, t1, (i + 1) / n), e, s, w); } }
  const circle = (P, cx, cy, r, s, col, w, a0 = 0, t0 = 0, t1 = 1, n = 120) => line(P, Array.from({ length: n + 1 }, (_, i) => { const a = a0 + i / n * Math.PI * 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, s]; }), col, w, t0, t1);
  const vao = (data, sizes, idx) => { const a = gl.createVertexArray(), st = sizes.reduce((x, y) => x + y) * 4; gl.bindVertexArray(a); a.b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, a.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); if (idx) { a.e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, a.e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW); } let o = 0; sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, o); o += n * 4; }); gl.bindVertexArray(null); a.n = idx ? idx.length : data.length / (st / 4); return a; };
  const send = P => ({ m: P.i.length && vao(P.v, [4, 4, 4, 2], P.i), s: P.si.length && vao(P.sv, [4, 4, 4, 2], P.si), l: P.l.length && vao(P.l, [4, 4, 3]) });
  function row(P, cs, z, tr, x, y, al, o) { // one line of type, set twice (thin and bold) so it can grow
    const w0 = wide(cs, 0, tr) * z, w1 = wide(cs, 1, tr) * z; let a = x - w0 * al, b = x - w1 * al; const pos = [];
    cs.forEach((c, i) => { if (i) { a += kern(cs[i - 1].c, c.c, 0) * z; b += kern(cs[i - 1].c, c.c, 1) * z; } pos.push([a, b]); if (c.c !== '●' && !c.skip) put(P, c.c, z, a, b, y, o.s(i, c), { col: c.a === 1 || c.a === true ? 1 : o.col || 0, w: c.w ?? o.w, h: o.h, q: typeof o.q === 'function' ? o.q(i) : o.q }); const g = c.c === '●' ? c.r - tr : null; a += (g ?? adv(c.c, 0)) * z + tr * z; b += (g ?? adv(c.c, 1)) * z + tr * z; }); return { pos, a, b };
  }

  function lay(s, i) { // decides where everything on one page sits, in screen pixels measured from the middle
    const el = s.el, f = s.f, mx = Math.max(22, Math.min(W * .075, 120)), at = (el.dataset.at || f.dataset.at || 'c'), T = W < 820 ? 104 : 108, Bt = W < 820 ? 112 : 104, tall = W < H * .8;
    const lab = f.querySelector('.k'), sub = f.querySelector('.s'), sw = Math.min(W - 2 * mx, 560); for (const e of [lab, sub]) if (e) e.style.maxWidth = sw + 'px';
    const lh = lab ? lab.offsetHeight + 18 : 0, uh = sub ? sub.offsetHeight + 24 : 0, bh = Math.max(90, SH - T - Bt - lh - uh), al = /l/.test(at) ? 0 : /r/.test(at) ? 1 : .5, ax = al === 0 ? -W / 2 + mx : al === 1 ? W / 2 - mx : 0;
    const w = s.w, scene = s.scene, P = pile(), Y = y => H / 2 - y; let L, z, blockH, top, dot, width = 0, lines = [];
    const vy = h => { const tot = h + lh + uh, y0 = /t/.test(at) ? T : /b/.test(at) ? SH - Bt - tot : T + (SH - T - Bt - tot) / 2; return y0 + lh; }; // distance from the top of the screen
    if (scene === 'weeks') {
      const all = +f.dataset.all, done = +f.dataset.done, cols = tall ? 6 : 8, rows = Math.ceil(all / cols), bw = Math.min(W - 2 * mx, tall ? 460 : 1040), cw = bw / cols, ch = Math.min(bh / rows, cw * (tall ? 1 : .8)); z = Math.min(cw * .56, ch * .74); blockH = ch * rows; top = vy(blockH); width = bw;
      for (let n = 1; n <= all; n++) { const c = (n - 1) % cols, r = Math.floor((n - 1) / cols), cs = [...String(n)].map(c => ({ c })), q = row(P, cs, z, -.03, -bw / 2 + cw * (c + .5), Y(top + ch * (r + .5) + z * .35), .5, { s: () => 1 + .035 * (n - 1), w: n <= done ? 1 : 0, q: (n - 1) / all * .998 }); if (n === done) dot = { x: q.b + z * .16, y: Y(top + ch * (r + .5) + z * .35) + z * .09, r: z * .1 }; }
    } else if (scene === 'bars') {
      const d = f.dataset, a = +d.a, b = +d.b, m = Math.max(a, b), bw = Math.min(W * (tall ? .3 : .13), 200), gp = bw * .5, cs = chars(el), t = fit(cs, 1, { mx, bh: bh * .3, size: tall ? .8 : .5 }); z = t.z; const th = t.lh * t.L.length + z * .5, nz = Math.min(bw * .34, 60), lz = Math.max(15, nz * .42), full = bh - th - nz * 1.1 - lz * 1.7; blockH = bh; top = vy(blockH); width = Math.min(W - 2 * mx, 900);
      t.L.forEach((l, k) => row(P, l, z, t.tr, 0, Y(top + z * .76 + k * t.lh), .5, { s: () => 1.12, w: 1 })); const base = Y(top + blockH);
      [[a, d.la, d.ta, -gp / 2 - bw, 2], [b, d.lb, d.tb, gp / 2, 1]].forEach(([n, l, tx, X, col]) => { const h = Math.max(3, full * n / m); box(P, X, base, bw, h, col); row(P, [...tx].map(c => ({ c })), nz, -.03, X + bw / 2, base + h + nz * .3, .5, { s: () => 1, w: 1, h }); row(P, [...l].map(c => ({ c })), lz, 0, X + bw / 2, base + h + nz * 1.25, .5, { s: () => 1, w: .55, h }); }); line(P, [[-gp / 2 - bw - bw * .3, base, 1], [gp / 2 + bw + bw * .3, base, 1]], 0, 1.5);
      const h = full * b / m, tw = wide([...d.tb].map(c => ({ c })), 1, -.03) * nz; dot = { x: gp / 2 + bw / 2 + tw / 2 + nz * .2, y: base + h + nz * .42, r: nz * .13 };
    } else {
      const cs = chars(el), t = fit(cs, Math.max(w, .3), { mx, bh, size: +(el.dataset.size || f.dataset.size) || 1, one: f.dataset.one != null }); L = t.L; z = t.z; blockH = t.lh * (L.length - 1) + z * .98; top = vy(blockH);
      let li = L.length - 1, l = L[li], j = l.length - 1; while (j > 0 && /[”’"')]/.test(l[j].c)) j--; const e = l[j], hero = cs.some(c => c.c === '●'), mark = !hero && e && /[.!?…]/.test(e.c); if (mark && e.c === '.') e.skip = 1;
      const words = L.reduce((n, l) => n + l.filter((c, k) => !k || l[k - 1].c === ' ').length, 0), few = words < 3, all = few ? L.reduce((n, l) => n + l.length, 0) : words, back = i % 2; let word = -1, n = -1, tm = 0; const all_ = L.reduce((n, l) => n + l.length + 4, 0) - 4; s.pen = []; // the words step away from you in order, like glass panes in a row
      const big = +(s.f.dataset.dot2 || 1);
      L.forEach((l, k) => { const y = Y(top + z * .77 + k * t.lh), q = row(P, l, z, t.tr, ax, y, al, { s: (j) => { n++; if (!j || l[j - 1].c === ' ') word++; let u = all > 1 ? (few ? n : word) / (all - 1) : .5; if (back) u = 1 - u; return mix(.86, t.k < 2 ? 1.34 : 1.22, u); }, q: j => k + (tm + j) / all_ * .998 }); const or = dotOf('.', Math.max(w, .6)).r * z; l.forEach((c, j) => s.pen.push([(tm + j) / all_, mix(q.pos[j][0], q.pos[j][1], w), y + or])); s.pen.push([(tm + l.length) / all_, mix(q.a, q.b, w) + or, y + or]); tm += l.length + 4; s.count = all_; lines.push({ y, x0: mix(q.pos[0][0], q.pos[0][1], w), x1: mix(q.a, q.b, w), ws: l.map((c, j2) => !j2 || l[j2 - 1].c === ' ' ? mix(q.pos[j2][0], q.pos[j2][1], w) : null).filter(a => a != null) });
        l.forEach((c, j2) => { const px = mix(q.pos[j2][0], q.pos[j2][1], w); if (c.c === '●') dot = { x: px + c.r * z / 2, y: y + z * .355, r: z * .4 }; else if (c.a === 2) { const o = dotOf(c.c, w); dot = { x: px + o.x * z, y: y + o.y * z, r: o.r * z * 1.28 }; } });
        if (k === li && !dot) { if (mark) { const o = dotOf(e.c, w), r = Math.max(4.5, o.r * z * 1.22) * big; dot = { x: mix(q.pos[j][0], q.pos[j][1], w) + o.x * z + (big > 1 ? r * .86 : 0), y: y + (big > 1 ? r - o.r * z * .1 : o.y * z), r }; } else { const o = dotOf('.', Math.max(w, .6)); dot = { x: mix(q.a, q.b, w) + z * (e && e.c === ',' ? .5 : .16), y: y + o.r * z, r: Math.max(4.5, o.r * z * 1.1) }; } } });
      width = Math.max(...L.map(l => wide(l, w, t.tr))) * z;
    }
    if (f.dataset.dot === 'none') dot = { x: 0, y: 0, r: 0 };
    s.P = P; s.dot = dot; s.z = z; if (s.pen?.length) s.pen[s.pen.length - 1] = [1, dot.x, dot.y]; s.block = { x: ax - width * al, w: width, y: top, h: blockH }; s.bk = [s.block.x + width / 2, Y(top + blockH / 2) - z * .3, width / 2, W / 2];
    /* the free space beside the words, for a drawing */
    const free = tall ? { x: 0, y: Y((T - 20 + top - lh - 24) / 2), r: Math.min(W * .47, Math.max(60, (top - lh - 24 - T + 20) / 2)) } : al === 0 ? (() => { const a = Math.min(ax + width + 40, W * .16), b = W / 2 - mx * .4; return { x: Math.max((a + b) / 2, s.tun ? W * .29 : W * .2), y: Y(T - 30 + (SH - T - Bt + 60) / 2), r: Math.min((b - a) / 2, (SH - T - Bt + 90) / 2) }; })() : { x: -W * .22, y: 0, r: Math.min(W * .24, SH * .34) };
    draw_(s, P, free, lines, i);
    const px = al === 0 ? mx : al === 1 ? W - mx : W / 2, ty = al === 0 ? '0' : al === 1 ? '-100%' : '-50%', ta = al === 0 ? 'left' : al === 1 ? 'right' : 'center'; s.dom = { al }; // small words above and below the big line
    if (lab) s.kpos = [px, ty, top - lh, ta]; if (sub) s.spos = [px, ty, top + blockH + 24 - (scene ? 0 : z * .02), ta];
  }

  /* ---- the drawings: one at most on a page, and each one stands for something ---- */
  function draw_(s, P, free, lines, i) {
    const [kind, n] = (s.f.dataset.art || '').split(' ');
    if (kind === 'rings') { // one ring for every year, like a tree
      const N = +n, gaps = Array.from({ length: N }, (_, k) => .55 + rnd(k * 7 + 3)), sum = gaps.reduce((a, b) => a + b); let r = 0; for (let k = 0; k < N; k++) { r += gaps[k] / sum * free.r; circle(P, free.x, free.y, r, mix(3.1, 1.12, Math.sqrt(k / (N - 1))), k === N - 1 ? 1 : 2, k === N - 1 ? 2.2 : 1.25, rnd(k) * 6.28, k / N * .6, k / N * .6 + .4, 60 + k * 4); } s.art = { c: [free.x, free.y] };
    }
    if (kind === 'ripple') { const d = s.dot; for (let k = 1; k <= 9; k++) circle(P, d.x, d.y, d.r + Math.pow(k, 1.5) * Math.min(W, H) * .035, 1 + k * .16, k === 1 ? 1 : 2, k === 1 ? 2 : 1.25, 0, k / 9 * .55, k / 9 * .55 + .45, 140); }
    if (kind === 'guides') { const z = s.z, far = W * .75; lines.forEach((l, k) => [[0, 1.7], [.527, 1.1], [.707, 1.1]].forEach(([h, w], q) => { const y = l.y + h * z, t = (k * 3 + q) / (lines.length * 3) * .5; line(P, [[-far * 4, y, 1.22], [far * 4, y, 1.22]], 2, w, t, t + .5); })); const a = lines[0], b = lines[lines.length - 1]; [...new Set(lines.flatMap(l => [l.x0, l.x1]).map(Math.round))].forEach((X, k) => line(P, [[X, a.y + z * 1.5, 1.35], [X, b.y - z * .8, 1.35]], 2, 1.1, .4, .9)); }
    if (kind === 'wheel') { // the words sit around one big wheel, and the wheel turns
      const N = +n, tall = W < H * .8, X = tall ? -W * 1.02 : -W * .92, R0 = Math.abs(X) - W / 2 + (tall ? W * .06 : Math.max(22, Math.min(W * .075, 120)) * .62), pt = (a, r) => [X + Math.cos(a) * r, Math.sin(a) * r, 1]; circle(P, X, 0, R0, 1, 2, 1.4, 0, 0, 0, 260);
      const T = N === 5 ? 60 : 60; for (let k = 0; k < T; k++) { const a = k / T * Math.PI * 2, M = k % (T / N) === 0; line(P, [pt(a, R0 - (M ? 26 : k % 2 ? 7 : 13)), pt(a, R0)], M ? 1 : 2, M ? 3 : 1.25, 0, 0); } s.art = { c: [X, 0], n: N };
    }
    if (s.tun) { const c = [free.x, free.y]; s.art = { c }; s.axis = [c[0] * U, c[1] * U, -D]; s.end = { k: 7.6, r: 2.5 }; }
  }
  function tunnel(s) { // rings of her own words, all the way down to the light
    const P = pile(), W0 = s.f.dataset.words.split('|'), n = 10, rad = Math.max(4.4, Math.min(7.4, 24 * TH * W / H * .7)), [cx, cy] = s.art.c; for (let i = 0; i < n; i++) { const sc = 2 * Math.pow(1.155, i), z = .78 / U, t = [...(W0[i % W0.length] + '   ')], one = wide(t.map(c => ({ c })), .5, 0) * .78, rep = Math.max(1, Math.round(2 * Math.PI * rad / one)), step = 2 * Math.PI / rep; const a = i * .7; for (let r = 0; r < rep; r++) { let b = a + r * step; const k = step / one; for (const c of t) { const w = adv(c, .5) * .78 * k, th = -(b + w / 2), ro = th - Math.PI / 2, hw = adv(c, .5) * z / sc / 2, X = cx + Math.cos(th) * rad / U / sc - Math.cos(ro) * hw, Yy = cy + Math.sin(th) * rad / U / sc - Math.sin(ro) * hw; put(P, c, z / sc, X, X, Yy, sc, { rot: ro, w: .5, col: 2 }); b += w; } } } P.l = []; return P;
  }
  function measure() {
    W = document.documentElement.clientWidth; const r = document.getElementById('svh'); SH = r ? r.offsetHeight || innerHeight : innerHeight; H = cv.clientHeight || innerHeight; sharp(); U = 2 * D * TH / H;
  }
  const sharp = () => { dpr = Math.min(devicePixelRatio || 1, cap); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); };
  function pace(ms) { // if this computer is struggling, draw slightly softer so the movement stays smooth
    if (ms > 120) return; slow += (ms - slow) * .08; if (++count > 40 && slow > 24 && Math.min(devicePixelRatio || 1, cap) > 1) { cap = Math.max(1, Math.min(devicePixelRatio || 1, cap) - .5); sharp(); slow = 16; count = 0; }
  }
  function free(s) { for (const g of [s.gpu, s.xtra]) if (g) for (const m of [g.m, g.s, g.l]) if (m) { gl.deleteBuffer(m.b); if (m.e) gl.deleteBuffer(m.e); gl.deleteVertexArray(m); } s.gpu = s.xtra = null; }
  function build(story) { // called for every new page and whenever the window changes size
    S.forEach(free); S = []; if (!story) { live = false; return 0; } measure();
    const mv = m => { const [a, b] = (m || 'in').split('.'); return { move: a, type: TYPE.indexOf(b) }; }; story.querySelectorAll('.f').forEach((f, fi) => { const li = f.querySelectorAll('ol.t>li'), t = f.querySelector('.t'), d = f.dataset, base = { f, fi, tone: d.bg || 'white', w: d.weight != null ? +d.weight : 1, grow: d.grow != null, scene: d.scene === 'tunnel' ? '' : d.scene || '', tun: d.scene === 'tunnel', keep: d.keep != null }; const each = (d.each || 'spin').split(' '); if (li.length) li.forEach((e, k) => S.push({ ...base, el: e, ...mv(k ? each[(k - 1) % each.length] : d.move), short: k < li.length - 1, w: e.dataset.weight != null ? +e.dataset.weight : base.w })); else S.push({ ...base, el: t, ...mv(d.move) }); });
    const vh = 2 * D * TH, vw = vh * W / H, hd = Math.hypot(W, H) / 2 * U; S.forEach(lay);
    S.forEach((s, i) => { s.dw = [s.dot.x * U, s.dot.y * U, -D]; s.dr = s.dot.r * U; });
    S.forEach((b, i) => { // how to get from the page before to this one
      if (!i) return; const a = S[i - 1];
      b.T = a.tun ? TIME.tunnel : (TIME[b.move] || 1600) + (TYPE[b.type] === 'write' ? 900 : TYPE[b.type] === 'bend' ? 350 : 0); if (FLAT.includes(b.move)) { b.fx = b.move; return; }
      if (b.move === 'in' || b.move === 'out') { const outer = b.move === 'in' ? a : b, light = b.move === 'in' && a.tun, axis = light ? a.axis : null, c = light ? axis.map(k => k * a.end.k) : outer.dw, r = light ? a.end.r : Math.max(outer.dr, .02), k = r / ((b.keep ? 1.16 : 1.42) * hd); let turn = rol(b.move === 'in' ? +(b.f.dataset.turn || 0) : 0), n = [0, 0, 1]; if (light) { const l = Math.hypot(...axis); n = axis.map(k => -k / l); const ang = Math.acos(clamp(n[2])), ax = [-n[1], n[0], 0], m = Math.hypot(...ax) || 1; turn = qAxis(ax[0] / m, ax[1] / m, 0, ang); } b.nest = { c, r, k, turn, n, light, out: b.move === 'out' }; if (b.move === 'out') b.dot0 = TONE[a.tone][0]; else a.dot1 = TONE[b.tone][0]; }
      else { const m = (MOVES[b.move] || MOVES.right)(vw, vh, a, b), bow = m.b || [0, 0, 0], mid = qRot(qSlerp([0, 0, 0, 1], m.q, .5), bow); b.go = { ...m, c1: add(m.t.map(k => k / 3), mid, 1.33), c2: add(m.t.map(k => k * 2 / 3), mid, 1.33) }; }
    });
    live = true; return S.length;
  }

  /* ---- where is the camera? Every page has its own little world with the reader at the middle of it, looking straight at the words. ---- */
  const ONE = { p: [0, 0, 0], q: [0, 0, 0, 1] };
  function through(n, e) { // between a page and the page inside its dot. e = 0: outside, e = 1: inside.
    const end = D * n.k; let p, q, d; if (n.light) { const L = Math.hypot(...n.c), t = ease(e); d = mix(L, end, t); p = add(n.c, n.n, d); q = qSlerp(ONE.q, n.turn, smooth(0, .8, e)); }
    else { d = D * Math.pow(n.k, e); const m = (1 - smooth(0, .8, e)) * d / D; p = [n.c[0] - n.c[0] * m, n.c[1] - n.c[1] * m, n.c[2] + d]; q = qSlerp(ONE.q, n.turn, ease(e)); }
    const rest = add(n.c, n.n, end), inv = conj(n.turn); return { outer: { p, q, foc: d }, inner: { p: qRot(inv, add(p, rest, -1)).map(k => k / n.k), q: qMul(inv, q), foc: d / n.k }, d };
  }
  function draw() {
    const n = S.length, k = clamp(Math.floor(x + 1e-6), 0, n - 1), f = clamp(x - k), A = S[k], B = f > 1e-4 && k < n - 1 ? S[k + 1] : null, sp = Math.min(1, Math.abs(v) * .5), th = TH * (1 + .1 * sp), as = cv.width / cv.height, cw = cv.width, ch = cv.height, px = ch / 2 / th;
    const lean = p => ({ p: add(p.p, qRot(p.q, [ptr[0] * .22, ptr[1] * .15, 0])), q: qMul(p.q, qMul(yaw(ptr[0] * 1.2), pit(-ptr[1] * .85))), foc: p.foc || D });
    const near = .06, F = 400, Pm = new Float32Array([1 / (th * as), 0, 0, 0, 0, 1 / th, 0, 0, 0, 0, (F + near) / (near - F), -1, 0, 0, 2 * F * near / (near - F), 0]);
    const cam = c => { const qi = conj(c.q); return { ...c, qi, m: new Float32Array(mat(qi, qRot(qi, c.p.map(k => -k)))), scr: w => { const o = qRot(qi, add(w, c.p, -1)), z = -o[2]; return z < .02 ? null : [(o[0] / (z * th * as) * .5 + .5) * cw, (o[1] / (z * th) * .5 + .5) * ch, z]; } }; };
    let ca, cb, mask = [0, 0, 0, 0], edge = [0, 0, 0], ma = 0, mb = 0, e = f, nest = null, fold = 0;
    const out3 = t => 1 - Math.pow(1 - clamp(t), 3), rest = s => [cw / 2 + s.dot.x * dpr, ch / 2 + s.dot.y * dpr], fx = B && B.fx, half = D * th; let M = [0, 0, 0, 0], cut = null, ball = null, tied = false, setA = 1, setB = 1;
    if (x < 0 && A.type > 0) { const t = ease(-x); ca = cam(lean({ p: [0, 0, 1.2 * t], q: rol(0) })); }
    else if (x < 0) { const t = ease(-x); ca = cam(lean({ p: [1.2 * t, -.8 * t, 11 * t], q: rol(9 * t) })); }
    else if (!B) ca = cam(lean(ONE));
    else if (fx) { // the flat ones
      e = ease(f); const away = 1 - out3(f), alt = (k % 2 ? -1 : 1); ca = cam(lean(ONE)); cb = cam(lean(ONE));
      if (fx === 'dots') { const o = A.dot.r ? rest(A) : [cw / 2, ch / 2]; ca = cam(lean({ p: [0, 0, -1.5 * e], q: ONE.q })); cb = cam(lean({ p: [0, 0, 3 * away], q: ONE.q })); mask = [o[0], o[1], 0, 0]; M = [ch / (W < H ? 17 : 13), smooth(.02, .8, f), Math.hypot(Math.max(o[0], cw - o[0]), Math.max(o[1], ch - o[1])), 0]; ma = 6; mb = 5; }
      if (fx === 'bars') { ca = cam(lean({ p: [0, -1.5 * e, 0], q: ONE.q })); cb = cam(lean({ p: [0, 3.4 * away, 0], q: ONE.q })); M = [W < H ? 5 : 9, smooth(.02, .86, f), W < H ? k % 2 : k % 3, 0]; ma = 8; mb = 7; }
      if (fx === 'tide') { const am = .3 * Math.sin(Math.PI * clamp(f * 1.05)), lim = 1.03 + am * 1.5; ca = cam(lean({ p: [0, -1.2 * e, 0], q: rol(-2 * alt * e) })); cb = cam(lean({ p: [0, 3.2 * away, 0], q: rol(5 * alt * away) })); edge = [0, -1, mix(lim, -lim, e)]; M = [am, 1.9 / Math.max(.7, as * .62), 1.2 + f * 4.2 * alt, 0]; ma = 12; mb = 11; }
      if (fx === 'cut') { const an = (-9 * alt) * R, n = [-Math.sin(an), Math.cos(an)], u = [n[1], -n[0]], z0 = (A.bk[1] / (H / 2)) * n[1] + (A.bk[0] / (H / 2)) * n[0], full = Math.abs(n[0]) * as + n[1] + Math.abs(z0) + .05, sl = .34 * ease(f / .5), g = full * ease((f - .16) / .84), side = d => cam(lean({ p: [-(u[0] * sl + n[0] * g) * d * half, -(u[1] * sl + n[1] * g) * d * half, 0], q: ONE.q })); cut = { n, z0, g, up: side(1), dn: side(-1) }; ca = cut.up; cb = cam(lean({ p: [0, 0, 2.4 * away], q: ONE.q })); ma = 3; mb = 13; edge = [...n, g]; M = [z0, 0, 0, 0]; tied = true; setA = 0; }
      if (fx === 'card' || fx === 'deal') { // a page becomes a card in somebody's hand
        const c = fx === 'card', t = c ? f : 1 - f, sc = mix(1, W < H ? .7 : .56, ease(t / .46)), fl = c ? Math.pow(clamp((t - .26) / .74), 1.7) : Math.pow(clamp((t - .2) / .8), 1.35), th0 = 30 * alt * fl * R * (c ? -1 : 1), dir = [[1, .75], [-1, .6], [.9, -.8]][k % 3], T = [dir[0] * fl * (as + 1), dir[1] * fl * 2.1 + .1 * Math.sin(fl * 3.14)], cs = Math.cos(th0), sn = Math.sin(th0), o = { p: [-(cs * T[0] + sn * T[1]) / sc * half, -(-sn * T[0] + cs * T[1]) / sc * half, D * (1 / sc - 1)], q: rol(-th0 / R), foc: D / sc };
        const back = c ? away : ease(f), under = { p: [0, 0, (c ? 1.9 : -1.4) * back], q: ONE.q }; if (c) { ca = cam(o); cb = cam(lean(under)); ma = 9; mb = 10; setA = 0; } else { cb = cam(o); ca = cam(lean(under)); ma = 10; mb = 9; setB = 0; }
        mask = [cw / 2 + T[0] * ch / 2, ch / 2 + T[1] * ch / 2, 0, 0]; M = [cw / 2 * sc, ch / 2 * sc, Math.min(cw, ch) * .06 * smooth(0, .3, t), th0]; tied = true;
      }
      if (fx === 'swap') setA = setB = 0;
      if (!tied) ball = hop(A, B, f, rest);
    }
    else if (B.nest) { nest = B.nest; const t = through(nest, nest.out ? 1 - ease(f) : ease(f)); ca = cam(lean(nest.out ? t.inner : t.outer)); cb = cam(lean(nest.out ? t.outer : t.inner)); if (!nest.out) ca.foc = t.outer.foc; const o = nest.out ? cb : ca, c = o.scr(nest.c) || [cw / 2, ch / 2, .02]; mask = [c[0], c[1], nest.r / c[2] * px, 0]; ma = nest.out ? 1 : 2; mb = nest.out ? 2 : 1; }
    else { const g = B.go; e = ease(f); const c = g.path ? g.path(e) : { p: bez(ONE.p, g.c1, g.c2, g.t, e), q: qSlerp(ONE.q, g.q, e) }, inv = conj(g.q); ca = cam(lean(c)); cb = cam(lean({ p: qRot(inv, add(c.p, g.t, -1)), q: qMul(inv, c.q) })); if (A.tone !== B.tone) { const E = g.r ? qRot(rol(-35 * (e - .5)), [...g.e, 0]) : g.e, rel = g.a * (.5 - e), pos = g.a ? (Math.abs(rel) > 80 ? Math.sign(rel) * 9 : Math.tan(rel * R) / th) : (1 - 2 * e) * (Math.abs(E[0]) * as + Math.abs(E[1])) * 1.08; edge = [E[0], E[1], pos]; ma = 4; mb = 3; fold = .1 * Math.sin(e * Math.PI); } }
    const tone = s => TONE[s.tone], dotAt = (c, s) => s.tun ? c.scr(s.axis.map(k => k * s.end.k)) : c.scr(s.dw), dotR = s => s.tun ? s.end.r : s.dr;
    const lerp3 = (a, b, t) => a.map((q, i) => mix(q, b[i], t)), dotCol = (s, i) => { const base = tone(s)[2], a = s.dot0 || s.dot1 || base, b = s.dot1 || s.dot0 || base; return lerp3(a, b, smooth(.02, .2, x - i)); };

    const setMask = (u, m) => { gl.uniform4f(u.uC, mask[0], mask[1], mask[2], m); gl.uniform4f(u.uM, ...M); gl.uniform3f(u.uE, ...edge); gl.uniform2f(u.uZ, cw, ch); };
    const quad = a => { gl.bindVertexArray(QB); gl.bindBuffer(gl.ARRAY_BUFFER, QB.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.DYNAMIC_DRAW); }, full = [0, 0, cw, 0, 0, ch, cw, ch];
    gl.viewport(0, 0, cw, ch); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);

    /* the room: a flat colour with soft light coming from the dot */
    if (B && !nest && !fx) ball = flying(A, B, e, ca, cb, th, px); const writes = B && !nest && TYPE[B.type] === 'write'; if (writes) ball = pen(B, f, ball, cb, px);
    const light = (c, s, i) => { const p = ball ? [ball.x, ball.y] : dotAt(c, s) || [cw / 2, ch / 2]; return [clamp(p[0], -cw * .2, cw * 1.2), clamp(p[1], -ch * .2, ch * 1.2), s.tone === 'black' && dotR(s) === 0 ? .25 : 1, 1]; };
    const q = pr.q.u, inC = nest && nest.out; gl.useProgram(pr.q.p); const r0 = nest ? (inC ? B : A) : A, r1 = nest ? (inC ? A : B) : B || A, c0 = r0 === A ? ca : cb, c1 = r1 === A ? ca : cb; setMask(q, nest ? 1 : B && ma ? (fx ? mb : 3) : 0);
    gl.uniform4fv(q.uL, new Float32Array([...light(c0, r0), ...(nest ? [mask[0], mask[1], .9 * smooth(60 * dpr, 500 * dpr, mask[2]), smooth(200 * dpr, 900 * dpr, mask[2])] : light(c1 || c0, r1))])); for (const [k, i] of [['uBg', 0], ['uHi', 4], ['uLo', 5]]) gl.uniform3fv(q[k], new Float32Array([...tone(r0)[i], ...tone(r1)[i]])); gl.uniform1f(q.uNo, fold); gl.uniform1i(q.uMode, 0); quad(full); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const moving = B ? smooth(0, .16, Math.min(f, 1 - f)) : x < 0 ? smooth(0, .5, -x) : 0;
    const scene = (s, i, c, m, a, o = {}) => { // draws one page: far specks, fine lines, soft words, crisp words
      if (a < .01) return; const t = tone(s); if (!s.gpu) s.gpu = send(s.P); const arr = x >= i ? 1 : x - i + 1; let bl = o.sharp ? 0 : (o.bl ?? (o.set === 0 ? 0 : .16)) * moving; const going = fx === 'swap' && s === A, f0 = x < 0 ? .12 : TIME0[B?.move] ?? .36; let mo = 0, T_ = 1; if (going) { mo = TYPE[B.type] === 'write' ? 1 : B.type; T_ = 1 - smooth(0, .5, f); } else if (arr < 1 && s.type > 0 && !o.inside && !o.only) { mo = s.type; T_ = clamp((arr - f0) / (1 - f0)); } const plain = mo > 0 && mo !== 5; if (plain) bl = 0;
      const use = (p) => { gl.useProgram(p.p); const u = p.u; setMask(u, m); gl.uniformMatrix4fv(u.uV, false, c.m); gl.uniformMatrix4fv(u.uP, false, Pm); if (u.uU) gl.uniform1f(u.uU, U); if (u.uFg) { gl.uniform3f(u.uFg, ...t[1]); gl.uniform3f(u.uAc, ...t[2]); gl.uniform3f(u.uDm, ...t[3]); gl.uniform1f(u.uA, p === pr.l && going ? a * (1 - smooth(0, .4, f)) : a); gl.uniform1f(u.uHot, o.hot || 0); } if (u.uFoc) gl.uniform1f(u.uFoc, c.foc); if (u.uBl) gl.uniform1f(u.uBl, bl); if (u.uPx) gl.uniform1f(u.uPx, dpr); return u; };
      if (s.tone === 'black' && !o.sharp && !o.only) { const u = use(pr.d); gl.uniform3f(u.uEy, ...c.p); gl.uniform1f(u.uS, LAT.s); gl.uniform1f(u.uBl, .25 + .75 * moving); gl.uniform1f(u.uQ, a * (o.q ?? 1) * .5); gl.uniform3f(u.uTn, 1, .78, .66); gl.bindVertexArray(LAT); gl.drawArrays(gl.POINTS, 0, LAT.n); }
      const G_ = o.only || s.gpu; if (G_.l) { const u = use(pr.l); gl.uniform1f(u.uDr, x >= i ? 1.01 : smooth(.42, 1, arr) * 1.01); gl.bindVertexArray(G_.l); gl.drawArrays(gl.TRIANGLES, 0, G_.l.n); }
      const W_ = o.w ?? (s.grow ? s.w * ease(1 - clamp((1 - arr) * 1.5)) : s.w), Gr = s.scene === 'bars' ? (going ? 1 - smooth(0, .45, f) : smooth(.4, 1, arr)) : 1;
      for (const [p, g] of [[pr.b, G_.s], [pr.g, G_.m]]) if (g && (p === pr.g || bl > 0)) { const u = use(p); gl.uniform1f(u.uW, W_); gl.uniform1f(u.uAsp, as); gl.uniform2f(u.uPt, ...pt); gl.uniform1f(u.uPw, o.sharp ? 0 : pw * (1 - moving)); gl.uniform1f(u.uMo, mo); gl.uniform1f(u.uT, T_); gl.uniform1f(u.uDi, going ? -1 : 1); gl.uniform1f(u.uEm, s.z); gl.uniform4f(u.uBk, ...(s.bk || [0, 0, 1, 1])); gl.uniform1f(u.uBk2, s.count || 20); gl.uniform1f(u.uBk3, s.block.h); gl.uniform1f(u.uSp, plain ? 0 : o.set ?? 1); if (p === pr.g) gl.uniform1f(u.uGr, Gr); if (p === pr.b) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, TX); gl.uniform1i(u.uTx, 0); } gl.bindVertexArray(g); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); }
    };
    const dotDraw = (X, Y, r, col, m, a = 1) => { gl.useProgram(pr.q.p); setMask(q, m); gl.uniform1i(q.uMode, 1); gl.uniform1f(q.uA, a); gl.uniform3f(q.uDot, X, Y, r); gl.uniform3f(q.uDc, ...col); const g = r + 2; quad([X - g, Y - g, X + g, Y - g, X - g, Y + g, X + g, Y + g]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    const paint = (s, i, c, m, a, o) => {
      if (s.tun) { if (!s.xtra) s.xtra = send(tunnel(s)); scene(s, i, c, m, a * (o?.inside ? 1 : smooth(0, .75, x >= i ? 1 : x - i + 1)), { ...o, only: s.xtra, w: .5, hot: 1, bl: .1 }); }
      scene(s, i, c, m, a, o);
    };
    const dotOn = (s, i, c, m, a = 1) => { const r = dotR(s); if (!r) return; const p = dotAt(c, s); if (p) dotDraw(p[0], p[1], r / p[2] * px, dotCol(s, i), m, a); if (s.keep && i && p && s === A) { const nn = s.nest, sv = mask, R1 = r / p[2] * px, t = through(nn, 0), rel = { p: qRot(conj(nn.turn), add(c.p, add(nn.c, nn.n, D * nn.k), -1)).map(k => k / nn.k), q: qMul(conj(nn.turn), c.q), foc: 1 }; mask = [p[0], p[1], R1, 0]; if (m < 2.5) scene(S[i - 1], i - 1, cam(rel), 1, a, { sharp: 1 }); mask = sv; } };

    if (!B) { paint(A, k, ca, 0, x < 0 ? 1 - smooth(.6, 1, -x) : 1); dotOn(A, k, ca, 0); }
    else if (nest) {
      const [o, oi, oc, om, s, si, sc, sm] = nest.out ? [B, k + 1, cb, mb, A, k, ca, ma] : [A, k, ca, ma, B, k + 1, cb, mb], show = s.keep || B.keep ? 1 : smooth(34 * dpr, 120 * dpr, mask[2]);
      paint(o, oi, oc, om, 1); if (nest.out || !o.tun) { /* the dot itself is the opening, so nothing to add */ }
      paint(s, si, sc, sm, show, { inside: 1, set: smooth(.93, 1, nest.out ? 1 - f : f), q: smooth(.5, 1, mask[2] / Math.hypot(cw, ch) * 2) }); dotOn(s, si, sc, sm, show);
    } else if (fx) {
      if (cut) { edge = [...cut.n, cut.z0 + cut.g]; paint(A, k, cut.up, 3, 1, { set: 0 }); dotOn(A, k, cut.up, 3); edge = [...cut.n, cut.z0 - cut.g]; paint(A, k, cut.dn, 4, 1, { set: 0 }); dotOn(A, k, cut.dn, 4); edge = [...cut.n, cut.g]; }
      else { paint(A, k, ca, ma, 1, { set: setA }); if (tied) dotOn(A, k, ca, ma); }
      paint(B, k + 1, cb, mb, 1, { set: setB }); if (tied && !writes) dotOn(B, k + 1, cb, mb, fx === 'deal' ? 1 : smooth(.45, .8, f)); if (ball) thread(tied);
    } else {
      const over = ma === 0, a = over ? 1 - smooth(B.go.straight ? .3 : .45, .85, f) : 1, b = over ? smooth(B.go.straight ? .3 : .12, .62, f) : 1;
      paint(A, k, ca, ma, a, { q: 1 - e }); paint(B, k + 1, cb, mb, b, { q: e }); if (A.keep) dotOn(A, k, ca, ma);
      if (ball) thread();
    }
    function thread(only) { // the dot travels ahead of you, on a fine thread
      if (ball.r > .3) {
        const T = ball.trail, w = dpr * .8, Q = []; for (let j = 1; j < T.length; j++) { const dx = T[j][0] - T[j - 1][0], dy = T[j][1] - T[j - 1][1], l = Math.hypot(dx, dy) || 1, z = w * (1 - j / T.length) + .25 * dpr; Q.push(T[j][0] - dy / l * z, T[j][1] + dx / l * z, T[j][0] + dy / l * z, T[j][1] - dx / l * z); }
        for (const [m, col] of only ? [[mb, B]] : ma ? [[ma, A], [mb, B]] : [[0, A]]) { const cc = col === A ? dotCol(A, k) : dotCol(B, k + 1); if (Q.length > 7) { gl.useProgram(pr.q.p); setMask(q, m); gl.uniform1i(q.uMode, 2); gl.uniform1f(q.uA, .75 * smooth(0, .2, Math.min(f, 1 - f) * 2)); gl.uniform3f(q.uDc, ...cc); quad(Q); gl.drawArrays(gl.TRIANGLE_STRIP, 0, Q.length / 2); } if (!A.keep || m !== ma || fx) dotDraw(ball.x, ball.y, ball.r, cc, m); }
      }
    }
    gl.bindVertexArray(null);
  }
  const TIME0 = { swap: .3, dots: .34, bars: .34, tide: .36, cut: .42, card: .3, deal: .62 };
  function hop(A, B, f, rest) { // the dot jumps from one sentence to the next, in a flat arc
    const a = A.dot.r ? rest(A) : rest(B), b = B.dot.r ? rest(B) : a, up = (Math.hypot(b[0] - a[0], b[1] - a[1]) * .22 + ch() * .06) * (b[1] >= a[1] ? 1 : -.8), at = f => { const t = ease(clamp(f * 1.12)); return [mix(a[0], b[0], t), mix(a[1], b[1], t) + Math.sin(t * Math.PI) * up]; }, c = at(f), t = ease(clamp(f * 1.12)), trail = []; for (let j = 0; j <= 30; j++) trail.push(at(Math.max(0, f - j * .009)));
    return { x: c[0], y: c[1], r: mix(A.dot.r, B.dot.r, t) * dpr, trail };
  }
  function pen(B, f, ball, c, px) { // the dot writes the sentence and ends up as its full stop
    const f0 = TIME0[B.move] ?? .36, P = B.pen, at = f => { const u = clamp((f - f0) / (1 - f0)); let i = 0; while (i < P.length - 2 && u >= P[i + 1][0]) i++; const a = P[i], b = P[i + 1], t = clamp((u - a[0]) / Math.max(1e-6, b[0] - a[0])); return c.scr([mix(a[1], b[1], t) * U, mix(a[2], b[2], t) * U, -D]); }, p = at(f); if (!p) return ball;
    const w = smooth(f0 - .16, f0, f), r = B.dr / p[2] * px, trail = []; if (w < 1) { if (!ball) return { x: p[0], y: p[1], r: r * w, trail }; return { x: mix(ball.x, p[0], w), y: mix(ball.y, p[1], w), r: mix(ball.r, r, w), trail: ball.trail.map(q => [mix(q[0], p[0], w), mix(q[1], p[1], w)]) }; }
    return { x: p[0], y: p[1], r, trail };
  }
  const ch = () => cv.height;
  function flying(A, B, e, ca, cb, th, px) { // the dot between two rooms, measured in the first one
    const g = B.go, bw = add(g.t, qRot(g.q, B.dw)), lead = e => ease(clamp(e * 1.18)), at = e => { const t = lead(e), a = A.dr ? A.dw : bw, b = B.dr ? bw : add(A.dw, g.t); if (g.path) { const r = g.path(e); return add(r.p, qRot(r.q, a.map((k, i) => mix(k, B.dw[i], ease(e))))); } return bez(a, add(a, g.c1), add(b, add(g.c2, g.t, -1)), b, t); }, c = ca.scr(at(e)); if (!c) return { x: -999, y: -999, r: 0, trail: [] };
    const t = lead(e), trail = []; for (let j = 0; j <= 30; j++) { const p = ca.scr(at(Math.max(0, e - j * .011))); if (!p) break; trail.push(p); } return { x: c[0], y: c[1], r: mix(A.dr, B.dr, t) * (1 - .2 * Math.sin(t * Math.PI)) / c[2] * px, trail };
  }
  const FR = () => { const i = Math.round(clamp(x, 0, S.length - 1)); return { i, s: S[i], off: Math.abs(x - i), tone: S[i].tone }; };
  let run = null, pull = 0, onLand = () => {};
  const glide = t => 1 - Math.pow(1 - t, 1.75);
  function step(dt) {
    if (run) { run.t += dt * 1000; const q = clamp(run.t / run.T), n = mix(run.a, run.b, glide(q)); v = (n - x) / Math.max(dt, .001); x = n; if (q >= 1) { x = goal = run.b; v = 0; run = null; pull = 0; onLand(); } }
    else { v = 0; x += (goal + pull - x) * Math.min(1, dt * 11); }
    pw += (pwT - pw) * Math.min(1, dt * 6); for (const a of [0, 1]) ptr[a] += (look[a] - ptr[a]) * Math.min(1, dt * 4);
  }
  const still = () => !run && Math.abs(goal + pull - x) < .0006 && Math.abs(pw - pwT) < .004 && Math.hypot(look[0] - ptr[0], look[1] - ptr[1]) < .003;
  function tick(t) { raf = 0; if (!live || cover) { last = 0; return; } const dt = Math.min(.07, last ? (t - last) / 1000 : .016); if (last) pace(t - last); last = t; step(dt); if (still()) { x = goal + pull; v = 0; ptr = [...look]; } draw(); onRest(FR()); if (!still()) wake(); else last = 0; }
  const wake = () => { if (!raf && live) raf = requestAnimationFrame(tick); };
  const place = s => { for (const [k, c] of [['kpos', '.k'], ['spos', '.s']]) if (s[k]) { const e = s.f.querySelector(c), [a, b, y, ta] = s[k]; e.style.cssText = `max-width:${e.style.maxWidth};left:${a}px;top:${y}px;transform:translateX(${b});text-align:${ta}`; } };
  return {
    boot, build: el => build(el), wake, ready: softReady, frames: () => S, place,
    go(u) { u = clamp(u, 0, S.length - 1); const a = Math.min(goal, u), n = Math.abs(u - goal); goal = u; run = { a: x, b: u, t: 0, T: n > 1 ? 1500 : S[a + 1]?.T || 1500 }; wake(); }, pull(d) { if (!run) { pull = clamp(goal + d, 0, S.length - 1) - goal; wake(); } }, get moving() { return !!run; }, set land(f) { onLand = f; }, jump(u, from = 0) { x = goal = u; v = 0; pull = 0; run = null; if (from) { x = u - from; run = { a: x, b: u, t: 0, T: 1900 }; } wake(); }, get x() { return x; }, get lean() { return Math.hypot(...ptr); }, get goal() { return goal; },
    point(a, b) { pt = look = [a, b]; pwT = .5; clearTimeout(calmer); calmer = setTimeout(() => { look = [0, 0]; wake(); }, 220); wake(); }, away() { look = [0, 0]; pwT = 0; wake(); }, cover(b) { if (cover !== b) { cover = b; if (!b) wake(); } }, set rest(f) { onRest = f; },
    get cap() { return cap; }, now(u, vel = 0) { run = null; pull = 0; x = goal = u; v = vel; draw(); onRest(FR()); v = 0; }, hold() { cancelAnimationFrame(raf); raf = 1; }
  };
})();
