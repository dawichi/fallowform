import type { ContentRegistry } from '../content/registry';
import { StateHasher } from '../engine/core/hash';
import { Prng } from '../engine/core/prng';
import { ActionEdges, type ActionFrame, EMPTY_FRAME } from '../engine/input/actions';
import { CELLS_PER_WU, CellFlag } from '../engine/materials/grid';
import { applyAttackToTerrain, attackHitbox } from './combat/attack';
import { AttackPhase, type MovementAbility, Player, type PlayerEvent } from './player/player';
import { DEFAULT_TUNING, type MovementTuning } from './player/tuning';
import { Progress, type WorldEventValue } from './progress';
import { applyPermanentDeltas, BROKEN, breakableDestroyed } from './world/deltas';
import type { RoomInstance } from './world/room-builder';
import { World } from './world/world';

export interface SimulationOptions {
	seed: number;
	tickRate: number;
	startRoomId: string;
	tuning?: MovementTuning;
	/** Resume from saved progress (docs/design/interface.md: resume at a safe checkpoint). */
	resume?: ResumeState;
}

export interface ResumeState {
	checkpointId: string;
	abilities: readonly MovementAbility[];
	maxIntegrity: number;
	discoveredRoomIds: readonly string[];
	activatedCheckpointIds: readonly string[];
	collectedPickupIds: readonly string[];
	worldEvents: readonly { id: string; state: WorldEventValue }[];
	playTicks: number;
}

export type SimulationEvent =
	| { kind: 'room_enter'; tick: number; roomId: string }
	| { kind: 'terrain_impact'; tick: number; cracked: number; broken: number; x: number; y: number }
	| { kind: 'checkpoint'; tick: number; checkpointId: string; roomId: string }
	| { kind: 'death'; tick: number; x: number; y: number }
	| { kind: 'restored'; tick: number; checkpointId: string }
	| { kind: 'world_event'; tick: number; id: string; state: WorldEventValue };

export interface CheckpointRef {
	id: string;
	roomId: string;
	/** Body top-left to respawn at (WU). */
	x: number;
	y: number;
}

/** Seconds between losing the last integrity point and reassembling (docs/design/combat.md, TUNABLE). */
export const RESTORE_SECONDS = 1.1;

/**
 * Authoritative, headless game state. Advances only through `step()` with a
 * tick-indexed `ActionFrame`; never reads wall-clock time, the DOM or the
 * renderer (docs/design/movement.md, docs/architecture.md). Identical options and input sequences produce
 * identical `hash()` values.
 */
export class GameSimulation {
	tick = 0;
	readonly world: World;
	readonly player: Player;
	readonly input = new ActionEdges();
	readonly rng: Prng;
	readonly progress = new Progress();
	activeRoomId: string;
	lastCheckpoint: CheckpointRef;
	/** Ticks left in the death → restoration sequence; 0 while playing. */
	restoreTicks = 0;
	playerEvents: PlayerEvent[] = [];
	events: SimulationEvent[] = [];
	private lastAttackApplied = 0;

	constructor(
		readonly content: ContentRegistry,
		readonly options: SimulationOptions
	) {
		this.rng = new Prng(options.seed);
		this.world = new World(content.materials, content.rooms);
		const resume = options.resume;
		if (resume) this.loadProgress(resume);
		this.world.onLoad = (room) => applyPermanentDeltas(room, this.world.table, this.progress);
		const resumeAt = resume ? this.world.findCheckpoint(resume.checkpointId) : null;
		this.activeRoomId = resumeAt?.roomId ?? options.startRoomId;
		const room = this.world.focus(this.activeRoomId);
		const start = resumeAt ? { x: room.x0 + resumeAt.tx + 0.5, y: room.y0 + resumeAt.ty + 1 } : findStart(room);
		const tuning = options.tuning ?? DEFAULT_TUNING;
		this.player = new Player(tuning, options.tickRate, start.x - tuning.bodyWidth / 2, start.y - tuning.bodyHeight);
		if (resume) {
			for (const a of resume.abilities) this.player.abilities.add(a);
			this.player.maxIntegrity = resume.maxIntegrity;
			this.player.heal();
		}
		this.progress.discoveredRoomIds.add(room.def.id);
		const k = resumeAt ? { tx: resumeAt.tx, ty: resumeAt.ty, id: resume?.checkpointId ?? '' } : null;
		const firstK = room.markers.find((m) => m.marker.kind === 'checkpoint');
		this.lastCheckpoint = k
			? this.checkpointAt(room, k.tx, k.ty, k.id)
			: firstK
				? this.checkpointAt(room, firstK.tx, firstK.ty, firstK.marker.id)
				: { id: `${room.def.id}:start`, roomId: room.def.id, x: this.player.body.x, y: this.player.body.y };
	}

