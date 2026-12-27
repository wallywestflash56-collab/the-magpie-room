import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as T from './textures.js';
import { mat } from './materials.js';
import { audio } from './audio.js';
import { clock, ease, lerp, TAU, Spring, outline } from './util.js';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();

/* ---------- Cards ---------- */
export const CARD = { w: 0.1, h: 0.14, t: 0.0011 };
let cardMat;
function cardGeo(r, suit) {
  cardMat ??= new THREE.MeshStandardMaterial({ map: T.cardAtlas(), color: '#c9c4ba', roughness: 0.5, alphaTest: 0.5, envMapIntensity: 0.35 });
  const { cols, rows } = T.ATLAS, side = (i, j, back) => {
    const g = new THREE.PlaneGeometry(CARD.w, CARD.h, 3, 8).rotateX(-Math.PI / 2), uv = g.attributes.uv; if (back) g.rotateZ(Math.PI);
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (i + uv.getX(k)) / cols, 1 - (j + 1 - uv.getY(k)) / rows);
    g.translate(0, back ? -CARD.t / 2 : CARD.t / 2, 0); return g;
  };
  return mergeGeometries([side(r - 1, suit, false), side(0, 4, true)]);
}
export class Card {
  constructor(parent, c) { this.c = c; this.obj = new THREE.Mesh(cardGeo(c.r, c.suit), cardMat); this.obj.castShadow = this.obj.receiveShadow = true; parent.add(this.obj); this.base = this.obj.geometry.attributes.position.array.slice(); this.bend = 0; this.faceUp = false; this.obj.quaternion.setFromAxisAngle(Z, Math.PI); }
  setBend(b) { if (Math.abs(b - this.bend) < 1e-4) return; this.bend = b; const p = this.obj.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const u = this.base[i * 3 + 2] / (CARD.h / 2); p.array[i * 3 + 1] = this.base[i * 3 + 1] + b * u * u * 0.02; } p.needsUpdate = true; }
  /** Glide to a spot, turning over on the way if asked. */
  async fly(pos, { ry = 0, up = false, dur = 0.34, hop = 0.05, spin = 0, e = ease.out, sound = true } = {}) {
    const o = this.obj, p0 = o.position.clone(), f0 = this.faceUp ? 0 : Math.PI, f1 = up ? 0 : Math.PI, A0 = o.quaternion.clone().multiply(q1.setFromAxisAngle(Z, -f0)), A1 = new THREE.Quaternion().setFromAxisAngle(Y, ry), P = new THREE.Vector3(...pos), my = (this.moveId = {});
    await clock.tween(dur, (k, raw) => {
      if (this.moveId !== my) return; o.position.lerpVectors(p0, P, k); o.position.y = lerp(p0.y, P.y, k) + Math.sin(Math.PI * k) * hop;
      o.quaternion.slerpQuaternions(A0, A1, k); if (spin) o.quaternion.premultiply(q2.setFromAxisAngle(Y, spin * (1 - k))); o.quaternion.multiply(q1.setFromAxisAngle(Z, lerp(f0, f1, ease.sine(Math.min(1, raw * 1.25))))); this.setBend(Math.sin(Math.PI * raw) * (f0 === f1 ? 0.35 : 0.9));
    }, e);
    this.faceUp = up; if (sound) audio.card();
  }
  dispose() { this.obj.removeFromParent(); this.obj.geometry.dispose(); }
}

