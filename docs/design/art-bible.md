# Art bible: Painted Geometry

Part 1 is the target direction (binding for all content). Part 2 records how the procedural renderer currently realises it, and the review log. Every claim below is about the actual rendered game, checked through screenshots in `test-results/` (not committed).

## Part 1: Target direction

### Global visual invariants

| Attribute      | Rule                                                                                                                                                   |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Camera         | Strict orthographic side view for playable surfaces; no isometric terrain or misleading perspective                                                    |
| Shape language | Simplified, slightly irregular geometric silhouettes; rounded/chamfered ceramic forms contrasted with sharp mineral shapes; intentional negative space |
| Surface        | Matte, tactile gouache-like grain, subtle erosion, restrained hand-painted variation                                                                   |
| Outlines       | Minimal; use values and silhouette contrast instead of heavy black outlines                                                                            |
| Composition    | Large readable masses; detail concentrated around landmarks and interactables; avoid noise everywhere                                                  |
| Depth          | Multiple atmospheric parallax layers; foreground collision readable independently of decoration                                                        |
| Lighting       | Soft directional light, ambient occlusion approximations, restrained emissive accents; dynamic local light for actual physical effects                 |
| Characters     | Compact, recognizable forms, exaggerated movement cues, clear hitboxes and attack poses                                                                |
| Materials      | Consistent visual grammar across all zones; variation allowed only if behavior remains legible                                                         |
| UI             | Minimal, crisp geometric icons, quiet palette, no ornamental clutter                                                                                   |
| Rendering      | High-resolution raster/vector + procedural meshes/shaders, not pixel art; cellular simulation should look natural rather than expose a block grid      |

The art direction must be achievable by Claude through SVG, procedural geometry, raster generation scripts, texture masks, shaders and compositing. Individual assets are simple; richness comes from layering, animation, composition, sound and light. Maintain a consistent world scale, silhouette vocabulary, texture frequency and lighting convention. Do not rely on independently generated full-room illustrations to define collision.

Recommended art grammar: ancient infrastructure uses repeated chamfered apertures, split-ring symbols, layered stone plates and luminous seams. Natural elements use organic repetitions and asymmetry. The same civilization appears differently depending on local damage and materials. The recurring split-ring motif can become a recognizable visual signature without copying an existing game's logo.

### Render layers (back to front)

1. Sky or deep background color gradient; distant landscape layer (parallax roughly 0.05–0.15).
2. Large background structures (0.2–0.4) and midground non-solid decorations (0.5–0.8).
3. Static structural terrain, masked textures, reactive solids and liquid surface geometry at world scale (1.0).
4. Mechanisms, entities, character, combat and material effects; readable over terrain.
5. Sparse foreground silhouettes, ambient particles and lighting; never obscure mandatory action information.
6. Screen-space UI and touch controls, independent of world transforms.

Numbers are tunable. Provide quality settings for decorative parallax layers, particle density, render resolution, bloom and distortion. Gameplay collision and reaction rules do not change with settings. Reduced-motion mode suppresses shake, strong parallax and unnecessary flashes. Do not communicate hazards solely by color.

### Material visual vocabulary

| Material family        | Shape/surface signal                                                                         |
| ---------------------- | -------------------------------------------------------------------------------------------- |
| Structural stone       | Broad facets, solid edges, low emissivity; distinct reinforced joints                        |
| Weak stone / rubble    | Visible fractures, irregular edge chips, small loose fragments                               |
| Wood / roots           | Directional grain, branching fibers; char and glowing embers on ignition                     |
| Vegetation / fungus    | Leaf or cap silhouettes, soft deforming stems; scorch/wilt cues                              |
| Water                  | Blue/teal translucent body, coherent surface and ripples; bubbles and reflections            |
| Oil                    | Darker viscous surface with subtle sheen; floats above water                                 |
| Ice                    | Translucent angular facets, frost edges, cracks, bright specular accents                     |
| Steam / smoke / spores | Rising or wind-directed soft wisps; distinct opacity, hue, movement and particle silhouettes |
| Lava                   | Dense glowing flow, bright hot edges, darkening crust when cooled                            |
| Sand / ash             | Granular slopes and falling grains; different grain texture/opacity                          |
| Metal                  | Rigid plates, bevel highlights, seams; magnetic variants carry visible banding               |
| Glass                  | Clear planes, sharp fracture lines, reflections; brittle response                            |
| Crystal                | Faceted forms, resonant glow pulses, conductive path feedback                                |
| Acid                   | Distinct rippling bright rim, bubbles and corrosion markings; hazard shape cues              |
| Gravity anomalies      | Bent particle paths, oriented structural symbols and directional field visualization         |

Every interactive surface has a readable silhouette and response (sound, motion, deformation, particles). All terrain that appears walkable should be walkable unless clearly separated as background. Collision outlines are generated from authored geometry, not inferred blindly from image alpha. Reject generated art containing false platforms, embedded UI, unreadable text, conflicting perspective or inconsistent character proportions.

### Art quality gate

Before expanding content, create a character turn/pose sheet, a set of reusable props and at least three representative scenes (Sanctuary, Foundry, Expanse or Archives) using the same generators and art grammar. Render them in the actual game at desktop and portrait sizes. Compare palette, texture, silhouette, scale, readability, motion and contrast. Record screenshots and review results. Refine the art bible and lock an approved reference set before generating hundreds of objects. If code-only art cannot reach the quality target, request narrowly scoped external image generation. Do not equate SVG output or a compile success with good art.

### The Fragment: protagonist and animation

A small artificial organism made of floating ceramic/mineral fragments around a warm luminous core. Cute and expressive but mysterious, not a humanoid robot or insect. Provisional visual design: one distinctive asymmetric upper shell with a narrow dark aperture, two small side fragments, two lower fragments and a central amber core. Strong silhouette at phone scale. Base collision capsule remains stable independent of visual fragment positions. The shell's geometry and color stay recognizable even when power effects change the core.

