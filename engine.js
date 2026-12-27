/* Tower Wars battle rules. No drawing and no network, so phones, bots and tests all run the same game.
   Everyone gets the same rounds. Gold comes every 6 seconds. Sending balloons costs gold but raises your income. */
import { TOWERS, STARTERS, bonusFor, stats, misses } from './towers.js';
import { COLS, ROWS, MAPS, PLACES } from './maps.js';
export { TOWERS, STARTERS, bonusFor, stats, misses, COLS, ROWS, MAPS, PLACES };
export const DT = 0.05, PAY = 6, FIRST = 160, HEARTS = 150, WARM = 15, AIMS = ['First', 'Last', 'Close', 'Strong'];
// kids: what bursts out. no: what cannot hurt it. big: blimps cannot be pushed or frozen by normal towers
export const MONSTERS = {
  red: { name: 'Red', hp: 1, spd: 0.8, kids: [] },
  orange: { name: 'Orange', hp: 1, spd: 1.05, kids: ['red'] },
  yellow: { name: 'Yellow', hp: 1, spd: 1.3, kids: ['orange'] },
  green: { name: 'Green', hp: 1, spd: 1.8, kids: ['yellow'] },
  blue: { name: 'Blue', hp: 1, spd: 2.1, kids: ['green'] },
  soot: { name: 'Soot', hp: 1, spd: 1.3, kids: ['blue', 'blue'], no: ['blast'] },
  frost: { name: 'Frost', hp: 1, spd: 1.45, kids: ['blue', 'blue'], no: ['ice'] },
  metal: { name: 'Metal', hp: 1, spd: 0.8, kids: ['soot', 'soot'], no: ['sharp'] },
  stripe: { name: 'Stripe', hp: 1, spd: 1.35, kids: ['soot', 'frost'], no: ['blast', 'ice'] },
  prism: { name: 'Prism', hp: 1, spd: 1.6, kids: ['stripe', 'stripe'] },
  stone: { name: 'Stone', hp: 10, spd: 1.7, kids: ['prism', 'prism'] },
  blimp: { name: 'Blimp', hp: 200, spd: 0.8, kids: ['stone', 'stone', 'stone', 'stone'], big: true },
  warship: { name: 'Warship', hp: 700, spd: 0.4, kids: ['blimp', 'blimp', 'blimp', 'blimp'], big: true },
  colossus: { name: 'Colossus', hp: 4000, spd: 0.24, kids: ['warship', 'warship', 'warship'], big: true },
};
for (const k in MONSTERS) { const m = MONSTERS[k]; m.layers = m.hp + m.kids.reduce((s, c) => s + MONSTERS[c].layers, 0); }
/* what you can send. Most start as a spread out trickle and later turn into a tight bunch:
   how many, unlock round, price, income change, seconds to send */
const F = (n, from, cost, eco, dur) => ({ n, from, cost, eco, dur });
export const SENDS = [
  ['red', F(8, 1, 25, 1, 0.8)], ['orange', F(6, 1, 25, 1, 2), F(6, 4, 42, 1.7, 0.6)], ['yellow', F(5, 6, 60, 2.4, 0.4)], ['green', F(5, 8, 75, 3, 0.3)], ['blue', F(3, 4, 42, 1.7, 1.5), F(3, 10, 90, 3.6, 0.15)],
  ['soot', F(3, 6, 60, 2.4, 1.8), F(3, 12, 150, 6, 0.3)], ['frost', F(4, 8, 90, 3, 2), F(3, 11, 125, 5, 0.3)], ['metal', F(2, 10, 90, 3.6, 2.7), F(4, 15, 200, 6, 0.8)], ['stripe', F(3, 11, 125, 5, 1.62), F(3, 13, 220, 6, 0.3)], ['prism', F(1, 12, 150, 6, 1), F(3, 13, 550, 3, 0.36)],
  ['stone', F(1, 15, 300, 0, 1), F(1, 18, 450, -5, 0.2)], ['blimp', F(1, 18, 1500, -24, 5), F(1, 20, 1500, -56, 0.5)], ['warship', F(1, 20, 2500, -100, 4), F(1, 22, 2500, -140, 0.6)], ['colossus', F(1, 22, 9000, -400, 6), F(1, 24, 10000, -450, 1)],
].map(([k, ...forms]) => ({ k, forms, from: forms[0].from }));
export const formOf = (s, wave) => { let f = s.forms[0]; for (const q of s.forms) if (Math.max(1, wave) >= q.from) f = q; return f; };
export const MODS = { r: { name: 'Regrow', from: 8, x: 1.8 }, c: { name: 'Camo', from: 12, x: 2.2 } };
// the shared rounds: kind, how many, plus c for camo and r for regrow
const R = s => s.split(' ').map(q => { const [k, n, m = ''] = q.split(':'); return [k, +n, m]; });
const ROUNDS = ['', 'red:20', 'red:14 orange:12', 'red:12 orange:24', 'red:24 orange:18', 'yellow:12 red:8 orange:26', 'orange:22 yellow:16 red:5', 'red:26 yellow:20 orange:8 green:6', 'yellow:20 green:8 blue:4', 'yellow:80', 'soot:6', 'frost:8', 'green:31:r', 'blue:23 stripe:4', 'metal:4', 'metal:9', 'soot:25 frost:28 metal:8', 'green:140 stripe:5', 'blue:81',
  'blue:42:r frost:17 metal:14 stripe:10 prism:4', 'prism:10 stone:4', 'prism:6:r prism:6:c', 'stripe:50', 'blimp:1', 'blue:120:r prism:50', 'red:20 metal:8 stone:20 blimp:2', 'prism:25 stone:10 blimp:2', 'stone:35 blimp:2', 'prism:40:r blimp:1', 'stone:29 blimp:5', 'warship:1', 'blue:200:c prism:15:cr blimp:6', 'blimp:9', 'blimp:12', 'blimp:4 warship:1',
  'prism:120:c blimp:4', 'stone:38:r warship:2', 'stone:120 warship:1', 'stone:60:r', 'prism:100 stone:75 warship:1', 'blimp:31', 'prism:150:cr warship:10', 'blimp:50 warship:10', 'colossus:1'].map(s => s ? R(s) : []);
export function roundOf(n) { if (n < ROUNDS.length) return ROUNDS[n]; const x = n - 43; return [['warship', 6 + x * 3, ''], ['stone', 30 + x * 6, 'c'], ['colossus', x, '']]; }
/* rounds are as long as what is in them: the next one starts 8 seconds after the last balloon has come out */
const lasts = n => { if (n < EARLY.length - 1) return EARLY[n + 1] - EARLY[n] - 4; const c = roundOf(n).reduce((s, q) => s + q[1], 0); return Math.min(22, 5 + c * 0.22); };
const EARLY = [0, 8, 25, 44, 58, 76, 92, 118, 146], START = EARLY.map(s => Math.round(s / DT));
export const startOf = n => { while (START.length <= n) { const k = START.length - 1; START.push(START[k] + Math.round((lasts(k) + 8) / DT)); } return START[n]; };
export const waveAt = tick => { let n = 0; while (startOf(n + 1) <= tick) n++; return n; };
// everything gets tougher late so battles always end
export const tough = n => n <= 30 ? 1 : 1 + (n - 30) * 0.4;
export const NEWS = { 4: 'Blue and Orange bunches unlocked', 8: 'Green, Frost and Regrow attacks unlocked!', 10: 'Metal attacks unlocked! Spears bounce off', 12: 'Prism and Camo attacks unlocked!', 13: 'Rush round! Stripe and Prism bunches', 15: 'Stone unlocked! Try Regrow Metal too', 18: 'Blimps unlocked! Get the Argo ready', 20: 'Warships unlocked! Keep gold ready', 22: 'Colossus unlocked. Good luck!', 23: 'First Blimp round! Hit it with everything' };
const ORDER = {};

