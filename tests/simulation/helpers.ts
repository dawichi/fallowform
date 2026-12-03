import { loadContent } from '../../src/content/registry';
import { Action, type ActionFrame } from '../../src/engine/input/actions';
import type { MovementAbility } from '../../src/game/player/player';
import { GameSimulation } from '../../src/game/simulation';

export const TICK_RATE = 120;

export function makeSim(startRoomId = 'lab-movement', abilities: MovementAbility[] = [], seed = 1): GameSimulation {
	const sim = new GameSimulation(loadContent(), { seed, tickRate: TICK_RATE, startRoomId });
	for (const a of abilities) sim.player.abilities.add(a);
	return sim;
}

export function frame(...actions: number[]): ActionFrame {
	return { buttons: actions.reduce((m, a) => m | a, 0), aimX: 0, aimY: 0 };
}

export function run(sim: GameSimulation, f: ActionFrame, ticks: number): void {
	for (let i = 0; i < ticks; i++) sim.step(f);
}

/** Steps until the predicate holds; throws after `limit` ticks. */
export function until(sim: GameSimulation, f: ActionFrame, pred: () => boolean, limit = 1200): number {
	for (let i = 0; i < limit; i++) {
		if (pred()) return i;
		sim.step(f);
	}
	throw new Error('condition not reached');
}

export function settle(sim: GameSimulation): void {
	until(sim, frame(), () => sim.player.grounded && sim.player.vx === 0, 600);
}

/** Places the player with feet on the given world tile row (lab room local coords). */
export function placeInLab(sim: GameSimulation, tileX: number, floorRow: number): void {
	const room = sim.activeRoom;
	sim.player.teleport(room.x0 + tileX, room.y0 + floorRow - sim.player.body.h);
	run(sim, frame(), 2);
}

export { Action };
