# Architecture

## Runtime

- Vite builds the static game client into `dist/`.
- TypeScript owns UI, controls, game logic and local state.
- Three.js currently uses WebGL 2 for broad browser compatibility.
- Block material groups use `InstancedMesh` to reduce draw calls.
- Block edits rebuild only the affected material batch rather than every block group.
- The procedural island is 39×39 columns with meadow, sun-dune and frost-peak biomes.
- Water, clouds, lighting, bunnies and butterflies are procedural meshes with no downloaded art assets.
- IndexedDB stores the local world; JSON export/import moves a local world between devices.
- A Service Worker caches the app shell and same-origin build files after they are fetched.

## Modules

- `src/main.ts`: renderer lifecycle, UI wiring, saves, PWA registration, sky cycle and animation loop.
- `src/game/BlockWorld.ts`: deterministic terrain blocks, landmarks, material batching, raycast mining and placement.
- `src/game/terrain.ts`: deterministic biome assignment, height field and world radius.
- `src/game/creatures.ts`: small procedurally modelled wildlife and deterministic wandering.
- `src/game/birthdayFestival.ts`: local-calendar-gated procedural celebration scene; no external assets.
- `src/game/guideSpirit.ts`: original floating guide character, proximity check and short dialogue.
- `src/game/PlayerController.ts`: keyboard, pointer-lock mouse, touch look, virtual joystick, step-aware movement, block collision and hold-to-glide.
- `src/game/worldData.ts`: save schema and input validation.
- `src/game/storage.ts`: IndexedDB persistence with a small localStorage fallback.
- `src/game/multiplayer.ts`: PeerJS Cloud rendezvous, browser-hosted WebRTC rooms and state synchronization.

## Multiplayer runtime

1. GitHub Pages serves the static client.
2. On **Hemen çevrimiçi oyna**, the client uses PeerJS Cloud's shared signaling service.
3. The client scans 12 app-specific room IDs. The first visitor to claim an available ID becomes that room's browser host.
4. Later players connect to the room over WebRTC data channels. STUN/TURN fallbacks help on networks that cannot establish a direct peer path.
5. Each room accepts up to four players total. The browser host validates basic movement and block-edit limits and relays accepted updates.
6. A host leaving ends that room; no host migration or shared persistent save exists.
7. Solo IndexedDB saves are independent of public rooms.

The current theoretical room-slot ceiling is 12×4 = 48 players distributed over separate rooms. This is not a guaranteed PeerJS Cloud capacity or a promise of stable global concurrency. PeerJS documents that a single browser peer generally handles a handful of concurrent connections well; the four-player cap keeps each browser-host to three guest links.

Quick play is a public matchmaking pool, not a private friend-room service. No account, invitation code or user-managed server is required, but PeerJS Cloud and public ICE endpoints are external dependencies with no uptime guarantee from this project.

The player controller uses a lightweight horizontal footprint test against nearby block cells and a hold-to-glide fall-speed modifier. It is a first collision layer, not a full capsule/physics engine; slopes, stairs and moving entities still need dedicated work.

## Boundaries

This is still an early Creative-mode foundation, not the finished game. Inventory stacks, full physics collision, chunk streaming, longer quest lines, player cosmetics, Survival, crafting, entity persistence and named save slots remain roadmap work.

## Performance direction

1. Keep world records separate from Three.js objects.
2. Use instancing and update only affected material batches.
3. Profile before adding shadow maps; shadow casting can multiply scene draw work.
4. Keep pixel ratio capped on touch devices.
5. Add chunk streaming and distance-based detail only after measuring the expanded island on a physical iPad.
6. Keep WebGL 2 as the stable baseline; evaluate WebGPURenderer as an optional enhancement only after iPad Safari testing confirms the browser/device path.

## Persistence direction

Version the save schema. Add migrations when it changes. Validate every imported JSON file before touching the active world. Public quick-play worlds are temporary; solo saves remain local.
