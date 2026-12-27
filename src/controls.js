// How a computer's mouse and keys behave. Everything else in the game keeps asking for the usual keys; this turns the player's own choice into those.
const $ = (id) => document.getElementById(id);
export const USUAL = { ahead: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', use: 'KeyE', hurry: 'ShiftLeft' };
const TAKEN = ['Escape', 'KeyP', 'KeyM', 'KeyC', 'Space', 'Tab', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'MetaLeft', 'MetaRight'], NORMAL = { look: 'move', flip: 'no', hurry: 'no', sway: 'yes' }, CHOICES = { look: ['move', 'hold'], flip: ['no', 'yes'], hurry: ['no', 'yes'], sway: ['yes', 'no'] };
export const controls = { ...NORMAL, keys: { ...USUAL } };

/** The usual key this event stands for, or '' if the player has given that key's job to another. */
export const keyOf = (e) => { for (const k in USUAL) if (controls.keys[k] === e.code) return USUAL[k]; return Object.values(USUAL).includes(e.code) ? '' : e.code; };
const names = new Map(), label = (code) => names.get(code) ?? ({ ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Alt' }[code] ?? code.replace(/^(Key|Digit)/, ''));
export const keyName = (k) => label(controls.keys[k]);

/** Fill in and wire up the Controls part of the pause menu. */
export function controlMenu(stored, save) {
  for (const k in NORMAL) if (CHOICES[k].includes(stored?.[k])) controls[k] = stored[k];
  const kept = Object.entries(stored?.keys ?? {}).filter(([k, c]) => k in USUAL && typeof c === 'string' && !TAKEN.includes(c)); if (new Set(kept.map(([, c]) => c)).size === Object.keys(USUAL).length) Object.assign(controls.keys, Object.fromEntries(kept));
  const buttons = [...document.querySelectorAll('#keys button')], note = $('keynote'); let waiting = null;
  const show = () => {
    for (const k in NORMAL) for (const r of document.getElementsByName('c-' + k)) r.checked = r.value === controls[k];
    for (const b of buttons) { b.textContent = b === waiting ? 'Press a key' : label(controls.keys[b.dataset.key]); b.classList.toggle('on', b === waiting); }
    for (const q of document.querySelectorAll('[data-says]')) q.textContent = q.dataset.says.split(' ').map((k) => label(controls.keys[k])).join(' ');
    document.body.classList.toggle('holdlook', controls.look === 'hold');
  };
  for (const k in NORMAL) for (const r of document.getElementsByName('c-' + k)) r.onchange = () => { controls[k] = r.value; show(); save(); };
  for (const b of buttons) b.onclick = () => { waiting = b; note.textContent = 'Esc to keep the old one'; show(); };
  addEventListener('keydown', (e) => {
    if (!waiting) return; e.preventDefault(); e.stopImmediatePropagation(); const k = waiting.dataset.key;
    if (e.code !== 'Escape') {
      if (TAKEN.includes(e.code) || !e.code) { note.textContent = 'That key already has a job'; return; }
      const other = Object.keys(USUAL).find((o) => o !== k && controls.keys[o] === e.code); if (other) controls.keys[other] = controls.keys[k]; controls.keys[k] = e.code; save(); // two jobs that want the same key trade places
    }
    note.textContent = ''; const b = waiting; waiting = null; show(); b.focus();
  }, true);
  $('pause').addEventListener('cancel', (e) => { if (waiting) e.preventDefault(); }); $('pause').addEventListener('close', () => { waiting = null; note.textContent = ''; show(); });
  $('usual').onclick = () => { Object.assign(controls, NORMAL); controls.keys = { ...USUAL }; waiting = null; note.textContent = ''; show(); save(); };
  navigator.keyboard?.getLayoutMap?.().then((m) => { for (const [c, n] of m) if (/^(Key|Digit)/.test(c)) names.set(c, n.toUpperCase()); show(); }, () => {}); // show what is printed on this keyboard
  show();
}
