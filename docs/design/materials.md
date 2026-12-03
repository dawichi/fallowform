# Materials, reactions and mechanisms

The systemic heart of Fallowform: how matter is represented, simulated and reacted, and how puzzles read it. Values are TUNABLE starting points unless marked MUST. Content and code must follow these contracts: no room-specific chemistry, no fake chains.

## Implementation status (2026-12-03)

| Area               | State                                                                                                                                                                  |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Material registry  | All 25 entries (air + 24) in `content/materials/materials.ts`, validated by `src/content/material-schema.ts`; typed tables in `src/engine/materials/material-table.ts` |
| Grid               | `MaterialGrid`: SoA arrays for material, flags, temperature, mass and integrity at 8 cells/WU per room. Chunks and sleeping are not implemented yet                    |
| Reactions          | R20 (impact + weak stone: crack, then break) plus small-structure collapse (ADR-0006). The rest is pending (TODO FF-001, FF-019)                                       |
| Fields, flow, heat | Not implemented (FF-001)                                                                                                                                               |
| Mechanisms         | Not implemented. Contracts below                                                                                                                                       |
| Hazards            | `contactDamage` (lava, acid) and the hazard cell flag (spikes)                                                                                                         |

## Engine architecture and invariants

A hybrid simulation combines immutable structural terrain, authored reactive terrain/objects, cellular matter and local physical fields. It is deliberately not a whole-world falling-sand simulation. The goal is satisfying emergent physical behavior with controlled progression and browser performance.

### Layers and responsibilities

- **Decorative:** no authoritative collisions/reactions; generated background and non-solid props.
- **Structural:** static collision skeleton, stable boundaries, protected checkpoints and necessary route containment. Cannot be arbitrarily destroyed.
- **Reactive solids:** cellular or object-backed wood, weak rock, glass, ice, organic structures, erodible terrain and breakable supports. Destruction genuinely changes collision and can cascade.
- **Mobile matter:** liquids, gases, granular materials, loose bodies, buoyancy and flow. Model where gameplay needs them; do not simulate entire dormant regions.
- **Fields and mechanisms:** heat, electrical charge, airflow, magnetism, gravity, pressure domains, integrity, growth and chemical effects. Use sparse/optional fields rather than storing everything for every cell.

All instances sharing a material ID follow the same base rules. A reinforced structural variant is a visibly distinct material, not an invisible immunity exception. Puzzle mechanisms subscribe to measured state, not the identity of the last power button pressed. A few constrained authored devices are permitted if their behavior is reusable and explained visually.

### Material representation

Initial grid scale: 8 cells/WU (0.125 WU per cell); chunks 32×32 cells; tune resolution against actual scenes and collision quality. Active domain typical starting budget 256²–512² cells; stress-test larger regions before committing. Use structure-of-arrays typed storage (`Uint8Array` IDs/flags, `Uint16Array` mass/integrity where needed, `Int16Array` temperature, fixed-point velocity/charge fields, optional timers). Use integer mass units (e.g. 0–1024 per cell) with capacity rules, consistent conversion ratios and overflow handling. A 512² grid at 8 bytes/cell is about 2 MiB raw, before buffers and other fields. Do not allocate a JS object per cell or a sprite per cell.

```ts
type MaterialId = number;
interface MaterialDefinition {
	id: string;
	numericId: MaterialId;
	phase: 'solid' | 'granular' | 'liquid' | 'gas';
	density: number;
	capacity: number;
	viscosity: number;
	heatCapacity: number;
	thermalConductivity: number;
	electricalConductivity: number;
	magneticSusceptibility: number;
	ignition?: number;
	melting?: number;
	boiling?: number;
	integrity: number;
	hardness: number;
	corrosionResistance: number;
	flammable: boolean;
	destructible: boolean;
	structural: boolean;
	growth?: { needsWater: boolean; rate: number; maxExtent: number };
	renderStyleId: string;
	audioProfileId: string;
}
```

This is a contract sketch, not a requirement to use an object per cell. Material definitions are validated immutable tables; numeric IDs are stable across save versions or migrated. Normalize and document units. Use abstract temperature values calibrated for gameplay (e.g. water freezes at 0 and boils at 100 on a Celsius-like scale), with hysteresis and energy/mass transfer; not a scientific fluid solver. Keep stable per-material tuning in data. Field signs, bounds and conversion policies must be documented.

### Simulation step and boundaries

