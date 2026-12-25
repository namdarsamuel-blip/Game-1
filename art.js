/* All the drawings, made with code. One unit = one tile. */
import { COLS, ROWS, MONSTERS } from './engine.js';
const INK = '#22143f', T = Math.PI * 2;
const COL = { popper: '#35b6ff', boomer: '#ff7a3c', frosty: '#8fe9ff', zapper: '#b06bff', goldie: '#ffd23f', goo: '#5fdc4f', runner: '#ff5fa2', brute: '#a0693d', boss: '#e2342f', jam: '#ff9f2e' };
const circ = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, T); };
const both = (g, f, w = 0.05) => { g.fillStyle = f; g.fill(); g.lineWidth = w; g.strokeStyle = INK; g.stroke(); };
function eyes(g, x, y, s, a = 0, mad) {
  for (const k of [-1, 1]) {
    circ(g, x + k * s * 1.15, y, s); g.fillStyle = '#fff'; g.fill(); g.lineWidth = s * 0.28; g.strokeStyle = INK; g.stroke();
    circ(g, x + k * s * 1.15 + Math.cos(a) * s * 0.4, y + Math.sin(a) * s * 0.4, s * 0.5); g.fillStyle = INK; g.fill();
    if (mad) { g.beginPath(); g.moveTo(x + k * s * 2.3, y - s * 1.7); g.lineTo(x + k * s * 0.2, y - s * 0.75); g.lineWidth = s * 0.55; g.lineCap = 'round'; g.stroke(); }
  }
}
export function tower(g, k, l = 0, a = 1.57, kick = 0) {
  g.save(); g.lineJoin = 'round';
  g.fillStyle = 'rgba(34,20,63,.25)'; g.beginPath(); g.ellipse(0, 0.33, 0.38, 0.13, 0, 0, T); g.fill();
  if (k === 'goldie') {
    g.beginPath(); g.ellipse(0, 0.08, 0.33, 0.29, 0, 0, T); both(g, '#ff9fc6');
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.12, -0.17); g.lineTo(s * 0.27, -0.34); g.lineTo(s * 0.29, -0.08); both(g, '#ff9fc6'); }
    eyes(g, 0, 0, 0.07, 1.57); g.beginPath(); g.ellipse(0, 0.16, 0.12, 0.08, 0, 0, T); both(g, '#ff6ea6', 0.035);
    circ(g, 0, -0.32, 0.11); both(g, COL.goldie, 0.04);
  } else {
    if (k !== 'zapper') { g.save(); g.rotate(a); g.translate(-kick * 0.1, 0); const w = k === 'boomer' ? 0.2 : 0.13; g.beginPath(); g.rect(0.12, -w, 0.32, w * 2); both(g, k === 'frosty' ? '#dff8ff' : '#5b4b8a'); g.restore(); }
    if (k === 'boomer') { g.beginPath(); g.roundRect(-0.31, -0.29, 0.62, 0.6, 0.16); }
    else if (k === 'zapper') { g.beginPath(); g.moveTo(0, -0.42); g.lineTo(0.33, 0.3); g.lineTo(-0.33, 0.3); g.closePath(); }
    else circ(g, 0, 0, 0.31);
    both(g, COL[k]);
    if (k === 'zapper') { circ(g, 0, -0.38, 0.1 + kick * 0.05); both(g, kick > 0.3 ? '#fff' : '#fff27a', 0.04); }
    if (k === 'frosty') { g.strokeStyle = '#fff'; g.lineWidth = 0.05; for (let i = 0; i < 3; i++) { const q = i * T / 6; g.beginPath(); g.moveTo(Math.cos(q) * 0.24, -0.28 + Math.sin(q) * 0.12); g.lineTo(-Math.cos(q) * 0.24, -0.28 - Math.sin(q) * 0.12); g.stroke(); } }
    eyes(g, 0, k === 'zapper' ? 0.1 : 0, 0.09, a, k === 'boomer');
  }
  for (let i = 0; i < l; i++) { const x = l === 1 ? 0 : i ? 0.13 : -0.13; g.beginPath(); for (let q = 0; q < 10; q++) { const r = q % 2 ? 0.055 : 0.12; g.lineTo(x + Math.sin(q * T / 10) * r, 0.36 - Math.cos(q * T / 10) * r); } g.closePath(); both(g, '#ffd23f', 0.03); }
  g.restore();
}
export function monster(g, k, t = 0, cold = false, face = 1.57) {
  g.save(); g.lineJoin = 'round'; const f = cold ? '#9fe6ff' : COL[k], b = Math.sin(t * (k === 'runner' ? 16 : 8));
  if (k === 'goo') { g.scale(1 + b * 0.08, 1 - b * 0.08); g.beginPath(); g.moveTo(-0.24, 0.17); g.bezierCurveTo(-0.28, -0.3, 0.28, -0.3, 0.24, 0.17); g.closePath(); both(g, f); eyes(g, 0, -0.03, 0.07, face); }
  if (k === 'runner') { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.08, 0.1); g.lineTo(s * 0.12 + b * s * 0.08, 0.28); g.lineWidth = 0.07; g.strokeStyle = INK; g.stroke(); } g.beginPath(); g.ellipse(0, -0.02, 0.17, 0.21, 0, 0, T); both(g, f); g.beginPath(); g.moveTo(0, -0.2); g.lineTo(0.06, -0.36); g.lineTo(-0.08, -0.22); both(g, '#ffd23f', 0.03); eyes(g, 0, -0.04, 0.065, face); }
  if (k === 'brute') { g.translate(0, b * 0.02); g.beginPath(); g.roundRect(-0.3, -0.28, 0.6, 0.56, 0.14); both(g, f, 0.06); g.beginPath(); g.moveTo(-0.13, 0.15); g.lineTo(0.13, 0.15); g.lineWidth = 0.05; g.stroke(); eyes(g, 0, -0.04, 0.08, face, true); }
  if (k === 'boss') { g.translate(0, b * 0.02); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 0.12, -0.28); g.lineTo(s * 0.36, -0.52); g.lineTo(s * 0.33, -0.16); both(g, '#fff3d6'); } circ(g, 0, 0, 0.39); both(g, f, 0.06); eyes(g, 0, -0.07, 0.1, face, true); g.beginPath(); g.moveTo(-0.2, 0.14); for (let i = 0; i < 5; i++) g.lineTo(-0.2 + i * 0.1, i % 2 ? 0.24 : 0.14); g.closePath(); both(g, '#fff', 0.03); }
  if (k === 'jam') { g.beginPath(); g.roundRect(-0.23, -0.16, 0.46, 0.44, 0.1); both(g, f); g.beginPath(); g.rect(-0.26, -0.3, 0.52, 0.15); both(g, '#fff'); eyes(g, 0, 0.05, 0.07, 1.57, true); }
  g.restore();
}
function castle(g, hurt) {
  g.save(); g.lineJoin = 'round'; if (hurt) g.translate(Math.sin(hurt * 40) * 0.05, 0);
  g.beginPath(); g.moveTo(-0.42, 0.42); g.lineTo(-0.42, -0.4); for (const [x, y] of [[-0.24, -0.4], [-0.24, -0.24], [-0.1, -0.24], [-0.1, -0.4], [0.1, -0.4], [0.1, -0.24], [0.24, -0.24], [0.24, -0.4], [0.42, -0.4], [0.42, 0.42]]) g.lineTo(x, y);
  g.closePath(); both(g, hurt ? '#ff8d84' : '#ffd23f', 0.06); g.beginPath(); g.moveTo(-0.13, 0.42); g.lineTo(-0.13, 0.25); g.arc(0, 0.25, 0.13, Math.PI, 0); g.lineTo(0.13, 0.42); both(g, '#8a4b2a'); eyes(g, 0, -0.03, 0.08, 1.57); g.restore();
}
const LOOK = [['#8be04e', '#7fd543', '#f3d08a', '#d9ab5a'], ['#ffe08a', '#ffd979', '#d98f5c', '#b46d3e'], ['#d6f0ff', '#c6e8fb', '#a9b6d9', '#8291bd']];
export function icon(cv, k) { const p = 3; cv.width = cv.height = 34 * p; const g = cv.getContext('2d'); g.translate(17 * p, 18 * p); const s = (MONSTERS[k] ? (k === 'boss' ? 32 : 44) : 35) * p; g.scale(s, s); MONSTERS[k] ? monster(g, k, 0) : tower(g, k, 0, k === 'zapper' ? 1.57 : -0.5); }
export function hero(cv) { const p = 3; cv.width = 260 * p; cv.height = 120 * p; const g = cv.getContext('2d'); g.scale(p, p); const at = (x, y, s, f) => { g.save(); g.translate(x, y); g.scale(s, s); f(); g.restore(); }; at(130, 60, 112, () => castle(g)); at(52, 74, 74, () => tower(g, 'popper', 2, 0.2)); at(208, 74, 74, () => tower(g, 'boomer', 1, 2.9)); at(16, 96, 52, () => monster(g, 'goo', 0, false, 0)); at(244, 96, 52, () => monster(g, 'runner', 0, false, 3)); }

