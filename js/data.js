'use strict';
// All game content lives here. Add an entry to add a robot, enemy, upgrade, cosmetic, arena or quest.
(() => {
const D = SB.data = {};

D.robots = {
  scout: { name: 'THE SCOUT', tag: 'Fast and fragile', unlock: null,
    hp: 90, speed: 285, damage: 11, rate: 3.6, armor: 0, crit: .08, dashCd: 1.8, pickup: 90, radius: 17,
    ability: 'Slipstream', abilityText: 'Each dash leaves you with +40% attack speed for 2 seconds.',
    desc: 'A courier frame with overtuned servos. Wins by never being where the hit lands.' },
  tank: { name: 'THE TANK', tag: 'Heavy and stubborn', unlock: { stat: 'bestWave', n: 8, text: 'Reach wave 8' },
    hp: 190, speed: 205, damage: 15, rate: 2.4, armor: .18, crit: .04, dashCd: 3.0, pickup: 90, radius: 22,
    ability: 'Ram Plating', abilityText: 'Dashing into enemies deals heavy damage and knocks them back.',
    desc: 'A demolition chassis. Slow to turn, very hard to stop.' },
  engineer: { name: 'THE ENGINEER', tag: 'Balanced, with help', unlock: { stat: 'kills', n: 250, text: 'Defeat 250 enemies in total' },
    hp: 125, speed: 240, damage: 12, rate: 3.0, armor: .06, crit: .05, dashCd: 2.4, pickup: 110, radius: 18,
    ability: 'Field Kit', abilityText: 'Starts with a companion drone. Drones and turrets deal +40% damage.',
    desc: 'A maintenance unit that never works alone.' },
  phantom: { name: 'THE PHANTOM', tag: 'Glass assassin', unlock: { stat: 'bestWave', n: 5, text: 'Reach wave 5' },
    hp: 75, speed: 300, damage: 10, rate: 3.9, armor: 0, crit: .18, dashCd: 1.5, pickup: 90, radius: 16,
    ability: 'Ghost Edge', abilityText: 'For 1.5 seconds after a dash, every shot and swing is a critical hit.',
    desc: 'A stealth frame that strikes out of its own afterimage.' },
  lancer: { name: 'THE LANCER', tag: 'Long-range precision', unlock: { stat: 'kills', n: 600, text: 'Defeat 600 enemies in total' },
    hp: 105, speed: 225, damage: 26, rate: 1.5, armor: .04, crit: .1, dashCd: 2.6, pickup: 100, radius: 18,
    ability: 'Railframe', abilityText: 'Fast rail shots that pass through 2 extra enemies.',
    desc: 'A survey tower refitted with a mag-rail. Every shot counts.' },
  tesla: { name: 'THE TESLA', tag: 'Chain lightning', unlock: { stat: 'bestWave', n: 10, text: 'Reach wave 10' },
    hp: 115, speed: 245, damage: 10, rate: 3.2, armor: .05, crit: .05, dashCd: 2.3, pickup: 130, radius: 18,
    ability: 'Live Wire', abilityText: 'Every 4th attack releases lightning that jumps between enemies.',
    desc: 'A walking capacitor bank, hovering on its own charge.' },
  inferno: { name: 'THE INFERNO', tag: 'Area burner', unlock: { stat: 'kills', n: 1500, text: 'Defeat 1,500 enemies in total' },
    hp: 145, speed: 225, damage: 10, rate: 2.5, armor: .1, crit: .04, dashCd: 2.5, pickup: 90, radius: 20,
    ability: 'Furnace Heart', abilityText: 'Shots explode on impact and dashes leave a burning trail.',
    desc: 'A smelter unit that brought its furnace with it.' }
};

D.enemies = {
  scrapper: { name: 'Scrapper', hp: 30, speed: 118, dmg: 9, r: 15, xp: 4, scrap: 1, color: '#ff8a3d', from: 1, cost: 1 },
  drone:    { name: 'Drone', hp: 18, speed: 195, dmg: 7, r: 12, xp: 4, scrap: 1, color: '#5fe3ff', from: 2, cost: 1, flying: true },
  ranger:   { name: 'Ranger', hp: 34, speed: 105, dmg: 9, r: 15, xp: 7, scrap: 2, color: '#b77bff', from: 3, cost: 2 },
  bomber:   { name: 'Bomber', hp: 40, speed: 130, dmg: 24, r: 16, xp: 8, scrap: 2, color: '#ff4d5e', from: 4, cost: 2.5 },
  bruiser:  { name: 'Bruiser', hp: 160, speed: 66, dmg: 22, r: 27, xp: 16, scrap: 5, color: '#ffc23d', from: 6, cost: 4 },
  sentinel: { name: 'Sentinel', hp: 420, speed: 80, dmg: 16, r: 30, xp: 45, scrap: 14, color: '#ff5ad1', from: 7, cost: 10, elite: true }
};

D.bosses = {
  titan:  { name: 'THE SCRAP TITAN', sub: 'Industrial demolition unit', hp: 2000, speed: 78, dmg: 26, r: 62, xp: 220, scrap: 80, color: '#ff8a3d' },
  warden: { name: 'THE CORE WARDEN', sub: 'Guardian of the reactor', hp: 3200, speed: 70, dmg: 18, r: 54, xp: 300, scrap: 120, color: '#4fd8ff' }
};

D.arenas = {
  scrapyard: { name: 'THE SCRAPYARD', desc: 'Rusted hulks and dead cranes. Basic machines.', floor: '#14161c', line: '#232833', accent: '#ff8a3d', accent2: '#4fd8ff',
    mult: 1, waves: 20, bosses: { 5: 'titan', 10: 'warden', 15: 'titan', 20: 'warden' }, offset: 0, unlock: null },
  reactor: { name: 'REACTOR FACILITY', desc: 'Live energy vents erupt on a timer. Advanced machines arrive early.', floor: '#0c1620', line: '#173042', accent: '#3df0ff', accent2: '#9b6bff',
    mult: 1.3, waves: 20, bosses: { 5: 'warden', 10: 'titan', 15: 'warden', 20: 'titan' }, offset: 2, hazards: true, unlock: { stat: 'bestWave', n: 7, text: 'Reach wave 7' } },
  factory: { name: 'THE FORGOTTEN FACTORY', desc: 'Darkness, running presses, and elite patrols.', floor: '#100d16', line: '#261d36', accent: '#b77bff', accent2: '#ff5a3d',
    mult: 1.65, waves: 20, bosses: { 5: 'titan', 10: 'warden', 15: 'titan', 20: 'warden' }, offset: 4, dark: true, unlock: { stat: 'bestWave', n: 12, text: 'Reach wave 12' } }
};

D.rarity = {
  common:    { name: 'Common', color: '#9fb0c3', w: 60 },
  rare:      { name: 'Rare', color: '#4fb8ff', w: 28 },
  epic:      { name: 'Epic', color: '#b77bff', w: 10 },
  legendary: { name: 'Legendary', color: '#ffb43d', w: 3 }
};

// apply(player) runs once per stack. Behaviour upgrades are read from player.mods by the game systems.
const up = (id, name, cat, rarity, max, icon, desc, apply) => ({ id, name, cat, rarity, max, icon, desc, apply });
const mod = (k, v = 1) => p => { p.mods[k] = (p.mods[k] || 0) + v; };
D.upgrades = [
  up('plasma', 'Plasma Damage', 'Offensive', 'common', 6, '◆', '+18% weapon damage.', p => { p.damage *= 1.18; }),
  up('rapid', 'Rapid Fire', 'Offensive', 'common', 6, '≫', '+15% attack speed.', p => { p.rate *= 1.15; }),
  up('crit', 'Critical Systems', 'Offensive', 'common', 5, '✦', '+9% critical hit chance.', p => { p.crit += .09; }),
  up('overload', 'Overload Matrix', 'Offensive', 'rare', 3, '✸', 'Critical hits deal +50% more damage.', p => { p.critMult += .5; }),
  up('explosive', 'Explosive Rounds', 'Offensive', 'epic', 3, '✺', 'Shots burst on impact, damaging nearby enemies.', mod('explosive')),
  up('pierce', 'Piercing Core', 'Offensive', 'rare', 4, '➤', 'Shots pass through 1 more enemy.', mod('pierce')),
  up('multi', 'Split Barrel', 'Offensive', 'epic', 3, '⫸', 'Fire 1 extra projectile. Each shot deals 12% less.', p => { p.mods.multi = (p.mods.multi || 0) + 1; p.damage *= .88; }),
  up('ricochet', 'Ricochet Coil', 'Offensive', 'rare', 3, '⤨', 'Shots bounce to another enemy after a hit.', mod('ricochet')),
  up('blade', 'Orbital Saw', 'Offensive', 'epic', 4, '✹', 'A spinning saw blade circles you, shredding what it touches.', mod('blades')),
  up('velocity', 'Rail Accelerator', 'Offensive', 'common', 3, '↟', '+22% projectile speed, +8% damage and more knockback.', p => { p.shotSpeed *= 1.22; p.damage *= 1.08; p.knock *= 1.25; }),
  up('armor', 'Reinforced Armor', 'Defensive', 'common', 5, '⬢', 'Take 9% less damage.', p => { p.armor = 1 - (1 - p.armor) * .91; }),
  up('plating', 'Extra Plating', 'Defensive', 'common', 6, '▣', '+25 maximum health and repair 25.', p => { p.maxHp += 25; p.hp = Math.min(p.maxHp, p.hp + 25); }),
  up('shield', 'Emergency Shield', 'Defensive', 'rare', 4, '◎', 'A shield absorbs 30 damage and recharges after 7 quiet seconds.', p => { p.maxShield += 30; p.shield = p.maxShield; }),
  up('repair', 'Repair Protocol', 'Defensive', 'rare', 4, '✚', 'Restore 1.4 health every second.', mod('regen', 1.4)),
  up('barrier', 'Magnetic Barrier', 'Defensive', 'epic', 3, '⌾', 'Enemy shots near you slow down. Stacks also widen the field.', mod('barrier')),
  up('leech', 'Salvage Welder', 'Defensive', 'rare', 3, '♻', '4% chance per stack to repair 6 health on a kill.', mod('leech')),
  up('legs', 'Overclocked Legs', 'Movement', 'common', 5, '⇶', '+10% movement speed.', p => { p.speed *= 1.1; }),
  up('dashcd', 'Emergency Dash', 'Movement', 'common', 4, '↺', 'Dash recharges 18% faster.', p => { p.dashCdMax *= .82; }),
  up('phase', 'Phase Shift', 'Movement', 'rare', 2, '◌', 'Stay invulnerable for longer after dashing.', mod('phase')),
  up('afterburn', 'Afterburner', 'Movement', 'rare', 3, '♨', 'Dashing leaves a burning trail.', mod('afterburn')),
  up('dronec', 'Drone Companion', 'Special', 'epic', 3, '✥', 'A drone follows you and shoots nearby enemies.', mod('drones')),
  up('magnet', 'Scrap Magnet', 'Special', 'common', 4, '∩', '+55% pickup range and +8% scrap value.', p => { p.pickup *= 1.55; p.scrapMult += .08; }),
  up('chain', 'Chain Reaction', 'Special', 'epic', 3, '☢', 'Defeated enemies have a 20% chance per stack to explode.', mod('chain')),
  up('turret', 'Auto Turret', 'Special', 'rare', 3, '⌖', 'Every 14 seconds, deploy a turret that lasts 8 seconds.', mod('turret')),
  up('arc', 'Arc Capacitor', 'Special', 'legendary', 2, 'ϟ', 'Every 4th attack releases lightning that jumps between enemies.', mod('arc')),
  up('reactor', 'Core Meltdown', 'Offensive', 'legendary', 1, '☀', '+40% damage and +25% attack speed.', p => { p.damage *= 1.4; p.rate *= 1.25; }),
  up('second', 'Second Boot', 'Defensive', 'legendary', 1, '⏻', 'Once per run, reboot with half health instead of being destroyed.', mod('revive'))
];
D.upgradeById = Object.fromEntries(D.upgrades.map(u => [u.id, u]));

D.cosmeticCats = { skin: 'Robot Skins', head: 'Head Designs', armor: 'Armor', trail: 'Trails', attack: 'Attack Effects', boom: 'Elimination Effects' };
const C = (id, cat, name, desc, price, cur, look, extra) => ({ id, cat, name, desc, price, cur, ...look, ...extra });
D.cosmetics = [
  C('skin_factory', 'skin', 'Factory Grey', 'Original experimental paint.', 0, 'scrap', { c1: '#8d9bb0', c2: '#3a4456', glow: '#4fd8ff' }),
  C('skin_rust', 'skin', 'Rust Bucket', 'Years in the yard, worn with pride.', 250, 'scrap', { c1: '#b9653a', c2: '#4b2a1c', glow: '#ffb43d' }),
  C('skin_hazard', 'skin', 'Hazard Stripe', 'Warning yellow over black steel.', 450, 'scrap', { c1: '#f2c230', c2: '#2a2a2e', glow: '#fff1a8' }),
  C('skin_void', 'skin', 'Void Lacquer', 'Deep violet with a reactor hum.', 40, 'core', { c1: '#4b3b7a', c2: '#17112b', glow: '#d08bff' }),
  C('skin_frost', 'skin', 'Cryo White', 'Coolant-frosted shell.', 800, 'scrap', { c1: '#e8f4ff', c2: '#6c87a8', glow: '#8ff2ff' }),
  C('skin_gold', 'skin', 'Foundry Gold', 'Reward for conquering an arena.', 0, 'ach', { c1: '#ffd76a', c2: '#7a5214', glow: '#fff0c0' }),
  C('head_visor', 'head', 'Visor', 'Standard sensor strip.', 0, 'scrap', { shape: 'visor' }),
  C('head_optic', 'head', 'Mono Optic', 'One big curious eye.', 200, 'scrap', { shape: 'optic' }),
  C('head_antenna', 'head', 'Signal Antenna', 'Still listening for humans.', 320, 'scrap', { shape: 'antenna' }),
  C('head_horns', 'head', 'Forklift Horns', 'Salvaged tines, mounted forward.', 600, 'scrap', { shape: 'horns' }),
  C('head_halo', 'head', 'Core Halo', 'A ring of contained plasma.', 60, 'core', { shape: 'halo' }),
  C('armor_none', 'armor', 'Bare Chassis', 'No extra plating.', 0, 'scrap', { shape: 'none' }),
  C('armor_pads', 'armor', 'Shoulder Pads', 'Cut from a press housing.', 300, 'scrap', { shape: 'pads' }),
  C('armor_spikes', 'armor', 'Rebar Spikes', 'Looks unfriendly. Changes nothing else.', 550, 'scrap', { shape: 'spikes' }),
  C('armor_ring', 'armor', 'Gyro Ring', 'A slowly turning stabiliser.', 35, 'core', { shape: 'ring' }),
  C('armor_crown', 'armor', 'Titan Plate', 'Taken from the Scrap Titan.', 0, 'ach', { shape: 'titan' }),
  C('trail_none', 'trail', 'No Trail', 'Clean movement.', 0, 'scrap', { color: null }),
  C('trail_spark', 'trail', 'Weld Sparks', 'Hot orange flecks.', 280, 'scrap', { color: '#ffa13d' }),
  C('trail_ion', 'trail', 'Ion Wake', 'Cool blue exhaust.', 500, 'scrap', { color: '#4fd8ff' }),
  C('trail_violet', 'trail', 'Violet Static', 'Crackling purple motes.', 30, 'core', { color: '#c07bff' }),
  C('atk_plasma', 'attack', 'Blue Plasma', 'Factory-issue bolts.', 0, 'scrap', { color: '#6fe6ff', style: 'bolt' }),
  C('atk_ember', 'attack', 'Ember Slugs', 'Molten rivets.', 350, 'scrap', { color: '#ff9a3d', style: 'orb' }),
  C('atk_toxic', 'attack', 'Coolant Needles', 'Sharp green slivers.', 500, 'scrap', { color: '#7dff9a', style: 'needle' }),
  C('atk_prism', 'attack', 'Prism Shards', 'Shifting colour fragments.', 55, 'core', { color: 'prism', style: 'shard' }),
  C('boom_sparks', 'boom', 'Sparks', 'A standard shower of parts.', 0, 'scrap', { color: null, style: 'sparks' }),
  C('boom_rings', 'boom', 'Pulse Ring', 'Enemies fold into a shockwave.', 400, 'scrap', { color: '#4fd8ff', style: 'ring' }),
  C('boom_confetti', 'boom', 'Bolt Confetti', 'Celebrate every scrapping.', 600, 'scrap', { color: 'prism', style: 'confetti' }),
  C('boom_void', 'boom', 'Implosion', 'Pulled into nothing.', 0, 'ach', { color: '#c07bff', style: 'implode' }),
  // bright set
  C('skin_cyan', 'skin', 'Neon Cyan', 'Electric shell with white piping.', 500, 'scrap', { c1: '#2fe4ff', c2: '#0c5f96', glow: '#8dfaff', trim: '#ffffff' }),
  C('skin_magenta', 'skin', 'Hot Magenta', 'Loud pink with cyan trim.', 600, 'scrap', { c1: '#ff3fae', c2: '#6d1560', glow: '#ff9fdc', trim: '#5ef2ff' }),
  C('skin_lime', 'skin', 'Lime Surge', 'Acid green, impossible to miss.', 600, 'scrap', { c1: '#a6ff2e', c2: '#1f6b3a', glow: '#dcff7a', trim: '#f6fff0' }),
  C('skin_cobalt', 'skin', 'Cobalt Strike', 'Deep electric blue with gold lines.', 700, 'scrap', { c1: '#3d6dff', c2: '#141f78', glow: '#8fb4ff', trim: '#ffd83d' }),
  C('skin_sunset', 'skin', 'Sunset Drive', 'Tangerine fading into raspberry.', 750, 'scrap', { c1: '#ff9a2a', c2: '#b01d74', glow: '#ffd27a', trim: '#ff5ab4' }),
  C('skin_candy', 'skin', 'Cotton Circuit', 'Soft pink over ultraviolet.', 850, 'scrap', { c1: '#ffa6e0', c2: '#5646e8', glow: '#bff4ff', trim: '#7df3ff' }),
  C('skin_mint', 'skin', 'Mint Voltage', 'Cool mint and teal.', 450, 'scrap', { c1: '#62ffd2', c2: '#12636b', glow: '#c2fff0', trim: '#ffffff' }),
  C('skin_crimson', 'skin', 'Crimson Chrome', 'Candy red, mirror finish.', 35, 'core', { c1: '#ff2f4e', c2: '#5c0a22', glow: '#ff9aa8', trim: '#ffffff' }),
  C('skin_obsidian', 'skin', 'Obsidian Neon', 'Black glass lit from inside.', 50, 'core', { c1: '#333a58', c2: '#0b0c17', glow: '#2dffb6', trim: '#2dffb6' }),
  C('skin_aurora', 'skin', 'Aurora', 'Drifts between green and violet.', 65, 'core', { c1: '#4dffc3', c2: '#3a2a8a', glow: '#9dffe0', trim: '#ffffff', anim: [140, 150] }),
  C('skin_prism', 'skin', 'Prism Core', 'Cycles through every colour.', 90, 'core', { c1: '#ff5ad1', c2: '#3b2a8c', glow: '#8ff2ff', trim: '#ffffff', anim: [0, 360] }),
  C('head_ears', 'head', 'Neon Fox Ears', 'Glowing audio receivers.', 550, 'scrap', { shape: 'ears' }),
  C('head_phones', 'head', 'Bass Headset', 'Pulses to a beat only it hears.', 500, 'scrap', { shape: 'phones' }),
  C('head_fin', 'head', 'Plasma Mohawk', 'A crest of living flame.', 40, 'core', { shape: 'fin' }),
  C('head_crown', 'head', 'Jewel Crown', 'Gold with three hot gems.', 60, 'core', { shape: 'crown' }),
  C('armor_cape', 'armor', 'Neon Cape', 'Two-tone and always in the wind.', 650, 'scrap', { shape: 'cape' }),
  C('armor_crystal', 'armor', 'Orbit Crystals', 'Six shards in slow orbit.', 45, 'core', { shape: 'crystal' }),
  C('armor_wings', 'armor', 'Photon Wings', 'Hard-light blades on your back.', 75, 'core', { shape: 'wings' }),
  C('trail_pixel', 'trail', 'Pixel Stream', 'Hot pink blocks.', 350, 'scrap', { color: '#ff4fd8', style: 'pixel' }),
  C('trail_bubble', 'trail', 'Bubble Drive', 'Aqua rings in your wake.', 400, 'scrap', { color: '#3ff0ff', style: 'ring' }),
  C('trail_zap', 'trail', 'Lime Lightning', 'Snapping green arcs.', 550, 'scrap', { color: '#a6ff2e', style: 'zap' }),
  C('trail_stars', 'trail', 'Starfall', 'Leave gold stars behind.', 30, 'core', { color: '#ffe14d', style: 'star' }),
  C('trail_rainbow', 'trail', 'Rainbow Rush', 'Every colour, all at once.', 55, 'core', { color: 'prism', style: 'star' }),
  C('atk_frost', 'attack', 'Frost Orbs', 'Bright white-blue spheres.', 450, 'scrap', { color: '#bfefff', style: 'orb' }),
  C('atk_laser', 'attack', 'Magenta Lasers', 'Long hot-pink beams.', 650, 'scrap', { color: '#ff3fae', style: 'beam' }),
  C('atk_zap', 'attack', 'Volt Forks', 'Jagged lime lightning.', 700, 'scrap', { color: '#b8ff3d', style: 'zap' }),
  C('atk_star', 'attack', 'Nova Stars', 'Spinning gold stars.', 40, 'core', { color: '#ffe14d', style: 'star' }),
  C('atk_heart', 'attack', 'Love Bytes', 'Fired with affection.', 45, 'core', { color: '#ff6fae', style: 'heart' }),
  C('boom_pixel', 'boom', 'Pixel Burst', 'Enemies break into bright blocks.', 500, 'scrap', { color: 'prism', style: 'pixel' }),
  C('boom_stars', 'boom', 'Star Shower', 'A spray of stars.', 40, 'core', { color: '#ffe14d', style: 'star' }),
  C('boom_nova', 'boom', 'Supernova', 'Double shockwave and light.', 70, 'core', { color: '#8ff2ff', style: 'nova' })
];
D.cosmeticById = Object.fromEntries(D.cosmetics.map(c => [c.id, c]));

// stat: key incremented by the game. run:true means it must be reached within one run.
D.dailyPool = [
  { id: 'd_kill', text: 'Defeat 80 enemies', stat: 'kills', goal: 80, scrap: 120, core: 4 },
  { id: 'd_scrap', text: 'Collect 200 scrap', stat: 'scrap', goal: 200, scrap: 100, core: 4 },
  { id: 'd_waves', text: 'Clear 10 waves', stat: 'waves', goal: 10, scrap: 140, core: 5 },
  { id: 'd_ranger', text: 'Eliminate 20 Rangers', stat: 'kill_ranger', goal: 20, scrap: 130, core: 5 },
  { id: 'd_drone', text: 'Swat 25 Drones', stat: 'kill_drone', goal: 25, scrap: 110, core: 4 },
  { id: 'd_dash', text: 'Dash 60 times', stat: 'dashes', goal: 60, scrap: 80, core: 3 },
  { id: 'd_elite', text: 'Destroy 3 Sentinels', stat: 'kill_sentinel', goal: 3, scrap: 180, core: 8 },
  { id: 'd_level', text: 'Gain 15 levels', stat: 'levels', goal: 15, scrap: 120, core: 4 }
];
D.milestones = [
  { id: 'm_k50', text: 'Defeat 50 enemies', stat: 'kills', goal: 50, scrap: 100, core: 5 },
  { id: 'm_k1000', text: 'Defeat 1,000 enemies', stat: 'kills', goal: 1000, scrap: 800, core: 30 },
  { id: 'm_w10', text: 'Survive 10 waves in one run', stat: 'bestWave', goal: 10, scrap: 250, core: 10 },
  { id: 'm_titan', text: 'Defeat the Scrap Titan', stat: 'kill_titan', goal: 1, scrap: 200, core: 15 },
  { id: 'm_warden', text: 'Defeat the Core Warden', stat: 'kill_warden', goal: 1, scrap: 350, core: 20 },
  { id: 'm_scrap', text: 'Collect 500 scrap', stat: 'scrap', goal: 500, scrap: 150, core: 8 },
  { id: 'm_scout', text: 'Complete a run with the Scout (reach wave 5)', stat: 'run_scout', goal: 1, scrap: 150, core: 8 },
  { id: 'm_ranger', text: 'Eliminate 20 Rangers', stat: 'kill_ranger', goal: 20, scrap: 120, core: 6 }
];
D.achievements = [
  { id: 'a_first', name: 'First Boot', text: 'Finish your first run', stat: 'runs', goal: 1, title: 'Prototype' },
  { id: 'a_scrapper', name: 'Recycler', text: 'Defeat 500 enemies', stat: 'kills', goal: 500, title: 'Recycler', core: 20 },
  { id: 'a_titan', name: 'Titanfall', text: 'Defeat the Scrap Titan', stat: 'kill_titan', goal: 1, title: 'Titanbreaker', cosmetic: 'armor_crown' },
  { id: 'a_warden', name: 'Meltdown', text: 'Defeat the Core Warden', stat: 'kill_warden', goal: 1, title: 'Core Thief', cosmetic: 'boom_void' },
  { id: 'a_win', name: 'Scrapbound No More', text: 'Clear all 20 waves of any arena', stat: 'wins', goal: 1, title: 'Liberator', cosmetic: 'skin_gold' },
  { id: 'a_lv', name: 'Overbuilt', text: 'Reach level 20 in one run', stat: 'bestLevel', goal: 20, title: 'War Machine', core: 25 },
  { id: 'a_rich', name: 'Hoarder', text: 'Collect 5,000 scrap', stat: 'scrap', goal: 5000, title: 'Magpie', core: 25 },
  { id: 'a_coop', name: 'Linked Units', text: 'Finish a co-op run', stat: 'coopRuns', goal: 1, title: 'Wingman', core: 10 }
];
})();
