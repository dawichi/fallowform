import type { MaterialDefinition, MaterialPhase } from '../../content/material-schema';

export const PHASE_EMPTY = 0;
export const PHASE_SOLID = 1;
export const PHASE_GRANULAR = 2;
export const PHASE_LIQUID = 3;
export const PHASE_GAS = 4;

const PHASE_CODE: Record<MaterialPhase, number> = {
	empty: PHASE_EMPTY,
	solid: PHASE_SOLID,
	granular: PHASE_GRANULAR,
	liquid: PHASE_LIQUID,
	gas: PHASE_GAS
};

/**
 * Flat typed lookup tables derived from validated material definitions so
 * hot loops never touch objects (docs/design/materials.md).
 */
export class MaterialTable {
	readonly count: number;
	readonly phase: Uint8Array;
	/** 1 when the material blocks movement (solid phase or settled granular). */
	readonly blocks: Uint8Array;
	readonly grippable: Uint8Array;
	readonly friction: Float32Array;
	readonly structural: Uint8Array;
	readonly colorRgb: Uint32Array;
	readonly integrity: Uint16Array;
	readonly destructible: Uint8Array;
	readonly contactDamage: Uint8Array;
	private readonly byName = new Map<string, number>();

	constructor(readonly definitions: readonly MaterialDefinition[]) {
		this.count = definitions.length;
		this.phase = new Uint8Array(this.count);
		this.blocks = new Uint8Array(this.count);
		this.grippable = new Uint8Array(this.count);
		this.friction = new Float32Array(this.count);
		this.structural = new Uint8Array(this.count);
		this.colorRgb = new Uint32Array(this.count);
		this.integrity = new Uint16Array(this.count);
		this.destructible = new Uint8Array(this.count);
		this.contactDamage = new Uint8Array(this.count);
		for (const d of definitions) {
			const i = d.numericId;
			this.phase[i] = PHASE_CODE[d.phase];
			this.blocks[i] = d.phase === 'solid' || d.phase === 'granular' ? 1 : 0;
			this.grippable[i] = d.grippable ? 1 : 0;
			this.friction[i] = d.friction;
			this.structural[i] = d.structural ? 1 : 0;
			this.colorRgb[i] = Number.parseInt(d.color.slice(1), 16);
			this.integrity[i] = d.integrity;
			this.destructible[i] = d.destructible && !d.structural ? 1 : 0;
			this.contactDamage[i] = d.contactDamage;
			this.byName.set(d.id, i);
		}
	}

	id(name: string): number {
		const v = this.byName.get(name);
		if (v === undefined) throw new Error(`Unknown material '${name}'`);
		return v;
	}

	name(id: number): string {
		return this.definitions[id]?.id ?? 'unknown';
	}
}
