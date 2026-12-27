import * as THREE from 'three';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const TAU = Math.PI * 2;
export const mod = (a, n) => ((a % n) + n) % n;
export const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ease = {
  linear: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - (1 - t) ** 3,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  sine: (t) => 0.5 - 0.5 * Math.cos(Math.PI * t),
  outBack: (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2,
  outBounce: (t) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
};

/** Damped spring for scalars; frequency in Hz, zeta < 1 overshoots. */
export class Spring {
  constructor(x = 0, freq = 3, zeta = 0.7) {
    this.x = x; this.v = 0; this.goal = x; this.freq = freq; this.zeta = zeta;
  }
  step(dt) {
    const w = this.freq * TAU;
    const n = Math.max(1, Math.ceil(dt * w * 2));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (w * w * (this.goal - this.x) - 2 * this.zeta * w * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}

/** Game clock. Every animation awaits this, so the game can be stepped deterministically. */
export const clock = {
  time: 0,
  tasks: new Set(),
  update(dt) {
    this.time += dt;
    for (const t of [...this.tasks]) {
      t.t += dt;
      const k = t.dur <= 0 ? 1 : clamp(t.t / t.dur);
      if (t.fn) t.fn(t.ease(k), k);
      if (k >= 1) { this.tasks.delete(t); t.done(); }
    }
  },
  wait(s) { return this.tween(s, null); },
  tween(dur, fn, e = ease.inOut) {
    return new Promise((done) => this.tasks.add({ t: 0, dur, fn, ease: e, done }));
  },
};

/**
 * Keyframed channel with monotone Hermite interpolation. Motion flows through keys without
 * stopping, never overshoots a key (so hands do not sink into tables), and starts from the
 * current value *and velocity*, so any clip can interrupt any other without a pop.
 */
export class Track {
  constructor(values, quatAt = -1) {
    this.n = values.length;
    this.cur = Float64Array.from(values);
    this.vel = new Float64Array(this.n);
    this.keys = null;
    this.t = 0;
    this.quatAt = quatAt;
    this.done = null;
  }
  play(keys) {
    this.done?.('cut');
    const q = this.quatAt;
    const ks = [{ t: 0, v: Float64Array.from(this.cur), m: Float64Array.from(this.vel) }];
    for (const k of keys) ks.push({ t: Math.max(k.t, ks[ks.length - 1].t + 0.016), v: Float64Array.from(k.v), stop: k.stop });
    if (q >= 0) {
      for (let i = 1; i < ks.length; i++) {
        const a = ks[i - 1].v, b = ks[i].v;
        if (a[q] * b[q] + a[q + 1] * b[q + 1] + a[q + 2] * b[q + 2] + a[q + 3] * b[q + 3] < 0) {
          for (let j = q; j < q + 4; j++) b[j] = -b[j];
        }
      }
    }
    for (let i = 1; i < ks.length; i++) {
      const k = ks[i];
      k.m = new Float64Array(this.n);
      if (k.stop || i === ks.length - 1) continue;
      const h0 = k.t - ks[i - 1].t, h1 = ks[i + 1].t - k.t;
      for (let j = 0; j < this.n; j++) {
        const d0 = (k.v[j] - ks[i - 1].v[j]) / h0, d1 = (ks[i + 1].v[j] - k.v[j]) / h1;
        if (d0 * d1 > 0) {
          const w0 = 2 * h1 + h0, w1 = h1 + 2 * h0;
          k.m[j] = (w0 + w1) / (w0 / d0 + w1 / d1);
        }
      }
    }
    this.keys = ks;
    this.t = 0;
    this.i = 1;
    return new Promise((r) => { this.done = r; });
  }
  /** Advance; `idle` is the target used while no clip is playing. */
  step(dt, idle, rate = 7) {
    if (dt <= 0) return;
    const prev = this.prev ?? (this.prev = new Float64Array(this.n));
    prev.set(this.cur);
    if (this.keys) {
      this.t += dt;
      const ks = this.keys;
      while (this.i < ks.length - 1 && this.t > ks[this.i].t) this.i++;
      const a = ks[this.i - 1], b = ks[this.i];
      const h = b.t - a.t, s = clamp((this.t - a.t) / h);
      const s2 = s * s, s3 = s2 * s;
      const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
      for (let j = 0; j < this.n; j++) this.cur[j] = h00 * a.v[j] + h10 * h * a.m[j] + h01 * b.v[j] + h11 * h * b.m[j];
      if (this.t >= ks[ks.length - 1].t) {
        this.keys = null;
        const d = this.done; this.done = null; d?.('end');
      }
      this.idleW = 0;
    } else if (idle) {
      // Ease into the idle pose instead of snapping to it at full rate.
      this.idleW = Math.min(1, (this.idleW ?? 0) + dt * 2.2);
      const q = this.quatAt;
      if (q >= 0) {
        const c = this.cur;
        if (c[q] * idle[q] + c[q + 1] * idle[q + 1] + c[q + 2] * idle[q + 2] + c[q + 3] * idle[q + 3] < 0) {
          for (let j = q; j < q + 4; j++) c[j] = -c[j], prev[j] = -prev[j];
        }
      }
      for (let j = 0; j < this.n; j++) this.cur[j] = damp(this.cur[j], idle[j], rate * smooth(this.idleW), dt);
    }
    if (this.quatAt >= 0) {
      const q = this.quatAt, c = this.cur;
      const l = Math.hypot(c[q], c[q + 1], c[q + 2], c[q + 3]) || 1;
      for (let j = q; j < q + 4; j++) c[j] /= l;
    }
    for (let j = 0; j < this.n; j++) this.vel[j] = (this.cur[j] - prev[j]) / dt;
  }
}

/** Outer radius of a turned shape at height y, from the profile it was turned with. */
export const outline = (pts) => { const h = Math.max(...pts.map((p) => p[1])), f = (y) => { let r = 0; for (let i = 1; i < pts.length; i++) { const [r0, y0] = pts[i - 1], [r1, y1] = pts[i]; if (y < Math.min(y0, y1) || y > Math.max(y0, y1)) continue; r = Math.max(r, y1 === y0 ? Math.max(r0, r1) : lerp(r0, r1, (y - y0) / (y1 - y0))); } return r; }; f.h = h; return f; };
