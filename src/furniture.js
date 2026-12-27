// The loose furniture and soft furnishings. Each piece is built round the origin, facing +z, and placed with kit.at().
import * as THREE from 'three';
import { mat } from './materials.js';
import * as T from './textures.js';
import { TAU, seeded } from './util.js';

const { PI, sin, cos, abs } = Math;
const std = (o) => new THREE.MeshStandardMaterial(o);
/** Materials only the furniture uses, made on first use. */
export const cloth = {
  get hide() { return (mat.hide ??= std({ color: '#1f4a3a', roughness: 0.4, bumpMap: T.noiseBump(8, 30000), bumpScale: 0.5 })); },
  get prism() { return (mat.prism ??= std({ color: '#fff4de', roughness: 0.08, metalness: 0.15, envMapIntensity: 2.2, emissive: '#ffcf8a', emissiveIntensity: 0.22 })); },
  get rope() { return (mat.rope ??= std({ color: '#c79a4b', roughness: 0.75 })); },
  get shade() { return (mat.linen ??= std({ color: '#ffe2b0', emissive: '#ffb765', emissiveIntensity: 0.75, roughness: 0.9, side: THREE.DoubleSide })); },
  get glaze() { return (mat.glaze ??= new THREE.MeshPhysicalMaterial({ color: '#174f4a', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 })); },
  get marble() { if (!mat.marble) { mat.marble = std({ map: T.marble(), roughness: 0.28, envMapIntensity: 0.9 }); mat.marble.userData.tile = 0.9; mat.marble.userData.grain = false; } return mat.marble; },
};

/** Deep-buttoned upholstery: real folds, with the places its buttons go. */
function buttoned(w, h, nx, ny, puff, bend = 0, N = 40) {
  const g = new THREE.PlaneGeometry(w, h, N, N), p = g.attributes.position, buttons = [];
  const z = (u, v) => { const a = PI * (u * nx + v * ny), b = PI * (u * nx - v * ny), e = Math.max(abs(u - 0.5), abs(v - 0.5)) * 2; return puff * abs(sin(a) * sin(b)) ** 0.42 * (1 - e ** 10) - 0.05 * e ** 8 + bend * (2 * u - 1) ** 2; };
  for (let i = 0; i < p.count; i++) p.setZ(i, z(p.getX(i) / w + 0.5, p.getY(i) / h + 0.5));
  g.computeVertexNormals();
  for (let i = 1; i < nx * 2; i++) for (let j = 1; j < ny * 2; j++) if ((i + j) % 2 === 0) { const u = i / 2 / nx, v = j / 2 / ny; if (u < 0.93 && u > 0.07 && v < 0.95 && v > 0.05) buttons.push([(u - 0.5) * w, (v - 0.5) * h, bend * (2 * u - 1) ** 2 + 0.004]); }
  return { g, buttons };
}
const leg = [[0, 0.13], [0.03, 0.13], [0.033, 0.115], [0.024, 0.1], [0.031, 0.075], [0.027, 0.045], [0.017, 0.02], [0.02, 0.008], [0.017, 0], [0, 0]];