	private loadProgress(r: ResumeState): void {
		const p = this.progress;
		for (const id of r.discoveredRoomIds) p.discoveredRoomIds.add(id);
		for (const id of r.activatedCheckpointIds) p.activatedCheckpointIds.add(id);
		for (const id of r.collectedPickupIds) p.collectedPickupIds.add(id);
		for (const e of r.worldEvents) p.worldEvents.set(e.id, e.state);
		p.playTicks = r.playTicks;
	}

	get restoring(): boolean {
		return this.restoreTicks > 0;
	}

	private checkpointAt(room: RoomInstance, tx: number, ty: number, id: string): CheckpointRef {
		const b = this.player.body;
		return { id, roomId: room.def.id, x: room.x0 + tx + 0.5 - b.w / 2, y: room.y0 + ty + 1 - b.h };
	}

	get activeRoom(): RoomInstance {
		const r = this.world.instance(this.activeRoomId);
		if (!r) throw new Error(`Active room ${this.activeRoomId} not loaded`);
		return r;
	}

	step(frame: ActionFrame = EMPTY_FRAME): void {
		this.tick++;
		this.progress.playTicks++;
		this.events.length = 0;
		this.input.update(frame.buttons);
		if (this.restoreTicks > 0) {
			// Input is ignored while the Fragment reassembles; edges stay tracked.
			this.player.events.length = 0;
			this.playerEvents = this.player.events;
			if (--this.restoreTicks === 0) this.respawn();
			return;
		}
		this.player.update(this.tick, this.input, this.world);
		this.playerEvents = this.player.events;
		this.resolveAttack();
		this.resolveHazards();
		this.updateActiveRoom();
		this.resolveCheckpoints();
	}

	/**
	 * Contact damage from hazard-flagged cells (touching, including standing
	 * on them) and from contact-damage materials such as lava and acid
	 * (overlapping). One point per contact; invulnerability spaces repeats.
	 */
	private resolveHazards(): void {
		const p = this.player;
		if (p.isInvulnerable) return;
		const b = p.body;
		const C = CELLS_PER_WU;
		const x0 = Math.floor(b.x * C + 1e-6) - 1;
		const x1 = Math.ceil((b.x + b.w) * C - 1e-6);
		const y0 = Math.floor(b.y * C + 1e-6) - 1;
		const y1 = Math.ceil((b.y + b.h) * C - 1e-6);
		const table = this.world.table;
		let damage = 0;
		let sx = 0;
		let n = 0;
		for (let cy = y0; cy <= y1; cy++) {
			for (let cx = x0; cx <= x1; cx++) {
				const touching = (this.world.flagsAt(cx, cy) & CellFlag.Hazard) !== 0;
				const inside = cx > x0 && cx < x1 && cy > y0 && cy < y1;
				const contact = inside ? (table.contactDamage[this.world.materialAt(cx, cy)] ?? 0) : 0;
				const d = Math.max(touching ? 1 : 0, contact);
				if (d > 0) {
					damage = Math.max(damage, d);
					sx += (cx + 0.5) / C;
					n++;
				}
			}
		}
		if (damage === 0) return;
		p.hurt(this.tick, damage, sx / n);
		if (p.integrity <= 0) {
			this.restoreTicks = Math.max(1, Math.round(RESTORE_SECONDS * this.options.tickRate));
			this.events.push({ kind: 'death', tick: this.tick, x: b.x + b.w / 2, y: b.y + b.h / 2 });
		}
	}

