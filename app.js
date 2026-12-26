import { Board, Bot, TOWERS, stats, LEVELS, COLS, ROWS, DT, NEWS, PLACES } from './engine.js';
import { World } from './world.js';
import { play as sfx, wake, setSound, setMood } from './sound.js';
import { rpc, serverNow } from './net.js';

const app = document.getElementById('app'), $ = s => app.querySelector(s), $$ = s => [...app.querySelectorAll(s)];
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
  G = null; R = null; busy = false; backdrop(); setMood(0);
  const inv = (new URLSearchParams(location.search).get('r') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5), rec = mem.get('rec', { wins: 0, games: 0, best: 0 });
  const invited = inv.length === 5, snd = mem.get('sound', true);
  app.innerHTML = `<div class="home"><h1>Tower Wars</h1><p class="tag">Build towers. Pop every balloon.</p><div class="grow"></div>
    <div class="box"><input id="name" maxlength="8" placeholder="Your name" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" value="${esc(mem.get('name', ''))}">
    ${invited ? `<button class="big green" data-a="join">Join room ${inv}</button>` : '<button class="big green" data-a="create">Play with friends</button>'}
    <div class="joinrow"${invited ? ' hidden' : ''}><input id="code" maxlength="5" placeholder="Room code" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" value="${inv}"><button class="blue" data-a="join">Join</button></div>
    <p class="msg" id="msg">${esc(msg || '2 to 6 players, or go solo')}</p>
    <button class="big gold" data-a="solo">Play solo</button>
    <div class="pick two"><button class="grey" data-a="learn">How to play</button><button class="grey" data-a="sound">Sound ${snd ? 'on' : 'off'}</button></div>
    <p class="rec">${starCount()} of 27 stars. Best round: ${rec.round || 0}</p></div></div>`;
}
// bots play a quiet game behind the menus
function backdrop(map) {
  if (demo && (map === undefined || demo.b.mapId === map)) return; const b = new Board(seedFor(map ?? Math.floor(Math.random() * 3))); demo = { b, bot: new Bot(b, 0.7), acc: 0 }; b.gold = 900; W.setBoard(b);
  for (let i = 0; i < 20 * 45; i++) { b.step(); demo.bot.think(); } b.fx = []; W.key = '';
}
// a random game on the map you picked
const seedFor = m => { let s; do s = Math.floor(Math.random() * 1e9); while (s % 3 !== m); return s; };

