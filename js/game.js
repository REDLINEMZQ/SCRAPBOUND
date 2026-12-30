'use strict';
// Run state, waves, levelling, the main loop and the camera.
(() => {
const U = SB.util, D = SB.data, TAU = U.TAU, W = 1900, H = 1350;
const Game = SB.game = { state: null, mode: 'menu' }; // mode: menu | play
const Art = () => SB.art, E = () => SB.ent;
const keys = new Set(), mouse = { x: 0, y: 0, down: false };
let cv, ctx, view = { w: 0, h: 0, scale: 1, dpr: 1 }, arenaCanvas = null, ambient = [];

Game.me = () => Game.state.players[Game.state.meIndex];

// Spatial hash so hit and separation checks stay cheap with crowds.
function makeGrid(cell = 90) {
  const m = new Map(), empty = [];
  return {
    build(list) { m.clear(); for (const e of list) { const k = (e.x / cell | 0) * 1000 + (e.y / cell | 0); (m.get(k) || m.set(k, []).get(k)).push(e); } },
    near(x, y) { const cx = x / cell | 0, cy = y / cell | 0, out = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = m.get((cx + i) * 1000 + cy + j); if (a) for (const e of a) out.push(e); } return out.length ? out : empty; }
  };
}

function newState(arena, net) {
  return {
    arena, net, W, H, players: [], meIndex: 0, enemies: [], shots: [], bullets: [], zones: [], turrets: [], pickups: [], parts: [], texts: [], rings: [], arcs: [], delayed: [], queue: [], fxOut: [],
    grid: makeGrid(), nextId: 0, time: 0, wave: 0, phase: 'break', breakT: 2.5, spawnT: 0, hpMult: 1, dmgMult: 1,
    level: 1, xp: 0, xpNeed: 14, pending: 0, loot: 0, waveKind: 'normal', elitesLeft: 0, survive: 0, choices: null, runScrap: 0, kills: 0, bossKills: 0, coreReward: 0, cleared: 0,
    paused: false, over: false, shake: 0, hurtFlash: 0, banner: null, hazardT: 7, vacuum: false, cam: { x: W / 2, y: H / 2 }, lootDelay: 0, bars: 0, lookAt: 0, lastBoss: null, endT: 0
  };
}

// roster: [{ kind, look, name }] with the local player at meIndex
Game.start = (arena, roster, net = null, meIndex = 0) => {
  const g = Game.state = newState(arena, net);
  g.meIndex = meIndex;
  roster.forEach((r, i) => g.players.push(E().createPlayer(r.kind, r.look, r.name, W / 2 + (roster.length > 1 ? (i ? 60 : -60) : 0), H / 2)));
  arenaCanvas = Art().arena(arena, W, H);
  g.cam.x = W / 2; g.cam.y = H / 2;
  Game.mode = 'play';
  g.banner = { title: D.arenas[arena].name, sub: 'Get ready', t: 2.2 };
  SB.audio.music('game');
  SB.ui.enterGame();
};

Game.banner = (title, sub = '', t = 2.4) => { Game.state.banner = { title, sub, t }; };

const EASE = { dmg: [.55, .6, .65, .7, .5, .8, .9], hp: [.75, .8, .85, .9, .9, .95, 1], count: [.7, .72, .76, .82, 1, .9, .95] };
const ease = (k, w) => EASE[k][w - 1] ?? 1;

function composeWave(g, w) {
  const A = D.arenas[g.arena], coop = g.players.length > 1;
  const q = [], boss = A.bosses[w];
  const tier = w + A.offset;
  let budget = (7 + w * 4.4) * ease('count', w) * (coop ? 1.55 : 1) * (boss ? (w === 5 ? .12 : .3) : 1);
  if (!boss && (w === 8 || w === 12 || w === 16 || w >= 18 || (g.arena === 'factory' && w % 3 === 0))) { q.push('sentinel'); budget -= 6; }
  const pool = Object.entries(D.enemies).filter(([, d]) => d.from <= tier && !d.elite);
  if (tier >= D.enemies.sentinel.from + 4) pool.push(['sentinel', D.enemies.sentinel]);
  // introduce each new machine the first time it can appear
  const fresh = pool.find(([, d]) => d.from === tier);
  if (fresh) q.push(fresh[0]);
  q.push(...SB.waves.compose(g, w, budget, pool));
  return q.sort(() => Math.random() - .5);
}

function spawnPoint(g) {
  for (let i = 0; i < 20; i++) {
    const x = U.rand(110, W - 110), y = U.rand(110, H - 110);
    if (g.players.every(p => p.down || U.dist2(x, y, p.x, p.y) > 430 * 430)) return [x, y];
  }
  return [110, 110];
}

function startWave(g) {
  if (g.event) return SB.mayhem.startWave(g);
  const A = D.arenas[g.arena], w = ++g.wave, boss = A.bosses[w];
  g.phase = 'fight'; g.vacuum = false;
  g.hpMult = (1 + (w - 1) * .11) * A.mult * ease('hp', w); g.dmgMult = (1 + (w - 1) * .04) * Math.sqrt(A.mult) * ease('dmg', w);
  g.waveKind = boss ? 'normal' : SB.waves.kind(w);
  const kind = SB.waves.TYPES[g.waveKind];
  g.queue = composeWave(g, w); g.spawnT = .2;
  g.elitesLeft = boss ? 0 : w < 8 ? Math.min(1, kind.elites || 0) : kind.elites || 0;
  g.survive = kind.time || 0; g.pool = [...new Set(g.queue)];
  if (boss) {
    const def = D.bosses[boss], tierMul = w >= 20 ? 3.4 : w >= 15 ? 2.7 : w >= 10 ? 1.45 : .7;
    SB.enemies.spawn(boss, W / 2, Math.max(260, g.players[0].y > H / 2 ? H * .33 : H * .67), tierMul * A.mult * (g.players.length > 1 ? 1.6 : 1), g.dmgMult * (w === 5 ? .75 : 1)); // the first boss hits softer
    Game.banner(def.name, def.sub, 3);
  } else {
    Game.banner(kind.name || 'WAVE ' + w, kind.sub || (w === A.waves ? 'Final wave' : g.queue.includes('sentinel') ? 'Elite signal detected' : ''), kind.name ? 2.4 : 1.6); E().snd('wave');
  }
}

function clearWave(g) {
  g.cleared = g.wave; g.vacuum = true;
  for (const p of g.players) p.tp += (g.wave % 2 === 0 ? 1 : 0) + (D.arenas[g.arena].bosses[g.wave] ? 2 : 0);
  if (!g.event) { SB.save.bump('waves'); SB.save.best('bestWave', g.wave); SB.save.write(); }
  for (const p of g.players) if (p.down) { p.down = false; p.hp = p.maxHp * .4; p.inv = 2; p.x = g.players.find(q => q !== p && !q.down)?.x ?? p.x; E().fx('text', p.x, p.y - 30, '#7dff9a', 2, 'REBOOTED'); }
  const A = D.arenas[g.arena];
  if (g.event) return SB.mayhem.clearWave(g);
  if (g.wave >= A.waves) { g.phase = 'won'; g.endT = 2.5; Game.banner('ARENA CLEARED', 'The facility falls silent', 3); return; }
  g.phase = 'break';
  if (g.wave <= 5) for (const p of g.players) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * .25);
  const long = !!A.bosses[g.wave] || g.wave % 4 === 0;
  g.breakT = long ? 7 : 2.6;
  if (long) { for (const p of g.players) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * .3); if (!A.bosses[g.wave]) Game.banner('AREA SECURE', 'Short break: repairs applied', 3); }
}

