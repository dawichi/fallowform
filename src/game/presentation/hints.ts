import { Container, Graphics, Text } from 'pixi.js';
import type { DeviceKind } from '../../engine/input/sources';
import type { RoomInstance } from '../world/room-builder';
import { ART } from './room-view';

/**
 * Contextual input hints (docs/design/interface.md): quiet in-world key caps near their
 * markers, adapted to the active device, gone once the action was used.
 */
const LABELS: Record<DeviceKind, Record<string, string>> = {
	keyboard: { Move: 'A  D', Jump: 'Space', Attack: 'J', Dash: 'Shift' },
	gamepad: { Move: 'L-stick', Jump: 'A', Attack: 'X', Dash: 'RB' },
	touch: { Move: 'drag', Jump: 'jump', Attack: 'attack', Dash: 'dash' }
};

const ICONS: Record<string, string> = { Move: '⇆', Jump: '⤒', Attack: '◠', Dash: '»' };

interface Hint {
	action: string;
	x: number;
	y: number;
	root: Container;
	text: Text;
	bg: Graphics;
	alpha: number;
	device: DeviceKind | null;
}

export class HintsView {
	readonly root = new Container();
	private readonly hints: Hint[] = [];

	constructor(room: RoomInstance) {
		this.root.label = `hints:${room.def.id}`;
		for (const m of room.markers) {
			if (m.marker.kind !== 'hint') continue;
			const root = new Container();
			const bg = new Graphics();
			const text = new Text({
				text: '',
				style: { fontFamily: 'ui-rounded, system-ui, sans-serif', fontSize: 22, fill: 0xf3ecd9, fontWeight: '600' },
				resolution: 2
			});
			text.anchor.set(0.5);
			root.addChild(bg, text);
			root.alpha = 0;
			this.root.addChild(root);
			this.hints.push({
				action: m.marker.action,
				x: (room.x0 + m.tx + 0.5) * ART,
				y: (room.y0 + m.ty + 0.5) * ART,
				root,
				text,
				bg,
				alpha: 0,
				device: null
			});
		}
	}

	/**
	 * @param view visible world rectangle (WU); hints are kept inside it so a
	 *   prompt never sits half off-screen on narrow portrait views.
	 */
	update(
		px: number,
		py: number,
		device: DeviceKind,
		demonstrated: ReadonlySet<string>,
		view: { x: number; y: number; w: number; h: number },
		dt: number
	): void {
		for (const h of this.hints) {
			if (h.device !== device) {
				h.device = device;
				h.text.text = `${ICONS[h.action] ?? ''}  ${LABELS[device][h.action] ?? h.action}`;
				const w = h.text.width + 28;
				h.bg
					.clear()
					.roundRect(-w / 2, -20, w, 40, 20)
					.fill({ color: 0x1c211e, alpha: 0.55 })
					.stroke({ color: 0xe8c587, width: 1.5, alpha: 0.6 });
			}
			const dist = Math.hypot(px * ART - h.x, py * ART - h.y) / ART;
			const want = demonstrated.has(h.action) ? 0 : dist < 7 ? 1 : 0;
			h.alpha += (want - h.alpha) * Math.min(1, dt * 4);
			h.root.alpha = h.alpha;
			h.root.visible = h.alpha > 0.01;
			const half = h.bg.width / 2 + 0.3 * ART;
			const minX = view.x * ART + half;
			const maxX = (view.x + view.w) * ART - half;
			h.root.position.set(minX < maxX ? Math.min(maxX, Math.max(minX, h.x)) : h.x, h.y);
		}
	}

	destroy(): void {
		this.root.destroy({ children: true });
	}
}
