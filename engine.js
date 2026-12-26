/* Tower Wars rules. No drawing and no network in here, so phones, bots and tests all run the same game. */
export const COLS = 7, ROWS = 8, DT = 0.05, PAY = 10, WAVE = 18, FIRST = 100; // a round every 18 seconds, the first one 5 seconds in
export const MAPS = [
  [[1, -1], [1, 1], [5, 1], [5, 3], [1, 3], [1, 5], [5, 5], [5, 7]],
  [[5, -1], [5, 6], [3, 6], [3, 1], [1, 1], [1, 6]],
  [[1, -1], [1, 6], [5, 6], [5, 1], [3, 1], [3, 4]],
];
// blast: can break metal. sees: spots camo, and shows it to every tower
export const TOWERS = {
  popper: { name: 'Dart', info: 'Fast shots. Can\u2019t hurt metal', cost: 70, dmg: 5, rate: 2.2, range: 1.9 },
  boomer: { name: 'Cannon', info: 'Hits groups. Only one that breaks metal', cost: 140, dmg: 10, rate: 0.85, range: 1.8, splash: 0.85, blast: true },
  scout: { name: 'Scout', info: 'Spots camo so all your towers can hit it', cost: 90, dmg: 7, rate: 1, range: 2.3, sees: true },
  frosty: { name: 'Ice', info: 'Slows balloons down', cost: 110, dmg: 3, rate: 1, range: 1.7, splash: 0.8, slow: 0.55 },
  zapper: { name: 'Zap', info: 'Huge hits, great on blimps', cost: 230, dmg: 70, rate: 0.55, range: 3.1 },
  goldie: { name: 'Bank', info: 'Slowly pays you back in gold', cost: 160, pay: 11 },
};
export const MONSTERS = {
  goo: { hp: 20, spd: 0.9, hurt: 1, pop: 2 },
  runner: { hp: 24, spd: 1.7, hurt: 1, pop: 2 },
  camo: { hp: 28, spd: 1.05, hurt: 1, pop: 4 },
  brute: { hp: 82, spd: 0.65, hurt: 2, pop: 9 },
  boss: { hp: 600, spd: 0.42, hurt: 7, pop: 40 },
};
// solo goals; online rooms play medium until one castle is left
export const LEVELS = {
  easy: { name: 'Easy', goal: 20, hp: 0.92, gold: 130, pay: 1.1 },
  medium: { name: 'Medium', goal: 25, hp: 1, gold: 110, pay: 1 },
  hard: { name: 'Hard', goal: 30, hp: 0.95, gold: 100, pay: 1.1 },
};
// what comes in round n: [kind, how many]
const EARLY = [0, [['goo', 6]], [['goo', 10]], [['goo', 6], ['runner', 4]], [['goo', 16]], [['camo', 4], ['goo', 8]], [['runner', 10], ['goo', 8]], [['brute', 2], ['goo', 12]], [['camo', 7], ['runner', 8]], [['goo', 26], ['brute', 2]], [['boss', 1], ['goo', 10]]];
export function roundOf(n) {
  if (n < EARLY.length) return EARLY[n] || [];
  const o = [['goo', 8 + n]]; if (n % 2) o.push(['camo', Math.round(n * 0.6)]); else o.push(['runner', n]);
  if (n % 3) o.push(['brute', Math.round(n / 3.2)]); if (n % 5 === 0) o.push(['boss', Math.max(1, Math.round(n / 9))]); if (n > 17) o.push(['camo', n - 12], ['brute', Math.round((n - 14) / 2)]); return o;
}
export const NEWS = { 4: 'Camo is next! Build a Scout', 6: 'Metal is next! Build a Cannon', 9: 'A Blimp is next! Get Zap' };
export const TWISTS = [
  { name: 'Gold Rush', text: 'Everyone earns 50% more gold', pay: 1.5 },
  { name: 'Speed Day', text: 'Balloons move faster', spd: 1.12 },
  { name: 'Eagle Eyes', text: 'Towers see farther', range: 1.2 },
  { name: 'Glass Castle', text: 'Everyone has only 15 hearts', lives: 15 },
  { name: 'Big Sale', text: 'Towers cost 25% less', cost: 0.75 },
  { name: 'Tough Rubber', text: 'Balloons are tougher', hp: 1.15 },
];
const LV = [1, 2, 4.2], UP = [1.2, 2.8];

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
    const [, c, r] = this.spots('popper')[0]; this.towers.push({ k: 'popper', c, r, l: 0, cd: 0, a: Math.PI / 2 }); // everyone starts with one tower
  }
  // best free squares for a tower, best first
  spots(k) {
    const out = [], R = this.range({ k, l: 0 });
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (this.free(c, r)) {
      let n = 0; for (let d = 0; d < this.len; d += 0.5) { const p = this.pos(d); if ((p.x - c - 0.5) ** 2 + (p.y - r - 0.5) ** 2 <= R * R) n++; }
      out.push([k === 'goldie' ? -n : n, c, r]);
    }
    return out.sort((x, y) => y[0] - x[0]);
  }
  get t() { return this.tick * DT; }
  pos(d) {
    let s = this.seg[0]; for (const q of this.seg) if (d >= q.at) s = q;
    const k = Math.min(d - s.at, s.n); return { x: s.a + s.dx * k + 0.5, y: s.b + s.dy * k + 0.5, dx: s.dx };
  }
  cost(k) { return Math.round(TOWERS[k].cost * (this.tw.cost || 1) / 5) * 5; }
  upCost(w) { return w.l >= 2 ? 0 : Math.round(this.cost(w.k) * UP[w.l] / 5) * 5; }
  sellFor(w) { let v = this.cost(w.k); for (let i = 0; i < w.l; i++) v += Math.round(this.cost(w.k) * UP[i] / 5) * 5; return Math.round(v * 0.6 / 5) * 5; }
  range(w) { return ((TOWERS[w.k].range || 0) + w.l * 0.15) * (this.tw.range || 1); }
  at(c, r) { return this.towers.find(w => w.c === c && w.r === r); }
  free(c, r) { return c >= 0 && r >= 0 && c < COLS && r < ROWS && !this.road.has(c + ',' + r) && !this.at(c, r); }
  build(k, c, r) {
    const p = this.cost(k); if (this.dead || !this.free(c, r) || this.gold < p) return false;
    this.gold -= p; this.towers.push({ k, c, r, l: 0, cd: 0, a: 0 }); this.fx.push({ k: 'puff', x: c + 0.5, y: r + 0.5, t: this.t }); return true;
  }
  upgrade(w) { const p = this.upCost(w); if (this.dead || !p || this.gold < p) return false; this.gold -= p; w.l++; this.fx.push({ k: 'puff', x: w.c + 0.5, y: w.r + 0.5, t: this.t }); return true; }
  sell(w) { const i = this.towers.indexOf(w); if (this.dead || i < 0) return false; this.gold += this.sellFor(w); this.towers.splice(i, 1); return true; }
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
    for (const [k, n] of roundOf(this.wave + 2)) { const c = Math.max(1, Math.round(n * 0.6)); left += c; this.spawn(k, c, 0, Math.min(0.5, 9 / c)); }
    this.ch = { left, prize: this.prize(), lost: false }; return true;
  }
  tally(m, leaked) {
    const c = this.ch; if (m.src !== 0 || !c) return; c.left--; if (leaked) c.lost = true;
    if (c.left <= 0) { if (!c.lost) this.gold += c.prize; this.fx.push({ k: 'bonus', ok: !c.lost, n: c.prize, t: this.t }); this.ch = null; }
  }
  hit(m, dmg, slow) { m.hp -= dmg; if (slow) m.cold = this.t + 1.6; }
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
      const m = MONSTERS[q.k], hp = m.hp * hard(t) * this.D.hp * (this.tw.hp || 1);
      this.mons.push({ id: this.uid++, k: q.k, src: q.src, hp, max: hp, d: 0, cold: 0, seen: 0 }); return false;
    });
    for (const m of this.mons) {
      m.d += MONSTERS[m.k].spd * (this.tw.spd || 1) * (m.cold > t ? 0.5 : 1) * DT; m.p = this.pos(m.d);
      if (m.d >= this.len) {
        m.gone = true; const h = MONSTERS[m.k].hurt; this.lives = Math.max(0, this.lives - h); this.fx.push({ k: 'ouch', n: h, t });
        this.tally(m, true);
        if (!this.lives) { this.dead = true; this.mons = []; this.queue = []; return; }
      }
    }
    // Scouts light up camo for everyone
    const eyes = this.towers.filter(w => TOWERS[w.k].sees); for (const m of this.mons) if (m.k === 'camo' && !m.gone) for (const w of eyes) if ((m.p.x - w.c - 0.5) ** 2 + (m.p.y - w.r - 0.5) ** 2 <= this.range(w) ** 2) { m.seen = t + 2.5; break; }
    const hid = m => m.k === 'camo' && m.seen < t;
    for (const w of this.towers) {
      const T = TOWERS[w.k]; if (!T.rate || (w.cd -= DT) > 0) continue;
      const x = w.c + 0.5, y = w.r + 0.5, R = this.range(w) ** 2; let b = null;
      for (const m of this.mons) if (!m.gone && m.hp > 0 && !hid(m) && (T.blast || T.slow || m.k !== 'brute') && (m.p.x - x) ** 2 + (m.p.y - y) ** 2 <= R && (!b || (T.slow && b.cold > t && m.cold <= t) || (m.d > b.d && !(T.slow && m.cold > t && b.cold <= t)))) b = m;
      if (!b) { w.cd = 0; continue; }
      w.cd = 1 / T.rate; w.a = Math.atan2(b.p.y - y, b.p.x - x); w.shot = t;
      const dmg = T.dmg * LV[w.l];
      this.fx.push({ k: w.k, x, y, tx: b.p.x, ty: b.p.y, t });
      if (T.splash) { for (const m of this.mons) if ((m.p.x - b.p.x) ** 2 + (m.p.y - b.p.y) ** 2 <= T.splash ** 2 && !hid(m)) this.hit(m, m.k === 'brute' && !T.blast ? 0 : dmg, T.slow && m.k !== 'boss'); } else this.hit(b, dmg);
    }
    const burst = []; this.mons = this.mons.filter(m => {
      if (m.gone) return false; if (m.hp > 0) return true;
      this.gold += MONSTERS[m.k].pop; this.kills++; if (m.k === 'boss') for (let i = 0; i < 6; i++) { const k = i % 3 ? 'goo' : 'brute', hp = MONSTERS[k].hp * hard(t) * this.D.hp * (this.tw.hp || 1); if (m.src === 0 && this.ch) this.ch.left++; burst.push({ id: this.uid++, k, src: m.src, hp, max: hp, d: Math.max(0, m.d - i * 0.35), cold: 0, seen: 0, p: this.pos(Math.max(0, m.d - i * 0.35)) }); } this.tally(m); this.fx.push({ k: 'pop', m: m.k, x: m.p.x, y: m.p.y, t }); return false;
    });
    if (burst.length) this.mons.push(...burst);
    if (this.fx.length > 80) this.fx.splice(0, this.fx.length - 80);
  }
  payday() { return Math.round(this.D.pay * (this.inc + this.towers.reduce((s, w) => s + (w.k === 'goldie' ? TOWERS.goldie.pay * [1, 2.1, 4.4][w.l] : 0), 0)) * (this.tw.pay || 1)); }
  // small copy for the other phones
  snap() { return { l: this.lives, g: Math.floor(this.gold), i: this.inc, k: this.kills, w: this.towers.map(w => [w.k, w.c, w.r, w.l]) }; }
  // full copy so a refresh picks up exactly where it was
  save() { return { tick: this.tick, lives: this.lives, gold: this.gold, inc: this.inc, wave: this.wave, towers: this.towers, mons: this.mons, queue: this.queue, ch: this.ch, chAt: this.chAt, uid: this.uid, dead: this.dead, kills: this.kills }; }
  load(o) { Object.assign(this, o); return this; }
  fromSnap(s, tick) {
    this.tick = tick; this.wave = Math.max(0, Math.floor((tick - FIRST) / (WAVE / DT)) + 1);
    if (s) Object.assign(this, { lives: s.l, gold: s.g, inc: s.i, kills: s.k || 0, towers: s.w.map(([k, c, r, l]) => ({ k, c, r, l, cd: 0, a: 0 })) });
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
    const up = guns.filter(w => w.l < 2 && w.k !== 'frosty' && (w.k !== 'scout' || n > 12));
    if (up.length && guns.length >= 4 && R() < 0.6) { up.sort((x, y) => b.upCost(x) - b.upCost(y)); return { up: up[Math.floor(R() * Math.min(2, up.length))] }; }
    const ks = guns.length < 2 ? ['popper'] : n > 14 && has('scout') < 2 ? ['scout'] : ['popper', 'boomer', 'boomer', 'frosty', 'zapper', 'zapper'];
    return { k: ks[Math.floor(R() * ks.length)] };
  }
  think() {
    const b = this.b; if (b.dead || b.t < this.next) return;
    this.next = b.t + (0.8 + Math.random()) * this.skill;
    const w = this.want || (this.want = this.pick()); let ok = false;
    if (w.k) { const s = b.spots(w.k); if (!s.length) ok = true; else if (b.gold >= b.cost(w.k)) { const [, c, r] = s[Math.floor(Math.random() * Math.min(3, s.length))]; ok = b.build(w.k, c, r); } }
    else if (w.up) ok = !b.towers.includes(w.up) || w.up.l >= 2 || b.upgrade(w.up);
    else { b.bonus(); ok = true; }
    if (ok || Math.random() < 0.04) this.want = null;
  }
}
