import { Action } from './actions';
import type { InputSource } from './sources';

/** Default keyboard bindings by `KeyboardEvent.code` (docs/design/interface.md, provisional). */
export const DEFAULT_KEY_BINDINGS: Readonly<Record<string, number>> = {
	KeyA: Action.Left,
	ArrowLeft: Action.Left,
	KeyD: Action.Right,
	ArrowRight: Action.Right,
	KeyW: Action.Up,
	ArrowUp: Action.Up,
	KeyS: Action.Down,
	ArrowDown: Action.Down,
	Space: Action.Jump,
	KeyZ: Action.Jump,
	ShiftLeft: Action.Dash,
	ShiftRight: Action.Dash,
	KeyC: Action.Dash,
	KeyJ: Action.Attack,
	KeyX: Action.Attack,
	KeyK: Action.Power,
	KeyQ: Action.PowerPrev,
	KeyE: Action.PowerNext,
	KeyR: Action.Traverse,
	KeyF: Action.Interact,
	Tab: Action.Map,
	Escape: Action.Pause
};

/** Keyboard adapter. Listens on `window`; prevents defaults only for bound keys. */
export class KeyboardSource implements InputSource {
	lastActive = -1;
	private down = new Map<string, number>();
	private presses = 0;
	private readonly onDown = (e: KeyboardEvent): void => {
		const a = this.bindings[e.code];
		if (a === undefined || !this.enabled()) return;
		if (isEditable(e.target)) return;
		e.preventDefault();
		this.lastActive = performance.now();
		if (e.repeat) return;
		this.down.set(e.code, a);
		this.presses |= a;
	};
	private readonly onUp = (e: KeyboardEvent): void => {
		this.down.delete(e.code);
	};
	private readonly onBlur = (): void => this.clear();

	constructor(
		private readonly bindings: Readonly<Record<string, number>> = DEFAULT_KEY_BINDINGS,
		private readonly enabled: () => boolean = () => true
	) {
		window.addEventListener('keydown', this.onDown);
		window.addEventListener('keyup', this.onUp);
		window.addEventListener('blur', this.onBlur);
	}

	held(): number {
		let m = 0;
		for (const a of this.down.values()) m |= a;
		return m;
	}

	takePresses(): number {
		const p = this.presses;
		this.presses = 0;
		return p;
	}

	clear(): void {
		this.down.clear();
		this.presses = 0;
	}

	destroy(): void {
		window.removeEventListener('keydown', this.onDown);
		window.removeEventListener('keyup', this.onUp);
		window.removeEventListener('blur', this.onBlur);
	}
}

function isEditable(t: EventTarget | null): boolean {
	if (!(t instanceof HTMLElement)) return false;
	return t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT';
}
