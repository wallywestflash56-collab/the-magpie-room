// Sound effects are synthesised. The music is a stack of records, played one after another on the room's gramophone.
import { pick } from './util.js';
import slyLounge from './assets/sly-lounge-swing.mp3?url';
import casinoLounge from './assets/casino-lounge.mp3?url';
import limehouse from './assets/limehouse-blues.mp3?url';
import elChoclo from './assets/el-choclo.mp3?url';
import charleston from './assets/charleston.mp3?url';
const RECORDS = [{ name: 'Sly Lounge Swing', url: slyLounge }, { name: 'Casino Lounge', url: casinoLounge }, { name: 'Limehouse Blues', url: limehouse }, { name: 'El Choclo', url: elChoclo }, { name: 'Charleston', url: charleston }]; // Add a record: drop the mp3 in assets/ and list it here
let ac, master, sfx, music, muffle, horn, disc, noiseBuf, musicOn = RECORDS.length > 0, scene = 'title', side = 0, turn = 0, misses = 0, loaded = false;
const bytes = (r) => (r.file ??= fetch(r.url).then((q) => (q.ok ? q.arrayBuffer() : Promise.reject(new Error('HTTP ' + q.status)))).catch((e) => { r.file = null; throw e; }));
if (RECORDS.length) bytes(RECORDS[0]).catch(() => {});

