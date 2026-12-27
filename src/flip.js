import { randInt } from './logic.js';

export const MAX_FLIPS = 1000;
export const MAX_LABEL = 80;
export const FACES = ['Heads', 'Tails'];

export function flipSettings({ heads = '', tails = '', count = 1 }) {
  if (!Number.isSafeInteger(count) || count < 1 || count > MAX_FLIPS) {
    throw new RangeError('Choose a whole number from 1 to ' + MAX_FLIPS + '.');
  }
  if ([heads, tails].some(t => typeof t !== 'string' || t.length > MAX_LABEL)) {
    throw new RangeError('Each label can have up to ' + MAX_LABEL + ' characters.');
  }
  return Object.freeze({ labels: Object.freeze([heads.trim(), tails.trim()]), count });
}

// Capture the whole batch before the dealer moves. A failed draw cannot replace
// the previous record. No animation, export, clock or account state enters the draw.
export function flipCoins(options, pick = randInt) {
  const settings = flipSettings(options);
  const results = Object.freeze(Array.from({ length: settings.count }, () => pick(2)));
  const tails = results.reduce((sum, n) => sum + n, 0);
  return Object.freeze({ ...settings, results, heads: settings.count - tails, tails,
    time: new Date().toISOString(), last: results.at(-1) });
}

export function summary(r) {
  return r.count === 1 ? FACES[r.last] : r.heads + ' heads · ' + r.tails + ' tails';
}

export function outcome(r, i) {
  const n = r.results[i];
  return FACES[n] + (r.labels[n] ? ' — ' + r.labels[n] : '');
}

export function copyText(r) {
  const lines = r.count === 1 ? [outcome(r, 0)] : [summary(r), ...r.results.map((_, i) => (i + 1) + '. ' + outcome(r, i))];
  return [...lines, r.time.replace('T', ' ').replace('Z', ' UTC')].join('\n');
}

const escape = s => s.replace(/[&<>"']/g, k => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[k]);
const label = s => s ? '<bdi>' + escape(s) + '</bdi>' : '<span>Unassigned</span>';

// A self-contained printable report. Labels stay local and are never used as markup.
export function flipReport(r) {
  const batch = r.count > 1;
  const rows = FACES.map((face, i) => {
    const n = i ? r.tails : r.heads;
    return `<tr><th scope="row">${face}</th><td>${label(r.labels[i])}</td><td>50%</td>${batch ? `<td>${n}</td>` : ''}</tr>`;
  }).join('');
  const ordered = batch ? `<h2>Results in order</h2><ol>${r.results.map(n => '<li>' + FACES[n] + '</li>').join('')}</ol>` : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'">
<title>Coin flip report · ${r.time.slice(0, 10)}</title>
<style>
*{box-sizing:border-box}body{margin:0 auto;padding:clamp(18px,6vw,58px);max-width:820px;color:#172f36;font:16px/1.55 system-ui,sans-serif}
header{border-top:4px solid #17675d;padding-top:14px;font-weight:650;color:#17675d}
h1{margin:32px 0 0;font:700 clamp(30px,7vw,48px)/1.2 Georgia,serif}
h2{margin:30px 0 8px;font-size:19px;break-after:avoid}p{margin:8px 0}bdi{overflow-wrap:anywhere;white-space:pre-wrap}
strong{font-size:21px}time,span,footer{color:#50656c;font-size:14px}
table{width:100%;border-collapse:collapse;text-align:left;font-size:clamp(13px,3.6vw,16px)}td,th{border-bottom:1px solid #cfdad8;padding:10px 5px;vertical-align:top}
thead{color:#17675d}tr,li{break-inside:avoid}td:nth-child(2){width:45%;min-width:55px}
ol{columns:8em;column-gap:2em;padding-left:2.8em;font-variant-numeric:tabular-nums}li::marker{color:#496864}
footer{border-top:1px solid #cfdad8;padding-top:12px;margin-top:32px}
@media print{body{padding:0;font-size:11pt}ol{font-size:10pt}@page{margin:18mm}}
</style></head><body>
<header>The Magpie Room &nbsp; / &nbsp; Coin flip report</header>
<h1>${summary(r)}</h1>
${!batch && r.labels[r.last] ? '<strong>' + label(r.labels[r.last]) + '</strong>' : ''}
<p>${r.count} of ${r.count} ${batch ? 'flips' : 'flip'} completed<br><time datetime="${r.time}">${r.time.replace('T',' ').replace('Z',' UTC')}</time></p>
<h2>Possible outcomes</h2>
<table><thead><tr><th>Face</th><th>Label</th><th>Chance per flip</th>${batch ? '<th>Observed</th>' : ''}</tr></thead><tbody>${rows}</tbody></table>
<h2>How the result was selected</h2>
<p>For each flip the browser supplied a random 32-bit integer using Web Crypto (getRandomValues). Even values selected Heads and odd values selected Tails. Each face had a 1 in 2 chance. Flips are independent and repeats are possible.</p>
<p>${batch ? 'The observed counts describe this batch. The dealer showed the final flip, ' + FACES[r.last] + '.' : 'The animation showed the selected face.'} The dealer and the labels did not affect the odds.</p>
${ordered}
<footer>This local record uses the device clock. It cannot verify previous attempts or later edits.</footer>
</body></html>`;
}
