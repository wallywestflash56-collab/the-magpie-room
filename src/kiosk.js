/* The cashier's window. Lucille lends money, but only after some begging: one to six asks, a different refusal each time. */
import * as THREE from 'three';
import { Kit } from './kit.js';
import { mat } from './materials.js';
import { CASHIER_WINDOW } from './room.js';
import { buildCashierBooth } from './cashierBooth.js';
import * as T from './textures.js';
import { Character, CAST } from './character.js';
import { CHIP, chipMesh, hop } from './props.js';
import { Idler, yawn, groove, wave } from './idles.js';
import { audio } from './audio.js';
import { clock, ease, lerp, pick, Spring, TAU } from './util.js';
import { asksNeeded } from './logic.js';

const { sill: TY, top: TOP } = CASHIER_WINDOW;
const CZ = 0.17, FZ = 0.36, OPEN = 0.77; // counter centre, tray, half width of blind channel
const STAMP = [-0.3, TY + 0.006, 0.1], SIGN = [0.32, TY, 0.27], BELL = [-0.35, TY, 0.28], UNDER = [0, TY - 0.14, -0.02];
const LOAN = 500, BROKE = 5; // broke: not even the smallest chip left
const ASKS = [['Ask for money', 'Could you lend me $500?'], ['Ask again', 'Please. Just this once.'], ['Say pretty please', 'Pretty please. My luck is about to turn.'], ['Beg', 'I’m begging you, Lucille.'], ['Beg harder', 'I’ll sweep the floor. I’ll polish every chip.'], ['Get on your knees', 'I’m on my knees. Look at me. My knees.']];
const DROP = [1.64, 1.62, 1.57, 1.47, 1.36, 1.24]; // how low you have sunk, ask by ask

/* ---------- small props ---------- */
let noteMat, slipMat, paidMat;
const note = () => { noteMat ??= [mat.paper, mat.paper, ...[0, 1].map(() => new THREE.MeshStandardMaterial({ roughness: 0.85, map: T.panel(384, 176, (c, w, h) => { c.fillStyle = '#c9d2a4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2f5a3e'; c.lineWidth = 7; c.strokeRect(10, 10, w - 20, h - 20); c.lineWidth = 2; for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(w / 2, h / 2, 60 + i * 11, 34 + i * 4, 0, 0, TAU); c.stroke(); } c.fillStyle = '#e6e6c4'; c.beginPath(); c.ellipse(w / 2, h / 2, 58, 58, 0, 0, TAU); c.fill(); T.magpie(c, w / 2, h / 2, 42, { body: '#23452f', belly: '#e6e6c4', tail: '#3c7a54', beak: '#23452f' }); c.fillStyle = '#23452f'; c.font = '44px Limelight'; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const x of [58, w - 58]) for (const y of [42, h - 40]) c.fillText('100', x, y); }) })), mat.paper, mat.paper]; const m = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.0009, 0.068), noteMat); m.castShadow = m.receiveShadow = true; return m; };
const slip = () => {
  const draw = (paid) => new THREE.MeshStandardMaterial({ roughness: 0.9, map: T.panel(320, 224, (c, w, h) => { c.fillStyle = '#f2e7cb'; c.fillRect(0, 0, w, h); c.strokeStyle = '#24160f'; c.lineWidth = 4; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = '#24160f'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '58px Limelight'; c.fillText('I.O.U.', w / 2, 62); c.fillRect(40, 118, w - 80, 3); c.fillRect(40, 156, w - 80, 3); c.fillRect(40, 194, w - 130, 3); if (paid) { c.translate(w / 2, 132); c.rotate(-0.2); c.strokeStyle = c.fillStyle = '#b01d25'; c.lineWidth = 8; c.strokeRect(-112, -44, 224, 88); c.font = '62px Limelight'; c.fillText(paid, 0, 4, 200); } }) });
  slipMat ??= { blank: draw(), OWED: draw('OWED'), PAID: draw('PAID') }; const m = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.0012, 0.092), slipMat.blank); m.castShadow = m.receiveShadow = true; m.mark = (s) => (m.material = slipMat[s]); return m;
};
const file = () => { const g = new THREE.Group(), k = new Kit(); k.box(mat.chrome, 0.011, 0.002, 0.1, 0, 0, 0.055, { r: 0.0008 }); k.box(mat.cream, 0.012, 0.005, 0.045, 0, 0, -0.012, { r: 0.002 }); k.build(g); return g; };
/** Both hands play one list of mirrored keys. */
const both = (f) => ({ R: f(1), L: f(-1) });
const REST = { p: [-0.13, TY + 0.034, 0.12], at: 'palm', r: [0.1, 0.75, 0.05], h: 'relax' }, restL = (t) => ({ ...REST, t, p: [0.13, TY + 0.034, 0.12] }), restR = (t) => ({ ...REST, t });
/** Shake the head: the eyes swing first and the head follows. */
const no = async (io, st, d, n = 2, y = 1.45) => { for (let i = 0; i < n; i++) { d.look = st.w([-0.85, y, 1]); await io.wait(0.19); d.look = st.w([0.85, y, 1]); await io.wait(0.19); } d.look = null; };

