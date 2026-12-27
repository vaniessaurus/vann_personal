/* sound.js: the small sounds. No music, and nothing plays until someone turns the sound on.
   Every sound is made by the browser itself, so there are no sound files.
   VOLUME runs from 0 (silent) to 1. */
window.Sound = (() => {
  const VOLUME = .55;
  const KEY = 'sound', keep = { get() { try { return localStorage.getItem(KEY) === 'on'; } catch (e) { return false; } }, set(v) { try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch (e) { } } };
  const NOTE = [0, 2, 4, 7, 9, 12, 14, 16].map(n => 261.63 * Math.pow(2, n / 12)); // C, D, E, G, A: notes that always sound good together
  let on = keep.get(), cx, out, air;

  function wire(c) { // the shared parts: one volume control, a soft limit, and some air to make whooshes from
    out = c.createGain(); out.gain.value = VOLUME; const lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; out.connect(lim).connect(c.destination);
    air = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = air.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = .97 * b + .03 * (Math.random() * 2 - 1); d[i] = b * 7; } cx = c;
  }
  function ready() { if (!on) return false; if (!cx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return false; wire(new C()); } if (cx.state === 'suspended') cx.resume?.(); return true; }
  const shape = (g, t, up, top, down) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(top, t + up); g.gain.exponentialRampToValueAtTime(.0001, t + up + down); };
  function tone(f, t, { v = .1, up = .004, down = .3, type = 'sine', to, pan = 0 } = {}) { const o = cx.createOscillator(), g = cx.createGain(), p = cx.createStereoPanner(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + up + down); shape(g, t, up, v, down); p.pan.value = pan; o.connect(g).connect(p).connect(out); o.start(t); o.stop(t + up + down + .05); }
  function whoosh(t, T, { v = .16, lo = 260, hi = 1100, from = 0, to = 0 } = {}) { const s = cx.createBufferSource(), f = cx.createBiquadFilter(), g = cx.createGain(), p = cx.createStereoPanner(); s.buffer = air; f.type = 'bandpass'; f.Q.value = .7; f.frequency.setValueAtTime(lo, t); f.frequency.exponentialRampToValueAtTime(hi, t + T * .45); f.frequency.exponentialRampToValueAtTime(lo * .8, t + T); shape(g, t, T * .42, v, T * .58); p.pan.setValueAtTime(from, t); p.pan.linearRampToValueAtTime(to, t + T); s.connect(f).connect(g).connect(p).connect(out); s.start(t, Math.random() * .5); s.stop(t + T + .05); }
  const wood = (f, t, v, pan) => { tone(f, t, { v, up: .006, down: .8, pan }); tone(f * 3.93, t, { v: v * .2, down: .09, pan }); }; // a soft wooden note
  const beat = (t, v) => { tone(66, t, { v, up: .012, down: .19, to: 42 }); tone(168, t, { v: v * .62, up: .01, down: .12, to: 92, type: 'triangle' }); }; // the higher part is there so small speakers can play it too
  const SIDE = { left: -.6, west: -.6, right: .6, east: .6, corner: .5 };

  const api = {
    get on() { return on; },
    set(v) { on = v; keep.set(v); if (on && ready()) { const t = cx.currentTime + .03; wood(NOTE[0] * 2, t, .3); wood(NOTE[2] * 2, t + .1, .3); wood(NOTE[3] * 2, t + .2, .3); } },
    /* a page turns: some air, and the dots clicking softly into place like beads */
    move(s, d, fresh) {
      if (!ready()) return; const t = cx.currentTime + .02, T = (s.T || 1500) / 1000, side = (SIDE[s.move] || 0) * d;
      if (s.cue === 'scared') { whoosh(t, T, { v: .2, lo: 160, hi: 380 }); for (const k of [0, 1]) { const q = t + T * .62 + k * .98; beat(q, .5); beat(q + .27, .32); } return; } // two heartbeats
      if (s.cue === 'anyway') { whoosh(t, T * .9, { v: .34, lo: 180, hi: 1000 }); [0, 3, 5, 7].forEach((n, i) => tone(NOTE[n], t + T * .5 + i * .05, { v: .15, up: .3, down: 1.9, pan: (i - 1.5) * .22 })); return; } // and it opens up
      whoosh(t, T * (s.fx === 'swap' ? .55 : .85), { v: s.fx === 'swap' ? .18 : .38, hi: fresh ? 1500 : 950, from: -side, to: side });
      if (s.fig || s.fx === 'swap') for (let i = 0; i < 9; i++) tone(1500 + Math.random() * 1500, t + T * (.42 + .4 * Math.pow(i / 9, .8)) + Math.random() * .03, { v: .06 + Math.random() * .04, up: .001, down: .035, pan: Math.random() * .9 });
    },
    land(i, part) { if (!ready()) return; const t = cx.currentTime + .005; wood(NOTE[(i + part) % 6] * 2, t, .3); }, // it lands on a note, and the notes climb as the story goes on
    tap() { if (ready()) tone(900, cx.currentTime + .002, { v: .3, up: .001, down: .06, to: 520 }); },
    open() { if (!ready()) return; const t = cx.currentTime + .005; whoosh(t, .4, { v: .26, lo: 400, hi: 1600 }); wood(NOTE[3] * 2, t + .05, .2); wood(NOTE[5] * 2, t + .14, .2); },
    shut() { if (!ready()) return; const t = cx.currentTime + .005; wood(NOTE[5] * 2, t, .18); wood(NOTE[3] * 2, t + .09, .18); },
    _wire: wire, _force() { on = true; }
  };
  return api;
})();
