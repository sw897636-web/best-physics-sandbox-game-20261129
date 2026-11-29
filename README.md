# Tumbleworks — a physics sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/sw897636-web/best-physics-sandbox-game-20261129/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/sw897636-web/best-physics-sandbox-game-20261129/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Entry for the make.fun bounty "Make the best physics sandbox game": build with
balls, crates, planks, wheels, ropes, springs, pins and a swinging wrecking ball,
then break what you built. A 2D verlet physics engine written from scratch in
vanilla JavaScript and Canvas — no libraries, no network, everything in `game/`.

## Play

`node serve.ts`, then open http://localhost:8080 in desktop Chrome.

- **Tools** (top toolbar): Grab, Ball, Crate, Plank (drag to lay), Wheel, Rope
  (drag down to hang), Spring (click two parts), Pin (click a part to fix it),
  Wrecker (a heavy ball on a rope), Cart, Erase.
- **Modes**: Sandbox (free play), Topple Challenge (knock the golden star off
  its tower with 3 cannon shots — click the sky to fire), Bridge Challenge
  (span the gap, then roll the cart across).
- **Controls**: Space pauses, Ctrl+Z undoes a build, gravity slider, slow-mo.

## How it works

- `game/js/physics.js` — the verlet engine: fixed 1/120 s steps, 24 constraint
  iterations, per-material friction and restitution, a settle phase so towers
  stand still until struck.
- `game/js/bodies.js` — body factories: ball, crate, plank, wheel, rope, pin,
  spring, wrecking ball, cart, star, tower, bridge.
- `game/js/render.js` — canvas drawing: wood, metal, rubber and glass materials,
  dust puffs, impact rings, motion trails.
- `game/js/input.js` — mouse tools, dragging, undo snapshots.
- `game/js/challenge.js` — Topple and Bridge challenges, with win/lose and retry.
- `game/js/audio.js` — tiny WebAudio synth for thuds, clicks and win chimes.
- `game/js/shots.js` — deterministic screenshot scenes (`?shot=cover|collapse|bridge|challenge`).
- `game/js/main.js` — boot, game loop, toolbar and HUD wiring.

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the vendored make.fun library:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots in `screenshots/` are real renders of the game's own code, staged
through `?shot=` scenes listed in `shots.json`. They are captured locally with
Playwright (dev-only, `tests/shoot.mjs` — the headless Chromium it drives is a
system install, not vendored into this repo).