/** The gramophone: everything played into `input` comes out as an old shellac record through a brass horn. */
export function gramophone(ac, out) {
  const N = (type, o) => { const n = ac['create' + type](); for (const k in o) if (n[k] instanceof AudioParam) n[k].value = o[k]; else n[k] = o[k]; return n; }, chain = (...n) => n.reduce((a, b) => (a.connect(b), b));
  const input = N('Gain', { channelCount: 1, channelCountMode: 'explicit' }); // one needle, one channel
  const warp = N('Delay', { delayTime: 0.012 }); for (const [hz, depth] of [[1.3, 0.0005], [5.7, 0.00003]]) { const o = N('Oscillator', { frequency: hz }); chain(o, N('Gain', { gain: depth }), warp.delayTime); o.start(); } // a slightly off-centre record: the pitch sways once a turn
  const curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(1.7 * x + 0.12) - Math.tanh(0.12); } // steel needle: warm, slightly lopsided
  const last = chain(input, warp, N('BiquadFilter', { type: 'highpass', frequency: 210, Q: 0.8 }), N('BiquadFilter', { type: 'highpass', frequency: 150, Q: 0.6 }), N('Gain', { gain: 1.5 }), N('WaveShaper', { curve, oversample: '2x' }), N('BiquadFilter', { type: 'peaking', frequency: 1050, Q: 0.9, gain: 5.5 }), N('BiquadFilter', { type: 'peaking', frequency: 2500, Q: 1.6, gain: 1.5 }), N('BiquadFilter', { type: 'lowpass', frequency: 4000, Q: 0.7 }), N('BiquadFilter', { type: 'lowpass', frequency: 5200, Q: 0.6 }));
  // the horn is mono, but the room answers from both sides
  const ir = ac.createBuffer(2, ac.sampleRate * 0.32, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 3; }
  chain(last, N('Gain', { gain: 0.33 }), out); chain(last, N('Convolver', { buffer: ir }), N('Gain', { gain: 0.14 }), out);
  // surface noise: a steady hiss, scattered crackle, and one scratch that comes round with every turn
  const sr = ac.sampleRate, rev = Math.round(sr * 60 / 78), dust = ac.createBuffer(1, rev * 12, sr), d = dust.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() - 0.5) * 0.02;
  const pop = (at, v) => { for (let i = 0; i < 40 && at + i < d.length; i++) d[at + i] += v * (Math.random() * 0.6 + 0.4) * (i % 2 ? -1 : 1) * Math.exp(-i / 7); }; for (let i = 0; i < 260; i++) pop(Math.floor(Math.random() * d.length), Math.random() ** 3 * 0.5); for (let k = 0; k < 12; k++) pop(k * rev + 900, 0.16 + Math.random() * 0.1);
  const crackle = N('BufferSource', { buffer: dust, loop: true, playbackRate: 0 }), surface = N('Gain', { gain: 1 }); chain(crackle, surface, input); crackle.start();
  return { input, crackle, surface };
}
/** The gramophone is mono and plays nothing above 4 kHz, so a record is kept that way: a quarter of the memory, and the same sound. */
async function press(file) {
  const rate = 22050, b = await new OfflineAudioContext(1, 1, rate).decodeAudioData(file.slice(0)); if (b.numberOfChannels === 1) return b;
  const m = ac.createBuffer(1, b.length, b.sampleRate), o = m.getChannelData(0), l = b.getChannelData(0), r = b.getChannelData(1); for (let i = 0; i < o.length; i++) o[i] = (l[i] + r[i]) * 0.5; return m;
}
/* What each part of the game does to the mix: music level, how open the music sounds (Hz), effects on or off. */
const SCENES = { title: [1, 20000, 0], play: [0.85, 20000, 1], pause: [0.6, 620, 0] };
export const audio = {
  muted: false, vol: { music: 0.7, sfx: 0.8 },
  get on() { return musicOn; }, get live() { return loaded; },
  /** Browsers only allow sound after a click or key press, so this is called from the first one. */
  start() {
    if (ac) { if (ac.state !== 'running' && !document.hidden) ac.resume().catch(() => {}); return; }
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = this.muted ? 0 : 0.8; master.connect(ac.destination);
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.connect(master); // effects only, so a loud win never pumps the music
    sfx = ac.createGain(); sfx.gain.value = 0; sfx.connect(comp);
    const L = ac.sampleRate * 2; noiseBuf = ac.createBuffer(1, L, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < L; i++) d[i] = Math.random() * 2 - 1;
    // small-room reverb
    const rv = ac.createConvolver(), ir = ac.createBuffer(2, ac.sampleRate * 0.7, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / q.length) ** 4; } rv.buffer = ir; const rg = ac.createGain(); rg.gain.value = 0.16; sfx.connect(rv); rv.connect(rg); rg.connect(comp);
    music = ac.createGain(); music.gain.value = 0; muffle = ac.createBiquadFilter(); muffle.type = 'lowpass'; muffle.Q.value = 0.4; muffle.frequency.value = 20000; music.connect(muffle); muffle.connect(master); horn = gramophone(ac, music);
    this.mix(); this.spin(); this.play(0);
  },
  records: RECORDS, get record() { return RECORDS[side]?.name; },
  /** Put a record on: lift the old one off, set the needle down, and play it through to the next. */
  async play(i) {
    if (!RECORDS.length) return;
    const me = ++turn; side = (i + RECORDS.length) % RECORDS.length; this.onRecord?.(RECORDS[side].name);
    if (disc) { const { src, vol } = disc; src.onended = null; vol.gain.setTargetAtTime(0, ac.currentTime, 0.05); src.stop(ac.currentTime + 0.4); disc = null; }
    try {
      const buf = await press(await bytes(RECORDS[side])); if (me !== turn) return;
      const ch = buf.getChannelData(0); let sum = 0, n = 0; for (let k = 0; k < ch.length; k += 7, n++) sum += ch[k] * ch[k]; // even out loud and quiet recordings
      const src = ac.createBufferSource(), vol = ac.createGain(), t = ac.currentTime + (loaded ? 0.7 : 0.1); src.buffer = buf; vol.gain.value = Math.min(6, Math.max(0.4, 0.12 / (Math.sqrt(sum / n) || 0.12)));
      this.noise(0.09, 260, { gain: 0.5, type: 'lowpass', when: t - ac.currentTime, out: horn.input }); this.noise(0.3, 1400, { gain: 0.09, when: t - ac.currentTime + 0.03, out: horn.input }); // the needle finds the groove
      src.playbackRate.value = musicOn && loaded ? 1 : 0; src.connect(vol); vol.connect(horn.input); src.onended = () => this.play(side + 1); src.start(t + 0.3); disc = { src, vol }; loaded = true; misses = 0; this.spin();
      bytes(RECORDS[(side + 1) % RECORDS.length]).catch(() => {}); // have the next one ready
    } catch (e) { if (me !== turn) return; console.warn('This record could not be played:', RECORDS[side].name, e.message); if (++misses < RECORDS.length) this.play(side + 1); }
  },
  next() { if (!ac) return; if (!musicOn) this.setMusic(true); this.play(side + 1); },
  mix() {
    if (!ac) return; const [m, hz, fx] = SCENES[scene], t = ac.currentTime;
    music.gain.setTargetAtTime(musicOn ? this.vol.music ** 2 * 0.9 * m : 0, t, musicOn ? 0.12 : 0.4); muffle.frequency.setTargetAtTime(hz, t, 0.09); sfx.gain.setTargetAtTime(fx * (this.vol.sfx / 0.8) ** 2, t, 0.03);
  },
  /** The record runs up to speed, or winds down and keeps its place. */
  spin() { if (ac) for (const src of [horn.crackle, disc?.src]) if (src) { const r = src.playbackRate, t = ac.currentTime, v = r.value; r.cancelScheduledValues(t); r.setValueAtTime(v, t); r.linearRampToValueAtTime(musicOn ? 1 : 0, t + (musicOn ? 0.45 : 1.1)); } },
  setMusic(on) { musicOn = on; this.mix(); this.spin(); },
  scene(s) { scene = s; this.mix(); },
  volume(k, v) { this.vol[k] = v; this.mix(); },
  mute(m) { this.muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.8, ac.currentTime, 0.03); },
  sleep(h) { if (ac) { (h ? ac.suspend() : ac.resume()).catch(() => {}); } },

  noise(dur, freq, { q = 1, gain = 0.3, type = 'bandpass', to, attack = 0.002, when = 0, out } = {}) {
    if (!ac) return; const t = ac.currentTime + when, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; f.type = type; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur); f.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0005, t + dur); s.connect(f); f.connect(g); g.connect(out ?? sfx); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  },
  tone(freq, dur, { type = 'sine', gain = 0.2, to, when = 0, attack = 0.002, out } = {}) {
    if (!ac) return; const t = (out ? 0 : ac.currentTime) + when, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0004, t + dur); o.connect(g); g.connect(out ?? sfx); o.start(t); o.stop(t + dur + 0.02);
  },
  /** Looping bed (ball roll, reels, pour). Returns {set(gain, freq), stop()}. */
  loop(freq, q = 1.5, type = 'bandpass') {
    if (!ac) return { set() {}, stop() {} }; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(sfx); s.start();
    return { set(v, fr) { g.gain.setTargetAtTime(v, ac.currentTime, 0.04); if (fr) f.frequency.setTargetAtTime(fr, ac.currentTime, 0.04); }, stop() { g.gain.setTargetAtTime(0, ac.currentTime, 0.05); s.stop(ac.currentTime + 0.4); } };
  },
  card() { this.noise(0.075, 3200 + Math.random() * 900, { q: 0.8, gain: 0.26, to: 1500 }); },
  slide() { this.noise(0.17, 1500, { q: 0.7, gain: 0.12, to: 3600, attack: 0.05 }); },
  flip() { this.noise(0.05, 4200, { q: 1, gain: 0.28 }); this.noise(0.05, 1500, { gain: 0.2, when: 0.05 }); },
  chip(v = 1) { const f = 3100 + Math.random() * 700; this.tone(f, 0.06, { gain: 0.09 * v }); this.tone(f * 1.51, 0.045, { gain: 0.06 * v }); this.noise(0.022, 5200, { gain: 0.16 * v }); },
  knock() { this.tone(150, 0.1, { gain: 0.5, to: 80 }); this.noise(0.04, 700, { gain: 0.3 }); },
  tick(v = 1) { this.tone(2300 + Math.random() * 800, 0.035, { type: 'triangle', gain: 0.16 * v }); this.noise(0.02, 4000, { gain: 0.16 * v }); },
  clunk() { this.tone(120, 0.13, { type: 'square', gain: 0.12, to: 60 }); this.noise(0.07, 900, { gain: 0.36, q: 0.7 }); this.tone(820, 0.06, { gain: 0.06 }); },
  lever() { this.noise(0.24, 700, { gain: 0.2, to: 1700, attack: 0.05 }); for (let i = 0; i < 5; i++) this.tone(1200 + i * 60, 0.025, { type: 'square', gain: 0.04, when: 0.04 + i * 0.045 }); },
  coin(when = 0) { const f = 2300 + Math.random() * 1500; this.tone(f, 0.2, { gain: 0.07, when }); this.tone(f * 1.34, 0.26, { gain: 0.06, when }); this.noise(0.018, 6000, { gain: 0.1, when }); },
  bell(n = 1) { for (let i = 0; i < n; i++) for (const [m, g] of [[1, 0.16], [2.76, 0.08], [5.4, 0.04]]) this.tone(1180 * m, 0.55, { gain: g, when: i * 0.11 }); },
  win(big) { (big ? [523, 659, 784, 1047, 1319, 1568] : [659, 784, 1047]).forEach((f, i) => { this.tone(f, 0.38, { type: 'triangle', gain: 0.15, when: i * 0.085 }); this.tone(f * 2, 0.25, { gain: 0.05, when: i * 0.085 }); }); },
  lose() { [330, 294, 247].forEach((f, i) => this.tone(f, 0.26, { type: 'triangle', gain: 0.1, when: i * 0.13 })); },
  glass(v = 1) { const f = 1900 + Math.random() * 500; for (const [m, g] of [[1, 0.11], [2.3, 0.07], [4.1, 0.03]]) this.tone(f * m, 0.32, { gain: g * v }); },
  ice() { for (let i = 0; i < 3; i++) { const f = 2700 + Math.random() * 1700; this.tone(f, 0.09, { gain: 0.08, when: i * 0.055 }); this.noise(0.02, 5000, { gain: 0.12, when: i * 0.055 }); } },
  shake() { this.noise(0.09, 2600, { gain: 0.26, q: 0.7 }); this.tone(1700 + Math.random() * 900, 0.04, { gain: 0.05 }); },
  pop() { this.tone(300, 0.09, { gain: 0.35, to: 900 }); this.noise(0.3, 5200, { gain: 0.1, type: 'highpass' }); },
  fizz() { this.noise(0.9, 6500, { gain: 0.1, type: 'highpass', attack: 0.1 }); },
  sip() { this.noise(0.42, 900, { gain: 0.09, to: 2200, q: 3, attack: 0.18 }); this.tone(210, 0.11, { gain: 0.16, to: 140, when: 0.5 }); },
  step() { this.noise(0.07, 210 + Math.random() * 70, { gain: 0.26, type: 'lowpass' }); },
  ui() { this.tone(880, 0.05, { type: 'triangle', gain: 0.05 }); },
  hiss(d = 0.8, v = 1) { this.noise(d, 5200, { gain: 0.13 * v, type: 'highpass', attack: 0.06 }); },
  strike() { this.noise(0.22, 2600, { gain: 0.22, to: 5200, q: 0.8, attack: 0.03 }); this.noise(0.5, 420, { gain: 0.2, to: 900, q: 0.7, attack: 0.16, when: 0.16 }); },
  plop() { this.tone(520, 0.09, { gain: 0.16, to: 190 }); },
  stamp() { this.tone(110, 0.12, { gain: 0.5, to: 60 }); this.noise(0.05, 520, { gain: 0.42, q: 0.6 }); },
  blind(up) { for (let i = 0; i < 9; i++) this.noise(0.03, (up ? 1300 : 2100) + i * (up ? 110 : -90), { gain: 0.15, when: i * (up ? 0.022 : 0.034) }); this.tone(up ? 420 : 160, 0.08, { gain: 0.2, to: up ? 700 : 90, when: up ? 0.22 : 0.33 }); },
  whoosh() { this.noise(0.24, 500, { gain: 0.13, to: 1700, q: 0.8, attack: 0.09 }); },
  /** Muted-trumpet speech, one toot per syllable. */
  talk(text, pitch = 1) {
    if (!ac) return; const n = Math.min(13, Math.max(2, Math.round(text.length / 4.2))); let t = ac.currentTime + 0.03;
    for (let i = 0; i < n; i++) {
      const d = 0.07 + Math.random() * 0.07, f = 235 * pitch * pick([1, 1.12, 1.19, 1.33, 1.5, 0.89]) * (i === n - 1 ? 0.85 : 1), o = ac.createOscillator(), b = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 0.93, t); o.frequency.linearRampToValueAtTime(f, t + d * 0.4); o.frequency.linearRampToValueAtTime(f * 0.96, t + d); b.type = 'bandpass'; b.Q.value = 3.2; b.frequency.setValueAtTime(480, t); b.frequency.linearRampToValueAtTime(1500, t + d * 0.45); b.frequency.linearRampToValueAtTime(560, t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + 0.02); g.gain.linearRampToValueAtTime(0, t + d); o.connect(b); b.connect(g); g.connect(sfx); o.start(t); o.stop(t + d + 0.02); t += d + 0.015 + (Math.random() < 0.16 ? 0.07 : 0);
    }
  },
};
