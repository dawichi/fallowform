/**
 * Seeded deterministic PRNG (sfc32). Gameplay randomness MUST come from a
 * `Prng` stream whose state is part of the simulation snapshot; never use
 * `Math.random` in simulation code (docs/design/movement.md).
 */
export interface PrngState {
	a: number;
	b: number;
	c: number;
	d: number;
}

export class Prng {
	private a: number;
	private b: number;
	private c: number;
	private d: number;

	constructor(seed: number) {
		// splitmix32-style seeding so nearby seeds diverge immediately.
		let s = seed >>> 0;
		const next = (): number => {
			s = (s + 0x9e3779b9) >>> 0;
			let z = s;
			z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
			z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
			return (z ^ (z >>> 16)) >>> 0;
		};
		this.a = next();
		this.b = next();
		this.c = next();
		this.d = next();
		for (let i = 0; i < 12; i++) this.nextU32();
	}

	static fromState(state: PrngState): Prng {
		const p = new Prng(0);
		p.a = state.a >>> 0;
		p.b = state.b >>> 0;
		p.c = state.c >>> 0;
		p.d = state.d >>> 0;
		return p;
	}

	state(): PrngState {
		return { a: this.a, b: this.b, c: this.c, d: this.d };
	}

	nextU32(): number {
		const t = (((this.a + this.b) >>> 0) + this.d) >>> 0;
		this.d = (this.d + 1) >>> 0;
		this.a = this.b ^ (this.b >>> 9);
		this.b = (this.c + (this.c << 3)) >>> 0;
		this.c = ((this.c << 21) | (this.c >>> 11)) >>> 0;
		this.c = (this.c + t) >>> 0;
		return t;
	}

	/** Uniform float in [0, 1). */
	nextFloat(): number {
		return this.nextU32() / 4294967296;
	}

	/** Uniform integer in [min, max] inclusive. */
	nextInt(min: number, max: number): number {
		return min + (this.nextU32() % (max - min + 1));
	}
}

/** Stateless integer hash for seeded decoration (cosmetic or gameplay-stable). */
export function hash2(x: number, y: number, seed = 0): number {
	let h = (Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1)) >>> 0;
	h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
	h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
	return (h ^ (h >>> 15)) >>> 0;
}

/** `hash2` mapped to [0, 1). */
export function hash2f(x: number, y: number, seed = 0): number {
	return hash2(x, y, seed) / 4294967296;
}
