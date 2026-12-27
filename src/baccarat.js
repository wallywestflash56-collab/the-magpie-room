import * as THREE from 'three';
import { Kit } from './kit.js';
import { mat, blob } from './materials.js';
import * as T from './textures.js';
import { Character, CAST } from './character.js';
import { Card, CARD, CHIP, chipMesh, hop, stackPos } from './props.js';
import { Idler, celestine } from './idles.js';
import { audio } from './audio.js';
import { clock, ease, lerp, pick, TAU } from './util.js';
import * as L from './logic.js';

const TY = 0.94, HX = 1.16, HZ = 1.0, HR = 0.46, CZ = 0.385; // felt height, half width, depth, corner radius, card row
const MOUTH = [0.53, TY + 0.034, 0.215], HAND = [0.1, TY + 0.04, 0.27], TRAY = [0, TY + 0.03, 0.07], DISCARD = [-0.76, TY + 0.01, 0.2], PAL = [-0.42, TY + 0.005, 0.17], REACH = 0.27;
const BOX = { P: [-0.63, -0.2], T: [-0.17, 0.17], B: [0.2, 0.63] }, BZ0 = 0.56, BZ1 = 0.82, BZ = 0.71, NAME = { P: 'Player', B: 'Banker', T: 'Tie' }, KEYS = ['P', 'T', 'B'], NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const mid = (k) => (BOX[k][0] + BOX[k][1]) / 2;

