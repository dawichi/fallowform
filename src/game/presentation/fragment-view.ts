import { Container, Graphics } from 'pixi.js';
import { AttackPhase, type Player, type PlayerEvent } from '../player/player';
import { ART } from './room-view';

/**
 * The Fragment (docs/design/art-bible.md): floating ceramic shell, two side shards, two lower
 * fragments and an amber core. Pure presentation: reads interpolated player
 * state and events; pieces follow procedural pose targets through springs.
 * Geometry is in art units with the origin at the centre of the feet.
 */
interface Piece {
	g: Graphics;
	x: number;
	y: number;
	r: number;
	vx: number;
	vy: number;
	vr: number;
}

interface PoseTarget {
	x: number;
	y: number;
	r: number;
}

const SHELL = 0xeae2cc;
const SHELL_SHADE = 0xc9bda0;
const SHELL_DARK = 0x2c2a2e;
const SHARD = 0xddd3b8;
const CORE = 0xf4b860;
const CORE_HOT = 0xffe6b0;
const SPRING_DT = 1 / 240;
/** Fixed scatter directions for shell, front/back shards and lower fragments. */
const SCATTER_ANGLES = [-Math.PI / 2, -0.4, Math.PI + 0.4, 0.5, Math.PI - 0.5];

export class FragmentView {
	readonly root = new Container();
	private readonly flip = new Container();
	private readonly glow = new Graphics();
	private readonly core = new Graphics();
	private readonly shell: Piece;
	private readonly sideBack: Piece;
	private readonly sideFront: Piece;
	private readonly lowBack: Piece;
	private readonly lowFront: Piece;
	private readonly arc = new Graphics();
	private t = 0;
	private squash = 0;
	private squashV = 0;
	private burst = 0;
	private coreFlash = 0;
	private facing = 1;
	private lean = 0;
	private runPhase = 0;

	constructor(private readonly reducedMotion: () => boolean) {
		this.shell = piece(drawShell());
		this.sideBack = piece(drawShard(0.9));
		this.sideFront = piece(drawShard(1));
		this.lowBack = piece(drawLow(0.9));
		this.lowFront = piece(drawLow(1));
		this.drawCore();
		this.flip.addChild(
			this.glow,
			this.sideBack.g,
			this.lowBack.g,
			this.core,
			this.shell.g,
			this.lowFront.g,
			this.sideFront.g
		);
		this.root.addChild(this.flip, this.arc);
		this.root.label = 'fragment';
	}

	onEvents(events: readonly PlayerEvent[]): void {
		for (const e of events) {
			switch (e.kind) {
				case 'land':
					this.squashV -= Math.min(9, 2 + e.value * 0.45);
					break;
				case 'jump':
				case 'wall_jump':
					this.squashV += 6;
					this.coreFlash = Math.max(this.coreFlash, 0.5);
					break;
				case 'double_jump':
					this.burst = 1;
					this.coreFlash = 1;
					break;
				case 'dash':
					this.coreFlash = 1;
					break;
				case 'attack':
					this.coreFlash = Math.max(this.coreFlash, 0.6);
					break;
				case 'hurt':
					// Short flash and displacement, no screen shake (docs/design/art-bible.md).
					this.coreFlash = 1;
					for (const [i, pc] of this.pieces().entries()) {
						pc.vx += (i % 2 === 0 ? -1 : 1) * 160;
						pc.vy -= 120;
					}
					break;
				default:
					break;
			}
		}
	}

	private pieces(): Piece[] {
		return [this.shell, this.sideFront, this.sideBack, this.lowFront, this.lowBack];
	}

	/** Death scatters the pieces; restoration starts them scattered so they converge. */
	onDeath(): void {
		for (const [i, pc] of this.pieces().entries()) {
			const a = SCATTER_ANGLES[i] ?? 0;
			pc.vx += Math.cos(a) * 420;
			pc.vy += Math.sin(a) * 420 - 120;
			pc.vr += (i % 2 === 0 ? 1 : -1) * 14;
		}
	}

