import { Container, FillGradient, Graphics } from 'pixi.js';
import { hash2f } from '../../engine/core/prng';
import type { RoomInstance } from '../world/room-builder';
import { mix, shade } from './color';
import type { RoomPalette } from './room-view';
import { ART } from './room-view';

interface Shaft {
	g: Graphics;
	motes: Graphics;
	x: number;
	y: number;
	len: number;
	seed: number;
	slant: number;
}

interface Root {
	g: Graphics;
	phase: number;
}

/**
 * Decorative props placed by `prop` markers (non-colliding). `back` sits
 * behind terrain (docs/design/art-bible.md layer 2); `front` holds light that may wash over
 * terrain and characters (layer 5) and never carries gameplay information.
 */
export class PropsView {
	readonly back = new Container();
	readonly front = new Container();
	private readonly glows: Graphics[] = [];
	private readonly shafts: Shaft[] = [];
	private readonly roots: Root[] = [];
	private t = 0;

	constructor(
		room: RoomInstance,
		private readonly palette: RoomPalette
	) {
		this.back.label = `props:${room.def.id}`;
		this.front.label = `light:${room.def.id}`;
		for (const m of room.markers) {
			if (m.marker.kind !== 'prop') continue;
			const cx = (room.x0 + m.tx + 0.5) * ART;
			const cy = (room.y0 + m.ty + 0.5) * ART;
			const seed = m.tx * 31 + m.ty;
			switch (m.marker.prop) {
				case 'restoration_ring':
					this.ring(cx, cy, 2.4, true);
					break;
				case 'great_ring':
					this.ring(cx, cy, 3.6, false);
					break;
				case 'light_shaft':
					// Lean toward the room's centre so beams fall into open space.
					this.shaft(cx, (room.y0 + m.ty) * ART, seed, m.tx > room.widthTiles / 2 ? -1 : 1);
					break;
				case 'roots':
					this.root(cx, (room.y0 + m.ty) * ART, seed);
					break;
			}
		}
	}

	/**
	 * A split ring: two offset ceramic half-rings around a dormant seam. Kept
	 * darker and lower-contrast than playable terrain so it never reads as a
	 * platform (docs/design/art-bible.md). `intact` false draws a broken, distant landmark.
	 */
	private ring(cx: number, cy: number, radius: number, intact: boolean): void {
		const p = this.palette;
		const g = new Graphics();
		const R = radius * ART;
		const w = (intact ? 0.36 : 0.45) * ART;
		const fade = intact ? 0.42 : 0.68;
		const ceramic = mix(0xe8dcc0, p.backWall, fade);
		const edge = mix(ceramic, p.backWall, 0.5);
		const gap = intact ? 0.24 : 0.16;
		if (intact) g.circle(cx, cy, R * 0.9).fill({ color: mix(p.backWall, p.shadow, 0.4), alpha: 0.7 });
		const upperEnd = intact ? Math.PI * 2 - gap : Math.PI * 1.72;
		arc(g, cx, cy - 0.12 * ART, R, Math.PI + gap, upperEnd, edge, w + 5);
		arc(g, cx, cy - 0.12 * ART, R, Math.PI + gap, upperEnd, ceramic, w);
		arc(g, cx, cy + 0.12 * ART, R, gap, Math.PI - gap, edge, w + 5);
		arc(g, cx, cy + 0.12 * ART, R, gap, Math.PI - gap, ceramic, w);
		arc(g, cx, cy, R * 0.7, Math.PI * 1.1, Math.PI * (intact ? 1.9 : 1.5), p.accent, intact ? 3 : 5, 0.55);
		arc(g, cx, cy, R * 0.7, Math.PI * 0.1, Math.PI * 0.9, p.accent, intact ? 3 : 5, 0.55);
		if (!intact) {
			// Fallen segment resting below the break.
			const fx = cx + R * 0.95;
			const fy = cy + R * 0.55;
			g.poly([
				fx - 0.9 * ART,
				fy,
				fx + 0.6 * ART,
				fy - 0.5 * ART,
				fx + 0.9 * ART,
				fy + 0.1 * ART,
				fx - 0.5 * ART,
				fy + 0.5 * ART
			]).fill(ceramic);
		}
		this.back.addChild(g);
		const glow = new Graphics();
		for (let i = 6; i >= 1; i--)
			glow.circle(cx, cy, R * (0.3 + i * 0.12)).fill({ color: p.accent, alpha: intact ? 0.022 : 0.012 });
		glow.blendMode = 'add';
		this.glows.push(glow);
		this.back.addChild(glow);
	}

