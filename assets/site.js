/* site.js: the menu, the "read it in full" pages, and moving between pages.
   You never need to edit this file. The words live in the .html pages. */
(() => {
  const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, PAGES = window.PAGES, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  let here = PAGES ? decodeURI(location.hash.slice(1)) || 'index.html' : location.pathname, story, frames = [], stops = [], cur = -1, idle, busy = false, live = false, wide = 0, end = 0;

  /* ---- the canvas and the parts that stay put while pages change ---- */
  const make = (tag, id, cls) => { const e = document.createElement(tag); e.id = id; if (cls) e.className = cls; document.body.append(e); return e; };
  const cv = document.createElement('canvas'); cv.id = 'space'; cv.setAttribute('aria-hidden', 'true'); document.body.prepend(cv);
  const veil = make('div', 'veil'); make('div', 'svh');
  const next = make('button', 'next'); next.type = 'button'; next.setAttribute('aria-label', 'Next line'); next.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30.5"/><circle class="ring" cx="32" cy="32" r="30.5" pathLength="1"/><path d="M32 23v18M25 34.5l7 7 7-7"/></svg>';
  try { live = !calm && !!window.Space && Space.boot(cv); } catch (e) { live = false; }
  if (live) root.classList.add('live'); else { cv.remove(); next.remove(); }

  /* ---- a story: scrolling moves the camera ---- */
  const base = () => story ? story.offsetTop : 0;
  function where() { // how far along the story are we?
    const y = clamp(scrollY - base(), 0, stops[stops.length - 1] || 0); let i = 0; while (i < stops.length - 2 && y >= stops[i + 1]) i++;
    if (stops.length < 2) return 0; const f = clamp((y - stops[i]) / (stops[i + 1] - stops[i]), 0, 1); return i + clamp((f - .1) / .8, 0, 1);
  }
  function scrolled() {
    tone(); if (!live || !story) return; const past = scrollY - base() - end; next.classList.toggle('off', past > innerHeight * .25); $('.more')?.classList.toggle('off', past > innerHeight * .25); Space.cover(past > innerHeight * 1.05);
    Space.to(where()); clearTimeout(idle); idle = setTimeout(() => Space.to(Math.round(where())), 150);
  }
  function rest({ i, s, off, tone: t }) {
    const on = off < .13; if (cur !== i || s.f.on !== on) { frames.forEach(o => { const y = o.f === s.f && on; if (o.f.on !== y) { o.f.on = y; o.f.classList.toggle('on', y); } }); if (on) Space.place(s); cur = i; next.style.setProperty('--p', frames.length > 1 ? i / (frames.length - 1) : 1); }
    if (root.dataset.story !== t) { root.dataset.story = t; tone(); }
  }
  function tone() { // the menu picks the colour that reads best on what is behind it
    let solid = false; const at = y => { for (const e of $$('.after,.end,.log')) { const r = e.getBoundingClientRect(); if (r.top <= y && r.bottom > y) { solid = true; return e.dataset.tone || 'white'; } } return live ? root.dataset.story || 'white' : 'white'; }, a = at(34); if (root.dataset.top !== a) root.dataset.top = a; root.toggleAttribute('data-solid', solid);
  }
  function layout() {
    wide = root.clientWidth; if (!live) return; frames.forEach(o => { o.f.on = false; o.f.classList.remove('on'); }); stops = Space.build(story); frames = Space.frames(); if (!story) return; cur = -1; end = stops[stops.length - 1]; story.style.height = end + $('#svh').offsetHeight + 'px';
  }
  function step(d) { // one line forward or back
    const i = clamp(Math.round(where()) + d, 0, stops.length - 1); if (d > 0 && Math.round(where()) === stops.length - 1) { const a = story.nextElementSibling; const e = $('.after,.end'); (e || a).scrollIntoView({ behavior: 'smooth' }); return; } scrollTo(0, base() + stops[i]);
  }
  next.onclick = () => step(1);
  addEventListener('scroll', scrolled, { passive: true });
  addEventListener('resize', () => { if (root.clientWidth !== wide || !matchMedia('(pointer:coarse)').matches) { const u = live && story ? Math.round(where()) : 0; layout(); if (live && story) { if (scrollY < base() + end) scrollTo(0, base() + stops[Math.min(u, stops.length - 1)]); Space.jump(Math.min(u, stops.length - 1)); } scrolled(); } });
  addEventListener('keydown', e => { if (!live || !story || e.target.closest('input,textarea,dialog') || document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return; if (scrollY > base() + end + 40) return; if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); step(1); } if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); step(-1); } });
  if (live && matchMedia('(hover:hover)').matches) { addEventListener('pointermove', e => { if (e.pointerType === 'mouse') Space.point(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); }, { passive: true }); document.addEventListener('pointerleave', () => Space.away()); }
  if (live) Space.rest = rest;

  /* ---- "Read it in full": one part at a time ---- */
  let part = 0;
  function show(d, i, top = true) { const c = $$('.ch', d), b = $$('.cps button', d); part = clamp(i, 0, c.length - 1); c.forEach((e, j) => e.hidden = j !== part); b.forEach((e, j) => j === part ? e.setAttribute('aria-current', 'true') : e.removeAttribute('aria-current')); const n = $('.nxt', d); n.textContent = part < c.length - 1 ? 'Next: ' + b[part + 1].textContent : 'Close'; if (top) $('.bd', d).scrollTop = 0; const p = $('.cps', d), q = b[part]; p.scrollTo({ left: q.offsetLeft - p.clientWidth / 2 + q.offsetWidth / 2, behavior: calm ? 'auto' : 'smooth' }); }
  const shut = d => { if (d.open) { d.close(); root.classList.remove('reading'); } };
  function dialog() {
    const d = $('.sheet'), m = $('.more'); if (!d || !m) return;
    m.onclick = () => { d.showModal(); root.classList.add('reading'); show(d, live && frames[cur] ? +frames[cur].f.dataset.part : 0); if (!PAGES) history.pushState({ ...history.state, sheet: 1 }, ''); };
    const bye = () => { shut(d); if (!PAGES && history.state?.sheet) history.back(); };
    $('.x', d).onclick = bye; d.addEventListener('cancel', e => { e.preventDefault(); bye(); }); d.onclick = e => { if (e.target === d) bye(); };
    $$('.cps button', d).forEach((b, i) => b.onclick = () => show(d, i)); $('.nxt', d).onclick = () => part < $$('.ch', d).length - 1 ? show(d, part + 1) : bye();
    d.onkeydown = e => { if (e.key === 'ArrowRight') show(d, part + 1); if (e.key === 'ArrowLeft') show(d, part - 1); };
  }

  /* ---- the logbook: one week at a time, or all of them ---- */
  function logbook() {
    const b = $('.log'); if (!b) return; const W = $$('.wk', b), L = $$('.wks a', b), all = $('#all'), pv = $('#pv'), nw = $('#nw'), id = e => +e.id.slice(5); let k = 0, every = false;
    const mark = () => { L.forEach((a, i) => i === k ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); const s = $('.ws', b), a = L[k]; s.scrollTo({ left: a.offsetLeft - s.clientWidth / 2 + a.offsetWidth / 2, top: a.offsetTop - s.clientHeight / 2 + a.offsetHeight / 2, behavior: calm ? 'auto' : 'smooth' }); };
    const show = (i, go) => { k = clamp(i, 0, W.length - 1); W.forEach((e, j) => e.hidden = !every && j !== k); $('.more-weeks', b).hidden = !every && k < W.length - 1; pv.textContent = k ? 'Week ' + id(W[k - 1]) : ''; nw.textContent = k < W.length - 1 ? 'Week ' + id(W[k + 1]) : ''; pv.hidden = every || !k; nw.hidden = every || k === W.length - 1; mark(); if (go) { const y = (every ? W[k] : $('.lb', b)).getBoundingClientRect().top + scrollY - (every ? 90 : 60); scrollTo({ top: y, behavior: calm || !every ? 'auto' : 'smooth' }); if (!PAGES) { history.replaceState(history.state, '', '#' + W[k].id); here = location.href; } } };
    L.forEach((a, i) => a.onclick = e => { e.preventDefault(); show(i, true); }); pv.onclick = () => show(k - 1, true); nw.onclick = () => show(k + 1, true);
    all.onclick = () => { every = !every; all.setAttribute('aria-pressed', every); all.textContent = every ? 'Show one week' : 'Show all weeks'; b.classList.toggle('every', every); show(k, true); }; $('#print').onclick = () => print();
    const spy = () => { if (!b.isConnected) { removeEventListener('scroll', spy); return; } if (!every) return; let i = 0; W.forEach((e, j) => { if (e.getBoundingClientRect().top < innerHeight * .4) i = j; }); if (i !== k) { k = i; mark(); } }; addEventListener('scroll', spy, { passive: true });
    const m = /#week-(\d+)/.exec(location.hash); show(m ? W.findIndex(e => id(e) === +m[1]) : 0); if (m) requestAnimationFrame(() => show(k, true));
  }

  /* ---- small things on single pages ---- */
  function extras() {
    const menu = $('#mb'), links = $('#links'); menu.onclick = () => { const o = menu.getAttribute('aria-expanded') !== 'true'; menu.setAttribute('aria-expanded', o); menu.textContent = o ? 'Close' : 'Menu'; root.classList.toggle('menu', o); };
    const AN = ['More people saw Post A. If the goal was to be seen, it won. But only 0.4% of viewers saved it.', 'Fewer people saw Post B, but 8% of viewers saved it to use again. If the goal was to help, it won.'];
    $$('.ab button').forEach((b, i) => b.onclick = () => { $$('.ab button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#ans').innerHTML = AN[i] + ' <b>So I start with a better question: better at what?</b>'; });
    const reel = $('.reel'), trk = $('.trk'); if (reel && !calm) { root.classList.add('reeling'); const size = () => reel.style.height = trk.scrollWidth - root.clientWidth + innerHeight + 'px', move = () => { if (!reel.isConnected) { removeEventListener('scroll', move); removeEventListener('resize', size); return; } const r = reel.getBoundingClientRect(); trk.style.transform = `translate3d(${-clamp(-r.top, 0, r.height - innerHeight)}px,0,0)`; }; size(); addEventListener('scroll', move, { passive: true }); addEventListener('resize', size); move(); }
    if (matchMedia('(hover:none)').matches && 'IntersectionObserver' in window) { const o = new IntersectionObserver(l => l.forEach(e => e.target.classList.toggle('mid', e.isIntersecting)), { rootMargin: '-46% 0px -46% 0px' }); $$('.rows a').forEach(a => o.observe(a)); }
  }

  /* ---- arriving on a page, and leaving it ---- */
  function arrive(y = 0, first) {
    story = $('.story'); root.classList.remove('menu', 'reading', 'reeling'); root.classList.toggle('plain', !story); if (!story) delete root.dataset.story; layout(); dialog(); logbook(); extras(); scrollTo(0, y);
    if (live) { next.hidden = !story; if (story) { const u = where(); Space.cover(false); Space.jump(Math.round(u), y ? 0 : .96); } } scrolled();
    if (!first) { const m = $('#main'); m.tabIndex = -1; m.focus({ preventScroll: true }); }
  }
  const sweep = (from, to, x, y, ms) => { const r = Math.hypot(innerWidth, innerHeight) * 1.05; return veil.animate([{ clipPath: `circle(${from * r}px at ${x}px ${y}px)` }, { clipPath: `circle(${to * r}px at ${x}px ${y}px)` }], { duration: ms, easing: to ? 'cubic-bezier(.6,0,.3,1)' : 'cubic-bezier(.7,0,.25,1)', fill: 'forwards' }); }, done = a => a ? a.finished.catch(() => { }) : null;
  const seen = {};
  async function open(path, { x = innerWidth / 2, y = innerHeight / 2, push = true, top = 0 } = {}) {
    if (busy) return; busy = true; seen[here] = scrollY; let text = PAGES ? PAGES[path] : null; const cover = calm ? null : sweep(0, 1, x, y, 620);
    if (!text) { try { const r = await fetch(path); if (!r.ok) throw 0; text = await r.text(); } catch (e) { location.href = path; return; } }
    await done(cover); const doc = new DOMParser().parseFromString(text, 'text/html'); if (push && !PAGES) history.pushState({}, '', path); if (PAGES && decodeURI(location.hash.slice(1)) !== path) { quiet = true; location.hash = path; }
    here = path; document.title = doc.title; $('#page').innerHTML = $('#page', doc).innerHTML; if (matchMedia) root.style.scrollBehavior = 'auto'; arrive(top); busy = false; if (!calm) { const a = sweep(1, 0, innerWidth / 2, innerHeight / 2, 720); cover.cancel(); await done(a); a.cancel(); }
  }
  let quiet = false;
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target || /^(mailto|tel|https?):/.test(a.getAttribute('href')) || a.getAttribute('href')[0] === '#') return;
    if (!PAGES && location.protocol === 'file:') return; e.preventDefault(); const path = PAGES ? new URL(a.getAttribute('href'), 'http://x/' + here).pathname.slice(1) : a.href; const q = { x: e.clientX || innerWidth / 2, y: e.clientY || innerHeight / 2 };
    if (path === here || path === location.href) { root.classList.remove('menu'); const m = $('#mb'); m.setAttribute('aria-expanded', false); m.textContent = 'Menu'; scrollTo(0, 0); return; } open(path, q);
  });
  if (PAGES) addEventListener('hashchange', () => { if (quiet) { quiet = false; return; } const p = decodeURI(location.hash.slice(1)) || 'index.html'; if (PAGES[p] && p !== here) open(p, { push: false, top: seen[p] || 0 }); });
  else { history.scrollRestoration = 'manual'; here = location.href; addEventListener('popstate', () => { const d = $('.sheet'); if (d?.open && !history.state?.sheet) { shut(d); return; } if (location.href !== here) open(location.href, { push: false, top: seen[location.href] || 0 }); }); }
  addEventListener('pageshow', e => { if (e.persisted) { busy = false; veil.getAnimations().forEach(a => a.cancel()); } });

  if (PAGES && here !== 'index.html' && PAGES[here]) { const doc = new DOMParser().parseFromString(PAGES[here], 'text/html'); document.title = doc.title; $('#page').innerHTML = $('#page', doc).innerHTML; }
  const nav = performance.getEntriesByType?.('navigation')[0]?.type, kept = !PAGES && nav !== 'navigate' ? +sessionStorage.getItem('y ' + location.href) || 0 : 0; if (!PAGES) addEventListener('pagehide', () => sessionStorage.setItem('y ' + location.href, scrollY));
  const begin = () => { arrive(kept, true); root.classList.add('ready'); };
  Promise.race([Promise.all([document.fonts?.load('500 16px Onest'), live && Space.ready]), new Promise(r => setTimeout(r, 1200))]).then(begin, begin);
  window.Site = { open, step, where, get cur() { return cur; }, get stops() { return stops; }, get here() { return here; }, get busy() { return busy; } };
})();
