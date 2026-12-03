import { describe, expect, it } from 'vitest';
import { Action, frame, makeSim, placeInLab, run, settle, until } from './helpers';

const NONE = frame();

describe('ground movement', () => {
	it('settles onto the lab floor from the spawn point', () => {
		const sim = makeSim();
		settle(sim);
		expect(sim.player.grounded).toBe(true);
		// Floor surface is row 17 of the lab room.
		expect(sim.player.body.y + sim.player.body.h).toBe(17);
	});

	it('reaches max run speed in about 0.09 s and stops within ~0.27 WU', () => {
		const sim = makeSim();
		settle(sim);
		const t = until(sim, frame(Action.Left), () => sim.player.vx <= -7.5);
		expect(t).toBeGreaterThanOrEqual(10);
		expect(t).toBeLessThanOrEqual(12);
		const x0 = sim.player.body.x;
		const stopTicks = until(sim, NONE, () => sim.player.vx === 0);
		expect(stopTicks).toBeLessThanOrEqual(9);
		expect(Math.abs(sim.player.body.x - x0)).toBeCloseTo(0.27, 1);
	});
});

describe('jumping', () => {
	it('full jump reaches an apex of about 2.25 WU', () => {
		const sim = makeSim();
		settle(sim);
		const floorY = sim.player.body.y;
		let minY = floorY;
		sim.step(frame(Action.Jump));
		for (let i = 0; i < 120; i++) {
			sim.step(frame(Action.Jump));
			minY = Math.min(minY, sim.player.body.y);
		}
		expect(floorY - minY).toBeGreaterThan(2.15);
		expect(floorY - minY).toBeLessThan(2.3);
	});

	it('releasing jump early produces a lower hop', () => {
		const sim = makeSim();
		settle(sim);
		const floorY = sim.player.body.y;
		let minY = floorY;
		run(sim, frame(Action.Jump), 3);
		for (let i = 0; i < 120; i++) {
			sim.step(NONE);
			minY = Math.min(minY, sim.player.body.y);
		}
		const h = floorY - minY;
		expect(h).toBeGreaterThan(0.4);
		expect(h).toBeLessThan(1.0);
	});

	it('honours coyote time after walking off a ledge but not after it expires', () => {
		for (const [delay, expectJump] of [
			[8, true],
			[20, false]
		] as const) {
			const sim = makeSim();
			// Stand on the coyote pillar (cols 10..12, top row 13) and walk right off it.
			placeInLab(sim, 11, 13);
			until(sim, frame(Action.Right), () => !sim.player.grounded);
			run(sim, frame(Action.Right), delay);
			sim.step(frame(Action.Jump));
			expect(sim.player.vy < 0).toBe(expectJump);
		}
	});

	it('buffers a jump pressed shortly before landing', () => {
		const sim = makeSim();
		placeInLab(sim, 5, 10);
		until(sim, NONE, () => sim.player.body.y + sim.player.body.h > 16.4);
		sim.step(frame(Action.Jump));
		until(sim, frame(), () => sim.player.vy < 0, 20);
		expect(sim.player.vy).toBeLessThan(0);
	});

	it('cannot double jump without the ability, can with it', () => {
		for (const ability of [false, true]) {
			const sim = makeSim('lab-movement', ability ? ['double_jump'] : []);
			settle(sim);
			run(sim, frame(Action.Jump), 55);
			run(sim, NONE, 2);
			sim.step(frame(Action.Jump));
			expect(sim.player.vy < 0).toBe(ability);
		}
	});
});

describe('one-way platforms and slopes', () => {
	it('jumps up through a platform and lands on top of it', () => {
		const sim = makeSim();
		// Platform '===' at cols 16..18, row 15 (2-cell slab on top of the tile).
		placeInLab(sim, 17, 17);
		run(sim, frame(Action.Jump), 50);
		settle(sim);
		expect(sim.player.body.y + sim.player.body.h).toBe(15);
	});

	it('walks up a slope without stopping', () => {
		const sim = makeSim();
		// Slope '/' rises at cols 22-23 to the plateau (top row 15).
		placeInLab(sim, 19, 17);
		until(sim, frame(Action.Right), () => sim.player.body.x > -400 + 25.5, 240);
		expect(sim.player.grounded).toBe(true);
		expect(sim.player.body.y + sim.player.body.h).toBe(15);
	});
});

describe('dash', () => {
	it('travels about 3.2 WU on the ground', () => {
		const sim = makeSim('lab-movement', ['dash']);
		placeInLab(sim, 2, 17);
		const x0 = sim.player.body.x;
		sim.step(frame(Action.Dash));
		run(sim, NONE, 19);
		expect(sim.player.body.x - x0).toBeGreaterThan(3.0);
		expect(sim.player.body.x - x0).toBeLessThan(3.5);
	});

	it('allows one aerial dash until landing', () => {
		const sim = makeSim('lab-movement', ['dash']);
		settle(sim);
		run(sim, frame(Action.Jump), 10);
		sim.step(frame(Action.Jump, Action.Dash));
		expect(sim.player.dashTicks).toBeGreaterThan(0);
		run(sim, frame(Action.Jump), 25);
		sim.step(frame(Action.Dash));
		expect(sim.player.dashTicks).toBe(0);
	});

	it('ends against a wall without passing through it', () => {
		const sim = makeSim('lab-movement', ['dash']);
		placeInLab(sim, 7, 17);
		sim.step(frame(Action.Right, Action.Dash));
		run(sim, frame(Action.Right), 25);
		// Coyote pillar at col 10 (rows 13-16) blocks the dash.
		expect(sim.player.body.x + sim.player.body.w).toBeLessThanOrEqual(-400 + 10.001);
	});
});

describe('wall grip', () => {
	it('slides at the capped speed and wall-jumps away', () => {
		const sim = makeSim('lab-movement', ['wall_grip']);
		// Grip wall at col 50 (rows 6-16). Stand left of it and jump into it.
		placeInLab(sim, 47, 17);
		run(sim, frame(Action.Right, Action.Jump), 35);
		until(sim, frame(Action.Right), () => sim.player.wallSlide === 1, 120);
		run(sim, frame(Action.Right), 10);
		expect(sim.player.vy).toBeLessThanOrEqual(3.5);
		sim.step(frame(Action.Right, Action.Jump));
		expect(sim.player.vx).toBeLessThan(0);
		expect(sim.player.vy).toBeLessThan(0);
	});

	it('does not grip without the ability', () => {
		const sim = makeSim('lab-movement', []);
		placeInLab(sim, 47, 17);
		run(sim, frame(Action.Right, Action.Jump), 35);
		run(sim, frame(Action.Right), 20);
		expect(sim.player.wallSlide).toBe(0);
	});
});

describe('ice and water', () => {
	it('ice reduces braking', () => {
		const ground = makeSim();
		placeInLab(ground, 4, 17);
		ground.player.vx = ground.player.tuningValues.maxRunSpeed;
		const g0 = ground.player.body.x;
		until(ground, NONE, () => ground.player.vx === 0);
		const groundStop = ground.player.body.x - g0;

		const ice = makeSim();
		placeInLab(ice, 36, 17);
		ice.player.vx = ice.player.tuningValues.maxRunSpeed;
		const i0 = ice.player.body.x;
		until(ice, NONE, () => ice.player.vx === 0);
		expect(ice.player.body.x - i0).toBeGreaterThan(groundStop * 3);
	});

	it('detects swimming in the lab pool', () => {
		const sim = makeSim();
		placeInLab(sim, 58, 17);
		run(sim, NONE, 60);
		expect(sim.player.inWater).toBe(true);
	});
});
