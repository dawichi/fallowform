import type { Rect } from '../../engine/core/math';
import { CELLS_PER_WU, DamageResult } from '../../engine/materials/grid';
import type { Player } from '../player/player';
import type { World } from '../world/world';

/** Impact damage of one basic attack against destructible cells (TUNABLE). */
export const ATTACK_CELL_DAMAGE = 500;
/**
 * A connected destructible component this small (cells) shatters entirely
 * once any of its cells breaks: free-standing weak objects collapse instead
 * of leaving floating fragments. Larger masses erode locally (TUNABLE).
 */
export const COLLAPSE_LIMIT_CELLS = 6 * 64;

/**
 * Damage hitbox of the Fragment's energy arc in world units (docs/design/combat.md).
 * Forward arcs extend `reach` from the body edge; up/down arcs cover the
 * body width plus a margin.
 */
export function attackHitbox(player: Player, reach: number): Rect {
	const b = player.body;
	const cx = b.x + b.w / 2;
	if (player.attackAim === -1) return { x: cx - 0.6, y: b.y - reach, w: 1.2, h: reach };
	if (player.attackAim === 1) return { x: cx - 0.6, y: b.y + b.h, w: 1.2, h: reach };
	const x = player.facing === 1 ? b.x + b.w : b.x - reach;
	return { x, y: b.y + 0.05, w: reach, h: b.h - 0.1 };
}

export interface TerrainImpact {
	cracked: number;
	broken: number;
	/** Mean position of affected cells (WU), for presentation. */
	x: number;
	y: number;
}

/** Applies one attack's impact to every destructible cell in the hitbox. */
export function applyAttackToTerrain(world: World, box: Rect): TerrainImpact {
	const C = CELLS_PER_WU;
	const x0 = Math.floor(box.x * C);
	const x1 = Math.ceil((box.x + box.w) * C) - 1;
	const y0 = Math.floor(box.y * C);
	const y1 = Math.ceil((box.y + box.h) * C) - 1;
	const out: TerrainImpact = { cracked: 0, broken: 0, x: 0, y: 0 };
	let sx = 0;
	let sy = 0;
	for (let cy = y0; cy <= y1; cy++) {
		for (let cx = x0; cx <= x1; cx++) {
			const r = world.damageCell(cx, cy, ATTACK_CELL_DAMAGE);
			if (r === DamageResult.None) continue;
			if (r === DamageResult.Broken) out.broken++;
			else out.cracked++;
			sx += cx;
			sy += cy;
		}
	}
	if (out.broken > 0) {
		// Any destructible component touching the hitbox may now be free-standing.
		const checked = new Set<number>();
		for (let cy = y0 - 1; cy <= y1 + 1; cy++) {
			for (let cx = x0 - 1; cx <= x1 + 1; cx++) {
				const m = world.materialAt(cx, cy);
				if (m !== 0 && world.table.destructible[m] === 1) out.broken += collapseIfSmall(world, cx, cy, m, checked);
			}
		}
	}
	const n = out.cracked + out.broken;
	if (n > 0) {
		out.x = (sx / n + 0.5) / C;
		out.y = (sy / n + 0.5) / C;
	}
	return out;
}

/**
 * Flood-fills the 4-connected component of material `m` from (sx, sy). If it
 * is at most COLLAPSE_LIMIT_CELLS, breaks every cell and returns the count.
 * `checked` memoises cells already examined during this impact so large
 * masses are flooded at most once. Deterministic and bounded.
 */
export function collapseIfSmall(world: World, sx: number, sy: number, m: number, checked: Set<number>): number {
	const key = (x: number, y: number): number => (y + 0x8000) * 0x10000 + (x + 0x8000);
	if (checked.has(key(sx, sy))) return 0;
	const stack: number[] = [sx, sy];
	const cells: number[] = [];
	let tooBig = false;
	while (stack.length > 0) {
		const y = stack.pop() as number;
		const x = stack.pop() as number;
		const k = key(x, y);
		if (checked.has(k)) continue;
		if (world.materialAt(x, y) !== m) continue;
		checked.add(k);
		cells.push(x, y);
		if (cells.length / 2 > COLLAPSE_LIMIT_CELLS) {
			tooBig = true;
			break;
		}
		stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
	}
	if (tooBig) return 0;
	let broken = 0;
	for (let i = 0; i < cells.length; i += 2) {
		if (world.damageCell(cells[i] ?? 0, cells[i + 1] ?? 0, 65535) === DamageResult.Broken) broken++;
	}
	return broken;
}
