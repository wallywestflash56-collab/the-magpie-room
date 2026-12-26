// Pure rules for every game. No rendering here, so the tests can run it in Node.
export function randInt(n) {
  const lim = Math.floor(0x100000000 / n) * n;
  const b = new Uint32Array(1);
  do globalThis.crypto.getRandomValues(b); while (b[0] >= lim);
  return b[0] % n;
}

/* ---------- Blackjack ---------- */
export const DECKS = 4;
export function newShoe(decks = DECKS) {
  const s = [];
  for (let d = 0; d < decks; d++) for (let suit = 0; suit < 4; suit++) for (let r = 1; r <= 13; r++) s.push({ r, suit });
  for (let i = s.length - 1; i > 0; i--) { const j = randInt(i + 1); [s[i], s[j]] = [s[j], s[i]]; }
  return s;
}
export const cardValue = (c) => (c.r === 1 ? 11 : Math.min(10, c.r));
export function handValue(cards) {
  let total = 0, aces = 0;
  for (const c of cards) { total += cardValue(c); if (c.r === 1) aces++; }
  while (total > 21 && aces) { total -= 10; aces--; }
  return { total, soft: aces > 0 };
}
export const isBlackjack = (cards) => cards.length === 2 && handValue(cards).total === 21;
export const dealerHits = (cards) => handValue(cards).total < 17; // stands on all 17s
/** Returns {result, pay}; pay is the total returned to the player including the stake. */
export function settleHand(cards, dealer, bet, fromSplit = false) {
  const p = handValue(cards).total, d = handValue(dealer).total;
  const pbj = isBlackjack(cards) && !fromSplit, dbj = isBlackjack(dealer);
  if (p > 21) return { result: 'bust', pay: 0 };
  if (pbj && dbj) return { result: 'push', pay: bet };
  if (pbj) return { result: 'blackjack', pay: bet + Math.floor(bet * 1.5) };
  if (dbj) return { result: 'lose', pay: 0 };
  if (d > 21 || p > d) return { result: 'win', pay: bet * 2 };
  if (p === d) return { result: 'push', pay: bet };
  return { result: 'lose', pay: 0 };
}

/* ---------- Roulette (single zero) ---------- */
export const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const colorOf = (n) => (n === 0 ? 'green' : REDS.has(n) ? 'red' : 'black');
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
export function betFor(key) {
  const [type, arg] = key.split(':');
  const all = range(1, 36);
  switch (type) {
    case 'n': { const nums = arg.split('-').map(Number); return { nums, odds: 36 / nums.length - 1 }; }
    case 'doz': return { nums: range(1 + 12 * arg, 12 + 12 * arg), odds: 2 };
    case 'col': return { nums: all.filter((n) => (n - 1) % 3 === +arg), odds: 2 };
    case 'red': return { nums: all.filter((n) => colorOf(n) === 'red'), odds: 1 };
    case 'black': return { nums: all.filter((n) => colorOf(n) === 'black'), odds: 1 };
    case 'even': return { nums: all.filter((n) => n % 2 === 0), odds: 1 };
    case 'odd': return { nums: all.filter((n) => n % 2 === 1), odds: 1 };
    case 'low': return { nums: range(1, 18), odds: 1 };
    case 'high': return { nums: range(19, 36), odds: 1 };
  }
  throw new Error('unknown bet ' + key);
}
export const roulettePay = (key, amount, n) => { const b = betFor(key); return b.nums.includes(n) ? amount * (b.odds + 1) : 0; };

/* ---------- Baccarat (punto banco) ---------- */
export const bacTotal = (cards) => cards.reduce((s, c) => s + (c.r > 9 ? 0 : c.r), 0) % 10;
/** Does the banker take a third card? `third` is the player's third card, or null if the player stood. */
export function bankerDraws(total, third) {
  if (!third) return total <= 5;
  const t = third.r > 9 ? 0 : third.r;
  if (total <= 2) return true;
  return { 3: t !== 8, 4: t >= 2 && t <= 7, 5: t >= 4 && t <= 7, 6: t === 6 || t === 7 }[total] ?? false;
}
export const bacWinner = (p, b) => { const x = bacTotal(p), y = bacTotal(b); return x === y ? 'T' : x > y ? 'P' : 'B'; };
/** Total returned including the stake. No commission: instead a banker win on a three-card seven is a push. */
export function bacPay(key, bet, p, b) {
  const w = bacWinner(p, b);
  if (key === 'T') return w === 'T' ? bet * 9 : 0;
  if (w === 'T') return bet;
  if (w !== key) return 0;
  return key === 'B' && b.length === 3 && bacTotal(b) === 7 ? bet : bet * 2;
}

/* ---------- Slots ---------- */
export const SYMBOLS = ['cherry', 'lemon', 'plum', 'bell', 'bar', 'seven', 'magpie'];
export const REELS = [
  ['cherry', 'lemon', 'plum', 'bell', 'lemon', 'bar', 'cherry', 'plum', 'seven', 'lemon', 'bell', 'plum', 'magpie', 'cherry', 'bar', 'plum'],
  ['lemon', 'cherry', 'bell', 'plum', 'bar', 'lemon', 'seven', 'plum', 'cherry', 'bell', 'lemon', 'magpie', 'plum', 'bar', 'lemon', 'bell'],
  ['plum', 'bell', 'lemon', 'cherry', 'bar', 'plum', 'lemon', 'bell', 'seven', 'plum', 'lemon', 'bar', 'magpie', 'lemon', 'bell', 'plum'],
];
/** Multiples of the stake returned for three of a kind. The magpie is wild. */
export const PAYS = { magpie: 200, seven: 50, bar: 20, bell: 10, plum: 6, lemon: 5, cherry: 12 };
export const CHERRY_PAIR = 3;
export const CHERRY_ONE = 1;
export function slotPay(line) {
  const base = line.filter((s) => s !== 'magpie');
  if (!base.length) return { mult: PAYS.magpie, name: 'magpie' };
  if (base.every((s) => s === base[0])) return { mult: PAYS[base[0]], name: base[0] };
  if (line[0] === 'cherry' && (line[1] === 'cherry' || line[1] === 'magpie')) return { mult: CHERRY_PAIR, name: 'cherry2' };
  if (line[0] === 'cherry') return { mult: CHERRY_ONE, name: 'cherry1' };
  return { mult: 0, name: '' };
}
export const spinStops = () => REELS.map((r) => randInt(r.length));
export const lineAt = (stops) => stops.map((s, i) => REELS[i][s]);
export function slotRTP() {
  let sum = 0, hits = 0, n = 0;
  for (const a of REELS[0]) for (const b of REELS[1]) for (const c of REELS[2]) { const m = slotPay([a, b, c]).mult; sum += m; hits += m > 0; n++; }
  return { rtp: sum / n, hit: hits / n };
}

/* ---------- Chips ---------- */
export const DENOMS = [500, 100, 25, 5];
export function toChips(amount, max = 14) {
  const out = [];
  for (const d of DENOMS) while (amount >= d && out.length < max) { out.push(d); amount -= d; }
  return out;
}

/** How many times the cashier wants to be asked before she lends: sometimes once, never more than six. */
export function asksNeeded(r = Math.random()) { const w = [0.2, 0.2, 0.18, 0.16, 0.14, 0.12]; let i = 0; while (i < 5 && r >= w[i]) r -= w[i++]; return i + 1; }
