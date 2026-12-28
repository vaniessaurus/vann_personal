/* fly.js: the camera. Every screen of a story hangs somewhere in one deep space, and you fly from one to the next.
   Each piece (every word, every part of a picture) is at its own distance, so near things rush past and far things wait for you.
   The computer's graphics chip does the moving, so it stays smooth. You never need to edit this file. */
(() => {
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), N = x => Math.round(x * 100) / 100, ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const back = (t, k = 1.25) => { t = clamp(t) - 1; return 1 + (k + 1) * t * t * t + k * t * t; }, out = t => 1 - Math.pow(1 - clamp(t), 3), BUMP = q => Math.sin(Math.PI * clamp(q));
  const rest = [0, 0, 0], bez = (p1, p2, p3, q) => p3.map((_, i) => 3 * (1 - q) * (1 - q) * q * p1[i] + 3 * (1 - q) * q * q * p2[i] + q * q * q * p3[i]);

  /* a little breath in, a strong push, a soft landing */
  const go = (t, wind = .035) => { const u = clamp(t), a = Math.pow(u, 2.5), b = Math.pow(1 - u, 2.7), s = a / (a + b * .8); return s - wind * Math.sin(Math.PI * clamp(u / .24)) * (1 - u) + .012 * Math.sin(Math.PI * clamp((u - .74) / .26)); };

  /* ---- the ways to travel. w, h: the window. d: how far you stand from a screen. f: the point you fly through. k: 1 or -1, for left and right.
     to: where you stand at the end, and turn: which way you look then. by1, by2: what you pass on the way. lean: extra turning halfway. ---- */
  const WAY = {
    dive: c => ({ T: 1750, to: [0, 0, -2.5 * c.d], by1: [c.f[0] * 2.6, c.f[1] * 2.6, -1.05 * c.d], by2: [c.f[0] * .8, c.f[1] * .8, -1.5 * c.d], lean: [0, 0, 16 * c.k], round: 1, open: [.16, .56] }), // pulled in, right through the full stop or the picture
    push: c => ({ T: 1750, to: [0, 0, 2.7 * c.d], by1: [-.1 * c.w * c.k, .05 * c.h, .8 * c.d], by2: [.16 * c.w * c.k, -.05 * c.h, 2.1 * c.d], lean: [-7, 9 * c.k, -9 * c.k], round: 1, shut: 1, open: [.2, .62] }), // pushed back: the next screen comes over your shoulder
    fling: c => ({ T: 1900, to: [2.1 * c.w * c.k, 1.5 * c.h * c.v, .2 * c.d], turn: [-12 * c.v, -26 * c.k, 30 * c.k * c.v], by1: [.05 * c.w * c.k, .05 * c.h * c.v, 1.9 * c.d], by2: [1.75 * c.w * c.k, 1.2 * c.h * c.v, 1.75 * c.d], lean: [0, 0, 10 * c.k], dir: [c.k, c.v * .7], open: [.24, .64] }), // thrown into a far corner
    swing: c => ({ T: 1750, to: [.82 * c.w * c.k, 0, -.55 * c.d], turn: [0, -90 * c.k, 0], by1: [-.12 * c.w * c.k, 0, .1 * c.d], by2: [.3 * c.w * c.k, 0, -.55 * c.d], lean: [0, 0, 11 * c.k], dir: [c.k, 0], open: [.26, .64] }), // round the corner
    floor: c => ({ T: 1850, to: [0, -.35 * c.h, -1.15 * c.d], turn: [90, 0, 0], by1: [0, -1.05 * c.h, .75 * c.d], by2: [0, -1.25 * c.h, -.9 * c.d], lean: [0, 0, 13 * c.k], dir: [0, 1], open: [.3, .68] }), // over the top, and down to the floor
    sky: c => ({ T: 1850, to: [0, .35 * c.h, -1.15 * c.d], turn: [-90, 0, 0], by1: [0, 1.05 * c.h, .75 * c.d], by2: [0, 1.25 * c.h, -.9 * c.d], lean: [0, 0, -13 * c.k], dir: [0, -1], open: [.3, .68] }), // underneath, and up
    drop: c => ({ T: 1700, wind: .02, to: [0, 3.1 * c.h, .75 * c.d], by1: [0, .1 * c.h, 1.15 * c.d], by2: [.1 * c.w * c.k, 2.3 * c.h, 1.5 * c.d], lean: [34, 0, 7 * c.k], dir: [0, 1], open: [.24, .58] }), // the ground goes away and you fall
    lift: c => ({ T: 1700, to: [0, -3.1 * c.h, .75 * c.d], by1: [0, -.1 * c.h, 1.15 * c.d], by2: [-.1 * c.w * c.k, -2.3 * c.h, 1.5 * c.d], lean: [-34, 0, 7 * c.k], dir: [0, -1], open: [.24, .58] }), // shot straight up
    whip: c => ({ T: 1450, to: [2.5 * c.w * c.k, 0, .9 * c.d], by1: [.2 * c.w * c.k, 0, 1.25 * c.d], by2: [2.1 * c.w * c.k, 0, 1.35 * c.d], lean: [0, -38 * c.k, -9 * c.k], dir: [c.k, 0], open: [.22, .6] }), // a fast look to the side
    slide: c => ({ T: 1650, to: [1.7 * c.w * c.k, 1.15 * c.h, .7 * c.d], turn: [0, -14 * c.k, 21 * c.k], by1: [.25 * c.w * c.k, .02 * c.h, .8 * c.d], by2: [1.3 * c.w * c.k, .8 * c.h, .55 * c.d], lean: [6, -10 * c.k, 14 * c.k], dir: [c.k, .6], open: [.24, .62] }), // down a slope
    spiral: c => ({ T: 2000, to: [0, 0, -2.9 * c.d], turn: [0, 0, 170 * c.k], by1: [.75 * c.w * c.k, -.3 * c.h, -.4 * c.d], by2: [-.75 * c.w * c.k, .45 * c.h, -1.9 * c.d], lean: [0, 12 * c.k, 0], round: 1, open: [.26, .66] }), // a corkscrew, down into it
    orbit: c => ({ T: 1950, to: [-.3 * c.w * c.k, 0, -1.7 * c.d], turn: [0, -138 * c.k, 0], by1: [-1.1 * c.w * c.k, -.25 * c.h, .85 * c.d], by2: [-1.35 * c.w * c.k, -.1 * c.h, -1.3 * c.d], lean: [6, 0, 9 * c.k], dir: [c.k, 0], open: [.3, .68] }) // all the way round to the back
  };
  const camera = (y, q, d) => { const e = bez(y.by1, y.by2, y.to, q), t = y.turn || rest, l = y.lean || rest, b = BUMP(q); return { e: [e[0], e[1], e[2] + d * (1 - q) * (1 - q) * (1 - q)], r: t.map((x, i) => x * q + l[i] * b) }; }; // you start at (0, 0, d), looking straight ahead
  const pose = (c, d) => new DOMMatrix().translate(c.e[0], c.e[1], c.e[2]).rotate(c.r[0], c.r[1], c.r[2]).translate(0, 0, -d);

  /* ---- the pieces: small text, every word of the big line, and each part of the picture ---- */
  const parts = pic => { let L = [...pic.children]; if (L.length === 1 && L[0].children.length > 1 && !L[0].matches('svg,.g') && getComputedStyle(L[0]).overflow === 'visible') { L[0].classList.add('deep'); L = [...L[0].children]; } return L.length > 15 ? [pic.firstElementChild === L[0] ? pic : pic.firstElementChild] : L; };
  function words(t) { // a copy of the big line, one piece for each word. The real one hides while they move
    if (!t || !t.offsetWidth) return []; const st = t.closest('.stage'), box = st.getBoundingClientRect(), k = box.width / st.offsetWidth, wide = parseFloat(getComputedStyle(t).width) || t.offsetWidth, z0 = t.getBoundingClientRect().width / k / wide, over = document.createElement('div'), R = document.createRange(), W = document.createTreeWalker(t, NodeFilter.SHOW_TEXT), L = []; over.className = 'flying'; over.setAttribute('aria-hidden', 'true'); let n;
    while (n = W.nextNode()) { const cs = getComputedStyle(n.parentElement); for (const m of n.data.matchAll(/\S+/g)) { R.setStart(n, m.index); R.setEnd(n, m.index + m[0].length); const r = R.getBoundingClientRect(); if (!r.width) continue; const s = document.createElement('span'), z = parseFloat(cs.fontSize) * z0; s.textContent = m[0]; s.className = 'bit'; s.style.cssText = `left:${(r.left - box.left) / k}px;top:${(r.top - box.top) / k}px;font:${cs.fontStyle} ${cs.fontWeight} ${z}px/${r.height / k}px ${cs.fontFamily};letter-spacing:${parseFloat(cs.letterSpacing) * z0 || 0}px;color:${cs.color}`; over.append(s); L.push(s); } }
    if (L.length) { st.append(over); t.style.opacity = 0; L.done = () => { over.remove(); t.style.opacity = ''; }; } return L;
  }
  function bits(s) { // [the piece, how deep it is, which group]
    const L = []; for (const e of s.querySelectorAll('.words>:is(.k,.s,.ask)')) L.push([e, 0, 't']); if (s.querySelector('.words.g')) { const g = s.querySelector('.words.g'); return [[g, 0, 't']]; }
    for (const p of s.querySelectorAll('.stage>:not(.words,.flying)')) { const P = p.matches('.pic') ? parts(p) : [p]; P.forEach((e, i) => L.push([e, i, 'p', P.length])); } return L;
  }
  const lift = (e, i, g) => (+e.dataset.z || 0) + (g === 'p' ? i * .6 : 0), mark = s => { for (const [e, i, g] of bits(s)) { e.classList.add('bit'); e.style.translate = `0px 0px ${lift(e, i, g)}px`; } }; // each piece rests a hair above the one before it

  /* ---- one journey. a: the screen you leave (or nothing, when a page opens). b: the screen you arrive at. rev: going back the way you came. ---- */
  function travel({ story, a, b, name, k = 1, v = 1, rev, focus, speed = 1, T: TT }) {
    const w = story.clientWidth, h = story.clientHeight, d = parseFloat(getComputedStyle(story).perspective) || 1200, f = focus ? [focus.x - w / 2, focus.y - h / 2] : [0, 0], c = { w, h, d, f, k, v }, y = (WAY[name] || WAY.dive)(c), T = (TT || y.T) * speed, all = [], tidy = [], n = 44;
    const gone = w < h ? [.26, .42] : [.36, .54], seen = w < h ? [.3, .46] : [.26, .46]; // the old words are gone before the new ones can be read
    const end = pose(camera(y, 1, d), d), Q = t => rev ? 1 - go(t, y.wind) : go(t, y.wind), MF = [], ML = [], U = [];
    for (let i = 0; i <= n; i++) { const u = i / n, inv = pose(camera(y, Q(clamp(u / .94)), d), d).inverse(); U.push(u); MF.push(inv); ML.push(inv.multiply(end)); }
    const run = (e, K, o = {}) => { const x = e.animate(K, { duration: T, fill: 'both', ...o }); all.push(x); return x; }, zAt = (m, x, y, z) => m.m13 * x + m.m23 * y + m.m33 * z + m.m43;
    const scene = (s, M, leaving) => {
      if (!s) return; const box = story.getBoundingClientRect(), W = words(s.querySelector('.t')), B = [...W.map((e, i) => [e, i, 'w', W.length]), ...bits(s)]; if (W.done) tidy.push(W.done); s.classList.add('go'); tidy.push(() => s.classList.remove('go'));
      const st = s.querySelector('.stage'), fit = st.getBoundingClientRect().width / st.offsetWidth || 1, J = B.map(([e, i, g, m]) => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2 - box.left - w / 2, y = r.top + r.height / 2 - box.top - h / 2; e.classList.add('bit'); return { e, i, g, m, x, y, z0: lift(e, i, g) }; });
      run(s, U.map((u, i) => ({ offset: u, transform: M[i].toString() })));
      J.forEach((j, q) => {
        const wide = w * (w < h ? .5 : .3), ang = Math.atan2(j.y - (leaving ? f[1] : 0), j.x - (leaving ? f[0] : 0)) + (rnd(q + 3) - .5) * 1.1, far = (.45 + .75 * rnd(q + 7)) * wide, V = [Math.cos(ang) * far, Math.sin(ang) * far * .75, j.g === 'p' ? 90 + 520 * (j.m > 1 ? j.i / (j.m - 1) : .5) : j.g === 'w' ? -260 + 420 * rnd(q + 11) : -200], tip = j.g === 'w' ? [(rnd(q + 1) - .5) * 80, (rnd(q + 2) - .5) * 70] : j.g === 'p' ? [(rnd(q + 1) - .5) * 26, (rnd(q + 2) - .5) * 38] : [0, 0]; // where this piece floats before it finds its place
        const from = j.g === 'w' ? .3 + .22 * q / Math.max(1, W.length) : j.g === 'p' ? .3 + .2 * j.i / (j.m || 1) : .46, G = u => leaving ? 1 - Math.pow(clamp(u / .62), 1.7) : back((u - from) / (1 - from - (j.g === 'w' ? .06 : 0)), j.g === 't' ? .4 : 1.1), KT = [], KO = [], KR = []; let shown = false;
        for (let i = 0; i <= n; i++) { const m = 1 - G(U[i]), o = [V[0] * m / fit, V[1] * m / fit, j.z0 + V[2] * Math.max(0, m)], z = zAt(M[i], j.x + V[0] * m, j.y + V[1] * m, o[2]), D = d - z, op = clamp(ss(.16 * d, .46 * d, D) * (1 - ss(3.2 * d, 4.7 * d, D)) * (leaving ? 1 - ss(...gone, U[i]) : ss(...seen, U[i]))); KT.push({ offset: U[i], translate: `${N(o[0])}px ${N(o[1])}px ${N(o[2])}px` }); KO.push({ offset: U[i], opacity: N(op) }); if (tip[0]) KR.push({ offset: U[i], rotate: axis(tip[0] * m, tip[1] * m) }); }
        run(j.e, KT); run(j.e, KO); if (KR.length) run(j.e, KR);
      });
    };
    scene(a, rev ? ML : MF, true); scene(b, rev ? MF : ML, false);
    const see = (c, e0, r0) => [-(c.e[2] - e0[2]) / d * .62, (c.e[0] - e0[0]) / w * .75 - (c.r[1] - r0[1]) / 90 * .95, -(c.e[1] - e0[1]) / h * .5 - (c.r[0] - r0[0]) / 90 * .8, -(c.r[2] - r0[2]) * Math.PI / 180];
    return { T, y, all, rev, name, k, focus: [(f[0] + w / 2) / w, 1 - (f[1] + h / 2) / h], tidy() { all.forEach(x => x.cancel()); tidy.forEach(f => f()); },
      sky(t) { const u = clamp(t / T), cam = camera(y, Q(clamp(u / .94)), d); return { first: see(cam, [0, 0, d], rest), last: see(cam, y.to, y.turn || rest), p: ss(y.open[0], y.open[1], rev ? 1 - u : u) }; } }; // what the light should do at this moment
  }
  const axis = (rx, ry) => { const g = Math.hypot(rx, ry); return g < .05 ? '1 0 0 0deg' : `${N(rx / g)} ${N(ry / g)} 0 ${N(g)}deg`; };

  /* click a picture: its pieces fly apart, and come back */
  const burst = pic => { const w = pic.offsetWidth, h = pic.offsetHeight; parts(pic).forEach((e, i, L) => { const z = lift(e, i, 'p'), x = e.offsetLeft === undefined ? 0 : e.offsetLeft + e.offsetWidth / 2 - w / 2, y = e.offsetTop === undefined ? 0 : e.offsetTop + e.offsetHeight / 2 - h / 2; e.animate([{ translate: `0px 0px ${z}px`, easing: 'cubic-bezier(.3,0,.2,1)' }, { translate: `${N(x * .22)}px ${N(y * .22)}px ${N(z + 40 + 190 * (i + 1) / L.length)}px`, easing: 'cubic-bezier(.3,0,.15,1)', offset: .4 }, { translate: `0px 0px ${z}px` }], { duration: 900 }); }); };

  window.Fly = { travel, mark, burst, WAY, go };
})();
