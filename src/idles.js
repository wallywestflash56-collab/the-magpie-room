/* What the staff do when nobody needs them. Every routine can be cut short at any moment without leaving props behind. */
import * as THREE from 'three';
import { Kit } from './kit.js';
import { mat } from './materials.js';
import { Card, CHIP, chipMesh } from './props.js';
import { audio } from './audio.js';
import { clock, ease, lerp, pick, TAU } from './util.js';

const STOP = Symbol('stop');
class Turn {
  constructor(idler) { this.i = idler; this.d = idler.d; this.props = []; this.undo = []; this.dead = false; this.near = idler.near; }
  async wait(s) { await clock.wait(s); if (this.dead) throw STOP; }
  /** Play a clip; its events are skipped if the routine has been cut short. */
  act(clip, ev = []) { return this.d.act(clip, ev.map(([t, f]) => [t, () => this.dead || f()])); }
  prop(o) { this.i.group.add(o); this.props.push(o); return o; }
  card(r, suit) { const c = new Card(this.i.group, { r, suit }); this.props.push(c.obj); return c; }
  snd(f) { if (this.near && !this.dead) f(); }
  clean() { for (const o of this.props) { this.d.drop(o); const s = o.scale.x; clock.tween(0.14, (k) => o.scale.setScalar(Math.max(0.001, s * (1 - k)))).then(() => o.removeFromParent()); } this.props = []; for (const f of this.undo) f(); this.undo = []; this.d.look = null; this.d.tilt = undefined; }
}
/** Picks a routine every few seconds, never the same one twice in a row. */
export class Idler {
  constructor(station, moves, gap = [3.5, 8]) { this.st = station; this.d = station.dealer; this.group = station.group; this.moves = moves; this.gap = gap; this.t = 2 + Math.random() * 5; this.recent = []; this.glance = 3; this.run = null; this.near = false; }
  update(dt, free, viewer, seated) {
    const p = this.focus ??= this.st.focus.clone(); this.dist = Math.hypot(viewer.x - p.x, viewer.z - p.z); this.near = this.dist < 3.2; if (this.run || !free) return;
    /* between routines, look around the room */
    if (!seated && this.dist > 2.2) { this.glance -= dt; if (this.glance < 0) { if (this.gazing) { this.gazing = false; this.d.look = null; this.glance = 2 + Math.random() * 4; } else { this.gazing = true; this.d.look = this.st.w([(Math.random() - 0.5) * 7, 1.1 + Math.random() * 0.9, 2.2 + Math.random() * 2]); this.glance = 1.2 + Math.random() * 1.8; } } } else if (this.gazing) { this.gazing = false; this.d.look = null; }
    this.t -= dt * (seated ? 0.6 : 1); if (this.t < 0) { const ok = this.moves.filter((m) => !this.recent.includes(m.name) && (!m.when || m.when(this))); if (ok.length) this.start(pick(ok)); else this.t = 2; }
  }
  start(m) {
    if (typeof m === 'string') m = this.moves.find((x) => x.name === m); const io = (this.run = new Turn(this)); io.solid = m.solid; this.gazing = false; this.d.look = null; this.recent = [...this.recent, m.name].slice(-Math.min(3, this.moves.length - 2)); this.t = this.gap[0] + Math.random() * (this.gap[1] - this.gap[0]);
    io.done = (async () => { try { await m.fn(io, this.st, this.d); } catch (e) { if (e !== STOP) console.error(e); } if (!io.dead) { io.clean(); this.run = null; } })(); return io.done;
  }
  /** Drop everything. Routines marked solid are allowed to finish first. */
  async stop() { const io = this.run; this.gazing = false; this.d.look = null; if (!io) return; if (io.solid) return io.done; io.dead = true; this.run = null; io.clean(); }
}

