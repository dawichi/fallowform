import { z } from 'zod';

export const BIOME_IDS = [
	'sanctuary',
	'foundry',
	'archives',
	'expanse',
	'mycelium',
	'aerium',
	'resonance',
	'glass',
	'iron',
	'mire',
	'inversion',
	'origin',
	'laboratory'
] as const;
export const BiomeId = z.enum(BIOME_IDS);
export type BiomeId = z.infer<typeof BiomeId>;

export const RoomPurpose = z.enum(['teach', 'combine', 'challenge', 'reveal', 'connect', 'rest', 'reward', 'lab']);

/**
 * Marker characters place entities in the layout; the cell itself is air.
 * Each marker char used in a layout must be declared here or be a built-in
 * (P = player start, K = checkpoint).
 */
export const MarkerSchema = z.discriminatedUnion('kind', [
	z.object({ kind: z.literal('spawn'), id: z.string() }).strict(),
	z.object({ kind: z.literal('checkpoint'), id: z.string() }).strict(),
	z.object({ kind: z.literal('pickup'), id: z.string(), grants: z.string() }).strict(),
	z.object({ kind: z.literal('hint'), id: z.string(), action: z.string() }).strict(),
	/** Decorative, non-colliding prop drawn by the presentation layer. */
	z
		.object({
			kind: z.literal('prop'),
			id: z.string(),
			prop: z.enum(['restoration_ring', 'great_ring', 'light_shaft', 'roots'])
		})
		.strict()
]);
export type Marker = z.infer<typeof MarkerSchema>;

export const RoomDefinitionSchema = z
	.object({
		id: z.string().regex(/^[a-z][a-z0-9_-]*$/),
		biomeId: BiomeId,
		name: z.string().min(1),
		/** Top-left corner in world units (integers). */
		position: z.tuple([z.number().int(), z.number().int()]),
		/** One string per row; one character per world unit. */
		layout: z.array(z.string()).min(4),
		/** Room-specific legend overrides: char → material id. */
		legend: z.record(z.string().length(1), z.string()).default({}),
		markers: z.record(z.string().length(1), MarkerSchema).default({}),
		purpose: RoomPurpose,
		tags: z.array(z.string()).default([]),
		audioProfileId: z.string().default('default'),
		/**
		 * Permanent breakables (docs/design/persistence.md): once the destructible structure covering
		 * `tile` is destroyed, a world event records it and every later build of
		 * the room removes it again. `tile` is in room tile coordinates.
		 */
		breakables: z
			.array(z.object({ id: z.string(), tile: z.tuple([z.number().int(), z.number().int()]) }).strict())
			.default([])
	})
	.strict()
	.superRefine((room, ctx) => {
		const width = room.layout[0]?.length ?? 0;
		room.layout.forEach((row, y) => {
			if (row.length !== width)
				ctx.addIssue({ code: 'custom', message: `${room.id}: row ${y} has width ${row.length}, expected ${width}` });
		});
	});

export type RoomDefinitionInput = z.input<typeof RoomDefinitionSchema>;
export type RoomDefinition = z.output<typeof RoomDefinitionSchema>;
