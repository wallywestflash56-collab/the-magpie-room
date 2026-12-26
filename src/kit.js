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

/** Collects static geometry and merges it per material, so a detailed room stays cheap to draw. */
export class Kit {
  constructor() { this.bins = new Map(); this.stack = [new THREE.Matrix4()]; }
  at(x, y, z, ry = 0, fn) {
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
    this.stack.push(this.stack.at(-1).clone().multiply(m)); fn(this); this.stack.pop(); return this;
  }
  add(mat, geo, x = 0, y = 0, z = 0, o = {}) {
    if (mat.userData.tile) boxUV(geo, mat.userData.tile, mat.userData.grain !== false);
    if (geo.index) geo = geo.toNonIndexed();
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
    return this.add(mat, r > 0.0005 ? new RoundedBoxGeometry(w, h, d, o.seg ?? 2, r) : new THREE.BoxGeometry(w, h, d), x, y, z, o);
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