/* ---------- routines anyone can do ---------- */
const at = (d) => ({ x: d.root.position.x, z: d.root.position.z, h: d.H });
export const yawn = { name: 'yawn', fn: async (io, st, d) => {
  const { x, z, h } = at(d); d.emote({ open: 1, lids: 0.92, brow: 1.4, smile: -0.2 }, 1.9); io.act({ R: [{ t: 0.55, p: [x - 0.03, 1.555 * h, z + 0.2], r: [-0.5, 1.25, 0.75], h: 'relax', at: 'palm' }, { t: 1.75, p: [x - 0.025, 1.57 * h, z + 0.195], h: 'flat', at: 'palm' }], body: [[0.6, -0.12, 0, 0.03, 0.012], [1.6, -0.16, 0, 0.05, 0.018], [2.4, 0]] }); d.tilt = 0.12; await io.wait(2); d.tilt = -0.1; d.emote({ lids: 0.5, brow: 0.6 }, 0.5); await io.wait(0.35); d.tilt = 0.08; await io.wait(0.3);
} };
/** Snap along with whatever is on the gramophone. */
export const groove = { name: 'groove', when: () => audio.on && audio.live, fn: async (io, st, d) => {
  const { x, z } = at(d), R = [], L = [], B = [], n = 12, b = 0.42; d.emote({ smile: 1.3, brow: 0.8, lids: 0.55 }, n * b);
  for (let i = 0; i < n; i++) { const t = 0.35 + i * b, s = i % 2 ? 1 : -1; B.push([t, 0.02, s * 0.13, s * 0.085, -0.016, s * 0.03], [t + b / 2, 0.02, s * 0.05, s * 0.03, 0.01, s * 0.01]); (s > 0 ? R : L).push({ t: t - 0.08, p: [x - s * 0.3, 1.2, z + 0.42], r: [-0.55, 0.3, 0.55], h: 'pinch' }, { t: t + 0.05, p: [x - s * 0.31, 1.24, z + 0.43], r: [-0.65, 0.2, 0.75], h: 'snap' }); }
  B.push([n * b + 0.7, 0]); io.act({ R, L, body: B }); for (let i = 0; i < n; i++) { await io.wait(i ? b : 0.35); d.tilt = i % 2 ? 0.13 : -0.13; io.snd(() => audio.tick(0.45)); }
} };
export const wave = { name: 'wave', when: (i) => i.dist > 1.6 && i.dist < 4.5, fn: async (io, st, d) => {
  const { x, z, h } = at(d), k = []; for (let i = 0; i < 5; i++) k.push({ t: 0.5 + i * 0.2, p: [x - 0.33 + (i % 2 ? 0.075 : -0.075), 1.6 * h, z + 0.3], r: [-1.35, i % 2 ? -0.3 : 0.3, 0], h: 'spread', at: 'palm' }); d.emote({ smile: 1.5, brow: 1.4 }, 1.8); io.act({ R: k, body: [[0.5, -0.03, -0.1, -0.05], [1.4, 0]] }); await io.wait(1.7);
} };
const cloth = () => { const g = new THREE.IcosahedronGeometry(0.055, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const n = 1 + 0.24 * Math.sin(p.getX(i) * 130) * Math.cos(p.getZ(i) * 110 + p.getY(i) * 60); p.setXYZ(i, p.getX(i) * n, p.getY(i) * 0.36 * n, p.getZ(i) * n * 1.2); } g.computeVertexNormals(); const m = new THREE.Mesh(g, mat.paper); m.castShadow = true; return m; };

