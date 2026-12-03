import { StateHasher } from '../../engine/core/hash';
import { approach, sign } from '../../engine/core/math';
import { Action, type ActionEdges } from '../../engine/input/actions';
import { type Body, moveX, moveY, probeContacts, type SolidQuery, YHit } from '../../engine/physics/kinematic';
import type { MovementTuning } from './tuning';

/** Movement abilities (docs/design/movement.md). Unlocks are permanent and never equipped. */
export type MovementAbility =
	| 'dash'
	| 'wall_grip'
	| 'double_jump'
	| 'glide'
	| 'grapple'
	| 'magnetic_pull'
	| 'gravity_shift';

export interface PlayerEnvironment extends SolidQuery {
	/** Fraction (0..1) of the body's cells occupied by liquid. */
	liquidFraction(body: Body): number;
	/** Surface friction multiplier for the ground cell (1 = normal, ice ≈ 0.12). */
	frictionAt(cx: number, cy: number): number;
}

export type PlayerEventKind =
	| 'jump'
	| 'double_jump'
	| 'wall_jump'
	| 'land'
	| 'dash'
	| 'dash_end'
	| 'attack'
	| 'enter_water'
	| 'exit_water'
	| 'hurt';

export interface PlayerEvent {
	kind: PlayerEventKind;
	tick: number;
	/** Magnitude hint (e.g. landing speed) for presentation. */
	value: number;
}

interface TickTimers {
	coyote: number;
	jumpBuffer: number;
	dashBuffer: number;
	dashCooldown: number;
	wallJumpLock: number;
	invulnerable: number;
}

export enum AttackPhase {
	None = 0,
	Windup = 1,
	Active = 2,
	Recovery = 3
}

/** Converted tick-based tuning, computed once per tuning change. */
interface TickTuning {
	coyote: number;
	jumpBuffer: number;
	dashTicks: number;
	dashBuffer: number;
	dashCooldown: number;
	wallJumpLock: number;
	attackWindup: number;
	attackActive: number;
	attackRecovery: number;
	invulnerable: number;
}

/** Slippery ground reduces braking fully but keeps acceleration responsive. */
const ICE_ACCEL_FLOOR = 0.4;
/** Knockback applied by damage (WU/s, TUNABLE). */
const HURT_KNOCKBACK_X = 6;
const HURT_KNOCKBACK_Y = 8;

/**
 * The Fragment's authoritative kinematic state. Pure simulation: no DOM,
 * rendering or wall-clock time. Presentation reads `PlayerView` snapshots and
 * `events`.
 */
export class Player {
	readonly body: Body;
	vx = 0;
	vy = 0;
	facing: 1 | -1 = 1;
	grounded = false;
	inWater = false;
	/** -1/1 while sliding on a wall, 0 otherwise. */
	wallSlide: -1 | 0 | 1 = 0;
	dashTicks = 0;
	dashDir: -1 | 1 = 1;
	airDashAvailable = true;
	airJumpUsed = false;
	jumpCutAvailable = false;
	gliding = false;
	glideArmed = false;
	wallJumpDir: -1 | 0 | 1 = 0;
	attackPhase: AttackPhase = AttackPhase.None;
	attackTicks = 0;
	/** Attack aim: 0 forward, -1 up, 1 down. */
	attackAim: -1 | 0 | 1 = 0;
	attackSerial = 0;
	integrity = 5;
	maxIntegrity = 5;
	readonly timers: TickTimers = {
		coyote: 0,
		jumpBuffer: 0,
		dashBuffer: 0,
		dashCooldown: 0,
		wallJumpLock: 0,
		invulnerable: 0
	};
	readonly abilities = new Set<MovementAbility>();
	events: PlayerEvent[] = [];
	private tt: TickTuning;
	private dt: number;

	constructor(
		private tuning: MovementTuning,
		tickRate: number,
		x: number,
		y: number
	) {
		this.dt = 1 / tickRate;
		this.tt = convert(tuning, tickRate);
		this.body = { x, y, w: tuning.bodyWidth, h: tuning.bodyHeight };
	}

	setTuning(t: MovementTuning, tickRate: number): void {
		this.tuning = t;
		this.dt = 1 / tickRate;
		this.tt = convert(t, tickRate);
		this.body.w = t.bodyWidth;
		this.body.h = t.bodyHeight;
	}

	get tuningValues(): Readonly<MovementTuning> {
		return this.tuning;
	}

	get isInvulnerable(): boolean {
		return this.timers.invulnerable > 0;
	}

	has(a: MovementAbility): boolean {
		return this.abilities.has(a);
	}

