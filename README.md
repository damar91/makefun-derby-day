# Derby Day — Azure Athletic vs Ember Rovers

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/damar91/makefun-derby-day/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/damar91/makefun-derby-day/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

An original 6-a-side arcade soccer game for the browser, built for the [make.fun "best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600). Two invented clubs meet on a fully marked pitch in
front of a crowd that bounces when a goal goes in: Azure Athletic (sky blue,
you) against Ember Rovers (ember red, the computer).

## Play

Open `game/index.html` through any static server (or run `node serve.ts` and
visit http://localhost:8080). No network, no build step.

- **Move:** arrow keys or WASD — you control the Azure player nearest the ball,
  or the carrier; control switches automatically and the player is ringed in gold.
- **Pass:** J (aimed with the mouse when the pointer is on the pitch)
- **Shoot:** K, or click the mouse where you want the shot to go — shots rise.
- **Sprint:** hold L — it drains the stamina bar; tired players run and press slower.
- **Pause:** P. **Start / restart:** Enter.

A match runs a 90-minute clock compressed into 150 seconds. Goals restart with
a kick-off to the team that conceded; at 90:00 the whistle ends it and the
full-time screen shows the score, shots and saves. Keepers catch what they can
reach and parry the rest, the nearest opponents press the carrier and can win
the ball with a tackle, and team-mates hold a formation that shifts with the
ball — shape a move rather than chasing it.

Touchlines and goal lines play the ball back in (no throw-ins): the derby
never stops moving.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output and writes `dossier.json` with the vendored library.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `game/src/config.js` — every tuning number, team and colour.
- `game/src/random.js` — the seeded random source (mulberry32) that makes a
  seed play the same match every time.
- `game/src/input.js` — keyboard and mouse as one intent.
- `game/src/ai.js` — the team brains: shape, pressing, passing and shooting choices.
- `game/src/world.js` — the fixed-step match simulation and its rules.
- `game/src/render.js` — pitch, crowd, players, ball, scoreboard and screens.
- `game/src/audio.js` — synthesised kick, whistle and crowd sounds.
- `game/src/shots.js` — the deterministic `?shot=start|play|goal|end` scenes
  the screenshots in `screenshots/` were taken from.
- `game/src/main.js` — boot and the game loop.

## Screenshots

`screenshots/` holds real renders of this game's own code, taken headlessly in
Chrome from the `?shot=` scenes listed in `shots.json` at seed 7.

MIT licensed — see `LICENSE`.
