import { type ActionFrame, quantizeAxis } from './actions';

/**
 * A device adapter reports held actions and the actions pressed since the
 * last sample, so taps shorter than a frame are never lost (docs/design/interface.md).
 */
export interface InputSource {
	held(): number;
	/** Actions that went down since the previous call; clears the latch. */
	takePresses(): number;
	/** Optional aim in [-1, 1]; null when the device is not aiming. */
	aim?(): { x: number; y: number } | null;
	/** Drop all held state (blur, visibility, disconnect, orientation). */
	clear(): void;
	/** Last time (ms, performance clock) this device produced input. */
	lastActive: number;
}

export type DeviceKind = 'keyboard' | 'gamepad' | 'touch';

/**
 * Merges every source into one `ActionFrame` per simulation tick. Presses
 * that were released before a tick sampled them are latched into exactly
 * one tick so the simulation still sees the edge.
 */
export class InputSampler {
	private latched = 0;
	private suppressed = 0;

	constructor(private readonly sources: ReadonlyMap<DeviceKind, InputSource>) {}

	/** Call once per rendered frame before stepping. */
	poll(): void {
		for (const s of this.sources.values()) this.latched |= s.takePresses();
	}

	frameForTick(): ActionFrame {
		let buttons = this.latched;
		let aimX = 0;
		let aimY = 0;
		for (const s of this.sources.values()) {
			buttons |= s.held();
			const a = s.aim?.();
			if (a && aimX === 0 && aimY === 0) {
				aimX = quantizeAxis(a.x);
				aimY = quantizeAxis(a.y);
			}
		}
		this.latched = 0;
		// Actions blocked until released (e.g. the click that closed a menu).
		this.suppressed &= buttons;
		buttons &= ~this.suppressed;
		return { buttons, aimX, aimY };
	}

	/** Ignore currently held actions until each is released. */
	suppressHeld(): void {
		let held = 0;
		for (const s of this.sources.values()) held |= s.held();
		this.suppressed = held;
		this.latched = 0;
	}

	clear(): void {
		this.latched = 0;
		for (const s of this.sources.values()) s.clear();
	}

	get lastActiveDevice(): DeviceKind {
		let best: DeviceKind = 'keyboard';
		let t = -1;
		for (const [k, s] of this.sources) {
			if (s.lastActive > t) {
				t = s.lastActive;
				best = k;
			}
		}
		return best;
	}
}
