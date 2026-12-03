import type { InputSource } from './sources';

/**
 * Touch state written by the on-screen controls (React layer) and read by
 * the sampler. Each pointer owns the actions it contributes, so lifting one
 * thumb never releases another thumb's action (docs/design/interface.md multi-touch).
 */
export class TouchSource implements InputSource {
	lastActive = -1;
	private readonly byPointer = new Map<number, number>();
	private presses = 0;

	set(pointerId: number, actions: number): void {
		const before = this.byPointer.get(pointerId) ?? 0;
		this.presses |= actions & ~before;
		if (actions === 0) this.byPointer.delete(pointerId);
		else this.byPointer.set(pointerId, actions);
		this.lastActive = performance.now();
	}

	release(pointerId: number): void {
		this.byPointer.delete(pointerId);
	}

	held(): number {
		let m = 0;
		for (const a of this.byPointer.values()) m |= a;
		return m;
	}

	takePresses(): number {
		const p = this.presses;
		this.presses = 0;
		return p;
	}

	clear(): void {
		this.byPointer.clear();
		this.presses = 0;
	}
}