Game.addXp = n => {
  const g = Game.state; g.xp += n * (g.xpMul || 1);
  while (g.xp >= g.xpNeed) { g.xp -= g.xpNeed; g.level++; g.pending++; g.xpNeed = 20 + (g.level - 1) * 12; SB.save.bump('levels'); SB.save.best('bestLevel', g.level); }
};
Game.addScrap = n => {
  const g = Game.state, before = Math.floor(g.runScrap); g.runScrap += n;
  const gained = Math.floor(g.runScrap) - before; if (gained) SB.save.bump('scrap', gained);
};

// Level-ups and boss salvage share one pause-and-choose flow.
function openChoices(g, kind) {
  g.choiceKind = kind;
  g.choices = g.players.map(p => ({ kind, options: kind === 'boss' ? SB.abil.rollBoss(p) : SB.abil.rollLevel(p, g.level), picked: false }));
  E().snd('level');
  SB.ui.showUpgrades(g.choices[g.meIndex].options, kind);
  SB.coop?.onLevelUp(g.choices);
}
Game.finishChoices = () => {
  const g = Game.state;
  if (!g.choices || !g.choices.every(x => x.picked)) return;
  g.choices = null;
  if (g.choiceKind === 'boss') g.loot--; else g.pending--;
  SB.ui.hideUpgrades();
};
// Host (or solo) applies a pick. slot says which ability to replace. Returns true when accepted.
Game.pick = (index, id, slot) => {
  const g = Game.state, c = g.choices?.[index];
  if (!c || c.picked || !c.options.includes(id)) return false;
  const p = g.players[index];
  if (!SB.abil.apply(p, id, slot)) return false;
  c.picked = true; p.inv = Math.max(p.inv, 1);
  Game.finishChoices();
  return true;
};

function hazards(g, dt) {
  if (!D.arenas[g.arena].hazards || g.phase !== 'fight' || (g.hazardT -= dt) > 0) return;
  g.hazardT = 5.5;
  for (let i = 0; i < 3; i++) {
    const p = U.pick(g.players), x = U.clamp(p.x + U.rand(-330, 330), 150, W - 150), y = U.clamp(p.y + U.rand(-260, 260), 150, H - 150);
    g.zones.push({ kind: 'warn', x, y, r: 70, t: 1.5, max: 1.5, dmg: 14 * g.dmgMult, color: '#3df0ff' });
  }
}

function effects(g, dt) {
  for (const p of g.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.pow(.05, dt); p.vy *= Math.pow(.05, dt); p.t -= dt; }
  for (const t of g.texts) { t.y -= 42 * dt; t.t -= dt; }
  for (const r of g.rings) { r.r += (r.max - r.r) * Math.min(1, dt * 12); r.t -= dt; }
  for (const a of g.arcs) a.t -= dt;
  g.parts = g.parts.filter(p => p.t > 0); g.texts = g.texts.filter(t => t.t > 0); g.rings = g.rings.filter(r => r.t > 0); g.arcs = g.arcs.filter(a => a.t > 0);
  if (g.banner && (g.banner.t -= dt) <= 0) g.banner = null;
  if (g.cut && (g.cut.t -= dt) <= 0) g.cut = null;
  SB.boss.visual(g, dt);
  g.shake = Math.max(0, g.shake - dt * 40); g.hurtFlash = Math.max(0, g.hurtFlash - dt);
}

function readInput(g) {
  const p = Game.me(), inp = p.input;
  inp.x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
  inp.y = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
  const wx = (mouse.x - view.w / 2) / view.scale + g.cam.x, wy = (mouse.y - view.h / 2) / view.scale + g.cam.y;
  inp.aim = Math.atan2(wy - p.y, wx - p.x);
  inp.fire = mouse.down;
  if (g.paused || g.choices) { inp.x = inp.y = 0; inp.fire = false; inp.dash = false; }
}

