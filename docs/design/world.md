# World

## Continuous world, room seams

Rooms are authored rectangles at integer world positions. Neighbouring rooms share edges, and doorways are open tiles on both sides of a seam. The world reads collision across seams, so players walk between rooms without loading screens or teleports ([ADR-0004](../decisions/0004-continuous-world-with-room-seams.md)). The active room switches when the body centre crosses a boundary; the room and every touching neighbour stay loaded.

`bun run validate:content` checks:

- schemas;
- non-overlapping rooms;
- **seam reciprocity:** an open edge tile must face an open tile in the neighbour (an error otherwise; an opening onto no room is a warning);
- reachability of every non-laboratory room from the start room;
- unique marker ids;
- the 12-zone world graph below.

## Room authoring

- Layout: one character per WU.

  | Characters | Meaning                                               |
  | ---------- | ----------------------------------------------------- |
  | `#`        | structural stone                                      |
  | `/` `\`    | slopes                                                |
  | `=`        | ceramic one-way platform                              |
  | `^`        | spikes (hazard; lower 5/8 of the tile, non-grippable) |
  | `e`        | ceramic                                               |
  | `r`        | weak stone                                            |
  | `w`        | wood                                                  |
  | `v`        | vegetation                                            |
  | `f`        | fungus                                                |
  | `~`        | water                                                 |
  | `i`        | ice                                                   |
  | `o`        | oil                                                   |
  | `L`        | lava                                                  |
  | `b`        | basalt                                                |
  | `s`        | sand                                                  |
  | `a`        | ash                                                   |
  | `u`        | rubble                                                |
  | `M`        | iron                                                  |
  | `C`        | copper                                                |
  | `g`        | glass                                                 |
  | `c`        | crystal                                               |
  | `A`        | acid                                                  |
  | `x`        | wax                                                   |

  The full legend is in `src/game/world/legend.ts`.
- Markers: `P` spawn and `K` checkpoint are built in. Room-declared markers cover `hint`, `prop` (`restoration_ring`, `great_ring`, `light_shaft`, `roots`), `breakable` and `pickup`. Props and hints may repeat a char; other marker ids must be unique.
- Author from the measured reach envelope ([movement.md](movement.md)). Leave 2 rows of ground below the main floor (more wastes portrait screen space) and avoid escapable-only-by-max-jump pits.

## Current rooms

| Room                  | Position  | Size    | Purpose                                                                                                                                                                                                                           |
| --------------------- | --------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sanctuary-awakening` | (0, 0)    | 52 × 18 | Teach. Restoration alcove and ring, 1-tile jump step, 1-deep pit, weak-stone wall (two hits) in a low corridor, tall vista with an unreachable ceramic ledge, exit east                                                           |
| `sanctuary-garden`    | (52, 0)   | 44 × 18 | Connect. A 2-tile spike strip after the doorway (the first hazard, after jump is taught), pool, vegetation, wooden one-way platform, hanging pillar, high ledges for later abilities; east exit currently leads nowhere (warning) |
| `lab-movement`        | (−400, 0) | 64 × 20 | Movement laboratory fixtures for tests (coyote pillar, platform, slopes, pit, ice, grip wall, pool)                                                                                                                               |

These are greybox layouts with Painted Geometry v0 rendering. They are not final content.

## Topology and progression (design)

The map is authored, not procedurally generated. The graph below is a **provisional complete world design** establishing all zones, unlock order, interfaces and dependencies before room-level production. Claude may refine geographic positions, nonmandatory links and room counts with documented validation, but must preserve a complete 12-zone V1, meaningful nonlinear exploration, visible early gates, return shortcuts and cross-zone connections. Material changes to progression or creative identity should be reviewed by the project owner.

### Intended progression spine

The following is a reliable first-play route, not a forced linear level-select sequence. The first entry into a region must teach the newly encountered physical property before requiring its mastery. The unlock must be reachable with preceding abilities alone; post-unlock challenges may require the new ability.

```mermaid
flowchart LR
  S[Sanctuary: base] --> F[Foundry: heat + dash]
  F --> A[Archives: wall grip]
  A --> P[Expanse: cold + double jump]
  P --> M[Mycelium: growth]
  M --> W[Aerium: force + glide]
  W --> R[Resonance: charge]
  R --> G[Glass Wastes: grapple]
  G --> I[Iron Labyrinth: magnetism + pull]
  I --> V[Mire: corrosion]
  V --> N[Inversion: gravity + shift]
  N --> O[Origin: restoration]
  S -. early view / return .- A
  S -. growth shortcut .- M
  F -. late shortcut .- G
  F -. conductivity shortcut .- I
  A -. wind shortcut .- W
  A -. conductive bypass .- R
  P -. high route .- G
  M -. corrosion shortcut .- V
  W -. inverted upper route .- N
  R -. powered return .- I
  G -. acid channel .- V
  I -. gravity bypass .- O
```

