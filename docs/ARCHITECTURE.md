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

## Multiplayer runtime

The solo client and multiplayer room service are separate deployable parts:

1. **Client:** GitHub Pages serves the Vite/Three.js app. The client connects to the configured VITE_MULTIPLAYER_URL only when a player chooses co-op.
2. **Room service:** Cloudflare Workers routes requests to one SQLite-backed Durable Object per private room. WebSockets use the Hibernation API.
3. **Authorization:** a private room ID is not a password. The service checks a hashed invitation token, then issues a one-time, short-lived connection ticket. Every guest remains pending until the owner approves them.
4. **Shared state:** the Durable Object validates bounded player movement, validates block type/coordinates and rate-limits block edits. Accepted block edits are persisted and broadcast to approved players.
5. **Retention:** room data expires after 30 days without activity; a room explicitly closed by its owner is deleted after a 24-hour grace period.
6. **Host resume:** a same-device host resume key is stored in local browser storage; guest automatic reconnect remains future work.
7. **Offline boundary:** solo worlds remain in IndexedDB and can be exported/imported as JSON. The shared room snapshot is separate.

The implementation is in server/src/index.js, wrangler.jsonc, and src/game/multiplayer.ts. The no-cost deployment steps and finite free-tier limits are documented in FREE-MULTIPLAYER-SETUP.md. The code is present, but the Worker is not yet deployed to the owner's account and real iPad/Windows multiplayer testing remains outstanding.

GitHub Pages is a static client host; it does not provide a persistent authoritative game server.

## Boundaries

The initial implementation is a playable Creative-mode foundation, not the full product. Survival rules, crafting recipes, inventory stack counts, entities, large chunk streaming, advanced terrain generation, settings, localization, and multiplayer remain roadmap work.

## Performance direction

1. Keep world data separate from Three.js objects.
2. Use chunks and per-material batching before increasing world size.
3. Add frustum culling and distance-based detail where profiling proves useful.
4. Avoid real-time shadow maps on low-end mobile devices by default.
5. Cap pixel ratio on touch devices and provide quality presets later.
6. Profile on a physical iPad; desktop emulation is not a substitute.

## Persistence direction

Version the save schema. Add migrations when it changes. Validate every imported JSON file before touching the active world. Do not add cloud saves without authentication, authorization, deletion, privacy, and backup policies.
