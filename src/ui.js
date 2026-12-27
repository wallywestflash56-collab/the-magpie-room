import { keyName } from './controls.js';
import { view } from './view.js';
import { touch } from './touch.js';
const $ = (id) => document.getElementById(id), esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** The tables write their hints for a mouse and keyboard; fingers get their own words. */
const say = (s) => (!touch.on || !s ? s : s.replace('Pull the lever or press Space', 'Tap the lever or pull it down').replace(/right-click takes/g, 'hold a bet to take').replace(/hold Space/g, 'hold the screen').replace(/Hold Space/g, 'Hold the screen').replace(/Click /g, 'Tap ').replace(/click /g, 'tap '));
/** The paper-and-enamel overlay. Rebuilds the action bar only when its content changes. */
export class UI {
  constructor() {
    this.fns = []; this.keys = {}; this.shown = 0; this.goal = 0; const p = $('panel'); p.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b && !b.disabled) this.fns[+b.dataset.i]?.(); }); p.addEventListener('pointerenter', (e) => (this.over = e.pointerType === 'mouse')); p.addEventListener('pointerleave', () => (this.over = false)); $('prompt').addEventListener('click', () => this.onPrompt?.());
    $('start').addEventListener('click', () => { $('title').classList.add('gone'); this.onStart?.(); }); $('leave').addEventListener('click', () => this.onLeave?.()); for (const b of document.querySelectorAll('.snd')) b.addEventListener('click', (e) => { this.onSound?.(); if (b.id === 'snd') e.currentTarget.blur(); });
    $('pauseb').addEventListener('click', () => this.onPause?.()); $('resume').addEventListener('click', () => this.onResume?.()); $('quit').addEventListener('click', () => this.onQuit?.()); $('next').addEventListener('click', () => this.onNext?.());
    const m = $('pause'); m.addEventListener('cancel', (e) => e.preventDefault()); m.addEventListener('close', () => { if (document.body.dataset.mode !== 'title') document.activeElement?.blur(); this.onResume?.(); }); // a browser may close it by itself
  }
  /** The menu an upright phone gets instead of walking. list: [{ id, name, line, kind, go }] */
  lobby(list) { const b = $('cards'); b.replaceChildren(...list.map((c) => { const e = document.createElement('button'); e.className = 'card ' + c.kind; e.innerHTML = `<canvas></canvas><span><strong>${esc(c.name)}</strong>${c.line ? `<em>${esc(c.line)}</em>` : ''}</span>`; e.addEventListener('click', c.go); c.el = e; c.cv = e.firstElementChild; return e; })); }
  veil(on) { if (on) $('cap').classList.remove('on'); $('veil').classList.toggle('on', on); }
  ready() { $('load').hidden = true; $('start').hidden = false; }
  title() { $('title').classList.remove('gone'); this.mode('title'); this.panel(null); this.prompt(null); this.tip(null); $('cap').classList.remove('on'); $('start').focus(); }
  pause(on, canQuit) { const m = $('pause'); if (on) { $('quit').disabled = !canQuit; $('quitnote').hidden = canQuit; if (!m.open) m.showModal(); $('resume').focus(); } else if (m.open) m.close(); }
  settings(set, fn) { for (const k in set) { const e = $('v-' + k), show = () => { e.style.setProperty('--v', (e.value - e.min) / (e.max - e.min)); e.nextElementSibling.textContent = e.value + '%'; }; e.value = Math.round(set[k] * 100); show(); e.addEventListener('input', () => { show(); fn(k, e.value / 100); }); } }
  /** The Display half of the pause menu. fn(name, value) hears every change; reset() returns the normal values. */
  display(set, fn, reset) {
    const range = ['wide', 'bright'], picks = [...document.querySelectorAll('.pick input:not([name^="c-"])')], put = (k, v) => { const e = $('v-' + k); e.value = Math.round(v * 100); e.style.setProperty('--v', (e.value - e.min) / (e.max - e.min)); e.nextElementSibling.textContent = e.value + '%'; };
    const show = (s) => { for (const k of range) put(k, s[k]); for (const p of picks) p.checked = s[p.name] === p.value; }; show(set);
    for (const k of range) $('v-' + k).addEventListener('input', (e) => { const v = e.target.value / 100; put(k, v); fn(k, v); }); for (const p of picks) p.addEventListener('change', () => fn(p.name, p.value)); $('normal').addEventListener('click', () => show(reset())); $('full').addEventListener('click', () => this.onFull?.());
  }
  full({ on, can, app }) { $('l-full').hidden = $('full').parentElement.hidden = !!app; const b = $('full'); b.textContent = on ? 'On' : 'Off'; b.setAttribute('aria-pressed', on); b.disabled = !can; $('fullnote').textContent = can ? '' : touch.on ? (on ? '' : window.top === window && /iPhone|iPod/.test(navigator.userAgent) ? 'Tap Share, then Add to Home Screen, and open the game from there.' : 'This browser can’t do it here.') : on ? 'Leave it with Esc, F11 or the page’s own button.' : 'Use F11 or the page’s own fullscreen button.'; }
  record(s) { $('record').parentElement.hidden = !s; for (const e of document.querySelectorAll('[for="v-music"], #v-music')) e.hidden = !s; $('record').textContent = s ?? ''; }
  mode(m) { document.body.dataset.mode = m; this.over = false; }
  /** Which part of a small screen the buttons leave open for the table, as fractions of the picture. */
  open() {
    const F = view.free, W = view.w, H = view.h, p = $('panel'); if (!view.fit) return;
    if (document.body.classList.contains('at-coin')) {
      if (view.tall) {
        const top = $('side').offsetTop + $('side').offsetHeight + 8;
        Object.assign(F, { x: 0, w: 1, y: top / H, h: Math.max(0.3, ($('coin-dock').offsetTop - top) / H) });
      } else Object.assign(F, { x: 0.04, w: 0.73, y: 0.02, h: 0.96 });
      return;
    } if (view.tall || !view.small) { const top = view.small ? $('purse').offsetHeight + 66 : 100, end = p.classList.contains('on') ? p.offsetTop : H - 40; Object.assign(F, { x: 0, w: 1, y: top / H, h: Math.max(0.3, (end - top) / H) }); return; }
    const m = p.querySelector('.menu'), a = 158, b = m ? m.offsetWidth + 24 : 158; Object.assign(F, { x: a / W, w: Math.max(0.3, (W - a - b) / W), y: 0.1, h: p.querySelector(':scope > p, :scope > .hist') ? 0.77 : 0.86 });
  }
  /** Money in hand, or, once the cashier has lent you some, what you owe with the chips you can still play underneath. */
  bank(n, d, debt = 0) { const owe = debt > 0; $('purse').classList.toggle('owe', owe); $('bankl').textContent = owe ? 'You owe the house' : 'Bankroll'; $('inhand').hidden = !owe; $('inhand').textContent = `$${n.toLocaleString('en-US')} in chips to play`; this.goal = owe ? -debt : n; if (!this.raf) { const f = () => { const x = this.goal - this.shown; this.shown = Math.abs(x) < 1 ? this.goal : this.shown + x * 0.16; $('bank').textContent = (Math.round(this.shown) < 0 ? '−$' : '$') + Math.abs(Math.round(this.shown)).toLocaleString('en-US'); this.raf = this.shown !== this.goal && requestAnimationFrame(f); }; this.raf = requestAnimationFrame(f); } if (d) { const e = document.createElement('i'); e.textContent = (d > 0 ? '+' : '−') + '$' + Math.abs(d); e.className = d > 0 ? 'up' : 'dn'; $('deltas').replaceChildren(e); } }
  result(n) { const e = $('last'); e.textContent = n > 0 ? `Last round: won $${n}` : n < 0 ? `Last round: lost $${-n}` : 'Last round: even'; }
  toast(s) { const e = $('toast'); e.textContent = s; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
  caption(n, s, d) { const e = $('cap'); e.innerHTML = `<b>${esc(n)}</b> ${esc(s).replace(/\w+-\w+/g, '<span>$&</span>')}`; e.classList.add('on'); clearTimeout(this.ct); this.ct = setTimeout(() => e.classList.remove('on'), d * 1000 + 700); }
  prompt(s) { if (s === this.ps) return; this.ps = s; const e = $('prompt'); if (s) e.innerHTML = `<kbd>${esc(keyName('use'))}</kbd><span>${esc(s)}</span>`; e.classList.toggle('on', !!s); }
  tip(s, m) { const e = $('tip'); if (s) { if (s !== this.ts) e.textContent = s; const x = (m.x * 0.5 + 0.5) * view.w, y = (0.5 - m.y * 0.5) * view.h; e.style.transform = touch.on ? `translate(${Math.max(8, Math.min(x - e.offsetWidth / 2, view.w - e.offsetWidth - 8))}px,${Math.max(8, y - 84)}px)` : `translate(${Math.min(x + 16, view.w - e.offsetWidth - 10)}px,${Math.max(8, y - 40)}px)`; } if (!!s !== !!this.ts) e.classList.toggle('on', !!s); this.ts = s; }
  broke(on) { if (on !== this.ln) { this.ln = on; $('broke').hidden = !on; } }
  sound(m) { for (const b of document.querySelectorAll('.snd')) { b.textContent = m ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', !m); } $('pause').classList.toggle('muted', m); }
  key(e) { const k = e.code === 'Space' ? 'Space' : e.key.toUpperCase(); const f = this.keys[k]; if (f) { f(); return true; } return k === 'Space'; }
  panel(st, u) {
    const p = $('panel'); $('leave').hidden = !u?.leave; if (!u || u.custom) {
      p.classList.remove('on'); p.replaceChildren(); this.keys = {}; this.html = '';
      if (u?.custom) this.open(); return;
    } this.fns = []; this.keys = {}; const reg = (k, f, on = true) => { this.fns.push(f); if (k && on) this.keys[k.toUpperCase() === 'SPACE' ? 'Space' : k.toUpperCase()] = f; return this.fns.length - 1; };
    const hist = u.hist?.length ? `<span class="hist">${u.hist.map(([n, c]) => `<u class="${c}">${n}</u>`).join('')}</span>` : '';
    let h = `<div class="info">${u.rows.map(([a, b, on]) => `<span class="${on ? 'act' : ''}">${a ? `<em>${esc(a)}</em>` : ''}<strong>${esc(b)}</strong></span>`).join('')}${u.chips ? '' : hist}${u.note ? `<span class="note">${esc(say(u.note))}</span>` : ''}</div>`;
    if (u.menu) h += `<div class="menu">${u.menu.map(([n, pr, k, f, on]) => `<button data-i="${reg(k, f, on)}" ${on ? '' : 'disabled'}><kbd>${k}</kbd><span>${esc(n)}</span><b>$${pr}</b></button>`).join('')}</div>`;
    let act = ''; if (u.chips) h += `<div class="chips" role="group" aria-label="Chips">${[5, 25, 100, 500].map((d, i) => `<button class="chip c${d} ${u.chipSel === d ? 'sel' : ''}" data-i="${reg(String(i + 1), () => u.chips(d))}" aria-label="$${d}">${d}</button>`).join('')}</div>`;
    act += u.buttons.map(([l, k, f, on, pri]) => `<button class="btn ${pri ? 'pri' : ''}" data-i="${reg(k, f, on)}" ${on ? '' : 'disabled'}>${esc(l)}<kbd>${k}</kbd></button>`).join(''); if (act) h += `<div class="acts">${act}</div>`; if (u.chips && hist) h += hist; else if (u.hint) h += `<p>${esc(say(u.hint))}</p>`;
    p.classList.toggle('bet', !!u.chips); p.classList.toggle('list', !!u.menu); if (h !== this.html) { p.innerHTML = h; this.html = h; } p.classList.add('on'); this.open();
  }
}
