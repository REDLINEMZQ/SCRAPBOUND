'use strict';
// Player chassis artwork. Every class has its own silhouette, legs, back gear, weapon and face.
(() => {
const U = SB.util, D = SB.data, TAU = U.TAU, Art = SB.art;
const { mix, steel, tube, circle, rrect, ngon, paint, limb, bolt, rim, lens } = Art.kit;

const hsl = (h, s, l) => {
  const f = n => { const k = (n + h / 30) % 12, v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(v * 255).toString(16).padStart(2, '0'); };
  return '#' + f(0) + f(8) + f(4);
};
// Animated skins step through a fixed set of hues so the gradient and glow caches stay small.
Art.skinColors = (skin, t) => {
  if (!skin.anim) return skin;
  const step = Math.floor(t * 7) % 24, [from, span] = skin.anim;
  const hue = (from + (span >= 360 ? step * 15 : (step < 12 ? step : 24 - step) / 12 * span)) % 360;
  return { c1: hsl(hue, .95, .62), c2: hsl((hue + 50) % 360, .8, .28), glow: hsl((hue + 20) % 360, 1, .72), trim: '#ffffff' };
};

const poly = (c, pts) => { c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.closePath(); };
const line = (c, pts, color, w) => { c.beginPath(); pts.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(); };
const neon = (c, pts, color, w = 1.6) => { line(c, pts, color + '55', w * 3); line(c, pts, color, w); line(c, pts, '#ffffffaa', w * .35); };
const zap = (c, x0, y0, x1, y1, color, seed) => {
  const pts = [[x0, y0]];
  for (let i = 1; i < 5; i++) { const k = i / 5, j = Math.sin(seed * 13.7 + i * 5.1) * 4; pts.push([x0 + (x1 - x0) * k + j * .4, y0 + (y1 - y0) * k + j]); }
  pts.push([x1, y1]); neon(c, pts, color, 1.1);
};
const foot = (c, x, y, w, h, base) => { rrect(c, x - w / 2, y, w, h, [h * .5, h * .5, 2, 2]); paint(c, steel(c, w * .7, base, x, y + h / 2)); };
const thigh = (c, x, y, x2, y2, w, base) => { line(c, [[x, y], [x2, y2]], '#05070c', w + 2); line(c, [[x, y], [x2, y2]], base, w); line(c, [[x - w * .2, y], [x2 - w * .2, y2]], mix(base, .35), w * .25); };

/* Each chassis: body outline, then optional back, legs, detail and weapon painters.
   k = { c, r, t, hi, lo, glow, trim, move, stride, recoil } */
const CHASSIS = {
  scout: { // slim courier: swept fins, heel thrusters, teardrop shell
    headY: -.66, headW: 1.08, headH: .8, width: .72, muzzle: 1.82,
    legs(k) { const { c, r, stride, hi, lo, glow, move } = k; for (const s of [-1, 1]) { const fy = r * .86 + s * stride * .6; thigh(c, s * r * .3, r * .45, s * r * .6, r * .62 + s * stride * .4, r * .2, '#3b4560'); thigh(c, s * r * .6, r * .62 + s * stride * .4, s * r * .46, fy, r * .15, hi); foot(c, s * r * .5, fy - 2, r * .42, r * .26, lo); if (move) Art.glow(c, s * r * .5, fy + r * .25, r * .4, glow, .8); } },
    back(k) { const { c, r, hi, glow, t } = k; for (const s of [-1, 1]) { const f = Math.sin(t * 5 + s) * r * .05; poly(c, [[s * r * .35, -r * .25], [s * r * 1.42, -r * 1.02 + f], [s * r * 1.12, -r * .42 + f], [s * r * .55, r * .2]]); paint(c, steel(c, r, hi, s * r * .8, -r * .5)); neon(c, [[s * r * .5, -r * .3], [s * r * 1.32, -r * .94 + f]], glow, 1.2); } },
    outline(c, r) { c.beginPath(); c.moveTo(0, -r * .8); c.bezierCurveTo(r * .95, -r * .75, r * .72, r * .25, 0, r * .84); c.bezierCurveTo(-r * .72, r * .25, -r * .95, -r * .75, 0, -r * .8); c.closePath(); },
    detail(k) { const { c, r, trim } = k; neon(c, [[-r * .52, -r * .34], [0, r * .02], [r * .52, -r * .34]], trim, 1.3); },
    weapon(k) { const { c, r, hi, glow, recoil: rc } = k; limb(c, r * .42 - rc, -4.5, r * .75, 9, '#3a435a', 4); poly(c, [[r * .9 - rc, -5], [r * 1.75 - rc, -2.5], [r * 1.75 - rc, 2.5], [r * .9 - rc, 5]]); paint(c, tube(c, -5, 10, hi)); c.fillStyle = glow; c.fillRect(r - rc, -1, r * .7, 2); }
  },
  tank: { // wide hex hull, treads, shoulder drums, twin cannon
    headY: -.56, headW: 1, headH: .7, width: 1.12, muzzle: 1.95,
    legs(k) { const { c, r, t, move, glow } = k; for (const s of [-1, 1]) { const x = s * r * 1.02 - r * .32; rrect(c, x, -r * .2, r * .64, r * 1.38, r * .26); paint(c, tube(c, -r * .2, r * 1.38, '#2a3040'), '#05070c', 1.6); c.fillStyle = 'rgba(170,190,225,.34)'; for (let i = 0; i < 5; i++) c.fillRect(x + 1.5, -r * .14 + ((i * 6 + t * (move ? 40 : 0)) % (r * 1.2)), r * .64 - 3, 2); lens(c, s * r * 1.02, r * .98, 1.8, glow, 4); } },
    back(k) { const { c, r, lo } = k; rrect(c, -r * .85, -r * 1.02, r * 1.7, r * .7, 5); paint(c, steel(c, r, lo, 0, -r * .7)); for (const s of [-1, 1]) limb(c, s * r * .5 - 4, -r * 1.22, 8, r * .3, '#2c3346', 2); },
    outline(c, r) { poly(c, [[-r * .6, -r * .74], [r * .6, -r * .74], [r * 1.02, -r * .2], [r * .72, r * .74], [-r * .72, r * .74], [-r * 1.02, -r * .2]]); },
    detail(k) { const { c, r, hi, glow, trim } = k; for (const s of [-1, 1]) { circle(c, s * r * .98, -r * .42, r * .42); paint(c, steel(c, r * .46, hi, s * r * .98, -r * .42), '#05070c', 1.6); circle(c, s * r * .98, -r * .42, r * .2); paint(c, '#0a0d15', trim, 1.4); Art.glow(c, s * r * .98, -r * .42, r * .42, glow, .45); } for (let i = -2; i <= 2; i++) { c.fillStyle = i % 2 ? '#10131c' : trim; poly(c, [[i * r * .2 - r * .09, r * .74], [i * r * .2 + r * .03, r * .6], [i * r * .2 + r * .13, r * .6], [i * r * .2 + r * .01, r * .74]]); c.fill(); } },
    weapon(k) { const { c, r, skin, recoil: rc } = k; limb(c, r * .4 - rc, -9, r * .72, 18, '#3a435a', 5); for (const y of [-8, 2]) { limb(c, r * 1.02 - rc, y, r * .72, 6, '#59657e', 2); limb(c, r * 1.66 - rc, y - 1, r * .22, 8, skin.c1, 2); } }
  },
  engineer: { // boxy service unit: crane arm, tool belt, hard-hat dome
    headY: -.66, headW: 1.12, headH: .82, width: .9, muzzle: 1.85,
    legs(k) { const { c, r, stride, lo } = k; for (const s of [-1, 1]) { const x = s * r * .48, y = r * .55 + s * stride * .7; limb(c, x - 4, y, 8, r * .36, '#39425a', 3); foot(c, x, y + r * .28, r * .56, r * .32, lo); } },
    back(k) { const { c, r, t, lo, glow } = k; rrect(c, -r * .95, -r * .9, r * .72, r * 1.2, 5); paint(c, steel(c, r, lo, -r * .6, -r * .3)); const sw = Math.sin(t * 2) * r * .08; thigh(c, -r * .62, -r * .7, -r * 1.34, -r * 1.14 + sw, 5, '#d8962f'); thigh(c, -r * 1.34, -r * 1.14 + sw, -r * 1.12, -r * 1.66 + sw, 4, '#e8b04a'); line(c, [[-r * 1.25, -r * 1.86 + sw], [-r * 1.12, -r * 1.66 + sw], [-r * .92, -r * 1.8 + sw]], '#aeb9ca', 2.6); circle(c, -r * 1.34, -r * 1.14 + sw, 3.4); paint(c, '#1a1f2c', glow); },
    outline(c, r) { rrect(c, -r * .84, -r * .74, r * 1.68, r * 1.54, [6, 6, 10, 10]); },
    detail(k) { const { c, r, trim, glow } = k; rrect(c, -r * .84, r * .5, r * 1.68, r * .22, 1); paint(c, '#1a1f2c'); for (let i = -2; i <= 2; i++) { rrect(c, i * r * .3 - r * .09, r * .48, r * .18, r * .34, 2); paint(c, i % 2 ? '#d8962f' : '#2f9cc4'); } for (const s of [-1, 1]) neon(c, [[s * r * .62, -r * .6], [s * r * .62, r * .3]], trim, 1.2); Art.glow(c, r * .45, -r * .3, r * .3, glow, .8); },
    weapon(k) { const { c, r, skin, glow, t, recoil: rc } = k; limb(c, r * .42 - rc, -6.5, r * .75, 13, '#3a435a', 4); limb(c, r * 1.1 - rc, -5, r * .46, 10, skin.c1, 3); for (const s of [-1, 1]) line(c, [[r * 1.52 - rc, s * 4], [r * 1.86 - rc, s * 6], [r * 1.98 - rc, s * 2.5]], '#aeb9ca', 2.4); Art.glow(c, r * 1.8 - rc, 0, 5 + Math.sin(t * 20) * 2, glow, .9); }
  },
  phantom: { // assassin: tattered energy scarf, blade shoulders, needle legs
    headY: -.7, headW: .98, headH: .84, width: .6, muzzle: 2.1,
    legs(k) { const { c, r, stride, hi } = k; for (const s of [-1, 1]) { const ky = r * .66 + s * stride * .5, fy = r * 1.04 + s * stride * .5; thigh(c, s * r * .24, r * .4, s * r * .66, ky, r * .16, '#2a3046'); thigh(c, s * r * .66, ky, s * r * .4, fy, r * .11, hi); poly(c, [[s * r * .28, fy - 2], [s * r * .72, fy + 2], [s * r * .34, fy + 3]]); paint(c, '#c8d4e8'); } },
    back(k) { const { c, r, t, glow, trim, move } = k; for (const [s, col, len] of [[-1, glow, 2.2], [1, trim, 1.8]]) { const a = Math.sin(t * (move ? 11 : 3) + s) * r * .22; c.beginPath(); c.moveTo(s * r * .2, -r * .55); c.quadraticCurveTo(s * r * 1.3, -r * .5 + a, s * r * len * .8, r * .6 - a); c.lineTo(s * r * len * .5, r * .32); c.lineTo(s * r * len * .46, r * .8 + a * .5); c.quadraticCurveTo(s * r * .7, r * .1, s * r * .15, 0); c.closePath(); const g = c.createLinearGradient(0, -r * .6, s * r * len, r); g.addColorStop(0, col + 'ee'); g.addColorStop(1, col + '22'); c.fillStyle = g; c.fill(); Art.glow(c, s * r * len * .7, r * .4, r * .6, col, .35); } },
    outline(c, r) { poly(c, [[0, -r * .72], [r * .72, -r * .46], [r * .34, r * .3], [0, r * .82], [-r * .34, r * .3], [-r * .72, -r * .46]]); },
    detail(k) { const { c, r, hi, glow, trim } = k; for (const s of [-1, 1]) { poly(c, [[s * r * .5, -r * .5], [s * r * 1.22, -r * .86], [s * r * .82, -r * .14]]); paint(c, steel(c, r, hi, s * r * .8, -r * .5)); neon(c, [[s * r * .62, -r * .5], [s * r * 1.14, -r * .8]], trim, 1); } neon(c, [[0, -r * .5], [0, r * .66]], glow, 1); },
    weapon(k) { const { c, r, glow, recoil: rc } = k; limb(c, r * .4 - rc, -4, r * .72, 8, '#262d42', 4); poly(c, [[r * 1.05 - rc, -5], [r * 2.15 - rc, -1], [r * 1.05 - rc, 2]]); paint(c, tube(c, -5, 7, '#dfe8f8')); neon(c, [[r * 1.1 - rc, 2.6], [r * 2.05 - rc, 0]], glow, 1.2); }
  },
  lancer: { // tall marksman: digitigrade legs, sensor mast, long rail
    headY: -.82, headW: .92, headH: .76, width: .7, muzzle: 2.55,
    legs(k) { const { c, r, stride, hi, lo } = k; for (const s of [-1, 1]) { const ky = r * .58 + s * stride * .5, fy = r * 1.08 + s * stride * .6; thigh(c, s * r * .34, r * .3, s * r * .86, ky, r * .22, hi); thigh(c, s * r * .86, ky, s * r * .5, fy, r * .14, '#48536e'); circle(c, s * r * .86, ky, r * .13); paint(c, '#1a1f2c', hi); foot(c, s * r * .54, fy - 2, r * .5, r * .2, lo); } },
    back(k) { const { c, r, t, lo, glow, trim } = k; limb(c, -r * .72, -r * .88, r * .36, r * .9, lo, 3); line(c, [[-r * .54, -r * .85], [-r * .9, -r * 1.86]], '#8b96ad', 2.4); poly(c, [[-r * .9, -r * 2.06], [-r * .7, -r * 1.86], [-r * .9, -r * 1.66], [-r * 1.1, -r * 1.86]]); paint(c, '#0b0e17', trim, 1.3); Art.glow(c, -r * .9, -r * 1.86, r * .5, glow, .6 + Math.sin(t * 6) * .3); },
    outline(c, r) { poly(c, [[-r * .66, -r * .84], [r * .66, -r * .84], [r * .5, -r * .1], [r * .34, r * .72], [-r * .34, r * .72], [-r * .5, -r * .1]]); },
    detail(k) { const { c, r, hi, trim, glow } = k; for (const s of [-1, 1]) { rrect(c, s * r * .72 - r * .19, -r * .84, r * .38, r * .62, 4); paint(c, steel(c, r * .5, hi, s * r * .72, -r * .55)); c.fillStyle = trim; c.fillRect(s * r * .72 - 1, -r * .74, 2, r * .4); } for (let i = 0; i < 3; i++) neon(c, [[-r * .18, r * (.02 + i * .14) - r * .02], [r * .18, r * (.02 + i * .14) - r * .02]], glow, .8); },
    weapon(k) { const { c, r, t, glow, skin, recoil: rc } = k; limb(c, r * .3 - rc, -7, r * .72, 14, '#3a435a', 4); for (const y of [-6, 3]) limb(c, r * .9 - rc, y, r * 1.62, 3.5, '#8b96ad', 1.5); neon(c, [[r - rc, 0], [r * 2.4 - rc, 0]], glow, 1.3); for (let i = 0; i < 3; i++) { const x = r * (1.15 + i * .46) - rc; rrect(c, x, -7.5, 4, 15, 1.5); paint(c, skin.c1); Art.glow(c, x + 2, 0, 6, glow, (Math.floor(t * 8) + i) % 3 ? .3 : .9); } }
  },
  tesla: { // spherical capacitor with two arcing coil towers, hover ring instead of legs
    headY: -.6, headW: .98, headH: .76, width: .86, muzzle: 1.85,
    legs(k) { const { c, r, t, glow, trim } = k; const y = r * 1.02 + Math.sin(t * 5) * 1.5; Art.glow(c, 0, y, r, glow, .7); for (const [w, col, o] of [[.82, glow, 0], [.5, trim, 5]]) { c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.ellipse(0, y + o, r * w, r * w * .26, 0, 0, TAU); c.stroke(); } },
    back(k) { const { c, r, t, glow, hi } = k; for (const s of [-1, 1]) { thigh(c, s * r * .5, -r * .3, s * r * 1.08, -r * 1.16, 5, '#4a546c'); for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(s * r * (.72 + i * .13), -r * (.62 + i * .2), r * .24 - i, r * .09, s * .6, 0, TAU); paint(c, '#c8813a'); } circle(c, s * r * 1.1, -r * 1.26, r * .24); paint(c, steel(c, r * .28, hi, s * r * 1.1, -r * 1.26)); Art.glow(c, s * r * 1.1, -r * 1.26, r * .62, glow, .7); } if (Math.sin(t * 9) > -.35) zap(c, -r * 1.02, -r * 1.34, r * 1.02, -r * 1.34, glow, Math.floor(t * 18)); },
    outline(c, r) { c.beginPath(); c.arc(0, 0, r * .86, 0, TAU); },
    detail(k) { const { c, r, t, glow, trim } = k; c.strokeStyle = trim; c.lineWidth = 2; c.beginPath(); c.ellipse(0, r * .08, r * .86, r * .3, 0, 0, Math.PI); c.stroke(); for (let i = 0; i < 3; i++) { const a = t * 4 + i * TAU / 3; zap(c, 0, r * .34, Math.cos(a) * r * .62, r * .34 + Math.sin(a) * r * .34, glow, Math.floor(t * 14) + i); } },
    weapon(k) { const { c, r, t, glow, recoil: rc } = k; limb(c, r * .42 - rc, -5.5, r * .72, 11, '#3a435a', 4); for (let i = 0; i < 3; i++) { rrect(c, r * (1.02 + i * .2) - rc, -7 + i, 4, 14 - i * 2, 2); paint(c, '#c8813a'); } for (const s of [-1, 1]) line(c, [[r * 1.6 - rc, s * 3], [r * 1.9 - rc, s * 6]], '#aeb9ca', 2.2); zap(c, r * 1.9 - rc, -6, r * 1.9 - rc, 6, glow, Math.floor(t * 20)); Art.glow(c, r * 1.8 - rc, 0, 9, glow, .8); }
  },
  inferno: { // furnace brawler: barrel body, glowing grille, exhaust stacks, wide nozzle
    headY: -.66, headW: 1.02, headH: .74, width: .96, muzzle: 1.88,
    legs(k) { const { c, r, stride, lo } = k; for (const s of [-1, 1]) { const x = s * r * .55, y = r * .5 + s * stride * .6; thigh(c, s * r * .42, r * .42, x, y + r * .3, r * .3, '#39425a'); foot(c, x, y + r * .24, r * .62, r * .36, lo); } },
    back(k) { const { c, r, t, lo, glow } = k; for (const s of [-1, 1]) { limb(c, s * r * .76 - r * .18, -r * 1.3, r * .36, r * 1.1, lo, 3); rrect(c, s * r * .76 - r * .23, -r * 1.36, r * .46, r * .14, 2); paint(c, '#1a1f2c'); for (let i = 0; i < 3; i++) { const p = (t * 1.3 + i / 3 + (s > 0 ? .17 : 0)) % 1; Art.glow(c, s * r * .76 + Math.sin(p * 9 + i) * 3, -r * 1.4 - p * r * .9, r * .3 * (1 - p) + 2, glow, 1 - p); } } },
    outline(c, r) { c.beginPath(); c.moveTo(-r * .66, -r * .74); c.lineTo(r * .66, -r * .74); c.quadraticCurveTo(r * 1.12, 0, r * .66, r * .78); c.lineTo(-r * .66, r * .78); c.quadraticCurveTo(-r * 1.12, 0, -r * .66, -r * .74); c.closePath(); },
    detail(k) { const { c, r, t, glow, trim } = k; for (const y of [-r * .42, r * .66]) line(c, [[-r * .84, y], [r * .84, y]], '#1a1f2c', 4); rrect(c, -r * .5, r * .04, r, r * .56, 5); paint(c, '#140804', trim, 1.3); Art.glow(c, 0, r * .34, r * .9, glow, .75 + Math.sin(t * 11) * .2); },
    grille(k) { const { c, r } = k; for (let i = -2; i <= 2; i++) { c.fillStyle = '#0a0d15'; c.fillRect(i * r * .19 - 1, r * .08, 2.4, r * .48); } },
    weapon(k) { const { c, r, t, skin, glow, recoil: rc } = k; circle(c, r * .62 - rc, 8, r * .26); paint(c, steel(c, r * .3, skin.c2, r * .62 - rc, 8)); limb(c, r * .42 - rc, -7, r * .8, 14, '#3a435a', 4); poly(c, [[r * 1.15 - rc, -6], [r * 1.78 - rc, -10], [r * 1.78 - rc, 10], [r * 1.15 - rc, 6]]); paint(c, tube(c, -10, 20, skin.c1)); Art.glow(c, r * 1.84 - rc, 0, 7 + Math.sin(t * 17) * 2, glow, .95); }
  }
};
Art.chassis = Object.keys(CHASSIS);

/* ---------- cosmetic armor and head pieces ---------- */
function armorBack({ c, r, t, glow, trim }, shape) {
  if (shape === 'wings') for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const f = Math.sin(t * 4 - i * .6) * r * .12, tip = [s * r * (2.05 - i * .28), -r * (1.15 - i * .55) + f];
    poly(c, [[s * r * .4, -r * .4 + i * r * .2], tip, [s * r * .6, -r * .08 + i * r * .26]]); c.fillStyle = (i % 2 ? trim : glow) + '99'; c.fill(); neon(c, [[s * r * .4, -r * .4 + i * r * .2], tip], i % 2 ? trim : glow, 1.1);
  }
  if (shape === 'cape') { const w = Math.sin(t * 6) * r * .2; poly(c, [[-r * .6, -r * .5], [r * .6, -r * .5], [r * 1.25 + w, r * 1.15], [r * .45, r * .9 - w * .5], [0, r * 1.25 + w * .4], [-r * .45, r * .9 + w * .5], [-r * 1.25 + w, r * 1.15]]); const g = c.createLinearGradient(0, -r * .5, 0, r * 1.2); g.addColorStop(0, trim); g.addColorStop(1, glow); c.fillStyle = g; c.fill(); Art.glow(c, 0, r, r * 1.3, glow, .3); }
}
function armorFront({ c, r, t, hi, glow, trim }, shape, w) {
  const x = r * w;
  if (shape === 'pads') for (const s of [-1, 1]) { rrect(c, s * x - 8, -r * .7, 16, 14, [8, 8, 3, 3]); paint(c, steel(c, 10, hi, s * x, -r * .7 + 7)); c.fillStyle = trim; c.fillRect(s * x - 5, -r * .7 + 10, 10, 1.6); bolt(c, s * x, -r * .7 + 6); }
  if (shape === 'spikes') for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const y = -r * .55 + i * r * .34; poly(c, [[s * x * .86, y - 4], [s * (x + r * (.62 - i * .1)), y - r * .24], [s * x * .86, y + 4]]); paint(c, steel(c, r, '#9aa6b8', s * x, y)); }
  if (shape === 'ring') { c.lineCap = 'round'; for (let i = 0; i < 3; i++) { const a = t * 1.5 + i * TAU / 3; c.strokeStyle = i === 1 ? trim : glow; c.lineWidth = 2.5; c.beginPath(); c.arc(0, 0, r * 1.45, a, a + 1.2); c.stroke(); Art.glow(c, Math.cos(a + 1.2) * r * 1.45, Math.sin(a + 1.2) * r * 1.45, 7, glow); } }
  if (shape === 'rockets') for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { c.save(); c.translate(s * (x + 2 + i * r * .22), -r * .3 - i * r * .16); c.rotate(s * (.3 + i * .18)); rrect(c, -4.5, -r * .62, 9, r * .78, 3); paint(c, steel(c, r * .6, i ? '#4fd8ff' : '#ff4fd8', 0, -r * .3)); poly(c, [[-5.5, -r * .62], [0, -r * .92], [5.5, -r * .62]]); c.fillStyle = '#ffd23d'; c.fill(); Art.glow(c, 0, r * .2, 7 + Math.sin(t * 18 + i + s) * 2, '#ffb43d', .9); c.restore(); }
  if (shape === 'titan') for (const s of [-1, 1]) { c.save(); c.translate(s * x, -r * .45); c.rotate(s * .4); rrect(c, -9, -9, 18, 20, [7, 7, 3, 3]); paint(c, steel(c, 12, '#9a6636'), '#ffb43d', 1.2); bolt(c, 0, -2); bolt(c, 0, 5); c.restore(); }
  if (shape === 'crystal') for (let i = 0; i < 6; i++) { const a = t * .9 + i * TAU / 6, px = Math.cos(a) * r * 1.6, py = Math.sin(a) * r * .75 - r * .1, h = r * (.3 + (i % 3) * .07), col = i % 2 ? trim : glow; Art.glow(c, px, py, h * 2, col, .6); poly(c, [[px, py - h], [px + h * .42, py], [px, py + h], [px - h * .42, py]]); c.fillStyle = col; c.fill(); c.fillStyle = '#ffffffaa'; poly(c, [[px, py - h], [px, py + h], [px - h * .42, py]]); c.fill(); }
}

