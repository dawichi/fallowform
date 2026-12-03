# Fallowform

A browser-native exploration platformer. A small ceramic construct, the Fragment, wakes in a dormant world and restores it by understanding matter: heat, cold, growth, force, charge, magnetism, corrosion and gravity. Twelve interconnected regions, systemic material interactions, precise movement, and no backend.

> **Status:** early development. Opening Sanctuary rooms, movement, attack and Painted Geometry rendering work. See [docs/STATUS.md](docs/STATUS.md).

## Play locally

Requires [Bun](https://bun.sh) 1.4.4 or newer and a browser with WebGL2.

```sh
bun install
bun run dev
```

Open the printed URL. The game starts immediately.

| Action                     | Keyboard       | Gamepad           | Touch                 |
| -------------------------- | -------------- | ----------------- | --------------------- |
| Move                       | A / D or ← / → | left stick, D-pad | drag on the left half |
| Jump (hold for height)     | Space or Z     | A                 | jump button           |
| Attack (hold ↑ / ↓ to aim) | J or X         | X                 | attack button         |
| Dash (once unlocked)       | Shift or C     | RB                | dash button           |
| Pause / settings           | Esc            | Menu              | pause icon            |

## Commands

| Command                             | Purpose                                                 |
| ----------------------------------- | ------------------------------------------------------- |
| `bun run dev`                       | Dev server, with the debug API `window.__fallowform`    |
| `bun run build` / `bun run preview` | Static production build in `dist/`, and a preview of it |
| `bun run lint` / `bun run format`   | Biome                                                   |
| `bun run typecheck`                 | TypeScript, strict                                      |
| `bun run test`                      | Unit and headless simulation tests (Vitest)             |
| `bun run test:e2e`                  | Browser smoke tests (Playwright)                        |
| `bun run validate:content`          | Content schemas, room seams, 12-zone world graph        |
| `bun run check:all`                 | Everything CI runs                                      |

## Repository layout

```text
content/       authored game data: materials, biomes, rooms, world graph
src/engine/    deterministic core, physics, materials, input, camera/contours
src/game/      simulation, player, combat, world; presentation/ draws it with PixiJS
src/app/       runtime loop and React shell        src/ui/  overlay UI
scripts/       validators, benchmark, screenshot and playthrough tools
tests/         unit, simulation and browser tests
docs/          status, architecture, design, decisions, testing, work queue
```

Start with [docs/README.md](docs/README.md); the vision is in [docs/design/vision.md](docs/design/vision.md). Agents start with [docs/AGENTS.md](docs/AGENTS.md).

## Architecture in one paragraph

A pure TypeScript simulation advances in fixed 120 Hz ticks from per-tick input frames, so it is deterministic, replayable and testable headlessly. Rooms are ASCII-authored and rasterised into a material cell grid, which is also the collision world, so destruction changes collision for real. PixiJS draws terrain from marching-squares contours of that grid with procedural paint. React only hosts the overlay UI. Details: [docs/architecture.md](docs/architecture.md).

## License

Code: [MIT](LICENSE). Assets: [ASSET_LICENSE.md](ASSET_LICENSE.md). Dependencies: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Contributing

This is a personal project. Issues and suggestions are welcome once the repository is public. Run `bun run check:all` before proposing changes.
