'use strict';
// Ultimates: one big move per robot, charged by fighting. State lives on p.ult as plain data so co-op can copy it.
(() => {
const U = SB.util, D = SB.data, TAU = U.TAU;
const Ult = SB.ult = {};
const G = () => SB.game.state, E = () => SB.ent;

Ult.KEY = 'KeyV';
const def = (name, text, color, dur) => ({ name, text, color, dur });
const DEFS = Ult.defs = {
  scout: def('SLIPSTORM', 'Machines and their shots slow to a crawl while you move and fire at double speed.', '#4fd8ff', 6),
  tank: def('WRECKING BALL', 'Become an unstoppable molten wrecking ball, then finish with a huge slam.', '#ffb43d', 5.5),
  engineer: def('TITAN FRAME', 'Call down a giant mech that stomps, shells and fights beside you.', '#7dff9a', 10),
  phantom: def('THOUSAND CUTS', 'Blink from machine to machine, cutting each one. You cannot be hit.', '#ff4fd8', 2.2),
  lancer: def('SUNPIERCER', 'Pour a colossal beam through everything in front of you. Aim to sweep it.', '#ffe45c', 3.8),
  tesla: def('SUPERCELL', 'A storm breaks over the arena: lightning hunts every machine and stuns it.', '#9fb4ff', 6),
  inferno: def('METEOR FALL', 'A ring of fire, then burning scrap rains onto the thickest crowds.', '#ff5a2a', 5)
};
for (const id in DEFS) D.robots[id].ult = DEFS[id];

Ult.init = p => { p.ult = { charge: 0, t: 0, tick: 0, n: 0, mech: null, marks: [], ghosts: [], a: 0, told: false }; };
const alive = e => !e.dead && !(e.spawn > 0);
const active = p => p.ult?.t > 0;
Ult.active = active;
const on = (p, kind) => active(p) && p.kind === kind;
Ult.immune = p => on(p, 'tank') || on(p, 'phantom');
Ult.busy = p => on(p, 'tank') || on(p, 'phantom') || on(p, 'lancer'); // no normal attack
Ult.hidden = p => on(p, 'tank');
Ult.rate = p => on(p, 'scout') ? 2 : 1;
Ult.speed = p => !active(p) ? 1 : ({ scout: 1.4, tank: 1.75, phantom: 0, lancer: .35 })[p.kind] ?? 1;
Ult.timeScale = g => g.players.some(p => !p.down && on(p, 'scout')) ? .28 : 1;

Ult.gain = (p, n) => {
  const u = p?.ult; if (!u || u.t > 0 || u.charge >= 100) return;
  u.charge = Math.min(100, u.charge + n);
  if (u.charge >= 100 && p === SB.game.me()) {
    E().snd('level'); E().fx('ring', p.x, p.y, DEFS[p.kind].color, 90);
    E().fx('text', p.x, p.y - 56, DEFS[p.kind].color, 2, 'ULTIMATE READY');
    if (!u.told) { u.told = true; SB.toast?.(`${DEFS[p.kind].name} is ready. Press V or right-click.`); }
  }
};

/* ---------- damage ---------- */
const power = (p, mul) => p.damage * p.abilPow * mul;
// A single ultimate can take only a slice of a boss, so boss fights stay fights.
// Everything an ultimate deals (hits, mech bullets, its fire) comes out of the same allowance.
Ult.clip = (p, e, dmg) => {
  const u = p?.ult; if (!e.boss || !u) return dmg;
  u.boss ??= e.maxHp * .14;
  dmg = Math.min(dmg, u.boss); u.boss -= dmg;
  return dmg;
};
function hit(p, e, mul, kx = 0, ky = 0) {
  const dmg = Ult.clip(p, e, power(p, mul));
  if (dmg > 0) E().hurtEnemy(e, dmg, p, kx, ky, false, false);
}
const around = (x, y, r) => G().enemies.filter(e => alive(e) && U.dist2(x, y, e.x, e.y) < (r + e.r) ** 2);
function blast(p, x, y, r, mul, color, push = 500) {
  for (const e of around(x, y, r)) { const a = U.angle(x, y, e.x, e.y); hit(p, e, mul, Math.cos(a) * push, Math.sin(a) * push); }
  E().fx('ring', x, y, color, r); E().fx('spark', x, y, color, 24); E().snd('boom');
}
const clearShots = (x, y, r) => { const g = G(); g.bullets = g.bullets.filter(b => U.dist2(x, y, b.x, b.y) > r * r); };
const stun = (e, t) => { if (!e.boss) e.stun = Math.max(e.stun || 0, t); };

/* ---------- activation ---------- */
Ult.ready = p => !!p?.ult && p.ult.charge >= 100 && !active(p) && !p.down;
Ult.use = p => {
  const g = G();
  if (!g || g.over || g.choices || !Ult.ready(p) || SB.boss.cinematic(g)) return false;
  const d = DEFS[p.kind], u = p.ult;
  Object.assign(u, { charge: 0, t: d.dur, tick: 0, n: 0, marks: [], ghosts: [], mech: null, hum: 0 });
  u.boss = null;
  g.banner = null; // the name card gets the stage
  p.inv = Math.max(p.inv, 1);
  g.cut = { name: d.name, color: d.color, t: 1.1 };
  g.freeze = .42; // a beat to read the name before all hell breaks loose
  clearShots(p.x, p.y, 420);
  E().fx('ring', p.x, p.y, d.color, 260); E().fx('ring', p.x, p.y, '#ffffff', 170); E().fx('spark', p.x, p.y, d.color, 50); E().fx('shake', 0, 0, '', 12); E().snd('ultimate');
  SB.save.bump('ultimates');
  if (p.kind === 'engineer') { u.mech = { x: p.x - 80, y: p.y, a: p.aim, fall: .55, gun: 0, shell: .9, stomp: 1.2, kick: 0 }; }
  if (p.kind === 'inferno') { blast(p, p.x, p.y, 260, 4, '#ff5a2a', 700); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; g.zones.push({ kind: 'fire', x: p.x + Math.cos(a) * 150, y: p.y + Math.sin(a) * 150, r: 42, t: 4, tick: 0, dmg: power(p, .7), owner: p, ult: true }); } }
  return true;
};

/* ---------- every step ---------- */
const RUN = {
  scout(p, u, dt) {
    if ((u.tick -= dt) <= 0) { u.tick = .06; u.ghosts.push({ x: Math.round(p.x), y: Math.round(p.y), a: p.aim, t: .45 }); }
  },
  tank(p, u, dt) {
    u.a += dt * 16;
    for (const e of around(p.x, p.y, 48)) if (!(e.ultCd > G().time)) { e.ultCd = G().time + .35; const a = U.angle(p.x, p.y, e.x, e.y); hit(p, e, 3.2, Math.cos(a) * 900, Math.sin(a) * 900); E().fx('spark', e.x, e.y, '#ffb43d', 10); E().fx('shake', 0, 0, '', 3); E().snd('slam'); }
    clearShots(p.x, p.y, 62);
    if (p.move && (u.tick -= dt) <= 0) { u.tick = .09; G().zones.push({ kind: 'fire', x: p.x, y: p.y, r: 30, t: 1.8, tick: 0, dmg: power(p, .6), owner: p, ult: true }); }
    if (u.t <= 0) { blast(p, p.x, p.y, 330, 8, '#ffd23d', 1000); E().fx('ring', p.x, p.y, '#ffffff', 420); E().fx('shake', 0, 0, '', 18); E().snd('nova'); clearShots(p.x, p.y, 420); p.inv = 1; }
  },
  engineer(p, u, dt) {
    const g = G(), m = u.mech; if (!m) return;
    if (m.fall > 0) { m.fall -= dt; if (m.fall <= 0) { blast(p, m.x, m.y, 190, 5, '#7dff9a', 800); E().fx('shake', 0, 0, '', 14); E().snd('slam'); } return; }
    const foe = E().nearest(m.x, m.y, 620);
    const near = foe && U.dist2(m.x, m.y, foe.x, foe.y) < 170 ** 2;
    const goal = foe && U.dist2(m.x, m.y, p.x, p.y) < 420 ** 2 ? foe : p;
    const d = Math.sqrt(U.dist2(m.x, m.y, goal.x, goal.y));
    if (d > (goal === p ? 90 : 120)) { const a = U.angle(m.x, m.y, goal.x, goal.y); m.x += Math.cos(a) * 190 * dt; m.y += Math.sin(a) * 190 * dt; }
    if (foe) m.a = U.angle(m.x, m.y, foe.x, foe.y);
    m.kick = Math.max(0, m.kick - dt * 6);
    if (foe && (m.gun -= dt) <= 0) { m.gun = .16; m.kick = 1; const side = (u.n++ % 2 ? 1 : -1) * 30; E().shoot(p, m.x - Math.sin(m.a) * side + Math.cos(m.a) * 46, m.y + Math.cos(m.a) * side + Math.sin(m.a) * 46, m.a + U.rand(-.05, .05), power(p, .9), { ally: true, pierce: 2, ult: true }); E().snd('shoot'); }
    if (foe && (m.shell -= dt) <= 0) { m.shell = 1.1; const x = foe.x, y = foe.y; u.marks.push({ x: Math.round(x), y: Math.round(y), t: .5, max: .5, r: 95, mul: 4, color: '#7dff9a', from: [Math.round(m.x), Math.round(m.y - 50)] }); E().snd('missile'); }
    if (near && (m.stomp -= dt) <= 0) { m.stomp = 1.4; blast(p, m.x, m.y, 165, 3.5, '#b6ffd0', 750); E().fx('shake', 0, 0, '', 8); E().snd('slam'); clearShots(m.x, m.y, 165); }
    if (u.t <= 0) { blast(p, m.x, m.y, 240, 6, '#7dff9a', 800); E().fx('spark', m.x, m.y, '#ffffff', 40); u.mech = null; }
  },
  phantom(p, u, dt) {
    const g = G();
    if ((u.tick -= dt) > 0 && u.t > 0) return;
    if (u.t > 0) {
      u.tick = .11;
      const seen = u.seen || (u.seen = []);
      let pool = g.enemies.filter(e => alive(e) && U.dist2(p.x, p.y, e.x, e.y) < 760 ** 2);
      let fresh = pool.filter(e => !seen.includes(e.id));
      if (!fresh.length) { seen.length = 0; fresh = pool; }
      fresh.sort((a, b) => U.dist2(p.x, p.y, a.x, a.y) - U.dist2(p.x, p.y, b.x, b.y));
      const e = fresh[0]; if (!e) return;
      seen.push(e.id);
      const from = [Math.round(p.x), Math.round(p.y)], a = U.angle(p.x, p.y, e.x, e.y);
      p.x = U.clamp(e.x + Math.cos(a) * (e.r + 34), 80, g.W - 80); p.y = U.clamp(e.y + Math.sin(a) * (e.r + 34), 80, g.H - 80); p.aim = a + Math.PI;
      u.marks.push({ x: Math.round(e.x), y: Math.round(e.y), t: 9, max: 9, r: e.r + 36, a: U.rand(TAU), from, slash: true });
      hit(p, e, 6); stun(e, 1.2); clearShots(e.x, e.y, 90); E().fx('spark', e.x, e.y, '#ff4fd8', 12); E().snd('break');
    } else { // every cut opens at once
      for (const m of u.marks) blast(p, m.x, m.y, 85, 3.5, '#ff4fd8', 400);
      if (u.marks.length) { E().fx('shake', 0, 0, '', 16); E().snd('nova'); }
      u.marks = []; u.seen = null; p.inv = 1.2; p.vx = p.vy = 0;
    }
  },
  lancer(p, u, dt) {
    const g = G();
    u.a = p.aim;
    const cx = Math.cos(u.a), cy = Math.sin(u.a);
    const inBeam = (o, w) => { const along = (o.x - p.x) * cx + (o.y - p.y) * cy, off = Math.abs((o.x - p.x) * cy - (o.y - p.y) * cx); return along > 10 && along < 1500 && off < w; };
    g.bullets = g.bullets.filter(b => !inBeam(b, 60));
    if ((u.tick -= dt) <= 0) {
      u.tick = .14;
      for (const e of g.enemies) if (alive(e) && inBeam(e, 52 + e.r)) { hit(p, e, 1.5, cx * 220, cy * 220); E().fx('spark', e.x, e.y, '#ffe45c', 6); }
      E().fx('shake', 0, 0, '', 2);
    }
    if ((u.hum -= dt) <= 0) { u.hum = .9; E().snd('laser'); }
  },
  tesla(p, u, dt) {
    const g = G();
    if ((u.tick -= dt) > 0) return;
    u.tick = .11;
    const foes = g.enemies.filter(e => alive(e) && Math.abs(e.x - p.x) < 760 && Math.abs(e.y - p.y) < 520);
    const e = foes.length ? U.pick(foes) : null;
    const x = e ? e.x : p.x + U.rand(-420, 420), y = e ? e.y : p.y + U.rand(-300, 300);
    u.marks.push({ x: Math.round(x), y: Math.round(y), t: .22, max: .22, r: 60, bolt: Math.floor(U.rand(999)) });
    if (e) {
      hit(p, e, 2.3); stun(e, .8);
      for (const o of around(x, y, 130).filter(o => o !== e).slice(0, 2)) { E().fx('arc', x, y, '#9fe8ff', Math.round(o.x), Math.round(o.y)); hit(p, o, 1.1); stun(o, .5); }
      clearShots(x, y, 80);
    }
    E().fx('ring', x, y, '#9fb4ff', 60); E().snd('zap'); if (u.n++ % 4 === 0) { E().snd('slam'); E().fx('shake', 0, 0, '', 4); }
  },
  inferno(p, u, dt) {
    const g = G();
    if (u.t <= .7 || (u.tick -= dt) > 0) return;
    u.tick = .2;
    const foes = g.enemies.filter(e => alive(e) && U.dist2(p.x, p.y, e.x, e.y) < 700 ** 2);
    // aim for whoever has the most company
    let best = null, score = -1;
    for (let i = 0; i < Math.min(6, foes.length); i++) { const e = U.pick(foes), n = around(e.x, e.y, 130).length; if (n > score) { score = n; best = e; } }
    const x = (best ? best.x : p.x) + U.rand(-90, 90), y = (best ? best.y : p.y) + U.rand(-90, 90);
    u.marks.push({ x: Math.round(x), y: Math.round(y), t: .55, max: .55, r: 105, mul: 3.6, color: '#ff5a2a', meteor: true });
  }
};
// Shells and meteors in flight land here.
function land(p, m) {
  blast(p, m.x, m.y, m.r, m.mul, m.color, 420);
  if (m.meteor) { G().zones.push({ kind: 'fire', x: m.x, y: m.y, r: 55, t: 2.5, tick: 0, dmg: power(p, .55), owner: p, ult: true }); E().fx('spark', m.x, m.y, '#ffd23d', 18); E().fx('shake', 0, 0, '', 4); }
}

Ult.update = (p, dt) => {
  const u = p.ult; if (!u) return;
  for (const q of u.ghosts) q.t -= dt;
  if (u.ghosts.length) u.ghosts = u.ghosts.filter(q => q.t > 0);
  if (p.down) { u.t = 0; u.mech = null; u.marks = []; return; }
  if (u.t <= 0) { if (G().phase === 'fight') Ult.gain(p, dt * .8); }
  else {
    u.t -= dt;
    if (on(p, 'tank') || on(p, 'phantom')) p.inv = Math.max(p.inv, .12);
    RUN[p.kind]?.(p, u, dt);
  }
  if (u.marks.length) {
    for (const m of u.marks) if (!m.slash && (m.t -= dt) <= 0 && m.mul) land(p, m);
    u.marks = u.marks.filter(m => m.slash || m.t > 0);
  }
};

/* ---------- drawing ---------- */
const Art = () => SB.art;
const circle = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); };
const jag = (c, x, y, x2, y2, seed, width, color) => {
  const rng = U.seeded('z' + seed); c.strokeStyle = color; c.lineWidth = width; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x, y);
  for (let i = 1; i < 9; i++) c.lineTo(U.lerp(x, x2, i / 9) + (rng() - .5) * 70, U.lerp(y, y2, i / 9) + (rng() - .5) * 30);
  c.lineTo(x2, y2); c.stroke();
};

