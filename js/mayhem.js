'use strict';
// MIDNIGHT MAYHEM: a self-contained ten-wave event mode. Nothing here reads the clock or the calendar;
// "midnight" is only the theme, and the event can be played at any time.
(() => {
const U = SB.util, D = SB.data, TAU = U.TAU;
const M = SB.mayhem = {};
const G = () => SB.game.state, E = () => SB.ent;

/* ---------- content ---------- */
D.arenas.midnight = {
  name: 'Midnight Mayhem', event: true, mult: 1.1, waves: 10, bosses: { 5: 'foreman', 10: 'engine' }, offset: 0,
  desc: 'A festive scrap plaza under endless fireworks.', floor: '#1b1830', line: '#39305c', accent: '#ffd23d', accent2: '#ff4fd8'
};
D.enemies.popper = { name: 'Party Popper', hp: 62, speed: 92, dmg: 13, r: 20, xp: 9, scrap: 4, color: '#ff4fd8', from: 999, cost: 3 };
D.bosses.foreman = { name: 'FOREMAN FIZZ', sub: 'Mini-boss · Master of ceremonies', hp: 1500, speed: 88, dmg: 20, r: 52, xp: 200, scrap: 70, color: '#ff4fd8' };
D.bosses.engine = { name: 'THE MIDNIGHT ENGINE', sub: 'It has been five to twelve for forty years', hp: 3400, speed: 58, dmg: 21, r: 74, xp: 320, scrap: 130, color: '#ffd23d' };

const C = (id, cat, name, desc, price, cur, look) => ({ id, cat, name, desc, price, cur, event: true, ...look });
const COSMETICS = [
  C('skin_gala', 'skin', 'Midnight Gala', 'Dress-code navy with gold piping.', 80, 'token', { c1: '#2b3a8f', c2: '#0b0f2e', glow: '#ffd76a', trim: '#ffd23d' }),
  C('skin_sparkler', 'skin', 'Sparkler', 'Burns from gold to pink and back.', 140, 'token', { c1: '#ffb43d', c2: '#8a1f6d', glow: '#ffe9a8', trim: '#ffffff', anim: [310, 110] }),
  C('head_party', 'head', 'Party Cone', 'Strictly regulation festive hardware.', 45, 'token', { shape: 'party' }),
  C('head_tophat', 'head', 'Top Hat', 'For the more formal demolition.', 90, 'token', { shape: 'tophat' }),
  C('armor_rockets', 'armor', 'Rocket Rack', 'Spare fireworks, carried responsibly.', 120, 'token', { shape: 'rockets' }),
  C('trail_streamer', 'trail', 'Streamer Trail', 'Leave the party behind you.', 60, 'token', { color: 'prism', style: 'pixel' }),
  C('atk_firework', 'attack', 'Firework Rounds', 'Little rockets in every colour.', 110, 'token', { color: 'prism', style: 'rocket' }),
  C('atk_sparkler', 'attack', 'Gold Sparklers', 'Spinning golden stars.', 70, 'token', { color: '#ffd23d', style: 'star' }),
  C('boom_firework', 'boom', 'Skyburst', 'Every scrapping ends in fireworks.', 130, 'token', { color: 'prism', style: 'firework' }),
  C('head_clockwork', 'head', 'Clockwork Crown', 'Taken from the Midnight Engine.', 0, 'ach', { shape: 'clock' }),
  C('boom_grand', 'boom', 'Grand Finale', 'The champion\'s golden burst.', 0, 'ach', { color: '#ffd23d', style: 'firework' })
];
D.cosmetics.push(...COSMETICS);
for (const c of COSMETICS) D.cosmeticById[c.id] = c;
M.shop = COSMETICS.filter(c => c.cur === 'token');
M.prizes = COSMETICS.filter(c => c.cur === 'ach');

// Collectibles are earned once, kept forever, and each one grants a title.
const K = (id, name, text, title, color, stat, goal) => ({ id, name, text, title, color, stat, goal });
M.collectibles = [
  K('whistle', "Fizz's Whistle", 'Defeat Foreman Fizz', 'Party Crasher', '#ff4fd8', 'foreman', 1),
  K('gear', 'Golden Gear', 'Scrap 20 golden machines', 'Gold Hunter', '#ffd23d', 'golden', 20),
  K('ribbon', 'Crate Ribbon', 'Open 12 celebration crates', 'Lucky Unit', '#4fd8ff', 'crates', 12),
  K('fuse', 'Endless Fuse', 'Destroy 60 machines with the Firework Launcher', 'Pyrotechnician', '#ff8a3d', 'fwKills', 60),
  K('hand', 'The Minute Hand', 'Survive all ten waves', 'Midnight Champion', '#7dff9a', 'wins', 1)
];
// The launcher is a timed override, never part of the normal weapon pool.
M.LAUNCHER = { dmg: 1.5, rate: .75, speed: .78, life: .75, count: 1, spread: 0, fw: true, fx: 'atk_firework' };

const MODS = {
  storm: { name: 'FIREWORK STORM', text: 'Shells fall everywhere. They hurt machines too.', color: '#ff8a3d' },
  frenzy: { name: 'PARTY FRENZY', text: 'Machines are faster and drop more experience.', color: '#ff4fd8' },
  giants: { name: 'BIG NIGHT OUT', text: 'Fewer machines, much bigger ones.', color: '#b77bff' },
  crowd: { name: 'DOUBLE BOOKING', text: 'Twice the guests, each one flimsier.', color: '#4fd8ff' },
  goldrush: { name: 'GOLD RUSH', text: 'Golden machines everywhere.', color: '#ffd23d' },
  overdrive: { name: 'ENCORE', text: 'Your abilities recharge twice as fast. Machines are tougher.', color: '#7dff9a' },
  blackout: { name: 'BLACKOUT', text: 'The lights are out. Watch the sparks.', color: '#8fb4ff' },
  shortfuse: { name: 'SHORT FUSE', text: 'Wrecks pop a moment after they fall.', color: '#ff5a3d' }
};
M.mods = MODS;

// Budget, machine mix (repeats weight the pick), elites and golden machines for each wave.
const WAVES = [
  null,
  { budget: 9, mix: ['scrapper', 'scrapper', 'drone'], elites: 0, gold: 1, title: 'DOORS OPEN', sub: 'Warm up. The golden ones carry tokens.' },
  { budget: 16, mix: ['scrapper', 'drone', 'ranger'], elites: 1, gold: 1, title: 'GUEST LIST', sub: 'An elite has arrived' },
  { budget: 24, mix: ['scrapper', 'drone', 'ranger', 'bomber', 'bruiser'], elites: 2, gold: 2, title: 'FULL HOUSE', sub: 'Elites on the floor' },
  { budget: 27, mix: ['popper', 'popper', 'popper', 'drone', 'scrapper'], elites: 1, gold: 2, title: 'PARTY INVASION', sub: 'Poppers lob shells that burst into shrapnel' },
  { boss: true },
  { budget: 30, mix: ['scrapper', 'drone', 'ranger', 'popper', 'bruiser'], elites: 2, gold: 2 },
  { budget: 34, mix: ['scrapper', 'bomber', 'ranger', 'popper', 'bruiser'], elites: 2, gold: 2 },
  { budget: 38, mix: ['drone', 'bruiser', 'popper', 'ranger', 'sentinel', 'scrapper', 'scrapper'], elites: 3, gold: 2 },
  { budget: 44, mix: ['scrapper', 'drone', 'bomber', 'popper', 'bruiser', 'sentinel', 'ranger'], elites: 3, gold: 3 },
  { boss: true }
];
M.waves = WAVES;

/* ---------- run setup ---------- */
M.start = () => {
  SB.audio.init(); SB.coop.close();
  const d = SB.save.data;
  if (!SB.save.unlocked(D.robots[d.robot])) d.robot = 'scout';
  SB.game.start('midnight', [{ kind: d.robot, look: { ...d.equipped }, name: d.name || 'Unit' }]);
  const g = G();
  g.xpMul = 1.5; // ten waves instead of twenty, so levels come faster
  g.event = { mod: null, order: Object.keys(MODS).sort(() => Math.random() - .5), crates: [], tokens: 0, golden: 0, opened: 0, fwKills: 0, foreman: false, goldLeft: 0, elites: 0, size: 0, spawned: 0, storm: 2, sky: 0, double: 0, crateT: 0 };
  for (const p of g.players) p.ev = { rate: 0, speed: 0, dmg: 0, fw: 0 };
  g.banner = { title: 'MIDNIGHT MAYHEM', sub: 'Ten waves. One very old clock.', t: 2.6 };
};

M.startWave = g => {
  const A = D.arenas.midnight, w = ++g.wave, plan = WAVES[w] || WAVES[9], ev = g.event, boss = A.bosses[w];
  g.phase = 'fight'; g.vacuum = false; g.waveKind = 'normal'; g.survive = 0; g.elitesLeft = 0; g.spawnT = .2;
  g.hpMult = (1 + (w - 1) * .1) * [.75, .85, .95, 1.05, 1.05, 1.25, 1.35, 1.45, 1.55, 1.6][w - 1]; g.dmgMult = (1 + (w - 1) * .035) * [.6, .72, .85, .95, 1, 1.2, 1.25, 1.35, 1.4, 1.45][w - 1];
  ev.mod = w >= 6 && w <= 9 ? ev.order[w - 6] : null;
  const p = g.players[0];
  if (boss) {
    g.queue = []; g.pool = [];
    const hp = (w === 5 ? 1.25 : 2), y = p.y > g.H / 2 ? g.H * .33 : g.H * .67;
    SB.enemies.spawn(boss, g.W / 2, Math.max(260, y), hp, w === 5 ? 1.05 : 1.45);
    g.banner = { title: D.bosses[boss].name, sub: D.bosses[boss].sub, t: 3 };
    M.dropCrate(g);
    return;
  }
  let budget = plan.budget * (ev.mod === 'giants' ? .55 : ev.mod === 'crowd' ? 1.8 : 1);
  const q = [];
  for (let guard = 0; budget > 0 && guard < 200; guard++) { const t = U.pick(plan.mix); q.push(t); budget -= D.enemies[t].cost; }
  if (plan.mix.includes('sentinel') && !q.includes('sentinel')) q[0] = 'sentinel';
  g.queue = q; g.pool = [...new Set(q)];
  ev.size = q.length; ev.spawned = 0; ev.elites = plan.elites; ev.goldLeft = plan.gold + (ev.mod === 'goldrush' ? 5 : 0); ev.storm = 1.5;
  const mod = MODS[ev.mod];
  g.banner = mod ? { title: mod.name, sub: `Wave ${w} · ${mod.text}`, t: 3.2 } : { title: plan.title, sub: plan.sub, t: 2.4 };
  E().snd('wave');
  if (w === 2 || w === 4 || w === 6 || w === 8 || w === 9) M.dropCrate(g);
  if (w === 3 || w === 7) M.dropCrate(g, 'launcher');
};

// Called for every machine that enters the arena during a wave.
M.onSpawn = (g, e) => {
  const ev = g.event; if (!ev || e.boss) return;
  const left = Math.max(1, ev.size - ev.spawned); ev.spawned++;
  if (ev.elites > 0 && !e.elite && ev.spawned > 2 && Math.random() < ev.elites / left) { ev.elites--; SB.waves.makeElite(e, g.wave < 6 ? U.pick(['armored', 'overcharged']) : undefined); }
  if (ev.goldLeft > 0 && !e.elite && Math.random() < ev.goldLeft / left) { ev.goldLeft--; e.golden = true; e.hp = e.maxHp = e.maxHp * 2; e.speed *= 1.15; }
  if (ev.mod === 'frenzy') e.speed *= 1.3;
  if (ev.mod === 'giants') { e.r = Math.round(e.r * 1.3); e.hp = e.maxHp = e.maxHp * 1.7; }
  if (ev.mod === 'crowd') e.hp = e.maxHp = e.maxHp * .65;
  if (ev.mod === 'overdrive') e.hp = e.maxHp = e.maxHp * 1.35;
};

M.onKill = (g, e, p) => {
  const ev = g.event; if (!ev) return;
  const tokens = n => { for (let i = 0; i < n; i++) g.pickups.push({ type: 'token', value: 1, x: e.x + U.rand(-16, 16), y: e.y + U.rand(-16, 16), vx: U.rand(-150, 150), vy: U.rand(-150, 150), pull: false, id: ++g.nextId }); };
  if (e.golden) {
    ev.golden++; tokens(ev.mod === 'giants' ? 5 : 3); E().fx('text', e.x, e.y - 40, '#ffd23d', 2, 'GOLDEN'); E().fx('ring', e.x, e.y, '#ffd23d', 130); E().snd('core');
    if (Math.random() < .16) M.dropCrate(g, null, e.x, e.y);
  }
  if (e.boss) { tokens(e.type === 'engine' ? 20 : 10); if (e.type === 'foreman') { ev.foreman = true; M.dropCrate(g, 'launcher', e.x, e.y); } }
  if (p?.ev?.fw > 0) ev.fwKills++;
  if (ev.mod === 'frenzy') g.pickups.push({ type: 'xp', value: D.enemies[e.type]?.xp * .5 || 3, x: e.x, y: e.y, vx: 0, vy: 0, pull: false, id: ++g.nextId });
  if (ev.mod === 'shortfuse' && !e.boss) g.zones.push({ kind: 'warn', x: e.x, y: e.y, r: 74, t: .9, max: .9, dmg: 11 * g.dmgMult, color: '#ff5a3d' });
};

/* ---------- crates and buffs ---------- */
M.dropCrate = (g, kind = null, x, y) => {
  if (g.event.crates.length >= 6) return;
  const p = g.players[0];
  if (x === undefined) { const a = U.rand(TAU), d = U.rand(150, 270); x = p.x + Math.cos(a) * d; y = p.y + Math.sin(a) * d; }
  g.event.crates.push({ id: ++g.nextId, kind, x: U.clamp(x, 130, g.W - 130), y: U.clamp(y, 150, g.H - 130), fall: 1.1 });
};
const BUFFS = {
  launcher: { name: 'FIREWORK LAUNCHER', color: '#ff8a3d', apply: p => { p.ev.fw = 14; } },
  rate: { name: 'ADRENALINE: FASTER FIRE', color: '#ffd23d', apply: p => { p.ev.rate = 18; } },
  speed: { name: 'SUGAR RUSH: SPEED', color: '#4fd8ff', apply: p => { p.ev.speed = 18; } },
  dmg: { name: 'HEADLINER: MORE DAMAGE', color: '#ff5d6c', apply: p => { p.ev.dmg = 18; } },
  repair: { name: 'REFRESHMENTS: REPAIRED', color: '#7dff9a', apply: p => { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * .5); } },
  double: { name: 'DOUBLE TOKENS', color: '#ffd23d', apply: (p, g) => { g.event.double = 25; } },
  popper: { name: 'PARTY POPPER', color: '#ff4fd8', apply: (p, g) => { g.bullets = []; E().explode(p.x, p.y, 330, p.damage * 5 * p.abilPow, p, '#ff4fd8'); } },
  encore: { name: 'ENCORE: ABILITIES READY', color: '#b77bff', apply: p => { for (const a of p.abil) a.cd = 0; p.tp++; } }
};
M.buffs = BUFFS;
M.open = (g, c, p, force) => {
  const g2 = g.event;
  const pool = Object.keys(BUFFS).filter(id => id !== 'repair' || p.hp < p.maxHp * .9);
  const id = force || c.kind || U.pick(pool), b = BUFFS[id];
  b.apply(p, g); g2.opened++;
  E().fx('text', p.x, p.y - 58, b.color, 2, b.name); E().fx('ring', c.x, c.y, b.color, 120); M.burstFx(c.x, c.y, 26); E().snd('level');
  return id;
};
M.collect = (it, p) => {
  const g = G(), n = g.event?.double > 0 ? 2 : 1; if (!g.event) return;
  g.event.tokens += n * it.value;
  E().fx('text', p.x, p.y - 34, '#ffd23d', 1, '+' + n * it.value + ' token');
};

/* ---------- fireworks ---------- */
const HUES = ['#ffd23d', '#ff4fd8', '#4fd8ff', '#7dff9a', '#ff8a3d', '#b77bff'];
M.burstFx = (x, y, n = 30, color = U.pick(HUES)) => {
  const g = G(); if (!SB.save.data.settings.particles) return;
  for (let i = 0; i < n && g.parts.length < 600; i++) {
    const a = i / n * TAU + Math.random() * .2, s = U.rand(120, 300);
    g.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color: i % 4 ? color : '#ffffff', t: U.rand(.3, .65), size: U.rand(2, 4) });
  }
};
// A launcher shell ends: a colourful blast that damages everything around it.
M.burst = s => {
  const color = U.pick(HUES);
  E().explode(s.x, s.y, 92, s.dmg * .8, s.owner, color); M.burstFx(s.x, s.y, 22, color);
};

