'use strict';
// Menus, HUD, overlays. All text goes through U.el, which never parses HTML.
(() => {
const U = SB.util, D = SB.data, h = U.el;
const UI = SB.ui = {};
const $ = id => document.getElementById(id);
const save = () => SB.save.data;
let screen = 'menu', previews = [], hudCache = {}, settingsReturn = null, coopStatus = null;

/* ---------- shared pieces ---------- */
const btn = (label, onclick, cls = '', attrs = {}) => h('button', { class: 'btn ' + cls, type: 'button', onclick, ...attrs }, label);
const bar = (v, max, cls = '') => h('div', { class: 'meter ' + cls }, h('i', { style: `width:${U.clamp(v / max * 100, 0, 100)}%` }));
const icon = SB.icon;
const money = (cur, n) => h('span', { class: 'money ' + cur }, icon(cur === 'core' ? 'core' : 'scrap'), U.fmt(n) + (cur === 'core' ? ' cores' : ' scrap'));

// A small animated canvas showing a robot, enemy or boss.
function preview(w, hgt, draw, cls = '') {
  const dpr = Math.min(devicePixelRatio || 1, 2), c = h('canvas', { class: 'preview ' + cls, width: w * dpr, height: hgt * dpr, style: `width:${w}px;height:${hgt}px` });
  previews.push({ c, w, h: hgt, dpr, draw });
  return c;
}
const robotPreview = (kind, look, size = 150, aim = .3) => preview(size, size, (ctx, t) => {
  const s = size / 80, trail = D.cosmeticById[look.trail];
  if (trail.color) for (let i = 0; i < 9; i++) {
    const k = (t * .9 + i / 9) % 1, col = SB.art.color(trail.color, i), x = size * .42 - k * size * .4, y = size * .76 + Math.sin(i * 7) * 9;
    SB.art.glow(ctx, x, y, (1 - k) * 12, col, 1 - k);
    if (trail.style) { ctx.globalAlpha = 1 - k; SB.art.shape(ctx, trail.style, x, y, 2 + (1 - k) * 4, col); ctx.globalAlpha = 1; }
  }
  SB.art.robot(ctx, size / 2, size * .6, kind, look, { t, aim: aim + Math.sin(t) * .25, scale: s });
});
UI.animate = t => {
  previews = previews.filter(p => p.c.isConnected);
  for (const p of previews) {
    const ctx = p.c.getContext('2d'); ctx.setTransform(p.dpr, 0, 0, p.dpr, 0, 0); ctx.clearRect(0, 0, p.w, p.h); p.draw(ctx, t);
  }
};

UI.toast = SB.toast = msg => {
  const box = $('toasts'); if (box.children.length > 3) box.firstChild.remove();
  const el = h('div', { class: 'toast' }, msg); box.append(el); setTimeout(() => el.remove(), 3600);
};

function modal(title, body, actions) {
  const close = () => wrap.remove();
  const wrap = h('div', { class: 'overlay modal' }, h('div', { class: 'panel dialog', role: 'dialog', 'aria-label': title }, h('h2', {}, title), body,
    h('div', { class: 'row end' }, actions.map(a => btn(a.label, () => { close(); a.run?.(); }, a.cls || '')))));
  $('app').append(wrap);
  return close;
}

/* ---------- screens ---------- */
function topbar() {
  const d = save();
  return h('header', { class: 'topbar' },
    h('button', { class: 'profile', type: 'button', onclick: editName },
      h('span', { class: 'lvl' }, String(d.level)),
      h('span', { class: 'who' }, h('b', {}, d.name || 'Set your name'), h('small', {}, d.title || 'Unit online'), bar(d.xp, SB.save.xpForLevel(d.level), 'xp'))),
    h('div', { class: 'wallet' }, money('scrap', d.scrap), money('core', d.cores), h('span', { class: 'ver' }, 'v' + SB.VERSION)));
}
function editName() {
  const input = h('input', { type: 'text', maxlength: 16, value: save().name, placeholder: 'Your pilot name', 'aria-label': 'Pilot name' });
  modal('Pilot name', h('div', {}, h('p', { class: 'muted' }, 'Shown on the leaderboard and to your co-op partner.'), input),
    [{ label: 'Cancel', cls: 'ghost' }, { label: 'Save', cls: 'primary', run: () => { save().name = SB.online.cleanName(input.value); SB.save.write(); UI.show(screen); } }]);
  input.focus();
}

const page = (title, sub, ...body) => [topbar(), h('main', { class: 'page' },
  h('div', { class: 'page-head' }, btn([icon('back'), 'Back'], () => UI.show('menu'), 'ghost'), h('div', {}, h('h1', {}, title), sub && h('p', { class: 'muted' }, sub))), ...body)];

function tabs(items, active, go) { return h('nav', { class: 'tabs' }, items.map(([id, label]) => btn(label, () => go(id), 'tab' + (id === active ? ' on' : '')))); }

const Screens = {
  menu() {
    const nav = [['play', 'PLAY'], ['mayhem', 'MIDNIGHT MAYHEM'], ['garage', 'GARAGE'], ['wardrobe', 'WARDROBE'], ['market', 'SCRAP MARKET'], ['quests', 'QUESTS'], ['collection', 'COLLECTION'], ['leaderboard', 'LEADERBOARD'], ['settings', 'SETTINGS']];
    const ready = save().daily.quests.filter(q => !q.claimed && q.progress >= D.dailyPool.find(p => p.id === q.id).goal).length + D.milestones.filter(m => !save().claimed.includes(m.id) && SB.save.stat(m.stat) >= m.goal).length;
    return [topbar(), h('main', { class: 'home' },
      h('div', { class: 'logo' }, h('h1', {}, 'SCRAP', h('em', {}, 'BOUND')), h('p', {}, 'The humans are gone. The machines stayed. Wake up.')),
      h('nav', { class: 'mainnav' }, nav.map(([id, label]) => btn([icon(id), h('span', {}, label), id === 'quests' && ready ? h('span', { class: 'badge' }, String(ready)) : null], () => UI.show(id), id === 'play' ? 'primary big' : id === 'mayhem' ? 'eventbtn' : ''))),
      h('footer', {}, btn('Update notes', updates, 'ghost small'), btn('Credits', credits, 'ghost small')),
      !SB.save.ok && h('p', { class: 'warn' }, 'This browser is blocking storage, so progress will not be kept.'))];
  },

  play() {
    const d = save();
    return page('Deploy', 'Choose an arena and a robot. 20 waves, bosses every 5.',
      h('div', { class: 'grid arenas' }, Object.entries(D.arenas).filter(([, a]) => !a.event).map(([id, a]) => {
        const open = SB.save.unlocked(a);
        return h('button', { type: 'button', class: `card arena ${d.arena === id ? 'sel' : ''} ${open ? '' : 'locked'}`, style: `--a:${a.accent};--b:${a.floor}`, onclick: () => { if (!open) return SB.audio.play('deny'); d.arena = id; SB.save.write(); UI.show('play'); } },
          h('h3', {}, a.name), h('p', {}, a.desc), h('small', {}, open ? `Score ×${a.mult}` : `Locked: ${a.unlock.text} (best ${SB.save.stat('bestWave')})`));
      })),
      h('div', { class: 'deploybar panel' },
        robotPreview(d.robot, d.equipped, 90),
        h('div', { class: 'grow' }, h('b', {}, D.robots[d.robot].name), h('p', { class: 'muted' }, D.robots[d.robot].ability + ': ' + D.robots[d.robot].abilityText), h('p', { class: 'ability ultline', style: `--u:${D.robots[d.robot].ult.color}` }, h('b', {}, 'Ultimate · ' + D.robots[d.robot].ult.name + ': '), D.robots[d.robot].ult.text)),
        btn('Change robot', () => UI.show('garage')), btn('Online co-op', () => UI.show('coop')), btn('START RUN', startSolo, 'primary big')),
      h('p', { class: 'muted keys' }, 'WASD move · Mouse aim · Hold left-click to attack · Space dash · Q E R F abilities · V or right-click ultimate · Tab upgrades · Esc pause'));
  },

  coop() {
    const out = h('div', { class: 'coop-status', 'aria-live': 'polite' }), codeIn = h('input', { type: 'text', maxlength: 5, placeholder: 'CODE', 'aria-label': 'Game code', class: 'code' });
    const startBtn = btn('Start co-op run', () => SB.coop.start(), 'primary'); startBtn.hidden = true;
    coopStatus = s => { out.replaceChildren(...[s.code && h('div', { class: 'bigcode' }, s.code), h('p', {}, s.text)].filter(Boolean)); startBtn.hidden = !s.ready; };
    const go = async fn => { SB.audio.init(); try { await fn(); } catch (e) { coopStatus({ text: e.message }); } };
    const body = SB.coop.available() ? h('div', { class: 'grid two' },
      h('section', { class: 'panel' }, h('h3', {}, 'Host a game'), h('p', { class: 'muted' }, 'Your arena choice is used. Keep this tab visible while you play.'), btn('Create code', () => go(() => SB.coop.host(coopStatus)))),
      h('section', { class: 'panel' }, h('h3', {}, 'Join a friend'), h('p', { class: 'muted' }, 'Type the five-character code they gave you.'), h('div', { class: 'row' }, codeIn, btn('Join', () => go(async () => { if (codeIn.value.trim().length !== 5) throw new Error('Codes are five characters.'); await SB.coop.join(codeIn.value, coopStatus); })))))
      : h('section', { class: 'panel' }, h('h3', {}, 'Co-op needs the website version'), h('p', {}, 'This page is not allowed to open a direct connection between players. Upload the game folder to GitHub Pages (steps are in README.md) and co-op works there.'));
    return page('Online co-op', 'Two players, one arena. Shared level, separate upgrades. A downed partner reboots when the wave is cleared.', body, out, h('div', { class: 'row' }, startBtn));
  },

  garage() {
    const d = save();
    return page('Garage', 'Each chassis plays differently. Upgrades are picked fresh every run.',
      h('div', { class: 'grid robots' }, Object.entries(D.robots).map(([id, R]) => {
        const open = SB.save.unlocked(R);
        const stat = (label, v, max) => h('div', { class: 'stat' }, h('span', {}, label), bar(v, max), h('b', {}, typeof v === 'number' ? String(Math.round(v * 10) / 10) : v));
        return h('article', { class: `card robot ${d.robot === id ? 'sel' : ''} ${open ? '' : 'locked'}` },
          robotPreview(id, d.equipped, 160), h('h3', {}, R.name), h('small', {}, R.tag), h('p', { class: 'muted' }, R.desc),
          stat('Health', R.hp, 200), stat('Speed', R.speed, 300), stat('Damage', R.damage, 28), stat('Attacks/s', R.rate, 4.2), stat('Armor %', R.armor * 100, 25), stat('Crit %', R.crit * 100, 20),
          h('p', { class: 'ability' }, h('b', {}, R.ability + ': '), R.abilityText),
          h('p', { class: 'ability ultline', style: `--u:${R.ult.color}` }, h('b', {}, 'Ultimate · ' + R.ult.name + ': '), R.ult.text),
          open ? btn(d.robot === id ? 'Active' : 'Select', () => { d.robot = id; SB.save.write(); UI.show('garage'); }, d.robot === id ? 'primary' : '') :
            h('p', { class: 'lockline' }, `Locked: ${R.unlock.text} (${Math.min(SB.save.stat(R.unlock.stat), R.unlock.n)}/${R.unlock.n})`));
      })),
      h('h2', {}, 'Upgrade preview'), h('p', { class: 'muted' }, `${Object.keys(D.abilities).length} abilities and ${D.upgrades.length} upgrades can appear when you level up.`), codex());
  },

  wardrobe(cat = 'skin') {
    const d = save(), look = { ...d.equipped };
    let selected = d.equipped[cat];
    const stage = h('div', { class: 'panel stage' });
    const draw = () => {
      const c = D.cosmeticById[selected], l = { ...look, [c.cat]: c.id }, own = d.owned.includes(c.id);
      const fxDemo = cat === 'attack' || cat === 'boom' ? preview(260, 80, (ctx, t) => {
        const col = SB.art.color(c.color || 'prism', t * 4);
        if (cat === 'attack') for (let i = 0; i < 4; i++) { const x = ((t * 260 + i * 70) % 260); SB.art.glow(ctx, x, 40, 18, col); ctx.fillStyle = col; if (['star', 'heart', 'zap'].includes(c.style)) SB.art.shape(ctx, c.style, x, 40, 9, col); else if (c.style === 'beam') ctx.fillRect(x - 22, 37, 40, 6); else ctx.fillRect(x - 8, 37, 16, 6); }
        else { const k = (t % 1.1) / 1.1, r = c.style === 'implode' ? (1 - k) * 42 : k * 42; if (c.style === 'ring' || c.style === 'nova') { ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(130, 40, r, 0, U.TAU); ctx.stroke(); } for (let i = 0; i < 14; i++) { const x = 130 + Math.cos(i * U.TAU / 14) * r, y = 40 + Math.sin(i * U.TAU / 14) * r, pc = SB.art.color(c.color || 'prism', i); SB.art.glow(ctx, x, y, 9, pc, 1 - k); if (c.style === 'star' || c.style === 'pixel') { ctx.globalAlpha = 1 - k; SB.art.shape(ctx, c.style, x, y, 4, pc); ctx.globalAlpha = 1; } } }
      }) : null;
      stage.replaceChildren(...[robotPreview(d.robot, l, 240), fxDemo, h('h3', {}, c.name), h('p', { class: 'muted' }, c.desc),
        own ? btn(d.equipped[cat] === c.id ? 'Equipped' : 'Equip', () => { SB.save.equip(c.id); UI.show('wardrobe', cat); }, 'primary') :
          c.event ? h('div', {}, h('p', { class: 'lockline' }, c.cur === 'ach' ? 'Win Midnight Mayhem to unlock' : `Midnight Mayhem shop: ${c.price} tokens`), btn('Go to event', () => UI.show('mayhem'))) :
          c.cur === 'ach' ? h('p', { class: 'lockline' }, 'Unlock: ' + D.achievements.find(a => a.cosmetic === c.id).text) :
            h('div', {}, money(c.cur, SB.save.price(c)), btn('View in market', () => UI.show('market', c.id)))].filter(Boolean));
    };
    const items = h('div', { class: 'grid items' }, D.cosmetics.filter(c => c.cat === cat).map(c => btn(
      [h('b', {}, c.name), h('small', {}, d.equipped[cat] === c.id ? 'Equipped' : d.owned.includes(c.id) ? 'Owned' : c.event ? 'Event' : c.cur === 'ach' ? 'Achievement' : 'Locked')],
      e => { selected = c.id; for (const x of items.children) x.classList.remove('sel'); e.currentTarget.classList.add('sel'); draw(); },
      `item ${d.equipped[cat] === c.id ? 'sel' : ''} ${d.owned.includes(c.id) ? '' : 'locked'}`)));
    draw();
    return page('Wardrobe', 'Looks only. Cosmetics never change your stats.', tabs(Object.entries(D.cosmeticCats), cat, id => UI.show('wardrobe', id)), h('div', { class: 'split' }, items, stage));
  },

  market(focus) {
    const d = save(), featured = SB.save.featured();
    const card = id => {
      const c = D.cosmeticById[id], own = d.owned.includes(id), price = SB.save.price(c), can = d[c.cur === 'core' ? 'cores' : 'scrap'] >= price;
      return h('article', { class: `card shop ${own ? 'owned' : ''} ${focus === id ? 'sel' : ''}` },
        robotPreview(d.robot, { ...d.equipped, [c.cat]: id }, 96), h('h3', {}, c.name), h('small', {}, D.cosmeticCats[c.cat]), h('p', { class: 'muted' }, c.desc),
        c.cat === 'attack' || c.cat === 'boom' ? h('p', { class: 'swatch', style: `--c:${c.color === 'prism' ? '#ff5ad1' : c.color}` }, 'Effect colour') : null,
        own ? h('p', { class: 'ownline' }, icon('check'), 'Owned') : [h('div', { class: 'row' }, money(c.cur, price), featured.includes(id) && h('s', {}, String(c.price))),
          btn(can ? 'Buy' : 'Not enough', () => modal('Confirm purchase', h('p', {}, `Buy ${c.name} for ${price} ${c.cur === 'core' ? 'cores' : 'scrap'}?`),
            [{ label: 'Cancel', cls: 'ghost' }, { label: 'Buy', cls: 'primary', run: () => { if (SB.save.buy(id)) { SB.audio.play('level'); SB.toast(c.name + ' is now yours. Equip it in the Wardrobe.'); } UI.show('market'); } }]), can ? 'primary' : '', { disabled: !can })]);
    };
    return page('Scrap Market', 'Paid for with currency you earn by playing. No real money.',
      h('h2', {}, 'Featured today · 25% off'), h('div', { class: 'grid shopgrid' }, featured.map(card)),
      h('h2', {}, 'All stock'), h('div', { class: 'grid shopgrid' }, D.cosmetics.filter(c => c.price > 0 && !c.event && !featured.includes(c.id)).map(c => card(c.id))));
  },

  quests() {
    SB.save.rollDaily(); SB.save.write();
    const d = save();
    const row = (text, v, goal, reward, claimed, claim) => h('div', { class: 'quest panel' },
      h('div', { class: 'grow' }, h('b', {}, text), bar(v, goal), h('small', { class: 'muted' }, `${U.fmt(Math.min(v, goal))} / ${U.fmt(goal)}`)),
      h('div', { class: 'reward' }, money('scrap', reward.scrap), money('core', reward.core)),
      btn(claimed ? 'Claimed' : 'Claim', () => { if (claim()) { SB.audio.play('level'); UI.show('quests'); } }, v >= goal && !claimed ? 'primary' : '', { disabled: claimed || v < goal }));
    return page('Quests', 'Daily quests change at midnight on your device.',
      h('h2', {}, 'Today · ' + d.daily.date), d.daily.quests.map(q => { const def = D.dailyPool.find(p => p.id === q.id); return row(def.text, q.progress, def.goal, def, q.claimed, () => SB.save.claimDaily(q.id)); }),
      h('h2', {}, 'Milestones'), D.milestones.map(m => row(m.text, SB.save.stat(m.stat), m.goal, m, d.claimed.includes(m.id), () => SB.save.claimMilestone(m.id))));
  },

  collection(tab = 'ach') {
    const d = save();
    let body;
    if (tab === 'ach') body = h('div', { class: 'grid ach' }, D.achievements.map(a => {
      const got = d.achievements.includes(a.id);
      return h('article', { class: `card ${got ? 'sel' : 'locked'}` }, h('h3', {}, a.name), h('p', {}, a.text), bar(SB.save.stat(a.stat), a.goal),
        h('small', {}, `Title: ${a.title}${a.cosmetic ? ' · ' + D.cosmeticById[a.cosmetic].name : ''}${a.core ? ' · ' + a.core + ' cores' : ''}`),
        got && btn(d.title === a.title ? 'Title in use' : 'Use title', () => { d.title = a.title; SB.save.write(); UI.show('collection', tab); }, 'small'));
    }));
    else if (tab === 'bots') body = h('div', { class: 'grid ach' }, [...Object.entries(D.enemies), ...Object.entries(D.bosses)].map(([id, e]) => {
      const boss = !!D.bosses[id], killed = SB.save.stat('kill_' + id);
      return h('article', { class: 'card center' }, preview(150, boss ? 150 : 90, (ctx, t) => {
        const o = { id: 1, type: id, x: 75, y: boss ? 75 : 45, hp: 1, maxHp: 1, face: Math.sin(t) * .4 + 1.2, spawn: 0, flash: 0, wind: 0, fuse: 0, lunge: 0, phase: 1 };
        if (boss) { ctx.save(); ctx.translate(75, 75); ctx.scale(.75, .75); ctx.translate(-75, -75); SB.art.boss(ctx, o, t); ctx.restore(); } else SB.art.enemy(ctx, o, t);
      }), h('h3', {}, e.name), h('p', { class: 'muted' }, BESTIARY[id]), h('small', {}, `Destroyed: ${U.fmt(killed)}`));
    }));
    else if (tab === 'upgrades') body = codex();
    else body = h('div', { class: 'panel statlist' }, [['Runs completed', 'runs'], ['Arenas cleared', 'wins'], ['Best wave', 'bestWave'], ['Best level', 'bestLevel'], ['Enemies defeated', 'kills'], ['Scrap collected', 'scrap'], ['Waves survived', 'waves'], ['Dashes', 'dashes'], ['Co-op runs', 'coopRuns']].map(([l, k]) => h('div', {}, h('span', {}, l), h('b', {}, U.fmt(SB.save.stat(k))))), h('div', {}, h('span', {}, 'Time in arenas'), h('b', {}, U.fmtTime(SB.save.stat('time')))));
    return page('Collection', `${d.achievements.length}/${D.achievements.length} achievements · ${d.owned.length}/${D.cosmetics.length} cosmetics`,
      tabs([['ach', 'Achievements'], ['bots', 'Machines'], ['upgrades', 'Upgrades'], ['stats', 'Statistics']], tab, id => UI.show('collection', id)), body);
  },

  leaderboard(arena = save().arena) {
    const list = h('div', { class: 'panel board' }, h('p', { class: 'muted' }, 'Loading…'));
    const sub = h('p', { class: 'muted' });
    (async () => {
      await SB.online.ready();
      sub.textContent = { supabase: 'Global board. Real posted runs.', claude: 'Shared board for everyone with access to this page. Real posted runs.', local: 'This device only. See README.md to switch on the global board.' }[SB.online.kind];
      let rows, offline = false;
      try { rows = await SB.online.list(arena); }
      catch { offline = true; rows = SB.online.local().filter(r => r.arena === arena); }
      list.replaceChildren(...[offline && h('p', { class: 'warn' }, 'Could not reach the online board. Showing runs saved on this device.'),
        !rows.length ? h('p', { class: 'muted' }, 'No runs posted for this arena yet. Finish a run and post it.') :
          h('table', {}, h('thead', {}, h('tr', {}, ['#', 'Pilot', 'Score', 'Wave', 'Kills', 'Time', 'Robot', 'Date'].map(x => h('th', {}, x)))),
            h('tbody', {}, rows.map((r, i) => h('tr', { class: r.mine ? 'mine' : '' }, [i + 1, r.name + (r.coop ? ' (co-op)' : ''), U.fmt(r.score), r.wave, r.kills, U.fmtTime(r.time), D.robots[r.robot].name.replace('THE ', ''), r.date].map(x => h('td', {}, String(x)))))))].filter(Boolean));
    })();
    return page('Leaderboard', null, sub, tabs(Object.entries(D.arenas).filter(([, a]) => !a.event).map(([id, a]) => [id, a.name]), arena, id => UI.show('leaderboard', id)), list, h('div', { class: 'row' }, btn('Refresh', () => UI.show('leaderboard', arena))));
  },

  settings() {
    return page('Settings', 'Saved automatically.', settingsPanel(),
      h('section', { class: 'panel' }, h('h3', {}, 'Admin'), h('p', { class: 'muted' }, 'For the game owner. Needs the passcode.'), btn('Open admin panel', () => SB.admin.toggle())),
      h('section', { class: 'panel' }, h('h3', {}, 'Save data'), h('p', { class: 'muted' }, 'Erases level, currency, unlocks, quests and statistics on this device.'),
        btn('Reset progress', () => modal('Reset all progress?', h('p', {}, 'This cannot be undone.'), [{ label: 'Keep my progress', cls: 'ghost' }, { label: 'Erase everything', cls: 'danger', run: () => { SB.save.reset(); SB.toast('Progress reset.'); UI.show('menu'); } }]), 'danger')));
  }
};

const BESTIARY = {
  scrapper: 'Runs you down and lunges when close.', drone: 'Darts in unpredictable zigzags.', ranger: 'Holds its distance, strafes, and fires after a short charge.',
  bomber: 'Stops near you and marks a blast circle. Get out before it fills.', bruiser: 'Armored and slow. Its slam is marked on the floor.', sentinel: 'Elite. Rotates between a spread shot, a bullet ring and targeted strikes.',
  titan: 'Slams, shockwaves and marked charges. Dash through the rings.', warden: 'Three phases of volleys, spirals, mortars and pulses.',
  popper: 'Event machine. Lobs shells that burst into shrapnel.', foreman: 'Event mini-boss. Rockets, charges and slams.', engine: 'Event boss. Clock hands, twelve strikes and fireworks.'
};
const codex = () => h('div', { class: 'grid codex' }, Object.values(D.abilities).map(a => h('article', { class: 'card up', style: `--r:${a.color}` },
  h('span', { class: 'icon' }, icon(a.id)), h('b', {}, a.name), h('small', {}, `${a.type === 'active' ? 'Active' : 'Passive'} ability · evolves into ${a.evo[0]}`), h('p', {}, a.desc))), D.upgrades.map(u => h('article', { class: 'card up', style: `--r:${D.rarity[u.rarity].color}` },
  h('span', { class: 'icon' }, icon(u.id)), h('b', {}, u.name), h('small', {}, `${D.rarity[u.rarity].name} · ${u.cat} · max ${u.max}`), h('p', {}, u.desc))));

function settingsPanel() {
  const s = save().settings;
  const commit = () => { SB.save.write(); SB.audio.apply(); SB.game.resize(); };
  const slider = (label, k) => { const out = h('b', {}, Math.round(s[k] * 100) + '%'); return h('label', { class: 'set' }, h('span', {}, label), h('input', { type: 'range', min: 0, max: 100, value: Math.round(s[k] * 100), style: `--v:${Math.round(s[k] * 100)}%`, oninput: e => { e.target.style.setProperty('--v', e.target.value + '%'); s[k] = e.target.value / 100; out.textContent = e.target.value + '%'; commit(); } }), out); };
  const select = (label, k, opts) => {
    const group = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': label });
    const paint = () => [...group.children].forEach((b, i) => { const on = s[k] === opts[i][0]; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    group.append(...opts.map(([v, t]) => h('button', { type: 'button', role: 'radio', onclick: () => { s[k] = v; commit(); paint(); } }, t)));
    paint();
    return h('div', { class: 'set' }, h('span', {}, label), group);
  };
  return h('section', { class: 'panel settings' },
    slider('Master volume', 'master'), slider('Music', 'music'), slider('Sound effects', 'sfx'),
    select('Screen shake', 'shake', [[true, 'On'], [false, 'Off']]),
    select('Particles', 'particles', [[1, 'Full'], [.5, 'Reduced'], [0, 'Off']]),
    select('Graphics quality', 'quality', [['high', 'High'], ['medium', 'Medium'], ['low', 'Low']]),
    h('div', { class: 'set' }, h('span', {}, 'Fullscreen'), btn(document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen', async e => {
      const b = e.currentTarget;
      try { document.fullscreenElement ? await document.exitFullscreen() : await document.documentElement.requestFullscreen(); b.textContent = document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen'; }
      catch { SB.toast('This window does not allow fullscreen. Try your browser\'s F11 key.'); }
    })),
    h('div', { class: 'keylist' }, [['W A S D / arrows', 'Move'], ['Mouse', 'Aim'], ['Left click (hold)', 'Attack'], ['Space', 'Dash'], ['Q E R F C', 'Active abilities'], ['V or right-click', 'Ultimate'], ['Tab or B', 'Upgrade panel'], ['Esc or P', 'Pause'], ['1 2 3', 'Choose upgrade']].map(([k, v]) => h('div', {}, h('kbd', {}, k), h('span', {}, v)))));
}

const updates = () => modal('Update 1.6', h('ul', {}, ['Ultimates: every robot has its own big move, charged by fighting (V or right-click)', 'Midnight Mayhem: a ten-wave event mode you can play at any time', 'Two new bosses, event cosmetics, collectibles and titles'].map(x => h('li', {}, x))));
const credits = () => modal('Credits', h('div', {}, h('p', {}, 'SCRAPBOUND: an original browser game.'), h('p', { class: 'muted' }, 'Fonts: Chakra Petch and Share Tech Mono (SIL Open Font Licence). '), h('p', { class: 'muted' }, 'All artwork is drawn in code and all sound and music are synthesised in your browser. Co-op networking uses the open-source PeerJS library (MIT licence).')), [{ label: 'Close' }]);

Object.assign(UI, { Screens, page, btn, money, modal, robotPreview, preview, toMenu: () => toMenu(), clearOverlays: () => clearOverlays() });
UI.show = (name, arg) => {
  const changed = name !== screen;
  if (screen === 'coop' && name !== 'coop' && SB.game.mode !== 'play') SB.coop.close();
  screen = name; previews = [];
  const root = $('screen'), y = root.scrollTop;
  root.hidden = false; root.className = 'screen ' + name + (changed ? ' enter' : '');
  root.replaceChildren(...Screens[name](arg).flat().filter(Boolean));
  root.scrollTop = changed ? 0 : y;
};
UI.back = () => { const m = document.querySelector('.modal'); if (m) m.remove(); else if (screen !== 'menu') UI.show('menu'); };
UI.showHero = () => screen === 'menu';
UI.refresh = () => UI.show(screen);

/* ---------- in-game ---------- */
function startSolo() {
  SB.audio.init();
  SB.coop.close();
  const d = save();
  if (!SB.save.unlocked(D.robots[d.robot])) d.robot = 'scout';
  if (!SB.save.unlocked(D.arenas[d.arena]) || D.arenas[d.arena].event) d.arena = 'scrapyard';
  SB.game.start(d.arena, [{ kind: d.robot, look: { ...d.equipped }, name: d.name || 'Unit' }]);
}

function clearOverlays() { const tip = $('tip'); if (tip) tip.hidden = true; for (const e of document.querySelectorAll('.overlay')) e.remove(); }
UI.enterGame = () => {
  clearOverlays(); previews = []; hudCache = {};
  $('screen').hidden = true; $('screen').replaceChildren(); $('hud').hidden = false;
  document.activeElement?.blur();
  buildHud();
};

let H = {};
function buildHud() {
  const m = (cls) => { const fill = h('i'), label = h('span'); return { el: h('div', { class: 'meter ' + cls }, fill, label), fill, label }; };
  H = { hp: m('hp'), trail: h('em'), xp: m('xp'), shield: m('shield'), boss: m('bosshp'), poise: h('em', { class: 'poise' }), pips: h('span', { class: 'phasepips' }, h('i'), h('i'), h('i')), bossTag: h('small'), wave: h('b'), time: h('span'), scrap: h('b'), level: h('b'), kills: h('span'), dash: h('div', { class: 'dash' }, h('i'), h('span', {}, 'DASH'), h('small', {}, 'Space')), abil: h('div', { class: 'abilities' }), banner: h('div', { class: 'banner' }, h('h2'), h('p')), bossName: h('b') };
  H.hp.el.prepend(H.trail);
  H.boss.el.append(...SB.boss.THRESHOLD.map(v => h('s', { style: `left:${v * 100}%` })));
  H.bossWrap = h('div', { class: 'boss' }, h('div', { class: 'bosshead' }, H.bossName, H.pips), H.boss.el, h('div', { class: 'poisebar' }, H.poise), H.bossTag);
  $('hud').replaceChildren(
    h('div', { class: 'tl' }, h('div', { class: 'row' }, h('span', { class: 'lvl' }, H.level), h('div', { class: 'grow' }, H.hp.el, H.shield.el, H.xp.el))),
    h('div', { class: 'tc' }, h('div', { class: 'wavebox' }, H.wave, H.time), H.bossWrap),
    h('div', { class: 'tr' }, h('div', { class: 'runscrap' }, icon('scrap'), H.scrap), H.kills, btn(icon('pause'), () => UI.togglePause(), 'pausebtn', { 'aria-label': 'Pause' })),
    h('div', { class: 'bl' }, H.abil), h('div', { class: 'br' }, H.dash), H.banner);
}
const set = (key, val, fn) => { if (hudCache[key] !== val) { hudCache[key] = val; fn(val); } };
UI.hud = () => {
  const g = SB.game.state, p = SB.game.me();
  set('hp', `${Math.ceil(p.hp)} / ${Math.round(p.maxHp)}`, v => { H.hp.label.textContent = v; H.hp.fill.style.width = H.trail.style.width = U.clamp(p.hp / p.maxHp * 100, 0, 100) + '%'; H.hp.el.classList.toggle('low', p.hp / p.maxHp < .3); });
  set('sh', Math.round(p.shield) + ':' + p.maxShield, () => { H.shield.el.hidden = !p.maxShield; H.shield.fill.style.width = (p.maxShield ? p.shield / p.maxShield * 100 : 0) + '%'; });
  set('xp', Math.floor(g.xp / g.xpNeed * 100), v => H.xp.fill.style.width = v + '%');
  set('lv', g.level, v => H.level.textContent = v);
  set('wave', g.survive > 0 ? 's' + Math.ceil(g.survive) : g.wave, v => H.wave.textContent = typeof v === 'string' ? `SURVIVE ${v.slice(1)}s` : v ? `WAVE ${v} / ${D.arenas[g.arena].waves}` : 'STAND BY');
  set('time', U.fmtTime(g.time), v => H.time.textContent = v);
  SB.mayhemUI.hud(g, p);
  set('scrap', Math.floor(g.runScrap), v => H.scrap.textContent = v);
  set('kills', g.kills, v => H.kills.textContent = v + ' destroyed');
  set('dash', p.dashCd > 0 ? Math.ceil(p.dashCd / p.dashCdMax * 50) : 0, v => { H.dash.firstChild.style.height = v * 2 + '%'; H.dash.classList.toggle('ready', !v); });
  set('abil', JSON.stringify([p.upgrades, p.rewards, p.weapon]), () => H.abil.replaceChildren(
    h('span', { class: 'chip innate', 'data-tip': D.robots[p.kind].abilityText }, D.robots[p.kind].ability),
    ...[...(p.weapon ? [D.weapons[p.weapon]] : []), ...p.rewards.map(id => D.rewards[id])].map(r => h('span', { class: 'chip', style: `--r:${r.color}`, 'data-tip': `${r.name}: ${r.desc}` }, icon(r.icon))),
    ...Object.entries(p.upgrades).map(([id, n]) => { const u = D.upgradeById[id]; return h('span', { class: 'chip', style: `--r:${D.rarity[u.rarity].color}`, 'data-tip': `${u.name}: ${u.desc}` }, icon(id), n > 1 ? h('sub', {}, String(n)) : null); })));
  const boss = g.enemies.find(e => e.boss);
  const tag = !boss ? '' : boss.state === 'stagger' ? 'STAGGERED · hit it now' : boss.state === 'recover' ? 'EXPOSED · extra damage' : boss.state === 'shift' ? 'TRANSFORMING' : boss.state === 'dying' ? 'CRITICAL FAILURE' : boss.state === 'enter' || boss.state === 'awaken' ? 'AWAKENING' : SB.boss.info[boss.type].phases[boss.phase - 1];
  set('boss', boss ? [boss.type, Math.ceil(boss.hp), boss.phase, tag, Math.round((boss.poise || 0) * 50)].join() : '', () => {
    H.bossWrap.hidden = !boss; if (!boss) return;
    const f = U.clamp(boss.hp / boss.maxHp, 0, 1);
    H.bossWrap.className = `boss ${boss.type} p${boss.phase}${f < .12 ? ' crit' : ''}${boss.state === 'stagger' || boss.state === 'recover' ? ' open' : ''}`;
    H.bossName.textContent = D.bosses[boss.type].name; H.boss.fill.style.width = f * 100 + '%'; H.boss.label.textContent = Math.ceil(f * 100) + '%';
    H.poise.style.width = U.clamp((boss.poise || 0) * 100, 0, 100) + '%'; H.bossTag.textContent = tag;
    [...H.pips.children].forEach((pip, i) => pip.classList.toggle('on', i < boss.phase));
  });
  set('banner', g.banner ? g.banner.title + g.banner.sub : '', () => { H.banner.classList.toggle('show', !!g.banner); const big = SB.boss.current(g); H.banner.classList.toggle('low', !!big && big.y < p.y); /* stay off the boss */ if (g.banner) { H.banner.children[0].textContent = g.banner.title; H.banner.children[1].textContent = g.banner.sub; } });
};

UI.togglePause = () => {
  const g = SB.game.state; if (!g || g.over) return;
  const open = document.querySelector('.overlay.pause');
  if (open) { if (document.querySelector('.modal')) return document.querySelector('.modal').remove(); open.remove(); g.paused = false; return; }
  g.paused = true;
  const body = h('div', { class: 'panel dialog' });
  const root = () => body.replaceChildren(h('h2', {}, g.net ? 'MENU' : 'PAUSED'), ...(g.net ? [h('p', { class: 'warn' }, 'Co-op keeps running while this is open.')] : []),
    btn('Resume', () => UI.togglePause(), 'primary'),
    btn('Settings', () => body.replaceChildren(h('h2', {}, 'Settings'), settingsPanel(), btn('Back', root))),
    g.net ? '' : btn('Restart run', () => modal('Restart run?', h('p', {}, 'Rewards earned so far are kept.'), [{ label: 'Cancel', cls: 'ghost' }, { label: 'Restart', cls: 'primary', run: () => { SB.game.end(false, true); if (g.event) SB.mayhem.start(); else startSolo(); } }])),
    btn('Admin panel', () => SB.admin.toggle()),
    btn('Return to main menu', () => modal('Leave this run?', h('p', {}, 'Rewards earned so far are kept.'), [{ label: 'Cancel', cls: 'ghost' }, { label: 'Leave', cls: 'primary', run: () => { if (g.net === 'guest') { const s = SB.game.summary(false); SB.game.bank(s); } else SB.game.end(false, true); SB.coop.close(); toMenu(); } }])));
  root();
  $('app').append(h('div', { class: 'overlay pause' }, body));
};

function toMenu() { clearOverlays(); SB.game.leave(); $('hud').hidden = true; screen = ''; UI.show('menu'); }
const origLeave = () => { clearOverlays(); $('hud').hidden = true; };

UI.showResults = s => {
  clearOverlays(); SB.audio.music('menu');
  const kind = s.robot, wasCoop = s.coop;
  const nameIn = h('input', { type: 'text', maxlength: 16, value: save().name, placeholder: 'Your name', 'aria-label': 'Name for leaderboard' });
  const status = h('p', { class: 'muted', 'aria-live': 'polite' });
  const postBtn = btn('Post run', async () => {
    const name = SB.online.cleanName(nameIn.value);
    if (!name) { status.textContent = 'Type a name first.'; return; }
    save().name = name; SB.save.write(); postBtn.disabled = true; status.textContent = 'Posting…';
    try { status.textContent = await SB.online.post({ name, score: s.score, wave: s.cleared, kills: s.kills, time: s.time, robot: kind, arena: s.arena, coop: wasCoop }); postBtn.textContent = 'Posted'; }
    catch (e) { status.textContent = e.message; postBtn.disabled = false; }
  }, 'primary');
  const stat = (l, v) => h('div', {}, h('span', {}, l), h('b', {}, v));
  $('app').append(h('div', { class: 'overlay results' }, h('div', { class: 'panel dialog wide' },
    h('h2', { class: s.won ? 'won' : 'lost' }, s.won ? 'ARENA CLEARED' : 'UNIT DESTROYED'),
    h('div', { class: 'statlist' }, stat('Score', U.fmt(s.score)), stat('Waves cleared', String(s.cleared)), stat('Time survived', U.fmtTime(s.time)), stat('Level', String(s.level))),
    UI.runBreakdown(s),
    h('div', { class: 'rewards' }, h('b', {}, 'Rewards'), money('scrap', s.rewards.scrap), money('core', s.rewards.cores), h('span', {}, '+' + s.rewards.xp + ' XP')),
    s.cheated ? h('p', { class: 'warn' }, 'Cheats were used, so this run cannot be posted.') : h('div', { class: 'postrow' }, nameIn, postBtn), status,
    h('div', { class: 'row end' },
      wasCoop ? btn('Co-op lobby', () => { SB.coop.close(); toMenu(); UI.show('coop'); }) : btn('Retry', () => { startSolo(); }, 'primary'),
      btn('Main menu', () => { SB.coop.close(); toMenu(); })))));
};

UI.init = () => {
  // themed tooltip for ability chips
  const tip = h('div', { id: 'tip', hidden: true }); $('app').append(tip);
  document.addEventListener('mouseover', e => {
    const t = e.target.closest?.('[data-tip]'); tip.hidden = !t; if (!t) return;
    tip.textContent = t.dataset.tip; const r = t.getBoundingClientRect();
    tip.style.left = U.clamp(r.left, 8, innerWidth - 268) + 'px'; tip.style.bottom = (innerHeight - r.top + 8) + 'px';
  });
  document.addEventListener('click', e => { SB.audio.init(); SB.audio.music(SB.game.mode === 'play' && !SB.game.state?.over ? 'game' : 'menu'); if (e.target.closest('button:not(:disabled)')) SB.audio.play('ui'); }, true);
  // leaving the game by any route (including a dropped co-op host) must clear the HUD
  const leave = SB.game.leave;
  SB.game.leave = () => { leave(); origLeave(); };
  addEventListener('pagehide', () => SB.save.write());
  UI.show('menu');
};
})();