/** A wing chair in buttoned green leather, with brass nails. */
export function wingChair(k) {
  const L = cloth.hide, B = mat.brass;
  for (const s of [-1, 1]) for (const z of [-0.3, 0.33]) k.lathe(z > 0 ? mat.mahog : mat.walnut, leg, s * 0.32, 0, z);
  k.box(L, 0.74, 0.17, 0.72, 0, 0.215, 0.01, { r: 0.05, seg: 4 }); k.box(L, 0.545, 0.15, 0.6, 0, 0.365, 0.085, { r: 0.062, seg: 5 });
  k.tube(L, [[-0.25, 0.415, 0.375], [0, 0.42, 0.383], [0.25, 0.415, 0.375]], 0.0075, { seg: 6 });
  k.at(0, 0, 0, 0, () => {
    k.box(L, 0.66, 0.86, 0.14, 0, 0.73, -0.33, { r: 0.06, seg: 4, rx: -0.13 });
    const { g, buttons } = buttoned(0.58, 0.74, 3, 3.5, 0.045, 0.035), tilt = -0.13, y0 = 0.79, z0 = -0.258;
    k.add(L, g, 0, y0, z0, { rx: tilt }); for (const [x, y, z] of buttons) k.ball(L, 0.0115, x, y0 + y * cos(tilt) - z * sin(tilt), z0 + y * sin(tilt) + z, { s: [1, 1, 0.55], seg: 10, seg2: 6 });
    k.cyl(L, 0.062, 0.062, 0.6, 0, 1.155, -0.4, { rz: PI / 2, seg: 18 }); for (const s of [-1, 1]) k.ball(L, 0.062, s * 0.3, 1.155, -0.4);
  });
  const wing = new THREE.Shape(); wing.moveTo(-0.38, 0.6); wing.lineTo(-0.44, 1.13); wing.quadraticCurveTo(-0.4, 1.21, -0.3, 1.13); wing.quadraticCurveTo(-0.13, 1.05, -0.15, 0.86); wing.quadraticCurveTo(-0.16, 0.74, -0.05, 0.62); wing.closePath();
  for (const s of [-1, 1]) {
    k.add(L, new THREE.ExtrudeGeometry(wing, { depth: 0.035, bevelThickness: 0.022, bevelSize: 0.022, bevelSegments: 4, curveSegments: 14 }), s * 0.335 + 0.0175, 0, 0, { ry: -PI / 2 });
    k.box(L, 0.12, 0.34, 0.68, s * 0.335, 0.42, 0.02, { r: 0.045, seg: 4 }); k.cyl(L, 0.082, 0.082, 0.7, s * 0.35, 0.6, 0.025, { rx: PI / 2, seg: 24 }); k.ball(L, 0.082, s * 0.35, 0.6, 0.375, { s: [1, 1, 0.22], seg: 24 });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; k.ball(B, 0.006, s * 0.35 + sin(a) * 0.066, 0.6 + cos(a) * 0.066, 0.388, { seg: 6, seg2: 4 }); } k.ball(B, 0.012, s * 0.35, 0.6, 0.392, { s: [1, 1, 0.5], seg: 10, seg2: 6 });
  }
  for (let i = 0; i < 23; i++) k.ball(B, 0.0058, -0.33 + i * 0.03, 0.158, 0.372, { seg: 6, seg2: 4 });
}

/** A small marble-topped table on three feet, with a lamp and something to read. */
export function lampTable(k) {
  const W = mat.walnut, y = 0.6;
  k.lathe(W, [[0, 0.57], [0.09, 0.57], [0.035, 0.53], [0.024, 0.47], [0.043, 0.41], [0.05, 0.36], [0.036, 0.3], [0.024, 0.27], [0.04, 0.23], [0.042, 0.17], [0, 0.15]], 0, 0, 0);
  for (let i = 0; i < 3; i++) k.at(0, 0, 0, (i * TAU) / 3, () => { k.tube(W, [[0, 0.21, 0.02], [0, 0.2, 0.1], [0, 0.09, 0.17], [0, 0.03, 0.25]], 0.017); k.ball(W, 0.024, 0, 0.024, 0.255, { s: [1, 0.9, 1.3] }); });
  k.cyl(cloth.marble, 0.27, 0.27, 0.022, 0, y - 0.011, 0, { seg: 44 }); k.torus(mat.brass, 0.27, 0.0085, 0, y - 0.012, 0, { rx: PI / 2, seg: 48 });
  k.lathe(cloth.glaze, [[0, 0.21], [0.018, 0.21], [0.022, 0.19], [0.055, 0.15], [0.063, 0.11], [0.045, 0.05], [0.03, 0.025], [0, 0.025]], -0.06, y, -0.04, { seg: 32 }); k.lathe(mat.brass, [[0, 0.027], [0.043, 0.025], [0.05, 0.012], [0.053, 0], [0, 0]], -0.06, y, -0.04); k.cyl(mat.brass, 0.007, 0.007, 0.1, -0.06, y + 0.25, -0.04);
  const shade = new THREE.CylinderGeometry(0.075, 0.15, 0.17, 72, 1, true), p = shade.attributes.position; for (let i = 0; i < p.count; i++) if (i % 2) { p.setX(i, p.getX(i) * 0.965); p.setZ(i, p.getZ(i) * 0.965); } shade.computeVertexNormals(); k.add(cloth.shade, shade, -0.06, y + 0.345, -0.04);
  k.torus(cloth.rope, 0.15, 0.0045, -0.06, y + 0.26, -0.04, { rx: PI / 2 }); k.torus(cloth.rope, 0.075, 0.0035, -0.06, y + 0.43, -0.04, { rx: PI / 2 });
  k.at(0.11, y, 0.09, 0.5, () => { k.box(mat.leather, 0.13, 0.026, 0.18, 0, 0.013, 0, { r: 0.004 }); k.box(mat.paper, 0.122, 0.018, 0.174, 0.006, 0.013, 0, { r: 0 }); });
}

