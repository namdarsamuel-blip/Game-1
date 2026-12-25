import { Board, Bot, TOWERS, MONSTERS, COLS, ROWS, DT, PAY } from './engine.js';
import { Painter, icon, hero } from './art.js';

const app = document.getElementById('app'), $ = s => app.querySelector(s), $$ = s => [...app.querySelectorAll(s)];
const NAMES = ['Rocky', 'Pickles', 'Turbo', 'Waffles', 'Bruno'];
const mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('tw_' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('tw_' + k, JSON.stringify(v)); } catch {} } };
const svg = { heart: '<svg viewBox="0 0 24 24"><path d="M12 21C4 15 2 11 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 3-2 7-10 13z" fill="#ff5a4f" stroke="#22143f" stroke-width="2"/></svg>', coin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#ffd23f" stroke="#22143f" stroke-width="2"/><circle cx="12" cy="12" r="5" fill="none" stroke="#b97a00" stroke-width="2"/></svg>' };
const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const put = (el, v) => { if (el && el._v !== v) { el._v = v; el.textContent = v; } };
let G = null, foes = mem.get('foes', 3);

function home() {
  G = null; const r = mem.get('rec', { wins: 0, games: 0, best: 0 });
  app.innerHTML = `<div class="home"><canvas></canvas><h1>Tower Wars</h1><p class="tag">Build towers. Send monsters.<br>Last castle standing wins.</p>
    <div class="pick">${[1, 3, 5].map(n => `<button data-n="${n}" class="${n === foes ? 'on' : ''}">${n} ${n > 1 ? 'bots' : 'bot'}</button>`).join('')}</div>
    <button class="big" data-a="play">Play</button>
    <div class="rec"><div><b>${r.wins}</b>Wins</div><div><b>${r.games}</b>Games</div><div><b>${clock(r.best)}</b>Longest</div></div></div>`;
  hero($('canvas'));
}

function play() {
  const seed = Math.floor(Math.random() * 1e9), n = foes + 1;
  const boards = Array.from({ length: n }, () => new Board(seed));
  G = { boards, me: boards[0], names: ['You', ...NAMES.slice(0, foes)], ai: boards.map((b, i) => i ? new Bot(b, 1.25) : null), out: [], aim: 1, tool: null, sel: null, news: [], last: performance.now(), acc: 0, over: 0 };
  app.innerHTML = `<div class="foes">${G.names.slice(1).map((x, i) => `<button class="foe" data-aim="${i + 1}"><span>${x}</span><b></b></button>`).join('')}</div>
    <div class="bar"><span>${svg.heart}<i id="lv" style="font-style:normal"></i></span><span>${svg.coin}<i id="gd" style="font-style:normal"></i></span><span><small>Payday</small><i id="pay" style="font-style:normal"></i></span><span><small>in</small><i id="sec" style="font-style:normal"></i></span></div>
    <div class="news" id="news"></div><div class="field"><canvas></canvas></div>
    <div class="lab" id="lab1"></div><div class="cards build" id="build"></div>
    <div class="lab" id="lab2"></div><div class="cards attack" id="attack">${Object.keys(MONSTERS).map(k => card(k, MONSTERS[k].name, 'data-send')).join('')}</div>`;
  G.paint = new Painter($('.field canvas'), G.me); $$('#attack canvas').forEach(c => icon(c, c.dataset.i)); drawBuild(); fit();
  say(G.me.tw.name + ': ' + G.me.tw.text, 7); hud();
}
const card = (k, name, attr) => `<button class="card" ${attr}="${k}"><canvas data-i="${k}"></canvas><span>${name}</span><b></b></button>`;
function drawBuild() {
  const el = $('#build'), w = G.sel;
  el.className = 'cards build' + (w ? ' two' : '');
  el.innerHTML = w ? '<button class="card" data-a="up"><span></span><b></b></button><button class="card" data-a="sell"><span>Sell</span><b></b></button><button class="card" data-a="close"><span>Done</span></button>' : Object.keys(TOWERS).map(k => card(k, TOWERS[k].name, 'data-tool')).join('');
  $$('#build canvas').forEach(c => icon(c, c.dataset.i));
}
function say(t, s = 3) { G.news.push({ t, s }); if (G.news.length > 3) G.news.splice(1, 1); }
function fit() { if (!G || !G.paint) return; const f = $('.field'); G.paint.size(f.clientWidth, f.clientHeight); }

function hud() {
  const b = G.me;
  put($('#lv'), b.lives); put($('#gd'), Math.floor(b.gold)); put($('#pay'), '+' + b.payday()); put($('#sec'), Math.ceil(PAY - b.t % PAY));
  $$('.foe').forEach(e => { const i = +e.dataset.aim, q = G.boards[i]; put(e.querySelector('b'), q.dead ? 'Out' : '♥ ' + q.lives); e.className = 'foe' + (q.dead ? ' out' : i === G.aim ? ' on' : ''); });
  put($('#lab2'), 'Attack ' + G.names[G.aim] + ': tap a monster to send it');
  if (G.sel) {
    const w = G.sel, up = b.upCost(w), e = $('[data-a=up]'); put($('#lab1'), TOWERS[w.k].name + ' level ' + (w.l + 1));
    put(e.querySelector('span'), up ? 'Upgrade' : 'Top level'); put(e.querySelector('b'), up || "Max"); e.classList.toggle('poor', !up || b.gold < up); put($('[data-a=sell] b'), '+' + b.sellFor(w));
  } else {
    put($('#lab1'), G.tool ? 'Now tap a white square to build it' : 'Build: pick a tower, then tap the map');
    $$('[data-tool]').forEach(e => { const k = e.dataset.tool, c = b.cost(k); put(e.querySelector('b'), c); e.classList.toggle('poor', b.gold < c); e.classList.toggle('on', G.tool === k); });
  }
  $$('[data-send]').forEach(e => { const m = MONSTERS[e.dataset.send], ok = b.ready(e.dataset.send); put(e.querySelector('b'), ok ? m.cost : 'at ' + clock(m.from)); e.classList.toggle('poor', !ok || b.gold < m.cost); });
}

function step() {
  const B = G.boards;
  B.forEach((b, i) => { b.step(); if (G.ai[i]) G.ai[i].think(B.map((_, j) => j).filter(j => j !== i && !B[j].dead)); });
  B.forEach((b, i) => {
    for (const e of b.evs) {
      B[e.to].recv(e.k, i, e.n);
      if (!e.to) say(e.k === 'loot' ? 'You stole ' + e.n + ' gold from ' + G.names[i] + '!' : e.k === 'jam' ? G.names[i] + ' jammed your towers!' : G.names[i] + ' sent you a ' + MONSTERS[e.k].name + '!', 2);
    }
    b.evs = [];
  });
  B.forEach((b, i) => { if (b.dead && !G.out.includes(i)) { G.out.push(i); if (i) say(G.names[i] + ' is out!', 3); if (i === G.aim) aimNext(); } });
  if (!G.over && (B[0].dead || G.out.length >= B.length - 1)) { G.over = B[0].t; G.won = !B[0].dead; setTimeout(end, 900); }
}
function aimNext() { const n = G.boards.length; for (let k = 1; k < n; k++) { const j = (G.aim + k) % n; if (j && !G.boards[j].dead) { G.aim = j; return; } } }

function end() {
  if (!G || !G.over) return;
  const r = mem.get('rec', { wins: 0, games: 0, best: 0 }); r.games++; if (G.won) r.wins++; r.best = Math.max(r.best, Math.floor(G.over)); mem.set('rec', r);
  const live = G.boards.map((_, i) => i).filter(i => !G.out.includes(i)).sort((a, b) => G.boards[b].lives - G.boards[a].lives), order = [...live, ...[...G.out].reverse()], T = G.over, N = G.names, B = G.boards;
  G = null;
  app.innerHTML = `<div class="end"><h1>${B[0].dead ? 'You lost!' : 'You win!'}</h1><p class="tag">You lasted ${clock(T)} and popped ${B[0].kills} monsters</p>
    <div class="list">${order.map((i, n) => `<div class="line${i ? '' : ' me'}"><b>${n + 1}</b><span>${N[i]}</span><span>${B[i].dead ? 'Out' : '♥ ' + B[i].lives}</span></div>`).join('')}</div>
    <button class="big" data-a="play">Play again</button><button class="big" data-a="home" style="background:#fff">Home</button></div>`;
}

function loop(now) {
  requestAnimationFrame(loop); if (!G) return;
  G.acc += Math.min(0.25, (now - G.last) / 1000); G.last = now;
  while (G.acc >= DT) { G.acc -= DT; if (!G.over) step(); }
  if (G.sel && !G.me.towers.includes(G.sel)) { G.sel = null; drawBuild(); }
  G.paint.draw(G.sel, !!G.tool);
  if (now - (G.hudAt || 0) > 90) {
    G.hudAt = now; hud();
    if (!G.said || now > G.said) { const m = G.news.shift(); put($('#news'), m ? m.t : ''); G.said = m ? now + m.s * 1000 : 0; }
  }
}

app.addEventListener('pointerdown', e => {
  const el = e.target.closest('button,canvas'); if (!el) return;
  const d = el.dataset;
  if (d.n) { foes = +d.n; mem.set('foes', foes); $$('.pick button').forEach(b => b.classList.toggle('on', b === el)); return; }
  if (d.a === 'play') { e.preventDefault(); return play(); }
  if (d.a === 'home') { e.preventDefault(); return home(); }
  if (!G) return;
  const b = G.me;
  if (d.aim) { if (!G.boards[+d.aim].dead) G.aim = +d.aim; }
  else if (d.tool) { G.tool = G.tool === d.tool ? null : d.tool; }
  else if (d.send) { if (!G.boards[G.aim].dead && b.send(d.send, G.aim)) say('You sent ' + (d.send === 'jam' ? 'a Jam' : 'a ' + MONSTERS[d.send].name) + ' to ' + G.names[G.aim], 1.5); }
  else if (d.a === 'up') b.upgrade(G.sel);
  else if (d.a === 'sell') { b.sell(G.sel); G.sel = null; drawBuild(); }
  else if (d.a === 'close') { G.sel = null; drawBuild(); }
  else if (el.closest('.field')) {
    const q = el.getBoundingClientRect(), c = Math.floor((e.clientX - q.left) / q.width * COLS), r = Math.floor((e.clientY - q.top) / q.height * ROWS), w = b.at(c, r), had = G.sel;
    if (w) { G.sel = w; G.tool = null; } else { G.sel = null; if (G.tool && b.build(G.tool, c, r) && b.gold < b.cost(G.tool)) G.tool = null; }
    if (had !== G.sel) drawBuild();
  }
  hud();
});
addEventListener('resize', fit);
document.addEventListener('visibilitychange', () => { if (G) G.last = performance.now(); });
document.fonts.load('700 20px Fredoka').finally(() => { home(); requestAnimationFrame(loop); });
window.TW = { get G() { return G; }, step };
