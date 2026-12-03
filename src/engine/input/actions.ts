/**
 * Logical actions, independent of devices (docs/design/interface.md). A tick's input is an
 * `ActionFrame`: a bitmask of held actions plus a quantized aim vector. Edges
 * (pressed/released) are derived inside the simulation by comparing with the
 * previous frame, so replays only need to store held state per tick.
 */
export const Action = {
	Left: 1 << 0,
	Right: 1 << 1,
	Up: 1 << 2,
	Down: 1 << 3,
	Jump: 1 << 4,
	Dash: 1 << 5,
	Attack: 1 << 6,
	Power: 1 << 7,
	Traverse: 1 << 8,
	Interact: 1 << 9,
	PowerPrev: 1 << 10,
	PowerNext: 1 << 11,
	Map: 1 << 12,
	Pause: 1 << 13
} as const;

export type ActionName = keyof typeof Action;
export const ACTION_NAMES = Object.keys(Action) as ActionName[];

export interface ActionFrame {
	buttons: number;
	/** Quantized aim, each axis an integer in [-127, 127]; 0,0 = no aim. */
	aimX: number;
	aimY: number;
}

export const EMPTY_FRAME: ActionFrame = Object.freeze({ buttons: 0, aimX: 0, aimY: 0 });

export function quantizeAxis(v: number): number {
	const c = Math.min(1, Math.max(-1, v));
	return Math.round(c * 127);
}

export function held(frame: ActionFrame, action: number): boolean {
	return (frame.buttons & action) !== 0;
}

/** Edge helper used by simulation code. */
export class ActionEdges {
	private prev = 0;
	private cur = 0;

	update(buttons: number): void {
		this.prev = this.cur;
		this.cur = buttons;
	}

	held(action: number): boolean {
		return (this.cur & action) !== 0;
	}

	pressed(action: number): boolean {
		return (this.cur & action) !== 0 && (this.prev & action) === 0;
	}

	released(action: number): boolean {
		return (this.cur & action) === 0 && (this.prev & action) !== 0;
	}

	snapshot(): { prev: number; cur: number } {
		return { prev: this.prev, cur: this.cur };
	}

	restore(s: { prev: number; cur: number }): void {
		this.prev = s.prev;
		this.cur = s.cur;
	}

	clear(): void {
		this.prev = 0;
		this.cur = 0;
	}
}
