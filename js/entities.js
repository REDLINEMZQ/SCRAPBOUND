'use strict';
// Player, weapons, projectiles, allies, pickups, damage and effects.
(() => {
const U = SB.util, D = SB.data, TAU = U.TAU;
const E = SB.ent = {};
const G = () => SB.game.state;

E.createPlayer = (kind, look, name, x, y) => {
  const R = D.robots[kind];
  const p = {
    kind, look, name, x, y, vx: 0, vy: 0, r: R.radius,
    hp: R.hp, maxHp: R.hp, speed: R.speed, damage: R.damage, rate: R.rate, armor: R.armor, crit: R.crit, critMult: 2,
    dashCdMax: R.dashCd, pickup: R.pickup, shotSpeed: 720, knock: 1, scrapMult: 1,
    shield: 0, maxShield: 0, shieldWait: 0, dashCd: 0, dashT: 0, dashX: 0, dashY: 0, inv: 1.5, aim: 0, move: false,
    atkCd: 0, edge: 0, meleeCd: 0, swing: 0, recoil: 0, flash: 0, attacks: 0, haste: 0, turretCd: 3, bladeA: 0, drones: [], dashHit: new Set(),
    mods: {}, upgrades: {}, down: false,
    input: { x: 0, y: 0, aim: 0, fire: false, dash: false }
  };
  if (kind === 'engineer') p.mods.drones = 1;
  if (kind === 'lancer') { p.mods.pierce = 2; p.shotSpeed = 1100; }
  if (kind === 'tesla') p.mods.arc = 1;
  if (kind === 'inferno') { p.mods.explosive = 1; p.mods.afterburn = 1; }
  SB.abil.init(p);
  SB.ult.init(p);
  return p;
};
E.allyMult = p => p.kind === 'engineer' ? 1.4 : 1;

/* ---------- effects ---------- */
// fx events are recorded so a co-op guest can replay them.
E.fx = (type, x, y, color, n = 8, text) => {
  const g = G();
  if (g.net === 'host' && g.fxOut.length < 80) g.fxOut.push([type, Math.round(x), Math.round(y), color, n, text]);
  const set = SB.save.data.settings;
  if (type === 'snd') return SB.audio.play(color);
  if (type === 'shake') { if (set.shake) g.shake = Math.min(18, g.shake + n); return; }
  if (type === 'text') { if (g.texts.length < 60) g.texts.push({ x: x + U.rand(-8, 8), y, text, color, t: .75, big: n > 1 }); return; }
  if (type === 'ring') { g.rings.push({ x, y, r: 4, max: n, color, t: .35 }); return; }
  if (type === 'arc') { g.arcs.push({ x, y, x2: n, y2: text, color, t: .15 }); return; }
  const q = set.particles * (set.quality === 'low' ? .5 : 1);
  if (type === 'boom') { // elimination effect chosen by the player
    const fx = D.cosmeticById[color]; if (!fx) return;
    const col = () => fx.color === 'prism' ? SB.art.color('prism', U.rand(5)) : fx.color || text || '#ffa13d';
    const shape = fx.style === 'star' || fx.style === 'pixel' ? fx.style : undefined;
    if (fx.style === 'nova') { g.rings.push({ x, y, r: 4, max: n * 7, color: col(), t: .35 }, { x, y, r: 4, max: n * 3.5, color: '#ff4fd8', t: .35 }); }
    if (fx.style === 'firework') { for (let k = 0; k < 3; k++) g.rings.push({ x, y, r: 4, max: n * (2.5 + k * 1.6), color: ['#ffd23d', '#ff4fd8', '#4fd8ff'][k], t: .3 }); }
    if (fx.style === 'ring') { g.rings.push({ x, y, r: 4, max: n * 5, color: col(), t: .35 }); }
    for (let i = 0; i < n * q && g.parts.length < 600; i++) {
      const a = U.rand(TAU), s = U.rand(60, 320), imp = fx.style === 'implode';
      g.parts.push({ x: x + (imp ? Math.cos(a) * 55 : 0), y: y + (imp ? Math.sin(a) * 55 : 0), vx: Math.cos(a) * (imp ? -170 : s), vy: Math.sin(a) * (imp ? -170 : s), color: col(), t: U.rand(.25, .55), size: shape ? U.rand(5, 8) : U.rand(2, 5), square: fx.style === 'confetti', shape });
    }
    return;
  }
  for (let i = 0; i < n * q && g.parts.length < 600; i++) {
    const a = U.rand(TAU), s = U.rand(30, 240);
    g.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color, t: U.rand(.15, .45), size: U.rand(1.5, 3.5) });
  }
};
const snd = n => E.fx('snd', 0, 0, n);
E.snd = snd;

