import { Board, Bot, TOWERS, MONSTERS, COLS, ROWS, DT, PAY, WAVE } from './engine.js';
import { World } from './world.js';
import { play as sfx, wake, setSound } from './sound.js';
import { rpc, serverNow } from './net.js';

const app = document.getElementById('app'), $ = s => app.querySelector(s), $$ = s => [...app.querySelectorAll(s)];
const BOTS = ['Rocky', 'Pickles', 'Turbo', 'Waffles', 'Bruno'], GHOST = 12;
const mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('tw_' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('tw_' + k, JSON.stringify(v)); } catch {} } };
const HEART = '<svg class="ic" viewBox="0 0 24 24"><path d="M12 21C4 15 2 11 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 3-2 7-10 13z" fill="#ff4a4a" stroke="#5b0f1c" stroke-width="2"/></svg>', COIN = '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#ffc42e" stroke="#8a5200" stroke-width="2"/><circle cx="12" cy="12" r="5.5" fill="none" stroke="#fff0b0" stroke-width="2"/></svg>';
const HAND = '<svg viewBox="0 0 48 56"><path d="M17 30V8a5 5 0 0 1 10 0v15l11 3c4 1 6 4 5 8l-3 12c-1 4-4 7-9 7h-6c-4 0-7-2-9-5L6 35c-2-4 3-8 6-5z" fill="#fff" stroke="#1b1433" stroke-width="3.5" stroke-linejoin="round"/></svg>';
const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const put = (el, v) => { if (el && el._v !== v) { el._v = v; el.textContent = v; } };
const codeHTML = c => [...c].map(x => /\d/.test(x) ? `<i>${x}</i>` : x).join('');
let SID = mem.get('sid', ''); if (!SID) { SID = Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join(''); mem.set('sid', SID); }

let G = null;          // the match on screen
let R = null;          // the online room: { code, r: last reply, last, out, pend, view }
let busy = false;
let W = null, IC = {}, demo = null;   // 3D world, card pictures, the battle behind the menus

/* ---------- home ---------- */
function home(msg = '') {
  G = null; R = null; busy = false; backdrop();
  const inv = (new URLSearchParams(location.search).get('r') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5), rec = mem.get('rec', { wins: 0, games: 0, best: 0 });
  const invited = inv.length === 5, snd = mem.get('sound', true);
  app.innerHTML = `<div class="home"><h1>Tower Wars</h1><p class="tag">Pop their balloons. Break their castle.</p><div class="grow"></div>
    <div class="box"><input id="name" maxlength="8" placeholder="Your name" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" value="${esc(mem.get('name', ''))}">
    ${invited ? `<button class="big green" data-a="join">Join room ${inv}</button>` : '<button class="big green" data-a="create">Play with friends</button>'}
    <div class="joinrow"${invited ? ' hidden' : ''}><input id="code" maxlength="5" placeholder="Room code" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" value="${inv}"><button class="blue" data-a="join">Join</button></div>
    <p class="msg" id="msg">${esc(msg || 'Or play against bots')}</p>
    <div class="pick">${[1, 3, 5].map(n => `<button class="gold" data-n="${n}">${n} ${n > 1 ? 'bots' : 'bot'}</button>`).join('')}</div>
    <div class="pick two"><button class="grey" data-a="learn">How to play</button><button class="grey" data-a="sound">Sound ${snd ? 'on' : 'off'}</button></div>
    <p class="rec">${rec.wins} ${rec.wins === 1 ? 'win' : 'wins'} in ${rec.games} ${rec.games === 1 ? 'game' : 'games'}</p></div></div>`;
}
// bots play a quiet game behind the menus
function backdrop() {
  if (demo) return; const b = new Board(8 + 3 * Math.floor(Math.random() * 40) * 7 + Math.floor(Math.random() * 3)); demo = { b, bot: new Bot(b, 0.7), acc: 0 }; b.gold = 500; W.setBoard(b);
  for (let i = 0; i < 20 * 45; i++) { b.step(); demo.bot.think([]); b.evs = []; } b.fx = []; W.key = '';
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
  start({ online: true, game: j.game, at: j.start, slot: j.me, P: j.players, B: { [j.me]: b }, ai: {}, late: mine.out === 0, learn: 0 });
  for (const p of j.players) if (p.slot !== j.me) G.B[p.slot] = { dead: p.out !== null, lives: p.st ? p.st.l : b.tw.lives || 20 };
  R.view = 'play'; if (b.dead) say(mine.out ? 'You are out. Haunt your friends!' : 'This game already started', 5);
}

