import { BIOME_DEFINITIONS } from '../../content/biomes/biomes';
import { MATERIAL_DEFINITIONS } from '../../content/materials/materials';
import { ALL_ROOMS } from '../../content/rooms';
import { StateHasher } from '../engine/core/hash';
import { MaterialTable } from '../engine/materials/material-table';
import { type BiomeDefinition, BiomeDefinitionSchema } from './biome-schema';
import { MaterialRegistrySchema } from './material-schema';
import { type RoomDefinition, RoomDefinitionSchema } from './room-schema';

/** Validated, immutable content loaded once per process. */
export interface ContentRegistry {
	materials: MaterialTable;
	rooms: RoomDefinition[];
	biomes: ReadonlyMap<string, BiomeDefinition>;
	/** Stable fingerprint of the content data (rooms, materials) for save metadata. */
	version: string;
}

let cached: ContentRegistry | null = null;

export function loadContent(): ContentRegistry {
	if (cached) return cached;
	const materials = new MaterialTable(MaterialRegistrySchema.parse(MATERIAL_DEFINITIONS));
	const rooms = ALL_ROOMS.map((r) => RoomDefinitionSchema.parse(r));
	const biomes = new Map<string, BiomeDefinition>();
	for (const b of BIOME_DEFINITIONS) {
		const def = BiomeDefinitionSchema.parse(b);
		if (biomes.has(def.id)) throw new Error(`Duplicate biome ${def.id}`);
		biomes.set(def.id, def);
	}
	for (const r of rooms) if (!biomes.has(r.biomeId)) throw new Error(`Room ${r.id} uses unknown biome ${r.biomeId}`);
	const h = new StateHasher();
	for (const m of materials.definitions) h.str(m.id);
	for (const r of rooms) {
		h.str(r.id);
		for (const row of r.layout) h.str(row);
	}
	cached = { materials, rooms, biomes, version: h.digest() };
	return cached;
}