Initial deterministic order per material tick:

1. Apply tick-indexed queued player/entity/device commands; add bounded source mass/energy.
2. Apply gravity/force/magnetic fields to eligible cells/bodies; compute movement proposals from a snapshot.
3. Resolve transfers and density swaps in a stable order; conserve mass except explicitly documented sources/sinks/reaction products. Prevent duplication and out-of-bounds writes.
4. Exchange heat and calculate ignition, phase changes and corrosion using deterministic reaction rules; resolve competing proposals with documented priorities. Track combustion fuel and decay, not perpetual fire.
5. Advance gases, growth, electrical propagation, integrity and structural support updates with bounded iterations. Define stable update order for any subpasses and test order-sensitive cases.
6. Evaluate pressure, flow, liquid levels, charge and other device sensors; enqueue actuator effects for a defined subsequent step (no unbounded same-tick feedback loops).
7. Publish collision dirty regions, visual dirty regions, aggregated audio events, gameplay hazards and persistent event candidates. Rebuild only necessary collision masks/contours.

Use source/sink boundaries explicitly: sealed wall, vent, pipe, drain, emitter, adjacent domain portal. Gas cannot magically vanish in a sealed pressure chamber. Open vents may dissipate gas; mass removed is accounted for. Avoid scan-order directional bias using deterministic alternating traversal or double-buffered proposals. Cell writes and neighbor bounds checked; reaction rates capped. Sleeping chunks wake when neighboring activity or a field/source crosses their border. Simulation domains may span adjacent loaded rooms when needed; unloaded room boundaries use documented closures or aggregate mechanisms, not silent leakage. No dependency on real time while offscreen. Simulate only active room(s) and nearby connected domains. Frozen room state and replenishment policy are explicit.

### Liquid, gas, grain and force models

- Liquids flow down local gravity, equalize sideways, displace lighter phases and respond to pressure gradients/forces using bounded transfer amounts. Oil floats above water; acid and lava have different viscosity. Render coherent surfaces from occupancy/mass, not visible square sprites. Water levels and buoyancy must agree with collisions and sensors.
- Gases occupy available volume, rise under normal gravity, diffuse, vent, condense and respond to airflow. Use an abstract pressure metric based on gas mass, temperature and available chamber capacity. Pressure is meaningful only in authored sealed/semi-sealed domains. A chamber sensor should use the same formula everywhere (e.g. normalized `sum(gasMass * absoluteTempFactor) / freeCapacity`, clamped for game balance). Clearly signal leaks and thresholds. No arbitrary counter tied to player inputs.
- Granular matter settles, falls, forms slopes, swaps with liquids where appropriate and moves under forces. Grain angle/viscosity are tunable. Sand/ash/rubble can obstruct or weigh mechanisms, but critical rooms provide reset paths.
- Heat exchange is bounded by conductivity, capacity and available energy; phase transformations consume/release an abstract latent energy budget to avoid flicker. Combustion requires fuel and allowed oxidizing context (air by default; submerged fire suppressed). Produce ash/smoke/heat and reduce integrity. A wind field may spread weak fire or extinguish sufficiently strong/exposed flame, using globally defined thresholds.
- Charge travels through bounded conductive networks (connected cells/objects), decays and triggers terminals. Avoid unbounded graph searches; use incremental connectivity or capped flood fill. Do not let decorative glow imply conductivity. Electricity is an energy field, not a solid material.
- Magnetism acts on tagged susceptible solids/rigid objects; generic water is not magnetic. Use capped vector fields and stable collision handling. Gravity fields rotate local acceleration for tagged matter and objects; define priority/blending at overlaps; no infinite velocities or impossible reorientation at room exits.
- Growth uses compatible substrate and water, follows deterministic growth paths and limits its extent; creates real climbable/solid vines where authored. Corrosion depletes a finite reactive quantity and reduces susceptible material integrity; resistant materials and byproducts keep rules readable.

## Canonical material registry

The following 24 entries are the initial full-world design vocabulary, not all mandatory implementation in milestone one. Air/empty is ID 0; fire, electricity, magnetism and gravity are states/fields, not inventory materials. Keep IDs stable. Concrete thresholds, colors and coefficients belong in validated data; below values are qualitative defaults.

