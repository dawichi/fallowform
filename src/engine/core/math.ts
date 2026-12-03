export function clamp(v: number, lo: number, hi: number): number {
	return Math.min(hi, Math.max(lo, v));
}

export function approach(value: number, target: number, maxDelta: number): number {
	if (value < target) return Math.min(value + maxDelta, target);
	return Math.max(value - maxDelta, target);
}

export function lerp(a: number, b: number, t: number): number {
	return a + (b - a) * t;
}

export function sign(v: number): -1 | 0 | 1 {
	return v > 0 ? 1 : v < 0 ? -1 : 0;
}

/** Seconds → whole gameplay ticks at the fixed rate (rounded). */
export function ticksFromSeconds(seconds: number, tickRate: number): number {
	return Math.round(seconds * tickRate);
}

export interface Rect {
	x: number;
	y: number;
	w: number;
	h: number;
}
