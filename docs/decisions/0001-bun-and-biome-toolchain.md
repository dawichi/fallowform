# ADR-0001: Bun and Biome instead of pnpm and ESLint/Prettier

- **Status:** Accepted on 2026-12-03; this supersedes the [architecture](../architecture.md) wording.
- **Date:** 2026-12-03

## Context

[architecture](../architecture.md) names pnpm and ESLint/Prettier. The maintainer's workspace conventions require Bun for every install, script and tool invocation, and forbid npm, npx, yarn and `node`. The engineering standards prefer Bun (DEP-007) and Biome (TS-008).

## Decision

- Bun 1.4.4 is the package manager and script runner. It is pinned by `packageManager`, the committed `bun.lock` is used, and CI runs `bun install --frozen-lockfile`.
- Biome 2.6 is the single formatter and linter (`biome.json`; warnings fail the lint).
- Vite, Vitest, Playwright, React, PixiJS v8, Zod and TypeScript strict stay as specified.
- `vercel.json` uses `bun install --frozen-lockfile` and `bun run build`.

## Consequences

- One toolchain matches every other project in the workspace. Biome is faster and has a single config.
- The architecture rules originally meant for ESLint (no render→simulation mutation, no browser APIs in the engine, no nondeterminism) are enforced by `scripts/check-boundaries.ts` instead.
- Switching back to pnpm + ESLint/Prettier is mechanical (lockfile, config, scripts) if that is ever preferred.
