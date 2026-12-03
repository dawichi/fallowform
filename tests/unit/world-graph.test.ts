import { describe, expect, it } from 'vitest';
import { WORLD_GRAPH } from '../../content/world/world-graph';
import { analyzeWorldGraph, WorldGraphSchema } from '../../src/content/world-graph-schema';

describe('12-zone world graph (docs/design/world.md)', () => {
	const graph = WorldGraphSchema.parse(WORLD_GRAPH);
	const a = analyzeWorldGraph(graph);

	it('has no structural errors', () => {
		expect(a.errors).toEqual([]);
	});

	it('reaches every zone and every capability from a new game', () => {
		expect(a.unreachable).toEqual([]);
		expect(a.missingCapabilities).toEqual([]);
	});

	it('follows the intended spine order on the first route', () => {
		expect(a.order.map((o) => o.zone)).toEqual([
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
			'origin'
		]);
	});

	it('detects a mandatory edge that needs a far-side capability', () => {
		const broken = structuredClone(graph);
		const e = broken.edges.find((x) => x.id === 'sanctuary-foundry');
		if (!e) throw new Error('missing edge');
		e.requiresAny = [['dash']];
		const r = analyzeWorldGraph(broken);
		expect(r.errors.some((m) => m.includes('far side'))).toBe(true);
		expect(r.unreachable.length).toBeGreaterThan(0);
	});
});
