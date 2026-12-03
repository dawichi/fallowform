import { describe, expect, it } from 'vitest';
import { nestLoops, signedArea, traceLoops } from '../../src/engine/rendering/contours';

function field(rows: string[]): (x: number, y: number) => boolean {
	return (x, y) => rows[y]?.[x] === '#';
}

describe('traceLoops', () => {
	it('traces a block with half-cell corner chamfers along cell boundaries', () => {
		const f = field(['....', '.##.', '.##.', '....']);
		const loops = traceLoops(0, 0, 4, 4, f);
		expect(loops).toHaveLength(1);
		// 2×2 block = area 4 minus four half-cell corner triangles (0.125 each).
		expect(Math.abs(signedArea(loops[0] ?? []))).toBeCloseTo(3.5);
	});

	it('turns a staircase into a straight diagonal', () => {
		const f = field(['#...', '##..', '###.', '####']);
		const loops = traceLoops(0, 0, 4, 4, f);
		expect(loops).toHaveLength(1);
		// Apron samples outside the rectangle are empty, so this is one closed triangle-ish shape.
		expect((loops[0] ?? []).length / 2).toBeLessThanOrEqual(6);
	});

	it('nests holes inside their outer shape', () => {
		const f = field(['#####', '#...#', '#...#', '#####']);
		const shapes = nestLoops(traceLoops(0, 0, 5, 4, f));
		expect(shapes).toHaveLength(1);
		expect(shapes[0]?.holes).toHaveLength(1);
	});

	it('keeps diagonal-only neighbours separate', () => {
		const f = field(['#.', '.#']);
		expect(traceLoops(0, 0, 2, 2, f)).toHaveLength(2);
	});
});