### Geography and physical connections

Use this macro composition when placing room coordinates: Sanctuary in the central lower garden, Foundry to its west/below, Archives east/below, Expanse above the Foundry with a cold water conduit to Archives, Mycelium east of Sanctuary/above Archives, Aerium above Mycelium, Resonance deep in the mountain between Aerium and Iron, Glass Wastes west beyond Expanse and Foundry, Iron Labyrinth in the central industrial spine, Mire below/east of Iron and Mycelium, Inversion above Iron/Aerium, Origin in the central upper core beyond Inversion. This is a relative layout, not a metric coordinate map. Map authoring must align reciprocal entrances, avoid physically contradictory overlaps and explain nonadjacent links via lifts, tunnels, transit rails or shafts.

| Connection (bidirectional unless stated) | Intended physical gate on first traversal                                 | Return behavior                                        |
| ---------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------ |
| Sanctuary ↔ Foundry                      | Basic jump/attack, warm visible entrance                                  | Free after opening local gate                          |
| Foundry ↔ Archives                       | Heat burns wooden spillway barrier; dash crosses gap                      | Barrier removal persists; bridge allows simpler return |
| Archives ↔ Expanse                       | Wall grip climbs pump shaft; heat/steam operates lift                     | Lift latch persists and lower return passage opens     |
| Expanse ↔ Mycelium                       | Freeze water to reach fissure; double jump                                | Permanent passage; alternate movement later            |
| Mycelium ↔ Aerium                        | Grow climbable vine to upper aqueduct; safe moisture source               | Renewable vine and permanent gate after arrival        |
| Aerium ↔ Resonance                       | Force redirects turbine flow; glide across shaft                          | Powered latch stays open, safe lift return             |
| Resonance ↔ Glass Wastes                 | Charge opens transport mechanism; no grapple required until inside Glass  | Permanent transport/door state                         |
| Glass Wastes ↔ Iron                      | Grapple across eroded span; heat/glass interaction optional               | Lower rail bypass opens from far side                  |
| Iron ↔ Mire                              | Magnetism moves iron counterweight; magnetic pull across rail             | Latch and accessible return route                      |
| Mire ↔ Inversion                         | Corrode reactive barrier with local refill/reset nearby                   | Barrier persists, secure return lift                   |
| Inversion ↔ Origin                       | Gravity shift traverses field; local gravity directs material to actuator | Permanent entrance; normal-gravity safe exits          |

Cross-links are real shortcuts, not fast travel menus. Their provisional constraints below are deliberately later than the earliest visible endpoint; a valid alternate systemic solution is welcome if arrival remains safe. Some require opening from the far side; never mistake that for a global ability-check door. Return paths and main route sensors must remain solvable after any permissible permanent change.

| Cross-link             | First visible from | Opens using                                                       | Benefit                                      |
| ---------------------- | ------------------ | ----------------------------------------------------------------- | -------------------------------------------- |
| Sanctuary ↔ Archives   | Sanctuary          | Wall grip from Archives side; open sluice latch                   | Bypass Foundry to starting hub               |
| Sanctuary ↔ Mycelium   | Sanctuary          | Growth + water at root shaft                                      | Direct garden-to-fungal region route         |
| Foundry ↔ Glass Wastes | Foundry            | Grapple to high vent; heat melts wax obstruction                  | Shortcut around Expanse/Resonance            |
| Foundry ↔ Iron         | Foundry            | Charge energizes lift; magnetic pull reaches release              | Rapid travel through industrial spine        |
| Archives ↔ Aerium      | Archives           | Force redirects steam; glide reaches upper vent                   | Vertical water-to-sky connection             |
| Archives ↔ Resonance   | Archives           | Charge via reservoir to open power conduit                        | Combined heat/charge shortcut                |
| Expanse ↔ Glass Wastes | Expanse            | Grapple/glide over high ravine, heat clears ice                   | Surface route between extremes               |
| Mycelium ↔ Mire        | Mycelium           | Corrode weak barrier, then regrow vine                            | Organic ecosystem loop                       |
| Aerium ↔ Inversion     | Aerium             | Gravity shift at upper anchor; safe from either side after unlock | Late-game sky route                          |
| Resonance ↔ Iron       | Resonance          | Magnetism aligns conductive bridge                                | Power network bypass                         |
| Glass Wastes ↔ Mire    | Glass Wastes       | Corrosion opens drainage channel; grapple return                  | Lower route with material interaction        |
| Iron ↔ Origin          | Iron               | Gravity directs counterweight; charge terminal                    | Endgame core shortcut after Inversion unlock |

