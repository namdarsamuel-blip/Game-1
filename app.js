import { Board, Bot, TOWERS, MONSTERS, COLS, ROWS, DT, PAY } from './engine.js';
import { Painter, icon, hero } from './art.js';
import { rpc, serverNow } from './net.js';

const app = document.getElementById('app'), $ = s => app.querySelector(s), $$ = s => [...app.querySelectorAll(s)];
const BOTS = ['Rocky', 'Pickles', 'Turbo', 'Waffles', 'Bruno'], GHOST = 12;
const mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('tw_' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('tw_' + k, JSON.stringify(v)); } catch {} } };
const svg = { heart: '<svg viewBox="0 0 24 24"><path d="M12 21C4 15 2 11 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 3-2 7-10 13z" fill="#ff5a4f" stroke="#22143f" stroke-width="2"/></svg>', coin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#ffd23f" stroke="#22143f" stroke-width="2"/><circle cx="12" cy="12" r="5" fill="none" stroke="#b97a00" stroke-width="2"/></svg>' };
const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const put = (el, v) => { if (el && el._v !== v) { el._v = v; el.textContent = v; } };
const codeHTML = c => [...c].map(x => /\d/.test(x) ? `<i>${x}</i>` : x).join('');
let SID = mem.get('sid', ''); if (!SID) { SID = Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join(''); mem.set('sid', SID); }

let G = null;          // the match on screen
let R = null;          // the online room: { code, r: last reply, last, out, pend, view }
let busy = false;

/* ---------- home ---------- */
function home(msg = '') {
  G = null; R = null; busy = false;
  const inv = (new URLSearchParams(location.search).get('r') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5), rec = mem.get('rec', { wins: 0, games: 0, best: 0 });
  const invited = inv.length === 5;
  app.innerHTML = `<div class="home"><canvas></canvas><h1>Tower Wars</h1><p class="tag">Build towers. Send monsters.<br>Last castle standing wins.</p>
    <input id="name" maxlength="8" placeholder="Your name" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" value="${esc(mem.get('name', ''))}">
    ${invited ? `<button class="big" data-a="join">Join room ${inv}</button>` : '<button class="big" data-a="create">Play with friends</button>'}
    <div class="joinrow"${invited ? ' hidden' : ''}><input id="code" maxlength="5" placeholder="Room code" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" value="${inv}"><button data-a="join">Join</button></div>
    <p class="msg" id="msg">${esc(msg)}</p>
    <p class="or">Or practice against bots</p>
    <div class="pick">${[1, 3, 5].map(n => `<button data-n="${n}">${n} ${n > 1 ? 'bots' : 'bot'}</button>`).join('')}</div>
    <div class="rec"><div><b>${rec.wins}</b>Wins</div><div><b>${rec.games}</b>Games</div><div><b>${clock(rec.best)}</b>Longest</div></div></div>`;
  hero($('canvas'));
}
const msg = t => put($('#msg'), t);
function myName() {
  const n = $('#name').value.replace(/[^\p{L}\p{N} ]/gu, '').trim().slice(0, 8);
  if (!n) { msg('Type your name first'); $('#name').focus(); return ''; } mem.set('name', n); return n;
}
async function enter(kind) {
  if (busy) return; const name = myName(); if (!name) return;
  const code = $('#code').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (kind === 'join' && code.length !== 5) return msg('Room codes have 5 letters and numbers');
  busy = true; msg(kind === 'join' ? 'Joining the room' : 'Making your room');
  try {
    const j = await rpc(kind, kind === 'join' ? { p_code: code, p_secret: SID, p_name: name } : { p_secret: SID, p_name: name }); busy = false;
    if (j.err) { if (j.err === 'none') { history.replaceState(null, '', '/'); home('That room is closed'); } else msg({ name: 'Someone there has that name, pick another', full: 'That room is full' }[j.err] || 'That did not work, try again'); return; }
    openRoom(j.code);
  } catch { busy = false; msg('No connection, try again'); }
}
function openRoom(code) {
  const s = mem.get('save', null);
  R = { code, r: null, last: s && s.code === code ? s.last : -1, out: s && s.code === code ? s.out : [], pend: s && s.code === code ? s.pend : null, view: '', fails: 0 };
  mem.set('room', code); history.replaceState(null, '', '/?r=' + code); sync();
}
async function leave() {
  const c = R && R.code; mem.set('room', ''); mem.set('save', null); history.replaceState(null, '', '/'); home();
  if (c) try { await rpc('leave', { p_code: c, p_secret: SID }); } catch {}
}

/* ---------- talking to the room ---------- */
let inflight = false, nextSync = 0;
async function sync() {
  if (!R || inflight) return; inflight = true; const room = R, g = G && G.online ? G : null, a = { p_code: R.code, p_secret: SID, p_last: Math.max(0, R.last) };
  if (g) {
    if (!R.pend && R.out.length) { R.pend = { seq: Date.now(), game: g.game, evs: R.out.splice(0, 60) }; }
    const ev = R.pend && R.pend.game === g.game ? R.pend.evs : [], of = s => ev.filter(e => e.from === s).map(({ to, k, n }) => ({ to, k, n }));
    Object.assign(a, { p_game: g.game, p_seq: R.pend ? R.pend.seq : 0, p_st: g.me.snap(), p_out: g.me.dead, p_evs: of(g.slot), p_bots: Object.keys(g.ai).map(s => ({ slot: +s, st: g.B[s].snap(), out: g.B[s].dead, evs: of(+s) })) });
  }
  const sent = g && R.pend;
  try {
    const j = await rpc('sync', a);
    if (R !== room) return;
    R.fails = 0;
    if (j.err) { mem.set('room', ''); history.replaceState(null, '', '/'); return home('That room is closed'); }
    if (R.pend === sent) R.pend = null;
    const fresh = R.last < 0; R.last = j.last; apply(j, fresh);
  } catch { if (R === room && ++R.fails > 1 && !G && $('#msg')) { R.note = performance.now() + 2500; msg('Bad connection, still trying'); } }
  finally { inflight = false; nextSync = performance.now() + (G ? 800 : 1100); }
}
function apply(j, fresh) {
  R.r = j;
  if (j.phase === 'play') {
    if (!G || G.game !== j.game) { begin(j); }
    const g = G;
    for (const p of j.players) if (p.slot !== g.slot) {
      const sim = g.ai[p.slot];
      if (p.bot && j.host === g.slot && !sim && p.out === null) { const b = new Board(j.seed); if (p.st) b.fromSnap(p.st, tickNow(j)); g.B[p.slot] = b; g.ai[p.slot] = new Bot(b, 1.25); }
      else if (sim && j.host !== g.slot) { delete g.ai[p.slot]; }
      if (!g.ai[p.slot]) g.B[p.slot] = { dead: p.out !== null, lives: p.st ? p.st.l : g.me.tw.lives || 20 };
      else if (p.out !== null) g.B[p.slot].dead = true;
    }
    const me = j.players.find(p => p.slot === g.slot);
    if (me && me.out !== null && !g.me.dead) { g.me.dead = true; g.me.mons = []; g.me.queue = []; }
    const key = j.players.map(p => p.slot + p.name).join(); if (key !== g.key) { g.key = key; g.P = j.players; drawFoes(); }
    if (!fresh) for (const e of j.evs) { const b = g.B[e.dst]; if (e.dst === g.slot) tell(e.k, e.src, e.n); if (b && b.recv) b.recv(e.k, e.src, e.n); }
    checkOut();
    mem.set('save', { code: R.code, game: g.game, last: R.last, out: R.out, pend: R.pend, board: g.me.dead ? null : g.me.save() });
    return;
  }
  R.out = []; R.pend = null;
  if (j.phase === 'end' && (R.view === 'end' || G)) return endOnline(j);
  lobby(j);
}
const tickNow = j => Math.max(0, Math.floor((serverNow() - j.start) / 1000 / DT));
function begin(j) {
  const mine = j.players.find(p => p.slot === j.me), s = mem.get('save', null), b = new Board(j.seed);
  if (mine.out !== null) b.dead = true;
  else if (s && s.code === R.code && s.game === j.game && s.board) b.load(s.board);
  else if (mine.st) b.fromSnap(mine.st, tickNow(j));
  if (!(s && s.code === R.code && s.game === j.game)) { R.out = []; R.pend = null; }
  start({ online: true, game: j.game, at: j.start, slot: j.me, P: j.players, B: { [j.me]: b }, ai: {}, late: mine.out === 0 });
  for (const p of j.players) if (p.slot !== j.me) G.B[p.slot] = { dead: p.out !== null, lives: p.st ? p.st.l : b.tw.lives || 20 };
  R.view = 'play'; if (b.dead) say(mine.out ? 'You are out. Haunt your friends!' : 'This game already started', 5);
}

/* ---------- room screen ---------- */
function lobby(j) {
  G = null; const host = j.host === j.me, full = j.players.length > 5, bots = j.players.filter(p => p.bot).length;
  if (R.view !== 'lobby') {
    R.view = 'lobby';
    app.innerHTML = `<div class="lobby"><button class="code" data-c="code">${codeHTML(R.code)}</button><p class="or">Tap the code to copy it</p>
      <div class="pair"><button data-c="wa" style="background:#3ecf5a">WhatsApp invite</button><button data-c="link">Copy link</button></div>
      <div class="list" id="who"></div><div class="pair" id="bots"></div><p class="msg" id="msg"></p><button class="big" data-a="start" id="go"></button><button class="out" data-a="leave">Leave room</button></div>`;
  }
  const row = Array.from({ length: 6 }, (_, i) => { const p = j.players[i]; return p ? `<div class="line${p.slot === j.me ? ' me' : ''}"><b>${i + 1}</b><span>${esc(p.name)}</span><span>${p.wins ? p.wins + (p.wins > 1 ? ' wins' : ' win') : p.slot === j.host ? 'Host' : p.bot ? 'Bot' : p.away ? 'Away' : 'Ready'}</span></div>` : '<div class="line open"><b></b><span>Open spot</span><span></span></div>'; }).join('');
  const w = $('#who'); if (w._h !== row) w.innerHTML = w._h = row;
  const bh = host ? `<button data-a="addbot"${full ? ' disabled' : ''}>Add a bot</button><button data-a="nobot"${bots ? '' : ' disabled'}>Remove a bot</button>` : '', be = $('#bots'); if (be._h !== bh) be.innerHTML = be._h = bh;
  const go = $('#go'), ok = j.players.length > 1; go.disabled = !host || !ok; go.classList.toggle('wait', !host || !ok);
  put(go, host ? ok ? 'Start game' : 'Waiting for friends' : 'Waiting for ' + (j.players.find(p => p.slot === j.host) || { name: 'host' }).name);
  if (!R.note || performance.now() > R.note) msg('');
}
function note(t) { if (R) R.note = performance.now() + 2500; msg(t); }
async function ask(fn, a) {
  if (busy || !R) return; busy = true;
  try { const j = await rpc(fn, { p_code: R.code, p_secret: SID, ...a }); if (j.err === 'few') { R.view = ''; note('You need at least 2 players'); } } catch { note('No connection, try again'); }
  busy = false; nextSync = 0;
}
async function copy(t, what) {
  try { await navigator.clipboard.writeText(t); } catch { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); }
  note(what + ' copied');
}

