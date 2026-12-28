/* site.js: everything that moves or can be clicked. You never need to edit this file.
   Every word, shape and colour lives in the .html pages. This file only moves what is really there. */
(() => {
  const root = document.documentElement, $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const N = x => +x.toFixed(2);
  const PAGES = window.PAGES, { SMALL, SIDE } = window.Glass || { SMALL: matchMedia('(max-width:820px)'), SIDE: matchMedia('not all') }; // PAGES: only when the whole site is packed into one file
  const silent = { on: false, set() { }, move() { }, land() { }, cue() { }, tap() { }, open() { }, shut() { } }, Snd = () => window.Sound || silent;

  /* Movement: some computers ask websites for less of it, and then the pages stay still. Anyone can switch it on or off, and the site remembers. */
  const box = (store, k, v) => { try { if (v != null) window[store].setItem(k, v); return window[store].getItem(k); } catch (e) { return null; } };
  const less = matchMedia('(prefers-reduced-motion: reduce)').matches, asked = new URLSearchParams(location.search).get('move'), chose = asked || box('localStorage', 'move'), calm = chose ? chose === 'off' : less; root.classList.toggle('move', !calm);
  const choose = v => { if (box('localStorage', 'move', v) === v && !asked) location.reload(); else { const u = new URL(location.href); u.searchParams.set('move', v); location.replace(u); } };

  /* ---- the pictures. data-in="what start length sound" says what a piece does when you arrive. The rest is how that looks. ---- */
  const SOFT = 'cubic-bezier(.2,.85,.25,1)', SPRING = 'cubic-bezier(.3,1.5,.55,1)', INK = 'cubic-bezier(.5,.05,.2,1)', via = (...L) => L.map((t, i) => ({ transform: t, offset: i / (L.length - 1), easing: 'ease-in-out' })), move = (from, ease = SOFT) => ({ k: [{ transform: from }, { transform: 'none' }], ease, fade: true });
  const IN = {
    fade: () => ({ k: [], ease: 'ease-out', fade: true }), up: () => move('translateY(46px) scale(.96)'), down: () => move('translateY(-46px) scale(.96)'), left: () => move('translateX(-44px)'), right: () => move('translateX(44px)'), rise: () => move('translateY(120px) scale(.84)', SPRING), drop: () => move('translateY(-170px) rotate(-9deg)', SPRING), slidein: () => move('translate(150px,110px) rotate(16deg) scale(1.12)', SPRING),
    pop: () => ({ ...move('scale(0)', SPRING), quick: true }), sprout: () => ({ k: [{ transform: 'rotate(38deg) scale(0)' }, { transform: 'none' }], ease: SPRING }), grow: () => ({ k: [{ transform: 'scaleY(0)' }, { transform: 'none' }], ease: 'cubic-bezier(.25,1.2,.4,1)' }), wide: () => ({ k: [{ transform: 'scaleX(0)' }, { transform: 'none' }], ease: SOFT }),
    swing: () => ({ k: via('rotate(13deg)', 'rotate(-8deg)', 'rotate(4.5deg)', 'rotate(-2deg)', 'none') }), beat: () => ({ k: via('none', 'scale(1.13)', 'none', 'scale(1.1)', 'none') }), flash: () => ({ k: via('none', 'scale(1.16)', 'none', 'scale(1.16)', 'none') }), shout: () => ({ k: via('none', 'rotate(-3deg) scale(1.05)', 'none', 'rotate(-3deg) scale(1.05)', 'none', 'rotate(-3deg) scale(1.05)', 'none') }), lens: () => ({ k: via('none', 'scale(.55)', 'none', 'none', 'scale(.55)', 'none') }), hinge: () => ({ k: via('perspective(900px) rotateY(-92deg)', 'perspective(900px) rotateY(24deg)', 'perspective(900px) rotateY(-10deg)', 'none') }),
    door: () => ({ k: [{ transform: 'scaleX(3.12) skewY(-15deg)' }, { transform: 'none' }], ease: 'cubic-bezier(.6,.05,.2,1)' }), page: () => ({ k: [{ transform: 'perspective(1500px) rotateY(82deg) scaleY(.96)' }, { transform: 'none' }], ease: SOFT }), turn: () => ({ k: [{ transform: 'rotate(-360deg)' }, { transform: 'rotate(0deg)' }], ease: 'linear' }), spill: () => ({ k: [], ease: 'ease-out', fade: true }),
    load: () => ({ k: [-100, -86, -74, -58, -43, -26, -9, 0].map((x, i) => ({ transform: `translateX(${x}%)`, offset: i / 7, easing: 'cubic-bezier(.7,0,.2,1)' })) }), fill: () => ({ k: [{ clipPath: 'inset(100% -4% -4% -4%)' }, { clipPath: 'inset(-4% -4% -4% -4%)' }], ease: 'cubic-bezier(.45,.05,.3,1)' }), draw: () => ({ k: [{ strokeDasharray: '1 1.2', strokeDashoffset: 1.04 }, { strokeDasharray: '1 1.2', strokeDashoffset: 0 }], ease: INK }),
    type: e => ({ k: [{ clipPath: 'inset(-20% 100% -20% 0)' }, { clipPath: 'inset(-20% -2% -20% 0)' }], ease: `steps(${Math.max(3, e.textContent.trim().length)})` }), blink: () => ({ k: [{ opacity: 1 }, { opacity: 1, offset: .5 }, { opacity: 0, offset: .52 }, { opacity: 0 }], each: 900 }), pie: () => ({ k: [{ '--pie': 0 }, { '--pie': 1 }], ease: 'linear' }), until: () => ({ k: [{ opacity: 1 }, { opacity: 1 }], }), count: () => ({ k: [] })
  };
  const AGAIN = { load: [7, .22], clock: [7, .3], flip: [14, .13], clip: [3, .68], beat: [2, .6], shutter: [2, .9] }; // sounds that are heard more than once
  function picture(pic, delay, keep) {
    if (calm) return; const all = [], counts = [], cues = [], heard = {}, pan = innerWidth < innerHeight * .8 ? 0 : .3; let end = 0, raf = 0, dead = false;
    const ring = (t, name, n) => cues.push(setTimeout(() => Snd().cue(name, n, pan), delay + t * 1000));
    for (const e of $$('[data-in]', pic)) {
      const [what, at, len, sound] = e.dataset.in.split(' '), g = IN[what]?.(e); if (!g) continue; const t = +at * 1000, T = +len * 1000, o = { delay: delay + t, duration: T, fill: 'backwards', easing: g.ease || 'linear' }, bit = e.classList.contains('bit'); end = Math.max(end, t + T);
      if (what === 'draw') e.setAttribute('pathLength', 1); if (what === 'pie') { e.style.maskImage = e.style.webkitMaskImage = 'conic-gradient(#000 calc(var(--pie)*360deg),transparent calc(var(--pie)*360deg + .6deg))'; all.push({ cancel() { e.style.maskImage = e.style.webkitMaskImage = ''; } }); }
      if (g.k.length) all.push(e.animate(g.k, g.each ? { ...o, duration: g.each, iterations: Math.round(T / g.each) } : o)); if (g.fade && !bit) all.push(e.animate([{ opacity: 0 }, { opacity: 1 }], { ...o, duration: Math.min(T, g.quick ? 160 : 380), easing: 'ease-out' }));
      if (what === 'count' || what === 'until') { const x = $(':scope>div', e)?.firstChild || e.firstChild, mine = x.data, v = +mine.replace(/\D/g, ''); counts.push(n => { const q = clamp((n - t) / T), s = what === 'until' ? String(Math.max(1, v - Math.floor(q * v))) : q >= 1 ? mine : Math.round(v * (1 - Math.pow(1 - q, 4))).toLocaleString('en'); if (x.data !== s) x.data = s; }); all.push({ cancel() { x.data = mine; } }); }
      if (sound) { const [times, gap] = sound === 'key' ? [e.textContent.trim().length, +len / e.textContent.trim().length] : AGAIN[sound] || [1, 0]; for (let i = 0; i < times; i++) ring(+at + i * gap, sound, heard[sound] = (heard[sound] ?? -1) + 1); }
    }
    const t0 = performance.now() + delay, tick = n => { if (dead) return; counts.forEach(f => f(Math.max(0, n - t0))); if (n - t0 < end) raf = requestAnimationFrame(tick); }; if (counts.length) { counts.forEach(f => f(0)); raf = requestAnimationFrame(tick); }
    const bye = setTimeout(() => stop(), delay + end + 80); function stop() { if (dead) return; dead = true; cancelAnimationFrame(raf); cues.forEach(clearTimeout); clearTimeout(bye); all.forEach(a => a.cancel()); pic.going = null; } pic.going = stop; keep(stop);
  }

  /* ---- one page ---- */
  function play(board, from = 0) {
    const undo = new Set(), keep = f => undo.add(f), on = (t, e, f, o) => { t.addEventListener(e, f, o); keep(() => t.removeEventListener(e, f, o)); }, flag = (e, c) => e.classList.add(c), put = (p, e) => { p.append(e); return e; }, make = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
    const story = $('.story', board), S = story ? $$('.scr', story) : [], nav = $('.nav', board), next = $('.next', board), more = $('.more', board), sheet = $('.sheet', board), after = $$('.after,.end,.log', board), last = S.length - 1; let at = clamp(from, 0, Math.max(0, last)), busy = false, queue = 0, landed = 0;
    const me = { go: (i, far) => go(i, far), step: d => step(d), last, get at() { return at; }, get busy() { return busy; }, get trip() { return trip; } };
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
    const tint = e => { for (; e && e !== document; e = e.parentElement) { const c = (e.matches('.scr') ? e.style : getComputedStyle(e)).backgroundColor.match(/[\d.]+/g); if (c && (c.length < 4 || +c[3] > .5)) { const [r, g, b] = c; return .3 * r + .59 * g + .11 * b < 90 ? 'black' : r > 220 && b < 90 && g < 160 ? 'orange' : 'white'; } } return 'white'; };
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
    const draw = (s, delay) => $$('.pic', s).forEach(p => { p.going && p.going(); picture(p, delay, keep); });
    /* the screen after this one waits, out of sight, so the computer has already drawn it when you leave */
    const ready = () => { S.forEach((s, i) => { const y = i === at + 1; s.classList.toggle('near', y); y ? s.setAttribute('aria-hidden', 'true') : s.removeAttribute('aria-hidden'); if (y || i === at) Fly.mark(s); }); };
    let trip = null, light = null;
    function leave(A, B, how, rev, far) { // A: the screen you leave, or nothing when the page opens. how: the words in data-move
      const W = how.split(' '), first = rev ? B : A, name = Fly.WAY[W[0]] ? W[0] : 'dive', pic = first && W.includes('pic') && $('.pic', first), p = pic && pic.getBoundingClientRect(), box = story.getBoundingClientRect(), focus = !first ? null : p ? { x: p.left - box.left + p.width / 2, y: p.top - box.top + p.height / 2 } : dot(first);
      trip = Fly.travel({ story, a: A, b: B, name, k: W.includes('left') ? -1 : 1, v: W.includes('up') ? -1 : 1, rev, focus, speed: far ? .85 : 1 }); if (!A) trip.enter = true; light?.trip(trip, first || B, rev ? A : B); return trip;
    }
    const arrived = B => { trip?.tidy(); trip = null; light?.trip(null); S.forEach(s => s.classList.toggle('on', s === B)); board.classList.remove('turning'); busy = false; landed = performance.now(); ready(); tone(); show(); if (queue) { const d = queue; queue = 0; step(d); } };
    function go(j, far) {
      j = clamp(j, 0, last); if (busy || j === at || !S[j]) return; const rev = j < at, A = S[at], B = S[j], F = rev ? A : B, how = far ? 'dive' : F.dataset.move || 'dive';
      busy = true; at = j; B.classList.remove('near'); B.classList.add('on'); $$('.pic', A).forEach(p => p.going && p.going()); board.classList.add('turning'); chapter(); const J = leave(A, B, how, rev, far), T = J.T; Snd().move({ move: J.name, T, cue: F.dataset.cue || '' }, (rev ? -1 : 1) * J.k);
      draw(B, T * .5); setTimeout(show, T * .5); clearTimeout(tm); tm = setTimeout(() => { Snd().land(j, { pic: $('.pic', S[j]), cue: F.dataset.cue || '' }); arrived(B); tell(); }, T + 20); setTimeout(tone, T * .5);
    }
    let tm = 0; keep(() => clearTimeout(tm));
    const step = d => { if (busy) { queue = d; return; } if (d > 0 && at === last) { const e = after.find(e => e.getClientRects().length); if (e) e.scrollIntoView({ behavior: 'smooth' }); return; } go(at + d); };
    const news = story && !calm ? put(board, make('p', 'sr')) : null; if (news) news.setAttribute('aria-live', 'polite'); const tell = () => { if (news) news.textContent = $$('.k,.t,.s', S[at]).map(e => e.textContent.replace(/\s+/g, ' ').trim()).join('. '); }; // people who listen to pages hear each new screen

    /* the row at the bottom: where you are, how much is left, and a way to skip ahead */
    let parts = [], chap = null; if (story && !calm) { S.forEach((s, i) => { const k = $('.k', s)?.textContent.trim(), l = parts[parts.length - 1]; if (l && !l.name) { l.name = k || ''; l.b = i; } else if (!l || (k && k !== l.name)) parts.push({ name: k || '', a: i, b: i }); else l.b = i; }); if (parts.length > 2) { chap = put(board, make('nav', 'chap')); chap.setAttribute('aria-label', 'Parts of this story'); parts.forEach(p => { const b = make('button', ''); b.type = 'button'; b.style.setProperty('--n', p.b - p.a + 1); b.append(make('i', ''), make('span', '')); b.lastChild.textContent = p.name; b.onclick = () => go(p.a, true); chap.append(b); }); } }
    function chapter() { if (!chap) return; const n = parts.findIndex(p => at >= p.a && at <= p.b); [...chap.children].forEach((b, j) => { const p = parts[j]; b.style.setProperty('--f', j < n ? 1 : j > n ? 0 : (at - p.a + 1) / (p.b - p.a + 1)); if (j === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }); }

    if (story && !calm) {
      if (next) on(next, 'click', () => step(1)); let w = { t: -1e4 }, hand = null;
      on(window, 'wheel', e => { if (e.ctrlKey) return; const now = performance.now(), d = e.deltaY * (e.deltaMode === 1 ? 34 : e.deltaMode === 2 ? innerHeight : 1), m = Math.abs(d); if (m < Math.abs(e.deltaX)) return; if (now - w.t > 190) w = { mine: home(), used: false, sum: 0, soft: 0, new: !busy }; w.t = now; if (!w.mine || !home()) return; if (d > 0 && at === last && !busy && !w.used) { w.mine = false; return; } e.preventDefault(); if (busy || (!w.new && now - landed < 260)) { w.used = true; w.soft = w.soft ? w.soft * .7 + m * .3 : m; w.sum = 0; return; } if (w.used) { const fresh = m > w.soft * 2.2 + 18, notch = m > 60 && m === w.m && now - landed > 700; w.soft = w.soft * .7 + m * .3; w.m = m; if (!fresh && !notch) return; w.used = false; w.sum = 0; } w.m = m; w.sum += d; if (Math.abs(w.sum) >= 50) { w.used = true; w.soft = m; step(Math.sign(w.sum)); } }, { passive: false });
      on(window, 'touchstart', e => { hand = e.touches.length === 1 && home() && !e.target.closest('.nav') ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: performance.now(), busy } : null; }, { passive: true });
      on(window, 'touchmove', e => { if (!hand) return; const dy = hand.y - e.touches[0].clientY, dx = hand.x - e.touches[0].clientX; if (!hand.mine) { if (Math.hypot(dx, dy) < 5) return; if (Math.abs(dx) > Math.abs(dy) || (!hand.busy && ((dy < 0 && !at) || (dy > 0 && at === last)))) { hand = null; return; } hand.mine = true; } if (e.cancelable) e.preventDefault(); hand.dy = dy; if (!hand.busy) S[at].style.translate = `0 ${N(-dy * .22)}px ${N(Math.min(260, dy * .9))}px`; }, { passive: false });
      const up = () => { const h = hand; hand = null; if (h && h.mine && !h.busy) { const s = S[at], from = s.style.translate; s.style.translate = ''; s.animate([{ translate: from || '0px 0px 0px' }, { translate: '0px 0px 0px' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1)' }); } if (h && h.mine && !h.busy && (Math.abs(h.dy) > 56 || (Math.abs(h.dy) > 22 && Math.abs(h.dy) / (performance.now() - h.t) > .35))) step(Math.sign(h.dy)); }; on(window, 'touchend', up); on(window, 'touchcancel', up);
      on(window, 'keydown', e => { if (!home() || e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input,textarea')) return; const k = e.key, d = k === ' ' ? (e.target.closest('a,button') ? 0 : e.shiftKey ? -1 : 1) : { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[k]; if (d) { e.preventDefault(); if (!e.repeat || !busy) step(d); } if (k === 'Home' || k === 'End') { e.preventDefault(); go(k === 'Home' ? 0 : last, true); } });
      S[at].classList.add('on'); chapter(); busy = true; if (window.Glass) light = Glass.play(board, { S, story, calm, keep, on, put, make, sheet, at: () => at }); const J = leave(null, S[at], 'dive', false); draw(S[at], J.T * .45); tm = setTimeout(() => arrived(S[at]), J.T + 20); keep(() => { trip?.tidy(); trip = null; });
      on(board, 'click', e => { const p = e.target.closest('.pic'); if (p && !busy && !e.target.closest('a,button,video')) { p.going && p.going(); Fly.burst(p); picture(p, 260, keep); } }); // click a picture and it plays again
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
  const swapIn = html => { const doc = new DOMParser().parseFromString(html, 'text/html'); document.title = doc.title; $('#page').innerHTML = $('#page', doc).innerHTML; };
  async function open(path, { x = innerWidth / 2, y = innerHeight / 2, push = true, top } = {}) {
    if (moving) return; moving = true; if (page) seen[here] = { y: scrollY, u: page.at }; let text = PAGES ? PAGES[path] : null; const cover = calm ? null : sweep(0, 1, x, y, 440);
    if (!text) { try { const r = await fetch(path); if (!r.ok) throw 0; text = await r.text(); } catch (e) { location.href = path; return; } }
    await done(cover); page?.end(); if (push && !PAGES) history.pushState({}, '', path); if (PAGES && pathOf(location.hash) !== path) { quiet = true; location.hash = nameOf(path); } here = path; swapIn(text);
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
  Promise.race([document.fonts?.load('500 16px Onest'), new Promise(r => setTimeout(r, 1200))]).catch(() => { }).then(() => { arrive(kept); root.classList.add('ready'); });
  window.Site = { open, step: d => page.step(d), go: (i, far) => page.go(i, far), get page() { return page; }, get at() { return page ? page.at : 0; }, get last() { return page ? page.last : 0; }, get here() { return here; }, get trip() { return page && page.trip; }, get busy() { return moving || !page || page.busy; } };
})();
