// The showpieces of the room: a window on a wet night, the hearth, the chandelier, and the sign over the slot machines.
import * as THREE from 'three';
import { mat, blob } from './materials.js';
import * as T from './textures.js';
import { live } from './light.js';
import { TAU, seeded } from './util.js';

const flat = (o) => new THREE.MeshBasicMaterial(o);

/** The town across the street at night, seen through rain. One picture; the graphics card adds the falling drops. */
function town() {
  return T.panel(1024, 640, (g, w, h) => {
    const r = seeded(77), q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#0b1430'); q.addColorStop(0.6, '#1f2f5c'); q.addColorStop(1, '#3d3a62'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.fillStyle = '#dfe6ff'; g.beginPath(); g.arc(770, 120, 44, 0, TAU); g.fill(); g.fillStyle = 'rgba(160,185,255,.16)'; g.beginPath(); g.arc(770, 120, 96, 0, TAU); g.fill();
    for (const [n, lo, hi, col, win] of [[13, 210, 400, '#16224a', 0.25], [9, 120, 330, '#0c1430', 0.42]]) for (let i = 0; i < n; i++) {
      const bw = w / n, x = i * bw, bh = lo + r() * (hi - lo); g.fillStyle = col; g.fillRect(x - 3, h - bh, bw + 6, bh); if (r() < 0.5) g.fillRect(x + bw * 0.3, h - bh - 26, bw * 0.4, 30); if (r() < 0.3) g.fillRect(x + bw * 0.48, h - bh - 70, 4, 70);
      for (let y = h - bh + 16; y < h - 60; y += 25) for (let k = 8; k < bw - 12; k += 19) if (r() < win) { g.fillStyle = ['#ffcf7a', '#ffb052', '#ffe3a8', '#9fc4ff'][Math.floor(r() * 4)]; g.globalAlpha = 0.45 + r() * 0.55; g.fillRect(x + k, y, 9, 13); g.globalAlpha = 1; }
    }
    const sign = (s, x, y, size, c, v) => { g.save(); g.font = `${size}px Limelight`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = c; g.shadowBlur = 26; g.fillStyle = c; if (v) [...s].forEach((l, i) => g.fillText(l, x, y + i * size * 0.98)); else g.fillText(s, x, y); g.shadowBlur = 6; g.fillStyle = '#fff2e6'; g.globalAlpha = 0.6; if (v) [...s].forEach((l, i) => g.fillText(l, x, y + i * size * 0.98)); else g.fillText(s, x, y); g.restore(); };
    sign('HOTEL', 214, 300, 48, '#ff4a5e', true); sign('CINEMA', 566, 452, 54, '#35d6c8'); sign('BAR', 900, 420, 46, '#ffb23e');
    const st = g.createLinearGradient(0, h - 60, 0, h); st.addColorStop(0, '#0a0f22'); st.addColorStop(1, '#241d38'); g.fillStyle = st; g.fillRect(0, h - 56, w, 56); for (const [x, c] of [[214, '255,74,94'], [566, '53,214,200'], [900, '255,178,62']]) { const m = g.createRadialGradient(x, h - 26, 4, x, h - 26, 130); m.addColorStop(0, `rgba(${c},.5)`); m.addColorStop(1, `rgba(${c},0)`); g.fillStyle = m; g.fillRect(x - 130, h - 56, 260, 56); }
  });
}
export function rainyWindow(g, k, updates, x, y, z, ry, W = 1.9, H = 1.26) {
  const m = new THREE.ShaderMaterial({ uniforms: { map: { value: town() }, t: { value: 0 }, wide: { value: W / H } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform sampler2D map;uniform float t,wide;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453);}
vec2 drops(vec2 p,float n){p*=vec2(n*wide,n*.42);float c=floor(p.x),s=h(vec2(c,n));p.y+=t*(.10+.22*s)+s*9.;vec2 i=vec2(c,floor(p.y)),f=fract(p)-.5;float a=h(i);vec2 d=f-vec2((a-.5)*.6,(.2-a*.3));d.y*=.42*2.4;float b=smoothstep(.13,.02,length(d)),tr=smoothstep(.07,.0,abs(d.x))*smoothstep(0.,.5,d.y)*smoothstep(.62,.2,d.y)*.35;return d*b*step(.35,a)*3.+vec2(d.x*tr*step(.35,a)*3.,0.);}
void main(){vec2 o=drops(v,9.)+drops(v+.37,17.)*.6;vec3 c=texture2D(map,v+o*vec2(.16,.2)).rgb;c=mix(c,texture2D(map,v+vec2(.004,.006)).rgb,.35);c*=1.25+length(o)*1.6;c*=.93+.07*sin(t*2.1)*step(.5,fract(t*.13));gl_FragColor=vec4(c*c*1.5,1.);}` });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(W, H), m); p.position.set(x, y, z); p.rotation.y = ry; p.translateZ(0.02); g.add(p); updates.push((dt, t) => { m.uniforms.t.value = t % 600; });
  k.at(x, y, z, ry, () => {
    for (const s of [-1, 1]) { k.box(mat.walnut, 0.1, H + 0.2, 0.08, s * (W / 2 + 0.03), 0, 0.03, { r: 0.012 }); k.box(mat.walnut, W + 0.16, 0.1, 0.08, 0, s * (H / 2 + 0.04), 0.03, { r: 0.012 }); }
    for (const u of [-W / 6, W / 6]) k.box(mat.walnut, 0.03, H, 0.035, u, 0, 0.035, { r: 0.006 }); k.box(mat.walnut, W, 0.03, 0.035, 0, H * 0.2, 0.035, { r: 0.006 }); k.box(mat.walnut, W + 0.3, 0.045, 0.2, 0, -H / 2 - 0.09, 0.07, { r: 0.015 });
    k.cyl(mat.brass, 0.016, 0.016, W + 0.95, 0, H / 2 + 0.17, 0.12, { rz: Math.PI / 2 }); for (const s of [-1, 1]) k.ball(mat.brass, 0.035, s * (W / 2 + 0.49), H / 2 + 0.17, 0.12);
  });
}

/** Our golden magpie, about 30 cm tall. */
export function goldMagpie(k, x, y, z, ry, s = 1) {
  const G = mat.gold; k.at(x, y, z, ry, () => {
    k.cyl(mat.black, 0.07 * s, 0.08 * s, 0.03 * s, 0, 0.015 * s, 0, { seg: 28 }); k.lathe(G, [[0, 0.075], [0.022, 0.07], [0.014, 0.05], [0.03, 0.02], [0.055, 0]].map(([a, b]) => [a * s, b * s]), 0, 0.03 * s, 0);
    k.ball(G, 0.055 * s, 0, 0.165 * s, 0, { s: [0.85, 1, 1.35], rx: -0.55, seg: 22, seg2: 16 }); k.ball(G, 0.034 * s, 0, 0.232 * s, 0.058 * s, { seg: 20, seg2: 14 }); k.add(G, new THREE.ConeGeometry(0.013 * s, 0.055 * s, 12), 0, 0.226 * s, 0.108 * s, { rx: Math.PI / 2 + 0.1 });
    for (const q of [-1, 1]) { k.ball(G, 0.045 * s, q * 0.036 * s, 0.165 * s, -0.018 * s, { s: [0.28, 0.75, 1.55], rx: -0.5, seg: 16 }); k.ball(mat.black, 0.0055 * s, q * 0.027 * s, 0.24 * s, 0.077 * s, { seg: 8, seg2: 6 }); k.cyl(G, 0.004 * s, 0.004 * s, 0.05 * s, q * 0.018 * s, 0.112 * s, 0.006 * s, { seg: 8 }); }
    for (const q of [-0.05, 0, 0.05]) k.box(G, 0.02 * s, 0.006 * s, 0.17 * s, q * 0.2 * s, 0.115 * s, -0.12 * s, { rx: 0.42, ry: q, r: 0.003 * s });
  });
}

export function hearth(g, k, updates, x, z, ry) {
  const stone = (mat.marble ??= new THREE.MeshStandardMaterial({ map: T.marble(), roughness: 0.28, envMapIntensity: 0.9 })); stone.userData.tile = 0.9; stone.userData.grain = false; blob(k, x, z - 0.5, 2.1, 1.2);
  k.at(x, 0, z, ry, () => {
    for (const s of [-1, 1]) { k.box(stone, 0.24, 1.0, 0.3, s * 0.6, 0.5, 0.15, { r: 0.012 }); k.box(stone, 0.29, 0.1, 0.35, s * 0.6, 0.05, 0.16, { r: 0.012 }); k.box(stone, 0.28, 0.06, 0.34, s * 0.6, 0.97, 0.16, { r: 0.012 }); for (const q of [-1, 0, 1]) k.box(mat.brass, 0.012, 0.66, 0.012, s * 0.6 + q * 0.055, 0.5, 0.302, { r: 0.004 }); }
    k.box(stone, 1.44, 0.24, 0.3, 0, 1.06, 0.15, { r: 0.012 }); k.box(stone, 1.62, 0.055, 0.42, 0, 1.2, 0.2, { r: 0.016 }); k.box(stone, 1.6, 0.03, 0.72, 0, 0.03, 0.34, { r: 0.008 });
    k.torus(mat.brass, 0.1, 0.007, 0, 1.06, 0.302, { arc: Math.PI }); for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI; k.box(mat.brass, 0.008, 0.075, 0.008, Math.cos(a) * 0.052, 1.06 + Math.sin(a) * 0.052, 0.302, { rz: a - Math.PI / 2, r: 0.002 }); }
    k.box(mat.soot, 0.96, 0.94, 0.02, 0, 0.47, 0.035, { r: 0 }); for (const s of [-1, 1]) k.box(mat.soot, 0.02, 0.94, 0.26, s * 0.475, 0.47, 0.15, { r: 0 }); k.box(mat.soot, 0.96, 0.02, 0.28, 0, 0.93, 0.14, { r: 0 }); k.box(mat.soot, 0.96, 0.02, 0.28, 0, 0.055, 0.15, { r: 0 });
    for (const [a, b, c, q, l] of [[0, 0.12, 0.13, 0.12, 0.6], [0.03, 0.125, 0.22, -0.14, 0.56], [-0.02, 0.2, 0.17, 0.5, 0.48]]) { k.cyl(mat.walnut, 0.042, 0.048, l, a, b, c, { rz: Math.PI / 2, ry: q, seg: 12 }); } k.box(mat.ember, 0.56, 0.03, 0.18, 0, 0.082, 0.17, { r: 0.012 });
    for (const s of [-1, 1]) { k.cyl(mat.brass, 0.011, 0.011, 0.26, s * 0.3, 0.2, 0.28); k.ball(mat.brass, 0.028, s * 0.3, 0.345, 0.28); } for (const y of [0.09, 0.2]) k.box(mat.brass, 1.0, 0.012, 0.012, 0, y, 0.66, { r: 0.004 }); for (let i = 0; i < 9; i++) k.cyl(mat.brass, 0.006, 0.006, 0.12, -0.48 + i * 0.12, 0.145, 0.66, { seg: 8 });
    for (const s of [-1, 1]) { k.lathe(mat.brass, [[0, 0.16], [0.02, 0.155], [0.012, 0.13], [0.01, 0.05], [0.04, 0.02], [0.05, 0], [0, 0]], s * 0.56, 1.228, 0.2); k.cyl(mat.paper, 0.0105, 0.0115, 0.12, s * 0.56, 1.44, 0.2, { seg: 12 }); k.ball(mat.glow, 0.0085, s * 0.56, 1.514, 0.2, { s: [1, 2.3, 1], seg: 8 }); }
    k.torus(mat.gold, 0.42, 0.03, 0, 1.98, 0.035, { seg: 56 }); k.cyl(mat.mirror, 0.41, 0.41, 0.012, 0, 1.98, 0.02, { rx: Math.PI / 2, seg: 56 }); for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU; k.box(mat.gold, 0.016, 0.1 + (i % 4 ? 0 : 0.06), 0.014, Math.sin(a) * 0.5, 1.98 + Math.cos(a) * 0.5, 0.03, { rz: -a, r: 0.004 }); }
  });
  goldMagpie(k, x, 1.228, z - 0.2, ry - 0.45, 1.05);
  const fire = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float t;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 p=v*vec2(4.6,2.6);float a=n(p-vec2(0.,t*2.1))*.62+n(p*2.1-vec2(1.7,t*3.6))*.38,x=abs(v.x-.5)*2.;float f=a*1.55-v.y*1.12-x*x*.85+.22;float c=smoothstep(0.02,.75,f)*smoothstep(0.,.06,v.y);gl_FragColor=vec4(mix(vec3(1.5,.28,.03),vec3(2.6,1.55,.55),smoothstep(.25,.95,f))*c,c);}` });
  for (const [d, w, h, o] of [[0.13, 0.8, 0.74, 0], [0.23, 0.66, 0.56, 5]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), fire); m.position.set(x, 0.08 + h / 2, z); m.rotation.y = ry; m.translateZ(d); m.renderOrder = 3; m.frustumCulled = true; m.userData.o = o; g.add(m); }
  const at = new THREE.Vector3(x, 0.42, z - 0.42); updates.push((dt, t) => { fire.uniforms.t.value = t % 600; live.at.copy(at); live.col.set('#ff9148').multiplyScalar(1.25 + 0.28 * Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1) + 0.16 * Math.sin(t * 17.7)); mat.ember.emissiveIntensity = 1.7 + 0.5 * Math.sin(t * 2.3) * Math.sin(t * 5.1); });
}

