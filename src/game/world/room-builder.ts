import type { Marker, RoomDefinition } from '../../content/room-schema';
import { CELLS_PER_WU, CellFlag, MaterialGrid } from '../../engine/materials/grid';
import { type MaterialTable, PHASE_SOLID } from '../../engine/materials/material-table';
import { AIR_CHARS, BUILTIN_MARKERS, DEFAULT_LEGEND, type TileSpec } from './legend';

export interface PlacedMarker {
	char: string;
	marker: Marker;
	/** Tile coordinates within the room. */
	tx: number;
	ty: number;
}

/** A loaded room: its authored definition plus a live material grid. */
export interface RoomInstance {
	readonly def: RoomDefinition;
	/** Top-left in world units. */
	readonly x0: number;
	readonly y0: number;
	readonly widthTiles: number;
	readonly heightTiles: number;
	/** Top-left in global cell coordinates. */
	readonly cx0: number;
	readonly cy0: number;
	readonly grid: MaterialGrid;
	readonly markers: PlacedMarker[];
}

const C = CELLS_PER_WU;

export function resolveTile(def: RoomDefinition, ch: string): TileSpec | null {
	if (AIR_CHARS.has(ch) || BUILTIN_MARKERS.has(ch) || def.markers[ch]) return null;
	const override = def.legend[ch];
	if (override) return { material: override, shape: 'full' };
	const spec = DEFAULT_LEGEND[ch];
	if (!spec) throw new Error(`Room ${def.id}: unknown layout character '${ch}'`);
	return spec;
}

function builtinMarker(ch: string, def: RoomDefinition, tx: number, ty: number): Marker | null {
	if (ch === 'P') return { kind: 'spawn', id: `${def.id}:start` };
	if (ch === 'K') return { kind: 'checkpoint', id: `${def.id}:checkpoint:${tx}:${ty}` };
	return null;
}

export function buildRoom(def: RoomDefinition, table: MaterialTable): RoomInstance {
	const heightTiles = def.layout.length;
	const widthTiles = def.layout[0]?.length ?? 0;
	const grid = new MaterialGrid(widthTiles * C, heightTiles * C, table);
	const markers: PlacedMarker[] = [];
	const specs: (TileSpec | null)[] = new Array(widthTiles * heightTiles).fill(null);

	for (let ty = 0; ty < heightTiles; ty++) {
		const row = def.layout[ty] ?? '';
		for (let tx = 0; tx < widthTiles; tx++) {
			const ch = row[tx] ?? '.';
			const marker = def.markers[ch] ?? builtinMarker(ch, def, tx, ty);
			if (marker) {
				markers.push({ char: ch, marker, tx, ty });
				continue;
			}
			specs[ty * widthTiles + tx] = resolveTile(def, ch);
		}
	}

	const solidTile = (tx: number, ty: number): boolean => {
		if (tx < 0 || ty < 0 || tx >= widthTiles || ty >= heightTiles) return true;
		const s = specs[ty * widthTiles + tx];
		if (!s) return false;
		return s.shape !== 'platform' && s.shape !== 'spikes' && table.phase[table.id(s.material)] === PHASE_SOLID;
	};

	for (let ty = 0; ty < heightTiles; ty++) {
		for (let tx = 0; tx < widthTiles; tx++) {
			const spec = specs[ty * widthTiles + tx];
			if (!spec) continue;
			const mat = table.id(spec.material);
			const ox = tx * C;
			const oy = ty * C;
			for (let ly = 0; ly < C; ly++) {
				for (let lx = 0; lx < C; lx++) {
					let fill = true;
					let flags = CellFlag.Authored;
					switch (spec.shape) {
						case 'platform':
							fill = ly < 2;
							flags |= CellFlag.Platform;
							break;
						case 'slope_up_right':
							fill = ly >= C - 1 - lx;
							break;
						case 'slope_up_left':
							fill = ly >= lx;
							break;
						case 'spikes':
							// Lower 5/8 of the tile; teeth are drawn inside this box.
							fill = ly >= 3;
							flags |= CellFlag.Hazard;
							break;
						default:
							break;
					}
					if (fill) grid.set(ox + lx, oy + ly, mat, flags);
				}
			}
			if (spec.shape === 'full' && table.structural[mat] === 1) {
				chamferTile(grid, tx, ty, solidTile);
			}
		}
	}

	return {
		def,
		x0: def.position[0],
		y0: def.position[1],
		widthTiles,
		heightTiles,
		cx0: def.position[0] * C,
		cy0: def.position[1] * C,
		grid,
		markers
	};
}

/**
 * Chamfers exposed convex corners of structural tiles by a two-cell diagonal
 * so the collision matches the art bible's chamfered silhouettes (docs/design/art-bible.md).
 */
function chamferTile(grid: MaterialGrid, tx: number, ty: number, solid: (x: number, y: number) => boolean): void {
	const ox = tx * C;
	const oy = ty * C;
	const corners: [number, number, number, number][] = [
		[-1, -1, 0, 0],
		[1, -1, C - 1, 0],
		[-1, 1, 0, C - 1],
		[1, 1, C - 1, C - 1]
	];
	for (const [dx, dy, cx, cy] of corners) {
		if (solid(tx + dx, ty) || solid(tx, ty + dy) || solid(tx + dx, ty + dy)) continue;
		const sx = -dx;
		const sy = -dy;
		grid.set(ox + cx, oy + cy, 0);
		grid.set(ox + cx + sx, oy + cy, 0);
		grid.set(ox + cx, oy + cy + sy, 0);
	}
}