/* ---------- damage ---------- */
E.hurtEnemy = (e, amount, p, kx = 0, ky = 0, crit = false, quiet = false) => {
  if (e.dead || e.spawn > 0) return false;
  if (SB.admin?.oneHit && p === SB.game.me()) amount = Math.max(amount, e.hp);
  if (p?.ev?.dmg > 0) amount *= 1.4;
  if (e.affix === 'armored') amount *= .5;
  if (e.boss && (amount = SB.boss.damage(e, amount)) <= 0) return false;
  if (p?.stats) p.stats.dealt += Math.max(0, Math.min(amount, e.hp));
  if (p?.ult && e.boss) SB.ult.gain(p, amount / e.maxHp * 90);
  e.hp -= amount; e.flash = .09; e.sinceHit = 0;
  const heavy = e.boss ? .02 : e.type === 'bruiser' || e.type === 'sentinel' ? .25 : 1;
  e.kx += kx * heavy; e.ky += ky * heavy;
  if (!quiet || crit) E.fx('text', e.x, e.y - e.r, crit ? '#ffd23d' : '#e8f4ff', crit ? 2 : 1, String(Math.round(amount)));
  snd('hit');
  if (e.boss) SB.boss.hit(e, amount, p);
  else if (e.hp <= 0) SB.enemies.kill(e, p);
  return true;
};
E.explode = (x, y, radius, dmg, p, color = '#ffa13d') => {
  for (const e of G().enemies) if (!e.dead && U.dist2(x, y, e.x, e.y) < (radius + e.r) ** 2) {
    const a = U.angle(x, y, e.x, e.y); E.hurtEnemy(e, dmg, p, Math.cos(a) * 180, Math.sin(a) * 180, false, true);
  }
  E.fx('ring', x, y, color, radius); E.fx('spark', x, y, color, 10); snd('boom');
};
E.hurtPlayer = (p, amount, sx, sy) => {
  if (p.down || p.inv > 0 || p.dashT > 0 || G().over || SB.ult.immune(p)) return;
  if (SB.admin?.god && p === SB.game.me()) return;
  let dmg = amount * (1 - p.armor);
  p.shieldWait = 7;
  dmg = SB.abil.absorb(p, dmg);
  p.stats.taken += Math.min(dmg, p.hp + p.shield);
  SB.abil.onHit(p);
  if (p.shield > 0) { const a = Math.min(p.shield, dmg); p.shield -= a; dmg -= a; E.fx('spark', p.x, p.y, '#6fe6ff', 8); }
  p.inv = .45;
  if (sx !== undefined) { const a = U.angle(sx, sy, p.x, p.y); p.vx += Math.cos(a) * 260; p.vy += Math.sin(a) * 260; }
  if (dmg <= 0) return;
  p.hp -= dmg; p.flash = .15;
  E.fx('text', p.x, p.y - 30, '#ff5d6c', 2, '-' + Math.ceil(dmg));
  if (p === SB.game.me()) { E.fx('shake', 0, 0, '', 6); G().hurtFlash = .25; }
  snd('hurt');
  if (p.hp <= 0) {
    if (p.mods.revive) { p.mods.revive = 0; p.hp = p.maxHp * .5; p.inv = 2.5; E.explode(p.x, p.y, 220, p.damage * 6, p, '#ffd23d'); E.fx('text', p.x, p.y - 40, '#ffd23d', 2, 'REBOOT'); return; }
    p.hp = 0; p.down = true; p.drones = [];
    E.fx('spark', p.x, p.y, '#ff8a3d', 40); E.fx('ring', p.x, p.y, '#ff5d6c', 120); snd('boom');
  }
};

