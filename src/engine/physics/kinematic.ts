import { CELLS_PER_WU } from '../materials/grid';

/**
 * Grid-swept kinematic collision (docs/design/movement.md). Bodies are axis-aligned boxes in
 * world units; the world is an occupancy grid at CELLS_PER_WU. Movement is
 * split into substeps of at most one cell so nothing can tunnel, and each
 * axis is resolved separately. Positions resting against cells are snapped to
 * exact cell boundaries (multiples of 1/8 are exact in binary floating point).
 */
export interface SolidQuery {
	/** Cell blocks movement from every direction. */
	blocks(cx: number, cy: number): boolean;
	/** Cell is a one-way platform (blocks only downward motion from above). */
	platform(cx: number, cy: number): boolean;
	/** Wall-grip compatibility of a blocking cell. */
	grippable(cx: number, cy: number): boolean;
}

export interface Body {
	/** Left edge, WU. */
	x: number;
	/** Top edge, WU. */
	y: number;
	w: number;
	h: number;
}

const C = CELLS_PER_WU;
const EPS = 1e-6;

function colMin(x: number): number {
	return Math.floor(x * C + EPS);
}
function colMax(x: number, w: number): number {
	return Math.ceil((x + w) * C - EPS) - 1;
}

function columnBlocked(q: SolidQuery, cx: number, cyMin: number, cyMax: number): boolean {
	for (let cy = cyMin; cy <= cyMax; cy++) if (q.blocks(cx, cy)) return true;
	return false;
}

function rowBlocked(q: SolidQuery, cy: number, cxMin: number, cxMax: number): boolean {
	for (let cx = cxMin; cx <= cxMax; cx++) if (q.blocks(cx, cy)) return true;
	return false;
}

function rowPlatform(q: SolidQuery, cy: number, cxMin: number, cxMax: number): boolean {
	for (let cx = cxMin; cx <= cxMax; cx++) if (q.platform(cx, cy)) return true;
	return false;
}

export function overlapsSolid(q: SolidQuery, b: Body): boolean {
	const x0 = colMin(b.x);
	const x1 = colMax(b.x, b.w);
	const y0 = colMin(b.y);
	const y1 = colMax(b.y, b.h);
	for (let cy = y0; cy <= y1; cy++) if (rowBlocked(q, cy, x0, x1)) return true;
	return false;
}

export interface MoveXOptions {
	/** Max cells the body may step up onto (slopes, lips). 0 when airborne. */
	stepUp: number;
}

/** Moves horizontally; returns true if blocked by a wall. */
export function moveX(q: SolidQuery, b: Body, dx: number, opts: MoveXOptions): boolean {
	let remaining = dx;
	const cell = 1 / C;
	while (Math.abs(remaining) > EPS) {
		const step = remaining > 0 ? Math.min(remaining, cell) : Math.max(remaining, -cell);
		remaining -= step;
		const nx = b.x + step;
		const cyMin = colMin(b.y);
		const cyMax = colMax(b.y, b.h);
		if (step > 0) {
			const oldMax = colMax(b.x, b.w);
			const newMax = colMax(nx, b.w);
			let blockedCol: number | null = null;
			for (let cx = oldMax + 1; cx <= newMax; cx++) {
				if (columnBlocked(q, cx, cyMin, cyMax)) {
					blockedCol = cx;
					break;
				}
			}
			if (blockedCol === null) {
				b.x = nx;
				continue;
			}
			if (tryStepUp(q, b, nx, opts.stepUp)) continue;
			b.x = blockedCol / C - b.w;
			return true;
		}
		const oldMin = colMin(b.x);
		const newMin = colMin(nx);
		let blockedCol: number | null = null;
		for (let cx = oldMin - 1; cx >= newMin; cx--) {
			if (columnBlocked(q, cx, cyMin, cyMax)) {
				blockedCol = cx;
				break;
			}
		}
		if (blockedCol === null) {
			b.x = nx;
			continue;
		}
		if (tryStepUp(q, b, nx, opts.stepUp)) continue;
		b.x = (blockedCol + 1) / C;
		return true;
	}
	return false;
}

function tryStepUp(q: SolidQuery, b: Body, nx: number, maxCells: number): boolean {
	if (maxCells <= 0) return false;
	// Only step from a resting, cell-aligned bottom.
	const bottomCells = (b.y + b.h) * C;
	if (Math.abs(bottomCells - Math.round(bottomCells)) > 1e-4) return false;
	for (let k = 1; k <= maxCells; k++) {
		const ny = b.y - k / C;
		const probe = { x: nx, y: ny, w: b.w, h: b.h };
		const current = { x: b.x, y: ny, w: b.w, h: b.h };
		if (!overlapsSolid(q, current) && !overlapsSolid(q, probe)) {
			b.x = nx;
			b.y = ny;
			return true;
		}
	}
	return false;
}

export interface MoveYOptions {
	/** Ignore one-way platforms (drop-through). */
	dropThrough: boolean;
	/** Max cells of horizontal nudge when the head clips a ceiling corner. */
	cornerCorrection: number;
}

