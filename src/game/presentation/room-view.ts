import { Container, Graphics, GraphicsContext, Matrix } from 'pixi.js';
import type { BiomeDefinition } from '../../content/biome-schema';
import { hash2f } from '../../engine/core/prng';
import { CELLS_PER_WU, CellFlag } from '../../engine/materials/grid';
import { type MaterialTable, PHASE_LIQUID } from '../../engine/materials/material-table';
import { type Loop, nestLoops, traceLoops } from '../../engine/rendering/contours';
import type { RoomInstance } from '../world/room-builder';
import type { World } from '../world/world';
import { hex, mix, shade } from './color';
import { drawSurface, isOrganic, solidAlpha, tileDrawer } from './material-styles';
import type { PaintTextures } from './textures';

/** Art units per world unit: presentation geometry is authored at this scale. */
export const ART = 64;
/** Art units per material cell. */
const CELL_ART = ART / CELLS_PER_WU;

/** Render class: material id, plus a high bit for one-way platforms. */
const PLATFORM_BIT = 1 << 8;
/** Hazard cells are drawn as teeth, not as contour masses. */
const HAZARD_CLASS = 1 << 9;

export interface RoomPalette {
	terrain: number;
	rim: number;
	surface: number;
	shadow: number;
	backWall: number;
	accent: number;
	ambient: number;
}

export function roomPalette(b: BiomeDefinition): RoomPalette {
	const p = b.palette;
	return {
		terrain: hex(p.terrain),
		rim: hex(p.rim),
		surface: hex(p.surface),
		shadow: hex(p.shadow),
		backWall: hex(p.backWall),
		accent: hex(p.accent),
		ambient: hex(p.ambient)
	};
}

interface Edge {
	ax: number;
	ay: number;
	bx: number;
	by: number;
	/** Outward normal. */
	nx: number;
	ny: number;
}

interface ClassGeometry {
	cls: number;
	loops: Loop[];
	edges: Edge[];
}

/**
 * Painted Geometry view of one room's material grid (docs/design/art-bible.md–4.3).
 *
 * Solids are drawn as a darker body; a masked detail layer adds lit rims,
 * occluded undersides, plate seams and fractures strictly inside the
 * collision silhouette; an unmasked lip layer adds moss/frost on top faces.
 * Rebuilt whenever the grid revision changes; never mutates the grid.
 */
export class RoomView {
	readonly root = new Container();
	private readonly back = new Graphics();
	private readonly solidCtx = new GraphicsContext();
	private readonly body: Graphics;
	private readonly maskShape: Graphics;
	private readonly detail = new Graphics();
	private readonly lips = new Graphics();
	private readonly liquid = new Graphics();
	private builtRevision = -1;
	private readonly palette: RoomPalette;
	private readonly surfaceStyle: BiomeDefinition['surfaceStyle'];

	constructor(
		readonly room: RoomInstance,
		private readonly world: World,
		private readonly table: MaterialTable,
		biome: BiomeDefinition,
		private readonly textures: PaintTextures,
		private readonly tint: number
	) {
		this.palette = roomPalette(biome);
		this.surfaceStyle = biome.surfaceStyle;
		this.body = new Graphics(this.solidCtx);
		this.maskShape = new Graphics(this.solidCtx);
		this.detail.mask = this.maskShape;
		this.root.label = `room:${room.def.id}`;
		this.root.addChild(this.body, this.detail, this.maskShape, this.lips, this.liquid);
		this.drawBack();
	}

	/** Back wall layer; parented by the renderer behind every room's terrain. */
	get backLayer(): Graphics {
		return this.back;
	}

	/** A live view of this room's solid silhouette, for masking (shares the geometry context). */
	createSolidMask(): Graphics {
		return new Graphics(this.solidCtx);
	}

	update(): void {
		if (this.room.grid.revision === this.builtRevision) return;
		this.builtRevision = this.room.grid.revision;
		this.rebuild();
	}

	destroy(): void {
		this.root.destroy({ children: true });
		this.solidCtx.destroy();
	}

