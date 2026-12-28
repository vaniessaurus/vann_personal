/* site.js: everything that moves or can be clicked. You never need to edit this file.
   Every word, shape and colour lives in the .html pages. This file only moves what is really there. */
(() => {
  const root = document.documentElement, $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const io = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, out = t => 1 - Math.pow(1 - clamp(t), 3), seg = (t, a, d) => clamp((t - a) / d), rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }, N = x => +x.toFixed(2);
  const HERE = new URL('.', document.currentScript?.src || location.href).href, PAGES = window.PAGES, { SMALL, SIDE } = window.Glass || { SMALL: matchMedia('(max-width:820px)'), SIDE: matchMedia('not all') }; // PAGES: only when the whole site is packed into one file
  const silent = { on: false, set() { }, move() { }, land() { }, cue() { }, tap() { }, open() { }, shut() { } }, Snd = () => window.Sound || silent;

  /* Movement: some computers ask websites for less of it, and then the pages stay still. Anyone can switch it on or off, and the site remembers. */
  const box = (store, k, v) => { try { if (v != null) window[store].setItem(k, v); return window[store].getItem(k); } catch (e) { return null; } };
  const less = matchMedia('(prefers-reduced-motion: reduce)').matches, asked = new URLSearchParams(location.search).get('move'), chose = asked || box('localStorage', 'move'), calm = chose ? chose === 'off' : less; root.classList.toggle('move', !calm);
  const choose = v => { if (box('localStorage', 'move', v) === v && !asked) location.reload(); else { const u = new URL(location.href); u.searchParams.set('move', v); location.replace(u); } };

  /* ---- how one page turns into the next. p runs from 0 to 1. a: the page before, b: the page after. ---- */
  const TIME = { in: 1500, out: 1500, swap: 1250, bars: 1500, tiles: 1500 }, FROM = { swap: .3, tiles: .34, bars: .34, tide: .36, cut: .42, card: .3, deal: .62, in: .42, out: .4 };
  const poly = P => 'polygon(' + P.map(([x, y]) => N(x) + 'px ' + N(y) + 'px').join(',') + ')', ring = (r, D) => `circle(${N(r)}px at ${N(D.x)}px ${N(D.y)}px)`;
  const cube = (deg, half, X) => `perspective(1500px) translateZ(${-half}px) rotate${X}(${N(deg)}deg) translateZ(${half}px)`, slide = (x, y, r = 0, s = 1) => `translate(${N(x)}px,${N(y)}px) rotate(${N(r)}deg) scale(${N(s * 1000) / 1000})`;
  const zoom = (s, D, c) => { const x = D.x - c.w / 2, y = D.y - c.h / 2; return `translate(${N(x * (1 - s))}px,${N(y * (1 - s))}px) scale(${+s.toFixed(4)})`; };
  const MOVE = {
    in: (p, c) => { const D = c.dotA, r = D.r * Math.pow(c.R / D.r, p); return { a: { stage: zoom(Math.sqrt(r / D.r), D, c) }, b: { clip: ring(r, D), stage: zoom(Math.max(.05, Math.pow(r / c.R, .6)), D, c) } }; }, // the full stop opens, and the next page is inside it
    out: (p, c) => { const D = c.dotB, r = D.r * Math.pow(c.R / D.r, 1 - p); return { top: 'a', a: { clip: ring(r, D), stage: zoom(Math.max(.05, Math.pow(r / c.R, .6)), D, c) }, b: { stage: zoom(Math.sqrt(r / D.r), D, c) } }; }, // the page becomes the full stop of the next one
    right: (p, c) => ({ a: { tf: cube(-90 * p, c.w / 2, 'Y') }, b: { tf: cube(90 - 90 * p, c.w / 2, 'Y') } }), left: (p, c) => ({ a: { tf: cube(90 * p, c.w / 2, 'Y') }, b: { tf: cube(90 * p - 90, c.w / 2, 'Y') } }),
    floor: (p, c) => ({ a: { tf: cube(90 * p, c.h / 2, 'X') }, b: { tf: cube(90 * p - 90, c.h / 2, 'X') } }), sky: (p, c) => ({ a: { tf: cube(-90 * p, c.h / 2, 'X') }, b: { tf: cube(90 - 90 * p, c.h / 2, 'X') } }),
    fall: (p, c) => ({ a: { tf: slide(0, -c.h * p) }, b: { tf: slide(0, c.h * (1 - p)), stage: slide(0, c.h * .4 * (1 - p)) } }), up: (p, c) => ({ a: { tf: slide(0, c.h * p) }, b: { tf: slide(0, -c.h * (1 - p)), stage: slide(0, -c.h * .4 * (1 - p)) } }),
    east: (p, c) => ({ a: { tf: slide(-c.w * p, 0) }, b: { tf: slide(c.w * (1 - p), 0), stage: slide(c.w * .35 * (1 - p), 0) } }), west: (p, c) => ({ a: { tf: slide(c.w * p, 0) }, b: { tf: slide(-c.w * (1 - p), 0), stage: slide(-c.w * .35 * (1 - p), 0) } }),
    corner: (p, c) => ({ a: { tf: slide(-c.w * p, -c.h * p) }, b: { tf: slide(c.w * (1 - p), c.h * (1 - p)) } }),
    roll: (p, c) => ({ a: { tf: slide(-c.w * 1.1 * p, -c.h * .5 * p, 60 * p) }, b: { tf: slide(c.w * 1.1 * (1 - p), c.h * .7 * (1 - p), -70 * (1 - p)) } }), unroll: (p, c) => ({ a: { tf: slide(c.w * 1.1 * p, c.h * .5 * p, -60 * p) }, b: { tf: slide(-c.w * 1.1 * (1 - p), -c.h * .7 * (1 - p), 70 * (1 - p)) } }),
    tiles: (p, c) => { const n = c.w > c.h ? 10 : 5, s = c.w / n, m = Math.ceil(c.h / s), P = []; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = (i + .5) * s, y = (j + .5) * s, q = out(seg(p, .62 * Math.hypot(x - c.dotA.x, y - c.dotA.y) / c.R, .38)) * (s / 2 + .6); P.push([0, 0], [x - q, y - q], [x + q, y - q], [x + q, y + q], [x - q, y + q], [x - q, y - q], [0, 0]); } return { b: { clip: poly(P) } }; }, // built up from small squares, starting at the full stop
    bars: (p, c) => { const n = c.w > c.h ? 9 : 5, s = c.w / n, P = [[0, c.h + 2]]; for (let i = 0; i < n; i++) { const y = c.h * (1 - io(seg(p, .4 * i / n + .1 * rnd(i), .5))); P.push([i * s - .5, y], [(i + 1) * s + .5, y]); } P.push([c.w, c.h + 2]); return { b: { clip: poly(P) } }; }, // columns rise like a chart
    tide: (p, c) => { const P = [[0, c.h + 2]], amp = c.h * .09 * Math.sin(Math.PI * p); for (let i = 0; i <= 26; i++) P.push([c.w * i / 26, c.h * (1.12 - 1.26 * p) + amp * Math.sin(i / 26 * 7 + p * 7)]); P.push([c.w, c.h + 2]); return { b: { clip: poly(P) } }; }, // a wave carries it in
    cut: (p, c) => { const o = c.h * .9 * p; return { b: { clip: poly([[0, c.h * .64 - o], [c.w, c.h * .36 - o], [c.w, c.h * .36 + o], [0, c.h * .64 + o]]) } }; }, // the page is sliced open
    card: (p, c) => { const q = io(seg(p, 0, .42)), t = io(seg(p, .34, .66)); return { top: 'a', a: { clip: `inset(0 round ${N(34 * q)}px)`, tf: slide(-c.w * .18 * t, -c.h * 1.35 * t, -16 * t, 1 - .3 * q) }, b: { stage: slide(0, 0, 0, .94 + .06 * out(p)) } }; }, // the old page shrinks to a card and is thrown away
    deal: (p, c) => { const t = out(seg(p, 0, .72)), q = io(seg(p, .5, .5)); return { b: { clip: `inset(0 round ${N(34 * (1 - q))}px)`, tf: slide(c.w * .3 * (1 - t), c.h * 1.3 * (1 - t), 18 * (1 - t), .7 + .3 * q) } }; }, // the new one is thrown in
    swap: (p, c) => { const t = seg(p, 0, .32), q = out(seg(p, .34, .66)); return { a: { op: 1 - t, stage: slide(0, 0, 0, 1 - .05 * t) }, b: { op: seg(p, .3, .1), stage: slide(0, 0, 0, .96 + .04 * q), so: seg(p, .34, .3) } }; } // only the letters change
  };

  /* ---- how the letters arrive. The words are the ones on the page; a copy of them moves, then the real ones take over. ---- */
  const BIT = {
    rise: (i, n, z) => [[`translateY(${z}px) rotate(6deg)`, 0], 620, i * 22], fade: (i, n) => [['none', 0], 560, rnd(i) * 420],
    gather: (i, n, z) => [[`translate(${N((rnd(i) - .5) * z * 9)}px,${N((rnd(i + 40) - .5) * z * 6)}px) rotate(${N((rnd(i + 9) - .5) * 200)}deg)`, 0], 1000, rnd(i + 3) * 240],
    comb: (i, n, z) => [[`translateY(${N((i % 2 ? 1 : -1) * z * 1.3)}px)`, 0], 720, i * 10], bend: (i, n, z) => { const u = n > 1 ? i / (n - 1) - .5 : 0; return [[`translateY(${N(z * (2.4 - 6 * u * u))}px) rotate(${N(u * 70)}deg)`, 0], 950, Math.abs(u) * 160]; },
    wave: (i, n, z) => [[`translateY(${N(z * .9)}px) scale(.7)`, 0], 700, i * 26, `translateY(${N(-z * .16)}px)`], lines: (i, n, z, l) => [[`translateX(${N((l % 2 ? 1 : -1) * z * 2.6)}px)`, 0], 800, l * 110], write: i => [['none', 1], 190, i * 34, '', 1]
  };
  function letters(el, type, delay, keep) { // keep: remembers what to take away afterwards
    const how = BIT[type]; if (!how || calm || !el || !el.offsetWidth) return 0; const st = el.closest('.stage'), box = st.getBoundingClientRect(), k = box.width / st.offsetWidth, wide = parseFloat(getComputedStyle(el).width) || el.offsetWidth, z0 = el.getBoundingClientRect().width / k / wide;
    const over = document.createElement('div'); over.className = 'flying'; over.setAttribute('aria-hidden', 'true'); const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), L = []; let node, line = -1, was = null; const R = document.createRange();
    while (node = walk.nextNode()) { const cs = getComputedStyle(node.parentElement); let j = 0; for (const ch of node.data) { const a = j; j += ch.length; if (!ch.trim()) continue; R.setStart(node, a); R.setEnd(node, j); const r = R.getBoundingClientRect(); if (!r.width) continue; if (was === null || Math.abs(r.bottom - was) > r.height * .5) { line++; was = r.bottom; } const s = document.createElement('span'), z = parseFloat(cs.fontSize) * z0; s.textContent = ch; s.style.cssText = `left:${(r.left - box.left) / k}px;top:${(r.top - box.top) / k}px;font:${cs.fontStyle} ${cs.fontWeight} ${z}px/${r.height / k}px ${cs.fontFamily};color:${cs.color};text-transform:${cs.textTransform}`; over.append(s); L.push([s, z, line]); } }
    if (!L.length) return 0; st.append(over); let end = 0; const gap = L.length > 46 ? 46 / L.length : 1;
    L.forEach(([s, z, l], i) => { const [[tf, op], ms, late, mid, wipe] = how(i, L.length, z, l), d = delay + late * gap, K = wipe ? [{ clipPath: 'inset(-20% 108% -20% -8%)' }, { clipPath: 'inset(-20% -8% -20% -8%)' }] : mid ? [{ transform: tf, opacity: op }, { transform: mid, opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }] : [{ transform: tf, opacity: op }, { opacity: 1, offset: .55 }, { transform: 'none', opacity: 1 }]; s.animate(K, { duration: ms, delay: d, easing: wipe ? 'linear' : 'cubic-bezier(.16,.9,.25,1)', fill: 'both' }); end = Math.max(end, d + ms); });
    const hide = el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: end + 60, fill: 'backwards' }), off = () => { over.remove(); hide.cancel(); }; hide.onfinish = () => over.remove(); keep(off); return end;
  }

  /* ---- the pictures. Each piece goes back to where it started, and comes home to where it is on the page now. ---- */
  function picture(pic, delay, keep) {
    const P = window.Moves && Moves[pic.dataset.m]; if (!P || calm) return 0; const T = P.T * 1000, F = P.T * 48, all = [], frames = [], at = q => clamp(q / F), K = (list, f) => { const L = list.map(([k, ...v]) => ({ offset: at(k), ...f(v) })); if (L[0].offset > 0) L.unshift({ ...L[0], offset: 0 }); return L; }, run = (e, k, o = {}) => all.push(e.animate(k, { duration: T, delay, fill: 'backwards', ...o }));
    const move = (e, m) => {
      const live = getComputedStyle(e), path = m.t === 'v' ? e.querySelector('path') : null, op = +live.opacity;
      if (m.m) run(e, [...K(m.m, v => ({ transform: `matrix(${v})` })), ...(at(m.m[m.m.length - 1][0]) < 1 ? [{ offset: 1, transform: 'matrix(1,0,0,1,0,0)' }] : [])], { composite: 'add' });
      if (m.o) { const L = K(m.o, ([v]) => ({ opacity: clamp(v) * op })); if (L[L.length - 1].offset < 1) L.push({ ...L[L.length - 1], offset: 1 }); run(e, L); }
      if (m.c) { const L = K(m.c, ([v]) => ({ clipPath: `inset(-30% ${N(v ? v * 100 : -30)}% -30% -30%)` })); if (L[L.length - 1].offset < 1) L.push({ ...L[L.length - 1], offset: 1 }); run(e, L); }
      if (m.d && path) { const had = path.getAttribute('pathLength'); path.setAttribute('pathLength', 1); const L = K(m.d, ([v]) => ({ strokeDasharray: '1.02 1.02', strokeDashoffset: N((1 - v) * 1020) / 1000 })); if (L[L.length - 1].offset < 1) L.push({ ...L[L.length - 1], offset: 1 }); run(path, L); all.push({ cancel() { had == null ? path.removeAttribute('pathLength') : path.setAttribute('pathLength', had); } }); }
      if (m.k) { const [key, on] = m.t === 't' ? ['color', e] : m.t === 'f' ? ['backgroundColor', e] : m.t === 'b' ? ['borderColor', e] : [path.getAttribute('fill') === 'none' ? 'stroke' : 'fill', path], mine = getComputedStyle(on)[key === 'borderColor' ? 'borderTopColor' : key], n = Math.round(F), c = []; let now = null, j = 0; const runs = m.k, last = m.kn; for (let i = 0; i <= n; i++) { const r = runs.find(([a, b]) => i >= a && i <= b), v = r ? r[2] : mine; if (v !== now) { if (now !== null) c.push({ offset: at(i), [key]: now }); c.push({ offset: at(i), [key]: v }); now = v; } } c.push({ offset: 1, [key]: mine }); run(on, c); }
      if (m.w) { const t = e.firstChild; if (t && t.nodeType === 3) { const mine = t.data; frames.push(f => { let v = mine; for (const [k, s] of m.w) if (k <= f) v = s; const n = m.we ?? 1e9; if (f > n || f < m.w[0][0]) v = mine; if (t.data !== v) t.data = v; }); all.push({ cancel() { t.data = mine; } }); } }
      if (m.q && path) { const mine = path.getAttribute('d'); frames.push(f => { let v = mine; if (f < m.q[m.q.length - 1][0]) for (const [k, s] of m.q) if (k <= f + .5) v = s; if (path.getAttribute('d') !== v) path.setAttribute('d', v); }); all.push({ cancel() { path.setAttribute('d', mine); } }); }
    };
    const extra = (P.tmp || []).map(([html, before, m]) => { const b = document.createElement('template'); b.innerHTML = html; const e = b.content.firstElementChild, next = before == null ? null : $(`[data-a="${before}"]`, pic); e.setAttribute('aria-hidden', 'true'); if (next) next.before(e); else pic.append(e); move(e, m); return e; });
    $$('[data-a]', pic).forEach(e => { const m = P.moves[e.dataset.a]; if (m) move(e, m); });
    let raf = 0, dead = false; const t0 = performance.now() + delay, tick = n => { const f = (n - t0) / 1000 * 48; if (f >= F || dead) return; frames.forEach(g => g(Math.max(0, f))); raf = requestAnimationFrame(tick); }; if (frames.length) { frames.forEach(g => g(0)); raf = requestAnimationFrame(tick); }
    const cues = P.cues.map(([t, name, n]) => setTimeout(() => Snd().cue(name, n, innerWidth < innerHeight * .8 ? 0 : .3), delay + t * 1000)), end = setTimeout(() => stop(), delay + T + 60);
    function stop() { if (dead) return; dead = true; cancelAnimationFrame(raf); cues.forEach(clearTimeout); clearTimeout(end); all.forEach(a => a.cancel()); extra.forEach(e => e.remove()); pic.going = null; } pic.going = stop; pic.seek = ms => { all.forEach(a => { if (a.playState) { a.pause(); a.currentTime = ms; } }); cancelAnimationFrame(raf); clearTimeout(end); frames.forEach(g => g(ms / 1000 * 48)); }; keep(stop); return delay + T;
  }
  /* how the pictures of a page move is in a small file of its own, fetched when that page opens */
  const got = {}, need = n => got[n] || (got[n] = !n || calm || PAGES ? Promise.resolve() : new Promise(done => { const s = document.createElement('script'); s.src = HERE + 'moves/' + n + '.js'; s.onload = s.onerror = done; document.head.append(s); })), soon = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);

  /* ---- one page ---- */
  function play(board, from = 0) {
    const undo = new Set(), keep = f => undo.add(f), on = (t, e, f, o) => { t.addEventListener(e, f, o); keep(() => t.removeEventListener(e, f, o)); }, flag = (e, c) => e.classList.add(c), put = (p, e) => { p.append(e); return e; }, make = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
    const story = $('.story', board), S = story ? $$('.scr', story) : [], nav = $('.nav', board), next = $('.next', board), more = $('.more', board), sheet = $('.sheet', board), after = $$('.after,.end,.log', board), last = S.length - 1; let at = clamp(from, 0, Math.max(0, last)), busy = false, queue = 0, landed = 0;
    const me = { go: (i, far) => go(i, far), step: d => step(d), last, get at() { return at; }, get busy() { return busy; } };
    flag(board, 'playing');
    const fit = () => {
      root.style.setProperty('--fit', SMALL.matches ? 1 : Math.min(innerWidth / 1440, innerHeight / 900, 1.6)); const P = $$('.stage>.pic', board), size = (p, k) => parseFloat(p.style[k]) || 400; P.forEach(p => p.style.removeProperty('zoom')); if (!SMALL.matches) return;
      if (SIDE.matches) P.forEach(p => p.style.setProperty('--sz', Math.min(.8, (innerHeight - 128) / size(p, 'height'), innerWidth * .4 / size(p, 'width')).toFixed(3)));
      else if (!calm) P.map(p => { // on a phone the picture takes the room the words leave
        const st = p.parentElement, c = getComputedStyle(st), W = $$('.k,.t,.s', st).map(e => e.getBoundingClientRect()).filter(r => r.height), room = st.clientHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom) - (Math.max(...W.map(r => r.bottom)) - Math.min(...W.map(r => r.top))) - 16; return [p, Math.max(.24, Math.min((+getComputedStyle(p).zoom || 1) * Math.min(1, st.clientWidth / 390), room / size(p, 'height')))];
      }).forEach(([p, z]) => p.style.zoom = z.toFixed(3));
    }; fit(); on(window, 'resize', fit);

    /* videos play while they can be seen, and rest when they can't. Click one to hear it. */
    const films = $$('video', board), inScr = v => v.closest('.scr'), run = (v, y) => { if (y) { const p = v.play(); if (p) p.catch(() => { v.muted = true; v.play().catch(() => { }); }); } else v.pause(); }, show = () => films.forEach(v => { const s = inScr(v); if (s) run(v, calm || (s === S[at] && scrollY < innerHeight * .8)); });
    films.forEach(v => { v.playsInline = true; if (!v.controls) on(v, 'click', () => { v.muted = !v.muted; run(v, true); }); keep(() => v.pause()); }); const loose = films.filter(v => !inScr(v)); if (loose.length) { const o = new IntersectionObserver(l => l.forEach(e => run(e.target, e.isIntersecting))); loose.forEach(v => o.observe(v)); keep(() => o.disconnect()); }

    /* the menu picks the colour that reads best on what is behind it */
    const tint = e => { for (; e && e !== document; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor.match(/[\d.]+/g); if (c && (c.length < 4 || +c[3] > .5)) { const [r, g, b] = c; return .3 * r + .59 * g + .11 * b < 90 ? 'black' : r > 220 && b < 90 && g < 160 ? 'orange' : 'white'; } } return 'white'; };
    const tone = () => {
      let a, solid = false; for (const e of calm ? [...S, ...after] : after) { const r = e.getBoundingClientRect(); if (r.top <= 34 && r.bottom > 34) { a = tint(e.matches('.log') ? [...e.children].find(c => { const q = c.getBoundingClientRect(); return q.top <= 34 && q.bottom > 34; }) || e : e); solid = true; } }
      const by = calm && [...S, ...after].find(e => { const r = e.getBoundingClientRect(); return r.top <= innerHeight - 50 && r.bottom > innerHeight - 50; }), low = by ? tint(by) : S[at] ? tint(S[at]) : a || 'white'; if (nav) { nav.dataset.top = a || low; nav.toggleAttribute('data-solid', solid); } board.dataset.low = low; board.classList.toggle('past', !!S.length && scrollY > innerHeight * .2);
    }; on(window, 'scroll', () => { tone(); show(); }, { passive: true });

    /* the menu, on narrow windows */
    const mb = nav && $('.mb', nav), menu = y => { nav.classList.toggle('open', y); mb.setAttribute('aria-expanded', y); mb.textContent = y ? 'Close' : word; }, word = mb && mb.textContent; if (mb) { on(mb, 'click', () => menu(!nav.classList.contains('open'))); on(window, 'keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { menu(false); mb.focus(); } }); }
    if (nav) $$('.links a', nav).forEach(a => on(a, 'click', () => { if (mb && nav.classList.contains('open') && a.getAttribute('aria-current')) menu(false); }));

    /* sound: always off until someone asks for it */
    const snd = nav && $('.snd', nav), ask = $('.ask', board), say = () => { const y = Snd().on; if (snd) { snd.setAttribute('aria-pressed', y); snd.title = y ? 'Turn sound off' : 'Turn sound on'; } if (ask) ask.textContent = y ? 'Start' : 'Start with sound'; };
    if (calm) { snd?.remove(); ask?.remove(); } else { if (snd) on(snd, 'click', () => { Snd().set(!Snd().on); say(); }); if (ask) on(ask, 'click', () => { if (!Snd().on) Snd().set(true, true); say(); if (!at) go(1); }); say(); }
    on(document, 'click', e => { const b = e.target.closest('a,button'); if (b && board.contains(b) && !b.matches('.snd,.ask,.more,.x,.next') && !b.closest('.chap')) Snd().tap(); }, true);

    /* ---- one scroll, swipe or key press is one screen ---- */
    const dot = s => { // the full stop at the end of the headline
      const t = $('.t', s), w = document.createTreeWalker(t || s, NodeFilter.SHOW_TEXT); let n, m; while (n = w.nextNode()) if (n.data.trim()) m = n; const c = { x: innerWidth / 2, y: story.clientHeight / 2, r: 9 }; if (!m) return c; const i = m.data.trimEnd().length, R = document.createRange(); R.setStart(m, i - 1); R.setEnd(m, i); const r = R.getBoundingClientRect(), z = r.height / 1.27; if (!r.width) return c; const box = story.getBoundingClientRect(); return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height * .5 + z * .25, r: Math.max(3, z * .1) };
    };
    const home = () => story && !calm && scrollY < 4 && !(sheet && sheet.classList.contains('open')) && !(nav && nav.classList.contains('open'));
    const arrive = (s, delay, how) => { const e = $('.t', s), end = letters(e, how, delay, keep); $$('.pic', s).forEach(p => { p.going && p.going(); picture(p, delay + 120, keep); }); return end; };
    function turn(a, b, name, back, T) { // a is the page before, b the page after, whichever way we are going
      const c = { w: innerWidth, h: story.clientHeight, dotA: dot(a), dotB: dot(b) }; c.R = Math.hypot(Math.max(c.dotA.x, c.w - c.dotA.x, c.dotB.x, c.w - c.dotB.x), Math.max(c.dotA.y, c.h - c.dotA.y, c.dotB.y, c.h - c.dotB.y)) * 1.04; const f = MOVE[name], n = 36, KA = [], KB = [], SA = [], SB = []; let top = 'b';
      for (let i = 0; i <= n; i++) { const u = i / n, p = name === 'swap' || name === 'card' || name === 'deal' || name === 'tiles' || name === 'bars' ? u : io(u), m = f(p, c); top = m.top || top; for (const [q, K, G] of [[m.a, KA, SA], [m.b, KB, SB]]) { if (!q) continue; if (q.clip || q.tf || q.op != null) K.push({ offset: u, ...(q.clip ? { clipPath: q.clip } : {}), ...(q.tf ? { transform: q.tf } : {}), ...(q.op != null ? { opacity: q.op } : {}) }); if (q.stage) G.push({ offset: u, transform: q.stage + ' scale(var(--fit,1))', ...(q.so != null ? { opacity: q.so } : {}) }); } }
      a.style.zIndex = top === 'a' ? 2 : 1; b.style.zIndex = top === 'a' ? 1 : 2; story.style.background = getComputedStyle(back ? a : b).backgroundColor; const o = { duration: T, fill: 'both', direction: back ? 'reverse' : 'normal' }, A = []; for (const [e, K] of [[a, KA], [b, KB], [$('.stage', a), SA], [$('.stage', b), SB]]) if (K.length && e) A.push(e.animate(K, o)); return A;
    }
    function go(j, far) {
      j = clamp(j, 0, last); if (busy || j === at || !S[j]) return; const back = j < at, A = S[at], B = S[j], F = back ? A : B; let [name, type] = far ? ['swap', (B.dataset.move || '').split('.')[1] || 'fade'] : (F.dataset.move || 'in').split('.'); if (!MOVE[name]) name = 'east';
      busy = true; at = j; A.classList.remove('said'); B.classList.add('on'); $$('.pic', A).forEach(p => p.going && p.going()); board.classList.add('turning'); chapter(); const T = calm ? 1 : (TIME[name] || 1400) * (far ? .8 : 1); Snd().move({ move: name, T, cue: F.dataset.cue || '' }, back ? -1 : 1);
      const run = back ? turn(B, A, name, true, T) : turn(A, B, name, false, T), late = back ? T * .45 : T * (FROM[name] || .45); arrive(B, late, back ? '' : type); setTimeout(show, late); clearTimeout(tm); tm = setTimeout(() => { run.forEach(a => a.cancel()); A.classList.remove('on'); A.style.zIndex = B.style.zIndex = ''; story.style.background = ''; B.classList.add('said'); board.classList.remove('turning'); busy = false; landed = performance.now(); Snd().land(j, { move: name, cue: F.dataset.cue || '' }); tone(); show(); tell(); if (queue) { const d = queue; queue = 0; step(d); } }, T + 20); setTimeout(tone, T * .5);
    }
    let tm = 0; keep(() => clearTimeout(tm));
    const step = d => { if (busy) { queue = d; return; } if (d > 0 && at === last) { const e = after.find(e => e.getClientRects().length); if (e) e.scrollIntoView({ behavior: 'smooth' }); return; } go(at + d); };
    const news = story && !calm ? put(board, make('p', 'sr')) : null; if (news) news.setAttribute('aria-live', 'polite'); const tell = () => { if (news) news.textContent = $$('.k,.t,.s', S[at]).map(e => e.textContent.replace(/\s+/g, ' ').trim()).join('. '); }; // people who listen to pages hear each new screen

    /* the row at the bottom: where you are, how much is left, and a way to skip ahead */
    let parts = [], chap = null; if (story && !calm) { S.forEach((s, i) => { const k = $('.k', s)?.textContent.trim(), l = parts[parts.length - 1]; if (l && !l.name) { l.name = k || ''; l.b = i; } else if (!l || (k && k !== l.name)) parts.push({ name: k || '', a: i, b: i }); else l.b = i; }); if (parts.length > 2) { chap = put(board, make('nav', 'chap')); chap.setAttribute('aria-label', 'Parts of this story'); parts.forEach(p => { const b = make('button', ''); b.type = 'button'; b.style.setProperty('--n', p.b - p.a + 1); b.append(make('i', ''), make('span', '')); b.lastChild.textContent = p.name; b.onclick = () => go(p.a, true); chap.append(b); }); } }
    function chapter() { if (!chap) return; const n = parts.findIndex(p => at >= p.a && at <= p.b); [...chap.children].forEach((b, j) => { const p = parts[j]; b.style.setProperty('--f', j < n ? 1 : j > n ? 0 : (at - p.a + 1) / (p.b - p.a + 1)); if (j === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }); }

    if (story && !calm) {
      if (next) on(next, 'click', () => step(1)); let w = { t: -1e4 }, hand = null;
      on(window, 'wheel', e => { if (e.ctrlKey) return; const now = performance.now(), d = e.deltaY * (e.deltaMode === 1 ? 34 : e.deltaMode === 2 ? innerHeight : 1), m = Math.abs(d); if (m < Math.abs(e.deltaX)) return; if (now - w.t > 190) w = { mine: home(), used: false, sum: 0, soft: 0 }; w.t = now; if (!w.mine || !home()) return; if (d > 0 && at === last && !busy && !w.used) { w.mine = false; return; } e.preventDefault(); if (busy || now - landed < 260) { w.used = true; w.soft = w.soft ? w.soft * .7 + m * .3 : m; w.sum = 0; return; } if (w.used) { const fresh = m > w.soft * 2.2 + 18, notch = m > 60 && m === w.m && now - landed > 700; w.soft = w.soft * .7 + m * .3; w.m = m; if (!fresh && !notch) return; w.used = false; w.sum = 0; } w.m = m; w.sum += d; if (Math.abs(w.sum) >= 50) { w.used = true; w.soft = m; step(Math.sign(w.sum)); } }, { passive: false });
      on(window, 'touchstart', e => { hand = e.touches.length === 1 && home() && !e.target.closest('.nav') ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: performance.now(), busy } : null; }, { passive: true });
      on(window, 'touchmove', e => { if (!hand) return; const dy = hand.y - e.touches[0].clientY, dx = hand.x - e.touches[0].clientX; if (!hand.mine) { if (Math.hypot(dx, dy) < 5) return; if (Math.abs(dx) > Math.abs(dy) || (!hand.busy && ((dy < 0 && !at) || (dy > 0 && at === last)))) { hand = null; return; } hand.mine = true; } if (e.cancelable) e.preventDefault(); hand.dy = dy; }, { passive: false });
      const up = () => { const h = hand; hand = null; if (h && h.mine && !h.busy && (Math.abs(h.dy) > 56 || (Math.abs(h.dy) > 22 && Math.abs(h.dy) / (performance.now() - h.t) > .35))) step(Math.sign(h.dy)); }; on(window, 'touchend', up); on(window, 'touchcancel', up);
      on(window, 'keydown', e => { if (!home() || e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input,textarea')) return; const k = e.key, d = k === ' ' ? (e.target.closest('a,button') ? 0 : e.shiftKey ? -1 : 1) : { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[k]; if (d) { e.preventDefault(); if (!e.repeat || !busy) step(d); } if (k === 'Home' || k === 'End') { e.preventDefault(); go(k === 'Home' ? 0 : last, true); } });
      S[at].classList.add('on'); chapter(); arrive(S[at], 200, (S[at].dataset.move || '').split('.')[1] || 'rise'); const first = at, t = setTimeout(() => { if (at === first && !busy) S[at].classList.add('said'); }, 900); keep(() => clearTimeout(t));
      on(board, 'click', e => { const p = e.target.closest('.pic'); if (p && !e.target.closest('a,button,video')) { p.going && p.going(); picture(p, 0, keep); } }); // click a picture and it plays again
    }
    if (story && calm) { // the still version says why it is still, and how to change that
      const n = put($('.stage', S[0]), make('div', 'why')), p = put(n, make('p')), b = put(n, make('button', 'ask')); p.textContent = less && !chose ? 'This is the still version, because this computer is set to show less movement.' : 'You turned the movement off, so this is the still version.'; b.type = 'button'; b.textContent = 'Play the full version'; b.onclick = () => choose('on');
    }
    const by = $('.by', board); if (by) { const b = make('button'); b.type = 'button'; b.textContent = calm ? 'Turn movement on' : 'Turn movement off'; b.onclick = () => choose(calm ? 'on' : 'off'); by.insertBefore(b, $('span', by)); } // a small switch at the very bottom of every page

    /* "Read it in full": one part at a time */
    if (sheet) {
      const C = $$('.ch', sheet), B = $$('.toc button:not(.x)', sheet), rest = () => { const L = []; for (let e = sheet; e !== document.body; e = e.parentElement) for (const o of e.parentElement.children) if (o !== e && !/^(SCRIPT|STYLE)$/.test(o.tagName)) L.push(o); return L; }; let part = 0;
      const see = i => { part = clamp(i, 0, C.length - 1); C.forEach((c, j) => c.classList.toggle('now', j === part)); B.forEach((b, j) => j === part ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); sheet.scrollTop = 0; B[part]?.scrollIntoView({ block: 'nearest', inline: 'center' }); };
      const shut = () => { Snd().shut(); sheet.classList.remove('open'); root.classList.remove('reading'); rest().forEach(e => e.inert = false); more?.focus({ preventScroll: true }); }, bye = () => { shut(); if (!PAGES && history.state?.sheet) history.back(); };
      if (more) on(more, 'click', () => { Snd().open(); sheet.classList.add('open'); root.classList.add('reading'); rest().forEach(e => e.inert = true); see(calm ? 0 : +(S[at]?.dataset.part || 0)); $('.x', sheet)?.focus({ preventScroll: true }); if (!PAGES) history.pushState({ ...history.state, sheet: 1 }, ''); });
      B.forEach((b, i) => on(b, 'click', () => see(i))); $$('.x', sheet).forEach(b => on(b, 'click', bye)); $$('.nxt', sheet).forEach(b => on(b, 'click', () => part < C.length - 1 ? see(part + 1) : bye()));
      on(window, 'keydown', e => { if (!sheet.classList.contains('open')) return; if (e.key === 'Escape') bye(); if (e.key === 'ArrowRight') see(part + 1); if (e.key === 'ArrowLeft') see(part - 1); }); keep(() => root.classList.remove('reading')); me.shut = () => { if (!sheet.classList.contains('open')) return false; shut(); return true; };
    }

    /* small things on single pages */
    $$('.ab', board).forEach(q => { const B = $$('button', q), P = $$('.ans', q.parentElement), pick = i => { B.forEach((b, j) => b.setAttribute('aria-pressed', j === i)); P.forEach((p, j) => p.classList.toggle('now', j === i + 1)); }; B.forEach((b, i) => on(b, 'click', () => pick(i))); P[0]?.classList.add('now'); });
    const reel = $('.reel', board), trk = reel && $('.trk', reel); if (reel && !calm) { flag(reel, 'reeling'); const size = () => reel.style.height = trk.scrollWidth - root.clientWidth + innerHeight + 'px', move = () => { const r = reel.getBoundingClientRect(); trk.style.transform = `translate3d(${-clamp(-r.top, 0, r.height - innerHeight)}px,0,0)`; }; size(); move(); on(window, 'scroll', move, { passive: true }); on(window, 'resize', size); }
    logbook(board, on, keep);
    if (story && window.Glass) Glass.play(board, { S, story, calm, keep, on, put, make, sheet, at: () => at });
    tone(); show();
    me.end = () => { [...undo].reverse().forEach(f => { try { f(); } catch (e) { } }); board.getAnimations?.({ subtree: true }).forEach(a => a.cancel()); };
    return me;
  }

  /* ---- the logbook: one week at a time, or all of them ---- */
  function logbook(board, on, keep) {
    const b = $('.log', board); if (!b) return; const row = $('.ws', b), W = $$('.wk', b), L = $$('.wks a', b), all = $('#all'), pv = $('#pv'), nw = $('#nw'), pr = $('#print'), id = e => +e.id.slice(5); let k = 0, every = false;
    for (let n = L.length + 1; n <= +row.dataset.all; n++) { const i = document.createElement('i'); i.textContent = n; i.setAttribute('aria-hidden', 'true'); row.append(i); }
    if (!calm) { b.classList.add('soft'); const o = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { e.target.classList.add('seen'); o.unobserve(e.target); } }), { rootMargin: '0px 0px -7% 0px' }); $$('.wk .it,.wk .learn li,.wk .boss>*,.wk h3', b).forEach(e => o.observe(e)); keep(() => o.disconnect()); }
    const mark = () => { L.forEach((a, i) => i === k ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); const a = L[k]; row.scrollTo({ left: a.offsetLeft - row.clientWidth / 2 + a.offsetWidth / 2, behavior: calm ? 'auto' : 'smooth' }); };
    const show = (i, go) => {
      k = clamp(i, 0, W.length - 1); W.forEach((e, j) => e.hidden = !every && j !== k); const m = $('.more-weeks', b); if (m) m.hidden = !every && k < W.length - 1; pv.textContent = k ? '← Week ' + id(W[k - 1]) : ''; nw.textContent = k < W.length - 1 ? 'Week ' + id(W[k + 1]) + ' →' : ''; pv.hidden = every || !k; nw.hidden = every || k === W.length - 1; mark(); if (!go) return;
      const q = $('.wks', b), y = (every ? W[k] : $('.book', b)).getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(q).top) - q.offsetHeight + 1; scrollTo({ top: y, behavior: calm || !every ? 'auto' : 'smooth' }); if (!PAGES) { history.replaceState(history.state, '', '#' + W[k].id); here = location.href; }
    };
    L.forEach((a, i) => a.onclick = e => { e.preventDefault(); show(i, true); }); pv.onclick = () => show(k - 1, true); nw.onclick = () => show(k + 1, true); if (window.HOSTED) pr.remove(); else pr.onclick = () => print();
    all.onclick = () => { every = !every; all.setAttribute('aria-pressed', every); all.textContent = every ? 'Show one week' : 'Show all weeks'; b.classList.toggle('every', every); show(k, true); };
    on(window, 'scroll', () => { if (!every) return; let i = 0; W.forEach((e, j) => { if (e.getBoundingClientRect().top < innerHeight * .4) i = j; }); if (i !== k) { k = i; mark(); } }, { passive: true });
    const m = /#week-(\d+)/.exec(PAGES ? '' : location.hash); show(m ? W.findIndex(e => id(e) === +m[1]) : 0); if (m) requestAnimationFrame(() => show(k, true));
  }

  /* ---- moving between pages: dark glass closes over the old one, and opens on the new one ---- */
  const nameOf = p => p === 'index.html' ? '' : p.replace(/\.html$/, '').replace(/\//g, '-'), pathOf = h => { h = decodeURI(h.replace(/^#/, '')); return PAGES[h] ? h : Object.keys(PAGES).find(p => nameOf(p) === h) || 'index.html'; };
  const veil = document.createElement('div'); veil.className = 'veil'; document.body.append(veil); const seen = {}; let page = null, here = PAGES ? pathOf(location.hash) : location.href, moving = false, quiet = false;
  const sweep = (from, to, x, y, ms) => { const r = Math.hypot(innerWidth, innerHeight) * 1.05; return veil.animate([{ clipPath: `circle(${from * r}px at ${x}px ${y}px)` }, { clipPath: `circle(${to * r}px at ${x}px ${y}px)` }], { duration: ms, easing: to ? 'cubic-bezier(.6,0,.3,1)' : 'cubic-bezier(.7,0,.25,1)', fill: 'forwards' }); }, done = a => a ? a.finished.catch(() => { }) : null;
  function arrive({ y = 0, u = 0 } = {}) { scrollTo(0, y); page = play($('.board'), u); if (y) scrollTo(0, y); }
  const swapIn = html => { const doc = new DOMParser().parseFromString(html, 'text/html'); document.title = doc.title; $('#page').innerHTML = $('#page', doc).innerHTML; return need($('.board').dataset.moves); };
  async function open(path, { x = innerWidth / 2, y = innerHeight / 2, push = true, top } = {}) {
    if (moving) return; moving = true; if (page) seen[here] = { y: scrollY, u: page.at }; let text = PAGES ? PAGES[path] : null; const cover = calm ? null : sweep(0, 1, x, y, 440);
    if (!text) { try { const r = await fetch(path); if (!r.ok) throw 0; text = await r.text(); } catch (e) { location.href = path; return; } }
    await done(cover); page?.end(); if (push && !PAGES) history.pushState({}, '', path); if (PAGES && pathOf(location.hash) !== path) { quiet = true; location.hash = nameOf(path); } here = path; await soon(swapIn(text), 500);
    arrive(top); moving = false; const m = $('#main'); m.tabIndex = -1; m.focus({ preventScroll: true }); if (!calm) { const a = sweep(1, 0, innerWidth / 2, innerHeight / 2, 620); cover.cancel(); await done(a); a.cancel(); }
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target || /^(mailto|tel|https?):/.test(a.getAttribute('href')) || a.getAttribute('href')[0] === '#') return;
    if (!PAGES && location.protocol === 'file:') return; e.preventDefault(); const path = PAGES ? new URL(a.getAttribute('href'), 'http://x/' + here).pathname.slice(1) : a.href;
    if (path === here || path === location.href) { scrollTo(0, 0); if (page.at) page.go(0, true); return; } open(path, { x: e.clientX || innerWidth / 2, y: e.clientY || innerHeight / 2 });
  });
  if (PAGES) addEventListener('hashchange', () => { if (quiet) { quiet = false; return; } const p = pathOf(location.hash); if (p !== here) open(p, { push: false, top: seen[p] }); });
  else { history.scrollRestoration = 'manual'; addEventListener('popstate', () => { if (!history.state?.sheet && page?.shut?.()) return; if (location.href !== here) open(location.href, { push: false, top: seen[location.href] }); }); addEventListener('pagehide', () => box('sessionStorage', 'at ' + location.href, JSON.stringify({ y: scrollY, u: page ? page.at : 0 }))); }
  addEventListener('pageshow', e => { if (e.persisted) { moving = false; veil.getAnimations().forEach(a => a.cancel()); } });

  /* ---- begin ---- */
  if (PAGES && here !== 'index.html' && PAGES[here]) swapIn(PAGES[here]);
  const kind = performance.getEntriesByType?.('navigation')[0]?.type, kept = !PAGES && kind !== 'navigate' ? JSON.parse(box('sessionStorage', 'at ' + location.href) || 'null') || undefined : undefined;
  soon(Promise.all([document.fonts?.load('500 16px Onest'), need($('.board').dataset.moves)]), 1200).catch(() => { }).then(() => { arrive(kept); root.classList.add('ready'); });
  window.Site = { open, step: d => page.step(d), go: (i, far) => page.go(i, far), get page() { return page; }, get at() { return page ? page.at : 0; }, get last() { return page ? page.last : 0; }, get here() { return here; }, get busy() { return moving || !page || page.busy; } };
})();