/* ---------- room screen ---------- */
function lobby(j) {
  G = null; backdrop(); const host = j.host === j.me, full = j.players.length > 5, bots = j.players.filter(p => p.bot).length;
  if (R.view !== 'lobby') {
    R.view = 'lobby';
    app.innerHTML = `<div class="lobby"><div class="box"><button class="code" data-c="code">${codeHTML(R.code)}</button><p class="or">Tap the code to copy it</p>
      <div class="pair"><button class="green" data-c="wa">WhatsApp invite</button><button class="blue" data-c="link">Copy link</button></div>
      <div class="list" id="who"></div><div class="pair" id="bots"></div><p class="msg" id="msg"></p><button class="big green" data-a="start" id="go"></button><button class="out grey" data-a="leave">Leave room</button></div></div>`;
  }
  const row = Array.from({ length: 6 }, (_, i) => { const p = j.players[i]; return p ? `<div class="line${p.slot === j.me ? ' me' : ''}"><b>${i + 1}</b><span>${esc(p.name)}</span><span>${p.wins ? p.wins + (p.wins > 1 ? ' wins' : ' win') : p.slot === j.host ? 'Host' : p.bot ? 'Bot' : p.away ? 'Away' : 'Ready'}</span></div>` : '<div class="line open"><b></b><span>Open spot</span><span></span></div>'; }).join('');
  const w = $('#who'); if (w._h !== row) w.innerHTML = w._h = row;
  const bh = host ? `<button class="gold" data-a="addbot"${full ? ' disabled' : ''}>Add a bot</button><button class="gold" data-a="nobot"${bots ? '' : ' disabled'}>Remove a bot</button>` : '', be = $('#bots'); if (be._h !== bh) be.innerHTML = be._h = bh;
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
function practice(n, learn) {
  learn = learn || !mem.get('learned', false); if (learn) n = 1;
  const seed = learn ? 87 * 2 : Math.floor(Math.random() * 1e9), B = {}, ai = {}, P = [{ slot: 0, name: 'You' }]; B[0] = new Board(seed); const skill = learn ? 3 : 1.4;
  for (let i = 1; i <= n; i++) { B[i] = new Board(seed); ai[i] = new Bot(B[i], skill); P.push({ slot: i, name: BOTS[i - 1] }); }
  start({ online: false, n, slot: 0, P, B, ai, learn: learn ? 1 : 0 });
}
function start(o) {
  demo = null; if (document.activeElement) document.activeElement.blur();
  G = { ...o, me: o.B[o.slot], out: [], aim: -1, tool: null, sel: null, ghost3: null, mode: 'build', news: [], last: performance.now(), acc: 0, over: 0, ghost: 0, quit: 0 };
  app.innerHTML = `<div id="top"><div class="foes"><div class="foe me"><span>You</span><b>${HEART}<em id="lv"></em></b></div><div id="foes"></div></div>
      <div class="pills"><div class="pill" id="round"></div><div class="news" id="news"></div><button class="pill" data-a="quit" id="quit">Quit</button></div><div id="coach" hidden></div></div>
    <div id="field"></div>
    <div id="tray"><div class="row"><div class="gold-pill">${COIN}<em id="gd"></em></div><button class="mode" data-mode="build">Defend</button><button class="mode" data-mode="attack">Attack</button></div>
      <div class="hint" id="hint"></div><div class="cards" id="cards"></div></div><div id="hand" hidden>${HAND}</div>`;
  W.setBoard(G.me); drawFoes(); drawCards(); fit();
  if (!G.learn) say(G.me.tw.name + ': ' + G.me.tw.text, 6); else coach(); hud();
}
const nameOf = s => (G.P.find(p => p.slot === s) || { name: 'Someone' }).name;
const foesOf = s => G.P.map(p => p.slot).filter(x => x !== s && G.B[x] && !G.B[x].dead);
function drawFoes() { $('#foes').innerHTML = G.P.filter(p => p.slot !== G.slot).map(p => `<button class="foe" data-aim="${p.slot}"><span>${esc(p.name)}</span><b>${HEART}<em></em></b></button>`).join(''); $('#foes').style.flexGrow = G.P.length - 1; $('.foes').classList.toggle('many', G.P.length > 4); aimNext(); }
const card = (k, name, attr) => `<button class="card" ${attr}="${k}"><img src="${IC[k]}" alt="" draggable="false"><i></i><span>${name}</span><b></b></button>`;
function drawCards() {
  const el = $('#cards'); if (!el) return; const w = G.sel; el.className = 'cards' + (w ? ' three' : ' ' + G.mode);
  el.innerHTML = w ? '<button class="act green" data-a="up"><span></span><b></b></button><button class="act red" data-a="sell"><span>Sell</span><b></b></button><button class="act grey" data-a="close"><span>Close</span></button>'
    : G.mode === 'build' ? Object.keys(TOWERS).map(k => card(k, TOWERS[k].name, 'data-tool')).join('') : Object.keys(MONSTERS).map(k => card(k, MONSTERS[k].name, 'data-send')).join('');
}
function say(t, s = 3) { G.news.push({ t, s }); if (G.news.length > 3) G.news.splice(1, 1); }
function tell(k, src, n) { const w = nameOf(src); say(k === 'loot' ? 'You hit ' + w + '! +' + n + ' gold' : k === 'jam' ? w + ' froze your towers!' : w + ' sent ' + MONSTERS[k].name + '!', 2); sfx(k === 'loot' ? 'coin' : 'alarm'); }
function fit() {
  if (!W) return; const w = innerWidth, h = innerHeight; if (!G) return W.resize(w, h, { x: Math.max(6, w / 2 - 260), y: 120, w: Math.min(w - 12, 520), h: Math.max(200, h * 0.5) });
  const f = $('#field').getBoundingClientRect(); W.resize(w, h, { x: f.left + 4, y: f.top + 16, w: f.width - 8, h: f.height - 22 });
}
const ghostLeft = () => Math.max(0, Math.ceil((G.ghost - performance.now()) / 1000));

function hud() {
  const b = G.me, ghost = G.online && b.dead, wait = G.online ? Math.ceil((G.at - serverNow()) / 1000) : 0;
  put($('#lv'), b.dead ? 0 : b.lives); put($('#gd'), Math.floor(b.gold)); put($('#round'), 'Round ' + Math.max(1, b.wave));
  if (G.quit && performance.now() > G.quit) G.quit = 0; put($('#quit'), G.quit ? 'Sure?' : 'Quit');
  $$('[data-aim]').forEach(e => { const i = +e.dataset.aim, q = G.B[i]; if (!q) return; const v = q.dead ? 'Out' : q.lives, em = e.querySelector('em'); if (em._v !== undefined && em._v !== v) e.hit = performance.now(); put(em, v); e.className = 'foe' + (q.dead ? ' out' : i === G.aim ? ' on' : '') + (performance.now() - (e.hit || -9999) < 500 ? ' hit' : ''); });
  $$('.mode').forEach(e => { e.className = 'mode' + (e.dataset.mode === G.mode ? ' on' : ''); });
  const h = $('#hint');
  if (G.sel) {
    const w = G.sel, up = b.upCost(w), e = $('[data-a=up]'); put(h, TOWERS[w.k].name + ' level ' + (w.l + 1) + ': ' + TOWERS[w.k].info);
    if (e) { put(e.querySelector('span'), up ? 'Upgrade' : 'Top level'); put(e.querySelector('b'), up || 'Max'); e.classList.toggle('poor', !up || b.gold < up); put($('[data-a=sell] b'), '+' + b.sellFor(w)); }
  } else put(h, ghost ? G.late ? 'You play next game. For now, haunt them!' : 'Your castle fell. Haunt them with free Packs!' : wait > 0 ? 'Starting in ' + wait + '. Place your towers!' : G.warn && performance.now() < G.warn.t ? G.warn.s
    : G.mode === 'attack' ? 'Tap a card to attack ' + nameOf(G.aim) : G.tool ? TOWERS[G.tool].name + ': ' + TOWERS[G.tool].info : 'Drag a tower onto the grass');
  const fill = (e, cost) => { const q = b.dead ? 0 : Math.min(1, b.gold / cost); e.querySelector('i').style.transform = 'scaleY(' + (1 - q) + ')'; e.classList.toggle('poor', q < 1); };
  $$('[data-tool]').forEach(e => { const k = e.dataset.tool, c = b.cost(k); put(e.querySelector('b'), c); fill(e, c); e.classList.toggle('on', G.tool === k); });
  $$('[data-send]').forEach(e => {
    const k = e.dataset.send, m = MONSTERS[k], ok = b.ready(k);
    if (ghost) { const s = ghostLeft(), z = k === 'goo'; put(e.querySelector('b'), z ? s ? 'in ' + s : 'Free' : m.cost); e.querySelector('i').style.transform = 'scaleY(' + (z ? s / GHOST : 1) + ')'; e.classList.toggle('poor', !z || s > 0); return; }
    put(e.querySelector('b'), ok ? m.cost : clock(Math.ceil(m.from - b.t))); if (ok) fill(e, m.cost); else { e.querySelector('i').style.transform = 'scaleY(' + (1 - b.t / m.from) + ')'; e.classList.add('poor'); }
  });
}
const warn = s => { G.warn = { s, t: performance.now() + 1600 }; sfx('no'); };

/* ---------- guided first game: the battle waits until each step is done ---------- */
const STEPS = {
  1: { t: 'Balloons are coming for your castle! Drag a Cannon onto the green square.', at: () => G.goal },
  2: { t: 'Nice! Towers pop balloons by themselves. Watch!' },
  3: { t: 'Got gold? Make towers stronger. Tap your Cannon.', at: () => G.can },
  4: { t: 'Now tap Upgrade.' },
  5: { t: 'Time to fight back! Tap Attack.' },
  6: { t: 'Tap Pack to send balloons at Rocky\u2019s castle.' },
  7: { t: 'Break Rocky\u2019s castle before he breaks yours. Good luck!' },
};
function coach(n) {
  if (n) G.learn = n; const s = STEPS[G.learn], el = $('#coach'); G.stepAt = performance.now();
  if (G.learn === 1) { const p = G.me.spots('boomer')[0]; G.goal = { c: p[1], r: p[2] }; }
  if (G.learn === 3) { G.can = G.me.towers.find(w => w.k === 'boomer') || G.me.towers[0]; G.me.gold = Math.max(G.me.gold, G.me.upCost(G.can) + 40); }
  if (G.learn === 5) { G.sel = null; G.me.gold = Math.max(G.me.gold, 100); drawCards(); }
  el.hidden = !s; if (s) put(el, s.t); fit();
}
const frozen = () => G.learn && [1, 3, 4, 5, 6].includes(G.learn);
function coachTick(now) {
  if (!G.learn) return; const n = G.learn, el = $('#hand'), age = now - G.stepAt;
  if (n === 2 && age > 7000 && G.me.kills >= 2 || n === 2 && age > 16000) return coach(3);
  if (n === 7 && age > 7500) { mem.set('learned', true); G.learn = 0; $('#coach').hidden = true; el.hidden = true; return fit(); }
  const mid = q => { const e = $(q); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height * (e.classList.contains('card') ? 0.3 : 0.55) }; };
  let p = null; if (n === 1 && !G.drag) { const a = mid('[data-tool=boomer]'), z = W.project(G.goal.c, G.goal.r), u = Math.min(1, Math.max(0, (age % 1900) / 1100 - 0.15)), e = u * u * (3 - 2 * u); p = { x: a.x + (z.x - a.x) * e, y: a.y + (z.y - a.y) * e }; }
  else if (n === 3) p = W.project(G.can.c, G.can.r, 0.4); else if (n === 4) p = mid('[data-a=up]'); else if (n === 5) p = mid('[data-mode=attack]'); else if (n === 6) p = mid('[data-send=goo]');
  el.hidden = !p; if (p) el.style.transform = `translate(${p.x - 16}px,${p.y + (n === 1 ? 0 : Math.sin(now / 160) * 5)}px)`;
}
// while a step is waiting, only the thing it asks for works
function allowed(d, field) { const n = G.learn; if (!n || n === 2 || n === 7 || d.a === 'quit') return true; return n === 1 ? d.tool === 'boomer' || field : n === 3 ? field : n === 4 ? d.a === 'up' : n === 5 ? d.mode === 'attack' : d.send === 'goo'; }