/* ---------- Marguerite, blackjack ---------- */
export const marguerite = (TY) => [yawn, groove, wave,
  { name: 'bow', fn: async (io, st, d) => { const { x, z } = at(d), k = (s) => [{ t: 0.42, p: [x - s * 0.028, 1.42, z + 0.135], r: [-1.05, 0.7, 0.4], h: 'pinch' }, { t: 0.62, p: [x - s * 0.042, 1.42, z + 0.135] }, { t: 0.78, p: [x - s * 0.028, 1.42, z + 0.135] }, { t: 0.95, p: [x - s * 0.042, 1.425, z + 0.135] }, { t: 1.1, p: [x - s * 0.03, 1.42, z + 0.135] }]; io.act({ R: k(1), L: k(-1), body: [[0.5, -0.05], [1.2, 0]] }); await io.wait(0.8); d.emote({ smile: 1.1 }, 0.8); await io.wait(0.5); } },
  { name: 'sweep', fn: async (io, st, d) => { d.look = st.w([-0.1, TY, 0.3]); io.act({ R: [{ t: 0.4, p: [0.14, TY + 0.03, 0.3], r: [0.15, 0.6, 0], h: 'flat' }, { t: 0.8, p: [-0.3, TY + 0.03, 0.34], r: [0.15, -0.3, 0], h: 'flat' }, { t: 1.1, p: [0.1, TY + 0.03, 0.4], r: [0.15, 0.6, 0], h: 'flat' }, { t: 1.5, p: [-0.32, TY + 0.03, 0.42], r: [0.15, -0.3, 0], h: 'flat' }] }); await io.wait(1.6); } },
  /* a suit spread across the felt, turned over in one wave, and turned back */
  { name: 'ribbon', fn: async (io, st, d) => {
    const N = 13, Z = 0.33, X = (i) => -0.29 + i * 0.048, y = (i) => TY + 0.002 + i * 0.0012, cs = Array.from({ length: N }, (_, i) => { const c = io.card(i + 1, 1); c.obj.visible = false; return c; }); d.look = st.w([0, TY, Z]);
    io.act({ R: [{ t: 0.3, p: [0.02, TY - 0.09, 0.02], r: [0.6, 0, 0], h: 'hold' }, { t: 0.65, p: [X(0), TY + 0.06, Z - 0.02], r: [0.5, 0.1, 0], h: 'hold' }, { t: 0.78, p: [X(0), TY + 0.03, Z], r: [0.35, 0.2, 0], h: 'flat', stop: true }, { t: 1.5, p: [X(N - 1) + 0.03, TY + 0.035, Z], r: [0.3, 0.3, 0], h: 'flat' }, { t: 1.85, p: [0.12, TY + 0.1, 0.16], r: [0.2, 0.3, 0], h: 'relax' }] }, [[0.3, () => cs.forEach((c, i) => { c.obj.position.set(0.02, TY - 0.09, 0.05); d.hold(c.obj, 'R', { p: [0, -0.02 + i * 0.0012, 0.01], r: [-0.4, 0, Math.PI], blend: 0 }); c.obj.visible = true; })]]);
    await io.wait(0.8); cs.forEach((c, i) => { d.drop(c.obj); c.fly([X(i), y(i), Z], { up: false, dur: 0.08 + i * 0.053, hop: 0, sound: false, e: ease.linear }); }); io.snd(() => { audio.slide(); clock.wait(0.2).then(() => audio.slide()); clock.wait(0.42).then(() => audio.slide()); }); await io.wait(0.95);
    const turn = async (up) => { const s = up ? 1 : -1, a = up ? 0 : N - 1; io.act({ [up ? 'R' : 'L']: [{ t: 0.22, p: [X(a) - s * 0.05, TY + 0.03, Z], r: [0.45, s * 0.2, 0], h: 'point' }, { t: 0.4, p: [X(a) + s * 0.02, TY + 0.085, Z], h: 'point' }, { t: 0.95, p: [X(N - 1 - a) + s * 0.04, TY + 0.09, Z], h: 'point' }, { t: 1.3, p: [s * -0.24, TY + 0.06, 0.2], r: [0.2, 0.3, 0], h: 'relax' }], body: [[0.3, 0.05, 0, s * 0.05], [0.95, 0.05, 0, -s * 0.05], [1.4, 0]] }); await io.wait(0.32); for (let j = 0; j < N; j++) { const i = up ? j : N - 1 - j; cs[i].fly([X(i), y(up ? N - 1 - i : i), Z], { up, dur: 0.3, hop: 0.055, sound: false, e: ease.sine }); if (j % 3 === 0) io.snd(() => audio.card()); await io.wait(0.045); } await io.wait(0.35); };
    await turn(true); d.look = null; d.emote({ smile: 1.4, brow: 1.4 }, 1.2); d.tilt = 0.12; await io.wait(0.75); d.tilt = undefined; d.look = st.w([0, TY, Z]); await turn(false);
    io.act({ R: [{ t: 0.3, p: [X(N - 1) + 0.05, TY + 0.03, Z], r: [0.4, -0.5, 0], h: 'flat', stop: true }, { t: 0.75, p: [X(0) + 0.05, TY + 0.03, Z], r: [0.4, -0.4, 0], h: 'cup' }, { t: 1.05, p: [0.02, TY + 0.04, 0.12], r: [0.6, 0, 0], h: 'hold' }, { t: 1.25, p: [0.02, TY - 0.12, 0.02], r: [0.7, 0, 0], h: 'hold' }] }); await io.wait(0.3); io.snd(() => audio.slide()); cs.forEach((c, i) => c.fly([X(0), y(i), Z], { up: false, dur: 0.06 + i * 0.032, hop: 0, sound: false, e: ease.linear })); await io.wait(0.47); cs.forEach((c) => d.hold(c.obj, 'R', { blend: 0 })); await io.wait(0.5);
  } },
  /* flick a chip off the thumb, catch it, check it */
  { name: 'chip', fn: async (io, st, d) => {
    const c = io.prop(chipMesh(100)), x = -0.17, z = 0.24, y = TY + 0.25; c.visible = false; d.look = st.w([x, y, z]); io.act({ R: [{ t: 0.3, p: [-0.05, TY + 0.035, 0.08], r: [0.6, 0.3, 0], h: 'pinch' }, { t: 0.7, p: [x, y, z], r: [0.1, 0.4, 1.3], h: 'snap' }] }, [[0.29, () => { c.visible = true; c.position.set(-0.05, TY + 0.03, 0.08); d.hold(c, 'R', { p: [0, 0.008, 0], r: [0, 0, -1.2], blend: 0.06 }); io.snd(() => audio.chip(0.5)); }]]); await io.wait(0.8);
    for (const h of [0.3, 0.46]) { io.act({ R: [{ t: 0.12, p: [x, y - 0.035, z], h: 'snap' }, { t: 0.22, p: [x, y + 0.05, z], h: 'spread' }, { t: 0.5, p: [x, y + 0.01, z], r: [0.05, 0.4, 1.7], h: 'cup' }] }); await io.wait(0.18); d.drop(c); const p0 = c.position.clone(), T = h > 0.4 ? 0.78 : 0.62; io.snd(() => audio.bell(1)); d.look = st.w([x, y + h * 0.8, z]); await clock.tween(T, (_, s) => { c.position.set(p0.x, p0.y + 4 * h * s * (1 - s), p0.z); c.rotation.set(s * TAU * (h > 0.4 ? 4 : 3), 0, 0.3); }, ease.linear); if (io.dead) return; d.hold(c, 'R', { p: [0, 0.008, 0], r: [0, 0, -1.2], blend: 0.05 }); io.snd(() => audio.chip(0.6)); d.look = st.w([x, y, z]); io.act({ R: [{ t: 0.08, p: [x, y - 0.03, z], r: [0.1, 0.4, 1.3], h: 'snap' }, { t: 0.3, p: [x, y, z], h: 'snap' }] }); await io.wait(0.34); }
    d.emote({ smile: 1.3, brow: 1.1 }, 1); io.act({ R: [{ t: 0.4, p: [-0.05, TY + 0.035, 0.08], r: [0.6, 0.3, 0], h: 'pinch' }] }); await io.wait(0.42); io.snd(() => audio.chip(0.5));
  } },
];

