# Assets: production, requests and licensing

How visual and audio assets are made, when an external asset is requested, and the licensing and provenance rules. Current status: every asset is procedural ([ASSET_LICENSE.md](../ASSET_LICENSE.md)).

## Production and external request workflow

### Default production

Claude produces SVG, procedural raster/vector art, shader effects, textures, animation curves, music and synthesized audio directly through code. Use seeded offline generators where useful, with parameterized palettes, shapes, textures and output sizes. Keep generators, source definitions and accepted output versions. Runtime code may render deterministic art/effects from assets or seeds; do not run a model during play. Prefer reusable segmented characters, prop families, tiled/seamless surface textures, layered backgrounds and renderable material surfaces. Avoid full-room AI images as geometry. Use versioned art bible references and actual scene screenshots as quality evidence.

| Asset type                           | Preferred method                                                                                     |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| UI/icons, symbols                    | Claude-authored SVG/CSS, readable at multiple sizes                                                  |
| Terrain, rocks, architecture, plants | Parameterized SVG/raster generators, texture masks, geometry composition                             |
| Backgrounds                          | Procedural shapes/atmosphere; external image generation only if substantial improvement              |
| Character/enemies                    | Reusable segments and procedural animation; reference sheet if needed                                |
| Liquids/fire/steam/particles         | Simulation-driven meshes, shaders, procedural textures                                               |
| Sound/music                          | Claude-authored synthesis/composition and rendered audio; licensed external alternative if justified |

Asset manifest minimum: ID, kind, biome, source/generator or provider, model/version if known, generation prompt, reference IDs, seed if applicable, accepted source hash, art bible version, dimensions/pivot/scale, transparency, render layer, collision/material link if applicable, optimized output path/hash, license/source URL/terms and attribution. Validate duplicates, dimensions, missing references, decode failures, seam/pivot consistency and licensing. Store approved assets and sufficient source/provenance; do not claim a model will regenerate identical bytes. Separate generated outputs from raw sources and don't ship raw reference files in production.

### When to request an external asset

Only when Claude has strong confidence that external generation materially improves quality or feasibility compared with creating it directly. First attempt or assess a credible procedural approach, identify the specific shortfall, then request the smallest useful batch. ChatGPT image generation is preferred for external images. Claude can also propose free/free-tier or very low-cost audio/other generation services or open-source tools, but must describe setup, rights, limitations and any cost; obtain approval before spending money or using accounts/keys. Do not pretend to have direct image/audio generation access. Prefer open-code local tools where practical. Existing licensed music/sounds may be used under §2 and §25; document source and exact license rather than relying on a label like “no copyright”.

Each request is pasted by the maintainer into a **fresh ChatGPT conversation or other provider**, with no assumed project context. Therefore the prompt MUST contain the full relevant Fallowform identity, global art rules, region palette/motifs, precise composition, intended layer/use, reference descriptions, exclusions, output format/aspect/size, transparency and acceptance criteria. If references are needed, list the exact files to attach and explain what each reference establishes. For audio, include duration, looping, tempo/meter if relevant, instrumentation, mood, mix/stems, no imitation of copyrighted music and format. No vague requests such as “make a Fallowform background” or “continue our last image.” A request must be usable independently.

Create `assets/requests/<id>.md` with metadata and a complete copy-paste prompt. Example:

```yaml
id: sanctuary-distant-vista-01
status: awaiting_external_generation
provider: ChatGPT image generation
reason: >
  Our procedural scene is readable, but the distant vista lacks the
  layered painterly texture and atmospheric complexity needed for the landmark.
expected_benefit: Higher quality distant backdrop without changing collision.
output: { width: 1536, height: 1024, format: png, transparent: false }
usage: { layer: distant_background, parallax: 0.15, collision: none }
references_to_attach: [assets/references/approved-sanctuary-style.png]
destination: assets/source/sanctuary/distant-vista-01.png
cost: No additional paid service assumed; confirm if unavailable.
```

**Example complete prompt:** Create one original 2D side-view fantasy game background for Fallowform, a browser metroidvania about a small ceramic construct restoring a world governed by physical matter. Style is Painted Geometry: simplified slightly irregular geometric silhouettes, subtle matte gouache grain, minimal outlines, atmospheric layers, soft directional light and negative space; not photorealistic, pixel art, isometric or an imitation of any existing game. This is the Awakening Sanctuary, an adventurous, peaceful moss-covered ivory-stone ruin with chamfered apertures, split-ring motifs, roots and warm amber light. Palette anchors #344D43, #71855A, #B7BD86, #DBD1AC, #E8C587. Create a distant parallax vista, subdued contrast, no foreground walkable platforms, no character, text, interface, logo, or strong baked shadows. Keep important motifs inside central 60% for portrait cropping. Wide landscape 3:2, PNG, opaque background, target 1536×1024 or closest supported. Match the attached approved reference's shape and texture vocabulary if supplied; do not copy it literally. Output the image only.

Use a tailored prompt for every asset request. Claude integrates returned media: inspect actual pixels/audio, crop/remove background if needed, convert/atlas/compress, create metadata, test in game and mark accepted/rejected. If pending, continue independent work with clearly marked development-only placeholders. No placeholder remains in production V1. Do not block unrelated work on a response or invent files that haven't been provided.

### Production pipeline

`art bible → biome definition → asset request/generator parameters → generated source → validation/quality review → processing → optimized asset registry → scene assembly → screenshot/interaction review`.

Automate build-time manifest validation and asset budget reports. Prefer WebP for suitable raster textures/backgrounds, lossless PNG where alpha/precision needed, SVG where appropriate, atlases and compressed audio with supported fallback. Use device-appropriate resolution variants; keep raw masters out of `public/`. Asset generation scripts are not part of player runtime; do not require external network or credentials to build/play from committed accepted assets. Quality must be demonstrated in actual game composition, not isolated preview images alone.

## Licensing, credits and provenance

Publish original code under MIT, with separate asset licensing policy and notices. This does not automatically grant MIT rights over every generated or third-party asset. Track the license and redistribution rights of each external asset, dependency, font, sound/music file and generated source. Prefer original AI/code-generated assets and CC0/public-domain sound exceptions. Compatible attribution licenses may be acceptable if their terms are documented and satisfied; avoid assets that prevent public redistribution/build or conflict with intended use. No assets extracted from commercial games, no prompts intended to reproduce a copyrighted game asset, no unverified audio downloads, no unsupported ownership claims. Do not equate public-domain composition with public-domain recording.

`ASSET_LICENSE.md` identifies original procedural/generated assets, applicable provider terms and specific reuse conditions. `THIRD_PARTY_NOTICES.md` lists exact source URLs, licenses, attribution text and relevant changes. Use a credits screen and README link. A public repository should build and run with all required distributable media. If a provider's terms are unclear, reject the asset or escalate the decision to the project owner before integration. No secret keys or paid model calls in runtime/build. Confirm name/logo availability before major public branding if relevant; Fallowform is the approved title, not a trademark clearance finding.