export enum YHit {
	None = 0,
	Floor = 1,
	Ceiling = 2
}

/** Moves vertically (+Y is down); returns which surface was hit. */
export function moveY(q: SolidQuery, b: Body, dy: number, opts: MoveYOptions): YHit {
	let remaining = dy;
	const cell = 1 / C;
	while (Math.abs(remaining) > EPS) {
		const step = remaining > 0 ? Math.min(remaining, cell) : Math.max(remaining, -cell);
		remaining -= step;
		const ny = b.y + step;
		const cxMin = colMin(b.x);
		const cxMax = colMax(b.x, b.w);
		if (step > 0) {
			const oldMax = colMax(b.y, b.h);
			const newMax = colMax(ny, b.h);
			const oldBottom = b.y + b.h;
			let blockedRow: number | null = null;
			for (let cy = oldMax + 1; cy <= newMax; cy++) {
				const platformHit = !opts.dropThrough && rowPlatform(q, cy, cxMin, cxMax) && oldBottom <= cy / C + EPS;
				if (platformHit || rowBlocked(q, cy, cxMin, cxMax)) {
					blockedRow = cy;
					break;
				}
			}
			if (blockedRow === null) {
				b.y = ny;
				continue;
			}
			b.y = blockedRow / C - b.h;
			return YHit.Floor;
		}
		const oldMin = colMin(b.y);
		const newMin = colMin(ny);
		let blockedRow: number | null = null;
		for (let cy = oldMin - 1; cy >= newMin; cy--) {
			if (rowBlocked(q, cy, cxMin, cxMax)) {
				blockedRow = cy;
				break;
			}
		}
		if (blockedRow === null) {
			b.y = ny;
			continue;
		}
		if (opts.cornerCorrection > 0 && tryCornerCorrect(q, b, ny, opts.cornerCorrection)) continue;
		b.y = (blockedRow + 1) / C;
		return YHit.Ceiling;
	}
	return YHit.None;
}

function tryCornerCorrect(q: SolidQuery, b: Body, ny: number, maxCells: number): boolean {
	for (let k = 1; k <= maxCells; k++) {
		for (const dir of [-1, 1]) {
			const nx = b.x + (dir * k) / C;
			const shifted = { x: nx, y: b.y, w: b.w, h: b.h };
			const moved = { x: nx, y: ny, w: b.w, h: b.h };
			if (!overlapsSolid(q, shifted) && !overlapsSolid(q, moved)) {
				b.x = nx;
				b.y = ny;
				return true;
			}
		}
	}
	return false;
}

export interface Contacts {
	ground: boolean;
	/** Ground is only a one-way platform. */
	groundIsPlatform: boolean;
	/** Cell under the centre of the feet (valid only when `ground`). */
	groundCellX: number;
	groundCellY: number;
	ceiling: boolean;
	wallLeft: boolean;
	wallRight: boolean;
	gripLeft: boolean;
	gripRight: boolean;
}

export function probeContacts(q: SolidQuery, b: Body): Contacts {
	const cxMin = colMin(b.x);
	const cxMax = colMax(b.x, b.w);
	const cyMin = colMin(b.y);
	const cyMax = colMax(b.y, b.h);
	const bottom = (b.y + b.h) * C;
	const top = b.y * C;
	const left = b.x * C;
	const right = (b.x + b.w) * C;
	const bottomAligned = Math.abs(bottom - Math.round(bottom)) < 1e-4;
	const topAligned = Math.abs(top - Math.round(top)) < 1e-4;
	const leftAligned = Math.abs(left - Math.round(left)) < 1e-4;
	const rightAligned = Math.abs(right - Math.round(right)) < 1e-4;

	const below = Math.round(bottom);
	const solidBelow = bottomAligned && rowBlocked(q, below, cxMin, cxMax);
	const platformBelow = bottomAligned && !solidBelow && rowPlatform(q, below, cxMin, cxMax);
	const mid = Math.floor((b.x + b.w / 2) * C);

	const lc = Math.round(left) - 1;
	const rc = Math.round(right);
	// Grip requires the wall to cover the body's upper-middle section.
	const gripRows = [cyMin + 1, cyMin + Math.floor((cyMax - cyMin) / 2)];
	const grip = (cx: number): boolean => gripRows.every((cy) => q.blocks(cx, cy) && q.grippable(cx, cy));

	return {
		ground: solidBelow || platformBelow,
		groundIsPlatform: platformBelow,
		groundCellX: mid,
		groundCellY: below,
		ceiling: topAligned && rowBlocked(q, Math.round(top) - 1, cxMin, cxMax),
		wallLeft: leftAligned && columnBlocked(q, lc, cyMin, cyMax),
		wallRight: rightAligned && columnBlocked(q, rc, cyMin, cyMax),
		gripLeft: leftAligned && grip(lc),
		gripRight: rightAligned && grip(rc)
	};
}
