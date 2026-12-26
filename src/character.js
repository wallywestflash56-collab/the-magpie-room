import * as THREE from 'three';
import { Kit } from './kit.js';
import { Track, Spring, clamp, damp, lerp, smooth, TAU, clock } from './util.js';
import { mat } from './materials.js';

const v3 = () => new THREE.Vector3();
const A = v3(), B = v3(), C = v3(), D = v3(), N = v3(), T0 = v3(), T1 = v3(), BN = v3(), PT = v3();
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), eu = new THREE.Euler(), m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4(), sc = v3();

/** Limb drawn as one continuous tube along a cubic, re-shaped every frame (no elbow seams). */
export class Limb {
  constructor(material, radius, { rings = 22, segs = 14, folds = 0 } = {}) {
    this.rings = rings; this.segs = segs; this.radius = radius; this.folds = folds;
    const n = (rings + 1) * (segs + 1), idx = [];
    for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) { const a = i * (segs + 1) + j, b = a + segs + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = (this.geo = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.end = v3(); this.endDir = v3();
  }
  set(P0, P1, P2, P3) {
    const { rings, segs } = this, pos = this.geo.attributes.position.array, nor = this.geo.attributes.normal.array;
    let o = 0; N.set(0, 0, 0);
    for (let i = 0; i <= rings; i++) {
      const t = i / rings, u = 1 - t;
      PT.set(0, 0, 0).addScaledVector(P0, u * u * u).addScaledVector(P1, 3 * u * u * t).addScaledVector(P2, 3 * u * t * t).addScaledVector(P3, t * t * t);
      T0.set(0, 0, 0).addScaledVector(D.subVectors(P1, P0), u * u).addScaledVector(D.subVectors(P2, P1), 2 * u * t).addScaledVector(D.subVectors(P3, P2), t * t);
      if (T0.lengthSq() < 1e-10) T0.copy(T1); T0.normalize();
      if (i === 0) { N.set(Math.abs(T0.y) > 0.9 ? 1 : 0, Math.abs(T0.y) > 0.9 ? 0 : 1, 0); N.addScaledVector(T0, -N.dot(T0)).normalize(); }
      else N.addScaledVector(T0, -N.dot(T0)).normalize();
      BN.crossVectors(T0, N); T1.copy(T0);
      const r = this.radius(t) * (1 + this.folds * Math.sin(t * 58) * Math.exp(-(((t - 0.52) / 0.2) ** 2)));
      for (let j = 0; j <= segs; j++) {
        const a = (j / segs) * TAU, c = Math.cos(a), s = Math.sin(a), nx = N.x * c + BN.x * s, ny = N.y * c + BN.y * s, nz = N.z * c + BN.z * s;
        pos[o] = PT.x + nx * r; nor[o++] = nx; pos[o] = PT.y + ny * r; nor[o++] = ny; pos[o] = PT.z + nz * r; nor[o++] = nz;
      }
    }
    this.end.copy(PT); this.endDir.copy(T0);
    this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
}

/* index, middle, ring curl · thumb curl · thumb opposition · spread */
export const POSE = {
  relax: [0.26, 0.31, 0.38, 0.2, 0.35, 0.2], flat: [0.04, 0.04, 0.07, 0.05, 0.25, 0.25], pinch: [0.36, 0.42, 0.52, 0.3, 0.92, 0.05],
  grip: [0.6, 0.63, 0.66, 0.5, 0.85, 0], fist: [0.95, 0.95, 0.95, 0.75, 0.95, 0], point: [0.02, 0.92, 0.95, 0.7, 0.95, 0],
  spread: [0, 0, 0, 0, 0, 1], cup: [0.34, 0.32, 0.34, 0.25, 0.5, 0.35], hold: [0.48, 0.5, 0.52, 0.4, 0.8, 0.1], snap: [0.75, 0.3, 0.6, 0.35, 0.95, 0],
};
const ANCHOR = { wrist: [0, 0, 0], palm: [0, -0.02, 0.075], grip: [0, -0.052, 0.088], pinch: [0.014, -0.05, 0.156], tips: [0.01, -0.02, 0.18] };

export class Hand {
  constructor(side, material) {
    this.side = side;
    const g = (this.obj = new THREE.Group()), flip = (this.flip = new THREE.Group());
    flip.scale.x = side; g.add(flip); // authored as a right hand (thumb towards +x)
    const k = new Kit();
    k.box(material, 0.09, 0.036, 0.088, 0, 0, 0.056, { r: 0.017, seg: 4 }); k.ball(material, 0.027, 0, 0, 0.008, { s: [1.15, 0.85, 1.2] }); k.ball(material, 0.02, 0.03, -0.008, 0.035, { s: [1, 0.9, 1.6] });
    k.build(flip);
    const seg = (parent, len, r, z = 0) => { const j = new THREE.Group(); j.position.z = z; parent.add(j); const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 5, 12).rotateX(Math.PI / 2).translate(0, 0, len / 2), material); m.castShadow = true; j.add(m); return j; };
    this.fingers = [0.029, 0.0, -0.029].map((x, i) => { const b = new THREE.Group(); b.position.set(x, 0.001, 0.09); flip.add(b); const L = [0.042, 0.047, 0.04][i], p = seg(b, L, 0.0148), d = seg(p, L * 0.86, 0.0138, L); return { p, d, x }; });
    const tb = new THREE.Group(); tb.position.set(0.035, -0.006, 0.03); flip.add(tb); const tp = seg(tb, 0.038, 0.0155), td = seg(tp, 0.03, 0.0145, 0.038); this.thumb = { b: tb, d: td };
  }
  pose(a, o) {
    this.fingers.forEach((f, i) => { const c = a[o + i]; f.p.rotation.set(c * 1.3 - 0.04, a[o + 5] * (1 - i) * 0.26, 0); f.d.rotation.x = 0.06 + c * 1.6; });
    const op = a[o + 4]; this.thumb.b.rotation.set(0.1 + op * 0.42, lerp(0.95, 0.02, op), 0, 'YXZ'); this.thumb.d.rotation.set(a[o + 3] * 0.5, -a[o + 3] * 0.9, 0);
  }
}

