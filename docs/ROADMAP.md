# Roadmap

Status is deliberately conservative. Code-only milestones may be marked complete while device acceptance remains unchecked.

## v0.1.0 — playable foundation (CI verified)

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

## v0.3.0 — friends-only local co-op

- [x] Direct WebRTC data-channel implementation without room/signaling/STUN/TURN services
- [x] Manual offer/answer invitation pairing UI
- [x] Private four-player room cap and fixed safe display names
- [x] Host approval, lock, kick and close controls
- [x] Basic player presence and shared block edits
- [ ] Same-Wi-Fi two-client integration tests
- [ ] Physical iPad Safari ↔ Windows Chrome/Edge playtest
- [ ] More robust world snapshot chunking and guest reconnect
- [ ] Cross-Internet play (requires a separate decision on signaling/relay infrastructure)

## v0.4.0 — Survival and crafting

- [ ] Distinct Creative and Survival rules
- [ ] Crafting recipes, crafting stations and progression
- [ ] Health, hunger, food, tools and resources
- [ ] Containers, item stacks and inventory persistence
- [ ] World options and difficulty settings
- [ ] Shared, validated Survival rules for co-op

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
- [ ] Local network interruption and reconnect testing
- [ ] Large-world save/load and import/export stress testing
- [ ] Accessibility, reduced motion and performance presets
- [ ] Child-safety review for invitation, approval and local room lifecycle

## v1.0.0 — release

- [ ] All advertised features implemented and verified
- [ ] No critical or high-severity open defects
- [ ] Release notes, support instructions and known limitations
- [ ] GitHub Pages release and tagged downloadable web build
- [ ] Local co-op acceptance tests pass on target devices