Game.step = dt => {
  const g = Game.state;
  if (!g || g.over) return;
  if (g.net === 'guest') return SB.coop.guestStep(dt);
  readInput(g);
  if (g.paused && !g.net) return;
  if (g.choices) return;
  if (g.freeze > 0) { g.freeze -= dt; effects(g, dt * .35); return; }
  const cine = SB.boss.cinematic(g);
  if (g.lootDelay > 0) g.lootDelay -= dt;
  if (g.loot > 0 && g.phase !== 'won' && !cine && g.lootDelay <= 0) { openChoices(g, 'boss'); return; }
  if (g.pending > 0 && g.phase !== 'won' && !cine && g.lootDelay <= 0) { openChoices(g, 'level'); return; }
  g.time += dt;
  SB.admin?.apply(g);
  if (g.phase === 'break') { if ((g.breakT -= dt) <= 0) startWave(g); }
  else if (g.phase === 'won') { if ((g.endT -= dt) <= 0) return Game.end(true); }
  if (g.queue.length && !cine && (g.spawnT -= dt) <= 0 && g.enemies.length < Math.min(48, g.survive > 0 ? 7 + g.wave : g.wave <= 4 ? 5 + g.wave * 2 : 14 + g.wave * 2)) {
    const [x, y] = SB.waves.spawnPoint(g, spawnPoint), group = Math.min(g.queue.length, 1 + Math.floor(g.wave / 4));
    for (let i = 0; i < group; i++) { const e = SB.enemies.spawn(g.queue.pop(), U.clamp(x + U.rand(-60, 60), 90, W - 90), U.clamp(y + U.rand(-60, 60), 90, H - 90), g.hpMult, g.dmgMult); SB.waves.maybeElite(g, e); if (g.event) SB.mayhem.onSpawn(g, e); }
    g.spawnT = Math.max(.55, 1.5 - g.wave * .05) + (g.wave <= 4 ? .4 : 0);
  }
  // survival waves keep the machines coming until the timer runs out
  if (g.survive > 0 && g.phase === 'fight') {
    g.survive -= dt;
    if (g.survive <= 0) { g.survive = 0; g.queue = []; for (const e of g.enemies) if (!e.dead) { e.dead = true; E().fx('spark', e.x, e.y, '#7dff9a', 8); } g.enemies = []; g.bullets = []; Game.banner('SURVIVED', 'The swarm powers down', 2); E().snd('wave'); }
    else if (g.queue.length < 3 && g.pool.length) g.queue.push(U.pick(g.pool));
  }
  g.grid.build(g.enemies);
  g.timeScale = SB.ult.timeScale(g);
  const et = dt * g.timeScale; // machines run on this clock
  for (const p of g.players) { E().updatePlayer(p, dt); SB.ult.update(p, dt); }
  SB.enemies.update(et);
  g.grid.build(g.enemies);
  E().updateProjectiles(dt);
  SB.enemies.updateZones(et);
  if (!cine) hazards(g, et);
  E().updatePickups(dt);
  SB.mayhem.update(g, dt);
  for (const d of g.delayed) if ((d.t -= d.boss ? et : dt) <= 0) d.fn();
  g.delayed = g.delayed.filter(d => d.t > 0);
  g.enemies = g.enemies.filter(e => !e.dead);
  effects(g, dt);
  if (g.players.every(p => p.down)) { if (g.phase !== 'lost') { g.phase = 'lost'; g.endT = 1.4; } if ((g.endT -= dt) <= 0) return Game.end(false); }
  else if (g.phase === 'fight' && !g.queue.length && !g.enemies.length && !g.delayed.length) clearWave(g);
};

Game.effects = effects;
Game.readInput = () => { readInput(Game.state); return Game.me().input; };

Game.summary = won => {
  const g = Game.state, A = D.arenas[g.arena];
  const s = { arena: g.arena, won, wave: g.wave, cleared: g.cleared, kills: g.kills, scrap: Math.floor(g.runScrap), time: Math.floor(g.time), level: g.level, bosses: g.bossKills, coop: g.players.length > 1, stats: g.players.map(p => ({ ...p.stats, abil: p.abil.map(a => ({ id: a.id, lv: a.lv, evo: a.evo })), rewards: [...p.rewards], weapon: p.weapon })), cheated: !!g.cheated };
  s.score = Math.round((s.kills * 10 + s.cleared * 250 + s.bosses * 1000 + s.level * 50 + (won ? 5000 + Math.max(0, 1500 - s.time) * 3 : 0)) * A.mult);
  s.rewards = { scrap: s.scrap + s.cleared * 8, cores: g.coreReward + Math.floor(s.cleared / 4) + (won ? 25 : 0), xp: s.kills + s.cleared * 20 + s.bosses * 100 };
  if (g.event) { s.event = SB.mayhem.summary(g); s.rewards.cores = won ? 8 : 0; }
  return s;
};

// Bank the permanent rewards for a finished (or abandoned) run.
Game.bank = s => {
  const d = SB.save.data, kind = Game.me().kind;
  d.scrap += s.rewards.scrap; d.cores += s.rewards.cores; SB.save.addXp(s.rewards.xp);
  SB.save.bump('time', s.time);
  if (s.event) SB.mayhem.bank(s); // the event keeps its own records and never counts toward standard unlocks
  else {
    SB.save.bump('runs');
    if (s.won) SB.save.bump('wins');
    if (s.coop) SB.save.bump('coopRuns');
    if (s.cleared >= 5 && kind === 'scout') SB.save.bump('run_scout');
  }
  s.robot = kind;
  SB.save.write();
};

Game.end = (won, quiet = false) => {
  const g = Game.state; if (!g || g.over) return;
  g.over = true;
  const s = Game.summary(won);
  if (g.net === 'host') SB.coop.onEnd(s);
  Game.bank(s);
  if (!quiet) (s.event ? SB.mayhemUI.showResults : SB.ui.showResults)(s);
  return s;
};

Game.ult = () => {
  const g = Game.state;
  if (!g || g.over || g.choices || (g.paused && !g.net)) return;
  if (g.net === 'guest') SB.coop.ult(); else SB.ult.use(Game.me());
};

// Keyboard and HUD buttons both come through here. A co-op guest asks the host.
Game.cast = i => {
  const g = Game.state;
  if (!g || g.over || g.choices || (g.paused && !g.net)) return;
  if (g.net === 'guest') SB.coop.cast(i); else SB.abil.use(Game.me(), i);
};

Game.leave = () => { Game.mode = 'menu'; Game.state = null; keys.clear(); mouse.down = false; SB.audio.music('menu'); };

/* ---------- rendering ---------- */
function resize() {
  const q = SB.save.data.settings.quality, dpr = Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : q === 'medium' ? 1.25 : 1) * (q === 'low' ? .8 : 1);
  view = { w: innerWidth, h: innerHeight, dpr, scale: U.clamp(Math.max(innerWidth / 1180, innerHeight / 740), .45, 2) };
  cv.width = Math.round(view.w * dpr); cv.height = Math.round(view.h * dpr);
}
Game.resize = resize;