/** Shoulder + two-bone reach + hand, driven by one Track: wrist xyz, quaternion, six finger values. */
export class Arm {
  constructor(parent, side, { sleeve, glove, cuff, L1 = 0.29, L2 = 0.28, r = 0.056 }) {
    this.side = side; this.L1 = L1; this.L2 = L2; // side: +1 = right hand
    this.hand = new Hand(side, glove); parent.add(this.hand.obj);
    this.limb = new Limb(sleeve, (t) => lerp(r * 1.22, r * 0.78, smooth(t)) * (1 + 0.1 * Math.exp(-(((t - 0.93) / 0.05) ** 2))), { folds: 0.05 }); parent.add(this.limb.mesh);
    this.cuff = new THREE.Group(); parent.add(this.cuff);
    const k = new Kit(); k.lathe(cuff, [[r * 0.6, -0.03], [r * 0.87, -0.028], [r * 0.9, 0.012], [r * 0.8, 0.016], [r * 0.5, 0.014]], 0, 0, 0, { rx: Math.PI / 2 }); k.ball(mat.brass, 0.0065, 0, -r * 0.9, -0.006); k.build(this.cuff);
    this.track = new Track([0, 1, 0.3, 0, 0, 0, 1, ...POSE.relax], 3);
    this.pole = new THREE.Vector3(-side * 0.6, -0.72, -0.32).normalize();
    this.wrist = v3();
  }
  /** Turn an authored key into a flat track vector. Missing parts carry over from the previous key. */
  vec(key, prev) {
    const v = Float64Array.from(prev);
    if (key.r) { eu.set(key.r[0], key.r[1] * this.side, key.r[2] * this.side, 'YXZ'); qa.setFromEuler(eu); } else qa.set(prev[3], prev[4], prev[5], prev[6]);
    if (key.p) { const a = ANCHOR[key.at ?? 'pinch']; A.set(a[0] * this.side, a[1], a[2]).applyQuaternion(qa); v[0] = key.p[0] - A.x; v[1] = key.p[1] - A.y; v[2] = key.p[2] - A.z; }
    v[3] = qa.x; v[4] = qa.y; v[5] = qa.z; v[6] = qa.w;
    if (key.h) { const h = Array.isArray(key.h) ? key.h : POSE[key.h]; for (let i = 0; i < 6; i++) v[7 + i] = h[i]; }
    return v;
  }
  play(keys, conv) {
    let prev = this.track.cur;
    return this.track.play(keys.map((k) => { prev = this.vec(conv && k.p && !k.local ? { ...k, p: conv(k.p) } : k, prev); return { t: k.t, v: prev, stop: k.stop }; }));
  }
  step(dt, idle) { this.track.step(dt, idle && this.vec(idle, this.track.cur)); const c = this.track.cur; this.wrist.set(c[0], c[1], c[2]); }
  solve(S) {
    const c = this.track.cur, W = this.wrist, h = this.hand;
    h.obj.position.copy(W); h.obj.quaternion.set(c[3], c[4], c[5], c[6]); h.pose(c, 7);
    // The sleeve ends slightly behind the wrist so the glove reads as separate.
    B.set(0, 0, -0.022).applyQuaternion(h.obj.quaternion).add(W);
    C.subVectors(B, S); const d = Math.max(C.length(), 0.05), { L1, L2 } = this; C.divideScalar(d);
    const E = this.elbow ?? (this.elbow = v3());
    if (d >= L1 + L2 - 0.002) E.copy(S).addScaledVector(C, (d * L1) / (L1 + L2));
    else { const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), hgt = Math.sqrt(Math.max(0, L1 * L1 - a * a)); A.copy(this.pole).addScaledVector(C, -this.pole.dot(C)).normalize(); E.copy(S).addScaledVector(C, a).addScaledVector(A, hgt); }
    const P1 = this.p1 ?? (this.p1 = v3()), P2 = this.p2 ?? (this.p2 = v3()), P3 = this.p3 ?? (this.p3 = v3());
    P1.copy(S).lerp(E, 0.92); P2.copy(B).lerp(E, 0.86); P3.copy(B);
    this.limb.set(S, P1, P2, P3);
    this.cuff.position.copy(P3); this.cuff.quaternion.setFromUnitVectors(A.set(0, 0, 1), this.limb.endDir);
  }
}

