'use strict';
// In-run ability interface: HUD ability bar, choice cards, replacing, and the upgrade panel.
(() => {
const U = SB.util, D = SB.data, h = U.el, UI = SB.ui, A = SB.abil;
const icon = n => SB.icon(n);
const $ = id => document.getElementById(id);
const btn = (label, onclick, cls = '', extra = {}) => h('button', { type: 'button', class: 'btn ' + cls, onclick, ...extra }, label);
const keyName = code => code ? code.slice(3) : '';
let buttons = [], bar = null, slots = [], sig = '', ultEl = null, ult = null;

const pips = a => h('span', { class: 'pips' + (a.evo ? ' evo' : '') }, Array.from({ length: A.MAX }, (_, i) => h('i', { class: i < a.lv ? 'on' : '' })));

/* ---------- HUD ability bar ---------- */
function buildBar() {
  const p = SB.game.me();
  slots = [];
  const cells = Array.from({ length: p.slots }, (_, i) => {
    const a = p.abil[i];
    if (!a) return h('div', { class: 'aslot empty', 'data-tip': 'Empty ability slot' });
    const d = D.abilities[a.id], key = A.keyFor(p, a);
    const shade = h('i', { class: 'cool' }), secs = h('b', { class: 'secs' });
    const el = h('button', {
      type: 'button', class: `aslot ${d.type}${a.evo ? ' evolved' : ''}`, style: `--r:${a.evo ? '#ffd23d' : d.color}`,
      'data-tip': `${a.evo ? d.evo[0] : d.name} (level ${a.lv}). ${a.evo ? d.evo[1] : d.desc}`, 'aria-label': d.name,
      onmousedown: e => e.preventDefault(), onclick: () => d.type === 'active' ? SB.game.cast(i) : UI.toggleLoadout()
    }, icon(a.id), shade, secs, h('kbd', {}, key ? keyName(key) : 'AUTO'), pips(a));
    slots[i] = { el, shade, secs };
    return el;
  });
  const up = h('button', { type: 'button', class: 'aslot panelbtn' + (p.tp ? ' ready' : ''), 'data-tip': 'Upgrade panel (Tab or B)', onmousedown: e => e.preventDefault(), onclick: () => UI.toggleLoadout() },
    icon('settings'), h('kbd', {}, 'Tab'), p.tp ? h('em', {}, String(p.tp)) : null);
  bar.replaceChildren(...cells, up);
}
const signature = p => p.slots + '|' + p.tp + '|' + p.abil.map(a => a.id + a.lv + (a.evo ? '*' : '')).join();

const enter = UI.enterGame, hud = UI.hud;
UI.enterGame = () => {
  enter(); buttons = []; sig = '';
  bar = h('div', { class: 'abar' }); $('hud').append(bar);
  const d = SB.game.me().ult && D.robots[SB.game.me().kind].ult;
  const fill = h('i'), pct = h('b');
  ultEl = h('button', { type: 'button', class: 'ultbtn', style: `--u:${d.color}`, 'data-tip': `${d.name}: ${d.text}`, 'aria-label': 'Ultimate: ' + d.name, onmousedown: e => e.preventDefault(), onclick: () => SB.game.ult() },
    h('span', { class: 'ring' }, fill, pct), h('small', {}, d.name), h('kbd', {}, 'V'));
  ult = { fill, pct }; $('hud').append(ultEl);
};
UI.hud = () => {
  hud();
  const g = SB.game.state, p = SB.game.me();
  if (!bar) return;
  const u = p.ult, on = u.t > 0, v = on ? u.t / D.robots[p.kind].ult.dur : u.charge / 100;
  ult.fill.style.setProperty('--v', Math.round(U.clamp(v, 0, 1) * 100));
  const label = on ? 'ACTIVE' : u.charge >= 100 ? 'READY' : Math.floor(u.charge) + '%';
  if (ult.pct.textContent !== label) ult.pct.textContent = label;
  ultEl.classList.toggle('ready', !on && u.charge >= 100 && !p.down); ultEl.classList.toggle('on', on);
  const s = signature(p);
  if (s !== sig) { sig = s; buildBar(); if ($('loadout')) renderLoadout(); }
  p.abil.forEach((a, i) => {
    const c = slots[i]; if (!c || D.abilities[a.id].type !== 'active') return;
    const k = a.cd > 0 ? U.clamp(a.cd / A.maxCd(p, a), 0, 1) : 0;
    c.shade.style.height = k * 100 + '%';
    const txt = a.cd > 0 ? String(Math.ceil(a.cd)) : '';
    if (c.secs.textContent !== txt) c.secs.textContent = txt;
    c.el.classList.toggle('ready', !k && !p.down);
    c.el.classList.toggle('running', (a.id === 'overclock' && p.ocT > 0) || (a.id === 'aegis' && p.domeT > 0));
  });
  if (g.over) $('loadout')?.remove();
};

/* ---------- level-up and boss salvage ---------- */
function card(info, i, onclick) {
  return h('button', { type: 'button', class: 'upcard ' + info.kind, style: `--r:${info.color};--i:${i}`, onclick },
    h('span', { class: 'key' }, String(i + 1)), h('small', { class: 'rar' }, info.tag), h('span', { class: 'icon' }, icon(info.icon)), h('b', {}, info.title), h('p', {}, info.text),
    info.synergy?.length ? h('span', { class: 'syn' }, 'Synergy: ' + info.synergy.join(', ')) : null,
    h('small', {}, info.foot));
}
UI.showUpgrades = (options, kind = 'level') => {
  document.querySelector('.overlay.levelup')?.remove();
  $('loadout')?.remove(); if ($('tip')) $('tip').hidden = true;
  const g = SB.game.state, p = SB.game.me();
  const overlay = h('div', { class: 'overlay levelup ' + kind });
  const openedAt = performance.now();
  const early = () => performance.now() - openedAt < 350; // a held fire button must not pick a card
  const done = (id, slot) => {
    if (g.net === 'guest') SB.coop.pick(id, slot); else if (!SB.game.pick(g.meIndex, id, slot)) return;
    SB.audio.play('level');
    if (!overlay.isConnected) return;
    buttons = []; overlay.replaceChildren(h('h2', {}, 'INSTALLED'), h('p', { class: 'muted' }, 'Waiting for your partner…'));
  };
  const main = () => {
    buttons = options.map((id, i) => card(A.describe(p, id), i, () => {
      if (early()) return;
      if (id.startsWith('new:') && p.abil.length >= p.slots) replace(id); else done(id);
    }));
    overlay.replaceChildren(
      h('h2', {}, kind === 'boss' ? 'BOSS SALVAGE' : 'SYSTEM UPGRADE'),
      h('p', { class: 'muted' }, (kind === 'boss' ? 'Choose one. Boss rewards use no ability slot.' : `Abilities ${p.abil.length}/${p.slots}. Click a card or press 1, 2 or 3.`) + (g.net ? ' Your partner is choosing too.' : '')),
      h('div', { class: 'cards' }, buttons));
  };
  const replace = id => {
    buttons = [];
    const incoming = A.describe(p, id);
    let chosen = null;
    const detail = h('div', { class: 'panel replaceinfo' }, h('p', { class: 'muted' }, 'Select an equipped ability to inspect it.'));
    const confirm = btn('Replace', () => done(id, chosen), 'primary', { disabled: true });
    const list = h('div', { class: 'replacelist' }, p.abil.map((a, i) => {
      const d = D.abilities[a.id], name = a.evo ? d.evo[0] : d.name;
      const el = h('button', { type: 'button', class: 'aslot big', style: `--r:${a.evo ? '#ffd23d' : d.color}`, 'aria-label': name, onclick: () => {
        chosen = i; confirm.disabled = false; confirm.textContent = `Replace ${name} with ${incoming.title}`;
        for (const x of list.children) x.classList.toggle('sel', x === el);
        detail.replaceChildren(h('h3', {}, name), h('p', {}, d.desc), h('p', { class: 'muted' }, `Level ${a.lv}. You lose its levels${a.spent ? `, but get ${a.spent} tech point${a.spent > 1 ? 's' : ''} back` : ''}.`),
          h('ul', {}, d.levels.slice(0, a.lv).map(t => h('li', {}, t)), a.evo ? h('li', {}, d.evo[1]) : null),
          h('p', {}, 'Synergies lost: ' + (A.synergies(p).filter(s => s.a === a.id || s.b === a.id).map(s => s.name).join(', ') || 'none')));
      } }, icon(a.id), h('span', {}, name), pips(a));
      return el;
    }));
    overlay.replaceChildren(h('h2', {}, 'SLOTS FULL'), h('p', { class: 'muted' }, `New: ${incoming.title}. ${incoming.text}`), list, detail,
      h('div', { class: 'row' }, btn('Back', main, 'ghost'), confirm));
  };
  main();
  $('app').append(overlay);
};
UI.hideUpgrades = () => { document.querySelector('.overlay.levelup')?.remove(); buttons = []; };
UI.pickKey = i => { if (!document.querySelector('.modal, .overlay.pause, .overlay.admin')) buttons[i]?.click(); };

/* ---------- upgrade panel ---------- */
let wasPaused = false;
UI.closeLoadout = () => {
  const el = $('loadout'); if (!el) return false;
  el.remove(); if ($('tip')) $('tip').hidden = true;
  const g = SB.game.state; if (g) g.paused = wasPaused;
  return true;
};
UI.toggleLoadout = () => {
  if (UI.closeLoadout()) return;
  const g = SB.game.state;
  if (!g || g.over || g.choices || document.querySelector('.overlay, .modal')) return;
  wasPaused = g.paused; g.paused = true;
  if ($('tip')) $('tip').hidden = true;
  $('app').append(h('div', { id: 'loadout', class: 'overlay loadout' }));
  renderLoadout();
};
function spend(what, id) {
  const g = SB.game.state, p = SB.game.me();
  if (g.net === 'guest') SB.coop.spend(what, id);
  else if (!A.spend(p, what, id)) return SB.audio.play('deny');
  else SB.audio.play('level');
  if (g.net !== 'guest') renderLoadout();
}
function renderLoadout() {
  const root = $('loadout'); if (!root) return;
  const g = SB.game.state, p = SB.game.me(), y = root.scrollTop;
  const cards = p.abil.map(a => {
    const d = D.abilities[a.id], can = A.canEvolve(p, a), key = A.keyFor(p, a);
    return h('article', { class: 'panel loadcard', style: `--r:${a.evo ? '#ffd23d' : d.color}` },
      h('div', { class: 'row' }, h('span', { class: 'bigicon' }, icon(a.id)), h('div', { class: 'grow' }, h('h3', {}, a.evo ? d.evo[0] : d.name), h('small', {}, d.type === 'active' ? `Active · key ${keyName(key)} · ${Math.round(A.maxCd(p, a) * 10) / 10}s cooldown` : 'Passive · always on')), pips(a)),
      h('p', {}, a.evo ? d.evo[1] : d.desc),
      h('ol', {}, d.levels.map((t, i) => h('li', { class: i < a.lv ? 'on' : i === a.lv ? 'next' : '' }, t))),
      a.evo ? h('p', { class: 'evoline' }, 'Evolved') : h('p', { class: 'evoline' }, `Evolution: ${d.evo[0]}. ${d.evo[1]} Needs ${A.reqText(a.id).toLowerCase()}.`),
      can ? btn('Evolve now', () => spend('evo', a.id), 'primary') :
        a.lv < A.MAX ? btn(p.tp ? 'Upgrade (1 tech point)' : 'No tech points', () => spend('up', a.id), p.tp ? 'primary' : '', { disabled: !p.tp }) : null);
  });
  for (let i = p.abil.length; i < p.slots; i++) cards.push(h('article', { class: 'panel loadcard vacant' }, h('h3', {}, 'Empty slot'), h('p', { class: 'muted' }, 'New abilities appear when you level up.')));
  const active = A.synergies(p);
  const near = D.synergies.filter(s => !active.includes(s) && (A.has(p, s.a) || A.has(p, s.b)));
  const label = id => id === 'dash' ? 'Dash' : D.abilities[id].name;
  const synRow = (s, on) => h('li', { class: on ? 'on' : '' }, h('b', {}, s.name), ` ${label(s.a)} + ${label(s.b)}. ${s.text}`);
  const extras = [p.weapon ? h('li', { class: 'on' }, h('b', {}, D.weapons[p.weapon].name), ' ' + D.weapons[p.weapon].desc) : null, ...p.rewards.map(id => h('li', { class: 'on' }, h('b', {}, D.rewards[id].name), ' ' + D.rewards[id].desc))].filter(Boolean);
  root.replaceChildren(
    h('h2', {}, 'ABILITY UPGRADES'),
    h('p', { class: 'muted' }, `Slots ${p.abil.length}/${p.slots} · Tech points ${p.tp} (one every second wave, two per boss)` + (g.net ? ' · Co-op keeps running' : '')),
    h('div', { class: 'loadgrid' }, cards),
    h('div', { class: 'loadcols' },
      h('section', { class: 'panel' }, h('h3', {}, 'Synergies'), h('ul', {}, active.map(s => synRow(s, true)), near.map(s => synRow(s, false)))),
      h('section', { class: 'panel' }, h('h3', {}, 'Boss rewards'), extras.length ? h('ul', {}, extras) : h('p', { class: 'muted' }, 'Defeat a boss to earn weapons and modules.'))),
    btn('Back to the fight', () => UI.closeLoadout(), 'primary'));
  root.scrollTop = y;
}

/* ---------- end of run breakdown ---------- */
UI.runBreakdown = s => {
  const g = SB.game.state, mine = s.stats?.[g?.meIndex || 0];
  if (!mine) return null;
  const items = [...mine.abil.map(a => (a.evo ? D.abilities[a.id].evo[0] : D.abilities[a.id].name) + (a.evo ? '' : ' ' + a.lv)), ...(mine.weapon ? [D.weapons[mine.weapon].name] : []), ...mine.rewards.map(id => D.rewards[id].name)];
  const stat = (l, v) => h('div', {}, h('span', {}, l), h('b', {}, v));
  return [
    h('div', { class: 'statlist' }, stat('Highest wave reached', String(s.wave)), stat('Enemies defeated', U.fmt(s.kills)), stat('Elites defeated', String(mine.elites)), stat('Bosses defeated', String(s.bosses)),
      stat('Damage dealt', U.fmt(Math.round(mine.dealt))), stat('Damage received', U.fmt(Math.round(mine.taken))), stat('Abilities used', String(mine.used)), stat('Scrap collected', U.fmt(s.scrap))),
    h('p', { class: 'muted' }, 'Build: ' + items.join(', '))
  ];
};
})();
