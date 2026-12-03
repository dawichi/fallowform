/**
 * Marching-squares contour extraction over a binary cell field (docs/design/art-bible.md:
 * "cellular simulation should look natural rather than expose a block grid").
 *
 * Samples sit at cell centres, so staircase boundaries become 45° lines and
 * authored slopes/chamfers become straight edges. The traced boundary stays
 * within half a cell (1/16 WU) of the collision boundary.
 *
 * Pure and DOM-free so it runs headlessly in tests.
 */

/** Flat polygon: x0, y0, x1, y1, ... in cell units (cell (0,0) spans 0..1). */
export type Loop = number[];

export interface Shape {
	outer: Loop;
	holes: Loop[];
}

/**
 * Traces closed boundary loops of `inside` over the rectangle
 * [x0, x0+w) × [y0, y0+h) of cells. Cells outside the rectangle are sampled
 * too (one-cell apron) so shapes continue cleanly to the rectangle edge.
 */
export function traceLoops(
	x0: number,
	y0: number,
	w: number,
	h: number,
	inside: (x: number, y: number) => boolean
): Loop[] {
	// Sample grid: (w + 4) × (h + 4), sample (i, j) = cell (x0 + i - 2, y0 + j - 2).
	// The outermost ring is forced empty so every loop closes; the ring inside
	// it is the sampled one-cell apron.
	const sw = w + 4;
	const sh = h + 4;
	const s = new Uint8Array(sw * sh);
	for (let j = 1; j < sh - 1; j++)
		for (let i = 1; i < sw - 1; i++) s[j * sw + i] = inside(x0 + i - 2, y0 + j - 2) ? 1 : 0;

	// Edge midpoints are identified by doubled integer coordinates in sample
	// space: horizontal edge between (i,j)-(i+1,j) → (2i+1, 2j); vertical → (2i, 2j+1).
	const segA: number[] = [];
	const segB: number[] = [];
	const key = (px: number, py: number): number => py * (2 * sw + 2) + px;
	const T = (i: number, j: number) => key(2 * i + 1, 2 * j);
	const B = (i: number, j: number) => key(2 * i + 1, 2 * j + 2);
	const L = (i: number, j: number) => key(2 * i, 2 * j + 1);
	const R = (i: number, j: number) => key(2 * i + 2, 2 * j + 1);

	for (let j = 0; j < sh - 1; j++) {
		for (let i = 0; i < sw - 1; i++) {
			const tl = s[j * sw + i] ?? 0;
			const tr = s[j * sw + i + 1] ?? 0;
			const br = s[(j + 1) * sw + i + 1] ?? 0;
			const bl = s[(j + 1) * sw + i] ?? 0;
			const c = (tl << 3) | (tr << 2) | (br << 1) | bl;
			switch (c) {
				case 0:
				case 15:
					break;
				case 1:
				case 14:
					segA.push(L(i, j));
					segB.push(B(i, j));
					break;
				case 2:
				case 13:
					segA.push(B(i, j));
					segB.push(R(i, j));
					break;
				case 3:
				case 12:
					segA.push(L(i, j));
					segB.push(R(i, j));
					break;
				case 4:
				case 11:
					segA.push(T(i, j));
					segB.push(R(i, j));
					break;
				case 6:
				case 9:
					segA.push(T(i, j));
					segB.push(B(i, j));
					break;
				case 7:
				case 8:
					segA.push(L(i, j));
					segB.push(T(i, j));
					break;
				case 5: // tr + bl inside: keep the two corners separate
					segA.push(T(i, j), L(i, j));
					segB.push(R(i, j), B(i, j));
					break;
				case 10: // tl + br inside: keep the two corners separate
					segA.push(L(i, j), B(i, j));
					segB.push(T(i, j), R(i, j));
					break;
			}
		}
	}

	// Adjacency: every midpoint has degree exactly 2.
	const adj = new Map<number, number[]>();
	for (let k = 0; k < segA.length; k++) {
		const a = segA[k] ?? 0;
		const b = segB[k] ?? 0;
		const la = adj.get(a);
		if (la) la.push(b);
		else adj.set(a, [b]);
		const lb = adj.get(b);
		if (lb) lb.push(a);
		else adj.set(b, [a]);
	}

	const stride = 2 * sw + 2;
	const toCell = (k: number): [number, number] => {
		const px = k % stride;
		const py = (k - px) / stride;
		// Sample i sits at cell centre x0 + i - 2 + 0.5.
		return [x0 + px / 2 - 1.5, y0 + py / 2 - 1.5];
	};

	const visited = new Set<number>();
	const loops: Loop[] = [];
	for (const start of adj.keys()) {
		if (visited.has(start)) continue;
		const pts: number[] = [];
		let prev = -1;
		let cur = start;
		for (;;) {
			visited.add(cur);
			const [cx, cy] = toCell(cur);
			pts.push(cx, cy);
			const n = adj.get(cur) ?? [];
			const next = n[0] !== prev ? n[0] : n[1];
			if (next === undefined || next === start) break;
			if (visited.has(next)) break;
			prev = cur;
			cur = next;
		}
		const simplified = simplifyCollinear(pts);
		if (simplified.length >= 6) loops.push(simplified);
	}
	return loops;
}

