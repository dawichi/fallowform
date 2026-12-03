import { z } from 'zod';
import { MOVEMENT_ABILITIES } from '../../content/world-graph-schema';
import type { MovementAbility } from '../player/player';
import type { GameSimulation, ResumeState } from '../simulation';

/**
 * Save format (docs/design/persistence.md). Compact, versioned JSON validated with strict
 * bounds; imported data is untrusted. Never contains grids or wall-clock
 * gameplay input (`savedAt` is metadata only).
 */
export const SAVE_SCHEMA_VERSION = 1;
/** Serialized size targets (bytes). */
export const SAVE_TARGET_BYTES = 256 * 1024;
export const SAVE_HARD_LIMIT_BYTES = 512 * 1024;

const Id = z
	.string()
	.min(1)
	.max(128)
	.regex(/^[a-z0-9][a-z0-9_:\-.]*$/);
const IdList = z.array(Id).max(4000);
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const SaveV1Schema = z
	.object({
		schemaVersion: z.literal(1),
		gameVersion: z.string().max(64),
		contentVersion: z.string().max(64),
		seed: z.number().int().min(0).max(0xffffffff),
		checkpointId: Id,
		discoveredRoomIds: IdList,
		unlockedAbilityIds: IdList,
		upgradeIds: IdList,
		maxIntegrity: z.number().int().min(1).max(20),
		collectedPickupIds: IdList,
		defeatedBossIds: IdList,
		activatedCheckpointIds: IdList,
		worldEvents: z
			.array(z.object({ id: Id, state: z.union([z.string().max(64), z.number().finite(), z.boolean()]) }).strict())
			.max(4000),
		persistentSourceAmounts: z
			.record(z.string().max(128), z.number().finite().min(0).max(1e9))
			.refine(
				(r) => Object.keys(r).length <= 1000 && !Object.keys(r).some((k) => FORBIDDEN_KEYS.has(k)),
				'invalid source keys'
			),
		endingCompleted: z.boolean(),
		playTicks: z
			.number()
			.int()
			.min(0)
			.max(2 ** 48),
		savedAt: z.string().max(40)
	})
	.strict();

export type SaveV1 = z.infer<typeof SaveV1Schema>;

export type ParseResult =
	| { ok: true; save: SaveV1 }
	| { ok: false; reason: 'too_large' | 'not_json' | 'newer_version' | 'invalid'; detail: string };

/** Parses and migrates untrusted save text. Never throws. */
export function parseSaveText(text: string): ParseResult {
	if (text.length > SAVE_HARD_LIMIT_BYTES) return { ok: false, reason: 'too_large', detail: `${text.length} bytes` };
	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		return { ok: false, reason: 'not_json', detail: 'not valid JSON' };
	}
	// Accept the export envelope as well as a bare save.
	if (raw && typeof raw === 'object' && (raw as { format?: unknown }).format === EXPORT_FORMAT)
		raw = (raw as { save?: unknown }).save;
	return migrate(raw);
}

/** Versioned migration pipeline; newer formats are rejected without touching current data. */
export function migrate(raw: unknown): ParseResult {
	if (!raw || typeof raw !== 'object') return { ok: false, reason: 'invalid', detail: 'not an object' };
	const version = (raw as { schemaVersion?: unknown }).schemaVersion;
	if (typeof version !== 'number') return { ok: false, reason: 'invalid', detail: 'missing schemaVersion' };
	if (version > SAVE_SCHEMA_VERSION) return { ok: false, reason: 'newer_version', detail: `schemaVersion ${version}` };
	// Future: if (version === 1) raw = migrateV1toV2(raw);
	const parsed = SaveV1Schema.safeParse(raw);
	if (!parsed.success)
		return { ok: false, reason: 'invalid', detail: parsed.error.issues[0]?.message ?? 'schema mismatch' };
	return { ok: true, save: parsed.data };
}

export const EXPORT_FORMAT = 'fallowform-save';

export function exportEnvelope(save: SaveV1): string {
	return JSON.stringify({ format: EXPORT_FORMAT, save }, null, 2);
}

/** Snapshot of permanent progress. `savedAt` is supplied by the caller (metadata only). */
export function createSave(sim: GameSimulation, gameVersion: string, savedAt: string): SaveV1 {
	const p = sim.progress;
	return {
		schemaVersion: 1,
		gameVersion,
		contentVersion: sim.content.version,
		seed: sim.options.seed,
		checkpointId: sim.lastCheckpoint.id,
		discoveredRoomIds: [...p.discoveredRoomIds].sort(),
		unlockedAbilityIds: [...sim.player.abilities].sort(),
		upgradeIds: [],
		maxIntegrity: sim.player.maxIntegrity,
		collectedPickupIds: [...p.collectedPickupIds].sort(),
		defeatedBossIds: [],
		activatedCheckpointIds: [...p.activatedCheckpointIds].sort(),
		worldEvents: [...p.worldEvents].sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, state]) => ({ id, state })),
		persistentSourceAmounts: {},
		endingCompleted: false,
		playTicks: p.playTicks,
		savedAt
	};
}

/**
 * Converts a validated save into simulation resume state, dropping IDs the
 * current content does not know (renamed or removed content must not crash).
 */
export function toResume(
	save: SaveV1,
	knownRoomIds: ReadonlySet<string>,
	checkpointExists: (id: string) => boolean
): ResumeState {
	const abilities = new Set<string>(MOVEMENT_ABILITIES);
	return {
		checkpointId: checkpointExists(save.checkpointId) ? save.checkpointId : '',
		abilities: save.unlockedAbilityIds.filter((a): a is MovementAbility => abilities.has(a)),
		maxIntegrity: save.maxIntegrity,
		discoveredRoomIds: save.discoveredRoomIds.filter((r) => knownRoomIds.has(r)),
		activatedCheckpointIds: save.activatedCheckpointIds.filter(checkpointExists),
		collectedPickupIds: save.collectedPickupIds,
		worldEvents: save.worldEvents,
		playTicks: save.playTicks
	};
}

/** Human-readable summary for import confirmation (docs/design/persistence.md import preview). */
export function previewSave(save: SaveV1, roomName: (id: string) => string | null, tickRate: number) {
	const roomId = save.checkpointId.split(':')[0] ?? '';
	const seconds = Math.floor(save.playTicks / tickRate);
	return {
		version: `${save.gameVersion} (schema ${save.schemaVersion})`,
		checkpoint: roomName(roomId) ?? save.checkpointId,
		discoveredRooms: save.discoveredRoomIds.length,
		playtime: `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m ${seconds % 60}s`
	};
}