|   # | ID               | Phase     | Properties and role                                                                                |
| --: | ---------------- | --------- | -------------------------------------------------------------------------------------------------- |
|   0 | air              | gas/empty | Default void; supports normal combustion; ventable                                                 |
|   1 | structural_stone | solid     | Immutable structural skeleton; noncombustible, resistant                                           |
|   2 | weak_stone       | solid     | Erodible/crackable, corrodible; breaks into rubble                                                 |
|   3 | ceramic          | solid     | Heat-resistant, electrically insulating; object/character shell                                    |
|   4 | wood             | solid     | Combustible, destructible; ash/smoke                                                               |
|   5 | vegetation       | solid     | Growth-compatible, combustible, consumes water                                                     |
|   6 | fungus           | solid     | Living, spores, moisture responsive, combustible                                                   |
|   7 | water            | liquid    | Flows, freezes, boils, extinguishes; simplified conductor                                          |
|   8 | ice              | solid     | Low friction, melts; brittle under thermal shock                                                   |
|   9 | steam            | gas       | Rises, pressurizes, condenses, transports heat                                                     |
|  10 | oil              | liquid    | Floats on water, viscous, flammable                                                                |
|  11 | lava             | liquid    | Hot, viscous, cools to basalt, hazardous                                                           |
|  12 | basalt           | solid     | Cooled lava; strong, may crack if thermally shocked                                                |
|  13 | sand             | granular  | Falls, piles, moves with wind, fuses at extreme heat                                               |
|  14 | ash              | granular  | Light combustion residue; can clog filters, wind dispersible                                       |
|  15 | rubble           | granular  | Heavy broken rock/structure fragments; weight-bearing where stable                                 |
|  16 | iron             | solid     | Conductive, magnetic, corrodes, movable object variants                                            |
|  17 | copper           | solid     | Conductive, not meaningfully magnetic; corrodes slowly                                             |
|  18 | glass            | solid     | Brittle, insulating, cracks/shatters; transparent                                                  |
|  19 | crystal          | solid     | Stores/transmits charge, emits resonance; may fracture                                             |
|  20 | acid             | liquid    | Corrosive, hazardous, diluted by water in this abstract world                                      |
|  21 | smoke            | gas       | Combustion byproduct, drifts, ventable, visibility effects limited                                 |
|  22 | spores           | gas       | Fungal byproduct, transported by air, germination on substrate                                     |
|  23 | wax              | solid     | Melts/softens with heat, solidifies when cool, combustible; represent molten state with phase flag |
|  24 | inert_slag       | granular  | Nonreactive residue from corrosion/melt debris; finite reaction product                            |

This is 24 non-air materials. Additional reaction intermediates may use flags/fields instead of proliferating IDs. Optional gameplay simplifications (water conducts; ice/lava do not by default; acid dilution creates a benign low-concentration mixture) are rules of the fictional world, not claims about real chemistry. Avoid obscure chemistry that players cannot predict.

## Reaction catalog

Implement reactions in a central typed registry. Each record specifies stable ID, inputs, optional field thresholds, eligible phases, priority, rate, mass/energy deltas, outputs, visual/audio event, tests and optional simulation domain restriction. Symmetric contact pairs resolve once; field interactions are not necessarily symmetric. Unlisted pairs are inert with respect to chemistry but still participate in movement/heat/field rules as appropriate. Do not silently introduce special reactions in room scripts. All cases below are the initial canonical design; calibrate numerical thresholds in labs and record intentional simplifications.

