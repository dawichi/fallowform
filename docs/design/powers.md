# Material powers and resources

Eight material powers are acquired in the world. Each is a deterministic operation on matter, never a room-specific key. Movement abilities are in [movement.md](movement.md); materials and reactions are in [materials.md](materials.md).

**Status:** schemas and implementation are pending (TODO FF-019, M3). Resource-policy data shapes are listed below.

## Powers

Powers are explicit deterministic operations on the world, never room-specific magic keys. Apply directional or targeted bounded fields; effects fall off with distance and have readable anticipation and feedback. Expose range, intensity, duration and cooldown as data. Use a single shared power action, a quick selection UI, optional direct bindings, and consistent aiming (mouse, stick, touch). Ordinary movement remains available while a power is selected or empty.

| ID        | Unlock          | Primary operation                                | Default resource                                | Example applications                                                          |
| --------- | --------------- | ------------------------------------------------ | ----------------------------------------------- | ----------------------------------------------------------------------------- |
| heat      | Foundry         | Add thermal energy                               | Unlimited, intensity/recovery limited           | Ignite wood/oil, melt ice, boil water, soften wax, heat mechanisms            |
| cold      | Expanse         | Remove thermal energy                            | Unlimited, intensity/recovery limited           | Freeze water, condense steam, extinguish fire, brittle structures             |
| growth    | Mycelium        | Stimulate compatible organisms                   | Renewable charge over time                      | Grow vines, absorb water, bridge gaps, bind rubble                            |
| force     | Aerium          | Directional impulse/airflow                      | Unlimited, intensity/recovery limited           | Move gas, sand, loose objects, alter flame propagation, drive turbines        |
| charge    | Resonant Depths | Inject electrical charge                         | Unlimited pulse with cooldown                   | Energize circuits, water, metal, crystals; disrupt constructs                 |
| magnetism | Iron Labyrinth  | Attract/repel susceptible objects                | Renewable charge over time                      | Move iron blocks, actuate mechanisms, rearrange conductive paths              |
| corrosion | Verdigris Mire  | Deposit bounded corrosive effect                 | Limited charges, restore at compatible stations | Dissolve susceptible metal/weak stone, clear reactive barriers, redirect acid |
| gravity   | Inversion       | Bounded local field acting on susceptible matter | Limited charges, restore at compatible stations | Redirect loose solids/liquids, alter mechanisms, combine with momentum        |

Initial tuning: range 5 WU, area radius 1–1.5 WU, heat/cold sustained pulses at 10 Hz with a short recovery after prolonged use; force/charge discrete bursts with 0.4–0.8 s cooldown; growth/magnetism recharge over 3–6 s when not active; corrosion 3 charges and gravity 2 charges per checkpoint/refill cycle. These are starting values only. Avoid mana grinding or global consumable depletion for mandatory puzzles. Power selection and recharge states are visible, with accessible non-color cues. Cooldowns only count active game ticks, not hidden-tab wall time.

## Local resource puzzles

Support resource policies as data: `unlimited`, `cooldown`, `regenerating`, `charges`, `roomBudget`. Global limited powers have renewable restoration chambers and enough safe opportunities to replenish. A constrained room can provide a temporary bounded charge pool or amplifier with single-use stations, separate from globally acquired powers. Explicitly show available activations, consumed stations, whether the room is constrained and how to reset. Do not secretly remove already learned movement powers.

Example: a corrosion chamber provides one initial catalytic charge and three single-use restoration nodes. Use one activation to remove a support, another to release a reservoir, another to open a passage; optional creative alternatives are welcome. Local amplifiers or mechanisms require locally sourced charge, not the player's normal unlimited power, when the puzzle genuinely needs a fixed budget. Avoid arbitrary restrictions that contradict visual rules. If a necessary charge is wasted, the player can reset the whole puzzle from a safe accessible control (or return to a checkpoint). Never require consumables that can be permanently exhausted. Local charge pools and restoration-node states reset together. A local puzzle budget cannot be exported to other rooms or exploited to duplicate permanent charges.

## Aiming and combat integration

Heat/cold operate on target volume, not on all objects in range through walls. Force applies directional impulse; charge traverses conductive connections; growth needs compatible substrate/water; corrosion consumes its own reactive amount; gravity affects opted-in matter domains and entities. Every power must have a clear physical tell and a distinct sound. Apply the same material properties to enemy components where sensible. Basic attack works independently of power resources. Limit sustained beam inputs for touch comfort; offer hold/toggle options and forgiving aim assistance that never changes underlying puzzle rules.