/** Heavy velvet: two gathered curtains held back with cord, under a draped swag. Local origin = middle of a window `W` by `H`. */
export function curtains(k, W, H, floor) {
  const top = H / 2 + 0.17, bottom = -floor + 0.03, tall = top - bottom, V = mat.velvet, folds = 9;
  for (const s of [-1, 1]) {
    const w = 0.46, x0 = s * (W / 2 + 0.2), g = new THREE.PlaneGeometry(1, 1, 90, 34), p = g.attributes.position, vt = 0.4;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5, pinch = Math.exp(-(((v - vt) / 0.13) ** 2)), wide = 1 - 0.58 * pinch + (v < vt ? 0.12 * (1 - v / vt) : 0), depth = 0.034 * (1 - 0.45 * pinch) * (0.75 + 0.25 * sin(u * 17 + 2)); p.setXYZ(i, x0 + s * (0.02 + pinch * 0.075) + (u - 0.5) * w * wide, bottom + v * tall, 0.1 + depth * sin(u * TAU * folds + 0.7 * sin(v * 3)) + 0.02 * pinch); }
    g.computeVertexNormals(); k.add(V, g); const ty = bottom + vt * tall, tx = x0 + s * 0.095;
    k.torus(cloth.rope, 0.105, 0.011, tx, ty, 0.105, { rx: PI / 2 + 0.12, s: [1, 0.62, 1], seg: 28 }); k.lathe(cloth.rope, [[0, 0.11], [0.012, 0.1], [0.02, 0.082], [0.012, 0.068], [0.021, 0.055], [0.026, 0], [0, 0]], tx - s * 0.05, ty - 0.13, 0.175, { seg: 14 });
  }
  const g = new THREE.PlaneGeometry(1, 1, 80, 22), p = g.attributes.position, span = W + 0.86; // two swags, meeting in the middle
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = 0.5 - p.getY(i), q = (u * 2) % 1, sag = sin(PI * (u === 1 ? 1 : q)); p.setXYZ(i, (u - 0.5) * span, top + 0.05 - v * (0.13 + 0.2 * sag), 0.165 + 0.03 * sin(v * 24) * (0.35 + 0.65 * sag) + 0.02 * sag); }
  g.computeVertexNormals(); k.add(V, g); const hem = []; for (let i = 0; i <= 40; i++) { const u = i / 40, sag = sin(PI * ((u * 2) % 1)); hem.push([(u - 0.5) * span, top + 0.05 - (0.13 + 0.2 * sag), 0.168 + 0.02 * sag]); } k.tube(cloth.rope, hem, 0.0085, { len: 90, seg: 6 });
  k.box(mat.walnut, span + 0.08, 0.1, 0.2, 0, top + 0.09, 0.1, { r: 0.018 }); k.box(mat.brass, span + 0.09, 0.012, 0.205, 0, top + 0.05, 0.1, { r: 0.004 });
}