/* ---------- weapons ---------- */
E.shoot = (p, x, y, a, dmg, opts = {}) => {
  const w = opts.weapon, v = p.shotSpeed * (w?.speed || 1);
  G().shots.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a, dmg, owner: p, r: w?.dmg > 1.5 ? 9 : 5, life: w?.life || .85, fx: w?.fx || p.look.attack,
    pierce: opts.ally ? opts.pierce || 0 : (p.mods.pierce || 0) + (w?.pierce || 0), bounce: opts.ally ? 0 : p.mods.ricochet || 0, explosive: opts.ally ? 0 : (p.mods.explosive || 0) + (w?.explosive || 0), fw: !!w?.fw, ally: !!opts.ally, ult: !!opts.ult, hit: new Set() });
};
function attack(p) {
  p.atkCd = 1 / (p.rate * (p.haste > 0 ? 1.4 : 1) * (p.ocT > 0 ? 1 + p.ocPow : 1) * (p.ev?.rate > 0 ? 1.4 : 1) * SB.ult.rate(p));
  p.attacks++; p.recoil = 1;
  const w = p.ev?.fw > 0 ? SB.mayhem.LAUNCHER : D.weapons[p.weapon];
  if (w) p.atkCd /= w.rate;
  const n = (w?.count || 1) + (p.mods.multi || 0), spread = w?.spread || .13;
  for (let i = 0; i < n; i++) E.shoot(p, p.x + Math.cos(p.aim) * p.r * 1.5, p.y + Math.sin(p.aim) * p.r * 1.5, p.aim + (i - (n - 1) / 2) * spread + (w?.jitter ? U.rand(-w.jitter, w.jitter) : 0), p.damage * (w?.dmg || 1), { weapon: w });
  // Close-range arc: the arm swings at anything in reach.
  if (p.meleeCd <= 0) {
    let swung = false;
    for (const e of G().enemies) {
      if (e.dead || U.dist2(p.x, p.y, e.x, e.y) > (p.r + e.r + 42) ** 2 || Math.abs(U.angDiff(U.angle(p.x, p.y, e.x, e.y), p.aim)) > 1.3) continue;
      const a = U.angle(p.x, p.y, e.x, e.y); E.hurtEnemy(e, p.damage * 1.6 * (p.edge > 0 ? p.critMult : 1), p, Math.cos(a) * 330 * p.knock, Math.sin(a) * 330 * p.knock, p.edge > 0); swung = true;
    }
    if (swung) { p.meleeCd = .55; p.swing = .16; }
  }
  if (p.mods.arc && p.attacks % 4 === 0) {
    let from = p; const hit = new Set();
    for (let j = 0; j < 3 + p.mods.arc * 2; j++) {
      let best = null, bd = 260 ** 2;
      for (const e of G().enemies) { const d = U.dist2(from.x, from.y, e.x, e.y); if (!e.dead && e.spawn <= 0 && !hit.has(e) && d < bd) { bd = d; best = e; } }
      if (!best) break;
      hit.add(best); E.fx('arc', from.x, from.y, '#9fe8ff', Math.round(best.x), Math.round(best.y)); from = { x: best.x, y: best.y };
      E.hurtEnemy(best, p.damage * 1.5, p); snd('zap');
    }
  }
  snd('shoot');
}

