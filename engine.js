/* Tower Wars battle rules. No drawing and no network, so phones, bots and tests all run the same game.
   Everyone gets the same rounds. Gold comes every 6 seconds. Sending balloons costs gold but raises your income. */
import { TOWERS, STARTERS, stats } from './towers.js';
export { TOWERS, STARTERS, stats };
export const COLS = 7, ROWS = 8, DT = 0.05, PAY = 6, WAVE = 16, FIRST = 160, HEARTS = 150;
export const MAPS = [
  [[1, -1], [1, 1], [5, 1], [5, 3], [1, 3], [1, 5], [5, 5], [5, 7]],
  [[5, -1], [5, 6], [3, 6], [3, 1], [1, 1], [1, 6]],
  [[1, -1], [1, 6], [5, 6], [5, 1], [3, 1], [3, 4]],
];
export const PLACES = ['Meadow', 'Canyon', 'Snowfall'];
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
// what you can send: kind, how many, unlock round, price, income change
export const SENDS = [
  ['red', 8, 1, 25, 1], ['orange', 7, 1, 32, 1.3], ['yellow', 6, 2, 42, 1.7], ['green', 5, 4, 60, 3], ['blue', 5, 6, 80, 3.9], ['soot', 3, 8, 100, 4.7], ['frost', 3, 9, 110, 5.2],
  ['metal', 2, 10, 125, 5.8], ['stripe', 3, 11, 180, 7], ['prism', 2, 12, 280, 9], ['stone', 2, 14, 600, 0], ['blimp', 1, 16, 1500, -25], ['warship', 1, 19, 3800, -120], ['colossus', 1, 23, 10000, -450],
].map(([k, n, from, cost, eco]) => ({ k, n, from, cost, eco }));
export const MODS = { r: { name: 'Regrow', from: 8, x: 1.6 }, c: { name: 'Camo', from: 12, x: 2.2 } };
// the shared rounds: kind, how many, plus c for camo and r for regrow
const R = s => s.split(' ').map(q => { const [k, n, m = ''] = q.split(':'); return [k, +n, m]; });
const ROUNDS = ['', 'red:12', 'red:14 orange:6', 'orange:16', 'orange:12 yellow:8', 'yellow:16 red:15', 'yellow:12 green:7', 'green:14 orange:15', 'blue:6 green:12', 'soot:4 blue:10', 'frost:5 blue:12 yellow:20', 'yellow:12:c blue:16', 'metal:4 soot:6', 'blue:12:c frost:8 soot:6', 'stripe:6 metal:5', 'blue:24:r stripe:6', 'prism:4 metal:8 green:15:c',
  'stripe:14 prism:6', 'stone:4 prism:6', 'prism:8:cr stone:5', 'blimp:1 stone:5', 'stone:12 metal:10:c', 'blimp:2 prism:14:r', 'stone:14:c blimp:2', 'blimp:5', 'warship:1 stone:12', 'blimp:7 stone:12:r', 'warship:2 blimp:3', 'blimp:12', 'warship:4', 'colossus:1 warship:2'].map(s => s ? R(s) : []);
export function roundOf(n) { if (n < ROUNDS.length) return ROUNDS[n]; const x = n - 29; return [['warship', 3 + x * 2, ''], ['stone', 14 + x * 4, 'c'], ...(n % 2 === 0 ? [['colossus', Math.ceil(x / 2), '']] : [])]; }
// everything gets tougher late so battles always end
export const tough = n => n < 22 ? 1 : 1 + (n - 21) * 0.18;
export const NEWS = { 8: 'Soot can be sent now! Bombs can\u2019t hurt it', 10: 'Metal can be sent now! Darts bounce off', 11: 'Camo round! Can your towers see it?', 14: 'Stone can be sent now! 10 hits to crack', 16: 'Blimps can be sent now! Get big damage', 20: 'Blimp round! Hit it with everything', 23: 'Colossus can be sent now. Good luck!' };
const ORDER = {};

