import { z } from 'zod';
import { BiomeId } from './room-schema';

/** Movement upgrades (docs/design/movement.md) and material powers (docs/design/powers.md). */
export const MOVEMENT_ABILITIES = [
	'dash',
	'wall_grip',
	'double_jump',
	'glide',
	'grapple',
	'magnetic_pull',
	'gravity_shift'
] as const;
export const MATERIAL_POWERS = [
	'heat',
	'cold',
	'growth',
	'force',
	'charge',
	'magnetism',
	'corrosion',
	'gravity'
] as const;
export const Capability = z.enum([...MOVEMENT_ABILITIES, ...MATERIAL_POWERS]);
export type Capability = z.infer<typeof Capability>;

const ZoneId = BiomeId.exclude(['laboratory']);
export type ZoneId = z.infer<typeof ZoneId>;

/**
 * Macro world graph (docs/design/world.md). `requires` describes the INTENDED solution
 * for analysis; it is never a runtime lock (docs/design/world.md). Alternatives are
 * expressed as `requiresAny`: the edge is traversable when any one list is
 * fully satisfied.
 */
export const ZoneSchema = z
	.object({
		id: ZoneId,
		/** Relative macro position for the map/geography sketch (not metric). */
		macro: z.tuple([z.number(), z.number()]),
		/** Capabilities first obtainable in this zone. */
		grants: z.array(Capability),
		/** Boss / guardian concept names (provisional). */
		encounters: z.array(z.string()),
		/** Target room budget (docs/design/regions.md; not binding). */
		roomBudget: z.number().int().positive()
	})
	.strict();

export const ZoneEdgeSchema = z
	.object({
		id: z.string(),
		kind: z.enum(['spine', 'crosslink']),
		a: ZoneId,
		b: ZoneId,
		/** Which side can open it first: either side, or only from a/b. */
		opensFrom: z.enum(['either', 'a', 'b']),
		requiresAny: z.array(z.array(Capability)).min(1),
		mandatory: z.boolean(),
		/** Physical gate on first traversal. */
		gate: z.string(),
		/** Behaviour after opening. */
		returnBehavior: z.string(),
		/** How a non-adjacent link is physically explained (lift, tunnel, rail, shaft). */
		physical: z.string()
	})
	.strict();

export const WorldGraphSchema = z
	.object({
		start: ZoneId,
		ending: ZoneId,
		zones: z.array(ZoneSchema).length(12),
		edges: z.array(ZoneEdgeSchema)
	})
	.strict();

export type WorldGraph = z.infer<typeof WorldGraphSchema>;
export type WorldGraphInput = z.input<typeof WorldGraphSchema>;

export interface GraphAnalysis {
	/** Zones in the order they become reachable, with capabilities held at arrival. */
	order: { zone: ZoneId; held: Capability[] }[];
	unreachable: ZoneId[];
	missingCapabilities: Capability[];
	errors: string[];
}

/**
 * Breadth-first traversal over monotonic unlocks (docs/design/world.md): from the start
 * zone, repeatedly cross any edge whose requirements are held, collecting
 * each newly reached zone's grants, until a fixpoint.
 */
export function analyzeWorldGraph(g: WorldGraph): GraphAnalysis {
	const errors: string[] = [];
	const zoneIds = new Set(g.zones.map((z) => z.id));
	const edgeIds = new Set<string>();
	for (const e of g.edges) {
		if (edgeIds.has(e.id)) errors.push(`duplicate edge id ${e.id}`);
		edgeIds.add(e.id);
		if (!zoneIds.has(e.a) || !zoneIds.has(e.b)) errors.push(`edge ${e.id} references an unknown zone`);
		if (e.a === e.b) errors.push(`edge ${e.id} is a self-loop`);
	}
	const grantsOf = new Map(g.zones.map((z) => [z.id, z.grants] as const));
	const granted = new Map<Capability, ZoneId>();
	for (const z of g.zones) {
		for (const c of z.grants) {
			if (granted.has(c)) errors.push(`capability ${c} granted twice (${granted.get(c)} and ${z.id})`);
			granted.set(c, z.id);
		}
	}
	for (const c of Capability.options) if (!granted.has(c)) errors.push(`capability ${c} is never granted`);

	const held = new Set<Capability>();
	const reached = new Set<ZoneId>([g.start]);
	const order: GraphAnalysis['order'] = [{ zone: g.start, held: [] }];
	for (const c of grantsOf.get(g.start) ?? []) held.add(c);
	let progress = true;
	while (progress) {
		progress = false;
		for (const e of g.edges) {
			const ok = e.requiresAny.some((req) => req.every((c) => held.has(c)));
			if (!ok) continue;
			const pairs: [ZoneId, ZoneId][] = [];
			if (e.opensFrom !== 'b') pairs.push([e.a, e.b]);
			if (e.opensFrom !== 'a') pairs.push([e.b, e.a]);
			for (const [from, to] of pairs) {
				if (!reached.has(from) || reached.has(to)) continue;
				reached.add(to);
				order.push({ zone: to, held: [...held].sort() });
				for (const c of grantsOf.get(to) ?? []) held.add(c);
				progress = true;
			}
		}
	}

	// A mandatory edge must not require a capability obtained only beyond it.
	for (const e of g.edges) {
		if (!e.mandatory) continue;
		for (const req of e.requiresAny) {
			for (const c of req) {
				if (granted.get(c) === e.b && e.opensFrom !== 'b')
					errors.push(`mandatory edge ${e.id} requires ${c}, granted only on its far side`);
			}
		}
	}
	// Every non-start zone should have at least two meaningful connections (docs/design/world.md).
	for (const z of g.zones) {
		if (z.id === g.start) continue;
		const degree = g.edges.filter((e) => e.a === z.id || e.b === z.id).length;
		if (degree < 2) errors.push(`zone ${z.id} has only ${degree} connection(s)`);
	}

	return {
		order,
		unreachable: g.zones.map((z) => z.id).filter((id) => !reached.has(id)),
		missingCapabilities: Capability.options.filter((c) => !held.has(c)),
		errors
	};
}