/* ---------- match ---------- */
function practice(n) {
  const seed = Math.floor(Math.random() * 1e9), B = {}, ai = {}, P = [{ slot: 0, name: 'You' }]; B[0] = new Board(seed);
  for (let i = 1; i <= n; i++) { B[i] = new Board(seed); ai[i] = new Bot(B[i], 1.25); P.push({ slot: i, name: BOTS[i - 1] }); }
  start({ online: false, n, slot: 0, P, B, ai });
}
function start(o) {
  G = { ...o, me: o.B[o.slot], out: [], aim: -1, tool: null, sel: null, news: [], last: performance.now(), acc: 0, over: 0, ghost: 0, quit: 0 };
  app.innerHTML = `<div class="foes" id="foes"></div>
    <div class="bar"><span>${svg.heart}<em id="lv"></em></span><span>${svg.coin}<em id="gd"></em></span><span><small>Payday</small><em id="pay"></em><small>in</small><em id="sec"></em></span><button data-a="quit" id="quit">Quit</button></div>
    <div class="news" id="news"></div><div class="field"><canvas></canvas></div>
    <div class="lab" id="lab1"></div><div class="cards build" id="build"></div>
    <div class="lab" id="lab2"></div><div class="cards attack" id="attack">${Object.keys(MONSTERS).map(k => card(k, MONSTERS[k].name, 'data-send')).join('')}</div>`;
  G.paint = new Painter($('.field canvas'), G.me); $$('#attack canvas').forEach(c => icon(c, c.dataset.i)); drawFoes(); drawBuild(); fit();
  say(G.me.tw.name + ': ' + G.me.tw.text, 7); hud();
}
const nameOf = s => (G.P.find(p => p.slot === s) || { name: 'Someone' }).name;
const foesOf = s => G.P.map(p => p.slot).filter(x => x !== s && G.B[x] && !G.B[x].dead);
function drawFoes() { $('#foes').innerHTML = G.P.filter(p => p.slot !== G.slot).map(p => `<button class="foe" data-aim="${p.slot}"><span>${esc(p.name)}</span><b></b></button>`).join(''); aimNext(); }
const card = (k, name, attr) => `<button class="card" ${attr}="${k}"><canvas data-i="${k}"></canvas><span>${name}</span><b></b></button>`;
function drawBuild() {
  const el = $('#build'), w = G.sel; if (!el) return;
  el.className = 'cards build' + (w ? ' two' : '');
  el.innerHTML = w ? '<button class="card" data-a="up"><span></span><b></b></button><button class="card" data-a="sell"><span>Sell</span><b></b></button><button class="card" data-a="close"><span>Done</span></button>' : Object.keys(TOWERS).map(k => card(k, TOWERS[k].name, 'data-tool')).join('');
  $$('#build canvas').forEach(c => icon(c, c.dataset.i));
}
function say(t, s = 3) { G.news.push({ t, s }); if (G.news.length > 3) G.news.splice(1, 1); }
function tell(k, src, n) { const w = nameOf(src); say(k === 'loot' ? 'You stole ' + n + ' gold from ' + w + '!' : k === 'jam' ? w + ' jammed your towers!' : w + ' sent you a ' + MONSTERS[k].name + '!', 2); }
function fit() { if (!G || !G.paint) return; const f = $('.field'); G.paint.size(f.clientWidth, f.clientHeight); }
const ghostLeft = () => Math.max(0, Math.ceil((G.ghost - performance.now()) / 1000));