/** Two brass rings of frosted glass bars. */
export function chandelier(k, x, z, H) {
  k.lathe(mat.brass, [[0, 0], [0.11, -0.01], [0.12, -0.035], [0.05, -0.06], [0, -0.065]].reverse(), x, H - 0.1, z); k.cyl(mat.brass, 0.014, 0.014, 0.5, x, H - 0.38, z, { seg: 10 });
  for (const [R, y, h, n] of [[0.5, H - 0.52, 0.12, 30], [0.31, H - 0.66, 0.12, 20]]) { for (const q of [0, h]) k.torus(mat.brass, R, 0.011, x, y - q, z, { rx: Math.PI / 2, seg: 48, seg2: 6 }); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; k.cyl(mat.crystal, 0.013, 0.013, h - 0.01, x + Math.cos(a) * R, y - h / 2, z + Math.sin(a) * R, { seg: 6 }); } }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; k.tube(mat.brass, [[0, H - 0.3, 0], [Math.cos(a) * 0.28, H - 0.4, Math.sin(a) * 0.28], [Math.cos(a) * 0.5, H - 0.52, Math.sin(a) * 0.5]], 0.007, { x, z, len: 10, seg: 6 }); k.tube(mat.brass, [[Math.cos(a) * 0.5, H - 0.64, Math.sin(a) * 0.5], [Math.cos(a) * 0.31, H - 0.66, Math.sin(a) * 0.31]], 0.006, { x, z, len: 4, seg: 6 }); }
  k.ball(mat.crystal, 0.1, x, H - 0.74, z, { s: [1, 0.7, 1] }); k.lathe(mat.brass, [[0, 0.03], [0.03, 0.02], [0.015, -0.02], [0, -0.05]].reverse(), x, H - 0.82, z);
}

