# Interface, input and camera

First contact, UI, input mapping and the responsive camera.

## Browser first-contact experience and interface

### First launch and resume

At `/`, load only the engine, critical startup data, minimal UI, Fragment and starting-room resources. Show a small progress state only while necessary; no main menu, cinematic, sign-in or required click-to-start screen. Once ready, the player stands in the Sanctuary and controls the character immediately. Sound begins after the browser accepts a user gesture (first movement/touch, with unobtrusive muted feedback). If a valid save exists, resume at a safe checkpoint or validated safe saved location without requiring a slot selection.

Opening sequence: start on broad safe ground, subtle contextual input hint; a clearly reachable small step/gap teaches jump; a simple breakable object teaches attack; then an inviting vista and visible alternate path suggest exploration. No text wall. Tutorial prompts adapt to active input device and vanish after demonstrated actions. Teach advanced powers when obtained using a safe physical example, not a forced lengthy modal. Do not hide basic input help permanently; settings retain a controls reference.

### Minimal UI

Show small integrity pips, selected power icon, charge/cooldown information only as relevant, and unobtrusive map/pause controls. Mobile also shows touch actions. No permanent minimap, damage numbers, quest arrows, extensive inventory, intrusive achievement feed or RPG stats. The Fragment's core and material effects provide readable feedback; UI still shows necessary information in accessible form. Provide a map screen with discovered rooms, connections, biome boundaries, current location, checkpoints and player-set optional markers. Undiscovered areas remain vague; observed inaccessible gates can appear as neutral landmarks rather than explicit solution indicators. Fast travel only between activated major restoration chambers after a suitable initial discovery; no arbitrary teleport anywhere. Physical shortcuts should remain useful for nearby travel and exploration.

Pause/settings: resume, audio volumes/mute, control bindings, accessibility assists, graphics quality, fullscreen where supported, save export/import, reset room, new game (destructive confirmation), controls help and credits/license information. No account screens. Ensure focus, keyboard navigation, safe-area padding and readable text. Pause simulation when appropriate; do not allow pause menus or OS interrupts to leave actions stuck.

## Input and camera — desktop, mobile portrait and landscape

### Action abstraction

Map all devices onto logical actions with pressed/held/released edges and quantized aim vectors, independent of browser events. Clear held inputs on blur, pointer cancel, controller disconnect, orientation change and visibility changes. Prevent default browser gestures only in the active game interaction region, not across the entire site. Use Pointer Events, pointer capture and distinct pointer IDs for multi-touch. Support remapping, dead zones, last-active-device hints and accessibility options. Do not assume gamepad availability or permissions; feature-detect and fall back gracefully.

| Action                       | Keyboard/mouse initial binding        | Gamepad initial binding   | Touch initial binding                                                    |
| ---------------------------- | ------------------------------------- | ------------------------- | ------------------------------------------------------------------------ |
| Move / swim direction        | A/D or arrows; W/S for vertical swim  | Left stick/D-pad          | Left thumb directional area (horizontal on land, 2D in water)            |
| Jump/double jump/glide       | Space, hold glide on descent          | A / south                 | Large jump button                                                        |
| Dash                         | Shift                                 | RB                        | Dash button                                                              |
| Attack                       | J or primary mouse when not aiming    | X / west                  | Attack button                                                            |
| Power                        | K or secondary mouse, aim with cursor | RT, right stick           | Power button; drag to aim, release/cast or hold for sustained power      |
| Select power                 | Q/E, number keys 1–8                  | LB opens/cycles selection | Hold/tap dedicated small selector or radial selection, accessible cancel |
| Grapple / magnetic traversal | R (contextual target)                 | LT                        | Contextual traversal action near jump/dash                               |
| Personal gravity / interact  | F or contextual action                | Y / north                 | Contextual action with icon and target preview                           |
| Map                          | Tab                                   | View                      | Map icon                                                                 |
| Pause                        | Esc                                   | Menu                      | Pause icon                                                               |

Bindings are provisional; do not force eight tiny simultaneous touch buttons. Unlock controls only as needed. Contextual traversal/interact must have a clear priority when multiple targets are present, preview target and provide cancellation. Allow a dedicated remap for personal gravity or grapple if contextual ambiguity cannot be resolved. Touch power selection should not require stopping movement unnecessarily; pause/slow only if explicitly chosen as an assist and tested. Aim assistance favors reachable compatible targets without solving puzzles automatically. A user must be able to move + jump + use an appropriate action with reasonable two-thumb coordination. Test power selection/aim with one thumb free; offer tap-to-aim or toggled sustained powers if drag conflicts with movement.

Conventional virtual controls are baseline. Tilt/gesture controls are optional experiments only, never required for progression. Device orientation permissions and sensor availability vary; do not request them on launch. Implement only if they improve comfort and can be disabled. Controller support on mobile where browser permits; touch remains complete.

### Responsive camera

Same world coordinates, collisions, abilities and progression for all aspect ratios. Derive camera scale from a minimum playable world width/height and readable character size; initial targets ~16–20 WU wide on desktop, ~9–12 WU wide in portrait with vertical view expanded. At 360 CSS px width, player should remain readable (roughly 24–40 CSS px tall as an initial target, tune). Avoid simply cropping a 16:9 image or making the character tiny. Use predictive look-ahead based on horizontal velocity, local gravity, aiming and falling; damp camera motion and use room bounds without revealing future areas prematurely. Aim mode may temporarily pan/zoom within safe bounds. Ensure reachable landing positions and hazards are visible before commitment; use camera look-ahead, room layout or safe visual clues. Do not change collision geometry for phone users. Gravity rotation can rotate local framing only if it preserves readability and consistent input mapping; offer reduced motion.

Test at least 360×640, 390×844, 430×932 portrait; 844×390 landscape phone; tablet; 1280×720 and 1920×1080 desktop. Account for browser UI, dynamic viewport units (`100dvh` with fallback), `env(safe-area-inset-*)`, resize/orientation events and device pixel ratio. Cap render DPR on lower-end devices while keeping CSS input coordinates correct. All critical controls remain visible, reasonably sized (initial ≥44 CSS px target), distinguishable, and do not obscure important landing zones.

### Fullscreen / standalone

Offer a fullscreen button only when supported via feature detection (`document.fullscreenEnabled`, element `requestFullscreen` or supported equivalent). Call it from a direct user action, handle rejected promises and exit events, preserve game state. Android and desktop usually support arbitrary element fullscreen; iPhone Safari has partial support and cannot be assumed to provide video-style fullscreen for a canvas. Use edge-to-edge responsive viewport as the reliable fallback. Optional web app manifest with `display: standalone`, icons and home-screen guidance can improve immersion where supported; never require installation. A PWA/service worker is optional, not a release blocker, and must avoid stale content/cache version mismatches. Do not fake fullscreen or force orientation lock.