/* ---------- Chips ---------- */
export const CHIP = { r: 0.0235, h: 0.0068 };
const CHIP_COL = { 5: ['#b5272c', '#f3e6c8'], 25: ['#1f7a50', '#f3e6c8'], 100: ['#1b1718', '#d8a94c'], 500: ['#5b2c82', '#f0d9a0'] };
const chipCache = {};
export function chipMesh(d) {
  if (!chipCache[d]) {
    const [a, b] = CHIP_COL[d];
    const map = T.panel(512, 256, (g) => {
      g.fillStyle = a; g.fillRect(0, 0, 512, 256); g.save(); g.translate(128, 128);
      for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); g.fillStyle = b; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 128, -0.2, 0.2); g.fill(); }
      g.fillStyle = a; g.beginPath(); g.arc(0, 0, 92, 0, TAU); g.fill(); g.strokeStyle = b; g.lineWidth = 4; g.setLineDash([9, 7]); g.beginPath(); g.arc(0, 0, 82, 0, TAU); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#f6ecd2'; g.beginPath(); g.arc(0, 0, 66, 0, TAU); g.fill(); g.fillStyle = a; g.font = '62px Limelight'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(d, 0, 4); g.restore();
      for (let i = 0; i < 6; i++) { g.fillStyle = b; g.fillRect(256 + ((i * 256) / 6) + 13, 0, 17, 256); }
    });
    const geo = new THREE.CylinderGeometry(CHIP.r, CHIP.r, CHIP.h, 30, 1), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, i < 62 ? 0.5 + uv.getX(i) * 0.5 : uv.getX(i) * 0.5);
    geo.clearGroups(); chipCache[d] = { geo, mat: new THREE.MeshStandardMaterial({ map, roughness: 0.38, envMapIntensity: 0.6 }) };
  }
  const c = chipCache[d], m = new THREE.Mesh(c.geo, c.mat); m.castShadow = m.receiveShadow = true; m.rotation.y = Math.random() * TAU; m.userData.d = d; return m;
}
export async function hop(o, pos, { dur = 0.36, h = 0.12, delay = 0, tumble = 0, e = ease.sine, sound = true } = {}) {
  if (delay) await clock.wait(delay); const p0 = o.position.clone(), my = (o.userData.move = {});
  await clock.tween(dur, (k, r) => { if (o.userData.move !== my) return; o.position.set(lerp(p0.x, pos[0], k), lerp(p0.y, pos[1], k) + Math.sin(Math.PI * r) * h, lerp(p0.z, pos[2], k)); if (tumble) o.rotation.x = tumble * TAU * ease.inOut(r); }, e);
  if (sound) audio.chip(0.8);
}
export const stackPos = (x, y, z, i, per = 10) => [x + Math.floor(i / per) * CHIP.r * 2.1, y + CHIP.h * ((i % per) + 0.5), z];

