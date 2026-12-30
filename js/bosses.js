'use strict';
// Boss fights: three phases, telegraphed attacks, stagger, transformations and defeat sequences.
// A boss is always in one state: enter > awaken > move > wind > act > recover, plus stagger, shift and dying.
(() => {
const U = SB.util, D = SB.data, TAU = U.TAU;
const B = SB.boss = {};
const G = () => SB.game.state, E = () => SB.ent;

B.THRESHOLD = [.65, .25]; // health fraction that starts phase 2 and phase 3
B.TIME = { enter: 1.7, awaken: 1.4, shift: 2.6, stagger: 2.4, dying: 4.6 };
B.info = {
  titan: {
    phases: ['DEMOLITION MODE', 'ARMOR PURGE', 'FURNACE BREACH'], colors: ['#ff8a3d', '#ff5a2a', '#ff2e3f'],
    down: 'SCRAP TITAN DESTROYED', downSub: 'The furnace goes cold',
    seq: [['slam', 'missiles', 'charge'], ['quake', 'scrapfall', 'charge', 'slam', 'summon', 'missiles'], ['meltdown', 'cutter', 'charge', 'scrapfall', 'quake', 'missiles', 'summon', 'slam']]
  },
  warden: {
    phases: ['GUARDIAN PROTOCOL', 'SHELL FRACTURE', 'CORE UNBOUND'], colors: ['#4fd8ff', '#a77bff', '#ff4fc3'],
    down: 'CORE WARDEN SHUT DOWN', downSub: 'The reactor falls silent',
    seq: [['volley', 'ring', 'mortar'], ['sweep', 'pulse', 'volley', 'drones', 'mortar', 'ring'], ['nova', 'cross', 'spiral', 'sweep', 'mortar', 'pulse', 'drones', 'volley']]
  }
};
const QUIET = { enter: 1, awaken: 1, shift: 1, dying: 1 };
B.quiet = e => !!QUIET[e.state];
B.exposed = e => e.state === 'recover' || e.state === 'stagger';
B.color = e => B.info[e.type].colors[(e.phase || 1) - 1];

/* ---------- attack tools ---------- */
const dmg = e => D.bosses[e.type].dmg * e.dmgMult;
const alive = () => G().players.filter(p => !p.down);
const target = e => U.pick(alive()) || G().players[0];
const inside = (x, y) => [U.clamp(x, 110, G().W - 110), U.clamp(y, 110, G().H - 110)];
const zone = (e, z) => { z.boss = e.id; G().zones.push(z); return z; };
const danger = (e, x, y, r, delay, damage, color, extra) => zone(e, Object.assign({ kind: 'warn', x, y, r, t: delay, max: delay, dmg: damage, color }, extra));
const shock = (e, max, speed, damage, color) => zone(e, { kind: 'wave', x: e.x, y: e.y, r: e.r * .8, max, speed, dmg: damage, color, hit: [] });
const later = (e, t, fn) => G().delayed.push({ t, boss: e.id, fn: () => { if (!e.dead && !B.quiet(e)) fn(); } });
const bullet = (x, y, a, speed, damage, color, r = 7) => { const g = G(); if (g.bullets.length < 260) g.bullets.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r, dmg: damage, color, life: 5 }); };
const ringShot = (e, n, speed, damage, color, off = 0, gap = null) => { for (let i = 0; i < n; i++) { const a = off + i / n * TAU; if (gap === null || Math.abs(U.angDiff(a, gap)) > .42) bullet(e.x, e.y, a, speed, damage, color); } };
const beam = (e, a, spin, warn, fire, w, len, damage, color) => zone(e, { kind: 'beam', x: e.x, y: e.y, a, spin, from: e.r * .7, len, w, t: warn + fire, fire, warn, dmg: damage, color });
const snd = n => E().snd(n), shake = n => E().fx('shake', 0, 0, '', n);
const summon = (e, types, max) => {
  const g = G(), adds = g.enemies.filter(o => !o.boss && !o.dead).length;
  types.slice(0, Math.max(0, max - adds)).forEach((type, i) => {
    const a = i / types.length * TAU + Math.random(), [x, y] = inside(e.x + Math.cos(a) * 170, e.y + Math.sin(a) * 170);
    E().fx('ring', x, y, B.color(e), 60); SB.enemies.spawn(type, x, y, g.hpMult * .8, g.dmgMult);
  });
  snd('wave');
};

