'use strict';
// Every sound is synthesised at runtime, so there are no audio files or licences to manage.
(() => {
let ac = null, master, musicBus, sfxBus, noiseBuf, mode = null, step = 0, nextT = 0;
const last = {};
let voices = 0;
const A = SB.audio = {
  init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ac = new C();
    master = ac.createGain(); musicBus = ac.createGain(); sfxBus = ac.createGain();
    const comp = ac.createDynamicsCompressor();
    musicBus.connect(master); sfxBus.connect(master); master.connect(comp); comp.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * .5, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    A.apply();
    setInterval(schedule, 40);
  },
  apply() {
    if (!ac) return;
    const s = SB.save.data.settings;
    master.gain.value = s.master; musicBus.gain.value = s.music * .5; sfxBus.gain.value = s.sfx;
  },
  music(m) { if (m !== mode) { mode = m; step = 0; if (ac) nextT = ac.currentTime + .05; } },
  play(name) {
    if (!ac || ac.state !== 'running') return;
    const s = SFX[name]; if (!s) return;
    const now = ac.currentTime;
    if (now - (last[name] || 0) < s.gap || voices > 24) return; // rate limit and voice cap
    last[name] = now; s.fn(now);
  }
};
function env(g, t, vol, dur) { g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); }
function tone(t, type, f0, f1, dur, vol, bus = sfxBus) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  env(g, t, vol, dur); o.connect(g); g.connect(bus); voices++; o.onended = () => { voices--; g.disconnect(); };
  o.start(t); o.stop(t + dur + .02);
}
function noise(t, dur, vol, freq, bus = sfxBus, type = 'lowpass') {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; env(g, t, vol, dur);
  s.connect(f); f.connect(g); g.connect(bus); voices++; s.onended = () => { voices--; g.disconnect(); };
  s.start(t); s.stop(t + dur + .02);
}
const SFX = {
  ui: { gap: .03, fn: t => tone(t, 'triangle', 620, 930, .07, .16) },
  deny: { gap: .1, fn: t => tone(t, 'square', 180, 110, .15, .12) },
  shoot: { gap: .07, fn: t => { tone(t, 'square', 640, 180, .08, .05); noise(t, .04, .05, 3000); } },
  hit: { gap: .045, fn: t => noise(t, .05, .12, 1800) },
  die: { gap: .06, fn: t => { noise(t, .22, .22, 900); tone(t, 'sawtooth', 200, 40, .2, .1); } },
  boom: { gap: .09, fn: t => { noise(t, .4, .4, 500); tone(t, 'sine', 120, 30, .35, .35); } },
  scrap: { gap: .05, fn: t => tone(t, 'sine', 1150 + Math.random() * 300, 1900, .08, .09) },
  dash: { gap: .1, fn: t => noise(t, .18, .15, 1400, sfxBus, 'highpass') },
  hurt: { gap: .15, fn: t => { tone(t, 'sawtooth', 260, 70, .18, .22); noise(t, .1, .2, 700); } },
  level: { gap: .2, fn: t => [523, 659, 784, 1046].forEach((f, i) => tone(t + i * .07, 'triangle', f, f, .22, .18)) },
  boss: { gap: 1, fn: t => { [0, .45, .9].forEach(d => { tone(t + d, 'sawtooth', 110, 55, .4, .28); tone(t + d, 'square', 116, 58, .4, .12); }); noise(t, 1.4, .18, 250); } },
  warn: { gap: .2, fn: t => tone(t, 'square', 880, 880, .09, .08) },
  slam: { gap: .12, fn: t => { noise(t, .45, .42, 260); tone(t, 'sine', 90, 24, .42, .42); } },
  missile: { gap: .1, fn: t => { noise(t, .3, .1, 1800, sfxBus, 'bandpass'); tone(t, 'sawtooth', 300, 900, .22, .05); } },
  pew: { gap: .12, fn: t => tone(t, 'square', 900, 300, .12, .07) },
  rev: { gap: .3, fn: t => { tone(t, 'sawtooth', 50, 240, .8, .2); noise(t, .7, .08, 600); } },
  rise: { gap: .3, fn: t => tone(t, 'triangle', 160, 620, .6, .16) },
  charge: { gap: .5, fn: t => { tone(t, 'sawtooth', 70, 760, 1.6, .14); tone(t, 'sine', 140, 1500, 1.6, .1); } },
  laser: { gap: .3, fn: t => { tone(t, 'sawtooth', 620, 420, 1.4, .13); tone(t, 'square', 1240, 850, 1.4, .05); noise(t, 1, .08, 5000, sfxBus, 'highpass'); } },
  nova: { gap: .2, fn: t => { noise(t, .9, .5, 420); tone(t, 'sine', 180, 22, .85, .48); tone(t, 'triangle', 900, 90, .5, .14); } },
  break: { gap: .08, fn: t => { noise(t, .16, .24, 2600, sfxBus, 'bandpass'); tone(t, 'square', 210, 60, .14, .14); } },
  phase: { gap: 1, fn: t => { tone(t, 'sawtooth', 60, 360, 1.4, .24); [0, .25, .5].forEach(d => tone(t + d, 'square', 233, 220, .2, .1)); noise(t + 1.45, .8, .4, 500); } },
  core: { gap: 1, fn: t => { tone(t, 'sawtooth', 420, 40, 3.6, .2); tone(t, 'sine', 80, 700, 4, .14); [0, .7, 1.3, 1.8, 2.2, 2.55, 2.85].forEach(d => tone(t + d, 'square', 660, 660, .08, .1)); } },
  victory: { gap: 1, fn: t => [392, 523, 659, 784, 1046].forEach((f, i) => tone(t + i * .13, 'triangle', f, f, .5, .2)) },
  ultimate: { gap: .3, fn: t => { tone(t, 'sawtooth', 80, 900, .4, .22); tone(t + .38, 'sine', 160, 24, .8, .45); noise(t + .38, .7, .4, 700); [523, 784, 1046].forEach((f, i) => tone(t + .4 + i * .06, 'triangle', f, f, .5, .14)); } },
  wave: { gap: .5, fn: t => { tone(t, 'triangle', 330, 330, .15, .15); tone(t + .14, 'triangle', 494, 494, .25, .15); } },
  zap: { gap: .08, fn: t => { tone(t, 'sawtooth', 1800, 200, .12, .09); noise(t, .1, .12, 4000, sfxBus, 'highpass'); } }
};
// Two tiny sequencers: a slow menu drone and a driving combat loop.
const hz = n => 55 * Math.pow(2, n / 12);
function schedule() {
  if (!ac || !mode || ac.state !== 'running') return;
  if (nextT < ac.currentTime) nextT = ac.currentTime + .02;
  const heat = mode.startsWith('boss') ? Number(mode.slice(4)) || 1 : 0; // boss phase 1..3
  const len = mode === 'menu' ? .32 : heat ? [.15, .136, .12][heat - 1] : .15;
  while (nextT < ac.currentTime + .18) {
    const i = step % 64, bar = Math.floor(i / 16), root = [0, 0, -4, -2][bar];
    if (mode === 'menu') {
      if (i % 16 === 0) for (const n of [12, 19, 27]) tone(nextT, 'triangle', hz(root + n), hz(root + n), len * 15, .05, musicBus);
      if (i % 4 === 2) tone(nextT, 'sine', hz(root + [36, 39, 43, 46][(i >> 2) % 4]), hz(root + [36, 39, 43, 46][(i >> 2) % 4]), .5, .055, musicBus);
    } else {
      if (i % 4 === 0) tone(nextT, 'sine', 130, 40, .13, .3, musicBus);
      if (i % 8 === 4) noise(nextT, .1, .12, 2500, musicBus, 'bandpass');
      if (i % 2 === 1) noise(nextT, .025, .07, 7000, musicBus, 'highpass');
      if (i % 2 === 0) tone(nextT, 'sawtooth', hz(root + [0, 0, 12, 0, 3, 0, 10, 7][(i >> 1) % 8]), hz(root), len * 1.5, heat ? .11 + heat * .02 : .09, musicBus);
      if (heat > 1 && i % 4 === 2) noise(nextT, .07, .1, 3200, musicBus, 'bandpass');
      if (heat === 3) { if (i % 4 === 2) tone(nextT, 'sine', 120, 40, .1, .2, musicBus); if (i % 2 === 1) tone(nextT, 'square', hz(root + [24, 27, 31, 36][(i >> 1) % 4]), hz(root + [24, 27, 31, 36][(i >> 1) % 4]), len, .035, musicBus); }
      if (heat && i % 8 === 0) tone(nextT, 'square', hz(root + 25), hz(root + 24), len * 6, .05, musicBus);
      else if (i % 16 === 6 || i % 16 === 11) tone(nextT, 'triangle', hz(root + 31), hz(root + 31), .25, .06, musicBus);
    }
    nextT += len; step++;
  }
}
})();
