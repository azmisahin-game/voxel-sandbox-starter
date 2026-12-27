# Roadmap

Status is deliberately conservative. Only implemented and CI-verified work is marked complete. Multiplayer below is a designed milestone, not a live service.

## v0.1.0 — playable foundation (CI verified)

- [x] Vite + TypeScript + Three.js project skeleton
- [x] Basic procedural island and instanced block rendering
- [x] First-person keyboard and mouse movement
- [x] Touch joystick and touch-look foundation
- [x] Basic block mining and placement
- [x] Local save/load and JSON export/import
- [x] PWA shell, CI, Pages deployment and unit-test foundation
- [x] Typecheck, lint, six unit tests and production build pass in GitHub Actions
- [ ] Test on a real iPad and Windows browser

## v0.2.0 — robust world and Creative mode

- [ ] Chunk streaming and deterministic multi-biome terrain
- [ ] Collision, reliable block targeting and improved mining feedback
- [ ] Inventory stacks, hotbar state and block selection persistence
- [ ] Multiple named local worlds and versioned save migration
- [ ] Doors, lights, stairs and decorative blocks
- [ ] iPad/desktop control polish and performance budgets

## v0.3.0 — friends-only multiplayer (Creative co-op)

- [ ] Colyseus Node.js authoritative server in a separate deployable folder/service
- [ ] Private four-player rooms; no public room browser or random matchmaking
- [ ] Cryptographically random, expiring and revocable invitations
- [ ] Host approval before guests can interact
- [ ] Fixed safe display-name list, no open text or voice chat
- [ ] Player presence, validated movement and interpolation
- [ ] Shared block break/place with server-side validation
- [ ] Host lock, kick, close room and graceful reconnect
- [ ] Server-side save/load for the owner's shared world
- [ ] Two-client integration tests and physical iPad/Windows playtest
- [ ] Select a server host only after tests; no paid hosting without owner approval

## v0.4.0 — Survival and crafting

- [ ] Distinct Creative and Survival rules
- [ ] Crafting recipes, crafting stations and progression
- [ ] Health, hunger, food, tools and resources
- [ ] Containers, item stacks and inventory persistence
- [ ] World options and difficulty settings
- [ ] Server-authoritative Survival rules in co-op (no client-trusted inventory)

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
- [ ] Network interruption, reconnect and room-full testing
- [ ] Large-world save/load and import/export stress testing
- [ ] Accessibility, reduced motion and performance presets
- [ ] Child-safety review for invitation, approval, moderation and data retention

## v1.0.0 — release

- [ ] All advertised features implemented and verified
- [ ] No critical or high-severity open defects
- [ ] Release notes, support instructions and known limitations
- [ ] GitHub Pages release and tagged downloadable web build
- [ ] Multiplayer service deployed and monitored, if owner-approved