function face({ c, r, t, glow, trim }, kind, optic, lx, ly, w, h) {
  if (optic) return lens(c, lx * 1.3, ly, r * .16, glow, 4);
  const socket = (x, y, sw, sh, rad) => { rrect(c, x, y, sw, sh, rad); paint(c, '#04060b', 'rgba(190,205,230,.3)', 1); };
  if (kind === 'phantom') { for (const s of [-1, 1]) neon(c, [[s * r * .34 + lx, ly - r * .12], [s * r * .08 + lx, ly + r * .04]], glow, 2); Art.glow(c, lx, ly, r * .7, glow, .5); }
  else if (kind === 'lancer') { socket(-w * .42 + lx, -r * .09 + ly, w * .84, r * .17, 2); neon(c, [[-w * .34 + lx, ly], [w * .34 + lx, ly]], glow, 1.2); lens(c, lx * 2.2, ly, r * .1, trim, 4); }
  else if (kind === 'tesla') { for (const s of [-1, 1]) lens(c, s * r * .2 + lx, ly, r * .12, glow, 4); line(c, [[-r * .08 + lx, ly], [r * .08 + lx, ly]], '#aab6cc', 1.6); }
  else if (kind === 'inferno') { socket(-w * .4 + lx, -r * .2 + ly, w * .8, r * .34, 3); poly(c, [[-r * .3 + lx, ly - r * .12], [lx, ly + r * .02], [r * .3 + lx, ly - r * .12], [r * .24 + lx, ly + r * .08], [-r * .24 + lx, ly + r * .08]]); c.fillStyle = glow; c.fill(); Art.glow(c, lx, ly, r * .8, glow, .7); }
  else if (kind === 'engineer') { socket(-w * .42 + lx, -r * .18 + ly, w * .84, r * .34, r * .16); for (const s of [-1, 1]) { rrect(c, s * r * .19 + lx - r * .09, ly - r * .1, r * .18, r * .18 * (Math.sin(t * .8) > .97 ? .25 : 1), 2); c.fillStyle = glow; c.fill(); Art.glow(c, s * r * .19 + lx, ly, r * .36, glow, .7); } }
  else {
    const tall = kind === 'tank' ? r * .09 : r * .14;
    socket(-w * .42 + lx, -r * .17 + ly, w * .84, r * .3, kind === 'tank' ? 1 : r * .15);
    const g = c.createLinearGradient(-w * .36, 0, w * .36, 0); g.addColorStop(0, mix(glow, -.3)); g.addColorStop(U.clamp(.5 + lx / r, 0, 1), '#ffffff'); g.addColorStop(1, mix(glow, -.3));
    rrect(c, -w * .33 + lx, -tall / 2 - r * .02 + ly, w * .66, tall, 2); c.fillStyle = g; c.fill(); Art.glow(c, lx, ly, r * .75, glow, .7);
  }
}

