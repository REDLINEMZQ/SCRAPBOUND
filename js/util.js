'use strict';
const SB = window.SB = { VERSION: '1.5.0' };
const U = SB.util = {
  TAU: Math.PI * 2,
  clamp: (v, a, b) => v < a ? a : v > b ? b : v,
  lerp: (a, b, t) => a + (b - a) * t,
  rand: (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a),
  irand: (a, b) => Math.floor(U.rand(a, b + 1)),
  pick: a => a[Math.floor(Math.random() * a.length)],
  dist2: (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2,
  angle: (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax),
  angDiff: (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)),
  fmtTime: s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`,
  fmt: n => Math.floor(n).toLocaleString('en-US'),
  seeded(seed) { // small deterministic RNG for daily content
    let h = 2166136261;
    for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => { h += 0x6D2B79F5; let t = Math.imul(h ^ h >>> 15, 1 | h); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  },
  today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; },
  // DOM builder. Strings always become text nodes, so names from other players are never parsed as HTML.
  el(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const k in attrs || {}) {
      const v = attrs[k];
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (k === 'style') e.style.cssText = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
    return e;
  }
};
