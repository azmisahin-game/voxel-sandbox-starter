# Architecture

## Runtime

- Vite builds a static site into `dist/`.
- TypeScript owns game state and controls.
- Three.js renders the 3D world using WebGL 2.
- The initial world groups blocks into `InstancedMesh` batches by material to keep draw calls modest.
- IndexedDB stores the last local world; JSON export/import supports moving a world to another device.
- A small Service Worker caches the app shell and same-origin build files after they are fetched.

## Modules

- `src/main.ts`: UI wiring, renderer lifecycle, save/import/export and PWA registration.
- `src/game/BlockWorld.ts`: deterministic starter island, block batches, raycast mining and placement.
- `src/game/PlayerController.ts`: keyboard, pointer-lock mouse, touch look and virtual joystick movement.
- `src/game/terrain.ts`: deterministic terrain helpers.
- `src/game/worldData.ts`: save schema and input validation.
- `src/game/storage.ts`: IndexedDB persistence with a small localStorage fallback.

## Boundaries

The initial implementation is a playable creative-mode foundation, not the full product. Survival rules, crafting recipes, inventory stack counts, entities, large chunk streaming, advanced terrain generation, settings, localization, and cloud synchronization remain roadmap work.

## Performance direction

1. Keep the world data separate from Three.js objects.
2. Use chunks and per-material batching before increasing world size.
3. Add frustum culling and distance-based detail where profiling proves useful.
4. Avoid real-time shadow maps on low-end mobile devices by default.
5. Cap pixel ratio on touch devices and provide quality presets later.
6. Profile on a physical iPad; desktop emulation is not a substitute.

## Persistence direction

Version the save schema. Add migrations when it changes. Validate every imported JSON file before touching the active world. Do not add cloud sync without authentication, authorization, deletion, privacy, and backup policies.