function drawZones(g) {
  for (const z of g.zones) {
    if (Art().bossZone(ctx, z, g.time)) continue;
    if (z.kind === 'warn') {
      const f = 1 - z.t / z.max;
      ctx.fillStyle = z.color + '22'; ctx.strokeStyle = z.color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = z.color + '55'; ctx.beginPath(); ctx.arc(z.x, z.y, z.r * U.clamp(f, 0, 1), 0, TAU); ctx.fill();
      if (z.boss) Art().bossMarker(ctx, z, g.time);
    } else if (z.kind === 'lane') {
      ctx.save(); ctx.translate(z.x, z.y); ctx.rotate(z.a); ctx.fillStyle = '#ff4d5e22'; ctx.fillRect(0, -z.w / 2, z.len, z.w);
      ctx.fillStyle = '#ff4d5e55'; ctx.fillRect(0, -z.w / 2, z.len * U.clamp(1 - z.t / z.max, 0, 1), z.w); ctx.strokeStyle = '#ff4d5e'; ctx.lineWidth = 2; ctx.strokeRect(0, -z.w / 2, z.len, z.w); ctx.restore();
    } else if (z.kind === 'wave') {
      ctx.strokeStyle = z.color; ctx.globalAlpha = U.clamp(1 - z.r / z.max, .2, 1); ctx.lineWidth = 16; ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); ctx.globalAlpha = 1;
    } else if (z.kind === 'well' || z.kind === 'mark') SB.abil.drawZone(ctx, z, g.time);
    else Art().glow(ctx, z.x, z.y, z.r * 1.3, '#ff7a2d', Math.min(.7, z.t));
  }
}

// Elite marker: a coloured ring and name, plus the commander's reach.
function drawElite(e, t) {
  const f = D.affixes[e.affix]; if (!f) return;
  if (e.affix === 'commander') { ctx.strokeStyle = f.color + '55'; ctx.lineWidth = 2; ctx.setLineDash([10, 12]); ctx.lineDashOffset = -t * 30; ctx.beginPath(); ctx.arc(e.x, e.y, SB.waves.AURA, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0; }
  Art().glow(ctx, e.x, e.y, e.r * 2.6, f.color, .4);
  ctx.strokeStyle = f.color; ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) { const a = t * 1.8 + i * TAU / 3; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 9, a, a + 1.3); ctx.stroke(); }
  ctx.font = '700 11px "Chakra Petch", system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = f.color; ctx.fillText(f.name.toUpperCase(), e.x, e.y - e.r - 20);
}
function drawShot(s) {
  const fx = D.cosmeticById[s.fx] || D.cosmeticById.atk_plasma;
  const col = Art().color(fx.color, (s.x + s.y) / 40);
  const k = s.ally ? .7 : 1;
  Art().glow(ctx, s.x, s.y, 22 * k, col, .9);
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a); ctx.globalCompositeOperation = 'lighter';
  const tail = ctx.createLinearGradient(-46 * k, 0, 0, 0); tail.addColorStop(0, col + '00'); tail.addColorStop(1, col + 'bb');
  ctx.fillStyle = tail; ctx.beginPath(); ctx.moveTo(-46 * k, 0); ctx.lineTo(0, -3.5 * k); ctx.lineTo(0, 3.5 * k); ctx.fill(); ctx.restore();
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a); ctx.fillStyle = col;
  if (fx.style === 'orb') { ctx.beginPath(); ctx.arc(0, 0, 6 * k, 0, TAU); ctx.fill(); }
  else if (fx.style === 'star' || fx.style === 'heart') { if (fx.style === 'star') ctx.rotate((s.x + s.y) / 25); else ctx.rotate(-Math.PI / 2); Art().shape(ctx, fx.style, 0, 0, 9 * k, col); }
  else if (fx.style === 'zap') Art().shape(ctx, 'zap', 0, 0, 13 * k, col);
  else if (fx.style === 'rocket') { ctx.fillRect(-9 * k, -3.5 * k, 15 * k, 7 * k); ctx.beginPath(); ctx.moveTo(6 * k, -4.5 * k); ctx.lineTo(13 * k, 0); ctx.lineTo(6 * k, 4.5 * k); ctx.fill(); Art().glow(ctx, -13 * k, 0, 9 * k, '#ffb43d', .9); }
  else if (fx.style === 'beam') ctx.fillRect(-30 * k, -3 * k, 46 * k, 6 * k);
  else if (fx.style === 'needle') ctx.fillRect(-14 * k, -1.5, 24 * k, 3);
  else if (fx.style === 'shard') { ctx.beginPath(); ctx.moveTo(10 * k, 0); ctx.lineTo(-4, -5 * k); ctx.lineTo(-9, 0); ctx.lineTo(-4, 5 * k); ctx.fill(); }
  else { ctx.beginPath(); ctx.roundRect(-10 * k, -3.5 * k, 18 * k, 7 * k, 4); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.fillRect(-3, -1.5, 8 * k, 3); ctx.restore();
}

