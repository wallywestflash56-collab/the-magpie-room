import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import '@fontsource/limelight/400.css'; import '@fontsource/yellowtail/400.css'; import '@fontsource/barlow-condensed/500.css'; import '@fontsource/barlow-condensed/600.css'; import '@fontsource/barlow-condensed/700.css';
import './style.css'; import './touch.css'; import './coin.css';
import { CoinDealer } from './coinDealer.js';
import { visibleAcrossDoor, onFloor } from './arcade.js';
import { makeMaterials } from './materials.js';
import { buildRoom, ROOM, SALON, KIOSK, CASHIER_WINDOW } from './room.js';
import { Blackjack } from './blackjack.js';
import { Baccarat } from './baccarat.js';
import { Roulette } from './roulette.js';
import { Slot } from './slots.js';
import { Bar } from './bar.js';
import { Kiosk } from './kiosk.js';
import { Player, PlayerHands, lens } from './player.js';
import { FX, Card, chipMesh } from './props.js';
import { audio } from './audio.js';
import { clock } from './util.js';
import { view } from './view.js';
import { bakeLight, fitReflections, live } from './light.js';
import { Reflections } from './reflect.js';
import { touch, Thumbs, route } from './touch.js';
import { UI } from './ui.js';
import { controls, controlMenu, keyOf } from './controls.js';

