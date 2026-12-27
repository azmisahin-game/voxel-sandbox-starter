# Roadmap

Status is deliberately conservative. Code-only milestones may be marked complete while device acceptance remains unchecked.

## v0.1.0 — playable foundation

- [x] Vite + TypeScript + Three.js project skeleton
- [x] Keyboard/touch movement and camera look foundation
- [x] Basic block mining and placement
- [x] Local save/load and JSON export/import
- [x] PWA shell, CI, Pages deployment and unit-test foundation
- [ ] Test on a real iPad and Windows browser

## v0.2.0 — richer Creative world

- [x] Expanded 39×39 generated island with three biomes
- [x] Eight block materials, landmarks, water, clouds and day/night cycle
- [x] Procedural bunnies and butterflies
- [x] Selective material-batch rebuild for faster block edits
- [x] Eight-slot hotbar layout on small screens
- [x] First horizontal collision layer for trees and placed blocks
- [x] Five collectible star shards and local/shared progress
- [x] Pırıltı guide spirit with exploration and glide hints
- [ ] Chunk streaming beyond the starter island
- [ ] Full capsule collision, terrain step handling and reliable block targeting
- [ ] Inventory stacks, persistent hotbar state and named local save slots
- [ ] Doors, lights, stairs and decorative building pieces
- [ ] Physical iPad/Windows performance and interaction test

## v0.3.0 — private co-op rooms

- [x] PeerJS client integration using free shared PeerJS Cloud signaling
- [x] Random room identifiers and secret invitation tokens
- [x] Shareable invitation URL and browser-side token validation
- [x] Four players per private room
- [x] Basic player presence and movement sync
- [x] Chunked world snapshot transfer and shared block edits
- [x] Host kick, lock and close controls
- [ ] Cross-network two-client tests on separate home Internet connections
- [ ] Physical iPad Safari ↔ Windows Chrome/Edge playtest
- [ ] Host migration and reconnect after host loss
- [ ] Stronger server-authoritative anti-cheat / persistence architecture

## v0.4.0 — character feel and atmosphere

- [x] Third-person follow camera and mouse/touch orbit
- [x] Procedural humanoid avatar with walk and idle motion
- [x] Four distinct room palette assignments
- [x] Wind-cape deployment and forward-steered glide
- [x] Synthesized ambience, jump/build/collect sounds and mute control
- [ ] More outfit, hair and accessory choices
- [ ] Emotes and character pose/photo mode
- [ ] Longer guide dialogue and side quests
- [ ] More animals and simple interactions
- [ ] Additional musical layers and independent volume control

## v0.5.0 — social creative studio

- [ ] Shared drawing wall with a color palette, stamps and undo
- [ ] Save and display group creations as gallery panels
- [ ] Photo mode and shareable in-game postcards
- [ ] Co-op parkour, exploration and timed collection challenges
- [ ] Optional sky-volleyball mini-game for friends

## v0.6.0 — Survival and crafting

- [ ] Distinct Creative and Survival rules
- [ ] Crafting recipes, crafting stations and progression
- [ ] Inventory stacks and persistent world entities
- [ ] Weather and more environmental events
- [ ] Shared, validated Survival rules for co-op

## v0.8.0 — device, network and offline hardening

- [ ] Physical iPadOS Safari testing
- [ ] Windows Chrome and Edge testing
- [ ] PWA installation and offline solo launch tests
- [ ] Network interruption, reconnect and host-loss testing
- [ ] Large-world save/load and import/export stress testing
- [ ] Accessibility, reduced motion and performance presets
- [ ] Child-safety review of invitations, privacy defaults and room moderation

## v1.0.0 — release

- [ ] All advertised features implemented and verified
- [ ] No critical or high-severity open defects
- [ ] Release notes, support instructions and known limitations
- [ ] GitHub Pages release and tagged downloadable web build
- [ ] Cross-network multiplayer acceptance tests pass