| ID  | Trigger                               | Outcome / constraint                                                |
| --- | ------------------------------------- | ------------------------------------------------------------------- |
| R01 | Heat + ice                            | Melts to water at phase threshold                                   |
| R02 | Cold + water                          | Freezes to solid ice, safe collision update                         |
| R03 | Heat + water                          | Evaporates to steam with latent energy cost                         |
| R04 | Cold + steam                          | Condenses to water                                                  |
| R05 | Steam + cool surface                  | Condensation droplets, heat exchange                                |
| R06 | Heat + wood                           | Ignites when fuel, temperature and air conditions allow             |
| R07 | Burning wood                          | Reduces integrity; ash, smoke and heat                              |
| R08 | Heat + oil                            | Ignites surface; finite fuel                                        |
| R09 | Burning oil                           | Smoke, heat, residue; burns until depleted/cooled                   |
| R10 | Oil + water                           | Density separation; oil floats, no automatic mixing                 |
| R11 | Water + ordinary fire                 | Absorbs heat and suppresses flame when sufficient                   |
| R12 | Cold + fire                           | Extinguishes below sustained combustion threshold                   |
| R13 | Lava + water                          | Steam plus cooling/solidifying lava; bounded exchange               |
| R14 | Cold + lava                           | Crust/basalt formation                                              |
| R15 | Hot lava + wood                       | Heat transfer and ignition if conditions met                        |
| R16 | Hot lava + ice                        | Melt and possibly boil water through normal phases                  |
| R17 | Extreme heat + sand                   | Fuses into glass when sustained and sufficient                      |
| R18 | Thermal shock + glass                 | Integrity loss, fractures and bounded shards                        |
| R19 | Impact + glass                        | Breaks above hardness threshold                                     |
| R20 | Impact + weak stone                   | Cracks, then rubble above threshold                                 |
| R21 | Thermal shock + basalt                | Crack, optional rubble if threshold met                             |
| R22 | Heat + vegetation                     | Ignition; ash/smoke and destroyed growth                            |
| R23 | Heat + fungus                         | Ignition/wilt; stop spore production                                |
| R24 | Growth + moist vegetation             | New vine segments, consumes water                                   |
| R25 | Growth + moist fungus                 | Bounded growth, spore release                                       |
| R26 | Spores + moist compatible substrate   | Bounded germination, consumes spore/water quantity                  |
| R27 | Cold + vegetation                     | Dormancy/wilt if prolonged; reversible where appropriate            |
| R28 | Force + steam                         | Redirect flow, change pressure distribution                         |
| R29 | Force + smoke/spores                  | Disperse or redirect gas                                            |
| R30 | Force + sand/ash                      | Displace grains based on strength/density                           |
| R31 | Force + fire                          | Spread toward fuel at moderate flow; suppress at strong flow        |
| R32 | Force + loose rubble                  | Move if impulse exceeds resistance                                  |
| R33 | Charge + water                        | Conductive region, contact hazard while energized                   |
| R34 | Charge + iron/copper                  | Conduct along connected components, decay                           |
| R35 | Charge + crystal                      | Store/transmit; glow and release by defined capacity                |
| R36 | Charge + insulating ceramic           | No conduction; visible termination                                  |
| R37 | Charge + oil/glass                    | No default conduction; preserve predictable insulation              |
| R38 | High charge + fragile crystal         | Overload/fracture at visible threshold                              |
| R39 | Magnetism + iron                      | Attraction/repulsion, collision-aware motion                        |
| R40 | Magnetism + copper/stone/water        | No magnetic force by default; negative-case test                    |
| R41 | Acid + iron                           | Integrity loss; inert slag and consumed acid                        |
| R42 | Acid + copper                         | Slower corrosion; bounded products                                  |
| R43 | Acid + weak stone                     | Erosion; rubble/slag, acid depletion                                |
| R44 | Acid + vegetation/fungus              | Damage/wilt; consumed acid                                          |
| R45 | Acid + water                          | Dilution lowers corrosive concentration; mass accounted             |
| R46 | Acid + structural stone/ceramic/glass | Resistant by default; visible material distinction                  |
| R47 | Heat + wax                            | Softens/melts, flows in molten state                                |
| R48 | Cold + molten wax                     | Solidifies; safe collision update                                   |
| R49 | Heat + wax fuel                       | Combustion if ignition/air requirements met                         |
| R50 | Gravity field + loose matter          | Reorient bounded acceleration within field                          |
| R51 | Gravity field + structural terrain    | No effect on immutable skeleton                                     |
| R52 | Pressure + weakened barrier           | Break only if force exceeds visible integrity threshold             |
| R53 | Weight + loose grains/objects         | Apply mass to plate/support, not decorative particle count          |
| R54 | Support integrity reaches zero        | Attached reactive object releases/collapses; safe bounded fragments |
| R55 | Water source / reservoir outlet       | Refill/flow at declared finite rate and capacity                    |
| R56 | Vent / drain + compatible phase       | Remove/transfer accounted mass to declared destination              |

Not all rows are chemical transformations; this catalog intentionally includes physical rules and explicit inert cases, so content authors know both what happens and what does not. Central tests must cover each row, conservation where applicable, boundary conditions, repeated ticks and chain reactions. Important chains: fire → melted ice → water → extinguished fire; heat → steam → pressure → piston; water → charge conduction → actuator; acid → support failure → falling mass → pressure plate; growth → vine → traversal; force/gravity → redirected liquid → float switch. Compose rules; never fake a chain with arbitrary timed animation.

