/* Tower Wars rules. No drawing and no network in here, so phones, bots and tests all run the same game. */
export const COLS = 7, ROWS = 8, DT = 0.05, PAY = 10, WAVE = 15;
export const MAPS = [
  [[1, -1], [1, 1], [5, 1], [5, 3], [1, 3], [1, 5], [5, 5], [5, 7]],
  [[5, -1], [5, 6], [3, 6], [3, 1], [1, 1], [1, 6]],
  [[1, -1], [1, 6], [5, 6], [5, 1], [3, 1], [3, 4]],
];
export const TOWERS = {
  popper: { name: 'Dart', info: 'Fast shots, one balloon at a time', cost: 50, dmg: 5, rate: 2.4, range: 1.9 },
  boomer: { name: 'Cannon', info: 'Big blast that hits whole groups', cost: 110, dmg: 11, rate: 0.9, range: 1.9, splash: 0.9 },
  frosty: { name: 'Ice', info: 'Slows balloons down', cost: 80, dmg: 3, rate: 1.2, range: 1.8, splash: 0.8, slow: 0.5 },
  zapper: { name: 'Zap', info: 'Huge hits from far away', cost: 170, dmg: 52, rate: 0.55, range: 3.4 },
  goldie: { name: 'Bank', info: 'Makes you extra gold', cost: 100, pay: 7 },
};
export const MONSTERS = {
  goo: { name: 'Pack', info: '4 basic balloons', cost: 30, inc: 4, pack: 4, hp: 20, spd: 0.9, hurt: 1, from: 0 },
  runner: { name: 'Speedy', info: '3 fast balloons', cost: 50, inc: 6, pack: 3, hp: 26, spd: 1.7, hurt: 1, from: 15 },
  brute: { name: 'Tank', info: '1 tough balloon, breaks 3 hearts', cost: 120, inc: 15, pack: 1, hp: 170, spd: 0.65, hurt: 3, from: 30 },
  boss: { name: 'Blimp', info: '1 giant, breaks 8 hearts', cost: 350, inc: 44, pack: 1, hp: 750, spd: 0.5, hurt: 8, from: 100 },
  jam: { name: 'Freeze', info: 'Freezes their towers for 4 seconds', cost: 90, inc: 0, from: 30 },
};
export const TWISTS = [
  { name: 'Gold Rush', text: 'Everyone earns 50% more gold', pay: 1.5 },
  { name: 'Speed Day', text: 'Balloons move faster', spd: 1.25 },
  { name: 'Eagle Eyes', text: 'Towers see farther', range: 1.2 },
  { name: 'Glass Castle', text: 'Everyone has only 12 hearts', lives: 12 },
  { name: 'Big Sale', text: 'Towers cost 25% less', cost: 0.75 },
  { name: 'Tough Rubber', text: 'Balloons are tougher', hp: 1.3 },
];
const LV = [1, 2.1, 4.4], UP = [1.1, 2.4], JAM = 4;

export function setup(seed) { return { map: seed % MAPS.length, twist: Math.floor(seed / 7) % TWISTS.length }; }
export const hard = t => 1.4 * Math.exp(t / 140) * (t > 360 ? Math.exp((t - 360) / 70) : 1);