function step() {
  const sims = [G.slot, ...Object.keys(G.ai).map(Number)];
  for (const s of sims) { G.B[s].step(); if (G.ai[s]) G.ai[s].think(G.learn ? [] : foesOf(s)); }
  for (const s of sims) {
    const b = G.B[s]; if (!b.evs.length) continue;
    for (const e of b.evs) { if (G.online) R.out.push({ from: s, ...e }); else { G.B[e.to].recv(e.k, s, e.n); if (e.to === G.slot) tell(e.k, s, e.n); } }
    b.evs = [];
  }
  checkOut();
  if (!G.online && !G.over && (G.me.dead || G.out.length >= G.P.length - 1)) { G.over = G.me.t; G.won = !G.me.dead; const g = G; setTimeout(() => { if (G === g) endPractice(); }, 900); }
}
function checkOut() {
  for (const p of G.P) if (G.B[p.slot] && G.B[p.slot].dead && !G.out.includes(p.slot)) { G.out.push(p.slot); if (p.slot !== G.slot) say(p.name + ' is out!', 3); else { G.tool = null; G.sel = null; G.drag = null; G.mode = 'attack'; drawCards(); nextSync = 0; } }
  if (G.aim < 0 || !G.B[G.aim] || G.B[G.aim].dead) aimNext();
}
function aimNext() { const l = foesOf(G.slot); if (l.length && !l.includes(G.aim)) G.aim = l.find(x => x > G.aim) ?? l[0]; else if (G.aim < 0) G.aim = (G.P.find(p => p.slot !== G.slot) || { slot: 0 }).slot; }