const surface = (rows, { off = 0, gap = () => 0, front = 0, segs = 40 } = {}) => {
  const pos = [], uv = [], idx = [], n = rows.length;
  rows.forEach(([y, rx, rz, z0 = 0], i) => {
    const g = front ? 0 : gap(y), a0 = front ? Math.PI / 2 - front : Math.PI / 2 + g, a1 = front ? Math.PI / 2 + front : Math.PI / 2 + TAU - g;
    for (let j = 0; j <= segs; j++) { const a = lerp(a0, a1, j / segs); pos.push(Math.cos(a) * (rx + off), y, z0 + Math.sin(a) * (rz + off)); uv.push(j / segs, i / n); }
  });
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < segs; j++) { const a = i * (segs + 1) + j, b = a + segs + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (!front) { // weld the shading across the seam when the surface closes
    const nm = g.attributes.normal; for (let i = 0; i < n; i++) { if (gap(rows[i][0]) > 0) continue; const a = i * (segs + 1), b = a + segs; A.set(nm.getX(a) + nm.getX(b), nm.getY(a) + nm.getY(b), nm.getZ(a) + nm.getZ(b)).normalize(); nm.setXYZ(a, A.x, A.y, A.z); nm.setXYZ(b, A.x, A.y, A.z); }
  }
  return g;
};
const resample = (rows, n = 26) => {
  const c = new THREE.CatmullRomCurve3(rows.map((r) => new THREE.Vector3(r[1], r[0], r[2])), false, 'centripetal'), z = (y) => { for (let i = 1; i < rows.length; i++) if (y <= rows[i][0]) return lerp(rows[i - 1][3] ?? 0, rows[i][3] ?? 0, (y - rows[i - 1][0]) / (rows[i][0] - rows[i - 1][0])); return rows.at(-1)[3] ?? 0; };
  return c.getPoints(n).map((p) => [p.y, p.x, p.z, z(p.y)]);
};

export class Character {
  constructor(parent, o) {
    this.o = o; this.root = new THREE.Group(); parent.add(this.root); this.root.scale.setScalar(1);
    const cloth = (c, r = 0.8, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, envMapIntensity: 0.5, side: THREE.DoubleSide, ...x });
    const m = (this.m = { skin: new THREE.MeshPhysicalMaterial({ color: o.skin, roughness: 0.55, sheen: 0.5, sheenColor: '#ff9a70', sheenRoughness: 0.5, envMapIntensity: 0.5 }), shirt: cloth('#d8ccb4'), vest: new THREE.MeshPhysicalMaterial({ color: o.vest, roughness: 0.6, sheen: 1, sheenColor: o.vestSheen, sheenRoughness: 0.45, side: THREE.DoubleSide, envMapIntensity: 0.6 }), trouser: cloth('#1f1a1c'), glove: cloth('#e4dccb', 0.85), hair: cloth(o.hair, 0.42), dark: cloth('#1a1213', 0.4), eye: new THREE.MeshPhysicalMaterial({ color: '#fffaf0', roughness: 0.2, clearcoat: 1 }), pupil: new THREE.MeshPhysicalMaterial({ color: '#17100d', roughness: 0.1, clearcoat: 1 }), blush: new THREE.MeshStandardMaterial({ color: o.blush ?? '#d9694c', roughness: 0.8, transparent: true, opacity: 0.35, depthWrite: false }) });
    const W = o.width ?? 1, bel = o.belly ?? 1, H = (this.H = o.height ?? 1);
    this.waistY = 0.98 * H;

    /* Hips and legs */
    this.hips = new THREE.Group(); this.root.add(this.hips);
    let k = new Kit();
    k.add(m.trouser, surface(resample([[0.74 * H, 0.02, 0.02], [0.78 * H, 0.12 * W, 0.1 * bel], [0.88 * H, 0.162 * W, 0.125 * bel], [1.0 * H, 0.155 * W, 0.118 * bel]])), 0, 0, 0);
    if (o.apron) {
      const ap = cloth(o.apron, 0.9), rows = []; for (let i = 0; i <= 12; i++) { const t = i / 12; rows.push([lerp(0.42, 1.04, t) * H, lerp(0.215, 0.176, t) * W, lerp(0.175, 0.14, t) * bel, 0]); }
      k.add(ap, surface(rows, { front: 1.25, segs: 24 })); k.torus(ap, 0.165, 0.012, 0, 1.02 * H, 0, { rx: Math.PI / 2, s: [1.03 * W, 0.8 * bel, 1.6] });
    } else { k.torus(m.dark, 0.157, 0.014, 0, 0.985 * H, 0, { rx: Math.PI / 2, s: [W, 0.77 * bel, 1.4] }); k.box(mat.brass, 0.034, 0.028, 0.01, 0, 0.985 * H, 0.136 * bel); }
    k.build(this.hips);
    this.legs = [-1, 1].map((s) => { const l = new Limb(m.trouser, (t) => lerp(0.082, 0.056, t) * W, { rings: 14, folds: 0.02 }); this.root.add(l.mesh); const f = new THREE.Group(); this.root.add(f); const sk = new Kit(); sk.ball(m.dark, 0.055, 0, 0.045, 0.05, { s: [0.88, 0.78, 1.75] }); sk.box(m.dark, 0.075, 0.03, 0.06, 0, 0.018, -0.02); sk.build(f); return { l, f, s }; });

