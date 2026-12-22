# THE TRACK TURNS

[![Make the best kart racer game on make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/competitions/best-kart-racer-game-20261222-1600)
[![Rank on make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600/eager-otter-56/the-track-turns/rank.svg)](https://make.fun/competitions/best-kart-racer-game-20261222-1600)
[![Reward on make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600/eager-otter-56/the-track-turns/reward.svg)](https://make.fun/competitions/best-kart-racer-game-20261222-1600)

A kart racer where the circuit rebuilds itself every lap: a dockyard crane
rotates one track section on a turntable, opening or closing a shortcut
worth real seconds, and the racing line changes under you.

**12 races · 6 circuits · 24 rotating sections · 18 items · 8 rival drivers**
— every number counted from the game's own data tables at runtime.

## Play

Serve `game/` with any static server (or `node serve.ts`) and open it in a
desktop browser. No network, no build step, all art drawn in code.

- **WASD / arrow keys** — drive (hold Shift to drift)
- **Space / E** — use the item from the crate you picked up
- **Mouse hold** — accelerate, steer by pointer side
- **Enter** — season board to the grid; **1 / 2** — between-race tuning
  (long gears vs grip tires); **R** — restart the race

Each race is 3 laps against 8 rivals with named traits (late braker, cut
hunter, item gambler...). Item crates hand stronger comeback tools to karts
running at the back. Watch the pit board and the crane clock: when section
C turns, the shortcut worth +2.4s at Crane Yard may slam shut.

Screenshot presets: `?shot=grid|race|board|finish`. Self-test: `?test=1`.

## Hand-in

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output
directory and writes `dossier.json` via the vendored `vendor/makefun-game.ts`.
