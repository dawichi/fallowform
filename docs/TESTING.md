# Testing

## Layers

| Layer        | Location                       | Runner                                 | What it covers                                                                                                                                                                                                                                             |
| ------------ | ------------------------------ | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit         | `tests/unit/`                  | Vitest (`bun run test`)                | Contours, input sampler latching/suppression, world graph analysis, save format (roundtrip, rejection paths, unknown ids), SaveStore (backup fallback, tab conflict, quota, unavailable), version sync                                                     |
| Simulation   | `tests/simulation/`            | Vitest                                 | Movement (apex, hop, coyote, buffer, double jump, platforms, slopes, dash, wall grip, ice, swim), determinism hashes, PRNG roundtrip, room seams, attack vs weak stone, structural immunity, hazards, invulnerability, death, restoration, checkpoint heal |
| Content      | `scripts/validate-content.ts`  | `bun run validate:content`             | Schemas, overlaps, seam reciprocity, reachability, marker ids, 12-zone unlock BFS                                                                                                                                                                          |
| Architecture | `scripts/check-boundaries.ts`  | `bun run check:boundaries`             | Headless/deterministic import and API rules                                                                                                                                                                                                                |
| Assets       | `scripts/validate-assets.ts`   | `bun run validate:assets`              | Every runtime asset listed with license and source                                                                                                                                                                                                         |
| Browser      | `tests/browser/`               | Playwright (`bun run test:e2e`)        | Boot to control, keyboard, pause, touch, desktop and portrait, save persistence across reload, corrupted-primary fallback                                                                                                                                  |
| Visual       | `scripts/screenshot.ts`        | manual run plus human/agent inspection | Desktop 1280×720, portrait 390×844, landscape 844×390                                                                                                                                                                                                      |
| Playthrough  | `scripts/playthrough-smoke.ts` | manual run                             | Opening beats with real keyboard input                                                                                                                                                                                                                     |
| Performance  | `scripts/benchmark.ts`         | `bun run benchmark`                    | Per-tick cost percentiles, contour cost (this machine only)                                                                                                                                                                                                |

Tests assert behaviour through the real simulation (no mocks of game code). Browser tests poll simulation state instead of sleeping, because software WebGL on CI renders at about 12 fps.

## Recorded results

| Date       | Check                                        | Result                                                                                                             | Notes                                         |
| ---------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| 2026-12-03 | `bun run test`                               | 38/38 pass                                                                                                         | macOS, Bun 1.4.4                              |
| 2026-12-03 | Death/restore browser check (scratch script) | Spikes hurt with knockback; death scatters the Fragment; it restores at the ring with full pips; no console errors | Screenshots inspected                         |
| 2026-12-03 | `bun run test:e2e`                           | 4 pass, 2 skipped by design (device-specific)                                                                      | Chromium 159 headless shell, SwiftShader      |
| 2026-12-03 | `playthrough-smoke.ts`                       | PASS                                                                                                               | Reached `sanctuary-garden`, no console errors |
| 2026-12-03 | `benchmark`                                  | tick p50 0.001 ms, p95 0.003 ms, p99 0.007 ms; contour 1.43 ms                                                     | Apple M4, Bun 1.4.4, not a device claim       |
| 2026-12-03 | GPU frame rate                               | ≈ 60 fps, 242 ticks / 2 s                                                                                          | Headless Chromium, ANGLE Metal, Apple M4      |

**Not yet tested:** Firefox, WebKit/Safari, real iPhone or Android, physical gamepad, hands-on feel. Each is listed in the work queue. None of them is marked passed.

## Manual QA recipe (≈ 3 minutes)

1. `bun install && bun run dev`, open the printed URL.
2. Keyboard: A/D or arrows to move, Space/Z to jump (hold for height), J/X to attack, Esc to pause.
3. Check: the hint pills fade after each action; the wall in the low corridor cracks on hit 1 and shatters on hit 2; walking right enters the garden with no loading.
4. On a phone (same Wi-Fi, use the Network URL): drag on the left half to move, use the buttons on the right; rotate the device.
5. Note anything that feels slow, floaty or imprecise.

## Laboratories, observability and QA (design)

Claude must be able to exercise systems without a human manually playing the full game for every change. Provide a small laboratory UI progressively, sharing production engine modules. Do not build an elaborate editor before gameplay needs it. Each lab has loadable fixtures and a reset/seed control; expose practical parameters and diagnostics rather than a generic engine editor.

