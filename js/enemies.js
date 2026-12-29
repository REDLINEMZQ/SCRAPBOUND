'use strict';
// Enemy factory, AI and boss attack patterns.
(() => {
const U = SB.util, D = SB.data, TAU = U.TAU;
const En = SB.enemies = {};
const G = () => SB.game.state;
const E = () => SB.ent;

En.spawn = (type, x, y, hpMult = 1, dmgMult = 1) => {
  const g = G(), boss = !!D.bosses[type], def = D.bosses[type] || D.enemies[type];
  const e = { id: ++g.nextId, type, boss, x, y, r: def.r, hp: def.hp * hpMult, maxHp: def.hp * hpMult, dmgMult,
    speed: def.speed * U.rand(.92, 1.08), spawn: boss ? 2 : .8, flash: 0, kx: 0, ky: 0, face: 0, cd: U.rand(1, 2.2), wind: 0, fuse: 0, lunge: 0, bladeCd: 0, touch: 0,
    state: 'move', t: 0, phase: 1, seq: 0, strafe: Math.random() < .5 ? -1 : 1, dead: false };
  g.enemies.push(e);
  return e;
};

En.kill = (e, p) => {
  const g = G(), def = D.bosses[e.type] || D.enemies[e.type];
  e.dead = true; g.kills++;
  SB.save.bump('kills'); SB.save.bump('kill_' + e.type);
  E().dropPickups(e.x, e.y, def.xp * (e.elite ? 2.5 : 1), def.scrap * (e.elite ? 3 : 1));
  if (e.elite) { if (p?.stats) p.stats.elites++; if (Math.random() < .25) g.pickups.push({ type: 'hp', value: 18, x: e.x, y: e.y, vx: 0, vy: 0, pull: false, id: ++g.nextId }); E().fx('ring', e.x, e.y, D.affixes[e.affix].color, 110); }
  if (e.affix === 'volatile') danger(e.x, e.y, 120, .85, 22 * e.dmgMult, '#ff5a3d');
  if (p) SB.abil.onKill(e, p);
  E().fx('boom', e.x, e.y, (p || g.players[0]).look.boom, e.boss ? 90 : def.elite ? 40 : 14, def.color);
  E().fx('spark', e.x, e.y, def.color, e.boss ? 50 : 6);
  E().snd(e.boss ? 'boom' : 'die');
  if (e.boss) { E().fx('shake', 0, 0, '', 16); g.bullets = []; g.zones = g.zones.filter(z => z.kind === 'fire'); for (const o of g.enemies) if (!o.dead && o !== e) { o.dead = true; E().fx('spark', o.x, o.y, '#ffa13d', 8); } g.queue = []; g.bossKills++; g.loot++; g.coreReward += e.type === 'warden' ? 8 : 5; }
  else if (Math.random() < .025) g.pickups.push({ type: 'hp', value: 18, x: e.x, y: e.y, vx: 0, vy: 0, pull: false, id: ++g.nextId });
  if (p) {
    if (p.mods.leech && Math.random() < .04 * p.mods.leech) p.hp = Math.min(p.maxHp, p.hp + 6);
    if (p.mods.chain && Math.random() < .2 * p.mods.chain) g.delayed.push({ t: .12, fn: () => E().explode(e.x, e.y, 90, p.damage * 1.8, p, '#ffcf3d') });
  }
};

// Telegraphed area attack: a warning fills up, then it lands.
const danger = (x, y, r, delay, dmg, color = '#ff4d5e') => G().zones.push({ kind: 'warn', x, y, r, t: delay, max: delay, dmg, color });
const bullet = (x, y, a, speed, dmg, color, r = 7) => { const g = G(); if (g.bullets.length < 260) g.bullets.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r, dmg, color, life: 5 }); };
const ringShot = (e, n, speed, dmg, color, off = 0) => { for (let i = 0; i < n; i++) bullet(e.x, e.y, off + i / n * TAU, speed, dmg, color); };
const wave = (x, y, max, speed, dmg, color) => G().zones.push({ kind: 'wave', x, y, r: 20, max, speed, dmg, color, hit: [] });
const move = (e, a, speed, dt) => { e.x += Math.cos(a) * speed * dt; e.y += Math.sin(a) * speed * dt; };