// Floor lighting: a small light map multiplied over the ground, so lamps, shots and blasts really light it.
const AMBIENT = { midnight: '#8b7eab', scrapyard: '#8389a6', reactor: '#6f8aa2', factory: '#55506e' };
let lightCv, bloomA, bloomB;
function lightFloor(g, s, ox, oy) {
  if (SB.save.data.settings.quality === 'low') return;
  const w = Math.ceil(cv.width / 8), h = Math.ceil(cv.height / 8);
  if (!lightCv) lightCv = document.createElement('canvas');
  if (lightCv.width !== w || lightCv.height !== h) { lightCv.width = w; lightCv.height = h; }
  const l = lightCv.getContext('2d'), k = s / 8;
  l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-over'; l.fillStyle = g.event?.mod === 'blackout' ? '#1a1830' : AMBIENT[g.arena]; l.fillRect(0, 0, w, h);
  l.setTransform(k, 0, 0, k, ox / 8, oy / 8);
  const vw = cv.width / s, vh = cv.height / s;
  const lit = (x, y, r, color, a) => { if (Math.abs(x - g.cam.x) < vw / 2 + r && Math.abs(y - g.cam.y) < vh / 2 + r) Art().glow(l, x, y, r, color, a); };
  for (const m of arenaCanvas.lamps) lit(m.x, m.y, m.r, m.color, .55);
  for (const p of g.players) if (!p.down) { lit(p.x, p.y, 430, '#cfe4ff', .75); lit(p.x, p.y, 150, D.cosmeticById[p.look.skin].glow, .5); }
  for (const sh of g.shots.slice(-24)) { const f = D.cosmeticById[sh.fx]?.color; lit(sh.x, sh.y, 90, !f || f === 'prism' ? '#c07bff' : f, .55); }
  for (const b of g.bullets.slice(-30)) lit(b.x, b.y, 80, b.color, .5);
  for (const e of g.enemies) lit(e.x, e.y, e.boss ? 330 : 80, (D.bosses[e.type] || D.enemies[e.type]).color, e.boss ? .7 : .4);
  for (const r of g.rings) lit(r.x, r.y, r.max * 2.2 + 80, r.color, Math.min(1, r.t * 3));
  for (const z of g.zones) if (z.kind === 'fire') lit(z.x, z.y, 110, '#ff8a3d', Math.min(.6, z.t));
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(lightCv, 0, 0, cv.width, cv.height); ctx.restore();
}
// Bloom: shrink the frame, square it so only bright parts survive, then add it back softly.
function bloom() {
  if (SB.save.data.settings.quality !== 'high') return;
  const w = Math.ceil(cv.width / 8), h = Math.ceil(cv.height / 8);
  if (!bloomA) { bloomA = document.createElement('canvas'); bloomB = document.createElement('canvas'); }
  if (bloomA.width !== w || bloomA.height !== h) { bloomA.width = w; bloomA.height = h; bloomB.width = w >> 1; bloomB.height = h >> 1; }
  const a = bloomA.getContext('2d'), b = bloomB.getContext('2d');
  a.globalCompositeOperation = 'source-over'; a.drawImage(cv, 0, 0, w, h);
  a.globalCompositeOperation = 'multiply'; a.drawImage(bloomA, 0, 0); a.drawImage(bloomA, 0, 0);
  b.drawImage(bloomA, 0, 0, bloomB.width, bloomB.height);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter'; 
  ctx.globalAlpha = .5; ctx.drawImage(bloomA, 0, 0, cv.width, cv.height); ctx.globalAlpha = .75; ctx.drawImage(bloomB, 0, 0, cv.width, cv.height); ctx.restore();
}

