# ADR-0007: Save system and permanent world deltas

- **Status:** Accepted
- **Date:** 2026-12-03

## Context

[persistence](../design/persistence.md) and [persistence](../design/persistence.md) require selective persistence in localStorage, with primary and backup slots, validated untrusted imports, migrations, multi-tab safety and playable in-memory fallback. Permanent world changes (a deliberately destroyed barrier) must survive room unloads, deaths and reloads without storing grids.

## Decision

- **Progress:** `Progress` (headless) holds permanent state: discovered rooms, activated checkpoints, collected pickups, world events and play ticks. Abilities and max integrity live on the player.
- **Permanent breakables:** declared per room (`breakables: [{ id, tile }]`). When no destructible cell remains in the tile, the simulation records `worldEvents[id] = 'broken'`. `World.onLoad` re-applies recorded deltas to every freshly built room: authored baseline first, then permanent events ([persistence](../design/persistence.md) ordering).
- **Format:** `SaveV1` (`src/game/save/save.ts`) is strict Zod with bounded ids, arrays and numbers and forbidden prototype keys. `parseSaveText` never throws and rejects oversized (> 512 KiB), malformed and newer-version input. `toResume` drops ids the current content does not know and falls back to the start if the checkpoint vanished.
- **Storage:** `SaveStore` (`src/engine/persistence/`) works over injected storage.
  - The previous primary becomes the backup only if it is valid.
  - Loading falls back to the backup.
  - It refuses to overwrite a primary changed by another tab ('conflict'), and the UI offers "Save from this tab".
  - Quota and security errors become an error status.
  - With no storage, the game plays in memory.
- **Triggers:** `SaveController` (browser) saves on checkpoint, room entry and world events; every 30 s while dirty; and on `pagehide`. Import shows a preview and needs confirmation, then reloads. New Game keeps the old save as the backup.
- **Dev overrides:** `?room=` start overrides never read or write the real save.

## Consequences

Resuming always starts at a safe checkpoint (no mid-air restore). Temporary room state is intentionally not saved. Renewable or finite source amounts, pickups and bosses already have schema fields, ready for when those systems exist.
