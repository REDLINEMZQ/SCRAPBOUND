'use strict';
// Boss drawing. Poses come from the boss state, smoothed values from SB.boss.visual (e.vis).
(() => {
const U = SB.util, D = SB.data, TAU = U.TAU, Art = SB.art;
const { steel, tube, circle, rrect, ngon, paint, limb, bolt, rim, lens } = Art.kit;

// Menu previews pass a bare object, so every field has a resting default.
const read = (b, t) => {
  const state = b.state || 'move', k = b.dur ? Math.min(1, (b.t || 0) / b.dur) : 0;
  const v = b.vis || { open: 0, arms: 1, reach: 0, smoke: [] };
  const phase = b.phase || 1;
  return { state, k, v, phase, col: SB.boss.info[b.type].colors[phase - 1], flash: b.flash > 0, r: D.bosses[b.type].r,
    crit: b.maxHp > 1 && b.hp > 0 && b.hp < b.maxHp * .12, dead: state === 'dying', dim: state === 'stagger' ? .35 + .3 * (Math.sin(t * 30) > 0) : 1 };
};
const cracks = (c, r, color, n, t) => {
  c.save(); c.strokeStyle = color; c.lineWidth = 2.4; c.lineCap = 'round'; c.globalAlpha *= .65 + .35 * Math.sin(t * 9);
  for (let i = 0; i < n; i++) { const a = i * 2.39; c.beginPath(); c.moveTo(Math.cos(a) * r * .2, Math.sin(a) * r * .2); c.lineTo(Math.cos(a + .25) * r * .55, Math.sin(a + .25) * r * .55); c.lineTo(Math.cos(a - .1) * r * .9, Math.sin(a - .1) * r * .9); c.stroke(); }
  c.restore();
};
const flames = (c, x, y, s, t, i) => {
  for (let j = 0; j < 3; j++) { const f = (t * 2.4 + j / 3 + i * .37) % 1; Art.glow(c, x + Math.sin(t * 9 + j * 2 + i) * 4, y - f * s * 2.4, s * (1.3 - f), j % 2 ? '#ffb43d' : '#ff4a2a', 1 - f); }
};

function titan(c, b, t, s) {
  const { r, col, flash, phase, state, k, v } = s, dying = s.dead ? k : 0, white = x => flash ? Art.mix(x, .28) : x; // a lift, not a white-out: bosses are hit constantly
  const face = b.face === undefined ? Math.PI / 2 : b.face;
  c.rotate(face);
  // treads
  for (const side of [-1, 1]) {
    const off = dying > .55 ? (dying - .55) * 70 : 0, y = side * (r * .86 + off);
    rrect(c, -r * .92, y - 19, r * 1.65, 38, 14); paint(c, tube(c, y - 19, 38, '#343c50'), '#05070c', 2);
    c.fillStyle = 'rgba(175,190,220,.28)'; const roll = b.rushing || state === 'move' ? t * (b.rushing ? 160 : 30) : 0;
    for (let i = 0; i < 8; i++) c.fillRect(-r * .86 + ((i * 13 + roll) % (r * 1.48)), y - 15, 3, 30);
  }
  // exhaust stacks rise once the armour is purged
  if (phase > 1) for (const side of [-1, 1]) {
    const up = state === 'shift' && phase === 2 ? U.clamp((k - .5) * 3, 0, 1) : 1;
    limb(c, -r * (.72 + .4 * up), side * r * .42 - 9, r * .5, 18, '#59637a', 6); Art.glow(c, -r * (.72 + .4 * up), side * r * .42, 16 + phase * 4, col, .8 * s.dim);
    if (phase === 3) flames(c, -r * 1.15, side * r * .42, 16, t, side);
  }
  // hull
  rrect(c, -r * .78, -r * .72, r * 1.5, r * 1.44, 18); paint(c, steel(c, r, white(phase === 3 ? '#6e3326' : '#8f5c34')), '#2a170a', 2);
  if (phase === 1) {
    rrect(c, -r * .62, -r * .56, r * .96, r * 1.12, 10); paint(c, steel(c, r * .8, white('#6d4326')), 'rgba(255,180,61,.45)', 1);
    c.save(); rrect(c, -r * .74, -r * .5, 16, r, 3); c.clip(); for (let i = -6; i <= 6; i++) { c.fillStyle = i % 2 ? '#14171f' : '#e3b02b'; c.beginPath(); c.moveTo(-r * .76, i * 10); c.lineTo(-r * .76 + 20, i * 10 - 12); c.lineTo(-r * .76 + 20, i * 10 - 2); c.lineTo(-r * .76, i * 10 + 10); c.fill(); } c.restore();
  } else {
    // bare frame with glowing vents
    for (let i = -3; i <= 3; i++) { c.fillStyle = '#12090a'; c.fillRect(-r * .58, i * 14 - 4, r * .62, 8); c.fillStyle = col; c.globalAlpha = (.5 + .4 * Math.sin(t * 6 + i)) * s.dim; c.fillRect(-r * .55, i * 14 - 2, r * .56, 4); c.globalAlpha = 1; }
  }
  for (const i of [-1, 1]) for (let j = 0; j < 4; j++) bolt(c, -r * .5 + j * r * .27, i * r * .63, 2.6);
  if (phase === 3 || dying > .15) cracks(c, r * .8, dying > .6 ? '#ffffff' : '#ff7a2d', 5 + Math.floor(dying * 6), t);
  // arms
  const reach = v.reach, fold = v.arms;
  for (const side of [-1, 1]) {
    c.save(); c.translate(r * .25, side * r * .72);
    let a = side * (.25 - reach * (reach < 0 ? -.55 : .42)) + side * (1 - fold) * 2.1;
    if (state === 'stagger') a = side * 1.15 + Math.sin(t * 22 + side) * .05;
    if (b.atk === 'scrapfall' && (state === 'wind' || state === 'act')) a = side * (1.05 + Math.sin(t * 14) * .18);
    if (dying > .3) { const f = Math.min(1, (dying - .3) * 2.2); c.translate(f * 18, side * f * 55); a += side * f * 1.6; }
    c.rotate(a);
    const x = reach > 0 ? reach * 16 : reach * 10;
    limb(c, 0, -12, r * .98 + x, 24, '#464f66', 9); limb(c, 8, -5, r * .5, 10, '#8b96ad', 4); circle(c, 4, 0, 14); paint(c, steel(c, 15, '#59637a', 4, 0));
    const fx = r * .74 + x;
    if (phase > 1) { c.save(); c.translate(fx + 44, 0); c.rotate(t * (state === 'act' ? 26 : 9) * side); c.fillStyle = white('#7f8aa0'); c.beginPath(); for (let q = 0; q < 24; q++) { const rr = q % 2 ? 25 : 35, ang = q / 24 * TAU; c.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr); } c.fill(); c.restore(); }
    rrect(c, fx, -26, 42, 52, 12); paint(c, steel(c, 36, white(phase === 3 ? '#8a4a44' : '#6c768d'), fx + 21, 0), '#05070c', 2); c.fillStyle = col; c.fillRect(fx + 33, -18, 4, 36); Art.glow(c, fx + 36, 0, 22 + (b.atk === 'slam' && state === 'wind' ? 22 * k : 0), col, .35 * s.dim);
    c.restore();
  }
  // furnace
  const open = Math.max(v.open, phase === 3 ? .75 : 0, dying), cx = r * .12, hot = r * (.33 + open * .12);
  circle(c, cx, 0, hot); paint(c, '#100904', 'rgba(255,190,110,.6)', 3);
  for (let i = 0; i < 6; i++) { c.save(); c.translate(cx, 0); c.rotate(t * (2 + phase) + i * TAU / 6); c.fillStyle = 'rgba(255,170,80,.4)'; c.fillRect(hot * .42, -2, hot * .42, 4); c.restore(); }
  lens(c, cx, 0, r * (.13 + open * .09 + dying * .12), dying > .7 ? '#ffe9a8' : col, 6 * s.dim);
  // furnace doors slide apart
  for (const side of [-1, 1]) { if (open > .97) continue; c.save(); c.beginPath(); c.arc(cx, 0, hot, 0, TAU); c.clip(); c.fillStyle = white('#39415a'); const gap = open * hot; c.fillRect(cx - hot, side < 0 ? -hot - gap : gap, hot * 2, hot * .42); c.restore(); }
  if (phase === 3 && !s.dead) for (let i = 0; i < 3; i++) flames(c, Math.cos(i * 2.1) * r * .5, Math.sin(i * 2.1) * r * .5, 13, t, i);
  c.rotate(-face);
  rim(c, r * .9, col, .6);
}

function warden(c, b, t, s) {
  const { r, col, flash, phase, state, k, v } = s, dying = s.dead ? k : 0, white = x => flash ? Art.mix(x, .28) : x;
  const a = b.face || 0, hover = state === 'stagger' ? 9 : Math.sin(t * 2.2) * 5;
  c.translate(0, hover);
  const assemble = state === 'enter' ? (1 - k) ** 2 * 520 : 0;
  const coreScale = state === 'enter' ? U.clamp((k - .45) * 1.8, 0, 1) : dying > .65 ? Math.max(.08, 1 - (dying - .65) * 2.6) : 1;
  // shield plates: 6 whole, then two rings of broken ones
  const count = phase === 1 ? 6 : phase === 2 ? 12 : 9;
  const spread = v.open * 26 + (state === 'wind' ? 14 : 0) + (1 - v.arms) * 18 + assemble;
  c.strokeStyle = col + '55'; c.lineWidth = 1; circle(c, 0, 0, r + 27 + spread * .4); c.stroke();
  for (let i = 0; i < count; i++) {
    const lost = dying > 0 ? U.clamp((dying - i / count * .5) * 3, 0, 1) : 0;
    if (lost >= 1) continue;
    const dir = phase > 1 && i % 2 ? -1 : 1, wob = phase === 3 ? Math.sin(t * 9 + i * 3) * 9 : 0;
    const d = r + (phase > 1 && i % 2 ? 46 : 27) + spread + wob + lost * 260, ang = t * .7 * phase * dir + i * TAU / count + (dir < 0 ? .3 : 0);
    c.save(); c.globalAlpha *= 1 - lost; c.translate(Math.cos(ang) * d, Math.sin(ang) * d); c.rotate(ang + lost * 5 + (state === 'stagger' ? Math.sin(t * 13 + i) * .4 : 0));
    if (phase === 1) { rrect(c, -8, -18, 16, 36, 9); paint(c, steel(c, 18, white('#384a68')), col, 1.2); c.fillStyle = col; c.fillRect(-2, -10, 3, 20); }
    else { c.beginPath(); c.moveTo(phase === 3 ? 24 : 12, 0); c.lineTo(-4, 9); c.lineTo(-10, 0); c.lineTo(-4, -9); c.closePath(); paint(c, steel(c, 16, white(phase === 3 ? '#6a3560' : '#4a3d78')), col, 1.4); }
    Art.glow(c, 0, 0, 20, col, .45 * s.dim); c.restore();
  }
  c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = 3; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(0, 0, r + 7 + v.open * 8, -t * (1 + phase * .6) + i * TAU / 4, -t * (1 + phase * .6) + i * TAU / 4 + .9); c.stroke(); }
  if (coreScale <= 0) return;
  c.save(); c.scale(coreScale, coreScale);
  if (phase === 3) for (let i = 0; i < 10; i++) { c.save(); c.rotate(i * TAU / 10 - t * .4); const len = r + 16 + Math.sin(t * 8 + i * 2) * 7; c.beginPath(); c.moveTo(r * .6, -8); c.lineTo(len, 0); c.lineTo(r * .6, 8); c.closePath(); paint(c, steel(c, r, white('#7a2f68'), r * .8, 0), col, 1); c.restore(); }
  const body = r * (phase === 3 ? .84 : 1);
  ngon(c, phase === 1 ? 10 : phase === 2 ? 8 : 7, body, t * .2 * phase); paint(c, steel(c, body, white(phase === 1 ? '#57688a' : phase === 2 ? '#584c86' : '#6b3a66')), '#070b14', 2);
  ngon(c, 10, body * .84, t * .2); paint(c, steel(c, body * .9, '#2b374f'), col + '88', 1);
  for (let i = 0; i < 10; i++) bolt(c, Math.cos(t * .2 + i * TAU / 10) * body * .92, Math.sin(t * .2 + i * TAU / 10) * body * .92, 2.2);
  if (phase > 1 || dying > .1) cracks(c, body * .85, dying > .5 ? '#ffffff' : col, phase * 2 + Math.floor(dying * 6), t);
  // iris opens during recovery and at higher phases
  const iris = body * (.5 + v.open * .18 + (phase - 1) * .05);
  ngon(c, 6, iris, -t * .5); paint(c, '#070b14', col, 1.6);
  const flicker = s.dead ? (Math.sin(t * (20 + dying * 60)) > -.3 ? 1 : .15) : s.dim;
  c.globalAlpha *= Math.max(.2, flicker);
  const jx = phase === 3 ? U.rand(-2, 2) : 0;
  lens(c, Math.cos(a) * 9 + jx, Math.sin(a) * 9, r * (.24 + v.open * .1 + (state === 'wind' ? k * .1 : 0)), col, 5);
  Art.flare(c, Math.cos(a) * 9, Math.sin(a) * 9, r * (2.6 + (phase - 1) * .5), col, .45 + Math.sin(t * 5) * .2);
  c.restore();
  if (dying > .65) Art.glow(c, 0, 0, r * (1 + (dying - .65) * 7), '#ffffff', U.clamp((dying - .65) * 2.6, 0, 1));
  rim(c, r * coreScale, col);
}