E.nearest = (x, y, range) => { let best = null, bd = range * range; for (const e of G().enemies) { const d = U.dist2(x, y, e.x, e.y); if (!e.dead && e.spawn <= 0 && d < bd) { bd = d; best = e; } } return best; };

E.updatePlayer = (p, dt) => {
  if (p.down) return;
  const g = G(), inp = p.input;
  for (const k of ['inv', 'flash', 'atkCd', 'meleeCd', 'swing', 'haste', 'edge', 'dashCd']) if (p[k] > 0) p[k] -= dt;
  p.recoil = Math.max(0, p.recoil - dt * 8);
  p.aim = inp.aim;
  let mx = inp.x, my = inp.y; const len = Math.hypot(mx, my); if (len > 1) { mx /= len; my /= len; }
  p.move = len > 0;
  if (inp.dash && p.dashCd <= 0) {
    const a = len ? Math.atan2(my, mx) : p.aim;
    p.dashX = Math.cos(a); p.dashY = Math.sin(a); p.dashT = .16; p.dashCd = p.dashCdMax; p.dashHit.clear();
    p.inv = Math.max(p.inv, .22 + .22 * (p.mods.phase || 0));
    if (p.kind === 'scout') p.haste = 2;
    if (p.kind === 'phantom') p.edge = 1.5;
    if (p === g.players[0]) SB.save.bump('dashes');
    snd('dash');
    SB.abil.onDash(p);
  }
  inp.dash = false;
  if (p.dashT > 0) {
    p.dashT -= dt; p.x += p.dashX * 980 * dt; p.y += p.dashY * 980 * dt;
    E.fx('spark', p.x, p.y, D.cosmeticById[p.look.skin].glow, 2);
    if (p.mods.afterburn) g.zones.push({ kind: 'fire', x: p.x, y: p.y, r: 24, t: 1.6, tick: 0, dmg: p.damage * .7 * p.mods.afterburn, owner: p });
    if (p.kind === 'tank') for (const e of g.enemies) if (!e.dead && !p.dashHit.has(e) && U.dist2(p.x, p.y, e.x, e.y) < (p.r + e.r + 14) ** 2) { p.dashHit.add(e); E.hurtEnemy(e, p.damage * 3.5, p, p.dashX * 600, p.dashY * 600); E.fx('shake', 0, 0, '', 3); }
  } else {
    const k = 1 - Math.pow(.0001, dt); // quick acceleration, short slide
    const boost = p.ocT > 0 && SB.abil.get(p, 'overclock')?.lv >= 5 ? 1.25 : 1;
    const rush = (p.ev?.speed > 0 ? 1.3 : 1) * SB.ult.speed(p);
    p.vx = U.lerp(p.vx, mx * p.speed * boost * rush, k); p.vy = U.lerp(p.vy, my * p.speed * boost * rush, k);
    p.x += p.vx * dt; p.y += p.vy * dt;
  }
  p.x = U.clamp(p.x, 80, g.W - 80); p.y = U.clamp(p.y, 80, g.H - 80);
  const trail = D.cosmeticById[p.look.trail];
  if (trail.color && p.move && Math.random() < dt * 30 && SB.save.data.settings.particles) g.parts.push({ x: p.x + U.rand(-8, 8), y: p.y + p.r * .8, vx: -p.vx * .15, vy: -p.vy * .15, color: SB.art.color(trail.color, g.time * 9), t: .5, size: trail.style ? U.rand(6, 10) : U.rand(2, 4.5), shape: trail.style });
  if (inp.fire && p.atkCd <= 0 && !SB.ult.busy(p)) attack(p);
  if (p.mods.regen) p.hp = Math.min(p.maxHp, p.hp + p.mods.regen * dt);
  p.shieldWait -= dt; if (p.shieldWait <= 0 && p.shield < p.maxShield) p.shield = Math.min(p.maxShield, p.shield + 20 * dt);
  // companions
  const nd = (p.mods.drones || 0) + SB.abil.droneCount(p), ds = SB.abil.droneStats(p);
  while (p.drones.length < nd) p.drones.push({ x: p.x, y: p.y, cd: U.rand(.6) });
  if (p.drones.length > nd) p.drones.length = nd;
  p.drones.forEach((d, i) => {
    const a = g.time * 1.4 + i * TAU / nd, k = 1 - Math.pow(.01, dt);
    d.x = U.lerp(d.x, p.x + Math.cos(a) * 58, k); d.y = U.lerp(d.y, p.y + Math.sin(a) * 58 - 14, k);
    if ((d.cd -= dt) <= 0) { const e = E.nearest(d.x, d.y, 430); if (e) { d.cd = ds.cd; E.shoot(p, d.x, d.y, U.angle(d.x, d.y, e.x, e.y), p.damage * .55 * ds.dmg * E.allyMult(p), { ally: true, pierce: ds.pierce }); } }
  });
  if (p.mods.blades) {
    const bs = SB.abil.bladeStats(p);
    p.bladeA += dt * 3.2 * bs.spin; p.bladeR = bs.radius;
    for (let i = 0; i < p.mods.blades; i++) {
      const a = p.bladeA + i * TAU / p.mods.blades, bx = p.x + Math.cos(a) * bs.radius, by = p.y + Math.sin(a) * bs.radius;
      for (const e of g.enemies) if (!e.dead && e.bladeCd <= 0 && U.dist2(bx, by, e.x, e.y) < (e.r + 14) ** 2) { e.bladeCd = .35; E.hurtEnemy(e, p.damage * bs.dmg, p, Math.cos(a) * 140, Math.sin(a) * 140); }
    }
  }
  if (p.mods.turret && (p.turretCd -= dt) <= 0) { const ts = SB.abil.turretStats(p); p.turretCd = ts.every; g.turrets.push({ x: p.x, y: p.y, t: ts.life, cd: 0, a: 0, owner: p }); snd('ui'); }
  SB.abil.update(p, dt);
};

