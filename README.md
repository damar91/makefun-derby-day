[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/damar91/makefun-derby-day/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/damar91/makefun-derby-day/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Derby Day — Azure Athletic vs Ember Rovers

An original 6v6 top-down arcade soccer game on an HTML canvas, with zero
dependencies. Azure Athletic (blue) host Ember Rovers (red) in a derby played
on a fully marked pitch: touchlines, halfway line, centre circle, penalty
boxes, small boxes, penalty spots and netted goals at both ends.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server, e.g. `node serve.ts`). You control the Azure outfielder nearest the
ball — a yellow ring marks him.

- **Move:** WASD or arrow keys
- **Pass:** Z (hold Shift for a through ball into space)
- **Shoot:** hold X to charge a rising shot, release to fire
- **Tackle:** C (one tackle cooldown per team)
- **Sprint:** Shift (drains stamina)

## Features

- Ground passes and through balls, two-man pressing AI, tackles on a
  per-team cooldown
- Goalkeepers who track the line, catch, parry or spill shots, and
  distribute long to the furthest free team-mate
- Stamina that drains with running and sprinting and slows tired players
- A 90-minute match clock compressed into 150 seconds, kick-off resets
  after every goal, a GOAL banner with a bouncing crowd, synthesized
  WebAudio sound (no audio files), and a full-time screen with match stats
- Deterministic seeded simulation: the same seed always replays the same
  match, in the browser and headlessly under Node

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via the kit library
- `game/` — the playable game (static files, no build step, no network)
  - `game/src/config.js` — all tuning, pitch geometry, teams, formation
  - `game/src/rng.js` — seeded deterministic RNG
  - `game/src/sim.js` — simulation core: ball, players, keepers, goals
  - `game/src/ai.js` — pressing, shape and build-up play
  - `game/src/render.js` — canvas renderer: pitch, kits, HUD, banner, stats
  - `game/src/input.js` — keyboard input
  - `game/src/audio.js` — synthesized WebAudio effects
  - `game/src/shots.js` — deterministic screenshot scenes (`?shot=`)
  - `game/src/main.js` — browser boot and live game loop
- `screenshots/` — real renders of the game at 1280×720
- `shots.json` — the screenshot scenes and seeds

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Licensed under the MIT License (see `LICENSE`).
