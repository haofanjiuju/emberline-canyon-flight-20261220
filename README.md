# EMBERLINE — Canyon Fire Patrol: 6-Mission Biplane Flight Game (Rings, Water Drops, Cockpit View)

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/haofanjiuju/emberline-canyon-flight-20261220/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/haofanjiuju/emberline-canyon-flight-20261220/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

One red-and-cream biplane, one winding river gorge at sunset, two brush fires
and a camp to feed before dark. EMBERLINE is a complete, original flight game
that plays offline in a desktop browser from its own static files — no build
step, no libraries, no network requests, every sound synthesised in WebAudio.

## The patrol

Six jobs, flown in order down the canyon and up onto the mesa:

1. **Thread the canyon** — fly through three glowing survey rings.
2. **Scoop the river** — skim low over the water to fill the belly tank
   (a full tank visibly dulls the climb).
3. **Douse the fires** — lead each brush fire and drop your water on it.
   Run dry and you are sent back to the river.
4. **Supply the camp** — drop the crate by parachute into the dashed circle
   among the lamplit tents.
5. **Top the mesa** — climb over the rim, above 980 ft, in the evening gusts.
6. **Bring her home** — land on the mesa strip (runway 07, edge lights lit)
   and roll to a stop.

The flight model has a stall that drops the nose, banked turns that widen
with speed, mushy controls when slow, canyon side-wind and gusts, fuel burn,
airframe damage, and crash-and-respawn at the last completed job. The HUD
always shows altitude, speed, heading on a compass tape, throttle, fuel,
water and damage, plus the current job and a target marker with range.
Chase and cockpit views both fly; the cockpit has lit gauges and an
artificial horizon.

## Controls

| Key | Action |
| --- | --- |
| ↑ / ↓ | Push / pull the stick (↓ climbs, like a real stick) |
| ← / → or A / D | Bank left / right |
| W / S or Shift / Ctrl | Throttle up / down |
| SPACE | Drop water / drop the crate |
| B | Brake on the roll-out |
| C | Chase ⇄ cockpit view |
| P | Pause |
| R | Restart the patrol |
| M | Mute |
| Enter / click | Start |

## Run it

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Or open `game/index.html` through any static file server. To hand the entry
in the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

Logic tests (mission flow, stall, scoop, drops, landing, crash):

```sh
node tests/logic.test.mjs
```

## Layout

- `game/index.html` — the shell; everything else is ES modules under `game/src/`
  (`config`, `world` heightfield canyon, `physics` pure simulation, `render`
  hand-rolled perspective renderer, `plane`, `hud`, `audio`, `input`, `main`).
- `main.ts` — copies `game/` and `screenshots/` out and writes the dossier
  with the vendored `vendor/makefun-game.ts` (copied from the kit unchanged).
- `screenshots/` — four real renders of the game (`?shot=cover|fire|camp|runway`
  poses the simulation; the frames are the game's own renderer).

MIT licensed. Built for the make.fun bounty
[best-flight-game-20261220-1200](https://make.fun/bounty/best-flight-game-20261220-1200).
