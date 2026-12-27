import * as THREE from 'three';
import { seeded, TAU } from './util.js';
import { WHEEL, colorOf, REELS } from './logic.js';

export const INK = '#1d1512', CREAM = '#f0e2c4', BRASS = '#c9973f', OX = '#8e1f22', GREEN = '#1c6b46';

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
export function tex(c, { srgb = true, repeat = false, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}
const grains = new Map();
function speckle(g, w, h, n, alpha, rnd, light = 255) {
  const p = Math.min(0.9, (n * 2.6) / (w * h)), key = [p.toFixed(2), alpha, light].join(); let tile = grains.get(key);
  if (!tile) { const [c, q] = canvas(256, 256), im = q.createImageData(256, 256); for (let i = 0; i < im.data.length; i += 4) if (rnd() < p) { im.data[i] = im.data[i + 1] = im.data[i + 2] = rnd() < 0.5 ? 0 : light; im.data[i + 3] = rnd() * alpha * 255; } q.putImageData(im, 0, 0); grains.set(key, (tile = c)); }
  g.save(); g.fillStyle = g.createPattern(tile, 'repeat'); g.fillRect(0, 0, w, h); g.restore();
}

/** Broad oak boards with a narrow inlaid border. Draw once at room scale. */
export function clubFloor(width = 2048, height = 1024) {
  return panel(width, height, (g, w, h) => {
    const rnd = seeded(1934), oak = ['#a46a45', '#a76c48', '#ae734b', '#9c6242', '#a76a44'];
    g.fillStyle = '#663d2a';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 44) {
      for (let x = -Math.floor(rnd() * 300); x < w;) {
        const length = 265 + Math.floor(140 * rnd());
        g.fillStyle = oak[Math.floor(rnd() * oak.length)];
        g.fillRect(x, y, length - 1, 43);
        g.fillStyle = '#ffd49444';
        g.fillRect(x, y, length - 1, 1);
        for (let i = 0; i < 7; i++) {
          const u = x + 6 + rnd() * length * 0.52, v = y + 5 + rnd() * 33;
          const end = u + length * (0.13 + rnd() * 0.29), mid = (u + end) / 2;
          g.fillStyle = i % 2 ? '#56291226' : '#ffcc831f';
          g.beginPath(); g.moveTo(u, v);
          g.quadraticCurveTo(mid, v - 3, end, v + 1);
          g.quadraticCurveTo(mid, v + 1, u, v); g.fill();
        }
        x += length;
      }
    }
    for (const [inset, width, color] of [[88, 21, '#542f24'], [82, 2, '#e7ad61'], [94, 2, '#e7ad61']]) {
      g.strokeStyle = color; g.lineWidth = width;
      g.strokeRect(inset, inset, w - 2 * inset, h - 2 * inset);
    }
  });
}

/** Wood with grain running along U. */
export function wood(base, dark, seed = 1, planks = 0) {
  const W = 1024, H = 512, [c, g] = canvas(W, H), rnd = seeded(seed);
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  const strand = (y, amp, ph, w, a, col) => {
    g.strokeStyle = col; g.globalAlpha = a; g.lineWidth = w; g.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const u = (x / W) * TAU;
      const yy = y + Math.sin(u + ph) * amp + Math.sin(u * 2 + ph * 2.3) * amp * 0.4;
      x ? g.lineTo(x, yy) : g.moveTo(x, yy);
    }
    g.stroke();
  };
  for (let i = 0; i < 260; i++) strand(rnd() * H, 3 + rnd() * 9, rnd() * TAU, 0.6 + rnd() * 3.5, 0.06 + rnd() * 0.22, rnd() < 0.78 ? dark : '#ffd9a0');
  for (let k = 0; k < 2; k++) { // cathedral figure
    const cy = rnd() * H, cx = rnd() * W;
    for (let r = 6; r < 60; r += 5) {
      g.globalAlpha = 0.16; g.strokeStyle = dark; g.lineWidth = 1.6;
      g.beginPath(); g.ellipse(cx, cy, r * 6, r * 0.62, 0, 0, TAU); g.stroke();
    }
  }
  g.globalAlpha = 1;
  speckle(g, W, H, 5000, 0.07, rnd);
  if (planks) for (let i = 0; i < planks; i++) {
    const y = (i * H) / planks;
    g.fillStyle = `rgba(0,0,0,${rnd() * 0.16})`; g.fillRect(0, y, W, H / planks);
    g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(0, y, W, 2.5);
  }
  return tex(c, { repeat: true });
}

/** Midnight paper: gold branches, leaves and blossom, and a magpie here and there. The pattern wraps round on every side. */
export function wallpaper() {
  const S = 512, [c, g] = canvas(S, S), rnd = seeded(5);
  g.fillStyle = '#123c3d'; g.fillRect(0, 0, S, S);
  const fan = (x, y, R) => {
    g.save(); g.beginPath(); g.arc(x, y, R, Math.PI, TAU); g.closePath(); g.clip();
    const gr = g.createRadialGradient(x, y, 4, x, y, R);
    gr.addColorStop(0, '#23605a'); gr.addColorStop(1, '#123f3b');
    g.fillStyle = gr; g.fillRect(x - R, y - R, R * 2, R);
    g.strokeStyle = '#86703f'; g.lineWidth = 2;
    for (const k of [0.3, 0.62, 0.94]) { g.beginPath(); g.arc(x, y, R * k, Math.PI, TAU); g.stroke(); }
    g.lineWidth = 1.5;
    for (let i = 1; i < 10; i++) {
      const a = Math.PI + (i * Math.PI) / 10;
      g.beginPath(); g.moveTo(x + Math.cos(a) * R * 0.3, y + Math.sin(a) * R * 0.3);
      g.lineTo(x + Math.cos(a) * R * 0.9, y + Math.sin(a) * R * 0.9); g.stroke();
    }
    g.fillStyle = '#a5874a';
    for (let i = 0; i < 9; i++) { const a = Math.PI + ((i + 0.5) * Math.PI) / 9; g.beginPath(); g.arc(x + Math.cos(a) * R * 0.78, y + Math.sin(a) * R * 0.78, 3.4, 0, TAU); g.fill(); }
    g.restore();
  };
  const R = 64;
  for (let row = 0; row <= 17; row++) for (let i = -1; i <= 5; i++) fan(i * R * 2 + (row % 2 ? R : 0), row * 32, R);
  speckle(g, S, S, 9000, 0.09, rnd);
  return tex(c, { repeat: true });
}