/* ---------- results ---------- */
function record(won, t) { const r = mem.get('rec', { wins: 0, games: 0, best: 0 }); r.games++; if (won) r.wins++; r.best = Math.max(r.best, Math.floor(t)); mem.set('rec', r); }
const results = (won, sub, rows, btns) => { W.setGhost(null); sfx(won ? 'win' : 'lose'); app.innerHTML = `<div class="end"><div class="box"><h1>${won ? 'You win!' : 'You lost!'}</h1><p class="tag">${sub}</p><div class="list">${rows.map((r, i) => `<div class="line${r.me ? ' me' : ''}"><b>${i + 1}</b><span>${esc(r.name)}</span><span>${r.v}</span></div>`).join('')}</div>${btns}</div></div>`; };
function endPractice() {
  record(G.won, G.over); const n = G.n, B = G.B, live = G.P.map(p => p.slot).filter(s => !G.out.includes(s)).sort((a, b) => B[b].lives - B[a].lives), rows = [...live, ...[...G.out].reverse()].map(s => ({ me: s === 0, name: nameOf(s), v: B[s].dead ? 'Out' : B[s].lives + ' hearts' }));
  results(G.won, `You lasted ${clock(G.over)} and popped ${G.me.kills} balloons`, rows, `<button class="big green" data-n="${n}">Play again</button><button class="big grey" data-a="home">Home</button>`); G = null;
}
function endOnline(j) {
  const won = j.winner === j.me, host = j.host === j.me;
  if (R.view !== 'end' || R.ended !== j.game) {
    const me = j.players.find(p => p.slot === j.me); if (G && me.out !== 0) record(won, G.me.t);
    R.view = 'end'; R.ended = j.game; G = null; mem.set('save', null);
    const w = j.players.find(p => p.slot === j.winner), rows = [...j.players].sort((a, b) => (b.slot === j.winner) - (a.slot === j.winner) || (b.out ?? 9e15) - (a.out ?? 9e15)).map(p => ({ me: p.slot === j.me, name: p.name, v: p.wins + (p.wins === 1 ? ' win' : ' wins') }));
    results(won, won ? 'Last castle standing. Go brag.' : esc(w ? w.name : 'Someone') + ' takes the crown', rows, '<p class="msg" id="msg"></p><button class="big green" data-a="start" id="go"></button><button class="big grey" data-a="room">Back to room</button>');
  }
  const go = $('#go'), ok = host && j.players.length > 1; go.disabled = !ok; go.classList.toggle('wait', !ok); put(go, host ? 'Play again' : 'Waiting for ' + (j.players.find(p => p.slot === j.host) || { name: 'host' }).name);
}

