// Idris, who flips the coin. The result is drawn first; everything he does afterwards only shows it.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { mat, picture, blob } from './materials.js';
import * as T from './textures.js';
import { Character, CAST } from './character.js';
import { Idler, yawn, groove, wave } from './idles.js';
import { BAY } from './arcade.js';
import { audio } from './audio.js';
import { flipCoins } from './flip.js';
import { CoinControls } from './coinControls.js';
import { clock, ease, lerp, pick, TAU } from './util.js';

const { magpie, panel } = T, TY = 0.95, HX = 0.74, HZ = 0.68, R = 0.05, REST = TY + 0.0135;
const DISH = [0, REST, 0.35], FLICK = [-0.13, TY + 0.2, 0.3];
const gold = '#ffce6c', ivory = '#fff1c6', ink = '#172d2b';
function star(c, x, y, r) {
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8, d = i % 2 ? r * 0.29 : r;
    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  c.closePath(); c.fill();
}

function face(tails) {
  const map = panel(640, 640, c => {
    c.translate(320, 320);
    c.fillStyle = tails ? '#8c2526' : '#185152'; c.fillRect(-320, -320, 640, 640);
    c.strokeStyle = c.fillStyle = gold;
    for (const [r, w] of [[310, 16], [272, 5]]) {
      c.beginPath(); c.arc(0, 0, r, 0, TAU); c.lineWidth = w; c.stroke();
    }
    for (let i = 0; i < 80; i++) { c.rotate(TAU / 80); c.fillRect(-2.5, -296, 5, 13); }
    if (tails) {
      // A crescent moon on claret enamel.
      c.beginPath(); c.arc(0, -62, 130, 0, TAU); c.fill();
      c.fillStyle = '#8c2526'; c.beginPath(); c.arc(50, -100, 114, 0, TAU); c.fill();
      c.fillStyle = ivory; star(c, 67, -91, 64); star(c, 0, -157, 20);
    } else magpie(c, 23, -84, 147, { body: ivory, belly: ink, tail: gold, beak: gold });
    c.fillStyle = ivory; c.textAlign = 'center'; c.font = '87px Limelight';
    c.fillText(tails ? 'TAILS' : 'HEADS', 0, 170, 340);
    c.fillStyle = gold; star(c, -198, 0, 25); star(c, 198, 0, 25); star(c, 0, 217, 20);
  });
  return picture(map, { roughness: 0.32, metalness: 0.15, emissiveMap: map, emissive: '#ffe6c1', emissiveIntensity: 0.2 });
}

function marquee() {
  const map = panel(1024, 768, (c, w, h) => {
    c.fillStyle = ink; c.fillRect(0, 0, w, h);
    c.translate(512, 510);
    for (let i = -8; i <= 8; i++) {
      c.save(); c.rotate(i * Math.PI / 16);
      c.fillStyle = '#20423c'; c.beginPath(); c.moveTo(0, 0);
      c.lineTo(-28, -550); c.lineTo(28, -550); c.fill(); c.restore();
    }
    c.strokeStyle = gold; c.lineWidth = 6;
    c.beginPath(); c.arc(0, 0, 481, Math.PI, TAU); c.stroke();
    c.fillStyle = gold; star(c, 0, -369, 45);
    c.textAlign = 'center'; c.font = '700 43px "Barlow Condensed"';
    c.fillText('T H E   M A G P I E   R O O M', 0, -244);
    c.fillStyle = ivory; c.font = '132px Yellowtail';
    c.fillText('Heads or Tails', 0, -94, 840);
    c.fillStyle = gold;
    for (const s of [-1, 1]) {
      star(c, s * 353, -232, 26);
      c.fillRect(s * 50, -19, s * 282, 5);
    }
    star(c, 0, -16, 22);
  });
  return picture(map, { emissive: ivory, emissiveMap: map, emissiveIntensity: 0.46 });
}


/** A show coin, as wide as a coaster so both faces read from the chair. Heads is up when it lies unturned. */
let faces;
export function showCoin() {
  const g = new THREE.Group(), k = new Kit(); faces ??= [face(false), face(true)];
  k.cyl(mat.gold, R, R, 0.007, 0, 0, 0, { seg: 56 }); for (const s of [1, -1]) { k.add(faces[s > 0 ? 0 : 1], new THREE.CircleGeometry(R - 0.002, 56), 0, s * 0.0038, 0, { rx: (-s * Math.PI) / 2 }); k.torus(mat.gold, R - 0.0014, 0.0014, 0, s * 0.0036, 0, { rx: Math.PI / 2, seg: 56, seg2: 6 }); }
  k.build(g); return g;
}