function hud() {
  const b = G.me, ghost = G.online && b.dead, wait = G.online ? Math.ceil((G.at - serverNow()) / 1000) : 0;
  put($('#lv'), b.dead ? 0 : b.lives); put($('#gd'), Math.floor(b.gold)); put($('#pay'), '+' + b.payday()); put($('#sec'), Math.ceil(PAY - b.t % PAY));
  if (G.quit && performance.now() > G.quit) G.quit = 0; put($('#quit'), G.quit ? 'Sure?' : 'Quit');
  $$('.foe').forEach(e => { const i = +e.dataset.aim, q = G.B[i]; if (!q) return; put(e.querySelector('b'), q.dead ? 'Out' : '♥ ' + q.lives); e.className = 'foe' + (q.dead ? ' out' : i === G.aim ? ' on' : ''); });
  put($('#lab2'), ghost ? 'Send a free Goo to ' + nameOf(G.aim) : 'Attack ' + nameOf(G.aim) + ': tap a monster to send it');
  if (G.sel) {
    const w = G.sel, up = b.upCost(w), e = $('[data-a=up]'); put($('#lab1'), TOWERS[w.k].name + ' level ' + (w.l + 1));
    put(e.querySelector('span'), up ? 'Upgrade' : 'Top level'); put(e.querySelector('b'), up || 'Max'); e.classList.toggle('poor', !up || b.gold < up); put($('[data-a=sell] b'), '+' + b.sellFor(w));
  } else {
    put($('#lab1'), wait > 0 ? 'Starting in ' + wait + '. Get your towers down!' : ghost ? G.late ? 'You play next game. For now, haunt them!' : 'Your castle fell. Now haunt them!' : G.tool ? 'Now tap a white square to build it' : 'Build: pick a tower, then tap the map');
    $$('[data-tool]').forEach(e => { const k = e.dataset.tool, c = b.cost(k); put(e.querySelector('b'), c); e.classList.toggle('poor', b.dead || b.gold < c); e.classList.toggle('on', G.tool === k); });
  }
  $$('[data-send]').forEach(e => {
    const k = e.dataset.send, m = MONSTERS[k], ok = b.ready(k);
    if (ghost) { const s = ghostLeft(); put(e.querySelector('b'), k === 'goo' ? s ? 'in ' + s : 'Free' : m.cost); e.classList.toggle('poor', k !== 'goo' || s > 0); return; }
    put(e.querySelector('b'), ok ? m.cost : 'at ' + clock(m.from)); e.classList.toggle('poor', !ok || b.gold < m.cost);
  });
}
function step() {
  const sims = [G.slot, ...Object.keys(G.ai).map(Number)];
  for (const s of sims) { G.B[s].step(); if (G.ai[s]) G.ai[s].think(foesOf(s)); }
  for (const s of sims) {
    const b = G.B[s]; if (!b.evs.length) continue;
    for (const e of b.evs) { if (G.online) R.out.push({ from: s, ...e }); else { G.B[e.to].recv(e.k, s, e.n); if (e.to === G.slot) tell(e.k, s, e.n); } }
    b.evs = [];
  }
  checkOut();
  if (!G.online && !G.over && (G.me.dead || G.out.length >= G.P.length - 1)) { G.over = G.me.t; G.won = !G.me.dead; const g = G; setTimeout(() => { if (G === g) endPractice(); }, 900); }
}
function checkOut() {
  for (const p of G.P) if (G.B[p.slot] && G.B[p.slot].dead && !G.out.includes(p.slot)) { G.out.push(p.slot); if (p.slot !== G.slot) say(p.name + ' is out!', 3); else { G.tool = null; if (G.sel) { G.sel = null; drawBuild(); } nextSync = 0; } }
  if (G.aim < 0 || !G.B[G.aim] || G.B[G.aim].dead) aimNext();
}
function aimNext() { const l = foesOf(G.slot); if (l.length && !l.includes(G.aim)) G.aim = l.find(x => x > G.aim) ?? l[0]; else if (G.aim < 0) G.aim = (G.P.find(p => p.slot !== G.slot) || { slot: 0 }).slot; }