    /* Chest */
    this.chest = new THREE.Group(); this.root.add(this.chest); k = new Kit();
    const rows = resample([[-0.1, 0.156 * W, 0.115 * bel], [0, 0.158 * W, 0.12 * bel], [0.14, 0.176 * W, 0.128 * (bel * 0.7 + 0.3)], [0.28, 0.196 * W, 0.128], [0.37, 0.188 * W, 0.112], [0.425, 0.135 * W, 0.088], [0.46, 0.066, 0.062], [0.5, 0.052, 0.054]], 30);
    k.add(m.shirt, surface(rows)); const vr = rows.filter((r) => r[0] < 0.412);
    k.add(m.vest, surface(vr, { off: 0.007, gap: (y) => clamp((y - 0.1) / 0.31) * 0.82 + 0.012, segs: 48 }));
    const front = (y) => { let i = 1; while (i < rows.length - 1 && rows[i][0] < y) i++; const a = rows[i - 1], b = rows[i]; return lerp(a[2], b[2], (y - a[0]) / (b[0] - a[0])); };
    for (const y of [-0.05, 0.01, 0.07]) k.ball(mat.brass, 0.0095, 0, y, front(y) + 0.009, { s: [1, 1, 0.5] });
    for (const s of [-1, 1]) { // lapels
      const pts = []; for (let i = 0; i <= 8; i++) { const y = lerp(0.1, 0.4, i / 8), g = clamp((y - 0.1) / 0.31) * 0.82 + 0.03, a = Math.PI / 2 - s * g; let j = 1; while (j < rows.length - 1 && rows[j][0] < y) j++; pts.push([Math.cos(a) * (rows[j][1] + 0.012), y, Math.sin(a) * (rows[j][2] + 0.012)]); }
      k.tube(m.vest, pts, 0.012, { seg: 6 }); k.ball(m.shirt, 0.075, s * 0.182 * W, 0.355, -0.004, { s: [0.95, 0.95, 0.95] });
      k.box(m.shirt, 0.055, 0.042, 0.012, s * 0.031, 0.468, 0.058, { rz: s * -0.42, rx: -0.35, r: 0.004 });
      k.add(m.bow ?? (m.bow = cloth(o.bow, 0.6)), new THREE.ConeGeometry(0.03, 0.056, 14), s * 0.03, 0.448, 0.078, { rz: s * Math.PI / 2, s: [1, 1, 0.5] });
    }
    k.ball(m.bow, 0.0135, 0, 0.448, 0.083); k.cyl(m.shirt, 0.054, 0.058, 0.035, 0, 0.482, 0.002, { open: true }); k.cyl(m.skin, 0.043, 0.048, 0.12, 0, 0.51, 0.002);
    if (o.watch) k.tube(mat.brass, [[0.012, 0.07, front(0.07) + 0.012], [0.05, 0.03, 0.125], [0.1, 0.055, 0.108]], 0.0035);
    k.build(this.chest);