## Mechanisms and puzzle contracts

A mechanism is an authored entity with typed sensors, outputs, thresholds, persistence and a clear visual state. Sensors sample actual simulation state; actuators emit commands. Use stable IDs and data-driven wiring. Add hysteresis, bounded rates and debounce where needed. Define whether outputs latch, follow the signal, or require manual reset. Avoid arbitrary wiring that has no visible physical explanation.

| Mechanism                 | Input / output                                                                                |
| ------------------------- | --------------------------------------------------------------------------------------------- |
| Pressure valve / piston   | Gas pressure in defined chamber → opens passage or moves platform                             |
| Float switch              | Measured liquid level → gate, pump or lift                                                    |
| Thermal lock              | Temperature above/below threshold for required ticks → movement/latch                         |
| Conductive terminal       | Charge from connected material → power bus, gate, rail or lift                                |
| Turbine                   | Directional flow across blades → energy or mechanical rotation                                |
| Weight plate              | Actual supported mass → actuator                                                              |
| Reservoir, fountain, pump | Bounded source/storage and transfer rate → water or other material                            |
| Heater/cooler             | Fixed, visible energy source/sink; optionally controlled by bus                               |
| Vent, pipe, drain         | Transfer/dissipate matching phase across explicit ports                                       |
| Breakable support         | Integrity reaches zero → release attached platform, barrier or load                           |
| Growth anchor             | Compatible substrate and water → climbable/solid vine                                         |
| Magnetic rail / latch     | Magnetic force and target material → bounded motion or latch                                  |
| Corrosive filter          | Concentration/integrity → passage or changed flow                                             |
| Gravity anchor            | Bounded field selection/rotation → reoriented traversal or material domain                    |
| Restoration node          | Local or global compatible charge pool → bounded refill                                       |
| Safe reset terminal       | Restore declared temporary room state and local puzzle budget; preserve permanent progression |

Example contracts (illustrative TypeScript):

```ts
interface MechanismDefinition {
	id: string;
	kind: string; // discriminated union in implementation
	bounds: Rect;
	sensors: SensorDefinition[];
	outputs: ActuatorDefinition[];
	persistence: 'temporary' | 'latched' | 'permanent';
	resetPolicy: string;
	renderAssetId: string;
}
```

### Puzzle design patterns

- **Steam gate:** a pool below a sealed chamber; heating via player, existing furnace or redirected hot matter produces steam. At pressure threshold a piston opens a route. Condensation and leaks are real. Once the main gate is solved, a latch can persist. Refill and reset are reachable from both sides.
- **Ice bridge:** a cold pulse freezes the water surface into valid collision; a late player may instead glide/grapple across or use a movable platform. Thawing is signaled and cannot strand the player irreversibly.
- **Burnable bridge:** burn the supports and allow the remaining structure to collapse; it might create a lower route, drop a weight onto a plate or reveal a shortcut. Temporary vs permanent destruction is deliberately authored.
- **Conductive reservoir:** direct charge through water or create a metal bridge to energize a terminal; water can be moved by force or gravity. Provide safe grounding/insulation and time for traversal.
- **Growth route:** use an irrigation source and growth to create a vine; fire can destroy it, water can regrow it. Later double jump/glide/grapple can bypass part of the climb.
- **Sand filter:** move grains away from a vent or onto a weight plate, or heat a supported pile into glass. The visible cause/effect must be consistent; avoid hidden mass thresholds.
- **Corrosion budget:** few single-use catalytic refill nodes, finite local activations, clear puzzle constraints and a whole-room reset. Reserve this type for a minority of authored challenges.
- **Magnetic rail:** rearrange iron masses to redirect machinery or create a path; magnetic traversal provides a separate shortcut option.
- **Inversion chamber:** change local acceleration to direct a fluid into an otherwise unreachable inlet while retaining predictable player gravity rules.
- **Origin cascade:** combine several rules in one machine; alternative chains may satisfy the same final sensor, but the solution space remains legible.

Teach a mechanic through a safe demonstration, then ask for a deliberate use, then combine with another mechanic. Prefer environmental affordances over instructions. Never require obscure trial-and-error without feedback. Multiple solutions are the norm; constrained puzzles are exceptional, explain their resource limits and must have resets. Mandatory rooms should be solvable by the abilities normally available on arrival; optional endgame bypasses should be rewarding. Maintain regression tests for intended and alternative solutions.
