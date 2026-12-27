/* shapes.js: runs inside the website. It watches a picture being drawn and turns it into real shapes and words that can be edited,
   and works out how each of them moves. build.js uses it. */
window.Shapes = (() => {
  const real = document.createElement('canvas').getContext('2d'), FPS = 48, r1 = x => +(+x).toFixed(1), r3 = x => +(+x).toFixed(4);
  const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const inv = m => { const d = m[0] * m[3] - m[1] * m[2]; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d]; }, on = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const grow = m => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])), KEEP = ['fillStyle', 'strokeStyle', 'lineWidth', 'lineCap', 'lineJoin', 'globalAlpha', 'font', 'letterSpacing', 'textAlign', 'textBaseline'];

  function watcher() { // stands in for the drawing surface, and writes down every stroke
    let st = { m: [1, 0, 0, 1, 0, 0], fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter', globalAlpha: 1, font: '10px Onest', letterSpacing: '0px', textAlign: 'left', textBaseline: 'alphabetic', clip: null, grp: [] }, old = [], path = [], hint = null, ops = [], seen = {}, cur = [0, 0];
    const where = tag => { const k = tag + (new Error().stack.match(/pictures\.js:\d+:\d+/g) || []).map(s => s.slice(12)).join('|'); seen[k] = (seen[k] || 0) + 1; return k + '#' + seen[k]; };
    const put = (c, ...p) => { const o = [c]; for (let i = 0; i < p.length; i += 2) o.push(...on(st.m, p[i], p[i + 1])); path.push(o); hint = null; if (p.length) cur = p.slice(-2); };
    const g = {
      setTransform(...m) { st.m = m; }, transform(...m) { st.m = mul(st.m, m); }, translate(x, y) { st.m = mul(st.m, [1, 0, 0, 1, x, y]); }, scale(x, y) { st.m = mul(st.m, [x, 0, 0, y, 0, 0]); }, rotate(a) { st.m = mul(st.m, [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]); },
      save() { old.push(st); st = { ...st, grp: [...st.grp, where('s')] }; }, restore() { st = old.pop(); }, clearRect() { },
      beginPath() { path = []; hint = null; }, moveTo(x, y) { put('M', x, y); }, lineTo(x, y) { put(path.length ? 'L' : 'M', x, y); }, closePath() { const h = hint; path.push(['Z']); hint = h; },
      bezierCurveTo(...p) { put('C', ...p); }, quadraticCurveTo(a, b, x, y) { const [p, q] = cur; put('C', p + 2 / 3 * (a - p), q + 2 / 3 * (b - q), x + 2 / 3 * (a - x), y + 2 / 3 * (b - y), x, y); },
      ellipse(x, y, rx, ry, rot, a, b, back) { const first = !path.length, full = Math.abs(b - a) >= Math.PI * 2 - 1e-6; if (full) b = a + Math.PI * 2; else if (back && b > a) b -= Math.PI * 2; else if (!back && b < a) b += Math.PI * 2; const n = Math.max(1, Math.ceil(Math.abs(b - a) / (Math.PI / 2) - 1e-9)), d = (b - a) / n, k = 4 / 3 * Math.tan(d / 4), P = t => [x + rx * Math.cos(t), y + ry * Math.sin(t)]; put(path.length ? 'L' : 'M', ...P(a)); for (let i = 0; i < n; i++) { const u = a + i * d, v = u + d, [px, py] = P(u), [qx, qy] = P(v); put('C', px - k * rx * Math.sin(u), py + k * ry * Math.cos(u), qx + k * rx * Math.sin(v), qy - k * ry * Math.cos(v), qx, qy); } if (first && full) hint = { x: x - rx, y: y - ry, w: 2 * rx, h: 2 * ry, r: Math.min(rx, ry), oval: rx !== ry, m: st.m }; },
      arc(x, y, r, a, b, back) { g.ellipse(x, y, r, r, 0, a, b, back); }, rect(x, y, w, h) { g.roundRect(x, y, w, h, 0); },
      roundRect(x, y, w, h, r) { const first = !path.length, k = r * .4477; put('M', x + r, y); put('L', x + w - r, y); put('C', x + w - k, y, x + w, y + k, x + w, y + r); put('L', x + w, y + h - r); put('C', x + w, y + h - k, x + w - k, y + h, x + w - r, y + h); put('L', x + r, y + h); put('C', x + k, y + h, x, y + h - k, x, y + h - r); put('L', x, y + r); put('C', x, y + k, x + k, y, x + r, y); path.push(['Z']); if (first) hint = { x, y, w, h, r, m: st.m }; },
      arcTo(x1, y1, x2, y2, r) { const [x0, y0] = cur, a = Math.atan2(y0 - y1, x0 - x1), b = Math.atan2(y2 - y1, x2 - x1); let t = Math.abs(a - b); if (t > Math.PI) t = 2 * Math.PI - t; if (t < 1e-4 || Math.PI - t < 1e-4 || !r) { put('L', x1, y1); return; } const d = r / Math.tan(t / 2), ax = x1 + d * Math.cos(a), ay = y1 + d * Math.sin(a), bx = x1 + d * Math.cos(b), by = y1 + d * Math.sin(b), k = 4 / 3 * Math.tan((Math.PI - t) / 4) * r / d; put('L', ax, ay); put('C', ax + (x1 - ax) * k, ay + (y1 - ay) * k, bx + (x1 - bx) * k, by + (y1 - by) * k, bx, by); },
      clip() { st.clip = { hint, cmds: path.slice(), id: where('c') }; }, measureText(s) { for (const k of ['font', 'letterSpacing', 'textAlign', 'textBaseline']) real[k] = st[k]; return real.measureText(s); },
      fill() { ops.push({ key: where('f'), kind: 'fill', cmds: path.slice(), hint, m: st.m, col: st.fillStyle, a: st.globalAlpha, clip: st.clip, grp: st.grp }); }, stroke() { ops.push({ key: where('l'), kind: 'stroke', cmds: path.slice(), hint, m: st.m, col: st.strokeStyle, lw: st.lineWidth * grow(st.m), cap: st.lineCap, join: st.lineJoin, a: st.globalAlpha, clip: st.clip, grp: st.grp }); },
      fillText(s, x, y) { const [, w, fs] = /(\d+) ([\d.]+)px/.exec(st.font); ops.push({ key: where('t'), kind: 'text', str: s, x, y, fs: +fs, w: +w, ls: parseFloat(st.letterSpacing) / fs, align: st.textAlign, m: st.m, col: st.fillStyle, a: st.globalAlpha, clip: st.clip, grp: st.grp }); },
      take() { const o = ops; ops = []; seen = {}; return o; }
    };
    for (const k of KEEP) Object.defineProperty(g, k, { get: () => st[k], set: v => { st[k] = v; } }); return g;
  }

  /* ---- how did this piece get here? One stretch-turn-and-move that takes the finished piece back to moment t ---- */
  const flat = c => c.flatMap(o => o.slice(1)), sig = c => c.map(o => o[0]).join('');
  function fit(P, Q) { // the best stretch-turn-and-move from points P to points Q, and how far off it is
    const n = P.length / 2; let sx = 0, sy = 0, su = 0, sv = 0; for (let i = 0; i < n; i++) { sx += P[2 * i]; sy += P[2 * i + 1]; su += Q[2 * i]; sv += Q[2 * i + 1]; } sx /= n; sy /= n; su /= n; sv /= n;
    let xx = 0, xy = 0, yy = 0, ux = 0, uy = 0, vx = 0, vy = 0; for (let i = 0; i < n; i++) { const x = P[2 * i] - sx, y = P[2 * i + 1] - sy, u = Q[2 * i] - su, v = Q[2 * i + 1] - sv; xx += x * x; xy += x * y; yy += y * y; ux += u * x; uy += u * y; vx += v * x; vy += v * y; }
    const d = xx * yy - xy * xy; let a, b, c, e; if (d > 1e-6 * (xx + yy) * (xx + yy)) { a = (ux * yy - uy * xy) / d; c = (uy * xx - ux * xy) / d; b = (vx * yy - vy * xy) / d; e = (vy * xx - vx * xy) / d; } else { const s = xx + yy || 1; a = e = (ux + vy) / s; b = (vx - uy) / s; c = -b; }
    const m = [a, b, c, e, su - a * sx - c * sy, sv - b * sx - e * sy]; let off = 0; for (let i = 0; i < n; i++) { const [x, y] = on(m, P[2 * i], P[2 * i + 1]); off = Math.max(off, Math.hypot(x - Q[2 * i], y - Q[2 * i + 1])); } return { m, off };
  }
  const long = p => { let s = 0; const L = [0]; for (let i = 1; i < p.length; i++) L.push(s += Math.hypot(p[i][1] - p[i - 1][1], p[i][2] - p[i - 1][2])); return L; };
  const drawn = (F, c) => { if (!/^ML+$/.test(sig(F)) || !/^ML*$/.test(sig(c)) || c.length > F.length) return null; for (let i = 0; i < c.length - 1; i++) if (Math.hypot(F[i][1] - c[i][1], F[i][2] - c[i][2]) > .6) return null; const L = long(F), i = c.length - 1, q = c[i], p = F[Math.max(0, i - 1)], d = Math.hypot(q[1] - p[1], q[2] - p[2]); return Math.min(1, (L[Math.max(0, i - 1)] + d) / L[L.length - 1]); };
  const unit = o => o.kind === 'text' ? mul(o.m, [o.fs, 0, 0, o.fs, o.x, o.y]) : o.hint ? mul(o.hint.m, [o.hint.w, 0, 0, o.hint.h, o.hint.x, o.hint.y]) : null, width = (s, o) => { real.font = `${o.w} ${o.fs}px Onest`; real.letterSpacing = o.ls * o.fs + 'px'; return real.measureText(s).width; };
  const thin = (L, tol) => { // keeps only the moments that matter
    if (L.length < 3) return L; const keep = new Set([0, L.length - 1]), go = (a, b) => { let w = 0, k = -1; for (let i = a + 1; i < b; i++) { const u = (L[i][0] - L[a][0]) / (L[b][0] - L[a][0]); let e = 0; for (let j = 1; j < L[i].length; j++) e = Math.max(e, Math.abs(L[a][j] + (L[b][j] - L[a][j]) * u - L[i][j]) / tol[j - 1]); if (e > w) { w = e; k = i; } } if (w > 1) { keep.add(k); go(a, k); go(k, b); } }; go(0, L.length - 1); return L.filter((_, i) => keep.has(i));
  };

  function motion(o, frames) { // the whole life of one piece: where, how see-through, how much of it is drawn, its colour and its words
    const M = [], O = [], C = [], D = [], Q = [], K = [], W = [], Uf = unit(o), T = frames.length - 1, big = o.hint ? Math.max(o.hint.w, o.hint.h) * grow(o.hint.m) : o.kind === 'text' ? width(o.str, o) * grow(o.m) : 300; let morph = false;
    const typed = o.kind === 'text' && frames.every(f => { const q = f.get(o.key); return !q || o.str.startsWith(q.str); });
    frames.forEach((f, i) => {
      const q = f.get(o.key); if (!q) { O.push([i, 0]); return; } O.push([i, q.a]); if (q.col !== o.col) K.push([i, q.col]); if (o.kind === 'text' && q.str !== o.str) typed ? C.push([i, 1 - width(q.str, o) / width(o.str, o)]) : W.push([i, q.str]); else if (typed) C.push([i, 0]);
      let m; if (Uf && unit(q) && (o.kind === 'text' || !!q.hint === !!o.hint)) m = mul(unit(q), inv(Uf)); else {
        const p = drawn(o.cmds, q.cmds); if (p !== null && (p < .999 || D.length)) { D.push([i, p]); m = [1, 0, 0, 1, 0, 0]; } else if (sig(q.cmds) === sig(o.cmds)) { const r = fit(flat(o.cmds), flat(q.cmds)); m = r.m; if (r.off > 1.2) { morph = true; } } else { morph = true; m = [1, 0, 0, 1, 0, 0]; } Q.push([i, q.cmds]);
      } M.push([i, ...m]);
    });
    const z = .5 / Math.max(20, big), out = {}; if (M[0]?.[0] > 0) M.unshift([0, ...M[0].slice(1)]);
    if (!morph && M.some(m => Math.abs(m[1] - 1) > z || Math.abs(m[2]) > z || Math.abs(m[3]) > z || Math.abs(m[4] - 1) > z || m.length && (Math.abs(m[5] + (m[1] - 1) * 0) > 1e-3 || Math.abs(m[6]) > 1e-3))) out.m = thin(M, [z, z, z, z, .4, .4]);
    if (O.some(q => Math.abs(q[1] - o.a) > .01)) { out.o = []; for (let i = 0; i < O.length; i++) { const f = frames[i].get(o.key), gone = !f, was = i && !frames[i - 1].get(o.key); if (!gone && was) out.o.push([i - .02, 0]); out.o.push(O[i]); } out.o = thin(out.o, [.02]).map(([k, v]) => [k, v / (o.a || 1)]); }
    if (C.some(q => q[1] > .001)) out.c = thin([[0, C[0][1]], ...C], [.004]); if (D.length) { if (D[D.length - 1][0] < T) D.push([Math.min(T, D[D.length - 1][0] + 1), 1]); out.d = thin([[0, D[0][1]], ...D], [.004]); } if (morph) out.q = Q; if (K.length) { out.k = []; for (const [i, c] of K) { const q = out.k[out.k.length - 1]; if (q && q[2] === c && q[1] === i - 1) q[1] = i; else out.k.push([i, i, c]); } }
    if (W.length) { const e = W[W.length - 1][0]; if (frames[e + 1]?.has(o.key)) out.we = e; out.w = W.filter((q, j) => !j || W[j - 1][1] !== q[1] || W[j - 1][0] !== q[0] - 1); } return out;
  }

  /* ---- writing the pieces down as a page ---- */
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), css = o => Object.entries(o).filter(([, v]) => v !== '' && v != null).map(([k, v]) => k + ': ' + v).join('; ');
  const dOf = (c, x, y) => c.map(o => o[0] + o.slice(1).map((v, i) => r1(v - (i % 2 ? y : x))).join(' ')).join('');
  function piece(p, id, ox, oy, box) { // box: the space it takes, in picture pixels
    const a = p.a < .995 ? r3(p.a) : null, tag = id == null ? '' : ` data-a="${id}"`; let h;
    if (p.kind === 'text') h = `<div${tag} style="${css({ position: 'absolute', left: r1(box.x - ox) + 'px', top: r1(box.y - oy) + 'px', width: p.align === 'left' ? '' : r1(box.w) + 'px', 'font-size': r1(box.fs) + 'px', 'font-weight': p.w, 'letter-spacing': r3(p.ls) + 'em', 'line-height': r1(box.lh) + 'px', color: p.col, 'white-space': 'nowrap', 'text-align': p.align === 'left' ? '' : p.align, opacity: a, transform: box.rot ? `rotate(${r1(box.rot)}deg)` : '' })}">${p.lines.map(esc).join('<br>')}</div>`;
    else if (p.hint) { const b = p.kind === 'stroke'; h = `<div${tag} style="${css({ position: 'absolute', left: r1(box.x - ox) + 'px', top: r1(box.y - oy) + 'px', width: r1(box.w) + 'px', height: r1(box.h) + 'px', 'box-sizing': b ? 'border-box' : '', 'border-radius': p.hint.oval ? '50%' : box.r > .05 ? r1(box.r) + 'px' : '', background: b ? '' : p.col, border: b ? `${r1(p.lw)}px solid ${p.col}` : '', opacity: a, transform: box.rot ? `rotate(${r1(box.rot)}deg)` : '' })}"></div>`; }
    else h = `<svg${tag} aria-hidden="true" viewBox="0 0 ${r1(box.w)} ${r1(box.h)}" style="${css({ position: 'absolute', left: r1(box.x - ox) + 'px', top: r1(box.y - oy) + 'px', width: r1(box.w) + 'px', height: r1(box.h) + 'px', overflow: 'visible', opacity: a })}"><path d="${dOf(p.cmds, box.x, box.y)}" fill="${p.kind === 'fill' ? p.col : 'none'}"${p.lw ? ` stroke="${p.line || p.col}" stroke-width="${r1(p.lw)}" stroke-linejoin="${p.join}" stroke-linecap="${p.cap}"` : ''}></path></svg>`;
    return h;
  }
  function room(p) { // where the finished piece sits
    if (p.kind === 'text') { const g = grow(p.m), fs = p.fs * g, rot = Math.atan2(p.m[1], p.m[0]) * 180 / Math.PI, lh = p.lh || fs * 1.2; real.font = `${p.w} ${fs}px Onest`; real.letterSpacing = p.ls * fs + 'px'; const q = real.measureText('H'), up = q.fontBoundingBoxAscent, dn = q.fontBoundingBoxDescent, wide = Math.max(...p.lines.map(l => real.measureText(l).width)), pad = p.align === 'left' ? 0 : fs * .4, w = wide + 2 * pad, [x, y] = on(p.m, p.x, p.y), h = lh * p.lines.length, base = (lh - up - dn) / 2 + up, left = p.align === 'left' ? 0 : p.align === 'center' ? w / 2 : w - pad, R = rot * Math.PI / 180, dx = w / 2 - left, dy = h / 2 - base; return { x: x + dx * Math.cos(R) - dy * Math.sin(R) - w / 2, y: y + dx * Math.sin(R) + dy * Math.cos(R) - h / 2, w, h, fs, lh, rot: Math.abs(rot) < .05 ? 0 : rot }; }
    if (p.hint) { const { x, y, w, h, r, m } = p.hint, sx = Math.hypot(m[0], m[1]), sy = Math.hypot(m[2], m[3]), b = p.kind === 'stroke' ? p.lw : 0, [cx, cy] = on(m, x + w / 2, y + h / 2), W = w * sx + b, H = h * sy + b, rot = Math.atan2(m[1], m[0]) * 180 / Math.PI; return { x: cx - W / 2, y: cy - H / 2, w: W, h: H, r: r * sx + (b && r ? b / 2 : 0), rot: Math.abs(rot) < .05 ? 0 : rot }; }
    const P = flat(p.cmds), X = P.filter((_, i) => !(i % 2)), Y = P.filter((_, i) => i % 2), b = (p.lw || 0) / 2 + 1, x = Math.min(...X) - b, y = Math.min(...Y) - b; return { x, y, w: Math.max(...X) + b - x, h: Math.max(...Y) + b - y };
  }
  const own = (A, b) => { const R = (b.rot || 0) * Math.PI / 180, c = [Math.cos(R), Math.sin(R), -Math.sin(R), Math.cos(R), b.x + b.w / 2, b.y + b.h / 2]; return mul(mul(inv(c), A), c); }; // the same movement, seen from the middle of the piece

  function make(s, colours) { // s: one page of a story, as space.js has laid it out
    const R = s.room, p = s.pic, g = watcher(), at = t => { Pictures.draw(p, g, R.w, R.h, R.k, colours, t); return g.take(); }, n = Math.ceil(p.T * FPS), end = at(1e9), frames = []; for (let i = 0; i <= n; i++) frames.push(new Map((i === n ? end : at(i / FPS)).map(o => [o.key, o])));
    const keys = new Set(end.map(o => o.key));
    let L = end.filter(o => o.a > .01 && (o.kind === 'text' ? o.str.trim() : o.cmds.length > 1)).map(o => ({ ...o, lines: [o.str], go: motion(o, frames) }));
    const join = []; for (const o of L) { // a shape and its rounded edge are one piece, and lines of the same sentence are one piece of writing
      const q = join[join.length - 1]; if (q && q.kind === 'fill' && o.kind === 'stroke' && !q.lw && q.col === o.col && JSON.stringify(q.cmds) === JSON.stringify(o.cmds)) { q.lw = o.lw; q.join = o.join; q.cap = o.cap; q.hint = null; continue; }
      if (q && q.kind === 'text' && o.kind === 'text' && q.col === o.col && q.w === o.w && q.align === o.align && Math.abs(q.fs - o.fs) < .01 && Math.abs(q.m[1]) < 1e-3) { const [x, y] = on(q.m, q.x, q.y), [u, v] = on(o.m, o.x, o.y), k = grow(q.m), dy = (v - y) / q.lines.length; if (Math.abs(u - x) < .5 && dy > q.fs * k * .95 && dy < q.fs * k * 1.42 && (q.lines.length < 2 || Math.abs(dy - q.lh) < .6) && !q.go.w && !q.go.c && JSON.stringify(q.go.o || 0) === JSON.stringify(o.go.o || 0) && !q.go.m === !o.go.m) { q.lh = dy; q.lines.push(o.str); continue; } } join.push(o);
    }
    const seen = {}; frames.forEach((f, i) => f.forEach((o, k) => { if (!keys.has(k) && o.a > .01) (seen[k] ||= []).push([i, o, [...f.keys()]]); })); // pieces that are only there while the picture moves
    const extra = Object.entries(seen).map(([k, q]) => { const [, o, order] = q.reduce((a, b) => b[1].a > a[1].a + .001 ? b : a), e = { ...o, lines: [o.str] }; e.go = motion(e, frames); e.box = room(e); const after = order.slice(order.indexOf(k) + 1).find(x => join.some(j => j.key === x)); e.before = after == null ? null : join.findIndex(j => j.key === after); return e; });
    const pack = (o, m = { ...o.go }) => { if (m.m) m.m = m.m.map(([k, ...a]) => [r3(k), ...own(a, o.box).map((v, j) => j > 3 ? r1(v) : r3(v))]); for (const k of ['o', 'c', 'd']) if (m[k]) m[k] = m[k].map(q => q.map(r3)); if (m.q) m.q = m.q.filter((_, j) => !(j % 4) || j === m.q.length - 1).map(([k, c]) => [k, dOf(c, o.box.x, o.box.y)]); m.t = o.kind === 'text' ? 't' : o.hint ? o.kind === 'stroke' ? 'b' : 'f' : 'v'; return m; };
    const moves = {}, G = []; join.forEach((o, i) => { o.box = room(o); o.id = Object.keys(o.go).length ? i : null; const c = o.clip ? 'c' + o.clip.id : o.grp[1] || null, q = G[G.length - 1]; if (q && c && q.c === c) q.L.push(o); else G.push({ c, L: [o] }); if (extra.some(e => e.before === i)) o.id = i; if (Object.keys(o.go).length) moves[i] = pack(o); });
    const all = [...join.map(o => o.clip ? room({ kind: 'fill', hint: o.clip.hint, cmds: o.clip.cmds }) : o.box), ...extra.map(e => e.box)], X0 = Math.min(...all.map(b => b.x)), Y0 = Math.min(...all.map(b => b.y)), X1 = Math.max(...all.map(b => b.x + b.w)), Y1 = Math.max(...all.map(b => b.y + b.h));
    const html = G.map(q => {
      const clip = q.L[0].clip; if (q.L.length < 2 && !clip) return q.L.map(o => piece(o, o.id, X0, Y0, o.box)).join('\n');
      let b; if (clip) { b = room({ kind: 'fill', hint: clip.hint, cmds: clip.cmds }); } else { const x = Math.min(...q.L.map(o => o.box.x)), y = Math.min(...q.L.map(o => o.box.y)); b = { x, y, w: Math.max(...q.L.map(o => o.box.x + o.box.w)) - x, h: Math.max(...q.L.map(o => o.box.y + o.box.h)) - y }; }
      return `<div style="${css({ position: 'absolute', left: r1(b.x - X0) + 'px', top: r1(b.y - Y0) + 'px', width: r1(b.w) + 'px', height: r1(b.h) + 'px', overflow: clip && clip.hint ? 'hidden' : '', 'border-radius': clip && clip.hint && b.r ? r1(b.r) + 'px' : '', 'clip-path': clip && !clip.hint ? `path('${dOf(clip.cmds, b.x, b.y)}')` : '' })}">\n${q.L.map(o => piece(o, o.id, b.x, b.y, o.box)).join('\n')}\n</div>`;
    }).join('\n');
    return { html, T: p.T, cues: p.cues || [], moves, tmp: extra.map(e => [piece(e, null, X0, Y0, e.box), e.before, pack(e)]), wide: !!p.wide, count: join.length, left: r1(720 + R.x - R.w / 2 + X0), top: r1(450 - R.y - R.h / 2 + Y0), w: r1(X1 - X0), h: r1(Y1 - Y0), room: { x: r1(X0), y: r1(Y0) } };
  }
  return { make };
})();
