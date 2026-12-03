# Movement

The authoritative controller is `src/game/player/player.ts`, tuned by `src/game/player/tuning.ts` (Zod-validated; all values TUNABLE). Collision is in `src/engine/physics/kinematic.ts`.

## Coordinate, tick and determinism conventions

Use world units (WU), independent of screen pixels. Starting convention: one authored terrain tile = 1 WU; player body 0.625 WU wide and 1.0 WU tall ([ADR-0003](../decisions/0003-grid-collision-and-body-size.md)). Screen/world conversion belongs to the camera. +X right, +Y down; gravity normally +Y. Use stable IDs for rooms, entities, abilities, materials and save events. Never store screen coordinates as gameplay geometry.

Initial fixed gameplay/physics tick = 120 Hz, material tick = 30 Hz (every fourth gameplay tick). Render with `requestAnimationFrame` interpolation. Tune after profiling; changes must retain consistent gameplay and be versioned. Clamp elapsed real time, cap catch-up steps, pause on hidden tabs rather than simulating seconds in a burst. Do not make damage, jump height, refill, cooldown or puzzle behavior depend on display FPS or wall-clock time. Input commands are sampled/quantized at tick boundaries. Store all gameplay-relevant random state in seeded PRNG streams; no `Math.random`, `Date.now`, unordered async completion or frame-dependent state mutations in simulation. Cosmetic noise may use separate non-gameplay randomness.

Determinism target: identical build/content/version, initial state, seed and tick-indexed inputs produce the same gameplay snapshots on the supported reference implementation. Cross-browser bit-perfect determinism is not promised without explicit testing; use integer/fixed-point fields for material quantities and stable traversal/tie-break order. Do not use shader output as authoritative gameplay state. Worker results commit only at scheduled tick boundaries, with deterministic order and backpressure; never let worker completion order alter outcomes. Record input replays and canonical state hashes (exclude render/audio/UI timestamps).

## Design tuning table (starting values, TUNABLE)

| Parameter                        | Initial value                                                  |
| -------------------------------- | -------------------------------------------------------------- |
| Max run speed                    | 7.5 WU/s                                                       |
| Ground acceleration              | 85 WU/s²                                                       |
| Ground braking                   | 105 WU/s²                                                      |
| Air acceleration                 | 55 WU/s²                                                       |
| Upward gravity                   | 32 WU/s²                                                       |
| Falling gravity                  | 48 WU/s²                                                       |
| Jump impulse                     | 12 WU/s opposite gravity (about 2.25 WU apex before modifiers) |
| Jump release                     | Cap remaining upward velocity to 45% of full impulse           |
| Max falling speed                | 22 WU/s                                                        |
| Coyote time                      | 100 ms / 12 ticks                                              |
| Jump input buffer                | 125 ms / 15 ticks                                              |
| Dash speed/duration              | 20 WU/s for 0.16 s (about 3.2 WU nominal)                      |
| Dash buffer                      | 100 ms                                                         |
| Wall slide cap                   | 3.5 WU/s downward                                              |
| Wall jump impulse                | 7.5 WU/s away, 11 WU/s up                                      |
| Wall jump directional protection | 50 ms maximum, tunable; no long loss of control                |
| Double jump impulse              | 10 WU/s opposite gravity                                       |
| Glide falling speed cap          | 2.5 WU/s, subject to air currents                              |
| Swim speed                       | 4 WU/s, buoyancy/drag tunable                                  |
| Collision skin                   | Replaced by exact cell snapping (ADR-0003)                     |
| Corner correction                | Up to 0.125 WU (1 cell), no teleport through solids            |

Use swept collision or substeps to prevent tunneling. Stable static terrain polygons/AABBs, one-way platforms, moving platform carrying, slopes only if robust and readable. Dynamic material collision exposes occupancy/contour queries to physics; update only dirty chunks. Resolve material solidification near the player safely (no embedding, crushing without warning or invisible floors). Separate damage/contact sensors from movement collision. Use headless movement tests for apex, stopping distance, step-up/one-way behavior, buffering, wall transitions and mixed tick rates. Tune the lab until movement feels sharp on keyboard and touch.

## Movement capability progression

Permanent unlocks never require equipping an element. Seven movement upgrades are the baseline; exact names are provisional.

