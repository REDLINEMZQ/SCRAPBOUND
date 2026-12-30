'use strict';
// The two event bosses, built on the standard boss state machine: same phases, stagger and defeat flow.
(() => {
const U = SB.util, TAU = U.TAU, B = SB.boss;
const { dmg, target, inside, danger, shock, later, bullet, ringShot, beam, snd, shake } = B.tools;
const G = () => SB.game.state, E = () => SB.ent;
const HUES = ['#ffd23d', '#ff4fd8', '#4fd8ff', '#7dff9a'];

B.info.foreman = {
  chase: true,
  phases: ['WARM-UP ACT', 'ENCORE', 'LAST ORDERS'], colors: ['#ff4fd8', '#ff8a3d', '#ff2e5f'],
  down: 'FOREMAN FIZZ RETIRED', downSub: 'The party has a new host',
  seq: [['rockets', 'slam', 'charge'], ['rockets', 'charge', 'missiles', 'slam', 'summon'], ['spiral', 'rockets', 'charge', 'slam', 'missiles']]
};
B.info.engine = {
  phases: ['GRAND OPENING', 'GEARS UNWOUND', 'GRAND FINALE'], colors: ['#ffd23d', '#ff4fd8', '#4fd8ff'],
  down: 'THE ENGINE STOPS', downSub: 'Twelve, at last',
  seq: [['twelve', 'rockets', 'mortar', 'ring'], ['hands', 'rockets', 'twelve', 'pulse', 'drones', 'ring'], ['midnight', 'hands', 'spiral', 'twelve', 'rockets', 'mortar', 'pulse']]
};

// Firework shells: marked landing spots that burst into a ring of sparks.
B.attacks.rockets = { wind: .7, act: 1.5, recover: 1, cd: 7, range: [0, 2000], tick: .34,
  start() { snd('rise'); },
  fire(e) { e.left = 2 + e.phase; e.tk = 0; },
  step(e) {
    if (e.left <= 0) return;
    const p = target(e), first = e.left-- === 2 + e.phase;
    const [x, y] = inside(p.x + (first ? 0 : U.rand(-240, 240)), p.y + (first ? 0 : U.rand(-200, 200)));
    const color = U.pick(HUES), shards = 5 + e.phase * 2, damage = dmg(e);
    danger(e, x, y, 70, 1.15, damage * .8, color, { missile: [Math.round(e.x), Math.round(e.y - e.r)] }); snd('missile');
    later(e, 1.15, () => { for (let i = 0; i < shards; i++) bullet(x, y, i / shards * TAU + x, 165, damage * .45, color, 6); E().fx('spark', x, y, color, 20); });
  } };
// Twelve strikes: the hours of the clock go off one after another, so you can walk behind the sweep.
B.attacks.twelve = { wind: .8, act: 1.9, recover: 1.4, cd: 10, range: [0, 2000], tick: .12,
  start() { snd('charge'); },
  fire(e) { e.left = 12; e.tk = 0; e.dir = Math.random() < .5 ? 1 : -1; const p = target(e); e.from = U.angle(e.x, e.y, p.x, p.y) + Math.PI * .6; },
  step(e) {
    if (e.left <= 0) return;
    const a = e.from + e.dir * (12 - e.left--) * TAU / 12;
    for (const d of e.phase > 1 ? [200, 370] : [230]) { const [x, y] = inside(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d); danger(e, x, y, d > 300 ? 92 : 68, 1, dmg(e), '#ffd23d', { strike: 1 }); }
    snd('pew');
  } };
// The clock hands: a long minute hand and a shorter hour hand turning at different speeds.
B.attacks.hands = { wind: 1.3, act: 3.6, recover: 1.7, cd: 14, range: [0, 900],
  start(e) {
    const p = target(e), a = U.angle(e.x, e.y, p.x, p.y), dir = Math.random() < .5 ? 1 : -1;
    beam(e, a + Math.PI * .65, dir * .62, 1.3, 3.6, 26, 800, dmg(e), '#ff4fd8');
    beam(e, a - Math.PI * .65, dir * .28, 1.3, 3.6, 44, 470, dmg(e), '#ffd23d');
    snd('charge');
  },
  fire() { snd('laser'); shake(6); } };
B.attacks.midnight = { wind: 2.2, act: 1.2, recover: 2.8, cd: 21, range: [0, 2000],
  start(e) { danger(e, e.x, e.y, 320, 2.2, dmg(e) * 1.7, '#ffd23d', { big: 1 }); snd('charge'); },
  fire(e) {
    shake(18); snd('nova'); ringShot(e, 24, 240, dmg(e) * .6, '#ffd23d');
    later(e, .4, () => ringShot(e, 24, 185, dmg(e) * .6, '#ff4fd8', .13));
    later(e, .8, () => shock(e, 720, 330, dmg(e) * .8, '#4fd8ff'));
  } };
})();