/* ---------- every step ---------- */
M.update = (g, dt) => {
  const ev = g.event; if (!ev) return;
  if (ev.double > 0) ev.double -= dt;
  for (const p of g.players) {
    for (const k in p.ev) if (p.ev[k] > 0) p.ev[k] -= dt;
    if (ev.mod === 'overdrive' && g.phase === 'fight') for (const a of p.abil) if (a.cd > 0) a.cd -= dt;
  }
  for (const c of ev.crates) {
    if (c.fall > 0) { c.fall -= dt; if (c.fall <= 0) { E().fx('spark', c.x, c.y + 14, '#ffd23d', 12); E().snd('hit'); } continue; }
    const p = g.players.find(p => !p.down && U.dist2(p.x, p.y, c.x, c.y) < (p.r + 24) ** 2);
    if (p) { c.gone = true; M.open(g, c, p); }
  }
  ev.crates = ev.crates.filter(c => !c.gone);
  // decorative fireworks overhead; sparks only, so they never look like an attack
  if ((ev.sky -= dt) <= 0) {
    const won = g.phase === 'won';
    ev.sky = won ? .14 : U.rand(.9, 2.2);
    M.burstFx(g.cam.x + U.rand(-560, 560), g.cam.y + U.rand(-340, 180), won ? 34 : 18);
    if (won) E().snd(Math.random() < .5 ? 'boom' : 'core');
  }
  if (ev.mod === 'storm' && g.phase === 'fight' && g.enemies.length && (ev.storm -= dt) <= 0) {
    ev.storm = 1.25;
    const p = g.players[0], foe = Math.random() < .5 ? U.pick(g.enemies) : null;
    const x = U.clamp(foe ? foe.x : p.x + U.rand(-300, 300), 130, g.W - 130), y = U.clamp(foe ? foe.y : p.y + U.rand(-240, 240), 130, g.H - 130);
    g.zones.push({ kind: 'warn', x, y, r: 88, t: 1.25, max: 1.25, dmg: 12 * g.dmgMult, color: '#ff8a3d' });
    g.delayed.push({ t: 1.25, fn: () => { const color = U.pick(HUES); E().explode(x, y, 88, p.damage * 3.5, p, color); M.burstFx(x, y, 28, color); } });
  }
};