const round05 = v => Math.round(v * 20) / 20, coverMemo = {};
export class Board {
  constructor(seed, loadout) {
    this.mapId = seed % MAPS.length; const m = MAPS[this.mapId]; this.line = m.line; this.len = m.len; this.gap = m.step; this.end = m.line[m.line.length - 1]; this.kit = loadout && loadout.length ? loadout : STARTERS;
    this.tick = 0; this.lives = HEARTS; this.gold = 650; this.eco = 250; this.wave = 0; this.towers = []; this.mons = []; this.queue = []; this.mines = []; this.movers = []; this.evs = []; this.fx = [];
    this.uid = 1; this.dead = false; this.kills = 0; this.sendAt = 0; this.sent = 0; this.trade = 1; this.purse = 1; this.boosts = 3; this.boostT = 0; this.rushes = 3; this.rushT = 0; this.cash = 3; this.cashT = 0; this.smokeT = 0; this.iceT = 0; this.lane = []; this.touchT = 0; this.touchN = 0; this.ghost = false;
  }
  get t() { return this.tick * DT; }
  pos(d) { const L = this.line, f = Math.max(0, d) / this.gap, i = Math.min(L.length - 2, Math.floor(f)), k = Math.min(1, f - i), a = L[i], b = L[i + 1]; return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k }; }
  /* building: a tower can go anywhere that is not road, castle or another tower. c and r are its corner, the middle is +0.5 */
  // attacks open by round, one sooner with Eris
  get reach() { return Math.max(1, this.wave) + (this.early ? 1 : 0); }
  deal(c, r) { let v = 1; for (const w of this.towers) if (w.k === 'banner') { const S = stats(w); if (S.deal && Math.hypot(w.c - c, w.r - r) <= S.range) v = Math.min(v, S.deal); } return v; }
  cost(k, c, r) { const x = c === undefined ? 1 : this.deal(c, r); return Math.round(TOWERS[k].cost * x / 5) * 5; }
  // the next step on a path, or why you cannot buy it
  step1(w, p) { const n = w[p] || 0, o = w[p === 'A' ? 'B' : 'A'] || 0; if (n >= 4) return { max: true }; const [name, text, cost] = TOWERS[w.k][p][n]; return { n: n + 1, name, text, cost: Math.round(cost * this.deal(w.c, w.r) / 5) * 5, lock: n >= 2 && o > 2 }; }
  worth(w) { let v = TOWERS[w.k].cost; for (const p of 'AB') for (let i = 0; i < (w[p] || 0); i++) v += TOWERS[w.k][p][i][2]; return v; }
  sellFor(w) { return Math.round(this.worth(w) * 0.8 / 5) * 5; }
  range(w) { return stats(w).range * (w.lens || 1); }
  at(c, r, reach = 0.5) { let b = null, z = reach; for (const w of this.towers) { const e = Math.hypot(w.c - c, w.r - r); if (e < z) { z = e; b = w; } } return b; }
  offRoad(c, r) { return Board.offRoad(this.mapId, c, r); }
  static offRoad(id, c, r) { let z = 9; for (const [x, y] of MAPS[id].line) z = Math.min(z, (x - c - 0.5) ** 2 + (y - r - 0.5) ** 2); return Math.sqrt(z); }
  // why a tower cannot go here, or nothing if it can
  wet(c, r, pad) { return MAPS[this.mapId].ponds.some(([x, y, a, b]) => ((c + 0.5 - x) / (a + pad)) ** 2 + ((r + 0.5 - y) / (b + pad)) ** 2 < 1); }
  blocked(c, r, k) { if (c < -0.08 || r < -0.08 || c > COLS - 1.02 || r > ROWS - 0.95) return 'Keep it inside the walls'; if (this.at(c, r, 0.8)) return 'Too close to another hero'; if (Math.hypot(this.end[0] - c - 0.5, this.end[1] - r - 0.5) < 0.95) return 'Too close to the temple'; if (k && TOWERS[k].extra.water) return this.wet(c, r, -0.27) ? '' : TOWERS[k].name + ' can only go on the water'; if (this.wet(c, r, 0.27)) return 'Only Argo and Poseidon go on water'; return this.offRoad(c, r) < 0.74 ? 'You can\u2019t build on the road' : ''; }
  free(c, r, k) { return !this.blocked(c, r, k); }
  spots(k) {
    const R = Math.min(3, TOWERS[k].range), sea = TOWERS[k].extra.water, id = this.mapId + '_' + R + (sea ? 'w' : ''), gap = sea ? 0.25 : 0.5; let L = coverMemo[id];
    if (!L) { L = coverMemo[id] = []; const e = MAPS[this.mapId].line; for (let c = 0; c <= COLS - 1; c += gap) for (let r = 0; r <= ROWS - 1; r += gap) { if (Board.offRoad(this.mapId, c, r) < 0.74) continue; let n = 0; for (let i = 0; i < e.length; i += 3) if ((e[i][0] - c - 0.5) ** 2 + (e[i][1] - r - 0.5) ** 2 <= R * R) n++; L.push([n, c, r]); } }
    const far = TOWERS[k].range > 9 || k === 'goldie'; return L.filter(q => this.free(q[1], q[2], k)).map(([n, c, r]) => [k === 'banner' ? 4 * this.towers.filter(w => Math.hypot(w.c - c, w.r - r) <= R).length - n * 0.1 : far ? -n : n, c, r]).sort((x, y) => y[0] - x[0]);
  }
  build(k, c, r) {
    c = round05(c); r = round05(r); const p = this.cost(k, c, r); if (this.dead || !this.free(c, r, k) || this.gold < p) return false; this.gold -= p; this.put(k, c, r); return true;
  }
  put(k, c, r, A = 0, B = 0) { let q = this.line[0], z = 99; for (const o of this.line) { const e = Math.hypot(o[0] - c - 0.5, o[1] - r - 0.5); if (e < z) { z = e; q = o; } } const w = { id: this.uid++, k, c, r, A, B, cds: [], p: 0, u: 0, pw: 0, a: Math.atan2(q[1] - r - 0.5, q[0] - c - 0.5) }; this.towers.push(w); this.aura(); return w; }
  upgrade(w, p) { const s = this.step1(w, p); if (this.dead || s.max || s.lock || this.gold < s.cost) return false; this.gold -= s.cost; w[p] = s.n; w.cds = []; const S = stats(w); if (S.xb && !this.xb) { this.xb = 1; this.boosts++; } if (S.xr && !this.xr) { this.xr = 1; this.rushes++; } this.aura(); return true; }
  sell(w) { const i = this.towers.indexOf(w); if (this.dead || i < 0) return false; this.gold += this.sellFor(w); this.towers.splice(i, 1); this.aura(); return true; }
  aura() {
    this.trade = 1; this.shards = false; this.early = false;
    for (const w of this.towers) { const S = stats(w); if (S.shards) this.shards = true; if (S.trade) this.trade = S.trade; if (S.early) this.early = true; w.more = 0; w.fast = 1; w.hard = 0; w.sight = false; w.melt = false; w.lens = 1;
      if (w.k !== 'banner') for (const d of this.towers) if (d.k === 'banner') { const q = stats(d); if (Math.hypot(w.c - d.c, w.r - d.r) <= q.range) { w.fast = Math.max(w.fast, q.fast); w.hard = Math.max(w.hard, q.hardUp || 0); w.lens = Math.max(w.lens, q.lens || 1); w.more = Math.max(w.more, q.more || 0); w.sight = w.sight || !!q.sight; w.melt = w.melt || !!q.melt; } } }
  }
  // farms make a fixed amount every round, handed out in equal parts with each payday
  beats() { const n = Math.max(1, this.wave); return (startOf(n + 1) - startOf(n)) * DT / PAY; }
  income() { return Math.max(0, Math.round(this.eco + this.towers.reduce((s, w) => s + (stats(w).pay || 0), 0) / this.beats())); }
  /* attacking */
  unlocked() { return SENDS.filter(s => this.reach >= s.from); }
  form(s) { return formOf(s, this.reach); }
  price(s, mod = '') { let c = this.form(s).cost; for (const m of mod) c *= MODS[m].x; return Math.round(c); }
  gain(s) { const v = this.form(s).eco; return v > 0 ? Math.round(v * this.trade * 10) / 10 : v; }
  modOk(m) { return this.wave >= MODS[m].from; }
  send(s, to, mod = '') {
    if (MONSTERS[s.k].big) mod = ''; const p = this.price(s, mod); if (this.dead || this.reach < s.from || this.gold < p || [...mod].some(m => !this.modOk(m))) return 'no';
    const f = this.form(s); this.lane = this.lane.filter(q => q > this.t); if (this.lane.length >= 5) return 'wait'; this.gold -= p; this.eco = Math.max(0, this.eco + this.gain(s)); this.sent++; this.sendAt = Math.max(this.sendAt, this.t) + f.dur + 0.1; this.lane.push(this.sendAt); if (this.rushT > this.t) mod += 'f';
    this.evs.push({ to, k: s.k + (mod ? '_' + mod : ''), n: f.n }); return '';
  }
  recv(kind, src, n) { if (this.dead) return; const [k, mod = ''] = kind.split('_'); if (!Object.hasOwn(MONSTERS, k)) return; let at = this.t; for (const q of this.queue) if (q.src === src) at = Math.max(at, q.at); const f = formOf(SENDS.find(s => s.k === k), this.wave), gap = Math.max(0.05, f.dur / f.n); for (let i = 0; i < Math.min(n, 12); i++) this.queue.push({ k, mod, src, at: at + (i + 1) * gap }); }
  next() { const w = this.wave + 1, at = startOf(w); return { w, s: Math.max(0, Math.ceil((at - this.tick) * DT)), k: roundOf(w) }; }
  /* powers: your two boosts, and the super power of a fully upgraded tower */
  warm() { return Math.max(0, WARM - this.t); } // powers charge up at the start
  boost() { if (this.dead || this.warm() || this.boosts < 1 || this.boostT > this.t) return false; this.boosts--; this.boostT = this.t + 12; this.fx.push({ k: 'boost', t: this.t }); return true; }
  tribute() { if (this.dead || this.warm() || this.cash < 1 || this.cashT > this.t) return false; this.cash--; this.cashT = this.t + 12; return true; }
  rush() { if (this.dead || this.warm() || this.rushes < 1 || this.rushT > this.t) return false; this.rushes--; this.rushT = this.t + 12; return true; }
  powers() { const m = new Map(); for (const w of this.towers) { const P = stats(w).power; if (!P) continue; const left = Math.max(0, w.pw - this.t), o = m.get(P.id); if (!o) m.set(P.id, { ...P, w, left, ready: left ? 0 : 1 }); else { if (!left) o.ready++; if (left < o.left) { o.left = left; o.w = w; } } } return [...m.values()]; }
  use(w) {
    const P = stats(w).power, t = this.t; if (!P || this.dead || w.pw > t) return false; if (!this.ghost && !this.mons.length && NEEDS.has(P.id)) return 'empty'; w.pw = t + P.cool; w.u++; const x = w.c + 0.5, y = w.r + 0.5, all = [...this.mons], hitAll = (list, S) => { for (const m of list) this.hit(m, gunLike(S), { ...w, hard: 0, melt: false, own: w }); this.mons = this.mons.filter(m => !m.gone); }, near = R => all.filter(m => (m.p.x - x) ** 2 + (m.p.y - y) ** 2 <= R * R);
    this.fx.push({ k: 'power', id: P.id, x, y, t }); if (P.dur) w.on = t + P.dur;
    if (P.id === 'hero') for (const q of this.towers.filter(q => q.k === 'popper').sort((a, b) => Math.hypot(a.c - w.c, a.r - w.r) - Math.hypot(b.c - w.c, b.r - w.r)).slice(0, 10)) q.hero = t + P.dur;
    if (P.id === 'call') for (const q of this.towers) if (Math.hypot(q.c - w.c, q.r - w.r) <= this.range(w)) q.call = t + P.dur;
    if (P.id === 'gold' && !this.ghost) { this.gold += 1500; this.fx.push({ k: 'pay', n: 1500, t }); }
    if (P.id === 'iceage') { this.iceT = t + 4; for (const m of all) if (!MONSTERS[m.k].big) { m.cold = t + 4; m.slow = 0; } else { m.gooT = t + 4; m.gooS = 0.4; } }
    if (P.id === 'flood') hitAll(all, { kind: 'any', dmg: 1, slow: 0.4, slowT: 10, soft: true, tox: 1 });
    if (P.id === 'smoke') this.smokeT = t + P.dur;
    if (P.id === 'bird') this.movers.push({ id: this.uid++, k: 'bird', a: 0, end: t + P.dur, w, x, y, off: this.movers.filter(q => q.k === 'bird').length });
    if (P.id === 'nuke') hitAll(all, { kind: 'any', dmg: 1000 });
    if (P.id === 'doom') hitAll(near(3), { kind: 'any', dmg: 1000 });
    if (P.id === 'gale') for (const m of near(3.6)) if (m.k !== 'colossus') m.stunT = t + 8;
    if (P.id === 'over') { const q = this.towers.filter(q => q !== w && stats(q).W.length).sort((a, b) => this.worth(b) - this.worth(a))[0] || w; q.over = t + P.dur; }
    if (P.id === 'aid' && !this.ghost) { this.gold += 1000; this.lives = Math.min(HEARTS, this.lives + 15); this.fx.push({ k: 'pay', n: 1000, t }); }
    if (P.id === 'back') this.toss(w, 9);
    if (P.id === 'missile') { const b = all.sort((a, b) => MONSTERS[b.k].layers - MONSTERS[a.k].layers || b.d - a.d)[0]; if (b) { this.fx.push({ k: 'missile', x, y, tx: b.p.x, ty: b.p.y, t }); hitAll([b], { kind: 'any', dmg: 1200 }); } }
    if (P.id === 'wrath' || P.id === 'rockets') { const n = P.id === 'wrath' ? 25 : 40; w.burst = { n, look: P.id === 'wrath' ? 'skybolt' : 'rocket', at: t, dmg: P.id === 'wrath' ? 25 : 8 }; }
    // the Kraken pulls the biggest blimp under, with everything inside. A Colossus only loses a big bite
    if (P.id === 'kraken') { const m = all.filter(m => MONSTERS[m.k].big).sort((a, b) => MONSTERS[b.k].layers - MONSTERS[a.k].layers || b.d - a.d)[0] || all.sort((a, b) => MONSTERS[b.k].layers - MONSTERS[a.k].layers)[0]; if (m) { this.fx.push({ k: 'kraken', x: m.p.x, y: m.p.y, t }); if (m.k === 'colossus') hitAll([m], { kind: 'any', dmg: 2500 }); else { m.gone = true; w.p = (w.p || 0) + 1; this.kills++; this.mons = this.mons.filter(m => !m.gone); } } }
    if (P.id === 'tide') { for (const m of all) m.d = Math.max(0, m.d - (MONSTERS[m.k].big ? 1.2 : 4)); hitAll(all, { kind: 'any', dmg: 4, big: 30 }); const m = all.filter(m => !m.gone && MONSTERS[m.k].big).sort((a, b) => MONSTERS[b.k].layers - MONSTERS[a.k].layers)[0]; if (m) hitAll([m], { kind: 'any', dmg: 4000 }); }
    if (P.id === 'touch') { this.touchT = t + P.dur; this.touchN = 0; }
    if (P.id === 'rain') for (let i = 0; i < 26; i++) this.mine(w, stats(w).W[0], 0.8 + Math.random() * (this.len - 1.4));
    return true;
  }
  // Eris throws the biggest balloon in reach back to your rival. Nothing larger than a Warship
  toss(w, far = 0) {
    if (this.foe === undefined && !this.ghost) return false; const x = w.c + 0.5, y = w.r + 0.5, R = far || this.range(w), m = this.mons.filter(m => !m.gone && m.k !== 'colossus' && (m.p.x - x) ** 2 + (m.p.y - y) ** 2 <= R * R).sort((a, b) => MONSTERS[b.k].layers - MONSTERS[a.k].layers || b.d - a.d)[0]; if (!m) return false;
    m.gone = true; this.mons = this.mons.filter(q => q !== m); const big = MONSTERS[m.k].big; this.evs.push({ to: this.foe, k: m.k + (big || !(m.camo || m.regrow) ? '' : '_' + (m.camo ? 'c' : '') + (m.regrow ? 'r' : '')), n: 1 }); this.shot({ k: 'gust', x, y, tx: m.p.x, ty: m.p.y, R: 1, t: this.t }); w.p = (w.p || 0) + 1; return true;
  }
  mine(w, g, d) { if (this.mines.length > 90) this.mines.shift(); const p = this.pos(d); this.mines.push({ id: this.uid++, d, x: p.x, y: p.y, n: g.pierce, max: g.pierce, w, g, end: this.t + 45 }); this.shot({ k: 'mines', x: w.c + 0.5, y: w.r + 0.5, tx: p.x, ty: p.y, t: this.t }); }
  shot(f) { if (this.fx.length < 260) this.fx.push(f); }
  /* balloons */
  add(k, d, camo, regrow, src, top, hurt = 0, w = null, from = null) {
    const M = MONSTERS[k], hp = M.hp > 1 ? M.hp * tough(this.wave) : 1; if (hurt >= hp) { this.pop({ k, d, camo, regrow, src, top, hp: hp - hurt, cold: 0 }, w); return; }
    const m = { id: this.uid++, k, src, hp: hp - hurt, max: hp, d: Math.max(0, d), camo, regrow, top: top || k, grow: this.t + 3, cold: 0, gooT: 0, toxT: 0, stunT: 0, p: this.pos(d) }; if (from) { m.v = from.v; m.side = from.side; } else if (this.smokeT > this.t && !M.big) m.v = 0.5; this.mons.push(m); return m;
  }
  pop(m, w) {
    m.gone = true; const over = -m.hp, M = MONSTERS[m.k], t = this.t, own = w && (w.own || w); this.kills++; if (this.touchT > t && !this.ghost && this.touchN < 1200) { this.gold += 5; this.touchN += 5; } if (own) own.p = (own.p || 0) + 1; const p = m.p || this.pos(m.d); this.shot({ k: 'pop', m: m.k, x: p.x, y: p.y, t });
    const n0 = this.mons.length, kids = this.wave > 30 && !M.big ? M.kids.slice(0, 1) : M.kids; kids.forEach((c, i) => this.add(c, m.d - i * (M.big ? 0.4 : 0.16), m.camo && !M.big, m.regrow, m.src, m.regrow ? m.top : null, MONSTERS[c].big ? 0 : over, w, m));
    if (m.gooT > t) for (const q of this.mons.slice(n0)) if (!MONSTERS[q.k].big) { q.gooT = m.gooT; q.gooS = m.gooS; }
    if (m.cold > t) { for (const q of this.mons.slice(n0)) if (!MONSTERS[q.k].big) { q.cold = m.cold; q.slow = m.slow; } if (this.shards && w && (this.shardN = this.shardTick === this.tick ? this.shardN + 1 : 1) < 14) { this.shardTick = this.tick; let n = 3; for (const q of [...this.mons]) if (n && !q.gone && q.id < this.uid - kids.length && (q.p.x - p.x) ** 2 + (q.p.y - p.y) ** 2 < 0.8) { n--; this.hit(q, SHARD, w); } } }
  }
  hit(m, S, w) {
    if (m.gone) return; const M = MONSTERS[m.k], t = this.t, kind = w.melt ? 'any' : S.kind, blocked = M.no && M.no.includes(kind);
    if (S.strip) m.camo = false; if (S.calm) m.regrow = false; if (S.push && !blocked && (!S.chance || S.chance >= 1 || Math.random() < S.chance)) { if (!M.big) m.d = Math.max(0, m.d - S.push); else if (S.pushBig) m.d = Math.max(0, m.d - S.pushBig); }
    if (blocked) return; if (S.slow !== undefined && !M.big) { if (S.soft || S.look === 'goo') { m.gooS = m.gooT > t ? Math.min(m.gooS, S.slow) : S.slow; m.gooT = Math.max(m.gooT, t + S.slowT); } else { m.cold = Math.max(m.cold, t + S.slowT); m.slow = S.slow; } } if (S.stun && (!M.big || S.stunBig && !(S.stunBig === 1 && m.k === 'colossus'))) m.stunT = t + S.stun * (M.big ? 0.5 : 1); if (S.tox) { m.tox = Math.max(m.toxT > t ? m.tox : 0, S.tox); m.toxT = t + 6; m.by = (w.own || w).id; }
    if (S.lead && m.k === 'metal') { m.hp = 0; return this.pop(m, w); } const dmg = S.dmg ? (S.dmg + (w.hard || 0) + (m.k === 'stone' ? S.hard || 0 : 0)) * (M.big ? S.big || 1 : 1) : 0; if (dmg) { m.hp -= dmg; if (m.hp <= 0) this.pop(m, w); }
  }
  sees(m, S, w) { return !m.camo || S.camo || w.sight; }
  step() {
    this.tick++; if (this.dead) return; const t = this.t;
    if (this.tick % (PAY / DT) === 0) { const p = Math.round(this.income() * this.purse * (this.cashT > t ? 2 : 1)); this.gold += p; this.fx.push({ k: 'pay', n: p, t }); if (!this.ghost) for (const w of this.towers) if (stats(w).heal) this.lives = Math.min(HEARTS, this.lives + stats(w).heal); }
    if (!this.ghost && this.tick % (15 / DT) === 0) for (const w of this.towers) if (stats(w).leech) this.lives = Math.min(HEARTS, this.lives + stats(w).leech);
    if (this.tick === startOf(this.wave + 1)) {
      const w = ++this.wave; if (this.foe !== undefined && !this.ghost) for (const q of this.towers) if (stats(q).mean) this.evs.push({ to: this.foe, k: w > 16 ? 'stone_r' : w > 11 ? 'prism_c' : w > 7 ? 'stripe_r' : 'blue', n: 1 }); for (const q of this.towers) if (stats(q).interest) this.gold += Math.min(900, Math.round(this.gold * stats(q).interest)); this.fx.push({ k: 'round', w, t });
      let at = t; const L = roundOf(w), long = lasts(w) - (L.length - 1) * 1.2; for (const [k, n, mod] of L) { const gap = Math.min(1.5, long / n); for (let i = 0; i < n; i++) this.queue.push({ k, mod, src: -1, at: at + i * gap }); at += 1.2; }
    }
    if (this.queue.length) this.queue = this.queue.filter(q => { if (q.at > t) return true; const m = this.add(q.k, 0, q.mod.includes('c'), q.mod.includes('r'), q.src, q.k); if (m && q.mod.includes('f')) m.v = (m.v || 1) * 1.25; return false; });
    for (const m of this.mons) {
      if (m.gone) continue; const M = MONSTERS[m.k]; if (m.stunT <= t && !(m.ride > t)) m.d += this.speed(m) * DT; m.p = this.pos(m.d);
      if (m.toxT > t) { m.acid = (m.acid || 0) + m.tox * DT; if (M.hp > 1) { m.hp -= m.acid; m.acid = 0; } else if (m.acid >= 1) { m.acid = 0; m.hp -= 1; } if (m.hp <= 0) { const w = this.towers.find(w => w.id === m.by), i = this.mons.length; this.pop(m, w); for (const q of this.mons.slice(i)) if (!MONSTERS[q.k].big) Object.assign(q, { tox: m.tox, toxT: m.toxT, by: m.by }); continue; } }
      if (m.regrow && m.k !== m.top && t > m.grow) { const up = this.parent(m.top, m.k); if (up) { m.k = up; m.hp = m.max = MONSTERS[up].hp; } m.grow = t + 3; }
      if (m.d >= this.len) { m.gone = true; const h = Math.min(HEARTS, Math.ceil(M.layers * (m.hp / m.max))); this.lives = Math.max(this.ghost ? 1 : 0, this.lives - h); this.fx.push({ k: 'ouch', n: h, t }); if (!this.lives) { this.die(); return; } }
    }
    this.mons = this.mons.filter(m => !m.gone);
    for (const w of this.towers) this.fire(w, t);
    this.move(t);
    // spikes on the road
    if (this.mines.length) { for (const q of this.mines) for (const m of this.mons) if (q.n > 0 && !m.gone && Math.abs(m.d - q.d) < 0.2) { const S = q.g, M = MONSTERS[m.k]; if (M.no && M.no.includes(q.w.melt ? 'any' : S.kind)) continue; if (S.splash) { for (const o of [...this.mons]) if (!o.gone && (o.p.x - q.x) ** 2 + (o.p.y - q.y) ** 2 <= S.splash ** 2) this.hit(o, S, q.w); this.shot({ k: 'blast', x: q.x, y: q.y, tx: q.x, ty: q.y, t }); q.n -= 8; } else { this.hit(m, S, q.w); q.n--; } } this.mines = this.mines.filter(q => q.n > 0 && q.end > t && this.towers.includes(q.w)); }
    this.mons = this.mons.filter(m => !m.gone); if (this.fx.length > 220) this.fx.splice(0, this.fx.length - 220); while (this.fx.length && t - this.fx[0].t > 1.5) this.fx.shift();
  }
  die() { this.dead = true; this.lives = 0; this.mons = []; this.queue = []; this.mines = []; this.movers = []; }
  /* every weapon a tower carries has its own clock */
  // Hermes flies to the spot you tapped, or after the first balloon
  fly(w, S) {
    if (w.fx === undefined) { w.fx = w.c + 0.5; w.fy = w.r + 0.5; } if (w.tx === undefined) { let z = 99; for (const [x, y] of this.line) { const e = Math.hypot(x - w.fx, y - w.fy); if (e < z && y > 0.6) { z = e; w.tx = x; w.ty = y; } } }
    let x = w.tx, y = w.ty; if (w.chase && S.chase) { let b = null; for (const m of this.mons) if (!m.gone && this.sees(m, S, w) && (!b || m.d > b.d)) b = m; if (b) { x = b.p.x; y = b.p.y; } } const e = Math.hypot(x - w.fx, y - w.fy), v = S.fly * DT; if (e > v) { w.fx += (x - w.fx) / e * v; w.fy += (y - w.fy) / e * v; } else { w.fx = x; w.fy = y; }
  }
  fire(w, t) {
    const S = stats(w); if (S.fly) this.fly(w, S); const x = S.fly ? w.fx : w.c + 0.5, y = S.fly ? w.fy : w.r + 0.5, call = w.call > t, speed = w.fast * (this.boostT > t ? 1.8 : 1) * (call ? 2 : 1) * (w.over > t ? 1.9 : 1) * (w.on > t && S.power && S.power.id === 'turbo' ? 5 : 1);
    if (w.on > t && S.power && this.tick % 2 === 0) {
      if (S.power.id === 'saws') { const R = this.range(w) * 1.7; let n = 14; for (const m of [...this.mons]) if (n && !m.gone && (m.p.x - x) ** 2 + (m.p.y - y) ** 2 <= R * R) { n--; this.hit(m, SAW, w); } this.shot({ k: 'sawspin', x, y, R, a: t * 9, t }); }
      if (S.power.id === 'barrage' && this.tick % 4 === 0) { const m = this.mons[Math.floor(Math.random() * this.mons.length)], p = m ? m.p : this.pos(Math.random() * this.len); for (const o of [...this.mons]) if (!o.gone && (o.p.x - p.x) ** 2 + (o.p.y - p.y) ** 2 < 0.8) this.hit(o, BARRAGE, w); this.shot({ k: 'blast', x: p.x, y: p.y, tx: p.x, ty: p.y, t }); }
    }
    if (w.burst) { const b = w.burst; if (this.mons.length && b.n > 0 && this.tick % 2 === 0) { b.n--; const m = this.mons.filter(m => !m.gone).sort((p, q) => MONSTERS[q.k].layers - MONSTERS[p.k].layers)[b.n % Math.min(6, this.mons.length)]; if (m) { this.shot({ k: b.look, x, y, tx: m.p.x, ty: m.p.y, t }); for (const o of [...this.mons]) if (!o.gone && (o.p.x - m.p.x) ** 2 + (o.p.y - m.p.y) ** 2 < 0.35) this.hit(o, gunLike({ kind: 'any', dmg: b.dmg }), w); } } if (b.n < 1 || t - b.at > 8) w.burst = null; }
    const guns = w.hero > t ? [...S.W, HERO] : S.W;
    for (let gi = 0; gi < guns.length; gi++) {
      const g = guns[gi]; let cd = (w.cds[gi] ?? 0) - DT * speed; if (cd > 0) { w.cds[gi] = cd; continue; } const R = this.range(w) * (g.reach || 1), far = R > 9;
      if (g.mine) { w.cds[gi] = 1 / g.rate; const pts = []; for (let d = 0.8; d < this.len - 0.3; d += 0.3) { const p = this.pos(d); if ((p.x - x) ** 2 + (p.y - y) ** 2 <= R * R) pts.push(d); } if (pts.length && this.mines.length < 80) this.mine(w, g, pts[Math.floor(Math.random() * pts.length)]); continue; }
      if (g.guard) { w.cds[gi] = 1 / g.rate; for (let n = 0; n < 14; n++) { const a = Math.random() * 6.283, d = 0.7 + Math.random() * (R - 0.6), gx = x + Math.cos(a) * d, gy = y + Math.sin(a) * d; if (gx < 0.3 || gy < 0.4 || gx > COLS - 0.3 || gy > ROWS - 0.4 || this.offRoad(gx - 0.5, gy - 0.5) < 0.55 || this.wet(gx - 0.5, gy - 0.5, 0.1)) continue; this.movers.push({ id: this.uid++, k: 'guard', x: gx, y: gy, a: 0, cd: 0, gr: g.gr, w, end: t + 22 }); break; } continue; }
      if (g.toss) { w.cds[gi] = this.toss(w) ? 1 / g.rate : 0.3; continue; }
      if (g.trap) { if (w.shut > t) { w.cds[gi] = 0.5; continue; } let n = g.pierce; const L = this.mons.filter(m => !m.gone && !MONSTERS[m.k].big && (m.p.x - x) ** 2 + (m.p.y - y) ** 2 <= R * R).slice(0, n); for (const m of L) { m.gone = true; w.full = (w.full || 0) + MONSTERS[m.k].layers; w.p = (w.p || 0) + 1; this.kills++; } if (L.length) { this.shot({ k: 'gust', x, y, tx: L[0].p.x, ty: L[0].p.y, R, t }); this.mons = this.mons.filter(m => !m.gone); } if (w.full >= g.trap) { w.full = 0; w.shut = t + 10; if (!this.ghost) { this.gold += 500; this.fx.push({ k: 'pay', n: 500, t }); } } w.cds[gi] = 1 / g.rate; continue; }
      const can = m => !m.gone && this.sees(m, S, w) && (far || (m.p.x - x) ** 2 + (m.p.y - y) ** 2 <= R * R || S.intel && this.towers.some(q => q.k !== w.k && stats(q).W.length && (m.p.x - q.c - 0.5) ** 2 + (m.p.y - q.r - 0.5) ** 2 <= Math.min(3.5, this.range(q)) ** 2)), kind = w.melt ? 'any' : g.kind, hurts = m => { const no = MONSTERS[m.k].no; return !(no && no.includes(kind)); };
      let loops = 0; while (cd <= 0 && loops++ < 5) {
        const list = this.mons.filter(can); if (!list.length) { cd = 0; break; } cd += 1 / g.rate; if (!gi) w.shot = t; const pierce = (g.pierce + (w.more || 0)) * (call ? 2 : 1);
        if (g.twist) { const m = list.reduce((a, b) => b.d > a.d ? b : a); this.movers.push({ id: this.uid++, k: 'twist', d: m.d + 0.2, end: t + 1.15 + g.twist * 0.25, n: pierce, g, w, s: g.twist, x: m.p.x, y: m.p.y }); this.shot({ k: 'twist', x, y, t }); continue; }
        if (g.all) { let left = pierce; list.sort((a, b) => b.d - a.d); this.shot({ k: g.look, x, y, tx: list[0].p.x, ty: list[0].p.y, R, t }); for (const m of list) { if (left <= 0) break; if (!hurts(m)) continue; left--; this.hit(m, g, w); } continue; }
        const val = m => (hurts(m) ? 1000 : 0) + (w.tg ? w.tg === 1 ? -m.d : w.tg === 2 ? -Math.hypot(m.p.x - x, m.p.y - y) : MONSTERS[m.k].layers * 100 + m.d : g.aim === 'strong' ? MONSTERS[m.k].layers * 100 + m.d : g.aim === 'fresh' ? m.d - (m.gooT > t + 1 ? 500 : 0) : g.aim === 'crowd' ? list.filter(o => (o.p.x - m.p.x) ** 2 + (o.p.y - m.p.y) ** 2 < 0.8).length * 10 + m.d : g.aim === 'random' ? Math.random() * 500 : m.d);
        for (let s = 0; s < g.shots; s++) {
          let b = null, top = -1e9; for (const m of list) if (!m.gone && !(s && m.mark === this.tick)) { const v = val(m); if (v > top) { top = v; b = m; } } if (!b) { b = list.find(m => !m.gone); if (!b) break; }
          const a = Math.atan2(b.p.y - y, b.p.x - x); if (!gi || S.W.length < 2) w.a = a; const f = { k: g.look, x, y, tx: b.p.x, ty: b.p.y, t, R, s: g.splash, id: w.id }; let hits = [b];
          if (g.line) { const ca = Math.cos(a), sa = Math.sin(a), l = Math.min(R, 9); f.tx = x + ca * l; f.ty = y + sa * l; hits = list.filter(m => { const dx = m.p.x - x, dy = m.p.y - y, u = dx * ca + dy * sa; return u > 0 && Math.abs(dy * ca - dx * sa) < 0.36; }).sort((p, q) => q.d - p.d).slice(0, pierce); }
          else if (pierce > 1) { const rad = g.splash || 0.6; hits = [b, ...this.mons.filter(m => m !== b && !m.gone && this.sees(m, S, w) && hurts(m) && (m.p.x - b.p.x) ** 2 + (m.p.y - b.p.y) ** 2 <= rad * rad).slice(0, pierce - 1)]; }
          if (g.chain) f.also = hits.slice(1, 7).map(m => [m.p.x, m.p.y]); this.shot(f); for (const m of hits) { m.mark = this.tick; this.hit(m, g, w); }
          if (g.frag) { let n = g.frag; const S2 = g.fragAny ? FRAG2 : FRAG; for (const m of [...this.mons]) if (n && !m.gone && this.sees(m, S, w) && (m.p.x - b.p.x) ** 2 + (m.p.y - b.p.y) ** 2 < 1.7) { n--; this.hit(m, S2, w); } this.shot({ k: g.fragAny ? 'bomblets' : 'frags', x: b.p.x, y: b.p.y, t }); }
        }
      }
      w.cds[gi] = cd;
    }
  }
  /* things that travel on their own: tornadoes run back up the track, the fire bird circles */
  move(t) {
    for (const q of this.movers) {
      if (q.k === 'twist') { q.d = Math.max(0, q.d - 3.4 * DT); const p = this.pos(q.d); q.x = p.x; q.y = p.y; for (const m of this.mons) { if (m.gone || MONSTERS[m.k].big) continue; if (m.tw === q.id) { m.d = Math.max(0, Math.min(m.d, q.d + (m.id % 5) * 0.07)); m.ride = t + 0.1; } else if (q.n > 0 && Math.abs(m.d - q.d) < 0.42 * q.s) { q.n--; m.tw = q.id; if (q.g.dmg) this.hit(m, gunLike({ kind: 'any', dmg: q.g.dmg }), q.w); } } }
      else if (q.k === 'guard') { q.cd -= DT; if (q.cd <= 0) { let b = null; for (const m of this.mons) if (!m.gone && this.sees(m, stats(q.w), q.w) && (m.p.x - q.x) ** 2 + (m.p.y - q.y) ** 2 < 2.6 && (!b || m.d > b.d)) b = m; if (b) { q.cd = 1 / q.gr; q.a = Math.atan2(b.p.y - q.y, b.p.x - q.x); this.shot({ k: 'dart', x: q.x, y: q.y, tx: b.p.x, ty: b.p.y, t }); this.hit(b, GUARD, q.w); } } }
      else { // the fire bird hunts: it flies to the balloon closest to your castle and burns everything around it
        const L = this.mons.filter(m => !m.gone).sort((a, b) => b.d - a.d), b = L[Math.min(L.length - 1, q.off * 6)], tx = b ? b.p.x : COLS / 2 + Math.cos(t * 1.9 + q.off * 3) * 2, ty = (b ? b.p.y : ROWS / 2 + Math.sin(t * 1.9 + q.off * 3) * 2.4) + (b ? 0.9 : 0), e = Math.hypot(tx - q.x, ty - q.y), v = Math.min(e, 5.5 * DT); if (e > 0.02) { q.x += (tx - q.x) / e * v; q.y += (ty - q.y) / e * v; q.x = Math.max(0.8, Math.min(COLS - 0.8, q.x)); if (e > 0.2) q.a = Math.atan2(ty - q.y, tx - q.x); else if (b) q.a = Math.atan2(b.p.y - q.y, b.p.x - q.x); }
        if (this.tick % 2 === 0) { const m = L.find(m => !m.gone && (m.p.x - q.x) ** 2 + (m.p.y - q.y) ** 2 < 6); if (m) { this.shot({ k: 'flame', x: q.x, y: q.y, tx: m.p.x, ty: m.p.y, t, high: 1, id: q.id }); let n = 8; for (const o of [...this.mons]) if (n && !o.gone && (o.p.x - m.p.x) ** 2 + (o.p.y - m.p.y) ** 2 < 0.5) { n--; this.hit(o, BIRD, q.w); } } } }
    }
    if (this.movers.length) this.movers = this.movers.filter(q => q.end > t && this.towers.includes(q.w));
  }
  speed(m) { const M = MONSTERS[m.k]; return M.spd * (m.v || 1) * Math.min(m.cold > this.t ? m.slow : 1, m.gooT > this.t ? m.gooS : 1) * (this.wave > 30 ? 1 + (this.wave - 30) * 0.2 : 1); }
  parent(top, k) { const id = top + k; if (id in ORDER) return ORDER[id]; let c = top, up = null; while (c && c !== k) { up = c; c = MONSTERS[c].kids[0]; } return ORDER[id] = c === k ? up : null; }
  snap() { return { l: this.lives, g: Math.floor(this.gold), i: Math.round(this.eco), k: this.kills, b: this.boosts, w: this.towers.map(w => [w.k, w.c, w.r, w.A, w.B, w.u, w.id, ...(w.tx === undefined ? [] : [Math.round(w.tx * 10) / 10, Math.round(w.ty * 10) / 10, w.chase ? 1 : 0])]) }; }
  save() { const o = {}; for (const k of ['tick', 'lives', 'gold', 'eco', 'wave', 'mons', 'queue', 'uid', 'dead', 'kills', 'sendAt', 'sent', 'evs', 'boosts', 'boostT', 'rushes', 'rushT', 'cash', 'cashT', 'kit', 'xb', 'xr', 'smokeT', 'touchT', 'touchN']) o[k] = this[k]; o.towers = this.towers.map(w => ({ ...w, burst: null })); for (const k of ['mines', 'movers']) o[k] = this[k].map(q => ({ ...q, w: (q.w.own || q.w).id })); return o; }
  load(o) { Object.assign(this, o); this.lane = []; for (const w of this.towers) w.cds = []; for (const k of ['mines', 'movers']) this[k] = (o[k] || []).map(q => ({ ...q, w: this.towers.find(w => w.id === q.w) })).filter(q => q.w); this.aura(); return this; }
  fromSnap(s, tick) { this.tick = tick; this.wave = waveAt(tick); if (s) this.mirror(s, true); return this; }
  /* copy what another phone says about its side: hearts, gold and towers are exactly theirs */
  mirror(s, first) {
    Object.assign(this, { lives: s.l, gold: s.g, eco: s.i }); if (first) this.kills = s.k || 0; const keep = new Set();
    for (let [k, c, r, A, B, u, id, tx, ty, ch] of s.w || []) { if (!Object.hasOwn(TOWERS, k)) continue; A = Math.max(0, Math.min(4, A | 0)); B = Math.max(0, Math.min(4, B | 0)); u = u | 0; let w = this.towers.find(w => w.rid === id && w.k === k); if (!w) { w = this.put(k, +c || 0, +r || 0, A, B); w.rid = id; w.u = first ? u : 0; } else if (w.A !== A || w.B !== B) { w.A = A; w.B = B; w.cds = []; } if (tx !== undefined) { w.tx = +tx || 0; w.ty = +ty || 0; w.chase = !!ch; } if (u > w.u) { w.pw = 0; this.use(w); w.u = u; } keep.add(w); }
    if (this.towers.some(w => !keep.has(w))) this.towers = this.towers.filter(w => keep.has(w)); if (s.b < this.boosts) { if (!first) this.boostT = this.t + 12; this.boosts = s.b; } this.aura(); if (!this.lives) this.die(); return this;
  }
}
const NEEDS = new Set(['kraken', 'tide', 'touch', 'missile', 'nuke', 'doom', 'wrath', 'rockets', 'gale', 'flood', 'iceage']);
const gunLike = o => ({ big: 1, ...o }), SHARD = gunLike({ kind: 'any', dmg: 1 }), FRAG = gunLike({ kind: 'sharp', dmg: 1 }), FRAG2 = gunLike({ kind: 'any', dmg: 1 }), SAW = gunLike({ kind: 'any', dmg: 2, big: 4 }), BARRAGE = gunLike({ kind: 'any', dmg: 8, stun: 0.6, big: 3 }), BIRD = gunLike({ kind: 'any', dmg: 4, big: 3 });
const GUARD = gunLike({ kind: 'sharp', dmg: 1 });
const HERO = { look: 'fist', kind: 'any', dmg: 1, rate: 10, pierce: 2, shots: 1, big: 1, reach: 1.3 };

