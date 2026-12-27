/* space.js: turns the lines of a story into a place you travel through.
   Everything is flat: three flat colours, flat letters, and dots.
   There are always 32 dots, one for each week of the internship, plus one more: the orange one, which is Vaniessa.
   On every page the 32 dots move into a simple picture of what the sentence says.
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
     "in":  the full stop opens, and the next page is inside it.
     "out": you pull back, and the page you were on becomes the full stop of the next one.
     The rest turn, fall, climb and roll. t: how far. q: which way to turn. b: how much to swing out. e: the side the new page comes in from. */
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
  };

  /* pages that stay flat and arrive as a shape:
     "dots": printed in, dot by dot. "bars": columns rise like a chart. "tide": a wave carries it in. "cut": the page is sliced open.
     "card": the old page shrinks to a card and is thrown away. "deal": the new one is thrown in. "swap": same colour, only the letters change. */
  const FLAT = ['dots', 'bars', 'tide', 'cut', 'card', 'deal', 'swap'], TIME = { in: 1750, out: 1750, swap: 1450, bars: 1700 };
  const TIME0 = { swap: .3, dots: .34, bars: .34, tide: .36, cut: .42, card: .3, deal: .62 }; // when the letters start to arrive
  /* and how the letters behave when they get there */
  const TYPE = ['', 'rise', 'gather', 'comb', 'bend', 'wave', 'lines', 'write', 'fade'];

  /* ---- the three colours. Flat, with nothing behind the words. ---- */
  const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
  const TONE = { // page, letters and dots, the one accent, quiet
    white: ['#ffffff', '#0b0b0b', '#ff5a00', '#d9d6d3'],
    black: ['#0b0b0b', '#ffffff', '#ff5a00', '#4a4a4a'],
    orange: ['#ff5a00', '#0b0b0b', '#ffffff', '#d94c00'],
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
    vAl=1.;vCy=.3;if(uMo<.5)return c+v;if(a2.w>99.){vAl=smoothstep(.1,.6,uT*1.5-(a2.w-100.)*.5);return c+v;}float q=fract(a2.w)/.998,ln=floor(a2.w),t,k;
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
  const VQ = HEAD + `layout(location=0)in vec2 a;uniform vec2 uZ;void main(){gl_Position=vec4(a/uZ*2.-1.,0.,1.);}`;
  const FQ = HEAD + `uniform vec3 uBg[2];${MASK}out vec4 o;void main(){o=vec4(mix(uBg[0],uBg[1],uC.w>.5?cov():0.),1.);}`;
  const VC = HEAD + `layout(location=0)in vec2 a;layout(location=1)in vec4 b;layout(location=2)in vec4 c;uniform vec2 uS;flat out vec4 vB;flat out vec4 vC;void main(){vB=b;vC=c;gl_Position=vec4(a/uS*2.-1.,0.,1.);}`;
  const FC = HEAD + `flat in vec4 vB;flat in vec4 vC;uniform float uLw;${MASK}out vec4 o;void main(){float d=distance(gl_FragCoord.xy,vB.xy),h=vB.w,i=h*(vB.z-uLw)-(1.-h)*2.,a=clamp(vB.z-d+.5,0.,1.)*(1.-clamp(i-d+.5,0.,1.));if(a<=0.)discard;o=vec4(vC.rgb,a*vC.a*cov());}`;

  const N = 32; // the dots: one for every week, 10 August 2026 to 22 March 2027
  let cap = 2, slow = 16, count = 0, gl, pr = {}, cv, QB, CB, TX, W, H, SH, dpr, U, S = [], x = 0, v = 0, goal = 0, raf = 0, last = 0, onRest = () => {}, live = false, ptr = [0, 0], pt = [9, 9], pp = [0, 0], look = [0, 0], calmer, pw = 0, pwT = 0, cover = false;
  const soft = new Image(); const softReady = new Promise(r => { soft.onload = () => { TX && texture(); r(); wake(); }; soft.onerror = r; }); soft.src = G.s;
  const prog = (a, b) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k.replace('[0]', '')] = gl.getUniformLocation(p, k); } return { p, u }; };
  function boot(canvas) {
    cv = canvas; gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) return false;
    setup(); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; }); cv.addEventListener('webglcontextrestored', () => { setup(); S.forEach(s => s.gpu = null); wake(); });
    return true;
  }
  function texture() { gl.bindTexture(gl.TEXTURE_2D, TX); if (!soft.complete || !soft.naturalWidth) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([0])); return; } gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, soft); for (const [k, q] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, q); }
  function setup() {
    pr = { g: prog(VS, FS), b: prog(VB, FB), l: prog(VL, FL), q: prog(VQ, FQ), c: prog(VC, FC) }; TX = gl.createTexture(); texture();
    const buf = (...sizes) => { const a = gl.createVertexArray(), st = sizes.reduce((x, y) => x + y) * 4; a.b = gl.createBuffer(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, a.b); let o = 0; sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, o); o += n * 4; }); gl.bindVertexArray(null); return a; }; QB = buf(2); CB = buf(2, 4, 4);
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
    const fx = o.w != null, w0 = wide(cs, fx ? o.w : 0, tr) * z, w1 = wide(cs, fx ? o.w : 1, tr) * z, A0 = fx ? o.w : 0, A1 = fx ? o.w : 1; let a = x - w0 * al, b = x - w1 * al; const pos = [];
    cs.forEach((c, i) => { if (i) { a += kern(cs[i - 1].c, c.c, A0) * z; b += kern(cs[i - 1].c, c.c, A1) * z; } pos.push([a, b]); if (c.c !== '●' && !c.skip) put(P, c.c, z, a, b, y, o.s(i, c), { col: c.a === 1 || c.a === true ? 1 : o.col || 0, w: c.w ?? o.w, h: o.h, q: typeof o.q === 'function' ? o.q(i) : o.q }); const g = c.c === '●' ? c.r - tr : null; a += (g ?? adv(c.c, A0)) * z + tr * z; b += (g ?? adv(c.c, A1)) * z + tr * z; }); return { pos, a, b };
  }

  /* ---- one ruler for the whole site: four sizes of type, one left edge, one starting line ---- */
  let tall, mx, T, Bt, SZ;
  function ruler(q = 1) {
    tall = W < H * .8; const low = SH < 480; mx = Math.max(22, Math.min(W * .075, 144)); T = low ? 62 : tall ? 92 : 100; Bt = low ? 66 : tall ? 104 : 100;
    const l = q * (tall ? Math.min(W * .102, SH * .054) : Math.min(W * .047, SH * .084)); SZ = { m: l * .71, l, xl: tall ? W * .118 : l * 1.42, xxl: tall ? W * .142 : l * 2, small: Math.max(tall || low ? 16 : 18, Math.min(30, l * .345)) };
    document.documentElement.style.setProperty('--fs', SZ.small.toFixed(2) + 'px');
  }
  const LH = { m: 1.17, l: 1.07, xl: 1, xxl: .98 }, TR = { m: -.02, l: -.03, xl: -.038, xxl: -.042 };
  function typeset(s) { // breaks one line of the story into rows, and measures it
    const cs = chars(s.el), n = cs.length, k = s.size = s.f.dataset.size || (s.cover ? (n > 24 ? 'xl' : 'xxl') : n <= 64 ? 'l' : 'm'), tr = TR[k], w = Math.max(s.w, .3), bw = s.cover ? W - 2 * mx : tall ? W - 2 * mx : (s.fig ? W * .525 : W * .74) - mx;
    let z = SZ[k], L; const most = L => Math.max(...L.map(l => wide(l, w, tr)));
    for (let i = 0; i < 30; i++) { L = wrap(cs, bw / z, w, tr); if (most(L) * z <= bw + .5) break; z *= .97; } s.shrunk = z / SZ[k];
    let a = most(L) * .5, b = most(L); for (let i = 0; i < 9; i++) { const m = (a + b) / 2, q = wrap(cs, m, w, tr); if (q.length <= L.length && most(q) <= m + .001) b = m; else a = m; } const q = wrap(cs, b + .0005, w, tr); if (q.length <= L.length) L = q; // even rows
    const lab = s.f.querySelector('.k'), sub = s.f.querySelector('.s'); if (lab) lab.style.maxWidth = bw + 'px'; if (sub) sub.style.maxWidth = Math.min(bw, SZ.small * 27) + 'px';
    Object.assign(s, { L, z, lh: LH[k] * z, tr, bw, up: lab ? lab.offsetHeight + (tall ? 10 : 16) : 0, dn: sub ? sub.offsetHeight + (tall ? 16 : 24) : 0 }); s.h = s.lh * (L.length - 1) + z * .98; s.all = s.up + s.h + s.dn;
  }
  function anchor() { // every page of a story starts on the same line, so nothing jumps
    const get = () => { S.forEach(typeset); return S.filter(s => !s.cover); }; let P = get(); if (!P.length) return; const most = l => Math.max(...l.map(s => s.all)), figs = P.filter(s => s.fig), room = SH - Bt - T;
    if (tall && figs.length) { for (let q = 1; most(figs) > room * .64 && q > .8; q -= .04) { ruler(q); P = get(); } const y = Math.max(T + room * .36, SH - Bt - Math.max(most(figs), room * .52)); P.forEach(s => s.y0 = s.fig ? y : T + (room - s.all) / 2); return; }
    for (let q = 1; most(P) > room && q > .7; q -= .04) { ruler(q); P = get(); }
    const h = P.map(s => s.all).sort((a, b) => a - b), mid = h[h.length >> 1], y = Math.max(T, Math.min(T + (room - mid) / 2, SH - Bt - most(P))); P.forEach(s => s.y0 = y);
  }

  function lay(s, i) { // places the words, the full stop and the 32 dots of one page, in screen pixels measured from the middle
    const f = s.f, al = s.cover ? .5 : 0, ax = s.cover ? 0 : -W / 2 + mx, P = pile(), Y = y => H / 2 - y, { L, z, lh, tr, w } = s, y0 = s.cover ? T + (SH - T - Bt - s.all) / 2 : s.y0, top = y0 + s.up;
    /* the space beside the words (above them on a phone) belongs to the dots */
    const ry = tall ? [T, y0 - 26] : [T, SH - Math.max(Bt, 92)], rx = tall ? [-W / 2 + mx, W / 2 - mx] : [W * .08, W / 2 - mx * .8]; const R = { x: (rx[0] + rx[1]) / 2, y: Y((ry[0] + ry[1]) / 2), w: rx[1] - rx[0], h: ry[1] - ry[0] }; R.r = Math.min(R.w, R.h) / 2;
    const F = s.fig ? figure(s, R, P) : { d: [] };
    let li = L.length - 1, l = L[li], j = l.length - 1; while (j > 0 && /[”’"')]/.test(l[j].c)) j--; const e = l[j], mark = /[.!?…]/.test(e.c), big = +(f.dataset.stop || 1); if (e.c === '.' && !F.me) e.skip = 1;
    const words = L.reduce((n, l) => n + l.filter((c, k) => !k || l[k - 1].c === ' ').length, 0), few = words < 3, all = few ? L.reduce((n, l) => n + l.length, 0) : words, back = i % 2, all_ = L.reduce((n, l) => n + l.length + 4, 0) - 4; let word = -1, n = -1, tm = 0, dot = null; s.pen = []; // the words step away from you in order, like glass panes in a row
    L.forEach((l, k) => {
      const y = Y(top + z * .77 + k * lh), q = row(P, l, z, tr, ax, y, al, { s: j => { n++; if (!j || l[j - 1].c === ' ') word++; let u = all > 1 ? (few ? n : word) / (all - 1) : .5; if (back) u = 1 - u; return mix(.88, 1.24, u); }, q: j => k + (tm + j) / all_ * .998 }), or = dotOf('.', Math.max(w, .6)).r * z;
      l.forEach((c, j) => s.pen.push([(tm + j) / all_, mix(q.pos[j][0], q.pos[j][1], w), y + or])); s.pen.push([(tm + l.length) / all_, mix(q.a, q.b, w) + or, y + or]); tm += l.length + 4;
      if (k === li) { const o = dotOf(mark ? e.c : '.', Math.max(w, .6)), r0 = o.r * z, r = r0 * 1.32 * big, at = mark ? mix(q.pos[j][0], q.pos[j][1], w) + o.x * z : mix(q.a, q.b, w) + r + z * .04; dot = { x: at + (e.c === '.' || !mark ? (r - r0) * 1.05 + (big > 1 ? r * .2 : 0) : 0), y: e.c === '.' || !mark ? y + r - r0 * .12 : y + o.y * z, r }; }
    });
    if (f.dataset.stop === 'none') dot = { x: 0, y: 0, r: 0 }; if (F.me) dot = F.me; s.inside = !!F.me; s.count = all_;
    /* always 32: whatever a picture doesn't need waits behind the others */
    const own = F.d.length, D_ = F.d.slice(0, N); while (D_.length < N) D_.push(own ? { ...F.d[D_.length % own] } : { x: dot.x, y: dot.y, r: dot.r * .92, c: 1, h: 0, u: 1 }); D_.sort((a, b) => a.x - b.x || a.y - b.y); s.dots = D_;
    const width = Math.max(...L.map(l => wide(l, w, tr))) * z; s.P = P; s.dot = dot; if (s.pen.length) s.pen[s.pen.length - 1] = [1, dot.x, dot.y]; s.block = { x: ax - width * al, w: width, y: top, h: s.h }; s.bk = [s.block.x + width / 2, Y(top + s.h / 2) - z * .3, width / 2, W / 2]; s.room = R;
    const px = s.cover ? W / 2 : mx, ty = s.cover ? '-50%' : '0', ta = s.cover ? 'center' : 'left'; s.kpos = s.up ? [px, ty, y0, ta] : null; s.spos = s.dn ? [px, ty, top + s.h + (tall ? 16 : 24), ta] : null;
  }

  /* ---- the pictures. Each one says the same thing as the sentence beside it, and each is made only of dots. ----
     o(x, y, size, colour, hollow) places a dot. x and y run from -1 to 1. Colours: 0 ink, 1 accent, 2 quiet. */
  function figure(s, R, P) {
    const u = Math.max(tall ? 4.2 : 5, R.r * .05), d = [], X = x => R.x + x * R.r, Yy = y => R.y + y * R.r, o = (x, y, r = 1, c = 0, h = 0) => d.push({ x: X(x), y: Yy(y), r: r * u, c, h }), me = (x, y, r) => ({ x: X(x), y: Yy(y), r: r * u });
    const f = s.f, data = f.dataset, IT = [...f.querySelectorAll('.d>li')].map(li => { const b = li.querySelector('b'), t = e => e.textContent.replace(/\s+/g, ' ').trim(); return b ? [t(b), t(li).slice(t(b).length).trim()] : [t(li), '']; }), n = IT.length, room = IT.length * (IT.some(t => t[1]) ? 2.7 : 1.42), lz = Math.min(SZ.l * (tall ? .5 : .47), s.fig === 'list' ? R.h / room : 99), dz = Math.max(tall ? 13.5 : 14, lz * .66), cs = t => [...t].map(c => ({ c })), len = (t, z, w = 1) => wide(cs(t), w, -.015) * z;
    const say = (t, x, y, z, al, k = 0, w = 1, col = 0) => row(P, cs(t), z, -.015, x, y, al, { s: () => 1, w, col, q: 100 + k }), ring = (r, k, n, a0 = Math.PI / 2) => { const a = a0 - k / n * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; };
    const path = (pts, n, fn) => { let L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); for (let k = 0; k < n; k++) { const t = L[L.length - 1] * k / (n - 1); let i = 1; while (i < L.length - 1 && L[i] < t) i++; const q = (t - L[i - 1]) / (L[i] - L[i - 1] || 1); fn(mix(pts[i - 1][0], pts[i][0], q), mix(pts[i - 1][1], pts[i][1], q), k); } };
    const curve = (fn, m = 90) => Array.from({ length: m + 1 }, (_, i) => fn(i / m));
    const D = {
      hello() { return me(0, 0, 11.5); }, // one big orange dot: Vaniessa
      dream() { const r = Math.min(R.h * .62, R.w * .78); return tall ? { x: R.x, y: R.y + R.h * .1, r: Math.min(W * .4, R.h * .5) } : { x: W * .37, y: R.y - R.h * .06, r }; }, // the same dot, too big for the page
      eye() { path([...curve(t => [t * 2 - 1, .54 * (1 - (t * 2 - 1) ** 2)]), ...curve(t => [1 - t * 2, -.54 * (1 - (t * 2 - 1) ** 2)])], 23, (x, y, k) => k < 22 && o(x, y, 1)); for (let k = 0; k < 10; k++) o(...ring(.31, k, 10), 1); return me(0, 0, 2.9); }, // attention
      two() { for (const e of [-1, 1]) for (let k = 0; k < 16; k++) { const [a, b] = ring(.44, k, 16); o(a + e * .55, b, 1); } IT.forEach((t, k) => say(t[0], X(k ? .55 : -.55), Yy(0) - lz * .36, Math.min(lz, R.r * .15), .5, k * .3)); },
      venn() { for (const e of [-1, 1]) for (let k = 0; k < 16; k++) { const [a, b] = ring(.62, k, 16); o(a + e * .3445, b, 1); } IT.forEach((t, k) => say(t[0], X(k ? .3445 : -.3445), Yy(.62) + u + lz * .55, lz, k ? .28 : .72, k * .3)); return me(0, 0, 2.6); },
      list() { // a short list: one dot for each thing
        const has = IT.some(t => t[1]), left = R.x - R.w / 2 + lz * .3, tx = left + lz * 1.05, room = R.x + R.w / 2 - tx + (tall ? 0 : mx * .3), rows = IT.map(t => t[1] ? wrap(cs(t[1]), room / dz, .5, 0) : []);
        // every item is the same size. If one is too long for a line, it goes onto two lines, and they all go down one size together
        let z = lz, T, hs, sum; const fit = () => { T = IT.map(t => { let m = room / z, L = wrap(cs(t[0]), m, 1, -.015), k = L.length; while (k > 1) { const q = wrap(cs(t[0]), m *= .95, 1, -.015); if (q.length > k || q.some(l => wide(l, 1, -.015) > room / z)) break; L = q; } return L; }); // even lines, no word left alone
        hs = rows.map((r, k) => z * (T[k].length * 1.18 - .18 + (has ? .25 : 0)) + r.length * dz * 1.32); sum = hs.reduce((a, b) => a + b); }; fit(); if (T.some(t => t.length > 1)) { z *= .86; fit(); } while (sum + z * .55 * (n - 1) > R.h && z > 10) { z *= .96; fit(); }
        const gap = n > 1 ? Math.min(lz * (has ? 1.05 : .95), (R.h - sum) / (n - 1)) : 0; let y = R.y + (sum + gap * (n - 1)) / 2;
        IT.forEach((t, k) => { d.push({ x: left, y: y - z * .5, r: lz * .25, c: k === +(data.hot ?? -1) ? 1 : 0, h: 0 }); T[k].forEach((r, q) => row(P, r, z, -.015, tx, y - z * (.86 + q * 1.18), 0, { s: () => 1, w: 1, q: 100 + k / n })); const b = y - z * (T[k].length * 1.18 - .18) - lz * .25; rows[k].forEach((r, q) => row(P, r, dz, 0, tx, b - dz * (.76 + q * 1.32), 0, { s: () => 1, w: .5, q: 100 + k / n })); y -= hs[k] + gap; });
      },
      half() { const q = []; for (let k = 0; k < N; k++) { const a = k * 2.39996, r = Math.sqrt((k + .5) / N) * .92; q.push([Math.cos(a) * r, Math.sin(a) * r]); } q.sort((a, b) => a[0] - b[0]); q.forEach(([a, b], k) => o(a + (k < 16 ? -.04 : .04), b, 1.45, 0, k < 16 ? 0 : 1)); },
      play() { for (let k = 0; k < 17; k++) o(...ring(.93, k, 17), 1.1); for (let c = 0; c < 5; c++) for (let r = 0; r < 5 - c; r++) o(-.3 + c * .206, (r - (4 - c) / 2) * .238, 1.75); },
      tidy() { for (let c = 0; c < 8; c++) for (let r = 0; r < 4; r++) { const k = c * 4 + r, j = Math.pow(1 - c / 7, 1.4), a = rnd(k * 3 + 5) * 6.28; o(mix(-.98, .98, c / 7) + Math.cos(a) * j * .13, mix(.42, -.42, r / 3) + Math.sin(a) * j * .3, 1.25); } },
      lead() { [9, 8, 7, 5, 3].forEach((m, c) => { for (let r = 0; r < m; r++) o(-.92 + c * .24, (r - (m - 1) / 2) * .2, 1); }); return me(.62, 0, 3.2); },
      loop() { // a circle of steps, clockwise from the top
        const wd = Math.max(...IT.map(t => len(t[0], lz))), r = Math.min(R.h / 2 - lz * 1.9, R.w / 2 - wd - lz * 1.1 + (tall ? 0 : mx * .3)) / R.r, small = N - n, tm = Math.min(.36, 3.4 * u / (r * R.r * Math.PI * 2 / n)); for (let k = 0; k < n; k++) { const [a, b] = ring(r, k, n); o(a, b, 2, k ? 0 : 1); const m = Math.floor((k + 1) * small / n) - Math.floor(k * small / n); const c = Math.max(1, Math.min(m, Math.floor((1 - 2 * tm) * r * R.r * Math.PI * 2 / n / (1.7 * u)) + 1)); for (let q = 0; q < m; q++) o(...ring(r, k + mix(tm, 1 - tm, c > 1 ? Math.min(q, c - 1) / (c - 1) : .5), n), .5); const e = Math.abs(a) < .08 * r ? .5 : a > 0 ? 0 : 1, g = u * 2 + lz * .5; say(IT[k][0], X(a) + (e === .5 ? 0 : (e ? -g : g)), Yy(b) + (e === .5 ? (b > 0 ? u * 2 + lz * .55 : -u * 2 - lz * 1.25) : -lz * .36 + (b / r) * lz * .25), lz, e, k / n); }
      },
      apart() { for (let c = 0; c < 8; c++) for (let r = 0; r < 4; r++) o(-.22 + c * .172 + (r % 2) * .086, (1.5 - r) * .3, 1.15); return me(-.96, -.45, 1.5); },
      grow() { for (let k = 0; k < N; k++) { const t = k / N, a = -2.2 - t * 9.6, r = .06 + t * .84; o(Math.cos(a) * r, Math.sin(a) * r, .3 + t * 2.1); } const a = -2.2 - 1.02 * 9.6; return me(Math.cos(a) * .92, Math.sin(a) * .92, 3.1); },
      pin() { path([...curve(t => { const a = (-32 + 244 * t) * R_; return [Math.cos(a) * .6, .34 + Math.sin(a) * .6]; }), [0, -.98], [Math.cos(-32 * R_) * .6, .34 + Math.sin(-32 * R_) * .6]], N + 1, (x, y, k) => k < N && o(x, y, 1)); return me(0, .34, 3.4); },
      ask() { path([...curve(t => { const a = (190 - 235 * t) * R_; return [Math.cos(a) * .46, .46 + Math.sin(a) * .46]; }), [.16, -.02], [.03, -.2], [0, -.44]], 21, (x, y) => o(x, y, 1.05)); return me(0, -.84, 2); },
      bounce() { const J = [[.3, .22], [.4, .5], [.5, .86], [.66, 1.4]], tot = J.reduce((a, b) => a + b[0], 0), P = []; let a = -1; J.forEach(([w, h], k) => { const W2 = w / tot * 2; for (let i = 0; i <= 30; i++) { const t = i / 30; if (k === 3 && t > .52) break; P.push([a + W2 * t, -.7 + 4 * h * t * (1 - t)]); } a += W2; }); path(P, N + 1, (x, y, k) => k < N && o(x, y, .8)); const e = P[P.length - 1]; return me(e[0], e[1], 2.4); }, // every try goes a little higher
      week() { const p = Math.min(R.w / n, R.h / 2.4), r = p * .36; IT.forEach((t, k) => { const x = R.x + (k - (n - 1) / 2) * p, home = !/office/i.test(t[1]); d.push({ x, y: R.y + lz, r, c: 0, h: home ? 1 : 0 }); say(t[0], x, R.y + lz - r - lz * 1.25, lz, .5, k / n); say(t[1], x, R.y + lz - r - lz * 1.25 - dz * 1.45, dz, .5, k / n, .5); }); },
      uneven() { [6, 3, 9, 5, 9].forEach((m, c) => { for (let r = 0; r < m; r++) o((c - 2) * .42, -.86 + r * .215, 1.55); }); },
      weeks() { const c = 8, r = 4, p = Math.min(R.w / c, R.h / r), done = +data.done; for (let k = 0; k < N; k++) d.push({ x: R.x + (k % c - (c - 1) / 2) * p, y: R.y + ((r - 1) / 2 - Math.floor(k / c)) * p, r: p * .33, c: k === done - 1 ? 1 : 0, h: k < done ? 0 : 1 }); }, // solid: written. Open: still to come
      hill() { [8, 7, 6, 5, 3, 2, 1].forEach((m, r) => { for (let c = 0; c < m; c++) o(.16 + (c - (m - 1) / 2) * .22, -.72 + r * .215, 1.5); }); return me(-.94, -.78, 1.1); },
      lens() { for (let k = 0; k < 24; k++) { const [a, b] = ring(.6, k, 24); o(a - .2, b + .22, 1); } for (let k = 0; k < 6; k++) o(.33 + k * .115, -.31 - k * .115, 1.35); return me(-.2, .22, 4); },
      road() { for (let k = 1; k <= 20; k++) { const q = 1 - Math.pow(1 - k / 20, 1.75); o(-.92 + 1.9 * q, -.6 + 1.2 * q + Math.sin(q * 5.2) * .2, mix(1.7, .3, q)); } return me(-.92, -.6, 3.2); },
      each() { for (let k = 0; k < N; k++) o((k % 8 - 3.5) * .272, (1.5 - Math.floor(k / 8)) * .36, .65 + rnd(k * 5 + 2) * 1.75); },
      pair() { for (let k = 0; k < 30; k++) k % 2 ? o(.66, -.16, .9) : o(-.52, .06, .9); o(-.52, .06, 7.6); o(.66, -.16, 3.2); },
      walk() { const P = curve(t => [mix(-1, 1, t), Math.sin(t * 6.2 + .6) * .3 - .34]); path(P, 30, (x, y) => o(x, y, .62)); o(-.02, .3, 5); o(.42, .12, 2.6); },
      stairs() { for (let c = 0; c < 7; c++) for (let r = 0; r <= c; r++) o(-.8 + c * .25, -.88 + r * .25, 1.5); return me(.7, -.88 + 7 * .25 + .04, 1.95); },
      bubble() { const w = .94, h = .6, q = .3, c = .16, P = []; for (const [sx, sy, a0] of [[1, 1, 90], [1, -1, 0], [-1, -1, -90], [-1, 1, 180]]) for (let i = 0; i <= 8; i++) { const a = (a0 - i * 11.25) * R_; P.push([sx * (w - q) + Math.cos(a) * q, c + sy * (h - q) + Math.sin(a) * q]); if (sx < 0 && sy < 0 && !i) P.splice(P.length - 1, 0, [-.3, c - h], [-.5, c - h - .36], [-.6, c - h]); } P.push(P[0]); path(P, 31, (x, y, k) => k < 30 && o(x, y, 1)); o(-.34, c, 1.7); o(.34, c, 1.7); return me(0, c, 1.7); },
      between() { const V = [[-.72, -.42], [.72, -.42], [0, .74]]; V.forEach(([a, b], k) => { o(a, b, 3); say(IT[k][0], X(a), k === 2 ? Yy(b) + u * 3 + lz * .5 : Yy(b) - u * 3 - lz * 1.2, lz, .5, k * .2); const [p, q] = V[(k + 1) % 3], m = k ? 10 : 9; for (let i = 1; i <= m; i++) o(mix(a, p, (i + 1) / (m + 3)), mix(b, q, (i + 1) / (m + 3)), .5); }); return me(0, -.05, 3); },
      camera() { path([[-.95, .5], [.38, .5], [.38, -.5], [-.95, -.5], [-.95, .5]], 22, (x, y, k) => k < 21 && o(x, y, 1)); for (const [x, y] of [[.6, .11], [.78, .27], [.96, .43], [.96, .215], [.96, 0]]) { o(x, y, 1); if (y) o(x, -y, 1); } return me(-.64, .2, 1.9); },
      crowd() { for (let k = 0; k < N; k++) { const a = k * 2.39996 + .4, r = Math.sqrt((k + .6) / N) * .98; o(Math.cos(a) * r + (rnd(k) - .5) * .12, Math.sin(a) * r + (rnd(k + 40) - .5) * .12, .7 + rnd(k + 80) * .9); } },
      gather() { [[7, .42], [11, .68], [14, .94]].forEach(([m, r], j) => { for (let k = 0; k < m; k++) o(...ring(r, k + j * .5, m), 1.15); }); return me(0, 0, 4); },
      count() { const m = +data.n, c = Math.ceil(m / 2), p = Math.min(R.w / c, R.h / 2.4); for (let k = 0; k < m; k++) d.push({ x: R.x + (k % c - (c - 1) / 2) * p, y: R.y + (.5 - Math.floor(k / c)) * p, r: p * .34, c: k === m - 1 ? 1 : 0, h: 0 }); },
      tick() { path([[-.82, -.02], [-.26, -.58], [.86, .6]], N, (x, y) => o(x, y, 1.35)); },
      pile() { const q = []; [11, 9, 7, 5].forEach((m, r) => { for (let c = 0; c < m; c++) q.push([(c - (m - 1) / 2) * .19, -.62 + r * .2]); }); q.forEach(([a, b], k) => o(a + (rnd(k) - .5) * .1, b + (rnd(k + 9) - .5) * .09, .8 + rnd(k + 5) * .95)); },
      lap() { const q = .42; for (let k = 0; k < N; k++) { const t = k / N * (4 + 2 * Math.PI * q / .55), P = curve(t => { const a = t * Math.PI * 2; return [Math.cos(a) * .55 + (Math.cos(a) > 0 ? .42 : -.42), Math.sin(a) * .55]; }, 200); if (!k) path(P, N + 1, (x, y, i) => i < N && o(x, y, 1)); } return me(-.05, .55, 2.6); },
      bars() { // two real numbers, drawn to scale
        const a = +data.a, b = +data.b, m = Math.max(a, b), bw = Math.min(R.w * .3, 190), gp = bw * .42, nz = Math.min(bw * .36, lz * 1.7), full = R.h * .92 - nz * 1.5 - dz * 2.2, base = R.y - R.h * .46 + dz * 2.2;
        [[a, data.la, data.ta, -1, 2], [b, data.lb, data.tb, 1, 1]].forEach(([n, l, t, e, col], k) => { const h = Math.max(3, full * n / m), x = R.x + e * (gp + bw) / 2; box(P, x - bw / 2, base, bw, h, col); row(P, cs(t), nz, -.03, x, base + h + nz * .34, .5, { s: () => 1, w: 1, h, q: 100 }); say(l, x, base - dz * 1.7, dz, .5, .2, .55); }); line(P, [[R.x - gp / 2 - bw * 1.12, base, 1], [R.x + gp / 2 + bw * 1.12, base, 1]], 0, 1.5);
      },
    };
    if (!D[s.fig]) throw Error('no picture called ' + s.fig); return { me: D[s.fig]() || null, d };
  }
  const R_ = Math.PI / 180;
  const sharp = () => { dpr = Math.min(devicePixelRatio || 1, cap); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); };
  function pace(ms) { // if this computer is struggling, draw slightly softer so the movement stays smooth
    if (ms > 120) return; slow += (ms - slow) * .08; if (++count > 40 && slow > 24 && Math.min(devicePixelRatio || 1, cap) > 1) { cap = Math.max(1, Math.min(devicePixelRatio || 1, cap) - .5); sharp(); slow = 16; count = 0; }
  }
  function free(s) { for (const g of [s.gpu, s.xtra]) if (g) for (const m of [g.m, g.s, g.l]) if (m) { gl.deleteBuffer(m.b); if (m.e) gl.deleteBuffer(m.e); gl.deleteVertexArray(m); } s.gpu = s.xtra = null; }
  function measure() { W = document.documentElement.clientWidth; const r = document.getElementById('svh'); SH = r ? r.offsetHeight || innerHeight : innerHeight; H = cv.clientHeight || innerHeight; sharp(); U = 2 * D * TH / H; }
  function build(story) { // called for every new page and whenever the window changes size
    S.forEach(free); S = []; if (!story) { live = false; return 0; } measure(); ruler();
    story.querySelectorAll('.f').forEach((f, fi) => { const d = f.dataset, [m, t] = (d.move || 'in').split('.'); S.push({ f, fi, el: f.querySelector('.t'), move: m, type: TYPE.indexOf(t), tone: d.bg || 'white', w: d.weight != null ? +d.weight : 1, fig: d.fig || '', cover: f.classList.contains('ttl'), keep: d.keep != null, cue: d.cue || '' }); });
    const vh = 2 * D * TH, vw = vh * W / H, hd = Math.hypot(W, H) / 2 * U; anchor(); S.forEach(lay);
    S.forEach(s => { s.dw = [s.dot.x * U, s.dot.y * U, -D]; s.dr = s.dot.r * U; });
    S.forEach((b, i) => { // how to get from the page before to this one
      if (!i) return; const a = S[i - 1];
      b.T = (TIME[b.move] || 1600) + (TYPE[b.type] === 'write' ? 900 : TYPE[b.type] === 'bend' ? 350 : 0); if (FLAT.includes(b.move)) { b.fx = b.move; return; }
      if (b.move === 'in' || b.move === 'out') { const outer = b.move === 'in' ? a : b, c = outer.dw, r = Math.max(outer.dr, .02), k = r / ((b.keep ? 1.16 : 1.42) * hd); b.nest = { c, r, k, turn: rol(0), n: [0, 0, 1], out: b.move === 'out' }; if (b.keep) b.stop = TONE[a.tone][0]; }
      else { const m = (MOVES[b.move] || MOVES.right)(vw, vh, a, b), bow = m.b || [0, 0, 0], mid = qRot(qSlerp([0, 0, 0, 1], m.q, .5), bow); b.go = { ...m, c1: add(m.t.map(k => k / 3), mid, 1.33), c2: add(m.t.map(k => k * 2 / 3), mid, 1.33) }; }
    });
    live = true; return S.length;
  }

  /* ---- where is the camera? Every page has its own little world with the reader at the middle of it, looking straight at the words. ---- */
  const ONE = { p: [0, 0, 0], q: [0, 0, 0, 1] };
  function through(n, e) { // between a page and the page inside its dot. e = 0: outside, e = 1: inside.
    const end = D * n.k; let p, q, d; { d = D * Math.pow(n.k, e); const m = (1 - smooth(0, .8, e)) * d / D; p = [n.c[0] - n.c[0] * m, n.c[1] - n.c[1] * m, n.c[2] + d]; q = qSlerp(ONE.q, n.turn, ease(e)); }
    const rest = add(n.c, n.n, end), inv = conj(n.turn); return { outer: { p, q, foc: d }, inner: { p: qRot(inv, add(p, rest, -1)).map(k => k / n.k), q: qMul(inv, q), foc: d / n.k }, d };
  }
  function draw() {
    const n = S.length, k = clamp(Math.floor(x + 1e-6), 0, n - 1), f = clamp(x - k), A = S[k], B = f > 1e-4 && k < n - 1 ? S[k + 1] : null, sp = Math.min(1, Math.abs(v) * .5), th = TH * (1 + .1 * sp), as = cv.width / cv.height, cw = cv.width, ch = cv.height, px = ch / 2 / th;
    const lean = p => ({ p: add(p.p, qRot(p.q, [ptr[0] * .22, ptr[1] * .15, 0])), q: qMul(p.q, qMul(yaw(ptr[0] * 1.2), pit(-ptr[1] * .85))), foc: p.foc || D });
    const near = .06, F = 400, Pm = new Float32Array([1 / (th * as), 0, 0, 0, 0, 1 / th, 0, 0, 0, 0, (F + near) / (near - F), -1, 0, 0, 2 * F * near / (near - F), 0]);
    const cam = c => { const qi = conj(c.q); return { ...c, qi, m: new Float32Array(mat(qi, qRot(qi, c.p.map(k => -k)))), scr: w => { const o = qRot(qi, add(w, c.p, -1)), z = -o[2]; return z < .02 ? null : [(o[0] / (z * th * as) * .5 + .5) * cw, (o[1] / (z * th) * .5 + .5) * ch, z]; } }; };
    let ca, cb, mask = [0, 0, 0, 0], edge = [0, 0, 0], ma = 0, mb = 0, e = f, nest = null, M = [0, 0, 0, 0], cut = null, tied = false, setA = 1, setB = 1; const flat = cam(lean(ONE));
    const out3 = t => 1 - Math.pow(1 - clamp(t), 3), rest = s => [cw / 2 + s.dot.x * dpr, ch / 2 + s.dot.y * dpr], fx = B && B.fx, half = D * th;
    if (x < 0 && A.type > 0) { const t = ease(-x); ca = cam(lean({ p: [0, 0, 1.2 * t], q: rol(0) })); }
    else if (x < 0) { const t = ease(-x); ca = cam(lean({ p: [1.2 * t, -.8 * t, 11 * t], q: rol(9 * t) })); }
    else if (!B) ca = flat;
    else if (fx) { // the flat ones
      e = ease(f); const away = 1 - out3(f), alt = (k % 2 ? -1 : 1); ca = cb = flat;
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
    }
    else if (B.nest) { nest = B.nest; const t = through(nest, nest.out ? 1 - ease(f) : ease(f)); ca = cam(lean(nest.out ? t.inner : t.outer)); cb = cam(lean(nest.out ? t.outer : t.inner)); if (!nest.out) ca.foc = t.outer.foc; const o = nest.out ? cb : ca, c = o.scr(nest.c) || [cw / 2, ch / 2, .02]; mask = [c[0], c[1], nest.r / c[2] * px, 0]; ma = nest.out ? 1 : 2; mb = nest.out ? 2 : 1; }
    else { const g = B.go; e = ease(f); const c = { p: bez(ONE.p, g.c1, g.c2, g.t, e), q: qSlerp(ONE.q, g.q, e) }, inv = conj(g.q); ca = cam(lean(c)); cb = cam(lean({ p: qRot(inv, add(c.p, g.t, -1)), q: qMul(inv, c.q) })); if (A.tone !== B.tone) { const E = g.r ? qRot(rol(-35 * (e - .5)), [...g.e, 0]) : g.e, rel = g.a * (.5 - e), pos = g.a ? (Math.abs(rel) > 80 ? Math.sign(rel) * 9 : Math.tan(rel * R) / th) : (1 - 2 * e) * (Math.abs(E[0]) * as + Math.abs(E[1])) * 1.08; edge = [E[0], E[1], pos]; ma = 4; mb = 3; } }

    const setMask = (u, m) => { gl.uniform4f(u.uC, mask[0], mask[1], mask[2], m); gl.uniform4f(u.uM, ...M); gl.uniform3f(u.uE, ...edge); gl.uniform2f(u.uZ, cw, ch); };
    gl.viewport(0, 0, cw, ch); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);

    /* the page: one flat colour */
    const q = pr.q.u, inC = nest && nest.out, r0 = inC ? B : A, r1 = inC ? A : B || A; gl.useProgram(pr.q.p); setMask(q, nest ? 1 : B && ma ? (fx ? mb : 3) : 0); gl.uniform3fv(q.uBg, new Float32Array([...TONE[r0.tone][0], ...TONE[r1.tone][0]]));
    gl.bindVertexArray(QB); gl.bindBuffer(gl.ARRAY_BUFFER, QB.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, cw, 0, 0, ch, cw, ch]), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const moving = B ? smooth(0, .16, Math.min(f, 1 - f)) : x < 0 ? smooth(0, .5, -x) : 0;
    const paint = (s, i, c, m, a, o = {}) => { // the words of one page
      if (a < .01) return; const t = TONE[s.tone]; if (!s.gpu) s.gpu = send(s.P); const arr = x >= i ? 1 : x - i + 1; let bl = o.sharp ? 0 : (o.set === 0 ? 0 : .16) * moving; const going = fx === 'swap' && s === A, f0 = x < 0 ? .12 : TIME0[B?.move] ?? .36; let mo = 0, T_ = 1; if (going) { mo = TYPE[B.type] === 'write' ? 1 : B.type; T_ = 1 - smooth(0, .5, f); } else if (arr < 1 && s.type > 0 && !o.inside) { mo = s.type; T_ = clamp((arr - f0) / (1 - f0)); } const plain = mo > 0 && mo !== 5; if (plain) bl = 0;
      const use = p => { gl.useProgram(p.p); const u = p.u; setMask(u, m); gl.uniformMatrix4fv(u.uV, false, c.m); gl.uniformMatrix4fv(u.uP, false, Pm); if (u.uU) gl.uniform1f(u.uU, U); if (u.uFg) { gl.uniform3f(u.uFg, ...t[1]); gl.uniform3f(u.uAc, ...t[2]); gl.uniform3f(u.uDm, ...t[3]); gl.uniform1f(u.uA, p === pr.l && going ? a * (1 - smooth(0, .4, f)) : a); gl.uniform1f(u.uHot, 0); } if (u.uFoc) gl.uniform1f(u.uFoc, c.foc); if (u.uBl) gl.uniform1f(u.uBl, bl); if (u.uPx) gl.uniform1f(u.uPx, dpr); return u; };
      const G_ = s.gpu; if (G_.l) { const u = use(pr.l); gl.uniform1f(u.uDr, x >= i ? 1.01 : smooth(.42, 1, arr) * 1.01); gl.bindVertexArray(G_.l); gl.drawArrays(gl.TRIANGLES, 0, G_.l.n); }
      const Gr = s.fig === 'bars' ? (going ? 1 - smooth(0, .45, f) : smooth(.4, 1, arr)) : 1;
      for (const [p, g] of [[pr.b, G_.s], [pr.g, G_.m]]) if (g && (p === pr.g || bl > 0)) { const u = use(p); gl.uniform1f(u.uW, s.w); gl.uniform1f(u.uAsp, as); gl.uniform2f(u.uPt, ...pt); gl.uniform1f(u.uPw, o.sharp ? 0 : pw * (1 - moving)); gl.uniform1f(u.uMo, mo); gl.uniform1f(u.uT, T_); gl.uniform1f(u.uDi, going ? -1 : 1); gl.uniform1f(u.uEm, s.z); gl.uniform4f(u.uBk, ...s.bk); gl.uniform1f(u.uBk2, s.count || 20); gl.uniform1f(u.uBk3, s.block.h); gl.uniform1f(u.uSp, plain ? 0 : o.set ?? 1); if (p === pr.g) gl.uniform1f(u.uGr, Gr); if (p === pr.b) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, TX); gl.uniform1i(u.uTx, 0); } gl.bindVertexArray(g); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); }
    };

    /* ---- the dots ---- */
    const tint = (tone, c) => TONE[tone][c === 1 ? 2 : c === 2 ? 3 : 1], mine = s => s.stop || TONE[s.tone][2], lerp3 = (a, b, t) => a.map((q, i) => mix(q, b[i], t));
    const proj = (c, d) => { const p = c.scr([d.x * U, d.y * U, -D]); return p && { x: p[0], y: p[1], r: d.r * U / p[2] * px, h: d.h || 0 }; };
    const hand = [(pp[0] + 1) / 2 * cw, (pp[1] + 1) / 2 * ch], shy = pw * 2 * (1 - moving); // they make a little room for the pointer
    function circles(list, m, a = 1) {
      const o = []; for (const d of list) { if (!d || d.r < .25) continue; let { x: X, y: Y_, r } = d; if (shy > .01) { const dx = X - hand[0], dy = Y_ - hand[1], l = Math.hypot(dx, dy) || 1, w = Math.exp(-l * l / (2 * (75 * dpr) ** 2)) * 26 * dpr * shy * (d.me ? .5 : 1); X += dx / l * w; Y_ += dy / l * w; } const g = r + 2; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) o.push(X + i * g, Y_ + j * g, X, Y_, r, d.h, ...d.col, a * (d.a ?? 1)); }
      if (!o.length) return; const u = pr.c.u; gl.useProgram(pr.c.p); setMask(u, m); gl.uniform2f(u.uS, cw, ch); gl.uniform1f(u.uLw, 2 * dpr); gl.bindVertexArray(CB); gl.bindBuffer(gl.ARRAY_BUFFER, CB.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(o), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, o.length / 10);
    }
    const own = (s, i, c, m, a = 1, skip) => { // the dots of one page, moving together with it
      const grow = x < 0 ? 1 - smooth(0, .8, -x) : 1, l = s.dots.map(d => { const p = proj(c, d); if (p) { p.r *= grow; p.col = tint(s.tone, d.c); } return p; }), p = skip ? null : proj(c, s.dot); if (p) { p.col = mine(s); p.me = 1; p.r *= grow; } circles([...l, p], m, a);
      if (s.keep && i && p && s === A) { const nn = s.nest, sv = mask, t = { p: qRot(conj(nn.turn), add(c.p, add(nn.c, nn.n, D * nn.k), -1)).map(k => k / nn.k), q: qMul(conj(nn.turn), c.q), foc: 1 }; mask = [p.x, p.y, p.r, 0]; if (m < 2.5) paint(S[i - 1], i - 1, cam(t), 1, a, { sharp: 1 }); mask = sv; } // the page before stays inside the full stop
    };
    function flock() { // from one picture to the next: every dot goes to its new place, and nobody is lost on the way
      const g = B.go, L = [], tm = j => ease(clamp((g ? e : f) * 1.32 - .3 * j / N)), go = (a, b, t, me) => {
        if (g) { const bw = add(g.t, qRot(g.q, [b.x * U, b.y * U, -D])), aw = [a.x * U, a.y * U, -D], p = ca.scr(bez(aw, add(aw, g.c1), add(bw, add(g.c2, g.t, -1)), bw, t)); return p && { x: p[0], y: p[1], r: mix(a.r, b.r, t) * U / p[2] * px }; }
        const p = proj(flat, a), z = proj(flat, b), dx = z.x - p.x, dy = z.y - p.y, w = Math.sin(t * Math.PI) * (me ? .2 : .1); return { x: mix(p.x, z.x, t) - dy * w, y: mix(p.y, z.y, t) + dx * w, r: mix(p.r, z.r, t) };
      };
      A.dots.forEach((a, j) => { let b = B.dots[j]; const t = tm(j); if (a.u && !b.u) a = { ...a, r: Math.min(a.r, b.r), c: b.c }; else if (b.u && !a.u) b = { ...b, r: Math.min(a.r, b.r), c: a.c }; const p = go(a, b, t); if (p) L.push({ ...p, h: mix(a.h || 0, b.h || 0, t), ca: a.c, cb: b.c, t }); });
      const t = ease(clamp((g ? e : f) * 1.14)); let p = go(A.dot, B.dot, t, 1); if (TYPE[B.type] === 'write') p = pen(B, f, p, cb, px); if (p) L.push({ ...p, h: 0, me: 1, t });
      const side = s => L.map(d => ({ ...d, col: d.me ? (ma ? mine(s) : lerp3(mine(A), mine(B), smooth(.42, .58, d.t))) : lerp3(tint(s.tone, d.ca), tint(s.tone, d.cb), smooth(.42, .58, d.t)) }));
      if (!ma) circles(side(A), 0); else { circles(side(A).filter(d => !(d.me && A.keep)), ma); circles(side(B), mb); }
    }

    if (!B) { paint(A, k, ca, 0, x < 0 ? 1 - smooth(.6, 1, -x) : 1); own(A, k, ca, 0); }
    else if (nest) {
      const [o, oi, oc, om, s, si, sc, sm] = nest.out ? [B, k + 1, cb, mb, A, k, ca, ma] : [A, k, ca, ma, B, k + 1, cb, mb], show = s.keep || B.keep ? 1 : smooth(34 * dpr, 120 * dpr, mask[2]);
      paint(o, oi, oc, om, 1); own(o, oi, oc, om, 1, true); paint(s, si, sc, sm, show, { inside: 1, set: smooth(.93, 1, nest.out ? 1 - f : f) }); own(s, si, sc, sm, show); // the full stop itself is the way in
    } else if (tied) {
      if (cut) { edge = [...cut.n, cut.z0 + cut.g]; paint(A, k, cut.up, 3, 1, { set: 0 }); own(A, k, cut.up, 3); edge = [...cut.n, cut.z0 - cut.g]; paint(A, k, cut.dn, 4, 1, { set: 0 }); own(A, k, cut.dn, 4); edge = [...cut.n, cut.g]; }
      else { paint(A, k, ca, ma, 1, { set: setA }); own(A, k, ca, ma); }
      const writes = TYPE[B.type] === 'write', b = fx === 'deal' ? 1 : smooth(.36, .7, f); paint(B, k + 1, cb, mb, 1, { set: setB }); own(B, k + 1, cb, mb, b, writes); if (writes) { const p = pen(B, f, null, cb, px); if (p) circles([{ ...p, col: mine(B), me: 1 }], mb); }
    } else {
      const over = ma === 0 && !fx; paint(A, k, ca, ma, over ? 1 - smooth(.4, .8, f) : 1, { set: setA }); paint(B, k + 1, cb, mb, over ? smooth(.16, .62, f) : 1, { set: setB }); if (A.keep) { const sv = A.dots; A.dots = []; own(A, k, ca, ma); A.dots = sv; } flock();
    }
    gl.bindVertexArray(null);
  }
  function pen(B, f, ball, c, px) { // the dot writes the sentence and ends up as its full stop
    const f0 = TIME0[B.move] ?? .36, P = B.pen, at = f => { const u = clamp((f - f0) / (1 - f0)); let i = 0; while (i < P.length - 2 && u >= P[i + 1][0]) i++; const a = P[i], b = P[i + 1], t = clamp((u - a[0]) / Math.max(1e-6, b[0] - a[0])); return c.scr([mix(a[1], b[1], t) * U, mix(a[2], b[2], t) * U, -D]); }, p = at(f); if (!p) return ball;
    const w = smooth(f0 - .16, f0, f), r = B.dr / p[2] * px; if (w < 1) return ball ? { x: mix(ball.x, p[0], w), y: mix(ball.y, p[1], w), r: mix(ball.r, r, w) } : { x: p[0], y: p[1], r: r * w }; return { x: p[0], y: p[1], r };
  }
  /* when the page behind the menu (top) and behind the buttons (bottom) really changes colour */
  const TOP = { in: .82, out: .2, bars: .68, tide: .7, cut: .7, card: .2, deal: .82, floor: .62, sky: .38, fall: .62, up: .38, roll: .6, corner: .6 }, LOW = { in: .82, out: .2, bars: .3, tide: .3, cut: .7, card: .2, deal: .82, floor: .38, sky: .62, fall: .38, up: .62, roll: .4, corner: .4 };
  const FR = () => { const k = clamp(Math.floor(x + 1e-6), 0, S.length - 1), f = x - k, n = S[k + 1], see = m => (n && f > (m[n.move] ?? .5) ? n : S[k]).tone; const i = Math.round(clamp(x, 0, S.length - 1)); return { i, s: S[i], off: Math.abs(x - i), top: see(TOP), low: see(LOW) }; };
  let run = null, pull = 0, onLand = () => {};
  const glide = t => 1 - Math.pow(1 - t, 1.75);
  function step(dt) {
    if (run) { run.t += dt * 1000; const q = clamp(run.t / run.T), n = mix(run.a, run.b, glide(q)); v = (n - x) / Math.max(dt, .001); x = n; if (q >= 1) { x = goal = run.b; v = 0; run = null; pull = 0; onLand(); } }
    else { v = 0; x += (goal + pull - x) * Math.min(1, dt * 11); }
    pw += (pwT - pw) * Math.min(1, dt * 6); if (pp[0] > 8) pp = [...pt]; for (const a of [0, 1]) pp[a] += (pt[a] - pp[a]) * Math.min(1, dt * 14); for (const a of [0, 1]) ptr[a] += (look[a] - ptr[a]) * Math.min(1, dt * 4);
  }
  const still = () => !run && Math.abs(goal + pull - x) < .0006 && Math.abs(pw - pwT) < .004 && Math.hypot(pt[0] - pp[0], pt[1] - pp[1]) * pw < .004 && Math.hypot(look[0] - ptr[0], look[1] - ptr[1]) < .003;
  function tick(t) { raf = 0; if (!live || cover) { last = 0; return; } const dt = Math.min(.07, last ? (t - last) / 1000 : .016); if (last) pace(t - last); last = t; step(dt); if (still()) { x = goal + pull; v = 0; ptr = [...look]; } draw(); onRest(FR()); if (!still()) wake(); else last = 0; }
  const wake = () => { if (!raf && live) raf = requestAnimationFrame(tick); };
  const place = s => { if (s.spos) { const e = s.f.querySelector('.s'), [a, b, y, ta] = s.spos; e.style.cssText = `max-width:${e.style.maxWidth};left:${a}px;top:${y}px;transform:translateX(${b});text-align:${ta}`; } };
  return {
    boot, build: el => build(el), wake, ready: softReady, frames: () => S, place,
    go(u) { u = clamp(u, 0, S.length - 1); const a = Math.min(goal, u), n = Math.abs(u - goal); goal = u; run = { a: x, b: u, t: 0, T: n > 1 ? 1500 : S[a + 1]?.T || 1500 }; wake(); }, pull(d) { if (!run) { pull = clamp(goal + d, 0, S.length - 1) - goal; wake(); } }, get moving() { return !!run; }, set land(f) { onLand = f; }, jump(u, from = 0) { x = goal = u; v = 0; pull = 0; run = null; if (from) { x = u - from; run = { a: x, b: u, t: 0, T: 1900 }; } wake(); }, get x() { return x; }, get lean() { return Math.hypot(...ptr); }, get goal() { return goal; },
    point(a, b) { pt = look = [a, b]; pwT = .5; clearTimeout(calmer); calmer = setTimeout(() => { look = [0, 0]; wake(); }, 220); wake(); }, away() { look = [0, 0]; pwT = 0; wake(); }, cover(b) { if (cover !== b) { cover = b; if (!b) wake(); } }, set rest(f) { onRest = f; },
    get cap() { return cap; }, now(u, vel = 0) { run = null; pull = 0; x = goal = u; v = vel; draw(); onRest(FR()); v = 0; }, hold() { cancelAnimationFrame(raf); raf = 1; }
  };
})();
