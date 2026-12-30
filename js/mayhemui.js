'use strict';
// Event screen, in-run event readout, results and the victory animation.
(() => {
const U = SB.util, D = SB.data, TAU = U.TAU, M = SB.mayhem, UI = SB.ui, h = U.el, icon = SB.icon;
const MU = SB.mayhemUI = {};
const save = () => SB.save.data;
const HUES = ['#ffd23d', '#ff4fd8', '#4fd8ff', '#7dff9a', '#ff8a3d'];
const tokens = n => h('span', { class: 'money token' }, icon('token'), `${U.fmt(n)} token${n === 1 ? '' : 's'}`);

/* ---------- victory animation: your robot takes a bow under a falling crown ---------- */
MU.victory = (w, hgt, kind, look) => {
  let start = null;
  return UI.preview(w, hgt, (c, now) => {
    if (start === null) start = now;
    const t = now - start, cx = w / 2, floor = hgt * .82;
    const sky = c.createLinearGradient(0, 0, 0, hgt); sky.addColorStop(0, '#0a0820'); sky.addColorStop(1, '#2a1442'); c.fillStyle = sky; c.fillRect(0, 0, w, hgt);
    // fireworks: a rocket climbs, then blooms
    for (let i = 0; i < 6; i++) {
      const rng = U.seeded('fw' + i + ':' + Math.floor((t + i * .37) / 1.9)), k = ((t + i * .37) % 1.9) / 1.9;
      const x = w * (.08 + rng() * .84), y = hgt * (.12 + rng() * .3), col = HUES[Math.floor(rng() * HUES.length)];
      if (k < .3) { const q = k / .3, ry = U.lerp(floor, y, 1 - (1 - q) ** 2); SB.art.glow(c, x, ry, 9, col); c.fillStyle = '#fff'; c.fillRect(x - 1, ry, 2, 10 * (1 - q)); continue; }
      const q = (k - .3) / .7, rad = (1 - (1 - q) ** 3) * (46 + rng() * 34); c.globalAlpha = 1 - q;
      SB.art.glow(c, x, y, rad * 1.5, col, (1 - q) * .5);
      for (let j = 0; j < 22; j++) { const a = j / 22 * TAU, px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad + q * q * 26; c.strokeStyle = j % 3 ? col : '#ffffff'; c.lineWidth = 2; c.beginPath(); c.moveTo(px - Math.cos(a) * 7 * (1 - q), py - Math.sin(a) * 7 * (1 - q)); c.lineTo(px, py); c.stroke(); }
      c.globalAlpha = 1;
    }
    // spotlights and podium
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const s of [-1, 1]) { c.fillStyle = 'rgba(255,220,140,.08)'; const sway = Math.sin(t * 1.3 + s) * 30; c.beginPath(); c.moveTo(cx + s * w * .46, 0); c.lineTo(cx - 46 + sway, floor); c.lineTo(cx + 46 + sway, floor); c.fill(); }
    c.restore();
    c.fillStyle = '#3b2d66'; c.fillRect(cx - 74, floor, 148, hgt - floor); c.fillStyle = '#ffd23d'; c.fillRect(cx - 74, floor, 148, 4);
    // the robot hops in, then keeps bouncing
    const enter = U.clamp(t / .8, 0, 1), hop = t < .8 ? (1 - enter) * -90 - Math.sin(enter * Math.PI) * 40 : -Math.abs(Math.sin((t - .8) * 4)) * 14;
    SB.art.shadow(c, cx, floor, 34);
    SB.art.robot(c, cx, floor - 30 + hop, kind, look, { t: now, aim: Math.PI / 2 + Math.sin(t * 2) * .9, scale: 1.7 });
    if (t > .7) { // the crown descends
      const q = U.clamp((t - .7) / 1.1, 0, 1), y = U.lerp(-20, floor - 112, 1 - (1 - q) ** 3) + (q === 1 ? Math.sin(t * 3) * 3 : 0);
      SB.art.glow(c, cx, y, 46, '#ffd23d', .7);
      c.beginPath(); [[-22, 10], [-26, -13], [-12, -2], [0, -19], [12, -2], [26, -13], [22, 10]].forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](cx + p[0], y + p[1])); c.closePath(); c.fillStyle = '#ffd23d'; c.fill(); c.strokeStyle = '#7a5214'; c.lineWidth = 2; c.stroke();
    }
    for (let i = 0; i < 70; i++) { // confetti
      const x = (i * 97.3 + Math.sin(t * 2 + i) * 14) % w, y = (i * 53.7 + t * (34 + i % 7 * 9)) % hgt;
      c.save(); c.translate(x, y); c.rotate(t * (2 + i % 5) + i); c.fillStyle = HUES[i % HUES.length]; c.fillRect(-4, -2, 8, 4); c.restore();
    }
  }, 'victory');
};