function headPiece({ c, r, t, hi, glow, trim }, shape, top) {
  if (shape === 'antenna') { const ax = r * .5 + Math.sin(t * 3) * 2; c.strokeStyle = '#aab6cc'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(r * .3, top); c.quadraticCurveTo(r * .34, top - r * .45, ax, top - r * .73); c.stroke(); lens(c, ax, top - r * .73, 2.2, '#ff4d5e', 5); }
  if (shape === 'horns') for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * r * .26, top + 1); c.quadraticCurveTo(s * r * .85, top - r * .18, s * r * .92, top - r * .58); c.lineTo(s * r * .56, top + r * .18); paint(c, steel(c, r * .8, '#aeb9ca', s * r * .5, top - r * .2)); }
  if (shape === 'halo') { const y = top - r * .36 + Math.sin(t * 2) * 1.5; c.strokeStyle = glow; c.lineWidth = 2.5; c.beginPath(); c.ellipse(0, y, r * .55, r * .17, 0, 0, TAU); c.stroke(); Art.glow(c, 0, y, r * .8, glow, .55); }
  if (shape === 'ears') for (const s of [-1, 1]) { poly(c, [[s * r * .16, top + 2], [s * r * .56, top - r * .56], [s * r * .6, top + r * .2]]); paint(c, steel(c, r * .6, hi, s * r * .42, top - r * .14)); poly(c, [[s * r * .3, top], [s * r * .52, top - r * .34], [s * r * .52, top + r * .06]]); c.fillStyle = trim; c.fill(); Art.glow(c, s * r * .46, top - r * .14, r * .4, trim, .65); }
  if (shape === 'fin') for (let i = 0; i < 5; i++) { const x = (i - 2) * r * .18, h = r * (.62 - Math.abs(i - 2) * .12) + Math.sin(t * 9 + i) * r * .06; poly(c, [[x - r * .1, top + 3], [x + r * .02, top - h], [x + r * .1, top + 3]]); c.fillStyle = i % 2 ? trim : glow; c.fill(); Art.glow(c, x, top - h * .5, r * .3, i % 2 ? trim : glow, .7); }
  if (shape === 'crown') { const y = top - r * .1 + Math.sin(t * 2.5) * 1.5; poly(c, [[-r * .5, y], [-r * .56, y - r * .46], [-r * .26, y - r * .22], [0, y - r * .6], [r * .26, y - r * .22], [r * .56, y - r * .46], [r * .5, y]]); paint(c, steel(c, r * .7, '#ffd23d', 0, y - r * .25), '#7a5214', 1.2); ['#ff5ad1', '#5ef2ff', '#9dff5a'].forEach((col, i) => lens(c, (i - 1) * r * .28, y - r * .1, 1.8, col, 4)); }
  if (shape === 'party') { const y = top + 2; poly(c, [[-r * .34, y], [r * .03, y - r * .86], [r * .38, y]]); paint(c, steel(c, r * .7, '#ff4fd8', 0, y - r * .4), '#4a0f3c', 1.2); c.strokeStyle = '#ffd23d'; c.lineWidth = 2; for (let i = 1; i < 4; i++) { const k = i / 4; line(c, [[-r * .34 * (1 - k) + r * .03 * k, y - r * .86 * k], [r * .38 * (1 - k) + r * .03 * k, y - r * .86 * k - r * .06]], '#ffd23d', 1.8); } lens(c, r * .03, y - r * .9, 2.6, '#5ef2ff', 5); }
  if (shape === 'tophat') { const y = top + 1; rrect(c, -r * .36, y - r * .62, r * .72, r * .62, 3); paint(c, steel(c, r * .7, '#232844', 0, y - r * .35), '#05060c', 1.4); c.fillStyle = '#ffd23d'; c.fillRect(-r * .36, y - r * .2, r * .72, r * .11); rrect(c, -r * .58, y - r * .06, r * 1.16, r * .13, 4); paint(c, steel(c, r * .5, '#232844', 0, y), '#05060c', 1.2); Art.glow(c, 0, y - r * .15, r * .5, '#ffd23d', .35); }
  if (shape === 'clock') { const y = top - r * .3 + Math.sin(t * 2.2) * 1.5; c.save(); c.translate(0, y); c.rotate(t * .7); for (let i = 0; i < 10; i++) { c.rotate(TAU / 10); c.fillStyle = '#ffd23d'; c.fillRect(r * .3, -2.5, r * .14, 5); } c.restore(); circle(c, 0, y, r * .33); paint(c, steel(c, r * .5, '#ffe9a8', 0, y), '#7a5214', 1.4); line(c, [[0, y], [0, y - r * .25]], '#3a2408', 2); line(c, [[0, y], [-r * .09, y - r * .2]], '#3a2408', 2.4); Art.glow(c, 0, y, r * .8, '#ffd23d', .5); }
  if (shape === 'phones') { c.strokeStyle = '#aab6cc'; c.lineWidth = 2.6; c.beginPath(); c.ellipse(0, top + r * .36, r * .66, r * .5, 0, Math.PI, TAU); c.stroke(); for (const s of [-1, 1]) { rrect(c, s * r * .66 - r * .15, top + r * .2, r * .3, r * .46, 5); paint(c, steel(c, r * .3, trim, s * r * .66, top + r * .42)); Art.glow(c, s * r * .66, top + r * .42, r * .5 + Math.abs(Math.sin(t * 8)) * 3, glow, .55); } }
}

