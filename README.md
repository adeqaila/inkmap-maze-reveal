# inkmap-maze-reveal

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/adeqaila/inkmap-maze-reveal/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/adeqaila/inkmap-maze-reveal/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**INKMAP MAZE — Reveal 100% of the Map · 16 Mazes · Ink Trails · Timed Exit Runs**

A top-down parchment maze game. You are the cartographer: every step inks the atlas, the
revealed-map percentage climbs toward 100%, and the red EXIT beacon is always marked on the
full visible maze. Sixteen seeded mazes grow from 13×9 to 29×17, each a timed, counted run
against par — timer, steps, score, ink cells x/y and exit distance all on a dense HUD, with a
live minimap, objective panel and 16-maze atlas tracker on the right. Tools: hint path (H),
ink burst (B), restart (R), pause (P). Ink 75% for +200, a full 100% map for +500, beat par
for a time bonus. Frame one is live gameplay — no title screen, no fog.

## Run it

Serve `game/` with any static server and open it in a desktop browser, e.g.
`python3 -m http.server -d game 8080`, then http://localhost:8080.
Play: WASD / arrow keys or click a corridor to walk there.

The entry program `main.ts` (Node, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
