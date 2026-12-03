/**
 * Fixed-step scheduler. Converts variable real frame time into a whole number
 * of simulation ticks plus an interpolation alpha. Real time never enters the
 * simulation: it only decides how many fixed ticks to run (docs/design/movement.md).
 */
export const TICK_RATE = 120;
export const TICK_DT = 1 / TICK_RATE;
/** Material simulation runs every Nth gameplay tick (30 Hz at 120 Hz). */
export const MATERIAL_TICK_DIVISOR = 4;

export interface FixedStepOptions {
	tickRate?: number;
	/** Elapsed real time is clamped to this many seconds per frame. */
	maxFrameSeconds?: number;
	/** Hard cap on ticks executed in a single frame (catch-up limit). */
	maxTicksPerFrame?: number;
}

export interface FrameAdvance {
	ticks: number;
	/** 0..1 fraction of a tick for render interpolation. */
	alpha: number;
	/** True when time was dropped because the frame exceeded the catch-up cap. */
	dropped: boolean;
}

export class FixedStepClock {
	readonly tickDt: number;
	private readonly maxFrame: number;
	private readonly maxTicks: number;
	private accumulator = 0;

	constructor(options: FixedStepOptions = {}) {
		this.tickDt = 1 / (options.tickRate ?? TICK_RATE);
		this.maxFrame = options.maxFrameSeconds ?? 0.1;
		this.maxTicks = options.maxTicksPerFrame ?? 12;
	}

	advance(realSeconds: number): FrameAdvance {
		const elapsed = Math.min(Math.max(realSeconds, 0), this.maxFrame);
		this.accumulator += elapsed;
		let ticks = Math.floor(this.accumulator / this.tickDt + 1e-9);
		let dropped = false;
		if (ticks > this.maxTicks) {
			ticks = this.maxTicks;
			this.accumulator = 0;
			dropped = true;
		} else {
			this.accumulator -= ticks * this.tickDt;
			if (this.accumulator < 0) this.accumulator = 0;
		}
		return { ticks, alpha: Math.min(this.accumulator / this.tickDt, 1), dropped };
	}

	reset(): void {
		this.accumulator = 0;
	}
}