/* ---------- attacks ----------
   wind = warning time, act = time the attack is live, recover = opening where the boss takes extra damage.
   range is the distance to the target at which the boss will choose it. */
const ATK = B.attacks = {
  /* Scrap Titan: heavy, physical, industrial. */
  slam: { wind: .8, act: .3, recover: .9, cd: 3, range: [0, 240],
    start(e) { danger(e, e.x + Math.cos(e.ang) * 95, e.y + Math.sin(e.ang) * 95, 135, .8, dmg(e), '#ff8a3d'); },
    fire(e) { e.lunge = .35; shake(11); snd('slam'); if (e.phase > 1) shock(e, 300, 400, dmg(e) * .6, B.color(e)); } },
  missiles: { wind: .55, act: 1.1, recover: .8, cd: 5.5, range: [150, 2000], tick: .15,
    fire(e) { e.left = 1 + e.phase * 2; e.tk = 0; },
    step(e) {
      if (e.left <= 0) return;
      const p = target(e), first = e.left === 1 + e.phase * 2; e.left--;
      // the first shot leads the target, the rest box them in
      const [x, y] = inside(p.x + (first ? p.vx * .7 : U.rand(-170, 170)), p.y + (first ? p.vy * .7 : U.rand(-170, 170)));
      danger(e, x, y, 72, 1.15, dmg(e) * .8, '#ffb43d', { missile: [Math.round(e.x), Math.round(e.y - e.r)] }); snd('missile');
    } },
  charge: { wind: .95, act: .8, recover: 1.25, cd: 6, range: [200, 2000],
    start(e, again) {
      if (!again) e.chain = e.phase;
      zone(e, { kind: 'lane', x: e.x, y: e.y, a: e.ang, len: 700, w: 130, t: e.dur, max: e.dur }); snd('rev');
    },
    fire(e) { e.rushing = true; e.tk = 0; },
    tick: .09,
    step(e) { if (e.rushing && e.phase === 3) zone(e, { kind: 'burn', x: e.x, y: e.y, r: 44, t: 2.6, max: 2.6, dmg: dmg(e) * .35, color: '#ff5a2a' }); },
    run(e, dt) {
      if (!e.rushing) return;
      const g = G(), x = e.x + Math.cos(e.ang) * 860 * dt, y = e.y + Math.sin(e.ang) * 860 * dt;
      E().fx('spark', e.x, e.y + 30, '#ffa13d', 2);
      if (x < 140 || y < 140 || x > g.W - 140 || y > g.H - 140) { e.t = e.dur; return; }
      e.x = x; e.y = y;
    },
    end(e) {
      e.rushing = false; shake(9); snd('slam');
      if (e.phase > 1) shock(e, 300, 420, dmg(e) * .6, B.color(e));
      // later phases chain charges before stopping to cool down
      if (--e.chain > 0) { const p = target(e); e.ang = e.face = U.angle(e.x, e.y, p.x, p.y); enter(e, 'wind', .55); ATK.charge.start(e, true); return true; }
    } },
  quake: { wind: 1.05, act: 1.1, recover: 1.3, cd: 8, range: [0, 650],
    start(e) { danger(e, e.x, e.y, 150, 1.05, dmg(e), '#ffc23d'); snd('rise'); },
    fire(e) {
      e.lunge = .5; shake(14); snd('slam'); shock(e, 640, 370, dmg(e) * .8, '#ffa13d');
      for (let i = 1; i < e.phase; i++) later(e, i * .5, () => { shock(e, 640, 370, dmg(e) * .8, '#ff6a3d'); shake(7); snd('slam'); });
    } },
  scrapfall: { wind: .8, act: 2.2, recover: 1, cd: 9, range: [0, 2000], tick: .18,
    start() { snd('rise'); },
    fire(e) { e.left = e.phase === 3 ? 14 : 10; e.tk = 0; shake(6); },
    step(e) {
      if (e.left <= 0) return;
      const p = target(e), near = e.left-- % 3 === 0;
      const [x, y] = inside(p.x + (near ? U.rand(-30, 30) : U.rand(-300, 300)), p.y + (near ? U.rand(-30, 30) : U.rand(-260, 260)));
      danger(e, x, y, 68, 1.2, dmg(e) * .75, '#ffd23d', { fall: 1 });
    } },
  summon: { wind: 1, act: .3, recover: .8, cd: 15, range: [0, 2000],
    start() { snd('rise'); },
    fire(e) { summon(e, e.type === 'titan' && e.phase === 3 ? ['scrapper', 'bomber', 'scrapper'] : ['scrapper', 'scrapper', 'scrapper'], 5); } },
  cutter: { wind: 1.05, act: 2.6, recover: 1.5, cd: 10, range: [0, 800],
    start(e) { const dir = Math.random() < .5 ? 1 : -1; e.spinDir = dir; beam(e, e.ang - dir * 1.05, dir * .68, 1.05, 2.6, 34, 760, dmg(e) * .8, '#ff5a2a'); snd('rise'); },
    fire() { snd('laser'); shake(6); },
    run(e, dt) { e.face += e.spinDir * .68 * dt; } },
  meltdown: { wind: 2.1, act: .9, recover: 2.5, cd: 20, range: [0, 2000],
    start(e) { danger(e, e.x, e.y, 330, 2.1, dmg(e) * 1.7, '#ff2e3f', { big: 1 }); snd('charge'); },
    fire(e) { shake(18); snd('nova'); shock(e, 720, 340, dmg(e), '#ff5a2a'); ringShot(e, 20, 220, dmg(e) * .55, '#ffb43d'); later(e, .55, () => shock(e, 720, 340, dmg(e) * .8, '#ff2e3f')); } },

  /* Core Warden: floating, precise, energy. */
  volley: { wind: .55, act: 1.3, recover: .7, cd: 3, range: [0, 2000], tick: .36,
    fire(e) { e.tk = 0; },
    step(e) { const p = target(e), a = U.angle(e.x, e.y, p.x, p.y), n = e.phase; for (let i = -n; i <= n; i++) bullet(e.x, e.y, a + i * .18, 385, dmg(e) * .75, '#6fe6ff'); snd('pew'); } },
  ring: { wind: .65, act: 1.25, recover: .85, cd: 4, range: [0, 2000], tick: .42,
    fire(e) { e.tk = 0; const p = target(e); e.gap = U.angle(e.x, e.y, p.x, p.y) + U.rand(-.9, .9); },
    // each ring leaves one opening, and the opening walks round
    step(e) { e.gap += .28; ringShot(e, 20 + e.phase * 2, 200 + e.phase * 18, dmg(e) * .7, B.color(e), e.gap * .5, e.gap); snd('pew'); } },
  mortar: { wind: .5, act: .3, recover: 1.1, cd: 5, range: [0, 2000],
    fire(e) {
      for (let i = 0; i < 3 + e.phase * 2; i++) {
        const p = target(e), [x, y] = inside(p.x + (i ? U.rand(-230, 230) : 0), p.y + (i ? U.rand(-230, 230) : 0));
        danger(e, x, y, 80, 1.05 + i * .14, dmg(e) * 1.3, '#4fd8ff', { strike: 1 });
      }
      snd('rise');
    } },
  sweep: { wind: 1.15, act: 3, recover: 1.5, cd: 9, range: [0, 900],
    start(e) { const p = target(e), a = U.angle(e.x, e.y, p.x, p.y), dir = Math.random() < .5 ? 1 : -1; for (const k of [-1, 1]) beam(e, a + k * Math.PI / 2, dir * .55, 1.15, 3, 30, 800, dmg(e), B.color(e)); snd('charge'); },
    fire() { snd('laser'); shake(5); } },
  pulse: { wind: .95, act: .3, recover: 1.05, cd: 6, range: [0, 420],
    start(e) { danger(e, e.x, e.y, 190, .95, dmg(e) * 1.4, '#ff5ad1'); },
    fire(e) { shock(e, 700, 330, dmg(e), '#ff5ad1'); shake(9); snd('nova'); } },
  drones: { wind: .9, act: .3, recover: .7, cd: 14, range: [0, 2000],
    start() { snd('rise'); },
    fire(e) { summon(e, e.phase === 3 ? ['drone', 'drone', 'drone'] : ['drone', 'drone'], 4); } },
  cross: { wind: 1.25, act: 3.4, recover: 1.7, cd: 14, range: [0, 900],
    start(e) { const p = target(e), a = U.angle(e.x, e.y, p.x, p.y), dir = Math.random() < .5 ? 1 : -1; for (let i = 0; i < 4; i++) beam(e, a + Math.PI / 4 + i * TAU / 4, dir * .46, 1.25, 3.4, 28, 800, dmg(e), '#ff4fc3'); snd('charge'); },
    fire() { snd('laser'); shake(7); } },
  spiral: { wind: .7, act: 2.8, recover: 1.3, cd: 9, range: [0, 2000], tick: .1,
    fire(e) { e.tk = 0; e.spin = Math.random() * TAU; },
    step(e) { e.spin += .23; for (let i = 0; i < 4; i++) bullet(e.x, e.y, e.spin + i * TAU / 4, 225, dmg(e) * .65, '#ff9ae0'); } },
  nova: { wind: 2.1, act: .9, recover: 2.7, cd: 20, range: [0, 2000],
    start(e) { danger(e, e.x, e.y, 340, 2.1, dmg(e) * 1.9, '#ff4fc3', { big: 1 }); snd('charge'); },
    fire(e) { shake(18); snd('nova'); ringShot(e, 30, 250, dmg(e) * .65, '#ff9ae0'); later(e, .35, () => ringShot(e, 30, 190, dmg(e) * .65, '#b98bff', .1)); } }
};

