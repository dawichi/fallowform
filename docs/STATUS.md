# Status

_Last updated: 2026-12-03. Read with [work/TODO.md](work/TODO.md) (what to do next) and the latest [checkpoint](work/checkpoints/)._

## Summary

Fallowform runs in the browser. At `/` the Fragment stands in the Awakening Sanctuary under immediate control: there is no menu, sign-in or click-to-start. It can walk, jump, crack and shatter a weak-stone wall, and continue seamlessly into the garden. Painted Geometry v0 rendering works on keyboard, touch and gamepad, in desktop, portrait and landscape layouts. The deterministic headless simulation, the movement controller, the content schemas and the validated 12-zone macro world graph are in place.

Integrity (5 pips), spike and lava/acid hazards, death and restoration at the last checkpoint also work. localStorage saves cover resume at the checkpoint, permanent world deltas, export, import and new game (2026-12-03).

**This is an early M0/M1 build, not a game yet.** Of the 12 biomes, only the first two Sanctuary rooms exist, as greybox layouts.

## Milestones ([roadmap](roadmap.md))

| Milestone                    | State                     | Evidence / gaps                                                                                                                                                                                                                                                                                                                                            |
| ---------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M0 Bootstrap                 | **Done**, except a CI run | Bun/Vite/TS strict, pinned deps, scripts, CI workflow written (never run on GitHub: no remote yet), headless clock/PRNG/hash, schemas, static build                                                                                                                                                                                                        |
| M1 Movement/input lab        | **Mostly done**           | Controller with all 7 movement abilities' base rules, plus swim, ice and attack; 20 movement/world tests; measured reach envelope; keyboard, gamepad and touch adapters with multi-touch ownership and tap latching; responsive camera; real-input browser playthrough. Missing: lab UI with live tuning, hands-on feel tuning, gamepad tested on hardware |
| M2 Material core             | Started                   | Material registry (25 materials), typed tables, per-cell integrity, impact damage, small-structure collapse. Missing: liquids/gas/grain/heat/combustion simulation, chunks, sources                                                                                                                                                                        |
| M3 Complete-system contracts | Not started               | Reaction catalog R01–R56 not encoded                                                                                                                                                                                                                                                                                                                       |
| M4 Art and audio proof       | Started                   | Painted Geometry v0 terrain, Fragment v0, parallax, props, hints. No audio. Art gate not passed                                                                                                                                                                                                                                                            |
| M5 Vertical slice            | Not started               |                                                                                                                                                                                                                                                                                                                                                            |
| M6 World preproduction       | Started                   | 12 zones, 23 edges, unlock BFS validated in CI. Missing: room-level sockets and greybox critical path                                                                                                                                                                                                                                                      |
| M7–M11                       | Not started               |                                                                                                                                                                                                                                                                                                                                                            |

## What works (verified 2026-12-03)

- `bun run check:all` passes: lint, typecheck, boundaries, 46 unit/simulation tests, `validate:content` (0 errors, 4 expected warnings for the garden's unfinished east exit), `validate:assets` and the build.
- `bun run test:e2e`: 4 browser smoke tests pass (desktop and Pixel 7 portrait, Chromium with SwiftShader). They cover boot into control, keyboard movement, pause stopping ticks, and a touch tap jumping.
- `scripts/playthrough-smoke.ts` uses real keyboard events to walk, jump the step, attack the wall twice and reach `sanctuary-garden`. It passes with no console errors.
- 60 fps with a real-time 120 Hz simulation on Apple M4 (headless Chromium, Metal). SwiftShader runs at 12.5 fps but the simulation stays real-time.
- Critical JS ≈ 216 KB gzip (main) plus ≈ 21 KB (WebGL renderer chunk). The `__fallowform` debug API is absent from production output.

## Documentation

The docs are the complete, self-contained source of truth (2026-12-03). The original private specification was split into `docs/design/*`, `docs/assets.md`, `docs/budgets.md`, `docs/roadmap.md`, `docs/architecture.md` and `docs/TESTING.md`, and removed from git history. `bun run check:docs` validates links and, locally, guards against private design references.

## Known gaps and risks

- No audio, enemies, ability pickups or map yet.
- Temporary room mutations reset when a room unloads (by design, [persistence](design/persistence.md)). Declared permanent breakables persist.
- Gases (steam, smoke, spores) have no renderer yet; they arrive with the material simulation (FF-001, FF-009).
- Feel tuning has not been done by a human. There is no real-device mobile test.
