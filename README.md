# Little Realms

**A cozy, original 3D voxel sandbox for iPad and Windows.**

Little Realms is a browser-first building and exploration game. The same web app is designed for touch controls on iPad and keyboard/mouse on desktop. This repository contains the initial playable creative-mode foundation, not the finished game.

## Current status

- [x] Vite + TypeScript + Three.js foundation
- [x] Small deterministic voxel island rendered in instanced batches
- [x] Basic first-person movement, mouse look and touch joystick/look
- [x] Basic block mining and placement
- [x] Local world save/load and JSON import/export
- [x] PWA shell, service worker and GitHub Actions workflows
- [ ] Survival, crafting, animal/NPC systems and large chunk streaming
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

The app includes a web app manifest, app icons and a service worker. The service worker caches the app shell and same-origin build assets after the first successful load. For iPad, open the site in Safari and use **Share → Add to Home Screen**. Offline launch should be checked on the physical device after the app has loaded online at least once.

## Saves and privacy

World saves are stored locally in IndexedDB (with a small localStorage fallback). Use export/import to move a world between devices. There is no cloud sync, account, advertising, tracking or public chat in this foundation.

## Documents

Read `AGENTS.md`, then `docs/PROJECT-VISION.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/QUALITY-GATES.md` and `docs/DEVICE-TESTING.md`.

## Original content and license

Little Realms is an original voxel sandbox project. Do not use Minecraft branding, proprietary assets, textures, source code or confusingly similar trade dress. Licensed under MIT; see `LICENSE`.
