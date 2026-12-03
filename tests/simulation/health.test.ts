import { describe, expect, it } from 'vitest';
import { RESTORE_SECONDS } from '../../src/game/simulation';
import { Action, frame, makeSim, run, TICK_RATE, until } from './helpers';

/** Garden spikes at tiles (4..5, 15), world x 56..58, standing on the floor at row 16. */
const SPIKE_X = 56;

describe('hazards, death and restoration (docs/design/combat.md, docs/design/combat.md)', () => {
	it('spikes cost one integrity point, knock the Fragment back and grant invulnerability', () => {
		const sim = makeSim('sanctuary-awakening');
		sim.player.teleport(SPIKE_X - 2, 16 - sim.player.body.h);
		run(sim, frame(), 5);
		let hurtTick = -1;
		for (let i = 0; i < 120 && hurtTick < 0; i++) {
			sim.step(frame(Action.Right));
			if (sim.playerEvents.some((e) => e.kind === 'hurt')) hurtTick = sim.tick;
		}
		expect(hurtTick).toBeGreaterThan(0);
		expect(sim.player.integrity).toBe(4);
		expect(sim.player.vy).toBeLessThan(0);
		expect(sim.player.isInvulnerable).toBe(true);
		// Repeated contact during invulnerability does not stack damage.
		run(sim, frame(Action.Right), 20);
		expect(sim.player.integrity).toBe(4);
	});

	it('spike tiles cannot be wall-gripped', () => {
		const sim = makeSim('sanctuary-awakening');
		expect(sim.world.grippable(SPIKE_X * 8 + 2, 15 * 8 + 6)).toBe(false);
	});

	it('losing all integrity restores the Fragment at the last checkpoint at full integrity', () => {
		const sim = makeSim('sanctuary-awakening');
		sim.player.integrity = 1;
		sim.player.teleport(SPIKE_X + 0.2, 15 - sim.player.body.h);
		const events: string[] = [];
		for (let i = 0; i < Math.round(RESTORE_SECONDS * TICK_RATE) + 20; i++) {
			sim.step(frame(Action.Right));
			for (const e of sim.events) events.push(e.kind);
		}
		expect(events).toContain('death');
		expect(events).toContain('restored');
		expect(sim.activeRoomId).toBe('sanctuary-awakening');
		expect(sim.player.integrity).toBe(sim.player.maxIntegrity);
		// Respawned at the restoration chamber marker K (tile 5, 15).
		expect(Math.abs(sim.player.body.x + sim.player.body.w / 2 - 5.5)).toBeLessThan(1.5);
	});

	it('input is ignored while reassembling', () => {
		const sim = makeSim('sanctuary-awakening');
		sim.player.integrity = 1;
		sim.player.teleport(SPIKE_X + 0.2, 15 - sim.player.body.h);
		until(sim, frame(), () => sim.restoring, 120);
		const x = sim.player.body.x;
		run(sim, frame(Action.Right, Action.Jump), 30);
		expect(sim.player.body.x).toBe(x);
	});

	it('touching a restoration chamber heals', () => {
		const sim = makeSim('sanctuary-awakening');
		sim.player.integrity = 2;
		run(sim, frame(), 3);
		expect(sim.player.integrity).toBe(sim.player.maxIntegrity);
	});

	it('lava contact damages (material contactDamage)', () => {
		const sim = makeSim('lab-materials');
		// Lava basin interior: lab-materials tiles (14..16, 3), room at x -300.
		sim.player.teleport(-300 + 14.2, 3.2);
		run(sim, frame(), 2);
		expect(sim.player.integrity).toBeLessThan(sim.player.maxIntegrity);
	});
});
