/* pictures.js: the picture beside each sentence.
   Every picture is an everyday thing (a phone, a camera, a calendar...) that acts out what the sentence says, once, when you arrive.
   A page asks for one by name with data-picture="phone". The names are the words in front of each { below.
   Sizes: every picture is drawn in a box 520 wide and 480 high (or as high as it says), with 0,0 in the middle. "t" is seconds since it started.
   "cues" are the sounds it makes, and when. */
window.Pictures = (() => {
  let c, K, X, Y; // where to draw, the four colours (ink, page, accent, quiet), and the edges of the box
  const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
  const seg = (t, a, d) => clamp((t - a) / d), out = x => 1 - Math.pow(1 - x, 3), io = x => x * x * (3 - 2 * x), back = x => x <= 0 ? 0 : 1 + 2.3 * Math.pow(x - 1, 3) + 1.3 * Math.pow(x - 1, 2);
  const pop = (t, a, d = .42) => back(seg(t, a, d)), swing = (t, a, size, speed = 9, calm = 3) => t < a ? 0 : size * Math.exp(-(t - a) * calm) * Math.sin((t - a) * speed);
  const drop = x => { x = clamp(x); const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + .75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + .9375; return n * (x -= 2.625 / d) * x + .984375; };

  /* ---- a small box of shapes ---- */
  const ink = (col, lw) => { if (lw) { c.strokeStyle = K[col] || col; c.lineWidth = lw; c.stroke(); } else { c.fillStyle = K[col] || col; c.fill(); } };
  const round = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, Math.min(r, w / 2, h / 2)); };
  const box = (x, y, w, h, r, col = 'ink', lw) => { if (w <= 0 || h <= 0) return; round(x, y, w, h, r); ink(col, lw); };
  const disc = (x, y, r, col = 'ink', lw) => { if (r <= 0) return; c.beginPath(); c.arc(x, y, r, 0, TAU); ink(col, lw); };
  const shape = (pts, col = 'ink', lw, open) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); if (!open) c.closePath(); ink(col, lw); };
  const at = (x, y, s, a, o, fn) => { if (s <= 0 || o <= 0) return; c.save(); c.translate(x, y); if (a) c.rotate(a); if (s !== 1) c.scale(s, s); c.globalAlpha *= o; fn(); c.restore(); };
  const font = (size, w = 800) => { c.font = `${w} ${size}px Onest, system-ui, sans-serif`; c.letterSpacing = -.018 * size + 'px'; };
  const say = (str, x, y, size, col = 'ink', side = 'center', w = 800) => { font(size, w); c.textAlign = side; c.textBaseline = 'alphabetic'; c.fillStyle = K[col] || col; c.fillText(str, x, y + size * .355); };
  const wide = (str, size, w = 800) => { font(size, w); return c.measureText(str).width; };
  const lines = (str, size, max, w = 800) => { const L = ['']; for (const q of str.split(' ')) { const l = L[L.length - 1], n = l ? l + ' ' + q : q; if (l && wide(n, size, w) > max) L.push(q); else L[L.length - 1] = n; } return L; };
  const even = (str, size, max, w) => { let L = lines(str, size, max, w), m = max; while (L.length > 1) { const q = lines(str, size, m *= .95, w); if (q.length > L.length || q.some(l => wide(l, size, w) > max)) break; L = q; } return L; }; // no word left alone
  function trace(pts, p, col = 'ink', lw = 10) { // draws a line, part of the way. Gives back where the pen is
    let total = 0; const L = pts.map((q, i) => i ? total += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) : 0), end = total * clamp(p); c.beginPath(); c.moveTo(...pts[0]); let e = pts[0];
    for (let i = 1; i < pts.length; i++) { if (L[i] <= end) { c.lineTo(...pts[i]); e = pts[i]; } else { const u = (end - L[i - 1]) / (L[i] - L[i - 1] || 1); e = [mix(pts[i - 1][0], pts[i][0], u), mix(pts[i - 1][1], pts[i][1], u)]; c.lineTo(...e); break; } } if (end > 0) ink(col, lw); return e;
  }
  const curve = (fn, n = 80) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
  const play = (x, y, s, col) => { c.beginPath(); c.moveTo(x - s * .42, y - s * .56); c.lineTo(x + s * .62, y); c.lineTo(x - s * .42, y + s * .56); c.closePath(); c.lineJoin = 'round'; ink(col); ink(col, s * .2); };
  const heartPath = (x, y, s) => { c.beginPath(); c.moveTo(x, y + s * .82); c.bezierCurveTo(x - s * 1.5, y - s * .12, x - s * .82, y - s * 1.06, x, y - s * .38); c.bezierCurveTo(x + s * .82, y - s * 1.06, x + s * 1.5, y - s * .12, x, y + s * .82); c.closePath(); };
  const heart = (x, y, s, col, lw) => { heartPath(x, y, s); ink(col, lw); };
  const tick = (x, y, s, col, p = 1, lw = s * .3) => p > 0 && trace([[x - s * .62, y + s * .04], [x - s * .16, y + s * .48], [x + s * .66, y - s * .46]], p, col, lw);
  const cross = (x, y, s, col, p = 1, lw = s * .3) => { if (p <= 0) return; trace([[x - s * .48, y - s * .48], [x + s * .48, y + s * .48]], seg(p, 0, .5), col, lw); if (p > .5) trace([[x + s * .48, y - s * .48], [x - s * .48, y + s * .48]], seg(p, .5, .5), col, lw); };
  const cap = (x, y, s, col, on) => { shape([[x, y - s * .62], [x + s * 1.12, y - s * .1], [x, y + s * .42], [x - s * 1.12, y - s * .1]], col); c.beginPath(); c.moveTo(x - s * .62, y + s * .22); c.lineTo(x - s * .62, y + s * .6); c.quadraticCurveTo(x, y + s * 1.04, x + s * .62, y + s * .6); c.lineTo(x + s * .62, y + s * .22); c.lineTo(x, y + s * .52); c.closePath(); ink(col); trace([[x + s * .98, y - s * .06], [x + s * .98, y + s * .66]], 1, col, s * .11); }; // a graduation cap
  const bubble = (x, y, w, h, col, side = -1, r = 34) => { box(x, y, w, h, r, col); const e = x + side * (w / 2 - 62); shape([[e - 22, y + h / 2 - 4], [e + 22, y + h / 2 - 4], [e + side * 26, y + h / 2 + 34]], col); }; // something said
  const phone = (x, y, w, h) => { box(x, y, w, h, w * .19); box(x, y, w - 22, h - 22, w * .145, 'page'); box(x, y - h / 2 + 27, w * .26, 11, 6); };
  const bars = (x, y, w, n, col = 'quiet', h = 12, gap = 26) => { for (let i = 0; i < n; i++) { const q = i === n - 1 && n > 1 ? .6 : 1; box(x + w * q / 2, y + i * gap, w * q, h, 6, col); } }; // lines of writing
  const caret = (x, y, h, t, col) => { if (t >= 4 || t * 1.7 % 1 < .55) box(x, y, 6, h, 3, col); };
  const pill = (str, x, y, size, col, words, pad = 24) => { const w = wide(str, size) + pad * 2; box(x, y, w, size * 1.8, size, col); say(str, x, y, size, words); return w; };
  const flag = (x, y, h, col = 'accent') => { box(x, y - h / 2, 9, h, 4); shape([[x + 4, y - h], [x + 66, y - h + 25], [x + 4, y - h + 50]], col); };
  const pin = (x, y, s, col, hole) => { c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x - s * .28, y - s * .62, x - s * .74, y - s * .84, x - s * .74, y - s * 1.36); c.arc(x, y - s * 1.36, s * .74, Math.PI, TAU); c.bezierCurveTo(x + s * .74, y - s * .84, x + s * .28, y - s * .62, x, y); c.closePath(); ink(col); disc(x, y - s * 1.36, s * .29, hole); };
  function piece(x, y, w, right, col) { // one piece of a jigsaw. The left piece has the tab, the right piece has the space for it
    const a = w / 2, r = 26, k = 2.441; c.save(); c.translate(x, y); c.beginPath(); c.moveTo(-a + r, -a); c.lineTo(a - (right ? r : 6), -a); if (right) { c.arcTo(a, -a, a, a, r); c.arcTo(a, a, -a, a, r); } else { c.arcTo(a, -a, a, a, 6); c.lineTo(a, -21.9); c.arc(a + 26, 0, 34, -k, k); c.lineTo(a, a - 6); c.arcTo(a, a, -a, a, 6); }
    if (right) { c.lineTo(-a + 6, a); c.arcTo(-a, a, -a, -a, 6); c.lineTo(-a, 21.9); c.arc(-a + 26, 0, 36, k, -k, true); c.lineTo(-a, -a + 6); c.arcTo(-a, -a, a, -a, 6); } else { c.lineTo(-a + r, a); c.arcTo(-a, a, -a, -a, r); c.arcTo(-a, -a, a, -a, r); } c.closePath(); ink(col); c.restore();
  }
  const two = (gap, it) => { const w = 212; piece(-w / 2 - gap / 2, -20, w, false, 'ink'); piece(w / 2 + gap / 2, -20, w, true, 'accent'); play(-w / 2 - gap / 2 - 8, -52, 44, 'page'); cap(w / 2 + gap / 2 + 16, -58, 44, K.accent === '#ffffff' ? 'ink' : 'page'); say(it[0][0], -w / 2 - gap / 2, 42, 32, 'page'); say(it[1][0], w / 2 + gap / 2 + 14, 42, 32, K.accent === '#ffffff' ? 'ink' : 'page'); };
  const onAccent = () => K.accent === '#ffffff' ? 'ink' : 'page';

  /* ---- lists: every list on the site is set by these few lines ---- */
  function rows(t, it, mark) {
    const n = it.length, has = it.some(q => q[1]), x0 = -X + 2, tx = has ? x0 : x0 + 58, max = X - 4 - tx; let s = 35, T, h; const D = it.map(q => q[1] ? even(q[1], 25, max, 500) : []);
    const fit = () => { T = it.map(q => even(q[0], s, max)); h = it.map((q, k) => T[k].length * s * 1.17 + D[k].length * 33); return h.reduce((a, b) => a + b); }; let sum = fit(); if (T.some(q => q.length > 1)) { s = 30; sum = fit(); } while (sum + n * 14 > Y * 2 - 8 && s > 20) { s *= .96; sum = fit(); }
    const pad = Math.min(has ? 36 : 31, (Y * 2 - 8 - sum) / n), all = sum + pad * n; let y = -all / 2;
    it.forEach((q, k) => { const p = out(seg(t, .05 + k * .1, .45)), H = h[k] + pad; box(0, y, (X - 2) * 2, 2.4, 1, 'quiet'); c.save(); c.globalAlpha *= p; const dy = (1 - p) * 20, y0 = y + pad / 2 + dy; if (!has) mark ? mark(k, x0 + 17, y0 + s * .585, s) : say(String(k + 1), x0, y0 + s * .585, s, 'accent', 'left'); T[k].forEach((l, i) => say(l, tx, y0 + s * (.585 + i * 1.17), s, 'ink', 'left')); D[k].forEach((l, i) => say(l, tx, y0 + T[k].length * s * 1.17 + 33 * (i + .56), 25, 'ink', 'left', 500)); c.restore(); y += H; }); box(0, y, (X - 2) * 2, 2.4, 1, 'quiet');
  }
  const beats = (n, from, gap, name) => Array.from({ length: n }, (_, k) => [from + k * gap, name, k]);

  const A = {
    /* ==== lists and numbers ==== */
    list: it => ({ T: .6 + it.length * .1, cues: beats(it.length, .08, .1, 'tick'), draw: t => rows(t, it) }),
    checklist: it => ({ T: 2, cues: [...beats(it.length, .08, .1, 'tick'), [1.05, 'pencil']], draw: t => rows(t, it, (k, x, y, s) => { box(x, y, 34, 34, 9, k ? 'ink' : 'accent', 5); if (!k) { const p = seg(t, 1.05, .3); if (p > 0) { box(x, y, 34, 34, 9, 'accent'); tick(x, y, 17, onAccent(), p, 6); } } }) }),
    facts: it => ({ // real counts, big
      T: 1.9, cues: beats(it.length, .2, .35, 'bar'), draw(t) { const n = it.length, h = Math.min(150, Y * 2 / n); it.forEach((q, k) => { const [, m, rest] = /^(\d+)\s+(.*)$/.exec(q[0]), y = (k - (n - 1) / 2) * h, p = seg(t, .15 + k * .35, .7); box(0, y - h / 2, (X - 2) * 2, 2.4, 1, 'quiet'); say(String(Math.round(m * out(p))), -X + 2, y, 92, 'accent', 'left'); say(rest, -X + 150, y, 32, 'ink', 'left'); }); box(0, n * h / 2, (X - 2) * 2, 2.4, 1, 'quiet'); }
    }),
    bars: (it, d) => { // two real numbers, drawn to scale: the second column starts from the first, then moves to where it ended
      const a = +d.a, b = +d.b, m = Math.max(a, b), full = 330, ha = Math.max(4, full * a / m), hb = Math.max(4, full * b / m), base = 190; return { T: 1.7, cues: [[.3, b >= a ? 'rise' : 'fall']], draw(t) { const p = io(seg(t, .3, 1)), h = mix(ha, hb, p); box(-122, base - ha / 2, 190, ha, 0, 'quiet'); box(122, base - h / 2, 190, h, 0, 'accent'); box(0, base, 470, 5, 2); say(d.ta, -122, base - ha - 36, 50); say(p < 1 ? Math.round(mix(a, b, p)).toLocaleString('en') : d.tb, 122, base - h - 36, 50); say(d.la, -122, base + 32, 27, 'ink', 'center', 600); say(d.lb, 122, base + 32, 27, 'ink', 'center', 600); } };
    },

    /* ==== About me ==== */
    pass: () => ({ // Hi, I'm Vaniessa: the pass around an intern's neck
      high: 452, T: 3.4, cues: [[.02, 'clip'], [.7, 'clip', 1], [1.38, 'clip', 2]], draw(t) {
        at(0, Math.max(-Y + 8, -222), 1, .15 * Math.exp(-1.35 * t) * Math.cos(t * 4.6), 1, () => { c.beginPath(); c.moveTo(-7, 92); c.bezierCurveTo(-92, 46, -76, 0, 0, 0); c.bezierCurveTo(76, 0, 92, 46, 7, 92); ink('accent', 15); box(0, 98, 36, 34, 8); box(0, 276, 344, 330, 30); box(0, 135, 62, 13, 7, 'page'); say('Tupai AI', -144, 184, 30, 'accent', 'left'); say('Vaniessa', -146, 238, 62, 'page', 'left'); ['Social Media and', 'Digital Marketing', 'Intern'].forEach((l, i) => say(l, -144, 294 + i * 33, 29, 'page', 'left', 600)); say('Aug 2026 to Mar 2027', -144, 407, 26, 'accent', 'left'); });
      }
    }),
    attention: () => ({ // getting people's attention: a post, and everything that jumps out of it
      T: 2.6, cues: [[.25, 'pop', 0], [.6, 'pop', 1], [.95, 'pop', 2], [1.3, 'pop', 3]], draw(t) {
        phone(0, 0, 228, 462); box(0, -52, 178, 224, 20, 'accent'); play(0, -52, 46, onAccent()); heart(-68, 92, 17, 'ink'); bars(-88, 132, 176, 2, 'quiet', 13, 28);
        [[172, -132, 1], [-176, -64, 0], [180, 22, 0], [-170, 104, 1]].forEach(([x, y, h], k) => at(x, y, pop(t, .25 + k * .35), swing(t, .25 + k * .35, .16), 1, () => { box(0, 0, 118, 92, 32, 'ink'); if (h) heart(0, 2, 27, 'accent'); else { bars(-32, -12, 64, 2, 'page', 11, 25); } shape([[x > 0 ? -40 : 14, 40], [x > 0 ? -14 : 40, 40], [x > 0 ? -46 : 46, 64]], 'ink'); }));
      }
    }),
    apart: it => ({ high: 270, T: 1.5, cues: [[.25, 'slide']], draw: t => two(mix(118, 78, back(seg(t, .25, .8))), it) }), // two interests, not joined yet
    join: it => ({ // the same two pieces, and the place where they fit
      high: 400, T: 1.9, cues: [[.15, 'slide'], [.72, 'snap'], [1.05, 'pop', 2]], draw(t) { const s = 1 + swing(t, .72, .035, 22, 7); at(0, 0, s, 0, 1, () => two(78 * (1 - Math.pow(seg(t, .15, .57), 3)), it)); at(0, 158, pop(t, 1.05), 0, 1, () => pill('Tupai AI', 0, 0, 36, 'ink', 'page', 34)); }
    }),
    halves: () => ({ // making it is one half. Finding out if it works is the other
      high: 392, T: 1.9, cues: beats(4, .45, .17, 'bar'), draw(t) {
        c.save(); round(0, 0, 508, 380, 44); c.clip(); box(-127, 0, 254, 380, 0); [70, 120, 96, 168].forEach((h, k) => { const p = pop(t, .45 + k * .17, .5); box(40 + k * 58, 66 - h * p / 2, 40, h * p, 0, 'accent'); }); c.restore(); box(0, 0, 508, 380, 44, 'ink', 7); play(-133, -22, 62, 'page'); say('Make it', -127, 128, 33, 'page'); say('See if it works', 127, 128, 31);
      }
    }),
    cycle: it => { // steps that go round and start again
      const n = it.length, step = .3; return { T: .5 + n * step + .3, cues: beats(n, .3, step, 'step'), draw(t) {
        const big = n > 5 ? 26 : 31, W = Math.max(...it.map(q => wide(q[0], big))) + big * 1.5, rx = Math.min(X - W / 2 - 4, 330), ry = Math.min(Y - big - 8, rx * 1.12), on = clamp(Math.floor((t - .3) / step), -1, n - 1); c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, TAU); ink('quiet', 7);
        for (let k = 0; k < n; k++) { const a = (k + .5) / n * TAU - Math.PI / 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry; at(x, y, 1, Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx), 1, () => shape([[-9, -14], [13, 0], [-9, 14]], k < on ? 'accent' : 'ink')); }
        it.forEach((q, k) => { const a = k / n * TAU - Math.PI / 2, me = k === on; at(Math.cos(a) * rx, Math.sin(a) * ry, me ? 1 + .1 * Math.exp(-(t - .3 - k * step) * 6) : 1, 0, 1, () => { const w = wide(q[0], big) + big * 1.5; box(0, 0, w + 14, big * 1.9 + 14, big + 6, 'page'); box(0, 0, w, big * 1.9, big, me ? 'accent' : 'ink'); say(q[0], 0, 0, big, me ? onAccent() : 'page'); }); });
      } };
    },
    teachers: () => ({ // a video, a post, an app
      T: 2.4, cues: [[.2, 'play'], [.85, 'pop', 1], [1.4, 'pop', 3]], draw(t) {
        const on = t < .2 ? -1 : t < .85 ? 0 : t < 1.4 ? 1 : 2, col = k => on === k ? 'accent' : 'ink', txt = k => on === k ? onAccent() : 'page', hit = (k, a) => 1 + .05 * Math.exp(-Math.max(0, t - a) * 5) * (t > a ? 1 : 0);
        at(0, -112, hit(0, .2), 0, 1, () => { box(0, 0, 508, 236, 34, col(0)); play(0, -14, 52, txt(0)); box(0, 84, 444, 11, 6, on === 0 ? 'ink' : 'quiet'); box(-222 + 222 * out(seg(t, .2, 1.9)), 84, 444 * out(seg(t, .2, 1.9)), 11, 6, on === 0 ? 'page' : 'accent'); say('Video', -222, -84, 30, txt(0), 'left'); });
        at(-130, 128, hit(1, .85), 0, 1, () => { box(0, 0, 248, 212, 34, col(1)); say('Post', -96, -68, 30, txt(1), 'left'); heart(-72, 22, 27, txt(1)); bars(-24, 10, 118, 2, txt(1), 12, 26); }); at(130, 128, hit(2, 1.4), 0, 1, () => { box(0, 0, 248, 212, 34, col(2)); say('App', -96, -68, 30, txt(2), 'left'); [[-1, '+'], [0, '×'], [1, '=']].forEach(([i, q]) => { box(i * 66, 26, 56, 56, 16, txt(2)); say(q, i * 66, 25, 36, col(2)); }); });
      }
    }),
    untangle: () => { // something tangled becomes a straight line
      const n = 520, P = curve(a => { const w = Math.pow(io(seg(a, .5, .3)), 1.2), r = 1 - .25 * seg(a, .3, .4); return [mix(-122 + 124 * r * Math.sin(a * 47 + .4), -100 + (a - .6) / .4 * 300, w), mix(166 * r * Math.cos(a * 35.5) * Math.cos(a * 6), 0, w)]; }, n), k = Math.round(n * .74); return { high: 376, T: 2.2, cues: [[0, 'scribble'], [1.72, 'ding']], draw(t) { const p = mix(.3, 1, io(seg(t, 0, 1.75))); c.lineJoin = c.lineCap = 'round'; const e = trace(P, p, 'ink', 12); if (p > .8) trace(P.slice(k), seg(p, .83, .17), 'accent', 12); if (p >= .995) { const q = pop(t, 1.72); shape([[e[0] + 48 * q, 0], [e[0] - 6, -32 * q], [e[0] - 6, 32 * q]], 'accent'); } } };
    },
    nameplate: () => ({ // the sign on a president's desk, two years running
      high: 364, T: 1.9, cues: [[.45, 'stamp'], [.95, 'stamp', 1]], draw(t) {
        [[-129, .45, 'Year 1'], [129, .95, 'Year 2']].forEach(([x, a, l]) => { const on = t >= a; at(x, -128, on ? 1 + .12 * Math.exp(-(t - a) * 8) : 1, 0, 1, () => { box(0, 0, 238, 92, 46, on ? 'accent' : 'quiet'); say(l, -30, 0, 34, on ? onAccent() : 'ink'); tick(72, 0, 25, onAccent(), seg(t, a, .22), 9); }); });
        shape([[-222, 118], [222, 118], [256, 168], [-256, 168]], 'accent'); box(0, 40, 508, 176, 22); say('President', 0, 20, 78, 'page'); say('Media Technology Association, UUM', 0, 88, 25.5, 'page', 'center', 600);
      }
    }),
    signpost: () => ({ // which way?
      T: 2.6, cues: [[.15, 'knock', 0], [.5, 'knock', 1], [.85, 'knock', 2]], draw(t) { box(0, 22, 24, 436, 8); const sign = (y, d, a, str, col) => at(d * 14, y, 1, swing(t, a, .11 * d, 11, 2.6), 1, () => { const l = 196; c.lineJoin = 'round'; shape([[-l * d, -44], [(l - 22) * d, -44], [(l + 34) * d, 0], [(l - 22) * d, 44], [-l * d, 44]], col); say(str, 6 * d, 0, 38, col === 'accent' ? onAccent() : 'page'); }); sign(-168, 1, .15, 'This way?'); sign(-62, -1, .5, 'Or this way?', 'accent'); sign(44, 1, .85, 'Maybe here?'); }
    }),
    dream: () => ({ // too big to put into words, and too big for the page
      wide: true, T: 5, cues: [[.05, 'grow'], ...beats(9, .75, .1, 'key')], draw(t) { const s = mix(.34, 1, out(seg(t, .05, .8))), str = 'I want to'.slice(0, Math.floor(seg(t, .75, .9) * 9.01)), tx = -X + 96; at(-X + 60, Y - 6, s, 0, 1, () => { c.translate(X - 60, 6 - Y); round(X * .62, -34, X * 3.2, Y * 2 - 74, 84); ink('accent'); shape([[-X + 56, Y - 130], [-X + 176, Y - 92], [-X + 34, Y - 6]], 'accent'); }); if (t > .7) { const size = Math.min(92, (X * 2 - 170) / 4.6); say(str, tx, -44, size, onAccent(), 'left'); caret(tx + wide(str, size) + 16, -44, size * 1.05, t, onAccent()); } }
    }),
    sprout: () => ({ // still growing
      T: 2.6, cues: beats(4, .55, .32, 'leaf'), draw(t) {
        const g = out(seg(t, .1, 1.5)), top = mix(120, -176, g), bend = q => Math.sin(q * 2.6) * 14; box(0, 214, 420, 11, 6); c.lineCap = 'round'; trace(curve(q => [bend(q), mix(212, top, q)], 30), 1, 'ink', 14);
        const leaf = (y, d, a, s, col) => { const q = (212 - y) / (212 - top); if (q > 1) return; at(bend(q), y, pop(t, a, .6) * s, d * (-.42), 1, () => { c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(d * 46, -66, d * 118, -62, d * 150, -20); c.bezierCurveTo(d * 112, 34, d * 44, 36, 0, 0); ink(col); }); }; leaf(116, 1, .5, 1.12, 'ink'); leaf(74, -1, .72, 1.05, 'ink'); leaf(-4, 1, 1.04, .9, 'ink'); leaf(-50, -1, 1.2, .8, 'ink'); if (g > .9) { leaf(top + 6, 1, 1.36, .62, 'accent'); leaf(top + 6, -1, 1.36, .62, 'accent'); }
      }
    }),

    /* ==== My internship ==== */
    map: () => ({ // where did I end up?
      high: 460, T: 2, cues: [[.5, 'drop'], [.85, 'drop', 1], [1.15, 'pop', 2]], draw(t) {
        c.save(); round(0, 14, 500, 424, 44); ink('ink'); c.clip(); c.lineCap = 'butt'; c.globalAlpha *= .94; [[[-270, -86], [270, -30]], [[-270, 122], [270, 168]], [[-140, -240], [-176, 260]], [[96, -240], [150, 260]], [[-20, -60], [10, 150]]].forEach((l, i) => shape(l, 'page', i > 3 ? 9 : 17, true)); c.restore();
        const y = mix(-330, 60, drop(seg(t, .15, .95))), s = seg(t, .3, .6); c.save(); c.globalAlpha *= .35 * s; c.beginPath(); c.ellipse(-34, 62, 46 * s, 12 * s, 0, 0, TAU); ink(K.ink === '#ffffff' ? '#888' : '#000'); c.restore(); at(0, 0, 1, 0, seg(t, .15, .14), () => pin(-34, y, 98, 'accent', onAccent())); at(146, -68, pop(t, 1.15), 0, 1, () => pill('Tupai AI', 0, 0, 34, 'page', 'ink'));
      }
    }),
    search: () => { // what do I actually do here?
      const q = 'what does an intern do?', o = ['make videos', 'write captions', 'read the numbers', 'all of the above']; return { T: 4.6, cues: [...beats(12, .15, .085, 'key'), [1.5, 'tick', 0], [1.7, 'tick', 1], [1.9, 'tick', 2], [2.35, 'pop', 3]], draw(t) {
        const str = q.slice(0, Math.floor(seg(t, .12, 1.1) * (q.length + .01))), p = out(seg(t, 1.3, .4)); box(0, 0, 508, 470, 42, 'ink', 7); c.lineCap = 'round'; disc(-208, -180, 17, 'accent', 7); trace([[-195, -167], [-182, -154]], 1, 'accent', 8); say(str, -160, -174, 33, 'ink', 'left'); if (t < 1.4 || t > 2.8) caret(-152 + wide(str, 33), -174, 42, t, 'accent'); box(0, -112, 508, 5, 0, 'ink');
        o.forEach((l, k) => { const a = k < 3 ? 1.5 + k * .2 : 2.35, u = out(seg(t, a, .3)), y = -56 + k * 79; c.save(); c.globalAlpha *= u; if (k === 3) { const w = pop(t, a, .5); box(0, y + 6, 456 * Math.min(1.02, w), 74, 24, 'accent'); } say(l, -200, y + (1 - u) * 14 + (k === 3 ? 5 : 0), 34, k === 3 ? onAccent() : 'ink', 'left', k === 3 ? 800 : 600); c.restore(); });
      } };
    },
    tries: () => ({ // two that didn't work, and the one that did
      high: 452, T: 2.2, cues: [[.35, 'no'], [.85, 'no', 1], [1.4, 'yes']], draw(t) { [0, 1, 2].forEach(k => { const a = [.35, .85, 1.4][k], ok = k === 2, on = t >= a, h = 256 + k * 62; at((k - 1) * 175, 222 - h / 2 - (on && ok ? 0 : 0), on ? 1 + .06 * Math.exp(-(t - a) * 8) : 1, on && !ok ? swing(t, a, .035, 30, 7) : 0, 1, () => { box(0, 0, 158, h, 26, on && ok ? 'accent' : 'ink'); const y = -h / 2 + 78; if (ok) tick(0, y, 44, onAccent(), seg(t, a, .3), 15); else cross(0, y, 44, 'page', seg(t, a, .3), 15); say('Try ' + (k + 1), 0, h / 2 - 42, 34, on && ok ? onAccent() : 'page'); }); }); }
    }),
    days: it => ({ // two days in the office, three at home
      high: 330, T: 1.8, cues: beats(it.length, .15, .17, 'tok'), draw(t) { const n = it.length, w = Math.min(X * 2 - 8, 640) / n; it.forEach((q, k) => { const x = (k - (n - 1) / 2) * w, office = /office/i.test(q[1]), p = pop(t, .15 + k * .17, .5); at(x, 52, 1, 0, 1, () => { c.save(); c.translate(0, 20); c.scale(1, p); if (office) { box(0, -92, 80, 184, 8); for (let r = 0; r < 4; r++) for (const e of [-1, 1]) box(e * 17, -156 + r * 34, 17, 19, 3, 'page'); box(0, -13, 20, 26, 3, 'page'); } else { shape([[-46, -60], [0, -106], [46, -60]], 'accent'); c.lineJoin = 'round'; shape([[-46, -60], [0, -106], [46, -60]], 'accent', 8); box(0, -32, 74, 64, 6, 'accent'); box(0, -20, 21, 40, 4, onAccent()); } c.restore(); box(0, 24, w - 10, 7, 3); say(q[0], 0, 62, 33); say(q[1], 0, 100, 25, 'ink', 'center', 600); }); }); }
    }),
    planner: () => { // no two weeks are the same shape
      const N = ['Filming', 'Planning', 'Writing', 'Numbers'], S = [[.64, .66, .5], [.36, .4, .62], [.5, .5, .5]]; return { T: 3, cues: [[.7, 'slide'], [1.6, 'slide', 1]], draw(t) {
        const a = io(seg(t, .7, .5)), b = io(seg(t, 1.6, .5)), v = [0, 1, 2].map(i => mix(mix(S[0][i], S[1][i], a), S[2][i], b)), w = 508, h = 372, g = 10, x0 = -w / 2, y0 = -132, title = b > .5 ? 'The week after' : a > .5 ? 'Next week' : 'This week'; say(title, x0, -196, 42, 'ink', 'left');
        const cell = (x, y, cw, ch, k) => { box(x + cw / 2, y + ch / 2, cw - g, ch - g, 24, k === (b > .5 ? 2 : a > .5 ? 3 : 0) ? 'accent' : 'ink'); say(N[k], x + 24, y + 44, 30, k === (b > .5 ? 2 : a > .5 ? 3 : 0) ? onAccent() : 'page', 'left'); }; const X1 = w * v[0], Yl = h * v[1], Yr = h * v[2]; cell(x0 - g / 2, y0, X1 + g / 2, Yl, 0); cell(x0 - g / 2, y0 + Yl, X1 + g / 2, h - Yl, 1); cell(x0 + X1, y0, w - X1 + g / 2, Yr, 2); cell(x0 + X1, y0 + Yr, w - X1 + g / 2, h - Yr, 3);
      } };
    },
    weeks: (it, d) => { // a calendar of the whole internship. data-done says how many weeks are written
      const done = +d.done, all = 32, s = .055; return { T: .5 + done * s + .5, cues: beats(done, .2, s, 'day'), draw(t) { const w = X * 2 / 8, h = Math.min(w * 1.18, Y * 2 / 4); for (let k = 0; k < all; k++) { const x = (k % 8 - 3.5) * w, y = (Math.floor(k / 8) - 1.5) * h, on = k < done && t >= .2 + k * s, last = k === done - 1; at(x, y, on ? 1 + .22 * Math.exp(-(t - .2 - k * s) * 10) : 1, 0, 1, () => { if (on) box(0, 0, w - 9, h - 9, 13, last ? 'accent' : 'ink'); else box(0, 0, w - 13, h - 13, 11, 'quiet', 4); say(String(k + 1), 0, 0, 26, on ? (last ? onAccent() : 'page') : 'ink', 'center', on ? 800 : 500); }); } } };
    },
    loading: () => ({ // not finished in seven months
      high: 330, T: 3, cues: beats(7, .2, .22, 'load'), draw(t) { const S = [.1, .22, .31, .42, .5, .57, .62], k = clamp(Math.floor((t - .2) / .22), -1, 6), a = k < 0 ? .04 : S[k], b = k > 0 ? S[k - 1] : .04, p = k < 0 ? .04 : mix(b, a, out(seg(t, .2 + k * .22, .2))); say('Character', -254, -128, 58, 'ink', 'left'); say('development', -254, -66, 58, 'ink', 'left'); box(0, 40, 508, 92, 46, 'ink', 7); c.save(); round(0, 40, 478, 62, 31); c.clip(); box(-239 + 239 * p, 40, 478 * p, 62, 31, 'accent'); c.restore(); say('Still loading' + '...'.slice(0, t >= 3 ? 3 : 1 + Math.floor(t * 2.6) % 3), -254, 138, 34, 'ink', 'left', 600); }
    }),
    magnifier: () => ({ // look closer: why?
      T: 2.1, cues: [[.15, 'slide'], [1, 'ding']], draw(t) { box(-52, -6, 372, 452, 34); play(-52, -142, 40, 'page'); bars(-202, -54, 300, 7, 'quiet', 15, 38); const p = io(seg(t, .15, .85)), x = mix(-90, 72, p), y = mix(-110, 24, p); c.lineCap = 'round'; trace([[x + 92, y + 92], [x + 162, y + 162]], 1, 'accent', 40); disc(x, y, 138, 'accent'); disc(x, y, 112, 'page'); at(x, y, pop(t, 1), 0, 1, () => say('Why?', -2, 0, 66)); }
    }),
    door: () => ({ // only the beginning
      T: 2, cues: [[.12, 'door']], draw(t) { const p = io(seg(t, .2, 1.2)), w = 232, h = 400, y = 4; box(0, y, w + 40, h + 26, 14); box(0, y + 10, w, h, 0, 'accent'); c.save(); c.beginPath(); c.rect(-w / 2, y + 10 - h / 2, w * p + 1, h); c.clip(); c.restore(); shape([[-w / 2, y + 10 + h / 2], [w / 2, y + 10 + h / 2], [w / 2 + 118 * p, 236], [-w / 2 - 70 * p, 236]], 'accent'); const e = w * (1 - .74 * p), k = 30 * p; shape([[-w / 2, y + 10 - h / 2], [-w / 2 + e, y + 10 - h / 2 + k], [-w / 2 + e, y + 10 + h / 2 + k * .4], [-w / 2, y + 10 + h / 2]], 'ink'); shape([[-w / 2, y + 10 - h / 2], [-w / 2 + e, y + 10 - h / 2 + k], [-w / 2 + e, y + 10 + h / 2 + k * .4], [-w / 2, y + 10 + h / 2]], 'page', 5); disc(-w / 2 + e - 24 * (1 - p * .6), y + 24, 11 - 3 * p, 'accent'); }
    }),

    /* ==== About Tupai ==== */
    apps: it => ({ // two apps, side by side
      T: 1.9, cues: [[.25, 'pop', 0], [.6, 'pop', 2], [.95, 'bar', 0], [1.08, 'bar', 1], [1.21, 'bar', 2]], draw(t) {
        [-1, 1].forEach((e, i) => { const x = e * 132, q = it[i]; phone(x, -78, 196, 318); say(q[0], x, 114, 34); lines(q[1], 27, 250, 500).forEach((l, k) => say(l, x, 156 + k * 34, 27, 'ink', 'center', 500)); });
        box(-132, -130, 148, 74, 20, 'ink'); say('2x + 3 = 11', -132, -131, 25, 'page'); at(-122, -36, pop(t, .25), 0, 1, () => bubble(0, 0, 118, 62, 'accent', 1, 24)); at(-122, -36, pop(t, .6), 0, 1, () => say('x = 4', 0, 0, 27, onAccent())); [46, 74, 104].forEach((h, k) => { const p = pop(t, .95 + k * .13, .5); box(132 + (k - 1) * 46, 24 - h * p / 2, 32, h * p, 6, k === 2 ? 'accent' : 'ink'); }); bars(68, -150, 128, 2, 'quiet', 13, 28);
      }
    }),
    routes: () => { // three people, three different ways, the same flag
      const S = [[-216, -158], [-216, 34], [-216, 200]], E = [166, 74], L = [curve(q => [mix(-216, 166, q), mix(-158, 74, q) + Math.sin(q * TAU * 2) * 44 * Math.sin(q * Math.PI)]), curve(q => [mix(-216, 166, io(q)), mix(34, 74, q)]), [[-216, 200], [-100, 200], [-100, 146], [10, 146], [10, 200], [166, 200], [166, 74]]]; return { T: 2.4, cues: [[.2, 'path', 0], [.55, 'path', 1], [.9, 'path', 2], [1.95, 'yes']], draw(t) { c.lineCap = c.lineJoin = 'round'; L.forEach(l => trace(l, 1, 'quiet', 12)); L.forEach((l, k) => { const e = trace(l, io(seg(t, .2 + k * .35, 1.05)), k === 1 ? 'accent' : 'ink', 12); }); S.forEach(([x, y], k) => { disc(x, y, 30, k === 1 ? 'accent' : 'ink'); say(String(k + 1), x, y, 32, k === 1 ? onAccent() : 'page'); }); at(E[0], E[1], 1 + .16 * swing(t, 1.95, 1, 14, 6), 0, 1, () => { flag(0, 0, 236); disc(0, 0, 32); disc(0, 0, 13, 'accent'); }); } };
    },
    exercise: () => ({ // stuck on a Maths question
      T: 5.4, cues: [[.25, 'pencil'], [.95, 'strike'], [1.4, 'pencil', 1], [2.1, 'strike', 1]], draw(t) {
        box(0, 0, 470, 472, 30); for (let k = 0; k < 7; k++) { box(-196, -186 + k * 62, 20, 20, 10, 'page'); } box(-150, 0, 4, 472, 0, 'accent'); say('2x + 5 = 17', -122, -150, 54, 'page', 'left');
        [['x = 11', -40, .25, .95], ['x = 7', 46, 1.4, 2.1]].forEach(([s, y, a, b]) => { const n = Math.floor(seg(t, a, .4) * (s.length + .01)), done = t > b; c.save(); c.globalAlpha *= done ? .5 : 1; say(s.slice(0, n), -122, y, 50, 'page', 'left', 600); c.restore(); if (done) trace([[-130, y + 6], [-130 + wide(s, 50, 600) + 18, y - 8]], seg(t, b, .18), 'accent', 8); }); if (t > 2.4) { say('x =', -122, 134, 54, 'page', 'left'); caret(-20, 134, 60, t, 'accent'); }
      }
    }),
    chat: () => ({ // a parent asking, and not finding out very much
      high: 452, T: 4.2, cues: [[.2, 'sent'], [1.15, 'got'], [2.1, 'sent', 1]], draw(t) { const b = (a, y, str, mine) => { const w = wide(str, 38) + 64; at(mine ? 246 : -246, y + 40, pop(t, a, .4), 0, 1, () => { box((mine ? -1 : 1) * w / 2, -40, w, 92, 34, mine ? 'ink' : 'accent'); shape(mine ? [[-52, 4], [-16, 0], [2, 30]] : [[52, 4], [16, 0], [-2, 30]], mine ? 'ink' : 'accent'); say(str, (mine ? -1 : 1) * w / 2, -41, 38, mine ? 'page' : onAccent()); }); }; b(.2, -156, 'How was Maths?', 1); b(1.15, -22, 'fine', 0); b(2.1, 112, 'Just fine?', 1); if (t > 2.9) say('typing' + '...'.slice(0, t >= 4.2 ? 3 : 1 + Math.floor(t * 2.6) % 3), -240, 206, 29, 'ink', 'left', 600); }
    }),
    voices: () => ({ // two people who need different things from the same app
      high: 430, T: 2.2, cues: [[.2, 'got'], [.75, 'sent'], [1.35, 'snap']], draw(t) { at(-240, -92, pop(t, .2), 0, 1, () => { bubble(178, -64, 356, 104, 'accent', -1); say('Can you help me?', 178, -65, 36, onAccent()); }); at(240, 62, pop(t, .75), 0, 1, () => { bubble(-190, -64, 380, 104, 'ink', 1); say('Are they doing okay?', -190, -65, 34, 'page'); }); say('Student', -96, -80, 28, 'ink', 'left', 600); say('Parent', 88, 74, 28, 'ink', 'right', 600); const p = io(seg(t, 1.1, .5)); c.lineCap = 'round'; trace([[-244, 170], [244, 170]], p, 'quiet', 12); if (p > 0) at(0, 170, pop(t, 1.35), 0, 1, () => { box(0, 0, 262, 74, 37, 'page'); pill('Same journey', 0, 0, 33, 'accent', onAccent(), 26); }); }
    }),
    tools: () => ({ // a pencil, a ruler, a calculator, and AI
      T: 1.9, cues: beats(4, .225, .26, 'tok'), draw(t) {
        const f = k => mix(-430, 0, drop(seg(t, k * .26, .62))), base = 190; at(-218, f(0), 1, 0, seg(t, 0, .12), () => { box(0, base - 150, 58, 300, 4); shape([[-29, base - 296], [29, base - 296], [0, base - 372]], 'quiet'); shape([[-10, base - 346], [10, base - 346], [0, base - 372]], 'ink'); box(0, base - 16, 58, 32, 6, 'accent'); }); at(-118, f(1), 1, 0, seg(t, 0.26, .12), () => { box(0, base - 190, 92, 380, 10); for (let k = 0; k < 12; k++) box(-46 + (k % 2 ? 13 : 20), base - 360 + k * 30, k % 2 ? 26 : 40, 6, 0, 'page'); }); at(28, f(2), 1, 0, seg(t, 0.52, .12), () => { box(0, base - 130, 164, 260, 24); box(0, base - 212, 124, 54, 10, 'page'); say('123', 50, base - 212, 34, 'ink', 'right'); for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) box((q - 1) * 44, base - 146 + r * 44, 32, 32, 8, q === 2 && r === 2 ? 'accent' : 'page'); }); at(186, f(3), 1, 0, seg(t, 0.78, .12), () => { box(0, base - 72, 140, 144, 34, 'accent'); say('AI', 0, base - 73, 66, onAccent()); }); box(0, base + 8, 510, 11, 5);
      }
    }),
    storybook: () => ({ // a product, and the story around it
      high: 470, T: 2, cues: [[.1, 'page'], [.85, 'pop', 2]], draw(t) { const p = out(seg(t, .1, .8)), w = 244, sd = e => { c.beginPath(); c.moveTo(0, 26); c.bezierCurveTo(e * 60 * p, -14, e * 180 * p, -16, e * w * p, 8); c.lineTo(e * w * p, 206); c.bezierCurveTo(e * 180 * p, 180, e * 60 * p, 182, 0, 222); c.closePath(); ink('ink'); }; sd(-1); sd(1); shape([[0, 28], [0, 220]], 'page', 5, true); if (p > .6) { c.save(); c.globalAlpha *= seg(p, .6, .4); for (let k = 0; k < 4; k++) { box(-128, 58 + k * 32, k === 3 ? 110 : 168, 11, 5, 'page'); box(128, 58 + k * 32, k === 3 ? 110 : 168, 11, 5, 'page'); } c.restore(); } at(0, mix(40, -110, out(seg(t, .8, .7))), pop(t, .8, .6), swing(t, 1, .08, 8, 3), 1, () => { phone(0, 0, 138, 236); play(0, 6, 36, 'accent'); }); }
    }),
    middle: it => ({ // me, in between
      high: 412, T: 1.9, cues: [[.1, 'path', 0], [.4, 'path', 1], [.7, 'path', 2], [1.15, 'snap']], draw(t) { const V = [[-140, 150], [140, 150], [0, -168]]; c.lineCap = 'round'; V.forEach((v, k) => trace([v, V[(k + 1) % 3]], io(seg(t, .1 + k * .3, .45)), 'quiet', 12)); [[-134, 150], [136, 150], [0, -168]].forEach(([x, y], k) => pill(it[k][0], x, y, 32, 'ink', 'page', 20)); at(0, 18, pop(t, 1.15), 0, 1, () => { box(0, 0, 176, 116, 58, 'page'); pill('Me', 0, 0, 52, 'accent', onAccent(), 38); }); }
    }),
    camera: () => ({ // behind the camera
      high: 404, T: 3, cues: [[.45, 'shutter'], [1.35, 'shutter', 1]], draw(t) {
        const f = Math.max(Math.exp(-Math.max(0, t - .45) * 7) * (t > .45), Math.exp(-Math.max(0, t - 1.35) * 7) * (t > 1.35)), iris = 1 - .82 * Math.max(...[.45, 1.35].map(a => { const u = seg(t, a - .07, .26); return Math.sin(u * Math.PI); })); at(0, 6, 1 - f * .02, 0, 1, () => { box(0, -152, 176, 90, 22); box(0, 18, 508, 328, 48); disc(0, 22, 132, 'page'); disc(0, 22, 112, 'ink'); disc(0, 22, 82 * iris, 'accent'); disc(-24, -6, 17 * iris, onAccent()); box(-186, -96, 78, 42, 14, f > .06 ? 'accent' : 'page'); if (t >= 3 || t * 1.2 % 1 < .6) box(178, -96, 30, 30, 9, 'accent'); }); if (f > .02) { c.save(); c.globalAlpha *= f; for (let k = 0; k < 7; k++) { const a = Math.PI + k / 6 * Math.PI; trace([[-186 + Math.cos(a) * 62, -84 + Math.sin(a) * 62], [-186 + Math.cos(a) * 104, -84 + Math.sin(a) * 104]].map(p => [clamp(p[0], -X + 4, X), clamp(p[1], -Y + 4, Y)]), 1, 'accent', 8); } c.restore(); }
      }
    }),
    megaphone: () => ({ // getting attention
      high: 400, T: 2.1, cues: beats(3, .2, .42, 'call'), draw(t) { const k = clamp(Math.floor((t - .2) / .42), 0, 2), q = t > .2 ? Math.exp(-(t - .2 - k * .42) * 7) : 0; at(-46, 10, 1 + q * .045, -.2, 1, () => { c.lineJoin = 'round'; shape([[-190, -50], [-60, -58], [118, -160], [118, 160], [-60, 58], [-190, 50]], 'ink'); shape([[-190, -50], [-60, -58], [118, -160], [118, 160], [-60, 58], [-190, 50]], 'ink', 22); shape([[-128, 62], [-56, 66], [-34, 168], [-98, 168]], 'ink'); box(124, 0, 26, 360, 13, 'accent'); box(-198, 0, 26, 130, 12, 'accent'); }); c.lineCap = 'round'; [0, 1, 2].forEach(i => { const p = seg(t, .2 + i * .42, .3); if (p > 0) { c.save(); c.globalAlpha *= p; c.beginPath(); c.arc(28, -8, 116 + i * 38, -.2 - .4 * out(p), -.2 + .4 * out(p)); ink('accent', 14); c.restore(); } }); }
    }),
    heart: () => ({ // a reason to care
      high: 424, T: 2.6, cues: [[.1, 'fill'], [1.15, 'beat'], [1.75, 'beat', 1]], draw(t) { const p = io(seg(t, .1, 1)), b = .055 * (Math.max(0, Math.sin(seg(t, 1.15, .32) * Math.PI)) + Math.max(0, Math.sin(seg(t, 1.75, .32) * Math.PI))); at(0, 14, 1 + b, 0, 1, () => { c.save(); heartPath(0, 0, 226); c.clip(); c.fillStyle = K.accent; const y = mix(200, -210, p); c.beginPath(); c.moveTo(-260, 260); for (let x = -260; x <= 260; x += 20) c.lineTo(x, y + Math.sin(x * .025 + t * 7) * 12 * (1 - p)); c.lineTo(260, 260); c.closePath(); c.fill(); c.restore(); c.lineJoin = 'round'; heart(0, 0, 226, 'ink', 15); }); }
    }),

    /* ==== projects, skills, reports ==== */
    countdown: (it, d) => { // the days before launch, torn off one by one
      const n = +d.n, s = .13; return { T: .5 + n * s + .7, cues: [...beats(n, .3, s, 'flip'), [.3 + n * s, 'yes']], draw(t) { const u = (t - .3) / s, k = clamp(Math.floor(u), 0, n), num = n - k, fr = clamp(u - k); box(0, 14, 400, 440, 40); box(0, -170, 400, 92, 40); for (const x of [-104, 104]) box(x, -210, 22, 62, 11, 'accent'); box(0, 48, 356, 326, 24, num ? 'page' : 'accent'); if (num) { say(String(num), 0, 22, 214); say(num === 1 ? 'day to go' : 'days to go', 0, 160, 36); if (u > 0 && fr < 1 && k < n) at(0, -114, 1, 0, 1 - fr, () => { c.transform(1, 0, -.12 * fr, 1 - fr * .55, 0, 0); c.globalAlpha *= .55; box(0, 163, 356, 326, 24, 'quiet'); }); } else { say('Launch', 0, 20, 88, onAccent()); say('day', 0, 104, 88, onAccent()); } } };
    },
    stopwatch: () => ({ // training for a race
      T: 2.6, cues: beats(7, .1, .3, 'clock'), draw(t) { const p = seg(t, .1, 2.1), a = -Math.PI / 2 + p * TAU * 1.12; box(0, -202, 76, 58, 12); box(0, -160, 30, 40, 0); at(158, -108, 1, .8, 1, () => box(0, 0, 58, 34, 10)); disc(0, 36, 196); disc(0, 36, 166, 'page'); for (let k = 0; k < 12; k++) { const q = k / 12 * TAU, r = k % 3 ? 136 : 126; trace([[Math.cos(q) * r, 36 + Math.sin(q) * r], [Math.cos(q) * 148, 36 + Math.sin(q) * 148]], 1, 'ink', k % 3 ? 7 : 11); } c.beginPath(); c.moveTo(0, 36); c.arc(0, 36, 116, -Math.PI / 2, Math.min(a, Math.PI * 1.5)); c.closePath(); ink('accent'); c.lineCap = 'round'; trace([[0, 36], [Math.cos(a) * 122, 36 + Math.sin(a) * 122]], 1, 'ink', 13); disc(0, 36, 17); }
    }),
    exam: () => ({ // a Maths paper, getting easier
      T: 2.2, cues: beats(4, .4, .32, 'pencil'), draw(t) { box(0, 0, 402, 474, 30); say('Mathematics', -164, -176, 42, 'page', 'left'); box(0, -132, 328, 6, 3, 'accent'); for (let k = 0; k < 4; k++) { const y = -76 + k * 78; say(k + 1 + '.', -164, y, 34, 'page', 'left'); box(-28, y, 176, 13, 6, 'quiet'); tick(132, y - 4, 32, 'accent', seg(t, .4 + k * .32, .24), 12); } }
    }),
    browser: () => ({ // a messy page, tidied
      high: 448, T: 1.9, cues: [[.35, 'slide'], [1, 'snap']], draw(t) { const p = io(seg(t, .35, .65)); c.save(); round(0, 0, 508, 440, 36); c.clip(); box(0, -190, 520, 66, 0); c.restore(); box(0, 0, 500, 432, 32, 'ink', 8); [-222, -192, -162].forEach((x, i) => box(x, -190, 17, 17, 5, i ? 'page' : 'accent')); box(40, -190, 310, 28, 14, 'page'); [[-6, -92, 444, 92, -.1, 22, 26], [-150, 42, 136, 132, .22, -34, 22], [0, 42, 136, 132, -.16, 26, -14], [150, 42, 136, 132, .14, 26, 34], [-6, 160, 444, 40, .06, -20, 10]].forEach(([x, y, w, h, a, dx, dy], k) => at(mix(x + dx, k === 0 || k === 4 ? 0 : x, p), mix(y + dy, y, p), mix(.86, 1, p), a * (1 - p), 1, () => box(0, 0, w, h, 14, k === 0 ? 'accent' : k === 4 ? 'quiet' : 'ink'))); }
    }),
    dashboard: () => ({ // the numbers, compiled on their own
      high: 444, T: 2, cues: [[.2, 'tick', 0], [.35, 'tick', 1], [.5, 'tick', 2], ...beats(5, .75, .13, 'bar')], draw(t) { box(0, -24, 508, 384, 36, 'ink', 8); box(0, 188, 210, 12, 6); box(0, 178, 60, 30, 0); [0, 1, 2].forEach(k => at((k - 1) * 154, -148, pop(t, .2 + k * .15), 0, 1, () => { box(0, 0, 138, 82, 18, k ? 'ink' : 'accent'); box(-24, -13, 52, 13, 6, k ? 'page' : onAccent()); box(-8, 14, 84, 13, 6, k ? 'page' : onAccent()); })); [70, 112, 92, 146, 188].forEach((h, k) => { const p = pop(t, .75 + k * .13, .5); box((k - 2) * 90, 140 - h * p / 2, 58, h * p, 8, k === 4 ? 'accent' : 'ink'); }); }
    }),
    interview: () => ({ // asking, and listening
      high: 444, T: 2, cues: [[.35, 'pop', 1], [.95, 'pop', 3]], draw(t) { at(-128, 214, 1, -.2 + swing(t, .1, .06, 8, 3), 1, () => { shape([[-34, -212], [34, -212], [22, 0], [-22, 0]]); box(0, -222, 112, 30, 11, 'accent'); box(0, -318, 142, 176, 71); for (let k = 0; k < 3; k++) box(0, -350 + k * 32, 88, 8, 4, 'page'); }); at(24, -104, pop(t, .35), 0, 1, () => { bubble(112, -60, 236, 120, 'accent', -1); bars(34, -76, 158, 2, onAccent(), 14, 32); }); at(24, 128, pop(t, .95), 0, 1, () => { bubble(112, -60, 236, 120, 'ink', -1); bars(34, -76, 158, 2, 'page', 14, 32); }); }
    }),
    approved: () => ({ high: 356, T: 1.5, cues: [[.45, 'yes']], draw(t) { const on = t >= .45; box(0, -8, 470, 330, 50, 'ink', 9); at(0, -56, on ? 1 + .14 * Math.exp(-(t - .45) * 7) : 1, 0, 1, () => { disc(0, 0, 76, on ? 'accent' : 'quiet'); tick(0, 4, 52, onAccent(), seg(t, .45, .3), 18); }); say('Approved', 0, 92, 52); } }), // the changes were accepted
    pileup: () => { // too many tools, dropped in a heap
      const L = [['Trello', -178, 198, 0], ['WordPress', -2, 198, .02], ['Canva', 178, 193, -.06], ['Google Ads', -122, 114, -.06], ['GitHub', 62, 114, .05], ['Brevo', 194, 106, .12], ['Claude', -38, 30, .08], ['Miro', 128, 28, -.12], ['TikTok', -176, 26, -.16], ['Google Workspace', 14, -58, -.07]]; return { T: 2.4, cues: beats(L.length, .22, .15, 'tok'), draw(t) { L.forEach(([s, x, y, a], k) => { const p = drop(seg(t, k * .15, .62)), col = k % 4 === 1 ? 'accent' : 'ink'; at(x, mix(-330, y, p), 1, mix(a - .5, a, Math.min(1, p)), seg(t, k * .15, .12), () => { box(0, 0, wide(s, 35) + 54, 80, 25, 'page'); box(0, 0, wide(s, 35) + 46, 72, 22, col); say(s, 0, 0, 35, k % 4 === 1 ? onAccent() : 'page'); }); }); } };
    },
    versus: () => ({ // one wins on views, the other on saves
      high: 432, T: 1.9, cues: [[.25, 'bar', 3], [.5, 'bar', 0], [.95, 'bar', 0], [1.2, 'bar', 3]], draw(t) { [['Post A', 1, .16], ['Post B', .3, .92]].forEach(([l, v, s], k) => { const x = k ? 132 : -132, a = .25 + k * .7; box(x, 0, 244, 420, 36, 'ink', 7); say(l, x - 92, -158, 36, 'ink', 'left'); [[v, 'Views', -78], [s, 'Saves', 62]].forEach(([n, q, y], i) => { say(q, x - 92, y, 29, 'ink', 'left', 600); box(x, y + 46, 184, 36, 10, 'quiet'); const w = 184 * n * out(seg(t, a + i * .25, .5)); box(x - 92 + w / 2, y + 46, w, 36, 10, n > .5 ? 'accent' : 'ink'); }); }); }
    }),
  };

  return {
    /* find a picture by name, with the words and numbers its page gives it */
    get(name, items, data) { if (!A[name]) throw Error('no picture called ' + name); return A[name](items, data); },
    /* draw it at moment t, in the middle of a sheet w by h, k pixels for every unit, with a little spare room round the edge */
    draw(p, ctx, w, h, k, col, t, edge = 0) { c = ctx; K = col; X = (w / 2 - edge) / k; Y = (h / 2 - edge) / k; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.setTransform(k, 0, 0, k, w / 2, h / 2); c.lineCap = 'butt'; c.lineJoin = 'round'; c.globalAlpha = 1; c.save(); p.draw(Math.min(t, p.T)); c.restore(); },
    names: Object.keys(A)
  };
})();
