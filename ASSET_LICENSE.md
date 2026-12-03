# Asset license and provenance

The MIT license in `LICENSE` covers the source code. This file covers game assets ([assets](docs/assets.md)).

## Current assets

Every visual in the current build is **generated procedurally at runtime by this repository's code**:

- terrain contours;
- paint and grain textures (seeded canvas generation);
- parallax silhouettes;
- the Fragment;
- props, particles and UI icons (inline SVG).

They are covered by the code's MIT license.

There are no bitmap, audio, font or third-party asset files in the build. `assets/manifests/runtime.json` is empty, and `bun run validate:assets` enforces that every future runtime asset is listed with its license and source.

## Future assets

| Kind                     | Policy                                                                                                                                                                                                |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Generated or AI-assisted | Recorded with the tool, the provider terms reviewed at generation time, the prompt and the acceptance date ([assets](docs/assets.md)). Assets whose terms prevent public redistribution are rejected. |
| Licensed audio           | CC0 or compatible attribution licenses only. Recorded with the exact URL and attribution in `THIRD_PARTY_NOTICES.md`.                                                                                 |
| Excluded                 | Nothing extracted from commercial games; no prompts meant to reproduce existing copyrighted assets.                                                                                                   |
