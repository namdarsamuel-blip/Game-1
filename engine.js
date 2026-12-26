/* Tower Wars rules. No drawing and no network in here, so phones, bots and tests all run the same game. */
export const COLS = 7, ROWS = 8, DT = 0.05, PAY = 10, WAVE = 18, FIRST = 100; // a round every 18 seconds, the first one 5 seconds in
export const MAPS = [
  [[1, -1], [1, 1], [5, 1], [5, 3], [1, 3], [1, 5], [5, 5], [5, 7]],
  [[5, -1], [5, 6], [3, 6], [3, 1], [1, 1], [1, 6]],
  [[1, -1], [1, 6], [5, 6], [5, 1], [3, 1], [3, 4]],
];
// metal: can break metal. camo: can hit camo on its own. sees: shows camo to every tower
// up: a and b can be bought in any order, m (the big one) opens after both. x = multiply, set = change
export const TOWERS = {
  popper: { name: 'Dart', info: 'Fast shots at one balloon', cost: 70, dmg: 5, rate: 2.2, range: 1.9, up: {
    a: { n: 'Sharp Darts', t: 'Double damage', x: { dmg: 2 } }, b: { n: 'Night Eyes', t: 'Can hit camo, sees farther', x: { range: 1.15 }, set: { camo: true } }, m: { n: 'Dart Storm', t: 'Shoots 2.5 times faster', x: { rate: 2.5 } } } },
  boomer: { name: 'Cannon', info: 'Blasts groups', cost: 150, dmg: 9.5, rate: 0.82, range: 1.8, splash: 0.85, metal: true, up: {
    a: { n: 'Big Bombs', t: 'Bigger blast, +50% damage', x: { dmg: 1.5, splash: 1.35 } }, b: { n: 'Quick Fuse', t: 'Shoots 40% faster', x: { rate: 1.4 } }, m: { n: 'Twin Barrels', t: 'Double damage', x: { dmg: 2 } } } },
  tack: { name: 'Spikes', info: 'Hits all balloons around it', cost: 110, dmg: 6, rate: 1.2, range: 1.3, all: true, up: {
    a: { n: 'Long Spikes', t: 'Reaches 30% farther', x: { range: 1.3 } }, b: { n: 'Hot Spikes', t: 'Breaks metal, +50% damage', x: { dmg: 1.5 }, set: { metal: true } }, m: { n: 'Blade Storm', t: 'Hits 2.5 times faster', x: { rate: 2.5 } } } },
  scout: { name: 'Scout', info: 'Shows camo to all towers', cost: 90, dmg: 7, rate: 1, range: 2.5, sees: true, camo: true, up: {
    a: { n: 'Spyglass', t: 'Spots camo 40% farther', x: { range: 1.4 } }, b: { n: 'Weak Spots', t: 'Hit balloons take +30%', set: { mark: 1.3 } }, m: { n: 'Eagle Shot', t: '6 times the damage', x: { dmg: 6 } } } },
  frosty: { name: 'Ice', info: 'Slows balloons down', cost: 110, dmg: 3, rate: 1, range: 1.7, splash: 0.8, slow: 0.5, up: {
    a: { n: 'Deep Freeze', t: 'Slows them even more', set: { slow: 0.3 } }, b: { n: 'Ice Shards', t: '4 times the damage', x: { dmg: 4 } }, m: { n: 'Blizzard', t: 'Freezes a huge area', x: { splash: 2, rate: 1.3 } } } },
  poison: { name: 'Toxic', info: 'Poison keeps on hurting', cost: 120, dmg: 2, rate: 1.1, range: 2, tox: 9, up: {
    a: { n: 'Strong Venom', t: 'Double the poison', x: { tox: 2 } }, b: { n: 'Acid', t: 'Melts metal too', set: { metal: true } }, m: { n: 'Toxic Cloud', t: 'Stronger, hits groups', x: { tox: 1.3 }, set: { splash: 1 } } } },
  sniper: { name: 'Sniper', info: 'Shoots anywhere on the map', cost: 200, dmg: 50, rate: 0.45, range: 12, strong: true, up: {
    a: { n: 'Night Scope', t: 'Can hit camo anywhere', set: { camo: true } }, b: { n: 'Steel Rounds', t: 'Breaks metal, +50% damage', x: { dmg: 1.5 }, set: { metal: true } }, m: { n: 'Rapid Fire', t: 'Shoots 3 times faster', x: { rate: 3 } } } },
  zapper: { name: 'Zap', info: 'Huge hits, great on blimps', cost: 230, dmg: 70, rate: 0.55, range: 3.1, up: {
    a: { n: 'Overcharge', t: 'Double damage', x: { dmg: 2 } }, b: { n: 'Magnet Bolt', t: 'Breaks metal', set: { metal: true } }, m: { n: 'Chain Bolt', t: 'Jumps to 4 more balloons', set: { chain: 4 } } } },
  laser: { name: 'Laser', info: 'Burns every balloon in line', cost: 200, dmg: 11, rate: 1.8, range: 2.5, line: true, up: {
    a: { n: 'Hotter Beam', t: 'Double damage', x: { dmg: 2 } }, b: { n: 'Blimp Cutter', t: '4 times damage to blimps', set: { blimp: 4 } }, m: { n: 'Mega Beam', t: 'Triple damage, 30% farther', x: { dmg: 3, range: 1.3 } } } },
  fan: { name: 'Fan', info: 'Blows balloons backward', cost: 140, dmg: 1, rate: 0.36, range: 1.5, push: 1, up: {
    a: { n: 'Strong Wind', t: 'Pushes twice as far', x: { push: 2 } }, b: { n: 'Clear Air', t: 'Blows the hiding off camo', set: { sees: true, camo: true } }, m: { n: 'Hurricane', t: 'Pushes more often, wider', x: { rate: 2, range: 1.3 } } } },
  banner: { name: 'Drum', info: 'Nearby towers shoot faster', cost: 130, range: 1.6, fast: 1.2, up: {
    a: { n: 'Faster Beat', t: 'Nearby towers 40% faster', set: { fast: 1.4 } }, b: { n: 'War Cry', t: 'Nearby towers +25% damage', set: { hard: 1.25 } }, m: { n: 'Big Drum', t: 'Reaches 70% farther', x: { range: 1.7 } } } },
  goldie: { name: 'Bank', info: 'Slowly makes you gold', cost: 140, pay: 11, up: {
    a: { n: 'Gold Vault', t: 'Makes 80% more gold', x: { pay: 1.8 } }, b: { n: 'Bounty', t: '+1 gold per pop nearby', set: { bounty: 2 } }, m: { n: 'Royal Bank', t: 'Doubles its gold', x: { pay: 2 } } } },
};
const PRICE = { a: 0.8, b: 0.8, m: 2.2 }, memo = {};
// a tower's real numbers with its upgrades
export function stats(w) {
  const id = w.k + (w.u || ''); if (memo[id]) return memo[id]; const T = TOWERS[w.k], o = { ...T }; delete o.up;
  for (const c of w.u || '') { const q = T.up[c]; for (const k in q.x || {}) o[k] *= q.x[k]; Object.assign(o, q.set || {}); } return memo[id] = o;
}
export const MONSTERS = {
  goo: { hp: 20, spd: 0.9, hurt: 1, pop: 2 },
  runner: { hp: 25, spd: 1.7, hurt: 1, pop: 2 },
  camo: { hp: 30, spd: 1.05, hurt: 1, pop: 4 },
  brute: { hp: 64, spd: 0.65, hurt: 2, pop: 9 },
  boss: { hp: 500, spd: 0.42, hurt: 6, pop: 60 },
};
// solo goals; online rooms play medium until one castle is left
export const LEVELS = {
  easy: { name: 'Easy', goal: 20, hp: 0.85, gold: 140, pay: 1.12 },
  medium: { name: 'Medium', goal: 25, hp: 1, gold: 110, pay: 1 },
  hard: { name: 'Hard', goal: 30, hp: 1.08, gold: 120, pay: 1.02 },
};
// what comes in round n: [kind, how many]
const EARLY = [0, [['goo', 6]], [['goo', 10]], [['goo', 6], ['runner', 4]], [['goo', 16]], [['camo', 4], ['goo', 8]], [['runner', 10], ['goo', 8]], [['brute', 2], ['goo', 12]], [['camo', 7], ['runner', 8]], [['goo', 26], ['brute', 2]], [['boss', 1], ['goo', 10]], [['camo', 6], ['goo', 16]], [['runner', 12], ['goo', 18]]];
export function roundOf(n) {
  if (n < EARLY.length) return EARLY[n] || [];
  const o = [['goo', 8 + n]]; if (n % 2) o.push(['camo', Math.round(n * 0.6)]); else o.push(['runner', n]);
  if (n % 3) o.push(['brute', Math.round(n / 3.6)]); if (n % 5 === 0) o.push(['boss', Math.max(1, Math.round(n / 9))]); if (n > 17) o.push(['camo', n - 12], ['brute', Math.round((n - 14) / 2)]); return o;
}
export const NEWS = { 4: 'Camo is next! Get a Scout', 6: 'Metal is next! Get a Cannon', 9: 'A Blimp is next! Get Zap' };
export const PLACES = ['Meadow', 'Canyon', 'Snowfall'];
export const TWISTS = [
  { name: 'Gold Rush', text: 'Everyone earns 50% more gold', pay: 1.5 },
  { name: 'Speed Day', text: 'Balloons move faster', spd: 1.12 },
  { name: 'Eagle Eyes', text: 'Towers see farther', range: 1.2 },
  { name: 'Glass Castle', text: 'Everyone has only 15 hearts', lives: 15 },
  { name: 'Big Sale', text: 'Towers cost 25% less', cost: 0.75 },
  { name: 'Tough Rubber', text: 'Balloons are tougher', hp: 1.15 },
];

