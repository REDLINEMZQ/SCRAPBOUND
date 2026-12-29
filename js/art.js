'use strict';
// Procedural artwork. One light source (upper left), brushed-metal gradients, neon rim light.
(() => {
const U = SB.util, D = SB.data, TAU = U.TAU;
const Art = SB.art = {};

const glows = {};
Art.glow = (ctx, x, y, r, color, alpha = 1) => {
  let c = glows[color];
  if (!c) {
    c = glows[color] = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, color); gr.addColorStop(.18, color + 'a8'); gr.addColorStop(.45, color + '3a'); gr.addColorStop(1, color + '00');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
  const a = ctx.globalAlpha, op = ctx.globalCompositeOperation;
  ctx.globalAlpha = a * alpha; ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(c, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = a; ctx.globalCompositeOperation = op;
};
// Horizontal lens streak with a hot centre.
Art.flare = (c, x, y, w, color, alpha = 1) => {
  c.save(); c.translate(x, y); c.scale(1, .07); Art.glow(c, 0, 0, w, color, alpha); c.restore();
  Art.glow(c, x, y, w * .16, '#ffffff', alpha * .8);
};

const mixes = {};
// Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour.
const mix = (hex, amt) => mixes[hex + amt] || (mixes[hex + amt] = (() => {
  const n = parseInt(hex.slice(1), 16), t = amt > 0 ? 255 : 0, k = Math.abs(amt);
  return '#' + [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v + (t - v) * k).toString(16).padStart(2, '0')).join('');
})());
Art.mix = mix;

// Rounded-volume shading for any base colour.
const steel = (c, r, base, x = 0, y = 0) => {
  const g = c.createRadialGradient(x - r * .45, y - r * .55, r * .05, x, y, r * 1.35);
  g.addColorStop(0, mix(base, .55)); g.addColorStop(.28, mix(base, .14)); g.addColorStop(.62, base); g.addColorStop(1, mix(base, -.68));
  return g;
};
// Cylinder shading across the short axis, for limbs and barrels.
const tube = (c, y, h, base) => {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, mix(base, -.3)); g.addColorStop(.28, mix(base, .45)); g.addColorStop(.55, base); g.addColorStop(1, mix(base, -.7));
  return g;
};
const circle = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); };
const rrect = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
const ngon = (c, n, r, rot) => { c.beginPath(); for (let i = 0; i < n; i++) { const a = rot + i / n * TAU; c[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); };
const paint = (c, fill, edge = 'rgba(3,4,9,.85)', lw = 1.2) => { c.fillStyle = fill; c.fill(); c.strokeStyle = edge; c.lineWidth = lw; c.stroke(); };
const limb = (c, x, y, w, h, base, r = 3) => { rrect(c, x, y, w, h, r); paint(c, tube(c, y, h, base)); c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(x + r, y + h * .24, Math.max(0, w - r * 2), 1); };
const bolt = (c, x, y, r = 1.6) => { c.fillStyle = 'rgba(0,0,0,.6)'; circle(c, x, y + .7, r); c.fill(); c.fillStyle = 'rgba(220,232,255,.55)'; circle(c, x, y, r * .7); c.fill(); };
// Bright specular crescent above, coloured bounce light below. Drawn in world orientation.
const rim = (c, r, color, strength = .8) => {
  c.save(); c.lineCap = 'round';
  c.globalAlpha *= strength; c.strokeStyle = color; c.lineWidth = Math.max(1.3, r * .07); c.beginPath(); c.arc(0, 0, r * .93, -.15, 1.9); c.stroke();
  c.strokeStyle = '#eef6ff'; c.globalAlpha *= .6; c.lineWidth = Math.max(1, r * .05); c.beginPath(); c.arc(0, 0, r * .86, 3.6, 4.75); c.stroke();
  c.restore();
};
const lens = (c, x, y, r, color, glow = 3) => {
  circle(c, x, y, r * 1.45); paint(c, '#05070c', 'rgba(190,205,230,.35)', 1);
  const g = c.createRadialGradient(x - r * .3, y - r * .3, 0, x, y, r); g.addColorStop(0, '#fff'); g.addColorStop(.35, color); g.addColorStop(1, mix(color, -.55));
  circle(c, x, y, r); c.fillStyle = g; c.fill();
  Art.glow(c, x, y, r * glow, color, .9);
};
let shade;
Art.shadow = (c, x, y, r) => {
  if (!shade) { shade = document.createElement('canvas'); shade.width = shade.height = 64; const g = shade.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.85)'); gr.addColorStop(.55, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  c.drawImage(shade, x - r * 1.45 + r * .28, y + r * .75 - r * .75, r * 2.9, r * 1.5);
};

// Shared drawing tools, also used by robots.js.
Art.kit = { mix, steel, tube, circle, rrect, ngon, paint, limb, bolt, rim, lens };
// 'prism' cycles through bright colours.
const PRISM = ['#ff4fd8', '#ffe14d', '#3ff0ff', '#8dff5a', '#a97bff'];
Art.color = (col, n = 0) => col === 'prism' ? PRISM[Math.abs(Math.floor(n)) % PRISM.length] : col;
// Small particle and projectile shapes, centred on x, y with radius r.
Art.shape = (c, kind, x, y, r, color) => {
  c.fillStyle = c.strokeStyle = color;
  if (kind === 'star') { c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 - Math.PI / 2, d = i % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.fill(); }
  else if (kind === 'heart') { c.beginPath(); c.moveTo(x, y + r); c.bezierCurveTo(x - r * 1.7, y - r * .2, x - r * .6, y - r * 1.4, x, y - r * .35); c.bezierCurveTo(x + r * .6, y - r * 1.4, x + r * 1.7, y - r * .2, x, y + r); c.fill(); }
  else if (kind === 'ring') { c.lineWidth = Math.max(1, r * .35); c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); }
  else if (kind === 'zap') { c.lineWidth = Math.max(1.4, r * .4); c.beginPath(); c.moveTo(x - r, y - r * .5); c.lineTo(x + r * .1, y - r * .1); c.lineTo(x - r * .2, y + r * .3); c.lineTo(x + r, y + r * .6); c.stroke(); }
  else c.fillRect(x - r * .7, y - r * .7, r * 1.4, r * 1.4);
};

