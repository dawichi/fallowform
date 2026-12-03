# Architecture

Part 1 describes what exists today. Part 2 is the target stack and layout.

## Layers

```text
content/            authored data (TypeScript literals), validated at load by src/content schemas
src/content/        Zod schemas, registry loader, world-graph analysis           (headless)
src/engine/core/    fixed-step clock, PRNG, state hashing, math                  (headless, deterministic)
src/engine/physics/ grid-swept kinematic collision                               (headless, deterministic)
src/engine/materials/ material table (typed arrays), per-room material grid      (headless, deterministic)
src/engine/input/   ActionFrame + edges (headless); keyboard/gamepad/touch adapters (browser)
src/engine/rendering/ camera math, marching-squares contours                     (headless, presentation-only)
src/game/           player controller, combat, world/rooms, GameSimulation        (headless, deterministic)
src/game/presentation/ Pixi views: terrain, Fragment, backdrop, props, hints, particles (browser)
src/app/            GameRuntime (loop, lifecycle), React App, settings, dev debug API (browser)
src/ui/             React overlay: touch controls, pause/settings menu, styles     (browser)
scripts/            validators, benchmark, screenshot and playthrough tools (Bun)
tests/unit, tests/simulation (Vitest, headless); tests/browser (Playwright)
```

`bun run check:boundaries` fails if headless modules import Pixi/React or touch browser globals, or if simulation modules use `Math.random`, `Date` or `performance.now`.

## Units and coordinates

- 1 world unit (WU) = 1 authored tile. +X right, +Y **down** (screen convention, [movement](design/movement.md)).
- Material cells: 8 per WU (`CELLS_PER_WU`). Global cell coordinate = world × 8. Rooms sit at integer WU positions, so room cell origins are integers.
- Bodies are axis-aligned boxes `{x, y, w, h}`: `x, y` is the top-left in WU. The player is 0.625 × 1.0 WU (5 × 8 cells, see [ADR-0003](decisions/0003-grid-collision-and-body-size.md)).
- Presentation geometry uses art units: `ART = 64` per WU. The world container is scaled by `ppu / 64`.

## Tick and frame order

`GameRuntime.frame` (one `requestAnimationFrame`):

1. Poll the gamepad, then latch presses from every input source (`InputSampler.poll`).
2. `FixedStepClock.advance(dt)` gives N ticks (120 Hz, catch-up capped at 12 ticks and 0.1 s).
3. For each tick: `sampler.frameForTick()` → `GameSimulation.step(frame)`:
   1. `ActionEdges.update` derives pressed/released edges.
   2. `Player.update`: timers, dash, jump/coyote/buffer, wall, run/gravity/swim, X then Y sweep, contacts, attack phases.
   3. `resolveAttack`: on an attack's first active tick, terrain impact and small-structure collapse.
   4. `resolveHazards`: contact with hazard-flagged cells (touching) or `contactDamage` materials (overlapping) calls `Player.hurt` (1 point, knockback, 0.75 s invulnerability). At 0 integrity the simulation enters `restoreTicks` (1.1 s; input ignored), then respawns at `lastCheckpoint` with full integrity.
   5. `updateActiveRoom`: the room changes when the body centre crosses a boundary; `World.focus` loads the room plus its neighbours.
4. Render with an interpolation alpha. Events from the frame's ticks drive presentation effects.
5. Throttled UI snapshot (≈2 Hz, or on room/device change) for React through `useSyncExternalStore`.
   6. `resolveCheckpoints`: within 1.5 WU of a `K` marker, integrity is restored and the checkpoint is activated.

The material simulation step (every 4th tick) is not implemented yet (M2).

## World and rooms

- Rooms are ASCII layouts (1 char = 1 WU) with a legend (`src/game/world/legend.ts`) and markers. `buildRoom` rasterises them to 8× cells; structural convex corners get a two-cell chamfer.
- `World` answers collision queries in global cells by locating the owning loaded room. Doorways are ordinary open cells across a seam, with no teleport ([ADR-0004](decisions/0004-continuous-world-with-room-seams.md)). Unloaded space is solid and renders as rock.
- Unloading a room drops its runtime mutations (persistence classes come with M5/M7).

## Rendering (Painted Geometry v0)

Per loaded room, `RoomView` traces marching-squares contours per material class (half-cell accuracy) and draws:

- a textured body fill;
- a masked detail layer: lit rims, occluded undersides, plate seams, fractures;
- unmasked moss lips and blades;
- liquids.

`WorldRenderer` composes, back to front:

1. sky gradient and three parallax layers;
2. outer rock (inverse-masked by room rectangles);
3. room back walls;
4. props;
5. terrain;
6. Fragment and particles;
7. hints;
8. vignette and grain.

It rebuilds a room only when its grid revision changes.

## Debug API (development only)

`window.__fallowform` exposes `step`, `hash`, `teleport`, `grant`, `state`, `pause` and `resume`. It is installed only under `import.meta.env.DEV`. The production bundle is checked to contain no `__fallowform`.