Ult.drawUnder = (c, p, t) => {
  const u = p.ult; if (!u) return;
  if (Ult.ready(p)) { const col = DEFS[p.kind].color; Art().glow(c, p.x, p.y, 54, col, .35 + .2 * Math.sin(t * 6)); c.strokeStyle = col; c.lineWidth = 2; c.setLineDash([9, 9]); c.lineDashOffset = -t * 30; circle(c, p.x, p.y + 4, p.r + 17); c.stroke(); c.setLineDash([]); c.lineDashOffset = 0; }
  for (const q of u.ghosts) { c.globalAlpha = q.t * .9; SB.art.robot(c, q.x, q.y, p.kind, p.look, { t: 0, aim: q.a }); Art().glow(c, q.x, q.y, 34, '#4fd8ff', .6); c.globalAlpha = 1; }
  for (const m of u.marks) if (m.mul) { // landing spots, in your colour so they never read as danger
    c.strokeStyle = m.color; c.lineWidth = 2; c.globalAlpha = .7; circle(c, m.x, m.y, m.r * (1 - .5 * (1 - m.t / m.max))); c.stroke(); c.globalAlpha = 1;
  }
};

Ult.drawOver = (c, p, t) => {
  const u = p.ult; if (!u) return;
  const k = active(p) ? u.t : 0;
  if (on(p, 'scout')) { c.strokeStyle = '#4fd8ff'; c.lineWidth = 3; circle(c, p.x, p.y, 40); c.stroke(); c.beginPath(); c.moveTo(p.x, p.y); c.arc(p.x, p.y, 40, -Math.PI / 2, -Math.PI / 2 + TAU * k / DEFS.scout.dur); c.closePath(); c.fillStyle = '#4fd8ff22'; c.fill(); }
  if (on(p, 'tank')) {
    const r = 40;
    Art().shadow(c, p.x, p.y + 22, r); Art().glow(c, p.x, p.y, r * 3, '#ff7a2d', .8);
    c.save(); c.translate(p.x, p.y); c.rotate(u.a);
    for (let i = 0; i < 10; i++) { c.rotate(TAU / 10); c.fillStyle = '#c9d1e8'; c.beginPath(); c.moveTo(r - 4, -8); c.lineTo(r + 18, 0); c.lineTo(r - 4, 8); c.fill(); }
    const g = c.createRadialGradient(-10, -12, 4, 0, 0, r); g.addColorStop(0, '#ffcf7a'); g.addColorStop(.45, '#8f5c34'); g.addColorStop(1, '#2a170a'); c.fillStyle = g; circle(c, 0, 0, r); c.fill(); c.strokeStyle = '#140a04'; c.lineWidth = 3; c.stroke();
    c.strokeStyle = '#ffb43d'; c.lineWidth = 5; for (const a of [0, Math.PI / 2]) { c.beginPath(); c.ellipse(0, 0, r - 5, 11, a, 0, TAU); c.stroke(); }
    c.restore();
  }
  const m = u.mech;
  if (m) {
    const h = Math.max(0, m.fall / .55);
    Art().shadow(c, m.x, m.y + 34, 58 * (1 - h * .6)); Art().glow(c, m.x, m.y, 150, '#7dff9a', .35);
    c.save(); c.translate(m.x, m.y - h * h * 560);
    const step = Math.sin(t * 9) * 7;
    for (const s of [-1, 1]) { c.fillStyle = '#2b3242'; c.strokeStyle = '#05070c'; c.lineWidth = 3; c.beginPath(); c.roundRect(s * 30 - 13, 14 + s * step, 26, 40, 8); c.fill(); c.stroke(); }
    c.save(); c.rotate(m.a);
    for (const s of [-1, 1]) { c.fillStyle = '#59637a'; c.strokeStyle = '#05070c'; c.lineWidth = 3; c.beginPath(); c.roundRect(-14 - m.kick * 5, s * 38 - 13, 72, 26, 9); c.fill(); c.stroke(); c.fillStyle = '#7dff9a'; c.fillRect(50 - m.kick * 5, s * 38 - 8, 7, 16); if (m.kick > .5) Art().glow(c, 66, s * 38, 24, '#eaffef', m.kick); }
    c.restore();
    const g = c.createLinearGradient(0, -44, 0, 32); g.addColorStop(0, '#8fa3c0'); g.addColorStop(1, '#2f3a52'); c.fillStyle = g; c.strokeStyle = '#05070c'; c.lineWidth = 3; c.beginPath(); c.roundRect(-36, -42, 72, 70, 18); c.fill(); c.stroke();
    c.fillStyle = '#7dff9a'; c.fillRect(-28, -6, 56, 5); for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { c.fillStyle = '#c9d1e8'; circle(c, s * 26, -28 + i * 40, 3); c.fill(); }
    c.fillStyle = '#081018'; c.beginPath(); c.roundRect(-20, -32, 40, 18, 8); c.fill(); Art().glow(c, Math.cos(m.a) * 9, -23, 22, '#7dff9a', 1); c.fillStyle = '#eaffef'; circle(c, Math.cos(m.a) * 9, -23, 4); c.fill();
    c.restore();
    if (h === 0) { c.fillStyle = '#000b'; c.fillRect(m.x - 34, m.y - 60, 68, 6); c.fillStyle = '#7dff9a'; c.fillRect(m.x - 33, m.y - 59, 66 * U.clamp(u.t / DEFS.engineer.dur, 0, 1), 4); }
  }
  for (const s of u.marks) {
    if (s.slash) {
      const age = s.max - s.t; // slashes stay lit until they all burst
      c.save(); c.globalCompositeOperation = 'lighter';
      c.strokeStyle = 'rgba(255,79,216,.35)'; c.lineWidth = 3; c.beginPath(); c.moveTo(s.from[0], s.from[1]); c.lineTo(s.x, s.y); c.stroke();
      c.translate(s.x, s.y); c.rotate(s.a);
      for (const [w, col] of [[12, 'rgba(255,79,216,.45)'], [3, '#ffffff']]) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(-s.r, 0); c.quadraticCurveTo(0, -s.r * .35 - age, s.r, 0); c.stroke(); }
      c.restore();
    } else if (s.bolt !== undefined) {
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = s.t / s.max;
      jag(c, s.x + ((s.bolt % 7) - 3) * 30, s.y - 620, s.x, s.y, s.bolt, 14, 'rgba(120,150,255,.5)'); jag(c, s.x + ((s.bolt % 7) - 3) * 30, s.y - 620, s.x, s.y, s.bolt, 3.5, '#ffffff');
      Art().glow(c, s.x, s.y, 120, '#9fb4ff', 1); c.restore();
    } else if (s.meteor) {
      const f = s.t / s.max, x = s.x + f * 240, y = s.y - f * 520;
      c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createLinearGradient(x + 90, y - 195, x, y); g.addColorStop(0, 'rgba(255,90,42,0)'); g.addColorStop(1, 'rgba(255,180,61,.9)'); c.strokeStyle = g; c.lineWidth = 22; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + 90, y - 195); c.lineTo(x, y); c.stroke(); Art().glow(c, x, y, 60, '#ff7a2d', 1); c.restore();
      c.fillStyle = '#4a2a20'; circle(c, x, y, 17); c.fill(); c.fillStyle = '#ffd23d'; circle(c, x - 4, y + 4, 7); c.fill();
    } else if (s.from) {
      const f = 1 - s.t / s.max, x = U.lerp(s.from[0], s.x, f), y = U.lerp(s.from[1], s.y, f) - Math.sin(f * Math.PI) * 170;
      Art().glow(c, x, y, 26, '#7dff9a', 1); c.fillStyle = '#eaffef'; circle(c, x, y, 6); c.fill();
    }
  }
  if (on(p, 'lancer')) {
    const w = 46 * Math.min(1, (DEFS.lancer.dur - u.t) * 4, u.t * 3) * (1 + .12 * Math.sin(t * 40));
    if (w > 0) {
      c.save(); c.translate(p.x, p.y); c.rotate(p.aim); c.globalCompositeOperation = 'lighter';
      for (const [s, col] of [[2.3, 'rgba(255,150,40,.22)'], [1.4, 'rgba(255,215,70,.5)'], [.75, 'rgba(255,240,160,.9)'], [.34, '#ffffff']]) { c.fillStyle = col; c.beginPath(); c.roundRect(26, -w * s / 2, 1500, w * s, w * s / 2); c.fill(); }
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3;
      for (let i = 0; i < 12; i++) { const x = 60 + (i * 131 + t * 1700) % 1400; c.beginPath(); c.moveTo(x, Math.sin(i * 7 + t * 20) * w * .7); c.lineTo(x + 70, Math.sin(i * 7 + t * 20) * w * .7); c.stroke(); }
      c.restore(); Art().glow(c, p.x + Math.cos(p.aim) * 34, p.y + Math.sin(p.aim) * 34, w * 2.6, '#fff1a8', 1);
    }
  }
};

