import { Action } from './actions';
import type { InputSource } from './sources';

/** Standard-mapping gamepad buttons → actions (docs/design/interface.md, provisional). */
const BUTTONS: readonly [number, number][] = [
	[0, Action.Jump],
	[1, Action.Dash],
	[2, Action.Attack],
	[3, Action.Interact],
	[4, Action.PowerPrev],
	[5, Action.Dash],
	[6, Action.Traverse],
	[7, Action.Power],
	[8, Action.Map],
	[9, Action.Pause],
	[12, Action.Up],
	[13, Action.Down],
	[14, Action.Left],
	[15, Action.Right]
];

const STICK_DEADZONE = 0.35;
const AIM_DEADZONE = 0.3;

/**
 * Polled gamepad adapter. Feature-detected; absent APIs simply yield no
 * input. Disconnects clear held state.
 */
export class GamepadSource implements InputSource {
	lastActive = -1;
	private current = 0;
	private presses = 0;
	private aimVec: { x: number; y: number } | null = null;
	private readonly onDisconnect = (): void => this.clear();

	constructor() {
		window.addEventListener('gamepaddisconnected', this.onDisconnect);
	}

	/** Call once per frame before sampling. */
	poll(): void {
		const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
		let m = 0;
		let aim: { x: number; y: number } | null = null;
		for (const p of pads) {
			if (!p?.connected) continue;
			for (const [i, a] of BUTTONS) if (p.buttons[i]?.pressed) m |= a;
			const lx = p.axes[0] ?? 0;
			const ly = p.axes[1] ?? 0;
			if (lx < -STICK_DEADZONE) m |= Action.Left;
			if (lx > STICK_DEADZONE) m |= Action.Right;
			if (ly < -STICK_DEADZONE) m |= Action.Up;
			if (ly > STICK_DEADZONE) m |= Action.Down;
			const rx = p.axes[2] ?? 0;
			const ry = p.axes[3] ?? 0;
			if (Math.hypot(rx, ry) > AIM_DEADZONE) aim = { x: rx, y: ry };
		}
		if (m !== 0 || aim) this.lastActive = performance.now();
		this.presses |= m & ~this.current;
		this.current = m;
		this.aimVec = aim;
	}

	held(): number {
		return this.current;
	}

	takePresses(): number {
		const p = this.presses;
		this.presses = 0;
		return p;
	}

	aim(): { x: number; y: number } | null {
		return this.aimVec;
	}

	clear(): void {
		this.current = 0;
		this.presses = 0;
		this.aimVec = null;
	}

	destroy(): void {
		window.removeEventListener('gamepaddisconnected', this.onDisconnect);
	}
}
