# SCRAPBOUND 1.6

No build step and nothing to install. Open `index.html` to play offline.

## Abilities
Each robot has 4 or 5 ability slots and starts with one ability.

| Control | What it does |
|---|---|
| Q E R F C, or click the icon | use an active ability |
| Tab or B | upgrade panel: spend tech points, evolve abilities, see synergies and boss rewards |

Passive abilities work on their own. You earn a tech point every second wave and two per boss.
An ability evolves at level 5 once you own the stat upgrade shown on its card. Stat upgrades and
boss rewards use no slot. When your slots are full you can replace an ability, after inspecting it.
In co-op, both players need the same version of the game.

## Ultimates

Every robot charges its own ultimate by fighting. Press V, right-click or the on-screen button. A single ultimate can take at most a slice of a boss's health. Code: `js/ults.js`.

- Scout: Slipstorm (slowed time)
- Tank: Wrecking Ball
- Engineer: Titan Frame (giant mech)
- Phantom: Thousand Cuts
- Lancer: Sunpiercer (beam)
- Tesla: Supercell (lightning storm)
- Inferno: Meteor Fall

## Bosses
Each boss has three phases, starting at full health, 65% and 25%. Red and coloured shapes show where an
attack will land. After an attack the boss is **exposed** and takes extra damage, and enough damage
staggers it. Dashing passes through shockwaves and beams.

## Midnight Mayhem (event mode)

A ten-wave, New Year's-themed challenge opened from the main menu. It ignores the clock and the calendar, so it can be played at any time and replayed without limit. Solo only, and its runs are not posted to the leaderboard or counted toward standard unlocks.

- Waves 1-3: regular and elite machines. Wave 4: Party Popper invasion. Wave 5: Foreman Fizz. Waves 6-9: stronger machines, each with a different random chaos modifier. Wave 10: The Midnight Engine.
- Golden machines drop tokens. Crates give timed boosts, including the Firework Launcher.
- Tokens buy event cosmetics. Winning unlocks two more and a victory celebration. Collectibles grant titles.

Code: `js/mayhem.js` (rules), `js/mayhemboss.js`, `js/mayhemart.js`, `js/mayhemui.js`.

## Put it online (GitHub Pages)
1. Create a repository named `<your-name>.github.io` (or any name).
2. Upload everything in this folder, keeping the `js`, `css` and `fonts` folders.
3. In the repository: Settings > Pages > Deploy from a branch > `main` / root.
4. Your game appears at the address GitHub shows there. Online co-op works from this address.

## Turn on the global leaderboard
1. Create a free project at https://supabase.com
2. Open the SQL editor, paste `supabase.sql`, run it.
3. Copy the project URL and the public **anon** (publishable) key into `js/config.js`. Never use the service_role/secret key.
4. Upload the changed `config.js`.

Until then the leaderboard only shows runs from your own browser.

### Know the limits
Scores are calculated in the player's browser, so a determined person can post a fake one.
The database rejects impossible values, but it cannot prove a run happened. Delete bad rows in the
Supabase table editor. There is also no name filter or posting rate limit.

## Co-op
Play > Online co-op. One player creates a code, the other types it in. It uses the free public
PeerJS broker to introduce the two browsers; some school or office networks block direct connections.
The host should keep the game tab visible.

## Adding content
Robots, enemies, bosses, arenas, upgrades, cosmetics, quests and achievements are entries in `js/data.js`.
Abilities, synergies, boss rewards and weapons are in `js/abilities.js`; elites and wave patterns in `js/waves.js`.
- New enemy: add the entry, an AI function in `js/enemies.js` and a drawing in `js/art.js`.
- New boss: add the entry, its attacks and phase lists in `js/bosses.js` and a drawing in `js/bossart.js`.
- New robot: add the entry in `js/data.js` and a chassis in `js/robots.js`. Also add it to the list in `supabase.sql`.
- New arena: add the entry (and add it to `supabase.sql`).

| File | What it holds |
|---|---|
| game.js | run state, waves, levelling, camera, rendering |
| abilities.js | abilities, synergies, evolutions, boss rewards |
| waves.js | elite variants and encounters |
| loadout.js | ability bar, choice cards, upgrade panel, run stats |
| entities.js | player, weapons, projectiles, pickups, damage |
| enemies.js | enemy AI |
| bosses.js | boss phases, attacks, stagger and defeat |
| bossart.js | boss drawing and attack warnings |
| art.js | all drawing |
| ui.js | menus and HUD |
| save.js | saving, progression, quests, shop |
| online.js / coop.js | leaderboard and multiplayer |
| audio.js | sound and music |

## Admin panel
Settings > Open admin panel, or press the backtick key (`) during a run. It asks for the passcode.
Runs that use a cheat cannot be posted to the leaderboard from the game.

To change the passcode, open the game, open the browser console and run (capital letters, 12 or more characters):

    await SB.admin.hashCode('YOUR-NEW-CODE', 'any-random-text')

Put the random text in `adminSalt` and the result in `adminHash` in `js/config.js`.

The passcode only keeps casual players out. The game runs in the player's browser, so someone who
knows developer tools can cheat without it.