// shared with boss files added by game modes
B.tools = { dmg, target, inside, zone, danger, shock, later, bullet, ringShot, beam, snd, shake, summon };

/* ---------- state machine ---------- */
function enter(e, state, dur) { e.state = state; e.t = 0; e.dur = dur; e.rushing = false; }
// Remove every warning, beam and queued hit that belongs to this boss.
function cancel(e) {
  const g = G();
  g.zones = g.zones.filter(z => z.boss !== e.id || z.kind === 'burn');
  g.delayed = g.delayed.filter(d => d.boss !== e.id);
  e.rushing = false;
}

B.init = e => {
  e.spawn = 0; e.phase = 1; e.seq = 0; e.cds = {}; e.atk = ''; e.poise = 0; e.staggerCd = 5; e.gcd = 1; e.lunge = 0; e.hurtT = 0;
  e.ang = e.face = Math.PI / 2;
  enter(e, 'enter', B.TIME.enter);
  snd('rise');
};

// How much of a hit counts. Damage never carries past a phase threshold, and health is never restored.
B.damage = (e, amount) => {
  if (B.quiet(e) || e.hp <= 0) return 0;
  if (B.exposed(e)) amount *= 1.35;
  const floor = e.phase < 3 ? e.maxHp * B.THRESHOLD[e.phase - 1] : 0;
  return Math.min(amount, Math.max(0, e.hp - floor));
};
B.hit = (e, dealt, p) => {
  e.hurtT = .16; e.killer = p;
  if (e.phase < 3 && e.hp <= e.maxHp * B.THRESHOLD[e.phase - 1] + .001) return shift(e);
  if (e.hp <= .001) return die(e);
  if (e.state === 'stagger') return;
  e.poise = Math.min(1, e.poise + dealt / (e.maxHp * .17));
  if (e.poise >= 1 && e.staggerCd <= 0 && !e.rushing && (e.state !== 'act')) {
    cancel(e); enter(e, 'stagger', B.TIME.stagger); e.poise = 0; e.staggerCd = 13;
    E().fx('text', e.x, e.y - e.r - 30, '#ffe14d', 2, 'STAGGERED'); E().fx('ring', e.x, e.y, '#ffe14d', 150); shake(8); snd('break');
  }
};

