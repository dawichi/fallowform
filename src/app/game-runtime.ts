import { Application } from 'pixi.js';
import type { ContentRegistry } from '../content/registry';
import { FixedStepClock, TICK_RATE } from '../engine/core/fixed-step';
import { Action, type ActionFrame } from '../engine/input/actions';
import { GamepadSource } from '../engine/input/gamepad';
import { KeyboardSource } from '../engine/input/keyboard';
import { type DeviceKind, InputSampler, type InputSource } from '../engine/input/sources';
import { TouchSource } from '../engine/input/touch';
import type { MovementAbility, PlayerEvent } from '../game/player/player';
import { type RenderSettings, WorldRenderer } from '../game/presentation/world-renderer';
import { GameSimulation, type ResumeState, type SimulationEvent } from '../game/simulation';

export interface UiSnapshot {
	paused: boolean;
	pauseReason: string | null;
	device: DeviceKind;
	roomId: string;
	roomName: string;
	biomeName: string;
	abilities: MovementAbility[];
	integrity: number;
	maxIntegrity: number;
	restoring: boolean;
	/** Hints already demonstrated by the player (docs/design/interface.md). */
	demonstrated: string[];
	fps: number;
}

export interface RuntimeOptions {
	seed: number;
	startRoomId: string;
	resume?: ResumeState;
	settings: RenderSettings;
	/** Max device pixel ratio for the canvas (docs/design/interface.md). */
	maxDpr: number;
}

/**
 * Browser host for one game session (docs/architecture.md): platform input → action
 * sampling → fixed ticks → interpolated rendering → throttled UI snapshots.
 * Owns every listener, frame callback and GPU resource it creates.
 */
export class GameRuntime {
	readonly sim: GameSimulation;
	readonly touch = new TouchSource();
	private app: Application | null = null;
	private renderer: WorldRenderer | null = null;
	private readonly keyboard: KeyboardSource;
	private readonly gamepad = new GamepadSource();
	private readonly sampler: InputSampler;
	private readonly clock = new FixedStepClock({ tickRate: TICK_RATE });
	private raf = 0;
	private last = 0;
	private pauseReasons = new Set<string>();
	private listeners = new Set<() => void>();
	private snapshot: UiSnapshot;
	private prevX = 0;
	private prevY = 0;
	private frameEvents: PlayerEvent[] = [];
	private frameSimEvents: SimulationEvent[] = [];
	private demonstrated = new Set<string>();
	private fpsAcc = 0;
	private fpsFrames = 0;
	private fps = 0;
	private destroyed = false;
	private readonly onVisibility = (): void => {
		if (document.hidden) this.pause('hidden');
		else this.resume('hidden');
	};

	constructor(
		readonly content: ContentRegistry,
		readonly options: RuntimeOptions
	) {
		this.sim = new GameSimulation(content, {
			seed: options.seed,
			tickRate: TICK_RATE,
			startRoomId: options.startRoomId,
			...(options.resume ? { resume: options.resume } : {})
		});
		this.keyboard = new KeyboardSource(undefined, () => !this.isPaused);
		this.sampler = new InputSampler(
			new Map<DeviceKind, InputSource>([
				['keyboard', this.keyboard],
				['gamepad', this.gamepad],
				['touch', this.touch]
			])
		);
		// Touch-first devices start with touch hints before the first tap.
		if (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) this.touch.lastActive = 0;
		this.prevX = this.sim.player.body.x;
		this.prevY = this.sim.player.body.y;
		this.snapshot = this.buildSnapshot();
	}

	async mount(host: HTMLElement): Promise<void> {
		const app = new Application();
		await app.init({
			preference: 'webgl',
			resizeTo: host,
			antialias: true,
			autoDensity: true,
			resolution: Math.min(window.devicePixelRatio || 1, this.options.maxDpr),
			background: '#1b1d1c',
			powerPreference: 'high-performance'
		});
		if (this.destroyed) {
			app.destroy(true);
			return;
		}
		app.ticker.stop();
		this.app = app;
		app.canvas.setAttribute('aria-label', 'Fallowform game view');
		app.canvas.style.touchAction = 'none';
		host.appendChild(app.canvas);
		this.renderer = new WorldRenderer(app, this.sim, this.content, this.options.settings, () => ({
			device: this.sampler.lastActiveDevice,
			demonstrated: this.demonstrated
		}));
		document.addEventListener('visibilitychange', this.onVisibility);
		this.last = performance.now();
		this.raf = requestAnimationFrame(this.frame);
	}

	get isPaused(): boolean {
		return this.pauseReasons.size > 0;
	}

	pause(reason: string): void {
		this.pauseReasons.add(reason);
		this.sampler.clear();
		this.emit();
	}

	resume(reason: string): void {
		if (!this.pauseReasons.delete(reason)) return;
		if (!this.isPaused) {
			// Don't let the click/key that closed a menu leak into gameplay.
			this.sampler.suppressHeld();
			this.clock.reset();
		}
		this.emit();
	}

