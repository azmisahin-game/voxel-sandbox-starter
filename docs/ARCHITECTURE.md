# Architecture

## Runtime

- Vite builds the static game client into `dist/`.
- TypeScript owns UI, controls, game logic and local state.
- Three.js currently uses WebGL 2 for browser compatibility.
- Block material groups use `InstancedMesh` to reduce draw calls.
- Block edits rebuild only the affected material batch rather than every block group.
- The procedural island is 39×39 columns with meadow, sun-dune and frost-peak biomes.
- Twelve block materials include natural terrain, masonry, marble, translucent glass and emissive glowstone.
- Water, clouds, lighting, wildlife and player characters use original procedural geometry.
- IndexedDB stores the local world; JSON export/import moves a local world between devices.
- Solo drawing strokes are stored in localStorage. A Service Worker caches the app shell and same-origin build files after they are fetched.

## Modules

- `src/main.ts`: renderer lifecycle, UI wiring, saves, room messages, sky cycle and animation loop.
- `src/game/BlockWorld.ts`: deterministic terrain blocks, landmarks, material batching, raycast mining and placement.
- `src/game/blockTypes.ts`: twelve materials and validated block identifiers.
- `src/game/terrain.ts`: deterministic biome assignment, height field and world radius.
- `src/game/creatures.ts`: small procedurally modelled wildlife and deterministic wandering.
- `src/game/birthdayFestival.ts`: local-calendar-gated procedural celebration scene; no external assets.
- `src/game/guideSpirit.ts`: original floating guide character, proximity check and short dialogue.
- `src/game/CharacterAvatar.ts`: procedural humanoid model, eight outfit palettes, three hair variants, walking animation and deployable wind cape.
- `src/game/PlayerController.ts`: keyboard, pointer-lock mouse, touch look, virtual joystick, third-person camera, block collision, jumping, glide and paused-studio input.
- `src/game/audio.ts`: optional Web Audio ambience, synthesized game effects, glide wind and mute control.
- `src/game/artStudio.ts`: normalized, validated drawing strokes; canvas rendering; palette, eraser, undo and local stroke history.
- `src/game/worldData.ts`: save schema and input validation.
- `src/game/storage.ts`: IndexedDB persistence with a small localStorage fallback.
- `src/game/multiplayer.ts`: PeerJS Cloud signaling, invitation-only browser-hosted rooms, unique room outfit assignment, block/player/quest sync and validated shared art events.

## Multiplayer runtime

1. GitHub Pages serves the static client.
2. The room owner chooses **Arkadaşlarınla özel oda aç**. The client claims a random PeerJS ID and creates a random invitation token.
3. The host creates a URL fragment containing the room ID and secret token. The fragment is not sent as part of the normal HTTP page request.
4. The host checks the token during the initial WebRTC data-channel handshake. Clients without the token are rejected.
5. Each room accepts up to four players total. The browser host validates movement, block-edit limits and drawing payloads.
6. The host transfers a bounded world snapshot and the latest 40 drawing strokes to new guests.
7. Accepted drawing strokes are normalized to a 0–1 coordinate space, use a fixed palette, cap each stroke at 24 points and are limited by the host to avoid unbounded message sizes/rates.
8. A player can undo only their own last accepted stroke. The host can clear the shared canvas, lock new joins, remove guests or close the room.
9. Leaving as host ends the room; no host migration, cloud save or durable online gallery exists.
10. Solo IndexedDB world saves and local drawing history are independent of online rooms.

The invitation URL is a bearer secret, not an account-level friend verification system. Anyone who receives or is forwarded the complete link can join while the room is open. The client has no chat, voice, direct messages, free-text names or image uploads. The drawing canvas still permits user-generated drawings, so share the invitation only with trusted people.

The current user-facing start flow is invite-only. Legacy public quick-play code remains in the multiplayer module but is not surfaced from the game menu.

## Character and building feel

The player controller uses a third-person follow camera and an original wind-cape glide with forward steering and a capped descent speed. The model is stylized rather than photorealistic; outfit and accessory selection remain future work. The hotbar displays twelve building materials in two rows on small screens. Horizontal block collision remains a first layer, not a full capsule/physics engine.

## Boundaries

This is an evolving Creative-mode foundation, not a finished commercial game. Chunk streaming, full physics collision, inventory stacks, named save slots, longer quest lines, player cosmetics, photo mode, parkour/sports mini-games, Survival, crafting, persistent online worlds and host migration remain roadmap work.

## Performance direction

1. Keep world records separate from Three.js objects.
2. Use instancing and update only affected material batches.
3. Profile before adding shadow maps; shadow casting can multiply scene draw work.
4. Keep pixel ratio capped on touch devices.
5. Add chunk streaming and distance-based detail only after measuring the expanded island on a physical iPad.
6. Keep WebGL 2 as the stable baseline; evaluate WebGPURenderer only after iPad Safari/device testing.

## Persistence direction

Version the save schema. Add migrations when it changes. Validate every imported JSON file before touching the active world. Online room worlds and shared canvases are temporary; solo worlds and drawings remain local.
