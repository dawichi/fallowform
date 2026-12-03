# ADR-0005: Procedural Painted Geometry renderer

- **Status:** Accepted as the architecture. The art quality gate ([art bible](../design/art-bible.md)) has not passed yet.
- **Date:** 2026-12-03

## Decision

Terrain is drawn from the authoritative material grid, never from images ([art bible](../design/art-bible.md): collision from authored geometry):

- marching-squares contours per material class;
- Pixi v8 `Graphics` with a procedural world-space paint texture;
- a detail layer masked by the solid silhouette (rims, occlusion, plate seams, fractures);
- unmasked surface lips;
- translucent liquids.

Rooms rebuild only when their grid revision changes. Backgrounds are deterministic procedural parallax layers. The Fragment is procedural geometry driven by springs.

## Consequences

- Visuals and collision cannot drift apart: rendered edges stay within ½ cell of collision.
- The whole look is tunable in code and data, and needs no external assets.
- Whole-room rebuilds are fine for occasional impacts (~1.5 ms per full structural trace on an M4 laptop). The continuous material simulation (M2) will need chunked, dirty-rectangle rebuilds (FF-010).