/* ---------- event screen ---------- */
const trophy = (k, got) => UI.preview(64, 64, (c, t) => {
  const col = got ? k.color : '#4a5578'; c.translate(32, 32);
  if (got) SB.art.glow(c, 0, 0, 30, col, .5 + .2 * Math.sin(t * 3));
  c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 4; c.lineCap = 'round';
  if (k.id === 'whistle') { c.beginPath(); c.arc(-4, 6, 13, 0, TAU); c.fill(); c.fillRect(-4, -7, 24, 11); c.fillStyle = '#10142a'; c.beginPath(); c.arc(-4, 6, 4, 0, TAU); c.fill(); }
  else if (k.id === 'gear') { c.rotate(got ? t * .6 : 0); for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); c.fillRect(-4, -22, 8, 10); } c.beginPath(); c.arc(0, 0, 14, 0, TAU); c.arc(0, 0, 6, 0, TAU, true); c.fill(); }
  else if (k.id === 'ribbon') { c.fillRect(-16, -8, 32, 26); c.fillStyle = '#10142a'; c.fillRect(-3, -8, 6, 26); c.fillStyle = col; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 8, -14, 9, 5, s * .5, 0, TAU); c.stroke(); } }
  else if (k.id === 'fuse') { c.rotate(.7); c.fillRect(-7, -14, 14, 30); c.beginPath(); c.moveTo(-9, -14); c.lineTo(0, -26); c.lineTo(9, -14); c.fill(); c.beginPath(); c.moveTo(0, 16); c.quadraticCurveTo(10, 22, 2, 27); c.stroke(); }
  else { c.beginPath(); c.arc(0, 0, 21, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -15); c.moveTo(0, 0); c.lineTo(-4, -10); c.stroke(); }
});

const replay = () => UI.modal('Victory celebration', h('div', { class: 'celebrate' }, MU.victory(420, 260, save().robot, save().equipped)), [{ label: 'Close', cls: 'primary' }]);

UI.Screens.mayhem = () => {
  const d = save(), ev = d.event;
  const prize = c => {
    const own = d.owned.includes(c.id), worn = d.equipped[c.cat] === c.id, shop = c.cur === 'token';
    const action = worn ? h('p', { class: 'ownline' }, icon('check'), 'Equipped') :
      own ? btnEquip(c) : shop ?
        UI.btn(ev.tokens >= c.price ? 'Buy' : 'Not enough', () => UI.modal('Confirm purchase', h('p', {}, `Buy ${c.name} for ${c.price} tokens?`), [{ label: 'Cancel', cls: 'ghost' }, { label: 'Buy', cls: 'primary', run: () => { if (M.buy(c.id)) { SB.audio.play('level'); SB.toast(c.name + ' is now yours.'); } UI.show('mayhem'); } }]), ev.tokens >= c.price ? 'primary' : '', { disabled: ev.tokens < c.price }) :
        h('p', { class: 'lockline' }, 'Win the event');
    const color = c.color === 'prism' ? '#ff5ad1' : c.color;
    return h('article', { class: `card shop ${own ? 'owned' : ''}` },
      UI.robotPreview(d.robot, { ...d.equipped, [c.cat]: c.id }, 96), h('h3', {}, c.name), h('small', {}, D.cosmeticCats[c.cat]), h('p', { class: 'muted' }, c.desc),
      c.cat === 'attack' || c.cat === 'boom' ? h('p', { class: 'swatch', style: `--c:${color}` }, 'Firework effect') : null,
      shop && !own ? tokens(c.price) : null, action);
  };
  const btnEquip = c => UI.btn('Equip', () => { SB.save.equip(c.id); UI.show('mayhem'); });
  const rules = [['Waves 1–3', 'Regular and elite machines'], ['Wave 4', 'Party Popper invasion'], ['Wave 5', 'Mini-boss: Foreman Fizz'], ['Waves 6–9', 'Stronger machines, random chaos modifiers'], ['Wave 10', 'The Midnight Engine']];
  return UI.page('Midnight Mayhem', 'A ten-wave celebration that has gone badly wrong. Play it whenever you like, as often as you like.',
    h('section', { class: 'panel eventhero' },
      h('div', { class: 'grow' },
        h('div', { class: 'waveplan' }, rules.map(([a, b]) => h('div', {}, h('b', {}, a), h('span', {}, b)))),
        h('p', { class: 'muted' }, 'Golden machines drop tokens. Crates give random boosts, sometimes the Firework Launcher. Solo only; runs are not posted to the leaderboard.')),
      h('div', { class: 'eventgo' },
        UI.robotPreview(d.robot, d.equipped, 120), h('b', {}, D.robots[d.robot].name),
        UI.btn('START EVENT', () => M.start(), 'primary big'), UI.btn('Change robot', () => UI.show('garage'), 'small'),
        ev.wins ? UI.btn('Watch victory', replay, 'small') : null)),
    h('div', { class: 'statlist panel eventstats' }, [['Tokens', ev.tokens], ['Best wave', `${ev.best} / 10`], ['Victories', ev.wins], ['Runs', ev.runs]].map(([l, v]) => h('div', {}, h('span', {}, l), h('b', {}, String(v))))),
    h('h2', {}, 'Token shop'), h('div', { class: 'grid shopgrid' }, M.shop.map(prize)),
    h('h2', {}, 'Victory exclusives'), h('div', { class: 'grid shopgrid' }, M.prizes.map(prize)),
    h('h2', {}, 'Collectibles and titles'),
    h('div', { class: 'grid ach' }, M.collectibles.map(k => {
      const got = ev.collect.includes(k.id), n = Math.min(M.stat(k.stat), k.goal);
      return h('article', { class: `card center ${got ? 'sel' : 'locked'}` }, trophy(k, got), h('h3', {}, k.name), h('p', {}, k.text), h('small', {}, got ? `Title: ${k.title}` : `${n} / ${k.goal} · Title: ${k.title}`),
        got ? UI.btn(d.title === k.title ? 'Title in use' : 'Use title', () => { d.title = k.title; SB.save.write(); UI.show('mayhem'); }, 'small') : null);
    })));
};