/* ---------- enemies ---------- */
Art.enemy = (c, e, t) => {
  const def = D.enemies[e.type], r = def.r, col = def.color, a = e.face || 0, flash = e.flash > 0;
  const body = flash ? '#ffffff' : '#465066', dark = flash ? '#ffd6d6' : '#262d3d';
  c.save(); c.translate(e.x, e.y);
  if (e.spawn > 0) { // warp-in beam
    const k = e.spawn / .8; c.strokeStyle = col; c.lineWidth = 1.5; circle(c, 0, 0, r + e.spawn * 40); c.stroke();
    const g = c.createLinearGradient(0, -140, 0, 10); g.addColorStop(0, col + '00'); g.addColorStop(1, col + '88'); c.fillStyle = g; c.fillRect(-r * k, -140, r * 2 * k, 150);
    Art.flare(c, 0, 0, r * 3, col, k); c.globalAlpha = 1 - k;
  }
  Art.shadow(c, 0, def.flying ? 18 : 0, r * (def.flying ? .7 : 1.05));
  Art.glow(c, 0, r * .5, r * 1.9, col, .16);
  if (e.type === 'scrapper') {
    const s = Math.sin(t * 16 + e.id) * 4;
    c.lineCap = 'round';
    for (const k of [-1, 1]) for (const j of [-1, 1]) { c.strokeStyle = '#1c2130'; c.lineWidth = 4.5; c.beginPath(); c.moveTo(k * 7, 2); c.lineTo(k * 15, 4 + j * 6); c.lineTo(k * 18, 13 + j * 4 + k * j * s); c.stroke(); c.strokeStyle = '#66728c'; c.lineWidth = 1.6; c.stroke(); }
    c.save(); c.rotate(a);
    for (const k of [-1, 1]) { c.beginPath(); c.moveTo(5, k * 9); c.quadraticCurveTo(22 + e.lunge * 7, k * 15, 27 + e.lunge * 7, k * 2); c.lineTo(17 + e.lunge * 7, k * 7); c.closePath(); paint(c, steel(c, 20, '#aab4c6', 15, k * 8)); }
    ngon(c, 6, r, 0); paint(c, steel(c, r, body)); ngon(c, 6, r * .55, 0); paint(c, steel(c, r * .6, dark), 'rgba(160,180,215,.25)', 1);
    c.restore(); rim(c, r, col);
    lens(c, Math.cos(a) * 6, Math.sin(a) * 6, 3, col, 4);
  } else if (e.type === 'drone') {
    c.translate(0, Math.sin(t * 8 + e.id) * 3);
    c.save(); c.rotate(.785 + Math.sin(t * 2 + e.id) * .2);
    for (let i = 0; i < 4; i++) {
      c.save(); c.rotate(i * TAU / 4); limb(c, 4, -2.5, 13, 5, '#4a546c', 2); circle(c, 18, 0, 7); paint(c, 'rgba(95,227,255,.1)', col + '88', 1);
      c.rotate(t * 25); c.fillStyle = 'rgba(200,245,255,.55)'; c.save(); c.translate(18, 0); c.restore(); c.restore();
      const k = i * TAU / 4; c.strokeStyle = 'rgba(220,250,255,.65)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(Math.cos(k) * 18 - Math.cos(t * 30 + i) * 6, Math.sin(k) * 18 - Math.sin(t * 30 + i) * 6); c.lineTo(Math.cos(k) * 18 + Math.cos(t * 30 + i) * 6, Math.sin(k) * 18 + Math.sin(t * 30 + i) * 6); c.stroke();
    }
    c.restore();
    circle(c, 0, 0, 9.5); paint(c, steel(c, 10, body)); rim(c, 10, col);
    lens(c, Math.cos(a) * 3, Math.sin(a) * 3, 3, col, 5);
  } else if (e.type === 'ranger') {
    c.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const k = i * TAU / 3 + Math.PI / 2, fx = Math.cos(k) * 21, fy = Math.sin(k) * 17 + 4 + Math.sin(t * 9 + i) * 2; c.strokeStyle = '#1c2130'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(fx * .6, fy * .25 - 5); c.lineTo(fx, fy); c.stroke(); c.strokeStyle = '#66728c'; c.lineWidth = 1.6; c.stroke(); }
    circle(c, 0, -2, r * .82); paint(c, steel(c, r, body));
    c.save(); c.translate(0, -2); c.rotate(a); limb(c, -12, -7, 18, 14, '#3a425a', 5); limb(c, 3, -3.5, 24, 7, '#59647e', 2); limb(c, 23, -4.5, 6, 9, '#2c3346', 2); c.fillStyle = col; c.fillRect(-8, -1, 16, 2); c.restore();
    rim(c, r * .9, col);
    Art.glow(c, Math.cos(a) * 29, Math.sin(a) * 29 - 2, 8 + (e.wind > 0 ? 18 : 0), col);
    if (e.wind > 0) Art.flare(c, Math.cos(a) * 29, Math.sin(a) * 29 - 2, 46, col, 1 - e.wind / .45);
    lens(c, Math.cos(a) * 2, Math.sin(a) * 2 - 4, 3, col, 3);
  } else if (e.type === 'bomber') {
    const hot = e.fuse > 0 ? (Math.sin(t * 30) > 0 ? 1 : .25) : .55 + Math.sin(t * 5 + e.id) * .2;
    for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * TAU / 8 + t * .8); limb(c, r - 3, -3, 8, 6, '#6a758c', 2); c.restore(); }
    circle(c, 0, 0, r); paint(c, steel(c, r, body), 'rgba(3,4,9,.9)', 1.5);
    c.strokeStyle = `rgba(255,77,94,${.4 + hot * .6})`; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-r, 0); c.quadraticCurveTo(0, r * .5, r, 0); c.moveTo(0, -r); c.lineTo(0, -r * .5); c.stroke();
    rim(c, r, col); lens(c, 0, -1, r * .32, col, 3 + hot * 4);
  } else if (e.type === 'bruiser') {
    c.save(); c.rotate(a); const sw = e.wind > 0 ? -.7 : e.lunge * 1.1;
    for (const k of [-1, 1]) { c.save(); c.rotate(k * (.85 - sw * .8)); limb(c, 8, -8, 27, 16, '#3a4256', 6); circle(c, 22, 0, 5); paint(c, steel(c, 6, '#7c879e', 22, 0)); rrect(c, 29, -13, 21, 26, 7); paint(c, steel(c, 18, body, 39, 0)); c.fillStyle = col; c.fillRect(45, -8, 3, 16); c.restore(); }
    ngon(c, 6, r, 0); paint(c, steel(c, r, flash ? '#ffffff' : '#5a647a'), 'rgba(3,4,9,.9)', 1.8);
    ngon(c, 6, r * .72, 0); paint(c, steel(c, r * .8, dark), 'rgba(255,194,61,.4)', 1);
    rrect(c, -15, -12, 15, 24, 4); paint(c, steel(c, 14, body, -8, 0)); c.fillStyle = 'rgba(0,0,0,.55)'; for (let i = -8; i <= 8; i += 5) c.fillRect(-13, i, 11, 2);
    c.restore();
    for (let i = 0; i < 6; i++) bolt(c, Math.cos(a + i * TAU / 6) * r * .85, Math.sin(a + i * TAU / 6) * r * .85);
    rim(c, r, col); lens(c, Math.cos(a) * 11, Math.sin(a) * 11, 5, col, 4);
  } else if (e.type === 'sentinel') {
    c.lineCap = 'round'; for (let i = 0; i < 3; i++) { const k = t * 2 + i * TAU / 3; c.strokeStyle = col; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, r + 10, k, k + 1.1); c.stroke(); Art.glow(c, Math.cos(k + 1.1) * (r + 10), Math.sin(k + 1.1) * (r + 10), 9, col); }
    ngon(c, 8, r, t * .4); paint(c, steel(c, r, flash ? '#ffffff' : '#5c4870'), col, 1.3);
    ngon(c, 8, r * .66, -t * .6); paint(c, steel(c, r * .7, dark), 'rgba(255,90,209,.45)', 1);
    c.save(); c.rotate(a); for (const k of [-1, 1]) { limb(c, 6, k * 16 - 6, 30, 12, '#555f7a', 4); limb(c, 32, k * 16 - 4, 7, 8, '#2c3346', 2); Art.glow(c, 40, k * 16, 8, col); } c.restore();
    rim(c, r, col); lens(c, Math.cos(a) * 3, Math.sin(a) * 3, 6 + (e.wind > 0 ? 3 : 0), col, 5);
    if (e.wind > 0) Art.flare(c, 0, 0, 90, col, 1 - e.wind / .65);
  }
  c.restore();
  if (e.hp < e.maxHp && e.hp > 0) { const w = r * 2, bx = e.x - r, by = e.y - r - 13; c.fillStyle = 'rgba(2,3,8,.8)'; c.fillRect(bx - 1, by - 1, w + 2, 5); c.fillStyle = col; c.fillRect(bx, by, w * e.hp / e.maxHp, 3); c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(bx, by, w * e.hp / e.maxHp, 1); }
};

