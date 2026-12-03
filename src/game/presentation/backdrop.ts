import { Container, FillGradient, Graphics, Matrix } from 'pixi.js';
import type { BiomeDefinition } from '../../content/biome-schema';
import { hash2f } from '../../engine/core/prng';
import { hex, mix, shade } from './color';
import { ART } from './room-view';
import type { PaintTextures } from './textures';

/**
 * Sky and parallax layers (docs/design/art-bible.md layers 1–2). Layer content is generated
 * deterministically per biome in "layer space" and positioned each frame from
 * the camera with its parallax factor. Purely decorative: no collision.
 */
interface Layer {
	g: Graphics;
	factor: number;
}

const SPAN_MIN = -260;
const SPAN_MAX = 160;

export class Backdrop {
	readonly root = new Container();
	private readonly sky = new Graphics();
	private readonly layers: Layer[] = [];
	private biomeId = '';

	constructor(private readonly textures: PaintTextures) {
		this.root.label = 'backdrop';
		this.root.addChild(this.sky);
	}

	setBiome(b: BiomeDefinition): void {
		if (b.id === this.biomeId) return;
		this.biomeId = b.id;
		for (const l of this.layers) l.g.destroy();
		this.layers.length = 0;
		const p = b.palette;
		const skyTop = hex(p.skyTop);
		const skyBottom = hex(p.skyBottom);
		const far = hex(p.far);
		const mid = hex(p.mid);
		const accent = hex(p.accent);
		this.skyColors = [skyTop, skyBottom];
		this.layers.push({ g: this.farLayer(b.id, mix(far, skyBottom, 0.35), accent), factor: 0.08 });
		this.layers.push({ g: this.ringLayer(b.id, mix(far, mid, 0.5), 0.22), factor: 0.22 });
		this.layers.push({ g: this.midLayer(b.id, mix(mid, hex(p.backWall), 0.3)), factor: 0.45 });
		for (const l of this.layers) this.root.addChild(l.g);
	}

	private skyColors: [number, number] = [0, 0];
	private skySize = '';

	/** Positions layers for a camera centre (WU) and pixels-per-unit. */
	update(camX: number, camY: number, ppu: number, viewW: number, viewH: number): void {
		const key = `${viewW}x${viewH}:${this.skyColors[0]}`;
		if (key !== this.skySize) {
			this.skySize = key;
			const grad = new FillGradient({
				type: 'linear',
				start: { x: 0, y: 0 },
				end: { x: 0, y: 1 },
				colorStops: [
					{ offset: 0, color: this.skyColors[0] },
					{ offset: 1, color: this.skyColors[1] }
				],
				textureSpace: 'local'
			});
			this.sky.clear().rect(0, 0, viewW, viewH).fill(grad);
		}
		const s = ppu / ART;
		for (const l of this.layers) {
			// Depth layers are drawn slightly smaller to read as distant.
			const ls = s * (0.55 + l.factor * 0.9);
			l.g.scale.set(ls);
			l.g.position.set(
				viewW / 2 - camX * ART * l.factor * ls,
				viewH / 2 - (camY - 11) * ART * l.factor * ls - 11 * ART * ls
			);
		}
	}

	private farLayer(seed: string, color: number, accent: number): Graphics {
		const g = new Graphics();
		const sd = seedOf(seed);
		// Rolling distant hills.
		const pts: number[] = [SPAN_MIN * ART, 40 * ART];
		for (let x = SPAN_MIN; x <= SPAN_MAX; x += 4) {
			const y = 12 + Math.sin(x * 0.05 + sd) * 2.2 + Math.sin(x * 0.13 + sd * 2) * 1.1 + hash2f(x, 1, sd) * 0.6;
			pts.push(x * ART, y * ART);
		}
		pts.push(SPAN_MAX * ART, 40 * ART);
		g.poly(pts).fill({ color, texture: this.textures.paint, textureSpace: 'global', matrix: new Matrix().scale(3, 3) });
		// Distant towers with luminous seams.
		for (let i = 0; i < 18; i++) {
			const x = SPAN_MIN + hash2f(i, 3, sd) * (SPAN_MAX - SPAN_MIN);
			const w = 1.2 + hash2f(i, 4, sd) * 1.6;
			const h = 4 + hash2f(i, 5, sd) * 6;
			const base = 12.5 + Math.sin(x * 0.05 + sd) * 2.2;
			const c = 0.35 * w;
			g.poly(
				[x, base, x, base - h + c, x + c, base - h, x + w - c, base - h, x + w, base - h + c, x + w, base].map(
					(v) => v * ART
				)
			).fill(shade(color, -0.06));
			g.rect((x + w / 2 - 0.06) * ART, (base - h + 0.8) * ART, 0.12 * ART, h * 0.4 * ART).fill({
				color: accent,
				alpha: 0.35
			});
		}
		return g;
	}

	/** Broken split rings: the recurring civilisation motif (docs/design/art-bible.md). */
	private ringLayer(seed: string, color: number, alpha: number): Graphics {
		const g = new Graphics();
		const sd = seedOf(seed) + 5;
		for (let i = 0; i < 9; i++) {
			const x = SPAN_MIN + 10 + i * 46 + hash2f(i, 1, sd) * 20;
			const y = 9 + hash2f(i, 2, sd) * 4;
			const r = 3.5 + hash2f(i, 3, sd) * 3;
			const gap = 0.25 + hash2f(i, 4, sd) * 0.2;
			const drop = 0.4 + hash2f(i, 6, sd) * 0.8;
			const width = r * 0.22;
			g.arc(x * ART, y * ART, r * ART, -Math.PI / 2 + gap, Math.PI / 2 - gap).stroke({
				color,
				width: width * ART,
				alpha
			});
			g.arc((x - 0.3) * ART, (y + drop) * ART, r * ART, Math.PI / 2 + gap, (Math.PI * 3) / 2 - gap).stroke({
				color,
				width: width * ART,
				alpha
			});
		}
		return g;
	}

	private midLayer(seed: string, color: number): Graphics {
		const g = new Graphics();
		const sd = seedOf(seed) + 11;
		for (let i = 0; i < 40; i++) {
			const x = SPAN_MIN + hash2f(i, 1, sd) * (SPAN_MAX - SPAN_MIN);
			const w = 1 + hash2f(i, 2, sd) * 1.4;
			const h = 6 + hash2f(i, 3, sd) * 9;
			const top = 22 - h;
			const c = w * 0.3;
			// Chamfered column, sometimes broken at the top.
			const broken = hash2f(i, 4, sd) > 0.5;
			const pts = broken
				? [x, 26, x, top + 0.8, x + w * 0.4, top, x + w * 0.55, top + 0.6, x + w, top + 0.2, x + w, 26]
				: [x, 26, x, top + c, x + c, top, x + w - c, top, x + w, top + c, x + w, 26];
			g.poly(pts.map((v) => v * ART)).fill({ color, alpha: 0.75 });
			// Capital plate.
			if (!broken)
				g.rect((x - 0.25) * ART, (top + 0.5) * ART, (w + 0.5) * ART, 0.35 * ART).fill({
					color: shade(color, 0.08),
					alpha: 0.75
				});
		}
		return g;
	}
}

function seedOf(s: string): number {
	let h = 0;
	for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997;
	return h;
}