	private drawBack(): void {
		const r = this.room;
		const g = this.back;
		const p = this.palette;
		g.clear();
		const x0 = r.x0 * ART;
		const y0 = r.y0 * ART;
		g.rect(x0, y0, r.widthTiles * ART, r.heightTiles * ART).fill({ color: p.backWall, alpha: 0.62 });
		// Large background masonry plates: quiet structure behind play space.
		const seam = mix(p.backWall, p.shadow, 0.5);
		for (let y = 0; y < r.heightTiles; y += 3) {
			g.moveTo(x0, (r.y0 + y) * ART).lineTo(x0 + r.widthTiles * ART, (r.y0 + y) * ART);
			const off = (y / 3) % 2 === 0 ? 0 : 2;
			for (let x = off; x < r.widthTiles; x += 4 + Math.floor(hash2f(x, y, 3) * 3)) {
				g.moveTo((r.x0 + x) * ART, (r.y0 + y) * ART).lineTo((r.x0 + x) * ART, (r.y0 + y + 3) * ART);
			}
		}
		g.stroke({ color: seam, width: 0.06 * ART, alpha: 0.35 });
	}

	private style(id: number): string {
		return this.table.definitions[id]?.renderStyleId ?? 'none';
	}

	private materialColor(id: number): number {
		if (this.table.structural[id] === 1) return this.palette.terrain;
		const base = this.table.colorRgb[id] ?? 0xff00ff;
		return mix(base, this.palette.ambient, this.tint);
	}

	private rebuild(): void {
		const r = this.room;
		const C = CELLS_PER_WU;
		const w = r.widthTiles * C;
		const h = r.heightTiles * C;
		const grid = r.grid;

		const classes = new Set<number>();
		for (let i = 0; i < grid.size; i++) {
			const m = grid.material[i] ?? 0;
			if (m === 0) continue;
			const f = grid.flags[i] ?? 0;
			if (f & CellFlag.Hazard) continue;
			classes.add(f & CellFlag.Platform ? m | PLATFORM_BIT : m);
		}

		const classAt = (gx: number, gy: number): number => {
			const m = this.world.materialAt(gx, gy);
			if (m === 0) return 0;
			const lx = gx - r.cx0;
			const ly = gy - r.cy0;
			const f = grid.inBounds(lx, ly) ? grid.flagsAt(lx, ly) : this.world.flagsAt(gx, gy);
			if (f & CellFlag.Hazard) return HAZARD_CLASS;
			return f & CellFlag.Platform ? m | PLATFORM_BIT : m;
		};

		const ctx = this.solidCtx;
		ctx.clear();
		this.detail.clear();
		this.lips.clear();
		this.liquid.clear();

		const paintMatrix = new Matrix().scale(1.4, 1.4);
		const ordered = [...classes].sort((a, b) => {
			const sa = this.table.structural[a & 255] ?? 0;
			const sb = this.table.structural[b & 255] ?? 0;
			return sa - sb || a - b;
		});

		const solids: ClassGeometry[] = [];
		for (const cls of ordered) {
			const mat = cls & 255;
			const isLiquid = this.table.phase[mat] === PHASE_LIQUID;
			const inside = (x: number, y: number): boolean => classAt(x, y) === cls;
			const loops = traceLoops(r.cx0, r.cy0, w, h, inside);
			const shapes = nestLoops(loops);
			const color = this.materialColor(mat);
			if (isLiquid) {
				for (const s of shapes) {
					this.liquid.poly(toArt(s.outer)).fill({ color, alpha: liquidAlpha(this.style(mat)) });
					for (const hole of s.holes) this.liquid.poly(toArt(hole)).cut();
				}
				this.drawLiquidSurface(this.inRoom(edgesOf(loops, inside)), color, this.style(mat));
				continue;
			}
			for (const s of shapes) {
				ctx.poly(toArt(s.outer)).fill({
					color,
					alpha: solidAlpha(this.style(mat)),
					texture: this.textures.paint,
					textureSpace: 'global',
					matrix: paintMatrix
				});
				for (const hole of s.holes) ctx.poly(toArt(hole)).cut();
			}
			solids.push({ cls, loops, edges: this.inRoom(edgesOf(loops, inside)) });
		}

		for (const g of solids) this.drawRims(g);
		this.drawPlateSeams();
		this.drawTileStyles();
		this.drawFractures();
		for (const g of solids) this.drawLips(g);
		this.drawSpikes();
	}