export function setup(seed) { return { map: seed % MAPS.length, twist: Math.floor(seed / 7) % TWISTS.length }; }
export const hard = t => Math.exp(t / 225) * (t > 420 ? Math.exp((t - 420) / 150) : 1);

export class Board {
  constructor(seed, level = 'medium') {
    this.level = level; const D = this.D = LEVELS[level]; const s = setup(seed); this.mapId = s.map; this.tw = TWISTS[s.twist]; this.twistId = s.twist;
    this.way = MAPS[s.map]; this.seg = []; this.len = 0; this.road = new Set();
    for (let i = 1; i < this.way.length; i++) {
      const [a, b] = this.way[i - 1], [c, d] = this.way[i], n = Math.abs(c - a) + Math.abs(d - b);
      this.seg.push({ a, b, dx: Math.sign(c - a), dy: Math.sign(d - b), n, at: this.len }); this.len += n;
      for (let k = 0; k <= n; k++) this.road.add((a + Math.sign(c - a) * k) + ',' + (b + Math.sign(d - b) * k));
    }
    this.tick = 0; this.lives = this.tw.lives || 20; this.gold = D.gold; this.inc = 15; this.ch = null; this.chAt = 0; this.wave = 0;
    this.towers = []; this.mons = []; this.queue = []; this.fx = []; this.uid = 1; this.dead = false; this.kills = 0;
    const [, c, r] = this.spots('popper')[0]; this.towers.push({ k: 'popper', c, r, u: '', cd: 0, a: Math.PI / 2 }); // everyone starts with one tower
  }
  // best free squares for a tower, best first
  spots(k) {
    const out = [], R = this.range({ k });
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (this.free(c, r)) {
      let n = 0; for (let d = 0; d < this.len; d += 0.5) { const p = this.pos(d); if ((p.x - c - 0.5) ** 2 + (p.y - r - 0.5) ** 2 <= R * R) n++; }
      out.push([k === 'goldie' ? -n : k === 'banner' ? 3 * this.towers.filter(w => Math.hypot(w.c - c, w.r - r) <= R).length - n * 0.1 : n, c, r]);
    }
    return out.sort((x, y) => y[0] - x[0]);
  }
  get t() { return this.tick * DT; }
  pos(d) {
    let s = this.seg[0]; for (const q of this.seg) if (d >= q.at) s = q;
    const k = Math.min(d - s.at, s.n); return { x: s.a + s.dx * k + 0.5, y: s.b + s.dy * k + 0.5, dx: s.dx };
  }
  cost(k) { return Math.round(TOWERS[k].cost * (this.tw.cost || 1) / 5) * 5; }
  canUp(w, c) { const u = w.u || ''; return !u.includes(c) && (c !== 'm' || (u.includes('a') && u.includes('b'))); }
  upCost(w, c) { return Math.round(this.cost(w.k) * PRICE[c] / 5) * 5; }
  sellFor(w) { let v = this.cost(w.k); for (const c of w.u || '') v += this.upCost(w, c); return Math.round(v * 0.6 / 5) * 5; }
  range(w) { return (stats(w).range || (stats(w).bounty ? 2 : 0)) * (this.tw.range || 1); }
  at(c, r) { return this.towers.find(w => w.c === c && w.r === r); }
  free(c, r) { return c >= 0 && r >= 0 && c < COLS && r < ROWS && !this.road.has(c + ',' + r) && !this.at(c, r); }
  build(k, c, r) {
    const p = this.cost(k); if (this.dead || !this.free(c, r) || this.gold < p) return false;
    this.gold -= p; let q = null, z = 99; for (let d = 1; d < this.len; d += 0.25) { const p = this.pos(d), e = Math.hypot(p.x - c - 0.5, p.y - r - 0.5); if (e < z) { z = e; q = p; } } // face the road
    this.towers.push({ k, c, r, u: '', cd: 0, a: Math.atan2(q.y - r - 0.5, q.x - c - 0.5) }); this.aura(); this.fx.push({ k: 'puff', x: c + 0.5, y: r + 0.5, t: this.t }); return true;
  }
  upgrade(w, c) { const p = this.upCost(w, c); if (this.dead || !this.canUp(w, c) || this.gold < p) return false; this.gold -= p; w.u = (w.u || '') + c; this.aura(); this.fx.push({ k: 'puff', x: w.c + 0.5, y: w.r + 0.5, t: this.t }); return true; }
  sell(w) { const i = this.towers.indexOf(w); if (this.dead || i < 0) return false; this.gold += this.sellFor(w); this.towers.splice(i, 1); this.aura(); return true; }
  // drums make the towers around them better
  aura() { for (const w of this.towers) { w.fast = 1; w.hard = 1; if (w.k !== 'banner') for (const d of this.towers) if (d.k === 'banner' && Math.hypot(w.c - d.c, w.r - d.r) <= this.range(d)) { const s = stats(d); w.fast = Math.max(w.fast, s.fast); w.hard = Math.max(w.hard, s.hard || 1); } } }
  spawn(k, n, src, gap = 0.5) { for (let i = 0; i < n; i++) this.queue.push({ k, src, at: this.t + (i + 1) * gap }); }
  // what is next and how many seconds away
  next() {
    if (this.solo && this.wave >= this.D.goal) return null; const w = this.wave + 1, at = FIRST + (w - 1) * (WAVE / DT);
    return { w, s: Math.max(0, Math.ceil((at - this.tick) * DT)), k: [...new Set(roundOf(w).map(q => q[0]))].filter(k => k !== 'goo') };
  }
  /* optional extra wave, once a round: pop every one of them and get paid */
  prize() { return 25 + Math.max(1, this.wave) * 7; }
  canBonus() { return !this.dead && !this.won && this.wave > 0 && !this.ch && this.chAt !== this.wave; }
  bonus() {
    if (!this.canBonus()) return false; let left = 0; this.chAt = this.wave;
    for (const [k, n] of roundOf(this.wave + 2)) { if (k === 'boss' && this.wave < 13) continue; const c = Math.max(1, Math.round(n * 0.6)); left += c; this.spawn(k, c, 0, Math.min(0.5, 9 / c)); }
    this.ch = { left, prize: this.prize(), lost: false }; return true;
  }
  tally(m, leaked) {
    const c = this.ch; if (m.src !== 0 || !c) return; c.left--; if (leaked) c.lost = true;
    if (c.left <= 0) { if (!c.lost) this.gold += c.prize; this.fx.push({ k: 'bonus', ok: !c.lost, n: c.prize, t: this.t }); this.ch = null; }
  }
  // one hit from a tower: metal shrugs off anything that cannot break it
  hit(m, S, w) {
    const t = this.t, ok = m.k !== 'brute' || S.metal, big = m.k === 'boss', was = m.hp;
    if (ok) { m.hp -= S.dmg * w.hard * (big && S.blimp || 1) * (m.weak > t ? 1.3 : 1); if (S.tox) { m.tox = S.tox * w.hard; m.toxT = t + 4; } if (S.mark) m.weak = t + 3; if (S.tox) m.by = w.c * 10 + w.r; if (was > 0 && m.hp <= 0) w.p = (w.p || 0) + 1; }
    if (S.slow && !big) { m.cold = t + 1.6; m.slow = S.slow; } if (S.push && !big) m.d = Math.max(0, m.d - S.push * (m.k === 'brute' ? 0.5 : 1));
  }
  step() {
    if (this.dead || this.won) { this.tick++; return; }
    this.tick++; const t = this.t;
    this.gold += this.payday() / PAY * DT;
    if (this.tick >= FIRST && (this.tick - FIRST) % (WAVE / DT) === 0) {
      if (this.solo && this.wave >= this.D.goal) { if (!this.mons.length && !this.queue.length) this.won = true; } else {
      const w = ++this.wave; if (w > 1) { const bonus = Math.round((14 + w * 7) * this.D.pay * (this.tw.pay || 1)); this.gold += bonus; this.fx.push({ k: 'round', w, bonus, t }); }
      for (const [k, n] of roundOf(w)) this.spawn(k, n, -1, Math.min(0.6, 11 / n));
      }
    }
    if (this.solo && this.wave >= this.D.goal && !this.mons.length && !this.queue.length) this.won = true;
    if (this.queue.length) this.queue = this.queue.filter(q => {
      if (q.at > t) return true;
      const m = MONSTERS[q.k], hp = m.hp * (q.k === 'brute' || q.k === 'boss' ? 1 : 1 + this.wave * 0.04) * hard(t) * this.D.hp * (this.tw.hp || 1);
      this.mons.push({ id: this.uid++, k: q.k, src: q.src, hp, max: hp, d: 0, cold: 0, seen: 0 }); return false;
    });
    for (const m of this.mons) {
      m.d += MONSTERS[m.k].spd * (this.tw.spd || 1) * (m.cold > t ? m.slow || 0.5 : 1) * DT; m.p = this.pos(m.d); if (m.toxT > t) { const was = m.hp; m.hp -= m.tox * (m.weak > t ? 1.3 : 1) * DT; if (was > 0 && m.hp <= 0) { const w = this.towers.find(w => w.c * 10 + w.r === m.by); if (w) w.p = (w.p || 0) + 1; } }
      if (m.d >= this.len) {
        m.gone = true; const h = MONSTERS[m.k].hurt; this.lives = Math.max(0, this.lives - h); this.fx.push({ k: 'ouch', n: h, t });
        this.tally(m, true);
        if (!this.lives) { this.dead = true; this.mons = []; this.queue = []; return; }
      }
    }
    // Scouts light up camo for everyone
    const eyes = this.towers.filter(w => stats(w).sees); for (const m of this.mons) if (m.k === 'camo' && !m.gone) for (const w of eyes) if ((m.p.x - w.c - 0.5) ** 2 + (m.p.y - w.r - 0.5) ** 2 <= this.range(w) ** 2) { m.seen = t + 2.5; break; }
    for (const w of this.towers) {
      const S = stats(w); if (!S.rate || (w.cd -= DT) > 0) continue;
      const x = w.c + 0.5, y = w.r + 0.5, R = this.range(w), alive = m => !m.gone && m.hp > 0, sees = m => m.k !== 'camo' || S.camo || m.seen >= t, can = m => alive(m) && sees(m) && (S.metal || S.slow || S.push || m.k !== 'brute'), near = (m, a, b, q) => (m.p.x - a) ** 2 + (m.p.y - b) ** 2 <= q * q;
      const score = m => m.d + (S.strong ? m.hp * 100 : 0) - (S.slow && m.cold > t ? 100 : 0) - (S.tox && m.toxT > t + 1 ? 100 : 0); let b = null, top = -1e9;
      for (const m of this.mons) if (can(m) && near(m, x, y, R)) { const q = score(m); if (q > top) { top = q; b = m; } }
      if (!b) { w.cd = 0; continue; }
      w.cd = 1 / (S.rate * w.fast); w.a = Math.atan2(b.p.y - y, b.p.x - x); w.shot = t; let list = [b]; const f = { k: w.k, x, y, tx: b.p.x, ty: b.p.y, R, t };
      if (S.all || S.push) list = this.mons.filter(m => can(m) && near(m, x, y, R));
      else if (S.splash) list = this.mons.filter(m => alive(m) && sees(m) && near(m, b.p.x, b.p.y, S.splash));
      else if (S.line) { const ca = Math.cos(w.a), sa = Math.sin(w.a); f.tx = x + ca * R; f.ty = y + sa * R; list = this.mons.filter(m => { const dx = m.p.x - x, dy = m.p.y - y, u = dx * ca + dy * sa; return can(m) && u > 0 && u <= R + 0.2 && Math.abs(dy * ca - dx * sa) < 0.38; }); }
      else if (S.chain) { list = [b, ...this.mons.filter(m => m !== b && can(m) && near(m, b.p.x, b.p.y, 1.8)).slice(0, S.chain)]; f.also = list.slice(1).map(m => [m.p.x, m.p.y]); }
      this.fx.push(f); for (const m of list) this.hit(m, S, w);
    }
    const burst = []; this.mons = this.mons.filter(m => {
      if (m.gone) return false; if (m.hp > 0) return true;
      this.gold += MONSTERS[m.k].pop + (this.towers.some(w => stats(w).bounty && Math.hypot(w.c + 0.5 - m.p.x, w.r + 0.5 - m.p.y) <= this.range(w)) ? 1 : 0); this.kills++; if (m.k === 'boss') for (let i = 0; i < 6; i++) { const k = i % 3 ? 'goo' : 'brute', hp = MONSTERS[k].hp * hard(t) * this.D.hp * (this.tw.hp || 1); if (m.src === 0 && this.ch) this.ch.left++; burst.push({ id: this.uid++, k, src: m.src, hp, max: hp, d: Math.max(0, m.d - i * 0.35), cold: 0, seen: 0, p: this.pos(Math.max(0, m.d - i * 0.35)) }); } this.tally(m); this.fx.push({ k: 'pop', m: m.k, x: m.p.x, y: m.p.y, t }); return false;
    });
    if (burst.length) this.mons.push(...burst);
    if (this.fx.length > 80) this.fx.splice(0, this.fx.length - 80);
  }
  payday() { return Math.round(this.D.pay * (this.inc + this.towers.reduce((s, w) => s + (stats(w).pay || 0), 0)) * (this.tw.pay || 1)); }
  // small copy for the other phones
  snap() { return { l: this.lives, g: Math.floor(this.gold), i: this.inc, k: this.kills, w: this.towers.map(w => [w.k, w.c, w.r, w.u || '']) }; }
  // full copy so a refresh picks up exactly where it was
  save() { return { tick: this.tick, lives: this.lives, gold: this.gold, inc: this.inc, wave: this.wave, towers: this.towers, mons: this.mons, queue: this.queue, ch: this.ch, chAt: this.chAt, uid: this.uid, dead: this.dead, kills: this.kills }; }
  load(o) { Object.assign(this, o); this.aura(); return this; }
  fromSnap(s, tick) {
    this.tick = tick; this.wave = Math.max(0, Math.floor((tick - FIRST) / (WAVE / DT)) + 1);
    if (s) Object.assign(this, { lives: s.l, gold: s.g, inc: s.i, kills: s.k || 0, towers: s.w.map(([k, c, r, u]) => ({ k, c, r, u: typeof u === 'string' ? u : '', cd: 0, a: 0 })) }); this.aura();
    if (!this.lives) this.dead = true; return this;
  }
}

