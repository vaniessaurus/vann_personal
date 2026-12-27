/* space.js: turns the lines of a story into a place you travel through.
   You never need to edit this file. The words live in the .html pages. */
window.Space = (() => {
  const G = window.GLYPHS, D = 10, TH = .42;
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

  /* ---- the ways the camera can travel: how far, which way to turn, and how much to swing out on the way ---- */
  const R = Math.PI / 180, yaw = a => qAxis(0, 1, 0, a * R), pit = a => qAxis(1, 0, 0, a * R), rol = a => qAxis(0, 0, 1, a * R);
  const MOVES = {
    dive: (w, h) => ({ t: [0, 0, -28], q: rol(0) }),
    pull: (w, h) => ({ t: [0, 0, 22], q: rol(0) }),
    left: (w, h) => ({ t: [-w * .5 - 3, 0, -5], q: yaw(90), b: [0, 0, 5] }),
    right: (w, h) => ({ t: [w * .5 + 3, 0, -5], q: yaw(-90), b: [0, 0, 5] }),
    down: (w, h) => ({ t: [0, -h * 2.4, 0], q: rol(0), b: [0, 0, 6] }),
    up: (w, h) => ({ t: [0, h * 2.4, -4], q: rol(0), b: [0, 0, 6] }),
    fall: (w, h) => ({ t: [0, -34, 0], q: rol(0), b: [0, 0, 2], r: 1 }),
    floor: (w, h) => ({ t: [0, 4, -12], q: pit(-90), b: [0, 3, 0] }),
    sky: (w, h) => ({ t: [0, -4, -12], q: pit(90), b: [0, -3, 0] }),
    roll: (w, h) => ({ t: [w * .8 + 2, -h * .8, -6], q: rol(-90), b: [0, 0, 5] }),
    unroll: (w, h) => ({ t: [-w * .5, h * 1.1, -6], q: rol(90), b: [0, 0, 5] }),
    east: (w, h) => ({ t: [w * 1.5 + 2, 0, 0], q: rol(0), b: [0, 0, 9] }),
    west: (w, h) => ({ t: [-w * 1.5 - 2, 0, 0], q: rol(0), b: [0, 0, 9] }),
    corner: (w, h) => ({ t: [w * 1.2 + 2, -h * 1.3, 2], q: rol(0), b: [0, 0, 12] }),
    behind: (w, h) => ({ t: [0, 0, 0], q: yaw(180) }),
    wall: (w, h) => ({ t: [0, 0, 0], q: yaw(-90) }),
    spin: (w, h) => ({ t: [0, 0, 0], q: yaw(-72) }),
    hallL: (w, h) => ({ t: [w * .1, 0, -9], q: yaw(38), b: [0, 0, 0] }),
    hallR: (w, h) => ({ t: [-w * .1, 0, -9], q: yaw(-38), b: [0, 0, 0] }),
  };

  /* ---- colours ---- */
  const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
  const TONE = { // background, letters, accent, sides, quiet, dots in space
    white: ['#ffffff', '#0b0b0b', '#ff5a00', '#ff5a00', '#d4d4d4', '#cfcfcf'],
    black: ['#0b0b0b', '#ffffff', '#ff5a00', '#ff5a00', '#3b3b3b', '#565656'],
    orange: ['#ff5a00', '#0b0b0b', '#ffffff', '#ffffff', '#ff8748', '#ff9a63'],
  }; for (const k in TONE) TONE[k] = TONE[k].map(hex);

  /* ---- drawing programs ---- */
  const ZONE = `uniform vec2 uC;uniform vec2 uR;uniform vec3 uBg[3],uFg[3],uAc[3],uSd[3],uDm[3],uLt[3];
  int zone(){float d=distance(gl_FragCoord.xy,uC);return d<uR.y?2:d<uR.x?1:0;}`;
  const VS = `#version 300 es
  precision highp float;layout(location=0)in vec4 a0;layout(location=1)in vec4 a1;layout(location=2)in vec4 a2;layout(location=3)in vec2 a3;
  uniform mat4 uM,uV,uP;uniform float uU,uW,uSp,uOpen,uRot,uPw,uAsp;uniform vec2 uPt;out vec3 vV;flat out float vCol;flat out float vSide;
  vec3 place(float x,float y,float s){vec3 p=vec3(x*uU,y*uU,-${D}.)*s;p.xy*=1.+uOpen;float r=uRot*s;p.xy=mat2(cos(r),sin(r),-sin(r),cos(r))*p.xy;return p;}
  void main(){float own=a2.y<0.?uW:a2.y,wg=own;float ox=mix(a1.x,a1.y,uW),s=mix(1.,a1.w,uSp);
  vec4 c=uP*uV*uM*vec4(place(ox+.5*mix(a3.x,a3.y,own),a1.z,s),1.);vec2 d=(c.xy/c.w-uPt)*vec2(uAsp,1.);
  if(c.w>0.)wg=clamp(wg+uPw*exp(-dot(d,d)*7.),0.,1.);
  float x=ox+mix(a0.x,a0.z,wg)+.5*(mix(a3.x,a3.y,own)-mix(a3.x,a3.y,wg));
  vec4 v=uV*uM*vec4(place(x,a1.z+mix(a0.y,a0.w,wg),s*(1.+a2.x)),1.);vV=v.xyz;vCol=a2.z;vSide=a2.w;gl_Position=uP*v;}`;
  const FS = `#version 300 es
  precision highp float;in vec3 vV;flat in float vCol;flat in float vSide;uniform float uA,uFar;${ZONE}out vec4 o;
  void main(){int z=zone();vec3 c=vCol<.5?uFg[z]:vCol<1.5?uAc[z]:uDm[z];
  if(vSide>.5){vec3 n=normalize(cross(dFdx(vV),dFdy(vV)));c=mix(uSd[z],uSd[z]*.76,clamp(.5+.5*n.y+.25*n.x,0.,1.));if(vCol>1.5)c=uDm[z];}
  float a=uA*(1.-smoothstep(uFar*.45,uFar,length(vV)));o=vec4(mix(uBg[z],c,a),1.);}`;
  const VL = `#version 300 es
  precision highp float;layout(location=0)in vec3 a;uniform mat4 uV,uP;uniform vec3 uE;uniform float uH,uS;out float vD;out float vS;
  void main(){vec3 p=mod(a-uE+uS*.5,uS)-uS*.5+uE;vec4 v=uV*vec4(p,1.);vD=length(v.xyz);gl_Position=uP*v;vS=clamp(uH*.055/vD,1.,uH*.011);gl_PointSize=vS;}`;
  const FL = `#version 300 es
  precision highp float;in float vD;in float vS;uniform float uS;uniform vec3 uQ;${ZONE}out vec4 o;
  void main(){vec2 q=gl_PointCoord-.5;float r=length(q);if(r>.5)discard;int z=zone();float a=(1.-smoothstep(uS*.22,uS*.5,vD))*smoothstep(1.,4.,vD)*uQ[z];o=vec4(uLt[z],a*clamp((.5-r)*vS,0.,1.));}`;
  const VQ = `#version 300 es
  precision highp float;layout(location=0)in vec2 a;uniform vec2 uZ;void main(){gl_Position=vec4(a/uZ*2.-1.,0.,1.);}`;
  const FQ = `#version 300 es
  precision highp float;uniform vec3 uDot;uniform int uMode;uniform float uA;${ZONE}out vec4 o;
  void main(){int z=zone();if(uMode==0){o=vec4(uBg[z],1.);return;}if(uMode==2){o=vec4(uAc[z],uA);return;}
  float d=distance(gl_FragCoord.xy,uDot.xy);float a=clamp(uDot.z-d+.5,0.,1.);if(a<=0.)discard;o=vec4(uAc[z],a*uA);}`;

  let gl, pr = {}, cv, LAT, QB, W, H, SH, dpr, U, S = [], C = [], x = 0, v = 0, goal = 0, raf = 0, last = 0, onRest = () => {}, live = false, ptr = [0, 0], pt = [9, 9], look = [0, 0], calmer, pw = 0, pwT = 0, cover = false;
  const prog = (a, b) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k.replace('[0]', '')] = gl.getUniformLocation(p, k); } return { p, u }; };
  function boot(canvas) {
    cv = canvas; gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) return false;
    setup(); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; }); cv.addEventListener('webglcontextrestored', () => { setup(); S.forEach(s => s.mesh = s.xtra = null); wake(); });
    return true;
  }
  function setup() {
    pr = { g: prog(VS, FS), l: prog(VL, FL), q: prog(VQ, FQ) };
    const n = 18, g = 2.5, a = []; for (let i = 0; i < n; i++)for (let j = 0; j < n; j++)for (let k = 0; k < n; k++)a.push(i * g, j * g, k * g);
    LAT = gl.createVertexArray(); gl.bindVertexArray(LAT); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); LAT.n = a.length / 3; LAT.s = n * g;
    QB = gl.createVertexArray(); QB.b = gl.createBuffer(); gl.bindVertexArray(QB); gl.bindBuffer(gl.ARRAY_BUFFER, QB.b); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  }

  /* ---- setting type: measure, wrap and place the letters ---- */
  const adv = (c, w) => { const m = G.m[c] || G.m[' ']; return mix(m[0], m[1], w) / EM; }, kern = (a, b, w) => { const k = KERN[a + b]; return k ? mix(k[0], k[1], w) / EM : 0; };
  const wide = (cs, w, tr) => { let x = 0; cs.forEach((c, i) => { x += c.c === '●' ? c.r : adv(c.c, w) + tr; if (i) x += kern(cs[i - 1].c, c.c, w); }); return x - tr; };
  function chars(el) { // reads the words out of the page
    const o = []; const go = (n, a) => { for (const c of n.childNodes) { if (c.nodeType === 3) for (const ch of c.data.replace(/[ \n\t\r]+/g, ' ')) o.push({ c: ch === '→' ? '>' : ch, a }); else if (c.nodeName === 'BR') o.push({ br: 1 }); else if (c.nodeType === 1 && !c.hidden) go(c, a || c.nodeName === 'B' || c.nodeName === 'EM'); } }; go(el, 0);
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
  const dotOf = (c, w) => { const m = G.m[c]; let o = m[2], best = null; for (const n of m[6]) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = o; i < o + n; i++) { const X = mix(V[i * 4], V[i * 4 + 2], w), Y = mix(V[i * 4 + 1], V[i * 4 + 3], w); x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } o += n; if (!best || (c === '…' ? x0 > best.x0 : y1 < best.y1)) best = { x0, x1, y0, y1 }; } return { x: (best.x0 + best.x1) / 2 / EM, y: (best.y0 + best.y1) / 2 / EM, r: Math.max(best.x1 - best.x0, best.y1 - best.y0) / 2 / EM }; };

  /* a mesh is a pile of flat letters, each at its own depth. Seen from the right spot they line up into a sentence. */
  const pile = () => ({ v: [], i: [] });
  function put(P, c, z, x0, x1, y, s, o = {}) { // one letter
    const m = G.m[c]; if (!m || !m[5]) return; const k = z / EM, e = o.e ?? .55 * z * U / D, gw = o.w ?? -1, col = o.col || 0, a0 = m[0] * k, a1 = m[1] * k, cs = Math.cos(o.rot || 0), sn = Math.sin(o.rot || 0);
    const vert = (j, back, side) => { const p = [V[j * 4] * k, V[j * 4 + 1] * k, V[j * 4 + 2] * k, V[j * 4 + 3] * k]; if (o.rot != null) P.v.push(p[0] * cs - p[1] * sn, p[0] * sn + p[1] * cs, p[2] * cs - p[3] * sn, p[2] * sn + p[3] * cs); else P.v.push(...p); P.v.push(x0, x1, y, s, back, gw, col, side, o.rot != null ? 0 : a0, o.rot != null ? 0 : a1); };
    const n = P.v.length / 14; for (let j = m[2]; j < m[2] + m[3]; j++)vert(j, 0, 0); for (let j = m[4]; j < m[4] + m[5]; j++)P.i.push(n + I[j]); if (!e) return;
    let b = m[2]; for (const q of m[6]) { const f = P.v.length / 14; for (let j = 0; j < q; j++) { vert(b + j, 0, 1); vert(b + j, e, 1); } for (let j = 0; j < q; j++) { const a = f + j * 2, d = f + ((j + 1) % q) * 2; P.i.push(a, d, d + 1, a, d + 1, a + 1); } b += q; }
  }
  function box(P, x, y, w, h, col, e, s) { const f = P.v.length / 14, q = [[0, 0], [w, 0], [w, h], [0, h]], vert = (p, b, sd) => P.v.push(p[0], p[1], p[0], p[1], x, x, y, s, b, 1, col, sd, w, w); q.forEach(p => vert(p, 0, 0)); P.i.push(f, f + 1, f + 2, f, f + 2, f + 3); q.forEach(p => { vert(p, 0, 1); vert(p, e, 1); }); for (let j = 0; j < 4; j++) { const a = f + 4 + j * 2, d = f + 4 + ((j + 1) % 4) * 2; P.i.push(a, d, d + 1, a, d + 1, a + 1); } }
  function up(P) { if (!P.i.length) return null; const a = gl.createVertexArray(); gl.bindVertexArray(a); a.b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, a.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(P.v), gl.STATIC_DRAW); a.e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, a.e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(P.i), gl.STATIC_DRAW); [4, 4, 4, 2].forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 56, i * 16); }); gl.bindVertexArray(null); a.n = P.i.length; return a; }
  function row(P, cs, z, tr, x, y, al, o) { // one line of type, set twice (thin and bold) so it can grow
    const w0 = wide(cs, 0, tr) * z, w1 = wide(cs, 1, tr) * z; let a = x - w0 * al, b = x - w1 * al; const pos = [];
    cs.forEach((c, i) => { if (i) { a += kern(cs[i - 1].c, c.c, 0) * z; b += kern(cs[i - 1].c, c.c, 1) * z; } pos.push([a, b]); if (c.c !== '●' && !c.skip) put(P, c.c, z, a, b, y, o.s(i, c), { col: c.a ? 1 : o.col || 0, w: c.w ?? o.w, e: o.e }); const g = c.c === '●' ? c.r - tr : null; a += (g ?? adv(c.c, 0)) * z + tr * z; b += (g ?? adv(c.c, 1)) * z + tr * z; }); return { pos, a, b };
  }

  function lay(s, i) { // decides where everything in one frame sits, in screen pixels measured from the middle
    const el = s.el, f = s.f, mx = Math.max(22, Math.min(W * .075, 120)), at = (el.dataset.at || f.dataset.at || 'c'), T = W < 820 ? 104 : 108, Bt = W < 820 ? 112 : 104;
    const lab = f.querySelector('.k'), sub = f.querySelector('.s'), sw = Math.min(W - 2 * mx, 560); for (const e of [lab, sub]) if (e) e.style.maxWidth = sw + 'px';
    const lh = lab ? lab.offsetHeight + 18 : 0, uh = sub ? sub.offsetHeight + 24 : 0, bh = Math.max(90, SH - T - Bt - lh - uh), al = /l/.test(at) ? 0 : /r/.test(at) ? 1 : .5, ax = al === 0 ? -W / 2 + mx : al === 1 ? W / 2 - mx : 0;
    const w = s.w, scene = s.scene, P = pile(); let L, z, blockH, top, dot, width = 0;
    const vy = h => { const tot = h + lh + uh, y0 = /t/.test(at) ? T : /b/.test(at) ? SH - Bt - tot : T + (SH - T - Bt - tot) / 2; return y0 + lh; }; // distance from the top of the screen
    const Y = y => H / 2 - y, near = .74, far = 1.7;
    if (scene === 'weeks') {
      const all = +f.dataset.all, done = +f.dataset.done, tall = W < H * .8, cols = tall ? 6 : 8, rows = Math.ceil(all / cols), bw = Math.min(W - 2 * mx, tall ? 460 : 1040), cw = bw / cols, ch = Math.min(bh / rows, cw * (tall ? 1 : .8)); z = Math.min(cw * .56, ch * .74); blockH = ch * rows; top = vy(blockH); width = bw;
      for (let n = 1; n <= all; n++) { const c = (n - 1) % cols, r = Math.floor((n - 1) / cols), cs = [...String(n)].map(c => ({ c })), q = row(P, cs, z, -.03, -bw / 2 + cw * (c + .5), Y(top + ch * (r + .5) + z * .35), .5, { s: () => mix(.6, 2.2, rnd(n * 3 + i)), w: n <= done ? 1 : 0, col: n <= done ? 0 : 0 }); if (n === done) dot = { x: q.b + z * .16, y: Y(top + ch * (r + .5) + z * .35) + z * .09, r: z * .1 }; }
    } else if (scene === 'bars') {
      const d = f.dataset, a = +d.a, b = +d.b, m = Math.max(a, b), tall = W < H * .8, bw = Math.min(W * (tall ? .3 : .13), 200), gp = bw * .5, cs = chars(el), t = fit(cs, 1, { mx, bh: bh * .3, size: tall ? .8 : .5 }); z = t.z; const th = t.lh * t.L.length + z * .5, nz = Math.min(bw * .34, 60), lz = Math.max(15, nz * .42), full = bh - th - nz * 1.1 - lz * 1.7; blockH = bh; top = vy(blockH); width = Math.min(W - 2 * mx, 900);
      t.L.forEach((l, k) => row(P, l, z, t.tr, 0, Y(top + z * .76 + k * t.lh), .5, { s: () => mix(.8, 1.4, rnd(k + 5)), w: 1 })); const base = Y(top + blockH);
      [[a, d.la, d.ta, -gp / 2 - bw, 2], [b, d.lb, d.tb, gp / 2, 1]].forEach(([n, l, tx, X, col], k) => { const h = Math.max(3, full * n / m), y = base; box(P, X, y, bw, h, col, .16, 1); row(P, [...tx].map(c => ({ c })), nz, -.03, X + bw / 2, y + h + nz * .3, .5, { s: () => 1, w: 1, e: .02 }); row(P, [...l].map(c => ({ c })), lz, 0, X + bw / 2, y + h + nz * 1.25, .5, { s: () => 1, w: .55, e: 0 }); }); const h = full * b / m, tw = wide([...d.tb].map(c => ({ c })), 1, -.03) * nz; dot = { x: gp / 2 + bw / 2 + tw / 2 + nz * .2, y: base + h + nz * .42, r: nz * .13 };
    } else {
      const cs = chars(el), t = fit(cs, Math.max(w, .3), { mx, bh, size: +(el.dataset.size || f.dataset.size) || 1, one: f.dataset.one != null }); L = t.L; z = t.z; blockH = t.lh * (L.length - 1) + z * .98; top = vy(blockH); const big = t.k < 2, lo = big ? near : .84, hi = big ? far : 1.32;
      let li = L.length - 1, l = L[li], j = l.length - 1; while (j > 0 && /[”’"')]/.test(l[j].c)) j--; const e = l[j], hero = cs.some(c => c.c === '●'), mark = !hero && e && /[.!?…]/.test(e.c); if (mark && e.c === '.') e.skip = 1; let word = 0, n = 0;
      L.forEach((l, k) => { const y = Y(top + z * .77 + k * t.lh), q = row(P, l, z, t.tr, ax, y, al, { s: (j, c) => { n++; if (j && l[j - 1].c === ' ' || !j) word++; return mix(lo, hi, rnd((big ? n : word) + i * 31)); } }); width = Math.max(width, mix(q.b - (ax - (q.b - ax) * 0), 0, 1));
        l.forEach((c, j2) => { if (c.c === '●') dot = { x: mix(q.pos[j2][0], q.pos[j2][1], w) + c.r * z / 2, y: y + z * .355, r: z * .4 }; }); if (k === li && !dot) { if (mark) { const o = dotOf(e.c, w); dot = { x: mix(q.pos[j][0], q.pos[j][1], w) + o.x * z, y: y + o.y * z, r: Math.max(4.5, o.r * z * 1.22) }; } else { const o = dotOf('.', Math.max(w, .6)); dot = { x: mix(q.a, q.b, w) + z * (e && e.c === ',' ? .5 : .16), y: y + o.r * z, r: Math.max(4.5, o.r * z * 1.1) }; } } });
      width = Math.max(...L.map(l => wide(l, w, t.tr))) * z;
    }
    s.P = P; s.dot = dot; s.z = z; s.block = { x: ax - width * al, w: width, y: top, h: blockH };
    const px = al === 0 ? mx : al === 1 ? W - mx : W / 2, ty = al === 0 ? '0' : al === 1 ? '-100%' : '-50%', ta = al === 0 ? 'left' : al === 1 ? 'right' : 'center'; s.dom = { al }; // small words above and below the big line
    if (lab) s.kpos = [px, ty, top - lh, ta]; if (sub) s.spos = [px, ty, top + blockH + 24 - (scene ? 0 : z * .02), ta];
  }
  function tunnel(s) { // rings of her own words, all the way down
    const P = pile(), W0 = s.f.dataset.words.split('|'), n = 15, rad = Math.max(4.6, Math.min(8.2, 24 * TH * W / H * .8)); for (let i = 0; i < n; i++) { const dz = 19 + i * 3.2, sc = dz / D, z = 1.05 / U, t = [...(W0[i % W0.length] + '  ')], one = wide(t.map(c => ({ c })), 1, 0) * 1.05, rep = Math.max(1, Math.round(2 * Math.PI * rad / one)), step = 2 * Math.PI / rep; let a = i * .7; for (let r = 0; r < rep; r++) { let b = a + r * step; const k = step / one; for (const c of t) { const w = adv(c, 1) * 1.05 * k, th = -(b + w / 2), X = Math.cos(th) * rad / U / sc, Yy = Math.sin(th) * rad / U / sc; put(P, c, z / sc, X, X, Yy, sc, { rot: th - Math.PI / 2, e: 0, w: .8, col: 2 }); b += w; } } } return P;
  }
  function measure() {
    W = document.documentElement.clientWidth; const r = document.getElementById('svh'); SH = r ? r.offsetHeight || innerHeight : innerHeight; H = cv.clientHeight || innerHeight; dpr = Math.min(devicePixelRatio || 1, W < 820 ? 2 : 2); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); U = 2 * D * TH / H;
  }
  function free(s) { for (const m of [s.mesh, s.xtra]) if (m) { gl.deleteBuffer(m.b); gl.deleteBuffer(m.e); gl.deleteVertexArray(m); } s.mesh = s.xtra = null; }
  function build(story) { // called for every new page and whenever the window changes size
    S.forEach(free); S = []; measure(); if (!story) { live = false; return []; }
    story.querySelectorAll('.f').forEach((f, fi) => { const li = f.querySelectorAll('ol.t>li'), t = f.querySelector('.t'), d = f.dataset, base = { f, fi, tone: d.bg || 'white', w: d.weight != null ? +d.weight : 1, grow: d.grow != null, scene: d.scene === 'tunnel' ? '' : d.scene || '', tun: d.scene === 'tunnel' }; if (li.length) li.forEach((e, k) => S.push({ ...base, el: e, move: k ? (d.each || 'spin').split(' ')[(k - 1) % (d.each || 'spin').split(' ').length] : d.move || 'dive', short: k < li.length - 1, w: e.dataset.weight != null ? +e.dataset.weight : base.w })); else S.push({ ...base, el: t, move: d.move || 'dive' }); });
    const vh = 2 * D * TH, vw = vh * W / H; let p = [0, 0, 0], q = [0, 0, 0, 1];
    S.forEach((s, i) => { lay(s, i); if (i) { const m = MOVES[s.move](vw, vh), t = [...m.t]; const a = S[i - 1]; if (s.move === 'dive') { t[0] = a.dot.x * U * 2.8; t[1] = a.dot.y * U * 2.8; if (a.tun) { t[0] = t[1] = 0; t[2] = -72; } } const n = add(p, qRot(q, t)), nq = qMul(q, m.q), b = m.b || [0, 0, 0], mid = qRot(qSlerp(q, nq, .5), b); s.c1 = add(add(p, add(n, p, -1), 1 / 3), mid, 1.33); s.c2 = add(add(p, add(n, p, -1), 2 / 3), mid, 1.33); s.shake = m.r; p = n; q = nq; } s.p = p; s.q = q; s.M = mat(q, p); s.dw = add(p, qRot(q, [s.dot.x * U, s.dot.y * U, -D])); s.dr = s.dot.r * U; });
    C = [0]; const st = (W < 820 ? .48 : .5) * SH; S.forEach((s, i) => { if (i) C.push(C[i - 1] + st * (S[i - 1].short ? .62 : 1)); });
    live = true; return C;
  }

  /* ---- where is the camera at moment u? ---- */
  const seg = u => { const i = clamp(Math.floor(u), 0, S.length - 1), f = u - i; return [i, Math.min(i + 1, S.length - 1), f]; };
  function eye(u) { if (u < 0) { const s = S[0], k = ease(-u); return { p: add(s.p, qRot(s.q, [1.5 * k, -1 * k, 13 * k])), q: qMul(s.q, qAxis(0, 0, 1, .22 * k)), f: 0, i: 0, j: 0 }; } const [i, j, f] = seg(u); if (!f || i === j) return { p: S[i].p, q: S[i].q, i, j, f: 0 }; const e = ease(f), b = S[j]; return { p: bez(S[i].p, b.c1, b.c2, b.p, e), q: qSlerp(S[i].q, b.q, e), i, j, f }; }
  function ball(u) { u = Math.max(0, u); const [i, j, f] = seg(u); if (i === j || !f) return { p: S[i].dw, r: S[i].dr }; const e = ease(clamp(f * 1.22)), a = S[i], b = S[j], k = Math.sin(e * Math.PI); return { p: bez(a.dw, add(a.dw, add(b.c1, a.p, -1)), add(b.dw, add(b.c2, b.p, -1)), b.dw, e), r: mix(a.dr, b.dr, e) * (1 - .25 * k) }; }

  function draw() {
    const E = eye(x), sp = Math.min(1, Math.abs(v) * .55), th = TH * (1 + .2 * sp); let q = E.q, p = E.p;
    p = add(p, qRot(q, [ptr[0] * .2, ptr[1] * .14, 0])); q = qMul(q, qMul(yaw(ptr[0] * 1.15), pit(-ptr[1] * .8)));
    const qi = conj(q), inv = mat(qi, qRot(qi, p.map(k => -k))), as = cv.width / cv.height, n = .25, F = 140, Pm = [1 / (th * as), 0, 0, 0, 0, 1 / th, 0, 0, 0, 0, (F + n) / (n - F), -1, 0, 0, 2 * F * n / (n - F), 0];
    const scr = w => { const c = qRot(qi, add(w, p, -1)), z = -c[2]; return z < .05 ? null : [(c[0] / (z * th * as) * .5 + .5) * cv.width, (c[1] / (z * th) * .5 + .5) * cv.height, z]; };
    const { i, j, f } = E, A = S[i], B = S[j], dg = Math.hypot(cv.width, cv.height) * 1.05, bl = ball(x), bs = scr(bl.p); let R1 = 0, R2 = 0, cx = cv.width / 2, cy = cv.height / 2; if (bs) { cx = clamp(bs[0], 0, cv.width); cy = clamp(bs[1], 0, cv.height); }
    if (A.tone !== B.tone) { const g = a => { const t = clamp((f - a) / .46); return t * t * t * dg; }; if (B.tone === 'orange') R1 = R2 = g(.24); else if (A.tone === 'orange') R1 = R2 = g(.24); else { R1 = g(.2); R2 = g(.32); } }
    const zs = [TONE[A.tone], TONE.orange, TONE[B.tone]], cols = k => new Float32Array(zs.flatMap(z => z[k]));
    const base = o => { gl.useProgram(o.p); gl.uniform2f(o.u.uC, cx, cy); gl.uniform2f(o.u.uR, R1, R2);['uBg', 'uFg', 'uAc', 'uSd', 'uDm', 'uLt'].forEach((k, n) => { if (o.u[k]) gl.uniform3fv(o.u[k], cols(n)); }); if (o.u.uV) { gl.uniformMatrix4fv(o.u.uV, false, inv); gl.uniformMatrix4fv(o.u.uP, false, Pm); } };
    gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); const quad = a => { gl.bindVertexArray(QB); gl.bindBuffer(gl.ARRAY_BUFFER, QB.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.DYNAMIC_DRAW); }, full = [0, 0, cv.width, 0, 0, cv.height, cv.width, cv.height];
    base(pr.q); gl.uniform2f(pr.q.u.uZ, cv.width, cv.height); gl.uniform1i(pr.q.u.uMode, 0); quad(full); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); base(pr.l); gl.uniform3f(pr.l.u.uE, ...p); gl.uniform1f(pr.l.u.uH, cv.height); gl.uniform1f(pr.l.u.uS, LAT.s); { const m = Math.min(1, Math.abs(v) * 2.2 + E.f * (1 - E.f) * 3), k = t => t === 'black' ? .45 + .55 * m : m; gl.uniform3f(pr.l.u.uQ, k(A.tone), m, k(B.tone)); } gl.bindVertexArray(LAT); gl.drawArrays(gl.POINTS, 0, LAT.n);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); base(pr.g); const u = pr.g.u; gl.uniform1f(u.uU, U); gl.uniform1f(u.uAsp, as); gl.uniform2f(u.uPt, ...pt); gl.uniform1f(u.uPw, pw);
    for (const k of i === j ? [i] : [i, j]) {
      const s = S[k], t = x - k; if (!s.mesh) s.mesh = up(s.P); const out = t > 0, nx = S[k + 1], a = out ? 1 - smooth(.5, .86, t) : 1 - smooth(.52, .94, -t); gl.uniformMatrix4fv(u.uM, false, s.M); gl.uniform1f(u.uSp, 1);
      if (s.tun) { if (!s.xtra) s.xtra = up(tunnel(s)); const ta = 1 - smooth(.62, .98, Math.abs(t)); if (ta > .01) { gl.uniform1f(u.uA, ta); gl.uniform1f(u.uFar, 62); gl.uniform1f(u.uOpen, 0); gl.uniform1f(u.uRot, x * .55); gl.uniform1f(u.uW, 1); gl.bindVertexArray(s.xtra); gl.drawElements(gl.TRIANGLES, s.xtra.n, gl.UNSIGNED_INT, 0); } }
      if (a > .01) { gl.uniform1f(u.uA, a); gl.uniform1f(u.uFar, 52); gl.uniform1f(u.uRot, 0); gl.uniform1f(u.uOpen, out && nx && nx.move === 'dive' ? 1.6 * t * t : !out && s.move === 'pull' ? 1.1 * t * t : 0); gl.uniform1f(u.uW, s.grow ? s.w * ease(1 - clamp(-t * 1.35)) : s.w); gl.bindVertexArray(s.mesh); gl.drawElements(gl.TRIANGLES, s.mesh.n, gl.UNSIGNED_INT, 0); }
    }
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); base(pr.q); gl.uniform2f(pr.q.u.uZ, cv.width, cv.height); // the dot, and the line it leaves behind while it moves
    if (Math.abs(v) > .03 && x > 0) { const L = []; for (let k = 0; k <= 26; k++) { const o = x - Math.sign(v) * k * .014 * Math.min(1, Math.abs(v)), c = scr(ball(clamp(o, 0, S.length - 1)).p); if (!c) break; L.push([c[0], c[1]]); } const T = []; for (let k = 1; k < L.length; k++) { const dx = L[k][0] - L[k - 1][0], dy = L[k][1] - L[k - 1][1], l = Math.hypot(dx, dy) || 1, w = dpr * 2.4 * (1 - k / L.length); T.push(L[k][0] - dy / l * w, L[k][1] + dx / l * w, L[k][0] + dy / l * w, L[k][1] - dx / l * w); } if (T.length > 7) { gl.uniform1i(pr.q.u.uMode, 2); gl.uniform1f(pr.q.u.uA, .9); quad(T); gl.drawArrays(gl.TRIANGLE_STRIP, 0, T.length / 2); } }
    if (bs) { gl.uniform1i(pr.q.u.uMode, 1); gl.uniform1f(pr.q.u.uA, 1); gl.uniform3f(pr.q.u.uDot, bs[0], bs[1], Math.min(dg, bl.r / (bs[2] * th) * .5 * cv.height)); quad(full); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.bindVertexArray(null);
  }
  const FR = () => { const i = Math.round(clamp(x, 0, S.length - 1)); return { i, s: S[i], off: Math.abs(x - i), tone: S[i].tone }; };
  function step(dt) { const k = 7.4, c = 5.3; for (let n = Math.ceil(dt / .008), h = dt / n; n--;) { v += (k * (goal - x) - c * v) * h; const far = 2 + Math.max(0, Math.abs(goal - x) - 1.6) * 1.7; v = clamp(v, -far, far); x += v * h; } pw += (pwT - pw) * Math.min(1, dt * 6); for (const a of [0, 1]) ptr[a] += (look[a] - ptr[a]) * Math.min(1, dt * 4); }
  const still = () => Math.abs(goal - x) < .0006 && Math.abs(v) < .002 && Math.abs(pw - pwT) < .004 && Math.hypot(look[0] - ptr[0], look[1] - ptr[1]) < .003;
  function tick(t) { raf = 0; if (!live || cover) { last = 0; return; } const dt = Math.min(.05, last ? (t - last) / 1000 : .016); last = t; step(dt); if (still()) { x = goal; v = 0; ptr = [...look]; } draw(); onRest(FR()); if (!still()) wake(); else last = 0; }
  const wake = () => { if (!raf && live) raf = requestAnimationFrame(tick); };
  const place = s => { for (const [k, c] of [['kpos', '.k'], ['spos', '.s']]) if (s[k]) { const e = s.f.querySelector(c), [a, b, y, ta] = s[k]; e.style.cssText = `max-width:${e.style.maxWidth};left:${a}px;top:${y}px;transform:translateX(${b});text-align:${ta}`; } };
  return {
    boot, build: el => { const r = build(el); return r; }, wake, frames: () => S, stops: () => C, place,
    to(u) { goal = clamp(u, 0, S.length - 1); wake(); }, jump(u, from = 0) { x = goal = u; v = 0; if (from) { x = u - from; } wake(); }, get x() { return x; }, get lean() { return Math.hypot(...ptr); }, get goal() { return goal; },
    point(a, b) { pt = look = [a, b]; pwT = .5; clearTimeout(calmer); calmer = setTimeout(() => { look = [0, 0]; wake(); }, 220); wake(); }, away() { look = [0, 0]; pwT = 0; wake(); }, cover(b) { if (cover !== b) { cover = b; if (!b) wake(); } }, set rest(f) { onRest = f; },
    now(u, vel = 0) { x = goal = u; v = vel; draw(); onRest(FR()); v = 0; }, hold() { cancelAnimationFrame(raf); raf = 1; }
  };
})();