/* ---------- Glasses and liquid ---------- */
export const GLASS = {
  rocks: { h: 0.088, wall: [[0, 0.004], [0.036, 0.004], [0.038, 0], [0.044, 0.09], [0.0415, 0.09], [0.036, 0.016], [0, 0.016]], in: (y) => 0.035 + y * 0.055, base: 0.017, top: 0.088, grip: 0.045 },
  high: { h: 0.15, wall: [[0, 0.004], [0.03, 0.004], [0.031, 0], [0.036, 0.15], [0.034, 0.15], [0.029, 0.014], [0, 0.014]], in: (y) => 0.028 + y * 0.034, base: 0.015, top: 0.148, grip: 0.07 },
  martini: { h: 0.16, wall: [[0, 0.003], [0.036, 0.002], [0.034, 0.006], [0.006, 0.012], [0.0045, 0.03], [0.0045, 0.082], [0.008, 0.09], [0.062, 0.16], [0.0605, 0.16], [0.006, 0.0935], [0, 0.092]], in: (y) => 0.004 + y * 0.8, base: 0.093, top: 0.16, grip: 0.055 },
  coupe: { h: 0.145, wall: [[0, 0.003], [0.036, 0.002], [0.034, 0.006], [0.006, 0.012], [0.0045, 0.03], [0.0045, 0.078], [0.02, 0.086], [0.046, 0.103], [0.054, 0.125], [0.054, 0.145], [0.0525, 0.145], [0.052, 0.125], [0.044, 0.105], [0, 0.09]], in: (y) => 0.05 * Math.sqrt(Math.min(1, Math.max(0.02, y / 0.034))), base: 0.092, top: 0.145, grip: 0.055 },
  tea: { h: 0.095, wall: [[0, 0.003], [0.024, 0.003], [0.025, 0], [0.0315, 0.095], [0.03, 0.095], [0.0238, 0.01], [0, 0.01]], in: (y) => 0.0228 + y * 0.072, base: 0.011, top: 0.093, grip: 0.05, deco: (o) => { for (const [y, r] of [[0.084, 0.0308], [0.05, 0.0286]]) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0009, 6, 36).rotateX(Math.PI / 2), mat.brass); m.position.y = y; o.add(m); } for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, m = new THREE.Mesh(new THREE.OctahedronGeometry(0.0062), i % 2 ? mat.enamel : mat.brass); m.scale.set(1, 1.6, 0.25); m.position.set(Math.sin(a) * 0.0298, 0.067, Math.cos(a) * 0.0298); m.rotation.y = a; o.add(m); } } },
  flute: { h: 0.2, wall: [[0, 0.003], [0.032, 0.002], [0.03, 0.006], [0.005, 0.012], [0.0042, 0.03], [0.0042, 0.07], [0.014, 0.085], [0.0235, 0.11], [0.0255, 0.15], [0.0225, 0.2], [0.0212, 0.2], [0.0242, 0.15], [0.022, 0.112], [0.005, 0.082], [0, 0.081]], in: (y) => (y < 0.03 ? 0.005 + 0.0165 * Math.sqrt(Math.max(0, y) / 0.03) : y < 0.067 ? 0.0215 + (y - 0.03) * 0.07 : 0.0241 - (y - 0.067) * 0.062), base: 0.083, top: 0.198, grip: 0.055 },
  cup: { h: 0.062, solid: true, wall: [[0, 0.004], [0.02, 0.004], [0.021, 0], [0.026, 0.004], [0.036, 0.03], [0.039, 0.062], [0.0368, 0.062], [0.033, 0.03], [0.02, 0.01], [0, 0.008]], in: (y) => 0.021 + y * 0.3, base: 0.01, top: 0.058, grip: 0.034, deco: (o) => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.0145, 0.0036, 8, 20), mat.enamelCream); m.position.set(0.0465, 0.034, 0); o.add(m); const r = new THREE.Mesh(new THREE.TorusGeometry(0.0382, 0.0011, 6, 36).rotateX(Math.PI / 2), mat.brass); r.position.y = 0.0605; o.add(r); } },
  beer: { h: 0.17, wall: [[0, 0.004], [0.032, 0.004], [0.033, 0], [0.034, 0.03], [0.044, 0.12], [0.04, 0.17], [0.038, 0.17], [0.042, 0.12], [0.032, 0.03], [0, 0.018]], in: (y) => 0.031 + 0.01 * Math.sin(Math.min(1, y / 0.13) * 1.8), base: 0.019, top: 0.168, grip: 0.08 },
};
const SKIN = {}, lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg);
export class Glass {
  constructor(kind) {
    this.kind = kind; const G = (this.G = GLASS[kind]); this.obj = new THREE.Group(); this.r = SKIN[kind] ??= outline(G.wall); this.fill = 0; this.shown = -1;
    const w = new THREE.Mesh(lathe(G.wall), G.solid ? mat.enamelCream : mat.glass); w.renderOrder = 3; w.castShadow = !!G.solid; this.obj.add(w); G.deco?.(this.obj);
    this.liq = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhysicalMaterial({ color: '#b5651d', roughness: 0.08, transparent: true, opacity: 0.86, clearcoat: 0.3, envMapIntensity: 0.4 })); this.liq.renderOrder = 2; this.liq.visible = false; this.obj.add(this.liq);
    this.extras = new THREE.Group(); this.obj.add(this.extras); this.slosh = new Spring(0, 2.6, 0.13); this.sloshZ = new Spring(0, 2.3, 0.13);
  }
  /** A head of foam that rides on the liquid. Raise `foamH` to grow it. */
  froth(color = '#fff6e0') { this.foam = new THREE.Mesh(lathe([[0, 0], [0.97, 0], [1, 0.35], [0.86, 0.8], [0, 1]], 24), new THREE.MeshStandardMaterial({ color, roughness: 1 })); this.foamH = 0; this.foam.visible = false; this.obj.add(this.foam); }
  sparkle(n = 14) { const g = new THREE.SphereGeometry(0.0011, 6, 5), m = new THREE.MeshBasicMaterial({ color: '#fff3cf' }); this.beads = Array.from({ length: n }, () => { const b = new THREE.Mesh(g, m); b.userData = { a: Math.random() * TAU, r: Math.random(), y: Math.random(), v: 0.5 + Math.random() * 0.7 }; b.renderOrder = 2; this.obj.add(b); return b; }); }
  get level() { return this.G.base + (this.G.top - this.G.base) * this.fill * 0.88; }
  tint(c, op = 0.86) { this.liq.material.color.set(c); this.liq.material.opacity = op; this.liq.material.emissive.set(c); this.liq.material.emissiveIntensity = 0.13; }
  set(f) {
    this.fill = f; if (Math.abs(f - this.shown) < 0.002 && f) return; this.shown = f; this.liq.visible = f > 0.01; if (!this.liq.visible) return;
    const pts = [[0, this.G.base]], H = this.level - this.G.base; for (let i = 0; i <= 8; i++) { const y = (H * i) / 8; pts.push([this.G.in(y) - 0.001, this.G.base + y]); } pts.push([0, this.level]); this.liq.geometry.dispose(); this.liq.geometry = lathe(pts, 28);
  }
  update(dt) { // liquid tilts against motion
    const p = this.obj.position; if (this.lp && dt > 0) { this.slosh.v += Math.max(-1.5, Math.min(1.5, (p.x - this.lp.x) * 9)); this.sloshZ.v += Math.max(-1.5, Math.min(1.5, (p.z - this.lp.z) * 9)); this.lp.copy(p); } else this.lp = p.clone();
    this.slosh.step(dt); this.sloshZ.step(dt); const c = (v) => Math.max(-0.14, Math.min(0.14, v)); this.extras.rotation.set(c(this.sloshZ.x) * 0.5, 0, c(-this.slosh.x) * 0.5);
    if (this.foam) { const v = this.foamH > 0.0005 && this.fill > 0.02; this.foam.visible = v; if (v) { const r = this.G.in(this.level - this.G.base) * 0.98; this.foam.position.y = this.level - 0.001; this.foam.scale.set(r, this.foamH, r); this.foam.rotation.copy(this.liq.rotation); } }
    if (this.beads) for (const b of this.beads) { const u = b.userData, H = this.level - this.G.base; u.y += (u.v * dt * 0.06) / Math.max(0.02, H); if (u.y > 1) { u.y = 0; u.a = Math.random() * TAU; } const r = this.G.in(u.y * H) * 0.8 * u.r; b.visible = this.fill > 0.03; b.position.set(Math.cos(u.a) * r, this.G.base + u.y * H, Math.sin(u.a) * r); }
    if (this.liq.visible) { const h = this.level; this.liq.rotation.set(c(this.sloshZ.x) * 0.55, 0, c(-this.slosh.x) * 0.55); this.liq.position.set(-Math.sin(c(-this.slosh.x) * -0.55) * h * 0.0, 0, 0); }
  }
}

