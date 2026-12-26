import * as THREE from 'three';
import { Kit } from './kit.js';
import { mat, blob } from './materials.js';
import * as T from './textures.js';
import { audio } from './audio.js';
import { clock, ease, mod, TAU, clamp, Spring } from './util.js';
import * as L from './logic.js';

const R = 0.2, RW = 0.091, STEP = TAU / 16, WY = 1.2, PIV = [0.335, 1.06, 0.03], ARM = 0.36;
const strips = [];
const THEMES = [['LUCKY MAGPIE', '#1f5f63', 'magpie'], ['CHERRY LANE', '#8a1f26', 'cherry'], ['BELL HOP', '#35522f', 'bell'], ['SEVENTH HEAVEN', '#3a2a5c', 'seven']];

export class Slot {
  constructor(ctx, scene, x, z, ry, idx) {
    this.ctx = ctx; this.name = 'Slots'; this.prompt = 'Play ' + THEMES[idx][0].toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()); const g = (this.group = new THREE.Group()); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); g.updateMatrixWorld(true);
    this.seat = { p: [0.05, 1.46, 1.2], look: [0.03, 1.24, 0.1] }; this.spot = this.w([0, 0, 1.15]); this.focus = this.w([0, 1.2, 0.2]); this.fov = 54; this.half = 0.4; this.idx = idx; this.stake = 5; this.phase = 'bet'; this.flash = 0; this.msg = null; this.lever = new Spring(-0.12, 2.6, 0.3); this.build(g, idx);
  }
  w(p) { return this.group.localToWorld(new THREE.Vector3(...p)); }
  build(g, idx) {
    const k = new Kit(), [title, col, sym] = THEMES[idx], body = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.1 }), W = 0.58, ch = mat.chrome, br = mat.brass;
    k.box(mat.mahog, W, 0.6, 0.5, 0, 0.32, -0.04, { r: 0.02 }); k.box(mat.mahog, W + 0.05, 0.06, 0.55, 0, 0.03, -0.03, { r: 0.015 }); k.box(mat.mahog, W - 0.14, 0.4, 0.02, 0, 0.32, 0.212, { r: 0.012 }); k.torus(br, 0.11, 0.009, 0, 0.32, 0.225); k.box(br, W + 0.02, 0.022, 0.52, 0, 0.63, -0.03, { r: 0.008 });
    // back, sides, front frame around the reel window
    k.box(body, W, 0.92, 0.2, 0, 1.1, -0.2, { r: 0.03 }); for (const s of [-1, 1]) { k.box(body, 0.1, 0.92, 0.46, s * 0.24, 1.1, -0.03, { r: 0.035, seg: 4 }); k.cyl(ch, 0.022, 0.022, 0.8, s * 0.262, 1.12, 0.185); for (const y of [0.73, 1.51]) k.ball(ch, 0.03, s * 0.262, y, 0.185); }
    k.box(body, 0.44, 0.236, 0.3, 0, 1.435, 0.04, { r: 0.02 }); k.box(body, 0.44, 0.19, 0.32, 0, 0.988, 0.035, { r: 0.02 }); k.box(mat.black, 0.4, 0.32, 0.01, 0, 1.2, -0.115);
    for (const [w, h, x, y] of [[0.36, 0.022, 0, WY + 0.119], [0.36, 0.022, 0, WY - 0.119], [0.022, 0.26, 0.169, WY], [0.022, 0.26, -0.169, WY], [0.007, 0.23, 0.05, WY], [0.007, 0.23, -0.05, WY]]) k.box(ch, w, h, 0.03, x, y, 0.2, { r: 0.007 });
    for (const s of [-1, 1]) k.add(new THREE.MeshStandardMaterial({ color: '#d8282c', emissive: '#d8282c', emissiveIntensity: 0.7 }), new THREE.ConeGeometry(0.013, 0.024, 3), s * 0.149, WY, 0.214, { rz: s * Math.PI / 2, s: [1, 1, 0.4] });
    // stepped crown
    k.box(body, 0.5, 0.13, 0.3, 0, 1.62, -0.04, { r: 0.03 }); k.box(ch, 0.52, 0.016, 0.32, 0, 1.555, -0.03, { r: 0.006 }); k.cyl(body, 0.25, 0.25, 0.24, 0, 1.66, -0.05, { rx: Math.PI / 2, seg: 44 }); k.torus(ch, 0.232, 0.012, 0, 1.66, 0.074, { seg: 44, arc: Math.PI });
    // coin tray
    k.box(ch, 0.4, 0.014, 0.16, 0, 0.7, 0.25, { r: 0.006 }); k.box(ch, 0.4, 0.06, 0.014, 0, 0.725, 0.328, { r: 0.006, rx: 0.2 }); for (const s of [-1, 1]) k.box(ch, 0.014, 0.06, 0.16, s * 0.2, 0.725, 0.25, { r: 0.006 }); k.box(mat.black, 0.16, 0.07, 0.02, 0, 0.8, 0.192, { r: 0.008 }); k.box(ch, 0.19, 0.012, 0.03, 0, 0.843, 0.2);
    k.cyl(ch, 0.018, 0.018, 0.012, 0.165, 0.99, 0.2, { rx: Math.PI / 2 }); k.box(mat.black, 0.004, 0.022, 0.004, 0.165, 0.99, 0.206, { r: 0 }); k.cyl(ch, 0.045, 0.05, 0.05, 0.312, PIV[1], PIV[2], { rz: Math.PI / 2 }); blob(k, 0, 0, 1.1, 1.1);
    const paint = (w, h, fn) => new THREE.MeshStandardMaterial({ map: T.panel(w, h, fn), roughness: 0.4 }); const lit = (w, h, fn, e = 0.8) => { const m = paint(w, h, fn); m.emissiveMap = m.map; m.emissive = new THREE.Color('#ffd9a0'); m.emissiveIntensity = e; return m; };
    this.crown = lit(512, 260, (c, w, h) => { c.fillStyle = '#f4e3b8'; c.fillRect(0, 0, w, h); for (let i = 0; i < 22; i++) { c.fillStyle = i % 2 ? '#f0cf85' : '#f8ebc8'; c.beginPath(); c.moveTo(w / 2, h); c.arc(w / 2, h, 330, Math.PI + (i * Math.PI) / 22, Math.PI + ((i + 1) * Math.PI) / 22); c.fill(); } T.symbol(c, sym, w / 2, 100, 128); c.fillStyle = col; c.font = '50px Limelight'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(title, w / 2, 214, 470); }, 0.55);
    { const sh = new THREE.Shape(); sh.absarc(0, 0, 0.218, 0, Math.PI); const q = new THREE.ShapeGeometry(sh, 40), uv = q.attributes.uv, p = q.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 0.436 + 0.5, p.getY(i) / 0.221); k.add(this.crown, q, 0, 1.66, 0.0755); }
    k.add(lit(720, 250, (c, w, h) => { c.fillStyle = '#f4e8cb'; c.fillRect(0, 0, w, h); c.strokeStyle = col; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16); const P = [['magpie', 'magpie'], ['seven', 'seven'], ['bar', 'bar'], ['bell', 'bell'], ['cherry', 'cherry'], ['plum', 'plum'], ['lemon', 'lemon']]; c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = '700 46px "Barlow Condensed"'; [...P, ['c2', 'cherry2'], ['c1', 'cherry1']].forEach(([s], i) => { const x = 34 + Math.floor(i / 3) * 228, y = 50 + (i % 3) * 74, n = s === 'c2' ? 2 : s === 'c1' ? 1 : 3; for (let q = 0; q < n; q++) T.symbol(c, s[0] === 'c' && s.length === 2 ? 'cherry' : s, x + 22 + q * 40, y, 44); c.fillStyle = '#2a1712'; c.fillText('×' + (s === 'c2' ? L.CHERRY_PAIR : s === 'c1' ? L.CHERRY_ONE : L.PAYS[s]), x + 134, y + 2); }); }, 0.22), new THREE.PlaneGeometry(0.4, 0.139), 0, 1.445, 0.1915);
    k.add(lit(512, 190, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); c.strokeStyle = '#e4c078'; c.lineWidth = 3; for (let i = 0; i <= 26; i++) { const a = Math.PI + (i * Math.PI) / 26; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * 74, h + Math.sin(a) * 74); c.lineTo(w / 2 + Math.cos(a) * 300, h + Math.sin(a) * 300); c.stroke(); } c.lineWidth = 7; for (const r of [74, 168]) { c.beginPath(); c.arc(w / 2, h, r, Math.PI, TAU); c.stroke(); } c.fillStyle = '#f4e3b8'; c.beginPath(); c.arc(w / 2, h, 72, Math.PI, TAU); c.fill(); T.symbol(c, sym, w / 2, h - 34, 60); c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8); }, 0.12), new THREE.PlaneGeometry(0.29, 0.108), -0.035, 0.99, 0.1965);
    k.build(g);
    /* reels */
    this.reels = [0, 1, 2].map((i) => {
      strips[i] ??= [T.reelStrip(i, false), T.reelStrip(i, true)]; const mk = (map, o) => { const m = new THREE.MeshStandardMaterial({ map, roughness: 0.5, emissive: '#fff', emissiveMap: map, emissiveIntensity: 0.3, ...o }); return m; };
      const geo = (r) => { const q = new THREE.PlaneGeometry(RW, 1, 1, 72), p = q.attributes.position, n = q.attributes.normal; for (let j = 0; j < p.count; j++) { const a = (p.getY(j) + 0.5) * TAU; p.setXYZ(j, p.getX(j), Math.sin(a) * r, Math.cos(a) * r); n.setXYZ(j, 0, Math.sin(a), Math.cos(a)); } return q; };
      const o = new THREE.Group(); o.position.set((i - 1) * 0.1, WY, -0.018); const a = new THREE.Mesh(geo(R), mk(strips[i][0])), b = new THREE.Mesh(geo(R + 0.0008), mk(strips[i][1], { transparent: true, opacity: 0, depthWrite: false })); o.add(a, b); g.add(o); const th = -L.randInt(16) * STEP; o.rotation.x = th; return { o, blur: b, th, w: 0, mode: 'stop', sp: new Spring(0, 5.5, 0.28) };
    });
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.24), mat.pane); glass.position.set(0, WY, 0.206); g.add(glass);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.235), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: T.panel(8, 128, (c) => { const q = c.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, 'rgba(20,8,4,.85)'); q.addColorStop(0.3, 'rgba(20,8,4,.05)'); q.addColorStop(0.7, 'rgba(20,8,4,.05)'); q.addColorStop(1, 'rgba(20,8,4,.85)'); c.fillStyle = q; c.fillRect(0, 0, 8, 128); }) })); shade.position.set(0, WY, 0.189); g.add(shade);
    /* lever */
    const lv = (this.leverObj = new THREE.Group()); lv.position.set(...PIV); g.add(lv); { const q = new Kit(); q.cyl(ch, 0.011, 0.015, ARM, 0.025, ARM / 2, 0); q.ball(ch, 0.026, 0.025, 0, 0); q.ball(new THREE.MeshPhysicalMaterial({ color: '#c01f26', roughness: 0.2, clearcoat: 1 }), 0.036, 0.025, ARM + 0.02, 0, { seg: 28, seg2: 20 }); q.build(lv); }
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.55, 0.16).translate(0.025, 0.2, 0), new THREE.MeshBasicMaterial({ visible: false })); lv.add(hit); hit.userData.pick = { on: () => this.phase === 'bet', tip: 'Pull', pull: true, fn: () => this.spin(), hover: lv }; this.pickables = [hit];
    /* chaser bulbs around the crown */
    this.bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0105, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff' }), 17); const m4 = new THREE.Matrix4(); for (let i = 0; i < 17; i++) { const a = (i / 16) * Math.PI; this.bulbs.setMatrixAt(i, m4.makeTranslation(Math.cos(a) * 0.232, 1.66 + Math.sin(a) * 0.232, 0.092)); this.bulbs.setColorAt(i, new THREE.Color('#fff')); } g.add(this.bulbs);
    this.coins = new THREE.Group(); g.add(this.coins);
  }
  ballAt(a) { return [PIV[0] + 0.025, PIV[1] + Math.cos(a) * (ARM + 0.02), PIV[2] + Math.sin(a) * (ARM + 0.02)]; }
  enter() { this.msg = null; }
  async spin() {
    if (this.phase !== 'bet') return; if (this.ctx.bank.amount < this.stake) return this.ctx.toast('Not enough in your bankroll'); this.phase = 'spin'; this.msg = null; const bet = this.stake; this.ctx.bank.add(-bet); this.ctx.refresh(); audio.coin();
    const A0 = -0.12, A1 = 1.2, keys = [{ t: 0.26, p: this.ballAt(A0), r: [0.75, 0.15, 0.1], h: 'grip', at: 'grip' }]; for (let i = 1; i <= 5; i++) { const s = i / 5; keys.push({ t: 0.3 + s * 0.3, p: this.ballAt(A0 + (A1 - A0) * ease.sine(s)), r: [0.75 + s * 0.5, 0.15, 0.1], h: 'grip', at: 'grip' }); } keys.push({ t: 0.72, p: this.ballAt(A1), at: 'grip' }, { t: 0.86, p: [PIV[0], PIV[1] - 0.05, PIV[2] + 0.5], h: 'spread', at: 'grip' }, { t: 1.2, hide: true }); this.ctx.hands.act(this, keys);
    await clock.wait(0.3); audio.lever(); this.pulling = true; await clock.tween(0.3, (k) => { this.lever.x = this.lever.goal = A0 + (A1 - A0) * k; }, ease.sine); audio.clunk(); this.lever.v = 0; clock.wait(0.14).then(() => { this.pulling = false; this.lever.goal = A0; });
    const stops = L.spinStops(), line = L.lineAt(stops), tease = (line[0] === line[1] || line[0] === 'magpie' || line[1] === 'magpie') && ['seven', 'magpie', 'bar', 'bell'].includes(line[0] === 'magpie' ? line[1] : line[0]);
    const loop = audio.loop(900, 1.2); loop.set(0.13); this.reels.forEach((r, i) => clock.wait(i * 0.07).then(() => { r.mode = 'spin'; r.wind = 0.09; r.w = 0; r.top = 23 + i * 1.5; }));
    await clock.wait(1.15); for (let i = 0; i < 3; i++) { if (i === 2 && tease) { this.teasing = true; for (let q = 0; q < 9; q++) audio.tone(420 * 1.09 ** q, 0.13, { type: 'triangle', gain: 0.09, when: q * 0.155 }); await clock.wait(1.5); } await this.stop(i, stops[i]); if (i < 2) loop.set(0.11 - i * 0.045); else loop.stop(); await clock.wait(i < 2 ? 0.2 : 0.18); } this.teasing = false;
    await this.payout(line, bet); this.phase = 'bet'; this.ctx.refresh();
  }
  /** Brake onto the chosen stop: matched entry speed, a small overshoot, then a springy settle. */
  async stop(i, k) {
    const r = this.reels[i]; const th0 = r.th, w = r.w, T0 = 0.34, travel = (w * T0) / 2.6, tgt = th0 + travel + mod(-k * STEP - (th0 + travel), TAU), T = clamp(((tgt - th0) * 2.6) / w, T0, 0.95); r.mode = 'brake'; const D = tgt + 0.1 - th0;
    await clock.tween(T, (_, s) => { const s2 = s * s, s3 = s2 * s; r.th = th0 + (s3 - 2 * s2 + s) * w * T + (-2 * s3 + 3 * s2) * D; r.w = Math.max(0, w * (1 - s)); }, ease.linear); r.mode = 'stop'; r.base = -k * STEP; r.sp.x = 0.1; r.sp.v = 0; r.sp.goal = 0; r.th = r.base + 0.1; r.w = 0; audio.clunk();
  }
  async payout(line, bet) {
    const { mult, name } = L.slotPay(line), win = mult * bet; if (!mult) { this.msg = 'No win'; this.ctx.result('Slots', -bet); return; }
    const at = this.w([0, WY + 0.02, 0.3]), big = mult >= 20; this.flash = big ? 4.5 : 1.7; this.msg = { magpie: 'Three magpies! Jackpot', cherry2: 'Two cherries', cherry1: 'Cherry on the left' }[name] ?? 'Three ' + { bar: 'bars', bell: 'bells', seven: 'sevens', plum: 'plums', lemon: 'lemons', cherry: 'cherries' }[name];
    audio.win(big); if (big) audio.bell(10); this.ctx.fx.text(at, `+$${win}`, '#ffd98a', big ? 0.2 : 0.14); if (big) this.ctx.fx.burst(at, 50, { speed: 2 });
    const n = Math.min(34, 3 + Math.round(mult * 1.4)); for (let j = 0; j < n; j++) this.dropCoin(j * 0.055 + Math.random() * 0.03); this.ctx.bank.add(win); this.ctx.result('Slots', win - bet); await clock.wait(Math.min(1.7, 0.45 + n * 0.055));
  }
  async dropCoin(delay) {
    await clock.wait(delay); const c = new THREE.Mesh(this.ctx.fx.coin, mat.brass); c.scale.setScalar(0.0125); c.castShadow = true; this.coins.add(c); const x = (Math.random() - 0.5) * 0.32, z = 0.215 + Math.random() * 0.085, n = this.coins.children.length, y = 0.71 + Math.min(n, 60) * 0.0006, x0 = (Math.random() - 0.5) * 0.1, a = Math.random() * 9, rx = 3 + Math.random() * 9, ph = (Math.random() - 0.5) * 0.7;
    await clock.tween(0.3, (_, s) => { c.position.set(x0 + (x - x0) * s, 0.8 + (y - 0.8) * s * s, 0.2 + (z - 0.2) * s); c.rotation.set(rx * (1 - s), a, ph); }, ease.linear); audio.coin(); await clock.tween(0.2, (_, s) => { c.position.y = y + Math.sin(Math.PI * s) * 0.018; c.rotation.set(0, a, ph * 0.3 * (1 - s)); }, ease.linear);
    if (this.coins.children.length > 60) this.coins.children[0].removeFromParent();
  }
  ui() {
    const P = this.phase, rows = [['Stake', `$${this.stake}`]]; if (this.msg) rows.push(['', this.msg]);
    return P === 'bet' ? { rows, chips: (d) => { this.stake = d; this.ctx.refresh(); }, chipSel: this.stake, hint: 'Pull the lever or press Space · the magpie is wild', buttons: [['Pull', 'Space', () => this.spin(), this.ctx.bank.amount >= this.stake, 1]], leave: true } : { rows, buttons: [], note: 'Good luck' };
  }
  leave() {}
  update(dt, viewer, near, t = clock.time) {
    for (const r of this.reels) {
      if (r.mode === 'spin') { if (r.wind > 0) { r.wind -= dt; r.w = -2.6; } else r.w = Math.min(r.top, Math.max(0, r.w) + dt * 95); r.th += r.w * dt; } else if (r.mode === 'stop' && r.base !== undefined) { r.sp.step(dt); r.th = r.base + r.sp.x; }
      r.o.rotation.x = r.th % TAU; r.blur.material.opacity = clamp((r.w - 6) / 9); r.blur.visible = r.w > 6;
    }
    if (!this.pulling) this.lever.step(dt); this.leverObj.rotation.x = this.lever.x; this.flash = Math.max(0, this.flash - dt);
    const c = this._c ?? (this._c = new THREE.Color()), sp = this.flash > 0 ? 16 : this.phase === 'spin' ? 9 : 2.6; for (let i = 0; i < 17; i++) { const on = this.flash > 0 ? (i + Math.floor(t * sp)) % 2 : Math.max(0, Math.sin((i / 17) * TAU * 2 - t * sp + this.idx)) ** 2; const v = 0.22 + on * (this.flash > 0 ? 3.4 : 1.9); c.setRGB(v, v * 0.66, v * 0.28); this.bulbs.setColorAt(i, c); } this.bulbs.instanceColor.needsUpdate = true; this.crown.emissiveIntensity = 0.5 + (this.flash > 0 ? 0.5 + 0.5 * Math.sin(t * 30) : 0) + (this.teasing ? 0.3 : 0);
  }
}
