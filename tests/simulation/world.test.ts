import { describe, expect, it } from 'vitest';
import { Action, frame, makeSim, run } from './helpers';

describe('room seams', () => {
	it('walks from the awakening chamber into the next room without a teleport', () => {
		const sim = makeSim('sanctuary-awakening', ['dash', 'double_jump']);
		expect(sim.activeRoomId).toBe('sanctuary-awakening');
		sim.player.teleport(47, 16 - sim.player.body.h);
		const entered: string[] = [];
		for (let i = 0; i < 240; i++) {
			sim.step(frame(Action.Right));
			for (const e of sim.events) if (e.kind === 'room_enter') entered.push(e.roomId);
		}
		expect(entered).toContain('sanctuary-garden');
		expect(sim.activeRoomId).toBe('sanctuary-garden');
	});

	it('spawns at the start marker on solid ground', () => {
		const sim = makeSim('sanctuary-awakening');
		run(sim, frame(), 60);
		expect(sim.player.grounded).toBe(true);
	});
});