	onRestored(): void {
		for (const [i, pc] of this.pieces().entries()) {
			const a = SCATTER_ANGLES[i] ?? 0;
			pc.x = Math.cos(a) * 70;
			pc.y = -30 + Math.sin(a) * 70;
			pc.vx = 0;
			pc.vy = 0;
			pc.r = (i % 2 === 0 ? 1 : -1) * 2;
		}
		this.coreFlash = 1;
		this.burst = 1;
	}

	/**
	 * @param x feet-centre position in WU (interpolated)
	 * @param y feet position in WU (interpolated)
	 * @param restoring 0 while alive; 1 → 0 across the death/restoration sequence
	 */
	update(p: Player, x: number, y: number, dt: number, restoring = 0): void {
		const reduced = this.reducedMotion();
		this.t += dt;
		this.root.position.set(x * ART, y * ART);
		if (p.dashTicks === 0 || p.facing !== this.facing) this.facing = p.facing;
		this.flip.scale.x = this.facing;

		// Squash spring (cosmetic only; never delays input).
		for (let i = 0, n = Math.min(30, Math.ceil(dt / SPRING_DT)); i < n; i++) {
			const h = dt / n;
			this.squashV += (-90 * this.squash - 14 * this.squashV) * h;
			this.squash += this.squashV * h;
		}
		this.burst = Math.max(0, this.burst - dt * 3.2);
		this.coreFlash = Math.max(0, this.coreFlash - dt * 3);

		const speed = Math.abs(p.vx);
		const dashing = p.dashTicks > 0;
		const air = !p.grounded && !p.inWater;
		const targetLean = dashing
			? 0.32
			: p.grounded
				? Math.min(0.22, speed * 0.028)
				: Math.max(-0.2, Math.min(0.2, p.vy * -0.01));
		this.lean += (targetLean - this.lean) * Math.min(1, dt * 14);
		if (p.grounded && speed > 0.5) this.runPhase += dt * (6 + speed * 1.6);

		const bob = reduced ? 0 : Math.sin(this.t * 2.6) * 1.6;
		const sq = Math.max(-0.35, Math.min(0.35, this.squash * 0.06));
		const rise = air ? Math.max(-1, Math.min(1, -p.vy / 14)) : 0;
		const fan = p.gliding ? 1 : this.burst;
		const grip = p.wallSlide !== 0;

		// Base pose (facing right; x forward, y down; origin at feet centre).
		const coreY = -30 + bob - sq * 10;
		const run = p.grounded && speed > 0.5 ? Math.sin(this.runPhase) : 0;
		const run2 = p.grounded && speed > 0.5 ? Math.cos(this.runPhase) : 0;
		const fallDrift = air && p.vy > 0 ? Math.min(1, p.vy / 18) : 0;

		const shell: PoseTarget = {
			x: 3 + this.lean * 10 + (dashing ? 6 : 0),
			y: coreY - 15 + sq * 4 - fallDrift * 3 + rise * -2,
			r: this.lean * 0.9 + (grip ? -0.15 : 0)
		};
		const sideFront: PoseTarget = {
			x: 17 + fan * 12 + (dashing ? -10 : 0) + (grip ? 4 : 0),
			y: coreY + 2 + fan * -6 - fallDrift * 6 + run2 * 1.5,
			r: 0.3 + fan * 0.8 + (grip ? 0.9 : 0)
		};
		const sideBack: PoseTarget = {
			x: -16 - fan * 12 + (dashing ? -14 : 0),
			y: coreY + 1 + fan * -6 - fallDrift * 7 - run2 * 1.5,
			r: -0.3 - fan * 0.8
		};
		const lowFront: PoseTarget = {
			x: 7 + run * 6 + (dashing ? -12 : 0),
			y: -6 - Math.max(0, run) * 4 - fallDrift * 8 + sq * 3 + (air ? -4 : 0),
			r: 0.1 + run * 0.2
		};
		const lowBack: PoseTarget = {
			x: -7 - run * 6 + (dashing ? -20 : 0),
			y: -6 - Math.max(0, -run) * 4 - fallDrift * 9 + sq * 3 + (air ? -5 : 0),
			r: -0.1 - run * 0.2
		};
		if (p.inWater) {
			shell.r = this.lean * 0.5;
			lowFront.x -= 6;
			lowBack.x -= 8;
		}

		if (restoring > 0) {
			// Scattered pieces drift and settle while the core dims.
			const spread = 46 + (1 - restoring) * 18;
			for (const [i, t] of [shell, sideFront, sideBack, lowFront, lowBack].entries()) {
				const a = SCATTER_ANGLES[i] ?? 0;
				t.x = Math.cos(a) * spread;
				t.y = -24 + Math.sin(a) * spread * 0.6 + (1 - restoring) * 18;
				t.r = (i % 2 === 0 ? 1 : -1) * (1 - restoring) * 1.5;
			}
		}

		const k = restoring > 0 ? 60 : reduced ? 900 : 520;
		const damp = restoring > 0 ? 10 : reduced ? 60 : 34;
		// Fixed substeps keep the explicit springs stable at any frame rate.
		const n = Math.min(30, Math.ceil(dt / SPRING_DT));
		const h = dt / Math.max(1, n);
		for (let i = 0; i < n; i++) {
			step(this.shell, shell, h, k * 1.4, damp * 1.2);
			step(this.sideFront, sideFront, h, k, damp);
			step(this.sideBack, sideBack, h, k * 0.8, damp * 0.9);
			step(this.lowFront, lowFront, h, k, damp);
			step(this.lowBack, lowBack, h, k * 0.8, damp * 0.9);
		}
		for (const pc of [this.shell, this.sideFront, this.sideBack, this.lowFront, this.lowBack]) {
			pc.g.position.set(pc.x, pc.y);
			pc.g.rotation = pc.r;
		}

		this.core.position.set(this.lean * 4, coreY);
		const pulse = reduced ? 0 : Math.sin(this.t * 3.1) * 0.04;
		this.core.scale.set(1 + pulse + this.coreFlash * 0.18);
		this.glow.position.copyFrom(this.core.position);
		const dim = restoring > 0 ? 0.25 + (1 - restoring) * 0.4 : 1;
		this.core.alpha = dim;
		this.glow.alpha = (0.55 + this.coreFlash * 0.45 + pulse) * dim;
		this.glow.scale.set(1 + this.coreFlash * 0.4);

		this.drawArc(p);
		// Brief flicker while invulnerable after damage.
		this.root.alpha = restoring === 0 && p.isInvulnerable && Math.floor(this.t * 20) % 2 === 0 ? 0.55 : 1;
	}

