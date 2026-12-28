# Little Realms

**An original 3D creative adventure and social world for Android, iPad and Windows.**

Little Realms combines block building, third-person exploration, character movement, small shared creative activities and invite-only co-op. It is a browser-first web app with touch controls on Android and iPad, and keyboard/mouse on Windows.

## Current status

- [x] Vite + TypeScript + Three.js foundation and GitHub Pages deployment
- [x] Expanded 39×39 island with meadow, sun-dune and frost-peak biomes
- [x] Crystal sanctuary, sunstone ruins, animated lagoon, drifting clouds and day/night lighting
- [x] Procedural bunnies, butterflies and Pırıltı guide spirit
- [x] Twelve construction materials: grass, dirt, stone, wood, leaves, sand, snow, crystal, brick, marble, glass and glowstone
- [x] Two-row twelve-slot building hotbar sized for touch screens
- [x] Block mining, placement, local world save/load and JSON backup import/export
- [x] Third-person follow camera with mouse/touch orbit controls
- [x] Original articulated character with walk/idle movement and a forward-steered wind-cape glide
- [x] Eight selectable outfit palettes and three hairstyle variants, saved locally
- [x] Room host assigns distinct outfit palettes when multiple players choose the same one
- [x] Synthesized ambient wind, jump/build/collect sounds and a mute control
- [x] Invitation-only four-player rooms with shareable secret-link tokens
- [x] Shared player movement, blocks, star-shard discoveries and room state
- [x] Shared drawing studio with color palette, eraser, personal undo, host clear and PNG export
- [x] Last 40 drawing strokes transferred to new room members
- [x] Solo artwork stored locally on the device
- [x] Date-gated local celebration scene and calendar tests
- [ ] Physical Android/iPad/Windows performance and interaction testing
- [ ] Cross-network private room acceptance testing
- [ ] Full capsule collision, inventory stacks and named world slots
- [ ] More outfits, accessories, emotes and photo mode
- [ ] More quests, co-op parkour and optional sports mini-games
- [ ] Persistent room worlds, host migration and reconnect

Features are only marked complete after automated checks or implementation evidence. Physical-device and network acceptance items remain unchecked until tested on actual devices.

## Play

Open [Little Realms](https://azmisahin-game.github.io/voxel-sandbox-starter/).

Choose **Arkadaşlarınla özel oda aç** to create a room. Open **Oyuncular**, copy the invitation link and share it only with the intended friends. They open the link and choose **Davet bağlantısıyla katıl**. Rooms hold up to four players, including the host.

Choose **Tek başıma oyna** for solo creative play. Block building remains part of both modes. Open **Atölye** while playing to draw on a shared canvas with the room, undo your own last stroke and save the result as PNG.

The invitation URL is a bearer secret: anyone who receives the complete link can join until the host locks the room. The host can remove players or close the room. The same invitation link is reused when the owner opens a new room again from the same browser profile. The room is not permanently online: the owner must open the game and create the room for friends to connect. Closing the owner’s browser pauses availability; it does not invalidate the saved link. Clearing browser site data or changing to a different browser profile may create a new invitation link.

## Controls

- Windows: WASD to move, mouse to orbit, Space to jump and hold while airborne to glide, left-click to mine, right-click or E to place.
- Android/iPad: drag the lower-left joystick to walk, drag an empty part of the world to turn the camera, aim the center reticle at a block, then hold **Blok Kır** or tap **Blok Koy**. Tap **Zıpla**; keep holding it in the air to glide. The jump is tuned to clear one-block rises more easily. For Android, use current Chrome and reload the page after each published update.
- Select construction materials using the hotbar; keyboard shortcuts are 1–9, 0, - and =.

## Development

Requirements: Node.js 20.19+ and npm.

```bash
npm install
npm run dev
```

Quality checks:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

Open the Vite development URL at `/voxel-sandbox-starter/` because this repository is configured for GitHub Pages project-path hosting.

## Multiplayer, privacy and limits

Private rooms use the free shared PeerJS Cloud service for signaling. The app does not require accounts, a user-managed server or a paid subscription. Gameplay normally travels directly between browsers over WebRTC; public STUN/TURN fallback services may relay connections when needed.

Room access uses a random PeerJS ID and secret invitation token. This is link-based access, not verified friend identity. Anyone who receives or is forwarded the complete invitation link can join while the room is open. Display names come from a fixed list. There is no text chat, voice chat, direct messaging, friend search, custom profile, ads or behavioral analytics. The host can remove guests, lock new joins or close the room.

The first player's browser hosts the room. If the host closes the tab or loses connection, the room ends. Shared online world state is temporary, not a cloud save. PeerJS Cloud is a free shared service, not a dedicated production backend or uptime guarantee. Some restrictive networks may still fail; solo play remains available.

The drawing studio shares strokes only with players in the same room. It has no text field or image upload. Drawings can still be user-generated content, so use invitation links only with people the group trusts.

## PWA and offline behavior

The app includes a web app manifest, app icons and a service worker. On iPad, open the site in Safari and use **Share → Add to Home Screen**. Offline solo launch and long-session stability must still be checked on a physical device after the app has loaded online at least once.

## Documents

Read `AGENTS.md`, then `docs/OYUN-TASARIMI.md` for the product direction and production plan, followed by `docs/PROJECT-VISION.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/QUALITY-GATES.md`, `docs/DEVICE-TESTING.md` and `docs/MULTIPLAYER-DESIGN.md`.

## Publishing and updates

- Every commit pushed to `main` is verified by GitHub Actions and, when the Pages build succeeds, published automatically to the Play URL above.
- Pull requests run the same typecheck, lint, unit-test and production-build gates before merge.
- Pages deployments are serialized: a new push does not cancel a deployment already in progress. The latest queued change is the one users should receive after the current deployment completes.
- Versioned downloadable web archives are created by pushing a `vX.Y.Z` Git tag; the release workflow builds the site and attaches a ZIP to the GitHub Release.
- After publishing, users should refresh the page. Installed PWA users may need to close and reopen the app once so the service worker can activate the new shell.
- A green CI run verifies automated checks only. Device-specific acceptance remains tracked in `docs/DEVICE-TESTING.md` and must not be inferred from CI.

## Original content and license

Little Realms uses original procedural geometry and game logic. Do not use Minecraft branding, proprietary assets, textures, source code or confusingly similar trade dress. Licensed under MIT; see `LICENSE`.