function shift(e) {
  cancel(e);
  const g = G(); g.bullets = []; e.phase++; e.seq = 0; e.poise = 0; e.atk = ''; e.burst = false; e.cds = {};
  enter(e, 'shift', B.TIME.shift);
  g.banner = { title: B.info[e.type].phases[e.phase - 1], sub: `${D.bosses[e.type].name} · phase ${e.phase}`, t: 2.4 };
  shake(10); snd('phase');
}

function die(e) {
  cancel(e);
  const g = G(); e.hp = 0; e.poise = 0; e.tk = 0;
  enter(e, 'dying', B.TIME.dying);
  g.bullets = []; g.zones = g.zones.filter(z => z.kind === 'fire'); g.queue = [];
  for (const o of g.enemies) if (!o.dead && o !== e) { o.dead = true; E().fx('spark', o.x, o.y, '#ffa13d', 10); }
  shake(14); snd('core');
}

function finish(e) {
  const g = G(), info = B.info[e.type], x = Math.round(e.x), y = Math.round(e.y), col = B.color(e);
  SB.enemies.kill(e, e.killer);
  for (let i = 0; i < 4; i++) later({ id: -1, dead: false, state: 'x' }, i * .12, () => E().fx('ring', x, y, i % 2 ? '#ffffff' : col, 200 + i * 110));
  E().fx('spark', x, y, col, 70); E().fx('spark', x, y, '#ffffff', 40); shake(18); snd('nova');
  g.zones.push({ kind: 'wreck', x, y, r: e.r, t: 40, max: 40, boss: 0, style: e.type });
  g.banner = { title: info.down, sub: info.downSub, t: 2.6 };
  g.lootDelay = 2.6;
  later({ id: -1, dead: false, state: 'x' }, .5, () => snd('victory'));
}