E.updateProjectiles = dt => {
  const g = G(), grid = g.grid, ts = g.timeScale || 1; // hostile shots obey slowed time
  for (const s of g.shots) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    if (s.x < 60 || s.y < 60 || s.x > g.W - 60 || s.y > g.H - 60) s.life = 0;
    if (s.life <= 0) continue;
    for (const e of grid.near(s.x, s.y)) {
      if (e.dead || e.spawn > 0 || s.hit.has(e) || U.dist2(s.x, s.y, e.x, e.y) > (e.r + s.r) ** 2) continue;
      s.hit.add(e);
      const p = s.owner, crit = p.edge > 0 || Math.random() < p.crit, dmg = s.dmg * (crit ? p.critMult : 1);
      E.hurtEnemy(e, s.ult ? SB.ult.clip(p, e, dmg) : dmg, p, s.vx * .22 * p.knock, s.vy * .22 * p.knock, crit);
      E.fx('spark', s.x, s.y, '#cfefff', 4);
      if (s.explosive) E.explode(s.x, s.y, 45 + s.explosive * 18, dmg * .45, p);
      if (s.bounce > 0) {
        let best = null, bd = 260 ** 2;
        for (const o of g.enemies) { const d = U.dist2(e.x, e.y, o.x, o.y); if (!o.dead && o.spawn <= 0 && !s.hit.has(o) && d < bd) { bd = d; best = o; } }
        if (best) { s.bounce--; s.a = U.angle(s.x, s.y, best.x, best.y); const v = Math.hypot(s.vx, s.vy); s.vx = Math.cos(s.a) * v; s.vy = Math.sin(s.a) * v; s.life = .45; s.dmg *= .8; break; }
      }
      if (s.pierce > 0) s.pierce--; else s.life = 0;
      break;
    }
  }
  for (const b of g.bullets) {
    let slow = 1;
    for (const p of g.players) if (!p.down && p.mods.barrier && U.dist2(b.x, b.y, p.x, p.y) < (100 + p.mods.barrier * 30) ** 2) slow = Math.min(slow, 1 - .2 - p.mods.barrier * .12);
    b.x += b.vx * dt * slow * ts; b.y += b.vy * dt * slow * ts; b.life -= dt * ts;
    for (const p of g.players) if (!p.down && b.life > 0 && U.dist2(b.x, b.y, p.x, p.y) < (p.r * .8 + b.r) ** 2) { if (p.dashT <= 0 && p.inv <= 0) { E.hurtPlayer(p, b.dmg, b.x - b.vx, b.y - b.vy); b.life = 0; } }
    if (b.x < 50 || b.y < 50 || b.x > g.W - 50 || b.y > g.H - 50) b.life = 0;
  }
  for (const s of g.shots) if (s.fw && s.life <= 0) SB.mayhem.burst(s);
  g.shots = g.shots.filter(s => s.life > 0); g.bullets = g.bullets.filter(b => b.life > 0);
  for (const t of g.turrets) {
    t.t -= dt;
    const e = E.nearest(t.x, t.y, 480);
    if (e) t.a = U.angle(t.x, t.y, e.x, e.y);
    if ((t.cd -= dt) <= 0 && e) {
      const ts = SB.abil.turretStats(t.owner); t.cd = ts.rate; t.big = ts.shots > 1;
      for (let i = 0; i < ts.shots; i++) E.shoot(t.owner, t.x, t.y, t.a + (i - (ts.shots - 1) / 2) * .18, t.owner.damage * .6 * ts.dmg * E.allyMult(t.owner), { ally: true });
    }
  }
  g.turrets = g.turrets.filter(t => t.t > 0);
};

