import { Board, Bot, TOWERS, STARTERS, bonusFor, AIMS, MONSTERS, SENDS, MODS, HEARTS, stats, misses, COLS, ROWS, DT, NEWS, PLACES } from './engine.js';
import { World } from './world.js';
import { play as sfx, wake, setSound, setMood } from './sound.js';
import { rpc, serverNow } from './net.js';

const app = document.getElementById('app'), $ = s => app.querySelector(s), $$ = s => [...app.querySelectorAll(s)];
const mem = { get(k, d) { try { return JSON.parse(localStorage.getItem('tw_' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('tw_' + k, JSON.stringify(v)); } catch {} } };
const HEART = '<svg class="ic" viewBox="0 0 24 24"><path d="M12 21C4 15 2 11 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 3-2 7-10 13z" fill="#ff4a4a" stroke="#5b0f1c" stroke-width="2"/></svg>', COIN = '<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#ffc42e" stroke="#8a5200" stroke-width="2"/><circle cx="12" cy="12" r="5.5" fill="none" stroke="#fff0b0" stroke-width="2"/></svg>';
const HAND = '<svg viewBox="0 0 48 56"><path d="M17 30V8a5 5 0 0 1 10 0v15l11 3c4 1 6 4 5 8l-3 12c-1 4-4 7-9 7h-6c-4 0-7-2-9-5L6 35c-2-4 3-8 6-5z" fill="#fff" stroke="#1b1433" stroke-width="3.5" stroke-linejoin="round"/></svg>';
// round power buttons: a winged sandal for speed, a balloon in a hurry, and a stack of coins
const PIC = {
  boost: '<svg viewBox="0 0 24 24"><path d="M14 1 5 13h5l-2 10L19 9h-6z" fill="#ffe14a" stroke="#10152e" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  rush: '<svg viewBox="0 0 24 24"><path d="M1 8h6M0 12h6M2 16h5" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M15 2c5 0 7 4 7 7.5 0 4-3 7.5-7 9-4-1.5-7-5-7-9C8 6 10 2 15 2z" fill="#ff5a4a" stroke="#10152e" stroke-width="1.8"/><path d="M13.5 21.5 15 18.500l1.5 3z" fill="#ff5a4a" stroke="#10152e" stroke-width="1.3"/></svg>',
  cash: '<svg viewBox="0 0 24 24"><g fill="#ffc42e" stroke="#6b3d00" stroke-width="1.6"><ellipse cx="12" cy="18.5" rx="9" ry="3.8"/><ellipse cx="12" cy="14.2" rx="9" ry="3.8"/><ellipse cx="12" cy="9.9" rx="9" ry="3.8"/><ellipse cx="12" cy="5.6" rx="9" ry="3.8" fill="#ffe07a"/></g></svg>',
};
// one small picture for each kind of upgrade, picked from what it does
const K = '#10152e', DRAW = {
  camo: ['camo', `<path d="M2 16C8 7 24 7 30 16 24 25 8 25 2 16z" fill="#fff" stroke="${K}" stroke-width="2.2"/><circle cx="16" cy="16" r="6" fill="#2f9b3a" stroke="${K}" stroke-width="2"/><circle cx="16" cy="16" r="2.4" fill="${K}"/>`],
  gold: ['gold|payday', `<g fill="#ffd84a" stroke="${K}" stroke-width="2"><circle cx="11" cy="20" r="8"/><circle cx="21" cy="12" r="8"/></g><path d="M21 8v8M18 12h6" stroke="${K}" stroke-width="2"/>`],
  heart: ['heart', `<path d="M16 28C5 19 3 14 3 10a6.500 6.500 0 0 1 13-2 6.500 6.500 0 0 1 13 2c0 4-2 9-13 18z" fill="#ff4a4a" stroke="${K}" stroke-width="2.2"/>`],
  storm: ['tornado', `<path d="M4 6h24M7 11h19M10 16h13M12 21h8M14 26h4" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M4 6h24M7 11h19M10 16h13M12 21h8M14 26h4" stroke="#3a6fc0" stroke-width="2" stroke-linecap="round"/>`],
  bolt: ['lightning|bolts|beam|beams|sparks|jump', `<path d="M19 2 6 18h8l-3 12 15-18h-9z" fill="#b98bff" stroke="${K}" stroke-width="2.2" stroke-linejoin="round"/>`],
  bird: ['phoenix', `<path d="M16 28c-3-4-3-7-2-10C9 19 4 15 2 6c5 4 9 5 12 6-1-4 0-7 2-9 2 2 3 5 2 9 3-1 7-2 12-6-2 9-7 13-12 12 1 3 1 6-2 10z" fill="#ff5a1f" stroke="${K}" stroke-width="2" stroke-linejoin="round"/>`],
  blimp: ['blimp|warship|colossus|biggest', `<path d="M27 16l4-6v12z" fill="#ff5a4a" stroke="${K}" stroke-width="2"/><ellipse cx="14" cy="16" rx="13" ry="8" fill="#4ea2ff" stroke="${K}" stroke-width="2.2"/><circle cx="8" cy="14" r="2.2" fill="#fff" stroke="${K}" stroke-width="1.5"/>`],
  fire: ['fire|flame|burn|melt', `<path d="M16 2c2 6 9 9 9 17a9 9 0 0 1-18 0c0-5 3-6 5-11 1 2 2 3 3 5 2-4 2-7 1-11z" fill="#ff5a1f" stroke="${K}" stroke-width="2.2"/><path d="M16 16c2 3 4 4 4 7a4 4 0 0 1-8 0c0-3 3-4 4-7z" fill="#ffe14a"/>`],
  ice: ['freez|frozen|cold|slow', `<g stroke="${K}" stroke-width="5.5" stroke-linecap="round"><path d="M16 4v24M6 10l20 12M26 10 6 22"/></g><g stroke="#aef4ff" stroke-width="3" stroke-linecap="round"><path d="M16 4v24M6 10l20 12M26 10 6 22"/></g>`],
  stun: ['stun|holds|crawl|turn back|half|traps|grabs', `<path d="m16 2 4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#ffe14a" stroke="${K}" stroke-width="2.2" stroke-linejoin="round"/><circle cx="12" cy="16" r="1.8" fill="${K}"/><circle cx="20" cy="16" r="1.8" fill="${K}"/>`],
  wind: ['blow|push|wind|pull', `<path d="M2 12h17a4 4 0 1 0-4-4M2 18h24a4 4 0 1 1-4 4M4 24h9" fill="none" stroke="${K}" stroke-width="5" stroke-linecap="round"/><path d="M2 12h17a4 4 0 1 0-4-4M2 18h24a4 4 0 1 1-4 4M4 24h9" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>`],
  boom: ['blast|rock|explod|bomb|world|shard|strikes|mountain|wave', `<path d="m16 1 4 7 8-3-3 8 6 4-7 3 2 8-8-3-4 6-3-7-8 1 4-7-6-5 8-1-1-8 7 4z" fill="#ff8a1f" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><circle cx="16" cy="16" r="5" fill="#ffe14a"/>`],
  layer: ['layer|eats', `<path d="M16 29c5-1 9-6 9-13S21 3 16 3 7 9 7 16s4 12 9 13z" fill="#59d94a" stroke="${K}" stroke-width="2.2"/><path d="M11 12h10M11 17h10M12 22h8" stroke="${K}" stroke-width="2.4" stroke-linecap="round"/>`],
  kind: ['metal|every kind|any kind|stone', `<path d="M16 2 28 6v9c0 8-5 12-12 15C9 27 4 23 4 15V6z" fill="#c9d2ea" stroke="${K}" stroke-width="2.2"/><path d="m10 15 5 5 8-9" fill="none" stroke="#1f9a1d" stroke-width="4" stroke-linecap="round"/>`],
  guard: ['guard|webs?|weav', `<circle cx="16" cy="10" r="6" fill="#ffc83d" stroke="${K}" stroke-width="2.2"/><path d="M6 28c0-8 4-11 10-11s10 3 10 11z" fill="#c9803c" stroke="${K}" stroke-width="2.2"/>`],
  far: ['farther|near your|anywhere', `<circle cx="16" cy="16" r="13" fill="#fff" stroke="${K}" stroke-width="2.2"/><circle cx="16" cy="16" r="8" fill="#ff5a4a" stroke="${K}" stroke-width="2"/><circle cx="16" cy="16" r="3" fill="#fff"/>`],
  fast: ['fast|quick|speed|twice|half second', `<path d="M3 6l11 10L3 26zM15 6l14 10-14 10z" fill="#ffe14a" stroke="${K}" stroke-width="2.2" stroke-linejoin="round"/>`],
  cheap: ['cost|earn|round early', `<path d="M4 4h12l13 13-12 12L4 16z" fill="#59d94a" stroke="${K}" stroke-width="2.2" stroke-linejoin="round"/><circle cx="10" cy="10" r="2.5" fill="#fff" stroke="${K}" stroke-width="1.5"/>`],
  many: ['', `<g stroke="${K}" stroke-width="2" stroke-linejoin="round" fill="#e8eefc"><path d="M3 24 18 9l-4-1 14-5-5 14-1-4L7 28z"/><path d="M17 27l7-7-2-1 8-2-3 7-1-2-6 7z"/></g>`],
};
const drawn = u => { const t = u[1].toLowerCase(); for (const k in DRAW) if (new RegExp(DRAW[k][0]).test(t)) return '<svg viewBox="0 0 32 32">' + DRAW[k][1] + '</svg>'; };
const POW = k => { const p = stats({ k, A: 0, B: 4 }).power; return p ? p.name : ''; };
const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const put = (el, v) => { if (el && el._v !== v) { el._v = v; el.textContent = v; } };
const codeHTML = c => [...c].map(x => /\d/.test(x) ? `<i>${x}</i>` : x).join('');
let SID = mem.get('sid', ''); if (!SID) { SID = Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join(''); mem.set('sid', SID); }

let G = null;          // the match on screen
let R = null;          // the online room: { code, r: last reply, last, out, pend, view }
let busy = false;
let V = null;          // the pick screen before a battle
let W = null, IC = {}, demo = null;   // 3D world, card pictures, the battle behind the menus

/* ---------- home ---------- */
function home(msg = '') {
  G = null; R = null; V = null; pick = null; busy = false; layout(); backdrop(); setMood(0);
  const inv = (new URLSearchParams(location.search).get('r') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5), rec = mem.get('rec', { wins: 0, games: 0, best: 0 });
  const invited = inv.length === 5, snd = mem.get('sound', true);
  app.innerHTML = `<div class="home"><h1>Tower Wars</h1><p class="tag">Summon the gods. Crush your friends.</p><div class="grow"></div>
    <div class="box"><input id="name" maxlength="8" placeholder="Your name" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" value="${esc(mem.get('name', ''))}">
    ${invited ? `<button class="big green" data-a="join">Join room ${inv}</button>` : '<button class="big green" data-a="create">Play with friends</button>'}
    <div class="joinrow"${invited ? ' hidden' : ''}><input id="code" maxlength="5" placeholder="Room code" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" value="${inv}"><button class="blue" data-a="join">Join</button></div>
    <p class="msg" id="msg">${esc(msg || '2 to 6 players, or go solo')}</p>
    <button class="big gold" data-a="solo">Play solo</button>
    <div class="pick two"><button class="blue" data-a="kit">My heroes</button><button class="blue" data-a="guide">Balloon guide</button><button class="grey" data-a="learn">How to play</button><button class="grey" data-a="sound">Sound ${snd ? 'on' : 'off'}</button></div>
    <p class="rec">${starCount()} of 54 stars. Best round: ${rec.round || 0}</p></div></div>`;
}
// bots play a quiet game behind the menus
function backdrop(map) {
  if (demo && (map === undefined || demo.b.mapId === map)) return; const b = new Board(seedFor(map ?? Math.floor(Math.random() * 6))); demo = { b, bot: new Bot(b, 1), acc: 0 }; b.gold = 4000; W.setBoards(b);
  for (let i = 0; i < 20 * 60; i++) { b.step(); demo.bot.think([]); } b.fx = []; W.key = ''; fit();
}
// a random game on the map you picked
const seedFor = m => { let s; do s = Math.floor(Math.random() * 1e9); while (s % 6 !== m); return s; };

/* ---------- your 3 heroes. A fourth one is a surprise every battle ---------- */
const kit = () => { const k = (mem.get('kit3', null) || STARTERS).filter(x => TOWERS[x]); return k.length === 3 ? k : STARTERS; };
const full4 = () => { const k = kit(); return [...k, bonusFor(k)]; };
let pick = null;
// every hero on the left, and all 4 tiers of the one you tapped on the right
function kitScreen(back) {
  const fresh = !pick; if (fresh) { pick = { list: [...kit()], see: kit()[0], back }; demo = null; layout();
    app.innerHTML = `<div class="hbar"><button class="grey" data-a="kitdone" id="hback">Back</button><h2>Heroes</h2><button class="blue" data-a="kitguide">Balloons</button></div><div class="hgrid">${Object.keys(TOWERS).map(k => `<button data-kit="${k}"><img src="${IC[k]}" alt="" draggable="false"><span>${TOWERS[k].name}</span></button>`).join('')}</div><div class="hview"></div>`; }
  const P = pick, k = P.see, t = TOWERS[k], has = P.list.includes(k), left = 3 - P.list.length, step = (u, p, i) => `<div class="step"><div class="pic">${drawn(u)}</div><b>${u[0]}</b><p>${u[1]}</p><em>${COIN}${u[2]}</em></div>`;
  $$('[data-kit]').forEach(e => { e.classList.toggle('on', e.dataset.kit === k); e.classList.toggle('has', P.list.includes(e.dataset.kit)); });
  $('.hview').innerHTML = `<div class="hhead"><img src="${IC[k]}" alt=""><div><b>${t.name}</b><p>${t.info}</p></div><em>${COIN}${t.cost}</em><button class="${has ? 'red' : 'green'}" data-a="kitadd"${!has && !left ? ' disabled' : ''}>${has ? 'Take out' : left ? 'Bring it' : 'Team is full'}</button></div><div class="tiers">${[0, 1, 2, 3].map(i => `<div class="tier"><h3>Tier ${i + 1}</h3>${step(t.A[i], 'A', i)}${step(t.B[i], 'B', i)}</div>`).join('')}</div>`;
  const b = $('#hback'); put(b, left ? 'Pick ' + left + ' more' : 'Back'); b.disabled = left > 0; if (fresh) fit();
}
/* ---------- every balloon and how to beat it ---------- */
const GUIDE = [['blue', 'Red to blue. 1 to 5 layers, faster each time'], ['soot', 'Rocks can\u2019t hurt it. Use spears or magic'], ['frost', 'Ice can\u2019t freeze it. Anything else works'], ['metal', 'Spears bounce off. Soot hides inside'], ['stripe', 'Rocks and ice fail. Use spears'], ['prism', 'Fast, with 2 Stripes hiding inside'], ['stone', 'Takes 10 hits to crack. Use big damage'], ['camo', 'Most heroes can\u2019t see it. Get Hades'], ['regrow', 'Grows its layers back. Pop it quickly'], ['blimp', '200 hits. The Argo ship hunts these'], ['warship', '700 hits, then 4 Blimps fly out'], ['colossus', '4,000 hits, then 3 Warships. Good luck']];
// short lessons, in the same rows as the balloons
const WIN = [['goldie', 'Get rich', 'Buy Midas early and keep upgrading'], ['goldie', 'Sell to survive', 'In trouble? Sell a Midas and get 80% back'], ['green', 'Bait the boost', 'Send a small wave first to scare them'], ['blue', 'Then strike', 'You see when they boost. Hit when it ends'], ['stripe', 'Layer it', 'Slow ones first, fast ones right behind'], ['prism', 'Round 13', 'Rush with Regrow Stripes and Prisms'], ['metal', 'Round 15', 'Regrow Metal first, then Regrow Stripes'], ['popper', 'Big defense', 'Many Spartans, then tap Legion'], ['shadow', 'Camo from 12', 'Always own one hero that sees camo'], ['blimp', 'Round 18', 'Blimps hide 4 Stones. Be ready for both'], ['warship', 'Round 20', 'Warships can come. Keep gold ready'], ['colossus', 'The end', 'Gold Palaces pay for nonstop Colossus']];
function guide(win) {
  app.innerHTML = `<div class="home guide"><div class="box"><h2>${win ? 'How to win' : 'Balloon guide'}</h2><div class="glist">${win ? WIN.map(([k, n, t]) => `<div><img src="${IC[k]}" alt=""><p><b>${n}</b><span>${t}</span></p></div>`).join('') : GUIDE.map(([k, t]) => `<div><img src="${IC[k]}" alt=""><p><b>${k === 'blue' ? 'Colors' : k === 'camo' ? 'Camo' : k === 'regrow' ? 'Regrow' : MONSTERS[k].name}</b><span>${t}</span></p></div>`).join('')}</div><div class="pair"><button class="blue" data-a="${win ? 'guide' : 'win'}">${win ? 'Balloons' : 'How to win'}</button><button class="green" data-a="home">Got it</button></div></div></div>`;
}
/* ---------- pick a map and a rival, earn up to 3 stars on each ---------- */
const LEVELS = { easy: { name: 'Easy', text: 'Rival gets less gold', skill: 0.55, purse: 0.76 }, medium: { name: 'Medium', text: 'A fair fight', skill: 0.85, purse: 0.88 }, hard: { name: 'Hard', text: 'Rival gets more gold', skill: 1.15, purse: 1.1 } };
const STAR = on => `<svg class="star${on ? ' on' : ''}" viewBox="0 0 24 24"><path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z"/></svg>`;
const stars = (m, l) => (mem.get('stars', {}) || {})[m + l] || 0, starCount = () => Object.values(mem.get('stars', {}) || {}).reduce((a, b) => a + b, 0);
function maps() {
  const m = mem.get('map', 0); backdrop(m);
  app.innerHTML = `<div class="home maps"><h1>Pick a map</h1><p class="tag">Beat your rival. Keep hearts for stars</p><div class="grow"></div><div class="box">
    <div class="pick places">${PLACES.map((p, i) => `<button class="${i === m ? 'gold' : 'blue'}" data-map="${i}"><span>${p}</span><small>${Object.keys(LEVELS).reduce((a, l) => a + stars(i, l), 0)} of 9 stars</small></button>`).join('')}</div>
    ${Object.entries(LEVELS).map(([k, v], i) => `<button class="lvl ${['green', 'gold', 'red'][i]}" data-n="${k}"><span>${v.name}</span><small>${v.text}</small><i>${[1, 2, 3].map(n => STAR(stars(m, k) >= n)).join('')}</i></button>`).join('')}
    <div class="pair"><button class="blue" data-a="kit">My heroes</button><button class="grey" data-a="home">Back</button></div></div></div>`;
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
    let j; for (let i = 0; ; i++) try { j = await rpc(kind, kind === 'join' ? { p_code: code, p_secret: SID, p_name: name } : { p_secret: SID, p_name: name }); break; } catch (e) { if (kind !== 'join' || i > 2) throw e; await new Promise(r => setTimeout(r, 900)); } // a shaky connection gets a few more tries
    busy = false;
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
    if (!R.pend && R.out.length) { R.seq = Math.max(Date.now(), (R.seq || 0) + 1); R.pend = { seq: R.seq, evs: R.out.splice(0, 50) }; } const P = R.pend, from = s => P ? P.evs.filter(e => e.src === s).map(({ to, k, n }) => ({ to, k, n })) : [];
    Object.assign(a, { p_game: g.game, p_seq: P ? P.seq : 0, p_st: g.me.snap(), p_out: g.me.dead, p_evs: from(g.slot), p_bots: Object.keys(g.ai).map(s => ({ slot: +s, st: g.B[s].snap(), out: g.B[s].dead, evs: from(+s) })) });
  }
  try {
    const j = await rpc('sync', a);
    if (R !== room) return;
    R.fails = 0; if (g && R.pend && R.pend.seq === a.p_seq) R.pend = null;
    if (j.err) { mem.set('room', ''); history.replaceState(null, '', '/'); return home('That room is closed'); }
    const fresh = R.last < 0; R.last = j.last; apply(j, fresh);
  } catch { if (R === room && ++R.fails > 1 && !G && $('#msg')) { R.note = performance.now() + 2500; msg('Bad connection, still trying'); } }
  finally { inflight = false; nextSync = performance.now() + (G ? 800 : 1100); }
}
function apply(j, fresh) {
  R.r = j;
  if (j.phase === 'play') {
    const mine = j.players.find(p => p.slot === j.me), left = (j.start - serverNow()) / 1000;
    if ((!G || G.game !== j.game) && left > 5 && mine.out === null) { pick = null; if (!V || V.game !== j.game) versus({ game: j.game, seed: j.seed }); V.start = j.start; V.P = j.players; V.me = j.me; if (mine.ready) V.ready = true; vsHud(); return; }
    if (!G || G.game !== j.game) { if (V && V.game === j.game) lockKit(); begin(j); }
    const g = G;
    for (const p of j.players) if (p.slot !== g.slot) {
      const mine = p.bot && j.host === g.slot, b = g.B[p.slot];
      if (mine && !g.ai[p.slot] && p.out === null) { const n = new Board(j.seed); if (p.st) n.fromSnap(p.st, tickNow(j)); g.B[p.slot] = n; g.ai[p.slot] = new Bot(n, 1); g.shown = null; }
      else if (!mine && g.ai[p.slot]) { delete g.ai[p.slot]; b.ghost = true; }
      if (!g.ai[p.slot]) copyOf(g, p, j); if (p.out !== null && !g.B[p.slot].dead) g.B[p.slot].die();
    }
    const me = j.players.find(p => p.slot === g.slot);
    if (me && me.out !== null && !g.me.dead) g.me.die();
    g.P = j.players;
    if (!fresh) for (const e of j.evs || []) if (e.src !== g.slot && !g.ai[e.src]) land(e.dst, g.B[e.dst], e.k, e.src, e.n);
    checkOut();
    mem.set('save', { code: R.code, game: g.game, last: R.last, out: R.out, pend: R.pend, board: g.me.dead ? null : g.me.save() });
    return;
  }
  R.out = []; R.pend = null;
  if (j.phase === 'end' && (R.view === 'end' || G)) return endOnline(j);
  lobby(j);
}
// another phone's side, played along here: same rounds and attacks, with their exact towers, hearts and gold
function copyOf(g, p, j) { let b = g.B[p.slot]; if (!b || !b.step) { b = g.B[p.slot] = new Board(j.seed); b.ghost = true; b.fromSnap(p.st, tickNow(j)); b.last = JSON.stringify(p.st); g.shown = null; } else if (p.st) { const s = JSON.stringify(p.st); if (s !== b.last) { b.last = s; b.mirror(p.st); } } if (p.out !== null && !b.dead) b.die(); }
const tickNow = j => Math.max(0, Math.floor((serverNow() - j.start) / 1000 / DT));
function begin(j) {
  const mine = j.players.find(p => p.slot === j.me), s = mem.get('save', null), b = new Board(j.seed, (mem.get('kit4', null) || {}).game === R.code + j.game ? mem.get('kit4').k : full4());
  if (mine.out !== null) b.dead = true;
  else if (s && s.code === R.code && s.game === j.game && s.board) b.load(s.board);
  else if (mine.st) b.fromSnap(mine.st, tickNow(j));
  if (!(s && s.code === R.code && s.game === j.game)) { R.out = []; R.pend = null; }
  start({ online: true, game: j.game, at: j.start, slot: j.me, P: j.players, B: { [j.me]: b, ...Object.fromEntries(j.players.filter(p => p.slot !== j.me).map(p => [p.slot, null])) }, ai: {}, late: mine.out === 0, learn: 0 });
  for (const p of j.players) if (p.slot !== j.me) copyOf(G, p, j);
  R.view = 'play'; if (b.dead) say(mine.out ? 'You are out this game' : 'This game already started', 5);
}

/* ---------- room screen ---------- */
function lobby(j) {
  if (pick || R.view === 'guide') return; G = null; V = null; layout(); backdrop(); const host = j.host === j.me, full = j.players.length > 5, bots = j.players.filter(p => p.bot).length;
  if (R.view !== 'lobby') {
    R.view = 'lobby';
    app.innerHTML = `<div class="lobby"><div class="box"><button class="code" data-c="code">${codeHTML(R.code)}</button><p class="or">Tap the code to copy it</p>
      <div class="pair three"><button class="green" data-c="wa">WhatsApp</button><button class="gold" data-c="qr">QR code</button><button class="blue" data-c="link">Copy link</button></div>
      <div class="list" id="who"></div><div class="pair" id="bots"></div><p class="msg" id="msg"></p><button class="big green" data-a="start" id="go"></button><div class="pair"><button class="blue" data-a="kit">My heroes</button><button class="grey" data-a="leave">Leave room</button></div></div></div>`;
  }
  const row = Array.from({ length: 6 }, (_, i) => { const p = j.players[i]; return p ? `<div class="line${p.slot === j.me ? ' me' : ''}"><b>${i + 1}</b><span>${esc(p.name)}</span><span>${p.wins ? p.wins + (p.wins > 1 ? ' wins' : ' win') : p.slot === j.host ? 'Host' : p.bot ? 'Bot' : p.away ? 'Away' : 'Ready'}</span></div>` : '<div class="line open"><b></b><span>Open spot</span><span></span></div>'; }).join('');
  if (R.seen && j.players.length > R.seen) R.qr = ''; R.seen = j.players.length; // someone got in: back to the player list
  const w = $('#who'), show = R.qr || row; if (w._h !== show) w.innerHTML = w._h = show; put($('[data-c=qr]'), R.qr ? 'Players' : 'QR code');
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

/* ---------- before every battle: who you face, which map, and the heroes you bring ---------- */
const BOTS = ['Rocky', 'Pickles', 'Turbo', 'Waffles', 'Bruno', 'Noodle'];
function lockKit() { const k = V.list.length === 3 ? V.list : fillKit(V.list), all = [...k, bonusFor(k)]; mem.set('kit3', k); if (V.game) mem.set('kit4', { game: R.code + V.game, k: all }); V.done = true; return all; }
const fillKit = l => { const out = [...l]; for (const k of ['popper', 'mage', 'goldie', 'shadow']) if (out.length < 3 && !out.includes(k)) out.push(k); return out; };
function versus(o) {
  G = null; demo = null; if (document.activeElement) document.activeElement.blur(); V = { ready: false, list: [...kit()], see: '', seed: o.seed ?? seedFor(mem.get('map', 0)), until: performance.now() + 30000, P: [{ slot: 0, name: mem.get('name', '') || 'You' }, { slot: 1, name: BOTS[Math.floor(Math.random() * 6)], ready: true }], me: 0, ...o };
  app.innerHTML = `<div class="vcard me"><b id="vn"></b><small id="vr"></small><i></i></div><div class="vtime"><small>Starts in</small><b id="vt"></b></div><div class="vcard foe"><b id="fn"></b><small id="fr"></small><i></i></div>
    <div class="vmap"><h3>${PLACES[V.seed % PLACES.length]}</h3><div id="field"></div><button class="grey" data-a="vquit" id="quit">Quit</button></div>
    <div class="vpick"><h3>Choose 3 heroes</h3><div class="vgrid">${Object.keys(TOWERS).map(k => `<button class="card" data-vk="${k}"><img src="${IC[k]}" alt="" draggable="false"><span>${TOWERS[k].name}</span><b>${TOWERS[k].cost}</b></button>`).join('')}</div><p id="vi"></p></div>
    <div class="vside"><h3>Your heroes</h3><div class="vslots" id="vs"></div><div class="vpow">${Object.entries({ boost: 'Boost', rush: 'Rush', cash: 'Tribute' }).map(([k, n]) => `<div>${PIC[k]}<small>${n}</small></div>`).join('')}</div><button class="gold" data-a="vrandom">Surprise me</button><button class="green" data-a="vready" id="vgo">Ready</button></div>`;
  layout(); W.setGhost(null); W.setBoards(new Board(V.seed)); W.key = ''; vsKit(); vsHud(); fit(); setMood(0);
}
function vsKit() {
  $$('[data-vk]').forEach(e => e.classList.toggle('has', V.list.includes(e.dataset.vk)));
  $('#vs').innerHTML = [0, 1, 2].map(i => { const k = V.list[i]; return k ? `<button class="card" data-vx="${k}"><img src="${IC[k]}" alt="" draggable="false"><span>${TOWERS[k].name}</span><em>\u00d7</em></button>` : '<div class="slot">Pick one</div>'; }).join('') + '<div class="slot what"><b>?</b><span>Bonus</span></div>';
  put($('#vi'), V.see ? TOWERS[V.see].name + ': ' + TOWERS[V.see].info : 'A surprise hero joins you every battle'); 
}
function vsHud() {
  if (!V || !$('#vt')) return; const mine = V.P.find(p => p.slot === V.me) || V.P[0], foes = V.P.filter(p => p !== mine), left = V.start ? (V.start - serverNow()) / 1000 - 4 : (V.until - performance.now()) / 1000, rec = mem.get('rec', { wins: 0, games: 0 }), lost = rec.games - rec.wins, f = foes[0] || { name: '' };
  put($('#vt'), Math.max(0, Math.ceil(left))); put($('#vn'), mine.name); put($('#vr'), rec.wins + (rec.wins === 1 ? ' win, ' : ' wins, ') + lost + (lost === 1 ? ' loss' : ' losses'));
  put($('#fn'), foes.length > 1 ? foes.length + ' rivals' : f.name); const set = foes.filter(p => p.ready).length;
  put($('#fr'), V.level ? LEVELS[V.level].name + ' rival' : foes.length > 1 ? set + ' of ' + foes.length + ' ready' : (f.wins || 0) + (f.wins === 1 ? ' win here' : ' wins here'));
  $('.vcard.me').classList.toggle('ok', V.ready); $('.vcard.foe').classList.toggle('ok', set === foes.length);
  const go = $('#vgo'), n = 3 - V.list.length; put(go, V.ready ? 'Waiting' : n ? 'Pick ' + n + ' more' : 'Ready'); go.disabled = V.ready || n > 0; $('.vpick').classList.toggle('off', V.ready);
  if (V.quit && performance.now() > V.quit) V.quit = 0; put($('#quit'), V.quit ? 'Sure?' : 'Quit');
  if (left <= 0 && !V.done && !V.start) goSolo();
}
function goSolo() { if (V.done) return; V.done = true; const l = V.level; gate(() => solo(l)); }
/* temple doors: they close over the screen, the scene changes, and they open again */
function gate(fn) { const g = document.getElementById('gate'); g.className = 'shut'; setTimeout(() => { fn && fn(); setTimeout(() => { g.className = 'open'; }, 260); }, 260); }
function banner(won) { const e = document.createElement('div'), f = '<svg viewBox="0 0 40 80"><path d="M20 2c3 9 13 13 13 24 0 8-6 13-13 13S7 34 7 26c0-6 4-8 6-14 2 3 3 5 4 8 3-5 4-11 3-18z" fill="#ff8a1f" stroke="#7a1d00" stroke-width="2.5"/><path d="M20 17c2 5 6 7 6 12 0 4-3 6-6 6s-6-2-6-6c0-5 5-6 6-12z" fill="#ffe36a"/><path d="M8 40h24l-4 10H12z" fill="#ffc83d" stroke="#6b3d00" stroke-width="2.5"/><path d="M14 50h12l-3 28h-6z" fill="#c9d2ea" stroke="#10152e" stroke-width="2.5"/></svg>'; e.id = 'banner'; e.className = won ? 'won' : ''; e.innerHTML = f + `<b>${won ? 'Victory' : 'Defeat'}</b>` + f; const old = $('#banner'); if (old) old.remove(); app.append(e); sfx(won ? 'win' : 'lose'); return e; }

/* ---------- match ---------- */
function solo(level, learn) {
  learn = learn || !mem.get('learned2', false); if (learn) level = 'easy'; const L = LEVELS[level];
  const seed = learn ? 174 : V ? V.seed : seedFor(mem.get('map', 0)), who = V && V.P[1], b = new Board(seed, learn ? ['popper', 'mage', 'goldie', 'boomer'] : lockKit()), r = new Board(seed); r.purse = learn ? 0.45 : L.purse;
  start({ online: false, level, slot: 0, P: [{ slot: 0, name: mem.get('name', '') || 'You' }, who || { slot: 1, name: BOTS[Math.floor(Math.random() * 6)] }], B: { 0: b, 1: r }, ai: { 1: new Bot(r, learn ? 0.3 : L.skill) }, learn: learn ? 1 : 0 });
}
function start(o) {
  demo = null; V = null; if (document.activeElement) document.activeElement.blur();
  G = { ...o, me: o.B[o.slot], out: [], tool: null, sel: null, mod: '', aim: null, shown: null, news: [], last: performance.now(), acc: 0, over: 0, quit: 0, line: '', speed: o.online || o.learn ? 1 : mem.get('speed', 1) }; setMood(1);
  app.innerHTML = `<div id="bar"><div class="who me"><div class="life"><i></i></div><b>${HEART}<em id="lv"></em></b><span id="mn"></span></div>
      <div class="mid"><div class="top"><div id="round"></div><small id="clk"></small></div><div class="cash">${COIN}<em id="gd"></em><b id="ec"></b><small id="ect"></small></div></div>
      <div class="who foe" data-aim="1"><div class="life"><i></i></div><span id="fn"></span><b>${HEART}<em id="fl"></em></b></div></div>
    <div id="tools"></div><div id="field"></div><div id="sends"></div><div id="strip"></div><div id="news"></div><div id="sweep"></div><div id="coach" hidden></div><div id="hand" hidden>${HAND}</div>`;
  layout(); showFoe(); drawTools(); drawStrip(); fit(); if (!G.learn) { const x = G.me.kit[3]; if (x && !G.me.towers.length) say('Bonus hero: ' + TOWERS[x].name + '!', 5); } else coach(); hud();
}
const nameOf = s => (G.P.find(p => p.slot === s) || { name: 'Someone' }).name;
// the right half always shows the rival you are attacking
function showFoe() { let s = target(); if (s === null) s = G.shownSlot ?? (G.P.find(p => p.slot !== G.slot) || {}).slot; const b = G.B[s]; if (!b || !b.step || G.shown === b) return; G.shown = b; G.shownSlot = s; W.setBoards(G.me, b); fit(); }
/* battles are always played sideways: on an upright phone the whole screen is turned */
let rot = false, LW = innerWidth, LH = innerHeight;
function layout() {
  const on = !!G || !!V || !!pick; rot = on && innerHeight > innerWidth; LW = rot ? innerHeight : innerWidth; LH = rot ? innerWidth : innerHeight; const s = document.body; s.classList.toggle('battle', on); s.classList.toggle('vs', !!V && !G); s.classList.toggle('hs', !!pick); s.classList.toggle('rot', rot); s.classList.toggle('narrow', LW / Math.max(0.78, Math.min(2, Math.min(LW / 660, LH / 393))) < 760);
  s.style.setProperty('--w', LW + 'px'); s.style.setProperty('--hh', LH + 'px'); s.style.setProperty('--k', Math.max(0.78, Math.min(2, Math.min(LW / 660, LH / 393))).toFixed(3));
}
const at = e => rot ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY };
const rectOf = e => { const b = e.getBoundingClientRect(); return rot ? { left: b.top, top: innerWidth - b.right, width: b.height, height: b.width } : b; };
const skills = w => { if (!stats(w).W.length) return ' ' + TOWERS[w.k].info; const no = misses(w); return no.length ? ' Can\u2019t hit ' + (no.length > 1 ? no.slice(0, -1).join(', ') + ' or ' + no[no.length - 1] : no[0]) : ' Hits every kind'; };
function drawTools() {
  $('#tools').innerHTML = G.me.kit.map(k => `<div class="hero"><button class="card" data-tool="${k}"><img src="${IC[k]}" alt="" draggable="false"><i></i><span>${TOWERS[k].name}</span><b></b></button><button class="pw gold" data-power="${stats({ k, A: 0, B: 4 }).power.id}"><span>${POW(k)}</span><em></em><i></i></button></div>`).join('') + `<div class="orbs">${['boost', 'rush', 'cash'].map(k => `<button class="orb" data-${k}="1">${PIC[k]}<em></em></button>`).join('')}</div>`;
  $('#sends').innerHTML = `<div class="grid">${SENDS.map((s, i) => `<button class="card send" data-send="${i}"><img src="${IC[s.k]}" alt="" draggable="false"><i></i><b></b><u></u></button>`).join('')}</div><div class="mods"><button class="mod" data-mod="c"><span>Camo</span><small></small></button><button class="mod" data-mod="r"><span>Regrow</span><small></small></button></div>`;
}
// under the maps: powers and messages, or the upgrades of the tower you tapped
function drawStrip() {
  const el = $('#strip'); if (!el) return; const w = G.sel; G.pw = '';
  el.className = w ? 'up2' : ''; el.innerHTML = w ? `<div class="face"><img src="${W.portrait(w)}" alt=""><small></small></div><div class="ctl"><b>${TOWERS[w.k].name}</b><button class="blue" data-a="target"><i>\u25c0</i><span></span><i>\u25b6</i></button><button class="red" data-a="sell"><span></span></button></div>${['A', 'B'].map(p => `<button class="up" data-up="${p}"><span></span><small></small><b></b><i>${'<u></u>'.repeat(4)}</i></button>`).join('')}`
    : `<div class="hint" id="hint"></div><div class="btns">${G.P.length > 2 ? '<button class="grey" data-aim="1">Next rival</button>' : ''}${G.online ? '' : `<button class="grey" data-a="speed" id="speed">${G.speed}x</button>`}<button class="grey" data-a="quit" id="quit">Quit</button></div>`;
}
const drawCards = drawStrip;
// who gets your attacks: tap a player up top to change it
function target() { const up = G.P.filter(p => p.slot !== G.slot && G.B[p.slot] && !G.B[p.slot].dead); if (!up.length) return null; if (!up.some(p => p.slot === G.aim)) G.aim = up[Math.floor(Math.random() * up.length)].slot; return G.aim; }
const kindName = k => { const [a, m = ''] = k.split('_'); return (m.includes('c') ? 'Camo ' : '') + (m.includes('r') ? 'Regrow ' : '') + MONSTERS[a].name; };
function land(slot, b, k, src, n) { if (!b || b.dead || !b.recv) return; b.recv(k, src, n); if (!G) return; if (slot === G.slot && G.news.length < 2) { say(nameOf(src) + ' sent ' + n + ' ' + kindName(k) + '!', 2); sfx('alarm'); } }
function attack(i) {
  const s = SENDS[i], b = G.me, f = b.form(s), to = target(), m = MONSTERS[s.k].big ? '' : G.mod; if (to === null) return;
  if (b.reach < s.from) return warn(MONSTERS[s.k].name + ' unlocks in round ' + s.from); const r = b.send(s, to, m); if (r === 'wait') return warn('5 attacks are lined up already'); if (r) return warn(short(b, MONSTERS[s.k].name, b.price(s, m)));
  sfx('send'); const g = b.gain(s); G.warn = { s: 'Sent ' + f.n + ' to ' + nameOf(to) + '. Income ' + (g >= 0 ? '+' + g : g), t: performance.now() + 1800 }; if (G.learn === 5) coach(6);
}
function say(t, s = 3) { if (t.length > 27) { G.warn = { s: t, t: performance.now() + s * 1000 }; return; } if (s <= 1.5) { G.news = []; G.said = 0; } G.news.push({ t, s }); if (G.news.length > 3) G.news.splice(1, 1); }
function fit() {
  if (!W) return; if (pick) return W.resize(LW, LH, { x: LW * 0.3, y: 0, w: LW * 0.4, h: LH }); if (!G && !V) return W.resize(innerWidth, innerHeight, { x: Math.max(6, innerWidth / 2 - 260), y: 120, w: Math.min(innerWidth - 12, 520), h: Math.max(200, innerHeight * 0.5) });
  const f = rectOf($('#field')); W.resize(LW, LH, { x: f.left + 1, y: f.top + 1, w: f.width - 2, h: f.height - 2 });
}
const life = (e, v) => { const q = Math.max(0, v / HEARTS); if (e._q === q) return; e._q = q; e.style.transform = 'scaleX(' + q + ')'; e.style.background = `hsl(${Math.round(q * 115)} 85% 48%)`; };
function hud() {
  const b = G.me, ghost = G.online && b.dead, wait = G.online ? Math.ceil((G.at - serverNow()) / 1000) : 0, now = performance.now(), t = b.t; showFoe(); const f = G.shown, foes = G.P.filter(p => p.slot !== G.slot && G.B[p.slot] && !G.B[p.slot].dead), many = G.P.length > 2;
  for (const [q, n] of [['#mn', nameOf(G.slot)], ['#fn', nameOf(G.shownSlot)]]) if ($(q)._v !== n) { put($(q), n);  } put($('#lv'), b.dead ? 0 : b.lives); life($('.me .life i'), b.dead ? 0 : b.lives); put($('#gd'), Math.floor(b.gold)); put($('#round'), 'Round ' + Math.max(1, b.wave)); put($('#ec'), '+' + b.income()); put($('#ect'), 'in ' + Math.max(1, Math.ceil(6 - t % 6))); put($('#clk'), b.wave ? clock(t) : 'Get set'); $('.mid').classList.toggle('rich', b.cashT > t);
  if (f) { put($('#fl'), f.dead ? 0 : f.lives); life($('.foe .life i'), f.dead ? 0 : f.lives); }
  if (G.quit && now > G.quit) G.quit = 0; put($('#quit'), G.quit ? 'Sure?' : 'Quit');
  $$('[data-mod]').forEach(e => { const m = e.dataset.mod, ok = b.modOk(m), on = G.mod.includes(m); put(e.querySelector('small'), ok ? on ? 'On' : 'Off' : 'Round ' + MODS[m].from); e.className = 'mod' + (on ? ' on' : ok ? '' : ' lock'); });
  const h = $('#hint'), late = G.warn && now < G.warn.t;
  $('#news').hidden = !G.sel; if (G.sel) {
    const w = G.sel; put($('#news'), late ? G.warn.s : stats(w).fly && !w.chase ? 'Tap your map to send Hermes there' : TOWERS[w.k].name + '.' + skills(w));
    $$('[data-up]').forEach(e => { const p = e.dataset.up, s = b.step1(w, p), n = w[p] || 0; put(e.querySelector('span'), s.max ? 'Maxed out' : s.name); put(e.querySelector('small'), s.max ? TOWERS[w.k][p][3][0] : s.text); put(e.querySelector('b'), s.max ? 'Top power' : s.lock ? 'Locked' : s.cost + ' gold'); e.querySelectorAll('u').forEach((u, i) => u.className = i < n ? 'on' : ''); e.className = 'up' + (s.max ? ' own' : s.lock ? ' lock' : b.gold < s.cost ? ' poor' : '') + (n === 3 ? ' max' : ''); }); put($('[data-a=sell] span'), 'Sell ' + b.sellFor(w)); put($('.face small'), (w.p || 0) + (w.p === 1 ? ' pop' : ' pops')); const aim = stats(w).W.some(g => !g.all && !g.mine), tg = $('[data-a=target]'); put(tg.querySelector('span'), stats(w).fly ? w.chase ? 'Chase' : 'Follow' : aim ? AIMS[w.tg || 0] : 'All'); tg.classList.toggle('dim', !aim);
  } else {
    put(h, ghost ? G.late ? 'You\u2019re in the next game. Watch the battle!' : 'Your temple fell. Watch who survives!' : wait > 0 ? 'Starting in ' + wait + '. Place your heroes!' : late ? G.warn.s
      : G.tool ? b.gold < b.cost(G.tool) ? short(b, TOWERS[G.tool].name, b.cost(G.tool)) : TOWERS[G.tool].name + ': ' + TOWERS[G.tool].info : G.line || tip(b) || (b.towers.length < 2 ? 'Drag a hero onto your side' : many && b.sent < 2 ? 'Tap Next rival to switch who you attack' : coming(b)));
    h.classList.toggle('hot', !!G.line && !late && !ghost && wait <= 0 && !G.tool);
  }
  // three powers for everyone, charging up at the start, and the super power under each hero
  const warm = b.warm(); for (const [q, n, on] of [['boost', b.boosts, b.boostT - t], ['rush', b.rushes, b.rushT - t], ['cash', b.cash, b.cashT - t]]) { const e = $('[data-' + q + ']'); put(e.querySelector('em'), warm > 0 ? Math.ceil(warm) : on > 0 ? Math.ceil(on) : '\u00d7' + n); e.className = 'orb' + (warm > 0 || on <= 0 && n < 1 ? ' dim' : on > 0 ? ' on' : ''); }
  const P = b.powers(); $$('[data-power]').forEach(e => { const p = P.find(p => p.id === e.dataset.power); put(e.querySelector('em'), p ? p.ready ? p.ready > 1 ? '\u00d7' + p.ready : '' : Math.ceil(p.left) : ''); e.querySelector('i').style.transform = 'scaleX(' + (p && !p.ready ? p.left / p.cool : 0) + ')'; e.className = 'pw gold' + (p ? p.ready ? '' : ' dim' : ' off'); });
  const fill = (e, cost, lock) => { const q = b.dead || lock ? 0 : Math.min(1, b.gold / cost); e.querySelector('i').style.transform = 'scaleY(' + (1 - q) + ')'; e.classList.toggle('poor', q < 1); e.classList.toggle('shut', !!lock); };
  $$('[data-tool]').forEach(e => { const k = e.dataset.tool, c = b.cost(k); put(e.querySelector('b'), c); fill(e, c); e.classList.toggle('on', G.tool === k); });
  $$('[data-send]').forEach(e => { const s = SENDS[+e.dataset.send], lock = b.reach < s.from, m = MONSTERS[s.k].big ? '' : G.mod, c = b.price(s, m), g = b.gain(s); put(e.querySelector('b'), lock ? 'Round' : c); e.classList.toggle('lng', !lock && c > 999); e.classList.toggle('xl', !lock && c > 9999); put(e.querySelector('u'), lock ? s.from : g > 0 ? '+' + g : g); e.querySelector('u').className = lock ? 'rd' : g < 0 ? 'bad' : g ? '' : 'nil'; fill(e, c, lock); });
}
function coming(b) { const n = b.next(), names = []; for (const [k, , m] of n.k) { const s = (m.includes('c') ? 'Camo ' : '') + MONSTERS[k].name; if (!names.includes(s)) names.push(s); } return 'Round ' + n.w + ' in ' + n.s + ': ' + names.slice(0, 3).join(', '); }
// tells you what you are missing when it matters
function tip(b) { const T = b.towers; return b.mons.some(m => m.camo) && !T.some(w => w.sight || stats(w).camo) ? 'Camo! Get Hades or a camo upgrade' : b.mons.some(m => m.k === 'metal') && !T.some(w => !misses(w).includes('metal') && stats(w).W.length) ? 'Metal! Get Cyclops or a metal upgrade' : ''; }
const tell = s => { G.warn = { s, t: performance.now() + 1500 }; };
const warn = s => { G.warn = { s, t: performance.now() + 1600 }; sfx('no'); };

/* ---------- guided first game: the battle waits until each step is done ---------- */
const STEPS = {
  1: { t: 'Balloons are coming for your temple! Drag a Spartan onto the green circle.', at: () => G.goal },
  2: { t: 'Nice! Heroes pop balloons by themselves. Watch!' },
  3: { t: 'Now make it stronger. Tap your Spartan.', at: () => G.can },
  4: { t: 'Every upgrade says what it does. Tap Sharp Spears.' },
  5: { t: 'Time to attack! Tap Red to send 8 balloons at your rival.' },
  6: { t: 'Attacks also raise your income. Gold comes every 6 seconds. Defend or attack, you choose!' },
};
function coach(n) {
  if (n) G.learn = n; const s = STEPS[G.learn], el = $('#coach'); G.stepAt = performance.now();
  if (G.learn === 1) { const p = G.me.spots('popper')[0]; G.goal = { c: p[1], r: p[2] }; G.me.gold = Math.max(G.me.gold, G.me.cost('popper') + 20); }
  if (G.learn === 3) { G.can = G.me.towers.find(w => w.k === 'popper') || G.me.towers[0]; G.me.gold = Math.max(G.me.gold, G.me.step1(G.can, 'B').cost + 40); }
  if (G.learn === 5) { G.sel = null; G.me.gold = Math.max(G.me.gold, 100); drawCards(); }
  el.hidden = !s; if (s) put(el, s.t); fit();
}
const frozen = () => window.TWHOLD || G.learn && [1, 3, 4, 5].includes(G.learn);
function coachTick(now) {
  if (!G.learn) return; const n = G.learn, el = $('#hand'), age = now - G.stepAt;
  if (n === 2 && age > 7000 && G.me.kills >= 2 || n === 2 && age > 16000) return coach(3);
  if (n === 6 && age > 7500) { mem.set('learned2', true); G.learn = 0; $('#coach').hidden = true; el.hidden = true; return fit(); }
  const mid = q => { const e = $(q); if (!e) return null; const b = rectOf(e); return { x: b.left + b.width / 2, y: b.top + b.height * 0.55 }; };
  let p = null; if (n === 1 && !G.drag) { const a = mid('[data-tool=popper]'), z = W.project(G.goal.c, G.goal.r), u = Math.min(1, Math.max(0, (age % 1900) / 1100 - 0.15)), e = u * u * (3 - 2 * u); p = { x: a.x + (z.x - a.x) * e, y: a.y + (z.y - a.y) * e }; }
  else if (n === 3) p = W.project(G.can.c, G.can.r, 0.4); else if (n === 4) p = mid('[data-up=B]'); else if (n === 5) p = mid('[data-send]');
  el.hidden = !p; if (p) el.style.transform = `translate(${p.x - 16}px,${p.y + (n === 1 ? 0 : Math.sin(now / 160) * 5)}px)`;
}
// while a step is waiting, only the thing it asks for works
function allowed(d, field) { const n = G.learn; if (!n || n === 2 || n === 6 || d.a === 'quit' || d.a === 'speed') return true; return n === 1 ? d.tool === 'popper' || field : n === 3 ? field : n === 4 ? d.up === 'B' : d.send === '0'; }

function step() {
  const sims = [G.slot, ...Object.keys(G.ai).map(Number)], foes = s => G.P.filter(p => p.slot !== s && G.B[p.slot] && !G.B[p.slot].dead).map(p => p.slot);
  // a rival just used a boost: the best clue for when to strike
  for (const p of G.P) { const f = G.B[p.slot]; if (p.slot === G.slot || !f) continue; const was = f.told; f.told = f.boosts; if (was > f.boosts && !f.dead && !G.me.dead) G.warn = { s: nameOf(p.slot) + ' used a boost! ' + (f.boosts ? f.boosts + ' left' : 'None left'), t: performance.now() + 3200 }; }
  const foe = target(); G.me.foe = foe === null ? undefined : foe;
  for (const s of sims) { G.B[s].step(); if (G.ai[s]) G.ai[s].think(foes(s), q => G.B[q]); }
  // attacks show right away here and also go through the room
  for (const s of sims) if (G.B[s].evs.length) { for (const e of G.B[s].evs) { land(e.to, G.B[e.to], e.k, s, e.n); if (R) R.out.push({ src: s, ...e }); } G.B[s].evs = []; }
  for (const p of G.P) { const q = G.B[p.slot]; if (q && q.ghost) { let n = 0; while (q.tick < G.me.tick && n++ < 40) q.step(); q.evs = []; } }
  checkOut();
  if (!G.online && !G.over && (G.me.dead || G.B[1].dead)) { G.over = G.me.t; G.won = !G.me.dead; const g = G; g.sel = null; g.tool = null; drawCards(); setTimeout(() => { if (G === g) banner(g.won); }, 500); setTimeout(() => { if (G === g) endPractice(); }, 2700); }
}
function checkOut() {
  for (const p of G.P) if (G.B[p.slot] && G.B[p.slot].dead && !G.out.includes(p.slot)) { G.out.push(p.slot); if (p.slot !== G.slot) say(p.name + ' is out!', 3); else { G.tool = null; G.sel = null; G.drag = null; drawCards(); nextSync = 0; if (G.online && !G.late) { G.fell = true; const x = banner(false); setTimeout(() => x.remove(), 2400); } } }
}

/* ---------- results ---------- */
function record(won, t, round) { const r = mem.get('rec', { wins: 0, games: 0, best: 0 }); r.games++; if (won) r.wins++; r.best = Math.max(r.best, Math.floor(t)); r.round = Math.max(r.round || 0, round); mem.set('rec', r); }
const results = (won, sub, rows, btns) => { const b = G && G.me; G = null; layout(); W.setGhost(null); if (b) W.setBoards(b); fit(); app.innerHTML = `<div class="end"><div class="box"><h1>${won ? 'You win!' : 'You lost!'}</h1><p class="tag">${sub}</p><div class="list">${rows.map((r, i) => `<div class="line${r.me ? ' me' : ''}"><b>${i + 1}</b><span>${esc(r.name)}</span><span>${r.v}</span></div>`).join('')}</div>${btns}</div></div>`; };
function endPractice() {
  const b = G.me, best = mem.get('rec', {}).round || 0, id = b.mapId + G.level, n = G.won ? b.lives >= HEARTS * 0.8 ? 3 : b.lives >= HEARTS * 0.4 ? 2 : 1 : 0; record(G.won, G.over, b.wave);
  const all = mem.get('stars', {}) || {}, had = all[id] || 0; if (n > had) { all[id] = n; mem.set('stars', all); }
  const top = [...b.towers].sort((x, y) => (y.p || 0) - (x.p || 0))[0], next = { easy: 'medium', medium: 'hard' }[G.level], who = esc(G.P[1].name), r = G.B[1];
  const won = G.won, level = G.level; results(won, won ? `${who} fell in round ${b.wave}<br>You kept ${b.lives} hearts` : `${who} beat you with ${r.lives} hearts left`, [], `<div class="bigstars">${[1, 2, 3].map(k => STAR(n >= k)).join('')}</div><div class="stats"><div><b>${b.wave}</b>Round</div><div><b>${b.kills}</b>Popped</div><div><b>${b.sent}</b>Attacks</div></div>${top && top.p ? `<div class="mvp"><img src="${IC[top.k]}" alt=""><span>Best hero: ${TOWERS[top.k].name}<br>${top.p} popped</span></div>` : ''}<button class="big green" data-n="${won && next ? next : level}">${won && next ? 'Try ' + LEVELS[next].name : 'Play again'}</button><button class="big grey" data-a="solo">Maps</button>`); G = null; setMood(0);
}
function endOnline(j) {
  const won = j.winner === j.me, host = j.host === j.me, now = performance.now();
  if (G && !G.fin) { G.fin = now; if (won || !G.fell) { G.sel = null; drawCards(); banner(won); } }
  if (G && now - G.fin < 2200) return;
  if (R.view !== 'end' || R.ended !== j.game) {
    const me = j.players.find(p => p.slot === j.me); if (G && me.out !== 0) record(won, G.me.t, G.me.wave);
    R.view = 'end'; R.ended = j.game; mem.set('save', null);
    const w = j.players.find(p => p.slot === j.winner), rows = [...j.players].sort((a, b) => (b.slot === j.winner) - (a.slot === j.winner) || (b.out ?? 9e15) - (a.out ?? 9e15)).map(p => ({ me: p.slot === j.me, name: p.name, v: p.wins + (p.wins === 1 ? ' win' : ' wins') }));
    results(won, won ? 'Last temple standing. Go brag.' : esc(w ? w.name : 'Someone') + ' takes the crown', rows, '<p class="msg" id="msg"></p><button class="big green" data-a="start" id="go"></button><button class="big grey" data-a="room">Back to room</button>');
  }
  const go = $('#go'), ok = host && j.players.length > 1; go.disabled = !ok; go.classList.toggle('wait', !ok); put(go, host ? 'Play again' : 'Waiting for ' + (j.players.find(p => p.slot === j.host) || { name: 'host' }).name);
}

/* ---------- clock, taps ---------- */
let lastDraw = 0, slow = 0;
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(0.1, (now - lastDraw) / 1000); lastDraw = now;
  if (R && now > nextSync && !inflight) sync();
  if (V && !G) { fit(); W.draw(dt); if (now - (V.at || 0) > 200) { V.at = now; vsHud(); } return; }
  if (!G) { if (demo) { demo.acc += dt; while (demo.acc >= DT) { demo.acc -= DT; demo.b.step(); demo.bot.think([]); demo.b.lives = HEARTS; demo.b.evs = []; if (demo.b.t > 250) { demo = null; backdrop(); } } fit(); W.draw(dt, { alpha: demo.acc / DT }); } else { fit(); W.draw(dt); } return; }
  let alpha = 1;
  if (G.online) {
    const want = (serverNow() - G.at) / 1000 / DT, goal = Math.floor(want); let n = 0;
    while (G.me.tick < goal && n++ < 300) { for (const s in G.ai) while (G.B[s].tick < G.me.tick) G.B[s].step(); step(); }
    alpha = want - goal;
  } else if (!frozen()) { G.acc += Math.min(0.25, (now - G.last) / 1000) * G.speed; while (G.acc >= DT) { G.acc -= DT; if (!G.over) step(); } alpha = G.acc / DT; }
  G.last = now;
  if (G.sel && !G.me.towers.includes(G.sel)) { G.sel = null; drawCards(); }
  const t1 = G.learn === 1 && !(G.drag && G.drag.over);
  W.setGhost(G.drag && G.drag.over ? G.drag.over : null); if (t1) { W.spot.position.set(G.goal.c + 0.5 - COLS / 2, 0.04, G.goal.r + 0.5 - ROWS / 2); W.spot.material.color.set(0x35e05a); }
  const al = frozen() ? 0 : Math.max(0, Math.min(1, alpha)), d2 = dt * (G.speed > 1 && !frozen() ? 1.5 : 1); W.force = t1; W.draw(d2, { alpha: al, sel: G.sel, on: heard }, { alpha: al });
  coachTick(now); if (!G) return;
  // slow phones get a slightly softer picture instead of a slideshow
  if (dt > 0.03 && dt < 0.1) { if (++slow > 60 && W.quality > 0.55) { W.quality -= 0.2; slow = 0; fit(); } } else slow = Math.max(0, slow - 1);
  if (now - (G.hudAt || 0) > 90) {
    G.hudAt = now; hud();
    if (R && R.fails > 1) { G.line = 'Bad connection, still trying'; G.said = now; }
    else if (!G.said || now > G.said) { const m = G.news.shift(); G.line = m ? m.t : ''; G.said = m ? now + m.s * 1000 : 0; }
  }
}
const SND = { pop: 'pop', bomb: 'boom', shell: 'boom', blast: 'boom', rocket: 'boom', missile: 'boom', airbomb: 'boom', fireball: 'boom', zap: 'zap', lightning: 'zap', skybolt: 'zap', sparks: 'zap', magic: 'tick', ice: 'ice', beam: 'laser', beam2: 'laser', beam3: 'laser', fist: 'zap', laser: 'zap', blaze: 'zap', sun: 'zap', arrow: 'tick', wave: 'whoosh', pool: 'whoosh', kraken: 'boom', snipe: 'snipe', nails: 'tick', saw: 'tick', sawspin: 'tick', glaive: 'tick', hotglaive: 'tick', star: 'tick', dart: 'tick', bolt: 'snipe', goo: 'glub', gust: 'whoosh', wind: 'whoosh', sand: 'whoosh', twist: 'whoosh', flame: 'whoosh', firering: 'whoosh', ouch: 'ouch', boost: 'up' };
function heard(f) { if (f.k === 'pay') { sfx('coin'); return; } if (f.k === 'round') { const z = $('#sweep'); if (z) { z.innerHTML = `<b>Round ${f.w}</b>`; } if (NEWS[f.w]) { say(NEWS[f.w], 6); sfx('alarm'); } return; } if (f.k === 'power') return sfx(['nuke', 'doom', 'missile', 'kraken', 'tide'].includes(f.id) ? 'boom' : f.id === 'iceage' ? 'ice' : f.id === 'gold' || f.id === 'touch' ? 'coin' : 'up'); if (SND[f.k]) sfx(SND[f.k]); }

