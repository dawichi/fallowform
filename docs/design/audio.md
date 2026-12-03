# Audio bible

**Status:** not implemented (TODO FF-005).

Adventure-first atmospheric music: original motifs, soft synths, glass harmonics, resonant bells, warm pads, sparse percussion and organic-sounding ambience. Each region has its own sound character but shares tonal/texture motifs; the Origin combines themes from prior regions. Prefer code-authored composition and DSP, render to optimized files at development time where beneficial. Runtime adaptive playback/synthesis uses ordinary deterministic audio logic, not AI. No requirement for voice acting.

| Region    | Musical/ambient character                                      |
| --------- | -------------------------------------------------------------- |
| Sanctuary | Warm soft chords, distant bells, leaves, trickling water       |
| Foundry   | Metallic percussion, furnace rumble, sparks, mechanical rhythm |
| Archives  | Muffled resonances, flowing water, dripping chambers           |
| Expanse   | Sparse crystalline tones, ice cracks, subdued wind             |
| Mycelium  | Organic irregular rhythms, soft spore-like textures            |
| Aerium    | Airy expansive pads, wind gusts, distant chimes                |
| Resonance | Tuned crystal harmonics, electric pulses, resonant tails       |
| Glass     | Dry textures, sand hiss, sparse shimmering notes               |
| Iron      | Machine rhythms, rails, gears and low metallic tones           |
| Mire      | Wet bubbles, corroded metal, slow uncertain harmonics          |
| Inversion | Warped/reversed-sounding harmonics, directional motion         |
| Origin    | Layered motifs from preceding regions, warm resolution         |

Implement Web Audio buses: master, music, ambience, gameplay effects, UI. Resume `AudioContext` after a valid gesture, handle visibility changes, interruptions and device limitations. Provide volume controls and mute; no sudden clipping. Loops should be seamless; use crossfade between areas, adaptive layers for danger/bosses and bounded sound concurrency. Aggregate simulation sound by material activity/region, not one source per cell. Sizzle intensity reflects evaporation, fire crackle reflects fuel, flow reflects liquid movement, electricity reflects active conduits. Movement/attacks get distinct transient cues; do not make crucial signals audio-only. Use spatial panning conservatively; essential telegraphs remain audible even when camera moves. Test mobile audio unlock, looping, peak levels, repeated effects and mute persistence.