	/**
	 * Hazard tiles: a dark base with sharp ivory-tipped teeth, all inside the
	 * hazard collision box (lower 5/8 of the tile). The triangle silhouette is
	 * the non-colour cue (docs/design/art-bible.md: never communicate hazards by colour alone).
	 */
	private drawSpikes(): void {
		const r = this.room;
		const C = CELLS_PER_WU;
		const g = this.lips;
		const base = mix(this.palette.shadow, 0x000000, 0.25);
		const tooth = mix(this.palette.rim, this.palette.shadow, 0.25);
		const tip = mix(this.palette.rim, 0xffffff, 0.3);
		for (let ty = 0; ty < r.heightTiles; ty++) {
			for (let tx = 0; tx < r.widthTiles; tx++) {
				if (!(r.grid.flagsAt(tx * C + 4, ty * C + 7) & CellFlag.Hazard)) continue;
				const x0 = (r.x0 + tx) * ART;
				const y0 = (r.y0 + ty) * ART;
				const top = y0 + (3 / C) * ART;
				const baseY = y0 + 0.78 * ART;
				g.rect(x0, baseY, ART, y0 + ART - baseY).fill(base);
				const n = 4;
				for (let k = 0; k < n; k++) {
					const lx = x0 + (k / n) * ART;
					const rx = x0 + ((k + 1) / n) * ART;
					const mx = (lx + rx) / 2 + (hash2f(tx, k, 61) - 0.5) * 0.04 * ART;
					const ty2 = top + hash2f(tx + k, ty, 62) * 0.08 * ART;
					g.poly([lx, baseY + 1, mx, ty2, rx, baseY + 1]).fill(tooth);
					g.poly([mx - 0.03 * ART, ty2 + 0.12 * ART, mx, ty2, mx + 0.03 * ART, ty2 + 0.12 * ART]).fill(tip);
				}
			}
		}
	}

	/** Drops edges outside the room rectangle (the apron closes loops; it is not a real surface). */
	private inRoom(edges: Edge[]): Edge[] {
		const r = this.room;
		const x0 = r.cx0;
		const y0 = r.cy0;
		const x1 = r.cx0 + r.widthTiles * CELLS_PER_WU;
		const y1 = r.cy0 + r.heightTiles * CELLS_PER_WU;
		return edges.filter((e) => {
			const mx = (e.ax + e.bx) / 2;
			const my = (e.ay + e.by) / 2;
			return mx > x0 && mx < x1 && my > y0 && my < y1;
		});
	}

	/** Lit inner band along top/side faces and occlusion along undersides (masked). */
	private drawRims(g: ClassGeometry): void {
		const d = this.detail;
		const mat = g.cls & 255;
		const structural = this.table.structural[mat] === 1;
		const base = this.materialColor(mat);
		const rim = structural ? this.palette.rim : shade(base, 0.35);
		const occl = mix(base, this.palette.shadow, 0.7);
		// Broad soft band on every face, then a crisp lit band on upward faces.
		strokeRuns(d, g.edges, (e) => e.ny < 0.5, { color: rim, width: 0.5 * ART, alpha: 0.32 });
		strokeRuns(d, g.edges, (e) => e.ny < -0.35, { color: rim, width: 0.22 * ART, alpha: 0.85 });
		strokeRuns(d, g.edges, (e) => e.ny > 0.35, { color: occl, width: 0.4 * ART, alpha: 0.55 });
	}

	/** Moss/frost lips on upward faces, with sparse blades (unmasked, decorative). */
	private drawLips(g: ClassGeometry): void {
		const mat = g.cls & 255;
		if (this.table.structural[mat] !== 1 && (g.cls & PLATFORM_BIT) === 0) {
			const style = this.style(mat);
			const color = this.materialColor(mat);
			for (const e of g.edges) {
				if (e.ny > -0.6) continue;
				const seed = Math.round(e.ax * 3 + e.ay * 7);
				drawSurface(style, this.lips, e.ax * CELL_ART, e.ay * CELL_ART, e.bx * CELL_ART, e.by * CELL_ART, color, seed);
			}
			return;
		}
		if (this.surfaceStyle === 'none') return;
		const lip = this.palette.surface;
		const l = this.lips;
		const lipWidth = this.surfaceStyle === 'dust' ? 0.06 : 0.12;
		strokeRuns(l, g.edges, (e) => e.ny < -0.6, { color: lip, width: lipWidth * ART, alpha: 1 });
		strokeRuns(l, g.edges, (e) => e.ny < -0.6, { color: shade(lip, 0.18), width: 0.05 * ART, alpha: 0.8 });
		// Blades only for living moss; frost and dust stay flat so nothing reads as spikes.
		if (this.surfaceStyle !== 'moss') return;
		// Blades: deterministic positions along flat top edges.
		for (const e of g.edges) {
			if (e.ny > -0.9) continue;
			const len = Math.hypot(e.bx - e.ax, e.by - e.ay);
			const n = Math.floor(len / 2.2);
			for (let k = 0; k < n; k++) {
				const t = (k + 0.5) / n;
				const x = e.ax + (e.bx - e.ax) * t;
				const y = e.ay + (e.by - e.ay) * t;
				const hsh = hash2f(Math.round(x * 4), Math.round(y * 4), 77);
				if (hsh > 0.55) continue;
				const height = (0.08 + hsh * 0.32) * ART;
				const bx = x * CELL_ART;
				const by = y * CELL_ART;
				const lean = (hash2f(Math.round(x * 4), 1, 78) - 0.5) * 0.12 * ART;
				l.poly([bx - 0.035 * ART, by, bx + lean, by - height, bx + 0.035 * ART, by]).fill({
					color: shade(lip, hsh * 0.2),
					alpha: 0.95
				});
			}
		}
	}