/* ---------- clock, taps ---------- */
let lastDraw = 0, slow = 0;
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(0.1, (now - lastDraw) / 1000); lastDraw = now;
  if (R && now > nextSync && !inflight) sync();
  if (!G) { if (demo) { demo.acc += dt; while (demo.acc >= DT) { demo.acc -= DT; demo.b.step(); demo.bot.think([]); demo.b.evs = []; demo.b.lives = 20; if (demo.b.t > 240) { demo = null; backdrop(); } } fit(); W.draw(dt, { alpha: demo.acc / DT }); } else W.draw(dt); return; }
  let alpha = 1;
  if (G.online) {
    const want = (serverNow() - G.at) / 1000 / DT, goal = Math.floor(want); let n = 0;
    while (G.me.tick < goal && n++ < 300) { for (const s in G.ai) while (G.B[s].tick < G.me.tick) G.B[s].step(); step(); }
    alpha = want - goal;
  } else if (!frozen()) { G.acc += Math.min(0.25, (now - G.last) / 1000); while (G.acc >= DT) { G.acc -= DT; if (!G.over) step(); } alpha = G.acc / DT; }
  G.last = now;
  if (G.sel && !G.me.towers.includes(G.sel)) { G.sel = null; drawCards(); }
  const t1 = G.learn === 1 && !(G.drag && G.drag.over);
  W.setGhost(G.drag && G.drag.over ? G.drag.over : null); if (t1) { W.spot.position.set(G.goal.c + 0.5 - COLS / 2, 0.03, G.goal.r + 0.5 - ROWS / 2); W.spot.material.color.set(0x35e05a); }
  W.force = t1; W.draw(frozen() ? dt : dt, { alpha: frozen() ? 0 : Math.max(0, Math.min(1, alpha)), sel: G.sel, picking: !!G.tool && !G.learn, on: heard });
  coachTick(now); if (!G) return;
  // slow phones get a slightly softer picture instead of a slideshow
  if (dt > 0.03 && dt < 0.1) { if (++slow > 90 && W.quality > 0.55) { W.quality -= 0.2; slow = 0; fit(); } } else slow = Math.max(0, slow - 1);
  if (now - (G.hudAt || 0) > 90) {
    G.hudAt = now; hud();
    if (R && R.fails > 1) { put($('#news'), 'Bad connection'); G.said = now; }
    else if (!G.said || now > G.said) { const m = G.news.shift(); put($('#news'), m ? m.t : ''); G.said = m ? now + m.s * 1000 : 0; }
  }
}
const SND = { pop: 'pop', boomer: 'boom', zapper: 'zap', frosty: 'ice', ouch: 'ouch' };
function heard(f) { if (SND[f.k]) sfx(SND[f.k]); }

