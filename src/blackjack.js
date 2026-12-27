import * as THREE from 'three';
import { Kit } from './kit.js';
import { mat, blob } from './materials.js';
import * as T from './textures.js';
import { Character, CAST } from './character.js';
import { Card, CARD, CHIP, chipMesh, hop, stackPos } from './props.js';
import { Idler, marguerite } from './idles.js';
import { audio } from './audio.js';
import { clock, ease, lerp, pick, TAU } from './util.js';
import * as L from './logic.js';

const TY = 0.95, HX = 0.98, HZ = 0.92;
const CZ = 0.455, BZ = 0.612, DZ = 0.225; // player cards, bet circle, dealer cards
const MOUTH = [0.4, TY + 0.034, 0.215], HAND = [0.1, TY + 0.04, 0.27];
const TRAY = [0, TY + 0.03, 0.07], DISCARD = [-0.5, TY + 0.01, 0.2];

export class Blackjack {
  constructor(ctx, scene, x, z, ry) {
    this.ctx = ctx; this.name = 'Blackjack'; this.prompt = 'Sit down at blackjack'; const g = (this.group = new THREE.Group()); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); g.updateMatrixWorld(true);
    this.seat = { p: [0, 1.62, 1.36], look: [0, 1.15, 0.1] }; this.spot = this.w([0, 0, 1.35]); this.focus = this.w([0, 1, 0.5]); this.fov = 60; this.half = 0.72; this.tall = { p: [0, 1.8, 1.24], look: [0, 1.1, 0.14] };
    this.buildTable(g);
    const d = (this.dealer = new Character(g, { ...CAST.marguerite, idle: (t, c) => this.idle(t, c) })); d.root.position.set(0, 0, -0.3); d.ledge = { y: TY, z: 0.27 }; d.onSay = (s, n) => { ctx.caption('Marguerite', s, n); audio.talk(s, 1.45); };
    this.bet = 0; this.last = 25; this.stake = []; this.hands = []; this.house = []; this.phase = 'bet'; this.shoe = []; this.active = 0; this.idler = new Idler(this, marguerite(TY)); this.discards = 0;
  }
  w(p) { return this.group.localToWorld(new THREE.Vector3(...p)); }
  idle(t, c) {
    const tap = this.phase === 'play' && clock.time - (c?.lastAct ?? 0) > 3.2 ? 1 : 0, q = t * 7.5, b = (o) => 0.1 + tap * 0.32 * Math.max(0, Math.sin(q - o)), y = Math.sin(t * 1.55) * 0.002;
    return { R: { p: [-0.29, TY + 0.03 + y, 0.37], at: 'palm', r: [0.1, 0.38, 0.05], h: [b(0), b(0.75), b(1.5), 0.1, 0.3, 0.35] }, L: { p: [0.29, TY + 0.03 + y, 0.37], at: 'palm', r: [0.1, 0.42, 0.05], h: [0.1, 0.12, 0.16, 0.1, 0.3, 0.3] }, body: [0.02, 0, 0, 0, 0] };
  }
  buildTable(g) {
    const k = new Kit(), arc = (rx, rz, n = 56) => { const s = new THREE.Shape(); s.moveTo(-rx, 0); for (let i = 1; i <= n; i++) { const a = Math.PI - (i / n) * Math.PI; s.lineTo(Math.cos(a) * rx, -Math.sin(a) * rz); } s.closePath(); return s; };
    const top = new THREE.ShapeGeometry(arc(HX - 0.03, HZ - 0.03), 1).rotateX(-Math.PI / 2), uv = top.attributes.uv, p = top.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + 1) / 2, 1 - p.getZ(i));
    const map = T.felt(2048, 1024, '#17583f', (c) => {
      const m = 1024; c.fillStyle = c.strokeStyle = '#e6c989'; c.globalAlpha = 0.5;
      T.arcText(c, 'BLACKJACK PAYS 3 TO 2', m, -330, 740 + 0, Math.PI / 2, 66, 'Limelight', -1);
      c.globalAlpha = 0.4; T.arcText(c, 'DEALER STANDS ON ALL SEVENTEENS', m, -330, 664, Math.PI / 2, 27, 'Barlow Condensed', -1); c.globalAlpha = 1;
      c.lineWidth = 5; c.beginPath(); c.arc(m, BZ * 1024, 66, 0, TAU); c.stroke(); c.lineWidth = 2; c.beginPath(); c.arc(m, BZ * 1024, 56, 0, TAU); c.stroke();
      c.lineWidth = 4; c.beginPath(); c.ellipse(m, 0, 900, 838, 0, 0, Math.PI); c.stroke(); c.lineWidth = 1.5; c.beginPath(); c.ellipse(m, 0, 884, 822, 0, 0, Math.PI); c.stroke();
      for (const s of [-1, 1]) T.magpie(c, m + s * 690, 440, 52 * 1, { body: '#e6c989', belly: '#17583f', tail: '#e6c989', beak: '#e6c989' });
    });
    k.add(new THREE.MeshStandardMaterial({ map, roughness: 0.97, envMapIntensity: 0.15 }), top, 0, TY, 0);
    const slab = new THREE.ExtrudeGeometry(arc(HX, HZ), { depth: 0.09, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2); k.add(mat.mahog, slab, 0, TY - 0.094, 0);
    const rail = []; for (let i = 0; i <= 40; i++) { const a = Math.PI - (i / 40) * Math.PI; rail.push([Math.cos(a) * HX, TY + 0.005, Math.sin(a) * HZ]); }
    k.tube(mat.leather, rail, 0.047, { len: 90, seg: 14 }); for (const s of [-1, 1]) k.ball(mat.brass, 0.049, s * HX, TY + 0.005, 0); k.tube(mat.brass, rail.map(([x, y, z]) => [x * 0.95, y + 0.004, z * 0.95]), 0.0045, { len: 90, seg: 6 });
    k.box(mat.mahog, HX * 2, 0.05, 0.05, 0, TY - 0.015, -0.005, { r: 0.015 });
    k.lathe(mat.mahog, [[0, 0.87], [0.3, 0.86], [0.24, 0.8], [0.13, 0.72], [0.1, 0.55], [0.15, 0.36], [0.17, 0.26], [0.12, 0.17], [0.36, 0.07], [0.4, 0.03], [0.4, 0], [0, 0]], 0, 0.01, 0.42, { seg: 36 }); k.torus(mat.brass, 0.33, 0.012, 0, 0.23, 0.42, { rx: Math.PI / 2 });
    /* dealer's chip tray */
    k.box(mat.mahog, 0.42, 0.018, 0.105, 0, TY + 0.006, 0.075); k.box(mat.brass, 0.425, 0.024, 0.006, 0, TY + 0.012, 0.13); k.box(mat.brass, 0.425, 0.024, 0.006, 0, TY + 0.012, 0.021);
    [500, 100, 100, 25, 25, 5, 5].forEach((d, i) => { for (let j = 0; j < 12; j++) { const m = chipMesh(d); m.rotation.set(Math.PI / 2, 0, Math.random() * 6, 'YXZ'); m.position.set(-0.168 + i * 0.056, TY + 0.027, 0.034 + j * CHIP.h * 1.02); m.castShadow = false; g.add(m); m.matrixAutoUpdate = false; m.updateMatrix(); } });
    /* shoe and discard tray */
    k.at(0.5, TY, 0.135, -0.86, () => { k.box(mat.black, 0.115, 0.012, 0.2, 0, 0.007, 0); for (const s of [-1, 1]) k.box(mat.mahog, 0.012, 0.095, 0.2, s * 0.056, 0.05, 0); k.box(mat.mahog, 0.115, 0.1, 0.012, 0, 0.052, -0.1); k.box(mat.mahog, 0.11, 0.075, 0.012, 0, 0.064, 0.088, { rx: -0.5 }); k.box(mat.brass, 0.124, 0.006, 0.2, 0, 0.1, -0.004); k.box(mat.cream, 0.095, 0.06, 0.12, 0, 0.044, -0.025, { r: 0.002 }); });
    k.box(mat.black, 0.118, 0.008, 0.16, DISCARD[0], TY + 0.005, DISCARD[2]); for (const s of [-1, 1]) k.box(mat.pane, 0.004, 0.08, 0.16, DISCARD[0] + s * 0.057, TY + 0.045, DISCARD[2]);
    blob(k, 0, 0.42, 2.3, 1.8); k.build(g);
    this.pile = new THREE.Mesh(new THREE.BoxGeometry(CARD.w, 1, CARD.h).translate(0, 0.5, 0), mat.cream); this.pile.position.set(DISCARD[0], TY + 0.009, DISCARD[2]); this.pile.visible = false; g.add(this.pile); this.topCard = new Card(g, { r: 1, suit: 0 }); this.topCard.obj.visible = false;
    /* clickable chip rack on the player's side */
    this.rack = [5, 25, 100, 500].map((d, i) => { const r = new THREE.Group(); r.position.set(0.33 + i * 0.059, TY, 0.665 - i * 0.034); g.add(r); for (let j = 0; j < 7 - i; j++) { const c = chipMesh(d); c.position.y = CHIP.h * (j + 0.5); c.position.x = (Math.random() - 0.5) * 0.002; r.add(c); } const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.08, 10).translate(0, 0.035, 0), new THREE.MeshBasicMaterial({ visible: false })); r.add(hit); hit.userData.pick = { fn: () => this.addBet(d), hover: r, tip: `Bet $${d}`, on: () => this.phase === 'bet' }; r.userData.home = TY; return r; });
    this.pickables = this.rack.map((r) => r.children.at(-1));
  }
  /* ---------- betting ---------- */
  async addBet(d) {
    if (this.phase !== 'bet') return; if (this.ctx.bank.amount < d) return this.ctx.toast('Not enough in your bankroll');
    this.ctx.bank.add(-d); this.bet += d; const c = chipMesh(d), r = this.rack[[5, 25, 100, 500].indexOf(d)]; c.position.copy(r.position); c.position.y += 0.05; this.group.add(c); this.stake.push(c); this.ctx.refresh(); await hop(c, stackPos(0, TY, BZ, this.stake.length - 1), { h: 0.11, tumble: 1 });
  }
  clear() { if (this.phase !== 'bet' || !this.bet) return; this.ctx.bank.add(this.bet); this.bet = 0; for (const c of this.stake) this.toRack(c); this.stake = []; this.ctx.refresh(); }
  toRack(c, delay = 0) { const i = Math.max(0, [5, 25, 100, 500].indexOf(c.userData.d)), r = this.rack[i].position; return hop(c, [r.x, r.y + 0.05, r.z], { delay, h: 0.09 }).then(() => c.removeFromParent()); }
  chips(amount, x, z, z0) { return L.toChips(amount).map((d, i) => { const c = chipMesh(d); c.position.set(...stackPos(x, TY, z, i)); if (z0) c.position.set(...z0); this.group.add(c); return c; }); }
  enter() { this.dealer.emote({ smile: 1, brow: 1 }); this.dealer.say(pick(['Good evening. Care for a hand?', 'Welcome. Chips on the circle, please.', 'Have a seat. The cards are friendly tonight.'])); if (!this.shoe.length) this.busyShuffle = this.shuffle(); }

  /* ---------- dealer choreography ---------- */
  /** Card spring: a ribbon of cards leaps between the dealer's hands, twice, then drops into the shoe. */
  async shuffle() {
    this.phase = 'shuffle'; this.ctx.refresh(); await this.idler.stop(); this.shoe = L.newShoe(); const d = this.dealer, N = 26, y = 1.27, z = 0.2, a = [0.155, y, z], b = [-0.155, y, z];
    const deck = Array.from({ length: N }, () => { const c = new Card(this.group, { r: 1, suit: 0 }); c.obj.position.set(DISCARD[0], TY + 0.05, DISCARD[2]); return c; });
    deck.forEach((c, i) => (c.obj.position.y = TY + 0.012 + i * 0.0014));
    this.pile.visible = this.topCard.obj.visible = false; this.discards = 0;
    d.look = this.w([0, y, z]); const palmUp = [-0.15, 0.25, 1.95];
    await d.act({ R: [{ t: 0.34, p: [DISCARD[0], TY + 0.06, DISCARD[2]], r: [0.5, -0.4, 0], h: 'hold', at: 'grip' }] });
    deck.forEach((c, i) => d.hold(c.obj, 'R', { p: [0, 0.012 - i * 0.0012, 0.0], r: [-0.5, 0, Math.PI], at: 'grip', blend: 0.12 }));
    await d.act({ R: [{ t: 0.42, p: b, r: palmUp, h: 'cup', at: 'palm' }], L: [{ t: 0.42, p: a, r: palmUp, h: 'cup', at: 'palm' }], body: [[0.42, -0.06]] });
    const spring = async (from, to, hgt) => {
      audio.whoosh(); const s = from[0] > 0 ? -1 : 1; const sweep = 0.055;
      d.act({ [from[0] > 0 ? 'L' : 'R']: [{ t: 0.3, p: [from[0] - s * 0.05, from[1] + sweep, z] , at: 'palm' }, { t: 0.75, p: from, at: 'palm' }], [from[0] > 0 ? 'R' : 'L']: [{ t: 0.35, p: [to[0] + s * 0.03, to[1] - 0.03, z], at: 'palm' }, { t: 0.8, p: to, at: 'palm' }], body: [[0.35, -0.08, 0, s * 0.07], [0.8, -0.05, 0, 0]] });
      await Promise.all(deck.map(async (c, i) => {
        await clock.wait(i * 0.017); d.drop(c.obj); const p0 = c.obj.position.clone(), q0 = c.obj.quaternion.clone(), e = new THREE.Vector3(to[0], to[1] + 0.022 + i * 0.0011, to[2] + 0.0), q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s * Math.PI, Math.PI));
        if (i % 5 === 0) audio.card();
        await clock.tween(0.34, (k, r) => { c.obj.position.lerpVectors(p0, e, k); c.obj.position.y += Math.sin(Math.PI * r) * hgt; c.obj.quaternion.slerpQuaternions(q0, q1, k); c.obj.rotateZ(Math.sin(Math.PI * r) * 0.8 * s); c.setBend(Math.sin(Math.PI * r) * 1.3); }, ease.sine);
      }));
      const side = to[0] > 0 ? 'L' : 'R'; deck.forEach((c) => d.hold(c.obj, side, { blend: 0 }));
    };
    await spring(b, a, 0.13); await spring(a, b, 0.2); await spring(b, a, 0.13);
    d.look = null; d.emote({ smile: 1.1, brow: 1.2 });
    await d.act({ L: [{ t: 0.3, p: [0.42, TY + 0.2, 0.1], r: [0.2, -0.3, 0.6], at: 'palm' }, { t: 0.5, p: [0.47, TY + 0.12, 0.13], r: [0.3, -0.3, 0.2], at: 'palm' }] }); audio.knock(); for (const c of deck) { d.drop(c.obj); c.dispose(); }
    this.phase = 'bet'; this.ctx.refresh(); this.say(['The cards are ready. Place your bet.']);
  }
  say(a) { this.dealer.say(pick(a)); }
  /** Left hand draws from the shoe, right hand takes the card mid-table and flicks it out. */
  async deal(slot, up, onLand) {
    if (!this.shoe.length) this.shoe = L.newShoe(); const d = this.dealer, face = this.shoe.pop(), c = new Card(this.group, face); c.obj.position.set(MOUTH[0] + 0.02, TY + 0.018, MOUTH[2] - 0.02); c.obj.rotation.set(0, -0.86, Math.PI, 'YXZ'); c.obj.visible = false; slot.cards.push(face); slot.objs.push(c);
    const [x, y, z] = slot.at(slot.objs.length - 1), near = z < 0.35; d.look = this.w([x * 0.6, TY, z]);
    d.act({ L: [{ t: 0.17, p: MOUTH, r: [0.42, -0.55, 0], h: 'pinch' }, { t: 0.37, p: [HAND[0] + 0.045, HAND[1], HAND[2]], r: [0.3, 0.5, 0], h: 'pinch' }, { t: 0.62, p: [0.33, TY + 0.075, 0.2], r: [0.25, -0.1, 0], h: 'relax' }], body: [[0.2, 0.05, -0.12, -0.04], [0.55, 0.06, 0.16, 0.03], [1, 0.02]] }, [[0.165, () => { c.obj.visible = true; audio.slide(); d.hold(c.obj, 'L', { p: [0, -0.012, 0.022], r: [-0.3, 0, Math.PI], blend: 0.09 }); }]]);
    await clock.wait(0.19);
    const rel = near ? [x, TY + 0.05, z] : [lerp(HAND[0], x, 0.8), TY + 0.085, lerp(HAND[2], z, 0.72)];
    d.act({ R: [{ t: 0.17, p: [HAND[0] - 0.035, HAND[1] + 0.004, HAND[2]], r: [0.32, 0.55, 0], h: 'pinch' }, { t: 0.36, p: rel, r: near ? [0.35, 0.05, 0] : [0.05, -0.28, -0.35], h: 'pinch' }, { t: 0.46, p: [rel[0] - 0.02, rel[1] + 0.035, rel[2] + (near ? 0 : 0.03)], r: near ? [0.2, 0, 0] : [-0.25, -0.5, -0.6], h: 'spread' }, { t: 0.78, p: [-0.12, TY + 0.09, 0.22], r: [0.2, 0.3, 0], h: 'relax' }] }, [[0.165, () => d.hold(c.obj, 'R', { p: [0, -0.012, 0.022], r: [-0.3, 0, Math.PI], blend: 0.07 })]]);
    await clock.wait(0.35); d.drop(c.obj); const f = c.fly([x, y, z], { up, dur: near ? 0.22 : 0.3, hop: up ? 0.055 : 0.012, spin: near ? 0 : 1.1 }).then(onLand); await clock.wait(0.1); return f;
  }
  pslot(h) { const s = { cards: [], objs: [], x: 0, bet: this.bet, chips: [] }; s.at = (i) => [s.x + i * 0.04 - 0.02, TY + 0.0016 + i * 0.0013, CZ + i * 0.004]; return Object.assign(s, h); }

  async play() {
    if (this.phase !== 'bet' || !this.bet) return; this.phase = 'deal'; this.last = this.bet; this.ctx.refresh(); this.toss(); await this.idler.stop();
    if (this.shoe.length < 52) { this.say(['Time for a fresh shuffle.']); await clock.wait(0.7); await this.shuffle(); this.phase = 'deal'; this.ctx.refresh(); }
    const p = this.pslot({ bet: this.bet, chips: this.stake }); this.stake = []; this.hands = [p]; this.active = 0; this.bet = 0;
    this.house = { cards: [], objs: [], at: (i) => [-0.056 + i * 0.112, TY + 0.0016 + i * 0.0002, DZ] }; this.hole = true;
    const R = () => this.ctx.refresh();
    await this.deal(p, true, R); await this.deal(this.house, true, R); await this.deal(p, true, R); await (await this.deal(this.house, false, R));
    this.dealer.look = null; await clock.wait(0.35);
    if (L.isBlackjack(p.cards)) { this.dealer.emote({ smile: 1.4, open: 0.8, brow: 1.6 }); this.say(['Blackjack! Beautifully done.']); this.dealer.sp.squash.v += 9; return this.finish(); }
    if (L.isBlackjack(this.house.cards)) return this.finish();
    this.phase = 'play'; R(); this.invite();
  }
  toss() { this.ctx.hands.act(this, [{ t: 0.25, p: [0.08, TY + 0.06, BZ + 0.09], r: [0.5, -0.1, 0], h: 'relax' }, { t: 0.45, p: [0.05, TY + 0.035, BZ + 0.05], r: [0.45, 0, 0], h: 'flat' }, { t: 0.8, hide: true }]); }
  invite() { const h = this.hands[this.active], v = L.handValue(h.cards); this.dealer.act({ R: [{ t: 0.4, p: [h.x - 0.12, TY + 0.13, CZ - 0.12], r: [0.0, 0.1, 2.0], h: 'cup', at: 'palm' }, { t: 0.95, p: [h.x - 0.13, TY + 0.12, CZ - 0.1], r: [0.05, -0.05, 2.15], h: 'cup', at: 'palm' }, { t: 1.4, p: [-0.27, TY + 0.06, 0.09], r: [0.1, 0.35, 0.05], h: 'relax', at: 'palm' }], body: [[0.45, 0.08, 0.12, 0], [1.4, 0]] }); this.dealer.say(`${v.soft && v.total < 21 ? 'Soft ' : ''}${v.total}. ${pick(['Your move.', 'What will it be?', 'Hit or stand?'])}`); }
  get hand() { return this.hands[this.active]; }
  canDouble() { return this.hand?.cards.length === 2 && this.ctx.bank.amount >= this.hand.bet; }
  canSplit() { const h = this.hand; return this.hands.length < 3 && h?.cards.length === 2 && L.cardValue(h.cards[0]) === L.cardValue(h.cards[1]) && this.ctx.bank.amount >= h.bet; }
  async hit() {
    if (this.phase !== 'play') return; this.phase = 'busy'; this.ctx.refresh(); audio.knock();
    this.ctx.hands.act(this, [{ t: 0.16, p: [0.12, TY + 0.05, 0.62], r: [0.5, 0.1, 0], h: 'point' }, { t: 0.24, p: [0.12, TY + 0.008, 0.6], h: 'point' }, { t: 0.33, p: [0.12, TY + 0.05, 0.61] }, { t: 0.41, p: [0.12, TY + 0.008, 0.6] }, { t: 0.75, hide: true }]);
    await clock.wait(0.22); await (await this.deal(this.hand, true, () => this.ctx.refresh())); await clock.wait(0.12); await this.afterCard();
  }
  async afterCard() { const v = L.handValue(this.hand.cards).total; if (v > 21) { this.dealer.emote({ smile: -0.7, brow: 0.8 }); this.say(['Too many.', 'Bust. Bad luck.']); this.dealer.tilt = 0.14; await clock.wait(0.55); this.dealer.tilt = undefined; return this.nextHand(); } if (v === 21) return this.nextHand(); this.dealer.look = null; this.phase = 'play'; this.ctx.refresh(); }
  async stand() {
    if (this.phase !== 'play') return; this.phase = 'busy'; this.ctx.refresh();
    await this.ctx.hands.act(this, [{ t: 0.2, p: [0.2, TY + 0.09, 0.6], r: [0.05, 0.25, 0], h: 'flat' }, { t: 0.36, p: [0.04, TY + 0.085, 0.58], r: [0.05, 0.5, 0.1], h: 'flat' }, { t: 0.54, p: [0.21, TY + 0.09, 0.6], r: [0.05, 0.1, -0.1] }, { t: 0.85, hide: true }], 0.55); this.nextHand();
  }
  async double() {
    if (this.phase !== 'play' || !this.canDouble()) return; this.phase = 'busy'; const h = this.hand; this.ctx.bank.add(-h.bet); const add = this.chips(h.bet, 0, 0, [0.4, TY + 0.06, 0.62]); h.bet *= 2; this.ctx.refresh();
    add.forEach((c, i) => hop(c, stackPos(h.x + 0.055, TY, BZ, i), { delay: i * 0.05 })); h.chips.push(...add); await clock.wait(0.35); await (await this.deal(h, true)); await clock.wait(0.15); if (L.handValue(h.cards).total > 21) return this.afterCard(); this.nextHand();
  }
  async split() {
    if (this.phase !== 'play' || !this.canSplit()) return; this.phase = 'busy'; const h = this.hand; this.ctx.bank.add(-h.bet); const n = this.pslot({ bet: h.bet, split: true }); h.split = true; n.cards = [h.cards.pop()]; n.objs = [h.objs.pop()]; n.chips = this.chips(h.bet, 0, 0, [0.4, TY + 0.06, 0.62]); this.hands.splice(this.active + 1, 0, n);
    const w = this.hands.length === 2 ? 0.3 : 0.26; this.hands.forEach((q, i) => (q.x = (i - (this.hands.length - 1) / 2) * w)); this.ctx.refresh();
    this.dealer.act({ R: [{ t: 0.3, p: [h.x - 0.0, TY + 0.03, CZ - 0.05], r: [0.4, -0.2, 0], h: 'flat' }, { t: 0.65, p: [h.x - 0.05, TY + 0.03, CZ - 0.04] }], L: [{ t: 0.3, p: [n.x - 0.1, TY + 0.03, CZ - 0.05], r: [0.4, -0.2, 0], h: 'flat' }, { t: 0.65, p: [n.x + 0.03, TY + 0.03, CZ - 0.04] }] });
    await clock.wait(0.3); await Promise.all(this.hands.flatMap((q) => [...q.objs.map((c, i) => c.fly(q.at(i), { up: true, hop: 0.004, dur: 0.38, sound: false, e: ease.inOut })), ...q.chips.map((c, i) => hop(c, stackPos(q.x, TY, BZ, i), { h: 0.05, dur: 0.4 }))])); audio.slide();
    await (await this.deal(h, true)); await (await this.deal(n, true)); this.dealer.look = null; if (L.handValue(this.hand.cards).total === 21) return this.nextHand(); this.phase = 'play'; this.ctx.refresh();
  }
  async nextHand() { if (this.active < this.hands.length - 1) { this.active++; if (L.handValue(this.hand.cards).total === 21) return this.nextHand(); this.phase = 'play'; this.ctx.refresh(); this.invite(); return; } this.finish(); }

  /* ---------- dealer's turn and payout ---------- */
  async reveal() {
    const d = this.dealer, c = this.house.objs[1], [x, y, z] = this.house.at(1); d.look = this.w([x, TY, z]);
    d.act({ R: [{ t: 0.28, p: [x - 0.035, TY + 0.025, z - 0.01], r: [0.45, 0.45, 0], h: 'pinch' }, { t: 0.48, p: [x - 0.0, TY + 0.115, z], r: [0.2, 0.7, 0.7], h: 'pinch' }, { t: 0.68, p: [x + 0.06, TY + 0.05, z], r: [0.3, 0.8, 1.2], h: 'spread' }, { t: 1.05, p: [-0.2, TY + 0.07, 0.12], r: [0.1, 0.3, 0], h: 'relax' }], body: [[0.35, 0.1], [0.9, 0.02]] });
    await clock.wait(0.3); audio.flip(); await c.fly([x, y, z], { up: true, dur: 0.38, hop: 0.085, e: ease.inOut }); this.hole = false; this.ctx.refresh();
  }
  async finish() {
    this.phase = 'dealer'; this.ctx.refresh(); const d = this.dealer, alive = this.hands.some((h) => L.handValue(h.cards).total <= 21), onlyBJ = this.hands.length === 1 && L.isBlackjack(this.hands[0].cards);
    await clock.wait(0.2); await this.reveal(); await clock.wait(0.3);
    if (alive && !onlyBJ) while (L.dealerHits(this.house.cards)) { await (await this.deal(this.house, true, () => this.ctx.refresh())); await clock.wait(0.2); }
    d.look = null; const dv = L.handValue(this.house.cards).total; if (alive && !onlyBJ) { d.say(dv > 21 ? 'Dealer busts!' : L.isBlackjack(this.house.cards) ? 'Dealer has blackjack.' : `Dealer has ${dv}.`); if (dv > 21) { d.emote({ smile: -0.3, brow: 1.4, open: 0.5 }); d.sp.squash.v -= 7; } await clock.wait(0.75); }
    let net = 0; for (const h of this.hands) net += await this.settle(h);
    this.ctx.result('Blackjack', net); await this.collect(); this.hands = []; this.house = []; this.phase = 'bet'; d.look = null; this.ctx.refresh();
  }
  async settle(h) {
    const d = this.dealer, { result, pay } = L.settleHand(h.cards, this.house.cards, h.bet, h.split), at = this.w([h.x, TY + 0.17, BZ - 0.05]); d.look = this.w([h.x, TY, BZ]);
    if (pay > h.bet) {
      const won = pay - h.bet; d.emote({ smile: 1.3, brow: 1 }, 2);
      const chips = this.chips(won, 0, 0, TRAY); chips.forEach((c) => (c.visible = false));
      d.act({ R: [{ t: 0.26, p: TRAY, r: [0.6, 0.3, 0], h: 'hold' }, { t: 0.52, p: [h.x + 0.01, TY + 0.13, 0.4], r: [0.35, 0, 0] }, { t: 0.74, p: [h.x - 0.055, TY + 0.055, BZ - 0.005], r: [0.45, -0.05, 0], h: 'hold' }, { t: 0.86, p: [h.x - 0.055, TY + 0.1, BZ - 0.05], h: 'spread' }, { t: 1.25, p: [-0.24, TY + 0.06, 0.1], r: [0.1, 0.35, 0.05], h: 'relax' }], body: [[0.26, 0], [0.74, 0.1, 0.1], [1.25, 0]] }, [[0.25, () => { audio.chip(); chips.forEach((c, i) => { c.visible = true; c.position.y = TY + 0.02 + i * CHIP.h; d.hold(c, 'R', { p: [0, -0.03 + Math.min(i, 9) * CHIP.h, 0.0], r: [-0.45, 0, 0], blend: 0.05 }); }); }]]);
      await clock.wait(0.75); chips.forEach((c, i) => { d.drop(c); hop(c, stackPos(h.x - 0.055, TY, BZ, i), { h: 0.004, dur: 0.09 + i * 0.012 }); c.rotation.set(0, c.rotation.y, 0); });
      await clock.wait(0.3); audio.win(result === 'blackjack'); this.ctx.fx.text(at, `+$${won}`); this.ctx.fx.burst(at.clone().add(new THREE.Vector3(0, -0.1, 0)), result === 'blackjack' ? 46 : 18);
      this.ctx.hands.act(this, [{ t: 0.3, p: [h.x, TY + 0.05, BZ - 0.03], r: [0.5, 0, 0], h: 'cup' }, { t: 0.62, p: [h.x + 0.16, TY + 0.05, BZ + 0.12], r: [0.5, -0.2, 0] }, { t: 0.95, hide: true }]);
      await clock.wait(0.28); await Promise.all([...h.chips, ...chips].map((c, i) => this.toRack(c, i * 0.035))); this.ctx.bank.add(pay);
    } else if (pay === h.bet) {
      d.say('Push. Your bet stays yours.'); const k = [h.x + 0.1, TY + 0.0, BZ - 0.1];
      d.act({ R: [{ t: 0.3, p: [k[0] - 0.1, TY + 0.1, k[2]], r: [0.3, 0, 0], h: 'fist', at: 'grip' }, { t: 0.39, p: [k[0] - 0.1, TY + 0.018, k[2]], at: 'grip' }, { t: 0.5, p: [k[0] - 0.1, TY + 0.08, k[2]], at: 'grip' }, { t: 0.59, p: [k[0] - 0.1, TY + 0.018, k[2]], at: 'grip' }, { t: 1, p: [-0.24, TY + 0.06, 0.1], r: [0.1, 0.35, 0.05], h: 'relax' }] }, [[0.39, () => audio.knock()], [0.59, () => audio.knock()]]);
      await clock.wait(0.75); await Promise.all(h.chips.map((c, i) => this.toRack(c, i * 0.04))); this.ctx.bank.add(pay);
    } else {
      if (result === 'lose') audio.lose(); d.act({ R: [{ t: 0.34, p: [h.x + 0.01, TY + 0.03, BZ + 0.025], r: [0.5, 0.05, 0], h: 'cup' }, { t: 0.7, p: [0.02, TY + 0.06, 0.24], r: [0.5, 0.2, 0], h: 'hold' }, { t: 0.86, p: TRAY, r: [0.6, 0.2, 0], h: 'hold' }, { t: 1.15, p: [-0.24, TY + 0.06, 0.1], r: [0.1, 0.35, 0.05], h: 'relax' }], body: [[0.34, 0.08], [0.9, 0]] });
      await clock.wait(0.36); audio.chip(); h.chips.forEach((c) => d.hold(c, 'R', { blend: 0 })); await clock.wait(0.5); for (const c of h.chips) { d.drop(c); c.removeFromParent(); } audio.chip(1.2);
    }
    return pay - h.bet;
  }
  async collect() {
    const d = this.dealer, all = [...this.hands.flatMap((h) => h.objs), ...this.house.objs.slice().reverse()]; if (!all.length) return; d.look = this.w([0, TY, 0.35]);
    const pts = all.map((c) => c.obj.position.clone()), step = Math.min(0.1, 0.62 / all.length), t0 = 0.3, keys = pts.map((p, i) => ({ t: t0 + i * step, p: [p.x - 0.0, TY + 0.035, p.z], r: [0.42, 0.25, 0], h: 'flat' })).filter((_, i, a) => i % 2 === 0 || i === a.length - 1);
    const tE = t0 + all.length * step; d.act({ R: [...keys, { t: tE + 0.26, p: [DISCARD[0] + 0.03, TY + 0.13, DISCARD[2] + 0.03], r: [0.4, -0.35, 0], h: 'hold' }, { t: tE + 0.42, p: [DISCARD[0], TY + 0.055, DISCARD[2]], r: [0.45, -0.45, 0], h: 'hold' }, { t: tE + 0.78, p: [-0.24, TY + 0.06, 0.1], r: [0.1, 0.35, 0.05], h: 'relax' }], body: [[tE, 0.05, 0.1], [tE + 0.7, 0]] });
    await clock.wait(t0); for (let i = 0; i < all.length; i++) { d.hold(all[i].obj, 'R', { p: [0, -0.016 - i * 0.0012, 0.012], r: [-0.42, 0, 0], blend: 0.1 }); if (i % 2 === 0) audio.slide(); await clock.wait(step); }
    await clock.wait(0.42); all.forEach((c, i) => { d.drop(c.obj); c.faceUp = true; c.fly([DISCARD[0], TY + 0.012 + (this.discards + i) * 0.0009, DISCARD[2]], { dur: 0.22, hop: 0.02, sound: i === 0 }).then(() => c.dispose()); });
    this.discards += all.length; await clock.wait(0.24); this.pile.scale.y = this.discards * 0.0009; this.pile.visible = this.topCard.obj.visible = true; this.topCard.obj.position.set(DISCARD[0], TY + 0.0098 + this.discards * 0.0009, DISCARD[2]);
  }
  value(h, hidden) { const v = L.handValue(hidden ? h.cards.slice(0, 1) : h.cards); return v.total; }
  ui() {
    const b = this.ctx.bank.amount, P = this.phase, rows = [];
    if (this.house.cards?.length) rows.push(['Dealer', this.value(this.house, this.hole)]); this.hands.forEach((h, i) => rows.push([this.hands.length > 1 ? `Hand ${i + 1}` : 'You', this.value(h), P === 'play' && i === this.active && this.hands.length > 1]));
    const stake = this.bet || this.hands.reduce((s, h) => s + h.bet, 0); rows.push(['Bet', `$${stake}`]);
    if (P === 'play') return { rows, buttons: [['Hit', 'H', () => this.hit(), true, 1], ['Stand', 'S', () => this.stand(), true, 1], ['Double', 'D', () => this.double(), this.canDouble()], ...(this.canSplit() ? [['Split', 'F', () => this.split(), true]] : [])] };
    if (P === 'bet') return { rows, chips: (d) => this.addBet(d), buttons: [['Deal', 'Space', () => this.play(), this.bet > 0, 1], this.bet ? ['Clear', 'C', () => this.clear(), true] : ['Rebet $' + this.last, 'R', () => { for (const d of L.toChips(this.last)) this.addBet(d); }, b >= this.last]], leave: true };
    return { rows, buttons: [], note: { shuffle: 'Shuffling', deal: 'Dealing', dealer: 'Dealer’s turn · hold Space to hurry', busy: '' }[P] };
  }
  leave() { this.clear(); }
  update(dt, viewer, near) {
    this.dealer.update(dt, viewer);
    this.idler.update(dt, this.phase === 'bet' && !this.dealer.busy, viewer, near);
  }
}