/* ---------- pick a map and a level, earn up to 3 stars on each ---------- */
const STAR = on => `<svg class="star${on ? ' on' : ''}" viewBox="0 0 24 24"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z"/></svg>`;
const stars = (m, l) => (mem.get('stars', {}) || {})[m + l] || 0, starCount = () => Object.values(mem.get('stars', {}) || {}).reduce((a, b) => a + b, 0);
function maps() {
  const m = mem.get('map', 0); backdrop(m);
  app.innerHTML = `<div class="home maps"><h1>Pick a map</h1><p class="tag">Keep more hearts, earn more stars</p><div class="grow"></div><div class="box">
    <div class="pick places">${PLACES.map((p, i) => `<button class="${i === m ? 'gold' : 'blue'}" data-map="${i}"><span>${p}</span><small>${Object.keys(LEVELS).reduce((a, l) => a + stars(i, l), 0)} of 9 stars</small></button>`).join('')}</div>
    ${Object.entries(LEVELS).map(([k, v], i) => `<button class="lvl ${['green', 'gold', 'red'][i]}" data-n="${k}"><span>${v.name}</span><small>${v.goal} rounds</small><i>${[1, 2, 3].map(n => STAR(stars(m, k) >= n)).join('')}</i></button>`).join('')}
    <button class="out grey" data-a="home">Back</button></div></div>`;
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
    Object.assign(a, { p_game: g.game, p_seq: 0, p_st: g.me.snap(), p_out: g.me.dead, p_evs: [], p_bots: Object.keys(g.ai).map(s => ({ slot: +s, st: g.B[s].snap(), out: g.B[s].dead, evs: [] })) });
  }
  try {
    const j = await rpc('sync', a);
    if (R !== room) return;
    R.fails = 0;
    if (j.err) { mem.set('room', ''); history.replaceState(null, '', '/'); return home('That room is closed'); }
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
      if (p.bot && j.host === g.slot && !sim && p.out === null) { const b = new Board(j.seed, 'easy'); if (p.st) b.fromSnap(p.st, tickNow(j)); g.B[p.slot] = b; g.ai[p.slot] = new Bot(b, 1.25); }
      else if (sim && j.host !== g.slot) { delete g.ai[p.slot]; }
      if (!g.ai[p.slot]) g.B[p.slot] = { dead: p.out !== null, lives: p.st ? p.st.l : g.me.tw.lives || 20 };
      else if (p.out !== null) g.B[p.slot].dead = true;
    }
    const me = j.players.find(p => p.slot === g.slot);
    if (me && me.out !== null && !g.me.dead) { g.me.dead = true; g.me.mons = []; g.me.queue = []; }
    const key = j.players.map(p => p.slot + p.name).join(); if (key !== g.key) { g.key = key; g.P = j.players; drawFoes(); }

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
  const mine = j.players.find(p => p.slot === j.me), s = mem.get('save', null), b = new Board(j.seed, 'easy');
  if (mine.out !== null) b.dead = true;
  else if (s && s.code === R.code && s.game === j.game && s.board) b.load(s.board);
  else if (mine.st) b.fromSnap(mine.st, tickNow(j));
  if (!(s && s.code === R.code && s.game === j.game)) { R.out = []; R.pend = null; }
  start({ online: true, game: j.game, at: j.start, slot: j.me, P: j.players, B: { [j.me]: b }, ai: {}, late: mine.out === 0, learn: 0 });
  for (const p of j.players) if (p.slot !== j.me) G.B[p.slot] = { dead: p.out !== null, lives: p.st ? p.st.l : b.tw.lives || 20 };
  R.view = 'play'; if (b.dead) say(mine.out ? 'You are out this game' : 'This game already started', 5);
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
function solo(level, learn) {
  learn = learn || !mem.get('learned', false); if (learn) level = 'easy';
  const b = new Board(learn ? 174 : seedFor(mem.get('map', 0)), level); b.solo = true;
  start({ online: false, level, slot: 0, P: [{ slot: 0, name: 'You' }], B: { 0: b }, ai: {}, learn: learn ? 1 : 0 });
}
function start(o) {
  demo = null; if (document.activeElement) document.activeElement.blur();
  G = { ...o, me: o.B[o.slot], out: [], tool: null, sel: null, news: [], last: performance.now(), acc: 0, over: 0, quit: 0, speed: o.online || o.learn ? 1 : mem.get('speed', 1) }; setMood(1);
  app.innerHTML = `<div id="top"${o.online ? '' : ' class="solo"'}><div class="foes"><div class="foe me"><span>You</span><b>${HEART}<em id="lv"></em></b></div><div id="foes"></div></div>
      <div class="pills"><div class="pill" id="round"></div><div class="news" id="news"></div><button class="pill" data-a="quit" id="quit">Quit</button></div><div id="coach" hidden></div></div>
    <div id="field"></div>
    <div id="tray"><div class="row${o.online ? '' : ' fast'}"><div class="gold-pill">${COIN}<em id="gd"></em></div><button class="red" data-a="bonus" id="bonus"><span>Bonus wave</span><b></b></button>${o.online ? '' : `<button class="blue" data-a="speed" id="speed">${G.speed}x</button>`}</div>
      <div class="hint" id="hint"></div><div class="cards" id="cards"></div></div><div id="hand" hidden>${HAND}</div>`;
  W.setBoard(G.me); drawFoes(); drawCards(); fit();
  if (!G.learn) say(G.me.tw.name + ': ' + G.me.tw.text, 6); else coach(); hud();
}
const nameOf = s => (G.P.find(p => p.slot === s) || { name: 'Someone' }).name;
function drawFoes() { $('#foes').innerHTML = G.P.filter(p => p.slot !== G.slot).map(p => `<div class="foe" data-aim="${p.slot}"><span>${esc(p.name)}</span><b>${HEART}<em></em></b></div>`).join(''); $('#foes').style.flexGrow = G.P.length - 1; $('.foes').classList.toggle('many', G.P.length > 4); }
const card = (k, name, attr) => `<button class="card" ${attr}="${k}"><img src="${IC[k]}" alt="" draggable="false"><i></i><span>${name}</span><b></b></button>`;
const upBtn = (w, c) => { const q = TOWERS[w.k].up[c]; return `<button class="up" data-up="${c}"><span>${q.n}</span><small>${q.t}</small><b></b></button>`; };
// what a tower can and cannot hit, in plain words
function skills(w) { const S = stats(w); if (!S.rate) return ''; return ' Camo: ' + (S.camo ? 'yes' : 'no') + '. Metal: ' + (S.metal ? 'yes' : S.slow || S.push ? 'only ' + (S.slow ? 'slows' : 'pushes') : 'no') + '.'; }
function drawCards() {
  const el = $('#cards'); if (!el) return; const w = G.sel; el.className = 'cards' + (w ? ' three' : '');
  el.innerHTML = w ? `<div class="ups">${'ab'.split('').map(c => upBtn(w, c)).join('')}</div><div class="ups last">${upBtn(w, 'm')}<button class="act red" data-a="sell"><span>Sell</span><b></b></button><button class="act grey" data-a="close"><span>Close</span></button></div>`
    : Object.keys(TOWERS).map(k => card(k, TOWERS[k].name, 'data-tool')).join('');
}
function say(t, s = 3) { if (t.length > 27) { G.warn = { s: t, t: performance.now() + s * 1000 }; return; } if (s <= 1.5) { G.news = []; G.said = 0; } G.news.push({ t, s }); if (G.news.length > 3) G.news.splice(1, 1); }
function fit() {
  if (!W) return; const w = innerWidth, h = innerHeight; if (!G) return W.resize(w, h, { x: Math.max(6, w / 2 - 260), y: 120, w: Math.min(w - 12, 520), h: Math.max(200, h * 0.5) });
  const f = $('#field').getBoundingClientRect(); W.resize(w, h, { x: f.left + 4, y: f.top + 16, w: f.width - 8, h: f.height - 22 });
}
function hud() {
  const b = G.me, ghost = G.online && b.dead, wait = G.online ? Math.ceil((G.at - serverNow()) / 1000) : 0;
  put($('#lv'), b.dead ? 0 : b.lives); put($('#gd'), Math.floor(b.gold)); put($('#round'), 'Round ' + Math.max(1, b.wave) + (G.online ? '' : ' of ' + b.D.goal));
  const bn = $('#bonus'), cb = b.canBonus(); put(bn.querySelector('b'), b.ch ? b.ch.lost ? 'Missed it' : b.ch.left + ' left' : cb ? '+' + b.prize() + ' gold' : 'Next round'); bn.classList.toggle('poor', !cb);
  if (G.quit && performance.now() > G.quit) G.quit = 0; put($('#quit'), G.quit ? 'Sure?' : 'Quit');
  $$('[data-aim]').forEach(e => { const i = +e.dataset.aim, q = G.B[i]; if (!q) return; const v = q.dead ? 'Out' : q.lives, em = e.querySelector('em'); if (em._v !== undefined && em._v !== v) e.hit = performance.now(); put(em, v); e.className = 'foe' + (q.dead ? ' out' : '') + (performance.now() - (e.hit || -9999) < 500 ? ' hit' : ''); });
  const h = $('#hint');
  const late = G.warn && performance.now() < G.warn.t;
  if (G.sel) {
    const w = G.sel; put(h, late ? G.warn.s : TOWERS[w.k].name + (w.p ? ' popped ' + w.p : '') + '.' + (skills(w) || ' ' + TOWERS[w.k].info));
    $$('[data-up]').forEach(e => { const c = e.dataset.up, own = (w.u || '').includes(c), can = b.canUp(w, c), p = b.upCost(w, c); put(e.querySelector('b'), own ? 'Bought' : can ? p + ' gold' : 'Buy both first'); e.className = 'up' + (own ? ' own' : !can ? ' lock' : b.gold < p ? ' poor' : '') + (c === 'm' ? ' max' : ''); }); put($('[data-a=sell] b'), '+' + b.sellFor(w));
  } else put(h, ghost ? G.late ? 'You\u2019re in the next game. Watch the hearts up top' : 'Your castle fell. Watch who survives up top!' : wait > 0 ? 'Starting in ' + wait + '. Place your towers!' : G.warn && performance.now() < G.warn.t ? G.warn.s
    : G.tool ? TOWERS[G.tool].name + ': ' + TOWERS[G.tool].info : tip(b) || (b.towers.length < 2 ? 'Drag a tower onto the grass' : coming(b)));
  const fill = (e, cost) => { const q = b.dead ? 0 : Math.min(1, b.gold / cost); e.querySelector('i').style.transform = 'scaleY(' + (1 - q) + ')'; e.classList.toggle('poor', q < 1); };
  $$('[data-tool]').forEach(e => { const k = e.dataset.tool, c = b.cost(k); put(e.querySelector('b'), c); fill(e, c); e.classList.toggle('on', G.tool === k); });
}
const KIND = { runner: 'Speedy', camo: 'Camo', brute: 'Metal', boss: 'Blimp' };
function coming(b) { const n = b.next(); return n ? 'Next round in ' + n.s + (n.k.length ? ': ' + n.k.map(k => KIND[k]).join(', ') : '') : 'Last round! Pop everything!'; }
// tells you what you are missing when it matters
function tip(b) { const on = k => b.mons.some(m => m.k === k); return on('camo') && !b.towers.some(w => stats(w).camo) ? 'Camo is sneaking past! Get a Scout' : on('brute') && !b.towers.some(w => stats(w).metal) ? 'Metal! You need a Cannon to break it' : ''; }
const warn = s => { G.warn = { s, t: performance.now() + 1600 }; sfx('no'); };

