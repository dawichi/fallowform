# Vision, scope and direction

> A world waiting to be reshaped.

Fallowform is a single-player, 2D side-view systemic exploration platformer for the browser. The player is **the Fragment**, a small artificial lifeform held together by an energetic core. They explore a connected ancient world, recover movement and matter-manipulation abilities, and discover how its physical systems fit together.

- **Owner and creative director:** the project owner, who holds creative direction and final acceptance.
- **Primary developer:** Claude Code, acting as designer within this direction, engineer, technical artist, sound designer, content author and QA.
- **Goal:** a complete, polished, publicly playable, open-source V1 covering all twelve regions. It is not a demo or a technical showcase of AI.

## Requirement labels

Used throughout the docs:

| Label           | Meaning                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------- |
| **MUST**        | Binding. Change only with the project owner's explicit approval.                            |
| **SHOULD**      | Preferred target. May change with evidence and a recorded decision.                         |
| **TUNABLE**     | Starting value to adjust through testing. Never confuse an estimate with a measured result. |
| **PROVISIONAL** | Concrete default proposed so work can proceed; refine it while preserving the pillars.      |

## Design hierarchy

When goals conflict, priority is:

1. Player control and safe progression.
2. Coherent physical rules and readable cause and effect.
3. Adventure and curiosity.
4. Audiovisual identity and polish.
5. Performance and portability.
6. Content quantity.

Mobile playability, zero runtime AI and static deployment are hard constraints at every level. Never solve a missing core system by adding content or special-case scripts.

## Pillars

- **Precision and control.** Input is immediate and predictable. Difficulty comes from skill and decisions, never from unresponsive controls. Advanced movement layers expand agency. Late-game traversal should feel masterful and precise.
- **Curiosity and adventure.** Visible inaccessible paths, discoveries, physical experiments and memorable landmarks. The mood is adventurous, not uniformly grim. Creative physical solutions are rewarded.
- **Systemic matter.** The same materials, forces and reactions work across regions, combat and puzzles. Fire, liquids and reactive matter behave consistently. Multiple valid solutions are encouraged; a few carefully authored constrained puzzles are allowed.
- **Interconnected world.** Meaningful shortcuts within and between regions, unlocked both by movement mastery and by physically changing the environment. Returning with new abilities feels substantially faster and more empowering.
- **Distinctive audiovisual craft.** Painted Geometry ([art bible](art-bible.md)), a recognisable protagonist, richly animated environments and responsive sound. Assets are code-generated or AI-created by default; see [assets policy](../assets.md).
- **Frictionless web experience.** Open a URL and control the character as soon as the critical starting assets are ready. No login, installation, paywall or mandatory menu. The first minutes teach by playing. Desktop, mobile portrait and mobile landscape are all first-class.
- **Understated storytelling.** Freedom of exploration, environmental storytelling and respect for the player's intelligence. No exposition dumps.

Do not recreate any existing game's characters, maps, soundtrack, logos, animations, distinctive visual language or branded assets.

## V1 scope

| Item                    | Target                                                                                                                      |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Regions                 | MUST: all 12, integrated into one world with a beginning, middle and ending. Never cut to a smaller release or "expansion". |
| Rooms                   | SHOULD: about 80–120 meaningful authored rooms; working budget 96 ([regions](regions.md))                                   |
| Movement                | Run, variable jump and swim, plus seven unlockable capabilities ([movement](movement.md))                                   |
| Material powers         | Eight, acquired in the world ([powers](powers.md))                                                                          |
| Materials and reactions | About 20–25 materials and 40–60 named reactions, all designed before content production ([materials](materials.md))         |
| Enemies                 | About 20–25 archetypes composed from reusable behaviour modules ([combat](combat.md))                                       |
| Bosses                  | Working target: six major encounters and six optional guardians                                                             |
| Playtime                | No enforced duration or filler. Measure real playtime in beta.                                                              |
| Combat                  | Meaningful and responsive, but exploration, movement and physical interaction come first                                    |
| Platform                | Browser; keyboard, gamepad and touch; the same world and rules in portrait and landscape                                    |
| Deployment              | Static Vite build on Vercel Hobby; no required server services                                                              |
| Cost                    | Zero recurring runtime cost; no unapproved paid services                                                                    |
| Licensing               | MIT code; separately documented asset terms                                                                                 |

