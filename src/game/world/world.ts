import type { RoomDefinition } from '../../content/room-schema';
import { CELLS_PER_WU, CellFlag, DamageResult } from '../../engine/materials/grid';
import { type MaterialTable, PHASE_LIQUID } from '../../engine/materials/material-table';
import type { Body } from '../../engine/physics/kinematic';
import type { PlayerEnvironment } from '../player/player';
import { buildRoom, type RoomInstance } from './room-builder';

const C = CELLS_PER_WU;

/**
 * The continuous authored world. Every room sits at integer world
 * coordinates; collision queries use global cell coordinates and read from
 * whichever loaded room owns the cell, so doorways are ordinary geometry and
 * room seams need no teleport (see ADR-0004). Cells outside every loaded
 * room are solid.
 */
export class World implements PlayerEnvironment {
	private readonly defs = new Map<string, RoomDefinition>();
	private readonly loaded = new Map<string, RoomInstance>();
	private loadedList: RoomInstance[] = [];
	private cache: RoomInstance | null = null;
	/** Called after a room is built from its definition, before use (permanent deltas). */
	onLoad: ((room: RoomInstance) => void) | null = null;

	constructor(
		readonly table: MaterialTable,
		rooms: readonly RoomDefinition[]
	) {
		for (const r of rooms) {
			if (this.defs.has(r.id)) throw new Error(`Duplicate room id ${r.id}`);
			this.defs.set(r.id, r);
		}
	}

	get definitions(): IterableIterator<RoomDefinition> {
		return this.defs.values();
	}

	definition(id: string): RoomDefinition {
		const d = this.defs.get(id);
		if (!d) throw new Error(`Unknown room ${id}`);
		return d;
	}

	/** Room definition containing a world-unit point, if any. */
	roomDefAt(wx: number, wy: number): RoomDefinition | null {
		for (const d of this.defs.values()) {
			const w = d.layout[0]?.length ?? 0;
			const h = d.layout.length;
			if (wx >= d.position[0] && wy >= d.position[1] && wx < d.position[0] + w && wy < d.position[1] + h) return d;
		}
		return null;
	}

	/** Locates a built-in `K` checkpoint by its id (`<room>:checkpoint:<tx>:<ty>`). */
	findCheckpoint(id: string): { roomId: string; tx: number; ty: number } | null {
		for (const d of this.defs.values()) {
			for (let ty = 0; ty < d.layout.length; ty++) {
				const row = d.layout[ty] ?? '';
				for (let tx = 0; tx < row.length; tx++) {
					if (row[tx] === 'K' && !d.markers['K'] && `${d.id}:checkpoint:${tx}:${ty}` === id)
						return { roomId: d.id, tx, ty };
				}
			}
		}
		return null;
	}

	/** Definitions whose rectangles touch or overlap the given room's rectangle. */
	neighbours(id: string): RoomDefinition[] {
		const a = this.definition(id);
		const [ax, ay] = a.position;
		const aw = a.layout[0]?.length ?? 0;
		const ah = a.layout.length;
		const out: RoomDefinition[] = [];
		for (const b of this.defs.values()) {
			if (b.id === id) continue;
			const [bx, by] = b.position;
			const bw = b.layout[0]?.length ?? 0;
			const bh = b.layout.length;
			if (bx <= ax + aw && bx + bw >= ax && by <= ay + ah && by + bh >= ay) out.push(b);
		}
		return out;
	}

	load(id: string): RoomInstance {
		let inst = this.loaded.get(id);
		if (!inst) {
			inst = buildRoom(this.definition(id), this.table);
			this.onLoad?.(inst);
			this.loaded.set(id, inst);
			this.loadedList = [...this.loaded.values()];
		}
		return inst;
	}

	/** Keeps `id` and its neighbours loaded; unloads everything else. */
	focus(id: string): RoomInstance {
		const keep = new Set([id, ...this.neighbours(id).map((d) => d.id)]);
		for (const k of [...this.loaded.keys()]) if (!keep.has(k)) this.loaded.delete(k);
		for (const k of keep) this.load(k);
		this.loadedList = [...this.loaded.values()];
		this.cache = null;
		return this.load(id);
	}

	instance(id: string): RoomInstance | undefined {
		return this.loaded.get(id);
	}

	get loadedRooms(): readonly RoomInstance[] {
		return this.loadedList;
	}

	private locate(gcx: number, gcy: number): RoomInstance | null {
		const c = this.cache;
		if (c && gcx >= c.cx0 && gcy >= c.cy0 && gcx < c.cx0 + c.grid.width && gcy < c.cy0 + c.grid.height) return c;
		for (const r of this.loadedList) {
			if (gcx >= r.cx0 && gcy >= r.cy0 && gcx < r.cx0 + r.grid.width && gcy < r.cy0 + r.grid.height) {
				this.cache = r;
				return r;
			}
		}
		return null;
	}

	materialAt(gcx: number, gcy: number): number {
		const r = this.locate(gcx, gcy);
		if (!r) return 1;
		return r.grid.get(gcx - r.cx0, gcy - r.cy0);
	}

	blocks(gcx: number, gcy: number): boolean {
		const r = this.locate(gcx, gcy);
		if (!r) return true;
		return r.grid.blocksAt(gcx - r.cx0, gcy - r.cy0);
	}

	platform(gcx: number, gcy: number): boolean {
		const r = this.locate(gcx, gcy);
		if (!r) return false;
		return r.grid.platformAt(gcx - r.cx0, gcy - r.cy0);
	}

	grippable(gcx: number, gcy: number): boolean {
		const r = this.locate(gcx, gcy);
		if (!r) return false;
		const lx = gcx - r.cx0;
		const ly = gcy - r.cy0;
		if (r.grid.flagsAt(lx, ly) & (CellFlag.Platform | CellFlag.Hazard)) return false;
		return this.table.grippable[r.grid.get(lx, ly)] === 1;
	}

	flagsAt(gcx: number, gcy: number): number {
		const r = this.locate(gcx, gcy);
		if (!r) return 0;
		return r.grid.flagsAt(gcx - r.cx0, gcy - r.cy0);
	}

	damageCell(gcx: number, gcy: number, amount: number): DamageResult {
		const r = this.locate(gcx, gcy);
		if (!r) return DamageResult.None;
		return r.grid.damage(gcx - r.cx0, gcy - r.cy0, amount);
	}

	frictionAt(gcx: number, gcy: number): number {
		return this.table.friction[this.materialAt(gcx, gcy)] ?? 1;
	}

	liquidFraction(body: Body): number {
		const x0 = Math.floor(body.x * C + 1e-6);
		const x1 = Math.ceil((body.x + body.w) * C - 1e-6) - 1;
		const y0 = Math.floor(body.y * C + 1e-6);
		const y1 = Math.ceil((body.y + body.h) * C - 1e-6) - 1;
		let liquid = 0;
		let total = 0;
		for (let y = y0; y <= y1; y++) {
			for (let x = x0; x <= x1; x++) {
				total++;
				if (this.table.phase[this.materialAt(x, y)] === PHASE_LIQUID) liquid++;
			}
		}
		return total === 0 ? 0 : liquid / total;
	}
}
