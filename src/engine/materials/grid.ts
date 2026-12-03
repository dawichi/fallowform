import type { MaterialTable } from './material-table';

/** Material cells per world unit (docs/design/materials.md, TUNABLE). */
export const CELLS_PER_WU = 8;
export const CELL_SIZE = 1 / CELLS_PER_WU;

/** Cell flag bits. */
export const CellFlag = {
	/** One-way platform: blocks only downward motion from above. */
	Platform: 1 << 0,
	/** Hazard contact (spikes, etc.). */
	Hazard: 1 << 1,
	/** Cell was authored as part of the immutable route skeleton. */
	Authored: 1 << 2
} as const;

export enum DamageResult {
	None = 0,
	Cracked = 1,
	Broken = 2
}

/**
 * Structure-of-arrays material grid. Indexing is row-major: i = y * width + x.
 * Out-of-bounds reads behave as structural solid; the world layer stitches
 * neighbouring room grids together so doorways are ordinary open cells.
 */
export class MaterialGrid {
	readonly size: number;
	readonly material: Uint8Array;
	readonly flags: Uint8Array;
	/** Temperature in tenths of a gameplay degree (abstract scale). */
	readonly temperature: Int16Array;
	/** Integer mass units, 0..capacity (fixed point, docs/design/materials.md). */
	readonly mass: Uint16Array;
	/** Remaining structural integrity; a destructible cell breaks at 0. */
	readonly integrity: Uint16Array;
	/** Dirty revision counter; renderers rebuild when it changes. */
	revision = 0;

	constructor(
		readonly width: number,
		readonly height: number,
		readonly table: MaterialTable
	) {
		this.size = width * height;
		this.material = new Uint8Array(this.size);
		this.flags = new Uint8Array(this.size);
		this.temperature = new Int16Array(this.size).fill(200);
		this.mass = new Uint16Array(this.size);
		this.integrity = new Uint16Array(this.size);
	}

	inBounds(x: number, y: number): boolean {
		return x >= 0 && y >= 0 && x < this.width && y < this.height;
	}

	get(x: number, y: number): number {
		if (!this.inBounds(x, y)) return 1;
		return this.material[y * this.width + x] ?? 0;
	}

	set(x: number, y: number, material: number, flags = 0): void {
		if (!this.inBounds(x, y)) return;
		const i = y * this.width + x;
		this.material[i] = material;
		this.flags[i] = flags;
		this.mass[i] = material === 0 ? 0 : 1024;
		this.integrity[i] = this.table.integrity[material] ?? 0;
	}

	/**
	 * Applies impact damage to one destructible cell. Returns the outcome;
	 * breaking replaces the cell with air and bumps the revision so renderers
	 * rebuild (docs/design/materials.md R20: impact cracks weak stone, then breaks it).
	 */
	damage(x: number, y: number, amount: number): DamageResult {
		if (!this.inBounds(x, y)) return DamageResult.None;
		const i = y * this.width + x;
		const m = this.material[i] ?? 0;
		if (m === 0 || this.table.destructible[m] !== 1) return DamageResult.None;
		const left = (this.integrity[i] ?? 0) - amount;
		if (left > 0) {
			this.integrity[i] = left;
			this.revision++;
			return DamageResult.Cracked;
		}
		this.material[i] = 0;
		this.flags[i] = 0;
		this.mass[i] = 0;
		this.integrity[i] = 0;
		this.revision++;
		return DamageResult.Broken;
	}

	/** 0..1 fraction of integrity lost (for crack rendering). */
	wear(x: number, y: number): number {
		if (!this.inBounds(x, y)) return 0;
		const i = y * this.width + x;
		const full = this.table.integrity[this.material[i] ?? 0] ?? 0;
		return full === 0 ? 0 : 1 - (this.integrity[i] ?? 0) / full;
	}

	flagsAt(x: number, y: number): number {
		if (!this.inBounds(x, y)) return 0;
		return this.flags[y * this.width + x] ?? 0;
	}

	/** Blocks movement in every direction. */
	blocksAt(x: number, y: number): boolean {
		if (!this.inBounds(x, y)) return true;
		const i = y * this.width + x;
		if ((this.flags[i] ?? 0) & CellFlag.Platform) return false;
		return this.table.blocks[this.material[i] ?? 0] === 1;
	}

	platformAt(x: number, y: number): boolean {
		if (!this.inBounds(x, y)) return false;
		return ((this.flags[y * this.width + x] ?? 0) & CellFlag.Platform) !== 0;
	}

	markDirty(): void {
		this.revision++;
	}
}
