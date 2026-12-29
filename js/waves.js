'use strict';
// Elite modifiers and wave encounters.
(() => {
const U = SB.util, D = SB.data, TAU = U.TAU;
const Wv = SB.waves = {};

D.affixes = {
  armored: { name: 'Armored', color: '#c9d6ea', text: 'takes half damage' },
  overcharged: { name: 'Overcharged', color: '#ffe14d', text: 'moves and attacks faster' },
  regen: { name: 'Regenerating', color: '#7dff9a', text: 'repairs itself when left alone' },
  commander: { name: 'Commander', color: '#ff4fd8', text: 'strengthens nearby machines' },
  volatile: { name: 'Explosive', color: '#ff5a3d', text: 'explodes when destroyed' }
};
Wv.AURA = 210;

Wv.makeElite = (e, affix = U.pick(Object.keys(D.affixes))) => {
  if (e.boss) return e;
  e.elite = true; e.affix = affix; e.r = Math.round(e.r * 1.25);
  e.hp = e.maxHp = e.maxHp * 2.2;
  if (affix === 'overcharged') e.speed *= 1.45;
  return e;
};

/* Encounter types. mix: which machines; budget: size compared with a normal wave. */
const TYPES = {
  normal: { name: '', budget: 1 },
  swarm: { name: 'SWARM', sub: 'Many small machines', budget: 1.15, mix: ['scrapper', 'drone'] },
  pincer: { name: 'PINCER', sub: 'They come from two sides', budget: 1, spawn: 'pincer' },
  bombers: { name: 'DEMOLITION SQUAD', sub: 'Watch the blast circles', budget: .95, mix: ['bomber', 'bomber', 'scrapper'] },
  siege: { name: 'SIEGE LINE', sub: 'Guns behind armour', budget: 1, mix: ['ranger', 'ranger', 'bruiser', 'scrapper'] },
  encircle: { name: 'ENCIRCLEMENT', sub: 'Break out of the ring', budget: .9, spawn: 'ring' },
  elite: { name: 'ELITE PATROL', sub: 'Fewer, far tougher', budget: .6, elites: 3 },
  guard: { name: 'HONOUR GUARD', sub: 'The boss is close', budget: .8, elites: 2, spawn: 'ring' },
  survival: { name: 'SURVIVAL', sub: 'Stay alive until the timer ends', budget: .4, time: 22 }
};
// Waves 5, 10, 15 and 20 are bosses. Anything not listed is a normal wave.
const PLAN = { 3: 'swarm', 4: 'guard', 6: 'pincer', 7: 'bombers', 8: 'survival', 9: 'elite', 11: 'siege', 12: 'encircle', 13: 'swarm', 14: 'guard', 16: 'survival', 17: 'bombers', 18: 'encircle', 19: 'guard' };
Wv.kind = w => PLAN[w] || 'normal';
Wv.TYPES = TYPES;

// Pick machines for the wave, favouring the encounter's mix where it has unlocked.
Wv.compose = (g, w, budget, pool) => {
  const type = TYPES[Wv.kind(w)];
  let mix = type.mix?.map(id => pool.find(x => x[0] === id)).filter(Boolean);
  if (!mix?.length) mix = pool;
  const q = [];
  budget *= type.budget;
  for (let guard = 0; budget > 0 && guard < 200; guard++) {
    const [t, def] = U.pick(mix);
    if (def.cost > budget + 1) { if (mix.every(x => x[1].cost > budget + 1)) break; continue; }
    q.push(t); budget -= def.cost;
  }
  return q;
};
Wv.spawnPoint = (g, fallback) => {
  const type = g.wave < 8 ? null : TYPES[g.waveKind], alive = g.players.filter(p => !p.down);
  if (!type?.spawn || !alive.length) return fallback(g);
  const clamp = (x, y) => [U.clamp(x, 110, g.W - 110), U.clamp(y, 110, g.H - 110)];
  if (type.spawn === 'pincer') { g.side = -(g.side || 1); return clamp(g.side > 0 ? g.W - 150 : 150, U.rand(200, g.H - 200)); }
  const p = U.pick(alive);
  for (let i = 0; i < 12; i++) {
    const a = U.rand(TAU), [x, y] = clamp(p.x + Math.cos(a) * 420, p.y + Math.sin(a) * 420);
    if (alive.every(q => U.dist2(x, y, q.x, q.y) > 330 * 330)) return [x, y];
  }
  return fallback(g);
};
// Which spawns become elites: a set number on elite waves, a small chance elsewhere.
Wv.maybeElite = (g, e) => {
  if (e.boss || g.wave < 3) return;
  if (g.elitesLeft > 0) { g.elitesLeft--; const affix = g.wave < 6 ? U.pick(['armored', 'overcharged']) : undefined; return Wv.makeElite(e, affix); }
  if (g.wave >= 6 && Math.random() < Math.min(.09, (g.wave - 4) * .007) && g.enemies.filter(x => x.elite).length < 3) Wv.makeElite(e);
};
})();