/* Bots: grow income early, keep enough defense for what is coming, answer camo and metal, then attack. */
export const KITS = [['popper', 'boomer', 'shadow', 'goldie'], ['blade', 'mage', 'goldie', 'zapper'], ['tack', 'mage', 'shadow', 'boomer'], ['popper', 'mage', 'titan', 'goldie'], ['argo', 'shadow', 'boomer', 'goldie']];
const strength = g => { const crowd = g.mine ? Math.min(g.pierce, 12) ** 0.7 : Math.min(g.pierce, 10) ** 0.75; return ((g.dmg || 0) + (g.tox || 0) * 1.5 + (g.slow !== undefined ? 0.35 : 0) + (g.push || g.twist ? 0.4 : 0) + (g.frag ? 0.4 : 0)) * g.rate * crowd * g.shots * (g.big > 1 ? 1.5 : 1); };
const power = w => { const S = stats(w); return S.W.reduce((s, g) => s + strength(g) * Math.min(1.25, S.range * (g.reach || 1) / 2), 0) * (S.power ? 1.35 : 1); };
const breaks = S => S.W.some(g => (g.dmg || g.tox) && (g.kind === 'any' || g.kind === 'blast'));
const need = n => 1.1 + n * 0.7 + n * n * 0.24 + (n > 15 ? (n - 15) ** 2 * 2.2 : 0);
const t0 = b => (b.tick - startOf(b.wave)) * DT; // seconds into this round
export class Bot {
  constructor(board, skill = 1) { this.b = board; this.next = 2; this.skill = skill; board.kit = KITS[Math.floor(Math.random() * KITS.length)]; this.plan = []; this.nerve = 0.55; this.cool = 0; this.seen = {}; this.quiet = 2 + Math.random() * 4; }
  /* a rush is a layered list: slow balloons first, fast ones right behind so everything lands together */
  rushList(n, gold) {
    const b = this.b, S = k => SENDS.find(s => s.k === k), out = []; let left = gold; const put = (k, mod, times) => { const s = S(k); if (n < s.from || [...mod].some(m => !b.modOk(m))) return; for (let i = 0; i < times; i++) { const p = b.price(s, mod); if (p > left) return; left -= p; out.push([s, mod]); } };
    if (n >= 22) put('colossus', '', 2); if (n >= 20) put('warship', '', 3); if (n >= 18) put('blimp', '', 3); if (n >= 15) { put('metal', 'r', 3); put('stone', '', 2); } if (n >= 13) { put('stripe', 'r', 3); put('prism', 'r', 2); } if (n >= 10) put('blue', '', 2); else put('green', '', 4); return out;
  }
  // three kinds of attack: tease out a boost, strike hard once it is used up, or go all in on a weak rival
  scheme(foes, see) {
    const b = this.b, n = b.wave, t = b.t; if (!see || this.skill < 0.7 || n < 8 || t < this.cool) return; let to = null, why = 0;
    for (const s of foes) { const f = see(s); if (!f || f.dead) continue; const was = this.seen[s]; this.seen[s] = { boosts: f.boosts, end: was && f.boosts < was.boosts ? t + 12 : was ? was.end : 0 }; const q = this.seen[s], open = q.end && t > q.end && t < q.end + 14, weak = f.towers.reduce((v, w) => v + power(w) * w.fast, 0) < need(n) * 0.8 || f.lives < 60, v = f.boostT > t ? 0 : open ? 3 : f.boosts < 1 ? 2 : weak ? 2 : [13, 15, 18, 20, 22].includes(n) ? 1 : 0; if (v > why) { why = v; to = s; } }
    if (!why) return; const cash = b.gold * (why > 1 ? 0.95 : 0.8), L = this.rushList(n, cash), cost = L.reduce((v, [s, m]) => v + b.price(s, m), 0); if (cost < 200 + n * n * 3) return;
    this.plan = L; this.to = to; this.cool = t + 22 / this.skill; if (why > 1 || n >= 18) b.rush();
  }
  think(foes, see) {
    const b = this.b; if (b.dead) return; b.foe = foes[0]; if (this.plan.length && b.lane.filter(q => q > b.t).length < 5) { const [s, m] = this.plan[0]; if (foes.includes(this.to)) { const r = b.send(s, this.to, m); if (r !== 'wait') this.plan.shift(); } else this.plan = []; }
    if (b.t < this.next) return; if (b.cash && b.wave > 7 && b.t % 6 > 4 && Math.random() < 0.06 * this.skill) b.tribute(); this.next = b.t + (0.5 + Math.random() * 0.7) / Math.max(0.35, this.skill); const n = b.wave + 1, T = b.towers, sum = f => T.reduce((s, w) => s + (f(w) ? power(w) * w.fast : 0), 0), have = sum(() => 1);
    // looks at what is really on its road, and wants a fair share of power that can see camo and break metal
    let road = 0, cam = 0, met = 0; for (const l of [b.mons, b.queue]) for (const m of l) { const x = MONSTERS[m.k].layers; road += x; if (m.camo || m.mod && m.mod.includes('c')) cam += x; if (m.k === 'metal') met += x; }
    const want = Math.max(need(n + 1) * (0.75 + this.skill * 0.35) * (this.skill > 0.7 ? this.nerve : 1), road * 0.12 * this.skill), share = Math.min(0.5, (n - 8) * 0.12) * Math.min(1, this.skill), camo = sum(w => stats(w).camo || w.sight) >= Math.max(1, have * share, cam * 0.12 * this.skill), metal = sum(w => w.melt || breaks(stats(w))) >= Math.max(1, have * share, met * 0.12 * this.skill), hurt = b.lives < (this.low ?? b.lives); this.low = b.lives; if (hurt) this.nerve = Math.min(1.1, this.nerve + 0.12); else if (this.nerve > 0.6 && Math.random() < 0.02) this.nerve -= 0.05;
    // super powers and the tower boost come out when the road gets busy
    if (road > 60 || b.mons.some(m => MONSTERS[m.k].big)) { for (const p of b.powers()) if (p.ready && (p.id !== 'gold')) b.use(p.w); if (hurt && road > 80 && Math.random() < this.skill * 0.5) b.boost(); } for (const p of b.powers()) if (p.id === 'gold' && p.ready) b.use(p.w);
    // in real trouble with no gold: sell a Midas and spend it on defense
    if (this.skill > 0.7 && hurt && b.gold < 900 && (road > 150 || b.lives < 70)) { const w = T.filter(w => w.k === 'goldie').sort((p, q) => b.worth(p) - b.worth(q))[0]; if (w) { b.sell(w); this.sold = b.t; } }
    // when the road is calm it looks for a chance to strike, and saves up just before the big rush rounds
    const calm = !hurt && road < 60 + n * 8 && have > want * 0.7; if (foes.length && calm) { this.scheme(foes, see); if (this.plan.length) return; if (see && this.skill > 0.7 && [12, 13, 15, 18, 20].includes(b.wave) && b.gold < 2600 && t0(b) > this.quiet) return; }
    if (have < want || hurt || n >= 8 && !camo || n >= 9 && !metal) { this.defend(n, camo, metal); if (have < want * 0.85 || hurt || cam && !camo) return; }
    const bank = b.kit.includes('goldie') && T.filter(w => w.k === 'goldie'); if (bank && b.t > (this.sold || 0) + 25 && n > 2 && n < 15 && bank.length < 2 + this.skill && b.gold >= 1000) { const s = b.spots('goldie')[0]; if (s) return void b.build('goldie', s[1], s[2]); } if (bank && this.skill > 0.7 && !hurt && n > 3 && n < 11 && bank.length < 2 && b.t > (this.sold || 0) + 25 && Math.random() < 0.85) return; if (bank && bank.length && !hurt && n < 19 && this.skill > 0.7) { const u = bank.map(w => [w, b.step1(w, 'A')]).filter(q => !q[1].max && !q[1].lock).sort((p, q) => p[1].cost - q[1].cost)[0]; if (u && u[1].cost < 3000) { if (b.gold >= u[1].cost) return void b.upgrade(u[0], 'A'); if (n < 12 && Math.random() < 0.7) return; } }
    if (!foes.length) return; const to = foes[Math.floor(Math.random() * foes.length)], open = b.unlocked(), eco = open.filter(s => b.form(s).eco > 1), rich = b.gold > 2600 + n * 120, big = open.filter(s => b.form(s).eco <= 0 && b.gold > b.price(s) * 1.6);
    if (rich && big.length && Math.random() < 0.5 * this.skill) return void b.send(big[big.length - 1], to); if (n < 17 && eco.length && Math.random() < 0.55 + this.skill * 0.4) { const s = eco[Math.max(0, eco.length - 1 - Math.floor(Math.random() * 3))]; b.send(s, to, b.modOk('c') && Math.random() < 0.12 ? 'c' : ''); }
  }
  defend(n, camo, metal) {
    const b = this.b, o = [], late = n > 8; for (const w of b.towers) for (const p of 'AB') { const s = b.step1(w, p); if (s.max || s.lock) continue; const v = { ...w, [p]: s.n }, S = stats(v), q = (power(v) - power(w)) * 1.15 + (!camo && n >= 8 && S.camo && !stats(w).camo ? 6 : 0) + (!metal && n >= 9 && breaks(S) && !breaks(stats(w)) ? 6 : 0) + 0.02; o.push([q / (s.cost + 60), s.cost, () => b.upgrade(w, p)]); }
    for (const k of b.kit) { const T = TOWERS[k]; if (k === 'goldie' || k === 'titan' && b.gold < 5000 || k === 'banner' && b.towers.length < 5) continue; const s = b.spots(k)[Math.floor(Math.random() * 3)]; if (!s) continue; const v = { k, A: 0, B: 0 }, S = stats(v), q = k === 'banner' ? 2.5 : power(v) + (!camo && n >= 8 && S.camo ? 6 : 0) + (!metal && n >= 9 && breaks(S) ? 6 : 0); o.push([q / (T.cost + 60) * 0.75 ** b.towers.filter(w => w.k === k).length, T.cost, () => b.build(k, s[1], s[2])]); }
    o.sort((x, y) => y[0] - x[0]); for (const [, c, go] of o.slice(0, 3)) if (b.gold >= c) { go(); return; }
  }
}