/* ---------- Basil, roulette ---------- */
export const basil = (TY, WX, WZ) => [yawn, groove, wave,
  { name: 'moustache', fn: async (io, st, d) => { const { x, z } = at(d); const k = (s) => [{ t: 0.45, p: [x - s * 0.045, 1.655, z + 0.165], r: [-1.15, 0.75, 0.5], h: 'pinch' }, { t: 0.62, p: [x - s * 0.062, 1.665, z + 0.16], r: [-1.2, 0.6, 0.1] }, { t: 0.8, p: [x - s * 0.045, 1.655, z + 0.165], r: [-1.15, 0.8, 0.7] }, { t: 0.98, p: [x - s * 0.066, 1.672, z + 0.158], r: [-1.2, 0.6, 0.0] }]; io.act({ R: k(1), L: k(-1), body: [[0.5, -0.05, 0.05], [1.3, 0]] }); d.emote({ brow: 0.9, smile: 1.1, lids: 0.45 }, 1.3); await io.wait(1.25); } },
  { name: 'nudge', fn: async (io, st, d) => { const { x, z } = at(d); d.look = st.w([WX, TY, WZ]); io.act({ at: { x, z, ry: 0 }, R: [{ t: 0.5, p: [WX + 0.2, TY + 0.13, WZ - 0.12], r: [0.5, -0.4, 0], h: 'point' }, { t: 0.75, p: [WX + 0.1, TY + 0.14, WZ - 0.2], r: [0.4, -0.6, 0], h: 'point' }] }, [[0.6, () => st.nudge()]]); await io.wait(1.9); } },
  /* the pocket watch: out, open, a tap, a shake of the head, away */
  { name: 'watch', fn: async (io, st, d) => {
    const { x, z } = at(d), w = io.prop(new THREE.Group()), k = new Kit(); k.cyl(mat.brass, 0.03, 0.03, 0.009, 0, 0, 0, { rx: Math.PI / 2, seg: 32 }); k.cyl(mat.paper, 0.0255, 0.0255, 0.0096, 0, 0, 0, { rx: Math.PI / 2, seg: 32 }); k.torus(mat.brass, 0.007, 0.0018, 0, 0.037, 0); k.box(mat.black, 0.002, 0.018, 0.0012, 0, 0.008, 0.0056); k.box(mat.black, 0.013, 0.002, 0.0012, 0.006, 0, 0.0056); k.build(w); w.visible = false; const h = [x - 0.13, 1.34, z + 0.33];
    io.act({ R: [{ t: 0.35, p: [x - 0.09, 1.08, z + 0.17], r: [-0.3, 0.9, 0.3], h: 'pinch' }, { t: 0.55, p: [x - 0.09, 1.075, z + 0.165], h: 'pinch' }, { t: 1.0, p: h, r: [-0.5, 0.45, 1.3], h: 'pinch' }] }, [[0.5, () => { w.visible = true; w.position.set(x - 0.09, 1.06, z + 0.16); d.hold(w, 'R', { p: [0, 0.03, 0.018], r: [0.6, Math.PI, -1.25], blend: 0.3 }); io.snd(() => audio.tick(0.5)); }]]); await io.wait(0.7); d.look = st.w([h[0], h[1], h[2]]); await io.wait(0.6); d.emote({ brow: 1.3, smile: -0.2 }, 1.4);
    await io.wait(0.5); io.act({ R: [{ t: 0.4, p: [x - 0.165, 1.7, z + 0.05], r: [-1.1, 0.3, 0.5], h: 'pinch' }, { t: 2, p: [x - 0.162, 1.7, z + 0.05], h: 'pinch' }], body: [[0.4, 0, 0.05, -0.05], [2, 0]] }); d.look = st.w([1.2, 1.9, 2.4]); d.tilt = 0.17; await io.wait(0.5); for (let i = 0; i < 5; i++) { io.snd(() => audio.tick(0.5)); await io.wait(0.27); } d.emote({ brow: 1.6, smile: 0.8 }, 0.9); d.tilt = undefined; d.look = null; await io.wait(0.2); io.act({ R: [{ t: 0.4, p: [x - 0.09, 1.08, z + 0.17], r: [-0.3, 0.9, 0.3], h: 'pinch' }, { t: 0.55, p: [x - 0.09, 1.06, z + 0.16] }] }); await io.wait(0.52); w.visible = false; await io.wait(0.15);
  } },
  /* a spare ball, hand to hand, higher every time, the last one behind his eyes */
  { name: 'ball', fn: async (io, st, d) => {
    const { x, z } = at(d), b = io.prop(new THREE.Mesh(new THREE.SphereGeometry(0.014, 18, 12), st.ball.material)), y = 1.22, Z = z + 0.42, X = [x - 0.17, x + 0.17], P = [[0.32, 0.5], [0.42, 0.58], [0.56, 0.66], [0.36, 0.5]], up = (s, dy = 0) => ({ p: [X[s], y + dy, Z], r: [-0.15, 0.25, 1.95], h: 'cup', at: 'palm' }); b.castShadow = true; b.visible = false; b.position.set(X[0], y, Z);
    io.act({ R: [{ t: 0.4, ...up(0) }], L: [{ t: 0.4, ...up(1) }] }, [[0.36, () => { b.position.set(X[0], y + 0.035, Z); b.visible = true; }]]); await io.wait(0.5);
    for (const [i, [h, T]] of P.entries()) { const a = i % 2, f = a ? 'L' : 'R', g = a ? 'R' : 'L'; io.act({ [f]: [{ t: 0.12, ...up(a, -0.05) }, { t: 0.24, ...up(a, 0.06), h: 'spread' }, { t: 0.6, ...up(a) }], [g]: [{ t: 0.24 + T * 0.7, ...up(1 - a, 0.03), h: 'spread' }, { t: 0.24 + T + 0.08, ...up(1 - a, -0.05) }, { t: 0.24 + T + 0.26, ...up(1 - a) }], body: [[0.12, 0.02, 0, 0, -0.012], [0.3, -0.03, 0, a ? 0.03 : -0.03, 0.008], [0.8, 0]] }); clock.tween(0.21, (k, s) => { if (!io.dead) b.position.y = y + 0.035 - Math.sin(s * Math.PI) * 0.045 + s * 0.05; }, ease.linear); await io.wait(0.215); const p0 = b.position.clone(); await clock.tween(T, (_, s) => { b.position.set(lerp(p0.x, X[1 - a], s), lerp(p0.y, y + 0.03, s) + 4 * h * s * (1 - s), Z); d.look = io.dead ? null : st.w([b.position.x, b.position.y, Z]); }, ease.linear); if (io.dead) return; io.snd(() => audio.tick(0.6)); clock.tween(0.3, (_, s) => { if (!io.dead) b.position.y = y + 0.032 - Math.sin(s * Math.PI) * 0.05; }, ease.linear); await io.wait(0.32); }
    d.look = null; d.emote({ smile: 1.3, brow: 1.2 }, 1); io.act({ R: [{ t: 0.35, p: [x - 0.1, 1.06, z + 0.17], r: [0, 0.9, 0.3], h: 'fist', at: 'grip' }] }); clock.tween(0.3, (k) => { if (!io.dead) b.position.set(X[0], y + 0.03 - k * 0.15, lerp(Z, z + 0.2, k)); }).then(() => (b.visible = false)); await io.wait(0.5);
  } },
  /* a cloth round the rim of the wheel */
  { name: 'rim', fn: async (io, st, d) => {
    const { x, z } = at(d), c = io.prop(cloth()), K = [], n = 9; c.visible = false; for (let i = 0; i <= n; i++) { const a = -0.35 - Math.abs(((i / n) * 2) % 2 - 1) * 1.15; K.push({ t: 0.7 + i * 0.26, p: [WX + Math.cos(a) * 0.4, TY + 0.15, WZ + Math.sin(a) * 0.4], r: [0.45, -0.2, 0], h: 'flat', at: 'palm' }); } d.look = st.w([WX + 0.2, TY + 0.1, WZ - 0.2]);
    io.act({ at: { x, z, ry: 0 }, R: [{ t: 0.3, p: [x - 0.18, TY - 0.1, z + 0.25], r: [0.4, 0, 0], h: 'cup', at: 'palm' }, ...K, { t: 0.7 + n * 0.26 + 0.5, p: [x - 0.18, TY - 0.12, z + 0.25], r: [0.4, 0, 0], h: 'cup', at: 'palm' }], body: [[0.8, 0.06, -0.08], [3, 0.06, -0.08], [3.6, 0]] }, [[0.3, () => { c.visible = true; d.hold(c, 'R', { at: 'palm', p: [0, -0.03, 0.02], r: [0, 0, 0], blend: 0 }); }]]); for (let i = 0; i < 5; i++) { await io.wait(i ? 0.52 : 0.9); io.snd(() => audio.slide()); } await io.wait(0.75);
  } },
];