function renderGame(t, dt) {
  const g = Game.state, me = Game.me(), A = D.arenas[g.arena], s = view.scale * view.dpr;
  const focus = me.down ? (g.players.find(p => !p.down) || me) : me;
  const vw = view.w / view.scale, vh = view.h / view.scale;
  // boss moments pull the view toward the boss, but never far enough to lose your own robot
  let lx = focus.x, ly = focus.y;
  if (g.lastBoss && g.lookAt > .01) { lx += U.clamp((g.lastBoss.x - focus.x) * g.lookAt, -vw * .36, vw * .36); ly += U.clamp((g.lastBoss.y - focus.y - 40) * g.lookAt, -vh * .42, vh * .42); }
  const tx = vw >= W ? W / 2 : U.clamp(lx, vw / 2, W - vw / 2), ty = vh >= H ? H / 2 : U.clamp(ly, vh / 2, H - vh / 2);
  const k = 1 - Math.pow(.0005, dt); g.cam.x = U.lerp(g.cam.x, tx, k); g.cam.y = U.lerp(g.cam.y, ty, k);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#05060a'; ctx.fillRect(0, 0, cv.width, cv.height);
  const sx = U.rand(-g.shake, g.shake), sy = U.rand(-g.shake, g.shake);
  const ox = cv.width / 2 - (g.cam.x + sx) * s, oy = cv.height / 2 - (g.cam.y + sy) * s;
  ctx.setTransform(s, 0, 0, s, ox, oy);
  ctx.drawImage(arenaCanvas, 0, 0);
  lightFloor(g, s, ox, oy);
  if (g.event) SB.mayhemArt.ground(ctx, g, t);
  drawZones(g);
  for (const it of g.pickups) {
    const bob = Math.sin(t * 5 + it.x) * 2;
    if (it.type === 'xp') { Art().glow(ctx, it.x, it.y, 12, '#5fe3ff', .8); ctx.fillStyle = '#c9f6ff'; ctx.beginPath(); ctx.moveTo(it.x, it.y - 5 + bob); ctx.lineTo(it.x + 4, it.y + bob); ctx.lineTo(it.x, it.y + 5 + bob); ctx.lineTo(it.x - 4, it.y + bob); ctx.fill(); }
    else if (it.type === 'scrap') { ctx.save(); ctx.translate(it.x, it.y + bob); ctx.rotate(t * 2 + it.y); Art().glow(ctx, 0, 0, 13, '#ffb43d', .6); ctx.strokeStyle = '#ffc861'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, TAU); ctx.stroke(); for (let i = 0; i < 4; i++) { ctx.rotate(TAU / 4); ctx.fillStyle = '#ffc861'; ctx.fillRect(5, -1.5, 3, 3); } ctx.restore(); }
    else if (it.type === 'token') SB.mayhemArt.token(ctx, it, t);
    else { Art().glow(ctx, it.x, it.y, 22, '#7dff9a'); ctx.fillStyle = '#e8fff0'; ctx.fillRect(it.x - 7, it.y - 2.5 + bob, 14, 5); ctx.fillRect(it.x - 2.5, it.y - 7 + bob, 5, 14); }
  }
  for (const tu of g.turrets) { ctx.save(); ctx.translate(tu.x, tu.y); if (tu.big) ctx.scale(1.35, 1.35); Art().shadow(ctx, 0, 0, 16); ctx.fillStyle = '#2b3242'; ctx.strokeStyle = '#ffb43d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fill(); ctx.stroke(); ctx.rotate(tu.a); ctx.fillStyle = '#8d9bb0'; ctx.fillRect(4, -4, 22, 8); Art().glow(ctx, 0, 0, 24, '#ffb43d', .6); ctx.restore(); }
  for (const e of g.enemies) {
    if (e.elite) drawElite(e, t);
    if (e.boss) Art().boss(ctx, e, t);
    else if (e.elite) { ctx.save(); ctx.translate(e.x, e.y); ctx.scale(1.25, 1.25); ctx.translate(-e.x, -e.y); Art().enemy(ctx, e, t); ctx.restore(); }
    else Art().enemy(ctx, e, t);
    if (e.stun > 0) Art().glow(ctx, e.x, e.y - e.r, 16, '#9fe8ff', .9);
  }
  g.players.forEach((p, i) => {
    if (p.down) { ctx.globalAlpha = .35; Art().robot(ctx, p.x, p.y, p.kind, p.look, { t: 0, aim: 1.4 }); ctx.globalAlpha = 1; return; }
    if (g.players.length > 1) { ctx.strokeStyle = i === g.meIndex ? '#4fd8ff' : '#ffb43d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(p.x, p.y + p.r * .8, p.r * 1.3, p.r * .6, 0, 0, TAU); ctx.stroke(); }
    SB.abil.drawUnder(ctx, p, t);
    SB.ult.drawUnder(ctx, p, t);
    ctx.globalAlpha = p.inv > 0 && !p.flash && Math.sin(t * 40) > 0 ? .6 : 1;
    if (!SB.ult.hidden(p)) Art().robot(ctx, p.x, p.y, p.kind, p.look, { t: t + i, aim: p.aim, move: p.move, recoil: p.recoil, flash: p.flash > 0 });
    ctx.globalAlpha = 1;
    SB.abil.drawOver(ctx, p, t);
    if (p.swing > 0) { ctx.strokeStyle = '#dff7ff'; ctx.lineWidth = 9; ctx.globalAlpha = p.swing / .16; ctx.beginPath(); const off = (1 - p.swing / .16) * 1.6 - .8; ctx.arc(p.x, p.y, p.r + 34, p.aim + off - .7, p.aim + off + .7); ctx.stroke(); ctx.globalAlpha = 1; }
    if (p.shield > 0) { ctx.strokeStyle = '#6fe6ff'; ctx.globalAlpha = .25 + .45 * p.shield / p.maxShield; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y - 4, p.r + 14, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
    if (p.mods.barrier) { ctx.strokeStyle = '#b77bff55'; ctx.setLineDash([6, 12]); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, 100 + p.mods.barrier * 30, t, t + TAU); ctx.stroke(); ctx.setLineDash([]); }
    // health indicator above the robot
    const bw = 44, by = p.y - p.r - 30; ctx.fillStyle = '#000b'; ctx.fillRect(p.x - bw / 2 - 1, by - 1, bw + 2, 7); ctx.fillStyle = p.hp / p.maxHp > .35 ? '#7dff9a' : '#ff5d6c'; ctx.fillRect(p.x - bw / 2, by, bw * U.clamp(p.hp / p.maxHp, 0, 1), 5);
    if (g.players.length > 1) { ctx.fillStyle = '#e8f4ff'; ctx.font = '600 12px "Chakra Petch", system-ui'; ctx.textAlign = 'center'; ctx.fillText(p.name, p.x, by - 6); }
    for (const d of p.drones) { ctx.save(); ctx.translate(d.x, d.y); Art().glow(ctx, 0, 0, 20, '#7dff9a', .7); ctx.fillStyle = '#2b3242'; ctx.strokeStyle = '#7dff9a'; ctx.lineWidth = 2; ctx.rotate(t * 3); ctx.beginPath(); ctx.rect(-7, -7, 14, 14); ctx.fill(); ctx.stroke(); ctx.restore(); }
    for (let j = 0; j < (p.mods.blades || 0); j++) { const a = p.bladeA + j * TAU / p.mods.blades; ctx.save(); ctx.translate(p.x + Math.cos(a) * (p.bladeR || 82), p.y + Math.sin(a) * (p.bladeR || 82)); ctx.rotate(t * 14); Art().glow(ctx, 0, 0, 22, '#cfe8ff', .5); ctx.fillStyle = SB.abil.get(p, 'saw')?.evo ? '#ff6a4d' : '#d6dde8'; ctx.beginPath(); for (let q = 0; q < 16; q++) { const r = q % 2 ? 9 : 15, b = q / 16 * TAU; ctx.lineTo(Math.cos(b) * r, Math.sin(b) * r); } ctx.fill(); ctx.fillStyle = '#2b3242'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, TAU); ctx.fill(); ctx.restore(); }
  });
  if (g.event) SB.mayhemArt.crates(ctx, g, t);
  for (const p of g.players) if (!p.down) SB.ult.drawOver(ctx, p, t);
  for (const sh of g.shots) drawShot(sh);
  for (const b of g.bullets) { Art().glow(ctx, b.x, b.y, b.r * 3.2, b.color); ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * .45, 0, TAU); ctx.fill(); ctx.strokeStyle = '#12060a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 1, 0, TAU); ctx.stroke(); }
  ctx.globalCompositeOperation = 'lighter';
  for (const p of g.parts) { ctx.globalAlpha = Math.min(1, p.t * 3); ctx.fillStyle = p.color; if (p.shape) Art().shape(ctx, p.shape, p.x, p.y, p.size * .65, p.color); else if (p.square) ctx.fillRect(p.x, p.y, p.size * 1.6, p.size); else ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
  for (const r of g.rings) { ctx.globalAlpha = U.clamp(r.t * 3, 0, 1); ctx.strokeStyle = r.color; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.stroke(); }
  for (const a of g.arcs) { ctx.globalAlpha = a.t * 6; ctx.strokeStyle = a.color; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a.x, a.y); for (let i = 1; i < 6; i++) ctx.lineTo(U.lerp(a.x, a.x2, i / 6) + U.rand(-14, 14), U.lerp(a.y, a.y2, i / 6) + U.rand(-14, 14)); ctx.lineTo(a.x2, a.y2); ctx.stroke(); }
  for (const r of g.rings) if (r.max > 80) Art().flare(ctx, r.x, r.y, r.max * 2.4, r.color, U.clamp(r.t * 2.5, 0, 1));
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  bloom();
  ctx.setTransform(s, 0, 0, s, ox, oy);
  ctx.textAlign = 'center';
  for (const x of g.texts) { ctx.globalAlpha = Math.min(1, x.t * 3); ctx.font = `800 ${x.big ? 21 : 15}px "Chakra Petch", system-ui`; ctx.lineWidth = 3; ctx.strokeStyle = '#000c'; ctx.strokeText(x.text, x.x, x.y); ctx.fillStyle = x.color; ctx.fillText(x.text, x.x, x.y); }
  ctx.globalAlpha = 1;

  // atmosphere, drawn in screen space
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  if (SB.save.data.settings.quality !== 'low') drawAmbient(dt, A.accent);
  const px = view.w / 2 + (focus.x - g.cam.x) * view.scale, py = view.h / 2 + (focus.y - g.cam.y) * view.scale;
  drawVignette(A.dark || g.event?.mod === 'blackout', px, py);
  const boss = SB.boss.current(g);
  if (boss && (boss.phase > 1 || boss.state === 'dying')) { // the arena takes on the boss's phase colour
    const pulse = .05 + .035 * Math.sin(t * (boss.phase === 3 ? 6 : 3));
    const gr = ctx.createRadialGradient(view.w / 2, view.h / 2, Math.min(view.w, view.h) * .3, view.w / 2, view.h / 2, Math.max(view.w, view.h) * .7);
    gr.addColorStop(0, SB.boss.color(boss) + '00'); gr.addColorStop(1, SB.boss.color(boss)); ctx.globalAlpha = pulse * boss.phase; ctx.fillStyle = gr; ctx.fillRect(0, 0, view.w, view.h); ctx.globalAlpha = 1;
  }
  SB.ult.drawScreen(ctx, g, view.w, view.h);
  if (g.bars > 0) { const bh = Math.min(64, view.h * .09) * g.bars; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, view.w, bh); ctx.fillRect(0, view.h - bh, view.w, bh); }
  if (g.hurtFlash > 0) { ctx.fillStyle = `rgba(255,40,60,${g.hurtFlash * .7})`; ctx.fillRect(0, 0, view.w, view.h); }
  // arrows to off-screen threats when only a few remain
  if (g.enemies.length && g.enemies.length <= 5) for (const e of g.enemies) {
    const ex = (e.x - g.cam.x) * view.scale, ey = (e.y - g.cam.y) * view.scale;
    if (Math.abs(ex) < view.w / 2 && Math.abs(ey) < view.h / 2) continue;
    const a = Math.atan2(ey, ex), r = Math.min((view.w / 2 - 30) / Math.abs(Math.cos(a)), (view.h / 2 - 30) / Math.abs(Math.sin(a)));
    ctx.save(); ctx.translate(view.w / 2 + Math.cos(a) * r, view.h / 2 + Math.sin(a) * r); ctx.rotate(a); ctx.fillStyle = '#ff8a3d'; ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9); ctx.fill(); ctx.restore();
  }
}

