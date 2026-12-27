# Roadmap

Status is deliberately conservative. Code-only milestones may be marked complete while device acceptance remains unchecked.

## v0.1.0 — playable foundation

- [x] Vite + TypeScript + Three.js project skeleton
- [x] Basic procedural island and instanced block rendering
- [x] First-person keyboard and mouse movement
- [x] Touch joystick and touch-look foundation
- [x] Basic block mining and placement
- [x] Local save/load and JSON export/import
- [x] PWA shell, CI, Pages deployment and unit-test foundation
- [ ] Test on a real iPad and Windows browser

## v0.2.0 — robust world and Creative mode

- [ ] Chunk streaming and deterministic multi-biome terrain
- [ ] Collision, reliable block targeting and improved mining feedback
- [ ] Inventory stacks, hotbar state and block selection persistence
- [ ] Multiple named local worlds and versioned save migration
- [ ] Doors, lights, stairs and decorative blocks
- [ ] iPad/desktop control polish and performance budgets

## v0.3.0 — one-click public quick play

- [x] PeerJS client integration using free shared PeerJS Cloud signaling
- [x] Automatic room scanning and browser-host election
- [x] Up to four players per public room and multiple room slots
- [x] Automatic player join without invite links or answer codes
- [x] Basic player presence and movement sync
- [x] Chunked world snapshot transfer and shared block edits
- [x] Host kick, lock and close controls
- [ ] Cross-network two-client tests on separate home Internet connections
- [ ] Physical iPad Safari ↔ Windows Chrome/Edge playtest
- [ ] Host migration and reconnect after host loss
- [ ] Stronger anti-cheat / authoritative server architecture

## v0.4.0 — Survival and crafting

- [ ] Distinct Creative and Survival rules
- [ ] Crafting recipes, crafting stations and progression
- [ ] Health, hunger, food, tools and resources
- [ ] Containers, item stacks and inventory persistence
- [ ] World options and difficulty settings

## v0.5.0 — living world

- [ ] Animal navigation and interactions
- [ ] Friendly NPCs and village structures
- [ ] Non-graphic, age-appropriate adventure encounters
- [ ] Day/night and weather systems
- [ ] Sound, music and volume controls
- [ ] Shared entity state for multiplayer worlds

## v0.8.0 — device, network and offline hardening

- [ ] Physical iPadOS Safari testing
- [ ] Windows Chrome and Edge testing
- [ ] PWA install testing
- [ ] Offline solo launch after first successful online load
- [ ] Network interruption, reconnect and host-loss testing
- [ ] Large-world save/load and import/export stress testing
- [ ] Accessibility, reduced motion and performance presets
- [ ] Child-safety review for public matchmaking and moderation

## v1.0.0 — release

- [ ] All advertised features implemented and verified
- [ ] No critical or high-severity open defects
- [ ] Release notes, support instructions and known limitations
- [ ] GitHub Pages release and tagged downloadable web build
- [ ] Cross-network multiplayer acceptance tests pass