	/** Places the player at a safe position with zeroed transient state. */
	teleport(x: number, y: number): void {
		this.body.x = x;
		this.body.y = y;
		this.vx = 0;
		this.vy = 0;
		this.dashTicks = 0;
		this.gliding = false;
		this.wallSlide = 0;
		this.attackPhase = AttackPhase.None;
	}

	/**
	 * Applies discrete damage from a source at world x `fromX` (docs/design/combat.md).
	 * Ignored while invulnerable. Knocks the body up and away so contact can
	 * always be escaped; never zeroes control. Returns true if damage landed.
	 */
	hurt(tick: number, amount: number, fromX: number): boolean {
		if (this.timers.invulnerable > 0 || this.integrity <= 0) return false;
		this.integrity = Math.max(0, this.integrity - amount);
		this.timers.invulnerable = this.tt.invulnerable;
		const away = this.body.x + this.body.w / 2 >= fromX ? 1 : -1;
		this.vx = away * HURT_KNOCKBACK_X;
		this.vy = -HURT_KNOCKBACK_Y;
		this.dashTicks = 0;
		this.gliding = false;
		this.wallSlide = 0;
		this.emit('hurt', tick, amount);
		return true;
	}

	/** Restores full integrity (restoration chambers, respawn). */
	heal(): void {
		this.integrity = this.maxIntegrity;
	}

	update(tick: number, input: ActionEdges, env: PlayerEnvironment): void {
		const t = this.tuning;
		const tt = this.tt;
		const dt = this.dt;
		this.events.length = 0;
		const timers = this.timers;
		for (const k of Object.keys(timers) as (keyof TickTimers)[]) if (timers[k] > 0) timers[k]--;

		const left = input.held(Action.Left);
		const right = input.held(Action.Right);
		let dir: -1 | 0 | 1 = left === right ? 0 : right ? 1 : -1;
		const up = input.held(Action.Up);
		const down = input.held(Action.Down);
		if (input.pressed(Action.Jump)) timers.jumpBuffer = tt.jumpBuffer;
		if (input.pressed(Action.Dash)) timers.dashBuffer = tt.dashBuffer;

		// Wall-jump directional protection: briefly ignore input back toward the wall.
		if (timers.wallJumpLock > 0 && dir !== 0 && dir === -this.wallJumpDir) dir = 0;
		if (dir !== 0 && this.dashTicks === 0 && this.attackPhase === AttackPhase.None) this.facing = dir;

		// Water state.
		const liquid = env.liquidFraction(this.body);
		const wasInWater = this.inWater;
		this.inWater = liquid >= 0.5;
		if (this.inWater !== wasInWater) this.emit(this.inWater ? 'enter_water' : 'exit_water', tick, liquid);

		// Attack (independent of movement; never locks movement).
		this.updateAttack(tick, input, up, down);

		// Dash start.
		if (
			timers.dashBuffer > 0 &&
			this.has('dash') &&
			this.dashTicks === 0 &&
			timers.dashCooldown === 0 &&
			(this.grounded || this.airDashAvailable || this.inWater)
		) {
			timers.dashBuffer = 0;
			this.dashDir = dir !== 0 ? dir : this.facing;
			this.facing = this.dashDir;
			this.dashTicks = tt.dashTicks;
			if (!this.grounded && !this.inWater) this.airDashAvailable = false;
			this.gliding = false;
			this.wallSlide = 0;
			this.emit('dash', tick, this.dashDir);
		}

		if (this.dashTicks > 0) {
			this.vx = this.dashDir * t.dashSpeed;
			this.vy = 0;
		} else if (this.inWater) {
			this.updateSwim(dir, up, down, input);
		} else {
			this.updateRunAndGravity(dir, input, env);
		}

		// Jump resolution (ground/coyote > wall > double jump).
		if (timers.jumpBuffer > 0 && this.dashTicks === 0) {
			if (this.inWater) {
				// Leaping out of a water surface uses the swim boost (handled in updateSwim).
			} else if (this.grounded || timers.coyote > 0) {
				const dropThrough = down && this.grounded && this.onPlatformOnly(env);
				if (dropThrough) {
					this.body.y += 2 / 8;
					timers.jumpBuffer = 0;
				} else {
					this.vy = -t.jumpImpulse;
					this.startJump('jump', tick);
				}
			} else if (this.has('wall_grip') && this.touchingGripWall(env) !== 0) {
				const side = this.touchingGripWall(env);
				this.vx = -side * t.wallJumpAway;
				this.vy = -t.wallJumpUp;
				this.wallJumpDir = -side as -1 | 1;
				this.facing = this.wallJumpDir;
				timers.wallJumpLock = tt.wallJumpLock;
				this.airDashAvailable = true;
				this.wallSlide = 0;
				this.startJump('wall_jump', tick);
			} else if (this.has('double_jump') && !this.airJumpUsed) {
				this.airJumpUsed = true;
				this.vy = -t.doubleJumpImpulse;
				this.startJump('double_jump', tick);
				this.glideArmed = true;
			} else if (input.pressed(Action.Jump)) {
				this.glideArmed = true;
			}
		}

		// Variable jump height.
		if (this.jumpCutAvailable && !input.held(Action.Jump)) {
			this.jumpCutAvailable = false;
			const cap = -t.jumpImpulse * t.jumpReleaseFactor;
			if (this.vy < cap) this.vy = cap;
		}
		if (this.vy >= 0) this.jumpCutAvailable = false;
		if (!input.held(Action.Jump)) this.glideArmed = false;

		// Integrate position.
		const wasGrounded = this.grounded;
		const fallSpeed = this.vy;
		const hitWall = moveX(env, this.body, this.vx * dt, {
			stepUp: this.grounded || this.dashTicks > 0 ? t.stepUpCells : 0
		});
		if (hitWall) {
			this.vx = 0;
			if (this.dashTicks > 0) this.endDash(tick);
		}
		const yHit = moveY(env, this.body, this.vy * dt, {
			dropThrough: false,
			cornerCorrection: this.vy < 0 ? t.cornerCorrectionCells : 0
		});
		if (yHit !== YHit.None) this.vy = 0;

		if (this.dashTicks > 0) {
			this.dashTicks--;
			if (this.dashTicks === 0) this.endDash(tick);
		}

		// Contacts after movement.
		const c = probeContacts(env, this.body);
		this.grounded = c.ground && this.vy >= 0;
		if (this.grounded) {
			timers.coyote = tt.coyote;
			this.airDashAvailable = true;
			this.airJumpUsed = false;
			this.gliding = false;
			this.glideArmed = false;
			this.wallSlide = 0;
			if (!wasGrounded) this.emit('land', tick, fallSpeed);
		}

		// Wall slide: airborne, falling, pushing into a grippable wall.
		this.wallSlide = 0;
		if (!this.grounded && !this.inWater && this.dashTicks === 0 && this.has('wall_grip') && this.vy >= 0) {
			if (dir === -1 && c.gripLeft) this.wallSlide = -1;
			else if (dir === 1 && c.gripRight) this.wallSlide = 1;
		}
		if (this.wallSlide !== 0) {
			this.gliding = false;
			this.facing = -this.wallSlide as -1 | 1;
		}
	}

