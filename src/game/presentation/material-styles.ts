import type { Graphics } from 'pixi.js';
import { hash2f } from '../../engine/core/prng';
import { mix, shade } from './color';

/**
 * Per-material visual grammar (docs/design/art-bible.md). Tile detail is drawn into the
 * room's masked detail layer, so it never leaves the collision silhouette.
 * Surface detail is drawn unmasked on upward faces and may protrude slightly
 * (leaves, caps), but never more than ~0.2 WU, so nothing reads as an
 * extra platform.
 *
 * Coordinates are art units; (x, y) is the tile's top-left; `s` is the tile size.
 */
export interface StyleContext {
	g: Graphics;
	x: number;
	y: number;
	s: number;
	tx: number;
	ty: number;
	color: number;
	shadow: number;
	accent: number;
}

type TileDrawer = (c: StyleContext) => void;

const h = (c: StyleContext, k: number): number => hash2f(c.tx * 7 + k, c.ty * 13 - k, 101);

const vegetation: TileDrawer = (c) => {
	// Overlapping leaf clusters in two values.
	for (let i = 0; i < 4; i++) {
		const lx = c.x + (0.1 + h(c, i) * 0.8) * c.s;
		const ly = c.y + (0.1 + h(c, i + 9) * 0.8) * c.s;
		const r = (0.16 + h(c, i + 3) * 0.14) * c.s;
		const tone = h(c, i + 5) > 0.5 ? shade(c.color, 0.14) : mix(c.color, c.shadow, 0.3);
		c.g.ellipse(lx, ly, r, r * 0.62).fill({ color: tone, alpha: 0.85 });
		c.g
			.moveTo(lx - r * 0.7, ly)
			.lineTo(lx + r * 0.7, ly)
			.stroke({ color: mix(c.color, c.shadow, 0.5), width: 0.02 * c.s, alpha: 0.6 });
	}
};

const fungus: TileDrawer = (c) => {
	for (let i = 0; i < 3; i++) {
		const lx = c.x + (0.15 + h(c, i) * 0.7) * c.s;
		const ly = c.y + (0.15 + h(c, i + 4) * 0.7) * c.s;
		c.g.circle(lx, ly, (0.05 + h(c, i + 2) * 0.06) * c.s).fill({ color: shade(c.color, 0.35), alpha: 0.8 });
	}
	c.g
		.moveTo(c.x + 0.5 * c.s, c.y)
		.lineTo(c.x + (0.4 + h(c, 7) * 0.2) * c.s, c.y + c.s)
		.stroke({
			color: mix(c.color, c.shadow, 0.35),
			width: 0.05 * c.s,
			alpha: 0.5
		});
};

const wood: TileDrawer = (c) => {
	// Directional grain: gently wavy horizontal fibres, occasional knot.
	const grain = mix(c.color, c.shadow, 0.45);
	for (let i = 0; i < 4; i++) {
		const yy = c.y + (0.15 + i * 0.22 + (h(c, i) - 0.5) * 0.06) * c.s;
		c.g.moveTo(c.x, yy);
		c.g.bezierCurveTo(c.x + 0.3 * c.s, yy - 0.05 * c.s, c.x + 0.6 * c.s, yy + 0.05 * c.s, c.x + c.s, yy);
	}
	c.g.stroke({ color: grain, width: 0.03 * c.s, alpha: 0.6 });
	if (h(c, 11) > 0.7)
		c.g
			.ellipse(c.x + h(c, 12) * c.s, c.y + h(c, 13) * c.s, 0.09 * c.s, 0.05 * c.s)
			.stroke({ color: grain, width: 0.03 * c.s });
};

