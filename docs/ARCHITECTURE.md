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

## Multiplayer target architecture

The frontend and multiplayer server are separate deployable parts:

1. **Client:** GitHub Pages serves the Vite/Three.js app. It connects to a configured WSS endpoint only when a player chooses co-op.
2. **Room server:** a separately deployed Node.js service using Colyseus and `@colyseus/sdk`. Each private room represents one shared world session.
3. **Authority:** the room server validates movement, block edits, permissions, rate limits and world boundaries. Clients send input intents, not trusted state.
4. **Invitations:** private rooms are hidden from public listings, but room IDs alone do not authorize entry. Expiring and revocable invitation tokens are validated by the server, and each new guest waits for host approval.
5. **Persistence:** server-side world snapshots are stored separately from live room state. IndexedDB and JSON backups remain for solo/offline play.

The framework choice, child-safety rules, room protocol boundaries, hosting and acceptance criteria are defined in [MULTIPLAYER-DESIGN.md](MULTIPLAYER-DESIGN.md). **This architecture is planned, not yet implemented:** there is currently no live multiplayer endpoint, no server code and no cloud save.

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