function choose(e, d) {
  const list = B.info[e.type].seq[e.phase - 1];
  for (let i = 0; i < list.length; i++) {
    const id = list[(e.seq + i) % list.length], a = ATK[id];
    if ((e.cds[id] || 0) > 0 || d < a.range[0] || d > a.range[1]) continue;
    e.seq += i + 1; return id;
  }
  return null;
}

const step = (e, a, speed, dt) => { e.x += Math.cos(a) * speed * dt; e.y += Math.sin(a) * speed * dt; };
const turn = (e, a, rate, dt) => { e.face += U.angDiff(a, e.face) * Math.min(1, rate * dt); };

B.update = (e, p, dt) => {
  const g = G(), d = Math.sqrt(U.dist2(e.x, e.y, p.x, p.y)), a = U.angle(e.x, e.y, p.x, p.y);
  e.t += dt; e.staggerCd -= dt; if (e.lunge > 0) e.lunge -= dt; if (e.hurtT > 0) e.hurtT -= dt;
  for (const k in e.cds) e.cds[k] -= dt;
  if (e.state !== 'stagger') e.poise = Math.max(0, e.poise - dt * .025);
  const atk = ATK[e.atk];
  switch (e.state) {
    case 'enter':
      if (e.t >= e.dur) { enter(e, 'awaken', B.TIME.awaken); shake(14); snd('slam'); E().fx('ring', e.x, e.y, B.color(e), 260); E().fx('spark', e.x, e.y, B.color(e), 30); }
      break;
    case 'awaken':
      turn(e, a, 3, dt);
      if (e.t >= e.dur) { enter(e, 'move', 0); e.gcd = .7; shake(8); snd('boss'); }
      break;
    case 'move': {
      turn(e, a, 6, dt);
      const quick = 1 + (e.phase - 1) * .2;
      if (e.type === 'titan' || B.info[e.type].chase) { if (d > 120) step(e, a, e.speed * quick, dt); }
      else { if (d > 360) step(e, a, e.speed * quick, dt); else if (d < 240) step(e, a + Math.PI, e.speed * .8, dt); else step(e, a + Math.PI / 2 * (e.seq % 2 ? 1 : -1), e.speed * .7 * quick, dt); }
      if ((e.gcd -= dt) <= 0) {
        const id = choose(e, d);
        if (id) { e.atk = id; e.ang = e.face = a; enter(e, 'wind', ATK[id].wind); snd('warn'); ATK[id].start?.(e); }
      }
      break;
    }
    case 'wind':
      if (e.t >= e.dur) { enter(e, 'act', atk.act); atk.fire?.(e); }
      break;
    case 'act':
      atk.run?.(e, dt);
      if (atk.tick && (e.tk -= dt) <= 0) { e.tk = atk.tick; atk.step?.(e); }
      if (e.t >= e.dur) { if (atk.end?.(e)) break; enter(e, 'recover', atk.recover * (e.phase === 3 ? .85 : 1)); e.cds[e.atk] = atk.cd; }
      break;
    case 'recover':
    case 'stagger':
      if (e.t >= e.dur) { enter(e, 'move', 0); e.gcd = [1.2, .9, .65][e.phase - 1]; e.atk = ''; }
      break;
    case 'shift':
      if (!e.burst && e.t >= 1.5) {
        e.burst = true; shake(18); snd('nova');
        E().fx('ring', e.x, e.y, '#ffffff', 340); E().fx('ring', e.x, e.y, B.color(e), 270); E().fx('spark', e.x, e.y, B.color(e), 60); E().fx('spark', e.x, e.y, '#8d9bb0', 30);
        // the transformation blows nearby robots back, without hurting them
        for (const q of g.players) if (U.dist2(e.x, e.y, q.x, q.y) < 280 ** 2) { const k = U.angle(e.x, e.y, q.x, q.y); q.vx += Math.cos(k) * 900; q.vy += Math.sin(k) * 900; q.inv = Math.max(q.inv, .6); }
      }
      if (e.t >= e.dur) { enter(e, 'move', 0); e.gcd = .35; }
      break;
    case 'dying':
      for (const q of g.players) q.inv = Math.max(q.inv, .3);
      if ((e.tk -= dt) <= 0 && e.t < e.dur - .7) {
        const k = e.t / e.dur; e.tk = .42 - k * .3;
        const x = e.x + U.rand(-e.r, e.r), y = e.y + U.rand(-e.r, e.r);
        E().fx('ring', x, y, U.pick([B.color(e), '#ffd23d', '#ffffff']), U.rand(40, 90)); E().fx('spark', x, y, B.color(e), 12); shake(3 + k * 6); snd(k > .6 ? 'boom' : 'break');
      }
      if (e.t >= e.dur) finish(e);
      break;
  }
  e.x = U.clamp(e.x, 100, g.W - 100); e.y = U.clamp(e.y, 100, g.H - 100);
  // body contact
  if (!B.quiet(e) && e.state !== 'stagger' && e.touch <= 0) for (const q of g.players) if (!q.down && U.dist2(e.x, e.y, q.x, q.y) < (e.r + q.r * .8) ** 2) {
    E().hurtPlayer(q, dmg(e) * (e.rushing ? 1.2 : .7), e.x, e.y); e.touch = .7;
  }
};