/* ---------- assembled robot ---------- */
Art.robot = (c, x, y, kind, look, o = {}) => {
  const R = D.robots[kind], ch = CHASSIS[kind], t = o.t || 0, aim = o.aim || 0;
  const skin = Art.skinColors(D.cosmeticById[look.skin], t), head = D.cosmeticById[look.head].shape, armor = D.cosmeticById[look.armor].shape;
  const r = R.radius, bob = Math.sin(t * (o.move ? 14 : 3)) * (o.move ? 1.6 : .8);
  const hi = o.flash ? '#ffffff' : skin.c1, lo = o.flash ? '#ffc8c8' : skin.c2, glow = skin.glow, trim = skin.trim || glow;
  const k = { c, r, t, hi, lo, glow, trim, skin, move: o.move, stride: o.move ? Math.sin(t * 14) * 4 : 0, recoil: (o.recoil || 0) * 6 };
  c.save(); c.translate(x, y); if (o.scale) c.scale(o.scale, o.scale);
  Art.shadow(c, 0, 0, r);
  Art.glow(c, 0, r * .8, r * 1.8, glow, .26); // light spilling onto the floor
  ch.legs(k);
  c.translate(0, bob - 3);
  armorBack(k, armor);
  ch.back(k);
  ch.outline(c, r); paint(c, steel(c, r, hi), 'rgba(3,4,9,.9)', 1.6);
  c.save(); ch.outline(c, r); c.clip(); // two-tone lower shell and a gloss streak
  const sk = c.createLinearGradient(0, r * .1, 0, r); sk.addColorStop(0, mix(lo, .14)); sk.addColorStop(1, mix(lo, -.5));
  c.fillStyle = sk; c.beginPath(); c.ellipse(0, r * 1.04, r * 1.3, r * .76, 0, 0, TAU); c.fill();
  c.strokeStyle = trim; c.lineWidth = 1.3; c.beginPath(); c.ellipse(0, r * 1.04, r * 1.3, r * .76, 0, 0, TAU); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.16)'; poly(c, [[-r, -r * .2], [-r * .1, -r], [r * .16, -r], [-r, r * .1]]); c.fill();
  c.restore();
  ch.detail(k);
  rim(c, r * .86, glow, .7);
  if (kind !== 'inferno') { circle(c, 0, r * .34, r * .25); paint(c, '#080b12', 'rgba(200,215,240,.3)', 1); lens(c, 0, r * .34, r * .14 + Math.sin(t * 4) * .4, glow, 5); } else ch.grille(k);
  armorFront(k, armor, ch.width);
  c.save(); c.rotate(aim); // weapon arm
  circle(c, r * .42, 0, r * .26); paint(c, steel(c, r * .3, '#4a546c', r * .42, 0));
  ch.weapon(k);
  const tip = r * ch.muzzle - k.recoil;
  Art.glow(c, tip, 0, 7 + (o.recoil || 0) * 15, glow, .8);
  if (o.recoil > .45) Art.flare(c, tip, 0, 36 * o.recoil, glow, o.recoil);
  c.restore();
  // head
  c.translate(Math.cos(aim) * 2.5, r * ch.headY + Math.sin(aim) * 2);
  const w = r * ch.headW, hh = r * ch.headH, top = -hh * .56;
  c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(0, hh * .48, w * .4, r * .13, 0, 0, TAU); c.fill();
  const shell = () => {
    if (kind === 'tank') rrect(c, -w / 2, top, w, hh, [5, 5, 3, 3]);
    else if (kind === 'phantom') poly(c, [[-w * .5, -hh * .16], [-w * .26, top], [0, top - r * .24], [w * .26, top], [w * .5, -hh * .16], [w * .24, hh * .42], [-w * .24, hh * .42]]);
    else if (kind === 'lancer') poly(c, [[-w * .5, -hh * .36], [0, top], [w * .5, -hh * .36], [w * .36, hh * .44], [-w * .36, hh * .44]]);
    else if (kind === 'inferno') poly(c, [[-w * .36, top], [w * .36, top], [w * .52, hh * .1], [w * .36, hh * .46], [-w * .36, hh * .46], [-w * .52, hh * .1]]);
    else if (kind === 'tesla') { c.beginPath(); c.ellipse(0, 0, w * .5, hh * .54, 0, 0, TAU); }
    else rrect(c, -w / 2, top, w, hh, kind === 'engineer' ? [hh * .6, hh * .6, 4, 4] : [r * .46, r * .46, r * .2, r * .2]);
  };
  shell(); paint(c, steel(c, r * .75, hi), 'rgba(3,4,9,.9)', 1.5);
  if (kind === 'engineer') { rrect(c, -w * .58, top + hh * .2, w * 1.16, hh * .14, 2); paint(c, steel(c, r * .7, '#ffc23d', 0, top + hh * .25)); }
  if (kind === 'scout') for (const s of [-1, 1]) { circle(c, s * w * .5, 0, r * .17); paint(c, steel(c, r * .2, lo, s * w * .5, 0), trim, 1.2); }
  c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-w * .28, top + hh * .14); c.quadraticCurveTo(-w * .04, top + hh * .04, w * .16, top + hh * .1); c.stroke();
  face(k, kind, head === 'optic', Math.cos(aim) * r * .14, Math.sin(aim) * r * .08 - r * .01, w, hh);
  headPiece(k, head, top);
  c.restore();
};
})();
