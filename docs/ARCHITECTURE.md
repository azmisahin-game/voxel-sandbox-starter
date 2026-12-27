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
- `src/game/multiplayer.ts`: direct peer-to-peer WebRTC rooms and host-led state relay.

## Multiplayer runtime

The no-service co-op mode connects devices directly. It has no application server, signaling service, STUN server, TURN relay, Cloudflare Worker or paid multiplayer provider.

1. The host creates a WebRTC offer with an empty ICE-server list and shares it in a game invitation link.
2. The guest opens the invitation and generates an answer code.
3. The guest sends that answer code to the host out-of-band; the host pastes it into the still-open room.
4. The two browsers establish a WebRTC data channel and exchange player/world events directly.
5. The host controls the room roster and approval state, validates basic movement and block edit bounds, and relays accepted events to other guests.

Because there is no STUN/TURN service, this is a same-local-network feature, not guaranteed cross-Internet matchmaking. The Wi-Fi router must allow wireless clients to communicate. The host browser must remain open; the room currently exists only in that live page.

GitHub Pages is only the static file host for the game client. It does not carry the live multiplayer messages.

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

Version the save schema. Add migrations when it changes. Validate every imported JSON file before touching the active world. Do not add cloud saves without authentication, authorization, deletion, privacy and backup policies.
