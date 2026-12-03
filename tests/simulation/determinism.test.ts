import { describe, expect, it } from 'vitest';
import { Prng } from '../../src/engine/core/prng';
import { Action, frame, makeSim, run } from './helpers';

function script(): { buttons: number; ticks: number }[] {
	const rng = new Prng(99);
	const out: { buttons: number; ticks: number }[] = [];
	const pool = [
		0,
		Action.Left,
		Action.Right,
		Action.Jump,
		Action.Right | Action.Jump,
		Action.Dash,
		Action.Left | Action.Dash
	];
	for (let i = 0; i < 80; i++)
		out.push({ buttons: pool[rng.nextInt(0, pool.length - 1)] ?? 0, ticks: rng.nextInt(1, 30) });
	return out;
}

describe('determinism', () => {
	it('identical inputs produce identical state hashes', () => {
		const hashes = [0, 1].map(() => {
			const sim = makeSim('lab-movement', ['dash', 'double_jump', 'wall_grip', 'glide']);
			for (const s of script()) run(sim, frame(s.buttons), s.ticks);
			return sim.hash();
		});
		expect(hashes[0]).toBe(hashes[1]);
	});

	it('PRNG streams are reproducible and serializable', () => {
		const a = new Prng(42);
		for (let i = 0; i < 10; i++) a.nextU32();
		const b = Prng.fromState(a.state());
		expect([a.nextU32(), a.nextU32()]).toEqual([b.nextU32(), b.nextU32()]);
	});
});