/* ---------- Effects ---------- */
let softMap, flameMap;
/** A little fire: call flicker() each frame, set `size` to grow or kill it. */
export class Flame {
  constructor(parent, y = 0) {
    flameMap ??= T.panel(128, 256, (c) => { const g = c.createRadialGradient(64, 178, 4, 64, 150, 104); g.addColorStop(0, 'rgba(120,170,255,1)'); g.addColorStop(0.28, 'rgba(255,196,96,.95)'); g.addColorStop(0.62, 'rgba(255,104,24,.5)'); g.addColorStop(1, 'rgba(255,60,0,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(64, 6); c.bezierCurveTo(84, 78, 124, 130, 112, 196); c.bezierCurveTo(102, 250, 26, 250, 16, 196); c.bezierCurveTo(4, 130, 46, 78, 64, 6); c.fill(); });
    this.s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameMap, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: new THREE.Color(1.6, 1.5, 1.4) })); this.s.center.set(0.5, 0.1); this.s.position.y = y; this.size = 0; this.s.visible = false; this.s.renderOrder = 6; parent.add(this.s);
  }
  flicker(t) { this.s.visible = this.size > 0.002; const f = 1 + Math.sin(t * 31) * 0.1 + Math.sin(t * 53 + 1) * 0.08; this.s.scale.set(this.size * 0.62 * (2 - f), this.size * 1.25 * f, 1); }
}
export class FX {
  /** Soft puff that rises, grows and fades: steam, smoke, or fire when `add` is set. */
  puff(p, { color = '#ffffff', size = 0.03, rise = 0.12, life = 1.6, op = 0.3, add = false, drift = 0.02 } = {}) {
    softMap ??= T.panel(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softMap, color, transparent: true, depthWrite: false, opacity: 0, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); s.position.copy(p); s.renderOrder = 7; this.scene.add(s); this.puffs.push({ s, t: 0, life: life * (0.8 + Math.random() * 0.4), size, rise, op, vx: (Math.random() - 0.5) * drift * 2, vz: (Math.random() - 0.5) * drift * 2, ph: Math.random() * 6 });
  }
  constructor(scene) { this.scene = scene; this.parts = []; this.texts = []; this.puffs = []; const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - Math.PI / 2, r = i % 2 ? 0.42 : 1; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } this.star = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false }).center(); this.coin = new THREE.CylinderGeometry(1, 1, 0.22, 18); this.mats = ['#ffcf5c', '#ff7a4d', '#65d2c0', '#fff1c9'].map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.55, roughness: 0.4 })); }
  burst(p, n = 22, { speed = 1.5, size = 0.013, coin = false, spread = 1, up = 1 } = {}) {
    for (let i = 0; i < n; i++) { const m = new THREE.Mesh(coin ? this.coin : this.star, coin ? mat.brass : this.mats[i % 4]); m.position.copy(p); m.scale.setScalar(size * (0.7 + Math.random() * 0.7)); const a = Math.random() * TAU, s = speed * (0.4 + Math.random() * 0.7); this.scene.add(m); this.parts.push({ m, v: new THREE.Vector3(Math.cos(a) * s * 0.55 * spread, s * up * (0.8 + Math.random() * 0.7), Math.sin(a) * s * 0.55 * spread), r: new THREE.Vector3(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7), life: 0.9 + Math.random() * 0.6, t: 0, s: m.scale.x }); }
  }
  text(p, str, color = '#ffd98a', size = 0.2) {
    const map = T.panel(512, 160, (g) => { g.font = '104px Limelight'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 20; g.strokeStyle = '#2a1410'; g.strokeText(str, 256, 84, 480); g.fillStyle = color; g.fillText(str, 256, 84, 480); });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, toneMapped: false })); s.position.copy(p); s.renderOrder = 20; this.scene.add(s); this.texts.push({ s, t: 0, y: p.y, size });
  }
  update(dt) {
    this.puffs = this.puffs.filter((q) => { q.t += dt; const u = q.t / q.life; if (u >= 1) { q.s.removeFromParent(); q.s.material.dispose(); return false; } q.s.position.x += (q.vx + Math.sin(q.t * 3 + q.ph) * 0.008) * dt; q.s.position.z += q.vz * dt; q.s.position.y += q.rise * (1 - u * 0.4) * dt; q.s.scale.setScalar(q.size * (1 + u * 2.4)); q.s.material.opacity = q.op * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.06)) * (1 - u * 0.3); return true; });
    this.parts = this.parts.filter((q) => { q.t += dt; q.v.y -= 4.6 * dt; q.v.multiplyScalar(1 - dt * 0.7); q.m.position.addScaledVector(q.v, dt); q.m.rotation.x += q.r.x * dt; q.m.rotation.y += q.r.y * dt; q.m.rotation.z += q.r.z * dt; q.m.scale.setScalar(q.s * Math.min(1, (q.life - q.t) * 4)); if (q.t > q.life) { q.m.removeFromParent(); return false; } return true; });
    this.texts = this.texts.filter((q) => { q.t += dt; const k = ease.outBack(Math.min(1, q.t / 0.35)), w = q.size * Math.max(0.001, k); q.s.scale.set(w * 2, w * 0.625, 1); q.s.position.y = q.y + ease.out(Math.min(1, q.t / 1.9)) * 0.13; q.s.material.opacity = Math.min(1, (2.1 - q.t) * 3); if (q.t > 2.1) { q.s.removeFromParent(); q.s.material.map.dispose(); q.s.material.dispose(); return false; } return true; });
  }
}