export class Board {
  constructor(seed) {
    const s = setup(seed); this.mapId = s.map; this.tw = TWISTS[s.twist]; this.twistId = s.twist;
    this.way = MAPS[s.map]; this.seg = []; this.len = 0; this.road = new Set();
    for (let i = 1; i < this.way.length; i++) {
      const [a, b] = this.way[i - 1], [c, d] = this.way[i], n = Math.abs(c - a) + Math.abs(d - b);
      this.seg.push({ a, b, dx: Math.sign(c - a), dy: Math.sign(d - b), n, at: this.len }); this.len += n;
      for (let k = 0; k <= n; k++) this.road.add((a + Math.sign(c - a) * k) + ',' + (b + Math.sign(d - b) * k));
    }
    this.tick = 0; this.lives = this.tw.lives || 20; this.gold = 150; this.inc = 40; this.wave = 0;
    this.towers = []; this.mons = []; this.queue = []; this.jam = 0; this.evs = []; this.fx = []; this.news = []; this.uid = 1; this.dead = false; this.kills = 0;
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
  ready(k) { return this.t >= MONSTERS[k].from; }
  send(k, to) {
    const m = MONSTERS[k]; if (this.dead || !this.ready(k) || this.gold < m.cost) return false;
    this.gold -= m.cost; this.inc += m.inc; this.evs.push({ to, k, n: 1 }); return true;
  }
  recv(k, src, n) {
    if (this.dead) return;
    if (k === 'loot') { this.gold += n; return; }
    for (let i = 0; i < n; i++) { if (k === 'jam') this.jam = Math.max(this.jam, this.t) + JAM; else this.spawn(k, MONSTERS[k].pack, src); }
  }
  spawn(k, n, src) {
    let at = this.t; for (const q of this.queue) if (q.src === src) at = Math.max(at, q.at);
    for (let i = 0; i < n; i++) this.queue.push({ k, src, at: at + (i + 1) * (k === 'runner' ? 0.35 : 0.5) });
  }
  hit(m, dmg, slow) { m.hp -= dmg; if (slow) m.cold = this.t + 1.6; }
  step() {
    if (this.dead) { this.tick++; return; }
    this.tick++; const t = this.t;
    this.gold += this.payday() / PAY * DT;
    if (this.tick % (WAVE / DT) === 60) {
      const w = ++this.wave;
      this.spawn('goo', 4 + Math.floor(w * 0.5), -1);
      if (w % 3 === 0) this.spawn('runner', 2 + Math.floor(w / 3), -1);
      if (w % 4 === 0) this.spawn('brute', Math.ceil(w / 8), -1);
      if (w % 10 === 0) this.spawn('boss', 1, -1);
    }
    if (this.queue.length) this.queue = this.queue.filter(q => {
      if (q.at > t) return true;
      const m = MONSTERS[q.k], hp = m.hp * hard(t) * (this.tw.hp || 1);
      this.mons.push({ id: this.uid++, k: q.k, src: q.src, hp, max: hp, d: 0, cold: 0 }); return false;
    });
    for (const m of this.mons) {
      m.d += MONSTERS[m.k].spd * (this.tw.spd || 1) * (m.cold > t ? 0.5 : 1) * DT; m.p = this.pos(m.d);
      if (m.d >= this.len) {
        m.gone = true; const h = MONSTERS[m.k].hurt; this.lives = Math.max(0, this.lives - h); this.fx.push({ k: 'ouch', n: h, t });
        if (m.src >= 0) this.evs.push({ to: m.src, k: 'loot', n: h * 12 });
        if (!this.lives) { this.dead = true; this.mons = []; this.queue = []; return; }
      }
    }
    if (t >= this.jam) for (const w of this.towers) {
      const T = TOWERS[w.k]; if (!T.rate || (w.cd -= DT) > 0) continue;
      const x = w.c + 0.5, y = w.r + 0.5, R = this.range(w) ** 2; let b = null;
      for (const m of this.mons) if (!m.gone && m.hp > 0 && (m.p.x - x) ** 2 + (m.p.y - y) ** 2 <= R && (!b || (T.slow && b.cold > t && m.cold <= t) || (m.d > b.d && !(T.slow && m.cold > t && b.cold <= t)))) b = m;
      if (!b) { w.cd = 0; continue; }
      w.cd = 1 / T.rate; w.a = Math.atan2(b.p.y - y, b.p.x - x); w.shot = t;
      const dmg = T.dmg * LV[w.l];
      this.fx.push({ k: w.k, x, y, tx: b.p.x, ty: b.p.y, t });
      if (T.splash) { for (const m of this.mons) if ((m.p.x - b.p.x) ** 2 + (m.p.y - b.p.y) ** 2 <= T.splash ** 2) this.hit(m, dmg, T.slow); } else this.hit(b, dmg);
    }
    this.mons = this.mons.filter(m => {
      if (m.gone) return false; if (m.hp > 0) return true;
      this.gold += { goo: 2, runner: 3, brute: 9, boss: 40 }[m.k]; this.kills++; this.fx.push({ k: 'pop', m: m.k, x: m.p.x, y: m.p.y, t }); return false;
    });
    if (this.fx.length > 80) this.fx.splice(0, this.fx.length - 80);
  }
  payday() { return Math.round((this.inc + this.towers.reduce((s, w) => s + (w.k === 'goldie' ? TOWERS.goldie.pay * [1, 2.1, 4.4][w.l] : 0), 0)) * (this.tw.pay || 1)); }
  // small copy for the other phones
  snap() { return { l: this.lives, g: Math.floor(this.gold), i: this.inc, k: this.kills, w: this.towers.map(w => [w.k, w.c, w.r, w.l]) }; }
  // full copy so a refresh picks up exactly where it was
  save() { return { tick: this.tick, lives: this.lives, gold: this.gold, inc: this.inc, wave: this.wave, towers: this.towers, mons: this.mons, queue: this.queue, jam: this.jam, evs: this.evs, uid: this.uid, dead: this.dead, kills: this.kills }; }
  load(o) { Object.assign(this, o); return this; }
  fromSnap(s, tick) {
    this.tick = tick; this.wave = Math.max(0, Math.floor((tick - 60) / (WAVE / DT)) + 1);
    if (s) Object.assign(this, { lives: s.l, gold: s.g, inc: s.i, kills: s.k || 0, towers: s.w.map(([k, c, r, l]) => ({ k, c, r, l, cd: 0, a: 0 })) });
    if (!this.lives) this.dead = true; return this;
  }
}

/* Bots: pick something to want, save up for it, buy it. */
export class Bot {
  constructor(board, skill) { this.b = board; this.next = 1; this.want = null; this.skill = skill; this.low = board.lives; }
  pick() {
    const b = this.b, R = Math.random, scared = b.lives < this.low || b.mons.some(m => m.d > b.len * 0.65); this.low = b.lives;
    const guns = b.towers.filter(w => w.k !== 'goldie'), gold = b.towers.length - guns.length;
    if (!scared && guns.length >= 3 && b.t < 200 && gold < 3 && R() < 0.35) return { k: 'goldie' };
    if (!scared && guns.length >= 3 && R() < 0.42) { const o = Object.keys(MONSTERS).filter(k => b.ready(k)); return { send: o[Math.floor(R() * o.length)] }; }
    const up = b.towers.filter(w => w.l < 2);
    if (up.length && guns.length >= 4 && R() < 0.65) { up.sort((x, y) => b.upCost(x) - b.upCost(y)); return { up: up[Math.floor(R() * Math.min(3, up.length))] }; }
    const ks = guns.length < 2 ? ['popper'] : ['popper', 'boomer', 'boomer', 'frosty', 'zapper', 'zapper'];
    return { k: ks[Math.floor(R() * ks.length)] };
  }
  think(foes) {
    const b = this.b; if (b.dead || b.t < this.next) return;
    this.next = b.t + (0.8 + Math.random()) * this.skill;
    const w = this.want || (this.want = this.pick()); let ok = false;
    if (w.k) { const s = b.spots(w.k); if (!s.length) ok = true; else if (b.gold >= b.cost(w.k)) { const [, c, r] = s[Math.floor(Math.random() * Math.min(4, s.length))]; ok = b.build(w.k, c, r); } }
    else if (w.up) ok = !b.towers.includes(w.up) || w.up.l >= 2 || b.upgrade(w.up);
    else ok = !foes.length || b.send(w.send, foes[Math.floor(Math.random() * foes.length)]);
    if (ok || Math.random() < 0.04) this.want = null;
  }
}