const AI = {
  scrapper(e, p, d, a, dt) {
    move(e, a + Math.sin(G().time * 3 + e.id) * .35, e.speed * (e.lunge > 0 ? 2.1 : 1), dt); e.face = a;
    if (d < 85 && e.cd <= 0) { e.lunge = .25; e.cd = 1.6; }
  },
  drone(e, p, d, a, dt) {
    if ((e.t -= dt) <= 0) { e.t = U.rand(.25, .8); e.seq = U.rand(-1.5, 1.5); if (Math.random() < .25) e.lunge = .3; }
    move(e, a + (d < 120 ? e.seq * .4 : e.seq), e.speed * (e.lunge > 0 ? 1.5 : 1), dt); e.face = a;
  },
  ranger(e, p, d, a, dt) {
    e.face = a;
    if (e.wind > 0) { if (e.wind - dt <= 0) { bullet(e.x + Math.cos(a) * 20, e.y + Math.sin(a) * 20, a, 340, D.enemies.ranger.dmg * e.dmgMult, '#c98bff'); e.cd = U.rand(1.7, 2.6); e.strafe *= Math.random() < .5 ? -1 : 1; } return; }
    if (d < 250) move(e, a + Math.PI + e.strafe * .5, e.speed, dt); else if (d > 390) move(e, a, e.speed, dt); else move(e, a + e.strafe * Math.PI / 2, e.speed * .65, dt);
    if (e.cd <= 0 && d < 520) e.wind = .45;
  },
  bomber(e, p, d, a, dt) {
    e.face = a;
    if (e.fuse > 0) { e.fuse -= dt; if (e.fuse <= 0) { e.hp = 0; e.dead = true; E().fx('spark', e.x, e.y, '#ff4d5e', 30); E().fx('ring', e.x, e.y, '#ff4d5e', 115); E().snd('boom'); E().fx('shake', 0, 0, '', 5); E().dropPickups(e.x, e.y, 3, 1); if (e.elite) En.kill(e, null); } return; }
    move(e, a, e.speed, dt);
    if (d < 100) { e.fuse = .95; danger(e.x, e.y, 115, .95, D.enemies.bomber.dmg * e.dmgMult); E().snd('warn'); }
  },
  bruiser(e, p, d, a, dt) {
    if (e.wind > 0) { if (e.wind - dt <= 0) { e.lunge = .3; e.cd = 2.2; } return; }
    e.face = a; if (d > e.r + p.r + 8) move(e, a, e.speed, dt);
    if (d < 115 && e.cd <= 0) { e.wind = .7; danger(e.x + Math.cos(a) * 62, e.y + Math.sin(a) * 62, 80, .7, D.enemies.bruiser.dmg * e.dmgMult, '#ffc23d'); }
  },
  sentinel(e, p, d, a, dt) {
    e.face = a;
    const dmg = D.enemies.sentinel.dmg * e.dmgMult;
    if (e.wind > 0) {
      if (e.wind - dt <= 0) {
        if (e.seq === 0) for (let i = -2; i <= 2; i++) bullet(e.x, e.y, a + i * .22, 330, dmg * .7, '#ff7adb');
        else if (e.seq === 1) ringShot(e, 14, 230, dmg * .7, '#ff7adb', G().time);
        e.cd = 2; e.seq = (e.seq + 1) % 3;
      }
      return;
    }
    if (d > 260) move(e, a, e.speed, dt); else move(e, a + e.strafe * Math.PI / 2, e.speed * .6, dt);
    if (e.cd <= 0) {
      e.wind = .65; E().snd('warn');
      if (e.seq === 2) for (let i = 0; i < 3; i++) danger(p.x + (i ? U.rand(-140, 140) : 0), p.y + (i ? U.rand(-140, 140) : 0), 72, .9 + i * .18, dmg, '#ff5ad1');
    }
  },

  titan(e, p, d, a, dt) {
    const dmg = D.bosses.titan.dmg * e.dmgMult, rage = e.hp < e.maxHp * .5;
    if (e.state === 'move') {
      e.face = a; if (d > 110) move(e, a, e.speed * (rage ? 1.35 : 1), dt);
      if (e.cd <= 0) {
        e.state = d < 190 ? (e.seq++ % 3 === 2 ? 'shock' : 'slam') : ['charge', 'shock', 'charge'][e.seq++ % 3];
        e.t = e.wind = e.state === 'charge' ? .95 : e.state === 'slam' ? .75 : 1; E().snd('warn');
        if (e.state === 'slam') danger(e.x + Math.cos(a) * 90, e.y + Math.sin(a) * 90, 125, .75, dmg);
        if (e.state === 'shock') danger(e.x, e.y, 130, 1, dmg);
        if (e.state === 'charge') { e.cx = a; G().zones.push({ kind: 'lane', x: e.x, y: e.y, a, len: 720, w: 130, t: .95, max: .95 }); }
      }
    } else if (e.state === 'charge') {
      if (e.t - dt > 0) e.t -= dt;
      else { e.state = 'rush'; e.t = .85; e.face = e.cx; e.touch = 0; }
    } else if (e.state === 'rush') {
      move(e, e.cx, 850, dt); e.t -= dt; e.lunge = .2;
      E().fx('spark', e.x, e.y + 30, '#ffa13d', 2);
      if (e.t <= 0 || e.x < 150 || e.y < 150 || e.x > G().W - 150 || e.y > G().H - 150) { e.state = 'move'; e.cd = rage ? .8 : 1.6; E().fx('shake', 0, 0, '', 9); if (rage) wave(e.x, e.y, 330, 420, dmg * .7, '#ffa13d'); }
    } else {
      e.t -= dt;
      if (e.t <= 0) {
        e.lunge = .35; E().fx('shake', 0, 0, '', 10); E().snd('boom');
        if (e.state === 'shock') { wave(e.x, e.y, 620, 360, dmg * .8, '#ffa13d'); if (rage) G().delayed.push({ t: .45, fn: () => { if (!e.dead) wave(e.x, e.y, 620, 360, dmg * .8, '#ff6a3d'); } }); }
        e.state = 'move'; e.cd = rage ? 1 : 1.9;
      }
    }
  },

  warden(e, p, d, a, dt) {
    const dmg = D.bosses.warden.dmg * e.dmgMult, f = e.hp / e.maxHp, phase = f > .66 ? 1 : f > .33 ? 2 : 3;
    e.face = a;
    if (phase !== e.phase) {
      e.phase = phase; e.state = 'move'; e.cd = 1.6; G().bullets = [];
      E().fx('text', e.x, e.y - 90, '#fff', 2, phase === 2 ? 'PHASE 2' : 'MELTDOWN'); E().fx('ring', e.x, e.y, '#fff', 260); E().snd('boss'); E().fx('shake', 0, 0, '', 12);
      for (let i = 0; i < phase; i++) En.spawn('drone', e.x + U.rand(-90, 90), e.y + U.rand(-90, 90), G().hpMult, G().dmgMult);
    }
    const g = G();
    if (e.state === 'move') {
      if (d > 360) move(e, a, e.speed, dt); else if (d < 240) move(e, a + Math.PI, e.speed * .8, dt); else move(e, a + Math.PI / 2 * e.strafe, e.speed * .7, dt);
      if (e.cd <= 0) {
        const moves = phase === 1 ? ['volley', 'ring', 'mortar'] : phase === 2 ? ['ring', 'spiral', 'mortar', 'volley'] : ['spiral', 'mortar', 'pulse', 'ring', 'volley'];
        e.state = moves[e.seq++ % moves.length]; e.wind = .7; e.t = e.state === 'spiral' ? 3.2 : e.state === 'volley' ? 1.6 : .9; e.tick = .7; e.strafe *= -1; E().snd('warn');
        if (e.state === 'mortar') for (let i = 0; i < 3 + phase * 2; i++) { const t = U.pick(g.players.filter(q => !q.down)) || p; danger(t.x + (i ? U.rand(-230, 230) : 0), t.y + (i ? U.rand(-230, 230) : 0), 80, 1 + i * .14, dmg * 1.3, '#4fd8ff'); }
        if (e.state === 'pulse') danger(e.x, e.y, 210, 1, dmg * 1.6, '#ff5ad1');
      }
    } else {
      e.t -= dt; e.tick -= dt;
      if (e.tick <= 0) {
        if (e.state === 'volley') { e.tick = .38; for (let i = -phase; i <= phase; i++) bullet(e.x, e.y, a + i * .17, 390, dmg * .75, '#6fe6ff'); }
        else if (e.state === 'spiral') { e.tick = .09; e.spin = (e.spin || 0) + .23; const arms = phase === 3 ? 4 : 3; for (let i = 0; i < arms; i++) bullet(e.x, e.y, e.spin + i * TAU / arms, 230, dmg * .65, '#b98bff'); }
        else if (e.state === 'ring') { e.tick = .35; e.spin = (e.spin || 0) + .13; ringShot(e, 16 + phase * 3, 210 + phase * 20, dmg * .7, '#6fe6ff', e.spin); }
        else if (e.state === 'pulse') { e.tick = 9; wave(e.x, e.y, 700, 330, dmg, '#ff5ad1'); }
        else e.tick = 9;
      }
      if (e.t <= 0) { e.state = 'move'; e.cd = 1.9 - phase * .35; }
    }
  }
};