| ID            | Region         | Capability               | Rules / interactions                                                                                                                                                             |
| ------------- | -------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| base          | Sanctuary      | Run, variable jump, swim | Swim from start, no oxygen timer by default for this artificial creature; hazards still apply.                                                                                   |
| dash          | Foundry        | Burst dash               | Ground/air horizontal burst, one aerial use until stable ground or eligible wall jump; ends against solid surfaces. Not automatically invulnerable.                              |
| wall_grip     | Archives       | Wall grip and wall jump  | Grip marked rough/compatible surfaces, controlled slide, jump away. Eligible wall jumps refresh dash; smooth or hazardous walls may not grip.                                    |
| double_jump   | Expanse        | Second airborne impulse  | One extra jump until landing; no infinite reset from ordinary wall contact.                                                                                                      |
| glide         | Aerium         | Controlled glide         | Hold jump during descent after the appropriate input state; releases instantly. Air currents can sustain lift.                                                                   |
| grapple       | Glass Wastes   | Tether/swing             | Dedicated or contextual action targets visibly compatible anchors in range and line of sight. Release preserves bounded momentum; no arbitrary hooks on decoration.              |
| magnetic_pull | Iron Labyrinth | Magnetic traversal       | Pull to compatible rails/anchors; choose direction/target, cancel freely. Independent of equipped matter power and room power charges.                                           |
| gravity_shift | Inversion      | Gravity traversal        | Rotate/reverse personal gravity at compatible fields/surfaces with clear orientation cues; bounded transition and safe exit. Do not globally invert the entire world by default. |

Default aerial dash and double jump reset only on declared ground/wall events. Grapple release, wall jump, wind lift and magnetism may chain within tested limits; no accidental infinite flight except intentional sustained current traversal. Design speedrunning/sequence breaks when physically valid, but avoid missed mandatory unlocks or irreversible traps. Advanced movement should feel as controllable as early movement, not like a cutscene. Add no movement ability unless it enables new paths and changes ordinary traversal.

## Model (as implemented)

- Fixed 120 Hz ticks. Timers are whole ticks, converted from seconds once per tuning change.
- The X axis is swept before Y. Each axis moves in substeps of at most one cell (1/8 WU), so nothing tunnels. A resting body snaps to exact cell boundaries; multiples of 1/8 are exact in binary floating point, so there is no drift.
- **Step-up:** a grounded body climbs ledges up to 1 cell (`stepUpCells`), which makes rasterised 45° slopes walkable.
- **Corner correction:** when the head clips a ceiling corner, the body nudges up to 1 cell (0.125 WU, `cornerCorrectionCells`) if the nudged path is free.
- **One-way platforms:** a cell flag. They block only bodies whose bottom was at or above the platform top before the step. Hold Down + Jump to drop through.
- **Contacts** (ground, ceiling, walls, grip) come from probing the cell rows and columns adjacent to the exact body edges.

## Implemented behaviour

| Feature               | Rule                                                                                                                            |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Run                   | accel 85, braking 105, air accel 55, air braking 30; overspeed decays at 30                                                     |
| Jump                  | impulse 12, gravity 32 up / 48 down, release keeps 45 % of impulse, fall cap 22                                                 |
| Coyote / buffer       | 0.10 s / 0.125 s                                                                                                                |
| Dash (ability)        | 20 WU/s for 0.16 s; one air use until ground or wall jump; ends on walls; 0.12 s cooldown; exits at 7.5 WU/s                    |
| Wall grip (ability)   | only on `grippable` materials; slide cap 3.5; wall jump 7.5 away / 11 up with 0.05 s protection; refreshes dash                 |
| Double jump (ability) | impulse 10, once per airtime                                                                                                    |
| Glide (ability)       | hold jump after a second jump press while falling; fall cap 2.5                                                                 |
| Swim                  | starts when ≥ 50 % of the body is in liquid; 4 WU/s, accel 30, buoyancy 6; no oxygen timer                                      |
| Ice                   | friction multiplier scales braking fully; acceleration keeps at least 40 % (control first)                                      |
| Attack                | windup 0.06 s, active 0.10 s, recovery 0.14 s; reach 1.1 WU; aim forward / up / down (down only airborne); never locks movement |

## Measured reach envelope

Run `bun scripts/reach-envelope.ts` (synthetic flat room, default tuning). Values from 2026-12-03:

| Measurement                                           | WU                     |
| ----------------------------------------------------- | ---------------------- |
| Full jump apex                                        | 2.30                   |
| Minimum hop apex (1-tick tap)                         | 0.58                   |
| Running full jump: landing distance on flat ground    | 5.19 (0.69 s airborne) |
| Double jump (second press at 0.25 s): apex / distance | 3.53 / 7.19            |
| Ground dash including exit slide                      | 3.40                   |

**Authoring rules derived from it:**

- **Step heights:** 1–2 tiles can be cleared by a jump; 3 tiles cannot without upgrades.
- **Gaps:** 4 tiles or fewer between flat ledges at the same height; 5 is the maximum and not for teaching.
- **Pits:** a pit the player can fall into must be escapable with a 1-tile jump, or have a ramp out. Two-tile escapes are reserved for later areas.
- **Shafts:** never author a 1-tile-wide shaft deeper than 2 tiles. The body (0.625 WU) fits into it and could softlock.

## Open tuning questions

- Feel has been verified headlessly and by scripted browser input only. Keyboard, touch and gamepad still need hands-on tuning (TODO FF-007).