/* Bots: pick something to want, save up for it, buy it. */
export class Bot {
  constructor(board, skill) { this.b = board; this.next = 1; this.want = null; this.skill = skill; this.low = board.lives; }
  pick() {
    const b = this.b, R = Math.random, hurt = b.lives < this.low || b.mons.some(m => m.d > b.len * 0.65), n = b.wave; this.low = b.lives;
    const has = k => b.towers.filter(w => w.k === k).length, guns = b.towers.filter(w => w.k !== 'goldie');
    if (guns.length >= 2 && !has('scout') && n >= 3) return { k: 'scout' };
    if (guns.length >= 2 && !has('boomer')) return { k: 'boomer' };
    if (n >= 9 && !has('zapper')) return { k: 'zapper' };
    if (!hurt && guns.length >= 3 && n < 9 && has('goldie') < 2 && R() < 0.25) return { k: 'goldie' };
    if (!hurt && guns.length >= 3 && b.canBonus() && R() < 0.2) return { bonus: 1 };
    if (guns.length >= 4 && R() < 0.62) { const o = []; for (const w of guns) for (const c of 'abm') if (b.canUp(w, c)) o.push([b.upCost(w, c) * (0.6 + R()), w, c]); o.sort((x, y) => x[0] - y[0]); if (o.length) return { up: o[0][1], c: o[0][2] }; }
    const ks = guns.length < 2 ? ['popper', 'tack'] : n > 14 && has('scout') < 2 ? ['scout'] : ['popper', 'boomer', 'boomer', 'tack', 'poison', 'frosty', 'sniper', 'zapper', 'laser', 'fan', ...(has('banner') || guns.length < 4 ? [] : ['banner'])];
    return { k: ks[Math.floor(R() * ks.length)] };
  }
  think() {
    const b = this.b; if (b.dead || b.t < this.next) return;
    this.next = b.t + (0.8 + Math.random()) * this.skill;
    const w = this.want || (this.want = this.pick()); let ok = false;
    if (w.k) { const s = b.spots(w.k); if (!s.length) ok = true; else if (b.gold >= b.cost(w.k)) { const [, c, r] = s[Math.floor(Math.random() * Math.min(3, s.length))]; ok = b.build(w.k, c, r); } }
    else if (w.up) ok = !b.towers.includes(w.up) || !b.canUp(w.up, w.c) || b.upgrade(w.up, w.c);
    else { b.bonus(); ok = true; }
    if (ok || Math.random() < 0.04) this.want = null;
  }
}