	private drawCore(): void {
		const g = this.glow;
		g.clear();
		for (let i = 5; i >= 1; i--) g.circle(0, 0, 6 + i * 4).fill({ color: CORE, alpha: 0.035 * (6 - i) });
		g.blendMode = 'add';
		const c = this.core;
		c.clear();
		c.circle(0, 0, 7).fill(CORE);
		c.circle(-1.5, -1.5, 3.5).fill(CORE_HOT);
	}

	private drawArc(p: Player): void {
		const g = this.arc;
		g.clear();
		if (p.attackPhase === AttackPhase.None || p.attackPhase === AttackPhase.Windup) return;
		const active = p.attackPhase === AttackPhase.Active;
		const reach = p.tuningValues.attackReach * ART;
		const a = active ? 0.95 : 0.35;
		const dir = p.attackAim;
		const f = p.facing;
		// Crescent: outer arc + inner arc, oriented by aim.
		const base = dir === -1 ? -Math.PI / 2 : dir === 1 ? Math.PI / 2 : f === 1 ? 0 : Math.PI;
		const cx = dir === 0 ? f * 6 : 0;
		const cy = dir === -1 ? -40 : dir === 1 ? -14 : -30;
		const R = reach * (active ? 0.95 : 1.05);
		const spread = 1.05;
		g.moveTo(cx + Math.cos(base - spread) * R * 0.35, cy + Math.sin(base - spread) * R * 0.35);
		g.arc(cx, cy, R, base - spread, base + spread);
		g.arc(
			cx + Math.cos(base) * R * 0.25,
			cy + Math.sin(base) * R * 0.25,
			R * 0.78,
			base + spread * 0.92,
			base - spread * 0.92,
			true
		);
		g.closePath();
		g.fill({ color: CORE_HOT, alpha: a * 0.85 });
		g.arc(cx, cy, R, base - spread * 0.9, base + spread * 0.9).stroke({ color: 0xffffff, width: 2.5, alpha: a });
	}
}

