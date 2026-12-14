# Emberfall Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/iAm-182/emberfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/iAm-182/emberfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)


A turn-based tactics game in the browser: four classes — lancer, archer,
medic, mage — against Captain Vex's six-strong warband on a 10x8 battlefield
split by a river with a single bridge.

- Speed-ordered turns with a visible turn-order bar; move, then strike.
- Terrain changes the plan: forest cover (-25% to be hit), high ground
  (+2 attack, +1 range), a fort (+2 defense), rocks and river impassable.
- Damage previews before you commit: hit chance, damage, lethality and the
  counterattack coming back. Misses say why ("Missed — forest cover!").
- Class abilities that combine: the lancer's charge, the archer's long shot
  from high ground, the medic's mend, the mage's ember splash.
- Enemy AI that focus-fires the wounded, finishes kills, keeps ranged units
  at bow distance and values cover.

Play: serve `game/` with any static server and open `index.html`.
Mouse or keyboard (arrows/WASD, Enter, Esc, Tab, Space).

Source layout, one job per file: `game/src/grid.js` (map, movement and
attack ranges), `units.js` (classes and warbands), `ai.js` (enemy brain),
`ui.js` (combat forecasts and feedback), `render.js` (all drawing),
`input.js` (mouse and keyboard), `game.js` (turn flow).