/* ---------- things she does on her own ---------- */
const nails = (io, st, d, n) => { // left hand up like a mirror, right hand filing
  const f = io.prop(file()), H = [0.075, 1.36, 0.02], F = (i) => [0.03 + (i % 2 ? 0.024 : -0.024), 1.385, 0.045]; f.position.set(-0.05, TY - 0.1, 0); f.visible = false; const R = [{ t: 0.3, p: [-0.08, TY - 0.08, 0], r: [0.5, 0.4, 0], h: 'pinch' }, { t: 0.72, p: F(0), r: [-0.35, 0.75, 0.2], h: 'pinch' }]; for (let i = 1; i < n * 2; i++) R.push({ t: 0.72 + i * 0.13, p: F(i), r: [-0.35, 0.75, 0.2], h: 'pinch' });
  d.look = st.w([0.05, 1.38, 0.05]); d.emote({ lids: 0.62, brow: 0.7, smile: 0.35 }, 1 + n * 0.26); io.act({ R, L: [{ t: 0.55, p: H, r: [-0.75, 0.55, 0.9], h: 'spread', at: 'tips' }, { t: 0.7 + n * 0.26, p: H, h: 'spread', at: 'tips' }], body: [[0.6, -0.04, 0.12, 0.05], [0.7 + n * 0.26, -0.04, 0.12, 0.05]] }, [[0.31, () => { f.visible = true; d.hold(f, 'R', { p: [0, 0.004, 0.015], r: [0, 0.35, 0], blend: 0 }); }]]);
  for (let i = 0; i < n; i++) clock.wait(0.8 + i * 0.26).then(() => io.snd(() => audio.noise(0.09, 4200, { gain: 0.06, to: 5600, attack: 0.03 }))); return 0.72 + n * 0.26;
};
const lucille = () => [yawn, groove, wave,
  { name: 'nails', fn: async (io, st, d) => { await io.wait(nails(io, st, d, 8)); io.act({ L: [{ t: 0.25, p: [0.05, 1.5, 0.0], r: [-0.6, 0.7, 0.9], h: 'spread', at: 'tips' }, { t: 1, p: [0.12, 1.42, 0.12], r: [-1.1, 0.1, 0], h: 'spread', at: 'tips' }] }); await io.wait(0.25); d.emote({ open: 0.4, smile: 0.1, lids: 0.6 }, 0.5); io.snd(() => audio.noise(0.4, 2400, { gain: 0.05, attack: 0.1 })); await io.wait(0.6); d.emote({ smile: 1.2, brow: 1 }, 0.9); d.look = st.w([0.12, 1.45, 0.15]); await io.wait(0.7); } },
  /* a week's worth of paperwork */
  { name: 'stamps', fn: async (io, st, d) => {
    const ps = [0, 1, 2].map((i) => { const s = io.prop(slip()); s.position.set(0.12, TY + 0.001 + i * 0.0014, 0.02); s.rotation.y = (i - 1) * 0.1; return s; }); io.undo.push(() => st.stampHome()); for (let i = 2; i >= 0; i--) { d.look = st.w([0, TY, CZ]); io.act({ L: [{ t: 0.2, p: [0.12, TY + 0.02, 0.03], r: [0.4, 0.5, 0], h: 'flat', stop: true }, { t: 0.45, p: [0.03, TY + 0.02, CZ], h: 'flat' }, { t: 0.65, p: [0.14, TY + 0.05, CZ], h: 'relax' }] }); io.snd(() => audio.slide()); await io.wait(0.2); ps[i].rotation.y = 0; clock.tween(0.25, (k) => { if (!io.dead) ps[i].position.set(lerp(0.12, 0, k), TY + 0.001 + (2 - i) * 0.0014, lerp(0.02, CZ, k)); }); await st.stamp(io, ps[i], pick(['OWED', 'PAID']), i === 2, i === 0); }
    d.look = null; d.emote({ smile: 1.1, brow: 0.8 }, 0.9); io.act({ L: [{ t: 0.25, p: [0.05, TY + 0.02, CZ], r: [0.4, 0.4, 0], h: 'flat', stop: true }, { t: 0.7, p: [0.1, TY - 0.12, -0.02], h: 'flat' }] }); await io.wait(0.26); io.snd(() => audio.slide()); await clock.tween(0.42, (k) => ps.forEach((s) => { if (!io.dead) { s.position.z = lerp(CZ, -0.03, k); s.position.y -= k > 0.75 ? 0.02 : 0; } }));
  } },
  /* thumbing through a wad of notes, just to hear it */
  { name: 'riffle', fn: async (io, st, d) => {
    const w = io.prop(st.wad(12)), H = [0.05, 1.27, 0.08]; w.visible = false; d.look = st.w(H); io.act({ L: [{ t: 0.3, p: [0.1, TY - 0.1, 0], r: [0.4, 0.4, 0], h: 'hold' }, { t: 0.75, p: H, r: [-0.35, 0.9, 1.0], h: 'hold' }], R: [{ t: 0.8, p: [-0.03, 1.33, 0.09], r: [0.3, 0.7, 0.2], h: 'pinch' }] }, [[0.31, () => { w.visible = true; d.hold(w, 'L', { p: [0, 0.01, 0], r: [0, 0.3, 0], blend: 0 }); }]]); await io.wait(0.85);
    for (let r = 0; r < 2; r++) { const k = []; for (let i = 0; i < 9; i++) k.push({ t: 0.09 + i * 0.09, p: [-0.03 + (i % 2 ? 0.012 : 0), 1.33 - (i % 2 ? 0.028 : 0), 0.09], h: 'pinch' }); io.act({ R: k }); for (let i = 0; i < 9; i++) { io.snd(() => audio.noise(0.03, 3600, { gain: 0.13 })); await io.wait(0.09); } await io.wait(0.15); }
    d.look = null; d.emote({ smile: 1.4, lids: 0.7, brow: 1 }, 1); d.tilt = 0.1; io.act({ L: [{ t: 0.3, p: [0.06, 1.44, 0.0], r: [-0.45, 0.9, 1.0], h: 'hold' }, { t: 0.7, p: [0.06, 1.44, 0.0], h: 'hold' }, { t: 1.15, p: [0.1, TY - 0.12, 0], r: [0.4, 0.4, 0], h: 'hold' }], R: [restR(0.5)] }); await io.wait(1.16);
  } },
];