    /* Head */
    this.head = new THREE.Group(); this.head.position.set(0, 0.56, 0.008); this.chest.add(this.head);
    const f = (this.faceG = new THREE.Group()); f.position.y = 0.12; this.head.add(f); k = new Kit();
    k.ball(m.skin, 1, 0, 0.018, 0, { s: [0.116 * (o.headW ?? 1), 0.138, 0.122], seg: 40, seg2: 28 }); k.ball(m.skin, 1, 0, -0.064, 0.016, { s: [0.085 * (o.jaw ?? 1), 0.076, 0.092], seg: 32, seg2: 20 });
    for (const s of [-1, 1]) { k.ball(m.skin, 0.028, s * 0.117 * (o.headW ?? 1), 0.0, -0.006, { s: [0.45, 1.15, 0.8] }); k.ball(m.blush, 0.027, s * 0.066, -0.032, 0.088, { s: [1, 0.75, 0.35], ry: s * 0.55 }); }
    k.ball(m.skin, 0.03, 0, -0.014, 0.128, { s: o.nose ?? [0.8, 0.95, 1.05] }); o.hairFn?.(k, m); k.build(f);
    this.eyes = [-1, 1].map((s) => {
      const e = new THREE.Group(); e.position.set(s * 0.043, 0.03, 0.0985); e.rotation.y = s * 0.2; e.scale.set(0.029, 0.038, 0.017); f.add(e);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), m.eye), pu = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 14), m.pupil), gl = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), new THREE.MeshBasicMaterial({ color: '#fff' }));
      pu.scale.set(1, 1, 0.42); gl.position.set(0.16, 0.2, 0.42); pu.add(gl);
      const lid = new THREE.Mesh(new THREE.SphereGeometry(1.08, 24, 12, 0, TAU, 0, Math.PI / 2), m.skin), low = lid.clone(); low.rotation.x = Math.PI; e.add(ball, pu, lid, low);
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(o.browR ?? 0.0062, 0.036, 4, 10).rotateZ(Math.PI / 2), m.hair); f.add(brow);
      return { e, pu, lid, low, brow, s };
    });
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(26 * 3), 3)); const mi = []; for (let i = 0; i < 12; i++) mi.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); mg.setIndex(mi);
    this.mouth = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ color: '#4a1614', side: THREE.DoubleSide })); this.mouth.frustumCulled = false; f.add(this.mouth);

    /* Arms. Facing +z, the right hand is on -x. */
    const arm = { sleeve: m.shirt, glove: m.glove, cuff: m.shirt, r: 0.056 * (o.armR ?? 1) };
    this.R = new Arm(this.root, 1, arm); this.L = new Arm(this.root, -1, arm);
    if (o.garter) for (const a of [this.R, this.L]) { a.garter = new THREE.Mesh(new THREE.TorusGeometry(0.062 * (o.armR ?? 1), 0.009, 8, 24), cloth(o.garter, 0.5)); this.root.add(a.garter); }
    this.shoulder = { R: new THREE.Vector3(-0.185 * W, 0.362, -0.004), L: new THREE.Vector3(0.185 * W, 0.362, -0.004) };
    for (const s of ['R', 'L']) { const a = this[s]; a.track.cur.set(a.vec(o.idle(0)[s], a.track.cur)); a.S = v3(); }

    this.bodyT = new Track([0, 0, 0, 0, 0]); // extra lean, twist, side, bob, hip shift
    this.sp = { lean: new Spring(0, 2.1, 0.72), twist: new Spring(0, 2.0, 0.66), side: new Spring(0, 2.0, 0.66), hx: new Spring(0, 1.8, 0.85), hz: new Spring(0, 1.9, 0.85), yaw: new Spring(0, 2.6, 0.72), pitch: new Spring(0, 2.6, 0.72), tilt: new Spring(0, 1.6, 0.55), squash: new Spring(0, 3.4, 0.35) };
    this.look = null; this.held = []; this.blinkT = 2; this.blink = 0; this.talkT = 0; this.mood = { smile: 0.5, open: 0, brow: 0, lids: 0.2 }; this.face = { ...this.mood }; this.t = Math.random() * 9;
    this.stride = 0; this.walkW = 0; this.lastX = 0;
  }
  /** Station-space point into this character's local space. */
  local(p, at) { const r = at ?? { x: this.root.position.x, z: this.root.position.z, ry: this.root.rotation.y }; const x = p[0] - r.x, z = p[2] - r.z, c = Math.cos(-r.ry), s = Math.sin(-r.ry); return [x * c + z * s, p[1] - this.root.position.y, -x * s + z * c]; }
  /** Play hand/body clips together. `ev` is [[time, fn], ...]; `at` = where the feet will be. */
  act({ R, L, body, at }, ev = []) {
    const ps = [], conv = (p) => this.local(p, at); this.lastAct = clock.time;
    if (R) ps.push(this.R.play(R, conv)); if (L) ps.push(this.L.play(L, conv));
    if (body) ps.push(this.bodyT.play(body.map(([t, ...v]) => ({ t, v: [0, 1, 2, 3, 4].map((i) => v[i] ?? 0) }))));
    for (const [t, fn] of ev) clock.wait(t).then(fn);
    return Promise.all(ps);
  }
  get busy() { return !!(this.R.track.keys || this.L.track.keys); }
  handMatrix(side, out = new THREE.Matrix4()) { this.root.updateMatrix(); const h = this[side].hand.obj; h.updateMatrix(); return out.multiplyMatrices(this.root.matrix, h.matrix); }
  /** Carry an object. It eases from wherever it is into the grip, so pick-ups never pop. */
  hold(obj, side, { p, r, blend = 0.1, at = 'pinch' } = {}) {
    this.drop(obj); obj.updateMatrix(); m5.copy(this.handMatrix(side, m4)).invert().multiply(obj.matrix);
    const h = { obj, side, t: 0, blend, p0: v3(), q0: new THREE.Quaternion() }; m5.decompose(h.p0, h.q0, sc);
    if (p) { const a = ANCHOR[at], s = this[side].side; h.p1 = new THREE.Vector3((a[0] + p[0]) * s, a[1] + p[1], a[2] + p[2]); } else h.p1 = h.p0.clone();
    if (r) { const s = this[side].side; h.q1 = new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1] * s, r[2] * s, 'YXZ')); } else h.q1 = h.q0.clone();
    this.held.push(h); return h;
  }
  drop(obj) { this.held = this.held.filter((h) => h.obj !== obj); }
  isHolding(obj) { return this.held.some((h) => h.obj === obj); }
  say(text, dur = Math.min(3.4, 0.9 + text.length * 0.045)) { this.talkT = dur; this.onSay?.(text, dur, this); }
  emote(o, dur = 1.6) { Object.assign(this.mood, o); const id = (this.moodId = {}); clock.wait(dur).then(() => { if (this.moodId === id) this.mood = { smile: 0.5, open: 0, brow: 0, lids: 0.2 }; }); }

  update(dt, viewer) {
    this.t += dt; const t = this.t, sp = this.sp, idle = this.o.idle(t, this);
    this.R.step(dt, idle.R); this.L.step(dt, idle.L); this.bodyT.step(dt, idle.body ?? [0, 0, 0, 0, 0], 4);
    const bt = this.bodyT.cur;

    /* The torso follows the hands: lean and step only as far as the reach needs. */
    let lz = 0, lx = 0; const S0y = this.waistY + 0.362;
    for (const s of ['R', 'L']) { const w = this[s].wrist, x = w.x - this.shoulder[s].x, y = w.y - S0y, z = w.z, d = Math.hypot(x, y, z), e = Math.max(0, d - 0.47); lz += (e * (z + Math.max(0, -y) * 0.25 * Math.sign(z + 0.05))) / d; lx += (e * x) / d; }
    sp.lean.goal = clamp(lz * 1.8, -0.3, 0.64) + bt[0]; sp.hz.goal = clamp(lz * 0.6, -0.1, 0.24); sp.hx.goal = clamp(lx * 0.95, -0.45, 0.45) + bt[4];
    sp.twist.goal = clamp((this.R.wrist.z - this.L.wrist.z) * 0.6, -0.6, 0.6) + bt[1]; sp.side.goal = clamp(-lx * 0.9, -0.35, 0.35) + bt[2];
    for (const k of ['lean', 'twist', 'side', 'hx', 'hz', 'squash']) sp[k].step(dt);

    /* Walk cycle from actual travel */
    const vx = (this.root.position.x - this.lastX) / Math.max(dt, 1e-4); this.lastX = this.root.position.x;
    this.walkW = damp(this.walkW, clamp(Math.abs(vx) / 0.7), 9, dt); this.stride += Math.abs(vx) * dt * 7.2;
    const breathe = Math.sin(t * 1.55), sway = Math.sin(t * 0.63) * 0.012 + Math.tanh(Math.sin(t * 0.27 + 1) * 4) * 0.02 * (1 - this.walkW), bob = bt[3] - Math.abs(Math.sin(this.stride)) * 0.028 * this.walkW + sp.squash.x * 0.04;
    const drop = -Math.max(0, sp.lean.x) * 0.045;
    this.hips.position.set(sp.hx.x + sway, bob + drop, sp.hz.x); this.hips.rotation.y = sp.twist.x * 0.25;
    this.chest.position.set(sp.hx.x + sway, this.waistY + bob + drop, sp.hz.x - 0.01);
    this.chest.rotation.set(sp.lean.x + breathe * 0.006, sp.twist.x, sp.side.x - sway * 1.2 + Math.sin(this.stride) * 0.04 * this.walkW, 'YXZ');
    const sq = 1 + sp.squash.x * 0.09 + breathe * 0.005; this.chest.scale.set(1 / Math.sqrt(sq) + breathe * 0.003, sq, 1 / Math.sqrt(sq) + breathe * 0.007);
    this.chest.updateMatrix();

    const dirL = Math.cos(this.root.rotation.y) * Math.sign(vx || 1);
    this.legs.forEach((g, i) => {
      const ph = this.stride + i * Math.PI, fx = g.s * 0.095 + sp.hx.x * 0.75 + Math.sin(ph) * 0.13 * this.walkW * dirL, fy = Math.max(0, Math.cos(ph)) * 0.075 * this.walkW;
      g.f.position.set(fx, fy, 0.0); g.f.rotation.set(-fy * 2, g.s * 0.22, 0);
      A.set(g.s * 0.082 + this.hips.position.x, 0.86 * this.H + bob + drop, sp.hz.x); B.set(fx, fy + 0.07, -0.005); C.copy(A).lerp(B, 0.42); C.z += 0.05 + this.walkW * 0.05 - drop; const K = (this.k2 ??= v3()).copy(A).lerp(B, 0.62); K.z += 0.03; g.l.set(A, C, K, B);
    });

    /* Arms */
    for (const s of ['R', 'L']) { const a = this[s]; a.S.copy(this.shoulder[s]).applyMatrix4(this.chest.matrix); a.solve(a.S); if (a.garter) { a.garter.position.copy(a.S).lerp(a.elbow, 0.62); a.garter.quaternion.setFromUnitVectors(A.set(0, 0, 1), B.subVectors(a.elbow, a.S).normalize()); } }

    /* Head and eyes: eyes lead, head follows on a spring */
    const target = this.look ?? viewer;
    if (target) {
      const q = this.root.parent.worldToLocal(PT.copy(target)), p = this.local([q.x, q.y, q.z]), hx = this.chest.position.x + sp.lean.x * 0, hy = this.waistY + 0.68;
      const dx = p[0] - hx, dy = p[1] - hy, dz = p[2] - this.chest.position.z - Math.sin(sp.lean.x) * 0.6, yaw = Math.atan2(dx, Math.max(dz, 0.02)), pitch = -Math.atan2(dy, Math.hypot(dx, dz));
      sp.yaw.goal = clamp(yaw * 0.86 - sp.twist.x * 0.9, -1.05, 1.05); sp.pitch.goal = clamp(pitch * 0.8 - sp.lean.x * 0.85, -0.65, 0.6);
      this.ex = damp(this.ex ?? 0, clamp((yaw - sp.twist.x - sp.yaw.x) * 1.5, -0.6, 0.6), 18, dt); this.ey = damp(this.ey ?? 0, clamp((pitch - sp.lean.x - sp.pitch.x) * -1.3, -0.5, 0.5), 18, dt);
    }
    sp.tilt.goal = this.tilt ?? Math.sin(t * 0.41) * 0.025; sp.yaw.step(dt); sp.pitch.step(dt); sp.tilt.step(dt);
    const talk = this.talkT > 0 ? Math.max(0, Math.sin(t * 19) * 0.5 + Math.sin(t * 11.3) * 0.4 + 0.25) : 0; this.talkT -= dt;
    this.head.rotation.set(sp.pitch.x + breathe * 0.006 - talk * 0.05, sp.yaw.x, sp.tilt.x, 'YXZ');
    this.blinkT -= dt; if (this.blinkT < 0) { this.blinkT = 1.6 + Math.random() * 3.6; this.blink = 1; } this.blink = Math.max(0, this.blink - dt * 6.5);
    for (const q in this.face) this.face[q] = damp(this.face[q], this.mood[q], 12, dt);
    const F = this.face, bl = Math.sin(this.blink * Math.PI), lidK = clamp(Math.max(F.lids, bl));
    for (const e of this.eyes) {
      const lx = (this.ex ?? 0) * 0.62, ly = (this.ey ?? 0) * 0.6; e.pu.position.set(lx, ly, Math.sqrt(Math.max(0.05, 1 - lx * lx - ly * ly)) * 0.93);
      e.lid.rotation.x = lerp(-0.95, 0.42, lidK); e.low.rotation.x = Math.PI + lerp(0.95, 0.4, clamp(bl * 0.6 + Math.max(0, F.smile - 0.6)));
      e.brow.position.set(e.s * 0.046, 0.082 + F.brow * 0.02 - bl * 0.003, 0.111); e.brow.rotation.set(0, e.s * 0.38, e.s * (-0.14 + F.brow * -0.12 + (this.o.browTilt ?? 0)));
    }
    const op = clamp(F.open + talk * 0.7), w = (0.034 + F.smile * 0.013) * (1 - op * 0.22), mp = this.mouth.geometry.attributes.position;
    for (let i = 0; i <= 12; i++) { const u = i / 6 - 1, x = u * w, y = -0.074 + (u * u - 0.4) * 0.02 * F.smile, z = 0.1105 - x * x * 7 + (y + 0.074) * 0.2; mp.setXYZ(i * 2, x, y + 0.0022, z); mp.setXYZ(i * 2 + 1, x, y - 0.0025 - op * 0.03 * (1 - u * u), z - op * 0.006 * (1 - u * u)); }
    mp.needsUpdate = true;

    /* Carried objects */
    for (const h of this.held) {
      h.t += dt; const k = h.blend ? smooth(h.t / h.blend) : 1; A.copy(h.p0).lerp(h.p1, k); qb.copy(h.q0).slerp(h.q1, k);
      m5.multiplyMatrices(this.handMatrix(h.side, m4), new THREE.Matrix4().compose(A, qb, sc.set(1, 1, 1))); sc.copy(h.obj.scale); m5.decompose(h.obj.position, h.obj.quaternion, B); h.obj.scale.copy(sc);
    }
  }
}

