import { CELLS_PER_WU } from '../../engine/materials/grid';
import type { MaterialTable } from '../../engine/materials/material-table';
import type { Progress } from '../progress';
import type { RoomInstance } from './room-builder';

/** World-event value recorded when a permanent breakable is destroyed. */
export const BROKEN = 'broken';
/** Safety bound for clearing a recorded breakable (cells). */
const MAX_CLEAR_CELLS = 4096;

/** True when no destructible cell remains inside the breakable's tile. */
export function breakableDestroyed(room: RoomInstance, table: MaterialTable, tile: readonly [number, number]): boolean {
	const C = CELLS_PER_WU;
	for (let y = 0; y < C; y++) {
		for (let x = 0; x < C; x++) {
			if (table.destructible[room.grid.get(tile[0] * C + x, tile[1] * C + y)] === 1) return false;
		}
	}
	return true;
}

/**
 * Re-applies permanent deltas against the authored baseline after a room is
 * built (docs/design/persistence.md reset ordering: baseline, then permanent events). A
 * recorded breakable clears the destructible structure connected to its tile.
 */
export function applyPermanentDeltas(room: RoomInstance, table: MaterialTable, progress: Progress): void {
	const C = CELLS_PER_WU;
	const g = room.grid;
	for (const b of room.def.breakables) {
		if (progress.worldEvents.get(b.id) !== BROKEN) continue;
		const stack: number[] = [];
		for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) stack.push(b.tile[0] * C + x, b.tile[1] * C + y);
		const target = new Set<number>();
		for (let i = 0; i < stack.length; i += 2) {
			const m = g.get(stack[i] ?? 0, stack[i + 1] ?? 0);
			if (table.destructible[m] === 1) target.add(m);
		}
		let cleared = 0;
		while (stack.length > 0 && cleared < MAX_CLEAR_CELLS) {
			const y = stack.pop() as number;
			const x = stack.pop() as number;
			if (!g.inBounds(x, y) || !target.has(g.get(x, y))) continue;
			g.set(x, y, 0);
			cleared++;
			stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
		}
		if (cleared > 0) g.markDirty();
	}
}