const vignettes = {};
function drawVignette(dark, px, py) {
  let v = vignettes[dark];
  if (!v) {
    v = vignettes[dark] = document.createElement('canvas'); v.width = v.height = 256;
    const c = v.getContext('2d'), gr = c.createRadialGradient(128, 128, dark ? 18 : 40, 128, 128, dark ? 70 : 100);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, dark ? 'rgba(3,0,8,.82)' : 'rgba(0,0,0,.55)'); c.fillStyle = gr; c.fillRect(0, 0, 256, 256);
  }
  const size = Math.max(view.w, view.h) * 2.4;
  ctx.drawImage(v, px - size / 2, py - size / 2, size, size);
}

function drawAmbient(dt, color) {
  while (ambient.length < 45) ambient.push({ x: U.rand(view.w), y: U.rand(view.h), v: U.rand(8, 34), s: U.rand(1, 2.6), a: U.rand(.1, .5) });
  ctx.fillStyle = color;
  for (const m of ambient) { m.y -= m.v * dt; m.x += Math.sin(m.y * .02) * 8 * dt; if (m.y < -4) { m.y = view.h + 4; m.x = U.rand(view.w); } ctx.globalAlpha = m.a; ctx.fillRect(m.x % view.w, m.y, m.s, m.s); }
  ctx.globalAlpha = 1;
}