Art.bossBodies = { titan, warden };
Art.bossKit = { cracks, flames };

Art.boss = (c, b, t) => {
  const s = read(b, t), { r, col, state, k, v } = s;
  c.save(); c.translate(b.x, b.y);
  // entrance: the Titan drops from above onto its own shadow
  const fall = state === 'enter' && b.type === 'titan' ? (1 - k * k) : 0;
  Art.shadow(c, 0, 8, r * 1.25 * (1 - fall * .6));
  if (state === 'enter') { c.strokeStyle = col; c.lineWidth = 3; c.globalAlpha = .4 + .5 * k; circle(c, 0, 0, r * (2.6 - 1.4 * k)); c.stroke(); c.globalAlpha = 1; Art.flare(c, 0, 0, r * 7, col, k); }
  Art.glow(c, 0, r * .3, r * (2.6 + (s.phase - 1) * .5), col, .2 + .06 * s.phase);
  if (state === 'dying') Art.glow(c, 0, 0, r * (2 + k * 3), k > .7 ? '#ffffff' : col, k * .7);
  c.save();
  if (fall) { c.translate(0, -fall * 620); c.scale(1 + fall * .5, 1 + fall * .5); }
  if (b.hurtT > 0) c.translate(U.rand(-3, 3), U.rand(-3, 3));
  if (state === 'dying') c.translate(U.rand(-1, 1) * k * 7, U.rand(-1, 1) * k * 7);
  if (state === 'shift') { const p = 1 + Math.sin(Math.min(1, k / .58) * Math.PI) * .16; c.scale(p, p); c.translate(U.rand(-3, 3), U.rand(-3, 3)); }
  if (state === 'wind' && b.type === 'titan') c.translate(U.rand(-1.5, 1.5), U.rand(-1.5, 1.5));
  (Art.bossBodies[b.type] || warden)(c, b, t, s);
  c.restore();
  if (state === 'shift') { // gathering light, then the burst
    const g = Math.min(1, k / .58); Art.glow(c, 0, 0, r * (1.5 + g * 2), '#ffffff', k < .58 ? g * .6 : Math.max(0, .9 - (k - .58) * 2.4));
    c.strokeStyle = col; c.lineWidth = 2; for (let i = 0; i < 3; i++) { const f = (t * 1.6 + i / 3) % 1; if (k < .58) { c.globalAlpha = f; circle(c, 0, 0, r + (1 - f) * 150); c.stroke(); } } c.globalAlpha = 1;
  }
  if (s.crit) { c.globalAlpha = .5 + .5 * Math.sin(t * 12); c.strokeStyle = '#ff2e3f'; c.lineWidth = 3; circle(c, 0, 0, r * 1.25); c.stroke(); c.globalAlpha = 1; Art.glow(c, 0, 0, r * 2, '#ff2e3f', .25 + .2 * Math.sin(t * 12)); }
  if (SB.boss.exposed(b)) { // the opening the player should use
    c.strokeStyle = '#ffe14d'; c.lineWidth = 3; c.setLineDash([14, 12]); c.lineDashOffset = -t * 50; circle(c, 0, 0, r + 44); c.stroke(); c.setLineDash([]); c.lineDashOffset = 0;
    if (state === 'stagger') for (let i = 0; i < 3; i++) { const a = t * 4 + i * TAU / 3; Art.shape(c, 'star', Math.cos(a) * r * .7, -r - 14 + Math.sin(a) * 10, 8, '#ffe14d'); }
    c.font = '700 13px "Chakra Petch", system-ui'; c.textAlign = 'center'; c.fillStyle = '#ffe14d'; c.fillText('EXPOSED', 0, -r - 56);
  }
  for (const p of v.smoke) { c.globalAlpha = Math.min(.42, p.t * .5); c.fillStyle = '#3a3f4d'; circle(c, p.x, p.y, p.s); c.fill(); }
  c.globalAlpha = 1;
  c.restore();
};

