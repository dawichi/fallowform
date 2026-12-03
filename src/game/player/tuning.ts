import { z } from 'zod';

/**
 * Movement tuning (docs/design/movement.md). All values are TUNABLE starting points in WU
 * and seconds; timers are converted to whole ticks at load. Changing a value
 * changes gameplay: update the movement tests and docs/design/movement.md.
 */
export const MovementTuningSchema = z
	.object({
		bodyWidth: z.number().positive(),
		bodyHeight: z.number().positive(),
		maxRunSpeed: z.number().positive(),
		groundAccel: z.number().positive(),
		groundBraking: z.number().positive(),
		airAccel: z.number().positive(),
		airBraking: z.number().positive(),
		/** Deceleration applied when above max speed in the input direction. */
		overspeedDecel: z.number().positive(),
		gravityUp: z.number().positive(),
		gravityDown: z.number().positive(),
		jumpImpulse: z.number().positive(),
		/** Fraction of jumpImpulse kept when jump is released early. */
		jumpReleaseFactor: z.number().min(0).max(1),
		maxFallSpeed: z.number().positive(),
		coyoteSeconds: z.number().min(0),
		jumpBufferSeconds: z.number().min(0),
		dashSpeed: z.number().positive(),
		dashSeconds: z.number().positive(),
		dashBufferSeconds: z.number().min(0),
		dashCooldownSeconds: z.number().min(0),
		/** Speed kept along the dash direction when the dash ends. */
		dashExitSpeed: z.number().min(0),
		wallSlideCap: z.number().positive(),
		wallJumpAway: z.number().positive(),
		wallJumpUp: z.number().positive(),
		wallJumpProtectionSeconds: z.number().min(0).max(0.05),
		doubleJumpImpulse: z.number().positive(),
		glideFallCap: z.number().positive(),
		swimSpeed: z.number().positive(),
		swimAccel: z.number().positive(),
		buoyancy: z.number().min(0),
		stepUpCells: z.number().int().min(0).max(3),
		cornerCorrectionCells: z.number().int().min(0).max(2),
		attackWindupSeconds: z.number().min(0),
		attackActiveSeconds: z.number().positive(),
		attackRecoverySeconds: z.number().min(0),
		attackReach: z.number().positive(),
		invulnerableSeconds: z.number().min(0)
	})
	.strict();

export type MovementTuning = z.infer<typeof MovementTuningSchema>;

export const DEFAULT_TUNING: MovementTuning = MovementTuningSchema.parse({
	// 5 × 8 cells: exact cell multiples keep resting positions exact (see ADR-0003).
	bodyWidth: 0.625,
	bodyHeight: 1.0,
	maxRunSpeed: 7.5,
	groundAccel: 85,
	groundBraking: 105,
	airAccel: 55,
	airBraking: 30,
	overspeedDecel: 30,
	gravityUp: 32,
	gravityDown: 48,
	jumpImpulse: 12,
	jumpReleaseFactor: 0.45,
	maxFallSpeed: 22,
	coyoteSeconds: 0.1,
	jumpBufferSeconds: 0.125,
	dashSpeed: 20,
	dashSeconds: 0.16,
	dashBufferSeconds: 0.1,
	dashCooldownSeconds: 0.12,
	dashExitSpeed: 7.5,
	wallSlideCap: 3.5,
	wallJumpAway: 7.5,
	wallJumpUp: 11,
	wallJumpProtectionSeconds: 0.05,
	doubleJumpImpulse: 10,
	glideFallCap: 2.5,
	swimSpeed: 4,
	swimAccel: 30,
	buoyancy: 6,
	stepUpCells: 1,
	cornerCorrectionCells: 1,
	attackWindupSeconds: 0.06,
	attackActiveSeconds: 0.1,
	attackRecoverySeconds: 0.14,
	attackReach: 1.1,
	invulnerableSeconds: 0.75
});