/* ---------- guided first game: the battle waits until each step is done ---------- */
const STEPS = {
  1: { t: 'Balloons are coming for your castle! Drag a Cannon onto the green square.', at: () => G.goal },
  2: { t: 'Nice! Towers pop balloons by themselves. Watch!' },
  3: { t: 'Got gold? Make towers stronger. Tap your Cannon.', at: () => G.can },
  4: { t: 'Each upgrade says what it does. Tap Big Bombs.' },
  5: { t: 'Want more gold? Tap Bonus wave. Pop every extra balloon and you get paid!' },
  6: { t: '12 towers, all different. Camo needs a Scout, metal needs a Cannon. Good luck!' },
};
function coach(n) {
  if (n) G.learn = n; const s = STEPS[G.learn], el = $('#coach'); G.stepAt = performance.now();
  if (G.learn === 1) { const p = G.me.spots('boomer')[0]; G.goal = { c: p[1], r: p[2] }; G.me.gold = Math.max(G.me.gold, G.me.cost('boomer') + 20); }
  if (G.learn === 3) { G.can = G.me.towers.find(w => w.k === 'boomer') || G.me.towers[0]; G.me.gold = Math.max(G.me.gold, G.me.upCost(G.can, 'a') + 40); }
  if (G.learn === 5) { G.sel = null; G.me.gold = Math.max(G.me.gold, 100); drawCards(); }
  el.hidden = !s; if (s) put(el, s.t); fit();
}
const frozen = () => window.TWHOLD || G.learn && [1, 3, 4, 5].includes(G.learn);
function coachTick(now) {
  if (!G.learn) return; const n = G.learn, el = $('#hand'), age = now - G.stepAt;
  if (n === 2 && age > 7000 && G.me.kills >= 2 || n === 2 && age > 16000) return coach(3);
  if (n === 6 && age > 7500) { mem.set('learned', true); G.learn = 0; $('#coach').hidden = true; el.hidden = true; return fit(); }
  const mid = q => { const e = $(q); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height * (e.classList.contains('card') ? 0.3 : 0.55) }; };
  let p = null; if (n === 1 && !G.drag) { const a = mid('[data-tool=boomer]'), z = W.project(G.goal.c, G.goal.r), u = Math.min(1, Math.max(0, (age % 1900) / 1100 - 0.15)), e = u * u * (3 - 2 * u); p = { x: a.x + (z.x - a.x) * e, y: a.y + (z.y - a.y) * e }; }
  else if (n === 3) p = W.project(G.can.c, G.can.r, 0.4); else if (n === 4) p = mid('[data-up=a]'); else if (n === 5) p = mid('#bonus');
  el.hidden = !p; if (p) el.style.transform = `translate(${p.x - 16}px,${p.y + (n === 1 ? 0 : Math.sin(now / 160) * 5)}px)`;
}
// while a step is waiting, only the thing it asks for works
function allowed(d, field) { const n = G.learn; if (!n || n === 2 || n === 6 || d.a === 'quit' || d.a === 'speed') return true; return n === 1 ? d.tool === 'boomer' || field : n === 3 ? field : n === 4 ? d.up === 'a' : d.a === 'bonus'; }