E.dropPickups = (x, y, xp, scrap) => {
  const g = G();
  const add = (type, value) => g.pickups.push({ type, value, x: x + U.rand(-14, 14), y: y + U.rand(-14, 14), vx: U.rand(-90, 90), vy: U.rand(-90, 90), pull: false, id: ++g.nextId });
  const xn = Math.min(6, Math.ceil(xp / 12)); for (let i = 0; i < xn; i++) add('xp', xp / xn);
  const sn = Math.min(8, Math.ceil(scrap / 4)); for (let i = 0; i < sn; i++) add('scrap', scrap / sn);
  // keep the floor from filling up: merge the oldest into their neighbours
  while (g.pickups.length > 220) { const old = g.pickups.shift(); const into = g.pickups.find(q => q.type === old.type); if (into) into.value += old.value; }
};
E.updatePickups = dt => {
  const g = G();
  for (const it of g.pickups) {
    it.x += it.vx * dt; it.y += it.vy * dt; it.vx *= Math.pow(.02, dt); it.vy *= Math.pow(.02, dt);
    let target = null, bd = Infinity;
    for (const p of g.players) { const d = U.dist2(it.x, it.y, p.x, p.y); if (!p.down && d < bd) { bd = d; target = p; } }
    if (!target) continue;
    if (g.vacuum || bd < target.pickup ** 2) it.pull = true;
    if (it.pull) { const a = U.angle(it.x, it.y, target.x, target.y); it.x += Math.cos(a) * 620 * dt; it.y += Math.sin(a) * 620 * dt; }
    if (bd < (target.r + 12) ** 2) {
      it.gone = true;
      if (it.type === 'xp') SB.game.addXp(it.value);
      else if (it.type === 'scrap') SB.game.addScrap(it.value * target.scrapMult);
      else if (it.type === 'token') SB.mayhem.collect(it, target);
      else { target.hp = Math.min(target.maxHp, target.hp + it.value); E.fx('text', target.x, target.y - 30, '#7dff9a', 2, '+' + it.value); }
      snd('scrap');
    }
  }
  g.pickups = g.pickups.filter(p => !p.gone);
};
})();