const nextFrame = () => new Promise((r) => { let d = 0; const f = () => { if (!d) { d = 1; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); });
const FPS = 30, BEAT = 1000 / FPS; // steady is smoother than fast, and it keeps phones and laptops cool
const QUICK = 1000 / 60; // walking about with a mouse is the exception: a turning view shows every step
/** Keep the same refresh divisor, counting missed refreshes towards the wait. */
const pulse = () => {
  const gaps = [];
  let n = 0, was, refresh;
  return (now, beat = BEAT) => {
    const gap = now - was;
    was = now;
    if (gap > 0 && gap < 100) gaps.push(gap);
    if (gaps.length === 45) {
      refresh = gaps.sort((a, b) => a - b)[15];
      gaps.length = 0;
    }
    n += refresh ? Math.max(1, Math.round(gap / refresh)) : 1;
    if (n < (refresh ? Math.max(1, Math.floor(beat / refresh + 0.25)) : 2)) return false;
    n = 0;
    return true;
  };
};
const canvas = document.getElementById('c'), load = document.getElementById('load');
async function boot() {
  const step = async (s) => { load.textContent = s; await nextFrame(); };
  await step('Lighting the lamps'); await Promise.all(['100px Limelight', '100px Yellowtail', '700 60px "Barlow Condensed"', '600 30px "Barlow Condensed"'].map((f) => document.fonts.load(f, 'A7♠'))).catch(() => {});
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.22; renderer.shadowMap.autoUpdate = true; renderer.debug.checkShaderErrors = !!import.meta.env.DEV && location.search === '?check';
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0c0706'); scene.fog = new THREE.FogExp2('#24130c', 0.016); const camera = new THREE.PerspectiveCamera(66, 1, 0.03, 40);
  await step('Polishing the brass'); makeMaterials(); const room = buildRoom(scene);

  /* Lamps: five pools of light that cast shadows. All the soft light comes from the grid in light.js */
  const lamps = []; const spot = (x, y, z, tx, ty, tz, i, a, c = '#ffe4c0') => { const l = new THREE.SpotLight(c, i, 9, a, 0.85, 1.7); l.position.set(x, y, z); l.target.position.set(tx, ty, tz); l.castShadow = true; l.shadow.mapSize.setScalar(touch.phone ? 512 : 1024); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.012; l.shadow.radius = touch.phone ? 1.8 : 3.2; l.shadow.camera.near = 0.2; l.shadow.camera.far = 6; l.shadow.autoUpdate = false; l.shadow.needsUpdate = true; lamps.push(l); scene.add(l, l.target); return l; };
  spot(-2.0, 2.85, 0.65, -3.35, 1.1, 0.48, 21, 0.72); spot(1.0, 2.9, 1.15, 1.0, 1.05, 2.8, 25, 0.86); spot(-1.05, 2.85, -0.45, -1.1, 1.25, -2.6, 10, 0.84); spot(SALON, 2.85, -1.35, SALON, 1.05, -2.75, 23, 0.82); spot(KIOSK[0] - 0.25, 2.8, -0.75, KIOSK[0], 1.2, KIOSK[1] - 0.05, 13, 0.68);
  bakeLight(ROOM, room.lamps, room.sky, room.ground); fitReflections([ROOM.x0, 0, -ROOM.z], [ROOM.x1, ROOM.h, ROOM.z], [2.6, 1.55, 0.3]);

  /* Shared services for the stations */
  const ui = new UI(), fx = new FX(scene), hands = new PlayerHands(scene, camera); let phase = null, house = 1, active = null, override = null, stored = null; try { stored = JSON.parse(localStorage.getItem('magpie-room')); } catch { /* storage can be blocked */ }
  const set = { music: 0.7, sfx: 0.8, look: 1 }; for (const k in set) if (Number.isFinite(stored?.set?.[k])) set[k] = stored.set[k];
  const NORMAL = { wide: 1, bright: 1, bars: 'wide', sharp: 'auto' }, HANDS = ['left', 'right'], SHARP = { auto: 1, low: 0.65, normal: 1, high: 1.4 }, disp = { ...NORMAL, hand: 'left' }; { const d = stored?.display ?? {}; for (const [k, a, b] of [['wide', 0.8, 1.2], ['bright', 0.6, 1.6]]) if (Number.isFinite(d[k])) disp[k] = Math.min(b, Math.max(a, d[k])); if (['wide', 'thin', 'none'].includes(d.bars)) disp.bars = d.bars; if (Object.hasOwn(SHARP, d.sharp)) disp.sharp = d.sharp; if (HANDS.includes(d.hand)) disp.hand = d.hand; } touch.hand = disp.hand; touch.show(); view.bars = disp.bars; view.wide = disp.wide;
  const bank = { amount: Number.isFinite(stored?.bank) ? stored.bank : 1000, debt: Number.isFinite(stored?.debt) ? Math.max(0, stored.debt) : 0, add(n) { this.amount += n; queueMicrotask(save); ui.bank(this.amount, n, this.debt); }, borrow(n) { this.debt += n; this.add(n); }, repay(n) { this.debt -= n; this.add(-n); } }, save = () => { try { localStorage.setItem('magpie-room', JSON.stringify({ bank: bank.amount + unplayed(), debt: bank.debt, set, display: disp, controls })); } catch { /* ignore */ } };
  const unplayed = () => (bj?.phase === 'bet' ? bj.bet : 0) + (ro?.phase === 'bet' ? ro.total : 0) + (ba?.phase === 'bet' ? ba.total : 0); let bj, ro, ba; // chips down but not yet played are still yours
  const ctx = { bank, fx, hands, scene, camera, toast: (s) => ui.toast(s), caption: (n, s, d) => ui.caption(n, s, d), refresh: () => { if (!active) return; ui.panel(active, active.ui()); if (active.phase !== phase) { phase = active.phase; player.unzoom(); if (view.fit) seat(); } }, result: (g, n) => ui.result(n), dim: (v) => (house = v), tipsy: (n) => (player.tipsy = Math.max(0, Math.min(1.2, player.tipsy + n))), view: (v) => { override = v; if (active) { player.unzoom(); seat(); } } };
  await step('Dealing in the staff'); bj = new Blackjack(ctx, scene, -3.62, 0.5, Math.PI / 2); await step('Balancing the wheel'); ro = new Roulette(ctx, scene, 0.95, 3.02, Math.PI); await step('Washing the cards'); ba = new Baccarat(ctx, scene, SALON, -2.95, 0); await step('Stocking the bar'); const bar = new Bar(ctx, scene, -0.95, -2.62, 0); await step('Opening the cashier’s window'); const kiosk = new Kiosk(ctx, scene, KIOSK[0], KIOSK[1], 0); await step('Loading the reels'); const slots = [0, 1, 2, 3].map((i) => new Slot(ctx, scene, 9.63, -1.07 + i * 0.78, -Math.PI / 2, i));
  await step('Finding a coin'); const coin = new CoinDealer(ctx, scene);
  const stations = [bj, ro, ba, bar, kiosk, ...slots, coin], tall = new THREE.Vector3();
  const bulk = new Map(), box = (s, x0, z0, x1, z1, height = 2) => { const a = s.w([x0, 0, z0]), b = s.w([x1, 0, z1]); if (!bulk.has(s)) bulk.set(s, new THREE.Box3()); bulk.get(s).expandByPoint(a).expandByPoint(b).expandByPoint(tall.copy(b).setY(height)); room.colliders.push([Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)]); };
  box(bj, -1, -0.7, 1, 0.55); box(bj, -0.65, 0.55, 0.65, 0.93); box(ro, -1.45, -0.7, 1.45, 1.08); box(ba, -1.2, -0.75, 1.2, 1.04); box(bar, -2.2, -1.1, 2.2, 0.92);
  box(coin, -0.76, -0.7, 0.76, 0.32); box(coin, -0.52, 0.32, 0.52, 0.7);
  box(kiosk, -CASHIER_WINDOW.half - 0.08, -1.16, CASHIER_WINDOW.half + 0.08, 0.48, CASHIER_WINDOW.top + 0.4);
  bar.stools.forEach((s) => room.colliders.push([s.x - 0.13, s.z - 0.13, s.x + 0.13, s.z + 0.13])); slots.forEach((s) => box(s, -0.32, -0.35, 0.36, 0.34));
  const player = new Player(camera, canvas, room.colliders); let paused = false, started = false, near = null;

  /* Have the graphics card prepare every material at once, side by side, before the first picture. A blank reflection stands in for the real one, so nothing has to be prepared twice. */
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: touch.phone ? 2 : 4, depthTexture: touch.phone ? null : new THREE.DepthTexture(4, 4) }), cube = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), pm = new THREE.PMREMGenerator(renderer);
  const extras = new THREE.Group(); extras.position.y = -5; extras.add(...[5, 25, 100, 500].map(chipMesh)); new Card(extras, { r: 1, suit: 0 }); scene.add(extras);
  await step('Drawing the curtains'); renderer.setSize(64, 64, false); let env = pm.fromCubemap(cube.texture); scene.environment = env.texture; scene.environmentIntensity = 1.25;
  renderer.setRenderTarget(rt); await renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); extras.removeFromParent();
  /* Reflections: photograph the lit room and use it as the environment */
  const cc = new THREE.CubeCamera(0.1, 30, cube); cc.position.set(2.6, 1.55, 0.3); scene.add(cc); live.col.set(0); for (let i = 0; i < 2; i++) { cc.update(renderer, scene); const old = env; env = pm.fromCubemap(cube.texture); scene.environment = env.texture; old.dispose(); } cc.removeFromParent(); cube.dispose(); pm.dispose();

  /* Post: bloom, film grade, vignette */
  const comp = new EffectComposer(renderer, rt); comp.addPass(new RenderPass(scene, camera));
  const mirrors = touch.phone ? null : new Reflections(camera, [[0.014, ROOM.x0, ROOM.z0, ROOM.x1, ROOM.z, 0.62], [1.1, -3.1, -2.4, 1.2, -1.7, 0.8]]); if (mirrors) comp.addPass(mirrors); // phones keep the photographed reflections only
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.5, 1.25); comp.addPass(bloom); comp.addPass(new OutputPass());
  const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, t: { value: 0 }, tip: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform sampler2D tDiffuse;uniform float t,tip;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){vec2 d=v-.5;float r=dot(d,d);vec3 c=texture2D(tDiffuse,v).rgb;if(tip>.01){vec2 o=vec2(sin(t*.9),cos(t*.7))*.007*tip;c=mix(c,.5*(texture2D(tDiffuse,v+o).rgb+texture2D(tDiffuse,v-o).rgb),.6*min(tip,1.));}float l=dot(c,vec3(.3,.59,.11));c=mix(c,c*vec3(1.02,1.,.965)+vec3(.004,.002,0.),.8);c=mix(vec3(l),c,1.06);c*=1.-r*.62;c+=(h(v*917.+fract(t))-.5)*.021;gl_FragColor=vec4(c,1.);}' }); comp.addPass(grade);
  let upright = () => false; const crisp = () => Math.min(devicePixelRatio, 1.5) * SHARP[disp.sharp]; let pr = crisp(); const resize = () => { if (!view.measure()) return; const { w, h } = view; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); comp.setPixelRatio(pr); comp.setSize(w, h); bloom.setSize((w * pr) / 2, (h * pr) / 2); camera.aspect = w / h; camera.updateProjectionMatrix(); ui.open(); if (active) seat(); upright(); }; view.watch(resize); resize();

  /* An upright phone has no walking: a menu of the tables, and a cut in the dark to the chosen one. Turned sideways, it is the walking game again. */
  let menu = false, cutting = 0; const STAFF = [[coin, 'Coin flip', 'Idris flips. Always free', 'wide coin-card', [0.3, 1.62, 1.6], [0, 1.52, -0.2], 46], [bj, 'Blackjack', 'Marguerite deals', 'half', [0.42, 1.6, 1.75], [0, 1.27, -0.2], 52], [ro, 'Roulette', 'Basil spins', 'half', [-0.75, 1.78, 1.75], [-0.12, 1.16, -0.1], 60], [ba, 'Baccarat', 'Celestine deals', 'half', [0.4, 1.62, 1.8], [0, 1.27, -0.2], 54], [bar, 'The bar', 'Otto pours', 'half', [0.55, 1.62, 1.75], [0, 1.5, -0.2], 58], [kiosk, 'Cashier', '', 'wide', [0.25, 1.62, 1.5], [0, 1.5, -0.2], 66], ...slots.map((s) => [s, s.prompt.slice(5), '', 'slot', [0, 1.5, 1.35], [0, 1.24, 0], 42])];
  const cards = STAFF.map(([s, name, line, kind, p, l, fov]) => ({ s, name, line, kind, p, l, fov, go: () => cutTo(() => enter(s), s) })); ui.lobby(cards); let blank = [...cards];
  upright = () => { const up = touch.phone && view.small && view.tall; document.documentElement.classList.toggle('pickonly', up); if (started && !active && !cutting && up !== menu) lobby(up); return up; };
  upright(); const lobby = (on) => { menu = on; thumbs.reset(); player.path = null; near = null; ui.prompt(null); ui.mode(on ? 'lobby' : 'walk'); if (on) { const c = cards.find(card => card.s === kiosk), owe = bank.debt > 0, broke = bank.amount < 5; c.el.classList.toggle('call', broke); c.el.querySelector('span').innerHTML = `<strong>Cashier</strong><em>${owe ? `You owe Lucille $${bank.debt.toLocaleString('en-US')}` : broke ? 'Broke? Ask Lucille nicely' : 'Lucille lends when you’re broke'}</em>`; } };
  const cutTo = (then, seated) => { if (cutting) return; if (seated) audio.ui(); ui.veil(true); cutting = setTimeout(() => { cutting = 0; menu = false; then(); if (active) player.arrive(); else upright(); if (document.hidden) pause(); setTimeout(() => ui.veil(false), 60); }, 230); };
  /** A picture for one card, taken from the room itself. */
  const portrait = ({ s, cv, p, l, fov }) => {
    const r = cv.getBoundingClientRect(), W = canvas.width, k = r.height / r.width, H = Math.min(canvas.height, W * k), q = Math.min(2, devicePixelRatio); cv.width = r.width * q; cv.height = r.height * q; camera.clearViewOffset(); camera.position.copy(s.w(p)); camera.lookAt(s.w(l)); camera.fov = (Math.atan((Math.tan((fov * Math.PI) / 360) * canvas.height) / W) * 360) / Math.PI; camera.updateProjectionMatrix();
    draw(); cv.getContext('2d').drawImage(canvas, 0, (canvas.height - H) / 2, W, H, 0, 0, cv.width, cv.height); cv.classList.add('on');
  };

  /* Sitting down, getting up */
  const seat = () => { const v = override ?? ((view.fit && (view.tall ? active.tall : active.phase === 'bet' && active.flat)) || active.seat); document.body.dataset.say = v.say ?? ''; player.sit({ p: active.w(v.p), look: active.w(v.look), half: v.half ?? active.half, fixed: active === coin }, active.fov); };
  const enter = (s) => { thumbs.reset(); active = s; override = phase = null; seat(); ui.mode('seat'); s.enter(); ctx.refresh(); audio.ui(); }, leave = (relock = true) => { if (!active) return; if (!active.ui().leave) return ctx.toast('Let this one finish first'); active.leave(); player.stand(active.spot); const s = active; active = null; override = null; setHover(null); ui.panel(null); if (upright()) { ui.mode('cut'); cutTo(() => lobby(true)); return s; } ui.mode('walk'); if (relock) player.lock(); return s; };
  ui.onLeave = () => leave();
  const gram = { gram: true, prompt: () => (audio.on ? 'Lift the needle' : 'Play the gramophone'), focus: room.gramophone, spot: new THREE.Vector3(8.5, 0, 2.15) }; const dir = new THREE.Vector3(), tv = new THREE.Vector3();
  const findNear = () => { camera.getWorldDirection(dir); let best = null, score = 0.66; for (const s of [...stations, gram]) { const d = Math.hypot(player.pos.x - s.spot.x, player.pos.z - s.spot.z); if (d > (s.gram ? 1.35 : 1.7) || !visibleAcrossDoor(camera.position, s.focus)) continue; tv.copy(s.focus).sub(camera.position); tv.y *= 0.4; tv.normalize(); const q = tv.x * dir.x + tv.y * dir.y * 0.4 + tv.z * dir.z - d * 0.09; if (q > score) { score = q; best = s; } } return best; };
  const use = () => { if (active || !near || !started || menu || cutting || paused) return; if (near.gram) { audio.setMusic(!audio.on); audio.clunk(); } else enter(near); };

  /* Fingers. Walking about: the stick, looking round, and tapping a table, a machine or the floor to walk there. At a table: aim, hold, pinch. */
  bulk.set(gram, new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(room.gramophone.x, 0.85, room.gramophone.z), new THREE.Vector3(1.1, 1.7, 1.1)));
  const mark = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.135, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffdf9a', transparent: true, opacity: 0, depthWrite: false })); mark.position.y = 0.02; mark.visible = false; scene.add(mark); const markStep = (dt) => { if (!mark.visible) return; const o = mark.material; o.opacity -= dt * (player.path ? 0.25 : 1.6); mark.scale.setScalar(1 + Math.sin(clock.time * 7) * 0.08); if (o.opacity <= 0) mark.visible = false; };
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), goTo = (x, y) => {
    m2.set(((x - view.x) / view.w) * 2 - 1, 1 - (y / view.h) * 2); ray.setFromCamera(m2, camera); let s = null, d = 1e9; for (const [k, b] of bulk) if (!b.containsPoint(camera.position) && ray.ray.intersectBox(b, hit) && visibleAcrossDoor(camera.position, hit) && hit.distanceTo(camera.position) < d) { d = hit.distanceTo(camera.position); s = k; }
    const p = ray.ray.intersectPlane(floor, new THREE.Vector3()), out = !p || !onFloor(p, ROOM) || !visibleAcrossDoor(camera.position, p); if (!s && out) return; if (s && s === near) { player.path = null; use(); return; }
    const way = route(player.pos, s ? s.spot : p, room.colliders); if (!way) return; const end = way.at(-1); mark.position.set(end.x, 0.02, end.z); mark.material.opacity = 0.85; mark.visible = true; audio.ui(); player.walkTo(way, s?.focus, s && ((ok) => { if (!ok || active || paused || !started) return; if (s.gram) { near = s; use(); } else enter(s); }));
  };
  const thumbs = new Thumbs(canvas, { seated: () => !!active, stopped: () => !started || paused || menu || !!cutting, tap: goTo, look: (dx, dy) => player.look(dx, dy),
    aim: (e, p) => { player.aim(e); ui.over = false; cast(); const k = hov?.userData.pick; if (p && k?.pull && e.clientY - p.y0 > 34) { k.fn(hpt); return true; } }, lift: () => { cast(); if (hov) { touch.buzz(8); hov.userData.pick.fn(hpt); } }, hold: () => { cast(); const k = hov?.userData.pick; if (!k?.held?.(hpt)) return false; k.alt(hpt); return true; },
    drop: () => { setHover(null); ui.tip(null); }, pinch: (r, x, y, dx, dy) => player.pinch(r, x - view.x, y, dx, dy) }); player.stick = thumbs.stick; touch.changed = () => { ui.ps = ui.html = null; ctx.refresh(); full(); };

  /* Pointer picking at the tables */
  const ray = new THREE.Raycaster(), m2 = new THREE.Vector2(); let hov = null, hpt = null; const setHover = (o) => { if (hov === o) return; if (hov?.userData.pick.out) hov.userData.pick.out(); hov = o; };
  const find = (x, y) => { m2.set(x, y); ray.setFromCamera(m2, camera); return ray.intersectObjects(active.pickables ?? [], false).find((i) => i.object.userData.pick.on()); };
  const reach = () => { let h = find(player.mouse.x, player.mouse.y); if (h || !touch.on) return h; for (const r of [14, 27]) for (let i = 0; i < 8; i++) { h = find(player.mouse.x + (Math.cos(i * 0.785) * r * 2) / view.w, player.mouse.y + (Math.sin(i * 0.785) * r * 2) / view.h); if (h && !h.object.userData.pick.exact) return h; } }; // fingers are wide: small things also answer to a near miss
  const cast = () => { if (!active || active !== lastActive) { lastActive = active; setHover(null); } if (!active || ui.over || (touch.on && !thumbs.aiming)) { setHover(null); canvas.style.cursor = ''; ui.tip(null); return; } const h = reach(); hpt = h?.point ?? null; setHover(h?.object ?? null); const p = hov?.userData.pick; p?.move?.(hpt); canvas.style.cursor = hov ? 'pointer' : ''; ui.tip(p ? (typeof p.tip === 'function' ? p.tip() : p.tip) : null, player.mouse); for (const r of active.rack ?? []) r.position.y += ((hov && hov.parent === r ? r.userData.home + 0.013 : r.userData.home) - r.position.y) * 0.38; }; let lastActive = null;
  const aim = (e) => { player.aim(e); ui.over = false; cast(); }; // aim from the click itself: taps and quick clicks may come without a mousemove
  canvas.addEventListener('click', (e) => { if (e.button || !started || touch.on || cutting || menu || paused) return; if (active) { aim(e); hov?.userData.pick.fn(hpt); return; } if ((player.moved ?? 0) > 14 && !document.pointerLockElement) return; if (near) use(); else player.lock(); });
  canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); if (active && !touch.on) { aim(e); hov?.userData.pick.alt?.(hpt); } });
  addEventListener('keydown', (e) => { if (e.repeat || !started || cutting || document.querySelector('.coin-dialog[open]')) return;
    if (active === coin && !paused && e.code === 'Space' && e.target.closest?.('button') && e.target.id !== 'flip') return;
    if (e.code === 'KeyM') { mute(); return; } if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); if (!paused) pause(); else if (performance.now() - pausedAt > 250) resume(); return; } if (paused) return; if (!active) {
      if (keyOf(e) === 'KeyE') use();
      if (keyOf(e) === 'KeyC' && !e.ctrlKey && !e.metaKey) quickCoin();
      return;
    }
    if (active === coin && e.code === 'Space') { e.preventDefault(); coin.flip(); return; } if (e.code === 'KeyQ' || keyOf(e) === 'KeyE') { leave(); return; } if (ui.key(e)) { e.preventDefault(); if (e.code === 'Space') player.keys.delete('Space'); } });
  const mute = (m = !audio.muted) => { audio.mute(m); ui.sound(m); };
  // Only enter a free machine from the title, lobby or walking state.
  // The dark cut skips the cross-room camera glide and cancels any walking route.
  const quickCoin = () => {
    if (!started || active || paused || cutting) return;
    player.path = null; thumbs.reset(); player.keys.clear();
    cutTo(() => enter(coin), coin);
  };
  document.getElementById('coin-shortcut').onclick = quickCoin;
  document.getElementById('coin-start').onclick = () => {
    if (started || cutting) return;
    document.getElementById('title').classList.add('gone');
    ui.onStart(true);
  };
  ui.onStart = (direct = false) => { if (started) return; started = true; player.toDoor(); audio.start(); audio.scene('play'); ui.mode('walk'); if (direct === kiosk) { enter(kiosk); player.arrive(); } else if (direct) quickCoin(); else if (!upright()) player.lock(); awake(true); if (touch.on && touch.phone && view.full().can) view.toggleFull().catch(() => {}); }; ui.onPrompt = () => { player.path = null; use(); }; ui.onSound = () => mute(); ui.bank(bank.amount, 0, bank.debt);

  /* Keep a phone's screen lit during play, and say so plainly if the phone takes the graphics away (it can when another app needs the memory). */
  let lamp = null; const awake = async (on) => { if (!touch.phone) return; try { if (on) lamp ??= await navigator.wakeLock?.request('screen'); else { const l = lamp; lamp = null; await l?.release(); } } catch { lamp = null; } };
  canvas.addEventListener('webglcontextlost', () => { save(); document.getElementById('dark').hidden = false; }); document.getElementById('relight').addEventListener('click', () => location.reload());

  /* Pausing: the room eases to a stop, effects cut out, the music carries on as if from behind a door */
  let pausedAt = 0, pace = 1; const aq = { sum: 0, n: 0, try: 0 };
  const pause = () => { if (paused || !started || cutting) return;
    paused = true; pausedAt = performance.now(); awake(false); thumbs.reset(); player.path = null; player.keys.clear(); player.drag = false; setHover(null); canvas.style.cursor = ''; ui.tip(null); ui.prompt(null); if (document.pointerLockElement) document.exitPointerLock(); audio.scene('pause'); ui.pause(true, !active || active.ui().leave); };
  const resume = () => { if (!paused) return; paused = false; awake(true); player.keys.clear(); ui.pause(false); audio.scene('play'); if (!active && !menu) player.lock(); };
  const quit = () => { if (active && !active.ui().leave) return; if (active) leave(false); paused = false; started = false; menu = false; clearTimeout(cutting); cutting = 0; ui.veil(false); near = null; awake(false); ui.pause(false); ui.title(); audio.scene('title'); };
  ui.onPause = pause; ui.onResume = resume; ui.onQuit = quit; ui.onNext = () => audio.next(); audio.onRecord = (s) => ui.record(s); ui.record(audio.record);
  controlMenu(stored?.controls, save); hands.eye = () => player.eye(); player.sens = set.look; audio.vol.music = set.music; audio.vol.sfx = set.sfx; ui.settings(set, (k, v) => { set[k] = v; if (k === 'look') player.sens = v; else { audio.volume(k, v); if (audio.muted) mute(false); } save(); });
  /* Display settings show at once, even though the room stands still behind the pause menu: `peek` lets just the camera settle for a moment. */
  let peek = 0; const display = (k, v) => {
    disp[k] = v; if (k === 'hand') { touch.hand = v; touch.show(); } else if (k === 'wide') view.wide = v; else if (k === 'bars') view.bars = v; else if (k === 'bright') renderer.toneMappingExposure = 1.22 * house * v; else { pr = crisp(); aq.off = v !== 'auto'; aq.sum = aq.n = aq.try = 0; }
    if (k === 'bars' || k === 'sharp') resize(); peek = 1.5; save();
  };
  const full = () => ui.full(view.full()); ui.display(disp, display, () => { for (const k in NORMAL) display(k, NORMAL[k]); return disp; }); ui.onFull = () => view.toggleFull().catch(() => ui.full({ on: false, can: false })); view.watch(() => { peek = 1.5; full(); }); full();
  player.canLock = () => started && !active && !paused && !menu && !cutting;
  document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement) { if (!player.canLock()) document.exitPointerLock(); } else if (player.canLock()) pause(); }); // Esc frees the mouse before the page hears of it
  document.addEventListener('visibilitychange', () => { audio.sleep(document.hidden); if (document.hidden) pause(); });
  for (const n of ['pointerdown', 'keydown']) addEventListener(n, () => audio.start(), { once: true }); // music from the first touch of the title screen
  addEventListener('pointerup', () => audio.start()); addEventListener('touchend', () => audio.start()); // phones allow sound only when the finger lifts, and stop it for a call

  /* Loop. `tick` is pure simulation so tests can fast-forward it. */
  let orbit = 0; const mood = { music: 0 }; const tick = (dt) => {
    clock.update(dt); const t = clock.time; mood.music += ((audio.on && audio.live ? 1 : 0) - mood.music) * Math.min(1, dt * 2); room.updates.forEach((f) => f(dt, t, mood));
    if (!started) { orbit += dt; const a = Math.sin(orbit * 0.11) * 0.34; camera.position.set(-2.5 + Math.sin(orbit * 0.13) * 0.3, 1.7, 2.6); camera.rotation.set(-0.09, -0.42 + a, 0, 'YXZ'); camera.fov = lens(66, view.lens).fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); } else if (!menu) player.update(dt, t);
    else { player.keys.clear(); player.vel.set(0, 0, 0); }
    cull();
    for (const s of stations) {
      // Keep staff on the same clock even while turning to face a table.
      // Unattended machines can still sleep while out of view.
      s.owed = (s.owed ?? 0) + dt;
      if (s === active || (!menu && (s.dealer || s.group.visible)) || s.owed > 0.09) {
        s.update(s.owed, camera.position, s === active);
        s.owed = 0;
      }
    }
    hands.update(dt); fx.update(dt); markStep(dt); const ex = renderer.toneMappingExposure; renderer.toneMappingExposure = ex + (1.22 * house * disp.bright - ex) * Math.min(1, dt * 2.2);
  };
  /* Leave out what the camera cannot see: whole tables with their staff, and the shadows under lamps that are out of the picture. */
  const cone = new THREE.Frustum(), cm = new THREE.Matrix4(), rooms = stations.map((s) => { const b = bulk.get(s).clone(); b.min.y = 0; b.max.y = ROOM.h; return b.expandByScalar(0.35); }); let beat = 0;
  const pools = lamps.map((l) => new THREE.Box3().setFromCenterAndSize(l.target.position, new THREE.Vector3(3.6, 3, 3)));
  const cull = () => { camera.updateMatrixWorld(); cone.setFromProjectionMatrix(cm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); stations.forEach((s, i) => (s.group.visible = s === active || cone.intersectsBox(rooms[i]))); };
  const draw = (dt = BEAT / 1000, viewReady = false) => {
    if (!viewReady) cull();
    beat++;
    lamps.forEach((l, i) => {
      if (!cone.intersectsBox(pools[i])) { l.inView = false; return; }
      // Track nearby movement every frame. Alternate the distant pools.
      const near = camera.position.distanceToSquared(l.target.position) < 3.6 ** 2;
      if (near || !l.inView || (beat + i) % 2 === 0) l.shadow.needsUpdate = true;
      l.inView = true;
    });
    comp.render(dt);
  };
  let last = performance.now(), still = 0, brisk = true, plain = false, hasty = false; const beatNow = pulse(); aq.off = disp.sharp !== 'auto'; const frame = (now) => {
    requestAnimationFrame(frame); const quick = brisk && !touch.on && !touch.phone && started && !active && !paused && !menu; if (!beatNow(now, quick ? QUICK : BEAT)) return; if (quick !== hasty) { hasty = quick; aq.sum = aq.try = 0; aq.n = quick ? -20 : 0; if (mirrors) mirrors.enabled = !aq.dull && !(quick && plain); } const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, 0.05), rush = active && active !== bar && active !== coin && (player.keys.has('Space') || thumbs.resting) && !active.ui().buttons.length ? 3 : 1; pace = Math.min(1, Math.max(0, pace + (paused ? -raw : raw) / 0.2)); if (pace > 0) for (let i = 0; i < rush; i++) tick(dt * pace); else if (peek > 0) { peek -= dt; player.keys.clear(); if (started && !menu) player.update(dt, clock.time); } // hold Space, or a finger on the picture, to hurry
    still = pace === 0 && peek <= 0 ? still + 1 : 0; if (still > 3) return; // nothing moves while paused, so nothing is drawn
    if (!paused) { if (started && !active && !menu && !cutting) { near = findNear(); ui.prompt(near ? (typeof near.prompt === 'function' ? near.prompt() : near.prompt) : null); } else { near = null; ui.prompt(null); } cast(); ui.broke(bank.amount < 5 && active !== kiosk && (!active || active.ui().leave) && !(active?.bet || active?.total)); }
    if (menu && !cutting) { if (blank.length && !paused) portrait(blank.shift()); return; } // the menu covers the room, so the room need not be drawn
    grade.uniforms.t.value = now / 1000 % 50; grade.uniforms.tip.value = player.tipsy; draw(dt, pace > 0);
    /* If the machine cannot keep the quick pace, walk without the traced reflections, then with a softer picture, and only then at the steady pace. */
    if (quick) { if (!document.hidden && raw < 0.25 && ++aq.n > 0) { aq.sum += raw; if (aq.n >= 60) { if (aq.sum / aq.n > 0.0225) { if (mirrors?.enabled) { plain = true; mirrors.enabled = false; } else if (!aq.off && pr > 0.8) { pr = Math.max(0.8, pr * 0.8); resize(); } else brisk = false; } aq.sum = 0; aq.n = -10; } } return; }
    /* Too slow even so: do without the traced reflections first. Lower the resolution only if that actually makes frames faster; some displays are simply capped. */
    if (!document.hidden && raw < 0.25 && !aq.off) { aq.sum += raw; if (++aq.n >= 40) { const avg = aq.sum / aq.n; aq.sum = aq.n = 0; if (aq.try) { if (avg > aq.try * 0.88) { pr = aq.prev; aq.off = true; resize(); } aq.try = 0; } else if (avg > 0.039 && mirrors?.enabled) { mirrors.enabled = false; aq.dull = true; } else if (avg > 0.039 && pr > 0.75) { aq.try = avg; aq.prev = pr; pr = Math.max(0.75, pr * 0.8); resize(); } } }
  };
  tick(1 / 60); extras.position.set(-3.35, 1.4, 0.48); scene.add(extras); fx.puff(extras.position, {}); fx.puff(extras.position, { add: true }); fx.burst(extras.position, 2, {}); fx.burst(extras.position, 2, { coin: true }); draw(); extras.removeFromParent(); draw(); ui.ready(); // one unseen picture with everything that turns up later, so that nothing stutters the first time it appears
  // The optional review link opens the real cashier without making a transaction.
  if (new URLSearchParams(location.search).has('cashier')) {
    document.getElementById('title').classList.add('gone');
    ui.onStart(kiosk);
  }
  requestAnimationFrame(frame);
  window.__magpie = { touch, thumbs, view, get active() { return active; }, get near() { return near; }, async sheet(dt, n, cols, [x, y, w, h] = [0, 0, 1, 1], view) { const cv = document.createElement('canvas'), W = 1440 / cols, H = (W * h * canvas.height) / (w * canvas.width); cv.width = 1440; cv.height = H * Math.ceil(n / cols); const g = cv.getContext('2d'); for (let i = 0; i < n; i++) { if (i) await this.run(dt); if (view) this.shot(...view); else draw(); g.drawImage(canvas, x * canvas.width, y * canvas.height, w * canvas.width, h * canvas.height, (i % cols) * W, Math.floor(i / cols) * H, W - 2, H - 2); } document.getElementById('sheet')?.remove(); cv.id = 'sheet'; cv.style.cssText = 'position:fixed;left:0;top:0;width:1440px;z-index:99'; cv.onclick = () => cv.remove(); document.body.append(cv); return stations.slice(0, 4).map((s) => s.phase); }, shot(p, l, fov = 45) { camera.position.set(...p); camera.lookAt(...l); camera.fov = fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); draw(); return canvas.toDataURL('image/jpeg', 0.85); }, clock, tick, stations, coin, bj, ro, ba, bar, kiosk, slots, bank, player, camera, scene, renderer, comp, ctx, ui, enter, leave, pause, resume, audio, get menu() { return menu; }, cards, redraw: () => (blank = [...cards]), info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, pr }), async run(s, fps = 60) { for (let i = 0; i < s * fps; i++) { tick(1 / fps); await null; await null; await null; await null; await null; await null; } draw(); }, draw, live };
}
boot().catch((e) => { console.error(e); load.textContent = 'The room could not open: ' + e.message; });