/* drag a card onto the map, or tap a card and then tap the map */
const short = (b, name, cost) => name + ' costs ' + cost + '. You need ' + (cost - Math.floor(b.gold)) + ' more gold';
const near = (b, c, r, k) => { if (!b.blocked(c, r, k)) return [c, r]; for (const q of TOWERS[k].extra.water ? [0.15, 0.3, 0.45, 0.7, 0.95] : [0.15, 0.3, 0.45, 0.6, 0.8, 1, 1.2]) for (let i = 0; i < 12; i++) { const x = c + Math.cos(i * 0.524) * q, y = r + Math.sin(i * 0.524) * q; if (!b.blocked(x, y, k)) return [x, y]; } return null; };
function aimAt(e) {
  const d = G.drag, up = e.pointerType === 'mouse' ? 0 : 34 * +getComputedStyle(document.body).getPropertyValue('--k'), m = at(e), p = W.tileAt(m.x, m.y - up), f = rectOf($('#field')), inside = m.x > f.left && m.x < f.left + f.width && m.y < f.top + f.height + 20 && !p.right && p.c > -0.8 && p.c < COLS && p.r > -0.9 && p.r < ROWS;
  if (G.learn === 1) { const z = W.project(G.goal.c, G.goal.r); d.over = inside ? Math.hypot(m.x - z.x, m.y - z.y) < 62 ? { k: d.k, ...G.goal, ok: true } : { k: d.k, c: p.c, r: p.r, ok: false } : null; return; }
  const g = inside && near(G.me, p.c, p.r, d.k); d.over = inside ? { k: d.k, c: g ? g[0] : p.c, r: g ? g[1] : p.r, ok: !!g } : null;
}
function place() {
  const d = G.drag; G.drag = null; const o = d.over; if (!o) return; const b = G.me;
  if (G.learn === 1 && !o.ok) return; if (b.gold < b.cost(d.k)*0.89) return warn(short(b, TOWERS[d.k].name, b.cost(d.k))); const no = b.blocked(o.c, o.r, d.k); if (no) return warn(no);
  if (b.gold < b.cost(d.k, o.c, o.r)) return warn(short(b, TOWERS[d.k].name, b.cost(d.k, o.c, o.r))); if (b.build(d.k, o.c, o.r)) { G.warn = null; sfx('build'); if (d.moved || b.gold < b.cost(d.k)) G.tool = null; if (G.learn === 1) { G.tool = null; coach(2); } }
}
addEventListener('pointerdown', e => {
  wake(); if (e.target.closest('input')) return; const el = e.target.closest('button'), d = el ? el.dataset : {}; if (el && el.disabled) return;
  if (el && !d.c) e.preventDefault();
  if (d.n) return versus({ level: d.n });
  if (V && (d.vk || d.vx)) { if (V.ready) return; const k = d.vk || d.vx, i = V.list.indexOf(k); V.see = k; if (i >= 0) V.list.splice(i, 1); else if (V.list.length < 3) V.list.push(k); else V.list[2] = k; sfx(i >= 0 ? 'tick' : 'build'); vsKit(); return vsHud(); }
  if (d.kit) { pick.see = d.kit; sfx('tick'); return kitScreen(); }
  if (d.map) { mem.set('map', +d.map); sfx('tick'); return maps(); }
  switch (d.a) {
    case 'home': if (R && R.r) { R.view = ''; return lobby(R.r); } return home();
    case 'guide': sfx('tick'); return guide();
    case 'win': sfx('tick'); return guide(true);
    case 'kit': pick = null; sfx('tick'); return kitScreen($('.maps') ? 'maps' : $('.lobby') ? 'room' : 'home');
    case 'vrandom': { if (V.ready) return; V.list = randomKit(); V.see = ''; sfx('coin'); vsKit(); return vsHud(); }
    case 'vready': { if (V.ready || V.list.length < 3) return; V.ready = true; sfx('up'); mem.set('kit3', V.list); if (V.start) { const g = V; const tryIt = n => rpc('ready', { p_code: R.code, p_secret: SID }).then(() => { nextSync = 0; }, () => { if (n && V === g) setTimeout(() => tryIt(n - 1), 700); }); tryIt(5); } else goSolo(); return vsHud(); }
    case 'vquit': if (!V.quit) { V.quit = performance.now() + 2500; return vsHud(); } if (V.start) return leave(); V = null; layout(); return maps();
    case 'kitguide': { const l = pick; if (l.list.length === 3) mem.set('kit3', l.list); pick = null; layout(); backdrop(); fit(); guide(); if (R) R.view = 'guide'; return; }
    case 'kitadd': { const i = pick.list.indexOf(pick.see); if (i >= 0) pick.list.splice(i, 1); else if (pick.list.length < 3) pick.list.push(pick.see); sfx(i >= 0 ? 'tick' : 'build'); return kitScreen(); }
    case 'kitrandom': { pick.list = randomKit(); pick.see = pick.list[0]; sfx('coin'); return kitScreen(); }
    case 'kitdone': { mem.set('kit3', pick.list); const b = pick.back; pick = null; layout(); sfx('up'); if (b === 'room' && R) { R.view = ''; return R.r && R.r.phase === 'play' ? sync() : lobby(R.r); } return b === 'maps' ? maps() : home(); }
    case 'solo': return mem.get('learned2', false) ? maps() : solo('easy', true);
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
  if (!G) return; const b = G.me, field = !el && e.target.id !== 'coach' && !e.target.closest('#tools,#sends,#strip,#bar'); if (!allowed(d, field)) return;
  if (d.send) { if (!b.dead) attack(+d.send); }
  else if (d.mod) { const m = d.mod; if (!b.modOk(m)) return warn(MODS[m].name + ' unlocks in round ' + MODS[m].from); G.mod = G.mod.includes(m) ? G.mod.replace(m, '') : G.mod + m; sfx('tick'); G.warn = { s: G.mod.includes(m) ? MODS[m].name + ' on. Attacks cost ' + MODS[m].x + ' times as much' : MODS[m].name + ' off', t: performance.now() + 2000 }; }
  else if (e.target.closest('[data-aim]')) { const up = G.P.filter(p => p.slot !== G.slot && G.B[p.slot] && !G.B[p.slot].dead); if (up.length > 1) { G.aim = up[(up.findIndex(p => p.slot === G.aim) + 1) % up.length].slot; sfx('tick'); showFoe(); G.warn = { s: 'Your attacks now go to ' + nameOf(G.aim), t: performance.now() + 1800 }; } }
  else if (d.boost) { if (b.boost()) { sfx('up'); tell('Your heroes are 80% faster!'); } else warn(b.warm() ? 'Powers charge up first' : b.boostT > b.t ? 'Boost is already on' : 'No boosts left'); }
  else if (d.rush) { if (b.rush()) { sfx('send'); tell('Your next attacks are 25% faster!'); } else warn(b.warm() ? 'Powers charge up first' : b.rushT > b.t ? 'Rush is already on' : 'No rushes left'); }
  else if (d.cash) { if (b.tribute()) { sfx('coin'); tell('Paydays are doubled for 12 seconds!'); } else warn(b.warm() ? 'Powers charge up first' : b.cashT > b.t ? 'Tribute is already on' : 'No tributes left'); }
  else if (d.power) { const p = b.powers().find(p => p.id === d.power); if (p && p.ready) { if (b.use(p.w) === 'empty') warn('Wait for balloons first'); else tell(p.name + '!'); } else if (p) warn(p.name + ' is ready in ' + Math.ceil(p.left) + ' seconds'); else { const k = b.kit.find(k => stats({ k, A: 0, B: 4 }).power.id === d.power); warn('Fully upgrade ' + TOWERS[k].name + ' to unlock ' + POW(k)); } }
  else if (d.tool) { if (b.dead) return; if (G.sel) { G.sel = null; drawStrip(); } const same = G.tool === d.tool; G.tool = d.tool; G.drag = { k: d.tool, id: e.pointerId, x: e.clientX, y: e.clientY, same, over: null }; }
  else if (d.up) { const w = G.sel, s = b.step1(w, d.up); if (b.upgrade(w, d.up)) { G.warn = null; sfx('up'); $('.face img').src = W.portrait(w); say(s.name + '!', 1.5); if (G.learn === 4) coach(5); } else if (s.max) warn('This path is maxed out'); else warn(s.lock ? 'Only one path can go past step 2' : short(b, s.name, s.cost)); }
  else if (d.a === 'sell') { b.sell(G.sel); G.sel = null; sfx('coin'); drawCards(); }
  else if (d.a === 'target') { const w = G.sel, r = rectOf(el), back = at(e).x < r.left + r.width / 2; if (stats(w).fly) { if (!stats(w).chase) return warn('Pursuit lets Hermes chase by himself'); w.chase = !w.chase; sfx('tick'); return hud(); } if (!stats(w).W.some(g => !g.all && !g.mine)) return warn(TOWERS[w.k].name + ' hits everything around'); w.tg = ((w.tg || 0) + (back ? 3 : 1)) % 4; sfx('tick'); }
  else if (field && !b.dead) {
    const m = at(e), p = W.tileAt(m.x, m.y), q = W.tileAt(m.x, m.y + 9), w = !p.right && (b.at(q.c, q.r, 0.62) || b.at(p.c, p.r, 0.62)) || null; if (p.right && !G.sel && !G.tool) return;
    if (G.learn === 3) { if (w === G.can) { G.sel = w; drawCards(); coach(4); } return; }
    if (G.sel && stats(G.sel).fly && !p.right && (!w || w === G.sel)) { const s = G.sel; s.tx = Math.max(0.2, Math.min(COLS - 0.2, p.c + 0.5)); s.ty = Math.max(0.2, Math.min(ROWS - 0.2, p.r + 0.5)); s.chase = false; G.steer = e.pointerId; sfx('tick'); }
    else if (w) { G.warn = null; G.sel = G.sel === w ? null : w; G.tool = null; drawCards(); }
    else if (G.tool && !p.right) { G.drag = { k: G.tool, id: e.pointerId, x: e.clientX, y: e.clientY, tap: 1, over: null }; const t = e.pointerType; aimAt({ pointerType: 'mouse', clientX: e.clientX, clientY: e.clientY }); G.drag.type = t; }
    else if (G.sel) { G.sel = null; drawCards(); }
    else if (b.free(p.c, p.r)) warn('Pick a hero on the left first');
  }
  hud(); keep();
});
// save right away online, so a refresh never undoes a move
function keep() { if (G && G.online && R && !G.me.dead) mem.set('save', { code: R.code, game: G.game, last: R.last, out: R.out, pend: R.pend, board: G.me.save() }); }
addEventListener('pointermove', e => { if (G && G.steer === e.pointerId && G.sel) { const m = at(e), p = W.tileAt(m.x, m.y); if (!p.right) { G.sel.tx = Math.max(0.2, Math.min(COLS - 0.2, p.c + 0.5)); G.sel.ty = Math.max(0.2, Math.min(ROWS - 0.2, p.r + 0.5)); } return; } if (!G || !G.drag || e.pointerId !== G.drag.id) return; const d = G.drag; if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 10) return; d.moved = true; aimAt(e); });
addEventListener('pointerup', e => { if (G && G.steer === e.pointerId) { G.steer = null; keep(); } if (!G || !G.drag || e.pointerId !== G.drag.id) return; const d = G.drag; if (d.moved || d.tap) { const hadTap = d.tap && !d.moved; if (hadTap) d.moved = false; place(); } else { G.drag = null; if (d.same) G.tool = null; } hud(); keep(); });
addEventListener('pointercancel', () => { if (G) G.drag = null; });
// a friend points their camera at this and lands in the room
async function qrCode(link) { const { default: make } = await import('./qr.js'), q = make(0, 'M'); q.addData(link); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`; return `<div class="qr"><svg viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="QR code to join this room"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#10152e" shape-rendering="crispEdges"/></svg></div>`; }
// copy and share only work on a full tap
app.addEventListener('click', async e => {
  const el = e.target.closest('[data-c]'); if (!el || !R) return; const link = location.origin + '/?r=' + R.code;
  if (el.dataset.c === 'qr') { sfx('tick'); const r = R; if (r.qr) r.qr = ''; else try { r.qr = await qrCode(link); } catch { return note('The QR code did not load. Try again'); } if (R === r && r.r && $('.lobby')) lobby(r.r); return; }
  if (el.dataset.c === 'code') copy(R.code, 'Code'); else if (el.dataset.c === 'link') copy(link, 'Link');
  else { const u = 'https://wa.me/?text=' + encodeURIComponent('Tower Wars! Tap to join my room:\n' + link); if (!window.open(u, '_blank')) location.href = u; }
});
addEventListener('keydown', e => { if (e.key !== 'Enter') return; if (e.target.id === 'code') enter('join'); else if (e.target.id === 'name') e.target.blur(); });
addEventListener('resize', () => { layout(); fit(); });
document.addEventListener('visibilitychange', () => { if (G) G.last = performance.now(); if (!document.hidden) nextSync = 0; });
document.addEventListener('contextmenu', e => { if (!e.target.closest('input')) e.preventDefault(); });
document.addEventListener('touchmove', e => { if (!e.target.closest('input')) e.preventDefault(); }, { passive: false });
setSound(mem.get('sound', true));
const randomKit = () => { const k = Object.keys(TOWERS); let l; do l = k.sort(() => Math.random() - 0.5).slice(0, 3); while (!l.some(x => 'popper tack shadow blade mage argo sniper poison'.includes(x))); return [...l]; };
Promise.race([document.fonts.load('20px Lilita'), new Promise(r => setTimeout(r, 1500))]).finally(() => {
  try { W = new World(document.getElementById('cv')); IC = W.icons(); } catch (e) { console.error(e); document.getElementById('gate').className = 'open'; app.innerHTML = '<div class="end"><div class="box"><h1>Tower Wars</h1><p class="tag">This browser can\u2019t show 3D graphics. Try Safari or Chrome.</p></div></div>'; return; }
  home(); requestAnimationFrame(loop); requestAnimationFrame(() => requestAnimationFrame(() => { document.getElementById('gate').className = 'open'; }));
  const q = (new URLSearchParams(location.search).get('r') || '').toUpperCase(); if (q.length === 5 && mem.get('name', '')) enter('join');
});
window.TW = { sel(w) { G.sel = w; drawCards(); hud(); }, get W() { return W; }, get G() { return G; }, get R() { return R; }, get V() { return V; }, step, get rot() { return rot; }, get vw() { return innerWidth; } };
