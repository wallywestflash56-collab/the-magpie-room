// Playing with fingers. Walking: one thumb on a stick that appears under it, the other looks around, a tap walks somewhere or sits down.
// At a table: slide to aim and lift to put a chip down, hold to take one back, pinch to look closer.
import { clamp } from './util.js';
import { ROOM } from './room.js';
import { BAY } from './arcade.js';

const coarse = matchMedia('(pointer: coarse)'), R = 50;
/** on: is the player using fingers right now. It follows the last thing used, so a laptop with a touch screen gets both. phone: is this a phone or tablet at all (for lighter graphics). */
export const touch = { on: coarse.matches, phone: coarse.matches && navigator.maxTouchPoints > 0, hand: 'left',
  set(on) { if (on !== this.on) { this.on = on; this.show(); this.changed?.(); } }, show() { document.documentElement.classList.toggle('touch', this.on); document.documentElement.dataset.hand = this.hand; },
  buzz(ms = 12) { try { navigator.vibrate?.(ms); } catch { /* not every phone lets a page do this */ } } };
touch.show(); addEventListener('pointerdown', (e) => touch.set(e.pointerType !== 'mouse'), true); addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) touch.set(false); }, true);

export class Thumbs {
  /** on: { seated(), stopped(), tap(x, y), aim(e), lift(), hold(), drop(), pinch(ratio, x, y, dx, dy), look(dx, dy) } */
  constructor(dom, on) {
    this.on = on; this.f = new Map(); this.stick = { x: 0, y: 0, run: false }; this.el = document.getElementById('stick'); this.knob = this.el.firstElementChild;
    for (const n of ['touchstart', 'touchmove', 'touchend']) dom.addEventListener(n, (e) => e.cancelable && e.preventDefault(), { passive: false }); // no imitation mouse clicks, page scrolling or double-tap zoom
    addEventListener('gesturestart', (e) => e.preventDefault()); // Safari zooms the whole page otherwise
    const mine = (fn) => (e) => { if (e.pointerType !== 'mouse') fn(e); };
    dom.addEventListener('pointerdown', mine((e) => { try { dom.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ } this.down(e); })); dom.addEventListener('pointermove', mine((e) => this.move(e))); dom.addEventListener('pointerup', mine((e) => this.up(e))); dom.addEventListener('pointercancel', mine((e) => this.up(e, true))); addEventListener('blur', () => this.reset());
  }
  /** Is a finger resting on the picture? Used to hurry a slow dealer along. */
  get resting() { const now = performance.now(); for (const p of this.f.values()) if (now - p.t > 260) return true; return false; }
  get aiming() { for (const p of this.f.values()) if (p.role === 'aim') return p; return null; }
  reset() { for (const p of this.f.values()) clearTimeout(p.timer); this.f.clear(); this.rest(); this.on.drop(); }
  rest() { this.stick.x = this.stick.y = 0; this.stick.run = false; this.el.classList.remove('held', 'run'); this.el.style.cssText = ''; this.knob.style.transform = ''; }
  down(e) {
    if (this.on.stopped()) return; const p = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), far: 0, role: '' }, all = [...this.f.values()]; this.f.set(e.pointerId, p);
    if (this.on.seated()) {
      if (!all.length) { p.role = 'aim'; this.on.aim(e); p.timer = setTimeout(() => { if (p.role === 'aim' && p.far < 12 && this.on.hold()) { p.role = 'done'; touch.buzz(18); } }, 460); }
      else if (all.length === 1) { const a = all[0]; clearTimeout(a.timer); a.role = p.role = 'pinch'; this.on.drop(); }
      return;
    }
    const left = e.clientX < innerWidth * (touch.hand === 'left' ? 0.45 : 0.55), low = e.clientY > innerHeight * 0.32;
    if (low && left === (touch.hand === 'left') && !all.some((q) => q.role === 'stick')) { p.role = 'stick'; } else if (!all.some((q) => q.role === 'look')) p.role = 'look';
  }
  move(e) {
    const p = this.f.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.far = Math.max(p.far, Math.hypot(e.clientX - p.x0, e.clientY - p.y0));
    if (p.role === 'pinch') { const [a, b] = [...this.f.values()].filter((q) => q.role === 'pinch'), gap = () => Math.hypot(a.x - b.x, a.y - b.y) || 1; if (b) { const g = gap(), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; p.x = e.clientX; p.y = e.clientY; this.on.pinch(gap() / g, mx, my, (a.x + b.x) / 2 - mx, (a.y + b.y) / 2 - my); } }
    p.x = e.clientX; p.y = e.clientY;
    if (p.role === 'aim') { if (this.on.aim(e, p)) { p.role = 'done'; clearTimeout(p.timer); this.on.drop(); touch.buzz(18); } } else if (p.role === 'look') { if (p.far > 6) this.on.look(dx, dy); }
    else if (p.role === 'stick') {
      if (p.far < 7) return; const x = (p.x - p.x0) / R, y = (p.y - p.y0) / R, l = Math.hypot(x, y), k = Math.min(1, l) / (l || 1), run = l > (this.stick.run ? 1.25 : 1.6); if (run && !this.stick.run) touch.buzz(8);
      const soft = clamp((Math.min(1, l) - 0.12) / 0.88) / (l || 1); this.stick.x = x * soft; this.stick.y = y * soft; this.stick.run = run; this.el.classList.add('held'); this.el.classList.toggle('run', run); const b = document.body.getBoundingClientRect(); this.el.style.cssText = `left:${p.x0 - b.left}px;top:${p.y0 - b.top}px;right:auto;bottom:auto`; this.knob.style.transform = `translate(${x * k * R}px,${y * k * R}px)`;
    }
  }
  up(e, lost) {
    const p = this.f.get(e.pointerId); if (!p) return; clearTimeout(p.timer); const quick = p.far < 12 && performance.now() - p.t < 420;
    if (p.role === 'stick') this.rest();
    if (p.role === 'aim') { if (!lost) { this.on.aim(e); this.on.lift(); } this.f.delete(e.pointerId); this.on.drop(); } this.f.delete(e.pointerId); if (p.role === 'pinch') { for (const q of this.f.values()) q.role = 'done'; } else if ((p.role === 'stick' || p.role === 'look') && quick && !lost) this.on.tap(e.clientX, e.clientY);
  }
}