const X = new THREE.Vector3(1, 0, 0), q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion();
/** Up off the thumb and down again, turning over `turns` half-turns to land on `side`. */
async function toss(coin, to, high, dur, half, side) {
  const from = coin.position.clone(), first = coin.quaternion.clone(), end = side * Math.PI;
  await clock.tween(dur, (_, s) => { coin.position.set(lerp(from.x, to[0], s), lerp(from.y, to[1], s) + 4 * high * s * (1 - s), lerp(from.z, to[2], s)); q1.setFromAxisAngle(X, end - half * Math.PI * (1 - s)); coin.quaternion.copy(s < 0.12 ? q0.copy(first).slerp(q1, s / 0.12) : q1); }, ease.linear);
  coin.position.set(...to); coin.quaternion.setFromAxisAngle(X, end);
}
/** Put a coin in the right hand, flat on the bent forefinger with the thumb behind it. */
const load = (d, c, blend = 0.1) => d.hold(c, 'R', { p: [0, 0.008, 0], r: [0, 0, -1.2], blend });

const idris = [yawn, groove, wave,
  /* the coin walks over his knuckles, there and back */
  { name: 'knuckles', fn: async (io, st, d) => {
    const c = io.prop(showCoin()), m = new THREE.Matrix4(), p = new THREE.Vector3(), e = new THREE.Euler(); c.scale.setScalar(0.55); c.visible = false; d.look = st.w([-0.2, TY + 0.15, 0.36]); io.act({ R: [{ t: 0.45, p: [-0.2, TY + 0.17, 0.34], r: [0.12, 0.25, 0], at: 'palm', h: 'relax' }, { t: 4.4, p: [-0.19, TY + 0.18, 0.34], at: 'palm', h: 'relax' }, { t: 4.8, p: [-0.24, TY + 0.05, 0.3], at: 'palm', h: 'relax' }] }); await io.wait(0.5); c.visible = true; d.emote({ smile: 1.1, lids: 0.45 }, 3.6);
    for (let n = 0; n < 4; n++) { io.snd(() => audio.tick(0.35)); await clock.tween(0.92, (_, s) => { if (io.dead) return; const u = n % 2 ? 1 - s : s, a = s * 3 * Math.PI * (n % 2 ? -1 : 1); d.handMatrix('R', m); p.set(lerp(0.036, -0.036, u), 0.022 + 0.024 * Math.abs(Math.sin(a)), 0.098).applyMatrix4(m); c.position.copy(p); q0.setFromRotationMatrix(m); c.quaternion.copy(q0).multiply(q1.setFromEuler(e.set(0, 0, a))); }, ease.linear); if (io.dead) return; await io.wait(0.06); }
  } },
  /* an easy arc from hand to hand */
  { name: 'juggle', fn: async (io, st, d) => {
    const c = io.prop(showCoin()), a = [-0.2, TY + 0.2, 0.32], b = [0.2, TY + 0.2, 0.32], up = [-0.15, 0.1, 1.9]; c.scale.setScalar(0.8); c.visible = false; io.act({ R: [{ t: 0.4, p: a, r: up, at: 'palm', h: 'cup' }], L: [{ t: 0.4, p: b, r: up, at: 'palm', h: 'cup' }] }); await io.wait(0.42); c.position.set(a[0], a[1] + 0.022, a[2]); c.visible = true;
    for (let n = 0; n < 6; n++) { const l = n % 2, from = l ? b : a, to = l ? a : b, S = l ? 'L' : 'R', O = l ? 'R' : 'L'; io.act({ [S]: [{ t: 0.1, p: [from[0], from[1] - 0.03, from[2]], at: 'palm' }, { t: 0.22, p: [from[0], from[1] + 0.05, from[2]], at: 'palm' }, { t: 0.6, p: from, at: 'palm' }], [O]: [{ t: 0.62, p: to, at: 'palm' }, { t: 0.72, p: [to[0], to[1] - 0.025, to[2]], at: 'palm' }] }); await clock.tween(0.14, (k) => { if (!io.dead) c.position.y = from[1] + 0.022 + 0.03 * k; }); if (io.dead) return; d.look = st.w([0, TY + 0.5, 0.32]); io.snd(() => audio.bell(1)); await toss(c, [to[0], to[1] + 0.012, to[2]], n > 3 ? 0.34 : 0.2, n > 3 ? 0.6 : 0.46, 4, n % 2); if (io.dead) return; io.snd(() => audio.chip(0.4)); }
    d.emote({ smile: 1.3, brow: 1.1 }, 1.2);
  } },
  /* set spinning on its edge, and watched until it falls */
  { name: 'spin', fn: async (io, st, d) => {
    const c = io.prop(showCoin()), x = -0.2, z = 0.42; c.visible = false; d.look = st.w([x, TY, z]); io.act({ R: [{ t: 0.4, p: [x, TY + 0.075, z], r: [0.75, 0.1, 0], h: 'pinch' }, { t: 0.52, p: [x, TY + 0.075, z], r: [0.75, -0.6, 0], h: 'snap' }, { t: 0.62, p: [x - 0.03, TY + 0.11, z - 0.05], h: 'spread' }, { t: 1.1, p: [-0.3, TY + 0.05, 0.22], r: [0.1, 0.3, 0], h: 'relax', at: 'palm' }], body: [[0.45, 0.08], [1.4, 0.1, 0, 0.03], [3.2, 0]] }); await io.wait(0.44); c.visible = true;
    const e = new THREE.Euler(), rim = R; let a = 0; io.snd(() => audio.bell(1)); await clock.tween(2.7, (_, s) => { if (io.dead) return; const lean = Math.min(1, Math.max(0, (s - 0.45) / 0.55)) ** 1.7, tilt = Math.PI / 2 * (1 - lean); a += lerp(0.95, 0.5, s) * (1 + lean); c.quaternion.setFromEuler(e.set(tilt, a, 0, 'YXZ')); c.position.set(x + 0.03 * Math.sin(s * 5), TY + 0.005 + rim * Math.sin(tilt), z - 0.02 * s); }, ease.linear); if (io.dead) return; c.quaternion.identity(); c.position.y = TY + 0.005; io.snd(() => audio.coin()); d.emote({ smile: 1.2, brow: 1.3 }, 1); await io.wait(0.8);
    io.act({ R: [{ t: 0.35, p: [x, TY + 0.03, z], r: [0.5, 0, 0], h: 'pinch' }, { t: 0.8, p: [-0.05, TY - 0.1, 0.06], r: [0.6, 0, 0], h: 'pinch' }, { t: 1.2, p: [-0.26, TY + 0.04, 0.3], r: [0.1, 0.3, 0], h: 'relax', at: 'palm' }] }, [[0.34, () => d.hold(c, 'R', { blend: 0 })]]); await io.wait(0.8);
  } },
  /* a careful polish */
  { name: 'polish', fn: async (io, st, d) => {
    const c = io.prop(showCoin()), K = []; c.visible = false; d.look = st.w([0.06, TY + 0.2, 0.33]); for (let i = 0; i < 11; i++) K.push({ t: 0.5 + i * 0.2, p: [0.03 + 0.022 * Math.cos(i * 1.9), TY + 0.205 + 0.016 * Math.sin(i * 1.9), 0.345], r: [0.2, 0.8, 0.9], at: 'tips', h: 'hold' }); io.act({ L: [{ t: 0.42, p: [0.09, TY + 0.2, 0.31], r: [-0.1, 0.55, 1.3], h: 'pinch' }, { t: 2.7, p: [0.09, TY + 0.2, 0.31] }, { t: 3.2, p: [0.1, TY + 0.36, 0.3], r: [-0.4, 0.5, 1.3], h: 'pinch' }], R: [...K, { t: 3.1, p: [-0.24, TY + 0.05, 0.28], r: [0.1, 0.3, 0], h: 'relax', at: 'palm' }] }, [[0.42, () => { c.visible = true; c.position.set(0.075, TY + 0.2, 0.33); c.rotation.set(Math.PI / 2, 0, 0); d.hold(c, 'L', { blend: 0 }); }]]); await io.wait(2.9); d.look = st.w([0.1, TY + 0.4, 0.3]); d.emote({ lids: 0.6, brow: 0.9 }, 1); await io.wait(1.1);
  } },
];

