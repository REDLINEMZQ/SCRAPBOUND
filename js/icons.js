'use strict';
// Hand-drawn line icons on a 24x24 grid. No emoji or system glyphs anywhere in the interface.
(() => {
const P = {
  // upgrades
  plasma: 'M12 2l6 10-6 10-6-10zM12 8l2.5 4-2.5 4-2.5-4z', rapid: 'M4 5l7 7-7 7M12 5l7 7-7 7', crit: 'M12 2v6M12 16v6M2 12h6M16 12h6M12 10l2 2-2 2-2-2z',
  overload: 'M12 2l2.5 6.5L21 6l-3.5 6L21 18l-6.5-2.500L12 22l-2.500-6.500L3 18l3.500-6L3 6l6.500 2.500z', explosive: 'M12 7a5 5 0 100 10 5 5 0 000-10zM12 1v3M12 20v3M1 12h3M20 12h3M4 4l2.500 2.500M17.500 17.500L20 20M20 4l-2.500 2.500M6.500 17.500L4 20',
  pierce: 'M2 12h18M15 6l6 6-6 6M7 5v4M7 15v4M11 5v4M11 15v4', multi: 'M4 12h6M10 12l9-8M10 12h11M10 12l9 8M16 4h3v3M19 17v3h-3', ricochet: 'M3 4l8 14 4-9 6 9M21 12v6h-6',
  blade: 'M12 2l2 4 4-1 0 4 4 3-4 3 0 4-4-1-2 4-2-4-4 1 0-4-4-3 4-3 0-4 4 1zM12 10a2 2 0 100 4 2 2 0 000-4z', velocity: 'M3 16h9M3 12h13M3 8h9M15 6l6 6-6 6',
  armor: 'M12 2l8 3v7c0 5-3.500 8-8 10-4.500-2-8-5-8-10V5z', plating: 'M4 4h16v7H4zM4 13h16v7H4zM7 7.500h2M15 7.500h2M7 16.500h2M15 16.500h2', shield: 'M12 2l8 3v7c0 5-3.500 8-8 10-4.500-2-8-5-8-10V5zM12 8a4 4 0 100 8 4 4 0 000-8z',
  repair: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z', barrier: 'M12 9a3 3 0 100 6 3 3 0 000-6zM6 6a8.500 8.500 0 000 12M18 6a8.500 8.500 0 010 12M3 3.500a13 13 0 000 17M21 3.500a13 13 0 010 17',
  leech: 'M20 9a8 8 0 00-14-3L4 8M4 3v5h5M4 15a8 8 0 0014 3l2-2M20 21v-5h-5', legs: 'M5 3h5v10l4 3v5H7l-2-5zM16 6l5 3-5 3', dashcd: 'M12 4a8 8 0 11-7.500 5M4 3v6h6M12 8v4l3 2',
  phase: 'M12 3a9 9 0 019 9M12 21a9 9 0 01-9-9M8 5l-2 1.500M5 8l-.8 2M16 19l2-1.500M19 16l.8-2M12 9a3 3 0 100 6 3 3 0 000-6z', afterburn: 'M12 2c1 5 7 7 7 13a7 7 0 01-14 0c0-3 2-5 3-6 0 3 1 4 2 4 1-3-1-6 2-11z',
  dronec: 'M9 9h6v6H9zM9 9L5 5M15 9l4-4M9 15l-4 4M15 15l4 4M2 5h6M16 5h6M2 19h6M16 19h6', magnet: 'M5 3h5v9a2 2 0 004 0V3h5v9a7 7 0 01-14 0zM5 7h5M14 7h5',
  chain: 'M7 7a3 3 0 100 6 3 3 0 000-6zM17 3a2 2 0 100 4 2 2 0 000-4zM16 15a3 3 0 100 6 3 3 0 000-6zM10 8.500l5-2.500M9.500 12l4.500 4', turret: 'M5 21h14l-3-6H8zM9 15V9h6v6M15 11h7M15 13h7',
  arc: 'M14 2L4 14h7l-1 8 10-12h-7z', reactor: 'M12 9a3 3 0 100 6 3 3 0 000-6zM12 2a10 10 0 100 20 10 10 0 000-20zM12 2v7M20.700 17l-6-3.500M3.300 17l6-3.500', second: 'M12 3v8M7 6a8 8 0 1010 0',
  shockwave: 'M12 10a2 2 0 100 4 2 2 0 000-4zM12 6a6 6 0 100 12 6 6 0 000-12zM12 2a10 10 0 100 20 10 10 0 000-20z', aegis: 'M12 2l9 5v10l-9 5-9-5V7zM12 7l5 2.700v5L12 18l-5-3.300v-5z',
  strike: 'M12 2v12M8 10l4 4 4-4M4 18h16M7 22h10M5 3l3 3M19 3l-3 3', overclock: 'M12 3a9 9 0 109 9M12 7v5l4 2M16 2l-2 5h4l-2 5', well: 'M12 12a2 2 0 012 2 4 4 0 01-4 4 6 6 0 01-6-6 8 8 0 018-8 10 10 0 0110 10',
  orb: 'M12 8a4 4 0 100 8 4 4 0 000-8zM3 12c0-3 4-5 9-5s9 2 9 5-4 5-9 5-9-2-9-5z', saw: 'M12 2l2 4 4-1 0 4 4 3-4 3 0 4-4-1-2 4-2-4-4 1 0-4-4-3 4-3 0-4 4 1zM12 10a2 2 0 100 4 2 2 0 000-4z',
  drone: 'M9 9h6v6H9zM9 9L5 5M15 9l4-4M9 15l-4 4M15 15l4 4M2 5h6M16 5h6M2 19h6M16 19h6', field: 'M13 2L7 12h4l-2 10 8-13h-4l2-7zM3 7l2 3M21 7l-2 3M3 18l3-2M21 18l-3-2', nanite: 'M12 2l8 3v7c0 5-3.500 8-8 10-4.500-2-8-5-8-10V5zM8 12h8M12 8v8',
  mayhem: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3M12 11a1 1 0 100 2 1 1 0 000-2z', token: 'M12 3l2.800 5.700 6.200.900-4.500 4.400 1.100 6.200L12 17.300l-5.600 2.900 1.100-6.200L3 9.600l6.200-.900z',
  _heal: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  // interface
  play: 'M6 3l15 9-15 9z', garage: 'M3 21V9l9-6 9 6v12M7 21v-8h10v8M7 17h10', wardrobe: 'M9 3l3 3 3-3 6 4-3 5-2-1v10H8V11l-2 1-3-5z', market: 'M4 7h16l-1.500 9h-13zM4 7L3 3H1M8 20a1 1 0 100 2 1 1 0 000-2zM16 20a1 1 0 100 2 1 1 0 000-2z',
  quests: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h3', collection: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', leaderboard: 'M3 21v-8h5v8M9.500 21V5h5v16M16 21v-11h5v11M2 21h20',
  settings: 'M12 8a4 4 0 100 8 4 4 0 000-8zM10 2h4l.700 3 2 1 2.800-1.300 2 3.400-2.300 2v2.800l2.300 2-2 3.400-2.800-1.300-2 1-.700 3h-4l-.700-3-2-1-2.800 1.300-2-3.400 2.300-2v-2.800l-2.300-2 2-3.400L7.300 6l2-1z',
  back: 'M10 5l-7 7 7 7M3 12h18', pause: 'M8 4v16M16 4v16', lock: 'M6 11h12v10H6zM8 11V7a4 4 0 018 0v4', check: 'M4 13l5 5L20 6',
  scrap: 'M12 6a6 6 0 100 12 6 6 0 000-12zM12 2v4M12 18v4M2 12h4M18 12h4M12 10.500a1.500 1.500 0 100 3 1.500 1.500 0 000-3z', core: 'M12 2l8 6-8 14L4 8zM4 8h16M12 2v20', skull: 'M5 11a7 7 0 0114 0v5l-3 1v4H8v-4l-3-1zM9 11v2M15 11v2'
};
const NS = 'http://www.w3.org/2000/svg';
SB.icon = (name, cls = '') => {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ico ' + cls); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(NS, 'path'); p.setAttribute('d', P[name] || P.core); s.append(p);
  return s;
};
})();