/* ---------- bosses ---------- */
Art.boss = (c, b, t) => {
  const def = D.bosses[b.type], r = def.r, col = b.type === 'warden' && b.phase === 3 ? '#ff5ad1' : b.type === 'warden' && b.phase === 2 ? '#a77bff' : def.color;
  const flash = b.flash > 0, a = b.face || 0;
  c.save(); c.translate(b.x, b.y); Art.shadow(c, 0, 8, r * 1.25);
  if (b.spawn > 0) { c.globalAlpha = Math.max(.15, 1 - b.spawn / 2); Art.flare(c, 0, 0, r * 6, col, b.spawn / 2); }
  Art.glow(c, 0, r * .3, r * 2.6, col, .22);
  if (b.type === 'titan') {
    c.save(); c.rotate(a);
    for (const k of [-1, 1]) { rrect(c, -r * .92, k * r * .86 - 19, r * 1.65, 38, 14); paint(c, tube(c, k * r * .86 - 19, 38, '#343c50'), '#05070c', 2); c.fillStyle = 'rgba(175,190,220,.28)'; for (let i = 0; i < 8; i++) c.fillRect(-r * .86 + ((i * 13 + t * 30) % (r * 1.48)), k * r * .86 - 15, 3, 30); }
    rrect(c, -r * .78, -r * .72, r * 1.5, r * 1.44, 18); paint(c, steel(c, r, flash ? '#ffffff' : '#8f5c34'), '#2a170a', 2);
    rrect(c, -r * .62, -r * .56, r * .96, r * 1.12, 10); paint(c, steel(c, r * .8, flash ? '#ffffff' : '#6d4326'), 'rgba(255,180,61,.45)', 1);
    c.save(); rrect(c, -r * .74, -r * .5, 16, r, 3); c.clip(); for (let i = -6; i <= 6; i++) { c.fillStyle = i % 2 ? '#14171f' : '#e3b02b'; c.beginPath(); c.moveTo(-r * .76, i * 10); c.lineTo(-r * .76 + 20, i * 10 - 12); c.lineTo(-r * .76 + 20, i * 10 - 2); c.lineTo(-r * .76, i * 10 + 10); c.fill(); } c.restore();
    for (const i of [-1, 1]) for (let j = 0; j < 4; j++) bolt(c, -r * .5 + j * r * .27, i * r * .63, 2.6);
    const sw = b.wind > 0 ? -.8 : b.lunge;
    for (const k of [-1, 1]) { c.save(); c.translate(r * .25, k * r * .72); c.rotate(k * (.25 - sw * .5)); limb(c, 0, -12, r * .98, 24, '#464f66', 9); limb(c, 8, -5, r * .5, 10, '#8b96ad', 4); circle(c, 4, 0, 14); paint(c, steel(c, 15, '#59637a', 4, 0)); rrect(c, r * .74, -26, 42, 52, 12); paint(c, steel(c, 36, flash ? '#ffffff' : '#6c768d', r * .74 + 21, 0), '#05070c', 2); c.fillStyle = col; c.fillRect(r * .74 + 33, -18, 4, 36); Art.glow(c, r * .74 + 36, 0, 24, col, .5); c.restore(); }
    circle(c, r * .12, 0, r * .33); paint(c, '#100904', 'rgba(255,190,110,.6)', 3);
    for (let i = 0; i < 6; i++) { c.save(); c.translate(r * .12, 0); c.rotate(t * 2 + i * TAU / 6); c.fillStyle = 'rgba(255,170,80,.35)'; c.fillRect(r * .14, -2, r * .14, 4); c.restore(); }
    lens(c, r * .12, 0, r * .13, col, 6); c.restore();
    rim(c, r * .9, col, .6);
  } else {
    const d = r + 27 + (b.wind > 0 ? 14 : 0);
    c.strokeStyle = col + '55'; c.lineWidth = 1; circle(c, 0, 0, d); c.stroke();
    for (let i = 0; i < 6; i++) { const k = t * .7 * b.phase + i * TAU / 6; c.save(); c.translate(Math.cos(k) * d, Math.sin(k) * d); c.rotate(k); rrect(c, -8, -16, 16, 32, [9, 9, 9, 9]); paint(c, steel(c, 18, flash ? '#ffffff' : '#384a68'), col, 1.2); c.fillStyle = col; c.fillRect(-2, -9, 3, 18); Art.glow(c, 0, 0, 20, col, .45); c.restore(); }
    c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = 3; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(0, 0, r + 7, -t * 1.6 + i * TAU / 4, -t * 1.6 + i * TAU / 4 + .9); c.stroke(); }
    ngon(c, 10, r, t * .2); paint(c, steel(c, r, flash ? '#ffffff' : '#57688a'), '#070b14', 2);
    ngon(c, 10, r * .84, t * .2); paint(c, steel(c, r * .9, '#2b374f'), col + '88', 1);
    for (let i = 0; i < 10; i++) bolt(c, Math.cos(t * .2 + i * TAU / 10) * r * .92, Math.sin(t * .2 + i * TAU / 10) * r * .92, 2.2);
    ngon(c, 6, r * .58, -t * .5); paint(c, '#070b14', col, 1.6);
    rim(c, r, col); lens(c, Math.cos(a) * 9, Math.sin(a) * 9, r * .25, col, 5);
    Art.flare(c, Math.cos(a) * 9, Math.sin(a) * 9, r * 2.6, col, .45 + Math.sin(t * 5) * .2);
  }
  c.restore();
};

