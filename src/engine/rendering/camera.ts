import { clamp } from '../core/math';

/**
 * Responsive presentation camera (docs/design/interface.md). Pure math: owns no gameplay
 * state and never feeds back into the simulation.
 */
export interface CameraBounds {
	x: number;
	y: number;
	w: number;
	h: number;
}

export interface CameraTuning {
	/** Visible world width target on landscape screens (WU). */
	landscapeWidth: number;
	/** Visible world width target on portrait screens (WU). */
	portraitWidth: number;
	/** Minimum visible height on landscape screens (WU). */
	landscapeMinHeight: number;
	/** Seconds of horizontal velocity used as look-ahead. */
	lookAheadSeconds: number;
	maxLookAhead: number;
	/** Extra downward look while falling fast (WU). */
	fallLook: number;
	/** Critically damped follow stiffness (1/s). */
	stiffness: number;
}

export const DEFAULT_CAMERA: CameraTuning = {
	landscapeWidth: 19,
	portraitWidth: 10.5,
	landscapeMinHeight: 10.5,
	lookAheadSeconds: 0.28,
	maxLookAhead: 2.6,
	fallLook: 2,
	stiffness: 7
};

/** CSS pixels per world unit for a viewport. */
export function pixelsPerUnit(viewW: number, viewH: number, t: CameraTuning = DEFAULT_CAMERA): number {
	if (viewW >= viewH) return Math.min(viewW / t.landscapeWidth, viewH / t.landscapeMinHeight);
	return viewW / t.portraitWidth;
}

export class Camera {
	x = 0;
	y = 0;
	private vx = 0;
	private vy = 0;
	private lookX = 0;
	ppu = 48;
	viewW = 1;
	viewH = 1;

	constructor(readonly tuning: CameraTuning = DEFAULT_CAMERA) {}

	resize(viewW: number, viewH: number): void {
		this.viewW = viewW;
		this.viewH = viewH;
		this.ppu = pixelsPerUnit(viewW, viewH, this.tuning);
	}

	/** Visible world size in WU. */
	get worldW(): number {
		return this.viewW / this.ppu;
	}
	get worldH(): number {
		return this.viewH / this.ppu;
	}

	snap(tx: number, ty: number, bounds: CameraBounds | null): void {
		const c = this.clampTo(tx, ty, bounds);
		this.x = c.x;
		this.y = c.y;
		this.vx = 0;
		this.vy = 0;
		this.lookX = 0;
	}

	/**
	 * Follows a subject centre with velocity look-ahead and critically damped
	 * smoothing, then clamps to the room bounds (rooms smaller than the view
	 * are centred).
	 */
	follow(sx: number, sy: number, svx: number, svy: number, bounds: CameraBounds | null, dt: number): void {
		const t = this.tuning;
		const wantLook = clamp(svx * t.lookAheadSeconds, -t.maxLookAhead, t.maxLookAhead);
		this.lookX += (wantLook - this.lookX) * (1 - Math.exp(-3 * dt));
		const fall = svy > 12 ? t.fallLook * Math.min(1, (svy - 12) / 8) : 0;
		const target = this.clampTo(sx + this.lookX, sy - 0.6 + fall, bounds);
		const k = t.stiffness;
		// Critically damped spring integrated with a stable semi-implicit step.
		const ax = k * k * (target.x - this.x) - 2 * k * this.vx;
		const ay = k * k * (target.y - this.y) - 2 * k * this.vy;
		this.vx += ax * dt;
		this.vy += ay * dt;
		this.x += this.vx * dt;
		this.y += this.vy * dt;
		const c = this.clampTo(this.x, this.y, bounds);
		if (c.x !== this.x) this.vx = 0;
		if (c.y !== this.y) this.vy = 0;
		this.x = c.x;
		this.y = c.y;
	}

	clampTo(x: number, y: number, b: CameraBounds | null): { x: number; y: number } {
		if (!b) return { x, y };
		const hw = this.worldW / 2;
		const hh = this.worldH / 2;
		const cx = b.w <= hw * 2 ? b.x + b.w / 2 : clamp(x, b.x + hw, b.x + b.w - hw);
		const cy = b.h <= hh * 2 ? b.y + b.h / 2 : clamp(y, b.y + hh, b.y + b.h - hh);
		return { x: cx, y: cy };
	}
}
