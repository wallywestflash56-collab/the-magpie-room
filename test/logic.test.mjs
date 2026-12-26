import assert from 'node:assert/strict';
import * as L from '../src/logic.js';
const c = (...r) => r.map((x) => ({ r: x, suit: 0 }));
assert.equal(L.newShoe().length, 208);
const count = {}; for (const k of L.newShoe()) count[k.r + '/' + k.suit] = (count[k.r + '/' + k.suit] || 0) + 1;
assert.ok(Object.values(count).every((v) => v === 4) && Object.keys(count).length === 52);
assert.deepEqual(L.handValue(c(1, 1, 9)), { total: 21, soft: true });
assert.deepEqual(L.handValue(c(1, 6, 10)), { total: 17, soft: false });
assert.equal(L.dealerHits(c(1, 6)), false);
assert.deepEqual(L.settleHand(c(1, 13), c(10, 9), 10), { result: 'blackjack', pay: 25 });
assert.equal(L.settleHand(c(1, 13), c(10, 9), 10, true).pay, 20);
assert.equal(L.settleHand(c(1, 13), c(1, 12), 10).result, 'push');
assert.equal(L.settleHand(c(10, 5, 6), c(1, 12), 10).result, 'lose');
assert.equal(L.settleHand(c(10, 10, 5), c(10, 10, 5), 10).result, 'bust');
assert.equal(L.settleHand(c(10, 8), c(10, 6, 9), 10).pay, 20);
assert.equal(new Set(L.WHEEL).size, 37);
// Every roulette bet must carry the same 1/37 house edge.
for (const k of ['n:17', 'n:0', 'n:17-20', 'n:17-18-20-21', 'doz:0', 'doz:2', 'col:1', 'red', 'black', 'even', 'odd', 'low', 'high']) {
  let s = 0; for (let n = 0; n < 37; n++) s += L.roulettePay(k, 1, n);
  assert.equal(s, 36, k);
}
assert.equal(L.bacTotal(c(9, 8)), 7); assert.equal(L.bacTotal(c(13, 10, 4)), 4); assert.equal(L.bacTotal(c(1, 9)), 0);
// Banker's third-card table: rows are the banker's total, columns the player's third card 0-9.
for (const [t, row] of [[2, '1111111111'], [3, '1111111101'], [4, '0011111100'], [5, '0000111100'], [6, '0000001100'], [7, '0000000000']]) for (let v = 0; v < 10; v++) assert.equal(L.bankerDraws(t, { r: v || 10 }), row[v] === '1', t + '/' + v);
assert.equal(L.bankerDraws(5, null), true); assert.equal(L.bankerDraws(6, null), false);
assert.equal(L.bacPay('P', 10, c(9), c(8)), 20); assert.equal(L.bacPay('B', 10, c(9), c(8)), 0); assert.equal(L.bacPay('T', 10, c(8), c(8)), 90); assert.equal(L.bacPay('P', 10, c(8), c(8)), 10);
assert.equal(L.bacPay('B', 10, c(6), c(2, 2, 3)), 10); assert.equal(L.bacPay('B', 10, c(6), c(3, 4)), 20);
{ const N = 150000, r = { P: 0, B: 0, T: 0 }, back = { P: 0, B: 0, T: 0 }; let shoe = []; for (let i = 0; i < N; i++) { if (shoe.length < 20) shoe = L.newShoe(8); const p = [shoe.pop()], b = [shoe.pop()]; p.push(shoe.pop()); b.push(shoe.pop()); if (L.bacTotal(p) < 8 && L.bacTotal(b) < 8) { let t = null; if (L.bacTotal(p) <= 5) p.push(t = shoe.pop()); if (L.bankerDraws(L.bacTotal(b), t)) b.push(shoe.pop()); } r[L.bacWinner(p, b)]++; for (const k of 'PBT') back[k] += L.bacPay(k, 1, p, b); }
  console.log('baccarat', Object.entries(r).map(([k, v]) => k + ' ' + (v / N).toFixed(3)).join(' '), 'returned', Object.entries(back).map(([k, v]) => k + ' ' + (v / N).toFixed(3)).join(' ')); assert.ok(Math.abs(r.B / N - 0.4586) < 0.008 && Math.abs(r.P / N - 0.4462) < 0.008 && Math.abs(r.T / N - 0.0952) < 0.005); assert.ok(back.B / N < 1.004 && back.P / N < 1.0); }
const { rtp, hit } = L.slotRTP();
console.log('slot RTP', rtp.toFixed(4), 'hit rate', hit.toFixed(3));
assert.ok(rtp > 0.92 && rtp < 0.98, 'RTP out of range');
assert.deepEqual(L.toChips(640), [500, 100, 25, 5, 5, 5]);
console.log('logic ok');
{ const n = Array(7).fill(0); for (let i = 0; i < 60000; i++) n[L.asksNeeded()]++; assert.equal(n[0], 0); assert.ok(n.slice(1).every((c) => c > 5000)); assert.equal(L.asksNeeded(0), 1); assert.equal(L.asksNeeded(0.999999), 6); }