	/** True when a tile's centre cell is structural matter. */
	private structuralTile(tx: number, ty: number): boolean {
		const m = this.room.grid.get(tx * CELLS_PER_WU + 4, ty * CELLS_PER_WU + 4);
		return this.table.structural[m] === 1;
	}

	/** Layered stone plates with occasional luminous seams on structural tiles only (docs/design/art-bible.md). */
	private drawPlateSeams(): void {
		const r = this.room;
		const d = this.detail;
		const seam = mix(this.palette.terrain, this.palette.shadow, 0.45);
		for (let y = 1; y < r.heightTiles; y += 2) {
			const yy = (r.y0 + y) * ART + (hash2f(y, 0, 5) - 0.5) * 0.3 * ART;
			for (let x = 0; x < r.widthTiles; x++) {
				if (!this.structuralTile(x, y) && !this.structuralTile(x, y - 1)) continue;
				d.moveTo((r.x0 + x) * ART, yy).lineTo((r.x0 + x + 1) * ART, yy);
			}
			for (let x = Math.floor(hash2f(y, 1, 5) * 3); x < r.widthTiles; x += 3 + Math.floor(hash2f(x, y, 6) * 3)) {
				if (!this.structuralTile(x, y)) continue;
				d.moveTo((r.x0 + x) * ART, yy).lineTo((r.x0 + x) * ART + 0.15 * ART, yy + 2 * ART);
			}
		}
		d.stroke({ color: seam, width: 0.05 * ART, alpha: 0.45 });
		// A few gold seams: dormant infrastructure still carrying a little light.
		for (let y = 3; y < r.heightTiles; y += 6) {
			if (hash2f(y, r.x0, 9) > 0.45) continue;
			const yy = (r.y0 + y) * ART;
			const start = Math.floor(hash2f(y, 2, 9) * r.widthTiles);
			const len = 3 + Math.floor(hash2f(y, 3, 9) * 6);
			for (let x = start; x < Math.min(r.widthTiles, start + len); x++) {
				if (this.structuralTile(x, y) || this.structuralTile(x, y - 1))
					d.moveTo((r.x0 + x) * ART, yy).lineTo((r.x0 + x + 1) * ART, yy);
			}
		}
		d.stroke({ color: this.palette.accent, width: 0.05 * ART, alpha: 0.55 });
	}

	/** Material-specific tile detail (masked to the silhouette). */
	private drawTileStyles(): void {
		const r = this.room;
		const C = CELLS_PER_WU;
		for (let ty = 0; ty < r.heightTiles; ty++) {
			for (let tx = 0; tx < r.widthTiles; tx++) {
				const m = r.grid.get(tx * C + 4, ty * C + 4);
				if (m === 0 || this.table.structural[m] === 1 || this.table.phase[m] === PHASE_LIQUID) continue;
				const draw = tileDrawer(this.style(m));
				if (!draw) continue;
				draw({
					g: this.detail,
					x: (r.x0 + tx) * ART,
					y: (r.y0 + ty) * ART,
					s: ART,
					tx: r.x0 + tx,
					ty: r.y0 + ty,
					color: this.materialColor(m),
					shadow: this.palette.shadow,
					accent: this.palette.accent
				});
			}
		}
	}