export class Baccarat {
  constructor(ctx, scene, x, z, ry) {
    this.ctx = ctx; this.name = 'Baccarat'; this.prompt = 'Sit down at baccarat'; const g = (this.group = new THREE.Group()); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); g.updateMatrixWorld(true);
    this.seat = { p: [0, 1.7, 1.46], look: [0, 1.13, 0.12] }; this.closeView = (s) => ({ p: [s * 0.2, 1.62, 1.2], look: [s * 0.3, 0.98, 0.26], half: 0.36 }); this.spot = this.w([0, 0, 1.5]); this.focus = this.w([0, 1, 0.5]); this.fov = 62; this.half = 0.84; this.tall = { p: [0, 1.86, 1.2], look: [0, 1.06, 0.2] };
    this.chip = 25; this.bets = new Map(); this.lastBets = []; this.history = []; this.cards = { P: this.newHand(), B: this.newHand() }; this.phase = 'bet'; this.shoe = []; this.discards = 0; this.build(g);
    const d = (this.dealer = new Character(g, { ...CAST.celestine, idle: (t) => this.idle(t) })); d.root.position.set(0, 0, -0.31); d.ledge = { y: TY, z: 0.28 }; d.onSay = (s, n) => { ctx.caption('Celestine', s, n); audio.talk(s, 1.12); };
    this.idler = new Idler(this, celestine(TY));
  }
  w(p) { return this.group.localToWorld(new THREE.Vector3(...p)); }
  newHand() { return { cards: [], objs: [], shown: 0 }; }
  idle(t) {
    const y = Math.sin(t * 1.45) * 0.002; if (this.phase !== 'bet') return { R: { p: [-0.24, TY + 0.034 + y, 0.2], at: 'palm', r: [0.1, 0.3, 0.05], h: 'relax' }, L: { p: [0.24, TY + 0.034 + y, 0.2], at: 'palm', r: [0.1, 0.3, 0.05], h: 'relax' }, body: [0.03, 0, 0, 0, 0] };
    const q = Math.max(0, Math.sin(t * 0.8)) * Math.sin(t * 5) * 0.12; // between hands: fingers laced over the chip tray, one thumb keeping time
    return { R: { p: [-0.045, TY + 0.075 + y, 0.2], at: 'palm', r: [0.15, 0.95, 0.4], h: [0.3, 0.3, 0.32, 0.35, 0.3 + q, 0.3] }, L: { p: [0.04, TY + 0.1 + y, 0.215], at: 'palm', r: [0.15, 1.0, 0.42], h: [0.36, 0.36, 0.38, 0.4, 0.3, 0.3] }, body: [0.02, 0, 0, 0, 0] };
  }
  /* ---------- the table ---------- */
  build(g) {
    const k = new Kit(), S = 2048 / 2.4, px = (x) => (x + 1.2) * S, pz = (z) => z * S;
    const line = (hx, hz, r, n = 18) => { const p = [[-hx, 0]]; for (let i = 0; i <= n; i++) { const a = (i / n) * (Math.PI / 2); p.push([-hx + r - Math.cos(a) * r, hz - r + Math.sin(a) * r]); } for (let i = n; i >= 0; i--) { const a = (i / n) * (Math.PI / 2); p.push([hx - r + Math.cos(a) * r, hz - r + Math.sin(a) * r]); } p.push([hx, 0]); return p; };
    const shape = (pts) => new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    const top = new THREE.ShapeGeometry(shape(line(HX - 0.03, HZ - 0.03, HR - 0.03)), 1).rotateX(-Math.PI / 2), uv = top.attributes.uv, p = top.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + 1.2) / 2.4, 1 - p.getZ(i) / 1.2);
    const map = T.felt(2048, 1024, '#45204d', (c) => {
      const gold = '#e8c47c', rr = (x0, z0, x1, z1, r) => { c.beginPath(); c.roundRect(px(x0), pz(z0), (x1 - x0) * S, (z1 - z0) * S, r); }; c.strokeStyle = c.fillStyle = gold; c.textAlign = 'center'; c.textBaseline = 'middle';
      const edge = (o, w) => { c.lineWidth = w; c.beginPath(); line(HX - o, HZ - o, HR - o).forEach(([x, z], i) => (i ? c.lineTo(px(x), pz(z)) : c.moveTo(px(x), pz(z)))); c.stroke(); }; edge(0.085, 5); edge(0.1, 1.6);
      for (const key of KEYS) { const [a, b] = BOX[key], col = { P: '#24486b', T: '#1f5a43', B: '#7a1f2a' }[key]; c.globalAlpha = 0.78; c.fillStyle = col; rr(a, BZ0, b, BZ1, 26); c.fill(); c.globalAlpha = 1; c.lineWidth = 5; c.stroke(); c.lineWidth = 1.5; rr(a + 0.012, BZ0 + 0.012, b - 0.012, BZ1 - 0.012, 18); c.stroke(); c.fillStyle = gold; c.font = `${key === 'T' ? 62 : 66}px Limelight`; c.fillText(NAME[key].toUpperCase(), px((a + b) / 2), pz(BZ0 + 0.062), (b - a) * S - 40); }
      c.font = '600 27px "Barlow Condensed"'; c.globalAlpha = 0.8; c.fillText('PAYS 1 TO 1', px(mid('P')), pz(BZ1 - 0.03)); c.fillText('PAYS 8 TO 1', px(0), pz(BZ1 - 0.03)); c.fillText('PAYS 1 TO 1 · THREE-CARD 7 PUSHES', px(mid('B')), pz(BZ1 - 0.03), 340);
      c.globalAlpha = 0.6; c.lineWidth = 2.5; for (const s of [-1, 1]) { for (const x of [0.25, 0.362]) { rr(s * x - 0.055, CZ - 0.075, s * x + 0.055, CZ + 0.075, 9); c.stroke(); } rr(s * 0.507 - 0.075, CZ - 0.055, s * 0.507 + 0.075, CZ + 0.055, 9); c.stroke(); }
      c.globalAlpha = 0.9; T.magpie(c, px(0), pz(CZ), 56, { body: gold, belly: '#45204d', tail: gold, beak: gold }); c.globalAlpha = 1;
    });
    k.add(new THREE.MeshStandardMaterial({ map, roughness: 0.97, envMapIntensity: 0.15 }), top, 0, TY, 0);
    k.add(mat.mahog, new THREE.ExtrudeGeometry(shape(line(HX, HZ, HR)), { depth: 0.1, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2), 0, TY - 0.104, 0); k.add(mat.brass, new THREE.ExtrudeGeometry(shape(line(HX + 0.006, HZ + 0.006, HR)), { depth: 0.012, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2), 0, TY - 0.075, 0);
    const rail = line(HX, HZ, HR).map(([x, z]) => [x, TY + 0.004, z]), pad = (mat.leatherPlum ??= Object.assign(mat.leather.clone(), { color: new THREE.Color('#2b1220') })); k.tube(pad, rail, 0.045, { len: 130, seg: 14 }); for (const s of [-1, 1]) k.ball(mat.brass, 0.047, s * HX, TY + 0.004, 0); for (let i = 0; i < rail.length; i += 3) k.ball(mat.brass, 0.0065, rail[i][0] * 1.036, TY - 0.012, rail[i][2] * 1.04, { seg: 8, seg2: 6 });
    k.box(mat.mahog, HX * 2, 0.05, 0.05, 0, TY - 0.016, -0.005, { r: 0.015 });
    for (const s of [-1, 1]) { k.lathe(mat.mahog, [[0, 0.86], [0.2, 0.85], [0.16, 0.8], [0.085, 0.74], [0.07, 0.6], [0.115, 0.42], [0.12, 0.33], [0.075, 0.22], [0.06, 0.12], [0.1, 0.08], [0, 0.08]], s * 0.62, 0.01, 0.47, { seg: 32 }); k.torus(mat.brass, 0.085, 0.009, s * 0.62, 0.74, 0.47, { rx: Math.PI / 2 }); k.box(mat.mahog, 0.12, 0.09, 0.7, s * 0.62, 0.07, 0.47, { r: 0.03, seg: 4 }); for (const e of [-1, 1]) k.ball(mat.brass, 0.034, s * 0.62, 0.035, 0.47 + e * 0.32); } k.cyl(mat.mahog, 0.026, 0.026, 1.24, 0, 0.24, 0.47, { rz: Math.PI / 2 }); k.ball(mat.brass, 0.04, 0, 0.24, 0.47);
    /* chip tray, shoe, discard rack */
    k.box(mat.mahog, 0.42, 0.018, 0.105, 0, TY + 0.006, 0.075); for (const z of [0.13, 0.021]) k.box(mat.brass, 0.425, 0.024, 0.006, 0, TY + 0.012, z);
    [500, 500, 100, 100, 25, 25, 5].forEach((d, i) => { for (let j = 0; j < 12; j++) { const m = chipMesh(d); m.rotation.set(Math.PI / 2, 0, Math.random() * 6, 'YXZ'); m.position.set(-0.168 + i * 0.056, TY + 0.027, 0.034 + j * CHIP.h * 1.02); m.castShadow = false; g.add(m); m.matrixAutoUpdate = false; m.updateMatrix(); } });
    k.at(0.63, TY, 0.135, -0.86, () => { k.box(mat.brass, 0.13, 0.012, 0.25, 0, 0.007, -0.02); for (const s of [-1, 1]) k.box(mat.walnut, 0.012, 0.1, 0.24, s * 0.058, 0.055, -0.02); k.box(mat.walnut, 0.12, 0.105, 0.012, 0, 0.056, -0.14); k.box(mat.walnut, 0.11, 0.075, 0.012, 0, 0.064, 0.088, { rx: -0.5 }); k.box(mat.brass, 0.13, 0.006, 0.24, 0, 0.107, -0.024); k.ball(mat.brass, 0.012, 0, 0.118, -0.024); k.box(mat.cream, 0.095, 0.062, 0.15, 0, 0.045, -0.04, { r: 0.002 }); });
    k.box(mat.black, 0.118, 0.008, 0.16, DISCARD[0], TY + 0.005, DISCARD[2]); for (const s of [-1, 1]) k.box(mat.pane, 0.004, 0.08, 0.16, DISCARD[0] + s * 0.057, TY + 0.045, DISCARD[2]);
    blob(k, 0, 0.5, 2.8, 1.7); k.build(g);
    this.pile = new THREE.Mesh(new THREE.BoxGeometry(CARD.w, 1, CARD.h).translate(0, 0.5, 0), mat.cream); this.pile.position.set(DISCARD[0], TY + 0.009, DISCARD[2]); this.pile.visible = false; g.add(this.pile); this.topCard = new Card(g, { r: 1, suit: 0 }); this.topCard.obj.visible = false;
    /* the palette: a thin wooden paddle for moving cards. Blade at the origin, handle towards -z */
    this.pal = new THREE.Group(); { const q = new Kit(), b = new THREE.Shape(); b.absellipse(0, 0, 0.062, 0.095, 0, TAU); q.add(mat.oak, new THREE.ExtrudeGeometry(b, { depth: 0.004, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0012, bevelSegments: 2, curveSegments: 28 }).rotateX(-Math.PI / 2), 0, 0, 0); q.box(mat.oak, 0.02, 0.007, 0.13, 0, 0.004, -0.14, { r: 0.003 }); q.lathe(mat.mahog, [[0, 0], [0.008, 0.002], [0.0095, 0.03], [0.0075, 0.075], [0.011, 0.125], [0.0095, 0.138], [0, 0.142]], 0, 0.006, -0.19, { rx: -Math.PI / 2, seg: 16 }); q.cyl(mat.brass, 0.0098, 0.0098, 0.01, 0, 0.006, -0.193, { rx: Math.PI / 2 }); q.build(this.pal); } g.add(this.pal); this.palHome();
    /* the player's chips and the three betting boxes */
    this.rack = [5, 25, 100, 500].map((d, i) => { const r = new THREE.Group(); r.position.set(0.735 + i * 0.058, TY, 0.7 - i * 0.05); g.add(r); for (let j = 0; j < 7 - i; j++) { const c = chipMesh(d); c.position.y = CHIP.h * (j + 0.5); c.position.x = (Math.random() - 0.5) * 0.002; r.add(c); } const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.08, 10).translate(0, 0.035, 0), new THREE.MeshBasicMaterial({ visible: false })); r.add(hit); hit.userData.pick = { on: () => this.phase === 'bet', fn: () => { this.chip = d; audio.chip(0.7); this.ctx.refresh(); }, tip: `Bet with $${d} chips` }; r.userData.home = TY; return r; });
    this.glow = {}; const zones = KEYS.map((key) => {
      const [a, b] = BOX[key], w = b - a, h = BZ1 - BZ0, m = (this.glow[key] = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.01, h - 0.01).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: { P: '#6fb0ff', T: '#6fe39a', B: '#ff8f6a' }[key], transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }))); m.position.set((a + b) / 2, TY + 0.002, (BZ0 + BZ1) / 2); m.visible = false; m.userData.goal = 0; g.add(m);
      const hit = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.02, h + 0.04).rotateX(-Math.PI / 2).translate((a + b) / 2, TY, (BZ0 + BZ1) / 2), new THREE.MeshBasicMaterial({ visible: false })); g.add(hit);
      hit.userData.pick = { held: () => this.bets.has(key), on: () => this.phase === 'bet', move: () => (m.userData.goal = 0.13), out: () => (m.userData.goal = 0), fn: () => this.place(key, this.chip), alt: () => this.remove(key), tip: () => { const q = this.bets.get(key); return `${NAME[key]} · pays ${key === 'T' ? 8 : 1} to 1${q ? ` · $${q.amount} down` : ''}`; } }; return hit;
    }); this.pickables = [...this.rack.map((r) => r.children.at(-1)), ...zones];
  }
  palHome() { this.pal.position.set(...PAL); this.pal.rotation.set(0, 0.12, 0); }
  /** Hand key that puts the palette's blade at (x, z), pointing along `yaw`. */
  blade(t, x, z, yaw = 0, y = 0, o = {}) { return { t, p: [x - Math.sin(yaw) * REACH, TY + 0.03 + y, z - Math.cos(yaw) * REACH], at: 'grip', r: [0.02, yaw, 0], h: 'grip', ...o }; }
  takePal(blend = 0.12) { this.dealer.hold(this.pal, 'R', { at: 'grip', p: [0, -0.022, REACH], r: [-0.02, 0, 0], blend }); }
  async putPal(io) { this.dealer.act({ R: [this.blade(0.4, PAL[0], PAL[2], 0.12, 0.04), this.blade(0.55, PAL[0], PAL[2], 0.12), { t: 0.95, p: [-0.12, TY + 0.1, 0.14], at: 'palm', r: [0.15, 0.7, 0.3], h: 'relax' }] }); await (io ? io.wait(0.56) : clock.wait(0.56)); this.dealer.drop(this.pal); this.palHome(); audio.tick(0.5); await (io ? io.wait(0.3) : clock.wait(0.2)); }

  /* ---------- betting ---------- */
  get total() { let s = 0; for (const b of this.bets.values()) s += b.amount; return s; }
  chipPos(key, i) { return stackPos(mid(key), TY, BZ, i); }
  async place(key, d) {
    if (this.phase !== 'bet') return; if (this.ctx.bank.amount < d) return this.ctx.toast('Not enough in your bankroll'); this.ctx.bank.add(-d); let b = this.bets.get(key); if (!b) this.bets.set(key, (b = { key, amount: 0, chips: [] })); b.amount += d;
    const c = chipMesh(d), r = this.rack[[5, 25, 100, 500].indexOf(d)]; c.position.copy(r.position); c.position.y += 0.05; this.group.add(c); b.chips.push(c); this.ctx.refresh(); await hop(c, this.chipPos(key, b.chips.length - 1), { h: 0.12, tumble: 1 });
  }
  remove(key) { const b = this.bets.get(key); if (!b || this.phase !== 'bet') return; const c = b.chips.pop(); b.amount -= c.userData.d; this.ctx.bank.add(c.userData.d); this.toRack(c); if (!b.chips.length) this.bets.delete(key); this.ctx.refresh(); }
  toRack(c, delay = 0) { const r = this.rack[Math.max(0, [5, 25, 100, 500].indexOf(c.userData.d))].position; return hop(c, [r.x, r.y + 0.05, r.z], { delay, h: 0.09 }).then(() => c.removeFromParent()); }
  clear() { if (this.phase !== 'bet') return; for (const b of this.bets.values()) { this.ctx.bank.add(b.amount); b.chips.forEach((c, i) => this.toRack(c, i * 0.02)); } this.bets.clear(); this.ctx.refresh(); }
  rebet() { for (const [k, ds] of this.lastBets) for (const d of ds) this.place(k, d); }
  say(a) { this.dealer.say(pick([].concat(a))); }
  enter() { this.dealer.emote({ smile: 1.1, brow: 1 }); this.say(['Welcome to the quiet end of the room.', 'Player, banker or tie. That is all there is to it.', 'Good evening. Closest to nine wins.']); if (!this.shoe.length && this.phase === 'bet') this.shuffle(); }

  /* ---------- dealing ---------- */
  /** Wash the cards: two palms stirring a loose heap in opposite circles, then square it up and load the shoe. */
  async shuffle() {
    this.phase = 'shuffle'; this.ctx.refresh(); await this.idler.stop(); this.shoe = L.newShoe(8); const d = this.dealer, N = 30, z = 0.37, W = 0.2, mess = Array.from({ length: N }, (_, i) => ({ c: new Card(this.group, { r: 1, suit: 0 }), s: i % 2 ? 1 : -1, r: 0.03 + ((i * 7) % N) / N * 0.14, a: i * 2.4, w: 0.8 + ((i * 11) % 7) / 9, t: (i * 5) % 6 })), y = (i) => TY + 0.002 + i * 0.0011;
    this.pile.visible = this.topCard.obj.visible = false; this.discards = 0; mess.forEach((m, i) => m.c.obj.position.set(DISCARD[0], TY + 0.01 + i * 0.0012, DISCARD[2])); d.look = this.w([0, TY, z]);
    d.act({ R: [{ t: 0.32, p: [DISCARD[0] + 0.02, TY + 0.05, DISCARD[2]], r: [0.4, -0.4, 0], h: 'flat' }, { t: 0.8, p: [-W, TY + 0.045, z], at: 'palm', r: [0.12, 0.2, 0], h: 'spread' }], L: [{ t: 0.75, p: [W, TY + 0.045, z], at: 'palm', r: [0.12, 0.2, 0], h: 'spread' }] }); await clock.wait(0.34); audio.slide();
    await Promise.all(mess.map((m, i) => { const e = [m.s * W + Math.cos(m.a) * m.r, y(i), z + Math.sin(m.a) * m.r * 0.6]; m.ry = m.t; return m.c.fly(e, { ry: m.ry, dur: 0.3 + (N - i) * 0.011, hop: 0.01, sound: i % 8 === 0, e: ease.sine }); }));
    const D = 2.7, K = { R: [], L: [] }; for (let i = 0; i <= 16; i++) { const a = (i / 16) * TAU * 3, q = 0.055; K.R.push({ t: 0.05 + (i / 16) * D, p: [-W + 0.05 + Math.cos(a) * q * 1.4, TY + 0.05, z + Math.sin(a) * q], at: 'palm', r: [0.12, 0.2 + Math.cos(a) * 0.3, 0], h: 'spread' }); K.L.push({ t: 0.05 + (i / 16) * D, p: [W - 0.05 - Math.cos(a) * q * 1.4, TY + 0.05, z + Math.sin(a) * q], at: 'palm', r: [0.12, 0.2 + Math.cos(a) * 0.3, 0], h: 'spread' }); }
    d.act({ ...K, body: [[0.4, 0.06, 0, 0.05], [0.9, 0.06, 0, -0.05], [1.4, 0.06, 0, 0.05], [1.9, 0.06, 0, -0.05], [2.4, 0.06, 0, 0.03], [3, 0]] }); for (let i = 0; i < 8; i++) clock.wait(i * 0.33).then(() => audio.slide());
    await clock.tween(D, (_, s) => { const f = Math.sin(Math.PI * Math.min(1, s * 1.1)) ** 0.5; mess.forEach((m, i) => { const a = m.a - m.s * TAU * 2.2 * m.w * s, x = m.s * W * (1 - 0.75 * Math.sin(s * Math.PI * 1.5 + i * 0.35) ** 2 * f); m.c.obj.position.set(x + Math.cos(a) * m.r, y((i + Math.floor(s * 9) * 7) % N), z + Math.sin(a) * m.r * 0.6); m.c.obj.rotation.set(0, m.ry + m.s * s * 5 * m.w, Math.PI, 'YXZ'); }); }, ease.sine);
    d.act({ R: [{ t: 0.3, p: [-0.13, TY + 0.03, z], at: 'palm', r: [0.1, 0.5, 1.2], h: 'flat' }, { t: 0.55, p: [-0.062, TY + 0.03, z], at: 'palm', h: 'flat' }, { t: 0.72, p: [-0.075, TY + 0.03, z], at: 'palm' }, { t: 0.86, p: [-0.06, TY + 0.03, z], at: 'palm' }], L: [{ t: 0.3, p: [0.13, TY + 0.03, z], at: 'palm', r: [0.1, 0.5, 1.2], h: 'flat' }, { t: 0.55, p: [0.062, TY + 0.03, z], at: 'palm', h: 'flat' }, { t: 0.72, p: [0.075, TY + 0.03, z], at: 'palm' }, { t: 0.86, p: [0.06, TY + 0.03, z], at: 'palm' }] });
    await clock.wait(0.12); await Promise.all(mess.map((m, i) => m.c.fly([0, y(i), z], { dur: 0.42, hop: 0, sound: false }))); audio.knock(); await clock.wait(0.34);
    d.look = this.w(MOUTH); d.act({ L: [{ t: 0.22, p: [0.02, TY + 0.045, z], r: [0.5, 0.2, 0], h: 'hold', at: 'grip' }, { t: 0.65, p: [0.5, TY + 0.19, 0.14], r: [0.3, -0.3, 0.2], h: 'hold', at: 'grip' }, { t: 0.82, p: [0.61, TY + 0.13, 0.12], at: 'grip', h: 'hold' }] }); await clock.wait(0.23); mess.forEach((m) => d.hold(m.c.obj, 'L', { blend: 0 })); await clock.wait(0.6); for (const m of mess) { d.drop(m.c.obj); m.c.dispose(); } audio.clunk(); d.look = null; d.emote({ smile: 1.1, brow: 1.1 }); this.phase = 'bet'; this.ctx.refresh(); this.say(['Eight decks, well stirred. Your bets, please.']);
  }
  slot(key, i) { const s = key === 'P' ? -1 : 1; return [s * [0.362, 0.25, 0.507][i], TY + 0.0016 + i * 0.0002, CZ, i === 2 ? Math.PI / 2 : 0]; }
  /** Left hand draws. Banker cards it lays down itself; player cards change hands on the way. */
  async deal(key) {
    if (!this.shoe.length) this.shoe = L.newShoe(8); const d = this.dealer, H = this.cards[key], i = H.cards.length, c = new Card(this.group, this.shoe.pop()), [x, y, z, ry] = this.slot(key, i), away = { t: 0.86, p: [0.26, TY + 0.06, 0.2], at: 'palm', r: [0.1, 0.3, 0.05], h: 'relax' }; H.cards.push(c.c); H.objs.push(c);
    c.obj.position.set(MOUTH[0] + 0.02, TY + 0.018, MOUTH[2] - 0.02); c.obj.rotation.set(0, -0.86, Math.PI, 'YXZ'); c.obj.visible = false; d.look = this.w([x * 0.7, TY, z]); const inHand = { p: [0, -0.012, 0.022], r: [-0.3, 0, Math.PI] };
    const out = [0.165, () => { c.obj.visible = true; audio.slide(); d.hold(c.obj, 'L', { ...inHand, blend: 0.09 }); }], draw = { t: 0.17, p: MOUTH, r: [0.42, -0.55, 0], h: 'pinch' }, put = (t) => [{ t, p: [x, TY + 0.045, z - 0.03], r: [0.35, i === 2 ? 0.5 : 0.05, 0], h: 'pinch' }, { t: t + 0.11, p: [x, TY + 0.08, z - 0.06], r: [0.2, 0, 0], h: 'spread' }];
    if (key === 'B') { d.act({ L: [draw, ...put(0.46), away], body: [[0.2, 0.04, -0.1, -0.04], [0.5, 0.07, -0.04, -0.02], [1, 0.02]] }, [out]); await clock.wait(0.45); }
    else {
      d.act({ L: [draw, { t: 0.37, p: [HAND[0] + 0.045, HAND[1], HAND[2]], r: [0.3, 0.5, 0], h: 'pinch' }, { t: 0.62, p: [0.36, TY + 0.075, 0.2], r: [0.25, -0.1, 0], h: 'relax' }], body: [[0.2, 0.05, -0.1, -0.03], [0.6, 0.07, 0.14, 0.03], [1, 0.02]] }, [out]); await clock.wait(0.19);
      d.act({ R: [{ t: 0.17, p: [HAND[0] - 0.035, HAND[1] + 0.004, HAND[2]], r: [0.32, 0.55, 0], h: 'pinch' }, ...put(0.4), { t: 0.82, p: [-0.24, TY + 0.06, 0.2], at: 'palm', r: [0.1, 0.3, 0.05], h: 'relax' }] }, [[0.165, () => d.hold(c.obj, 'R', { ...inHand, blend: 0.07 })]]); await clock.wait(0.4);
    }
    d.drop(c.obj); await c.fly([x, y, z], { ry, dur: 0.2, hop: 0.01 }); await clock.wait(0.04);
  }
  /** Turn a card over. `slow` lifts one end first and makes everybody wait. */
  async turn(key, i, slow) {
    const d = this.dealer, H = this.cards[key], c = H.objs[i], [x, y, z, ry] = this.slot(key, i), s = key === 'P' ? 1 : -1, h = s > 0 ? 'R' : 'L', near = [x - s * 0.04, TY + 0.025, z - 0.03]; d.look = this.w([x, TY, z]);
    if (slow) {
      const at = { x: -s * 0.36, z: d.root.position.z, ry: 0 }; this.step(at.x); d.act({ at, R: [{ t: 0.34, p: [x - 0.055, TY + 0.03, z - 0.02], r: [0.5, 0.35, 0], h: 'pinch' }, { t: 1.15, p: [x - 0.06, TY + 0.052, z - 0.015], r: [0.35, 0.45, 0.2], h: 'pinch' }, { t: 1.5, p: [x - 0.055, TY + 0.035, z - 0.02], h: 'pinch' }], L: [{ t: 0.34, p: [x + 0.055, TY + 0.03, z - 0.02], r: [0.5, 0.35, 0], h: 'pinch' }, { t: 1.15, p: [x + 0.06, TY + 0.052, z - 0.015], r: [0.35, 0.45, 0.2], h: 'pinch' }, { t: 1.5, p: [x + 0.055, TY + 0.035, z - 0.02], h: 'pinch' }], body: [[0.4, 0.03, 0, 0, -0.012], [1.4, 0.08, 0, 0, -0.03], [1.9, 0]] }); d.emote({ brow: 1.4, lids: 0.35, smile: 0.4 }, 1.7);
      await clock.wait(0.36); await clock.tween(0.85, (k) => c.setBend(-1.9 * k), ease.sine); d.tilt = s * 0.1; await clock.wait(0.22); await clock.tween(0.12, (k) => c.setBend(-1.9 * (1 - k))); d.tilt = undefined;
    }
    if (slow) clock.wait(0.5).then(() => { this.step(0); d.act({ at: { x: 0, z: d.root.position.z, ry: 0 }, R: [{ t: 0.42, p: [-1 * 0.24, TY + 0.06, 0.2], at: 'palm', r: [0.1, 0.3, 0.05], h: 'relax' }], L: [{ t: 0.42, p: [1 * 0.24, TY + 0.06, 0.2], at: 'palm', r: [0.1, 0.3, 0.05], h: 'relax' }] }); });
    d.act({ [h]: [{ t: slow ? 0.1 : 0.24, p: near, r: [0.45, 0.45, 0], h: 'pinch' }, { t: slow ? 0.28 : 0.42, p: [x, TY + 0.115, z - 0.01], r: [0.2, 0.7, 0.7], h: 'pinch' }, { t: slow ? 0.46 : 0.6, p: [x + s * 0.06, TY + 0.05, z - 0.02], r: [0.3, 0.8, 1.2], h: 'spread' }, ...(slow ? [] : [{ t: 0.95, p: [s * -0.24, TY + 0.06, 0.2], at: 'palm', r: [0.1, 0.3, 0.05], h: 'relax' }])] });
    await clock.wait(slow ? 0.1 : 0.25); audio.flip(); await c.fly([x, y, z], { ry, up: true, dur: 0.32, hop: 0.085, e: ease.inOut }); H.shown = i + 1; this.ctx.refresh();
  }
  step(x) { const r = this.dealer.root.position, x0 = r.x; return clock.tween(0.4, (k) => (r.x = lerp(x0, x, k)), ease.sine); }
  total9(key) { return L.bacTotal(this.cards[key].cards); }
  /** Open palm towards a side while announcing it. */
  present(key) { const s = key === 'P' ? 1 : -1; this.dealer.act({ [s > 0 ? 'R' : 'L']: [{ t: 0.32, p: [s * -0.33, TY + 0.13, 0.24], r: [0, 0.05, 2.0], h: 'cup', at: 'palm' }, { t: 0.8, p: [s * -0.35, TY + 0.12, 0.26], r: [0.05, -0.1, 2.1], h: 'cup', at: 'palm' }, { t: 1.2, p: [s * -0.24, TY + 0.06, 0.2], at: 'palm', r: [0.1, 0.3, 0.05], h: 'relax' }], body: [[0.35, 0.07, s * 0.12], [1.1, 0]] }); }

  async play() {
    if (this.phase !== 'bet' || !this.bets.size) return; this.phase = 'deal'; this.lastBets = [...this.bets.values()].map((b) => [b.key, b.chips.map((c) => c.userData.d)]); this.ctx.refresh(); const d = this.dealer, C = this.cards; await this.idler.stop();
    if (this.shoe.length < 20) { this.say('Time for a fresh shoe.'); await clock.wait(0.6); await this.shuffle(); this.phase = 'deal'; this.ctx.refresh(); }
    this.say(['No more bets.', 'Bets are down.', 'Here we go.']); d.act({ R: [{ t: 0.22, p: [-0.08, TY + 0.1, 0.4], r: [0.05, 0.3, 0], h: 'flat' }, { t: 0.5, p: [-0.36, TY + 0.1, 0.42], r: [0.05, -0.3, 0], h: 'flat' }, { t: 0.8, p: [-0.24, TY + 0.06, 0.2], at: 'palm', r: [0.1, 0.3, 0.05], h: 'relax' }], L: [{ t: 0.22, p: [0.08, TY + 0.1, 0.4], r: [0.05, 0.3, 0], h: 'flat' }, { t: 0.5, p: [0.36, TY + 0.1, 0.42], r: [0.05, -0.3, 0], h: 'flat' }, { t: 0.8, p: [0.24, TY + 0.06, 0.2], at: 'palm', r: [0.1, 0.3, 0.05], h: 'relax' }] }); await clock.wait(0.55);
    for (const k of ['P', 'B', 'P', 'B']) await this.deal(k); await clock.wait(0.2); this.phase = 'show'; this.ctx.refresh();
    await this.turn('P', 0); await this.turn('P', 1); this.present('P'); d.say(`Player has ${NUM[this.total9('P')]}.`); await clock.wait(0.75); await this.turn('B', 0); await this.turn('B', 1); this.present('B'); d.say(`Banker has ${NUM[this.total9('B')]}.`); await clock.wait(0.85);
    const natural = Math.max(this.total9('P'), this.total9('B')) >= 8;
    if (natural) { d.say(`A natural ${NUM[Math.max(this.total9('P'), this.total9('B'))]}!`); d.emote({ brow: 1.5, smile: 1.2, open: 0.4 }, 1.2); d.sp.squash.v += 6; await clock.wait(0.7); }
    else {
      let third = null; const extra = async (k, line) => { d.say(line); await clock.wait(0.35); await this.deal(k); this.ctx.view(this.closeView(k === 'P' ? -1 : 1)); await this.turn(k, 2, true); await clock.wait(0.25); d.say(`${NAME[k]} has ${NUM[this.total9(k)]}.`); await clock.wait(0.5); this.ctx.view(null); };
      if (this.total9('P') <= 5) { await extra('P', 'A card for the player.'); third = C.P.cards[2]; } else { d.say('Player stands.'); await clock.wait(0.6); }
      if (L.bankerDraws(this.total9('B'), third)) await extra('B', 'A card for the banker.'); else if (third) { d.say('Banker stands.'); await clock.wait(0.6); }
    }
    await this.settle(); await this.collect(); this.cards = { P: this.newHand(), B: this.newHand() }; this.bets.clear(); this.phase = 'bet'; d.look = null; this.ctx.refresh();
  }

  /* ---------- settling up ---------- */
  async settle() {
    const d = this.dealer, p = this.cards.P.cards, b = this.cards.B.cards, w = L.bacWinner(p, b), x = L.bacTotal(p), y = L.bacTotal(b); this.phase = 'settle'; this.history.unshift(w); this.ctx.refresh(); d.look = null; this.glow[w].userData.goal = 0.4;
    d.say(w === 'T' ? `Tie at ${NUM[x]}.` : `${NAME[w]} wins, ${NUM[Math.max(x, y)]} over ${NUM[Math.min(x, y)]}.`); if (w !== 'T') this.present(w); await clock.wait(0.85);
    let net = 0; const pays = [...this.bets.values()].map((q) => ({ ...q, pay: L.bacPay(q.key, q.amount, p, b) })).sort((m, n) => m.pay - n.pay); for (const q of pays) { net += q.pay - q.amount; if (q.pay > q.amount) await this.pay(q); else if (q.pay) await this.push(q, w); else await this.take(q); }
    if (net < 0) audio.lose(); this.glow[w].userData.goal = 0; this.ctx.result('Baccarat', net);
  }
  async take(q) {
    const d = this.dealer, x = mid(q.key), s = x < 0.01 ? 1 : -1, h = s > 0 ? 'R' : 'L'; d.look = this.w([x, TY, BZ]);
    d.act({ [h]: [{ t: 0.36, p: [x, TY + 0.03, BZ + 0.03], r: [0.5, 0.05, 0], h: 'cup' }, { t: 0.72, p: [x * 0.3, TY + 0.06, 0.26], r: [0.5, 0.2, 0], h: 'hold' }, { t: 0.88, p: TRAY, r: [0.6, 0.2, 0], h: 'hold' }, { t: 1.2, p: [s * -0.24, TY + 0.06, 0.2], at: 'palm', r: [0.1, 0.3, 0.05], h: 'relax' }], body: [[0.36, 0.1], [0.9, 0]] }); await clock.wait(0.38); audio.chip(); q.chips.forEach((c) => d.hold(c, h, { blend: 0 })); await clock.wait(0.5); for (const c of q.chips) { d.drop(c); c.removeFromParent(); } audio.chip(1.2);
  }
  async push(q, w) {
    const d = this.dealer, x = mid(q.key), s = x < 0 ? 1 : -1, h = s > 0 ? 'R' : 'L', kx = x + s * 0.13; d.look = this.w([x, TY, BZ]); d.say(w === 'T' ? `${NAME[q.key]} is a push.` : 'Three-card seven. Banker bets push.');
    d.act({ [h]: [{ t: 0.3, p: [kx, TY + 0.1, BZ - 0.08], r: [0.3, 0, 0], h: 'fist', at: 'grip' }, { t: 0.39, p: [kx, TY + 0.018, BZ - 0.08], at: 'grip' }, { t: 0.5, p: [kx, TY + 0.08, BZ - 0.08], at: 'grip' }, { t: 0.59, p: [kx, TY + 0.018, BZ - 0.08], at: 'grip' }, { t: 1, p: [s * -0.24, TY + 0.06, 0.2], at: 'palm', r: [0.1, 0.3, 0.05], h: 'relax' }] }, [[0.39, () => audio.knock()], [0.59, () => audio.knock()]]); await clock.wait(0.75); await Promise.all(q.chips.map((c, i) => this.toRack(c, i * 0.04))); this.ctx.bank.add(q.pay);
  }
  async pay(q) {
    const d = this.dealer, x = mid(q.key), s = x < 0.01 ? 1 : -1, h = s > 0 ? 'R' : 'L', won = q.pay - q.amount, big = q.key === 'T', at = this.w([x, TY + 0.17, BZ - 0.05]), tx = x - s * 0.055; d.look = this.w([x, TY, BZ]); d.emote({ smile: 1.4, brow: 1.1 }, 2);
    const chips = L.toChips(won).map((v, i) => { const c = chipMesh(v); c.visible = false; c.position.set(TRAY[0], TY + 0.02 + (i % 10) * CHIP.h, TRAY[2]); this.group.add(c); return c; });
    d.act({ [h]: [{ t: 0.26, p: TRAY, r: [0.6, 0.3, 0], h: 'hold' }, { t: 0.55, p: [x * 0.8, TY + 0.13, 0.42], r: [0.35, 0, 0] }, { t: 0.8, p: [tx, TY + 0.055, BZ - 0.005], r: [0.45, -0.05, 0], h: 'hold' }, { t: 0.92, p: [tx, TY + 0.1, BZ - 0.05], h: 'spread' }, { t: 1.3, p: [s * -0.24, TY + 0.06, 0.2], at: 'palm', r: [0.1, 0.3, 0.05], h: 'relax' }], body: [[0.26, 0], [0.8, 0.12, s * 0.1], [1.3, 0]] }, [[0.25, () => { audio.chip(); chips.forEach((c, i) => { c.visible = true; d.hold(c, h, { p: [0, -0.03 + Math.min(i, 9) * CHIP.h, 0], r: [-0.45, 0, 0], blend: 0.05 }); }); }]]);
    await clock.wait(0.81); chips.forEach((c, i) => { d.drop(c); hop(c, [tx, TY + CHIP.h * ((i % 14) + 0.5), BZ], { h: 0.004, dur: 0.09 + i * 0.01 }); c.rotation.set(0, c.rotation.y, 0); }); await clock.wait(0.28); audio.win(big); this.ctx.fx.text(at, `+$${won}`); this.ctx.fx.burst(at.clone().add(new THREE.Vector3(0, -0.1, 0)), big ? 50 : 18); if (big) d.sp.squash.v += 9;
    this.ctx.hands.act(this, [{ t: 0.32, p: [x, TY + 0.05, BZ - 0.02], r: [0.5, 0, 0], h: 'cup' }, { t: 0.66, p: [lerp(x, 0.5, 0.4), TY + 0.05, BZ + 0.13], r: [0.5, -0.2, 0] }, { t: 1, hide: true }]); await clock.wait(0.3); await Promise.all([...q.chips, ...chips].map((c, i) => this.toRack(c, i * 0.035))); this.ctx.bank.add(q.pay);
  }
  /** One long sweep of the palette gathers every card onto the blade and tips them into the rack. */
  async collect() {
    const d = this.dealer, all = [...this.cards.P.objs, ...this.cards.B.objs].sort((a, b) => b.obj.position.x - a.obj.position.x); if (!all.length) return; const X0 = all[0].obj.position.x + 0.1, X1 = all.at(-1).obj.position.x, t0 = 0.95, T1 = 1.0, tx = (x) => t0 + ((X0 - x) / (X0 - X1)) * T1; d.look = this.w([0, TY, CZ]);
    d.act({ R: [this.blade(0.34, PAL[0], PAL[2], 0.12), this.blade(0.42, PAL[0], PAL[2], 0.12), this.blade(0.7, 0.1, CZ - 0.04, 0.25, 0.1), this.blade(t0, X0, CZ, 0.45), this.blade(t0 + T1 * 0.5, (X0 + X1) / 2, CZ, 0.12), this.blade(t0 + T1, X1, CZ, -0.2, 0.004), this.blade(t0 + T1 + 0.34, DISCARD[0] + 0.03, DISCARD[2] + 0.02, -0.55, 0.12), this.blade(t0 + T1 + 0.5, DISCARD[0] + 0.02, DISCARD[2], -0.6, 0.09, { r: [0.35, -0.6, 0.25] })], body: [[t0, 0.12, -0.16, -0.06], [t0 + T1, 0.1, 0.1, 0.05], [t0 + T1 + 0.9, 0]] }, [[0.36, () => this.takePal()]]);
    all.forEach((c, i) => clock.wait(tx(c.obj.position.x)).then(() => { d.hold(c.obj, 'R', { blend: 0 }); if (i % 2 === 0) audio.slide(); })); await clock.wait(t0 + T1 + 0.5);
    all.forEach((c, i) => { d.drop(c.obj); c.faceUp = true; c.fly([DISCARD[0], TY + 0.012 + (this.discards + i) * 0.0009, DISCARD[2]], { dur: 0.22, hop: 0.02, sound: i === 0 }).then(() => c.dispose()); }); this.discards += all.length; await clock.wait(0.24); this.pile.scale.y = this.discards * 0.0009; this.pile.visible = this.topCard.obj.visible = true; this.topCard.obj.position.set(DISCARD[0], TY + 0.0098 + this.discards * 0.0009, DISCARD[2]); await this.putPal();
  }
  ui() {
    const P = this.phase, rows = []; for (const k of ['P', 'B']) if (this.cards[k].shown) rows.push([NAME[k], L.bacTotal(this.cards[k].cards.slice(0, this.cards[k].shown))]); rows.push(['On the table', `$${this.total}`]); const hist = this.history.slice(0, 10).map((k) => [k, { P: 'blue', B: 'red', T: 'green' }[k]]);
    if (P === 'bet') return { rows, hist, chips: (d) => { this.chip = d; this.ctx.refresh(); }, chipSel: this.chip, hint: 'Click Player, Tie or Banker to bet · closest to nine wins · right-click takes a chip back', buttons: [['Deal', 'Space', () => this.play(), this.bets.size > 0, 1], this.bets.size ? ['Clear', 'C', () => this.clear(), true] : ['Rebet', 'R', () => this.rebet(), this.lastBets.length > 0 && this.ctx.bank.amount >= this.lastBets.reduce((s, [, d]) => s + d.reduce((a, b) => a + b, 0), 0)]], leave: true };
    return { rows, hist, buttons: [], note: { shuffle: 'Washing the cards · hold Space to hurry', deal: 'Dealing', show: 'Hold Space to hurry', settle: 'Settling up · hold Space to hurry' }[P] };
  }
  leave() { this.clear(); for (const k of KEYS) this.glow[k].userData.goal = 0; }
  update(dt, viewer, near) {
    this.dealer.update(dt, viewer); this.idler.update(dt, this.phase === 'bet' && !this.dealer.busy, viewer, near);
    for (const k of KEYS) { const m = this.glow[k], o = m.material; o.opacity += (m.userData.goal * (m.userData.goal > 0.15 ? 0.8 + 0.2 * Math.sin(clock.time * 7) : 1) - o.opacity) * Math.min(1, dt * 12); m.visible = o.opacity > 0.004; }
  }
}