function piece(g: Graphics): Piece {
	return { g, x: 0, y: -30, r: 0, vx: 0, vy: 0, vr: 0 };
}

function step(p: Piece, t: PoseTarget, dt: number, k: number, c: number): void {
	p.vx += (k * (t.x - p.x) - c * p.vx) * dt;
	p.vy += (k * (t.y - p.y) - c * p.vy) * dt;
	p.vr += (k * (t.r - p.r) - c * p.vr) * dt;
	p.x += p.vx * dt;
	p.y += p.vy * dt;
	p.r += p.vr * dt;
}

/** Asymmetric dome with a narrow dark aperture facing forward. */
function drawShell(): Graphics {
	const g = new Graphics();
	const outline = [-19, 8, -21, -2, -16, -12, -6, -18, 6, -18, 15, -13, 21, -4, 20, 6, 12, 10, -10, 10];
	g.poly(outline).fill(SHELL);
	// Underside shade band.
	g.poly([-19, 8, -10, 10, 12, 10, 20, 6, 19, 3, 10, 6, -10, 6, -18, 4]).fill(SHELL_SHADE);
	// Narrow aperture (the "eye"), forward-facing.
	g.poly([8, -6, 17, -4, 16, -1, 7, -2]).fill(SHELL_DARK);
	// Split-ring inlay: the civilisation's recurring motif.
	g.moveTo(-5 + Math.cos(Math.PI * 0.15) * 5, -5 + Math.sin(Math.PI * 0.15) * 5);
	g.arc(-5, -5, 5, Math.PI * 0.15, Math.PI * 0.85).stroke({ color: 0xd4a85a, width: 1.4 });
	g.moveTo(-5 + Math.cos(Math.PI * 1.15) * 5, -5 + Math.sin(Math.PI * 1.15) * 5);
	g.arc(-5, -5, 5, Math.PI * 1.15, Math.PI * 1.85).stroke({ color: 0xd4a85a, width: 1.4 });
	return g;
}

function drawShard(s: number): Graphics {
	const g = new Graphics();
	g.poly([0, -7 * s, 4 * s, -2 * s, 3 * s, 6 * s, -2 * s, 7 * s, -4 * s, 0]).fill(SHARD);
	g.poly([3 * s, 6 * s, -2 * s, 7 * s, -3 * s, 3 * s, 2 * s, 3 * s]).fill(SHELL_SHADE);
	return g;
}

function drawLow(s: number): Graphics {
	const g = new Graphics();
	g.poly([-5 * s, -3 * s, 0, -5 * s, 5 * s, -3 * s, 5 * s, 3 * s, 0, 5 * s, -5 * s, 3 * s]).fill(SHARD);
	g.poly([-5 * s, 1 * s, 5 * s, 1 * s, 5 * s, 3 * s, 0, 5 * s, -5 * s, 3 * s]).fill(SHELL_SHADE);
	return g;
}