/* ---------- Celestine, baccarat ---------- */
export const celestine = (TY) => [yawn, groove, wave,
  { name: 'glasses', fn: async (io, st, d) => { const { x, z, h } = at(d); d.tilt = -0.08; io.act({ R: [{ t: 0.42, p: [x - 0.1, 1.67 * h, z + 0.16], r: [-0.75, 0.95, 0.5], h: 'pinch' }, { t: 0.6, p: [x - 0.1, 1.655 * h, z + 0.165] }, { t: 0.78, p: [x - 0.1, 1.682 * h, z + 0.155] }, { t: 1.0, p: [x - 0.13, 1.67 * h, z + 0.18], h: 'relax' }], body: [[0.5, 0.05], [1, -0.02], [1.4, 0]] }); d.emote({ lids: 0.5, brow: 1.1, smile: 0.3 }, 1); await io.wait(1.2); } },
  /* twirl the palette: up, over twice, and back into the grip */
  { name: 'palette', fn: async (io, st, d) => {
    const { x, z } = at(d), P = st.pal, y = 1.2, g = [x - 0.22, y, z + 0.33]; io.undo.push(() => { d.drop(P); st.palHome(); }); d.look = st.w([P.position.x, TY, P.position.z]); io.act({ R: [{ t: 0.35, p: [P.position.x - 0.2, TY + 0.04, P.position.z], r: [0.25, -0.4, 0], h: 'grip', at: 'grip' }, { t: 0.8, p: g, r: [-0.5, 0.35, 0.2], h: 'grip', at: 'grip' }] }, [[0.36, () => d.hold(P, 'R', { p: [0, 0, 0.27], r: [0, 0, 0], at: 'grip', blend: 0.3 })]]); await io.wait(0.95);
    d.emote({ smile: 1.2, brow: 1.3 }, 1.6); d.look = st.w([g[0], y + 0.45, g[2]]); io.act({ R: [{ t: 0.16, p: [g[0], y - 0.09, g[2]], r: [-0.3, 0.35, 0.2], at: 'grip' }, { t: 0.32, p: [g[0], y + 0.1, g[2]], r: [-0.7, 0.35, 0.2], h: 'spread', at: 'grip' }, { t: 0.95, p: [g[0], y + 0.05, g[2]], r: [-0.5, 0.35, 0.2], h: 'spread', at: 'grip' }, { t: 1.06, p: [g[0], y - 0.05, g[2]], h: 'grip', at: 'grip' }, { t: 1.3, p: g, h: 'grip', at: 'grip' }], body: [[0.16, 0.05, 0, 0, -0.025], [0.34, -0.08, 0, 0, 0.012], [1.06, 0.03, 0, 0, -0.02], [1.4, 0]] }); await io.wait(0.28); io.snd(() => audio.whoosh()); d.drop(P);
    const c0 = new THREE.Vector3(0, 0.02, -0.16), q0 = P.quaternion.clone(), m0 = c0.clone().applyQuaternion(q0).add(P.position), ax = new THREE.Vector3(1, 0, 0).applyQuaternion(q0), q = new THREE.Quaternion(); await clock.tween(0.72, (_, s) => { if (io.dead) return; P.quaternion.copy(q0).premultiply(q.setFromAxisAngle(ax, -TAU * 2 * s)); const m = m0.clone(); m.y += 4 * 0.5 * s * (1 - s) - 0.06 * s; P.position.copy(m).sub(c0.clone().applyQuaternion(P.quaternion)); }, ease.linear); if (io.dead) return;
    d.hold(P, 'R', { p: [0, 0, 0.27], r: [0, 0, 0], at: 'grip', blend: 0.07 }); io.snd(() => audio.tick(0.9)); await io.wait(0.45); d.look = null; await st.putPal(io);
  } },
  /* two stacks of chips riffled into one, twice */
  { name: 'riffle', fn: async (io, st, d) => {
    const N = 6, Z = 0.27, S = [], X = 0.036, y = (i) => TY + CHIP.h * (i + 0.5); for (let s = 0; s < 2; s++) for (let i = 0; i < N; i++) { const c = io.prop(chipMesh(s ? 25 : 500)); c.position.set(s ? X : -X, y(i), 0.09); c.visible = false; S.push({ c, s, i }); } d.look = st.w([0, TY, Z]); const hands = (dx, dy, t, h = 'pinch') => ({ R: { t, p: [-X - dx, TY + dy, Z - 0.01], r: [0.75, 0.75, 0], h }, L: { t, p: [X + dx, TY + dy, Z - 0.01], r: [0.75, 0.75, 0], h } });
    const run = (list) => io.act({ R: list.map((k) => k.R), L: list.map((k) => k.L) }); run([hands(0.03, 0.06, 0.35)]); await io.wait(0.3); S.forEach((q) => { q.c.visible = true; clock.tween(0.3, (k) => { if (!io.dead) q.c.position.z = lerp(0.09, Z, k); }); }); io.snd(() => audio.chip(0.7)); await io.wait(0.35);
    for (let r = 0; r < 2; r++) { run([hands(0.022, 0.04, 0.12), hands(0.012, 0.075, 0.3), hands(0.012, 0.05, 0.62), hands(0.022, 0.09, 0.85, 'spread')]); await io.wait(0.16); for (let j = 0; j < N * 2; j++) { const q = S.find((p) => p.s === j % 2 && p.i === j >> 1), p0 = q.c.position.clone(); clock.tween(0.15, (k, u) => { if (!io.dead) q.c.position.set(lerp(p0.x, 0, k), lerp(p0.y + 0.03 * Math.sin(Math.PI * u), y(j), k), Z); }); if (j % 2) io.snd(() => audio.chip(0.35)); await io.wait(0.034); } await io.wait(0.4);
      if (r) break; run([hands(0.0, 0.06, 0.15), hands(0.01, 0.05, 0.4), hands(0.02, 0.045, 0.55)]); await io.wait(0.18); S.forEach((q) => { const p0 = q.c.position.clone(); clock.tween(0.24, (k) => { if (!io.dead) q.c.position.set(lerp(p0.x, q.s ? X : -X, k), lerp(p0.y, y(q.i), k), Z); }); }); io.snd(() => audio.chip(0.7)); await io.wait(0.4); }
    d.look = null; d.emote({ smile: 1.2, brow: 1 }, 1); await io.wait(0.3); run([hands(-0.02, 0.05, 0.3), { R: { t: 0.7, p: [-0.05, TY + 0.05, 0.1], h: 'pinch' }, L: { t: 0.7, p: [0.05, TY + 0.05, 0.1], h: 'pinch' } }]); await io.wait(0.32); io.snd(() => audio.slide()); S.forEach((q) => clock.tween(0.36, (k) => { if (!io.dead) q.c.position.z = lerp(Z, 0.085, k); })); await io.wait(0.4);
  } },
  /* nine cards snapped open into a fan, and a little breeze */
  { name: 'fan', fn: async (io, st, d) => {
    const { x, z } = at(d), N = 9, g = io.prop(new THREE.Group()), cs = Array.from({ length: N }, (_, i) => { const c = new Card(g, { r: i + 5, suit: 3 }); c.obj.quaternion.identity(); return c; }), h = [x - 0.2, 1.42, z + 0.34], set = (k) => cs.forEach((c, i) => { const a = (i - (N - 1) / 2) * 0.17 * k; c.obj.rotation.set(0, a, 0); c.obj.position.set(Math.sin(a) * -0.085, i * 0.0011, Math.cos(a) * -0.085); }); set(0); g.visible = false;
    io.act({ R: [{ t: 0.35, p: [x - 0.12, TY - 0.05, z + 0.24], r: [0.5, 0.2, 0], h: 'pinch' }, { t: 0.8, p: h, r: [-0.95, 0.5, 0.35], h: 'pinch' }] }, [[0.36, () => { g.visible = true; g.position.set(x - 0.12, TY - 0.05, z + 0.24); d.hold(g, 'R', { p: [0, 0, 0.004], r: [0, Math.PI, 0], blend: 0 }); }]]); await io.wait(0.8); d.look = st.w([h[0], h[1] + 0.1, h[2]]); io.snd(() => { audio.flip(); audio.slide(); }); await clock.tween(0.26, (k) => set(k), ease.outBack); if (io.dead) return; await io.wait(0.3); d.look = null; d.emote({ lids: 0.8, smile: 1.1 }, 1.9); d.tilt = 0.1; const K = []; for (let i = 0; i < 9; i++) K.push({ t: 0.18 + i * 0.19, p: [h[0] + 0.04, h[1] + 0.02, h[2] + (i % 2 ? 0.03 : -0.05)], r: [-0.95 + (i % 2 ? 0.28 : -0.22), 0.65, 0.35], h: 'pinch' }); io.act({ R: K, body: [[0.4, -0.05], [1.8, -0.05], [2.3, 0]] }); for (let i = 0; i < 4; i++) { await io.wait(0.42); io.snd(() => audio.noise(0.16, 700, { gain: 0.05, attack: 0.06 })); }
    d.tilt = undefined; await clock.tween(0.18, (k) => set(1 - k)); if (io.dead) return; io.snd(() => audio.card()); io.act({ R: [{ t: 0.45, p: [x - 0.12, TY - 0.09, z + 0.24], r: [0.5, 0.2, 0], h: 'pinch' }] }); await io.wait(0.46);
  } },
];