**Non-goals:**

- multiplayer, procedural world topology, runtime generative AI, LLM characters;
- accounts, cloud saves, backend or database;
- monetisation, XP or level grinding, loot rarity, crafting economies;
- open-ended full-world pixel destruction, mandatory cinematics;
- forced PWA installation, native apps, general-purpose engine tooling.

Do not introduce these as scope creep.

## Production model and AI boundary

- **No AI at runtime.** The game is static and deterministic: no generative AI, model inference, LLM APIs, asset-generation services, remote simulation, telemetry dependency or AI-based runtime decisions. Deterministic state machines, seeded procedural decoration, DSP, shaders and physics are fine.
- **Who makes what.** Claude Code writes the implementation, content, generators, art direction, procedural assets, music and sound synthesis where feasible. The maintainer can act as a human bridge to an image generator or another approved service when that is materially better (see [assets](../assets.md)). Paid APIs and external tools are never assumed to be available.
- **Narrow exceptions:**
  - external generated media;
  - permitted third-party audio: CC0, public-domain or clearly redistributable, with documented provenance;
  - necessary redistributable technical assets, such as a font.

  No ripped game assets, unlicensed music, random internet images or unverified "royalty-free" files. Free access is not a licence. No external provider is needed at runtime or to build.

## World fiction

- **Backstory.** An ancient civilisation engineered a network distributing heat, water, pressure, charge, growth and forces across the world. It failed when an attempt to stabilise every system through one core caused cascading imbalances. Parts of it now run independently while nature reclaims the machinery. The Fragment is a forgotten maintenance construct that can sense and reconfigure matter. It wakes without explanation in a restoration chamber.
- **How the player learns it:** by exploring. Dry channels lead to reservoirs, alongside broken conduits, abandoned moulds, murals, failed experiments, dormant constructs, and regions whose physical behaviour reveals their purpose. Optional short inscriptions, symbols and a few wordless encounters are enough. There are no dialogue chains, exposition cutscenes, voice-acting requirements or objective arrows, and any text is short, discoverable and skippable.
- **Provisional ending.** The Fragment reaches the Origin, stabilises its interdependent subsystems and redirects energy through the world. The final encounter tests movement, material manipulation and combat. Restoration is a short in-engine change to the environment, and input returns promptly. Afterwards the world stays explorable: no forced new game and no lost regions. The truth may stay partly ambiguous.
- **Mood.** Regions range from warm wonder through industrial danger and quiet solitude to cosmic strangeness, but curiosity and creativity dominate. Avoid a uniformly dark palette or a bleak story that fights the playful systemic design.

## Approved decisions

These are approved and are MUST:

- the Fallowform title, the Fragment protagonist, and Painted Geometry;
- adventure and curiosity first, minimal storytelling, and movement, exploration and systemic interaction over combat;
- precise control with a masterful late-game traversal set;
- powers built on fundamental physical properties, with some bounded resources;
- hybrid systemic destruction;
- mostly multiple solutions, with some constrained puzzles;
- an accessible main path with challenging optional content;
- all twelve regions, and multiple meaningful shortcuts;
- no fixed playtime;
- selective persistence with renewable sources;
- first-class mobile portrait; fullscreen optional;
- localStorage and portable save files only;
- Claude-first production, with self-contained external asset requests and permitted licensed audio;
- minimalist UI;
- MIT code with separate asset rights;
- implementation autonomy within these invariants;
- the agreed stack and the Vercel/GitHub constraints ([ADR-0001](../decisions/0001-bun-and-biome-toolchain.md) records the Bun/Biome toolchain).

Concrete defaults Claude may refine with evidence, with major creative deviations reviewed by the project owner:

- material ids and reaction tuning;
- ability positions and charge counts;
- provisional names for the ending, bosses and enemies;
- the macro world graph and physical gate layout;
- room allocation;
- movement and physics numbers;
- default bindings;
- budgets and validation thresholds.

Nothing exists just because a document lists it: quality, performance, playtime, compatibility and legal clearance must be verified.