/** Deco carpet: sunburst fans in rows, wine and midnight with old gold. */
export function carpet() {
  const S = 1024, [c, g] = canvas(S, S), rnd = seeded(9), R = 256; g.fillStyle = '#3d0f1a'; g.fillRect(0, 0, S, S);
  const fan = (x, y, n) => {
    g.save(); g.translate(x, y); const disc = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); }; disc(R, '#b98d49'); disc(R - 7, '#591723'); disc(R - 24, '#b98d49'); disc(R - 28, n % 2 ? '#17284a' : '#4a1220');
    for (let i = 0; i < 9; i++) { const a = Math.PI + ((i + 0.5) / 9) * Math.PI; g.save(); g.rotate(a); g.fillStyle = i % 2 ? '#7a2430' : '#8f6a34'; g.beginPath(); g.moveTo(64, 0); g.lineTo(R - 44, -24); g.quadraticCurveTo(R - 28, 0, R - 44, 24); g.fill(); g.strokeStyle = '#c79c57'; g.lineWidth = 3; g.stroke(); g.restore(); }
    disc(66, '#b98d49'); disc(58, '#17284a'); disc(30, '#c79c57'); disc(20, '#591723'); g.restore();
  };
  for (let row = 0; row <= 10; row++) for (let i = -1; i <= 3; i++) fan(i * 512 + (row % 2 ? 256 : 0), row * 128, row);
  speckle(g, S, S, 70000, 0.17, rnd, 220); return tex(c, { repeat: true, aniso: 16 });
}

/** Black-green marble with pale veins. */
export function marble() {
  const S = 512, [c, g] = canvas(S, S), r = seeded(21); g.fillStyle = '#1c3a34'; g.fillRect(0, 0, S, S); for (let i = 0; i < 60; i++) { const x = r() * S, y = r() * S, q = g.createRadialGradient(x, y, 0, x, y, 40 + r() * 90); q.addColorStop(0, r() < 0.5 ? 'rgba(52,96,84,.35)' : 'rgba(8,22,20,.4)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, S, S); }
  for (let i = 0; i < 16; i++) { let x = r() * S, y = r() * S, a = r() * TAU; g.strokeStyle = `rgba(222,226,205,${0.12 + r() * 0.4})`; g.lineWidth = 0.6 + r() * 2; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 26; k++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * 16; y += Math.sin(a) * 16; g.lineTo(x, y); } g.stroke(); } return tex(c, { repeat: true });
}

/** Height map of a pressed tin tile. */
export function tin() {
  const S = 256, [c, g] = canvas(S, S);
  g.fillStyle = '#777'; g.fillRect(0, 0, S, S);
  g.filter = 'blur(2px)';
  g.strokeStyle = '#ddd'; g.lineWidth = 9; g.strokeRect(6, 6, S - 12, S - 12);
  g.strokeStyle = '#333'; g.lineWidth = 6; g.strokeRect(26, 26, S - 52, S - 52);
  g.translate(S / 2, S / 2);
  for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.fillStyle = '#ccc'; g.beginPath(); g.ellipse(0, -46, 15, 34, 0, 0, TAU); g.fill(); g.strokeStyle = '#333'; g.lineWidth = 3; g.stroke(); }
  g.fillStyle = '#eee'; g.beginPath(); g.arc(0, 0, 18, 0, TAU); g.fill();
  return tex(c, { srgb: false, repeat: true });
}

