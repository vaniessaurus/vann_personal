/* space.js: turns the lines of a story into a place you travel through.
   Everything is flat: three flat colours, flat letters, and one flat picture beside the words.
   This file moves the pages. The pictures themselves are drawn in pictures.js.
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
     "in":  the full stop at the end of the line opens, and the next page is inside it.
     "out": you pull back, and the page you were on becomes the full stop of the next one.
     The rest turn, fall, climb and roll. t: how far. q: which way to turn. b: how much to swing out. e: the side the new page comes in from. */
  const R = Math.PI / 180, yaw = a => qAxis(0, 1, 0, a * R), pit = a => qAxis(1, 0, 0, a * R), rol = a => qAxis(0, 0, 1, a * R);
  const MOVES = {
    left: w => ({ t: [-w * .5 - 4, 0, -6], q: yaw(90), b: [0, 0, 3], e: [-1, 0], a: 90 }),
    right: w => ({ t: [w * .5 + 4, 0, -6], q: yaw(-90), b: [0, 0, 3], e: [1, 0], a: 90 }),
    floor: () => ({ t: [0, 3, -13], q: pit(-90), b: [0, 2, 0], e: [0, -1], a: 90 }),
    sky: () => ({ t: [0, -3, -13], q: pit(90), b: [0, -2, 0], e: [0, 1], a: 90 }),
    fall: () => ({ t: [0, -13, 0], q: rol(0), b: [0, 0, 1.5], e: [0, -1], a: 0 }),
    up: () => ({ t: [0, 12.5, -1.5], q: rol(0), b: [0, 0, 2.5], e: [0, 1], a: 0 }),
    east: w => ({ t: [w * 1.3 + 1, 0, 0], q: rol(0), b: [0, 0, 6], e: [1, 0], a: 0 }),
    west: w => ({ t: [-w * 1.3 - 1, 0, 0], q: rol(0), b: [0, 0, 6], e: [-1, 0], a: 0 }),
    corner: (w, h) => ({ t: [w * 1.05 + 1, -h * 1.1, 0], q: rol(0), b: [0, 0, 8], e: [.8, -.6], a: 0 }),
    roll: (w, h) => ({ t: [w * .9 + 3, -h * .9, -4], q: rol(-90), b: [0, 0, 4], e: [.8, -.6], a: 0, r: 1 }),
    unroll: (w, h) => ({ t: [-w * .6 - 2, h * 1.4, -4], q: rol(90), b: [0, 0, 4], e: [-.5, .86], a: 0, r: 1 }),
    behind: () => ({ t: [0, 0, 0], q: yaw(180), e: [-1, 0], a: 180 }),
  };

  /* pages that stay flat and arrive as a shape:
     "tiles": built up from small squares, starting at the full stop. "bars": columns rise like a chart. "tide": a wave carries it in. "cut": the page is sliced open.
     "card": the old page shrinks to a card and is thrown away. "deal": the new one is thrown in. "swap": same colour, only the letters change. */
  const FLAT = ['tiles', 'bars', 'tide', 'cut', 'card', 'deal', 'swap'], TIME = { in: 1750, out: 1750, swap: 1450, bars: 1700 };
  const TIME0 = { swap: .3, tiles: .34, bars: .34, tide: .36, cut: .42, card: .3, deal: .62 }; // when the letters start to arrive
  /* and how the letters behave when they get there */
  const TYPE = ['', 'rise', 'gather', 'comb', 'bend', 'wave', 'lines', 'write', 'fade'];

  /* ---- the three colours. Flat, with nothing behind the words. ---- */
  const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
  const TONE = { // page, letters, the one accent, quiet
    white: ['#ffffff', '#0b0b0b', '#ff5a00', '#d9d6d3'],
    black: ['#0b0b0b', '#ffffff', '#ff5a00', '#4a4a4a'],
    orange: ['#ff5a00', '#0b0b0b', '#ffffff', '#d94c00'],
  }, FLAT4 = {}; for (const k in TONE) { const [page, ink, accent, quiet] = TONE[k]; FLAT4[k] = { page, ink, accent, quiet }; TONE[k] = TONE[k].map(hex); }

  /* ---- drawing programs. A "mask" keeps every page inside its own room: 1 inside the circle, 2 outside it, 3 past the edge, 4 before it. ---- */
  const MASK = `uniform vec4 uC,uM;uniform vec3 uE;uniform vec2 uZ;
  float cov(){int m=int(uC.w+.5);if(m==0)return 1.;vec2 p=gl_FragCoord.xy;float a;
  if(m<3)a=clamp(uC.z-distance(p,uC.xy)+.5,0.,1.);
  else if(m<5)a=clamp((dot((p-uZ*.5)/(uZ.y*.5),uE.xy)-uE.z)*uZ.y*.5+.5,0.,1.);
  else if(m<7){vec2 g=p-uC.xy,c=(floor(g/uM.x)+.5)*uM.x;float t=clamp(uM.y*1.75-.75*length(c)/uM.z,0.,1.);t=t*t*(3.-2.*t);g=abs(g-c);a=clamp(t*uM.x*.51-max(g.x,g.y)+.5,0.,1.)*step(.001,t);}
  else if(m<9){float i=floor(p.x/uZ.x*uM.x),k=uM.z<.5?i/(uM.x-1.):uM.z<1.5?1.-i/(uM.x-1.):abs(i/(uM.x-1.)*2.-1.),t=clamp(uM.y*1.6-.6*k,0.,1.);t=1.-pow(1.-t,2.4);a=clamp(t*(uZ.y+2.)-p.y,0.,1.);}
  else if(m<11){vec2 d=p-uC.xy;float c=cos(uM.w),s=sin(uM.w);d=abs(vec2(c*d.x+s*d.y,c*d.y-s*d.x))-uM.xy+uM.z;a=clamp(uM.z-length(max(d,0.))-min(max(d.x,d.y),0.)+.5,0.,1.);}
  else if(m<13){vec2 n=(p-uZ*.5)/(uZ.y*.5);float l=dot(n,vec2(uE.y,-uE.x));a=clamp((dot(n,uE.xy)-uE.z+uM.x*sin(l*uM.y+uM.z)+uM.x*.4*sin(l*uM.y*1.9-uM.z*1.4))*uZ.y*.5+.5,0.,1.);}
  else a=clamp((uE.z-abs(dot((p-uZ*.5)/(uZ.y*.5),uE.xy)-uM.x))*uZ.y*.5+.5,0.,1.);
  return (m&1)==1?a:1.-a;}`;
  const HEAD = `#version 300 es
  precision highp float;precision highp int;`;
  const PLACE = `layout(location=0)in vec4 a0;layout(location=1)in vec4 a1;layout(location=2)in vec4 a2;layout(location=3)in vec2 a3;
  uniform mat4 uV,uP;uniform float uU,uW,uPw,uAsp,uFoc,uBl,uSp;uniform vec2 uPt;uniform float uMo,uT,uDi,uEm;uniform vec4 uBk;uniform float uBk2,uBk3;flat out float vCol;flat out float vB;flat out float vF;out float vS;flat out float vAl;out float vCy;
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
  float hw=.5*mix(a3.x,a3.y,own);vec2 p=dance(vec2(ox+hw,a1.z),vec2(mix(a0.x,a0.z,w)-.5*mix(a3.x,a3.y,w),mix(a0.y,a0.w,w)));gl_Position=uP*uV*vec4(at(p.x,p.y,a1.w),1.);}`;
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
  const VP = HEAD + `layout(location=0)in vec2 a;uniform mat4 uV,uP;uniform vec4 uR;out vec2 vT;void main(){vT=vec2(a.x,1.-a.y);gl_Position=uP*uV*vec4(uR.xy+(a-.5)*uR.zw,-${D}.,1.);}`;
  const FP = HEAD + `in vec2 vT;uniform sampler2D uTx;uniform float uA;${MASK}out vec4 o;void main(){o=texture(uTx,vT)*uA*cov();}`; // a picture, flat on its page
  const VQ = HEAD + `layout(location=0)in vec2 a;uniform vec2 uZ;void main(){gl_Position=vec4(a/uZ*2.-1.,0.,1.);}`;
  const FQ = HEAD + `uniform vec3 uBg[2];${MASK}out vec4 o;void main(){o=vec4(mix(uBg[0],uBg[1],uC.w>.5?cov():0.),1.);}`;
  const VC = HEAD + `layout(location=0)in vec2 a;uniform vec2 uS;uniform vec3 uO;void main(){gl_Position=vec4((uO.xy+a*(uO.z+2.))/uS*2.-1.,0.,1.);}`;
  const FC = HEAD + `uniform vec3 uO;uniform vec4 uCo;${MASK}out vec4 o;void main(){o=vec4(uCo.rgb,uCo.a*clamp(uO.z-distance(gl_FragCoord.xy,uO.xy)+.5,0.,1.)*cov());}`; // a full stop


  let onLost = () => { }, cap = 2, slow = 16, count = 0, gl, pr = {}, cv, QB, CB, PB, TX, tx = [], W, H, SH, dpr, U, S = [], x = 0, v = 0, goal = 0, raf = 0, last = 0, onRest = () => {}, live = false, ptr = [0, 0], pt = [9, 9], pp = [0, 0], look = [0, 0], calmer, pw = 0, pwT = 0, cover = false;
  const soft = new Image(), softReady = new Promise(r => { soft.onload = () => { TX && texture(); r(); wake(); }; soft.onerror = r; }); soft.src = G.s;
  const prog = (a, b) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k.replace('[0]', '')] = gl.getUniformLocation(p, k); } return { p, u }; };
  function boot(canvas) {
    cv = canvas; for (const o of [{ antialias: true, powerPreference: 'high-performance' }, { antialias: true }, { antialias: false }]) if (gl = cv.getContext('webgl2', { alpha: false, ...o })) break; if (!gl) return false;
    setup(); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; setTimeout(() => gl.isContextLost() && onLost(), 3000); }); cv.addEventListener('webglcontextrestored', () => { setup(); S.forEach(s => s.gpu = null); wake(); });
    return true;
  }
  function texture() { gl.bindTexture(gl.TEXTURE_2D, TX); if (!soft.complete || !soft.naturalWidth) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array([0])); return; } gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, soft); for (const [k, q] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, q); }
  function setup() {
    pr = { g: prog(VS, FS), b: prog(VB, FB), p: prog(VP, FP), q: prog(VQ, FQ), c: prog(VC, FC) }; TX = gl.createTexture(); texture(); tx = [];
    const buf = (...sizes) => { const a = gl.createVertexArray(), st = sizes.reduce((x, y) => x + y) * 4; a.b = gl.createBuffer(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, a.b); let o = 0; sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, o); o += n * 4; }); gl.bindVertexArray(null); return a; }; QB = buf(2); CB = buf(2); PB = buf(2); for (const [a, d] of [[CB, [-1, -1, 1, -1, -1, 1, 1, 1]], [PB, [0, 0, 1, 0, 0, 1, 1, 1]]]) { gl.bindBuffer(gl.ARRAY_BUFFER, a.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); }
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
  const pile = () => ({ v: [], i: [], sv: [], si: [] });
  function put(P, c, z, x0, x1, y, s, o = {}) { // one letter: once as a crisp shape, once as a soft one
    const m = G.m[c]; if (!m || !m[5]) return; const k = z / EM, gw = o.w ?? -1, col = o.col || 0, a0 = m[0] * k, a1 = m[1] * k, cs = Math.cos(o.rot || 0), sn = Math.sin(o.rot || 0), tail = [x0, x1, y, s, gw, col, o.h || 0, o.q || 0, o.rot != null ? 0 : a0, o.rot != null ? 0 : a1];
    const n = P.v.length / 14; for (let j = m[2]; j < m[2] + m[3]; j++) { const p = [V[j * 4] * k, V[j * 4 + 1] * k, V[j * 4 + 2] * k, V[j * 4 + 3] * k]; if (o.rot != null) P.v.push(p[0] * cs - p[1] * sn, p[0] * sn + p[1] * cs, p[2] * cs - p[3] * sn, p[2] * sn + p[3] * cs, ...tail); else P.v.push(...p, ...tail); }
    for (let j = m[4]; j < m[4] + m[5]; j++) P.i.push(n + I[j]);
    const q = G.q[c]; if (!q) return; const [tx, ty, tw, th, ex, ey] = q, f = P.sv.length / 14, TW = soft.naturalWidth || 1024, HH = soft.naturalHeight || G.sh; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const X = (ex + a * tw / G.qp) * z, Y = (ey + b * th / G.qp) * z; P.sv.push(o.rot != null ? X * cs - Y * sn : X, o.rot != null ? X * sn + Y * cs : Y, (tx + a * tw) / TW, (ty + b * th) / HH, ...tail); } P.si.push(f, f + 1, f + 2, f, f + 2, f + 3);
  }
  const vao = (data, sizes, idx) => { const a = gl.createVertexArray(), st = sizes.reduce((x, y) => x + y) * 4; gl.bindVertexArray(a); a.b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, a.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); if (idx) { a.e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, a.e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW); } let o = 0; sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, st, o); o += n * 4; }); gl.bindVertexArray(null); a.n = idx ? idx.length : data.length / (st / 4); return a; };
  const send = P => ({ m: P.i.length && vao(P.v, [4, 4, 4, 2], P.i), s: P.si.length && vao(P.sv, [4, 4, 4, 2], P.si) });
  function row(P, cs, z, tr, x, y, al, o) { // one line of type, set twice (thin and bold) so it can grow
    const fx = o.w != null, w0 = wide(cs, fx ? o.w : 0, tr) * z, w1 = wide(cs, fx ? o.w : 1, tr) * z, A0 = fx ? o.w : 0, A1 = fx ? o.w : 1; let a = x - w0 * al, b = x - w1 * al; const pos = [];
    cs.forEach((c, i) => { if (i) { a += kern(cs[i - 1].c, c.c, A0) * z; b += kern(cs[i - 1].c, c.c, A1) * z; } pos.push([a, b]); if (c.c !== '●' && !c.skip) put(P, c.c, z, a, b, y, o.s(i, c), { col: c.a === 1 || c.a === true ? 1 : o.col || 0, w: c.w ?? o.w, h: o.h, q: typeof o.q === 'function' ? o.q(i) : o.q }); const g = c.c === '●' ? c.r - tr : null; a += (g ?? adv(c.c, A0)) * z + tr * z; b += (g ?? adv(c.c, A1)) * z + tr * z; }); return { pos, a, b };
  }

  /* ---- one ruler for the whole site: four sizes of type, one left edge, one starting line ---- */
  let tall, small, mx, T, Bt, SZ;
  function ruler(q = 1) {
    tall = W < H * .8; const low = SH < 480; mx = Math.max(22, Math.min(W * .075, 144)); small = tall && SH < 760; T = low ? 62 : small ? 68 : tall ? 92 : 100; Bt = low ? 66 : small ? 86 : tall ? 104 : 100;
    const l = q * (tall ? Math.min(W * .102, SH * (small ? .051 : .054)) : Math.min(W * .047, SH * .084)); SZ = { m: l * .71, l, xl: tall ? W * .118 : l * 1.42, xxl: tall ? W * .142 : l * 2, small: Math.max(tall || low ? 16 : 18, Math.min(30, l * .345)) };
    document.documentElement.style.setProperty('--fs', SZ.small.toFixed(2) + 'px');
  }
  const LH = { m: 1.17, l: 1.07, xl: 1, xxl: .98 }, TR = { m: -.02, l: -.03, xl: -.038, xxl: -.042 };
  function typeset(s) { // breaks one line of the story into rows, and measures it
    const cs = chars(s.el), n = cs.length, k = s.size = s.f.dataset.size || (s.cover ? (n > 24 ? 'xl' : 'xxl') : n <= 64 ? 'l' : 'm'), tr = TR[k], w = Math.max(s.w, .3), bw = s.cover ? W - 2 * mx : tall ? W - 2 * mx : (s.fig ? W * .525 : W * .74) - mx;
    let z = SZ[k], L; const most = L => Math.max(...L.map(l => wide(l, w, tr)));
    for (let i = 0; i < 30; i++) { L = wrap(cs, bw / z, w, tr); if (most(L) * z <= bw + .5) break; z *= .97; } s.shrunk = z / SZ[k];
    let a = most(L) * .5, b = most(L); for (let i = 0; i < 9; i++) { const m = (a + b) / 2, q = wrap(cs, m, w, tr); if (q.length <= L.length && most(q) <= m + .001) b = m; else a = m; } const q = wrap(cs, b + .0005, w, tr); if (q.length <= L.length) L = q; // even rows
    const lab = s.f.querySelector('.k'), sub = s.f.querySelector('.s'); if (lab) lab.style.maxWidth = bw + 'px'; if (sub) sub.style.maxWidth = Math.min(bw, SZ.small * 27) + 'px';
    Object.assign(s, { L, z, lh: LH[k] * z, tr, bw, up: lab ? lab.offsetHeight + (small ? 6 : tall ? 10 : 16) : 0, dn: sub ? sub.offsetHeight + (small ? 12 : tall ? 16 : 24) : 0 }); s.h = s.lh * (L.length - 1) + z * .98; s.all = s.up + s.h + s.dn;
  }
  function anchor() { // every page of a story starts on the same line, so nothing jumps
    const get = () => { S.forEach(typeset); return S.filter(s => !s.cover); }; let P = get(); if (!P.length) return; const most = l => Math.max(...l.map(s => s.all)), figs = P.filter(s => s.fig), room = SH - Bt - T;
    if (tall && figs.length) { for (let q = 1; most(figs) > room * (small ? .57 : .64) && q > .8; q -= .04) { ruler(q); P = get(); } const y = Math.max(T + room * .36, SH - Bt - Math.max(most(figs), room * .52)); P.forEach(s => s.y0 = !s.fig ? T + (room - s.all) / 2 : SH < 620 ? SH - Bt - s.all : y); return; } // on a very short phone each line sits as low as it can, so the picture gets the room
    for (let q = 1; most(P) > room && q > .7; q -= .04) { ruler(q); P = get(); }
    const h = P.map(s => s.all).sort((a, b) => a - b), mid = h[h.length >> 1], y = Math.max(T, Math.min(T + (room - mid) / 2, SH - Bt - most(P))); P.forEach(s => s.y0 = y);
  }

  function lay(s, i) { // places the words, the full stop and the picture of one page, in screen pixels measured from the middle
    const f = s.f, al = s.cover ? .5 : 0, ax = s.cover ? 0 : -W / 2 + mx, P = pile(), Y = y => H / 2 - y, { L, z, lh, tr, w } = s, y0 = s.cover ? T + (SH - T - Bt - s.all) / 2 : s.y0, top = y0 + s.up;
    /* the space beside the words (above them on a phone) belongs to the picture */
    const ry = tall ? [T, y0 - (small ? 18 : 26)] : [T, SH - Math.max(Bt, 92)], rx = tall ? [-W / 2 + mx, W / 2 - mx] : [W * .08, W / 2 - mx * .8]; s.pic = s.fig ? Pictures.get(s.fig, things(f), f.dataset) : null; if (s.pic?.wide) { rx[1] = W / 2; if (tall) rx[0] = -W / 2; }
    const R = { x: (rx[0] + rx[1]) / 2, y: Y((ry[0] + ry[1]) / 2), w: rx[1] - rx[0], h: ry[1] - ry[0] }; R.k = s.pic?.wide ? 1 : Math.min(R.w / 520, R.h / (s.pic?.high || 480)); R.e = 26 * R.k;
    let li = L.length - 1, l = L[li], j = l.length - 1; while (j > 0 && /[”’"')]/.test(l[j].c)) j--; const e = l[j], mark = /[.!?…]/.test(e.c), big = +(f.dataset.stop || 1); if (e.c === '.') e.skip = 1;
    const words = L.reduce((n, l) => n + l.filter((c, k) => !k || l[k - 1].c === ' ').length, 0), few = words < 3, all = few ? L.reduce((n, l) => n + l.length, 0) : words, back = i % 2, all_ = L.reduce((n, l) => n + l.length + 4, 0) - 4; let word = -1, n = -1, tm = 0, dot = null; // the words step away from you in order, like glass panes in a row
    L.forEach((l, k) => {
      const y = Y(top + z * .77 + k * lh), q = row(P, l, z, tr, ax, y, al, { s: j => { n++; if (!j || l[j - 1].c === ' ') word++; let u = all > 1 ? (few ? n : word) / (all - 1) : .5; if (back) u = 1 - u; return mix(.88, 1.24, u); }, q: j => k + (tm + j) / all_ * .998 });
      tm += l.length + 4;
      if (k === li) { const o = dotOf(mark ? e.c : '.', Math.max(w, .6)), r0 = o.r * z, r = r0 * 1.16 * big, at = mark ? mix(q.pos[j][0], q.pos[j][1], w) + o.x * z : mix(q.a, q.b, w) + r + z * .04; dot = { x: at + (e.c === '.' || !mark ? (r - r0) * 1.05 + (big > 1 ? r * .2 : 0) : 0), y: e.c === '.' || !mark ? y + r - r0 * .12 : y + o.y * z, r }; }
    });
    if (f.dataset.stop === 'none') dot = { x: 0, y: 0, r: 0 }; s.count = all_;
    const width = Math.max(...L.map(l => wide(l, w, tr))) * z; s.P = P; s.dot = dot; s.clock = 1e9; s.said = 1e9; s.block = { x: ax - width * al, w: width, y: top, h: s.h }; s.bk = [s.block.x + width / 2, Y(top + s.h / 2) - z * .3, width / 2, W / 2]; s.room = R;
    const px = s.cover ? W / 2 : mx, ty = s.cover ? '-50%' : '0', s_ = top + s.h + (small ? 12 : tall ? 16 : 24); s.kpos = s.up ? [px, ty, y0, s.cover ? 'center' : 'left'] : null; s.spos = s.dn ? [px, ty, s_, s.cover ? 'center' : 'justify'] : null;
  }

  /* ---- the picture of a page. pictures.js draws it on a sheet, and the sheet lies on the page like a print. ---- */
  const things = f => [...f.querySelectorAll('.d>li')].map(li => { const b = li.querySelector('b'), t = e => e.textContent.replace(/\s+/g, ' ').trim(); return b ? [t(b), t(li).slice(t(b).length).trim()] : [t(li), '']; });
  const sheet = document.createElement('canvas'), brush = sheet.getContext('2d'); let turn = 0;
  function print(s) { // makes sure the picture of this page is on one of three sheets, drawn at the moment it has reached
    let o = tx.find(q => q.s === s); if (!o) { if (tx.length < 3) tx.push(o = { t: gl.createTexture() }); else o = tx.reduce((a, b) => a.n < b.n ? a : b); o.s = s; o.at = null; } o.n = ++turn; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, o.t);
    const t = Math.min(s.clock, s.pic.T); if (o.at === t && o.type === type) return; const R = s.room, q = Math.min(dpr, 1500 / Math.max(R.w, R.h)), w = Math.max(2, Math.round((R.w + 2 * R.e) * q)), h = Math.max(2, Math.round((R.h + 2 * R.e) * q)), live_ = t > 0 && t < s.pic.T; if (sheet.width !== w || sheet.height !== h) { sheet.width = w; sheet.height = h; }
    Pictures.draw(s.pic, brush, w, h, R.k * q, FLAT4[s.tone], t, R.e * q); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (!live_) gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, live_ ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); o.at = t; o.type = type;
  }
  let type = 0; document.fonts?.ready.then(() => { type++; wake(); }); // drawn again once the font is here

  const sharp = () => { dpr = Math.min(devicePixelRatio || 1, cap); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); };
  function pace(ms) { // if this computer is struggling, draw slightly softer so the movement stays smooth
    if (ms > 120) return; slow += (ms - slow) * .08; if (++count > 40 && slow > 24 && Math.min(devicePixelRatio || 1, cap) > 1) { cap = Math.max(1, Math.min(devicePixelRatio || 1, cap) - .5); sharp(); slow = 16; count = 0; }
  }
  function free(s) { if (s.gpu) for (const m of [s.gpu.m, s.gpu.s]) if (m) { gl.deleteBuffer(m.b); if (m.e) gl.deleteBuffer(m.e); gl.deleteVertexArray(m); } s.gpu = null; for (const o of tx) if (o.s === s) o.s = null; }
  function measure() { W = document.documentElement.clientWidth; const r = document.getElementById('svh'); SH = r ? r.offsetHeight || innerHeight : innerHeight; H = cv.clientHeight || innerHeight; sharp(); U = 2 * D * TH / H; }
  function build(story) { // called for every new page and whenever the window changes size
    S.forEach(free); S = []; if (!story) { live = false; return 0; } measure(); ruler();
    story.querySelectorAll('.f').forEach((f, fi) => { const d = f.dataset, [m, t] = (d.move || 'in').split('.'); S.push({ f, fi, el: f.querySelector('.t'), move: m, type: TYPE.indexOf(t), tone: d.bg || 'white', w: d.weight != null ? +d.weight : 1, fig: d.picture || '', cover: f.classList.contains('ttl'), keep: d.keep != null, cue: d.cue || '' }); });
    const vh = 2 * D * TH, vw = vh * W / H, hd = Math.hypot(W, H) / 2 * U; anchor(); S.forEach(lay);
    S.forEach(s => { s.dw = [s.dot.x * U, s.dot.y * U, -D]; s.dr = s.dot.r * U; });
    S.forEach((b, i) => { // how to get from the page before to this one
      if (!i) return; const a = S[i - 1];
      b.T = (TIME[b.move] || 1600) + (TYPE[b.type] === 'write' ? 500 : TYPE[b.type] === 'bend' ? 350 : 0); if (FLAT.includes(b.move)) { b.fx = b.move; return; }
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
    let ca, cb, mask = [0, 0, 0, 0], edge = [0, 0, 0], ma = 0, mb = 0, e = f, nest = null, M = [0, 0, 0, 0], cut = null, setA = 1, setB = 1; const flat = cam(lean(ONE));
    const out3 = t => 1 - Math.pow(1 - clamp(t), 3), rest = s => [cw / 2 + s.dot.x * dpr, ch / 2 + s.dot.y * dpr], fx = B && B.fx, half = D * th;
    if (x < 0 && A.type > 0) { const t = ease(-x); ca = cam(lean({ p: [0, 0, 1.2 * t], q: rol(0) })); }
    else if (x < 0) { const t = ease(-x); ca = cam(lean({ p: [1.2 * t, -.8 * t, 11 * t], q: rol(9 * t) })); }
    else if (!B) ca = flat;
    else if (fx) { // the flat ones
      e = ease(f); const away = 1 - out3(f), alt = (k % 2 ? -1 : 1); ca = cb = flat;
      if (fx === 'tiles') { const o = A.dot.r ? rest(A) : [cw / 2, ch / 2]; ca = cam(lean({ p: [0, 0, -1.5 * e], q: ONE.q })); cb = cam(lean({ p: [0, 0, 3 * away], q: ONE.q })); mask = [o[0], o[1], 0, 0]; M = [ch / (W < H ? 17 : 13), smooth(.02, .8, f), Math.hypot(Math.max(o[0], cw - o[0]), Math.max(o[1], ch - o[1])), 0]; ma = 6; mb = 5; }
      if (fx === 'bars') { ca = cam(lean({ p: [0, -1.5 * e, 0], q: ONE.q })); cb = cam(lean({ p: [0, 3.4 * away, 0], q: ONE.q })); M = [W < H ? 5 : 9, smooth(.02, .86, f), W < H ? k % 2 : k % 3, 0]; ma = 8; mb = 7; }
      if (fx === 'tide') { const am = .3 * Math.sin(Math.PI * clamp(f * 1.05)), lim = 1.03 + am * 1.5; ca = cam(lean({ p: [0, -1.2 * e, 0], q: rol(-2 * alt * e) })); cb = cam(lean({ p: [0, 3.2 * away, 0], q: rol(5 * alt * away) })); edge = [0, -1, mix(lim, -lim, e)]; M = [am, 1.9 / Math.max(.7, as * .62), 1.2 + f * 4.2 * alt, 0]; ma = 12; mb = 11; }
      if (fx === 'cut') { const an = (-9 * alt) * R, n = [-Math.sin(an), Math.cos(an)], u = [n[1], -n[0]], z0 = (A.bk[1] / (H / 2)) * n[1] + (A.bk[0] / (H / 2)) * n[0], full = Math.abs(n[0]) * as + n[1] + Math.abs(z0) + .05, sl = .34 * ease(f / .5), g = full * ease((f - .16) / .84), side = d => cam(lean({ p: [-(u[0] * sl + n[0] * g) * d * half, -(u[1] * sl + n[1] * g) * d * half, 0], q: ONE.q })); cut = { n, z0, g, up: side(1), dn: side(-1) }; ca = cut.up; cb = cam(lean({ p: [0, 0, 2.4 * away], q: ONE.q })); ma = 3; mb = 13; edge = [...n, g]; M = [z0, 0, 0, 0]; setA = 0; }
      if (fx === 'card' || fx === 'deal') { // a page becomes a card in somebody's hand
        const c = fx === 'card', t = c ? f : 1 - f, sc = mix(1, W < H ? .7 : .56, ease(t / .46)), fl = c ? Math.pow(clamp((t - .26) / .74), 1.7) : Math.pow(clamp((t - .2) / .8), 1.35), th0 = 30 * alt * fl * R * (c ? -1 : 1), dir = [[1, .75], [-1, .6], [.9, -.8]][k % 3], T = [dir[0] * fl * (as + 1), dir[1] * fl * 2.1 + .1 * Math.sin(fl * 3.14)], cs = Math.cos(th0), sn = Math.sin(th0), o = { p: [-(cs * T[0] + sn * T[1]) / sc * half, -(-sn * T[0] + cs * T[1]) / sc * half, D * (1 / sc - 1)], q: rol(-th0 / R), foc: D / sc };
        const back = c ? away : ease(f), under = { p: [0, 0, (c ? 1.9 : -1.4) * back], q: ONE.q }; if (c) { ca = cam(o); cb = cam(lean(under)); ma = 9; mb = 10; setA = 0; } else { cb = cam(o); ca = cam(lean(under)); ma = 10; mb = 9; setB = 0; }
        mask = [cw / 2 + T[0] * ch / 2, ch / 2 + T[1] * ch / 2, 0, 0]; M = [cw / 2 * sc, ch / 2 * sc, Math.min(cw, ch) * .06 * smooth(0, .3, t), th0];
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
    const words = (s, i, c, m, a, o = {}) => { // the words of one page
      if (a < .01) return; const t = TONE[s.tone]; if (!s.gpu) s.gpu = send(s.P); const arr = x >= i ? 1 : x - i + 1; let bl = o.sharp ? 0 : (o.set === 0 ? 0 : .16) * moving; const going = fx === 'swap' && s === A, f0 = x < 0 ? .12 : TIME0[B?.move] ?? .36; let mo = 0, T_ = 1; if (going) { mo = TYPE[B.type] === 'write' ? 8 : B.type; T_ = 1 - smooth(0, .5, f); } else if (arr < 1 && s.type > 0 && !o.inside) { mo = s.type; T_ = clamp((arr - f0) / (1 - f0)); } const plain = mo > 0 && mo !== 5; if (plain) bl = 0;
      const use = p => { gl.useProgram(p.p); const u = p.u; setMask(u, m); gl.uniformMatrix4fv(u.uV, false, c.m); gl.uniformMatrix4fv(u.uP, false, Pm); if (u.uU) gl.uniform1f(u.uU, U); if (u.uFg) { gl.uniform3f(u.uFg, ...t[1]); gl.uniform3f(u.uAc, ...t[2]); gl.uniform3f(u.uDm, ...t[3]); gl.uniform1f(u.uA, a); gl.uniform1f(u.uHot, 0); } if (u.uFoc) gl.uniform1f(u.uFoc, c.foc); if (u.uBl) gl.uniform1f(u.uBl, bl); return u; };
      const G_ = s.gpu;
      for (const [p, g] of [[pr.b, G_.s], [pr.g, G_.m]]) if (g && (p === pr.g || bl > 0)) { const u = use(p); gl.uniform1f(u.uW, s.w); gl.uniform1f(u.uAsp, as); gl.uniform2f(u.uPt, ...pt); gl.uniform1f(u.uPw, o.sharp ? 0 : pw * (1 - moving)); gl.uniform1f(u.uMo, mo); gl.uniform1f(u.uT, T_); gl.uniform1f(u.uDi, going ? -1 : 1); gl.uniform1f(u.uEm, s.z); gl.uniform4f(u.uBk, ...s.bk); gl.uniform1f(u.uBk2, s.count || 20); gl.uniform1f(u.uBk3, s.block.h); gl.uniform1f(u.uSp, plain ? 0 : o.set ?? 1); if (p === pr.b) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, TX); gl.uniform1i(u.uTx, 0); } gl.bindVertexArray(g); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); }
    };

    /* ---- the full stop at the end of the line, and the picture ---- */
    const proj = (c, d) => { const p = c.scr([d.x * U, d.y * U, -D]); return p && { x: p[0], y: p[1], r: d.r * U / p[2] * px }; };
    const spot = (s, i, c, m, a, o) => {
      const t = x >= i ? 1 : x - i + 1, going = fx === 'swap' && s === A, p = proj(c, s.dot); if (!p) return; p.r *= going ? 1 - smooth(0, .3, f) : o.inside || (B && s === A) || t >= 1 ? 1 : smooth(.78, .97, t); if (p.r < .25) return;
      const u = pr.c.u; gl.useProgram(pr.c.p); setMask(u, m); gl.uniform2f(u.uS, cw, ch); gl.uniform3f(u.uO, p.x, p.y, p.r); gl.uniform4f(u.uCo, ...(s.stop || TONE[s.tone][2]), a); gl.bindVertexArray(CB); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (s.keep && i && s === A) { const nn = s.nest, sv = mask, t = { p: qRot(conj(nn.turn), add(c.p, add(nn.c, nn.n, D * nn.k), -1)).map(k => k / nn.k), q: qMul(conj(nn.turn), c.q), foc: 1 }; mask = [p.x, p.y, p.r, 0]; if (m < 2.5) words(S[i - 1], i - 1, cam(t), 1, a, { sharp: 1 }); mask = sv; } // the page before stays inside the full stop
    };
    const picture = (s, i, c, m, a) => {
      if (!s.pic) return; const R = s.room, going = fx === 'swap' && s === A, coming = B && s === B && (fx === 'swap' || (!ma && !nest)); let k = 1, dy = 0; if (going) { const t = smooth(0, .32, f); a *= 1 - t; k = 1 - .08 * t; } if (coming) { const t = out3((f - .34) / .66); a *= fx ? smooth(.34, .6, f) : smooth(.16, .5, f); k = fx ? .88 + .12 * t : 1; }
      if (a < .01) return; print(s); const u = pr.p.u; gl.useProgram(pr.p.p); setMask(u, m); gl.uniformMatrix4fv(u.uV, false, c.m); gl.uniformMatrix4fv(u.uP, false, Pm); gl.uniform4f(u.uR, R.x * U, (R.y + dy) * U, (R.w + 2 * R.e) * U * k, (R.h + 2 * R.e) * U * k); gl.uniform1f(u.uA, a); gl.uniform1i(u.uTx, 0); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(PB); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    };
    const paint = (s, i, c, m, a, o = {}) => { picture(s, i, c, m, a); words(s, i, c, m, a, o); if (!o.bare) spot(s, i, c, m, a, o); };

    if (!B) paint(A, k, ca, 0, x < 0 ? 1 - smooth(.6, 1, -x) : 1);
    else if (nest) {
      const [o, oi, oc, om, s, si, sc, sm] = nest.out ? [B, k + 1, cb, mb, A, k, ca, ma] : [A, k, ca, ma, B, k + 1, cb, mb], show = s.keep || B.keep ? 1 : smooth(34 * dpr, 120 * dpr, mask[2]);
      paint(o, oi, oc, om, 1, { bare: 1 }); paint(s, si, sc, sm, show, { inside: 1, set: smooth(.93, 1, nest.out ? 1 - f : f) }); // the full stop itself is the way in
    } else if (cut) { edge = [...cut.n, cut.z0 + cut.g]; paint(A, k, cut.up, 3, 1, { set: 0 }); edge = [...cut.n, cut.z0 - cut.g]; paint(A, k, cut.dn, 4, 1, { set: 0 }); edge = [...cut.n, cut.g]; paint(B, k + 1, cb, mb, 1, { set: setB }); }
    else { const over = ma === 0 && !fx; paint(A, k, ca, ma, over ? 1 - smooth(.4, .8, f) : 1, { set: setA }); paint(B, k + 1, cb, mb, over ? smooth(.16, .62, f) : 1, { set: setB }); }
    gl.bindVertexArray(null);
  }
  /* when the page behind the menu (top) and behind the buttons (bottom) really changes colour */
  const TOP = { in: .82, out: .2, bars: .68, tide: .7, cut: .7, card: .2, deal: .82, floor: .62, sky: .38, fall: .62, up: .38, roll: .6, corner: .6 }, LOW = { in: .82, out: .2, bars: .3, tide: .3, cut: .7, card: .2, deal: .82, floor: .38, sky: .62, fall: .38, up: .62, roll: .4, corner: .4 };
  const FR = () => { const k = clamp(Math.floor(x + 1e-6), 0, S.length - 1), f = x - k, n = S[k + 1], see = m => (n && f > (m[n.move] ?? .5) ? n : S[k]).tone; const i = Math.round(clamp(x, 0, S.length - 1)); return { i, s: S[i], off: Math.abs(x - i), top: see(TOP), low: see(LOW) }; };
  let run = null, pull = 0, onLand = () => {}, onCue = () => {};
  const START = { in: .62, out: .5, swap: .34, cut: .5, card: .4, deal: .66 }; // how far into a move the next picture begins to play
  const play = s => { if (s?.pic) { s.clock = 0; s.said = 0; } }, busy = () => S.some(s => s.pic && s.clock < s.pic.T);
  function act(dt) { for (const s of S) { if (!s.pic || s.clock >= s.pic.T || (run && S[run.b] === s && !run.on)) continue; s.clock += dt; while (s.said < (s.pic.cues?.length || 0) && s.clock >= s.pic.cues[s.said][0]) onCue(...s.pic.cues[s.said++].slice(1)); if (s.clock >= s.pic.T) s.clock = 1e9; } }
  const glide = t => 1 - Math.pow(1 - t, 1.75);
  function step(dt) {
    if (run) { run.t += dt * 1000; const to = S[run.b]; if (!run.on && run.t / run.T >= (run.a < run.b ? START[to.move] ?? .46 : .45)) { run.on = 1; play(to); } const q = clamp(run.t / run.T), n = mix(run.a, run.b, glide(q)); v = (n - x) / Math.max(dt, .001); x = n; if (q >= 1) { x = goal = run.b; v = 0; run = null; pull = 0; onLand(); } }
    else { v = 0; x += (goal + pull - x) * Math.min(1, dt * 11); }
    pw += (pwT - pw) * Math.min(1, dt * 6); if (pp[0] > 8) pp = [...pt]; for (const a of [0, 1]) pp[a] += (pt[a] - pp[a]) * Math.min(1, dt * 14); for (const a of [0, 1]) ptr[a] += (look[a] - ptr[a]) * Math.min(1, dt * 4);
  }
  const still = () => !run && !busy() && Math.abs(goal + pull - x) < .0006 && Math.abs(pw - pwT) < .004 && Math.hypot(pt[0] - pp[0], pt[1] - pp[1]) * pw < .004 && Math.hypot(look[0] - ptr[0], look[1] - ptr[1]) < .003;
  function tick(t) { raf = 0; if (!live || cover) { last = 0; return; } const dt = Math.min(.07, last ? (t - last) / 1000 : .016); if (last) pace(t - last); last = t; step(dt); act(dt); if (still()) { x = goal + pull; v = 0; ptr = [...look]; } draw(); onRest(FR()); if (!still()) wake(); else last = 0; }
  const wake = () => { if (!raf && live) raf = requestAnimationFrame(tick); };
  const ready_ = i => { const s = S[i]; if (s?.pic) { s.clock = 0; s.said = 1e9; } }; // the picture waits at its beginning until the page has nearly arrived
  const place = s => { if (s.spos) { const e = s.f.querySelector('.s'), [a, b, y, ta] = s.spos; e.style.cssText = `max-width:${e.style.maxWidth};left:${a}px;top:${y}px;transform:translateX(${b});text-align:${ta}`; } };
  return {
    boot, build: el => build(el), wake, ready: softReady, frames: () => S, place,
    go(u) { u = clamp(u, 0, S.length - 1); const a = Math.min(goal, u), n = Math.abs(u - goal); goal = u; ready_(u); run = { a: x, b: u, t: 0, T: n > 1 ? 1500 : S[a + 1]?.T || 1500 }; wake(); }, pull(d) { if (!run) { pull = clamp(goal + d, 0, S.length - 1) - goal; wake(); } }, get moving() { return !!run; }, set land(f) { onLand = f; }, jump(u, from = 0) { x = goal = u; v = 0; pull = 0; run = null; if (from) { ready_(u); x = u - from; run = { a: x, b: u, t: 0, T: 1900 }; } wake(); }, replay(i) { if (!run) { play(S[i]); wake(); } }, set cue(f) { onCue = f; }, set lost(f) { onLost = f; }, things, colours: FLAT4, get x() { return x; }, get lean() { return Math.hypot(...ptr); }, get goal() { return goal; },
    point(a, b) { pt = look = [a, b]; pwT = .5; clearTimeout(calmer); calmer = setTimeout(() => { look = [0, 0]; wake(); }, 220); wake(); }, away() { look = [0, 0]; pwT = 0; wake(); }, cover(b) { if (cover !== b) { cover = b; if (!b) wake(); } }, set rest(f) { onRest = f; },
    get cap() { return cap; }, now(u, vel = 0, t = 1e9) { run = null; pull = 0; x = goal = u; v = vel; S.forEach(s => s.clock = t); draw(); onRest(FR()); v = 0; }, hold() { cancelAnimationFrame(raf); raf = 1; }
  };
})();
