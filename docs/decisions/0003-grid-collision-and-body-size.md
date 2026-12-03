# ADR-0003: Unified cell-grid collision and a 0.625 × 1.0 WU body

- **Status:** Accepted on 2026-12-03.
- **Date:** 2026-12-03

## Context

[movement](../design/movement.md) describes swept collision against static terrain polygons/AABBs plus dynamic material occupancy. [materials](../design/materials.md) requires destruction, freezing and similar changes to alter real collision. The spec suggests a body of about 0.65 × 1.05 WU.

## Decision

- **One grid:** structural and reactive matter share a single 8-cells-per-WU occupancy grid. Out-of-bounds counts as solid, and one-way platforms are a cell flag. Static and dynamic terrain therefore never disagree, and material changes immediately change collision.
- **Sweeping:** bodies are AABBs swept per axis in substeps of at most one cell, then snapped to exact cell boundaries, which are exact binary fractions.
- **Slopes and corners:** a 1-cell step-up makes 45° slopes walkable; a 1-cell corner correction is used for ceilings.
- **Body size:** the Fragment's body is 5 × 8 cells (0.625 × 1.0 WU), chosen as exact cell multiples so resting positions stay exact. The spec's 0.65 × 1.05 would straddle cell boundaries, which complicates gap-fitting rules and makes tunnel heights fragile.
- **Skin:** the spec's 0.01 WU collision skin is replaced by exact snapping plus a 1e-6 epsilon.

## Consequences

- Through-gaps of 1 tile (8 cells) fit the body with 3 cells (0.375 WU) of horizontal slack, and 1-tile-high tunnels fit exactly.
- Corner correction is 0.125 WU (spec: up to 0.12).
- Switching to ~0.65 × 1.05 is possible: the change is a tuning edit plus test updates. But 0.65 × 1.05 would make 1-tile tunnels impassable and remove the exactness.