/** A tall lamp that lights the ceiling. */
export function torchiere(k, x, z) {
  k.lathe(mat.brass, [[0.02, 1.55], [0.012, 1.5], [0.016, 1.0], [0.011, 0.95], [0.013, 0.12], [0.04, 0.05], [0.13, 0.025], [0.14, 0]], x, 0.012, z); k.lathe(mat.crystal, [[0.02, 0], [0.09, 0.035], [0.17, 0.12], [0.19, 0.15]], x, 1.55, z, { seg: 32 }); k.torus(mat.brass, 0.19, 0.006, x, 1.7, z, { rx: Math.PI / 2 }); blob(k, x, z, 0.5, 0.5);
}

/** The neon over the slot machines. It blinks as neon does, now and then. */
export function luckySign(g, updates, x, y, z, ry) {
  const map = T.panel(1024, 300, (c) => {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = c.lineCap = 'round'; const line = (fn, col, core) => { c.shadowColor = col; c.shadowBlur = 30; c.strokeStyle = col; c.lineWidth = 9; fn(); c.shadowBlur = 6; c.strokeStyle = core; c.lineWidth = 3; fn(); };
    c.font = '158px Yellowtail'; line(() => c.strokeText('Try your luck', 500, 150, 760), '#22c7d6', '#dcfbff');
    const star = (x, y, r) => { c.beginPath(); for (let i = 0; i <= 10; i++) { const a = (i / 10) * TAU - Math.PI / 2, q = i % 2 ? r * 0.42 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.stroke(); }; for (const [x, y, r] of [[72, 150, 42], [944, 150, 42]]) line(() => star(x, y, r), '#ff4f86', '#ffe1ec');
  });
  const m = flat({ map, transparent: true, depthWrite: false }); const s = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.615), m); s.position.set(x, y, z); s.rotation.y = ry; g.add(s); updates.push((dt, t) => m.color.setScalar(1.6 * (Math.sin(t * 61) * Math.sin(t * 1.7) > 0.95 ? 0.6 : 1)));
}

/** Dusty light hanging under a lampshade. */
let ray; export function beam(g, x, y, z, R, col, o = 0.06) {
  ray ??= T.panel(8, 128, (c) => { const q = c.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, '#fff'); q.addColorStop(0.35, '#777'); q.addColorStop(1, '#000'); c.fillStyle = q; c.fillRect(0, 0, 8, 128); });
  const h = y - 0.95, m = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.93, R * 2.3, h, 28, 1, true), flat({ map: ray, color: col, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.position.set(x, y - h / 2, z); m.renderOrder = 5; g.add(m);
}
