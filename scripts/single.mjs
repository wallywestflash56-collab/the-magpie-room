/* Folds the production build into one page you can open with a double-click, music and all: dist/single/the-magpie-room.html */
import fs from 'node:fs';
import path from 'node:path';
const dist = path.resolve(import.meta.dirname, '../dist'), read = (p) => fs.readFileSync(path.join(dist, p));
let html = read('index.html').toString();
html = html.replace(/<link rel="stylesheet"[^>]*href="\/?([^"]+)"[^>]*>/g, (_, p) => {
  const css = read(p).toString()
    .replace(/,\s*url\([^)]*\.woff\)\s*format\(["']?woff["']?\)/g, '') // woff2 is enough
    .replace(/url\(["']?\/?(?:\.\/)?([^)"']+\.woff2)["']?\)/g, (_, f) => `url(data:font/woff2;base64,${read(f.startsWith('assets/') ? f : 'assets/' + f).toString('base64')})`);
  return `<style>${css}</style>`;
});
html = html.replace(/<script type="module"[^>]*src="\/?([^"]+)"[^>]*><\/script>/, '');
html = html.replace(/<link rel="(?:manifest|apple-touch-icon)"[^>]*>\s*/g, ''); // the single page travels without its icon files
const js = read(fs.readdirSync(path.join(dist, 'assets')).filter((f) => f.endsWith('.js')).map((f) => 'assets/' + f)[0]).toString().replace(/<\/script/gi, '<\\/script');
html = html.replace('</body>', () => `<script type="module">${js}</script>\n</body>`);
const to = path.join(dist, 'single'); fs.mkdirSync(to, { recursive: true });
for (const f of fs.readdirSync(path.join(dist, 'assets')).filter((f) => f.endsWith('.mp3'))) html = html.replaceAll('/assets/' + f, `data:audio/mpeg;base64,${read('assets/' + f).toString('base64')}`);
html = html.replace('<head>', () => '<head>\n<!-- The Magpie Room, free software under the GNU GPL v3 or later. Source, music credits and other licenses: https://github.com/wallywestflash56-collab/the-magpie-room -->');
fs.writeFileSync(path.join(to, 'the-magpie-room.html'), html);
const left = (html.match(/(?:src|href)="\/|url\(\/?assets|\/assets\//g) ?? []).length;
console.log('dist/single/the-magpie-room.html', (html.length / 1048576).toFixed(1) + ' MB', 'outside files left:', left); if (left) process.exit(1);