/** A kentia palm in a glazed pot: arching stems, each with its row of leaflets. */
export function palm(k, seed, size = 1) {
  const r = seeded(seed), y0 = 0.42;
  k.lathe(cloth.glaze, [[0, 0.4], [0.165, 0.4], [0.2, 0.42], [0.205, 0.405], [0.185, 0.385], [0.2, 0.28], [0.18, 0.12], [0.12, 0.04], [0.13, 0.02], [0.13, 0], [0, 0]], 0, 0, 0, { seg: 36 }); k.torus(mat.brass, 0.188, 0.006, 0, 0.375, 0, { rx: PI / 2, seg: 36 }); k.cyl(mat.soot, 0.17, 0.17, 0.01, 0, 0.404, 0, { seg: 24 });
  const pos = [], idx = [], uv = [], A = new THREE.Vector3(), B = new THREE.Vector3(), S = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let f = 0; f < 11; f++) {
    const a = f * 2.4 + r() * 0.4, L = (0.95 + r() * 0.45) * size, lean = 0.22 + (f / 11) * 0.62, pts = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8, out = L * (sin(lean) * t + 0.34 * t * t * t), h = L * (cos(lean) * t - 0.36 * lean * t ** 3); pts.push(new THREE.Vector3(cos(a) * out, y0 + h, sin(a) * out)); }
    const c = new THREE.CatmullRomCurve3(pts); k.add(mat.leaf, new THREE.TubeGeometry(c, 10, 0.0065 * size, 5));
    for (let i = 0; i < 15; i++) for (const s of [-1, 1]) {
      const t = 0.34 + (i / 15) * 0.65, q = c.getPoint(t), d = c.getTangent(t); S.crossVectors(d, up).normalize().multiplyScalar(s); const len = (0.25 * sin(PI * (0.16 + 0.8 * (i / 15))) + 0.05) * size, dir = A.copy(S).multiplyScalar(0.8).addScaledVector(d, 0.62).normalize(), wide = B.copy(d).multiplyScalar(0.013 * size), o = pos.length / 3;
      for (let j = 0; j <= 3; j++) { const u = j / 3, w = [0.55, 1, 0.8, 0][j], droop = -0.5 * len * u * u - 0.03 * u; pos.push(q.x + dir.x * len * u + wide.x * w, q.y + dir.y * len * u + wide.y * w + droop, q.z + dir.z * len * u + wide.z * w, q.x + dir.x * len * u - wide.x * w, q.y + dir.y * len * u - wide.y * w + droop, q.z + dir.z * len * u - wide.z * w); uv.push(0, u, 1, u); if (j < 3) idx.push(o + j * 2, o + j * 2 + 1, o + j * 2 + 2, o + j * 2 + 1, o + j * 2 + 3, o + j * 2 + 2); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); k.add(mat.leaf, g);
}

/** A bentwood coat stand: someone's hat, scarf and umbrella. */
export function coatStand(k) {
  const W = mat.mahog; k.lathe(W, [[0, 1.9], [0.022, 1.89], [0.03, 1.865], [0.02, 1.84], [0.021, 0.5], [0.026, 0.3], [0, 0.28]], 0, 0, 0);
  for (let i = 0; i < 4; i++) k.at(0, 0, 0, (i * TAU) / 4 + 0.4, () => { k.tube(W, [[0, 0.52, 0.02], [0, 0.4, 0.13], [0, 0.2, 0.17], [0, 0.03, 0.27]], 0.0145); k.tube(W, [[0, 1.55, 0.018], [0, 1.6, 0.12], [0, 1.73, 0.17], [0, 1.82, 0.12], [0, 1.79, 0.075]], 0.0115); k.tube(W, [[0, 1.5, 0.018], [0, 1.45, 0.08], [0, 1.5, 0.13], [0, 1.545, 0.11]], 0.009); });
  k.torus(W, 0.165, 0.01, 0, 0.36, 0, { rx: PI / 2, seg: 36 });
  k.lathe(mat.black, [[0, 0.115], [0.04, 0.108], [0.075, 0.118], [0.088, 0.1], [0.092, 0.012], [0.13, 0.004], [0.16, 0.016], [0.163, 0.01], [0.13, -0.004], [0, -0.004]], 0.06, 1.825, 0.14, { rz: -0.16, rx: 0.22, s: [0.92, 1, 1.08], seg: 36 }); k.cyl(mat.leather, 0.0945, 0.0955, 0.03, 0.063, 1.845, 0.146, { rz: -0.16, rx: 0.22, s: [0.92, 1, 1.08], seg: 36 });
  for (const [x, z, l] of [[0.145, 0.028, 0.72], [0.158, -0.028, 0.55]]) { const g = new THREE.BoxGeometry(0.02, l, 0.1, 1, 14, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + 0.008 * sin(p.getZ(i) * 90) + 0.012 * sin(p.getY(i) * 9)); g.computeVertexNormals(); k.add(mat.wool ??= std({ color: '#b08a45', roughness: 1 }), g, x, 1.76 - l / 2, z); }
  k.at(-0.09, 0.02, 0.09, 0, () => { k.cyl(mat.black, 0.03, 0.006, 0.6, 0, 0.37, 0, { seg: 10 }); k.cyl(mat.brass, 0.004, 0.003, 0.07, 0, 0.035, 0, { seg: 8 }); k.tube(W, [[0, 0.66, 0], [0, 0.82, 0], [0.012, 0.87, 0], [0.045, 0.885, 0], [0.07, 0.85, 0]], 0.0095); });
}

