import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Kit } from './kit.js';
import { mat, blob, softGlint } from './materials.js';
import * as T from './textures.js';
import { Character, CAST } from './character.js';
import { CHIP, chipMesh, hop } from './props.js';
import { Idler, basil } from './idles.js';
import { audio } from './audio.js';
import { clock, ease, lerp, mod, pick, smooth, TAU, clamp } from './util.js';
import * as L from './logic.js';

const TY = 0.92, WX = -0.88, WZ = 0.5; // table height, wheel centre
const X0 = -0.31, ZW = 0.095, CW = 0.103, XN = X0 + ZW, XC = XN + CW * 12, Z0 = 0.235, RH = 0.115, Z1 = Z0 + RH * 3, DH = 0.088;
const POCKET = 0.208, TRACK = 0.374, SEG = TAU / 37;
const TRAY = [0.42, TY + 0.03, 0.08];

export class Roulette {
  constructor(ctx, scene, x, z, ry) {
    this.ctx = ctx; this.name = 'Roulette'; this.prompt = 'Step up to roulette'; const g = (this.group = new THREE.Group()); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); g.updateMatrixWorld(true);
    this.seat = { p: [0.34, 1.84, 1.42], look: [0.32, 1.157, 0.3] }; this.wheelView = { p: [-0.6, 1.74, 1.62], look: [-0.7, 1.17, 0.2], half: 0.5, say: 'left' }; this.closeView = { p: [-0.74, 1.46, 0.98], look: [-0.87, 0.94, 0.47], half: 0.36 }; this.spot = this.w([0.2, 0, 1.5]); this.focus = this.w([0, 1, 0.5]); this.fov = 65; this.half = 0.74; this.tall = { p: [0.4, 1.86, 1.05], look: [0.4, 1.02, 0.27] }; this.flat = { p: [0.42, 1.8, 1.02], look: [0.42, 1.03, 0.3] }; /* upright phones look down more steeply, so the numbers are bigger */
    this.chip = 5; this.bets = new Map(); this.phase = 'bet'; this.history = []; this.lastBets = []; this.hover = null;
    this.build(g); const d = (this.dealer = new Character(g, { ...CAST.basil, idle: (t) => this.idle(t) })); d.root.position.set(-0.1, 0, -0.33); d.ledge = { y: TY, z: 0.292 }; d.onSay = (s, n) => { ctx.caption('Basil', s, n); audio.talk(s, 0.86); };
    this.idler = new Idler(this, basil(TY, WX, WZ)); this.rotor0 = 0; this.w0 = 0.35; this.rt = 0; this.tau = 1e9;
  }
  w(p) { return this.group.localToWorld(new THREE.Vector3(...p)); }
  idle(t) { const y = Math.sin(t * 1.4) * 0.002; if (this.phase === 'roll') return { R: { p: [-0.05, 1.02, 0.12], at: 'palm', r: [0.2, 1.15, 0.4], h: 'relax' }, L: { p: [0.045, 1.06, 0.15], at: 'palm', r: [0.2, 1.2, 0.45], h: 'relax' }, body: [0.05, 0, 0, 0, 0] };
    return { R: { p: [-0.27, TY + 0.032 + y, 0.37], at: 'palm', r: [0.08, 0.2, 0.05], h: 'relax' }, L: { p: [0.27, TY + 0.032 + y, 0.37], at: 'palm', r: [0.08, 0.2, 0.05], h: [0.1, 0.14, 0.2, 0.1, 0.3, 0.3] }, body: [0, 0, 0, 0, 0] }; }
  build(g) {
    const k = new Kit(), W = 2.7, D = 1.0;
    const map = T.felt(2700, 1000, '#163a4c', (c) => {
      const s = 1000, X = (x) => (x + 1.35) * s, box = (x, z, w, h, fill, txt, size = 58, rot = 0) => { c.fillStyle = fill; if (fill) c.fillRect(X(x), z * s, w * s, h * s); c.strokeStyle = '#ecd49a'; c.lineWidth = 4; c.strokeRect(X(x), z * s, w * s, h * s); if (txt) { c.save(); c.translate(X(x + w / 2), (z + h / 2) * s); c.rotate(rot); c.fillStyle = '#f7ead0'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${size}px "Barlow Condensed"`; c.fillText(txt, 0, 4); c.restore(); } };
      box(X0, Z0, ZW, RH * 3, '#1d7a48', '0', 74);
      for (let n = 1; n <= 36; n++) { const col = Math.floor((n - 1) / 3), row = 2 - ((n - 1) % 3); box(XN + col * CW, Z0 + row * RH, CW, RH, L.colorOf(n) === 'red' ? '#a51f25' : '#1a1513', String(n), 66); }
      for (let r = 0; r < 3; r++) box(XC, Z0 + r * RH, 0.088, RH, null, '2 to 1', 32, -Math.PI / 2);
      ['1st 12', '2nd 12', '3rd 12'].forEach((t, i) => box(XN + i * CW * 4, Z1, CW * 4, DH, null, t, 48)); const E = ['1–18', 'EVEN', '', '', 'ODD', '19–36'];
      E.forEach((t, i) => { box(XN + i * CW * 2, Z1 + DH, CW * 2, DH, null, t, 44); if (i === 2 || i === 3) { const cx = X(XN + (i + 0.5) * CW * 2), cy = (Z1 + DH * 1.5) * s; c.fillStyle = i === 2 ? '#a51f25' : '#1a1513'; c.beginPath(); c.moveTo(cx - 72, cy); c.lineTo(cx, cy - 32); c.lineTo(cx + 72, cy); c.lineTo(cx, cy + 32); c.fill(); c.strokeStyle = '#ecd49a'; c.stroke(); } });
      c.strokeStyle = '#ecd49a'; c.lineWidth = 5; c.strokeRect(46, 176, 2608, 756); c.lineWidth = 2; c.strokeRect(58, 188, 2584, 732); c.fillStyle = '#163a4c'; c.beginPath(); c.arc(X(WX), WZ * s, 462, 0, TAU); c.fill();
    });
    k.add(new THREE.MeshStandardMaterial({ map, roughness: 0.97, envMapIntensity: 0.15 }), new THREE.PlaneGeometry(W, D), 0, TY + 0.0005, D / 2, { rx: -Math.PI / 2 });
    k.box(mat.mahog, W + 0.06, 0.12, D + 0.06, 0, TY - 0.0615, D / 2, { r: 0.03 });
    const h = 0.03, r = 0.05; k.box(mat.leather, W + 0.13, 0.07, 0.09, 0, TY + 0.0, D + 0.045, { r: 0.034, seg: 4 }); for (const s of [-1, 1]) k.box(mat.leather, 0.09, 0.07, D + 0.13, s * (W / 2 + 0.045), TY, D / 2 + 0.02, { r: 0.034, seg: 4 }); k.box(mat.mahog, W + 0.1, 0.045, 0.04, 0, TY - 0.005, -0.018, { r: 0.012 }); k.box(mat.brass, W, 0.006, 0.006, 0, TY + 0.006, D - 0.006, { r: 0.002 });
    for (const x of [-0.92, 0.92]) { k.lathe(mat.mahog, [[0, 0.81], [0.26, 0.8], [0.2, 0.74], [0.09, 0.66], [0.075, 0.5], [0.13, 0.34], [0.14, 0.24], [0.08, 0.14], [0.2, 0.07], [0.22, 0], [0, 0]], x, 0.01, D / 2, { seg: 32, s: [1, 1, 1.45] }); k.torus(mat.brass, 0.142, 0.01, x, 0.3, D / 2, { rx: Math.PI / 2, s: [1, 1.45, 1] }); } k.box(mat.mahog, 1.75, 0.09, 0.09, 0, 0.24, D / 2, { r: 0.02 }); blob(k, 0, D / 2, 3.5, 1.9);

    /* wheel bowl */
    mat.bowl ??= Object.assign(softGlint(mat.mahog.clone(), 0.22), { side: THREE.DoubleSide, color: new THREE.Color('#b89a8c') }); mat.bowl.userData = { tile: 1, grain: true };
    k.lathe(mat.bowl, [[0, 0.0], [0.4, 0.0], [0.425, 0.03], [0.432, 0.09], [0.424, 0.108], [0.402, 0.112], [0.392, 0.1], [0.386, 0.084], [0.362, 0.082], [0.35, 0.074], [0.29, 0.046], [0.288, 0.02], [0, 0.02]], WX, TY, WZ, { seg: 72 }); k.torus(mat.brass, 0.414, 0.0045, WX, TY + 0.113, WZ, { rx: Math.PI / 2, seg: 72 }); k.torus(mat.brass, 0.29, 0.0035, WX, TY + 0.047, WZ, { rx: Math.PI / 2, seg: 72 });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; k.box(mat.brass, 0.013, 0.007, 0.034, WX + Math.cos(a) * 0.326, TY + 0.0655, WZ + Math.sin(a) * 0.326, { ry: -a + (i % 2 ? Math.PI / 2 : 0), rz: 0.0, r: 0.003 }); }
    /* chip bank, dealer side */
    k.box(mat.mahog, 0.62, 0.018, 0.105, TRAY[0], TY + 0.007, 0.075); k.box(mat.brass, 0.625, 0.024, 0.006, TRAY[0], TY + 0.012, 0.13); k.build(g);
    [500, 500, 100, 100, 100, 25, 25, 25, 5, 5, 5].forEach((d, i) => { for (let j = 0; j < 12; j++) { const m = chipMesh(d); m.rotation.set(Math.PI / 2, 0, Math.random() * 6, 'YXZ'); m.position.set(TRAY[0] - 0.28 + i * 0.056, TY + 0.027, 0.034 + j * CHIP.h * 1.02); m.castShadow = false; m.matrixAutoUpdate = false; m.updateMatrix(); g.add(m); } });

    /* rotor */
    const rot = (this.rotor = new THREE.Group()); rot.position.set(WX, TY, WZ); g.add(rot); const rk = new Kit(), disc = T.wheelDisc(), dm = new THREE.MeshPhysicalMaterial({ map: disc, side: THREE.DoubleSide, roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.15 });
    const prof = new THREE.LatheGeometry([[0.04, 0.076], [0.1, 0.06], [0.172, 0.034], [0.178, 0.027], [0.232, 0.027], [0.236, 0.036], [0.284, 0.045], [0.287, 0.04]].map(([a, b]) => new THREE.Vector2(a, b)), 111), pp = prof.attributes.position, pu = prof.attributes.uv; for (let i = 0; i < pp.count; i++) pu.setXY(i, 0.5 + pp.getX(i) / 0.576, 0.5 - pp.getZ(i) / 0.576); rk.add(dm, prof);
    for (let i = 0; i < 37; i++) { const a = (i + 0.5) * SEG; rk.box(mat.brass, 0.056, 0.014, 0.0022, Math.cos(a) * 0.206, 0.033, Math.sin(a) * 0.206, { ry: -a, r: 0 }); } rk.torus(mat.brass, 0.175, 0.003, 0, 0.034, 0, { rx: Math.PI / 2, seg: 60 }); rk.torus(mat.brass, 0.235, 0.0028, 0, 0.037, 0, { rx: Math.PI / 2, seg: 60 });
    rk.lathe(mat.brass, [[0.06, 0.068], [0.05, 0.08], [0.022, 0.088], [0.014, 0.1], [0.02, 0.115], [0.012, 0.13], [0.017, 0.142], [0.01, 0.156], [0, 0.16]], 0, 0, 0); for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4; rk.tube(mat.brass, [[0, 0.112, 0], [Math.cos(a) * 0.04, 0.112, Math.sin(a) * 0.04], [Math.cos(a) * 0.066, 0.108, Math.sin(a) * 0.066]], 0.0042); rk.ball(mat.brass, 0.0085, Math.cos(a) * 0.068, 0.108, Math.sin(a) * 0.068); } rk.build(rot);
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.0115, 20, 14), new THREE.MeshPhysicalMaterial({ color: '#fff8ea', roughness: 0.18, clearcoat: 1 })); this.ball.castShadow = true; g.add(this.ball); this.setBall(0, POCKET, 0.0385); this.inPocket = 0;

    /* rake, marker, highlight */
    this.rake = new THREE.Group(); { const q = new Kit(); q.cyl(mat.oak, 0.0075, 0.009, 0.66, 0, 0.03, -0.33, { rx: Math.PI / 2, seg: 12 }); q.box(mat.oak, 0.3, 0.034, 0.012, 0, 0.018, 0, { r: 0.005 }); q.cyl(mat.brass, 0.011, 0.011, 0.04, 0, 0.03, -0.022, { rx: Math.PI / 2 }); q.build(this.rake); } this.rakeHome(); g.add(this.rake);
    this.dolly = new THREE.Group(); { const q = new Kit(); q.lathe(mat.brass, [[0, 0.062], [0.007, 0.058], [0.009, 0.05], [0.005, 0.04], [0.007, 0.022], [0.0165, 0.009], [0.018, 0], [0, 0]], 0, 0, 0); q.build(this.dolly); } this.dolly.position.set(0.86, TY, 0.1); g.add(this.dolly);
    this.hiMat = new THREE.MeshBasicMaterial({ color: '#ffe2a0', transparent: true, opacity: 0.26, depthWrite: false, blending: THREE.AdditiveBlending }); this.hi = Array.from({ length: 18 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.hiMat); m.visible = false; m.position.y = TY + 0.002; g.add(m); return m; });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.62).rotateX(-Math.PI / 2).translate(0.44, TY, 0.5), new THREE.MeshBasicMaterial({ visible: false })); g.add(plane);
    plane.userData.pick = { exact: true, held: (p) => { const k = this.cell(p); return this.bets.has(k) || !!this.nearest(p); }, on: () => this.phase === 'bet', move: (p) => this.onHover(p), out: () => this.onHover(null), fn: (p) => { const k = this.cell(p); if (k) this.place(k, this.chip); }, alt: (p) => { const k = this.cell(p); this.remove(this.bets.has(k) ? k : this.nearest(p)); }, tip: () => this.hoverKey && this.describe(this.hoverKey) }; this.pickables = [plane];
  }
  rakeHome() { this.rake.position.set(1.2, TY, 0.155); this.rake.rotation.set(0, Math.PI / 2, 0); }
  setBall(a, r, y) { this.ball.position.set(WX + Math.cos(a) * r, TY + y, WZ + Math.sin(a) * r); }

  /* ---------- layout ---------- */
  cell(p) {
    const q = this.group.worldToLocal(p.clone()), x = q.x, z = q.z; if (x < X0 || z < Z0 - 0.01 || z > Z1 + DH * 2) return null;
    if (z < Z1) {
      if (x < XN - 0.02) return 'n:0'; if (x > XC + 0.018) return x < XC + 0.088 ? `col:${2 - clamp(Math.floor((z - Z0) / RH), 0, 2)}` : null;
      const u = clamp((x - XN) / CW, 0, 11.999), v = clamp((z - Z0) / RH, 0, 2.999), c = Math.floor(u), r = Math.floor(v), N = (c, r) => c * 3 + (3 - r), fu = u - c, fv = v - r, E = 0.17, dc = fu < E && c > 0 ? -1 : fu > 1 - E && c < 11 ? 1 : 0, dr = fv < E && r > 0 ? -1 : fv > 1 - E && r < 2 ? 1 : 0, s = new Set([N(c, r), N(c + dc, r), N(c, r + dr), N(c + dc, r + dr)]); return 'n:' + [...s].sort((a, b) => a - b).join('-');
    }
    if (x < XN || x > XC) return null; return z < Z1 + DH ? `doz:${Math.floor((x - XN) / (CW * 4))}` : ['low', 'even', 'red', 'black', 'odd', 'high'][Math.floor((x - XN) / (CW * 2))];
  }
  numPos(n) { return n === 0 ? [X0 + ZW / 2, Z0 + RH * 1.5] : [XN + (Math.floor((n - 1) / 3) + 0.5) * CW, Z0 + (2 - ((n - 1) % 3) + 0.5) * RH]; }
  spotOf(key) { const [t, a] = key.split(':'); if (t === 'n') { const ps = a.split('-').map((n) => this.numPos(+n)); return [ps.reduce((s, p) => s + p[0], 0) / ps.length, ps.reduce((s, p) => s + p[1], 0) / ps.length]; } if (t === 'doz') return [XN + (+a + 0.5) * CW * 4, Z1 + DH / 2]; if (t === 'col') return [XC + 0.044, Z0 + (2 - a + 0.5) * RH]; return [XN + (['low', 'even', 'red', 'black', 'odd', 'high'].indexOf(t) + 0.5) * CW * 2, Z1 + DH * 1.5]; }
  /** The bet whose chips are closest to a world point, for a right-click that just misses the stack. */
  nearest(p) { const q = this.group.worldToLocal(p.clone()); let best = null, d = 0.1; for (const k of this.bets.keys()) { const [x, z] = this.spotOf(k), e = Math.hypot(q.x - x, q.z - z); if (e < d) { d = e; best = k; } } return best; }
  describe(key) { const [t, a] = key.split(':'), o = L.betFor(key).odds, n = t === 'n' ? { 1: 'Straight', 2: 'Split', 4: 'Corner' }[a.split('-').length] + ' ' + a.replaceAll('-', ', ') : { doz: ['1st', '2nd', '3rd'][a] + ' dozen', col: 'Column', red: 'Red', black: 'Black', odd: 'Odd', even: 'Even', low: '1 to 18', high: '19 to 36' }[t]; const b = this.bets.get(key); return `${n} · pays ${o} to 1${b ? ` · $${b.amount} down` : ''}`; }
  onHover(p) {
    const k = p && this.phase === 'bet' ? this.cell(p) : null; if (k === this.hoverKey) return; this.hoverKey = k; const nums = k ? L.betFor(k).nums : [];
    this.hi.forEach((m, i) => { m.visible = i < nums.length; if (m.visible) { const [x, z] = this.numPos(nums[i]); m.position.set(x, TY + 0.002, z); m.scale.set(nums[i] ? CW : ZW, 1, nums[i] ? RH : RH * 3); } });
  }
  get total() { let s = 0; for (const b of this.bets.values()) s += b.amount; return s; }
  async place(key, d) {
    if (this.phase !== 'bet') return; if (this.ctx.bank.amount < d) return this.ctx.toast('Not enough in your bankroll'); this.ctx.bank.add(-d); let b = this.bets.get(key); if (!b) this.bets.set(key, (b = { key, amount: 0, chips: [] })); b.amount += d;
    const c = chipMesh(d), [x, z] = this.spotOf(key); c.position.set(0.5, TY + 0.12, 1.08); this.group.add(c); const y = TY + CHIP.h * (Math.min(b.chips.length, 14) + 0.5); b.chips.push(c); this.ctx.refresh(); await hop(c, [x + (Math.random() - 0.5) * 0.004, y, z + (Math.random() - 0.5) * 0.004], { h: 0.1, tumble: 1, dur: 0.32 });
  }
  remove(key) { const b = this.bets.get(key); if (!b || this.phase !== 'bet') return; const c = b.chips.pop(); b.amount -= c.userData.d; this.ctx.bank.add(c.userData.d); this.home(c); if (!b.chips.length) this.bets.delete(key); this.ctx.refresh(); }
  home(c, delay = 0) { return hop(c, [0.4 + Math.random() * 0.1, TY + 0.08, 1.12], { delay, h: 0.1 }).then(() => c.removeFromParent()); }
  clear() { if (this.phase !== 'bet') return; for (const b of this.bets.values()) { this.ctx.bank.add(b.amount); b.chips.forEach((c, i) => this.home(c, i * 0.02)); } this.bets.clear(); this.ctx.refresh(); }
  rebet() { for (const [k, ds] of this.lastBets) for (const d of ds) this.place(k, d); }
  enter() { this.dealer.emote({ smile: 1, brow: 0.9 }); this.dealer.say(pick(['Place your bets, if you please.', 'Ah, a player. The wheel was getting lonely.', 'Good evening. Thirty-seven chances to be brilliant.'])); }

  /* ---------- the spin ---------- */
  rotorAngle(t = this.rt) { return this.rotor0 + this.w0 * this.tau * (1 - Math.exp(-t / this.tau)); }
  async go() {
    if (this.phase !== 'bet' || !this.bets.size) return; const d = this.dealer; this.phase = 'spin'; this.onHover(null); this.lastBets = [...this.bets].map(([k, b]) => [k, b.chips.map((c) => c.userData.d)]); this.ctx.refresh(); await this.idler.stop(); this.ctx.view(this.wheelView, 1.1);
    d.say('Round she goes.'); d.look = this.w([WX, TY + 0.1, WZ]); const step = clock.tween(0.55, (k) => (d.root.position.x = lerp(this.dx ?? -0.1, -0.56, k))); this.dx = -0.56; await step;
    const at = { x: -0.56, z: -0.33, ry: 0 }, hub = (a, r = 0.07) => [WX + Math.cos(a) * r, TY + 0.125, WZ + Math.sin(a) * r];
    /* pick the ball out of its pocket */
    const bp = this.ball.position; const grab = [WX + 0.12, TY + 0.05, WZ - 0.17];
    d.act({ at, R: [{ t: 0.32, p: grab, r: [0.75, 0.1, 0], h: 'pinch' }, { t: 0.62, p: [WX + 0.16, TY + 0.2, WZ - 0.3], r: [0.3, 0.1, 0], h: 'pinch' }], L: [{ t: 0.45, p: hub(-0.5), r: [0.55, 0.5, 0], h: 'pinch' }] }, [[0.31, () => { this.inPocket = null; this.ball.position.set(...grab); d.hold(this.ball, 'R', { p: [0, 0, 0.004], blend: 0.05 }); audio.tick(0.6); }]]); await clock.wait(0.64);
    /* left hand whips the rotor, right hand flicks the ball the other way */
    d.act({ at, L: [{ t: 0.16, p: hub(-0.95), r: [0.55, 0.2, 0], h: 'pinch' }, { t: 0.42, p: [WX + 0.17, TY + 0.14, WZ + 0.1], r: [0.4, -0.3, -0.2], h: 'spread' }, { t: 0.8, p: [-0.3, TY + 0.16, 0.1], r: [0.1, 0.3, 0], h: 'relax' }], body: [[0.16, 0.04, 0.12], [0.42, 0.1, -0.18], [0.9, 0]] }, [[0.17, () => { this.rotor0 = this.rotorAngle(); this.rt = 0; this.w0 = 2.5; this.tau = 11; audio.whoosh(); }]]); await clock.wait(0.5);
    const A0 = -0.72, a1 = -1.45, tp = (a) => [WX + Math.cos(a) * TRACK, TY + 0.1, WZ + Math.sin(a) * TRACK];
    d.act({ at, R: [{ t: 0.24, p: tp(A0 + 0.25), r: [0.6, 0.0, 0], h: 'pinch' }, { t: 0.4, p: tp(A0), r: [0.5, -0.3, 0], h: 'pinch' }, { t: 0.52, p: [tp(a1)[0], TY + 0.16, tp(a1)[2] - 0.02], r: [0.1, -0.9, -0.3], h: 'spread' }, { t: 1.05, p: [-0.74, TY + 0.13, 0.05], r: [0.1, 0.2, 0], h: 'relax' }], body: [[0.25, 0.08, 0.1], [0.52, 0.06, -0.2, 0.04], [1.1, 0]] }); await clock.wait(0.4);
    d.drop(this.ball); this.phase = 'roll'; this.ctx.refresh(); const n = L.randInt(37); clock.wait(2.6).then(() => this.noMore(at)); clock.wait(4.1).then(() => this.ctx.view(this.closeView)); await this.roll(A0, n); await this.after(n);
  }
  noMore(at) { const d = this.dealer; d.say('No more bets.'); d.act({ at, R: [{ t: 0.35, p: [-0.62, TY + 0.17, 0.16], r: [0.05, 0.5, 0], h: 'flat', at: 'palm' }, { t: 0.72, p: [-0.86, TY + 0.17, 0.12], r: [0.05, -0.5, -0.15], h: 'spread', at: 'palm' }], L: [{ t: 0.35, p: [-0.5, TY + 0.17, 0.16], r: [0.05, 0.5, 0], h: 'flat', at: 'palm' }, { t: 0.72, p: [-0.22, TY + 0.17, 0.14], r: [0.05, -0.5, -0.15], h: 'spread', at: 'palm' }], body: [[0.4, 0.09], [1, 0.02]] }); }
  /** Ball path solved backwards from the drawn number: decelerate on the track, spill, hop, seat. */
  async roll(a0, n) {
    const tA = 5.3, tB = 1.05, w1 = 2.5, idx = L.WHEEL.indexOf(n) * SEG, t0 = this.rt, hops = [[0.36, 3.3, 1.45, 0.04], [0.26, 1.45, 0.4, 0.02], [0.17, 0.4, 0, 0.007]];
    const trackAng = (s, w0) => a0 - tA * (w1 * s + ((w0 - w1) * (1 - (1 - s) ** 3)) / 3), spill = w1 * tB * 0.6; const entry = this.rotorAngle(t0 + tA + tB) + idx + 3.3 * SEG;
    let w0 = 10.5; const end = trackAng(1, w0) - spill; let diff = mod(entry - end + Math.PI, TAU) - Math.PI; w0 -= (diff * 3) / tA; const aA = trackAng(1, w0), aL = aA - spill;
    const loop = audio.loop(1700, 2.4), P = this.ball.position; this.rollBall = true; const slopeEnd = -0.35; let lastDef = -1;
    this.dealer.look = P2W(this.group, P);
    await clock.tween(tA, (_, s) => { const a = trackAng(s, w0), w = w1 + (w0 - w1) * (1 - s) ** 2; this.setBall(a, TRACK - 0.004 * smooth((s - 0.7) / 0.3), 0.0945 + Math.sin(a * 9) * 0.0004); loop.set(0.05 + w * 0.012, 700 + w * 130); this.ball.rotation.y = a * 30; this.dealer.look = P2W(this.group, P); }, ease.linear);
    loop.set(0.05, 900); let ticked = false;
    await clock.tween(tB, (_, s) => { const s2 = s * s, s3 = s2 * s, a = (2 * s3 - 3 * s2 + 1) * aA + (s3 - 2 * s2 + s) * -w1 * tB + (-2 * s3 + 3 * s2) * aL + (s3 - s2) * slopeEnd * tB, rr = lerp(TRACK - 0.004, 0.232, s ** 1.7), slope = rr > 0.35 ? lerp(0.086, 0.0945, (rr - 0.35) / 0.02) : lerp(0.05, 0.086, (rr - 0.232) / 0.118); if (s > 0.52 && !ticked) { ticked = true; audio.tick(1.2); } const hop = s > 0.52 ? Math.abs(Math.sin(((s - 0.52) / 0.48) * Math.PI)) * 0.02 : 0; this.setBall(a, rr, slope + hop); this.dealer.look = P2W(this.group, P); }, ease.linear);
    loop.stop(); for (const [dur, from, to, h] of hops) { audio.tick(1); const r0 = from > 3 ? 0.232 : POCKET + 0.006, y0 = from > 3 ? 0.05 : 0.0385; await clock.tween(dur, (_, s) => this.setBall(this.rotorAngle() + idx + lerp(from, to, s) * SEG, lerp(r0, POCKET, s) + Math.sin(Math.PI * s) * 0.012, lerp(y0, 0.0385, s) + Math.sin(Math.PI * s) * h), ease.linear); }
    audio.tick(0.7); this.inPocket = idx; this.history.unshift(n); this.history.length = Math.min(this.history.length, 12);
  }
  async after(n) {
    const d = this.dealer, c = L.colorOf(n); this.phase = 'settle'; this.ctx.refresh(); d.emote({ brow: 1.3, smile: 0.9 }, 1.4); d.look = null; d.say(n === 0 ? 'Zero! Green.' : `${n}, ${c}, ${n % 2 ? 'odd' : 'even'}.`); this.ctx.fx.text(this.ball.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.12, 0)), String(n), { red: '#ff7468', black: '#f7ead0', green: '#7fe0a4' }[c], 0.17);
    await clock.wait(1.05); this.ctx.view(null, 1.0); const [nx, nz] = this.numPos(n), X = clamp(nx - 0.12, -0.15, 0.72); await this.walk(X);
    /* set the brass marker on the winning number */
    const at = () => ({ x: this.dx, z: -0.33, ry: 0 }), D = this.dolly; const top = (q, y = 0.055) => [q.x, TY + y, q.z]; d.look = this.w([nx, TY, nz]);
    const straight = [...this.bets.keys()].some((k) => { const [a, b] = this.spotOf(k); return Math.hypot(a - nx, b - nz) < 0.02; }), mx = nx + (straight ? 0.034 : 0), mz = nz - (straight ? 0.036 : 0);
    d.act({ at: at(), L: [{ t: 0.3, p: top(D.position), r: [0.75, -0.1, 0], h: 'pinch' }, { t: 0.55, p: [lerp(D.position.x, mx, 0.5), TY + 0.2, lerp(D.position.z, mz, 0.5)], r: [0.5, 0, 0] }, { t: 0.82, p: [mx, TY + 0.056, mz], r: [0.7, 0, 0], h: 'pinch' }, { t: 0.92, p: [mx, TY + 0.12, mz - 0.03], h: 'spread' }, { t: 1.2, p: [this.dx + 0.25, TY + 0.1, 0.1], r: [0.1, 0.2, 0], h: 'relax' }], body: [[0.5, 0.03], [0.82, 0.08], [1.2, 0]] }, [[0.29, () => d.hold(D, 'L', { p: [0, -0.052, 0.0], r: [-0.7, 0, 0], blend: 0.05 })], [0.82, () => { d.drop(D); D.position.set(mx, TY, mz); D.rotation.set(0, 0, 0); audio.tick(1.1); }]]); await clock.wait(1.0);
    const won = [], lost = []; for (const b of this.bets.values()) (L.roulettePay(b.key, b.amount, n) ? won : lost).push(b); let staked = this.total, back = 0;
    if (lost.length) await this.rakeIn(lost); for (const [i, b] of won.entries()) { const pay = L.roulettePay(b.key, b.amount, n); back += pay; await this.pay(b, pay - b.amount, i > 2); this.ctx.bank.add(pay); }
    if (!won.length) { audio.lose(); d.emote({ smile: -0.4, brow: 0.6 }, 1.2); d.say(pick(['The house thanks you.', 'Fortune is thinking it over.', 'So close.'])); } else { d.emote({ smile: 1.4, brow: 1.1 }, 1.8); d.say(pick(['Congratulations!', 'Well chosen.', 'Magnificent.'])); }
    this.bets.clear(); this.ctx.result('Roulette', back - staked);
    /* clear the marker */
    d.act({ at: at(), L: [{ t: 0.32, p: top(D.position), r: [0.75, 0, 0], h: 'pinch' }, { t: 0.85, p: [Math.min(0.86, this.dx + 0.5), TY + 0.056, 0.17], r: [0.7, -0.1, 0], h: 'pinch' }, { t: 0.97, p: [Math.min(0.82, this.dx + 0.46), TY + 0.12, 0.13], h: 'spread' }] }, [[0.31, () => d.hold(D, 'L', { blend: 0.0 })], [0.86, () => { d.drop(D); D.position.set(Math.min(0.86, this.dx + 0.5), TY, 0.17); D.rotation.set(0, 0, 0); audio.tick(0.6); }]]); await clock.wait(1.05);
    d.look = null; this.phase = 'bet'; this.ctx.refresh(); this.walk(-0.02);
  }
  walk(x) { const d = this.dealer, x0 = d.root.position.x, dist = Math.abs(x - x0); this.dx = x; return clock.tween(0.18 + dist * 0.75, (k) => (d.root.position.x = lerp(x0, x, k)), ease.sine); }
  /** The rake really pushes the chips: anything in front of the head rides along with it. */
  async rakeIn(lost) {
    const d = this.dealer; let chips = lost.flatMap((b) => b.chips); const xs = [...new Set(chips.map((c) => c.position.x))].sort((a, b) => a - b), strokes = []; for (const x of xs) if (!strokes.length || x > strokes.at(-1)[0] + 0.25) strokes.push([x]); else strokes.at(-1).push(x);
    await this.walk(clamp((strokes[0][0] + strokes[0].at(-1)) / 2 + 0.05, -0.1, 0.85)); let at = { x: this.dx, z: -0.33, ry: 0 };
    const gp = 0.0; await d.act({ at, R: [{ t: 0.4, p: [this.dx - 0.2, TY + 0.1, 0.1], r: [0.1, 0, 0], h: 'grip', at: 'grip' }] }); const hold = d.hold(this.rake, 'R', { p: [0, -0.03, 0.3], r: [0, 0, 0], at: 'grip', blend: 0.34 }); audio.slide();
    for (const st of strokes) {
      const x = (st[0] + st.at(-1)) / 2, zFar = Math.max(...chips.filter((c) => c.position.x >= st[0] - 0.02 && c.position.x <= st.at(-1) + 0.02).map((c) => c.position.z)) + 0.055; const X = clamp(x + 0.1, -0.1, 0.85); if (Math.abs(X - this.dx) > 0.12) { await this.walk(X); } at = { x: this.dx, z: -0.33, ry: 0 };
      const reach = 0.42, near = 0.17, set = (v) => { hold.p1.z = 0.088 + v; }; d.look = this.w([x, TY, 0.4]);
      const h1 = d.act({ at, R: [{ t: 0.42, p: [x, TY + 0.15, zFar - reach], r: [0.08, 0, 0], h: 'grip', at: 'grip' }, { t: 0.56, p: [x, TY + 0.031, zFar - reach], r: [0, 0, 0], h: 'grip', at: 'grip', stop: true }, { t: 1.18, p: [x, TY + 0.031, 0.165 - near], r: [0, 0, 0], h: 'grip', at: 'grip' }], body: [[0.5, 0.1], [1.2, -0.04]] }); clock.tween(0.42, (k) => set(lerp(0.3, reach, k))); await clock.wait(0.56);
      this.raking = { x, chips }; audio.slide(); clock.tween(0.62, (k) => set(lerp(reach, near, k)), ease.sine); await h1; this.raking = null;
      const got = chips.filter((c) => c.userData.raked); chips = chips.filter((c) => !c.userData.raked); got.forEach((c, i) => { audio.chip(0.7); hop(c, [clamp(c.position.x, TRAY[0] - 0.27, TRAY[0] + 0.27), TY + 0.03, 0.08], { h: 0.05, delay: i * 0.012, dur: 0.22 }).then(() => c.removeFromParent()); });
    }
    chips.forEach((c) => c.removeFromParent()); await d.act({ at, R: [{ t: 0.3, p: [this.dx - 0.2, TY + 0.13, 0.12], r: [0.1, 0.3, 0], h: 'grip', at: 'grip' }] }); d.drop(this.rake); const p0 = this.rake.position.clone(), q0 = this.rake.quaternion.clone(), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)), pe = new THREE.Vector3(1.2, TY, 0.155); clock.tween(0.3, (k) => { this.rake.position.lerpVectors(p0, pe, k); this.rake.position.y += Math.sin(Math.PI * k) * 0.05; this.rake.quaternion.slerpQuaternions(q0, q1, k); });
  }
  async pay(b, won, quick) {
    const d = this.dealer, [x, z] = this.spotOf(b.key), px = x + (x > 0.95 ? -1 : 1) * 0.053, W = this.w([x, TY + 0.13, z]), chips = L.toChips(won, 20).map((v) => { const c = chipMesh(v); c.position.set(TRAY[0], TY + 0.03, 0.08); c.visible = false; this.group.add(c); return c; });
    const show = () => { chips.forEach((c) => (c.visible = true)); };
    if (!quick) {
      await this.walk(clamp(x - 0.12, -0.1, 0.8)); const at = { x: this.dx, z: -0.33, ry: 0 }, tx = clamp(this.dx + 0.12, TRAY[0] - 0.27, TRAY[0] + 0.27); d.look = this.w([x, TY, z]);
      d.act({ at, L: [{ t: 0.24, p: [tx, TY + 0.03, 0.08], r: [0.6, 0, 0], h: 'hold' }, { t: 0.5, p: [lerp(tx, px, 0.6), TY + 0.17, lerp(0.08, z, 0.6)], r: [0.35, -0.1, 0] }, { t: 0.7, p: [px, TY + 0.05, z - 0.0], r: [0.45, 0, 0], h: 'hold' }, { t: 0.8, p: [px, TY + 0.11, z - 0.05], h: 'spread' }, { t: 1.1, p: [this.dx + 0.26, TY + 0.08, 0.1], r: [0.1, 0.2, 0], h: 'relax' }], body: [[0.24, 0], [0.7, 0.08], [1.1, 0]] }, [[0.23, () => { audio.chip(); show(); chips.forEach((c, i) => { c.position.x = tx; d.hold(c, 'L', { p: [0, -0.03 + Math.min(i, 9) * CHIP.h, 0], r: [-0.45, 0, 0], blend: 0.05 }); }); }]]); await clock.wait(0.7);
      chips.forEach((c, i) => { d.drop(c); c.rotation.set(0, c.rotation.y, 0); hop(c, [px + (i > 9 ? 0.05 : 0), TY + CHIP.h * ((i % 10) + 0.5), z], { h: 0.004, dur: 0.08 + i * 0.01 }); });
    } else { show(); await Promise.all(chips.map((c, i) => hop(c, [px, TY + CHIP.h * ((i % 10) + 0.5), z], { h: 0.15, delay: i * 0.02 }))); }
    await clock.wait(0.24); audio.win(won >= b.amount * 8); this.ctx.fx.text(W, `+$${won}`); this.ctx.fx.burst(W, won >= b.amount * 8 ? 44 : 16); await clock.wait(0.35); [...b.chips, ...chips].forEach((c, i) => this.home(c, i * 0.03)); await clock.wait(0.35);
  }
  ui() {
    const P = this.phase, rows = [['On the table', `$${this.total}`]], hist = this.history.slice(0, 8).map((n) => [n, L.colorOf(n)]);
    if (P === 'bet') return { rows, hist, chips: (d) => { this.chip = d; this.ctx.refresh(); }, chipSel: this.chip, hint: 'Click the layout to bet · click a line between numbers to split · right-click takes a chip back', buttons: [['Spin', 'Space', () => this.go(), this.bets.size > 0, 1], this.bets.size ? ['Clear', 'C', () => this.clear(), true] : ['Rebet', 'R', () => this.rebet(), this.lastBets.length > 0 && this.ctx.bank.amount >= this.lastBets.reduce((s, [, d]) => s + d.reduce((a, b) => a + b, 0), 0)]], leave: true };
    return { rows, hist, buttons: [], note: { spin: 'Round she goes', roll: 'No more bets', settle: 'Settling up · hold Space to hurry' }[P] };
  }
  leave() { this.clear(); this.onHover(null); }
  nudge() { if (this.phase === 'bet') { this.rotor0 = this.rotorAngle(); this.rt = 0; this.w0 = 0.8; this.tau = 9; } }
  update(dt, viewer, near) {
    this.rt += dt; const a = this.rotorAngle(); this.rotor.rotation.y = -a; if (this.inPocket !== null) this.setBall(a + this.inPocket, POCKET, 0.0385); this.dealer.update(dt, viewer);
    if (this.raking) { const h = this.rake.position; for (const c of this.raking.chips) if (Math.abs(c.position.x - h.x) < 0.165 && h.z - 0.03 < c.position.z && h.y < TY + 0.03) { c.position.z = h.z - 0.03; if (!c.userData.raked) { c.userData.raked = true; audio.chip(0.5); } } }
    this.idler.update(dt, this.phase === 'bet' && !this.dealer.busy, viewer, near);
  }
}
const P2W = (g, p) => g.localToWorld(p.clone());
