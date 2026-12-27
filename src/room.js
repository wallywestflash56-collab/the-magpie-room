import * as THREE from 'three';
import { Kit } from './kit.js';
import { BAY, arcadeWalls } from './arcade.js';
import { mat, blob, picture } from './materials.js';
import * as T from './textures.js';
import { rainyWindow, hearth, torchiere, luckySign, beam } from './decor.js';
import { wingChair, lampTable, curtains, palm, coatStand, chandelier, rug, cloth } from './furniture.js';
import { TAU } from './util.js';

const std = (o) => new THREE.MeshStandardMaterial(o);

export const ROOM = { x0: -4.3, x1: 10, z: -BAY.front, z0: BAY.back, h: 3.1 };
export const SALON = 5.5; // centre of the baccarat end
// All cashier coordinates are local to the counter, including the blind and bell.
export const CASHIER_WINDOW = { half: 0.92, sill: 1.02, top: 2.06, wall: 0.30 };
export const KIOSK = [8.45, -ROOM.z - CASHIER_WINDOW.wall];

export function buildRoom(scene) {
  const g = new THREE.Group(); scene.add(g);
  const shell = new Kit(), k = new Kit(), { x0: X0, x1: X1, z: Z, h: H } = ROOM, W = X1 - X0, CX = (X0 + X1) / 2;
  const updates = [], colliders = [], lights = []; const lamp = (x, y, z, c, i, reach, size) => lights.push([x, y, z, c, i, reach, size]);
  const solid = (x, z, w, d) => colliders.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);

  /* The inlay and boards share one surface. Keep the contact shadows above it. */
  const plane = (m, w, h, x, y, z, rx, ry) => shell.add(m, new THREE.PlaneGeometry(w, h), x, y, z, { rx, ry });
  plane(mat.floor, W, Z * 2, CX, 0.014, 0, -Math.PI / 2, 0);
  plane(mat.ceiling, W, Z * 2, CX, H, 0, Math.PI / 2, 0);
  const WAIN = CASHIER_WINDOW.sill - 0.05;
  const wall = (len, x, z, ry, opening) => shell.at(x, 0, z, ry, () => {
    const plaster = (a, b, bottom) => plane(mat.wall, b - a, H - bottom,
      (a + b) / 2, (H + bottom) / 2, 0, 0, 0);
    if (opening) {
      // Leave a real opening. The skirting and both ceiling mouldings run through.
      const left = KIOSK[0] - x - CASHIER_WINDOW.half, right = left + 2 * CASHIER_WINDOW.half;
      plaster(-len / 2, left, WAIN);
      plaster(left, right, CASHIER_WINDOW.top);
      plaster(right, len / 2, WAIN);
    } else plaster(-len / 2, len / 2, WAIN);
    shell.box(mat.walnut, len, WAIN, 0.03, 0, WAIN / 2, 0, { r: 0 });
    shell.box(mat.mahog, len, 0.12, 0.065, 0, 0.06, 0.01);
    const n = Math.round(len / 0.76);
    for (let i = 0; i < n; i++) shell.box(mat.mahog, len / n - 0.048, WAIN - 0.21,
      0.022, len * ((i + 0.5) / n - 0.5), (WAIN + 0.06) / 2, 0.018);
    shell.box(mat.walnut, len, 0.065, 0.095, 0, WAIN - 0.02, 0.02, { r: 0.018 });
    shell.box(mat.brassDull, len, 0.012, 0.014, 0, WAIN - 0.048, 0.066, { r: 0.003 });
    shell.box(mat.walnut, len, 0.12, 0.1, 0, H - 0.06, 0.035);
    shell.box(mat.mahog, len, 0.035, 0.15, 0, H - 0.07, 0.05);
  });
  // Split the north wall at the arcade. The cashier opening stays in the right section.
  const { left, right, doorL, doorR, back, front } = BAY;
  const depth = front - back, mid = (front + back) / 2, centre = (left + right) / 2;
  const opening = doorR - doorL, jamb = (doorL + doorR) / 2;
  wall(doorL - X0, (doorL + X0) / 2, front, 0);
  wall(X1 - doorR, (doorR + X1) / 2, front, 0, true);
  wall(doorL - left, (left + doorL) / 2, front, Math.PI);
  wall(right - doorR, (right + doorR) / 2, front, Math.PI);
  wall(right - left, centre, back, 0);
  wall(depth, left, mid, Math.PI / 2);
  wall(depth, right, mid, -Math.PI / 2);
  const boards = mat.floor.clone();
  boards.map = T.clubFloor(600, 440);
  plane(boards, right - left, depth, centre, 0.014, mid, -Math.PI / 2, 0);
  plane(mat.ceiling, right - left, depth, centre, H, mid, Math.PI / 2, 0);
  colliders.push(...arcadeWalls(ROOM));
  shell.box(mat.walnut, opening, 0.025, 0.21, jamb, 0.014, front);
  shell.box(mat.brass, opening, 0.008, 0.024, jamb, 0.026, front);
  shell.box(mat.walnut, opening + 0.14, H - 2.47, 0.16, jamb, (H + 2.47) / 2, front);
  shell.box(mat.mahog, opening + 0.20, 0.09, 0.235, jamb, 2.5, front);
  shell.box(mat.brass, opening + 0.22, 0.016, 0.24, jamb, 2.52, front);
  for (const x of [doorL, doorR]) {
    shell.box(mat.walnut, 0.16, 2.50, 0.17, x, 1.25, front);
    shell.box(mat.mahog, 0.21, 0.23, 0.21, x, 0.115, front);
    shell.box(mat.mahog, 0.22, 0.1, 0.225, x, 2.39, front);
    shell.box(mat.brass, 0.22, 0.014, 0.23, x, 2.35, front);
    shell.box(mat.walnut, 0.125, 0.115, depth, x, H - 0.05, mid);
  }
  // Cut the two corners of the lintel into a shallow arch.
  for (const s of [-1, 1]) {
    const curve = new THREE.Shape();
    curve.moveTo(0, 0); curve.lineTo(0, -0.44);
    curve.quadraticCurveTo(s * 0.035, -0.04, s * 0.55, 0); curve.closePath();
    shell.add(mat.walnut, new THREE.ExtrudeGeometry(curve, { depth: 0.135, bevelEnabled: false }),
      s > 0 ? doorL + 0.075 : doorR - 0.075, 2.47, front - 0.0675);
  }
  const lettering = T.panel(896, 172, (c, w, h) => {
    c.fillStyle = '#283f39'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#d3a04c'; c.lineWidth = 6; c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#ffe3a6'; c.font = '104px Limelight'; c.textAlign = 'center';
    c.font = '88px Limelight'; c.fillText('COIN  TOSS', w / 2, 118, w - 260);
    for (const x of [102, w - 102]) { c.save(); c.translate(x, 86); c.rotate(Math.PI / 4); c.fillRect(-16, -16, 32, 32); c.restore(); }
  });
  plane(picture(lettering, { emissive: '#ffd794', emissiveMap: lettering, emissiveIntensity: 0.48 }),
    1.45, 0.278, jamb, 2.74, front + 0.083, 0, 0);
  wall(W, CX, Z, Math.PI);
  wall(Z * 2, X0, 0, Math.PI / 2); wall(Z * 2, X1, 0, -Math.PI / 2);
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
  for (const [x, z, r] of [[X0, -1.75, Math.PI / 2], [X0, 2.25, Math.PI / 2], [X1, -2.15, -Math.PI / 2], [X1, 2.05, -Math.PI / 2], [-1.6, Z, Math.PI], [2.75, Z, Math.PI], [6.05, Z, Math.PI], [8.15, Z, Math.PI], [4.66, -Z, 0], [right, mid, -Math.PI / 2], [SALON + 1.3, -Z, 0]]) { sconce(x, z, r); lamp(x + Math.sin(r) * 0.2, 2.1, z + Math.cos(r) * 0.2, '#ffb068', 1.5, 3.4, 0.3); }

  /* Posters and frames */
  const mount = std({ color: '#e6d8b8', roughness: 0.95 }), gilt = (mat.gilt ??= Object.assign(mat.brass.clone(), { color: new THREE.Color('#c08a34'), roughness: 0.4 }));
  const frame = (kind, x, y, z, ry, s = 1) => {
    k.at(x, y, z, ry, () => {
      const W = 0.56 * s, H = 0.8 * s; k.box(mount, W + 0.09, H + 0.09, 0.008, 0, 0, 0.008, { r: 0 });
      for (const [out, thick, deep, m] of [[0.075, 0.03, 0.05, mat.walnut], [0.052, 0.016, 0.038, gilt]]) for (const q of [-1, 1]) { k.box(m, W + 2 * out + thick, thick, deep, 0, q * (H / 2 + out), deep / 2, { r: 0.006 }); k.box(m, thick, H + 2 * out, deep, q * (W / 2 + out), 0, deep / 2, { r: 0.006 }); }
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.56 * s, 0.8 * s), picture(T.poster(kind), { roughness: 0.35 }));
    m.position.set(x, y, z).add(new THREE.Vector3(0, 0, 0.014).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry)); m.rotation.y = ry; g.add(m);
  };
  frame(0, X0 + 0.01, 1.98, 0.5, Math.PI / 2, 1.12);
  frame(4, 4.3, 1.98, Z - 0.01, Math.PI, 1.12); frame(3, -3.62, 1.98, -Z + 0.01, 0, 1.0);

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

  /* Lounge seating, side table, ferns and coat stand */
  const chair = (x, z, ry) => { blob(k, x, z, 1.4, 1.4); solid(x, z, 0.85, 0.85); k.at(x, 0, z, ry, () => wingChair(k)); };
  chair(left + 0.65, back + 0.79, 0.70);
  rainyWindow(g, k, updates, left, 1.85, mid, Math.PI / 2, 1.76, 1.26);
  k.at(left, 1.85, mid, Math.PI / 2, () => curtains(k, 1.76, 1.26, 1.85));
  lamp(left + 0.28, 1.75, mid, '#91baff', 2.55, 3.3, 0.52);
  const pendantZ = BAY.coin[1] + 0.32;
  lamp(BAY.coin[0], 2.15, pendantZ + 0.12, '#ffe3af', 4.6, 3.6, 0.4); lamp(centre, 2.35, mid + 0.6, '#ffdcb0', 3, 3.6, 0.5); rug(k, BAY.coin[0], -4.86, 2.0, 1.3);
  lamp(jamb, 2.43, front + 0.31, '#ffcb83', 0.58, 1.9, 0.38);
  frame(1, right - 0.75, 1.84, back + 0.015, 0, 1.12);
  /* A place to sit between the wheel and the gramophone: two chairs, a table and a lamp */
  chair(3.5, Z - 0.78, Math.PI + 0.3); chair(5.1, Z - 0.78, Math.PI - 0.3);
  k.at(4.3, 0, Z - 0.52, Math.PI, () => lampTable(k)); solid(4.3, Z - 0.52, 0.5, 0.5); blob(k, 4.3, Z - 0.52, 0.8, 0.8);
  rug(k, 4.3, 1.98, 2.5, 1.6);
  const fern = (x, z, s) => { blob(k, x, z, 0.8, 0.8); solid(x, z, 0.42, 0.42); k.at(x, 0, z, 0, () => palm(k, Math.round(x * 100 + 500), s * 0.8)); };
  fern(X0 + 0.42, -Z + 0.45, 1.05); fern(-1.6, Z - 0.42, 0.95); fern(7.12, -Z + 0.42, 0.9);
  fern(right - 0.48, back + 0.48, 1.04);
  k.at(left + 0.72, 1.84, back, 0, () => { // round mirror over the armchair
    k.cyl(mat.mirror, 0.36, 0.36, 0.012, 0, 0, 0.02, { rx: Math.PI / 2, seg: 48 }); k.torus(mat.brass, 0.37, 0.026, 0, 0, 0.03, { seg: 56 });
  });
  k.at(X0 + 0.4, 0, Z - 0.45, 0, () => coatStand(k));
  solid(X0 + 0.4, Z - 0.45, 0.4, 0.4); blob(k, X0 + 0.4, Z - 0.45, 0.8, 0.8);

  /* Baccarat end: the founder in oils, in a gilded frame with its own little lamp */
  const PW = 0.86, PH = 1.06, PY = 2.06, art = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), picture(T.portrait(), { roughness: 0.42, envMapIntensity: 0.5 })); art.position.set(SALON, PY, -Z + 0.03); g.add(art);
  k.at(SALON, PY, -Z, 0, () => {
    for (const s of [-1, 1]) {
      k.box(gilt, 0.05, PH + 0.08, 0.07, s * (PW + 0.04) / 2, 0, 0.035);
      k.box(gilt, PW, 0.05, 0.07, 0, s * (PH + 0.04) / 2, 0.035);
    }
    k.tube(mat.brass, [[0, PH / 2 + 0.1, 0.02], [0, PH / 2 + 0.17, 0.08], [0, PH / 2 + 0.13, 0.17]], 0.008); k.cyl(mat.brass, 0.022, 0.022, 0.4, 0, PH / 2 + 0.12, 0.18, { rz: Math.PI / 2 }); k.cyl(mat.glow, 0.013, 0.013, 0.36, 0, PH / 2 + 0.105, 0.172, { rz: Math.PI / 2 });
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.062), new THREE.MeshStandardMaterial({ map: T.panel(480, 100, (c, w, h) => { c.fillStyle = '#c9a052'; c.fillRect(0, 0, w, h); c.strokeStyle = '#3a2410'; c.lineWidth = 4; c.strokeRect(7, 7, w - 14, h - 14); c.fillStyle = '#2a190b'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '52px Limelight'; c.fillText('THE FOUNDER', w / 2, h / 2 + 3, w - 50); }), roughness: 0.4, metalness: 0.3 })); plate.position.set(SALON, PY - PH / 2 - 0.05, -Z + 0.083); g.add(plate);


  /* The showpieces, and the light they give */
  rainyWindow(g, k, updates, 0.92, 1.99, Z, Math.PI); k.at(0.92, 1.99, Z, Math.PI, () => curtains(k, 1.9, 1.26, 1.99)); lamp(0.92, 2.0, Z - 0.35, '#7f9cff', 2.4, 3.6, 0.5);
  hearth(g, k, updates, 7.1, Z, Math.PI); solid(7.1, Z - 0.3, 1.62, 0.6); lamp(7.1, 0.5, Z - 0.5, '#ff8a42', 2.0, 4.2, 0.3);
  chandelier(k, 4.2, 0, H); lamp(4.2, H - 0.8, 0, '#ffd3a0', 8.5, 7, 0.6);
  torchiere(k, 2.68, back + 0.34); solid(2.68, back + 0.34, 0.2, 0.2); lamp(2.68, 1.95, back + 0.38, '#ffc27c', 1.7, 3, 0.2);
  luckySign(g, updates, X1 - 0.06, 2.42, 0.1, -Math.PI / 2); lamp(X1 - 0.35, 2.4, 0.1, '#ff6a48', 1.5, 3.4, 0.5);
  /* Bounce and glow: bottles, sign, table tops, the little lamps */
  lamp(-1.35, 1.75, -3.1, '#ffb25e', 1.85, 3.2, 0.3); lamp(-1.35, 2.75, -3.1, '#ffb96b', 0.85, 3.6, 0.4); for (const x of [-2.35, -0.95, 0.45]) lamp(x, 2.2, -2.0, '#ffc684', 0.68, 2.5, 0.15);
  lamp(-3.1, 1.15, 0.5, '#3f9a68', 0.7, 1.7, 0.4); lamp(0.95, 1.15, 2.8, '#4a7f9e', 0.7, 1.8, 0.4); lamp(SALON, 1.15, -2.7, '#7a56a8', 0.7, 1.8, 0.4);
  // Frosted wall lamps and the green desk light inside the cashier recess.
  for (const s of [-1,1]) lamp(KIOSK[0]+s*.398, 1.71, KIOSK[1]-.913, '#ffd392', .38, 1.28, .217);
  lamp(KIOSK[0]-.59, 1.31, KIOSK[1]+.08, '#ffe6af', .24, .85, .145);
  lamp(4.3, 1.0, Z - 0.5, '#ffbd70', 1.3, 2.6, 0.12); lamp(KIOSK[0] + 0.5, 1.98, KIOSK[1] + 0.6, '#ffca85', 0.78, 2.2); lamp(KIOSK[0], 2.3, KIOSK[1] + 0.9, '#ffcf90', 1.05, 2.6, 0.3); for (const z of [-1.07, -0.29, 0.49, 1.27]) lamp(9.1, 1.5, z, '#ffd9a8', 0.75, 2, 0.25);
  lamp(0.2, 2.3, 0.2, '#ffd9ae', 5.5, 6.5, 0.8); lamp(8.2, 2.3, 0.6, '#ffd2a0', 5, 5, 0.8); lamp(-3.0, 2.3, 0.5, '#ffd9ae', 1.8, 3, 0.4); lamp(-2.7, 2.3, 2.3, '#ffd2a0', 2.6, 3.6, 0.6);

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
  pendant(BAY.coin[0], pendantZ, 2.62, 0.26, mat.shade);
  pendant(-3.0, 0.5, 2.1, 0.3, mat.shade); pendant(1.83, 2.52, 2.2, 0.27, mat.shade2); pendant(0.5, 2.52, 2.2, 0.27, mat.shade2); pendant(SALON - 0.62, -2.5, 2.12, 0.26, mat.shade3); pendant(SALON + 0.62, -2.5, 2.12, 0.26, mat.shade3);

  /* Brass posts by the door, with velvet rope back to the wall */
  for (const x of [-3.5, -2.0]) { k.lathe(mat.brass, [[0, 0.98], [0.035, 0.95], [0.02, 0.9], [0.028, 0.86], [0.018, 0.84], [0.018, 0.06], [0.13, 0.035], [0.14, 0]], x, 0.012, 2.85); solid(x, 3.25, 0.16, 0.95); blob(k, x, 2.85, 0.5, 0.5); k.tube(mat.velvet, [[x, 0.86, 2.87], [x, 0.68, 3.06], [x, 0.62, 3.26], [x, 0.7, 3.47], [x, 0.88, Z - 0.05]], 0.021, { seg: 12, len: 30 }); for (const [y, z] of [[0.86, 2.87], [0.88, Z - 0.05]]) k.ball(mat.brass, 0.028, x, y, z); }
  k.build(g); lamps.build(g, { cast: false });
  return { lamps: lights, sky: '#a3a5bf', ground: '#bd7a5e', group: g, colliders, updates, gramophone: new THREE.Vector3(gx, 1.1, gz) };
}
