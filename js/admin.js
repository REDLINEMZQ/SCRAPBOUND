'use strict';
// Admin panel. The passcode is stored only as a salted, slow hash. This keeps casual players out; it is
// not real security, because anyone who knows how to use browser developer tools can edit a web game.
(() => {
const U = SB.util, D = SB.data, h = U.el;
const DEFAULT = { salt: 'b96eac5ceb798e2e', hash: 'a02ce436e9db10fc638a955cbed5088ece52b7a236c244011448ae3a7e549804' };
const ROUNDS = 150000;
const A = SB.admin = { unlocked: false, god: false, oneHit: false, freeDash: false };
let fails = 0, waitUntil = 0, wasPaused = false;

A.hashCode = async (code, salt) => {
  const enc = new TextEncoder(), key = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: ROUNDS }, key, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
};
A.check = async code => {
  const cfg = window.SB_CONFIG || {}, set = cfg.adminHash && cfg.adminSalt ? { salt: cfg.adminSalt, hash: cfg.adminHash } : DEFAULT;
  return await A.hashCode(code.trim().toUpperCase(), set.salt) === set.hash;
};
A.active = () => A.god || A.oneHit || A.freeDash;
A.lock = () => { A.unlocked = A.god = A.oneHit = A.freeDash = false; };

// called every simulation step
A.apply = g => {
  if (!A.active() || g.net === 'guest') return;
  g.cheated = true;
  const p = g.players[g.meIndex];
  if (A.freeDash) p.dashCd = 0;
  if (A.god && !p.down) p.hp = p.maxHp;
};

const run = () => SB.game.mode === 'play' && SB.game.state && !SB.game.state.over ? SB.game.state : null;
const cheat = (fn, msg) => () => { const g = run(); if (!g || g.net === 'guest') return; g.cheated = true; fn(g, g.players[g.meIndex]); if (msg) SB.toast(msg); };

function jumpTo(g, wave) {
  wave = U.clamp(Math.floor(wave) || 1, 1, D.arenas[g.arena].waves);
  Object.assign(g, { enemies: [], queue: [], bullets: [], zones: [], delayed: [], wave: wave - 1, phase: 'break', breakT: .6 });
  SB.toast('Jumping to wave ' + wave);
}
function spawn(type) {
  return cheat((g, p) => {
    const a = U.rand(U.TAU), boss = !!D.bosses[type];
    SB.enemies.spawn(type, U.clamp(p.x + Math.cos(a) * 320, 140, g.W - 140), U.clamp(p.y + Math.sin(a) * 320, 140, g.H - 140), g.hpMult * (boss ? .6 : 1), g.dmgMult);
    if (g.phase === 'break') { g.phase = 'fight'; if (!g.wave) g.wave = 1; }
  }, 'Spawned ' + (D.enemies[type] || D.bosses[type]).name);
}
function give(key, n) { return () => { SB.save.data[key] += n; SB.save.write(); SB.toast('+' + U.fmt(n) + ' ' + key); }; }

A.close = () => {
  const el = document.querySelector('.overlay.admin'); if (!el) return false;
  el.remove();
  const g = run(); if (g) g.paused = wasPaused; else if (SB.game.mode === 'menu') SB.ui.refresh();
  return true;
};
A.toggle = () => {
  if (A.close()) return;
  const g = run(); if (g) { wasPaused = g.paused; g.paused = true; }
  const body = h('div', { class: 'panel dialog wide', role: 'dialog', 'aria-label': 'Admin panel' });
  document.getElementById('app').append(h('div', { class: 'overlay admin' }, body));
  A.unlocked ? panel(body) : gate(body);
};

const btn = (label, onclick, cls = 'small') => h('button', { type: 'button', class: 'btn ' + cls, onclick }, label);
function gate(body) {
  const input = h('input', { type: 'password', maxlength: 64, placeholder: 'Passcode', 'aria-label': 'Admin passcode', autocomplete: 'off' });
  const note = h('p', { class: 'muted', 'aria-live': 'polite' }, 'Enter the admin passcode.');
  const submit = async e => {
    e.preventDefault();
    if (Date.now() < waitUntil) { note.textContent = 'Too many tries. Wait ' + Math.ceil((waitUntil - Date.now()) / 1000) + ' seconds.'; return; }
    note.textContent = 'Checking…';
    let ok = false;
    try { ok = await A.check(input.value); } catch { note.textContent = 'This page cannot check passcodes. Open the game over https.'; return; }
    if (ok) { A.unlocked = true; fails = 0; panel(body); return; }
    if (++fails % 5 === 0) waitUntil = Date.now() + 30000;
    note.textContent = 'Wrong passcode.'; input.value = ''; SB.audio.play('deny');
  };
  body.replaceChildren(h('h2', {}, 'Admin access'), note, h('form', { class: 'postrow', onsubmit: submit }, input, h('button', { class: 'btn primary', type: 'submit' }, 'Unlock')), h('div', { class: 'row end' }, btn('Close', A.close, 'ghost')));
  input.focus();
}

function panel(body) {
  const g = run(), d = SB.save.data, guest = g?.net === 'guest';
  const group = (title, ...kids) => h('section', {}, h('h3', {}, title), h('div', { class: 'row' }, kids));
  const toggle = (label, key) => { const b = btn(label + ': ' + (A[key] ? 'ON' : 'OFF'), () => { A[key] = !A[key]; b.textContent = label + ': ' + (A[key] ? 'ON' : 'OFF'); b.classList.toggle('primary', A[key]); }, 'small' + (A[key] ? ' primary' : '')); return b; };
  const waveIn = h('input', { type: 'number', min: 1, max: 20, value: g ? Math.min(20, g.wave + 1) : 5, 'aria-label': 'Wave number', class: 'num' });
  const sections = [
    group('Cheat toggles', toggle('God mode', 'god'), toggle('One-hit kills', 'oneHit'), toggle('Free dash', 'freeDash'))
  ];
  if (g && !guest) sections.push(
    group('This run',
      btn('Full heal', cheat((g, p) => { p.hp = p.maxHp; p.shield = p.maxShield; p.down = false; }, 'Healed')),
      btn('Level up', cheat(g => SB.game.addXp(g.xpNeed - g.xp), 'Level up queued. Close the panel to choose.')),
      btn('+500 run scrap', cheat(() => SB.game.addScrap(500), '+500 scrap')),
      btn('Charge ultimate', cheat((g, p) => { p.ult.t = 0; p.ult.charge = 100; }, 'Ultimate ready: press V')),
      btn('Destroy all enemies', cheat((g, p) => { g.queue = []; for (const e of [...g.enemies]) if (!e.dead) SB.enemies.kill(e, p); g.bullets = []; }, 'Arena cleared'))),
    group('Waves', waveIn, btn('Jump to wave', cheat(g => jumpTo(g, +waveIn.value)))),
    group('Spawn', ...[...Object.keys(D.enemies), ...Object.keys(D.bosses)].map(t => btn((D.enemies[t] || D.bosses[t]).name.replace('THE ', ''), spawn(t)))),
    group('Give ability (replaces the last when full)', ...Object.values(D.abilities).map(a => btn([SB.icon(a.id), a.name], cheat((g, p) => {
      if (SB.abil.get(p, a.id)) { if (!SB.abil.levelUp(p, a.id)) { const got = SB.abil.get(p, a.id); if (!got.evo) { got.evo = true; SB.toast(a.evo[0]); } } else SB.toast(a.name + ' level up'); }
      else { if (!SB.abil.add(p, a.id)) SB.abil.replace(p, p.abil.length - 1, a.id); SB.toast('Equipped ' + a.name); }
    })))),
    group('Boss and elites',
      btn('+5 tech points', cheat((g, p) => { p.tp += 5; }, '+5 tech points')),
      btn('Boss salvage', cheat(g => { g.loot++; }, 'Close the panel to choose.')),
      btn('Spawn elite', cheat((g, p) => { const e = SB.enemies.spawn('scrapper', U.clamp(p.x + 260, 100, g.W - 100), p.y, g.hpMult, g.dmgMult); SB.waves.makeElite(e); if (g.phase === 'break') { g.phase = 'fight'; if (!g.wave) g.wave = 1; } }, 'Elite spawned'))),
    group('Give upgrade', ...D.upgrades.map(u => btn([SB.icon(u.id), u.name], cheat((g, p) => {
      if ((p.upgrades[u.id] || 0) >= u.max) return SB.toast(u.name + ' is maxed');
      p.upgrades[u.id] = (p.upgrades[u.id] || 0) + 1; u.apply(p); SB.toast(u.name + ' x' + p.upgrades[u.id]);
    })))));
  else sections.push(h('p', { class: 'muted' }, guest ? 'Only the co-op host can use run cheats.' : 'Start a run to get wave, spawn and upgrade cheats. Press the ` key during a run.'));
  sections.push(group('Profile (saved on this device)',
    btn('+5,000 scrap', give('scrap', 5000)), btn('+500 cores', give('cores', 500)),
    btn('Unlock robots and arenas', () => { d.adminUnlock = true; SB.save.write(); SB.toast('All robots and arenas unlocked'); }),
    btn('Own all cosmetics', () => { d.owned = D.cosmetics.map(c => c.id); SB.save.write(); SB.toast('All cosmetics added'); }),
    btn('Finish daily quests', () => { for (const q of d.daily.quests) q.progress = D.dailyPool.find(p => p.id === q.id).goal; SB.save.write(); SB.toast('Daily quests ready to claim'); })));
  body.replaceChildren(h('h2', {}, 'Admin panel'), h('p', { class: 'warn' }, 'A run that uses any cheat cannot be posted to the leaderboard.'), ...sections,
    h('div', { class: 'row end' }, btn('Lock admin', () => { A.lock(); A.close(); }, 'ghost'), btn('Close', A.close, 'primary')));
}
})();
