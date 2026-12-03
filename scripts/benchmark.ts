/**
 * Reproducible headless benchmark (docs/budgets.md): fixed seed, fixed scripted
 * input, reports simulation tick cost and contour extraction cost. Numbers
 * describe this machine only; never cite them as device performance.
 */
import { loadContent } from '../src/content/registry';
import { Action } from '../src/engine/input/actions';
import { traceLoops } from '../src/engine/rendering/contours';
import { GameSimulation } from '../src/game/simulation';

const content = loadContent();
const sim = new GameSimulation(content, { seed: 7, tickRate: 120, startRoomId: 'sanctuary-awakening' });
const pattern = [Action.Right, Action.Right | Action.Jump, Action.Right, Action.Left, Action.Right | Action.Attack, 0];
const ticks = 120 * 60;
const samples: number[] = [];
for (let i = 0; i < ticks; i++) {
	const t0 = performance.now();
	sim.step({ buttons: pattern[Math.floor(i / 37) % pattern.length] ?? 0, aimX: 0, aimY: 0 });
	samples.push(performance.now() - t0);
}
samples.sort((a, b) => a - b);
const pct = (p: number): string => (samples[Math.floor((samples.length - 1) * p)] ?? 0).toFixed(4);

const room = sim.activeRoom;
const t1 = performance.now();
const reps = 20;
for (let i = 0; i < reps; i++) {
	const m = content.materials.id('structural_stone');
	traceLoops(room.cx0, room.cy0, room.widthTiles * 8, room.heightTiles * 8, (x, y) => sim.world.materialAt(x, y) === m);
}
const contourMs = (performance.now() - t1) / reps;

console.log(`benchmark (${process.platform}/${process.arch}, Bun ${Bun.version})`);
console.log(
	`  simulation: ${ticks} ticks, per-tick ms p50=${pct(0.5)} p95=${pct(0.95)} p99=${pct(0.99)} max=${pct(1)}`
);
console.log(`  contours: ${room.def.id} structural stone, ${contourMs.toFixed(2)} ms per full trace`);
console.log(`  final hash ${sim.hash()}`);
