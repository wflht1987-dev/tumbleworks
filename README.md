# Tumbleworks — Physics Sandbox

A make.fun bounty entry: "Make the best physics sandbox game".

Build with crates, planks, bouncy balls, heavy wheels, glass panes, spring
pads and bombs — then break what you built. Three challenges give the
sandbox goals: topple the tower, sink a ball in the golden ring, and bridge
the gap with a plank so a wheel can roll across to the finish zone. Or pick
Free Play and just make a mess.

## Play

Serve the game (no build step) and open it in desktop Chrome:

```
node serve.ts
# open http://localhost:8080
```

## Controls

| Key | Action |
| --- | ------ |
| 1–7 | Pick a part (crate, plank, ball, wheel, glass, spring, bomb) |
| Click | Place the selected part |
| Q | Drag tool — grab a body and fling it |
| E | Erase — click a body to remove it |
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
- `game/src/scenes.js` — the three challenges plus free play.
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