/** Eight arms, candle bulbs, and strings of cut glass. */
export function chandelier(k, x, z, H) {
  const B = mat.brass, P = cloth.prism, y = H - 0.78; k.at(x, 0, z, 0, () => {
    k.lathe(B, [[0, 0], [0.1, 0], [0.105, -0.018], [0.04, -0.05], [0, -0.055]].reverse(), 0, H - 0.1, 0); for (let i = 0; i < 4; i++) k.torus(B, 0.017, 0.0045, 0, H - 0.175 - i * 0.028, 0, { ry: (i % 2) * PI / 2, seg: 14, seg2: 6, s: [0.7, 1, 1] });
    k.lathe(B, [[0, 0.5], [0.05, 0.49], [0.055, 0.47], [0.018, 0.44], [0.016, 0.3], [0.045, 0.25], [0.056, 0.2], [0.04, 0.15], [0.02, 0.12], [0.06, 0.07], [0.085, 0.03], [0.07, -0.02], [0.025, -0.06], [0.03, -0.08], [0, -0.1]].reverse(), 0, y, 0); k.ball(P, 0.032, 0, y - 0.13, 0, { s: [1, 1.2, 1], seg: 8, seg2: 6 });
    const arms = 8, R = 0.5; for (let i = 0; i < arms; i++) k.at(0, 0, 0, (i / arms) * TAU, () => {
      k.tube(B, [[0, y + 0.03, 0.06], [0, y - 0.05, 0.2], [0, y - 0.06, 0.36], [0, y + 0.03, 0.47], [0, y + 0.09, R]], 0.0095, { len: 20 }); k.lathe(B, [[0, 0.022], [0.02, 0.02], [0.052, 0.012], [0.056, 0.004], [0.02, -0.01], [0, -0.012]].reverse(), 0, y + 0.1, R, { seg: 20 });
      k.cyl(mat.cream, 0.0125, 0.0125, 0.085, 0, y + 0.155, R, { seg: 12 }); k.ball(mat.glow, 0.0145, 0, y + 0.225, R, { s: [1, 1.9, 1], seg: 10, seg2: 8 });
      for (let j = 0; j < 3; j++) { const a = (j / 3) * TAU; k.ball(P, 0.0085, sin(a) * 0.05, y + 0.082, R + cos(a) * 0.05, { seg: 6, seg2: 4 }); k.add(P, new THREE.OctahedronGeometry(0.0135), sin(a) * 0.05, y + 0.05, R + cos(a) * 0.05, { s: [0.75, 1.9, 0.75] }); }
      for (let j = 1; j < 11; j++) { const t = j / 11, sag = 0.1 * sin(PI * t); k.ball(P, 0.0095, 0, y + 0.47 - (0.36 * t + sag) , 0.05 + (R - 0.05) * t, { seg: 6, seg2: 4 }); }
      const c = PI / arms, w = R * cos(c), hw = R * sin(c); k.at(sin(c) * w, 0, cos(c) * w, c, () => { for (let j = 1; j < 9; j++) { const t = j / 9; k.ball(P, 0.0085, (t - 0.5) * 2 * hw, y + 0.09 - 0.1 * sin(PI * t), 0, { seg: 6, seg2: 4 }); } k.add(P, new THREE.OctahedronGeometry(0.017), 0, y - 0.045, 0, { s: [0.75, 1.9, 0.75] }); });
    });
  });
}