/* ---------- arenas ---------- */
// Floor and scenery are painted once. The returned canvas carries the lamp list used for live lighting.
Art.arena = (id, W, H) => {
  const A = D.arenas[id], cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.lamps = [];
  const c = cv.getContext('2d'), rng = U.seeded('arena' + id), rr = (a, b) => a + rng() * (b - a);
  const lamp = (x, y, r, color) => cv.lamps.push({ x, y, r, color });
  c.fillStyle = mix(A.floor, .05); c.fillRect(0, 0, W, H);
  const T = 130;
  for (let x = 0; x < W; x += T) for (let y = 0; y < H; y += T) {
    const g = c.createLinearGradient(x, y, x + T, y + T), k = rr(.02, .1);
    g.addColorStop(0, mix(A.floor, k + .06)); g.addColorStop(1, mix(A.floor, k - .08));
    c.fillStyle = g; c.fillRect(x + 2, y + 2, T - 4, T - 4);
    c.fillStyle = 'rgba(190,210,255,.11)'; c.fillRect(x + 2, y + 2, T - 4, 1.5); c.fillRect(x + 2, y + 2, 1.5, T - 4);
    c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(x + 2, y + T - 3.5, T - 4, 2); c.fillRect(x + T - 3.5, y + 2, 2, T - 4);
    for (const [dx, dy] of [[11, 11], [T - 11, 11], [11, T - 11], [T - 11, T - 11]]) bolt(c, x + dx, y + dy, 2.4);
    const roll = rng();
    if (roll < .08) { c.fillStyle = '#04050a'; c.fillRect(x + 22, y + 22, T - 44, T - 44); for (let i = 28; i < T - 28; i += 11) { c.fillStyle = tube(c, y + i, 6, '#39425a'); c.fillRect(x + 24, y + i, T - 48, 6); } if (rng() < .5) { Art.glow(c, x + T / 2, y + T / 2, 70, A.accent, .28); lamp(x + T / 2, y + T / 2, 150, A.accent); } }
    else if (roll < .16) { c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3; for (let i = 30; i < T - 30; i += 14) { c.beginPath(); c.moveTo(x + i, y + 30); c.lineTo(x + i - 10, y + T - 30); c.stroke(); } }
  }
  for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${rng() < .5 ? '255,255,255' : '0,0,0'},${rr(.03, .14)})`; c.fillRect(rr(0, W), rr(0, H), rr(1, 3), rr(1, 2)); }
  c.lineWidth = 1; for (let i = 0; i < 260; i++) { const x = rr(0, W), y = rr(0, H), a = rr(0, TAU), l = rr(8, 46); c.strokeStyle = `rgba(210,225,255,${rr(.03, .1)})`; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
  for (let i = 0; i < 80; i++) { const x = rr(0, W), y = rr(0, H), r = rr(30, 140), g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, i % 4 ? 'rgba(0,0,0,.4)' : 'rgba(120,70,30,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  // centre feature
  c.save(); c.translate(W / 2, H / 2);
  const ring = (r, w, col, al) => { c.globalAlpha = al; c.strokeStyle = col; c.lineWidth = w; circle(c, 0, 0, r); c.stroke(); c.globalAlpha = 1; };
  if (id === 'reactor') {
    ring(262, 26, '#05080f', .9); ring(262, 6, A.accent, .5); ring(276, 2, '#9fb6d8', .3); ring(130, 34, '#05080f', .85); ring(130, 5, A.accent2, .55);
    for (let i = 0; i < 8; i++) { c.save(); c.rotate(i * TAU / 8 + .2); limb(c, 150, -11, 370, 22, '#27384c', 9); c.fillStyle = A.accent; c.globalAlpha = .55; c.fillRect(160, -2, 350, 3); c.restore(); }
    Art.glow(c, 0, 0, 300, A.accent, .2); lamp(W / 2, H / 2, 520, A.accent);
  } else if (id === 'factory') {
    for (const y of [-340, 340]) { c.fillStyle = '#030207'; c.fillRect(-820, y - 52, 1640, 104); for (let x = -800; x < 800; x += 44) { c.fillStyle = tube(c, y - 42, 84, '#2a2438'); c.fillRect(x, y - 42, 34, 84); } limb(c, -820, y - 58, 1640, 12, '#4a4062', 4); limb(c, -820, y + 46, 1640, 12, '#4a4062', 4); for (let x = -700; x <= 700; x += 350) { lens(c, x, y - 52, 3, A.accent2, 8); lamp(W / 2 + x, H / 2 + y, 190, A.accent2); } }
  } else {
    ring(232, 22, '#05060a', .6); c.setLineDash([42, 28]); ring(232, 8, '#d79a2c', .45); c.setLineDash([]); ring(214, 2, '#9fb6d8', .25); ring(70, 3, A.accent, .3);
  }
  c.restore();
  // heavy cables
  for (let i = 0; i < 9; i++) {
    const side = i % 2, x0 = side ? rr(100, W - 100) : (rng() < .5 ? 0 : W), y0 = side ? (rng() < .5 ? 0 : H) : rr(100, H - 100);
    const x1 = x0 + rr(-380, 380), y1 = y0 + rr(-380, 380), mx = (x0 + x1) / 2 + rr(-200, 200), my = (y0 + y1) / 2 + rr(-200, 200);
    const path = (dx, dy) => { c.beginPath(); c.moveTo(x0 + dx, y0 + dy); c.quadraticCurveTo(mx + dx, my + dy, x1 + dx, y1 + dy); };
    c.lineCap = 'round'; path(5, 9); c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 11; c.stroke(); path(0, 0); c.strokeStyle = '#141925'; c.lineWidth = 9; c.stroke(); path(-1, -2.5); c.strokeStyle = 'rgba(160,185,230,.22)'; c.lineWidth = 2; c.stroke();
  }
  for (let i = 0; i < 110; i++) { // flat debris
    c.save(); c.translate(rr(50, W - 50), rr(50, H - 50)); c.rotate(rr(0, TAU)); c.globalAlpha = .6;
    const k = rng();
    if (k < .33) { const s = rr(5, 11); c.strokeStyle = '#4c566d'; c.lineWidth = 4; circle(c, 0, 0, s); c.stroke(); for (let j = 0; j < 6; j++) { c.rotate(TAU / 6); c.fillStyle = '#4c566d'; c.fillRect(s, -2, 4, 4); } }
    else if (k < .66) limb(c, -rr(8, 24), -3, rr(20, 50), 6, '#414b63', 3);
    else { ngon(c, 3, rr(6, 15), 0); paint(c, steel(c, 14, '#343d52')); }
    c.restore();
  }
  // machinery around the edge, drawn with a visible front face so it stands up from the floor
  const hulk = (x, y) => {
    const w = rr(80, 180), h = rr(50, 100), lift = rr(16, 40);
    c.save(); c.translate(x, y); c.rotate(rr(-.3, .3));
    Art.shadow(c, 20, lift * .4, Math.max(w, h) * .55);
    rrect(c, -w / 2, -h / 2 + lift * .2, w, h, 9); paint(c, '#0a0d15', '#03040a', 2);
    rrect(c, -w / 2, -h / 2 - lift * .6, w, h, 9); const g = c.createLinearGradient(-w / 2, -h / 2 - lift, w / 2, h / 2); g.addColorStop(0, '#4a5670'); g.addColorStop(.45, '#2a3246'); g.addColorStop(1, '#131825'); paint(c, g, '#03040a', 1.5);
    c.fillStyle = 'rgba(200,220,255,.2)'; c.fillRect(-w / 2 + 7, -h / 2 - lift * .6 + 1, w - 14, 1.5);
    c.translate(0, -lift * .6);
    for (let j = 0; j < 3; j++) { rrect(c, rr(-w / 2 + 6, w / 2 - 36), rr(-h / 2 + 6, h / 2 - 20), rr(14, 30), rr(7, 13), 2); paint(c, '#111622', 'rgba(170,190,230,.2)', 1); }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) bolt(c, sx * (w / 2 - 9), sy * (h / 2 - 9), 2);
    if (rng() < .45) { const fx = rr(-w / 5, w / 5), fr = rr(14, 24); circle(c, fx, 0, fr); paint(c, '#0b0e17', '#59657f', 3); for (let j = 0; j < 5; j++) { c.save(); c.translate(fx, 0); c.rotate(j * TAU / 5); limb(c, 3, -3, fr - 6, 6, '#353f56', 3); c.restore(); } }
    const lit = rng() < .65, lx = rr(-w / 3, w / 3), col = rng() < .6 ? A.accent : A.accent2;
    if (lit) { lens(c, lx, h / 2 - 9, 2.5, col, 7); Art.glow(c, lx, h / 2 + 8, 70, col, .35); }
    c.restore();
    if (lit) lamp(x + lx, y + h / 2, 230, col);
  };
  for (let x = 40; x < W; x += 140) { hulk(x + rr(-30, 30), rr(0, 35)); hulk(x + rr(-30, 30), H - rr(0, 35)); }
  for (let y = 140; y < H - 100; y += 120) { hulk(rr(0, 35), y); hulk(W - rr(0, 35), y); }
  // boundary rail
  c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 9; c.strokeRect(70, 74, W - 140, H - 140);
  c.strokeStyle = '#2d364b'; c.lineWidth = 6; c.strokeRect(70, 70, W - 140, H - 140);
  c.strokeStyle = A.accent; c.globalAlpha = .75; c.lineWidth = 1.5; c.setLineDash([26, 18]); c.strokeRect(70, 70, W - 140, H - 140); c.setLineDash([]); c.globalAlpha = 1;
  for (const [x, y] of [[70, 70], [W - 70, 70], [70, H - 70], [W - 70, H - 70]]) { lens(c, x, y, 6, A.accent, 9); lamp(x, y, 340, A.accent); }
  return cv;
};
})();
