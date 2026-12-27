# Little Realms

**A cozy, original 3D voxel adventure sandbox for iPad and Windows.**

Little Realms is a browser-first world for building, exploring and playing with friends. One web app supports touch controls on iPad and keyboard/mouse on Windows. The project is evolving toward a colorful, storybook fantasy world with original regions, landmarks and friendly creatures.

## Current status

- [x] Vite + TypeScript + Three.js foundation
- [x] Expanded 39×39 island with three deterministic biomes: meadow, sun dunes and frost peaks
- [x] Glowing crystal sanctuary, sunstone ruins, animated lagoon, drifting clouds and a day/night sky
- [x] Procedural friendly bunnies and butterflies
- [x] Pırıltı, a floating guide spirit with nearby dialogue and exploration/gliding hints
- [x] Eight build materials, including sand, snow and star crystal
- [x] Basic first-person movement, mouse look and touch joystick/look
- [x] Hold-to-glide movement after jumping on Windows and iPad
- [x] Block mining, placement and local world save/load
- [x] JSON world backup import/export
- [x] PWA shell, service worker, CI and GitHub Pages deployment
- [x] One-click public quick-play matchmaking with PeerJS
- [x] Automatic room scanning, four-player rooms and shared player/block state
- [x] Date-gated local celebration scene and automated calendar tests
- [ ] Two real devices tested across separate home networks
- [x] Basic horizontal collision against trees and player-built blocks
- [ ] More complete collision, robust block targeting, inventory stacks and named save slots
- [x] Five hidden star shards with shared multiplayer and local solo progress
- [ ] More guided quests, player cosmetics and more wildlife
- [ ] Survival, crafting, weather and richer multiplayer persistence
- [ ] Physical iPad/PWA/offline acceptance testing

Features are only marked complete after implementation and verification.

## Play

Open [Little Realms](https://azmisahin-game.github.io/voxel-sandbox-starter/) and choose **Hemen çevrimiçi oyna**. The client automatically joins the first available public quick-play room. Full rooms are skipped. Each room holds up to four players, including its host.

There are 12 app-specific room slots in the current matchmaking code. That is a theoretical ceiling of 48 players across all rooms, not a guaranteed service capacity. The shared PeerJS Cloud and each room host's browser/network are external practical limits.

Choose **Tek başıma oyna** for solo play without connecting to the multiplayer service.

## Development

Requirements: Node.js 20.19+ and npm.

```bash
npm install
npm run dev
```

Checks:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

Open the Vite development URL at `/voxel-sandbox-starter/` because this repository is configured for GitHub Pages project-path hosting.

## GitHub Pages

Target URL: https://azmisahin-game.github.io/voxel-sandbox-starter/

The Pages workflow builds and deploys `dist/` on pushes to `main`. In GitHub, verify **Settings → Pages → Build and deployment → Source → GitHub Actions**.

## Multiplayer, privacy and limits

Quick play uses the free, shared PeerJS Cloud service for signaling. The game does not require a user account, invite code, room setup, Cloudflare account or paid subscription. Gameplay data normally travels directly between browsers over WebRTC; STUN/TURN fallback servers may relay traffic when direct connectivity is not possible.

Rooms are **public matchmaking pools**, not private friend rooms. Players may meet people they do not know. Display names are selected from a fixed list. There is no text chat, voice chat, direct messaging, friend search or custom profile. Each room has a four-player cap; its browser host can kick players or lock/close the room.

The first player's browser hosts that room. If the host closes the tab, loses connection or leaves, the room ends and everyone is disconnected. Shared world state is temporary, not a cloud save. PeerJS Cloud is a free shared service, not a dedicated production backend or uptime guarantee. Some restrictive networks may still fail to connect. If matchmaking is unavailable, solo play remains available.

Because public quick play can include strangers, children should use it with appropriate adult supervision. Do not share real names, contact details, school information or location in any online game. There is intentionally no chat feature.

## PWA and offline behavior

The app includes a web app manifest, app icons and a service worker. The service worker caches the app shell and same-origin build files after they are fetched. On iPad, open the site in Safari and use **Share → Add to Home Screen**. Offline launch should be checked on a physical device after the app has loaded online at least once. Solo play is separate from online matchmaking.

## Documents

Read `AGENTS.md`, then `docs/PROJECT-VISION.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/QUALITY-GATES.md`, `docs/DEVICE-TESTING.md` and `docs/MULTIPLAYER-DESIGN.md`.

## Original content and license

Little Realms is an original voxel sandbox project. Do not use Minecraft branding, proprietary assets, textures, source code or confusingly similar trade dress. Licensed under MIT; see `LICENSE`.