// Boss attack warnings and leftovers. Returns true when it drew the zone.
const lineFill = (c, x0, x1, w, color, alpha) => { c.globalAlpha = alpha; c.fillStyle = color; c.fillRect(x0, -w / 2, x1 - x0, w); c.globalAlpha = 1; };
Art.bossZone = (c, z, t) => {
  if (z.kind === 'beam') {
    c.save(); c.translate(z.x, z.y); c.rotate(z.a);
    if (z.t > z.fire) { // warning: thin line, filling band and arrows showing which way it will turn
      const f = 1 - (z.t - z.fire) / z.warn;
      lineFill(c, z.from, z.len, z.w, z.color, .08 + .14 * f);
      c.strokeStyle = z.color; c.lineWidth = 2; c.setLineDash([16, 12]); c.lineDashOffset = -t * 60; c.beginPath(); c.moveTo(z.from, 0); c.lineTo(z.len, 0); c.stroke(); c.setLineDash([]); c.lineDashOffset = 0;
      const dir = Math.sign(z.spin); for (let x = 190; x < z.len; x += 180) { c.beginPath(); c.moveTo(x - 12, dir * (z.w / 2 + 6)); c.lineTo(x, dir * (z.w / 2 + 24)); c.lineTo(x + 12, dir * (z.w / 2 + 6)); c.stroke(); }
    } else {
      const fade = Math.min(1, z.t * 5), wob = 1 + Math.sin(t * 50) * .12;
      c.globalCompositeOperation = 'lighter';
      lineFill(c, z.from, z.len, z.w * 1.5 * wob, z.color, .25 * fade); lineFill(c, z.from, z.len, z.w * .85, z.color, .85 * fade); lineFill(c, z.from, z.len, z.w * .3 * wob, '#ffffff', fade);
      Art.glow(c, z.from, 0, z.w * 2.2, z.color, fade); Art.glow(c, z.len, 0, z.w * 1.6, z.color, fade);
    }
    c.restore(); return true;
  }
  if (z.kind === 'burn') {
    const a = Math.min(1, z.t) * (z.t > z.max - .35 ? .35 : 1);
    Art.glow(c, z.x, z.y, z.r * 1.5, z.color, a * .7); c.globalAlpha = a * .5; c.strokeStyle = '#ffb43d'; c.lineWidth = 2; circle(c, z.x, z.y, z.r); c.stroke(); c.globalAlpha = 1;
    Art.glow(c, z.x + Math.sin(t * 7 + z.x) * 14, z.y - 8 + Math.cos(t * 9 + z.y) * 9, 16, '#ffd23d', a); return true;
  }
  if (z.kind === 'wreck') {
    c.save(); c.translate(z.x, z.y); c.globalAlpha = Math.min(1, z.t / 6);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, z.r * 2.4); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; circle(c, 0, 0, z.r * 2.4); c.fill();
    for (let i = 0; i < 11; i++) { const a = i * 2.4, d = z.r * (.3 + (i * .37) % 1.2); c.save(); c.translate(Math.cos(a) * d, Math.sin(a) * d); c.rotate(a * 3); if (z.style === 'titan') limb(c, -13, -5, 26 + i % 3 * 8, 10, '#4a3b36', 3); else { ngon(c, 3, 9 + i % 3 * 4, 0); paint(c, steel(c, 14, '#3a3560')); } c.restore(); }
    if (z.t > 30) Art.glow(c, 0, 0, z.r, z.style === 'titan' ? '#ff5a2a' : '#a77bff', (z.t - 30) / 10);
    c.restore(); return true;
  }
  return false;
};