	/** Visible fractures on destructible solids; denser where damaged (docs/design/art-bible.md). */
	private drawFractures(): void {
		const r = this.room;
		const grid = r.grid;
		const C = CELLS_PER_WU;
		const d = this.detail;
		for (let ty = 0; ty < r.heightTiles; ty++) {
			for (let tx = 0; tx < r.widthTiles; tx++) {
				const cx = tx * C + 4;
				const cy = ty * C + 4;
				const m = grid.get(cx, cy);
				if (m === 0 || this.table.destructible[m] !== 1 || this.table.phase[m] === PHASE_LIQUID) continue;
				const wear = grid.wear(cx, cy);
				// Stone-like styles always show fractures; others only once damaged.
				if (isOrganic(this.style(m)) || (this.style(m) !== 'cracked_stone' && wear === 0)) continue;
				const color = mix(this.materialColor(m), this.palette.shadow, 0.75);
				const x0 = (r.x0 + tx) * ART;
				const y0 = (r.y0 + ty) * ART;
				const lines = 2 + Math.round(wear * 4);
				for (let k = 0; k < lines; k++) {
					let px = x0 + (0.15 + hash2f(tx, ty * 31 + k, 41) * 0.7) * ART;
					let py = y0 + (0.15 + hash2f(tx, ty * 31 + k, 43) * 0.7) * ART;
					d.moveTo(px, py);
					const segs = 2 + Math.floor(hash2f(tx, k, 47) * 2);
					for (let s = 0; s < segs; s++) {
						px += (hash2f(tx + s, ty + k, 53) - 0.5) * 0.5 * ART;
						py += (hash2f(tx + k, ty + s, 59) - 0.5) * 0.5 * ART;
						px = Math.min(x0 + ART, Math.max(x0, px));
						py = Math.min(y0 + ART, Math.max(y0, py));
						d.lineTo(px, py);
					}
					d.stroke({ color, width: (0.035 + wear * 0.035) * ART, cap: 'round', join: 'round', alpha: 0.9 });
				}
			}
		}
	}

	private drawLiquidSurface(edges: Edge[], color: number, style: string): void {
		const hot = style === 'lava';
		const caustic = style === 'acid';
		const surface = hot ? 0xffd491 : caustic ? 0xeaff9a : shade(color, 0.5);
		strokeRuns(this.liquid, edges, (e) => e.ny < -0.6, {
			color: surface,
			width: (hot || caustic ? 0.1 : 0.06) * ART,
			alpha: 0.95
		});
		if (hot) {
			// Emissive glow above molten surfaces (light, not collision).
			strokeRuns(this.liquid, edges, (e) => e.ny < -0.6, { color: 0xed823e, width: 0.6 * ART, alpha: 0.18 });
		}
	}
}

/** Edges of traced loops with outward normals found by probing the field. */
function edgesOf(loops: Loop[], inside: (x: number, y: number) => boolean): Edge[] {
	const out: Edge[] = [];
	for (const loop of loops) {
		const n = loop.length / 2;
		for (let k = 0; k < n; k++) {
			const ax = loop[k * 2] ?? 0;
			const ay = loop[k * 2 + 1] ?? 0;
			const bx = loop[((k + 1) % n) * 2] ?? 0;
			const by = loop[((k + 1) % n) * 2 + 1] ?? 0;
			const len = Math.hypot(bx - ax, by - ay) || 1;
			let nx = (by - ay) / len;
			let ny = -(bx - ax) / len;
			if (inside(Math.floor((ax + bx) / 2 + nx * 0.4), Math.floor((ay + by) / 2 + ny * 0.4))) {
				nx = -nx;
				ny = -ny;
			}
			out.push({ ax, ay, bx, by, nx, ny });
		}
	}
	return out;
}

/** Strokes maximal runs of consecutive edges that satisfy `pick`. */
function strokeRuns(
	g: Graphics,
	edges: Edge[],
	pick: (e: Edge) => boolean,
	style: { color: number; width: number; alpha: number }
): void {
	let open = false;
	let lastX = Number.NaN;
	let lastY = Number.NaN;
	let any = false;
	for (const e of edges) {
		if (!pick(e)) {
			open = false;
			continue;
		}
		if (!open || e.ax !== lastX || e.ay !== lastY) g.moveTo(e.ax * CELL_ART, e.ay * CELL_ART);
		g.lineTo(e.bx * CELL_ART, e.by * CELL_ART);
		lastX = e.bx;
		lastY = e.by;
		open = true;
		any = true;
	}
	if (any) g.stroke({ ...style, cap: 'round', join: 'round' });
}

function liquidAlpha(style: string): number {
	if (style === 'lava') return 0.95;
	if (style === 'oil') return 0.85;
	if (style === 'acid') return 0.7;
	return 0.6;
}

function toArt(loop: Loop): number[] {
	const out = new Array<number>(loop.length);
	for (let i = 0; i < loop.length; i++) out[i] = (loop[i] ?? 0) * CELL_ART;
	return out;
}
