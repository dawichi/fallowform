# ADR-0006: Small destructible structures collapse as a whole

- **Status:** Accepted (thresholds TUNABLE)
- **Date:** 2026-12-03

## Context

An attack hitbox (≈1 × 1 WU) can break only part of a taller weak-stone object. Until the granular and support simulation exists (M2), the remaining cells would float in mid-air, which is unreadable and violates "destruction genuinely changes collision".

## Decision

When an impact breaks at least one cell, every destructible connected component touching the hitbox, checked with 4-connectivity on the same material, is flood-filled. A component of at most 384 cells (6 tiles) shatters entirely. Larger masses erode only where they are hit. The flood fill is deterministic and bounded.

## Consequences

Free-standing weak objects behave like objects, while large reactive terrain erodes locally. When granular simulation lands, shattered cells should convert partly to rubble per R20, and support-loss collapse should replace this rule where it overlaps.