/** Removes vertices that lie on the straight line between their neighbours. */
export function simplifyCollinear(pts: Loop): Loop {
	const n = pts.length / 2;
	if (n < 3) return pts;
	const out: number[] = [];
	for (let k = 0; k < n; k++) {
		const ax = pts[((k - 1 + n) % n) * 2] ?? 0;
		const ay = pts[((k - 1 + n) % n) * 2 + 1] ?? 0;
		const bx = pts[k * 2] ?? 0;
		const by = pts[k * 2 + 1] ?? 0;
		const cx = pts[((k + 1) % n) * 2] ?? 0;
		const cy = pts[((k + 1) % n) * 2 + 1] ?? 0;
		const cross = (bx - ax) * (cy - by) - (by - ay) * (cx - bx);
		if (Math.abs(cross) > 1e-9) out.push(bx, by);
	}
	return out;
}

export function signedArea(loop: Loop): number {
	let a = 0;
	const n = loop.length / 2;
	for (let k = 0; k < n; k++) {
		const x0 = loop[k * 2] ?? 0;
		const y0 = loop[k * 2 + 1] ?? 0;
		const x1 = loop[((k + 1) % n) * 2] ?? 0;
		const y1 = loop[((k + 1) % n) * 2 + 1] ?? 0;
		a += x0 * y1 - x1 * y0;
	}
	return a / 2;
}

export function pointInLoop(px: number, py: number, loop: Loop): boolean {
	let inside = false;
	const n = loop.length / 2;
	for (let k = 0, m = n - 1; k < n; m = k++) {
		const xi = loop[k * 2] ?? 0;
		const yi = loop[k * 2 + 1] ?? 0;
		const xj = loop[m * 2] ?? 0;
		const yj = loop[m * 2 + 1] ?? 0;
		if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
	}
	return inside;
}

/**
 * Groups loops into filled shapes with holes using containment depth: loops
 * nested inside an even number of others are outers, odd are holes of their
 * innermost containing outer.
 */
export function nestLoops(loops: Loop[]): Shape[] {
	const n = loops.length;
	const parents: number[][] = loops.map(() => []);
	for (let a = 0; a < n; a++) {
		const la = loops[a] ?? [];
		const px = la[0] ?? 0;
		const py = la[1] ?? 0;
		for (let b = 0; b < n; b++) {
			if (a === b) continue;
			if (pointInLoop(px, py, loops[b] ?? [])) parents[a]?.push(b);
		}
	}
	const shapes = new Map<number, Shape>();
	for (let a = 0; a < n; a++) {
		if ((parents[a]?.length ?? 0) % 2 === 0) shapes.set(a, { outer: loops[a] ?? [], holes: [] });
	}
	for (let a = 0; a < n; a++) {
		const ps = parents[a] ?? [];
		if (ps.length % 2 === 0) continue;
		// Innermost parent = the containing loop with the most parents itself.
		let best = -1;
		let depth = -1;
		for (const p of ps) {
			const d = parents[p]?.length ?? 0;
			if (d > depth) {
				depth = d;
				best = p;
			}
		}
		shapes.get(best)?.holes.push(loops[a] ?? []);
	}
	return [...shapes.values()];
}