// Animated scrapyard behind the menus.
function renderMenu(t, dt) {
  const w = view.w, h = view.h, ground = h * .78;
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  const sky = ctx.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#07080f'); sky.addColorStop(.6, '#131827'); sky.addColorStop(.8, '#35231f'); sky.addColorStop(1, '#0b0b0f');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  Art().glow(ctx, w * .72, h * .66, h * .55, '#ff7a2d', .35); Art().glow(ctx, w * .18, h * .5, h * .4, '#3da8ff', .22);
  for (let layer = 0; layer < 3; layer++) {
    const rng = U.seeded('menu' + layer), col = ['#141a2a', '#10131f', '#0a0c13'][layer], base = ground - (2 - layer) * h * .07;
    ctx.fillStyle = col; ctx.strokeStyle = col;
    for (let x = -40; x < w + 60; x += 70 + layer * 35) {
      const bh = (50 + rng() * 190) * (h / 800) * (1 - layer * .22), bw = 34 + rng() * 70;
      ctx.fillRect(x, base - bh * .6, bw, bh * .6 + h);
      if (rng() < .35) { ctx.fillRect(x + bw * .3, base - bh * 1.25, 12, bh * .8); if (layer < 2) { const lit = Math.sin(t * 2 + x) > .3; Art().glow(ctx, x + bw * .3 + 6, base - bh * 1.25, 14, '#ff4d5e', lit ? .9 : .2); } }
      if (rng() < .25) { ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(x, base - bh * .6); ctx.lineTo(x + bw * .5, base - bh * 1.45); ctx.lineTo(x + bw * 1.8, base - bh * 1.3); ctx.stroke(); ctx.lineWidth = 2; const hx = x + bw * 1.8 + Math.sin(t * .8 + x) * 6; ctx.beginPath(); ctx.moveTo(x + bw * 1.8, base - bh * 1.3); ctx.lineTo(hx, base - bh * .85); ctx.stroke(); ctx.fillRect(hx - 9, base - bh * .85, 18, 10); }
      if (rng() < .4) { const lx = x + rng() * bw, ly = base - rng() * bh * .5; Art().glow(ctx, lx, ly, 10, rng() < .6 ? '#4fd8ff' : '#ffa13d', .5 + Math.sin(t * 3 + x) * .3); }
    }
    // drifting smog between layers
    for (let i = 0; i < 4; i++) { const sx = ((t * (8 + layer * 6) + i * w / 3 + layer * 130) % (w + 400)) - 200; Art().glow(ctx, sx, base - 20, 170, '#5a6480', .09); }
  }
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const [fx, ang, col, wid] of [[.6, .16, '130,190,255', .1], [.78, -.12, '255,160,90', .14], [.3, .3, '150,120,255', .08]]) {
    ctx.save(); ctx.translate(w * fx, -60); ctx.rotate(ang + Math.sin(t * .25 + fx * 9) * .03);
    const beam = ctx.createLinearGradient(0, 0, 0, h); beam.addColorStop(0, `rgba(${col},.2)`); beam.addColorStop(.8, `rgba(${col},.02)`); beam.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(12, 0); ctx.lineTo(w * wid, h); ctx.lineTo(-w * wid, h); ctx.fill(); ctx.restore();
  }
  ctx.restore();
  const floor = ctx.createLinearGradient(0, ground, 0, h); floor.addColorStop(0, '#2a2430'); floor.addColorStop(.12, '#141722'); floor.addColorStop(1, '#05060a');
  ctx.fillStyle = floor; ctx.fillRect(0, ground, w, h - ground);
  ctx.strokeStyle = 'rgba(150,180,235,.09)'; ctx.lineWidth = 1;
  for (let i = -14; i <= 14; i++) { ctx.beginPath(); ctx.moveTo(w / 2 + i * w * .045, ground); ctx.lineTo(w / 2 + i * w * .17, h); ctx.stroke(); }
  for (let i = 1; i < 7; i++) { const y = ground + (h - ground) * (i / 7) ** 1.6; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  Art().flare(ctx, w * .66, ground, w * .5, '#ff8a3d', .7); Art().flare(ctx, w * .16, ground, w * .25, '#4fd8ff', .45);
  const rng = U.seeded('debris');
  for (let i = 0; i < 70; i++) { ctx.save(); ctx.translate(rng() * w, ground + 8 + rng() * (h - ground)); ctx.rotate(rng() * TAU); ctx.fillStyle = rng() < .5 ? '#222837' : '#1a1f2c'; ctx.fillRect(-18, -4, 8 + rng() * 40, 4 + rng() * 9); ctx.restore(); }
  drawAmbient(dt, '#ffb46b');
  if (SB.ui.showHero()) {
    const sc = U.clamp(h / 190, 2.2, 6), x = w * (w < 900 ? .76 : .66), y = ground + 6;
    Art().glow(ctx, x, y, 34 * sc, SB.data.cosmeticById[SB.save.data.equipped.skin].glow, .22);
    const R = D.robots[SB.save.data.robot];
    const hero = { t, aim: Math.PI - .25 + Math.sin(t * .7) * .25, scale: sc };
    ctx.save(); ctx.translate(0, 2 * (y + 4)); ctx.scale(1, -1); ctx.globalAlpha = .14; Art().robot(ctx, x, y - R.radius * sc * .9 + 8, SB.save.data.robot, SB.save.data.equipped, hero); ctx.restore();
    Art().robot(ctx, x, y - R.radius * sc * .9, SB.save.data.robot, SB.save.data.equipped, hero);
    Art().flare(ctx, x, y - R.radius * sc * .6, 70 * sc, SB.data.cosmeticById[SB.save.data.equipped.skin].glow, .32 + Math.sin(t * 2) * .06);
  }
  for (let i = 0; i < 5; i++) Art().glow(ctx, ((t * 14 + i * w / 4) % (w + 600)) - 300, h * .93, 260, '#56628a', .1);
  const vg = ctx.createRadialGradient(w * .55, h * .5, h * .25, w * .55, h * .5, Math.max(w, h) * .75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.65)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
}

let last = 0, acc = 0, slowT = 0, frames = 0;
function watchSpeed(dt) {
  if (Game.mode !== 'play' || document.hidden || dt >= .1) { slowT = frames = 0; return; }
  slowT += dt; frames++;
  if (slowT < 5) return;
  const set = SB.save.data.settings, fps = frames / slowT; slowT = frames = 0;
  if (fps >= 40 || set.quality === 'low') return;
  set.quality = set.quality === 'high' ? 'medium' : 'low'; SB.save.write(); resize();
  SB.toast('Graphics set to ' + set.quality + ' to keep things smooth. You can change it in Settings.');
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.1, (now - last) / 1000 || 0); last = now;
  acc += dt;
  watchSpeed(dt);
  while (acc >= 1 / 60) { if (Game.mode === 'play') Game.step(1 / 60); acc -= 1 / 60; }
  const t = now / 1000;
  if (Game.mode === 'play' && Game.state) { renderGame(t, dt); SB.ui.hud(); SB.coop?.tick(dt); }
  else renderMenu(t, dt);
  SB.ui.animate(t);
}

Game.init = () => {
  cv = document.getElementById('game'); ctx = cv.getContext('2d');
  resize(); addEventListener('resize', resize);
  addEventListener('keydown', e => {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (Game.mode === 'play') {
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (e.code === 'Space' && !e.repeat && Game.state && !Game.state.paused) { const g = Game.state; if (g.net === 'guest') SB.coop.dash(); else Game.me().input.dash = true; }
      if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat && !SB.admin.close() && !SB.ui.closeLoadout()) SB.ui.togglePause();
      if (/^Digit[123]$/.test(e.code)) SB.ui.pickKey(+e.code.slice(5) - 1);
      if (e.code === 'Tab' || e.code === 'KeyB') { e.preventDefault(); if (!e.repeat) SB.ui.toggleLoadout(); }
      if (e.code === SB.ult.KEY && !e.repeat && !e.ctrlKey && !e.metaKey) Game.ult();
      const slot = SB.abil.KEYS.indexOf(e.code);
      if (slot >= 0 && !e.repeat && !e.ctrlKey && !e.metaKey) { const a = SB.abil.actives(Game.me())[slot]; if (a) Game.cast(Game.me().abil.indexOf(a)); }
    } else if (e.code === 'Escape' && !SB.admin.close()) SB.ui.back();
    if (e.code === 'Backquote' && !e.repeat && !document.querySelector('.modal, .overlay.levelup, .overlay.results')) SB.admin.toggle();
    keys.add(e.code);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
  cv.addEventListener('mousedown', e => { if (e.button === 2 && Game.mode === 'play') Game.ult(); if (e.button === 0) { mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY; } });
  addEventListener('mouseup', e => { if (e.button === 0) mouse.down = false; });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('blur', () => { keys.clear(); mouse.down = false; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && Game.mode === 'play' && Game.state && !Game.state.net && !Game.state.over && !Game.state.paused && !Game.state.choices) SB.ui.togglePause(); });
  requestAnimationFrame(frame);
};
})();