	private updateRunAndGravity(dir: -1 | 0 | 1, input: ActionEdges, env: PlayerEnvironment): void {
		const t = this.tuning;
		const dt = this.dt;
		const friction = this.grounded ? this.groundFriction(env) : 1;
		const target = dir * t.maxRunSpeed;
		if (this.grounded) {
			if (dir === 0) this.vx = approach(this.vx, 0, t.groundBraking * friction * dt);
			else if (Math.abs(this.vx) > t.maxRunSpeed && sign(this.vx) === dir)
				this.vx = approach(this.vx, target, t.overspeedDecel * friction * dt);
			else if (sign(this.vx) === -dir) this.vx = approach(this.vx, target, t.groundBraking * friction * dt);
			else this.vx = approach(this.vx, target, t.groundAccel * Math.max(friction, ICE_ACCEL_FLOOR) * dt);
		} else if (dir === 0) {
			this.vx = approach(this.vx, 0, t.airBraking * dt);
		} else if (Math.abs(this.vx) > t.maxRunSpeed && sign(this.vx) === dir) {
			this.vx = approach(this.vx, target, t.overspeedDecel * dt);
		} else {
			this.vx = approach(this.vx, target, t.airAccel * dt);
		}

		const g = this.vy < 0 ? t.gravityUp : t.gravityDown;
		this.vy = Math.min(this.vy + g * dt, t.maxFallSpeed);

		this.gliding = this.has('glide') && this.glideArmed && input.held(Action.Jump) && this.vy > 0 && !this.grounded;
		if (this.gliding && this.vy > t.glideFallCap) this.vy = approach(this.vy, t.glideFallCap, t.gravityDown * 2 * dt);
		if (this.wallSlide !== 0 && this.vy > t.wallSlideCap) this.vy = t.wallSlideCap;
	}

