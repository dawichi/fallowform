# ADR-0004: Continuous world with seamless room boundaries

- **Status:** Accepted
- **Date:** 2026-12-03

## Context

[world](../design/world.md) asks for an interconnected, authored world with reciprocal entrances, standardised portal handling and adjacent-room prefetch. It must never be a level-select façade.

## Decision

- **Placement:** every room has an integer world position, and neighbouring rooms share edges.
- **Collision across seams:** queries use global cell coordinates and read the loaded room that owns the cell. A doorway is simply open tiles on both sides of a seam. There are no portal teleports, so momentum and physics are continuous by construction.
- **Room switching:** the active room changes when the body centre crosses a boundary. `World.focus` keeps that room and every touching neighbour loaded and unloads the rest.
- **Validation:** `validate:content` checks for overlaps, seam reciprocity and room reachability.

## Consequences

- Room transitions cost nothing and are invisible.
- The map is literally the world layout.
- Non-adjacent macro links must be explained by physical transit rooms such as lifts, shafts or rails ([world](../design/world.md)).
- Unloading a room currently discards its runtime mutations. Persistence classes (permanent, renewable, resettable) must snapshot or replay mutations before unload (M5/M7).