Use reusable segments with stable pivot points and local offsets; create procedural animation clips through keyframe curves, springs and inverse kinematics as justified. Prefer authored code-driven animations to inconsistent AI-generated full spritesheets. Preserve source vector/raster assets and pose definitions. A simple optional trailing ribbon/energy filament can be tested but is not a required identity feature.

| State             | Visual behavior                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------ |
| Idle              | Subtle levitation of pieces, small breathing pulse, attention turns toward input           |
| Run               | Lower pieces alternate near ground; upper shell leads; body leans into velocity            |
| Jump ascent       | Pieces compress before launch only cosmetically, then extend; core brightens               |
| Fall              | Parts drift upward relative to core; fast-fall particles at threshold                      |
| Land              | Brief squash and fragment rebound, dust based on surface; no input lock                    |
| Dash              | Pieces align with travel, short energy trail, immediate animation response                 |
| Wall grip         | Side pieces rotate toward wall; core steadies; wall slide sparks if appropriate            |
| Double jump       | Radial impulse and distinct second-jump pose                                               |
| Glide             | Pieces fan outward; flowing energy membrane, readable descent                              |
| Grapple           | Tether from core to anchor, parts react to tangential velocity                             |
| Magnetic pull     | Parts align toward field, pulsing directional lines                                        |
| Gravity shift     | Body rotates toward local gravity; controls remain predictable                             |
| Swim              | Streamlined body and bubbles; stable collision geometry                                    |
| Basic attack      | Short expanding energy arc, readable active/recovery phases                                |
| Power             | Core changes hue and shape cue, particles reflect force/range; independent from locomotion |
| Damage            | Short flash and displacement, no excessive screen shake                                    |
| Death/restoration | Pieces scatter and reassemble at checkpoint; brief and skippable where possible            |

Animation is presentation, not authoritative physics. No root-motion displacement that overrides input. Use simulation events and interpolation. Anticipation must not delay jump/dash. Combat attack timing is a gameplay mechanic, not an accidental animation lock. Test cancellation, reversals, transitions, low frame rates and reduced-motion mode. Use distinct silhouette/effect cues for each power so color-blind players can understand the active ability.

## Part 2: As implemented

### Principles in code

| Rule                                           | Implementation                                                                                                                                                                                                                         |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Collision readable independently of decoration | Playable solids are the strongest value contrast: a darker textured body, lit inner rims and moss lips on top faces. Back walls are translucent and dark; props are darkened toward the back wall and never drawn in front of terrain. |
| No exposed block grid                          | Marching squares over cell centres turn staircases into straight 45° lines. Structural corners have 2-cell chamfers. Rendered edges stay within ½ cell (1/16 WU) of collision.                                                         |
| Matte gouache grain                            | A procedural tileable paint texture (blotches, brush streaks, grain) multiplies every solid fill in world space. A screen-space grain overlay sits on top.                                                                             |
| Minimal outlines                               | No black outlines; edges are value bands masked inside the silhouette.                                                                                                                                                                 |
| Split-ring motif                               | Background ring layer, the restoration-chamber ring prop, and the inlay on the Fragment's shell.                                                                                                                                       |
| Luminous seams                                 | Occasional gold seams in structural plates; accent-coloured strips in distant towers.                                                                                                                                                  |
| Out-of-bounds                                  | Rendered as rock (matches collision).                                                                                                                                                                                                  |
| Destructible cues                              | Fractures on destructible solids, denser as integrity drops; shard particles when they break.                                                                                                                                          |

### Palettes

Biome palettes live in `content/biomes/biomes.ts` (roles: `skyTop`, `skyBottom`, `far`, `mid`, `backWall`, `terrain`, `rim`, `surface`, `shadow`, `accent`, `ambient`). The Sanctuary is hand-tuned. The other eleven are first drafts derived from the spec anchors and remain `provisional: true` until reviewed in-game.

### The Fragment (as built)

Procedural pieces (`src/game/presentation/fragment-view.ts`):

- an asymmetric ivory shell with a dark forward aperture and a gold split-ring inlay;
- two side shards and two lower fragments;
- an amber core with an additive glow.

Pieces follow pose targets through substepped springs:

| State               | Pose behaviour                    |
| ------------------- | --------------------------------- |
| Idle                | bob                               |
| Run                 | lean and alternating lower pieces |
| Air                 | rise/fall drift                   |
| Dash                | pieces trail                      |
| Wall grip           | shards rotate toward the wall     |
| Double jump / glide | fan                               |
| Land / jump         | squash                            |

The attack is a crescent arc. Reduced motion stiffens the springs and removes the bob and pulse.

### Review log

| Date       | Scene                               | Verdict                                                                                                                                                                                                      | Follow-up |
| ---------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------- |
| 2026-12-03 | Awakening chamber, desktop 1280×720 | Readable value structure; the Fragment pops against the dark interior; the ring reads as background. The large vista is empty and too dark: needs light shafts, foreground silhouettes and a landmark        | FF-008    |
| 2026-12-03 | Awakening, portrait 390×844         | Solid rock above and below the room now reads correctly. Controls sit over ground and do not cover the Fragment. The room is shorter than the portrait view, leaving large rock bands; consider taller rooms | FF-008    |
| 2026-12-03 | Garden                              | Water reads well. **Vegetation renders as a cracked green box.** It needs organic render styles per `renderStyleId` (leaves, caps, roots)                                                                    | FF-009    |

The [art bible](art-bible.md) art quality gate (character sheet, props, three contrasting scenes at desktop and portrait) is **not yet passed**.
