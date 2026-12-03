# Persistence and saves

What persists, what resets and how saves work. Implementation: [ADR-0007](../decisions/0007-save-system-and-world-deltas.md) (`src/game/progress.ts`, `src/game/world/deltas.ts`, `src/game/save/save.ts`, `src/engine/persistence/save-store.ts`, `src/app/save-controller.ts`).

## Persistence, replenishment and world recovery

Use selective persistence. Each mechanism/region declares one or more modes, with stable IDs and explicit reset semantics:

| State type                                                                | Persistence rule                                                                                          |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Abilities, max health, pickups, discovered rooms                          | Permanent, idempotent                                                                                     |
| Activated checkpoints, defeated bosses, restored major mechanisms         | Permanent                                                                                                 |
| Opened shortcuts and deliberately permanent destroyed barriers            | Permanent event/delta against authored baseline                                                           |
| Ordinary enemies, minor props, hazard temperatures, fire and loose matter | Temporary/resettable; respawn according to room policy                                                    |
| Renewable source (fountain, seep, irrigation, spores)                     | Replenish at defined capacity/rate during active simulation; can restore from declared baseline on reload |
| Finite temporary source / local activation node                           | Remains consumed while room attempt active; fully restored with safe reset                                |
| Persistent finite source                                                  | Only optional/noncritical use unless alternate renewable path proven; store bounded scalar amount         |
| Moving machinery                                                          | Latch important state; otherwise reset to safe pose or store compact scalar                               |
| Local simulation                                                          | Active state while loaded; optional bounded snapshots during session, never mandatory full grids in saves |

Example: a fountain can be drained, but its source slowly replenishes water at a known rate. Leaving/re-entering can reconstruct the declared baseline; no wall-clock simulation. A specific shortcut wall destroyed by fire or acid may remain permanently removed. It must not be rebuilt by resetting a room. Reset ordering: restore authored temporary baseline, apply permanent events/deltas, reconstruct latched mechanisms, safely place player, then start simulation. If permanent changes invalidate a temporary baseline, a documented post-event baseline/repair handles it. Critical replenishment and exit controls remain accessible. Provide an explicit Reset Room action in pause/settings and a visible physical reset station for constrained puzzles; confirm destructive temporary resets, never erase permanent progress.

Default active simulation: current room and connected neighboring active domains where necessary; after an authored grace period (initial 10 s simulation time), unloaded temporary state may reset. In-session room caching is bounded. Offscreen sources do not depend on device clock or continue indefinitely; a room may choose full baseline recovery upon load. Explain refill behavior visually. Test reload, death, reset, leaving/reentering and restoration for every mandatory destructible puzzle. Debug validators must flag a permanent event that removes a required exit or refill without replacement.

## Save system — localStorage only

No accounts, authentication, server storage, database or cloud sync in V1. Store compact, versioned JSON in `localStorage`, using a primary and last-known-good backup key, plus separate settings. Single active save initially; schema can add multiple slots later without implementing slot UI now. Export/download and import/upload standard JSON files; no vendor lock-in.

```ts
interface SaveV1 {
	schemaVersion: 1;
	gameVersion: string;
	contentVersion: string;
	seed: number;
	checkpointId: string;
	discoveredRoomIds: string[];
	unlockedAbilityIds: string[];
	upgradeIds: string[];
	maxIntegrity: number;
	collectedPickupIds: string[];
	defeatedBossIds: string[];
	activatedCheckpointIds: string[];
	worldEvents: Array<{ id: string; state: string | number | boolean }>;
	persistentSourceAmounts: Record<string, number>;
	endingCompleted: boolean;
	playTicks: number;
	savedAt: string; // metadata only, never gameplay input
}
```

This is a schema sketch. Add fields needed for safe global resource restoration; on resume default to checkpoint and refill policy rather than an unsafe mid-air simulation. Use versioned migrations for renamed IDs and data formats; reject newer unsupported formats without destroying current save. Validate with Zod, bounds, known IDs, reasonable lengths and numeric ranges. Imported data is untrusted; do not evaluate code, use arbitrary paths, merge prototype keys or accept unbounded arrays. Allow import preview (version, discovered regions, checkpoint, playtime) and explicit confirmation before replacement. Back up current valid save first; refuse invalid or oversized imports without data loss. Export file e.g. `fallowform-save.json`, optionally include portable settings with a separate envelope. No anti-cheat needed for a single-player game; valid imported saves must not crash or corrupt the application.

Save after major permanent events, checkpoints, room transitions and on reasonable debounced intervals; attempt final synchronous small save on `pagehide` if dirty. Avoid writing every frame or serializing large grids. Start with target ≤256 KiB serialized per save, hard warning at 512 KiB, primary+backup+settings well below typical 5 MiB origin localStorage limit. Handle quota/security errors, storage disabled/private mode, corrupted primary, failed migrations and multi-tab conflicting writes. Provide recovery/export with clear warnings; do not silently overwrite an unrecognized save. Use a single active session or detect newer external writes and ask before replacing. Preserve ability to play in memory if persistence is unavailable. Warn that browser storage may be cleared or origin changes may make old saves inaccessible; manual export is the durable backup. Do not silently switch to IndexedDB or introduce a backend.
