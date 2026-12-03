import { z } from 'zod';

/**
 * Material definition contract (docs/design/materials.md). Definitions are immutable,
 * validated tables; numeric IDs are stable across save versions.
 * Temperatures use the abstract Celsius-like gameplay scale (water freezes
 * at 0, boils at 100). Values are TUNABLE starting points.
 */
export const MaterialPhase = z.enum(['empty', 'solid', 'granular', 'liquid', 'gas']);
export type MaterialPhase = z.infer<typeof MaterialPhase>;

export const MaterialDefinitionSchema = z
	.object({
		id: z.string().regex(/^[a-z][a-z0-9_]*$/),
		numericId: z.number().int().min(0).max(255),
		phase: MaterialPhase,
		/** Relative density for displacement ordering (air = 0). */
		density: z.number().min(0),
		/** Max integer mass units per cell (fixed-point quantity, docs/design/materials.md). */
		capacity: z.number().int().min(0).max(1024),
		/** 0 = flows freely, 1 = barely moves. */
		viscosity: z.number().min(0).max(1),
		heatCapacity: z.number().positive(),
		thermalConductivity: z.number().min(0).max(1),
		electricalConductivity: z.number().min(0).max(1),
		magneticSusceptibility: z.number().min(0).max(1),
		ignition: z.number().optional(),
		melting: z.number().optional(),
		boiling: z.number().optional(),
		freezing: z.number().optional(),
		integrity: z.number().int().min(0).max(65535),
		hardness: z.number().min(0).max(1),
		corrosionResistance: z.number().min(0).max(1),
		flammable: z.boolean(),
		destructible: z.boolean(),
		/** Immutable skeleton: cannot be destroyed, moved or converted. */
		structural: z.boolean(),
		/** Whether the Fragment can wall-grip this surface (docs/design/movement.md wall_grip). */
		grippable: z.boolean(),
		/** Surface friction multiplier for ground movement (ice < 1). */
		friction: z.number().min(0).max(1.5),
		/** Integrity points lost on contact (hazard materials such as lava and acid). */
		contactDamage: z.number().int().min(0).max(5),
		growth: z.object({ needsWater: z.boolean(), rate: z.number(), maxExtent: z.number().int() }).optional(),
		/** Base colour (sRGB hex) used by the material renderer, per art bible docs/design/art-bible.md. */
		color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
		renderStyleId: z.string(),
		audioProfileId: z.string()
	})
	.strict();

export type MaterialDefinition = z.infer<typeof MaterialDefinitionSchema>;

export const MaterialRegistrySchema = z.array(MaterialDefinitionSchema).superRefine((defs, ctx) => {
	const ids = new Set<string>();
	defs.forEach((d, index) => {
		if (d.numericId !== index) {
			ctx.addIssue({ code: 'custom', message: `Material ${d.id} has numericId ${d.numericId} but index ${index}` });
		}
		if (ids.has(d.id)) ctx.addIssue({ code: 'custom', message: `Duplicate material id ${d.id}` });
		ids.add(d.id);
	});
	if (defs[0]?.id !== 'air') ctx.addIssue({ code: 'custom', message: 'Material 0 must be air' });
});