/** A patterned wool rug, with fringe. */
export function rug(k, x, z, w, d, ry = 0) {
  const map = T.panel(1024, Math.round((1024 * d) / w), (c, W, H) => {
    c.clearRect(0, 0, W, H); const f = 26, r = seeded(12), F = { deep: '#17322f', wine: '#5e1a20', gold: '#b98d4a', cream: '#d9c59a', teal: '#2c625b' }; c.strokeStyle = F.cream; c.lineWidth = 3; for (let y = 5; y < H; y += 7) { c.beginPath(); c.moveTo(r() * 5, y + r() * 4 - 2); c.lineTo(f, y); c.moveTo(W - r() * 5, y + r() * 4 - 2); c.lineTo(W - f, y); c.stroke(); }
    const box = (i, col) => { c.fillStyle = col; c.fillRect(f + i, i, W - 2 * f - 2 * i, H - 2 * i); }; box(0, F.deep); box(12, F.gold); box(17, F.deep); box(26, F.wine); box(92, F.gold); box(97, F.deep); box(108, F.teal); box(114, F.deep);
    const flower = (x, y, s, a, b) => { c.save(); c.translate(x, y); for (let i = 0; i < 8; i++) { c.rotate(PI / 4); c.fillStyle = i % 2 ? a : b; c.beginPath(); c.ellipse(0, -s * 0.62, s * 0.21, s * 0.42, 0, 0, TAU); c.fill(); } c.fillStyle = F.gold; c.beginPath(); c.arc(0, 0, s * 0.2, 0, TAU); c.fill(); c.restore(); };
    const along = (x0, y0, x1, y1) => { const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 66); for (let i = 0; i <= n; i++) { const X = x0 + ((x1 - x0) * i) / n, Y = y0 + ((y1 - y0) * i) / n; if (i % 2) { c.fillStyle = F.gold; c.save(); c.translate(X, Y); c.rotate(PI / 4); c.fillRect(-7, -7, 14, 14); c.restore(); } else flower(X, Y, 25, F.cream, F.teal); } }, m = 60; along(f + m, m, W - f - m, m); along(f + m, H - m, W - f - m, H - m); along(f + m, m, f + m, H - m); along(W - f - m, m, W - f - m, H - m);
    c.save(); c.beginPath(); c.rect(f + 122, 122, W - 2 * f - 244, H - 244); c.clip(); for (let i = -1; i < 14; i++) for (let j = -1; j < 10; j++) flower(f + 122 + i * 84 + (j % 2 ? 42 : 0), 122 + j * 62, 11, '#6b6242', '#2a4f49'); c.translate(W / 2, H / 2); const med = (s, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i <= 96; i++) { const a = (i / 96) * TAU, q = s * (1 + 0.08 * cos(a * 12)); c.lineTo(cos(a) * q * 1.5, sin(a) * q); } c.fill(); }; med(150, F.gold); med(144, F.wine); med(104, F.gold); med(99, F.deep); flower(0, 0, 84, F.cream, F.wine); c.restore();
    c.globalAlpha = 0.09; for (let y = 0; y < H; y += 3) { c.fillStyle = y % 2 ? '#000' : '#fff'; c.fillRect(f, y, W - 2 * f, 1); }
  });
  k.add(std({ map, roughness: 1, envMapIntensity: 0, alphaTest: 0.5 }), new THREE.PlaneGeometry(w, d), x, 0.03, z, { rx: -PI / 2, ry });
}
