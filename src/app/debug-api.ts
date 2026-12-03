import { Action } from '../engine/input/actions';
import type { MovementAbility } from '../game/player/player';
import type { GameRuntime } from './game-runtime';

/**
 * Development-only automation surface (docs/TESTING.md). Installed only when
 * `import.meta.env.DEV` is true, so production bundles never expose it.
 */
export interface DebugApi {
	step(ticks: number, actions?: (keyof typeof Action)[]): void;
	hash(): string;
	teleport(x: number, y: number): void;
	grant(ability: MovementAbility): void;
	setIntegrity(value: number): void;
	/** Material id name at a world-unit point. */
	material(x: number, y: number): string;
	state(): { x: number; y: number; vx: number; vy: number; grounded: boolean; room: string; tick: number };
	pause(): void;
	resume(): void;
}

export function installDebugApi(runtime: GameRuntime): () => void {
	const api: DebugApi = {
		step(ticks, actions = []) {
			const buttons = actions.reduce((m, a) => m | Action[a], 0);
			for (let i = 0; i < ticks; i++) runtime.stepWith({ buttons, aimX: 0, aimY: 0 });
		},
		hash: () => runtime.sim.hash(),
		teleport(x, y) {
			runtime.sim.player.teleport(x, y);
		},
		grant(ability) {
			runtime.sim.player.abilities.add(ability);
		},
		material(x, y) {
			const w = runtime.sim.world;
			return w.table.name(w.materialAt(Math.floor(x * 8), Math.floor(y * 8)));
		},
		setIntegrity(value) {
			runtime.sim.player.integrity = Math.max(0, Math.min(runtime.sim.player.maxIntegrity, value));
		},
		state() {
			const p = runtime.sim.player;
			return {
				x: p.body.x,
				y: p.body.y,
				vx: p.vx,
				vy: p.vy,
				grounded: p.grounded,
				room: runtime.sim.activeRoomId,
				tick: runtime.sim.tick
			};
		},
		pause: () => runtime.pause('debug'),
		resume: () => runtime.resume('debug')
	};
	const w = window as unknown as { __fallowform?: DebugApi };
	w.__fallowform = api;
	return () => {
		if (w.__fallowform === api) delete w.__fallowform;
	};
}