/* drag a card onto the map, or tap a card and then tap the map */
function aimAt(e) {
  const d = G.drag, up = e.pointerType === 'mouse' ? 0 : 34, p = W.tileAt(e.clientX, e.clientY - up), f = $('#field').getBoundingClientRect(), inside = e.clientY < f.bottom + 6 && e.clientY > f.top - 10 && p.c >= 0 && p.c < COLS && p.r >= 0 && p.r < ROWS;
  if (G.learn === 1) { const z = W.project(G.goal.c, G.goal.r); d.over = inside ? Math.hypot(e.clientX - z.x, e.clientY - z.y) < 62 ? { k: d.k, ...G.goal, ok: true } : { k: d.k, c: p.c, r: p.r, ok: false } : null; return; }
  d.over = inside ? { k: d.k, c: p.c, r: p.r, ok: G.me.free(p.c, p.r) } : null;
}
function place() {
  const d = G.drag; G.drag = null; const o = d.over; if (!o) return; const b = G.me;
  if (G.learn === 1 && !o.ok) return; if (!b.free(o.c, o.r)) return warn(b.at(o.c, o.r) ? 'There is a tower there already' : 'You can\u2019t build on the road');
  if (b.gold < b.cost(d.k)) return warn('Not enough gold yet'); if (b.build(d.k, o.c, o.r)) { sfx('build'); if (d.moved || b.gold < b.cost(d.k)) G.tool = null; if (G.learn === 1) { G.tool = null; coach(2); } }
}
addEventListener('pointerdown', e => {
  wake(); if (e.target.closest('input')) return; const el = e.target.closest('button'), d = el ? el.dataset : {}; if (el && el.disabled) return;
  if (el && !d.c) e.preventDefault();
  if (d.n) return practice(+d.n);
  switch (d.a) {
    case 'home': return home();
    case 'learn': return practice(1, true);
    case 'sound': { const v = !mem.get('sound', true); mem.set('sound', v); setSound(v); sfx('coin'); return put(el, 'Sound ' + (v ? 'on' : 'off')); }
    case 'create': case 'join': return enter(d.a);
    case 'leave': return leave();
    case 'start': return ask('start');
    case 'addbot': return ask('bots', { p_n: 1 });
    case 'nobot': return ask('bots', { p_n: -1 });
    case 'room': R.view = ''; return lobby(R.r);
    case 'quit': if (!G.quit) { G.quit = performance.now() + 2500; return hud(); } W.setGhost(null); return G.online ? leave() : home();
  }
  if (!G) return; const b = G.me, field = !el && e.target.id !== 'coach' && !e.target.closest('#tray,#top'); if (!allowed(d, field)) return;
  if (d.aim) { if (!G.B[+d.aim].dead) { G.aim = +d.aim; if (!b.dead) { G.mode = 'attack'; G.tool = null; } G.sel = null; drawCards(); } }
  else if (d.mode) { if (d.mode === 'build' && b.dead) return; G.mode = d.mode; G.tool = null; G.sel = null; drawCards(); if (G.learn === 5) coach(6); }
  else if (d.tool) { if (b.dead) return; G.sel = null; const same = G.tool === d.tool; G.tool = d.tool; G.drag = { k: d.tool, id: e.pointerId, x: e.clientX, y: e.clientY, same, over: null }; }
  else if (d.send) {
    const to = G.aim; if (!G.B[to] || G.B[to].dead) return;
    if (G.online && b.dead) { if (d.send === 'goo' && !ghostLeft()) { G.ghost = performance.now() + GHOST * 1000; R.out.push({ from: G.slot, to, k: 'goo', n: 1 }); sfx('send'); say('You haunted ' + nameOf(to), 1.5); } }
    else if (b.send(d.send, to)) { sfx('send'); say('Sent ' + MONSTERS[d.send].name + ' to ' + nameOf(to) + '!', 1.5); if (G.learn === 6) { G.mode = 'build'; drawCards(); coach(7); } }
    else warn(b.ready(d.send) ? 'Not enough gold yet' : MONSTERS[d.send].name + ' unlocks soon');
  }
  else if (d.a === 'up') { if (b.upgrade(G.sel)) { sfx('up'); if (G.learn === 4) coach(5); } else if (b.upCost(G.sel)) warn('Not enough gold yet'); }
  else if (d.a === 'sell') { b.sell(G.sel); G.sel = null; sfx('coin'); drawCards(); }
  else if (d.a === 'close') { G.sel = null; drawCards(); }
  else if (field && !b.dead) {
    const p = W.tileAt(e.clientX, e.clientY), q = W.tileAt(e.clientX, e.clientY + 14), w = b.at(p.c, p.r) || b.at(q.c, q.r);
    if (G.learn === 3) { if (w === G.can) { G.sel = w; drawCards(); coach(4); } return; }
    if (w) { G.sel = G.sel === w ? null : w; G.tool = null; drawCards(); }
    else if (G.tool) { G.drag = { k: G.tool, id: e.pointerId, x: e.clientX, y: e.clientY, tap: 1, over: null }; const t = e.pointerType; aimAt({ pointerType: 'mouse', clientX: e.clientX, clientY: e.clientY }); G.drag.type = t; }
    else if (G.sel) { G.sel = null; drawCards(); }
    else if (b.free(p.c, p.r)) warn('Pick a tower below first');
  }
  hud();
});
addEventListener('pointermove', e => { if (!G || !G.drag || e.pointerId !== G.drag.id) return; const d = G.drag; if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10) return; d.moved = true; aimAt(e); });
addEventListener('pointerup', e => { if (!G || !G.drag || e.pointerId !== G.drag.id) return; const d = G.drag; if (d.moved || d.tap) { const hadTap = d.tap && !d.moved; if (hadTap) d.moved = false; place(); } else { G.drag = null; if (d.same) G.tool = null; } hud(); });
addEventListener('pointercancel', () => { if (G) G.drag = null; });
// copy and share only work on a full tap
app.addEventListener('click', e => {
  const el = e.target.closest('[data-c]'); if (!el || !R) return; const link = location.origin + '/?r=' + R.code;
  if (el.dataset.c === 'code') copy(R.code, 'Code'); else if (el.dataset.c === 'link') copy(link, 'Link');
  else { const u = 'https://wa.me/?text=' + encodeURIComponent('Tower Wars! Tap to join my room:\n' + link); if (!window.open(u, '_blank')) location.href = u; }
});
addEventListener('keydown', e => { if (e.key !== 'Enter') return; if (e.target.id === 'code') enter('join'); else if (e.target.id === 'name') e.target.blur(); });
addEventListener('resize', fit);
document.addEventListener('visibilitychange', () => { if (G) G.last = performance.now(); if (!document.hidden) nextSync = 0; });
document.addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });
document.addEventListener('touchmove', e => { if (!e.target.closest('input')) e.preventDefault(); }, { passive: false });
setSound(mem.get('sound', true));
Promise.race([document.fonts.load('20px Lilita'), new Promise(r => setTimeout(r, 1500))]).finally(() => {
  try { W = new World(document.getElementById('cv')); IC = W.icons(); } catch (e) { console.error(e); app.innerHTML = '<div class="end"><div class="box"><h1>Tower Wars</h1><p class="tag">This browser can\u2019t show 3D graphics. Try Safari or Chrome.</p></div></div>'; return; }
  home(); requestAnimationFrame(loop);
  const q = (new URLSearchParams(location.search).get('r') || '').toUpperCase(); if (q.length === 5 && mem.get('name', '')) enter('join');
});
window.TW = { get W() { return W; }, get G() { return G; }, get R() { return R; }, step };