	private updateSwim(dir: -1 | 0 | 1, up: boolean, down: boolean, input: ActionEdges): void {
		const t = this.tuning;
		const dt = this.dt;
		const vdir = up === down ? 0 : up ? -1 : 1;
		this.vx = approach(this.vx, dir * t.swimSpeed, t.swimAccel * dt);
		if (vdir !== 0) this.vy = approach(this.vy, vdir * t.swimSpeed, t.swimAccel * dt);
		else this.vy = approach(this.vy, -t.buoyancy * 0.15, t.buoyancy * dt);
		// Jump while at the surface leaps out.
		if (this.timers.jumpBuffer > 0 && input.held(Action.Jump) && this.vy <= 0.5) {
			this.vy = -t.jumpImpulse * 0.85;
			this.timers.jumpBuffer = 0;
			this.jumpCutAvailable = true;
		}
		this.gliding = false;
		this.airDashAvailable = true;
		this.airJumpUsed = false;
	}

	private updateAttack(tick: number, input: ActionEdges, up: boolean, down: boolean): void {
		const tt = this.tt;
		if (this.attackPhase === AttackPhase.None) {
			if (input.pressed(Action.Attack)) {
				this.attackPhase = AttackPhase.Windup;
				this.attackTicks = tt.attackWindup;
				this.attackAim = up ? -1 : down && !this.grounded ? 1 : 0;
				this.attackSerial++;
				this.emit('attack', tick, this.attackAim);
				if (this.attackTicks === 0) {
					this.attackPhase = AttackPhase.Active;
					this.attackTicks = tt.attackActive;
				}
			}
			return;
		}
		this.attackTicks--;
		if (this.attackTicks > 0) return;
		if (this.attackPhase === AttackPhase.Windup) {
			this.attackPhase = AttackPhase.Active;
			this.attackTicks = tt.attackActive;
		} else if (this.attackPhase === AttackPhase.Active) {
			this.attackPhase = AttackPhase.Recovery;
			this.attackTicks = tt.attackRecovery;
		} else {
			this.attackPhase = AttackPhase.None;
		}
	}

	private startJump(kind: PlayerEventKind, tick: number): void {
		this.timers.jumpBuffer = 0;
		this.timers.coyote = 0;
		this.grounded = false;
		this.jumpCutAvailable = true;
		this.emit(kind, tick, this.vy);
	}

	private endDash(tick: number): void {
		this.dashTicks = 0;
		this.timers.dashCooldown = this.tt.dashCooldown;
		if (Math.abs(this.vx) > this.tuning.dashExitSpeed) this.vx = sign(this.vx) * this.tuning.dashExitSpeed;
		this.emit('dash_end', tick, 0);
	}

	private touchingGripWall(env: SolidQuery): -1 | 0 | 1 {
		const c = probeContacts(env, this.body);
		if (c.gripLeft) return -1;
		if (c.gripRight) return 1;
		return 0;
	}

	private onPlatformOnly(env: SolidQuery): boolean {
		return probeContacts(env, this.body).groundIsPlatform;
	}

	private groundFriction(env: PlayerEnvironment): number {
		const c = probeContacts(env, this.body);
		if (!c.ground) return 1;
		return env.frictionAt(c.groundCellX, c.groundCellY);
	}

	private emit(kind: PlayerEventKind, tick: number, value: number): void {
		this.events.push({ kind, tick, value });
	}

	hashInto(h: StateHasher): void {
		h.f64(this.body.x).f64(this.body.y).f64(this.vx).f64(this.vy);
		h.u32(this.facing + 1)
			.bool(this.grounded)
			.bool(this.inWater)
			.u32(this.wallSlide + 1)
			.u32(this.dashTicks)
			.bool(this.airDashAvailable)
			.bool(this.airJumpUsed)
			.bool(this.gliding)
			.u32(this.attackPhase)
			.u32(this.attackTicks)
			.u32(this.integrity);
		for (const k of Object.keys(this.timers).sort() as (keyof TickTimers)[]) h.u32(this.timers[k]);
	}

	hash(): string {
		const h = new StateHasher();
		this.hashInto(h);
		return h.digest();
	}
}

function convert(t: MovementTuning, rate: number): TickTuning {
	const r = (s: number): number => Math.round(s * rate);
	return {
		coyote: r(t.coyoteSeconds),
		jumpBuffer: r(t.jumpBufferSeconds),
		dashTicks: Math.max(1, r(t.dashSeconds)),
		dashBuffer: r(t.dashBufferSeconds),
		dashCooldown: r(t.dashCooldownSeconds),
		wallJumpLock: r(t.wallJumpProtectionSeconds),
		attackWindup: r(t.attackWindupSeconds),
		attackActive: Math.max(1, r(t.attackActiveSeconds)),
		attackRecovery: r(t.attackRecoverySeconds),
		invulnerable: r(t.invulnerableSeconds)
	};
}