const ice: TileDrawer = (c) => {
	// Angular facets and bright specular streaks.
	const a = c.x + h(c, 1) * c.s;
	c.g
		.moveTo(a, c.y)
		.lineTo(a + 0.35 * c.s, c.y + c.s)
		.stroke({ color: 0xffffff, width: 0.03 * c.s, alpha: 0.5 });
	c.g
		.moveTo(c.x, c.y + h(c, 2) * c.s)
		.lineTo(c.x + c.s, c.y + h(c, 3) * c.s)
		.stroke({ color: mix(c.color, c.shadow, 0.3), width: 0.02 * c.s, alpha: 0.5 });
	if (h(c, 4) > 0.5)
		c.g.rect(c.x + 0.2 * c.s, c.y + 0.25 * c.s, 0.06 * c.s, 0.3 * c.s).fill({ color: 0xffffff, alpha: 0.45 });
};

const grains: TileDrawer = (c) => {
	for (let i = 0; i < 10; i++) {
		const lx = c.x + h(c, i) * c.s;
		const ly = c.y + h(c, i + 20) * c.s;
		const tone = i % 2 === 0 ? shade(c.color, 0.18) : mix(c.color, c.shadow, 0.35);
		c.g.circle(lx, ly, (0.02 + h(c, i + 40) * 0.025) * c.s).fill({ color: tone, alpha: 0.8 });
	}
};

const metal: TileDrawer = (c) => {
	const seam = mix(c.color, c.shadow, 0.5);
	c.g
		.rect(c.x + 0.04 * c.s, c.y + 0.04 * c.s, 0.92 * c.s, 0.92 * c.s)
		.stroke({ color: seam, width: 0.03 * c.s, alpha: 0.7 });
	c.g
		.moveTo(c.x + 0.08 * c.s, c.y + 0.1 * c.s)
		.lineTo(c.x + 0.92 * c.s, c.y + 0.1 * c.s)
		.stroke({ color: shade(c.color, 0.3), width: 0.03 * c.s, alpha: 0.6 });
	for (const [rx, ry] of [
		[0.14, 0.14],
		[0.86, 0.14],
		[0.14, 0.86],
		[0.86, 0.86]
	] as const) {
		c.g.circle(c.x + rx * c.s, c.y + ry * c.s, 0.035 * c.s).fill({ color: shade(c.color, 0.25) });
	}
};

const iron: TileDrawer = (c) => {
	metal(c);
	// Magnetic banding (docs/design/art-bible.md: magnetic variants carry visible banding).
	c.g.rect(c.x, c.y + 0.42 * c.s, c.s, 0.16 * c.s).fill({ color: mix(c.color, c.shadow, 0.4), alpha: 0.55 });
};

const glass: TileDrawer = (c) => {
	c.g
		.moveTo(c.x + 0.1 * c.s, c.y + 0.9 * c.s)
		.lineTo(c.x + 0.6 * c.s, c.y + 0.1 * c.s)
		.stroke({ color: 0xffffff, width: 0.04 * c.s, alpha: 0.45 });
	c.g
		.moveTo(c.x + 0.35 * c.s, c.y + 0.9 * c.s)
		.lineTo(c.x + 0.7 * c.s, c.y + 0.35 * c.s)
		.stroke({ color: 0xffffff, width: 0.02 * c.s, alpha: 0.35 });
};

const crystal: TileDrawer = (c) => {
	const cx = c.x + (0.3 + h(c, 1) * 0.4) * c.s;
	c.g
		.poly([
			cx,
			c.y + 0.1 * c.s,
			cx + 0.22 * c.s,
			c.y + 0.5 * c.s,
			cx,
			c.y + 0.9 * c.s,
			cx - 0.22 * c.s,
			c.y + 0.5 * c.s
		])
		.fill({
			color: shade(c.color, 0.3),
			alpha: 0.6
		});
	c.g
		.moveTo(cx, c.y + 0.1 * c.s)
		.lineTo(cx, c.y + 0.9 * c.s)
		.stroke({ color: c.accent, width: 0.025 * c.s, alpha: 0.7 });
};