// Screen-space: the storm sky, slowed time, and the name card that slams in on activation.
Ult.drawScreen = (c, g, w, h) => {
  const storm = g.players.find(p => on(p, 'tesla')), slow = g.players.find(p => on(p, 'scout'));
  if (storm) { c.fillStyle = 'rgba(20,24,70,.26)'; c.fillRect(0, 0, w, h); if (storm.ult.marks.some(m => m.t > .18)) { c.fillStyle = 'rgba(190,205,255,.07)'; c.fillRect(0, 0, w, h); } }
  if (slow) { const gr = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .25, w / 2, h / 2, Math.max(w, h) * .7); gr.addColorStop(0, 'rgba(79,216,255,0)'); gr.addColorStop(1, 'rgba(79,216,255,.28)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }
  const cut = g.cut; if (!cut) return;
  const age = 1.1 - cut.t, slide = U.clamp(age / .14, 0, 1), out = U.clamp(cut.t / .22, 0, 1), y = h * .3, bh = Math.min(96, h * .16);
  c.save(); c.globalAlpha = out;
  if (age < .12) { c.fillStyle = cut.color; c.globalAlpha = .35 * (1 - age / .12); c.fillRect(0, 0, w, h); c.globalAlpha = out; }
  c.translate((1 - slide) ** 2 * -w, 0);
  c.fillStyle = 'rgba(4,6,14,.82)'; c.beginPath(); c.moveTo(0, y - bh / 2); c.lineTo(w, y - bh / 2 - 18); c.lineTo(w, y + bh / 2 - 18); c.lineTo(0, y + bh / 2); c.fill();
  c.fillStyle = cut.color; for (const off of [-bh / 2, bh / 2 - 4]) { c.beginPath(); c.moveTo(0, y + off); c.lineTo(w, y + off - 18); c.lineTo(w, y + off - 14); c.lineTo(0, y + off + 4); c.fill(); }
  c.translate(w / 2 + age * 40, y - 9); c.rotate(Math.atan2(-18, w));
  c.font = `italic 700 ${Math.min(62, w / 11)}px "Chakra Petch", system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = cut.color; c.fillText(cut.name, 4, 4); c.fillStyle = '#ffffff'; c.fillText(cut.name, 0, 0);
  c.restore();
};
})();
