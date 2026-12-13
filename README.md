# Lantern Deep — Escape the Sunken Maze

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Shanumameyra/lantern-deep-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Shanumameyra/lantern-deep-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

A maze game about light. Your lantern is the only thing between you and
the dark — and its oil is always burning.

## How to play

- **Walk** with WASD / arrow keys, **Shift** to dash, or **click** any
  corridor you have already mapped and walk the route automatically.
- 🗝 Find the **brass key** hidden far from both the entrance and the gate.
  The glowing **EXIT** stays locked until you hold it — its green beacon
  shows through the fog so the way out is always worth steering toward.
- 🗺 Your **map fills in as you explore** (right panel, or press **M** for
  the big map). Unmapped corridors cannot be click-walked: you have to
  earn them on foot first.
- 🏮 **Lantern oil is your real timer.** It drains constantly, the light
  shrinks as it runs low, and oil flasks in dead ends buy back 45 seconds.
- 👻 **Wardens** patrol the solution route and chase when they see you down
  a corridor. A touch costs a heart and 18 seconds of oil. Break line of
  sight around a corner to shake them.
- Tools that change the route: **F** flare (a burst of light that writes a
  wide circle onto your map, three per depth), **C** chalk marks for
  junctions, dashing past a warden at the cost of nothing but nerve.
- 💎 Gems hide in dead ends (+150). Every run is **timed and counted**:
  time vs par, steps vs the shortest route, map percentage, gems, hearts
  and oil left all feed the run score.
- **Five depths**, each a bigger, loopier maze with more wardens and
  tighter oil: The Shallows → Drowned Halls → The Sunken Vault →
  Warden's Deep → The Last Lantern.

## Run it

Static files, no build step, no network:

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Or open `game/index.html` through any static file server.

Hand-in program (copies `game/` + `screenshots/` to `/output` and writes
the dossier):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Deterministic screenshot scenes: `?shot=cover|play|map|win&seed=20261212`
(see `shots.json`). Same seed, same maze.

## Layout

- `game/src/config.js` — palette, level table, tuning
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/maze.js` — generation (backtracker + braided loops), BFS, paths
- `game/src/state.js` — run rules: oil, wardens, pickups, scoring
- `game/src/input.js` — keyboard, mouse, touch
- `game/src/render.js` — the maze world, lantern light and fog
- `game/src/panels.js` — HUD, filling map, screens
- `game/src/audio.js` — WebAudio synth, no audio files
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — wiring and the game loop

MIT licensed. An original game: idea, art, sounds and names are its own.
