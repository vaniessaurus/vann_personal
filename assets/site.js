/* site.js: the menu, the "read it in full" pages, and moving between pages.
   You never need to edit this file. The words live in the .html pages. */
(() => {
  const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], root = document.documentElement;
  /* Movement: some computers ask websites for less of it, and then the pages stay still. Anyone can switch it on or off, and the site remembers. */
  const box = (store, k, v) => { try { if (v != null) window[store].setItem(k, v); return window[store].getItem(k); } catch (e) { return null; } };
  const less = matchMedia('(prefers-reduced-motion: reduce)').matches, asked = new URLSearchParams(location.search).get('move'), chose = asked || box('localStorage', 'move'), calm = chose ? chose === 'off' : less;
  const choose = v => { if (box('localStorage', 'move', v) === v && !asked) location.reload(); else { const u = new URL(location.href); u.searchParams.set('move', v); location.replace(u); } };
  const PAGES = window.PAGES, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const nameOf = p => p === 'index.html' ? '' : p.replace(/\.html$/, '').replace(/\//g, '-'), pathOf = h => { h = decodeURI(h.replace(/^#/, '')); return PAGES[h] ? h : Object.keys(PAGES).find(p => nameOf(p) === h) || 'index.html'; }; // when the whole site is one file, #projects-spm is a page
  let here = PAGES ? pathOf(location.hash) : location.pathname, story, frames = [], at = 0, cur = -1, busy = false, live = false, wide = 0;

  /* ---- the canvas and the parts that stay put while pages change ---- */
  const make = (tag, id, cls) => { const e = document.createElement(tag); e.id = id; if (cls) e.className = cls; document.body.append(e); return e; };
  const cv = document.createElement('canvas'); cv.id = 'space'; cv.setAttribute('aria-hidden', 'true'); document.body.prepend(cv);
  const veil = make('div', 'veil'); make('div', 'svh');
  const next = make('button', 'next'); next.type = 'button'; next.setAttribute('aria-label', 'Next line'); next.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30.5"/><path d="M32 23v18M25 34.5l7 7 7-7"/></svg>';
  const lab = make('p', 'lab'); lab.setAttribute('aria-hidden', 'true'); const chap = make('nav', 'chap'); chap.setAttribute('aria-label', 'Parts of this story'); let parts = [];
  let why = calm ? (less && !chose ? 'less' : 'off') : 'graphics', code = '';
  try { live = !calm && !!window.Space && box('sessionStorage', 'lost') !== 'yes' && Space.boot(cv); } catch (e) { live = false; why = 'error'; code = String(e.message || e).replace(/\s+/g, ' ').slice(0, 140); console.warn(e); }
  if (live) { root.classList.add('live'); Space.lost = () => { box('sessionStorage', 'lost', 'yes'); location.reload(); }; } else { root.classList.add('simple'); cv.remove(); next.remove(); lab.remove(); chap.remove(); }

  /* ---- a story: one scroll, swipe or key press is one page. It moves, it lands, and it holds. ---- */
  const last = () => frames.length - 1, home = () => live && story && scrollY < 4 && !document.querySelector('dialog[open]') && !root.classList.contains('menu');
  let above = '', leaping = 0, landed = 0, queue = 0, w = { t: -1e4 }, rel, hand = null;
  function scrolled() {
    tone(); if (!live || !story) return; const past = scrollY; for (const e of [next, lab, chap]) e.classList.toggle('off', past > innerHeight * .2); $('.more')?.classList.toggle('off', past > innerHeight * .2); Space.cover(past > innerHeight * 1.05);
  }
  function step(d) { // one page forward or back
    if (leaping) return; if (Space.moving) { queue = d; return; } if (d > 0 && at === last()) { $$('.after,.end').find(e => e.getClientRects().length).scrollIntoView({ behavior: 'smooth' }); return; }
    const i = clamp(at + d, 0, last()); if (i === at) { Space.pull(0); return; } at = i; Space.go(i); leaving(i, d);
  }
  function leaving(i, d) { // the small words above the line stay put while a part of the story lasts
    const s = frames[i], name = s.f.querySelector('.k')?.textContent || ''; if (name !== lab.textContent || s.cover) lab.classList.remove('on'); Sound.move(s, d); bar(i);
  }
  const partOf = i => parts.findIndex(p => i >= p.a && i <= p.b);
  function chapters() { // the row at the bottom: where you are, how much is left, and a way to skip ahead
    parts = []; frames.forEach((s, i) => { const k = s.f.querySelector('.k')?.textContent, l = parts[parts.length - 1]; if (l && !l.name) { l.name = k || ''; l.b = i; } else if (!l || (k && k !== l.name)) parts.push({ name: k || '', a: i, b: i }); else l.b = i; });
    chap.hidden = !story || parts.length < 3; chap.innerHTML = parts.map((p, i) => `<button type="button" style="--n:${p.b - p.a + 1}"><i></i><span></span></button>`).join(''); $$('button', chap).forEach((b, i) => { $('span', b).textContent = parts[i].name; b.onclick = () => leap(parts[i].a); });
  }
  function bar(i) { const n = partOf(i); $$('button', chap).forEach((b, j) => { const p = parts[j]; b.style.setProperty('--f', j < n ? 1 : j > n ? 0 : (i - p.a + 1) / (p.b - p.a + 1)); if (j === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }); }
  function leap(i) { // straight to another part, without running through everything in between
    if (i === at || leaping) return; leaping = 1; queue = 0; cv.classList.add('dim'); lab.classList.remove('on'); frames.forEach(o => { o.f.on = false; o.f.classList.remove('on'); }); bar(i); setTimeout(() => { at = i; Space.jump(i, .8); Sound.move(frames[i], 1); cv.classList.remove('dim'); leaping = 0; }, 240);
  }
  if (live) Space.land = () => { landed = performance.now(); Sound.land(at, frames[at]); if (queue) { const d = queue; queue = 0; if (at + d >= 0 && at + d <= last()) step(d); } };
  addEventListener('wheel', e => {
    if (e.ctrlKey || !live || !story) return; const now = performance.now(), d = e.deltaY * (e.deltaMode === 1 ? 34 : e.deltaMode === 2 ? innerHeight : 1), m = Math.abs(d); if (m < Math.abs(e.deltaX)) return;
    if (now - w.t > 190) w = { mine: home(), used: false, sum: 0, soft: 0 }; w.t = now; if (!w.mine || !home()) return; // a scroll that began further down the page never moves the story
    if (d > 0 && at === last() && !Space.moving && !w.used) { w.mine = false; return; } e.preventDefault();
    if (Space.moving || now - landed < 260) { w.used = true; w.soft = w.soft ? w.soft * .7 + m * .3 : m; w.sum = 0; return; }
    if (w.used) { // still the same push. Only a clearly new one counts, so a long flick can't skip a page
      const fresh = m > w.soft * 2.2 + 18, notch = m > 60 && m === w.m && now - landed > 700; w.soft = w.soft * .7 + m * .3; w.m = m; if (!fresh && !notch) return; w.used = false; w.sum = 0;
    }
    w.m = m; w.sum += d; clearTimeout(rel); if (Math.abs(w.sum) >= 50) { w.used = true; w.soft = m; step(Math.sign(w.sum)); } else { Space.pull(w.sum / 50 * .07); rel = setTimeout(() => { w.sum = 0; Space.pull(0); }, 170); }
  }, { passive: false });
  addEventListener('touchstart', e => { hand = e.touches.length === 1 && home() && !e.target.closest('#nav') ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: performance.now(), busy: Space.moving } : null; }, { passive: true });
  addEventListener('touchmove', e => {
    if (!hand) return; if (e.touches.length > 1) { hand = null; Space.pull(0); return; } const dy = hand.y - e.touches[0].clientY, dx = hand.x - e.touches[0].clientX;
    if (!hand.mine) { if (Math.hypot(dx, dy) < 5) return; if (Math.abs(dx) > Math.abs(dy) || (!hand.busy && ((dy < 0 && !at) || (dy > 0 && at === last())))) { hand = null; return; } hand.mine = true; }
    if (e.cancelable) e.preventDefault(); hand.dy = dy; if (!hand.busy) Space.pull(Math.sign(dy) * .2 * (1 - Math.exp(-Math.abs(dy) / 260)));
  }, { passive: false });
  const up = () => { const h = hand; hand = null; if (!h || !h.mine || h.busy) return; const quick = Math.abs(h.dy) / (performance.now() - h.t); if (Math.abs(h.dy) > 56 || (quick > .35 && Math.abs(h.dy) > 22)) step(Math.sign(h.dy)); else Space.pull(0); };
  addEventListener('touchend', up); addEventListener('touchcancel', up);
  function rest({ i, s, off, top, low }) {
    const on = off < .13; if (cur !== i || s.f.on !== on) { frames.forEach(o => { const y = o.f === s.f && on; if (o.f.on !== y) { o.f.on = y; o.f.classList.toggle('on', y); } }); if (on) { Space.place(s); const k = s.f.querySelector('.k'); if (k && s.kpos) { const [a, b, y, ta] = s.kpos; lab.textContent = k.textContent; lab.style.cssText = `left:${a}px;top:${y}px;transform:translateX(${b});text-align:${ta};max-width:${k.style.maxWidth}`; } lab.classList.toggle('on', !!k); } cur = i; }
    if (root.dataset.story !== low || above !== top) { root.dataset.story = low; above = top; tone(); }
  }
  function tone() { // the menu picks the colour that reads best on what is behind it
    let solid = false; const look = y => { let c; for (const e of $$('[data-tone]')) { const r = e.getBoundingClientRect(); if (r.top <= y && r.bottom > y) c = e.dataset.tone; } if (c) { solid = true; return c; } return live ? above || 'white' : 'white'; }, a = look(34); if (root.dataset.top !== a) root.dataset.top = a; root.toggleAttribute('data-solid', solid);
  }
  function layout() {
    wide = root.clientWidth; if (!live) return; frames.forEach(o => { o.f.on = false; o.f.classList.remove('on'); }); Space.build(story); frames = Space.frames(); lab.classList.remove('on'); chapters(); if (!story) return; cur = -1; bar(at); story.style.height = $('#svh').offsetHeight + 'px';
  }
  next.onclick = () => step(1);
  addEventListener('scroll', scrolled, { passive: true });
  addEventListener('resize', () => { if (root.clientWidth !== wide || !matchMedia('(pointer:coarse)').matches) { layout(); if (live && story) { at = Math.min(at, last()); Space.jump(at); } scrolled(); } });
  addEventListener('keydown', e => {
    if (!home() || e.metaKey || e.ctrlKey || e.altKey || e.target.closest('input,textarea')) return; const k = e.key, d = k === ' ' ? (e.target.closest('a,button') ? 0 : e.shiftKey ? -1 : 1) : { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[k];
    if (d) { e.preventDefault(); if (!e.repeat || !Space.moving) step(d); } if (k === 'Home' || k === 'End') { e.preventDefault(); leap(k === 'Home' ? 0 : last()); }
  });
  if (live && matchMedia('(hover:hover)').matches) { addEventListener('pointermove', e => { if (e.pointerType === 'mouse') Space.point(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); }, { passive: true }); document.addEventListener('pointerleave', () => Space.away()); }
  if (live) Space.rest = rest;
  /* the picture makes its own sounds, from the side it is on. Click or tap it, and it plays again. */
  const inside = e => { const s = frames[at], R = s?.pic && s.room; if (!R || !home() || Space.moving || e.target.closest('a,button,nav,dialog')) return false; const x = e.clientX - root.clientWidth / 2, y = cv.clientHeight / 2 - e.clientY; return Math.abs(x - R.x) < R.w / 2 && Math.abs(y - R.y) < R.h / 2; };
  if (live) { Space.cue = (name, n) => Sound.cue(name, n, innerWidth < innerHeight * .8 ? 0 : .3); addEventListener('click', e => { if (inside(e)) Space.replay(at); }); addEventListener('pointermove', e => { if (e.pointerType === 'mouse') root.classList.toggle('again', inside(e)); }, { passive: true }); }

  /* ---- the still version: the same pages and pictures, one under the other. It says why it is still, and how to change that. ---- */
  const WHY = {
    less: ['This is the still version, because this computer is set to show less movement.', 'Play the full version'],
    off: ['You turned the movement off, so this is the still version.', 'Play the full version'],
    graphics: ['This is the still version, because this browser has its graphics turned off. In Chrome, open Settings, then System, turn on “Use graphics acceleration when available”, and click Relaunch.', 'Try again'],
    error: ['This is the still version, because the full one could not start on this computer.', 'Try again'],
  };
  function simple() {
    if (live || !story) return; const F = $$('.f', story), note = document.createElement('div'), b = document.createElement('button'), p = document.createElement('p');
    note.className = 'why'; p.textContent = WHY[why][0] + (code ? ' (' + code + ')' : ''); b.type = 'button'; b.className = 'ask'; b.textContent = WHY[why][1]; b.onclick = () => { box('sessionStorage', 'lost', 'no'); if (calm) choose('on'); else location.reload(); }; note.append(b, p); F[0].append(note);
    F.forEach(f => { const t = $('.t', f); if (f.matches('.ttl') && !/[.,!?…][”"’]?$/.test(t.textContent.trim())) t.insertAdjacentHTML('beforeend', '<b>.</b>'); });
    if (!window.Pictures || !window.Space) return;
    const all = [], draw = o => {
      const w = o.c.clientWidth, h = o.c.clientHeight, q = Math.min(2, devicePixelRatio || 1), W = Math.round(w * q), H = Math.round(h * q), e = 14 * q; if (!W || !H) return; if (o.c.width !== W) o.c.width = W; if (o.c.height !== H) o.c.height = H;
      Pictures.draw(o.p, o.g, W, H, Math.min((W - 2 * e) / 520, (H - 2 * e) / (o.p.high || 480)), Space.colours[o.f.dataset.bg || 'white'], o.t, e);
    };
    const play = o => { cancelAnimationFrame(o.raf); const t0 = performance.now(); let was = -1; const go = n => { if (!o.c.isConnected) return; o.t = Math.max(0, (n - t0) / 1000); for (const [t, name, k] of o.p.cues || []) if (t > was && t <= o.t) Sound.cue(name, k, innerWidth < 820 ? 0 : .3); was = o.t; draw(o); if (o.t < o.p.T) o.raf = requestAnimationFrame(go); }; o.raf = requestAnimationFrame(go); };
    F.forEach(f => {
      if (!f.dataset.picture) return; const c = document.createElement('canvas'); c.className = 'pic'; c.setAttribute('aria-hidden', 'true'); const o = { f, c, g: c.getContext('2d'), p: Pictures.get(f.dataset.picture, Space.things(f), f.dataset), t: calm ? 1e9 : 0 };
      f.classList.add('has'); f.classList.toggle('far', !!o.p.wide); f.append(c); all.push(o); if (!calm) c.onclick = () => play(o);
    });
    const size = () => { if (!all[0]?.c.isConnected) { removeEventListener('resize', size); return; } all.forEach(draw); }; size(); addEventListener('resize', size);
    if (calm || !('IntersectionObserver' in window)) { all.forEach(o => { o.t = 1e9; draw(o); }); return; }
    let k = 0; const io = new IntersectionObserver(l => l.forEach(e => {
      if (!e.isIntersecting) return; const i = F.indexOf(e.target), o = all.find(o => o.f === e.target); if (i !== k) { Sound.move({ move: (e.target.dataset.move || 'in').split('.')[0], T: 1100, cue: e.target.dataset.cue }, i > k ? 1 : -1); k = i; } if (o && !o.t) setTimeout(() => play(o), 250);
    }), { threshold: .55 }); F.forEach(f => io.observe(f));
  }
  function mover() { // a small switch at the very bottom of every page
    const p = $('.by'); if (!p) return; const b = document.createElement('button'); b.type = 'button'; b.textContent = calm ? 'Turn movement on' : 'Turn movement off'; b.onclick = () => choose(calm ? 'on' : 'off'); p.insertBefore(b, $('span', p));
  }

  /* ---- "Read it in full": one part at a time ---- */
  let part = 0;
  function show(d, i, top = true) { const c = $$('.ch', d), b = $$('.cps button', d); part = clamp(i, 0, c.length - 1); c.forEach((e, j) => e.hidden = j !== part); b.forEach((e, j) => j === part ? e.setAttribute('aria-current', 'true') : e.removeAttribute('aria-current')); const n = $('.nxt', d); n.textContent = part < c.length - 1 ? 'Next: ' + b[part + 1].textContent : 'Close'; if (top) $('.bd', d).scrollTop = 0; const p = $('.cps', d), q = b[part]; p.scrollTo({ left: q.offsetLeft - p.clientWidth / 2 + q.offsetWidth / 2, behavior: calm ? 'auto' : 'smooth' }); }
  const shut = d => { if (d.open) { d.close(); root.classList.remove('reading'); } };
  function dialog() {
    const d = $('.sheet'), m = $('.more'); if (!d || !m) return;
    m.onclick = () => { Sound.open(); d.showModal(); root.classList.add('reading'); show(d, live && frames[cur] ? +frames[cur].f.dataset.part : 0); if (!PAGES) history.pushState({ ...history.state, sheet: 1 }, ''); };
    const bye = () => { Sound.shut(); shut(d); if (!PAGES && history.state?.sheet) history.back(); };
    $('.x', d).onclick = bye; d.addEventListener('cancel', e => { e.preventDefault(); bye(); }); d.onclick = e => { if (e.target === d) bye(); };
    $$('.cps button', d).forEach((b, i) => b.onclick = () => show(d, i)); $('.nxt', d).onclick = () => part < $$('.ch', d).length - 1 ? show(d, part + 1) : bye();
    d.onkeydown = e => { if (e.key === 'ArrowRight') show(d, part + 1); if (e.key === 'ArrowLeft') show(d, part - 1); };
  }

  /* ---- the logbook: one week at a time, or all of them ---- */
  function logbook() {
    const b = $('.log'); root.classList.remove('soft'); if (!b) return; const bar = () => root.style.setProperty('--nav', $('#nav').offsetHeight + 'px'); bar(); addEventListener('resize', bar); const row = $('.ws', b); for (let n = $$('a', row).length + 1; n <= +row.dataset.all; n++) { const i = document.createElement('i'); i.textContent = n; i.setAttribute('aria-hidden', 'true'); row.append(i); }
    if (!calm && 'IntersectionObserver' in window) { root.classList.add('soft'); const o = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { e.target.classList.add('seen'); o.unobserve(e.target); } }), { rootMargin: '0px 0px -7% 0px' }); $$('.wk .it,.wk .learn li,.wk .boss>*,.wk h3', b).forEach(e => o.observe(e)); }
    const W = $$('.wk', b), L = $$('.wks a', b), all = $('#all'), pv = $('#pv'), nw = $('#nw'), id = e => +e.id.slice(5); let k = 0, every = false;
    const mark = () => { L.forEach((a, i) => i === k ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); const s = $('.ws', b), a = L[k]; s.scrollTo({ left: a.offsetLeft - s.clientWidth / 2 + a.offsetWidth / 2, top: a.offsetTop - s.clientHeight / 2 + a.offsetHeight / 2, behavior: calm ? 'auto' : 'smooth' }); };
    const show = (i, go) => { k = clamp(i, 0, W.length - 1); W.forEach((e, j) => e.hidden = !every && j !== k); $('.more-weeks', b).hidden = !every && k < W.length - 1; pv.textContent = k ? 'Week ' + id(W[k - 1]) : ''; nw.textContent = k < W.length - 1 ? 'Week ' + id(W[k + 1]) : ''; pv.hidden = every || !k; nw.hidden = every || k === W.length - 1; mark(); if (go) { const y = (every ? W[k] : $('.book', b)).getBoundingClientRect().top + scrollY - $('#nav').offsetHeight - $('.wks', b).offsetHeight + 1; scrollTo({ top: y, behavior: calm || !every ? 'auto' : 'smooth' }); if (!PAGES) { history.replaceState(history.state, '', '#' + W[k].id); here = location.href; } } };
    L.forEach((a, i) => a.onclick = e => { e.preventDefault(); show(i, true); }); pv.onclick = () => show(k - 1, true); nw.onclick = () => show(k + 1, true);
    all.onclick = () => { every = !every; all.setAttribute('aria-pressed', every); all.textContent = every ? 'Show one week' : 'Show all weeks'; b.classList.toggle('every', every); show(k, true); }; const pr = $('#print'); if (window.HOSTED) pr.remove(); else pr.onclick = () => print();
    const spy = () => { if (!b.isConnected) { removeEventListener('scroll', spy); return; } if (!every) return; let i = 0; W.forEach((e, j) => { if (e.getBoundingClientRect().top < innerHeight * .4) i = j; }); if (i !== k) { k = i; mark(); } }; addEventListener('scroll', spy, { passive: true });
    const m = /#week-(\d+)/.exec(location.hash); show(m ? W.findIndex(e => id(e) === +m[1]) : 0); if (m) requestAnimationFrame(() => show(k, true));
  }

  /* ---- sound: always off until someone asks for it ---- */
  function sound() {
    const b = $('#snd'), c = $('.f.ttl .s'); if (!b) return; if (calm) { b.remove(); return; }
    const say = () => { const on = Sound.on; b.setAttribute('aria-pressed', on); b.title = on ? 'Turn sound off' : 'Turn sound on'; const i = $('.ask'); if (i) i.textContent = on ? 'Start' : 'Start with sound'; };
    if (live && story && here.replace(/#.*/, '').match(/(index\.html|\/)$/)) { const i = document.createElement('button'); i.type = 'button'; i.className = 'ask'; c.append(i); i.onclick = () => { if (!Sound.on) Sound.set(true, true); say(); if (!at) step(1); }; } b.onclick = () => { Sound.set(!Sound.on); say(); }; say();
  }
  document.addEventListener('click', e => { const b = e.target.closest('a,button'); if (b && !b.closest('#chap,#snd,.ask,.more,.x') && b !== next) Sound.tap(); }, true);

  /* ---- small things on single pages ---- */
  function extras() {
    const menu = $('#mb'), links = $('#links'); menu.onclick = () => { const o = menu.getAttribute('aria-expanded') !== 'true'; menu.setAttribute('aria-expanded', o); menu.textContent = o ? 'Close' : 'Menu'; root.classList.toggle('menu', o); };
    const AN = ['More people saw Post A. If the goal was to be seen, it won. But only 0.4% of viewers saved it.', 'Fewer people saw Post B, but 8% of viewers saved it to use again. If the goal was to help, it won.'];
    $$('.ab button').forEach((b, i) => b.onclick = () => { $$('.ab button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#ans').innerHTML = AN[i] + ' <b>So I start with a better question: better at what?</b>'; });
    const reel = $('.reel'), trk = $('.trk'); if (reel && !calm) { root.classList.add('reeling'); const size = () => reel.style.height = trk.scrollWidth - root.clientWidth + innerHeight + 'px', move = () => { if (!reel.isConnected) { removeEventListener('scroll', move); removeEventListener('resize', size); return; } const r = reel.getBoundingClientRect(); trk.style.transform = `translate3d(${-clamp(-r.top, 0, r.height - innerHeight)}px,0,0)`; }; size(); addEventListener('scroll', move, { passive: true }); addEventListener('resize', size); move(); }
    if (matchMedia('(hover:none)').matches && 'IntersectionObserver' in window) { const o = new IntersectionObserver(l => l.forEach(e => e.target.classList.toggle('mid', e.isIntersecting)), { rootMargin: '-46% 0px -46% 0px' }); $$('.rows a').forEach(a => o.observe(a)); }
  }

  /* ---- arriving on a page, and leaving it ---- */
  function arrive({ y = 0, u = 0 } = {}, first) {
    story = $('.story'); root.classList.remove('menu', 'reading', 'reeling'); root.classList.toggle('plain', !story); if (!story) { delete root.dataset.story; above = ''; } at = 0; queue = 0; hand = null; sound(); layout(); simple(); mover(); dialog(); logbook(); extras(); scrollTo(0, y);
    if (live) { next.hidden = !story; if (story) { at = Math.min(u, last()); bar(at); Space.cover(false); Space.jump(at, y || u ? 0 : .96); } } scrolled();
    if (!first) { const m = $('#main'); m.tabIndex = -1; m.focus({ preventScroll: true }); }
  }
  const sweep = (from, to, x, y, ms) => { const r = Math.hypot(innerWidth, innerHeight) * 1.05; return veil.animate([{ clipPath: `circle(${from * r}px at ${x}px ${y}px)` }, { clipPath: `circle(${to * r}px at ${x}px ${y}px)` }], { duration: ms, easing: to ? 'cubic-bezier(.6,0,.3,1)' : 'cubic-bezier(.7,0,.25,1)', fill: 'forwards' }); }, done = a => a ? a.finished.catch(() => { }) : null;
  const seen = {};
  async function open(path, { x = innerWidth / 2, y = innerHeight / 2, push = true, top } = {}) {
    if (busy) return; busy = true; seen[here] = { y: scrollY, u: at }; let text = PAGES ? PAGES[path] : null; const cover = calm ? null : sweep(0, 1, x, y, 620);
    if (!text) { try { const r = await fetch(path); if (!r.ok) throw 0; text = await r.text(); } catch (e) { location.href = path; return; } }
    await done(cover); const doc = new DOMParser().parseFromString(text, 'text/html'); if (push && !PAGES) history.pushState({}, '', path); if (PAGES && pathOf(location.hash) !== path) { quiet = true; location.hash = nameOf(path); }
    here = path; document.title = doc.title; $('#page').innerHTML = $('#page', doc).innerHTML; if (matchMedia) root.style.scrollBehavior = 'auto'; arrive(top); busy = false; if (!calm) { const a = sweep(1, 0, innerWidth / 2, innerHeight / 2, 720); cover.cancel(); await done(a); a.cancel(); }
  }
  let quiet = false;
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target || /^(mailto|tel|https?):/.test(a.getAttribute('href')) || a.getAttribute('href')[0] === '#') return;
    if (!PAGES && location.protocol === 'file:') return; e.preventDefault(); const path = PAGES ? new URL(a.getAttribute('href'), 'http://x/' + here).pathname.slice(1) : a.href; const q = { x: e.clientX || innerWidth / 2, y: e.clientY || innerHeight / 2 };
    if (path === here || path === location.href) { root.classList.remove('menu'); const m = $('#mb'); m.setAttribute('aria-expanded', false); m.textContent = 'Menu'; scrollTo(0, 0); if (live && story && at) leap(0); return; } open(path, q);
  });
  if (PAGES) addEventListener('hashchange', () => { if (quiet) { quiet = false; return; } const p = pathOf(location.hash); if (p !== here) open(p, { push: false, top: seen[p] }); });
  else { history.scrollRestoration = 'manual'; here = location.href; addEventListener('popstate', () => { const d = $('.sheet'); if (d?.open && !history.state?.sheet) { shut(d); return; } if (location.href !== here) open(location.href, { push: false, top: seen[location.href] }); }); }
  addEventListener('pageshow', e => { if (e.persisted) { busy = false; veil.getAnimations().forEach(a => a.cancel()); } });

  if (!window.Sound) window.Sound = new Proxy({}, { get: (_, k) => k === 'on' ? false : () => { } });
  if (PAGES && here !== 'index.html' && PAGES[here]) { const doc = new DOMParser().parseFromString(PAGES[here], 'text/html'); document.title = doc.title; $('#page').innerHTML = $('#page', doc).innerHTML; }
  const nav = performance.getEntriesByType?.('navigation')[0]?.type, kept = !PAGES && nav !== 'navigate' ? JSON.parse(sessionStorage.getItem('at ' + location.href) || 'null') || undefined : undefined; if (!PAGES) addEventListener('pagehide', () => sessionStorage.setItem('at ' + location.href, JSON.stringify({ y: scrollY, u: at })));
  const begin = () => { arrive(kept, true); root.classList.add('ready'); };
  Promise.race([Promise.all([document.fonts?.load('500 16px Onest'), live && Space.ready]), new Promise(r => setTimeout(r, 1200))]).then(begin, begin);
  window.Site = { open, step, get at() { return at; }, get cur() { return cur; }, get last() { return last(); }, get here() { return here; }, get busy() { return busy; } };
})();
