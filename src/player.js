import * as THREE from 'three';
import { Arm } from './character.js';
import { audio } from './audio.js';
import { Spring, clamp, damp, clock, mod, TAU } from './util.js';
import { ROOM } from './room.js';
import { BAY } from './arcade.js';
import { view as pic } from './view.js';
import { touch } from './touch.js';
import { controls, keyOf } from './controls.js';

const EYE = 1.66, m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4(), sc = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
const m1 = new THREE.Vector3(), T = Math.PI / 360, WIDE = 1.35;
/** Wide screens get a narrower lens, or everything near the sides looks stretched; upright phones get a taller one, or it is like looking through a keyhole. `back` is how much further away to stand so that a table still fits. */
export const lens = (fov, aspect, wide = pic.wide) => { const t = Math.tan(fov * T), n = t * wide * (aspect > WIDE ? (WIDE / aspect) ** 0.75 : aspect < 1 ? aspect ** -0.5 : 1); return { fov: Math.atan(n) / T, back: clamp(t / n, 0.9, 1.7) }; };

/** The same for a table on a small screen: `half` metres either side of the middle, and the dealer, must fit in the part of the picture the buttons leave open. */
const fitted = (fov, D, half, a) => { const F = pic.free, t = Math.tan(fov * T), M = Math.max(half / (a * F.w), (D * t * 0.86) / F.h) * pic.wide, back = clamp(M / (D * 0.72), 1, 1.75); return { fov: Math.atan(M / (D * back)) / T, back }; };

/** The player's own right arm. Its frame faces the way the camera faces (+z forward). */
export class PlayerHands {
  constructor(scene, camera) {
    this.cam = camera; this.F = new THREE.Group(); scene.add(this.F); const cl = (c, r = 0.75) => new THREE.MeshStandardMaterial({ color: c, roughness: r, envMapIntensity: 0.5 });
    this.arm = new Arm(this.F, 1, { sleeve: cl('#2a2630', 0.85), glove: new THREE.MeshPhysicalMaterial({ color: '#a8704e', roughness: 0.55, sheen: 0.4, sheenColor: '#ff9a70' }), cuff: cl('#b9b09d'), L1: 0.4, L2: 0.4, r: 0.058 }); this.arm.pole.set(-0.75, -0.65, 0).normalize();
    this.rest = { p: [-0.34, -0.95, 0.12], at: 'wrist', r: [0.4, 0, 0], h: 'relax' }; this.arm.track.cur.set(this.arm.vec(this.rest, this.arm.track.cur)); this.F.visible = false; this.S = new THREE.Vector3(); this.off = new THREE.Vector3(); this.inverseTurn = new THREE.Quaternion(); this.held = null;
  }
  snap() { const d = this.cam.getWorldDirection(new THREE.Vector3()); this.F.position.copy(this.eye?.() ?? this.cam.position); this.F.rotation.y = Math.atan2(d.x, d.z); this.F.updateMatrixWorld(true); this.F.worldToLocal(this.off.copy(this.cam.position)); }
  act(station, keys, until) {
    this.sipping = station?.phase === 'sip' ? station.glass : null; if (!this.F.visible || !this.arm.track.keys) this.snap(); this.F.visible = true;
    const conv = (p) => { const v = this.F.worldToLocal(station.group.localToWorld(new THREE.Vector3(...p))); return [v.x, v.y, v.z]; };
    const pr = this.arm.play(keys.map((k) => (k.hide ? { ...this.rest, t: k.t, local: true } : k.cam ? { ...k, p: [-k.cam[0], k.cam[1], k.cam[2]], local: true } : k)), conv); return until ? clock.wait(until) : pr;
  }
  hold(obj, { p, r, at, bar }) { obj.updateWorldMatrix(true, false); const a = { grip: [0, -0.052, 0.088] }[at] ?? [0, 0, 0]; this.held = { obj, m: new THREE.Matrix4().compose(new THREE.Vector3(a[0] + p[0], a[1] + p[1], a[2] + p[2]), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, 'YXZ')), one), y: a[1], z: a[2], r: bar && ((x) => bar(clamp(x - p[0], 0, bar.h))), w: 1, shut: 1 }; }
  drop() { this.held = null; }
  update(dt) {
    const a = this.arm; a.step(dt, this.rest); if (!a.track.keys && a.wrist.y < -0.8) this.F.visible = false; if (!this.F.visible) { this.sipping = null; return; }
    this.S.set(-0.2, -0.34, -0.04).add(this.off); a.L1 = a.L2 = Math.max(0.74 + this.off.length(), this.S.distanceTo(a.wrist)) * 0.54; a.place(); if (this.held?.r) a.settle(this.held);
    if (this.held) { const { obj, m } = this.held; m5.compose(a.base, a.hand.obj.quaternion, one).premultiply(this.F.matrixWorld).multiply(m); m4.copy(obj.parent.matrixWorld).invert().multiply(m5); m4.decompose(obj.position, obj.quaternion, sc); }
    const glass = this.sipping;
    if (glass) {
      glass.obj.updateWorldMatrix(true, false);
      a.contacts();
      a.around(m4.copy(glass.obj.matrixWorld).invert().multiply(this.F.matrixWorld), glass.r);
      a.lift.copy(a.offset).applyQuaternion(this.inverseTurn.copy(a.turn).invert());
    }
    a.solve(this.S); this.F.updateMatrixWorld(true);
  }
}

