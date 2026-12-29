'use strict';
// Leaderboard providers. Real runs only: nothing here is seeded with invented players.
//   supabase - global board for your own website (set js/config.js)
//   claude   - shared board when the game runs as a claude.ai page
//   local    - this browser only
(() => {
const O = SB.online = { kind: 'local', note: '' };
let db = null, uid = null;
const cfg = () => window.SB_CONFIG || {};

O.cleanName = s => String(s || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
const n = v => Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
const clean = r => ({ name: O.cleanName(r.name) || 'Unit', score: n(r.score), wave: n(r.wave), kills: n(r.kills), time: n(r.time), robot: SB.data.robots[r.robot] ? r.robot : 'scout', arena: SB.data.arenas[r.arena] ? r.arena : 'scrapyard', coop: !!r.coop, date: String(r.date || '').slice(0, 10) });

let readyP = null;
O.ready = () => readyP || (readyP = (async () => {
  if (cfg().supabaseUrl && cfg().supabaseAnonKey) return O.kind = 'supabase';
  if (window.claude?.use) {
    try {
      db = await window.claude.use('db');
      const user = await window.claude.use('user');
      uid = user ? await user.id() : null;
      if (db) return O.kind = 'claude';
    } catch { /* fall through to local */ }
  }
  return O.kind = 'local';
})());

async function rest(path, opts = {}) {
  const key = cfg().supabaseAnonKey;
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (key.startsWith('eyJ')) headers.Authorization = 'Bearer ' + key;
  const res = await fetch(cfg().supabaseUrl.replace(/\/$/, '') + '/rest/v1/' + path, { ...opts, headers: { ...headers, ...opts.headers } });
  if (!res.ok) throw new Error('Server said ' + res.status);
  return res.status === 204 || res.status === 201 ? null : res.json();
}

O.local = () => SB.save.data.localRuns.map(clean);
O.list = async arena => {
  await O.ready();
  let rows;
  if (O.kind === 'supabase') rows = (await rest(`runs?select=name,score,wave,kills,time,robot,arena,coop,created_at&arena=eq.${encodeURIComponent(arena)}&order=score.desc&limit=50`)).map(r => ({ ...r, date: r.created_at }));
  else if (O.kind === 'claude') {
    const snap = await db.collection('runs').limit(500).get();
    rows = snap.docs.flatMap(d => { const x = d.data() || {}; return (Array.isArray(x.runs) ? x.runs.slice(0, 10) : []).filter(Boolean).map(r => ({ ...r, mine: d.id === uid })); });
  } else rows = SB.save.data.localRuns;
  return rows.filter(r => r.arena === arena).map(r => ({ ...clean(r), mine: !!r.mine })).sort((a, b) => b.score - a.score).slice(0, 50);
};

// Keeps a local copy first, so a run is never lost if the network post fails.
O.post = async run => {
  if (run.cheated) throw new Error('Runs with cheats cannot be posted.');
  const r = clean({ ...run, date: SB.util.today() });
  const d = SB.save.data;
  d.localRuns = [...d.localRuns, r].sort((a, b) => b.score - a.score).slice(0, 20); SB.save.write();
  await O.ready();
  if (O.kind === 'supabase') { const { date, ...row } = r; await rest('runs', { method: 'POST', body: JSON.stringify(row), headers: { Prefer: 'return=minimal' } }); return 'Posted to the global leaderboard.'; }
  if (O.kind === 'claude') {
    if (!uid) throw new Error('Sign in to post. Your run is saved on this device.');
    const ref = db.doc('runs/' + uid), snap = await ref.get();
    const old = snap.exists && Array.isArray(snap.data().runs) ? snap.data().runs : [];
    try { await ref.set({ runs: [...old, r].sort((a, b) => b.score - a.score).slice(0, 10) }); }
    catch { throw new Error('You have view-only access here, so the run is saved on this device only.'); }
    return 'Posted to the shared leaderboard.';
  }
  return 'Saved to this device\'s leaderboard. The online board is not set up yet.';
};
})();