/* ---------- results ---------- */
function record(won, t) { const r = mem.get('rec', { wins: 0, games: 0, best: 0 }); r.games++; if (won) r.wins++; r.best = Math.max(r.best, Math.floor(t)); mem.set('rec', r); }
const results = (won, sub, rows, btns) => { app.innerHTML = `<div class="end"><h1>${won ? 'You win!' : 'You lost!'}</h1><p class="tag">${sub}</p><div class="list">${rows.map((r, i) => `<div class="line${r.me ? ' me' : ''}"><b>${i + 1}</b><span>${esc(r.name)}</span><span>${r.v}</span></div>`).join('')}</div>${btns}</div>`; };
function endPractice() {
  record(G.won, G.over); const n = G.n, B = G.B, live = G.P.map(p => p.slot).filter(s => !G.out.includes(s)).sort((a, b) => B[b].lives - B[a].lives), rows = [...live, ...[...G.out].reverse()].map(s => ({ me: s === 0, name: nameOf(s), v: B[s].dead ? 'Out' : '♥ ' + B[s].lives }));
  results(G.won, `You lasted ${clock(G.over)} and popped ${G.me.kills} monsters`, rows, `<button class="big" data-n="${n}">Play again</button><button class="big white" data-a="home">Home</button>`); G = null;
}
function endOnline(j) {
  const won = j.winner === j.me, host = j.host === j.me;
  if (R.view !== 'end' || R.ended !== j.game) {
    const me = j.players.find(p => p.slot === j.me); if (G && me.out !== 0) record(won, G.me.t);
    R.view = 'end'; R.ended = j.game; G = null; mem.set('save', null);
    const w = j.players.find(p => p.slot === j.winner), rows = [...j.players].sort((a, b) => (b.slot === j.winner) - (a.slot === j.winner) || (b.out ?? 9e15) - (a.out ?? 9e15)).map(p => ({ me: p.slot === j.me, name: p.name, v: p.wins + (p.wins === 1 ? ' win' : ' wins') }));
    results(won, won ? 'Last castle standing. Go brag.' : esc(w ? w.name : 'Someone') + ' takes the crown', rows, '<p class="msg" id="msg"></p><button class="big" data-a="start" id="go"></button><button class="big white" data-a="room">Back to room</button>');
  }
  const go = $('#go'), ok = host && j.players.length > 1; go.disabled = !ok; go.classList.toggle('wait', !ok); put(go, host ? 'Play again' : 'Waiting for ' + (j.players.find(p => p.slot === j.host) || { name: 'host' }).name);
}

