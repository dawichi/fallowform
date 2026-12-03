# Decisions

Durable decisions are ADRs in [`decisions/`](decisions/). This page is the index plus a log of smaller tuning decisions. "Status: Proposed" means it awaits the maintainer's confirmation. See [questions.md](questions.md).

| ADR                                                            | Title                                                           | Status                                                           |
| -------------------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------- |
| [0001](decisions/0001-bun-and-biome-toolchain.md)              | Bun and Biome instead of pnpm and ESLint/Prettier               | Accepted (supersedes [architecture](architecture.md) wording)    |
| [0002](decisions/0002-deterministic-fixed-step-simulation.md)  | Deterministic fixed-step simulation and headless boundaries     | Accepted                                                         |
| [0003](decisions/0003-grid-collision-and-body-size.md)         | Unified cell-grid collision and a 0.625 × 1.0 WU body           | Accepted (body size differs from [movement](design/movement.md)) |
| [0004](decisions/0004-continuous-world-with-room-seams.md)     | Continuous world with seamless room boundaries                  | Accepted                                                         |
| [0005](decisions/0005-procedural-painted-geometry-renderer.md) | Procedural Painted Geometry renderer (contours + masked detail) | Accepted (art gate pending)                                      |
| [0006](decisions/0006-small-structure-collapse.md)             | Small destructible structures collapse as a whole               | Accepted (tunable)                                               |
| [0007](decisions/0007-save-system-and-world-deltas.md)         | Save system and permanent world deltas                          | Accepted                                                         |

## Tuning log

| Date       | Decision                                                                                      | Why                                                                                                  |
| ---------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 2026-12-03 | Ice keeps ≥ 40 % ground acceleration while braking scales fully with friction                 | Player control first (design pillar). Slipperiness is felt in stopping, not in a sluggish start.     |
| 2026-12-03 | Attack impact 500 vs weak-stone integrity 900: weak stone cracks on hit 1 and breaks on hit 2 | [materials R20](design/materials.md) "cracks, then rubble". Two hits make the teaching beat legible. |
| 2026-12-03 | Opening pit is 1 tile deep                                                                    | A 2-tile escape needs a near-maximum jump (apex 2.30) and was observed trapping a scripted player.   |
| 2026-12-03 | Camera targets 19 WU wide (landscape) and 10.5 WU wide (portrait)                             | [interface](design/interface.md) ranges. Gives a 34 px tall Fragment at 360 px width.                |
