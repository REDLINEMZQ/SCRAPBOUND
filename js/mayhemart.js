'use strict';
// Event visuals: the festive plaza, crates, tokens, Party Poppers, golden machines and the event bosses.
(() => {
const U = SB.util, D = SB.data, TAU = U.TAU, Art = SB.art, M = SB.mayhem;
const { steel, tube, circle, rrect, ngon, paint, limb, bolt, rim, lens } = Art.kit;
const A = SB.mayhemArt = {};
const HUES = ['#ffd23d', '#ff4fd8', '#4fd8ff', '#7dff9a', '#ff8a3d'];

/* ---------- arena ---------- */
let strings = [];
const sag = (s, k) => [U.lerp(s[0], s[2], k), U.lerp(s[1], s[3], k) + Math.sin(k * Math.PI) * 46];
const paintArena = Art.arena;
Art.arena = (id, W, H) => {
  const cv = paintArena(id, W, H);
  if (id !== 'midnight') return cv;
  const c = cv.getContext('2d'), rng = U.seeded('mayhem'), rr = (a, b) => a + rng() * (b - a);
  const lamp = (x, y, r, color) => cv.lamps.push({ x, y, r, color });
  // a great clock set into the floor, its hands resting just short of twelve
  c.save(); c.translate(W / 2, H / 2);
  c.fillStyle = 'rgba(8,6,20,.62)'; circle(c, 0, 0, 252); c.fill();
  for (const [r, w, col, al] of [[252, 16, '#05040c', .9], [252, 5, '#ffd23d', .6], [226, 2, '#ff4fd8', .4], [60, 3, '#ffd23d', .45]]) { c.globalAlpha = al; c.strokeStyle = col; c.lineWidth = w; circle(c, 0, 0, r); c.stroke(); }
  for (let i = 0; i < 60; i++) { c.save(); c.rotate(i * TAU / 60); const big = i % 5 === 0; c.globalAlpha = big ? .7 : .3; c.fillStyle = '#ffe9a8'; c.fillRect(big ? 194 : 208, big ? -4 : -1, big ? 28 : 12, big ? 8 : 2); c.restore(); }
  c.globalAlpha = .5; c.lineCap = 'round'; c.strokeStyle = '#ffd23d';
  c.lineWidth = 13; c.beginPath(); c.moveTo(0, 0); c.lineTo(-13, -124); c.stroke(); c.lineWidth = 8; c.beginPath(); c.moveTo(0, 0); c.lineTo(-19, -182); c.stroke();
  c.globalAlpha = 1; circle(c, 0, 0, 14); paint(c, steel(c, 16, '#c79a2a')); c.restore();
  lamp(W / 2, H / 2, 480, '#ffd23d');
  // painted banners
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 64px "Chakra Petch", system-ui';
  for (const [y, text] of [[190, 'MIDNIGHT  MAYHEM'], [H - 190, 'MANAGEMENT ACCEPTS NO LIABILITY']]) {
    c.font = `700 ${y < H / 2 ? 64 : 34}px "Chakra Petch", system-ui`; c.globalAlpha = .3; c.fillStyle = '#000'; c.fillText(text, W / 2 + 3, y + 4); c.fillStyle = '#ffd23d'; c.fillText(text, W / 2, y); c.globalAlpha = 1;
  }
  // firework launch racks in the corners and along the sides
  for (const [x, y, a] of [[150, 150, .8], [W - 150, 150, 2.3], [150, H - 150, -.8], [W - 150, H - 150, -2.3], [105, H / 2, 0], [W - 105, H / 2, Math.PI]]) {
    c.save(); c.translate(x, y); Art.shadow(c, 0, 14, 46); c.rotate(a);
    rrect(c, -34, -36, 56, 72, 8); paint(c, steel(c, 46, '#4a3f6b'));
    for (let i = -1; i <= 1; i++) { limb(c, -8, i * 21 - 8, 52, 16, '#6b7390', 5); c.fillStyle = HUES[(i + 1 + (x > W / 2 ? 2 : 0)) % HUES.length]; c.fillRect(40, i * 21 - 7, 6, 14); }
    c.restore(); lamp(x, y, 170, U.pick(HUES));
  }
  // presents and crates, kept to the edges
  for (let i = 0; i < 26; i++) {
    const top = i % 2 === 0, x = rr(120, W - 120), y = top ? rr(95, 135) : rr(H - 135, H - 95), s = rr(24, 42), col = HUES[i % HUES.length];
    c.save(); c.translate(x, y); c.rotate(rr(-.4, .4)); Art.shadow(c, 0, s * .4, s * .7); rrect(c, -s / 2, -s / 2, s, s, 4); paint(c, steel(c, s, '#3b3560')); c.fillStyle = col; c.globalAlpha = .85; c.fillRect(-s / 2, -3, s, 6); c.fillRect(-3, -s / 2, 6, s); c.restore();
  }
  // confetti litter
  for (let i = 0; i < 850; i++) { c.save(); c.translate(rr(60, W - 60), rr(60, H - 60)); c.rotate(rr(0, TAU)); c.globalAlpha = rr(.18, .5); c.fillStyle = HUES[i % HUES.length]; c.fillRect(-4, -1.5, rr(4, 9), 3); c.restore(); }
  // strings of bulbs around the plaza; the bulbs twinkle each frame
  const posts = [[90, 90], [W * .27, 70], [W * .5, 90], [W * .73, 70], [W - 90, 90], [W - 72, H * .5], [W - 90, H - 90], [W * .73, H - 70], [W * .5, H - 90], [W * .27, H - 70], [90, H - 90], [72, H * .5]];
  strings = posts.map((p, i) => [...p, ...posts[(i + 1) % posts.length]]);
  for (const s of strings) {
    c.strokeStyle = '#0a0814'; c.lineWidth = 3; c.beginPath(); for (let k = 0; k <= 1.001; k += .05) c.lineTo(...sag(s, k)); c.stroke();
    circle(c, s[0], s[1], 10); paint(c, steel(c, 12, '#565f7c'));
    const [mx, my] = sag(s, .5); lamp(mx, my, 190, U.pick(HUES));
  }
  return cv;
};
A.ground = (c, g, t) => {
  let n = 0;
  for (const s of strings) for (let i = 1; i < 9; i++) {
    const [x, y] = sag(s, i / 9), col = HUES[n++ % HUES.length], on = .55 + .45 * Math.sin(t * 3 + n * 1.7);
    if (Math.abs(x - g.cam.x) > 900 || Math.abs(y - g.cam.y) > 600) continue;
    Art.glow(c, x, y, 17, col, on * (g.event?.mod === 'blackout' ? .35 : .8)); c.fillStyle = col; c.globalAlpha = .6 + .4 * on; circle(c, x, y, 3.2); c.fill(); c.globalAlpha = 1;
  }
};

/* ---------- pickups ---------- */
A.token = (c, it, t) => {
  c.save(); c.translate(it.x, it.y + Math.sin(t * 5 + it.x) * 2); Art.glow(c, 0, 0, 20, '#ffd23d', .9);
  c.scale(Math.max(.25, Math.abs(Math.cos(t * 4 + it.y))), 1); circle(c, 0, 0, 7); paint(c, '#ffd23d', '#7a5214', 1.5); Art.shape(c, 'star', 0, 0, 4.5, '#fff6d0'); c.restore();
};
A.crates = (c, g, t) => {
  for (const k of g.event.crates) {
    const h = Math.max(0, k.fall / 1.1), col = k.kind === 'launcher' ? '#ff8a3d' : '#ff4fd8';
    c.save(); c.translate(k.x, k.y); Art.shadow(c, 0, 16, 24 * (1 - h * .5));
    c.translate(0, -h * h * 420);
    if (h > 0) { c.strokeStyle = '#cfd8ee'; c.lineWidth = 1.5; for (const s of [-1, 0, 1]) { c.beginPath(); c.moveTo(s * 14, -14); c.lineTo(s * 30, -54); c.stroke(); } c.fillStyle = col; c.beginPath(); c.arc(0, -52, 34, Math.PI, TAU); c.fill(); }
    else { c.translate(0, Math.sin(t * 4 + k.id) * 2.5); Art.glow(c, 0, 0, 52, col, .55 + .2 * Math.sin(t * 6)); }
    rrect(c, -19, -17, 38, 34, 6); paint(c, steel(c, 28, '#5a4a8c'), '#120c24', 2);
    c.fillStyle = col; c.fillRect(-19, -4, 38, 7); c.fillRect(-4, -17, 8, 34);
    if (k.kind === 'launcher') { c.save(); c.rotate(-.7); limb(c, -15, -5, 30, 10, '#c9d1e8', 4); c.restore(); } else Art.shape(c, 'star', 0, -1, 9, '#fff6d0');
    c.restore();
  }
};

/* ---------- machines ---------- */
function popper(c, e, t) {
  const r = e.r || D.enemies.popper.r, a = e.face || 0, flash = e.flash > 0;
  c.save(); c.translate(e.x, e.y);
  if (e.spawn > 0) { c.globalAlpha = U.clamp(1 - e.spawn / .8, .15, 1); Art.glow(c, 0, 0, r * 2.4, '#ff4fd8', .7); }
  Art.shadow(c, 0, r * .7, r);
  c.translate(0, -Math.abs(Math.sin(t * 7 + e.id)) * 3);
  for (const s of [-1, 1]) limb(c, -r * .55, s * r * .8 - 5, r * 1.1, 10, '#39405c', 4);
  circle(c, 0, 0, r * .86); paint(c, steel(c, r, flash ? '#ffd8f4' : '#8a3a86'), '#22082a', 2);
  c.save(); c.rotate(a); const kick = e.wind > 0 ? -r * .2 : 0;
  c.beginPath(); c.moveTo(r * .2 + kick, -r * .28); c.lineTo(r * 1.25 + kick, -r * .55); c.lineTo(r * 1.25 + kick, r * .55); c.lineTo(r * .2 + kick, r * .28); c.closePath(); paint(c, steel(c, r, flash ? '#fff' : '#ffc23d', r * .7, 0), '#5a3a08', 1.4);
  c.strokeStyle = '#ff4fd8'; c.lineWidth = 3; c.beginPath(); c.moveTo(r * .75 + kick, -r * .4); c.lineTo(r * .75 + kick, r * .4); c.stroke();
  if (e.wind > 0) Art.glow(c, r * 1.3, 0, r * 1.3, '#ffd23d', 1);
  c.restore();
  lens(c, Math.cos(a + 2.2) * r * .34, Math.sin(a + 2.2) * r * .34, 3, '#5ef2ff', 4); lens(c, Math.cos(a - 2.2) * r * .34, Math.sin(a - 2.2) * r * .34, 3, '#5ef2ff', 4);
  c.restore();
}
const paintEnemy = Art.enemy;
Art.enemy = (c, e, t) => {
  if (e.golden) Art.glow(c, e.x, e.y, e.r * 3, '#ffd23d', .75);
  if (e.type === 'popper') popper(c, e, t); else paintEnemy(c, e, t);
  if (e.golden) {
    c.strokeStyle = '#ffd23d'; c.lineWidth = 3; circle(c, e.x, e.y, e.r + 5); c.stroke();
    for (let i = 0; i < 3; i++) { const a = t * 2.5 + i * TAU / 3 + e.id; Art.shape(c, 'star', e.x + Math.cos(a) * (e.r + 10), e.y + Math.sin(a) * (e.r + 6), 6, '#fff1b0'); }
    c.fillStyle = '#000a'; c.fillRect(e.x - 22, e.y - e.r - 20, 44, 6); c.fillStyle = '#ffd23d'; c.fillRect(e.x - 21, e.y - e.r - 19, 42 * U.clamp(e.hp / e.maxHp, 0, 1), 4);
  }
};

/* ---------- bosses ---------- */
const { cracks } = Art.bossKit;
Art.bossBodies.foreman = (c, b, t, s) => {
  const { r, col, flash, phase, state, v } = s, white = x => flash ? Art.mix(x, .28) : x, dead = s.dead ? s.k : 0;
  const face = b.face === undefined ? Math.PI / 2 : b.face;
  c.save(); c.rotate(face);
  for (const side of [-1, 1]) { rrect(c, -r * .7, side * r * .78 - 13, r * 1.3, 26, 10); paint(c, tube(c, side * r * .78 - 13, 26, '#343c50'), '#05070c', 2); }
  // barrel body striped like a party popper
  circle(c, 0, 0, r * .82); paint(c, steel(c, r, white('#7a2f7e')), '#20071f', 2);
  c.save(); circle(c, 0, 0, r * .8); c.clip(); c.fillStyle = col; c.globalAlpha = .55; for (let i = -4; i <= 4; i += 2) c.fillRect(i * r * .2, -r, r * .16, r * 2); c.restore();
  // twin cannons
  const reach = v.reach * 12;
  for (const side of [-1, 1]) {
    c.save(); c.translate(r * .15, side * r * .7); c.rotate(side * (state === 'stagger' ? .9 : .12) * v.arms + side * (1 - v.arms) * 1.8 + side * dead);
    limb(c, 0, -9, r * .7 + reach, 18, '#59637a', 7);
    c.beginPath(); c.moveTo(r * .6 + reach, -13); c.lineTo(r * 1.2 + reach, -23); c.lineTo(r * 1.2 + reach, 23); c.lineTo(r * .6 + reach, 13); c.closePath(); paint(c, steel(c, r * .6, white('#ffc23d'), r * .9, 0), '#5a3a08', 1.6);
    Art.glow(c, r * 1.22 + reach, 0, 18, col, .8 * s.dim); c.restore();
  }
  if (phase === 3 || dead > .1) cracks(c, r * .7, '#ffe9a8', 6, t);
  c.restore();
  // face and party hat stay upright
  circle(c, 0, -r * .08, r * .44); paint(c, steel(c, r * .5, white('#d7deee')), '#1c2236', 2);
  for (const side of [-1, 1]) lens(c, side * r * .17 + Math.cos(face) * 4, -r * .12 + Math.sin(face) * 3, r * .09, col, 4 * s.dim);
  c.strokeStyle = '#2b3242'; c.lineWidth = 3; c.beginPath(); c.arc(0, r * .02, r * .19, .25, Math.PI - .25); c.stroke();
  const tip = -r * 1.28 + (state === 'stagger' ? 10 : 0), lean = state === 'stagger' ? r * .3 : 0;
  c.beginPath(); c.moveTo(-r * .34, -r * .42); c.lineTo(lean, tip); c.lineTo(r * .34, -r * .42); c.closePath(); paint(c, steel(c, r * .7, '#4fd8ff', 0, -r * .7), '#0b3a55', 1.6);
  c.fillStyle = '#ffd23d'; for (let i = 0; i < 4; i++) { circle(c, Math.sin(i * 2.2) * r * .12 + lean * .4, -r * (.55 + i * .16), 3.4); c.fill(); }
  lens(c, lean, tip - 3, 6, '#ffd23d', 6);
  rim(c, r * .86, col, .6);
};
Art.bossBodies.engine = (c, b, t, s) => {
  const { r, col, flash, phase, state, k, v } = s, white = x => flash ? Art.mix(x, .28) : x, dead = s.dead ? k : 0;
  const open = v.open * 14, spin = t * (.35 + phase * .25);
  // gear ring, shedding teeth as it comes apart
  c.save(); c.rotate(spin);
  const teeth = 16;
  for (let i = 0; i < teeth; i++) {
    const lost = dead > 0 ? U.clamp((dead - i / teeth * .5) * 3, 0, 1) : 0; if (lost >= 1) continue;
    c.save(); c.globalAlpha *= 1 - lost; c.rotate(i * TAU / teeth); c.translate(r * 1.02 + open + lost * 220, 0); c.rotate(lost * 6); rrect(c, -10, -11, 24, 22, 4); paint(c, steel(c, 20, white(phase === 1 ? '#a8812c' : phase === 2 ? '#8c4a86' : '#3d7a94')), '#140d04', 1.4); c.restore();
  }
  c.restore();
  // mortar tubes aimed skyward
  const tubes = state === 'enter' ? U.clamp(k * 2 - 1, 0, 1) : 1;
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * TAU / 4, d = r * (.9 + .22 * tubes) + open, x = Math.cos(a) * d, y = Math.sin(a) * d;
    circle(c, x, y, r * .2); paint(c, steel(c, r * .24, '#59637a', x, y), '#05070c', 2); circle(c, x, y, r * .11); paint(c, '#0c0a14', col, 2);
    Art.glow(c, x, y, r * (.22 + (state === 'wind' ? k * .2 : 0)), col, s.dim * (.5 + .4 * Math.sin(t * 5 + i)));
  }
  circle(c, 0, 0, r * .92); paint(c, steel(c, r, white('#4a3f63')), '#0a0714', 3);
  circle(c, 0, 0, r * .76); paint(c, steel(c, r * .8, white(phase === 3 ? '#cfe6ee' : phase === 2 ? '#f0d4e8' : '#f3e3b0')), col, 3);
  for (let i = 0; i < 12; i++) { c.save(); c.rotate(i * TAU / 12 - Math.PI / 2); c.fillStyle = '#2a1f36'; c.fillRect(r * .56, i % 3 ? -2 : -4, r * .15, i % 3 ? 4 : 8); c.restore(); }
  if (phase > 1 || dead > .1) cracks(c, r * .72, dead > .5 ? '#ffffff' : '#3a2040', phase * 2 + Math.floor(dead * 6), t);
  // the hands: still until the machine starts to unwind, then spinning
  const wild = state === 'shift' || state === 'dying' ? t * 14 : phase === 1 ? -.16 : phase === 2 ? t * 1.6 : t * 4;
  c.lineCap = 'round';
  for (const [ang, len, w] of [[wild * .25 - .5, .4, 9], [wild, .62, 6]]) { c.save(); c.rotate(ang - Math.PI / 2); c.strokeStyle = '#1b1226'; c.lineWidth = w; c.beginPath(); c.moveTo(-r * .1, 0); c.lineTo(r * len, 0); c.stroke(); c.restore(); }
  lens(c, 0, 0, r * (.14 + v.open * .07), col, 6 * s.dim);
  if (state === 'wind') Art.flare(c, 0, 0, r * 3, col, k);
  if (dead > .65) Art.glow(c, 0, 0, r * (1 + (dead - .65) * 6), '#ffffff', U.clamp((dead - .65) * 2.6, 0, 1));
  rim(c, r, col, .7);
};
})();
