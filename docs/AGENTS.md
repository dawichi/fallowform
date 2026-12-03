# Agent Instructions

Canonical project-specific instructions for AI developer agents working on Fallowform. Root `CLAUDE.md` and `AGENTS.md` point here.

## Read first

1. This file.
2. [`design/vision.md`](design/vision.md): vision, pillars, scope, design hierarchy and approved decisions. The docs in this repository are the complete source of truth; there is no external specification. Accepted decisions in [`DECISIONS.md`](DECISIONS.md) override earlier wording.
3. [`STATUS.md`](STATUS.md): what exists and works today, milestone checklist.
4. [`work/TODO.md`](work/TODO.md): the authoritative unfinished-work queue. Pick the next item from here.
5. The newest checkpoint in [`work/checkpoints/`](work/checkpoints/).
6. [`README.md`](README.md): the documentation index; read the pages relevant to the change.

## Project source of truth

| Topic                                                  | Where                                                                            |
| ------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Vision, pillars, scope, fiction, approved decisions    | `docs/design/vision.md`                                                          |
| Art direction (target and as implemented)              | `docs/design/art-bible.md`                                                       |
| Movement and abilities; material powers                | `docs/design/movement.md`, `docs/design/powers.md`                               |
| Materials, reactions, mechanisms, puzzles              | `docs/design/materials.md`                                                       |
| Combat, enemies, bosses; twelve regions                | `docs/design/combat.md`, `docs/design/regions.md`                                |
| Persistence and saves; UI, input and camera; audio     | `docs/design/persistence.md`, `docs/design/interface.md`, `docs/design/audio.md` |
| Asset production, external requests, licensing         | `docs/assets.md`                                                                 |
| Budgets and deployment; roadmap and definition of done | `docs/budgets.md`, `docs/roadmap.md`                                             |
| Current state and milestone progress                   | `docs/STATUS.md`                                                                 |
| Architecture, module boundaries, update order          | `docs/architecture.md`                                                           |
| Movement feel, tuning and reach envelope               | `docs/design/movement.md`                                                        |
| World layout, rooms, seams, world graph                | `docs/design/world.md`                                                           |
| Art direction as implemented                           | `docs/design/art-bible.md`                                                       |
| Durable decisions (ADRs)                               | `docs/DECISIONS.md` → `docs/decisions/`                                          |
| Tests, commands, manual QA records                     | `docs/TESTING.md`                                                                |
| Open questions for the maintainer                      | `docs/questions.md`                                                              |
| Unfinished work                                        | `docs/work/TODO.md`                                                              |
| Standards compliance                                   | `docs/project-standards.yml`                                                     |
| Content data (authoritative)                           | `content/` validated by schemas in `src/content/`                                |

## Operating contract

- **Roles.** Claude is the primary designer within the approved direction, and also engineer, technical artist, sound designer, content author, QA and integration agent. The project owner holds creative direction and final acceptance.
- **Scope.** Implement the entire game incrementally. All twelve regions belong to V1, designed as one interconnected world before large-scale room authoring. Never silently downgrade to fewer regions, DLC or an expansion. A playable slice is a milestone, not the product.
- **Small increments.** Run checks, inspect actual rendered screenshots and exercise input. Improve failed work instead of describing it. Continue independent work while an external asset is pending. Never report a feature as verified unless it was exercised.
- **Milestone summaries.** At each milestone, summarise what is playable, what was tested, performance evidence, known flaws and next tasks.
- **When to ask the maintainer.** Only for a material creative decision, permission to incur costs, unavailable credentials or tools, or a high-value external asset request (with a complete, self-contained prompt; see [assets](assets.md)). Never fabricate results or claim tools you do not have.
- **Design hierarchy and pillars.** Follow [vision](design/vision.md) when goals conflict.

## Effective standards

Engineering standards v0.6.0 at revision `dbdee29a41ef8359863f9f6e5ca198cac91faa8b` (kois-studio/engineering-standards): documentation, testing, typescript, security, dependencies, ci-cd and web. No framework profile applies. See [`project-standards.yml`](project-standards.yml).

