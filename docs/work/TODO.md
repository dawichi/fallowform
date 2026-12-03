# Work queue

Authoritative unfinished-work system for Fallowform (DOC-011). There is no external tracker yet. Statuses: Proposed, Ready, Active, Blocked, Deferred. Item format follows the engineering-standards `project-work` template, compressed. Every item still states its goal, scope, acceptance criteria, verification and next action.

Priority: P0 blocks everything; P1 current milestone; P2 next; P3 later.

---

### [FF-001] [P1] [feature] Material simulation core (M2)

- **Status:** Ready
- **Goal:** Cellular liquids, gases, grains and heat that change real collision. Water, fire, ice and steam chains must be reproducible.
- **Scope:**
  - Chunked active/sleeping regions; 30 Hz material step (every 4th tick).
  - Liquid mass flow, gas diffusion/buoyancy, granular settling.
  - Temperature exchange and phase changes (freeze, melt, boil, condense), combustion with fuel and ash.
  - Sources and sinks; mass accounting.
  - Dirty-region render updates.
- **Non-goals:** charge, growth, magnetism, corrosion, gravity fields (FF-019).
- **Acceptance:**
  - R01–R20-class reactions have fixtures.
  - Mass is conserved within documented tolerance.
  - A stress scene runs within budget.
  - The materials lab can paint and step.
- **Verification:** `bun run test` reaction fixtures; benchmark stress scene; screenshots.
- **Affected areas:** `src/engine/materials/`, `src/game/presentation/room-view.ts`, `content/materials`
- **Dependencies:** none
- **Risks:** performance on mobile; render rebuild cost (FF-010).
- **Next action:** Encode the reaction catalog schema ([materials](../design/materials.md)), then implement liquid flow with tests.
- **Last updated:** 2026-12-03

### [FF-022] [P2] [feature] Restoration chamber presentation and room reset on death

- **Status:** Proposed
- **Goal:** Activated chambers visibly awaken: the ring glows and a seam lights up. Death resets the resettable state of the current room ([combat](../design/combat.md)), which depends on FF-002 persistence classes.
- **Next action:** Add a `checkpointActive` read to `PropsView`; define the resettable class in FF-002.
- **Last updated:** 2026-12-03

### [FF-004] [P1] [content] Complete the Sanctuary zone (8 rooms)

- **Status:** Ready
- **Goal:** All [regions](../design/regions.md) beats for the Sanctuary:
  - arrival vista;
  - teaching;
  - a local loop or shortcut;
  - a hidden discovery;
  - the departure toward the Foundry;
  - a visible early gate toward the Archives and Mycelium cross-links.
- **Acceptance:**
  - `validate:content` reports 0 warnings for Sanctuary rooms.
  - Rooms are reachable.
  - Portrait and desktop screenshots are reviewed.
- **Dependencies:** FF-008 and FF-009 for final look; FF-003 for the checkpoint.
- **Next action:** Author the room past the garden's east exit.
- **Last updated:** 2026-12-03

### [FF-005] [P1] [feature] Audio foundation

- **Status:** Ready
- **Goal:** Web Audio buses (master, music, ambience, effects, UI), unlocked on the first gesture. Procedural movement and attack SFX and a Sanctuary ambience bed ([audio](../design/audio.md)).
- **Acceptance:**
  - No sound before a gesture.
  - Mute and volumes persist.
  - No clipping on repeated effects.
- **Next action:** Read [audio](../design/audio.md); build the AudioEngine adapter outside the simulation.
- **Last updated:** 2026-12-03

### [FF-007] [P1] [quality] Hands-on movement feel review

- **Status:** Blocked
- **Goal:** A human plays the opening on keyboard, touch and gamepad, and feel issues are tuned.
- **Blocker or question:** Needs a human playtest (recipe in `docs/TESTING.md`). Agents cannot judge feel from scripts alone.
- **Next action:** Request a playtest after the next art pass.
- **Last updated:** 2026-12-03

### [FF-008] [P1] [art] Sanctuary lighting and composition pass

- **Status:** Active. Light shafts, motes, roots and the great ring are done (2026-12-03); foreground silhouettes, key light and the portrait room-height review remain.
- **Goal:** The vista and chambers feel warm and inviting ([regions](../design/regions.md)).
- **Scope:**
  - Warm light shafts and ambient dust motes.
  - Foreground silhouettes (layer 5).
  - Roots and hanging moss decor.
  - A landmark in the vista.
  - Portrait room-height check.
- **Acceptance:** Desktop and portrait screenshots reviewed and logged in the art-bible review log.
- **Next action:** Add a light-shaft prop kind and a foreground layer.
- **Last updated:** 2026-12-03

### [FF-009] [P1] [art] Per-material render styles