export class Painter {
  constructor(cv, b) { this.cv = cv; this.g = cv.getContext('2d'); this.b = b; }
  size(w, h) {
    const u = Math.max(20, Math.floor(Math.min(w / COLS, h / ROWS))), p = Math.min(3, devicePixelRatio || 1); if (u === this.u && p === this.p) return;
    this.u = u; this.p = p; this.cv.width = u * COLS * p; this.cv.height = u * ROWS * p; this.cv.style.width = u * COLS + 'px'; this.cv.style.height = u * ROWS + 'px';
    const bg = this.bg = document.createElement('canvas'); bg.width = this.cv.width; bg.height = this.cv.height; const g = bg.getContext('2d'); g.scale(u * p, u * p);
    const [a, b, road, edge] = LOOK[this.b.mapId];
    for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) { g.fillStyle = (c + r) % 2 ? a : b; g.fillRect(c, r, 1.01, 1.01); }
    g.lineCap = g.lineJoin = 'round';
    for (const [w, s] of [[0.92, edge], [0.76, road]]) { g.beginPath(); this.b.way.forEach(([c, r]) => g.lineTo(c + 0.5, r + 0.5)); g.lineWidth = w; g.strokeStyle = s; g.stroke(); }
  }
  draw(sel, picking) {
    const { g, b, u, p } = this, t = b.t; if (!this.bg) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.bg, 0, 0); g.scale(u * p, u * p);
    if (picking) for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) if (b.free(c, r)) { g.beginPath(); g.roundRect(c + 0.1, r + 0.1, 0.8, 0.8, 0.16); g.fillStyle = 'rgba(255,255,255,.38)'; g.fill(); }
    if (sel && b.range(sel) > 0.5) { circ(g, sel.c + 0.5, sel.r + 0.5, b.range(sel)); g.fillStyle = 'rgba(255,255,255,.3)'; g.fill(); g.lineWidth = 0.05; g.strokeStyle = '#fff'; g.stroke(); }
    const ouch = b.fx.find(f => f.k === 'ouch' && t - f.t < 0.35), [ex, ey] = b.way[b.way.length - 1];
    const jam = t < b.jam;
    for (const w of [...b.towers].sort((x, y) => x.r - y.r)) {
      const fresh = b.fx.find(f => f.k === 'puff' && f.x === w.c + 0.5 && f.y === w.r + 0.5 && t - f.t < 0.25);
      g.save(); g.translate(w.c + 0.5, w.r + 0.5); const s = 1 + (fresh ? 0.3 * (1 - (t - fresh.t) / 0.25) : 0); g.scale(s, s);
      tower(g, w.k, w.l, w.shot ? w.a : 1.57, Math.max(0, 1 - (t - (w.shot || -9)) / 0.18));
      if (jam && w.k !== 'goldie') { g.beginPath(); g.ellipse(0, -0.02, 0.38, 0.33, 0, 0, T); g.fillStyle = 'rgba(255,120,30,.72)'; g.fill(); }
      g.restore();
    }
    g.save(); g.translate(ex + 0.5, ey + 0.5); castle(g, ouch ? t - ouch.t + 0.01 : 0); g.restore();
    for (const m of [...b.mons].sort((x, y) => x.d - y.d)) {
      const q = m.p || b.pos(m.d), s = 1 + (m.id % 5) * 0.02; g.save(); g.translate(q.x + ((m.id % 3) - 1) * 0.07, q.y); g.scale(s, s);
      monster(g, m.k, t + m.id, m.cold > t, q.dx > 0 ? 0 : q.dx < 0 ? Math.PI : 1.57);
      if (m.hp < m.max) { const y = m.k === 'boss' ? -0.6 : -0.42; g.fillStyle = INK; g.fillRect(-0.27, y, 0.54, 0.12); g.fillStyle = m.src >= 0 ? '#ff5a4f' : '#5fe04f'; g.fillRect(-0.24, y + 0.03, 0.48 * Math.max(0, m.hp / m.max), 0.06); }
      g.restore();
    }
    for (const f of b.fx) {
      const q = t - f.t; if (q < 0) continue;
      if (f.k === 'popper' && q < 0.1) { const z = q / 0.1; circ(g, f.x + (f.tx - f.x) * z, f.y + (f.ty - f.y) * z, 0.08); both(g, '#fff', 0.03); }
      if (f.k === 'zapper' && q < 0.16) { g.beginPath(); g.moveTo(f.x, f.y - 0.38); for (let i = 1; i < 5; i++) g.lineTo(f.x + (f.tx - f.x) * i / 5 + (i % 2 ? 0.12 : -0.12), f.y - 0.38 + (f.ty - f.y + 0.38) * i / 5); g.lineTo(f.tx, f.ty); g.lineWidth = 0.14; g.strokeStyle = '#7a35d8'; g.stroke(); g.lineWidth = 0.06; g.strokeStyle = '#fff9b0'; g.stroke(); }
      if ((f.k === 'boomer' || f.k === 'frosty') && q < 0.3) { g.globalAlpha = 1 - q / 0.3; circ(g, f.tx, f.ty, 0.25 + q * 2); g.fillStyle = f.k === 'boomer' ? '#ffb03b' : '#e4fbff'; g.fill(); g.globalAlpha = 1; }
      if (f.k === 'pop' && q < 0.3) { g.globalAlpha = 1 - q / 0.3; for (let i = 0; i < 6; i++) { circ(g, f.x + Math.cos(i * T / 6) * q * 1.8, f.y + Math.sin(i * T / 6) * q * 1.8, 0.08); g.fillStyle = COL[f.m]; g.fill(); } g.globalAlpha = 1; }
      if (f.k === 'pay' && q < 1.2) { g.font = '700 .5px Fredoka,sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 0.14; g.strokeStyle = INK; const x = Math.min(COLS - 1, Math.max(1, ex + 0.5)), y = ey - 0.15 - q * 0.4; g.strokeText('+' + f.n, x, y); g.fillStyle = '#ffd23f'; g.fillText('+' + f.n, x, y); }
    }
  }
}