export function noiseBump(seed = 3, n = 60000) {
  const S = 512, [c, g] = canvas(S, S); g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  speckle(g, S, S, n, 0.35, seeded(seed)); return tex(c, { srgb: false, repeat: true });
}
export function tufted() {
  const S = 256, [c, g] = canvas(S, S), im = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = (x / S) * TAU, v = (y / S) * TAU;
    const h = 255 * Math.pow(Math.abs(Math.sin((u + v) / 2) * Math.sin((u - v) / 2)), 0.45);
    const i = (y * S + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = h; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return tex(c, { srgb: false, repeat: true });
}
export function radial(inner = 'rgba(0,0,0,.75)', outer = 'rgba(0,0,0,0)') {
  const [c, g] = canvas(128, 128), r = g.createRadialGradient(64, 64, 6, 64, 64, 64);
  r.addColorStop(0, inner); r.addColorStop(1, outer); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return tex(c);
}

/* ---------- Cards ---------- */
export const SUITS = ['♠', '♥', '♦', '♣'];
export const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const ATLAS = { cols: 13, rows: 5, cw: 236, ch: 330 };
function suitPath(g, s, x, y, r) { // drawn shapes, so they do not depend on installed fonts
  g.save(); g.translate(x, y); g.scale(r, r); g.beginPath();
  if (s === 1) { g.moveTo(0, 0.95); g.bezierCurveTo(-1.5, -0.1, -0.85, -1.15, 0, -0.42); g.bezierCurveTo(0.85, -1.15, 1.5, -0.1, 0, 0.95); }
  else if (s === 2) { g.moveTo(0, -1.05); g.quadraticCurveTo(0.35, -0.4, 0.78, 0); g.quadraticCurveTo(0.35, 0.4, 0, 1.05); g.quadraticCurveTo(-0.35, 0.4, -0.78, 0); g.quadraticCurveTo(-0.35, -0.4, 0, -1.05); }
  else if (s === 0) { g.moveTo(0, -1); g.bezierCurveTo(1.6, 0.25, 0.8, 1.05, 0.1, 0.45); g.lineTo(0.35, 1); g.lineTo(-0.35, 1); g.lineTo(-0.1, 0.45); g.bezierCurveTo(-0.8, 1.05, -1.6, 0.25, 0, -1); }
  else { g.arc(0, -0.5, 0.46, 0, TAU); g.moveTo(-0.04, 0.2); g.arc(-0.5, 0.2, 0.46, 0, TAU); g.moveTo(0.96, 0.2); g.arc(0.5, 0.2, 0.46, 0, TAU); g.moveTo(0.08, 0); g.lineTo(0.35, 1); g.lineTo(-0.35, 1); g.lineTo(-0.08, 0); }
  g.fill(); g.restore();
}
const PIPS = {
  2: [[0, -1], [0, 1]], 3: [[0, -1], [0, 0], [0, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  7: [[-1, -1], [1, -1], [0, -0.5], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  8: [[-1, -1], [1, -1], [0, -0.5], [-1, 0], [1, 0], [0, 0.5], [-1, 1], [1, 1]],
  9: [[-1, -1], [1, -1], [-1, -0.33], [1, -0.33], [0, 0], [-1, 0.33], [1, 0.33], [-1, 1], [1, 1]],
  10: [[-1, -1], [1, -1], [0, -0.67], [-1, -0.33], [1, -0.33], [-1, 0.33], [1, 0.33], [0, 0.67], [-1, 1], [1, 1]],
};
export function magpie(g, x, y, s, { body = INK, belly = CREAM, tail = '#1f7f86', beak = BRASS } = {}) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.fillStyle = tail; g.beginPath(); g.moveTo(-0.25, 0.25); g.quadraticCurveTo(-0.9, 0.55, -1.15, 1.05); g.quadraticCurveTo(-0.6, 0.85, -0.05, 0.42); g.fill();
  g.fillStyle = body; g.beginPath(); g.moveTo(0.5, -0.62); g.bezierCurveTo(0.2, -1.05, -0.25, -0.75, -0.2, -0.35); g.bezierCurveTo(-0.55, 0.05, -0.55, 0.45, -0.2, 0.55); g.bezierCurveTo(0.35, 0.65, 0.65, 0.1, 0.42, -0.35); g.closePath(); g.fill();
  g.fillStyle = belly; g.beginPath(); g.ellipse(0.16, 0.2, 0.2, 0.3, 0.35, 0, TAU); g.fill();
  g.fillStyle = tail; g.beginPath(); g.ellipse(-0.22, 0.13, 0.15, 0.36, 0.5, 0, TAU); g.fill();
  g.fillStyle = beak; g.beginPath(); g.moveTo(0.38, -0.72); g.lineTo(0.85, -0.5); g.lineTo(0.42, -0.46); g.fill();
  g.fillStyle = belly; g.beginPath(); g.arc(0.2, -0.62, 0.075, 0, TAU); g.fill();
  g.strokeStyle = beak; g.lineWidth = 0.06; g.beginPath(); g.moveTo(0, 0.55); g.lineTo(0.05, 0.95); g.moveTo(0.18, 0.52); g.lineTo(0.25, 0.95); g.stroke();
  g.restore();
}
export function cardAtlas() {
  const { cols, rows, cw, ch } = ATLAS, [c, g] = canvas(cols * cw, rows * ch);
  const cell = (i, j, fn) => { g.save(); g.translate(i * cw, j * ch); g.beginPath(); g.roundRect(1, 1, cw - 2, ch - 2, 20); g.clip(); fn(); g.restore(); };
  for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) cell(r - 1, s, () => {
    g.fillStyle = '#fbf4e2'; g.fillRect(0, 0, cw, ch);
    g.strokeStyle = 'rgba(80,55,30,.35)'; g.lineWidth = 3; g.beginPath(); g.roundRect(2, 2, cw - 4, ch - 4, 19); g.stroke();
    const col = s === 1 || s === 2 ? '#b3191f' : '#191414';
    const corner = () => {
      g.fillStyle = col; g.font = '700 74px "Barlow Condensed"'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(RANKS[r], 38, 46); suitPath(g, s, 38, 104, 19);
    };
    corner(); g.save(); g.translate(cw, ch); g.rotate(Math.PI); corner(); g.restore();
    g.fillStyle = col;
    if (r === 1) suitPath(g, s, cw / 2, ch / 2, 62);
    else if (r <= 10) for (const [px, py] of PIPS[r]) {
      g.save(); g.translate(cw / 2 + px * 38, ch / 2 + py * 98); if (py > 0) g.rotate(Math.PI); suitPath(g, s, 0, 0, 21); g.restore();
    } else for (const half of [0, 1]) { // mirrored court figure
      g.save(); g.translate(cw / 2, ch / 2); if (half) g.rotate(Math.PI);
      g.beginPath(); g.rect(-54, -128, 108, 128); g.clip();
      g.fillStyle = '#efdcae'; g.fillRect(-54, -128, 108, 128);
      g.fillStyle = col; g.beginPath(); g.moveTo(-54, 0); g.lineTo(-46, -38); g.lineTo(0, -56); g.lineTo(46, -38); g.lineTo(54, 0); g.fill();
      g.fillStyle = '#d29c37'; g.beginPath(); g.moveTo(-14, 0); g.lineTo(0, -52); g.lineTo(14, 0); g.fill();
      g.fillStyle = '#f0c9a0'; g.beginPath(); g.ellipse(0, -72, 20, 25, 0, 0, TAU); g.fill();
      g.fillStyle = r === 12 ? '#8a4b1f' : '#3a2416';
      g.beginPath(); g.arc(-19, -70, r === 12 ? 13 : 8, 0, TAU); g.arc(19, -70, r === 12 ? 13 : 8, 0, TAU); g.fill();
      if (r === 13) { g.beginPath(); g.ellipse(0, -52, 15, 12, 0, 0, TAU); g.fill(); }
      g.fillStyle = '#1c1512'; g.beginPath(); g.arc(-7, -74, 2.6, 0, TAU); g.arc(7, -74, 2.6, 0, TAU); g.fill();
      g.fillStyle = '#d29c37'; g.beginPath();
      if (r === 11) g.roundRect(-24, -106, 48, 13, 5);
      else { g.moveTo(-24, -92); g.lineTo(-27, -120); g.lineTo(-11, -104); g.lineTo(0, -125); g.lineTo(11, -104); g.lineTo(27, -120); g.lineTo(24, -92); }
      g.fill();
      g.fillStyle = col; suitPath(g, s, -39, -109, 11);
      g.restore();
      g.strokeStyle = '#a97a2a'; g.lineWidth = 3; g.strokeRect(cw / 2 - 54, ch / 2 - 128, 108, 256);
    }
  });
  cell(0, 4, () => {
    g.fillStyle = '#fbf4e2'; g.fillRect(0, 0, cw, ch);
    g.fillStyle = '#7c1a20'; g.beginPath(); g.roundRect(13, 13, cw - 26, ch - 26, 10); g.fill(); g.save(); g.clip();
    g.strokeStyle = '#d9a95a'; g.lineWidth = 2;
    for (let y = 20; y < ch + 40; y += 20) for (let x = ((y / 20) % 2) * 20; x < cw + 40; x += 40) { g.beginPath(); g.arc(x, y, 19, Math.PI, TAU); g.stroke(); g.beginPath(); g.arc(x, y, 9, Math.PI, TAU); g.stroke(); }
    g.restore();
    g.fillStyle = '#7c1a20'; g.beginPath(); g.ellipse(cw / 2, ch / 2, 62, 78, 0, 0, TAU); g.fill(); g.strokeStyle = '#d9a95a'; g.lineWidth = 4; g.stroke();
    magpie(g, cw / 2, ch / 2 - 4, 46, { body: '#f3e3bd', belly: '#7c1a20', tail: '#d9a95a', beak: '#d9a95a' });
  });
  return tex(c, { aniso: 16 });
}

/* ---------- Table layouts ---------- */
export function felt(w, h, base, paint, seed = 2) {
  const [c, g] = canvas(w, h);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  paint(g, w, h);
  speckle(g, w, h, (w * h) / 26, 0.13, seeded(seed));
  return tex(c, { aniso: 16 });
}
export function arcText(g, text, cx, cy, r, mid, size, font = 'Limelight', dir = 1) {
  g.font = `${size}px "${font}"`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const widths = [...text].map((ch) => g.measureText(ch).width + size * 0.05), total = widths.reduce((a, b) => a + b, 0);
  let a = mid - (dir * total) / 2 / r;
  [...text].forEach((ch, i) => {
    a += (dir * widths[i]) / 2 / r;
    g.save(); g.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.rotate(a + (dir > 0 ? Math.PI / 2 : -Math.PI / 2)); g.fillText(ch, 0, 0); g.restore();
    a += (dir * widths[i]) / 2 / r;
  });
}

/** Top-down disc for the roulette rotor. Pocket i is centred at angle i/37 of a turn, x = cos, y(z) = sin. */
export function wheelDisc() {
  const S = 1536, [c, g] = canvas(S, S), m = S / 2, step = TAU / 37;
  g.translate(m, m);
  const R = m; // disc edge = rotor radius 0.285
  WHEEL.forEach((n, i) => {
    const a = i * step, col = { green: '#1b7a45', red: '#a81c22', black: '#17120f' }[colorOf(n)];
    g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, a - step / 2, a + step / 2); g.closePath(); g.fill();
    g.strokeStyle = '#d9b266'; g.lineWidth = 5; g.beginPath(); g.moveTo(Math.cos(a - step / 2) * R * 0.6, Math.sin(a - step / 2) * R * 0.6); g.lineTo(Math.cos(a - step / 2) * R, Math.sin(a - step / 2) * R); g.stroke();
    g.save(); g.rotate(a); g.translate(R * 0.905, 0); g.rotate(Math.PI / 2);
    g.fillStyle = '#f8ecd0'; g.font = '700 84px "Barlow Condensed"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 0, 4); g.restore();
  });
  const sh = g.createRadialGradient(0, 0, R * 0.55, 0, 0, R * 0.83);
  sh.addColorStop(0, 'rgba(0,0,0,.55)'); sh.addColorStop(1, 'rgba(0,0,0,.12)'); g.fillStyle = sh; g.beginPath(); g.arc(0, 0, R * 0.825, 0, TAU); g.fill();
  g.strokeStyle = '#e2bd73'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, R * 0.825, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, 0, R * 0.99, 0, TAU); g.stroke();
  g.save(); g.beginPath(); g.arc(0, 0, R * 0.62, 0, TAU); g.clip();
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#5a2d14' : '#7b431e'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 0.62, (i * TAU) / 16, ((i + 1) * TAU) / 16); g.fill(); }
  g.restore();
  return tex(c, { aniso: 16 });
}

