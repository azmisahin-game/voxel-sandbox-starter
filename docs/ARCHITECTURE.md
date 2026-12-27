# Architecture

## Runtime

- Vite builds the static game client into `dist/`.
- TypeScript owns client presentation, controls and local UI state.
- Three.js renders the 3D world using WebGL 2.
- The initial world groups blocks into `InstancedMesh` batches by material to keep draw calls modest.
- IndexedDB stores the last local world; JSON export/import supports moving a world to another device.
- A Service Worker caches the app shell and same-origin build files after they are fetched.

## Modules

- `src/main.ts`: UI wiring, renderer lifecycle, save/import/export and PWA registration.
- `src/game/BlockWorld.ts`: deterministic starter island, block batches, raycast mining and placement.
- `src/game/PlayerController.ts`: keyboard, pointer-lock mouse, touch look and virtual joystick movement.
- `src/game/terrain.ts`: deterministic terrain helpers.
- `src/game/worldData.ts`: save schema and input validation.
- `src/game/storage.ts`: IndexedDB persistence with a small localStorage fallback.
- `src/game/multiplayer.ts`: PeerJS Cloud quick-play rendezvous, browser-hosted WebRTC rooms and state sync.

## Multiplayer runtime

1. GitHub Pages serves only the static game client.
2. On **Hemen çevrimiçi oyna**, the client uses PeerJS Cloud's shared signaling endpoint.
3. The client tries app-specific room IDs in order. The first visitor to claim an available ID becomes that room's host; later clients connect to it.
4. WebRTC data channels carry player movement, room state and block changes. STUN/TURN fallback settings are included for networks that need connectivity assistance.
5. Each room host keeps up to four players, validates bounded movement/block edits and relays the accepted state.
6. The 12 room slots are independent. Solo IndexedDB saves are not shared with public rooms.

Quick play is a public matchmaking pool, not a private friend-room system. No user account, invitation code, or user-managed server is needed, but the shared PeerJS Cloud service is an external dependency. Its availability is not guaranteed. Rooms are ephemeral and end when their host browser leaves.

## Boundaries

The initial implementation is a playable Creative-mode foundation, not the full product. Survival rules, crafting recipes, inventory stack counts, entities, large chunk streaming, advanced terrain generation, settings and localization remain roadmap work.

## Performance direction

1. Keep world data separate from Three.js objects.
2. Use chunks and per-material batching before increasing world size.
3. Add frustum culling and distance-based detail where profiling proves useful.
4. Avoid real-time shadow maps on low-end mobile devices by default.
5. Cap pixel ratio on touch devices and provide quality presets later.
6. Profile on a physical iPad; desktop emulation is not a substitute.

## Persistence direction

Version the save schema. Add migrations when it changes. Validate every imported JSON file before touching the active world. Public quick-play worlds are temporary; solo saves remain local.
