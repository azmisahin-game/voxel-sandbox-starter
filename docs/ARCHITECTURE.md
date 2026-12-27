# Architecture

## Runtime

- Vite builds the static game client into `dist/`.
- TypeScript owns UI, controls, game logic and local state.
- Three.js currently uses WebGL 2 for broad browser compatibility.
- Block material groups use `InstancedMesh` to reduce draw calls.
- Block edits rebuild only the affected material batch rather than every block group.
- The procedural island is 39×39 columns with meadow, sun-dune and frost-peak biomes.
- Water, clouds, lighting, bunnies and butterflies are procedural meshes with no downloaded art assets.
- Player characters are built from original procedural geometry and animated with lightweight limb pivots.
- IndexedDB stores the local world; JSON export/import moves a local world between devices.
- A Service Worker caches the app shell and same-origin build files after they are fetched.

## Modules

- `src/main.ts`: renderer lifecycle, UI wiring, saves, PWA registration, sky cycle and animation loop.
- `src/game/BlockWorld.ts`: deterministic terrain blocks, landmarks, material batching, raycast mining and placement.
- `src/game/terrain.ts`: deterministic biome assignment, height field and world radius.
- `src/game/creatures.ts`: small procedurally modelled wildlife and deterministic wandering.
- `src/game/birthdayFestival.ts`: local-calendar-gated procedural celebration scene; no external assets.
- `src/game/guideSpirit.ts`: original floating guide character, proximity check and short dialogue.
- `src/game/CharacterAvatar.ts`: procedural humanoid model, palette assignment, walking animation and deployable wind-cape surfaces.
- `src/game/PlayerController.ts`: keyboard, pointer-lock mouse, touch look, virtual joystick, third-person camera, block collision, jumping and forward-steered hold-to-glide.
- `src/game/audio.ts`: optional Web Audio ambience, synthesized game effects, glide wind and mute control.
- `src/game/worldData.ts`: save schema and input validation.
- `src/game/storage.ts`: IndexedDB persistence with a small localStorage fallback.
- `src/game/multiplayer.ts`: PeerJS Cloud signaling, invitation-only browser-hosted rooms and state synchronization.

## Multiplayer runtime

1. GitHub Pages serves the static client.
2. The room owner chooses **Arkadaşlarınla özel oda aç**. The client claims a random PeerJS ID and creates a random invitation token.
3. The host creates a URL fragment containing the room ID and secret token. The fragment is not sent as part of the normal HTTP page request; invited players open the link and choose **Davet bağlantısıyla katıl**.
4. The host checks the token during the initial WebRTC data-channel handshake. Clients without the token are rejected.
5. Each room accepts up to four players total. The browser host validates basic player movement and block-edit limits and relays accepted updates.
6. The host can lock new joins, remove guests or close the room. Leaving as host ends the room; no host migration or shared persistent save exists.
7. Solo IndexedDB saves are independent of online rooms.

The invitation URL is a bearer secret, not an account-level friend verification system. Anyone who receives or is forwarded the complete link can join while the room is open. Share it only with the intended group. The client has no chat, voice, direct messages or custom free-text names.

The current user-facing start flow is invite-only. Legacy public quick-play code remains in the multiplayer module but is not surfaced from the game menu.

The player controller now uses a third-person follow camera and an original wind-cape glide with forward drift and a capped descent speed. The character model is deliberately stylized rather than photorealistic; outfit selection is still future work. Horizontal block collision remains a first layer, not a full capsule/physics engine.

## Boundaries

This is still an early Creative-mode foundation, not the finished game. Inventory stacks, full physics collision, chunk streaming, longer quest lines, player cosmetics, collaborative drawing tools, mini-games, Survival, crafting, entity persistence and named save slots remain roadmap work.

## Performance direction

1. Keep world records separate from Three.js objects.
2. Use instancing and update only affected material batches.
3. Profile before adding shadow maps; shadow casting can multiply scene draw work.
4. Keep pixel ratio capped on touch devices.
5. Add chunk streaming and distance-based detail only after measuring the expanded island on a physical iPad.
6. Keep WebGL 2 as the stable baseline; evaluate WebGPURenderer as an optional enhancement only after iPad Safari testing confirms the browser/device path.

## Persistence direction

Version the save schema. Add migrations when it changes. Validate every imported JSON file before touching the active world. Online room worlds are temporary; solo saves remain local.