/* ---------- the refusals ---------- */
const REFUSE = [
  { name: 'wag', say: ['No, no, no.', 'Not a chance, sugar.'], fn: async (io, st, d) => {
    const k = [{ t: 0.32, p: [-0.21, 1.5, 0.12], r: [-1.3, 0, 0], h: 'point', at: 'palm' }]; for (let i = 0; i < 6; i++) k.push({ t: 0.5 + i * 0.17, p: [-0.21 + (i % 2 ? 0.045 : -0.045), 1.5, 0.12], r: [-1.3, 0, i % 2 ? -0.42 : 0.42], h: 'point', at: 'palm' }); io.act({ R: [...k, restR(2.1)], L: [{ t: 0.4, p: [0.23, 1.03, -0.24], r: [0.2, 2.1, 0.5], h: 'relax', at: 'palm' }, { t: 1.6, p: [0.23, 1.03, -0.24], at: 'palm' }, restL(2.1)], body: [[0.4, 0.05, -0.12, -0.06], [1.5, 0.05, -0.12, -0.06], [2, 0]] }); d.emote({ smile: 0.1, lids: 0.45, brow: 0.9 }, 1.7); await io.wait(0.4); for (let i = 0; i < 3; i++) clock.wait(i * 0.34).then(() => io.snd(() => audio.tick(0.5))); await no(io, st, d, 2, 1.55); await io.wait(0.9);
  } },
  { name: 'nailsNo', say: ['Hm? Were you saying something?', 'I am with a customer. Me.'], late: 1.9, fn: async (io, st, d) => {
    await io.wait(nails(io, st, d, 6)); d.look = null; d.emote({ lids: 0.55, brow: 1.4, smile: 0.2 }, 0.9); await io.wait(1.0); d.look = st.w([0.05, 1.38, 0.05]); io.act({ L: [{ t: 0.2, p: [0.05, 1.5, 0], r: [-0.6, 0.7, 0.9], h: 'spread', at: 'tips' }, { t: 0.7, p: [0.05, 1.5, 0], h: 'spread', at: 'tips' }, restL(1.25)], R: [{ t: 0.4, p: [-0.09, TY - 0.1, 0], r: [0.5, 0.4, 0], h: 'pinch' }, restR(1.1)] }); await io.wait(0.2); d.emote({ open: 0.4, smile: 0.1, lids: 0.6 }, 0.45); io.snd(() => audio.noise(0.4, 2400, { gain: 0.06, attack: 0.1 })); await io.wait(1.0);
  } },
  { name: 'sulk', say: ['Hmph.', 'I can’t hear you.'], fn: async (io, st, d) => {
    io.act({ ...both((s) => [{ t: 0.4, p: [s * 0.135, s > 0 ? 1.265 : 1.225, s > 0 ? -0.06 : -0.09], r: [0, 1.45, 1.25], h: 'relax', at: 'palm' }, { t: 2.7, p: [s * 0.135, s > 0 ? 1.27 : 1.23, s > 0 ? -0.06 : -0.09], at: 'palm' }, s > 0 ? restR(3.2) : restL(3.2)]), body: [[0.45, -0.1, -0.3, 0.05, 0.01], [2.6, -0.1, -0.3, 0.05, 0.01], [3.1, 0]] }); d.emote({ lids: 0.95, brow: 1.5, smile: -0.5 }, 1.5); d.look = st.w([-2.4, 2.0, 0.2]); io.snd(() => audio.noise(0.2, 900, { gain: 0.12, to: 500, attack: 0.05 })); await io.wait(1.5); d.emote({ lids: 0.45, brow: 0.6, smile: -0.2 }, 0.6); d.look = st.w([-0.4, 1.5, 1.2]); await io.wait(0.55); d.emote({ lids: 0.95, brow: 1.5, smile: -0.5 }, 0.8); d.look = st.w([-2.4, 2.0, 0.2]); await io.wait(1.1);
  } },
  { name: 'sign', say: ['Can you read, dear?', 'It is a very clear little sign.'], fn: async (io, st, d) => {
    const x = SIGN[0] - 0.01, z = SIGN[2] - 0.03, y = TY + 0.225; d.look = st.w([SIGN[0], TY + 0.12, SIGN[2]]); const k = [{ t: 0.38, p: [x, y + 0.06, z], r: [0.75, -0.25, 0], h: 'point', at: 'tips' }]; for (let i = 0; i < 3; i++) k.push({ t: 0.52 + i * 0.26, p: [x, y, z], h: 'point', at: 'tips' }, { t: 0.65 + i * 0.26, p: [x, y + 0.05, z], h: 'point', at: 'tips' }); io.act({ L: [...k, { t: 1.7, p: [x, y + 0.04, z], h: 'point', at: 'tips' }, restL(2.3)], body: [[0.4, 0.08, 0.1, -0.05], [1.7, 0.08, 0.1, -0.05], [2.3, 0]] }); d.emote({ smile: 0.2, brow: 1.2, lids: 0.35 }, 2); await io.wait(0.52);
    for (let i = 0; i < 3; i++) { io.snd(() => audio.tick(0.9)); st.signSpring.v = 2.4; await io.wait(0.26); } d.look = null; d.tilt = 0.13; await io.wait(1.1);
  } },
  { name: 'ledger', say: ['Let me see… no. You’re not in the book.', 'It says here: absolutely not.'], late: 1.75, fn: async (io, st, d) => {
    const { g, lid } = st.book(io), z = CZ - 0.01; d.look = st.w([0, TY, 0]); io.act(both((s) => [{ t: 0.32, p: [s * -0.1, TY - 0.12, 0], r: [0.3, 0.2, 0], h: 'hold' }, { t: 0.72, p: [s * -0.1, TY + 0.035, z], r: [0.3, 0.2, 0], h: 'hold' }, { t: 0.8, p: [s * -0.1, TY + 0.035, z], h: 'hold' }])); await io.wait(0.32); g.visible = true; await clock.tween(0.4, (k) => g.position.set(0, lerp(TY - 0.13, TY + 0.001, k), lerp(-0.02, z, k)), ease.outBack); if (io.dead) return; io.snd(() => audio.knock());
    io.act({ L: [{ t: 0.12, p: [0.05, TY + 0.06, z + 0.02], r: [0.4, 0.3, 0], h: 'pinch' }, { t: 0.42, p: [0.17, TY + 0.06, z + 0.02], r: [0.3, 0.1, 0], h: 'flat' }], R: [{ t: 0.55, p: [-0.09, TY + 0.055, z - 0.08], r: [0.55, 0.15, 0], h: 'point', at: 'tips' }, { t: 0.95, p: [-0.06, TY + 0.055, z - 0.02], h: 'point', at: 'tips' }, { t: 1.0, p: [-0.1, TY + 0.055, z], h: 'point', at: 'tips' }, { t: 1.5, p: [-0.06, TY + 0.055, z + 0.06], h: 'point', at: 'tips' }] }); g.position.x = 0; clock.tween(0.36, (k) => { if (!io.dead) { lid.rotation.z = -Math.PI * k; g.position.x = -0.06 * k; } }); io.snd(() => audio.card()); await io.wait(0.55); d.look = st.w([-0.06, TY, z]); d.emote({ lids: 0.4, brow: 0.8, smile: 0.1 }, 1.2); await io.wait(0.95); d.emote({ lids: 0.4, brow: 1.3, smile: -0.3 }, 1.4); await no(io, st, d, 2);
    io.act({ L: [{ t: 0.16, p: [0.13, TY + 0.03, z], r: [0.2, 0.3, 0.4], h: 'flat' }, { t: 0.34, p: [0.02, TY + 0.12, z], r: [0.2, 0.3, -0.5], h: 'flat' }, { t: 0.46, p: [-0.03, TY + 0.065, z], r: [0.15, 0.2, 0], h: 'flat', stop: true }], R: [restR(0.4)], body: [[0.3, -0.05], [0.46, 0.12, 0, 0, -0.02], [0.9, 0]] }); await io.wait(0.18); await clock.tween(0.26, (k) => { if (!io.dead) lid.rotation.z = -Math.PI * (1 - k); }, ease.in); if (io.dead) return; io.snd(() => { audio.stamp(); audio.noise(0.2, 700, { gain: 0.2 }); }); for (let i = 0; i < 7; i++) st.ctx.fx.puff(st.w([-0.06 + (i - 3) * 0.045, TY + 0.03, z + 0.13]), { color: '#cdb893', size: 0.035, rise: 0.05, life: 1, op: 0.22, drift: 0.06 }); await io.wait(0.35);
    io.act({ L: [{ t: 0.4, p: [0.02, TY - 0.13, 0], r: [0.3, 0.2, 0], h: 'hold' }, restL(0.9)] }); await clock.tween(0.42, (k) => { if (!io.dead) g.position.set(-0.06, lerp(TY, TY - 0.16, k), lerp(z, -0.04, k)); }); await io.wait(0.3);
  } },
  { name: 'laugh', say: ['Ha! Five hundred!', 'Oh, you are precious.'], fn: async (io, st, d) => {
    d.emote({ open: 0.95, smile: 1.7, lids: 0.75, brow: 1.4 }, 2.2); d.tilt = 0.1; const B = [[0.3, -0.24]], K = [{ t: 0.3, p: [0.16, TY + 0.2, 0.12], r: [0.05, 0.2, 0], h: 'flat', at: 'palm' }]; for (let i = 0; i < 7; i++) B.push([0.45 + i * 0.22, i % 2 ? -0.2 : 0.02, 0, i % 2 ? 0.05 : -0.05, i % 2 ? 0.012 : -0.02]); for (let i = 0; i < 3; i++) K.push({ t: 0.67 + i * 0.44, p: [0.16, TY + 0.036, 0.12], h: 'flat', at: 'palm' }, { t: 0.89 + i * 0.44, p: [0.16, TY + 0.17, 0.12], h: 'flat', at: 'palm' }); io.act({ R: [{ t: 0.4, p: [-0.04, 1.29, -0.09], r: [-0.3, 1.1, 1.2], h: 'spread', at: 'palm' }, { t: 1.9, p: [-0.04, 1.29, -0.09], at: 'palm' }, { t: 2.35, p: [-0.06, 1.655, -0.13], r: [-0.8, 0.9, 0.5], h: 'point', at: 'tips' }, { t: 2.65, p: [-0.09, 1.65, -0.13], h: 'point', at: 'tips' }, restR(3.3)], L: [...K, restL(2.4)], body: [...B, [2.3, 0.04], [3.1, 0]] });
    for (let i = 0; i < 6; i++) clock.wait(0.2 + i * 0.22).then(() => io.snd(() => audio.talk('ha', 1.5 - i * 0.06))); for (let i = 0; i < 3; i++) clock.wait(0.67 + i * 0.44).then(() => io.snd(() => { audio.knock(); st.signSpring.v = 1; })); await io.wait(2.25); d.emote({ smile: 1.2, lids: 0.6, brow: 1 }, 0.9); await io.wait(1.1);
  } },
  /* she counts it out right under your nose, and then she takes it all back */
  { name: 'tease', say: ['One hundred, two hundred, three… lovely.'], late: 0.75, fn: async (io, st, d) => {
    const w = io.prop(st.wad(5)), N = 5, ns = Array.from({ length: N }, () => { const n = io.prop(note()); n.visible = false; return n; }), X = (i) => -0.15 + i * 0.075, Z = 0.235, H = [0.13, TY + 0.13, 0.08]; w.visible = false; d.look = st.w([0, TY, 0.1]);
    io.act({ L: [{ t: 0.3, p: [0.1, TY - 0.1, 0], r: [0.3, 0.4, 0], h: 'hold' }, { t: 0.65, p: H, r: [0.1, 0.8, 0.5], h: 'hold' }] }, [[0.31, () => { w.visible = true; d.hold(w, 'L', { p: [0, 0.01, 0], r: [0, 0.4, 0], blend: 0 }); }]]); await io.wait(0.7); d.emote({ smile: 1.1, brow: 1.1, lids: 0.3 }, 3);
    for (let i = 0; i < N; i++) { const n = ns[i]; d.look = st.w([X(i), TY, Z]); io.act({ R: [{ t: 0.13, p: [H[0] - 0.05, H[1] + 0.025, H[2] + 0.01], r: [0.4, 0.8, 0], h: 'pinch' }, { t: 0.31, p: [X(i), TY + 0.035, Z - 0.03], r: [0.5, 0.15, 0], h: 'pinch' }, { t: 0.42, p: [X(i) + 0.05, TY + 0.1, 0.16], r: [0.45, 0.5, 0], h: 'pinch' }] }); await io.wait(0.13); n.position.set(H[0] - 0.05, H[1] + 0.02, H[2]); n.rotation.set(0, 0.6, 0.3); n.visible = true; clock.tween(0.19, (k) => { if (!io.dead) { n.position.set(lerp(H[0] - 0.05, X(i), k), lerp(H[1] + 0.02, TY + 0.001 + i * 0.001, k), lerp(H[2], Z, k)); n.rotation.set(0, lerp(0.6, 0.12 - i * 0.06, k), 0.3 * (1 - k)); } }); await io.wait(0.18); io.snd(() => audio.card()); if (i === N - 2) d.drop(w), (w.visible = false); await io.wait(0.13); }
    d.look = null; d.emote({ smile: 1.5, brow: 1.5 }, 0.8); io.act({ L: [restL(0.4)] }); await io.wait(0.75); d.emote({ smile: 0.6, lids: 0.6, brow: 0.6 }, 1.6); d.say('And back it goes.'); d.look = st.w([0, TY, Z]); io.act({ R: [{ t: 0.22, p: [X(N - 1) + 0.09, TY + 0.03, Z - 0.02], r: [0.3, -0.5, 0], h: 'flat', stop: true }, { t: 0.7, p: [X(0) + 0.02, TY + 0.03, Z - 0.02], r: [0.3, -0.3, 0], h: 'cup' }, { t: 1.15, p: [-0.1, TY - 0.13, -0.02], r: [0.5, 0.2, 0], h: 'hold' }, restR(1.7)], body: [[0.25, 0.08, 0.1, -0.05], [0.7, 0.08, -0.1, 0.05], [1.3, 0]] }); await io.wait(0.24); io.snd(() => audio.slide()); ns.forEach((n, i) => { const x0 = n.position.x; clock.tween(0.44, (_, u) => { if (!io.dead) n.position.x = Math.min(x0, lerp(X(N - 1) + 0.03, X(0) - 0.03, u)); }, ease.linear); }); await io.wait(0.47); ns.forEach((n) => d.hold(n, 'R', { blend: 0 })); await io.wait(0.44); ns.forEach((n) => { d.drop(n); n.visible = false; }); d.look = null; await io.wait(0.3);
  } },
  /* down comes the blind; then two fingers lift it to see whether you have gone */
  { name: 'blind', say: ['We’re closed.'], fn: async (io, st, d) => {
    io.undo.push(() => st.setBlind(0)); const Z = FZ - 0.075; d.emote({ lids: 0.5, brow: 0.5, smile: 0 }, 1); d.look = st.w([0, 1.95, FZ]); io.act({ R: [{ t: 0.4, p: [0, TOP - 0.05, Z], r: [-0.5, 0, 0], h: 'grip', at: 'grip' }, { t: 0.5, p: [0, TOP - 0.05, Z], at: 'grip' }, { t: 0.88, p: [0, TY + 0.05, Z], r: [0.35, 0, 0], h: 'grip', at: 'grip' }, restR(1.4)], body: [[0.4, -0.02], [0.88, 0.14], [1.4, 0]] }); await io.wait(0.5); io.snd(() => audio.blind(false)); await clock.tween(0.36, (k) => st.setBlind(k), ease.sine); st.signSpring.v = 1.2; await io.wait(1.1);
    d.look = null; io.act({ R: [restR(0.35), restR(1.95), restR(2.5)], L: [{ t: 0.35, p: [0.12, TY + 0.03, Z - 0.02], r: [-0.2, 0, 0], h: 'point', at: 'tips' }, { t: 0.7, p: [0.12, TY + 0.3, Z - 0.02], r: [-0.5, 0, 0], h: 'point', at: 'tips' }, { t: 1.7, p: [0.12, TY + 0.31, Z - 0.02], at: 'tips' }, { t: 1.95, p: [0.12, TY + 0.55, Z - 0.05], h: 'spread', at: 'tips' }, restL(2.5)], body: [[0.35, 0.3, 0, 0.1, -0.12], [0.7, 0.32, 0, 0.16, -0.21], [1.7, 0.32, 0, 0.16, -0.21], [2.3, 0]] }); d.emote({ lids: 0.25, brow: 1.4, smile: -0.1 }, 1.7); d.tilt = 0.32; await io.wait(0.36); await clock.tween(0.32, (k) => st.setBlind(1 - 0.32 * k)); await io.wait(0.25); d.say('Still there?'); await io.wait(0.75); d.tilt = undefined; await io.wait(0.12); io.snd(() => audio.blind(true)); await clock.tween(0.24, (k) => st.setBlind(0.68 * (1 - k)), ease.in); await io.wait(0.65);
  } },
];

