import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();

/** Box-project UVs in metres so grain and patterns keep one scale everywhere. */
export function boxUV(geo, tile = 1, grain = true) {
  geo.computeBoundingBox();
  const size = geo.boundingBox.getSize(new THREE.Vector3());
  const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
  const long = size.x >= size.y && size.x >= size.z ? 0 : size.y >= size.z ? 1 : 2;
  const off = grain ? ((size.x * 7.13 + size.y * 3.71 + size.z * 5.3) % 1) : 0;
  for (let i = 0; i < pos.count; i++) {
    const n = [Math.abs(nor.getX(i)), Math.abs(nor.getY(i)), Math.abs(nor.getZ(i))];
    const ax = n[0] > n[1] && n[0] > n[2] ? 0 : n[1] > n[2] ? 1 : 2;
    const p = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    let a = ax === 0 ? 2 : 0, b = ax === 1 ? 2 : 1;
    if (grain && b === long) [a, b] = [b, a];
    uv.setXY(i, p[a] / tile + off, p[b] / tile + off);
  }
  return geo;
}

/* A box with small bevels: 44 triangles, where a rounded one takes 300. Its flat sides keep straight normals, so the bevels catch the light as if they were round. */
const BEVEL = (() => {
  const c = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) c.push([x, y, z]); const id = (i, a) => i * 3 + a, idx = [], pos = (i, a) => c[i].map((s, k) => s * (k === a ? 1 : 0.9));
  const tri = (p, q, r) => { const [a, b, d] = [p, q, r].map((v) => pos(Math.floor(v / 3), v % 3)), u = b.map((x, i) => x - a[i]), w = d.map((x, i) => x - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; idx.push(...(n[0] * (a[0] + b[0] + d[0]) + n[1] * (a[1] + b[1] + d[1]) + n[2] * (a[2] + b[2] + d[2]) > 0 ? [p, q, r] : [p, r, q])); };
  const near = (i, k) => c.findIndex((d) => d.every((s, j) => (j === k ? s === -c[i][j] : s === c[i][j])));
  for (let i = 0; i < 8; i++) tri(id(i, 0), id(i, 1), id(i, 2));
  for (let a = 0; a < 3; a++) { const e = [0, 1, 2].filter((k) => k !== a); for (const s of [-1, 1]) { const i = c.findIndex((d) => d[a] === s && d[e[0]] < 0 && d[e[1]] < 0), j = near(i, e[0]), k = near(i, e[1]), l = near(j, e[1]); tri(id(i, a), id(j, a), id(l, a)); tri(id(i, a), id(l, a), id(k, a)); } }
  for (let a = 0; a < 3; a++) { const e = [0, 1, 2].filter((k) => k !== a); for (let i = 0; i < 8; i++) if (c[i][a] < 0) { const j = near(i, a); tri(id(i, e[0]), id(j, e[0]), id(j, e[1])); tri(id(i, e[0]), id(j, e[1]), id(i, e[1])); } }
  return { c, idx };
})();
function bevelBox(w, h, d, r) {
  const H = [w / 2, h / 2, d / 2], p = new Float32Array(72), n = new Float32Array(72), uv = new Float32Array(48); let o = 0;
  for (const s of BEVEL.c) for (let a = 0; a < 3; a++, o++) { for (let k = 0; k < 3; k++) { p[o * 3 + k] = s[k] * (k === a ? H[k] : H[k] - r); n[o * 3 + k] = k === a ? s[k] : 0; } const [x, y, z] = [0, 1, 2].map((k) => p[o * 3 + k] / (2 * H[k])); uv[o * 2] = 0.5 + (a === 0 ? -s[0] * z : a === 1 ? x : s[2] * x); uv[o * 2 + 1] = 0.5 + (a === 1 ? -s[1] * z : y); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(BEVEL.idx); return g;
}

/** Collects static geometry and merges it per material, so a detailed room stays cheap to draw. */
export class Kit {
  constructor() { this.bins = new Map(); this.stack = [new THREE.Matrix4()]; }
  at(x, y, z, ry = 0, fn) {
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
    this.stack.push(this.stack.at(-1).clone().multiply(m)); fn(this); this.stack.pop(); return this;
  }
  add(mat, geo, x = 0, y = 0, z = 0, o = {}) {
    if (mat.userData.tile) boxUV(geo, mat.userData.tile, mat.userData.grain !== false);
    if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i));
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    const s = o.s ?? 1;
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')), Array.isArray(s) ? S.set(...s) : S.setScalar(s));
    geo.applyMatrix4(M.premultiply(this.stack.at(-1)));
    if (!this.bins.has(mat)) this.bins.set(mat, []);
    this.bins.get(mat).push(geo);
    return this;
  }
  box(mat, w, h, d, x, y, z, o = {}) {
    const r = Math.min(o.r ?? 0.008, w / 2.01, h / 2.01, d / 2.01);
    return this.add(mat, r > 0.0005 && r <= 0.022 && (o.seg ?? 2) <= 3 ? bevelBox(w, h, d, r) : r > 0.0005 ? new RoundedBoxGeometry(w, h, d, o.seg ?? 2, r) : new THREE.BoxGeometry(w, h, d), x, y, z, o);
  }
  cyl(mat, rt, rb, h, x, y, z, o = {}) { return this.add(mat, new THREE.CylinderGeometry(rt, rb, h, o.seg ?? 20, 1, !!o.open), x, y, z, o); }
  ball(mat, r, x, y, z, o = {}) { return this.add(mat, new THREE.SphereGeometry(r, o.seg ?? 18, o.seg2 ?? 12), x, y, z, o); }
  torus(mat, R, r, x, y, z, o = {}) { return this.add(mat, new THREE.TorusGeometry(R, r, o.seg2 ?? 8, o.seg ?? 32, o.arc ?? Math.PI * 2), x, y, z, o); }
  lathe(mat, pts, x, y, z, o = {}) { return this.add(mat, new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), o.seg ?? 28), x, y, z, o); }
  tube(mat, pts, r, o = {}) { return this.add(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), !!o.closed), o.len ?? 24, r, o.seg ?? 8, !!o.closed), o.x ?? 0, o.y ?? 0, o.z ?? 0, o); }
  build(parent, { cast = true, receive = true } = {}) {
    for (const [mat, geos] of this.bins) {
      const m = new THREE.Mesh(mergeGeometries(geos), mat);
      m.castShadow = cast && !mat.transparent && !mat.userData.noCast; m.receiveShadow = receive;
      m.matrixAutoUpdate = false; m.updateMatrix(); parent.add(m);
      geos.forEach((g) => g.dispose());
    }
    this.bins.clear(); return this;
  }
}