/* ---------- zones used by boss attacks ---------- */
B.updateZone = (z, dt) => {
  const g = G(); z.t -= dt;
  if (z.kind === 'beam') {
    const owner = g.enemies.find(e => e.id === z.boss);
    if (!owner) { z.t = 0; return; }
    z.x = owner.x; z.y = owner.y;
    if (z.t > z.fire) return; // still only a warning
    z.a += z.spin * dt;
    const cx = Math.cos(z.a), cy = Math.sin(z.a);
    for (const p of g.players) {
      const along = (p.x - z.x) * cx + (p.y - z.y) * cy, off = Math.abs((p.x - z.x) * cy - (p.y - z.y) * cx);
      if (along > z.from && along < z.len && off < z.w / 2 + p.r * .6) E().hurtPlayer(p, z.dmg);
    }
  } else if (z.kind === 'burn') {
    if (z.t < z.max - .35) for (const p of g.players) if (U.dist2(z.x, z.y, p.x, p.y) < (z.r + p.r * .3) ** 2) E().hurtPlayer(p, z.dmg);
  }
};

/* ---------- cinematic state, looks and ambience (runs for host and co-op guest) ---------- */
B.current = g => g.enemies.find(e => e.boss && !e.dead);
// 0..1: how strongly the camera should look at the boss.
B.focus = e => !e ? 0 : e.state === 'enter' || e.state === 'awaken' ? .75 : e.state === 'dying' ? .7 : e.state === 'shift' ? .5 : .35; // a slight lean during the fight keeps the boss clear of the top bar
B.cinematic = g => { const e = B.current(g); return !!e && (e.state === 'enter' || e.state === 'awaken' || e.state === 'dying'); };