/* ---------- Otto, bar ---------- */
/** Put the glass and cloth down first, take them up again afterwards. */
const free = (fn, solid) => async (io, b, d) => { b.resting = true; io.undo.push(() => { b.resting = false; }); await b.stopPolish(); if (io.dead) return; await fn(io, b, d); if (!io.dead) { b.resting = false; b.startPolish(true); } };
export const otto = (CT, WORK) => [
  { ...yawn, fn: free(yawn.fn) }, { ...groove, fn: free(groove.fn) }, { ...wave, fn: free(wave.fn) },
  /* three pieces of fruit in the air */
  { name: 'juggle', fn: free(async (io, b, d) => {
    const c = [b.gm.orange, b.gm.lime, b.gm.cherry], S = [0.034, 0.028, 0.026], x = WORK, y = 1.3, z = 0.42, f = 0.64, w = 0.26, H = f + w, C = (2 * H) / 3, END = 4.9, out = 0.23, inn = 0.1, sx = (h) => (h ? 1 : -1), board = [WORK + 0.46, CT + 0.05, 0.4];
    const B = c.map((m, i) => { const o = io.prop(new THREE.Mesh(new THREE.SphereGeometry(S[i], 24, 16), m)); o.castShadow = true; o.position.set(board[0] - 0.05 + i * 0.05, board[1], board[2]); return o; }), first = [0, 1, 2].map((i) => 0.75 + i * C), hand0 = [0, 1, 2].map((i) => (i % 1 ? 1 : 0));
    const keys = (h) => { const K = [], t0 = 0.75 + (h ? C / 2 : 0); for (let t = t0; t < END + 0.1; t += C) K.push({ t: t - 0.02, p: [x + sx(h) * out, y, z], h: 'cup' }, { t: t + w * 0.5, p: [x + sx(h) * (out + inn) * 0.5, y - 0.06, z], h: 'cup' }, { t: t + w, p: [x + sx(h) * inn, y + 0.02, z], h: 'spread' }, { t: t + w + (C - w) * 0.5, p: [x + sx(h) * (out + inn) * 0.52, y + 0.035, z], h: 'spread' }); return K.map((k) => ({ ...k, at: 'palm', r: [-0.12, 0.2, 1.95] })); };
    const body = []; for (let t = 0.75, i = 0; t < END; t += C / 2, i++) body.push([t, 0, 0, (i % 2 ? 1 : -1) * 0.022, i % 2 ? 0.006 : -0.008]); body.push([END + 0.6, 0]); d.emote({ smile: 1.4, brow: 1.3 }, END); io.act({ R: keys(0), L: keys(1), body });
    let last = [-1, -1, -1]; await clock.tween(END + 0.6, (_, s) => { if (io.dead) return; const t = s * (END + 0.6); let top = 0; B.forEach((o, i) => { const u = t - first[i], p = o.position; if (u < 0) { const q = 1 + u / 0.45; if (q > 0) p.set(lerp(board[0] - 0.05 + i * 0.05, x - out, q), lerp(board[1], y + 0.04, q) + 4 * 0.34 * q * (1 - q), lerp(board[2], z, q)); return; } const n = Math.floor(u / H), h = (hand0[i] + n) % 2, v = u - n * H, catchT = first[i] + n * H; if (n !== last[i]) { last[i] = n; io.snd(() => audio.noise(0.05, 480, { gain: 0.16, type: 'lowpass' })); }
      if (catchT > END - 0.35) { const q = Math.min(1, (t - catchT) / 0.5), a = x + sx(h) * out; p.set(lerp(a, board[0] - 0.05 + i * 0.05, q), lerp(y + 0.04, board[1], q) + 4 * 0.2 * q * (1 - q), lerp(z, board[2], q)); return; }
      if (v < w) { const k = v / w; p.set(x + sx(h) * lerp(out, inn, k), y + 0.04 - Math.sin(Math.PI * k) * 0.06 + k * 0.02, z); } else { const k = (v - w) / f; p.set(lerp(x + sx(h) * inn, x - sx(h) * out, k), y + 0.06 - 0.02 * k + 4 * 0.5 * k * (1 - k), z + 0.0); } o.rotation.x = t * 5; if (p.y > top) { top = p.y; d.look = b.w([p.x, p.y, p.z]); } }); }, ease.linear); if (io.dead) return; d.look = null; d.sp.squash.v += 4; await io.wait(0.2);
  }) },
  /* wipe the counter down, walking as he goes */
  { name: 'wipe', fn: free(async (io, b, d) => {
    const c = io.prop(cloth()); c.position.set(WORK - 0.2, CT + 0.02, 0.3); const X0 = WORK, X1 = WORK + 0.42; io.undo.push(() => { b.tx = d.root.position.x; }); d.hold(c, 'R', { at: 'palm', p: [0, -0.03, 0.02], r: [0, 0, 0], blend: 0 });
    for (const [a, e] of [[X0, X1], [X1, X0]]) { const K = []; for (let i = 0; i <= 10; i++) { const u = i / 10, q = i * 1.55; K.push({ t: 0.3 + i * 0.16, p: [lerp(a, e, u) - 0.16 + Math.cos(q) * 0.085, CT + 0.045, 0.6 - d.root.position.z + Math.sin(q) * 0.06], at: 'palm', r: [0.12, 0.25 + Math.cos(q) * 0.2, 0], h: 'flat', local: false }); } d.look = b.w([lerp(a, e, 0.5), CT, 0.6]); const x0 = d.root.position.x; d.R.play(K.map((k) => ({ ...k, p: [k.p[0] - lerp(a, e, Math.max(0, (k.t - 0.3) / 1.6)), k.p[1], k.p[2]] }))); clock.tween(1.9, (k) => { if (!io.dead) { d.root.position.x = lerp(x0, e, k); b.tx = e; } }, ease.sine); for (let i = 0; i < 4; i++) { await io.wait(0.48); io.snd(() => audio.slide()); } }
    d.look = null; await io.wait(0.2);
  }) },
  /* elbow on the bar, chin in hand, fingers drumming */
  { name: 'lean', fn: free(async (io, b, d) => {
    const x = WORK, K = []; for (let i = 0; i < 16; i++) K.push({ t: 0.6 + i * 0.16, p: [x + 0.2, CT + 0.035, 0.42], at: 'palm', r: [0.1, 0.35, 0], h: [0.06 + (i % 3 === 0) * 0.34, 0.06 + (i % 3 === 1) * 0.34, 0.06 + (i % 3 === 2) * 0.34, 0.1, 0.3, 0.3] }); d.emote({ smile: 0.15, lids: 0.55, brow: -0.2 }, 3); d.tilt = -0.16; d.look = b.w([1.8, 1.2, 3]); io.act({ R: [{ t: 0.6, p: [x - 0.045, 1.47, 0.29], at: 'palm', r: [-1.05, 0.6, 0.9], h: 'cup' }, { t: 3, p: [x - 0.045, 1.465, 0.29], at: 'palm' }], L: K, body: [[0.6, 0.27, -0.05, -0.05, -0.035], [3, 0.29, -0.05, -0.05, -0.04], [3.6, 0]] }); for (let i = 0; i < 5; i++) { await io.wait(0.55); io.snd(() => audio.tick(0.2)); } d.emote({ brow: 1, smile: 0.8 }, 0.8); d.tilt = undefined; await io.wait(0.7);
  }) },
  /* take a bottle down, spin it, put it back */
  { name: 'bottle', solid: true, fn: free(async (io, b) => { const q = b.bottles[pick(['gin', 'violet', 'vermouth'])]; await b.fetch(q, true); await b.putBack(q); }) },
];