	/** Warm diagonal light falling from a ceiling crack, with drifting motes. */
	private shaft(x: number, y: number, seed: number, dir: 1 | -1): void {
		const g = new Graphics();
		const len = (9 + hash2f(seed, 1, 3) * 4) * ART;
		const slant = 0.32 * dir;
		const c = this.palette.ambient;
		const rgb = `${(c >> 16) & 255},${(c >> 8) & 255},${c & 255}`;
		// Fades out along its length so the beam dissolves instead of ending in a cut.
		const fade = new FillGradient({
			type: 'linear',
			start: { x: 0, y: 0 },
			end: { x: 0, y: 1 },
			colorStops: [
				{ offset: 0, color: `rgba(${rgb},0.11)` },
				{ offset: 0.55, color: `rgba(${rgb},0.06)` },
				{ offset: 1, color: `rgba(${rgb},0)` }
			],
			textureSpace: 'local'
		});
		for (let i = 0; i < 4; i++) {
			const top = (0.35 + i * 0.25) * ART;
			const bottom = (1.1 + i * 0.55) * ART;
			g.poly([x - top, y, x + top, y, x + len * slant + bottom, y + len, x + len * slant - bottom, y + len]).fill(fade);
		}
		g.blendMode = 'add';
		const motes = new Graphics();
		motes.blendMode = 'add';
		this.front.addChild(g, motes);
		this.shafts.push({ g, motes, x, y, len, seed, slant });
	}

	/** Hanging roots with tiny leaves; sway gently. */
	private root(x: number, y: number, seed: number): void {
		const g = new Graphics();
		g.position.set(x, y);
		const color = mix(this.palette.surface, this.palette.shadow, 0.45);
		for (let k = 0; k < 3; k++) {
			const len = (1.4 + hash2f(seed, k, 5) * 2.4) * ART;
			const ox = (k - 1) * 0.22 * ART;
			const bend = (hash2f(seed, k, 6) - 0.5) * 0.6 * ART;
			g.moveTo(ox, 0).bezierCurveTo(ox + bend, len * 0.35, ox - bend, len * 0.7, ox + bend * 0.5, len);
			g.stroke({ color, width: (0.05 + hash2f(seed, k, 7) * 0.04) * ART, cap: 'round' });
			for (let j = 1; j < 4; j++) {
				const ly = len * (j / 4);
				g.ellipse(ox + (j % 2 ? 0.08 : -0.08) * ART, ly, 0.08 * ART, 0.04 * ART).fill(shade(color, 0.12));
			}
		}
		this.back.addChild(g);
		this.roots.push({ g, phase: hash2f(seed, 9, 9) * 6.28 });
	}

	update(dt: number, reducedMotion: boolean): void {
		this.t += dt;
		const a = reducedMotion ? 0.8 : 0.7 + Math.sin(this.t * 1.3) * 0.25;
		for (const g of this.glows) g.alpha = a;
		for (const r of this.roots) r.g.rotation = reducedMotion ? 0 : Math.sin(this.t * 0.9 + r.phase) * 0.035;
		for (const s of this.shafts) {
			s.g.alpha = reducedMotion ? 1 : 0.85 + Math.sin(this.t * 0.5 + s.seed) * 0.15;
			const m = s.motes.clear();
			for (let i = 0; i < 14; i++) {
				const u = (hash2f(s.seed, i, 21) + (reducedMotion ? 0 : this.t * (0.015 + hash2f(s.seed, i, 22) * 0.02))) % 1;
				const along = u * s.len;
				const across = (hash2f(s.seed, i, 23) - 0.5) * (0.8 + u * 2) * ART;
				const sway = reducedMotion ? 0 : Math.sin(this.t * 0.8 + i) * 0.15 * ART;
				const fadeIn = Math.min(1, u * 5, (1 - u) * 5);
				m.circle(s.x + along * s.slant + across + sway, s.y + along, 0.04 * ART).fill({
					color: this.palette.ambient,
					alpha: 0.7 * fadeIn
				});
			}
		}
	}

	destroy(): void {
		this.back.destroy({ children: true });
		this.front.destroy({ children: true });
	}
}

/** Strokes an isolated arc (explicit moveTo: Pixi joins arcs to the previous point otherwise). */
function arc(
	g: Graphics,
	cx: number,
	cy: number,
	r: number,
	a0: number,
	a1: number,
	color: number,
	width: number,
	alpha = 1
): void {
	g.moveTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r);
	g.arc(cx, cy, r, a0, a1).stroke({ color, width, alpha, cap: 'round' });
}