/** A walking route round the furniture: flood the floor from the goal in 15 cm squares, follow it down, then cut the corners. Returns corner points, or null. */
export function route(from, to, boxes) {
  const C = 0.15, X = ROOM.x0 + 0.32, Z = BAY.back + 0.32, W = Math.floor((ROOM.x1 - 0.32 - X) / C) + 1, H = Math.floor((ROOM.z - 0.32 - Z) / C) + 1, near = 0.27;
  const free = (x, z) => boxes.every(([a, b, c, d]) => Math.hypot(x - clamp(x, a, c), z - clamp(z, b, d)) > near), open = new Uint8Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) open[j * W + i] = free(X + i * C, Z + j * C) ? 1 : 0;
  const cell = (p) => { let best = -1, d = 1e9; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (open[j * W + i]) { const e = (X + i * C - p.x) ** 2 + (Z + j * C - p.z) ** 2; if (e < d) { d = e; best = j * W + i; } } return best; };
  const s = cell(from), g = cell(to); if (s < 0 || g < 0) return null; const dist = new Float32Array(W * H).fill(1e9), steps = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]]; dist[g] = 0; const todo = [g];
  for (let n = 0; n < todo.length; n++) { const c = todo[n], i = c % W, j = (c - i) / W; for (const [a, b, l] of steps) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= W || y >= H) continue; const q = y * W + x; if (open[q] && (!a || !b || (open[j * W + x] && open[y * W + i])) && dist[c] + l < dist[q] - 0.01) { dist[q] = dist[c] + l; todo.push(q); } } }
  if (dist[s] > 1e8) return null; const P = (c) => ({ x: X + (c % W) * C, z: Z + Math.floor(c / W) * C }), pts = [P(s)]; for (let c = s, k = 0; c !== g && k < W * H; k++) { let b = c; const i = c % W, j = (c - i) / W; for (const [a, d] of steps) { const x = i + a, y = j + d; if (x >= 0 && y >= 0 && x < W && y < H && dist[y * W + x] < dist[b] && (!a || !d || (open[j * W + x] && open[y * W + i]))) b = y * W + x; } if (b === c) break; c = b; pts.push(P(c)); }
  const see = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.07); for (let i = 1; i < n; i++) if (!free(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false; return true; };
  if (free(to.x, to.z)) pts.push({ x: to.x, z: to.z }); const out = []; for (let i = 0; i < pts.length - 1;) { let j = pts.length - 1; while (j > i + 1 && !see(pts[i], pts[j])) j--; out.push(pts[j]); i = j; } return out.length ? out : [pts.at(-1)];
}
