# Little Realms

**A cozy, original 3D voxel sandbox for iPad and Windows.**

Little Realms is a browser-first building and exploration game. The same web app is designed for touch controls on iPad and keyboard/mouse on desktop. This repository contains the initial playable Creative-mode foundation, not the finished game.

## Current status

- [x] Vite + TypeScript + Three.js foundation
- [x] Small deterministic voxel island rendered in instanced batches
- [x] Basic first-person movement, mouse look and touch joystick/look
- [x] Basic block mining and placement
- [x] Local world save/load and JSON import/export
- [x] PWA shell, service worker and GitHub Actions workflows
- [x] CI checks, six unit tests and production build pass
- [ ] Full chunk-streamed world, collision and inventory/save slots
- [ ] Survival, crafting, animals/NPC systems and environmental gameplay
- [x] Private multiplayer room code: invite links, host approval, four-player cap, shared blocks and player presence
- [ ] Deploy the room Worker to a Cloudflare Free account and verify with two real devices
- [ ] Physical iPad and Windows acceptance testing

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

## Saves, privacy and multiplayer direction

Solo world saves are stored locally in IndexedDB (with a small localStorage fallback). Use export/import to move a solo world between devices. The multiplayer room stores a separate shared copy of the world; it does not replace solo saves.

The private-room client and Cloudflare Worker code are now in the repository. They support invitation-only rooms, approval before guests can edit, up to four players, shared block edits, basic player presence, host lock/kick/close controls, same-device host resume, and automatic room-data expiry. There is no public lobby, text chat or voice chat.

**Online multiplayer is not live yet:** the Worker still needs to be deployed to a Cloudflare Workers Free account and tested from two real devices. Follow [docs/FREE-MULTIPLAYER-SETUP.md](docs/FREE-MULTIPLAYER-SETUP.md). Do not upgrade to a paid plan to deploy this project. The host can resume the same room only from the same browser/device; guest auto-reconnect is still pending.

Read [docs/MULTIPLAYER-DESIGN.md](docs/MULTIPLAYER-DESIGN.md) and [docs/FREE-MULTIPLAYER-SETUP.md](docs/FREE-MULTIPLAYER-SETUP.md) for the implementation and setup details.

## Documents

Read `AGENTS.md`, then `docs/PROJECT-VISION.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/QUALITY-GATES.md`, `docs/DEVICE-TESTING.md` and `docs/MULTIPLAYER-DESIGN.md`.

## Original content and license

Little Realms is an original voxel sandbox project. Do not use Minecraft branding, proprietary assets, textures, source code or confusingly similar trade dress. Licensed under MIT; see `LICENSE`.
