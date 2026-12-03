import { z } from 'zod';
import { BiomeId } from './room-schema';

const Hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

/**
 * Biome art data (docs/design/regions.md). `anchors` are the spec's art-direction colours;
 * `palette` assigns concrete render roles. Material colours are tinted toward
 * `terrain`/`ambient` by `materialTint` so shared materials stay legible but
 * belong to their region.
 */
export const BiomeDefinitionSchema = z
	.object({
		id: BiomeId,
		name: z.string(),
		anchors: z.array(Hex).length(5),
		palette: z
			.object({
				skyTop: Hex,
				skyBottom: Hex,
				/** Distant silhouettes (parallax ≈ 0.1). */
				far: Hex,
				/** Midground structures (parallax ≈ 0.4). */
				mid: Hex,
				/** Room interior back wall behind playable space. */
				backWall: Hex,
				/** Structural terrain body (in shade). */
				terrain: Hex,
				/** Lit faces just inside terrain edges. */
				rim: Hex,
				/** Lit upper surfaces (moss, frost, ash…). */
				surface: Hex,
				/** Underside / occlusion. */
				shadow: Hex,
				/** Emissive accent: seams, cores, restoration light. */
				accent: Hex,
				/** Ambient light tint used for fog and particles. */
				ambient: Hex
			})
			.strict(),
		/** Decoration on lit structural top faces: moss lips with blades, frost, dust or none. */
		surfaceStyle: z.enum(['moss', 'frost', 'dust', 'none']),
		/** 0..1 blend of non-structural material colours toward `ambient`. */
		materialTint: z.number().min(0).max(1),
		/** True until the biome passes the art quality gate (docs/design/art-bible.md). */
		provisional: z.boolean()
	})
	.strict();

export type BiomeDefinition = z.infer<typeof BiomeDefinitionSchema>;
export type BiomeDefinitionInput = z.input<typeof BiomeDefinitionSchema>;
