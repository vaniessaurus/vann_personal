/* sound.js: the sounds. There is no music, and nothing plays until someone turns the sound on.
   Two kinds: a swoosh for every page that goes by (each kind of movement has its own), and the sound of whatever the picture is doing.
   Every sound is made by the browser itself, so there are no sound files.
   VOLUME runs from 0 (silent) to 1. */
window.Sound = (() => {
  const VOLUME = .8;
  const KEY = 'sound', keep = { get() { try { return localStorage.getItem(KEY) === 'on'; } catch (e) { return false; } }, set(v) { try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch (e) { } } };
  const NOTE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28].map(n => 261.63 * Math.pow(2, n / 12)); // C, D, E, G, A: notes that always sound good together
  let on = keep.get(), cx, dry, wet, low, hiss, side = 0;

  /* ---- the studio: one volume control, a soft limit, a room for the sounds to ring in, and two kinds of air ---- */
  function wire(c) {
    cx = c; const out = c.createGain(), lim = c.createDynamicsCompressor(); out.gain.value = VOLUME; lim.threshold.value = -8; lim.knee.value = 8; lim.ratio.value = 8; lim.attack.value = .002; lim.release.value = .16; out.connect(lim).connect(c.destination); dry = c.createGain(); dry.connect(out);
    const noise = (sec, f) => { const b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0); let m = 0; for (let i = 0; i < d.length; i++) d[i] = f(() => Math.random() * 2 - 1); for (const x of d) m = Math.max(m, Math.abs(x)); for (let i = 0; i < d.length; i++) d[i] /= m; return b; };
    let b0 = 0, b1 = 0, b2 = 0, br = 0; hiss = noise(3, r => { const w = r(); b0 = .99765 * b0 + w * .099; b1 = .963 * b1 + w * .2965; b2 = .57 * b2 + w * 1.0527; return b0 + b1 + b2 + w * .1848; }); low = noise(3, r => br = .985 * br + r() * .12);
    const room = c.createConvolver(), n = Math.floor(c.sampleRate * 1.7), im = c.createBuffer(2, n, c.sampleRate); for (const k of [0, 1]) { const d = im.getChannelData(k); let p = 0; for (let i = 0; i < n; i++) { const t = i / n, a = .1 + .55 * t; p += (Math.random() * 2 - 1 - p) * (1 - a); d[i] = p * Math.pow(1 - t, 3.2) * (i < 260 ? i / 260 : 1); } } room.buffer = im; wet = c.createGain(); wet.gain.value = .5; wet.connect(room).connect(out);
  }
  function ready() { // a browser only allows sound after a click, a tap or a key. Until then, stay quiet rather than save it all up
    if (!on) return false; if (!cx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return false; wire(new C()); } if (cx.state === 'suspended') { cx.resume?.(); if (navigator.userActivation && !navigator.userActivation.isActive) return false; } return true;
  }
  for (const e of ['pointerdown', 'touchend', 'keydown']) addEventListener(e, () => { if (on) ready(); }, { passive: true });

  /* ---- the instruments ---- */
  const env = (g, t, up, top, down) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(.0002, top), t + up); g.gain.exponentialRampToValueAtTime(.0001, t + up + down); };
  function plug(node, pan, room) { const p = cx.createStereoPanner(); if (typeof pan === 'number') p.pan.value = pan; node.connect(p); p.connect(dry); if (room) { const s = cx.createGain(); s.gain.value = room; p.connect(s).connect(wet); } return p; }
  function tone(f, t, { v = .1, up = .004, down = .3, type = 'sine', to, pan = side, room = .12, lp } = {}) { const o = cx.createOscillator(), g = cx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + up + down); env(g, t, up, v, down); let n = o; if (lp) { const q = cx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = lp; n = n.connect(q); } plug(n.connect(g), pan, room); o.start(t); o.stop(t + up + down + .05); }
  function air(t, up, down, { v = .3, buf = hiss, type = 'bandpass', q = .8, a = 600, b = 1800, c = 500, from = side, to = side, room = .25, wob = 0, wf = 20 } = {}) { // a breath of air that opens from a to b, and closes to c
    const s = cx.createBufferSource(), f = cx.createBiquadFilter(), g = cx.createGain(); if (type === 'bandpass') v *= 2.6; s.buffer = buf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + up); f.frequency.exponentialRampToValueAtTime(c, t + up + down); env(g, t, up, v, down); let n = s.connect(f).connect(g);
    if (wob) { const w = cx.createGain(), l = cx.createOscillator(), d = cx.createGain(); w.gain.value = 1 - wob / 2; l.frequency.value = wf; d.gain.value = wob / 2; l.connect(d).connect(w.gain); l.start(t); l.stop(t + up + down); n = n.connect(w); }
    const p = plug(n, null, room); p.pan.setValueAtTime(from, t); p.pan.linearRampToValueAtTime(to, t + up + down); s.start(t, Math.random() * 2); s.stop(t + up + down + .05);
  }
  const wood = (f, t, v, pan = side) => { tone(f, t, { v: v * 1.15, up: .004, down: .55, pan, room: .3 }); tone(f * 3.93, t, { v: v * .25, down: .07, pan }); }; // a soft wooden note
  const bell = (f, t, v, pan = side) => { tone(f, t, { v, up: .003, down: 1.1, pan, room: .5 }); tone(f * 2.76, t, { v: v * .3, up: .002, down: .5, pan, room: .5 }); tone(f * 5.4, t, { v: v * .12, up: .001, down: .2, pan, room: .5 }); };
  const thump = (t, v, f = 120, d = .2, pan = 0) => { tone(f, t, { v, up: .005, down: d, to: f * .4, pan, room: .06 }); tone(f * 2.3, t, { v: v * .4, up: .003, down: d * .5, to: f, type: 'triangle', pan, room: .06 }); }; // the higher half is there so small speakers can play it too
  const click = (t, v, f = 2400, d = .02, pan = side) => air(t, .001, d, { v: v * 1.5, q: 1.4, a: f, b: f, c: f * .7, from: pan, to: pan, room: .08 });
  const beat = (t, v) => { thump(t, v, 74, .22); tone(178, t, { v: v * .8, up: .01, down: .13, to: 92, type: 'triangle', pan: 0 }); };

  /* ---- the swoosh: a deep part you feel, a middle part you hear, and a little sparkle on top ---- */
  function swoosh(t, T, { v = 1, peak = .34, a = 320, b = 1500, c = 260, from = 0, to = 0, deep = 1, top = 1, room = .3, wob = 0, wf = 14 } = {}) {
    const up = T * peak, down = T * (1 - peak); air(t, up, down, { v: .66 * v, q: .9, a, b, c, from, to, room, wob, wf });
    if (deep) air(t, up * .9, down * 1.05, { v: .5 * v * deep, buf: low, type: 'lowpass', q: .7, a: 130, b: 480, c: 90, from: from * .4, to: to * .4, room: .1 });
    if (top) air(t + up * .25, up * .8, down * .7, { v: .3 * v * top, type: 'highpass', q: .5, a: 5200, b: 3400, c: 7600, from: from * 1.2, to: to * 1.2, room });
  }
  const GO = { // each way of moving has its own swoosh. t: now, T: how long it takes, d: forward or back
    in(t, T) { swoosh(t, T * .95, { peak: .5, a: 220, b: 2300, c: 420, room: .45 }); tone(70, t, { v: .16, up: T * .48, down: T * .3, to: 190, type: 'triangle', pan: 0, room: .3 }); thump(t + T * .56, .6, 92, .55); }, // pulled in: it rises, and then opens
    out(t, T) { thump(t + .02, .3, 140, .25); swoosh(t, T * .95, { peak: .22, a: 2300, b: 1500, c: 170, room: .45 }); tone(230, t, { v: .14, up: .08, down: T * .7, to: 62, type: 'triangle', pan: 0, room: .3 }); }, // pushed out: it falls away
    tide(t, T, d) { swoosh(t, T, { v: .9, peak: .42, a: 240, b: 900, c: 200, from: -.6 * d, to: .6 * d, wob: .35, wf: 5, room: .4 }); swoosh(t + T * .22, T * .85, { v: .55, peak: .4, a: 500, b: 2400, c: 400, from: .5 * d, to: -.4 * d, deep: 0, wob: .3, wf: 7, room: .5 }); }, // a wave, and the foam after it
    cut(t, T, d) { click(t + .01, .5, 5200, .05, 0); air(t, .05, .32, { v: .5, q: 2.4, a: 2600, b: 6200, c: 3000, from: -.7 * d, to: .7 * d, room: .5 }); swoosh(t + T * .2, T * .72, { v: .95, peak: .4, a: 260, b: 1200, c: 220 }); }, // one clean slice, then it slides open
    card(t, T, d) { swoosh(t + T * .16, T * .8, { v: 1, peak: .5, a: 360, b: 2100, c: 700, from: -.1 * d, to: .85 * d, wob: .5, wf: 21 }); click(t + .02, .2, 1600, .05, 0); }, // paper, picked up and thrown
    deal(t, T, d) { swoosh(t, T * .84, { v: 1, peak: .62, a: 420, b: 2200, c: 500, from: .85 * d, to: 0, wob: .5, wf: 23 }); air(t + T * .74, .004, .13, { v: .55, type: 'lowpass', a: 2200, b: 1500, c: 300, from: 0, to: 0 }); thump(t + T * .74, .5, 130, .18); }, // thrown in, and it lands flat
    bars(t, T, d) { swoosh(t, T * .9, { v: .72, peak: .5, a: 240, b: 1400, c: 300 }); for (let i = 0; i < 6; i++) { const q = t + T * (.1 + i * .1); thump(q, .26, 120 + i * 16, .13, (i / 5 - .5) * 1.2 * d); tone(NOTE[i] , q, { v: .1, down: .16, type: 'triangle', pan: (i / 5 - .5) * 1.2 * d }); } }, // columns, rising one after another
    tiles(t, T, d) { swoosh(t, T * .9, { v: .7, peak: .5, a: 300, b: 1700, c: 400 }); for (let i = 0; i < 20; i++) { const p = Math.pow(i / 20, .75); click(t + T * (.06 + .62 * p) + Math.random() * .012, .16 + .1 * Math.random(), 1500 + 2600 * p, .018, (Math.random() - .5) * 1.4); } }, // small squares, snapping into place
    swap(t, T) { swoosh(t, T * .78, { v: .95, peak: .36, a: 420, b: 1700, c: 380, from: -.35, to: .35, deep: .6 }); }, // one breath
    fall(t, T) { swoosh(t, T * .9, { peak: .55, a: 1700, b: 900, c: 200, wob: .2, wf: 11 }); tone(520, t, { v: .08, up: T * .2, down: T * .5, to: 110, pan: 0, room: .4 }); thump(t + T * .7, .6, 100, .34); },
    up(t, T) { swoosh(t, T * .92, { peak: .6, a: 260, b: 2100, c: 1200, wob: .2, wf: 11 }); tone(130, t, { v: .08, up: T * .5, down: T * .3, to: 560, pan: 0, room: .4 }); },
    roll(t, T, d) { swoosh(t, T * .55, { v: .9, peak: .5, a: 300, b: 1300, c: 420, from: -.8 * d, to: .8 * d }); swoosh(t + T * .36, T * .6, { v: .8, peak: .45, a: 420, b: 1800, c: 240, from: .8 * d, to: -.5 * d }); },
    turn(t, T, d, s) { swoosh(t, T * .92, { peak: .4, a: 340, b: 1650, c: 220, from: -s * d, to: s * d }); } // the page passes you, on the side it really passes you
  };
  GO.unroll = GO.roll; GO.sky = GO.up; GO.floor = GO.fall; const SIDE = { left: -.85, west: -.85, right: .85, east: .85, corner: .7, behind: .6 };

  /* ---- what the pictures are doing. The names match the cues in pictures.js; n counts them up. ---- */
  const DO = {
    pop(t, n = 0) { const f = 330 * Math.pow(1.19, n); tone(f, t, { v: .72, up: .003, down: .1, to: f * 2.3 }); click(t, .12, 1800, .012); },
    tick(t, n = 0) { tone(NOTE[Math.min(12, n + 5)], t, { v: .5, up: .002, down: .09, type: 'triangle' }); click(t, .2, 3000, .012); },
    tok(t, n = 0) { const f = [310, 260, 350, 230, 290][n % 5]; tone(f, t, { v: .75, up: .002, down: .1, to: f * .7, type: 'triangle' }); click(t, .34, 1100, .025); },
    knock(t, n = 0) { for (const e of [0, .09]) { tone(250 - n * 26, t + e, { v: e ? .3 : .5, up: .002, down: .08, to: 150, type: 'triangle' }); click(t + e, .24, 900, .02); } },
    clip(t, n = 0) { const v = [.26, .13, .08][n]; for (const f of [2960, 4210, 5630]) tone(f, t, { v: v * .7, up: .001, down: .14, room: .4 }); if (!n) click(t, .3, 3400, .02); },
    slide(t, n = 0) { air(t, .22, .2, { v: .3, q: 1, a: 500, b: 1300 + n * 300, c: 500 }); thump(t + .4, .26, 150, .09, side); },
    snap(t) { click(t, .55, 2600, .016); click(t + .035, .5, 1500, .03); thump(t + .035, .5, 170, .12, side); tone(NOTE[5], t + .05, { v: .14, down: .6, room: .5 }); tone(NOTE[8], t + .11, { v: .12, down: .7, room: .5 }); },
    step(t, n = 0) { wood(NOTE[Math.min(12, n + 2)], t, .26); },
    bar(t, n = 0) { wood(NOTE[Math.min(12, n * 2)], t, .26); thump(t, .16, 150, .08, side); },
    play(t) { click(t, .35, 2200, .018); tone(NOTE[3], t, { v: .2, down: .13, type: 'triangle' }); tone(NOTE[5], t + .1, { v: .22, down: .26, type: 'triangle', room: .3 }); },
    pencil(t, n = 0) { for (let i = 0; i < 4; i++) air(t + i * .085 + Math.random() * .015, .02, .055, { v: .5, q: 1.6, a: 2600, b: 3600 + (i % 2) * 900, c: 2500, room: .05 }); },
    strike(t) { air(t, .03, .16, { v: .7, q: 1.5, a: 1900, b: 4200, c: 2600, room: .05 }); },
    scribble(t) { for (let i = 0; i < 13; i++) air(t + i * .105, .035, .075, { v: .55 * (1 - i / 22), q: 1.5, a: 2100 + (i % 2) * 900, b: 3300 - (i % 2) * 700, c: 2200, room: .05 }); },
    ding(t) { bell(NOTE[7] * 2, t, .2); bell(NOTE[8] * 2, t + .07, .14); },
    yes(t) { [2, 3, 5].forEach((n, i) => wood(NOTE[n] * 2, t + i * .075, .24)); bell(NOTE[7] * 2, t + .24, .12); },
    no(t, n = 0) { for (const e of [0, .11]) tone(176 - n * 10, t + e, { v: .24, up: .006, down: .08, type: 'square', lp: 620 }); },
    stamp(t) { thump(t, .8, 150, .16, side); air(t, .002, .07, { v: .45, type: 'lowpass', a: 2400, b: 1500, c: 300 }); },
    grow(t) { air(t, .55, .3, { v: .34, a: 220, b: 1100, c: 500, room: .4 }); tone(110, t, { v: .3, up: .55, down: .35, to: 330, type: 'triangle', room: .4 }); },
    key(t) { click(t, 1.3 + Math.random() * .4, 2500 + Math.random() * 1300, .014); tone(190 + Math.random() * 40, t, { v: .12, up: .001, down: .03, type: 'triangle' }); },
    leaf(t, n = 0) { air(t, .05, .12, { v: .16, a: 2400, b: 4200, c: 3000 }); wood(NOTE[n * 2 + 2], t, .24); },
    drop(t, n = 0) { const v = n ? .32 : .8; thump(t, v, 140, .18, side); click(t, v * .4, 1300, .03); },
    day(t, n = 0) { tone(420 * Math.pow(1.045, n), t, { v: .52, up: .001, down: .045, type: 'triangle' }); click(t, .12, 2800, .009); },
    load(t, n = 0) { tone(NOTE[n], t, { v: .34, up: .004, down: .13, type: 'square', lp: 1300 }); },
    door(t) { click(t, .4, 1500, .02); click(t + .07, .3, 1000, .03); air(t + .1, .5, .9, { v: .3, a: 260, b: 1000, c: 400, room: .5 }); [0, 3, 5, 7].forEach((n, i) => tone(NOTE[n], t + .35 + i * .07, { v: .1, up: .35, down: 1.5, pan: side + (i - 1.5) * .15, room: .6 })); },
    call(t, n = 0) { tone([392, 392, 523][n], t, { v: .4, up: .012, down: .24, type: 'sawtooth', lp: 1700, room: .5 }); },
    path(t, n = 0) { air(t, .4, .5, { v: .17, a: 500 + n * 200, b: 1200 + n * 300, c: 700 }); wood(NOTE[n * 2], t, .22); },
    sent(t) { tone(420, t, { v: .45, up: .004, down: .11, to: 940 }); air(t, .04, .12, { v: .14, a: 1500, b: 3600, c: 2600 }); },
    got(t) { tone(NOTE[8], t, { v: .24, down: .22, room: .3 }); tone(NOTE[6], t + .12, { v: .24, down: .36, room: .3 }); },
    page(t) { air(t, .12, .24, { v: .5, q: .8, a: 1300, b: 4600, c: 1700, wob: .6, wf: 27, room: .15 }); thump(t + .32, .22, 160, .08, side); },
    flip(t, n = 0) { air(t, .012, .06, { v: .95, q: .9, a: 2300, b: 4300, c: 1800, room: .06 }); click(t, .1, 1200 + n * 60, .012); },
    shutter(t) { click(t, .8, 3300, .018); air(t + .055, .003, .05, { v: .55, q: 1, a: 2300, b: 1900, c: 900, room: .1 }); thump(t + .055, .28, 190, .06, side); },
    fill(t) { tone(150, t, { v: .24, up: .75, down: .3, to: 460, room: .3 }); for (let i = 0; i < 9; i++) { const f = 300 + i * 55 + Math.random() * 60; tone(f, t + .06 + i * .1 + Math.random() * .03, { v: .1, up: .003, down: .05, to: f * 1.7 }); } },
    beat(t) { beat(t, .7); beat(t + .2, .4); },
    clock(t, n = 0) { tone(n % 2 ? 1650 : 2150, t, { v: .4, up: .001, down: .035, room: .1 }); click(t, .3, n % 2 ? 2600 : 3400, .01); },
    rise(t) { for (let i = 0; i < 9; i++) wood(NOTE[i], t + i * .1, .15 + i * .012); thump(t + .92, .3, 150, .12, side); },
    fall(t) { for (let i = 0; i < 9; i++) wood(NOTE[8 - i], t + i * .1, .24 - i * .01); }
  };
  const now = () => cx.currentTime + .012;

  return {
    get on() { return on; },
    set(v, quiet) { on = v; keep.set(v); side = 0; if (on && ready() && !quiet) { const t = now(); [0, 2, 3, 5].forEach((n, i) => wood(NOTE[n] * 2, t + i * .085, .26)); bell(NOTE[7] * 2, t + .36, .1); } },
    /* a page goes by */
    move(s, d) {
      if (!ready()) return; const t = now(), T = (s.T || 1600) / 1000;
      if (s.cue === 'scared') { swoosh(t, T, { v: .6, peak: .4, a: 160, b: 420, c: 110, top: .2, room: .6 }); for (const k of [0, 1]) { const q = t + T * .62 + k * .98; beat(q, .7); beat(q + .27, .46); } return; } // two heartbeats
      if (s.cue === 'anyway') { GO.out(t, T); thump(t + T * .5, .6, 80, .6); [0, 3, 5, 7, 8].forEach((n, i) => { tone(NOTE[n] / 2, t + T * .48 + i * .05, { v: .13, up: .28, down: 2.2, type: 'triangle', lp: 1500, pan: (i - 2) * .22, room: .7 }); tone(NOTE[n], t + T * .5 + i * .05, { v: .1, up: .3, down: 2, pan: (2 - i) * .22, room: .7 }); }); return; } // and it opens up
      (GO[s.move] || GO.turn)(t, T, d, SIDE[s.move] || .7);
    },
    /* it lands: a soft weight. If the page has no picture of its own, one quiet note as well, and the notes climb as the story goes on */
    land(i, s) { if (!ready()) return; const t = now(); thump(t, .5, 112, .16); click(t, .16, 650, .04, 0); if (s && !s.pic && !s.cue) wood(NOTE[i % 6] * 2, t, .16, 0); },
    cue(name, n, pan) { if (!ready() || !DO[name]) return; side = pan || 0; DO[name](now(), n); side = 0; },
    tap() { if (ready()) { click(now(), .4, 2100, .016, 0); tone(700, now(), { v: .34, up: .002, down: .06, to: 460, pan: 0 }); } },
    open() { if (!ready()) return; const t = now(); air(t, .14, .26, { v: .45, a: 900, b: 3600, c: 1400, wob: .5, wf: 25 }); wood(NOTE[3], t + .1, .2, 0); wood(NOTE[5], t + .19, .2, 0); },
    shut() { if (!ready()) return; const t = now(); air(t, .06, .2, { v: .35, a: 2600, b: 1500, c: 600 }); wood(NOTE[5], t, .18, 0); wood(NOTE[3], t + .09, .18, 0); },
    _wire: wire, _force() { on = true; }, _names: { go: Object.keys(GO), cues: Object.keys(DO) }
  };
})();