/* ---------- Slot symbols ---------- */
export function symbol(g, name, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100); g.lineJoin = 'round'; g.lineCap = 'round';
  const out = (w = 5) => { g.strokeStyle = '#2a1510'; g.lineWidth = w; g.stroke(); };
  const shine = (cx, cy, rx, ry, a = -0.6) => { g.fillStyle = 'rgba(255,255,255,.65)'; g.beginPath(); g.ellipse(cx, cy, rx, ry, a, 0, TAU); g.fill(); };
  if (name === 'cherry') {
    g.strokeStyle = '#3d6b2a'; g.lineWidth = 6; g.beginPath(); g.moveTo(-20, 14); g.quadraticCurveTo(-12, -22, 14, -38); g.quadraticCurveTo(16, -8, 21, 12); g.stroke();
    g.fillStyle = '#5a9a38'; g.beginPath(); g.moveTo(14, -38); g.quadraticCurveTo(36, -56, 46, -34); g.quadraticCurveTo(30, -24, 14, -38); g.fill(); out(3);
    for (const [cx, cy] of [[-20, 24], [22, 24]]) { g.fillStyle = '#c81e28'; g.beginPath(); g.arc(cx, cy, 20, 0, TAU); g.fill(); out(); shine(cx - 7, cy - 7, 6, 4); }
  } else if (name === 'lemon') {
    g.rotate(-0.35); g.fillStyle = '#f2c52e'; g.beginPath(); g.moveTo(-46, 0); g.quadraticCurveTo(-36, -8, -32, -14); g.quadraticCurveTo(0, -44, 32, -14); g.quadraticCurveTo(36, -8, 46, 0); g.quadraticCurveTo(36, 8, 32, 14); g.quadraticCurveTo(0, 44, -32, 14); g.quadraticCurveTo(-36, 8, -46, 0); g.fill(); out(); shine(-12, -13, 11, 5, -0.4);
  } else if (name === 'plum') {
    g.fillStyle = '#6a2c86'; g.beginPath(); g.ellipse(0, 6, 31, 34, 0, 0, TAU); g.fill(); out();
    g.strokeStyle = '#41185a'; g.lineWidth = 4; g.beginPath(); g.moveTo(2, -26); g.quadraticCurveTo(12, 6, 2, 38); g.stroke();
    g.fillStyle = '#5a9a38'; g.beginPath(); g.moveTo(0, -28); g.quadraticCurveTo(22, -52, 34, -34); g.quadraticCurveTo(20, -22, 0, -28); g.fill(); out(3); shine(-13, -8, 6, 11, 0.4);
  } else if (name === 'bell') {
    g.fillStyle = '#e2a92c'; g.beginPath(); g.moveTo(-38, 24); g.quadraticCurveTo(-24, 12, -23, -10); g.quadraticCurveTo(-20, -36, 0, -38); g.quadraticCurveTo(20, -36, 23, -10); g.quadraticCurveTo(24, 12, 38, 24); g.closePath(); g.fill(); out();
    g.fillStyle = '#a56a14'; g.beginPath(); g.arc(0, 32, 9, 0, TAU); g.fill(); out(4); g.beginPath(); g.arc(0, -41, 6, 0, TAU); g.stroke(); shine(-10, -14, 5, 13, 0.25);
  } else if (name === 'bar') {
    for (const yy of [-29, 0, 29]) { g.fillStyle = '#1f1714'; g.beginPath(); g.roundRect(-42, yy - 13, 84, 25, 5); g.fill(); g.strokeStyle = '#d4a344'; g.lineWidth = 3.5; g.stroke(); g.fillStyle = '#f5e6c2'; g.font = '700 25px "Barlow Condensed"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('B A R', 0, yy + 1); }
  } else if (name === 'seven') {
    g.beginPath(); g.moveTo(-32, -38); g.lineTo(34, -38); g.lineTo(34, -22); g.quadraticCurveTo(6, 4, 2, 40); g.lineTo(-20, 40); g.quadraticCurveTo(-14, 4, 8, -18); g.lineTo(-22, -18); g.lineTo(-22, -8); g.lineTo(-32, -8); g.closePath();
    g.fillStyle = '#cf1f25'; g.fill(); g.strokeStyle = '#e8b94e'; g.lineWidth = 9; g.stroke(); out(3.5); g.fillStyle = '#cf1f25'; g.fill();
  } else if (name === 'magpie') magpie(g, 4, -2, 42);
  g.restore();
}
/** Strip whose stop k is centred at v = k/16. */
export function reelStrip(reel, blur) {
  const N = 16, cw = 232, ch = 200, H = N * ch, [c, g] = canvas(cw, H);
  const draw = (gg) => {
    gg.fillStyle = '#f4e9cf'; gg.fillRect(0, 0, cw, H);
    REELS[reel].forEach((s, k) => { for (const o of [0, H]) symbol(gg, s, cw / 2, k * ch + o, 172); });
    gg.fillStyle = 'rgba(90,60,30,.18)';
    for (let k = 0; k < N; k++) gg.fillRect(0, (k + 0.5) * ch - 1.5, cw, 3);
  };
  if (!blur) draw(g);
  else {
    const [c2, g2] = canvas(cw, H); draw(g2);
    const n = 24; for (let i = 0; i < n; i++) { g.globalAlpha = 1 / (i + 1); const o = ((i / (n - 1)) - 0.5) * 150; g.drawImage(c2, 0, o); g.drawImage(c2, 0, o - H); g.drawImage(c2, 0, o + H); }
  }
  const t = tex(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

/** Generic painted panel. */
export function panel(w, h, paint, opts) { const [c, g] = canvas(w, h); paint(g, w, h); return tex(c, opts); }

// Painted once at startup. All of the lettering and the bird share one cutout.
export function clubSign() {
  return panel(1536, 412, (c) => {
    const black = '#231612', cream = '#ffe3a6', gold = '#eea33f', red = '#c73223';
    const paint = (path, fill, width = 7, stroke = black) => {
      const shape = new Path2D(path);
      c.fillStyle = fill; c.fill(shape);
      if (width) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(shape); }
    };
    const oval = (x, y, w, h, color, tilt = 0) => {
      c.beginPath(); c.ellipse(x, y, w, h, tilt, 0, TAU); c.fillStyle = color; c.fill();
    };
    c.lineJoin = c.lineCap = 'round';
    paint('M18 400 V330 Q18 225 148 222 Q300 220 396 184 Q768 98 1140 184 Q1236 220 1388 222 Q1518 225 1518 330 V400 Z', gold, 14);
    paint('M39 380 V330 Q39 247 150 244 Q302 240 400 205 Q768 117 1136 205 Q1234 240 1386 244 Q1497 247 1497 330 V380 Z', '#68311e');
    // Swept tail and white wing stripe.
    paint('M788 178 C670 163 610 63 455 119 Q530 119 590 169 Q461 119 371 185 Q477 161 584 207 Q676 235 788 205 Z', black);
    paint('M497 173 Q564 159 661 207 Q625 209 589 194 Z', cream, 0);
    oval(703, 183, 92, 41, black, -0.1);
    oval(776, 129, 91, 86, black);
    paint('M757 186 C673 125 762 65 790 94 C828 46 879 122 847 169 Q816 220 757 186 Z', cream, 0);
    oval(792, 123, 9, 22, black, -0.24); oval(828, 114, 8, 20, black, -0.24);
    paint('M800 145 Q870 98 939 104 Q916 121 876 143 Q859 193 810 166 Z', gold);
    paint('M802 144 Q843 159 885 136 Q847 178 802 144 Z', black, 3);
    // Bowler and bow tie.
    c.save(); c.translate(723,77); c.rotate(-0.43);
    paint('M-57 0 Q-57 -67 0 -66 Q57 -66 57 0 Z', '#412a21', 9);
    paint('M-57 -21 H57 V-5 H-57 Z', red, 4);
    oval(0, 0, 86, 11, black); c.restore();
    paint('M755 196 Q701 161 710 211 Q707 237 756 212 Q812 234 795 187 Q789 175 755 196 Z', red);
    oval(755,204,14,14,black); oval(755,204,9,9,red);
    // A lucky coin balanced on the wing.
    paint('M826 195 Q912 221 962 161 Q969 141 981 153 Q995 177 965 191 Q919 229 859 220 Z', black);
    oval(1003, 116, 50, 51, black); oval(1003, 116, 43, 44, gold);
    oval(1008, 113, 34, 37, '#bc691f'); oval(1012, 113, 30, 33, '#ffcd56');
    paint('M1010 91 L1015 108 L1028 113 L1015 118 L1010 135 L1005 118 L992 113 L1005 108 Z', cream, 0);
    paint('M1076 72 l29 -17 M1080 106 l38 1 M1048 46 l12 -23', black, 10);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '147px Yellowtail';
    c.strokeStyle = black; c.lineWidth = 15;
    c.strokeText('The Magpie Room', 768, 302, 1290);
    c.fillStyle = cream; c.fillText('The Magpie Room', 768, 298, 1290);
  });
}

export function poster(kind) {
  return panel(512, 720, (g, w, h) => {
    const P = [
      { bg: '#d9b56a', fg: '#8e1f22', t: 'THE MAGPIE', s: 'CARDS · WHEEL · SPIRITS' },
      { bg: '#16494b', fg: '#e8c987', t: 'MOONLIGHT', s: 'DANCING UNTIL FOUR' },
      { bg: '#efe0bd', fg: '#1c1613', t: 'RIVIERA', s: 'BY NIGHT TRAIN' },
      { bg: '#7a1f24', fg: '#f0d79b', t: 'VERMOUTH', s: 'THE BITTER HOUR' },
      { bg: '#f0dcae', fg: '#1c5a4b', t: 'TANGIER', s: 'MINT TEA AT SUNDOWN' },
      { bg: '#1b2c44', fg: '#ecc97e', t: 'I.O.U.', s: 'THE MAGPIE NEVER FORGETS' },
    ][kind];
    g.fillStyle = P.bg; g.fillRect(0, 0, w, h);
    g.save(); g.beginPath(); g.rect(28, 28, w - 56, h - 210); g.clip();
    if (kind === 0) {
      for (let i = 0; i < 24; i++) { g.fillStyle = i % 2 ? '#e9cd8d' : '#c99a45'; g.beginPath(); g.moveTo(w / 2, 330); g.arc(w / 2, 330, 640, (i * TAU) / 24, ((i + 1) * TAU) / 24); g.fill(); }
      g.fillStyle = P.fg; g.beginPath(); g.arc(w / 2, 300, 165, 0, TAU); g.fill(); magpie(g, w / 2, 300, 140, { tail: '#2a8f92' });
    } else if (kind === 1) {
      g.fillStyle = '#0d3032'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8c987'; g.beginPath(); g.arc(330, 190, 96, 0, TAU); g.fill();
      for (let i = 0; i < 9; i++) { const bh = 110 + ((i * 67) % 170); g.fillStyle = i % 2 ? '#1d5b5d' : '#16494b'; g.fillRect(24 + i * 54, 540 - bh, 50, bh); g.fillStyle = '#e8c987'; for (let y = 552 - bh; y < 530; y += 24) if ((i * 7 + y) % 3) g.fillRect(36 + i * 54, y, 9, 11); }
    } else if (kind === 2) {
      g.fillStyle = '#d8793b'; g.fillRect(0, 0, w, 270); g.fillStyle = '#f3c65e'; g.beginPath(); g.arc(w / 2, 270, 120, Math.PI, TAU); g.fill();
      g.fillStyle = '#1f6d74'; g.fillRect(0, 270, w, 300); g.fillStyle = '#1c1613'; g.beginPath(); g.moveTo(90, 520); g.lineTo(230, 250); g.lineTo(292, 250); g.lineTo(440, 520); g.fill();
      g.fillStyle = '#8e1f22'; g.beginPath(); g.roundRect(196, 250, 130, 200, 46); g.fill(); g.fillStyle = '#f3e0a8'; g.beginPath(); g.arc(261, 370, 26, 0, TAU); g.fill(); g.fillRect(212, 290, 98, 30);
    } else if (kind === 5) { // a bird, a coin and a long memory
      g.fillStyle = '#122036'; g.fillRect(0, 0, w, h); g.fillStyle = '#ecc97e'; g.beginPath(); g.arc(w / 2, 262, 172, 0, TAU); g.fill(); g.fillStyle = '#f6dfa6'; g.beginPath(); g.arc(w / 2 - 14, 250, 146, 0, TAU); g.fill(); for (let i = 0; i < 26; i++) { g.fillStyle = '#ecc97e'; g.beginPath(); g.arc((i * 137) % w, (i * 83) % 420, 2 + (i % 3), 0, TAU); g.fill(); }
      g.strokeStyle = '#7d4a2a'; g.lineWidth = 16; g.beginPath(); g.moveTo(0, 440); g.quadraticCurveTo(240, 400, 512, 452); g.stroke(); magpie(g, 232, 300, 128, { tail: '#2c7f8d' }); g.fillStyle = '#d8902f'; g.beginPath(); g.arc(352, 246, 30, 0, TAU); g.fill(); g.strokeStyle = '#122036'; g.lineWidth = 5; g.beginPath(); g.arc(352, 246, 21, 0, TAU); g.stroke();
    } else if (kind === 4) { // a tea glass and pot under a horseshoe arch
      g.fillStyle = '#1c5a4b'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8a24a'; g.beginPath(); g.arc(w / 2, 236, 158, Math.PI * 0.86, Math.PI * 2.14); g.lineTo(394, 560); g.lineTo(118, 560); g.fill(); g.fillStyle = '#c9512f'; g.beginPath(); g.arc(w / 2, 300, 74, 0, TAU); g.fill(); g.fillStyle = '#7a2b22'; g.fillRect(118, 418, 276, 130);
      g.strokeStyle = '#f0dcae'; g.lineWidth = 7; g.beginPath(); g.arc(w / 2, 236, 172, Math.PI * 0.86, Math.PI * 2.14); g.stroke(); for (let i = 0; i < 13; i++) { const a = Math.PI * (0.92 + i * 0.0965); g.fillStyle = i % 2 ? '#f0dcae' : '#e8a24a'; g.beginPath(); g.arc(w / 2 + Math.cos(a) * 200, 236 + Math.sin(a) * 200, 10, 0, TAU); g.fill(); }
      g.fillStyle = '#e9e4d6'; g.beginPath(); g.ellipse(224, 414, 62, 50, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(186, 376); g.quadraticCurveTo(224, 306, 262, 376); g.fill(); g.beginPath(); g.arc(224, 330, 9, 0, TAU); g.fill(); g.strokeStyle = '#e9e4d6'; g.lineWidth = 13; g.beginPath(); g.moveTo(276, 420); g.quadraticCurveTo(314, 412, 322, 360); g.stroke(); g.lineWidth = 9; g.beginPath(); g.arc(158, 410, 30, 1.2, 5.1); g.stroke();
      g.fillStyle = '#d99a2b'; g.beginPath(); g.moveTo(312, 414); g.lineTo(364, 414); g.lineTo(357, 476); g.lineTo(319, 476); g.fill(); g.fillStyle = '#4f9a4a'; for (const s of [-1, 0, 1]) { g.beginPath(); g.ellipse(338 + s * 13, 400 - (s ? 0 : 11), 8, 17, s * 0.6, 0, TAU); g.fill(); }
    } else {
      g.fillStyle = '#5c1519'; g.beginPath(); g.arc(w / 2, 290, 210, 0, TAU); g.fill();
      g.fillStyle = '#f0d79b'; g.beginPath(); g.moveTo(130, 160); g.lineTo(382, 160); g.lineTo(264, 330); g.lineTo(264, 460); g.lineTo(330, 480); g.lineTo(182, 480); g.lineTo(248, 460); g.lineTo(248, 330); g.fill();
      g.fillStyle = '#c0392b'; g.beginPath(); g.moveTo(168, 196); g.lineTo(344, 196); g.lineTo(256, 316); g.fill(); g.fillStyle = '#6f8f3a'; g.beginPath(); g.arc(270, 214, 24, 0, TAU); g.fill();
    }
    g.restore();
    g.strokeStyle = P.fg; g.lineWidth = 8; g.strokeRect(20, 20, w - 40, h - 40);
    g.fillStyle = P.fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '66px Limelight'; g.fillText(P.t, w / 2, h - 122, w - 80); g.font = '600 30px "Barlow Condensed"'; g.fillText(P.s, w / 2, h - 66, w - 90);
  });
}

/** The founder: a magpie of means, painted in oils. Shapes first, then the whole picture is gone over with a brush. */
export function portrait() {
  return panel(832, 1024, (g, w, h) => {
    const P = (pts, f) => { g.fillStyle = f; g.beginPath(); pts.forEach((p, i) => (i ? (p.length === 2 ? g.lineTo(...p) : p.length === 4 ? g.quadraticCurveTo(...p) : g.bezierCurveTo(...p)) : g.moveTo(...p))); g.closePath(); g.fill(); };
    const grad = (x0, y0, x1, y1, ...c) => { const q = g.createLinearGradient(x0, y0, x1, y1); c.forEach((a, i) => q.addColorStop(i / (c.length - 1), a)); return q; }, disc = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    let q = g.createRadialGradient(330, 400, 60, 416, 480, 760); q.addColorStop(0, '#8a6a3c'); q.addColorStop(0.45, '#54402a'); q.addColorStop(1, '#1d140e'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    P([[0, 0], [190, 0], [150, 300, 205, 560], [160, 820, 90, 1024], [0, 1024]], grad(0, 0, 200, 0, '#3d0f14', '#7b2026', '#4a1217', '#7b2026', '#35100f')); // a curtain
    /* coat, shoulders to the frame */
    P([[60, 1024], [80, 800, 250, 738], [330, 700, 416, 700], [520, 700, 600, 744], [770, 812, 790, 1024]], grad(80, 720, 780, 1024, '#7d2830', '#4f141c', '#2a0a10')); P([[60, 1024], [80, 800, 250, 738], [200, 850, 210, 1024]], '#5f1a22');
    P([[336, 706], [430, 690, 520, 706], [470, 900, 440, 1024], [388, 1024], [366, 860, 336, 706]], grad(330, 700, 530, 760, '#cbbd9a', '#fff6de', '#d9caa6')); // shirt front
    P([[262, 1024], [280, 880, 342, 800], [400, 930, 416, 1024]], '#c79a45'); P([[416, 1024], [440, 920, 520, 800], [580, 890, 596, 1024]], '#a97c30'); for (let y = 900; y < 1024; y += 44) disc(416, y, 9, '#f3d48a'); // waistcoat
    P([[318, 700], [250, 760, 246, 850], [300, 846], [290, 880], [352, 1010], [372, 860, 346, 716]], '#1d1216'); P([[530, 700], [604, 770, 606, 850], [552, 848], [560, 882], [492, 1010], [476, 860, 512, 716]], '#140c10'); // lapels
    disc(598, 890, 26, '#d8a93f'); disc(598, 890, 17, '#7a1f24'); P([[582, 846], [614, 846], [608, 868], [588, 868]], '#2f5f8c'); P([[210, 850], [262, 842], [258, 878], [214, 886]], '#f0e6cc'); // medal, handkerchief
    /* collar and cravat */
    P([[330, 712], [326, 640, 344, 622], [416, 676], [492, 620], [512, 650, 508, 712], [416, 742]], '#f5ead0'); P([[372, 690], [416, 712], [462, 688], [476, 742, 416, 736], [356, 742, 372, 690]], '#1f5a5e'); P([[416, 726], [470, 760, 452, 838], [416, 872], [378, 836, 416, 726]], grad(380, 730, 460, 860, '#2f8084', '#153f43')); disc(416, 752, 11, '#ffe9ae');
    /* head: blue-black feathers, three-quarter to the right */
    P([[326, 668], [286, 560, 292, 470], [296, 352, 414, 340], [536, 338, 546, 452], [552, 540, 508, 604], [496, 640, 504, 676], [416, 716, 326, 668]], grad(290, 360, 550, 640, '#35506a', '#141a24', '#0a0c12'));
    P([[322, 640], [292, 540, 306, 460], [330, 540, 372, 652]], 'rgba(86,140,170,.35)'); for (let i = 0; i < 90; i++) { const a = i * 2.4, r = Math.sqrt(i / 90), x = 404 + Math.cos(a) * r * 104, y = 520 + Math.sin(a) * r * 140; g.strokeStyle = i % 3 ? 'rgba(72,104,140,.3)' : 'rgba(6,8,12,.6)'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 9, y + 10, x - 12, y + 24); g.stroke(); }
    P([[512, 452], [610, 446, 706, 520], [612, 528, 520, 528]], grad(520, 450, 640, 530, '#77716a', '#33302e', '#191716')); P([[518, 530], [604, 534, 676, 530], [600, 566, 512, 560]], '#221f1d'); g.strokeStyle = 'rgba(255,240,210,.55)'; g.lineWidth = 6; g.beginPath(); g.moveTo(530, 466); g.quadraticCurveTo(604, 464, 668, 504); g.stroke(); disc(556, 490, 6, '#0d0b0a');
    disc(452, 462, 33, '#0b0d12'); disc(452, 462, 25, '#8a4a1a'); disc(455, 462, 16, '#0a0706'); disc(462, 453, 7, '#fff8e4'); g.strokeStyle = '#e7bd5c'; g.lineWidth = 9; g.beginPath(); g.arc(452, 462, 47, 0, TAU); g.stroke(); g.strokeStyle = 'rgba(255,250,225,.75)'; g.lineWidth = 5; g.beginPath(); g.arc(452, 462, 38, 3.5, 4.5); g.stroke(); g.strokeStyle = '#d6a848'; g.lineWidth = 4; g.beginPath(); g.moveTo(420, 498); g.bezierCurveTo(350, 640, 300, 720, 330, 838); g.stroke();
    P([[404, 408], [450, 384, 506, 416], [456, 404, 404, 420]], '#33465c');
    /* top hat */
    P([[312, 372], [300, 210, 286, 118], [416, 88, 552, 118], [534, 230, 528, 372], [420, 408, 312, 372]], grad(290, 0, 552, 0, '#16161c', '#3b4048', '#17171d', '#0a0a0d')); P([[310, 344], [309, 300], [420, 334, 531, 300], [528, 350], [420, 386, 310, 344]], '#8e1f22'); P([[220, 352], [250, 330, 312, 350], [420, 392, 528, 350], [592, 328, 622, 350], [600, 402, 420, 420], [240, 404, 220, 352]], grad(220, 340, 620, 410, '#3c4048', '#121217', '#26282e')); g.fillStyle = '#23242a'; g.beginPath(); g.ellipse(419, 116, 133, 22, 0, 0, TAU); g.fill();
    /* a hand of cards, held by a wing */
    for (let i = 0; i < 4; i++) { g.save(); g.translate(196, 990); g.rotate(-0.5 + i * 0.26); g.fillStyle = '#f3e8cd'; g.strokeStyle = '#6b5a3e'; g.lineWidth = 3; g.beginPath(); g.roundRect(-38, -170, 80, 130, 8); g.fill(); g.stroke(); g.fillStyle = i % 2 ? '#a3232a' : '#17120f'; g.font = '50px Limelight'; g.textAlign = 'center'; g.fillText('♠♥♣♦'[i], 0, -96); g.restore(); } P([[96, 1024], [120, 930, 190, 922], [270, 926, 304, 1024]], '#161c27'); for (let i = 0; i < 4; i++) { g.strokeStyle = '#3e5a74'; g.lineWidth = 6; g.beginPath(); g.moveTo(130 + i * 40, 1020); g.quadraticCurveTo(140 + i * 34, 960, 166 + i * 26, 936); g.stroke(); }
    /* brushwork */
    const src = g.getImageData(0, 0, w, h).data; let s = 7; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    for (const [n, L, W, al, lim] of [[2600, 46, 16, 0.55, 0], [4600, 19, 7, 0.62, 1]]) for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h; if (!lim && Math.hypot((x - 440) / 210, (y - 480) / 330) < 1) continue; const p = ((y | 0) * w + (x | 0)) * 4, v = (r() - 0.5) * 26, a = Math.sin(x * 0.007) * 1.4 + Math.cos(y * 0.006) * 1.6 + (r() - 0.5) * 0.7; g.strokeStyle = `rgba(${src[p] + v},${src[p + 1] + v * 0.9},${src[p + 2] + v * 0.75},${al})`; g.lineWidth = W * (0.6 + r() * 0.7); g.lineCap = 'round'; g.beginPath(); g.moveTo(x - (Math.cos(a) * L) / 2, y - (Math.sin(a) * L) / 2); g.lineTo(x + (Math.cos(a) * L) / 2, y + (Math.sin(a) * L) / 2); g.stroke(); }
    q = g.createRadialGradient(416, 470, 300, 416, 520, 700); q.addColorStop(0, 'rgba(60,32,8,0)'); q.addColorStop(1, 'rgba(18,9,3,.62)'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  });
}
