import { describe, expect, it } from 'vitest';
import { Action, frame, makeSim, run } from './helpers';

/** Weak-stone wall in the awakening corridor: col 32, rows 12-14 (see content/rooms/sanctuary.ts). */
describe('attack vs weak stone (docs/design/materials.md R20)', () => {
	it('first hit cracks, second hit breaks the free-standing wall', () => {
		const sim = makeSim('sanctuary-awakening');
		const table = sim.world.table;
		const weak = table.id('weak_stone');
		// Stand on the plateau (top row 15) facing the wall.
		sim.player.teleport(31 - sim.player.body.w - 0.05, 15 - sim.player.body.h);
		run(sim, frame(Action.Right), 2);
		run(sim, frame(), 30);
		const wallCell = (): number => sim.world.materialAt(32 * 8 + 2, 13 * 8 + 4);
		expect(wallCell()).toBe(weak);

		run(sim, frame(Action.Attack), 1);
		run(sim, frame(), 60);
		expect(wallCell()).toBe(weak);

		run(sim, frame(Action.Attack), 1);
		run(sim, frame(), 60);
		expect(wallCell()).toBe(0);
		// The whole wall shattered, including the rows the hitbox did not reach.
		expect(sim.world.materialAt(32 * 8 + 4, 12 * 8 + 1)).toBe(0);

		// The corridor is now passable.
		run(sim, frame(Action.Right), 120);
		expect(sim.player.body.x).toBeGreaterThan(34);
	});

	it('structural stone is never damaged by attacks', () => {
		const sim = makeSim('sanctuary-awakening');
		sim.player.teleport(2.05, 16 - sim.player.body.h);
		run(sim, frame(Action.Left), 10);
		for (let i = 0; i < 5; i++) {
			run(sim, frame(Action.Left, Action.Attack), 1);
			run(sim, frame(Action.Left), 40);
		}
		expect(sim.world.materialAt(1 * 8 + 4, 15 * 8 + 4)).toBe(sim.world.table.id('structural_stone'));
	});
});