En.update = dt => {
  const g = G(), commanders = g.enemies.filter(e => e.affix === 'commander' && !(e.spawn > 0));
  for (const e of g.enemies) {
    if (e.dead) continue;
    if (e.flash > 0) e.flash -= dt;
    if (e.spawn > 0) { e.spawn -= dt; continue; }
    let p = null, bd = Infinity;
    for (const q of g.players) { const d = U.dist2(e.x, e.y, q.x, q.y); if (!q.down && d < bd) { bd = d; p = q; } }
    if (!p) continue;
    const d = Math.sqrt(bd), a = U.angle(e.x, e.y, p.x, p.y);
    const quick = e.affix === 'overcharged' ? 1.6 : 1;
    e.cd -= dt * quick; e.bladeCd -= dt; e.touch -= dt; if (e.lunge > 0) e.lunge -= dt; if (e.orbCd > 0) e.orbCd -= dt;
    // repairs only after a short lull, so steady fire always wins
    if (e.affix === 'regen' && (e.sinceHit = (e.sinceHit || 0) + dt) > 1.5) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * .04 * dt);
    // a nearby commander makes others faster and hit harder, for this step only
    const led = !e.boss && e.affix !== 'commander' && commanders.some(c => !c.dead && U.dist2(c.x, c.y, e.x, e.y) < SB.waves.AURA ** 2);
    e.led = led;
    const speed = e.speed, dmgMult = e.dmgMult;
    if (led) { e.speed *= 1.3; e.dmgMult *= 1.3; }
    if (e.stun > 0) e.stun -= dt;
    else { AI[e.type](e, p, d, a, dt * (e.type === 'bomber' ? 1 : quick > 1 && e.wind > 0 ? quick : 1)); if (e.wind > 0) e.wind -= dt * (quick > 1 ? quick : 1); }
    e.speed = speed; e.dmgMult = dmgMult;
    e.x += e.kx * dt; e.y += e.ky * dt; const fr = Math.pow(.002, dt); e.kx *= fr; e.ky *= fr;
    // soft separation using the spatial grid
    if (!e.boss) for (const o of g.grid.near(e.x, e.y)) {
      if (o === e || o.dead) continue;
      const min = (e.r + o.r) * .85, d2 = U.dist2(e.x, e.y, o.x, o.y);
      if (d2 < min * min && d2 > .01) { const dd = Math.sqrt(d2), push = (min - dd) / dd * (o.boss ? 1 : .5); e.x += (e.x - o.x) * push; e.y += (e.y - o.y) * push; }
    }
    e.x = U.clamp(e.x, 60, g.W - 60); e.y = U.clamp(e.y, 60, g.H - 60);
    // contact damage
    if (e.type !== 'bomber' && e.touch <= 0) for (const q of g.players) if (!q.down && U.dist2(e.x, e.y, q.x, q.y) < (e.r + q.r * .8) ** 2) {
      const base = (D.bosses[e.type] || D.enemies[e.type]).dmg * (e.led ? 1.3 : 1);
      E().hurtPlayer(q, base * e.dmgMult * (e.state === 'rush' ? 1.2 : e.boss ? .7 : 1), e.x, e.y); e.touch = .7;
    }
  }
  g.enemies = g.enemies.filter(e => !e.dead);
};

