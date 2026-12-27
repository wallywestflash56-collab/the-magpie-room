import { MAX_FLIPS, MAX_LABEL, summary, outcome, flipReport, copyText, flipSettings, FACES } from './flip.js';

const byId = id => document.getElementById(id);
const dialogOpen = () => !!document.querySelector('dialog[open]');
const initial = { heads: '', tails: '', count: 1 };

export class CoinControls {
  constructor(machine) {
    this.machine = machine;
    this.settings = initial;
    this.dock = byId('coin-dock');
    this.options = byId('coin-options');
    this.report = byId('coin-report');
    this.form = byId('coin-form');
    byId('flip').onclick = () => machine.flip();
    byId('coin-edit').onclick = () => this.edit();
    byId('coin-details').onclick = () => this.details();
    byId('coin-copy').onclick = () => this.copy();
    byId('coin-download').onclick = () => this.download();
    for (const d of [this.options, this.report]) {
      d.querySelector('button[type="button"]').onclick = () => d.close();
    }
    this.form.elements.heads.maxLength = this.form.elements.tails.maxLength = MAX_LABEL;
    this.form.elements.count.max = MAX_FLIPS;
    this.form.onsubmit = e => {
      e.preventDefault();
      const { heads, tails, count } = this.form.elements;
      const options = { heads: heads.value, tails: tails.value, count: count.valueAsNumber };
      try { flipSettings(options); }
      catch (err) { byId('options-error').textContent = err.message; return; }
      this.settings = options;
      this.options.close();
      machine.flip();
    };
    byId('coin-clear').onclick = () => this.populate(initial);
  }
  open() {
    document.body.classList.add('at-coin'); this.dock.hidden = false;
    byId('flip').focus({ preventScroll: true });
  }
  close() {
    this.options.close(); this.report.close();
    this.dock.hidden = true; document.body.classList.remove('at-coin');
    // Don't leave names visible to the next player at the machine.
    this.record = null; this.machine.draw = null; this.settings = initial;
    this.populate(initial); this.reset(); this.message('Heads or tails?', 'Each face has a 50% chance');
    byId('report-output').replaceChildren(); byId('copy-fallback').value = '';
    byId('coin-details').hidden = true;
  }
  available() { return !this.dock.hidden && !dialogOpen(); }
  message(title, line) {
    byId('coin-outcome').textContent = title;
    byId('coin-label').textContent = line;
  }
  error(text) { byId('coin-error').textContent = text; }
  reset() {
    this.error('');
    byId('flip').disabled = byId('coin-edit').disabled = false;
    byId('flip-text').textContent = this.record ? 'Flip again' : 'Flip coin';
  }
  busy() {
    this.restoreFocus = this.dock.contains(document.activeElement);
    this.error(''); byId('coin-details').hidden = true;
    byId('flip').disabled = byId('coin-edit').disabled = true;
    byId('flip-text').textContent = 'Flipping…';
    this.message('', '');
  }
  reveal(record) {
    this.record = record; this.reset();
    this.message(summary(record), record.count === 1 ? record.labels[record.last] :
      'Last flip · ' + outcome(record, record.count - 1));
    byId('coin-details').hidden = false;
    if (this.restoreFocus && !dialogOpen()) byId('flip').focus({ preventScroll: true });
  }
  populate(settings) {
    for (const key in initial) this.form.elements[key].value = settings[key];
    byId('options-error').textContent = '';
  }
  edit() {
    if (this.machine.phase !== 'ready' || !this.available()) return;
    this.populate(this.settings); this.options.showModal();
  }
  details() {
    const r = this.record;
    if (!r || !this.available() || this.machine.phase !== 'ready') return;
    const output = byId('report-output');
    output.replaceChildren();
    const write = (tag, text, parent = output) => {
      const el = document.createElement(tag);
      el.textContent = text; parent.append(el); return el;
    };
    write('h3', summary(r));
    if (r.count === 1 && r.labels[r.last]) write('p', r.labels[r.last]).dir = 'auto';
    write('time', r.time.replace('T', ' ').replace('Z', ' UTC'));
    if (r.labels.some(Boolean)) {
      r.labels.forEach((name, i) => {
        const row = write('p', FACES[i] + ' · ');
        write('bdi', name || 'Unassigned', row);
      });
    }
    write('p', 'Each flip is independent. The browser generates a random integer. Even means Heads, odd means Tails. Each has a 50% chance.');
    if (r.count > 1) {
      write('h4', r.count + ' flips in order');
      const list = write('ol', '');
      for (const side of r.results) write('li', FACES[side], list);
    }
    byId('report-status').textContent = ''; byId('copy-fallback').hidden = true;
    this.report.showModal(); this.report.scrollTop = output.scrollTop = 0;
  }
  async copy() {
    const r = this.record, text = copyText(r);
    try {
      await navigator.clipboard.writeText(text);
      if (this.record === r) byId('report-status').textContent = 'Result copied.';
    } catch {
      if (this.record !== r || !this.report.open) return;
      const area = byId('copy-fallback'); area.hidden = false;
      area.value = text; area.focus(); area.select();
      byId('report-status').textContent = 'Select and copy the text above.';
    }
  }
  download() {
    const r = this.record;
    let url;
    try {
      url = URL.createObjectURL(new Blob([flipReport(r)], { type: 'text/html;charset=utf-8' }));
      const a = document.createElement('a');
      a.download = 'Magpie-coin-' + r.time.replace(/[:.]/g, '-') + '.html';
      a.href = url; document.body.append(a);
      try { a.click(); } finally { a.remove(); }
      byId('report-status').textContent = 'Open the HTML file to read or print it.';
    } catch { byId('report-status').textContent = 'Couldn’t download. Try again or copy the result.'; }
    finally { if (url) setTimeout(() => URL.revokeObjectURL(url), 60000); }
  }
}