/* ---------- in-run readout ---------- */
MU.hud = (g, p) => {
  if (!g.event) return;
  let el = document.querySelector('#hud .evhud');
  if (!el) { el = h('div', { class: 'evhud' }); document.querySelector('#hud .tc').append(el); }
  const ev = g.event, chips = [[`Tokens ${ev.tokens}`, '#ffd23d']];
  if (ev.mod) chips.push([M.mods[ev.mod].name, M.mods[ev.mod].color]);
  const timed = [['fw', 'Launcher', '#ff8a3d'], ['rate', 'Fire rate', '#ffd23d'], ['speed', 'Speed', '#4fd8ff'], ['dmg', 'Damage', '#ff5d6c']];
  for (const [k, label, col] of timed) if (p.ev[k] > 0) chips.push([`${label} ${Math.ceil(p.ev[k])}s`, col]);
  if (ev.double > 0) chips.push([`Double tokens ${Math.ceil(ev.double)}s`, '#ffd23d']);
  const key = JSON.stringify(chips);
  if (el.dataset.key === key) return;
  el.dataset.key = key; el.replaceChildren(...chips.map(([text, col]) => h('span', { style: `--c:${col}` }, text)));
};

/* ---------- results ---------- */
MU.showResults = s => {
  UI.clearOverlays(); SB.audio.music('menu'); if (s.won) SB.audio.play('victory');
  const r = s.event, d = save();
  const stat = (l, v) => h('div', {}, h('span', {}, l), h('b', {}, v));
  const got = [...r.got.map(id => M.collectibles.find(k => k.id === id)).map(k => `${k.name} (title: ${k.title})`), ...r.cosmetics.map(id => D.cosmeticById[id].name)];
  document.getElementById('app').append(h('div', { class: 'overlay results' }, h('div', { class: 'panel dialog wide' },
    h('h2', { class: s.won ? 'won' : 'lost' }, s.won ? 'MAYHEM CONQUERED' : 'PARTY CRASHED'),
    s.won ? h('div', { class: 'celebrate' }, MU.victory(420, 240, s.robot, d.equipped)) : null,
    h('div', { class: 'statlist' }, stat('Waves cleared', `${s.cleared} / 10`), stat('Score', U.fmt(s.score)), stat('Time', U.fmtTime(s.time)), stat('Golden scrapped', String(r.golden)), stat('Crates opened', String(r.crates))),
    UI.runBreakdown(s),
    h('div', { class: 'rewards' }, h('b', {}, 'Rewards'), tokens(r.tokens), UI.money('scrap', s.rewards.scrap), UI.money('core', s.rewards.cores), h('span', {}, '+' + s.rewards.xp + ' XP')),
    got.length ? h('p', { class: 'unlocked' }, 'Unlocked: ' + got.join(', ')) : null,
    s.cheated ? h('p', { class: 'warn' }, 'Cheats were used, so no tokens or event records were saved.') : null,
    h('div', { class: 'row end' },
      UI.btn('Play again', () => M.start(), 'primary'),
      UI.btn('Event rewards', () => { UI.toMenu(); UI.show('mayhem'); }),
      UI.btn('Main menu', () => UI.toMenu())))));
};
})();
