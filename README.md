# Tumbleworks

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/wflht1987-dev/tumbleworks/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/wflht1987-dev/tumbleworks/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Tumbleworks is a 2D physics sandbox game and a make.fun bounty entry: "Make the best physics sandbox game". Build with crates, planks, bouncy balls, heavy wheels, glass panes, spring pads and bombs — then break what you built. Tie ropes between bodies, pins and fixed points, anchor them with pins, blow things around with fans, pull metal wheels with magnets, suck everything into a vortex, float loads up with balloons, and ping balls off bumpers for combo points. Nine challenges give the sandbox goals: topple the tower, sink a ball in the golden ring, bridge the gap with a plank so a wheel can roll across to the finish zone, swing a ball on a rope into the ring, lift a wheel into the ring with magnets, suck a ball into the ring with a vortex, float a ball up into the ring with balloons, drop a ball through the bumpers into the ring in Pinball, and the Gauntlet — bridge the gap, roll across, then magnet-lift the wheel into the ring. Or pick Free Play and just make a mess.

## Run it

```sh
node serve.ts
# open http://localhost:8080 in a desktop browser
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>

## Play

Serve the game (no build step) and open it in desktop Chrome:

```
node serve.ts
# open http://localhost:8080
```

## Controls

| Key | Action |
| --- | ------ |
| 0–9, B, V, N | Pick a part (magnet, crate, plank, ball, wheel, glass, spring, bomb, pin, fan, vortex, balloon, bumper) |
| Click | Place the selected part |
| Q | Drag tool — grab a body and fling it |
| E | Erase — click a body to remove it |
| W | Rope tool — click two points to tie a rope |
| 0 | Magnet — pulls metal wheels toward it |
| B | Vortex — sucks everything toward it |
| V | Balloon — floats up; tie it to a load with a rope to lift it |
| N | Bumper — super-bouncy; quick hits combo for more points |
| R / F or mouse wheel | Rotate the part you are placing |
| G | Gravity: Normal → Low → Zero |
| S | Slow motion |
| T | Grid snap on/off |
| Z | Undo · C — clear the field |
| Tab | Next challenge |
| Space / P | Pause · H — help · M — mute |

## How it is built

- `game/index.html` — the page; loads the vendored physics engine and the game.
- `game/src/main.js` — boot and the fixed-step loop.
- `game/src/config.js` — field size, palette, part and material tables.
- `game/src/world.js` — the matter-js engine: collisions, bombs, scoring, undo.
- `game/src/parts.js` — part factory, cart and tower builders, goal ring.
- `game/src/scenes.js` — the nine challenges plus free play.
- `game/src/input.js` — mouse, keyboard and toolbar input.
- `game/src/render.js` — all drawing: sky, textured materials, toolbar, HUD.
- `game/src/effects.js` — particles, floating score text, screen shake.
- `game/src/audio.js` — procedural WebAudio sounds (no audio files).
- `game/src/shots.js` — the staged screenshot scenes (`?shot=…`).
- `game/src/random.js` — seeded randomness.
- `game/vendor/matter.min.js` — matter-js 0.20.0 (MIT), vendored.

Everything is static files under `game/`; the game makes no network requests.
`main.ts` copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the kit's `vendor/makefun-game.ts`.

## License

MIT. See LICENSE.