| Lab           | Required capabilities                                                                                                          |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Movement      | Configure acceleration/gravity/jump/dash/wall/glide, display reach envelopes and input latency; keyboard/gamepad/touch         |
| Materials     | Paint/erase materials, heat/cold/force/charge/etc., reset/step/pause, inspect cell/field/mass/integrity, measure active chunks |
| Mechanisms    | Fixtures for pressure, float, thermal, charge, turbine, supports, sources, constrained charge puzzles                          |
| Animation/art | Pose/clip preview, palette and prop variants, actual scene screenshots at multiple aspect ratios                               |
| Combat        | Spawn enemy/boss, telegraph/hitbox inspection, material effects, reset                                                         |
| Audio         | Audition music/effects, reactive intensity, bus/mute and loop checks                                                           |
| World         | Load rooms/teleport, show geometry and sockets, preview both orientations; simple room editor when it saves authoring effort   |
| Progression   | Graph viewer, unlock/gate dependencies, missing references, intended and alternative route fixtures                            |
| Performance   | Reproducible stress scenes, frame/tick timings, active chunks, asset/memory counters where measurable                          |

Development-only automation interface, illustrative:

```ts
interface DebugApi {
	loadRoom(id: string, spawnId?: string): Promise<void>;
	grantAbility(id: string): void;
	spawnMaterial(id: string, bounds: Rect): void;
	resetRoom(): void;
	step(ticks: number): void;
	submitInput(tick: number, actions: ActionState): void;
	snapshot(): CanonicalSnapshot;
	hashState(): string;
	inspectEntity(id: string): unknown;
	loadFixture(id: string): Promise<void>;
	startReplay(replay: Replay): void;
}
```

Use browser automation/screenshots outside engine when appropriate, e.g. Playwright screenshot of the canvas and UI. Debug API should not exist in ordinary production builds; test that dev-only routes/tools are excluded or explicitly separated. Headless simulation and browser game run the same authoritative code. Store reproducible replay fixtures and state hashes for regressions; use tolerance only for documented numerical outputs. Avoid brittle pixel-perfect screenshots of nondeterministic visual effects: fix seeds/time where useful, compare meaningful regions and inspect actual rendered scenes.

### Test matrix

| Suite        | Coverage                                                                                                                                           |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Core         | Fixed step, PRNG, replay, serialization, deterministic ordering, pause/resume                                                                      |
| Physics      | Collision, tunneling, coyote/buffer, apex, dash, wall, moving platforms, swimming, material solidification, all late movement                      |
| Materials    | Every R01–R56 rule, negative cases, mass accounting, capacity, temperature bounds, boundaries, chain reactions, dirty/sleep/wake behavior          |
| Mechanisms   | Pressure/flow/weight/charge/temperature sensors, latch/reset, constrained resource exhaustion and recovery                                         |
| Gameplay     | Ability acquisition, power targeting, cooldown/charges, enemies/hazards, health/death and checkpoint                                               |
| World        | 12-zone graph, room IDs/sockets, physical gates, alternative routes, return paths, permanent mutation recovery, ending                             |
| Persistence  | Save/import/export roundtrip, versions/migrations, corrupted/oversized input, unavailable storage, multi-tab, permanent/renewable/resettable state |
| Input/UI     | Remap, multi-touch, cancellation, orientation, focus, pause, power selector, accessibility, fullscreen fallback, map                               |
| Browser      | Chromium, Firefox, WebKit automation; actual Safari/iPhone and Android smoke tests where available                                                 |
| Visual/audio | Approved references, portrait/landscape snapshots, no false terrain, audio gesture/loop/mute and clipping checks                                   |
| Performance  | Reproducible stress scenario, repeated region traversal, loading budgets, memory/resource cleanup                                                  |
| Distribution | Clean clone install/build, production asset validation, no secrets/runtime AI/dev API, static preview, licensing                                   |

Provide the `bun run` scripts listed in [AGENTS.md](AGENTS.md). CI installs frozen lockfile and runs typecheck, lint, unit tests, validators and build; browser smoke tests at least for significant changes and release. Keep tests focused on real behavior, not mocks that merely restate code. Record manual QA checklist and actual test outcomes. If browser/device access is unavailable, state that explicitly and provide a concise manual test recipe; do not mark it passed.