	private readonly simListeners = new Set<(events: readonly SimulationEvent[]) => void>();

	/** Observe authoritative simulation events (save triggers, audio, analytics-free diagnostics). */
	onSimEvents(listener: (events: readonly SimulationEvent[]) => void): () => void {
		this.simListeners.add(listener);
		return () => this.simListeners.delete(listener);
	}

	subscribe(listener: () => void): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	getSnapshot = (): UiSnapshot => this.snapshot;

	private emit(): void {
		this.snapshot = this.buildSnapshot();
		for (const l of this.listeners) l();
	}

	private buildSnapshot(): UiSnapshot {
		const room = this.sim.activeRoom;
		const biome = this.content.biomes.get(room.def.biomeId);
		return {
			paused: this.isPaused,
			pauseReason: [...this.pauseReasons][0] ?? null,
			device: this.sampler.lastActiveDevice,
			roomId: room.def.id,
			roomName: room.def.name,
			biomeName: biome?.name ?? '',
			abilities: [...this.sim.player.abilities],
			integrity: this.sim.player.integrity,
			maxIntegrity: this.sim.player.maxIntegrity,
			restoring: this.sim.restoring,
			demonstrated: [...this.demonstrated],
			fps: this.fps
		};
	}

	/** Steps the simulation by one tick with an explicit frame (debug/testing). */
	stepWith(frame: ActionFrame): void {
		this.prevX = this.sim.player.body.x;
		this.prevY = this.sim.player.body.y;
		this.sim.step(frame);
		this.collect();
	}

	private collect(): void {
		for (const e of this.sim.playerEvents) {
			this.frameEvents.push(e);
			this.noteDemonstration(e.kind);
		}
		let uiChanged = false;
		for (const e of this.sim.playerEvents) if (e.kind === 'hurt') uiChanged = true;
		if (this.sim.events.length > 0) for (const l of this.simListeners) l(this.sim.events);
		for (const e of this.sim.events) {
			this.frameSimEvents.push(e);
			if (e.kind === 'death' || e.kind === 'restored' || e.kind === 'checkpoint') uiChanged = true;
		}
		if (uiChanged || this.snapshot.integrity !== this.sim.player.integrity) this.emit();
	}

	private noteDemonstration(kind: string): void {
		const map: Record<string, string> = { jump: 'Jump', attack: 'Attack', dash: 'Dash', double_jump: 'Jump' };
		const a = map[kind];
		if (a && !this.demonstrated.has(a)) {
			this.demonstrated.add(a);
			this.emit();
		}
	}

	private readonly frame = (now: number): void => {
		if (this.destroyed) return;
		this.raf = requestAnimationFrame(this.frame);
		const dt = Math.min(0.25, (now - this.last) / 1000);
		this.last = now;
		this.gamepad.poll();
		this.sampler.poll();
		const prevDevice = this.snapshot.device;
		let alpha = 1;
		if (!this.isPaused) {
			const adv = this.clock.advance(dt);
			for (let i = 0; i < adv.ticks; i++) {
				const f = this.sampler.frameForTick();
				if (f.buttons & (Action.Left | Action.Right) && !this.demonstrated.has('Move')) {
					this.demonstrated.add('Move');
					this.emit();
				}
				if (f.buttons & Action.Pause) {
					this.pause('menu');
					break;
				}
				this.stepWith(f);
			}
			alpha = adv.alpha;
		}
		const b = this.sim.player.body;
		let x = this.prevX + (b.x - this.prevX) * alpha;
		let y = this.prevY + (b.y - this.prevY) * alpha;
		if (Math.abs(b.x - this.prevX) > 2 || Math.abs(b.y - this.prevY) > 2) {
			x = b.x;
			y = b.y;
		}
		this.renderer?.render(x, y, dt, this.frameEvents, this.frameSimEvents);
		this.frameEvents.length = 0;
		this.frameSimEvents.length = 0;
		this.app?.renderer.render(this.app.stage);

		this.fpsAcc += dt;
		this.fpsFrames++;
		if (this.fpsAcc >= 0.5) {
			this.fps = Math.round(this.fpsFrames / this.fpsAcc);
			this.fpsAcc = 0;
			this.fpsFrames = 0;
			this.emit();
		} else if (this.sampler.lastActiveDevice !== prevDevice || this.snapshot.roomId !== this.sim.activeRoomId) {
			this.emit();
		}
	};

	destroy(): void {
		this.destroyed = true;
		cancelAnimationFrame(this.raf);
		document.removeEventListener('visibilitychange', this.onVisibility);
		this.keyboard.destroy();
		this.gamepad.destroy();
		this.renderer?.destroy();
		this.renderer = null;
		this.app?.destroy(true, { children: true });
		this.app = null;
		this.listeners.clear();
	}
}