- **Status:** Active. v1 is done for every solid and liquid, with the `lab-materials` gallery and per-biome `surfaceStyle`. Remaining: gas rendering (steam, smoke, spores) with M2, and hazard cues that do not rely on colour (acid and lava edge shapes).
- **Goal:** Each `renderStyleId` gets distinct, readable shapes per [art bible](../design/art-bible.md):
  - vegetation leaves; fungus caps;
  - wood grain; ice facets;
  - lava glow and crust; glass and crystal facets;
  - metal plates; sand and ash grain.
- **Acceptance:** A materials gallery room renders every material distinctly. Colour-independent cues exist for hazards.
- **Next action:** Add a `lab-materials` gallery room and a style dispatch in `RoomView`.
- **Last updated:** 2026-12-03

### [FF-010] [P2] [performance] Chunked terrain rebuilds

- **Status:** Proposed
- **Goal:** Rebuild only dirty chunks' contours, which is needed once the material simulation mutates grids continuously.
- **Next action:** Measure the rebuild cost with FF-001's stress scene first.
- **Last updated:** 2026-12-03

### [FF-011] [P1] [art] Art quality gate ([art bible](../design/art-bible.md))

- **Status:** Ready
- **Goal:** A Fragment pose sheet and three contrasting scenes (Sanctuary, Foundry, Archives or Expanse), rendered in-game at desktop and portrait, reviewed and locked as references.
- **Dependencies:** FF-008, FF-009
- **Next action:** Author one greybox room each for Foundry and Archives using their palettes.
- **Last updated:** 2026-12-03

### [FF-012] [P1] [design] Room-level world preproduction (M6)

- **Status:** Ready
- **Goal:** Socket and room drafts per zone on the macro graph; a greybox critical path; ability pickup positions.
- **Acceptance:** The graph validator covers room sockets. A headless fixture walks the critical path with granted abilities.
- **Next action:** Add socket definitions to `RoomDefinition` and the graph.
- **Last updated:** 2026-12-03

### [FF-013] [P2] [tooling] Laboratory UI

- **Status:** Proposed
- **Goal:** A dev-only lab route with movement tuning sliders, reach-envelope overlay, room teleport and material painting ([testing](../TESTING.md)).
- **Next action:** Add a lazy `?lab` route excluded from the production entry.
- **Last updated:** 2026-12-03

### [FF-014] [P2] [feature] Control remapping and controls settings

- **Status:** Proposed
- **Goal:** Remappable keyboard and gamepad bindings saved in settings; a touch layout option ([interface](../design/interface.md)).
- **Last updated:** 2026-12-03

### [FF-015] [P2] [feature] Enemy framework and Sanctuary archetypes

- **Status:** Proposed
- **Goal:** Data-defined FSM enemy modules; Bark Skitter and Ceramic Scout ([combat](../design/combat.md)).
- **Last updated:** 2026-12-03

### [FF-016] [P2] [quality] Web audit and bundle hygiene

- **Status:** Proposed
- **Goal:** WEB-001 rendered-page audit (Lighthouse or equivalent), decide on production sourcemaps, and remove WebGPU and Canvas chunks if they are unused.
- **Last updated:** 2026-12-03

### [FF-017] [P2] [quality] Cross-browser and device runs

- **Status:** Proposed
- **Goal:** Firefox and WebKit Playwright projects; real iPhone, Android and gamepad checks recorded in TESTING.md.
- **Blocker or question:** Real devices need a human tester.
- **Last updated:** 2026-12-03

### [FF-018] [P1] [feature] Ability acquisition flow

- **Status:** Ready
- **Goal:** Pickups grant permanent abilities with a short safe demonstration. Touch controls reveal new buttons (dash) only once unlocked.
- **Next action:** Implement the `pickup` marker in the simulation, recorded in `Progress.collectedPickupIds` (save system is ready).
- **Last updated:** 2026-12-03

### [FF-019] [P2] [feature] Remaining fields: charge, growth, magnetism, corrosion, gravity (M3)

- **Status:** Proposed
- **Goal:** Schemas and implementations for every canonical power and reaction ([powers](../design/powers.md), [materials](../design/materials.md)).
- **Last updated:** 2026-12-03

### [FF-020] [P1] [decision] Create the public GitHub remote

- **Status:** Blocked
- **Blocker or question:** Q-005: final go-ahead for the public repository and the first push.
- **Next action:** After approval: create the public repository, push `main`, then run FF-021.
- **Last updated:** 2026-12-03

### [FF-021] [P2] [quality] First GitHub CI run

- **Status:** Blocked
- **Goal:** Confirm that `.github/workflows/ci.yml` passes on GitHub (CI-001/CI-003).
- **Blocker or question:** Needs a remote (Q-005).
- **Last updated:** 2026-12-03
