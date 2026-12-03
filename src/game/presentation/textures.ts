import { Texture } from 'pixi.js';
import { hash2f } from '../../engine/core/prng';

/**
 * Procedural gouache-like textures (docs/design/art-bible.md "matte, tactile grain").
 * Generated once at startup from fixed seeds so every run looks identical.
 */
export interface PaintTextures {
	/** Near-white tileable blotch + grain; multiplied by fill colours. */
	paint: Texture;
	/** Tileable fine grain for the screen overlay (mid-grey centred). */
	grain: Texture;
}

function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
	const c = document.createElement('canvas');
	c.width = size;
	c.height = size;
	const ctx = c.getContext('2d');
	if (!ctx) throw new Error('2D canvas unavailable');
	return [c, ctx];
}

function makePaint(size: number): HTMLCanvasElement {
	const [c, ctx] = canvas(size);
	ctx.fillStyle = 'rgb(232,232,232)';
	ctx.fillRect(0, 0, size, size);
	// Soft blotches, drawn with wraparound so the tile repeats seamlessly.
	for (let i = 0; i < 70; i++) {
		const x = hash2f(i, 1, 7) * size;
		const y = hash2f(i, 2, 7) * size;
		const r = size * (0.05 + hash2f(i, 3, 7) * 0.16);
		const light = hash2f(i, 4, 7) > 0.5;
		const a = 0.05 + hash2f(i, 5, 7) * 0.08;
		for (const ox of [-size, 0, size]) {
			for (const oy of [-size, 0, size]) {
				const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
				const col = light ? '255,255,255' : '150,150,150';
				g.addColorStop(0, `rgba(${col},${a})`);
				g.addColorStop(1, `rgba(${col},0)`);
				ctx.fillStyle = g;
				ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
			}
		}
	}
	// Directional brush strokes: faint horizontal streaks.
	for (let i = 0; i < 140; i++) {
		const x = hash2f(i, 11, 9) * size;
		const y = hash2f(i, 12, 9) * size;
		const len = size * (0.04 + hash2f(i, 13, 9) * 0.12);
		const light = hash2f(i, 14, 9) > 0.45;
		ctx.strokeStyle = light ? 'rgba(255,255,255,0.10)' : 'rgba(120,120,120,0.07)';
		ctx.lineWidth = 1 + hash2f(i, 15, 9) * 2.5;
		ctx.lineCap = 'round';
		for (const ox of [-size, 0, size]) {
			ctx.beginPath();
			ctx.moveTo(x + ox, y);
			ctx.lineTo(x + ox + len, y + (hash2f(i, 16, 9) - 0.5) * 6);
			ctx.stroke();
		}
	}
	grain(ctx, size, 10, 3);
	return c;
}

function grain(ctx: CanvasRenderingContext2D, size: number, amp: number, seed: number): void {
	const img = ctx.getImageData(0, 0, size, size);
	const d = img.data;
	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			const i = (y * size + x) * 4;
			const n = (hash2f(x, y, seed) - 0.5) * 2 * amp;
			d[i] = Math.max(0, Math.min(255, (d[i] ?? 0) + n));
			d[i + 1] = Math.max(0, Math.min(255, (d[i + 1] ?? 0) + n));
			d[i + 2] = Math.max(0, Math.min(255, (d[i + 2] ?? 0) + n));
		}
	}
	ctx.putImageData(img, 0, 0);
}

function makeGrain(size: number): HTMLCanvasElement {
	const [c, ctx] = canvas(size);
	ctx.fillStyle = 'rgb(128,128,128)';
	ctx.fillRect(0, 0, size, size);
	grain(ctx, size, 40, 17);
	return c;
}

export function createPaintTextures(): PaintTextures {
	const paint = Texture.from(makePaint(256));
	paint.source.addressMode = 'repeat';
	paint.source.scaleMode = 'linear';
	const g = Texture.from(makeGrain(128));
	g.source.addressMode = 'repeat';
	return { paint, grain: g };
}
