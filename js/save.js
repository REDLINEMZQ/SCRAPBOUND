'use strict';
(() => {
const KEY = 'scrapbound.save.v1';
const D = SB.data, U = SB.util;
const defaults = () => ({
  v: 1, scrap: 0, cores: 0, level: 1, xp: 0, name: '', title: '',
  robot: 'scout', arena: 'scrapyard',
  owned: D.cosmetics.filter(c => c.price === 0 && c.cur !== 'ach').map(c => c.id),
  equipped: { skin: 'skin_factory', head: 'head_visor', armor: 'armor_none', trail: 'trail_none', attack: 'atk_plasma', boom: 'boom_sparks' },
  stats: {}, achievements: [], claimed: [], daily: { date: '', quests: [] }, localRuns: [],
  event: { tokens: 0, best: 0, wins: 0, runs: 0, golden: 0, crates: 0, fwKills: 0, foremen: 0, collect: [] },
  settings: { master: .7, music: .5, sfx: .8, shake: true, particles: 1, quality: 'high' }
});
const num = (v, d) => Number.isFinite(v) && v >= 0 ? v : d;

// Rebuild a save field by field so a damaged or hand-edited file can never crash the game.
function sanitize(raw) {
  const s = defaults();
  if (!raw || typeof raw !== 'object') return s;
  for (const k of ['scrap', 'cores', 'xp']) s[k] = num(raw[k], s[k]);
  s.level = Math.max(1, num(raw.level, 1));
  if (typeof raw.name === 'string') s.name = raw.name.slice(0, 16);
  if (typeof raw.title === 'string') s.title = raw.title.slice(0, 24);
  if (D.robots[raw.robot]) s.robot = raw.robot;
  if (D.arenas[raw.arena] && !D.arenas[raw.arena].event) s.arena = raw.arena;
  for (const k in s.event) if (k !== 'collect') s.event[k] = num(raw.event?.[k], 0);
  if (Array.isArray(raw.event?.collect)) s.event.collect = [...new Set(raw.event.collect.filter(x => typeof x === 'string'))];
  s.adminUnlock = raw.adminUnlock === true;
  if (Array.isArray(raw.owned)) s.owned = [...new Set([...s.owned, ...raw.owned.filter(id => D.cosmeticById[id])])];
  for (const cat in s.equipped) {
    const id = raw.equipped?.[cat];
    if (D.cosmeticById[id]?.cat === cat && s.owned.includes(id)) s.equipped[cat] = id;
  }
  for (const k in raw.stats || {}) s.stats[k] = num(raw.stats[k], 0);
  for (const k of ['achievements', 'claimed']) if (Array.isArray(raw[k])) s[k] = raw[k].filter(x => typeof x === 'string');
  if (typeof raw.daily?.date === 'string' && Array.isArray(raw.daily.quests))
    s.daily = { date: raw.daily.date, quests: raw.daily.quests.filter(q => q && D.dailyPool.some(p => p.id === q.id)).map(q => ({ id: q.id, progress: num(q.progress, 0), claimed: !!q.claimed })) };
  if (Array.isArray(raw.localRuns)) s.localRuns = raw.localRuns.filter(r => r && typeof r.name === 'string' && Number.isFinite(r.score)).slice(0, 20);
  const st = raw.settings || {};
  for (const k of ['master', 'music', 'sfx']) if (Number.isFinite(st[k])) s.settings[k] = U.clamp(st[k], 0, 1);
  if (typeof st.shake === 'boolean') s.settings.shake = st.shake;
  if ([0, .5, 1].includes(st.particles)) s.settings.particles = st.particles;
  if (['low', 'medium', 'high'].includes(st.quality)) s.settings.quality = st.quality;
  return s;
}

const Save = SB.save = {
  data: null, ok: true,
  load() {
    let raw = null;
    try {
      const txt = localStorage.getItem(KEY);
      if (txt) try { raw = JSON.parse(txt); } catch { localStorage.setItem(KEY + '.corrupt', txt); }
    } catch { Save.ok = false; }
    Save.data = sanitize(raw);
    Save.rollDaily();
    Save.write();
  },
  write() { try { localStorage.setItem(KEY, JSON.stringify(Save.data)); } catch { Save.ok = false; } },
  reset() { const settings = Save.data.settings; Save.data = defaults(); Save.data.settings = settings; Save.rollDaily(); Save.write(); },

  // New quests only when the calendar moves forward, so changing the clock back cannot re-roll them.
  rollDaily() {
    const d = Save.data, today = U.today();
    if (d.daily.date >= today && d.daily.quests.length) return;
    const rng = U.seeded(today), pool = [...D.dailyPool];
    d.daily = { date: today, quests: [0, 1, 2].map(() => ({ id: pool.splice(Math.floor(rng() * pool.length), 1)[0].id, progress: 0, claimed: false })) };
  },

  stat: k => Save.data.stats[k] || 0,
  // Add to a lifetime counter and to any active daily quest tracking it.
  bump(stat, n = 1) {
    const d = Save.data;
    d.stats[stat] = (d.stats[stat] || 0) + n;
    for (const q of d.daily.quests) {
      const def = D.dailyPool.find(p => p.id === q.id);
      if (def.stat === stat) {
        const before = q.progress;
        q.progress = Math.min(def.goal, q.progress + n);
        if (before < def.goal && q.progress >= def.goal) SB.toast?.('Daily quest ready: ' + def.text);
      }
    }
    Save.check();
  },
  best(stat, v) { if (v > (Save.data.stats[stat] || 0)) { Save.data.stats[stat] = v; Save.check(); } },
  check() {
    const d = Save.data;
    for (const a of D.achievements) {
      if (d.achievements.includes(a.id) || Save.stat(a.stat) < a.goal) continue;
      d.achievements.push(a.id);
      if (a.core) d.cores += a.core;
      if (a.cosmetic && !d.owned.includes(a.cosmetic)) d.owned.push(a.cosmetic);
      SB.toast?.('Achievement unlocked: ' + a.name);
    }
  },
  claimDaily(id) {
    const q = Save.data.daily.quests.find(q => q.id === id), def = D.dailyPool.find(p => p.id === id);
    if (!q || q.claimed || q.progress < def.goal) return false;
    q.claimed = true; Save.data.scrap += def.scrap; Save.data.cores += def.core; Save.write(); return true;
  },
  claimMilestone(id) {
    const m = D.milestones.find(m => m.id === id);
    if (!m || Save.data.claimed.includes(id) || Save.stat(m.stat) < m.goal) return false;
    Save.data.claimed.push(id); Save.data.scrap += m.scrap; Save.data.cores += m.core; Save.write(); return true;
  },
  unlocked(def) { return !def.unlock || Save.data.adminUnlock || Save.stat(def.unlock.stat) >= def.unlock.n; },
  buy(id) {
    const c = D.cosmeticById[id], d = Save.data;
    if (!c || c.cur === 'ach' || c.cur === 'token' || d.owned.includes(id)) return false;
    const key = c.cur === 'core' ? 'cores' : 'scrap', price = Save.price(c);
    if (d[key] < price) return false;
    d[key] -= price; d.owned.push(id); Save.write(); return true;
  },
  equip(id) {
    const c = D.cosmeticById[id];
    if (!c || !Save.data.owned.includes(id)) return false;
    Save.data.equipped[c.cat] = id; Save.write(); return true;
  },
  // Three discounted items, the same for everyone on a given day.
  featured() {
    const rng = U.seeded('shop' + U.today()), pool = D.cosmetics.filter(c => c.price > 0 && !c.event);
    return [0, 1, 2].map(() => pool.splice(Math.floor(rng() * pool.length), 1)[0].id);
  },
  price(c) { return Save.featured().includes(c.id) ? Math.round(c.price * .75) : c.price; },
  xpForLevel: l => 200 + (l - 1) * 90,
  addXp(n) {
    const d = Save.data; d.xp += n;
    while (d.xp >= Save.xpForLevel(d.level)) { d.xp -= Save.xpForLevel(d.level); d.level++; d.cores += 3; }
  }
};
})();