export class Kiosk {
  constructor(ctx, scene, x, z, ry) {
    this.ctx = ctx; this.name = 'Cashier'; this.prompt = 'Talk to the cashier'; const g = (this.group = new THREE.Group()); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); g.updateMatrixWorld(true);
    this.seat = { p: [0, DROP[0], 1.54], look: [0, 1.426, -0.1] }; this.spot = this.w([0, 0, 1.3]); this.focus = this.w([0, 1.2, 0.3]); this.fov = 54; this.half = 0.56; this.phase = 'idle'; this.asked = 0; this.need = asksNeeded(); this.bag = [];
    // Keep the stamp impulse stable even when hidden stations tick at 120 ms.
    const omega = Math.sqrt(420);
    this.signSpring = new Spring(0, omega / TAU, 9 / (2 * omega)); this.note = ''; this.build(g);
    const d = this.dealer = new Character(g, { ...CAST.lucille, garter: null, idle: (t) => this.idle(t) });
    d.root.position.set(0, 0, -0.31);
    d.ledge = { y: TY, z: 0.265 };
    d.onSay = (s, n) => { ctx.caption('Lucille', s, n); audio.talk(s, 1.28); };
    this.idler = new Idler(this, lucille());
    // Follow the sleeve's own rings as she leans across the desk. A rigid
    // torus at the elbow would sink through the fabric at this camera angle.
    const band = new THREE.MeshStandardMaterial({ color: CAST.lucille.garter, roughness: .58 });
    this.contacts = [d.R,d.L].map(arm => {
      const { geo, mesh, rings, segs, radii } = arm.limb;
      const i = Math.round(.28 * rings), step = segs * 6;
      radii[i] += .0025; radii[i+1] += .0025;
      mesh.material = [mesh.material,band];
      geo.addGroup(0,i*step,0);
      geo.addGroup(i*step,step,1);
      geo.addGroup((i+1)*step,(rings-i-1)*step,0);
      const shade = new THREE.Mesh(new THREE.PlaneGeometry(.168,.285), mat.shadow.clone());
      shade.rotation.order='YXZ'; shade.rotation.x=-Math.PI/2;
      g.add(shade);
      return { hand:arm.hand.obj, shade, dir:new THREE.Vector3() };
    });
  }
  w(p) { return this.group.localToWorld(new THREE.Vector3(...p)); }
  idle(t) { // Idle targets use character-local depth. Rest both gloves on the pad.
    const y = Math.sin(t * 1.4) * 0.002, q = Math.max(0, Math.sin(t * 0.7)) ** 2 * (0.5 + 0.5 * Math.sin(t * 9)) * 0.22; return { R: { p: [-0.104, TY + 0.032 + y, 0.423], at: 'palm', r: [0.15, 0.84, 0.07], h: [0.2, 0.22 - q, 0.26, 0.3, 0.6, 0.2] }, L: { p: [0.11, TY + 0.029 + y, 0.406], at: 'palm', r: [0.13, 0.82, 0.06], h: [0.18,0.24,0.31,0.26,0.55,0.23] }, body: [0.07, 0, 0, 0, 0] };
  }

  /* ---------- the booth ---------- */
  build(g) {
    this.register = buildCashierBooth(g, { bell: BELL, stamp: STAMP, sign: SIGN });
    /* things that move */
    this.signObj = new THREE.Group(); this.signObj.position.set(...SIGN); g.add(this.signObj); { const q = new Kit(); q.box(mat.brass, 0.204, 0.131, 0.012, 0, 0.115, 0, { r: 0.006 }); q.box(mat.brass, 0.15, 0.012, 0.07, 0, 0.006, 0); q.cyl(mat.brass, 0.007, 0.007, 0.05, 0, 0.03, 0); q.build(this.signObj); const f = new THREE.Mesh(new THREE.PlaneGeometry(0.193, 0.119), new THREE.MeshStandardMaterial({ roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, map: T.panel(420, 264, (c, w, h) => { c.fillStyle = '#f0e2c4'; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = '#8e1f22'; c.lineWidth = 8; c.strokeRect(12, 12, w - 24, h - 24); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 91px "Barlow Condensed"'; c.fillText('NO CREDIT', w / 2, 105, w - 46); c.fillRect(64,160,292,4); c.fillStyle = '#24160f'; c.font = '700 51px "Barlow Condensed"'; c.fillText('DO NOT ASK', w / 2, 207); }) })); f.position.set(0, 0.115, 0.0075); this.signObj.add(f); }
    this.stampObj = new THREE.Group(); { const q = new Kit(); q.box(mat.brass, 0.062, 0.014, 0.042, 0, 0.007, 0, { r: 0.004 }); q.cyl(mat.brass, 0.008, 0.012, 0.02, 0, 0.022, 0); q.lathe(mat.mahog, [[0, 0], [0.013, 0.002], [0.015, 0.018], [0.0085, 0.036], [0.017, 0.058], [0.013, 0.074], [0, 0.079]], 0, 0.028, 0, { seg: 20 }); q.build(this.stampObj); } g.add(this.stampObj); this.stampHome();
    this.button = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.007, 0.014, 20), mat.brass); this.button.position.set(BELL[0], TY + 0.056, BELL[2]); g.add(this.button);
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.09, 12).translate(0, 0.045, 0), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(...BELL); g.add(hit); hit.userData.pick = { on: () => this.phase === 'idle', fn: () => this.ring(), tip: 'Ring the bell' }; this.pickables = [hit];
    /* roller blind: the cloth unrolls, so the lettering arrives bottom first */
    const L = TOP - TY - 0.012; this.blind = new THREE.Mesh(new THREE.PlaneGeometry(OPEN * 2 + 0.04, 1), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9, map: T.panel(1280, 836, (c, w, h) => { c.fillStyle = '#b99b62'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 5) { c.fillStyle = `rgba(70,45,15,${0.04 + (y % 15 ? 0 : 0.06)})`; c.fillRect(0, y, w, 2); } c.strokeStyle = '#6d161b'; c.lineWidth = 9; c.strokeRect(38, 38, w - 76, h - 76); c.lineWidth = 3; c.strokeRect(56, 56, w - 112, h - 112); c.fillStyle = '#6d161b'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '172px Limelight'; c.fillText('CLOSED', w / 2, h * 0.36, w - 160); T.magpie(c, w / 2 + 18, h * 0.596, 103, { body: '#6d161b', belly: '#b99b62', tail: '#8d3a30', beak: '#6d161b' }); c.font = '600 60px "Barlow Condensed"'; c.fillText('FOR PEOPLE WITH NO MONEY', w / 2, h * 0.83, w - 150); }) })); this.blind.castShadow = this.blind.receiveShadow = true; this.blind.position.set(0, TOP, FZ - 0.012); g.add(this.blind); this.hem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, OPEN * 2 + 0.05, 12).rotateZ(Math.PI / 2), mat.brass); this.hem.position.set(0, 0, FZ - 0.012); g.add(this.hem);
    this.setBlind = (u) => { const p = this.blind.geometry.attributes.position, v = this.blind.geometry.attributes.uv, d = Math.max(0.001, u * L); p.setY(0, 0); p.setY(1, 0); p.setY(2, -d); p.setY(3, -d); v.setY(0, u); v.setY(1, u); v.setY(2, 0); v.setY(3, 0); p.needsUpdate = v.needsUpdate = true; this.blind.geometry.computeBoundingSphere(); this.blind.visible = this.hem.visible = u > 0.004; this.hem.position.y = TOP - d; }; this.setBlind(0);
  }
  stampHome() { this.dealer?.drop(this.stampObj); this.stampObj.position.set(STAMP[0], TY + 0.0145, STAMP[2]); this.stampObj.rotation.set(0, 0.1, 0); }
  wad(n) { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const m = note(); m.position.set((i % 3 - 1) * 0.002, i * 0.0013, ((i * 2) % 3 - 1) * 0.002); m.rotation.y = Math.PI / 2 + (i % 4 - 1.5) * 0.02; g.add(m); } return g; }
  book(io) { const g = io.prop(new THREE.Group()), lid = new THREE.Group(), k = new Kit(), q = new Kit(); g.visible = false; k.box(mat.leather, 0.19, 0.008, 0.25, 0, 0.004, 0, { r: 0.003 }); k.box(mat.paper, 0.176, 0.022, 0.234, 0.002, 0.019, 0, { r: 0.003 }); for (let i = 0; i < 9; i++) k.box(mat.steel, 0.14, 0.0006, 0.0014, 0, 0.0304, -0.09 + i * 0.022, { r: 0 }); q.box(mat.leather, 0.19, 0.008, 0.25, -0.095, 0.004, 0, { r: 0.003 }); q.box(mat.brass, 0.09, 0.002, 0.03, -0.095, 0.009, 0, { r: 0.0008 }); k.build(g); q.build(lid); lid.position.set(0.095, 0.03, 0); g.add(lid); return { g, lid }; }
  /** Fetch the stamp, bring it down on a slip, and put it back. */
  async stamp(io, s, word, first = true, last = true) {
    const d = this.dealer, S = this.stampObj, up = 0.062, x = s.position.x + 0.012, z = s.position.z + 0.004, K = first ? [{ t: 0.28, p: [STAMP[0], TY + up + 0.012, STAMP[2]], r: [0.75, 0.1, 0], h: 'grip', at: 'pinch' }] : [], t = first ? 0.28 : 0; K.push({ t: t + 0.27, p: [x - 0.02, TY + up + 0.17, z - 0.04], r: [0.45, 0.1, 0], at: 'pinch' }, { t: t + 0.4, p: [x, TY + up + 0.004, z], r: [0.75, 0.1, 0], at: 'pinch', stop: true }, { t: t + 0.5, p: [x, TY + up + 0.004, z], at: 'pinch' }, { t: t + 0.66, p: [x - 0.04, TY + up + 0.08, z - 0.01], at: 'pinch' }); if (last) K.push({ t: t + 0.95, p: [STAMP[0], TY + up + 0.012, STAMP[2]], r: [0.75, 0.1, 0], h: 'grip', at: 'pinch' }, restR(t + 1.35));
    io.act({ R: K, body: [[t + 0.27, -0.02], [t + 0.4, 0.09, 0, 0, -0.018], [t + 0.8, 0]] }, first ? [[0.28, () => d.hold(S, 'R', { p: [0, -up, 0], r: [-0.75, 0, 0], blend: 0.05 })]] : []); await io.wait(t + 0.4); s.mark(word); io.snd(() => audio.stamp()); this.signSpring.v = 1.1; await io.wait(0.28); if (last) { await io.wait(0.3); this.stampHome(); }
  }

  /* ---------- the player's side ---------- */
  say(a, dur) { this.dealer.say(pick([].concat(a)), dur); }
  enter() { this.sink(0); this.dealer.emote({ smile: 0.9, brow: 1 }); const b = this.ctx.bank; this.say(b.debt ? (b.amount >= b.debt ? ['I believe you have something of mine.'] : ['Oh. You again.', 'Did you bring my money?']) : b.amount < BROKE ? ['Let me guess. You’re broke.', 'I know that face. That is an empty-pocket face.'] : ['Cashier. What do you want?', 'Yes, sugar?']); }
  leave() {}
  /** The more you beg, the lower you get. */
  sink(n) { this.ctx.view(n ? { p: [0, DROP[Math.min(n, 5)], 1.54 - n * 0.03], look: [0, 1.426 + n * 0.015, -0.1] } : null); }
  /** Your own open hand, held out over the counter. */
  plead(n) { const k = [{ t: 0.35, p: [-0.1, TY + 0.1, 0.6], r: [-0.15, -0.1, 2.9], h: 'cup', at: 'palm' }]; for (let i = 0; i < Math.min(n, 4) * 2; i++) k.push({ t: 0.5 + i * 0.13, p: [-0.1, TY + 0.1 + (i % 2 ? 0 : 0.035), 0.6], at: 'palm' }); const e = k.at(-1).t; k.push({ t: e + 0.35, p: [-0.1, TY + 0.1, 0.6], at: 'palm' }, { t: e + 0.8, hide: true }); this.ctx.hands.act(this, k); }
  async busy(note, fn) { if (this.phase !== 'idle') return; this.phase = 'busy'; this.note = note; this.ctx.refresh(); await this.idler.stop(); this.dealer.look = null; this.dealer.tilt = undefined; try { await fn(); } finally { this.dealer.look = null; this.dealer.tilt = undefined; this.phase = 'idle'; this.ctx.refresh(); } }
  async ring() { return this.busy('', async () => { this.ctx.hands.act(this, [{ t: 0.3, p: [BELL[0], TY + 0.12, BELL[2] + 0.02], r: [0.7, 0, 0], h: 'point', at: 'tips' }, { t: 0.4, p: [BELL[0], TY + 0.066, BELL[2]], at: 'tips' }, { t: 0.55, p: [BELL[0], TY + 0.14, BELL[2] + 0.04], at: 'tips' }, { t: 0.95, hide: true }]); this.dealer.look = this.w(BELL); await clock.wait(0.4); audio.bell(1); this.button.position.y -= 0.007; await clock.wait(0.1); this.button.position.y += 0.007; await clock.wait(0.3); this.dealer.look = null; this.dealer.emote({ lids: 0.55, brow: 1.2, smile: -0.1 }, 1.6); this.say(['I’m right here.', 'Ring it again. I dare you.', 'That bell is for customers.']); await clock.wait(1); }); }
  async ask() {
    const b = this.ctx.bank, n = Math.min(this.asked, 5); return this.busy('She’s thinking about it · hold Space to hurry', async () => {
      if (b.amount >= BROKE) { this.ctx.caption('You', b.debt ? 'Could you lend me a little more?' : ASKS[0][1], 1.4); this.plead(0); await clock.wait(1.2); return this.idler.start({ name: 'have', solid: true, fn: (io) => this.have(io) }); }
      this.asked++; this.ctx.refresh(); this.sink(n); this.ctx.caption('You', ASKS[n][1], 1.8); this.plead(n); await clock.wait(1.35 + n * 0.12); if (this.asked >= this.need) return this.idler.start({ name: 'lend', solid: true, fn: (io) => this.lend(io) });
      if (!this.bag.length) this.bag = REFUSE.map((m) => m).sort(() => Math.random() - 0.5); const m = this.bag.pop(); this.last = m.name; clock.wait(m.late ?? 0.2).then(() => this.say(m.say)); await this.idler.start({ ...m, solid: true });
    });
  }
  /** She only lends to the broke, and there are still chips in your hand. */
  async have(io) { const d = this.dealer; io.act({ R: [{ t: 0.35, p: [-0.05, 1.3, 0.3], r: [-0.05, 0.05, 0], h: 'point', at: 'tips' }, { t: 0.55, p: [-0.05, 1.27, 0.33], at: 'tips' }, { t: 0.75, p: [-0.05, 1.31, 0.3], at: 'tips' }, { t: 1.6, p: [-0.05, 1.3, 0.3], at: 'tips' }, restR(2.2)], body: [[0.4, 0.12], [1.6, 0.12], [2.2, 0]] }); d.emote({ lids: 0.4, brow: 1.2, smile: 0.1 }, 1.9); const b = this.ctx.bank, has = `$${b.amount.toLocaleString('en-US')}`; this.say(b.debt ? `You still have ${has} in your pocket. Lose that first.` : pick([`You have ${has} in your pocket. Come back when you’re broke.`, `Broke people get loans. You have ${has}.`])); await io.wait(2.2); }
  /** A sigh, a look over both shoulders, an I.O.U., a stamp, and five black chips across the counter. */
  async lend(io) {
    const d = this.dealer, n = this.asked, s = io.prop(slip()), st = new THREE.Group(), R = [0.0, TY, CZ]; s.visible = st.visible = false; io.prop(st); for (let i = 0; i < 5; i++) { const c = chipMesh(100); c.position.y = CHIP.h * (i + 0.5); st.add(c); }
    d.emote({ lids: 0.75, brow: 1.4, smile: -0.2, open: 0.25 }, 1); io.act({ ...both((q) => [{ t: 0.4, p: [q * -0.17, TY + 0.034, 0.13], r: [0.1, 0.3, 0], h: 'flat', at: 'palm' }, { t: 1.1, p: [q * -0.17, TY + 0.034, 0.13], at: 'palm' }]), body: [[0.35, -0.1, 0, 0, 0.02], [0.95, 0.12, 0, 0, -0.035], [1.5, 0.05]] }); io.snd(() => { audio.noise(0.35, 900, { gain: 0.07, to: 1500, attack: 0.2 }); audio.noise(0.7, 1300, { gain: 0.09, to: 500, attack: 0.1, when: 0.45 }); }); await io.wait(0.65); this.say(n >= 6 ? ['Get up, get up! People are looking. Here.'] : n >= 4 ? ['Oh, for heaven’s sake. Stop that. Here.'] : n >= 2 ? ['Fine. Fine! But you never got it from me.'] : ['You have an honest face. Don’t get used to it.']); await io.wait(0.5);
    for (const x of [-1.6, 1.6]) { d.look = this.w([x, 1.6, 0.6]); d.emote({ lids: 0.45, brow: 0.8, smile: 0 }, 0.5); await io.wait(0.42); } d.look = this.w(R);
    io.act({ L: [{ t: 0.28, p: [0.12, TY - 0.12, 0], r: [0.4, 0.4, 0], h: 'pinch' }, { t: 0.62, p: [0.075, TY + 0.03, CZ], r: [0.4, 0.4, 0], h: 'pinch' }, { t: 0.85, p: [0.12, TY + 0.02, CZ - 0.02], r: [0.2, 0.6, 0], h: 'flat' }, { t: 1.9, p: [0.12, TY + 0.02, CZ - 0.02], h: 'flat' }, restL(2.4)] }); await io.wait(0.28); s.visible = true; clock.tween(0.34, (k) => s.position.set(lerp(0.06, 0, k), lerp(TY - 0.12, TY + 0.0015, k), lerp(0, CZ, k))); await io.wait(0.36); io.snd(() => audio.card()); await this.stamp(io, s, 'OWED'); await io.wait(0.12);
    /* the money comes up from under the counter, and she does not quite let go of it */
    d.look = this.w([UNDER[0], TY, 0.05]); io.act({ R: [{ t: 0.3, p: [-0.06, TY - 0.12, 0], r: [0.5, 0.2, 0], h: 'hold' }, { t: 0.72, p: [0, TY + 0.06, CZ + 0.02], r: [0.55, 0.05, 0], h: 'hold', stop: true }, { t: 0.95, p: [0, TY + 0.052, CZ + 0.02], h: 'hold' }, { t: 1.35, p: [0, TY + 0.055, FZ + 0.01], r: [0.4, 0, 0], h: 'hold', stop: true }, { t: 2.45, p: [0, TY + 0.055, FZ + 0.01], h: 'hold' }, { t: 2.65, p: [0, TY + 0.14, FZ - 0.05], h: 'spread' }, restR(3.2)], body: [[0.72, 0.06], [1.35, 0.16], [2.4, 0.2], [3.1, 0]] });
    await io.wait(0.31); st.visible = true; st.position.set(-0.06, TY - 0.15, 0); await clock.tween(0.4, (k) => st.position.set(lerp(-0.06, 0, k), lerp(TY - 0.15, TY + 0.003, k) + Math.sin(k * Math.PI) * 0.03, lerp(0, CZ + 0.02, k))); io.snd(() => audio.chip()); await io.wait(0.24); d.look = this.w([0, TY, FZ]); io.snd(() => audio.slide()); await clock.tween(0.4, (k) => { st.position.z = lerp(CZ + 0.02, FZ + 0.01, k); s.position.z = lerp(CZ, 0.12, k); }); this.sink(0); d.look = null;
    this.ctx.hands.act(this, [{ t: 0.35, p: [0.01, TY + 0.055, FZ + 0.06], r: [0.55, 0, 0], h: 'cup' }, { t: 1.12, p: [0.01, TY + 0.055, FZ + 0.06], h: 'cup' }, { t: 1.6, hide: true }]); d.emote({ lids: 0.55, brow: -0.5, smile: 0.1 }, 1.1); await io.wait(0.3); this.say(['Every last cent, darling.', 'I want it back. All of it.', 'It goes in the book, and I never lose the book.'], 1.6); await io.wait(0.82); d.emote({ smile: 1.2, brow: 1, lids: 0.3 }, 1.3); io.snd(() => { audio.chip(); audio.coin(0.08); }); const p0 = st.position.clone(); await clock.tween(0.36, (k) => { st.position.set(p0.x - 0.12 * k, p0.y - 0.02 * k + Math.sin(k * Math.PI) * 0.05, lerp(p0.z, 1.15, k)); }, ease.sine); st.visible = false;
    this.ctx.bank.borrow(LOAN); this.register.display(LOAN); audio.win(false); this.asked = 0; this.need = asksNeeded(); io.act({ L: [{ t: 0.25, p: [0.05, TY + 0.02, 0.12], r: [0.4, 0.5, 0], h: 'flat', stop: true }, { t: 0.65, p: [0.09, TY - 0.13, -0.02], h: 'flat' }, restL(1.15)] }); await io.wait(0.26); await clock.tween(0.36, (k) => s.position.set(0.03 * k, k > 0.7 ? TY - 0.1 * (k - 0.7) * 3 : TY + 0.0015, lerp(0.12, -0.03, k))); s.visible = false; await io.wait(0.4);
  }
  /** Money back: she checks a chip with her teeth, stamps the slip, and is suddenly very fond of you. */
  async pay() {
    const b = this.ctx.bank, amt = Math.min(b.debt, b.amount); if (amt <= 0) return; return this.busy('Settling up · hold Space to hurry', () => this.idler.start({ name: 'pay', solid: true, fn: async (io) => {
      const d = this.dealer, st = io.prop(new THREE.Group()), s = io.prop(slip()), all = amt === b.debt, N = Math.min(6, Math.max(1, Math.round(amt / 100))), cs = Array.from({ length: N }, (_, i) => { const c = chipMesh(100); c.position.y = CHIP.h * (i + 0.5); st.add(c); return c; }); s.visible = false; s.mark('OWED'); st.position.set(-0.12, TY - 0.06, 1.1);
      this.ctx.hands.act(this, [{ t: 0.4, p: [0, TY + 0.06, FZ + 0.07], r: [0.5, 0, 0], h: 'cup' }, { t: 0.55, p: [0, TY + 0.1, FZ + 0.1], h: 'spread' }, { t: 1, hide: true }]); d.emote({ smile: 1, brow: 1.5, lids: 0 }, 1.2); d.look = this.w([0, TY, FZ]); await clock.tween(0.42, (k) => st.position.set(-0.12 * (1 - k), lerp(TY - 0.06, TY + 0.004, k) + Math.sin(k * Math.PI) * 0.07, lerp(1.1, FZ, k)), ease.sine); io.snd(() => audio.chip()); b.repay(amt); this.register.display(amt); await io.wait(0.15);
      io.act({ R: [{ t: 0.35, p: [0, TY + 0.06, FZ - 0.03], r: [0.5, 0, 0], h: 'hold' }, { t: 0.8, p: [-0.05, TY + 0.055, 0.12], r: [0.5, 0.2, 0], h: 'hold' }, { t: 0.95, p: [-0.05, TY + 0.06, 0.12], h: 'pinch' }, { t: 1.4, p: [-0.075, 1.6, -0.06], r: [-0.6, 0.7, 0.5], h: 'pinch' }, { t: 1.75, p: [-0.07, 1.61, -0.06], h: 'pinch' }, { t: 2.0, p: [-0.016, 1.575, -0.155], r: [-0.5, 1.0, 0.5], h: 'pinch' }, { t: 2.2, p: [-0.016, 1.575, -0.155], h: 'pinch' }, { t: 2.7, p: [-0.06, TY - 0.12, 0], r: [0.5, 0.2, 0], h: 'hold' }], body: [[0.35, 0.14], [0.8, 0.03], [2.0, 0.03], [2.6, 0]] }); await io.wait(0.36); io.snd(() => audio.slide()); await clock.tween(0.44, (k) => st.position.set(-0.05 * k, TY + 0.003, lerp(FZ, 0.12, k))); await io.wait(0.14);
      const c = cs.at(-1), top = c.getWorldPosition(new THREE.Vector3()); this.group.worldToLocal(top); io.prop(c); c.position.copy(top); d.hold(c, 'R', { p: [0, 0, 0.012], r: [0, 0, 1.2], blend: 0.15 }); io.snd(() => audio.chip(0.5)); await io.wait(0.45); d.look = this.w([-0.08, 1.62, -0.02]); d.emote({ lids: 0.6, brow: 0.2, smile: 0.1 }, 0.5); await io.wait(0.55); d.look = null; d.emote({ open: 0.5, lids: 0.5, brow: 0.8 }, 0.3); await io.wait(0.12); io.snd(() => audio.tick(1)); await io.wait(0.2); d.emote({ smile: 1.5, brow: 1.4 }, 1.4); this.say(all ? ['Paid in full. I never doubted you.', 'Well, well. An honest player.'] : [`That’s a start. $${b.debt.toLocaleString('en-US')} to go.`]); await io.wait(0.45); d.drop(c); c.visible = false;
      io.act({ L: [{ t: 0.28, p: [0.12, TY - 0.12, 0], r: [0.4, 0.4, 0], h: 'pinch' }, { t: 0.62, p: [0.075, TY + 0.03, CZ + 0.05], r: [0.4, 0.4, 0], h: 'pinch' }, { t: 0.85, p: [0.13, TY + 0.02, CZ + 0.02], h: 'flat' }, { t: 1.8, p: [0.13, TY + 0.02, CZ + 0.02], h: 'flat' }, restL(2.3)] }); await clock.tween(0.28, (k) => { st.position.set(-0.05, k > 0.6 ? TY - (k - 0.6) * 0.3 : TY + 0.003, lerp(0.12, -0.05, k)); }); st.visible = false; s.visible = true; clock.tween(0.34, (k) => s.position.set(lerp(0.06, 0, k), lerp(TY - 0.12, TY + 0.0015, k), lerp(0, CZ + 0.05, k))); await io.wait(0.36); d.look = this.w([0, TY, CZ]);
      if (all) { await this.stamp(io, s, 'PAID'); d.look = null; audio.win(false); this.ctx.fx.burst(this.w([0, TY + 0.15, CZ + 0.05]), 16); d.emote({ smile: 1.6, brow: 1.4 }, 1.6); d.sp.squash.v += 5; await io.wait(0.5); } else { io.snd(() => audio.tick(0.6)); d.look = null; io.act({ R: [restR(0.6)] }); await io.wait(0.7); }
      io.act({ L: [{ t: 0.25, p: [0.05, TY + 0.02, CZ + 0.04], r: [0.4, 0.5, 0], h: 'flat', stop: true }, { t: 0.65, p: [0.09, TY - 0.13, -0.02], h: 'flat' }, restL(1.15)] }); await io.wait(0.26); await clock.tween(0.36, (k) => s.position.set(0.03 * k, k > 0.7 ? TY - 0.1 * (k - 0.7) * 3 : TY + 0.0015, lerp(CZ + 0.05, -0.03, k))); s.visible = false; await io.wait(0.3);
    } }));
  }
  ui() {
    const b = this.ctx.bank, rows = []; if (b.debt) rows.push(['You owe', `$${b.debt.toLocaleString('en-US')}`]); if (this.asked) rows.push(['Times asked', this.asked]);
    if (this.phase !== 'idle') return { rows, buttons: [], note: this.note }; const buttons = [[b.debt && b.amount >= BROKE ? 'Ask for more' : ASKS[Math.min(this.asked, 5)][0], 'Space', () => this.ask(), true, 1]]; if (b.debt) buttons.push([`Pay back $${Math.min(b.debt, Math.max(0, b.amount)).toLocaleString('en-US')}`, 'B', () => this.pay(), b.amount > 0]);
    return { rows, buttons, hint: b.amount >= BROKE ? 'She only lends when you’re broke.' : b.debt ? '' : this.asked ? 'She’s wavering. Keep at it.' : `She lends $${LOAN} at a time, when she feels like it.`, leave: true };
  }
  update(dt, viewer, near) {
    this.dealer.update(dt, viewer); this.idler.update(dt, this.phase === 'idle' && !this.dealer.busy, viewer, near);
    // Local contact shadows fade as the gloves lift or leave the pad.
    for (const { hand, shade, dir } of this.contacts) {
      dir.set(0,0,1).applyQuaternion(hand.quaternion);
      const p = shade.position.copy(hand.position).add(this.dealer.root.position).addScaledVector(dir,.078);
      const weight = Math.min(1,(.155 - Math.abs(p.y - TY)) * 9,(.442-Math.abs(p.x))*12,(p.z+.035)*12,(.442-p.z)*12);
      shade.visible = weight > .01;
      shade.material.opacity = .67*Math.max(0,weight);
      p.y = TY+.00055;
      shade.rotation.y = Math.atan2(dir.x,dir.z);
    }
    this.register.update(dt);
    this.signObj.rotation.x = this.signSpring.step(dt);
  }
}