export class Board {
  constructor(seed, loadout) {
    this.mapId = seed % MAPS.length; this.way = MAPS[this.mapId]; this.seg = []; this.len = 0; this.road = new Set(); this.kit = loadout && loadout.length ? loadout : STARTERS;
    for (let i = 1; i < this.way.length; i++) {
      const [a, b] = this.way[i - 1], [c, d] = this.way[i], n = Math.abs(c - a) + Math.abs(d - b);
      this.seg.push({ a, b, dx: Math.sign(c - a), dy: Math.sign(d - b), n, at: this.len }); this.len += n;
      for (let k = 0; k <= n; k++) this.road.add((a + Math.sign(c - a) * k) + ',' + (b + Math.sign(d - b) * k));
    }
    this.tick = 0; this.lives = HEARTS; this.gold = 650; this.eco = 250; this.wave = 0; this.towers = []; this.mons = []; this.queue = []; this.mines = []; this.evs = []; this.fx = [];
    this.uid = 1; this.dead = false; this.kills = 0; this.sendAt = 0; this.sent = 0; this.mapSlow = 1; this.trade = 1; this.purse = 1;
  }
  get t() { return this.tick * DT; }
  pos(d) { let s = this.seg[0]; for (const q of this.seg) if (d >= q.at) s = q; const k = Math.min(d - s.at, s.n); return { x: s.a + s.dx * k + 0.5, y: s.b + s.dy * k + 0.5, dx: s.dx }; }
  /* building */
  deal(c, r) { let v = 1; for (const w of this.towers) if (w.k === 'banner') { const S = stats(w); if (S.deal && Math.hypot(w.c - c, w.r - r) <= S.range) v = Math.min(v, S.deal); } return v; }
  cost(k, c, r) { const x = c === undefined ? 1 : this.deal(c, r); return Math.round(TOWERS[k].cost * x / 5) * 5; }
  // the next step on a path, or why you cannot buy it
  step1(w, p) { const n = w[p] || 0, o = w[p === 'A' ? 'B' : 'A'] || 0; if (n >= 4) return { max: true }; const [name, text, cost] = TOWERS[w.k][p][n]; return { n: n + 1, name, text, cost: Math.round(cost * this.deal(w.c, w.r) / 5) * 5, lock: n >= 2 && o > 2 }; }
  worth(w) { let v = TOWERS[w.k].cost; for (const p of 'AB') for (let i = 0; i < (w[p] || 0); i++) v += TOWERS[w.k][p][i][2]; return v; }
  sellFor(w) { return Math.round(this.worth(w) * 0.7 / 5) * 5; }
  range(w) { const S = stats(w); return S.range || 0; }
  at(c, r) { return this.towers.find(w => w.c === c && w.r === r); }
  free(c, r) { return c >= 0 && r >= 0 && c < COLS && r < ROWS && !this.road.has(c + ',' + r) && !this.at(c, r); }
  spots(k) {
    const out = [], R = Math.min(3, TOWERS[k].range || 1.7);
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (this.free(c, r)) {
      let n = 0; for (let d = 0; d < this.len; d += 0.5) { const p = this.pos(d); if ((p.x - c - 0.5) ** 2 + (p.y - r - 0.5) ** 2 <= R * R) n++; }
      out.push([k === 'goldie' ? -n : k === 'banner' ? 3 * this.towers.filter(w => Math.hypot(w.c - c, w.r - r) <= R).length - n * 0.1 : (TOWERS[k].range > 9 ? -n : n), c, r]);
    }
    return out.sort((x, y) => y[0] - x[0]);
  }
  build(k, c, r) {
    const p = this.cost(k, c, r); if (this.dead || !this.free(c, r) || this.gold < p) return false; let q = null, z = 99;
    for (let d = 1; d < this.len; d += 0.25) { const o = this.pos(d), e = Math.hypot(o.x - c - 0.5, o.y - r - 0.5); if (e < z) { z = e; q = o; } }
    this.gold -= p; this.towers.push({ k, c, r, A: 0, B: 0, cd: 0, p: 0, a: Math.atan2(q.y - r - 0.5, q.x - c - 0.5) }); this.aura(); return true;
  }
  upgrade(w, p) { const s = this.step1(w, p); if (this.dead || s.max || s.lock || this.gold < s.cost) return false; this.gold -= s.cost; w[p] = s.n; this.aura(); return true; }
  sell(w) { const i = this.towers.indexOf(w); if (this.dead || i < 0) return false; this.gold += this.sellFor(w); this.towers.splice(i, 1); this.aura(); return true; }
  aura() {
    this.mapSlow = 1; this.trade = 1;
    for (const w of this.towers) { const S = stats(w); if (S.mapSlow) this.mapSlow = S.mapSlow; if (S.trade) this.trade = S.trade; w.fast = 1; w.hard = 0; w.sight = false; w.melt = false;
      if (w.k !== 'banner') for (const d of this.towers) if (d.k === 'banner') { const q = stats(d); if (Math.hypot(w.c - d.c, w.r - d.r) <= q.range) { w.fast = Math.max(w.fast, q.fast); w.hard = Math.max(w.hard, q.hard || 0); w.sight = w.sight || !!q.sight; w.melt = w.melt || !!q.melt; } } }
  }
  income() { return Math.max(0, Math.round(this.eco + this.towers.reduce((s, w) => s + (stats(w).pay || 0), 0))); }
  /* attacking */
  unlocked() { return SENDS.filter(s => Math.max(1, this.wave) >= s.from); }
  price(s, mod = '') { let c = s.cost; for (const m of mod) c *= MODS[m].x; return Math.round(c / 5) * 5; }
  gain(s) { return s.eco > 0 ? Math.round(s.eco * this.trade * 10) / 10 : s.eco; }
  modOk(m) { return this.wave >= MODS[m].from; }
  send(s, to, mod = '') {
    if (MONSTERS[s.k].big) mod = ''; const p = this.price(s, mod); if (this.dead || Math.max(1, this.wave) < s.from || this.gold < p || [...mod].some(m => !this.modOk(m))) return 'no';
    if (this.sendAt - this.t > 4) return 'wait'; this.gold -= p; this.eco = Math.max(0, this.eco + this.gain(s)); this.sent++; this.sendAt = Math.max(this.sendAt, this.t) + 0.8;
    this.evs.push({ to, k: s.k + (mod ? '_' + mod : ''), n: s.n }); return '';
  }
  recv(kind, src, n) { if (this.dead) return; const [k, mod = ''] = kind.split('_'); if (!MONSTERS[k]) return; let at = this.t; for (const q of this.queue) if (q.src === src) at = Math.max(at, q.at); const gap = { red: 0.16, orange: 0.16, yellow: 0.16 }[k] || (MONSTERS[k].big ? 1 : 0.28); for (let i = 0; i < Math.min(n, 12); i++) this.queue.push({ k, mod, src, at: at + (i + 1) * gap }); }
  next() { const w = this.wave + 1, at = FIRST + (w - 1) * (WAVE / DT); return { w, s: Math.max(0, Math.ceil((at - this.tick) * DT)), k: roundOf(w) }; }
  /* balloons */
  add(k, d, camo, regrow, src, top, hurt = 0, w = null) {
    const M = MONSTERS[k], hp = M.hp > 1 ? M.hp * tough(this.wave) : 1; if (hurt >= hp) { this.pop({ k, d, camo, regrow, src, top, hp: hp - hurt }, w); return; }
    this.mons.push({ id: this.uid++, k, src, hp: hp - hurt, max: hp, d: Math.max(0, d), camo, regrow, top: top || k, grow: this.t + 3, cold: 0, toxT: 0, stunT: 0, p: this.pos(Math.max(0, d)) });
  }
  pop(m, w) {
    m.gone = true; const over = -m.hp, M = MONSTERS[m.k]; this.kills++; if (w) w.p = (w.p || 0) + 1; if (this.fx.length < 260) { const p = m.p || this.pos(Math.max(0, m.d)); this.fx.push({ k: 'pop', m: m.k, x: p.x, y: p.y, t: this.t }); }
    const kids = this.wave > 30 && !M.big ? M.kids.slice(0, 1) : M.kids; kids.forEach((c, i) => this.add(c, m.d - i * (M.big ? 0.4 : 0.16), m.camo && !M.big, m.regrow, m.src, m.regrow ? m.top : null, MONSTERS[c].big ? 0 : over, w));
    if (m.cold > this.t) for (const q of this.mons.slice(-kids.length)) if (kids.length && !MONSTERS[q.k].big) { q.cold = Math.min(m.cold, this.t + 0.8); q.slow = m.slow; }
  }
  hit(m, S, w) {
    if (m.gone) return; const M = MONSTERS[m.k], t = this.t, kind = w.melt ? 'any' : S.kind, blocked = M.no && M.no.includes(kind);
    if (S.strip) m.camo = false; if (S.push && !blocked && (!S.chance || S.chance >= 1 || Math.random() < S.chance)) { if (!M.big) m.d = Math.max(0, m.d - S.push); else if (S.pushBig) m.d = Math.max(0, m.d - S.pushBig); }
    if (blocked) return; if (S.slow !== undefined && (!M.big || S.slowBig)) { m.cold = t + S.slowT; m.slow = M.big ? 0.5 : S.slow; } if (S.stun && (!M.big || S.stunBig)) m.stunT = t + S.stun * (M.big ? 0.5 : 1); if (S.tox) { m.tox = S.tox; m.toxT = t + 6; m.by = w.c * 10 + w.r; }
    const dmg = S.dmg ? (S.dmg + w.hard) * (M.big ? S.big : 1) : 0; if (dmg) { m.hp -= dmg; if (m.hp <= 0) this.pop(m, w); }
  }
  sees(m, S, w) { return !m.camo || S.camo || w.sight; }
  step() {
    this.tick++; if (this.dead) return; const t = this.t;
    if (this.tick % (PAY / DT) === 0) { const p = Math.round(this.income() * this.purse); this.gold += p; this.fx.push({ k: 'pay', n: p, t }); for (const w of this.towers) if (stats(w).heal) this.lives = Math.min(HEARTS, this.lives + stats(w).heal); }
    if (this.tick >= FIRST && (this.tick - FIRST) % (WAVE / DT) === 0) {
      const w = ++this.wave; for (const q of this.towers) if (stats(q).interest) this.gold += Math.min(900, Math.round(this.gold * stats(q).interest)); this.fx.push({ k: 'round', w, t });
      let at = t; for (const [k, n, mod] of roundOf(w)) { const gap = Math.min(0.75, 11 / n); for (let i = 0; i < n; i++) this.queue.push({ k, mod, src: -1, at: at + i * gap }); at += 1.2; }
    }
    if (this.queue.length) this.queue = this.queue.filter(q => { if (q.at > t) return true; this.add(q.k, 0, q.mod.includes('c'), q.mod.includes('r'), q.src, q.k); return false; });
    for (const m of this.mons) {
      if (m.gone) continue; const M = MONSTERS[m.k]; if (m.stunT <= t) m.d += this.speed(m) * DT; m.p = this.pos(m.d);
      if (m.toxT > t) { m.acid = (m.acid || 0) + m.tox * DT; if (M.hp > 1) { m.hp -= m.acid; m.acid = 0; } else if (m.acid >= 1) { m.acid = 0; m.hp -= 1; } if (m.hp <= 0) { const w = this.towers.find(w => w.c * 10 + w.r === m.by), i = this.mons.length; this.pop(m, w); for (const q of this.mons.slice(i)) if (!MONSTERS[q.k].big) Object.assign(q, { tox: m.tox, toxT: m.toxT, by: m.by }); continue; } }
      if (m.regrow && m.k !== m.top && t > m.grow) { const up = this.parent(m.top, m.k); if (up) { m.k = up; m.hp = m.max = MONSTERS[up].hp; } m.grow = t + 3; }
      if (m.d >= this.len) { m.gone = true; const h = Math.min(HEARTS, Math.ceil(M.layers * (m.hp / m.max))); this.lives = Math.max(0, this.lives - h); this.fx.push({ k: 'ouch', n: h, t }); if (!this.lives) { this.dead = true; this.mons = []; this.queue = []; this.mines = []; return; } }
    }
    this.mons = this.mons.filter(m => !m.gone);
    for (const w of this.towers) {
      const S = stats(w); if (S.nuke) { w.nk = (w.nk ?? 6) - DT; if (w.nk <= 0 && this.mons.length) { w.nk = 15; this.fx.push({ k: 'nuke', t }); for (const m of [...this.mons]) this.hit(m, { kind: 'any', dmg: S.nuke, big: 1 }, { ...w, hard: 0, melt: false }); this.mons = this.mons.filter(m => !m.gone); } }
      if (!S.rate || (w.cd -= DT * w.fast) > 0) continue; const x = w.c + 0.5, y = w.r + 0.5, R = S.range, n0 = this.mons;
      if (S.mine) { w.cd = 1 / S.rate; if (this.mines.length < 60) { const pts = []; for (let d = 1; d < this.len - 0.3; d += 0.4) { const p = this.pos(d); if ((p.x - x) ** 2 + (p.y - y) ** 2 <= R * R) pts.push(d); } if (pts.length) { const d = pts[Math.floor(Math.random() * pts.length)], p = this.pos(d); this.mines.push({ id: this.uid++, d, x: p.x, y: p.y, n: S.pierce, max: S.pierce, w, end: t + 45 }); this.fx.push({ k: 'mines', x, y, tx: p.x, ty: p.y, t }); } } continue; }
      let loops = 0; while (w.cd <= 0 && loops++ < 4) {
        const can = m => !m.gone && this.sees(m, S, w) && (R > 9 || (m.p.x - x) ** 2 + (m.p.y - y) ** 2 <= R * R), hurts = m => { const no = MONSTERS[m.k].no; return !(no && no.includes(w.melt ? 'any' : S.kind)); };
        const list = this.mons.filter(can); if (!list.length) { w.cd = 0; break; } w.cd += 1 / S.rate; w.shot = t;
        if (S.all) { let left = S.pierce; list.sort((a, b) => b.d - a.d); this.fx.push({ k: w.k, x, y, tx: list[0].p.x, ty: list[0].p.y, R, t }); for (const m of list) { if (left-- <= 0) break; this.hit(m, S, w); } continue; }
        const val = m => (hurts(m) ? 1000 : 0) + (S.aim === 'strong' ? MONSTERS[m.k].layers * 100 + m.d : S.aim === 'fresh' ? m.d - (m.cold > t + 1 ? 500 : 0) : S.aim === 'crowd' ? list.filter(o => (o.p.x - m.p.x) ** 2 + (o.p.y - m.p.y) ** 2 < 0.8).length * 10 + m.d : S.aim === 'random' ? Math.random() * 500 : m.d);
        for (let s = 0; s < S.shots; s++) {
          let b = null, top = -1; for (const m of list) if (!m.gone && !(m.mark === this.tick && s)) { const v = val(m); if (v > top) { top = v; b = m; } } if (!b) { b = list.find(m => !m.gone); if (!b) break; }
          w.a = Math.atan2(b.p.y - y, b.p.x - x); const f = { k: w.k, x, y, tx: b.p.x, ty: b.p.y, t, R, s: S.splash, lv: Math.max(w.A, w.B) }; let hits = [b];
          if (S.line) { const ca = Math.cos(w.a), sa = Math.sin(w.a); f.tx = x + ca * R; f.ty = y + sa * R; hits = list.filter(m => { const dx = m.p.x - x, dy = m.p.y - y, u = dx * ca + dy * sa; return u > 0 && Math.abs(dy * ca - dx * sa) < 0.36; }).sort((p, q) => q.d - p.d).slice(0, S.pierce); }
          else if (S.pierce > 1) { const rad = S.splash || 0.6; hits = [b, ...this.mons.filter(m => m !== b && !m.gone && this.sees(m, S, w) && (m.p.x - b.p.x) ** 2 + (m.p.y - b.p.y) ** 2 <= rad * rad).slice(0, S.pierce - 1)]; }
          if (this.fx.length < 260) this.fx.push(f); if (w.k === 'zapper' || w.k === 'mage') f.also = hits.slice(1, 6).map(m => [m.p.x, m.p.y]); for (const m of hits) { m.mark = this.tick; this.hit(m, S, w); }
        }
      }
    }
    // spikes on the road
    if (this.mines.length) { for (const q of this.mines) for (const m of this.mons) if (q.n > 0 && !m.gone && Math.abs(m.d - q.d) < 0.22) { const S = stats(q.w), M = MONSTERS[m.k]; if (M.no && M.no.includes(q.w.melt ? 'any' : S.kind)) continue; if (S.splash) { for (const o of [...this.mons]) if (!o.gone && (o.p.x - q.x) ** 2 + (o.p.y - q.y) ** 2 <= S.splash ** 2) this.hit(o, S, q.w); this.fx.push({ k: 'boomer', x: q.x, y: q.y, tx: q.x, ty: q.y, t }); q.n -= 8; } else { this.hit(m, S, q.w); q.n--; } } this.mines = this.mines.filter(q => q.n > 0 && q.end > t && this.towers.includes(q.w)); }
    this.mons = this.mons.filter(m => !m.gone); if (this.fx.length > 200) this.fx.splice(0, this.fx.length - 200); while (this.fx.length && t - this.fx[0].t > 1.5) this.fx.shift();
  }
  speed(m) { const M = MONSTERS[m.k]; return M.spd * this.mapSlow * (m.cold > this.t ? m.slow : 1) * (this.wave > 24 ? 1 + (this.wave - 24) * 0.03 : 1); }
  parent(top, k) { const id = top + k; if (id in ORDER) return ORDER[id]; let c = top, up = null; while (c && c !== k) { up = c; c = MONSTERS[c].kids[0]; } return ORDER[id] = c === k ? up : null; }
  snap() { return { l: this.lives, g: Math.floor(this.gold), i: Math.round(this.eco), k: this.kills, w: this.towers.map(w => [w.k, w.c, w.r, w.A, w.B]) }; }
  save() { return { tick: this.tick, lives: this.lives, gold: this.gold, eco: this.eco, wave: this.wave, towers: this.towers, mons: this.mons, queue: this.queue, uid: this.uid, dead: this.dead, kills: this.kills, sendAt: this.sendAt, sent: this.sent, evs: this.evs }; }
  load(o) { Object.assign(this, o); this.mines = []; this.aura(); return this; }
  fromSnap(s, tick) {
    this.tick = tick; this.wave = Math.max(0, Math.floor((tick - FIRST) / (WAVE / DT)) + 1); if (s) Object.assign(this, { lives: s.l, gold: s.g, eco: s.i, kills: s.k || 0, towers: s.w.filter(q => TOWERS[q[0]]).map(([k, c, r, A, B]) => ({ k, c, r, A: A || 0, B: B || 0, cd: 0, p: 0, a: 0 })) }); this.aura(); if (!this.lives) this.dead = true; return this;
  }
}

