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
- [x] Direct WebRTC friend-room code with no room server, account, STUN or TURN service
- [ ] Verify same-Wi-Fi connection with two real devices (iPad Safari + Windows Chrome/Edge)
- [ ] Improve the world with chunk streaming, collision, inventory and save slots
- [ ] Survival, crafting, animals/NPC systems and environmental gameplay
- [ ] Physical iPad, PWA installation and offline acceptance testing

Features are only marked complete after implementation and verification.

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

## PWA and offline behavior

The app includes a web app manifest, app icons and a service worker. The service worker caches the app shell and same-origin build assets after they are fetched. For iPad, open the site in Safari and use **Share → Add to Home Screen**. Offline launch should be checked on the physical device after the app has loaded online at least once.

## Saves, privacy and friends play

Solo world saves are stored locally in IndexedDB (with a small localStorage fallback). Use export/import to move a solo world between devices.

The friends mode uses direct WebRTC data channels. It does not call a room server, signaling server, STUN service, TURN relay, Cloudflare, or a paid multiplayer provider. One device hosts the room; other devices connect directly to it. The first connection is paired by sharing the invite link and returning a short-lived connection description code. The host approves each player before they can build.

**Important network boundary:** this no-service mode is intended for devices on the **same Wi-Fi network**. It is not a guaranteed way to connect friends in different homes. Cross-Internet NAT traversal generally needs a signaling and/or relay service; those services are deliberately not used here. The host must keep the game open while the room is being played. Closing the host tab ends the room.

There is no public lobby, random matchmaking, text chat, voice chat or open friend search. The room is limited to four players. The code has not yet passed a two-physical-device playtest, so treat the friend mode as experimental until that is completed.

## Documents

Read `AGENTS.md`, then `docs/PROJECT-VISION.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/QUALITY-GATES.md`, `docs/DEVICE-TESTING.md` and `docs/MULTIPLAYER-DESIGN.md`.

## Original content and license

Little Realms is an original voxel sandbox project. Do not use Minecraft branding, proprietary assets, textures, source code or confusingly similar trade dress. Licensed under MIT; see `LICENSE`.
