'use strict';
// Abilities, evolutions, synergies, boss rewards and weapons. Add an entry here to add one of any of them.
(() => {
const U = SB.util, D = SB.data, TAU = U.TAU;
const A = SB.abil = {};
const G = () => SB.game.state, E = () => SB.ent;

A.SLOTS = { scout: 4, tank: 4, engineer: 5, phantom: 4, lancer: 4, tesla: 5, inferno: 4 };
A.START = { scout: 'overclock', tank: 'aegis', engineer: 'strike', phantom: 'well', lancer: 'strike', tesla: 'shockwave', inferno: 'shockwave' };
A.KEYS = ['KeyQ', 'KeyE', 'KeyR', 'KeyF', 'KeyC'];
A.MAX = 5;

/* levels: what each level does. req: the stat upgrade (and stacks) needed to evolve at level 5. */
const def = (id, type, name, color, desc, levels, req, evo, cd) => ({ id, type, name, color, desc, levels, req, evo, cd });
D.abilities = Object.fromEntries([
  def('shockwave', 'active', 'Shockwave', '#4fd8ff', 'Blast every enemy around you and knock them back.',
    ['Shockwave around you.', '+40% damage.', 'Larger blast.', 'Recharges faster.', 'Stuns survivors for 1 second.'],
    ['plating', 2], ['Supernova Pulse', 'A second, wider golden blast follows and both wipe out enemy shots.'], [9, 9, 9, 7, 7]),
  def('aegis', 'active', 'Aegis Shield', '#6fffc8', 'Raise a dome that absorbs damage for 5 seconds.',
    ['Absorbs 45 damage.', 'Absorbs 70 damage.', 'Lasts 7 seconds.', 'Recharges faster.', 'Destroys enemy shots that touch the dome.'],
    ['armor', 2], ['Reflector Aegis', 'Destroyed shots fire back, and the dome burns enemies that touch it.'], [14, 14, 14, 11, 11]),
  def('strike', 'active', 'Drone Strike', '#ffb43d', 'Call a strike drone to bomb the nearest enemies.',
    ['3 bombs.', '4 bombs.', '+35% bomb damage.', 'Recharges faster.', '6 bombs with a wider blast.'],
    ['crit', 2], ['Carpet Bombing', '12 bombs rain down and leave burning ground.'], [11, 11, 11, 9, 9]),
  def('overclock', 'active', 'Overclock', '#ff4fd8', 'Push your servos: much faster attacks for a short time.',
    ['+50% attack speed for 4s.', '+70% attack speed.', 'Lasts 6 seconds.', 'Recharges faster.', 'Also +25% movement speed.'],
    ['rapid', 2], ['Time Overdrive', 'While active, your other abilities recharge 3 times faster.'], [15, 15, 15, 12, 12]),
  def('well', 'active', 'Gravity Well', '#b77bff', 'Throw a singularity where you aim. It drags enemies in and hurts them.',
    ['Pulls for 2.5 seconds.', '+50% damage.', 'Wider pull.', 'Recharges faster.', 'Lasts 4 seconds.'],
    ['magnet', 2], ['Event Horizon', 'The well collapses in a huge explosion.'], [13, 13, 13, 10, 10]),
  def('orb', 'passive', 'Plasma Orb', '#3ff0ff', 'A ball of plasma circles you and burns what it touches.',
    ['One orbiting orb.', '+60% damage.', 'Orbits much faster.', 'Two orbiting orbs.', 'Larger orbs, more damage.'],
    ['plasma', 2], ['Solar Halo', 'Three golden suns that also fire bolts at distant enemies.']),
  def('saw', 'passive', 'Orbital Saw', '#d6dde8', 'A spinning blade circles wide around you.',
    ['One saw blade.', 'Two blades.', '+40% damage.', 'Three blades.', 'Four blades.'],
    ['legs', 2], ['Blade Storm', 'Red-hot blades sweep in and out, hitting twice as hard.']),
  def('drone', 'passive', 'Combat Drone', '#7dff9a', 'A companion drone follows you and shoots.',
    ['One drone.', '+35% drone damage.', 'Two drones.', 'Drones fire faster.', 'Three drones.'],
    ['velocity', 2], ['Swarm Command', 'Two extra drones, and drone shots pierce.']),
  def('turret', 'passive', 'Auto Turret', '#ffd23d', 'Regularly drops a turret that fights for 8 seconds.',
    ['One turret every 14s.', 'Faster fire.', 'Deploys every 10s.', 'Faster fire.', 'Turrets last 12 seconds.'],
    ['pierce', 2], ['Fortress Turret', 'Turrets fire 3-shot fans and last until the next is built.']),
  def('field', 'passive', 'Electric Field', '#9fe8ff', 'Lightning regularly strikes enemies near you.',
    ['Zaps 2 nearby enemies.', '+40% damage.', 'Zaps 3 enemies.', 'Zaps more often.', 'Zaps 5 enemies.'],
    ['repair', 1], ['Storm Core', 'Longer reach, and every strike stuns.']),
  def('core', 'passive', 'Explosive Core', '#ff7a2d', 'Defeated enemies can detonate, damaging the crowd.',
    ['20% chance to detonate.', 'Bigger blasts.', '32% chance.', '+50% blast damage.', '45% chance.'],
    ['explosive', 1], ['Chain Meltdown', 'Every defeat detonates, and blasts leave fire.']),
  def('nanite', 'passive', 'Nanite Shell', '#8fb4ff', 'A shield that rebuilds itself when you avoid damage.',
    ['25 shield.', '45 shield.', 'Rebuilds sooner.', '70 shield.', 'Also repairs 2 health a second.'],
    ['shield', 1], ['Living Armor', 'A much larger shield that keeps rebuilding even while under fire.'])
].map(a => [a.id, a]));

// Each pair does something extra when both are equipped. 'dash' is built in; 'explosive' is the stat upgrade.
D.synergies = [
  { a: 'orb', b: 'shockwave', name: 'Plasma Nova', text: 'Shockwave flings plasma bolts in every direction.' },
  { a: 'drone', b: 'overclock', name: 'Hive Overclock', text: 'Drones fire twice as fast while Overclock runs.' },
  { a: 'aegis', b: 'field', name: 'Static Retort', text: 'Taking a hit releases an electric burst.' },
  { a: 'nanite', b: 'field', name: 'Charged Plating', text: 'Taking a hit releases an electric burst.' },
  { a: 'core', b: 'dash', name: 'Blast Dash', text: 'Every dash explodes where you started.' },
  { a: 'well', b: 'strike', name: 'Bullseye', text: 'Strikes aim at your Gravity Well and hit 60% harder.' },
  { a: 'turret', b: 'field', name: 'Tesla Turrets', text: 'Turrets also throw lightning.' },
  { a: 'orb', b: 'field', name: 'Ball Lightning', text: 'Orbs arc electricity to a second enemy.' },
  { a: 'saw', b: 'well', name: 'Meat Grinder', text: 'Blades spin twice as fast while a Gravity Well is open.' }
];

/* ---------- boss rewards and weapons ---------- */
const reward = (id, name, desc, color, icon, apply) => ({ id, name, desc, color, icon, apply });
D.rewards = Object.fromEntries([
  reward('titan', 'Titan Core', '+60 maximum health and repair fully.', '#ff8a3d', 'plating', p => { p.maxHp += 60; p.hp = p.maxHp; }),
  reward('chip', 'Overclock Chip', '+25% attack speed.', '#ff4fd8', 'rapid', p => { p.rate *= 1.25; }),
  reward('heart', 'Reactor Heart', 'Abilities recharge 20% faster and health regenerates.', '#6fffc8', 'reactor', p => { p.cdMul *= .8; p.mods.regen = (p.mods.regen || 0) + 1; }),
  reward('module', 'Magnetic Module', 'Double pickup range and +25% scrap.', '#b77bff', 'magnet', p => { p.pickup *= 2; p.scrapMult += .25; }),
  reward('processor', 'Combat Processor', 'All abilities deal 35% more damage.', '#ffd23d', 'crit', p => { p.abilPow *= 1.35; }),
  reward('servo', 'Titan Servos', '+12% speed and dash recharges 20% faster.', '#4fd8ff', 'legs', p => { p.speed *= 1.12; p.dashCdMax *= .8; })
].map(r => [r.id, r]));

// Weapon blueprints replace the primary attack for the rest of the run.
const weapon = (id, name, desc, color, icon, spec) => ({ id, name, desc, color, icon, ...spec });
D.weapons = Object.fromEntries([
  weapon('scatter', 'Scattergun', '6 pellets in a wide cone. Deadly up close.', '#ffb43d', 'multi', { count: 6, spread: .11, dmg: .42, rate: .75, life: .34 }),
  weapon('rail', 'Rail Driver', 'Slow, huge shots that pierce 5 enemies.', '#8fb4ff', 'pierce', { count: 1, spread: 0, dmg: 3.2, rate: .42, speed: 1.8, pierce: 5 }),
  weapon('mini', 'Rivet Minigun', 'Fires two and a half times as fast.', '#7dff9a', 'velocity', { count: 1, spread: 0, dmg: .5, rate: 2.5, jitter: .09 }),
  weapon('launcher', 'Scrap Launcher', 'Heavy shells that explode.', '#ff5d6c', 'explosive', { count: 1, spread: 0, dmg: 1.7, rate: .55, speed: .7, explosive: 2 })
].map(w => [w.id, w]));

/* ---------- player state ---------- */
A.init = p => {
  Object.assign(p, { abil: [], slots: A.SLOTS[p.kind] || 4, tp: 1, rewards: [], weapon: null, abilPow: 1, cdMul: 1, ocT: 0, ocPow: 0, domeT: 0, dome: 0, orbA: 0, stats: { dealt: 0, taken: 0, used: 0, elites: 0 } });
  A.add(p, A.START[p.kind] || 'shockwave');
};
A.get = (p, id) => p.abil?.find(a => a.id === id);
const lv = (p, id) => A.get(p, id)?.lv || 0;
const evo = (p, id) => !!A.get(p, id)?.evo;
A.has = (p, id) => id === 'dash' || !!A.get(p, id);
A.synergies = p => D.synergies.filter(s => A.has(p, s.a) && A.has(p, s.b));
const syn = (p, a, b) => A.has(p, a) && A.has(p, b);
A.keyFor = (p, a) => D.abilities[a.id].type === 'active' ? A.KEYS[p.abil.filter(x => D.abilities[x.id].type === 'active').indexOf(a)] : null;
A.actives = p => p.abil.filter(a => D.abilities[a.id].type === 'active');
A.maxCd = (p, a) => D.abilities[a.id].cd[a.lv - 1] * p.cdMul;
A.canEvolve = (p, a) => !a.evo && a.lv >= A.MAX && (p.upgrades[D.abilities[a.id].req[0]] || 0) >= D.abilities[a.id].req[1];
A.reqText = id => { const [u, n] = D.abilities[id].req; return `Level ${A.MAX} and ${D.upgradeById[u].name}${n > 1 ? ' x' + n : ''}`; };

// Passive abilities that change player stats are applied and removed as differences, so swaps stay exact.
function refresh(p) {
  const n = lv(p, 'nanite');
  const shield = n ? [25, 45, 45, 70, 70][n - 1] + (evo(p, 'nanite') ? 80 : 0) : 0;
  p.maxShield += shield - (p.abilShield || 0);
  if (shield > (p.abilShield || 0)) p.shield = p.maxShield; else p.shield = Math.min(p.shield, p.maxShield);
  p.abilShield = shield;
  const saw = lv(p, 'saw'); p.mods.blades = saw ? [1, 2, 2, 3, 4][saw - 1] : 0;
  p.mods.turret = lv(p, 'turret');
  if (!lv(p, 'drone')) p.drones.length = Math.min(p.drones.length, p.mods.drones || 0);
}
A.add = (p, id) => {
  if (!D.abilities[id] || A.get(p, id) || p.abil.length >= p.slots) return false;
  p.abil.push({ id, lv: 1, evo: false, cd: 0, spent: 0 }); refresh(p); return true;
};
A.remove = (p, i) => {
  const a = p.abil[i]; if (!a) return false;
  p.tp += a.spent; p.abil.splice(i, 1);
  if (a.id === 'aegis') p.domeT = p.dome = 0;
  if (a.id === 'overclock') p.ocT = 0;
  refresh(p); return true;
};
A.replace = (p, i, id) => {
  if (!D.abilities[id] || A.get(p, id) || !p.abil[i]) return false;
  A.remove(p, i); p.abil.splice(i, 0, { id, lv: 1, evo: false, cd: 0, spent: 0 }); refresh(p); return true;
};
A.levelUp = (p, id) => { const a = A.get(p, id); if (!a || a.lv >= A.MAX) return false; a.lv++; refresh(p); return true; };
A.evolve = (p, id) => {
  const a = A.get(p, id); if (!a || !A.canEvolve(p, a)) return false;
  a.evo = true; refresh(p);
  E().fx('text', p.x, p.y - 56, '#ffd23d', 2, D.abilities[id].evo[0].toUpperCase()); E().fx('ring', p.x, p.y, D.abilities[id].color, 190); E().fx('spark', p.x, p.y, '#ffd23d', 40); E().snd('level');
  return true;
};
A.cost = a => a.lv < A.MAX ? 1 : 0;
// Spend a tech point in the upgrade panel. 'up' raises a level, 'evo' evolves.
A.spend = (p, what, id) => {
  const a = A.get(p, id); if (!a) return false;
  if (what === 'evo') return A.evolve(p, id);
  if (what !== 'up' || p.tp < 1 || a.lv >= A.MAX) return false;
  p.tp--; a.spent++; return A.levelUp(p, id);
};

/* ---------- damage helpers ---------- */
const alive = e => !e.dead && !(e.spawn > 0);
const inRange = (x, y, r) => G().enemies.filter(e => alive(e) && U.dist2(x, y, e.x, e.y) < (r + e.r) ** 2);
const power = (p, mul) => p.damage * mul * p.abilPow;
const hit = (p, e, mul, kx = 0, ky = 0) => E().hurtEnemy(e, power(p, mul), p, kx, ky, false, false);
const stun = (e, t) => { if (!e.boss) e.stun = Math.max(e.stun || 0, t); };
const zap = (p, x, y, e, mul, color = '#9fe8ff') => { E().fx('arc', x, y, color, Math.round(e.x), Math.round(e.y)); hit(p, e, mul); };
const bolt = (p, x, y, a, mul, pierce = 0) => G().shots.push({ x, y, vx: Math.cos(a) * 620, vy: Math.sin(a) * 620, a, dmg: power(p, mul), owner: p, r: 7, life: .75, fx: p.look.attack, pierce, bounce: 0, explosive: 0, ally: false, hit: new Set() });
const clearShots = (x, y, r) => { const g = G(); g.bullets = g.bullets.filter(b => U.dist2(x, y, b.x, b.y) > r * r); };

A.electricBurst = p => {
  for (const e of inRange(p.x, p.y, 170)) { zap(p, p.x, p.y, e, 1.6); stun(e, .5); }
  E().fx('ring', p.x, p.y, '#9fe8ff', 170); E().snd('zap');
};

/* ---------- active abilities ---------- */
const CAST = {
  shockwave(p, a) {
    const L = a.lv, radius = L >= 3 ? 250 : 200, mul = L >= 2 ? 3.5 : 2.5;
    const blast = (r, color) => {
      for (const e of inRange(p.x, p.y, r)) { const d = U.angle(p.x, p.y, e.x, e.y); hit(p, e, mul, Math.cos(d) * 620, Math.sin(d) * 620); if (L >= 5) stun(e, 1); }
      E().fx('ring', p.x, p.y, color, r); E().fx('ring', p.x, p.y, '#ffffff', r * .6); E().fx('spark', p.x, p.y, color, 30); E().fx('shake', 0, 0, '', 8); E().snd('boom');
    };
    blast(radius, '#4fd8ff');
    if (a.evo) { clearShots(p.x, p.y, radius + 60); G().delayed.push({ t: .35, fn: () => { if (p.down) return; blast(radius + 130, '#ffd23d'); clearShots(p.x, p.y, radius + 190); } }); }
    if (syn(p, 'orb', 'shockwave')) for (let i = 0; i < 12; i++) bolt(p, p.x, p.y, i / 12 * TAU + p.aim, 1.2, 2);
  },
  aegis(p, a) {
    p.domeT = a.lv >= 3 ? 7 : 5; p.dome = (a.lv >= 2 ? 70 : 45) * p.abilPow;
    E().fx('ring', p.x, p.y, a.evo ? '#ffd23d' : '#6fffc8', 90); E().snd('wave');
  },
  strike(p, a) {
    const g = G(), bombs = a.evo ? 12 : [3, 4, 4, 4, 6][a.lv - 1], radius = a.lv >= 5 ? 95 : 75;
    const well = g.zones.find(z => z.kind === 'well' && z.owner === p);
    const mul = (a.lv >= 3 ? 3 : 2.2) * (well ? 1.6 : 1);
    const foes = g.enemies.filter(alive).sort((x, y) => U.dist2(p.x, p.y, x.x, x.y) - U.dist2(p.x, p.y, y.x, y.y));
    for (let i = 0; i < bombs; i++) {
      const t = .3 + i * (a.evo ? .09 : .16), foe = foes[i % Math.max(1, foes.length)];
      const base = well || foe || { x: p.x + Math.cos(p.aim) * 220, y: p.y + Math.sin(p.aim) * 220 };
      const spread = well ? 70 : a.evo ? 90 : i >= foes.length ? 70 : 8;
      const x = base.x + U.rand(-spread, spread), y = base.y + U.rand(-spread, spread);
      g.zones.push({ kind: 'mark', x, y, r: radius, t, max: t });
      g.delayed.push({ t, fn: () => { E().explode(x, y, radius, power(p, mul), p, '#ffb43d'); E().fx('shake', 0, 0, '', 3); if (a.evo) g.zones.push({ kind: 'fire', x, y, r: 45, t: 2.5, tick: 0, dmg: power(p, .5), owner: p }); } });
    }
    E().snd('warn');
  },
  overclock(p, a) {
    p.ocT = a.lv >= 3 ? 6 : 4; p.ocPow = a.lv >= 2 ? .7 : .5;
    E().fx('ring', p.x, p.y, '#ff4fd8', 110); E().fx('text', p.x, p.y - 50, '#ff9ae8', 2, a.evo ? 'TIME OVERDRIVE' : 'OVERCLOCK'); E().snd('level');
  },
  well(p, a) {
    const g = G(), x = U.clamp(p.x + Math.cos(p.aim) * 240, 110, g.W - 110), y = U.clamp(p.y + Math.sin(p.aim) * 240, 110, g.H - 110), t = a.lv >= 5 ? 4 : 2.5;
    g.zones.push({ kind: 'well', x, y, r: a.lv >= 3 ? 260 : 190, t, max: t, tick: 0, dmg: power(p, a.lv >= 2 ? .9 : .6), boom: a.evo ? power(p, 6) : 0, owner: p });
    E().fx('ring', x, y, '#b77bff', 90); E().snd('zap');
  }
};
// Use the ability in slot i. Returns true if it fired.
A.use = (p, i) => {
  const g = G(), a = p?.abil[i];
  if (!g || g.over || g.choices || p.down || !a || a.cd > 0 || !CAST[a.id]) return false;
  a.cd = A.maxCd(p, a); p.stats.used++; SB.save.bump('abilities');
  CAST[a.id](p, a); return true;
};

/* ---------- every simulation step ---------- */
A.update = (p, dt) => {
  if (p.down || !p.abil) return;
  const g = G();
  const haste = evo(p, 'overclock') && p.ocT > 0 ? 3 : 1;
  for (const a of p.abil) if (a.cd > 0) a.cd -= dt * (a.id === 'overclock' ? 1 : haste);
  if (p.ocT > 0) p.ocT -= dt;

  if (p.domeT > 0) {
    p.domeT -= dt; if (p.domeT <= 0) p.dome = 0;
    const a = A.get(p, 'aegis');
    if (p.domeT > 0 && a?.lv >= 5) g.bullets = g.bullets.filter(b => {
      if (U.dist2(p.x, p.y, b.x, b.y) > 62 * 62) return true;
      if (a.evo) bolt(p, b.x, b.y, Math.atan2(-b.vy, -b.vx), 1.4);
      return false;
    });
    if (p.domeT > 0 && a?.evo && (p.domeTick = (p.domeTick || 0) - dt) <= 0) { p.domeTick = .35; for (const e of inRange(p.x, p.y, 60)) hit(p, e, .8); }
  }

  const orb = lv(p, 'orb'), solar = evo(p, 'orb');
  if (orb) {
    p.orbA = (p.orbA + dt * (orb >= 3 ? 4.2 : 2.4)) % (TAU * 100);
    const mul = (orb >= 2 ? .95 : .6) * (orb >= 5 ? 1.5 : 1) * (solar ? 1.4 : 1), size = orb >= 5 ? 20 : 13;
    for (const o of A.orbs(p)) for (const e of g.enemies) if (alive(e) && !(e.orbCd > 0) && U.dist2(o.x, o.y, e.x, e.y) < (e.r + size) ** 2) {
      e.orbCd = .4; hit(p, e, mul);
      if (syn(p, 'orb', 'field')) { const next = inRange(e.x, e.y, 150).find(n => n !== e); if (next) zap(p, e.x, e.y, next, .6); }
    }
    if (solar && (p.sunCd = (p.sunCd || 0) - dt) <= 0) { const o = U.pick(A.orbs(p)), e = E().nearest(o.x, o.y, 420); if (e) { p.sunCd = .3; bolt(p, o.x, o.y, U.angle(o.x, o.y, e.x, e.y), .7); } }
  }

  const f = lv(p, 'field');
  if (f && (p.fieldCd = (p.fieldCd || 0) - dt) <= 0) {
    p.fieldCd = f >= 4 ? .8 : 1.15;
    const n = (f >= 5 ? 5 : f >= 3 ? 3 : 2), foes = inRange(p.x, p.y, evo(p, 'field') ? 270 : 175).sort(() => Math.random() - .5).slice(0, n);
    for (const e of foes) { zap(p, p.x, p.y, e, f >= 2 ? .85 : .6); if (evo(p, 'field')) stun(e, .45); }
    if (foes.length) E().snd('zap');
  }

  if (p.mods.turret && syn(p, 'turret', 'field') && (p.tzapCd = (p.tzapCd || 0) - dt) <= 0) {
    p.tzapCd = .9;
    for (const t of g.turrets) if (t.owner === p) { const e = E().nearest(t.x, t.y, 200); if (e) zap(p, t.x, t.y, e, .8); }
  }
  if (lv(p, 'nanite') >= 3) p.shieldWait = Math.min(p.shieldWait, evo(p, 'nanite') ? 0 : 4);
  if (lv(p, 'nanite') >= 5) p.hp = Math.min(p.maxHp, p.hp + 2 * dt);
};

A.orbs = p => {
  const l = lv(p, 'orb'); if (!l) return [];
  const n = evo(p, 'orb') ? 3 : l >= 4 ? 2 : 1, d = evo(p, 'orb') ? 105 : 74;
  return Array.from({ length: n }, (_, i) => ({ x: p.x + Math.cos(p.orbA + i * TAU / n) * d, y: p.y + Math.sin(p.orbA + i * TAU / n) * d }));
};
A.droneCount = p => { const l = lv(p, 'drone'); return (l ? (l >= 5 ? 3 : l >= 3 ? 2 : 1) : 0) + (evo(p, 'drone') ? 2 : 0); };
A.droneStats = p => {
  const l = lv(p, 'drone');
  return { dmg: (l >= 2 ? 1.35 : 1) * (l ? p.abilPow : 1), cd: (l >= 4 ? .55 : .75) * (p.ocT > 0 && syn(p, 'drone', 'overclock') ? .5 : 1), pierce: evo(p, 'drone') ? 2 : 0 };
};
A.bladeStats = p => ({
  dmg: .9 * (lv(p, 'saw') >= 3 ? 1.4 : 1) * (evo(p, 'saw') ? 2 : 1) * p.abilPow,
  spin: syn(p, 'saw', 'well') && G().zones.some(z => z.kind === 'well' && z.owner === p) ? 2 : 1,
  radius: evo(p, 'saw') ? 92 + Math.sin(G().time * 3) * 45 : 82
});
A.turretStats = p => {
  const l = lv(p, 'turret'), fort = evo(p, 'turret');
  return { every: l >= 3 ? 10 : 14, life: fort ? (l >= 3 ? 11 : 15) : l >= 5 ? 12 : 8, rate: .42 - (l >= 4 ? .14 : l >= 2 ? .07 : 0), shots: fort ? 3 : 1, dmg: p.abilPow };
};

// The dome soaks damage before anything else.
A.absorb = (p, dmg) => {
  if (p.domeT <= 0 || p.dome <= 0) return dmg;
  const a = Math.min(p.dome, dmg); p.dome -= a; if (p.dome <= 0) p.domeT = 0;
  E().fx('spark', p.x, p.y, '#6fffc8', 10); return dmg - a;
};
A.onHit = p => {
  if (((p.domeT > 0 && syn(p, 'aegis', 'field')) || syn(p, 'nanite', 'field')) && !(p.burstAt > G().time)) { p.burstAt = G().time + 1.5; A.electricBurst(p); }
};
A.onDash = p => {
  if (!syn(p, 'core', 'dash')) return;
  const x = p.x, y = p.y; G().delayed.push({ t: .1, fn: () => E().explode(x, y, 110, power(p, 2), p, '#ff7a2d') });
};
A.onKill = (e, p) => {
  const l = lv(p, 'core'); if (!l) return;
  const meltdown = evo(p, 'core');
  if (!meltdown && Math.random() > [.2, .2, .32, .32, .45][l - 1]) return;
  const g = G(), radius = l >= 2 ? 105 : 80;
  if (g.delayed.length > 40) return; // long chain reactions resolve a few at a time
  g.delayed.push({ t: .14, fn: () => { E().explode(e.x, e.y, radius, power(p, l >= 4 ? 1.8 : 1.2), p, '#ff7a2d'); if (meltdown) g.zones.push({ kind: 'fire', x: e.x, y: e.y, r: 34, t: 1.2, tick: 0, dmg: power(p, .35), owner: p }); } });
};

/* ---------- gravity wells and strike markers ---------- */
A.updateZone = (z, dt) => {
  z.t -= dt;
  if (z.kind !== 'well') return;
  const g = G();
  z.tick -= dt; const bite = z.tick <= 0; if (bite) z.tick = .35;
  for (const e of g.enemies) {
    if (!alive(e)) continue;
    const d2 = U.dist2(z.x, z.y, e.x, e.y); if (d2 > z.r * z.r) continue;
    if (!e.boss) { const a = U.angle(e.x, e.y, z.x, z.y), pull = Math.min(Math.sqrt(d2), 260 * dt * (e.elite ? .5 : 1)); e.x += Math.cos(a) * pull; e.y += Math.sin(a) * pull; }
    if (bite && d2 < (z.r * .55) ** 2) E().hurtEnemy(e, z.dmg, z.owner, 0, 0, false, true);
  }
  if (z.t <= 0 && z.boom) { E().explode(z.x, z.y, 220, z.boom, z.owner, '#d08bff'); E().fx('ring', z.x, z.y, '#ffffff', 280); E().fx('shake', 0, 0, '', 10); }
};

/* ---------- what each choice or card says ---------- */
// Choice ids: stat:<upgrade> new:<ability> up:<ability> evo:<ability> boss:<reward> weapon:<id> heal
A.describe = (p, opt) => {
  const [kind, id] = opt.split(':');
  if (kind === 'stat') { const u = D.upgradeById[id]; return { kind, id, icon: id, title: u.name, text: u.desc, tag: D.rarity[u.rarity].name, color: D.rarity[u.rarity].color, foot: `${u.cat} · ${p.upgrades[id] || 0}/${u.max} owned` }; }
  if (kind === 'new' || kind === 'up' || kind === 'evo') {
    const d = D.abilities[id], a = A.get(p, id);
    const pairs = D.synergies.filter(s => (s.a === id && A.has(p, s.b)) || (s.b === id && A.has(p, s.a)));
    const base = { kind, id, icon: id, color: d.color, synergy: pairs.map(s => s.name), foot: d.type === 'active' ? 'Active ability' : 'Passive ability' };
    if (kind === 'new') return { ...base, title: d.name, text: d.desc + ' ' + d.levels[0], tag: p.abil.length >= p.slots ? 'Replace an ability' : 'New ability' };
    if (kind === 'up') return { ...base, title: d.name, text: d.levels[a?.lv || 0], tag: `Level ${a?.lv || 1} to ${(a?.lv || 1) + 1}` };
    return { ...base, title: d.evo[0], text: d.evo[1], tag: 'Evolution', color: '#ffd23d', foot: 'Evolves ' + d.name };
  }
  if (kind === 'weapon') { const w = D.weapons[id]; return { kind, id, icon: w.icon, title: w.name, text: w.desc, tag: 'Weapon blueprint', color: w.color, foot: p.weapon ? 'Replaces ' + D.weapons[p.weapon].name : 'Replaces your blaster' }; }
  if (kind === 'boss') { const r = D.rewards[id]; return { kind, id, icon: r.icon, title: r.name, text: r.desc, tag: 'Boss salvage', color: r.color, foot: 'Uses no ability slot' }; }
  return { kind: 'heal', id: '_heal', icon: '_heal', title: 'Field Repair', text: 'Restore all health.', tag: 'Repair', color: '#7dff9a', foot: '' };
};

const weighted = (list, n) => {
  const out = [], pool = list.slice();
  while (out.length < n && pool.length) {
    let roll = Math.random() * pool.reduce((a, x) => a + x[1], 0), i = 0;
    for (; i < pool.length - 1; i++) if ((roll -= pool[i][1]) <= 0) break;
    out.push(pool.splice(i, 1)[0][0]);
  }
  return out;
};
A.rollLevel = (p, level) => {
  const stats = D.upgrades.filter(u => (p.upgrades[u.id] || 0) < u.max).map(u => ['stat:' + u.id, D.rarity[u.rarity].w * (u.rarity === 'common' ? 1 : 1 + level * .03) / 6]);
  const ups = p.abil.filter(a => a.lv < A.MAX).map(a => ['up:' + a.id, 9]);
  const full = p.abil.length >= p.slots;
  const fresh = Object.keys(D.abilities).filter(id => !A.get(p, id)).map(id => ['new:' + id, full ? .5 : 5]);
  const out = p.abil.filter(a => A.canEvolve(p, a)).map(a => 'evo:' + a.id).slice(0, 2); // evolutions are always offered
  if (!full && out.length < 2) out.push(...weighted(fresh, 1));
  if (out.length < 3) out.push(...weighted(stats, 1));
  if (out.length < 3) out.push(...weighted([...ups, ...stats, ...fresh].filter(x => !out.includes(x[0])), 3 - out.length));
  return out.length ? out : ['heal'];
};
A.rollBoss = p => {
  const core = weighted(Object.keys(D.rewards).map(id => ['boss:' + id, 1]), 2);
  const guns = weighted(Object.keys(D.weapons).filter(id => id !== p.weapon).map(id => ['weapon:' + id, 1]), 1);
  return [...core, ...guns];
};
// Apply a chosen option. slot is only used when a new ability replaces one.
A.apply = (p, opt, slot) => {
  const [kind, id] = opt.split(':');
  if (kind === 'stat') { p.upgrades[id] = (p.upgrades[id] || 0) + 1; D.upgradeById[id].apply(p); return true; }
  if (kind === 'new') { if (p.abil.length < p.slots) return A.add(p, id); return A.replace(p, slot, id); }
  if (kind === 'up') return A.levelUp(p, id);
  if (kind === 'evo') return A.evolve(p, id);
  if (kind === 'boss') { p.rewards.push(id); D.rewards[id].apply(p); return true; }
  if (kind === 'weapon') { p.weapon = id; return true; }
  p.hp = p.maxHp; return true;
};

/* ---------- drawing ---------- */
A.drawUnder = (c, p, t) => {
  if (lv(p, 'field')) {
    const r = evo(p, 'field') ? 270 : 175, col = evo(p, 'field') ? '#c9a8ff' : '#9fe8ff';
    c.strokeStyle = col + '30'; c.lineWidth = 1.5; c.setLineDash([3, 14]); c.lineDashOffset = -t * 40; c.beginPath(); c.arc(p.x, p.y, r, 0, TAU); c.stroke(); c.setLineDash([]); c.lineDashOffset = 0;
  }
  if (p.ocT > 0) { SB.art.glow(c, p.x, p.y, 70, '#ff4fd8', .5); c.strokeStyle = '#ff9ae8aa'; c.lineWidth = 2; for (let i = 0; i < 4; i++) { const a = t * 9 + i * TAU / 4; c.beginPath(); c.arc(p.x, p.y, p.r + 12, a, a + .6); c.stroke(); } }
};
A.drawOver = (c, p, t) => {
  const solar = evo(p, 'orb'), size = lv(p, 'orb') >= 5 ? 16 : 10, col = solar ? '#ffd23d' : '#3ff0ff';
  for (const o of A.orbs(p)) {
    SB.art.glow(c, o.x, o.y, size * 3.4, col, .85);
    c.fillStyle = col; c.beginPath(); c.arc(o.x, o.y, size, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(o.x, o.y, size * .5, 0, TAU); c.fill();
    if (solar) { c.strokeStyle = '#ffe9a0'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { const a = t * 3 + i * TAU / 6; c.beginPath(); c.moveTo(o.x + Math.cos(a) * size, o.y + Math.sin(a) * size); c.lineTo(o.x + Math.cos(a) * size * 1.7, o.y + Math.sin(a) * size * 1.7); c.stroke(); } }
  }
  if (p.domeT > 0) {
    const col2 = evo(p, 'aegis') ? '#ffd23d' : '#6fffc8';
    c.save(); c.translate(p.x, p.y - 4); SB.art.glow(c, 0, 0, 78, col2, .35);
    c.strokeStyle = col2; c.lineWidth = 2.5; c.globalAlpha = p.domeT < 1 ? .4 + Math.sin(t * 30) * .3 : .85;
    c.beginPath(); for (let i = 0; i <= 6; i++) { const a = t * .8 + i * TAU / 6; c.lineTo(Math.cos(a) * 52, Math.sin(a) * 52); } c.stroke();
    c.globalAlpha *= .18; c.fillStyle = col2; c.fill(); c.restore();
  }
};
A.drawZone = (c, z, t) => {
  if (z.kind === 'mark') {
    const k = U.clamp(z.t / z.max, 0, 1);
    c.strokeStyle = '#ffb43d'; c.lineWidth = 1.5; c.beginPath(); c.arc(z.x, z.y, z.r * (.3 + k * .7), 0, TAU); c.moveTo(z.x - 12, z.y); c.lineTo(z.x + 12, z.y); c.moveTo(z.x, z.y - 12); c.lineTo(z.x, z.y + 12); c.stroke();
    SB.art.glow(c, z.x, z.y - k * 260, 14, '#ffd23d', .9);
  } else if (z.kind === 'well') {
    SB.art.glow(c, z.x, z.y, z.r * .8, '#7a3dff', .55);
    c.lineWidth = 2; for (let i = 0; i < 5; i++) { const k = (i / 5 + 1 - (t * .8 % 1)) % 1; c.strokeStyle = `rgba(190,140,255,${1 - k})`; c.beginPath(); c.arc(z.x, z.y, z.r * k, t * 4 + i, t * 4 + i + 4.2); c.stroke(); }
    c.fillStyle = '#0a0414'; c.beginPath(); c.arc(z.x, z.y, z.boom ? 24 : 17, 0, TAU); c.fill(); c.strokeStyle = '#e0c4ff'; c.stroke();
  }
};
})();
