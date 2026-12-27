import assert from 'node:assert/strict';
import { flipCoins, flipSettings, copyText, flipReport, outcome, summary } from '../src/flip.js';
import { arcadeWalls, onFloor, visibleAcrossDoor } from '../src/arcade.js';

const pos = (x, z) => ({ x, z });
const room = { x0:-4.3, x1:10, z:3.7 };
assert(onFloor(pos(3.2, -6), room));
assert(!onFloor(pos(3.2, -7), room));
assert(!onFloor(pos(0, -5), room));
assert(!onFloor(pos(8, -5), room));
assert(onFloor(pos(0, 0), room));
const blocks = arcadeWalls(room);
for (const [a, b, through] of [
  [pos(3.1, 1.3), pos(3.45, -6.18), true],
  [pos(5, -2.1), pos(3.45, -6.18), false],
  [pos(1.6, -3), pos(3.45, -6.18), false],
  [pos(3, -4.8), pos(2.01, -6.1), true],
  [pos(6.7, -1), pos(-1, -3), true],
  [pos(8.45, -2.7), pos(8.45, -3.7), true],
  [pos(4, -5), pos(7.45, -5), false],
  [pos(2.29, -3.4), pos(2.29, -4.1), false],
]) {
  assert.equal(visibleAcrossDoor(a,b), through);
  assert.equal(visibleAcrossDoor(b,a), through);
}
for (const [x,z,blocked] of [[3.2,-3.7,false], [2,-3.7,true], [4.27,-3.68,true], [3.2,-5,false], [6,-5,true]]) {
  assert.equal(blocks.some(([x0,z0,x1,z1])=>x>=x0 && x<=x1 && z>=z0 && z<=z1), blocked);
}
let calls = 0;
for (const count of [-1, 0, 1.4, NaN, Infinity, 1001, '1']) {
  assert.throws(() => flipCoins({ count }, () => calls++), RangeError);
}
assert.equal(calls, 0);
assert.throws(() => flipSettings({ heads: 'x'.repeat(81) }), RangeError);
assert.equal(flipSettings({ tails: 'x'.repeat(80) }).labels[1].length, 80);
assert.throws(() => flipCoins({ count: 2 }, () => { throw Error('source unavailable'); }), /unavailable/);
const fixture = [0,0,1,0,1,1,0,0];
const options = { heads:'قهوة', tails:'Thé & <script>"oui"</script>', count: 8 };
const record = flipCoins(options, n => { assert.equal(n, 2); return fixture[calls++]; });
assert.equal(calls, 8);
assert.deepEqual(record.results, fixture);
assert.equal(record.last, 0);
assert.equal(summary(record), '5 heads · 3 tails');
assert.equal(outcome(record, 0), 'Heads — قهوة');
assert.ok(copyText(record).includes('3. Tails — Thé & <script>"oui"</script>'));
assert.match(record.time, /Z$/);
const file = flipReport(record);
options.heads = 'Changed'; options.count = 7;
assert.throws(() => {record.results[0] = 1;}, TypeError);
assert.throws(() => {record.labels[0] = 'Changed';}, TypeError);
assert.ok(file.includes('قهوة') && file.includes('Thé &amp; &lt;script&gt;') && !file.includes('<script>'));
assert.ok(file.includes(record.time));
assert.equal(flipReport(record), file);
assert.equal(calls, 8);
assert.deepEqual([...file.matchAll(/<li>(Heads|Tails)<\/li>/g)].map(m => +(m[1] === 'Tails')), fixture);
const bulk = flipCoins({ count:1000 }, () => 1);
assert.equal(bulk.tails, 1000);
assert.equal(bulk.heads, 0);
assert.equal(flipReport(bulk).match(/<li>Tails<\/li>/g).length, 1000);
assert.equal(summary(flipCoins({}, () => 0)), 'Heads');
assert.equal(summary(flipCoins({}, () => 1)), 'Tails');
assert.ok([0,1].includes(flipCoins({}).last));
console.log('Arcade checks passed');