const particle = (g, x, y, color, vx, vy, t, size) => { if (g.parts.length < 600 && SB.save.data.settings.particles) g.parts.push({ x, y, vx, vy, color, t, size }); };
B.visual = (g, dt) => {
  const e = B.current(g);
  SB.audio.music(e ? 'boss' + (e.phase || 1) : 'game');
  g.bars = U.clamp((g.bars || 0) + (e && (e.state === 'enter' || e.state === 'awaken' || e.state === 'dying') ? dt * 4 : -dt * 4), 0, 1);
  g.lookAt = U.lerp(g.lookAt || 0, B.focus(e), 1 - Math.pow(.02, dt));
  if (e) g.lastBoss = { x: e.x, y: e.y };
  if (!e) return;
  const v = e.vis || (e.vis = { open: 0, arms: 1, reach: 0, smoke: [] });
  if (g.net === 'guest') { e.t += dt; if (e.hurtT > 0) e.hurtT -= dt; }
  const k = Math.min(1, e.dur ? e.t / e.dur : 0), ease = (key, to, rate = 10) => v[key] += (to - v[key]) * (1 - Math.exp(-rate * dt));
  ease('open', B.exposed(e) || (e.state === 'shift' && k > .55) ? 1 : 0);
  ease('arms', e.state === 'enter' ? 0 : e.state === 'awaken' ? Math.min(1, k * 1.4) : e.state === 'stagger' ? .35 : 1, 8);
  ease('reach', e.state === 'wind' ? -1 : e.state === 'act' ? 1 : 0, e.state === 'act' ? 26 : 9);
  const col = B.color(e), r = e.r, hurt = e.hp < e.maxHp * .12 && e.state !== 'dying';
  // smoke from damage
  const smoky = e.state === 'dying' ? 26 : e.state === 'stagger' ? 9 : hurt ? 12 : e.type === 'titan' && e.phase > 1 ? e.phase * 3 : e.phase === 3 ? 4 : 0;
  if (Math.random() < smoky * dt && v.smoke.length < 40) v.smoke.push({ x: U.rand(-r, r) * .6, y: U.rand(-r, r) * .5, vx: U.rand(-14, 14), t: 1.2, s: U.rand(9, 17) });
  for (const s of v.smoke) { s.t -= dt; s.x += s.vx * dt; s.y -= 46 * dt; s.s += 16 * dt; }
  v.smoke = v.smoke.filter(s => s.t > 0);
  if ((hurt || e.state === 'stagger' || e.state === 'dying') && Math.random() < 22 * dt) particle(g, e.x + U.rand(-r, r), e.y + U.rand(-r, r), U.pick(['#ffe14d', '#ffffff', col]), U.rand(-160, 160), U.rand(-200, 60), U.rand(.15, .4), U.rand(2, 4));
  // energy drawn inward while charging
  if (((e.state === 'wind' && (e.atk === 'nova' || e.atk === 'meltdown')) || e.state === 'shift' && k < .57) && Math.random() < 70 * dt) {
    const a = U.rand(TAU), dist = U.rand(130, 220); particle(g, e.x + Math.cos(a) * dist, e.y + Math.sin(a) * dist, col, -Math.cos(a) * dist * 2.2, -Math.sin(a) * dist * 2.2, .4, U.rand(3, 5));
  }
  // each arena reacts to the fight
  if (e.phase > 1 && SB.save.data.settings.particles && Math.random() < dt * (e.phase - 1) * 9) {
    const x = g.cam.x + U.rand(-600, 600), y = g.cam.y + U.rand(-400, 400);
    if (g.arena === 'reactor') g.arcs.push({ x, y, x2: x + U.rand(-90, 90), y2: y + U.rand(-90, 90), color: col, t: .14 });
    else if (g.arena === 'factory') particle(g, x, y + 200, '#ff6a3d', U.rand(-20, 20), -U.rand(120, 300), U.rand(.6, 1), U.rand(2, 4));
    else particle(g, x, y - 250, '#ffb43d', U.rand(-40, 40), U.rand(250, 460), U.rand(.4, .8), U.rand(2, 4));
  }
};
})();
