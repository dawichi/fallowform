# ADR-0002: Deterministic fixed-step simulation and headless boundaries

- **Status:** Accepted
- **Date:** 2026-12-03

## Context

[movement](../design/movement.md), [materials](../design/materials.md) and [TESTING](../TESTING.md) require reproducible physics, replays, state hashes and headless tests that run the same authoritative code as the browser.

## Decision

- **Fixed timing:** 120 Hz gameplay ticks (`FixedStepClock`). Real time only decides how many ticks to run, capped at 12 per frame and 0.1 s. Material ticks will run every 4th tick.
- **Seeded randomness:** sfc32 PRNG (`Prng`) with exportable state, plus stateless `hash2` noise for spatial variation.
- **Per-tick input:** an `ActionFrame` holding a held-button bitmask and quantized aim. Edges are derived inside the simulation, so a replay stores only held state.
- **Latched taps:** device adapters latch presses, so a tap shorter than a frame reaches exactly one tick.
- **State hashes:** FNV-1a `StateHasher` over tick, PRNG state, player state and loaded room grids (material and integrity).
- **Headless code:** `src/engine/{core,physics,materials}`, `src/game` (except `presentation/`) and `content/` never import the DOM, Pixi or React, and never read `Math.random` or the clock. `bun run check:boundaries` enforces this.
- **One-way data flow:** presentation reads simulation state and per-tick events, and never writes them.

## Consequences

Identical seeds and inputs produce identical hashes (`tests/simulation/determinism.test.ts`). Headless tests and scripts (reach envelope, benchmark) exercise real gameplay code. Cosmetic effects use their own non-authoritative randomness.
