# Roadmap

Status is deliberately conservative. Code-only milestones may be marked complete while device acceptance remains unchecked.

## v0.1.0 — playable foundation

- [x] Vite + TypeScript + Three.js project skeleton
- [x] First-person movement and desktop/touch input foundation
- [x] Basic block mining and placement
- [x] Local save/load and JSON export/import
- [x] PWA shell, CI, Pages deployment and unit-test foundation
- [ ] Test on a real iPad and Windows browser

## v0.2.0 — richer Creative world

- [x] Expanded 39×39 generated island
- [x] Meadow, sun-dune and frost-peak biomes
- [x] Eight block materials including sand, snow and glowing star crystal
- [x] Crystal sanctuary and sunstone ruins
- [x] Animated lagoon, drifting clouds and day/night cycle
- [x] Procedural bunnies and butterflies
- [x] Selective material-batch rebuild for faster block edits
- [x] Eight-slot hotbar layout on small screens
- [x] First horizontal collision layer for trees and placed blocks
- [x] Hold-to-glide movement after jumping on desktop and touch
- [x] Five collectible star shards across the biomes
- [x] Pırıltı guide spirit with dialogue about exploration and gliding
- [x] Shared multiplayer shard discoveries and local solo quest progress
- [ ] Chunk streaming beyond the starter island
- [ ] Full capsule collision, terrain step handling and reliable block targeting around player-built structures
- [ ] Inventory stacks, persistent hotbar state and named local save slots
- [ ] Doors, lights, stairs and decorative building pieces
- [ ] Physical iPad/Windows performance and interaction test

## v0.3.0 — one-click public quick play

- [x] PeerJS client integration using free shared PeerJS Cloud signaling
- [x] Automatic room scanning and browser-host election
- [x] Up to four players per public room and 12 room slots
- [x] Automatic join without invite links or answer codes
- [x] Basic player presence and movement sync
- [x] Chunked world snapshot transfer and shared block edits
- [x] Host kick, lock and close controls
- [ ] Cross-network two-client tests on separate home Internet connections
- [ ] Physical iPad Safari ↔ Windows Chrome/Edge playtest
- [ ] Host migration and reconnect after host loss
- [ ] Friend-only private rooms without public strangers
- [ ] Stronger server-authoritative anti-cheat / persistence architecture

## v0.4.0 — exploration and character identity

- [x] Five collectible star fragments with a shared/local discovery counter
- [ ] More guide dialogue and short side quests
- [ ] Player outfit/color customization
- [ ] More animals and simple interactions
- [x] Hold-to-glide movement after jumping
- [ ] Soundtrack, ambient sounds and independent volume controls

## v0.5.0 — Survival and crafting

- [ ] Distinct Creative and Survival rules
- [ ] Crafting recipes, crafting stations and progression
- [ ] Health, food, tools and resources
- [ ] Containers, inventory stacks and save migration
- [ ] Weather and more environmental events
- [ ] Shared, validated Survival rules for co-op

## v0.8.0 — device, network and offline hardening

- [ ] Physical iPadOS Safari testing
- [ ] Windows Chrome and Edge testing
- [ ] PWA installation and offline solo launch tests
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