Every non-start region should have at least two meaningful connections to other regions in the completed graph (the Origin can use the Inversion entrance and Iron bypass). Each region should contain at least one loop that reduces traversal within the region after acquiring abilities or changing matter. Measure actual traversal time/distance in beta; aim for meaningful reductions, not merely cosmetic doors. Major restored mechanisms can connect routes in several ways, but their save flags remain coherent.

### Gates, graph validation and sequence breaking

Represent each directed graph edge with a source/destination room and socket, intended prerequisites, physical conditions, alternative routes, reverse condition, reset safety, and whether it is mandatory or optional. `requires` describes an expected solution for analysis, NOT an automatic invisible runtime lock. Runtime doors obey actual material and mechanism state. A protected narrative/final sequence may require explicit previously restored systems when visibly justified. Graph tooling must distinguish intended reachability from tested alternative solutions.

At minimum, validate:

- Unique room/socket/entity IDs; reciprocal connections and compatible transforms; no missing target assets or undefined prerequisites.
- Breadth-first/state-space traversal over monotonic unlocks and latch events finds each required upgrade in an achievable order and all 12 regions + ending from a new game. No mandatory edge requires an ability obtained only on its far side.
- Return paths, checkpoints and reset mechanisms are reachable after every declared permanent mutation. Check modeled states and targeted scenario tests; do not claim proof of every emergent physics state.
- Limited charges, consumable sources and irreversible actions are explicitly modeled in constrained rooms; worst-case failed attempts recover safely.
- Early/alternate entries can reach a safe exit without missing a mandatory ability. If a sequence break bypasses a boss or route, necessary state can still be obtained normally or by an explicit alternative; never silently grant an ability.
- Verify exact traversal in automated headless fixtures and browser playthroughs; graph reachability is necessary but not sufficient for geometric or physics feasibility.

### Room authoring schema

Use JSON or typed data definitions with Zod runtime validation and clear schemas. Example shape (values illustrative):

```ts
interface RoomDefinition {
	id: string;
	biomeId: string;
	name: string;
	worldPosition: [number, number];
	dimensions: [number, number];
	geometry: GeometryDefinition[];
	connections: ConnectionDefinition[];
	spawnPoints: SpawnDefinition[];
	simulationDomains: SimulationDomainDefinition[];
	mechanisms: MechanismDefinition[];
	enemies: EnemySpawn[];
	pickups: PickupDefinition[];
	decoration: DecorationDefinition[];
	camera: CameraConstraints;
	progression: {
		intendedAbilities: string[];
		rewards: string[];
		alternativeSolutions: string[];
		mandatory: boolean;
	};
	persistence: RoomPersistencePolicy;
	reset: ResetPolicy;
	audioProfileId: string;
	tags: string[];
}
```

Each room supplies a clean entry/exit, stable spawn positions, physical boundaries, source/sink definitions, behavior on unload/reset, visual layer placements and camera constraints for both orientations. Typical chambers should favor vertical/mixed traversal rather than long horizontal corridors. Avoid blind jumps, tiny mandatory footholds, inaccessible touch targets and offscreen attack telegraphs. Author geometry using the movement lab's measured reach envelopes rather than guessed pixel distances. Standardize safe portal handling: preserve bounded momentum only when intended, clamp to a valid entry spawn, never arrive inside a solid or hazard. Prefetch adjacent room assets; if loading fails, keep the player safely in the current room and allow retry.

## 12-zone world graph as data (M6 macro design)

`content/world/world-graph.ts` encodes [world](world.md) in data. It holds 12 zones with macro positions, the capabilities each grants, encounters and room budgets, plus 11 spine edges and 12 cross-links. Each edge records its gate, return behaviour, physical explanation and which side can open it. `requiresAny` describes the **intended** solution for analysis. It is never a runtime lock.

`analyzeWorldGraph` runs a monotonic-unlock BFS from the Sanctuary. Today it reaches all 12 zones and all 15 capabilities, in spine order:

Sanctuary → Foundry → Archives → Expanse → Mycelium → Aerium → Resonance → Glass → Iron → Mire → Inversion → Origin

It also checks that:

- no mandatory edge needs a far-side capability;
- every non-start zone has at least 2 connections;
- each capability is granted exactly once.

Macro geography (x east, y up-negative) follows [world](world.md): Foundry west/below, Archives east/below, Expanse above Foundry, Mycelium east, Aerium above Mycelium, Resonance between Aerium and Iron, Glass far west, Iron central, Mire east/below, Inversion above Iron/Aerium, and Origin at the top core. Room-level sockets per zone are still to be authored (TODO FF-012).
