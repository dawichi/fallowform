import { Graphics } from 'pixi.js';
import { ART } from './room-view';

/**
 * Small pooled particle system for presentation-only effects (dust, debris,
 * sparks). Cosmetic; uses its own non-authoritative randomness.
 */
interface Particle {
	x: number;
	y: number;
	vx: number;
	vy: number;
	life: number;
	max: number;
	size: number;
	color: number;
	gravity: number;
	shape: 0 | 1;
	rot: number;
	spin: number;
}

const MAX = 600;

export class Particles {
	readonly g = new Graphics();
	private readonly items: Particle[] = [];
	private seed = 1;
	density = 1;

	private rand(): number {
		// xorshift: cosmetic only, never reaches simulation state.
		let x = this.seed;
		x ^= x << 13;
		x ^= x >>> 17;
		x ^= x << 5;
		this.seed = x >>> 0;
		return this.seed / 4294967296;
	}

	burst(
		x: number,
		y: number,
		count: number,
		opts: {
			color: number;
			speed: number;
			up?: number;
			life?: number;
			size?: number;
			gravity?: number;
			shard?: boolean;
			spread?: number;
		}
	): void {
		const n = Math.round(count * this.density);
		for (let i = 0; i < n; i++) {
			if (this.items.length >= MAX) this.items.shift();
			const a = (this.rand() - 0.5) * (opts.spread ?? Math.PI * 2) - Math.PI / 2;
			const s = opts.speed * (0.35 + this.rand() * 0.65);
			const life = (opts.life ?? 0.5) * (0.6 + this.rand() * 0.6);
			this.items.push({
				x: x + (this.rand() - 0.5) * 0.2,
				y: y + (this.rand() - 0.5) * 0.2,
				vx: Math.cos(a) * s,
				vy: Math.sin(a) * s - (opts.up ?? 0),
				life,
				max: life,
				size: (opts.size ?? 0.06) * (0.6 + this.rand() * 0.8),
				color: opts.color,
				gravity: opts.gravity ?? 12,
				shape: opts.shard ? 1 : 0,
				rot: this.rand() * 6.28,
				spin: (this.rand() - 0.5) * 12
			});
		}
	}

	update(dt: number): void {
		const g = this.g;
		g.clear();
		let w = 0;
		for (const p of this.items) {
			p.life -= dt;
			if (p.life <= 0) continue;
			p.vy += p.gravity * dt;
			p.vx *= 1 - Math.min(1, dt * 2.5);
			p.x += p.vx * dt;
			p.y += p.vy * dt;
			p.rot += p.spin * dt;
			this.items[w++] = p;
			const a = Math.min(1, (p.life / p.max) * 1.6);
			const s = p.size * ART;
			if (p.shape === 1) {
				const c = Math.cos(p.rot) * s;
				const sn = Math.sin(p.rot) * s;
				g.poly([
					p.x * ART + c,
					p.y * ART + sn,
					p.x * ART - sn * 0.8,
					p.y * ART + c * 0.8,
					p.x * ART - c,
					p.y * ART - sn
				]).fill({
					color: p.color,
					alpha: a
				});
			} else {
				g.circle(p.x * ART, p.y * ART, s).fill({ color: p.color, alpha: a * 0.8 });
			}
		}
		this.items.length = w;
	}

	clear(): void {
		this.items.length = 0;
		this.g.clear();
	}
}