function step() {
  const sims = [G.slot, ...Object.keys(G.ai).map(Number)];
  for (const s of sims) { G.B[s].step(); if (G.ai[s]) G.ai[s].think(); }
  checkOut();
  if (!G.online && !G.over && (G.me.dead || G.me.won)) { G.over = G.me.t; G.won = !G.me.dead; const g = G; setTimeout(() => { if (G === g) endPractice(); }, 900); }
}
function checkOut() {
  for (const p of G.P) if (G.B[p.slot] && G.B[p.slot].dead && !G.out.includes(p.slot)) { G.out.push(p.slot); if (p.slot !== G.slot) say(p.name + ' is out!', 3); else { G.tool = null; G.sel = null; G.drag = null; drawCards(); nextSync = 0; } }
}

/* ---------- results ---------- */
function record(won, t, round) { const r = mem.get('rec', { wins: 0, games: 0, best: 0 }); r.games++; if (won) r.wins++; r.best = Math.max(r.best, Math.floor(t)); r.round = Math.max(r.round || 0, round); mem.set('rec', r); }
const results = (won, sub, rows, btns) => { W.setGhost(null); sfx(won ? 'win' : 'lose'); app.innerHTML = `<div class="end"><div class="box"><h1>${won ? 'You win!' : 'You lost!'}</h1><p class="tag">${sub}</p><div class="list">${rows.map((r, i) => `<div class="line${r.me ? ' me' : ''}"><b>${i + 1}</b><span>${esc(r.name)}</span><span>${r.v}</span></div>`).join('')}</div>${btns}</div></div>`; };
function endPractice() {
  const b = G.me, D = b.D, best = mem.get('rec', {}).round || 0, id = b.mapId + G.level, max = b.tw.lives || 20, n = G.won ? b.lives >= max * 0.9 ? 3 : b.lives >= max * 0.45 ? 2 : 1 : 0; record(G.won, G.over, b.wave);
  const all = mem.get('stars', {}) || {}, had = all[id] || 0; if (n > had) { all[id] = n; mem.set('stars', all); }
  const top = [...b.towers].sort((x, y) => (y.p || 0) - (x.p || 0))[0], next = { easy: 'medium', medium: 'hard' }[G.level], left = D.goal - b.wave;
  results(G.won, G.won ? `${PLACES[b.mapId]} on ${D.name}, ${b.lives} hearts left` : left > 5 ? `You reached round ${b.wave} of ${D.goal} on ${D.name}` : left > 0 ? `So close! Only ${left} more ${left === 1 ? 'round' : 'rounds'} to go` : `So close! That was the last round`, [], `<div class="bigstars">${[1, 2, 3].map(k => STAR(n >= k)).join('')}</div><div class="stats"><div><b>${b.wave}</b>Round</div><div><b>${b.kills}</b>Popped</div><div><b>${Math.max(best, b.wave)}</b>Best round</div></div>${top && top.p ? `<div class="mvp"><img src="${IC[top.k]}" alt=""><span>Best tower: ${TOWERS[top.k].name}<br>${top.p} popped</span></div>` : ''}<button class="big green" data-n="${G.won && next ? next : G.level}">${G.won && next ? 'Try ' + LEVELS[next].name : 'Play again'}</button><button class="big grey" data-a="solo">Maps</button>`); G = null; setMood(0);
}
function endOnline(j) {
  const won = j.winner === j.me, host = j.host === j.me;
  if (R.view !== 'end' || R.ended !== j.game) {
    const me = j.players.find(p => p.slot === j.me); if (G && me.out !== 0) record(won, G.me.t, G.me.wave);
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
  if (!G) { if (demo) { demo.acc += dt; while (demo.acc >= DT) { demo.acc -= DT; demo.b.step(); demo.bot.think(); demo.b.lives = 20; if (demo.b.t > 240) { demo = null; backdrop(); } } fit(); W.draw(dt, { alpha: demo.acc / DT }); } else W.draw(dt); return; }
  let alpha = 1;
  if (G.online) {
    const want = (serverNow() - G.at) / 1000 / DT, goal = Math.floor(want); let n = 0;
    while (G.me.tick < goal && n++ < 300) { for (const s in G.ai) while (G.B[s].tick < G.me.tick) G.B[s].step(); step(); }
    alpha = want - goal;
  } else if (!frozen()) { G.acc += Math.min(0.25, (now - G.last) / 1000) * G.speed; while (G.acc >= DT) { G.acc -= DT; if (!G.over) step(); } alpha = G.acc / DT; }
  G.last = now;
  if (G.sel && !G.me.towers.includes(G.sel)) { G.sel = null; drawCards(); }
  const t1 = G.learn === 1 && !(G.drag && G.drag.over);
  W.setGhost(G.drag && G.drag.over ? G.drag.over : null); if (t1) { W.spot.position.set(G.goal.c + 0.5 - COLS / 2, 0.03, G.goal.r + 0.5 - ROWS / 2); W.spot.material.color.set(0x35e05a); }
  W.force = t1; W.draw(dt * (G.speed > 1 && !frozen() ? 1.5 : 1), { alpha: frozen() ? 0 : Math.max(0, Math.min(1, alpha)), sel: G.sel, picking: !!G.tool && !G.learn, on: heard });
  coachTick(now); if (!G) return;
  // slow phones get a slightly softer picture instead of a slideshow
  if (dt > 0.03 && dt < 0.1) { if (++slow > 90 && W.quality > 0.55) { W.quality -= 0.2; slow = 0; fit(); } } else slow = Math.max(0, slow - 1);
  if (now - (G.hudAt || 0) > 90) {
    G.hudAt = now; hud();
    if (R && R.fails > 1) { put($('#news'), 'Bad connection'); G.said = now; }
    else if (!G.said || now > G.said) { const m = G.news.shift(); put($('#news'), m ? m.t : ''); G.said = m ? now + m.s * 1000 : 0; }
  }
}
const SND = { pop: 'pop', boomer: 'boom', zapper: 'zap', frosty: 'ice', laser: 'laser', sniper: 'snipe', tack: 'tick', poison: 'glub', fan: 'whoosh', ouch: 'ouch' };
function heard(f) { if (f.k === 'bonus') { say(f.ok ? 'Bonus cleared! +' + f.n + ' gold' : 'One got through. No bonus', 3); sfx(f.ok ? 'up' : 'no'); return; } if (f.k === 'round') { say('Round ' + f.w + '! +' + f.bonus + ' gold', 2.5); if (NEWS[f.w]) say(NEWS[f.w], 7); sfx(NEWS[f.w] ? 'alarm' : 'coin'); return; } if (SND[f.k]) sfx(SND[f.k]); }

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
  if (d.n) return solo(d.n);
  if (d.map) { mem.set('map', +d.map); sfx('tick'); return maps(); }
  switch (d.a) {
    case 'home': return home();
    case 'solo': return mem.get('learned', false) ? maps() : solo('easy', true);
    case 'speed': G.speed = G.speed % 3 + 1; mem.set('speed', G.speed); return put(el, G.speed + 'x');
    case 'learn': return solo('easy', true);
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
  if (d.a === 'bonus') { if (b.bonus()) { sfx('alarm'); say('Pop them all!', 3); if (G.learn === 5) coach(6); } else warn(b.ch ? 'Pop this bonus wave first' : !b.wave ? 'Wait for round 1' : 'One bonus wave per round'); }
  else if (d.tool) { if (b.dead) return; G.sel = null; const same = G.tool === d.tool; G.tool = d.tool; G.drag = { k: d.tool, id: e.pointerId, x: e.clientX, y: e.clientY, same, over: null }; }
  else if (d.up) { const w = G.sel, c = d.up; if (b.upgrade(w, c)) { sfx('up'); say(TOWERS[w.k].up[c].n + '!', 1.5); if (G.learn === 4) coach(5); } else if (b.canUp(w, c)) warn('Not enough gold yet'); else if (!(w.u || '').includes(c)) warn('Buy both upgrades above first'); }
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
  hud(); keep();
});
// save right away online, so a refresh never undoes a move
function keep() { if (G && G.online && R && !G.me.dead) mem.set('save', { code: R.code, game: G.game, last: R.last, out: [], pend: null, board: G.me.save() }); }
addEventListener('pointermove', e => { if (!G || !G.drag || e.pointerId !== G.drag.id) return; const d = G.drag; if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10) return; d.moved = true; aimAt(e); });
addEventListener('pointerup', e => { if (!G || !G.drag || e.pointerId !== G.drag.id) return; const d = G.drag; if (d.moved || d.tap) { const hadTap = d.tap && !d.moved; if (hadTap) d.moved = false; place(); } else { G.drag = null; if (d.same) G.tool = null; } hud(); keep(); });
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