export class Player {
  constructor(camera, dom, colliders) {
    this.cam = camera; this.dom = dom; this.colliders = colliders; this.pos = new THREE.Vector3(-2.4, 0, 2.6); this.vel = new THREE.Vector3(); this.yaw = -0.45; this.pitch = -0.06; this.ty = this.yaw; this.tp = this.pitch; this.keys = new Set(); this.bob = 0; this.mode = 'walk'; this.tipsy = 0; this.sens = 1; this.mouse = { x: 0, y: 0 }; this.stick = { x: 0, y: 0, run: false }; this.path = null; this.shift = { x: 0, y: 0 }; this.zoom = { z: 1, x: 0, y: 0, tz: 1, tx: 0, ty: 0 };
    const S = (z = 1, f = 0.62) => new Spring(0, f, z); this.cp = [S(), S(), S()]; this.cl = [S(), S(), S()]; this.fov = S(1, 0.7); this.fov.x = this.fov.goal = 66; this.mx = 0; this.my = 0; this.roll = 0;
    addEventListener('keydown', (e) => { if (e.repeat || e.target.closest?.('dialog[open]')) return; this.keys.add(keyOf(e)); }); addEventListener('keyup', (e) => { this.keys.delete(keyOf(e)); this.keys.delete(e.code); }); addEventListener('blur', () => { this.keys.clear(); this.ahead = this.drag = false; });
    addEventListener('mousemove', (e) => {
      this.aim(e); if (this.mode !== 'walk') return;
      const caught = document.pointerLockElement === dom; if (!caught && !this.drag && (controls.look === 'hold' || touch.on || !this.canLock?.() || e.target.closest?.('button, dialog'))) return;
      const dx = e.movementX, dy = e.movementY; if (Math.hypot(dx, dy) > 700) return; // no hand does that between two reports: it is the browser putting the pointer back
      const k = (caught ? 0.0021 : 0.003) * this.sens; this.turnBy(dx * k, controls.flip === 'yes' ? -dy * k : dy * k); this.moved = (this.moved ?? 0) + Math.abs(dx) + Math.abs(dy);
      if (this.path) this.path.mine = true; // whoever moves the mouse decides where to look
    });
    dom.addEventListener('mousedown', (e) => { if (e.button === 2) this.ahead = true; else if (e.button === 0) { this.drag = true; this.moved = 0; } }); addEventListener('mouseup', (e) => { if (e.button === 2) this.ahead = false; else if (e.button === 0) this.drag = false; });
  }
  aim(e) { this.mouse.x = clamp((e.clientX - pic.x) / pic.w) * 2 - 1; this.mouse.y = -(e.clientY / pic.h) * 2 + 1; }
  /** Until the browser captures the mouse, it turns the view all the same, and resting it against a side of the picture keeps turning. */
  steer(dt) {
    if (touch.on || controls.look === 'hold' || this.drag || document.pointerLockElement || !this.canLock?.() || !document.hasFocus()) return; const push = (v) => Math.sign(v) * clamp((Math.abs(v) - 0.86) / 0.14), x = push(this.mouse.x), y = push(this.mouse.y); if (x || y) this.turnBy(x * 2.2 * this.sens * dt, (controls.flip === 'yes' ? y : -y) * 1.1 * this.sens * dt);
  }
  /** Capture the mouse, asking for its own movement without the system's acceleration. Browsers refuse for about a second after Esc, so try once more, and again on every click. */
  lock(again) {
    if (touch.on || controls.look === 'hold' || document.pointerLockElement) return; const no = () => { if (!again) setTimeout(() => { if (this.canLock?.()) this.lock(true); }, 1300); }, dom = this.dom; if (!dom.requestPointerLock) return;
    const ask = (o) => { try { return Promise.resolve(dom.requestPointerLock(o)); } catch (e) { return Promise.reject(e); } }; ask({ unadjustedMovement: true }).catch((e) => (e?.name === 'NotSupportedError' ? ask() : Promise.reject(e))).catch(no);
  }
  // Direct input reaches the next frame. Only scripted turns ease toward a target.
  turnBy(dx, dy) {
    this.yaw -= dx; this.ty = this.yaw;
    this.tp = this.pitch = clamp(this.pitch - dy, -1.25, 1.1);
    this.looked = performance.now();
  }
  look(dx, dy) { const k = 0.0052 * this.sens; this.turnBy(dx * k, dy * k * 0.85); }
  /** Walk along a list of points by itself, turn to `face`, then call done. Any other walking cancels it. */
  walkTo(points, face, done) { this.path = { points: [...points], face, done, t: 0 }; }
  /** Two fingers at a table: magnify the picture round a point, and slide it about. */
  pinch(r, x, y, dx, dy) { const q = this.zoom, z = clamp(q.tz * r, 1, 3); q.tx += x * (1 / q.tz - 1 / z) - dx / z; q.ty += y * (1 / q.tz - 1 / z) - dy / z; q.tz = z; q.tx = clamp(q.tx, 0, pic.w * (1 - 1 / z)); q.ty = clamp(q.ty, 0, pic.h * (1 - 1 / z)); }
  unzoom() { Object.assign(this.zoom, { tz: 1, tx: 0, ty: 0 }); }
  /** Slide the whole picture so its middle sits in the open part of a small screen, and magnify it for a pinch. */
  frame(dt) {
    const F = pic.free, q = this.zoom, s = this.shift, on = this.mode === 'seat' && pic.fit, W = pic.w, H = pic.h; s.x = damp(s.x, on ? 0.5 - F.x - F.w / 2 : 0, 5, dt); s.y = damp(s.y, on ? 0.5 - F.y - F.h / 2 : 0, 5, dt); q.z = damp(q.z, q.tz, 14, dt); q.x = damp(q.x, q.tx, 14, dt); q.y = damp(q.y, q.ty, 14, dt);
    if (Math.abs(s.x) + Math.abs(s.y) + q.z - 1 < 0.0015) { if (this.cam.view?.enabled) this.cam.clearViewOffset(); } else this.cam.setViewOffset(W, H, s.x * W + q.x, s.y * H + q.y, W / q.z, H / q.z);
  }
  toDoor() { this.path = null; this.pos.set(-2.4, 0, 2.6); this.vel.set(0, 0, 0); this.yaw = this.ty = -0.45; this.pitch = this.tp = -0.06; this.ret = null; }
  /** Where the shoulders are: a seat moved back for a wide screen leaves the hand at the table, on a longer arm. */
  eye() { const e = this.cam.position.clone(); return this.mode === 'seat' && this.back ? e.sub(m1.set(this.cl[0].x, this.cl[1].x, this.cl[2].x)).divideScalar(this.back).add(m1) : e; }
  sit(view, fov = 52) { // springs start from wherever the camera is, so every move is one continuous glide
    const c = this.cam; if (this.mode === 'walk') { const d = c.getWorldDirection(new THREE.Vector3()); ['x', 'y', 'z'].forEach((k, i) => { this.cp[i].x = c.position[k]; this.cp[i].v = 0; this.cl[i].x = c.position[k] + d[k] * 1.2; this.cl[i].v = 0; }); this.fov.x = c.fov; this.mx = this.my = 0; }
    this.mode = 'seat'; this.path = null; if (document.pointerLockElement) document.exitPointerLock(); ['x', 'y', 'z'].forEach((k, i) => { this.cl[i].goal = view.look[k]; }); this.view = view; this.baseFov = fov;
  }
  /** Be in the seat at once, for a cut in the dark: only a small move forward is left to ease in. */
  arrive() { this.update(0.001, clock.time); const F = pic.free; [0, 1, 2].forEach((i) => { const c = this.cp[i], l = this.cl[i]; l.x = l.goal; c.x = l.x + (c.goal - l.x) * 1.16; c.v = l.v = 0; }); this.fov.x = this.fov.goal; this.fov.v = 0; if (pic.fit) { this.shift.x = 0.5 - F.x - F.w / 2; this.shift.y = 0.5 - F.y - F.h / 2; } this.update(0.001, clock.time); }
  stand(spot, focus) { const d = this.cam.getWorldDirection(new THREE.Vector3()); this.pos.copy(spot).setY(0); this.yaw = this.ty = Math.atan2(-d.x, -d.z); this.pitch = this.tp = Math.asin(clamp(d.y, -1, 1)); this.ret = { p: this.cam.position.clone(), t: 0, fov: this.cam.fov }; this.vel.set(0, 0, 0); this.mode = 'walk'; this.tp = -0.12; this.unzoom(); }
  update(dt, t) {
    const c = this.cam; this.tipsy = Math.max(0, this.tipsy - dt * 0.0035); const tw = Math.min(1, this.tipsy), wob = Math.sin(t * 0.83) * 0.035 * tw, wob2 = Math.sin(t * 0.61 + 1) * 0.022 * tw;
    if (this.mode === 'walk') {
      const K = this.keys, J = this.stick, f = (K.has('KeyW') || K.has('ArrowUp')) - (K.has('KeyS') || K.has('ArrowDown')) + (this.ahead && !touch.on ? 1 : 0) - J.y, s = (K.has('KeyD') || K.has('ArrowRight')) - (K.has('KeyA') || K.has('ArrowLeft')) + J.x, run = (K.has('ShiftLeft') !== (controls.hurry === 'yes' && !touch.on)) || J.run ? 1.55 : 1, l = Math.max(1, Math.hypot(f, s)), sp = 1.95 * run; if (f || s) this.path = null; this.steer(dt); const auto = this.path && this.follow(dt);
      this.yaw = damp(this.yaw, this.ty, 26, dt); this.pitch = damp(this.pitch, this.tp, 26, dt); const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), gx = auto ? auto[0] : ((-sn * f + cs * s) / l) * sp, gz = auto ? auto[1] : ((-cs * f - sn * s) / l) * sp, k = auto ? 8 : f || s ? 22 : 32; this.vel.x = damp(this.vel.x, gx, k, dt); this.vel.z = damp(this.vel.z, gz, k, dt);
      this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt; const R = 0.24; for (const [x0, z0, x1, z1] of this.colliders) { const nx = clamp(this.pos.x, x0, x1), nz = clamp(this.pos.z, z0, z1), dx = this.pos.x - nx, dz = this.pos.z - nz, d = Math.hypot(dx, dz); if (d > 0 && d < R) { this.pos.x = nx + (dx / d) * R; this.pos.z = nz + (dz / d) * R; } else if (d === 0) { const a = [this.pos.x - x0, x1 - this.pos.x, this.pos.z - z0, z1 - this.pos.z], i = a.indexOf(Math.min(...a)); if (i === 0) this.pos.x = x0 - R; else if (i === 1) this.pos.x = x1 + R; else if (i === 2) this.pos.z = z0 - R; else this.pos.z = z1 + R; } }
      this.pos.x = clamp(this.pos.x, ROOM.x0 + 0.3, ROOM.x1 - 0.3); this.pos.z = clamp(this.pos.z, BAY.back + 0.3, ROOM.z - 0.3);
      const v = Math.hypot(this.vel.x, this.vel.z), b0 = Math.floor(this.bob / Math.PI); this.bob += v * dt * 4.1; if (Math.floor(this.bob / Math.PI) !== b0 && v > 0.5) audio.step(); const w = controls.sway === 'no' && !touch.on ? 0 : clamp(v / 1.95), by = Math.sin(this.bob * 2) * 0.016 * w, bx = Math.cos(this.bob) * 0.011 * w;
      c.position.set(this.pos.x + cs * bx, EYE + by + Math.sin(t * 1.3) * 0.003, this.pos.z - sn * bx); this.roll = damp(this.roll, -s * 0.011 * w, 6, dt); c.rotation.set(this.pitch + wob2, this.yaw + wob, this.roll + wob * 0.8, 'YXZ'); c.fov = damp(c.fov, lens(66 + (run > 1 && v > 2 ? 4 : 0), pic.lens).fov, 5, dt);
      if (this.ret) { this.ret.t += dt / 0.7; const q = this.ret.t >= 1 ? 1 : 1 - (1 - this.ret.t) ** 3; c.position.lerpVectors(this.ret.p, c.position.clone(), q); if (q === 1) this.ret = null; }
    } else {
      const a = pic.lens, { p, look } = this.view, z = pic.fit ? fitted(this.baseFov, p.distanceTo(look), this.view.half ?? 0.7, a) : lens(this.baseFov * (a < WIDE ? 1.22 : 1), a); this.back = z.back; ['x', 'y', 'z'].forEach((k, i) => { this.cp[i].goal = look[k] + (p[k] - look[k]) * z.back; this.cp[i].step(dt); this.cl[i].step(dt); }); this.mx = damp(this.mx, touch.on || this.view.fixed ? 0 : this.mouse.x, 7, dt); this.my = damp(this.my, touch.on || this.view.fixed ? 0 : this.mouse.y, 7, dt); this.fov.goal = z.fov; c.fov = this.fov.step(dt);
      c.position.set(this.cp[0].x, this.cp[1].x + Math.sin(t * 1.2) * 0.0025, this.cp[2].x); c.lookAt(this.cl[0].x, this.cl[1].x, this.cl[2].x); c.rotateY(-this.mx * 0.014 + wob); c.rotateX(this.my * 0.009 + wob2); // only a hint: what you point at must not slide away
      c.rotateZ(wob * 0.8);
    }
    this.frame(dt); c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  /** One step along the path: the speed to walk at, turning the head towards the way ahead unless a finger is looking elsewhere. */
  follow(dt) {
    const P = this.path, a = P.points[0], dx = a.x - this.pos.x, dz = a.z - this.pos.z, d = Math.hypot(dx, dz), last = P.points.length === 1; P.slow = Math.hypot(this.vel.x, this.vel.z) > 0.25 ? 0 : (P.slow ?? 0) + dt;
    const turn = (x, z, k) => { if (P.mine || performance.now() - (this.looked ?? -1e9) < 900) return; this.ty = this.yaw + (mod(Math.atan2(-x, -z) - this.yaw + Math.PI, TAU) - Math.PI) * Math.min(1, k * dt * 4); this.tp = damp(this.tp, -0.1, 3, dt); };
    if (d < (last ? 0.08 : 0.22) || P.slow > 1.2) { if (!last && P.slow <= 1.2) { P.points.shift(); return [this.vel.x, this.vel.z]; } this.path = null; P.done?.(d < 0.6); return [0, 0]; }
    if (last && d < 0.9 && P.face) turn(P.face.x - this.pos.x, P.face.z - this.pos.z, 1.7); else turn(dx, dz, 1); const v = last ? Math.min(2.5, 0.35 + d * 2.6) : 2.5; return [(dx / d) * v, (dz / d) * v];
  }
}
