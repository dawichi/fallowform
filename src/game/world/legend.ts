/**
 * Default ASCII legend for room layouts (1 char = 1 WU tile).
 * Shapes other than full tiles are rasterized by `room-builder.ts`.
 */
export type TileShape = 'full' | 'platform' | 'slope_up_right' | 'slope_up_left' | 'spikes';

export interface TileSpec {
	material: string;
	shape: TileShape;
}

export const DEFAULT_LEGEND: Record<string, TileSpec> = {
	'#': { material: 'structural_stone', shape: 'full' },
	'/': { material: 'structural_stone', shape: 'slope_up_right' },
	'\\': { material: 'structural_stone', shape: 'slope_up_left' },
	'=': { material: 'ceramic', shape: 'platform' },
	'^': { material: 'structural_stone', shape: 'spikes' },
	e: { material: 'ceramic', shape: 'full' },
	r: { material: 'weak_stone', shape: 'full' },
	w: { material: 'wood', shape: 'full' },
	v: { material: 'vegetation', shape: 'full' },
	f: { material: 'fungus', shape: 'full' },
	'~': { material: 'water', shape: 'full' },
	i: { material: 'ice', shape: 'full' },
	o: { material: 'oil', shape: 'full' },
	L: { material: 'lava', shape: 'full' },
	b: { material: 'basalt', shape: 'full' },
	s: { material: 'sand', shape: 'full' },
	a: { material: 'ash', shape: 'full' },
	u: { material: 'rubble', shape: 'full' },
	M: { material: 'iron', shape: 'full' },
	C: { material: 'copper', shape: 'full' },
	g: { material: 'glass', shape: 'full' },
	c: { material: 'crystal', shape: 'full' },
	A: { material: 'acid', shape: 'full' },
	x: { material: 'wax', shape: 'full' }
};

export const AIR_CHARS = new Set(['.', ' ']);
/** Built-in marker characters (cell is air). */
export const BUILTIN_MARKERS = new Set(['P', 'K']);
