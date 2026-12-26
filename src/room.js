import * as THREE from 'three';
import { Kit } from './kit.js';
import { mat, blob, picture } from './materials.js';
import * as T from './textures.js';
import { rainyWindow, hearth, chandelier, torchiere, luckySign, beam } from './decor.js';
import { TAU, seeded } from './util.js';

export const ROOM = { x0: -4.3, x1: 10, z: 3.7, h: 3.1 };
export const SALON = 5.5; // centre of the baccarat end
export const KIOSK = [8.5, -2.62]; // the cashier's counter

export function buildRoom(scene) {
  const g = new THREE.Group(); scene.add(g);
  const shell = new Kit(), k = new Kit(), { x0: X0, x1: X1, z: Z, h: H } = ROOM, W = X1 - X0, CX = (X0 + X1) / 2;
  const updates = [], colliders = [], lights = []; const lamp = (x, y, z, c, i, reach, size) => lights.push([x, y, z, c, i, reach, size]);
  const solid = (x, z, w, d) => colliders.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);

  /* Shell: plank border, inset carpet, wainscot, wallpaper, pressed tin ceiling */
  const plane = (m, w, h, x, y, z, rx, ry) => shell.add(m, new THREE.PlaneGeometry(w, h), x, y, z, { rx, ry });
  plane(mat.floor, W, Z * 2, CX, 0, 0, -Math.PI / 2, 0);
  shell.box(mat.carpet, W - 0.8, 0.02, Z * 2 - 0.8, CX, 0.004, 0, { r: 0 });
  plane(mat.ceiling, W, Z * 2, CX, H, 0, Math.PI / 2, 0);
  const WAIN = 1.08;
  const wall = (len, x, z, ry) => shell.at(x, 0, z, ry, () => {
    shell.add(mat.wall, new THREE.PlaneGeometry(len, H - WAIN), 0, WAIN + (H - WAIN) / 2, 0);
    shell.box(mat.walnut, len, WAIN, 0.03, 0, WAIN / 2, 0, { r: 0 });
    shell.box(mat.walnut, len, 0.17, 0.06, 0, 0.085, 0.01);
    shell.box(mat.walnut, len, 0.05, 0.09, 0, WAIN, 0.02, { r: 0.018 });
    shell.box(mat.walnut, len, 0.03, 0.055, 0, WAIN - 0.07, 0.015, { r: 0.012 });
    shell.box(mat.brassDull, len, 0.012, 0.012, 0, WAIN + 0.034, 0.03, { r: 0.004 });
    const n = Math.round(len / 0.62), w = len / n;
    for (let i = 0; i < n; i++) {
      const px = -len / 2 + w * (i + 0.5), pw = w - 0.15, ph = 0.6, py = 0.55;
      for (const [bw, bh, bx, by] of [[pw, 0.026, 0, ph / 2], [pw, 0.026, 0, -ph / 2], [0.026, ph, pw / 2, 0], [0.026, ph, -pw / 2, 0]])
        shell.box(mat.walnut, bw + (bh < 0.03 ? 0.026 : 0), bh, 0.026, px + bx, py + by, 0.018, { r: 0.008 });
      shell.box(mat.walnut, pw - 0.11, ph - 0.11, 0.02, px, py, 0.014, { r: 0.009 });
    }
    // picture rail and stepped cornice
    shell.box(mat.walnut, len, 0.05, 0.045, 0, H - 0.42, 0.012, { r: 0.015 });
    for (const [h, d, y] of [[0.09, 0.05, 0.2], [0.07, 0.1, 0.12], [0.085, 0.16, 0.043]]) shell.box(mat.walnut, len, h, d, 0, H - y, d / 2 - 0.01, { r: 0.014 });
  });
  wall(W, CX, -Z, 0); wall(W, CX, Z, Math.PI); wall(Z * 2, X0, 0, Math.PI / 2); wall(Z * 2, X1, 0, -Math.PI / 2);
  for (const x of [-2.15, 0, 2.15, 4.3, 6.5, 8.5]) shell.box(mat.walnut, 0.16, 0.13, Z * 2, x, H - 0.06, 0, { r: 0.02 });
  for (const z of [-1.25, 1.25]) shell.box(mat.walnut, W, 0.11, 0.14, CX, H - 0.05, z, { r: 0.02 });
  shell.build(g, { cast: false });

  /* Door (south wall, where you come in) */
  k.at(-2.75, 0, Z - 0.02, Math.PI, () => {
    k.box(mat.walnut, 0.13, 2.25, 0.12, -0.56, 1.125, 0.03); k.box(mat.walnut, 0.13, 2.25, 0.12, 0.56, 1.125, 0.03);
    k.box(mat.walnut, 1.36, 0.16, 0.15, 0, 2.31, 0.04, { r: 0.02 }); k.box(mat.walnut, 1.46, 0.05, 0.2, 0, 2.41, 0.05, { r: 0.015 });
    k.box(mat.mahog, 1.0, 2.23, 0.05, 0, 1.115, 0.05);
    for (const y of [0.5, 1.02]) k.box(mat.mahog, 0.72, 0.4, 0.03, 0, y, 0.075, { r: 0.012 });
    k.torus(mat.brass, 0.25, 0.022, 0, 1.66, 0.08); k.cyl(mat.glowSoft, 0.24, 0.24, 0.02, 0, 1.66, 0.075, { rx: Math.PI / 2, seg: 36 });
    for (let i = 0; i < 4; i++) k.box(mat.brass, 0.48, 0.012, 0.012, 0, 1.66, 0.093, { rz: (i * Math.PI) / 4, r: 0.003 });
    k.ball(mat.brass, 0.034, 0.42, 1.03, 0.125); k.box(mat.brass, 0.07, 0.24, 0.012, 0.42, 1.03, 0.08);
    k.box(mat.brass, 0.9, 0.16, 0.01, 0, 0.13, 0.08);
  });

  /* Wall lamps */
  const sconce = (x, z, ry) => k.at(x, 1.98, z, ry, () => {
    k.lathe(mat.brass, [[0, -0.1], [0.05, -0.06], [0.055, 0], [0.04, 0.06], [0, 0.1]], 0, 0, 0.02, { s: [1, 1, 0.45] });
    for (const s of [-1, 1]) {
      k.tube(mat.brass, [[0, -0.02, 0.03], [s * 0.05, -0.07, 0.09], [s * 0.115, -0.05, 0.1], [s * 0.12, 0.02, 0.1]], 0.008);
      k.lathe(mat.glow, [[0.022, 0], [0.05, 0.035], [0.062, 0.09], [0.05, 0.125], [0.066, 0.15]], s * 0.12, 0.02, 0.1);
      k.cyl(mat.brass, 0.028, 0.018, 0.018, s * 0.12, 0.016, 0.1);
    }
  });
  for (const [x, z, r] of [[X0, -1.75, Math.PI / 2], [X0, 2.25, Math.PI / 2], [X1, -2.15, -Math.PI / 2], [X1, 2.05, -Math.PI / 2], [-1.6, Z, Math.PI], [2.75, Z, Math.PI], [6.05, Z, Math.PI], [8.15, Z, Math.PI], [SALON - 1.3, -Z, 0], [SALON + 1.3, -Z, 0]]) { sconce(x, z, r); lamp(x + Math.sin(r) * 0.2, 2.1, z + Math.cos(r) * 0.2, '#ffb068', 1.5, 3.4, 0.3); }

  /* Posters and frames */
  const frame = (kind, x, y, z, ry, s = 1) => {
    k.at(x, y, z, ry, () => { for (const [w, h, a, b] of [[0.62, 0.045, 0, 0.42], [0.62, 0.045, 0, -0.42], [0.045, 0.88, 0.29, 0], [0.045, 0.88, -0.29, 0]]) k.box(mat.brassDull, w * s, h * s, 0.035, a * s, b * s, 0.02, { r: 0.012 }); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.56 * s, 0.8 * s), picture(T.poster(kind)));
    m.position.set(x, y, z).add(new THREE.Vector3(0, 0, 0.012).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry)); m.rotation.y = ry; g.add(m);
  };
  frame(0, X0 + 0.01, 1.98, 0.5, Math.PI / 2, 1.12); frame(1, X0 + 0.01, 1.95, -0.85, Math.PI / 2, 0.86); frame(2, X0 + 0.01, 1.95, -2.6, Math.PI / 2, 0.86); frame(5, 3.5, 1.93, Z - 0.01, Math.PI, 0.92); frame(4, 4.3, 1.98, Z - 0.01, Math.PI, 1.12); frame(3, 5.1, 1.93, Z - 0.01, Math.PI, 0.92);

  /* Gramophone on a cabinet, south-east corner */
  const gx = X1 - 0.68, gz = Z - 0.68;
  solid(gx - 0.1, gz - 0.1, 1.25, 1.15); // wide enough to keep a face out of the horn
  blob(k, gx, gz, 1.5, 1.2);
  k.at(gx, 0, gz, -Math.PI * 0.75, () => {
    k.box(mat.mahog, 0.8, 0.72, 0.5, 0, 0.45, 0, { r: 0.02 }); k.box(mat.mahog, 0.86, 0.04, 0.56, 0, 0.83, 0, { r: 0.015 });
    for (const s of [-1, 1]) { k.box(mat.mahog, 0.35, 0.56, 0.02, s * 0.185, 0.46, 0.255); k.ball(mat.brass, 0.014, s * 0.04, 0.47, 0.275); for (const z of [-1, 1]) k.cyl(mat.mahog, 0.03, 0.018, 0.1, s * 0.34, 0.05, z * 0.19); }
    k.box(mat.oak, 0.42, 0.15, 0.4, 0, 0.925, 0, { r: 0.015 }); k.box(mat.brass, 0.43, 0.012, 0.41, 0, 0.86, 0);
    k.tube(mat.brass, [[0.21, 0.92, 0], [0.27, 0.92, 0], [0.28, 0.9, 0.05], [0.28, 0.86, 0.09]], 0.007); k.cyl(mat.black, 0.012, 0.012, 0.05, 0.3, 0.86, 0.09, { rz: Math.PI / 2 });
    k.tube(mat.brass, [[0, 1.0, -0.19], [0, 1.18, -0.24], [0, 1.32, -0.18], [0, 1.4, -0.05]], 0.018);
    k.tube(mat.brass, [[0.02, 1.05, -0.17], [0.08, 1.06, -0.08], [0.07, 1.045, 0.04]], 0.009);
    const horn = []; for (let i = 0; i <= 16; i++) { const t = i / 16; horn.push([0.02 + 0.03 * t + 0.225 * t ** 3.4, t * 0.44]); }
    mat.horn ??= new THREE.MeshStandardMaterial({ color: '#c98f3c', metalness: 1, roughness: 0.28, side: THREE.DoubleSide });
    k.lathe(mat.horn, horn, 0, 1.38, -0.08, { rx: 1.02, seg: 44 });
  });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.006, 40), [mat.black, picture(T.panel(256, 256, (c) => { c.fillStyle = '#141110'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#2f2926'; for (let r = 50; r < 126; r += 4) { c.beginPath(); c.arc(128, 128, r, 0, TAU); c.stroke(); } c.fillStyle = '#a8292d'; c.beginPath(); c.arc(128, 128, 44, 0, TAU); c.fill(); c.fillStyle = '#e9c987'; c.fillRect(96, 104, 64, 7); c.fillStyle = '#141110'; c.beginPath(); c.arc(128, 128, 5, 0, TAU); c.fill(); }), { roughness: 0.3 }), mat.black]);
  disc.position.set(gx, 1.008, gz); g.add(disc);
  updates.push((dt, t, s) => { disc.rotation.y -= dt * 4.6 * s.music; });

  /* Longcase clock showing the real time */
  const cx = 1.72, cz = -Z + 0.27; solid(cx, cz, 0.6, 0.5); blob(k, cx, cz + 0.05, 1, 0.8);
  k.at(cx, 0, cz, 0, () => {
    k.box(mat.walnut, 0.5, 0.5, 0.36, 0, 0.27, 0, { r: 0.015 }); k.box(mat.walnut, 0.56, 0.06, 0.4, 0, 0.55, 0, { r: 0.015 });
    for (const s of [-1, 1]) k.box(mat.walnut, 0.05, 0.95, 0.28, s * 0.165, 1.05, 0); k.box(mat.walnut, 0.33, 0.95, 0.03, 0, 1.05, -0.12);
    k.box(mat.walnut, 0.54, 0.05, 0.38, 0, 1.55, 0, { r: 0.015 }); k.box(mat.walnut, 0.48, 0.48, 0.32, 0, 1.81, 0, { r: 0.02 });
    k.box(mat.walnut, 0.56, 0.05, 0.38, 0, 2.07, 0, { r: 0.015 }); k.torus(mat.walnut, 0.16, 0.035, 0, 2.08, 0.1, { arc: Math.PI });
    k.torus(mat.brass, 0.185, 0.014, 0, 1.81, 0.165); for (const s of [-1, 0, 1]) k.lathe(mat.brass, [[0, 0], [0.02, 0.01], [0.012, 0.03], [0.026, 0.06], [0.006, 0.1], [0, 0.13]], s * 0.23, s ? 2.09 : 2.27, 0.1);
    k.box(mat.pane, 0.29, 0.93, 0.006, 0, 1.05, 0.13, { r: 0 });
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.18, 48), picture(T.panel(512, 512, (c) => {
    c.fillStyle = '#f1e4c6'; c.fillRect(0, 0, 512, 512); c.translate(256, 256); c.fillStyle = c.strokeStyle = '#241a15'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '50px Limelight';
    ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { c.save(); c.rotate((i * TAU) / 12); c.fillText(n, 0, -190); c.restore(); });
    for (let i = 0; i < 60; i++) { c.save(); c.rotate((i * TAU) / 60); c.fillRect(-1.5, -236, 3, i % 5 ? 10 : 18); c.restore(); } T.magpie(c, 0, 60, 44);
  })));
  face.position.set(cx, 1.81, cz + 0.163); g.add(face);
  const hand = (l, w, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, l, 0.003).translate(0, l * 0.42, 0), mat.black); m.position.set(cx, 1.81, cz + z); g.add(m); return m; };
  const hh = hand(0.1, 0.011, 0.168), mh = hand(0.15, 0.007, 0.172);
  const pend = new THREE.Group(); pend.position.set(cx, 1.48, cz + 0.02); g.add(pend);
  { const p = new Kit(); p.cyl(mat.brass, 0.005, 0.005, 0.62, 0, -0.31, 0, { seg: 8 }); p.cyl(mat.brass, 0.075, 0.075, 0.018, 0, -0.64, 0, { rx: Math.PI / 2, seg: 32 }); p.build(pend); }
  updates.push((dt, t) => { const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60; mh.rotation.z = (-m / 60) * TAU; hh.rotation.z = (-((d.getHours() % 12) + m / 60) / 12) * TAU; pend.rotation.z = Math.sin(t * Math.PI) * 0.09; });

  /* Tufted armchair, side table, fern, coat stand, radiator */
  const chair = (x, z, ry) => { blob(k, x, z, 1.4, 1.4); solid(x, z, 0.85, 0.85); k.at(x, 0, z, ry, () => {
    k.box(mat.cognac, 0.62, 0.2, 0.62, 0, 0.34, 0.04, { r: 0.07, seg: 4 }); k.box(mat.cognac, 0.86, 0.2, 0.78, 0, 0.22, 0, { r: 0.05, seg: 3 });
    k.box(mat.cognac, 0.78, 0.68, 0.17, 0, 0.6, -0.31, { r: 0.075, seg: 4, rx: -0.14 }); for (const s of [-1, 1]) { k.box(mat.cognac, 0.15, 0.36, 0.68, s * 0.37, 0.42, 0.02, { r: 0.06, seg: 4 }); k.cyl(mat.cognac, 0.088, 0.088, 0.7, s * 0.38, 0.6, 0.02, { rx: Math.PI / 2 }); k.cyl(mat.brass, 0.05, 0.05, 0.012, s * 0.38, 0.6, 0.375, { rx: Math.PI / 2 }); for (const q of [-1, 1]) k.cyl(mat.walnut, 0.03, 0.02, 0.12, s * 0.36, 0.06, q * 0.31); }
  }); };
  chair(3.5, -Z + 0.62, 0.1);
  /* A place to sit between the wheel and the gramophone: two chairs, a table and a lamp */
  chair(3.5, Z - 0.78, Math.PI + 0.3); chair(5.1, Z - 0.78, Math.PI - 0.3);
  k.lathe(mat.mahog, [[0, 0.56], [0.27, 0.56], [0.28, 0.545], [0.27, 0.53], [0.05, 0.5], [0.035, 0.3], [0.05, 0.14], [0.2, 0.03], [0.21, 0], [0, 0]], 4.3, 0.01, Z - 0.6, { seg: 36 }); k.torus(mat.brass, 0.272, 0.006, 4.3, 0.572, Z - 0.6, { rx: Math.PI / 2 }); solid(4.3, Z - 0.6, 0.5, 0.5); blob(k, 4.3, Z - 0.6, 0.9, 0.9);
  k.lathe(mat.brass, [[0, 0.3], [0.012, 0.29], [0.012, 0.06], [0.05, 0.03], [0.075, 0.012], [0.078, 0], [0, 0]], 4.3, 0.572, Z - 0.52); k.lathe(mat.glowSoft, [[0.05, 0.2], [0.075, 0.17], [0.12, 0.05], [0.13, 0]], 4.3, 0.8, Z - 0.52, { seg: 32 }); k.torus(mat.brass, 0.13, 0.004, 4.3, 0.8, Z - 0.52, { rx: Math.PI / 2 });
  const fern = (x, z, s) => { blob(k, x, z, 0.8 * s, 0.8 * s); solid(x, z, 0.42, 0.42); k.at(x, 0, z, 0, () => {
    k.lathe(mat.walnut, [[0, 0.62], [0.17, 0.62], [0.17, 0.58], [0.04, 0.54], [0.03, 0.3], [0.05, 0.14], [0.17, 0.02], [0.17, 0]], 0, 0, 0);
    k.lathe(mat.brass, [[0, 0.63], [0.1, 0.63], [0.155, 0.78], [0.165, 0.86], [0.15, 0.86], [0.14, 0.8], [0, 0.8]], 0, 0, 0);
    const r = seeded(x * 100 + 7);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU + r(), L = (0.42 + r() * 0.3) * s, up = 0.25 + r() * 0.5, geo = new THREE.PlaneGeometry(0.085, L, 2, 9), p = geo.attributes.position;
      for (let j = 0; j < p.count; j++) { const v = p.getY(j) / L + 0.5, w = p.getX(j) * Math.sin(Math.PI * Math.min(1, v * 0.93 + 0.07)) * (1 - 0.25 * (Math.round(v * 9) % 2)); p.setXYZ(j, w, up * Math.sin(v * 2.5) * 0.62, v * L * 0.85); }
      geo.computeVertexNormals(); k.add(mat.leaf, geo, 0, 0.83, 0, { ry: a });
    }
  }); };
  fern(X0 + 0.42, -Z + 0.45, 1.05); fern(-1.6, Z - 0.42, 0.95); fern(7.12, -Z + 0.42, 0.9);
  k.at(3.5, 1.92, -Z, 0, () => { // sunburst mirror over the armchair
    k.cyl(mat.mirror, 0.36, 0.36, 0.012, 0, 0, 0.02, { rx: Math.PI / 2, seg: 48 }); k.torus(mat.brass, 0.37, 0.026, 0, 0, 0.03, { seg: 56 });
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; k.box(mat.brass, 0.012, 0.09 + (i % 2) * 0.05, 0.018, Math.sin(a) * 0.45, Math.cos(a) * 0.45, 0.027, { rz: -a, r: 0.004 }); }
  });
  k.at(X0 + 0.4, 0, Z - 0.45, 0, () => { // coat stand with hat
    k.lathe(mat.walnut, [[0, 1.86], [0.03, 1.83], [0.02, 1.76], [0.026, 1.2], [0.03, 0.4], [0.05, 0.2], [0.03, 0.14], [0, 0.14]], 0, 0, 0);
    for (let i = 0; i < 4; i++) { const a = (i * TAU) / 4 + 0.4, c = Math.cos(a), s = Math.sin(a); k.tube(mat.walnut, [[0, 0.3, 0], [c * 0.12, 0.16, s * 0.12], [c * 0.25, 0.02, s * 0.25]], 0.016); k.tube(mat.brass, [[0, 1.62, 0], [c * 0.1, 1.6, s * 0.1], [c * 0.16, 1.7, s * 0.16]], 0.009); }
    k.lathe(mat.black, [[0, 0.12], [0.06, 0.125], [0.085, 0.1], [0.09, 0.02], [0.16, 0.008], [0.165, 0], [0, 0]], 0.13, 1.7, 0.08, { rz: -0.35 }); k.cyl(mat.leather, 0.093, 0.094, 0.025, 0.137, 1.725, 0.08, { rz: -0.35 });
  });
  solid(X0 + 0.4, Z - 0.45, 0.4, 0.4); blob(k, X0 + 0.4, Z - 0.45, 0.8, 0.8);

  /* Velvet drapes framing the bar wall and door side */
  const drape = (x, z, w, h, ry) => { const geo = new THREE.PlaneGeometry(w, h, 64, 10), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w + 0.5, v = p.getY(i) / h + 0.5; const tie = 1 - 0.42 * Math.exp(-(((v - 0.38) / 0.16) ** 2)); p.setX(i, (u - 0.5) * w * tie); p.setZ(i, Math.sin(u * 46) * 0.035 * tie + 0.06); } geo.computeVertexNormals(); k.add(mat.velvet, geo, x, h / 2 + 0.02, z, { ry }); };
  for (const x of [-0.42, 2.26]) drape(x, Z - 0.03, 0.5, 2.66, Math.PI);
  for (const x of [-3.62, 2.6]) { drape(x, -Z + 0.03, 0.7, 2.72, 0); k.torus(mat.brass, 0.22, 0.012, x, 1.05, -Z + 0.1, { rx: Math.PI / 2, s: [1, 0.5, 1] }); }
  k.cyl(mat.brass, 0.018, 0.018, 0.95, -3.62, 2.76, -Z + 0.09, { rz: Math.PI / 2 }); k.cyl(mat.brass, 0.018, 0.018, 0.95, 2.6, 2.76, -Z + 0.09, { rz: Math.PI / 2 });

  /* Baccarat end: the founder in oils, in a gilded frame with its own little lamp */
  const PW = 0.86, PH = 1.06, PY = 2.06, art = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), picture(T.portrait(), { roughness: 0.42, envMapIntensity: 0.5 })); art.position.set(SALON, PY, -Z + 0.03); g.add(art);
  k.at(SALON, PY, -Z, 0, () => {
    const gilt = (mat.gilt ??= Object.assign(mat.brass.clone(), { color: new THREE.Color('#c08a34'), roughness: 0.4 }));
    for (const [o, w, d] of [[0.012, 0.03, 0.05], [0.05, 0.06, 0.075], [0.092, 0.03, 0.045]]) { const a = PW / 2 + o, b = PH / 2 + o; for (const s of [-1, 1]) { k.box(gilt, a * 2 + w, w, d, 0, s * b, d / 2, { r: 0.012, seg: 3 }); k.box(gilt, w, b * 2 + w, d, s * a, 0, d / 2, { r: 0.012, seg: 3 }); } }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const x = sx * (PW / 2 + 0.05), y = sy * (PH / 2 + 0.05); k.ball(gilt, 0.05, x, y, 0.06, { s: [1, 1, 0.55] }); for (let i = 0; i < 5; i++) { const q = (i / 4 - 0.5) * 2.4 + Math.atan2(sy, sx); k.ball(gilt, 0.026, x + Math.cos(q) * 0.052, y + Math.sin(q) * 0.052, 0.05, { s: [1, 1, 0.6], seg: 12, seg2: 8 }); } }
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const u = (i / 8 - 0.5) * 0.76; k.ball(gilt, 0.011, u * PW, s * (PH / 2 + 0.05), 0.078, { seg: 10, seg2: 6 }); k.ball(gilt, 0.011, s * (PW / 2 + 0.05), u * PH, 0.078, { seg: 10, seg2: 6 }); }
    k.tube(mat.brass, [[0, PH / 2 + 0.1, 0.02], [0, PH / 2 + 0.17, 0.08], [0, PH / 2 + 0.13, 0.17]], 0.008); k.cyl(mat.brass, 0.022, 0.022, 0.4, 0, PH / 2 + 0.12, 0.18, { rz: Math.PI / 2 }); k.cyl(mat.glow, 0.013, 0.013, 0.36, 0, PH / 2 + 0.105, 0.172, { rz: Math.PI / 2 });
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.062), new THREE.MeshStandardMaterial({ map: T.panel(480, 100, (c, w, h) => { c.fillStyle = '#c9a052'; c.fillRect(0, 0, w, h); c.strokeStyle = '#3a2410'; c.lineWidth = 4; c.strokeRect(7, 7, w - 14, h - 14); c.fillStyle = '#2a190b'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '52px Limelight'; c.fillText('THE FOUNDER', w / 2, h / 2 + 3, w - 50); }), roughness: 0.4, metalness: 0.3 })); plate.position.set(SALON, PY - PH / 2 - 0.05, -Z + 0.083); g.add(plate);

  /* A small safe in the corner past the cashier */
  solid(X1 - 0.33, -Z + 0.36, 0.6, 0.62); blob(k, X1 - 0.33, -Z + 0.36, 1, 1);
  k.at(X1 - 0.33, 0, -Z + 0.34, 0, () => {
    k.box(mat.iron, 0.52, 0.72, 0.5, 0, 0.44, 0, { r: 0.03, seg: 3 }); for (const x of [-1, 1]) for (const z of [-1, 1]) k.ball(mat.iron, 0.045, x * 0.2, 0.045, z * 0.19); k.box(mat.black, 0.42, 0.58, 0.03, 0, 0.45, 0.255, { r: 0.012 }); k.box(mat.brass, 0.445, 0.012, 0.012, 0, 0.748, 0.262); k.box(mat.brass, 0.445, 0.012, 0.012, 0, 0.152, 0.262);
    k.cyl(mat.brass, 0.045, 0.05, 0.03, -0.07, 0.52, 0.285, { rx: Math.PI / 2, seg: 32 }); k.cyl(mat.black, 0.022, 0.022, 0.02, -0.07, 0.52, 0.305, { rx: Math.PI / 2 }); for (let i = 0; i < 3; i++) k.box(mat.brass, 0.2, 0.014, 0.014, 0.08, 0.38, 0.29, { rz: (i * Math.PI) / 3, r: 0.006 }); k.ball(mat.brass, 0.022, 0.08, 0.38, 0.29); for (const y of [0.25, 0.65]) k.cyl(mat.brass, 0.014, 0.014, 0.07, 0.225, y, 0.262);
    k.box(mat.oak, 0.3, 0.1, 0.22, 0.02, 0.855, 0, { r: 0.01 }); k.box(mat.brass, 0.305, 0.01, 0.225, 0.02, 0.87, 0);
  });

  /* The showpieces, and the light they give */
  rainyWindow(g, k, updates, 0.92, 1.99, Z, Math.PI); lamp(0.92, 2.0, Z - 0.35, '#7f9cff', 2.4, 3.6, 0.5);
  hearth(g, k, updates, 7.1, Z, Math.PI); solid(7.1, Z - 0.3, 1.62, 0.6); lamp(7.1, 0.5, Z - 0.5, '#ff8a42', 2.0, 4.2, 0.3);
  chandelier(k, 4.2, 0, H); lamp(4.2, H - 0.8, 0, '#ffd3a0', 8.5, 7, 0.6);
  torchiere(k, 4.08, -Z + 0.3); solid(4.08, -Z + 0.3, 0.2, 0.2); lamp(4.08, 1.95, -Z + 0.35, '#ffc27c', 1.7, 3, 0.2);
  luckySign(g, updates, X1 - 0.06, 2.42, 0.1, -Math.PI / 2); lamp(X1 - 0.35, 2.4, 0.1, '#3fc6d8', 2.0, 3.4, 0.5);
  /* Bounce and glow: bottles, neon, table tops, the little lamps */
  lamp(-1.35, 1.75, -3.1, '#ffb25e', 3.4, 3.2, 0.3); lamp(-1.35, 2.75, -3.1, '#ff4a3a', 2.2, 3.6, 0.4); for (const x of [-2.35, -0.95, 0.45]) lamp(x, 2.2, -2.0, '#ffc684', 1.5, 3, 0.15);
  lamp(-3.1, 1.15, 0.5, '#3f9a68', 0.7, 1.7, 0.4); lamp(0.95, 1.15, 2.8, '#4a7f9e', 0.7, 1.8, 0.4); lamp(SALON, 1.15, -2.7, '#7a56a8', 0.7, 1.8, 0.4);
  lamp(4.3, 0.95, Z - 0.55, '#ffbd70', 1.3, 2.6, 0.12); lamp(KIOSK[0] + 0.5, 1.98, KIOSK[1] - 0.6, '#ffca85', 1.4, 2.2); lamp(KIOSK[0], 2.3, KIOSK[1] + 0.9, '#ffcf90', 1.6, 2.6, 0.3); for (const z of [-1.07, -0.29, 0.49, 1.27]) lamp(9.1, 1.5, z, '#ffd9a8', 0.75, 2, 0.25);
  lamp(0.2, 2.3, 0.2, '#ffd9ae', 5.5, 6.5, 0.8); lamp(8.2, 2.3, 0.6, '#ffd2a0', 5, 5, 0.8); lamp(-3.0, 2.3, 0.5, '#ffd9ae', 1.8, 3, 0.4);

  /* Ceiling fans and table pendants */
  for (const fx of [0, 8.4]) { k.cyl(mat.brass, 0.018, 0.018, 0.42, fx, H - 0.21, 0); k.lathe(mat.brass, [[0, 0.06], [0.09, 0.05], [0.12, 0], [0.1, -0.06], [0.03, -0.1], [0, -0.1]], fx, H - 0.45, 0);
  const fan = new THREE.Group(); fan.position.set(fx, H - 0.45, 0); g.add(fan);
  { const f = new Kit(); for (let i = 0; i < 4; i++) f.at(0, 0, 0, (i * TAU) / 4, () => { f.box(mat.walnut, 0.16, 0.012, 0.68, 0, 0, 0.52, { rz: 0.16, r: 0.005 }); f.box(mat.brass, 0.05, 0.014, 0.16, 0, 0, 0.15); }); f.build(fan, { cast: false }); }
  updates.push((dt) => { fan.rotation.y += dt * (fx ? 1.25 : 1.5); }); }
  const lamps = new Kit(), pendant = (x, z, y, R, m) => {
    lamps.cyl(mat.brass, 0.008, 0.008, H - y - 0.2, x, (H + y + 0.2) / 2, z, { seg: 8 }); lamps.lathe(mat.brass, [[0, 0.05], [0.05, 0.03], [0.06, 0]], x, H - 0.05, z);
    lamps.lathe(m, [[0.05, 0.22], [0.12, 0.2], [R * 0.8, 0.09], [R, 0]], x, y, z, { seg: 40 }); lamps.lathe(mat.glowSoft, [[0.045, 0.21], [0.115, 0.19], [R * 0.79, 0.082], [R * 0.985, 0]], x, y - 0.004, z, { seg: 40 });
    lamps.torus(mat.brass, R, 0.009, x, y, z, { rx: Math.PI / 2, seg: 48 }); lamps.lathe(mat.brass, [[0, 0.3], [0.03, 0.28], [0.05, 0.22], [0, 0.22]], x, y, z); lamps.ball(mat.glow, 0.05, x, y + 0.08, z); beam(g, x, y, z, R, '#ffcf94');
  };
  mat.shade = mat.enamel.clone(); mat.shade.side = THREE.DoubleSide; mat.shade2 = mat.shade.clone(); mat.shade2.color.set('#7c1d22'); mat.shade3 = mat.shade.clone(); mat.shade3.color.set('#5a2a66');
  pendant(-3.0, 0.5, 2.1, 0.3, mat.shade); pendant(1.83, 2.52, 2.2, 0.27, mat.shade2); pendant(0.5, 2.52, 2.2, 0.27, mat.shade2); pendant(SALON - 0.62, -2.5, 2.12, 0.26, mat.shade3); pendant(SALON + 0.62, -2.5, 2.12, 0.26, mat.shade3);

  /* Brass rope posts by the door */
  for (const x of [-3.5, -2.0]) { k.lathe(mat.brass, [[0, 0.98], [0.035, 0.95], [0.02, 0.9], [0.028, 0.86], [0.018, 0.84], [0.018, 0.06], [0.13, 0.035], [0.14, 0]], x, 0.012, 2.85); solid(x, 2.85, 0.2, 0.2); blob(k, x, 2.85, 0.5, 0.5); }
  k.build(g); lamps.build(g, { cast: false });
  return { lamps: lights, sky: '#8890b4', ground: '#b06a50', group: g, colliders, updates, gramophone: new THREE.Vector3(gx, 1.1, gz) };
}
