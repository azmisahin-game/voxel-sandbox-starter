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
- [x] Third-person follow camera with mouse/touch orbit controls
- [x] Wind-cape glide with forward steering and slower descent
- [x] Block mining, placement and local world save/load
- [x] JSON world backup import/export
- [x] PWA shell, service worker, CI and GitHub Pages deployment
- [x] Procedural articulated player characters with walking/jump/glide animation
- [x] Four distinct character color palettes, assigned uniquely within a room
- [x] Synthesized ambient wind, movement and discovery sounds with a mute control
- [x] Invitation-only four-player rooms with a shareable secret-link token
- [x] Shared player/block state and host kick/lock/close controls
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

Open [Little Realms](https://azmisahin-game.github.io/voxel-sandbox-starter/). Choose **Arkadaşlarınla özel oda aç** to create a room, then copy the invitation link from the player panel and send it to the people you know. Friends open that link and choose **Davet bağlantısıyla katıl**. Each room holds up to four players, including its host.

The invitation URL contains a random room ID and secret token. Anyone who receives or is forwarded that link can join, so share it only with the intended friends. The host can lock new joins, remove a guest or close the room.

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

The friend-room flow uses the free, shared PeerJS Cloud service for signaling. It does not require accounts, a user-managed server or a paid subscription. Gameplay data normally travels directly between browsers over WebRTC; STUN/TURN fallback servers may relay traffic when direct connectivity is not possible.

Rooms are created by one browser and joined with a shareable invitation URL containing a random PeerJS room ID and a secret token. This is **link-based access, not verified friend identity**: anyone who obtains the link can enter until the host locks the room. Share it only with intended friends. Display names are selected from a fixed list. There is no text chat, voice chat, direct messaging, friend search or custom profile. Each room has a four-player cap; its browser host can kick players, lock new joins or close the room.

The first player's browser hosts the room. If the host closes the tab, loses connection or leaves, the room ends and everyone is disconnected. Shared world state is temporary, not a cloud save. PeerJS Cloud is a free shared service, not a dedicated production backend or uptime guarantee. Some restrictive networks may still fail to connect. If online play is unavailable, solo play remains available.

The game intentionally has no chat or voice communication. Do not share real names, contact details, school information or location in an invitation or other online context. Supervise online play as appropriate.

## PWA and offline behavior

The app includes a web app manifest, app icons and a service worker. The service worker caches the app shell and same-origin build files after they are fetched. On iPad, open the site in Safari and use **Share → Add to Home Screen**. Offline launch should be checked on a physical device after the app has loaded online at least once. Solo play is separate from online matchmaking.

## Documents

Read `AGENTS.md`, then `docs/PROJECT-VISION.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/QUALITY-GATES.md`, `docs/DEVICE-TESTING.md` and `docs/MULTIPLAYER-DESIGN.md`.

## Original content and license

Little Realms is an original voxel sandbox project. Do not use Minecraft branding, proprietary assets, textures, source code or confusingly similar trade dress. Licensed under MIT; see `LICENSE`.
