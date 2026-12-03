# Checkpoint — 2026-12-03 (bootstrap and first playable slice)

- **Session mode:** project-design → project-implementation (advance)
- **Repository and branch:** fallowform (local only, no remote) / main
- **Commit:** `a49d6dd` (bootstrap) and `ee065d8` (art pass: material styles, light shafts, roots, landmark ring), plus this checkpoint commit. Local only.
- **Session goal:** [agent instructions](../../AGENTS.md) first actions: bootstrap, docs, roadmap, movement and material labs, art experiment, data contracts, 12-zone graph, verify with real screenshots and input.
- **Status:** ready to continue; decisions Q-001 to Q-005 awaited the maintainer but blocked nothing else.

## Completed (verified)

- **Toolchain:** Bun, Vite 8, TypeScript 7 strict, Biome, Vitest, Playwright, pinned dependencies, CI workflow, Vercel config.
- **Deterministic core:** fixed-step clock, sfc32 PRNG, FNV state hash, action frames and edges.
- **Collision and world:** unified 8-cells/WU collision grid, and a player controller with every spec movement rule plus swim, ice and attack.
- **Combat:** attack impact on destructible cells, with crack → break and small-structure collapse.
- **Content:** schemas for 25 materials, 13 biomes and rooms; the continuous world with seams; the 12-zone world graph with unlock BFS.
- **Browser shell:**
  - Pixi renderer: contours, masked detail, parallax, outer rock, props, hints, particles, Fragment.
  - Keyboard, gamepad and touch input with latching.
  - React pause/settings menu and dev debug API.
- **Checks:** 32 unit/simulation tests, 4 browser smoke tests, content, asset and boundary validators, benchmark, screenshot and playthrough scripts.
- **Docs:** AGENTS, README, STATUS, DECISIONS plus ADRs 0001–0006, TESTING, design pages, questions, work queue, standards contract, licenses.

## In progress

Nothing half-done. Open work is in `docs/work/TODO.md`.

## Verification

- lint, typecheck, check:boundaries, test (32), validate:content (0 errors, 4 warnings), validate:assets, build: pass.
- test:e2e: 4 pass, 2 skipped by design.
- playthrough-smoke: PASS.
- Not run: Firefox, WebKit, real devices, physical gamepad, CI on GitHub.

## Decisions and risks

- ADR-0001 (Bun and Biome) and ADR-0003 (body 0.625 × 1.0) were Proposed pending confirmation (since accepted).
- Room unload discards mutations until FF-002.
- The art gate has not passed; the vista is under-lit and vegetation looks blocky (FF-008, FF-009).

## Work queue changes

Created FF-001 to FF-021. FF-007, FF-020 and FF-021 were blocked on maintainer input.

## Next safe action

1. Finish FF-008: foreground silhouettes, a warm key light, and the portrait room-height review.
2. Start FF-011: Foundry and Archives greybox scenes for the art gate.
3. Take FF-003 and FF-002 to make the opening a real slice (health, checkpoint, saves). Keep `bun run check:all` green and inspect screenshots after each visual change.
