/**
 * Measures the movement reach envelope headlessly in the movement lab
 * (docs/design/world.md: author geometry from measured envelopes). Prints WU values.
 */
import { loadContent } from '../src/content/registry';
import { RoomDefinitionSchema } from '../src/content/room-schema';
import { Action, type ActionFrame } from '../src/engine/input/actions';
import type { MovementAbility } from '../src/game/player/player';
import { GameSimulation } from '../src/game/simulation';

const f = (b: number): ActionFrame => ({ buttons: b, aimX: 0, aimY: 0 });
/** A synthetic 120 × 16 flat room: floor top at row 14, nothing in the way. */
const flat = RoomDefinitionSchema.parse({
	id: 'envelope-flat',
	biomeId: 'laboratory',
	name: 'Envelope',
	position: [0, 0],
	purpose: 'lab',
	tags: [],
	layout: [...Array.from({ length: 14 }, () => '.'.repeat(120)), '#'.repeat(120), '#'.repeat(120)]
});
const content = { ...loadContent(), rooms: [flat] };

function lab(abilities: MovementAbility[] = []): GameSimulation {
	const sim = new GameSimulation(content, { seed: 1, tickRate: 120, startRoomId: 'envelope-flat' });
	for (const a of abilities) sim.player.abilities.add(a);
	sim.player.teleport(4, 14 - sim.player.body.h);
	for (let i = 0; i < 4; i++) sim.step(f(0));
	return sim;
}

function jump(
	holdTicks: number,
	run: boolean,
	abilities: MovementAbility[] = [],
	second = -1
): { apex: number; distance: number; air: number } {
	const sim = lab(abilities);
	if (run) for (let i = 0; i < 60; i++) sim.step(f(Action.Right));
	const y0 = sim.player.body.y;
	const x0 = sim.player.body.x;
	let minY = y0;
	let t = 0;
	const dir = run ? Action.Right : 0;
	do {
		let b = dir;
		if (t < holdTicks) b |= Action.Jump;
		if (second >= 0 && t >= second && t < second + 40) b |= Action.Jump;
		if (second >= 0 && t === second - 1) b &= ~Action.Jump;
		sim.step(f(b));
		minY = Math.min(minY, sim.player.body.y);
		t++;
	} while ((!sim.player.grounded || t < 5) && t < 600 && sim.player.body.y <= y0 + 1e-6);
	return { apex: y0 - minY, distance: sim.player.body.x - x0, air: t / 120 };
}

const full = jump(60, true);
const hop = jump(1, true);
const still = jump(60, false);
const dbl = jump(20, true, ['double_jump'], 30);
const dashSim = lab(['dash']);
const dx0 = dashSim.player.body.x;
dashSim.step(f(Action.Right | Action.Dash));
for (let i = 0; i < 40; i++) dashSim.step(f(0));
const dashDist = dashSim.player.body.x - dx0;

console.log('Reach envelope (flat ground, WU):');
console.log(`  full jump apex          ${still.apex.toFixed(2)}`);
console.log(`  minimum hop apex        ${hop.apex.toFixed(2)}`);
console.log(
	`  running full jump       apex ${full.apex.toFixed(2)}, lands ${full.distance.toFixed(2)} ahead (take-off to landing), ${full.air.toFixed(2)} s airborne`
);
console.log(`  double jump (2nd at 0.25 s) apex ${dbl.apex.toFixed(2)}, lands ${dbl.distance.toFixed(2)} ahead`);
console.log(`  ground dash             ${dashDist.toFixed(2)} incl. exit slide`);