/* Bots: grow income early, keep enough defense for what is coming, answer camo and metal, then attack. */
export const KITS = [['popper', 'boomer', 'shadow', 'goldie', 'mage', 'titan'], ['tack', 'laser', 'shadow', 'banner', 'zapper', 'boomer'], ['popper', 'plane', 'mage', 'laser', 'goldie', 'zapper'], ['blade', 'sniper', 'shadow', 'mortar', 'zapper', 'goldie']];
const power = w => { const S = stats(w); if (!S.rate) return 0; const crowd = S.mine ? 3 : Math.min(S.pierce, 9) ** 0.75; return ((S.dmg || 0) + (S.tox || 0) * 1.5 + (S.slow ? 0.35 : 0) + (S.push ? 0.3 : 0)) * S.rate * crowd * S.shots * (S.big > 1 ? 1.5 : 1) * Math.min(1.25, S.range / 2); };
const need = n => 1.1 + n * 0.7 + n * n * 0.24 + (n > 15 ? (n - 15) ** 2 * 2.2 : 0);
export class Bot {
  constructor(board, skill = 1) { this.b = board; this.next = 2; this.skill = skill; board.kit = KITS[Math.floor(Math.random() * KITS.length)]; }
  think(foes) {
    const b = this.b; if (b.dead || b.t < this.next) return; this.next = b.t + (0.5 + Math.random() * 0.7) / Math.max(0.35, this.skill); const n = b.wave + 1, T = b.towers, sum = f => T.reduce((s, w) => s + (f(w) ? power(w) * w.fast : 0), 0), have = sum(() => 1);
    // looks at what is really on its road, and wants a fair share of power that can see camo and break metal
    let road = 0, cam = 0, met = 0; for (const l of [b.mons, b.queue]) for (const m of l) { const x = MONSTERS[m.k].layers; road += x; if (m.camo || m.mod && m.mod.includes('c')) cam += x; if (m.k === 'metal') met += x; }
    const want = Math.max(need(n + 1) * (0.75 + this.skill * 0.35), road * 0.12 * this.skill), share = Math.min(0.5, (n - 8) * 0.12) * Math.min(1, this.skill), camo = sum(w => stats(w).camo || w.sight) >= Math.max(1, have * share, cam * 0.12 * this.skill), metal = sum(w => w.melt || !['sharp', 'ice'].includes(stats(w).kind)) >= Math.max(1, have * share, met * 0.12 * this.skill), hurt = b.lives < (this.low ?? b.lives); this.low = b.lives;
    if (have < want || hurt || n >= 8 && !camo || n >= 9 && !metal) { this.defend(n, camo, metal); if (have < want * 0.85 || hurt || cam && !camo) return; }
    const bank = b.kit.includes('goldie') && T.filter(w => w.k === 'goldie'); if (bank && n > 2 && n < 15 && bank.length < 2 + this.skill && b.gold >= 1000) { const s = b.spots('goldie')[0]; if (s) return void b.build('goldie', s[1], s[2]); }
    if (!foes.length) return; const to = foes[Math.floor(Math.random() * foes.length)], open = b.unlocked(), eco = open.filter(s => s.eco > 0), rich = b.gold > 2600 + n * 120, big = open.filter(s => s.eco <= 0 && b.gold > s.cost * 1.6);
    if (rich && big.length && Math.random() < 0.5 * this.skill) return void b.send(big[big.length - 1], to); if (n < 17 && eco.length && Math.random() < 0.55 + this.skill * 0.4) { const s = eco[Math.max(0, eco.length - 1 - Math.floor(Math.random() * 3))]; b.send(s, to, b.modOk('c') && Math.random() < 0.12 ? 'c' : ''); }
  }
  defend(n, camo, metal) {
    const b = this.b, o = [], late = n > 8; for (const w of b.towers) for (const p of 'AB') { const s = b.step1(w, p); if (s.max || s.lock) continue; const v = { ...w, [p]: s.n }, S = stats(v), q = (power(v) - power(w)) * 1.15 + (!camo && n >= 8 && S.camo && !stats(w).camo ? 6 : 0) + (!metal && n >= 9 && S.kind !== 'sharp' && stats(w).kind === 'sharp' ? 6 : 0) + 0.02; o.push([q / (s.cost + 60), s.cost, () => b.upgrade(w, p)]); }
    for (const k of b.kit) { const T = TOWERS[k]; if (k === 'goldie' || k === 'titan' && b.gold < 5000 || k === 'banner' && b.towers.length < 5) continue; const s = b.spots(k)[Math.floor(Math.random() * 2)]; if (!s) continue; const v = { k, A: 0, B: 0 }, S = stats(v), q = k === 'banner' ? 2.5 : power(v) + (!camo && n >= 8 && S.camo ? 6 : 0) + (!metal && n >= 9 && (S.kind === 'blast' || S.kind === 'any') && S.dmg ? 6 : 0); o.push([q / (T.cost + 60) * 0.75 ** b.towers.filter(w => w.k === k).length, T.cost, () => b.build(k, s[1], s[2])]); }
    o.sort((x, y) => y[0] - x[0]); for (const [, c, go] of o.slice(0, 3)) if (b.gold >= c) { go(); return; }
  }
}
