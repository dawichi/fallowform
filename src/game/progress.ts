/**
 * Permanent player progress (docs/design/persistence.md "permanent, idempotent" state). Owned
 * by the simulation; serialized by the save system. Temporary room state
 * (loose matter, ordinary enemies) is deliberately absent.
 */
export type WorldEventValue = string | number | boolean;

export class Progress {
	readonly discoveredRoomIds = new Set<string>();
	readonly activatedCheckpointIds = new Set<string>();
	readonly collectedPickupIds = new Set<string>();
	readonly worldEvents = new Map<string, WorldEventValue>();
	playTicks = 0;
}