// Extra animation on a warning circle: a missile in flight, falling scrap or an incoming strike.
Art.bossMarker = (c, z, t) => {
  const f = U.clamp(1 - z.t / z.max, 0, 1);
  if (z.missile) {
    const [sx, sy] = z.missile, at = q => [U.lerp(sx, z.x, q), U.lerp(sy, z.y, q) - Math.sin(q * Math.PI) * 240];
    const [x, y] = at(f), [px, py] = at(Math.max(0, f - .06));
    Art.glow(c, px, py, 22, '#ff7a2d', .9);
    c.save(); c.translate(x, y); c.rotate(Math.atan2(y - py, x - px)); limb(c, -13, -5, 22, 10, '#9aa6bd', 4); c.fillStyle = '#ff4d5e'; c.beginPath(); c.moveTo(9, -5); c.lineTo(18, 0); c.lineTo(9, 5); c.fill(); c.restore();
  } else if (z.fall) {
    const h = (1 - f * f) * 520;
    c.save(); c.translate(z.x, z.y - h); c.rotate(t * 4 + z.x); ngon(c, 5, 30, 0); paint(c, steel(c, 30, '#6b5448'), '#1a0f08', 2); limb(c, -34, -6, 68, 12, '#59637a', 4); c.restore();
  } else if (z.strike && f > .55) {
    const w = 6 + 26 * ((f - .55) / .45);
    const g = c.createLinearGradient(0, z.y - 420, 0, z.y); g.addColorStop(0, z.color + '00'); g.addColorStop(1, z.color + 'cc'); c.fillStyle = g; c.fillRect(z.x - w / 2, z.y - 420, w, 420);
  } else if (z.big) {
    c.strokeStyle = z.color; c.lineWidth = 3; for (let i = 0; i < 3; i++) { const q = 1 - (t * 1.4 + i / 3) % 1; c.globalAlpha = 1 - q; circle(c, z.x, z.y, z.r * q); c.stroke(); } c.globalAlpha = 1;
    c.font = '700 18px "Chakra Petch", system-ui'; c.textAlign = 'center'; c.fillStyle = '#ffffff'; c.fillText('GET CLEAR', z.x, z.y - z.r + 30);
  }
};
})();
