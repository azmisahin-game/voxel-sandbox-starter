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
- [ ] Friends-only multiplayer (architecture and child-safety rules documented; server not implemented yet)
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

Solo world saves are stored locally in IndexedDB (with a small localStorage fallback). Use export/import to move a world between devices. The current deployed build has **no multiplayer server or cloud sync**.

Friends-only co-op is planned with private, invitation-only rooms, host approval, a four-player limit, no public lobby and no text/voice chat. The multiplayer design uses a separate authoritative Colyseus server; GitHub Pages hosts only the game client. A paid hosting service will not be enabled without the repository owner's approval.

Read [docs/MULTIPLAYER-DESIGN.md](docs/MULTIPLAYER-DESIGN.md) before implementing any networking.

## Documents

Read `AGENTS.md`, then `docs/PROJECT-VISION.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/QUALITY-GATES.md`, `docs/DEVICE-TESTING.md` and `docs/MULTIPLAYER-DESIGN.md`.

## Original content and license

Little Realms is an original voxel sandbox project. Do not use Minecraft branding, proprietary assets, textures, source code or confusingly similar trade dress. Licensed under MIT; see `LICENSE`.
