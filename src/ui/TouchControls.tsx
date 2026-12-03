import { type PointerEvent, useEffect, useRef, useState } from 'react';
import type { GameRuntime, UiSnapshot } from '../app/game-runtime';
import { Action } from '../engine/input/actions';

const DEAD_X = 14;
const DEAD_Y = 30;
const RADIUS = 56;

/**
 * On-screen controls (docs/design/interface.md): a floating movement pad on the left and
 * large action buttons on the right. Each pointer owns its own actions, so
 * thumbs never release each other. Shown on touch devices or after the first
 * touch.
 */
export function TouchControls({ runtime, snapshot }: { runtime: GameRuntime; snapshot: UiSnapshot }) {
	const [coarse, setCoarse] = useState(
		() => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
	);
	useEffect(() => {
		const onTouch = (): void => setCoarse(true);
		window.addEventListener('touchstart', onTouch, { once: true, passive: true });
		return () => window.removeEventListener('touchstart', onTouch);
	}, []);
	if (!coarse && snapshot.device !== 'touch') return null;
	return (
		<div className="touch-layer">
			<MovePad runtime={runtime} />
			<div className="touch-actions">
				{snapshot.abilities.includes('dash') && (
					<ActionButton runtime={runtime} action={Action.Dash} label="Dash" className="btn-dash">
						<path d="M4 12h11M11 6l6 6-6 6" />
					</ActionButton>
				)}
				<ActionButton runtime={runtime} action={Action.Attack} label="Attack" className="btn-attack">
					<path d="M6 18c6-1 10-5 12-12" />
					<path d="M9 19c5-2 8-5 10-9" />
				</ActionButton>
				<ActionButton runtime={runtime} action={Action.Jump} label="Jump" className="btn-jump">
					<path d="M12 18V6M6 11l6-6 6 6" />
				</ActionButton>
			</div>
		</div>
	);
}

function ActionButton({
	runtime,
	action,
	label,
	className,
	children
}: {
	runtime: GameRuntime;
	action: number;
	label: string;
	className: string;
	children: React.ReactNode;
}) {
	const [down, setDown] = useState(false);
	const start = (e: PointerEvent<HTMLButtonElement>): void => {
		e.preventDefault();
		runtime.touch.set(e.pointerId, action);
		capture(e.currentTarget, e.pointerId);
		setDown(true);
	};
	const end = (e: PointerEvent<HTMLButtonElement>): void => {
		runtime.touch.set(e.pointerId, 0);
		setDown(false);
	};
	return (
		<button
			type="button"
			aria-label={label}
			className={`touch-button ${className}${down ? ' is-down' : ''}`}
			onPointerDown={start}
			onPointerUp={end}
			onPointerCancel={end}
			onLostPointerCapture={end}
			onContextMenu={(e) => e.preventDefault()}
		>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				{children}
			</svg>
		</button>
	);
}

function MovePad({ runtime }: { runtime: GameRuntime }) {
	const origin = useRef<{ id: number; x: number; y: number } | null>(null);
	const [knob, setKnob] = useState<{ ox: number; oy: number; dx: number; dy: number } | null>(null);

	const update = (e: PointerEvent<HTMLDivElement>): void => {
		const o = origin.current;
		if (!o || o.id !== e.pointerId) return;
		let dx = e.clientX - o.x;
		let dy = e.clientY - o.y;
		const len = Math.hypot(dx, dy);
		if (len > RADIUS) {
			// Floating origin: drag the base along so reversing is instant.
			o.x += (dx / len) * (len - RADIUS);
			o.y += (dy / len) * (len - RADIUS);
			dx = e.clientX - o.x;
			dy = e.clientY - o.y;
		}
		let a = 0;
		if (dx < -DEAD_X) a |= Action.Left;
		if (dx > DEAD_X) a |= Action.Right;
		if (dy < -DEAD_Y) a |= Action.Up;
		if (dy > DEAD_Y) a |= Action.Down;
		runtime.touch.set(e.pointerId, a);
		const rect = e.currentTarget.getBoundingClientRect();
		setKnob({ ox: o.x - rect.left, oy: o.y - rect.top, dx, dy });
	};

	const end = (e: PointerEvent<HTMLDivElement>): void => {
		if (origin.current?.id !== e.pointerId) return;
		origin.current = null;
		runtime.touch.set(e.pointerId, 0);
		setKnob(null);
	};

	return (
		<div
			className="move-pad"
			role="presentation"
			onPointerDown={(e) => {
				if (origin.current) return;
				e.preventDefault();
				capture(e.currentTarget, e.pointerId);
				origin.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
				update(e);
			}}
			onPointerMove={update}
			onPointerUp={end}
			onPointerCancel={end}
			onLostPointerCapture={end}
		>
			{knob ? (
				<div className="pad-base" style={{ left: knob.ox, top: knob.oy }}>
					<div className="pad-knob" style={{ transform: `translate(${knob.dx}px, ${knob.dy}px)` }} />
				</div>
			) : (
				<div className="pad-hint" aria-hidden="true">
					<svg viewBox="0 0 48 24" aria-hidden="true">
						<path d="M10 12h28M16 6l-6 6 6 6M32 6l6 6-6 6" />
					</svg>
				</div>
			)}
		</div>
	);
}

/** Pointer capture keeps a thumb's action while it slides; it can fail for already-ended pointers. */
function capture(el: Element, pointerId: number): void {
	try {
		el.setPointerCapture(pointerId);
	} catch {
		// Pointer already released or synthetic: the press still counts.
	}
}
