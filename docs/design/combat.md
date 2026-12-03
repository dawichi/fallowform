# Combat, enemies, health and rewards

Combat supports exploration; it is not the main focus. **Status:** basic attack, integrity, hazards, death and restoration are implemented (see [architecture](../architecture.md)). Enemies and bosses are pending (TODO FF-015).

### Player combat

The Fragment has a short-range energy arc from the start; no sword or item equip prerequisite. It can attack while grounded, airborne or moving, and face/aim based on input. Core moves retain responsiveness during attacks. Damage hitboxes, hurtboxes, active frames, cooldown and visual effects are distinct. Start with a short windup (roughly 60 ms), active period 100 ms, recovery 140 ms, tune against playtesting. Repeating an attack respects recovery; movement can remain available. Enemy attacks telegraph before active contact; avoid offscreen instant hits and animation-locked death traps.

Initial health = five integrity points, with discrete damage and hidden upgrades. Ordinary damage = one point, major telegraphed hits may be more; tune later. Initial post-hit invulnerability 0.75 s; avoid repeated per-cell damage events. Aggregate hazard damage at defined intervals, communicate contact and allow escape. Dash is not automatically an invulnerable dodge; add invulnerability only if playtesting justifies a specific ability. Do not rely on invulnerability for mandatory traversal.

Use deterministic attack events, line-of-sight checks, enemy state machines and material responses. Environmental damage can affect enemies as well as the player. A metal crawler conducts charge, an organic creature can ignite, an ice shell melts, and flying foes can be displaced by force. Resistances belong to material components or clearly visible armor, not hidden immunities. Bosses may have bespoke phase sequences using shared systems, but never arbitrary power-button gates disguised as physics.

### Enemy behavior modules

Reusable modules: idle, patrol, investigate, pursue, retreat, charge, jump, wall crawl, fly, swim, shoot, shield, spawn, telegraph, recover, react to field, seek cover, return home. Compose data-defined archetypes with stable finite state machines; no runtime AI model. Bound pathfinding and projectiles, avoid spawning damage outside the camera, and test on portrait. Provide spatial queries and activation ranges. Avoid grinding; most normal enemies should fall to a few well-executed attacks or clever material interactions.

Initial 24 archetypes (names/designs provisional):

| Region          | Archetypes                                                                                         |
| --------------- | -------------------------------------------------------------------------------------------------- |
| Sanctuary       | Bark Skitter (wood patrol/charge), Ceramic Scout (ground hop/arc)                                  |
| Foundry         | Cinder Mite (hot contact/retreat), Furnace Drone (ranged heat), Slag Ram (heavy charge)            |
| Archives        | Silt Swimmer (water pursuit), Valve Crawler (metal/cling)                                          |
| Expanse         | Frost Shell (ice armor), Shard Hopper (telegraphed leaps)                                          |
| Mycelium        | Spore Bulb (stationary release), Root Strider (growth/charge)                                      |
| Aerium          | Sail Wisp (wind-susceptible flight), Turbine Sentinel (gust/projectile)                            |
| Resonant Depths | Relay Drone (charge transfer), Crystal Lurker (pulse/ambush)                                       |
| Glass Wastes    | Dune Burrower (sand emergence), Glass Mantis (brittle fast attacker)                               |
| Iron Labyrinth  | Ferric Crawler (magnetic metal), Rail Guardian (rail charge), Gear Swarm (small coordinated units) |
| Verdigris Mire  | Acid Drifter (liquid hazard), Corroded Husk (weak armor)                                           |
| Inversion       | Inverted Sentry (gravity transitions)                                                              |
| Origin          | Core Custodian (combined fields, phase-dependent defenses)                                         |

A region may reuse appropriate archetypes from its neighbors, with visual and physical variants grounded in the same behavior. Do not create two dozen independent AI engines. Test damage timing, material reaction cases, death/reset, offscreen activation and accessibility.

### Bosses and guardians

Six major encounters are the starting target, with six optional/minor guardians. Boss fights should teach/test physical understanding and precise movement, not require attrition. Design arena escape/checkpoint and resource restoration. Provide readable attack silhouettes, fair recovery and alternate strategies where sensible. Mandatory major encounters are on the intended progression spine after the associated unlock; ability acquisition cannot be permanently blocked by consuming a resource. Optional guardians reward exploration and upgrades rather than mandatory lore or ability flags. A boss defeat may power a physically visible mechanism or remove an obstacle; never lock the entire world behind arbitrary kill flags without narrative/mechanical context.

| Major encounter  | Region         | Design hypothesis                                                                     |
| ---------------- | -------------- | ------------------------------------------------------------------------------------- |
| Furnace Heart    | Foundry        | Cool/redirect hot flows, dodge charges, attack exposed components; dash available     |
| Reservoir Keeper | Archives       | Water level and pressure alter arena; wall grip and heat enable alternatives          |
| Fungal Crown     | Mycelium       | Growth and combustion shape routes; clear attack telegraphs and safe replenishment    |
| Storm Loom       | Aerium         | Wind currents, glide and force create movement opportunities                          |
| Ferric Colossus  | Iron Labyrinth | Conductive/magnetic components, moving armor and bounded grapple/pull routes          |
| Origin Custodian | Origin         | Multi-system final encounter; movement, charge, heat/cold, local fields, restore core |

Optional/minor guardian concepts: Sanctuary Root Sentinel, Expanse Ice Bell, Resonant Tuning Fork, Glass Dune Warden, Verdigris Catalytic Husk, Inversion Gyre. Names, attacks and exact counts are tunable. Provide rematch/debug tools only if inexpensive; no requirement for boss rush.

### Death, checkpoints and rewards

Restoration chambers heal, refill eligible global charges, commit save and become fast travel destinations when unlocked. Death returns to the last activated safe checkpoint, preserves permanent progression and restores temporary hazards/puzzle state as needed. No currency drop, XP, permanent item loss or corpse retrieval. Permanent world changes must never cause a checkpoint to become lethal. Provide a quick retry, short restoration animation and pause/reset controls. Restarting a room does not grant permanent upgrades again.

Rewards: permanent movement/material abilities, discrete max-integrity upgrades, optional mechanical modifiers (e.g. modest dash range, faster recharge or tether stability), map discoveries, shortcuts, lore and striking vistas. Modifiers must not be required for mandatory traversal, and validators should account for their maximum capabilities where relevant. No leveling, randomized equipment or crafting. Accessibility assists can reduce incoming damage, extend input buffers or simplify aiming; they must never break core simulation or penalize save progress. One balanced default difficulty.
