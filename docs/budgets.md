# Performance, delivery and deployment budgets

Targets, not achieved results. Measured numbers live in [TESTING.md](TESTING.md).

## Performance, rendering and delivery budgets

All figures below are initial engineering targets, not verified claims. Establish reproducible benchmark scenes with the same seed, input replay and content version. Report actual device/browser, settings, viewport, tick rate, sample duration and p50/p95/p99 frame times. Do not claim real-device mobile performance based only on desktop emulation.

| Metric                    | Initial target / policy                                                                                                           |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Rendering                 | 60 FPS target on representative modern desktop and midrange mobile; graceful 30 FPS visual fallback without changing game physics |
| Frame time                | ~16.7 ms at 60 FPS; identify p95 spikes and sustained regressions                                                                 |
| Physics                   | Fixed 120 Hz initial; material step every 4 ticks (30 Hz), both tunable via measured evidence                                     |
| Simulation                | Active/sleeping chunks; typical 256²–512² active cells; stress scene with fire + flowing water + gases + destruction + enemies    |
| Critical startup transfer | ≤3 MB compressed target (engine, startup assets, critical content)                                                                |
| First biome assets        | ≤10 MB target; stream other regions lazily                                                                                        |
| Other region assets       | ~5–10 MB average maximum target, reuse assets                                                                                     |
| Whole production transfer | Aim ≤100 MB, preferably smaller; not a hard content limit if profiling shows a valid reason                                       |
| Save                      | ≤256 KiB target, warning at 512 KiB, primary and backup comfortably below origin quota                                            |
| Loading                   | No required download of all 12 regions before first control; prefetch adjacent rooms within budget                                |
| Memory                    | Measure real device; provisional ≤200 MiB working set where observable, avoid unbounded decoded assets and active room growth     |

Optimization order: (1) efficient typed-array and data layouts; (2) sleeping/active chunks and dirty rectangles; (3) bounded iterative algorithms and pooled allocations; (4) atlas batching, texture reuse, resolution/particle/light LOD; (5) profiling-driven worker separation and transferable buffers; (6) selective WASM kernels if needed; (7) optional GPU compute. Avoid SharedArrayBuffer/cross-origin isolation requirements unless demonstrably needed, tested and compatible with hosting. Workers must not cause race-dependent progression. If a worker misses a required tick, stall or synchronize predictably rather than inventing divergent state. Keep rendering and simulation frequency decoupled. Provide context-loss recovery or safe restart without losing permanent progression.

Use Pixi texture/asset caches with explicit lifetime and reference counts; destroy GPU resources on eviction, do not reload on every room boundary. Render cellular material using textures/meshes updated by dirty regions and smoothing; no thousands of per-cell sprites. Keep actual collision consistent with rendered surface. Reduce particles, shadow effects and resolution before modifying authoritative simulation. Benchmark repeated travel across many zones for memory leaks. Measure network transfer and decoded texture/audio memory separately.

## Static deployment and public repository

Vercel Hobby is the target for a personal, non-commercial project. Use GitHub integration or appropriate static deployment workflow. Build with Vite into `dist/`; all game logic executes locally. No required Vercel functions, edge computation, remote storage or runtime credentials. Example minimal `vercel.json` (adjust only if routing requires it):

```json
{
	"framework": "vite",
	"installCommand": "bun install --frozen-lockfile",
	"buildCommand": "bun run build",
	"outputDirectory": "dist"
}
```

Use safe SPA fallback for actual app routes if needed; do not rewrite missing asset URLs to HTML. Prefer static hashed assets and versioned manifests; avoid caching HTML forever. Libraries and production assets must be served from the same project/CDN without runtime third-party calls by default. Keep debug tooling out of the production entry bundle (separate local route/build or deliberate public standalone demo). No analytics/tracking by default. Do not upload `.env`, secrets, huge raw assets or generated temporary files. Configure a meaningful `.gitignore`. Raw assets may be retained selectively where licensing and repository size permit; ensure public build requires only committed/distributable sources and accepted outputs. Do not depend on private generated references to build.

Verify current Vercel Hobby terms, deployment limits, bandwidth and source upload limits before release; do not assume infinite free traffic. At time of drafting, official docs describe personal/noncommercial use and a 100 MB CLI source upload limit on Hobby. Git-based deployments and final artifact limits must be evaluated using actual build output; do not confuse source upload limit with bandwidth or total game transfer. Report size/bandwidth assumptions, test preview deployment if authorized, and keep project portable to other static hosts. No paid upgrade without explicit approval.