export class CoinDealer {
  constructor(ctx, scene) {
    this.ctx = ctx; this.name = 'Coin flip'; this.prompt = 'Have Idris flip a coin'; const g = (this.group = new THREE.Group()); g.position.set(BAY.coin[0], 0, BAY.coin[1]); scene.add(g); g.updateMatrixWorld(true);
    this.spot = this.w([0, 0, 1.12]); this.focus = this.w([0, 1.1, 0.3]); this.seat = { p: [0, 1.68, 1.36], look: [0, 1.12, 0.06] }; this.fov = 66; this.half = 0.5; this.tall = { p: [0, 1.74, 1.24], look: [0, 1.2, 0.08], half: 0.44 };
    this.phase = 'ready'; this.side = 0; this.build(g);
    const d = (this.dealer = new Character(g, { ...CAST.idris, idle: (t) => this.idle(t) })); d.root.position.z = -0.3; d.ledge = { y: TY, z: 0.27 }; d.onSay = (s, n) => { ctx.caption('Idris', s, n); audio.talk(s, 0.82); }; this.idler = new Idler(this, idris, [4, 9]);
    this.coin = showCoin(); this.coin.position.set(...DISH); g.add(this.coin); this.shade = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17).rotateX(-Math.PI / 2), mat.shadow.clone()); this.shade.position.y = TY + 0.0125; g.add(this.shade);
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.05, 20), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(DISH[0], TY + 0.02, DISH[2]); g.add(hit); hit.userData.pick = { on: () => this.phase === 'ready', fn: () => this.flip(), tip: 'Flip' }; this.pickables = [hit]; this.controls = new CoinControls(this);
  }
  w(p) { return this.group.localToWorld(new THREE.Vector3(...p)); }
  idle(t) { const y = Math.sin(t * 1.55) * 0.002; return { R: { p: [-0.25, TY + 0.03 + y, 0.33], at: 'palm', r: [0.1, 0.34, 0.05], h: 'relax' }, L: { p: [0.25, TY + 0.03 + y, 0.33], at: 'palm', r: [0.1, 0.34, 0.05], h: 'relax' }, body: [0.02, 0, 0, 0, 0] }; }
  build(g) {
    const k = new Kit(), arc = (rx, rz, n = 56) => { const s = new THREE.Shape(); s.moveTo(-rx, 0); for (let i = 1; i <= n; i++) { const a = Math.PI - (i / n) * Math.PI; s.lineTo(Math.cos(a) * rx, -Math.sin(a) * rz); } s.closePath(); return s; };
    const top = new THREE.ShapeGeometry(arc(HX - 0.03, HZ - 0.03), 1).rotateX(-Math.PI / 2), uv = top.attributes.uv, p = top.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 1.48 + 0.5, 1 - p.getZ(i) / 0.74);
    const px = 2048 / 1.48, map = T.felt(2048, 1024, '#174a47', (c, w) => {
      const m = 1024, G = '#e3c587'; c.fillStyle = '#63201f'; c.globalAlpha = 0.9; c.fillRect(m, 0, m, 1024); c.globalAlpha = 1; c.fillStyle = c.strokeStyle = G;
      c.lineWidth = 4; c.beginPath(); c.ellipse(m, 0, 900, 822, 0, 0, Math.PI); c.stroke(); c.lineWidth = 1.5; c.beginPath(); c.ellipse(m, 0, 884, 806, 0, 0, Math.PI); c.stroke(); c.fillRect(m - 2, 0, 4, 822);
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '104px Limelight'; c.globalAlpha = 0.85; c.fillText('HEADS', m - 470, 470); c.fillText('TAILS', m + 470, 470); magpie(c, m - 470, 285, 92, { body: G, belly: '#174a47', tail: G, beak: G });
      c.beginPath(); c.arc(m + 470, 285, 74, 0, TAU); c.fill(); c.globalAlpha = 1; c.fillStyle = '#5f2322'; c.beginPath(); c.arc(m + 502, 262, 66, 0, TAU); c.fill(); c.fillStyle = G; star(c, m + 512, 270, 30);
    });
    k.add(new THREE.MeshStandardMaterial({ map, roughness: 0.97, envMapIntensity: 0.15 }), top, 0, TY, 0); k.add(mat.mahog, new THREE.ExtrudeGeometry(arc(HX, HZ), { depth: 0.09, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2), 0, TY - 0.094, 0);
    const rail = []; for (let i = 0; i <= 40; i++) { const a = Math.PI - (i / 40) * Math.PI; rail.push([Math.cos(a) * HX, TY + 0.004, Math.sin(a) * HZ]); } k.tube(mat.leather, rail, 0.036, { len: 90, seg: 14 }); for (const s of [-1, 1]) k.ball(mat.brass, 0.038, s * HX, TY + 0.004, 0); k.tube(mat.brass, rail.map(([x, y, z]) => [x * 0.948, y + 0.003, z * 0.948]), 0.004, { len: 90, seg: 6 }); k.box(mat.mahog, HX * 2, 0.05, 0.045, 0, TY - 0.015, -0.005, { r: 0.015 });
    k.lathe(mat.mahog, [[0, 0.87], [0.26, 0.86], [0.2, 0.8], [0.1, 0.72], [0.075, 0.55], [0.12, 0.38], [0.135, 0.28], [0.085, 0.18], [0.28, 0.07], [0.32, 0.03], [0.32, 0], [0, 0]], 0, 0.01, 0.3, { seg: 36 }); k.torus(mat.brass, 0.088, 0.009, 0, 0.2, 0.3, { rx: Math.PI / 2 });
    /* the dish it lands in */
    k.cyl(mat.feltGreen, 0.078, 0.078, 0.008, DISH[0], TY + 0.005, DISH[2], { seg: 48 }); k.torus(mat.brass, 0.082, 0.0062, DISH[0], TY + 0.009, DISH[2], { rx: Math.PI / 2, seg: 56 }); k.torus(mat.brass, 0.092, 0.0022, DISH[0], TY + 0.002, DISH[2], { rx: Math.PI / 2, seg: 56 });
    /* his sign on the wall behind */
    const arch = new THREE.Shape(); arch.moveTo(-0.36, -0.18); arch.lineTo(-0.36, 0); arch.absarc(0, 0, 0.36, Math.PI, 0, true); arch.lineTo(0.36, -0.18); arch.closePath(); const front = new THREE.ShapeGeometry(arch, 32), q = front.attributes.position; for (let i = 0; i < q.count; i++) front.attributes.uv.setXY(i, q.getX(i) / 0.72 + 0.5, (q.getY(i) + 0.18) / 0.54);
    k.at(0, 2.2, BAY.back - BAY.coin[1] + 0.02, 0, () => { k.add(marquee(), front, 0, 0, 0.012, { s: 1.12 }); k.torus(mat.brass, 0.41, 0.017, 0, 0, 0.018, { arc: Math.PI, seg: 60 }); for (const s of [-1, 1]) k.box(mat.brass, 0.034, 0.21, 0.034, s * 0.41, -0.1, 0.018, { r: 0.008 }); k.box(mat.brass, 0.86, 0.034, 0.036, 0, -0.2, 0.018, { r: 0.008 }); });
    blob(k, 0, 0.3, 1.8, 1.4); k.build(g);
  }
  enter() { this.controls.open(); this.dealer.emote({ smile: 1.2, brow: 1 }); if (this.phase === 'ready') this.dealer.say(pick(['Heads or tails, my friend?', 'Something to decide? Let the coin do it.', 'Call it whenever you like.'])); }
  leave() { this.controls.close(); }
  ui() { return { custom: true, leave: this.phase === 'ready', rows: [], buttons: [] }; }
  flip() {
    if (this.phase !== 'ready' || !this.controls.available()) return; let draw;
    try { draw = flipCoins(this.controls.settings); } catch { this.controls.error('No flip recorded. Check that browser randomness is available and try again.'); return; }
    this.draw = draw; this.phase = 'flipping'; this.controls.busy(); this.ctx.refresh(); this.perform(draw.last);
  }
  /** Pick it up, send it up, cover it, and let you wait half a breath. */
  async perform(side) {
    const d = this.dealer, c = this.coin; await this.idler.stop();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { await clock.wait(0.3); this.lay(side); return this.done(side); }
    d.look = this.w(DISH); d.act({ R: [{ t: 0.24, p: [DISH[0] - 0.03, TY + 0.03, DISH[2]], r: [0.5, 0.3, 0], h: 'pinch' }, { t: 0.56, p: FLICK, r: [0.1, 0.4, 1.3], h: 'snap' }], L: [{ t: 0.45, p: [0.27, TY + 0.05, 0.26], at: 'palm', r: [0.1, 0.3, 0.05], h: 'relax' }], body: [[0.24, 0.06], [0.56, 0]] }, [[0.23, () => { load(d, c, 0.22); audio.chip(0.5); }]]); await clock.wait(0.58);
    d.act({ R: [{ t: 0.11, p: [FLICK[0], FLICK[1] - 0.04, FLICK[2]], h: 'snap' }, { t: 0.2, p: [FLICK[0], FLICK[1] + 0.05, FLICK[2]], h: 'spread' }, { t: 0.62, p: [-0.12, TY + 0.2, 0.32], r: [0.25, 0.2, 0.1], at: 'palm', h: 'flat' }, { t: 0.93, p: [DISH[0], TY + 0.17, DISH[2]], r: [0.05, 0, 0], at: 'palm', h: 'flat' }, { t: 1.02, p: [DISH[0], TY + 0.038, DISH[2] - 0.01], r: [0.02, 0, 0], at: 'palm', h: 'flat', stop: true }, { t: 1.5, p: [DISH[0], TY + 0.036, DISH[2] - 0.01], at: 'palm' }], body: [[0.11, 0.03, 0, 0, -0.01], [0.24, -0.04, 0, 0, 0.012], [1.02, 0.07]] });
    await clock.wait(0.16); d.drop(c); audio.bell(1); d.sp.squash.v += 3; d.emote({ brow: 1.4, open: 0.25 }, 0.8); d.look = this.w([0, 1.62, 0.32]); clock.wait(0.5).then(() => (d.look = this.w(DISH)));
    await toss(c, DISH, 0.5, 0.85, 12, side); this.side = side; audio.coin(); audio.knock(); d.look = null; d.emote({ brow: 1.5, smile: 0.9 }, 0.6); await clock.wait(0.34);
    const s = side ? 1 : -1, H = side ? 'L' : 'R'; d.act({ R: [{ t: 0.14, p: [DISH[0], TY + 0.075, DISH[2] - 0.02], r: [-0.15, 0, 0.1], at: 'palm', h: 'flat' }, { t: 0.36, p: [-0.2, TY + 0.09, 0.27], r: [0.1, 0.3, 0.3], at: 'palm', h: 'relax' }] }); await clock.wait(0.16); this.done(side);
    await clock.wait(0.2); if (this.phase === 'ready' && this.draw) d.act({ [H]: [{ t: 0.3, p: [s * 0.3, TY + 0.12, 0.3], r: [0, 0.1, 1.9], at: 'palm', h: 'cup' }, { t: 1, p: [s * 0.32, TY + 0.115, 0.32], r: [0.05, 0, 2.05], at: 'palm', h: 'cup' }, { t: 1.5, p: [s * 0.25, TY + 0.03, 0.33], r: [0.1, 0.34, 0.05], at: 'palm', h: 'relax' }], body: [[0.3, 0.04, s * 0.08, 0], [1.4, 0]] });
  }
  lay(side) { this.side = side; this.coin.position.set(...DISH); this.coin.quaternion.setFromAxisAngle(X, side * Math.PI); }
  done(side) {
    const d = this.dealer; d.look = null; d.emote({ smile: 1.3, brow: 1 }, 1.6); this.phase = 'ready'; 
    this.controls.reveal(this.draw); d.say(this.draw.count > 1 ? `${this.draw.heads} heads, ${this.draw.tails} tails.` : side ? pick(['Tails.', 'Tails it is.', 'The moon. Tails.']) : pick(['Heads.', 'Heads it is.', 'The magpie. Heads.'])); this.ctx.refresh();
  }
  update(dt, viewer, near) {
    this.dealer.update(dt, viewer); this.idler.update(dt, this.phase === 'ready' && !this.dealer.busy, viewer, near);
    const c = this.coin.position, h = Math.max(0, c.y - REST); this.shade.position.x = c.x; this.shade.position.z = c.z; this.shade.material.opacity = Math.max(0.1, 1 - h * 3.5);
  }
}
