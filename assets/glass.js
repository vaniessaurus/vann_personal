/* glass.js: keeps the light alive behind the glass, and leans the picture towards the pointer.
   It watches how fast the computer is, and does less on a slow one. You never need to edit this file. */
(() => {
  if (window.Glass) return;
  const SMALL = matchMedia('(max-width:820px),(max-width:1100px) and (orientation:portrait),(orientation:landscape) and (max-height:520px)'), SIDE = matchMedia('(orientation:landscape) and (max-height:520px)');

  /* how much this computer can do. 0: everything. 1: a smaller light. 2: the light stands still between two journeys. The site remembers the answer until the window is closed. */
  const store = v => { try { if (v != null) sessionStorage.setItem('pace', v); return +sessionStorage.getItem('pace') || 0; } catch (e) { return 0; } }; let level = store();

  const easy = () => document.documentElement.classList.toggle('easy', level > 0); easy(); // the menu stops blurring what is behind it too

  function play(board, { S, story, calm, keep, on, put, make, sheet, at }) {
    const none = { trip() { } }; if (!story || calm) return none;
    /* the light: one surface behind every screen. If the browser can't draw it, two still pictures fade into each other instead */
    const cv = document.createElement('canvas'); cv.className = 'sky'; cv.setAttribute('aria-hidden', 'true'); let gl = Light.make(cv), S1, S2; story.classList.add('deep');
    if (gl) story.prepend(cv); else { S2 = make('div', 'sky'); S1 = make('div', 'sky'); story.prepend(S1, S2); }
    const paint = (e, s) => { e.className = 'sky still ' + (/\b(?:black|white)\d\b/.exec(s.className) || ['black1'])[0]; e.style.backgroundColor = s.style.backgroundColor; };
    const side = s => { const [seed, mood, z] = Light.look(s), p = s.dataset.spot || ''; return [seed, mood, z ? z : SMALL.matches && !SIDE.matches ? p.includes('top') ? 4 : 2 : p.includes('right') ? 3 : 0]; }; // the light falls where the words are not
    let raf = 0, last = 0, age = 0, clock = Math.random() * 40, px = 0, py = 0, tx = 0, ty = 0, was = [9, 9], go = null, t0 = 0, drawn = null, gaps = [];
    on(window, 'pointermove', e => { if (e.pointerType === 'touch') return; px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1; }, { passive: true }); on(window, 'resize', () => { drawn = null; });
    const draw = v => { const W = (SMALL.matches ? [420, 320, 240] : [840, 520, 300])[level], H = Math.round(W * story.clientHeight / innerWidth); gl.draw(W, H, { t: clock, ...v }); if (gl.lost) { cv.remove(); cancelAnimationFrame(raf); } };
    const frame = now => {
      raf = requestAnimationFrame(frame); const gap = Math.min(.25, (now - last) / 1000 || .016), dt = Math.min(.05, gap); last = now; if (document.hidden || scrollY > innerHeight || (sheet && sheet.classList.contains('open'))) { gaps = []; return; } age += dt; clock += dt * 2.2;
      if (age > 1.2 && gap < .24) { gaps.push(gap); if (gaps.length > 50) { const mid = [...gaps].sort((a, b) => a - b)[30]; gaps = []; if (level < 2 && mid > (level ? .036 : .026)) { level++; store(level); easy(); drawn = null; age = 0; } } } // slower than about 40 pictures a second: do less
      if (go) { const t = now - t0, q = go.sky(t), A = side(go.first), B = side(go.last), asp = innerWidth / story.clientHeight, same = A[1] === B[1], y = go.y, f = go.focus, far = Math.max(...[0, 1].flatMap(x => [0, 1].map(z => Math.hypot((x - f[0]) * asp, z - f[1])))) + .12, D = y.dir ? [y.dir[0], -y.dir[1]] : [1, 0], g = Math.hypot(...D), ext = (Math.abs(D[0]) / g * asp + Math.abs(D[1]) / g) / 2 + .14, more = same ? .5 : 0;
        if (gl) draw(go.enter ? { a: B, va: q.last } : { w: 1, a: A, b: B, va: q.first, vb: q.last, wide: same ? 1 : 0, focus: y.round ? f : [.5, .5], dir: D.map(x => x / g), round: y.round ? y.shut ? -1 : 1 : 0, front: y.round ? y.shut ? far + more - (far + more * 2) * q.p : -more + (far + more * 2) * q.p : -ext - more + (ext + more) * 2 * q.p }); else S2.style.opacity = go.rev ? 1 - q.p : q.p; return; }
      const i = at(), s = S[i], k = 1 - Math.exp(-dt * 6); tx += (px - tx) * k; ty += (py - ty) * k; const lean = Math.abs(tx - was[0]) + Math.abs(ty - was[1]) > .004;
      if (lean) { was = [tx, ty]; for (const p of s.querySelectorAll('.pic')) p.style.transform = `translate3d(${(tx * 8).toFixed(1)}px,${(ty * 6).toFixed(1)}px,0) rotateX(${(ty * -5).toFixed(2)}deg) rotateY(${(tx * 8).toFixed(2)}deg)`; }
      if (gl && (drawn !== s || lean || (level < 2 && Math.floor(now / 33) !== Math.floor((now - dt * 1000) / 33)))) { drawn = s; draw({ a: side(s), va: [0, tx * .035, -ty * .03, 0] }); }
    };
    if (gl) draw({ a: side(S[at()]) }); else paint(S1, S[at()]); raf = requestAnimationFrame(frame);
    keep(() => { cancelAnimationFrame(raf); gl?.end(); cv.remove(); S1?.remove(); S2?.remove(); S.forEach(s => s.querySelectorAll('.pic').forEach(p => p.style.transform = '')); });
    return { trip(j, first, last) { // a journey starts (j), or ends (nothing)
      if (j) { Object.assign(j, { first, last }); go = j; t0 = performance.now(); if (!gl && !j.enter) { paint(S1, j.rev ? last : first); paint(S2, j.rev ? first : last); S2.style.opacity = 0; } } else { const s = S[at()]; S.forEach(e => e !== s && e.querySelectorAll('.pic').forEach(p => p.style.transform = '')); tx = ty = 0; was = [9, 9]; go = null; drawn = null; if (!gl) { paint(S1, s); S2.style.opacity = 0; } }
    } };
  }
  window.Glass = { play, SMALL, SIDE, get level() { return level; } };
})();
