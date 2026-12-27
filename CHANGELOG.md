# Changelog

All notable project changes will be recorded here.

## [0.4.0] - Unreleased

- Added a twelve-material building palette with brick, marble, transparent glass and emissive glowstone.
- Reworked the hotbar into a two-row, six-column layout for small screens.
- Added eight selectable outfit palettes and three hairstyle variants, with saved preferences and automatic unique outfit assignment in rooms.
- Added a collaborative drawing studio with a fixed color palette, eraser, variable brush width, personal undo and PNG export.
- Synced drawing strokes across private rooms; new guests receive the last 40 strokes.
- Added host-only shared canvas clearing and localStorage persistence for solo drawings.
- Added input pausing while the canvas is open and documented drawing safety boundaries.
- Added unit tests for stroke validation.

## [0.3.0] - Unreleased

- Replaced the user-facing public quick-play entry with invitation-only four-player rooms.
- Added random room IDs, secret invitation tokens, shareable URLs, token validation and a copy-link panel.
- Added a third-person follow camera and an original articulated humanoid player model.
- Added four distinct room palette assignments so active players receive different outfit colors.
- Reworked hold-to-glide into a forward-steered wind-cape glide with a slower descent.
- Added synthesized ambient wind and short jump, block, and star-discovery sound effects.
- Added an in-game sound on/off control.
- Added unit coverage for character construction, pose, animation and disposal.

## [0.2.0] - Unreleased

- Expanded the starter island with three deterministic biomes and landmarks.
- Added procedural wildlife and an animated day/night environment.
- Added a five-piece star-shard discovery route with solo local progress and shared room collection.
- Added a first horizontal collision layer for trees and blocks placed at player height.
- Added Pırıltı, a floating guide spirit with short in-world hints and a touch-friendly conversation prompt.
- Added a date-gated local celebration scene and calendar tests.
- Physical device and cross-network acceptance tests remain outstanding.

## [0.1.0] - Foundation

- Initial Vite, TypeScript and Three.js foundation.
- Keyboard/mouse and touch controls.
- Starter voxel island with block mining and placement.
- Local world save/load and JSON backup import/export.
- PWA shell, GitHub Actions CI and GitHub Pages deployment workflow.
- PeerJS-based multiplayer foundations, basic movement/presence sync and shared block updates.
- No chat, voice, accounts, ads or user profiles are included.