/* ---------- clock, taps ---------- */
function loop(now) {
  requestAnimationFrame(loop);
  if (R && now > nextSync && !inflight) sync();
  if (!G) return;
  if (G.online) {
    const goal = Math.floor((serverNow() - G.at) / 1000 / DT); let n = 0;
    while (G.me.tick < goal && n++ < 300) { for (const s in G.ai) while (G.B[s].tick < G.me.tick) G.B[s].step(); step(); }
  } else { G.acc += Math.min(0.25, (now - G.last) / 1000); G.last = now; while (G.acc >= DT) { G.acc -= DT; if (!G.over) step(); } }
  if (G.sel && !G.me.towers.includes(G.sel)) { G.sel = null; drawBuild(); }
  G.paint.draw(G.sel, !!G.tool);
  if (now - (G.hudAt || 0) > 90) {
    G.hudAt = now; hud();
    if (R && R.fails > 1) { put($('#news'), 'Bad connection, still trying'); G.said = now; }
    else if (!G.said || now > G.said) { const m = G.news.shift(); put($('#news'), m ? m.t : ''); G.said = m ? now + m.s * 1000 : 0; }
  }
}
app.addEventListener('pointerdown', e => {
  const el = e.target.closest('button,canvas'); if (!el || el.disabled) return;
  const d = el.dataset; if (el.tagName === 'BUTTON' && !d.c) e.preventDefault();
  if (d.n) return practice(+d.n);
  switch (d.a) {
    case 'home': return home();
    case 'create': case 'join': return enter(d.a);
    case 'leave': return leave();
    case 'start': return ask('start');
    case 'addbot': return ask('bots', { p_n: 1 });
    case 'nobot': return ask('bots', { p_n: -1 });
    case 'room': R.view = ''; return lobby(R.r);
    case 'quit': if (!G.quit) { G.quit = performance.now() + 2500; return hud(); } return G.online ? leave() : home();
  }
  if (!G) return;
  const b = G.me;
  if (d.aim) { if (!G.B[+d.aim].dead) G.aim = +d.aim; }
  else if (d.tool) { if (!b.dead) G.tool = G.tool === d.tool ? null : d.tool; }
  else if (d.send) {
    const to = G.aim; if (!G.B[to] || G.B[to].dead) return;
    if (G.online && b.dead) { if (d.send === 'goo' && !ghostLeft()) { G.ghost = performance.now() + GHOST * 1000; R.out.push({ from: G.slot, to, k: 'goo', n: 1 }); say('You haunted ' + nameOf(to), 1.5); } }
    else if (b.send(d.send, to)) say('You sent a ' + MONSTERS[d.send].name + ' to ' + nameOf(to), 1.5);
  }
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
// copy and share only work on a full tap
app.addEventListener('click', e => {
  const el = e.target.closest('[data-c]'); if (!el || !R) return; const link = location.origin + '/?r=' + R.code;
  if (el.dataset.c === 'code') copy(R.code, 'Code'); else if (el.dataset.c === 'link') copy(link, 'Link');
  else { const u = 'https://wa.me/?text=' + encodeURIComponent('Tower Wars! Tap to join my room:\n' + link); if (!window.open(u, '_blank')) location.href = u; }
});
app.addEventListener('keydown', e => { if (e.key !== 'Enter') return; if (e.target.id === 'code') enter('join'); else if (e.target.id === 'name') e.target.blur(); });
addEventListener('resize', fit);
document.addEventListener('visibilitychange', () => { if (G) G.last = performance.now(); if (!document.hidden) nextSync = 0; });
document.fonts.load('700 20px Fredoka').finally(() => {
  home(); requestAnimationFrame(loop);
  const q = (new URLSearchParams(location.search).get('r') || '').toUpperCase(); if (q.length === 5 && mem.get('name', '')) enter('join');
});
window.TW = { get G() { return G; }, get R() { return R; }, step };