const basalt: TileDrawer = (c) => {
	// Columnar jointing.
	const seam = mix(c.color, c.shadow, 0.55);
	for (const fx of [0.33, 0.66])
		c.g.moveTo(c.x + fx * c.s, c.y).lineTo(c.x + (fx + (h(c, fx * 10) - 0.5) * 0.08) * c.s, c.y + c.s);
	c.g.stroke({ color: seam, width: 0.035 * c.s, alpha: 0.7 });
};

const ceramic: TileDrawer = (c) => {
	// Crafted plates with a faint gold inlay: the restorers' material.
	c.g.roundRect(c.x + 0.06 * c.s, c.y + 0.06 * c.s, 0.88 * c.s, 0.88 * c.s, 0.12 * c.s).stroke({
		color: mix(c.color, c.shadow, 0.3),
		width: 0.025 * c.s,
		alpha: 0.55
	});
	if ((c.tx + c.ty) % 3 === 0)
		c.g
			.moveTo(c.x + 0.2 * c.s, c.y + 0.5 * c.s)
			.lineTo(c.x + 0.8 * c.s, c.y + 0.5 * c.s)
			.stroke({ color: c.accent, width: 0.025 * c.s, alpha: 0.5 });
};

const wax: TileDrawer = (c) => {
	c.g.ellipse(c.x + 0.4 * c.s, c.y + 0.3 * c.s, 0.25 * c.s, 0.1 * c.s).fill({ color: 0xffffff, alpha: 0.18 });
};

const TILE_DRAWERS: Record<string, TileDrawer> = {
	vegetation,
	fungus,
	wood,
	ice,
	sand: grains,
	ash: grains,
	rubble: grains,
	slag: grains,
	iron,
	copper: metal,
	glass,
	crystal,
	basalt,
	ceramic,
	wax
};

export function tileDrawer(style: string): TileDrawer | undefined {
	return TILE_DRAWERS[style];
}

/** Styles that read as organic: no stone fractures, leafy/capped surfaces. */
export function isOrganic(style: string): boolean {
	return style === 'vegetation' || style === 'fungus' || style === 'wood';
}

/** Fill opacity for translucent solids. */
export function solidAlpha(style: string): number {
	if (style === 'glass') return 0.55;
	if (style === 'ice') return 0.85;
	return 1;
}

/**
 * Protruding surface silhouettes on an upward edge segment (art units).
 * Returns true if the style handled the surface (so no moss lip is drawn).
 */
export function drawSurface(
	style: string,
	g: Graphics,
	ax: number,
	ay: number,
	bx: number,
	by: number,
	color: number,
	seed: number
): boolean {
	const len = Math.hypot(bx - ax, by - ay);
	if (style === 'vegetation') {
		const n = Math.max(1, Math.round(len / 9));
		for (let i = 0; i < n; i++) {
			const t = (i + 0.5) / n;
			const x = ax + (bx - ax) * t;
			const y = ay + (by - ay) * t;
			const r = 4 + hash2f(seed, i, 7) * 5;
			const tone = hash2f(seed, i, 8) > 0.5 ? shade(color, 0.12) : shade(color, -0.08);
			g.ellipse(x, y - r * 0.35, r, r * 0.6).fill({ color: tone });
		}
		return true;
	}
	if (style === 'fungus') {
		const n = Math.max(1, Math.round(len / 18));
		for (let i = 0; i < n; i++) {
			if (hash2f(seed, i, 9) > 0.6) continue;
			const t = (i + 0.5) / n;
			const x = ax + (bx - ax) * t;
			const y = ay + (by - ay) * t;
			const r = 4 + hash2f(seed, i, 10) * 6;
			g.rect(x - 1.2, y - r * 0.9, 2.4, r * 0.9).fill(shade(color, 0.3));
			g.ellipse(x, y - r * 0.9, r, r * 0.45).fill(shade(color, 0.15));
		}
		return true;
	}
	if (style === 'ice') {
		g.moveTo(ax, ay).lineTo(bx, by).stroke({ color: 0xffffff, width: 3, alpha: 0.85, cap: 'round' });
		return true;
	}
	return false;
}