/* ---------- The staff ---------- */
const tash = (k, m, pts, r, tip) => { for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x * s, y, z))); for (let i = 0; i <= 14; i++) { const t = i / 14, p = c.getPoint(t); k.ball(m.hair, lerp(r, tip, t ** 1.4), p.x, p.y, p.z, { seg: 10, seg2: 8 }); } } };
export const CAST = {
  marguerite: { name: 'Marguerite', skin: '#e0a37c', vest: '#1c5a4b', vestSheen: '#5fc4a2', bow: '#b3282d', hair: '#4a2013', width: 0.92, height: 0.97, armR: 0.9, blush: '#d9553f', browTilt: 0.02, headW: 0.98, jaw: 0.92, nose: [0.62, 0.8, 0.85],
    hairFn: (k, m) => {
      const g = 2.35; k.add(m.hair, new THREE.SphereGeometry(1, 40, 24, Math.PI / 2 + g / 2, TAU - g, 0, Math.PI * 0.74), 0, 0.02, -0.008, { s: [0.138, 0.158, 0.142] });
      k.add(m.hair, new THREE.SphereGeometry(1, 40, 14, 0, TAU, 0, Math.PI * 0.33), 0, 0.02, -0.004, { s: [0.138, 0.158, 0.144], rx: 0.12 });
      for (const s of [-1, 1]) { k.ball(m.hair, 0.034, s * 0.113, -0.058, 0.036, { s: [0.75, 1.15, 1.1] }); k.ball(m.hair, 0.024, s * 0.103, -0.066, 0.066, { s: [0.8, 0.8, 1] }); k.ball(mat.brass, 0.0085, s * 0.121, -0.096, 0.024); }
      k.ball(m.hair, 0.05, 0.052, 0.113, 0.066, { s: [1.35, 0.55, 0.95], rz: -0.45 }); k.ball(m.hair, 0.045, -0.055, 0.112, 0.062, { s: [1.2, 0.55, 0.95], rz: 0.45 });
      k.ball(m.bow, 0.017, 0.128, 0.045, 0.05); for (let i = 0; i < 5; i++) k.ball(m.bow, 0.013, 0.13, 0.045 + Math.sin(i * 1.257) * 0.019, 0.05 + Math.cos(i * 1.257) * 0.019);
    } },
  basil: { name: 'Basil', skin: '#c98a63', vest: '#6d1c26', vestSheen: '#e0666a', bow: '#1b1718', hair: '#191314', width: 0.93, height: 1.05, belly: 0.94, headW: 0.93, jaw: 0.95, nose: [0.7, 1.25, 1.35], watch: true, browTilt: -0.06,
    hairFn: (k, m) => { k.add(m.hair, new THREE.SphereGeometry(1, 40, 18, 0, TAU, 0, Math.PI * 0.46), 0, 0.018, -0.014, { s: [0.119, 0.153, 0.135], rx: -0.44 }); for (const s of [-1, 1]) { k.ball(m.hair, 0.05, s * 0.036, 0.122, 0.06, { s: [1.05, 0.5, 1.1], rz: s * -0.3, rx: 0.3 }); k.ball(m.hair, 0.014, s * 0.107, 0.012, 0.022, { s: [0.55, 2.3, 1.1] }); } tash(k, m, [[0.004, -0.048, 0.121], [0.024, -0.051, 0.115], [0.044, -0.046, 0.104]], 0.0058, 0.0022); } },
  otto: { name: 'Otto', skin: '#dba07e', vest: '#3b2f4c', vestSheen: '#9b84c4', bow: '#c08a2e', hair: '#7c4a22', width: 1.14, height: 1.0, belly: 1.3, armR: 1.14, headW: 1.08, jaw: 1.2, nose: [1.05, 0.9, 1.05], apron: '#e8dcc0', garter: '#8e1f22', browR: 0.009,
    hairFn: (k, m) => { const g = 2.1; k.add(m.hair, new THREE.SphereGeometry(1, 36, 10, Math.PI / 2 + g / 2, TAU - g, Math.PI * 0.42, Math.PI * 0.26), 0, 0.018, -0.004, { s: [0.133, 0.146, 0.131] }); for (const s of [-1, 1]) k.ball(m.hair, 0.022, s * 0.116, -0.008, 0.03, { s: [0.6, 1.7, 0.9] }); tash(k, m, [[0.002, -0.046, 0.128], [0.036, -0.058, 0.121], [0.07, -0.056, 0.099], [0.093, -0.03, 0.09], [0.09, -0.012, 0.093]], 0.0165, 0.004); } },
  celestine: { name: 'Celestine', skin: '#b9774f', vest: '#3b1f4f', vestSheen: '#a878cf', bow: '#c99335', hair: '#c4beb6', width: 0.95, height: 1.0, belly: 1.02, armR: 0.92, blush: '#b9492f', browTilt: -0.03, headW: 1.0, jaw: 0.96, nose: [0.72, 0.85, 0.95],
    hairFn: (k, m) => {
      const g = 2.2; k.add(m.hair, new THREE.SphereGeometry(1, 40, 20, Math.PI / 2 + g / 2, TAU - g, 0, Math.PI * 0.62), 0, 0.022, -0.008, { s: [0.13, 0.15, 0.138] }); k.add(m.hair, new THREE.SphereGeometry(1, 40, 14, 0, TAU, 0, Math.PI * 0.31), 0, 0.022, -0.004, { s: [0.13, 0.152, 0.14], rx: 0.05 });
      k.ball(m.hair, 0.062, 0, 0.176, -0.062, { s: [1.1, 0.92, 1.05] }); k.torus(m.bow, 0.044, 0.008, 0, 0.142, -0.05, { rx: Math.PI / 2 - 0.35 });
      for (const s of [-1, 1]) { k.ball(m.hair, 0.036, s * 0.062, 0.128, 0.068, { s: [1.35, 0.85, 0.95], rz: s * -0.5 }); k.ball(m.hair, 0.026, s * 0.108, 0.07, 0.046, { s: [0.7, 1.5, 1] }); k.ball(m.shirt, 0.0095, s * 0.12, -0.04, 0.004);
        k.torus(mat.brass, 0.0375, 0.0027, s * 0.0455, 0.03, 0.121, { ry: s * 0.2, seg: 32 }); k.tube(mat.brass, [[s * 0.083, 0.034, 0.113], [s * 0.112, 0.034, 0.07], [s * 0.122, 0.026, -0.004]], 0.0022, { seg: 6 }); }
      k.tube(mat.brass, [[-0.009, 0.034, 0.129], [0, 0.039, 0.132], [0.009, 0.034, 0.129]], 0.0025, { seg: 6 });
    } },
  /* waved blonde bob, red earrings and a clerk's green eyeshade */
  lucille: { name: 'Lucille', skin: '#e6ae8c', vest: '#23466b', vestSheen: '#7fb0dd', bow: '#b3282d', hair: '#d9a441', width: 0.93, height: 0.98, belly: 1.0, armR: 0.9, garter: '#1b1718', blush: '#e0604a', browTilt: 0.05, headW: 0.99, jaw: 0.9, nose: [0.6, 0.78, 0.85],
    hairFn: (k, m) => {
      const g = 2.3; k.add(m.hair, new THREE.SphereGeometry(1, 40, 24, Math.PI / 2 + g / 2, TAU - g, 0, Math.PI * 0.72), 0, 0.02, -0.01, { s: [0.141, 0.156, 0.146] }); k.add(m.hair, new THREE.SphereGeometry(1, 40, 14, 0, TAU, 0, Math.PI * 0.32), 0, 0.022, -0.006, { s: [0.137, 0.157, 0.142], rx: 0.06 });
      for (const s of [-1, 1]) { for (const [x, y, z, r] of [[0.121, 0.05, 0.034, 0.028], [0.13, 0.008, 0.026, 0.031], [0.127, -0.038, 0.022, 0.034], [0.112, -0.076, 0.03, 0.028]]) k.ball(m.hair, r, s * x, y, z, { s: [0.75, 0.95, 1.15] }); k.ball(m.bow, 0.0125, s * 0.123, -0.098, 0.045); }
      const v = (m.visor = new THREE.MeshPhysicalMaterial({ color: '#1f8f4f', transparent: true, opacity: 0.66, roughness: 0.15, clearcoat: 1, side: THREE.DoubleSide, envMapIntensity: 0.9 })); k.add(v, new THREE.RingGeometry(0.118, 0.222, 40, 3, Math.PI * 1.02, Math.PI * 0.96).rotateX(-Math.PI / 2), 0, 0.13, 0.004, { rx: 0.36 }); k.torus(m.dark, 0.139, 0.0095, 0, 0.12, -0.002, { rx: Math.PI / 2 + 0.05, s: [0.99, 1.0, 1.5], seg: 48 });
    } },
};