En.updateZones = dt => {
  const g = G(), add = [];
  for (const z of g.zones) {
    if (z.kind === 'well' || z.kind === 'mark') SB.abil.updateZone(z, dt);
    else if (z.kind === 'warn' || z.kind === 'lane') {
      z.t -= dt;
      if (z.t <= 0 && z.kind === 'warn') {
        for (const p of g.players) if (U.dist2(z.x, z.y, p.x, p.y) < (z.r + p.r * .5) ** 2) E().hurtPlayer(p, z.dmg, z.x, z.y);
        E().fx('ring', z.x, z.y, z.color, z.r); E().fx('spark', z.x, z.y, z.color, 12);
      }
    } else if (z.kind === 'wave') {
      z.r += z.speed * dt;
      g.players.forEach((p, i) => { if (!z.hit.includes(i) && Math.abs(Math.sqrt(U.dist2(z.x, z.y, p.x, p.y)) - z.r) < 22 && p.dashT <= 0 && p.inv <= 0) { z.hit.push(i); E().hurtPlayer(p, z.dmg, z.x, z.y); } });
    } else if (z.kind === 'fire') {
      z.t -= dt; z.tick -= dt;
      if (z.tick <= 0) { z.tick = .3; for (const e of g.enemies) if (!e.dead && U.dist2(z.x, z.y, e.x, e.y) < (z.r + e.r) ** 2) E().hurtEnemy(e, z.dmg, z.owner, 0, 0, false, true); }
    }
  }
  g.zones = g.zones.filter(z => z.kind === 'wave' ? z.r < z.max : z.t > 0);
};
})();
