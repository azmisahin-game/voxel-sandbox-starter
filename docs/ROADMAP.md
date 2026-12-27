# Roadmap

Status is deliberately conservative. Code-only milestones may be marked complete while deployment and device acceptance remain unchecked. The room server is not live until the separate Free-plan deployment has been completed.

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

- [x] Cloudflare Worker + SQLite-backed Durable Object room service code
- [x] Private four-player rooms; no public room browser or random matchmaking
- [x] Cryptographically random, hashed invitation tokens with expiry and use limits
- [x] One-time connection ticket and host approval before guests can interact
- [x] Fixed safe display-name list, no open text or voice chat
- [x] Bounded/rate-limited player presence updates and simple remote avatars
- [x] Shared block break/place with server validation and persisted room state
- [x] Host lock, kick, close room and inactivity-based data expiry
- [x] Same-device host resume using a browser-local owner key
- [ ] Deploy the Worker to the owner's Cloudflare Free account
- [ ] Two-client integration tests and physical iPad/Windows playtest
- [ ] Automatic guest reconnect, stronger movement authority and automated security tests
- [ ] Survival co-op with server-owned inventory/crafting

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