## Stack and repository architecture (design)

### Binding stack decisions

- TypeScript strict mode for engine, content, tooling and UI; Vite static build; Bun with committed lockfile (ADR-0001).
- PixiJS v8 (compatible stable release) for GPU-accelerated 2D rendering, with WebGL2 as required baseline. Explicitly initialize a supported renderer and gracefully explain unsupported graphics contexts. WebGPU is optional and cannot be necessary for gameplay.
- React for application shell, menus, accessibility/UI and laboratories. No React state/render loop per entity, cell or animation frame. Pure TypeScript engine independent of React, DOM and PixiJS where possible.
- Custom kinematic movement and collision, cellular simulation and reusable gameplay systems. Typed arrays first; workers/WASM only for measured bottlenecks. GLSL shaders initially. Web Audio API. Zod schemas. localStorage saves. Vitest and Playwright. Biome (ADR-0001), CI on GitHub Actions. Static hosting on Vercel Hobby. No server/API/database/authentication.
- Select compatible stable dependency versions at bootstrap, record the Bun version, commit lockfile, prefer well-maintained small dependencies with compatible licenses. Do not gratuitously add Angular, Three.js, a full second game engine, Rust or a monorepo. Add a specialist library only with a documented need.

### Initial repository layout

```text
fallowform/
├── CLAUDE.md                   # Operating rules and links
├── README.md
├── LICENSE                     # MIT code
├── ASSET_LICENSE.md
├── THIRD_PARTY_NOTICES.md
├── package.json
├── bun.lock
├── tsconfig.json
├── vite.config.ts
├── vercel.json
├── src/
│   ├── app/                    # React integration, route shell, boot
│   ├── engine/
│   │   ├── core/               # tick, clocks, events, PRNG, IDs
│   │   ├── simulation/         # schedules, snapshots, replay
│   │   ├── physics/            # spatial queries, kinematic controller
│   │   ├── materials/          # grid, reactions, fields, sources
│   │   ├── rendering/          # Pixi adapter, camera, shaders, layers
│   │   ├── animation/          # reusable animation primitives
│   │   ├── audio/              # Web Audio adapter and mixers
│   │   ├── input/              # device adapters, action state
│   │   └── persistence/        # versioned storage adapters
│   ├── game/
│   │   ├── player/
│   │   ├── abilities/
│   │   ├── enemies/
│   │   ├── bosses/
│   │   ├── mechanisms/
│   │   ├── progression/
│   │   └── world/              # loader, rooms, graph, active domains
│   ├── content/                # typed schemas and registry loaders
│   ├── laboratory/             # development tooling, lazy/separate build
│   ├── ui/
│   └── workers/
├── content/                    # JSON/typed authored data
│   ├── biomes/
│   ├── rooms/
│   ├── materials/
│   ├── reactions/
│   ├── abilities/
│   ├── enemies/
│   ├── mechanisms/
│   └── world-graph.json
├── assets/
│   ├── source/                 # accepted originals where distribution allowed
│   ├── manifests/
│   ├── references/
│   └── requests/
├── public/assets/              # approved optimized runtime assets only
├── scripts/                    # generate, optimize, validate, benchmark
├── docs/                       # decisions, status, tests, art references
├── tests/                      # unit, simulation, fixtures, browser
└── .github/workflows/
```

Single application initially, not a package-per-system monorepo. Maintain module boundaries through imports and interfaces. Extract only when justified. Adapt exact layout to Vite constraints; document changes. `content` describes the game, `game` understands abilities/progression, `engine` implements generic physical primitives. Rendering never owns authoritative gameplay state. Engine core should run headlessly in Node without DOM/WebGL.

### Interfaces and event flow

```ts
interface GameEngine {
	initialize(): Promise<void>;
	start(): void;
	pause(reason: string): void;
	resume(reason: string): void;
	save(): SaveResult;
	getUiSnapshot(): UiSnapshot;
	subscribeUi(listener: () => void): () => void;
	destroy(): void;
}
```

Illustrative flow: platform inputs → action sampling → tick scheduler → player/game logic and collision → material schedule and mechanisms → authoritative state/events → interpolated render snapshot / aggregated audio / throttled UI snapshots → save policy. Keep commands and effects explicit. UI receives small immutable snapshots/events and submits commands. Handle lifecycle cleanup: event listeners, requestAnimationFrame, workers, Pixi resources, Web Audio nodes, pending loads and abort signals. Avoid double initialization in development React StrictMode. No module-level mutable game singleton that prevents independent tests or clean restart.

Use stable IDs and discriminated unions; strict null checks; avoid `any`, hidden mutable globals and duplicated source-of-truth data. Document conventions for units, coordinate transforms, update ordering, action priorities and persistence. Use lint rules/tests to prevent render → simulation mutation and room-specific reaction code. The debug interface is development-only, not a dependency of shipping gameplay.
