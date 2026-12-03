/**
 * Content validation (docs/design/world.md, docs/TESTING.md): schemas, room placement, seam
 * reciprocity, room connectivity and the 12-zone world graph.
 * Exit code 1 on any error; warnings are printed but do not fail.
 */
import { WORLD_GRAPH } from '../content/world/world-graph';
import { loadContent } from '../src/content/registry';
import { analyzeWorldGraph, WorldGraphSchema } from '../src/content/world-graph-schema';
import { CELLS_PER_WU } from '../src/engine/materials/grid';
import { buildRoom, type RoomInstance } from '../src/game/world/room-builder';

const errors: string[] = [];
const warnings: string[] = [];

const content = loadContent();
const rooms = content.rooms.map((d) => buildRoom(d, content.materials));
const byId = new Map(rooms.map((r) => [r.def.id, r]));

// 1. No overlapping room rectangles.
for (let i = 0; i < rooms.length; i++) {
	for (let j = i + 1; j < rooms.length; j++) {
		const a = rooms[i];
		const b = rooms[j];
		if (!a || !b) continue;
		const ox = Math.min(a.x0 + a.widthTiles, b.x0 + b.widthTiles) - Math.max(a.x0, b.x0);
		const oy = Math.min(a.y0 + a.heightTiles, b.y0 + b.heightTiles) - Math.max(a.y0, b.y0);
		if (ox > 0 && oy > 0) errors.push(`rooms ${a.def.id} and ${b.def.id} overlap`);
	}
}

// 2. Seams: every open edge tile must face an open tile of a neighbouring room.
const openTile = (r: RoomInstance, tx: number, ty: number): boolean => {
	const C = CELLS_PER_WU;
	for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) if (r.grid.blocksAt(tx * C + x, ty * C + y)) return false;
	return true;
};
const roomAt = (wx: number, wy: number): RoomInstance | undefined =>
	rooms.find((r) => wx >= r.x0 && wy >= r.y0 && wx < r.x0 + r.widthTiles && wy < r.y0 + r.heightTiles);
const links = new Map<string, Set<string>>();
const link = (a: string, b: string): void => {
	if (!links.has(a)) links.set(a, new Set());
	links.get(a)?.add(b);
};
for (const r of rooms) {
	const edgeTiles: [number, number, number, number][] = [];
	for (let ty = 0; ty < r.heightTiles; ty++) {
		edgeTiles.push([0, ty, -1, 0], [r.widthTiles - 1, ty, 1, 0]);
	}
	for (let tx = 0; tx < r.widthTiles; tx++) {
		edgeTiles.push([tx, 0, 0, -1], [tx, r.heightTiles - 1, 0, 1]);
	}
	for (const [tx, ty, dx, dy] of edgeTiles) {
		if (!openTile(r, tx, ty)) continue;
		const wx = r.x0 + tx + dx;
		const wy = r.y0 + ty + dy;
		const n = roomAt(wx, wy);
		if (!n) {
			warnings.push(`${r.def.id}: edge tile (${tx},${ty}) opens onto no room (renders and collides as rock)`);
			continue;
		}
		if (!openTile(n, wx - n.x0, wy - n.y0)) {
			errors.push(`${r.def.id}: open edge tile (${tx},${ty}) faces solid tile in ${n.def.id} — non-reciprocal seam`);
			continue;
		}
		link(r.def.id, n.def.id);
	}
}

// 3. Every non-laboratory room reachable through seams from the start room.
const start = content.rooms.find((r) => r.tags.includes('start'));
if (!start) errors.push('no room tagged "start"');
else {
	const seen = new Set([start.id]);
	const queue = [start.id];
	while (queue.length > 0) {
		const id = queue.shift() as string;
		for (const n of links.get(id) ?? []) {
			if (!seen.has(n)) {
				seen.add(n);
				queue.push(n);
			}
		}
	}
	for (const r of content.rooms) {
		if (r.biomeId !== 'laboratory' && !seen.has(r.id)) errors.push(`room ${r.id} is unreachable from ${start.id}`);
	}
	const startRoom = byId.get(start.id);
	if (startRoom && !startRoom.markers.some((m) => m.marker.kind === 'spawn'))
		errors.push(`start room ${start.id} has no spawn`);
}

// 4. Unique ids for markers with identity (props and hints may repeat).
const markerIds = new Set<string>();
for (const r of rooms) {
	for (const m of r.markers) {
		if (m.marker.kind === 'prop' || m.marker.kind === 'hint') continue;
		if (markerIds.has(m.marker.id)) errors.push(`duplicate marker id ${m.marker.id}`);
		markerIds.add(m.marker.id);
	}
}

// 5. World graph.
const graph = WorldGraphSchema.parse(WORLD_GRAPH);
const g = analyzeWorldGraph(graph);
errors.push(...g.errors.map((e) => `world graph: ${e}`));
if (g.unreachable.length) errors.push(`world graph: unreachable zones ${g.unreachable.join(', ')}`);
if (g.missingCapabilities.length) errors.push(`world graph: never obtainable ${g.missingCapabilities.join(', ')}`);

for (const w of warnings) console.warn(`warn  ${w}`);
for (const e of errors) console.error(`error ${e}`);
console.log(
	`validate:content — ${content.rooms.length} rooms, ${content.biomes.size} biomes, ${content.materials.count} materials, ` +
		`${graph.zones.length} zones / ${graph.edges.length} edges; first route: ${g.order.map((o) => o.zone).join(' → ')}`
);
console.log(`${errors.length} error(s), ${warnings.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
