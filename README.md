# Little Realms

**A cozy, original 3D voxel sandbox for iPad and Windows.**

Little Realms is a browser-first building and exploration game. The same web app is designed for touch controls on iPad and keyboard/mouse on desktop. This repository contains an early playable Creative-mode foundation, not the finished game.

## Current status

- [x] Vite + TypeScript + Three.js foundation
- [x] Small deterministic voxel island rendered in instanced batches
- [x] Basic first-person movement, mouse look and touch joystick/look
- [x] Basic block mining and placement
- [x] Local world save/load and JSON import/export
- [x] PWA shell, service worker and GitHub Actions workflows
- [x] Initial unit tests and production build workflow
- [x] One-click public quick-play matchmaking with PeerJS
- [x] Automatic room scanning; each room supports up to four players
- [x] Peer-hosted world state and shared block/player updates
- [ ] Two real devices tested across different home networks
- [ ] Improve the world with chunk streaming, collision, inventory and save slots
- [ ] Survival, crafting, animals/NPC systems and environmental gameplay
- [ ] Physical iPad, PWA installation and offline acceptance testing

Features are only marked complete after implementation and verification.

## Play

Open [Little Realms](https://azmisahin-game.github.io/voxel-sandbox-starter/), then choose **Hemen çevrimiçi oyna**. The client joins the first available public quick-play room. If a room is full, it tries the next room. Each room has up to four players.

There is also a **Tek başıma oyna** option that does not connect to the multiplayer service.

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

## Multiplayer, privacy and important limits

Quick-play uses the free, shared PeerJS Cloud service for the initial peer handshake. The game does not require a user account, invite code, room setup, Cloudflare account or paid subscription. Gameplay data normally travels directly between browsers over WebRTC; ICE fallback servers may relay traffic when direct connectivity is not possible.

Rooms are public matchmaking pools, not private friend rooms. Players may meet people they do not know. Display names are picked from a fixed list. There is no public chat, text messaging, voice chat, friend search or direct messaging. Each room has a four-player cap, and its browser host can kick players or lock the room.

A room is hosted by the first player's browser tab. If that host closes the tab, loses connection or leaves, the room ends and the other players are disconnected. Shared world state is temporary; it is not a cloud save. PeerJS Cloud is a free shared service, not a dedicated or guaranteed production backend. Some restrictive networks may still fail to connect, especially when TURN relay paths are blocked. If the matchmaking service is unavailable, solo play remains available.

The quick-play mode is open to strangers, so it should only be used with appropriate adult supervision for children. No personal details should be shared in the game (there is no chat feature).

## PWA and offline behavior

The app includes a web app manifest, app icons and a service worker. The service worker caches the app shell and same-origin build files after they are fetched. For iPad, open the site in Safari and use **Share → Add to Home Screen**. Offline launch should be checked on the physical device after the app has loaded online at least once. Solo play is separate from online matchmaking.

## Documents

Read `AGENTS.md`, then `docs/PROJECT-VISION.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/QUALITY-GATES.md`, `docs/DEVICE-TESTING.md` and `docs/MULTIPLAYER-DESIGN.md`.

## Original content and license

Little Realms is an original voxel sandbox project. Do not use Minecraft branding, proprietary assets, textures, source code or confusingly similar trade dress. Licensed under MIT; see `LICENSE`.