## Hard rules

1. **Bun only.** `bun install`, `bun run`, `bunx`. Never npm, npx, yarn or `node` directly ([ADR-0001](decisions/0001-bun-and-biome-toolchain.md)).
2. **Deterministic simulation.** Code under `src/engine/{core,physics,materials}`, `src/game` (except `presentation/`) and `content/` never reads wall-clock time, `Math.random`, the DOM, Pixi or React. `bun run check:boundaries` enforces this ([ADR-0002](decisions/0002-deterministic-fixed-step-simulation.md)).
3. **Rendering never owns gameplay state.** Presentation reads simulation state and events; it never writes to them.
4. **No room-specific chemistry or invisible ability locks.** Behaviour comes from material properties and reusable systems ([materials](design/materials.md), [world](design/world.md)).
5. **No runtime AI, no backend, no network calls, localStorage only** ([vision](design/vision.md), [persistence](design/persistence.md)).
6. **Never fabricate results.** Report only tests and screenshots that actually ran. Do not mark device or browser checks passed without running them.
7. **Outward actions need the maintainer's explicit approval every time:** push, deploy, publish, purchase, creating remotes, destructive git operations. Local commits on `main` are fine.
8. **Update docs in the same change as behaviour:** STATUS, relevant design page, TODO, and an ADR for durable decisions.
9. **External assets:** follow [assets](assets.md). Request one only with a complete, self-contained generation prompt.

## Verification commands

| Purpose                 | Command                                                                                               |
| ----------------------- | ----------------------------------------------------------------------------------------------------- |
| Install                 | `bun install --frozen-lockfile`                                                                       |
| Dev server              | `bun run dev` (debug API `window.__fallowform` in dev only; `?room=<id>` selects a start room in dev) |
| Format                  | `bun run format` / `bun run format:check`                                                             |
| Lint                    | `bun run lint`                                                                                        |
| Type-check              | `bun run typecheck`                                                                                   |
| Boundaries              | `bun run check:boundaries`                                                                            |
| Unit + simulation tests | `bun run test`                                                                                        |
| Browser smoke tests     | `bun run test:e2e` (starts its own dev server on port 5190)                                           |
| Content + world graph   | `bun run validate:content`                                                                            |
| Asset provenance        | `bun run validate:assets`                                                                             |
| Headless benchmark      | `bun run benchmark`                                                                                   |
| Real screenshots        | `bun scripts/screenshot.ts http://localhost:<port> test-results/screens [room]`                       |
| Real-input playthrough  | `bun scripts/playthrough-smoke.ts http://localhost:<port>`                                            |
| Everything CI runs      | `bun run check:all`                                                                                   |

Inspect screenshots visually after rendering changes. A passing compile is not an art review ([art bible](design/art-bible.md)).

## Working loop (advance sessions)

Pick the highest-priority `Ready` item in `work/TODO.md`, mark it `Active`, implement it in a bounded slice, run it, test it, inspect it, refine, update the docs and queue, commit locally, and write a checkpoint when pausing. Record discoveries as new queue items rather than leaving them in the transcript. Involve the maintainer only for significant creative decisions, external assets, expenses or real blockers (see `questions.md`).

## Safe change boundaries

- Do not push, deploy, publish, purchase or create remotes without the maintainer's explicit approval for that action.
- Do not rewrite git history or delete branches.
- Changing stable material numeric IDs or save formats requires a migration plan ([persistence](design/persistence.md)) and an ADR.
- Changing movement tuning requires updating `tests/simulation/movement.test.ts` expectations deliberately and `docs/design/movement.md`.

## Private specification

A historical master specification (`SPEC.md`) may exist in a maintainer's local checkout. It is gitignored, must never be committed or pushed, and is being retired: everything valuable has been extracted into these docs. Do not link to it or depend on it.
