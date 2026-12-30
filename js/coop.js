'use strict';
// Two-player online co-op over PeerJS (WebRTC). The host runs the simulation;
// the guest sends inputs and draws the snapshots it gets back.
(() => {
const U = SB.util, D = SB.data;
const PEERJS = 'https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.4/peerjs.min.js';
const Co = SB.coop = { peer: null, conn: null, role: null, code: '', partner: null };
let sendT = 0, seen = 0, lib = null, input = { dash: false };

// claude.ai pages block peer connections, so the lobby says so there instead of failing.
Co.available = () => !(window.claude?.use) && !!window.RTCPeerConnection;

function load() {
  if (window.Peer) return Promise.resolve();
  return lib || (lib = new Promise((ok, fail) => {
    const s = document.createElement('script'); s.src = window.SB_PEERJS || PEERJS; s.onload = ok;
    s.onerror = () => { lib = null; s.remove(); fail(new Error('Could not load the networking library. Check your connection.')); };
    document.head.append(s);
  }));
}
const newCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
const opts = () => window.SB_CONFIG?.peer || undefined;
const myCard = () => ({ kind: SB.save.data.robot, look: { ...SB.save.data.equipped }, name: SB.online.cleanName(SB.save.data.name) || 'Unit' });
function cleanCard(c) {
  const look = {};
  for (const cat in SB.save.data.equipped) look[cat] = D.cosmeticById[c?.look?.[cat]]?.cat === cat ? c.look[cat] : SB.save.data.equipped[cat];
  return { kind: D.robots[c?.kind] ? c.kind : 'scout', look, name: SB.online.cleanName(c?.name) || 'Partner' };
}
const send = m => { try { if (Co.conn?.open) Co.conn.send(m); } catch { /* a dropped packet is replaced by the next one */ } };

Co.host = async status => {
  Co.close(); await load();
  Co.role = 'host'; Co.code = newCode();
  const peer = Co.peer = new window.Peer('scrapbound-' + Co.code, opts());
  peer.on('open', () => status({ code: Co.code, text: 'Share this code. Waiting for your partner…' }));
  peer.on('error', e => status({ text: 'Connection problem: ' + e.type + '. Try again.' }));
  peer.on('connection', conn => {
    if (Co.conn) return conn.close();
    Co.conn = conn;
    wire(conn, status);
  });
};
Co.join = async (code, status) => {
  Co.close(); await load();
  Co.role = 'guest'; code = code.trim().toUpperCase();
  const peer = Co.peer = new window.Peer(undefined, opts());
  status({ text: 'Connecting…' });
  peer.on('error', e => status({ text: e.type === 'peer-unavailable' ? 'No game found with that code.' : 'Connection problem: ' + e.type }));
  peer.on('open', () => {
    const conn = Co.conn = peer.connect('scrapbound-' + code, { reliable: true, serialization: 'json' });
    wire(conn, status);
    conn.on('open', () => send({ t: 'hello', v: SB.VERSION, card: myCard() }));
  });
};

function wire(conn, status) {
  seen = Date.now();
  conn.on('data', m => { seen = Date.now(); if (m && typeof m === 'object') handle(m, status); });
  conn.on('close', () => lost(conn));
  conn.on('error', () => lost(conn));
}
function lost(conn) {
  if (conn !== Co.conn) return;
  const g = SB.game.state;
  if (g && g.net && !g.over) {
    if (g.net === 'guest') SB.game.bank(SB.game.summary(false));
    if (Co.role === 'host') { // keep playing solo
      g.players.length = 1; if (g.choices) { g.choices.length = 1; SB.game.finishChoices(); }
      g.net = null; SB.toast('Partner disconnected. You are on your own.');
    } else { SB.game.leave(); SB.ui.show('coop'); SB.toast('The host disconnected.'); }
  } else SB.toast('Partner disconnected.');
  Co.close();
}
// A closed tab often sends no goodbye, so treat a long silence during a run as a disconnect.
setInterval(() => { const g = SB.game.state; if (Co.conn && g?.net && !g.over && Date.now() - seen > 10000) lost(Co.conn); }, 1000);
addEventListener('pagehide', () => Co.close());
Co.close = () => {
  const p = Co.peer; Co.conn = null; Co.peer = null; Co.role = null; Co.partner = null; Co.code = '';
  try { p?.destroy(); } catch { /* already closed */ }
};

function handle(m, status) {
  const g = SB.game.state;
  if (Co.role === 'host') {
    if (m.t === 'hello') {
      if (m.v !== SB.VERSION) return send({ t: 'refuse', why: 'Different game versions.' });
      Co.partner = cleanCard(m.card);
      send({ t: 'lobby', host: myCard(), arena: SB.save.data.arena });
      status({ code: Co.code, text: Co.partner.name + ' is linked. Press Start.', ready: true });
    } else if (m.t === 'input' && g?.players[1]) {
      const i = g.players[1].input;
      i.x = U.clamp(+m.x || 0, -1, 1); i.y = U.clamp(+m.y || 0, -1, 1); i.aim = +m.aim || 0; i.fire = !!m.fire; if (m.dash) i.dash = true;
    } else if (m.t === 'pick' && g) SB.game.pick(1, String(m.id), Number(m.slot));
    else if (m.t === 'cast' && g?.players[1]) SB.abil.use(g.players[1], Number(m.slot));
    else if (m.t === 'ult' && g?.players[1]) SB.ult.use(g.players[1]);
    else if (m.t === 'spend' && g?.players[1]) SB.abil.spend(g.players[1], String(m.what), String(m.id));
  } else {
    if (m.t === 'refuse') status({ text: m.why });
    else if (m.t === 'lobby') status({ text: `Linked with ${SB.online.cleanName(m.host?.name)}. Waiting for them to start…` });
    else if (m.t === 'start' && D.arenas[m.arena]) SB.game.start(m.arena, m.roster.map(cleanCard), 'guest', 1);
    else if (m.t === 'snap' && g?.net === 'guest') apply(g, m);
    else if (m.t === 'choices' && g) { g.choices = m.choices; SB.ui.showUpgrades(m.choices[1].options, m.choices[1].kind); }
    else if (m.t === 'end' && g && !g.over) { g.over = true; const s = m.summary; SB.save.bump('kills', s.kills); SB.save.bump('waves', s.cleared); SB.save.bump('scrap', s.scrap); SB.save.best('bestWave', s.cleared); for (const b of m.bossList || []) if (D.bosses[b]) SB.save.bump('kill_' + b); SB.game.bank(s); SB.ui.showResults(s); }
  }
}

Co.start = () => {
  if (Co.role !== 'host' || !Co.partner || !Co.conn?.open) return false;
  const roster = [myCard(), Co.partner], arena = SB.save.data.arena;
  send({ t: 'start', arena, roster });
  SB.game.start(arena, roster, 'host', 0);
  return true;
};
Co.onLevelUp = choices => { if (Co.role === 'host') send({ t: 'choices', choices }); };
Co.onEnd = s => {
  const bosses = Object.entries(D.arenas[s.arena].bosses).filter(([w]) => +w <= s.cleared).map(([, b]) => b);
  send({ t: 'end', summary: { ...s }, bossList: bosses });
};
Co.pick = (id, slot) => send({ t: 'pick', id, slot });
Co.cast = slot => send({ t: 'cast', slot });
Co.ult = () => send({ t: 'ult' });
Co.spend = (what, id) => send({ t: 'spend', what, id });
Co.dash = () => { input.dash = true; };

const R = Math.round, R2 = v => Math.round(v * 100) / 100;
function snapshot(g) {
  return {
    t: 'snap', time: R2(g.time), wave: g.wave, level: g.level, xp: R(g.xp), xpNeed: g.xpNeed, scrap: R(g.runScrap), kills: g.kills, banner: g.banner, cut: g.cut || null, choosing: !!g.choices, choiceKind: g.choiceKind, survive: R2(g.survive),
    players: g.players.map(p => ({ x: R(p.x), y: R(p.y), aim: R2(p.aim), move: p.move, hp: R(p.hp), maxHp: R(p.maxHp), shield: R(p.shield), maxShield: p.maxShield, dashCd: R2(p.dashCd), dashCdMax: R2(p.dashCdMax), down: p.down, inv: R2(p.inv), flash: R2(p.flash), recoil: R2(p.recoil), swing: R2(p.swing), bladeA: R2(p.bladeA), mods: p.mods, upgrades: p.upgrades, abil: p.abil, slots: p.slots, tp: p.tp, rewards: p.rewards, weapon: p.weapon, ocT: R2(p.ocT), domeT: R2(p.domeT), orbA: R2(p.orbA), bladeR: R(p.bladeR || 82), cdMul: p.cdMul, stats: p.stats, ult: p.ult, drones: p.drones.map(d => ({ x: R(d.x), y: R(d.y) })) })),
    enemies: g.enemies.map(e => [e.id, e.type, R(e.x), R(e.y), R(e.hp), R(e.maxHp), R2(e.face), R2(e.spawn), R2(e.flash), R2(e.wind), R2(e.fuse), R2(e.lunge), e.phase, e.affix || 0, e.stun > 0 ? 1 : 0, ...(e.boss ? [e.state, e.atk, R2(e.t), R2(e.dur), R2(e.poise), R2(e.hurtT), e.rushing ? 1 : 0] : [])]),
    shots: g.shots.map(s => [R(s.x), R(s.y), R(s.vx), R(s.vy), R2(s.a), s.fx, s.ally ? 1 : 0]),
    bullets: g.bullets.map(b => [R(b.x), R(b.y), R(b.vx), R(b.vy), b.r, b.color]),
    zones: g.zones.map(z => { const { owner, hit, ...rest } = z; return rest; }),
    turrets: g.turrets.map(t => ({ x: R(t.x), y: R(t.y), a: R2(t.a), big: t.big })),
    pickups: g.pickups.map(p => [p.type, R(p.x), R(p.y)]),
    fx: g.fxOut.splice(0)
  };
}
function apply(g, m) {
  for (const k of ['time', 'wave', 'level', 'xp', 'xpNeed', 'kills', 'banner', 'cut']) g[k] = m[k];
  g.runScrap = m.scrap; g.survive = m.survive; g.choiceKind = m.choiceKind;
  if (!m.choosing && g.choices) { g.choices = null; SB.ui.hideUpgrades(); }
  m.players.forEach((s, i) => {
    const p = g.players[i]; if (!p) return;
    const { x, y, drones, ...restP } = s;
    Object.assign(p, restP); p.drones = drones; p.tx = x; p.ty = y;
    if (Math.abs(p.x - x) > 200 || Math.abs(p.y - y) > 200) { p.x = x; p.y = y; }
  });
  const old = new Map(g.enemies.map(e => [e.id, e]));
  g.enemies = m.enemies.map(([id, type, x, y, hp, maxHp, face, spawn, flash, wind, fuse, lunge, phase, affix, stun, state, atk, t, dur, poise, hurtT, rushing]) => {
    const e = old.get(id) || { id, type, x, y, boss: !!D.bosses[type], r: (D.bosses[type] || D.enemies[type]).r };
    if (affix && !e.elite) { e.elite = true; e.affix = affix; e.r = Math.round(e.r * 1.25); }
    if (e.boss) Object.assign(e, { state, atk, t, dur, poise, hurtT, rushing: !!rushing });
    return Object.assign(e, { tx: x, ty: y, hp, maxHp, face, spawn, flash, wind, fuse, lunge, phase, stun });
  });
  g.shots = m.shots.map(([x, y, vx, vy, a, fx, ally]) => ({ x, y, vx, vy, a, fx, ally }));
  g.bullets = m.bullets.map(([x, y, vx, vy, r, color]) => ({ x, y, vx, vy, r, color }));
  g.zones = m.zones; g.turrets = m.turrets;
  g.pickups = m.pickups.map(([type, x, y]) => ({ type, x, y }));
  for (const [type, x, y, color, n, text] of m.fx) {
    if (type === 'text' && /^-\d/.test(text)) { const me = g.players[1]; if (U.dist2(x, y + 30, me.x, me.y) < 3600) { g.hurtFlash = .25; if (SB.save.data.settings.shake) g.shake = 6; } }
    SB.ent.fx(type, x, y, type === 'boom' ? g.players[1].look.boom : color, n, text);
  }
}

// Guest side: smooth between snapshots and keep effects moving.
Co.guestStep = dt => {
  const g = SB.game.state, k = 1 - Math.pow(.00001, dt);
  for (const o of [...g.players, ...g.enemies]) if (o.tx !== undefined) { o.x = U.lerp(o.x, o.tx, k); o.y = U.lerp(o.y, o.ty, k); }
  for (const s of [...g.shots, ...g.bullets]) { s.x += s.vx * dt; s.y += s.vy * dt; }
  SB.game.effects(g, dt);
};
Co.tick = dt => {
  const g = SB.game.state;
  if (!g?.net || !Co.conn?.open || g.over || (sendT -= dt) > 0) return;
  if (g.net === 'host') { sendT = .05; send(snapshot(g)); }
  else {
    sendT = .033;
    const i = SB.game.readInput();
    Object.assign(input, { x: i.x, y: i.y, aim: i.aim, fire: i.fire });
    send({ t: 'input', ...input }); input.dash = false;
  }
};
})();