M.clearWave = g => {
  const ev = g.event, w = g.wave;
  const bonus = 2; ev.tokens += bonus;
  ev.mod = null;
  if (w >= D.arenas.midnight.waves) { g.phase = 'won'; g.endT = 4; g.banner = { title: 'MAYHEM CONQUERED', sub: 'The old clock finally strikes twelve', t: 4 }; E().snd('victory'); return true; }
  g.phase = 'break'; g.breakT = w === 4 || w === 9 ? 6 : w === 5 ? 7 : 3;
  const heal = w === 4 || w === 5 || w === 9 ? .5 : .15;
  for (const p of g.players) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * heal);
  if (w === 4) g.banner = { title: 'SOMEONE IS COMING', sub: 'Repairs applied before the mini-boss', t: 3 };
  else if (w === 9) g.banner = { title: 'THE FINAL STROKE', sub: 'Repairs applied. The Engine wakes.', t: 3 };
  else if (w !== 5) g.banner = { title: 'WAVE CLEARED', sub: `+${bonus} tokens`, t: 1.6 };
  return true;
};

/* ---------- results and permanent rewards ---------- */
M.summary = g => ({ tokens: g.event.tokens, golden: g.event.golden, crates: g.event.opened, fwKills: g.event.fwKills, foreman: g.event.foreman, got: [], cosmetics: [] });
M.stat = id => SB.save.data.event[id === 'foreman' ? 'foremen' : id] || 0;
M.bank = s => {
  const d = SB.save.data, ev = d.event, r = s.event;
  if (s.cheated) { r.tokens = 0; return; } // admin runs keep the event rewards honest
  if (s.won) r.tokens += 25;
  ev.tokens += r.tokens; ev.runs++; ev.golden += r.golden; ev.crates += r.crates; ev.fwKills += r.fwKills;
  if (r.foreman) ev.foremen++;
  ev.best = Math.max(ev.best, s.cleared);
  if (s.won) {
    ev.wins++;
    for (const c of M.prizes) if (!d.owned.includes(c.id)) { d.owned.push(c.id); r.cosmetics.push(c.id); }
  }
  for (const k of M.collectibles) if (!ev.collect.includes(k.id) && M.stat(k.stat) >= k.goal) { ev.collect.push(k.id); r.got.push(k.id); }
};
M.buy = id => {
  const c = D.cosmeticById[id], d = SB.save.data;
  if (!c || c.cur !== 'token' || d.owned.includes(id) || d.event.tokens < c.price) return false;
  d.event.tokens -= c.price; d.owned.push(id); SB.save.write(); return true;
};
})();
