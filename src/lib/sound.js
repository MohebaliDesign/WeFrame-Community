import { PAGES, rustle } from './rustle.js';

/* Six short tunes, played live by the browser. No audio files, so nothing to download and no rights to clear. */
export const Sound = (() => {
  let ctx, out, noise, timer, step = 0, next = 0, tune = null, muted = false, bus = null, fz = 0, level = .63;
  try { muted = localStorage.getItem('wf-muted') === '1'; } catch { }
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  function boot() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    out = ctx.createGain(); out.gain.value = muted ? 0 : .5;
    out.connect(comp).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  function tone(to, t, note, { type = 'triangle', a = .005, d = .5, g = .2, cut = 2400, bend = 0 } = {}) {
    const o = ctx.createOscillator(), v = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = type; o.frequency.setValueAtTime(hz(note), t);
    if (bend) o.frequency.exponentialRampToValueAtTime(hz(note + bend), t + d * .6);
    f.type = 'lowpass'; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(Math.max(200, cut * .3), t + d);
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(.0008, t + a + d);
    o.connect(f).connect(v).connect(to); o.start(t); o.stop(t + a + d + .05);
  }
  function hit(to, t, { d = .06, g = .1, freq = 6000, type = 'highpass' } = {}) {
    const s = ctx.createBufferSource(), v = ctx.createGain(), f = ctx.createBiquadFilter();
    s.buffer = noise; f.type = type; f.frequency.value = freq;
    v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0008, t + d);
    s.connect(f).connect(v).connect(to); s.start(t, Math.random() * .5, d + .05);
  }
  /* Three takes of each page sound, so that no two turns are the same. */
  let takes = null;
  function page(kind, g) {
    takes ||= Object.fromEntries(PAGES.map(k => [k, [1, 2, 3].map(n => { const a = rustle(k, ctx.sampleRate, n * 5 + k.length), b = ctx.createBuffer(1, a.length, ctx.sampleRate); b.getChannelData(0).set(a); return b; })]));
    const src = ctx.createBufferSource(), v = ctx.createGain();
    src.buffer = takes[kind][Math.floor(Math.random() * 3)];
    src.playbackRate.value = 0.92 + Math.random() * 0.16;
    v.gain.value = g;
    src.connect(v).connect(out); src.start();
  }
  const kick = (to, t, g = .4) => tone(to, t, 43, { type: 'sine', d: .16, g, bend: -19, cut: 900 });
  const TUNES = {
    fire: { bpm: 88, div: 4, len: 64, play(b, t, s) {
      const ch = [[45, 57, 60, 64, 69], [41, 53, 57, 60, 65], [48, 55, 60, 64, 67], [43, 55, 59, 62, 67]][s >> 4 & 3], i = s % 8;
      const n = [ch[0], null, ch[2], ch[3], ch[4], ch[3], ch[2], ch[1]][i];
      if (n) tone(b, t, n, { d: 1.1, g: i ? .15 : .24, cut: 2800 });
      if (s % 16 === 12) tone(b, t, ch[4] + 3, { d: 1, g: .1, cut: 3200 });
    } },
    rain: { bpm: 72, div: 4, len: 64, bed: true, play(b, t, s) {
      const ch = [[50, 57, 60, 65], [43, 59, 62, 65], [48, 59, 64, 67], [45, 60, 64, 67]][s >> 4 & 3], i = s % 16;
      if (i === 0 || i === 10) ch.slice(1).forEach((n, k) => tone(b, t + k * .02, n, { type: 'sine', d: 1.4, g: .11, cut: 1500 }));
      if (i === 0 || i === 7) tone(b, t, ch[0] - 12, { type: 'sine', d: .7, g: .3, cut: 500 });
      if (i === 0 || i === 9) kick(b, t, .34); if (i === 4 || i === 12) hit(b, t, { d: .13, g: .09, freq: 1800, type: 'bandpass' }); if (i % 2 === 0) hit(b, t + (i % 4 ? .025 : 0), { d: .03, g: .025 });
      const m = { 6: 76, 14: 74, 22: 71, 38: 79, 41: 76, 54: 72 }[s]; if (m) tone(b, t, m, { type: 'sine', d: .9, g: .09 });
    } },
    road: { bpm: 116, div: 4, len: 64, play(b, t, s) {
      const r = [45, 48, 43, 50][s >> 4 & 3], i = s % 16;
      if (i % 2 === 0) tone(b, t, r - (i % 8 === 6 ? -7 : 0), { type: 'sawtooth', d: .2, g: .13, cut: 700 });
      if (i % 8 === 0) kick(b, t); if (i % 8 === 4) hit(b, t, { d: .12, g: .12, freq: 1600, type: 'bandpass' }); if (i % 2) hit(b, t, { d: .03, g: .03 });
      const m = [69, 0, 0, 72, 0, 0, 76, 0, 74, 0, 72, 0, 0, 0, 67, 0][i]; if (m) tone(b, t, m + (s >= 48 ? 2 : 0), { type: 'triangle', d: .38, g: .12, cut: 3200 });
    } },
    night: { bpm: 58, div: 4, len: 64, play(b, t, s) {
      const ch = [[52, 59, 64, 67], [48, 55, 64, 71], [45, 57, 60, 67], [47, 54, 62, 66]][s >> 4 & 3];
      if (s % 16 === 0) ch.forEach(n => tone(b, t, n, { type: 'sawtooth', a: 1.1, d: 3.4, g: .045, cut: 900 }));
      const m = { 4: 83, 7: 79, 13: 76, 20: 78, 27: 83, 36: 79, 42: 76, 52: 74, 55: 78 }[s]; if (m) tone(b, t, m, { type: 'sine', d: 1.8, g: .1 });
    } },
    bazaar: { bpm: 126, div: 3, len: 48, play(b, t, s) {
      const i = s % 6, m = [62, 63, 66, 67, 66, 63, 62, 0, 62, 66, 67, 69, 70, 69, 67, 66, 67, 0, 69, 67, 66, 63, 62, 0][s % 24];
      if (i === 0 || i === 3) kick(b, t, i ? .2 : .42); if (i === 2 || i === 4 || i === 5) hit(b, t, { d: .05, g: i === 4 ? .15 : .07, freq: 2300, type: 'bandpass' });
      if (m) { tone(b, t, m, { type: 'sawtooth', d: .24, g: .09, cut: 3600 }); tone(b, t + .012, m + 12, { d: .16, g: .05, cut: 4000 }); }
      if (i === 0) tone(b, t, s % 24 < 12 ? 38 : 43, { type: 'triangle', d: .3, g: .24, cut: 600 });
    } },
    arcade: { bpm: 138, div: 4, len: 64, play(b, t, s) {
      const ch = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]][s >> 4 & 3], i = s % 16;
      tone(b, t, ch[i % 3] + 12, { type: 'square', d: .07, g: .035, cut: 5000 });
      if (i % 4 === 0) tone(b, t, ch[0] - 24, { type: 'square', d: .16, g: .08, cut: 900 }); if (i % 8 === 0) kick(b, t, .3); if (i % 8 === 4) hit(b, t, { d: .07, g: .07, freq: 3000 });
      const m = [79, 0, 76, 0, 0, 72, 0, 74, 76, 0, 0, 0, 74, 0, 71, 0][i]; if (m && s < 48) tone(b, t, m, { type: 'square', d: .14, g: .05, cut: 5000 });
    } },
  };
  function tick() {
    if (!tune) return;
    const T = TUNES[tune], dur = 60 / T.bpm / T.div;
    if (next < ctx.currentTime - .3) next = ctx.currentTime + .05;
    while (next < ctx.currentTime + .25) { T.play(bus, next, step); step = (step + 1) % T.len; next += dur; }
  }
  function stop() {
    clearInterval(timer);
    if (bus) { const b = bus; b.gain.cancelScheduledValues(ctx.currentTime); b.gain.setTargetAtTime(0, ctx.currentTime, .12); setTimeout(() => b.disconnect(), 900); }
    bus = null; tune = null; document.documentElement.classList.remove('playing');
  }
  function play(id) {
    if (tune) stop();
    if (!TUNES[id] || !boot()) return;
    tune = id; step = 0; next = ctx.currentTime + .12;
    bus = ctx.createGain(); bus.gain.value = 0; bus.gain.linearRampToValueAtTime(.15 + level * .75, ctx.currentTime + 1.1); bus.connect(out);
    if (TUNES[id].bed) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = .4; v.gain.value = .022; s.connect(f).connect(v).connect(bus); s.start(); }
    timer = setInterval(tick, 60); tick();
    document.documentElement.classList.add('playing');
  }
  /* The radio half: noise between the stations, a whistle just beside one, and the tune itself when the needle is on it. */
  const STATIONS = [{ at: 1.5 / 9, tune: 'rain' }, { at: 3.5 / 9, tune: 'bazaar' }, { at: 5.5 / 9, tune: 'road' }, { at: 7.5 / 9, tune: 'night' }];
  let air = null;
  const near = k => STATIONS.reduce((a, b) => (Math.abs(b.at - k) < Math.abs(a.at - k) ? b : a));
  function radio(k) {
    if (!boot()) return null;
    const t = ctx.currentTime, s = near(k), d = Math.abs(s.at - k), clear = Math.max(0, Math.min(1, 1.25 - d / 0.03));
    if (!air) {
      const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), hiss = ctx.createGain(), osc = ctx.createOscillator(), whine = ctx.createGain(), all = ctx.createGain();
      src.buffer = noise; src.loop = true; band.type = 'bandpass'; band.Q.value = .55; hiss.gain.value = 0; whine.gain.value = 0; osc.type = 'sine'; all.gain.value = .15 + level * .75;
      src.connect(band).connect(hiss).connect(all); osc.connect(whine).connect(all); all.connect(out); src.start(); osc.start();
      air = { src, band, hiss, osc, whine, all };
    }
    if (tune !== s.tune) play(s.tune);
    air.on = clear;
    bus.gain.cancelScheduledValues(t); bus.gain.setTargetAtTime((.15 + level * .75) * clear, t, .07);
    air.band.frequency.setTargetAtTime(700 + ((k * 23) % 1) * 2600, t, .05);
    air.hiss.gain.setTargetAtTime(.17 * (1 - clear) + .006, t, .05);
    air.osc.frequency.setTargetAtTime(180 + d * 26000, t, .03);
    air.whine.gain.setTargetAtTime(d > .006 && d < .055 ? .022 * (1 - Math.abs(d - .03) / .03) : 0, t, .04);
    air.whine.gain.setTargetAtTime(0, t + .35, .25); // it only sings while the knob is moving
    return clear > .5 ? s : null;
  }
  function radioOff() {
    if (!air) return;
    const a = air, t = ctx.currentTime;
    air = null;
    a.all.gain.setTargetAtTime(0, t, .06); setTimeout(() => { a.src.stop(); a.osc.stop(); a.all.disconnect(); }, 500);
    stop();
  }
  return {
    radio, radioOff, near, play, stop, get tune() { return tune; }, get muted() { return muted; },
    mute(v) { muted = v; try { localStorage.setItem('wf-muted', v ? '1' : '0'); } catch { } if (ctx) out.gain.setTargetAtTime(v ? 0 : .5, ctx.currentTime, .05); },
    pluck(n = 0) { if (muted || !boot()) return; tone(out, ctx.currentTime, 57 + n * 5, { d: .5, g: .16, cut: 2000 }); },
    creak(g = 1) { if (muted || !boot()) return; const t = ctx.currentTime; for (let i = 0; i < 7; i++) hit(out, t + i * .035 + Math.random() * .02, { d: .03, g: .05 * g, freq: 500 + Math.random() * 500, type: 'bandpass' }); },
    snap() { if (muted || !boot()) return; const t = ctx.currentTime; hit(out, t, { d: .09, g: .5, freq: 1500, type: 'bandpass' }); tone(out, t, 45, { d: .35, g: .28, bend: -9, cut: 1600 }); },
    paper() { if (muted || !boot()) return; page('lift', 0.26); },
    page(kind) { if (muted || !boot()) return; page(kind, { lift: 0.24, turn: 0.42, lay: 0.34 }[kind]); },
    crunch(g = 1) { if (muted || !boot()) return; const t = ctx.currentTime; for (let i = 0; i < 9; i++) hit(out, t + i * 0.018 + Math.random() * 0.02, { d: 0.025 + Math.random() * 0.03, g: 0.09 * g * Math.random(), freq: 2600 + Math.random() * 3600, type: 'bandpass' }); },
    tape(off) { if (muted || !boot()) return; const t = ctx.currentTime, n = off ? 9 : 6; for (let i = 0; i < n; i++) hit(out, t + i * 0.022 + Math.random() * 0.01, { d: 0.035, g: (off ? 0.10 : 0.05) * (0.6 + Math.random() * 0.6), freq: 1900 + i * 260, type: 'bandpass' }); },
    clunk() { if (muted || !boot()) return; const t = ctx.currentTime; hit(out, t, { d: .05, g: .3, freq: 900, type: 'bandpass' }); tone(out, t, 38, { type: 'sine', d: .09, g: .3, bend: -5, cut: 500 }); },
    fuzz() { if (muted || !boot()) return; const t = ctx.currentTime; if (t - fz < .06) return; fz = t; hit(out, t, { d: .12, g: .05, freq: 900 + Math.random() * 2600, type: 'bandpass' }); },
    volume(v) { level = v; if (air) air.all.gain.setTargetAtTime(v ? .15 + v * .75 : 0, ctx.currentTime, .05); if (bus) bus.gain.setTargetAtTime((v ? .15 + v * .75 : 0) * (air ? air.on : 1), ctx.currentTime, .05); },
    click() { if (muted || !boot()) return; hit(out, ctx.currentTime, { d: .025, g: .16, freq: 2400, type: 'bandpass' }); },
  };
})();
document.addEventListener('visibilitychange', () => { if (document.hidden) { Sound.radioOff(); Sound.stop(); } });