	/** Touching a restoration chamber activates it and restores integrity (docs/design/combat.md). */
	private resolveCheckpoints(): void {
		const room = this.activeRoom;
		const b = this.player.body;
		const cx = b.x + b.w / 2;
		const cy = b.y + b.h / 2;
		for (const m of room.markers) {
			if (m.marker.kind !== 'checkpoint') continue;
			const kx = room.x0 + m.tx + 0.5;
			const ky = room.y0 + m.ty + 0.5;
			if (Math.abs(cx - kx) > 1.5 || Math.abs(cy - ky) > 1.5) continue;
			this.player.heal();
			this.progress.activatedCheckpointIds.add(m.marker.id);
			if (this.lastCheckpoint.id !== m.marker.id) {
				this.lastCheckpoint = this.checkpointAt(room, m.tx, m.ty, m.marker.id);
				this.events.push({ kind: 'checkpoint', tick: this.tick, checkpointId: m.marker.id, roomId: room.def.id });
			}
		}
	}

	/** Reassembles at the last activated checkpoint with full integrity. */
	private respawn(): void {
		const k = this.lastCheckpoint;
		this.activeRoomId = k.roomId;
		this.world.focus(k.roomId);
		this.player.teleport(k.x, k.y);
		this.player.heal();
		this.events.push({ kind: 'restored', tick: this.tick, checkpointId: k.id });
	}

	/** Applies each attack's impact once, on its first active tick. */
	private resolveAttack(): void {
		const p = this.player;
		if (p.attackPhase !== AttackPhase.Active || p.attackSerial === this.lastAttackApplied) return;
		this.lastAttackApplied = p.attackSerial;
		const hit = applyAttackToTerrain(this.world, attackHitbox(p, p.tuningValues.attackReach));
		if (hit.cracked + hit.broken > 0) this.events.push({ kind: 'terrain_impact', tick: this.tick, ...hit });
		if (hit.broken > 0) this.recordBrokenBreakables();
	}

	/** Records permanent breakables destroyed this tick as world events (docs/design/persistence.md). */
	private recordBrokenBreakables(): void {
		for (const r of this.world.loadedRooms) {
			for (const b of r.def.breakables) {
				if (this.progress.worldEvents.has(b.id)) continue;
				if (!breakableDestroyed(r, this.world.table, b.tile)) continue;
				this.progress.worldEvents.set(b.id, BROKEN);
				this.events.push({ kind: 'world_event', tick: this.tick, id: b.id, state: BROKEN });
			}
		}
	}

	/** Switches the active room when the body's centre crosses into another room. */
	private updateActiveRoom(): void {
		const b = this.player.body;
		const cx = b.x + b.w / 2;
		const cy = b.y + b.h / 2;
		const r = this.activeRoom;
		if (cx >= r.x0 && cy >= r.y0 && cx < r.x0 + r.widthTiles && cy < r.y0 + r.heightTiles) return;
		const def = this.world.roomDefAt(Math.floor(cx), Math.floor(cy));
		if (!def) return;
		this.activeRoomId = def.id;
		this.world.focus(def.id);
		this.progress.discoveredRoomIds.add(def.id);
		this.events.push({ kind: 'room_enter', tick: this.tick, roomId: def.id });
	}

	hash(): string {
		const h = new StateHasher();
		h.u32(this.tick)
			.str(this.activeRoomId)
			.u32(this.lastAttackApplied)
			.u32(this.restoreTicks)
			.str(this.lastCheckpoint.id);
		const s = this.rng.state();
		h.u32(s.a).u32(s.b).u32(s.c).u32(s.d);
		this.player.hashInto(h);
		for (const [id, v] of [...this.progress.worldEvents].sort(([a], [b]) => (a < b ? -1 : 1))) h.str(id).str(String(v));
		for (const r of this.world.loadedRooms) {
			h.str(r.def.id).bytes(r.grid.material).bytes(new Uint8Array(r.grid.integrity.buffer));
		}
		return h.digest();
	}
}

function findStart(room: RoomInstance): { x: number; y: number } {
	const m =
		room.markers.find((p) => p.marker.kind === 'spawn') ?? room.markers.find((p) => p.marker.kind === 'checkpoint');
	if (!m) return { x: room.x0 + room.widthTiles / 2, y: room.y0 + 2 };
	// Feet on the bottom of the marker tile, centred.
	return { x: room.x0 + m.tx + 0.5, y: room.y0 + m.ty + 1 };
}

export { CELLS_PER_WU };
